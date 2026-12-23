// Bilim Dedektifi: büyüteçle arama, örtü açma, kanıt çerçeveleri, vaka sınavı, kayıt, klavye/dokunma, her ekranda sığma.
// Kurallar ve yerleşim: bilim-dedektifi-motor.mjs (Node)
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, C, M, V, B, SCENES, STATS, GORSEL, cv, startCase, finishCase, nesneSec, cevapla, bilgi, gorevYaz */
async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.goto('/games/bilim-dedektifi/index.html');
    await page.evaluate(() => GORSEL.hazir);
    return hatalar;
}
const hazir = (page) => expect.poll(() => page.evaluate(() => G.state === 'playing' && G.hazir), { timeout: 15000 }).toBe(true);
const vakayaGir = async (page, i) => { await page.evaluate((n) => { startCase(SCENES[n]); G.tanit = 0; }, i); await hazir(page); };
/** Bir nesnenin ekranda görünen yerinin ortası */
const yeri = (page, i) => page.evaluate((n) => {
    const k = M.gorunenKutu(G.vaka, n, C.S.g.yon, C.S.g.olcek), t = cv.getBoundingClientRect();
    return { x: t.left + C.ekranX(k.cx), y: t.top + C.ekranY(k.cy) };
}, i);
const hedefler = (page) => page.evaluate(() => G.vaka.nesne.map((n, i) => (n.hedef && !n.bulundu ? i : -1)).filter((i) => i >= 0));
const dogruSik = (page) => page.evaluate(() => G.vaka.sorular[G.vaka.soruNo].dogru);

test('bilim-dedektifi: ilk vaka baştan sona (fare): büyüteç adı, örtü, yanlış, beş kanıt, sınav, yıldız, kayıt, sıradaki vaka', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.caseCard')).toHaveCount(16);
    await expect(page.locator('.caseCard:not(.kilitli)')).toHaveCount(1);
    await page.locator('#bBasla').click();
    await hazir(page);
    await expect(page.locator('#gorev')).toHaveText('5 omurgalı hayvan bul');
    await expect(page.locator('.yuva')).toHaveCount(5);

    // üstünde durunca adı yazar
    const [ilk] = await hedefler(page);
    let y = await yeri(page, ilk);
    await page.mouse.move(y.x, y.y);
    await expect(page.locator('#mercek')).toHaveClass(/show/);
    await expect(page.locator('#etiket.show')).toHaveText(await page.evaluate((i) => G.vaka.nesne[i].ad, ilk));

    // örtü açılır, ardındaki nesne ortaya çıkar
    const o = await page.evaluate(() => {
        const i = G.vaka.ortu.findIndex((k) => k.nesne >= 0), k = M.ortuKutu(G.vaka.ortu[i], C.S.g.yon, C.S.g.olcek), t = cv.getBoundingClientRect();
        return { i, x: t.left + C.ekranX(k.cx), y: t.top + C.ekranY(k.cy) };
    });
    await page.mouse.click(o.x, o.y);
    expect(await page.evaluate((i) => G.vaka.ortu[i].acik && G.vaka.nesne[G.vaka.ortu[i].nesne].acik, o.i)).toBe(true);

    // yanlış: ceza yok, nedeni yazar, oyun donmaz
    const yanlis = await page.evaluate(() => G.vaka.nesne.findIndex((n) => !n.hedef));
    await page.waitForTimeout(450);
    y = await yeri(page, yanlis);
    await page.mouse.click(y.x, y.y);
    await expect(page.locator('#gorev.degil')).toContainText(await page.evaluate((i) => G.scene.oteki[G.vaka.nesne[i].id], yanlis));
    expect(await page.evaluate(() => [G.vaka.yanlis, G.state])).toEqual([1, 'playing']);

    for (const i of await hedefler(page)) {
        y = await yeri(page, i);
        await page.mouse.click(y.x, y.y);
        await expect(page.locator('#gorev.iyi')).toContainText(await page.evaluate((n) => G.scene.hedef[G.vaka.nesne[n].id], i));
    }
    await expect(page.locator('.yuva.dolu')).toHaveCount(5);
    for (let s = 1; s <= 3; s++) {
        await expect(page.locator('#qzInfo')).toHaveText(`Vaka sınavı ${s}/3`, { timeout: 6000 });
        await expect(page.locator('#qzOpts button')).toHaveCount(4);
        await page.locator('#qzOpts button').nth(await dogruSik(page)).click();
        await expect(page.locator('#qzAc.iyi')).toContainText('Doğru!');
    }
    await expect(page.locator('.edu-toast.show')).toContainText('Vaka kapandı! 3 yıldız. Sıradaki: Sıcak ipuçları', { timeout: 6000 });
    await expect.poll(() => page.evaluate(() => SCENES.indexOf(G.scene)), { timeout: 8000 }).toBe(1);
    const kayit = await page.evaluate(() => [JSON.parse(localStorage.getItem('bilimdedektifi_stats')), JSON.parse(localStorage.getItem('bilnet_score_queue'))]);
    expect(kayit[0]).toMatchObject({ cases: 1, found: 5, stars: { orman: 3 } });
    expect(kayit[0].defter.sort()).toEqual(['baykus', 'kaplumbaga', 'kirpi', 'kurbaga', 'tilki']);
    expect(kayit[1]).toHaveLength(1);
    expect(kayit[1][0]).toMatchObject({ gameId: 'bilim-dedektifi', score: 730, tier: 1, stats: { found: 5, total: 5, quizOk: 3, scene: 'orman' } });
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: yavaş cihazda (saniyede ~7 kare) bekleyişler uzamaz', async ({ page }) => {
    await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 140); });
    await ac(page);
    await vakayaGir(page, 0);
    const sure = await page.evaluate(() => new Promise((r) => {
        finishCase();
        const t0 = performance.now(), k = setInterval(() => { if (SCENES.indexOf(G.scene) === 1) { clearInterval(k); r((performance.now() - t0) / 1000); } }, 20);
        setTimeout(() => r(99), 12000);
    }));
    expect(sure).toBeGreaterThan(1.8);
    expect(sure).toBeLessThan(4);
});

