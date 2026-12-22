// Zıp'ın oyun bulucusu (js/zip-bul.js): çocuk cümlesi → oyunlar. Çalıştır: npm run test:zip-bul
// Tarayıcı gerekmez. Beklenen: `bas` ilk 3 sonuçta, `var` listede herhangi bir yerde, `yok` listede hiç, `durum` sonucun türü.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const ZipBul = require('../js/zip-bul.js');
const veri = JSON.parse(readFileSync(new URL('../data/games.json', import.meta.url), 'utf8'));
// Hub'daki kartlar gibi: tek kişilik kayıtlar, ardından online olanlar (js/app.js allCards)
const acik = veri.games.filter((g) => g.active);
const oyunlar = [...acik.filter((g) => g.module).map((g) => ({ ...g, online: false })),
    ...acik.filter((g) => g.online).sort((a, b) => a.online.order - b.online.order).map((g) => ({ ...g, online: true }))];
const yeni = acik.filter((g) => g.added).sort((a, b) => (a.added < b.added ? 1 : -1)).slice(0, 5).map((g) => g.slug);

const DENE = [
    // sahibinin örnekleri ve sık istekler
    ['zıplamalı hayvanlı toplama', { bas: ['zipla-topla'] }],
    ['zıplayan bir oyun istiyorum', { bas: ['zipla-topla', 'buz-kulesi'] }],
    ['hayvanlı oyun', { bas: ['zipla-topla'], yok: ['matematik'] }],
    ['Futbol oynamak istiyorum', { bas: ['penalti', 'penalti-mp'], yok: ['satranc'] }],
    ['boyama yapmak istiyorum', { bas: ['boyama', 'sayilarla-boyama'] }],
    ['resim çizmek istiyorum', { bas: ['tuval'] }],
    ['matematik', { bas: ['matematik'] }],
    ['toplama çıkarma', { bas: ['matematik'], yok: ['zipla-topla'] }],
    ['yıldız toplamalı', { var: ['zipla-topla'] }],
    ['İngilizce öğrenmek istiyorum', { var: ['kelime-balonu', 'kelime-canavarlari'] }],
    ['uzay oyunu', { bas: ['space-waves', 'yercekimi-yolculugu'] }],
    ['roketli', { bas: ['yercekimi-yolculugu'] }],
    ['müzikli olsun', { bas: ['ritim-kosusu', 'ritim-sorulari'] }],
    ['balon patlatmaca', { bas: ['balon-labirenti', 'kelime-balonu'] }],
    ['labirentte kaybolmak', { bas: ['labirent-dunyasi', 'labirent-avcisi'] }],
    ['çiftlik', { bas: ['bilgi-ciftligi'] }],
    ['robotlu kodlama', { bas: ['kod-macerasi'] }],
    ['kar topu oynamak', { bas: ['kardan-adam-bahcesi'] }],
    ['kardan adam', { bas: ['kardan-adam-bahcesi'] }],
    ['hafıza kartları', { bas: ['hafiza-kartlari'] }],
    ['satranç', { bas: ['satranc'] }],
    ['sincap', { bas: ['zipla-topla'], yok: ['matematik', 'satranc', 'boyama'] }],
    ['ev yapma', { bas: ['lego-world'] }],
    ['alfabe', { bas: ['harf-tanima'] }],
    ['para üstü', { bas: ['matematik-kafe'] }],
    ['3d oyun', { var: ['lego-world', 'labirent-dunyasi'] }],
    ['yılan', { bas: ['bilgi-yilani'] }],
    ['dedektif', { bas: ['bilim-dedektifi'] }],
    ['on parmak', { bas: ['on-parmak'] }],
    ['tetris', { bas: ['tetris'] }],
    // bildikleri oyunlar
    ['minecraft gibi', { bas: ['lego-world'] }],
    ['uno', { bas: ['son-kart'] }],
    ['mario', { bas: ['zipla-topla'] }],
    ['wordle', { bas: ['gunluk-kelime', 'kelime-tahmin'] }],
    // yaş, arkadaş
    ['5 yaşındayım hayvanları seviyorum', { yas: [5, 5], yok: ['bilgi-ciftligi', 'kelime-canavarlari'] }],
    ['2. sınıfa gidiyorum matematik oynamak istiyorum', { yas: [7, 8], bas: ['matematik'] }],
    ['anaokulu harf', { yas: [4, 5], bas: ['harf-tanima'], yok: ['lingo'] }],
    ['arkadaşımla futbol', { bas: ['penalti-mp'] }],
    ['iki kişilik oyun', { var: ['penalti-mp', 'ates-buz', 'zipla-topla-coop'], yok: ['matematik'] }],
    ['kardeşimle zıplamalı', { bas: ['zipla-topla-coop'] }],
    // istemediği
    ['hayvanlı ama matematik olmasın', { bas: ['zipla-topla'], yok: ['bilgi-yilani', 'bilgi-madencisi'] }],
    ['matematik istemiyorum zıplamalı istiyorum', { bas: ['zipla-topla'], yok: ['matematik'] }],
    // yazım yanlışları, ek, büyük harf, aksan
    ['ziplmali', { bas: ['zipla-topla'] }],
    ['FUTBOL', { bas: ['penalti'] }],
    ['futbıl', { bas: ['penalti'] }],
    ['İNGİLİZCE', { var: ['kelime-balonu'] }],
    ['ingilzce', { var: ['kelime-balonu'] }],
    ['labrent', { bas: ['labirent-dunyasi'] }],
    ['hayvanli', { bas: ['zipla-topla'] }],
    ['boyma', { bas: ['boyama'] }],
    ['matamatik', { bas: ['matematik'] }],
    // çocuk yazısı: birden çok yanlış, konuşur gibi, sesli harfsiz, bitişik/bölünmüş (sahibi istedi, 2026-12)
    ['ben zıblamalı oyun isdiyom', { bas: ['zipla-topla'] }],
    ['hayvnlı oyn istiyrum', { bas: ['zipla-topla'], yok: ['matematik'] }],
    ['zplamalı hyvanlı', { bas: ['zipla-topla'] }],
    ['futbl oynamk istiyrm', { bas: ['penalti'] }],
    ['mac yapcam arkdaşmla', { bas: ['penalti-mp'] }],
    ['arkadasimlan oyniycam', { var: ['penalti-mp', 'satranc'], yok: ['matematik', 'harf-tanima'] }],
    ['boyma yapcam', { bas: ['boyama', 'sayilarla-boyama'] }],
    ['rsim yapmk', { bas: ['tuval'], yok: ['lego-world'] }],
    ['mtematik oyunuu', { bas: ['matematik'] }],
    ['mtmtk', { bas: ['matematik'] }],
    ['çarpim tabılosu', { bas: ['matematik'], yok: ['tuval'] }],
    ['ingilice örencem', { bas: ['kelime-canavarlari'], yok: ['zipla-topla'] }],
    ['layberent', { bas: ['labirent-dunyasi'] }],
    ['blon patlatmca', { bas: ['balon-labirenti', 'kelime-balonu'] }],
    ['usay gemisi', { bas: ['space-waves'], durum: 'buldu' }],
    ['şarkili', { bas: ['ritim-kosusu'] }],
    ['bilgsyar', { bas: ['klavye-kasifi'], yok: ['bilgi-kulesi'] }],
    ['santranç', { bas: ['satranc'] }],
    ['yap boz', { bas: ['yapboz'] }],
    ['pazl yapmk isityorum', { bas: ['yapboz'] }],
    ['kardnadam', { bas: ['kardan-adam-bahcesi'] }],
    ['maynkraft', { bas: ['lego-world'] }],
    ['rabloks', { bas: ['lego-world'] }],
    ['lego dünyasi', { bas: ['lego-world'] }],
    ['zıplatopla', { bas: ['zipla-topla'] }],
    ['5 yasındaym boyma', { yas: [5, 5], bas: ['boyama'] }],
    ['5yaşındayım hayvanlıboyama', { yas: [5, 5], bas: ['boyama'] }],
    ['yedi yaşndayım matmatik', { yas: [7, 7], bas: ['matematik'] }],
    ['3 snıf', { yas: [8, 9], durum: 'sec' }],
    ['matmatik olmsın zıplmalı olsun', { bas: ['zipla-topla'], yok: ['matematik'] }],
    ['müzk olmsın', { durum: 'sec', yok: ['ritim-kosusu', 'ritim-sorulari'] }],
    ['arba yarışı', { durum: 'yakin' }],
    ['dinazor', { durum: 'yakin' }],
    ['uçk', { bas: ['space-waves'] }],
    ['iki kşilik', { var: ['penalti-mp'], yok: ['matematik'] }],
    ['çok sıkldm', { durum: 'sec' }],
    ['bi oyn bul bna', { durum: 'sec' }],
    ['bilmiom', { durum: 'sec' }],
    ['sen sçe', { durum: 'sec' }],
    ['meraba', { durum: 'sohbet' }],
    ['adın ne', { durum: 'sohbet' }],
    ['kjhkjh', { durum: 'yok' }],
    // sitede olmayan
    ['araba oyunu', { durum: 'yakin', bas: ['cevap-kosusu'] }],
    ['savaş oyunu', { durum: 'yakin', bas: ['satranc'], yok: ['zindan-okcusu'] }],
    ['prenses', { durum: 'yakin', var: ['boyama'] }],
    ['dinozor', { durum: 'yakin' }],
    // seçemeyen
    ['sen seç', { durum: 'sec', adet: 4 }],
    ['eğlenceli bir şey', { durum: 'sec', adet: 4 }],
    ['fark etmez', { durum: 'sec', adet: 4 }],
    ['6 yaşındayım', { durum: 'sec', yas: [6, 6], adet: 4 }],
    // anlaşılmayan, boş, tuhaf
    ['', { durum: 'bos' }],
    ['   ', { durum: 'bos' }],
    ['asdfgh', { durum: 'yok' }],
    ['?!?!', { durum: 'bos' }],
    ['😀', { durum: 'bos' }],
    ['<img src=x onerror=alert(1)>', {}],
    ['x'.repeat(5000), { durum: 'yok' }],
    ['oyun oynamak istiyorum', { durum: 'sec', adet: 4 }],
    ['kısa bir oyun', { durum: 'sec', adet: 4 }],
    ['çarpım tablosu', { bas: ['matematik'], yok: ['tuval', 'boyama'] }],
    ['tavşan', { bas: ['donanim-dagi'] }],
    ['yeni oyunlar', { bas: yeni.slice(0, 1) }],
];

