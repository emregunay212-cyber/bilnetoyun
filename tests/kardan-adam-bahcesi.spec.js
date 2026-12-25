/* ============================================
   Kardan Adam Bahçesi — sayfanın oyuna eklediği katman (games/kardan-adam-bahcesi/boot.js, index.html, style.css).
   Denenen: "OYNA!"nın fareyle açılması, iPad'de dokunmatik düğmeler, yükleme kartının her ekrana sığması, imlecin gösterdiği
   topun alınması (nişan yardımı), uzaktaki topta "yaklaş" denmesi, bakarken tıkın Ses düğmesine gitmemesi, menüde Enter,
   telefonda küçük düğmelerin 44 px'lik dokunma yeri ve oynanış kartı, "Temizle"nin sorması, aşama ipuçları.
   Unity derlemesi (10 MB + WebGL) CI'da açılmaz: loader yerine oyunun yalnız ekranının ve girişinin taklidi konur. Taklidin
   düğme yerleri ve renkleri gerçek oyunun ekranından ölçüldü. Fare bakışı: kardan-adam-fare.spec.js, yazılar: …-motor.mjs.
   Çalıştırma: npx playwright test tests/kardan-adam-bahcesi.spec.js
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

const CANLI = /firebaseio\.com|firebasedatabase\.app/;

// Oyunun taklidi. __oyun.ekran: 'menu' | 1 | 2 | 3 | 'kutlama'; nokta: ortadaki nişan; yazi: nokta altındaki sözün rengi
// ('lacivert' = "Yere bırak", 'eflatun' = "Bir topun üstüne bak"; rengi yazilar.js verir).
// Oyun imleci yalnız kendine gelen olaydan bilir: tik = basıldığı an altında kalan düğme, tamam = aynı düğmede bırakılan tık,
// dokun = her parmağın düştüğü düğme, sahne = sahneye basıldığı an noktanın rengi. Gerçek oyunda görülen iki huy da var:
// fareyi "OYNA!"ya daha basılırken ister ama oyun bırakınca başlar; odak oyuna döndükten sonraki bir iki karede girişi saymaz.
const TAKLIT = `
function createUnityInstance(canvas, ayar, ilerle) {
    const RENK = { turuncu: [211, 115, 42], yesil: [47, 160, 80], kirmizi: [196, 61, 77], mor: [122, 77, 196], kar: [226, 235, 255],
        sari: [255, 209, 50], beyaz: [255, 255, 255], topVar: [64, 199, 102], lacivert: [11, 31, 79], eflatun: [75, 20, 112] };
    const o = window.__oyun = { ekran: 'menu', nokta: 'sari', yazi: '', tik: [], tamam: [], dokun: [], sahne: [], top: null, yon: 0, egim: 0, kimlik: navigator.appVersion };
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
    const renk = (x, y, r, b) => {      // r, b: tuvalin kutusu ve birimi (her pikselde yeniden ölçülürse yavaş bilgisayarda test yetişmez)
        const ox = x - r.width / 2, oy = y - r.height / 2;
        if ([1, 2].includes(o.ekran) && Math.hypot(ox, oy) < 10 * b) return RENK[o.nokta];
        if (Math.abs(ox) < 135 * b && Math.abs(oy) < 75 * b) return o.yazi && ox > 20 * b && ox < 120 * b && oy > 50 * b && oy < 70 * b ? RENK[o.yazi] : RENK.kar;
        const d = bul(x, y);
        return !d ? RENK.kar : typeof d[6] === 'number' ? (d[6] === o.ekran ? RENK.turuncu : RENK.yesil) : RENK[d[6]];
    };
    canvas.width = Math.round(k().width * ayar.devicePixelRatio); canvas.height = Math.round(k().height * ayar.devicePixelRatio);
    canvas.getContext = () => ({ getParameter: () => null, bindFramebuffer() {}, bindBuffer() {}, readPixels(x, y, w, h, a, c, p) {
        const r = k(), b = birim(), m = canvas.width / r.width;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const c = o.cizildi === false ? [0, 0, 0, 0] : [...renk((x + i + 0.5) / m, r.height - (y + j + 0.5) / m, r, b), 255];
            p.set(c, (j * w + i) * 4);
        }
    } });
    let sagir = 0, basili = null;
    canvas.addEventListener('focus', () => { sagir = 3; });
    const altinda = (e) => { const r = k(), d = bul(e.clientX - r.left, e.clientY - r.top); return d ? d[0] : 'sahne'; };
    canvas.addEventListener('mousemove', (e) => { if (basili && altinda(e) !== basili) basili = null; });
    canvas.addEventListener('mousedown', (e) => {
        if (sagir) return;
        o.tik.push(basili = altinda(e));
        if (basili === 'sahne') o.sahne.push(o.nokta);
        if (basili === 'OYNA') s.want = true;
        if (s.want) canvas.requestPointerLock();
    });
    canvas.addEventListener('mouseup', (e) => {
        if (basili && altinda(e) === basili) { o.tamam.push(basili); if (basili === 'OYNA') o.git(1); }
        basili = null;
    });
    for (const tip of ['touchstart', 'touchend']) canvas.addEventListener(tip, (e) => {
        if (sagir) return;
        const r = k(), t = e.changedTouches[0], d = bul(t.clientX - r.left, t.clientY - r.top);
        o.dokun.push(tip.slice(5) + ' ' + (d ? d[0] : 'sahne'));
    });
    // Bakış ve yerdeki top. Uzunluk birimi kameranın çocuğa uzaklığı; kamera çocuğun arkasında, biraz sağında ve yukarıdadır.
    const der = Math.PI / 180, YUKARI = 0.333, SAGA = 0.128, TOPUN = 0.1;
    const kamera = () => { const a = (o.egim + 146) * 0.12 * der; return { c: Math.cos(a), s: Math.sin(a), f: k().height * 0.866, p: o.yon * 0.12 * der }; };
    o.topKoy = (px, py) => {            // ekrandaki noktanın altına yerde bir top koyar
        const { c, s: n, f, p } = kamera(), dx = px - k().width / 2, dy = py - k().height / 2;
        const t = (YUKARI + n - TOPUN) / (f * n + dy * c), x = SAGA + dx * t, z = (f * c - dy * n) * t - c;
        o.top = { x: x * Math.cos(p) + z * Math.sin(p), z: z * Math.cos(p) - x * Math.sin(p) };
    };
    const nisan = () => {               // ekranın ortasından çıkan ışın topa değiyor mu
        const { c, s: n, p } = kamera(), x = o.top.x * Math.cos(p) - o.top.z * Math.sin(p) - SAGA, z = o.top.x * Math.sin(p) + o.top.z * Math.cos(p) + c;
        return Math.hypot(x, (YUKARI + n - TOPUN) * c - z * n) < 0.09;
    };
    let bekleyen = null;
    (function kare() {
        requestAnimationFrame(kare);
        if (sagir) sagir--;
        s.locked = document.pointerLockElement === canvas;
        if (s.locked) { o.yon += s.dx; o.egim = Math.min(400, o.egim + s.dy); }
        s.dx = s.dy = 0;
        if (!o.top) return;
        if (bekleyen) o.nokta = bekleyen;           // nokta bakışı bir kare geriden izler
        bekleyen = nisan() ? 'topVar' : 'sari';
    })();
    return Promise.resolve({});
}`;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['kardan-adam-bahcesi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(CANLI, (r) => r.abort());
        await context.routeWebSocket(CANLI, (ws) => ws.close());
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
const bosalt = (page) => page.evaluate(() => { for (const a of ['tik', 'tamam', 'dokun', 'sahne']) window.__oyun[a].length = 0; });

test.describe('bilgisayar', () => {
    test.use({ viewport: { width: 1366, height: 768 } });

    test('oyun masaüstü kimliğiyle açılır; menünün alt başlığı okunur kutuda, "Nasıl Oynanır?"a binmez', async ({ page }) => {
        await ac(page);
        expect(await oyunda(page, 'kimlik')).not.toMatch(/Mobile/);
        const ipucu = page.locator('#ipucu');
        await expect(ipucu).toHaveText('Kar topu yuvarla, kardan adamını kur ve süsle!');
        await expect(ipucu).toBeVisible();
        const k = await ipucu.boundingBox(), b = Math.sqrt(1366 * 768) / 1440;
        expect(k.x + k.width, 'sağdaki tuş listesi').toBeLessThan(1366 - 608 * b);
        await git(page, 1);
        await expect(ipucu, 'farede aşama ipucunu oyun kendi yazar').toBeHidden();
    });

    test('OYNA! sıradan bir fare tıkıyla açılır (düğmenin ortası değil, çabuk değil)', async ({ page }) => {
        await ac(page);
        const oyna = await yer(page, 'OYNA');
        await page.mouse.move(oyna.x + oyna.en * 0.2, oyna.y + oyna.boy * 0.7, { steps: 4 });
        await page.waitForTimeout(100);
        await page.mouse.down();
        await page.waitForTimeout(400);
        expect(await oyunda(page, 'ekran'), 'oyun bırakınca başlar').toBe('menu');
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'ekran')).toBe(1);
    });

    test('kurarken imlecin gösterdiği top alınır: nokta başka yerdeyken de', async ({ page }) => {
        await ac(page);
        await git(page, 2);
        const k = await page.locator('#unity-canvas').boundingBox();
        for (const [x, y] of [[0.35, 0.75], [0.7, 0.6], [0.5, 0.42], [0.2, 0.7]]) {
            await page.evaluate(() => { window.__oyun.top = null; window.__oyun.nokta = 'sari'; });
            await page.mouse.move(k.x + k.width * x, k.y + k.height * y, { steps: 5 });
            await expect.poll(() => page.evaluate((h) => Math.abs(window.__oyun.egim - h), 400 - (1 - y) * 720)).toBeLessThan(3);
            await page.evaluate(([px, py]) => window.__oyun.topKoy(px, py), [k.width * x, k.height * y]);
            await page.waitForTimeout(100);
            expect(await oyunda(page, 'nokta'), `${x},${y}: nokta topta değil`).toBe('sari');
            await bosalt(page);
            await page.mouse.down();
            await page.mouse.up();
            await expect.poll(() => oyunda(page, 'sahne'), `${x},${y}`).toEqual(['topVar']);
            await expect.poll(() => oyunda(page, 'tamam')).toEqual(['sahne']);
            await expect(page.locator('#yaklas'), 'alınan topta "yaklaş" sözü kalmaz').toBeHidden();
        }
    });

    test('kurarken boş yere kısa tık yeni top çıkarmaz ve bakış yerine döner; basılı tutmak yuvarlar', async ({ page }) => {
        await ac(page);
        await git(page, 2, { nokta: 'sari' });
        const k = await page.locator('#unity-canvas').boundingBox();
        await page.mouse.move(k.x + k.width * 0.4, k.y + k.height * 0.7, { steps: 5 });
        await expect.poll(() => oyunda(page, 'egim')).toBeGreaterThan(180);
        await page.waitForTimeout(300);
        const bakis = () => page.evaluate(() => [window.__oyun.yon, window.__oyun.egim]);
        const once = await bakis();
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(async () => String(await bakis()), 'arıyor').not.toBe(String(once));
        await expect.poll(async () => String(await bakis())).toBe(String(once));
        await page.waitForTimeout(300);
        expect(await oyunda(page, 'tik')).toEqual([]);
        await page.mouse.down();
        await expect.poll(() => oyunda(page, 'sahne'), 'basılı tutuyor: yeni kar topu').toEqual(['sari']);
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'tamam')).toEqual(['sahne']);
        // Yürürken tık bekletilmez
        await bosalt(page);
        await page.keyboard.down('ArrowUp');
        await page.mouse.down();
        await page.mouse.up();
        expect(await oyunda(page, 'sahne')).toEqual(['sari']);
        await page.keyboard.up('ArrowUp');
    });

    test('bakarken tık yalnız oyuna gider: Ses düğmesinin üstünde top alınır, ses kapanmaz', async ({ page }) => {
        await ac(page);
        await git(page, 2, { nokta: 'topVar' });
        const ses = await yer(page, 'SES');
        await page.mouse.move(ses.ox, ses.oy, { steps: 5 });
        await page.waitForTimeout(500);
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'tamam'), 'oyun imleci ortada görür').toEqual(['sahne']);
        expect(await oyunda(page, 'dokun')).toEqual([]);
        // Elinde top varken (beyaz nokta + "Yere bırak") de tık oyunundur
        await git(page, 2, { nokta: 'beyaz', yazi: 'lacivert' });
        await page.waitForTimeout(500);
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'tamam')).toEqual(['sahne', 'sahne']);
    });

    test('uzaktaki topa tıklayınca "yaklaş" denir, yeni top çıkmaz; eldeki topu bırakan tıkta denmez', async ({ page }) => {
        await ac(page);
        const k = await page.locator('#unity-canvas').boundingBox(), soz = page.locator('#yaklas');
        // Nokta topu hiç görmez: yere bakıyor (sarı) ya da ileriye (beyaz, yazısız)
        for (const [nokta, x, y] of [['sari', 0.45, 0.6], ['beyaz', 0.02, 0.05]]) {
            await git(page, 2, { nokta, yazi: '' });
            await expect(page.locator('#ipucu')).toBeHidden();
            const px = k.x + k.width * x, py = k.y + k.height * y;
            await page.mouse.move(px, py, { steps: 5 });
            await expect(soz).toBeHidden();
            await page.mouse.down();
            await page.mouse.up();
            await expect(soz, nokta).toBeVisible();
            await expect(soz).toHaveText('Topa biraz yaklaş, sonra tıkla!');
            const s = await soz.boundingBox();
            expect(s.x >= k.x && s.x + s.width <= k.x + k.width && s.y >= k.y, `${nokta}: söz ekranda ${JSON.stringify(s)}`).toBe(true);
            if (nokta === 'sari') expect(s.y + s.height, 'söz imlecin üstünde, topu örtmez').toBeLessThan(py - 10);
            expect(await oyunda(page, 'tik'), `${nokta}: tık oyuna gitmez`).toEqual([]);
            await expect(soz, 'kendiliğinden kalkar').toBeHidden();
        }
        // Eldeki topu yere bırakan tık uzak top sayılmaz
        await git(page, 2, { nokta: 'beyaz', yazi: 'lacivert' });
        await page.mouse.move(k.x + k.width * 0.5, k.y + k.height * 0.6, { steps: 5 });
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'tamam')).toEqual(['sahne']);
        await expect(soz).toBeHidden();
    });

    test('elde top varken Ses düğmesi: tıkın oyunda işi yoksa ("Bir topun üstüne bak") basılır', async ({ page }) => {
        await ac(page);
        await git(page, 2, { nokta: 'beyaz', yazi: 'eflatun' });
        const ses = await yer(page, 'SES');
        await page.mouse.move(ses.ox, ses.oy, { steps: 5 });
        await expect.poll(() => page.evaluate(() => document.getElementById('unity-canvas').style.cursor)).toBe('pointer');
        await page.mouse.down();
        await page.mouse.up();
        await expect.poll(() => oyunda(page, 'dokun')).toEqual(['start SES', 'end SES']);
        expect(await oyunda(page, 'tik'), 'eldeki top düşmez').toEqual([]);
    });

    test('menüde Enter "OYNA!"ya basar: site içinde, hiç tıklamadan; oyunda bir şey yapmaz', async ({ page }) => {
        await page.goto('/?oyun=kardan-adam-bahcesi');
        const f = await (await page.waitForSelector('#game-area iframe')).contentFrame();
        await f.waitForFunction(() => window.unityInstance);
        await expect(f.locator('#ipucu'), 'menü okundu').toBeVisible();
        await page.keyboard.press('Enter');
        await expect.poll(() => oyunda(f, 'ekran')).toBe(1);
        expect(await oyunda(f, 'tamam')).toEqual(['OYNA']);
        await expect(f.locator('#ipucu')).toBeHidden();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(400);
        expect(await oyunda(f, 'tik')).toEqual(['OYNA']);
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

    test('Temizle sorar: Hayır hiçbir şey silmez, sonra Evet siler; klavyeyle de yanıtlanır', async ({ page }) => {
        await ac(page);
        await expect(page.locator('#ipucu')).toBeVisible();
        await git(page, 3);
        await expect(page.locator('#ipucu'), 'süsleme ekranı okundu').toBeHidden();
        const t = await yer(page, 'TEMIZLE'), soru = page.locator('#temizle-sor');
        const bas = async () => {
            await expect.poll(async () => { if (!await soru.isVisible()) await page.mouse.click(t.ox, t.oy); return soru.isVisible(); }).toBe(true);
        };
        await page.mouse.click(t.ox, t.oy);
        await expect(soru).toBeVisible();
        expect(await oyunda(page, 'tik'), 'tık oyuna gitmez').toEqual([]);
        await page.locator('#temizle-kalsin').click();
        await expect(soru).toBeHidden();
        expect(await oyunda(page, 'tik')).toEqual([]);

        // Oyun, odak ona döndükten sonraki karelerde girişi saymaz; çocuk da tıklar tıklamaz fareyi çeker
        await bas();
        await page.locator('#temizle-evet').click();
        await page.mouse.move(300, 300, { steps: 12 });
        await expect.poll(() => oyunda(page, 'tamam'), 'süsler silindi').toEqual(['TEMIZLE']);
        await bosalt(page);

        await bas();
        await expect(page.locator('#temizle-kalsin'), 'ilk düğme güvenli olan').toBeFocused();
        await page.keyboard.press('Escape');
        await expect(soru).toBeHidden();
        await bas();
        await page.keyboard.press('Tab');
        await expect(page.locator('#temizle-evet')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(soru).toBeHidden();
        await expect.poll(() => oyunda(page, 'tamam')).toEqual(['TEMIZLE']);
        // Öteki süsleme düğmeleri sormaz
        await page.waitForTimeout(200);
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
            await expect.poll(() => oyunda(page, 'dokun'), `${ad} kenarının ${Math.round(pay - 1)} px dışı`).toEqual([`start ${ad}`, `end ${ad}`]);
        }
        await git(page, 1);
        await page.waitForTimeout(400);
        await bosalt(page);
        await page.touchscreen.tap(422, 250);
        await expect.poll(() => oyunda(page, 'dokun')).toEqual(['start sahne', 'end sahne']);
    });

    test('menüde oynanış kartı: oyununkini örter, yazısı en az 14 px, hiçbir şeye binmez', async ({ page }) => {
        // Oyunun kartı 844x390, 568x320 ve 1024x768'lik ekran resimlerinden ölçüldü (tuvalin içinde: sol, üst, sağ, alt)
        for (const [w, h, kart] of [[828, 328, [608, 85, 810, 272]], [552, 258, [392, 72, 539, 207]], [992, 558, [677, 166, 966, 434]], [651, 313, null], [724, 298, null]]) {
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            const nasil = page.locator('#nasil');
            await expect(nasil).toBeVisible();
            await expect.poll(async () => { const r = await nasil.boundingBox(); return r.y + r.height <= h; }).toBe(true);
            for (const aralik of ['normal', '0.02em', '0.08em', '0.14em']) {                 // yazı tipi cihaza göre değişir: Linux ve Android'de harfler daha geniş
                await page.evaluate((a) => { document.body.style.letterSpacing = a; }, aralik);
                await page.waitForTimeout(600);
                const r = await nasil.boundingBox(), ad = `${w}x${h} ${aralik}`, oyna = await yer(page, 'OYNA');
                if (kart) expect(r.x <= kart[0] && r.y <= kart[1] && r.x + r.width >= kart[2] && r.y + r.height >= kart[3], `${ad}: oyunun kartı görünmez ${JSON.stringify(r)}`).toBe(true);
                expect(r.x + r.width, `${ad} sağ`).toBeLessThanOrEqual(w);
                expect(r.y, `${ad} üst`).toBeGreaterThanOrEqual(0);
                expect(r.x >= oyna.x + oyna.en || r.y + r.height <= oyna.y, `${ad}: OYNA! açıkta`).toBe(true);
                const alt = page.locator('#ipucu');
                if (w > 800 && !/0\.[01][48]/.test(aralik)) await expect(alt, `${ad}: alt başlık yazıyor`).toBeVisible();   // çok geniş harfte bilerek gizlenir
                if (await alt.isVisible()) { const a = await alt.boundingBox(); expect(a.x + a.width <= r.x || a.y + a.height <= r.y, `${ad}: alt başlık açıkta`).toBe(true); }
                const kotu = await nasil.evaluate((n) => {
                    const K = n.getBoundingClientRect(), L = [];
                    for (const e of n.querySelectorAll('h2, p, b')) {
                        if (!e.offsetHeight) continue;
                        const c = document.createRange();
                        c.selectNodeContents(e);
                        const t = c.getBoundingClientRect();
                        if (parseFloat(getComputedStyle(e).fontSize) < 14) L.push('küçük: ' + e.textContent);
                        if (t.left < K.left + 4 || t.right > K.right - 4 || t.top < K.top || t.bottom > K.bottom) L.push('taşıyor: ' + e.textContent);
                    }
                    return L;
                });
                expect(kotu, ad).toEqual([]);
            }
            await git(page, 1);
            await expect(nasil, 'oyunda kalkar').toBeHidden();
        }
    });

    test('Temizle telefonda da sorar; soruyu açan parmak yanıta basmaz', async ({ page }) => {
        await ac(page);
        await expect(page.locator('#ipucu')).toHaveText(/^Kar topu yuvarla/);
        await git(page, 3);
        await expect(page.locator('#ipucu'), 'süsleme ekranı okundu').toHaveText('');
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
