/* ============================================
   Tuval — resim kaybolmaz, düğme örtülmez (bağımsız denetimin bulduğu kusurlar; bir daha gelmesin)
   --------------------------------------------
     • boyama: kalem, damga, silgi, kova ve "Hepsini sil" çizginin altında çalışır; eski biçimli kayıt da
     • saklanamayan resim sorulmadan atılmaz; yenilemede kutudaki damga da saklanır; dokunma kesilince çizgi durur
     • dar ekranlarda panel, şerit ve pencereler düğme örtmez, yana kaymaz
     • boş resim albüme girmez; bildirim açık pencerenin üstünde görünür
     • duran parmak (avuç) düğmeleri ve çizimi kilitlemez; hızlı ikinci dokunuş başka bir iş yapmaz; klavye açılışta kâğıttadır
     • resimler inmezse istek yağmaz, ağ düzelince gelir; sağ tık menüsü açılmaz
     • misafire "yeniden girince silinir" şeridi; Yazı kullanılmışsa gönderirken resimli ad uyarısı, "Adım var" o resmi silgiyle açar
   Çalıştırma: npx playwright test tests/tuval-saglam.spec.js      (kuralların kendisi: node tests/tuval-motor.mjs)
   ============================================ */
'use strict';
/* global Tuval, TuvalMotor, Auth */

const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { sahteKur } = require('./helpers/tuval-kutu-sahte');
const { KuralliVeritabani } = require('./helpers/kural-veritabani');
const { KIRMIZI, test, ac, yenile, dugme, nokta, cek, dokun, kare, dolu, kayitli, parmak } = require('./helpers/tuval-arac');

const MAVI = 0x12b7de0, CIZGI = 0x13d2436;
const pencere = (page) => page.locator('.tv-pencere');
const duz = (page) => page.evaluate(() => [...Tuval.durum().T.duz()]);
const say = (g, v) => g.filter((r) => r === v).length;
const cizgiler = (g) => g.map((v, i) => (v === CIZGI ? i : -1)).filter((i) => i >= 0);
/** Çizgi kareleri aynı yerde mi, üstlerine boya gelmemiş mi */
const cizgiSaglam = (g, ilk) => cizgiler(ilk).every((i) => g[i] === CIZGI);
async function boyamaAc(page, ad) {
    await dugme(page, 'Resimlerim').click();
    await pencere(page).getByRole('button', { name: 'Boyama' }).click();
    await page.locator(`.tv-boyama[aria-label="${ad}"]`).click();
    await expect(pencere(page)).toHaveCount(0);
}
/** Depoyu doldurur: Tuval'in albümü artık yazılamaz (öteki anahtarlar yazılır). kapali: hiç okunmaz da */
const depoDolu = (page, kapali) => page.addInitScript((k) => {
    const yaz = Storage.prototype.setItem, oku = Storage.prototype.getItem;
    Storage.prototype.setItem = function (a, v) { if (a === 'tuval_cizimler' && !window.__depoAcik) throw new Error('QuotaExceededError'); return yaz.call(this, a, v); };
    if (k) Storage.prototype.getItem = function (a) { if (a === 'tuval_cizimler') throw new Error('SecurityError'); return oku.call(this, a); };
}, !!kapali);
const albumDoldur = (page, adet) => page.evaluate((n) => { const a = TuvalMotor.album(localStorage); for (let i = 0; i < n; i++) { const t = TuvalMotor.ac(TuvalMotor.yeni(16)), v = t.vurus('kalem', { renk: 0x1e8332c, boy: 1 }, i % 16, 2); v.bitir(); a.kaydet(null, t.b); } }, adet);
/** Sekme gizlenir ve geri gelir */
const gizle = (page) => page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
/** Yazı ekranda ve açık pencerenin üst katmanında (arkasında kalan bildirim de "görünür" sayılır: ona kanılmaz) */
async function ustte(page, yazi) {
    const y = page.getByText(yazi, { exact: true });
    await expect(y).toBeInViewport({ ratio: 1 });
    expect(await y.evaluate((e) => { e.style.pointerEvents = 'auto'; const r = e.getBoundingClientRect(), u = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); e.style.pointerEvents = ''; return u === e; }), 'üstünü pencere örtmez: ' + yazi).toBe(true);
}

