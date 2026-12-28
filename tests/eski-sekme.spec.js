/* ============================================
   Eski sekme: yeni sürüm yayınlanırken açık kalmış sayfa (okul bilgisayarı) oyunu bozuk açmaz, kendini yeniler
   --------------------------------------------
   22 Ara 2026: gün boyu açık bir sekmede Zıpla Topla renkli kutularla açıldı. Sunucu `?h=`ye bakmadığı için eski sekme oyunun yeni
   dosyasını, ama kendi eski listesini kullanmış; listeye sonradan giren çizim tablosu hiç inmemişti.
   Denenen: js/loader.js → tazele() (surum.json), oyun dosyalarındaki koruma, tools/build.js'in yazdığı surum.json.
   Çalıştırma: npm run test:eski-sekme
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const test = base.extend({
    page: async ({ page, context }, use) => {
        await seedGuest(context, ['zipla-topla', 'penalti', 'lego-world', 'buz-kulesi', 'tetris', 'space-waves']);
        await page.route(/gstatic\.com|firebasedatabase|firebaseio|googleapis/, (r) => r.abort());
        page.acilis = 0;
        page.on('domcontentloaded', () => { page.acilis += 1; });
        await use(page);
    },
});

/** Sayfa hash'siz (yerel) kökten de gelse yayındaki gibi `?h=` taşısın */
const damgala = (page, h) => page.route((u) => u.pathname === '/', async (r) => {
    const y = await r.fetch();
    await r.fulfill({ response: y, body: (await y.text()).replace(/js\/catalog\.js(\?h=[0-9a-f]+)?"/, `js/catalog.js?h=${h}"`) });
});
const surum = (page, h) => page.route('**/surum.json', (r) => r.fulfill({ json: { surum: h } }));
const kart = (page, slug) => page.evaluate((s) => document.querySelector(`[data-game="${s}"]`).click(), slug);
const hub = async (page) => { await page.goto('/'); await page.waitForFunction(() => document.querySelector('[data-game="tetris"]') && window.AssetLoader); };
const oyunda = (page) => expect(page.locator('#game-area canvas').first()).toBeVisible();

test('yeni sürüm çıktıysa: karta basınca sayfa bir kez yenilenir, aynı oyun açılır', async ({ page }) => {
    await damgala(page, 'aaaaaaaaaa');
    await surum(page, 'bbbbbbbbbb');   // yenilenince de farklı kalır: döngüye girmemeli
    await hub(page);
    await kart(page, 'zipla-topla');
    await page.waitForURL(/\?oyun=zipla-topla$/);
    await oyunda(page);
    expect(page.acilis).toBe(2);
    expect(await page.evaluate(() => Object.keys(window.ZIPLA_TOPLA_GORSEL.kare).length)).toBeGreaterThan(20);
});

test('sürüm aynıysa ya da sürüm dosyası yoksa / gelmezse oyun yenilemeden açılır', async ({ page }) => {
    await damgala(page, 'aaaaaaaaaa');
    for (const cevap of [(r) => r.fulfill({ json: { surum: 'aaaaaaaaaa' } }), (r) => r.fulfill({ status: 404, body: '' }), (r) => r.fulfill({ body: '<html>' }), (r) => r.abort(), () => { /* hiç cevap verme */ }]) {
        await page.unroute('**/surum.json');
        await page.route('**/surum.json', cevap);
        await hub(page);
        const once = page.acilis;
        await kart(page, 'zipla-topla');
        await oyunda(page);
        expect(page.acilis).toBe(once);
        expect(new URL(page.url()).search, 'adres çubuğu açık oyunu gösterir').toBe('?oyun=zipla-topla');
    }
});

for (const [slug, eksik] of [['space-waves', /"js\/(?:oyun-gorsel|gorsel\/ortak|gorsel\/space-waves|games\/space-waves-(?:questions|motor|cizim))\.js[^"]*",/g], ['zipla-topla', /"js\/games\/zipla-topla-gorsel\.js[^"]*",/g], ['penalti', /"js\/(?:oyun-gorsel|gorsel\/ortak|gorsel\/penalti|games\/penalti-sahne)\.js[^"]*",/g], ['lego-world', /"js\/(?:oyun-gorsel|gorsel\/ortak|gorsel\/lego-world|games\/lego-world-sahne)\.js[^"]*",/g], ['buz-kulesi', /"js\/(?:oyun-gorsel|gorsel\/ortak|gorsel\/buz-kulesi|games\/buz-kulesi-sahne)\.js[^"]*",/g]]) {
    test(`${slug}: bu düzeltmeden önce açılmış sekme (listesinde çizim tablosu yok) da yenilenip düzgün açılır`, async ({ page }) => {
        let eski = true;
        await page.route('**/js/catalog.js*', async (r) => {
            const y = await r.fetch(), t = await y.text();
            if (eski) expect(t).toMatch(eksik);
            await r.fulfill({ response: y, body: eski ? t.replace(eksik, '') : t });
        });
        await page.addInitScript(() => { window.fetch = ((f) => (u, a) => (String(u).includes('surum.json') ? Promise.reject(new Error('eski sekmede denetim yok')) : f(u, a)))(window.fetch); });
        await hub(page);
        eski = false;
        await kart(page, slug);
        await page.waitForURL(new RegExp(`\\?oyun=${slug}$`));
        await oyunda(page);
        expect(page.acilis).toBe(2);
    });
}
