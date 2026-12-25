// Obur Delik: yıldız kazanıldığı anda kaydedilir ve geri düşmez, biber bedelsiz, iki parmak, yazıların sığması, menü ve ses.
// Kurallar ve zorluk (tarayıcısız): obur-delik-motor.mjs, obur-delik-bot.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global __ob, ObCore */
// 3B, CI'da yazılımla çizilir: küçük pencere, geniş süre, sırayla
test.describe.configure({ mode: 'default', timeout: 120000 });
test.use({ viewport: { width: 640, height: 400 } });

const KAYIT = 'obur_ilerleme';
/** 3B kare ekran kartsız makinede bir saniyeyi bulur: çizim çağrıları susar, oyunun ve sayfanın geri kalanı gerçektir. Resme bakan test `__ciz = true` der */
const cizimsiz = (page) => page.addInitScript(() => {
    for (const T of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (T) for (const ad of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const asil = T.prototype[ad];
        if (asil) T.prototype[ad] = function (...a) { if (window.__ciz) asil.apply(this, a); };
    }
});
async function ac(page, kayit) {
    await cizimsiz(page);
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify(kayit)]);
    await page.goto('/games/obur-delik/index.html');
    await expect(page.locator('.bolum-kart')).toHaveCount(6, { timeout: 60000 });
    return hatalar;
}
const durum = (page) => page.evaluate(() => { const d = __ob.durum(); return { ...d, ses: undefined }; });
const oku = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KAYIT);
/** Bölümü açar, geri sayımı beklemeden oyuna geçer */
const oyna = (page, no) => page.evaluate((n) => { __ob.oyna(n); __ob.hizlandir(0.05); }, no);
/** Oto pilotla `yildiz` yıldız yanana dek oynatır */
const yildizaKadar = (page, y) => page.evaluate((n) => { __ob.oto(true); for (let i = 0; i < 300 && __ob.durum().yildiz < n; i++) __ob.hizlandir(0.5); __ob.oto(false); return __ob.durum().yildiz; }, y);
const bitir = (page) => page.evaluate(() => { __ob.oto(false); for (let i = 0; i < 40 && __ob.durum().durum !== 'sonuc'; i++) { __ob.hizlandir(10); __ob.dongu(200); } return __ob.durum().durum; });

test('yıldız yandığı anda kaydedilir: turu bitirmeden çıkan çocuk kaybetmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('.bolum-kart').first().click();
    await page.evaluate(() => __ob.hizlandir(0.05));
    expect(await yildizaKadar(page, 1)).toBeGreaterThanOrEqual(1);
    await expect(page.locator('.esik.dolu')).toHaveCount(await page.evaluate(() => __ob.durum().yildiz));
    const y = (await durum(page)).yildiz;
    expect((await oku(page)).yildiz[0], 'tur sürerken kayıtta').toBe(y);

    await page.keyboard.press('p');
    await expect(page.locator('#duraklat')).toBeVisible();
    await expect(page.locator('#duraklat button')).toHaveText(['Devam et', 'Baştan başla', 'Bölümler']);
    await page.locator('#btn-menu1').click();
    await expect(page.locator('.bolum-kart').first().locator('.bk-yildiz b')).toHaveCount(y);
    await expect(page.locator('.bolum-kart').nth(1), 'sıradaki bölüm açıldı').toBeEnabled();
    await page.reload();
    await expect(page.locator('.bolum-kart').nth(1), 'kayıt kalıcı').toBeEnabled({ timeout: 60000 });
    expect(hatalar).toEqual([]);
});

test('hapşırıp küçülünce yıldız geri düşmez: ekran, kayıt ve sonuç aynı şeyi söyler', async ({ page }) => {
    const hatalar = await ac(page, { yildiz: [3, 3, 0, 0, 0, 0], enIyi: [0.8, 0.7, 0, 0, 0, 0] });
    await oyna(page, 2);
    await yildizaKadar(page, 1);
    const once = await page.locator('#yuzde').textContent();
    await page.evaluate(() => { const s = __ob.tur(), b = s.delikler[0]; b.puan = Math.floor(b.puan * 0.4); b.r = ObCore.delikR(b.puan); __ob.hizlandir(0.2); });
    await expect(page.locator('.esik.dolu')).toHaveCount(1);
    await expect(page.locator('#yuzde')).toHaveText(once);
    expect(parseInt(once.slice(1)), 'yüzde yıldızın eşiğinden küçük görünmez').toBeGreaterThanOrEqual(await page.evaluate(() => Math.round(__ob.tur().bolum.hedef[0] * 100)));
    expect(await bitir(page)).toBe('sonuc');
    await expect(page.locator('#sonuc'), 'yıldız var: sıradaki bölüm kendi başlar').toBeHidden();
    await expect(page.locator('#toast')).toContainText('1 yıldız. Sıradaki: 4. bölüm');
    expect((await oku(page)).yildiz).toEqual([3, 3, 1, 0, 0, 0]);
    expect(hatalar).toEqual([]);
});

