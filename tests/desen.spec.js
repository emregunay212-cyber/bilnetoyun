/* ============================================
   Desen Tamamlama (Boncuk Atölyesi) testleri — kurallar tarayıcısız: tests/desen-motor.mjs
   --------------------------------------------
   1) Altı bölüm gerçek girişle baştan sona (fare / dokunma / klavye): kusursuz oynayış 3 yıldız, bölüm arasında pencere yok.
   2) Yanlış, sönme, parlama, yardım (renge bak / biçime bak / sayılar), sürükleme payı, titreyen parmak, iki parmak, sonradan değen avuç, erken çıkış,
      kaldığı bölüm, ekran dönmesi, gösteren el, armağan tur, sonradan gelen ses listesi.
   3) Boyanan boncukların rengi ve biçimi gözle ayrılır; resim inmezse de oynanır.
   4) On üç boyda sığma ve dokunma yeri (geniş yazıyla da).
   Doğru yanıt ekrandan bulunur: kolyenin ve seçeneklerin erişilebilir adı + buradaki bağımsız kural çözücü.
   Çalıştırma: PORT=8765 npx playwright test tests/desen.spec.js
   ============================================ */
/* global GameEngine, Progress, DesenMotor */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const SLUG = 'desen';
const { solo, online } = getActiveSlugs();

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [...solo, ...online.map((id) => 'mp:' + id)]);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\/|firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (w) => w.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    }, { auto: true }],
});

async function ac(page, bolum = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('.ds-goz').first()).toBeVisible({ timeout: 20000 });
    if (bolum > 1) await bolumAc(page, bolum);
}
async function bolumAc(page, n) {
    await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), n);
    await expect(page.locator('.ds-kap')).toHaveCount(1);
}
// 5. bölümde istenen tür (say, boy, azal, merdiven, dag) ya da 6. bölümde armağan tur (kur) açılsın
const turSec = (page, tur) => page.evaluate((t) => {
    const f = window.__asil || (window.__asil = DesenMotor.baslat);
    DesenMotor.baslat = (...a) => { const O = f(...a), i = O.liste.findIndex((s) => s.kural === t || s.tip === t); for (let q = 0; O.i < i && q < 9; q++) { O.soru.bitti = true; O.sonraki(); } return O; };
}, tur);

