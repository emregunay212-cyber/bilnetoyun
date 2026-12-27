// Patidoku: her ekranda yerleşim (taşma yok, tahta büyük, düğmeler tahtayı örtmez), fare / klavye / dokunma ile bölüm bitirme, kendiliğinden sıradaki bölüm,
// kayıt ve yarım tahta, ipucu. Bölümlerin çözülebilirliği tarayıcısız: patidoku-motor.mjs. Çalıştırma: npm run test:patidoku
'use strict';
const { test, expect } = require('@playwright/test');

/* global Logic, LEVELS */
const kare = (page, k) => page.locator('#board .c').nth(k);
const sincaplar = (page) => page.locator('#board .c[aria-label$=", sincap"]');
/** Açık bölümün (ilk kez oynanan, dönmemiş tahta) sincap kareleri */
const cozum = (page) => page.evaluate(() => { const b = [...LEVELS[document.getElementById('num').textContent - 1]].map(Number), n = Math.sqrt(b.length); return Logic.solve(n, b, 1)[0].map((c, r) => r * n + c); });

async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.stack || e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('patidoku_ilerleme')) localStorage.setItem('patidoku_ilerleme', JSON.stringify(k)); }, kayit);
    await page.goto('/games/patidoku/index.html');
    await expect(page.locator('#start')).toHaveText(/^Bölüm \d+$/);
    return hatalar;
}
async function basla(page) {
    await page.locator('#start').click();
    await expect(page.locator('#play')).toBeVisible();
    await page.waitForTimeout(1500);                                // taşlar yerine oturur
}
async function bitir(page, koy) {
    for (const k of await cozum(page)) if (!/sincap$/.test(await kare(page, k).getAttribute('aria-label'))) { await koy(k); await expect(kare(page, k)).toHaveAttribute('aria-label', /sincap$/); }
}
const orta = async (page, k) => { const b = await kare(page, k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
const kesisir = (a, b) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;

// Oyun çerçevesinin gerçek ölçüleri (hub'ın üst çubuğu çıkmış hâli) ve tahtanın en az eni. 10×10'luk 600. bölümle ölçülür.
const EKRANLAR = [
    ['küçük telefon', 360, 584, 260], ['telefon', 390, 788, 340], ['yan telefon', 844, 344, 280], ['dik tablet', 768, 968, 520],
    ['yan tablet', 992, 676, 560], ['dizüstü', 1334, 558, 450], ['masaüstü', 1888, 870, 760], ['akıllı tahta', 1920, 1080, 890],
];
for (const [ad, w, h, enAz] of EKRANLAR) {
    test(`${ad} (${w}×${h}): tahta büyük, hiçbir şey taşmaz, düğmeler ve not tahtayı örtmez`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, { cur: 599 });
        for (const s of ['#hero', '#start', '#hMap', '#hGear']) { const b = await page.locator(s).boundingBox(); expect(b.x >= 0 && b.x + b.width <= w && b.y >= 0 && b.y + b.height <= h, `ana ekran ${s}`).toBe(true); }
        await basla(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'yana kayma').toBeLessThanOrEqual(0);
        if (w > 820 && h > 440) expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 'aşağı kayma (gereksiz kaydırma çubuğu)').toBeLessThanOrEqual(0);
        const tahta = await page.locator('#board').boundingBox();
        expect(tahta.width).toBeGreaterThanOrEqual(enAz);
        expect(Math.abs(tahta.width - tahta.height), 'tahta kare').toBeLessThan(2);
        expect(tahta.y + tahta.height, 'tahta ekrana sığar').toBeLessThanOrEqual(h);
        for (const s of ['.bar', '#lives', '#rules', '.tools', '#found', ...(w > 820 && h > 440 ? ['#how'] : [])]) {
            const b = await page.locator(s).boundingBox();
            expect(b.x >= -1 && b.x + b.width <= w + 1 && b.y >= -1 && b.y + b.height <= h + 1, `${s} ekranda`).toBe(true);
            if (s !== '#found') expect(kesisir(b, tahta), `${s} tahtayı örtmez`).toBe(false);
        }
        await page.locator('#mouse').click();                       // soru: "2 çarpı alırsan …" [Evet, al]
        await expect(page.locator('#say .go')).toBeVisible();
        const not = await page.locator('#say').boundingBox();
        expect(not.y + not.height).toBeLessThanOrEqual(h + 1);
        if (w > 820) { expect(kesisir(not, tahta), 'not tahtayı örtmez').toBe(false); if (h > 440) expect(kesisir(not, await page.locator('.tools').boundingBox()), 'not düğmeleri örtmez').toBe(false); }
        await page.locator('#hint').click(); await page.locator('#say .go').click();
        for (const s of ['#tip', '#apply']) { await expect(page.locator(s)).toBeVisible(); const b = await page.locator(s).boundingBox(); expect(b.x >= -1 && b.x + b.width <= w + 1 && b.y >= -1 && b.y + b.height <= h + 1, `${s} ekranda`).toBe(true); expect(s === '#tip' && kesisir(b, tahta), 'ipucu yazısı tahtayı örtmez').toBe(false); }
        await page.locator('#apply').click();
        await expect(page.locator('#tip')).toBeHidden();
        expect(hatalar).toEqual([]);
    });
}