test('bilim-dedektifi: son nesneden hemen sonra duraklatınca devamında sınav açılır', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 0);
    await page.evaluate(() => G.vaka.nesne.forEach((n, i) => { if (n.hedef) nesneSec(i); }));
    await page.keyboard.press('p');
    await expect(page.locator('#pauseVeil')).toHaveClass(/show/);
    await page.waitForTimeout(2200);
    expect(await page.evaluate(() => [G.state, G.vaka.asama])).toEqual(['paused', 'gecis']);
    await page.keyboard.press('p');
    await expect(page.locator('#quizVeil')).toHaveClass(/show/, { timeout: 4000 });
    // sınavda yanlış: doğrusu ve açıklaması yazar, dokununca geçer
    await page.locator('#qzOpts button').nth((await dogruSik(page) + 1) % 4).click();
    await expect(page.locator('#qzAc.degil')).toContainText('Doğrusu:');
    await expect(page.locator('#qzOpts .right')).toHaveCount(1);
    await page.waitForTimeout(600);
    await page.locator('#quizVeil').click({ position: { x: 5, y: 5 } });
    await expect(page.locator('#qzInfo')).toHaveText('Vaka sınavı 2/3');
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: yalnız klavyeyle bir vaka kapanır (oklar, Enter, Boşluk, 1-4)', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 1);
    await page.keyboard.press('Space');
    await expect(page.locator('#ipucuSayi')).toHaveText('1');
    expect(await page.evaluate(() => !!C.S.isik)).toBe(true);
    // okla gezip her durakta Enter: örtüler açılır, nesneler seçilir
    for (let tur = 0; tur < 90 && (await hedefler(page)).length; tur++) {
        const yon = await page.evaluate(() => {
            if (B.tur !== 'tus') return 'ArrowRight';
            const D = G.vaka, i = D.nesne.findIndex((n) => n.hedef && !n.bulundu), L = M.duraklar(D, C.S.g.yon, C.S.g.olcek);
            if (B.hedef && B.hedef.tur === 'nesne' && B.hedef.i === i) return 'Enter';
            const YON = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }, Q = [[B.gx, B.gy, null]], var_ = new Set();
            while (Q.length) {                                       // hedefe giden en kısa ok yolu
                const [x, y, ilk] = Q.shift();
                for (const t of Object.keys(YON)) {
                    const h = M.komsu(L, x, y, ...YON[t]);
                    if (!h || var_.has(h)) continue;
                    if (h.tur === 'nesne' && h.i === i) return ilk || t;
                    var_.add(h); Q.push([h.x, h.y, ilk || t]);
                }
            }
            return 'Escape';
        });
        await page.keyboard.press(yon);
    }
    expect(await hedefler(page)).toEqual([]);
    for (let s = 1; s <= 3; s++) {
        await expect(page.locator('#qzInfo')).toHaveText(`Vaka sınavı ${s}/3`, { timeout: 6000 });
        await page.keyboard.press(String(await dogruSik(page) + 1));
    }
    await expect.poll(() => page.evaluate(() => STATS.stars.mutfak), { timeout: 6000 }).toBeGreaterThanOrEqual(2);
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: eski kayıt okunur, kapılar ve kanıt defteri', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('bilimdedektifi_stats', JSON.stringify({ cases: 4, found: 17, stars: { orman: 3, mutfak: 1, uzay: 2 } })));
    const hatalar = await ac(page);
    await expect(page.locator('#baslaYazi')).toHaveText('Devam et: Doğru kutu');
    await expect(page.locator('.caseCard:not(.kilitli)')).toHaveCount(5);          // 1-3 sırayla, uzay eskiden, vücut uzaydan sonra
    await page.locator('.caseCard.kilitli').first().click();
    await expect(page.locator('.edu-toast.show')).toContainText('kilitli');
    expect(await page.evaluate(() => G.state)).toBe('menu');
    await vakayaGir(page, 0);
    await page.evaluate(() => nesneSec(G.vaka.nesne.findIndex((n) => n.id === 'tilki')));
    await page.keyboard.press('p');
    await page.locator('#bQuit').click();
    await page.locator('#bDefter').click();
    await expect(page.locator('#defterSayi')).toHaveText('1/74');
    await expect(page.locator('.kart:not(.bos)')).toHaveText(/Tilki.*omurga/);
    await page.locator('.sekme[data-salon="deniz"]').click();
    await expect(page.locator('.kart.bos')).toHaveCount(10);
    await page.locator('#bDefterKapat').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bilimdedektifi_stats')))).toEqual({ cases: 4, found: 17, stars: { orman: 3, mutfak: 1, uzay: 2 }, defter: ['tilki'] });
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: menüde az resim iner, salon girilince iner; resim inmezse de oynanır', async ({ page }) => {
    const inen = [];
    page.on('response', (r) => { if (/oyun\/bilim-dedektifi\//.test(r.url())) inen.push(r.url().match(/([^/]+)\.webp/)[1]); });
    await ac(page);
    await page.waitForTimeout(500);
    expect([...new Set(inen)].sort()).toEqual(['duvar', 'muze']);
    await vakayaGir(page, 3);
    expect(inen).toContain('sahne_uzay');
    expect(inen).toContain('uzay');
    expect(inen).not.toContain('deniz');

    await page.route('**/oyun/bilim-dedektifi/*deniz*', (r) => r.abort());
    await page.evaluate(() => { startCase(SCENES[5]); G.tanit = 0; });
    await hazir(page);
    expect(await page.evaluate(() => C.S.yedek)).toBe(true);
    const [i] = await hedefler(page), y = await yeri(page, i);
    await page.mouse.click(y.x, y.y);
    await expect(page.locator('.yuva.dolu')).toHaveCount(1);
});

test('bilim-dedektifi: sekme gizlenince durur, son vakadan sonra sonuç ekranı', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 2);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect(await page.evaluate(() => G.state)).toBe('paused');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#bResume').click();
    expect(await page.evaluate(() => G.state)).toBe('playing');
    await vakayaGir(page, 15);
    await page.evaluate(() => finishCase());
    await expect(page.locator('#screen-result')).toHaveClass(/show/);
    await page.locator('#bAgain').click();
    expect(await page.evaluate(() => SCENES.indexOf(G.scene))).toBe(0);
    expect(hatalar).toEqual([]);
    // bütün yıldızlar tamamsa "eksik yıldız" demez
    await page.evaluate(() => { for (const v of SCENES) STATS.stars[v.id] = 3; startCase(SCENES[SCENES.length - 1]); });
    await hazir(page);
    await page.evaluate(() => finishCase());
    await expect(page.locator('#resTitle')).toHaveText('Müze düzene girdi!');
    await expect(page.locator('#resStats')).toContainText('48/48 yıldız');
    await expect(page.locator('#resStats')).toContainText('Eksik yıldızın kalmadı!');
});

