// Bilim Dedektifi: büyüteçle arama, örtü açma, kanıt çerçeveleri, vaka sınavı, kayıt, klavye/dokunma, her ekranda sığma.
// Kurallar ve yerleşim: bilim-dedektifi-motor.mjs (Node)
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, C, M, V, B, SCENES, STATS, GORSEL, cv, startCase, finishCase, nesneSec, cevapla, ipucu, bilgi, gorevYaz, menuyeDon */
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
/** Sınavda şıklar açılınca (yeni soru kısa süre dokunuş almaz; yazılar okunacak kadar bekler) */
// oyun saati kare başına en çok 0,05 sn ilerler: ekran kartsız WebKit 2528×1208'de 4 kare/sn çizer, 2,5 oyun saniyesi 12 gerçek saniyeyi geçer
const sikHazir = (page) => expect.poll(() => page.evaluate(() => G.state === 'quiz' && G.vaka.asama === 'sinav' && !(G.vaka.kilit > 0)), { timeout: 60000 }).toBe(true);

test('bilim-dedektifi: ilk vaka baştan sona (fare): büyüteç adı, örtü, yanlış, beş kanıt, sınav, yıldız, kayıt, sıradaki vaka', async ({ page }) => {
    test.setTimeout(120000);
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
        await expect(page.locator('#qzInfo')).toHaveText(`Vaka sınavı ${s}/3`, { timeout: 9000 });
        await expect(page.locator('#qzOpts button')).toHaveCount(4);
        await sikHazir(page);
        await page.locator('#qzOpts button').nth(await dogruSik(page)).click();
        await expect(page.locator('#qzAc.iyi')).toContainText('Doğru!');
    }
    await expect(page.locator('.edu-toast.show')).toContainText('Vaka kapandı! 3 yıldız. Sıradaki: Sıcak ipuçları', { timeout: 9000 });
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
    await expect(page.locator('#quizVeil')).toHaveClass(/show/, { timeout: 8000 });
    await sikHazir(page);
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
        await expect(page.locator('#qzInfo')).toHaveText(`Vaka sınavı ${s}/3`, { timeout: 9000 });
        await sikHazir(page);
        await page.keyboard.press(String(await dogruSik(page) + 1));
    }
    await expect.poll(() => page.evaluate(() => STATS.stars.mutfak), { timeout: 9000 }).toBeGreaterThanOrEqual(2);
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

/* ---- denetim turu 1: hızlı dokunan çocuk, okunacak kadar kalan yazılar, herkese çıkan ilk bilgi */
/** Arkasında hedef olmayan nesne duran örtü: numarası, nesnesi, ekrandaki yeri */
const yanlisOrtu = (page) => page.evaluate(() => {
    const i = G.vaka.ortu.findIndex((o) => !o.acik && o.nesne >= 0 && !G.vaka.nesne[o.nesne].hedef), k = M.ortuKutu(G.vaka.ortu[i], C.S.g.yon, C.S.g.olcek), t = cv.getBoundingClientRect();
    return { i, n: G.vaka.ortu[i].nesne, x: t.left + C.ekranX(k.cx), y: t.top + C.ekranY(k.cy) };
});