let hata = 0;
const goster = process.argv.includes('--goster');
for (const [cumle, b] of DENE) {
    const s = ZipBul.ara(cumle, oyunlar, { yeni });
    const L = s.oyunlar.map((o) => o.slug);
    const sorun = [];
    for (const x of b.bas || []) if (!L.slice(0, 3).includes(x)) sorun.push(`${x} ilk 3'te değil`);
    for (const x of b.var || []) if (!L.includes(x)) sorun.push(`${x} yok`);
    for (const x of b.yok || []) if (L.includes(x)) sorun.push(`${x} olmamalı`);
    if (b.durum && s.durum !== b.durum) sorun.push(`durum ${s.durum}, beklenen ${b.durum}`);
    if (!b.durum && s.durum === 'buldu' && !L.length) sorun.push('liste boş');
    if (b.yas && JSON.stringify(s.yas) !== JSON.stringify(b.yas)) sorun.push(`yaş ${JSON.stringify(s.yas)}`);
    if (b.adet && L.length !== b.adet) sorun.push(`${L.length} oyun`);
    if (sorun.length) hata += 1;
    if (sorun.length || goster) console.log(`${sorun.length ? '✗' : '✓'} "${cumle.slice(0, 50)}" [${s.durum}] ${s.adlar.join(' + ')} → ${L.join(', ')}${sorun.length ? '\n    ' + sorun.join('; ') : ''}`);
}

