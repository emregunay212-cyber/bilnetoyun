/* ============================================
   Çizim Kutusu — kural ve biçim testi (Node; tarayıcı ve veritabanı gerekmez, birkaç saniye).
   --------------------------------------------
   Kurallar database.rules.json'dan OKUNUR ve çalıştırılır (tests/helpers/kural-veritabani.js): gevşerse bu test düşer.
     • izin tablosu: kim okur, ekler, değiştirir, siler; ek alan, dev metin, bozuk desen, eski saat, sahte anahtar girmez
     • k deseni gerçek dil bilgisiyle aynı şeyi kabul eder (20 000 rastgele metin) ve en kötü 24 000 harfte hızlıdır
     • motorun yazdığı her kayıt (rastgele çizimler, 12 kare, 300 renk) kuraldan geçer ve aynı resmi geri verir
     • parça: kes, dışını sil, kırp, yaz / oku, kimlik, indirilecek liste; kuraldan geçer
     • öteki kurallar değişmedi; cihazdaki defter hesaba eşitlenen anahtarlar arasında değil
   Çalıştırma: node tests/tuval-kutu-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const gerek = createRequire(import.meta.url);
const { KuralliVeritabani, YONETICI, UYE, ZAMAN } = gerek('./helpers/kural-veritabani.js');
const M = gerek('../js/games/tuval-motor.js'), CP = gerek('../js/cizim-parca.js');
const metin = (y) => fs.readFileSync(new URL('../' + y, import.meta.url), 'utf8');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const R = tohumlu(2612), tam = (n) => Math.floor(R() * n);

const SIMDI = Date.UTC(2026, 11, 23, 12), ID = '-Ocd3fGhIjKlMnOpQrSt', ID2 = '-Ocd3fGhIjKlMnOpQrSu';
const yeniVt = () => new KuralliVeritabani({ saat: () => SIMDI });
const RESIM = { v: 1, en: 16, boy: 16, hiz: 1, p: 'ff0000,00ff00', k: '3c.0,14.1,3k.2' };   // 120 + 40 + 128 ≠ 256: biçim doğru, resim bozuk
const SAGLAM = { ...RESIM, k: '3c.0,14.1,2o.2', t: ZAMAN };                                    // 120 + 40 + 96 = 256
const PARCA = { ad: 'Kırmızı balık', grup: 'hayvan', en: 2, boy: 2, p: 'ff0000', k: '1.0,3.1', t: ZAMAN };

/* ── 1) Çizim ekleme: herkese açık, ama yalnız tam biçimiyle ── */
const ekle = (auth, o, id = ID) => { const vt = yeniVt(); return vt.yaz(auth, 'cizimler/' + id, o).izin; };
bak(ekle(null, SAGLAM), 'kimliksiz çocuk geçerli resim ekleyebilmeli');
bak(ekle(UYE, SAGLAM), 'Google ile girmiş çocuk da ekleyebilmeli');
const yoksun = (a) => { const o = { ...SAGLAM }; delete o[a]; return o; };
const uzunK = (fazla) => Array.from({ length: 6000 }, (_, i) => (i < fazla ? '11.1' : '1.1')).join();   // 23 999 + fazla harf, biçimi doğru
// Çizimde de parçada da aynı olan sınırlar: boy alanları, renk listesi, kareler
const boylar = (o, alt) => ['en', 'boy'].flatMap((a) => [alt - 1, 65, alt + 0.5, 1e9, -32, String(alt), true, { a: alt }].map((v) => [`${a} = ${JSON.stringify(v)}`, { ...o, [a]: v }]));
const renkler = (o) => ['', 'FF0000', '#ff0000', 'ff0000,', ',ff0000', 'ff0000,,00ff00', 'fff', 'ff00000', 'ff0000 ', '<img src=x onerror=alert(1)>', Array(256).fill('ff0000').join(), 112233, true, { a: 'ff0000' }]
    .map((v) => ['p = ' + JSON.stringify(v).slice(0, 30), { ...o, p: v }]);
