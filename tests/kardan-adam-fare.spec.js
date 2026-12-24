/* ============================================
   Kardan Adam Bahçesi — fare hiç kilitlenmez (sahibi isteği, 22 Ara 2026: "fare bırakma konusunda çocuklar bulamıyor").
   Denenen: games/kardan-adam-bahcesi/boot.js. İmleç oyunda da görünür, bakış imlecin yerinden verilir, çocuk tuş bilmeden
   ev düğmesine gider. Unity derlemesi (10 MB + WebGL) CI'da açılmaz: loader yerine oyunun fare katmanının taklidi konur;
   taklidin gerçeğe uyduğunu ilk test derlemenin içine bakarak denetler.
   Çalıştırma: npm run test:kardan-adam
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const DERLEME = path.join(__dirname, '..', 'games', 'kardan-adam-bahcesi', 'Build');

// Derlemedeki KardanAdamLock katmanının aynısı + basit bir oyun: yön ve eğim toplar, eğim 400'de durur (gerçek oyunda ölçüldü),
// her yeni turda eğim başa döner. __oyun.basla() = "OYNA!", __oyun.susle() = 3. aşama (fare serbest).
const TAKLIT = `
function createUnityInstance(canvas) {
    const s = { canvas, want: false, locked: false, dx: 0, dy: 0,
        request() { if (s.want && document.pointerLockElement !== canvas) canvas.requestPointerLock(); },
        setWant(v) { s.want = v; if (!v && document.pointerLockElement) document.exitPointerLock(); } };
    document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) { s.dx += e.movementX; s.dy += e.movementY; } });
    canvas.addEventListener('mousedown', () => s.request());
    window.KardanAdamLock = s;
    const o = window.__oyun = { yon: 0, egim: 0, serbestHareket: 0,
        basla() { o.egim = 0; s.setWant(true); s.request(); }, susle() { s.setWant(false); } };
    // Playwright'ın WebKit'inde movementX hep 0'dır: sayfa hareketi sıfırlamadıysa (kendi özelliği yoksa) oyun almış sayılır
    canvas.addEventListener('mousemove', (e) => { if (!s.want && !Object.hasOwn(e, 'movementX')) o.serbestHareket += 1; });
    (function kare() {
        requestAnimationFrame(kare);
        s.locked = document.pointerLockElement === canvas;
        if (s.locked) { o.yon += s.dx; o.egim = Math.min(400, o.egim + s.dy); }
        s.dx = s.dy = 0;
    })();
    return Promise.resolve({});
}`;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['kardan-adam-bahcesi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/kardan-adam-bahcesi\.loader\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: TAKLIT }));
        await context.addInitScript(() => {
            window.__gercekKilit = 0;
            Element.prototype.requestPointerLock = function () { window.__gercekKilit += 1; return Promise.resolve(); };
        });
        await use(context);
    },
});

const oku = (f) => f.evaluate(() => ({ yon: window.__oyun.yon, egim: window.__oyun.egim, kilitli: window.KardanAdamLock.locked, gercek: window.__gercekKilit }));
const bekle = (f, ms) => f.evaluate((t) => new Promise((r) => setTimeout(r, t)), ms);
const egimBekle = (f, deger) => expect.poll(async () => Math.abs((await oku(f)).egim - deger), { message: `eğim ${deger}` }).toBeLessThanOrEqual(3);

// Oyunu tek başına açar; git(x, y): tuvalin oranı (0-1)
async function ac(page) {
    await page.goto('/games/kardan-adam-bahcesi/index.html');
    await page.waitForFunction(() => window.unityInstance);
    await expect(page.locator('#loader')).toHaveCount(0);
    const k = await page.locator('#unity-canvas').boundingBox();
    const git = (x, y) => page.mouse.move(k.x + k.width * x, k.y + k.height * y, { steps: 4 });
    await git(0.5, 0.8);
    await page.evaluate(() => window.__oyun.basla());
    await expect.poll(async () => (await oku(page)).kilitli).toBe(true);
    return git;
}

test('derleme hâlâ aynı fare katmanını kullanıyor', () => {
    const cerceve = zlib.brotliDecompressSync(fs.readFileSync(path.join(DERLEME, 'kardan-adam-bahcesi.framework.js.unityweb'))).toString('utf8');
    for (const parca of ['window.KardanAdamLock=s', 's.locked=document.pointerLockElement===s.canvas', 'var v=s.dx;s.dx=0', 'var v=s.dy;s.dy=0', 'movementX']) {
        expect(cerceve, parca).toContain(parca);
    }
});

test('hub içinde: oynarken tuşa basmadan ev düğmesine gidilir', async ({ page }) => {
    await page.goto('/?oyun=kardan-adam-bahcesi');
    const cerceve = await (await page.waitForSelector('#game-area iframe')).contentFrame();
    await cerceve.waitForFunction(() => window.unityInstance);
    await cerceve.evaluate(() => window.__oyun.basla());
    const k = await page.locator('#game-area iframe').boundingBox();
    await page.mouse.move(k.x + k.width * 0.5, k.y + k.height * 0.6, { steps: 4 });
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(async () => (await oku(cerceve)).kilitli).toBe(true);
    expect((await oku(cerceve)).gercek, 'tarayıcının fare kilidi istenmedi').toBe(0);
    expect(await cerceve.evaluate(() => getComputedStyle(document.getElementById('unity-canvas')).cursor)).not.toBe('none');

    const ev = await page.locator('#game-home').boundingBox();
    await page.mouse.move(ev.x + ev.width / 2, ev.y + ev.height / 2, { steps: 6 });
    await bekle(cerceve, 150);
    const once = (await oku(cerceve)).yon;
    await bekle(cerceve, 400);
    expect((await oku(cerceve)).yon, 'imleç oyunun dışındayken dönmez').toBe(once);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.locator('#hub')).toBeVisible();
});

test('bakış imleci izler: altta yer, üstte ufuk; dışarı çıkıp girince kaymaz', async ({ page }) => {
    const git = await ac(page);
    await git(0.5, 0.999);
    await egimBekle(page, 400);
    await git(0.5, 0.5);
    await egimBekle(page, 40);
    await git(0.5, 0.001);
    await egimBekle(page, -320);
    // Sayfanın dışına çıkış: hareketsiz dönüş yok, başka yerden girince sıçrama yok
    const yon = (await oku(page)).yon;
    await page.evaluate(() => document.documentElement.dispatchEvent(new MouseEvent('mouseleave')));
    await git(0.75, 0.5);
    await egimBekle(page, 40);
    const k = await page.locator('#unity-canvas').boundingBox();
    expect(Math.abs((await oku(page)).yon - yon), 'giriş sıçraması').toBeLessThan(k.width * 0.25 * 720 / k.height);
});

test('kenarda dönmeye devam eder, ortada durur; Kamera / Ses düğmelerinin üstünde dönmez', async ({ page }) => {
    const git = await ac(page);
    const donus = async (x, y) => {
        await git(x, y);
        await bekle(page, 150);
        const a = (await oku(page)).yon;
        await bekle(page, 500);
        return (await oku(page)).yon - a;
    };
    expect(await donus(0.995, 0.6), 'sağ kenar').toBeGreaterThan(80);
    expect(await donus(0.005, 0.6), 'sol kenar').toBeLessThan(-80);
    expect(await donus(0.5, 0.6), 'orta').toBe(0);
    expect(await donus(0.92, 0.15), 'oyunun sağ üst düğmeleri').toBe(0);
});

test('Esc duraklatır, tıklayınca sürer; süslemede fare serbesttir, yeni turda bakış doğru yerden başlar', async ({ page }) => {
    const git = await ac(page);
    await git(0.5, 0.25);
    await egimBekle(page, -140);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await oku(page)).kilitli).toBe(false);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(async () => (await oku(page)).kilitli).toBe(true);

    await page.evaluate(() => window.__oyun.susle());
    await expect.poll(async () => (await oku(page)).kilitli).toBe(false);
    const { yon } = await oku(page);
    await git(0.99, 0.6);
    await bekle(page, 300);
    expect((await oku(page)).yon, 'süslemede bakış dönmez').toBe(yon);
    expect(await page.evaluate(() => window.__oyun.serbestHareket), 'süslemede oyun fare hareketini alır').toBeGreaterThan(0);

    await git(0.5, 0.6);
    await page.evaluate(() => window.__oyun.basla());
    await git(0.5, 0.5);
    await egimBekle(page, 40);
    expect((await oku(page)).gercek).toBe(0);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
    test('ekran düğmeleriyle oynanır: kenara dokunmak bakışı döndürmez', async ({ page }) => {
        await page.goto('/games/kardan-adam-bahcesi/index.html');
        await page.waitForFunction(() => window.unityInstance);
        await expect(page.locator('body')).toHaveClass(/touch/);
        await page.evaluate(() => window.__oyun.basla());
        await page.touchscreen.tap(835, 250);
        await bekle(page, 400);
        expect(await oku(page)).toMatchObject({ yon: 0, egim: 0, gercek: 0 });
    });
});
