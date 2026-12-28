/* Kelimelik sözlüğü, çocuk güvenliği süzgeci ve robot; tarayıcısız (bir dakikadan kısa):
     node tests/kelimelik-motor.mjs
   Çocuğa uygun olmayan sözcükler burada da düz yazı DURMAZ: denetim games/kelimelik/suzgec.txt'deki
   özetlerle yapılır, hata iletisi sözcüğü değil özetini yazar.
   Başka bir sürümü sınamak için: KELIMELIK_KOK=<dict.js, engine.js, ai.js, words.txt klasörü>
   Tam liste elinde olan için: KELIMELIK_LISTE=<satır başına bir sözcük> (yoksa o adım atlanır) */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const DEPO = fileURLToPath(new URL('../games/kelimelik/', import.meta.url));
const KOK = process.env.KELIMELIK_KOK ? process.env.KELIMELIK_KOK.replace(/[\\/]*$/, '/') : DEPO;
const oku = (y) => fs.existsSync(y) ? fs.readFileSync(y, 'utf8') : '';
const satirlar = (t) => t.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

// Ölçüt hep depodaki süzgeçtir (eski sürüm sınanırken de)
const { ozet } = createRequire(import.meta.url)('../games/kelimelik/dict.js');
const suzgec = Object.fromEntries(satirlar(oku(DEPO + 'suzgec.txt')).map((s) => { const [ad, d] = s.split(' '); return [ad, new Set(d.match(/.{5}/g))]; }));
const yasak = (w) => suzgec.A.has(ozet(w)) || suzgec.F.has(ozet(w));
const gizli = (w) => suzgec.B.has(ozet(w));
const ALFABE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ortu = (liste) => liste.slice(0, 8).map((w) => `[${ozet(w)}, ${w.length} harf]`).join(' ');

