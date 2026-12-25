// Matematik (Bal Peteği): sekiz bölüm gerçek girişle, yıldız kaydı, yanlış, panjur, sayma, onluk, klavye, iki parmak, resimsiz oyun, dönen ekran, her boyda sığma. Kurallar: matematik-motor.mjs
'use strict';
const { test: base, expect } = require('@playwright/test');
const { solo } = require('./helpers/slugs').getActiveSlugs();
const { seedGuest } = require('./helpers/guest-seed');

/* global AudioManager, GameEngine, Progress, MatematikMotor */
const RESIM = /assets\/images\/oyun\/matematik\//;
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, solo);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.routeWebSocket(/firebase/, () => {});
        await use(context);
    },
    hatalar: async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    },
});
test.beforeEach(async ({ context }) => { await context.addInitScript(() => { window.yanlisSay = 0; }); });

/** Oyunu açar. saat: zamanlayıcılar elde ilerletilir (sekiz bölüm saniyeler içinde oynanır). */
async function ac(page, { bolum = 1, saat = true } = {}) {
    if (saat) await page.clock.install();
    await page.goto('/?oyun=matematik');
    await expect(page.locator('.mt-kok')).toHaveCount(1, { timeout: 20000 });
    await page.evaluate(() => { const f = AudioManager.play; AudioManager.play = function (ad) { if (ad === 'error') window.yanlisSay++; return f.apply(this, arguments); }; });   // motorun yanlış sayacı
    if (bolum > 1) await bolumAc(page, bolum);
    await hazir(page, 1, saat);
}
/** Bölümü açar; ilk: ilk sorunun alanları (ör. { a: 8, b: 5 }) — istenen soru turda çıkana dek yeniden kurulur, sonra başa alınır. */
const bolumAc = (page, bolum, ilk) => page.evaluate(([bolum, ilk]) => {
    const M = MatematikMotor, kur = M.asilKur = M.asilKur || M.turKur;
    M.turKur = (n, r) => {
        for (;;) {
            const T = kur(n, r), S = T.sorular, i = !ilk || n !== bolum ? 0 : S.findIndex((q) => Object.keys(ilk).every((k) => q[k] === ilk[k]));
            if (i >= 0) { [S[0], S[i]] = [S[i], S[0]]; T.soru = S[0]; return T; }
        }
    };
    GameEngine.startGame(GameEngine.getCurrentGame(), bolum);
}, [bolum, ilk]);
/** s. soru sorulana kadar bekler: petek doldu, çiçekler açık. */
async function hazir(page, s, saat = true, asama = 'soru') {
    await expect.poll(async () => {
        if (saat) await page.clock.runFor(400);
        return page.evaluate(() => { const k = document.querySelector('.mt-kok'); return k && !k.classList.contains('mt-bekle') ? k.dataset.soru + ' ' + k.dataset.asama : 'yükleniyor'; });
    }, { timeout: 20000, intervals: [40] }).toBe(s + ' ' + asama);
}
/** Karttan okunan soru: çocuk ne görüyorsa o. */
const soru = (page) => page.evaluate(() => {
    const [a, op, b, , c] = [...document.querySelectorAll('.mt-islem > *')].map((e) => e.textContent), n = (x) => (x === '?' ? null : +x), arti = op === '+';
    const yanit = c === '?' ? (arti ? n(a) + n(b) : n(a) - n(b)) : b === '?' ? (arti ? n(c) - n(a) : n(a) - n(c)) : arti ? n(c) - n(b) : n(c) + n(b);
    return { a: n(a), b: n(b), c: n(c), arti, yanit, bos: c === '?' ? 'c' : b === '?' ? 'b' : 'a', acik: [...document.querySelectorAll('.mt-cicek:not(:disabled)')].map((x) => +x.dataset.sayi) };
});
const cicek = (page, n) => page.locator(`.mt-cicek[data-sayi="${n}"]`);
const petek = (page) => page.evaluate(() => { const o = { a: 0, b: 0, x: 0, o: 0, yok: 0 }; document.querySelectorAll('.mt-goz').forEach((g) => o[g.dataset.hal]++); return o; });
const yildizlar = (page) => page.evaluate(() => { const L = Progress.getGameProgress('matematik').levels; return Object.fromEntries(Object.keys(L).map((k) => [k, L[k].stars])); });
const durum = (page) => page.evaluate(() => GameEngine.getCurrentLevel() + ' ' + GameEngine.getState());
const yanlisSay = (page) => page.evaluate(() => window.yanlisSay);
/** Bir bölümü sonuna dek oynar. sec(soru) → verilecek yanıt. */
async function bolumOyna(page, sec, bas, bak) {
    for (let s = 1; s <= 6; s++) {
        await hazir(page, s);
        if (bak) await bak(s);
        for (let deneme = 1; ; deneme++) {
            expect(deneme, 'aynı soruda sıkışıp kaldı').toBeLessThan(5);
            const q = await soru(page), y = sec(q);
            await bas(cicek(page, y));
            if (y === q.yanit) break;
            await expect(page.locator('.mt-kok')).toHaveAttribute('data-asama', 'say');
            await hazir(page, s);
        }
    }
}

