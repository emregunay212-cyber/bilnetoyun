/* ============================================
   Zıpla Topla testi (js/games/zipla-topla.js + -levels.js + -gorsel.js) — sincap kardeşler Zıp ile Top.
   --------------------------------------------
   Kaynak (tarayıcısız):
   - görsel tablosu (zipla-topla-gorsel.js) dosyalarla aynı sürümde (paketle.py çalıştırılmış) ve bölümlerin
     istediği her parça tabloda: platform genişlikleri, yüzen tahtalar, engel, Pıtpıt, ağaç ev, iki sincabın 25'er pozu;
   - başka oyunların karakter adları ve emoji ikon yok; görsellerin toplamı 1,5 MB'ın altında; kaynak kaydı var.
   Tarayıcıda (konsolda hata yok):
   - üç dünya kendi karelerini çizer; koşu / yükselme / düşme / durma pozları harekete göre seçilir;
   - palamut toplanınca yıldız saçılır; Pıtpıt'ın üstüne basınca uyur; ağaç eve YÜRÜYEREK girilir (bölüm 12'de kapı
     havadaydı, zıplamadan bitmiyordu) ve sincap sevinir;
   - resimler inene kadar oyun başlamaz; resim hiç inmezse yedek çizimle oynanır;
   - 2 kişi: iki sincap; online konuk: durum hosttan gelir, havada/yerde pozu konumdan bulunur, kalpler her karede
     yeniden kurulmaz; oyun bitti penceresi;
   - ekran boyları: oyun alanı hiçbir boyda basılmaz (800:360), düğmeler oyunun üstüne binmez, tam ekran dahil.
   Çalıştırma: npm run test:zipla-topla (PORT=8777 ile başka port).
   ============================================ */
'use strict';
/* global GameEngine, ZiplaTopla, ZiplaToplaCoop -- oyun sayfasının kendi tanımları (page.evaluate içinde) */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');

const ROOT = path.resolve(__dirname, '..');
const KLASOR = path.join(ROOT, 'assets', 'images', 'oyun', 'zipla-topla');
const oku = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const TEMA = { meadow: 'cayir', cave: 'magara', sky: 'gokyuzu' };

function veri() {
    const window = {};
    new Function('window', oku('js/games/zipla-topla-levels.js') + '\n' + oku('js/games/zipla-topla-gorsel.js'))(window);
    return { bolumler: window.ZIPLA_TOPLA_LEVELS, gorsel: window.ZIPLA_TOPLA_GORSEL };
}

