/* ============================================
   Hafıza Kartları (Ağaç Apartmanı) testleri — kurallar tarayıcısız: tests/hafiza-kartlari-motor.mjs
   --------------------------------------------
   1) On bölüm gerçek girişle baştan sona (fare / dokunma / klavye): kusursuz oynayış 3 yıldız, bölüm arasında pencere yok.
   2) Eşleşmeyen kapı kendiliğinden kapanır, üçüncü kapı boşa gitmez, unutulan sayılır, yardım parlar, çift dokunuş, iki parmak,
      gösteren el, erken çıkış, kaldığı bölümden sürdürme, rastgele oynayan 1 yıldız. Kapılar sitenin "N. seviye geliyor"
      yazısı kalkmadan açılmaz (o yazı alttaki komşuları örtüyordu).
   3) Resimler: her komşu tabloda, benzerler birbirinden, gölgeler gölgelerden ayırt edilir; resim inmezse de oynanır.
   4) On dört boyda sığma, dokunma yeri, geniş yazı, geç gelen ses düğmesi, dönen ekran.
   Kapının ardındaki komşu ekrandan okunur: resmin data-kim'i.
   Çalıştırma: PORT=5660 npx playwright test tests/hafiza-kartlari.spec.js
   ============================================ */
/* global GameEngine, Progress, HafizaMotor, OyunGorsel */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const SLUG = 'hafiza-kartlari';
const { solo, online } = getActiveSlugs();

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [...solo, ...online.map((id) => 'mp:' + id)]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\/|firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (w) => w.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect(h, 'konsol temiz').toEqual([]);
    }, { auto: true }],
});

