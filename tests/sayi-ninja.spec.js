// Sayı Ninja: dokunma, kaydırma, klavye, bölüm akışı, kayıt, her ekranda sığma. Kurallar ve denge: sayi-ninja-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, M, V, STATS, SayiCizim, basla */
const EKRANLAR = [[1366, 768], [1280, 720], [390, 780], [360, 640], [320, 568], [844, 390]];
async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.goto('/games/sayi-ninja/index.html');
    await page.evaluate(() => SayiCizim.GORSEL.hazir);
    await expect(page.locator('.bahce')).toHaveCount(5);
    return hatalar;
}
/** Havada en az n fener tepeye varana kadar bekler */
const havada = (page, n = 3) => page.waitForFunction((k) => G.O && G.O.faz === 'dalga' && G.O.fenerler.filter((f) => f.durum === 'ucus' && f.t > 1 && f.t < f.T * 0.6).length >= k, n, { timeout: 15000 });
const fener = (page, dogru) => page.evaluate((d) => { const f = G.O.fenerler.filter((x) => x.durum === 'ucus' && x.dogru === d).sort((a, b) => a.t - b.t)[0]; return f && { id: f.id, x: f.x, y: f.y, yazi: f.yazi }; }, dogru);
const sayac = (page) => page.evaluate(() => [G.O.yakilan, G.O.yanlis]);
const sec = (page, b, n) => page.evaluate(([x, y]) => { G.bahce = x; G.no = y; basla(); }, [b, n]);
/** Bölümü son dalgası bitmiş gibi sonuca götürür */
const sonuca = (page, yakilan, yanlis = 0) => page.evaluate(([y, z]) => {
    const O = G.O; O.toplam = 20; O.yakilan = y; O.yanlis = z; O.puan = y * 50; O.dalgaNo = O.bolum.dalgalar.length - 1; O.fenerler = []; O.kuyruk = []; O.faz = 'ara'; O.fazT = 9;
}, [yakilan, yanlis]);

test('fare: tek tık feneri yakar, yanlış fener nedenini söyler', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await expect(page.locator('#kuralKart')).toHaveClass(/show/);
    await expect(page.locator('#kkMetin')).toHaveText('ÇİFT sayıları yak');
    await expect(page.locator('#kkOrnek canvas')).toHaveCount(3);
    await havada(page);
    await expect(page.locator('#kural')).toHaveText('ÇİFT sayıları yak');
    const d = await fener(page, true);
    await page.mouse.click(d.x, d.y);
    expect(await sayac(page)).toEqual([1, 0]);
    await expect(page.locator('#yanan')).toHaveText('1');
    const y = await fener(page, false);
    await page.mouse.click(y.x, y.y);
    expect(await sayac(page)).toEqual([1, 1]);
    expect(await page.evaluate(() => G.etiketler.map((e) => e.s))).toEqual([`${y.yazi} tek sayı`]);
    expect(await page.evaluate(() => G.O.puan), 'yanlışta puan eksilmez').toBe(25);
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });
    test('parmak: tek dokunuş feneri yakar', async ({ page }) => {
        const hatalar = await ac(page);
        await page.locator('#bOyna').tap();
        await havada(page);
        const d = await fener(page, true);
        await page.touchscreen.tap(d.x, d.y);
        expect(await sayac(page)).toEqual([1, 0]);
        expect(hatalar).toEqual([]);
    });
});

test('klavye: oklarla seç, boşlukla yak, P ile mola', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    await page.keyboard.press('ArrowRight');
    const ilk = await page.evaluate(() => G.imlec && G.imlec.id);
    expect(ilk).toBeTruthy();
    await page.evaluate(() => { G.imlec = G.O.fenerler.find((f) => f.durum === 'ucus' && f.dogru); });
    await page.keyboard.press('Space');
    expect(await sayac(page)).toEqual([1, 0]);
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    const t = await page.evaluate(() => G.O.t);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => G.O.t), 'molada zaman durur').toBe(t);
    await page.keyboard.press('Escape');
    await expect(page.locator('#durVeil')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => G.O.t)).toBeGreaterThan(t);
    expect(hatalar).toEqual([]);
});

