/* ============================================
   Duman testi — her aktif oyun derin bağlantıyla (`/?oyun=<slug>`) açılır,
   3 sn çalışır; yakalanmamış JS hatası ya da (404 dışı) console.error → FAIL.
   + admin.html giriş formu, + oyunlar/index.html bağlantı sayısı.

   Kurulum tarayıcı UI'sı üzerinden değil, depolama tohumuyla yapılır (hızlı, deterministik;
   anahtarlar ve gerekçe: tests/helpers/guest-seed.js): misafir oturumu, tüm kilitler
   öğretmen-izniyle açık, resetToken koruması ve temizlikçi eşiği.

   Canlı veritabanına bağlanılmaz: gerçek Firebase SDK'sı her testte boş bir sahte sunucuya bağlanır ve yazıları
   database.rules.json'a göre denetlenir (tests/helpers/canli-kapali.js). Kuralın reddettiği yazı burada HATA sayılır.
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');
const tolerated = require('./helpers/tolerated-404');

// Oyun açıldıktan sonra hata toplamak için gözlem penceresi. Senkronizasyon beklemesi
// DEĞİL (görünürlük ayrıca koşulla beklenir); init/ilk kare hatalarını yakalamak için.
const SOAK_MS = 3000;
const MIN_LANDING_LINKS = 50;

// 404'ü tolere ETMEDİĞİMİZ kaynak türleri: sayfa/betik/stil/veri eksikse oyun bozuktur.
const CRITICAL_RESOURCE_TYPES = new Set(['document', 'script', 'stylesheet', 'xhr', 'fetch']);

const { solo, online, skipped } = getActiveSlugs();
const allLockKeys = [...solo, ...online.map((id) => 'mp:' + id)];

// Derin bağlantı: aynı slug hem solo hem online ise (kod-macerasi, satranc) js/app.js
// tryDeepLink SOLO'yu açar → online sürüm yalnız hub kartından açılabilir.
const deepLinkTargets = [
    ...solo.map((slug) => ({ slug, kind: 'solo' })),
    ...online.filter((slug) => !solo.includes(slug)).map((slug) => ({ slug, kind: 'online' })),
];
const hubOnlyOnline = online.filter((slug) => solo.includes(slug));

// ── Fixture'lar: misafir oturumu tohumu + hata toplayıcı ──
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, allLockKeys);
        await use(context);
    },

    errors: async ({ page }, use, testInfo) => {
        const pageErrors = [];
        const consoleErrors = [];
        const critical404 = [];

        page.on('pageerror', (err) => pageErrors.push(err.stack || String(err)));
        page.on('console', (msg) => {
            const text = msg.text();
            if (msg.type() === 'warning' && /permission_denied/i.test(text)) { consoleErrors.push('veritabanı kuralı reddetti: ' + text); return; }
            if (msg.type() !== 'error') return;
            const url = (msg.location() && msg.location().url) || '';
            // A4 hata yakalayıcısı (js/errors.js) görsel yükleme hatalarını da console.error basar → tolere edilen 404 gibi ele al
            const hubImg = text.match(/^\[Hub\] Kaynak yüklenemedi: (?:IMG|IMAGE|img) (\S+)/);
            if (hubImg) { tolerated.record({ url: hubImg[1], test: testInfo.title }); return; }
            if (/^Failed to load resource/.test(text) && /status of 404\b/.test(text)) {
                tolerated.record({ url, test: testInfo.title });   // kritik olanı 'response' dinleyicisi ayrıca düşürür
                return;
            }
            consoleErrors.push(url ? `${text}  @ ${url}` : text);
        });
        page.on('response', (res) => {
            if (res.status() !== 404) return;
            const type = res.request().resourceType();
            if (CRITICAL_RESOURCE_TYPES.has(type)) critical404.push(`${type} 404 → ${res.url()}`);
        });

        await use({
            assertClean() {
                expect.soft(pageErrors, 'yakalanmamış JS hatası (pageerror)').toEqual([]);
                expect.soft(consoleErrors, 'console.error (404 dışı)').toEqual([]);
                expect.soft(critical404, 'kritik kaynak 404 (document/script/stylesheet/xhr/fetch)').toEqual([]);
            },
        });
    },
});

// 3B oyunlar CI'da yazılımla çizilir (Obur Delik 25 sn sürüyordu, sınır 30'du)
test.describe.configure({ timeout: 90000 });

async function expectGameViewOpen(page, slug, kind) {
    await expect(page.locator('#login-screen'), 'giriş kartı kapalı olmalı (misafir tohumu)').toBeHidden();
    await expect(page.locator('#game-container'), `oyun görünümü açılmalı: ${slug} (kilit/admin "lock"?)`).toBeVisible();
    await expect(page.locator('#hub'), 'hub gizlenmeli').toBeHidden();
    await expect(page.locator('#game-area > *').first(), 'oyun #game-area içine bir şey çizmeli').toBeAttached();
    await expect(page.locator('#game-area .game-loading'), 'tembel yükleme tamamlanmalı (yükleniyor kutusu kalkmalı)').toHaveCount(0, { timeout: 40000 });
    if (kind === 'solo') {
        // js/app.js startGame → body[data-active-game]; js/engine.js → #game-title = TR.games[id]
        await expect(page.locator('body')).toHaveAttribute('data-active-game', slug);
        await expect(page.locator('#game-title')).not.toBeEmpty();
    }
}

test.describe('Oyunlar derin bağlantıyla açılır (/?oyun=<slug>)', () => {
    for (const { slug, kind } of deepLinkTargets) {
        test(`${slug} (${kind})`, async ({ page, errors }) => {
            await page.goto(`/?oyun=${slug}`);
            await expectGameViewOpen(page, slug, kind);
            await page.waitForTimeout(SOAK_MS);   // gözlem penceresi (bkz. SOAK_MS)
            errors.assertClean();
        });
    }
});

test.describe('Online sürümü yalnız hub kartından açılan oyunlar', () => {
    for (const slug of hubOnlyOnline) {
        // B2b: online oyunlar ayrı bölüm değil, yaş raflarına dağılır → "Online" kategori çipi yalnız online kartları
        // bırakır; aynı oyun birden çok rafta görünebilir (data-online + ilk raf kartı). Solo kart da data-game taşır,
        // ayrım [data-online] ile.
        test(`${slug} (online, hub → Online çipi → kart)`, async ({ page, errors }) => {
            await page.goto('/');
            await expect(page.locator('#hub')).toBeVisible();
            await page.locator('#hub-nav-scroll .hub-nav-chip[data-cat="online"]').click();
            const card = page.locator(`#hub-grid .game-card[data-game="${slug}"][data-online]`).first();
            await expect(card, 'online kart kilitsiz olmalı (öğretmen izni tohumlandı)').not.toHaveClass(/\b(locked|coming-soon)\b/);
            // click kaydırır ve kopan düğümde yeniden çözer (canlı adminConfig gelince hub yeniden çizilir);
            // scrollIntoViewIfNeeded tek atımlıktır, kopan düğümde patlar
            await card.click();
            await expectGameViewOpen(page, slug, 'online');
            // Son Kart odasını kendi çerçevesinde yönetir (js/app.js SELF_LOBBY_GAMES): ortak lobi yoktur
            await expect(page.locator(slug === 'son-kart' ? '#game-area iframe' : '#game-area .lobby-main'), 'Lobby ana menüsü çizilmeli').toBeVisible();
            await page.waitForTimeout(SOAK_MS);
            errors.assertClean();
        });
    }
});

// Jigsaw Bulmaca'nın boyları oyun alanına göre ölçülür (js/games/jigsaw.js olc): eskiden hücre 70 px'te sabitti →
// büyük ekranda oyun ortada küçücük kalıyor, 320 px telefonda 3×3 ve 4×4 sığmayıp kayıyordu (kullanıcı isteği, 8 Ara 2026).
test('jigsaw: tahta ekrana göre büyür, en küçük telefonda kaymadan sığar', async ({ page, errors }) => {
    const olc = (seviye) => page.evaluate(async (sv) => {
        /* global GameEngine, Jigsaw */
        GameEngine.startGame(Jigsaw, sv);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const alan = document.getElementById('game-area');
        const kutu = (s) => document.querySelector(s).getBoundingClientRect();
        return {
            tahta: Math.round(kutu('.jig-board').width), parca: Math.round(kutu('.jig-piece').width),
            ornek: Math.round(kutu('.jig-ref-cell').width), yan: document.querySelector('.jig-game').classList.contains('jig-yan'),
            oyunAlt: Math.round(kutu('.jig-game').bottom), alanAlt: Math.round(alan.getBoundingClientRect().bottom),
            kayar: alan.scrollHeight > alan.clientHeight + 1, yanaTasar: document.documentElement.scrollWidth > innerWidth,
        };
    }, seviye);

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/?oyun=jigsaw');
    await expectGameViewOpen(page, 'jigsaw', 'solo');
    for (const seviye of [1, 2, 3]) {
        const o = await olc(seviye);
        expect(o.yan, `bilgisayar, seviye ${seviye}: tahta solda, örnek + parçalar yan sütunda`).toBe(true);
        expect(o.tahta, `bilgisayar, seviye ${seviye}: tahta ekranı doldurmalı (eskiden 156-296 px)`).toBeGreaterThanOrEqual(560);
        expect(o.parca, `bilgisayar, seviye ${seviye}: parça boyu`).toBeGreaterThanOrEqual(60);
        expect(o.kayar || o.yanaTasar, `bilgisayar, seviye ${seviye}: kaymadan sığmalı`).toBe(false);
    }

    for (const [en, boy] of [[320, 568], [780, 390]]) {      // en küçük telefon: dik ve yatay
        await page.setViewportSize({ width: en, height: boy });
        for (const seviye of [1, 2, 3]) {
            const o = await olc(seviye);
            expect(o.kayar || o.yanaTasar, `${en}×${boy}, seviye ${seviye}: kaymadan sığmalı`).toBe(false);
            expect(o.oyunAlt, `${en}×${boy}, seviye ${seviye}: oyun alanın içinde bitmeli`).toBeLessThanOrEqual(o.alanAlt);
            expect(o.parca, `${en}×${boy}, seviye ${seviye}: parça parmakla basılacak boyda`).toBeGreaterThanOrEqual(44);
            expect(o.ornek, `${en}×${boy}, seviye ${seviye}: örnek resim okunur boyda`).toBeGreaterThanOrEqual(18);
        }
    }
    errors.assertClean();
});

