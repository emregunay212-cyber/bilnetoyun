/* ============================================
   Labirent Dünyası testi (js/games/labirent-dunyasi*.js) — 3B labirent oyunu (three.js r128 + Kenney CC0 modelleri).
   --------------------------------------------
   Tarayıcısız (vm):
   - 10 labirent = data/games.json "levels"; her harita dikdörtgen, dış çerçevesi kapalı, birer S ve F, üç yıldız,
     ışınlanma halkaları çift, anahtar ile kapı birlikte; çözücüyle: çıkışa varılır, üç yıldız alınır, HİÇBİR durumda
     kilitlenme yok (her erişilen durumdan çıkışa dönülür); tempo testere dişi, haritayı görmeyen robotun süresiyle ölçülür
     (ilk en kolay, son en zor, sıçrama yok, ortada soluklanma, yeni mekanik ağır olmayan bölümde); eski kaydın yıldızları kendi labirentinde kalır;
   - kullanılan her model ve karakter dosyası depoda; data/labirent-modelleri.json kaydı diskle birebir (sha256, başka
     dosya yok), her pakette CC0 lisans metni; şiddet / korku çağrıştıran model adı yok;
   - ikonlar hazır setten (data/icons.json kaydı, klasörde başka dosya yok); three.js kopyası lisanslı ve kayıtlı.
   Tarayıcıda (/?oyun=labirent-dunyasi, misafir tohumu; yapılandırma gereği hareket azaltma AÇIK):
   - açılış: tanıtım panosu (ad, yönerge, 10 çip, karakter, Başla), sahne çizildi; ok tuşu oyunu başlatır;
   - klavye ile yürüme, duvar geçilmez; İpucu okları, Kuş Bakışı; Baştan;
   - her labirent çözücünün rotasıyla baştan sona oynanır: üç yıldız + bütün meyveler → bayrak → dans → motorun
     seviye sonu penceresi (3 yıldız, kayıt); buzda kayılır, ışınlanılır, anahtarla kapı açılır;
   - meyveler eksikken bayrak açılmaz (uyarı);
   - çip ile labirent seçme (araç çubuğu da geçer), karakter seçme (kayıt, yeni açılışta hatırlanır);
   - dokunmatik telefon: parmakla sürükleyince yürür (sanal kol görünür); 320 px'te pano ve düğmeler sığar;
   - 24 Ara 2026 onarımı: karakter / ok / yıldız / duvar / su / buz zeminden renkçe ayrılır (her labirentte ekrandan ölçülür), köprü geçiş yönünde,
     çit dışarı taşmaz, iki parmak (yürüme ve düğmeler), kaldığı labirentten açılma, eski kaydın yıldızları doğru labirentte, bayrak ânında kayıt, kilitli kapı sözü,
     Baştan başla onayı, Kuş Bakışı'nda örtülmeyen harita, yatay telefonda görünen Başla, 14 px yazı;
   - oyundan çıkınca dinleyici, döngü ve WebGL bağlamı kalmaz; yeniden başlatınca tek sahne olur;
   - bölüm bitince kendiliğinden gelen labirentte yönerge okunur, "Başla"ya basılmadan başlar.
   Çalıştırma: npm run test:labirent-dunyasi (PORT=8777 ile başka port).
   ============================================ */
'use strict';
/* global LabirentDunyasi, GameEngine, Progress -- sayfanın kendi betikleri (page.evaluate içinde) */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const SLUG = 'labirent-dunyasi';
const IKON = 'assets/images/oyun/labirent-dunyasi/';
const MODEL = 'assets/models/labirent-dunyasi/';
const KAYIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8')).games.find((g) => g.slug === SLUG);
const IKON_KAYDI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'icons.json'), 'utf8'));
const MODEL_KAYDI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'labirent-modelleri.json'), 'utf8'));
const OYUN_METNI = fs.readFileSync(path.join(ROOT, 'js/games/labirent-dunyasi.js'), 'utf8');

function kaynak() {
    const window = {};
    for (const rel of ['js/games/labirent-dunyasi-kurallar.js', 'js/games/labirent-dunyasi-haritalar.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    }
    return { K: window.LabirentDunyasiKurallar, H: window.LabirentDunyasiHaritalar };
}
const { K, H } = kaynak();
const LAB = H.LABIRENTLER;

/* ── Rota: çözücünün kurallarıyla (K.hamle) üç yıldız + bütün meyveler → bayrak. Meyveler eksikken bayrağın üstünden
   geçilebilir (oyun yalnız uyarır); tamken bayrağa basılınca oyun biter. ── */
function tamRota(n, { yildizsiz = false, meyvesiz = false } = {}) {
    const k = K.oku(LAB[n - 1].harita);
    const tumY = yildizsiz ? 0 : (1 << k.yildizlar.length) - 1;
    const tumM = meyvesiz ? 0 : (1 << k.meyveler.length) - 1;
    const ad = (d) => `${d.i}|${d.an ? 1 : 0}${d.ka ? 1 : 0}|${d.me & tumM}|${d.ym & tumY}`;
    const bas = { i: k.S, an: false, ka: false, me: 0, ym: 0 };
    const once = new Map([[ad(bas), null]]);
    const kuyruk = [bas];
    while (kuyruk.length) {
        const s = kuyruk.shift();
        if (s.i === k.F && (s.me & tumM) === tumM && (s.ym & tumY) === tumY) {
            const adimlar = [];
            let a = ad(s);
            while (once.get(a)) { const o = once.get(a); adimlar.unshift(o.adim); a = o.onceki; }
            return { k, adimlar };
        }
        for (let y = 0; y < 4; y++) {
            const iz = [];
            const n2 = K.hamle(k, s, y, iz);
            if (!n2) continue;
            let ym = s.ym;
            iz.forEach((i) => { const j = k.yildizlar.indexOf(i); if (j >= 0) ym |= 1 << j; });
            const yeni = { ...n2, ym };
            // Meyveler tamken bayrağa basmak oyunu bitirir (hamle orada durur): yıldızlar eksikse bu hamle seçilmez
            if (K.hedefte(k, yeni) && (ym & tumY) !== tumY) continue;
            const na = ad(yeni);
            if (once.has(na)) continue;
            const son = iz[iz.length - 1], onceki = iz[iz.length - 2];
            const isik = iz.length >= 2 && k.esler.get(onceki) === son;
            once.set(na, { onceki: ad(s), adim: { y, hedef: n2.i, ozel: iz.length > 1, halka: isik ? onceki : -1 } });
            kuyruk.push(yeni);
        }
    }
    return { k, adimlar: null };
}

/* ── Zorluk robotu: haritayı görmez; her karede en az uğradığı komşuya gider (eşitse rastgele, tohumlu). Süre = ortanca kare / yürüme hızı ── */
function robotSuresi(L) {
    const k = K.oku(L.harita), tam = (1 << k.meyveler.length) - 1;
    let a = 99 + k.S * 31 + k.F;
    const R = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const turlar = [];
    for (let q = 0; q < 151; q++) {
        let s = { i: k.S, an: false, ka: false, me: 0 }, onceki = -1, kare = 0;
        const say = new Map();
        while (!(s.i === k.F && s.me === tam)) {
            say.set(s.i, (say.get(s.i) || 0) + 1);
            const sec = [];
            for (let y = 0; y < 4; y++) {
                const iz = [], n = K.hamle(k, s, y, iz);
                if (n && n.i !== s.i) sec.push({ n, uzun: iz.length, puan: (say.get(n.i) || 0) + (n.i === onceki ? 0.5 : 0) });
            }
            const az = Math.min(...sec.map((x) => x.puan)), l = sec.filter((x) => x.puan === az), c = l[Math.floor(R() * l.length)];
            onceki = s.i; s = c.n; kare += c.uzun;
        }
        turlar.push(kare);
    }
    return turlar.sort((x, z) => x - z)[75] / 3.1;
}

/** S'den (satır, sütun) karesine en kısa adımlar (rotaSur biçiminde) */
function kareyeRota(n, satir, sutun) {
    const k = K.oku(LAB[n - 1].harita), hedef = satir * k.sut + sutun;
    const ad = (d) => `${d.i}|${d.an ? 1 : 0}${d.ka ? 1 : 0}|${d.me}`;
    const bas = { i: k.S, an: false, ka: false, me: 0 };
    const once = new Map([[ad(bas), null]]), kuyruk = [bas];
    while (kuyruk.length) {
        const s = kuyruk.shift();
        if (s.i === hedef) {
            const l = [];
            for (let a = ad(s); once.get(a); a = once.get(a).onceki) l.unshift(once.get(a).adim);
            return l;
        }
        for (let y = 0; y < 4; y++) {
            const iz = [], z = K.hamle(k, s, y, iz);
            if (!z || once.has(ad(z))) continue;
            once.set(ad(z), { onceki: ad(s), adim: { y, hedef: z.i, ozel: iz.length > 1 } });
            kuyruk.push(z);
        }
    }
    return null;
}
const temaNo = (t) => LAB.findIndex((L) => L.tema === t) + 1;

/* ── Renk ayrımı ── parlaklık oranı ≥ 1,6 ya da belirgin ton farkı (CIEDE2000 ≥ 20: yan yana iki ayrı renk) */
function labRenk(c) {
    const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [fx, fy, fz] = [f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), f(Y), f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)];
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz), Y };
}
function renkFarki(x, z) {   // CIEDE2000
    const p = labRenk(x), q = labRenk(z), D = Math.PI / 180;
    const Cb = (Math.hypot(p.a, p.b) + Math.hypot(q.a, q.b)) / 2, G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
    const a1 = p.a * (1 + G), a2 = q.a * (1 + G), C1 = Math.hypot(a1, p.b), C2 = Math.hypot(a2, q.b);
    const h1 = (Math.atan2(p.b, a1) / D + 360) % 360, h2 = (Math.atan2(q.b, a2) / D + 360) % 360;
    let dh = C1 * C2 ? h2 - h1 : 0;
    if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
    const hb = !(C1 * C2) ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
    const dL = q.L - p.L, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * D), Lb = (p.L + q.L) / 2, C = (C1 + C2) / 2;
    const T = 1 - 0.17 * Math.cos((hb - 30) * D) + 0.24 * Math.cos(2 * hb * D) + 0.32 * Math.cos((3 * hb + 6) * D) - 0.2 * Math.cos((4 * hb - 63) * D);
    const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * C, SH = 1 + 0.015 * C * T;
    const RT = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * D * Math.exp(-(((hb - 275) / 25) ** 2)));
    return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
