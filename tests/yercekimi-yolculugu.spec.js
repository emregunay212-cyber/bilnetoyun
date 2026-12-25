/* ============================================
   Yerçekimi Yolculuğu — sayfa katmanı (games/yercekimi-yolculugu/boot.js): yön girişi, mola, gezegen kartı, seviye, kayıt, ses.
   Unity derlemesi (15 MB + WebGL) CI'da açılmaz: loader yerine oyunun taklidi konur. Taklit, gerçeği gibi window'da ok tuşlarını dinler,
   "[Yerçekimi] …" satırlarını yazar, StartLevel'ı bilir. Taklidin gerçeğe uyduğunu en alttaki "gerçek derleme" testi (yalnız yerelde, GERCEK=1) ve
   tests/yercekimi-yolculugu-motor.mjs denetler.
   Çalıştırma: npx playwright test tests/yercekimi-yolculugu.spec.js · yeni Build/ gelince: GERCEK=1 npx playwright test tests/yercekimi-yolculugu.spec.js -g "gerçek derleme"
   ============================================ */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { seedGuest, PROGRESS_KEY } = require('./helpers/guest-seed');

const SLUG = 'yercekimi-yolculugu', KAYIT = 'yercekimi_ilerleme';

const TAKLIT = `
function createUnityInstance(canvas, ayar, ilerle) {
    const o = window.__oyun = { seviye: 0, yon: 0, dokunus: 0, dongu: true, sessiz: false, baslat: [], tuslar: [],
        yaz(s) { console.log('[Yerçekimi] ' + s + '\\nUnityEngine.Debug:Log(Object)'); },     // gerçeği gibi: ayar.print'ten geçmez
        carp(ad) { o.yaz('Çarpma: ' + ad); }, kazan() { o.yaz('Seviye ' + o.seviye + ' kazanıldı'); }, saat: () => performance.now(), gun: () => Date.now() };
    const Y = { ArrowLeft: -1, ArrowRight: 1 };
    window.addEventListener('keydown', (e) => { o.tuslar.push(e.key); if (e.key === 'm') o.sessiz = !o.sessiz; if (Y[e.key]) o.yon = Y[e.key]; });
    window.addEventListener('keyup', (e) => { if (Y[e.key] === o.yon) o.yon = 0; });
    ['mousedown', 'touchstart', 'touchmove', 'touchend'].forEach((t) => canvas.addEventListener(t, () => { o.dokunus += 1; }));
    o.ses = new AudioContext();
    if (ilerle) ilerle(1);
    // Bellek taklidi: köprü (kopru.js) gelen gezegeni buradan okur; gelen(no, yan, çekim), no < 0 → gezegen yok
    const B = new Uint32Array(8192), F = new Float32Array(B.buffer);
    F.set([3.4, 1, 0.6, 1, 5, 0.4], 600); B.set([8000, 8040, 0, 0, 0, 0, 0], 606); B[616] = 4000; F.set([1.6, 7.5, 3.6], 640); B[1002] = 4400; B[1104] = 4800; B[1202] = 5200;
    o.gelen = (no, yan, cekim, gecen) => { B[1003] = no < 0 ? 0 : 1; F[1203] = F[1305] = 0.9; B[1204] = no; F[1306] = yan; F[611] = cekim; B[610] = gecen; };
    o.okUzak = () => F[641];
    const u = { Module: { HEAPU32: B, pauseMainLoop() { o.dongu = false; }, resumeMainLoop() { o.dongu = true; } },
        SendMessage(ad, is, n) { o.baslat.push([ad, is, n]); kur(n + 1); } };
    // Gerçeği gibi: tuvalin çizim boyu her karede ekrandaki boyuna eşitlenir; oran değişirse Unity bölümü baştan kurar ("hazır" satırı yeniden gelir)
    let oran = 0;
    const kur = (n) => { o.seviye = n; oran = canvas.width / canvas.height; o.yaz('Seviye ' + n + ' hazır: ' + (1 + 2 * n) + ' gezegen'); };
    (function kare() {
        requestAnimationFrame(kare);
        if (!o.dongu) return;
        const w = canvas.clientWidth, h = canvas.clientHeight;                 // ikisi birlikte okunur: biri yazılınca tuvalin kendi oranı değişir
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        if (o.seviye && Math.abs(canvas.width / canvas.height - oran) > 0.02) kur(o.seviye);
    })();
    // Sahne kimi zaman örnek verildikten sonra, açılış logosu bitince başlar (gecSahne: test başlatır)
    const sahne = o.sahne = () => kur(1);
    return new Promise((r) => setTimeout(() => { if (!window.__gecSahne) sahne(); r(u); }, 50));
}`;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [SLUG]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app|googleapis\.com/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (w) => w.close());
        await context.route(/yercekimi-yolculugu\.loader\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: TAKLIT }));
        // Konuşma: söylenen sözler listelenir, tek ses Türkçe
        await context.addInitScript(() => {
            window.__soz = [];
            const ses = [{ lang: 'tr-TR', name: 'Türkçe' }];
            window.__sesler = (v) => { ses.length = 0; ses.push(...v); };
            Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => ses.slice(), cancel() {},
                speak: (s) => { if (window.__okumaIzni && !window.__okumaIzni()) return; if (s.text) window.__soz.push(s.text); } } });      // boş söz yalnız izin açar
            window.SpeechSynthesisUtterance = function (m) { this.text = m; };
            // Windows'taki Playwright WebKit'inde Web Audio yok (gerçek Safari'de var): durumunu taşıyan bir taklit
            if (!window.AudioContext) window.AudioContext = class { constructor() { this.state = 'running'; } async suspend() { this.state = 'suspended'; } async resume() { this.state = 'running'; } };
        });
        await use(context);
    },
    page: async ({ page }, use) => {
        const hata = [];
        page.on('pageerror', (e) => hata.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|firebase/i.test(m.text())) hata.push(m.text()); });
        await use(page);
        expect(hata, 'konsol hatası yok').toEqual([]);
    },
});