test('acı biber: önünde rakip yoksa atılmaz ve düğme sönük; atılınca puan gitmez, yalnız bekletir', async ({ page }) => {
    const hatalar = await ac(page, { yildiz: [1, 0, 0, 0, 0, 0] });
    await oyna(page, 1);
    // rakip, oyuncunun baktığı yönün (yukarı) `y` kadar önünde ya da arkasında
    const yerlestir = (y) => page.evaluate((v) => {
        const [b, r] = __ob.tur().delikler; b.puan = 400; b.r = ObCore.delikR(400); b.yon = -Math.PI / 2; b.vx = b.vy = 0; r.x = b.x; r.y = b.y + v; r.vx = r.vy = 0; __ob.dongu(1);
    }, y);
    const biber = () => page.evaluate(() => [__ob.tur().biberler.length, __ob.tur().delikler[0].puan >= 400]);
    await yerlestir(220);
    await expect(page.locator('#btn-biber')).toHaveClass(/kilit/);
    await expect(page.locator('#btn-biber')).toHaveAttribute('aria-label', 'Acı biber: önünde rakip yok');
    await page.keyboard.press('e');
    expect(await page.evaluate(() => { __ob.dongu(2); return [...document.querySelectorAll('.pop.uzun')].map((e) => e.textContent); }), 'nedeni yazıyla söylenir').toContain('Önünde rakip yok');
    expect(await biber(), 'boşa atılmadı').toEqual([0, true]);
    await yerlestir(-220);
    await expect(page.locator('#btn-biber')).toHaveClass(/hazir/);
    await expect(page.locator('.etiket.hedefte')).toHaveCount(1);
    await page.keyboard.press('e');
    await page.evaluate(() => __ob.dongu(2));
    expect(await biber(), 'atıldı, puan duruyor').toEqual([1, true]);
    await expect(page.locator('#btn-biber')).not.toHaveClass(/hazir/);
    expect(hatalar).toEqual([]);
});

test('rakip önünde ve ekranda ama uzaksa biber bunu söyler; ekranda yoksa "Önünde rakip yok" der', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });      // dik telefon: ileri doğru, biberin gittiğinden uzağı görünür
    const hatalar = await ac(page, { yildiz: [1, 0, 0, 0, 0, 0] });
    await oyna(page, 1);
    const dene = (uzaklik) => page.evaluate((m) => {
        const s = __ob.tur(), [b, r] = s.delikler;
        b.puan = 0; b.r = ObCore.delikR(0); b.x = 2 * ObCore.BLOK; b.y = 4 * ObCore.BLOK; b.yon = -Math.PI / 2; b.vx = b.vy = r.vx = r.vy = 0; r.x = b.x; r.y = b.y - m;
        document.getElementById('efektler').textContent = '';
        __ob.hizlandir(1 / 60); __ob.dongu(1);       // önce kamera deliğin üstüne oturur, sonra düğme yenilenir
        const d = document.getElementById('btn-biber'), sinif = d.className, ad = d.getAttribute('aria-label');
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); __ob.dongu(2);
        return { menzilde: m < ObCore.biberMenzil(b), sonuk: sinif.includes('kilit'), ad, yazi: [...document.querySelectorAll('.pop.uzun')].map((e) => e.textContent).filter((x) => /rakip/i.test(x)), atilan: s.biberler.length };
    }, uzaklik);
    expect(await dene(430)).toEqual({ menzilde: false, sonuk: true, ad: 'Acı biber: rakip uzakta, yaklaş', yazi: ['Rakip uzakta, yaklaş!'], atilan: 0 });
    expect(await dene(1500)).toEqual({ menzilde: false, sonuk: true, ad: 'Acı biber: önünde rakip yok', yazi: ['Önünde rakip yok'], atilan: 0 });
    expect(await dene(220)).toEqual({ menzilde: true, sonuk: false, ad: 'Acı biber fırlat (E tuşu)', yazi: [], atilan: 1 });
    expect(hatalar).toEqual([]);
});