for (const [ad, dokunmatik] of [['fare', false], ['dokunma', true]]) {
    test.describe(`bilim-dedektifi: ${ad}`, () => {
        test.use(dokunmatik ? { hasTouch: true, viewport: { width: 358, height: 688 } } : {});
        const bas = (page, y) => (dokunmatik ? page.touchscreen.tap(y.x, y.y) : page.mouse.click(y.x, y.y));

        test(`bilim-dedektifi: örtüye çift dokunmak arkadakini seçmez, az sonra dokunmak seçer (${ad})`, async ({ page }) => {
            const hatalar = await ac(page);
            await vakayaGir(page, 0);
            const o = await yanlisOrtu(page);
            await bas(page, o); await bas(page, o);
            await page.waitForTimeout(80);
            expect(await page.evaluate((q) => [G.vaka.ortu[q.i].acik, G.vaka.nesne[q.n].elendi, G.vaka.yanlis], o)).toEqual([true, false, 0]);
            await page.waitForTimeout(550);
            await bas(page, await yeri(page, o.n));
            await expect.poll(() => page.evaluate((q) => [G.vaka.nesne[q.n].elendi, G.vaka.yanlis], o)).toEqual([true, 1]);
            expect(hatalar).toEqual([]);
        });

        test(`bilim-dedektifi: açıklamayı çift dokunuşla geçen sıradaki soruyu yanıtlamış olmaz (${ad})`, async ({ page }) => {
            const hatalar = await ac(page);
            await vakayaGir(page, 0);
            await page.evaluate(() => G.vaka.nesne.forEach((n, i) => { if (n.hedef) nesneSec(i); }));
            await sikHazir(page);
            await page.evaluate((d) => cevapla(d), await dogruSik(page));
            await page.waitForTimeout(700);
            const k = await page.locator('#qzOpts button').nth(1).boundingBox(), y = { x: k.x + k.width / 2, y: k.y + k.height / 2 };
            await bas(page, y); await page.waitForTimeout(60); await bas(page, y); await page.waitForTimeout(60); await bas(page, y);
            await page.waitForTimeout(100);
            expect(await page.evaluate(() => [G.vaka.soruNo, G.vaka.asama])).toEqual([1, 'sinav']);
            await sikHazir(page);
            await bas(page, y);
            await expect.poll(() => page.evaluate(() => G.vaka.asama)).toBe('cevap');
            expect(hatalar).toEqual([]);
        });
    });
}