/* ------------------------------ Kaynak (tarayıcısız) ------------------------------ */
test.describe('kaynak', () => {
    test('görsel tablosu dosyalarla aynı sürümde, toplam boy sınırın altında', () => {
        const ozet = crypto.createHash('sha256');
        let toplam = 0;
        for (const f of fs.readdirSync(KLASOR).filter((x) => x.endsWith('.webp')).sort()) {
            const b = fs.readFileSync(path.join(KLASOR, f));
            ozet.update(b); toplam += b.length;
        }
        expect(veri().gorsel.surum, 'resimler değişti ama tablo eski: tools/blender/zipla-topla/paketle.py çalıştır').toBe(ozet.digest('hex').slice(0, 10));
        expect(toplam).toBeLessThan(1.5 * 1024 * 1024);
    });

    test('bölümlerin istediği her parça tabloda var', () => {
        const { bolumler, gorsel } = veri();
        const eksik = [];
        const iste = (ad) => { if (!gorsel.kare[ad]) eksik.push(ad); };
        for (const b of bolumler) {
            const t = TEMA[b.theme];
            for (const p of b.platforms) iste(`${t}_plat_${p.w}`);
            for (const p of b.moving || b.movingPlatforms || []) iste(`${t}_hareketli_${p.w}`);
            if ((b.spikes || []).length) iste(`${t}_engel`);
            if ((b.enemies || []).length) { for (let i = 0; i < 6; i++) iste(`${t}_canli_${i}`); iste(`${t}_canli_uyku`); }
            for (const p of ['zemin', 'zemin_sol', 'zemin_sag', 'ev']) iste(`${t}_${p}`);
            expect(gorsel.arka[t].uzak && gorsel.arka[t].yakin).toBeTruthy();
        }
        const pozlar = ['yukari', 'tepe', 'asagi', ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [`dur_${i}`, `kosu_${i}`]), ...[0, 1, 2, 3, 4, 5].map((i) => `sevinc_${i}`)];
        for (const kim of ['zip', 'top']) for (const p of pozlar) iste(`${kim}_${p}`);
        for (let i = 0; i < 8; i++) iste(`palamut_${i}`);
        expect(eksik).toEqual([]);
        for (const k of Object.values(gorsel.kare)) expect(fs.existsSync(path.join(KLASOR, k[0] + '.webp')), k[0]).toBe(true);
    });

    test('karakterler özgün: başka oyunun adı ve emoji ikon geçmiyor; kaynak kaydı var', () => {
        const metin = ['js/games/zipla-topla.js', 'css/zipla-topla.css', 'data/games.json', 'js/lobby.js'].map(oku).join('\n');
        expect(metin).not.toMatch(/mario|luigi|goomba/i);
        expect(oku('js/games/zipla-topla.js')).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{25B2}\u{25B6}\u{25C0}]/u);
        expect(oku('GORSEL-KAYNAKLARI.md')).toContain('assets/images/oyun/zipla-topla/');
    });
});

/* ------------------------------ Tarayıcı ------------------------------ */
// Tuvale çizilen kareleri tablodaki adlarıyla sayar (oyuna test kancası eklemeden). Zemin döşemesi önce ara tuvale
// bir kez küçültülür, her karede oradan kopyalanır: ara tuvalin adı da sayılır.
const IZLE = () => {
    const ilk = CanvasRenderingContext2D.prototype.drawImage;
    window.__cizilen = new Set();
    CanvasRenderingContext2D.prototype.drawImage = function (im, ...a) {
        if (im.__ad) window.__cizilen.add(im.__ad);
        if (im.src && a.length === 8) {
            const sayfa = im.src.split('/').pop().split('.webp')[0];
            for (const [ad, k] of Object.entries((window.ZIPLA_TOPLA_GORSEL || { kare: {} }).kare)) {
                if (k[0] === sayfa && k[2] === a[1] && a[0] >= k[1] && a[0] < k[1] + k[3]) {
                    if (this.canvas.isConnected) window.__cizilen.add(ad); else this.canvas.__ad = ad;
                    break;
                }
            }
        }
        return ilk.call(this, im, ...a);
    };
};

async function ac(page, { bolum = 1, degistir = {}, once } = {}) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Firebase/.test(m.text())) hatalar.push(m.text()); });
    await page.context().route(/gstatic\.com|googleapis\.com|firebaseio\.com/, (r) => r.abort());
    await seedGuest(page.context(), []);
    await page.addInitScript(() => { try { localStorage.setItem('zt-rotate-hint-dismissed', '1'); } catch (e) { /* yok */ } });
    await page.addInitScript(IZLE);
    if (once) await once();
    await page.goto('/?oyun=zipla-topla', { waitUntil: 'domcontentloaded' });     // 'load' bekletilen resmi de beklerdi
    await page.waitForSelector('.zt-canvas');
    await basla(page, bolum, degistir);
    return hatalar;
}
const basla = (page, bolum, degistir = {}) => page.evaluate(({ bolum, degistir }) => {
    Object.assign(window.ZIPLA_TOPLA_LEVELS[bolum - 1], degistir);
    GameEngine.startGame(ZiplaTopla, bolum);
    window.__cizilen.clear();
}, { bolum, degistir });
const cizilen = (page, re) => page.evaluate((r) => [...window.__cizilen].filter((a) => new RegExp(r).test(a)), re.source);
const cizilsin = (page, re) => expect.poll(() => cizilen(page, re).then((l) => l.length), { message: String(re), timeout: 8000 }).toBeGreaterThan(0);
const temizle = (page) => page.evaluate(() => window.__cizilen.clear());

