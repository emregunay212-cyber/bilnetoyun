/* ============================================
   Blender çizimli oyunlar: Cevap Koşusu, Bilgi Çiftliği, Bilgi Savunması, Bilgi Madencisi
   Dosya düzeyi: üretilen tablo (js/gorsel/*.js) ile resim dosyaları eksiksiz, sayfanın istediği her resim var, emoji ikon yok.
   Tarayıcı: üç ekran boyunda açılır ve oynanır; resimler iner, konsol temiz, yatay taşma yok.
   Çalıştırma: npm run test:blender-oyunlar
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const OYUNLAR = ['cevap-kosusu', 'bilgi-ciftligi', 'bilgi-savunmasi', 'bilgi-madencisi'];
const EKRANLAR = [[1280, 720], [360, 740], [844, 390]];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;
const oku = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

function tablo(oyun) {
    const w = {};
    vm.runInNewContext(oku('js', 'gorsel', oyun + '.js'), { window: w });
    return w.OYUN_GORSEL[oyun];
}

test('üretilen tablolar resim dosyalarıyla eksiksiz', () => {
    for (const oyun of ['ortak', 'penalti', 'buz-kulesi', 'zindan-okcusu', ...OYUNLAR]) {
        const T = tablo(oyun);
        const klasor = path.join(ROOT, 'assets/images/oyun', oyun);
        for (const ad of [...T.sayfalar, ...Object.keys(T.tek)]) expect(fs.existsSync(path.join(klasor, ad + '.webp')), `${oyun}/${ad}.webp`).toBe(true);
        for (const [ad, k] of Object.entries(T.kare)) expect(T.sayfalar, `${oyun}: ${ad} karesinin sayfası`).toContain(k[0]);
    }
});

test('sayfaların istediği resimler var, emoji ikon yok', () => {
    for (const oyun of OYUNLAR) {
        const html = oku('games', oyun, 'index.html');
        const js = oku('games', oyun, 'game.js');
        const istenen = [...html.matchAll(/data-ikon="([^"]+)"/g)].map((m) => 'ortak/' + m[1]).concat([...html.matchAll(/data-gorsel="([^"]+)"/g)].map((m) => m[1]));
        expect(istenen.length, oyun).toBeGreaterThan(5);
        for (const r of istenen) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun', r + '.webp')), `${oyun}: ${r}`).toBe(true);
        for (const [ad, metin] of [['index.html', html], ['game.js', js]]) {
            const satir = metin.split(/\r?\n/).findIndex((s) => EMOJI.test(s));
            expect(satir + 1, `${oyun}/${ad} emoji içeren satır`).toBe(0);
        }
    }
});

async function ac(page, oyun, [width, height]) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push('JS: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) hatalar.push('konsol: ' + m.text()); });
    // soru bankası isteğe bağlı: /sorular/*.json olmadan yerleşik sorularla oynanır (404 beklenir)
    page.on('response', (r) => { if (r.status() >= 400 && !/\/sorular\//.test(r.url())) hatalar.push(r.status() + ' ' + r.url()); });
    await page.setViewportSize({ width, height });
    await page.goto(`/games/${oyun}/index.html`);
    await expect.poll(() => page.evaluate(() => [...document.images].filter((r) => r.getAttribute('src')).every((r) => r.complete && r.naturalWidth > 0)), { message: 'sayfadaki resimler iner' }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'yatay taşma yok').toBe(true);
    return hatalar;
}
/** Tuvalin gerçekten boyandığı: örneklenen noktalarda birbirinden farklı renk sayısı */
const renkSayisi = (page, secici) => page.evaluate((s) => {
    const c = document.querySelector(s); const k = document.createElement('canvas'); k.width = 24; k.height = 24;
    const x = k.getContext('2d'); x.drawImage(c, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data; const r = new Set();
    for (let i = 0; i < d.length; i += 4) r.add([d[i] >> 4, d[i + 1] >> 4, d[i + 2] >> 4].join());
    return r.size;
}, secici);

/* global G, F, CONFIG, OG, RG, renderFarm, spawnStones, dogruAcik, kaliteOlc, kalite:writable, layout, loop */
for (const ekran of EKRANLAR) {
    const boy = ekran.join('x');

    test(`Cevap Koşusu ${boy}: koşar, şerit değiştirir, duraklar, yavaş cihazda çözünürlük düşer`, async ({ page }) => {
        const hatalar = await ac(page, 'cevap-kosusu', ekran);
        await page.evaluate(() => RG.hazir);
        await page.click('#bPlay');
        await page.evaluate(() => { G.nextSpawn = G.forkTimer = 1e9; });   // engelsiz yol: yavaş makinede çarpıp bitmesin
        const geri = await page.evaluate(() => { const d = G.dist; cancelAnimationFrame(G.raf); loop(G.lastTs - 600); return G.dist - d; });
        expect(geri, 'geç gelen ilk kare geri koşturmaz').toBe(0);
        await page.keyboard.press('ArrowLeft');
        await expect.poll(() => page.evaluate(() => G.laneX)).toBeLessThan(0.2);
        expect(await renkSayisi(page, '#cv')).toBeGreaterThan(25);
        await page.click('#bPause');
        const d = await page.evaluate(() => G.dist);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => G.dist)).toBe(d);
        const [once, sonra] = await page.evaluate(() => { kalite = 1; layout(); const a = document.getElementById('cv').width; const k = kalite; for (let i = 0; i < 60; i++) kaliteOlc(40); return [[a, k], [document.getElementById('cv').width, kalite]]; });
        expect(sonra[1]).toBeLessThan(once[1]);
        expect(sonra[0]).toBeLessThan(once[0]);
        expect(hatalar).toEqual([]);
    });

    test(`Bilgi Çiftliği ${boy}: ekili tarla sığar, hasat olur, düğme tarlaya binmez`, async ({ page }) => {
        const hatalar = await ac(page, 'bilgi-ciftligi', ekran);
        await page.evaluate(() => { F.plots = { '0,0': { d: 'mat', t: 1, at: Date.now() - CONFIG.GROW_MS[1] * 1.1 }, '1,1': { d: 'en', t: 1, at: Date.now() } }; renderFarm(); });
        const kutu = (s) => page.locator(s).first().boundingBox();
        const f = await kutu('#farm'); const b = await kutu('#bottomBar');
        expect(f.x >= 0 && f.y >= 0 && f.x + f.width <= ekran[0] + 1 && f.y + f.height <= ekran[1] + 1, 'tarla ekranda').toBe(true);
        expect(b.x >= f.x + f.width || b.y >= f.y + f.height - 6, 'düğme çubuğu tarlanın dışında').toBe(true);
        await page.locator('#farm .plot.ready').first().click();
        await expect.poll(() => page.evaluate(() => !F.plots['0,0'])).toBe(true);
        expect(hatalar).toEqual([]);
    });

    test(`Bilgi Savunması ${boy}: enerji kazanılır, dost dizilir, canavarcık sorusuyla doyar`, async ({ page }) => {
        const hatalar = await ac(page, 'bilgi-savunmasi', ekran);
        await page.evaluate(() => OG.hazir);
        await page.click('#bPlay');
        const once = await page.evaluate(() => G.energy);
        await page.locator('#epOpts .epOpt').nth(await page.evaluate(() => G.epAnswer)).click();
        expect(await page.evaluate(() => G.energy)).toBeGreaterThan(once);
        await page.click('.shopBtn[data-k="fistikci"]');
        await page.click('.cellF[data-r="0"][data-c="0"]');
        expect(await page.evaluate(() => Object.keys(G.towers))).toEqual(['0,0']);
        await expect.poll(() => page.locator('.mob').count(), { timeout: 15000 }).toBeGreaterThan(0);
        await page.locator('.mob').first().dispatchEvent('click');
        await page.locator('#mvOpts .opt').nth(await page.evaluate(() => G.pendingMob.curQ.a)).click();
        await expect.poll(() => page.evaluate(() => G.manualKills)).toBe(1);
        expect(await renkSayisi(page, '#sahneCv')).toBeGreaterThan(20);
        expect(hatalar).toEqual([]);
    });

    test(`Bilgi Madencisi ${boy}: doğru taş hep açıkta, pençe iner ve döner`, async ({ page }) => {
        const hatalar = await ac(page, 'bilgi-madencisi', ekran);
        await page.evaluate(() => OG.hazir);
        for (const t of [1, 4]) {
            await page.click(`.tierBtn[data-t="${t}"]`);
            await page.click('#bPlay');
            const kapali = await page.evaluate(() => { let n = 0; for (let i = 0; i < 80; i++) { spawnStones({ o: ['1', '2', '3', '4'], a: i % 4 }); if (!dogruAcik()) n++; } return n; });
            expect(kapali, `zorluk ${t}: önü kapalı doğru taş`).toBe(0);
            await page.click('#bPause');
            await page.click('#bQuit');
        }
        await page.click('#bPlay');
        await page.keyboard.press('Space');
        await expect.poll(() => page.evaluate(() => G.hook.mode)).not.toBe('swing');
        await expect.poll(() => page.evaluate(() => G.hook.mode), { timeout: 15000 }).toBe('swing');
        expect(await renkSayisi(page, '#cv')).toBeGreaterThan(20);
        expect(hatalar).toEqual([]);
    });
}