test('bilim-dedektifi: bulunan kanıtın yerine hemen gelen ikinci tıklama komşuyu seçmez', async ({ page }) => {
    await page.setViewportSize({ width: 358, height: 688 });
    await ac(page);
    await vakayaGir(page, 0);
    // komşusu yakın olan bir kanıt aranır: ilk tıklama kanıtı, aynı noktaya ikincisi (kilit olmasa) başka şeyi seçerdi
    const y = await page.evaluate(() => {
        const pay = Math.min(46, Math.max(14, 17 / C.S.g.s)), t = cv.getBoundingClientRect();
        for (let k = 0; k < 400; k++) {
            startCase(SCENES[k % 16]); G.tanit = 0;
            const D = G.vaka, { yon, olcek } = C.S.g;
            for (let i = 0; i < D.nesne.length; i++) {
                if (!D.nesne[i].hedef) continue;
                const b = M.gorunenKutu(D, i, yon, olcek);
                for (const [dx, dy] of [[-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45], [-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
                    const x = b.cx + dx * b.w, yy = b.cy + dy * b.h, h = M.vur(D, yon, olcek, x, yy, pay);
                    if (!h || h.tur !== 'nesne' || h.i !== i) continue;
                    const o = D.nesne[i].ortu >= 0 ? D.ortu[D.nesne[i].ortu] : {}, once = [D.nesne[i].bulundu, o.acik];
                    D.nesne[i].bulundu = true; o.acik = true;
                    const h2 = M.vur(D, yon, olcek, x, yy, pay);
                    D.nesne[i].bulundu = once[0]; o.acik = once[1];
                    if (h2) return { x: t.left + C.ekranX(x), y: t.top + C.ekranY(yy) };
                }
            }
        }
        return null;
    });
    expect(y).not.toBeNull();
    await hazir(page);
    await page.mouse.click(y.x, y.y); await page.mouse.click(y.x, y.y);
    await page.waitForTimeout(80);
    const say = () => page.evaluate(() => [G.vaka.bulunan.length, G.vaka.yanlis, G.vaka.ortu.filter((o) => o.acik).length]);
    const [bulunan, yanlis, acik] = await say();
    expect([bulunan, yanlis]).toEqual([1, 0]);
    expect(acik).toBeLessThanOrEqual(1);
});

test('bilim-dedektifi: seçip hemen molada vakayı baştan alınca yeni vakanın ilk dokunuşu yutulmaz', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.37; });            // baştan alınca nesneler aynı yere gelsin
    const hatalar = await ac(page);
    await vakayaGir(page, 0);
    const i = await page.evaluate(() => G.vaka.nesne.findIndex((n) => !n.hedef && n.acik)), y = await yeri(page, i);
    const elendi = () => page.evaluate((n) => G.vaka.nesne[n].elendi, i);
    await page.mouse.click(y.x, y.y);
    expect(await elendi()).toBe(true);
    await page.keyboard.press('p');
    await page.evaluate(() => document.getElementById('bYeniden').click());
    await page.waitForFunction(() => G.state === 'playing' && G.hazir);
    expect(await elendi()).toBe(false);
    expect(await yeri(page, i)).toEqual(y);
    await page.mouse.click(y.x, y.y);
    expect(await elendi()).toBe(true);
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: klavyede örtü açılınca imleç arkadaki nesnededir; hızlı Enter-Enter seçmez, sonraki Enter seçer', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 0);
    const o = await yanlisOrtu(page);
    await page.keyboard.press('ArrowRight');
    await page.evaluate((q) => { const h = M.duraklar(G.vaka, C.S.g.yon, C.S.g.olcek).find((d) => d.tur === 'ortu' && d.i === q.i); Object.assign(B, { gx: h.x, gy: h.y, hedef: { tur: 'ortu', i: q.i }, sure: 0 }); }, o);
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    expect(await page.evaluate((q) => [G.vaka.ortu[q.i].acik, G.vaka.yanlis, B.hedef], o)).toEqual([true, 0, { tur: 'nesne', i: o.n }]);
    await page.waitForTimeout(600);
    await expect(page.locator('#etiket.show')).toHaveText(await page.evaluate((i) => G.vaka.nesne[i].ad, o.n));
    await page.keyboard.press('Enter');
    expect(await page.evaluate((q) => [G.vaka.nesne[q.n].elendi, G.vaka.yanlis], o)).toEqual([true, 1]);
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: açıklama okunacak kadar kalır, dokununca geçer; ipucu bitince sözü sade', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 0);
    await page.evaluate(() => { ipucu(); ipucu(); ipucu(); });
    await expect(page.locator('#gorev')).toContainText('İpucun kalmadı.');
    await page.evaluate(() => G.vaka.nesne.forEach((n, i) => { if (n.hedef) nesneSec(i); }));
    // son kanıtın gerekçesi: 2,5 saniyeden önce sınav gelmez; ipucu tuşu ya da düğmesi gerekçeyi silmez
    const gerekce = await page.locator('#gorev').textContent();
    await page.keyboard.press('Space');
    await page.evaluate(() => ipucu());
    await expect(page.locator('#gorev')).toHaveText(gerekce);
    await page.waitForTimeout(2200);
    expect(await page.evaluate(() => G.vaka.asama)).toBe('gecis');
    await sikHazir(page);
    await page.evaluate((d) => cevapla(d), await dogruSik(page));
    await page.waitForTimeout(2200);
    expect(await page.evaluate(() => [G.vaka.asama, G.vaka.soruNo])).toEqual(['cevap', 0]);
    await page.locator('#bGec').click();                                      // "Devam" düğmesi beklemeden geçer
    await expect(page.locator('#qzInfo')).toHaveText('Vaka sınavı 2/3', { timeout: 1000 });
    await expect(page.locator('#bGec')).toBeHidden();
    // basılı kalan tuş (kendini yineler) soruyu yanıtlamaz
    await page.keyboard.down('1');
    for (let i = 0; i < 16; i++) { await page.waitForTimeout(100); await page.keyboard.down('1'); }
    await page.keyboard.up('1');
    expect(await page.evaluate(() => [G.vaka.asama, G.vaka.soruNo])).toEqual(['sinav', 1]);
    // son kanıttan sonra sahneye dokununca da beklenmez
    await vakayaGir(page, 1);
    await page.evaluate(() => G.vaka.nesne.forEach((n, i) => { if (n.hedef) nesneSec(i); }));
    await page.waitForTimeout(700);
    await page.locator('#cv').click({ position: { x: 60, y: 60 } });
    await expect(page.locator('#quizVeil')).toHaveClass(/show/, { timeout: 600 });
    expect(hatalar).toEqual([]);
});

