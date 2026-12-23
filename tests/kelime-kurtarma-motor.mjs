/* ============================================
   Kelime Kurtarma — kelime bankası, kurallar ve kayıt testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • banka: en az 120 kelime, hepsi ayrı, harfleri geçerli, uzunlukları rotanın sözüne uyar, resim dosyası var
     • ipucu / tanım / cümle yanıtı söylemez; atasözünde tek boşluk var, anlamı yazılı
     • aynı harf sayısında ikinci doğru yanıtı olan kelimede ipucu ayırt eder, öteki yanıtın harfleri havuza girmez
     • harf havuzu: kelimenin bütün harfleri var, çeldirici kelimede yok, tekrar yok, en çok 18 taş
     • rastgele oynayan bot 18 durağı bitirir; aynı durakta kelime tekrar gelmez; yol geri gitmez
     • yıldız, puan, ampul kuralları; kilitler; eski kayıt bozulmadan açılır
   Çalıştırma: node tests/kelime-kurtarma-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/kelime-kurtarma/js/motor.js'), { ROTALAR, YAVRULAR } = gerek('../games/kelime-kurtarma/js/kelimeler.js');
const kokten = (y) => new URL('../' + y, import.meta.url);

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const kucuk = (s) => s.toLocaleLowerCase('tr');

/* ── 1) Banka ── */
const hepsi = ROTALAR.flatMap((r) => r.duraklar.flatMap((d, i) => d.map((k) => ({ r, i, k }))));
const UZUN = { 1: [3, 4], 2: [5, 6], 3: [6, 9], 4: [5, 9], 5: [3, 9], 6: [3, 9] };
bak(ROTALAR.length === 6 && ROTALAR.every((r) => r.duraklar.length === 3), '6 rota × 3 durak olmalı');
bak(hepsi.length >= 120, `banka ${hepsi.length} kelime, en az 120 olmalı`);
const sayac = {};
for (const { k } of hepsi) sayac[k.w] = (sayac[k.w] || 0) + 1;
bak(Object.values(sayac).every((n) => n === 1), 'iki kez geçen kelime: ' + Object.keys(sayac).filter((w) => sayac[w] > 1));
const ikonlar = JSON.parse(fs.readFileSync(kokten('data/icons.json'), 'utf8')).dosyalar, KLASOR = 'assets/images/oyun/kelime-kurtarma/kelime/';
for (const { r, k } of hepsi) {
    const ad = `${r.no}. rota ${k.w}`, w = kucuk(k.w), metin = kucuk(k.ipucu);
    bak([...k.w].every((h) => M.HARFLER[r.dil].includes(h)), `${ad}: alfabede olmayan harf`);
    bak(k.w.length >= UZUN[r.no][0] && k.w.length <= UZUN[r.no][1], `${ad}: ${k.w.length} harf, rota ${UZUN[r.no].join('-')} diyor`);
    bak(k.ipucu && k.ipucu.length <= 52, `${ad}: ipucu yok ya da uzun (${k.ipucu.length})`);
    if (r.tur !== 'ingilizce') {                       // kelimenin kendisi ve kökü ipucunda geçmez
        const kok = r.tur === 'atasozu' ? w : w.slice(0, Math.max(3, Math.min(w.length, w.length - 2)));
        const sozcukler = metin.replace(/[^a-zçğıöşüâîû ]/g, ' ').split(/\s+/);
        bak(!sozcukler.some((s) => s.startsWith(kok)), `${ad}: ipucu yanıtı söylüyor ("${k.ipucu}")`);
    }
    if (r.tur === 'resim' || r.tur === 'ingilizce') {
        bak(k.resim && fs.existsSync(kokten(KLASOR + k.resim + '.svg')), `${ad}: resmi yok (${k.resim})`);
        bak(!!ikonlar[KLASOR + k.resim + '.svg'], `${ad}: resmi data/icons.json'da yok`);
    } else bak(!k.resim, `${ad}: bu rota resimsiz`);
    if (r.tur === 'atasozu') {
        bak(k.ipucu.split('___').length === 2, `${ad}: cümlede tek boşluk olmalı`);
        bak(k.anlam && k.anlam.length <= 60 && k.anlam.endsWith('.'), `${ad}: anlamı yok ya da uzun`);
    }
}
/* İki yanıtlı kelimeler: ipucu ayırt edici sözü taşımalı (metin değişirse bu söz de bilerek değişsin). Resimsiz tanımda zorunlu;
   atasözünde cümlenin kendisi, resimli rotada resim ayırt eder. */