const kareler = (o) => [['boş', ''], ['yazı', 'benim adim ayse'], ['noktasız', '3,5'], ['ortada adet yok', '3.0,.1'], ['ortada noktasız', '3.0,5,3.1'], ['çift ayraç', '3.0,,5.1'], ['başta ayraç', ',3.0'], ['sonda ayraç', '3.0,'], ['sonda nokta', '3.0,3.'], ['başta uzun adet', '3000.1'],
    ['ortada uzun adet', '3.0,3000.1'], ['sonda uzun renk', '3.100'], ['ortada uzun renk', '3.100,3.0'], ['üç parçalı', '3.1.1'], ['büyük harf', 'A.1'], ['HTML', '3.0<script>'], ['24 001 harf', uzunK(2)], ['5 MB', Array(1250000).fill('1.1').join()], ['sayı', 3.1], ['nesne', { a: '3.1' }]]
    .map(([ne, v]) => ['k ' + ne, { ...o, k: v }]);
const saatler = (o) => [SIMDI - 1, SIMDI + 864e5, 'dün', true].map((v) => ['saat = ' + v, { ...o, t: v }]);
const OLMAZ = [
    ['ad alanı', { ...SAGLAM, ad: 'Ayşe' }], ['hesap alanı', { ...SAGLAM, uid: 'x' }], ['iç içe ek alan', { ...SAGLAM, ek: { a: 1 } }],
    ['beğenilmiş gelen kayıt', { ...SAGLAM, d: 'b' }],
    ...['v', 'en', 'boy', 'hiz', 'p', 'k', 't'].map((a) => [a + ' eksik', yoksun(a)]),
    ...[2, 0, '1', true, { a: 1 }].map((v) => ['sürüm = ' + JSON.stringify(v), { ...SAGLAM, v }]), ...[3, -1, 0.5, '1', true, { a: 1 }].map((v) => ['hız = ' + JSON.stringify(v), { ...SAGLAM, hiz: v }]),
    ...boylar(SAGLAM, 16), ...renkler(SAGLAM), ...kareler(SAGLAM), ...saatler(SAGLAM),
    ['k 13 kare', { ...SAGLAM, k: Array(13).fill('74.1').join('|') }], ['k boş kare', { ...SAGLAM, k: '3.0||5.1' }], ['k sonda boş kare', { ...SAGLAM, k: '3.0|' }],
    ['düz metin kayıt', 'merhaba'], ['sayı kayıt', 5], ['dizi', [1, 2, 3]],
];
for (const [ne, o] of OLMAZ) for (const [kim, a] of [['kimliksiz', null], ['üye', UYE]]) bak(!ekle(a, o), `${kim}: "${ne}" reddedilmeliydi`);
bak(ekle(null, { ...SAGLAM, k: Array(12).fill('74.1').join('|') }), '12 kare kabul edilmeli');
bak(ekle(null, { ...SAGLAM, p: Array(255).fill('ff0000').join() }), '255 renk kabul edilmeli');
bak(uzunK(1).length === 24000 && ekle(null, { ...SAGLAM, k: uzunK(1) }), '24 000 harf kabul edilmeli');
for (const id of ['a', 'admin', ID + 'x', ID.slice(1) + 'x', '-Ocd3fGhIjKlMnOpQrS ', '-Ocd3fGhIjKlMnOpQrS<', '__proto__']) bak(!ekle(null, SAGLAM, id), `anahtar "${id}" reddedilmeliydi`);