// Ekrana bakan çocuk: etkin boşluğun (son: sondaki boşluğun) doğru seçeneği ve yanlışları. Kural burada yeniden bulunur, motora sorulmaz
const bak = (page, son) => page.evaluate((sonda) => {
    const kap = document.querySelector('.ds-kap');
    if (!kap || kap.classList.contains('senlik')) return null;
    const G = [...kap.querySelectorAll('.ds-goz')], acik = G.filter((b) => b.getAttribute('aria-disabled') !== 'true'), sec = (b) => `.ds-goz[data-no="${b.dataset.no}"]`;
    const bos = { tip: kap.dataset.tip, dogru: [], yanlis: [] }, yuva = sonda ? [...kap.querySelectorAll('.ds-slot:not(.doluyor) .ds-yuva')].pop() : kap.querySelector('.ds-yuva.aktif');
    if (kap.classList.contains('bitti') || !yuva) return bos;
    if (kap.dataset.tip === 'kur') return { ...bos, dogru: acik.map(sec) };
    const BOY = ['en küçük', 'küçük', 'büyük', 'en büyük'];
    const coz = (ad) => { const n = /^(\d) tane (\S+) (\S+)$/.exec(ad), b = /^(en küçük|küçük|büyük|en büyük) (\S+) (\S+)$/.exec(ad), d = ad.split(' '); return n ? [n[2], n[3], +n[1]] : b ? [b[2], b[3], BOY.indexOf(b[1])] : [d[0], d.slice(1).join(' '), 0]; };
    const D = kap.querySelector('.ds-dizi').getAttribute('aria-label').replace('Kolye: ', '').split(', ').map((a) => (a === 'boş yer' ? null : coz(a)));
    const yer = Number(yuva.parentElement.style.getPropertyValue('--i'));
    if (D[yer] !== null) return bos;
    // Her özellik (renk, biçim, sayı/boy) için en kısa yineleme; sayı ayrıca birer birer artıp azalabilir
    const bul = (k) => {
        const V = D.map((x) => x && x[k]), bilinen = V.map((v, i) => [i, v]).filter(([, v]) => v !== null);
        if (k === 2) { const [a, b] = bilinen, adim = (b[1] - a[1]) / (b[0] - a[0]); if (Math.abs(adim) === 1 && bilinen.every(([i, v]) => v === a[1] + adim * (i - a[0]))) return a[1] + adim * (yer - a[0]); }
        for (let p = 1; p <= 4; p++) { const m = {}; if (bilinen.every(([i, v]) => (i % p in m ? m[i % p] === v : ((m[i % p] = v), true))) && yer % p in m) return m[yer % p]; }
        return null;
    };
    const yanit = [0, 1, 2].map(bul).join('|'), d = acik.filter((b) => coz(b.getAttribute('aria-label')).join('|') === yanit);
    return { ...bos, dogru: d.map(sec), yanlis: acik.filter((b) => !d.includes(b)).map(sec) };
}, son);
const hazir = async (page, son) => { let b; await expect.poll(async () => { b = await bak(page, son); return b === null || b.dogru.length > 0; }, { timeout: 8000 }).toBe(true); return b; };
const puan = (page) => page.evaluate(() => ({ ...GameEngine.getScore(), seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const yildiz = (page, n) => page.evaluate((b) => Progress.getLevelStars('desen', b), n);
const dolu = (page) => page.locator('.ds-slot > .ds-parca').count();

// Bir bölümü ekrandan okuyarak bitirir. bas(seçici): gerçek giriş · son: boşluklar sondan doldurulur
async function oyna(page, bolum, bas, son) {
    for (let i = 0; i < 20; i++) {
        const b = await hazir(page, son);
        if (b === null || (await puan(page)).seviye !== bolum) return;
        const once = await puan(page), kac = await dolu(page);
        await bas(b.dogru[i % (b.tip === 'kur' ? b.dogru.length : 1)]);
        await expect.poll(async () => { const p = await puan(page); return p.correct > once.correct || p.durum !== 'PLAYING' || (await bak(page)) === null || (await dolu(page)) !== kac; }, { timeout: 6000 }).toBe(true);
    }
    throw new Error('bölüm bitmedi');
}
const orta = async (page, s) => { const k = await page.locator(s).boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2, k }; };
async function tasi(page, s, x, y) {
    const o = await orta(page, s);
    await page.mouse.move(o.x, o.y); await page.mouse.down();
    await page.mouse.move((o.x + x) / 2, (o.y + y) / 2, { steps: 4 }); await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.up();
}

test.describe('baştan sona gerçek giriş', () => {
    for (const no of [1, 2, 3, 4, 5, 6]) {
        test(`${no}. bölüm fareyle kusursuz: 3 yıldız, ${no < 6 ? 'sıradaki kendi başlar' : 'pencere açılır'}`, async ({ page }) => {
            test.setTimeout(90000);
            await ac(page, no);
            await oyna(page, no, (s) => page.locator(s).click());
            expect(await yildiz(page, no), 'yıldız gösteri sürerken yazılmış').toBe(3);
            expect((await puan(page)).wrong).toBe(0);
            await expect(page.locator('.ds-boyun.dolu'), 'son kolye Panda\'nın boynunda').toHaveCount(1);
            if (no < 6) {
                await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(no + 1);
                await expect(page.locator('#level-complete')).toBeHidden();
                await expect(page.locator('.ds-kap')).toBeVisible();
            } else await expect(page.locator('#level-complete')).toBeVisible({ timeout: 10000 });
        });
    }

    test('klavyeyle: ok tuşları ve Enter 1. bölümü bitirir', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await expect(page.locator('.ds-kap')).toBeFocused();
        await page.keyboard.press('Enter');
        await oyna(page, 1, async (s) => {
            const hedef = Number(await page.locator(s).getAttribute('data-no'));
            for (let i = 0; i < 5; i++) {
                const simdi = await page.evaluate(() => Number((document.activeElement.dataset || {}).no));
                if (simdi === hedef) break;
                await page.keyboard.press(Number.isNaN(simdi) || simdi < hedef ? 'ArrowRight' : 'ArrowLeft');
            }
            await expect(page.locator(s)).toBeFocused();
            await page.keyboard.press('Enter');
        });
        expect(await yildiz(page, 1)).toBe(3);
    });
});

test.describe('dokunmatik telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('dokunarak: 1. bölüm biter, 2. kendi başlar', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page);
        await oyna(page, 1, (s) => page.locator(s).tap());
        expect(await yildiz(page, 1)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
    });

    test('6. bölüm: iki boncuğu bilen çocuk sondaki boşluğunkinden başlayınca da 3 yıldız alır', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 6);
        await oyna(page, 6, (s) => page.locator(s).tap(), true);
        expect((await puan(page)).wrong).toBe(0);
        expect(await yildiz(page, 6)).toBe(3);
    });

    for (const no of [3, 6]) {
        test(`her şeye çift dokunan çocuk ${no}. bölümü kusursuz bitirir: ikinci dokunuş sayılmaz`, async ({ page }) => {
            test.setTimeout(90000);
            await ac(page, no);
            await oyna(page, no, async (s) => {
                const o = await orta(page, s);
                await page.touchscreen.tap(o.x, o.y);
                await page.waitForTimeout(90);
                await page.touchscreen.tap(o.x, o.y);
            });
            expect((await puan(page)).wrong).toBe(0);
            expect(await yildiz(page, no)).toBe(3);
        });
    }
});

// Chromium'da gerçek çoklu dokunma (CDP), WebKit'te aynı sırayla işaretçi olayı
test.describe('ağır basan çocuk', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true });

    test('avucu sonradan boş yere değerse de dokunuşu sayılır; avucun kalkması bir şey değiştirmez', async ({ page, browserName }) => {
        await ac(page, 3);
        const b = await hazir(page), o = await orta(page, b.dogru[0]), parmak = [o.x, o.y, 1], avuc = [376, 650, 2];
        const nerede = ([x, y]) => page.evaluate(([X, Y]) => { const e = document.elementFromPoint(X, Y), d = e && e.closest('[data-is]'); return !e || !e.closest('.ds-kap') ? 'oyun dışı' : d ? d.dataset.no : 'boş'; }, [x, y]);
        expect(await nerede(avuc)).toBe('boş');
        expect(await nerede(parmak)).toBe(await page.locator(b.dogru[0]).getAttribute('data-no'));
        const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
        const dokun = async (tur, P) => {
            if (cdp) return cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: P.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
            const [x, y, id] = P[P.length - 1];
            return page.evaluate(([t, X, Y, n]) => document.elementFromPoint(X, Y).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: n, pointerType: 'touch', isPrimary: n === 1, clientX: X, clientY: Y, button: 0, buttons: t === 'pointerup' ? 0 : 1 })), [tur === 'touchStart' ? 'pointerdown' : 'pointerup', x, y, id]);
        };
        await dokun('touchStart', [parmak]);
        await page.waitForTimeout(250);
        await dokun('touchStart', [parmak, avuc]);
        await page.waitForTimeout(1050);
        await dokun('touchEnd', [parmak]);
        await expect.poll(async () => (await puan(page)).correct, { timeout: 4000 }).toBe(1);
        await dokun('touchEnd', [avuc]);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
    });
});