test('yıldız alamayan çocuk da sıradaki bölüme geçer; hiç oynamayana açılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await oyna(page, 0);
    expect(await bitir(page)).toBe('sonuc');
    await expect(page.locator('#sonuc')).toBeVisible();
    await expect(page.locator('#btn-sonraki'), 'kıpırdamadı').toBeHidden();
    await oyna(page, 0);
    await page.evaluate(() => { __ob.oto(true); __ob.hizlandir(8); __ob.oto(false); });
    expect((await durum(page)).yildiz).toBe(0);
    await bitir(page);
    await expect(page.locator('#sonuc-metin')).toContainText('İlk yıldız için %30 gerekli. Sıradaki bölüm de açıldı!');
    await expect(page.locator('#sonuc button:visible')).toHaveText(['Bir daha dene', 'Sıradaki bölüm', 'Bölümler']);
    expect((await oku(page)).yildiz[0]).toBe(0);
    await page.locator('#btn-sonraki').click();
    expect((await durum(page)).bolum).toBe(1);
    await expect(page.locator('#ipucu'), 'biber ilk çıktığı bölümde anlatılır').toContainText('hapşırır');
    expect(hatalar).toEqual([]);
});

test('Enter sıradaki bölümü başlatır, sağ tık menüsü açılmaz, kapatılan ses kapalı kalır', async ({ page }) => {
    const hatalar = await ac(page, { yildiz: [3, 2, 0, 0, 0, 0], enIyi: [0.8, 0.5, 0, 0, 0, 0] });
    await expect(page.locator('.bolum-kart.sira .bk-no')).toHaveText('Bölüm 3');
    const karsitlik = await page.locator('.bolum-kart').evaluateAll((L) => L.map((e) => {      // beyaz yazı kartın en açık renginde okunur
        const h = e.style.getPropertyValue('--k1'), v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
        return 1.05 / (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] + 0.05);
    }));
    expect(Math.min(...karsitlik)).toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press('Enter');
    expect(await durum(page)).toMatchObject({ durum: 'geri', bolum: 2 });
    await page.evaluate(() => { window.__sag = []; window.addEventListener('contextmenu', (e) => window.__sag.push(e.defaultPrevented)); });
    await page.mouse.click(320, 200, { button: 'right' });
    await expect.poll(() => page.evaluate(() => window.__sag)).toEqual([true]);
    await expect(page.locator('#btn-ses')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#btn-ses').click();
    await expect(page.locator('#btn-ses')).toHaveAttribute('aria-label', 'Sesi aç');
    await page.reload();
    await expect(page.locator('.bolum-kart')).toHaveCount(6, { timeout: 60000 });
    await expect(page.locator('#btn-ses'), 'yeniden girişte de kapalı').toHaveAttribute('aria-pressed', 'true');
    expect((await oku(page)).yildiz, 'ses kaydı yıldızlara dokunmaz').toEqual([3, 2, 0, 0, 0, 0]);
    // odak hiçbir düğmede değilken de Enter çalışır
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Enter');
    expect(await durum(page)).toMatchObject({ durum: 'geri', bolum: 2 });
    expect(hatalar).toEqual([]);
});

test('siteden açılınca odak oyundadır: Enter başlatır, geri sayımda P molaya geçirir', async ({ page, context }) => {
    await seedGuest(context, ['obur-delik']);
    await cizimsiz(page);
    await page.goto('/?oyun=obur-delik');
    const oyun = page.frameLocator('iframe.ob-iframe'), d = () => oyun.locator('body').evaluate(() => __ob.durum().durum);
    await expect(oyun.locator('.bolum-kart.sira')).toBeFocused({ timeout: 60000 });
    await expect.poll(() => page.evaluate(() => document.activeElement.className)).toBe('ob-iframe');
    await page.keyboard.press('Enter');
    await expect.poll(d).toBe('geri');
    await page.keyboard.press('p');
    await expect.poll(d).toBe('mola');
});

