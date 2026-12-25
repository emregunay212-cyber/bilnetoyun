/* Eğim: oyun bitince ad kutusuna gerçek klavyeyle yazılan ad eksiksiz çıkar. Kural: tests/egim-motor.mjs */
'use strict';

/* global GameEngine */
const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('egim');

test('egim: ad kutusunda A, D ve boşluk yazılır; kart Boşluk ile yeniden başlar', async ({ page }) => {
    await oyunuAc(page, 'egim');
    // Engeller yolun ortasına dizilir: hiç dokunulmayan top ilkinde durur, test uzun koşuya bağlı kalmaz
    await page.evaluate(() => { const r = Math.random; Math.random = () => 0.5; GameEngine.startGame(GameEngine.getCurrentGame(), 1); Math.random = r; });
    const kart = page.locator('.eg-modal');
    await expect(kart).toBeVisible({ timeout: 20000 });
    await page.locator('#eg-btn-save').click();
    const kutu = page.locator('#eg-name-input');
    await expect(kutu).toBeFocused();
    await page.keyboard.type('Ada Aydın Demir');
    await expect(kutu).toHaveValue('Ada Aydın Demir');
    await page.locator('#eg-btn-restart').focus();
    await page.keyboard.press('Space');
    await expect(kart).toHaveCount(0);
});