const AYIRT = {
    'ZİL': /ders/, 'ATEŞ': /ısınırız/, 'KUPA': /kulplu/, 'KİRAZ': /tatlı.*küpe/, 'KOLTUK': /tek kişi/, 'LAMBA': /masada/,
    'SABAH': /kahvaltı/, 'KÖPRÜ': /üzerinden yürüyüp/, 'BAHÇE': /salıncağı/, 'MÜZİK': /dersi/, 'TAKVİM': /duvarda/, 'TERAZİ': /iki kefesi/, 'ASTRONOT': /ay'da/,
};
const esli = hepsi.filter((x) => x.k.es);
bak(esli.length >= 20 && Object.keys(AYIRT).every((w) => esli.some((x) => x.k.w === w)), 'AYIRT kelimelerinin öteki yanıtı ESLER içinde yazmalı');
for (const { r, k } of esli) {
    bak(k.es.length === k.w.length && k.es !== k.w, `${k.w} ↔ ${k.es}: harf sayısı aynı olmalı`);
    if (AYIRT[k.w] || r.tur === 'tanim') bak(AYIRT[k.w] && AYIRT[k.w].test(kucuk(k.ipucu)), `${k.w}: ipucu ${k.es} yanıtını dışarıda bırakmıyor ("${k.ipucu}")`);
}
const kullanilan = new Set(hepsi.map((x) => x.k.resim).filter(Boolean));
for (const f of fs.readdirSync(kokten(KLASOR))) bak(kullanilan.has(f.replace('.svg', '')), `kullanılmayan resim: ${f}`);
for (const r of ROTALAR) for (const [i, d] of r.duraklar.entries()) bak(d.length >= 8, `${r.no}-${i + 1}: yalnız ${d.length} kelime (kaçan kelimenin yerine yenisi gelebilmeli)`);
bak(YAVRULAR.length === 18 && new Set(YAVRULAR.map((y) => y.tur + y.renk)).size === 18 && new Set(YAVRULAR.map((y) => y.ad)).size === 18, '18 ayrı yavru olmalı');
for (let i = 0; i < 18; i += 3) bak(new Set(YAVRULAR.slice(i, i + 3).map((y) => y.tur)).size === 3, `${i / 3 + 1}. rotada aynı tür iki kez`);

/* ── 2) Harf havuzu ── */
const rnd = tohumlu(7);
for (const { r, k } of hepsi) for (let n = 0; n < 30; n++) {
    const H = M.havuz(k.w, r.dil, r.celdirici, rnd, k.es), kendi = new Set(k.w), cel = H.filter((h) => !kendi.has(h));
    const tamam = [...kendi].every((h) => H.includes(h)) && new Set(H).size === H.length && cel.length === r.celdirici && H.length <= 18 && H.every((h) => M.HARFLER[r.dil].includes(h)) && !cel.some((h) => k.es.includes(h));
    if (!tamam || n === 0) bak(tamam, `${k.w}: havuz bozuk ${H.join('')}`);
    if (n === 0) {
        const benzer = M.BENZER[r.dil].flatMap(([a, b]) => [[a, b], [b, a]]).filter(([a, b]) => kendi.has(a) && !kendi.has(b));
        if (benzer.length) bak(benzer.some(([, b]) => cel.includes(b)), `${k.w}: çeldiricilerde benzer harf yok`);
    }
}
bak(new Set([...Array(12)].map(() => M.havuz('ELMA', 'tr', 6, rnd).join(''))).size > 8, 'havuzun sırası her seferinde değişmeli');

