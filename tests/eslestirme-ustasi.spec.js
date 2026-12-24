// Eşleştirme Ustası (eslestirme-ustasi): durağı fareyle, parmakla ve klavyeyle bitirme, iki parmak, pul kuralı, bakış ve mola,
// kazanıldığı anda tek kayıt, eski kayıt, on ekranda sığma, resimsiz oynama. Kurallar ve desteler: eslestirme-ustasi-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global mZipYer, yolSec, haritaCiz, masaAc, PUL_SOZ, G, STATS, EslestirmeMotor, EslestirmeDeste, durakAc, menuAc, zaman, dokun, acikBitir, balon, kaldi, molaAc, yolSonu, RESIM */
const KAYIT = 'eslestirme_stats', ADRES = '/games/eslestirme-ustasi/index.html';
const HEPSI = { yol: { en: [3, 3, 3, 3, 3, 3, 3, 0], mat: [3, 3, 3, 3, 3, 3, 3, 0], fen: [3, 3, 3, 3, 3, 3, 3, 0], acik: 8 }, plays: 21, pairs: 120 };

async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify(kayit)]);
    await page.goto(ADRES);
    await page.waitForFunction(() => G.evre === 'menu' && document.querySelectorAll('.durak').length === 8);
    if (kayit) await page.waitForFunction(() => STATS.plays > 0);
    return hatalar;
}
/** Oyun saatini sarar: bekleyen işler sırayla biter */
const sar = (page, sn) => page.evaluate((s) => { for (let i = 0; i < s * 50; i++) zaman(20); }, sn);
const hazir = (page) => page.waitForFunction(() => G.evre === 'oyna' && !G.yanlis, null, { timeout: 15000 });
const cift = (page) => page.evaluate(() => { const i = G.d.eslesen.indexOf(false); return [i, EslestirmeMotor.esi(G.d, i)]; });
const kuyruk = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]'));
/** Durağı baştan sona oynar; bas(i) zarfa gerçekten dokunur */
async function oyna(page, bas) {
    for (let tur = 0; tur < 40; tur++) {
        await page.waitForFunction(() => (G.evre === 'oyna' && !G.yanlis) || G.evre === 'kutla', null, { timeout: 15000 });
        if (await page.evaluate(() => G.evre === 'kutla')) return;
        const [a, b] = await cift(page), once = await page.evaluate(() => G.d.m);
        await bas(a); await bas(b);
        await page.waitForFunction(([i, m]) => G.d.m !== m || G.d.eslesen[i], [a, once], { timeout: 5000 });
    }
    throw new Error('durak bitmedi');
}
const orta = (page, i) => page.locator('.zarf').nth(i).evaluate((z) => { const r = z.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });

test('eslestirme-ustasi: fareyle ilk durak biter; yıldız ve puan bir kez yazılır, sıradaki durak kendi gelir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const hatalar = await ac(page);
    await expect(page.locator('#bBasla')).toContainText('Yola çık');
    await expect(page.locator('#bBasla')).toContainText('1. durak: Hayvanlar');
    await page.locator('#bBasla').click();
    await hazir(page);
    expect(await page.evaluate(() => [G.d.masa.tur, G.d.kartlar.length])).toEqual(['tani', 8]);
    const [ilkA, ilkB] = await cift(page), soz = await page.evaluate(() => G.d.ciftler[G.d.kartlar[G.d.eslesen.indexOf(false)].cift].soz);
    await page.mouse.click(...await orta(page, ilkA)); await page.mouse.click(...await orta(page, ilkB));
    await expect(page.locator('#balonIc')).toHaveText(soz);
    await expect(page.locator('#ciftSay')).toHaveText('1/4');
    await oyna(page, async (i) => page.mouse.click(...await orta(page, i)));
    expect(await page.evaluate(() => STATS.yol.en)).toEqual([3, 0, 0, 0, 0, 0, 0, 0]);
    await expect(page.locator('#kutla .kBaslik')).toHaveText('1. durak tamam!');
    await expect(page.locator('#kutla .yildizlar .var')).toHaveCount(3);
    await expect(page.locator('#durakAd'), 'sıradaki durak kendiliğinden açılır').toHaveText('Yiyecekler', { timeout: 12000 });
    const q = await kuyruk(page);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'eslestirme-ustasi', score: 300, tier: 1, stats: { pairs: 4, stars: 3, ders: 'en' } });
    expect(await page.locator('#ucus').evaluate((u) => u.childElementCount), 'uçan kopya kalmaz').toBe(0);
    expect(hatalar).toEqual([]);
});

test.describe('eslestirme-ustasi dokunma', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 712 } });
    test('eslestirme-ustasi: yalnız parmakla bir durak biter', async ({ page }) => {
        const hatalar = await ac(page);
        const b = await page.locator('#bBasla').boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        await oyna(page, async (i) => page.touchscreen.tap(...await orta(page, i)));
        expect(await page.evaluate(() => STATS.yol.en[0])).toBe(3);
        expect(await page.evaluate(() => G.d.hamle), 'iki masa × 4 çift: bir dokunuş iki kez sayılmaz').toBe(8);
        expect(hatalar).toEqual([]);
    });
    test('eslestirme-ustasi: duran parmak ötekini engellemez, kalkınca dokunuş sayılmaz (gerçek iki parmak)', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'iki parmak yalnız CDP ile basılır');
        await ac(page); await page.evaluate(() => durakAc('en', 0)); await hazir(page);
        const [a, b] = await cift(page), [ax, ay] = await orta(page, a), [bx, by] = await orta(page, b), c = await page.context().newCDPSession(page);
        const parmak = (type, L) => c.send('Input.dispatchTouchEvent', { type, touchPoints: L });
        const tut = { x: 380, y: 700, id: 1 };                   // başparmak kenarda duruyor
        await parmak('touchStart', [tut]);
        await parmak('touchStart', [tut, { x: ax, y: ay, id: 2 }]); await parmak('touchEnd', [{ x: ax, y: ay, id: 2 }]);       // yalnız ikinci parmak kalkar
        expect(await page.evaluate(() => G.d.ilk)).toBe(a);
        await parmak('touchStart', [tut, { x: bx, y: by, id: 3 }]); await parmak('touchEnd', [{ x: bx, y: by, id: 3 }]);
        expect(await page.evaluate((i) => G.d.eslesen[i], a)).toBe(true);
        // Bir zarfın üstünde duran parmak: kalkınca yeni dokunuş olmaz
        const [e] = await cift(page), [ex, ey] = await orta(page, e);
        await parmak('touchEnd', []);
        await parmak('touchStart', [{ x: ex, y: ey, id: 4 }]);
        expect(await page.evaluate(() => G.d.ilk)).toBe(e);
        await parmak('touchEnd', []);
        expect(await page.evaluate(() => G.d.ilk), 'kalkan parmak seçimi geri almaz').toBe(e);
        // Duran parmak varken düğme de çalışır
        const [mx, my] = await page.locator('#bMola').evaluate((d) => { const r = d.getBoundingClientRect(); return [r.left + 20, r.top + 20]; });
        await parmak('touchStart', [tut]); await parmak('touchStart', [tut, { x: mx, y: my, id: 6 }]); await parmak('touchEnd', [{ x: mx, y: my, id: 6 }]);
        await expect(page.locator('#mola')).toHaveClass(/show/);
        await parmak('touchEnd', []);
        await expect(page.locator('#mola')).toHaveClass(/show/);
    });
});