/* ---- ekranlar: iframe'in gerçek ölçüleriyle */
const EKRAN = [['pc', 1334, 676], ['dizüstü', 1248, 634], ['tel', 358, 688], ['küçük tel', 328, 548], ['en küçük', 288, 476], ['yan', 812, 328]];
for (const [ad, w, h] of EKRAN) {
    test(`bilim-dedektifi: ${ad} ${w}×${h}: her şey ekranda, düğmeler büyük, mercek altında nesne okunur, dönünce kanıt korunur`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const tasma = (secici, enAz) => page.evaluate(([s, m]) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').flatMap((e) => {
            const k = e.getBoundingClientRect(), H = [];
            if (k.left < -1 || k.top < -1 || k.right > innerWidth + 1 || k.bottom > innerHeight + 1) H.push(`${s} taşıyor ${Math.round(k.left)},${Math.round(k.top)},${Math.round(k.right)},${Math.round(k.bottom)}`);
            if (m && (k.width < m || k.height < m)) H.push(`${s} küçük ${Math.round(k.width)}×${Math.round(k.height)}`);
            return H;
        }), [secici, enAz]);
        // menü: başlık ve Başla ilk bakışta görünür, yatay kayma yok
        expect(await tasma('h1, #bBasla', 0)).toEqual([]);
        expect(await page.evaluate(() => [...document.querySelectorAll('.caseCard, #bBasla, #bDefter')].filter((e) => e.offsetWidth < 44 || e.offsetHeight < 44).length)).toBe(0);
        expect(await page.evaluate(() => document.getElementById('screen-menu').scrollWidth <= innerWidth)).toBe(true);
        for (const i of [0, 7, 10]) {
            await vakayaGir(page, i);
            expect(await tasma('#gorev, #sahne, .yuva, #vakaCip', 0)).toEqual([]);
            expect(await tasma('#bPause, #bIpucu', 44)).toEqual([]);
            // hiçbir bilgi yazısı levhadan taşmaz ve levha sahneyi itmez
            const g = await page.evaluate(() => {
                const el = document.getElementById('gorev'), s = document.getElementById('sahne').getBoundingClientRect().top;
                const q = { tasan: 0, kay: 0 };
                for (const v of SCENES) for (const [k, y] of Object.entries({ ...v.hedef, ...v.oteki })) {
                    bilgi('iyi', V.NESNELER[k][0], y);
                    q.tasan = Math.max(q.tasan, el.scrollHeight - el.clientHeight);
                    q.kay = Math.max(q.kay, Math.abs(document.getElementById('sahne').getBoundingClientRect().top - s));
                }
                gorevYaz();
                return q;
            });
            expect(g.tasan).toBeLessThanOrEqual(1);
            expect(g.kay).toBeLessThanOrEqual(1);
            const boy = await page.evaluate(() => 84 * C.S.g.s * C.S.g.olcek * C.S.kat);
            expect(boy).toBeGreaterThanOrEqual(70);
        }
        // ekran dönünce bulunanlar korunur
        const [i] = await hedefler(page);
        await page.evaluate((n) => nesneSec(n), i);
        await page.setViewportSize({ width: h, height: w });
        await page.waitForTimeout(300);
        expect(await page.evaluate((n) => [G.vaka.nesne[n].bulundu, document.querySelectorAll('.yuva.dolu').length, C.S.w > 100 && C.S.h > 100], i)).toEqual([true, 1, true]);
        // sınav kartı ekrana sığar
        await page.setViewportSize({ width: w, height: h });
        await page.evaluate(() => G.vaka.nesne.forEach((n, k) => { if (n.hedef) nesneSec(k); }));
        await expect(page.locator('#quizVeil')).toHaveClass(/show/, { timeout: 6000 });
        await page.evaluate((d) => cevapla((d + 1) % 4), await dogruSik(page));
        await page.waitForTimeout(400);
        expect(await tasma('#quizKart, #qzAc', 0)).toEqual([]);
        expect(await tasma('#qzOpts button', 44)).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

