/* ============================================
   İstek bütçesi: ana sayfanın ilk açılışı kaç dosya ister?
   --------------------------------------------
   Vercel ücretsiz planda ay başına 1.000.000 istek var, dolunca site durur. 27 Ara 2026 ölçümü: önbelleği boş bir tarayıcıda
   ana sayfa 127, bütün kartlarla 188 istekti; 127'si kart ve ikon resimleriydi. Resimler artık yayında iki pakette gelir
   (tools/lib/hub-paket.js, js/loader.js AssetLoader.resim). Yalnız hash'li çıktıda anlamlı: npm run test:istek
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const BUTCE = 65;                                               // 28 Ara 2026: ~55; aşılırsa yeni dosyaları birleştir
const TEKIL = /^\/assets\/images\/(?:hub|kart|categories)\//;   // pakette olması gerekenler
const DIS = /gstatic\.com|firebasedatabase|firebaseio|googleapis/;

async function ac(page, yol) {
    const istekler = [];
    page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && !DIS.test(u.host)) istekler.push(u.pathname); });
    await page.goto(yol);
    await page.waitForFunction(() => document.querySelector('#hub-grid .game-card[data-game="tetris"]'));
    return istekler;
}

/** Yatay raylar dahil bütün kartları görünür alana getirir (tembel resimler istensin). */
const hepsiniGez = (page) => page.evaluate(async () => {
    for (const k of document.querySelectorAll('#hub-grid .game-card')) {
        k.scrollIntoView({ block: 'center', inline: 'center' });
        await new Promise((t) => { requestAnimationFrame(t); });
    }
});

test.beforeEach(async ({ context, page }) => {
    await seedGuest(context, []);
    await page.route(DIS, (r) => r.abort());
});

for (const yol of ['/', '/3-4-sinif/']) {
    test(`${yol}: ilk açılış bütçede, kart resimleri tek tek istenmez ve hepsi görünür`, async ({ page }) => {
        const istekler = await ac(page, yol);
        const derlenmis = await page.evaluate(() => /[?&]h=/.test(document.querySelector('script[src*="js/catalog.js"]').src));
        test.skip(!derlenmis, 'yalnız hash\'li çıktıda (SITE_ROOT=.build-check)');
        await hepsiniGez(page);
        const kirik = () => page.evaluate(() => [...document.querySelectorAll('#hub-grid .game-card img, .hub-nav-chip img, .zip-cip img')]
            .filter((r) => r.checkVisibility() && !(r.complete && r.naturalWidth > 0)).map((r) => r.dataset.yol));
        await expect.poll(kirik, 'her kart ve ikon resmi yüklenmeli').toEqual([]);
        expect(istekler.filter((p) => TEKIL.test(p)), 'pakette olması gereken resim ayrıca istendi').toEqual([]);
        console.log(`[istek] ${yol}: ${istekler.length}`);
        expect(istekler.length, `istekler:\n${istekler.join('\n')}`).toBeLessThanOrEqual(BUTCE);
    });
}

test('paket inmezse resimler dosyalarından gelir', async ({ page }) => {
    await page.route(/hub-(?:ikon|kart)-paket\.js/, (r) => r.abort());
    await ac(page, '/');
    const kart = page.locator('#hub-grid .game-card[data-game="tetris"]').first();
    await kart.scrollIntoViewIfNeeded();
    for (const sec of ['.kart-gorsel img', '.card-icon img']) {
        const img = kart.locator(sec);
        await expect.poll(() => img.evaluate((r) => r.complete && r.naturalWidth > 0)).toBe(true);
        expect(await img.getAttribute('src')).toBe(await img.getAttribute('data-yol'));
    }
});