const durum = (f) => expect.poll(() => f.evaluate(() => document.body.dataset.durum + ' ' + document.body.dataset.seviye));
const yon = (f, mesaj) => expect.poll(() => f.evaluate(() => window.__oyun.yon), { message: mesaj });
const oyun = (f, is) => f.evaluate(is);

/** Oyunun kendi sayfasını tek başına açar */
async function ac(page, kayit) {
    if (kayit) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KAYIT, kayit]);
    await page.goto(`/games/${SLUG}/index.html`);
    await expect(page.locator('#yy-yukleme')).toBeHidden();
    return page;
}
/** Pencere değiştikten sonra oyun yeni boya oturur (oran değişirse bölüm yeniden kurulur) */
const otursun = (p, w, h) => expect.poll(() => p.evaluate(() => { const c = document.getElementById('unity-canvas'); return [innerWidth, c.width, innerHeight, c.height]; }), { message: `${w}x${h}` }).toEqual([w, w, h, h]);
/** Gerçek parmak olayları (CDP yok: WebKit'te de çalışsın) — hedef noktadaki öğeye gider */
const parmak = (p, tur, id, x, y) => p.evaluate(([tur, id, x, y]) => {
    const h = tur === 'pointerdown' ? document.elementFromPoint(x, y) : window.__hedef && window.__hedef[id] || document.body;
    (window.__hedef = window.__hedef || {})[id] = h;
    h.dispatchEvent(new PointerEvent(tur, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 }));
}, [tur, id, x, y]);

test.describe('uçuş', () => {
    test('Enter, boşluk ve yukarı ok başlatır; yön tuşları oyuna gider; Enter uçuşu baştan başlatmaz', async ({ page }) => {
        await ac(page);
        for (const t of ['Enter', ' ', 'ArrowUp']) {
            await durum(page).toBe('hazir 1');
            await page.keyboard.press(t);
            await durum(page).toBe('oyun 1');
            await yon(page, t + ' roketi bir yana sürüklemez').toBe(0);
            const once = await oyun(page, () => window.__oyun.baslat.length);
            await page.keyboard.press('Enter');
            await page.waitForTimeout(150);
            expect(await oyun(page, () => window.__oyun.baslat.length), 'uçarken Enter yeniden başlatmaz').toBe(once);
            await durum(page).toBe('oyun 1');
            await page.keyboard.press('r');
        }
        await page.keyboard.down('ArrowRight');
        await yon(page).toBe(1);
        await page.keyboard.down('a');
        await yon(page, 'son basan kazanır').toBe(-1);
        await page.keyboard.up('a');
        await yon(page).toBe(1);
        await page.keyboard.up('ArrowRight');
        await yon(page).toBe(0);
    });

    test('duran parmak roketi kilitlemez, üst şeritteki parmak başlatmayı engellemez', async ({ page }) => {
        await ac(page);
        const { width: w, height: h } = page.viewportSize();
        await parmak(page, 'pointerdown', 1, w * 0.4, 12);              // gösterge şeridinde duran parmak
        await page.waitForTimeout(200);
        await durum(page).toBe('hazir 1');
        await parmak(page, 'pointerdown', 2, w * 0.8, h * 0.7);
        await durum(page).toBe('oyun 1');
        await yon(page).toBe(1);
        await page.waitForTimeout(1700);                                // artık tableti tutan bir başparmak
        await parmak(page, 'pointerdown', 3, w * 0.2, h * 0.7);
        await yon(page, 'duran parmak sağdayken sol çalışır').toBe(-1);
        await parmak(page, 'pointerup', 3, w * 0.2, h * 0.7);
        await yon(page, 'duran parmak roketi geri çekmez').toBe(0);
        await parmak(page, 'pointerdown', 4, w * 0.9, h * 0.7);
        await yon(page).toBe(1);
        await parmak(page, 'pointercancel', 4, w * 0.9, h * 0.7);
        await yon(page).toBe(0);
        expect(await oyun(page, () => window.__oyun.dokunus), 'oyun dokunuşu doğrudan görmez').toBe(0);
    });

    test('fareyle basılı tutmak uçurur, sağ tuş bir şey yapmaz', async ({ page }) => {
        await ac(page);
        const { width: w, height: h } = page.viewportSize();
        await page.mouse.move(w * 0.8, h * 0.7);
        await page.mouse.down({ button: 'right' });
        await page.mouse.up({ button: 'right' });
        await durum(page).toBe('hazir 1');
        await page.mouse.down();
        await yon(page).toBe(1);
        await page.mouse.move(w * 0.2, h * 0.7);
        await yon(page, 'kayan parmak yönü değiştirir').toBe(-1);
        await page.mouse.up();
        await yon(page).toBe(0);
    });
});

test.describe('tuval', () => {
    // Bir an doğru görünüp sonra büyümesin: birkaç kare beklenir
    const boy = (page) => page.evaluate(async () => {
        for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
        const k = document.getElementById('unity-canvas').getBoundingClientRect();
        return [Math.round(k.top), Math.round(k.width) - innerWidth, Math.round(k.height) - innerHeight];
    });
    for (const [w, h] of [[1334, 540], [828, 328], [2400, 1130], [358, 518]]) {
        test(`${w}x${h} penceresinde çerçeve kadardır; ilk basış uçurur, bölümü yeniden kurdurmaz`, async ({ page }) => {
            let kurulan = 0;
            page.on('console', (m) => { if (/Seviye \d hazır/.test(m.text())) kurulan += 1; });
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            await durum(page).toBe('hazir 1');
            expect(await boy(page), 'açılış').toEqual([0, 0, 0]);
            const once = kurulan;
            await page.keyboard.press('ArrowRight');
            await durum(page).toBe('oyun 1');
            expect(await boy(page), 'uçuş').toEqual([0, 0, 0]);
            await durum(page).toBe('oyun 1');
            expect(kurulan, 'ilk basış bölümü yeniden kurdurmaz').toBe(once);
        });
    }
    test('ekran dönünce de çerçeve kadardır: açılış ekranında, kazandıktan sonra', async ({ page }) => {
        await page.setViewportSize({ width: 358, height: 518 });
        await ac(page);
        await durum(page).toBe('hazir 1');
        await page.setViewportSize({ width: 828, height: 328 });        // "Hadi uçalım!" ekranında telefon yan çevrilir
        await otursun(page, 828, 328);
        expect(await boy(page)).toEqual([0, 0, 0]);
        await page.keyboard.press('Enter');
        await durum(page).toBe('oyun 1');
        await page.setViewportSize({ width: 358, height: 518 });        // uçarken döndü: kendi oranında sürer, sonraki bölüm ekranı doldurur
        await durum(page).toBe('mola 1');
        await page.keyboard.press('Enter');
        await durum(page).toBe('oyun 1');
        await oyun(page, () => window.__oyun.kazan());
        await durum(page).toBe('kazandi 1');
        await page.waitForTimeout(950);
        await page.keyboard.press('Enter');
        await durum(page).toBe('hazir 2');
        await otursun(page, 358, 518);
        expect(await boy(page)).toEqual([0, 0, 0]);
    });
});