function parlaklikOrani(x, z) { const [u, v] = [labRenk(x).Y, labRenk(z).Y].sort((m, n) => n - m); return (u + 0.05) / (v + 0.05); }
function ayrik(x, z, ne) {
    const o = parlaklikOrani(x, z), f = renkFarki(x, z);
    expect(o >= 1.6 || f >= 20, `${ne}: parlaklık oranı ${o.toFixed(2)}, renk farkı ${f.toFixed(0)} (${x} / ${z})`).toBe(true);
}
/** Ekran görüntüsünden, verilen noktaların çevresinde en çok görülen renk (süs ve komşu duvar karışmasın): noktalar { ad: [{ x, y, r }] } (koyu: true → en koyu nokta) → { ad: [r, g, b] } */
async function renkOku(page, noktalar) {
    const png = (await page.screenshot()).toString('base64');
    return page.evaluate(async ({ png, noktalar }) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + png;
        await img.decode();
        const t = document.createElement('canvas');
        t.width = img.width; t.height = img.height;
        const c = t.getContext('2d', { willReadFrequently: true });
        c.drawImage(img, 0, 0);
        const oran = img.width / window.innerWidth;
        const cik = {};
        for (const [ad, l] of Object.entries(noktalar)) {
            const kova = new Map();
            let koyu = null;
            for (const p of l) {
                const r = Math.max(1, Math.round(p.r * oran)), x = Math.round(p.x * oran) - r, y = Math.round(p.y * oran) - r;
                if (x < 0 || y < 0 || x + 2 * r > img.width || y + 2 * r > img.height) continue;
                const v = c.getImageData(x, y, 2 * r, 2 * r).data;
                for (let i = 0; i < v.length; i += 4) {
                    const k = (v[i] >> 4) * 256 + (v[i + 1] >> 4) * 16 + (v[i + 2] >> 4), q = kova.get(k) || [0, 0, 0, 0];
                    q[0]++; q[1] += v[i]; q[2] += v[i + 1]; q[3] += v[i + 2];
                    kova.set(k, q);
                    if (p.koyu && (!koyu || v[i] + v[i + 1] + v[i + 2] < koyu[0] + koyu[1] + koyu[2])) koyu = [v[i], v[i + 1], v[i + 2]];
                }
            }
            const cok = [...kova.values()].sort((m, n) => n[0] - m[0])[0];
            cik[ad] = koyu || (cok ? cok.slice(1).map((t2) => Math.round(t2 / cok[0])) : null);
        }
        return cik;
    }, { png, noktalar });
}

/** Başlangıçtan açık bir yönün ok tuşu (yürüme testleri için) */
function acikYon(n) {
    const k = K.oku(LAB[n - 1].harita);
    const y = [0, 1, 2, 3].find((y2) => K.hamle(k, { i: k.S, an: false, ka: false, me: 0 }, y2, []));
    return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][y];
}

const test = base.extend({
    context: async ({ context }, use) => {
        // Tohum yalnız sayfanın kendisinde yazılsın: sonradan açılan iç çerçeveler (about:blank) onu yeniden yazıp turda kazanılan yıldızı siliyordu
        await context.addInitScript(() => { if (window !== window.top) Storage.prototype.setItem = () => {}; });
        await seedGuest(context, [SLUG]);
        await use(context);
    },
    hatalar: async ({ page }, use) => {
        const liste = [];
        page.on('pageerror', (e) => liste.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error') liste.push(m.text()); });
        await use(liste);
        expect(liste, 'sayfa hatası / console.error').toEqual([]);
    },
});

const ld = (page) => page.locator('.ld');
// Sahne yükleme süresi sınırı: CI'da WebGL yazılımla (SwiftShader) çizilir, gölge ve gölgelendirici derlemesi yavaş
const YUKLEME = 45000;
const durum = (page) => page.evaluate(() => LabirentDunyasi.__durum());
/** Ekrana yeni kareler çizilsin (sabit bekleme yok) */
const kareCiz = (page) => page.evaluate(() => new Promise((r) => { let n = 4; const b = () => (n-- ? requestAnimationFrame(b) : r()); b(); }));
/** Oyunun kendi saatinde (performance.now) süre geçsin: çift dokunuş koruması, uzun basış */
const sureGec = (page, ms) => page.evaluate((m) => new Promise((r) => { const t0 = performance.now(); const b = () => (performance.now() - t0 > m ? r() : requestAnimationFrame(b)); b(); }), ms);

async function oyunuAc(page, seviye = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('body')).toHaveAttribute('data-active-game', SLUG);
    await expect(ld(page)).toHaveCount(1, { timeout: 20000 });                 // oyun betikleri yüklendi, init çalıştı
    if (seviye !== 1) await page.evaluate((s) => GameEngine.startGame(LabirentDunyasi, s), seviye);
    await expect(ld(page)).toHaveAttribute('data-seviye', String(seviye));
    await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
    await expect(ld(page)).toHaveCount(1);
}
async function baslat(page) {
    await page.locator('.ld-basla').click();
    await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
}

/** Çok parmaklı dokunma: Chromium'da gerçek dokunuş (CDP), öteki motorlarda her parmağın kendi PointerEvent'i. */
async function parmaklar(page, browserName) {
    const P = new Map();                                                    // parmak → [x, y]
    let ilk = null;                                                         // ekrana önce değen parmak (isPrimary)
    const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
    const yolla = (type, l = [...P]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([id, [x, y]]) => ({ id, x, y })) });
    const olay = (turler, id) => page.evaluate(({ turler, id, x, y, isPrimary }) => {
        const tutulan = (window.__tutulan ||= new Map());                   // dokunmada olaylar parmağın ilk değdiği yere gider
        for (const tur of turler) {
            if (tur === 'pointerdown') tutulan.set(id, document.elementFromPoint(x, y));
            const h = tutulan.get(id);
            (h.isConnected ? h : document.body).dispatchEvent(new PointerEvent(tur, { pointerId: id + 10, pointerType: 'touch', isPrimary, clientX: x, clientY: y, bubbles: true, cancelable: true }));
        }
    }, { turler, id, x: P.get(id)[0], y: P.get(id)[1], isPrimary: id === ilk });
    const bas = async (id, x, y) => { if (!P.size) ilk = id; P.set(id, [x, y]); await (cdp ? yolla('touchStart') : olay(['pointerdown'], id)); };
    const kay = async (id, x, y) => { P.set(id, [x, y]); await (cdp ? yolla('touchMove') : olay(['pointermove'], id)); };
    // touchEnd listesi KALKAN parmaktır (kalanlar yazılırsa Chromium yanlış parmağı kaldırır); son parmakta liste boştur
    const kaldir = async (id) => { const q = P.get(id); if (!cdp) await olay(['pointerup'], id); P.delete(id); if (cdp) await yolla('touchEnd', P.size ? [[id, q]] : []); };
    const orta = async (sec) => { const k = await page.locator(sec).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
    /** Kısa basış. Basış ile kalkış arasında sayfanın yanıtı beklenmez: yük altında uzayan basış "dinlenen parmak" sayılır */
    const dokun = async (id, sec) => {
        const [x, y] = await orta(sec);
        if (cdp) { const b = bas(id, x, y); await Promise.all([b, kaldir(id)]); return; }
        if (!P.size) ilk = id;
        P.set(id, [x, y]);
        await olay(['pointerdown', 'pointerup'], id);
        P.delete(id);
    };
    return { bas, kay, kaldir, orta, dokun };
}

/* Rotayı sayfanın içinde sürer: gerçek ok tuşu olayları (oyunun document dinleyicisi) + oyun saati elle (__adim, 1/60 sn adım;
   yazılım WebGL'de kare hızından bağımsız ve belirlenimci). Dönüşten önce hedef karenin ortasına tam oturulur. */
function rotaSur(page, adimlar) {
    return page.evaluate((adimlar) => {
        const L = LabirentDunyasi;
        const HIZ = 3.1, ADIM = 1 / 60;
        const KOD = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        const YON = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const tus = (tur, k) => document.dispatchEvent(new KeyboardEvent(tur, { key: k, code: k, bubbles: true, cancelable: true }));
        const merkez = (d, i) => ({ x: (i % d.sut) - (d.sut - 1) / 2, z: ((i / d.sut) | 0) - (d.sat - 1) / 2 });
        const iz = { kayma: false, isik: false, kapi: false, adim: 0 };
        let basili = null;
        let d = L.__adim(ADIM);
        let sonKare = d.kare;
        const ilerlet = (dt) => {
            d = L.__adim(dt);
            iz.adim++;
            if (d.kayiyor) { iz.kayma = true; if (basili) { tus('keyup', basili); basili = null; } }
            if (d.kapiAcik) iz.kapi = true;
            const r0 = (sonKare / d.sut) | 0, c0 = sonKare % d.sut;
            if (Math.abs(d.satir - r0) + Math.abs(d.sutun - c0) > 1) iz.isik = true;   // tek adımda birden çok kare: ışınlanma
            sonKare = d.kare;
        };
        try {
            for (let j = 0; j < adimlar.length; j++) {
                const a = adimlar[j];
                const k = KOD[a.y];
                if (basili !== k) { if (basili) tus('keyup', basili); tus('keydown', k); basili = k; }
                for (let sayac = 0; ; sayac++) {
                    ilerlet(ADIM);
                    if (d.bitti) return { iz, d, j };
                    if (d.kare === a.hedef && !d.kayiyor) break;
                    if (sayac > 2000) return { hata: 'takıldı', j, a, d };
                }
                const sonraki = adimlar[j + 1];
                if (sonraki && sonraki.y === a.y && !a.ozel && !sonraki.ozel && basili) continue;   // düz yolda tuş basılı kalır
                for (let s = 0; s < 120 && basili; s++) {                                          // kare ortasına otur
                    const m = merkez(d, a.hedef);
                    const [dr, dc] = YON[a.y];
                    const ileri = dc ? (m.x - d.x) * dc : (m.z - d.z) * dr;
                    if (ileri <= 1e-3) break;
                    ilerlet(Math.min(ADIM, ileri / HIZ));
                }
                if (basili) { tus('keyup', basili); basili = null; }
                ilerlet(ADIM);
                if (d.bitti) return { iz, d, j };
            }
            return { iz, d };
        } finally {
            if (basili) tus('keyup', basili);
            L.__adim(0);
        }
    }, adimlar);
}

