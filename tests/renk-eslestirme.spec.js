/* ============================================
   Renk Eşleştirme (Gökkuşağı Tepesi) testleri — kurallar tarayıcısız: tests/renk-eslestirme-motor.mjs
   --------------------------------------------
   1) Altı bölüm gerçek girişle baştan sona (fare / dokunma / klavye): kusursuz oynayış 3 yıldız, bölüm arasında pencere yok.
   2) Yanlış, sönme, parlama, erken çıkış, iki parmak, sürükleme payı, gösteren el, adıyla bulda damla.
      Çift dokunan ve parmağı titreyen çocuk ilerler; seçim halkası ekranda görünür; çıkıp giren kaldığı bölümden sürdürür.
   3) Paketlenen resimlerin ölçülen rengi bildirilen renk; resim inmezse de oynanır.
   4) On üç boyda sığma ve dokunma yeri (geniş yazıyla da).
   Doğru yanıt ekrandan okunur: yazıdaki renk adı + resmin adı (data-r) + sepetin/kovanın adı.
   Çalıştırma: PORT=8765 npx playwright test tests/renk-eslestirme.spec.js
   ============================================ */
/* global GameEngine, Progress, RenkMotor */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const SLUG = 'renk-eslestirme';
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
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    }, { auto: true }],
});

async function ac(page, bolum = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('.re-nesne').first()).toBeVisible({ timeout: 20000 });
    if (bolum > 1) await bolumAc(page, bolum);
}
async function bolumAc(page, n) {
    await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), n);
    await expect(page.locator('.re-kap')).toHaveCount(1);
}