test('delik binanın arkasında kalınca yeri binanın üstünden görünür', async ({ page }) => {
    await ac(page);
    await oyna(page, 5);
    // deliği her apartman/kule türünün hemen arkasına koyup ekrandaki merkezinin rengine bakar
    const renk = await page.evaluate(() => {
        const s = __ob.tur(), b = s.delikler[0], cik = [], cv = document.getElementById('oyun'), k = document.createElement('canvas');
        b.puan = 100; b.r = ObCore.delikR(100);
        for (const tip of ['apartman', 'kule', 'gokdelen']) {
            const o = s.nesneler.find((n) => n.tip === tip && n.x > 500 && n.x < s.W - 500 && n.y > 900 && n.y < s.H - 500);
            b.x = o.x; b.y = o.y - o.r - b.r - 2; b.vx = b.vy = 0;
            __ob.hizlandir(1 / 60);
            const e = __ob.durum().ekran, q = cv.width / cv.clientWidth;
            window.__ciz = true; __ob.olc(1); window.__ciz = false;
            k.width = cv.width; k.height = cv.height; const g = k.getContext('2d'); g.drawImage(cv, 0, 0);
            const [r, y, m] = g.getImageData(Math.round(e.x * q), Math.round(e.y * q), 1, 1).data;
            cik.push({ tip, mor: y < r && y < m && m > 60, r, y, m });
        }
        return cik;
    });
    for (const x of renk) expect(x, JSON.stringify(x)).toMatchObject({ mor: true });
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 520 } });

    /** Çok parmak: `dokun(tür, id, x, y, [id2, x2, y2…])`. Chromium'da gerçek dokunuş; öteki motorlarda aynı dizi işaretçi olaylarıyla.
        Kalkışta sayfaya yalnız o parmağın pointerup'ı ulaşmış olmalı: CDP'de touchEnd listesi KALKAN parmaktır, touchMove listesinden çıkarmak parmağı kaldırmaz */
    async function parmakla(page, browserName) {
        const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null, basili = new Map();
        await page.evaluate(() => { window.__kalkan = []; document.getElementById('oyun').addEventListener('pointerup', (e) => window.__kalkan.push(Math.round(e.clientX))); });
        return async (tur, ...p) => {
            const L = [];
            for (let i = 0; i < p.length; i += 3) L.push({ id: p[i], x: p[i + 1], y: p[i + 2] });
            for (const n of L) if (tur === 'touchEnd') basili.delete(n.id); else basili.set(n.id, n);
            if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: tur !== 'touchEnd' ? [...basili.values()] : basili.size ? L : [] });
            else await page.evaluate(([t, N]) => { for (const n of N) document.getElementById('oyun').dispatchEvent(new PointerEvent({ touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[t], { pointerId: n.id, pointerType: 'touch', clientX: n.x, clientY: n.y, bubbles: true })); }, [tur, L]);
            if (tur === 'touchEnd') await expect.poll(() => page.evaluate(() => window.__kalkan.splice(0)), { message: 'yalnız bu parmak kalktı (pointerup)' }).toEqual(L.map((n) => n.x));
        };
    }
    /** n adım oynatır: kolun yeri (ekranda x) ve deliğin gittiği yol; `ortala`: önce delik haritanın ortasına konur */
    const oynat = (page, n, ortala) => page.evaluate(([k, o]) => {
        const s = __ob.tur(), b = s.delikler[0]; s.kalan = 60;
        if (o) { b.x = b.y = s.W / 2; b.vx = b.vy = 0; }
        const x = b.x, y = b.y; __ob.dongu(k);
        const e = document.getElementById('kol');
        return { kol: e.hidden ? 'yok' : parseFloat(e.style.left), dx: b.x - x, dy: b.y - y };
    }, [n, ortala]);
    /** Hızını alması için 20 adım, sonra 40 adımda (2/3 sn) gidilen yol; tam itişte 145 px kadar */
    const yol = async (page) => { await oynat(page, 20, true); return oynat(page, 40); };

    test('duran parmak kolu tutmaz: kayan öteki parmak deliği sürer', async ({ page, browserName }) => {
        const hatalar = await ac(page);
        await oyna(page, 0);
        const dokun = await parmakla(page, browserName);
        const ilerlet = () => page.evaluate(() => { __ob.dongu(30); const d = __ob.durum(); return d.x; });
        await dokun('touchStart', 1, 40, 300);
        const x0 = await ilerlet();
        await dokun('touchStart', 2, 220, 260);
        for (let i = 1; i <= 6; i++) await dokun('touchMove', 2, 220 + i * 9, 260);
        await expect.poll(ilerlet, { message: 'delik sağa gitti' }).toBeGreaterThan(x0 + 60);
        await expect(page.locator('#kol')).toBeVisible();
        const kol = () => page.locator('#kol').evaluate((e) => (e.hidden ? 'yok' : parseFloat(e.style.left)));
        expect(await kol(), 'kol kayan parmağın yerinde').toBe(220);
        // duran parmak kalkınca hiçbir şey değişmez; süren parmak kalkınca delik durur
        await dokun('touchEnd', 1, 40, 300);
        const x1 = await ilerlet();
        await expect.poll(ilerlet, { message: 'delik sağa gitmeyi sürdürdü' }).toBeGreaterThan(x1 + 30);
        expect(await kol()).toBe(220);
        await dokun('touchEnd', 2, 274, 260);
        await expect.poll(kol).toBe('yok');
        expect(hatalar).toEqual([]);
    });

    test('biraz kayıp duran parmak kolu kayana bırakır; tek parmak kolu hiç kaybetmez', async ({ page, browserName }) => {
        const hatalar = await ac(page);
        await oyna(page, 0);
        const dokun = await parmakla(page, browserName);
        for (const px of [18, 30]) {
            await dokun('touchStart', 1, 40, 300);
            await dokun('touchMove', 1, 40 + px, 300);
            await page.waitForTimeout(400);
            await expect.poll(async () => (await yol(page)).dx, { message: 'tek parmak: kol onda' }).toBeGreaterThan(20);
            await dokun('touchStart', 2, 220, 200);
            for (let i = 1; i <= 6; i++) await dokun('touchMove', 2, 220, 200 + i * 9);
            await expect.poll(async () => (await oynat(page, 1)).kol, { message: px + ' px kaymış parmak kolu bıraktı' }).toBe(220);
            const g = await yol(page);
            expect(g.dy, 'delik aşağı gitti').toBeGreaterThan(100);
            expect(Math.abs(g.dx), 'yana süzülmedi').toBeLessThan(10);
            // kolu alan parmak da sabit durabilir: bırakan parmağın titremesi kolu geri almaz
            await page.waitForTimeout(400);
            await dokun('touchMove', 1, 42 + px, 301);
            expect((await oynat(page, 5)).kol).toBe(220);
            // süren parmak kalkınca delik durur: başparmak hâlâ ekranda ama kolu sıfırdan başlar
            await dokun('touchEnd', 2, 220, 254);
            expect(await yol(page)).toEqual({ kol: 42 + px, dx: 0, dy: 0 });
            await dokun('touchEnd', 1, 42 + px, 301);
            expect((await oynat(page, 1)).kol).toBe('yok');
        }
        expect(hatalar).toEqual([]);
    });

    test('kolu yarım ya da tam itip tutan çocuk: düğmeyi ıskalayan parmak kolu almaz, o parmak kalkınca da delik gider', async ({ page, browserName }) => {
        const hatalar = await ac(page);
        await oyna(page, 0);
        const dokun = await parmakla(page, browserName);
        for (const itis of [25, 40, 60]) {
            await dokun('touchStart', 1, 40, 300);
            await dokun('touchMove', 1, 40 + itis / 2, 300);
            await dokun('touchMove', 1, 40 + itis, 300);
            await page.waitForTimeout(400);
            await expect.poll(async () => (await oynat(page, 1)).dx).toBeGreaterThan(0);
            const once = (await yol(page)).dx;
            for (const kayma of [12, 25]) {
                await dokun('touchStart', 2, 220, 260);
                for (const u of [0.4, 0.7, 1]) await dokun('touchMove', 2, 220, 260 - Math.round(kayma * u));
                await page.waitForTimeout(400);
                const sirada = await yol(page), ad = `${itis} px itiş, ${kayma} px ıskalama`;
                expect(sirada.kol, ad + ': kol süren parmakta').toBe(40);
                expect(sirada.dx, ad + ': hız düşmedi').toBeGreaterThan(once * 0.9);
                expect(Math.abs(sirada.dy)).toBeLessThan(5);
                await dokun('touchEnd', 2, 220, 260 - kayma);
                expect((await yol(page)).dx, ad + ', parmak kalktı: delik gidiyor').toBeGreaterThan(once * 0.9);
            }
            await dokun('touchEnd', 1, 40 + itis, 300);
            expect((await oynat(page, 1)).kol).toBe('yok');
        }
        expect(hatalar).toEqual([]);
    });

    test('iki parmağını birlikte kaydıran çocukta delik tam hızla gider; parmak değiştirince delik yeni parmağı dinler', async ({ page, browserName }) => {
        const hatalar = await ac(page);
        await oyna(page, 0);
        const dokun = await parmakla(page, browserName);
        for (const adim of [3, 5, 9, 12]) {
            await dokun('touchStart', 1, 80, 300);
            await dokun('touchStart', 2, 130, 292);
            for (let x = adim; x <= 72; x += adim) await dokun('touchMove', 1, 80 + x, 300, 2, 130 + x, 292);
            await expect.poll(async () => (await yol(page)).dx, { message: adim + ' px adımla' }).toBeGreaterThan(130);
            await dokun('touchEnd', 2, 130 + 72 - 72 % adim, 292);
            await dokun('touchEnd', 1, 80 + 72 - 72 % adim, 300);
        }
        // birinci parmak kalkmadan ikinci kayar: delik yeni yöne gider, birinci kalkınca da sürer
        await dokun('touchStart', 1, 40, 300);
        await dokun('touchMove', 1, 100, 300);
        await dokun('touchStart', 2, 220, 200);
        for (let i = 1; i <= 6; i++) await dokun('touchMove', 2, 220, 200 + i * 10);
        await expect.poll(async () => (await yol(page)).dy, { message: 'ikinci parmak aşağı sürüyor' }).toBeGreaterThan(130);
        await dokun('touchEnd', 1, 100, 300);
        expect((await yol(page)).dy).toBeGreaterThan(130);
        // hemen üçüncüsü, sola
        await dokun('touchStart', 3, 180, 400);
        for (let i = 1; i <= 4; i++) await dokun('touchMove', 3, 180 - i * 15, 400);
        await dokun('touchEnd', 2, 220, 260);
        await expect.poll(async () => (await yol(page)).dx, { message: 'üçüncü parmak sola sürüyor' }).toBeLessThan(-130);
        await dokun('touchEnd', 3, 120, 400);
        expect((await oynat(page, 1)).kol).toBe('yok');
        expect(hatalar).toEqual([]);
    });

    test('telefon çevrilince oyun molaya geçer, menüde klavye tuşu anlatılmaz', async ({ page }) => {
        const hatalar = await ac(page);
        const dokunmatik = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
        await oyna(page, 0);
        if (dokunmatik) await expect(page.locator('#ipucu')).toHaveText('Parmağını kaydır, delik o yöne gider.');
        await page.setViewportSize({ width: 640, height: 330 });
        if (dokunmatik) await expect(page.locator('#duraklat')).toBeVisible();
        else await expect.poll(() => page.evaluate(() => document.getElementById('oyun').clientWidth)).toBe(640);
        expect(hatalar).toEqual([]);
    });
});

