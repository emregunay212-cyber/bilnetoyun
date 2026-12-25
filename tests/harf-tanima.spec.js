/* ============================================
   Harf Tanıma (Kum Harfler) testleri — kurallar tarayıcısız: tests/harf-tanima-motor.mjs
   --------------------------------------------
   1) Altı bölüm gerçek girişle baştan sona (fare / dokunma / klavye): kusursuz oynayış 3 yıldız, bölüm arasında pencere yok.
   2) Yanlış, sönme, parlama, dalga sırasında basma, iki parmak, sürükleme, titrek çizim, karalama, erken çıkış, kaldığı bölüm.
   3) Resimler inmezse de oynanır; ses her turda bir kez.
   4) On üç boyda sığma ve dokunma yeri.
   Doğru yanıt ekrandan okunur: yönergedeki harf + resimlerin adı; çizilecek harf kumda.
   Çalıştırma: PORT=8765 npx playwright test tests/harf-tanima.spec.js
   ============================================ */
/* global GameEngine, Progress, HarfMotor */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const SLUG = 'harf-tanima';
const { solo, online } = getActiveSlugs();

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [...solo, ...online.map((id) => 'mp:' + id)]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\/|firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (w) => w.close());
        // Söylenenler kayda geçer (tarayıcıda Türkçe ses olsun olmasın)
        await context.addInitScript(() => {
            window.__soz = [];
            const S = { speaking: false, pending: false, getVoices: () => [{ lang: 'tr-TR', name: 'deneme', localService: true, default: true }], speak: (u) => window.__soz.push(u.text), cancel() {}, resume() {}, pause() {}, addEventListener() {}, removeEventListener() {} };
            Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true });
            window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        });
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    }, { auto: true }],
});

async function ac(page, bolum = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('.ht-havlu').first()).toBeVisible({ timeout: 20000 });
    if (bolum > 1) await bolumAc(page, bolum);
}
async function bolumAc(page, n) {
    await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), n);
    await expect(page.locator('.ht-kap')).toHaveCount(1);
}

// Ekrana bakan çocuk: ne sorulduğu, doğru ve yanlış yerler; çizilecek harfin yolu ekran pikseliyle
const bak = (page) => page.evaluate(() => {
    const kap = document.querySelector('.ht-kap');
    if (!kap || kap.classList.contains('senlik')) return null;
    if (kap.classList.contains('gecis') || kap.classList.contains('oldu')) return { bekle: true };
    const tip = kap.dataset.tip, sec = (b) => `[data-is="${b.dataset.is}"][data-no="${b.dataset.no}"]`, acik = (s) => [...kap.querySelectorAll(s)].filter((b) => b.getAttribute('aria-disabled') !== 'true');
    if (tip === 'es') {
        const U = acik('.ht-kabuk.ust'), K = acik('.ht-kabuk.alt');
        return { tip, dogru: U.map((u) => [sec(u), sec(K.find((k) => k.dataset.no === u.dataset.no))]), yanlis: U.flatMap((u) => K.filter((k) => k.dataset.no !== u.dataset.no).map((k) => [sec(u), sec(k)])), n: kap.querySelectorAll('.ht-kabuk.ust.tamam').length };
    }
    if (tip === 'ciz') {
        const c = kap.querySelector('.ht-kum'), [x, y, k] = c.dataset.yer.split(' ').map(Number), r = kap.getBoundingClientRect();
        return { tip, harf: c.dataset.harf, k, cizgiler: HarfMotor.harfYolu(c.dataset.harf).cizgiler.map((z) => z.n.map((p) => [r.left + x + p.x * k, r.top + y + p.y * k])), dogru: [[]], yanlis: [] };
    }
    const harf = tip === 'bul' ? kap.querySelector('.ht-yazi').textContent[0] : HarfMotor.ILK[kap.querySelector('.ht-havlu.sabit').dataset.soz];
    const L = acik(tip === 'bul' ? '.ht-alan .ht-havlu' : '.ht-harf'), D = (b) => (tip === 'bul' ? HarfMotor.ILK[b.dataset.no] : b.dataset.no) === harf;
    return { tip, harf, dogru: L.filter(D).map((b) => [sec(b)]), yanlis: L.filter((b) => !D(b)).map((b) => [sec(b)]) };
});
const puan = (page) => page.evaluate(() => ({ ...GameEngine.getScore(), seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const yildiz = (page, n) => page.evaluate((b) => Progress.getLevelStars('harf-tanima', b), n);
const orta = async (page, s) => { const k = await page.locator(s).boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2, k }; };
async function sira(page) {                               // dalga çekilene ve soru hazır olana dek
    let b;
    await expect.poll(async () => { b = await bak(page); return b === null || !b.bekle; }, { timeout: 12000 }).toBe(true);
    return b;
}

// Harfi parmakla çizer. girdi: fare ya da dokunma; titreme: ± piksel
const fare = (page) => ({ bas: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); }, git: (x, y) => page.mouse.move(x, y), kalk: () => page.mouse.up() });
async function dokunma(page) {
    const c = await page.context().newCDPSession(page), yolla = (type, n) => c.send('Input.dispatchTouchEvent', { type, touchPoints: n });
    return { bas: (x, y) => yolla('touchStart', [{ x, y }]), git: (x, y) => yolla('touchMove', [{ x, y }]), kalk: () => yolla('touchEnd', []) };
}
async function harfCiz(page, g, b, titreme = 0) {
    let t = 7;
    const r = () => { t = (t * 16807) % 2147483647; return (t / 2147483647 * 2 - 1) * titreme * 0.7; };
    const adim = Math.max(3, Math.round(26 / b.k / 2));    // yaklaşık 26 pikselde bir
    for (const n of b.cizgiler) {
        await g.bas(n[0][0] + r(), n[0][1] + r());
        for (let i = adim; i < n.length - 1; i += adim) await g.git(n[i][0] + r(), n[i][1] + r());
        if (n.length > 1) await g.git(...n[n.length - 1]);
        await g.kalk();
    }
}