// sekiz bölüm iki yarıda: yavaş bilgisayarda bir koşu uzamasın
for (const [ilk, son] of [[1, 4], [5, 8]]) test(`bilen çocuk: ${ilk}-${son}. bölümler fareyle, petek işlemle aynı, hepsi 3 yıldız, bölümler kendi geçer`, async ({ page, hatalar }) => {
    test.setTimeout(240000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });                    // hareketler açıkken de (ayar dosyası azaltılmış açar)
    await ac(page, { bolum: ilk });
    for (let b = ilk; b <= son; b++) {
        expect(await durum(page)).toBe(b + ' PLAYING');
        await bolumOyna(page, (q) => q.yanit, (l) => l.click(), async () => {
            // petekteki gözler karttaki işlemi gösterir
            const q = await soru(page), P = await petek(page), goz = b === 1 ? 5 : b > 6 ? 20 : 10;
            const olmali = q.arti ? (q.bos === 'c' ? { a: q.a, b: q.b, x: 0, o: 0 } : q.bos === 'b' ? { a: q.a, b: 0, x: 0, o: q.yanit } : { a: 0, b: q.b, x: 0, o: q.yanit }) : { a: q.bos === 'c' ? q.yanit : q.c, b: 0, x: q.bos === 'b' ? q.yanit : q.b, o: 0 };
            expect(P).toEqual({ ...olmali, yok: goz - olmali.a - olmali.b - olmali.x - olmali.o });
            expect(q.acik).toContain(q.yanit); expect(q.acik).toHaveLength(b === 1 ? 3 : 4);
            await expect(page.locator('.mt-panjur:not(.acik)')).toHaveCount(b === 5 ? 1 : b === 8 ? 2 : 0);
        });
        // Yıldız son doğruda, gösteri bitmeden yazılır
        expect((await yildizlar(page))[b], 'yıldız gösteriden önce').toBe(3);
        await hazir(page, 6, true, 'gosteri');
        await expect(page.locator('.mt-rafta')).toHaveCount(8);
        await expect(page.locator('.mt-rafta:not(.bos)')).toHaveCount(b - ilk + 1);
        await expect(page.locator('#level-complete')).toBeHidden();
        await page.clock.runFor(b < 8 ? 5600 : 6500);
    }
    if (son === 8) await expect(page.locator('#level-complete')).toBeVisible();
    else expect(await durum(page), 'sıradaki bölüm kendi açıldı').toBe(son + 1 + ' PLAYING');
    expect(await yildizlar(page)).toEqual(Object.fromEntries([0, 1, 2, 3].map((i) => [ilk + i, 3])));
    expect(await page.evaluate(() => Progress.getGameProgress('matematik').totalStars), 'yıldız iki kez sayılmaz').toBe(12);
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    for (const [ilk, son] of [[1, 4], [5, 8]]) test(`rastgele basan çocuk: ${ilk}-${son}. bölümler biter, sıkışmaz, yıldızı az`, async ({ page, hatalar }) => {
        test.setTimeout(300000);
        await ac(page, { bolum: ilk });
        for (let b = ilk; b <= son; b++) {
            expect(await durum(page)).toBe(b + ' PLAYING');
            await bolumOyna(page, (q) => q.acik[Math.floor(Math.random() * q.acik.length)], (l) => l.tap());
            await hazir(page, 6, true, 'gosteri');
            await page.clock.runFor(b < 8 ? 5600 : 6500);
        }
        if (son === 8) await expect(page.locator('#level-complete')).toBeVisible();
        const y = Object.values(await yildizlar(page));
        expect(y).toHaveLength(4);
        expect(y.reduce((a, b) => a + b, 0), 'rastgele basmak yıldız getirmez: ' + y).toBeLessThanOrEqual(6);
        expect(hatalar).toEqual([]);
    });

    test('gözlere dokunarak saymak: 1, 2, 3… çıkar, son sayı yanıttır, aynı göz iki kez sayılmaz, uzun basış menü açmaz', async ({ page, hatalar }) => {
        await ac(page);
        await bolumAc(page, 2, { a: 4, b: 3 });
        await hazir(page, 1);
        const goz = page.locator('.mt-goz:is([data-hal="a"], [data-hal="b"])'), rakam = page.locator('.mt-goz .mt-rakam');
        for (const i of [6, 6, 2, 0, 1, 3, 4, 5]) await goz.nth(i).tap();
        await expect(rakam).toHaveText(['3', '4', '2', '5', '6', '7', '1', '', '', '']);
        await expect(page.locator('.mt-goz.yanit')).toHaveCount(1);
        expect(await yanlisSay(page), 'saymak yanlış sayılmaz').toBe(0);
        expect(await page.locator('.mt-kok').evaluate((k) => k.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'uzun basış menüsü kapalı').toBe(false);
        // çıkarmada boşalan göz sayılmaz, kalan sayılır
        await bolumAc(page, 3, { a: 6, b: 4 });
        await hazir(page, 1);
        await page.locator('.mt-goz[data-hal="x"]').first().dispatchEvent('pointerdown', { button: 0 });
        await expect(rakam).toHaveText(Array(10).fill(''));
        for (let i = 0; i < 2; i++) await page.locator('.mt-goz[data-hal="a"]').nth(i).tap();
        await expect(page.locator('.mt-goz.yanit')).toHaveCount(1);
        expect(hatalar).toEqual([]);
    });
});

