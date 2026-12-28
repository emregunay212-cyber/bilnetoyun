// CI planı (tools/ci-plani.js): hangi değişiklik hangi testleri getirir? Yanlış bir eşleme bozuk oyunu yayından önce kaçırır,
// o yüzden "emin değilsen tam" kuralı burada denenir. Tarayıcısız: node tests/ci-plani-motor.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const P = require('../tools/ci-plani.js');

let hata = 0;
const bekle = (kosul, mesaj) => { if (!kosul) { hata++; console.error('  HATA: ' + mesaj); } };
const oku = (d) => fs.readFileSync(new URL('../' + d, import.meta.url), 'utf8');

// Gerçek depo, ama "eski" hâli elle verilir
const o = P.ortam(null);
const dene = (degisen, eskiler = {}, yeniler = {}) => P.planla(degisen, { ...o,
    eski: (d) => (d in eskiler ? eskiler[d] : o.yeni(d)), yeni: (d) => (d in yeniler ? yeniler[d] : o.yeni(d)) });
const tam = (ad, p) => bekle(p.mod === 'tam', `${ad}: tam olmalı`);
const hizli = (ad, p, oyunlar, specler = []) => {
    bekle(p.mod === 'hizli', `${ad}: hızlı olmalı (${p.neden.join('; ')})`);
    bekle(oyunlar.every((s) => p.oyunlar.includes(s)), `${ad}: oyunlar ${p.oyunlar} (beklenen ${oyunlar})`);
    for (const t of specler) bekle(p.specler.includes(t) || p.motorlar.includes(t) || p.botlar.includes(t), `${ad}: ${t} koşmalı`);
    for (const t of P.TEMEL) bekle(p.specler.includes(t), `${ad}: temel test eksik: ${t}`);
};

// 1) Oyunun kendi dosyası → o oyunun testleri
hizli('iframe oyunu', dene(['games/patidoku/style.css']), ['patidoku'], ['patidoku.spec.js', 'patidoku-motor.mjs', 'oyun-cercevesi.spec.js']);
hizli('hub oyunu', dene(['js/games/tuval-motor.js']), ['tuval'], ['tuval.spec.js', 'tuval-saglam.spec.js', 'tuval-motor.mjs', 'tuval-kutu.spec.js']);
hizli('çizim dosyası', dene(['js/gorsel/kelime-balonu.js']), ['kelime-balonu'], ['kelime-balonu.spec.js']);
hizli('3B oyun', dene(['js/games/labirent-dunyasi.js']), ['labirent-dunyasi'], ['labirent-dunyasi.spec.js']);
hizli('ortak ad öneki', dene(['js/games/matematik-kafe.js']), ['matematik-kafe'], ['matematik-kafe.spec.js']);
hizli('ritim', dene(['games/ritim-kosusu/index.html']), ['ritim-kosusu'], ['ritim-kosusu-bot.mjs']);
bekle(!dene(['js/games/matematik-kafe.js']).oyunlar.includes('matematik'), 'matematik-kafe, Matematik oyunu sayılmaz');
// 2) İki oyunun ortak dosyası → ikisi de
hizli('klavye dizilimi', dene(['js/games/klavye-dizilim.js']), ['klavye-kasifi', 'on-parmak', 'donanim-dagi'], ['klavye-kasifi.spec.js', 'on-parmak.spec.js', 'donanim-dagi.spec.js']);
hizli('üç boyut kitaplığı', dene(['js/lib/three.r128.min.js']), ['labirent-dunyasi', 'lego-world'], ['labirent-dunyasi.spec.js', 'lego-world.spec.js']);
// 3) Test dosyasının kendisi
hizli('yalnız test', dene(['tests/satranc.spec.js']), [], ['satranc.spec.js']);
// 4) Ortak ya da tanınmayan dosya → tam
for (const d of ['js/engine.js', 'js/app.js', 'js/hub-hareket.js', 'js/progress.js', 'js/loader.js', 'js/oyun-gorsel.js', 'css/games.css', 'css/tokens.css', 'games/_shared/edu-kit.js',
    'tools/build.js', 'tools/lib/refs.js', 'tools/build-catalog.js', 'tools/ci-plani.js', 'vercel.json', 'playwright.config.js', 'package-lock.json', 'tests/helpers/slugs.js',
    'tests/global-setup.js', 'tests/sureler.json', '.github/workflows/ci.yml', 'js/yepyeni-ortak.js', 'yeni-klasor/x.js', 'database.rules.json', 'admin.html']) tam(d, dene([d]));