for (const y of ZipBul.YOK) for (const s of y.oyun) if (!acik.some((g) => g.slug === s)) { hata += 1; console.log(`✗ YOK "${y.ad}": katalogda yok ${s}`); }
// Her oyun en az bir hazır kavramla bulunabilmeli; her kavram en az bir oyuna çıkmalı
const kavramlar = Object.keys(ZipBul.KAVRAM).filter((k) => !['arkadas', 'yeni'].includes(k));
for (const k of kavramlar) if (!oyunlar.some((o) => o.anlat.includes(k))) { hata += 1; console.log(`✗ "${k}" kavramına uyan oyun yok`); }
for (const o of oyunlar) {
    const s = ZipBul.ara(o.name, oyunlar, {});
    if (!s.oyunlar.slice(0, 2).some((x) => x.slug === o.slug)) { hata += 1; console.log(`✗ adı yazılınca bulunmuyor: ${o.name} → ${s.oyunlar.slice(0, 4).map((x) => x.slug).join(', ')}`); }
}
// Üretilmiş yazım yanlışları: sık istenen sözcükler × her yanlış türü → aynı kavram anlaşılmalı
const YANLIS = { zipla: 'zıplamalı', kos: 'koşmalı', yaris: 'yarışmalı', hayvan: 'hayvanlı', yilan: 'yılanlı', canavar: 'canavar', futbol: 'futbol', balon: 'balonlu', labirent: 'labirent', bulmaca: 'bulmaca', yapboz: 'yapboz',
    hafiza: 'hafıza', satranc: 'satranç', boya: 'boyama', resim: 'resim', renk: 'renkler', muzik: 'müzik', kod: 'kodlama', bilgisayar: 'bilgisayar', harf: 'harfler', kelime: 'kelimeler', ingilizce: 'ingilizce', sayi: 'sayılar',
    matematik: 'matematik', ciftlik: 'çiftlik', sekil: 'şekiller', uzay: 'uzay', insa: 'minecraft', arkadas: 'arkadaşımla' };