test('iki parmak: bir parmak dururken öbürü seçer, aynı anda iki çiçekten yalnız ilki geçer', async ({ page, hatalar }) => {
    await ac(page, { bolum: 2 });
    const { yanit, acik } = await soru(page), y = acik.find((n) => n !== yanit);
    const bas = (l, pointerId) => l.dispatchEvent('pointerdown', { button: 0, pointerId, pointerType: 'touch', isPrimary: pointerId === 1, bubbles: true });
    await bas(page.locator('.mt-goz:not(:disabled)').first(), 1);                 // bekleyen parmak gözde
    await bas(cicek(page, yanit), 2);
    await bas(cicek(page, y), 3);
    await expect(cicek(page, yanit)).toHaveClass(/dogru/);
    expect(await yanlisSay(page)).toBe(0);
    await hazir(page, 2);
    const q = await soru(page), z = q.acik.find((n) => n !== q.yanit);
    await bas(cicek(page, z), 4); await bas(cicek(page, z), 4); await bas(cicek(page, q.yanit), 5);
    expect(await yanlisSay(page)).toBe(1);
    await expect(page.locator('.mt-cicek.dogru')).toHaveCount(0);
    expect(hatalar).toEqual([]);
});

test('yanlış: petek işlemi adım adım yapar, çiçek solar, aynı yanlış iki kez sayılmaz, ikincide doğrusu parlar', async ({ page, hatalar }) => {
    await ac(page);
    await bolumAc(page, 2, { a: 5, b: 3 });
    await hazir(page, 1);
    const [y1, y2] = (await soru(page)).acik.filter((n) => n !== 8), rakam = page.locator('.mt-goz .mt-rakam');
    await cicek(page, y1).click();
    await expect(page.locator('.mt-kok')).toHaveAttribute('data-poz', 'dusun');
    await cicek(page, 8).dispatchEvent('pointerdown', { button: 0 });             // anlatırken basılan çiçek geçmez
    await expect(page.locator('.mt-cicek.dogru')).toHaveCount(0);
    await page.clock.runFor(700);
    await expect(rakam, 'beşin üstüne sayar').toHaveText(['', '', '', '', '5', '', '', '', '', '']);
    await hazir(page, 1);
    await expect(rakam).toHaveText(['', '', '', '', '5', '6', '7', '8', '', '']);
    await expect(cicek(page, y1)).toBeDisabled();
    await expect(page.locator('.mt-cicek.parla')).toHaveCount(0);
    await cicek(page, y1).click({ force: true });
    expect(await yanlisSay(page)).toBe(1);
    await cicek(page, y2).click();
    await hazir(page, 1);
    expect(await yanlisSay(page)).toBe(2);
    await expect(page.locator('.mt-cicek.parla')).toHaveAttribute('data-sayi', '8');
    await cicek(page, 8).click();
    await page.clock.runFor(600);
    await expect(page.locator('.mt-s-sor')).toHaveText('8');
    await expect(page.locator('.mt-kavanoz')).toHaveAttribute('aria-label', /^Kavanozda 1 doğru var/);
    expect(hatalar).toEqual([]);
});