test.describe('Boyama resmi (fare)', () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    for (const ad of ['Ev', 'Kedi', 'Balık']) {
        test(`${ad}: kalem, silgi, damga, kova, "Hepsini sil"`, async ({ page }) => {
            await ac(page);
            await boyamaAc(page, ad);
            const ilk = await duz(page);
            expect(new Set(ilk), 'yalnız çizgi görünür; içi boştur').toEqual(new Set([0, CIZGI]));

            await dugme(page, 'Kalem').click();
            await cek(page, [2, 17], [29, 17]);
            let g = await duz(page);
            expect(say(g, KIRMIZI), 'kalem resmin içinde görünür').toBeGreaterThan(12);
            expect(cizgiSaglam(g, ilk), 'kalem çizginin altından geçer').toBe(true);
            await dugme(page, 'Silgi').click();
            await cek(page, [0, 17], [31, 17]);
            expect(await duz(page), 'silgi yalnız boyayı siler').toEqual(ilk);

            await page.locator('.tv-damga').first().click();
            await dugme(page, 'Yapıştır').click();
            g = await duz(page);
            expect(g.filter((v, i) => v !== ilk[i]).length, 'damga görünür').toBeGreaterThan(100);
            expect(cizgiSaglam(g, ilk), 'damga çizginin altında').toBe(true);
            await dugme(page, 'Geri al').click();
            expect(await duz(page)).toEqual(ilk);

            await dugme(page, 'Kova').click();
            const ic = await page.evaluate(() => { const { T } = Tuval.durum(), n = T.b.n, g = T.duz(); for (let y = n >> 1; y < n - 4; y++) for (let x = 6; x < n - 6; x++) if (![-1, 0, 1].some((a) => [-1, 0, 1].some((b) => g[(y + b) * n + x + a]))) return [x, y]; return null; });
            await dokun(page, ...ic);
            expect(say(await duz(page), KIRMIZI), 'kova').toBeGreaterThan(8);
            await dugme(page, 'Kalem').click();
            await page.locator('.tv-renk [data-renk="#2b7de0"]').click();
            await cek(page, [2, 17], [29, 17]);
            g = await duz(page);
            expect(say(g, MAVI), 'kovadan sonra kalem görünür').toBeGreaterThan(12);
            expect(cizgiSaglam(g, ilk), 'kovadan sonra kalem çizgiyi boyamaz').toBe(true);

            await dugme(page, 'Silgi').click();
            await dugme(page, 'Hepsini sil').click();
            expect(await duz(page), 'resim ilk hâline döner').toEqual(ilk);
            await dugme(page, 'Geri al').click();
            expect(await duz(page), '"Hepsini sil" geri alınır').toEqual(g);

            await expect.poll(async () => ((await kayitli(page)).liste || []).length).toBe(1);
            await yenile(page);
            expect(await duz(page), 'yenileyince duruyor').toEqual(g);
        });
    }

    test('albümdeki eski biçimli boyama kaydı açılır, içine çizilir, ilk hâline döner', async ({ page }) => {
        await ac(page);
        await page.evaluate((c) => {                        // eski sürüm: beyaz iç alan da üst katta, kova oraya boyamış, kalem altta kalmış
            const b = TuvalMotor.yeni(32), n = 32, u = b.kareler[0][2];
            for (let y = 6; y < 26; y++) for (let x = 6; x < 26; x++) u[y * n + x] = x === 6 || y === 6 || x === 25 || y === 25 || x === 15 ? c : x < 15 ? 0x1e8332c : 0x1ffffff;
            for (let x = 0; x < n; x++) b.kareler[0][0][20 * n + x] = 0x12b7de0;
            const o = Object.assign(TuvalMotor.paketle(b), { id: 'eski', t: Date.now(), c: 1 });
            localStorage.setItem('tuval_cizimler', JSON.stringify({ v: 1, aktif: 'eski', liste: [o] }));
        }, CIZGI);
        await yenile(page);
        const g = await duz(page), al = (x, y) => g[y * 32 + x];
        expect([al(10, 10), al(20, 10), al(20, 20), al(2, 20), al(15, 10)], 'çocuk aynı resmi görür').toEqual([KIRMIZI, 0, 0, MAVI, CIZGI]);
        await dugme(page, 'Kalem').click();
        await cek(page, [8, 12], [22, 12]);
        expect([await kare(page, 20, 12), await kare(page, 15, 12)]).toEqual([KIRMIZI, CIZGI]);
        await dugme(page, 'Silgi').click();
        await dugme(page, 'Hepsini sil').click();
        expect(new Set(await duz(page))).toEqual(new Set([0, CIZGI]));
    });

    test('Usta: çizgiler kilitli bir kattır; Katlar\'da "Çizgiler" yazar, boya katı onun üstüne çıkmaz', async ({ page }) => {
        await ac(page);
        await boyamaAc(page, 'Kedi');
        const ilk = await duz(page);
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Katlar').click();
        await expect(page.locator('.tv-kat').first()).toContainText('Çizgiler');
        await expect(page.locator('button.tv-kat-sec')).toHaveCount(2);
        await page.locator('button.tv-kat-sec').first().click();
        await expect(dugme(page, 'Katı üste al')).toBeDisabled();
        await dugme(page, 'Kalem').click();
        await cek(page, [2, 17], [29, 17]);
        expect(cizgiSaglam(await duz(page), ilk)).toBe(true);
        await dugme(page, 'Boş kare ekle').click();
        expect(await duz(page), 'boş kare de çizgilerle gelir').toEqual(ilk);
    });
});