test('admin.html: giriş formu görünür, JS hatası yok', async ({ page, errors }) => {
    await page.goto('/admin.html');
    await expect(page.locator('#login-form')).toBeVisible();
    await expect(page.locator('#panel-view')).toBeHidden();
    await page.waitForTimeout(SOAK_MS);   // auth durumu asenkron çözülür; geç hataları da yakala
    errors.assertClean();
});

test(`oyunlar/index.html: en az ${MIN_LANDING_LINKS} oyun sayfası bağlantısı`, async ({ page, errors }) => {
    await page.goto('/oyunlar/');
    const hrefs = await page.locator('a[href^="/oyunlar/"]').evaluateAll((els) => els.map((a) => a.getAttribute('href')));
    const gamePages = new Set(hrefs.filter((h) => /^\/oyunlar\/[a-z0-9-]+\/$/.test(h)));
    expect(gamePages.size, 'benzersiz /oyunlar/<slug>/ bağlantısı').toBeGreaterThanOrEqual(MIN_LANDING_LINKS);
    errors.assertClean();
});

test('katalog: comingSoon ile atlanan slug listesi raporlanır', async () => {
    // Bilgi amaçlı: kapsam dışı bırakılanları koşu çıktısında görünür kıl (sessiz atlama olmasın).
    test.info().annotations.push({ type: 'skipped-slugs', description: skipped.join(', ') || '(yok)' });
    console.log(`Duman testi kapsamı: ${deepLinkTargets.length} derin bağlantı + ${hubOnlyOnline.length} hub kartı; atlanan (comingSoon): ${skipped.join(', ') || '(yok)'}`);
    expect(deepLinkTargets.length + hubOnlyOnline.length).toBe(solo.length + online.length);
});