test('panjurlu bölüm: açmak yanlış saymaz, yanlışta kendi açılır, sonraki soruda yine kapalıdır', async ({ page, hatalar }) => {
    await ac(page);
    await bolumAc(page, 5, { op: '-', a: 6, b: 2 });                                   // 6 − 6 gibi soruda sayılacak göz yoktur
    await hazir(page, 1);
    const kapali = page.locator('.mt-panjur:not(.acik)');
    const goz = page.locator('.mt-goz:not(:disabled)');
    await expect(kapali).toHaveCount(1);
    await expect(goz, 'panjurun ardındaki göze klavyeyle ulaşılmaz').toHaveCount(0);
    await kapali.click();
    await expect(kapali).toHaveCount(0);
    expect(await goz.count(), 'panjur açılınca gözler sayılabilir').toBeGreaterThan(0);
    expect(await yanlisSay(page)).toBe(0);
    await cicek(page, (await soru(page)).yanit).click();
    await hazir(page, 2);
    await expect(kapali).toHaveCount(1);
    const q = await soru(page);
    await cicek(page, q.acik.find((n) => n !== q.yanit)).click();
    await expect(kapali).toHaveCount(0);
    expect(await yanlisSay(page)).toBe(1);
    await hazir(page, 2);
    await page.setViewportSize({ width: 390, height: 780 }); await page.clock.runFor(300);
    await expect(kapali, 'açılan panjur ekran dönünce açık kalır').toHaveCount(0);
    expect(hatalar).toEqual([]);
});

test('onluk: 8 + 5 önce onu doldurur, kart 10 + 3 der; 13 − 5 önce ona iner', async ({ page, hatalar }) => {
    await ac(page);
    await bolumAc(page, 7, { a: 8, b: 5 });
    await hazir(page, 1);
    const yazi = page.locator('.mt-kart p');
    await expect(page.locator('.mt-onluk')).toHaveText('10');
    await expect(yazi).toHaveText('Kaç göz doldu?');
    await page.locator('.mt-anlat').first().click();                                // peteğe dokunmak yardımdır, yanlış değildir
    await expect(yazi).toHaveText('10 + 3 = ?');
    await page.clock.runFor(1500);
    await expect(page.locator('.mt-goz .mt-rakam').filter({ hasText: /\d/ })).toHaveText(['1', '2', '3']);
    expect(await yanlisSay(page)).toBe(0);
    await cicek(page, (await soru(page)).acik.find((n) => n !== 13)).click();
    await hazir(page, 1);
    await expect(yazi).toHaveText('10 + 3 = ?');
    await bolumAc(page, 8, { op: '-', a: 13, b: 5 });
    await hazir(page, 1);
    await expect(page.locator('.mt-onluk'), 'panjur kapalıyken onluk görünmez').toHaveCount(0);
    await cicek(page, (await soru(page)).acik.find((n) => n !== 8)).click();
    await expect.poll(async () => { await page.clock.runFor(200); return yazi.textContent(); }, { intervals: [20], timeout: 15000 }).toBe('10 − 2 = ?');
    await hazir(page, 1);
    expect(await petek(page)).toEqual({ a: 8, b: 0, x: 5, o: 0, yok: 7 });
    expect(hatalar).toEqual([]);
});

test('panjurlu 20: panjur açılınca peteğe dokunmak kartı küçültür ve sayar, kapalıyken yardım düğmesi yoktur', async ({ page, hatalar }) => {
    await ac(page);
    const yazi = page.locator('.mt-kart p'), rakam = page.locator('.mt-goz .mt-rakam').filter({ hasText: /\d/ }), yardim = page.locator('.mt-anlat:not(:disabled)');
    for (const [ilk, metin, sayilar] of [[{ op: '+', a: 8, b: 5 }, '10 + 3 = ?', 3], [{ op: '-', a: 13, b: 5 }, '10 − 2 = ?', 8], [{ op: '-', a: 17, b: 3 }, '10 + 4 = ?', 4]]) {
        await bolumAc(page, 8, ilk);
        await hazir(page, 1);
        await expect(yazi).toHaveText('Kaç eder?');
        await expect(yardim, 'panjurun altındaki düğmeye klavyeyle de ulaşılmaz').toHaveCount(0);
        const kutu = await page.locator('.mt-petek').first().boundingBox(), bas = () => page.mouse.click(kutu.x + kutu.width * 0.3, kutu.y + kutu.height / 2);
        await bas();                                                                // ilk dokunuş panjuru açar
        await expect(page.locator('.mt-panjur:not(.acik)')).toHaveCount(0);
        await expect(yazi).toHaveText('Kaç eder?');
        await expect(yardim).toHaveCount(2);
        await page.clock.runFor(600);
        await bas();                                                                // aynı yere ikinci dokunuş peteği anlatır
        await expect(yazi).toHaveText(metin);
        await page.clock.runFor(1500);
        await expect(rakam).toHaveText(Array.from({ length: sayilar }, (_, i) => String(i + 1)));
    }
    expect(await yanlisSay(page)).toBe(0);
    await page.setViewportSize({ width: 390, height: 780 }); await page.clock.runFor(300);
    await expect(yardim, 'ekran dönünce yardım kalır').toHaveCount(2);
    await yardim.first().click();
    await page.clock.runFor(150);
    await cicek(page, 14).click();                                                  // sayılar daha çıkarken yanıt: petek boşalır, geç kalan sayı yazılmaz
    await page.clock.runFor(900);
    await expect(rakam).toHaveCount(0);
    expect(hatalar).toEqual([]);
});