/* ── 3) Bot: 18 durak, üç tür oyuncu ── */
function oyna(i, isabet, r, ayar) {
    const D = M.kur(ROTALAR[Math.floor(i / 3)], i % 3, { rnd: r, ...ayar }), gorulen = [];
    let adim = 0;
    for (;;) {
        gorulen.push(D.kelime.w);
        const no = D.no;
        while (D.durum === 'oyun') {
            if (++adim > 3000) return { D, takildi: true, gorulen };
            const kalan = D.havuz.filter((h) => !D.basilan.has(h)), dogru = kalan.filter((h) => D.kelime.w.includes(h));
            const h = r() < isabet && dogru.length ? dogru[0] : kalan[Math.floor(r() * kalan.length)], once = D.balon, s = M.bas(D, h);
            if (s.tip === 'yok' || (s.tip === 'yanlis' && D.durum === 'oyun' && D.balon !== once - 1)) return { D, takildi: true, gorulen };
            if (M.bas(D, h).tip !== 'yok') return { D, takildi: true, gorulen };           // aynı harfe ikinci basış sayılmaz
        }
        if (D.no < no) return { D, takildi: true, gorulen };                                // yol geri gitmez
        if ([...D.kelime.w].some((h) => !D.acik.has(h))) return { D, takildi: true, gorulen };   // sonuçta doğrusu görünür
        if (!M.ileri(D)) return { D, gorulen };
    }
}
let parasut = 0;
for (let i = 0; i < 18; i++) for (const isabet of [0, 0.5, 1]) for (let n = 0; n < 40; n++) {
    const s = oyna(i, isabet, tohumlu(i * 1000 + n * 7 + isabet * 100));
    parasut += s.D.parasut;
    const tamam = !s.takildi && s.D.no === 4 && s.D.parasut === s.gorulen.length - 4;
    const tekrarsiz = s.gorulen.length > ROTALAR[Math.floor(i / 3)].duraklar.flat().length || new Set(s.gorulen).size === s.gorulen.length;
    if (!tamam || !tekrarsiz || n === 0) bak(tamam && tekrarsiz, `durak ${M.anahtar(i)} (isabet ${isabet}): bitmedi, takıldı ya da kelime tekrarladı`);
    if (isabet === 1 && n === 0) bak(M.yildiz(s.D) === 3, `durak ${M.anahtar(i)}: kusursuz oyun 3 yıldız olmalı`);
}
bak(parasut > 50, 'rastgele bot hiç paraşüt açmadı: kaybetme yolu denenmemiş');
{   // görülen kelime, öbek tükenene kadar yeniden seçilmez
    const ilk = oyna(0, 1, tohumlu(3)), ikinci = oyna(0, 1, tohumlu(4), { gorulen: ilk.gorulen });
    bak(!ikinci.gorulen.some((w) => ilk.gorulen.includes(w)), 'ikinci oynayışta aynı kelimeler geldi');
}

/* ── 4) Kurallar ── */
const kur = (w, i = 0) => { const D = M.kur(ROTALAR[i], 0, { rnd: tohumlu(5) }), k = ROTALAR[i].duraklar.flat().find((x) => x.w === w); D.kelime = k; D.havuz = M.havuz(w, ROTALAR[i].dil, 6, tohumlu(1)); D.acik = new Set(); return D; };
{
    const D = kur('SAAT');
    const s = M.bas(D, 'A');
    bak(s.tip === 'dogru' && s.kutular.join() === '1,2', 'iki kez geçen harf tek dokunuşta iki kutuyu doldurmalı');
    bak(M.bas(D, 'Q').tip === 'yok' && D.balon === 6, 'havuzda olmayan harf ceza vermemeli');
    M.bas(D, D.havuz.find((h) => !'SAAT'.includes(h)));
    bak(D.balon === 5 && D.yanlis === 1, 'yanlış harf bir balon söndürmeli');
    M.bas(D, 'S'); M.bas(D, 'T');
    bak(D.durum === 'kazandi' && M.puan(D) === 4 * 20 + 5 * 15, 'puan: harf × 20 + kalan balon × 15');
}
{
    const D = kur('ELMA'), h = M.ampul(D);
    bak(h && 'ELMA'.includes(h) && D.acilan === h, 'ampul kelimeden bir harf açmalı');
    bak(M.ampul(D) === null, 'ampul kelime başına bir kez');
    bak(M.yildiz(D) === 2, 'ampul kullanılan durak en çok 2 yıldız');
    const E = kur('KUPA'); M.bas(E, 'K'); M.bas(E, 'U'); M.bas(E, 'P');
    bak(M.ampul(E) === null && E.durum === 'oyun', 'son harfi ampul açamaz');
}
{
    const D = kur('ELMA');
    const y = (o) => M.yildiz(Object.assign({ parasut: 0, yanlis: 0, ampul: 0 }, o));
    bak([y({}), y({ yanlis: 4 }), y({ yanlis: 5 }), y({ parasut: 1, yanlis: 6 }), y({ parasut: 2, yanlis: 12 }), y({ ampul: 1 })].join() === '3,3,2,2,1,2', 'yıldız ölçüsü');
    const e = (o) => M.eksikYildiz(Object.assign({ parasut: 0, yanlis: 0, ampul: 0 }, o)).join('+');
    bak([e({}), e({ yanlis: 4 }), e({ ampul: 1 }), e({ yanlis: 5 }), e({ ampul: 2, yanlis: 9, parasut: 1 })].join('|') === '||ampulsüz|en çok 4 yanlış|ampulsüz+en çok 4 yanlış', 'eksik yıldızın nedeni');
    D.gecen = ['KEDİ', 'ELMA']; D.no = 1; D.yanlis = 2; D.ampul = 1;
    const E = M.kur(ROTALAR[0], 0, { rnd: tohumlu(9), yarim: M.yarim(D) });
    bak(E.no === 1 && E.yanlis === 2 && E.ampul === 1 && E.gecen[0] === 'KEDİ' && E.kelime.w !== 'KEDİ', 'yarım durak kaldığı kelimeden sürmeli');
}

