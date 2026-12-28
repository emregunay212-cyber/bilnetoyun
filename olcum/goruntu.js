// GECICI: öğretmen görünümünün görüntüleri kayda (log) base64 yazılır
const { chromium } = require('@playwright/test');
(async () => {
    const t = await chromium.launch();
    for (const [en, boy] of [[390, 780], [820, 1100], [1366, 768]]) {
        const c = await t.newContext({ viewport: { width: en, height: boy }, locale: 'tr-TR', reducedMotion: 'reduce' });
        await c.route(/gstatic\.com|firebase|googleapis/, (r) => r.abort());
        const p = await c.newPage();
        await p.goto('http://127.0.0.1:8099/'); await p.locator('#hub-grid .game-card').first().waitFor();
        await p.getByRole('switch', { name: 'Öğretmen görünümü' }).click(); await p.waitForTimeout(1500);
        await p.locator('.raf--yeni').evaluate((e) => e.scrollIntoView()); await p.locator('.card-baglanti').nth(1).click(); await p.waitForTimeout(1200);
        const b = (await p.screenshot({ type: 'jpeg', quality: 55 })).toString('base64');
        for (let i = 0; i < b.length; i += 4000) console.log(`GOR ${en} ${b.slice(i, i + 4000)}`);
        await c.close();
    }
    await t.close();
})();