test.describe('gelen gezegen (eski derleme)', () => {
    test('adı ve geldiği yan görünür, okunur; oyunun ters dönen oku gizlenir; geçince adı listeye girer', async ({ page }) => {
        await ac(page);
        const gelen = page.locator('#yy-gelen');
        await expect(gelen).toBeHidden();
        await oyun(page, () => window.__oyun.gelen(4, 1, 6, 0));
        await page.keyboard.press('Enter');
        await expect(gelen).toBeVisible();
        await expect(gelen).toHaveText('Mars');
        await expect(gelen).toHaveClass('sag');
        await expect.poll(() => oyun(page, () => window.__soz)).toEqual(['Mars!']);
        const yer = () => page.evaluate(() => ['yy-gelen-ok', 'yy-gelen-resim'].map((i) => document.getElementById(i).getBoundingClientRect().x));
        let [ok, resim] = await yer();
        expect(ok, 'ok sağdan gelen gezegende sağda durur').toBeGreaterThan(resim);
        expect(await oyun(page, () => window.__oyun.okUzak())).toBe(7.5);
        await oyun(page, () => window.__oyun.gelen(4, 1, -6, 0));           // roket duvarla gezegenin arasında: oyunun oku solu gösterir
        await expect.poll(() => oyun(page, () => window.__oyun.okUzak()), { message: 'ters ok gizlenir' }).toBe(0);
        await expect(gelen, 'sayfanın oku hâlâ sağı gösterir').toHaveClass('sag');
        await oyun(page, () => window.__oyun.gelen(6, -1, -6, 1));
        await expect(gelen).toHaveText('Satürn');
        await expect(gelen).toHaveClass('sol');
        [ok, resim] = await yer();
        expect(ok).toBeLessThan(resim);
        await expect.poll(() => oyun(page, () => window.__oyun.okUzak()), { message: 'doğru ok geri gelir' }).toBe(7.5);
        await oyun(page, () => window.__oyun.gelen(-1, 0, 0, 2));
        await expect(gelen).toBeHidden();
        await oyun(page, () => window.__oyun.kazan());
        await expect(page.locator('#yy-ozet li')).toHaveText(['Mars', 'Satürn']);
    });

    test('yön yazısı üst göstergeye, düğmelere ve ekrana sığar', async ({ page }) => {
        await ac(page);
        await oyun(page, () => window.__oyun.gelen(5, -1, -6, 0));
        for (const [w, h] of [[1334, 675], [812, 342], [536, 240], [552, 212], [390, 660], [288, 442], [288, 354]]) {
            await page.setViewportSize({ width: w, height: h });
            await page.keyboard.press('1');
            await durum(page).toBe('hazir 1');
            await otursun(page, w, h);
            await page.keyboard.press('Enter');
            await durum(page).toBe('oyun 1');
            await expect(page.locator('#yy-gelen')).toBeVisible();
            await expect(page.locator('#yy-gelen')).toHaveText('Jüpiter');
            const olc = () => page.evaluate(() => {
                const r = (i) => document.getElementById(i).getBoundingClientRect(), g = r('yy-gelen'), dik = innerWidth < innerHeight * 1.1, ui = Math.min(1.6, dik ? innerWidth / 560 : innerHeight / 720);
                const biner = (a, b = g) => b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
                return { ekranda: g.left >= 0 && g.right <= innerWidth && g.top >= 0, dugme: biner(r('yy-duraklat')) || biner(r('yy-ses')) || biner(r('yy-duraklat'), r('yy-ses')),
                    gosterge: dik ? g.top < 110 * ui : g.left < 346 * ui || g.right > innerWidth - 330 * ui };
            });
            await expect.poll(olc, { message: `${w}x${h}` }).toEqual({ ekranda: true, dugme: false, gosterge: false });
        }
    });
});

