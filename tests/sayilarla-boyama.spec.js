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

/** Kutlamanın aşamaları sayfanın kendi saatiyle: adın durduğu süre ve yeni resmin açıldığı an (ms) */
const izle = (page) => page.evaluate(() => {
    const k = document.querySelector('.sbn-kap'), ad = k.querySelector('.sbn-ad'), t0 = performance.now(), Z = window.__iz = { vurus: 0 }, al = (n) => { if (!(n in Z)) Z[n] = Math.round(performance.now() - t0); };
    k.addEventListener('pointerdown', () => { if (!('yeni' in Z)) Z.vurus = Math.round(performance.now() - t0); }, true);
    const bak = () => { if (!ad.hidden) al('ad'); if (k.dataset.ekran === 'avlu') al('avlu'); if (k.dataset.ekran === 'oyun') al('yeni'); };
    bak(); new MutationObserver(bak).observe(k, { attributes: true, subtree: true, attributeFilter: ['data-ekran', 'hidden'] });
});
const iz = (page) => page.evaluate(() => window.__iz);

test('bitince üç saniye ekrana vuran çocuk kutlamayı yitirmez; yeni resim vuruşlar dinince açılır ve kusursuz biter', async ({ page }) => {
    test.setTimeout(60000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });       // süzülme sakin modda yoktur
    await ac(page); await dose(page); await izle(page);
    for (const son = Date.now() + 3000; Date.now() < son;) { await page.mouse.click(480 + Math.random() * 90, 400 + Math.random() * 90, { delay: 40 }); await page.waitForTimeout(180); }
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz', { timeout: 9000 });
    const z = await iz(page);
    expect(z.avlu - z.ad, 'ad durur').toBeGreaterThan(950); expect(z.yeni - z.vurus, 'yeni resim parmağın altına açılmaz').toBeGreaterThan(550);
    await page.waitForTimeout(520);
    await dose(page, 1); expect((await kayit(page)).r.yildiz.y, 'yeni resim yanlışsız başlar').toBe(0);
    await dose(page); expect(await yildiz(page, 2)).toBe(3);
});

test('hiç durmadan vuran çocuk da takılmaz: yeni resim yine açılır, ilk taşa kadar vuruşları yazılmaz', async ({ page }) => {
    test.setTimeout(60000);
    await ac(page); await dose(page);
    const vur = async (k) => { await page.mouse.click(k.x, k.y, { delay: 30 }); await page.waitForTimeout(120); };
    for (const son = Date.now() + 20000; Date.now() < son && (await page.locator('.sbn-kap').getAttribute('data-resim')) !== 'yildiz';) await vur({ x: 512, y: 420 });
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz');
    const uc = (await yer(page, '.sbn-cell[data-num="3"]'))[0];
    await expect(async () => { await vur(uc); expect(await page.locator('.sbn-balon').innerText()).toBe('Bu 3. Elindeki 1.'); }, 'perde sürekli vuruşta da kalkar').toPass({ timeout: 6000, intervals: [0] });
    await vur(uc); await vur(uc);
    await dose(page, 1); expect((await kayit(page)).r.yildiz.y).toBe(0);
    await page.mouse.click(uc.x, uc.y); expect((await kayit(page)).r.yildiz.y, 'ilk taştan sonra yazılır').toBe(1);
});

// Yeni resim açılır açılmaz başlayan çocuk: yalnız çift dokunuş payı (0,45 sn) yutulur, sonraki ilk basış taşı koyar
const acilisIzle = (page, ad) => page.evaluate((r) => {
    const Z = window.__ac = { bas: [] }, k = document.querySelector('.sbn-kap');
    window.addEventListener('pointerdown', () => Z.bas.push(performance.now()), true);
    new MutationObserver(() => { const t = performance.now(); if (!Z.ac && k.dataset.ekran === 'oyun' && k.dataset.resim === r) Z.ac = t; if (Z.ac && !Z.tas && k.querySelector('.sbn-cell[data-colored="true"]')) Z.tas = t; }).observe(k, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-resim', 'data-ekran', 'data-colored'] });
}, ad);
async function hemenBasla(page, ad) {
    await page.waitForFunction(() => window.__ac.ac, null, { polling: 16, timeout: 15000 });
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', ad);
    const bir = await yer(page, '.sbn-cell[data-num="1"]');
    for (let k = 0; k < 20 && !(await page.evaluate(() => window.__ac.tas)); k++) { await page.mouse.click(bir[0].x, bir[0].y); await page.waitForTimeout(200); }
    await expect(dolu(page)).toHaveCount(1);
    const bas = await page.evaluate(() => { const Z = window.__ac; return Z.bas.filter((t) => t > Z.ac + 470 && t < Z.tas).length; });
    expect(bas, 'perde kalkınca ilk basış taşı koyar: arada yutulan basış yok').toBeLessThanOrEqual(1);
}
test('avludan resim seçip hemen başlayan çocuğun basışı yutulmaz', async ({ page }) => {
    await ac(page); await page.locator('.sbn-dugme').click(); await page.waitForTimeout(520);
    await acilisIzle(page, 'elma'); await page.locator('.sbn-yer[data-no="3"]').click();
    await hemenBasla(page, 'elma');
});
test('kendiliğinden açılan resme hemen başlayan çocuğun basışı yutulmaz; avluda bir kez dokunmak vurmak sayılmaz', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ac(page); await dose(page); await acilisIzle(page, 'yildiz');
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-ekran', 'avlu', { timeout: 9000 });
    await page.mouse.click(512, 420);
    await hemenBasla(page, 'yildiz');
});