test.describe('Resim kaybolmaz', () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    test('Usta: taşı → çoğalt → sil hata vermez; elde kalan kopya atılır', async ({ page }) => {
        await ac(page);
        await cek(page, [4, 4], [9, 4]);
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Taşı').click();
        await dokun(page, 5, 4);
        await dugme(page, 'Çoğalt').click();
        await dugme(page, 'Bu parçayı sil').click();
        await expect(page.locator('.tv-kutu')).toBeHidden();
        expect(await page.evaluate(() => Tuval.durum().T.acikMi())).toBe(false);
        expect(await dolu(page), 'kâğıttaki asıl parça durur').toBe(6);
        await dugme(page, 'Taşı').click();
        await dokun(page, 5, 4);
        await dugme(page, 'Bu parçayı sil').click();
        expect(await dolu(page)).toBe(0);
        await dugme(page, 'Geri al').click();
        expect(await dolu(page)).toBe(6);
    });

    test('saklanamayan resim sorulmadan atılmaz: vazgeç, indir ve devam et, indirmeden devam et', async ({ page }) => {
        await depoDolu(page);
        await ac(page);
        await cek(page, [4, 4], [24, 4]);
        await expect(dugme(page, 'Kaydet, indir'), 'indir düğmesi uyarır').toHaveClass(/uyarili/);
        const yeniKagit = async () => { await dugme(page, 'Resimlerim').click(); await pencere(page).getByRole('button', { name: 'Boş kâğıt' }).click(); await pencere(page).getByRole('button', { name: /Çok iri/ }).click(); };
        await yeniKagit();
        await expect(pencere(page).getByRole('heading')).toHaveText('Bu resim saklanamadı');
        await pencere(page).getByRole('button', { name: 'Resmime dön' }).click();
        await expect(pencere(page)).toHaveCount(0);
        expect(await dolu(page), 'vazgeçince resim durur').toBe(21);
        await yeniKagit();
        const [d] = await Promise.all([page.waitForEvent('download'), pencere(page).getByRole('button', { name: 'İndir, sonra aç' }).click()]);
        expect(d.suggestedFilename()).toMatch(/\.png$/);
        await expect(pencere(page)).toHaveCount(0);
        expect(await page.evaluate(() => [Tuval.durum().T.b.n, Tuval.durum().T.bos()])).toEqual([16, true]);
        await expect(dugme(page, 'Kaydet, indir'), 'yeni kâğıtta uyarı yok').not.toHaveClass(/uyarili/);
        await dokun(page, 3, 3);
        await boyamaAcSor(page);
        await pencere(page).getByRole('button', { name: 'İndirmeden aç' }).click();
        expect(await page.evaluate(() => Tuval.durum().T.b.cizgi)).toBe(true);
        await dugme(page, 'Kalem').click();
        await cek(page, [2, 2], [8, 2]);
        await expect(dugme(page, 'Kaydet, indir')).toHaveClass(/uyarili/);
        await page.evaluate(() => { window.__depoAcik = true; });
        await dokun(page, 1, 30);
        await expect(dugme(page, 'Kaydet, indir'), 'yer açılınca uyarı kalkar').not.toHaveClass(/uyarili/);
        expect((await kayitli(page)).liste).toHaveLength(1);
    });
    async function boyamaAcSor(page) {
        await dugme(page, 'Resimlerim').click();
        await pencere(page).getByRole('button', { name: 'Boyama' }).click();
        await page.locator('.tv-boyama').first().click();
        await expect(pencere(page).getByRole('heading')).toHaveText('Bu resim saklanamadı');
    }

    test('albüm doluyken çizilen 25. resim: albümden başka resme dokununca sorulur; yer açılınca kendiliğinden saklanır', async ({ page }) => {
        await ac(page);
        await albumDoldur(page, 24);
        await yenile(page);
        await page.evaluate(() => { TuvalMotor.album(localStorage).sec(null); });
        await yenile(page);
        await cek(page, [4, 4], [24, 4]);
        await expect(dugme(page, 'Kaydet, indir')).toHaveClass(/uyarili/);
        await dugme(page, 'Resimlerim').click();
        await expect(pencere(page)).toContainText('Şimdiki resmin albümde değil');
        await page.locator('.tv-album-ac').first().click();
        await expect(pencere(page).getByRole('heading')).toHaveText('Bu resim saklanamadı');
        await pencere(page).getByRole('button', { name: 'Resmime dön' }).click();
        expect(await dolu(page)).toBe(21);
        await dugme(page, 'Resimlerim').click();
        await page.locator('.tv-album-kart').nth(3).getByRole('button', { name: 'Sil' }).click();
        await expect(page.locator('.tv-album-kart.acik'), 'yer açılınca şimdiki resim albüme girer').toHaveCount(1);
        await expect(pencere(page)).not.toContainText('Şimdiki resmin albümde değil');
        expect((await kayitli(page)).liste).toHaveLength(24);
    });

    test('depo kapalıyken "eski resmi sil" denmez; çizilir, indirilir', async ({ page }) => {
        await depoDolu(page, true);
        await ac(page);
        await page.evaluate(() => { window.__m = []; const g = window.HubToast.show; window.HubToast.show = (m) => { window.__m.push(m); g.call(window.HubToast, m); }; });
        await cek(page, [4, 4], [24, 4]);
        await expect.poll(() => page.evaluate(() => window.__m.join())).toContain('resimleri saklamıyor');
        expect(await page.evaluate(() => window.__m.join())).not.toMatch(/eski|sil/i);
        await dugme(page, 'Kaydet, indir').click();
        await Promise.all([page.waitForEvent('download'), pencere(page).getByRole('button', { name: 'Resmi indir' }).click()]);
    });

    test('damga kutudayken yenilenince damga da resimde durur; sekme gizlenip dönünce kutu elde kalır', async ({ page }) => {
        await ac(page);
        await cek(page, [1, 1], [9, 1]);
        await page.locator('.tv-damga').first().click();
        await gizle(page);
        await expect(page.locator('.tv-kutu'), 'kutu elde').toBeVisible();
        expect(await dolu(page), 'kâğıda yapışmadı').toBe(9);
        await dugme(page, 'Vazgeç').click();
        await expect.poll(() => page.evaluate(() => { const b = TuvalMotor.coz(JSON.parse(localStorage.getItem('tuval_cizimler')).liste[0]); return TuvalMotor.ac(b).duz().filter(Boolean).length; }), 'vazgeçilen damga albümde kalmaz').toBe(9);
        await page.locator('.tv-damga').first().click();
        await yenile(page);
        expect(await dolu(page), 'çizgi ve damga').toBeGreaterThan(80);
        expect((await kayitli(page)).liste).toHaveLength(1);
    });

    test('albüm: Sil\'e çift dokununca yandaki resim açılmaz; art arda silinenlerin hepsi geri gelir', async ({ page }) => {
        await ac(page);
        await albumDoldur(page, 5);
        await dugme(page, 'Resimlerim').click();
        const K = page.locator('.tv-album-kart');
        await expect(K).toHaveCount(5);
        const ilk = page.viewportSize();
        for (const [w, h] of [[1366, 768], [820, 1180], [667, 375], [390, 844], [320, 568]]) {
            await page.setViewportSize({ width: w, height: h });
            expect(await page.evaluate(() => [...document.querySelectorAll('.tv-album-kart')].flatMap((k) => {
                const r = k.getBoundingClientRect();
                return [...k.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((b) => b.right > r.right - 4 || b.left < r.left + 4 || b.width < 43).map((b) => `${Math.round(b.left)}-${Math.round(b.right)} / ${Math.round(r.left)}-${Math.round(r.right)}`);
            })), `${w}×${h}: albüm düğmeleri kartın içinde ve parmak boyunda`).toEqual([]);
        }
        await page.setViewportSize(ilk);
        const r = await K.nth(1).getByRole('button', { name: 'Sil' }).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        await page.evaluate(([p, q]) => { for (let i = 0; i < 3; i++) document.elementFromPoint(p, q).click(); }, [x, y]);   // gerçek tıklama WebKit'te yavaş: çift dokunuş hızında olmaz
        await expect(K, 'üç hızlı dokunuş tek resmi siler').toHaveCount(4);
        await expect(pencere(page)).toBeVisible();
        await page.waitForTimeout(600);
        await K.nth(0).getByRole('button', { name: 'Sil' }).click();
        await page.waitForTimeout(600);
        await K.nth(0).getByRole('button', { name: 'Sil' }).click();
        await expect(K).toHaveCount(2);
        await page.waitForTimeout(600);
        for (const n of [3, 4, 5]) { await pencere(page).getByRole('button', { name: 'Geri getir' }).click(); await expect(K).toHaveCount(n); }
        await expect(pencere(page).getByRole('button', { name: 'Geri getir' })).toHaveCount(0);
        await K.nth(2).getByRole('button', { name: 'İndir' }).click();
        await expect(pencere(page).getByRole('heading')).toHaveText('Resmin hazır!');
        await Promise.all([page.waitForEvent('download'), pencere(page).getByRole('button', { name: 'Resmi indir' }).click()]);
        expect(await dolu(page), 'albümden indirmek kâğıttaki resmi değiştirmez').toBe(0);
    });

    test('boş resim albüme girmez: damga eldeyken sekme gizlenip vazgeçilince de, "Hepsini sil"den sonra da kart kalmaz', async ({ page }) => {
        const adet = () => page.evaluate(() => JSON.parse(localStorage.getItem('tuval_cizimler') || '{"liste":[]}').liste.length);
        await ac(page);
        await page.locator('.tv-damga').first().click();
        await gizle(page);
        expect(await adet(), 'eldeki damga yedeklenir').toBe(1);
        await dugme(page, 'Vazgeç').click();
        await dugme(page, 'Resimlerim').click();
        await expect(pencere(page).getByRole('button', { name: 'Boş kâğıt' })).toBeVisible();
        await expect(page.locator('.tv-album-kart'), 'boş kart yok').toHaveCount(0);
        await pencere(page).getByRole('button', { name: 'Kapat' }).click();
        await dugme(page, 'Kalem').click();
        await cek(page, [2, 2], [8, 2]);
        await expect.poll(adet).toBe(1);
        await dugme(page, 'Silgi').click(); await dugme(page, 'Hepsini sil').click();
        await expect.poll(adet, 'temizlenen kâğıdın kartı kalkar').toBe(0);
        await dugme(page, 'Geri al').click();
        await expect.poll(adet, 'geri alınınca resim albüme döner').toBe(1);
        expect(await dolu(page)).toBe(7);
    });

    for (const [w, h] of [[1366, 768], [390, 844], [844, 390]]) {
        test(`${w}×${h}: pencere açıkken bildirim pencerenin üstünde görünür`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            await albumDoldur(page, 24);
            await dugme(page, 'Resimlerim').click();
            await page.locator('.tv-album-kart').nth(0).getByRole('button', { name: 'Sil' }).click();
            await page.waitForTimeout(600);
            await page.locator('.tv-album-kart').nth(1).getByRole('button', { name: 'Çoğalt' }).click();
            await expect(page.locator('.tv-album-kart')).toHaveCount(24);
            await pencere(page).getByRole('button', { name: 'Geri getir' }).click();
            await ustte(page, 'Albümün dolu. Önce başka bir resim sil.');
            // Ham fare: locator.click kayan listeyi yeniden dener, boşa giden dokunuşu gizler
            const I = page.locator('.tv-album-kart').nth(6).getByRole('button', { name: 'İndir' });
            await I.scrollIntoViewIfNeeded();
            const r = await I.boundingBox();
            await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
            await expect(pencere(page).getByRole('heading'), 'basınca albüm kaymaz, dokunuş boşa gitmez').toHaveText('Resmin hazır!');
            await Promise.all([page.waitForEvent('download'), pencere(page).getByRole('button', { name: 'Resmi indir' }).click()]);
            await ustte(page, 'Resmin indirildi.');
            await expect(page.locator('.tv-bildirim span'), 'kendiliğinden gider').toHaveCount(0);
        });
    }

    test('Usta\'da alt kat seçiliyken Kolay\'a dönünce kalem ve silgi görünür çalışır', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Katlar').click();
        await page.locator('.tv-kat-sec').first().click();
        await dugme(page, 'Kutu').click(); await dugme(page, 'İçi dolu').click();
        await cek(page, [4, 4], [20, 20]);
        await page.locator('.tv-kat-sec').last().click();
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Kalem').click();
        await page.locator('.tv-renk [data-renk="#2b7de0"]').click();
        await cek(page, [2, 10], [24, 10]);
        expect(await kare(page, 12, 10), 'kalem üstte').toBe(MAVI);
        await dugme(page, 'Silgi').click();
        await cek(page, [2, 10], [24, 10]);
        expect(await kare(page, 12, 10), 'silgi görüneni siler').toBe(0);
    });

    test('Resimlerim: "yeniden girince silinir" şeridi yalnız misafire', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Resimlerim').click();
        await expect(pencere(page), 'boş albümde şerit yok').not.toContainText('silinir');
        await pencere(page).getByRole('button', { name: 'Kapat' }).click();
        await cek(page, [4, 4], [24, 4]);
        await dugme(page, 'Resimlerim').click();
        await expect(page.locator('.tv-misafir')).toHaveText('Yeniden girince resimlerin silinir. Beğendiğini indir!');
        await pencere(page).getByRole('button', { name: 'Kapat' }).click();
        await page.evaluate(() => { Auth.isGuest = () => false; });
        await dugme(page, 'Resimlerim').click();
        await expect(page.locator('.tv-album-kart')).toHaveCount(1);
        await expect(page.locator('.tv-misafir')).toHaveCount(0);
    });
});