test.describe('gezegen kartı', () => {
    test('çocuk kapatana kadar durur; yön tuşu kapatmaz; Oku yeniden okur, Bir daha dene aynı seviyeyi açar', async ({ page }) => {
        await ac(page);
        await page.keyboard.press('2');
        await durum(page).toBe('hazir 2');
        await page.keyboard.down('ArrowRight');
        await durum(page).toBe('oyun 2');
        await oyun(page, () => window.__oyun.carp('Mars'));
        await durum(page).toBe('kart 2');
        await yon(page, 'çarpınca tuş bırakılır').toBe(0);
        expect(await oyun(page, () => window.__oyun.dongu), 'oyun arkada durur').toBe(false);
        await expect(page.locator('#yy-kart-ad')).toHaveText('Mars');
        await expect(page.locator('#yy-kart-bilgi li')).toHaveText(['Kızıl gezegen.', 'Toprağı pas renginde, kırmızı.']);
        await expect(page.locator('#yy-kart-resim')).toHaveJSProperty('complete', true);
        await expect.poll(() => oyun(page, () => window.__soz)).toEqual(['Bu Mars. Kızıl gezegen. Toprağı pas renginde, kırmızı.']);

        await page.waitForTimeout(2600);                                // eski sürüm 2,2 sn sonra ilk yön basışında kapanıyordu
        await page.keyboard.up('ArrowRight');
        for (const t of ['ArrowRight', 'ArrowLeft', 'a', 'd']) await page.keyboard.press(t);
        await parmak(page, 'pointerdown', 1, 30, 300);
        await parmak(page, 'pointerup', 1, 30, 300);
        await durum(page).toBe('kart 2');

        await page.locator('#yy-oku').click();
        await expect.poll(() => oyun(page, () => window.__soz.length), { message: 'Oku yeniden okur' }).toBe(2);
        await durum(page).toBe('kart 2');
        const once = await oyun(page, () => window.__oyun.baslat.length);
        await page.locator('#yy-tekrar').click();
        await durum(page).toBe('hazir 2');
        expect(await oyun(page, () => window.__oyun.baslat.slice(-1)[0])).toEqual(['Oyun Yöneticisi', 'StartLevel', 1]);
        expect(await oyun(page, () => window.__oyun.baslat.length)).toBe(once + 1);
        expect(await oyun(page, () => window.__oyun.dongu)).toBe(true);
    });

    test('çarpmanın dumanı yeni uçuşa taşınmaz: bölüm kartın arkasında kurulur, saat ileri sarılınca kart kalkar', async ({ page }) => {
        await ac(page);
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.carp('Mars'));
        await durum(page).toBe('kart 1');
        const t1 = await oyun(page, () => {
            window.__iz = [];
            (function kare() { window.__iz.push([window.__oyun.baslat.length, window.__oyun.saat(), !document.getElementById('yy-kart').hidden]); requestAnimationFrame(kare); })();
            return window.__oyun.saat();
        });
        await page.waitForTimeout(700);                                 // kart ilk anda basışı saymaz
        await page.locator('#yy-tekrar').click();
        await durum(page).toBe('hazir 1');
        const iz = await oyun(page, () => window.__iz), ilk = iz.find((k) => k[0] === 1 && !k[2]);
        expect(iz.some((k) => k[0] === 1 && k[2]), 'bölüm kart dururken kuruldu').toBe(true);
        expect(ilk[1] - t1, 'kart kalkınca en uzun duman (1,5 sn) sönmüş').toBeGreaterThan(1700);
        expect(await oyun(page, () => window.__oyun.baslat.length)).toBe(1);
    });

    test('çarpma anına denk gelen Enter kartı kapatmaz, sonraki kapatır', async ({ page }) => {
        await ac(page);
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.carp('Ay'));
        await page.keyboard.press('Enter');
        await page.waitForTimeout(150);
        await durum(page).toBe('kart 1');
        await page.waitForTimeout(700);
        await expect(page.locator('#yy-tekrar'), 'klavyeyle oynayan odağı görür').toHaveCSS('outline-style', 'solid');
        await page.keyboard.press('Enter');
        await durum(page).toBe('hazir 1');
        const { width: w, height: h } = page.viewportSize();
        await parmak(page, 'pointerdown', 1, w * 0.8, h * 0.7);
        await parmak(page, 'pointerup', 1, w * 0.8, h * 0.7);
        await oyun(page, () => window.__oyun.carp('Ay'));
        await durum(page).toBe('kart 1');
        await expect(page.locator('#yy-tekrar'), 'parmakla oynayan çerçeve görmez').toHaveCSS('outline-style', 'none');
    });

    test('basılı unutulan Enter ya da boşluk kartı kapatmaz; bırakıp yeniden basınca kapanır', async ({ page }) => {
        await ac(page);
        for (const t of ['Enter', ' ']) {
            await durum(page).toBe('hazir 1');
            await page.keyboard.down(t);
            await durum(page).toBe('oyun 1');
            await oyun(page, () => window.__oyun.carp('Mars'));
            await durum(page).toBe('kart 1');
            await expect(page.locator('#yy-tekrar')).toBeFocused();
            for (let i = 0; i < 30; i++) { await page.keyboard.down(t); await page.waitForTimeout(35); }     // tuş yinelemesi, 1 sn'den uzun
            await page.keyboard.up(t);
            await page.waitForTimeout(100);
            await durum(page).toBe('kart 1');
            await page.keyboard.press(t);
        }
        await durum(page).toBe('hazir 1');
    });

    test('Türkçe ses yoksa Oku düğmesi görünmez, yabancı ses okumaz', async ({ page }) => {
        await ac(page);
        await oyun(page, () => window.__sesler([{ lang: 'en-US', name: 'English' }]));
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.carp('Satürn'));
        await durum(page).toBe('kart 1');
        await page.waitForTimeout(1000);
        await expect(page.locator('#yy-oku')).toBeHidden();
        expect(await oyun(page, () => window.__soz)).toEqual([]);
    });

    test('kart ve mola her ekrana sığar; düğmeler en az 44, yazılar en az 14 piksel', async ({ page }) => {
        await ac(page, { acik: 6, son: 1 });
        for (const [w, h] of [[2400, 1130], [1334, 540], [812, 342], [536, 240], [390, 660], [358, 518], [288, 354], [768, 900]]) {
            await page.setViewportSize({ width: w, height: h });
            await page.keyboard.press('1');
            await durum(page).toBe('hazir 1');
            await otursun(page, w, h);
            // Aynı yazıyı Linux ve Android biraz geniş çizer: ikinci ölçüm .02em aralıkla
            const olc = (kok) => page.evaluate((kok) => {
              const r = [];
              for (const aralik of ['0', '.02em']) {
                document.querySelectorAll(kok + ' *').forEach((e) => { e.style.letterSpacing = aralik; });
                const W = innerWidth, H = innerHeight;
                document.querySelectorAll(kok + ' button, ' + kok + ' h2, ' + kok + ' li, ' + kok + ' p, ' + kok + ' button span').forEach((e) => {
                    const k = e.getBoundingClientRect();
                    if (!k.width || e.id === 'yy-duyuru') return;            // duyuru yalnız ekran okuyucuya
                    if (k.left < -0.5 || k.top < -0.5 || k.right > W + 0.5 || k.bottom > H + 0.5) r.push('taştı ' + (e.id || e.textContent));
                    if (e.tagName === 'BUTTON' && (k.width < 44 || k.height < 44)) r.push('küçük düğme ' + (e.id || e.textContent));
                    if (parseFloat(getComputedStyle(e).fontSize) < 14) r.push('küçük yazı ' + e.textContent);
                    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) r.push('kesik yazı ' + e.textContent);
                });
              }
              return r;
            }, kok);
            expect(await olc('#yy-kap'), `açılış ${w}x${h}`).toEqual([]);
            await page.keyboard.press('Enter');
            await durum(page).toBe('oyun 1');
            expect(await olc('#yy-kap'), `uçuş ${w}x${h}`).toEqual([]);
            await page.keyboard.press('p');
            await durum(page).toBe('mola 1');
            expect(await olc('#yy-mola'), `mola ${w}x${h}`).toEqual([]);
            await page.keyboard.press('1');
            await durum(page).toBe('hazir 1');
            await page.keyboard.press('Enter');
            await oyun(page, () => window.__oyun.carp('Neptün'));
            await durum(page).toBe('kart 1');
            await page.waitForTimeout(60);
            expect(await olc('#yy-kart'), `kart ${w}x${h}`).toEqual([]);
        }
    });
});