// Ekrana bakan çocuk: sıradaki doğru hamle(ler) ve bilinen yanlışlar
const bak = (page) => page.evaluate(() => {
    const kap = document.querySelector('.re-kap');
    if (!kap || kap.classList.contains('senlik')) return null;
    const kck = (s) => s.toLocaleLowerCase('tr'), yazi = kck(kap.querySelector('.re-yazi').textContent), tip = kap.dataset.tip;
    const R = RenkMotor.RENKLER, renkAdi = (r) => kck(R[r].ad), N = RenkMotor.NESNELER;
    const renk = (b) => Object.keys(N).find((r) => N[r].includes(b.querySelector('.re-nes').dataset.r));
    const acik = [...kap.querySelectorAll('.re-nesne')].filter((b) => b.getAttribute('aria-disabled') !== 'true'), sec = (b) => `[data-is="${b.dataset.is}"][data-no="${b.dataset.no}"]`;
    if (tip === 'ayir') {
        const S = [...kap.querySelectorAll('.re-sepet')], cift = (b, tam) => sec(S.find((s) => kck(s.getAttribute('aria-label')).startsWith(renkAdi(renk(b))) === tam));
        return { tip, dogru: acik.map((b) => [sec(b), cift(b, true)]), yanlis: acik.map((b) => [sec(b), cift(b, false)]) };
    }
    if (tip === 'ton') {
        const L = (b) => { const h = b.querySelector('.re-nes').style.getPropertyValue('--r'); return [1, 3, 5].reduce((t, i, k) => t + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0); };
        const s = acik.sort((a, b) => L(b) - L(a));
        return { tip, dogru: s.slice(0, 1).map((b) => [sec(b)]), yanlis: s.slice(1).map((b) => [sec(b)]) };
    }
    const hedef = Object.keys(R).find((r) => new RegExp('(^|\\s)' + renkAdi(r) + '( |$)').test(yazi.replace(/[!?]/g, ' ')) && yazi.split(' ').length > 1);
    if (!hedef) return { tip, dogru: [], yanlis: [] };
    if (tip === 'karistir') {
        const K = [...kap.querySelectorAll('.re-kova')], k = (r) => K.find((b) => kck(b.getAttribute('aria-label')).startsWith(renkAdi(r))), t = RenkMotor.tarif(hedef), bos = K.filter((b) => b !== k(t[0]) && b !== k(t[1]));
        if (kap.querySelector('.re-soz.oldu') || kap.querySelector('.re-kova.secili')) return { tip, dogru: [], yanlis: [] };
        return { tip, dogru: [[sec(k(t[0])), sec(k(t[1]))]], yanlis: bos.map((b) => [sec(k(t[0])), sec(b)]) };
    }
    return { tip, dogru: acik.filter((b) => renk(b) === hedef).map((b) => [sec(b)]), yanlis: acik.filter((b) => renk(b) !== hedef).map((b) => [sec(b)]) };
});
const puan = (page) => page.evaluate(() => ({ ...GameEngine.getScore(), seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const yildiz = (page, n) => page.evaluate((b) => Progress.getLevelStars('renk-eslestirme', b), n);

// Bir bölümü ekrandan okuyarak bitirir. bas(seçici): gerçek giriş
async function oyna(page, bolum, bas, hamleSay = 60) {
    for (let i = 0; i < hamleSay; i++) {
        let b;
        await expect.poll(async () => { b = await bak(page); return b === null || b.dogru.length > 0; }, { timeout: 8000 }).toBe(true);
        if (b === null) return;
        const once = await puan(page);
        if (once.seviye !== bolum) return;
        for (const s of b.dogru[0]) await bas(s);
        await expect.poll(async () => { const p = await puan(page); return p.correct > once.correct || p.durum !== 'PLAYING' || (await bak(page)) === null || (await page.locator(b.dogru[0][0]).getAttribute('aria-disabled').catch(() => 'true')) === 'true'; }, { timeout: 6000 }).toBe(true);
    }
    throw new Error('bölüm bitmedi');
}

test.describe('baştan sona gerçek giriş', () => {
    for (const no of [1, 2, 3, 4, 5, 6]) {
        test(`${no}. bölüm fareyle kusursuz: 3 yıldız, ${no < 6 ? 'sıradaki kendi başlar' : 'pencere açılır'}`, async ({ page }) => {
            test.setTimeout(90000);
            await ac(page, no);
            await oyna(page, no, (s) => page.locator(s).click());
            expect(await yildiz(page, no), 'yıldız gösteri sürerken yazılmış').toBe(3);
            const w = await puan(page);
            expect(w.wrong).toBe(0);
            if (no < 6) {
                await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(no + 1);
                await expect(page.locator('#level-complete')).toBeHidden();
                await expect(page.locator('.re-kap')).toBeVisible();
            } else await expect(page.locator('#level-complete')).toBeVisible({ timeout: 10000 });
        });
    }

    test('klavyeyle: ok tuşları ve Enter 1. bölümü bitirir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await expect(page.locator('.re-kap')).toBeFocused();
        await page.keyboard.press('Enter');
        await oyna(page, 1, async (s) => {
            const hedef = Number(await page.locator(s).getAttribute('data-no'));
            for (let i = 0; i < 8; i++) {
                const simdi = await page.evaluate(() => Number((document.activeElement.dataset || {}).no));
                if (simdi === hedef) break;
                await page.keyboard.press(Number.isNaN(simdi) || simdi < hedef ? 'ArrowRight' : 'ArrowLeft');
            }
            await expect(page.locator(s)).toBeFocused();
            await page.keyboard.press('Enter');
        });
        expect(await yildiz(page, 1)).toBe(3);
    });
});

test.describe('dokunmatik telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('dokunarak: 1. bölüm biter, 2. kendi başlar; 3. bölümde dokun-dokun', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await oyna(page, 1, (s) => page.locator(s).tap());
        expect(await yildiz(page, 1)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        await bolumAc(page, 3);
        const b = await bak(page);
        await page.locator(b.dogru[0][0]).tap();
        await expect(page.locator(b.dogru[0][0])).toHaveAttribute('aria-pressed', 'true');
        await page.locator(b.dogru[0][1]).tap();
        await expect(page.locator(b.dogru[0][1] + ' .re-ic .re-nes')).toHaveCount(1);
        expect((await puan(page)).correct).toBe(1);
    });

    for (const no of [3, 5]) {
        test(`her şeye çift dokunan çocuk ${no}. bölümü kusursuz bitirir`, async ({ page }) => {
            test.setTimeout(90000);
            await ac(page, no);
            await oyna(page, no, async (s) => {
                const o = await orta(page, s);
                await page.touchscreen.tap(o.x, o.y);
                await page.waitForTimeout(120);
                await page.touchscreen.tap(o.x, o.y);
            });
            expect((await puan(page)).wrong).toBe(0);
            expect(await yildiz(page, no)).toBe(3);
        });
    }
});