/* Karakter, ipucu oku, yıldız, bayrak ve duvar bu dünyanın zemininden ayrılır (24 Ara 2026: Mısır, Meyve, Buz ve Orman'da turuncu tavşan turuncu
   yolda kayboluyordu; ok ve yıldız da zemin rengindeydi). Karakter ve ok oyun kamerasında, ötekiler kuş bakışında ölçülür. */
async function renklerAyrik(page, n) {
    const L = LAB[n - 1], k = K.oku(L.harita);
    const duvarBoy = { cim: 1.2, bahce: 0.1, misir: 1.1, kumsal: 0.5, kar: 1.05, meyve: 1.1, buz: 1, ay: 0.7, orman: 1.1, kale: 1.15 }[L.tema];
    const kareler = (ch, y) => { const l = []; L.harita.forEach((s, r) => [...s].forEach((h, c) => { if (h === ch) l.push([r, c, y]); })); return l; };
    const yer = (l, pay) => page.evaluate(({ l, pay }) => l.map(([r, c, y]) => { const p = LabirentDunyasi.__ekran(r, c, y); return { x: p.x, y: p.y, r: p.kare * pay }; }), { l, pay });
    const gorunen = (l, m) => l.filter((p) => p.y > 90 && p.y < 510 && (!m || Math.hypot(p.x - m.x, p.y - m.y) < 320));
    await page.addStyleTag({ content: '.ld-dugmeler, .ld-ust, .ld-bilgi { opacity: 0 !important; }' });
    await page.keyboard.press('KeyH');
    await expect.poll(async () => (await durum(page)).ipucu, 'ipucu okları').toBeGreaterThan(0);
    await page.evaluate(() => LabirentDunyasi.__adim(0.05, 24));      // oklar tam boyda; saat durur, döngü çizer
    await kareCiz(page);
    const [oyuncu] = await yer([[(k.S / k.sut) | 0, k.S % k.sut, 0.78]], 0.18);
    const okYolu = K.yolBul(k, { i: k.S, an: false, ka: false, me: 0 }).slice(0, 8);
    const yol = okYolu.slice(0, 5).map((i) => [(i / k.sut) | 0, i % k.sut, 0.06]);
    const oksuz = kareler('.', 0).filter(([r, c]) => !okYolu.includes(r * k.sut + c));
    const oyunda = await renkOku(page, { karakter: [oyuncu], zemin: gorunen(await yer(oksuz, 0.2), oyuncu), ok: gorunen(await yer(yol, 0.05)) });
    await page.evaluate(() => LabirentDunyasi.__adim(0.05, 90));      // oklar gider
    await page.keyboard.press('KeyM');
    await page.evaluate(() => LabirentDunyasi.__adim(0.05, 40));
    await kareCiz(page);
    const kus = await renkOku(page, { zemin: await yer(kareler('.', 0), 0.25), duvar: await yer(kareler('#', duvarBoy), 0.25), yildiz: await yer(kareler('*', 0.45), 0.1), bayrak: await yer([[((k.F / k.sut) | 0) - 0.52, k.F % k.sut + 0.28, 2.09]], 0.12), bayrakKenar: (await yer([[((k.F / k.sut) | 0) - 0.79, k.F % k.sut + 0.28, 2.26]], 0.15)).map((p) => ({ ...p, koyu: true })), su: await yer(kareler('~', 0), 0.25), buz: await yer(kareler('_', 0), 0.25) });
    await page.keyboard.press('KeyM');
    await page.evaluate(() => LabirentDunyasi.__adim(0));
    ayrik(oyunda.karakter, oyunda.zemin, `${L.ad}: karakter / zemin`);
    ayrik(oyunda.ok, oyunda.zemin, `${L.ad}: ipucu oku / zemin`);
    ayrik(kus.duvar, kus.zemin, `${L.ad}: duvar / zemin`);
    ayrik(kus.yildiz, kus.zemin, `${L.ad}: yıldız / zemin`);
    // Varılacak bayrak haritanın en seçilen eşyası olmalı: kumaşı kameraya dönük, sise karışmamış (25 Ara 2026: Ay Üssü'nde ve Kale'de soluk bir lekeydi)
    ayrik(kus.bayrak, kus.zemin, `${L.ad}: bayrak / zemin`);
    ayrik(kus.bayrakKenar, kus.duvar, `${L.ad}: bayrağın kenar çizgisi / duvar`);
    ayrik(kus.bayrakKenar, kus.bayrak, `${L.ad}: bayrağın kenar çizgisi / kumaşı`);
    expect(kus.bayrak[0], `${L.ad}: bayrağın kırmızısı canlı (${kus.bayrak})`).toBeGreaterThan(Math.max(150, 1.6 * kus.bayrak[1]));
    if (kus.su) ayrik(kus.su, kus.zemin, `${L.ad}: su / zemin`);
    if (kus.buz) { ayrik(kus.buz, kus.zemin, `${L.ad}: buz / zemin`); ayrik(kus.buz, kus.duvar, `${L.ad}: buz / duvar`); }
}

