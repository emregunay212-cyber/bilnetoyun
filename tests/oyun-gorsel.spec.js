// OyunGorsel (js/oyun-gorsel.js): inemeyen resim her karede yeniden istenmez; dosya geri gelince kendiliğinden çizilir.
'use strict';
const { test, expect } = require('@playwright/test');

test('tek resim inemezse saniyede bir istekten az gider, dosya düzelince resim gelir', async ({ page }) => {
    let bozuk = true, istek = 0;
    await page.route(/oyun\/fizik-firlatma\/zip\.webp/, (r) => { istek++; return bozuk ? r.fulfill({ status: 404, body: '' }) : r.continue(); });
    await page.goto('/hakkinda/');                                       // oyunsuz bir sayfa: istekler yalnız bu testin
    for (const yol of ['/js/gorsel/fizik-firlatma.js', '/js/oyun-gorsel.js']) await page.addScriptTag({ url: yol });
    const ad = await page.evaluate(() => {
        const T = window.OYUN_GORSEL['fizik-firlatma'], kare = Object.keys(T.kare).find((k) => T.kare[k][0] === 'zip');
        const G = window.OyunGorsel.ac('fizik-firlatma', { once: [] }), c = document.createElement('canvas').getContext('2d');
        window.__kare = 0; window.__cizdi = false;
        (function dongu() { window.__kare++; window.__cizdi = G.ciz(c, kare, 0, 0, 1); requestAnimationFrame(dongu); })();
        return kare;
    });
    expect(ad).toBeTruthy();
    await page.waitForFunction(() => window.__kare > 60);
    await page.waitForTimeout(1500);
    expect(istek).toBe(1);
    bozuk = false;
    await expect.poll(() => page.evaluate(() => window.__cizdi), { timeout: 8000 }).toBe(true);
    expect(istek).toBe(2);
});
