/* ============================================
   Buz Kulesi: Blender çizimli sahne (js/games/buz-kulesi-sahne.js) + kurallar (js/games/buz-kulesi.js)
   Üç ekran boyunda gerçek tuşlarla tırmanılır; bitiş kartı ekrana sığar ve oyunu baştan başlatır; dokunmatik düğmeler çalışır;
   resimler inmezse de oynanır; konsol temiz, yatay taşma yok, emoji ikon yok.
   Çalıştırma: npm run test:blender-oyunlar
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const EKRANLAR = [[1280, 720], [360, 740], [844, 390]];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{25A0}-\u{25FF}\u{21BB}\u{2302}\u{FE0F}]/u;

/** Sahneye giden durumu (oyuncu, basamaklar) ve sahnenin kendisini testin okuyabileceği yere bırakır. */
function gozle() {
    let S;
    Object.defineProperty(window, 'BuzSahne', {
        configurable: true, get: () => S,
        set(v) {
            const kur = v.kur;
            v.kur = (...a) => { const s = kur(...a), ciz = s.ciz; s.ciz = (d, g) => { window.__d = d; ciz(d, g); }; window.__s = s; return s; };
            S = v;
        },
    });
    const tus = (k, bas) => document.dispatchEvent(new KeyboardEvent(bas ? 'keydown' : 'keyup', { key: k, bubbles: true }));
    const basili = {};
    const ayarla = (k, v) => { if (!!basili[k] !== v) { basili[k] = v; tus(k, v); } };
    /** Bir üstteki basamağın ortasına yürüyüp zıplayan oyuncu; düşerse yeniden dener. */
    window.__tirman = () => {
        let taban = 1e9;
        const kare = () => {
            if (window.__dur) { ['ArrowLeft', 'ArrowRight', ' '].forEach((k) => ayarla(k, false)); return; }
            requestAnimationFrame(kare);
            const d = window.__d, tekrar = document.querySelector('.bk-dugme');
            if (tekrar) { taban = 1e9; ayarla(' ', false); tekrar.click(); return; }
            if (!d || d.bitti) return;
            const p = d.oyuncu;
            if (p.onGround) taban = p.y + p.h;
            const b = d.basamaklar.filter((x) => !x.isGround && x.y < taban - 8).sort((x, y) => y.y - x.y)[0];
            if (!b) return;
            const fark = b.x + b.w / 2 - (p.x + p.w / 2), kalan = fark - p.dx * Math.abs(p.dx) / (p.onGround ? 4000 : 1800);
            ayarla('ArrowRight', kalan > 8);
            ayarla('ArrowLeft', kalan < -8);
            ayarla(' ', p.onGround ? Math.abs(fark) - b.w / 2 < 62 && !basili[' '] : p.dy < 0);
        };
        kare();
    };
}

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['buz-kulesi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.addInitScript(gozle);
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /buz-kulesi|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

async function ac(page, [width, height]) {
    await page.setViewportSize({ width, height });
    await page.goto('/?oyun=buz-kulesi');
    await expect(page.locator('.bk-wrap.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect.poll(() => page.evaluate(() => !!window.__d)).toBe(true);
}
/** Tuvalin örneklenen noktalarındaki farklı renk sayısı (boş tuvalde 1) */
const renkSayisi = (page) => page.evaluate(() => {
    const k = document.createElement('canvas'); k.width = k.height = 24;
    const x = k.getContext('2d'); x.drawImage(document.querySelector('.bk-canvas'), 0, 0, 24, 24);
    const p = x.getImageData(0, 0, 24, 24).data, r = new Set();
    for (let i = 0; i < p.length; i += 4) r.add([p[i] >> 4, p[i + 1] >> 4, p[i + 2] >> 4].join());
    return r.size;
});
const yukseklik = (page) => page.evaluate(() => parseInt(document.querySelector('.bk-cip b').textContent, 10));
const kutular = (page, secici) => page.locator(secici).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { sol: r.left, sag: r.right, ust: r.top, alt: r.bottom, en: r.width, boy: r.height }; }));
const dusur = (page) => page.evaluate(() => { window.__d.oyuncu.y += 3000; });

test('oyunda emoji ya da harften ikon yok, düğme ve göstergelerin resmi var', () => {
    for (const f of ['js/games/buz-kulesi.js', 'js/games/buz-kulesi-sahne.js', 'css/buz-kulesi.css']) {
        const satir = fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).findIndex((s) => EMOJI.test(s));
        expect(satir + 1, `${f} emoji içeren satır`).toBe(0);
    }
    for (const r of ['buz-kulesi/i_kule', 'buz-kulesi/i_ok', 'buz-kulesi/zip_kar', 'buz-kulesi/zip_sevinc', 'ortak/simsek', 'ortak/tekrar', 'ortak/ev', 'ortak/kupa']) {
        expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun', r + '.webp')), r).toBe(true);
    }
});