test('eslestirme-ustasi: yalnız klavyeyle durak biter; menüde Enter başlatır, oklar komşu zarfa gider, P mola verir', async ({ page }) => {
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await page.evaluate(() => document.activeElement.classList.contains('zarf')), 'odak masada').toBe(true);
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toHaveClass(/show/);
    await expect(page.locator('#mola')).toContainText('Mola');
    await page.keyboard.press('Enter');
    await expect(page.locator('#mola')).not.toHaveClass(/show/);
    const git = async (i) => {
        for (let k = 0; k < 14; k++) {
            const tus = await page.evaluate((h) => {
                const o = document.activeElement; if (+o.dataset.i === h) return '';
                const a = o.getBoundingClientRect(), b = document.querySelectorAll('.zarf')[h].getBoundingClientRect(), dy = b.top - a.top, dx = b.left - a.left;
                return Math.abs(dy) > 20 ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft';
            }, i);
            if (!tus) break;
            await page.keyboard.press(tus);
        }
        expect(await page.evaluate(() => +document.activeElement.dataset.i)).toBe(i);
        await page.keyboard.press(i % 2 ? 'Space' : 'Enter');
    };
    await page.keyboard.down('Enter'); for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');      // basılı kalan tuş
    expect(await page.evaluate(() => [G.d.ilk, +document.activeElement.dataset.i]), 'basılı Enter mektubu bir kez seçer').toEqual([0, 0]);
    await page.keyboard.up('Enter'); await page.keyboard.press('Enter');                                     // seçimi bırak
    await oyna(page, git);
    expect(await page.evaluate(() => [STATS.yol.en[0], G.d.hamle])).toEqual([3, 8]);
    expect(hatalar).toEqual([]);
});

test('eslestirme-ustasi: yeni zarfa bakmak bedava, görülmüş eşi unutmak bir pul; pul bitince kalan eşler yazılır', async ({ page }) => {
    await ac(page, HEPSI);
    await page.evaluate(() => durakAc('fen', 5)); await hazir(page);                 // tanışma masası
    await oyna1Masa(page); await hazir(page);
    expect(await page.evaluate(() => G.d.masa.tur)).toBe('zarf');
    const pul = () => page.evaluate(() => G.d.pul - G.d.giden), ilkPul = await pul();
    const [a, b] = await cift(page), ters = await page.evaluate(([i, j]) => { const y = G.d.kartlar[i].yan; return G.d.kartlar.map((k, n) => n).filter((n) => n !== i && n !== j && G.d.kartlar[n].yan !== y); }, [a, b]);
    // 1) iki yeni zarf: keşif, pul gitmez
    await page.locator('.zarf').nth(a).click(); await page.locator('.zarf').nth(ters[0]).click();
    await expect(page.locator('#balonIc')).toContainText('aklında tut');
    expect(await pul()).toBe(ilkPul);
    await sar(page, 2);
    await expect(page.locator('.zarf.acik'), 'ikisi de kapanır').toHaveCount(0);
    // 2) eşi görülmüş zarfı (ters[0]) aç, yanlış eş seç: bir pul
    const esT = await page.evaluate((i) => EslestirmeMotor.esi(G.d, i), ters[0]);
    await page.locator('.zarf').nth(esT).click(); await page.locator('.zarf').nth(ters[1]).click();
    await expect(page.locator('#balonIc')).toContainText('görmüştün');
    expect(await pul()).toBe(ilkPul - 1);
    await expect(page.locator('#pulCip')).toHaveAttribute('aria-label', `Kalan pul: ${ilkPul - 1}`);
    await expect(page.locator('#pullar .gitti')).toHaveCount(1);
    // 3) öteki renk zorunlu: aynı renge dokunmak ceza değildir
    await sar(page, 2);
    const ayni = await page.evaluate((i) => G.d.kartlar.findIndex((k, n) => n !== i && k.yan === G.d.kartlar[i].yan), a);
    await page.locator('.zarf').nth(a).click(); await page.locator('.zarf').nth(ayni).click();
    await expect(page.locator('#balonIc')).toContainText('öteki renk');
    expect(await pul()).toBe(ilkPul - 1);
    // 4) pul bitince: kalan çiftlerin cümleleri ve "Bir daha dene"
    await page.evaluate(() => { G.d.giden = G.d.pul - 1; G.d.gorulen.fill(true); });
    await page.locator('.zarf').nth(ters[1]).click();
    await sar(page, 3);
    await expect(page.locator('#son')).toHaveClass(/show/);
    await expect(page.locator('#sonAd')).toHaveText('Mektuplar karıştı');
    expect(await page.locator('#sonListe li').count()).toBe(await page.evaluate(() => EslestirmeMotor.kalanCiftler(G.d).length));
    await expect(page.locator('#sTekrar')).toContainText('Bir daha dene');
    await page.locator('#sTekrar').click();
    await expect(page.locator('#son')).not.toHaveClass(/show/);
    expect(await page.evaluate(() => [G.d.giden, G.d.m, G.d.yol, G.d.durak])).toEqual([0, 0, 'fen', 5]);
    expect(await kuyruk(page), 'geçilemeyen durak puan vermez').toHaveLength(0);
});
async function oyna1Masa(page) {
    while (await page.evaluate(() => G.d.masa.tur === 'tani')) {
        await page.waitForFunction(() => (G.evre === 'oyna' && !G.yanlis) || G.d.masa.tur !== 'tani');
        if (await page.evaluate(() => G.d.masa.tur !== 'tani')) return;
        const [a, b] = await cift(page);
        await page.evaluate(([i, j]) => { dokun(i); dokun(j); }, [a, b]);
        await page.waitForFunction((i) => G.d.m || G.d.eslesen[i], a);
        await sar(page, 1.6);
    }
}