test.describe('davranış', () => {
    test('yanlış seçilen söner, bir daha yanlış saydırmaz; ikinci yanlışta doğrusu parlar', async ({ page }) => {
        await ac(page, 3);
        const b = await hazir(page);
        await page.locator(b.yanlis[0]).click();
        await expect(page.locator(b.yanlis[0])).toHaveClass(/sonuk/);
        expect((await puan(page)).wrong).toBe(1);
        await expect(page.locator('.ds-kume').first(), 'kuralın yinelenen parçaları ışıklanır').toBeAttached();
        await expect(page.locator('.parla')).toHaveCount(0);
        await page.locator(b.yanlis[1]).click();
        await expect(page.locator('.ds-goz.parla')).toHaveAttribute('data-no', await page.locator(b.dogru[0]).getAttribute('data-no'));
        expect((await puan(page)).wrong).toBe(2);
        // Tur bitince geçişte ikinci dokunuş sayılmaz
        await page.locator(b.dogru[0]).click();
        await page.locator(b.yanlis[0]).click({ force: true });
        expect((await puan(page)).wrong).toBe(2);
        expect((await puan(page)).correct, 'yanlıştan sonra bulunan sayılmaz').toBe(0);
        await hazir(page);
        await page.locator((await bak(page)).dogru[0]).click();
        expect((await puan(page)).correct).toBe(1);
    });

    test('aynı yanlışa dört kez basan çocuğa da doğrusu parlar', async ({ page }) => {
        await ac(page, 2);
        const b = await hazir(page);
        for (let i = 0; i < 4; i++) await page.locator(b.yanlis[0]).click({ force: true });
        await expect(page.locator('.ds-goz.parla')).toHaveCount(1);
        expect((await puan(page)).wrong).toBe(1);
    });

    test('4. bölümün yardımı: biçimde yanılana boncuklar inci, renkte yanılana küre olur; bilince renkler geri gelir', async ({ page }) => {
        await ac(page, 4);
        const oku = () => page.evaluate(() => [...document.querySelectorAll('.ds-slot > .ds-parca .ds-b')].map((c) => c.dataset.s + '/' + c.dataset.c));
        let gorulen = new Set();
        for (let i = 0; i < 3; i++) {
            const b = await hazir(page), once = await oku();
            const ad = (s) => page.locator(s).getAttribute('aria-label'), d = (await ad(b.dogru[0])).split(' '), y = (await ad(b.yanlis[0])).split(' ');
            const ne = d[0] === y[0] ? 'sekil' : d[1] === y[1] ? 'renk' : null;
            await page.locator(b.yanlis[0]).click();
            if (ne) {
                gorulen.add(ne);
                await expect(page.locator('.ds-yazi')).toHaveText(ne === 'renk' ? 'Renge bak!' : 'Biçime bak!');
                expect((await oku()).every((x) => (ne === 'renk' ? x.startsWith('kure/') : x.endsWith('/inci')))).toBe(true);
            }
            await page.locator(b.dogru[0]).click();                 // yardım sürerken bilir
            await expect.poll(async () => (await oku()).join()).toContain(once.slice(0, 3).join());
            await expect(page.locator('.ds-kap:not(.bitti)')).toBeVisible({ timeout: 8000 });
        }
        expect(gorulen.size).toBeGreaterThan(0);
    });

    test('5. bölümün yardımı: yanlıştan sonra salkımların üstünde sayılar çıkar', async ({ page }) => {
        await ac(page);
        await turSec(page, 'say');
        await bolumAc(page, 5);
        const b = await hazir(page);
        await expect(page.locator('.ds-say')).toHaveCount(0);
        await page.locator(b.yanlis[0]).click();
        await expect(page.locator('.ds-say')).toHaveText(['1', '2', '3']);
        await page.locator(b.dogru[0]).click();
        await expect(page.locator('.ds-say')).toHaveText(['1', '2', '3', '4']);
    });

    test('5. bölüm: boş yer sayı da boy da göstermez, geniş dokunma yeri durur; salkım deliğin alt ucuna da bırakılır', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 640 });
        await ac(page);
        for (const tur of ['azal', 'boy', 'say']) {
            await turSec(page, tur);
            await bolumAc(page, 5);
            await hazir(page);
            const o = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.ds-soru')), b = parseFloat(document.querySelector('.ds-dizi').style.getPropertyValue('--b')); return { cizgi: s.borderTopWidth, en: parseFloat(s.width) / b, boy: parseFloat(s.height) / b, yer: document.querySelector('.ds-yuva').offsetHeight / b }; });
            expect(o.cizgi, tur + ': kesik çizgili delik yok').toBe('0px');
            expect([o.en, o.boy].every((v) => v < 1), tur + ': "?" salkım boyunda değil').toBe(true);
            if (tur !== 'boy') expect(o.yer, tur + ': dokunma yeri salkım boyunda').toBeGreaterThan(2);
        }
        const b = await hazir(page), k = (await orta(page, '.ds-yuva')).k;
        await tasi(page, b.dogru[0], k.x + k.width / 2, k.y + k.height - 6);
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
    });

    test('sürükle: yuvanın 40 px dışına bırakınca da oturur, boşa bırakınca döner; titreyen parmak dokunuştur', async ({ page }) => {
        await ac(page, 6);
        let b = await hazir(page);
        const say = await dolu(page);
        await tasi(page, b.dogru[0], 40, 120);
        await page.waitForTimeout(250);
        expect(await dolu(page), 'boşa bırakılan yerine döner').toBe(say);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        const k = (await orta(page, '.ds-yuva.aktif')).k;
        await tasi(page, b.dogru[0], k.x + k.width / 2, k.y - 38);
        await expect.poll(() => dolu(page)).toBe(say + 1);
        expect((await puan(page)).correct).toBe(1);
        // Basarken 14 px kayan parmak: dokunuş sayılır, boncuk etkin yuvaya gider
        b = await hazir(page);
        const o = await orta(page, b.dogru[0]);
        await page.mouse.move(o.x, o.y); await page.mouse.down(); await page.mouse.move(o.x + 11, o.y + 9, { steps: 4 }); await page.mouse.up();
        await expect.poll(async () => (await puan(page)).correct).toBe(2);
    });

    test('iki boşluk: çocuk istediği boşluğu seçer; sürüklenen boncuk bırakıldığı boşluğa bakar', async ({ page }) => {
        await ac(page, 6);
        await hazir(page);
        await page.locator('.ds-yuva[data-no="1"]').click();
        await expect(page.locator('.ds-yuva[data-no="1"]')).toHaveClass(/aktif/);
        const b = await hazir(page);
        await page.locator('.ds-yuva[data-no="0"]').click();
        const q = await orta(page, '.ds-yuva[data-no="1"]');
        await tasi(page, b.dogru[0], q.x, q.y);
        await expect(page.locator('.ds-yuva[data-no="1"]')).toHaveCount(0);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await expect(page.locator('.ds-yuva[data-no="0"]')).toHaveClass(/aktif/);
    });

    test('iki parmak: duran parmak varken öteki çalışır, duran parmağın kalkması dokunuş sayılmaz', async ({ page }) => {
        await ac(page, 6);
        const b = await hazir(page);
        await page.evaluate(async ([n1, n2]) => {
            const at = (e, tur, id, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const q = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e, r.left + r.width / 2, r.top + r.height / 2]; };
            const [e2, x2, y2] = q(n2), [e, x, y] = q(n1), [, sx, sy] = q('.ds-yuva.aktif');
            at(e2, 'pointerdown', 11, x2, y2);                          // tableti tutan parmak bir seçeneğin üstünde duruyor
            at(e, 'pointerdown', 12, x, y); at(window, 'pointermove', 12, (x + sx) / 2, (y + sy) / 2); at(window, 'pointermove', 12, sx, sy);
            at(window, 'pointermove', 11, x2 + 1, y2 + 1);
            at(window, 'pointerup', 12, sx, sy);
            await new Promise((t) => setTimeout(t, 900));
            at(window, 'pointerup', 11, x2 + 1, y2 + 1);
        }, [b.dogru[0], b.yanlis[0]]);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
    });

    for (const nerede of ['yanlış', 'doğru']) test(`iki parmak: tableti tutan parmak ${nerede} boncuğun üstündeyken öteki doğrusunu taşır, tutan önce kalkar`, async ({ page }) => {
        await ac(page, 3);
        const b = await hazir(page);
        await page.evaluate(async ([n1, n2]) => {
            const at = (e, tur, id, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const q = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e, r.left + r.width / 2, r.top + r.height / 2]; };
            const [e2, x2, y2] = q(n2), [e, x, y] = q(n1), [, sx, sy] = q('.ds-yuva.aktif');
            at(e2, 'pointerdown', 11, x2, y2);
            await new Promise((t) => setTimeout(t, 800));
            at(e, 'pointerdown', 12, x, y); at(window, 'pointermove', 12, (x + sx) / 2, (y + sy) / 2);
            at(window, 'pointerup', 11, x2, y2);
            at(window, 'pointermove', 12, sx, sy); at(window, 'pointerup', 12, sx, sy);
        }, [b.dogru[0], nerede === 'doğru' ? b.dogru[0] : b.yanlis[0]]);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
    });

    test('sesli kural yarıda kesilmez: yönerge kolyenin kuralı bitince okunur', async ({ page }) => {
        await page.addInitScript(() => {
            const S = new EventTarget(), ses = { lang: 'tr-TR', name: 'Deneme', localService: true, default: true, voiceURI: 'x' };
            let bit = 0;
            window.__okunan = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
            S.speaking = false; S.getVoices = () => [ses];
            S.cancel = () => { clearTimeout(bit); S.speaking = false; };
            S.speak = (u) => { const o = { metin: u.text, bitti: false }; window.__okunan.push(o); S.speaking = true; bit = setTimeout(() => { o.bitti = true; S.speaking = false; }, 2800); };
            Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: S });
        });
        await ac(page);
        await page.locator((await hazir(page)).dogru[0]).click();
        await expect.poll(() => page.evaluate(() => { const i = window.__okunan.findIndex((o) => o.metin === 'kırmızı, mavi, kırmızı, mavi'); return i < 0 ? null : window.__okunan.slice(i, i + 2).map((o, k) => (k ? o.metin : o.bitti)); }), { timeout: 12000 }).toEqual([true, 'Sırada hangi boncuk var? Onu ipe tak.']);
    });

    test('konuşma balonunun kuyruğu dar telefonda yazının ilk harfini kesmez', async ({ page }) => {
        // Türkçe sesi olan bilgisayarda dinle düğmesi balonu daraltır, yazı iki satıra bölünürdü: ses hep yok
        await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: null }));
        await page.setViewportSize({ width: 360, height: 640 });
        await ac(page, 6);
        await hazir(page);
        await page.addStyleTag({ content: '[class*=toast] { visibility: hidden !important; } .kuyruksuz::before { display: none !important; } .eski, .eski::before { z-index: auto !important; }' });
        const kare = async (sinif) => page.screenshot({ clip: await page.evaluate((s) => { const y = document.querySelector('.ds-yazi'), g = document.createRange(); y.className = 'ds-yazi ' + s; g.selectNodeContents(y); const r = g.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sinif) });
        // Kuyruksuz hâlinden gözle ayrılan nokta sayısı (kenar yumuşatmasının bir iki tonluk farkı sayılmaz)
        const fark = async (sinif) => page.evaluate(async (P) => {
            const [a, b] = await Promise.all(P.map(async (s) => { const r = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type: 'image/png' })), c = Object.assign(document.createElement('canvas'), { width: r.width, height: r.height }), x = c.getContext('2d'); x.drawImage(r, 0, 0); return x.getImageData(0, 0, r.width, r.height).data; }));
            let n = 0;
            for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(a[i + k] - b[i + k]) > 40)) n++;
            return n;
        }, [(await kare(sinif)).toString('base64'), (await kare('kuyruksuz')).toString('base64')]);
        await expect.poll(() => fark(''), { message: 'kuyruk yazının üstüne binmez', timeout: 10000 }).toBe(0);
        expect(await fark('eski'), 'ölçüm, yazının üstüne binen kuyruğu görür').toBeGreaterThan(4);
    });

    test('armağan tur: yıldız ondan önce yazılır; üç boncuk seçince kural üç kez yinelenir, üçü aynı olamaz', async ({ page }) => {
        test.setTimeout(60000);
        await ac(page);
        await turSec(page, 'kur');
        await bolumAc(page, 6);
        await expect(page.locator('.ds-yazi')).toHaveText('Kendi kuralını kur!');
        await expect(page.locator('.ds-goz')).toHaveCount(6);
        const s = '.ds-goz[data-no="2"]';
        await page.locator(s).click(); await page.locator(s).click();
        await expect(page.locator(s), 'üçüncü kez aynısı seçilemez').toHaveClass(/sonuk/);
        await page.locator('.ds-goz[data-no="4"]').click();
        await expect(page.locator('.ds-slot > .ds-parca')).toHaveCount(9);
        const D = (await page.locator('.ds-dizi').getAttribute('aria-label')).replace('Kolye: ', '').split(', ');
        expect(D.slice(3)).toEqual([...D.slice(0, 3), ...D.slice(0, 3)]);
        expect(D[0]).toBe(D[1]); expect(D[2]).not.toBe(D[0]);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await expect(page.locator('.ds-kap.senlik')).toBeVisible({ timeout: 8000 });
    });

    test('çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa 1. bölüm', async ({ page }) => {
        test.setTimeout(90000);
        const cik = async () => { await page.locator('.game-toolbar .toolbar-btn').first().click(); await expect(page.locator('.ds-kap')).toHaveCount(0); };
        const gir = async () => { await page.locator(`.continue-ray .game-card[data-game="${SLUG}"]`).click(); await expect(page.locator('.ds-kap')).toBeVisible({ timeout: 20000 }); };
        await ac(page);
        await oyna(page, 1, (s) => page.locator(s).click());
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        await cik(); await gir();
        expect(await puan(page)).toMatchObject({ seviye: 2, correct: 0, wrong: 0, durum: 'PLAYING' });
        await expect(page.locator('#toolbar-level .level-dot').nth(1)).toHaveClass(/active/);
        await cik();
        await page.evaluate(() => [2, 3, 5].forEach((n) => Progress.setLevelStars('desen', n, 1)));
        await gir();
        expect((await puan(page)).seviye, 'arada kalan yıldızsız bölüm').toBe(4);
        await cik();
        await page.evaluate(() => [4, 6].forEach((n) => Progress.setLevelStars('desen', n, 2)));
        await gir();
        expect((await puan(page)).seviye, 'hepsi bitti: baştan').toBe(1);
        expect(await yildiz(page, 1), 'yıldızlar durur').toBe(3);
    });

    test('hep yanlışa basan bölümü bitirir ama 1 yıldız alır', async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, 2);
        for (let i = 0; i < 25; i++) {
            const b = await hazir(page);
            if (b === null) break;
            await page.locator(b.yanlis[0] || b.dogru[0]).click();
            if (!b.yanlis.length) await expect.poll(async () => { const x = await bak(page); return x === null || x.yanlis.length > 0; }, { timeout: 8000 }).toBe(true);
        }
        expect(await yildiz(page, 2)).toBe(1);
    });

    test('erken çıkış: son boncuk takıldığı anda yıldız yazılır, bir kez', async ({ page }) => {
        test.setTimeout(60000);
        await ac(page);
        await page.evaluate(() => { window.__yaz = []; const f = Progress.setLevelStars; Progress.setLevelStars = (g, l, s) => { const once = Progress.getLevelStars(g, l); f(g, l, s); if (Progress.getLevelStars(g, l) !== once) window.__yaz.push([l, s]); }; });
        for (let i = 0; i < 5; i++) {
            await page.locator((await hazir(page)).dogru[0]).click();
            await expect.poll(async () => (await puan(page)).correct).toBe(i + 1);
        }
        expect(await page.evaluate(() => window.__yaz)).toEqual([[1, 3]]);
        await page.locator('.game-toolbar .toolbar-btn').first().click();
        await expect(page.locator('.ds-kap')).toHaveCount(0);
        expect(await yildiz(page, 1)).toBe(3);
        expect(await page.evaluate(() => window.__yaz.length)).toBe(1);
    });

    test('hareket açıkken: ekran tur ortasında, boncuk uçarken ve gösteride döner; bölüm değişince eski iş kalmaz', async ({ page }) => {
        test.setTimeout(90000);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const bas = async (s) => { const o = await orta(page, s); await page.mouse.click(o.x, o.y); };
        await ac(page, 6);
        const b = await hazir(page), say = await dolu(page);
        await bas(b.dogru[0]);
        await page.setViewportSize({ width: 844, height: 390 });
        await expect(page.locator('.ds-kap')).toHaveAttribute('data-bicim', 'basik');
        await expect.poll(() => dolu(page)).toBe(say + 1);
        await expect(page.locator('.ds-ucan')).toHaveCount(0);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
        await page.setViewportSize({ width: 390, height: 780 });
        await expect(page.locator('.ds-kap')).toHaveAttribute('data-bicim', 'dik');
        await bas((await hazir(page)).dogru[0]);
        await expect.poll(async () => (await puan(page)).correct).toBe(2);
        await expect(page.locator('.ds-kap:not(.bitti)')).toBeVisible({ timeout: 8000 });
        await bas((await hazir(page)).dogru[0]);
        await bolumAc(page, 1);
        await page.waitForTimeout(1500);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await expect(page.locator('.ds-kap')).toHaveCount(1);
        // Biten kolye gerçekten boyna uçar: hareketin son karesi boynun yerine ve boyuna denk gelir
        await page.evaluate(() => {
            const f = Element.prototype.animate, orta = (r) => [r.left + r.width / 2, r.top + r.height / 2];
            Element.prototype.animate = function (k, ayar) {
                if (this.classList.contains('ds-dizi')) { const a = this.getBoundingClientRect(), b = document.querySelector('.ds-boyun').getBoundingClientRect(), m = /translate\((\S+)px, (\S+)px\) scale\((\S+)\)/.exec(k[k.length - 1].transform).slice(1).map(Number); window.__ucus = { x: orta(a)[0] + m[0] - orta(b)[0], y: orta(a)[1] + m[1] - orta(b)[1], boy: a.width * m[2] / b.width }; }
                return f.call(this, k, ayar);
            };
        });
        await oyna(page, 1, bas);
        await expect(page.locator('.ds-kap.senlik')).toBeVisible();
        const u = await page.evaluate(() => window.__ucus);
        expect(Math.hypot(u.x, u.y), 'uçuş boyunda biter').toBeLessThan(12);
        expect(Math.abs(u.boy - 1), 'boynun eninde biter').toBeLessThan(0.15);
        expect(await page.evaluate(() => { const c = document.querySelector('.ds-kolye'), d = c.getContext('2d').getImageData(Math.floor(c.width / 2) - 3, 0, 6, 3).data; return d.some((v, i) => i % 4 === 3 && v > 40); }), 'askıdaki kolye kancaya bağlı').toBe(true);
        await page.setViewportSize({ width: 844, height: 390 });
        await expect.poll(() => page.evaluate(() => { const k = document.querySelector('.ds-kap').getBoundingClientRect(), p = document.querySelector('.ds-panda').getBoundingClientRect(); return p.top >= k.top - 8 && p.bottom <= k.bottom + 60 && Math.abs(p.left + p.width / 2 - k.left - k.width / 2) < 30; }), { message: 'gösteri dönen ekrana yeniden oturur', intervals: [60] }).toBe(true);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        await expect(page.locator('.ds-kap')).toHaveAttribute('data-bicim', 'basik');
    });

    test('gösteren el: hareket azaltılmışken doğru boncuğun üstünde durur, hareketliyken yuvaya gider', async ({ page }) => {
        await ac(page);
        const el = page.locator('.ds-el'), uc = async () => { const e = await el.boundingBox(); return e && { x: e.x + 8, y: e.y + 4 }; };
        const icinde = (p, k) => !!p && p.x > k.x && p.x < k.x + k.width && p.y > k.y && p.y < k.y + k.height;
        await expect(el).toBeVisible({ timeout: 6000 });
        const b = await bak(page);
        expect(icinde(await uc(), (await orta(page, b.dogru[0])).k), 'el doğru boncuğun üstünde').toBe(true);
        await page.setViewportSize({ width: 390, height: 780 });
        await expect(page.locator('.ds-kap')).toHaveAttribute('data-bicim', 'dik');
        await expect.poll(async () => icinde(await uc(), (await orta(page, b.dogru[0])).k), 'ekran dönünce el de gelir').toBe(true);
        const ip = await page.locator('.ds-ip2').boundingBox(), t1 = await orta(page, '.ds-toka:not(.sag)'), t2 = await orta(page, '.ds-toka.sag');
        expect(Math.abs(ip.x - t1.x) + Math.abs(ip.x + ip.width - t2.x), 'ip tokadan tokaya uzanır').toBeLessThan(30);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await bolumAc(page, 1);
        await expect(el).toBeVisible({ timeout: 6000 });
        const yuva = (await orta(page, '.ds-yuva.aktif')).k;
        await expect.poll(async () => icinde(await uc(), yuva), { timeout: 6000, intervals: [60] }).toBe(true);
        await page.mouse.click(5, 300);
        await expect(el, 'çocuk dokununca el çekilir').toBeHidden();
    });

    for (const [w, h] of [[1366, 768], [844, 390], [568, 320]]) {
        test(`ses listesi sonradan gelince (${w}×${h}) dinle düğmesi sığar, balon Panda'nın yüzüne binmez`, async ({ page }) => {
            await page.addInitScript(() => {
                // Konuşma motoru bütünüyle sahte: Windows'taki WebKit'te hiç yok
                const S = new EventTarget(), ses = { lang: 'tr-TR', name: 'Deneme', localService: true, default: true, voiceURI: 'x' };
                let acik = false;
                window.__okunan = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
                S.getVoices = () => (acik ? [ses] : []); S.cancel = () => {}; S.speak = (u) => window.__okunan.push(u.text);
                Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: S });
                window.__sesAc = () => { acik = true; S.dispatchEvent(new Event('voiceschanged')); };
            });
            await page.setViewportSize({ width: w, height: h });
            await ac(page, 4);
            await expect(page.locator('.ds-dinle')).toBeHidden();
            await page.evaluate(() => window.__sesAc());
            await expect(page.locator('.ds-dinle')).toBeVisible();
            await expect.poll(() => page.evaluate(() => {
                const r = (s) => document.querySelector(s).getBoundingClientRect(), k = r('.ds-kap'), p = r('.ds-panda'), S = [], d = r('.ds-dinle');
                const yuz = { left: p.left + p.width * 0.2, right: p.right - p.width * 0.2, top: p.top + p.height * 0.09, bottom: p.bottom - p.height * 0.19 };
                ['.ds-yazi', '.ds-dinle'].forEach((s) => { const a = r(s); if (a.left < k.left || a.right > k.right || a.top < k.top) S.push(s + ' taşıyor'); [yuz, r('.ds-tepsi')].forEach((q, i) => { if (Math.min(a.right, q.right) - Math.max(a.left, q.left) > 1 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 1) S.push(s + (i ? ' tepside' : ' yüzde')); }); });
                if (d.width < 44) S.push('dinle küçük');
                return S;
            })).toEqual([]);
            // Oyun yönergeyi kendiliğinden de okur (açılış, bekleyen çocuğa ipucu): yalnız tıkın içindeki okuma sayılır
            await page.evaluate(() => {
                const e = document.querySelector('.ds-dinle'); let n = 0;
                e.addEventListener('click', () => { n = window.__okunan.length; }, true);
                document.addEventListener('click', () => { window.__tikta = window.__okunan.slice(n); });
            });
            await page.locator('.ds-dinle').click();
            expect(await page.evaluate(() => window.__tikta), 'dinle düğmesi yönergeyi bir kez okur').toHaveLength(1);
        });
    }

    test('uzun basınca menü açılmaz, boncuk seçilmez ya da taşınmaz; Panda\'ya dokunmak puanı değiştirmez', async ({ page }) => {
        await ac(page);
        expect(await page.evaluate(() => ['contextmenu', 'dragstart'].map((t) => document.querySelector('.ds-goz').dispatchEvent(new Event(t, { bubbles: true, cancelable: true }))))).toEqual([false, false]);
        await page.locator('.ds-panda').click();
        await page.locator('.ds-panda').click();
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0 });
        await page.locator((await hazir(page)).dogru[0]).click();
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
    });
});