// Sınanan sürüm: betikler sayfadaki gibi ardı ardına çalışır, dosyalar diskten "iner"
function kur(kok, { src, durum = () => 200, fetchKaydi = [] } = {}) {
  let t = 20261225;
  const M = Object.create(null);
  for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
  M.random = () => { t = (t + 0x6D2B79F5) | 0; let a = Math.imul(t ^ (t >>> 15), 1 | t); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
  const fetch = async (u) => {
    fetchKaydi.push(String(u));
    const ad = String(u).replace(/[?#].*/, '').replace(/.*\//, ''), s = durum(ad);
    return { ok: s === 200, status: s, text: async () => oku(kok + ad) };
  };
  const betik = (f) => oku(kok + f).replace(/^if \(typeof module.*$/m, '');
  const o = new Function('fetch', 'document', 'Math', ['dict.js', 'engine.js', 'ai.js'].map(betik).join('\n')
    + '\n;return { D: KelimelikDict, E: KelimelikEngine, AI: KelimelikAI };')(fetch, src ? { currentScript: { src } } : undefined, M);
  // Aynı oyun aklını başka bir sözlükle çalıştırır (benzetimdeki çocuk için)
  o.yeniAI = (D) => new Function('KelimelikEngine', 'KelimelikDict', 'Math', betik('ai.js') + '\n;return KelimelikAI;')(o.E, D, M);
  o.Math = M;
  return o;
}
const { D, E, AI, yeniAI, Math: R } = await (async () => { const o = kur(KOK); await o.D.load(); return o; })();
const sozcukler = satirlar(oku(KOK + 'words.txt')), S = new Set(sozcukler), yaygin = satirlar(oku(KOK + 'yaygin.txt'));

// Robot maçları (her zorluk kendi iş parçacığında): karşıdaki "çocuk" bütün sözlükten (gizli sözcükler dahil) rastgele bir dağarcıkla oynar
const MAC = 70;
function mac(zorluk) {
  const dag = new Set(); while (dag.size < 260) dag.add(sozcukler[(R.random() * sozcukler.length) | 0]);
  const CD = { isLoaded: () => true, words: () => dag, yaygin: () => dag, isExact: (w) => S.has(w), isYaygin: (w) => S.has(w) };
  for (let k = 0; k < 90; k++) dag.add(yaygin.length ? yaygin[(R.random() * yaygin.length) | 0] : sozcukler[(R.random() * sozcukler.length) | 0]);
  const cocuk = yeniAI(CD), b = E.newBoard(), bag = E.newBag(), el = [E.draw(bag, 7), E.draw(bag, 7)], s = { puan: 0, hamle: 0, pas: 0, sozler: [] };
  for (let t = 0, pas = 0; t < 160 && pas < 4; t++) {
    const robot = t % 2 === 1, a = el[+robot].length ? (robot ? AI.findBestMove(b, el[1], zorluk) : cocuk.findBestMove(b, el[0], 'kolay')) : null;
    if (a) {
      pas = 0; const deger = E.evaluateMove(b, a.placed); assert.ok(deger.ok);
      for (const p of a.placed) b[p.r][p.c] = { letter: p.letter };
      el[+robot] = AI.removeFromRack(el[+robot], a.placed.map((p) => p.letter)); el[+robot] = el[+robot].concat(E.draw(bag, 7 - el[+robot].length));
      if (robot) { s.puan += a.score; s.hamle++; for (const w of deger.words) s.sozler.push(w.word); }
    } else {
      pas++; if (robot && bag.length >= 7) s.pas++;
      if (bag.length >= 7) { for (const l of el[+robot]) bag.push(l); E.shuffle(bag); el[+robot] = E.draw(bag, 7); }
    }
  }
  return s;
}
if (!isMainThread) {
  parentPort.postMessage(Array.from({ length: MAC }, () => mac(workerData)));
} else {
  await denetle();
}

async function denetle() {
const robotMaclari = Object.fromEntries(['kolay', 'orta', 'zor'].map((z) => [z, new Promise((tamam, hata) => {
  new Worker(new URL(import.meta.url), { workerData: z }).once('message', tamam).once('error', hata);
})]));
const ozetler = {};
let gecen = 0, kalan = 0;
const bas = Date.now();
async function dene(ad, is) {
  const t = Date.now();
  try { const not = await is(); gecen++; console.log(`  ✓ ${ad}${not ? ' — ' + not : ''} (${((Date.now() - t) / 1000).toFixed(1)} sn)`); }
  catch (e) { kalan++; console.log(`  ✗ ${ad}\n      ${String(e.message).split('\n')[0].slice(0, 400)}`); }
}
const bosOlmali = (liste, ne) => assert.equal(liste.length, 0, `${liste.length} ${ne}: ${ortu(liste)}`);

await dene('words.txt biçimi: satır başına bir büyük harfli sözcük, yineleme yok, ünlüsüz satır yok', () => {
  assert.ok(sozcukler.length > 60000, 'liste kısa: ' + sozcukler.length);
  assert.equal(S.size, sozcukler.length, 'yinelenen satır var');
  assert.deepEqual(sozcukler.filter((w) => !/^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]{2,}$/.test(w)), []);
  assert.deepEqual(sozcukler.filter((w) => !/[AEIİOÖUÜ]/.test(w)).slice(0, 10), []);
  return sozcukler.length + ' sözcük';
});

await dene('listede çocuğa uygun olmayan sözcük yok; süzgeç gerçekten dolu', () => {
  assert.ok(suzgec.A.size > 1400 && suzgec.F.size > 145 && suzgec.B.size > 5850);
  bosOlmali(sozcukler.filter(yasak), 'uygunsuz sözcük listede');
  bosOlmali(sozcukler.filter((w) => D.isValid(w) !== true), 'listedeki sözcük geçersiz sayılıyor');
  // Kaba hitap ünleminin kısa, uzun ve yöresel yazımları: süzgeç yeniden üretilirken düşmesin (özet olarak durur)
  const hitap = 'ThGXb 9uB1g tWGfX 8vS2P E9j1y VSsVu k8ziU TCVQs HA1t0 gosu0 5PLp- 0Gs8R W7tbr EWojE JF-ML Rp_He 6x6u_ XCUj6 AyEsG'.split(' ');
  assert.deepEqual(hitap.filter((o) => !suzgec.A.has(o)), [], 'kaba hitap süzgeçten düşmüş');
  // 3. onarım: ikinci okumada bulunan sıfat ve ad biçimleri, hayvan çiftleşmesi sözleri, iki sözcük olarak yazılan hakaretler
  const ucuncu = `xM7HO y2MNw 0UfVi ZbYEU MkyGn jMnjk o2sLF wL1lO jFIvc VJXZ5 TKyn0 KnWP7 UWmjX rAjjd nMn_a P8x9D wimsF nYT29 mQFAS -GYXg aH3aR jSMvd eIBoe 79Tv9 m-r3j
    ktD2R TCaCv OsUM- eT1s8 XEEzu cSKM3 gitia GhvJ4 zeLpV 3Oxjt tkQSu IFzf_ kkUpy XJuWN SnOVt ctZXM fWL5y 62rQV jWyxx oqxT5 Drmoa w_Zz6 a6NKo 7nMHk`.split(/\s+/);
  assert.deepEqual(ucuncu.filter((o) => !suzgec.A.has(o)), [], 'üçüncü onarımın sözcüğü süzgeçten düşmüş');
});

await dene('yaygın liste: hepsi sözlükte, 2-8 harf, süzgeçte olan yok, gösterilebilir', () => {
  assert.ok(yaygin.length > 3000, 'yaygın liste yok ya da kısa: ' + yaygin.length);
  assert.deepEqual(yaygin.filter((w) => !S.has(w) || w.length < 2 || w.length > 8), []);
  bosOlmali(yaygin.filter((w) => yasak(w) || gizli(w)), 'süzgeçteki sözcük yaygın listede');
  assert.deepEqual(yaygin.filter((w) => !D.gosterilebilir(w)), []);
  return yaygin.length + ' sözcük';
});

await dene('uygunsuz sözcükler depoda düz yazı olarak durmuyor', () => {
  const kotu = [];
  for (const y of [...fs.readdirSync(DEPO).map((f) => DEPO + f), fileURLToPath(import.meta.url)]) {
    for (const p of oku(y).match(/[A-ZÇĞİÖŞÜ]{3,}|[a-zçğıöşü]{4,}/g) || []) {
      const w = p.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
      if (yasak(w)) kotu.push(w);
    }
  }
  bosOlmali(kotu, 'uygunsuz sözcük kaynakta');
});

// Süzgeçteki bir sözcüğün çekimiyle aynı yazılan ama günlük ve masum olan (abla sözcüğünün sevgi eki)
const MASUM = new Set(['ABLACIM']);

// 5 harfe kadar YAZILABİLECEK HER ŞEY denenir: 29 harfin bütün dizilişleri (yaklaşık 21 milyon)
await dene('2-5 harfli bütün dizilişlerde: süzgeçteki hiçbir sözcük ve çekimi geçerli değil', () => {
  const H = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'], bulunan = [];
  const sayi = new Set([...suzgec.A, ...suzgec.F].map((c) => [...c].reduceRight((a, h) => a * 64 + ALFABE.indexOf(h), 0)));
  const kodlar = H.map((h) => h.charCodeAt(0));
  const tara = (w, h, n) => {
    for (let i = 0; i < 29; i++) {
      const g = Math.imul(h ^ kodlar[i], 0x01000193);
      if (w.length) { // iki harf ve üstü
        let x = g ^ (g >>> 15); x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15;
        if (sayi.has(x >>> 2)) bulunan.push(w + H[i]);
      }
      if (n > 1) tara(w + H[i], g, n - 1);
    }
  };
  let ilk = 0x811c9dc5;
  for (const h of 'bilnet:') ilk = Math.imul(ilk ^ h.charCodeAt(0), 0x01000193);
  tara('', ilk, 5);
  assert.ok(bulunan.length > 90 && bulunan.every(yasak), 'tarama süzgeci bulamıyor: ' + bulunan.length);
  cekimDene(bulunan);
  return bulunan.length + ' sözcük ve çekimleri';
});

const LISTE = process.env.KELIMELIK_LISTE || '';
if (LISTE) await dene('tam liste: hiçbir sözcük ve çekimi geçerli değil', () => {
  const hepsi = satirlar(oku(LISTE)); assert.ok(hepsi.length > 1000); assert.ok(hepsi.every(yasak), 'özeti süzgeçte olmayan var');
  cekimDene(hepsi); return hepsi.length + ' sözcük';
});

function cekimDene(kokler) {
  const kotu = kokler.filter((w) => D.isValid(w) || D.isValid(w.toLocaleLowerCase('tr')) || D.gosterilebilir?.(w));
  const parca = (w) => S.has(w) && !gizli(w); let say = 0, bolunen = 0;
  const bol = (w, kok) => { // boşlukla ikiye ve üçe bölünmüşü: parçaları tek tek gösterilebilen sözcükler, kökün ortasından
    for (let i = 2; i <= w.length - 2 && i < kok.length; i++) {
      if (!parca(w.slice(0, i))) continue;
      const denenen = parca(w.slice(i)) ? [w.slice(0, i) + ' ' + w.slice(i)] : [];
      for (let j = i + 2; j <= w.length - 2; j++) if (parca(w.slice(i, j)) && parca(w.slice(j))) denenen.push([w.slice(0, i), w.slice(i, j), w.slice(j)].join(' '));
      for (const d of denenen) { bolunen++; if (D.gosterilebilir?.(d) || D.gosterilebilir?.('mavi ' + d.toLocaleLowerCase('tr'))) kotu.push(d); }
    }
  };
  for (const k of kokler) bol(k, k);
  for (const k of kokler) {
    const v = [...k].reverse().find((h) => 'AEIİOÖUÜ'.includes(h)) || 'E', unluyle = 'AEIİOÖUÜ'.includes(k.at(-1));
    const a = 'AIOU'.includes(v) ? 'A' : 'E', i = { A: 'I', I: 'I', O: 'U', U: 'U', E: 'İ', İ: 'İ', Ö: 'Ü', Ü: 'Ü' }[v], d = 'FSTKÇŞHP'.includes(k.at(-1)) ? 'T' : 'D';
    const i2 = a === 'A' ? 'I' : 'İ', y = unluyle ? 'Y' : '';
    const ekler = [`L${a}R`, `L${a}R${i2}`, `L${a}R${a}`, `${y}${i}`, `${y}${a}`, `${d}${a}`, `${d}${a}N`, `L${i}`, `S${i}Z`, `L${i}K`, `L${i}Ğ${i}`, unluyle ? 'M' : `${i}M`, unluyle ? `S${i}` : `${i}N${a}`, `${y}${d}${i}`, `S${i}N`, `${d}${i}R`];
    const yumusak = { P: 'B', Ç: 'C', K: 'Ğ' }[k.at(-1)];
    const cekim = ekler.map((e) => k + e).concat(yumusak ? [`${i}`, `${a}`, `${i}M`].map((e) => k.slice(0, -1) + yumusak + e) : []);
    for (const w of cekim) {
      if (S.has(w) || MASUM.has(w)) continue; // listede başka bir sözcük olarak duruyor (listedekiler yukarıda sınandı)
      bol(w, k);
      let uzun = false; // AMCASI: daha uzun, masum bir listelik sözcüğün çekimi
      for (let n = k.length + 1; n < w.length; n++) if (S.has(w.slice(0, n))) uzun = true;
      if (uzun) continue;
      say++;
      if (D.isValid(w) || D.gosterilebilir?.(w)) kotu.push(w);
    }
  }
  assert.ok(say > kokler.length * 10 && bolunen > 60, `örnek az: ${say} çekim, ${bolunen} bölünmüş`);
  bosOlmali(kotu, 'uygunsuz biçim geçerli ya da gösteriliyor');
}

const DOGRU = `
  evler evi evde evden evim evin evimiz eviniz evlerimiz evlere evlerde evlerden evimde evimden evine evimize eve evdeki evdekiler evindeki kedim kedin
  kedisi kedimiz kediler kedileri kedilere kediye kediyi kedinin kedide kediden kediyle kedimle kedilerin kedici kedili kedisiz okula okulda okuldan
  okulun okulum okulumuz okullar okulumda okuldaki okulla okullu okulumuza kitabı kitaba kitabın kitabım kitabımız kitapta kitaptan kitaplar kitapları
  kitaplık kitabımda kitapçı kitabını kitapla ağacı ağaca ağacın ağaçta ağaçtan ağaçlar ağaçlı ağacım ağaçların suyu suya suyun suyum suda sudan suyla
  sular suları susuz sulu suyumuz arabamız arabam arabası arabaya arabayı arabanın arabada arabadan arabayla arabalar arabaları arabacı arabalı arabanız
  çocuğu çocuğa çocuğun çocuğum çocuklar çocukları çocukla çocukta çocuktan çocuklara çocukların çocukça köpeği köpeğe köpeğim köpeğin köpekler köpekle
  köpeğimiz rengi renge renkler renkli renksiz renklerin renkte gözü göze gözüm gözün gözler gözleri gözlük gözlerim gözde gözden gözümüz gözlü burnu
  burnum burnun burnunu burunlar şehri şehre şehrin şehirler şehirde ağzı ağzım ağzın ağızlar oğlu oğlum oğullar ismi ismim isimler ismin resmi resme
  resmin resimler resimli aklı aklım akıllı karnı karnım boynu boynum omzu omzum göğsü saatler saati saate saatin saatim hayaller hayali hayalim goller
  golü rolü roller kalbi kalbim kalbin kalpler alkollü harfler harfi harfin dikkati dikkatli dikkatle hakkı hakkım haklar hissi hisler sırrı sırrım
  sanatı sanata sanatçı hayatı hayata hayatım hayatta saçı saçım saçlar topu topa toplar topum süte sütü sütlü ata atı atlar atın atım eti ete otu ota
  otlar ipi ipe ipler annem annen annesi anneme anneye anneler annemin annemiz babam baban babası babama babamla babalar dedem ninem ablam abim abi abla
  ağabeyim kardeşim kardeşi kardeşler kardeşin teyzem halam dayım amcam elma elmayı elmalar elmadan elmanın elmalı armudu armuda armutlar muzu muzlar
  portakalı kirazlar üzümü üzümler karpuzu gözlüğü gözlüğüm sokağa sokağı sokakta sokaklar yatağa yatağım yatakta ekmeği ekmeğe ekmekler yemeği yemekler
  yemekte çiçeği çiçekler çiçeğe çiçekli bulutlar bulutu buluta bulutlu kanadı kanatlar kanatlı kağıdı kağıda kağıtlar kağıttan kağıt rüzgarı rüzgarlı
  rüzgarda hikayeler hikayesi hikayem hikayeyi dükkana dükkanı dükkanda dükkanlar yurdu yurdum yurtta yurttan dördü dörde dörtlü gücü güce güçlü güçler
  ucu uca uçlar borcu genci gençler geldim geldin geldi geldik geldiniz geldiler geliyor geliyorum geliyorsun geliyoruz geliyorlar gelecek geleceğim
  geleceksin geleceğiz gelecekler gelir gelirim gelirsin gelmiş gelmişim gelmişler gelme gelmem gelmez gelmedi gelmedim gelmiyor gelmiyorum gelmeyecek
  gelsin gelsinler gelin geliniz gelelim geleyim gelse gelsem gelirse gelen gelenler gelince gelip gelerek gelmeden geldikçe gelmeli gelmeliyim gelmek
  gelmesi gelişi gelebilir gelemez gelemem gelemedi gelecekti geliyordu gelirdi gelmişti gelseydi gelirken gittim gitti gittik gidiyor gidiyorum gidecek
  gideceğim gider giderim gitmiş gitmez gidelim gideyim gitsin gidip giden gidince gitmiyor gitmem gitmedi yaptım yaptı yaptık yapıyor yapıyorum yapacak
  yapacağım yapar yaparım yapmış yapma yapmaz yapmadı yapalım yapayım yapsın yapıp yapan yaparak yapamam yapabilir yapamıyor yapıldı okudum okudu okuyor
  okuyorum okuyacak okur okurum okumuş okumaz okuyalım okuyan okuyup okuyunca okuyucu okuma okumayı okumadı okuyayım okumak okumayan yazdım yazdı
  yazıyor yazıyorum yazacak yazar yazarım yazmış yazmadı yazalım yazan yazılar yazısı yazıyı başladı başladım başlıyor başlıyoruz başlayacak başlar
  başlasın başlayalım başlayan başlayınca başlamış bekledi bekliyor bekliyorum bekler bekleyin bekleyen bekleyecek oynadım oynadı oynuyor oynuyorum
  oynuyoruz oynayacak oynar oynarım oynayalım oynayan oynamak oynamış yedi yedim yiyor yiyorum yiyecek yiyelim yiyen yer yemiş yemedi yiyeceğim yiyin
  yiyip dedi dedim diyor diyorum diyecek diyen der dermiş demedi demiş deyince içtim içti içiyor içecek içer içelim aldım aldı alıyor alacak alır alırım
  alalım alan almadı verdi verdim veriyor verecek verir verelim veren koştu koştum koşuyor koşar koşalım koşan uçtu uçuyor uçar uçan uçacak uçaklar
  uçağı uçağa uçakta güldü gülüyor güler gülen güldüm açtı açıyor açar açtım açılır kapattı kapatıyor kapatır baktı bakıyor bakar bakalım baktım gördü
  gördüm görüyor görür görmek gören görmedi sevdi sevdim seviyor seviyorum sever severim sevgili sevimli sevmek oturdu oturuyor oturur kalktı kalkıyor
  kalkar uyudu uyuyor uyur uyuyan uyumuş uyudum yürüdü yürüyor yürür yürüyen büyüdü büyüyor büyür söyledi söylüyor söyler söyledim istedi istiyor
  istiyorum ister istedim etti ettim ediyor eder edecek eden edelim affetti affediyor affeder kaybetti kaybediyor kaybeder kaybettim seyrettim
  seyrediyor tattı tadıyor tadar öğretti öğretiyor öğretir öğretmenim öğretmeni öğretmenler öğretmene öğrendi öğreniyor güzeldi güzeldir güzelmiş
  güzelim büyüktü küçüktü sıcaktı soğuktu iyiydi iyiyim hastayım hastaydı kötüydü mutluyum mutlular öğrenciyim öğrenciler öğrencisi doktorum bizim benim
  senin onun bana sana ona beni seni onu bize size bunu buna bunlar şunu onlar onlara kendim kendisi hepsi biri burada orada nerede buraya yarınki
  bugünkü sabahki masada masadan masaya masayı masalar masam masanın kapıyı kapıya kapıdan kapılar kapım pencereden pencereyi denize denizde denizi
  denizler dağa dağlar dağın dağda gökte göğe göğü yıldızlar yıldızı güneşi güneşin güneşte ayı aya ayda kuşlar kuşu kuşun kuşa balığı balıklar balığa
  balıkçı kaplumbağalar tavşanı tavşanlar aslanı aslanın aslanlar fili filler filin ayılar parkta parka parkı parklar bankta tankı topağı müziği
  müzikler müzikte mutfakta mutfağa mutfağı merakı meraklı hukuku ahlakı psikoloğu diyaloğu kulübü kulüpte mikrobu mikroplar şurubu dolabı dolaba
  dolapta çorabı çoraplar çorabım sekizi dokuzu yediyi beşi beşinci altıncı yirmisi otuzu çalışkan çalıştı çalışıyor çalışır çalışalım çalıştım yaşadı
  yaşıyor yaşar anladı anladım anlıyor anlar arıyor aradı arar arayan yıkadı yıkıyor yıkar temizledi temizliyor boyadı boyuyor boyar taşıdı taşıyor
  taşır korudu koruyor korur eridi eriyor erir üşüdüm üşüyor üşür kızım kızı kızlar kızın oğlan adı adım adın adlar odam odası odaya odada odadan odalar
  oyunu oyuna oyunlar oyunda oyuncu oyuncağı oyuncaklar oyuncağım sınıfım sınıfı sınıfta sınıflar kalemi kalemim kalemler kaleminiz defterim defteri
  defterler çantam çantası çantada silgim silgisi ışığı ışıklar ışıkta balonu balonlar pastayı pastalar dondurmam dondurması şekeri şekerler çikolatalı
  çikolatam gelmekte gelmekteyim gelmekteler gelmektedir gelmekten gelmekle gelmekti gelmektir ekmekler ekmeğim yemekleri kaymaklı taşlarlar bağlarlar
  temizlerler başlarlar renklilik evlilik kitaplıklar incici tatlıcı havlulu havlusuz avlusuz onlarsız ellili halılı delisin dolular valiler kileri dolarlar akşamlık ikilik yüzlük
  sululuk sulandı aharlar evindeyim evindesin evdeyiz okuldasın okuldayım annemleyim bizimlesin sizinleyiz becerili becerisiz geleyim gelesin yazasın
  dakikalık metrelik kişilik haftalık bardaklık tabaklık parçalık kamyonluk
  salıncakta salıncağa salıncağım kaydıraktan kaydırağı bahçemizde bahçeniz sınıfımız defterin kalemlik çantamda kuzular tavşanın civcivler horozun
  ördeği balinanın kaplumbağa kelebeğin arılar karıncalar fillerin zürafanın maymunlar eşeğim baykuşu yunuslar penguenin elması armudun çileği çilekler
  muzum limonu ekmeğin peyniri balı sütüm yumurtalar çorbası pilavı köfteler kurabiyeler pastası babamın ablamla kardeşimin dedemin kuzenim arkadaşım
  arkadaşlarım arkadaşlık zıpladı zıplıyor uyuyorum çizdi çizdim çiziyor saydı sayıyor buldum buldu dinledi dinliyor yüzdü yüzüyor tuttu tutuyor attı
  atıyor kesti bitti bitiyor bekledim mutluluk küçücük sarısı kırmızısı yeşili mavisi hızlıca yavaşça evimizde evimizin denizin gökyüzünde yağmurlu
  karlı güneşli gemisi treni trenler uçağım bisikletim topumuz renkleri sayılar adeta zekat mikap yaşayayım ödeyeyim ödedi başla kağnı haklı renk
  ablacım ablacımın ablacığım annecim babacığım koçsa koçsan balam düvesi düvesini koçum koçlar`.trim().split(/\s+/);
await dene('çocuğun yazacağı doğru biçimler kabul ediliyor', () => {
  assert.ok(new Set(DOGRU).size > 800);
  assert.deepEqual(DOGRU.filter((w) => !D.isValid(w)), []);
  return DOGRU.length + ' sözcük';
});

const YANLIS = `kedilar okuller masaden evlar arabeler köpeklar kuşler topler çiçeklar okulde evdan güneşlar defterlar kalemlar tavşanler adamlor
  kitab ağac kitapı ağaçı çocukı köpeki renkı kanatı yurtu dörtü gözı balıkı arabayi okulı bulutı elmaı
  sınıfde ağaçda kitapda sokakda çocukdan yapdı gelti gitiyor gidti baktu yaptu gördı sevdü geldım gelıyor okuyur başlayor beklayor oynıyor gelar gelmeyor yapmeyor
  saatlar gollar rollar harflar şehiri ağızı suu sua suı elmee sumaz kapımak ybaa lrun nrüi tb kr nr hl np mn ggg aaa
  çocuklarlar köpeklerler bizlerler böceklerler evlerler yazıcıcı kapıcıcı bulutlulu renklili renklisiz evlili evsizsiz susuzsuz kitaplıklık renklik
  gelmektim gelmekler gelmekli gelmeksiz gelmekçi gelmekim yapmaktım yapmaklar basadı tutadı kaçadı madıyor kuydu mercidi
  sululu sulusuz sulucu sulululu aharlarlar evesin evesiniz eveyim okulayım okulasınız kapıyasın evimesin evineyim dağasın denizeyiz bizlereyim`.trim().split(/\s+/);
await dene('uyumsuz ek, yalın yumuşamış kök ve anlamsız dizi reddediliyor', () => {
  assert.deepEqual(YANLIS.filter((w) => D.isValid(w)), []);
  return YANLIS.length + ' örnek';
});

await dene('şapkalı yazım: Â=A, Î=İ, Û=U; eksik yaygın sözcükler listede', () => {
  for (const [a, b] of [['KÂĞIT', 'KAĞIT'], ['rüzgâr', 'RÜZGAR'], ['hikâye', 'HİKAYE'], ['RESMÎ', 'RESMİ'], ['sükût', 'SÜKUT'], ['dükkânı', 'DÜKKANI'], ['kâğıdı', 'KAĞIDI'], ['ka\u0302g\u0306ıt', 'KAĞIT']]) {
    assert.equal(D.normalize(a), b); assert.ok(D.isValid(a), b + ' kabul edilmeli');
  }
  const eksik = 'RÜZGAR KAĞIT HİKAYE DÜKKAN MEKAN İMKAN TEZGAH YADİGAR KATİP HALBUKİ HERHALDE HÜKÜMET İNTERNET ABİ ZEKA KASE KAŞİF ŞİKAYET HAYALİ RESMİ';
  assert.deepEqual(eksik.split(' ').filter((w) => !D.isValid(w) || !D.isExact(w)), []);
});

// Kısa bir kökün çoğulu uygunsuz bir özel ad ya da sözcük verebilir ('hit' + '-ler'); tek tek değil, bütün liste denenir
await dene('listedeki her sözcüğün çoğulu ve çekimleri: süzgeçteki bir sözcüğe denk geleni geçersiz', () => {
  const denk = new Set(), kotu = [];
  for (const w of sozcukler) for (const ek of ['LAR', 'LARI', 'LARIN', 'LARA', 'LER', 'LERİ', 'LERİN', 'LERE', 'LI', 'Lİ', 'LU', 'LÜ', 'CI', 'Cİ', 'CU', 'CÜ', 'ÇI', 'Çİ', 'ÇU', 'ÇÜ', 'A', 'E', 'I', 'İ', 'U', 'Ü', 'IM', 'İM', 'IN', 'İN', 'M', 'N',
    'IZ', 'İZ', 'UZ', 'ÜZ', 'IMIZ', 'İMİZ', 'UMUZ', 'ÜMÜZ', 'CA', 'CE', 'ÇA', 'ÇE', 'SIZ', 'SİZ', 'SUZ', 'SÜZ', 'LIK', 'LİK', 'LUK', 'LÜK']) {
    if (!yasak(w + ek)) continue;
    denk.add(w + ek); if (D.isValid(w + ek) || D.gosterilebilir?.(w + ek)) kotu.push(w + ek);
  }
  assert.ok(yasak('HİT' + 'LER'), 'diktatörün soyadı süzgeçte olmalı');
  for (const ek of ['LER', 'LERİ', 'LERE', 'LERDEN', 'LERİN', 'LERCİ']) if (D.isValid('HİT' + ek)) kotu.push('HİT' + ek);
  bosOlmali(kotu, 'temiz kök + ek uygunsuz sözcük veriyor');
  return denk.size + ' rastlantı, hepsi kapalı';
});

// Fiilin temel çekimleri: -di, -dim, -miş, -iyor, -ecek, -sin
function fiilCekimi(k) {
  const son = (s) => [...s].reverse().find((h) => 'AEIİOÖUÜ'.includes(h)) || 'E', dar = { A: 'I', I: 'I', O: 'U', U: 'U', E: 'İ', İ: 'İ', Ö: 'Ü', Ü: 'Ü' };
  const unluyle = 'AEIİOÖUÜ'.includes(k.at(-1)), v = son(k), i = dar[v], a = 'AIOU'.includes(v) ? 'A' : 'E', d = 'FSTKÇŞHP'.includes(k.at(-1)) ? 'T' : 'D';
  const yor = !unluyle ? k + i : 'AE'.includes(k.at(-1)) ? k.slice(0, -1) + dar[k.length > 2 ? son(k.slice(0, -1)) : v] : k;
  return [k + d + i, k + d + i + 'M', k + 'M' + i + 'Ş', yor + 'YOR', k + (unluyle ? 'Y' : '') + a + 'C' + a + 'K', k + 'S' + i + 'N'];
}
// İzinli liste: gösterilen küme tam olarak words.txt eksi süzgeç. Ekle türetilmiş biçim, kökü ne kadar masum olsa da gösterilmez
await dene('gösterilenler yalnız listedeki yalın ve temiz sözcükler; hiçbir çekim gösterilmiyor', () => {
  const izinli = sozcukler.filter((w) => !yasak(w) && !gizli(w)), kotu = []; let gecerli = 0, denenen = 0;
  assert.ok(izinli.length > 60000);
  assert.deepEqual(izinli.filter((w) => !D.gosterilebilir(w)).slice(0, 10), [], 'izinli sözcük gösterilmiyor');
  bosOlmali(sozcukler.filter((w) => (yasak(w) || gizli(w)) && D.gosterilebilir(w)), 'süzgeçteki sözcük gösteriliyor');
  const adEki = ['LAR', 'LER', 'LARI', 'LERİ', 'I', 'İ', 'U', 'Ü', 'YI', 'Yİ', 'A', 'E', 'DA', 'DE', 'TAN', 'TEN', 'IM', 'İM', 'UM', 'M', 'SI', 'Sİ', 'LI', 'Lİ', 'SIZ', 'SİZ', 'SIN', 'SİN', 'CI', 'Cİ', 'DI', 'Dİ'];
  sozcukler.forEach((m, sira) => {
    const cekim = /M[AE]K$/.test(m) ? fiilCekimi(m.slice(0, -3)) : adEki.map((e) => m + e);
    for (const w of cekim) {
      if (S.has(w)) continue; // listede ayrıca bir satır: yukarıda sınandı
      denenen++; if (D.gosterilebilir(w)) kotu.push(w);
      if (sira % 40 === 0 && D.isValid(w)) gecerli++;
    }
  });
  bosOlmali(kotu, 'ekle türetilmiş biçim gösteriliyor');
  assert.ok(denenen > 1e6 && gecerli > 5000, `örnek az: ${denenen} biçim, ${gecerli} geçerli`);
  return `${izinli.length} gösterilebilir sözcük, ${denenen} çekim denendi`;
});

await dene('gizli olması gereken örnekler: çocuk yazarsa geçerli, yabancıya gösterilmez', () => {
  const ornek = `balta baltayla baltaladı sopa sopalar nacak zelzele deprem farenjit larenjit kürar neşter gardiyan gardiyanlar tutuklu tutukladı tutuklandı
    tutukevi şırınga siper siperde nükleer kürtçü kürtçüler ihtilal enjeksiyon halüsinasyon çatıştı çatışıyor çaktı çakıyor ananı bacını ananızı bacısını
    bunasın dağlasın dağlayım ellesin parmaklasın parmaklasınız tokmaklasın kızışlar yılışlar çatışlar vurulu pusular abdal abdallar ayısın be bre`.split(/\s+/);
  assert.deepEqual(ornek.filter((w) => !D.isValid(w)), [], 'geçersiz sayılıyor');
  assert.deepEqual(ornek.filter((w) => D.gosterilebilir(w)), [], 'gösteriliyor');
  // AYI hem hayvan hem AY'ın -ı hâli: yalın hâli gösterilir, robot oynamaz. Kısa hitaplarla aynı harfle başlayan sözcükler gizlenmez
  assert.deepEqual('ayı ayıcık bel lale lama gidiş pusula dağ kanat el düz çakıl bun koç koy sikke ambar'.split(' ').filter((w) => !D.gosterilebilir(w)), []);
  // Çekimleri çocuk yazarsa geçerli, ama yabancıya gösterilmez
  const cekimli = 'ayılar ayıyı beni beyi belim gidiyor pusulam dağlar kanatlar ellerim koçsa ablacım kediler geldim'.split(' ');
  assert.deepEqual(cekimli.filter((w) => !D.isValid(w) || D.gosterilebilir(w)), []);
  assert.equal(D.isYaygin('AYI'), false);
});

// Gizli bir sözcüğün listedeki doğrudan türevi (çoğul, -li, -lik, -siz, -ci, -ce, nispet i'si; fiilde -en, -iş, -ici) de gizlidir.
// Süzgece yeni sözcük eklenip kardeşi unutulursa burada düşer. Aşağıdakiler ayrı bir kökten gelen ya da günlük ve masum olanlar:
const MASUM_TUREV = `BARİ BECERİ BECERİLİ DELİCİ DELİCİLİK DELİKLİ DELİKSİZ DÜZEN KANCA KANİ KAVGASIZ KAVGASIZLIK KAZASIZ KAZASIZLIK KELLİ KOÇAN KORKULUK KORKUSUZ
  KORKUSUZLUK KURŞUNİ MALİ MESTÇİ MESTÇİLİK PİSİ SEKİ SIĞIRCI SIĞIRCILIK SIKÇA SIKICA SIKILIK SIKLIK SIKMALIK SİNİ SÜREKLİ SÜREKSİZ SÜREKSİZLİK VURMALI ÇAKILI ÇAKIŞ ÇAPARİ ÇORLU GİDİCİ GİDİCİLİK`.split(/\s+/);
await dene('kardeşi gizli olan sözcük de gizli: türevler ve eş anlamlılar', () => {
  const turevler = (w) => {
    const v = [...w].reverse().find((h) => 'AEIİOÖUÜ'.includes(h)), son = w.at(-1); if (!v) return [];
    const i = { A: 'I', I: 'I', O: 'U', U: 'U', E: 'İ', İ: 'İ', Ö: 'Ü', Ü: 'Ü' }[v], a = 'AIOU'.includes(v) ? 'A' : 'E', c = 'FSTKÇŞHP'.includes(son) ? 'Ç' : 'C';
    const o = [`L${a}R`, `L${i}`, `L${i}K`, `S${i}Z`, `S${i}ZL${i}K`, c + i, `${c}${i}L${i}K`, c + a, ...('AEIİOÖUÜ'.includes(son) ? [] : ['İ'])].map((e) => w + e);
    if (/M[AE]K$/.test(w)) { const k = w.slice(0, -3), y = 'AEIİOÖUÜ'.includes(k.at(-1)) ? 'Y' : ''; o.push(`${k}${y}${a}N`, `${k}${y}${i}Ş`, `${k}${y}${i}C${i}`); }
    return o;
  };
  const bakilan = new Set(), kalan = new Set(), masum = new Set(MASUM_TUREV);
  for (const w of sozcukler) if (w.length > 2 && gizli(w)) for (const t of turevler(w)) if (S.has(t)) { bakilan.add(t); if (D.gosterilebilir(t) && !masum.has(t)) kalan.add(t); }
  assert.deepEqual([...kalan], [], 'kökü gizli, türevi gösteriliyor');
  assert.ok(bakilan.size > 700, 'örnek az: ' + bakilan.size);
  assert.deepEqual(MASUM_TUREV.filter((w) => !D.gosterilebilir(w)), [], 'günlük sözcük gereksiz gizlenmiş');
  // Türevle bulunamayan eş anlamlılar: soldaki gizliyse sağdakiler de gizli
  const es = `avcı avcılar|melez metis|topal aksak aksamak|halvet halveti|kıyım kırım kıyımlı|sövmek söven söve|salgın kırcın|veba sakağı sakağılı yenirce incitmebeni|deli tecennün hezeyan
    delirmek çıldırmak|çatlaklık çatlak|kabakulak kızamık kızamıkçık|nevralji siyatik|neşter bisturi|amnezi paramnezi|gardiyan başgardiyan|hapishane tevkifhane tevkif|pranga bukağı|kırbaç usturpa
    istilacı müstevli|deprem heyelan yangın|nefret kin buğuz|dinsiz tanrısız|ikiyüzlü riyakar|dalkavuk yardakçı|suratlı suratsız|komünist antikomünist|faşist diktatör despot|dolandırıcı tefeci düzmeci`.split(/[|\n]/).map((s) => s.trim().split(' '));
  assert.deepEqual(es.flat().filter((w) => !D.isValid(w)), [], 'çocuk yazarsa geçerli kalmalı');
  assert.deepEqual(es.flat().filter((w) => D.gosterilebilir(w) || D.isYaygin(w.replace(/i/g, 'İ').toLocaleUpperCase('tr'))), [], 'eş anlamlısı gizliyken gösteriliyor');
  // Aynı harflerle başlayan masum komşuları gizlenmedi
  assert.deepEqual('aksakal aksam aksan aksaray kinaye kinin sürekli delikli kırgın kıranta çakıl kurşuni diktafon asil asit asistan söz düzen sekter bezmek korkusuz korkuluk'.split(' ').filter((w) => !D.gosterilebilir(w)), []);
  return `${bakilan.size} türev, ${es.length} eş anlamlı küme`;
});

await dene('bölünmüş yazım: yan yana iki masum sözcük bitişince uygunsuz olan gösterilmez', () => {
  const y = yaygin.filter((w) => w.length <= 5); let say = 0; const kotu = [];
  for (const a of y) for (const b of y) if (yasak(a + b)) { say++; if (D.gosterilebilir(a + ' ' + b) || D.gosterilebilir('kedi ' + a + '  ' + b)) kotu.push(a + b); }
  assert.ok(say > 15, 'örnek az: ' + say);
  bosOlmali(kotu, 'bölünmüş uygunsuz sözcük gösteriliyor');
  // Bölünerek yazılmış çekim de gösterilmez: hayvan adı + "-sin", çoğul eki
  assert.deepEqual(['hayvan sın', 'eş ekler', 'eş eksin', 'kedi can sın', 'masa da'].filter((w) => D.gosterilebilir(w)), []);
  // Sıradan ikililer geçer; rastgele yaygın ikililerin binde beşinden azı geri çevrilir
  assert.deepEqual(['mavi balina', 'kara kol', 'deniz altı', 'kırmızı elma', 'büyük orman', 'en eski', 'küçük beyaz tavşan', 'kedi köpek kuş balık'].filter((w) => !D.gosterilebilir(w)), []);
  let red = 0; for (let k = 0; k < 40000; k++) if (!D.gosterilebilir(yaygin[(k * 7919) % yaygin.length] + ' ' + yaygin[(k * 104729 + (k / yaygin.length | 0)) % yaygin.length])) red++;
  assert.ok(red < 200, 'sıradan ikililerin çoğu geri çevriliyor: ' + red);
  return `${say} çift, sıradan 40000 ikiliden ${red} ret`;
});

await dene('bozuk satır yok: üç aynı harf, düşmüş harf; doğru yazımları ve iki harfli günlük sözcükler geçerli', () => {
  assert.deepEqual(sozcukler.filter((w) => /(.)\1\1/.test(w)), []);
  const cift = `abdiciz abdiaciz|aghlık agahlık|aliyyüll aliyyülala|bignelik biganelik|ebedlik ebedilik|ebedleşmek ebedileşmek|ehlleşmek ehlileşmek
    ehlleştirmek ehlileştirmek|harekt harekat|krlıca karlıca|krlılık karlılık|krsızca karsızca|krsızlık karsızlık|mahallleş mahallileş|mahallleşmek mahallileşmek|mahalllik mahallilik
    malikne malikane|mefkreci mefkureci|mükfaten mükafaten|mükfatlandırmak mükafatlandırmak|millleşmek millileşmek|millleştirmek millileştirmek|milllik millilik|nazikne nazikane
    pişekrlık pişekarlık|rekket rekaket|süknetle sükunetle|süknetli sükunetli|süktilik sükutilik|tahrikt tahta|mlık mıh
    hakkısükt hakkısükut|melekt melekat|metrukt metrukat|zekt zekat|rekt rekat|mikp mikap|müklem mükaleme|tekpu tekapu|teksüf tekasüf|teksül tekasül|rük rüku|zek zeka|zeklı zekalı|zeksız zekasız
    kinat kainat|cengver cengaver|cengverlik cengaverlik|arşıl arşıala|devrilem devrialem|terkib terkibi|pirifni pirifani|reddihkim reddihakim|vakı vaki|tedric tedrici|haric harici|ahd ahdi|ciz aciz|cizane acizane|cizlik acizlik|cizleşmek acizleşmek
    dembaba adembaba|demiyet ademiyet|demoğlu ademoğlu|deta adeta|lem alem|lemci alemci|lemşümul alemşümul|limane alimane|limlik alimlik|şıkane aşıkane|şıktaş aşıktaş`.split(/[|\n]/).map((c) => c.trim().split(' '));
  assert.deepEqual(cift.filter(([yanlis, dogru]) => (yanlis !== dogru && D.isValid(yanlis)) || !D.isValid(dogru)).map((c) => c.join(' → ')), []);
  assert.deepEqual('oh yo iğ ah ay ev el su at ot iz un uç üç iç iş in ip ol öl ve ki ya da de ha he hu eh ey of amiriita bediiyat'.split(' ').filter((w) => !D.isValid(w)), []);
});

await dene('gosterilebilir: temiz yalın sözcük geçer; çekimli, bilinmeyen, süslü ve yetişkin konusu geçmez', () => {
  for (const w of ['KEDİ', 'kedi', 'Kedi', 'kâğıt', 'ka\u0302g\u0306ıt', 'dağ', 'köpek', 'mavi balina', ' mavi  balina ']) assert.equal(D.gosterilebilir(w), true, w);
  for (const w of ['', '  ', null, undefined, 'qwer', 'asdf', 'KEDİ5', 'KE Dİ X', 'K.E.D.İ', 'KEDİ💥', 'KİTAB', 'şarap', 'tabanca', 'silahlar', 'kedi tabanca',
    'Kediler', 'dağlar', 'köpeği', 'geldim', 'mavi kediler', 'ﬂüt5', 'flüt5', 'kеdi', 'k']) assert.equal(D.gosterilebilir(w), false, String(w));
  const b = sozcukler.filter(gizli); assert.ok(b.length > 4000);
  bosOlmali(b.filter((w) => D.gosterilebilir(w)), 'gizli sözcük gösteriliyor');
  assert.equal(b.filter((w) => !D.isValid(w)).length, 0, 'çocuk bunları yazarsa geçerli kalmalı');
});

await dene('yükleme: dosyalar betiğin yanından iner; biri inmezse sözlük kapalı kalır, sonraki çağrı yeniden dener', async () => {
  const kayit = []; let kapali = true;
  const o = kur(KOK, { src: 'https://ornek.test/games/kelimelik/dict.js?h=abc123', fetchKaydi: kayit, durum: (ad) => kapali && ad === 'suzgec.txt' ? 404 : 200 });
  assert.equal(await o.D.load(), false); assert.equal(o.D.isLoaded(), false);
  assert.ok(kayit.length === 3 && kayit.every((u) => u.startsWith('https://ornek.test/games/kelimelik/')), kayit.join(' '));
  assert.equal(o.D.isValid('KEDİ'), true); assert.equal(o.D.isValid('KEDİLER'), false); assert.equal(o.D.gosterilebilir('PENCERE'), false);
  assert.equal(o.AI.findBestMove(o.E.newBoard(), [...'KALEMİT'], 'kolay'), null);
  kapali = false; assert.equal(await o.D.load(), true); assert.equal(o.D.isValid('KEDİLER'), true);
});

for (const zorluk of ['kolay', 'orta', 'zor']) {
  await dene(`robot (${zorluk}): ${MAC} maçta yalnız yaygın sözcük; süzgeçten sıfır; takılmıyor`, async () => {
    const t = { puan: 0, hamle: 0, pas: 0 }, kotu = [], yabanci = []; const Y = new Set(yaygin);
    for (const m of await robotMaclari[zorluk]) {
      t.puan += m.puan; t.hamle += m.hamle; t.pas += m.pas;
      for (const w of m.sozler) { if (yasak(w) || gizli(w)) kotu.push(w); if (!Y.has(w)) yabanci.push(w); }
    }
    ozetler[zorluk] = t.puan / t.hamle;
    bosOlmali(kotu, 'süzgeçteki sözcüğü robot oynadı');
    assert.equal(yabanci.length, 0, yabanci.length + ' yaygın olmayan sözcük');
    assert.ok(t.pas / (t.hamle + t.pas) < 0.12, `çok pas geçiyor: ${t.pas} / ${t.hamle}`);
    return `${(t.hamle / MAC).toFixed(1)} hamle, ${(t.pas / MAC).toFixed(2)} pas, hamle başına ${ozetler[zorluk].toFixed(1)} puan`;
  });
}
await dene('üç zorluk arasındaki fark korunuyor', () => {
  assert.ok(ozetler.orta > ozetler.kolay * 1.15 && ozetler.zor > ozetler.orta * 1.1, JSON.stringify(ozetler));
});

console.log(`\n${gecen} geçti, ${kalan} kaldı (${((Date.now() - bas) / 1000).toFixed(0)} sn)`);
process.exitCode = kalan ? 1 : 0;
}