test('eslestirme-ustasi: pul gidince söz ve yanındaki yüz gerçekten unutulan mektubu anlatır', async ({ page }) => {
    await ac(page, HEPSI);
    await page.evaluate(() => durakAc('en', 0)); await hazir(page); await oyna1Masa(page); await hazir(page);
    await expect(page.locator('#balonIc'), 'ilk durakta zarflara tanışılan mektuplar girer').toHaveText('Aynı mektuplar şimdi zarflarda. Bir zarf aç!');
    const K = await page.evaluate(() => [0, 1, 2].map((c) => [0, 1].map((y) => G.d.kartlar.findIndex((k) => k.cift === c && k.yan === y)))), ad = (i) => page.evaluate((n) => EslestirmeDeste.ad(G.d.kartlar[n].yuz), i);
    const ikiAc = async (a, b) => { await sar(page, 2); await hazir(page); for (const i of [a, b]) await page.mouse.click(...await orta(page, i)); };
    const balonda = async (i, soz) => { await expect(page.locator('#balonIc .bSoz')).toHaveText(soz); await expect(page.locator('#balonIc .bYuz')).toHaveText(await ad(i)); };
    await ikiAc(K[0][0], K[1][1]); await balonda(K[1][1], 'Yeni mektup, aklında tut!');
    await ikiAc(K[0][0], K[1][1]); await balonda(K[1][1], 'Bu zarfı açmıştın! Bir pul gitti.');       // ikisinin de eşi hiç açılmadı: “eşini görmüştün” denemez
    await ikiAc(K[1][0], K[2][1]); await balonda(K[1][0], 'Eşini görmüştün! Bir pul gitti.');         // ilk mektubun eşi açılmıştı: gösterilen yüz ilk mektup
    expect(await page.evaluate(() => G.d.giden)).toBe(2);
    // Üçüncü durakta zarflara yeni bir çift de katılır; söz bunu söyler
    await page.evaluate(() => durakAc('en', 2)); await hazir(page); await oyna1Masa(page); await hazir(page);
    expect(await page.evaluate(() => G.d.masalar.map((m) => m.kartlar.length))).toEqual([10, 12]);
    await expect(page.locator('#balonIc')).toHaveText('Bu mektuplar ve yenileri zarflarda. Bir zarf aç!');
});

test('eslestirme-ustasi: yanlış açık dururken yapılan dokunuş kaybolmaz', async ({ page }) => {
    await ac(page, HEPSI);
    await page.evaluate(() => durakAc('en', 5)); await hazir(page); await oyna1Masa(page); await hazir(page);
    const L = await page.evaluate(() => { const k = G.d.kartlar, a = 0, y = (n) => k[n].yan, es = EslestirmeMotor.esi(G.d, a), b = k.findIndex((x, n) => n !== es && y(n) !== y(a)), c = k.findIndex((x, n) => n !== a && n !== b && n !== es); dokun(a); dokun(b); dokun(c); return [a, b, c, G.kuyruk.length]; });
    expect(L[3], 'erken dokunuş sıraya girer').toBe(1);
    await sar(page, 0.6);
    expect(await page.evaluate(() => [G.d.ilk, !!G.yanlis])).toEqual([L[2], false]);
    await expect(page.locator('.zarf.acik')).toHaveCount(1);
});

test('eslestirme-ustasi: durak biter bitmez menüye dönülse de yıldız ve puan bir kez yazılıdır', async ({ page }) => {
    await ac(page, HEPSI);
    for (const yol of ['mat', 'fen']) {
        await page.evaluate((y) => durakAc(y, 7), yol);
        await page.waitForFunction(() => G.evre === 'bakis');
        await page.evaluate(() => { acikBitir(); for (let i = 0; i < G.d.kartlar.length; i++) if (!G.d.eslesen[i]) { dokun(i); dokun(EslestirmeMotor.esi(G.d, i)); } menuAc(); });      // son eşin ANINDA çıkıyor
        expect(await page.evaluate((y) => STATS.yol[y][7], yol)).toBe(3);
    }
    await sar(page, 6);
    await expect.poll(async () => (await kuyruk(page)).length).toBe(2);
    expect((await kuyruk(page)).map((k) => [k.score, k.tier, k.stats.pairs, k.stats.ders])).toEqual([[300, 4, 10, 'mat'], [300, 4, 10, 'fen']]);
    await expect(page.locator('#ekran-menu')).toHaveClass(/show/);
    const kayit = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KAYIT);
    expect([kayit.plays, kayit.yol.mat[7], kayit.yol.fen[7]]).toEqual([23, 3, 3]);
});

test('eslestirme-ustasi: yolun son durağı biter; öteki yola geçme düğmesi çıkar', async ({ page }) => {
    await ac(page, { ...HEPSI, yol: { ...HEPSI.yol, mat: [1, 0, 0, 0, 0, 0, 0, 0] } });
    await page.evaluate(() => durakAc('en', 7)); await page.waitForFunction(() => G.evre === 'bakis');
    await page.locator('#bHazir').click();
    await oyna(page, async (i) => { await page.evaluate((n) => dokun(n), i); });      // dokunuşun kendisi öteki testlerde
    await sar(page, 3);
    await expect(page.locator('#sonAd')).toHaveText('İngilizce yolu tamam!');
    await page.locator('#sTekrar').click();
    expect(await page.evaluate(() => [G.d.yol, G.d.durak])).toEqual(['mat', 1]);
});