test('duyuru ve ipucu, yazı geniş çizilse de sıralama kutusunun altında kalmaz (tablet, yatay telefon, bilgisayar)', async ({ page }) => {
    const hatalar = await ac(page);
    await oyna(page, 5);      // dört yarışçı, en uzun ad
    // sitedeki çerçeveler: 768x1024, 820x1180, 844x390, 1366x768; 640 en dar "geniş" çerçeve
    for (const [w, h] of [[736, 880], [788, 1036], [812, 310], [640, 400], [1000, 625]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const aralik of ['normal', '.02em', '.05em']) {
            await page.addStyleTag({ content: `* { letter-spacing: ${aralik}; }` });
            expect(await page.evaluate(() => {
                for (const d of __ob.tur().delikler) d.puan = 8888;
                __ob.dongu(20);
                const s = document.getElementById('siralama').getBoundingClientRect(), a = document.getElementById('afis'), i = document.getElementById('ipucu'), cik = [];
                const bak = (e) => { const r = e.getBoundingClientRect(); if (!r.width || r.right > innerWidth || (r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom)) cik.push(e.textContent + ' ' + Math.round(r.left) + ' < ' + Math.round(s.right)); };
                a.classList.remove('goster'); i.hidden = false;
                for (const t of ['Rakip önündeyse biber at, hapşırsın!', 'Rakip önündeyken E tuşuna bas: biberi yiyen hapşırır, yuttuklarını saçar!']) { i.textContent = t; bak(i); }
                i.hidden = true; a.classList.add('goster');
                a.getAnimations().forEach((x) => { x.pause(); x.currentTime = 1200; });
                for (const t of [...ObCore.KADEMELER.map((k) => 'Artık ' + k.ad + ' yutabilirsin!'), '3. yıldız için birinci ol!', 'Şehir tertemiz! Hepsini yuttun!']) { a.textContent = t; bak(a); }
                a.classList.remove('goster');
                return { satir: document.querySelectorAll('#siralama li').length, cik };
            }), `${w}x${h} ${aralik}`).toEqual({ satir: 4, cik: [] });
        }
    }
    expect(hatalar).toEqual([]);
});