for (const ekran of EKRANLAR) {
    test(`${ekran.join('x')}: tırmanılır, düşünce kart ekrana sığar, tekrar dene baştan başlatır`, async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, ekran);
        expect(await renkSayisi(page), 'tuval boyandı').toBeGreaterThan(20);
        const [en, boy] = ekran;
        await page.waitForTimeout(700);
        expect(await page.evaluate(() => window.__d.kameraY), 'ilk zıplamaya dek kule kaymaz, sincabın ayağı kesilmez').toBe(0);
        await page.evaluate(() => window.__tirman());
        await expect.poll(() => yukseklik(page), { message: 'basamaklardan yukarı çıkılır', timeout: 60000 }).toBeGreaterThan(20);
        await page.evaluate(() => { window.__dur = true; });
        await page.waitForTimeout(100);
        expect(await renkSayisi(page)).toBeGreaterThan(20);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'yatay taşma yok').toBe(true);

        await dusur(page);
        await expect(page.locator('.bk-kart')).toBeVisible();
        await page.waitForTimeout(400);                                  // giriş hareketi bitsin
        for (const b of await kutular(page, '.bk-kart, .bk-dugme, .bk-sessiz')) {
            expect(b.ust, 'kart ekranda').toBeGreaterThanOrEqual(0); expect(b.alt).toBeLessThanOrEqual(boy + 0.5);
            expect(b.sol).toBeGreaterThanOrEqual(0); expect(b.sag).toBeLessThanOrEqual(en + 0.5);
        }
        expect(await page.locator('.bk-kart img').evaluateAll((l) => l.every((r) => r.complete && r.naturalWidth > 0)), 'kart resimleri indi').toBe(true);
        expect(await page.evaluate(() => Number(localStorage.getItem('bk-highscore'))), 'rekor kaydedildi').toBeGreaterThan(0);

        // Oyun bitip döngü durduktan sonra ekran dönerse arka plan boş kalmaz
        await page.setViewportSize({ width: en - 40, height: boy });
        await expect.poll(() => renkSayisi(page)).toBeGreaterThan(20);
        await page.setViewportSize({ width: en, height: boy });

        await expect(page.locator('.bk-dugme')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('.bk-kart')).toHaveCount(0);
        await expect.poll(() => page.evaluate(() => window.__d.bitti)).toBe(false);
        expect(await yukseklik(page)).toBe(0);
        const y = await page.evaluate(() => window.__d.oyuncu.y);
        await page.keyboard.down('Space');
        await expect.poll(() => page.evaluate(() => window.__d.oyuncu.y), { message: 'yeniden başlayınca zıplanır' }).toBeLessThan(y - 20);
        await page.keyboard.up('Space');
    });
}

for (const [en, boy] of [[360, 740], [844, 390]]) test(`dokunmatik ${en}x${boy}: düğmelerle yürünür ve zıplanır; yavaş cihazda çözünürlük düşer`, async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: en, height: boy }, hasTouch: true, isMobile: true });
    await seedGuest(c, ['buz-kulesi']);
    await c.route(/gstatic|firebaseio|firebasedatabase/, (r) => r.abort());
    await c.addInitScript(gozle);
    const page = await c.newPage();
    await page.goto('/?oyun=buz-kulesi');
    await expect(page.locator('.bk-wrap.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect.poll(() => page.evaluate(() => !!window.__d)).toBe(true);
    const dugmeler = await kutular(page, '.bk-btn');
    expect(dugmeler).toHaveLength(3);
    for (const b of dugmeler) {
        expect(Math.min(b.en, b.boy), 'dokunma alanı').toBeGreaterThanOrEqual(56);
        expect(b.sol).toBeGreaterThanOrEqual(0); expect(b.sag).toBeLessThanOrEqual(en); expect(b.alt).toBeLessThanOrEqual(boy);
    }
    const bas = (s, tur) => page.locator(s).dispatchEvent(tur);
    const konum = () => page.evaluate(() => [window.__d.oyuncu.x, window.__d.oyuncu.y]);
    const [x0, y0] = await konum();
    await bas('.bk-btn-left', 'touchstart');
    await expect.poll(async () => (await konum())[0]).toBeLessThan(x0 - 10);
    await bas('.bk-btn-left', 'touchend');
    await bas('.bk-btn-jump', 'touchstart');
    await expect.poll(async () => (await konum())[1]).toBeLessThan(y0 - 15);
    await bas('.bk-btn-jump', 'touchend');
    const [once, sonra] = await page.evaluate(() => { const t = document.querySelector('.bk-canvas'), a = t.width; for (let i = 0; i < 60; i++) window.__s.ciz(window.__d, 0.04); return [a, t.width]; });
    expect(sonra).toBeLessThan(once);
    await c.close();
});

test('resimler inmezse de oynanır; inmeden düğmeye basmak hata vermez', async ({ page }) => {
    let birak;
    const bekle = new Promise((f) => { birak = f; });
    await page.route(/assets\/images\/oyun\/buz-kulesi\/(?:zip|basamak|duvar|dag|koy|yer)\.webp/, async (r) => { await bekle; await r.abort(); });
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto('/?oyun=buz-kulesi', { waitUntil: 'commit' });
    await expect(page.locator('.bk-wrap')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('.bk-wrap.hazir')).toHaveCount(0);
    await page.locator('.bk-btn-jump').dispatchEvent('mousedown');
    await page.locator('.bk-btn-jump').dispatchEvent('mouseup');
    birak();
    await expect(page.locator('.bk-wrap.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect.poll(() => page.evaluate(() => !!window.__d)).toBe(true);
    expect(await renkSayisi(page), 'düz şekiller çizilir').toBeGreaterThan(5);
    const y = await page.evaluate(() => window.__d.oyuncu.y);
    await page.keyboard.down('Space');
    await expect.poll(() => page.evaluate(() => window.__d.oyuncu.y)).toBeLessThan(y - 20);
    await page.keyboard.up('Space');
});