test('eslestirme-ustasi: bakış sürerken P, sekme gizleme ve ekran dönmesi çocuğa bir şey kaybettirmez', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 712 });
    await ac(page, HEPSI);
    await page.evaluate(() => durakAc('en', 4)); await hazir(page); await oyna1Masa(page);
    await page.waitForFunction(() => G.evre === 'bakis');
    await sar(page, 3);
    const tam = await page.evaluate(() => G.acikSure.tam), kalan = () => page.evaluate(() => G.acikSure.kalan);
    expect(await kalan()).toBeLessThan(tam - 2500);
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toHaveClass(/show/);
    const dur = await kalan(); await sar(page, 5); expect(await kalan(), 'molada süre işlemez').toBe(dur);
    await page.locator('#mDevam').click();
    expect(await kalan(), 'bakış baştan başlar').toBeGreaterThan(tam - 1500);
    await sar(page, 2);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#mola')).toHaveClass(/show/);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#mola'), 'dönünce kendi kendine başlamaz').toHaveClass(/show/);
    await page.locator('#mDevam').click();
    await sar(page, 2);
    await page.setViewportSize({ width: 844, height: 328 });
    await expect.poll(kalan, 'dönünce bakış baştan başlar').toBeGreaterThan(tam - 1500);
    await page.locator('#bHazir').click();
    await hazir(page);
    await expect(page.locator('.zarf.acik')).toHaveCount(0);
    expect(await page.evaluate(() => [G.d.giden, G.d.gorulen.some(Boolean)]), 'bakış pul götürmez, görülmüş saymaz').toEqual([0, false]);
    // Oyun ortasında ekran dönerse açılmış zarflar yeniden gösterilir
    await page.locator('.zarf').nth(0).click(); const b = await page.evaluate(() => G.d.kartlar.findIndex((k, n) => n && n !== EslestirmeMotor.esi(G.d, 0))); await page.locator('.zarf').nth(b).click();
    await sar(page, 2);
    await page.setViewportSize({ width: 390, height: 712 });
    await page.waitForFunction(() => G.evre === 'goster');
    await expect(page.locator('#balonIc')).toContainText('yeniden dizildi');
    await expect(page.locator('.zarf.acik')).toHaveCount(2);
    await sar(page, 4); await hazir(page);
    expect(await page.evaluate(() => G.d.giden)).toBe(0);
});

test('eslestirme-ustasi: eski kayıt okunur, eski sayılar durur, açılan duraklar oynanır', async ({ page }) => {
    await ac(page, { plays: 3, pairs: 18, best: { 1: 300, 2: 0, 3: 0, 4: 0 } });
    expect(await page.evaluate(() => [STATS.plays, STATS.pairs, STATS.best[1]])).toEqual([3, 18, 300]);
    await expect(page.locator('.durak:not(:disabled)')).toHaveCount(3);
    await page.locator('.durak').nth(2).click();
    expect(await page.evaluate(() => [G.d.yol, G.d.durak])).toEqual(['en', 2]);
});

test('eslestirme-ustasi: menü klavye ve ekran okuyucuyla anlaşılır; kilitli durak açılmaz', async ({ page }) => {
    await ac(page);
    await expect(page.locator('.durak').nth(0)).toHaveAttribute('aria-label', '1. durak: Hayvanlar, açık');
    await expect(page.locator('.durak').nth(1)).toHaveAttribute('aria-label', '2. durak: Yiyecekler, kapalı');
    await page.locator('.durak').nth(1).click({ force: true });
    await expect(page.locator('#ekran-menu')).toHaveClass(/show/);
    await page.locator('.yol[data-yol="mat"]').click();
    await expect(page.locator('#bBasla')).toContainText('Toplama');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.yol[data-yol="fen"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await page.evaluate(() => G.d.yol)).toBe('fen');
    const etiket = await page.locator('.zarf').first().getAttribute('aria-label');
    expect(etiket).toContain('açık mektup');
    expect(await page.evaluate(() => { const o = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.querySelector('.zarf').dispatchEvent(o); return o.defaultPrevented; }), 'uzun basınca menü açılmaz').toBe(true);
});

// [ekran, hub'daki oyun çerçevesinin gerçek eni ve boyu, on çiftli masada en dar zarf]. Çerçeve boyunu alttaki ilk test denetler.
const EKRANLAR = [['1366×768', 1334, 680, 120], ['1280×720', 1248, 632, 112], ['1366×625', 1334, 537, 96], ['1920×945', 1888, 857, 150], ['2560×1300', 2528, 1212, 180], ['1024×768', 992, 680, 88], ['768×1024', 756, 946, 120], ['390×780', 378, 702, 78], ['390×664', 378, 586, 72], ['360×640', 348, 562, 68], ['320×568', 308, 490, 60], ['844×390', 828, 328, 78], ['667×375', 651, 313, 64]];
// Tarayıcı çubukları açıkken kalan boy ve en küçük telefonlar: burada masadaki yazı ve kartlar ölçülür. Son sayı: o boyda izin verilen en küçük yazı (yirmi zarf 14 px ile sığmaz)
const KUCUKLER = [['360×560', 348, 482, 66, 14], ['375×553', 363, 475, 64, 14], ['640×360', 624, 298, 70, 14], ['568×320', 552, 258, 60, 13], ['320×480', 308, 402, 50, 11]];

test('eslestirme-ustasi: ekran testleri çocuğun hub’da gördüğü boyda koşuyor', async ({ page, context }) => {
    await seedGuest(context, ['eslestirme-ustasi', 'mp:eslestirme-ustasi']);
    await page.goto('/?oyun=eslestirme-ustasi');
    const cerceve = page.locator('iframe.eu-iframe');
    await expect(cerceve).toBeVisible({ timeout: 15000 });
    for (const [ad, w, h] of [...EKRANLAR, ...KUCUKLER]) {
        const [en, boy] = ad.split('×').map(Number);
        await page.setViewportSize({ width: en, height: boy });
        await expect.poll(() => cerceve.evaluate((c) => [c.clientWidth, c.clientHeight]), `${ad}: EKRANLAR tablosu hub’a uymuyor`).toEqual([w, h]);
    }
});