test('kaydırma: tek şerit iki feneri yakar ve zincir sürer; yanlışa değen şerit kopar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page, 4);
    // Fenerleri tek sıraya diz: doğru, doğru, yanlış, …  (yerler motorun oran koordinatında)
    await page.evaluate(() => { const U = G.O.fenerler.filter((f) => f.durum === 'ucus').sort((a, b) => b.dogru - a.dogru); U.forEach((f, i) => { f.hx = i / (U.length - 1); f.hy = 0.3; f.t = 1.3; f.faz = 0; }); });
    await page.waitForFunction(() => G.O.fenerler.some((f) => f.durum === 'ucus' && f.t > 1.3));     // yeni yerler bir kare sonra hesaplanır
    const P = await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').sort((a, b) => a.x - b.x).map((f) => [f.x, f.y]));
    await page.mouse.move(P[0][0] - 90, P[0][1]); await page.mouse.down();
    await page.mouse.move(P[1][0], P[1][1], { steps: 5 });
    expect(await sayac(page)).toEqual([2, 0]);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => G.O.faz), 'doğrular bitince dalga biter').not.toBe('dalga');
    await havada(page, 4);
    const y = await fener(page, false);
    await page.mouse.move(y.x, y.y); await page.mouse.down();
    expect(await page.evaluate(() => G.O.serit.kopuk)).toBe(true);
    await page.mouse.up();
    expect(hatalar).toEqual([]);
});

test('bölüm geçilince pencere açılmaz, sıradaki bölüm kendiliğinden gelir; kayıt kalıcı', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.fenerDugme:enabled')).toHaveCount(1);
    await page.locator('#bOyna').click();
    await sonuca(page, 19);
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam! Sıradaki: Tek sayılar');
    await expect(page.locator('#sonVeil')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => `${G.bahce}-${G.no} ${G.durum}`), { timeout: 6000 }).toBe('1-2 oyun');
    await page.locator('#bEv').click();
    await expect(page.locator('.fenerDugme:enabled')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.fenerDugme:enabled'), 'kayıt kalıcı').toHaveCount(2);
    expect(await page.evaluate(() => [STATS.bolum['1-1'], STATS.plays, STATS.cuts, STATS.best[1]])).toEqual([3, 1, 19, 950]);
    const q = await page.evaluate(async () => JSON.parse((await window.storage.get('bilnet_score_queue')).value));
    expect(q.at(-1)).toMatchObject({ gameId: 'sayi-ninja', score: 950, tier: 1, stats: { cuts: 19, badCuts: 0 } });
    expect(hatalar).toEqual([]);
});

test('kalınca kaçanlar ve nedenler yazar, aynı bölüm yeniden başlar; son bölümde bitiş penceresi', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await page.evaluate(() => { G.O.kacanlar = ['8', '12']; G.O.yanlislar = [{ yazi: '13', neden: '13 tek sayı' }]; });
    await sonuca(page, 6);
    await expect(page.locator('#sonVeil')).toHaveClass(/show/);
    await expect(page.locator('#sonBas')).toHaveText('Bir daha dene!');
    await expect(page.locator('#sonListe')).toContainText('13 tek sayı');
    await expect(page.locator('#sonListe')).toContainText('8, 12');
    await page.locator('#bTekrar').click();
    expect(await page.evaluate(() => [G.bahce, G.no, G.durum, G.O.yakilan])).toEqual([1, 1, 'oyun', 0]);
    await sec(page, 5, 5);
    await sonuca(page, 20);
    await expect(page.locator('#sonBas')).toHaveText('Bütün bahçeler ışıl ışıl!', { timeout: 6000 });
    expect(hatalar).toEqual([]);
});

test('eski oyuncunun kaydı silinmez, ulaştığı bahçeler açık gelir', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('sayininja_stats')) localStorage.setItem('sayininja_stats', JSON.stringify({ plays: 9, cuts: 210, best: { 1: 1200, 2: 800, 3: 300, 4: 0 } })); });
    const hatalar = await ac(page);
    await expect(page.locator('.bahce:not(.kilitli)')).toHaveCount(4);
    expect(await page.evaluate(() => [STATS.plays, STATS.cuts, STATS.best[2]])).toEqual([9, 210, 800]);
    expect(hatalar).toEqual([]);
});