const TUS = ['qwertyuıopğü', 'asdfghjklşi', 'zxcvbnmöç'];
const yanTus = (h) => TUS.flatMap((r) => (r.includes(h) ? [r[r.indexOf(h) - 1], r[r.indexOf(h) + 1]] : [])).filter(Boolean);
const TUR = {
    eksik: (w) => [...w].map((_, i) => w.slice(0, i) + w.slice(i + 1)).slice(1),
    'yer değişmiş': (w) => [...w].slice(1).map((_, i) => w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2)),
    çift: (w) => [...w].map((h, i) => w.slice(0, i) + h + w.slice(i)),
    'yan tuş': (w) => [...w].flatMap((h, i) => yanTus(h).map((k) => w.slice(0, i) + k + w.slice(i + 1))),
    bölünmüş: (w) => [...w].map((_, i) => w.slice(0, i) + ' ' + w.slice(i)).slice(3, -2),
};
let anlasilan = 0, denenen = 0;
for (const [ad, uret] of Object.entries(TUR)) {
    let ok = 0, n = 0;
    for (const [id, w] of Object.entries(YANLIS)) for (const y of new Set(uret(w))) { n += 1; if (ZipBul.coz(y).gruplar.some((g) => g.L.includes(id))) ok += 1; }
    if (ok / n < 0.97) { hata += 1; console.log(`✗ yazım yanlışı (${ad}): ${n} yazılıştan ${ok} anlaşıldı`); }
    anlasilan += ok; denenen += n;
}
// Adını bilmeyen çocuk oyunu görünüşüyle anlatır (sahibi sordu: "yuvarlak delik olan oyunu istiyorum" yazsa Obur Delik çıkar mı?)
// zip-tarif.txt: "slug: tarif; tarif"; çoğunu oyun kodunu görmeyen biri yazdı. "!" ile başlayan ilk sırada çıkmalı
const TARIF = readFileSync(new URL('zip-tarif.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).split(';').map((t) => t.trim()).filter(Boolean)]; });
let tarif = 0, ilkUc = 0;
for (const [slug, L] of TARIF) for (const t of L) {
    const sart = t.startsWith('!'), k = ZipBul.ara(sart ? t.slice(1) : t, oyunlar, { yeni }).oyunlar.findIndex((o) => o.slug === slug);
    tarif += 1; if (k >= 0 && k < 3) ilkUc += 1;
    if (sart && k !== 0) { hata += 1; console.log(`✗ tarif: "${t.slice(1)}" → ${slug} ilk sırada değil (${k + 1})`); }
    else if (goster && (k < 0 || k > 2)) console.log(`· "${t}" → ${slug} ilk 3'te değil`);
}
if (ilkUc / tarif < 0.94) { hata += 1; console.log(`✗ ${tarif} tariften ${ilkUc} ilk 3'te`); }
for (const g of acik) if (!TARIF.some(([s]) => s === g.slug)) { hata += 1; console.log(`✗ zip-tarif.txt: ${g.slug} için tarif yok`); }
// Doğru yazılmış sözcük bozulmasın: oyun tanıtımlarındaki sözcükler "düzeltilip" başka isteğe dönmemeli
const ek = ZipBul.ekSozler(oyunlar), duz = (s) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const METIN = new Set(acik.flatMap((g) => duz(`${g.about} ${g.short}`).split(/[^a-z0-9]+/).filter(Boolean)));
const bozulan = [...METIN].filter((w) => { const c = ZipBul.coz(w, ek); return c.T.join(' ') !== w && (c.gruplar.length || c.yok); });
if (bozulan.length > METIN.size * 0.045) { hata += 1; console.log(`✗ doğru yazılmış ${METIN.size} sözcükten ${bozulan.length} bozuldu: ${bozulan.slice(0, 40).join(', ')}`); }
// Tersi: sıradan sözcük "düzeltilip" oyun isteğine dönmesin
for (const w of ('okulda öğretmenim güneş yağmur sabah akşam bugün yarın hafta kitap defter kalem çanta masa sandalye pencere kapı telefon televizyon film konuşmak biliyorum geldim gördüm başladı bitti devam kazandım bölüm başka '
    + 'tamam belki gerçek doğru yanlış kötü güçlü şimdi hemen burada nerede neden çünkü sadece herkes kimse mesela istanbul ankara bayram hediye misafir komşu bisiklet mutlu üzgün yorgun ekmek peynir çikolata elma limon çorba '
    + 'büyük uzun sıcak temiz dede teyze amca ödev cuma ocak haziran eylül lütfen acaba galiba evet pantolon atkı salon balkon merdiven asansör sokak ayakkabı kulak bacak arada sana biri altta üstte hayat ücretsiz kocaman gelecek hazır bekle göster').split(' ')) {
    const c = ZipBul.coz(w, ek);
    if (c.gruplar.length || c.yok) { hata += 1; console.log(`✗ sıradan sözcük oyun isteği sanıldı: ${w} → ${c.yok ? c.yok.ad : c.gruplar[0].L} (${c.T})`); }
}
console.log(hata ? `\n${hata} hata` : `Tamam: ${DENE.length} cümle, ${oyunlar.length} oyun adı, ${kavramlar.length} kavram, ${denenen} yanlış yazılıştan ${anlasilan} anlaşıldı, ${tarif} tariften ${ilkUc} ilk 3'te`);
process.exit(hata ? 1 : 0);