// Oyunun sitedeki çerçeve boyları (320x568, 390x664, 844x390, 568x274, 768x1024, 1366x768)
for (const [ad, w, h] of [['küçük telefon', 288, 420], ['telefon', 358, 491], ['yatay telefon', 812, 310], ['küçük yatay', 536, 214], ['dik tablet', 736, 880], ['bilgisayar', 1000, 625]]) {
    test(`${ad} (${w}x${h}): menü, duyuru ve sonuç sığar, en küçük yazı 14 px, emoji yok`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, { yildiz: [2, 1, 0, 0, 0, 0] });
        for (const aralik of ['normal', '.02em']) {          // Linux ve Android yazıyı biraz geniş çizer
            await page.addStyleTag({ content: `* { letter-spacing: ${aralik}; }` });
            /** Görünen yazı ve düğmeler: ekranın içinde mi, 14 px'ten küçük mü, emoji var mı */
            const olc = (kok, kaydirilir) => page.evaluate(([k, kay]) => {
                const cik = [];
                for (const e of document.querySelectorAll(k + ' *')) {
                    const r = e.getBoundingClientRect(), st = getComputedStyle(e), yazi = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
                    if (!r.width || !r.height || st.visibility === 'hidden' || (!yazi && e.tagName !== 'BUTTON')) continue;
                    const ad = (e.id || e.className) + ' "' + e.textContent.slice(0, 30) + '"';
                    if (r.left < -1 || r.right > innerWidth + 1 || (!kay && (r.top < -1 || r.bottom > innerHeight + 1))) cik.push('ekran dışı: ' + ad);
                    if (yazi && parseFloat(st.fontSize) < 14) cik.push('küçük yazı: ' + ad);
                    if (/\p{Extended_Pictographic}/u.test(e.textContent)) cik.push('emoji: ' + ad);
                    if (e.tagName === 'BUTTON' && (r.width < 44 || r.height < 44)) cik.push('küçük düğme: ' + ad);
                    if (e.scrollWidth > e.clientWidth + 1 && st.display !== 'inline') cik.push('taşan yazı: ' + ad);
                }
                return cik;
            }, [kok, kaydirilir]);
            await expect(page.locator('#menu')).toBeVisible();
            expect(await olc('#menu', true)).toEqual([]);
            await expect(page.locator('.bk-bilgi').first()).toHaveText('Tek başına · 1:30');
            expect(await page.locator('.bk-ad').last().evaluate((e) => e.getBoundingClientRect().height), 'uzun bölüm adı bölünmedi').toBeLessThan(24);
            const kart = await page.locator('.bolum-kart').first().boundingBox();
            await page.evaluate(() => { document.getElementById('menu').scrollTop = 0; });
            expect(kart.y + kart.height, 'ilk bölüm kaydırmadan görünür').toBeLessThanOrEqual(h);

            // geri sayım rakamı ipucunun üstüne binmez (telefonda dokunmatik ipucu yazar)
            expect(await page.evaluate((telefon) => {
                __ob.oyna(1); __ob.dongu(1);
                const i = document.getElementById('ipucu'), y = document.createRange(); if (telefon) i.textContent = 'Rakip önündeyse biber at, hapşırsın!';
                y.selectNodeContents(document.getElementById('geri-sayim'));
                const a = i.getBoundingClientRect(), b = y.getBoundingClientRect();
                return { sayi: document.getElementById('geri-sayim').textContent, binen: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, icerde: b.top >= 0 && b.bottom <= innerHeight };
            }, w < 900)).toEqual({ sayi: '3', binen: false, icerde: true });

            // "Artık … yutabilirsin!" duyurusu: ekranda, kombo ve ipucu üstüne binmez
            await oyna(page, 1);
            expect(await olc('#sahne')).toEqual([]);
            const af = await page.evaluate(() => {          // yazı 2,4 sn durur: yavaş bilgisayarda kaçmasın diye aynı adımda ölçülür
                __ob.oto(true); for (let i = 0; i < 400 && !document.querySelector('#afis.goster'); i++) __ob.dongu(7); __ob.oto(false);
                document.getElementById('kombo').classList.add('goster');
                document.getElementById('afis').getAnimations().forEach((x) => { x.pause(); x.currentTime = 1200; });
                const a = document.getElementById('afis'), s = a.getBoundingClientRect(), ust = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width && r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom; };
                return { metin: a.textContent, en: a.offsetWidth, tasma: a.scrollWidth - a.clientWidth, binen: ['.hud-ust', '#btn-ses', '#btn-atil', '#btn-biber', '#siralama'].filter(ust), kombo: getComputedStyle(document.getElementById('kombo')).opacity, ipucu: getComputedStyle(document.getElementById('ipucu')).display };
            });
            expect(af.en).toBeLessThanOrEqual(w * 0.93);
            expect(af).toMatchObject({ metin: 'Artık arabaları ve ağaçları yutabilirsin!', tasma: 0, binen: [], kombo: '0', ipucu: 'none' });

            // sonuç: bütün düğmeler kaydırmadan görünür (4 yarışçılı bölüm)
            await oyna(page, 5);
            await bitir(page);
            await expect(page.locator('#sonuc')).toBeVisible();
            expect(await olc('#sonuc')).toEqual([]);
            await page.locator('#btn-menu2').click();
        }
        expect(hatalar).toEqual([]);
    });
}