test('fare: tık çarpı, sağ tık ve çift tık sincap; bölüm biter, sıradaki kendiliğinden gelir, kayıt kalır', async ({ page }) => {
    await page.setViewportSize({ width: 1334, height: 676 });
    const hatalar = await ac(page);
    await basla(page);
    await expect(page.locator('#how')).toContainText('sağ tıkla');
    const c = await cozum(page), bos = (await page.locator('#board .c').evaluateAll((L) => L.map((e, i) => [i, e.getAttribute('aria-label')]))).find(([i, a]) => /boş$/.test(a) && !c.includes(i))[0];
    await kare(page, bos).click();
    await expect(kare(page, bos)).toHaveAttribute('aria-label', /çarpı$/);
    let cift = true;
    await bitir(page, async (k) => { if (cift) { cift = false; await page.mouse.dblclick(...await orta(page, k)); } else await kare(page, k).click({ button: 'right' }); });
    await expect(page.locator('#end')).toBeVisible({ timeout: 6000 });
    await expect(page.locator('#end .go i')).toHaveText(/^[1-6]$/);
    await expect(page.locator('#end')).toBeHidden({ timeout: 12000 });
    await expect(page.locator('#num')).toHaveText('2');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('patidoku_ilerleme')).done[0][0]), 'üç palamut').toBe(3);
    // Yarım tahta: çarpı koy, sayfayı yenile, kaldığın yerden sür
    const d = await cozum(page), k = await page.locator('#board .c').evaluateAll((L, s) => L.findIndex((e, i) => /boş$/.test(e.getAttribute('aria-label')) && !s.includes(i)), d);
    await page.waitForTimeout(1500);
    await kare(page, k).click();
    await page.reload();
    await basla(page);
    await expect(page.locator('#num')).toHaveText('2');
    await expect(kare(page, k)).toHaveAttribute('aria-label', /çarpı$/);
    expect(hatalar).toEqual([]);
});

test('sonuç ekranında tuşa basınca ya da dokununca sayım durur', async ({ page }) => {
    await page.setViewportSize({ width: 1334, height: 676 });
    const hatalar = await ac(page);
    await basla(page);
    await bitir(page, (k) => kare(page, k).click({ button: 'right' }));
    await expect(page.locator('#end .go i')).toBeVisible({ timeout: 6000 });
    await page.locator('#end p').click();
    await expect(page.locator('#end .go i')).toHaveCount(0);
    await page.waitForTimeout(7500);
    await expect(page.locator('#end')).toBeVisible();
    await page.locator('#end [data-do="next"]').click();
    await expect(page.locator('#num')).toHaveText('2');
    expect(hatalar).toEqual([]);
});

test('klavye: oklar, Boşluk, Enter, harf tuşları; fareye hiç dokunmadan bölüm biter', async ({ page }) => {
    await page.setViewportSize({ width: 1888, height: 870 });
    const hatalar = await ac(page);
    await page.locator('#start').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const odak = () => page.evaluate(() => [...document.querySelectorAll('#board .c')].indexOf(document.activeElement));
    expect(await odak()).toBe(0);
    const n = Math.sqrt(await page.locator('#board .c').count());
    const git = async (k) => { for (let i = 0; i < 30; i++) { const f = await odak(); if (f === k) return; const r = Math.floor(f / n), R = Math.floor(k / n); await page.keyboard.press(r < R ? 'ArrowDown' : r > R ? 'ArrowUp' : f < k ? 'ArrowRight' : 'ArrowLeft'); } };
    const c = await cozum(page), bos = await page.locator('#board .c').evaluateAll((L, s) => L.findIndex((e, i) => /boş$/.test(e.getAttribute('aria-label')) && !s.includes(i)), c);
    await git(bos); await page.keyboard.press('Space');
    await expect(kare(page, bos)).toHaveAttribute('aria-label', /çarpı$/);
    await page.keyboard.press('g');
    await expect(kare(page, bos)).toHaveAttribute('aria-label', /boş$/);
    await page.keyboard.press('i');                                  // fiyat sorusu → Enter "Evet, al" → ipucu → Enter "Uygula"
    await expect(page.locator('#say .go')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#apply')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#tip')).toBeHidden();
    expect(await odak(), 'odak tahtaya döner').toBeGreaterThanOrEqual(0);
    await bitir(page, async (k) => { await git(k); await page.keyboard.press('Enter'); });
    await expect(page.locator('#end .go')).toBeFocused({ timeout: 6000 });
    await page.waitForTimeout(700);
    await page.keyboard.press('Enter');
    await expect(page.locator('#num')).toHaveText('2');
    expect(hatalar).toEqual([]);
});

for (const [ad, w, h] of [['telefon', 390, 788], ['dik tablet', 768, 968]]) {
    test(`dokunma (${ad}): dokun çarpı, çift dokun sincap, bölüm biter`, async ({ browser }) => {
        const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: w, height: h }, reducedMotion: 'reduce' }), page = await context.newPage();
        const hatalar = await ac(page);
        await basla(page);
        await expect(page.locator('#how')).toHaveText('Dokun: çarpı. Sürükle: çarpılar. Çift dokun: sincap.');
        await bitir(page, async (k) => {
            const p = await orta(page, k);
            await page.touchscreen.tap(...p); await page.touchscreen.tap(...p);
            const evet = page.locator('#say .go');                   // yavaş makinede iki dokunuş ayrı sayılırsa oyun sorar
            if (await evet.isVisible()) await evet.tap();
        });
        await expect(sincaplar(page)).toHaveCount(await page.evaluate(() => Math.sqrt(document.querySelectorAll('#board .c').length)));
        await expect(page.locator('#end')).toBeVisible({ timeout: 6000 });
        await expect(page.locator('#num')).toHaveText('2', { timeout: 15000 });
        expect(hatalar).toEqual([]);
        await context.close();
    });
}