const KAPI = '.hk-kapi', kapi = (page, i) => page.locator(KAPI).nth(i);
// Açılıştaki gösteri bitti, bütün kapılar kapalı
const hazir = (page) => page.waitForFunction(() => window.__gozat && !document.querySelector('.hk-kapi.acik'), null, { timeout: 20000 });
async function izle(page) {
    await page.evaluate(() => {
        window.__gozat = false;
        clearInterval(window.__iz);
        window.__iz = setInterval(() => { if (document.querySelector('.hk-kapi.acik')) { window.__gozat = true; clearInterval(window.__iz); } }, 20);
    });
}
async function ac(page, bolum = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator(KAPI).first()).toBeVisible({ timeout: 20000 });
    await bolumAc(page, bolum);
}
async function bolumAc(page, n) {
    await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), n);
    await izle(page);
    await hazir(page);
}
const ciftler = (page) => page.evaluate(() => {
    const G = {};
    document.querySelectorAll('.hk-kapi').forEach((b, i) => { const k = b.querySelector('.hk-komsu').dataset.kim; (G[k] = G[k] || []).push(i); });
    return Object.values(G);
});
const puan = (page) => page.evaluate(() => ({ ...GameEngine.getScore(), seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const yildiz = (page, n) => page.evaluate((b) => Progress.getLevelStars('hafiza-kartlari', b), n);
const orta = async (page, i) => { const k = await kapi(page, i).boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2, k }; };
const tikla = async (page, i) => { const o = await orta(page, i); await page.mouse.click(o.x, o.y); };
const dokun = async (page, i) => { const o = await orta(page, i); await page.touchscreen.tap(o.x, o.y); };
// Gösteren elin parmak ucu hangi kapının içinde (el gizliyse -1)
const elKapi = (page) => page.evaluate(() => {
    const e = document.querySelector('.hk-el'), k = document.querySelector('.hk-kap').getBoundingClientRect(), x = parseFloat(e.style.left) + k.left, y = parseFloat(e.style.top) + k.top;
    return e.hidden ? -1 : [...document.querySelectorAll('.hk-kapi')].findIndex((b) => { const r = b.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; });
});
const bulunan = (page) => page.locator('.hk-kapi.bulundu').count();

// Kapıların yerini açılışta ezberleyen çocuk
async function oyna(page, bas) {
    const C = await ciftler(page);
    let n = 0;
    for (const [a, b] of C) {
        await bas(a); await expect(kapi(page, a)).toHaveClass(/acik/);
        await bas(b);
        n += 2;
        await expect.poll(() => bulunan(page), { timeout: 6000 }).toBe(n);
    }
    return C.length;
}

test.describe('baştan sona gerçek giriş', () => {
    for (let no = 1; no <= 10; no++) {
        test(`${no}. bölüm fareyle kusursuz: 3 yıldız, ${no < 10 ? 'sıradaki kendi başlar' : 'pencere açılır'}`, async ({ page }) => {
            test.setTimeout(120000);
            await ac(page, no);
            const cift = await oyna(page, (i) => tikla(page, i));
            expect(await yildiz(page, no), 'yıldız gösteri sürerken yazılmış').toBe(3);
            expect(await puan(page)).toMatchObject({ correct: cift, wrong: 0, seviye: no });
            await expect(page.locator('.hk-lamba.yandi')).toHaveCount(cift);
            if (no < 10) {
                await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(no + 1);
                await expect(page.locator('#level-complete')).toBeHidden();
                await expect(page.locator('.hk-kap')).toBeVisible();
            } else await expect(page.locator('#level-complete')).toBeVisible({ timeout: 12000 });
        });
    }

    test('klavyeyle: ok tuşları, Enter ve boşluk 2. bölümü bitirir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 2);
        await expect(page.locator('.hk-kap')).toBeFocused();
        await page.keyboard.press('ArrowRight');
        const Y = await page.evaluate(() => [...document.querySelectorAll('.hk-kapi')].map((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y]; }));
        let bosluk = false;
        await oyna(page, async (hedef) => {
            for (let t = 0; t < 12; t++) {
                const i = await page.evaluate(() => Number((document.activeElement.dataset || {}).no));
                if (i === hedef) break;
                const dx = Y[hedef][0] - Y[i][0], dy = Y[hedef][1] - Y[i][1];
                await page.keyboard.press(Math.abs(dy) > 20 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft');
            }
            await expect(kapi(page, hedef)).toBeFocused();
            await page.keyboard.press((bosluk = !bosluk) ? 'Enter' : 'Space');
        });
        expect(await yildiz(page, 2)).toBe(3);
        expect((await puan(page)).wrong).toBe(0);
    });
});

test.describe('dokunmatik telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('dokunarak: 1. bölüm biter, 2. kendi başlar ve o da biter', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await oyna(page, (i) => dokun(page, i));
        await izle(page);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(2);
        await izle(page); await hazir(page);
        await oyna(page, (i) => dokun(page, i));
        expect([await yildiz(page, 1), await yildiz(page, 2)]).toEqual([3, 3]);
    });

    test('bölüm kendiliğinden geçince kapılar sitenin yazısı kalkınca açılır; beklerken dokunulan kapı aralanır', async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: 390, height: 664 });
        await ac(page);
        await oyna(page, (i) => dokun(page, i));
        await page.evaluate(() => {
            const S = window.__bildirim = { yazi: 0, ortulu: 0, acildi: 0, aralandi: null };
            setInterval(() => {
                if (GameEngine.getCurrentLevel() !== 2) return;
                if (S.aralandi === null) {                                  // yeni bölüm gelir gelmez kapalı kapıya basan çocuk
                    const b = document.querySelectorAll('.hk-kapi')[4];
                    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'touch', button: 0 }));
                    S.aralandi = b.className;
                }
                const t = document.getElementById('app-toast'), yazi = !!t && +getComputedStyle(t).opacity > 0.05, acik = document.querySelectorAll('.hk-kapi.acik').length;
                if (yazi) S.yazi++;
                if (acik) S.acildi = Math.max(S.acildi, acik);
                if (yazi && acik) S.ortulu++;
            }, 20);
        });
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(2);
        await expect.poll(() => page.evaluate(() => window.__bildirim.acildi), { timeout: 8000 }).toBe(6);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 8000 });
        const S = await page.evaluate(() => window.__bildirim);
        expect(S.yazi, 'yazı yeni bölümde de görünüyor (yoksa bu test bir şey ölçmez)').toBeGreaterThan(5);
        expect(S.ortulu, 'yazı dururken açık kapı').toBe(0);
        expect(S.aralandi).toMatch(/tikir/);
        await expect(page.locator('.hk-kapi.tikir')).toHaveCount(0);
        await oyna(page, (i) => dokun(page, i));
        expect(await yildiz(page, 2)).toBe(3);
    });

    test('her kapıya çift dokunan çocuk 3. bölümü kusursuz bitirir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 3);
        await oyna(page, async (i) => { await dokun(page, i); await page.waitForTimeout(110); await dokun(page, i); });
        expect(await puan(page)).toMatchObject({ correct: 4, wrong: 0 });
        expect(await yildiz(page, 3)).toBe(3);
    });

    test('kapının kenarını sıyıran dokunuş da açar', async ({ page }) => {
        await ac(page, 1);
        const { k } = await orta(page, 0);
        await page.touchscreen.tap(k.x - 9, k.y + k.height * 0.6);
        await expect(kapi(page, 0)).toHaveClass(/acik/);
    });

    test('24 kapı küçük telefonda (320×454) dokunarak biter', async ({ page }) => {
        test.setTimeout(150000);
        await page.setViewportSize({ width: 320, height: 454 });
        await ac(page, 10);
        await expect(page.locator(KAPI)).toHaveCount(24);
        await oyna(page, (i) => dokun(page, i));
        expect(await yildiz(page, 10)).toBe(3);
        expect((await puan(page)).wrong).toBe(0);
    });
});