test.describe('oyun', () => {
    for (const [bolum, t] of [[3, 'cayir'], [5, 'magara'], [9, 'gokyuzu']]) {
        test(`${t}: dünya kendi parçalarıyla çizilir`, async ({ page }) => {
            const hatalar = await ac(page, { bolum });
            for (const p of ['zemin', 'zemin_sag', 'zemin_sol', 'plat_\\d+', 'canli_\\d']) await cizilsin(page, new RegExp(`^${t}_${p}$`));
            await cizilsin(page, /^palamut_\d$/);
            await cizilsin(page, /^zip_dur_\d$/);
            const yabanci = await cizilen(page, new RegExp(`^(${Object.values(TEMA).filter((x) => x !== t).join('|')})_`));
            expect(yabanci, 'başka dünyanın parçası çizilmez').toEqual([]);
            // tablo ölçüleri resmin içinde
            const tasan = await page.evaluate(async () => {
                const G = window.ZIPLA_TOPLA_GORSEL, boy = {};
                for (const s of new Set(Object.values(G.kare).map((k) => k[0]))) {
                    const r = new Image(); r.src = `assets/images/oyun/zipla-topla/${s}.webp`; await r.decode(); boy[s] = [r.naturalWidth, r.naturalHeight];
                }
                return Object.entries(G.kare).filter(([, k]) => k[1] < 0 || k[2] < 0 || k[1] + k[3] > boy[k[0]][0] || k[2] + k[4] > boy[k[0]][1]).map(([a]) => a);
            });
            expect(tasan).toEqual([]);
            expect(hatalar).toEqual([]);
        });
    }

    test('poz harekete göre: koşu, yükselme, düşme, durma; palamut yıldız saçar', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        // Açık, uzun yol: yavaş makinede tuş geç bırakılır, sincap nerede durursa dursun başını platforma çarpmasın, eve varmasın
        const hatalar = await ac(page, { degistir: { width: 6000, platforms: [], door: { x: 5900, y: 272 }, start: { x: 150, y: 320 }, coins: [{ x: 420, y: 300 }] } });
        await cizilsin(page, /^zip_dur_/);
        await temizle(page);
        await page.keyboard.down('ArrowRight');
        await cizilsin(page, /^zip_kosu_/);
        await cizilsin(page, /^yildiz$/);
        await expect(page.locator('#zt-coins')).toHaveText('1/1');
        await page.keyboard.up('ArrowRight');
        await temizle(page);
        await page.keyboard.down('ArrowUp');
        for (const p of ['yukari', 'tepe', 'asagi']) await cizilsin(page, new RegExp(`^zip_${p}$`));
        await page.keyboard.up('ArrowUp');
        await page.waitForTimeout(600);
        await temizle(page);
        await cizilsin(page, /^zip_dur_/);
        expect(await cizilen(page, /^zip_(kosu|yukari|asagi|tepe)/)).toEqual([]);
        expect(hatalar).toEqual([]);
    });

    test('Pıtpıt üstüne basınca uyur, can gitmez', async ({ page }) => {
        const hatalar = await ac(page, { degistir: { start: { x: 150, y: 285 }, enemies: [{ x: 150, y: 294, minX: 100, maxX: 200 }], coins: [] } });
        await cizilsin(page, /^cayir_canli_uyku$/);
        await expect(page.locator('#zt-lives')).toHaveAttribute('aria-label', 'Can: 3/3');
        expect(hatalar).toEqual([]);
    });

    for (const bolum of [1, 12]) {
        test(`bölüm ${bolum}: ağaç eve yürüyerek girilir, sincap sevinir`, async ({ page }) => {
            const kapi = veri().bolumler[bolum - 1].door;
            const hatalar = await ac(page, { bolum, degistir: { start: { x: kapi.x - 90, y: 320 }, enemies: [], spikes: [] } });
            await cizilsin(page, /_ev$/);
            await page.keyboard.down('ArrowRight');
            await cizilsin(page, /^zip_sevinc_/);
            await page.keyboard.up('ArrowRight');
            expect(hatalar).toEqual([]);
        });
    }

    test('zemin döşemeleri arasında boşluk yok (her ekran ölçeğinde)', async ({ page }) => {
        const hatalar = await ac(page, { bolum: 2, degistir: { ground: { y: 320, holes: [] }, enemies: [], spikes: [], coins: [] } });
        await cizilsin(page, /^cayir_zemin$/);
        const bosluk = [];
        for (let w = 640; w <= 816; w += 22) {       // 816 üstünde alan 800 piksele sabitlenir, ölçek değişmez
            await page.setViewportSize({ width: w, height: 600 });
            await page.waitForTimeout(150);
            // toprağın ortasından bir satır: döşeme yoksa arkadaki koyu su / gökyüzü görünür; toprak hep kahverengi (kırmızı > mavi)
            bosluk.push(...await page.evaluate((w) => {
                const c = document.querySelector('.zt-canvas'), y = Math.round(345 * c.height / 360);
                const d = c.getContext('2d').getImageData(0, y, c.width, 1).data, l = [];
                for (let x = 0; x < c.width; x++) if (d[x * 4] <= d[x * 4 + 2]) l.push(`${w}: ${x}`);
                return l;
            }, w));
        }
        expect(bosluk).toEqual([]);
        expect(hatalar).toEqual([]);
    });

    test('resimler inene kadar oyun başlamaz', async ({ page }) => {
        let birak;
        const kilit = new Promise((r) => { birak = r; });
        const hatalar = await ac(page, {
            degistir: { start: { x: 60, y: 320 }, coins: [{ x: 100, y: 300 }] },
            once: () => page.route(/zipla-topla\/sincap\.webp/, async (r) => { await kilit; await r.continue(); }),
        });
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(700);
        await expect(page.locator('#zt-coins'), 'sincap beklerken yürümez').toHaveText('0/1');
        birak();
        await expect(page.locator('#zt-coins')).toHaveText('1/1');
        expect(hatalar).toEqual([]);
    });

    // Yavaş bilgisayarda tuval küçülür (kare süresi çizilen alana bağlı); ekranı zaten 30 kare olan telefonda netlik geri gelir.
    for (const [ad, sureyiBul, beklenen] of [['yavaş bilgisayar: görüntü küçülür', 'canvas.width > 1300 ? 60 : 16', [1600, 1200]], ['30 karelik ekran: netlik geri gelir', '33', [1600, 1200, 800, 1600]]]) {
        test(`çözünürlük ayarı — ${ad}`, async ({ browser, baseURL }) => {
            test.setTimeout(90000);       // 360'tan çok kare sayılır; ekran kartsız CI makinesinde yavaş
            const context = await browser.newContext({ baseURL, viewport: { width: 1000, height: 700 }, deviceScaleFactor: 3 });
            const page = await context.newPage();
            await page.addInitScript((f) => {
                // sahte ekran saati: her kare, verilen süre kadar geçmiş sayılır
                let t = 0;
                performance.now = () => t;
                const kare = window.requestAnimationFrame.bind(window), sure = new Function('canvas', `return ${f}`);
                window.__tuvaller = [];
                window.requestAnimationFrame = (cb) => kare(() => {
                    const c = document.querySelector('.zt-canvas');
                    if (c) { t += sure(c); if (window.__tuvaller[window.__tuvaller.length - 1] !== c.width) window.__tuvaller.push(c.width); }
                    cb(t);
                });
            }, sureyiBul);
            const hatalar = await ac(page, { degistir: { enemies: [] } });
            // [ilk boy, denenen boylar…, kalınan boy]
            const boylar = () => page.evaluate(() => window.__tuvaller.filter((w) => w !== 300));
            await expect.poll(boylar, { timeout: 60000 }).toEqual(beklenen);
            await page.waitForTimeout(2500);
            expect(await boylar(), 'kararında kalır, gidip gelmez').toEqual(beklenen);
            expect(hatalar).toEqual([]);
            await context.close();
        });
    }

    test('resim hiç inmezse yedek çizimle oynanır', async ({ page }) => {
        const hatalar = await ac(page, {
            degistir: { start: { x: 60, y: 320 }, coins: [{ x: 140, y: 300 }] },
            once: () => page.route(/oyun\/zipla-topla\/.*\.webp/, (r) => r.abort()),
        });
        await page.keyboard.down('ArrowRight');
        await expect(page.locator('#zt-coins')).toHaveText('1/1');
        expect(await cizilen(page, /./)).toEqual([]);
        expect(hatalar.filter((h) => !/Kaynak yüklenemedi/.test(h))).toEqual([]);
    });

    test('2 kişi: Zıp ile Top aynı anda; canlar bitince üzgün sincaplı pencere, Tekrar Dene çalışır', async ({ page }) => {
        const hatalar = await ac(page, { degistir: { start: { x: 100, y: 320 }, enemies: [], spikes: [] } });
        await page.locator('.zt-mode-btn', { hasText: '2' }).click();
        await cizilsin(page, /^zip_/);
        await cizilsin(page, /^top_/);
        await expect(page.locator('#zt-lives img')).toHaveCount(5);
        await page.locator('.zt-mode-btn', { hasText: '1' }).click();
        await basla(page, 3, { start: { x: 480, y: 320 }, moving: [], movingPlatforms: [], platforms: [] });     // çukurun üstü
        await expect(page.locator('.zt-modal-title')).toHaveText('Oyun Bitti', { timeout: 15000 });
        expect(await page.locator('.zt-modal-resim').evaluate((r) => r.decode().then(() => r.naturalWidth > 0))).toBe(true);
        await page.locator('#zt-btn-retry').click();
        await expect(page.locator('.zt-modal')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });

    test('online konuk: hosttan gelen durumla iki sincap, poz konumdan; kalpler her karede yeniden kurulmaz', async ({ page }) => {
        const hatalar = await ac(page);
        await page.evaluate(fakeFirebaseScript());
        await page.evaluate(() => {
            GameEngine.stop && GameEngine.stop();
            ZiplaTopla.destroy();
            const alan = document.querySelector('.game-area') || document.getElementById('game-area');
            alan.innerHTML = '';
            ZiplaToplaCoop.init(alan, { yourRole: 'guest', lobbyId: 'T1', opponentName: 'Deniz', level: 1 });
            window.__cizilen.clear();
            const L = window.ZIPLA_TOPLA_LEVELS[0];
            let i = 0;
            window.__yay = setInterval(() => {
                i++;
                const hava = i % 40 < 20 ? Math.sin((i % 20) / 20 * Math.PI) * 120 : 0;      // Top zıplar, Zıp koşar
                window.__rtdb.set('lobbies/T1/zt/hostState', {
                    t: Math.round(performance.now()), lv: 0, st: 'play', lives: 4, cc: i > 30 ? 1 : 0, bn: 0,
                    p1: { x: 60 + i * 6, y: 284, d: 1, iv: 0 }, p2: { x: 240, y: Math.round(284 - hava), d: -1, iv: 0 },
                    co: L.coins.map((_, k) => (k === 0 && i > 30 ? 1 : 0)), en: (L.enemies || []).map((e) => ({ x: e.x, d: 1, k: 0 })), mp: [],
                });
            }, 33);
        });
        for (const re of [/^zip_kosu_/, /^top_yukari$/, /^top_asagi$/, /^top_dur_/]) await cizilsin(page, re);
        await expect(page.locator('#zt-coins')).toHaveText(/^1\//);
        await expect(page.locator('#zt-lives')).toHaveAttribute('aria-label', 'Can: 4/5');
        const ayni = await page.evaluate(async () => {
            const k = document.querySelector('#zt-lives img');
            await new Promise((r) => setTimeout(r, 300));
            return k.isConnected;
        });
        expect(ayni, 'kalp resmi yerinde kalır').toBe(true);
        await page.evaluate(() => { clearInterval(window.__yay); ZiplaTopla.destroy(); });
        expect(hatalar).toEqual([]);
    });
});

/* ------------------------------ Ekran boyları ------------------------------ */
const EKRANLAR = [
    ['yatay telefon', 863, 360, true], ['küçük yatay telefon', 667, 331, true], ['küçük pencere', 800, 476, false], ['dikey telefon', 412, 839, true], ['dar dikey telefon', 360, 740, true],
    ['yatay tablet', 1080, 810, true], ['dikey tablet', 810, 1080, true], ['büyük dikey tablet', 1024, 1366, true], ['dizüstü', 1366, 768, false], ['büyük ekran', 1920, 1080, false],
];
for (const [ad, w, h, dokun] of EKRANLAR) {
    test.describe(ad, () => {
        test.use({ viewport: { width: w, height: h }, hasTouch: dokun, isMobile: dokun });
        test('oyun alanı basılmaz, ekrana sığar, düğmeler üstüne binmez (normal + tam ekran)', async ({ page }) => {
            await ac(page);
            for (const tam of [false, true]) {
                if (tam) {
                    await page.evaluate(() => { document.querySelector('.game-container').classList.add('is-fullscreen'); window.dispatchEvent(new Event('resize')); });
                }
                await expect.poll(() => page.evaluate(() => {
                    const c = document.querySelector('.zt-canvas');
                    return Math.abs(c.clientWidth / c.clientHeight - 800 / 360) < 0.02 && Math.abs(c.width / c.height - 800 / 360) < 0.02;
                }), { message: 'en-boy oranı' }).toBe(true);
                const o = await page.evaluate(() => {
                    const k = (e) => e.getBoundingClientRect(), t = k(document.querySelector('.zt-canvas')), s = k(document.querySelector('.zt-wrap'));
                    const d = [...document.querySelectorAll('.zt-btn')].map(k).filter((r) => r.width);
                    return {
                        disari: s.left < -1 || s.right > innerWidth + 1 || s.bottom > innerHeight + 1 || s.top < k(document.querySelector('.game-toolbar')).bottom - 1,
                        binen: d.filter((r) => r.left < t.right - 1 && r.right > t.left + 1 && r.top < t.bottom - 1 && r.bottom > t.top + 1).length, dugme: d.length,
                    };
                });
                expect(o, tam ? 'tam ekran' : 'normal').toEqual({ disari: false, binen: 0, dugme: dokun || w <= 900 ? 3 : 0 });
                // ekranın elverdiği boyun en az %80'i kullanılır (800×476'da alan gereksiz küçülüyordu)
                const pay = await page.evaluate((tam) => {
                    const c = document.querySelector('.zt-canvas'), dik = innerHeight > innerWidth && innerWidth < 768;
                    const [en, boy] = dik ? [innerHeight - 56, innerWidth] : [innerWidth, innerHeight - 56];
                    return c.clientWidth / Math.min(en - 16, (boy - 16 - (document.querySelector('.zt-btn').offsetWidth ? 95 : 0)) * 800 / 360, tam ? 1e9 : 800);
                }, tam);
                if (dokun || tam || w <= 900) expect(pay, 'oyun alanı küçük kalmaz').toBeGreaterThan(0.8);
            }
        });
    });
}