test.describe('Dokunma', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('sistem dokunmayı keserse çizgi durur; yeni başlamış dokunuş iz bırakmaz', async ({ page }) => {
        await ac(page);
        await parmak(page, [['down', 11, 0.2, 0.2, 200], ['move', 11, 0.5, 0.2, 200], ['cancel', 11, 0.5, 0.2]]);
        const n = await dolu(page);
        expect(n, 'kesilen çizgi silinmez').toBeGreaterThan(8);
        await parmak(page, [['down', 11, 0.2, 0.6], ['cancel', 11, 0.2, 0.6]]);
        expect(await dolu(page)).toBe(n);
    });

    test('emojinin üstünde iki parmak açılınca emoji büyür, kapanınca küçülür; kâğıt yerinde kalır', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Damga').tap();
        await page.locator('.tv-damga').first().tap();
        const boy = () => page.evaluate(() => { const p = Tuval.durum().K.kutuParca(); return Math.max(p.en, p.boy); }), a = await boy();
        await parmak(page, [['down', 11, 0.45, 0.45], ['down', 12, 0.55, 0.55], ['move', 11, 0.41, 0.41], ['move', 12, 0.59, 0.59], ['up', 12, 0.59, 0.59], ['up', 11, 0.41, 0.41]]);
        const b = await boy();
        expect(b, 'büyür').toBeGreaterThan(a + 4);
        await parmak(page, [['down', 11, 0.38, 0.5, 450], ['down', 12, 0.62, 0.5], ['move', 11, 0.45, 0.5], ['move', 12, 0.55, 0.5], ['up', 12, 0.55, 0.5], ['up', 11, 0.45, 0.5]]);
        expect(await boy(), 'küçülür').toBeLessThan(b - 6);
        await expect(page.locator('.tv-kutu')).toBeVisible();
        expect(await dolu(page), 'yapıştırmaz').toBe(0);
        await expect(page.locator('.tv-sigdir')).toBeHidden();
    });

    test('damga kutudayken iki parmak yalnız yakınlaştırır; tek dokunuş yapıştırır', async ({ page }) => {
        await ac(page);
        await dugme(page, 'Damga').tap();
        await page.locator('.tv-damga').first().tap();
        for (const ms of [0, 450]) {                       // ikinci parmak hemen ya da geç gelsin
            await parmak(page, [['down', 11, 0.04, 0.04, ms], ['down', 12, 0.96, 0.96], ['move', 11, 0.02, 0.02], ['move', 12, 0.99, 0.99], ['up', 12, 0.99, 0.99], ['up', 11, 0.02, 0.02]]);
            await expect(page.locator('.tv-kutu')).toBeVisible();
            expect(await dolu(page), 'yakınlaştırmak yapıştırmaz').toBe(0);
        }
        await dugme(page, 'Bütün kâğıdı göster').tap();
        await parmak(page, [['down', 11, 0.03, 0.03], ['up', 11, 0.03, 0.03]]);
        await expect(page.locator('.tv-kutu')).toBeHidden();
        expect(await dolu(page)).toBeGreaterThan(40);
    });

    for (const [w, h] of [[390, 844], [320, 568], [768, 1024], [844, 390], [568, 320]]) {
        test(`${w}×${h}: Yazı'dan sonra Yapıştır açıkta; el işareti kalmaz; Kâğıt düğmesi paneli kapatır`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            await expect(page.locator('.tv-ipucu-el')).toBeVisible();
            await dugme(page, 'Usta görünümü').click();
            await dugme(page, 'Bütün araçlar').click();
            await page.locator('.tv-tepsi').getByRole('button', { name: 'Yazı', exact: true }).click();
            await page.locator('.tv-girdi').fill('Kuş');
            await pencere(page).getByRole('button', { name: 'Kâğıda koy' }).click();
            await expect(page.locator('.tv-tepsi')).toBeHidden();
            await expect(page.locator('.tv-ipucu-el')).toHaveCount(0);
            await dugme(page, 'Yapıştır').click({ timeout: 3000 });
            expect(await dolu(page)).toBeGreaterThan(20);
            await dugme(page, 'Bütün araçlar').click();
            await page.locator('.tv-tepsi').getByRole('button', { name: 'Kâğıt boyu' }).click();
            await pencere(page).getByRole('button', { name: /^48 kare/ }).click();
            await expect(page.locator('.tv-tepsi')).toBeHidden();
        });
    }
});