/* ── 2) Okuma, değiştirme, silme, koleksiyonun tamamı ── */
{
    const vt = yeniVt();
    vt.koy('cizimler/' + ID, SAGLAM);
    vt.koy('cizimParcalari/cocuk-balik-0001', PARCA);
    const once = JSON.stringify(vt.agac), yol = 'cizimler/' + ID;
    for (const [kim, a] of [['kimliksiz', null], ['üye', UYE], ['e-postasız', { uid: 'x', token: {} }], ['benzer e-posta', { uid: 'x', token: { email: 'admin@bilnetoyun.com.tr' } }]]) {
        for (const y of ['cizimler', yol, yol + '/k', 'cizimParcalari', 'cizimParcalari/cocuk-balik-0001', '']) bak(!vt.oku(a, y).izin, `${kim} "${y}" okuyamamalı`);
        bak(!vt.sorgu(a, 'cizimler', { sirala: 't', sonN: 1 }).izin, kim + ' sorguyla da okuyamamalı');
        const Y = [
            ['üzerine yaz', yol, SAGLAM], ['sil', yol, null], ['tek alan değiştir', yol + '/k', '74.1'], ['beğen', yol + '/d', 'b'], ['alan sil', yol + '/k', null], ['ek alan', yol + '/ad', 'Ayşe'],
            ['hepsini sil', 'cizimler', null], ['hepsini değiştir', 'cizimler', { [ID2]: SAGLAM }], ['yarım kayıt', 'cizimler/' + ID2 + '/k', '74.1'], ['derin yazı', 'cizimler/' + ID2 + '/ek/a/b', 1],
            ['parça ekle', 'cizimParcalari/cocuk-kedi-0002', PARCA], ['parça sil', 'cizimParcalari/cocuk-balik-0001', null], ['parça değiştir', 'cizimParcalari/cocuk-balik-0001/ad', 'x'],
            ['kök', '', { cizimler: null }], ['yönetici ayarı', 'adminConfig/sound', 'off'],
        ];
        for (const [ne, y, v] of Y) bak(!vt.yaz(a, y, v).izin, `${kim}: ${ne} reddedilmeliydi`);
        bak(!vt.coklu(a, 'cizimler', { [ID2]: SAGLAM, [ID]: null }).izin, kim + ': geçerli eklemenin yanına silme sokulamamalı');
    }
    bak(JSON.stringify(vt.agac) === once, 'reddedilen yazılar ağacı değiştirmemeli');

    // Yönetici
    bak(vt.oku(YONETICI, 'cizimler').izin && vt.oku(YONETICI, 'cizimParcalari').izin, 'yönetici okuyabilmeli');
    bak(vt.yaz(YONETICI, yol + '/d', 'b').izin && vt.al(yol + '/d') === 'b', 'yönetici beğenebilmeli');
    bak(!vt.yaz(YONETICI, yol + '/d', 'x').izin, 'beğeni işareti yalnız "b"');
    bak(!vt.yaz(YONETICI, yol + '/k', null).izin, 'yönetici de yarım kayıt bırakamaz');
    bak(vt.yaz(YONETICI, yol + '/d', null).izin && vt.al(yol + '/d') === null, 'yönetici beğeniyi kaldırabilmeli');
    vt.koy('cizimler/' + ID2, SAGLAM);
    bak(vt.coklu(YONETICI, 'cizimler', { [ID]: null, [ID2]: null }).izin && vt.al('cizimler') === null, 'yönetici topluca silebilmeli');
    const parca = (o, id = 'cocuk-kedi-0002') => yeniVt().yaz(YONETICI, 'cizimParcalari/' + id, o).izin;
    bak(parca(PARCA), 'yönetici parça ekleyebilmeli');
    bak(parca({ ...PARCA, en: 1, boy: 64, k: uzunK(1) }) && parca({ ...PARCA, en: 64, boy: 1 }), 'parçada her boy 1-64 kabul edilmeli');
    for (const [ne, o, id] of [...[['', 'boş'], ['a'.repeat(41), '41 harf'], [5, 'sayı'], [true, 'doğru/yanlış'], [{ length: 5 }, 'nesne']].map(([v, n]) => ['ad ' + n, { ...PARCA, ad: v }]), ...['silah', '', 5, 'hayvanlar', 'xyuz'].map((v) => ['grup ' + v, { ...PARCA, grup: v }]),
        ...boylar(PARCA, 1), ...renkler(PARCA), ...kareler(PARCA), ...saatler(PARCA), ...['ad', 'grup', 'en', 'boy', 'p', 'k', 't'].map((a) => [a + ' eksik', { ...PARCA, [a]: null }]),
        ['iki kare', { ...PARCA, k: '4.1|4.1' }], ['ek alan', { ...PARCA, kimden: 'x' }], ['kötü kimlik', PARCA, 'Kedi Resmi'], ['uzun kimlik', PARCA, 'a'.repeat(49)]]) bak(!parca(o, id), `parça "${ne}" reddedilmeliydi`);
    bak(!yeniVt().yaz(YONETICI, 'cizimParcalari', null).izin, 'parçaların hepsi tek yazıyla silinemez (kaza)');
}

