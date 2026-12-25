/* Emoji Yapıcı: oyun 4 farklı yüzle biter ve "Tekrar Oyna"dan sonra yine biter; dolu koleksiyon korunur ve çocuğa söylenir.
   Kaç yüz yapıldığı yönergede yazar; bildirim "Koleksiyona Ekle"yi örtmez. Kural ve yıldız: tests/emoji-yapici-motor.mjs */
'use strict';

const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('emoji-yapici');
const KAYIT = 'emojiyapici_save';
const kayit = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KAYIT);
const ekleDugmesi = (page) => page.getByRole('button', { name: 'Koleksiyona Ekle' });
const ekle = (page) => ekleDugmesi(page).click();
const bildirim = (page) => page.locator('#app-toast');
/** Aynı yüzü, uyarı çıkana dek yeniden ekler: eklemeden hemen sonraki basış çift dokunuş sayılıp sessiz geçer */
const ayniYuz = (page) => expect(async () => {
    await ekle(page);
    await expect(bildirim(page)).toContainText('koleksiyonunda var', { timeout: 200 });
}).toPass();
async function yap(page, n) {
    for (const [i, ad] of ['Göz', 'Ağız', 'Aksesuar'].entries()) {
        await page.locator('.ey-tab', { hasText: ad }).click();
        await page.locator('.ey-option').nth((n + i) % 11).click();
    }
    await ekle(page);
}

test('emoji-yapici: aynı yüz sayılmaz; 4 farklı yüz bitirir, "Tekrar Oyna" sonrası yine bitirir', async ({ page }) => {
    await oyunuAc(page, 'emoji-yapici');
    const pencere = page.locator('#level-complete'), yonerge = page.locator('.game-instruction');
    await expect(yonerge).toContainText('(0/4)');
    await ekleDugmesi(page).dblclick();
    await expect(page.locator('.ey-coll-item')).toHaveCount(1);
    await expect(bildirim(page)).toContainText('Yüzün eklendi (1/4)');
    await ayniYuz(page);
    await expect(page.locator('.ey-coll-item')).toHaveCount(1);

    // İlk turda bir yüz (birkaç kez basılan) sayıldı, üçü daha bitirir; ikinci turda kayıtta 4 yüz varken dördü yeniden yapılır
    for (const [tur, adet] of [[0, 3], [1, 4]]) {
        await expect(pencere).toBeHidden();
        await expect(yonerge).toContainText(`(${4 - adet}/4)`);
        for (let i = 0; i < adet; i++) await yap(page, tur * 4 + i);
        await expect(pencere).toBeVisible();
        if (!tur) await page.locator('#btn-replay').click();
    }
    expect(await kayit(page)).toHaveLength(8);
});

test('emoji-yapici: bildirim hiçbir ekranda düğmeleri ve araç çubuğunu örtmez', async ({ page }) => {
    await oyunuAc(page, 'emoji-yapici');
    await yap(page, 3);
    await page.setViewportSize({ width: 1366, height: 625 });
    await page.locator('.game-instruction').evaluate((e) => { e.style.letterSpacing = '.02em'; });   // Linux ve Android yazıyı geniş çizer
    expect((await page.locator('.game-instruction').boundingBox()).height, 'yönerge tek satır: düğmeler aşağı itilmez').toBeLessThanOrEqual(50);
    for (const [width, height] of [[1366, 625], [844, 390], [390, 664], [320, 568]]) {
        await page.setViewportSize({ width, height });
        await ayniYuz(page);
        const b = await bildirim(page).boundingBox(), boy = `${width}x${height}`;
        expect(b.x, boy).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, boy).toBeLessThanOrEqual(width);
        for (const l of [page.locator('.game-toolbar'), ...await page.locator('.ey-btn').all()]) {
            const k = await l.boundingBox();
            expect(k.y + k.height <= b.y || k.y >= b.y + b.height, `${boy} ${await l.textContent()}`).toBe(true);
        }
    }
});

test('emoji-yapici: oyundan çıkınca "Yüzün eklendi" bildirimi ana sayfada kalmaz', async ({ page }) => {
    await oyunuAc(page, 'emoji-yapici');
    await yap(page, 3);
    await expect(bildirim(page)).toContainText('Yüzün eklendi');
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    expect(await bildirim(page).evaluate((e) => e.textContent.includes('Yüzün') && e.classList.contains('show'))).toBe(false);
});

test.describe('telefon', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
    test('emoji-yapici: 24 yüz doluyken 25. yüz hiçbirini silmez, uyarı ekrana sığar', async ({ page }) => {
        const dolu = Array.from({ length: 24 }, (_, i) => ({ shape: i % 6, color: i % 16, brow: i % 7, eyes: 0, mouth: 0, accessory: 0 }));
        await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KAYIT, JSON.stringify(dolu)]);
        await oyunuAc(page, 'emoji-yapici');
        await yap(page, 3);
        const toast = bildirim(page);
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