test.describe('Dar ekranda sığar', () => {
    test('568×320: bütün düğmeler ekranda; 320×568: Canlandır ve "Resmin hazır" yana kaymaz', async ({ page }) => {
        for (const [w, h] of [[568, 320], [320, 568], [667, 375]]) {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            const disari = () => page.evaluate(() => [...document.querySelectorAll('.tv button')].map((b) => [b.getAttribute('aria-label'), b.getBoundingClientRect(), b]).filter(([, r, b]) => r.width && !b.closest('.tv-damgalar, .tv-gruplar, .tv-kare-serit, .tv-tepsi-ic') && (r.right > innerWidth + 0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5)).map(([ad, r]) => `${ad} ${Math.round(r.left)}-${Math.round(r.right)}`));
            const kayar = (s) => page.locator(s).evaluate((e) => e.scrollWidth - e.clientWidth);
            await page.waitForTimeout(250);
            expect.soft(await disari(), `${w}×${h} kolay`).toEqual([]);
            const usta = dugme(page, 'Usta görünümü');
            if (await usta.getAttribute('aria-pressed') !== 'true') await usta.click();
            await page.waitForTimeout(250);
            expect.soft(await disari(), `${w}×${h} usta`).toEqual([]);
            await cek(page, [4, 4], [20, 4]);
            await dugme(page, 'Bütün araçlar').click();
            await page.locator('.tv-tepsi').getByRole('button', { name: 'Canlandır' }).click();
            expect.soft(await kayar('.tv-tepsi-ic'), `${w}×${h} Canlandır`).toBeLessThanOrEqual(0);
            await page.locator('.tv-tepsi').getByRole('button', { name: 'Kapat' }).click();
            await dugme(page, 'Kaydet, indir').click();
            expect.soft(await kayar('.tv-hazir'), `${w}×${h} Resmin hazır`).toBeLessThanOrEqual(0);
            expect.soft(await pencere(page).locator('.tv-kart > :last-child').evaluate((e) => e.scrollWidth - e.clientWidth), `${w}×${h} pencere`).toBeLessThanOrEqual(0);
        }
    });

    for (const [w, h] of [[1024, 768], [1024, 600], [1180, 820], [1280, 720]]) {
        test(`${w}×${h} Usta: hiçbir aracın ayar şeridi üst düğmeleri, Zıp'ı ya da kâğıdı örtmez`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            await dugme(page, 'Usta görünümü').click();
            for (const a of ['Kalem', 'Silgi', 'Kova', 'Çizgi', 'Kutu', 'Daire', 'Taşı', 'Işık', 'Dama', 'Sprey', 'Geçiş', 'Kenar', 'El']) {
                await page.locator('.tv-arac').getByRole('button', { name: a, exact: true }).click();
                const r = await page.evaluate(() => {
                    const L = [...document.querySelectorAll('.tv-secenek > *')], ust = [...document.querySelectorAll('.tv-ust button, .tv-zip-c, .tv-balon, .tv-kagit, .tv-alet button, .tv-arac, .tv-kareler, .tv-yan')].filter((e) => e.getBoundingClientRect().width), kes = [];
                    for (const e of L) { const p = e.getBoundingClientRect(); for (const u of ust) { const q = u.getBoundingClientRect(); if (!u.contains(e) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) kes.push((e.getAttribute('aria-label') || e.textContent) + ' ↔ ' + (u.getAttribute('aria-label') || u.className)); } }
                    return { kes, adet: L.length };
                });
                expect.soft(r.kes, a).toEqual([]);
            }
        });
    }
});

