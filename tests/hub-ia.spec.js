/* ============================================
   Hub bilgi mimarisi testleri (Faz 2 / B2b) — yaş rafı, kategori/ders çipleri, "Devam et", öğretmen
   anahtarı, arama, klavye, kart durumları, statik /oyunlar/ süzgeci; yaş sayfaları (/anaokulu/ …: hub o rafa
   kilitli), öğretmen şifre kapısı + öğretmen ayarları (bağlantı kopyalama), yönetim panelinde şifre kartı.
   --------------------------------------------
   Kurulum tests/dialog.spec.js ile aynı (depolama tohumu, tests/helpers/guest-seed.js): misafir, tüm kilitler
   öğretmen-izniyle açık, `tetris` (stars:10) bilerek dışarıda → yıldız eşiğiyle kilitli.
   Firebase: gstatic CDN engellenir (canlı RTDB'ye dokunulmaz). İki kip:
     - "stub": addInitScript ile sahte `firebase` (database().ref('adminConfig').on → verilen adminConfig,
       auth().onAuthStateChanged → null): FIREBASE_OK=true → online kartlar açık, admin "lock" override'ı test edilir.
     - "yok": firebase tanımsız → çevrimdışı bant + online kartlar "Çevrimdışı".
   Çalıştırma: npm run test:hub-ia (PORT=8765 ile başka port).
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'games.json'), 'utf8'));
const LOCKED_SLUG = 'tetris';                 // yıldız eşiği (stars:10) → kilitli
const ADMIN_LOCKED_SLUG = 'jigsaw';           // adminConfig.locks 'lock' → "şimdilik kapalı"
const SOON_SLUG = 'kelime-madeni-3d';         // active:false → "Yakında"
const ONLINE_SLUG = 'kelimelik';              // yalnız online (age 7-10 → 1-2, 3-4, 5-6 rafları)
const KEYBOARD_OPEN_COUNT = 5;

const { solo, online } = getActiveSlugs();
const allLockKeys = [...solo, ...online.map((id) => 'mp:' + id)].filter((k) => k !== LOCKED_SLUG);

// ── Beklentiler doğrudan data/games.json'dan (js/hub-ia.js ile aynı kural; test bağımsız hesaplar) ──
function shelvesOf(age) { return DATA.shelves.filter((s) => age[0] <= s.ages[1] && age[1] >= s.ages[0]).map((s) => s.id); }
// "Yeni Oyunlar": aktif + added olanlar, en yeniden eskiye (eşit tarihte hub sırası), ilk 5 — tools/build-catalog.js newestOf
// ve seo/games_data.py newest_of ile AYNI kural (üçü birlikte değişir)
const NEW_LIMIT = 5;
function newestOf() {
    return DATA.games.map((g, i) => ({ g, i })).filter(({ g }) => g.active && g.added)
        .sort((a, b) => (a.g.added < b.g.added ? 1 : a.g.added > b.g.added ? -1 : a.i - b.i))
        .slice(0, NEW_LIMIT).map(({ g }) => g.slug);
}
function cardsOf(shelfId) {
    const out = [];
    for (const g of DATA.games) {
        if (!shelvesOf(g.age).includes(shelfId)) continue;
        if (g.module) out.push(g.slug);                 // yakında (active:false) kartı da rafta görünür
        if (g.online && g.active) out.push('mp:' + g.slug);
    }
    return out;
}
function fold(s) {
    return String(s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
}
const words = (s) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
// Tür etiketi ("Fen / Fizik") → kart renk anahtarları (["fen", "fizik"]) — js/app.js katAnahtarlari ile aynı kural
const turAnahtarlari = (cat) => String(cat).split('/').map((t) => words(t).join('-')).filter(Boolean);
const SUBJECTS = { turkce: 'Türkçe', ingilizce: 'İngilizce', matematik: 'Matematik', fen: 'Fen', kodlama: 'Kodlama', strateji: 'Strateji', sanat: 'Sanat', spor: 'Spor', genel: 'Genel' };
function expectedSearch(q) {
    const tokens = words(q);
    const hits = [];
    for (const g of DATA.games) {
        const variants = [];
        if (g.module) variants.push({ slug: g.slug, section: DATA.sections.find((s) => s.id === g.section).title, online: false });
        if (g.online && g.active) variants.push({ slug: g.slug, section: 'Online Çok Oyunculu', online: true });
        for (const v of variants) {
            const hay = words([g.name, g.teaches, SUBJECTS[g.subject] || g.subject, v.section, v.online ? 'online çok oyunculu' : ''].join(' '));
            if (tokens.every((t) => hay.some((w) => w.startsWith(t)))) hits.push(v.slug);
        }
    }
    return hits;
}

// Sahte Firebase (sayfa betiklerinden ÖNCE çalışır): adminConfig anlık görüntüsü + misafir oturumu
function firebaseStub(adminConfig) {
    return `(() => {
        const ADMIN = ${JSON.stringify(adminConfig)};
        const ref = (p) => ({
            on(ev, cb) { if (p === 'adminConfig') setTimeout(() => cb({ val: () => ADMIN }), 0); },
            off() {}, once() { return Promise.resolve({ val: () => null }); },
            set() { return Promise.resolve(); }, update() { return Promise.resolve(); },
            orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; },
        });
        const auth = () => ({ onAuthStateChanged(cb) { setTimeout(() => cb(null), 0); }, signOut() { return Promise.resolve(); } });
        auth.GoogleAuthProvider = function () {};
        window.firebase = { initializeApp() {}, database() { return { ref }; }, auth };
    })();`;
}

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, allLockKeys);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await use(context);
    },
    // Varsayılan kip: sahte Firebase (online açık, jigsaw admin-kilitli). Çevrimdışı testleri kendi kipini kurar.
    firebaseMode: ['stub', { option: true }],
    // adminConfig'e eklenecek alanlar (ör. { teacher: … } — öğretmen şifre kapısı testleri)
    adminExtra: [{}, { option: true }],
    page: async ({ context, firebaseMode, adminExtra }, use) => {
        if (firebaseMode === 'stub') await context.addInitScript(firebaseStub({ locks: { [ADMIN_LOCKED_SLUG]: 'lock' }, ...adminExtra }));
        const page = await context.newPage();
        await use(page);
    },
    errors: async ({ page }, use) => {
        const pageErrors = [];
        const consoleErrors = [];
        page.on('pageerror', (err) => pageErrors.push(err.stack || String(err)));
        page.on('console', (msg) => {
            if (msg.type() !== 'error') return;
            const text = msg.text();
            if (/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(text)) return;   // engellenen CDN / görsel 404
            consoleErrors.push(text);
        });
        await use({
            assertClean() {
                expect.soft(pageErrors, 'yakalanmamış JS hatası').toEqual([]);
                expect.soft(consoleErrors, 'console.error').toEqual([]);
            },
        });
    },
});

// ── Yardımcılar ──
async function openHub(page) {
    await page.goto('/');
    await expect(page.locator('#login-screen')).toBeHidden();
    await expect(page.locator('#hub')).toBeVisible();
    await expect(page.locator('#hub-grid .raf').first()).toBeVisible();
}
const shelfChip = (page, id) => page.locator(`#hub-shelf-nav [role="radio"][data-value="${id}"]`);
const catChip = (page, id) => page.locator(`#hub-nav-scroll [role="radio"][data-value="${id}"]`);
const activeGame = (page) => page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-game'));
async function backToHub(page) {
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
}
// Oyun görüntüsü halkada (css/hub.css): ad dairenin ve rozetin altından başlar, daire/rozet kart dışına taşmaz,
// rozet dairenin kenarında durur. Bozulan kartları döndürür (boş = sorun yok).
const kartGorselSorunlari = (page) => page.evaluate(() => {
    const out = [];
    for (const k of document.querySelectorAll('#hub-grid .game-card[data-gorsel]')) {
        const t = k.querySelector('.card-title').getBoundingClientRect();
        if (!t.width) continue;
        const c = k.getBoundingClientRect();
        const g = k.querySelector('.kart-gorsel').getBoundingClientRect();
        const i = k.querySelector('.card-icon').getBoundingClientRect();
        const id = k.dataset.game;
        if (!g.width) out.push(id + ': daire görünmüyor');
        if (t.top < g.bottom - 0.5 || t.top < i.bottom - 0.5) out.push(id + ': ad daireye/rozete biniyor');
        if (g.right > c.right + 0.5 || g.top < c.top - 0.5 || i.left < c.left - 0.5) out.push(id + ': kart dışına taşıyor');
        const d = Math.hypot(i.left + i.width / 2 - (g.left + g.width / 2), i.top + i.height / 2 - (g.top + g.height / 2));
        if (Math.abs(d - g.width / 2) > 6) out.push(id + ': rozet dairenin kenarında değil (' + d.toFixed(1) + ')');
    }
    return out;
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('1) Yaş rafı', () => {
    test('ilk ziyaret "Hepsi": dört raf alt alta, sayılar JSON ile aynı, online oyun raf içinde rozetli, ayrı online bölümü yok', async ({ page, errors }) => {
        await openHub(page);
        await expect(shelfChip(page, 'hepsi')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--raflar/);
        const shelves = page.locator('#hub-grid .raf[data-shelf]');
        await expect(shelves).toHaveCount(DATA.shelves.length);
        for (const s of DATA.shelves) {
            const raf = page.locator(`#hub-grid .raf[data-shelf="${s.id}"]`);
            const expected = cardsOf(s.id);
            await expect(raf.locator('.raf-sayi')).toHaveText(`${expected.length} oyun`);
            await expect(raf.locator('.raf-ray .game-card')).toHaveCount(expected.length);
            await expect(raf.locator('.raf-baslik')).toContainText(s.label);
        }
        // Çıkış kriteri: en küçük yaş rafı kısa (≤ ~15 kart; 20 = veri — 7 Ara 2026'da 4 parçadan başlayan Yapboz,
        // 9 Ara 2026'da ilk labirenti yalnız yürüyüş olan Labirent Dünyası eklendi)
        expect(cardsOf('anaokulu').length).toBeLessThanOrEqual(20);
        // Online kart: 1-2. Sınıf rafında, "2 Oyuncu" rozetiyle, kilitsiz
        const onlineCard = page.locator(`#hub-grid .raf[data-shelf="sinif-1-2"] .game-card[data-game="${ONLINE_SLUG}"][data-online]`);
        await expect(onlineCard).toHaveCount(1);
        await expect(onlineCard.locator('.mp-badge')).toHaveText('2 Oyuncu');
        await expect(onlineCard).not.toHaveClass(/\b(locked|offline|coming-soon)\b/);
        await expect(page.locator('#hub-grid h2', { hasText: 'Çok Oyunculu' })).toHaveCount(0);
        errors.assertClean();
    });

    test('"Anaokulu" çipi → tek raf ızgarası: kesir-2048 yok, renk-eslestirme var; seçim hatırlanır (bo_shelf)', async ({ page, errors }) => {
        await openHub(page);
        await shelfChip(page, 'anaokulu').click();
        await expect(shelfChip(page, 'anaokulu')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--izgara/);
        await expect(page.locator('#hub-grid .raf')).toHaveCount(1);
        await expect(page.locator('#hub-grid .game-card[data-game="kesir-2048"]')).toHaveCount(0);
        await expect(page.locator('#hub-grid .game-card[data-game="renk-eslestirme"]')).toHaveCount(1);
        await expect(page.locator('#hub-grid .raf-izgara .game-card')).toHaveCount(cardsOf('anaokulu').length);
        expect(await page.evaluate(() => localStorage.getItem('bo_shelf'))).toBe('anaokulu');
        await page.reload();
        await expect(page.locator('#hub')).toBeVisible();
        await expect(shelfChip(page, 'anaokulu')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-grid .game-card[data-game="kesir-2048"]')).toHaveCount(0);
        errors.assertClean();
    });

    test('kategori çipi ikincil eksen: "Online" → yalnız online kartlar; "Sayılar" → yalnız o bölüm; "Tümü" geri getirir', async ({ page, errors }) => {
        await openHub(page);
        await catChip(page, 'online').click();
        const cards = page.locator('#hub-grid .game-card');
        expect(await cards.count()).toBeGreaterThan(0);
        await expect(page.locator('#hub-grid .game-card:not([data-online])')).toHaveCount(0);
        await catChip(page, 'sayi').click();
        await expect(page.locator('#hub-grid .game-card:not([data-section="sayi"])')).toHaveCount(0);
        await expect(page.locator('#hub-grid .game-card[data-game="matematik"]').first()).toBeVisible();
        await catChip(page, 'all').click();
        await expect(page.locator('#hub-grid .raf[data-shelf="anaokulu"] .raf-sayi')).toHaveText(`${cardsOf('anaokulu').length} oyun`);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('1b) Yeni Oyunlar (GAME_NEW: added tarihine göre en yeni 5)', () => {
    test('Hepsi görünümünde en üstte "Yeni Oyunlar" rayı: sıra ve sayı JSON ile aynı, raf sayısı değişmez, oyun kendi rafında da var', async ({ page, errors }) => {
        await openHub(page);
        const expected = newestOf();
        expect(expected.length).toBe(NEW_LIMIT);
        expect(expected[0]).toBe('labirent-dunyasi');                        // 9 Ara 2026'da eklendi (en yeni)
        expect(expected[1]).toBe('donanim-dagi');                            // 8 Ara 2026
        expect(expected[2]).toBe('yapboz');                                  // 7 Ara 2026
        expect(expected[3]).toBe('kardan-adam-bahcesi');                     // 30 Kas 2026
        expect(expected).not.toContain('lingo');                             // 5 Kas 2026: ondan sonra 5 oyun eklendi → yeni rafından düştü
        const yeni = page.locator('#hub-grid .raf[data-yeni]');
        await expect(yeni).toHaveCount(1);
        await expect(page.locator('#hub-grid > section').first()).toHaveAttribute('data-yeni', '');
        await expect(yeni.locator('.raf-baslik')).toContainText('Yeni Oyunlar');
        await expect(yeni.locator('.raf-sayi')).toHaveText(`${expected.length} oyun`);
        const shown = await yeni.locator('.raf-ray .game-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-game')));
        expect(shown).toEqual(expected);
        await expect(yeni.locator('.game-card:not([data-yeni])')).toHaveCount(0);
        await expect(page.locator('#hub-grid .raf[data-shelf]')).toHaveCount(DATA.shelves.length);
        // Yeni raftan düşen oyun kaybolmaz: Lingo kendi yaş raflarında durur; en yeni oyun da hem yeni rafta hem kendi raflarında
        const lingo = DATA.games.find((g) => g.slug === 'lingo');
        for (const s of shelvesOf(lingo.age)) await expect(page.locator(`#hub-grid .raf[data-shelf="${s}"] .game-card[data-game="lingo"]`)).toHaveCount(1);
        await expect(yeni.locator('.game-card[data-game="lingo"]')).toHaveCount(0);
        const enYeni = DATA.games.find((g) => g.slug === expected[0]);
        for (const s of shelvesOf(enYeni.age)) await expect(page.locator(`#hub-grid .raf[data-shelf="${s}"] .game-card[data-game="${enYeni.slug}"]`)).toHaveCount(1);
        errors.assertClean();
    });

    test('"Yeni Oyunlar" çipi (Tümü\'den sonra ilk): tek ızgara, yalnız yeni kartlar; yaş rafı süzer; "Harfler" çipinde Lingo yine var', async ({ page, errors }) => {
        await openHub(page);
        const chips = await page.locator('#hub-nav-scroll [role="radio"]').evaluateAll((els) => els.map((e) => e.dataset.value));
        expect(chips.slice(0, 2)).toEqual(['all', 'yeni']);
        await catChip(page, 'yeni').click();
        await expect(catChip(page, 'yeni')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--izgara/);
        await expect(page.locator('#hub-grid .raf')).toHaveCount(1);
        await expect(page.locator('#hub-grid .raf[data-shelf]')).toHaveCount(0);
        const expected = newestOf();
        const shown = await page.locator('#hub-grid .raf-izgara .game-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-game')));
        expect(shown).toEqual(expected);
        // Yaş rafı ikincil süzgeç olarak çalışır
        await shelfChip(page, 'anaokulu').click();
        const inShelf = expected.filter((slug) => shelvesOf(DATA.games.find((g) => g.slug === slug).age).includes('anaokulu'));
        await expect(page.locator('#hub-grid .raf-izgara .game-card')).toHaveCount(inShelf.length);
        await shelfChip(page, 'hepsi').click();
        // Kendi kategorisi
        await catChip(page, 'harf').click();
        await expect(page.locator('#hub-grid .game-card[data-game="lingo"][data-section="harf"]').first()).toBeVisible();
        await expect(page.locator('#hub-grid .raf[data-yeni]')).toHaveCount(0);
        await catChip(page, 'all').click();
        await expect(page.locator('#hub-grid .raf[data-yeni]')).toHaveCount(1);
        errors.assertClean();
    });

    test('yeni raftaki en yeni oyun (Donanım Dağı) kartından açılır, hata yok', async ({ page, errors }) => {
        await openHub(page);
        await page.locator('#hub-grid .raf[data-yeni] .game-card[data-game="donanim-dagi"]').click();
        await expect(page.locator('#game-container')).toBeVisible();
        await expect(page.locator('body')).toHaveAttribute('data-active-game', 'donanim-dagi');
        await expect(page.locator('#game-title')).toHaveText('Donanım Dağı');
        await expect(page.locator('#game-area .dd-kelime[data-kelime]')).toBeVisible();
        await backToHub(page);
        await expect(page.locator('.dd')).toHaveCount(0);
        errors.assertClean();
    });

    test('Lingo kartı (yeni raftan düştü, kendi rafından) açılır: iframe games/lingo/ yüklenir, hata yok', async ({ page, errors }) => {
        await openHub(page);
        await page.locator('#hub-grid .raf[data-shelf] .game-card[data-game="lingo"]').first().click();
        await expect(page.locator('#game-container')).toBeVisible();
        await expect(page.locator('#game-area iframe.lingo-iframe')).toBeAttached();
        await expect.poll(() => page.frames().some((f) => f.url().includes('/games/lingo/'))).toBe(true);
        const frame = page.frames().find((f) => f.url().includes('/games/lingo/'));
        await expect(frame.locator('#board .tile.lock')).toHaveCount(1);     // ilk harf açık
        await expect(frame.locator('#board .row:visible')).toHaveCount(5);
        await backToHub(page);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('2) Öğretmen anahtarı + arama', () => {
    test('anahtar (role=switch): açıkken kazanım + süre + ders çipleri + arama görünür, hatırlanır; kapalıyken gizli', async ({ page, errors }) => {
        await openHub(page);
        const sw = page.getByRole('switch', { name: 'Öğretmen görünümü' });
        await expect(sw).toHaveAttribute('aria-checked', 'false');
        const first = DATA.games.find((g) => g.module && g.active);
        const card = page.locator(`#hub-grid .game-card[data-game="${first.slug}"]`).first();
        await expect(card.locator('.card-teaches')).toBeHidden();
        await expect(page.locator('#hub-search')).toBeHidden();

        await sw.click();
        await expect(sw).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub')).toHaveClass(/\bogretmen\b/);
        await expect(card.locator('.card-teaches')).toBeVisible();
        await expect(card.locator('.card-teaches')).toHaveText(first.teaches);
        await expect(card.locator('.card-dk')).toHaveText(`${first.minutes} dk`);
        await expect(page.locator('#hub-search-input')).toBeVisible();
        await expect(page.locator('#hub-subject-nav [role="radio"]')).toHaveCount(10);   // Tüm dersler + 9 ders
        expect(await page.evaluate(() => localStorage.getItem('bo_teacher'))).toBe('1');

        await page.reload();
        await expect(page.locator('#hub')).toBeVisible();
        await expect(page.getByRole('switch', { name: 'Öğretmen görünümü' })).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-search-input')).toBeVisible();

        await page.getByRole('switch', { name: 'Öğretmen görünümü' }).click();
        await expect(page.locator('#hub')).not.toHaveClass(/\bogretmen\b/);
        await expect(page.locator('#hub-search')).toBeHidden();
        await expect(card.locator('.card-teaches')).toBeHidden();
        expect(await page.evaluate(() => localStorage.getItem('bo_teacher'))).toBeNull();
        errors.assertClean();
    });

    test('ders çipi (öğretmen): "Matematik" → yalnız subject=matematik kartlar', async ({ page, errors }) => {
        await openHub(page);
        await page.getByRole('switch', { name: 'Öğretmen görünümü' }).click();
        await page.locator('#hub-subject-nav [role="radio"][data-value="matematik"]').click();
        const expected = DATA.games.filter((g) => g.subject === 'matematik').map((g) => g.slug);
        const shown = await page.locator('#hub-grid .game-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-game')));
        expect(shown.length).toBeGreaterThan(0);
        for (const slug of new Set(shown)) expect(expected, `${slug} matematik dersinde olmalı`).toContain(slug);
        errors.assertClean();
    });

    test('arama: ad/kazanım/ders üzerinde, aksan + İ/ı duyarsız; ad eşleşmesi önde; 0 sonuç → boş durum; temizlenince raflar', async ({ page, errors }) => {
        await openHub(page);
        await page.getByRole('switch', { name: 'Öğretmen görünümü' }).click();
        const input = page.locator('#hub-search-input');
        const results = page.locator('#hub-grid .raf--arama .game-card');

        // "kesir": ad (Kesir 2048) + kazanımda "kesirler/kesir" geçen oyunlar; ilk sonuç ad eşleşmesi
        await input.fill('kesir');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--arama/);
        const exp = expectedSearch('kesir');
        await expect(results).toHaveCount(exp.length);
        expect(exp.length).toBeGreaterThanOrEqual(1);
        await expect(results.first()).toHaveAttribute('data-game', 'kesir-2048');
        await expect(page.locator('#hub-search-count')).toHaveText(`${exp.length} oyun bulundu`);
        await expect(page.locator('#hub-continue'), 'arama açıkken Devam et gizli').toBeHidden();

        // Tam ad → tek sonuç; büyük harf + noktalı İ ve aksan farkı sonucu değiştirmez
        for (const q of ['kesir 2048', 'KESİR 2048', 'Kesır 2048']) {
            await input.fill(q);
            await expect(results, q).toHaveCount(1);
            await expect(results.first()).toHaveAttribute('data-game', 'kesir-2048');
        }
        await input.fill('sekil');
        await expect(results.first()).toHaveAttribute('data-game', 'sekil-bulmaca');
        await input.fill('ŞEKİL');
        await expect(results.first()).toHaveAttribute('data-game', 'sekil-bulmaca');
        // ders adıyla
        await input.fill('ingilizce');
        await expect(results).toHaveCount(expectedSearch('ingilizce').length);

        // 0 sonuç
        await input.fill('zzqx');
        await expect(results).toHaveCount(0);
        await expect(page.locator('#hub-grid .hub-empty')).toContainText('Burada bir oyun yok');
        await expect(page.locator('#hub-search-count')).toHaveText('Oyun bulunamadı');

        // temizle → raflar geri ("Devam et" yalnız oynanmış oyun varsa çizilir; burada yok)
        await input.fill('');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--raflar/);
        await expect(page.locator('#hub-continue')).toBeHidden();
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('3) Klavye + Devam et', () => {
    test('henüz oyun açılmadıysa Devam et satırı yok (Zıp karşılar, tests/zip.spec.js); ilerleme şeması v2', async ({ page, errors }) => {
        await openHub(page);
        await expect(page.locator('#hub-continue')).toBeHidden();
        await expect(page.locator('#zip')).toBeVisible();
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('oyun_bahcesi_progress')));
        expect(stored.version).toBe(2);
        expect(stored.lastPlayed).toEqual({});
        errors.assertClean();
    });

    test(`klavyeyle ${KEYBOARD_OPEN_COUNT} kart açılır (ok tuşları + Enter, roving tabindex); Devam et son 3 oyunu en yeniden eskiye gösterir`, async ({ page, errors }) => {
        await openHub(page);
        // Anaokulu rafı: ilk beş kart aktif ve kilitsiz (yakında/kilitli kart Enter'a tepki vermez, doğru davranış)
        const ray = page.locator('#hub-grid .raf[data-shelf="anaokulu"] .raf-ray');
        const cards = ray.locator('.game-card');
        // Roving: yalnız bir kart Tab durağı
        expect(await cards.evaluateAll((els) => els.filter((e) => e.tabIndex === 0).length)).toBe(1);
        const opened = [];
        for (let i = 0; i < KEYBOARD_OPEN_COUNT; i++) {
            const rayNow = page.locator('#hub-grid .raf[data-shelf="anaokulu"] .raf-ray');
            await rayNow.locator('.game-card').first().focus();
            await page.keyboard.press('Home');
            for (let k = 0; k < i; k++) await page.keyboard.press('ArrowRight');
            const slug = await activeGame(page);
            expect(slug).toBeTruthy();
            expect(opened).not.toContain(slug);
            await page.keyboard.press('Enter');
            await expect(page.locator('#game-container')).toBeVisible();
            await expect(page.locator('#game-area .game-loading')).toHaveCount(0);
            const isOnline = await page.evaluate(() => !document.body.dataset.activeGame);
            if (!isOnline) await expect(page.locator('body')).toHaveAttribute('data-active-game', slug);
            opened.push(slug);
            await backToHub(page);
        }
        expect(opened.length).toBe(KEYBOARD_OPEN_COUNT);
        // Devam et: en son açılan 3 oyun, en yeniden eskiye
        const tiles = page.locator('#hub-continue .game-card');
        await expect(tiles).toHaveCount(3);
        const shown = await tiles.evaluateAll((els) => els.map((e) => e.getAttribute('data-game')));
        expect(shown).toEqual(opened.slice(-3).reverse());
        await expect(page.locator('#hub-continue .kart-gorsel'), 'Devam et karosu ikonlu kalır (oyun görüntüsü yok)').toHaveCount(0);
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('oyun_bahcesi_progress')));
        expect(Object.keys(stored.lastPlayed).length).toBe(KEYBOARD_OPEN_COUNT);
        // Devam et karosundan da açılır
        await tiles.first().click();
        await expect(page.locator('#game-container')).toBeVisible();
        errors.assertClean();
    });

    test('çip grubu: ok tuşu komşu rafı seçer (radiogroup), Home/End uçlar; ızgarada Yukarı/Aşağı satır değiştirir', async ({ page, errors }) => {
        await openHub(page);
        await shelfChip(page, 'hepsi').focus();
        await page.keyboard.press('ArrowRight');
        await expect(shelfChip(page, 'anaokulu')).toHaveAttribute('aria-checked', 'true');
        await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--izgara/);
        await page.keyboard.press('End');
        await expect(shelfChip(page, 'sinif-5-6')).toHaveAttribute('aria-checked', 'true');
        await page.keyboard.press('Home');
        await expect(shelfChip(page, 'hepsi')).toHaveAttribute('aria-checked', 'true');
        // Izgara: Aşağı → alt satırdaki kart (farklı kart, daha aşağıda)
        await shelfChip(page, 'anaokulu').click();
        const grid = page.locator('#hub-grid .raf-izgara');
        await grid.locator('.game-card').first().focus();
        const before = await page.evaluate(() => ({ g: document.activeElement.getAttribute('data-game'), y: document.activeElement.offsetTop }));
        await page.keyboard.press('ArrowDown');
        const after = await page.evaluate(() => ({ g: document.activeElement.getAttribute('data-game'), y: document.activeElement.offsetTop }));
        expect(after.g).not.toBe(before.g);
        expect(after.y).toBeGreaterThan(before.y);
        await page.keyboard.press('ArrowUp');
        expect(await activeGame(page)).toBe(before.g);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('4) Kart durumları korunur', () => {
    test('oyun görüntüsü halkada: görseli olan kartta oyunun kendi ekranı yüklü, ad daireye/rozete binmez; görselsiz kart ikonlu; kilitli kartta soluk', async ({ page, errors }) => {
        const kartDir = path.join(__dirname, '..', 'assets', 'images', 'kart');
        const gorselli = new Set(fs.readdirSync(kartDir).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)));
        // Ekran görüntüsü olan her aktif oyunun kart görseli de var (yeni oyunda `npm run kart-gorselleri` unutulmasın)
        const ekranli = fs.readdirSync(path.join(__dirname, '..', 'assets', 'images', 'ekran'))
            .filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4))
            .filter((slug) => DATA.games.some((g) => g.slug === slug && g.active));
        expect(ekranli.filter((slug) => !gorselli.has(slug)), 'ekran görüntüsü var, kart görseli yok → npm run kart-gorselleri + npm run catalog').toEqual([]);

        await openHub(page);
        const kartlar = await page.evaluate(() => [...document.querySelectorAll('#hub-grid .game-card[data-game]')].map((k) => ({
            id: k.dataset.game, gorsel: k.hasAttribute('data-gorsel'),
            src: k.querySelector('.kart-gorsel img') ? k.querySelector('.kart-gorsel img').getAttribute('src') : null,
        })));
        for (const k of kartlar) {
            expect(k.gorsel, `${k.id}: kart görseli dosyası varsa kartta da olmalı (js/catalog.js kart)`).toBe(gorselli.has(k.id));
            if (k.gorsel) expect(k.src).toBe(`assets/images/kart/${k.id}.webp`);
        }
        expect(kartlar.some((k) => k.gorsel), 'görselli kart var').toBe(true);

        // Görüntü gerçekten yüklenir (tembel: karta kaydırınca)
        const kart = page.locator('#hub-grid .game-card[data-game="harf-tanima"]').first();
        await kart.scrollIntoViewIfNeeded();
        const img = kart.locator('.kart-gorsel img');
        await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth), 'kart görseli yüklenmeli').toBe(256);
        await expect(kart.locator('.kart-gorsel')).toHaveAttribute('aria-hidden', 'true');
        expect(await kartGorselSorunlari(page)).toEqual([]);

        // Görseli olmayan (yalnız-online) kart eski düzende: daire yok, ikon halkaların ortasında
        const online = page.locator(`#hub-grid .game-card[data-game="${ONLINE_SLUG}"]`).first();
        expect(gorselli.has(ONLINE_SLUG), 'yalnız-online oyunun ekran görüntüsü yok').toBe(false);
        expect(await online.evaluate((el) => el.hasAttribute('data-gorsel') || !!el.querySelector('.kart-gorsel'))).toBe(false);
        await expect(online.locator('.card-icon img')).toBeVisible();

        // Kilitli kartta görüntü de soluk (ikon gibi)
        const kilitli = page.locator(`#hub-grid .game-card[data-game="${LOCKED_SLUG}"]`).first();
        await expect(kilitli).toHaveClass(/\blocked\b/);
        expect(await kilitli.locator('.kart-gorsel img').evaluate((el) => getComputedStyle(el).filter)).toMatch(/grayscale/);
        errors.assertClean();
    });

    test('anatomi: tür rengi (tek tür / iki tür), üç yıldız yuvası (role=img), yaş rozeti; yakında / yıldız-kilidi / admin-kilidi', async ({ page, errors }) => {
        await openHub(page);
        const g = DATA.games.find((x) => x.slug === 'harf-tanima');
        const card = page.locator('#hub-grid .game-card[data-game="harf-tanima"]').first();
        await expect(card).toHaveAttribute('data-section', g.section);
        await expect(card.locator('.card-stars')).toHaveAttribute('role', 'img');
        await expect(card.locator('.card-stars')).toHaveAttribute('aria-label', '3 üzerinden 0 yıldız');
        await expect(card.locator('.card-stars svg')).toHaveCount(3);
        await expect(card.locator('.card-yas')).toHaveText(`${g.age[0]}-${g.age[1]} yaş`);
        // Kart rengi bölümden değil oyunun TÜRÜNDEN gelir (cat → data-k1[/data-k2]; css/hub.css "Tür rengi"): gradyan zemin
        await expect(card).toHaveAttribute('data-k1', turAnahtarlari(g.cat)[0]);
        expect(await card.evaluate((el) => getComputedStyle(el).backgroundImage)).toMatch(/gradient/);
        // iki türlü oyun iki rengin geçişi: gradyanın son durağı ikinci türün rengi (aynı türden tek türlü kartla aynı)
        const ikili = DATA.games.find((x) => x.module && x.active && x.cat.includes('/'));
        const [t1, t2] = turAnahtarlari(ikili.cat);
        const ikiliKart = page.locator(`#hub-grid .game-card[data-game="${ikili.slug}"]`).first();
        await expect(ikiliKart).toHaveAttribute('data-k1', t1);
        await expect(ikiliKart).toHaveAttribute('data-k2', t2);
        const renkler = await page.evaluate(([k1, k2]) => {
            const kb = (el) => getComputedStyle(el).getPropertyValue('--kb').trim().toLowerCase();
            const tek = (k) => document.querySelector(`#hub-grid .game-card[data-k1="${k}"]:not([data-k2])`);
            const iki = document.querySelector(`#hub-grid .game-card[data-k1="${k1}"][data-k2="${k2}"]`);
            return { iki: kb(iki), birinci: tek(k1) ? kb(tek(k1)) : null, ikinci: tek(k2) ? kb(tek(k2)) : null };
        }, [t1, t2]);
        if (renkler.ikinci) expect(renkler.iki, 'iki türlü kartın son rengi ikinci türün rengi').toBe(renkler.ikinci);
        if (renkler.birinci) expect(renkler.iki, 'iki türlü kart tek renge düşmemeli').not.toBe(renkler.birinci);
        // her türün renk kuralı var: --km yalnız "Tür rengi" kurallarında tanımlı → yeni cat eklenip CSS unutulursa burada düşer
        const renksiz = await page.evaluate(() => [...new Set([...document.querySelectorAll('#hub-grid .game-card')]
            .filter((el) => !getComputedStyle(el).getPropertyValue('--km').trim()).map((el) => el.dataset.k1 || el.dataset.game))]);
        expect(renksiz, 'css/hub.css "Tür rengi" bloğunda kuralı olmayan tür').toEqual([]);

        const soon = page.locator(`#hub-grid .game-card[data-game="${SOON_SLUG}"]`).first();
        await expect(soon).toHaveClass(/coming-soon/);
        await expect(soon).toHaveAttribute('aria-disabled', 'true');
        await expect(soon.locator('.coming-soon-badge')).toHaveText('Yakında');

        const locked = page.locator(`#hub-grid .game-card[data-game="${LOCKED_SLUG}"]`).first();
        await expect(locked).toHaveClass(/\blocked\b/);
        await expect(locked.locator('.lock-badge')).toContainText('Kilitli');
        await expect(locked.locator('.card-lock-progress')).toContainText('/ 10');

        // adminConfig (sahte Firebase) 'lock' → kilitli; tıkta "şimdilik kapalı"
        const admin = page.locator(`#hub-grid .game-card[data-game="${ADMIN_LOCKED_SLUG}"]`).first();
        await expect(admin).toHaveClass(/\blocked\b/);
        await admin.scrollIntoViewIfNeeded();
        await admin.hover();
        await admin.click({ force: true });
        const dlg = page.getByRole('dialog', { name: 'Bu Oyun Kilitli' });
        await expect(dlg).toBeVisible();
        await expect(dlg).toContainText('Bu oyun şimdilik kapalı');
        await expect(admin.locator('.card-lock-progress'), 'panelden kilitli oyun yıldızla açılmaz: "0 / 0" yazmaz').toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(dlg).toBeHidden();
        errors.assertClean();
    });

    test('online kart: yıldız kilidi göstergesi kartın içinde, yaşla aynı satırda; Ateş & Buz yıldız istemez', async ({ page, errors }) => {
        // Öğretmen izni tohumu bu iki oyun için geri alınır → yalnız yıldız eşiği konuşur
        await page.addInitScript(() => {
            const p = JSON.parse(localStorage.getItem('oyun_bahcesi_progress'));
            delete p.settings.teacherUnlocks['mp:satranc'];
            delete p.settings.teacherUnlocks['mp:ates-buz'];
            localStorage.setItem('oyun_bahcesi_progress', JSON.stringify(p));
        });
        for (const [w, h] of [[1366, 768], [390, 780]]) {
            await page.setViewportSize({ width: w, height: h });
            await openHub(page);
            await catChip(page, 'online').click();
            const kart = page.locator('#hub-grid .game-card[data-game="satranc"]').filter({ hasText: '/ 55' }).first();
            await expect(kart).toHaveClass(/\blocked\b/);
            const o = await kart.evaluate((el) => {
                const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, r: b.right, b: b.bottom }; };
                return { kart: r(el), ilerleme: r(el.querySelector('.card-lock-progress')), yas: r(el.querySelector('.card-meta')) };
            });
            expect(o.ilerleme.b, `${w} px: gösterge kartın altından taşmaz`).toBeLessThan(o.kart.b - 6);
            expect(o.ilerleme.x, `${w} px: gösterge kartın solundan taşmaz`).toBeGreaterThan(o.kart.x + 6);
            expect(o.ilerleme.r, `${w} px: gösterge yaşın üstüne binmez`).toBeLessThanOrEqual(o.yas.x + 1);
            await expect(page.locator('#hub-grid .game-card[data-game="ates-buz"]').first(), 'yıldızı olmayan çocuk da oynar').not.toHaveClass(/\blocked\b/);
        }
        errors.assertClean();
    });

    test.describe('çevrimdışı (Firebase yok)', () => {
        test.use({ firebaseMode: 'none' });
        test('bant maskotlu, online kartlar "Çevrimdışı" + basılamaz; solo kartlar açık', async ({ page, errors }) => {
            await openHub(page);
            const banner = page.locator('#offline-banner');
            await expect(banner).toBeVisible();
            await expect(banner).toContainText('Çevrimdışısın, tek kişilik oyunlar açık');
            await expect(banner.locator('img')).toHaveAttribute('src', /bulut-uyuyan\.svg/);
            const onlineCards = page.locator('#hub-grid .game-card[data-online]');
            expect(await onlineCards.count()).toBeGreaterThan(0);
            await expect(page.locator('#hub-grid .game-card[data-online]:not(.offline)')).toHaveCount(0);
            await expect(onlineCards.first().locator('.offline-badge')).toHaveText('Çevrimdışı');
            await expect(onlineCards.first()).toHaveAttribute('aria-disabled', 'true');
            await expect(page.locator('#hub-grid .game-card[data-game="harf-tanima"]').first()).not.toHaveClass(/\b(offline|locked|coming-soon)\b/);
            errors.assertClean();
        });

        // Oyun sayfasındaki "Hemen Oyna" (/?oyun=<slug>) çevrimdışıyken de çalışmalı: hem solo hem online sürümü olan
        // oyunlarda (satranc, kod-macerasi) derin bağlantı online sürüm yüzünden reddediliyordu → solo sürüm açılır.
        for (const slug of DATA.games.filter((g) => g.active && g.module && g.online).map((g) => g.slug)) {
            test(`derin bağlantı solo sürümü açar: ${slug}`, async ({ page, errors }) => {
                await page.goto(`/?oyun=${slug}`);
                await expect(page.locator('#game-container')).toBeVisible();
                await expect(page.locator('#game-area > *').first()).toBeAttached();
                await expect(page.locator('#app-toast', { hasText: 'online oyunlar şu an açılamıyor' })).toHaveCount(0);
                errors.assertClean();
            });
        }
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
test.describe('6) Dar ekran ve dokunmatik (telefon)', () => {
    for (const en of [320, 360, 390]) {
        test.describe(`${en} px`, () => {
            test.use({ viewport: { width: en, height: 700 }, hasTouch: true, isMobile: true });
            test('kart görseli: ad daireye/rozete binmez, daire kart dışına taşmaz', async ({ page, errors }) => {
                await openHub(page);
                expect(await page.locator('#hub-grid .game-card[data-gorsel]').count()).toBeGreaterThan(0);
                expect(await kartGorselSorunlari(page)).toEqual([]);
                errors.assertClean();
            });
            test('üst çubuk sığar (üç haneli sayaçla da), yatay taşma yok; yerel raf çubuğu gizli, gösterge kaydırmayı izler', async ({ page, errors }) => {
                await openHub(page);
                const o = await page.evaluate(async () => {
                    const sag = () => Math.max(...[...document.querySelector('.top-right').children].map((e) => Math.round(e.getBoundingClientRect().right)));
                    const s = document.getElementById('total-stars'); const c = document.getElementById('total-coins');
                    const eski = [s.textContent, c.textContent];
                    const ustSag = sag();
                    s.textContent = '188'; c.textContent = '950';
                    const ucHane = sag();
                    s.textContent = eski[0]; c.textContent = eski[1];
                    const ray = [...document.querySelectorAll('#hub-grid .raf-ray')].find((r) => r.scrollWidth > r.clientWidth + 100);
                    const iz = ray.nextElementSibling;
                    const bekle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                    await bekle();
                    const bas = iz.firstElementChild.style.transform;
                    ray.scrollLeft = ray.scrollWidth;
                    await new Promise((r) => setTimeout(r, 250));
                    await bekle();
                    return {
                        W: innerWidth, docW: document.documentElement.scrollWidth, ustSag, ucHane,
                        kaba: matchMedia('(pointer: coarse)').matches,
                        cubuk: ray.offsetHeight - ray.clientHeight,
                        izSinif: iz.className, izGorunur: getComputedStyle(iz).display !== 'none' && !iz.hidden,
                        bas, son: iz.firstElementChild.style.transform,
                        fark: Math.abs(iz.firstElementChild.getBoundingClientRect().right - iz.getBoundingClientRect().right),
                    };
                });
                expect(o.docW, 'yatay taşma').toBeLessThanOrEqual(o.W);
                expect(o.ustSag, 'üst çubuk ekrana sığmalı').toBeLessThanOrEqual(o.W);
                expect(o.ucHane, 'üç haneli sayaçlarla da sığmalı').toBeLessThanOrEqual(o.W);
                expect(o.kaba, 'telefon profili dokunmatik sayılmalı').toBe(true);
                expect(o.cubuk, 'dokunmatikte yerel kaydırma çubuğu yer kaplamaz').toBe(0);
                expect(o.izSinif).toBe('raf-gosterge');
                expect(o.izGorunur, 'raf göstergesi görünür').toBe(true);
                expect(o.son, 'gösterge kaydırmayı izler').not.toBe(o.bas);
                expect(o.fark, 'sonda tutamak izin ucunda').toBeLessThanOrEqual(2);
                errors.assertClean();
            });
        });
    }

    test('imleçli cihazda gösterge gizli (yerel jöle çubuk kullanılır)', async ({ page, errors }) => {
        await openHub(page);
        const o = await page.evaluate(() => {
            const iz = document.querySelector('#hub-grid .raf-ray + .raf-gosterge');
            return { var: !!iz, gorunur: !!iz && getComputedStyle(iz).display !== 'none' };
        });
        expect(o.var).toBe(true);
        expect(o.gorunur).toBe(false);
        errors.assertClean();
    });
});

test.describe('5) Statik hub /oyunlar/ (sözleşme §3.11) + kopya', () => {
    test('süzgeç yaş × kategori JS\'siz çalışır; kartlar hub anatomisinde, kazanım hep açık; boş durum', async ({ page, errors }) => {
        await page.goto('/oyunlar/');
        const active = DATA.games.filter((g) => g.active);
        await expect(page.locator('.grid .g')).toHaveCount(active.length);
        await expect(page.locator('.grid .g .g-kazanim')).toHaveCount(active.length);
        await expect(page.locator('.g[href="/oyunlar/harf-tanima/"] .g-kazanim')).toHaveText(DATA.games.find((g) => g.slug === 'harf-tanima').teaches);
        await expect(page.locator('.g[href="/oyunlar/harf-tanima/"] .g-yas')).toHaveText('4-7 yaş');

        // Radio görsel olarak gizli (clip); etiket tıklanır, seçim radio'da doğrulanır
        await page.locator('label[for="yas-anaokulu"]').click();
        await expect(page.locator('#yas-anaokulu')).toBeChecked();
        await expect(page.locator('.g[href="/oyunlar/kesir-2048/"]')).toBeHidden();
        await expect(page.locator('.g[href="/oyunlar/renk-eslestirme/"]')).toBeVisible();
        const visible = await page.locator('.grid .g').evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.getAttribute('href')));
        const expected = active.filter((g) => shelvesOf(g.age).includes('anaokulu')).map((g) => `/oyunlar/${g.slug}/`);
        expect(visible.sort()).toEqual(expected.sort());

        // Anaokulu × Online: veri gereği boş → boş durum metni
        await page.locator('label[for="kat-online"]').click();
        await expect(page.locator('#kat-online')).toBeChecked();
        await expect(page.locator('.bos')).toBeVisible();
        await expect(page.locator('.bos')).toContainText('Burada bir oyun yok');
        await page.locator('label[for="yas-hepsi"]').click();
        await page.locator('label[for="kat-hepsi"]').click();
        await expect(page.locator('.bos')).toBeHidden();
        expect(await page.locator('.grid .g').evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').length)).toBeGreaterThan(0);
        errors.assertClean();
    });

    test('"Yeni Oyunlar" süzgeci: yalnız data-yeni kartlar (newest_of), sıra ve sayı JSON ile aynı', async ({ page, errors }) => {
        await page.goto('/oyunlar/');
        const expected = newestOf();
        expect(expected.length).toBe(NEW_LIMIT);
        await expect(page.locator('.grid .g[data-yeni]')).toHaveCount(expected.length);
        await page.locator('label[for="kat-yeni"]').click();
        await expect(page.locator('#kat-yeni')).toBeChecked();
        const visible = await page.locator('.grid .g').evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.getAttribute('href')));
        expect(visible.sort()).toEqual(expected.map((s) => `/oyunlar/${s}/`).sort());
        await expect(page.locator('.bos')).toBeHidden();
        errors.assertClean();
    });

    test('sayfa metninde uzun tire (—) yok: hub + /oyunlar/', async ({ page }) => {
        await openHub(page);
        const hubText = await page.evaluate(() => (document.getElementById('top-bar').innerText + '\n' + document.getElementById('hub').innerText));
        expect(hubText).not.toContain('—');
        await page.goto('/oyunlar/');
        expect(await page.evaluate(() => document.body.innerText)).not.toContain('—');
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Yaş sayfaları: /<yol>/ (data/games.json shelves[].yol) — tools/build-catalog.js index.html'den üretir,
// <html data-raf="<raf id>">; hub o rafa kilitlenir (js/hub-ia.js lockedShelf, js/app.js inScope).
const inShelfOf = (g, s) => g.age[0] <= s.ages[1] && g.age[1] >= s.ages[0];

test.describe('7) Yaş sayfaları: hub o yaşa kilitli', () => {
    for (const s of DATA.shelves) {
        test(`/${s.yol}/: yalnız "${s.label}" kartları; raf çipleri yok; başlık + canonical; hiçbir yerel kaynak 404 değil`, async ({ page, errors, baseURL }) => {
            const eksik = [];
            page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(baseURL)) eksik.push(`${r.status()} ${r.url()}`); });
            await page.goto(`/${s.yol}/`);
            await expect(page.locator('#hub')).toBeVisible();
            await expect(page.locator('#hub-grid .raf').first()).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.dataset.raf)).toBe(s.id);
            await expect(page).toHaveTitle(`${s.label} Oyunları (${s.yas} Yaş) | Bilnet Oyun`);
            await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://bilnetoyun.com/${s.yol}/`);
            await expect(page.locator('.top-sub')).toHaveText(`${s.label} · ${s.yas} yaş`);
            // <base href="/">: JS'in göreli yolları (ikon, oyun dosyası, ses) kökten çözülür
            expect(await page.evaluate(() => document.baseURI)).toBe(baseURL + '/');

            // Raf seçimi yok: çip satırı gizli ve boş; tek raf ızgarası
            await expect(page.locator('#hub-shelf-nav')).toBeHidden();
            await expect(page.locator('#hub-shelf-nav [role="radio"]')).toHaveCount(0);
            await expect(page.locator('#hub-grid')).toHaveClass(/hub-grid--izgara/);
            await expect(page.locator('#hub-grid .raf')).toHaveCount(1);
            await expect(page.locator(`#hub-grid .raf[data-shelf="${s.id}"]`)).toHaveCount(1);

            // Kartlar: tam olarak o rafın kartları (yakında + online dahil), başka yaşın oyunu yok
            const expected = cardsOf(s.id);
            const shown = await page.locator('#hub-grid .game-card').evaluateAll((els) => els.map((e) => (e.hasAttribute('data-online') ? 'mp:' : '') + e.getAttribute('data-game')));
            expect(shown.sort()).toEqual([...expected].sort());

            // Kategori çipleri: o rafta oyunu olmayan bölümün çipi çizilmez
            const withCards = new Set();
            for (const g of DATA.games) {
                if (!inShelfOf(g, s)) continue;
                if (g.module) withCards.add(g.section);
                if (g.online && g.active) withCards.add('online');
            }
            const chips = await page.locator('#hub-nav-scroll [role="radio"]').evaluateAll((els) => els.map((e) => e.dataset.value));
            const sectionChips = chips.filter((c) => c !== 'all' && c !== 'yeni');
            expect(sectionChips.sort()).toEqual([...withCards].sort());

            // Kilit ana sayfadaki raf tercihine yazmaz
            expect(await page.evaluate(() => localStorage.getItem('bo_shelf'))).toBeNull();
            expect(eksik, 'yaş sayfasında 4xx/5xx yerel kaynak').toEqual([]);
            errors.assertClean();
        });
    }

    test('/anaokulu/?oyun=: rafın oyunu açılır (adres yaş sayfasında kalır); başka yaşın oyunu açılmaz, hub gelir', async ({ page, errors }) => {
        const shelf = DATA.shelves.find((x) => x.id === 'anaokulu');
        const inside = DATA.games.find((g) => g.active && g.module && inShelfOf(g, shelf));
        const outside = DATA.games.find((g) => g.active && g.module && !inShelfOf(g, shelf));
        await page.goto(`/anaokulu/?oyun=${inside.slug}`);
        await expect(page.locator('#game-container')).toBeVisible();
        expect(new URL(page.url()).pathname).toBe('/anaokulu/');
        await backToHub(page);
        await expect(page.locator('#hub-grid .raf')).toHaveCount(1);

        await page.goto(`/anaokulu/?oyun=${outside.slug}`);
        await expect(page.locator('#hub')).toBeVisible();
        await expect(page.locator('#hub-grid .raf').first()).toBeVisible();
        await expect(page.locator('#game-container')).toBeHidden();
        await expect(page.locator(`#hub-grid .game-card[data-game="${outside.slug}"]`)).toHaveCount(0);
        errors.assertClean();
    });

    test('/anaokulu/: "Devam et" ve arama başka yaşın oyununu göstermez', async ({ page, context, errors }) => {
        const shelf = DATA.shelves.find((x) => x.id === 'anaokulu');
        const inside = DATA.games.find((g) => g.active && g.module && inShelfOf(g, shelf));
        const outside = DATA.games.find((g) => g.active && g.module && !inShelfOf(g, shelf));
        // Tohumdan SONRA çalışır: son oynananlar = raf dışı (en yeni) + raf içi
        await context.addInitScript(({ a, b }) => {
            try {
                const p = JSON.parse(localStorage.getItem('oyun_bahcesi_progress'));
                p.lastPlayed = { [a]: Date.now(), [b]: Date.now() - 1000 };
                localStorage.setItem('oyun_bahcesi_progress', JSON.stringify(p));
                localStorage.setItem('bo_teacher', '1');
            } catch (e) { /* depolama yoksa test aşağıda düşer */ }
        }, { a: outside.slug, b: inside.slug });
        await page.goto('/anaokulu/');
        await expect(page.locator('#hub-continue .game-card')).toHaveCount(1);
        await expect(page.locator('#hub-continue .game-card')).toHaveAttribute('data-game', inside.slug);

        // Arama (öğretmen görünümü): raf dışı oyunun adı sonuç vermez, raf içi oyunun adı verir
        const input = page.locator('#hub-search-input');
        await expect(input).toBeVisible();
        await input.fill(outside.name);
        await expect(page.locator('#hub-search-count')).toHaveText('Oyun bulunamadı');
        await expect(page.locator(`#hub-grid .game-card[data-game="${outside.slug}"]`)).toHaveCount(0);
        await input.fill(inside.name);
        await expect(page.locator(`#hub-grid .game-card[data-game="${inside.slug}"]`).first()).toBeVisible();
        errors.assertClean();
    });

    test('Yapboz yaş sayfasında o yaşa kilitli: yaş çipleri yok, parça sayısı o yaşın ilk basamağı', async ({ page, errors }) => {
        await page.goto('/anaokulu/?oyun=yapboz');
        await expect(page.locator('.yb-kart').first()).toBeVisible();
        await expect(page.locator('.yb-yas')).toHaveCount(0);
        await expect(page.locator('#game-area')).toContainText('4 parça');
        await page.goto('/5-6-sinif/?oyun=yapboz');
        await expect(page.locator('.yb-kart').first()).toBeVisible();
        await expect(page.locator('.yb-yas')).toHaveCount(0);
        await expect(page.locator('#game-area')).toContainText('24 parça');
        // Ana sayfada çipler yerinde (kilit yalnız yaş sayfasında)
        await page.goto('/?oyun=yapboz');
        await expect(page.locator('.yb-yas')).toHaveCount(DATA.shelves.length);
        errors.assertClean();
    });

    test('altbilgi: ana sayfa dört yaş sayfasına bağlanır; yaş sayfası yalnız kendi oyunlarını listeler, "Tüm Oyunlar" yok', async ({ page }) => {
        await openHub(page);
        const yas = await page.locator('.hub-footer-yas a').evaluateAll((els) => els.map((a) => a.getAttribute('href')));
        expect(yas).toEqual(DATA.shelves.map((s) => `/${s.yol}/`));

        const shelf = DATA.shelves.find((x) => x.id === 'anaokulu');
        await page.goto('/anaokulu/');
        await expect(page.locator('#hub')).toBeVisible();
        const hrefs = await page.locator('.hub-footer-nav a').evaluateAll((els) => els.map((a) => a.getAttribute('href')));
        const expected = DATA.games.filter((g) => g.active && inShelfOf(g, shelf)).map((g) => `/anaokulu/?oyun=${g.slug}`);
        expect([...new Set(hrefs)].sort()).toEqual([...new Set(expected)].sort());
        await expect(page.locator('.hub-footer-yas')).toHaveCount(0);
        await expect(page.locator('.hub-footer-links a', { hasText: 'Tüm Oyunlar' })).toHaveCount(0);
        // Görünen hiçbir bağlantı ana sayfaya (bütün yaşlar) götürmez
        const kok = await page.locator('#app a[href="/"], #app a[href="/oyunlar/"]').count();
        expect(kok).toBe(0);
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Öğretmen şifre kapısı (js/ogretmen.js): /adminConfig/teacher = { v, alg, iter, salt, hash } — şifrenin
// PBKDF2-SHA256 türevi. Test kaydı Node crypto ile üretilir (tarayıcıdaki WebCrypto türevinden BAĞIMSIZ uygulama:
// ikisi tutmazsa doğru şifre de açmaz). TEST_SIFRE yalnız bu testin şifresidir.
const TEST_SIFRE = 'Deneme-Şifre-42';
function teacherRecord(sifre) {
    const salt = crypto.randomBytes(16);
    const iter = 150000;
    const hash = crypto.pbkdf2Sync(Buffer.from(sifre.normalize('NFC'), 'utf8'), salt, iter, 32, 'sha256');
    return { v: 1, alg: 'PBKDF2-SHA256', iter, salt: salt.toString('base64'), hash: hash.toString('base64'), at: 1765180800000 };
}
const TEACHER = teacherRecord(TEST_SIFRE);
const teacherSwitch = (page) => page.getByRole('switch', { name: 'Öğretmen görünümü' });
const sifreDialog = (page) => page.locator('dialog.ogr-pencere[open]');

test.describe('8) Öğretmen şifresi', () => {
    test.describe('şifre konmuş', () => {
        test.use({ adminExtra: { teacher: TEACHER } });

        test('anahtar şifre sorar: yanlış şifre açmaz, vazgeç kapatır, doğru şifre açar; yenilemede açık kalır; kapatınca yine sorar', async ({ page, errors, browserName }) => {
            await openHub(page);
            const sw = teacherSwitch(page);
            await sw.click();
            const dlg = sifreDialog(page);
            await expect(dlg).toBeVisible();
            await expect(dlg.getByRole('heading', { name: 'Öğretmen girişi' })).toBeVisible();
            const input = dlg.getByLabel('Şifre');
            await expect(input).toBeFocused();
            await expect(input).toHaveAttribute('type', 'password');
            await expect(sw).toHaveAttribute('aria-checked', 'false');

            // Boş → uyarı; yanlış → "Şifre yanlış", görünüm kapalı kalır
            await dlg.getByRole('button', { name: 'Giriş' }).click();
            await expect(dlg.getByRole('alert')).toHaveText('Şifreyi yaz.');
            await input.fill('yanlis-sifre');
            await input.press('Enter');
            await expect(dlg.getByRole('alert')).toHaveText('Şifre yanlış. Tekrar dene.');
            await expect(input).toHaveAttribute('aria-invalid', 'true');
            await expect(page.locator('#hub')).not.toHaveClass(/\bogretmen\b/);
            await expect(sw).toHaveAttribute('aria-checked', 'false');

            // Vazgeç: pencere kapanır, görünüm kapalı, odak anahtara döner
            await dlg.getByRole('button', { name: 'Vazgeç' }).click();
            await expect(sifreDialog(page)).toHaveCount(0);
            await expect(sw).toHaveAttribute('aria-checked', 'false');
            // Safari dokunulan ya da fareyle basılan düğmeye odak vermez (activeElement gövdedir), js/dialog.js'in döneceği yer
            // kalmaz: o motorda odağın düştüğü yer değil, kapanan pencerede asılı kalmadığı ölçülür. Klavyeyle açınca (altta) hepsi döner.
            if (browserName === 'webkit') await expect.poll(() => page.evaluate(() => !document.activeElement.closest('dialog'))).toBe(true);
            else await expect(sw).toBeFocused();
            await sw.focus();
            await page.keyboard.press('Enter');
            await expect(sifreDialog(page).getByLabel('Şifre')).toBeFocused();
            await page.keyboard.press('Escape');
            await expect(sifreDialog(page)).toHaveCount(0);
            await expect(sw, 'klavyeyle açan öğretmenin odağı anahtara döner').toBeFocused();

            // Doğru şifre (Türkçe harfli): açılır
            await sw.click();
            await expect(sifreDialog(page).getByLabel('Şifre')).toHaveValue('');   // önceki deneme alanda kalmaz
            await sifreDialog(page).getByLabel('Şifre').fill(TEST_SIFRE);
            await sifreDialog(page).getByLabel('Şifre').press('Enter');
            await expect(sifreDialog(page)).toHaveCount(0);
            await expect(sw).toHaveAttribute('aria-checked', 'true');
            await expect(page.locator('#hub')).toHaveClass(/\bogretmen\b/);
            await expect(page.locator('#hub-search-input')).toBeVisible();
            // Cihazda şifre DEĞİL türev saklanır
            const store = await page.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
            expect(store).not.toContain(TEST_SIFRE);
            expect(await page.evaluate(() => localStorage.getItem('bo_teacher_k'))).toBe(TEACHER.hash);

            // Yenileme: açık kalır, şifre sorulmaz
            await page.reload();
            await expect(page.locator('#hub')).toBeVisible();
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'true');
            await expect(sifreDialog(page)).toHaveCount(0);

            // Kapat: şifresiz; izin silinir → yeniden açmak yine şifre ister
            await teacherSwitch(page).click();
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'false');
            expect(await page.evaluate(() => localStorage.getItem('bo_teacher_k'))).toBeNull();
            await teacherSwitch(page).click();
            await expect(sifreDialog(page)).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(sifreDialog(page)).toHaveCount(0);
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'false');
            errors.assertClean();
        });

        test('şifre değişmiş / izin yok: cihazda açık kalmış görünüm kapanır', async ({ page, context, errors }) => {
            // Eski cihaz: bo_teacher=1 ama bu şifrenin izni yok (şifre sonradan kondu ya da değişti)
            await context.addInitScript(() => {
                try { localStorage.setItem('bo_teacher', '1'); localStorage.setItem('bo_teacher_k', 'ZXNraS1zaWZyZS10dXJldmktZXNraS1zaWZyZQ=='); } catch (e) { /* depolama yok */ }
            });
            await openHub(page);
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'false');
            await expect(page.locator('#hub')).not.toHaveClass(/\bogretmen\b/);
            await expect(page.locator('#hub-search')).toBeHidden();
            await expect(page.locator('#hub-ogretmen')).toBeHidden();
            errors.assertClean();
        });

        test.describe('320 px telefon', () => {
            test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
            test('şifre penceresi ekrana sığar: yatay taşma yok, alan ≥ 16 px yazı, düğmeler ≥ 44 px', async ({ page, errors }) => {
                await openHub(page);
                await teacherSwitch(page).click();
                const dlg = sifreDialog(page);
                await expect(dlg).toBeVisible();
                const m = await page.evaluate(() => {
                    const kart = document.querySelector('dialog.ogr-pencere[open] .ogr-kart').getBoundingClientRect();
                    const giris = document.getElementById('ogr-sifre');
                    return {
                        sol: kart.left, sag: kart.right, vw: window.innerWidth,
                        yazi: parseFloat(getComputedStyle(giris).fontSize),
                        dugme: Array.from(document.querySelectorAll('dialog.ogr-pencere[open] .ogr-btn')).map((b) => b.getBoundingClientRect().height),
                    };
                });
                expect(m.sol).toBeGreaterThanOrEqual(0);
                expect(m.sag).toBeLessThanOrEqual(m.vw);
                expect(m.yazi).toBeGreaterThanOrEqual(16);
                for (const h of m.dugme) expect(h).toBeGreaterThanOrEqual(44);
                errors.assertClean();
            });
        });
    });

    test.describe('çevrimdışı (Firebase yok)', () => {
        test.use({ firebaseMode: 'none' });
        test('cihazdaki kayıt kapıyı yerinde tutar: anahtar yine şifre sorar, doğru şifre açar', async ({ page, context, errors }) => {
            await context.addInitScript((kayit) => {
                try { localStorage.setItem('bo_teacher_gate', kayit); } catch (e) { /* depolama yok */ }
            }, JSON.stringify({ v: TEACHER.v, alg: TEACHER.alg, iter: TEACHER.iter, salt: TEACHER.salt, hash: TEACHER.hash }));
            await openHub(page);
            await teacherSwitch(page).click();
            await expect(sifreDialog(page)).toBeVisible();
            await sifreDialog(page).getByLabel('Şifre').fill(TEST_SIFRE);
            await sifreDialog(page).getByRole('button', { name: 'Giriş' }).click();
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'true');
            errors.assertClean();
        });

        test('bozuk / tanınmayan kayıt kapı sayılmaz (anahtar şifresiz açılır, sayfa kilitlenmez)', async ({ page, context, errors }) => {
            await context.addInitScript(() => {
                try { localStorage.setItem('bo_teacher_gate', JSON.stringify({ v: 1, alg: 'PBKDF2-SHA256', iter: 9e12, salt: 'x', hash: 'y' })); } catch (e) { /* depolama yok */ }
            });
            await openHub(page);
            await teacherSwitch(page).click();
            await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'true');
            await expect(sifreDialog(page)).toHaveCount(0);
            errors.assertClean();
        });
    });
});

