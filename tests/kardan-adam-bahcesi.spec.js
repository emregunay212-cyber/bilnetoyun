/* ============================================
   Kardan Adam Bahçesi — sayfanın oyuna eklediği katman (games/kardan-adam-bahcesi/boot.js, index.html, style.css).
   Denenen: iPad'de dokunmatik düğmeler, yükleme kartının her ekrana sığması, bakarken tıkın Ses düğmesine gitmemesi, telefonda
   küçük düğmelerin 44 px'lik dokunma yeri, "Temizle"nin sorması, aşama ipuçları.
   Unity derlemesi (10 MB + WebGL) CI'da açılmaz: loader yerine oyunun yalnız ekranının ve girişinin taklidi konur. Taklidin
   düğme yerleri ve renkleri gerçek oyunun ekranından ölçüldü. Fare bakışı: kardan-adam-fare.spec.js, yazılar: …-motor.mjs.
   Çalıştırma: npx playwright test tests/kardan-adam-bahcesi.spec.js
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

// Oyunun taklidi. __oyun.ekran: 'menu' | 1 | 2 | 3 | 'kutlama'; nokta: ortadaki nişan; yazi: nokta altında lacivert söz var mı.
// Oyun imleci yalnız kendine gelen olaydan bilir: tik = basıldığı an altında kalan düğme, dokun = her parmağın düştüğü düğme.
const TAKLIT = `
function createUnityInstance(canvas, ayar, ilerle) {
    const RENK = { turuncu: [211, 115, 42], yesil: [47, 160, 80], kirmizi: [196, 61, 77], mor: [122, 77, 196], kar: [226, 235, 255],
        sari: [255, 209, 50], beyaz: [255, 255, 255], topVar: [64, 199, 102], lacivert: [11, 31, 79] };
    const o = window.__oyun = { ekran: 'menu', nokta: 'sari', yazi: false, tik: [], dokun: [], kimlik: navigator.appVersion, oran: ayar.devicePixelRatio, bakis: 0 };
    ilerle(0.42);
    if (window.__beklet) return new Promise(() => {});
    const s = window.KardanAdamLock = { want: false, locked: false, dx: 0, dy: 0 };
    o.git = (e) => { o.ekran = e; s.want = e === 1 || e === 2; if (s.want) canvas.requestPointerLock(); else document.exitPointerLock(); };
    const k = () => canvas.getBoundingClientRect(), birim = () => Math.sqrt(k().width * k().height) / 1440;
    // [ad, hangi ekranda, sağdan ya da ortadan yer, üst (+) ya da alt (-) kenardan yer, en, boy, renk]
    const DUGME = [
        ['OYNA', ['menu'], { orta: 0 }, -77, 446, 144, 'turuncu'], ['KARAKTER-', ['menu'], { orta: -760 }, -102, 94, 80, 'mor'], ['KARAKTER+', ['menu'], { orta: -361 }, -102, 94, 80, 'mor'],
        ['1', [1, 2, 3], { orta: -390 }, 58, 390, 78, 1], ['2', [1, 2, 3], { orta: 0 }, 58, 390, 78, 2], ['3', [1, 2, 3], { orta: 390 }, 58, 390, 78, 3],
        ['BAKIS', [1, 2, 3], { sag: 30 }, 138, 280, 64, 'mor'], ['SES', [1, 2, 3], { sag: 30 }, 218, 280, 64, 'mor'],
        ['TEMIZLE', [3], { sag: 26 }, -173, 250, 75, 'kirmizi'], ['GERI AL', [3], { sag: 26 }, -262, 250, 75, 'mor'], ['BITTI', [3], { sag: 26 }, -40, 250, 118, 'yesil'],
        ['KAR TOPU', [1, 2], { sag: 77 }, -87, 227, 227, 'turuncu'], ['AL / KOY', [1, 2], { sag: 340 }, -69, 162, 162, 'yesil']
    ];
    o.yer = (ad) => {
        const [, , x, y, en, boy] = DUGME.find((d) => d[0] === ad), r = k(), b = birim();
        const sol = x.sag !== undefined ? r.width - (x.sag + en) * b : r.width / 2 + (x.orta - en / 2) * b, ust = y > 0 ? y * b : r.height + (y - boy) * b;
        return { x: sol, y: ust, en: en * b, boy: boy * b };
    };
    const bul = (x, y) => {
        const d = DUGME.find((a) => { const r = o.yer(a[0]); return a[1].includes(o.ekran) && x >= r.x && x <= r.x + r.en && y >= r.y && y <= r.y + r.boy; });
        return d || null;
    };
    o.renk = (x, y) => {
        const r = k(), b = birim(), d = bul(x, y), ox = x - r.width / 2, oy = y - r.height / 2;
        if ([1, 2].includes(o.ekran) && Math.hypot(ox, oy) < 10 * b) return RENK[o.nokta];
        if (o.yazi && ox > 20 * b && ox < 120 * b && oy > 50 * b && oy < 70 * b) return RENK.lacivert;
        return !d ? RENK.kar : typeof d[6] === 'number' ? (d[6] === o.ekran ? RENK.turuncu : RENK.yesil) : RENK[d[6]];
    };
    canvas.width = Math.round(k().width * ayar.devicePixelRatio); canvas.height = Math.round(k().height * ayar.devicePixelRatio);
    canvas.getContext = () => ({ getParameter: () => null, bindFramebuffer() {}, bindBuffer() {}, readPixels(x, y, w, h, a, c, p) {
        const m = canvas.width / k().width;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const c = o.cizildi === false ? [0, 0, 0, 0] : [...o.renk((x + i + 0.5) / m, k().height - (y + j + 0.5) / m), 255];
            p.set(c, (j * w + i) * 4);
        }
    } });
    canvas.addEventListener('mousedown', (e) => {
        const r = k(), d = bul(e.clientX - r.left, e.clientY - r.top);
        o.tik.push(d ? d[0] : 'sahne');
        if (s.want) canvas.requestPointerLock();
    });
    for (const tip of ['touchstart', 'touchend']) canvas.addEventListener(tip, (e) => {
        const r = k(), t = e.changedTouches[0], d = bul(t.clientX - r.left, t.clientY - r.top);
        o.dokun.push(tip.slice(5) + ' ' + (d ? d[0] : 'sahne'));
    });
    (function kare() { requestAnimationFrame(kare); s.locked = document.pointerLockElement === canvas; if (s.locked) o.bakis += Math.abs(s.dx) + Math.abs(s.dy); s.dx = s.dy = 0; })();
    return Promise.resolve({});
}`;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['kardan-adam-bahcesi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/kardan-adam-bahcesi\.loader\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: TAKLIT }));
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const L = [];
        page.on('pageerror', (e) => L.push(String(e)));
        await use(L);
        expect(L, 'sayfa hatası').toEqual([]);
    }, { auto: true }],
});

const oyunda = (f, ad) => f.evaluate((a) => window.__oyun[a], ad);
const git = (f, ekran, ek = {}) => f.evaluate(([e, x]) => { Object.assign(window.__oyun, x); window.__oyun.git(e); }, [ekran, ek]);
async function ac(page) {
    await page.goto('/games/kardan-adam-bahcesi/index.html');
    await page.waitForFunction(() => window.unityInstance);
    await expect(page.locator('#loader')).toHaveCount(0);
}
// Düğmenin sayfadaki yeri
const yer = (page, ad) => page.evaluate((a) => {
    const r = document.getElementById('unity-canvas').getBoundingClientRect(), d = window.__oyun.yer(a);
    return { x: r.left + d.x, y: r.top + d.y, en: d.en, boy: d.boy, ox: r.left + d.x + d.en / 2, oy: r.top + d.y + d.boy / 2 };
}, ad);
const bosalt = (page) => page.evaluate(() => { window.__oyun.tik.length = window.__oyun.dokun.length = 0; });

test.describe('bilgisayar', () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    test('oyun masaüstü kimliğiyle açılır; menünün alt başlığı okunur kutuda, "Nasıl Oynanır?"a binmez', async ({ page }) => {
        await ac(page);
        expect(await oyunda(page, 'kimlik')).not.toMatch(/Mobile/);
        const ipucu = page.locator('#ipucu');
        await expect(ipucu).toHaveText('Kar topu yuvarla, kardan adamını kur ve süsle!');
        const k = await ipucu.boundingBox(), b = Math.sqrt(1366 * 768) / 1440;
        expect(k.x + k.width, 'sağdaki tuş listesi').toBeLessThan(1366 - 608 * b);
        await git(page, 1);
        await expect(ipucu, 'farede aşama ipucunu oyun kendi yazar').toBeHidden();
    });

    test('bakarken tık yalnız oyuna gider: Ses düğmesinin üstünde top alınır, ses kapanmaz', async ({ page }) => {
        await ac(page);
        await git(page, 2, { nokta: 'topVar' });
        const ses = await yer(page, 'SES');
        await page.mouse.move(ses.ox, ses.oy, { steps: 5 });
        await page.waitForTimeout(500);
        await page.mouse.down();
        await page.mouse.up();
        expect(await oyunda(page, 'tik'), 'oyun imleci ortada görür').toEqual(['sahne']);
        expect(await oyunda(page, 'dokun')).toEqual([]);
        // Elinde top varken (beyaz nokta + "Yere bırak") de tık oyunundur
        await git(page, 2, { nokta: 'beyaz', yazi: true });
        await page.waitForTimeout(500);
        await page.mouse.down();
        await page.mouse.up();
        expect(await oyunda(page, 'tik')).toEqual(['sahne', 'sahne']);
    });

    test('tıkın oyunda işi yoksa Ses düğmesi çalışır: imleç el olur; yürürken basılmaz', async ({ page }) => {
        await ac(page);
        await git(page, 1, { nokta: 'sari' });
        const ses = await yer(page, 'SES');
        const el = () => page.evaluate(() => document.getElementById('unity-canvas').style.cursor);
        await page.keyboard.down('ArrowUp');
        await page.mouse.move(ses.ox, ses.oy, { steps: 5 });
        await page.waitForTimeout(500);
        expect(await el(), 'yürürken bakıyordur').toBe('');
        await page.keyboard.up('ArrowUp');
        await expect.poll(el).toBe('pointer');
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'dokun')).toEqual(['start SES', 'end SES']);
        expect(await oyunda(page, 'tik'), 'aynı tık kar topu başlatmaz').toEqual([]);
        await page.mouse.move(600, 500, { steps: 5 });
        await expect.poll(el).toBe('');
    });

    test('Temizle sorar: Hayır hiçbir şey silmez, Evet siler; klavyeyle de yanıtlanır', async ({ page }) => {
        await ac(page);
        await git(page, 3);
        const t = await yer(page, 'TEMIZLE'), soru = page.locator('#temizle-sor');
        const bas = async () => {
            await expect.poll(async () => { if (!await soru.isVisible()) await page.mouse.click(t.ox, t.oy); return soru.isVisible(); }).toBe(true);
        };
        await page.waitForTimeout(400);         // ekran okunsun
        await page.mouse.click(t.ox, t.oy);
        await expect(soru).toBeVisible();
        expect(await oyunda(page, 'tik'), 'tık oyuna gitmez').toEqual([]);
        await page.locator('#temizle-kalsin').click();
        await expect(soru).toBeHidden();
        expect(await oyunda(page, 'dokun')).toEqual([]);

        await bas();
        await expect(page.locator('#temizle-kalsin'), 'ilk düğme güvenli olan').toBeFocused();
        await page.keyboard.press('Escape');
        await expect(soru).toBeHidden();
        await bas();
        await page.keyboard.press('Tab');
        await expect(page.locator('#temizle-evet')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(soru).toBeHidden();
        await expect.poll(() => oyunda(page, 'dokun')).toEqual(['start TEMIZLE', 'end TEMIZLE']);
        // Öteki süsleme düğmeleri sormaz
        await bosalt(page);
        const g = await yer(page, 'GERI AL');
        await page.mouse.click(g.ox, g.oy);
        expect(await oyunda(page, 'tik')).toEqual(['GERI AL']);
        await expect(soru).toBeHidden();
    });
});

test.describe('iPad (masaüstü kimlikli dokunmatik)', () => {
    test.use({ userAgent: IPAD, hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 } });
    test('oyuna "Mobile" denir, kimlik sonra eski hâline döner; hub içinde de', async ({ page }) => {
        await page.goto('/?oyun=kardan-adam-bahcesi');
        const f = await (await page.waitForSelector('#game-area iframe')).contentFrame();
        await f.waitForFunction(() => window.unityInstance);
        expect(await oyunda(f, 'kimlik')).toMatch(/Macintosh.*Mobile$/);
        expect(await f.evaluate(() => navigator.appVersion)).not.toMatch(/Mobile/);
        await git(f, 1);
        await expect(f.locator('#ipucu')).toHaveText('KAR TOPU düğmesine basılı tut ve yürü: topun büyüsün!');
        await git(f, 2);
        await expect(f.locator('#ipucu')).toHaveText(/^Topa yaklaş, AL \/ KOY düğmesine bas\./);
        for (const e of [3, 'kutlama']) {
            await git(f, e);
            await expect(f.locator('#ipucu'), `ekran ${e}`).toBeHidden();
        }
    });
});

test.describe('telefon', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

    test('küçük düğmelerin dokunma yeri en az 44 px; ötesi sahnenindir', async ({ page }) => {
        await ac(page);
        for (const [ad, ekran] of [['SES', 1], ['BAKIS', 1], ['KARAKTER+', 'menu'], ['KARAKTER-', 'menu']]) {
            await git(page, ekran);
            await page.waitForTimeout(1300);
            const d = await yer(page, ad), pay = (44 - d.boy) / 2;
            expect(pay, `${ad} gerçekten küçük`).toBeGreaterThan(5);
            // SES ile BAKIS arasında yakın olan düğme alır: dış kenarlardan denenir
            const y = ad === 'BAKIS' ? d.y - pay + 1 : d.y + d.boy + pay - 1;
            await bosalt(page);
            await page.touchscreen.tap(d.ox, y);
            expect(await oyunda(page, 'dokun'), `${ad} kenarının ${Math.round(pay - 1)} px dışı`).toEqual([`start ${ad}`, `end ${ad}`]);
        }
        await git(page, 1);
        await page.waitForTimeout(400);
        await bosalt(page);
        await page.touchscreen.tap(422, 250);
        expect(await oyunda(page, 'dokun')).toEqual(['start sahne', 'end sahne']);
    });

    test('Temizle telefonda da sorar; soruyu açan parmak yanıta basmaz', async ({ page }) => {
        await ac(page);
        await git(page, 3);
        await page.waitForTimeout(400);
        const t = await yer(page, 'TEMIZLE');
        await page.touchscreen.tap(t.ox, t.oy);
        await expect(page.locator('#temizle-sor')).toBeVisible();
        expect((await oyunda(page, 'dokun')).join(), 'oyunun Temizle düğmesine basılmadı').not.toContain('TEMIZLE');
        for (const id of ['#temizle-kalsin', '#temizle-evet']) {
            const k = await page.locator(id).boundingBox();
            expect(k.height, id).toBeGreaterThanOrEqual(44);
            expect(k.y + k.height, `${id} ekranda`).toBeLessThanOrEqual(390);
        }
        await bosalt(page);
        await page.locator('#temizle-evet').tap();
        await expect(page.locator('#temizle-sor')).toBeHidden();
        await expect.poll(() => oyunda(page, 'dokun')).toEqual(['start TEMIZLE', 'end TEMIZLE']);
    });

    test('ipucu, sayacın ve sağ üst düğmelerin arasında kalır', async ({ page }) => {
        for (const [w, h] of [[844, 390], [667, 375], [568, 320]]) {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            for (const e of [1, 2]) {
                await git(page, e);
                await expect(page.locator('#ipucu')).toBeVisible();
                const k = await page.locator('#ipucu').boundingBox(), ses = await yer(page, 'SES'), nokta = h / 2;
                expect(k.x + k.width, `${w}x${h}`).toBeLessThanOrEqual(ses.x);
                expect(k.x, `${w}x${h} sayaç`).toBeGreaterThanOrEqual(370 * Math.sqrt(w * h) / 1440);
                expect(k.y + k.height, `${w}x${h} nişan noktası`).toBeLessThan(nokta - 8);
            }
        }
    });
});

// ── Yükleme kartı: oyun inerken görünen tek ekran ──
async function yuklemedeAc(page) {
    await page.addInitScript(() => { window.__beklet = true; });
    await page.goto('/?oyun=kardan-adam-bahcesi');
    const f = await (await page.waitForSelector('#game-area iframe')).contentFrame();
    await f.waitForFunction(() => window.__oyun);
    await f.evaluate(() => document.fonts.ready);
    return f;
}
const sigar = (f, kart) => f.evaluate((secici) => {
    const k = document.querySelector(secici), r = k.getBoundingClientRect(), kotu = [];
    if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) kotu.push(`kart ekrandan taşıyor: ${Math.round(r.top)}..${Math.round(r.bottom)} / ${innerHeight}`);
    for (const e of k.querySelectorAll('h1, h2, p')) {
        const c = document.createRange(), t = [];
        c.selectNodeContents(e);
        for (const s of c.getClientRects()) if (s.width) t.push(s);
        if (t.some((s) => s.top < r.top || s.bottom > r.bottom || s.left < r.left || s.right > r.right)) kotu.push('kesik: ' + e.textContent);
        if (t.length && parseFloat(getComputedStyle(e).fontSize) < 14) kotu.push('küçük: ' + e.textContent);
    }
    return kotu;
}, kart);

test.describe('yükleme kartı', () => {
    test.describe('dokunmatik', () => {
        test.use({ hasTouch: true, isMobile: true });
        for (const [w, h] of [[844, 390], [667, 375], [568, 320], [1024, 768], [768, 1024]]) {
            test(`${w}x${h}: kart ve ipucu sığar, dokunma sözü yazar`, async ({ page }) => {
                await page.setViewportSize({ width: w, height: h });
                const f = await yuklemedeAc(page);
                await expect(f.locator('.tip')).toContainText('Yürümek için soldaki çubuğu it');
                await expect(f.locator('.tip-fare')).toBeHidden();
                for (const aralik of ['normal', '0.02em']) {
                    await f.evaluate((a) => { document.body.style.letterSpacing = a; }, aralik);
                    expect(await sigar(f, '#loader .loader-card'), `harf aralığı ${aralik}`).toEqual([]);
                }
            });
        }
        for (const [w, h] of [[390, 780], [320, 568]]) {
            test(`${w}x${h}: dikeyde "yan çevir" kartı sığar`, async ({ page }) => {
                await page.setViewportSize({ width: w, height: h });
                const f = await yuklemedeAc(page);
                await expect(f.locator('#rotate-note')).toBeVisible();
                await expect(f.locator('#rotate-note h2')).toHaveText('Ekranı yan çevir!');
                expect(await sigar(f, '#rotate-note .loader-card')).toEqual([]);
            });
        }
    });
    for (const [w, h] of [[1366, 768], [1280, 720], [1366, 625]]) {
        test(`${w}x${h}: bilgisayarda fare ipucu`, async ({ page }) => {
            await page.setViewportSize({ width: w, height: h });
            const f = await yuklemedeAc(page);
            await expect(f.locator('.tip-fare')).toBeVisible();
            await expect(f.locator('.tip-dokun')).toBeHidden();
            expect(await sigar(f, '#loader .loader-card')).toEqual([]);
        });
    }
});