base.describe('Gönderirken ad uyarısı (sahte veritabanı)', () => {
    base.use({ viewport: { width: 1366, height: 768 } });
    base('Yazı kullanılmış resimde önce resimli soru gelir; "Adım var" gönderilmez, "Adım yok" sonra göndertir', async ({ context, page }) => {
        await seedGuest(context, ['tuval']);
        const S = await sahteKur(context, { vt: new KuralliVeritabani() }), giden = () => S.istekler.filter((i) => i.yontem === 'POST').length;
        await ac(page);
        await cek(page, [4, 28], [28, 28], [28, 20], [4, 20]);
        const gonder = async () => { await dugme(page, 'Kaydet, indir').click(); await page.locator('.tv-pencere .tv-gonder').click(); };
        await gonder();
        await expect(page.locator('.tg-baslik'), 'yazısız resimde doğrudan gönderme sorusu').toHaveText('Resmini Bilnet\'e göndereyim mi?');
        await page.locator('.tg-dugme', { hasText: 'Bende kalsın' }).click();
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Yazı').click();
        await page.locator('.tv-girdi').fill('Kuş');
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kâğıda koy' }).click();
        await dugme(page, 'Yapıştır').click();
        await page.waitForTimeout(700);
        await yenile(page);                                // işaret kayıtta da durur
        await gonder();
        await expect(page.locator('.tg-baslik')).toHaveText('Resminde adın yazıyor mu?');
        expect(await page.locator('.tg-kartlar .tg-ornek').count(), 'adlı ve adsız resim yan yana').toBe(2);
        expect(giden()).toBe(0);
        await page.locator('.tg-dugme', { hasText: 'Adım var' }).click();
        await expect(page.locator('.tg-pencere')).toHaveCount(0);
        expect(giden(), 'adı olan resim gitmez').toBe(0);
        await gonder();
        await page.locator('.tg-dugme', { hasText: 'Adım yok' }).click();
        await page.locator('.tg-dugme', { hasText: 'Gönder' }).click();
        await expect.poll(giden).toBe(1);
        expect(Object.keys(JSON.parse(S.istekler.find((i) => i.yontem === 'POST').govde)).sort(), 'işaret gitmez').toEqual(['boy', 'en', 'hiz', 'k', 'p', 't', 'v']);
    });

    base('Albümden gönderirken "Adım var, sileyim": o resim kâğıda açılır, silgi seçili gelir ve siler; kâğıttaki resim yeniden açılmaz', async ({ context, page }) => {
        await seedGuest(context, ['tuval']);
        const S = await sahteKur(context, { vt: new KuralliVeritabani() });
        const durum = () => page.evaluate(() => { const { T, D, cizimId } = Tuval.durum(); return { arac: D.arac, id: cizimId, dolu: T.duz().filter(Boolean).length, geri: T.geriVar() }; });
        await ac(page);
        await dugme(page, 'Usta görünümü').click();
        await dugme(page, 'Katlar').click();
        await page.locator('.tv-kat-sec').first().click();         // yazı üst katta: silgi onu orada bulmalı
        await dugme(page, 'Yazı').click();
        await page.locator('.tv-girdi').fill('Kuş');
        await page.locator('.tv-pencere').getByRole('button', { name: 'Kâğıda koy' }).click();
        await dugme(page, 'Yapıştır').click();
        await dugme(page, 'Resimlerim').click();
        const yazili = await durum();
        await page.locator('.tv-pencere').getByRole('button', { name: 'Boş kâğıt' }).click();
        await page.locator('.tv-pencere .tv-boy').nth(1).click();
        await dugme(page, 'Kalem').click();
        await cek(page, [2, 2], [20, 2]);
        const gonder = async (sira) => {
            await dugme(page, 'Resimlerim').click();
            await page.locator('.tv-album-kart').nth(sira).locator('.tv-gonder').click();
            await expect(page.locator('.tg-baslik')).toHaveText('Resminde adın yazıyor mu?');
            await page.locator('.tg-dugme', { hasText: 'Adım var' }).click();
            await expect(page.locator('.tg-pencere')).toHaveCount(0);
        };
        await gonder(1);
        await expect.poll(durum, 'yazılı resim kâğıtta, silgi elde').toMatchObject({ arac: 'silgi', id: yazili.id, dolu: yazili.dolu });
        await expect(dugme(page, 'Silgi')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByText('Adını silgiyle sil.', { exact: true })).toBeVisible();
        const [x, y] = await page.evaluate(() => { const { T } = Tuval.durum(), i = T.duz().findIndex(Boolean); return [i % T.b.n, Math.floor(i / T.b.n)]; });
        await dokun(page, x, y);
        const silinmis = await durum();
        expect(silinmis.dolu, 'silgi yazıyı siler').toBeLessThan(yazili.dolu);
        await dugme(page, 'Kalem').click();
        await gonder(0);
        await expect.poll(durum, 'zaten kâğıttaki resim: adımlar durur').toEqual({ ...silinmis, arac: 'silgi', geri: true });
        expect(S.istekler.filter((i) => i.yontem === 'POST'), 'hiçbir şey gitmez').toHaveLength(0);
    });
});

