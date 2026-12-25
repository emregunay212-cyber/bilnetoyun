/* Emoji Yapıcı: oyun 4 farklı yüzle biter ve "Tekrar Oyna"dan sonra yine biter; dolu koleksiyon korunur ve çocuğa söylenir.
   Kural ve yıldız: tests/emoji-yapici-motor.mjs */
'use strict';

const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('emoji-yapici');
const KAYIT = 'emojiyapici_save';
const kayit = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KAYIT);
const ekle = (page) => page.getByRole('button', { name: 'Koleksiyona Ekle' }).click();
async function yap(page, n) {
    for (const [i, ad] of ['Göz', 'Ağız', 'Aksesuar'].entries()) {
        await page.locator('.ey-tab', { hasText: ad }).click();
        await page.locator('.ey-option').nth((n + i) % 11).click();
    }
    await ekle(page);
}

test('emoji-yapici: aynı yüz sayılmaz; 4 farklı yüz bitirir, "Tekrar Oyna" sonrası yine bitirir', async ({ page }) => {
    await oyunuAc(page, 'emoji-yapici');
    const pencere = page.locator('#level-complete');
    for (let i = 0; i < 5; i++) await ekle(page);
    await expect(page.locator('.ey-coll-item')).toHaveCount(1);
    await expect(page.locator('#app-toast')).toContainText('koleksiyonunda var');

    // İlk turda bir yüz (beş kez basılan) sayıldı, üçü daha bitirir; ikinci turda kayıtta 4 yüz varken dördü yeniden yapılır
    for (const [tur, adet] of [[0, 3], [1, 4]]) {
        await expect(pencere).toBeHidden();
        for (let i = 0; i < adet; i++) await yap(page, tur * 4 + i);
        await expect(pencere).toBeVisible();
        if (!tur) await page.locator('#btn-replay').click();
    }
    expect(await kayit(page)).toHaveLength(8);
});

test.describe('telefon', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
    test('emoji-yapici: 24 yüz doluyken 25. yüz hiçbirini silmez, uyarı ekrana sığar', async ({ page }) => {
        const dolu = Array.from({ length: 24 }, (_, i) => ({ shape: i % 6, color: i % 16, brow: i % 7, eyes: 0, mouth: 0, accessory: 0 }));
        await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KAYIT, JSON.stringify(dolu)]);
        await oyunuAc(page, 'emoji-yapici');
        await yap(page, 3);
        const toast = page.locator('#app-toast');
        await expect(toast).toHaveText('Koleksiyonun doldu: 24 yüz. Yenisi için birini sil!');
        expect(await kayit(page)).toEqual(dolu);
        expect((await toast.boundingBox()).height, 'uyarı düğmeleri örtmez').toBeLessThanOrEqual(90);
        for (const l of [toast, page.locator('.game-instruction')]) {
            const [k, tasan] = await l.evaluate((e) => { const b = e.getBoundingClientRect(); return [[b.left, b.right], e.scrollWidth - e.clientWidth]; });
            expect(k[0]).toBeGreaterThanOrEqual(0);
            expect(k[1]).toBeLessThanOrEqual(320);
            expect(tasan).toBeLessThanOrEqual(0);
        }
    });
});
