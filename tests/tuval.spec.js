/* ============================================
   Tuval — Zıp'ın Piksel Atölyesi (js/games/tuval.js, tuval-kagit.js; kurallar tests/tuval-motor.mjs'te)
   Gerçek fare ve dokunmayla: çizim, geri al, kova, damga (yerleştir, büyüt, yapıştır), iki parmak, saklama, albüm,
   indirme (resim ve hareketli resim), katlar, kareler; 14 ekran boyunda yerleşim. Konsol temiz, düğmelerde emoji yok.
   Boyama, saklanamayan resim, ad uyarısı ve dar ekran ayrıntıları tests/tuval-saglam.spec.js'te.
   Çalıştırma: npx playwright test tests/tuval.spec.js
   ============================================ */
'use strict';
/* global Tuval, TuvalMotor */

const fs = require('fs');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { sahteKur } = require('./helpers/tuval-kutu-sahte');
const { KuralliVeritabani } = require('./helpers/kural-veritabani');

const kutuBoyu = (page) => page.evaluate(() => { const p = Tuval.durum().K.kutuParca(); return Math.max(p.en, p.boy); });
const EKRANLAR = [[1920, 1080], [1536, 864], [1366, 768], [1280, 720], [1024, 768], [820, 1180], [768, 1024], [430, 932], [390, 844], [360, 740], [320, 568], [844, 390], [667, 375], [568, 320]];
const { EMOJI, KIRMIZI, test, ac, dugme, nokta, cek, dokun, kare, dolu, kayitli, parmak } = require('./helpers/tuval-arac');

