/* ============================================
   Işık Rotası (space-waves): akış, arayüz, kayıt ve isim listesi — uçuş kuralları ve soru bankası tests/space-waves-motor.mjs'te
   Yedi ekranda bütün banka kaydırmasız sığar; her dokunuş bir dönüştür; yanlışta doğrusu ve nedeni görünür; mola, iniş, kayıt,
   Sonsuz Uçuş ve isim listesi çalışır; resimler inmezse de oynanır.
   CANLI VERİTABANI: HTTP ve WebSocket sayfa açılmadan kapatılır; kaydetme yalnız sahte firebase.database ile denenir.
   Çalıştırma: npx playwright test tests/space-waves.spec.js
   ============================================ */
'use strict';

/* global SpaceWaves, SwMotor, SwSorular, GameEngine, Progress, AudioManager, firebase */
const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const EKRANLAR = [[1366, 768], [1366, 625], [2560, 1300], [390, 780], [360, 640], [320, 568], [844, 390],
    [320, 454], [568, 320]];                                    // tarayıcı çubukları açık küçük telefon
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{25A0}-\u{25FF}\u{21BB}\u{2302}\u{FE0F}]/u;
const ANAHTAR = 'spacewaves_ilerleme', CANLI = /firebasedatabase\.app|firebaseio\.com/;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['space-waves']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(CANLI, (route) => route.abort());
        await context.routeWebSocket(CANLI, () => { /* bağlanmaz: gerçek sunucuya geçirilmez */ });
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [], canli = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /space-waves|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); if (CANLI.test(r.url())) canli.push(r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
        expect.soft(canli, 'canlı veritabanından yanıt gelmedi').toEqual([]);
    }, { auto: true }],
});