test('kutlamada bekleyip dokunan süzülmeyi atlar; ad, geçirilse de en az bir saniye durur', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ac(page); await dose(page); await izle(page);
    await page.waitForTimeout(700); await page.mouse.click(512, 420);
    await expect(page.locator('.sbn-ad strong')).toHaveText('Kalp!');
    await page.waitForTimeout(100); await page.keyboard.press('Enter');
    await page.waitForFunction(() => 'avlu' in window.__iz); await page.keyboard.press('Enter');
    await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', 'yildiz');
    const z = await iz(page); expect(z.avlu - z.ad).toBeGreaterThan(950);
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

test('uzun basan da yanıt alır: söz gelir, kâse sallanır; ilk ikisi yıldızdan düşmez (yanlış komşudan başlayan yavaş çizgi de), sonrası yazılır', async ({ page }) => {
    await ac(page, 2); await dose(page, 1);
    const uc = (await yer(page, '.sbn-cell[data-num="3"]'))[0];
    await page.mouse.click(uc.x, uc.y, { delay: 800 });
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 3. Elindeki 1.');
    await expect(page.locator('.sbn-swatch[data-num="3"]')).toHaveClass(/sbn-salla/);
    await expect(page.locator('.sbn-balon'), 'yönerge geri gelir').toHaveText('1’leri döşe!', { timeout: 6000 });
    const iki = (await yer(page, '.sbn-cell[data-num="2"]'))[0], bir = await sirada(page);
    await page.mouse.move(iki.x, iki.y); await page.mouse.down(); await page.waitForTimeout(500); await page.mouse.move(bir.x, bir.y, { steps: 6 }); await page.waitForTimeout(350); await page.mouse.up();
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 2. Elindeki 1.');
    await dose(page, 1);
    expect((await kayit(page)).r.yildiz.y).toBe(0);
    await page.reload(); await expect(dolu(page)).toHaveCount(2); await page.waitForTimeout(520);   // yenilemek bağışı geri vermez
    await page.mouse.click(uc.x, uc.y, { delay: 800 });
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 3. Elindeki 1.');
    expect((await kayit(page)).r.yildiz.y).toBe(1);
});

/** Kâsenin sınıfı takılınca ve kalkınca, ekrana basılınca sayfa saatiyle yazılır. Bekleme süresi değil, sayfanın kendi saati ölçülür: yavaş makinede de doğru. */
const kaseIzle = (page, sinif) => page.evaluate((s) => {
    const Z = window.__kase = []; let var1 = false;
    window.addEventListener('pointerdown', () => Z.push(['bas', performance.now()]), true);
    new MutationObserver(() => { const v = !!document.querySelector('.sbn-swatch.' + s); if (v !== var1) { var1 = v; Z.push([v ? 'basla' : 'dur', performance.now()]); } }).observe(document.querySelector('.sbn-palette'), { subtree: true, attributes: true, attributeFilter: ['class'] });
}, sinif);
const kaseSuresi = async (page) => { await page.waitForFunction(() => window.__kase.length && window.__kase[window.__kase.length - 1][0] === 'dur', null, { timeout: 9000 }); return page.evaluate(() => { const Z = window.__kase, son = Z.filter((z) => z[0] === 'bas').pop()[1]; return { kesilme: Z.filter((z) => z[0] === 'dur').length - 1, sonra: Z[Z.length - 1][1] - son }; }); };

test('art arda basınca kâsenin sallanması da parlaması da yarıda kesilmez: süre son basıştan sayılır', async ({ page }) => {
    await ac(page, 2);
    const uc = (await yer(page, '.sbn-cell[data-num="3"]'))[0], sarmal = page.locator('.sbn-sarmal');
    await kaseIzle(page, 'sbn-salla');
    for (let k = 0; k < 5; k++) { await sarmal.click(); await page.waitForTimeout(180); }
    const s = await kaseSuresi(page); expect(s.sonra, 'son basıştan sonra bütünü oynar').toBeGreaterThan(650);
    await page.mouse.click(uc.x, uc.y); await kaseIzle(page, 'sbn-parla');
    await page.mouse.click(uc.x, uc.y); await page.waitForTimeout(3000); await page.mouse.click(uc.x, uc.y);
    const p = await kaseSuresi(page); expect(p.kesilme).toBe(0); expect(p.sonra).toBeGreaterThan(4900);
});

test('açılış yönergesi yanlışın sözünü ezmez: çocuk okuyana kadar durur', async ({ page }) => {
    await ac(page, 5);
    await page.evaluate(() => { const b = document.querySelector('.sbn-balon'), Z = window.__soz = []; new MutationObserver(() => Z.push([Math.round(performance.now()), b.textContent])).observe(b, { subtree: true, childList: true, characterData: true }); });
    const uc = (await yer(page, '.sbn-cell[data-num="3"]'))[0];
    await page.mouse.click(uc.x, uc.y, { delay: 800 });
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 3. Elindeki 1.');
    await expect(page.locator('.sbn-balon')).toHaveText('1’leri döşe!', { timeout: 8000 });
    const Z = await page.evaluate(() => window.__soz), k = Z.findIndex((z) => /Elindeki/.test(z[1]));
    expect(Z[k + 1][0] - Z[k][0]).toBeGreaterThan(3400);
});

test('Sarmal’a dokununca söz yinelenir, eldeki kâse sallanır; yuvalar yalnız Kalp’te parlar', async ({ page }) => {
    await ac(page);
    await page.locator('.sbn-sarmal').click();
    await expect(page.locator('.sbn-hint').first(), 'Kalp').toBeAttached();
    for (const no of [2, 10]) {
        await page.evaluate((s) => GameEngine.startGame(GameEngine.getCurrentGame(), s), no); await page.waitForTimeout(520);
        await page.evaluate(() => { window.__ipucu = 0; new MutationObserver((L) => { window.__ipucu += L.filter((m) => m.target.classList.contains('sbn-hint')).length; }).observe(document.querySelector('.sbn-grid'), { subtree: true, attributes: true, attributeFilter: ['class'] }); });
        for (let k = 0; k < 3; k++) { await page.locator('.sbn-sarmal').click(); await page.waitForTimeout(150); }
        await expect(secili(page)).toHaveClass(/sbn-salla/);
        await expect(page.locator('.sbn-balon')).toHaveText(no === 2 ? '1’leri döşe!' : '3’leri döşe!');
        expect(await page.evaluate(() => window.__ipucu), `${no}. resim: yeri göstermez`).toBe(0);
    }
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

test('bir parmak çizerken kısa değen avuç yanlış sayılmaz; çizmeden duran parmak yanlışı örtmez', async ({ page }) => {
    await ac(page);
    const H = await yer(page, '.sbn-cell'), bir = H.filter((k) => k.n === 1 && k.i < 14 && k.i % 7 < 3), iki = H.find((k) => k.n === 2);
    await parmak(page, 'pointerdown', 1, bir[0]); await parmak(page, 'pointermove', 1, bir[1]);
    await parmak(page, 'pointerdown', 2, iki); await parmak(page, 'pointermove', 1, bir[2]); await parmak(page, 'pointerup', 2, iki);
    await expect(page.locator('.sbn-balon')).not.toHaveText(/Elindeki/);
    expect((await kayit(page)).r.kalp.y).toBe(0);
    await page.waitForTimeout(1200);
    await parmak(page, 'pointerdown', 2, iki); await parmak(page, 'pointerup', 2, iki);
    await expect(page.locator('.sbn-balon')).toHaveText('Bu 2. Elindeki 1.');
    expect((await kayit(page)).r.kalp.y).toBe(1);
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

test('avluda parlayan yer az önce bırakılan bitmemiş resimdir: taş konmadan dönülse de atlamaz', async ({ page }) => {
    await ac(page);
    for (const no of [1, 3, 11]) {
        if (no > 1) { await page.waitForTimeout(520); await page.locator('.sbn-yer').nth(no - 1).click(); await expect(page.locator('.sbn-kap')).toHaveAttribute('data-resim', ADLAR[no - 1]); await page.waitForTimeout(520); }
        await page.locator('.sbn-dugme').click();
        await expect(page.locator('.sbn-yer.sirada')).toHaveAttribute('data-ad', ADLAR[no - 1]);
        await expect(page.locator('.sbn-yer.sirada')).toBeFocused();
    }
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