test('klavye: iki basamaklı sayı yazılır, oklarla gezilip Enter ile seçilir, Boşluk panjuru açar ve sayar', async ({ page, hatalar }) => {
    await ac(page);
    await bolumAc(page, 7, { a: 9, b: 4 });
    await hazir(page, 1);
    await page.keyboard.press('1'); await page.keyboard.press('3');
    await expect(cicek(page, 13)).toHaveClass(/dogru/);
    await hazir(page, 2);
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.mt-kok')).toHaveAttribute('data-giris', 'tus');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'odak görünür').toBe('solid');
    await expect(page.locator('.mt-cicek:focus')).toHaveCount(1);
    const { yanit } = await soru(page), sira = await page.locator('.mt-cicek').evaluateAll((L) => L.map((b) => [+b.dataset.sayi, b.getBoundingClientRect().left]).sort((a, b) => a[1] - b[1]).map((x) => x[0]));
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
    for (let i = 0; i < sira.indexOf(yanit); i++) await page.keyboard.press('ArrowRight');
    await expect(cicek(page, yanit)).toBeFocused();
    await page.keyboard.press('Enter');
    await hazir(page, 3);
    await bolumAc(page, 5, { op: '-', a: 6, b: 2 });                                   // 6 − 6 gibi soruda sayılacak göz yoktur
    await hazir(page, 1);
    await page.keyboard.press('Space');
    await expect(page.locator('.mt-panjur:not(.acik)')).toHaveCount(0);
    await page.keyboard.press('Space');
    await expect(page.locator('.mt-goz .mt-rakam').filter({ hasText: /\d/ })).toHaveText(['1']);
    expect(hatalar).toEqual([]);
});

test('ilk soruda el saymayı ve doğru çiçeği gösterir; duran çocuğa el sıradaki işi gösterir', async ({ page, hatalar }) => {
    await ac(page);
    const el = page.locator('.mt-el .mt-halka'), hedef = () => page.evaluate(() => { const u = document.querySelector('.mt-el').getBoundingClientRect(); const e = document.elementsFromPoint(u.left, u.top).find((x) => x.matches('.mt-goz, .mt-cicek, .mt-panjur')); return e ? e.dataset.sayi || e.className.split(' ')[0] : 'boş'; });
    await expect.poll(async () => { await page.clock.runFor(200); return page.locator('.mt-goz .mt-rakam').allTextContents(); }, { intervals: [20] }).toEqual(['1', '2', '3', '', '']);
    await expect.poll(async () => { await page.clock.runFor(200); return hedef(); }, { intervals: [20] }).toBe('3');
    await expect(el).toBeVisible();
    await cicek(page, 3).click();
    await expect(el).toBeHidden();
    for (const [b, ne] of [[2, 'mt-goz'], [5, 'mt-panjur']]) {
        await bolumAc(page, b);
        await hazir(page, 1);
        await expect(el).toBeHidden();
        await expect.poll(async () => { await page.clock.runFor(400); return el.isVisible(); }, { intervals: [20], timeout: 15000 }).toBe(true);
        expect(await hedef()).toBe(ne);
    }
    expect(await yanlisSay(page)).toBe(0);
    expect(hatalar).toEqual([]);
});

test('son doğrudan sonra çıkan çocuğun yıldızı kalır, oyun geri açılmaz; yeniden girince sıradaki bölüm açılır', async ({ page, hatalar }) => {
    await ac(page);
    await bolumOyna(page, (q) => q.yanit, (l) => l.click());
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    await page.clock.runFor(9000);
    await expect(page.locator('#game-container')).toBeHidden();
    expect(await yildizlar(page)).toEqual({ 1: 3 });
    await page.goto('/?oyun=matematik');
    await expect(page.locator('.mt-kok')).toHaveAttribute('data-bolum', '1', { timeout: 20000 });   // sınama tohumu her açılışta ilerlemeyi siler
    await page.evaluate(() => { [1, 2, 3].forEach((n) => Progress.setLevelStars('matematik', n, 2)); GameEngine.startGame(GameEngine.getCurrentGame(), 1); });
    await expect(page.locator('.mt-kok')).toHaveAttribute('data-bolum', '4');
    expect(await durum(page)).toBe('4 PLAYING');
    expect(hatalar).toEqual([]);
});