test.describe('mola', () => {
    test('P ve düğme durdurur, oyunun saati donar; Devam 3-2-1 sayar, kaldığı yerden sürer', async ({ page }) => {
        await ac(page);
        await page.keyboard.press('Enter');
        await page.keyboard.press('p');
        await durum(page).toBe('mola 1');
        expect(await oyun(page, () => window.__oyun.dongu)).toBe(false);
        const t1 = await oyun(page, () => window.__oyun.saat()), g1 = await oyun(page, () => window.__oyun.gun());
        await page.waitForTimeout(600);
        const t2 = await oyun(page, () => window.__oyun.saat());
        expect(t2, 'molada saat ilerlemez').toBe(t1);
        expect(await oyun(page, () => window.__oyun.gun()), 'molada gün saati de ilerlemez').toBe(g1);
        await oyun(page, () => new MutationObserver(() => { if (document.body.dataset.durum === 'oyun') window.__donus = window.__oyun.saat(); }).observe(document.body, { attributes: true, attributeFilter: ['data-durum'] }));
        await page.locator('#yy-devam').click();
        await durum(page).toBe('say 1');
        await expect(page.locator('#yy-say')).toHaveText('3');
        expect(await oyun(page, () => window.__oyun.dongu), 'sayarken uçuş durur (gerçek oyunda sayarken çarpılıyordu)').toBe(false);
        await page.keyboard.down('ArrowLeft');                          // sayarken yerini alan parmak
        await durum(page).toBe('oyun 1');
        await yon(page, 'sayarken basılan yön uçuş başlayınca geçerli').toBe(-1);
        expect(await oyun(page, () => window.__oyun.dongu)).toBe(true);
        expect(await oyun(page, () => window.__donus) - t1, 'dönüşte saat atlamaz').toBeLessThan(100);
        expect(await oyun(page, () => window.__oyun.baslat.length), 'seviye baştan başlamadı').toBe(0);
        await page.keyboard.up('ArrowLeft');
        await page.locator('#yy-duraklat').click();
        await durum(page).toBe('mola 1');
        await page.locator('#yy-bastan').click();
        await durum(page).toBe('hazir 1');
        expect(await oyun(page, () => window.__oyun.baslat.length)).toBe(1);
    });

    test('ekran dönünce ve pencere odağı gidince mola; bölüm baştan başlamaz, uçuş kendi oranında kalır', async ({ page }) => {
        await page.setViewportSize({ width: 844, height: 390 });
        await ac(page);
        await page.keyboard.press('Enter');
        await durum(page).toBe('oyun 1');
        await page.setViewportSize({ width: 390, height: 700 });
        await durum(page).toBe('mola 1');
        const k = await page.locator('#unity-canvas').boundingBox();
        expect(Math.abs(k.width / k.height - 844 / 390), 'tuvalin oranı değişmedi: Unity bölümü baştan başlatmaz').toBeLessThan(0.02);
        expect(k.width).toBeLessThanOrEqual(390.5);
        await page.locator('#yy-devam').click();
        await durum(page).toBe('oyun 1');
        expect(await oyun(page, () => window.__oyun.baslat.length)).toBe(0);
        await page.keyboard.press('r');                                 // yeni uçuş yeni ekranı doldurur
        await durum(page).toBe('hazir 1');
        await otursun(page, 390, 700);
        const y = await page.locator('#unity-canvas').boundingBox();
        expect([Math.round(y.width), Math.round(y.height)]).toEqual([390, 700]);

        await page.keyboard.press('Enter');
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        await durum(page).toBe('mola 1');
    });

    test('dik uçuş yatay ekranda sürerken gezegenin adı duraklat düğmesine binmez', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 });
        await ac(page);
        await oyun(page, () => window.__oyun.gelen(7, 1, 6, 0));
        await page.keyboard.press('Enter');
        await expect(page.locator('#yy-gelen')).toHaveText('Uranüs');
        await page.setViewportSize({ width: 812, height: 342 });
        await durum(page).toBe('mola 1');
        await page.locator('#yy-devam').click();
        await durum(page).toBe('oyun 1');
        const [a, b] = await page.evaluate(() => ['yy-gelen', 'yy-duraklat'].map((i) => document.getElementById(i).getBoundingClientRect()).map((r) => [r.left, r.right]));
        expect(a[1]).toBeLessThanOrEqual(b[0]);
        expect(a[0]).toBeGreaterThanOrEqual(0);
    });

    test('adres çubuğunun kapanması mola açmaz', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 640 });
        await ac(page);
        await page.keyboard.press('Enter');
        await page.setViewportSize({ width: 390, height: 700 });
        await page.waitForTimeout(200);
        await durum(page).toBe('oyun 1');
    });
});