test.describe('Çizim (fare)', () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    test('kalem, silgi, kova, geri al, ileri al, sağ tuş', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.tv')).toHaveAttribute('data-duzen', 'pc');
        await expect(page.locator('.tv')).toHaveAttribute('data-kip', 'kolay');
        await cek(page, [6, 6], [20, 6], [20, 20], [6, 20], [6, 6]);
        expect(await kare(page, 6, 6)).toBe(KIRMIZI);
        expect(await dolu(page), 'dört kenar, boşluksuz').toBe(56);
        await dugme(page, 'Kova').click();
        await page.locator('.tv-renk [data-renk="#2b7de0"]').click();
        await dokun(page, 12, 12);
        expect(await kare(page, 12, 12)).toBe(0x12b7de0);
        expect(await kare(page, 0, 0), 'kova çizginin dışına sızmaz').toBe(0);
        await dugme(page, 'Geri al').click();
        expect(await dolu(page)).toBe(56);
        await dugme(page, 'İleri al').click();
        expect(await dolu(page)).toBe(225);
        await dugme(page, 'Silgi').click();
        await dokun(page, 12, 12);
        expect(await kare(page, 12, 12)).toBe(0);
        await dugme(page, 'Kalem').click();
        await page.mouse.click(...(await nokta(page, 10, 10)), { button: 'right' });
        expect(await kare(page, 10, 10), 'sağ tuş siler').toBe(0);
        await page.keyboard.press('Control+z');
        expect(await kare(page, 10, 10)).toBe(0x12b7de0);
        await page.keyboard.press('z');
        expect(await kare(page, 12, 12)).toBe(0x12b7de0);
        await page.keyboard.press('x');
        expect(await kare(page, 12, 12)).toBe(0);
        await dugme(page, 'Silgi').click();
        await dugme(page, 'Hepsini sil').click();
        expect(await dolu(page)).toBe(0);
        await dugme(page, 'Geri al').click();
        expect(await dolu(page), 'temizleme geri alınır').toBeGreaterThan(200);
    });

    test('damga: yerleştir, taşı, köşesinden büyüt, çevir, yapıştır, bir daha, vazgeç', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Damga').click();
        await page.locator('.tv-damga').first().click();
        const kutu = () => page.evaluate(() => { const { K } = Tuval.durum(), p = K.kutuParca(); return { x: K.kutu.x, y: K.kutu.y, en: p.en, boy: p.boy }; });
        await expect(page.locator('.tv-kutu')).toBeVisible();
        const a = await kutu();
        expect(await dolu(page), 'yapıştırmadan resim değişmez').toBe(0);
        await cek(page, [a.x + 5, a.y + 5], [a.x + 2, a.y + 1]);
        const b = await kutu();
        expect([b.x, b.y]).toEqual([a.x - 3, a.y - 4]);
        const g = await page.locator('.tv-tut-gd').boundingBox(), hedef = await nokta(page, 31, 31);
        await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(...hedef, { steps: 8 }); await page.mouse.up();
        const c = await kutu();
        expect(c.en, 'köşe çekilince büyür').toBeGreaterThan(b.en);
        expect([c.x, c.y], 'karşı köşe yerinde kalır').toEqual([b.x, b.y]);
        await dugme(page, 'Küçült').click();
        expect((await kutu()).en, 'her basış bir kare').toBe(c.en - 1);
        await dugme(page, 'Döndür').click(); await dugme(page, 'Yana çevir').click();
        await dugme(page, 'Yapıştır').click();
        await expect(page.locator('.tv-kutu')).toBeHidden();
        const d1 = await dolu(page);
        expect(d1).toBeGreaterThan(80);
        await dugme(page, 'Geri al').click();
        expect(await dolu(page), 'damga tek adımda geri alınır').toBe(0);
        await page.locator('.tv-damga').nth(1).click();
        await dugme(page, 'Bir daha').click();
        await expect(page.locator('.tv-kutu')).toBeVisible();
        const bir = await dolu(page);
        expect(bir, 'ilk kopya kâğıtta').toBeGreaterThan(80);
        await dugme(page, 'Yapıştır').click();
        expect(await dolu(page), 'iki kopya').toBeGreaterThan(bir * 1.5);
        const once = await dolu(page);
        await page.locator('.tv-damga').nth(2).click();
        await dugme(page, 'Vazgeç').click();
        expect(await dolu(page)).toBe(once);
    });

    for (const n of [16, 32, 64]) {
        test(`emoji her boya gelir (${n}'lik kâğıt): sürgü, düğme, basılı tutma`, async ({ page }) => {
            await ac(page);
            const boy = () => kutuBoyu(page);
            await page.evaluate((b) => { const { T } = Tuval.durum(); if (T.b.n !== b) T.boyutla(b); }, n);
            await page.locator('.tv-damga').first().click();
            const B = [await boy()];
            for (let i = 0; i < 4; i++) { await dugme(page, 'Büyüt').click(); B.push(await boy()); }
            for (let i = 0; i < 6; i++) { await dugme(page, 'Küçült').click(); B.push(await boy()); }
            expect(B.map((b) => b - B[0]), `${n}: her basış bir kare`).toEqual([0, 1, 2, 3, 4, 3, 2, 1, 0, -1, -2]);
            const S = page.getByRole('slider', { name: 'Boy' });
            for (const b of [1, 2, 7, 13, n, n + 5, 2 * n]) {
                await S.fill(String(b));
                expect(await boy(), `${n}: sürgü ${b} karelik boya getirir`).toBe(b);
                expect(await page.evaluate(() => Tuval.durum().K.kutuParca().px.some((v) => v)), `${n}: ${b} karede de görünür`).toBe(true);
            }
            await expect(dugme(page, 'Büyüt')).toBeDisabled();
            await S.fill('20');
            await page.mouse.move(...await dugme(page, 'Küçült').boundingBox().then((q) => [q.x + q.width / 2, q.y + q.height / 2]));
            await page.mouse.down();
            await expect.poll(boy, { message: `${n}: basılı tutunca küçülmeye devam eder` }).toBeLessThan(15);
            await page.mouse.up();
            const kaldi = await boy();
            await page.waitForTimeout(250);
            expect(await boy(), `${n}: bırakınca durur`).toBe(kaldi);
            await S.fill('1');
            await expect(dugme(page, 'Küçült')).toBeDisabled();
        });
    }

    test('emoji köşeden, tekerlekle, + ve - tuşuyla her boya gelir', async ({ page }) => {
        await ac(page);
        const boy = () => kutuBoyu(page);
        await page.evaluate(() => Tuval.durum().T.boyutla(32));
        await page.locator('.tv-damga').first().click();
        const kutu = () => page.evaluate(() => { const { K } = Tuval.durum(), p = K.kutuParca(); return { x: K.kutu.x, y: K.kutu.y, en: p.en }; }), a = await kutu(), g = await page.locator('.tv-tut-gd').boundingBox();
        const kare1 = (await nokta(page, 1, 0))[0] - (await nokta(page, 0, 0))[0], gx = g.x + g.width / 2, gy = g.y + g.height / 2, G = [];
        await page.mouse.move(gx, gy); await page.mouse.down();
        for (const k of [1, 2, 3, 5, 4, 0, -3, -6]) { await page.mouse.move(gx + k * kare1, gy + k * kare1, { steps: 3 }); G.push((await kutu()).en - a.en); }
        await page.mouse.up();
        expect(G, 'köşe parmağı kare kare izler').toEqual([1, 2, 3, 5, 4, 0, -3, -6]);
        const b = await kutu();
        expect([b.x, b.y], 'karşı köşe yerinde').toEqual([a.x, a.y]);
        await page.mouse.move(...(await nokta(page, b.x + 4, b.y + 4)));
        await page.mouse.wheel(0, -120);
        await expect.poll(boy, { message: 'tekerlek büyütür' }).toBeGreaterThan(b.en);
        const c = await boy();
        await page.mouse.wheel(0, 120);
        await expect.poll(boy, { message: 'tekerlek küçültür' }).toBeLessThan(c);
        const d = await boy();
        await page.keyboard.press('+');
        expect(await boy()).toBeGreaterThan(d);
        await page.keyboard.press('-');
        expect(await boy()).toBeLessThanOrEqual(d);
        expect(await page.evaluate(() => document.querySelector('.tv-sigdir').hidden), 'kâğıt yakınlaşmadı').toBe(true);
    });

    test('kenardan taşan ve küçücük damga: tutamaçlar kâğıtta kalır, resim taşan yerinden kesilir', async ({ page }) => {
        await ac(page);
        await page.locator('.tv-damga').first().click();
        const olc = () => page.evaluate(() => {
            const k = document.querySelector('.tv-kagit').getBoundingClientRect(), L = [...document.querySelectorAll('.tv-tut, .tv-topuz')].map((t) => { const r = t.getBoundingClientRect(); return [r.left + r.width / 2 - k.left, r.top + r.height / 2 - k.top]; });
            let ara = 1e9; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) ara = Math.min(ara, Math.hypot(L[i][0] - L[j][0], L[i][1] - L[j][1]));
            return { icte: L.every(([x, y]) => x >= 11 && y >= 11 && x <= k.width - 11 && y <= k.height - 11), ara };
        });
        for (const [x, y] of [[-10, -10], [40, -10], [40, 40], [-10, 40]]) {
            const a = await page.evaluate(() => { const { K } = Tuval.durum(), p = K.kutuParca(), orta = (b, uz) => (Math.max(0, b) + Math.min(31, b + uz - 1)) >> 1; return [orta(K.kutu.x, p.en), orta(K.kutu.y, p.boy)]; });   // görünen yerinin ortası: uçlarda boy tutamacı var
            await cek(page, a, [x, y]);
            const o = await olc();
            expect(o.icte, `${x},${y}: tutamaçlar kâğıtta`).toBe(true);
            expect(o.ara, `${x},${y}: tutamaçlar ayrı`).toBeGreaterThan(43);
        }
        await dugme(page, 'Yapıştır').click();
        const n = await dolu(page);
        expect(n, 'köşede yarım resim').toBeGreaterThan(5); expect(n).toBeLessThan(200);
        // 8 × 4 karelik yüz parçası: kutu o boya iner, ortasından tutulup taşınır
        await page.evaluate(() => { const { K } = Tuval.durum(), p = TuvalMotor.parca(8, 4, new Uint32Array(32).fill(0x1000000)); K.kutuKoy({ tur: 'damga', parcalar: [{ p, k: 1 }, { p, k: 2 }], x: 12, y: 12 }); });
        expect((await olc()).ara).toBeGreaterThan(43);
        await cek(page, [15, 13], [5, 23]);
        expect(await page.evaluate(() => { const { K } = Tuval.durum(), p = K.kutuParca(); return [p.en, p.boy, K.kutu.x, K.kutu.y]; })).toEqual([8, 4, 2, 22]);
    });

    test('kâğıda sığmayan damga (bayrak 48×32) sonda soluk durur; büyük kâğıt açar, resim albümde kalır', async ({ page }) => {
        await ac(page);
        await cek(page, [4, 4], [24, 4]);
        const boy = () => page.evaluate(() => { const p = Tuval.durum().K.kutuParca(); return [p.en, p.boy]; }), B = page.locator('.tv-damga[data-id="turk-bayragi"]'), P = page.locator('.tv-pencere');
        const grup = async () => { await page.locator('.tv-grup[aria-label="Şekiller"]').click(); await expect(B).toBeVisible(); };
        await grup();
        await expect(page.locator('.tv-damga').last()).toHaveAttribute('data-id', 'turk-bayragi');
        await expect(B).toHaveClass(/sigmaz/);
        const r = await B.locator('i').boundingBox();
        expect(r.width / r.height, 'küçük resmin oranı').toBeCloseTo(1.5, 1);
        await B.click();
        await expect(P).toContainText('Bu resim büyük kâğıda sığar.');
        await P.getByRole('button', { name: 'Küçüğünü koy' }).click();
        expect(await boy()).toEqual([24, 16]);
        await dugme(page, 'Vazgeç').click();
        await B.click();
        await P.getByRole('button', { name: 'Büyük kâğıt aç' }).click();
        await expect(P).toHaveCount(0);
        expect(await page.evaluate(() => Tuval.durum().T.b.n)).toBe(64);
        expect(await boy(), 'bayrak yeni kâğıtta hazır').toEqual([48, 32]);
        expect((await kayitli(page)).liste.length, 'önceki resim albümde').toBe(1);
        await page.getByRole('slider', { name: 'Boy' }).fill('64');
        expect(await boy(), 'kâğıdın enine kadar büyür').toEqual([64, 43]);
        await page.getByRole('slider', { name: 'Boy' }).fill('24');
        expect(await boy(), 'elle çizilmiş küçük boy').toEqual([24, 16]);
        await dugme(page, 'Vazgeç').click();
        await expect(B, 'büyük kâğıtta soluk değil').not.toHaveClass(/sigmaz/);
        await page.evaluate(() => Tuval.durum().T.boyutla(16));
        await page.locator('.tv-grup[aria-label="Yüzler"]').click();
        await grup();
        await B.click();
        await expect(P.getByRole('button', { name: 'Büyük kâğıt aç' })).toBeVisible();
        await expect(P.getByRole('button', { name: 'Küçüğünü koy' }), '24×16 da sığmıyorsa küçüğü yok').toHaveCount(0);
    });

    test('albüm doluyken büyük kâğıt açılmaz, resim kaybolmaz', async ({ page }) => {
        await ac(page);
        await page.evaluate(() => { const a = TuvalMotor.album(localStorage); for (let i = 0; i < TuvalMotor.EN_COK; i++) { const t = TuvalMotor.ac(TuvalMotor.yeni(16)), v = t.vurus('kalem', { renk: 0x1e8332c, boy: 1 }, 2, 2); v.bitir(); a.kaydet(null, t.b); } });
        await page.reload();
        await expect(page.locator('.tv-damga').first()).toBeVisible({ timeout: 20000 });
        await page.evaluate(() => Tuval.durum().T.boyutla(32));
        await cek(page, [4, 4], [24, 4]);
        const once = await dolu(page);
        await page.locator('.tv-grup[aria-label="Şekiller"]').click();
        await page.locator('.tv-damga[data-id="turk-bayragi"]').click();
        await page.locator('.tv-pencere').getByRole('button', { name: 'Büyük kâğıt aç' }).click();
        await expect(page.locator('.tv-pencere')).toHaveCount(0);
        expect(await page.evaluate(() => Tuval.durum().T.b.n)).toBe(32);
        expect(await dolu(page)).toBe(once);
    });

    test('yüz parçası kendi boyunda açılır (32 karelik boş kutuda değil)', async ({ page }) => {
        await ac(page);
        await page.locator('.tv-grup[aria-label="Yüz parçaları"]').click();
        await page.locator('.tv-damga[data-id="goz-yuvarlak"]').click();
        const p = await page.evaluate(() => { const q = Tuval.durum().K.kutuParca(), s = (f) => [...q.px].filter((_, i) => f(i % q.en, Math.floor(i / q.en))).some(Boolean); return { en: q.en, boy: q.boy, sol: s((x) => !x), sag: s((x) => x === q.en - 1), ust: s((x, y) => !y), alt: s((x, y) => y === q.boy - 1) }; });
        expect(p.boy).toBeLessThan(16);
        expect([p.sol, p.sag, p.ust, p.alt], 'kutu resmin kenarına oturur').toEqual([true, true, true, true]);
    });

    test('boyama resimleri: satırlar üst üste binmez, kova bölgeyi boyar, çizgi durur', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.tv-ipucu-el'), 'ilk açılış: el işareti').toHaveCount(1);
        await dugme(page, 'Resimlerim').click();
        await page.locator('.tv-pencere').getByRole('button', { name: 'Boyama' }).click();
        const B = page.locator('.tv-boyama');
        expect(await B.count()).toBeGreaterThanOrEqual(24);
        const cakisan = await B.evaluateAll((L) => { const R = L.map((e) => e.getBoundingClientRect()); return R.filter((a, i) => R.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length + L.filter((e) => e.scrollHeight > e.clientHeight + 1).length; });
        expect(cakisan, 'çakışan ya da taşan kart').toBe(0);
        await page.locator('.tv-boyama[aria-label="Ayıcık"]').click();
        await expect(page.locator('.tv-pencere')).toHaveCount(0);
        await expect(page.locator('.tv-ipucu-el'), 'el işareti boyama resminin üstünde kalmaz').toHaveCount(0);
        const say = () => page.evaluate((r) => { const D = Tuval.durum().T.duz(); const cizgi = D.filter((v) => v && ((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255) < 200).length; return { kirmizi: D.filter((v) => v === r).length, cizgi }; }, KIRMIZI);
        const once = await say();
        await page.locator('.tv-renk [data-renk="#e8332c"]').click();
        await cek(page, [16, 8]);
        const sonra = await say();
        expect(sonra.kirmizi).toBeGreaterThan(60);
        expect(once.cizgi).toBeGreaterThan(80);
        expect(sonra.cizgi, 'çizgilere dokunmaz').toBe(once.cizgi);
        expect(await kare(page, 0, 0), 'dışarı sızmaz').not.toBe(KIRMIZI);
    });

    test('son kullanılan damgalar ilk sırada, en çok sekiz, yenileyince durur', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.tv-grup[aria-label="Son kullandıkların"]')).toHaveCount(0);
        const L = [];
        for (let i = 0; i < 9; i++) { L.unshift(await page.locator('.tv-damga').nth(i).getAttribute('data-id')); await page.locator('.tv-damga').nth(i).click(); await dugme(page, 'Vazgeç').click(); }
        await page.reload();
        await expect(page.locator('.tv-grup').first()).toHaveAttribute('aria-label', 'Son kullandıkların');
        await page.locator('.tv-grup').first().click();
        expect(await page.locator('.tv-damga').evaluateAll((B) => B.map((b) => b.dataset.id))).toEqual(L.slice(0, 8));
    });

    test('çizim saklanır, sayfa yenilenince geri gelir; albüm açar, çoğaltır, siler, geri getirir', async ({ page }) => {
        await ac(page);
        await cek(page, [4, 4], [24, 4]);
        await expect.poll(async () => ((await kayitli(page)).liste || []).length).toBe(1);
        await page.reload();
        await expect(page.locator('.tv-kagit')).toBeVisible({ timeout: 20000 });
        expect(await dolu(page), 'yenileyince duruyor').toBe(21);
        await dugme(page, 'Resimlerim').click();
        const D = page.locator('.tv-pencere');
        await D.getByRole('button', { name: 'Çoğalt' }).click();
        await expect(D.locator('.tv-album-kart')).toHaveCount(2);
        await D.locator('.tv-album-kart:not(.acik)').getByRole('button', { name: 'Sil' }).click();
        await expect(D.locator('.tv-album-kart')).toHaveCount(1);
        await D.getByRole('button', { name: 'Geri getir' }).click();
        await expect(D.locator('.tv-album-kart')).toHaveCount(2);
        await D.getByRole('button', { name: 'Boş kâğıt' }).click();
        await page.locator('.tv-pencere').getByRole('button', { name: /Çok iri/ }).click();
        await expect(page.locator('.tv-pencere')).toHaveCount(0);
        expect(await page.evaluate(() => Tuval.durum().T.b.n)).toBe(16);
        expect(await dolu(page)).toBe(0);
        await dokun(page, 3, 3);
        await expect.poll(async () => ((await kayitli(page)).liste || []).length).toBe(3);
        await dugme(page, 'Resimlerim').click();
        await page.locator('.tv-album-kart:not(.acik) .tv-album-ac').last().click();
        await expect(page.locator('.tv-pencere')).toHaveCount(0);
        expect(await dolu(page), 'eski resim açıldı').toBe(21);
    });

    test('oyundan çıkınca son çizgi kaybolmaz, dinleyici kalmaz', async ({ page }) => {
        await ac(page);
        await cek(page, [4, 4], [10, 4]);
        const r = await page.evaluate(() => { Tuval.destroy(); return { kalan: document.querySelectorAll('.tv, .tv-pencere').length, kayit: JSON.parse(localStorage.getItem('tuval_cizimler')).liste.length }; });
        expect(r).toEqual({ kalan: 0, kayit: 1 });
        await page.keyboard.press('z'); await page.setViewportSize({ width: 1200, height: 700 }); await page.waitForTimeout(500);
    });

    test('indirme: 1024 piksellik keskin resim, arkası boş seçeneği, hareketli resim', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Kaydet, indir').click();
        await expect(page.locator('.tv-pencere'), 'boş kâğıt indirilmez').toHaveCount(0);
        await cek(page, [0, 0], [10, 0]);
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Bu kareyi çoğalt').click();
        await dugme(page, 'Kaydet, indir').click();
        const indir = async (ad) => { const [d] = await Promise.all([page.waitForEvent('download'), page.locator('.tv-pencere').getByRole('button', { name: ad }).click()]); return { ad: d.suggestedFilename(), veri: fs.readFileSync(await d.path()) }; };
        const oku = (b) => page.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return { en: i.width, boy: i.height, ilk: [...x.getImageData(5, 5, 1, 1).data], son: [...x.getImageData(i.width - 5, i.height - 5, 1, 1).data] }; }, b.toString('base64'));
        const p = await indir('Resmi indir');
        expect(p.ad).toMatch(/^resmim-\d{4}-\d\d-\d\d-\d{4}\.png$/);
        expect(await oku(p.veri)).toEqual({ en: 1024, boy: 1024, ilk: [232, 51, 44, 255], son: [255, 255, 255, 255] });
        await page.locator('.tv-onay').click();
        expect((await oku((await indir('Resmi indir')).veri)).son[3], 'arkası boş').toBe(0);
        const g = await indir('Hareketli indir');
        expect(g.ad).toMatch(/\.gif$/);
        expect(g.veri.subarray(0, 6).toString()).toBe('GIF89a');
        expect(g.veri.readUInt16LE(6)).toBe(512);
    });

    test('yaş sayfasında da çizilir ve indirilir', async ({ page }) => {
        await ac(page, '/anaokulu/?oyun=tuval');
        await cek(page, [4, 4], [10, 4]);
        await dugme(page, 'Kaydet, indir').click();
        const [d] = await Promise.all([page.waitForEvent('download'), page.locator('.tv-pencere').getByRole('button', { name: 'Resmi indir' }).click()]);
        expect(d.suggestedFilename()).toMatch(/\.png$/);
    });

    test('Usta: şekiller, taşı, renk al, ayna, yazı, katlar, kareler, kâğıt boyu', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Usta görünümü').click();
        await expect(page.locator('.tv')).toHaveAttribute('data-kip', 'usta');
        await dugme(page, 'Kutu').click(); await dugme(page, 'İçi dolu').click();
        await cek(page, [2, 2], [7, 6]);
        expect(await dolu(page)).toBe(30);
        await dugme(page, 'Taşı').click();
        await dokun(page, 4, 4);
        await expect(page.locator('.tv-kutu')).toBeVisible();
        await cek(page, [4, 4], [14, 14]);
        await dugme(page, 'Yapıştır').click();
        expect([await kare(page, 4, 4), await kare(page, 14, 14), await dolu(page)]).toEqual([0, KIRMIZI, 30]);
        await dugme(page, 'Renk al').click();
        await page.locator('.tv-renk [data-renk="#2fae4b"]').click();
        await dugme(page, 'Renk al').click();
        await dokun(page, 14, 14);
        await expect(page.locator('.tv-renk [data-renk="#e8332c"]')).toHaveAttribute('aria-pressed', 'true');
        await expect(dugme(page, 'Kalem')).toHaveAttribute('aria-pressed', 'true');
        await dugme(page, 'Ayna: kapalı').click();
        await dokun(page, 1, 28);
        expect(await kare(page, 30, 28), 'ayna karşı tarafı da boyar').toBe(KIRMIZI);
        await dugme(page, 'Ayna: yan').click(); await dugme(page, 'Ayna: yukarı aşağı').click(); await dugme(page, 'Ayna: dört köşe').click();
        await dugme(page, 'Yazı').click();
        await page.locator('.tv-girdi').fill('Ağ');
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kâğıda koy' }).click();
        await expect(page.locator('.tv-kutu')).toBeVisible();
        const once = await dolu(page);
        await page.keyboard.press('Enter');
        expect(await dolu(page)).toBeGreaterThan(once);

        await dugme(page, 'Katlar').click();
        await page.locator('.tv-kat-sec').first().click();
        const n1 = await dolu(page);
        await cek(page, [0, 0], [5, 0]);
        expect(await dolu(page)).toBe(n1 + 6);
        await page.locator('.tv-kat').first().getByRole('button', { name: 'Katı gizle' }).click();
        expect(await dolu(page), 'gizli kat görünmez').toBe(n1);
        await page.locator('.tv-kat').first().getByRole('button', { name: 'Katı göster' }).click();

        await dugme(page, 'Boş kare ekle').click();
        await expect(page.locator('.tv-kare')).toHaveCount(2);
        expect(await dolu(page)).toBe(0);
        await dokun(page, 9, 9);
        await dugme(page, 'Oynat').click();
        await expect(dugme(page, 'Durdur')).toBeVisible();
        await dugme(page, 'Durdur').click();
        await page.locator('.tv-kare').first().click();
        expect(await dolu(page)).toBe(n1 + 6);
        await page.locator('.tv-kare').nth(1).click(); await dugme(page, 'Kareyi sil').click();
        await expect(page.locator('.tv-kare')).toHaveCount(1);
        await dugme(page, 'Kâğıt boyu').click();
        await page.locator('.tv-pencere').getByRole('button', { name: /^64 kare/ }).click();
        expect(await page.evaluate(() => Tuval.durum().T.b.n)).toBe(64);
        expect(await dolu(page), 'büyük kâğıtta resim aynen durur').toBe(n1 + 6);
        await dugme(page, 'Geri al').click();
        expect(await page.evaluate(() => Tuval.durum().T.b.n)).toBe(32);
    });

    test('klavyeyle çizilir; teker yakınlaştırır, Sığdır geri getirir', async ({ page }) => {
        await ac(page);
        await page.locator('.tv-resim').focus();
        for (const t of ['ArrowRight', 'ArrowRight', 'ArrowDown', ' ']) await page.keyboard.press(t);
        expect(await dolu(page)).toBe(1);
        await page.mouse.move(...(await nokta(page, 16, 16)));
        await page.mouse.wheel(0, -600);
        await expect(dugme(page, 'Bütün kâğıdı göster')).toBeVisible();
        const [x, y] = await nokta(page, 16, 16); await page.mouse.click(x, y);
        expect(await kare(page, 16, 16), 'yakınken de doğru kareye').not.toBe(0);
        await dugme(page, 'Bütün kâğıdı göster').click();
        await expect(page.locator('.tv-sigdir')).toBeHidden();
    });

    test('resimler inmezse de çizilir', async ({ page }) => {
        await page.route(/assets\/images\/oyun\/tuval\//, (r) => r.abort());
        await ac(page);
        await cek(page, [4, 4], [10, 4]);
        expect(await dolu(page)).toBe(7);
        await expect(page.locator('.tv-damgalar')).toContainText('inemedi');
    });

    test('Gönder: pencere hazır değilse yok; hazırsa düzgün kayıt verir, indirince bir kez sorar', async ({ page }) => {
        await ac(page);
        await cek(page, [4, 4], [10, 4]);
        await dugme(page, 'Kaydet, indir').click();
        await expect(page.locator('.tv-gonder')).toHaveCount(0);
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kapat' }).click();
        await page.evaluate(() => { window.__g = []; window.TuvalGonder = { hazir: () => true, sor: (o) => { window.__g.push({ kap: o.kap.className, kayit: o.kayit }); return Promise.resolve('gonderildi'); } }; });
        await dugme(page, 'Kaydet, indir').click();
        await expect(page.locator('.tv-gonder')).toBeVisible();
        await Promise.all([page.waitForEvent('download'), page.locator('.tv-pencere').getByRole('button', { name: 'Resmi indir' }).click()]);
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kapat' }).click();
        await expect.poll(() => page.evaluate(() => window.__g.length)).toBe(1);
        const g = await page.evaluate(() => window.__g[0]);
        expect(g).toEqual({ kap: expect.stringMatching(/^tv( |$)/), kayit: { v: 1, en: 32, boy: 32, hiz: 1, p: 'e8332c', k: expect.stringMatching(/^3o\.0,7\.1,/) } });
        await dugme(page, 'Kaydet, indir').click();
        await Promise.all([page.waitForEvent('download'), page.locator('.tv-pencere').getByRole('button', { name: 'Resmi indir' }).click()]);
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kapat' }).click();
        await expect(page.locator('.tv-pencere')).toHaveCount(0);
        await page.waitForTimeout(700);
        expect(await page.evaluate(() => window.__g.length), 'aynı resim için bir daha sormaz').toBe(1);
        await dugme(page, 'Resimlerim').click();
        await page.locator('.tv-album-kart .tv-gonder').click();
        await expect.poll(() => page.evaluate(() => window.__g.length), 'albümden gönderilir').toBe(2);
    });
});