const orta = async (page, s) => { const k = await page.locator(s).boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2, ...{ k } }; };

test.describe('davranış', () => {
    test('yanlış seçilen söner, bir daha yanlış saydırmaz; ikinci yanlışta doğrusu parlar', async ({ page }) => {
        await ac(page);
        const b = await bak(page);
        await page.locator(b.yanlis[0][0]).click();
        await expect(page.locator(b.yanlis[0][0])).toHaveClass(/sonuk/);
        await page.locator(b.yanlis[0][0]).click({ force: true });
        expect((await puan(page)).wrong).toBe(1);
        await expect(page.locator('.parla')).toHaveCount(0);
        await page.locator(b.yanlis[1][0]).click();
        await expect(page.locator('.re-nesne.parla')).toHaveAttribute('data-no', await page.locator(b.dogru[0][0]).getAttribute('data-no'));
        expect((await puan(page)).wrong).toBe(2);
        // Tur bitince geçişte ikinci dokunuş sayılmaz
        await page.locator(b.dogru[0][0]).click();
        await page.locator(b.yanlis[2][0]).click({ force: true });
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 2 });
    });

    test('halka ekranda görünür: seçilen, parlayan ve bulunan nesnenin altında', async ({ page }) => {
        // Sınıfa değil ekrana bakar: altlığın nesne altında kalan ön şeridindeki koyu piksellerin payı
        const koyu = async (s) => {
            await expect.poll(() => page.locator(s).evaluate((b) => Math.abs(b.getBoundingClientRect().width - b.offsetWidth)), 'giriş hareketi bitti').toBeLessThan(0.5);
            const k = await page.locator(s).boundingBox(), png = await page.screenshot({ clip: { x: k.x + k.width * 0.07, y: k.y + k.height * 0.82, width: k.width * 0.86, height: k.height * 0.14 } });
            return page.evaluate(async (b64) => {
                const r = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (h) => h.charCodeAt(0))], { type: 'image/png' })), c = document.createElement('canvas');
                c.width = r.width; c.height = r.height;
                const x = c.getContext('2d'); x.drawImage(r, 0, 0);
                const d = x.getImageData(0, 0, c.width, c.height).data;
                let n = 0;
                for (let i = 0; i < d.length; i += 4) if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 95) n++;
                return n / (d.length / 4);
            }, png.toString('base64'));
        };
        const indi = () => expect(page.locator('.re-nesne .re-r.duz')).toHaveCount(0);
        await ac(page, 3);
        await indi();
        const a = (await bak(page)).dogru[0][0];
        expect(await koyu(a), 'seçmeden önce').toBeLessThan(0.02);
        await page.locator(a).click();
        expect(await koyu(a), 'seçilince').toBeGreaterThan(0.06);
        await bolumAc(page, 1);
        await indi();
        const b = await bak(page), dogru = b.dogru[0][0];
        expect(await koyu(dogru), 'yanlıştan önce').toBeLessThan(0.02);
        await page.locator(b.yanlis[0][0]).click(); await page.locator(b.yanlis[1][0]).click();
        expect(await koyu(dogru), 'ikinci yanlışta doğrusu').toBeGreaterThan(0.1);
        await page.locator(dogru).click();
        expect(await koyu(dogru), 'bulununca').toBeGreaterThan(0.1);
    });

    test('titreyen parmak dokunuştur: nesne sepete düşmez, seçili kalır; boyayı geç gelen ikinci dokunuş geri alır', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 });
        await ac(page, 3);
        // En alttaki nesnenin alt kenarı: sepetin yakalama payının içinde
        const s = await page.evaluate(() => { const L = [...document.querySelectorAll('.re-nesne')].sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top); return `[data-is="n"][data-no="${L[0].dataset.no}"]`; });
        const k = (await orta(page, s)).k, x = k.x + k.width / 2, y = k.y + k.height - 14;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 6, y + 12, { steps: 4 }); await page.mouse.up();
        await expect(page.locator(s)).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator(s)).not.toHaveClass(/gitti|surukle/);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        // Yanlış sepetten sonra baştan başlayan çocuk: nesneye yeniden, sonra doğru sepete dokunur
        const t = await bak(page), i = t.dogru.findIndex((d) => d[0] === s);
        await page.locator(t.yanlis[i][1]).click();
        expect((await puan(page)).wrong).toBe(1);
        await page.locator(s).click();
        await expect(page.locator(s)).toHaveAttribute('aria-pressed', 'true');
        await page.locator(t.dogru[i][1]).click();
        await expect(page.locator(t.dogru[i][1] + ' .re-ic .re-nes')).toHaveCount(1);
        await bolumAc(page, 5);
        const k1 = (await bak(page)).dogru[0][0];
        await page.locator(k1).click();
        await expect(page.locator(k1)).toHaveClass(/secili/);
        await page.waitForTimeout(700);
        await page.locator(k1).click();
        await expect(page.locator(k1)).not.toHaveClass(/secili/);
    });

    test('çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa 1. bölüm', async ({ page }) => {
        test.setTimeout(90000);
        const cik = async () => { await page.locator('.game-toolbar .toolbar-btn').first().click(); await expect(page.locator('.re-kap')).toHaveCount(0); };
        const gir = async () => { await page.locator(`.continue-ray .game-card[data-game="${SLUG}"]`).click(); await expect(page.locator('.re-kap')).toBeVisible({ timeout: 20000 }); };
        await ac(page);
        await oyna(page, 1, (s) => page.locator(s).click());
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        await cik(); await gir();
        expect(await puan(page)).toMatchObject({ seviye: 2, correct: 0, wrong: 0, durum: 'PLAYING' });
        await expect(page.locator('.re-kap')).toHaveAttribute('data-tip', 'topla');
        await expect(page.locator('#toolbar-level .level-dot').nth(1)).toHaveClass(/active/);
        const b = await bak(page);
        for (const [s] of b.dogru) await page.locator(s).click();
        expect(await puan(page)).toMatchObject({ seviye: 2, correct: 3, wrong: 0 });
        await cik();
        await page.evaluate(() => [2, 3, 5].forEach((n) => Progress.setLevelStars('renk-eslestirme', n, 1)));
        await gir();
        expect((await puan(page)).seviye, 'arada kalan yıldızsız bölüm').toBe(4);
        await cik();
        await page.evaluate(() => [4, 6].forEach((n) => Progress.setLevelStars('renk-eslestirme', n, 2)));
        await gir();
        expect((await puan(page)).seviye, 'hepsi bitti: baştan').toBe(1);
        expect(await yildiz(page, 1), 'yıldızlar durur').toBe(3);
    });

    test('rastgele basan bölümü bitirir ama 1 yıldız alır', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 6);
        for (let i = 0; i < 70; i++) {
            let b;
            await expect.poll(async () => { b = await bak(page); return b === null || b.dogru.length > 0; }, { timeout: 8000 }).toBe(true);
            if (b === null) break;
            const L = b.yanlis.length > 2 ? b.yanlis : b.dogru;      // hep yanlışa basan: üç yanlıştan sonra doğrusu
            const once = await puan(page);
            await page.locator(L[0][0]).click();
            await expect.poll(async () => { const p = await puan(page); return p.correct + p.wrong > once.correct + once.wrong || p.durum !== 'PLAYING'; }).toBe(true);
        }
        expect(await yildiz(page, 6)).toBe(1);
    });

    test('erken çıkış: son nesne bulunduğu anda yıldız yazılır, bir kez', async ({ page }) => {
        test.setTimeout(60000);
        await ac(page);
        await page.evaluate(() => { window.__yaz = []; const f = Progress.setLevelStars; Progress.setLevelStars = (g, l, s) => { const once = Progress.getLevelStars(g, l); f(g, l, s); if (Progress.getLevelStars(g, l) !== once) window.__yaz.push([l, s]); }; });
        for (let i = 0; i < 8; i++) {
            let b;
            await expect.poll(async () => { b = await bak(page); return b && b.dogru.length; }, { timeout: 8000 }).toBeTruthy();
            await page.locator(b.dogru[0][0]).click();
            if (i < 7) await expect.poll(async () => (await page.locator('.re-nesne.tamam').count())).toBe(0);
        }
        expect(await page.evaluate(() => window.__yaz)).toEqual([[1, 3]]);
        await page.locator('.game-toolbar .toolbar-btn').first().click();
        await expect(page.locator('.re-kap')).toHaveCount(0);
        expect(await yildiz(page, 1)).toBe(3);
        expect(await page.evaluate(() => window.__yaz.length)).toBe(1);
    });

    test('sürükle: sepetin 40 px dışında bırakınca da oturur, boşa bırakınca döner; yanlış sepet söner', async ({ page }) => {
        await ac(page, 3);
        const b = await bak(page), tasi = async (s, x, y) => { const o = await orta(page, s); await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.mouse.move((o.x + x) / 2, (o.y + y) / 2, { steps: 4 }); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up(); };
        await tasi(b.dogru[0][0], 60, 120);
        await expect(page.locator(b.dogru[0][0])).not.toHaveClass(/gitti|surukle/);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        const y = await orta(page, b.yanlis[1][1]);
        await tasi(b.yanlis[1][0], y.x, y.y);
        expect((await puan(page)).wrong).toBe(1);
        await expect(page.locator(b.yanlis[1][1])).toHaveClass(/sonuk/);
        const L = await page.evaluate(() => [...document.querySelectorAll('.re-sepet')].map((s) => s.dataset.no)), k = (await orta(page, b.dogru[0][1])).k, sol = b.dogru[0][1].includes(`"${L[0]}"`);
        await tasi(b.dogru[0][0], sol ? k.x - 38 : k.x + k.width + 38, k.y + k.height * 0.6);
        await expect(page.locator(b.dogru[0][1] + ' .re-ic .re-nes')).toHaveCount(1);
        expect((await puan(page)).correct).toBe(1);
    });

    test('iki parmak: duran parmak varken öteki çalışır, duran parmağın kalkması dokunuş sayılmaz', async ({ page }) => {
        await ac(page, 3);
        const b = await bak(page);
        await page.evaluate(([n1, n2, sepet]) => {
            const at = (e, tur, id, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const q = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e, r.left + r.width / 2, r.top + r.height / 2]; };
            const kap = document.querySelector('.re-kap');
            at(kap, 'pointerdown', 11, 8, 300);                         // tableti tutan başparmak
            const [e, x, y] = q(n1), [, sx, sy] = q(sepet);
            at(e, 'pointerdown', 12, x, y); at(window, 'pointermove', 12, (x + sx) / 2, (y + sy) / 2); at(window, 'pointermove', 12, sx, sy);
            at(window, 'pointermove', 11, 9, 301); at(window, 'pointerup', 11, 9, 301);
            at(window, 'pointerup', 12, sx, sy);
            const [e2, x2, y2] = q(n2);
            at(e2, 'pointerdown', 13, x2, y2); at(kap, 'pointerdown', 14, 8, 300); at(window, 'pointerup', 14, 8, 300);
        }, [b.dogru[0][0], b.dogru[1][0], b.dogru[0][1]]);
        await expect(page.locator(b.dogru[0][1] + ' .re-ic .re-nes')).toHaveCount(1);
        await expect(page.locator(b.dogru[1][0])).toHaveAttribute('aria-pressed', 'true');
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
    });

    test('karıştırma: yanlış karışım çıkan rengi söyler; aynı yanlış iki kez sayılmaz, ikinci ayrı yanlışta tarif parlar', async ({ page }) => {
        test.setTimeout(60000);
        await ac(page, 5);
        const kova = (ad) => page.getByRole('button', { name: ad + ' boya' });
        for (const [a, b, cikan, yanlis] of [['Kırmızı', 'Mavi', 'Mor oldu!', 1], ['Mavi', 'Kırmızı', 'Mor oldu!', 1], ['Sarı', 'Mavi', 'Yeşil oldu!', 2]]) {
            await expect(page.locator('.re-yazi')).toHaveText('Turuncu yap!');
            await kova(a).click(); await kova(b).click();
            await expect(page.locator('.re-yazi')).toHaveText(cikan);
            expect((await puan(page)).wrong).toBe(yanlis);
        }
        await expect(page.locator('.re-kova.parla')).toHaveCount(2);
        await kova('Sarı').click(); await kova('Kırmızı').click();
        await expect(page.locator('.re-yazi')).toHaveText('Turuncu!');
    });

    test('hareket açıkken: tur ortasında ekran döner, seçim korunur; boya karışırken bölüm değişince eski iş kalmaz', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await ac(page, 5);
        const b = await bak(page), bas = async (s) => { const o = await orta(page, s); await page.mouse.click(o.x, o.y); };
        await bas(b.dogru[0][0]);
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(page.locator('.re-kap')).toHaveAttribute('data-bicim', 'basik');
        await expect(page.locator(b.dogru[0][0])).toHaveClass(/secili/);
        await bas(b.dogru[0][1]);
        await expect(page.locator('.re-yazi')).toHaveText('Turuncu!');
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await expect.poll(async () => { const x = await bak(page); return x && x.dogru.length; }, { timeout: 8000 }).toBeTruthy();
        const y = await bak(page);
        await bas(y.dogru[0][0]); await bas(y.dogru[0][1]);
        await bolumAc(page, 1);
        await expect(page.locator('.re-nesne')).toHaveCount(4);
        await page.waitForFunction(() => new Promise((t) => setTimeout(() => t(true), 1200)));
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await expect(page.locator('.re-kap')).toHaveCount(1);
    });

    test('gösteren el ilk turda doğruyu gösterir; adıyla bulda damla Pamuk\'a dokununca görünür', async ({ page }) => {
        await ac(page);
        const el = page.locator('.re-el');
        await expect(el).toBeVisible({ timeout: 5000 });
        const e = await el.boundingBox(), d = (await orta(page, (await bak(page)).dogru[0][0])).k;
        expect(e.x).toBeGreaterThan(d.x); expect(e.x).toBeLessThan(d.x + d.width);
        await bolumAc(page, 6);
        await expect(page.locator('.re-karin .re-bosdamla')).toHaveCount(1);
        await expect(page.locator('.re-karin .re-damla')).toHaveCount(0);
        await page.locator('.re-pamuk').click();
        await expect(page.locator('.re-karin .re-damla')).toHaveCount(1);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await bolumAc(page, 6);
        await page.locator((await bak(page)).yanlis[0][0]).click();
        await expect(page.locator('.re-karin .re-damla'), 'ilk yanlışta da görünür').toHaveCount(1);
    });

    test('hareket azaltılmışken 3. bölümde duran el önce nesneyi, seçince sepetini gösterir', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 });
        await ac(page, 3);
        const el = page.locator('.re-el'), ustunde = async (s) => { const e = await el.boundingBox(), k = await page.locator(s).boundingBox(); return !!e && e.x + 8 > k.x && e.x + 8 < k.x + k.width && e.y + 4 > k.y && e.y + 4 < k.y + k.height; };
        const [n, sepet] = (await bak(page)).dogru[0];
        await expect(el).toBeVisible({ timeout: 5000 });
        expect(await ustunde(n), 'el nesnenin üstünde').toBe(true);
        await page.locator(n).click();
        await expect(el).toBeHidden();
        await expect(el).toBeVisible({ timeout: 8000 });
        expect(await ustunde(sepet), 'el sepetin üstünde').toBe(true);
    });
});