for (const [ad, w, h, enAz, kucuk] of [...EKRANLAR, ...KUCUKLER]) {
    test(`eslestirme-ustasi: ${ad} ekranda on çift tam görünür, yazı ${kucuk ? 'mektubun kağıdında kalır' : 'taşmaz, düğmeler 44 px'}`, async ({ page }) => {
        test.slow();                                              // destelerin her çifti iki harf genişliğinde ölçülür
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, HEPSI);
        await page.evaluate(() => durakAc('fen', 7)); await page.waitForFunction(() => document.body.classList.contains('zarfli'));      // resimler inmiş hâli ölçülür: kağıt resmi kutusundan dar
        await page.addStyleTag({ content: '.pay * { letter-spacing: .02em !important; }' });      // Linux ve Android aynı yazıyı biraz geniş çizer: o pay da ölçülür
        for (const pay of [false, true]) {
            const kusur = await page.evaluate(async ([enAzW, genis, enAzYazi]) => {
                document.documentElement.classList.toggle('pay', genis);
                await document.fonts.ready;
                const K = [], kutular = (e) => { const R = document.createRange(); R.selectNodeContents(e); return [...R.getClientRects()].filter((r) => r.width); };      // harflerin gerçek yeri
                const icinde = (r, k, p) => r.left >= k.left - p && r.right <= k.right + p && r.top >= k.top - p && r.bottom <= k.bottom + p, binen = (a, b, p) => a.left < b.right + p && b.left < a.right + p && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                // Yazı GÖRÜNEN kağıtta mı: mektup.webp'in yanları %3,75, üstü ve altı %4,3 saydam. Dikeyde satır kutusu değil harfin kendisi ölçülür.
                const ct = document.createElement('canvas').getContext('2d'); ct.font = "600 100px 'Fredoka'";
                const kagitta = (y, b, f) => {
                    const o = ct.measureText(y.textContent.replace(/\u00AD/g, '')), ust = (o.fontBoundingBoxAscent - o.actualBoundingBoxAscent) * f / 100, alt = (o.fontBoundingBoxDescent - o.actualBoundingBoxDescent) * f / 100, dx = b.width * 0.0375, dy = b.height * 0.043;
                    return kutular(y).every((q) => q.left >= b.left + dx && q.right <= b.right - dx && q.top + ust >= b.top + dy && q.bottom - alt <= b.bottom - dy);
                };
                const olc = (yer) => {
                    const p = document.getElementById('pano').getBoundingClientRect();
                    [...document.querySelectorAll('.zarf')].forEach((z, i) => {
                        const r = z.getBoundingClientRect(), m = z.querySelector('.mek'), y = z.querySelector('.yz'), b = m.getBoundingClientRect(), f = parseFloat(getComputedStyle(m).fontSize), ne = `${yer} ${y.textContent || 'resim'}`;
                        if (!icinde(r, p, 0)) K.push(`${ne}: panodan taşıyor`);
                        if (!y.classList.contains('resimli')) {
                            if (f < (enAzYazi || 14)) K.push(`${ne}: ${f} px`);
                            if (y.scrollWidth > y.clientWidth + 1 || !kagitta(y, b, f)) K.push(`${ne}: yazı kağıttan taşıyor`);
                        }
                        if (!i && yer.endsWith('8.') && r.width < enAzW) K.push(`${yer} zarf ${Math.round(r.width)} px`);
                    });
                    const c = document.getElementById('durakAd'); if (c.offsetWidth && (c.scrollWidth > c.clientWidth + 1 || c.getBoundingClientRect().right > document.getElementById('durakCip').getBoundingClientRect().right || c.getBoundingClientRect().height > 60)) K.push(`${yer} durak adı taşıyor`);
                    if (!enAzYazi) for (const d of document.querySelectorAll('button')) { const r = d.getBoundingClientRect(); if (r.width && (r.width < 44 || r.height < 44)) K.push(`${yer} düğme ${d.id || d.className} ${Math.round(r.width)}×${Math.round(r.height)}`); }
                    const d = document.documentElement; if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) K.push(`${yer} sayfa kayıyor`);
                };
                // Destenin HER çifti en az bir masaya girer: seyrek gelen uzun yazı şansa kalmasın
                const { EN, FEN } = EslestirmeDeste, desteler = { en: [...EN.slice(0, 7), [...EN.slice(0, 5), EN[6]].flat()], fen: [...FEN, FEN.slice(1).flat()] };
                const masalar = (y, n) => { const c = EslestirmeMotor.DURAK[n].cift, H = y !== 'mat' && desteler[y][n]; return H ? Array.from({ length: Math.ceil(H.length / c) }, (_, k) => Array.from({ length: c }, (__, j) => H[(k * c + j) % H.length])) : [undefined, undefined, undefined]; };
                for (const y of ['en', 'mat', 'fen']) for (let n = 0; n < 8; n++) for (const L of masalar(y, n)) {
                    durakAc(y, n, L);
                    for (let m = 0; m < G.d.masalar.length; m++) {
                        if (m) { EslestirmeMotor.masayaGec(G.d, m); masaAc(); }
                        document.getElementById('masa').classList.remove('gelis');
                        olc(`${y} ${n + 1}.`);
                    }
                }
                if (enAzYazi) return [...new Set(K)].slice(0, 12);
                // Balon: her çiftin cümlesi, her yüzle pul sözleri
                const bal = document.getElementById('balon'), ic = document.getElementById('balonIc'), S = [[null, 'Bütün zarflar aynı renk. Bir zarf aç!'], [null, 'Bu mektuplar ve yenileri zarflarda. Bir zarf aç!'], [null, 'Aynı mektuplar şimdi zarflarda. Bir zarf aç!'], [null, 'Zarflar yeniden dizildi, bir daha bak!'], ['parlak halkalı gezegen', 'Şimdi öteki renkten aç!']];
                for (const c of [...EN, ...FEN].flat()) S.push([null, c.soz, 'iyi'], [c.sol, PUL_SOZ.es, 'uyari'], [c.sag, PUL_SOZ.es, 'uyari'], [c.sag, PUL_SOZ.zarf, 'uyari'], [c.sag, PUL_SOZ.tani, 'uyari'], [c.sag, 'Yeni mektup, aklında tut!']);
                durakAc('fen', 5);
                for (const [y, s, tur] of S) {
                    balon(y, s, tur); const b = bal.getBoundingClientRect(), ne = `balon: ${y ? EslestirmeDeste.ad(y) + ' / ' : ''}${s}`;
                    if (ic.scrollHeight > bal.clientHeight || ic.scrollWidth > ic.clientWidth + 1) K.push(`${ne} taşıyor`);
                    for (const e of ic.querySelectorAll('.bSoz, .bYuz')) { if (parseFloat(getComputedStyle(e).fontSize) < 14) K.push(`${ne} 14 px altı`); if (!kutular(e).every((q) => icinde(q, b, 0))) K.push(`${ne} kenara biniyor`); }
                }
                // Menü: numara rozeti ne durağın adına ne yıldızına ne komşu karta biner, ad kartın içinde kalır
                menuAc();
                for (const yol of ['en', 'mat', 'fen']) {
                    yolSec(yol); haritaCiz(); const B = [...document.querySelectorAll('.durak')];
                    for (const b of B) {
                        const n = b.querySelector('.kutu b').getBoundingClientRect(), k = b.getBoundingClientRect(), a = b.querySelector('.dAd'), ne = `menü ${a.textContent}`;
                        for (const r of kutular(a)) { if (binen(r, n, 1)) K.push(`${ne}: numara adı örtüyor`); if (r.right > k.right - 2) K.push(`${ne}: karttan taşıyor`); }
                        for (const s of b.querySelectorAll('.dYildiz > *')) if (binen(s.getBoundingClientRect(), n, 1)) K.push(`${ne}: numara yıldıza biniyor`);
                        for (const o of B) if (o !== b && binen(o.getBoundingClientRect(), n, 0)) K.push(`${ne}: numara komşu karta biniyor`);
                    }
                }
                return [...new Set(K)].slice(0, 12);
            }, [enAz, pay, kucuk]);
            expect(kusur, pay ? 'harf aralığı .02em' : 'olağan yazı').toEqual([]);
        }
        if (kucuk) { expect(hatalar).toEqual([]); return; }
        const menu = await page.evaluate(() => {
            document.documentElement.classList.remove('pay'); menuAc();
            const K = [], h = document.getElementById('ekran-menu').getBoundingClientRect(), D = [...document.querySelectorAll('.durak')].map((d) => d.getBoundingClientRect());
            for (const d of document.querySelectorAll('#ekran-menu button')) { const r = d.getBoundingClientRect(); if (r.width < 44 || r.height < 44) K.push(`${d.className} ${r.width}×${r.height}`); if (r.left < h.left || r.right > h.right || r.bottom > h.bottom || r.top < h.top) K.push(`${d.className} ekrandan taşıyor`); }
            D.forEach((a, i) => D.forEach((b, j) => { if (j > i && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) K.push(`durak ${i + 1} ile ${j + 1} üst üste`); }));
            [...document.querySelectorAll('.durak')].forEach((d, i) => { mZipYer(i, false); const z = document.getElementById('mZip').getBoundingClientRect(); if (z.right > d.querySelector('.dYazi').getBoundingClientRect().left + 1 || z.left < 0 || z.height < 60) K.push(`Zıp ${i + 1}. durağın adına biniyor ya da küçük`); });
            return K;
        });
        expect(menu).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

test('eslestirme-ustasi: mola, pul bitti ve yol sonu kartları her boyda sığar; kısa listede kutucuk uzamaz, uzun liste kendi içinde kayar', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: EKRANLAR[0][1], height: EKRANLAR[0][2] }); await ac(page, HEPSI);
    await page.addStyleTag({ content: '.pay * { letter-spacing: .02em !important; }' });
    for (const [ad, w, h] of [...EKRANLAR, ...KUCUKLER]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForFunction(([en, boy]) => innerWidth === en && innerHeight === boy, [w, h]);
        const kusur = await page.evaluate(async () => {
            const K = [], q = (e) => e.getBoundingClientRect(), { EN, FEN } = EslestirmeDeste, uzun = [...EN, ...FEN].flat().sort((a, b) => b.soz.length - a.soz.length);
            const dugmeler = (kart) => { document.getAnimations().forEach((a) => a.finish()); for (const d of document.querySelectorAll('.oy-perde.show button')) { const r = q(d); if (r.width && (r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 44)) K.push(`${kart}: ${d.textContent.trim()} görünmüyor`); } const c = document.querySelector('.oy-perde.show .oy-kart'); if (c.scrollWidth > c.clientWidth || q(c).top < 0 || q(c).bottom > innerHeight) K.push(`${kart}: kart taşıyor`); };
            for (const pay of [false, true]) {
                document.documentElement.classList.toggle('pay', pay); await document.fonts.ready;
                const ek = pay ? ' (.02em)' : '', liste = document.getElementById('sonListe');
                for (const [kart, durak, L] of [['dört kısa eş', 0, EN[0].slice(0, 4)], ['tek eş', 0, EN[0].slice(0, 4)], ['on uzun eş', 7, uzun.slice(0, 10)]]) {
                    durakAc(durak ? 'fen' : 'en', durak, L); if (durak) acikBitir(); else { EslestirmeMotor.masayaGec(G.d, 1); masaAc(); }
                    if (kart === 'tek eş') G.d.kartlar.forEach((k, i) => { G.d.eslesen[i] = k.cift > 0; });
                    kaldi(); dugmeler(kart + ek);
                    const O = [...liste.children], son = O[O.length - 1], bosluk = q(liste).bottom - q(son).bottom;
                    for (const o of O) { const R = document.createRange(); R.selectNodeContents(o); const f = getComputedStyle(o), yazi = q(R).height, ic = o.clientHeight - parseFloat(f.paddingTop) - parseFloat(f.paddingBottom); if (ic > yazi + 6) K.push(`${kart}${ek}: “${o.textContent}” kutusu ${Math.round(ic - yazi)} px boş uzuyor`); if (o.scrollWidth > o.clientWidth + 1 || q(o).right > q(liste).right + 1) K.push(`${kart}${ek}: “${o.textContent}” taşıyor`); }
                    if (liste.scrollHeight <= liste.clientHeight + 1 && bosluk > 4) K.push(`${kart}${ek}: listenin altı ${Math.round(bosluk)} px boş`);
                    if (q(liste).height < Math.min(60, liste.scrollHeight) - 1) K.push(`${kart}${ek}: listeden yalnız ${Math.round(q(liste).height)} px görünüyor`);
                    if (liste.scrollHeight > liste.clientHeight + 1) { liste.scrollTop = 1e4; if (q(son).bottom > q(liste).bottom + 1) K.push(`${kart}${ek}: son eşe kaydırılamıyor`); }
                }
                durakAc('fen', 7); molaAc(); dugmeler('mola' + ek); G.mola = false;
                durakAc('mat', 7); yolSonu(); dugmeler('yol sonu' + ek);
            }
            document.documentElement.classList.remove('pay'); menuAc();
            return [...new Set(K)].slice(0, 10);
        });
        expect(kusur, ad).toEqual([]);
    }
});