test('geçilen gezegenlerin listesi her ekranda boş yerdedir: göstergeye, yazıya, rokete, düğmelere binmez; oyun bitince de görünür', async ({ page }) => {
    test.setTimeout(90000);
    const AD = ['Merkür', 'Venüs', 'Dünya', 'Ay', 'Mars', 'Jüpiter', 'Satürn', 'Uranüs', 'Neptün'];
    const kusur = [];
    await ac(page, { acik: 6, son: 1 });
    // Tuvaldekilerin yeri GameManager.OnGUI'den (ui: gösterge ölçeği); aynı yazıyı Linux ve Android geniş çizer: ikinci ölçüm .02em aralıkla
    const olc = (seviye) => page.evaluate((seviye) => {
        const r = [], W = innerWidth, H = innerHeight, dik = W < H * 1.1, d = Math.min(devicePixelRatio, 2), ui = Math.min(1.6, (dik ? W / 560 : H / 720) * d) / d, c = H * 0.42, son = seviye === 6;
        const bolge = dik ? { gosterge: [12 * ui, 10 * ui, W - 12 * ui, 110 * ui], roket: [0, c + 88 * ui, W, H - 179 * ui] }
            : { 'sol gösterge': [14 * ui, 12 * ui, 344 * ui, 112 * ui], 'sağ gösterge': [W - 330 * ui, 12 * ui, W - 14 * ui, 96 * ui], roket: [0, H * 0.585, W, H] };
        const en = Math.max(130, son ? 198 : (seviye + 1) * 31) * ui;
        bolge['kutlama yazısı'] = [W / 2 - en, c - (son ? 50 : 40) * ui, W / 2 + en, c + 88 * ui];
        bolge['kaynak satırı'] = [0, H - 22 * ui, W, H];
        if (son) bolge['baştan düğmesi'] = [W / 2 - 66 * ui, c + 110 * ui, W / 2 + 66 * ui, c + 242 * ui];
        if (!son) { const b = (dik ? 150 : 132) * ui, y = H - 52 * ui - b; bolge['sol düğme'] = [30 * ui, y, 30 * ui + b, y + b]; bolge['sağ düğme'] = [W - 30 * ui - b, y, W - 30 * ui, y + b]; }
        const kutu = (e) => { const k = e.getBoundingClientRect(); return [k.left, k.top, k.right, k.bottom]; };
        const biner = (a, b) => a[0] < b[2] - 0.5 && a[2] > b[0] + 0.5 && a[1] < b[3] - 0.5 && a[3] > b[1] + 0.5;
        const liste = document.getElementById('yy-ozet');
        {   // kutu 1 px dar kalıp son adı boşuna alt satıra atmasın (offsetWidth aşağı yuvarlar)
            const enCok = liste.style.maxWidth, yuk = liste.offsetHeight;
            liste.style.maxWidth = parseFloat(enCok) + 1 + 'px';
            if (liste.offsetHeight < yuk) r.push('1 px yüzünden fazladan satır');
            liste.style.maxWidth = enCok;
        }
        for (const aralik of ['0', '.02em']) {
            liste.style.letterSpacing = aralik;
            const parca = { liste: kutu(liste) };
            if (son) document.querySelectorAll('#yy-secim button').forEach((b) => { parca['seviye ' + b.textContent] = kutu(b); });
            for (const [ad, k] of Object.entries(parca)) {
                if (k[2] - k[0] < 40 || k[0] < 0 || k[1] < 0 || k[2] > W || k[3] > H) r.push(ad + ' görünmüyor ya da taştı ' + k.map(Math.round));
                Object.entries(bolge).forEach(([b, v]) => { if (biner(k, v)) r.push(ad + ' ' + k.map(Math.round) + ' üstünde: ' + b + ' ' + v.map(Math.round)); });
                if (ad !== 'liste' && biner(k, parca.liste)) r.push(ad + ' listenin üstünde');
            }
            liste.querySelectorAll('li').forEach((e) => { const a = kutu(e), k = kutu(liste); if (a[0] < k[0] || a[2] > k[2] || a[1] < k[1] || a[3] > k[3]) r.push('listeden taştı ' + e.textContent + ' ' + a.map(Math.round) + ' / ' + k.map(Math.round)); });
        }
        if (parseFloat(getComputedStyle(liste).fontSize) < 14) r.push('küçük yazı');
        return r;
    }, seviye);
    for (const [w, h] of [[2400, 1130], [1334, 675], [1334, 540], [828, 328], [784, 438], [536, 240], [736, 860], [358, 518], [288, 442], [288, 354]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const [seviye, n] of [[4, 9], [4, 3], [6, 9], [6, 3]]) {
            await page.keyboard.press(String(seviye));
            await durum(page).toBe('hazir ' + seviye);
            await otursun(page, w, h);
            await page.keyboard.press('Enter');
            await durum(page).toBe('oyun ' + seviye);
            await page.evaluate((a) => { a.forEach((g) => window.__oyun.yaz('Geçti: ' + g)); window.__oyun.kazan(); }, AD.slice(0, n));
            await durum(page).toBe((seviye === 6 ? 'bitti ' : 'kazandi ') + seviye);
            await expect(page.locator('#yy-ozet')).toBeVisible();
            await expect(page.locator('#yy-ozet li')).toHaveText(AD.slice(0, n));
            (await olc(seviye)).forEach((x) => kusur.push(`${w}x${h}, ${seviye}. seviye, ${n} gezegen: ${x}`));
        }
    }
    expect(kusur).toEqual([]);
});