tam('oyun + ortak dosya', dene(['games/patidoku/style.css', 'js/engine.js']));
// 5) Belge ve araç → yalnız temel
for (const d of ['README.md', 'docs/x.md', 'eslint.config.js', 'tools/blender/oyunlar/patidoku.py', 'oyunlar/patidoku/index.html', 'js/catalog.js', 'anaokulu/index.html']) {
    const p = dene([d]); bekle(p.mod === 'hizli' && !p.oyunlar.length && p.specler.length === P.TEMEL.length, `${d}: yalnız temel`);
}
// 6) Katalog: kaydı değişen oyun; raf değişirse tam
const katalog = JSON.parse(oku('data/games.json'));
const kopya = (f) => { const k = structuredClone(katalog); f(k); return JSON.stringify(k); };
hizli('yeni oyun kaydı', dene(['data/games.json'], { 'data/games.json': kopya((k) => { k.games = k.games.filter((g) => g.slug !== 'patidoku'); }) }), ['patidoku'], ['patidoku.spec.js']);
bekle(dene(['data/games.json'], { 'data/games.json': kopya((k) => { k.games = k.games.filter((g) => g.slug !== 'patidoku'); }) }).oyunlar.length === 1, 'yalnız eklenen oyun');
tam('raf değişti', dene(['data/games.json'], { 'data/games.json': kopya((k) => { k.shelves[0].yas = '3-6'; }) }));
tam('bozuk katalog', dene(['data/games.json'], { 'data/games.json': '{' }));
// 7) Yazılar: tek oyunun yönergesi; ortak yazı değişirse tam
const i18n = oku('js/i18n.js');
bekle(i18n.includes("'patidoku': '"), 'i18n: patidoku yönergesi bulunamadı');
hizli('yönerge', dene(['js/i18n.js'], { 'js/i18n.js': i18n.replace("'patidoku': '", "'patidoku': 'X") }), ['patidoku'], ['patidoku.spec.js']);
tam('ortak yazı', dene(['js/i18n.js'], { 'js/i18n.js': i18n.replace("cancel: 'İptal'", "cancel: 'Vazgeç'") }));
tam('bozuk yazı dosyası', dene(['js/i18n.js'], {}, { 'js/i18n.js': i18n + '\n}' }));
// 8) Ana sayfa: yalnız üretilen bölüm / sayı değiştiyse temel, gövde değiştiyse tam
const ana = oku('index.html');
bekle(dene(['index.html'], { 'index.html': ana.replace(/\d+ ücretsiz eğitici/g, '12 ücretsiz eğitici') }).mod === 'hizli', 'index.html sayıları: hızlı');
tam('index.html gövdesi', dene(['index.html'], { 'index.html': ana.replace('</head>', '<meta name="x"></head>') }));
// 9) package.json: kısayol eklemek zararsız, paket ya da CI komutu tam
const paket = JSON.parse(oku('package.json'));
const paketEski = (f) => { const p = structuredClone(paket); f(p); return { 'package.json': JSON.stringify(p) }; };
bekle(dene(['package.json'], paketEski((p) => { delete p.scripts['test:patidoku']; })).mod === 'hizli', 'test kısayolu: hızlı');
tam('paket sürümü', dene(['package.json'], paketEski((p) => { p.devDependencies.eslint = '1.0.0'; })));
tam('CI komutu', dene(['package.json'], paketEski((p) => { p.scripts['test:zip-bul'] = 'x'; })));
tam('build komutu', dene(['package.json'], paketEski((p) => { p.scripts['build:check'] = 'x'; })));

// 10) Tam plan: her test dosyası tam bir kez (bölünen dosyanın bütün parçaları), parçalar dengeli
const hepsi = P.planla([], o, { tam: true });
const gecen = {};
for (const p of hepsi.parcalar) for (const d of p.dosyalar.split(' ')) (gecen[d] ??= []).push(p.bol);
for (const t of fs.readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.spec.js'))) {
    const b = gecen[`tests/${t}`] || [];
    const n = b[0] ? Number(b[0].split('/')[1]) : 1;
    bekle(b.length === n && new Set(b).size === n, `tam planda ${t}: ${b.length} parça (beklenen ${n || 1})`);
}
bekle(hepsi.motorlar.length === fs.readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('-motor.mjs')).length, 'tam planda bütün motor testleri');
bekle(Math.max(...hepsi.parcalar.map((p) => p.sn)) <= 300, 'tam planda 300 sn üstü parça');
// 11) Aktif her oyunun kendi dosyası değişince hızlı kalır ve oyun tanınır (sahipsiz oyun klasörü kalmasın)
for (const g of katalog.games.filter((x) => x.active)) {
    const f = [g.files, g.online && g.online.files].flatMap((x) => (x ? x.js : [])).find((x) => x.startsWith(`js/games/${g.slug}`));
    if (f) bekle(dene([f]).oyunlar.includes(g.slug), `${g.slug}: ${f} oyunu getirmeli`);
}

if (hata) { console.error(`CI planı: ${hata} hata`); process.exit(1); }
console.log(`CI planı: tamam (${Object.keys(gecen).length} test dosyası, tam planda ${hepsi.parcalar.length} parça)`);