// Üçüncü bölüm istenen harflerle başlar
async function harflerle(page, L) {
    await page.evaluate((k) => { HarfMotor.BOLUMLER[2].kademe = k; }, L);
    await bolumAc(page, 3);
    const b = await sira(page);
    expect(b.harf).toBe(L[0]);
    return b;
}
// Birden çok parmak: [ne ('bas' | 'git' | 'kalk'), parmak, x, y]
const parmaklar = (page, L) => page.evaluate((adimlar) => adimlar.forEach(([ne, no, x, y]) => {
    const hedef = ne === 'bas' ? document.elementFromPoint(x, y) : window;
    hedef.dispatchEvent(new PointerEvent({ bas: 'pointerdown', git: 'pointermove', kalk: 'pointerup' }[ne], { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', isPrimary: no === 31, clientX: x, clientY: y, button: 0, buttons: 1 }));
}), L);

const sure = (page, ms) => page.evaluate((t) => new Promise((f) => setTimeout(f, t)), ms);      // parmağın basılı kaldığı süre
const kum = (page) => page.evaluate(() => {              // alt kenardaki boş kum: avucun değdiği yer
    const r = document.querySelector('.ht-kap').getBoundingClientRect(), n = [r.left + r.width / 2, r.bottom - 5];
    if (document.elementFromPoint(...n).closest('[data-is]')) throw new Error('burası boş kum değil');
    return n;
});

// Bir bölümü ekrandan okuyarak bitirir. bas(seçici): gerçek giriş; g: çizen parmak
async function oyna(page, bolum, bas, g, titreme) {
    for (let i = 0; i < 40; i++) {
        const b = await sira(page);
        if (b === null) return;
        const once = await puan(page);
        if (once.seviye !== bolum) return;
        if (b.tip === 'ciz') await harfCiz(page, g, b, titreme); else for (const s of b.dogru[0]) await bas(s);
        await expect.poll(async () => { const p = await puan(page); return p.correct > once.correct || p.durum !== 'PLAYING'; }, { message: `${bolum}. bölüm ${b.tip} ${b.harf || ''}`, timeout: 6000 }).toBe(true);
    }
    throw new Error('bölüm bitmedi');
}

test.describe('baştan sona gerçek giriş', () => {
    for (const no of [1, 2, 3, 4, 5, 6]) {
        test(`${no}. bölüm fareyle kusursuz: 3 yıldız, ${no < 6 ? 'sıradaki kendi başlar' : 'pencere açılır'}`, async ({ page }) => {
            test.setTimeout(120000);
            await ac(page, no);
            await oyna(page, no, (s) => page.locator(s).click(), fare(page));
            expect(await yildiz(page, no), 'yıldız gösteri sürerken yazılmış').toBe(3);
            expect((await puan(page)).wrong).toBe(0);
            await expect(page.locator('.ht-kparca.var'), 'kale bitti').toHaveCount(6);
            if (no < 6) {
                await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(no + 1);
                await expect(page.locator('#level-complete')).toBeHidden();
                await expect(page.locator('.ht-kap')).toBeVisible();
            } else await expect(page.locator('#level-complete')).toBeVisible({ timeout: 10000 });
        });
    }

    for (const no of [1, 3, 5]) {
        test(`klavyeyle ${no}. bölüm: ok tuşları ve Enter`, async ({ page }) => {
            test.setTimeout(120000);
            await ac(page, no);
            await expect(page.locator('.ht-kap')).toBeFocused();
            await page.keyboard.press(no === 3 ? 'ArrowRight' : 'Tab');
            for (let tur = 0; tur < 40; tur++) {
                const b = await sira(page);
                if (b === null) break;
                const once = await puan(page);
                if (b.tip === 'ciz') {
                    for (let i = 0; i < 200 && (await puan(page)).correct === once.correct; i++) await page.keyboard.press('Enter');
                } else {
                    for (const s of b.dogru[0]) {
                        for (let i = 0; i < 12; i++) {
                            const [simdi, hedef] = await page.evaluate((q) => { const o = (e) => { const r = e.getBoundingClientRect(); return e.dataset && e.dataset.is ? [r.left + r.width / 2, r.top + r.height / 2] : null; }; return [o(document.activeElement), o(document.querySelector(q))]; }, s);
                            if (simdi && Math.hypot(simdi[0] - hedef[0], simdi[1] - hedef[1]) < 12) break;
                            const dx = simdi ? hedef[0] - simdi[0] : 1, dy = simdi ? hedef[1] - simdi[1] : 0;
                            await page.keyboard.press(Math.abs(dy) > 40 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft');
                        }
                        await expect(page.locator(s)).toBeFocused();
                        await page.keyboard.press('Enter');
                    }
                }
                await expect.poll(async () => { const p = await puan(page); return p.correct > once.correct || p.durum !== 'PLAYING'; }).toBe(true);
            }
            expect(await yildiz(page, no)).toBe(3);
        });
    }
});

test.describe('dokunmatik telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('dokunarak 1. bölüm biter, 2. kendi başlar; her şeye çift dokunan çocuk da kusursuz', async ({ page }) => {
        test.setTimeout(120000);
        await ac(page);
        await oyna(page, 1, async (s) => { const o = await orta(page, s); await page.touchscreen.tap(o.x, o.y); await page.waitForTimeout(110); await page.touchscreen.tap(o.x, o.y); });
        expect(await yildiz(page, 1)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        expect((await puan(page)).wrong).toBe(0);
    });

    test('titreyen parmak (±20 px) 3. bölümü kusursuz çizer', async ({ page, browserName }) => {
        test.setTimeout(120000);
        await ac(page, 3);
        await oyna(page, 3, null, browserName === 'chromium' ? await dokunma(page) : fare(page), 20);
        expect(await yildiz(page, 3)).toBe(3);
    });

    test('5. bölüm: kabuğun kenarında duran başparmak öteki parmağın sürüklemesini engellemez, kalkınca sayılmaz', async ({ page }) => {
        await ac(page, 5);
        const b = await sira(page), r = await page.evaluate(([u, k]) => {
            const at = (e, tur, no, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', isPrimary: no === 21, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const U = document.querySelector(u), a = U.getBoundingClientRect(), c = document.querySelector(k).getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2, X = c.left + c.width / 2, Y = c.top + c.height / 2;
            const p = () => { const s = GameEngine.getScore(); return [s.correct, s.wrong]; };
            at(U, 'pointerdown', 21, a.left + 6, y);
            at(U, 'pointerdown', 22, x, y);
            for (const t of [0.3, 0.6, 1]) at(window, 'pointermove', 22, x + (X - x) * t, y + (Y - y) * t);
            at(window, 'pointerup', 22, X, Y);
            const once = p();
            at(window, 'pointerup', 21, a.left + 6, y);
            return { once, sonra: p() };
        }, b.dogru[0]);
        expect(r).toEqual({ once: [1, 0], sonra: [1, 0] });
    });

    test('5. bölüm: başka kabukta duran başparmak kalkınca yanlış sayılmaz; öteki parmak sürüklerken de', async ({ page }) => {
        await ac(page, 5);
        const b = await sira(page), [[u, k], [u2, k2], [, k3]] = b.dogru, o = async (s) => { const q = await orta(page, s); return [q.x, q.y]; };
        const U = await o(u), K = await o(k), U2 = await o(u2), K2 = await o(k2), K3 = await o(k3);
        // Dokunarak: başparmak üçüncü küçük kabukta durur, biraz kıpırdar, sonra kalkar
        await parmaklar(page, [['bas', 31, K3[0] + 20, K3[1]], ['bas', 32, ...U], ['kalk', 32, ...U], ['bas', 32, ...K], ['kalk', 32, ...K], ['git', 31, K3[0] + 8, K3[1] + 4], ['kalk', 31, K3[0] + 8, K3[1] + 4]]);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await expect(page.locator(k3)).not.toHaveClass(/sonuk|surukle/);
        // Sürükleyerek: başparmak öteki parmak yoldayken iner, o bıraktıktan sonra kalkar
        await parmaklar(page, [['bas', 32, ...U2], ['git', 32, (U2[0] + K2[0]) / 2, (U2[1] + K2[1]) / 2], ['bas', 31, ...K3], ['git', 32, ...K2], ['kalk', 32, ...K2], ['kalk', 31, ...K3]]);
        expect(await puan(page)).toMatchObject({ correct: 2, wrong: 0 });
        // Epeydir duran başparmak, öteki parmak yalnız kuma dokunsa da kalkınca sayılmaz
        const bos = await kum(page);
        await parmaklar(page, [['bas', 31, ...K3]]);
        await sure(page, 450);
        await parmaklar(page, [['bas', 32, ...bos], ['kalk', 32, ...bos], ['kalk', 31, ...K3]]);
        expect(await puan(page)).toMatchObject({ correct: 2, wrong: 0 });
        // Tek parmakla dokunuş yine sayılır
        await parmaklar(page, [['bas', 31, ...K3], ['kalk', 31, ...K3]]);
        expect(await puan(page)).toMatchObject({ correct: 3, wrong: 0 });
    });

    test('5. bölüm: dokunurken ya da sürüklerken avucu, ikinci parmağı ekrana değen çocuk: eşi ilk basışta sayılır, avucu yanlış yazdırmaz', async ({ page }) => {
        test.setTimeout(60000);
        await ac(page, 5);
        const k = await kum(page), yerler = async () => {
            const L = [];
            for (const [u, a] of (await sira(page)).dogru) { const x = await orta(page, u), y = await orta(page, a); L.push([[x.x, x.y], [y.x, y.y]]); }
            return L;
        };
        let [[, K], [U2, K2], [, K3]] = await yerler();
        // Avuç boş kumda
        await parmaklar(page, [['bas', 31, ...K], ['bas', 32, ...k], ['kalk', 31, ...K], ['kalk', 32, ...k]]);
        expect(await puan(page), 'kısa dokunuş, avuç kumda').toMatchObject({ correct: 1, wrong: 0 });
        // Sürüklerken avuç başka kabuğa değip kalktı
        await parmaklar(page, [['bas', 31, ...K2], ['bas', 32, ...K3], ['git', 31, (U2[0] + K2[0]) / 2, (U2[1] + K2[1]) / 2], ['kalk', 32, ...K3], ['git', 31, ...U2], ['kalk', 31, ...U2]]);
        expect(await puan(page), 'sürüklerken, avuç başka kabukta').toMatchObject({ correct: 2, wrong: 0 });
        // Ağır basan çocuk parmağını geç kaldırır
        await parmaklar(page, [['bas', 31, ...K3], ['bas', 32, ...k]]);
        await sure(page, 500);
        await parmaklar(page, [['kalk', 32, ...k], ['kalk', 31, ...K3]]);
        expect(await puan(page), 'ağır basış, avuç kumda').toMatchObject({ correct: 3, wrong: 0 });
        // Sıradaki tur: avuç başka küçük kabukta
        [[, K], , [, K3]] = await yerler();
        await parmaklar(page, [['bas', 31, ...K], ['bas', 32, ...K3], ['kalk', 31, ...K], ['kalk', 32, ...K3]]);
        expect(await puan(page), 'kısa dokunuş, avuç başka kabukta').toMatchObject({ correct: 4, wrong: 0 });
    });

    test('okun yanında duran başparmak çizimi tutmaz: öteki parmak çizer, başparmak kalkınca çizgi ilerlemez', async ({ page }) => {
        await ac(page);
        const b = await harflerle(page, ['L', 'T', 'E', 'A', 'C']), n = b.cizgiler[0], bp = [Math.max(6, n[0][0] - 16), n[0][1] + 14], L = [['bas', 31, ...bp]];
        const yari = Math.floor(n.length / 2);
        L.push(['bas', 32, ...n[0]]);
        for (let i = 3; i < yari; i += 3) L.push(['git', 32, ...n[i]], ['git', 31, bp[0] + i % 3, bp[1]]);
        L.push(['git', 32, ...n[yari]], ['kalk', 32, ...n[yari]], ['kalk', 31, ...bp]);
        await parmaklar(page, L);
        const u = await orta(page, '.ht-uc');
        expect(Math.hypot(u.x - n[yari][0], u.y - n[yari][1]), 'ok öteki parmağın bıraktığı yerde').toBeLessThan(26);
        await parmaklar(page, [['bas', 31, ...bp], ['bas', 32, ...n[yari]], ...n.slice(yari).filter((_, i) => i % 3 === 0).map((p) => ['git', 32, ...p]), ['git', 32, ...n[n.length - 1]], ['kalk', 32, ...n[n.length - 1]], ['kalk', 31, ...bp]]);
        for (const z of b.cizgiler.slice(1)) await parmaklar(page, [['bas', 32, ...z[0]], ...z.filter((_, i) => i % 3 === 0).map((p) => ['git', 32, ...p]), ['git', 32, ...z[z.length - 1]], ['kalk', 32, ...z[z.length - 1]]]);
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
        expect((await puan(page)).wrong).toBe(0);
    });

    test('kaydırmadan yalnız dokunan çocuk: her dokunuş çizgiyi ilerletir, durunca el gösterir; hep başka yere dokunana Top yardım eder', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await harflerle(page, ['L', 'T', 'E', 'A', 'C']);
        const dokun = async (x, y) => { await page.touchscreen.tap(x, y); }, uc = () => orta(page, '.ht-uc');
        const a = await uc();
        await dokun(a.x + 6, a.y - 5);
        const c = await uc();
        expect(c.y - a.y, 'ilk dokunuşta ok ilerledi').toBeGreaterThan(20);
        await expect(page.locator('.ht-el'), 'durunca el nasıl kaydırılacağını gösterir').toBeVisible({ timeout: 5000 });
        let n = 1;
        for (; n < 20 && (await puan(page)).correct === 0; n++) { const u = await uc().catch(() => null); if (u) await dokun(u.x, u.y); }
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        expect(n).toBeLessThan(16);
        const b = await sira(page);
        expect(b.harf).toBe('T');
        const uzak = b.cizgiler[1][b.cizgiler[1].length - 1];     // T: üst çizginin sağ ucu, ok solda ya da gövdenin başında
        const u0 = await uc(), nokta = Math.hypot(uzak[0] - u0.x, uzak[1] - u0.y) > 90 ? uzak : [u0.x, u0.y + 220];
        for (let i = 0; i < 8; i++) await dokun(...nokta);
        await expect(page.locator('.ht-el')).toBeVisible();
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await dokun(...nokta);
        await expect.poll(async () => { const u = await uc().catch(() => null); return u ? Math.hypot(u.x - u0.x, u.y - u0.y) : 0; },          // Top çizerken ok görünmez
            { message: 'Top çizgiyi çizdi, ok sıradakinin başında' }).toBeGreaterThan(20);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 1 });
    });

    test('5. bölüm sürükleyerek: küçükten büyüğe de olur; boşa bırakılan döner', async ({ page, browserName }) => {
        test.setTimeout(120000);
        await ac(page, 5);
        const g = browserName === 'chromium' ? await dokunma(page) : fare(page);
        const surukle = async (a, x, y) => { const o = await orta(page, a); await g.bas(o.x, o.y); for (const t of [0.3, 0.6, 0.85, 1]) await g.git(o.x + (x - o.x) * t, o.y + (y - o.y) * t); await g.kalk(); };
        const b = await sira(page);
        await surukle(b.dogru[0][1], 195, 90);
        await expect(page.locator(b.dogru[0][1])).not.toHaveClass(/surukle|gidiyor|gitti/);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        let ters = false;
        for (let i = 0; i < 14; i++) {
            const c = await sira(page);
            if (c === null) break;
            const once = await puan(page), [u, k] = c.dogru[c.dogru.length - 1], [a, h] = (ters = !ters) ? [k, u] : [u, k], o = await orta(page, h);
            await surukle(a, o.x + 14, o.y - 12);
            await expect.poll(async () => { const p = await puan(page); return p.correct > once.correct || p.durum !== 'PLAYING'; }).toBe(true);
            if (i) continue;
            await expect(page.locator('.ht-kabuk.tamam .ht-cift canvas')).toHaveCount(2);
            const tasan = await page.evaluate(() => { const k = document.querySelector('.ht-kabuk.tamam'), r = k.getBoundingClientRect(); return [...k.querySelectorAll('.ht-cift canvas')].map((c) => { const q = c.getBoundingClientRect(); return Math.max(r.left - q.left, q.right - r.right, r.top - q.top, q.bottom - r.bottom); }); });
            expect(Math.max(...tasan), 'büyük ve küçük harf açılan kabuğun içinde').toBeLessThan(2);
        }
        expect(await yildiz(page, 5)).toBe(3);
    });
});