const kayit = (n, ek) => ({ v: 1, y: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 2])), son: Math.min(10, n + 1), ac: 1, eniyi: 0, gor: [], yan: [], kol: {}, ...ek });
async function ac(page, ekran, k) {
    await page.setViewportSize({ width: ekran[0], height: ekran[1] });
    if (k) await page.addInitScript(([a, v]) => { if (!localStorage.getItem(a)) localStorage.setItem(a, v); }, [ANAHTAR, JSON.stringify(k)]);
    await page.goto('/?oyun=space-waves');
    await expect(page.locator('.uw-kok.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('#splash-screen')).toBeHidden();
}
const oku = (page) => page.evaluate((a) => JSON.parse(localStorage.getItem(a)), ANAHTAR);
const d = (page) => page.evaluate(() => { const s = SpaceWaves.durum(), u = s.u; return { ekran: s.ekran, mola: s.mola, rota: s.rota, dikey: s.dikey, ...(u ? { durum: u.durum, k: u.k, x: u.x, y: u.y, vy: u.vy, yon: u.yon, kalkan: u.kalkan, yakit: u.yakit, inisSoru: u.inisSoru, mod: u.mod } : {}), secilen: s.q ? s.q.secilen : null, dogru: s.q ? s.q.dogru : null }; });
const ekran = (page, ad) => expect.poll(async () => (await d(page)).ekran, { timeout: 20000 }).toBe(ad);
const ana = (page) => page.locator('.uw-menu .uw-ana');
/** Roketi kapının önüne taşır: aradaki uçuşu motor testi dener, burada beklenmez. */
const kapiyaAtla = (page) => page.evaluate(() => { const u = SpaceWaves.durum().u; u.durum = 'uc'; u.x = u.aralar[u.k].uzun - SwMotor.DUR - 60; u.y = SwMotor.ORTA; u.vy = 0; u.koru = 1; });
/** İnişin bir an öncesine taşır: beş kapı da bilinmiş, 128 ışık toplanmış. */
const inisAtla = (page) => page.evaluate(() => { const u = SpaceWaves.durum().u; Object.assign(u, { k: 5, gecilen: 5 * u.r.uzun, yakit: 5, dogru: 5, isik: 128, durum: 'suzul', x: SwMotor.INIS - 60, y: SwMotor.ORTA, vy: 0 }); u.aralar[5] = { uzun: SwMotor.INIS, engel: [], isik: [], halka: [] }; });
async function kapiya(page) {
    if ((await d(page)).durum === 'bekle') await page.keyboard.press('Space');
    await expect.poll(async () => (await d(page)).durum, { timeout: 10000 }).toMatch(/^(uc|duz)$/);
    await kapiyaAtla(page);
    await ekran(page, 'soru');
    await page.waitForFunction(() => { const s = SpaceWaves.durum(); window.__s0 = window.__s0 && window.__q0 === s.q ? window.__s0 : s.saat; window.__q0 = s.q; return s.saat - window.__s0 > 0.35; });   // ilk 0,3 sn giriş alınmaz
}
async function yanitla(page, dogru) {
    const s = await d(page), i = dogru ? s.dogru : (s.dogru + 1) % 4;
    await page.locator('.uw-sik').nth(i).click();
    expect((await d(page)).secilen).toBe(i);
    if (!dogru) await page.locator('.uw-devam').click();
}
const rotayiBitir = async (page, yanitlar) => { for (const y of yanitlar) { await kapiya(page); await yanitla(page, y); } };
/** Görünen her düğme alanın içinde ve en az 44 px; yazı en az 14 px. */
const sigma = (page) => page.evaluate(() => {
    const K = document.querySelector('.uw-kok').getBoundingClientRect(), D = [];
    const gorunur = (e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0;
    for (const e of document.querySelectorAll('.uw-kok button, .uw-kok h2, .uw-kok p, .uw-kok small, .uw-kok .uw-kart, .uw-kok .uw-gosterge, .uw-kok .uw-gosterge b')) {
        if (!gorunur(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.left < K.left - 1 || r.right > K.right + 1 || r.top < K.top - 1 || r.bottom > K.bottom + 1) D.push('taştı: ' + e.className + ' ' + e.textContent.slice(0, 20));
        if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 43.5) D.push(`küçük: ${e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    if (/null|undefined|NaN|\[object/.test(document.querySelector('.uw-kok').innerText)) D.push('bozuk yazı');
    for (const e of document.querySelectorAll('.uw-kok *')) if (gorunur(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13.9) D.push('küçük yazı: ' + e.className + ' ' + e.textContent);
    if (document.documentElement.scrollWidth > innerWidth) D.push('sayfa yana taştı');
    return D;
});
/** Açık soru kartına bütün bankayı sırayla yazar: hiçbiri kaydırma istemez, taşmaz (harf aralığı .02em iken de). */
const banka = (page, yanlis) => page.evaluate((yanlis) => {
    const kok = document.querySelector('.uw-kok'), kart = document.querySelector('.uw-soru'), s = kart.querySelector('.uw-s'), sik = [...kart.querySelectorAll('.uw-sik span')], n = kart.querySelector('.uw-neden'), D = [];
    const eski = [s.textContent, ...sik.map((e) => e.textContent)];
    const konu = kart.querySelector('.uw-konu'), eskiKonu = konu.textContent;
    for (const [ls, baslik] of [['', eskiKonu], ['.02em', eskiKonu], ['', 'Bunu az önce öğrendik!']]) {      // geri gelen sorunun başlığı daha uzun
        kok.style.letterSpacing = ls; konu.textContent = baslik;
        const pay = baslik === eskiKonu ? 1 : 2.5;
        for (const q of SwSorular.SORULAR) {
            s.textContent = q.s; sik.forEach((e, i) => { e.textContent = q.o[i]; });
            if (yanlis) { n.querySelector('b').textContent = 'Doğrusu: ' + q.o[0]; n.querySelector('p span').textContent = q.n; }
            const K = kok.getBoundingClientRect(), r = kart.getBoundingClientRect();
            if (kart.scrollHeight > kart.clientHeight + pay || r.top < K.top - 1 || r.bottom > K.bottom + 1) D.push(ls + ' ' + baslik + ' ' + q.s);
            sik.forEach((e, i) => { const b = e.closest('button'); if (b.offsetParent && (e.scrollWidth > e.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)) D.push(ls + ' şık: ' + q.o[i]); });
        }
    }
    kok.style.letterSpacing = ''; konu.textContent = eskiKonu;
    s.textContent = eski[0]; sik.forEach((e, i) => { e.textContent = eski[i + 1]; });
    return D;
}, yanlis);
const gizle = (page, gizli) => page.evaluate((g) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => g }); document.dispatchEvent(new Event('visibilitychange')); }, gizli);
/** Sahte veritabanı: canlıya hiçbir şey gitmez; yazılanlar ve çağrılar window.__db'de sayılır. */
const sahteDb = (page, bozuk) => page.evaluate((bozuk) => {
    const D = Array.from({ length: 64 }, (_, i) => ({ key: 'k' + i, name: i === 2 ? 'W'.repeat(16) : 'Pilot ' + i, score: 64 - i, timestamp: i }));   // biri olabilecek en geniş ad
    window.__db = { yaz: [], cagri: 0 };
    const f = () => {
        window.__db.cagri++;
        return { ref: (yol) => {
            let suz = (L) => L;
            const q = {
                push: async (v) => { if (bozuk) throw new Error('bağlantı yok'); window.__db.yaz.push([yol, v]); D.push({ key: 'ben', ...v, timestamp: 1e15 }); return { key: 'ben' }; },
                orderByChild: () => q, limitToLast: (n) => { suz = (L) => L.slice(-n); return q; }, startAfter: (s) => { suz = (L) => L.filter((x) => x.score > s); return q; },
                once: async () => { const L = suz(D.slice().sort((a, b) => a.score - b.score)); return { forEach: (g) => L.forEach((x) => { g({ key: x.key, val: () => x }); }) }; },
            };
            return q;
        } };
    };
    f.ServerValue = { TIMESTAMP: 'SUNUCU' };
    window.firebase = window.firebase || {};
    firebase.database = f;
}, bozuk);

test.beforeEach(() => { test.setTimeout(90000); });              // GitHub'ın yavaş bilgisayarı için pay; ölçümler süreye değil duruma bakar

test('emoji yok, resimler dosyada ve 700 KB altında', async () => {
    for (const f of ['js/games/space-waves.js', 'js/games/space-waves-cizim.js', 'js/games/space-waves-questions.js', 'css/space-waves.css']) {
        expect(fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).findIndex((s) => EMOJI.test(s)) + 1, `${f} emoji içeren satır`).toBe(0);
    }
    const dizin = path.join(ROOT, 'assets/images/oyun/space-waves'), L = fs.readdirSync(dizin);
    for (const r of ['menu', 'ucus', 'sevinc', 'yakit_dolu', 'yakit_bos', 'i_kalkan', 'i_kalkan_bos', 'i_el', 'g_ay', 'g_pluton']) expect(L, r).toContain(r + '.webp');
    expect(L.reduce((t, f) => t + fs.statSync(path.join(dizin, f)).size, 0)).toBeLessThan(700 * 1024);
});

test('Ay, Ceres ve Plüton gezegen değildir: tanıtım ve oyun "on gezegen" demez', async () => {
    const k = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games.find((g) => g.slug === 'space-waves');
    expect(k.short + k.about).toContain('Plüton');
    const yazi = k.short + ' ' + k.about + fs.readFileSync(path.join(ROOT, 'js/games/space-waves.js'), 'utf8');
    expect(yazi.match(/(?<!\p{L})on gezegen|gezegene (?:in|iner|inilir)(?!\p{L})/giu)).toBeNull();
});

for (const e of EKRANLAR) {
    test(`${e.join('x')}: menü, uçuş, bütün sorular ve mola kaydırmadan sığar`, async ({ page }) => {
        await ac(page, e, kayit(4));
        expect(await sigma(page), 'menü').toEqual([]);
        if (e[0] > 2000) expect(await page.locator('.uw-gezy small').first().evaluate((s) => parseFloat(getComputedStyle(s).fontSize)), 'büyük tahtada "Kilitli" de büyür').toBeGreaterThan(20);
        await expect(ana(page)).toHaveText('Uç: Ceres');
        await ana(page).click();
        await expect.poll(async () => (await d(page)).durum).toBe('bekle');
        expect(await sigma(page), 'uçuş').toEqual([]);
        const g = await page.evaluate(() => { const s = SpaceWaves.durum(), o = s.sahne.olcek(), h = SwMotor.ROTA.map((r) => r.hiz); return { G: o.G, ileri: (o.G - o.rx) / Math.max(...h), donuk: getComputedStyle(document.querySelector('.uw-kok')).transform }; });
        expect(g.ileri, 'en hızlı rotada ileriyi görme süresi').toBeGreaterThanOrEqual(1.75);
        expect(g.donuk, 'oyun dönük değil').toBe('none');
        await kapiya(page);
        expect(await sigma(page), 'soru').toEqual([]);
        expect(await banka(page, false), 'dört şık kaydırmadan görünür').toEqual([]);
        await page.locator('.uw-sik').nth(((await d(page)).dogru + 1) % 4).click();
        await expect(page.locator('.uw-devam')).toBeVisible();
        expect(await sigma(page), 'yanlıştan sonra').toEqual([]);
        expect(await banka(page, true), 'neden satırıyla birlikte sığar').toEqual([]);
        await page.locator('.uw-dur').click();
        await expect(page.locator('.uw-molakart button')).toHaveText(['Devam et', 'Baştan başla', 'Menü']);
        expect(await sigma(page), 'mola').toEqual([]);
    });
}

test('bir dokunuş bir dönüştür: fare, dokunma, klavye; sağ tuş, tekrar ve kalkan parmak sayılmaz', async ({ page }) => {
    await ac(page, [1366, 768]);
    await ana(page).click();
    const say = () => page.evaluate(() => window.__say);
    await page.evaluate(() => { window.__say = 0; const a = AudioManager.play; AudioManager.play = (ad) => { if (ad === 'flip') window.__say++; return a.call(AudioManager, ad); }; });
    const an = async () => { const s = await page.evaluate(() => SpaceWaves.durum().saat); await page.waitForFunction((s) => SpaceWaves.durum().saat > s + 0.12, s); };
    await page.keyboard.press('Space');
    expect((await d(page)).yon, 'ilk dokunuş yukarı').toBe(-1);
    expect(await say()).toBe(1);
    await an();
    await page.mouse.click(500, 400);
    expect((await d(page)).yon).toBe(1); expect(await say(), 'fare: tek dönüş').toBe(2);
    await an();
    expect(await page.evaluate(() => ['.uw-tuval', '.uw-dur', '.uw-panel'].map((s) => document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))), 'uzun basınca ve sağ tıkta tarayıcı menüsü açılmaz').toEqual([false, false, false]);
    await page.mouse.click(500, 400, { button: 'right' });
    expect(await say(), 'sağ tuş sayılmaz').toBe(2);
    await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowUp'); await page.keyboard.down('ArrowUp'); await page.keyboard.up('ArrowUp');
    expect(await say(), 'basılı tutmak tek dönüş').toBe(3);
    await an();
    const p = (tur, no) => page.evaluate(([tur, no]) => document.querySelector('.uw-tuval').dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', isPrimary: no === 11, clientX: 300, clientY: 300 })), [tur, no]);
    await p('pointerdown', 11);                                  // tableti tutan parmak: kalkmıyor
    expect(await say()).toBe(4);
    await an(); await p('pointerdown', 12); expect(await say(), 'öteki parmak çalışır').toBe(5);
    await an(); await p('pointerup', 12); await p('pointerdown', 13); expect(await say()).toBe(6);
    await an(); await p('pointerup', 11); await p('pointerup', 13); expect(await say(), 'parmak kalkması dönüş değil').toBe(6);
});

test('gerçek dokunma: bir parmak dururken öteki yön değiştirir; uçuş dokunuşu açılan soruda şık seçmez', async ({ browser, browserName, baseURL }) => {
    test.skip(browserName !== 'chromium', 'çok parmaklı giriş yalnız Chromium hata ayıklama kanalında');
    const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await seedGuest(c, ['space-waves']);
    await c.route(/firebasejs|firebasedatabase\.app|firebaseio\.com/, (r) => r.abort());
    await c.routeWebSocket(CANLI, () => {});
    const page = await c.newPage();
    await page.goto('/?oyun=space-waves');
    await expect(page.locator('.uw-kok.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('#splash-screen')).toBeHidden();
    await ana(page).tap();
    const t = await c.newCDPSession(page), dok = (type, L) => t.send('Input.dispatchTouchEvent', { type, touchPoints: L.map(([id, x, y]) => ({ id, x, y })) });
    const an = async () => { const s = await page.evaluate(() => SpaceWaves.durum().saat); await page.waitForFunction((s) => SpaceWaves.durum().saat > s + 0.05, s); };
    await dok('touchStart', [[1, 60, 700]]);
    expect((await d(page)).yon).toBe(-1);
    await an(); await dok('touchStart', [[1, 60, 700], [2, 300, 600]]); expect((await d(page)).yon, 'duran parmak engel değil').toBe(1);
    await an(); await dok('touchEnd', [[2, 300, 600]]); expect((await d(page)).yon, 'kalkan parmak dönüş değil').toBe(1);
    await an(); await dok('touchStart', [[1, 60, 700], [3, 200, 500]]); expect((await d(page)).yon).toBe(-1);
    await dok('touchEnd', [[3, 200, 500]]); await dok('touchEnd', []);
    // Kart açıldığı anda çocuk hâlâ dokunuyor: kartın her yerine basılsa da ilk 0,3 sn şık seçilmez
    await page.evaluate(() => {
        window.__erken = [];
        const bak = () => { const s = SpaceWaves.durum(); if (s.ekran === 'soru') { document.querySelectorAll('.uw-sik').forEach((b) => { const r = b.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.x + 20, clientY: r.y + 20 }; b.dispatchEvent(new PointerEvent('pointerdown', o)); b.dispatchEvent(new PointerEvent('pointerup', o)); }); window.__erken.push(s.q.secilen); } else requestAnimationFrame(bak); };
        bak();
    });
    await kapiyaAtla(page);
    await ekran(page, 'soru');
    await page.waitForFunction(() => window.__erken.length);
    expect(await page.evaluate(() => window.__erken)).toEqual([-1]);
    await c.close();
});

test('soru: klavyeyle yanıt, yanlışta doğrusu ve nedeni kalır, doğruda yakıt artar', async ({ page }) => {
    await ac(page, [1366, 768]);
    await page.keyboard.press('Enter');                          // menüde Enter sıradaki rotayı başlatır
    await expect.poll(async () => (await d(page)).durum).toBe('bekle');
    await kapiya(page);
    let s = await d(page);
    const soru = await page.locator('.uw-s').textContent();
    const kayitli = await page.evaluate((q) => SwSorular.SORULAR.find((x) => x.s === q), soru);
    expect(kayitli.k, 'Ay rotası yalnız kendi konusunu sorar').toBe(1);
    await expect(page.locator('.uw-konu')).toHaveText('Bilgisayarın parçaları');
    await page.keyboard.press(String((s.dogru + 1) % 4 + 1));
    await expect(page.locator('.uw-neden')).toContainText('Doğrusu: ' + kayitli.o[0]);
    await expect(page.locator('.uw-neden')).toContainText(kayitli.n);
    await expect(page.locator('.uw-sik.dogru')).toContainText(kayitli.o[0]);
    const saat = await page.evaluate(() => SpaceWaves.durum().saat);
    await page.waitForFunction((x) => SpaceWaves.durum().saat > x + 1.5, saat);
    expect((await d(page)).ekran, 'neden kendiliğinden kapanmaz').toBe('soru');
    expect((await oku(page)).yan).toEqual([kayitli.id]);
    await page.keyboard.press('Enter');
    await ekran(page, 'ucus');
    await expect.poll(async () => (await d(page)).k).toBe(1);
    await kapiya(page);
    s = await d(page);
    await page.keyboard.press('ArrowRight');                     // oklarla gez, Enter'la seç
    for (let i = 0; i < s.dogru; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    s = await d(page);
    expect(s.secilen).toBe(s.dogru);
    expect(s.yakit).toBe(1);
    await ekran(page, 'ucus');
});

test('iniş: kayıt o anda bir kez yazılır, sıradaki rota kendi gelir', async ({ page }) => {
    test.setTimeout(180000);
    await ac(page, [390, 780]);
    await ana(page).click();
    await page.evaluate(() => { window.__yaz = 0; const f = Progress.setLevelStars; Progress.setLevelStars = (a, b, y) => { window.__yaz += Progress.getLevelStars(a, b) < y ? 1 : 0; return f.call(Progress, a, b, y); }; });
    await rotayiBitir(page, [true, true, true, true, true]);
    await expect.poll(async () => (await d(page)).k, { timeout: 15000 }).toBe(5);
    await expect.poll(async () => (await d(page)).durum, { timeout: 15000 }).toMatch(/^(uc|duz)$/);
    await kapiyaAtla(page);                                      // hepsi doğru: iniş kapısı soru sormadan açılır
    await ekran(page, 'kutla');
    const k = await oku(page);
    expect(k.y['1']).toBe(3);
    expect(await page.evaluate(() => [Progress.getLevelStars('space-waves', 1), window.__yaz])).toEqual([3, 1]);
    await expect(page.locator('.uw-kutla h2')).toHaveText('Ay’a indin!');
    await expect(page.locator('#level-complete')).toBeHidden();
    await expect.poll(async () => { const s = await d(page); return s.rota + s.ekran + s.durum; }, { timeout: 15000 }).toBe('2ucusbekle');
    expect(await page.evaluate(() => [GameEngine.getCurrentLevel(), window.__yaz])).toEqual([2, 1]);
});

test('kutlama sürerken çıkan çocuk yıldızını kaybetmez', async ({ page }) => {
    await ac(page, [390, 780], kayit(1));
    await ana(page).click();
    await page.keyboard.press('Space');
    await inisAtla(page);
    await ekran(page, 'kutla');
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    expect((await oku(page)).y).toEqual({ 1: 2, 2: 3 });
    expect(await page.evaluate(() => Progress.getLevelStars('space-waves', 2))).toBe(3);
});

test('toplanan ışık göstergede ve iniş kartında sayılır; iniş kartı küçücük pencerede de sığar', async ({ page }) => {
    await ac(page, [320, 454], kayit(5));
    await ana(page).click();
    for (const [e, ad] of [[[320, 454], 'Jüpiter’e'], [[568, 320], 'Satürn’e'], [[320, 568], 'Uranüs’e'], [[1366, 625], 'Neptün’e']]) {
        await page.setViewportSize({ width: e[0], height: e[1] });
        await expect.poll(async () => { const s = await d(page); return s.ekran + s.durum + s.mola; }, { timeout: 15000 }).toBe('ucusbekle');
        await page.keyboard.press('Space');
        await page.evaluate(() => { SpaceWaves.durum().u.isik = 127; });
        await expect(page.locator('.uw-isikkap')).toHaveAttribute('aria-label', /^1\d\d ışık$/);
        expect(await sigma(page), e + ' üç haneli ışıkla gösterge').toEqual([]);
        await inisAtla(page);
        await ekran(page, 'kutla');
        await expect(page.locator('.uw-kutla h2')).toHaveText(ad + ' indin!');
        await expect(page.locator('.uw-isikson')).toHaveText(/^1\d\d ışık topladın$/);
        expect(await sigma(page), e + ' iniş kartı').toEqual([]);
    }
});

test('iniş kapısı kaçırılan soruyu yeniden sorar: iki yıldız', async ({ page }) => {
    await ac(page, [844, 390]);
    await ana(page).click();
    await rotayiBitir(page, [true, false, true, true]);
    const kacan = (await oku(page)).yan[0];
    await kapiya(page); await yanitla(page, true);
    await expect.poll(async () => { const s = await d(page); return s.k + s.durum; }, { timeout: 15000 }).toMatch(/^5(uc|duz)$/);
    await kapiya(page);
    await expect(page.locator('.uw-konu')).toHaveText('Bunu az önce öğrendik!');
    expect(await page.evaluate(() => SpaceWaves.durum().q.id)).toBe(kacan);
    await yanitla(page, true);
    await ekran(page, 'kutla');
    expect((await oku(page)).y['1']).toBe(2);
});

test('yakıt yetmezse öğrenilenlerle bir tur daha: rota kaydedilmez, gizli kolaylık artar', async ({ page }) => {
    await ac(page, [844, 390], kayit(1));
    await ana(page).click();
    await rotayiBitir(page, [false, false, true, true, true]);
    await expect.poll(async () => { const s = await d(page); return s.k + s.durum; }, { timeout: 15000 }).toMatch(/^5(uc|duz)$/);
    await kapiya(page); await yanitla(page, false);
    await ekran(page, 'sonuc');
    await expect(page.locator('.uw-sonuc h2')).toHaveText('Yakıt az kaldı');
    await expect(page.locator('.uw-ogren li')).toHaveCount(2);
    expect(await sigma(page)).toEqual([]);
    expect((await oku(page)).kol, 'gizli kolaylık').toEqual({ 2: 1 });
    expect((await oku(page)).y['2'], 'inilmeyen rota kaydedilmez').toBeUndefined();
    await page.keyboard.press('Enter');
    await expect.poll(async () => { const s = await d(page); return s.rota + s.durum; }).toBe('2bekle');
});

test('320x454: üç yanlıştan sonra çıkan kartta Menü düğmesi de ekranda', async ({ page }) => {
    await ac(page, [320, 454], kayit(1));
    await ana(page).click();
    await rotayiBitir(page, [false, false, false, true, true]);
    await expect.poll(async () => { const s = await d(page); return s.k + s.durum; }, { timeout: 15000 }).toMatch(/^5(uc|duz)$/);
    await kapiya(page); await yanitla(page, false);           // iniş kapısı: son bir şans
    await expect.poll(async () => (await d(page)).ekran, { timeout: 20000 }).toBe('sonuc');
    await expect(page.locator('.uw-sonuc h2')).toHaveText('Yakıt az kaldı');
    await expect(page.locator('.uw-ogren li')).toHaveCount(2);
    expect(await sigma(page)).toEqual([]);
    await page.locator('.uw-sonuc .uw-iki').click();
    await ekran(page, 'menu');
});

test('Sonsuz Uçuş: hep yanlış yanıtlayan çocuğa bir soru en çok bir kez geri gelir', async ({ page }) => {
    await ac(page, [390, 780], kayit(2));
    await page.locator('.uw-menu .uw-iki').click();
    const S = [];
    for (let no = 0; no < 6; no++) {
        await expect.poll(async () => { const s = await d(page); return s.k + s.ekran; }, { timeout: 15000 }).toBe(no + 'ucus');
        await page.evaluate(() => { SpaceWaves.durum().u.kalkan = 3; });
        await kapiya(page);
        S.push(await page.evaluate(() => SpaceWaves.durum().q.id));
        await page.locator('.uw-sik').nth(((await d(page)).dogru + 1) % 4).click();
        await expect(page.locator('.uw-soz')).toHaveText(no === 2 || no === 3 ? 'Doğrusu aklında kalsın!' : 'Birazdan yine soracağız!');
        await page.locator('.uw-devam').click();
    }
    expect([S[2], S[3]], 'kaçırılan ikisi iki kapı sonra').toEqual([S[0], S[1]]);
    expect(new Set(S).size, 'sonra yeni sorular gelir').toBe(4);
});

test('son rotadan sonra hub penceresi açılır', async ({ page }) => {
    await ac(page, [844, 390], kayit(9));
    await expect(ana(page)).toHaveText('Uç: Plüton');
    await ana(page).click();
    await rotayiBitir(page, [true, true, true, true, true]);
    await expect.poll(async () => { const s = await d(page); return s.k + s.durum; }, { timeout: 15000 }).toMatch(/^5(uc|duz)$/);
    await kapiyaAtla(page);
    await ekran(page, 'kutla');
    expect(await page.locator('.uw-kutla').innerText()).not.toMatch(/null|undefined|NaN|Sıradaki/);
    await expect(page.locator('#level-complete')).toBeVisible({ timeout: 15000 });
    await page.locator('#btn-replay').click();
    await expect(page.locator('.uw-menu')).toBeVisible();
    await expect(ana(page)).toHaveText(/^Yeniden uç/);
});

test('mola: gizli sekme, odak, ekran dönmesi; sayımda gizlenirse sürer; soruda hiçbir şey değişmez', async ({ page }) => {
    await ac(page, [844, 390]);
    await ana(page).click();
    await gizle(page, true); await gizle(page, false);
    expect((await d(page)).mola, 'kalkmadan önce mola gerekmez').toBe('');
    await page.keyboard.press('Space');
    await expect.poll(async () => (await d(page)).x).toBeGreaterThan(60);
    await gizle(page, true);
    let a = await d(page);
    expect(a.mola).toBe('kart');
    await gizle(page, false);
    await page.waitForTimeout(400);
    let b = await d(page);
    expect([b.x, b.y, b.mola], 'molada roket durur').toEqual([a.x, a.y, 'kart']);
    await page.keyboard.press('Space');                          // Boşluk: Devam et
    await expect(page.locator('.uw-sayi')).toHaveText('3');
    await gizle(page, true); await gizle(page, false);
    expect((await d(page)).mola, 'sayarken gizlenirse mola sürer').toBe('kart');
    await page.locator('.uw-perde .uw-ana').click();
    await expect.poll(async () => (await d(page)).mola, { timeout: 8000 }).toBe('');
    expect((await d(page)).x).toBeGreaterThanOrEqual(a.x);
    await page.keyboard.press('p');
    expect((await d(page)).mola).toBe('kart');
    await page.keyboard.press('p');
    await expect.poll(async () => (await d(page)).mola, { timeout: 8000 }).toBe('');
    await page.setViewportSize({ width: 390, height: 780 });     // telefon çevrildi
    await expect.poll(async () => { const s = await d(page); return s.mola + s.dikey; }).toBe('karttrue');
    await page.locator('.uw-perde .uw-ana').click();
    await expect.poll(async () => (await d(page)).mola, { timeout: 8000 }).toBe('');
    await kapiya(page);
    a = await d(page);
    const yazi = await page.locator('.uw-soru').innerText();
    await gizle(page, true);
    await page.waitForTimeout(1500);
    await gizle(page, false);
    b = await d(page);
    expect(b, 'soruda beklemek hiçbir şeyi değiştirmez').toEqual(a);
    expect(await page.locator('.uw-soru').innerText()).toBe(yazi);
    await yanitla(page, true);
    await ekran(page, 'ucus');
});

test('yanıttan hemen sonra çıkıp girince yeni uçuş etkilenmez; mola menüsü rotayı bırakır', async ({ page }) => {
    await ac(page, [1366, 768]);
    await ana(page).click();
    await kapiya(page);
    await yanitla(page, true);
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    await page.evaluate(() => GameEngine.startGame(SpaceWaves, 1));
    await page.waitForFunction(() => document.querySelectorAll('.uw-kok').length === 1 && SpaceWaves.durum().ekran === 'menu');
    await page.evaluate(() => { document.getElementById('hub').hidden = true; SpaceWaves.durum(); document.querySelector('.uw-menu .uw-ana').click(); });
    await page.waitForFunction(() => { const s = SpaceWaves.durum(); window.__b = window.__b || s.saat; return s.saat - window.__b > 1.3; });
    const s = await d(page);
    expect([s.ekran, s.durum, s.k, s.yakit]).toEqual(['ucus', 'bekle', 0, 0]);
});

test('eski kayıt: 1. seviyede yıldızı olan çocukta ilk üç rota açık, yıldız düşmez', async ({ page }) => {
    await page.addInitScript(() => { const p = JSON.parse(localStorage.getItem('oyun_bahcesi_progress')); p.games['space-waves'] = { levels: { 1: { stars: 2 } }, totalStars: 2 }; localStorage.setItem('oyun_bahcesi_progress', JSON.stringify(p)); });
    await ac(page, [1366, 768]);
    await expect(page.locator('.uw-gez:not(:disabled)')).toHaveCount(3);
    await expect(ana(page)).toHaveText('Uç: Venüs');
    await expect(page.locator('.uw-gez').first()).toHaveAttribute('aria-label', '1. rota: Ay, Bilgisayarın parçaları, 2 yıldız');
    await page.locator('.uw-gez').nth(2).click();
    await expect.poll(async () => (await d(page)).rota).toBe(3);
});

for (const e of [[1366, 768], [320, 454], [568, 320]]) {
    test(`${e.join('x')} Sonsuz Uçuş: yanıtın karşılığı görünür; doğru ışık ya da kalkan verir, kaçırılan soru iki kapı sonra yine gelir`, async ({ page }) => {
        await ac(page, e, kayit(2));
        await page.locator('.uw-menu .uw-iki').click();
        const hal = () => page.evaluate(() => { const u = SpaceWaves.durum().u; return [u.kalkan, u.dolum, u.isik]; }), soz = page.locator('.uw-soz');
        const kartta = () => page.locator('.uw-damla .uw-ik').evaluateAll((L) => L.map((x) => (x.classList.contains('bos') ? 0 : x.classList.contains('yarim') ? 0.5 : 1)));
        /** Sıradaki kapıda yanıtlar; karttaki kalkanları, sözü ve kazanılanı döndürür. */
        const kapi = async (no, dogru, once) => {
            await expect.poll(async () => { const s = await d(page); return s.k + s.ekran; }, { timeout: 15000 }).toBe(no + 'ucus');
            if (once) await page.evaluate((k) => { SpaceWaves.durum().u.kalkan = k; }, once);
            await kapiya(page);
            const s = await d(page), a = await hal(), soru = await page.locator('.uw-s').textContent(), konu = await page.locator('.uw-konu').textContent();
            await page.locator('.uw-sik').nth(dogru ? s.dogru : (s.dogru + 1) % 4).click();
            await expect(soz).toBeVisible();
            const b = await hal(), r = { soru, konu, soz: await soz.textContent(), kart: await kartta(), kazanc: [b[0] - a[0], b[2] - a[2]], tasan: await sigma(page),
                ortulen: await page.evaluate(() => { const r = document.querySelector('.uw-soz').getBoundingClientRect(), kesisir = (q) => { const x = q.getBoundingClientRect(); return x.left < r.right - 1 && x.right > r.left + 1 && x.top < r.bottom - 1 && x.bottom > r.top + 1; }; return ['.uw-soru', '.uw-dur'].filter((s) => kesisir(document.querySelector(s))); }) };
            expect([r.tasan, r.ortulen], no + '. kapıda söz kartı ve Duraklat düğmesini örtmez').toEqual([[], []]);
            if (!dogru) { await page.locator('.uw-devam').click(); await expect(soz).toBeHidden(); }
            return r;
        };
        let r = await kapi(0, true);
        expect([r.soz, r.kart, r.kazanc]).toEqual(['Kalkanların tam: +5 ışık!', [1, 1, 1], [0, 5]]);
        r = await kapi(1, false, 2);
        expect([r.soz, r.kart, r.kazanc]).toEqual(['Birazdan yine soracağız!', [1, 1, 0], [0, 0]]);
        const kacan = r.soru;
        r = await kapi(2, true, 2);
        expect([r.soz, r.kart, r.kazanc]).toEqual(['Yarım kalkan doldu!', [1, 1, 0.5], [0, 0]]);
        expect(r.soru).not.toBe(kacan);
        r = await kapi(3, true, 2);
        expect([r.soru, r.konu, r.soz, r.kart, r.kazanc]).toEqual([kacan, 'Bunu az önce öğrendik!', 'Kalkan doldu!', [1, 1, 1], [1, 0]]);
        await expect.poll(async () => (await d(page)).ekran).toBe('ucus');
        await expect(page.locator('.uw-gosterge .uw-k:not(.bos):not(.yarim)')).toHaveCount(3);
    });
}

test('dokunmatik: Skoru Kaydet\'e basınca ad kutusu odakta kalır', async ({ browser, baseURL }) => {
    const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 664 }, hasTouch: true });
    await seedGuest(c, ['space-waves']);
    await c.route(/firebasejs|firebasedatabase\.app|firebaseio\.com/, (r) => r.abort());
    await c.routeWebSocket(CANLI, () => {});
    const page = await c.newPage();
    await ac(page, [390, 664], kayit(2, { eniyi: 1 }));
    await sahteDb(page, false);
    await page.locator('.uw-menu .uw-iki').tap();
    await page.keyboard.press('Space');
    await kapiya(page);
    await yanitla(page, true);
    await expect.poll(async () => (await d(page)).k, { timeout: 15000 }).toBe(1);
    await expect.poll(async () => (await d(page)).durum, { timeout: 8000 }).toBe('uc');
    await page.evaluate(() => { const u = SpaceWaves.durum().u; u.kalkan = 1; u.koru = 0; const o = u.aralar[u.k].engel[0]; o.x = u.x + 30; o.a = 0; o.b = 420; o.tur = 'sutun'; o.w = 44; delete o.c; delete o.sal; o.ust = true; });
    await ekran(page, 'sonuc');
    await page.locator('.uw-kaydet').tap();
    await expect(page.locator('.uw-adsor input')).toBeVisible();
    await page.waitForTimeout(500);                              // dokunuşun ardından gelen fare olayları
    await expect(page.locator('.uw-adsor input')).toBeFocused();
    await c.close();
});

test('Sonsuz Uçuş: kalkanlar bitince skor kartı; isim listesi sahte veritabanıyla kaydeder ve sayfalar', async ({ page }) => {
    await ac(page, [390, 780], kayit(2, { eniyi: 1 }));
    await sahteDb(page, false);
    await page.locator('.uw-menu .uw-iki').click();
    await page.keyboard.press('Space');
    await kapiya(page);
    await yanitla(page, true);
    await expect.poll(async () => (await d(page)).k, { timeout: 15000 }).toBe(1);
    const bitir = () => page.evaluate(() => { const u = SpaceWaves.durum().u; u.kalkan = 1; u.koru = 0; const o = u.aralar[u.k].engel[0]; o.x = u.x + 30; o.a = 0; o.b = 420; o.tur = 'sutun'; o.w = 44; delete o.c; delete o.sal; o.ust = true; });
    await expect.poll(async () => (await d(page)).durum, { timeout: 8000 }).toBe('uc');
    await bitir();
    await ekran(page, 'sonuc');
    await expect(page.locator('.uw-sonuc h2')).toHaveText('Yeni rekor!');
    await expect(page.locator('.uw-skorlar')).toContainText('1/1');
    const skor = await page.evaluate(() => SwMotor.skor(SpaceWaves.durum().u));
    expect(skor).toBeGreaterThan(100);
    expect((await oku(page)).eniyi).toBe(skor);
    expect(await page.evaluate(() => window.__db.cagri), 'Kaydet\'e basılmadan veritabanına bağlanılmaz').toBe(0);
    await page.locator('.uw-kaydet').click();
    await page.locator('.uw-adsor .uw-ana').click();             // boş ad gitmez
    expect(await page.evaluate(() => window.__db.yaz.length)).toBe(0);
    await page.locator('.uw-adsor input').fill('  Kaptan Zeynep Uzunadlı ');
    await page.locator('.uw-adsor input').press('Enter');
    await expect(page.locator('.uw-durum.iyi')).toHaveText('Kaydedildi!');
    const yazilan = await page.evaluate(() => window.__db.yaz);
    expect(yazilan).toEqual([['leaderboards/space-waves', { name: expect.any(String), score: skor, timestamp: 'SUNUCU' }]]);
    expect(yazilan[0][1].name.length).toBeLessThanOrEqual(16);
    await expect(page.locator('.uw-liste li')).toHaveCount(10);
    await expect(page.locator('.uw-liste li.ben')).toHaveCount(1);
    await expect(page.locator('.uw-liste')).toContainText('W'.repeat(16));
    for (const en of [320, 390]) {                               // geniş bir ad sayfadaki skorları kartın dışına itmez
        await page.setViewportSize({ width: en, height: 780 });
        expect(await page.evaluate(() => { const K = document.querySelector('.uw-kart').getBoundingClientRect(); return [...document.querySelectorAll('.uw-liste li b')].filter((b) => { const r = b.getBoundingClientRect(); return r.right > K.right - 8 || r.width < 5; }).length; }), en + ' px: kartın dışında kalan skor').toBe(0);
    }
    await page.locator('.uw-sayfa button').last().click();
    await expect(page.locator('.uw-sayfa span').filter({ hasText: '/' })).toHaveText('2 / 5');
    await expect(page.locator('.uw-liste li i').first()).toHaveText('11');
    await page.locator('.uw-sayfa button').first().click();
    await expect(page.locator('.uw-sayfa button').first()).toBeDisabled();
    await page.locator('.uw-dugmeler .uw-ana').click();
    await expect.poll(async () => (await d(page)).durum).toBe('bekle');
});

test('isim listesine ulaşılamazsa kısa söz çıkar, yeniden denenebilir', async ({ page }) => {
    await ac(page, [320, 568], kayit(1));
    await sahteDb(page, true);
    await page.locator('.uw-menu .uw-iki').click();
    await page.keyboard.press('Space');
    await kapiya(page);
    await page.locator('.uw-dur').click();
    await page.locator('.uw-molakart .uw-iki').first().click();  // Baştan başla
    await page.keyboard.press('Space');
    await expect.poll(async () => (await d(page)).durum).toBe('uc');
    await page.waitForFunction(() => SwMotor.skor(SpaceWaves.durum().u) > 5);
    await page.evaluate(() => { const u = SpaceWaves.durum().u, o = u.aralar[0].engel[0]; u.kalkan = 1; o.x = u.x + 30; o.a = 0; o.b = 420; o.tur = 'sutun'; o.w = 44; delete o.c; delete o.sal; });
    await ekran(page, 'sonuc');
    await page.locator('.uw-kaydet').click();
    await page.locator('.uw-adsor input').fill('Ece');
    await page.locator('.uw-adsor .uw-ana').click();
    await expect(page.locator('.uw-durum.hata')).toContainText('Şu an kaydedilemedi.');
    await expect(page.locator('.uw-kaydet'), 'yeniden denenebilir').toBeVisible();
    expect(await sigma(page)).toEqual([]);
});

test('resimler inmezse düz şekillerle oynanır, istek yağmaz', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\/space-waves\//, (r) => { istek++; return r.abort(); });
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/?oyun=space-waves');
    await expect(page.locator('.uw-menu .uw-ana')).toBeVisible();
    await expect(page.locator('#splash-screen')).toBeHidden();
    expect(await page.locator('.uw-gezr > canvas').evaluateAll((L) => L.map((k) => k.getContext('2d').getImageData(k.width / 2, k.height / 2, 1, 1).data[3])), 'menüde on durağın yuvarlağı boyalı').toEqual(Array(10).fill(255));
    await ana(page).click();
    await rotayiBitir(page, [true, true]);
    await expect.poll(async () => (await d(page)).k, { timeout: 15000 }).toBe(2);
    expect(await page.locator('.uw-gosterge .uw-ik.resimsiz').count(), 'kalkan ve yakıt düz şekille görünür').toBe(8);
    const bas = istek;
    const s = await page.evaluate(() => SpaceWaves.durum().saat);
    await page.waitForFunction((x) => SpaceWaves.durum().saat > x + 1, s);
    expect(istek - bas, 'kare başına istek yok').toBeLessThan(12);
    const renk = await page.evaluate(() => { const k = document.createElement('canvas'); k.width = k.height = 24; const x = k.getContext('2d'); x.drawImage(document.querySelector('.uw-tuval'), 0, 0, 24, 24); const p = x.getImageData(0, 0, 24, 24).data, r = new Set(); for (let i = 0; i < p.length; i += 4) r.add([p[i] >> 4, p[i + 1] >> 4, p[i + 2] >> 4].join()); return r.size; });
    expect(renk, 'sahne boyandı').toBeGreaterThan(8);
});

test('yavaş ağda hemen "Uç"a basan çocuk oynar; az hareket ayarında da uçulur', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/assets\/images\/oyun\/space-waves\//, async (r) => { await new Promise((f) => setTimeout(f, 2500)); await r.continue().catch(() => {}); });
    await page.goto('/?oyun=space-waves');
    await expect(page.locator('#splash-screen')).toBeHidden();
    await ana(page).click();
    expect(await page.locator('.uw-gosterge .uw-ik').evaluateAll((L) => L.filter((x) => !x.classList.contains('bekler') && !x.querySelector('img').naturalWidth).length), 'inmeyen simgenin yerinde düz şekil durur').toBe(0);
    await expect(page.locator('.uw-gosterge .bekler')).toHaveCount(0, { timeout: 20000 });
    await kapiya(page);
    await yanitla(page, true);
    await expect.poll(async () => (await d(page)).k, { timeout: 15000 }).toBe(1);
    expect((await d(page)).ekran).toBe('ucus');
});