for (const [ad, sade, davran] of [
    ['fareyi hemen oynatan', false, async (page, i) => page.mouse.move(300 + (i % 9) * 20, 300)],
    ['hemen dokunan', false, async (page, i) => { if (i === 1) { const o = await yanlisOrtu(page); await page.mouse.click(o.x, o.y); } }],
    ['az hareket isteyen', true, async () => {}],
    ['bekleyen', false, async () => {}],
]) {
    test(`bilim-dedektifi: ilk vakada "nasıl oynanır" yazısı herkese bir kez çıkar: ${ad}`, async ({ page }) => {
        test.setTimeout(90000);
        if (sade) await page.emulateMedia({ reducedMotion: 'reduce' });
        const hatalar = await ac(page);
        await page.locator('#bBasla').click();
        await hazir(page);
        await expect(page.locator('#gorev')).toHaveText('5 omurgalı hayvan bul');           // önce görev okunur
        const Y = [];
        for (let i = 0; i < 75; i++) { await davran(page, i); Y.push(await page.locator('#gorev').textContent()); await page.waitForTimeout(100); }
        const L = Y.map((x) => x.startsWith('Çalıların arkasına da bak!'));
        expect(L.filter(Boolean).length, 'okunacak kadar kalır').toBeGreaterThanOrEqual(20);
        expect(L.filter((x, i) => x && !L[i - 1]).length, 'bir kez').toBe(1);
        // ikinci vakada çıkmaz
        await vakayaGir(page, 1);
        await page.waitForTimeout(3000);
        await expect(page.locator('#gorev')).toHaveText('4 ısı kaynağı bul');
        expect(hatalar).toEqual([]);
    });
}

test('bilim-dedektifi: yatay tablette vaka numarası ve kanıt adları kesilmez (900-1194 px)', async ({ page }) => {
    const hatalar = await ac(page);
    const K = [];
    for (const [w, h] of [[868, 560], [928, 620], [992, 676], [1048, 700], [1080, 740], [1148, 728], [1162, 742], [1194, 742]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const i of [0, 5, 9, 13, 15]) {
            await vakayaGir(page, i);
            K.push(...await page.evaluate(([gen, no]) => {
                const H = [], tasan = (e) => e.scrollWidth > e.clientWidth + 1;
                for (const e of document.querySelectorAll('#vakaCip, #vakaCip > span')) if (e.offsetParent && tasan(e)) H.push(`${gen}: vaka ${no + 1} hapı ${e.scrollWidth}/${e.clientWidth}`);
                document.querySelectorAll('.yuva .ad').forEach((e) => {                     // en uzun adlar da sığsın
                    for (const ad of ['Deniz kaplumbağası', 'Ekmek kızartma makinesi', 'Kuyruklu yıldız', 'Zeytinyağı']) { e.textContent = ad; if (tasan(e)) H.push(`${gen}: ${ad} ${e.scrollWidth}/${e.clientWidth}`); }
                });
                return H;
            }, [w, i]));
        }
    }
    expect([...new Set(K)]).toEqual([]);
    expect(hatalar).toEqual([]);
});

/* ---- ekranlar: iframe'in gerçek ölçüleriyle */
const EKRAN = [['pc', 1334, 676], ['dizüstü', 1248, 634], ['tel', 358, 688], ['küçük tel', 328, 548], ['en küçük', 288, 476], ['yan', 812, 328], ['yatay tablet', 992, 676],
    ['okul bilgisayarı', 1334, 533], ['geniş pencere', 1888, 853], ['akıllı tahta', 2528, 1208], ['çok geniş', 3408, 1208], ['basık', 1000, 470]];