test.describe('davranış', () => {
    test('yanlış seçilen söner ve adını gösterir, bir daha sayılmaz; ikinci yanlışta doğrusu parlar; dalgada basmak sayılmaz', async ({ page }) => {
        await ac(page, 4);
        const b = await sira(page), [y1, y2] = b.yanlis.map((x) => x[0]), d = b.dogru[0][0];
        const o = await orta(page, y1);
        await page.mouse.dblclick(o.x, o.y);
        await expect(page.locator(y1)).toHaveClass(/sonuk/);
        await expect(page.locator(y1 + ' .ht-etiket')).toHaveCount(1);
        expect((await puan(page)).wrong, 'çift dokunuş bir yanlış').toBe(1);
        await expect(page.locator('.parla'), 'çift dokunuş yardım istemek değil').toHaveCount(0);
        // Biraz sonra aynı sönmüş resme yine basan çocuğa doğrusu gösterilir, yanlış sayılmaz
        await page.waitForTimeout(800);
        await page.mouse.click(o.x, o.y);
        await expect(page.locator(d)).toHaveClass(/parla/);
        expect((await puan(page)).wrong).toBe(1);
        await page.locator(y2).click();
        await expect(page.locator(d)).toHaveClass(/parla/);
        expect((await puan(page)).wrong).toBe(2);
        await page.locator(d).click();
        await expect(page.locator('.ht-soz.oldu .ht-ilk')).toHaveText(b.harf);
        // Tur biterken ve dalga geçerken ekranı döven çocuk ne kazanır ne yitirir
        const k = await page.locator('.ht-kap').boundingBox();
        for (let i = 0; i < 40; i++) {
            const kilitli = await page.evaluate(() => { const c = document.querySelector('.ht-kap').classList; return c.contains('gecis') || c.contains('oldu'); });
            if (!kilitli) break;
            await page.mouse.click(k.x + k.width * (0.5 + 0.045 * (i % 11)), k.y + k.height * 0.7);
        }
        const p = await puan(page);
        expect(p.correct).toBeLessThanOrEqual(2);
        expect(p.correct + p.wrong).toBeLessThanOrEqual(4);
    });

    test('5. bölüm: aynı yanlış eşte üsteleyen çocuğa doğrusu parlar, yanlış bir kez sayılır', async ({ page }) => {
        await ac(page, 5);
        const b = await sira(page), [u, k] = b.yanlis[0];
        await page.locator(u).click();
        await page.locator(k).click();
        await expect.poll(async () => (await puan(page)).wrong).toBe(1);
        await expect(page.locator('.ht-kabuk.parla')).toHaveCount(0);
        await page.waitForTimeout(800);
        await page.locator(k).click();
        const dogru = b.dogru.find((x) => x[0] === u)[1];
        await expect(page.locator(dogru)).toHaveClass(/parla/);
        expect((await puan(page)).wrong).toBe(1);
        await page.locator(dogru).click();
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
    });

    test('iki parmak: duran parmak varken öteki çalışır; çizerken basan ikinci parmak çizgiyi bozmaz', async ({ page }) => {
        await ac(page, 3);
        const b = await sira(page);
        await page.evaluate((C) => {
            const kap = document.querySelector('.ht-kap'), at = (e, tur, no, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', isPrimary: no === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            at(kap, 'pointerdown', 11, 8, 300);                   // tableti tutan başparmak
            C.forEach((n) => {
                at(kap, 'pointerdown', 12, ...n[0]);
                n.forEach((p, i) => { if (i % 5 === 0) at(window, 'pointermove', 12, ...p); if (i % 25 === 0) at(window, 'pointermove', 11, 9 + i % 3, 301); });
                at(kap, 'pointerdown', 13, 14, 420); at(window, 'pointerup', 13, 14, 420);
                at(window, 'pointermove', 12, ...n[n.length - 1]); at(window, 'pointerup', 12, ...n[n.length - 1]);
            });
            at(window, 'pointerup', 11, 9, 301);
        }, b.cizgiler);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await bolumAc(page, 1);
        const c = await sira(page);
        await page.evaluate(([d, y]) => { const at = (s, no) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: no, pointerType: 'touch', clientX: r.left + 20, clientY: r.top + 20, button: 0, buttons: 1 })); }; at(d, 21); at(y, 22); }, [c.dogru[0][0], c.yanlis[0][0]]);
        expect(await puan(page), 'aynı anda basılan ikinci seçenek sayılmaz').toMatchObject({ correct: 1, wrong: 0 });
    });

    test('noktalı harf: noktaya kayarak gelen, noktadan noktaya ya da gövdeden noktaya kaldırmadan geçen parmak da bitirir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        const g = fare(page), git = async (a, b) => { for (let i = 1; i <= 5; i++) await g.git(a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5); };
        const govde = async (n, kalk = true) => { await g.bas(...n[0]); for (let i = 4; i < n.length; i += 4) await g.git(...n[i]); await g.git(...n[n.length - 1]); if (kalk) await g.kalk(); };
        const bitti = async (ad) => { await expect.poll(async () => (await puan(page)).correct, ad).toBe(1); expect((await puan(page)).wrong).toBe(0); };
        let [n, d1, d2] = (await harflerle(page, ['İ', 'T', 'E', 'A', 'C'])).cizgiler;
        await govde(n);
        const uzak = [d1[0][0] + 150, d1[0][1] + 20];
        await g.bas(...uzak);
        expect((await puan(page)).correct).toBe(0);
        await git(uzak, d1[0]);
        await g.kalk();
        await bitti('İ: noktanın uzağına basıp noktaya kayan');
        [n, d1, d2] = (await harflerle(page, ['Ö', 'T', 'E', 'A', 'C'])).cizgiler;
        await govde(n);
        await g.bas(...d1[0]); await git(d1[0], d2[0]); await g.kalk();
        await bitti('Ö: noktadan noktaya');
        [n, d1, d2] = (await harflerle(page, ['Ü', 'T', 'E', 'A', 'C'])).cizgiler;
        await govde(n, false);
        expect((await puan(page)).correct, 'gövde bitince noktalar kendiliğinden konmaz').toBe(0);
        await git(n[n.length - 1], d1[0]); await git(d1[0], d2[0]); await g.kalk();
        await bitti('Ü: gövdeden noktalara');
    });

    test('kaldırıp sürdüren çocuk kaldığı yerden çizer; ekran döner, çizgi durur', async ({ page }) => {
        await ac(page, 3);
        const g = fare(page);
        let b = await sira(page);
        const n = b.cizgiler[0], y = Math.floor(n.length / 2);
        await g.bas(...n[0]); for (let i = 4; i <= y; i += 4) await g.git(...n[i]); await g.kalk();
        const uc = async () => { const o = await orta(page, '.ht-uc'); return [o.x, o.y]; };
        let u = await uc();
        expect(Math.hypot(u[0] - n[y][0], u[1] - n[y][1]), 'ok kaldığı yerde').toBeLessThan(30);
        await page.setViewportSize({ width: 390, height: 780 });
        await expect(page.locator('.ht-kap')).toHaveAttribute('data-bicim', 'dik');
        b = await sira(page);
        const m = b.cizgiler[0];
        u = await uc();
        expect(Math.hypot(u[0] - m[y][0], u[1] - m[y][1]), 'dönünce de kaldığı yerde').toBeLessThan(30);
        await g.bas(...m[y]); for (let i = y; i < m.length; i += 4) await g.git(...m[i]); await g.git(...m[m.length - 1]); await g.kalk();
        for (const z of b.cizgiler.slice(1)) { await g.bas(...z[0]); for (let i = 4; i < z.length; i += 4) await g.git(...z[i]); await g.git(...z[z.length - 1]); await g.kalk(); }
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
        expect((await puan(page)).wrong).toBe(0);
    });

    test('karalayan kazanamaz ama takılmaz: çizgi yeniden gösterilir, sonunda Top çizer, bölüm 1 yıldızla biter', async ({ page }) => {
        test.setTimeout(150000);
        await ac(page, 3);
        const k = await page.locator('.ht-kum').boundingBox();
        await page.mouse.move(k.x + 20, k.y + 20); await page.mouse.down();
        for (let i = 0; i < 12; i++) await page.mouse.move(k.x + k.width * (0.1 + 0.8 * (i % 2)), k.y + k.height * (0.1 + 0.07 * i), { steps: 4 });
        await page.mouse.up();
        expect((await puan(page)).correct, 'karalama harfi bitirmez').toBe(0);
        for (let i = 0; i < 260; i++) {
            const b = await bak(page);
            if (b === null) break;
            if (b.bekle) { await page.waitForTimeout(150); continue; }
            const u = await page.locator('.ht-uc').boundingBox().catch(() => null);
            if (!u) { await page.waitForTimeout(80); continue; }
            const x = u.x + u.width / 2, y = u.y + u.height / 2, q = await page.locator('.ht-kum').boundingBox().catch(() => null);
            if (!q) continue;
            await page.mouse.move(x, y); await page.mouse.down();
            await page.mouse.move(x < q.x + q.width / 2 ? q.x + q.width : q.x, y > q.y + q.height / 2 ? q.y : q.y + q.height * 0.95, { steps: 3 });
            await page.mouse.up();
        }
        expect(await yildiz(page, 3)).toBe(1);
    });

    test('rastgele basan bölümü bitirir ama 1 yıldız alır; erken çıkışta yıldız bir kez yazılmıştır', async ({ page }) => {
        test.setTimeout(120000);
        await ac(page, 2);
        await page.evaluate(() => { window.__yaz = []; const f = Progress.setLevelStars; Progress.setLevelStars = (g, l, s) => { window.__yaz.push([l, s]); f(g, l, s); }; });
        for (let i = 0; i < 60; i++) {
            const b = await sira(page);
            if (b === null) break;
            const once = await puan(page), L = b.yanlis.length > 1 ? b.yanlis : b.dogru;
            await page.locator(L[0][0]).click();
            await expect.poll(async () => { const p = await puan(page); return p.correct + p.wrong > once.correct + once.wrong || p.durum !== 'PLAYING'; }).toBe(true);
            const s = await puan(page);
            if (s.correct === s.total) { expect(await page.evaluate(() => window.__yaz), 'son yanıtta, gösteriden önce').toEqual([[2, 1]]); break; }
        }
        await page.locator('.game-toolbar .toolbar-btn').first().click();
        await expect(page.locator('.ht-kap')).toHaveCount(0);
        expect(await yildiz(page, 2)).toBe(1);
        expect(await page.evaluate(() => window.__yaz.length)).toBe(1);
    });

    test('çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa 1. bölüm', async ({ page }) => {
        const cik = async () => { await page.locator('.game-toolbar .toolbar-btn').first().click(); await expect(page.locator('.ht-kap')).toHaveCount(0); };
        const gir = async () => { await page.locator(`.continue-ray .game-card[data-game="${SLUG}"]`).click(); await expect(page.locator('.ht-kap')).toBeVisible({ timeout: 20000 }); };
        await ac(page);
        await page.evaluate(() => { [1, 2].forEach((n) => Progress.setLevelStars('harf-tanima', n, 3)); });
        await cik(); await gir();
        expect(await puan(page)).toMatchObject({ seviye: 3, correct: 0, wrong: 0, durum: 'PLAYING' });
        await expect(page.locator('.ht-kap')).toHaveAttribute('data-tip', 'ciz');
        await expect(page.locator('#toolbar-level .level-dot').nth(2)).toHaveClass(/active/);
        await cik();
        await page.evaluate(() => [3, 4, 5, 6].forEach((n) => Progress.setLevelStars('harf-tanima', n, 2)));
        await gir();
        expect((await puan(page)).seviye, 'hepsi bitti: baştan').toBe(1);
        expect(await yildiz(page, 1), 'yıldızlar durur').toBe(3);
    });

    test('ses: yönerge turda bir kez okunur, düğme ve Top yineler, doğruda sözcük söylenir; çıkınca susar', async ({ page }) => {
        await ac(page);
        const soz = () => page.evaluate(() => window.__soz.slice());
        await expect.poll(async () => (await soz()).filter((x) => /ile başlayan/.test(x)).length).toBe(1);
        expect((await soz())[0]).toContain('A ile başlayan');
        await page.locator('.ht-dinle').click();
        await expect.poll(async () => (await soz()).filter((x) => /ile başlayan/.test(x)).length).toBe(2);
        await page.locator('.ht-top').click();
        await expect.poll(async () => (await soz()).filter((x) => /ile başlayan/.test(x)).length).toBe(3);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        const b = await sira(page), ad = await page.locator(b.dogru[0][0]).getAttribute('aria-label');
        await page.locator(b.dogru[0][0]).click();
        await expect.poll(async () => (await soz()).pop()).toBe(ad);
    });

    test('gösteren el ilk turda doğruyu gösterir, çizimde yolun üstünden geçer; basınca kaybolur', async ({ page }) => {
        await ac(page);
        const el = page.locator('.ht-el');
        await expect(el).toBeVisible({ timeout: 6000 });
        const d = (await orta(page, (await sira(page)).dogru[0][0])).k;
        await expect.poll(async () => { const e = await el.boundingBox(); return !!e && e.x > d.x && e.x < d.x + d.width; }, { timeout: 6000 }).toBe(true);
        await bolumAc(page, 3);
        await expect(el).toBeVisible({ timeout: 6000 });
        const b = await sira(page);
        await page.mouse.move(...b.cizgiler[0][0]); await page.mouse.down();
        await expect(el).toBeHidden();
        await page.mouse.up();
    });

    test('hareket açıkken: dalga geçerken ekran döner ve bölüm değişir, eski iş kalmaz', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await ac(page);
        const tikla = async (s) => { const o = await orta(page, s); await page.mouse.click(o.x, o.y); };
        await tikla((await sira(page)).dogru[0][0]);
        await expect(page.locator('.ht-kap.gecis')).toHaveCount(1, { timeout: 5000 });
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(page.locator('.ht-kap')).toHaveAttribute('data-bicim', 'basik');
        await tikla((await sira(page)).dogru[0][0]);
        await expect.poll(async () => (await puan(page)).correct).toBe(2);
        await expect(page.locator('.ht-kap.gecis')).toHaveCount(1, { timeout: 5000 });
        await bolumAc(page, 5);
        await expect(page.locator('.ht-kabuk')).toHaveCount(6);
        await page.waitForTimeout(1600);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0, seviye: 5 });
        await expect(page.locator('.ht-kabuk')).toHaveCount(6);
        await expect(page.locator('.ht-kap.gecis')).toHaveCount(0);
    });
});