/* ── 5) Kayıt ve kilitler ── */
const aciklar = (S) => [...Array(18).keys()].filter((i) => M.acik(S, i)).map(M.anahtar).join(' ');
bak(aciklar(M.kayit(null)) === '1-1' && M.kaldigi(M.kayit(undefined)) === 0, 'yeni çocuk 1-1 ile başlar');
{
    const ham = { plays: 31, saved: 24, best: { 1: 900, 2: 0, 3: 460, 4: 0 }, baskaAlan: 'dursun' }, S = M.kayit(JSON.parse(JSON.stringify(ham)));
    bak(S.plays === 31 && S.saved === 24 && S.best[1] === 900 && S.best[3] === 460 && S.baskaAlan === 'dursun', 'eski kayıt bozulmamalı');
    bak(aciklar(S) === '1-1 5-1', `eski İngilizce rekoru olan çocukta İngilizce rotası açık gelmeli (${aciklar(S)})`);
    bak(aciklar(M.kayit({ best: { 2: 10, 4: 10 } })) === '1-1 2-1 3-1 4-1 6-1', 'eski Yamaç ve Zirve rekoru 2, 3, 4 ve 6. rotayı açar');
}
{
    let S = M.kayit(null);
    const bitir = (i, y = 1) => { M.durakBitti(S, i, y); S = M.kayit(JSON.parse(JSON.stringify(S))); };     // her durak kaydedilip yeniden okunur
    S.best[2] = 500; bitir(0);
    bak(aciklar(S) === '1-1 1-2', 'yeni kayıtta puan almak rota açmaz, durak bitirmek sıradakini açar');
    bitir(1); bitir(2); bak(aciklar(S) === '1-1 1-2 1-3 2-1', 'rota 1 bitince rota 2 açılır');
    bitir(3); bitir(4); bitir(5); bak(aciklar(S).endsWith('2-3 3-1 5-1'), 'rota 2 bitince 3 ve İngilizce açılır');
    bitir(6); bitir(7); bitir(8); bak(aciklar(S).endsWith('3-3 4-1 5-1') && !M.acik(S, 15), 'rota 3 bitince 4 açılır, 6 kapalı');
    bitir(9); bitir(10); bitir(11); bak(M.acik(S, 15) && M.kaldigi(S) === 12, 'rota 4 bitince 6 açılır; sıra İngilizce rotasında');
    bitir(12); bitir(13); bitir(14); bitir(15); bitir(16); bak(!M.tamam(S), '17 durakla tamam sayılmaz');
    bak(M.durakBitti(S, 17, 3) === true && M.durakBitti(S, 17, 1) === false && S.durak['6-3'] === 3, 'yavru bir kez albüme girer, yıldız düşmez');
    bak(M.tamam(S) && S.yavru.length === 18 && M.kaldigi(S) === 0, '18 durak tamam');
}

console.log(hata ? `✗ ${hata} hata, ${gecen} geçti` : `✓ ${gecen} denetim geçti (${hepsi.length} kelime, 18 durak × 120 bot oyunu)`);
process.exit(hata ? 1 : 0);