base.describe('Çizim Kutusu (sahte veritabanı)', () => {
    base.use({ viewport: { width: 1366, height: 768 } });
    base('indirince bir kez sorar; bende kalsın → gitmez; Bilnet\'e gönder → bir kez, kimliksiz gider', async ({ context, page }) => {
        await seedGuest(context, ['tuval']);
        const S = await sahteKur(context, { vt: new KuralliVeritabani() });
        await ac(page);
        await cek(page, [4, 4], [20, 4], [20, 20]);
        const giden = () => S.istekler.filter((i) => i.yontem === 'POST' && /\/cizimler\.json/.test(i.adres)).length;
        await dugme(page, 'Kaydet, indir').click();
        await Promise.all([page.waitForEvent('download'), page.locator('.tv-pencere').getByRole('button', { name: 'Resmi indir' }).click()]);
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kapat' }).click();
        await page.locator('.tg-dugme', { hasText: 'Bende kalsın' }).click();
        await expect(page.locator('.tg-dugme')).toHaveCount(0);
        expect(giden(), 'bende kalsın: hiçbir şey gitmez').toBe(0);
        await cek(page, [4, 10], [12, 10]);
        expect(await kare(page, 8, 10), 'pencere kapanınca çizim sürer').toBe(KIRMIZI);
        await dugme(page, 'Kaydet, indir').click();
        await page.locator('.tv-pencere .tv-gonder').click();
        await page.locator('.tg-dugme', { hasText: 'Gönder' }).click();
        await expect.poll(giden).toBe(1);
        await page.locator('.tg-dugme', { hasText: 'Tamam' }).click();
        await expect(page.locator('.tg-dugme')).toHaveCount(0);
        const g = JSON.parse(S.istekler.find((i) => i.yontem === 'POST').govde);
        expect(Object.keys(g).sort()).toEqual(['boy', 'en', 'hiz', 'k', 'p', 't', 'v']);
        expect(g.p).toBe('e8332c');
    });
});