test('bölüm sonunda ekran dönerse kale ortada kalır, eski harf geri gelmez', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => { const f = HarfMotor.baslat; HarfMotor.baslat = (...a) => { const O = f(...a); while (O.i < O.liste.length - 1) { O.soru.bitti = true; O.sonraki(); } return O; }; GameEngine.startGame(GameEngine.getCurrentGame(), 6, true); });
    await harfCiz(page, fare(page), await sira(page));
    await expect(page.locator('.ht-kap.senlik')).toHaveCount(1, { timeout: 8000 });
    await page.setViewportSize({ width: 390, height: 780 });
    await expect(page.locator('.ht-kap')).toHaveAttribute('data-bicim', 'dik');
    await expect.poll(async () => { const k = await page.locator('.ht-kale').boundingBox().catch(() => null); return !k || (k.x > -20 && k.x + k.width < 410 && k.y > 60 && k.y + k.height < 800 && k.width > 250); }).toBe(true);
    if (await page.locator('.ht-kap.senlik').count()) await expect(page.locator('.ht-kum')).toBeHidden();
});

test('oyunun son sözü her boyda ekrana sığar, yinelenecek yönerge kalmayınca ses düğmesi de yok', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page);
    await page.evaluate(() => { const f = HarfMotor.baslat; HarfMotor.baslat = (...a) => { const O = f(...a); while (O.i < O.liste.length - 1) { O.soru.bitti = true; O.sonraki(); } return O; }; });
    for (const [W, H] of [[320, 568], [320, 454], [390, 664], [768, 1024], [844, 390], [568, 274], [1366, 768]]) {
        await page.setViewportSize({ width: W, height: H });
        await bolumAc(page, 6);
        await harfCiz(page, fare(page), await sira(page));
        await page.waitForFunction(() => document.querySelector('.ht-kap.senlik'), null, { timeout: 8000 });
        const r = await page.evaluate(() => {
            const K = document.querySelector('.ht-kap').getBoundingClientRect(), e = document.querySelector('.ht-yazi');
            e.style.letterSpacing = '.02em';          // Linux ve Android yazıyı biraz geniş çizer
            const q = e.getBoundingClientRect();
            return { yazi: e.textContent, sol: q.left - K.left, sag: K.right - q.right, ust: q.top - K.top, boy: parseFloat(getComputedStyle(e).fontSize), dugme: document.querySelector('.ht-dinle').getBoundingClientRect().width };
        });
        expect(r.yazi).toBe('Bütün harfler bulundu!');
        expect(Math.min(r.sol, r.sag, r.ust), `${W}×${H} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(1);
        expect(r.boy).toBeGreaterThanOrEqual(17);
        expect(r.dugme).toBe(0);
    }
});

test('resimler inmezse: düz biçimler ve yazılarla oynanır, istek yağmaz', async ({ page }) => {
    let istek = 0;
    await page.route(/\/images\/oyun\/harf-tanima\//, (r) => { istek++; return r.abort(); });
    await ac(page);
    await expect(page.locator('.ht-alan .ht-yedek')).toHaveCount(2);
    await oyna(page, 1, (s) => page.locator(s).click(), fare(page));
    expect(await yildiz(page, 1)).toBe(3);
    expect(istek).toBeLessThan(90);
});

const BOY = [[1366, 768], [1366, 625], [1920, 945], [2560, 1300], [768, 1024], [390, 780], [390, 664], [375, 553], [360, 640], [320, 568], [320, 454], [844, 390], [568, 274]];
for (const [W, H] of BOY) {
    test(`${W}×${H}: altı bölüm sığar, dokunma yerleri yeterli, kaydırma yok`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: W, height: H });
        await ac(page);
        for (const no of [1, 2, 3, 4, 5, 6]) {
            await bolumAc(page, no);
            await sira(page);
            await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.ht-alan button')].every((b) => Math.abs(b.getBoundingClientRect().width - b.offsetWidth) < 1.5)), 'giriş hareketi bitti').toBe(true);
            const s = await page.evaluate(([genis, no]) => {
                const kap = document.querySelector('.ht-kap'), K = kap.getBoundingClientRect(), H = [], r = (e) => e.getBoundingClientRect(), ad = (e) => e.className + ' ' + (e.dataset.no || '');
                const icinde = (e, p) => { const q = r(e); if (q.left < K.left - p || q.top < K.top - p || q.right > K.right + p || q.bottom > K.bottom + p) H.push(ad(e) + ' taşıyor ' + [q.left, q.top, q.right, q.bottom].map(Math.round)); };
                kap.querySelectorAll('.ht-alan button, .ht-yazi, .ht-dinle:not([hidden]), .ht-top, .ht-kale, .ht-havlu.sabit').forEach((e) => icinde(e, 1));
                const D = [...kap.querySelectorAll('.ht-alan button')], alt = genis < 360 ? 56 : 64;
                D.forEach((e) => { const q = r(e); if (Math.min(q.width, q.height) < alt) H.push(ad(e) + ' küçük ' + Math.round(q.width) + 'x' + Math.round(q.height)); });
                const bin = (a, b) => { const p = r(a), q = r(b); return Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2; };
                D.forEach((a, i) => D.slice(i + 1).forEach((b) => { if (bin(a, b)) H.push(ad(a) + ' ile ' + ad(b) + ' üst üste'); }));
                [...D, kap.querySelector('.ht-top')].forEach((a) => ['.ht-yazi', '.ht-dinle:not([hidden])'].forEach((q) => { const b = kap.querySelector(q); if (b && bin(a, b)) H.push(ad(a) + ' yönergeye biniyor'); }));
                D.forEach((a) => { if (bin(a, kap.querySelector('.ht-top'))) H.push(ad(a) + " Top'a biniyor"); });
                if (no === 3) { const [, y, k] = kap.querySelector('.ht-kum').dataset.yer.split(' ').map(Number); if (k * 100 < 110) H.push('harf küçük ' + k); if (y + 110 * k > K.height) H.push('harf taşıyor'); }
                const b = document.scrollingElement;
                if (b.scrollHeight > innerHeight + 1 || b.scrollWidth > innerWidth + 1) H.push('sayfa kayıyor');
                return H;
            }, [W, no]);
            expect(s, `${no}. bölüm`).toEqual([]);
        }
    });
}