test.describe('resimler', () => {
    test('36 boncuk: altı renk ve altı biçim gözle ayrılır', async ({ page }) => {
        await ac(page, 4);
        await expect(page.locator('.ds-b.duz, .ds-r.duz')).toHaveCount(0);
        // Sahnede görünen boncuklar toplanır: bölümler gezilir, her çeşit bir kez ölçülür
        const T = {};
        for (let i = 0; i < 14; i++) {
            await bolumAc(page, 6);
            await expect(page.locator('.ds-b.duz')).toHaveCount(0);
            Object.assign(T, await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ds-goz .ds-b')].map((c) => {
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, L = [[], [], []];
                let dolu = 0;
                for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { dolu++; if (i % 16 === 0) [0, 1, 2].forEach((k) => L[k].push(d[i + k])); }
                const renk = L.map((q) => q.sort((a, b) => a - b)[q.length >> 1]);
                // Biçimin izi: ağırlık merkezinden 36 yöne dış çizgiye uzaklık (ortalamasına oranı); renge ve boya bağlı değildir
                const dol = (x, y) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 128;
                let n = 0, mx = 0, my = 0;
                for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (dol(x, y)) { n++; mx += x; my += y; }
                const iz = Array.from({ length: 36 }, (_, k) => { const t = Math.PI * k / 18; let u = 0; while (dol(Math.round(mx / n + Math.cos(t) * u), Math.round(my / n + Math.sin(t) * u))) u += 0.5; return u; }), o = iz.reduce((a, b) => a + b) / 36;
                return [c.dataset.s + '/' + c.dataset.c, { renk, pay: dolu / (c.width * c.height), iz: iz.map((u) => u / o) }];
            }))));
            if (new Set(Object.keys(T).map((k) => k.split('/')[1])).size === 6 && new Set(Object.keys(T).map((k) => k.split('/')[0])).size === 6) break;
        }
        const lab = (p) => { const [r, g, b] = p.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
        const A = Object.entries(T).map(([k, v]) => ({ s: k.split('/')[0], r: k.split('/')[1], ...v, l: lab(v.renk) }));
        expect(new Set(A.map((a) => a.r)).size, 'altı renk görüldü').toBe(6);
        expect(new Set(A.map((a) => a.s)).size, 'altı biçim görüldü').toBe(6);
        for (const a of A) for (const b of A) {
            if (a.r < b.r) expect.soft(Math.hypot(...a.l.map((v, i) => v - b.l[i])), `${a.r} / ${b.r}`).toBeGreaterThanOrEqual(20);
            // En yakın çift küre ile küp: 0,05. Aynı biçimin iki rengi arasında 0,01'in altında kalır
            const fark = a.iz.reduce((t, v, i) => t + Math.abs(v - b.iz[i]), 0) / 36;
            if (a.s < b.s) expect.soft(fark, `${a.s} / ${b.s} biçimi`).toBeGreaterThanOrEqual(0.04);
            else if (a.s === b.s) expect.soft(fark, `${a.s}: ${a.r} / ${b.r} aynı biçim`).toBeLessThan(0.02);
        }
    });

    test('resim hiç inmezse düz biçimlerle oynanır, istek yağmaz', async ({ page, context }) => {
        let istek = 0;
        await context.route(/assets\/images\/oyun\/desen\//, (r) => { istek++; return r.abort(); });
        await ac(page, 2);
        for (let i = 0; i < 2; i++) {
            const b = await hazir(page);
            await expect(page.locator(b.dogru[0] + ' .ds-b.duz')).toBeVisible();
            await page.locator(b.dogru[0]).click();
            await expect.poll(async () => (await puan(page)).correct).toBe(i + 1);
        }
        expect(istek).toBeLessThan(16);
    });
});