/* ── 3) REST: çocuğun kullandığı yol ── */
{
    const vt = yeniVt(), g = JSON.stringify({ ...SAGLAM, t: { '.sv': 'timestamp' } });
    const y = vt.rest({ yontem: 'POST', yol: '/cizimler.json', govde: g });
    bak(y.durum === 200 && /^-[\w-]{19}$/.test(y.govde.name) && vt.al('cizimler/' + y.govde.name).t === SIMDI, 'REST POST yeni kayıt açmalı, saat sunucudan');
    for (const [yontem, yol, govde] of [['GET', '/cizimler.json'], ['GET', `/cizimler/${y.govde.name}.json`], ['DELETE', `/cizimler/${y.govde.name}.json`, null], ['PUT', `/cizimler/${y.govde.name}.json`, g], ['PATCH', `/cizimler/${y.govde.name}.json`, '{"d":"b"}'], ['PUT', '/cizimler.json', '{}']])
        bak(vt.rest({ yontem, yol, govde }).durum === 401, `REST ${yontem} ${yol} kapalı olmalı`);
}

/* ── 4) k deseni ↔ gerçek dil bilgisi ── */
{
    const tamDesen = /^[0-9a-z]{1,3}\.[0-9a-z]{1,2}([,|][0-9a-z]{1,3}\.[0-9a-z]{1,2})*$/, harfler = '019az..,,||';
    let kabul = 0, fark = null;
    const dene = (k) => { const a = k.length >= 3 && tamDesen.test(k) && k.split('|').length <= 12, b = ekle(null, { ...SAGLAM, k }); if (a) kabul++; if (a !== b) fark = k; };
    for (let i = 0; i < 12000; i++) dene(Array.from({ length: 1 + tam(9) }, () => harfler[tam(harfler.length)]).join(''));
    const parcacik = () => [tam(1296).toString(36), tam(1296).toString(36)].map((s, i) => (i ? s.slice(0, 2) : s)).join('.');
    for (let i = 0; i < 8000; i++) {
        let k = Array.from({ length: 1 + tam(20) }, () => parcacik() + (R() < 0.2 ? '|' : ',')).join('').slice(0, -1);
        if (R() < 0.5) { const j = tam(k.length); k = k.slice(0, j) + harfler[tam(harfler.length)] + k.slice(j + (R() < 0.5 ? 1 : 0)); }
        dene(k);
    }
    bak(fark === null, 'kural ile dil bilgisi ayrışıyor: ' + fark);
    bak(kabul > 3000, 'rastgele metinlerin yeterince çoğu geçerli olmalı: ' + kabul);
    const t0 = performance.now();
    for (const k of ['1.1,'.repeat(6000).slice(0, 23999), 'a'.repeat(24000), '1.1|'.repeat(6000).slice(0, 23999), '.'.repeat(24000), '1'.repeat(3) + '.1' + ',1.1'.repeat(5998) + ',']) ekle(null, { ...SAGLAM, k });
    bak(performance.now() - t0 < 1000, 'en kötü metinler 1 sn\'den kısa sürmeli');
    // Gruplu uzun tekrar bazı desen motorlarında yığın taşırır; dosyada olmamalı (p'deki en çok 254 tekrar sorunsuz)
    const kk = JSON.parse(metin('database.rules.json')).rules.cizimler.$id.k['.validate'];
    bak(!/\)[*+{]/.test(kk), 'k kuralında gruplu tekrar olmamalı');
}