test('resimler inmezse düz şekillerle oynanır, istek yağmuru olmaz', async ({ page, context, hatalar }) => {
    let istek = 0;
    await context.route(RESIM, (r) => { istek++; return r.abort(); });
    await ac(page);
    for (const s of ['.mt-duz-kat', '.mt-duz-cati', '.mt-duz-viz', '.mt-duz-kavanoz', '.mt-duz-cicek', '.mt-goz[data-hal="a"] .mt-duz-bal']) await expect(page.locator(s).last(), s).toBeVisible();
    await bolumOyna(page, (q) => q.yanit, (l) => l.click());
    expect(await yildizlar(page)).toEqual({ 1: 3 });
    await page.clock.runFor(30000);
    expect(istek, 'başarısız resim her karede yeniden istenmez').toBeLessThan(50);
    expect(hatalar).toEqual([]);
});

test('ekran dönünce soru, sayılanlar, yanlışlar ve bal yerinde kalır: soruda, petek anlatırken, bal akarken, gösteride', async ({ page, hatalar }) => {
    test.setTimeout(90000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ac(page);
    await bolumAc(page, 2, { a: 3, b: 4 });
    await hazir(page, 1);
    const don = async (width, height, duzen) => { await page.setViewportSize({ width, height }); await page.clock.runFor(120); await expect(page.locator('.mt-kok')).toHaveAttribute('data-duzen', duzen); await page.clock.runFor(120); };
    for (let i = 0; i < 2; i++) await page.locator('.mt-goz[data-hal="a"]').nth(i).click();
    await don(390, 780, 'dik');
    expect(await petek(page)).toEqual({ a: 3, b: 4, x: 0, o: 0, yok: 3 });
    await expect(page.locator('.mt-goz .mt-rakam').filter({ hasText: /\d/ })).toHaveText(['1', '2']);
    const y = (await soru(page)).acik.find((n) => n !== 7);
    await cicek(page, y).click();
    await page.clock.runFor(900);
    await don(844, 390, 'basik');                                                   // petek sayarken
    await hazir(page, 1);
    await expect(cicek(page, y)).toBeDisabled();
    await cicek(page, 7).click();
    await page.clock.runFor(500);
    await don(1366, 768, 'genis');                                                  // bal akarken
    await hazir(page, 2);
    await expect(page.locator('.mt-kavanoz')).toHaveAttribute('aria-label', /^Kavanozda 1 doğru var/);
    for (let s = 2; s <= 6; s++) { await hazir(page, s); await cicek(page, (await soru(page)).yanit).click(); }
    await hazir(page, 6, true, 'gosteri');
    for (const [w, h, duzen] of [[390, 664, 'dik'], [664, 390, 'basik']]) {
        await don(w, h, duzen);
        const o = await page.evaluate(() => { const [k, j, r] = ['.mt-kok', '.mt-buyuk .mt-p', '.mt-raf'].map((s) => document.querySelector(s).getBoundingClientRect()); return { tasma: [k.top - j.top, k.left - r.left, r.right - k.right, r.bottom - k.bottom].filter((x) => x > 0), raf: document.querySelectorAll('.mt-rafta').length }; });
        expect(o, `${w}x${h}`).toEqual({ tasma: [], raf: 8 });
    }
    await page.clock.runFor(6000);
    expect(await durum(page)).toBe('3 PLAYING');
    expect(await yildizlar(page)).toEqual({ 2: 2 });
    expect(hatalar).toEqual([]);
});

/** Sahte cihaz sesi: söz 0,1 sn geç başlar, sayı bu bilgisayarda ölçülen en uzun süre kadar sürer; bitmeden iptal edilirse kesik sayılır. */
const sesTak = (context) => context.addInitScript(() => {
    const L = (window.sozler = []);
    let simdi = null;
    const S = {
        getVoices: () => (window.sessiz ? [] : [{ lang: 'tr-TR', localService: true, name: 'deneme' }]), addEventListener() {}, removeEventListener() {},
        speak: (u) => { const s = { soz: u.text, kesik: false }; L.push(s); simdi = { s, t: setTimeout(() => { simdi = null; }, 100 + (/ /.test(u.text) ? 730 : 550)) }; },
        cancel: () => { if (simdi) { clearTimeout(simdi.t); simdi.s.kesik = true; simdi = null; } },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
});
test('sesli sayma yarıda kesilmez; Türkçe ses yoksa anlatım yavaşlamaz', async ({ page, context, hatalar }) => {
    await sesTak(context);
    await ac(page);
    const anlat = async (bolum, ilk) => {
        await bolumAc(page, bolum, ilk);
        await hazir(page, 1);
        await page.clock.runFor(1500);
        const q = await soru(page), t = await page.evaluate(() => { window.sozler.length = 0; return Date.now(); });
        await cicek(page, q.acik.find((n) => n !== q.yanit)).click();
        await hazir(page, 1);
        return page.evaluate((t) => ({ ms: Date.now() - t, kesik: window.sozler.filter((s) => s.kesik).map((s) => s.soz), soz: window.sozler.slice(0, -1).map((s) => s.soz) }), t);   // sonuncu: soru yeniden okunur
    };
    const ISLER = [[1, { a: 2, b: 1 }, 'bir iki üç'], [3, { a: 9, b: 1 }, 'bir iki üç dört beş altı yedi sekiz'], [7, { a: 8, b: 5 }, 'dokuz on on bir on iki on üç'], [8, { op: '+', a: 13, b: 5 }, 'on dört on beş on altı on yedi on sekiz'], [8, { op: '+', a: 9, b: 9 }, 'on on sekiz']];
    const sureler = [];
    for (const [b, ilk, soz] of ISLER) {
        const o = await anlat(b, ilk);
        expect(o.kesik, `bölüm ${b}: yarıda kesilen söz`).toEqual([]);
        expect(o.soz.join(' ')).toBe(soz);
        expect(o.ms, `bölüm ${b}: anlatım uzadı`).toBeLessThan(9500);
        sureler.push(o.ms);
    }
    await page.evaluate(() => { window.sessiz = true; });
    for (const i of [1, 3]) {
        const o = await anlat(ISLER[i][0], ISLER[i][1]);
        expect(o.soz).toEqual([]);
        expect(o.ms, 'ses yokken hızlı').toBeLessThan(sureler[i] - 1200);
    }
    expect(hatalar).toEqual([]);
});

test('konuşma balonunun kuyruğu yazıyı kesmez', async ({ page, context, hatalar }) => {
    await sesTak(context);                                                           // dinle düğmesi yazıyı sola, kuyruğun üstüne iter: en kötü hâl
    await ac(page);
    /** İki resimde belirgin değişen piksel sayısı (harf kenarındaki yumuşatma farkı sayılmaz). */
    const fark = (a, b) => page.evaluate(async (L) => {
        const [x, y] = await Promise.all(L.map(async (s) => {
            const r = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'image/png' })), t = document.createElement('canvas');
            t.width = r.width; t.height = r.height; t.getContext('2d').drawImage(r, 0, 0);
            return t.getContext('2d').getImageData(0, 0, r.width, r.height).data;
        }));
        let n = 0;
        for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) > 60) n++;
        return n;
    }, [a, b].map((r) => r.toString('base64')));
    let binen = 0;
    for (const [w, h] of [[320, 568], [360, 640], [390, 664]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const b of [1, 3, 6]) {
            await bolumAc(page, b);
            await hazir(page, 1);
            // yazının resmi kuyruk varken ve yokken aynı olmalı: kuyruk kartla aynı renkte, ancak yazının üstüne binerse resim değişir
            const clip = await page.evaluate(() => {
                const A = document.createRange(); A.selectNodeContents(document.querySelector('.mt-kart p'));
                const r = A.getBoundingClientRect(), q = document.querySelector('.mt-kart').getBoundingClientRect();
                return { x: r.left, y: r.top, width: r.width, height: Math.min(r.height, q.bottom - r.top) };
            });
            const resim = async (kural) => {
                const s = await page.addStyleTag({ content: `.mt-kart::before { ${kural} }` }), r = await page.screenshot({ clip });
                await s.evaluate((e) => e.remove());
                return r;
            };
            const varken = await resim(''), yokken = await resim('visibility: hidden !important;'), ustte = await resim('z-index: 1 !important;');
            if (await fark(ustte, yokken) > 5) binen++;
            expect(await fark(varken, yokken), `${w}x${h} bölüm ${b}: kuyruk yazının üstünde`).toBeLessThan(3);
        }
    }
    expect(binen, 'kuyruk öne alınınca harf kesiliyor: ölçüm kusuru görüyor').toBeGreaterThan(2);
    expect(hatalar).toEqual([]);
});