/* ─────────────────────────── Tarayıcısız ─────────────────────────── */
test.describe('içerik (tarayıcısız)', () => {
    test('10 labirent: data/games.json ile aynı sayıda; haritalar kapalı, birer başlangıç / bayrak, üç yıldız, çift halka, anahtarla kapı', () => {
        expect(LAB.length).toBe(KAYIT.levels);
        expect(LAB.length).toBeGreaterThanOrEqual(10);
        const temalar = new Set();
        for (const L of LAB) {
            const h = L.harita, sat = h.length, sut = h[0].length;
            expect(h.every((s) => s.length === sut), `${L.ad}: satırlar eşit uzunlukta`).toBe(true);
            expect(h[0]).toBe('#'.repeat(sut));
            expect(h[sat - 1]).toBe('#'.repeat(sut));
            expect(h.every((s) => s[0] === '#' && s[sut - 1] === '#'), `${L.ad}: dış çerçeve kapalı`).toBe(true);
            const say = (ch) => h.join('').split(ch).length - 1;
            expect(say('S'), `${L.ad}: tek başlangıç`).toBe(1);
            expect(say('F'), `${L.ad}: tek bayrak`).toBe(1);
            expect(say('*'), `${L.ad}: üç yıldız`).toBe(3);
            expect(h.join('').replace(/[#.SF*~=_oaAm12]/g, ''), `${L.ad}: bilinmeyen harita karakteri yok`).toBe('');
            for (const r of ['1', '2']) expect([0, 2], `${L.ad}: ${r}. halka çifti`).toContain(say(r));
            expect(say('a'), `${L.ad}: anahtar ile kapı birlikte`).toBe(say('A'));
            expect(say('a')).toBeLessThanOrEqual(1);
            expect(L.yonerge.length, `${L.ad}: yönerge`).toBeGreaterThan(20);
            temalar.add(L.tema);
        }
        expect(temalar.size, 'her labirent ayrı bir dünya (tema)').toBe(LAB.length);
    });

    test('çözücü: her labirentte çıkışa varılır, üç yıldız alınır, hiçbir durumda kilitlenme yok', () => {
        for (const L of LAB) {
            const c = K.coz(L.harita);
            expect(c.cozulur, `${L.ad}: çıkışa varılır`).toBe(true);
            expect(c.kilitli.length, `${L.ad}: kilitlenme (çıkışa dönülemeyen durum) yok`).toBe(0);
            expect(c.yildizlar, `${L.ad}: üç yıldız da alınabilir`).toEqual([true, true, true]);
            expect(c.enKisa, `${L.ad}: en kısa yol çok kısa değil`).toBeGreaterThanOrEqual(12);
        }
        // Rota bulucu (tarayıcı testleri bunu sürer) her bölümde üç yıldız + meyvelerle bayrağa varır
        LAB.forEach((L, j) => expect(tamRota(j + 1).adimlar, `${L.ad}: tam rota`).toBeTruthy());
    });

    test('karmaşıklık: bayrak çıkmaz sokakta; bayrağa giden en kısa yolda en az 7 kavşak (yön seçimi), en az 5 çıkmaz sokak', () => {
        const acik = (ch) => ch !== undefined && !K.GECILMEZ.has(ch);
        for (const L of LAB) {
            const k = K.oku(L.harita);
            const ch = (i) => L.harita[(i / k.sut) | 0][i % k.sut];
            const komsu = (i) => [-k.sut, k.sut, -1, 1].filter((d) => !((d === -1 && i % k.sut === 0) || (d === 1 && i % k.sut === k.sut - 1)) && acik(ch(i + d)));
            expect(komsu(k.F).length, `${L.ad}: bayrak çıkmaz sokakta (yolun ortasında değil)`).toBe(1);
            // Çözücünün kurallarıyla (buz, kapı, ışınlanma, meyve) bayrağa giden en kısa yolun kareleri
            const tam = (1 << k.meyveler.length) - 1;
            const ad = (d) => `${d.i}|${d.an ? 1 : 0}${d.ka ? 1 : 0}|${d.me}`;
            const bas = { i: k.S, an: false, ka: false, me: 0 };
            const once = new Map([[ad(bas), null]]);
            const kuyruk = [bas];
            let son = null;
            while (kuyruk.length && !son) {
                const s = kuyruk.shift();
                if (s.i === k.F && s.me === tam) { son = s; break; }
                for (let y = 0; y < 4; y++) {
                    const iz = [];
                    const n = K.hamle(k, s, y, iz);
                    if (!n || once.has(ad(n))) continue;
                    once.set(ad(n), { onceki: ad(s), iz });
                    kuyruk.push(n);
                }
            }
            const kareler = new Set([k.S]);
            for (let a = ad(son); once.get(a); a = once.get(a).onceki) once.get(a).iz.forEach((i) => kareler.add(i));
            const karar = [...kareler].filter((i) => komsu(i).length >= 3).length;
            expect(karar, `${L.ad}: yolda yön seçilen kavşak`).toBeGreaterThanOrEqual(7);
            let cikmaz = 0;
            for (let i = 0; i < k.sat * k.sut; i++) if (acik(ch(i)) && !'SF'.includes(ch(i)) && komsu(i).length === 1) cikmaz++;
            expect(cikmaz, `${L.ad}: çıkmaz sokak`).toBeGreaterThanOrEqual(5);
        }
    });

    test('mekanikler: buz, ışınlanma, anahtar-kapı, su-köprü ve meyve en az bir labirentte; ilk labirent yalnız yürüyüş', () => {
        const var_ = (ch) => LAB.filter((L) => L.harita.join('').includes(ch)).map((L) => L.ad);
        expect(var_('_').length).toBeGreaterThan(0);
        expect(var_('1').length).toBeGreaterThan(0);
        expect(var_('A').length).toBeGreaterThan(0);
        expect(var_('~').length).toBeGreaterThan(0);
        expect(var_('=').length).toBeGreaterThan(0);
        expect(var_('m').length).toBeGreaterThan(0);
        expect(LAB[0].harita.join('').replace(/[#.SF*]/g, ''), 'ilk labirentte yalnız yol, duvar, yıldız').toBe('');
    });

    // 24 Ara 2026: yogunluk ve tur elle verilen etiketti; "dinlen" etiketli Meyve Bahçesi ölçünce en zor ikinci bölüm çıktı, Orman'dan Kale'ye
    // zorluk beş kat sıçrıyordu. Artık haritayı görmeden gezen robotun ortanca süresi ölçülür ve kurallar ölçüye bakar.
    test('tempo testere dişi (robotla ölçülür): kolay başlar, ortada soluklanır, zirveye basamak basamak çıkar; mekanik önce ağır olmayan bölümde', () => {
        const sn = LAB.map(robotSuresi);
        const ad = (j) => `${j + 1}. ${LAB[j].ad} (${Math.round(sn[j])} sn)`;
        expect(Math.min(...sn), 'ilk labirent en kolayı').toBe(sn[0]);
        expect(Math.max(...sn), 'son labirent en zoru').toBe(sn[sn.length - 1]);
        for (let j = 1; j < sn.length; j++) expect(sn[j] / sn[j - 1], `${ad(j)}: bir öncekinin en çok 2,2 katı (sıçrama yok)`).toBeLessThan(2.2);
        const sirali = [...sn].sort((x, z) => x - z);
        const ortanca = sirali[sirali.length >> 1];
        LAB.forEach((L, j) => { if (L.tur === 'dinlen') expect(sn[j], `${ad(j)}: "dinlen" etiketi gerçek`).toBeLessThan(ortanca); });
        expect(LAB.some((L, j) => j > 2 && L.tur === 'dinlen' && sn[j] < 0.75 * sn[j - 1]), 'ilk üç bölümden sonra gerçek bir soluklanma').toBe(true);
        // yogunluk = ölçülen sürenin logaritması (0,10 - 1,00); harita değişip etiket eskirse test düşer
        const [alt, ust_] = [Math.log(sn[0]), Math.log(sn[sn.length - 1])];
        LAB.forEach((L, j) => expect(Math.abs(0.1 + 0.9 * (Math.log(sn[j]) - alt) / (ust_ - alt) - L.yogunluk), `${ad(j)}: yogunluk ölçüyle aynı`).toBeLessThan(0.05));
        expect(LAB[0].tur).toBe('ogret');
        expect(LAB[LAB.length - 1].tur).toBe('zirve');
        let ust = 0;
        for (const L of LAB) {
            ust = L.yogunluk >= 0.7 ? ust + 1 : 0;
            expect(ust, `${L.ad}: en çok iki ağır bölüm üst üste`).toBeLessThanOrEqual(2);
        }
        // Bir mekanik ilk kez çıktığı bölüm ağır değil (zirve hariç: orada yalnız tanıdık mekanikler birleşir)
        const ilk = {};
        LAB.forEach((L, j) => {
            for (const ch of new Set(L.harita.join('').replace(/[#.SF*]/g, ''))) if (!(ch in ilk)) ilk[ch] = j;
        });
        for (const [ch, j] of Object.entries(ilk)) {
            expect(LAB[j].tur, `"${ch}" ilk kez ${LAB[j].ad} labirentinde: zirvede tanışılmaz`).not.toBe('zirve');
            expect(LAB[j].yogunluk, `"${ch}" ilk kez ${LAB[j].ad} labirentinde: ağır değil`).toBeLessThan(0.8);
        }
    });

    test('sıra değişince eski kaydın yıldızları kendi labirentinde kalır (6. Meyve Bahçesi ile 9. Orman yer değiştirdi)', () => {
        const ESKI = ['Çim Labirenti', 'Çiçek Bahçesi', 'Mısır Tarlası', 'Kumsal Adası', 'Kar Labirenti', 'Meyve Bahçesi', 'Buz Gölü', 'Ay Üssü', 'Orman', 'Kale'];
        const eski = Object.fromEntries(ESKI.map((ad, j) => [j + 1, { stars: 1 + j % 3, ad }]));
        const yeni = H.yildizTasi(eski);
        LAB.forEach((L, j) => expect(yeni[j + 1], `${j + 1}. ${L.ad}`).toEqual(eski[ESKI.indexOf(L.ad) + 1]));
        expect(H.yildizTasi({ 6: { stars: 2 } })).toEqual({ 9: { stars: 2 } });          // tek yıldızlı kayıt
        expect(H.yildizTasi([null, { stars: 3 }, null, { stars: 1 }])).toEqual({ 1: { stars: 3 }, 3: { stars: 1 } });   // buluttan dizi gelebilir
        expect(H.yildizTasi(undefined)).toEqual({});
    });

    test('yönergeler ekrandakini anlatır: dokunmatikte "sürükle" denir, olmayan kule anılmaz', () => {
        expect(LAB[0].yonerge).toMatch(/parmağını ekranda sürükle/);
        expect(LAB[0].yonerge).toMatch(/[Oo]k tuşları/);
        for (const L of LAB) expect(L.yonerge, L.ad).not.toMatch(/kule|parmağınla yürü/);
    });

    test('modeller: kullanılan her dosya depoda; kayıt diskle birebir (sha256), her pakette CC0 lisans metni', () => {
        const paketler = Object.keys(MODEL_KAYDI.paketler);
        // Oyun kodunun andığı modeller ('paket/ad') + karakterler + karakter önizlemeleri
        const anilan = new Set();
        const re = new RegExp(`'((?:${paketler.join('|')})/[A-Za-z0-9_-]+)'`, 'g');
        for (const m of OYUN_METNI.matchAll(re)) anilan.add(`${m[1]}.glb`);
        const kar = [...OYUN_METNI.matchAll(/\{ id: '(animal-[a-z]+)', ad: '[^']+' \}/g)].map((m) => m[1]);
        expect(kar.length, 'en az 6 karakter').toBeGreaterThanOrEqual(6);
        kar.forEach((id) => { anilan.add(`cube-pets/${id}.glb`); anilan.add(`cube-pets/Previews/${id}.png`); });
        for (const p of anilan) expect(fs.existsSync(path.join(ROOT, MODEL, p)), `${p} depoda`).toBe(true);

        const diskte = [];
        const gez = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? gez(path.join(d, e.name)) : diskte.push(path.relative(path.join(ROOT, MODEL), path.join(d, e.name)).split(path.sep).join('/'))));
        gez(path.join(ROOT, MODEL));
        const kayitli = [];
        for (const [p, v] of Object.entries(MODEL_KAYDI.paketler)) {
            expect(v.lisans, `${p} lisansı`).toBe('CC0 1.0');
            expect(v.kaynak, `${p} kaynağı`).toMatch(/^https:\/\/kenney\.nl\/assets\//);
            expect(v.dosyalar['LICENSE-kenney.txt'], `${p}: lisans metni kayıtlı`).toBeTruthy();
            const lisans = fs.readFileSync(path.join(ROOT, MODEL, p, 'LICENSE-kenney.txt'), 'utf8');
            expect(lisans, `${p}: CC0 metni`).toMatch(/Creative Commons Zero|CC0/);
            for (const [dosya, sha] of Object.entries(v.dosyalar)) {
                const tam = path.join(ROOT, MODEL, p, dosya);
                expect(crypto.createHash('sha256').update(fs.readFileSync(tam)).digest('hex'), `${p}/${dosya} özeti`).toBe(sha);
                kayitli.push(`${p}/${dosya}`);
            }
        }
        expect(diskte.sort(), 'klasörde kayıt dışı dosya yok').toEqual(kayitli.sort());
        // Kullanılmayan model taşınmaz: her .glb oyun kodunda anılıyor
        expect(diskte.filter((d) => d.endsWith('.glb')).sort()).toEqual([...anilan].filter((d) => d.endsWith('.glb')).sort());
        // Çocuk sitesi: şiddet / korku çağrıştıran model yok
        expect(diskte.filter((d) => /weapon|turret|cannon|sword|gun|skull|bone|grave|zombie|ghost|spike|bomb|saw|blade|axe|knife/i.test(d))).toEqual([]);
        expect(fs.readFileSync(path.join(ROOT, 'GORSEL-KAYNAKLARI.md'), 'utf8'), 'kaynak ve lisans kaydı').toContain('Labirent Dünyası');
    });

    test('ikonlar hazır setten; three.js kopyası lisanslı ve kayıtlı; oyun kaydı tam', () => {
        const beklenen = Object.keys(IKON_KAYDI.dosyalar).filter((d) => d.startsWith(IKON)).map((d) => d.slice(IKON.length)).sort();
        expect(beklenen.length).toBeGreaterThanOrEqual(6);
        expect(fs.readdirSync(path.join(ROOT, IKON)).sort()).toEqual(beklenen);
        for (const d of beklenen) expect(OYUN_METNI.includes(`'${d.replace('.svg', '')}'`) || OYUN_METNI.includes(d), `${d} oyunda kullanılıyor`).toBe(true);
        expect(IKON_KAYDI.ikonlar[SLUG], 'hub ikonu kaydı').toBeTruthy();
        expect(fs.existsSync(path.join(ROOT, 'assets/images/hub', `${SLUG}.svg`))).toBe(true);

        // js/lib/README.md kuralı: özet LF hâlinin (git blob) özeti; Windows çalışma ağacı CRLF olabilir
        const three = Buffer.from(fs.readFileSync(path.join(ROOT, 'js/lib/three.r128.min.js'), 'latin1').split('\r\n').join('\n'), 'latin1');
        expect(crypto.createHash('sha256').update(three).digest('hex')).toBe('9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2');
        expect(fs.existsSync(path.join(ROOT, 'js/lib/LICENSES/three.js-r128-MIT.txt'))).toBe(true);
        expect(fs.readFileSync(path.join(ROOT, 'js/lib/README.md'), 'utf8')).toContain('three.r128.min.js');

        expect(KAYIT.module).toBe('LabirentDunyasi');
        expect(KAYIT.files.js.slice(0, 2)).toEqual(['js/lib/three.r128.min.js', 'js/lib/GLTFLoader.r128.js']);
        expect(KAYIT.files.js.indexOf('js/games/labirent-dunyasi-kurallar.js')).toBeLessThan(KAYIT.files.js.indexOf('js/games/labirent-dunyasi.js'));
    });
});

/* ─────────────────────────── Tarayıcıda ─────────────────────────── */
test.describe('oyun (/?oyun=labirent-dunyasi)', () => {
    test.use({ viewport: { width: 960, height: 600 } });   // yazılım WebGL'de daha az piksel: daha hızlı kare
    test.describe.configure({ timeout: 90000 });
    test('açılış: tanıtım panosu, 10 çip, karakter, sahne çizildi; Başla ile oyun, HUD', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const kart = page.locator('.ld-kart');
        await expect(kart.locator('.ld-baslik')).toHaveText(`1. ${LAB[0].ad}`);
        await expect(kart.locator('.ld-yonerge')).toHaveText(LAB[0].yonerge);
        await expect(page.locator('.ld-cip')).toHaveCount(LAB.length);
        await expect(page.locator('.ld-cip[aria-pressed="true"]')).toHaveAttribute('data-seviye', '1');
        await expect(page.locator('.ld-karakter-dugme img')).toHaveJSProperty('complete', true);
        // Sahne gerçekten çizildi: tuvalin ekran görüntüsünde çok renk var (WebGL tamponu doğrudan okunamaz)
        const png = (await page.locator('.ld-tuval').screenshot()).toString('base64');
        const renkler = await page.evaluate(async (b64) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + b64;
            await img.decode();
            const o = document.createElement('canvas');
            o.width = 48; o.height = 48;
            o.getContext('2d').drawImage(img, 0, 0, 48, 48);
            const v = o.getContext('2d').getImageData(0, 0, 48, 48).data;
            const s = new Set();
            for (let i = 0; i < v.length; i += 4) s.add((v[i] >> 4) + ',' + (v[i + 1] >> 4) + ',' + (v[i + 2] >> 4));
            return s.size;
        }, png);
        expect(renkler, 'sahnede çok renk (model çizildi)').toBeGreaterThan(8);
        await baslat(page);
        await expect(page.locator('.ld-kart')).toHaveCount(0);
        await expect(page.locator('.ld-ust')).toContainText(LAB[0].ad);
        await expect(page.locator('.ld-dugmeler button')).toHaveCount(4);
        await expect(page.locator('.ld-dugmeler')).toBeVisible();
        const d = await durum(page);
        expect(d).toMatchObject({ durum: 'oyun', seviye: 1, yildiz: 0, bitti: false, kamKip: 'oyun' });
        expect(hatalar).toEqual([]);
    });

    test('ok tuşu tanıtımda oyunu başlatır; klavyeyle yürür, duvardan geçemez', async ({ page }) => {
        await oyunuAc(page);
        const k = K.oku(LAB[0].harita);
        const s0 = await durum(page);
        expect(s0.kare).toBe(k.S);
        await page.keyboard.down('ArrowRight');
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        await expect.poll(async () => (await durum(page)).x, 'sağa yürüdü').toBeGreaterThan(s0.x + 1.5);
        await page.keyboard.up('ArrowRight');
        // S'nin yukarısı duvar: yukarı basılı tutulsa da aynı satırda kalır
        const s1 = await durum(page);
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(700);
        await page.keyboard.up('ArrowUp');
        const s2 = await durum(page);
        const kuzeyDuvar = LAB[0].harita[s1.satir - 1][s1.sutun] === '#';
        if (kuzeyDuvar) {
            expect(s2.satir, 'duvardan geçilmedi').toBe(s1.satir);
            expect(s2.z, 'duvarın içine girmedi').toBeGreaterThan(s1.z - 0.25);
        }
        // WASD da yürütür
        await page.keyboard.down('KeyA');
        await expect.poll(async () => (await durum(page)).x).toBeLessThan(s2.x - 0.5);
        await page.keyboard.up('KeyA');
    });

    for (let n = 1; n <= LAB.length; n++) {
        test(`baştan sona: ${n}. ${LAB[n - 1].ad} — üç yıldız${LAB[n - 1].harita.join('').includes('m') ? ' + meyveler' : ''} → bayrak → seviye sonu`, async ({ page, hatalar }) => {
            test.setTimeout(120000);
            const { adimlar } = tamRota(n);
            const harita = LAB[n - 1].harita.join('');
            await oyunuAc(page, n);
            await baslat(page);
            await renklerAyrik(page, n);
            const s = await rotaSur(page, adimlar);
            expect(s.hata, JSON.stringify(s)).toBeUndefined();
            expect(s.d.yildiz, 'üç yıldız toplandı').toBe(3);
            expect(s.d.bitti, 'bayrağa varıldı').toBe(true);
            if (harita.includes('_')) expect(s.iz.kayma, 'buzda kayıldı').toBe(true);
            if (harita.includes('1')) expect(s.iz.isik, 'ışınlanıldı').toBe(true);
            if (harita.includes('A')) expect(s.iz.kapi, 'anahtarla kapı açıldı').toBe(true);
            if (harita.includes('m')) expect(s.d.meyve).toBe(harita.split('m').length - 1);
            await expect(ld(page)).toHaveAttribute('data-bitti', '1');
            await expect(ld(page)).toHaveAttribute('data-yildiz', '3');
            if (n < LAB.length) {                                          // ara labirent: pencere yok, sıradaki kendiliğinden gelir
                await expect(ld(page)).toHaveAttribute('data-seviye', String(n + 1));
                await expect(page.locator('#level-complete')).toBeHidden();
            } else await expect(page.locator('#level-complete')).toBeVisible();
            expect(await page.evaluate((m) => Progress.getLevelStars('labirent-dunyasi', m), n), 'kayıt: 3 yıldız').toBe(3);
            expect(hatalar).toEqual([]);
        });
    }

    test('meyveler eksikken bayrak açılmaz: uyarı çıkar, oyun sürer', async ({ page }) => {
        const n = LAB.findIndex((L) => L.harita.join('').includes('m')) + 1;
        const { adimlar } = tamRota(n, { yildizsiz: true, meyvesiz: true });
        await oyunuAc(page, n);
        await baslat(page);
        await expect(page.locator('.ld-ust')).toContainText('0 / ');
        const s = await rotaSur(page, adimlar);
        expect(s.hata, JSON.stringify(s)).toBeUndefined();
        expect(s.d.kare).toBe(K.oku(LAB[n - 1].harita).F);
        expect(s.d.bitti, 'meyvesiz bitmez').toBe(false);
        await expect(page.locator('.ld-bilgi')).toContainText('Önce bütün meyveleri topla!');
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        await expect(page.locator('#level-complete')).toBeHidden();
    });

    test('İpucu okları, Kuş Bakışı ve Baştan', async ({ page }) => {
        await oyunuAc(page, 2);
        await baslat(page);
        await page.keyboard.press('KeyH');
        await expect.poll(async () => (await durum(page)).ipucu, 'ipucu okları').toBeGreaterThan(0);
        await page.locator('.ld-kus').click();
        await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'true');
        expect((await durum(page)).kamKip).toBe('kus');
        await page.keyboard.press('KeyM');
        expect((await durum(page)).kamKip).toBe('oyun');
        await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'false');
        // Açık yöne biraz yürü, sonra Baştan: başlangıç karesine döner, oyun sürer
        const S = K.oku(LAB[1].harita).S;
        const tus = acikYon(2);
        await page.keyboard.down(tus);
        await expect.poll(async () => (await durum(page)).kare).not.toBe(S);
        await page.keyboard.up(tus);
        const bastan = page.locator('.ld-dugmeler .ld-bastan');
        await expect(bastan).toContainText('Baştan');
        if ((await durum(page)).adim > 3) { await bastan.click(); await sureGec(page, 500); }   // ilerleme varsa önce sorar
        await bastan.click();
        await expect.poll(async () => { const d = await durum(page); return d.durum === 'oyun' && d.kare; }, { timeout: YUKLEME }).toBe(S);
    });

    test('Baştan başla: yıldız toplanmışken önce sorar; çift dokunuş onay sayılmaz, ikinci basış başa döndürür', async ({ page }) => {
        test.setTimeout(150000);                                              // sahne iki kez kurulur
        await oyunuAc(page, 1);
        await baslat(page);
        const { adimlar } = tamRota(1);
        const s = await rotaSur(page, adimlar.slice(0, Math.floor(adimlar.length * 0.6)));
        expect(s.d.yildiz).toBeGreaterThan(0);
        const dugme = page.locator('.ld-bastan');
        await dugme.dblclick();                                               // yanlışlıkla çift dokunuş
        await expect(dugme).toHaveText('Emin misin?');
        await expect(page.locator('.ld-bilgi')).toContainText('bir daha bas');
        expect(await durum(page)).toMatchObject({ durum: 'oyun', yildiz: s.d.yildiz, kare: s.d.kare });
        await expect(dugme, 'soru kendiliğinden kapanır').toHaveText('Baştan başla', { timeout: 8000 });
        expect((await durum(page)).yildiz, 'vazgeçince hiçbir şey silinmez').toBe(s.d.yildiz);
        // Sor → (koruma süresinden sonra) onayla. Soru 4 sn'de kapanır; yük altında ikinci basış gecikirse yeniden sorulur
        await expect.poll(async () => {
            const d = await durum(page);
            if (d.durum !== 'oyun' || d.yildiz !== s.d.yildiz) return 'yeniden başladı';
            await dugme.click();
            await sureGec(page, 500);
            return 'bekliyor';
        }, { timeout: YUKLEME, intervals: [0] }).toBe('yeniden başladı');
        await expect.poll(async () => { const d = await durum(page); return d.durum === 'oyun' && d.yildiz === 0 && d.kare; }, { timeout: YUKLEME }).toBe(K.oku(LAB[0].harita).S);
    });

    test('kilitli kapıya anahtarsız dayanınca söz söyler; kapı kapalı kalır', async ({ page }) => {
        const n = temaNo('kar'), k = K.oku(LAB[n - 1].harita);
        await oyunuAc(page, n);
        await baslat(page);
        const s = await rotaSur(page, kareyeRota(n, (k.kapi / k.sut | 0) + 1, k.kapi % k.sut));
        expect(s.hata, JSON.stringify(s)).toBeUndefined();
        await page.keyboard.down('ArrowUp');
        await expect(page.locator('.ld-bilgi')).toHaveText('Kapı kilitli. Önce altın anahtarı bul!');
        await page.keyboard.up('ArrowUp');
        expect(await durum(page)).toMatchObject({ kapiAcik: false, anahtar: false, durum: 'oyun' });
    });

    test('köprüler geçiş yönünde durur; çitler labirentin dışına taşmaz', async ({ page }) => {
        // Köprü modelinin korkulukları x (doğu-batı) boyunca uzanır: 0,2'den yüksek köşeler yalnız kuzey ve güney kenarda
        const glb = fs.readFileSync(path.join(ROOT, MODEL, 'nature/bridge_wood.glb'));
        const uz = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + uz).toString('utf8'));
        const o = j.accessors[j.meshes[0].primitives[0].attributes.POSITION], v = j.bufferViews[o.bufferView];
        const f = new Float32Array(new Uint8Array(glb.subarray(28 + uz + (v.byteOffset || 0) + (o.byteOffset || 0), 28 + uz + (v.byteOffset || 0) + (o.byteOffset || 0) + o.count * 12)).buffer);
        for (let i = 0; i < f.length; i += 3) if (f[i + 1] > 0.2) expect(Math.abs(f[i + 2]), 'korkuluk kuzey ya da güney kenarda').toBeGreaterThan(0.35);

        const n = temaNo('kumsal'), k = K.oku(LAB[n - 1].harita), h = LAB[n - 1].harita;
        await oyunuAc(page, n);
        const kopru = await page.evaluate(() => LabirentDunyasi.__yerler('nature/bridge_wood'));
        expect(kopru.length).toBe(h.join('').split('=').length - 1);
        for (const q of kopru) {
            const c = Math.round(q.x + (k.sut - 1) / 2), r = Math.round(q.z + (k.sat - 1) / 2);
            const dogubati = !K.GECILMEZ.has(h[r][c - 1]) && !K.GECILMEZ.has(h[r][c + 1]);
            expect(Math.abs(Math.sin(q.aci)), `(${r}, ${c}) köprüsü ${dogubati ? 'doğu-batı' : 'kuzey-güney'} geçilir`).toBeCloseTo(dogubati ? 0 : 1, 3);
        }

        await page.evaluate((m) => GameEngine.startGame(LabirentDunyasi, m), temaNo('bahce'));
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        const b = K.oku(LAB[temaNo('bahce') - 1].harita);
        const cit = await page.evaluate(() => LabirentDunyasi.__yerler('platformer/fence-low-straight'));
        expect(cit.length).toBeGreaterThan(20);
        for (const q of cit) {
            expect(Math.abs(q.x) + 0.5 * Math.abs(Math.cos(q.aci)), 'çit doğu-batı kenarından taşmaz').toBeLessThanOrEqual((b.sut - 1) / 2 + 0.01);
            expect(Math.abs(q.z) + 0.5 * Math.abs(Math.sin(q.aci)), 'çit kuzey-güney kenarından taşmaz').toBeLessThanOrEqual((b.sat - 1) / 2 + 0.01);
        }
    });

    test('bayrak ânında eve dönülse de yıldızlar kayıtlı; karttan girince kaldığı labirent açılır', async ({ page }) => {
        await oyunuAc(page, 1);
        await baslat(page);
        const s = await rotaSur(page, tamRota(1).adimlar);
        expect(s.d.bitti).toBe(true);
        expect(await page.evaluate(() => Progress.getLevelStars('labirent-dunyasi', 1)), 'kutlama beklenmeden yazıldı').toBe(3);
        await page.locator('#game-home').click();
        await expect(ld(page)).toHaveCount(0);
        expect(await page.evaluate(() => Progress.getLevelStars('labirent-dunyasi', 1))).toBe(3);
        await expect(page.locator('#total-stars')).toHaveText('3');
        const ac = async (kur, arg) => {
            await page.evaluate(kur, arg);
            await page.evaluate(() => GameEngine.startGame(LabirentDunyasi, 1));                     // karttan girişin yaptığı çağrı
            const n = Number(await ld(page).getAttribute('data-seviye'));
            expect(await page.evaluate(() => GameEngine.getCurrentLevel()), 'araç çubuğu da aynı seviyede').toBe(n);
            return n;
        };
        expect(await ac(() => {}), '1 bitti → 2').toBe(2);
        expect(await ac(() => { for (const n of [2, 3]) Progress.setLevelStars('labirent-dunyasi', n, 2); Progress.saveSetting('labirentSon', 5); }), 'yarım bırakılan 5. labirent').toBe(5);
        expect(await ac(() => Progress.setLevelStars('labirent-dunyasi', 5, 1)), '5 bitti → 6').toBe(6);
        expect(await ac(() => { for (let n = 1; n <= 10; n++) Progress.setLevelStars('labirent-dunyasi', n, 3); }), 'hepsi bitmiş → baştan').toBe(1);
        // Eski sıradaki kayıt (sürüm damgası ve "son açılan" yok): 6 Meyve ile 9 Orman bir kez yer değiştirir, toplam aynı kalır, ikinci açılışta yine taşınmaz
        const eskiKayit = (levels) => ({ version: 2, totalStars: Object.values(levels).reduce((a, l) => a + l.stars, 0), lastPlayed: {}, settings: { soundEnabled: true, teacherUnlocks: { 'labirent-dunyasi': true } }, games: { 'labirent-dunyasi': { totalStars: Object.values(levels).reduce((a, l) => a + l.stars, 0), levels } } });
        const eskiAc = (levels) => ac((k) => Progress.replaceAll(k), eskiKayit(levels));
        // Sırayla oynamış çocuk sıradaki labirentten sürer. 25 Ara 2026: 6. labirenti (Meyve, artık 9.) bitirmiş çocuk 10. Kale'ye atılıyordu
        for (const son of [5, 6, 7, 8]) expect(await eskiAc(Object.fromEntries(Array.from({ length: son }, (_, j) => [j + 1, { stars: 3 }]))), `eski sırada 1-${son} bitmiş → 6. Orman`).toBe(temaNo('orman'));
        expect(await ac(() => {}), 'bir sonraki girişte de aynı labirent').toBe(temaNo('orman'));
        expect(await eskiAc({ 1: { stars: 3 }, 6: { stars: 1 }, 7: { stars: 2 } }), 'atlayarak oynamış → ilk yıldızsız').toBe(2);
        const oku = () => page.evaluate(() => [1, 6, 7, 9].map((n) => Progress.getLevelStars('labirent-dunyasi', n)).concat(Progress.getGameTotalStars('labirent-dunyasi')));
        expect(await oku()).toEqual([3, 0, 2, 1, 6]);
        await ac(() => {});
        expect(await oku(), 'ikinci açılışta yıldızlar yerinde').toEqual([3, 0, 2, 1, 6]);
    });

    test('çiple labirent seçilir (araç çubuğu da geçer); karakter seçilir ve kaydedilir', async ({ page }) => {
        await oyunuAc(page);
        await page.locator('.ld-cip[data-seviye="4"]').click();
        await expect(ld(page)).toHaveAttribute('data-seviye', '4');
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await expect(page.locator('.ld-kart .ld-baslik')).toHaveText(`4. ${LAB[3].ad}`);
        await expect(page.locator('#toolbar-level .level-dot.active')).toHaveCount(1);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(4);

        await page.locator('.ld-karakter-dugme').click();
        await expect(page.locator('.ld-karakter')).toHaveCount(8);
        await page.locator('.ld-karakter[data-karakter="animal-panda"]').click();
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await expect(page.locator('.ld-karakter-dugme')).toContainText('Panda');
        expect((await durum(page)).karakter).toBe('animal-panda');
        expect(await page.evaluate(() => Progress.getSettings().labirentKarakter)).toBe('animal-panda');
        // Yeniden başlatınca seçim hatırlanır
        await page.evaluate(() => GameEngine.startGame(LabirentDunyasi, 1));
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        expect((await durum(page)).karakter).toBe('animal-panda');
    });

    test('oyundan çıkınca dinleyici, döngü ve WebGL bağlamı kalmaz; yeniden başlatınca tek sahne olur', async ({ page }) => {
        await page.addInitScript(() => {
            const canli = Object.fromEntries(['keydown', 'keyup', 'visibilitychange', 'pointerdown', 'pointerup', 'pointercancel', 'click'].map((t) => [t, new Set()]));
            const ekle = document.addEventListener.bind(document);
            const kaldir = document.removeEventListener.bind(document);
            document.addEventListener = (tur, fn, ...a) => {
                if (canli[tur] && /games\/labirent-dunyasi[^/]*\.js/.test(String(new Error().stack))) canli[tur].add(fn);
                return ekle(tur, fn, ...a);
            };
            document.removeEventListener = (tur, fn, ...a) => { if (canli[tur]) canli[tur].delete(fn); return kaldir(tur, fn, ...a); };
            window.__ldDinleyici = () => Object.fromEntries(Object.entries(canli).map(([t, l]) => [t, l.size]));
            // Açılan WebGL bağlamları: kaybedilmeyen kalmasın
            const baglamlar = [];
            const asil = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (tur, ...a) {
                const b = asil.call(this, tur, ...a);
                if (b && /webgl/.test(tur) && !baglamlar.includes(b)) baglamlar.push(b);
                return b;
            };
            window.__ldBaglam = () => baglamlar.filter((b) => !b.isContextLost()).length;
        });
        await oyunuAc(page);
        const oyunda = await page.evaluate(() => window.__ldDinleyici());
        expect(oyunda).toEqual({ keydown: 1, keyup: 1, visibilitychange: 1, pointerdown: 1, pointerup: 1, pointercancel: 1, click: 1 });
        expect(await page.evaluate(() => window.__ldBaglam())).toBe(1);

        await page.evaluate(() => GameEngine.startGame(LabirentDunyasi, 3));
        await expect(ld(page)).toHaveCount(1);
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        expect(await page.evaluate(() => window.__ldDinleyici())).toEqual(oyunda);
        expect(await page.evaluate(() => window.__ldBaglam()), 'eski bağlam bırakıldı').toBe(1);

        await baslat(page);
        await page.locator('#game-home').click();
        await expect(ld(page)).toHaveCount(0);
        expect(Object.values(await page.evaluate(() => window.__ldDinleyici())).every((n) => n === 0), 'dinleyici kalmadı').toBe(true);
        expect(await page.evaluate(() => window.__ldBaglam()), 'WebGL bağlamı kalmadı').toBe(0);
        await page.keyboard.press('ArrowLeft');
        await sureGec(page, 400);
        expect(await page.evaluate(() => LabirentDunyasi.__durum().durum)).toBe('yukleniyor');
    });

    // 24 Ara 2026: tests/otomatik-gecis.spec.js'ten taşındı. Orada dört işçiyle, obur-delik ve penaltı testlerinin yanında koşuyordu;
    // yazılım WebGL işlemciyi paylaşınca sahne 60 sn'de açılmıyordu (dört çekirdekte ölçüm: tek başına 38 sn, onların yanında 144 sn).
    test('Labirent Dünyası: kendiliğinden gelen labirentte yönerge okunur, "Başla" beklenmez', async ({ page, hatalar }) => {
        test.setTimeout(180000);
        await page.setViewportSize({ width: 640, height: 400 });     // yazılımla çizimde süre piksel sayısıyla büyür
        await page.goto(`/?oyun=${SLUG}`);
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: 60000 });
        await page.waitForTimeout(7000);
        await expect(ld(page), 'çocuğun kendi açtığı ilk labirent "Başla"yı bekler').toHaveAttribute('data-durum', 'tanitim');
        await page.evaluate(() => GameEngine.onComplete(3));
        await expect(ld(page)).toHaveAttribute('data-seviye', '2', { timeout: 20000 });
        await expect(ld(page)).toHaveAttribute('data-durum', /^(tanitim|oyun)$/, { timeout: 60000 });
        await expect(ld(page), '"Başla"ya basılmadan başlar').toHaveAttribute('data-durum', 'oyun', { timeout: 30000 });
        await expect(page.locator('.ld-kart')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });
});

test.describe('dokunmatik telefon (390 × 780)', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    // Sahne yükleme sınırı (YUKLEME, 45 sn) varsayılan 30 sn test süresine sığmaz: oyun testleriyle aynı pay
    test.describe.configure({ timeout: 90000 });

    test('parmakla sürükleyince yürür, sanal kol görünür; bırakınca durur; sayfa yana taşmaz', async ({ page, hatalar, browserName }) => {
        test.skip(browserName !== 'chromium', 'gerçek dokunuş CDP ister; öteki motorda "iki parmak" testi aynı kolu PointerEvent ile dener');
        await oyunuAc(page);
        await page.locator('.ld-basla').tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        const s0 = await durum(page);
        const kutu = await page.locator('.ld-tuval').boundingBox();
        const x0 = kutu.x + kutu.width / 2, y0 = kutu.y + kutu.height * 0.6;
        // Dokunma sürüklemesi: pointer olayları (dokunma kaynağı) — CDP ile gerçek dokunuş
        const cdp = await page.context().newCDPSession(page);
        const dokun = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        await dokun('touchStart', x0, y0);
        for (let i = 1; i <= 6; i++) await dokun('touchMove', x0 + i * 10, y0);
        await expect(page.locator('.ld-kol')).toHaveClass(/acik/);
        // Yazılım WebGL yükte saniyede birkaç kare çizebilir (kare başına oyun saati en çok 0,05 sn): bekleme payı geniş
        await expect.poll(async () => (await durum(page)).x, { message: 'sağa yürüdü', timeout: 20000 }).toBeGreaterThan(s0.x + 0.5);
        await dokun('touchEnd', x0 + 60, y0);
        await expect(page.locator('.ld-kol')).not.toHaveClass(/acik/);
        const s1 = await durum(page);
        await sureGec(page, 400);
        expect(Math.abs((await durum(page)).x - s1.x), 'bırakınca durdu').toBeLessThan(0.05);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        expect(hatalar).toEqual([]);
    });
});

test.describe('iki parmak ve kısa dokunuş (390 × 664)', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    test.describe.configure({ timeout: 90000 });

    test('duran parmak varken öteki parmak yürütür; kısa dokunuş "sürükle" der, duran parmağın kalkması saymaz', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.locator('.ld-basla').tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        // Gerçek PointerEvent'ler (her parmağın kendi kimliği var); saat elle ilerler: ölçü kare hızına bağlı değil
        const parmak = (tur, id, x, y) => page.evaluate(({ tur, id, x, y }) => {
            document.querySelector('.ld-tuval').dispatchEvent(new PointerEvent(tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, bubbles: true, cancelable: true }));
        }, { tur, id, x, y });
        const yuru = (sn) => page.evaluate((k) => LabirentDunyasi.__adim(0.02, k), Math.round(sn * 50));
        const s0 = await yuru(0.02);
        await parmak('pointerdown', 11, 40, 560);                              // tableti tutan başparmak
        await parmak('pointermove', 11, 45, 563);                              // hafif kayar
        await parmak('pointerdown', 12, 200, 380);
        await parmak('pointermove', 12, 260, 380);
        const s1 = await yuru(0.6);
        expect(s1.x - s0.x, 'öteki parmakla sağa yürüdü').toBeGreaterThan(1.5);
        await parmak('pointerup', 12, 260, 380);
        const s2 = await yuru(0.5);
        expect(Math.abs(s2.x - s1.x), 'yürüten parmak kalkınca durur').toBeLessThan(0.05);
        await parmak('pointermove', 11, 45 - 60, 566);                         // duran parmak artık sürükleniyor
        const s3 = await yuru(0.4);
        expect(s2.x - s3.x, 'kalan parmak devralır').toBeGreaterThan(0.8);
        await parmak('pointerup', 11, -15, 566);
        expect(await page.locator('.ld-bilgi').textContent(), 'sürükleyen parmağa söz söylenmez').toBe('');
        await parmak('pointerdown', 13, 300, 300);
        await sureGec(page, 500);
        await parmak('pointerup', 13, 300, 300);
        expect(await page.locator('.ld-bilgi').textContent(), 'uzun duran parmağın kalkması dokunuş değil').toBe('');
        expect(await page.evaluate(() => document.querySelector('.ld-tuval').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'uzun basış menü açmaz').toBe(false);
        await page.locator('.ld-tuval').tap({ position: { x: 300, y: 300 } });
        await page.locator('.ld-tuval').tap({ position: { x: 300, y: 300 } });
        await expect(page.locator('.ld-bilgi')).toHaveText('Yürümek için parmağını ekranda sürükle!');
        expect(hatalar).toEqual([]);
    });
});

// 25 Ara 2026: tarayıcı ikinci parmaktan "click" üretmez; başparmak sahnede dururken ya da yürütürken hiçbir düğme çalışmıyordu
test.describe('ekranda bir parmak varken düğmeler', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });
    test.describe.configure({ timeout: 120000 });

    for (const [width, height] of [[390, 664], [844, 390]]) {
        test(`${width} × ${height}: labirent numarası, Başla, İpucu, Kuş Bakışı, Baştan başla ve Menü öteki parmakla çalışır; her basış bir kez sayılır`, async ({ page, browserName, hatalar }) => {
            await page.setViewportSize({ width, height });
            await page.addInitScript(() => { window.__basis = []; window.__coken = []; window.addEventListener('pointerdown', (e) => { const b = e.target.closest('.ld button'); if (b) window.__coken.push(b.classList.contains('ld-basili')); }); window.addEventListener('click', (e) => { const b = e.composedPath().find((h) => h.tagName === 'BUTTON'); if (b) window.__basis.push([...b.classList].find((s) => /^ld-(?!jole|dugme|basili)/.test(s))); }); });
            await oyunuAc(page);
            const D = await parmaklar(page, browserName);
            const basilan = () => page.evaluate(() => window.__basis.splice(0));
            // Tanıtım kartı: başparmak kenarda durur
            await D.bas(1, 5, height / 2);
            await D.dokun(2, '.ld-cip[data-seviye="2"]');
            await expect(ld(page)).toHaveAttribute('data-seviye', '2');
            await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
            await D.dokun(2, '.ld-basla');
            await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
            await D.kaldir(1);
            expect(await basilan()).toEqual(['ld-cip', 'ld-basla']);
            // Sahnede duran başparmak
            await D.bas(1, 40, 250);
            await D.dokun(2, '.ld-ipucu');
            await expect.poll(async () => (await durum(page)).ipucu, 'ipucu okları').toBeGreaterThan(0);
            await D.dokun(2, '.ld-kus');
            await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'true');
            await D.dokun(2, '.ld-kus');
            await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'false');
            await D.kaldir(1);
            // Yürüten parmak: düğmeye basılırken ve sonrasında yürüyüş sürer (saat elle ilerler: ölçü kare hızına bağlı değil)
            const yuru = (sn) => page.evaluate((k) => LabirentDunyasi.__adim(0.02, k), Math.round(sn * 50));
            const yon = { ArrowUp: [0, -60], ArrowDown: [0, 60], ArrowLeft: [-60, 0], ArrowRight: [60, 0] }[acikYon(2)];
            const yol = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
            const s0 = await yuru(0.02);
            await D.bas(1, 110, 250);
            await D.kay(1, 110 + yon[0], 250 + yon[1]);
            const s1 = await yuru(0.3);
            expect(yol(s0, s1), 'yürüyor').toBeGreaterThan(0.6);
            await D.dokun(2, '.ld-ipucu');
            const s2 = await yuru(0.2);
            expect(s2.ipucu).toBeGreaterThan(0);
            expect(yol(s1, s2), 'düğmeye basılırken yürüyüş kesilmez').toBeGreaterThan(0.4);
            await yuru(1);
            await D.dokun(2, '.ld-bastan');
            await expect(page.locator('.ld-bastan'), 'ilerleme var: önce sorar').toHaveText('Emin misin?');
            await D.dokun(2, '.ld-menu');
            await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim');
            await D.dokun(2, '.ld-basla');
            await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
            await D.kaldir(1);
            const s3 = await yuru(0.1), s4 = await yuru(0.4);
            expect(yol(s3, s4), 'parmak kalkınca durur').toBeLessThan(0.05);
            expect(await basilan()).toEqual(['ld-ipucu', 'ld-kus', 'ld-kus', 'ld-ipucu', 'ld-bastan', 'ld-menu', 'ld-basla']);
            expect(await page.evaluate(() => [window.__coken.length, window.__coken.every(Boolean), document.querySelectorAll('.ld-basili').length]), 'dokuz basışın hepsinde düğme basıldığı anda çöker, sonra kalkar').toEqual([9, true, 0]);
            // Düğmenin üstünde dinlenen başparmak kalkınca Menü açılmaz; düğmeden kayıp çıkan parmak da basmış sayılmaz
            await D.bas(1, ...(await D.orta('.ld-menu')));
            await sureGec(page, 3200);
            await D.bas(2, 110, 250);
            await D.kaldir(1);
            const [bx, by] = await D.orta('.ld-ipucu');
            await D.bas(3, bx, by);
            await D.kay(3, bx, by - 150);
            await D.kaldir(3);
            await D.kaldir(2);
            // Tek parmak: tarayıcının kendi tıkı, bir kez
            await page.locator('.ld-kus').tap();
            await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'true');
            expect(await basilan()).toEqual(['ld-kus']);
            await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
            await page.evaluate(() => LabirentDunyasi.__adim(0));
            expect(hatalar).toEqual([]);
        });
    }
});