test('uçarken dönen ekranda kazanınca liste ve seviye düğmeleri oyunun dışındaki boş şeritte durur', async ({ page }) => {
    await page.setViewportSize({ width: 828, height: 328 });
    await ac(page, { acik: 6, son: 6 });
    await durum(page).toBe('hazir 6');
    await page.keyboard.press('Enter');
    await durum(page).toBe('oyun 6');
    await page.setViewportSize({ width: 358, height: 518 });
    await durum(page).toBe('mola 6');
    await page.locator('#yy-devam').click();
    await durum(page).toBe('oyun 6');
    await page.evaluate(() => { ['Merkür', 'Venüs', 'Dünya', 'Mars', 'Jüpiter', 'Satürn', 'Uranüs', 'Neptün'].forEach((g) => window.__oyun.yaz('Geçti: ' + g)); window.__oyun.kazan(); });
    await durum(page).toBe('bitti 6');
    const [tuval, liste, dugme] = await page.evaluate(() => ['unity-canvas', 'yy-ozet', 'yy-secim'].map((i) => document.getElementById(i).getBoundingClientRect()).map((k) => [k.left, k.top, k.right, k.bottom]));
    expect(liste[1]).toBeGreaterThanOrEqual(tuval[3]);
    expect(liste[3]).toBeLessThanOrEqual(518);
    expect(dugme[3]).toBeLessThanOrEqual(tuval[1]);
    expect(dugme[1]).toBeGreaterThanOrEqual(0);
    [liste, dugme].forEach((k) => { expect(k[0]).toBeGreaterThanOrEqual(0); expect(k[2]).toBeLessThanOrEqual(358); });
});

test.describe('seviye ve kayıt', () => {
    test('sahne açılış logosundan sonra başlasa da kaldığı seviye açılır; logo üstünde seviye düğmesi durmaz', async ({ page }) => {
        await page.addInitScript(() => { window.__gecSahne = true; });
        await ac(page, { acik: 4, son: 3, bitti: false, sessiz: false });
        await page.keyboard.press('2');                                 // logo dururken basılan tuş ezilmiş bir istek bırakmaz
        await expect(page.locator('#yy-secim')).toBeHidden();
        expect(await oyun(page, () => window.__oyun.baslat.length)).toBe(0);
        await oyun(page, () => window.__oyun.sahne());
        await durum(page).toBe('hazir 3');
        expect(await oyun(page, () => window.__oyun.baslat)).toEqual([['Oyun Yöneticisi', 'StartLevel', 2]]);
        await oyun(page, () => window.__oyun.gelen(1, 1, 6, 0));
        await page.keyboard.press('Enter');
        await expect(page.locator('#yy-gelen'), 'köprü sahne başlayınca kurulur').toHaveText('Venüs');
    });

    test('geçilen seviye hemen kaydolur, yeniden açınca kaldığı seviyeden sürer, kilitli seviye açılmaz', async ({ page }) => {
        await ac(page);
        await expect(page.locator('#yy-secim button:not([disabled])')).toHaveCount(1);
        await page.keyboard.press('Enter');
        await oyun(page, () => { window.__oyun.yaz('Geçti: Merkür'); window.__oyun.yaz('Geçti: Venüs'); window.__oyun.kazan(); });
        await durum(page).toBe('kazandi 1');
        await expect(page.locator('#yy-ozet li')).toHaveText(['Merkür', 'Venüs']);
        expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KAYIT)).toMatchObject({ acik: 2, son: 2 });
        await page.reload();
        await durum(page).toBe('hazir 2');
        expect(await oyun(page, () => window.__oyun.baslat)).toEqual([['Oyun Yöneticisi', 'StartLevel', 1]]);
        await expect(page.locator('#yy-secim button').nth(2)).toBeDisabled();
        await page.locator('#yy-secim button').first().click();
        await durum(page).toBe('hazir 1');
    });

    test('kutlamada dokununca sonraki seviye; son seviyeden sonra dokununca baştan', async ({ page }) => {
        await ac(page, { acik: 5, son: 5 });
        const { width: w, height: h } = page.viewportSize();
        await durum(page).toBe('hazir 5');
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.kazan());
        await durum(page).toBe('kazandi 5');
        await expect(page.locator('#yy-ozet li'), 'eski derleme: göstergedeki simgelerin adları').toHaveText(['Merkür', 'Venüs', 'Dünya', 'Ay', 'Mars', 'Jüpiter', 'Satürn', 'Uranüs', 'Neptün']);
        await page.waitForTimeout(1000);
        await page.mouse.click(w * 0.5, h * 0.6);
        await durum(page).toBe('hazir 6');
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.kazan());
        await durum(page).toBe('bitti 6');
        await expect(page.locator('#yy-secim button:not([disabled])')).toHaveCount(6);
        await page.waitForTimeout(1000);
        await page.keyboard.press('Enter');
        await durum(page).toBe('hazir 1');
    });
});