test.describe('resimler', () => {
    test('paketlenen resimlerin baskın rengi bildirilen renk, renkler birbirinden ayrı, boyanan parçalar istenen renkte', async ({ page }) => {
        await ac(page);
        const S = await page.evaluate(async () => {
            const T = window.OYUN_GORSEL['renk-eslestirme'], kok = '/assets/images/oyun/renk-eslestirme/', sayfa = {};
            const iste = (ad) => (sayfa[ad] = sayfa[ad] || new Promise((t, h) => { const r = new Image(); r.onload = () => t(r); r.onerror = h; r.src = kok + ad + '.webp'; }));
            const lab = (p) => { const [r, g, b] = p.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
            // Göz ne der: parlaklık lekesi (soluk) ve göz/çizgi (çok koyu) renk sayılmaz
            const ad = (p) => {
                const [r, g, b] = p, u = Math.max(r, g, b), a = Math.min(r, g, b), d = u - a;
                if (u < 45 || d < 26) return null;
                let h = u === r ? ((g - b) / d) % 6 : u === g ? (b - r) / d + 2 : (r - g) / d + 4;
                h = (h * 60 + 360) % 360;
                const doy = d / u;
                if (h >= 12 && h < 42 && (u < 178 || (doy < 0.62 && u < 226))) return 'kahverengi';
                if (h >= 300 && h < 348) return 'pembe';
                if (h < 14 || h >= 340) return 'kirmizi';
                if (h < 42) return 'turuncu';
                if (h < 68) return 'sari';
                if (h < 172) return 'yesil';
                if (h < 244) return 'mavi';
                return 'mor';
            };
            const oku = async (parca) => { const p = T.kare[parca], r = await iste(p[0]), c = document.createElement('canvas'); c.width = p[3]; c.height = p[4]; const x = c.getContext('2d'); x.drawImage(r, p[1], p[2], p[3], p[4], 0, 0, p[3], p[4]); return x.getImageData(0, 0, p[3], p[4]).data; };
            const olc = (d) => { const S = {}, L = [[], [], []]; let n = 0; for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 200) continue; const p = [d[i], d[i + 1], d[i + 2]], a = ad(p); if (!a) continue; n++; S[a] = (S[a] || 0) + 1; lab(p).forEach((v, k) => L[k].push(v)); } return { pay: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v / n])), lab: L.map((q) => q.sort((a, b) => a - b)[q.length >> 1]) }; };
            const sonuc = {};
            for (const [renk, L] of Object.entries(RenkMotor.NESNELER)) for (const n of L) sonuc[n] = { renk, ...olc(await oku(n)) };
            return sonuc;
        });
        const orta3 = {};
        for (const [n, s] of Object.entries(S)) {
            expect.soft(s.pay[s.renk] || 0, `${n}: ${JSON.stringify(s.pay)}`).toBeGreaterThanOrEqual(0.8);
            (orta3[s.renk] = orta3[s.renk] || []).push(s.lab);
        }
        const R = Object.keys(orta3);
        // Karşı karşıya gelebilen her iki nesne gözle ayrılır
        for (const a of R) for (const b of R) if (a < b) for (const p of orta3[a]) for (const q of orta3[b]) expect.soft(Math.hypot(...p.map((v, i) => v - q[i])), `${a} / ${b}`).toBeGreaterThanOrEqual(25);
        const parlaklik = (r) => Math.max(...orta3[r].map((v) => v[0])), en = (r) => Math.min(...orta3[r].map((v) => v[0]));
        expect(en('yesil') - parlaklik('kirmizi'), 'yeşil kırmızıdan açık (renk körü çocuk)').toBeGreaterThan(6);

        // Kodun boyadığı sepet, damla, balon: ortanca renk istenene yakın
        await bolumAc(page, 4);
        await expect(page.locator('.re-r.duz')).toHaveCount(0);
        const F = await page.evaluate(() => [...document.querySelectorAll('.re-nesne .re-nes')].map((c) => {
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = c.style.getPropertyValue('--r'), L = [[], [], []];
            for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) [0, 1, 2].forEach((k) => L[k].push(d[i + k]));
            return Math.hypot(...L.map((q, k) => q.sort((a, b) => a - b)[q.length >> 1] - parseInt(h.slice(1 + 2 * k, 3 + 2 * k), 16)));
        }));
        F.forEach((f) => expect(f, 'boyanan ton istenen tona yakın').toBeLessThan(48));
    });

    test('resim hiç inmezse renkli yuvarlaklarla oynanır, istek yağmaz', async ({ page, context }) => {
        let istek = 0;
        await context.route(/assets\/images\/oyun\/renk-eslestirme\//, (r) => { istek++; return r.abort(); });
        await ac(page);
        for (let i = 0; i < 2; i++) {
            let b;
            await expect.poll(async () => { b = await bak(page); return b && b.dogru.length; }, { timeout: 8000 }).toBeTruthy();
            await expect(page.locator(b.dogru[0][0] + ' .re-nes.duz')).toBeVisible();
            await page.locator(b.dogru[0][0]).click();
            await expect.poll(async () => (await puan(page)).correct).toBe(i + 1);
        }
        expect(istek).toBeLessThan(16);
    });
});

