/* Jigsaw: son parçayı koyup hemen ana sayfaya dönen çocuğun yıldızı kayıtlı kalır. Kural: tests/jigsaw-motor.mjs */
'use strict';

/* global Progress */
const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('jigsaw');

test('jigsaw: son parçadan hemen sonra ana sayfaya dönülse de yıldız yazılır', async ({ page }) => {
    await oyunuAc(page, 'jigsaw');
    for (let kalan = 4; kalan > 0; kalan--) {
        const p = page.locator('.jig-piece').first();
        const [r, c] = await p.evaluate((e) => [+e.dataset.row, +e.dataset.col]);
        await p.click();
        if (kalan > 1) { await page.locator('.jig-cell').nth(r * 2 + c).click(); continue; }
        // Son parça ve "Ana sayfa" aynı anda: araya bekleme girmez, yavaş bilgisayarda da aynı şeyi ölçer
        await page.evaluate((i) => { document.querySelectorAll('.jig-cell')[i].click(); document.getElementById('game-home').click(); }, r * 2 + c);
    }
    await expect(page.locator('#hub')).toBeVisible();
    expect(await page.evaluate(() => Progress.getLevelStars('jigsaw', 1))).toBe(3);
});