test.describe('Duran parmak (avuç, tableti tutan el)', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });
    const yakin = (page) => dugme(page, 'Bütün kâğıdı göster').isVisible();

    test('avuç kâğıtta dururken öteki parmak çizer; süren çizgiye değen avuç çizgiyi kesmez', async ({ page }) => {
        await ac(page);
        await parmak(page, [['down', 11, 0.95, 0.95, 450], ['down', 12, 0.1, 0.2], ['move', 12, 0.5, 0.2, 30], ['move', 12, 0.9, 0.2], ['up', 12, 0.9, 0.2]]);
        expect(await dolu(page), 'öteki parmağın çizgisi').toBeGreaterThan(22);
        expect(await yakin(page)).toBe(false);
        const n = await dolu(page);
        await parmak(page, [['down', 12, 0.1, 0.4], ['move', 12, 0.5, 0.4], ['up', 12, 0.5, 0.4], ['up', 11, 0.95, 0.95]]);
        expect(await dolu(page), 'avuç kalkmadan ikinci çizgi').toBeGreaterThan(n + 10);

        const m = await dolu(page);
        await parmak(page, [['down', 11, 0.1, 0.6, 200], ['move', 11, 0.5, 0.6, 200], ['down', 12, 0.95, 0.95], ['move', 11, 0.9, 0.6], ['up', 12, 0.95, 0.95], ['up', 11, 0.9, 0.6]]);
        expect(await dolu(page), 'çizgi sonuna kadar gider').toBeGreaterThan(m + 22);
        expect(await yakin(page)).toBe(false);

        const k = await dolu(page);                        // ikinci parmak geç gelse de ikisi birden kayıyorsa kıstırmadır
        await parmak(page, [['down', 11, 0.4, 0.8, 450], ['down', 12, 0.6, 0.8], ['move', 12, 0.7, 0.8], ['move', 11, 0.25, 0.8], ['move', 12, 0.85, 0.8], ['up', 11, 0.25, 0.8], ['up', 12, 0.85, 0.8]]);
        expect(await yakin(page), 'yakınlaşır').toBe(true);
        expect(await dolu(page), 'çizgi kalmaz').toBeLessThanOrEqual(k + 1);
    });

    test('parmak dururken düğmeler öteki parmakla çalışır; çizerken düğmeye değen avuç iş yapmaz', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'gerçek çok parmaklı dokunma yalnız CDP ile');
        await ac(page);
        const cdp = await page.context().newCDPSession(page), arac = () => page.evaluate(() => Tuval.durum().D.arac);
        const p = (tur, ...N) => cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: N.map(([x, y, id]) => ({ x, y, id })) });
        const yer = async (d) => { const r = await d.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
        const r = await page.locator('.tv-kagit').boundingBox();
        for (const [ad, x, y] of [['kâğıtta', r.x + r.width - 14, r.y + r.height - 14], ['masada', 3, 777]]) {
            for (const [d, a] of [['Silgi', 'silgi'], ['Kalem', 'kalem']]) {
                const q = await yer(dugme(page, d));
                await p('touchStart', [x, y, 1]); await page.waitForTimeout(400);
                await p('touchStart', [x, y, 1], [...q, 2]); await p('touchEnd', [...q, 2]);
                await expect.poll(arac, `parmak ${ad} dururken ${d}`).toBe(a);
                await p('touchEnd');
            }
        }
        const A = await nokta(page, 3, 5), B = await nokta(page, 15, 5), C = await nokta(page, 28, 5), s = await yer(dugme(page, 'Silgi')), n = await dolu(page);
        await p('touchStart', [...A, 1]); await p('touchMove', [...B, 1]); await page.waitForTimeout(350);
        await p('touchStart', [...B, 1], [...s, 2]); await p('touchEnd', [...s, 2]);
        await p('touchMove', [...C, 1]); await p('touchEnd', [...C, 1]);
        expect(await arac(), 'çizen parmak varken düğme değişmez').toBe('kalem');
        expect(await dolu(page) - n, 'çizgi tam').toBeGreaterThan(24);

        const e = page.locator('#game-home'), q = await yer(e);
        await p('touchStart', [3, 777, 1]); await page.waitForTimeout(400);
        await p('touchStart', [3, 777, 1], [...q, 2]); await p('touchEnd', [...q, 2]);
        await expect(page.locator('.tv'), 'Ana sayfa').toHaveCount(0);
        await p('touchEnd');
    });
});

