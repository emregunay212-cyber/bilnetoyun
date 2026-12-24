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
        SendMessage(ad, is, n) { o.baslat.push([ad, is, n]); o.seviye = n + 1; o.yaz('Seviye ' + (n + 1) + ' hazır: ' + (3 + 2 * n) + ' gezegen'); } };
    // Sahne kimi zaman örnek verildikten sonra, açılış logosu bitince başlar (gecSahne: test başlatır)
    const sahne = o.sahne = () => { o.seviye = 1; o.yaz('Seviye 1 hazır: 3 gezegen'); };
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
            Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => ses.slice(), speak: (s) => window.__soz.push(s.text), cancel() {} } });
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
        const alt = () => page.evaluate(() => innerHeight - document.getElementById('yy-ozet').getBoundingClientRect().bottom);
        expect(await alt(), 'liste oyunun alt satırına binmez').toBeGreaterThan(28);
        await page.setViewportSize({ width: 358, height: 518 });
        expect(await alt(), 'dikte yön düğmelerinin üstünde').toBeGreaterThan(130);
    });

    test('yön yazısı üst göstergeye, düğmelere ve ekrana sığar', async ({ page }) => {
        await ac(page);
        await oyun(page, () => window.__oyun.gelen(5, -1, -6, 0));
        for (const [w, h] of [[1334, 675], [812, 342], [536, 240], [390, 660], [288, 442], [288, 354]]) {
            await page.setViewportSize({ width: w, height: h });
            await page.keyboard.press('1');
            await durum(page).toBe('hazir 1');
            await page.keyboard.press('Enter');
            await durum(page).toBe('oyun 1');
            await expect(page.locator('#yy-gelen')).toBeVisible();
            await expect(page.locator('#yy-gelen')).toHaveText('Jüpiter');
            const olc = () => page.evaluate(() => {
                const r = (i) => document.getElementById(i).getBoundingClientRect(), g = r('yy-gelen'), dik = innerWidth < innerHeight * 1.1, ui = Math.min(1.6, dik ? innerWidth / 560 : innerHeight / 720);
                const biner = (a) => g.left < a.right && g.right > a.left && g.top < a.bottom && g.bottom > a.top;
                return { ekranda: g.left >= 0 && g.right <= innerWidth && g.top >= 0, dugme: biner(r('yy-duraklat')) || biner(r('yy-ses')),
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
        const b = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
        try {
            const c = await b.newContext({ baseURL, viewport: { width: 1000, height: 560 } });
            await c.route(/^https?:\/\/(?!(127\.0\.0\.1|localhost)[:/])/, (r) => r.abort());
            await c.routeWebSocket(/.*/, (w) => w.close());
            const p = await c.newPage();
            await p.goto(`/games/${SLUG}/index.html`);
            const d = (t) => expect.poll(() => p.evaluate(() => document.body.dataset.durum + ' ' + document.body.dataset.seviye), { timeout: t });
            await d(120000).toBe('hazir 1');
            await p.keyboard.press('Enter');
            await d(10000).toBe('oyun 1');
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
