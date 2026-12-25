/* Sayılarla Boyama (Mozaik Avlusu): gerçek işaretçi, çok parmak, klavye, kayıt, avlu, altı boy. Chromium ve WebKit'te koşar.
   Kural (bölge, çizgi, yıldız, robotlar, yerleşim): tests/sayilarla-boyama-motor.mjs */
'use strict';

/* global GameEngine, Progress, SayilarlaBoyamaMotor */
const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const SLUG = 'sayilarla-boyama', KAYIT = 'sayilarlaboyama_mozaik';
const test = hubTesti(SLUG);
test.use({ viewport: { width: 1024, height: 768 } });

// ---------------------------------------------------------------- yardımcılar
const secili = (page) => page.locator('.sbn-swatch.active');
const dolu = (page) => page.locator('.sbn-cell[data-colored="true"]');
const seviye = (page) => page.evaluate(() => GameEngine.getCurrentLevel());
const yildiz = (page, s) => page.evaluate((n) => Progress.getLevelStars('sayilarla-boyama', n), s);
const kayit = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KAYIT);
/** Oyunu açar, istenen resme geçer; açılışın çift dokunuş payı geçene kadar bekler. */
async function ac(page, no = 1) {
    await oyunuAc(page, SLUG);
    if (no > 1) await page.evaluate((s) => GameEngine.startGame(GameEngine.getCurrentGame(), s), no);
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-ekran', 'oyun');
    await page.waitForTimeout(520);
}
/** Oyundan hub'a döner: araç çubuğundaki ev */
const cik = async (page) => { await page.getByRole('button', { name: 'Ana sayfa' }).first().click(); await expect(page.locator('.sbn-kap')).toHaveCount(0); };
/** Yuvaların ortası (ekran pikseli); yalnız görünen parça */
const yer = (page, sec) => page.locator(sec).evaluateAll((L) => L.filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, i: +e.dataset.i, n: +e.dataset.num }; }));
/** Sıradaki taş: seçili numaranın görünen ilk boş yuvası. null: resim bitti. */
const sirada = (page) => page.evaluate(() => {
    if (!document.querySelector('.sbn-kap[data-ekran="oyun"]')) return null;
    const s = document.querySelector('.sbn-swatch.active'), c = [...document.querySelectorAll(`.sbn-cell[data-num="${s.dataset.num}"][data-colored="false"]`)].find((e) => !e.hidden);
    if (!c || document.querySelector('.sbn-grid.kayiyor')) return 0;
    const b = c.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, i: +c.dataset.i };
});
/** Palete dokunmadan tek tek döşer; kaç taş konduğunu verir */
async function dose(page, tas = Infinity, bas = (k) => page.mouse.click(k.x, k.y)) {
    let n = 0;
    while (n < tas) { const k = await sirada(page); if (k === null) break; if (!k) { await page.waitForTimeout(60); continue; } await bas(k); n++; }
    return n;
}
/** Yapay parmak: iki motorda da aynı çok parmaklı olay sırası */
const parmak = (page, ad, id, k) => page.evaluate(([a, p, q]) => {
    const h = a === 'pointerdown' ? document.elementFromPoint(q.x, q.y) : document;
    h.dispatchEvent(new PointerEvent(a, { bubbles: true, cancelable: true, pointerId: p, pointerType: 'touch', clientX: q.x, clientY: q.y, isPrimary: p === 1 }));
}, [ad, id, k]);

// ---------------------------------------------------------------- akış
test('ilk açılış: menü yok, kumda 1-2-3, üç kâse, 1 seçili; el gösterir ama taş koymaz', async ({ page }) => {
    await ac(page);
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'kalp');
    await expect(page.locator('.sbn-swatch')).toHaveCount(3);
    await expect(secili(page)).toHaveAttribute('data-num', '1');
    await expect(page.locator('.sbn-balon')).toHaveText('1’leri döşe!');
    expect(new Set(await page.locator('.sbn-cell').allInnerTexts())).toEqual(new Set(['1', '2', '3']));
    await page.waitForTimeout(1800);
    await expect(dolu(page), 'gösteri taş koymaz').toHaveCount(0);
    expect(await kayit(page)).toBeNull();
});