test.describe('davranış', () => {
    test.describe.configure({ timeout: 90000 });              // dolu bilgisayarda WebKit 30 saniyeye sığmıyordu

    test('eşleşmeyen iki kapı en az 0,9 sn görünür, kendiliğinden kapanır; şansla açılan hata sayılmaz, unutulan sayılır', async ({ page }) => {
        await ac(page, 3);
        const [[a, a2], [b, b2], [c]] = await ciftler(page);
        await tikla(page, a); await tikla(page, b);
        const t0 = Date.now();
        await expect(kapi(page, a)).toHaveClass(/acik/); await expect(kapi(page, b)).toHaveClass(/acik/);
        await expect(kapi(page, b)).not.toHaveClass(/acik/, { timeout: 5000 });
        expect(Date.now() - t0).toBeGreaterThan(850);
        await expect(kapi(page, a)).not.toHaveClass(/acik/);
        expect(await puan(page), 'ilk açılışlar hata değil').toMatchObject({ correct: 0, wrong: 0 });
        // a ile b görüldü; b2'yi açıp a'ya gitmek: unutmak
        await tikla(page, b2); await tikla(page, a);
        await expect.poll(async () => (await puan(page)).wrong).toBe(1);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        await expect(page.locator('.parla'), 'tek unutmada yardım yok').toHaveCount(0);
        await tikla(page, a); await tikla(page, c);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        await tikla(page, b); await tikla(page, a);
        await expect.poll(async () => (await puan(page)).wrong).toBe(2);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        // İki unutmadan sonra: açılan kapının görülmüş ikizi parlar
        await tikla(page, b);
        await expect(kapi(page, b2)).toHaveClass(/parla/);
        await expect(page.locator('.parla')).toHaveCount(1);
        await tikla(page, b2);
        await expect.poll(() => bulunan(page)).toBe(2);
        await expect(page.locator('.parla')).toHaveCount(0);
        expect(a2).toBeGreaterThanOrEqual(0);
    });

    test('üçüncü kapıya dokunuş boşa gitmez: açık ikisi kapanır, o açılır; bulunan kapı açık kalır', async ({ page }) => {
        await ac(page, 3);
        const [[a, a2], [b, b2], [c, c2]] = await ciftler(page);
        await tikla(page, a); await tikla(page, b); await tikla(page, c);
        await expect(kapi(page, c)).toHaveClass(/acik/);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(1);
        // Eski kapanma saati yeni açılanı kapatmaz
        await page.waitForTimeout(1700);
        await expect(kapi(page, c)).toHaveClass(/acik/);
        await tikla(page, c2);
        await expect.poll(() => bulunan(page)).toBe(2);
        await tikla(page, c);
        await expect(kapi(page, c)).toHaveClass(/bulundu/);
        await tikla(page, a); await tikla(page, a2);
        await tikla(page, b); await tikla(page, b2);
        await expect.poll(() => bulunan(page)).toBe(6);
        expect(await puan(page)).toMatchObject({ correct: 3, wrong: 0 });
    });

    test('hızlı çocuk: çiftin ışığı yanarken sıradaki kapılara basabilir', async ({ page }) => {
        await ac(page, 3);
        for (const [a, b] of await ciftler(page)) { await tikla(page, a); await tikla(page, b); }
        await expect.poll(() => bulunan(page)).toBe(8);
        await expect.poll(async () => (await puan(page)).correct).toBe(4);
        await expect(page.locator('.hk-lamba.yandi'), 'her çiftin feneri yanar').toHaveCount(4);
        expect(await yildiz(page, 3)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(4);
    });

    test('açılış gösterisi: bütün kapılar açılır, o sırada dokunmak oyunu bozmaz', async ({ page }) => {
        await ac(page);
        // Gösteri uzatılır: yavaş bilgisayarda üç tık kapılar kapandıktan sonraya kalıyordu
        await page.evaluate(() => { HafizaMotor.gozatSure = () => 6000; GameEngine.startGame(GameEngine.getCurrentGame(), 2, true); });
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(6, { timeout: 8000 });
        const t0 = Date.now();
        await tikla(page, 0); await tikla(page, 1); await tikla(page, 2);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(6);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 15000 });
        expect(Date.now() - t0).toBeGreaterThan(1200);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await oyna(page, (i) => tikla(page, i));
        expect(await yildiz(page, 2)).toBe(3);
    });

    test('sekme gizlenip dönünce: gösteri sürüyorsa kapılar baştan gösterilir, daha başlamadıysa erken açılmaz', async ({ page }) => {
        await ac(page);
        const S = await page.evaluate(async () => {
            const uyu = (ms) => new Promise((r) => setTimeout(r, ms)), acik = () => document.querySelectorAll('.hk-kapi.acik').length;
            let gizli = false;
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => gizli });
            const gizleDon = () => [true, false].forEach((g) => { gizli = g; document.dispatchEvent(new Event('visibilitychange')); });
            window.HubToast.show('Mükemmel! 2. seviye geliyor');
            GameEngine.startGame(GameEngine.getCurrentGame(), 2, true);
            await uyu(300);
            gizleDon();
            await uyu(300);
            const erken = acik();
            while (acik() < 6) await uyu(20);
            await uyu(1200);
            gizleDon();
            const t = performance.now();
            while (acik() === 6) await uyu(20);
            return { erken, sure: performance.now() - t, normal: HafizaMotor.gozatSure(3) };
        });
        expect(S.erken, 'yazı dururken').toBe(0);
        expect(S.sure, 'dönünce baştan').toBeGreaterThan(S.normal);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        await oyna(page, (i) => tikla(page, i));
        expect(await yildiz(page, 2)).toBe(3);
    });

    test('iki parmak: duran başparmak varken öteki çalışır; iki kapıya birlikte basılınca ikisi de açılır', async ({ page }) => {
        await ac(page, 2);
        const [[a, a2], [b, b2]] = await ciftler(page);
        await page.evaluate(([i, j, k]) => {
            const at = (e, tur, id, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const q = (n) => { const e = document.querySelectorAll('.hk-kapi')[n], r = e.getBoundingClientRect(); return [e, r.left + r.width / 2, r.top + r.height / 2]; };
            const kap = document.querySelector('.hk-kap');
            at(kap, 'pointerdown', 11, 5, 700);                    // tableti tutan başparmak
            const [e, x, y] = q(i), [f, x2, y2] = q(j);
            at(e, 'pointerdown', 12, x, y); at(f, 'pointerdown', 13, x2, y2);
            at(e, 'pointerup', 12, x, y); at(f, 'pointerup', 13, x2, y2);
            at(kap, 'pointerup', 11, 5, 700);
            const [g, x3, y3] = q(k);
            at(kap, 'pointerdown', 14, 5, 700); at(g, 'pointerdown', 15, x3, y3); at(kap, 'pointerup', 14, 5, 700);
        }, [a, a2, b]);
        await expect.poll(() => bulunan(page)).toBe(2);
        await expect(kapi(page, b)).toHaveClass(/acik/);
        await tikla(page, b2);
        await expect.poll(() => bulunan(page)).toBe(4);
        expect(await puan(page)).toMatchObject({ correct: 2, wrong: 0 });
    });

    test('rastgele açan bölümü bitirir ama 1 yıldız alır', async ({ page }) => {
        test.setTimeout(120000);
        await ac(page, 2);
        const C = await ciftler(page);
        // Aklında hiçbir şey tutmayan çocuk: hep yanlış ikiliyi açar, sonra rastlantıyla bulur
        for (let n = 0; n < 6; n++) {
            await tikla(page, C[n % 3][0]); await tikla(page, C[(n + 1) % 3][1]);
            await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        }
        expect((await puan(page)).wrong).toBeGreaterThan(3);
        await oyna(page, (i) => tikla(page, i));
        expect(await yildiz(page, 2)).toBe(1);
    });

    test('erken çıkış: son ikiz açıldığı anda yıldız yazılır, bir kez', async ({ page }) => {
        await ac(page);
        await page.evaluate(() => { window.__yaz = []; const f = Progress.setLevelStars; Progress.setLevelStars = (g, l, s) => { const once = Progress.getLevelStars(g, l); f(g, l, s); if (Progress.getLevelStars(g, l) !== once) window.__yaz.push([l, s]); }; });
        const [[a, a2], [b, b2]] = await ciftler(page);
        await tikla(page, a); await tikla(page, a2); await tikla(page, b); await tikla(page, b2);
        expect(await page.evaluate(() => window.__yaz)).toEqual([[1, 3]]);
        await page.locator('.game-toolbar .toolbar-btn').first().click();
        await expect(page.locator('.hk-kap')).toHaveCount(0);
        expect(await yildiz(page, 1)).toBe(3);
        await page.waitForTimeout(3200);
        expect(await page.evaluate(() => window.__yaz.length)).toBe(1);
    });

    test('çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa 1. bölüm', async ({ page }) => {
        test.setTimeout(90000);
        const cik = async () => { await page.locator('.game-toolbar .toolbar-btn').first().click(); await expect(page.locator('.hk-kap')).toHaveCount(0); };
        const gir = async () => { await page.locator(`.continue-ray .game-card[data-game="${SLUG}"]`).click(); await expect(page.locator('.hk-kap')).toBeVisible({ timeout: 20000 }); };
        await ac(page);
        await oyna(page, (i) => tikla(page, i));
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(2);
        await cik(); await gir();
        expect(await puan(page)).toMatchObject({ seviye: 2, correct: 0, wrong: 0, durum: 'PLAYING' });
        await expect(page.locator(KAPI)).toHaveCount(6);
        await expect(page.locator('#toolbar-level .level-dot').nth(1)).toHaveClass(/active/);
        await cik();
        await page.evaluate(() => [2, 3, 5].forEach((n) => Progress.setLevelStars('hafiza-kartlari', n, 1)));
        await gir();
        expect((await puan(page)).seviye, 'arada kalan yıldızsız bölüm').toBe(4);
        await cik();
        await page.evaluate(() => [4, 6, 7, 8, 9, 10].forEach((n) => Progress.setLevelStars('hafiza-kartlari', n, 2)));
        await gir();
        expect((await puan(page)).seviye, 'hepsi bitti: baştan').toBe(1);
        expect(await yildiz(page, 1), 'yıldızlar durur').toBe(3);
    });

    test('gösteren el: ilk bölümde bir kapıyı, açılınca onun ikizini gösterir; gölge bölümünde de öğretir', async ({ page }) => {
        const ustunde = async (i) => {
            await expect(page.locator('.hk-el')).toBeVisible({ timeout: 6000 });
            await expect.poll(() => elKapi(page), { timeout: 5000 }).toBe(i);
        };
        for (const no of [1, 8]) {
            await (no === 1 ? ac(page, 1) : bolumAc(page, 8));
            await ustunde(0);
            const C = await ciftler(page), [a, b] = C.find((c) => c.includes(0));
            await tikla(page, 0);
            await expect(page.locator('.hk-el')).toBeHidden();
            await ustunde(a === 0 ? b : a);
            await tikla(page, a === 0 ? b : a);
            await expect(page.locator('.hk-el')).toBeHidden();
            await expect.poll(() => bulunan(page)).toBe(2);
        }
        await expect(page.locator('.hk-kapi.golge')).toHaveCount(8);
    });

    test('açık kapıyla bekleyen çocuk: el yalnız ikizi gösterir; 4. bölümde ikizi hiç açılmadıysa baykuş işaret eder, el çıkmaz', async ({ page }) => {
        test.setTimeout(120000);
        const isaret = () => expect(page.locator('.hk-baykus')).toHaveAttribute('data-poz', 'isaret', { timeout: 15000 });
        await ac(page, 2);
        const [[a, a2]] = await ciftler(page);
        await tikla(page, a);
        await isaret();
        expect(await elKapi(page), '2. bölüm: ikizi').toBe(a2);

        await bolumAc(page, 4);
        const [[c, c2], [d]] = await ciftler(page);
        await tikla(page, c);
        await isaret();
        expect(await elKapi(page), '4. bölüm, ikizi görülmedi').toBe(-1);
        await tikla(page, d);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(0, { timeout: 5000 });
        await tikla(page, c2);
        await expect(page.locator('.hk-baykus')).toHaveAttribute('data-poz', 'bekle', { timeout: 5000 });
        await isaret();
        expect(await elKapi(page), '4. bölüm, ikizi görüldü').toBe(c);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
    });

    test('hareket azaltılmışken el doğru kapının üstünde durur, bölüm yine biter', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ac(page);
        await expect(page.locator('.hk-el')).toBeVisible({ timeout: 6000 });
        expect(await page.locator('.hk-el').evaluate((e) => e.getAnimations().length)).toBe(0);
        await oyna(page, (i) => tikla(page, i));
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(2);
    });

    test('bölüm değişince eski iş kalmaz; dönen ekranda açık kapı ve bulunanlar korunur, gösteride de dizilir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 2);
        const [[a], [b]] = await ciftler(page);
        await tikla(page, a); await tikla(page, b);                       // kapanma saati kurulu
        await bolumAc(page, 1);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0, seviye: 1 });
        const C = await ciftler(page), sigar = () => page.evaluate(() => { const k = document.querySelector('.hk-kap').getBoundingClientRect(); return [...document.querySelectorAll('.hk-kapi')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= k.left - 1 && r.right <= k.right + 1 && r.top >= k.top - 1 && r.bottom <= k.bottom + 1; }); });
        await tikla(page, C[0][0]); await tikla(page, C[0][1]);
        await expect.poll(() => bulunan(page)).toBe(2);
        await tikla(page, C[1][0]);
        await page.setViewportSize({ width: 390, height: 780 });
        await expect.poll(sigar).toBe(true);
        await expect(page.locator('.hk-kapi.acik')).toHaveCount(3);
        await tikla(page, C[1][1]);
        await expect(page.locator('.hk-kap')).toHaveClass(/senlik/, { timeout: 5000 });
        await page.setViewportSize({ width: 844, height: 390 });
        await expect.poll(sigar).toBe(true);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(2);
    });

    test('sağ tık menüsü açılmaz, sayfa kaymaz', async ({ page }) => {
        await ac(page);
        expect(await page.evaluate(() => document.querySelector('.hk-kapi').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
        expect(await page.evaluate(() => { const a = document.querySelector('#game-area'); return a.scrollHeight - a.clientHeight; })).toBeLessThanOrEqual(1);
    });
});