test.describe('Dokunma (telefon)', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('tek parmak çizer, iki parmak yalnız yakınlaştırır', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.tv')).toHaveAttribute('data-duzen', 'dik');
        await parmak(page, [['down', 11, 0.2, 0.2], ['move', 11, 0.5, 0.2], ['up', 11, 0.5, 0.2]]);
        const n = await dolu(page);
        expect(n).toBeGreaterThan(8);
        await parmak(page, [['down', 11, 0.4, 0.5], ['down', 12, 0.6, 0.5], ['move', 11, 0.2, 0.5], ['move', 12, 0.8, 0.5], ['up', 11, 0.2, 0.5], ['up', 12, 0.8, 0.5]]);
        expect(await dolu(page), 'iki parmak iz bırakmaz').toBe(n);
        await expect(dugme(page, 'Bütün kâğıdı göster')).toBeVisible();
        expect(await page.evaluate(() => Tuval.durum().T.geriVar()), 'yarım vuruş geçmişe girmez').toBe(true);
        await dugme(page, 'Geri al').click();
        expect(await dolu(page)).toBe(0);
    });

    test('damga akışı parmakla: tepsi, seç, yapıştır; kâğıt yerinden oynamaz', async ({ page }) => {
        await ac(page);
        const y0 = await page.locator('.tv-kagit').boundingBox();
        await dugme(page, 'Damga').tap();
        await expect(page.locator('.tv-tepsi')).toBeVisible();
        const t = await page.locator('.tv-tepsi').boundingBox();
        expect(t.y - y0.y, 'kâğıdın yarısı görünür kalır').toBeGreaterThanOrEqual(y0.height / 2 - 2);
        await page.locator('.tv-damga').first().tap();
        await expect(page.locator('.tv-tepsi')).toBeHidden();
        expect(await page.locator('.tv-kagit').boundingBox()).toEqual(y0);
        await dugme(page, 'Yapıştır').tap();
        expect(await dolu(page)).toBeGreaterThan(80);
        await dugme(page, 'Bütün renkler').tap();
        await page.locator('.tv-tepsi').getByRole('button', { name: 'Sonraki renk takımı' }).tap();
        await expect(page.locator('.tv-tepsi .tv-takim-ad')).not.toHaveText('Temel');
    });
});