test('Türkçe ses geç gelince düğme belirir, soruyu okur, kart taşmaz', async ({ page, context, hatalar }) => {
    await context.addInitScript(() => {
        const soz = (window.sozler = []), dinle = [];
        let sesler = [];
        const S = { getVoices: () => sesler, speak: (u) => soz.push(u.text), cancel() {}, addEventListener: (a, f) => dinle.push(f), removeEventListener() {} };
        Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        window.sesGeldi = () => { sesler = [{ lang: 'tr-TR', localService: true, name: 'deneme' }]; dinle.forEach((f) => f()); };
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await ac(page);
    await expect(page.locator('.mt-oku')).toBeHidden();
    await page.evaluate(() => window.sesGeldi());
    await expect(page.locator('.mt-oku')).toBeVisible();
    for (const [w, h] of [[320, 568], [1366, 768], [844, 390], [568, 320]]) {
        await page.setViewportSize({ width: w, height: h });
        await bolumAc(page, 4);
        await hazir(page, 1);
        const o = await page.evaluate(() => { const [k, i, p, d] = ['.mt-kart', '.mt-islem', '.mt-kart p', '.mt-oku'].map((s) => document.querySelector(s).getBoundingClientRect()); return { ic: i.top >= k.top - 1 && p.bottom <= k.bottom + 1 && d.right <= k.right + 1 && d.bottom <= k.bottom + 3 && p.left >= k.left - 1, dugme: d.width >= 44, yazi: parseFloat(getComputedStyle(document.querySelector('.mt-kart p')).fontSize) >= 14 }; });
        expect(o, `${w}x${h}`).toEqual({ ic: true, dugme: true, yazi: true });
    }
    await page.evaluate(() => { window.sozler.length = 0; });
    await page.locator('.mt-oku').click();
    const q = await soru(page);
    const S = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'], bas = S[q.a][0].toLocaleUpperCase('tr') + S[q.a].slice(1);
    expect(await page.evaluate(() => window.sozler)).toEqual([`${bas} artı kaç, on eder?`]);
    expect(hatalar).toEqual([]);
});

const EKRANLAR = [[1366, 768], [1280, 720], [1366, 625], [1920, 945], [2560, 1300], [1024, 768], [768, 1024], [800, 700], [390, 780], [390, 664], [360, 640], [320, 568], [320, 454], [844, 390], [780, 314], [740, 360], [667, 331], [640, 360], [568, 320], [568, 274]];
test('her ekranda sığar: göz ve çiçek yeterince büyük, hiçbir şey taşmaz, çiçekler peteğe binmez', async ({ page, hatalar }) => {
    test.setTimeout(180000);
    await ac(page);
    for (const [w, h] of EKRANLAR) {
        await page.setViewportSize({ width: w, height: h });
        for (const b of [1, 2, 7, 8]) {
            await bolumAc(page, b);
            await hazir(page, 1);
            const o = await page.evaluate(() => {
                const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()), [k] = r('.mt-kok'), G = r('.mt-goz'), C = r('.mt-cicek'), [K] = r('.mt-kart'), O = r('.mt-onluk');
                const biner = (a, c, p) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > p && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > p;
                const daire = (a, c) => Math.hypot((a.left + a.right - c.left - c.right) / 2, (a.top + a.bottom - c.top - c.bottom) / 2) < (a.width + c.width) / 2 * 0.92;
                const L = [];
                [...G, ...C, K, ...O].forEach((q) => { if (q.left < k.left - 1 || q.right > k.right + 1 || q.top < k.top - 1 || q.bottom > k.bottom + 1) L.push('taştı'); });
                C.forEach((c, i) => { if (G.some((g) => biner(c, g, 6))) L.push('çiçek göze bindi'); if (biner(c, K, 4)) L.push('çiçek karta bindi'); if (C.some((x, j) => j > i && daire(c, x))) L.push('çiçekler üst üste'); });
                if (G.some((g) => biner(g, K, 2))) L.push('kart göze bindi');
                // odak, ekran okuyucu ya da aracın kendisi sahneyi kaydıramaz
                document.querySelectorAll('.mt-cicek, .mt-goz').forEach((e) => { for (const y of ['start', 'end']) { e.scrollIntoView({ block: y, inline: y }); const s = document.querySelector('.mt-kart').getBoundingClientRect(); if (Math.abs(s.top - K.top) + Math.abs(s.left - K.left) > 1) L.push('sahne kaydı'); } });
                return { kusur: [...new Set(L)], goz: Math.min(...G.map((q) => q.width)), cicek: Math.min(...C.map((q) => q.width)), islem: parseFloat(getComputedStyle(document.querySelector('.mt-islem')).fontSize) };
            });
            const dokunulur = b < 7;
            expect(o.kusur, `${w}x${h} bölüm ${b}`).toEqual([]);
            expect(o.goz, `${w}x${h} bölüm ${b} göz`).toBeGreaterThanOrEqual(!dokunulur ? 24 : w >= 640 || (h > 470 && w > 340) ? 60 : h === 454 ? 50 : 55);
            expect(o.cicek, `${w}x${h} bölüm ${b} çiçek`).toBeGreaterThanOrEqual(w > 340 && h > 340 ? 80 : 68);
            expect(o.islem, `${w}x${h} bölüm ${b} işlem`).toBeGreaterThanOrEqual(24);
        }
    }
    expect(hatalar).toEqual([]);
});