test.describe('resimler', () => {
    test('her komşu tabloda; benzerler birbirinden, gölgeler gölgelerden ayırt edilir', async ({ page }) => {
        await ac(page);
        const S = await page.evaluate(async () => {
            const T = window.OYUN_GORSEL['hafiza-kartlari'], M = HafizaMotor, eksik = [], N = 48;
            const kimler = [...Object.keys(M.HAYVAN), ...M.SOYLAR.flatMap((s) => [s + '_bere', s + '_atki'])];
            kimler.forEach((k) => ['_bekle', '_mutlu'].forEach((d) => { if (!T.kare[k + d]) eksik.push(k + d); }));
            Object.keys(M.ESYA).forEach((k) => { if (!T.kare[k]) eksik.push(k); });
            const G = OyunGorsel.ac('hafiza-kartlari', { once: [] }), R = {};
            for (const k of [...kimler, ...Object.keys(M.ESYA)]) {
                const p = T.kare[M.ESYA[k] ? k : k + '_bekle'], im = await G.yukle(p[0]), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), o = N / Math.max(p[3], p[4]);
                c.width = c.height = N;
                x.drawImage(im, p[1], p[2], p[3], p[4], (N - p[3] * o) / 2, N - p[4] * o, p[3] * o, p[4] * o);
                R[k] = x.getImageData(0, 0, N, N).data;
            }
            const fark = (a, b) => { let t = 0, n = 0; for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 40 && b[i + 3] < 40) continue; n++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 90) t++; } return t / n; };
            const golge = (a, b) => { let k = 0, v = 0; for (let i = 3; i < a.length; i += 4) { const p = a[i] > 128, q = b[i] > 128; if (p && q) k++; if (p || q) v++; } return k / v; };
            const K = Object.keys(R), enAz = [1, ''], enCok = [0, ''];
            K.forEach((a, i) => K.slice(i + 1).forEach((b) => {
                const f = fark(R[a], R[b]); if (f < enAz[0]) { enAz[0] = f; enAz[1] = a + ' ~ ' + b; }
                if (M.GOLGELI.includes(a) && M.GOLGELI.includes(b)) { const g = golge(R[a], R[b]); if (g > enCok[0]) { enCok[0] = g; enCok[1] = a + ' ~ ' + b; } }
            }));
            return { eksik, enAz, enCok, tek: Object.keys(T.tek || {}) };
        });
        expect(S.eksik).toEqual([]);
        expect(S.enAz[0], 'en benzer iki resim: ' + S.enAz[1]).toBeGreaterThan(0.14);
        expect(S.enCok[0], 'en benzer iki gölge: ' + S.enCok[1]).toBeLessThan(0.9);
    });

    test('gölge bölümünde sekiz kapıda koyu gölge, ötekilerde renkli resim var', async ({ page }) => {
        await ac(page, 8);
        await expect(page.locator('.hk-kapi .hk-komsu.bekle.indi')).toHaveCount(16);
        const L = await page.evaluate(() => [...document.querySelectorAll('.hk-kapi')].map((b) => {
            const c = b.querySelector('.hk-komsu'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let koyu = 0, n = 0;
            for (let i = 0; i < d.length; i += 4 * 7) if (d[i + 3] > 200) { n++; if (Math.abs(d[i] - 59) + Math.abs(d[i + 1] - 52) + Math.abs(d[i + 2] - 112) < 12) koyu++; }
            return { golge: b.classList.contains('golge'), pay: koyu / n, n };
        }));
        expect(L.filter((k) => k.golge).length).toBe(8);
        L.forEach((k) => { expect(k.n).toBeGreaterThan(200); if (k.golge) expect(k.pay).toBeGreaterThan(0.98); else expect(k.pay).toBeLessThan(0.3); });
    });

    test('komşular ekranda durdukları boyda çizilir (kenarları tırtıklı olmaz); ekran dönünce yeniden', async ({ page }) => {
        await ac(page, 7);
        await expect(page.locator('.hk-kapi .hk-komsu.bekle.indi')).toHaveCount(16);
        const uyar = () => page.evaluate(() => [...document.querySelectorAll('.hk-kapi .hk-komsu, .hk-mini .hk-komsu, .hk-poz')].filter((c) => { const w = Math.ceil(c.offsetWidth * Math.min(2, devicePixelRatio)), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return c.width !== Math.min(w, c.tam[0]) || !x.some((v, i) => i % 4 === 3 && v > 200); }).length);
        expect(await uyar()).toBe(0);
        const once = await page.locator('.hk-kapi .hk-komsu').first().evaluate((c) => c.width);
        await page.setViewportSize({ width: 390, height: 664 });
        await expect.poll(() => page.locator('.hk-kapi .hk-komsu').first().evaluate((c) => c.width)).toBeLessThan(once);
        expect(await uyar()).toBe(0);
    });

    test('resim hiç inmezse düz şekillerle oynanır, istek yağmaz', async ({ page, context }) => {
        test.setTimeout(90000);
        const istek = {};
        await context.route(/assets\/images\/oyun\/hafiza-kartlari\//, (r) => { const u = r.request().url(); istek[u] = (istek[u] || 0) + 1; return r.abort(); });
        await ac(page, 2);
        await oyna(page, (i) => tikla(page, i));
        expect(await yildiz(page, 2)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 12000 }).toBe(3);
        expect(Object.keys(istek).length).toBeGreaterThan(5);
        const en = Math.max(...Object.entries(istek).filter(([u]) => /ilk|esya|sevinc|kapici|benzer/.test(u)).map(([, n]) => n));
        expect(en, 'aynı sayfa en çok birkaç kez istenir').toBeLessThanOrEqual(5);
    });
});