test.describe('Kuş Bakışı ve yatay telefon', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });
    test.describe.configure({ timeout: 120000 });

    test('Kuş Bakışı: haritanın hiçbir köşesi düğmelerin ya da göstergenin altında kalmaz (dik, küçük, yatay)', async ({ page }) => {
        const n = LAB.length, k = K.oku(LAB[n - 1].harita);                     // Kale: en büyük harita, anahtar sağ alt köşede
        await oyunuAc(page, n);
        await page.locator('.ld-basla').tap();
        await page.locator('.ld-kus').tap();
        const olc = () => page.evaluate(({ sat, sut }) => {
            LabirentDunyasi.__adim(0.05, 60);                                  // kamera yerine otursun
            const l = [];
            for (let r = 0; r < sat; r++) for (let c = 0; c < sut; c++) { const p = LabirentDunyasi.__ekran(r, c, 0.4); l.push([r, c, p.x, p.y, p.kare / 2]); }
            const kutular = [...document.querySelectorAll('.ld-dugmeler button, .ld-ust > span')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
            const t = document.querySelector('.ld-tuval').getBoundingClientRect();
            return { l, kutular, t: [t.left, t.top, t.right, t.bottom] };
        }, { sat: k.sat, sut: k.sut });
        for (const [width, height] of [[390, 664], [320, 568], [844, 390], [768, 1024], [1366, 625], [2560, 1300]]) {
            await page.setViewportSize({ width, height });
            // Pencere değişince sahne bir sonraki karede yeniden ölçülür (ResizeObserver): iki ölçü birlikte oturana dek sorulur
            await expect.poll(async () => {
                const o = await olc();
                const ortulen = o.l.filter(([, , x, y, y2]) => o.kutular.some(([a, b, c, d]) => x + y2 > a && x - y2 < c && y + y2 > b && y - y2 < d) || x - y2 < o.t[0] - 1 || x + y2 > o.t[2] + 1 || y - y2 < o.t[1] - 1 || y + y2 > o.t[3] + 1);
                return { ortulen: ortulen.map(([r, c]) => `(${r}, ${c})`), doluyor: o.l[0][4] * 2 * k.sut > Math.min(width, height) * 0.6 };
            }, `${width} × ${height}: örtülen kare yok, harita boş alanı doldurur`).toEqual({ ortulen: [], doluyor: true });
        }
    });

    test('yatay telefonda Başla ve bütün labirentler kaydırmadan görünür; yazılar en az 14 px', async ({ page }) => {
        await page.setViewportSize({ width: 667, height: 331 });
        await oyunuAc(page);
        const kucukYazi = () => page.evaluate(() => [...document.querySelectorAll('.ld *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())).filter((e) => parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.className + ': ' + e.textContent));
        for (const [width, height] of [[667, 331], [844, 390], [568, 274], [390, 664], [320, 568]]) {
            await page.setViewportSize({ width, height });
            for (const sec of ['.ld-basla', '.ld-karakter-dugme', '.ld-cip[data-seviye="1"]', '.ld-cip[data-seviye="10"]']) await expect(page.locator(sec), `${width} × ${height}: ${sec}`).toBeInViewport({ ratio: 1 });
            expect(await kucukYazi(), `${width} × ${height}: 14 px altı yazı`).toEqual([]);
        }
        await page.setViewportSize({ width: 667, height: 331 });
        await page.locator('.ld-karakter-dugme').tap();
        await expect(page.locator('.ld-karakter')).toHaveCount(8);
        for (const b of await page.locator('.ld-karakter').all()) await expect(b).toBeInViewport({ ratio: 1 });
        expect(await kucukYazi()).toEqual([]);
        await page.locator('.ld-karakter[aria-pressed="true"]').tap();
        await page.locator('.ld-basla').tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        expect(await kucukYazi(), 'oyun düğmeleri').toEqual([]);
    });
});

test.describe('küçük telefon (320 × 568)', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
    // Kale (25×25) sahnesi CI'da yazılım WebGL'de iki kez kurulur (açılış + karakter değişimi): 30 sn yetmiyor
    test.describe.configure({ timeout: 90000 });

    test('tanıtım panosu, 10 çip, karakter seçimi ve oyun düğmeleri ekrana sığar', async ({ page }) => {
        await oyunuAc(page, 10);
        const sigar = async (sel) => {
            const b = await page.locator(sel).first().boundingBox();
            expect(b, `${sel} görünür`).toBeTruthy();
            expect(b.x, `${sel} solda taşmaz`).toBeGreaterThanOrEqual(0);
            expect(b.x + b.width, `${sel} sağda taşmaz`).toBeLessThanOrEqual(320.5);
        };
        await sigar('.ld-kart');
        await sigar('.ld-cipler');
        await expect(page.locator('.ld-basla')).toBeInViewport();
        for (const c of await page.locator('.ld-cip').all()) {
            const b = await c.boundingBox();
            expect(Math.min(b.width, b.height), 'çip dokunma hedefi ≥ 40 px').toBeGreaterThanOrEqual(40);
        }
        await page.locator('.ld-karakter-dugme').tap();
        await sigar('.ld-karakterler');
        await page.locator('.ld-karakter').first().tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await page.locator('.ld-basla').tap();
        for (const b of await page.locator('.ld-dugmeler button').all()) {
            await expect(b).toBeInViewport();
            const k = await b.boundingBox();
            expect(Math.min(k.width, k.height), 'oyun düğmesi ≥ 44 px').toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
});

// 25 Ara 2026: WebKit koşusunda bir kez 3B bağlam açılamadı; "Tekrar dene" çizeri yeniden açmıyor, çizimsiz sürüp "internet bağlantını
// kontrol et" diyordu. Belleği dolu telefonda da olur: ilk `n` tuvale WebGL verilmez.
test.describe('3B çizim o an açılamazsa', () => {
    const reddet = (page, n) => page.addInitScript((adet) => {
        const asil = HTMLCanvasElement.prototype.getContext, red = new WeakSet(), gorulen = new WeakSet();
        window.__glRed = adet;
        HTMLCanvasElement.prototype.getContext = function (tur, ...a) {
            if (/webgl/.test(tur)) {
                if (!gorulen.has(this)) { gorulen.add(this); if (window.__glRed > 0) { window.__glRed--; red.add(this); } }
                if (red.has(this)) return null;
            }
            return asil.call(this, tur, ...a);
        };
    }, n);

    test('ilk iki istek reddedilince oyun kendiliğinden açılır, hata ekranı görünmez', async ({ page }) => {
        test.setTimeout(180000);
        await page.setViewportSize({ width: 640, height: 400 });                    // yazılımla çizimde süre piksel sayısıyla büyür
        await reddet(page, 2);
        await oyunuAc(page);
        await expect(page.locator('.ld-tuval')).toHaveCount(1);
        await baslat(page);
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
    });

    test('hiç açılmazsa ne yapılacağı yazar; "Tekrar dene" ve labirent seçimi çizimi yeniden açar', async ({ page }) => {
        test.setTimeout(180000);
        await page.setViewportSize({ width: 640, height: 400 });                    // yazılımla çizimde süre piksel sayısıyla büyür
        await reddet(page, 99);
        await page.goto(`/?oyun=${SLUG}`);
        const hata = page.locator('.ld-kart', { hasText: 'Bir sorun oldu' });
        await expect(hata).toBeVisible({ timeout: 20000 });
        await expect(hata).toContainText('3B çizim şu an açılamadı');
        const tekrar = hata.getByRole('button', { name: 'Tekrar dene' });
        await tekrar.click();                                                       // hâlâ açılmıyor: aynı söz, "internet" demez
        await expect(page.locator('.ld-yukleniyor')).toBeVisible();
        await expect(hata).toContainText('3B çizim şu an açılamadı', { timeout: 20000 });
        await expect(page.locator('.ld-tuval')).toHaveCount(0);
        await page.evaluate(() => { window.__glRed = 0; });
        await tekrar.click();
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME * 2 });
        await expect(page.locator('.ld-tuval')).toHaveCount(1);
        await baslat(page);
    });

    test('beklerken çıkılırsa arkada çizer açılmaz', async ({ page }) => {
        await reddet(page, 99);
        await page.goto(`/?oyun=${SLUG}`);
        await expect(page.locator('.ld-kart', { hasText: 'Bir sorun oldu' })).toBeVisible({ timeout: 20000 });
        // Aynı anda aç ve kapat: ilk istek reddedildi, ikincisi 400 ms sonra gelecekti
        const once = await page.evaluate(() => { GameEngine.startGame(LabirentDunyasi, 1); LabirentDunyasi.destroy(); return window.__glRed; });
        await page.waitForTimeout(2000);                                            // 400 + 1200 ms'lik denemelerin ötesi
        expect(await page.evaluate(() => ({ tuval: document.querySelectorAll('.ld-tuval').length, kalan: window.__glRed }))).toEqual({ tuval: 0, kalan: once });
    });
});