test('palete hiç dokunmadan ilk resim kusursuz biter: yıldız son taşta, resim avluya oturur, sıradaki kendi gelir, pencere yok', async ({ page }) => {
    await ac(page);
    const tas = await page.locator('.sbn-cell').count();
    await dose(page, tas - 1);
    expect(await yildiz(page, 1), 'bitmeden yıldız yok').toBe(0);
    await dose(page, 1);
    expect(await yildiz(page, 1), 'yıldız son taşta yazılı').toBe(3);
    expect(await kayit(page)).toMatchObject({ b: ['kalp'], r: {}, p: 0 });
    await expect(page.locator('.sbn-ad strong')).toHaveText('Kalp!', { timeout: 4000 });
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-ekran', 'avlu', { timeout: 4000 });
    await expect(page.locator('.sbn-yer[data-ad="kalp"]')).toHaveClass(/biten/);
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz', { timeout: 4000 });
    expect(await seviye(page)).toBe(2);
    await expect(page.locator('#level-complete')).toBeHidden();
});

test('çizgi: yalnız başladığı bölgeyi döşer, numara bitince durur; sıradaki numara kendiliğinden seçilir', async ({ page }) => {
    await ac(page);
    const H = await yer(page, '.sbn-cell'), al = (n) => H.filter((k) => k.n === n), en = 7;
    const ust = al(1).filter((k) => k.i < 2 * en && k.i % en < 3);
    await page.mouse.move(ust[0].x, ust[0].y); await page.mouse.down();
    for (const k of ust.slice(1)) await page.mouse.move(k.x, k.y, { steps: 3 });
    const oteki = al(1).find((k) => k.i === 1 * en + 5);
    await page.mouse.move(ust[0].x, ust[0].y); await page.mouse.move(ust[0].x, ust[0].y - 200); await page.mouse.move(oteki.x, ust[0].y - 200); await page.mouse.move(oteki.x, oteki.y);
    await page.mouse.up();
    await expect(dolu(page), 'aynı numaranın öteki bölgesi döşenmez').toHaveCount(ust.length);
    for (const k of al(1)) await page.mouse.click(k.x, k.y);
    await expect(secili(page)).toHaveAttribute('data-num', '2');
    await expect(page.locator('.sbn-cell.sbn-hint'), 'Kalp: yeni numaranın yuvaları kısa süre parlar').toHaveCount(al(2).length);
    // 2'nin son bölgesini bitiren çizgi 3'e girince 3 döşenmez
    const alt = al(2).filter((k) => k.i >= 5 * en), orta = al(2).filter((k) => k.i < 5 * en);
    for (const k of orta) await page.mouse.click(k.x, k.y);
    await page.mouse.move(alt[0].x, alt[0].y); await page.mouse.down();
    for (const k of alt.slice(1)) await page.mouse.move(k.x, k.y, { steps: 4 });
    const uc = al(3).pop(); await page.mouse.move(uc.x, uc.y, { steps: 6 }); await page.mouse.up();
    await expect(secili(page)).toHaveAttribute('data-num', '3');
    await expect(page.locator('.sbn-cell[data-num="3"][data-colored="true"]')).toHaveCount(0);
});

test('hızlı parmak taş atlamaz: bir sıra iki olayla geçilir', async ({ page }) => {
    await ac(page);
    await page.locator('.sbn-swatch[data-num="2"]').click();
    const S = (await yer(page, '.sbn-cell[data-num="2"]')).filter((k) => Math.floor(k.i / 7) === 2);
    expect(S).toHaveLength(7);
    await page.mouse.move(S[0].x, S[0].y); await page.mouse.down(); await page.mouse.move(S[6].x, S[6].y); await page.mouse.up();
    for (const k of S) await expect(page.locator(`.sbn-cell[data-i="${k.i}"]`)).toHaveAttribute('data-colored', 'true');
});