test.describe('bilim-dedektifi: dokunma', () => {
    test.use({ hasTouch: true, viewport: { width: 344, height: 548 } });
    test('bilim-dedektifi: 360 piksellik telefonda her nesne gerçek dokunuşla seçilir', async ({ page }) => {
        const hatalar = await ac(page);
        for (const v of [0, 3, 6, 12]) {
            await vakayaGir(page, v);
            const n = await page.evaluate(() => { G.vaka.sec = ((f) => (i) => { window.SON = i; return f.call(G.vaka, i); })(G.vaka.sec); return G.vaka.nesne.length; });
            // son hedef sona kalsın: o seçilince arama biter
            const sira = await page.evaluate(() => G.vaka.nesne.map((q, i) => [q.hedef, i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]));
            expect(sira).toHaveLength(n);
            for (const i of sira) {
                const y = await yeri(page, i);
                await page.touchscreen.tap(y.x, y.y);
                expect(await page.evaluate(() => window.SON), `${v}. vaka, ${i}. nesne`).toBe(i);
            }
        }
        expect(hatalar).toEqual([]);
    });

    test('bilim-dedektifi: parmak basılıyken mercek parmağın üstünde; sürükleyip üstünde durunca bırakmak seçer', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'CDP dokunuşu yalnız Chromium');
        const hatalar = await ac(page);
        await vakayaGir(page, 0);
        const c = await page.context().newCDPSession(page), dok = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
        const H = await hedefler(page), a = await yeri(page, H[0]), b = await yeri(page, H[1]);
        await dok('touchStart', a);
        await page.waitForTimeout(450);
        await expect(page.locator('#etiket.show')).toContainText('Bırak: seç');
        const m = await page.locator('#cam').boundingBox();
        expect(m.x < 0 || m.x + m.width > 344).toBe(false);
        expect(a.y > m.y + m.height || a.x < m.x || a.x > m.x + m.width).toBe(true);      // parmak camı kapatmaz
        for (let k = 1; k <= 6; k++) await dok('touchMove', { x: a.x + (b.x - a.x) * k / 6, y: a.y + (b.y - a.y) * k / 6 });
        await dok('touchEnd');                                                               // durmadan bırakınca seçmez
        expect(await page.evaluate(() => G.vaka.bulunan.length)).toBe(0);
        await dok('touchStart', a);
        await dok('touchMove', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        await dok('touchMove', b);
        await page.waitForTimeout(500);
        await dok('touchEnd');
        expect(await page.evaluate((i) => G.vaka.nesne[i].bulundu, H[1])).toBe(true);
        expect(hatalar).toEqual([]);
    });
});