// ---- sığma: [en, boy]; en küçük ekranda da dokunma yeri 56 px
const BOYLAR = [[1366, 768], [1280, 720], [1366, 625], [1920, 945], [2560, 1300], [768, 1024], [390, 780], [360, 640], [320, 568], [844, 390], [568, 320], [320, 454], [568, 274]];
test.describe('sığma', () => {
    for (const [w, h] of BOYLAR) {
        test(`${w}×${h}: altı bölüm ekrana sığar, düğmeler büyük ve ayrı`, async ({ page }) => {
            test.setTimeout(60000);
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            for (const tur of ['ilk', 'son', 'son geniş']) {
                if (tur === 'son geniş') await page.addStyleTag({ content: '.re-kap * { letter-spacing: .05em !important; }' });
                // Son tur kalabalıktır: 3. bölümde 3 sepet 8 nesne, 4.'de 4 ton, 5.'de 4 kova
                if (tur === 'son') await page.evaluate(() => { const f = RenkMotor.baslat; RenkMotor.baslat = (...a) => { const O = f(...a); while (O.i < O.liste.length - 1) { O.soru.bitti = true; O.sonraki(); } return O; }; });
                for (const no of [1, 2, 3, 4, 5, 6]) {
                    await bolumAc(page, no);
                    const K = await page.evaluate(async (n) => {
                        const kap = document.querySelector('.re-kap'), k = kap.getBoundingClientRect(), S = [];
                        await Promise.all(kap.getAnimations({ subtree: true }).map((a) => { try { a.finish(); } catch (e) { a.cancel(); } return null; }));
                        const en = Math.min(...[...kap.querySelectorAll('[data-is]')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
                        const kutu = [...kap.querySelectorAll('.re-alan [data-is], .re-yazi, .re-dinle:not([hidden]), .re-ek > *, .re-pamuk')].map((e) => [e.className.split(' ')[0], e.getBoundingClientRect()]);
                        kutu.forEach(([ad, r]) => { if (r.left < k.left - 1 || r.right > k.right + 1 || r.top < k.top - 1 || r.bottom > k.bottom + 1) S.push(`${n}. bölüm ${ad} taşıyor ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); });
                        kutu.forEach(([a, r], i) => kutu.slice(i + 1).forEach(([b, q]) => { const x = Math.min(r.right, q.right) - Math.max(r.left, q.left), y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (x > 3 && y > 3 && !(a === 're-pamuk' && y < 14)) S.push(`${n}. bölüm ${a} / ${b} biniyor ${Math.round(x)}×${Math.round(y)}`); }));
                        const y = kap.querySelector('.re-yazi');
                        if (y.scrollWidth > y.clientWidth + 1 || parseFloat(getComputedStyle(y).fontSize) < 14) S.push('yazı');
                        if (document.documentElement.scrollWidth > innerWidth) S.push('yatay kaydırma');
                        const boy = (s) => (kap.querySelector(s) || { offsetWidth: 0 }).offsetWidth;
                        if (boy('.re-sepet') && boy('.re-sepet') < boy('.re-nesne')) S.push(`sepet nesneden küçük: ${boy('.re-sepet')} / ${boy('.re-nesne')}`);
                        return { S, en };
                    }, no);
                    expect(K.S, `${w}×${h}`).toEqual([]);
                    expect(K.en, `${no}. bölüm en küçük dokunma yeri`).toBeGreaterThanOrEqual(w <= 320 || h <= 320 ? 56 : 64);
                }
            }
        });
    }
});