test('yanlış: taş konmaz, söz söylenir, doğru kâse sallanır; ikincide parlar; yıldız düşer', async ({ page }) => {
    await ac(page, 2);
    const uc = (await yer(page, '.sbn-cell[data-num="3"]'))[0];
    await page.mouse.click(uc.x, uc.y);
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 3. Elindeki 1.');
    await expect(page.locator('.sbn-swatch[data-num="3"]')).toHaveClass(/sbn-salla/);
    await expect(page.locator('.sbn-swatch[data-num="3"]')).not.toHaveClass(/sbn-parla/);
    await expect(dolu(page)).toHaveCount(0);
    await page.mouse.click(uc.x, uc.y);
    await expect(page.locator('.sbn-swatch[data-num="3"]')).toHaveClass(/sbn-parla/);
    await expect(secili(page), 'kâseyi çocuk seçer').toHaveAttribute('data-num', '1');
    await page.mouse.click(uc.x, uc.y);
    await dose(page);
    expect(await yildiz(page, 2), '45 taşta 3 yanlış: iki yıldız').toBe(2);
});

test('ikinci resimden sonra yuvalar parlamaz; sekiz saniye dokunmayana parlar', async ({ page }) => {
    await ac(page, 2);
    await page.evaluate(() => { window.__ipucu = []; const t0 = performance.now(); new MutationObserver((L) => L.forEach((m) => { if (m.target.classList.contains('sbn-hint')) window.__ipucu.push(performance.now() - t0); })).observe(document.querySelector('.sbn-grid'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    const bir = await page.locator('.sbn-cell[data-num="1"]').count();
    await dose(page, bir);
    await expect(secili(page)).toHaveAttribute('data-num', '2');
    const t = await page.evaluate(() => performance.now());
    expect(await page.evaluate(() => window.__ipucu.length), 'numara değişince parlama yok').toBe(0);
    await expect(page.locator('.sbn-cell.sbn-hint').first()).toBeAttached({ timeout: 10000 });
    expect(await page.evaluate((a) => performance.now() - a, t)).toBeGreaterThan(7300);
});

// ---------------------------------------------------------------- parmaklar
test('bir parmak dururken öteki döşer; duran avuç yanlış saydırmaz; kesilen dokunuş çizgiyi bitirir', async ({ page }) => {
    await ac(page);
    const H = await yer(page, '.sbn-cell'), bir = H.filter((k) => k.n === 1 && k.i < 14 && k.i % 7 < 3), iki = H.find((k) => k.n === 2 && k.i >= 14);
    await parmak(page, 'pointerdown', 7, iki);                         // avuç yanlış yuvada durur
    await parmak(page, 'pointerdown', 1, bir[0]);
    await parmak(page, 'pointermove', 1, bir[1]);
    await page.waitForTimeout(750);
    await parmak(page, 'pointerup', 7, iki);
    await parmak(page, 'pointermove', 1, bir[bir.length - 2]);
    await expect(page.locator(`.sbn-cell[data-i="${bir[bir.length - 2].i}"]`), 'avucun kalkması çizgiyi kesmez').toHaveAttribute('data-colored', 'true');
    await parmak(page, 'pointercancel', 1, bir[0]);
    const n = await dolu(page).count();
    await parmak(page, 'pointermove', 1, bir[bir.length - 1]);
    await expect(dolu(page), 'kesilen dokunuş artık döşemez').toHaveCount(n);
    expect((await kayit(page)).r.kalp.y, 'duran avuç yanlış değil').toBe(0);
    await expect(page.locator('.sbn-balon')).not.toHaveText(/Elindeki/);
});

// ---------------------------------------------------------------- klavye
test.describe('klavye', () => {
    for (const no of [1, 10]) test(`yalnız klavyeyle ${no}. resim biter`, async ({ page }) => {
        test.setTimeout(120000);
        await ac(page, no);
        await page.keyboard.press('ArrowDown');
        await expect(page.locator('.sbn-cell:focus')).toHaveCount(1);
        const ilkNo = Number(await secili(page).getAttribute('data-num'));
        for (const n of [ilkNo + 1, ilkNo]) { await page.keyboard.press(String(n % 10)); await expect(secili(page)).toHaveAttribute('data-num', String(n)); }
        // Oklarla en kısa yol: görünen yuvalar arasında motorun ok kuralıyla aranır
        const yol = () => page.evaluate((n) => {
            const M = SayilarlaBoyamaMotor, s = document.querySelector('.sbn-swatch.active'), a = document.activeElement;
            if (!document.querySelector('.sbn-kap[data-ekran="oyun"]')) return null;
            if (!a.classList.contains('sbn-cell')) return ['ArrowDown'];
            const en = M.coz(n).en, L = [...document.querySelectorAll('.sbn-cell')].filter((c) => !c.hidden).map((c) => ({ i: +c.dataset.i, x: c.dataset.i % en, y: Math.floor(c.dataset.i / en), h: c.dataset.num === s.dataset.num && c.dataset.colored === 'false' }));
            const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, sira = [[L.find((k) => k.i === +a.dataset.i), []]], gor = new Set();
            while (sira.length) { const [k, t] = sira.shift(); if (k.h) return t.concat('Enter'); if (gor.has(k.i)) continue; gor.add(k.i); Object.keys(YON).forEach((ok) => { const g = M.yakin(L, k, YON[ok]); if (g) sira.push([g, t.concat(ok)]); }); }
            return [];
        }, no);
        for (let t = await yol(); t; t = await yol()) { for (const k of t) await page.keyboard.press(k); if (!t.length) await page.waitForTimeout(80); }
        expect(await yildiz(page, no)).toBe(3);
    });
});

// ---------------------------------------------------------------- kayıt
test('yarım resim: on taş, iki yanlış ve işlemler çıkıp dönünce de yenileyince de aynı', async ({ page }) => {
    await ac(page, 10);
    await dose(page, 10);
    const baska = (await yer(page, '.sbn-cell[data-num="7"]:not(.ogret)'))[0];
    await page.mouse.click(baska.x, baska.y); await page.mouse.click(baska.x, baska.y);
    const hal = () => page.evaluate(() => [...document.querySelectorAll('.sbn-cell')].map((c) => c.textContent + c.dataset.colored).join());
    const once = await hal(), k = await kayit(page);
    expect(k.r.nar.y).toBe(2);
    await page.reload(); await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'nar', { timeout: 20000 });
    expect(await hal()).toBe(once);
    expect(await seviye(page)).toBe(10);
    await cik(page);
    expect(await kayit(page)).toEqual(k);
});

for (const ms of [0, 900]) test(`son taştan ${ms} ms sonra çıkan yıldızını yitirmez`, async ({ page }) => {
    await ac(page);
    await dose(page, await page.locator('.sbn-cell').count());
    if (ms) await page.waitForTimeout(ms);
    await cik(page);
    expect(await yildiz(page, 1)).toBe(3);
    expect(await kayit(page)).toMatchObject({ b: ['kalp'], r: {} });
    await oyunuAc(page, SLUG);
    await expect(page.locator('.sbn-kap'), 'biten varsa avlu açılır').toHaveAttribute('data-ekran', 'avlu');
    await expect(page.locator('.sbn-yer.sirada')).toHaveAttribute('data-ad', 'yildiz');
    await expect(page.locator('.sbn-yer.sirada')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz');
});

// ---------------------------------------------------------------- avlu
const biten = (page, b, p = 0) => page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify({ v: 1, r: {}, b, son: '', p })]);
const ADLAR = ['kalp', 'yildiz', 'elma', 'balik', 'cicek', 'kelebek', 'yelkenli', 'ordek', 'kedi', 'nar', 'baykus', 'sarmal'];

test('avlu: on iki yer de açık; biten büyür ve yeniden döşenir, yarım kalanı eskisini silmez', async ({ page }) => {
    await biten(page, ['kalp', 'elma']);
    await oyunuAc(page, SLUG);
    await expect(page.locator('.sbn-yer')).toHaveCount(12);
    await page.waitForTimeout(520);
    await page.locator('.sbn-yer[data-ad="kalp"]').click();
    await expect(page.locator('.sbn-buyuk')).toBeVisible();
    await expect(page.locator('.sbn-buyuk strong')).toHaveText('Kalp');
    await page.keyboard.press('Escape'); await expect(page.locator('.sbn-buyuk')).toBeHidden();
    await expect(page.locator('.sbn-yer[data-ad="kalp"]')).toBeFocused();
    await page.waitForTimeout(520);                                    // aynı yere hemen ikinci basış çift dokunuş sayılır
    await page.locator('.sbn-yer[data-ad="kalp"]').click();
    await page.getByRole('button', { name: 'Yeniden döşe' }).click();
    await page.waitForTimeout(520);
    await dose(page, 5);
    await page.locator('.sbn-dugme').click();
    await expect(page.locator('.sbn-yer[data-ad="kalp"]'), 'yenisi bitene dek eskisi durur').toHaveClass(/biten/);
    expect((await kayit(page)).b).toEqual(['kalp', 'elma']);
    await page.waitForTimeout(520);
    await page.locator('.sbn-yer[data-ad="baykus"]').click();
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'baykus');
    expect(await seviye(page)).toBe(11);
});

test('eski sürümün yıldızı avluda biten sayılır', async ({ page }) => {
    await oyunuAc(page, SLUG);
    await page.evaluate(() => { [1, 2, 3].forEach((n) => Progress.setLevelStars('sayilarla-boyama', n, 2)); GameEngine.startGame(GameEngine.getCurrentGame(), 1); });
    await expect(page.locator('.sbn-yer.biten')).toHaveCount(3);
    await expect(page.locator('.sbn-yer.sirada')).toHaveAttribute('data-ad', 'balik');
});

test('on ikinci resim de bitince pencere bir kez açılır; yeniden döşemede açılmaz', async ({ page }) => {
    test.setTimeout(90000);
    await biten(page, ADLAR.filter((a) => a !== 'kalp'));
    await oyunuAc(page, SLUG); await page.waitForTimeout(520);
    await page.locator('.sbn-yer[data-ad="kalp"]').click(); await page.waitForTimeout(520);
    await dose(page);
    await expect(page.locator('#level-complete')).toBeVisible({ timeout: 12000 });
    expect(await seviye(page)).toBe(12);
    expect((await kayit(page)).p).toBe(1);
    expect(await yildiz(page, 1)).toBe(3);
    await page.evaluate(() => GameEngine.hideLevelComplete());
    await cik(page);
    await oyunuAc(page, SLUG); await page.waitForTimeout(520);
    await page.locator('.sbn-yer[data-ad="kalp"]').click(); await page.getByRole('button', { name: 'Yeniden döşe' }).click(); await page.waitForTimeout(520);
    await dose(page);
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-ekran', 'avlu', { timeout: 8000 });
    await page.waitForTimeout(2600);
    await expect(page.locator('#level-complete')).toBeHidden();
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-ekran', 'avlu');
});

// ---------------------------------------------------------------- bozuk koşullar
test('resimler inmezse düz renklerle oynanır ve biter', async ({ page }) => {
    await page.route(/assets\/images\/oyun\//, (r) => r.abort());
    await ac(page);
    await dose(page);
    expect(await yildiz(page, 1)).toBe(3);
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz', { timeout: 9000 });
});

test('ekran dönünce taşlar ve seçim durur, yarım çizgi biter', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await ac(page, 6);
    await dose(page, 8);
    const once = await dolu(page).count(), num = await secili(page).getAttribute('data-num');
    const k = await sirada(page);
    await page.mouse.move(k.x, k.y); await page.mouse.down();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(300);
    await page.mouse.move(400, 200); await page.mouse.move(500, 250); await page.mouse.up();
    expect(await dolu(page).count()).toBeLessThanOrEqual(once + 1);
    expect(Number(await secili(page).getAttribute('data-num'))).toBeGreaterThanOrEqual(Number(num));
    await dose(page, 3);
    await expect(dolu(page)).toHaveCount(once + 4);
});

// ---------------------------------------------------------------- boylar
for (const [w, h, enAz] of [[1366, 717, 47], [1920, 1080, 84], [390, 664, 47], [844, 390, 48], [780, 360, 44], [568, 320, 44], [320, 568, 44], [820, 1180, 47]]) {
    test(`${w}x${h}: pano, bütün kâseler, avlu düğmesi birlikte görünür; yuva ≥ ${enAz} px`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await ac(page);
        for (const no of [1, 4, 9, 12]) {
            await page.evaluate((s) => GameEngine.startGame(GameEngine.getCurrentGame(), s), no);
            await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', ADLAR[no - 1]);
            const o = await page.evaluate(() => {
                const k = document.querySelector('.sbn-kap').getBoundingClientRect(), q = (s) => [...document.querySelectorAll(s)].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect());
                const ic = (r) => r.left >= -0.5 && r.top >= k.top - 0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, bin = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                const y = q('.sbn-cell'), s = q('.sbn-swatch'), d = q('.sbn-dugme'), g = q('.sbn-grid')[0], sar = q('.sbn-sarmal'), bal = q('.sbn-balon'), disari = [...document.querySelectorAll('.sbn-cell, .sbn-swatch, .sbn-dugme, .sbn-sarmal, .sbn-balon')].filter((e) => !e.hidden && !ic(e.getBoundingClientRect())).map((e) => e.className + JSON.stringify(e.getBoundingClientRect()));
                return { disari, yuva: Math.min(...y.map((r) => r.width)), kase: Math.min(...s.map((r) => Math.min(r.width, r.height))), dugme: Math.min(d[0].width, d[0].height), binen: [...s, ...d, ...sar, ...bal].some((r) => bin(r, g)), pano: g.height / k.height,
                    kayma: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1, yazi: Math.min(...[...document.querySelectorAll('.sbn-cell span, .sbn-balon span, .sbn-etiket b')].filter((e) => e.textContent).map((e) => parseFloat(getComputedStyle(e).fontSize))) };
            });
            expect(o, `${no}. resim`).toMatchObject({ disari: [], binen: false, kayma: false });
            expect(o.yuva, `${no}. resim yuva`).toBeGreaterThanOrEqual(enAz - 1);
            expect(o.kase).toBeGreaterThanOrEqual(55.9); expect(o.dugme).toBeGreaterThanOrEqual(44); expect(o.yazi).toBeGreaterThanOrEqual(14);
            if (w >= 1366) expect(o.pano > 0.85 || o.yuva >= 83, `pano boyu ${o.pano}, yuva ${o.yuva}`).toBe(true);
        }
        await page.locator('.sbn-dugme').click();
        const a = await page.locator('.sbn-yer').evaluateAll((L) => L.map((e) => e.getBoundingClientRect()).map((r) => ({ ic: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 0.5, b: Math.min(r.width, r.height) })));
        expect(a.every((r) => r.ic && r.b >= 44)).toBe(true);
    });
}