// ---- sığma: [en, boy]; en küçük ekranda da dokunma yeri 56 px
const BOYLAR = [[1366, 768], [1280, 720], [1366, 625], [1920, 945], [2560, 1300], [768, 1024], [390, 780], [360, 640], [320, 568], [844, 390], [568, 320], [320, 454], [568, 274]];
test.describe('sığma', () => {
    for (const [w, h] of BOYLAR) {
        test(`${w}×${h}: bütün bölümler ekrana sığar, düğmeler büyük ve ayrı`, async ({ page }) => {
            test.setTimeout(60000);
            await page.setViewportSize({ width: w, height: h });
            await ac(page);
            for (const genis of [false, true]) {
                if (genis) await page.addStyleTag({ content: '.ds-kap * { letter-spacing: .05em !important; }' });
                for (const [no, tur] of [[1, ''], [2, ''], [3, ''], [4, ''], [5, 'say'], [5, 'dag'], [5, 'boy'], [6, ''], [6, 'kur']]) {
                    await turSec(page, tur);
                    await bolumAc(page, no);
                    const K = await page.evaluate((n) => {
                        const kap = document.querySelector('.ds-kap'), k = kap.getBoundingClientRect(), S = [];
                        kap.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (e) { a.cancel(); } });
                        const kutu = [...kap.querySelectorAll('.ds-goz, .ds-yazi, .ds-dinle:not([hidden]), .ds-tepsi, .ds-panda')].map((e) => [e.className.split(' ')[0], e.getBoundingClientRect()]);
                        kutu.forEach(([ad, r]) => { if (r.left < k.left - 1 || r.right > k.right + 1 || r.top < k.top - 1 || r.bottom > k.bottom + 1) S.push(`${n} ${ad} taşıyor ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); });
                        kutu.forEach(([a, r], i) => kutu.slice(i + 1).forEach(([b, q]) => { const x = Math.min(r.right, q.right) - Math.max(r.left, q.left), y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (x > 3 && y > 3 && ![a, b].includes('ds-panda')) S.push(`${n} ${a} / ${b} biniyor ${Math.round(x)}×${Math.round(y)}`); }));
                        const p = kap.querySelector('.ds-panda').getBoundingClientRect(), t = kap.querySelector('.ds-tepsi').getBoundingClientRect(), y = kap.querySelector('.ds-yazi'), yr = y.getBoundingClientRect();
                        if (Math.min(yr.right, p.right - p.width * 0.2) - Math.max(yr.left, p.left + p.width * 0.2) > 2 && Math.min(yr.bottom, p.bottom) - Math.max(yr.top, p.top + p.height * 0.08) > 2) S.push(n + ' balon Panda\'nın yüzünde');
                        [...kap.querySelectorAll('.ds-slot .ds-b, .ds-yuva')].forEach((e) => { const r = e.getBoundingClientRect(); if (r.left < t.left || r.right > t.right || r.top < t.top || r.bottom > t.bottom) S.push(n + ' boncuk tepsiden taşıyor'); });
                        if (y.scrollWidth > y.clientWidth + 1 || parseFloat(getComputedStyle(y).fontSize) < 14) S.push(n + ' yazı');
                        if (document.documentElement.scrollWidth > innerWidth) S.push('yatay kaydırma');
                        return { S: [...new Set(S)], en: Math.min(...[...kap.querySelectorAll('.ds-goz')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))), bon: Math.min(...[...kap.querySelectorAll('.ds-slot .ds-b')].map((b) => b.getBoundingClientRect().width), 99) };
                    }, `${no}${tur}`);
                    expect(K.S, `${w}×${h}`).toEqual([]);
                    expect(K.en, `${no}${tur} en küçük dokunma yeri`).toBeGreaterThanOrEqual(w <= 320 || h <= 320 ? 56 : 64);
                    if (tur !== 'boy') expect(K.bon, `${no}${tur} boncuk seçilir irilikte`).toBeGreaterThanOrEqual(w <= 320 || h <= 320 ? 24 : 30);
                }
            }
        });
    }
});