test.describe('Yerleşim', () => {
    for (const [w, h] of [[320, 568], [360, 640], [375, 667], [568, 320], [844, 390]]) {
        test(`${w}×${h}: boy sürgüsü ve kutu düğmeleri panele sığar`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            await dugme(page, 'Damga').click();
            await page.locator('.tv-damga').first().click();
            const tasan = await page.evaluate(() => {
                const P = document.querySelector('.tv-kutupanel'), q = P.getBoundingClientRect(), L = [];
                for (const e of P.querySelectorAll('button, input')) {
                    const r = e.getBoundingClientRect();
                    if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1 || r.bottom > innerHeight) L.push('dışarıda: ' + e.getAttribute('aria-label'));
                    if (r.height < 44) L.push(`alçak: ${e.getAttribute('aria-label')} ${r.height}`);
                    for (const c of e.children) { const s = c.getBoundingClientRect(); if (s.top < r.top - 1 || s.bottom > r.bottom + 1) L.push(`içi taşıyor: ${e.getAttribute('aria-label')} ${Math.round(s.top - r.top)}/${Math.round(s.bottom - r.bottom)}`); }
                }
                return L;
            });
            expect(tasan).toEqual([]);
        });
    }

    // Site sahibi: "boyama ekranı daha da büyük gözüksün". Kâğıt pencerenin kısa kenarını doldurur; site çubuğu da kullanılır kalır.
    for (const [w, h, oran] of [[1920, 1080, 0.94], [1536, 730, 0.94], [1366, 640, 0.94], [1280, 720, 0.94], [1024, 768, 0.75], [844, 390, 0.94], [740, 360, 0.94], [390, 844, 0.97], [820, 1180, 0.98]]) {
        test(`${w}×${h}: kâğıt ekranı doldurur, Ana sayfa ve Tam ekran açıkta`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            const r = await page.evaluate(() => {
                const acik = (id) => { const e = document.getElementById(id), q = e.getBoundingClientRect(); return !q.width || (q.width >= 43 && q.left >= 0 && q.top >= 0 && e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2))); };
                const k = document.querySelector('.tv-kagit').getBoundingClientRect(), orten = [...document.querySelectorAll('.tv-kagit-yer')].map(() => [[0.02, 0.02], [0.5, 0.01], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]].filter(([x, y]) => { const e = document.elementFromPoint(k.left + k.width * x, k.top + k.height * y); return !(e && e.closest('.tv-kagit, .tv-sigdir')); }))[0];
                return { oran: k.width / Math.min(innerWidth, innerHeight), ev: acik('game-home'), tam: acik('game-fullscreen'), orten };
            });
            expect.soft(r.oran).toBeGreaterThan(oran);
            expect.soft([r.ev, r.tam, r.orten]).toEqual([true, true, []]);
        });
    }

    for (const [w, h] of EKRANLAR) {
        test(`${w}×${h}: hepsi ekranda, düğmeler parmak boyunda, kâğıt büyük`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            for (const kip of ['kolay', 'usta', 'kutu']) {
                if (kip === 'usta') await dugme(page, 'Usta görünümü').click();
                if (kip === 'kutu') { await dugme(page, 'Damga').click(); await page.locator('.tv-damga').first().click(); }
                await page.waitForTimeout(250);
                const r = await page.evaluate(() => {
                    const kok = document.querySelector('.tv').getBoundingClientRect(), k = document.querySelector('.tv-kagit').getBoundingClientRect(), L = [], uy = [];
                    for (const b of document.querySelectorAll('.tv button')) {
                        const q = b.getBoundingClientRect();
                        if (!q.width || b.closest('.tv-damgalar, .tv-kare-serit, .tv-panel, .tv-gruplar')) continue;
                        const ad = b.getAttribute('aria-label') + ' ' + [q.left, q.top, q.width, q.height].map(Math.round);
                        if (q.width < 43.5 || q.height < 43.5) uy.push('küçük: ' + ad);
                        if (q.left < kok.left - 1 || q.right > kok.right + 1 || q.top < kok.top - 1 || q.bottom > kok.bottom + 1) uy.push('taşan: ' + ad);
                        const ust = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
                        if (ust && !b.contains(ust) && !ust.closest('#app-toast, .toast')) uy.push('örtülü: ' + ad + ' ← ' + ust.className);
                        if (b.scrollWidth > b.clientWidth + 1) uy.push('yazı taşıyor: ' + ad);
                        L.push(q);
                    }
                    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 9 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) uy.push('çakışan ' + [a.left, a.top, b.left, b.top].map(Math.round)); }
                    return { uy, kagit: k.width, kare: Math.abs(k.width - k.height) < 1, icinde: k.left >= kok.left && k.right <= kok.right + 1 && k.top >= kok.top && k.bottom <= kok.bottom + 1, kok: [kok.width, kok.height], sayfa: document.documentElement.scrollWidth - innerWidth, kaydir: document.querySelector('.tv').scrollHeight - document.querySelector('.tv').clientHeight };
                });
                expect.soft(r.uy, kip).toEqual([]);
                expect.soft([r.kare, r.icinde, r.sayfa <= 0, r.kaydir <= 0], `${kip}: kâğıt kare ve ekranda, kaydırma yok`).toEqual([true, true, true, true]);
                expect.soft(r.kagit / Math.min(...r.kok), `${kip}: kâğıt kısa kenarın en az yarısı`).toBeGreaterThan(w < h ? 0.85 : 0.58);
            }
            expect(await page.evaluate(() => document.querySelector('.tv').innerText)).not.toMatch(EMOJI);
        });
    }
});