test('kural değişen bölümde yeni kural fenersiz gösterilir', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, 1, 5);
    await havada(page);
    await page.evaluate(() => { G.O.dalgaNo = 1; G.O.fenerler = []; G.O.kuyruk = []; G.O.faz = 'ara'; G.O.fazT = 9; });
    await expect(page.locator('#kkBas')).toHaveText('Yeni kural!');
    await expect(page.locator('#kkMetin')).toHaveText('TEK sayıları yak');
    expect(await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').length)).toBe(0);
    await havada(page);
    await expect(page.locator('#kuralKart')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

for (const [w, h] of EKRANLAR) {
    test(`${w}×${h}: menü, kural ve fenerler sığar; yazılar okunur`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const icinde = async (s) => { for (const b of await page.locator(s).all()) { const k = await b.boundingBox(); expect(k, s).toBeTruthy(); expect(k.x, s).toBeGreaterThanOrEqual(-0.5); expect(k.y, s).toBeGreaterThanOrEqual(-0.5); expect(k.x + k.width, s).toBeLessThanOrEqual(w + 0.5); expect(k.y + k.height, s).toBeLessThanOrEqual(h + 0.5); } };
        await icinde('.oy-kart:visible'); await icinde('.bahce'); await icinde('.fenerDugme'); await icinde('#bOyna');
        for (const b of await page.locator('.bahce, .fenerDugme, #bOyna').all()) { const k = await b.boundingBox(); expect(Math.min(k.width, k.height), 'dokunma alanı').toBeGreaterThanOrEqual(43.5); }
        // en uzun kurallar: kesir, işlem, kat
        for (const [b, n] of [[5, 1], [5, 4], [3, 1], [2, 1]]) {
            await sec(page, b, n);
            await expect(page.locator('#kuralKart')).toHaveClass(/show/);
            await page.waitForTimeout(320); await icinde('#kuralKart');
            await page.evaluate(() => { document.getElementById('kuralKart').classList.remove('show'); document.getElementById('kural').classList.remove('gizli'); });
            await page.waitForTimeout(320);
            await icinde('#kural'); await icinde('#screen-game .oy-cip:visible'); await icinde('.oy-yuvarlak:visible');
            const k = await page.evaluate(() => { const e = document.getElementById('kural'), c = e.getBoundingClientRect(); return { boy: parseFloat(getComputedStyle(e).fontSize), satir: c.height, tasma: e.scrollWidth - e.clientWidth, ust: V.ust, alt: c.bottom, cakisan: [...document.querySelectorAll('#screen-game .oy-cip, .oy-yuvarlak')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.left < c.right - 1 && r.right > c.left + 1 && r.top < c.bottom - 1 && r.bottom > c.top + 1; }).length }; });
            expect(k.boy, 'kural yazısı').toBeGreaterThanOrEqual(20); expect(k.tasma, 'kural tek satır').toBeLessThanOrEqual(0);
            expect(k.cakisan, 'kural göstergelerin üstüne binmez').toBe(0); expect(k.alt, 'fenerler kuralın altında').toBeLessThanOrEqual(k.ust + 4);
        }
        // sayı en az 28, kesir en az 22 css pikseli
        const boylar = await page.evaluate(() => {
            const c = document.createElement('canvas').getContext('2d'), B = [];
            Object.defineProperty(c, 'fillText', { value() { B.push(parseFloat(c.font.match(/([\d.]+)px/)[1])); } });
            const o = (b, y) => { B.length = 0; SayiCizim.fener(c, { ...M.coz(y), b }, 0, 0, V.r, { enAz: true }); return Math.min(...B); };
            return { sayi: Math.min(o('yuvarlak', '100'), o('altigen', '36'), o('genis', '12 × 1'), o('genis', '28 − 4')), kesir: Math.min(o('uzun', '9/10'), o('uzun', '3/4')) };
        });
        expect(boylar.sayi).toBeGreaterThanOrEqual(28); expect(boylar.kesir).toBeGreaterThanOrEqual(22);
        expect(hatalar).toEqual([]);
    });
}

test('ekran dönünce fenerler ekranda kalır, bölüm sürer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    await page.setViewportSize({ width: 780, height: 390 });
    await page.waitForTimeout(150);
    const F = await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').map((f) => [f.x, f.y, innerWidth, innerHeight]));
    expect(F.length).toBeGreaterThan(0);
    for (const [x, y, w, h] of F) { expect(x).toBeGreaterThan(20); expect(x).toBeLessThan(w - 20); expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(h + 60); }
    expect(hatalar).toEqual([]);
});