for (const [ad, w, h] of EKRAN) {
    test(`bilim-dedektifi: ${ad} ${w}×${h}: her şey ekranda, düğmeler büyük, mercek altında nesne okunur, dönünce kanıt korunur`, async ({ page }) => {
        test.setTimeout(180000);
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
            // bütün nesneler tuvalin içinde: 16 vaka, her biri 5 dizilişle
            if (i === 0) expect(await page.evaluate(() => {
                const H = [];
                for (const v of SCENES) for (let t = 0; t < 5; t++) {
                    const K = new M.Vaka(v, V.SALONLAR[v.salon], V.NESNELER, { tohum: t * 7 + 1, olcu: (a) => GORSEL.olcu(a) }), g = C.S.g, ic = (a, b, c, d) => Math.max(0, Math.min(a + b, c + d) - Math.max(a, c)) / b;
                    K.nesne.forEach((n, k) => { const q = M.gorunenKutu(K, k, g.yon, g.olcek), o = ic(q.x, q.w, g.x, g.w) * ic(q.y, q.h, g.y, g.h); if (o < 0.9) H.push(`${v.id} ${n.ad}: yüzde ${Math.round(o * 100)}`); });
                }
                return H;
            })).toEqual([]);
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
        await sikHazir(page);
        await page.evaluate((d) => cevapla((d + 1) % 4), await dogruSik(page));
        await page.waitForTimeout(400);
        // 96 sorunun hiçbiri, en uzun açıklamasıyla da kartı kaydırtmaz
        expect(await page.evaluate(() => {
            const H = [], kart = document.getElementById('quizKart'), [soru, ac, siklar] = ['qzText', 'qzAc', 'qzOpts'].map((x) => document.getElementById(x)), eski = [soru.textContent, ac.innerHTML, siklar.innerHTML];
            for (const v of SCENES) v.sorular.forEach((q, i) => {
                soru.textContent = q[0];
                [q[1], ...q[2]].forEach((s, k) => { siklar.children[k].lastChild.textContent = s; });
                ac.firstChild.textContent = `Doğrusu: ${q[1]}.`; ac.lastChild.textContent = ' ' + q[3];
                if (kart.scrollHeight > kart.clientHeight + 1) H.push(`${v.id} ${i + 1}: ${kart.scrollHeight}/${kart.clientHeight}`);
            });
            soru.textContent = eski[0]; ac.innerHTML = eski[1]; siklar.innerHTML = eski[2];
            return H;
        })).toEqual([]);
        expect(await tasma('#quizKart, #qzAc', 0)).toEqual([]);
        expect(await tasma('#qzOpts button, #bGec', 44)).toEqual([]);
        // "Devam" düğmesi başlıkla ve Zıpzıp'la çakışmaz
        expect(await page.evaluate(() => { const g = document.getElementById('bGec').getBoundingClientRect(), i = document.getElementById('qzInfo').getBoundingClientRect(); return i.right <= g.left && g.width >= 44; })).toBe(true);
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

/** Dokunma olayı (iki motorda da çalışsın diye elle): ikinci parmak isPrimary değildir ve "click" üretmez */
const parmak = (page, tur, id, x, y, birinci) => page.evaluate(([t, i, a, b, ilk]) => {
    (document.elementFromPoint(a, b) || document.body).dispatchEvent(new PointerEvent(t, { pointerId: i, clientX: a, clientY: b, pointerType: 'touch', isPrimary: ilk, bubbles: true, cancelable: true }));
}, [tur, id, x, y, !!birinci]);

test('bilim-dedektifi: ekranda duran parmak merceği kapatmaz; öbür parmak nesneyi, şıkkı ve Devam düğmesini seçer', async ({ page }) => {
    const hatalar = await ac(page);
    await vakayaGir(page, 0);
    const n = await page.evaluate(() => G.vaka.nesne.findIndex((q) => !q.hedef && q.ortu < 0)), y = await yeri(page, n), k = await page.locator('#cv').boundingBox();
    const dur = [k.x + 8, k.y + k.height - 8];
    await parmak(page, 'pointerdown', 51, ...dur, true);
    await parmak(page, 'pointerdown', 52, y.x, y.y);
    await page.waitForTimeout(400);
    await parmak(page, 'pointermove', 51, dur[0] + 1, dur[1]);                               // tableti tutan parmak kıpırdar, sonra kalkar
    await parmak(page, 'pointerup', 51, ...dur, true);
    expect(await page.evaluate(() => [B.basili, G.vaka.yanlis]), 'bakan parmağın merceği açık').toEqual([true, 0]);
    await parmak(page, 'pointerup', 52, y.x, y.y);
    expect(await page.evaluate((i) => [B.basili, G.vaka.yanlis, G.vaka.nesne[i].elendi], n)).toEqual([false, 1, true]);
    await page.evaluate(() => G.vaka.nesne.forEach((q, i) => { if (q.hedef) nesneSec(i); }));
    await sikHazir(page);
    await parmak(page, 'pointerdown', 53, 2, 2, true);
    const sik = await page.locator('#qzOpts button').first().boundingBox(), sikOrta = [sik.x + sik.width / 2, sik.y + sik.height / 2];
    await parmak(page, 'pointerdown', 55, ...sikOrta);
    await page.waitForTimeout(1000);
    await parmak(page, 'pointerup', 55, ...sikOrta);
    expect(await page.evaluate(() => G.vaka.asama), 'şıkkın üstünde uzun duran parmak yanıt sayılmaz').toBe('sinav');
    for (const [secici, sonra] of [['#qzOpts button >> nth=1', 'cevap'], ['#bGec', 'sinav']]) {
        await page.waitForTimeout(700);
        const d = await page.locator(secici).boundingBox(), o = [d.x + d.width / 2, d.y + d.height / 2];
        await parmak(page, 'pointerdown', 54, ...o);
        await parmak(page, 'pointerup', 54, ...o);
        await expect.poll(() => page.evaluate(() => G.vaka.asama), { timeout: 2000 }).toBe(sonra);         // kendiliğinden geçiş 5 sn'den uzun
    }
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: son yanıttan sonra çıkılsa da vaka yazılır, beklenince ikinci kez yazılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    const kayit = () => page.evaluate(() => [JSON.parse(localStorage.getItem('bilimdedektifi_stats') || '{}').cases || 0, JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').length]);
    await vakayaGir(page, 0);
    await page.evaluate(() => G.vaka.nesne.forEach((n, i) => { if (n.hedef) nesneSec(i); }));
    for (let s = 0; s < 3; s++) {
        await sikHazir(page);
        expect(await kayit()).toEqual([0, 0]);
        await page.evaluate((d) => cevapla(d), await dogruSik(page));
        if (s < 2) { await page.waitForTimeout(600); await page.locator('#bGec').click(); }
    }
    expect(await page.evaluate(() => G.vaka.asama), 'son açıklama ekranda').toBe('cevap');
    expect(await kayit()).toEqual([1, 1]);
    await page.waitForTimeout(600);
    await page.locator('#bGec').click();
    await expect.poll(() => page.evaluate(() => G.scene.id), { timeout: 15000 }).toBe('mutfak');
    expect(await kayit()).toEqual([1, 1]);
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: menüde ve son ekranda Enter büyük düğmeye basar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await page.evaluate(() => G.scene.id)).toBe('orman');
    await page.evaluate(() => { for (const v of SCENES) STATS.stars[v.id] = 2; startCase(SCENES[15]); finishCase(); });
    await expect(page.locator('#screen-result')).toHaveClass(/show/);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => G.state)).toBe('playing');
    expect(hatalar).toEqual([]);
});

test('bilim-dedektifi: dar telefonda 16 kapı aynı boyda, adlar birbirine binmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => { for (const v of SCENES) STATS.stars[v.id] = 2; menuyeDon(); });
    // Yazıyı Linux ve Android 1-2 px geniş çizer: aynı ölçüm %5 genişletilmiş yazıyla da yapılır
    for (const genis of [false, true]) for (const [w, h] of [[288, 476], [328, 548], [358, 688], [651, 317]]) {
        if (genis) await page.addStyleTag({ content: '.caseName { word-spacing: 1px; letter-spacing: .02em !important; }' });
        await page.setViewportSize({ width: w, height: h });
        expect(await page.evaluate(() => {
            const K = [...document.querySelectorAll('.caseCard')], en = K.map((k) => k.querySelector('.kapi').getBoundingClientRect().width), H = [];
            if (Math.max(...en) - Math.min(...en) > 1) H.push(`kapı boyları ${Math.min(...en)}-${Math.max(...en)}`);
            const Y = K.map((k) => { const g = document.createRange(); g.selectNodeContents(k.querySelector('.caseName')); return g.getBoundingClientRect(); });
            Y.forEach((a, i) => Y.slice(0, i).forEach((b, j) => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) H.push(`${j + 1} ile ${i + 1} biniyor`); }));
            return H;
        }), `${w}×${h}${genis ? ' geniş yazı' : ''}`).toEqual([]);
    }
    expect(hatalar).toEqual([]);
});