test.describe('9) Öğretmen ayarları: yaş bağlantıları', () => {
    test('düğme yalnız öğretmen görünümünde; pencere dört yaş bağlantısını listeler; "Kopyala" panoya tam adresi yazar', async ({ page, context, errors, baseURL, browserName }) => {
        await context.grantPermissions(browserName === 'webkit' ? ['clipboard-read'] : ['clipboard-read', 'clipboard-write']);     // WebKit'te yazma izni diye bir şey yok
        await openHub(page);
        const ayar = page.getByRole('button', { name: 'Öğretmen ayarları' });
        await expect(ayar).toBeHidden();
        await teacherSwitch(page).click();            // şifre konmamış: hemen açılır
        await expect(teacherSwitch(page)).toHaveAttribute('aria-checked', 'true');
        await expect(ayar).toBeVisible();

        await ayar.click();
        const dlg = page.locator('dialog.ogr-pencere[open]');
        await expect(dlg.getByRole('heading', { name: 'Öğretmen ayarları' })).toBeVisible();
        await expect(dlg.getByRole('heading', { name: 'Öğrenci bağlantıları' })).toBeVisible();
        const rows = dlg.locator('.ogr-satir');
        await expect(rows).toHaveCount(DATA.shelves.length);
        for (const s of DATA.shelves) {
            const row = dlg.locator(`.ogr-satir[data-raf="${s.id}"]`);
            await expect(row.locator('.ogr-satir-ad')).toContainText(s.label);
            await expect(row.locator('.ogr-satir-ad')).toContainText(`${s.yas} yaş`);
            await expect(row.locator('a.ogr-satir-url')).toHaveAttribute('href', `${baseURL}/${s.yol}/`);
            const btn = row.getByRole('button', { name: `${s.label} bağlantısını kopyala` });
            await btn.click();
            await expect(btn).toHaveText('Kopyalandı');
            expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}/${s.yol}/`);
            await expect(dlg.getByRole('status')).toHaveText(`${s.label} bağlantısı kopyalandı.`);
        }
        // Geri bildirim geçicidir: düğme "Kopyala"ya döner
        await expect(rows.first().locator('.ogr-kopyala')).toHaveText('Kopyala', { timeout: 4000 });

        await dlg.getByRole('button', { name: 'Kapat' }).click();
        await expect(page.locator('dialog.ogr-pencere[open]')).toHaveCount(0);
        // Safari: bkz. "8) Öğretmen şifresi". Fareyle açılınca odağın pencerede kalmadığı, klavyeyle açılınca düğmeye döndüğü ölçülür
        if (browserName === 'webkit') await expect.poll(() => page.evaluate(() => !document.activeElement.closest('dialog'))).toBe(true);
        else await expect(ayar).toBeFocused();
        await ayar.focus();
        await page.keyboard.press('Enter');
        await expect(dlg).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.ogr-pencere[open]')).toHaveCount(0);
        await expect(ayar, 'klavyeyle açan öğretmenin odağı düğmeye döner').toBeFocused();
        // Öğretmen görünümü kapanınca düğme de gider
        await teacherSwitch(page).click();
        await expect(ayar).toBeHidden();
        errors.assertClean();
    });

    test('yaş sayfasında da çalışır: bağlantılar kökten kurulur (/anaokulu/anaokulu/ değil)', async ({ page, baseURL, errors }) => {
        await page.goto('/3-4-sinif/');
        await expect(page.locator('#hub')).toBeVisible();
        await teacherSwitch(page).click();
        await page.getByRole('button', { name: 'Öğretmen ayarları' }).click();
        const hrefs = await page.locator('dialog.ogr-pencere[open] a.ogr-satir-url').evaluateAll((els) => els.map((a) => a.href));
        expect(hrefs).toEqual(DATA.shelves.map((s) => `${baseURL}/${s.yol}/`));
        errors.assertClean();
    });

    test.describe('320 px telefon', () => {
        test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
        test('pencere sığar: yatay taşma yok, kopyala düğmeleri ≥ 44 px, adres taşmadan kırılır', async ({ page, errors }) => {
            await openHub(page);
            await teacherSwitch(page).click();
            await page.locator('#btn-ogretmen-ayar').click();
            await expect(page.locator('dialog.ogr-pencere[open] .ogr-satir').first()).toBeVisible();
            const m = await page.evaluate(() => {
                const d = document.querySelector('dialog.ogr-pencere[open]');
                const kart = d.querySelector('.ogr-kart').getBoundingClientRect();
                return {
                    sol: kart.left, sag: kart.right, vw: window.innerWidth, yatay: d.scrollWidth - d.clientWidth,
                    dugme: Array.from(d.querySelectorAll('.ogr-kopyala')).map((b) => b.getBoundingClientRect().height),
                    adres: Array.from(d.querySelectorAll('.ogr-satir-url')).map((a) => a.getBoundingClientRect().right),
                };
            });
            expect(m.sol).toBeGreaterThanOrEqual(0);
            expect(m.sag).toBeLessThanOrEqual(m.vw);
            expect(m.yatay).toBeLessThanOrEqual(0);
            for (const h of m.dugme) expect(h).toBeGreaterThanOrEqual(44);
            for (const r of m.adres) expect(r).toBeLessThanOrEqual(m.sag);
            errors.assertClean();
        });
    });
});

// Yönetim paneli: şifre kartı. Sahte Firebase'de yönetici oturumu açık; yazılanlar window.__yazilan'da toplanır
// (canlı RTDB'ye dokunulmaz). Kayıt şifrenin kendisini DEĞİL türevini taşımalı; türev Node crypto ile doğrulanır.
function adminStub(adminConfig) {
    return `(() => {
        const ADMIN = ${JSON.stringify(adminConfig)};
        const yazilan = (window.__yazilan = []);
        const ref = (p) => ({
            on(ev, cb) { if (p === 'adminConfig') setTimeout(() => cb({ val: () => ADMIN }), 0); },
            off() {}, once() { return Promise.resolve({ val: () => null }); },
            set(v) { yazilan.push([p, v]); return Promise.resolve(); },
            remove() { yazilan.push([p, null]); return Promise.resolve(); },
            child(k) { return ref(p + '/' + k); },
        });
        const auth = () => ({
            onAuthStateChanged(cb) { setTimeout(() => cb({ email: 'admin@bilnetoyun.com' }), 0); },
            signOut() { return Promise.resolve(); }, signInWithEmailAndPassword() { return Promise.resolve(); },
        });
        const database = () => ({ ref });
        database.ServerValue = { TIMESTAMP: { '.sv': 'timestamp' } };
        window.firebase = { initializeApp() {}, database, auth };
    })();`;
}

test.describe('10) Yönetim paneli: öğretmen görünümü şifresi', () => {
    test.use({ firebaseMode: 'none' });

    test('kısa ya da boşluklu şifre reddedilir; geçerli şifre /adminConfig/teacher\'a türev olarak yazılır (şifrenin kendisi yazılmaz)', async ({ page, context, errors }) => {
        await context.addInitScript(adminStub({}));
        await page.goto('/admin.html');
        await expect(page.locator('#panel-view')).toBeVisible();
        await expect(page.locator('#teacher-state')).toHaveText('Şifre yok. Öğretmen görünümünü herkes açabilir.');
        await expect(page.locator('#teacher-clear')).toBeDisabled();

        await page.locator('#teacher-pw').fill('abc');
        await page.locator('#teacher-save').click();
        await expect(page.locator('#teacher-err')).toHaveText('Şifre en az 6 karakter olmalı.');
        await page.locator('#teacher-pw').fill('  bosluklu ');
        await page.locator('#teacher-save').click();
        await expect(page.locator('#teacher-err')).toHaveText('Şifrenin başında ya da sonunda boşluk olmasın.');
        expect(await page.evaluate(() => window.__yazilan.length)).toBe(0);

        const YENI = 'Yeni-Şifre-77';
        await page.locator('#teacher-pw').fill(YENI);
        await page.locator('#teacher-save').click();
        await expect(page.locator('#toast')).toHaveText('Öğretmen şifresi kaydedildi.');
        await expect(page.locator('#teacher-pw')).toHaveValue('');
        const [yol, kayit] = await page.evaluate(() => window.__yazilan[0]);
        expect(yol).toBe('adminConfig/teacher');
        expect(Object.keys(kayit).sort()).toEqual(['alg', 'at', 'hash', 'iter', 'salt', 'v']);
        expect(kayit.alg).toBe('PBKDF2-SHA256');
        expect(kayit.iter).toBeGreaterThanOrEqual(100000);
        expect(JSON.stringify(kayit)).not.toContain(YENI);
        const beklenen = crypto.pbkdf2Sync(Buffer.from(YENI.normalize('NFC'), 'utf8'), Buffer.from(kayit.salt, 'base64'), kayit.iter, 32, 'sha256').toString('base64');
        expect(kayit.hash).toBe(beklenen);
        errors.assertClean();
    });

    test('şifre ayarlıyken durum yazısı ve "Şifreyi Kaldır": /adminConfig/teacher silinir', async ({ page, context, errors }) => {
        await context.addInitScript(adminStub({ teacher: TEACHER }));
        page.on('dialog', (d) => d.accept());
        await page.goto('/admin.html');
        await expect(page.locator('#panel-view')).toBeVisible();
        await expect(page.locator('#teacher-state')).toContainText('Şifre ayarlı');
        await expect(page.locator('#teacher-state')).toContainText('Öğretmen görünümü şifreyle açılıyor.');
        await page.locator('#teacher-clear').click();
        await expect(page.locator('#toast')).toHaveText('Öğretmen şifresi kaldırıldı.');
        expect(await page.evaluate(() => window.__yazilan)).toEqual([['adminConfig/teacher', null]]);
        errors.assertClean();
    });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Bildirimin gösterildiği andaki kutusu. 3,2 sn'lik gizleme zamanlayıcısına ve geçiş süresine bağlı kalmamak için tek bir
// eşzamanlı adımda ölçülür: geçiş kapatılır, .show eklenir, kutu okunur, her şey eski hâline döner.
function bildirimKutusu(page) {
    return page.evaluate(() => {
        const t = document.getElementById('meta-toast');
        const gosterimde = t.classList.contains('show');
        t.style.transition = 'none';
        t.classList.add('show');
        const r = t.getBoundingClientRect();
        const kutu = (q) => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; const k = e.getBoundingClientRect(); return { ust: k.top, alt: k.bottom, sol: k.left, sag: k.right }; };
        const o = { ust: r.top, alt: r.bottom, sol: r.left, sag: r.right, yuk: r.height, W: innerWidth, H: innerHeight,
            metin: t.textContent, tiklanir: getComputedStyle(t).pointerEvents !== 'none',
            cubuk: kutu('#game-toolbar'), panel: kutu('.dd-panel'), klavye: kutu('.dd-klavye') };
        if (!gosterimde) t.classList.remove('show');
        t.style.transition = '';
        return o;
    });
}
const kesisir = (a, b) => !!a && !!b && a.sol < b.sag && b.sol < a.sag && a.ust < b.alt && b.ust < a.alt;

test.describe('11) Jeton bildirimi (#meta-toast): hub\'da altta, oyun açıkken üstte', () => {
    test('hub\'da ekranın altında; oyun açılınca araç çubuğunun üstüne taşınır, kelime panosunu örtmez; hub\'a dönünce yine altta', async ({ page, errors }) => {
        await openHub(page);
        await expect(page.locator('#meta-toast')).toHaveText(/Günlük giriş/);        // günün ilk girişi: bildirim gerçekten tetiklendi
        const hub = await bildirimKutusu(page);
        expect(hub.ust, 'hub\'da alt yarıda').toBeGreaterThan(hub.H / 2);
        expect(Math.abs(hub.H - hub.alt - 26), 'hub\'da alttan 26 px').toBeLessThanOrEqual(1);

        await page.locator('#hub-grid .raf[data-yeni] .game-card[data-game="donanim-dagi"]').click();
        await expect(page.locator('#game-area .dd-kelime[data-kelime]')).toBeVisible();
        const oyun = await bildirimKutusu(page);
        expect(oyun.ust, 'oyunda üstte').toBeGreaterThanOrEqual(0);
        expect(oyun.ust).toBeLessThanOrEqual(16);
        expect(oyun.alt, 'tek satır: araç çubuğunun içinde kalır').toBeLessThanOrEqual(oyun.cubuk.alt);
        expect(oyun.panel, 'kelime panosu ekranda').not.toBeNull();
        expect(kesisir(oyun, oyun.panel), 'kelime panosunu örtmez').toBe(false);
        expect(oyun.tiklanir, 'altındaki düğmeler tıklanabilir kalır').toBe(false);

        await backToHub(page);                                                       // #game-home bildirimin altında kalsa da çalışır
        const yine = await bildirimKutusu(page);
        expect(Math.abs(yine.H - yine.alt - 26), 'hub\'a dönünce yine altta').toBeLessThanOrEqual(1);
        errors.assertClean();
    });

    test.describe('telefon (390 px, dokunmatik), doğrudan bağlantı', () => {
        test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
        test('?oyun= ile açılan oyunda "Günlük giriş" bildirimi üstte: kelime panosunu ve ekran klavyesini örtmez, ekrana sığar', async ({ page, errors }) => {
            await page.goto('/?oyun=donanim-dagi');
            await expect(page.locator('#game-area .dd-kelime[data-kelime]')).toBeVisible();
            await expect(page.locator('#meta-toast')).toHaveText(/Günlük giriş/);    // bu yüklemede tetiklendi (oyun görünümünde)
            const o = await bildirimKutusu(page);
            expect(o.klavye, 'dokunmatikte ekran klavyesi açık').not.toBeNull();
            expect(o.ust).toBeGreaterThanOrEqual(0);
            expect(o.ust).toBeLessThanOrEqual(16);
            expect(o.alt, 'üst yarıda').toBeLessThan(o.H / 2);
            expect(o.sol, 'ekrana sığar (sol)').toBeGreaterThanOrEqual(0);
            expect(o.sag, 'ekrana sığar (sağ)').toBeLessThanOrEqual(o.W);
            expect(kesisir(o, o.panel), 'kelime panosunu örtmez').toBe(false);
            expect(kesisir(o, o.klavye), 'ekran klavyesini örtmez').toBe(false);
            errors.assertClean();
        });
    });
});

// ── 12) Yaş sayfası tam ekranı (js/tam-ekran.js): çıkış yalnız Esc ──
/* global TamEkran */
// Başsız Chromium'da tarayıcının kendi Esc / F11 işleyişi yok (CDP tuşu yalnız sayfaya gider): burada sayfa kodunun
// davranışı denenir. Gerçek pencere tuşlarıyla (tek Esc: hub, oyun, çerçeve, yüklenirken, sayfa donmuşken; F11, F5,
// Ctrl+R/W/T/N, Alt+Sol, Alt+F4, kilitli tuşlar) 22 Ara 2026'da Chrome 159 ve Edge 159'da ayrı masaüstünde denendi.
const KILIT_KAYDI = () => {
    window.__yerliCik = Document.prototype.exitFullscreen;      // tarayıcının kendi çıkışı (sayfa kodu izlenmeden)
    window.__once = [];                                          // TamEkran'dan önceki dinleyici: her tuşu görür
    window.addEventListener('keydown', (e) => window.__once.push(e), true);
    window.__kilit = [];
    const K = window.Keyboard && Keyboard.prototype;
    if (K && K.lock) {
        const asil = K.lock;
        K.lock = function (...a) { window.__kilit.push(a.length ? a[0] : 'hepsi'); return asil.apply(this, a); };
    }
};
const tamEkran = (page) => page.evaluate(() => ({
    fs: document.fullscreenElement === document.documentElement ? 'html' : (document.fullscreenElement ? document.fullscreenElement.tagName : null),
    zorunlu: TamEkran.zorunlu(),
    sinif: document.documentElement.classList.contains('tam-ekran-kipi'),
    kilit: (window.__kilit || []).slice(),
}));
const fsBekle = (page, deger) => expect.poll(async () => (await tamEkran(page)).fs, { timeout: 5000 }).toBe(deger);
// Asıl tuş basışı (isTrusted): tarayıcı işlemi engellendi mi, oyunun dinleyicisine ulaştı mı? hedef: sayfa ya da çerçeve
async function tusDene(page, hedef, tus) {
    await hedef.evaluate(() => {
        window.__once.length = 0;
        window.__oyun = [];
        if (!window.__oyunDinler) { window.__oyunDinler = true; window.addEventListener('keydown', (e) => window.__oyun.push(e.code), true); }
    });
    await page.keyboard.press(tus);
    return hedef.evaluate(() => {
        const e = window.__once[window.__once.length - 1];
        return { basildi: e ? e.code : null, engellendi: !!e && e.defaultPrevented, oyuna: !!e && window.__oyun.includes(e.code) };
    });
}
const tarayiciCikardi = (page) => page.evaluate(() => { window.__yerliCik.call(document); });
async function yasSayfasiTamEkran(page, context) {
    await context.addInitScript(KILIT_KAYDI);
    await page.goto('/1-2-sinif/');
    await expect(page.locator('#hub-grid .game-card[data-game="harf-tanima"]')).toBeVisible();
    const once = await tamEkran(page);
    expect(once.fs, 'kullanıcı hareketi olmadan tam ekran açılamaz').toBeNull();
    expect(once.zorunlu).toBe(true);
    await page.locator('#hub-grid .game-card[data-game="harf-tanima"]').click();
    await expect(page.locator('#game-container')).toBeVisible();
    await fsBekle(page, 'html');
}

test.describe('12) Yaş sayfası tam ekranı (çıkış yalnız Esc)', () => {
    test('ana sayfa (/): tam ekran kipi yok; kart tıklaması tam ekran açmaz', async ({ page, context, errors }) => {
        await context.addInitScript(KILIT_KAYDI);
        await openHub(page);
        await page.locator('#hub-grid .game-card[data-game="harf-tanima"]').first().click();
        await expect(page.locator('#game-container')).toBeVisible();
        await page.waitForTimeout(300);
        expect(await tamEkran(page)).toEqual({ fs: null, zorunlu: false, sinif: false, kilit: [] });
        errors.assertClean();
    });

    test('/1-2-sinif/: ilk tıklamada tam ekran + Esc dışındaki tuşlar kilitli; oyunun tam ekran düğmesi, hub\'a dönüş ve geri tuşu tam ekranı bırakmaz', async ({ page, context, errors, browserName }) => {
        await yasSayfasiTamEkran(page, context);
        const d = await tamEkran(page);
        if (browserName === 'webkit') expect(d.kilit, 'Safari\'de klavye kilidi yok: istenmez, tam ekran yine çalışır').toEqual([]);
        else {
            expect(d.kilit, 'bir kez kilitlenir').toHaveLength(1);
            expect(d.kilit[0]).toEqual(expect.arrayContaining(['F11', 'F5', 'MetaLeft', 'Tab', 'AltLeft', 'KeyW', 'ArrowLeft']));
            expect(d.kilit[0], 'Esc kilitlenirse tarayıcı tek basışta çıkarmaz').not.toContain('Escape');
        }
        await expect.poll(async () => (await tamEkran(page)).sinif, 'sınıf fullscreenchange olayıyla gelir').toBe(true);
        expect(await page.evaluate(() => document.documentElement.style.overscrollBehaviorX)).toBe('none');

        // Oyun çubuğundaki tam ekran düğmesi yalnız CSS büyütmesi yapar
        await page.locator('#game-fullscreen').click();
        await expect(page.locator('#game-container')).toHaveClass(/is-fullscreen/);
        await page.locator('#game-fullscreen').click();
        await expect(page.locator('#game-container')).not.toHaveClass(/is-fullscreen/);
        expect((await tamEkran(page)).fs).toBe('html');

        await backToHub(page);
        await page.waitForTimeout(300);
        expect((await tamEkran(page)).fs, 'hub\'a dönüş tam ekrandan çıkmaz').toBe('html');

        // Geri: geçmiş tuzağı aynı belgede tutar
        expect(await page.evaluate(() => !!(history.state && history.state.bilnetTamEkran))).toBe(true);
        await page.evaluate(() => history.back());
        await page.waitForTimeout(400);
        expect(new URL(page.url()).pathname).toBe('/1-2-sinif/');
        expect((await tamEkran(page)).fs).toBe('html');
        errors.assertClean();
    });

    const KILITLI = ['Tab', 'Shift+Tab', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'ContextMenu', 'CapsLock', 'Control', 'Alt', 'Meta',
        'F1', 'F3', 'F5', 'F6', 'F7', 'F10', 'F11', 'F12', 'Control+KeyR', 'Control+KeyW', 'Control+KeyT', 'Control+KeyN', 'Control+KeyP',
        'Control+KeyF', 'Control+KeyA', 'Control+Shift+KeyI', 'Control+NumpadAdd', 'Alt+ArrowLeft', 'Alt+KeyD', 'Meta+KeyD'];
    const ACIK = ['KeyA', 'KeyP', 'Digit5', 'Semicolon', 'Quote', 'BracketLeft', 'Comma', 'Slash', 'Shift+KeyA', 'ArrowLeft', 'ArrowUp', 'Space', 'Backspace', 'Enter', 'Numpad4', 'NumpadAdd', 'Shift'];

    test('tam ekranda yalnız oyun tuşları çalışır (sayfada ve oyun çerçevesinde); kapatırken "ayrılsın mı" sorulur; Esc\'den sonra hepsi açılır', async ({ page, context, errors }) => {
        test.setTimeout(60000);
        await yasSayfasiTamEkran(page, context);
        await page.locator('#game-area').evaluate((el) => { el.tabIndex = -1; el.focus(); });     // Boşluk / Enter bir düğmeye basmasın
        for (const k of KILITLI) expect(await tusDene(page, page, k), k).toMatchObject({ engellendi: true, oyuna: false });
        for (const k of ACIK) expect((await tusDene(page, page, k)).oyuna, k).toBe(true);
        expect((await tamEkran(page)).fs).toBe('html');
        const kapat = () => page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
        expect(await kapat(), 'tam ekrandayken kapatma sorulur').toBe(true);

        await backToHub(page);
        await page.locator('#hub-grid .game-card[data-game="ritim-kosusu"]').click();
        await page.frameLocator('#game-area iframe').locator('body').waitFor();
        const fr = page.frames().find((f) => /ritim-kosusu/.test(f.url()));
        await fr.waitForFunction(() => window.__bilnetTamEkran);
        await fr.evaluate(() => { const b = document.createElement('div'); b.tabIndex = -1; document.body.append(b); window.focus(); b.focus(); });
        for (const k of ['Tab', 'F5', 'F11', 'Delete', 'Control+KeyR', 'Alt+ArrowLeft', 'Meta']) expect(await tusDene(page, fr, k), 'çerçeve ' + k).toMatchObject({ engellendi: true, oyuna: false });
        for (const k of ['KeyA', 'ArrowUp', 'KeyP']) expect((await tusDene(page, fr, k)).oyuna, 'çerçeve ' + k).toBe(true);

        await page.keyboard.press('Escape');
        await fsBekle(page, null);
        await expect.poll(async () => (await tamEkran(page)).zorunlu).toBe(false);
        for (const k of ['Tab', 'F6', 'Delete', 'KeyA']) expect(await tusDene(page, fr, k), 'Esc sonrası ' + k).toMatchObject({ engellendi: false, oyuna: true });
        errors.assertClean();
    });

    test('oyuna özgü tuşlar: Tetris\'te Ctrl, Zindan Okçusu\'nda Tab açık; başka oyunda kapalı', async ({ page, context, errors }) => {
        await context.addInitScript(KILIT_KAYDI);
        await page.goto('/3-4-sinif/?oyun=tetris');
        await expect(page.locator('body')).toHaveAttribute('data-active-game', 'tetris');
        await expect(page.locator('#game-area .game-loading')).toHaveCount(0);
        await page.locator('#game-area').click({ position: { x: 5, y: 5 } });
        await fsBekle(page, 'html');
        expect((await tusDene(page, page, 'Control')).oyuna, 'Tetris: Ctrl ters döndürür').toBe(true);
        expect((await tusDene(page, page, 'Control+ArrowLeft')).oyuna, 'Ctrl basılıyken ok').toBe(true);
        expect(await tusDene(page, page, 'Control+KeyR')).toMatchObject({ engellendi: true, oyuna: false });
        expect(await tusDene(page, page, 'Tab')).toMatchObject({ engellendi: true, oyuna: false });
        await backToHub(page);

        await page.locator('#hub-grid .game-card[data-game="zindan-okcusu"]').first().click();
        await page.frameLocator('#game-area iframe').locator('body').waitFor();
        const fr = page.frames().find((f) => /zindan-okcusu/.test(f.url()));
        await fr.waitForFunction(() => window.__bilnetTamEkran);
        await fr.evaluate(() => window.focus());
        await page.locator('#game-area iframe').click({ position: { x: 5, y: 5 } });
        expect((await tusDene(page, fr, 'Tab')).oyuna, 'Zindan: Tab beceri paneli').toBe(true);
        expect(await tusDene(page, fr, 'Control')).toMatchObject({ engellendi: true, oyuna: false });
        errors.assertClean();
    });

    test('sağ tık menüsü sayfada ve oyun çerçevesinde açılmaz, oyunun kendi dinleyicisi çalışır; ana sayfada ve Esc\'den sonra açılır', async ({ page, context, errors }) => {
        const sagTik = async (hedef, konum) => {
            await hedef.evaluate(() => { window.__menu = null; if (!window.__menuDinler) { window.__menuDinler = true; window.addEventListener('contextmenu', (e) => { window.__menu = e.defaultPrevented; }); } });
            await page.mouse.click(konum.x, konum.y, { button: 'right' });
            await expect.poll(() => hedef.evaluate(() => window.__menu), 'olay oyuna ulaşır').not.toBeNull();
            return hedef.evaluate(() => window.__menu);
        };
        await openHub(page);
        expect(await sagTik(page, { x: 5, y: 400 }), 'ana sayfa: menü açık').toBe(false);

        await yasSayfasiTamEkran(page, context);
        await backToHub(page);
        expect(await sagTik(page, { x: 5, y: 400 }), 'yaş sayfası').toBe(true);
        await page.locator('#hub-grid .game-card[data-game="ritim-kosusu"]').click();
        await page.frameLocator('#game-area iframe').locator('body').waitFor();
        const fr = page.frames().find((f) => /ritim-kosusu/.test(f.url()));
        await fr.waitForFunction(() => window.__bilnetTamEkran);
        const k = await page.locator('#game-area iframe').boundingBox();
        const orta = { x: k.x + 8, y: k.y + k.height / 2 };
        expect(await sagTik(fr, orta), 'oyun çerçevesi').toBe(true);

        await page.keyboard.press('Escape');
        await expect.poll(async () => (await tamEkran(page)).zorunlu).toBe(false);
        expect(await sagTik(fr, orta), 'Esc\'den sonra').toBe(false);
        errors.assertClean();
    });

    test('sayfanın kendi kodu tam ekranı düşürürse hemen geri açılır; oyunun kendi tam ekranı (iframe) kapanınca sayfa tam ekranına döner', async ({ page, context, errors, browserName }) => {
        // Ekran kartsız WebKit bu oyunu tam ekranda saniyede bir kare çizer: Playwright'ın "düğme durdu mu" beklemesi bitmez, tık yine gerçektir
        const tik = { force: browserName === 'webkit' };
        test.slow(browserName === 'webkit');
        await yasSayfasiTamEkran(page, context);
        await backToHub(page);
        await page.evaluate(() => {
            const b = document.createElement('button');
            b.id = 'cik-dene';
            b.textContent = 'çık';
            b.style.cssText = 'position:fixed;left:10px;top:10px;z-index:99999;width:80px;height:40px';
            b.onclick = () => document.exitFullscreen();
            document.body.appendChild(b);
        });
        await page.locator('#cik-dene').click();
        await expect.poll(async () => (await tamEkran(page)).fs, { timeout: 5000 }).toBe('html');
        expect((await tamEkran(page)).zorunlu).toBe(true);

        // Ritim Koşusu iframe'i: oyunun kendi tam ekran düğmesinin mantığı (aç / kapat)
        await page.locator('#hub-grid .game-card[data-game="ritim-kosusu"]').click();
        const cerceve = page.frameLocator('#game-area iframe');
        await cerceve.locator('body').waitFor();
        const fr = page.frames().find((f) => /ritim-kosusu/.test(f.url()));
        await fr.evaluate(() => {
            const b = document.createElement('button');
            b.id = 'tam-dene';
            b.textContent = 'tam';
            b.style.cssText = 'position:fixed;left:10px;top:10px;z-index:99999;width:80px;height:40px';
            b.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); };
            document.body.appendChild(b);
        });
        await cerceve.locator('#tam-dene').click(tik);
        await fsBekle(page, 'IFRAME');
        await cerceve.locator('#tam-dene').click(tik);
        await fsBekle(page, 'html');
        expect((await tamEkran(page)).zorunlu).toBe(true);
        errors.assertClean();
    });

    test('bağlantılar: altbilgideki ?oyun= oyunu sayfada açar; sayfadan ayrılan bağlantı (Hakkında, dış site) engellenir', async ({ page, context, errors }) => {
        await yasSayfasiTamEkran(page, context);
        await backToHub(page);
        await page.locator('a[href="/1-2-sinif/?oyun=klavye-kasifi"]').first().click();
        await expect(page.locator('#game-container')).toBeVisible();
        expect(await page.evaluate(() => document.body.dataset.activeGame)).toBe('klavye-kasifi');
        expect(new URL(page.url()).pathname).toBe('/1-2-sinif/');
        await backToHub(page);

        await page.locator('#hub-footer a[href="/hakkinda/"]').click();
        await page.locator('#hub a[href^="https://"]').first().click();
        await page.waitForTimeout(500);
        expect(new URL(page.url()).pathname, 'sayfadan ayrılmadı').toBe('/1-2-sinif/');
        expect(context.pages(), 'yeni sekme açılmadı').toHaveLength(1);
        expect((await tamEkran(page)).fs).toBe('html');
        errors.assertClean();
    });

    test('Esc: tek kısa basış çıkarır ve bu açılışta bir daha zorlanmaz', async ({ page, context, errors }) => {
        await yasSayfasiTamEkran(page, context);
        await backToHub(page);
        await page.keyboard.press('Escape');
        await fsBekle(page, null);
        // fullscreenElement, fullscreenchange olayından önce boşalabilir: bırakmayı ayrıca bekle
        await expect.poll(async () => (await tamEkran(page)).zorunlu).toBe(false);
        expect(await tamEkran(page)).toMatchObject({ fs: null, zorunlu: false, sinif: false });
        expect(await page.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), 'çıktıktan sonra kapatma sorulmaz').toBe(false);

        await page.locator('#hub-grid .game-card[data-game="harf-tanima"]').click();
        await expect(page.locator('#game-container')).toBeVisible();
        await page.waitForTimeout(400);
        expect((await tamEkran(page)).fs, 'Esc\'den sonra tıklama tam ekranı yeniden açmaz').toBeNull();
        errors.assertClean();
    });

    test('Esc\'yi tarayıcı işlerse (sayfa tuşu görmez) çıkış sayılır; tıklamanın hemen ardından da', async ({ page, context, errors }) => {
        await yasSayfasiTamEkran(page, context);
        await backToHub(page);
        await page.mouse.click(5, 400);
        await tarayiciCikardi(page);
        await fsBekle(page, null);
        await expect.poll(async () => (await tamEkran(page)).zorunlu).toBe(false);
        await page.waitForTimeout(400);
        expect((await tamEkran(page)).fs, 'geri açılmaz').toBeNull();
        errors.assertClean();
    });

    test.describe('dokunmatik (telefon / tablet, Esc tuşu yok)', () => {
        // Playwright WebKit'in telefon öykünmesinde tam ekran hiç yok (iPhone gibi). Tam ekranı olan dokunmatik Safari iPad'dir: orada öykünme kapalı
        test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: async ({ browserName }, kullan) => { await kullan(browserName !== 'webkit'); } });
        test('geri hareketi vb. ile düşen tam ekran bir sonraki dokunuşta geri gelir', async ({ page, context, errors, browserName }) => {
            // Bilinen kusur: Safari ilk isteği verince dokunuşu harcanmış saymaz, js/tam-ekran.js aynı dokunuşta ikinci kez ister ve ikisi birbirini
            // düşürür. Orada düzelince bu satır kırmızıya döner: silinir.
            test.fail(browserName === 'webkit', 'js/tam-ekran.js: tek dokunuşta iki tam ekran isteği');
            await context.addInitScript(KILIT_KAYDI);
            // Telefon tarayıcılarında Keyboard Lock yok (başsız Chromium'un telefon öykünmesinde kalıyor)
            await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'keyboard', { configurable: true, get: () => undefined }));
            await page.goto('/1-2-sinif/');
            const kart = page.locator('#hub-grid .game-card[data-game="harf-tanima"]');
            await expect(kart).toBeVisible();
            expect(await page.evaluate(() => matchMedia('(any-pointer: fine)').matches), 'fare yok sayılır').toBe(false);
            await kart.tap();
            await fsBekle(page, 'html');
            await backToHub(page);
            await tarayiciCikardi(page);
            await fsBekle(page, null);
            await page.waitForTimeout(300);                               // fullscreenchange işlensin
            expect((await tamEkran(page)).zorunlu, 'dokunmatikte çıkış kalıcı değil').toBe(true);
            await page.locator('#hub-grid .game-card').first().tap();
            await fsBekle(page, 'html');
            errors.assertClean();
        });

        test('dokunmatik tahta (fare yok, klavye kilidi var): Esc çıkarır, dokunuş geri açmaz', async ({ page, context, errors, browserName }) => {
            test.skip(browserName === 'webkit', 'Safari\'de klavye kilidi yok: bu cihaz yalnız Chrome / Edge\'de var');
            await context.addInitScript(KILIT_KAYDI);
            await page.goto('/1-2-sinif/');
            expect(await page.evaluate(() => typeof navigator.keyboard.lock)).toBe('function');
            const kart = page.locator('#hub-grid .game-card[data-game="harf-tanima"]');
            await kart.tap();
            await fsBekle(page, 'html');
            await backToHub(page);
            await tarayiciCikardi(page);
            await expect.poll(async () => (await tamEkran(page)).zorunlu).toBe(false);
            await kart.tap();
            await page.waitForTimeout(400);
            expect((await tamEkran(page)).fs).toBeNull();
            errors.assertClean();
        });
    });
});