test('eslestirme-ustasi: resimler inmezse düz renkli zarflarla biter, istek yinelenmez', async ({ page }) => {
    test.slow();                                                  // 16 dokunuş; WebKit yüklü makinede 30 saniyeyi aşıyor
    const istek = {};
    await page.route('**/assets/images/oyun/**', (r) => { const u = r.request().url(); istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    await page.goto(ADRES);
    await page.waitForFunction(() => G.evre === 'menu');
    await page.locator('#bBasla').click();                       // hiç beklemeden
    await oyna(page, (i) => page.locator('.zarf').nth(i).click());
    expect(await page.evaluate(() => [STATS.yol.en[0], document.body.classList.contains('zarfli')])).toEqual([3, false]);
    await expect(page.locator('#kutla .yildizlar .kirik.i-yildiz.var'), 'yıldızlar resimsiz de görünür').toHaveCount(3);
    await expect(page.locator('#bMola .kirik')).toBeVisible();
    expect(await page.evaluate(() => [...document.images].filter((r) => r.checkVisibility() && r.src && r.complete && !r.naturalWidth).map((r) => r.src)), 'kırık resim kutusu yok').toEqual([]);
    await page.waitForTimeout(800);
    const cok = Object.entries(istek).filter(([, n]) => n > 6).map(([u, n]) => `${u.split('/').pop()} ${n}`);
    expect(cok, 'aynı resim durmadan istenmez').toEqual([]);
});

test('eslestirme-ustasi: yavaş ağda hemen başlayan çocuk boş mektup görmez: resim gelene kadar adı yazar', async ({ page }) => {
    let birak; const kapi = new Promise((r) => { birak = r; });
    await page.route('**/assets/images/oyun/**', async (r) => { await kapi; await r.continue().catch(() => {}); });
    await page.goto(ADRES, { waitUntil: 'commit' });
    await page.waitForFunction(() => typeof G !== 'undefined' && G.evre === 'menu');
    await page.locator('#bBasla').click(); await hazir(page);
    expect(await page.evaluate(() => [...document.querySelectorAll('.yz')].filter((y) => !y.textContent && !getComputedStyle(y, '::before').content.replace(/"|none/g, '')).length)).toBe(0);
    // Telefonda bu ad da mektuba sığar (“Mikroskop” 16 px ile dar mektuptan taşardı)
    await page.setViewportSize({ width: 308, height: 490 });
    expect(await page.evaluate(async () => {
        await document.fonts.load("600 16px 'Fredoka'"); const F = EslestirmeDeste.FEN; durakAc('fen', 7, [...F[2], ...F[3]].slice(0, 10)); const ct = document.createElement('canvas').getContext('2d');
        return [...document.querySelectorAll('.yz.resimli')].map((y) => { const m = y.parentNode; ct.font = `600 ${getComputedStyle(m).fontSize} 'Fredoka'`; return [y.dataset.ad, Math.max(...y.dataset.ad.split(' ').map((k) => ct.measureText(k).width)) - m.getBoundingClientRect().width * (document.body.classList.contains('zarfli') ? 0.925 : 1)]; }).filter(([, t]) => t > 0);
    })).toEqual([]);
    birak();
    await page.waitForFunction(() => document.body.classList.contains('zarfli') && [...document.querySelectorAll('.yz.resimli')].every((y) => y.classList.contains('geldi')));
});

test('eslestirme-ustasi: sayfada emoji yok; ses ilk dokunuşta açılır ve ortak ayara uyar', async ({ page }) => {
    await page.addInitScript(() => { window.sesler = 0; const A = window.AudioContext || window.webkitAudioContext; if (A) { const o = A.prototype.createOscillator; A.prototype.createOscillator = function () { window.sesler++; return o.apply(this, arguments); }; } });
    await ac(page);
    const metin = await page.evaluate(() => document.body.innerText + JSON.stringify(EslestirmeDeste.YOLLAR) + JSON.stringify([EslestirmeDeste.EN, EslestirmeDeste.FEN]));
    expect(metin).not.toMatch(/\p{Extended_Pictographic}/u);
    await page.locator('#bBasla').click(); await hazir(page);
    await page.locator('.zarf').first().click();
    if (await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext))) expect(await page.evaluate(() => window.sesler), 'zarf açılınca ses çıkar').toBeGreaterThan(2);      // Windows'taki WebKit'te Web Audio yok
    expect(Object.keys(await page.evaluate(() => Object.fromEntries(Object.keys(RESIM).map((k) => [k, 1])))).length).toBeGreaterThan(5);
});

test('eslestirme-ustasi: İngilizce sözcük yalnız cihazın kendi sesiyle okunur, hub sesi kapalıyken okunmaz', async ({ page }) => {
    await page.addInitScript(() => {
        window.okunan = []; window.yerel = false;
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'en-US', localService: window.yerel }], cancel() {}, speak(u) { window.okunan.push(u.text); } } });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await ac(page); await page.locator('#bBasla').click(); await hazir(page);
    const dokunYazi = () => page.evaluate(() => { const i = G.d.kartlar.findIndex((k, n) => typeof k.yuz === 'string' && n !== G.d.ilk && !G.d.eslesen[n]); dokun(i); return G.d.kartlar[i].yuz; });
    await dokunYazi();
    expect(await page.evaluate(() => window.okunan), 'uzak sese metin gitmez').toEqual([]);
    await page.evaluate(() => { window.yerel = true; });
    const s = await dokunYazi();
    expect(await page.evaluate(() => window.okunan)).toEqual([s]);
    await page.evaluate(() => { window.__bilnetKisici = new Map([[1, { gain: { value: 0 } }]]); });
    await dokunYazi();
    expect(await page.evaluate(() => window.okunan)).toEqual([s]);
});

/* global zipHazir, mZipCiz */
// Hub'daki gerçek oyun çerçeveleri: 640×360, 568×320, 667×375 yatay; sonra öteki boylar (yalnız menü: balonları yukarıdaki ekran testleri ölçer)
for (const [w, h, balonlu] of [[624, 298, 1], [552, 258, 1], [651, 313, 1], [828, 328], [992, 680], [1334, 680], [756, 946], [378, 702], [378, 586], [363, 589], [348, 482], [308, 490]]) {
    test(`eslestirme-ustasi: ${w}×${h} geniş çizen aygıtta da (.03em) durak adları kartında${balonlu ? ', sözler balonun içinde' : ''}`, async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, HEPSI);
        await page.waitForFunction(() => zipHazir);
        await page.addStyleTag({ content: '.pay * { letter-spacing: var(--payi) !important; }' });
        if (balonlu) {                                            // gerçek dokunuş: ilgisiz iki mektup, uyarı en uzun yüzle
            await page.evaluate(() => { const F = EslestirmeDeste.FEN[2], uzun = F.find((c) => /yüzünü gösterir/.test(EslestirmeDeste.ad(c.sag).replace(/\u00AD/g, ''))); durakAc('fen', 2, [uzun, ...F.filter((c) => c !== uzun)].slice(0, EslestirmeMotor.DURAK[2].cift)); });
            await hazir(page);
            const [a, b] = await page.evaluate(() => { const K = G.d.kartlar, j = K.findIndex((k) => typeof k.yuz === 'string' && /yüzünü/.test(k.yuz)); return [K.findIndex((k) => k.cift !== K[j].cift && k.yan !== K[j].yan), j]; });
            await page.mouse.click(...await orta(page, a)); await page.mouse.click(...await orta(page, b));
            await expect(page.locator('#balon')).toHaveClass('uyari');
            expect(await page.evaluate(() => {
                const q = (id) => document.getElementById(id).getBoundingClientRect(), b = q('balon'), K = [];
                for (const e of document.querySelectorAll('#balonIc .bYuz, #balonIc .bSoz')) { const R = document.createRange(); R.selectNodeContents(e); for (const r of R.getClientRects()) if (r.width && (r.top < b.top || r.bottom > b.bottom || r.left < b.left || r.right > b.right)) K.push(`${e.textContent} balondan taşıyor`); }
                for (const id of ['pulCip', 'bMola']) { const p = q(id); if (p.left < b.right && b.left < p.right && p.bottom > b.top) K.push(`${id} balonun altında`); if (p.width < 44 || p.left < 0) K.push(`${id} görünmüyor`); }
                return K;
            })).toEqual([]);
        }
        const kusur = await page.evaluate(async (bal) => {
            await document.fonts.ready;
            const K = [], kutular = (e) => { const R = document.createRange(); R.selectNodeContents(e); return [...R.getClientRects()].filter((r) => r.width); }, binen = (a, b, p) => a.left < b.right + p && b.left < a.right + p && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            const { EN, FEN } = EslestirmeDeste, S = [[null, 'Bir zarf aç, sonra öteki renkten eşini bul!'], [null, 'Bu mektuplar ve yenileri zarflarda. Bir zarf aç!'], [null, 'Aynı mektuplar şimdi zarflarda. Bir zarf aç!'], [null, 'Bütün zarflar aynı renk. Bir zarf aç!'], [null, 'Zarflar yeniden dizildi, bir daha bak!']];
            for (const c of [...EN, ...FEN].flat()) { S.push([null, c.soz, 'iyi']); for (const x of [c.sol, c.sag]) S.push([x, PUL_SOZ.es, 'uyari'], [x, PUL_SOZ.zarf, 'uyari'], [x, PUL_SOZ.tani, 'uyari'], [x, 'Yeni mektup, aklında tut!'], [x, 'Şimdi öteki renkten aç!']); }
            for (const pay of [0, 0.02, 0.03]) {
                document.documentElement.classList.toggle('pay', pay > 0); document.documentElement.style.setProperty('--payi', pay + 'em');
                if (bal) {
                    durakAc('fen', 5);
                    const b = document.getElementById('balon'), ic = document.getElementById('balonIc');
                    for (const [y, s, tur] of S) { balon(y, s, tur); const q = b.getBoundingClientRect(); for (const e of ic.querySelectorAll('.bSoz, .bYuz')) if (!kutular(e).every((r) => r.top >= q.top && r.bottom <= q.bottom && r.left >= q.left && r.right <= q.right)) K.push(`${pay} balon: ${y ? EslestirmeDeste.ad(y) + ' / ' : ''}${s}`); }
                }
                menuAc();
                const H = document.getElementById('ekran-menu').getBoundingClientRect();
                for (const yol of ['en', 'mat', 'fen']) {
                    yolSec(yol); haritaCiz(); const B = [...document.querySelectorAll('.durak')];
                    B.forEach((b, i) => {
                        const n = b.querySelector('.kutu b').getBoundingClientRect(), k = b.getBoundingClientRect(), a = b.querySelector('.dAd'), ne = `${pay} menü ${a.textContent}`;
                        for (const r of kutular(a)) { if (r.right > k.right - 2) K.push(`${ne}: karttan taşıyor`); if (binen(r, n, 1)) K.push(`${ne}: numara adı örtüyor`); }
                        for (const s of b.querySelectorAll('.dYildiz > *')) if (binen(s.getBoundingClientRect(), n, 1)) K.push(`${ne}: numara yıldıza biniyor`);
                        for (const o of B) if (o !== b && (binen(o.getBoundingClientRect(), n, 0) || binen(o.getBoundingClientRect(), k, 0))) K.push(`${ne}: komşu karta biniyor`);
                        mZipYer(i, false); const z = document.getElementById('mZip').getBoundingClientRect();
                        if (z.right > b.querySelector('.dYazi').getBoundingClientRect().left + 1 || z.left < 0 || z.height < 60) K.push(`${ne}: Zıp adın üstünde ya da küçük`);
                        // Zıp'ın GÖRÜNEN pikselleri yandaki durağın adına da binmez (tuvalin saydam kenarı sayılmaz)
                        mZipCiz(); const cv = document.getElementById('mZip'), s = cv.width / z.width, P = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
                        for (const o of B) for (const r of o === b ? [] : kutular(o.querySelector('.dAd'))) {
                            const sag = r.right - pay * parseFloat(getComputedStyle(o.querySelector('.dAd')).fontSize); let en = 0;      // son harften sonraki boşluk yazı değil
                            for (let Y = Math.max(z.top, r.top + r.height * 0.25); Y < Math.min(z.bottom, r.bottom - r.height * 0.2); Y++) for (let X = Math.max(z.left, r.left); X < Math.min(z.right, sag); X += 0.5) if (P[(Math.floor((Y - z.top) * s) * cv.width + Math.floor((X - z.left) * s)) * 4 + 3] > 128) en = Math.max(en, sag - X);
                            if (en > 1) K.push(`${ne}: buradaki Zıp yandaki "${o.querySelector('.dAd').textContent}" adını ${en.toFixed(1)} px örtüyor`);
                        }
                    });
                    for (const d of document.querySelectorAll('.yol, #bBasla')) { const r = d.getBoundingClientRect(); if (r.left < H.left || r.right > H.right || d.scrollWidth > d.clientWidth + 1) K.push(`${pay} ${d.textContent.trim()} taşıyor`); }
                    for (const d of document.querySelectorAll('.yol')) { const r = d.getBoundingClientRect(), L = kutular(d), yan = Math.min(...L.map((q) => q.left - r.left), ...L.map((q) => r.right - q.right)); if (yan < 6) K.push(`${pay} ${d.textContent.trim()}: yazı düğmenin kenarına dayanıyor (${yan.toFixed(1)} px)`); }
                }
            }
            return [...new Set(K)].slice(0, 12);
        }, !!balonlu);
        expect(kusur).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}
