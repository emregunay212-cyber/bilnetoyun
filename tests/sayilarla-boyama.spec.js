/* Sayılarla Boyama: palete hiç dokunmadan, gerçek işaretçiyle ilk resim biter. Kural: tests/sayilarla-boyama-motor.mjs */
'use strict';

/* global GameEngine, Progress */
const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('sayilarla-boyama');
test.use({ viewport: { width: 390, height: 664 } });

test('sayilarla-boyama: 1 bitince 2 kendiliğinden seçilir, çizgi 2\'leri boyamaz; 2\'ye basan çocuk 3 yıldız alır', async ({ page }) => {
    await oyunuAc(page, 'sayilarla-boyama');
    const kutu = (n) => page.locator(`.sbn-cell[data-num="${n}"]`);
    const orta = (n) => kutu(n).evaluateAll((L) => L.map((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }));
    const secili = page.locator('.sbn-swatch.active');
    const [bir, iki] = [await orta(1), await orta(2)];
    await expect(secili).toHaveAttribute('data-num', '1');

    // Tek çizgi: önce 1'ler, parmak kalkmadan 2'lerin üstünden
    await page.mouse.move(...bir[0]);
    await page.mouse.down();
    for (const [x, y] of [...bir.slice(1), ...iki]) await page.mouse.move(x, y);
    await page.mouse.up();
    await expect(page.locator('.sbn-cell[data-num="1"][data-colored="false"]')).toHaveCount(0);
    await expect(page.locator('.sbn-cell[data-num="2"][data-colored="true"]'), 'çizgi numara bitince durdu').toHaveCount(0);
    await expect(secili).toHaveAttribute('data-num', '2');
    await expect(page.locator('.sbn-cell.sbn-hint')).toHaveCount(iki.length);
    await expect(page.locator('.sbn-swatch[data-num="2"]')).toBeInViewport({ ratio: 1 });

    await page.mouse.move(...iki[0]);
    await page.mouse.down();
    for (const [x, y] of iki.slice(1)) await page.mouse.move(x, y);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => Progress.getLevelStars('sayilarla-boyama', 1))).toBe(3);
    await expect.poll(() => page.evaluate(() => GameEngine.getCurrentLevel()), { message: 'sıradaki resim kendi gelir' }).toBe(2);
});