/* ── 5) Motorun yazdığı kayıt kuraldan geçer, aynı resim geri gelir ── */
{
    const cizimYap = (n, kare, renkSay, sik) => {
        const b = M.yeni(n);
        b.hiz = tam(3);
        b.kareler = Array.from({ length: kare }, () => Array.from({ length: 3 }, () => { const d = new Uint32Array(n * n); let v = 0; for (let i = 0; i < d.length; i++) { if (R() < sik) v = R() < 0.3 ? 0 : (0x1000000 | tam(renkSay) * 7919 % 0xffffff) >>> 0; d[i] = v; } return d; }));
        return b;
    };
    let red = 0, bozuk = 0, uzun = 0;
    for (let i = 0; i < 240; i++) {
        const b = cizimYap(M.BOYLAR[i % 5], 1 + tam(12), [2, 12, 60, 300][i % 4], [0.02, 0.2, 1][i % 3]), k = M.duzYaz(b), c = M.duzOku(k);
        if (!ekle(null, { ...k, t: ZAMAN })) red++;
        if (!c || c.kareler.some((q) => q.length !== b.n * b.n)) bozuk++;
        uzun = Math.max(uzun, k.k.length);
    }
    bak(!red && !bozuk, `motor kaydı: ${red} ret, ${bozuk} bozuk`);
    bak(uzun > 15000, 'sınıra yakın uzunluk da denenmeli: ' + uzun);
    bak(M.duzOku(RESIM) === null && ekle(null, { ...RESIM, t: ZAMAN }), 'kare sayısı tutmayan kayıt sunucuya girebilir, çözücü null döner (panel "Açılamadı" der)');
}

/* ── 6) Parça ── */
{
    const a = '#87ceeb', k = '#e8332c', _ = null;
    const kare = [a, a, a, a, a, k, k, a, a, k, a, k, a, k, k, k];           // 4×4: gökyüzü içinde, ortasında gökyüzü renkli delik olan şekil
    const p = CP.kes(kare, 4, 4, { x: 0, y: 0, en: 4, boy: 4 });
    const s = CP.disiniSil(p);
    bak(s.px.filter((r) => r === a).length === 1 && s.px[10] === a, 'dışını sil: yalnız kenardan bitişik renk gider, delik kalır');
    bak(p.px[0] === a, 'dışını sil özgün parçayı değiştirmemeli');
    const c = CP.kirp(s);
    bak(c.en === 3 && c.boy === 3, 'kırp: 3 × 3 kalmalı, ' + c.en + ' × ' + c.boy);
    bak(CP.kirp({ en: 2, boy: 1, px: [_, _] }) === null && CP.disiniSil({ en: 1, boy: 1, px: [_] }).px[0] === null, 'boş parça');
    bak(CP.kes(kare, 4, 4, { x: 3, y: 3, en: 9, boy: 9 }).px.length === 1 && CP.kes(kare, 4, 4, { x: 5, y: 0, en: 1, boy: 1 }) === null, 'kesim kâğıttan taşmaz');
    let kotu = 0;
    for (let i = 0; i < 400; i++) {
        const en = 1 + tam(64), boy = 1 + tam(64), sik = R(), P = { en, boy, px: [] };
        let v = _;
        for (let j = 0; j < en * boy; j++) { if (R() < sik) v = R() < 0.3 ? _ : '#' + (tam(200) * 65793 % 0xffffff).toString(16).padStart(6, '0'); P.px.push(v); }
        P.px[0] = k;
        const o = CP.yaz(P), g = CP.oku(o);
        if (!g || g.en !== en || g.boy !== boy || g.px.some((r, j) => r !== P.px[j])) kotu++;
        if (!yeniVt().yaz(YONETICI, 'cizimParcalari/' + CP.kimlik('Deneme ' + i), { ad: 'Deneme ' + i, grup: 'karo', ...o, t: ZAMAN }).izin) kotu++;
    }
    bak(!kotu, kotu + ' rastgele parça gidip gelmedi ya da kuraldan geçmedi');
    for (const o of [null, 5, 'x', {}, { en: 2, boy: 2, p: 'ff0000', k: '9.1' }, { en: 2, boy: 2, p: 'zz', k: '4.1' }, { en: 1e9, boy: 1e9, p: 'ff0000', k: '4.1' }, { en: 2, boy: 2, p: 'ff0000', k: '4.1|4.1' }, { get k() { throw new Error('x'); } }]) {
        let g = 'fırlattı';
        try { g = CP.oku(o); } catch (e) { /* aşağıda düşer */ }
        if (o && Object.getOwnPropertyDescriptor(Object(o), 'k')?.get) continue;    // JSON verisinde alıcı işlev olmaz
        bak(g === null, 'bozuk parça null olmalı: ' + JSON.stringify(o));
    }
    bak(/^cocuk-sapkali-balik-[0-9a-z]{4}$/.test(CP.kimlik('Şapkalı BALIK!')) && /^cocuk-igdir-/.test(CP.kimlik('Iğdır')) && /^cocuk-[0-9a-z]{4}$/.test(CP.kimlik('<>&')), 'kimlik Türkçe harfleri çevirmeli');
    const D = CP.disari({ b: { ...PARCA, ad: 'Zürafa', gizli: 1 }, a: { ...PARCA, ad: 'Çiçek', grup: 'doga' }, c: { ...PARCA, ad: 'Aslan' }, z: { ad: 'bozuk' } });
    bak(D.map((d) => d.ad).join() === 'Aslan,Zürafa,Çiçek' && Object.keys(D[0]).join() === 'id,ad,grup,en,boy,p,k', 'indirilecek liste: sıra ve alanlar ' + JSON.stringify(D[0]));
    const kuralGrup = JSON.parse(metin('database.rules.json')).rules.cizimParcalari.$id.grup['.validate'];
    const gruplar = 'yuz parca zip hayvan yiyecek doga tasit esya giyim sekil kisi karo harf';
    bak(CP.GRUPLAR.map((g) => g[0]).join(' ') === gruplar && kuralGrup.match(/\^\(([^)]*)\)\$/)[1].split('|').join(' ') === gruplar, 'grup listesi ile kural birebir aynı olmalı');
    for (const [grup] of CP.GRUPLAR) bak(yeniVt().yaz(YONETICI, 'cizimParcalari/cocuk-' + grup + '-0001', { ad: 'Deneme', grup, en: 2, boy: 2, p: 'ff0000', k: '4.1', t: ZAMAN }).izin, 'kural grubu almalı: ' + grup);
}