test.describe('ses', () => {
    // Safari'nin kuralı: ses ve okuma ancak bir girişin İÇİNDE açılır, bir kez açılınca sonra da çalışır. Unity'nin 400 ms'lik kendi denemesi sayılmaz.
    const safari = (page) => page.addInitScript(() => {
        let giris = '', izin = false;
        ['touchend', 'pointerup', 'click', 'mousedown', 'keydown'].forEach((t) => window.addEventListener(t, (e) => { if (e.isTrusted) { giris = t; setTimeout(() => { giris = ''; }); } }, true));
        window.__okumaIzni = () => { if (giris) izin = true; return izin; };
        delete window.chrome;
        window.AudioContext = class {
            constructor() { this.state = 'suspended'; this.acildi = false; setInterval(() => { if (this.state === 'suspended') this.resume(); }, 100); }
            resume() { if (giris) this.acildi = true; if (!this.acildi) return new Promise(() => {}); this.state = 'running'; return Promise.resolve(); }
            suspend() { this.state = 'suspended'; return Promise.resolve(); }
        };
    });
    for (const [ad, bas] of [['dokunuş', (p) => p.mouse.click(700, 400)], ['tuş', (p) => p.keyboard.press('Enter')]]) test(`Safari kuralında ses ve okuma ilk girişte açılır, molada kapalı kalır: ${ad}`, async ({ page }) => {
        await safari(page);
        await ac(page);
        await durum(page).toBe('hazir 1');
        await oyun(page, () => window.__oyun.gelen(4, 1, 6, 0));
        await page.waitForTimeout(500);
        expect(await oyun(page, () => window.__oyun.ses.state), 'giriş olmadan açılmaz').toBe('suspended');
        expect(await oyun(page, () => typeof window.chrome), 'Unity müziği <audio> yerine belleğe açar').toBe('object');
        await bas(page);
        expect(await oyun(page, () => window.__oyun.ses.state)).toBe('running');
        await durum(page).toBe('oyun 1');
        await expect.poll(() => oyun(page, () => window.__soz), { message: 'gezegenin adı okunur' }).toEqual(['Mars!']);
        await page.keyboard.press('p');
        await durum(page).toBe('mola 1');
        await page.mouse.click(5, 5);                                   // panelin dışına dokunmak molada sesi açmaz
        expect(await oyun(page, () => window.__oyun.ses.state)).toBe('suspended');
        await page.locator('#yy-devam').click();
        await durum(page).toBe('oyun 1');
        await expect.poll(() => oyun(page, () => window.__oyun.ses.state)).toBe('running');
    });

    test('sitenin sesi kapalıysa oyun susar ve okumaz; site açınca açılır', async ({ page }) => {
        await page.addInitScript((k) => {
            const p = JSON.parse(localStorage.getItem(k)); p.settings.soundEnabled = false; localStorage.setItem(k, JSON.stringify(p));
        }, PROGRESS_KEY);
        await ac(page);
        await expect.poll(() => oyun(page, () => window.__oyun.sessiz)).toBe(true);
        await expect(page.locator('#yy-ses')).toHaveAttribute('aria-label', 'Sesi aç');
        await page.keyboard.press('Enter');
        await oyun(page, () => window.__oyun.carp('Ay'));
        await page.waitForTimeout(1000);
        expect(await oyun(page, () => window.__soz)).toEqual([]);
        await page.evaluate((k) => {
            const p = JSON.parse(localStorage.getItem(k)); p.settings.soundEnabled = true; localStorage.setItem(k, JSON.stringify(p));
            window.dispatchEvent(new StorageEvent('storage', { key: k }));
        }, PROGRESS_KEY);
        await expect.poll(() => oyun(page, () => window.__oyun.sessiz)).toBe(false);
    });

    test('oyun içindeki ses düğmesi ve M tuşu kalıcıdır', async ({ page }) => {
        await ac(page);
        await page.locator('#yy-ses').click();
        await expect.poll(() => oyun(page, () => window.__oyun.sessiz)).toBe(true);
        await page.reload();
        await expect(page.locator('#yy-yukleme')).toBeHidden();
        await expect.poll(() => oyun(page, () => window.__oyun.sessiz)).toBe(true);
        await page.keyboard.press('m');
        await expect.poll(() => oyun(page, () => window.__oyun.sessiz)).toBe(false);
    });
});

test('hub içinde: tuş basmadan odak oyunda, ev düğmesine gidince uçuş durur', async ({ page }) => {
    await page.goto(`/?oyun=${SLUG}`);
    const f = await (await page.waitForSelector('#game-area iframe')).contentFrame();
    await durum(f).toBe('hazir 1');
    await page.keyboard.press('Enter');
    await durum(f).toBe('oyun 1');
    await page.locator('#game-home').focus();
    await durum(f).toBe('mola 1');
});

test.describe('gerçek derleme', () => {
    test.skip(!process.env.GERCEK, 'yalnız yerelde: GERCEK=1 (yazılım WebGL ile yaklaşık bir dakika)');
    test('gelen gezegen okunur, çarpınca kart açılır, Bir daha dene bölümü başlatır', async ({ playwright, baseURL }) => {
        test.setTimeout(240000);
        const AD = /Merkür|Venüs|Dünya|Ay|Mars|Jüpiter|Satürn|Uranüs|Neptün/;
        let kurulan = 0;
        const b = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
        try {
            const c = await b.newContext({ baseURL, viewport: { width: 1000, height: 440 } });      // eni boyunun iki katından geniş
            await c.route(/^https?:\/\/(?!(127\.0\.0\.1|localhost)[:/])/, (r) => r.abort());
            await c.routeWebSocket(/.*/, (w) => w.close());
            const p = await c.newPage();
            p.on('console', (m) => { if (/Seviye \d hazır/.test(m.text())) kurulan += 1; });
            await p.goto(`/games/${SLUG}/index.html`);
            const d = (t) => expect.poll(() => p.evaluate(() => document.body.dataset.durum + ' ' + document.body.dataset.seviye), { timeout: t });
            await d(120000).toBe('hazir 1');
            await p.waitForTimeout(1500);
            expect(await p.evaluate(() => { const k = document.getElementById('unity-canvas').getBoundingClientRect(); return [k.width, k.height]; }), 'tuval çerçeve kadar').toEqual([1000, 440]);
            const once = kurulan;
            await p.keyboard.press('Enter');
            await d(10000).toBe('oyun 1');
            await p.waitForTimeout(500);
            expect(kurulan, 'ilk basış uçurur, bölümü yeniden kurdurmaz').toBe(once);
            await expect(p.locator('#yy-gelen')).toBeVisible({ timeout: 10000 });
            await expect(p.locator('#yy-gelen-ad')).toHaveText(AD);
            const tus = await p.locator('#yy-gelen').getAttribute('class') === 'sol' ? 'ArrowLeft' : 'ArrowRight';
            await p.keyboard.down(tus);                                             // gezegene doğru
            await d(40000).toBe('kart 1');
            await expect(p.locator('#yy-kart')).toContainText(AD);
            await p.keyboard.up(tus);
            await p.waitForTimeout(700);                                            // kart ilk anda basışı saymaz
            await p.locator('#yy-tekrar').click();
            await d(10000).toBe('hazir 1');
        } finally {
            await b.close();
        }
    });
});
