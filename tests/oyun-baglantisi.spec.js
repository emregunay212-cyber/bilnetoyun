// @ts-check
/* global Auth, App */
/* ============================================
   Oyunun kendi bağlantısı: öğretmen kopyalar, öğrenci tıklar, giriş ekranı çıkmadan o oyun açılır.
   --------------------------------------------
   1. HER açık oyun (çevrim içi sürümler dahil) hiç gelmemiş bir öğrencinin tarayıcısında açılır.
   2. Giriş ekranının koruduğu şeyler durur: önceki çocuğun kaydı silinir, açık Google hesabı açık kalır, çıkış yapan yine sorulur.
   3. Yıldız eşiği bağlantıyla geleni atmaz, yöneticinin kilidi atar.
   4. Adres çubuğu açık oyunu gösterir; "Bağlantıyı kopyala" yalnız öğretmen görünümündedir.
   Canlı veritabanına gidilmez (helpers/canli-kapali.js ya da sahte Firebase).
   ============================================ */
const { test, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const DATA = require('../data/games.json');

const { solo, online } = getActiveSlugs();
const cift = online.filter((s) => solo.includes(s));
const BAGLANTILAR = [
    ...solo.map((slug) => ({ slug, arama: `?oyun=${slug}`, tur: 'tek' })),
    ...online.map((slug) => ({ slug, arama: `?oyun=${slug}` + (cift.includes(slug) ? '&mod=online' : ''), tur: 'online' })),
];
test.describe.configure({ timeout: 90000 });

/** Giriş ekranı bir an bile göründü mü? */
const izle = () => {
    document.addEventListener('DOMContentLoaded', () => {
        const g = document.getElementById('login-screen');
        const bak = () => { if (g && !g.classList.contains('hidden')) /** @type {any} */ (window).__girisGoruldu = true; };
        if (g) new MutationObserver(bak).observe(g, { attributes: true });
        bak();
    });
};
const girisGoruldu = (page) => page.evaluate(() => !!(/** @type {any} */ (window).__girisGoruldu));
const arama = (page) => new URL(page.url()).search;
async function oyunda(page) {
    await expect(page.locator('#game-container')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#hub')).toBeHidden();
    await expect(page.locator('#game-area > *').first()).toBeAttached();
    await expect(page.locator('#game-area .game-loading')).toHaveCount(0, { timeout: 40000 });
}

/** Sahte Firebase: oturum test_uid'de; yönetici ayarı `gec` ms sonra iner */
function sahteFirebase({ ayar, gec }) {
    if (window !== window.top) return;
    const dinleyen = [];
    const kim = () => { const u = localStorage.getItem('test_uid'); return u ? { uid: u, isAnonymous: false, displayName: u, email: '' } : null; };
    const ref = (p) => ({
        on(o, f) { if (p === 'adminConfig') setTimeout(() => f({ val: () => ayar }), gec); }, off() {},
        orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; },
        async once() { return { val: () => (/gameSaves$/.test(p) ? JSON.parse(localStorage.getItem('test_kayit') || 'null') : null), forEach() {} }; },
        async set() {}, async update() {}, async remove() {}, onDisconnect: () => ({ remove() {}, set() {} }),
    });
    const o = {
        onAuthStateChanged(f) { dinleyen.push(f); setTimeout(() => f(kim()), 0); },
        async signOut() { localStorage.removeItem('test_uid'); dinleyen.forEach((f) => f(null)); }, async signInWithPopup() {},
    };
    const auth = Object.assign(() => o, { GoogleAuthProvider: function () {} });
    Object.assign(window, { firebase: { initializeApp() {}, database: Object.assign(() => ({ ref }), { ServerValue: { TIMESTAMP: 0 } }), auth } });
    localStorage.setItem('bo_janitor_last', String(Date.now()));
}
async function sahte(context, ayar = {}, gec = 0) {
    await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
    await context.addInitScript(sahteFirebase, { ayar, gec });
    await context.addInitScript(izle);
}
/** Sayfa açılmadan önce cihazda duran kayıt */
async function cihaz(page, kayit) {
    await page.goto('/robots.txt');
    await page.evaluate((k) => { for (const a in k) localStorage.setItem(a, k[a]); }, kayit);
}

test.describe('1) Her oyunun bağlantısı ilk kez gelen öğrencide giriş sormadan açılır', () => {
    for (const { slug, arama: a, tur } of BAGLANTILAR) {
        test(`${slug} (${tur})`, async ({ page, context }) => {
            const hatalar = [];
            page.on('pageerror', (e) => hatalar.push(String(e)));
            await context.addInitScript(izle);
            await page.goto('/' + a);
            await oyunda(page);
            expect(await girisGoruldu(page), 'giriş ekranı hiç çıkmaz').toBe(false);
            expect(await page.evaluate(() => Auth.getMode())).toBe('guest');
            expect(arama(page), 'adres oyunun bağlantısı olarak kalır').toBe(a);
            const cerceveli = await page.evaluate(() => document.body.dataset.activeGame || null);
            expect(cerceveli).toBe(tur === 'tek' ? slug : null);
            expect(hatalar).toEqual([]);
        });
    }
});

test.describe('2) Giriş ekranının koruduğu durur', () => {
    test('oyun bağlantısı olmayan, bilinmeyen, kapalı ya da başka yaşın oyununu gösteren adres giriş ekranını açar', async ({ page, context }) => {
        await sahte(context);
        const kapali = DATA.games.find((g) => !g.active && g.module).slug;
        const buyuk = DATA.games.find((g) => g.active && g.module && g.age[0] > 7).slug;
        for (const adres of ['/', '/?oyun=boyle-oyun-yok', `/?oyun=${kapali}`, `/anaokulu/?oyun=${buyuk}`]) {
            await page.goto(adres);
            await expect(page.locator('#login-screen'), adres).toBeVisible();
            expect(await page.evaluate(() => Auth.getMode()), adres).toBeNull();
        }
    });

    test('ortak bilgisayar: önceki çocuğun yıldızı, jetonu, bölümü, adı, resmi bağlantıyla gelene geçmez', async ({ page, context }) => {
        await sahte(context);
        await cihaz(page, {
            bo_kayit_sahip: 'ayse', bilnet_meta: JSON.stringify({ coins: 200, badges: ['ilk-adim'] }), labirent_stats: '{"y":[3]}', mp_name: 'Ayşe',
            tuval_cizimler: '[{"id":"a"}]', tuval_sahip: 'ayse',
            oyun_bahcesi_progress: JSON.stringify({ version: 1, games: { matematik: { levels: { 1: { stars: 3 } } } }, totalStars: 3, settings: {} }),
        });
        await page.goto('/?oyun=matematik');
        await oyunda(page);
        const k = await page.evaluate(() => ({ sahip: localStorage.getItem('bo_kayit_sahip'), bolum: localStorage.getItem('labirent_stats'), ad: localStorage.getItem('mp_name'), resim: localStorage.getItem('tuval_cizimler'), jeton: (JSON.parse(localStorage.getItem('bilnet_meta') || '{}').coins || 0), yildiz: document.getElementById('total-stars').textContent }));
        expect(k).toMatchObject({ sahip: 'misafir', bolum: null, ad: null, resim: null, yildiz: '0' });
        expect(k.jeton, 'yalnız bugünkü giriş jetonu').toBeLessThan(20);
    });

    test('yenileme yeni giriş değildir: misafirin kaydı durur, aynı oyun açılır', async ({ page, context }) => {
        await sahte(context);
        await page.goto('/?oyun=matematik'); await oyunda(page);
        await page.evaluate(() => localStorage.setItem('labirent_stats', '{"y":[2]}'));
        await page.reload(); await oyunda(page);
        expect(await page.evaluate(() => localStorage.getItem('labirent_stats'))).toBe('{"y":[2]}');
        expect(arama(page)).toBe('?oyun=matematik');
    });

    test('Google hesabı açıksa açık kalır: oyun onun adına, kaydıyla açılır', async ({ page, context }) => {
        await sahte(context);
        await cihaz(page, { test_uid: 'ayse', bo_kayit_sahip: 'ayse', test_kayit: JSON.stringify({ labirent_stats: '{"y":[3]}' }) });
        await page.goto('/?oyun=matematik');
        await oyunda(page);
        expect(await page.evaluate(() => [Auth.getMode(), Auth.getUser().uid, localStorage.getItem('labirent_stats')])).toEqual(['google', 'ayse', '{"y":[3]}']);
        expect(await girisGoruldu(page)).toBe(false);
    });

    test('çıkış yapan ya da oturumu düşen çocuk misafire çevrilmez: giriş ekranı gelir', async ({ page, context }) => {
        await sahte(context);
        await cihaz(page, { test_uid: 'ayse', bo_kayit_sahip: 'ayse' });
        await page.goto('/?oyun=matematik');
        await oyunda(page);
        await page.evaluate(() => Auth.signOut());
        await expect(page.locator('#login-screen')).toBeVisible();
        expect(await page.evaluate(() => Auth.getMode())).toBeNull();
        await expect(page.locator('#game-container')).toBeHidden();
    });

    test('Firebase engelli okul ağında da bağlantı tek kişilik oyunu açar', async ({ page, context }) => {
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await page.goto('/?oyun=harf-tanima');
        await oyunda(page);
    });
});

test.describe('3) Yönetici ayarı oyun açıldıktan sonra inerse', () => {
    test('yıldız isteyen oyun bağlantıyla gelen sıfır yıldızlı öğrenciyi atmaz', async ({ page, context }) => {
        await sahte(context, {}, 1500);
        for (const a of ['?oyun=tetris', '?oyun=satranc&mod=online']) {
            await page.goto('/' + a);
            await oyunda(page);
            await page.waitForTimeout(8000);          // ayar 1,5 sn + çıkış uyarısı 5 sn
            await expect(page.locator('#game-container'), a).toBeVisible();
            expect(arama(page)).toBe(a);
        }
    });
    test('yöneticinin kapattığı oyun bağlantıyla açılsa da kapanır', async ({ page, context }) => {
        await sahte(context, { locks: { matematik: 'lock' } }, 1500);
        await page.goto('/?oyun=matematik');
        await oyunda(page);
        await expect(page.locator('#hub')).toBeVisible({ timeout: 15000 });
        expect(arama(page)).toBe('');
    });
});

test.describe('4) Adres çubuğu ve kopyalama düğmesi', () => {
    test.beforeEach(async ({ context }) => { await sahte(context, { locks: { jigsaw: 'lock' } }); });
    const misafir = async (page, yol = '/') => { await page.goto(yol); await page.locator('#login-guest').click(); await expect(page.locator('#hub-grid .game-card').first()).toBeVisible(); };
    const ogretmen = (page) => page.getByRole('switch', { name: 'Öğretmen görünümü' }).click();
    const kart = (page, slug, on = false) => page.locator(`#hub-grid .game-card[data-game="${slug}"]${on ? '[data-online]' : ':not([data-online])'}`).first();

    test('karttan açılan oyun adreste görünür, ana ekrana dönünce silinir; geçmişe kayıt eklenmez', async ({ page }) => {
        await misafir(page);
        const once = await page.evaluate(() => history.length);
        await kart(page, 'matematik').click(); await oyunda(page);
        expect(arama(page)).toBe('?oyun=matematik');
        await page.locator('#game-home').click(); await expect(page.locator('#hub')).toBeVisible();
        expect(arama(page)).toBe('');
        await page.evaluate(() => App.cevrimIciAc('ates-buz')); await oyunda(page);
        expect(arama(page)).toBe('?oyun=ates-buz');
        expect(await page.evaluate(() => history.length)).toBe(once);
    });

    test('çocuk görünümünde düğme yok; öğretmen görünümünde her oyunda var, basınca oyun açılmaz, doğru adres kopyalanır', async ({ page, context, browser, baseURL }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await misafir(page);
        await expect(page.locator('.card-baglanti')).toHaveCount(0);
        await ogretmen(page);
        const eksik = await page.evaluate(() => [...document.querySelectorAll('#hub-grid .game-card:not(.coming-soon)')].filter((k) => !k.querySelector('.card-baglanti')).map((k) => k.getAttribute('data-game')));
        expect([...new Set(eksik)], 'yalnız yöneticinin kapattığı oyunda düğme yok').toEqual(['jigsaw']);
        const pano = () => page.evaluate(() => navigator.clipboard.readText());

        const d = kart(page, 'matematik').locator('.card-baglanti');
        await d.click();
        await expect(d).toHaveText('Kopyalandı');
        await expect(page.locator('#app-toast')).toHaveText('Matematik bağlantısı kopyalandı.');
        expect(await pano()).toBe(`${baseURL}/?oyun=matematik`);
        await expect(page.locator('#hub')).toBeVisible();
        await expect(d).toHaveText('Bağlantıyı kopyala', { timeout: 4000 });

        const k = kart(page, 'patidoku').locator('.card-baglanti');
        await k.focus(); await page.keyboard.press('Enter');
        await expect(k).toHaveText('Kopyalandı');
        expect(await pano()).toBe(`${baseURL}/?oyun=patidoku`);
        await expect(page.locator('#hub'), 'klavyeyle de oyun açılmaz').toBeVisible();

        // Kart yıldızla kilitli (aria-disabled): Playwright düğmeyi de kapalı sayar, öğretmenin tıkı ise geçer
        await kart(page, 'satranc', true).locator('.card-baglanti').click({ force: true });
        await expect(page.locator('#app-toast')).toHaveText('Satranç (online) bağlantısı kopyalandı.');
        const adres = await pano();
        expect(adres).toBe(`${baseURL}/?oyun=satranc&mod=online`);
        const ogrenci = await browser.newContext(); await sahte(ogrenci);
        const o = await ogrenci.newPage(); await o.goto(adres); await oyunda(o);
        await expect(o.locator('#game-area .lobby-main')).toBeVisible();
        await ogrenci.close();
    });

    test('yaş sayfasında kopyalanan bağlantı o yaşın sayfasında kalır', async ({ page, context, baseURL }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await misafir(page, '/anaokulu/'); await ogretmen(page);
        await kart(page, 'harf-tanima').locator('.card-baglanti').click();
        await expect(page.locator('#app-toast')).toContainText('kopyalandı');
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}/anaokulu/?oyun=harf-tanima`);
    });

    for (const [en, boy] of [[320, 568], [390, 780], [820, 1180], [1366, 768]]) {
        test(`${en} px: düğme kartın içinde, parmakla basılacak boyda, yazısı kesilmez`, async ({ page }) => {
            await page.setViewportSize({ width: en, height: boy });
            await misafir(page); await ogretmen(page);
            const kotu = await page.evaluate(() => {
                const out = [];
                for (const k of document.querySelectorAll('#hub-grid .game-card')) {
                    const d = k.querySelector('.card-baglanti'); if (!d) continue;
                    const c = k.getBoundingClientRect(), b = d.getBoundingClientRect();
                    if (b.left < c.left || b.right > c.right || b.bottom > c.bottom - 4 || b.height < 44 || d.scrollWidth > d.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1) out.push(k.getAttribute('data-game'));
                }
                return out;
            });
            expect(kotu).toEqual([]);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(en);
        });
    }
});