/* ── 7) Dokunulmaması gerekenler ── */
{
    const K = JSON.parse(metin('database.rules.json')).rules;
    bak(K['.read'] === false && K['.write'] === false, 'kök kapalı kalmalı');
    bak(Object.keys(K).sort().join() === '.read,.write,adminConfig,cizimParcalari,cizimler,leaderboards,lobbies,players,rooms,users', 'kural başlıkları: ' + Object.keys(K));
    bak(K.cizimler['.read'] === K.adminConfig['.write'] && K.cizimParcalari['.read'] === K.adminConfig['.write'], 'yönetici koşulu adminConfig ile aynı olmalı');
    // js/auth.js bu anahtarları yalnız cihazdan siler (cizimleriDevral); buluta giden liste GAME_SAVE_KEYS'tir
    const buluta = metin('js/auth.js').match(/const GAME_SAVE_KEYS = \[([\s\S]*?)\];/)[1];
    bak(!/tuval_/.test(buluta) && !/tuval_/.test(metin('js/progress.js')), 'Tuval resimleri ve gönderilenlerin özeti hesaba eşitlenmemeli');
    // Skor tablosu gibi eski yollar yeni kural dosyasıyla da çalışıyor
    const vt = yeniVt();
    bak(vt.yaz(null, 'leaderboards/tetris/a', { name: 'Ali', score: 5, timestamp: ZAMAN }).izin && !vt.yaz(null, 'leaderboards/tetris/b', { name: 'Ali', score: -5, timestamp: ZAMAN }).izin, 'skor tablosu kuralı bozulmamalı');
    bak(vt.yaz(UYE, 'users/uye-1/x', 1).izin && !vt.yaz(UYE, 'users/baska/x', 1).izin && !vt.oku(YONETICI, 'users/uye-1').izin, 'hesap kuralı bozulmamalı');
}

/* ── 8) Yeni dosyalarda tehlikeli kalıp yok ── */
for (const d of ['js/admin-cizimler.js', 'js/games/tuval-gonder.js', 'js/cizim-parca.js']) {
    const s = metin(d).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    bak(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|new Function/.test(s), d + ': HTML ya da kod olarak basma yok');
    bak(!/\p{Extended_Pictographic}/u.test(s), d + ': emoji yok');
}
bak(!/\buid\b|currentUser|displayName|player_?id|userAgent|\bAuth\b|authorization/i.test(metin('js/games/tuval-gonder.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'gönderme kodu kimlik okumamalı');

console.log(hata ? `\n✗ ${hata} hata, ${gecen} geçti` : `✓ Çizim Kutusu: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