test.describe('3B çizim o an açılamazsa', () => {
    // İlk `n` tuvale WebGL verilmez; sessionStorage'da 'glAc' varsa hep verilir (oyun kendini yeniden açtıktan sonra)
    const reddet = (page, n) => page.addInitScript((adet) => {
        const asil = HTMLCanvasElement.prototype.getContext, red = new WeakSet(), gorulen = new WeakSet();
        let kalan = sessionStorage.getItem('glAc') ? 0 : adet;
        HTMLCanvasElement.prototype.getContext = function (tur, ...a) {
            if (/webgl/.test(tur)) {
                if (!gorulen.has(this)) { gorulen.add(this); if (kalan > 0) { kalan--; red.add(this); } }
                if (red.has(this)) return null;
            }
            return asil.call(this, tur, ...a);
        };
    }, n);

    test('ilk istek reddedilince daha hafif istekle açılır; delik kalıbı (stencil) yine var, bölüm oynanır', async ({ page }) => {
        await cizimsiz(page);
        await reddet(page, 1);
        await page.goto('/games/obur-delik/index.html');
        await expect(page.locator('.bolum-kart')).toHaveCount(6, { timeout: 60000 });
        await expect(page.locator('#btn-tekrar-ac')).toHaveCount(0);
        expect(await page.evaluate(() => { const t = document.getElementById('oyun'), g = t.getContext('webgl2') || t.getContext('webgl'); return g.getContextAttributes().stencil; })).toBe(true);
        await oyna(page, 0);
        expect((await durum(page)).durum).toBe('oyun');
    });

    test('hiç açılmazsa söz ve "Tekrar dene" görünür; düğme oyunu yeniden açar', async ({ page }) => {
        await cizimsiz(page);
        await reddet(page, 99);
        await page.goto('/games/obur-delik/index.html');
        await expect(page.getByRole('alert')).toContainText('3B çizim şu an açılamadı');
        const tekrar = page.locator('#btn-tekrar-ac');
        await expect(tekrar).toBeInViewport();
        await page.evaluate(() => sessionStorage.setItem('glAc', '1'));
        await tekrar.click();
        await expect(page.locator('.bolum-kart')).toHaveCount(6, { timeout: 60000 });
        await expect(page.locator('#btn-tekrar-ac')).toHaveCount(0);
    });
});