test.describe('Hızlı ikinci dokunuş, klavye, sağ tık, inmeyen resim', () => {
    test.use({ viewport: { width: 1366, height: 625 } });
    /** Aynı yere 120 ms arayla iki basış */
    async function ikiKez(page, d) {
        const r = await d.boundingBox(), y = [r.x + r.width / 2, r.y + r.height / 2];
        await page.mouse.click(...y); await page.waitForTimeout(120); await page.mouse.click(...y); await page.waitForTimeout(450);
    }
    const baslik = (page) => page.locator('.tv-pencere h2');

    test('ikinci dokunuş açılan pencereyi kapatmaz, başka resmi açmaz, iki kopya ya da iki dosya yapmaz', async ({ page }) => {
        const inen = [];
        page.on('download', (d) => inen.push(d.suggestedFilename()));
        await ac(page);
        await cek(page, [4, 4], [20, 4]);
        await ikiKez(page, dugme(page, 'Resimlerim'));
        await expect(baslik(page)).toHaveText('Resimlerim');
        await ikiKez(page, pencere(page).getByRole('button', { name: 'Çoğalt' }).first());
        expect((await kayitli(page)).liste.length, 'tek kopya').toBe(2);
        const no = await page.evaluate(() => Tuval.durum().cizimId);
        await pencere(page).getByRole('button', { name: 'Sil', exact: true }).first().click();
        await page.waitForTimeout(500);
        await ikiKez(page, pencere(page).getByRole('button', { name: 'Geri getir' }));
        await expect(baslik(page), 'albüm açık kalır').toHaveText('Resimlerim');
        const simdi = await page.evaluate(() => Tuval.durum().cizimId);
        expect([no, null], 'altına kayan resim açılmaz').toContain(simdi);
        await ikiKez(page, pencere(page).getByRole('button', { name: 'Boş kâğıt' }));
        await expect(baslik(page)).toHaveText('Boş kâğıt');
        await page.locator('.tv-boy').nth(2).click();
        await expect(pencere(page)).toHaveCount(0);
        await cek(page, [4, 8], [20, 8]);
        await dugme(page, 'Kaydet, indir').click();
        await page.waitForTimeout(450);
        await ikiKez(page, pencere(page).getByRole('button', { name: 'Resmi indir' }));
        await expect.poll(() => inen.length).toBe(1);
        await page.waitForTimeout(300);
        expect(inen.length, 'tek dosya').toBe(1);
    });

    test('açılışta oklar ve Boşluk çizer; damga eldeyken üst çubuktaki düğmede Enter o düğmenindir', async ({ page }) => {
        await ac(page);
        for (const t of ['Space', 'Enter', 'ArrowRight', 'Space']) await page.keyboard.press(t);
        expect(await dolu(page), 'ilk basış imleci gösterir, sonrakiler boyar').toBe(2);
        await page.locator('.tv-damga').first().click();
        await expect(page.locator('.tv-kutu')).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(page.locator('.tv-kutu'), 'Enter yapıştırır').toBeHidden();
        await page.locator('.tv-damga').first().click();
        await page.locator('#game-home').focus();
        await page.keyboard.press('Enter');
        await expect(page.locator('.tv'), 'Ana sayfa').toHaveCount(0);
    });

    test('sağ tık (uzun basış) hiçbir yerde tarayıcı menüsü açmaz', async ({ page }) => {
        await ac(page);
        await page.evaluate(() => { window.__menu = []; window.addEventListener('contextmenu', (e) => window.__menu.push(e.defaultPrevented)); });
        const yerler = ['.tv-resim', '.tv-arac-d', '.tv-renk-kutu', '.tv-damga', '.tv-balon', '.tv-usta'];
        for (const y of yerler) await page.locator(y).locator('visible=true').first().click({ button: 'right' });
        await dugme(page, 'Resimlerim').click();
        await pencere(page).locator('.tv-album-izgara').click({ button: 'right' });
        expect(await page.evaluate(() => window.__menu)).toEqual(Array(yerler.length + 1).fill(true));
    });

    test('resimler inmezse aynı dosya 5 saniyede en çok iki kez istenir; ağ düzelince Damga ile gelir', async ({ page }) => {
        const istek = {};
        let acik = false;
        await page.route(/\/oyun\/tuval\/.*\.(webp|png)/, (r) => { const u = r.request().url().replace(/\?.*/, ''); (istek[u] = istek[u] || []).push(Date.now()); return acik ? r.continue() : r.abort(); });
        await ac(page);
        for (let i = 0; i < 4; i++) await page.locator('.tv-balon button').click();
        for (let i = 0; i < 3; i++) await dugme(page, 'Damga').click();
        await cek(page, [4, 4], [20, 4]);
        expect(await dolu(page)).toBeGreaterThan(15);
        await page.waitForTimeout(5200);
        for (const u in istek) for (const t of istek[u]) expect(istek[u].filter((q) => q >= t && q < t + 5000).length, u).toBeLessThanOrEqual(2);
        expect(Object.keys(istek).length, 'gerçekten istendi').toBeGreaterThan(1);
        acik = true;
        await dugme(page, 'Damga').click();
        await expect(page.locator('.tv-damga').first()).toBeVisible();
    });
});