test.describe('boylar', () => {
    const BOY = [[1366, 768], [1280, 720], [1366, 625], [1920, 945], [2560, 1300], [768, 1024], [1024, 768], [390, 780], [390, 664], [360, 640], [320, 568], [320, 454], [844, 390], [568, 320], [568, 274]];
    for (const [w, h] of BOY) {
        test(`${w}×${h}: on bölüm sığar, kapılar büyük ve ayrı`, async ({ page }) => {
            test.setTimeout(90000);
            await page.setViewportSize({ width: w, height: h });
            await page.goto(`/?oyun=${SLUG}`);
            await expect(page.locator(KAPI).first()).toBeVisible({ timeout: 20000 });
            await page.addStyleTag({ content: '.hk-kap { letter-spacing: .02em; }' });
            for (let no = 1; no <= 10; no++) {
                await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), no);
                const K = await page.evaluate(() => {
                    const kap = document.querySelector('.hk-kap'), k = kap.getBoundingClientRect(), kus = [], q = (e) => e.getBoundingClientRect();
                    const D = [...kap.querySelectorAll('.hk-kapi')], ic = (r) => r.left >= k.left - 1 && r.right <= k.right + 1 && r.top >= k.top - 8 && r.bottom <= k.bottom + 1;
                    const enAz = innerWidth <= 330 || innerHeight < 330 ? 56 : 62;
                    D.forEach((b, i) => {
                        const r = q(b);
                        if (!ic(r)) kus.push('kapı dışarıda ' + i);
                        if (r.width < enAz || r.height < enAz) kus.push(`kapı küçük ${i}: ${r.width.toFixed(0)}`);
                        D.slice(0, i).forEach((c) => { const s = q(c); if (r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom) kus.push('kapılar bindi ' + i); });
                    });
                    const soz = kap.querySelector('.hk-soz'), yazi = kap.querySelector('.hk-yazi');
                    if (!soz.hidden) {
                        const s = q(soz), y = q(yazi), r = document.createRange(); r.selectNodeContents(yazi);
                        const m = r.getBoundingClientRect();
                        if (!ic(s)) kus.push('balon dışarıda');
                        if (m.left < s.left - 1 || m.right > s.right + 1 || m.top < s.top - 1 || m.bottom > s.bottom + 1) kus.push(`yazı taştı ${Math.round(m.width)}/${Math.round(s.width)}`);
                        if (parseFloat(getComputedStyle(yazi).fontSize) < 14) kus.push('yazı küçük');
                        [...kap.querySelectorAll('.hk-mini')].forEach((e) => { const t = q(e); if (t.left < s.left - 1 || t.right > y.left + 2 && t.left < y.left && t.bottom > y.top + 2 && t.top < y.bottom - 2) kus.push('örnek yazıya bindi'); });
                        D.forEach((b, i) => { const t = q(b); if (t.left < s.right - 8 && s.left < t.right - 8 && t.top < s.bottom - 8 && s.top < t.bottom - 8) kus.push('balon kapıya bindi ' + i); });
                    }
                    const b = q(kap.querySelector('.hk-baykus'));
                    if (b.width < 44 || b.height < 44) kus.push('baykuş küçük');
                    [...kap.querySelectorAll('.hk-lamba')].forEach((e) => { const t = q(e); if (t.width < 9 || t.right > k.right || t.left < k.left) kus.push(`fener ${t.width.toFixed(0)}`); });
                    return kus;
                });
                expect(K, `${no}. bölüm`).toEqual([]);
            }
        });
    }

    for (const [w, h] of [[1366, 768], [1024, 768], [390, 664], [360, 640], [844, 390]]) {
        test(`${w}×${h}: bulunan komşunun adı (en uzunu dahil) balona sığar, düğmeye ve resme binmez`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page, 7);                                              // bereli/atkılı: en uzun adlar
            await page.addStyleTag({ content: '.hk-kap { letter-spacing: .02em; }' });
            for (const [a, b] of (await ciftler(page)).slice(0, 5)) {
                await tikla(page, a); await tikla(page, b);
                await expect(kapi(page, b)).toHaveClass(/bulundu/);
                const ad = await page.evaluate((i) => HafizaMotor.ad(document.querySelectorAll('.hk-kapi')[i].querySelector('.hk-komsu').dataset.kim), b);
                await expect(page.locator('.hk-yazi')).toHaveText(ad + '!');
                expect(await page.evaluate(() => {
                    const q = (e) => e.getBoundingClientRect(), s = q(document.querySelector('.hk-soz')), y = document.querySelector('.hk-yazi'), r = document.createRange(), kus = [];
                    r.selectNodeContents(y);
                    const m = r.getBoundingClientRect();
                    if (m.left < s.left || m.right > s.right || m.top < s.top || m.bottom > s.bottom) kus.push(`taştı ${y.textContent} ${Math.round(m.width)}/${Math.round(s.width)}`);
                    if (parseFloat(getComputedStyle(y).fontSize) < 14) kus.push('küçük');
                    document.querySelectorAll('.hk-mini, .hk-dinle').forEach((e) => { if (e.hidden || !e.offsetWidth) return; const t = q(e); if (t.left < m.right - 1 && m.left < t.right - 1 && t.top < m.bottom - 3 && m.top < t.bottom - 3) kus.push('bindi ' + e.className); });
                    return kus;
                }), ad).toEqual([]);
            }
        });
    }

    for (const [w, h] of [[1366, 768], [390, 780], [844, 390]]) {
        test(`${w}×${h}: ses listesi geç gelse de dinle düğmesi yerinde ve örtüsüz, basınca yönergeyi okur`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await page.addInitScript(() => {
                let hazir = false; const D = [];
                window.__okunan = [];
                Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => (hazir ? [{ lang: 'tr-TR', localService: true, name: 'T' }] : []), speak: (u) => window.__okunan.push(u.text), cancel() { }, addEventListener: (t, f) => D.push(f), removeEventListener() { } }, configurable: true });
                window.SpeechSynthesisUtterance = function (t) { this.text = t; };
                window.__sesGeldi = () => { hazir = true; D.forEach((f) => f()); };
            });
            await ac(page, 2);
            await page.evaluate(() => window.__sesGeldi());
            const d = page.locator('.hk-dinle'), hedef = w === 844 ? page.locator('.hk-baykus') : d;
            if (w !== 844) {
                await expect(d).toBeVisible();
                expect(await d.evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width >= 44 && r.height >= 44 && e.contains(t); })).toBe(true);
            }
            await hedef.click();
            await expect.poll(() => page.evaluate(() => window.__okunan.join('|'))).toContain('İkiz komşuları bul');
        });
    }

    test('dinle düğmesi görünürken balonun içi her pencerede sığar: resimler, düğme ve yazı binmez', async ({ page }) => {
        test.setTimeout(90000);
        await page.addInitScript(() => {
            Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'tr-TR', localService: true, name: 'T' }], speak() { }, cancel() { }, addEventListener() { }, removeEventListener() { } }, configurable: true });
            window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        });
        await ac(page, 6);
        await page.addStyleTag({ content: '.hk-kap { letter-spacing: .02em; }' });
        const kusur = [];
        let gorulen = 0;
        for (const no of [6, 10]) {
            await bolumAc(page, no);
            for (const [w, h] of [[1366, 768], [1366, 625], [1200, 686], [1024, 768], [1024, 576], [960, 540], [900, 616], [900, 540], [853, 533], [800, 500], [800, 486], [800, 486 + 40], [700, 560], [640, 540], [820, 1180], [600, 960], [430, 932], [412, 915], [390, 664], [360, 780], [360, 640], [320, 568]]) {
                await page.setViewportSize({ width: w, height: h });
                await page.waitForFunction(() => { const k = document.querySelector('.hk-kap'), c = k.querySelector('.hk-agac'); return +c.dataset.imza.split(',')[0] === Math.round(k.clientWidth * Math.min(2, devicePixelRatio)) && +c.dataset.imza.split(',')[1] === Math.round(k.clientHeight * Math.min(2, devicePixelRatio)); });
                const S = await page.evaluate(() => {
                    const q = (e) => e.getBoundingClientRect(), soz = document.querySelector('.hk-soz'), y = document.querySelector('.hk-yazi'), r = document.createRange(), kus = [];
                    if (soz.hidden) return null;
                    r.selectNodeContents(y);
                    const s = q(soz), P = [['yazı', r.getBoundingClientRect()], ...[...soz.querySelectorAll('.hk-mini')].map((e, i) => ['resim ' + i, q(e)]), ...[...soz.querySelectorAll('.hk-dinle')].filter((e) => e.offsetWidth).map((e) => ['düğme', q(e)])];
                    P.forEach(([ad, a], i) => {
                        if (a.left < s.left - 1 || a.right > s.right + 1 || a.top < s.top - 1 || a.bottom > s.bottom + 1) kus.push(ad + ' balondan taştı');
                        P.slice(0, i).forEach(([ad2, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 4 && b.top < a.bottom - 4) kus.push(ad + ' ile ' + ad2 + ' bindi'); });
                    });
                    if (parseFloat(getComputedStyle(y).fontSize) < 14) kus.push('yazı küçük');
                    return { kus, dugme: P.length === 4 };
                });
                if (!S) continue;
                if (S.dugme) gorulen++;
                S.kus.forEach((k) => kusur.push(`${w}×${h} ${no}. bölüm: ${k}`));
            }
        }
        expect(kusur).toEqual([]);
        expect(gorulen).toBeGreaterThan(20);
    });
});
