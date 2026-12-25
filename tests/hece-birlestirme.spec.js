/* ============================================
   Hece Birleştirme (Hece Köprüsü) testleri — kurallar tarayıcısız: tests/hece-birlestirme-motor.mjs
   --------------------------------------------
   1) Altı bölüm gerçek girişle baştan sona (dokunuş + sürükleme / dokunmatik / klavye): kusursuz oynayış 3 yıldız, bölüm arasında pencere yok.
   2) Yanlış tahta suya düşüp döner, söner, yeniden saydırmaz; ikinci yanlışta doğrusu parlar. Sürükleme payı, titreyen parmak, çift dokunuş, iki parmak.
   3) Kaç hece: örnek gösterilir; az yaprakta hece, çok yaprakta yaprak artar; gösteri sürerken yeni sayı seçilebilir.
      Resim her sözcükte hece sayısı kadar zıplar; ilk turdaki soru sonuna kadar okunur.
   4) Erken çıkış, kaldığı bölümden sürdürme, resimsiz oynama, ses düğmesi, gösteren el, ekran dönmesi.
   5) On üç boyda sığma ve dokunma yeri (en uzun sözcüklerle, geniş yazıyla da).
   Doğru yanıt ekrandan okunur: tabeladaki resmin adı → heceleri.
   Çalıştırma: PORT=8765 npx playwright test tests/hece-birlestirme.spec.js
   ============================================ */
/* global GameEngine, Progress, HeceMotor */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const SLUG = 'hece-birlestirme';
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
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED|due to access control checks/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    }, { auto: true }],
});
test.setTimeout(90000);                    // yazılımla çizen yavaş makine için geniş süre; beklemeler hep koşula bağlı

async function ac(page, bolum = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('.hb-tahta').first()).toBeVisible({ timeout: 20000 });
    if (bolum > 1) await bolumAc(page, bolum);
}
async function bolumAc(page, n) {
    await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b, true), n);
    await expect(page.locator('.hb-kap')).toHaveCount(1);
}
const puan = (page) => page.evaluate(() => ({ ...GameEngine.getScore(), seviye: GameEngine.getCurrentLevel(), durum: GameEngine.getState() }));
const yildiz = (page, n) => page.evaluate((b) => Progress.getLevelStars('hece-birlestirme', b), n);

// Ekrana bakan çocuk: resmin adından heceler, ilk boş yer, eldeki tahtalar
const bak = (page) => page.evaluate(() => {
    const kap = document.querySelector('.hb-kap'), r = kap && kap.querySelector('.hb-resim .hb-s');
    if (!r || kap.classList.contains('senlik')) return null;
    const ad = r.dataset.r.slice(2), h = HeceMotor.BANKA[ad][0].split('-'), sec = (b) => `.hb-tepsi [data-is="${b.dataset.is}"][data-no="${b.dataset.no}"]`;
    const adalar = kap.querySelectorAll('.hb-ada'), ada = adalar[adalar.length - 1], T = [...kap.querySelectorAll('.hb-tepsi .hb-tahta:not(.gitti)')], kayma = adalar.length > 1 || ada.getAnimations().some((a) => a.playState === 'running');
    if (kap.dataset.tip === 'say') return { ad, h, kayma, dogru: `.hb-tepsi [data-no="${h.length}"]`, yanlis: T.filter((b) => +b.dataset.no !== h.length && !b.classList.contains('sonuk')).map(sec), kopru: false };
    const yuva = [...ada.querySelectorAll('.hb-yuva')], y = yuva.findIndex((q) => !q.classList.contains('dolu')), b = T.find((x) => x.textContent === h[y]);
    const yeri = (i) => { const q = yuva[i].getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, w: q.width, h: q.height }; };
    return { ad, h, y, kayma, kopru: true, dogru: b ? sec(b) : null, yanlis: T.filter((x) => x !== b && !x.classList.contains('sonuk')).map(sec), yuvalar: yuva.map((_, i) => yeri(i)), hece: Object.fromEntries(T.map((x) => [x.textContent, sec(x)])) };
});
const ortasi = async (page, s) => { const r = await page.locator(s).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
async function surukle(page, s, hedef) {
    const a = await ortasi(page, s);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move((a.x + hedef.x) / 2, (a.y + hedef.y) / 2, { steps: 3 }); await page.mouse.move(hedef.x, hedef.y, { steps: 3 });
    await page.mouse.up();
}
// Kaymanın bitip tahtaların basılabilir olduğu ve doğru tahtanın elde olduğu an
async function hazir(page) {
    let b;
    await expect.poll(async () => { b = await bak(page); return b === null || !!(b.dogru && !b.kayma && (!b.kopru || b.y > -1)); }, { timeout: 9000 }).toBe(true);
    return b;
}
// Başlayan her canlandırmanın adı (yeniden başlamayan hareket burada görünmez)
const canlandirma = (page) => page.evaluate(() => { window.__c = []; document.addEventListener('animationstart', (e) => window.__c.push(e.animationName), true); });
const kez = (page, ad) => page.evaluate((a) => window.__c.filter((x) => x === a).length, ad);
// Türkçe sesi olan cihaz: okunan ve kesilen her şey sırayla __s'ye yazılır
const SES_GUNLUGU = () => {
    window.__s = [];
    const sahte = { getVoices: () => [{ lang: 'tr-TR', localService: true, name: 'deneme' }], speak: (u) => window.__s.push(u.text), cancel: () => window.__s.push('(kes)'), addEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
// Bir bölümü ekrandan okuyarak bitirir. bas(seçici, bakış): gerçek giriş
async function oyna(page, bolum, bas, tur = 99) {
    for (let i = 0; i < 80; i++) {
        const b = await hazir(page), once = await puan(page);
        if (b === null || once.seviye !== bolum || once.correct >= tur) return;
        await bas(b.dogru, b);
        await expect.poll(async () => { const s = await bak(page), p = await puan(page); return s === null || p.correct > once.correct || p.seviye !== bolum || s.y !== b.y; }, { timeout: 6000 }).toBe(true);
        // Son hece konduysa sıradaki sözcük beklenir
        if ((await puan(page)).correct > once.correct) await expect.poll(async () => { const s = await bak(page); return s === null || s.ad !== b.ad || (await puan(page)).seviye !== bolum; }, { timeout: 12000 }).toBe(true);
    }
    throw new Error('bölüm bitmedi');
}

test.describe('baştan sona gerçek giriş', () => {
    test.use({ reducedMotion: 'no-preference' });             // çocuğun gördüğü hâl: uçan tahta, kayan dere

    for (const no of [1, 2, 3, 4, 5, 6]) {
        test(`${no}. bölüm fareyle kusursuz: 3 yıldız, ${no < 6 ? 'sıradaki kendi başlar' : 'pencere açılır'}`, async ({ page }) => {
            test.setTimeout(240000);                                   // ekran kartsız WebKit'te hareketli bölüm iki dakikayı bulur
            await ac(page, no);
            let k = 0;
            // Bir dokunur, bir sürükler
            await oyna(page, no, (s, b) => (b.kopru && k++ % 2 ? surukle(page, s, b.yuvalar[b.y]) : page.locator(s).click()));
            await expect.poll(() => yildiz(page, no)).toBe(3);
            if (no < 6) {
                await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(no + 1);
                await expect(page.locator('#level-complete')).toBeHidden();
                await expect(page.locator('.hb-kap')).toBeVisible();
            } else await expect(page.locator('#level-complete')).toBeVisible({ timeout: 10000 });
        });
    }

    test('klavyeyle: ok tuşları ve Enter 1. bölümün yarısını, 4. bölümde bir sözcüğü çözer', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.hb-kap')).toBeFocused();
        const git = async (s) => {
            const hedef = Number(await page.locator(s).getAttribute('data-no'));
            if (await page.evaluate(() => !document.activeElement.matches('.hb-tahta'))) await page.keyboard.press('Enter');
            for (let i = 0; i < 8; i++) {
                const simdi = await page.evaluate(() => Number((document.activeElement.dataset || {}).no));
                if (simdi === hedef) break;
                await page.keyboard.press(Number.isNaN(simdi) ? 'ArrowDown' : simdi < hedef ? 'ArrowRight' : 'ArrowLeft');
            }
            await expect(page.locator(s)).toBeFocused();
            await page.keyboard.press('Enter');
        };
        await oyna(page, 1, git, 3);
        expect(await puan(page)).toMatchObject({ correct: 3, wrong: 0 });
        await bolumAc(page, 4);
        await oyna(page, 4, git, 1);
        expect(await puan(page)).toMatchObject({ correct: 1, wrong: 0 });
    });
});

test.describe('dokunmatik telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('dokunarak: 1. bölüm biter, 2. kendi başlar; her tahtaya çift dokunmak yanlış saydırmaz', async ({ page }) => {
        test.setTimeout(120000);
        await ac(page);
        await oyna(page, 1, async (s) => { const o = await ortasi(page, s); await page.touchscreen.tap(o.x, o.y); await page.touchscreen.tap(o.x, o.y); });
        await expect.poll(() => yildiz(page, 1)).toBe(3);
        await expect.poll(async () => (await puan(page)).seviye, { timeout: 10000 }).toBe(2);
        await bolumAc(page, 4);
        const o = await ortasi(page, (await hazir(page)).dogru);
        await page.touchscreen.tap(o.x, o.y); await page.touchscreen.tap(o.x, o.y);
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
        expect((await puan(page)).wrong).toBe(0);
    });
});

test.describe('hamleler', () => {
    test('yanlış tahta suya düşer, sönük döner, yeniden saydırmaz; ikinci yanlışta doğrusu parlar', async ({ page }) => {
        await ac(page, 6);
        let b = await hazir(page);
        const [y1, y2] = b.yanlis;
        await page.locator(y1).click();
        await expect(page.locator(y1)).toHaveClass(/gitti/);
        await expect(page.locator(y1)).toHaveClass(/sonuk/, { timeout: 9000 });
        await expect(page.locator(y1)).not.toHaveClass(/gitti/);
        expect((await puan(page)).wrong).toBe(1);
        await expect(page.locator('.hb-tahta.parla')).toHaveCount(0);
        await page.locator(y1).click();
        expect((await puan(page)).wrong, 'sönük tahta yeniden sayılmaz').toBe(1);
        await page.locator(y2).click();
        await expect(page.locator(b.dogru)).toHaveClass(/parla/, { timeout: 9000 });
        expect((await puan(page)).wrong).toBe(2);
        await page.locator(b.dogru).click();
        await expect(page.locator('.hb-konan')).toHaveCount(1);
        await expect(page.locator('.hb-tahta.sonuk, .hb-tahta.parla')).toHaveCount(0);
        b = await bak(page);
        expect(b.y).toBe(1);
    });

    test('sürükle: yerin 40 px dışında bırakınca da oturur, sırası gelmeyen hece kendi yerine konur, boşa bırakınca yanlış sayılmaz', async ({ page }) => {
        await ac(page, 3);
        let b = await hazir(page);
        await surukle(page, b.hece[b.h[2]], b.yuvalar[2]);
        await expect(page.locator('.hb-yuva[data-y="2"]')).toHaveClass(/dolu/);
        const once = await ortasi(page, b.dogru);
        await surukle(page, b.dogru, { x: once.x + 90, y: once.y + 10 });
        await expect.poll(async () => Math.round((await ortasi(page, b.dogru)).x - once.x)).toBe(0);
        const y0 = b.yuvalar[0];
        await surukle(page, b.dogru, { x: y0.x, y: y0.y - y0.h / 2 - 40 });
        await expect(page.locator('.hb-yuva[data-y="0"]')).toHaveClass(/dolu/);
        b = await bak(page);
        expect(b.y).toBe(1);
        expect((await puan(page)).wrong).toBe(0);
        await page.locator(b.dogru).click();
        await expect.poll(async () => (await puan(page)).correct).toBe(1);
    });

    test('titreyen parmak dokunuştur; duran parmak varken öteki çalışır, iki tahta aynı anda taşınır', async ({ page }) => {
        await ac(page, 3);
        const b = await hazir(page);
        await page.evaluate(([s1, s3, y2]) => {
            const at = (e, tur, id, x, y) => e.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y, button: 0, buttons: 1 }));
            const q = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e, r.left + r.width / 2, r.top + r.height / 2]; };
            const kap = document.querySelector('.hb-kap'), [a, ax, ay] = q(s1), [c, cx, cy] = q(s3);
            at(kap, 'pointerdown', 11, 8, 300);                              // tableti tutan başparmak
            at(a, 'pointerdown', 12, ax, ay); at(c, 'pointerdown', 13, cx, cy);
            at(window, 'pointermove', 12, ax + 14, ay + 12); at(window, 'pointermove', 13, y2.x, y2.y);
            at(window, 'pointermove', 11, 9, 301); at(window, 'pointerup', 11, 9, 301);
            at(window, 'pointerup', 12, ax + 14, ay + 12); at(window, 'pointerup', 13, y2.x, y2.y);
        }, [b.hece[b.h[0]], b.hece[b.h[2]], b.yuvalar[2]]);
        await expect(page.locator('.hb-konan')).toHaveCount(2);
        await expect(page.locator('.hb-yuva[data-y="1"]')).toHaveClass(/sirada/);
        expect((await puan(page)).wrong).toBe(0);
    });

    test('rastgele basan bölümü bitirir ama 1 yıldız alır; yıldız son tahta konduğu anda bir kez yazılır', async ({ page }) => {
        test.setTimeout(120000);
        await ac(page, 2);
        await page.evaluate(() => { const f = Progress.setLevelStars; window.__y = []; Progress.setLevelStars = (...a) => { window.__y.push([...a, document.querySelectorAll('.hb-konan').length]); return f(...a); }; });
        await oyna(page, 2, async (s, b) => {
            if (b.y === 0 && b.yanlis.length > 1 && !(await page.locator('.hb-tahta.sonuk').count())) { await page.locator(b.yanlis[0]).click(); await expect(page.locator(b.yanlis[0])).toHaveClass(/sonuk/, { timeout: 9000 }); await expect(page.locator(b.yanlis[0])).not.toHaveClass(/gitti/); }
            await page.locator(s).click();
        });
        const y = await page.evaluate(() => window.__y);
        expect(y[0].slice(0, 3)).toEqual(['hece-birlestirme', 2, 1]);
        expect(y[0][3], 'son tahta daha uçuyorken yazılmış').toBeLessThan(2);
        expect(await yildiz(page, 2)).toBe(1);
    });
});

test.describe('kaç hece', () => {
    test('ilk turda resim hecelenir ve el gösterir; az yaprakta hece, çok yaprakta yaprak artar; gösteri beklenmeden yeni sayı seçilir', async ({ page }) => {
        await ac(page);
        // İlk sözcük iki heceli gelsin: hem az hem çok denenebilsin
        await page.evaluate(() => { const f = HeceMotor.baslat; HeceMotor.baslat = (...a) => { let O; do O = f(...a); while (O.soru.h.length !== 2); return O; }; });
        await bolumAc(page, 4);
        await expect(page.locator('.hb-ad')).toHaveText(await page.evaluate(() => HeceMotor.sozcuk(document.querySelector('.hb-s').dataset.r.slice(2))));
        await expect(page.locator('.hb-nokta i.yandi')).toHaveCount(2, { timeout: 9000 });
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 9000 });
        await page.locator('.hb-tepsi [data-no="1"]').click();
        await expect(page.locator('.hb-el')).toBeHidden();
        await expect(page.locator('.hb-yaprak')).toHaveCount(1);
        await expect(page.locator('.hb-balon')).toHaveCount(1, { timeout: 9000 });                     // iki heceden biri açıkta kaldı
        await page.locator('.hb-tepsi [data-no="4"]').click();                                       // gösteri bitmeden
        await expect(page.locator('.hb-balon')).toHaveCount(0);
        await expect(page.locator('.hb-yaprak')).toHaveCount(4);
        await expect(page.locator('.hb-yaprak.fazla')).toHaveCount(2, { timeout: 9000 });
        await expect(page.locator('.hb-tepsi [data-no="2"]')).toHaveClass(/parla/, { timeout: 9000 });
        await expect(page.locator('.hb-yaprak')).toHaveCount(0, { timeout: 9000 });
        await page.locator('.hb-tepsi [data-no="1"]').click();
        expect(await puan(page), 'sönük sayı yeniden sayılmaz').toMatchObject({ correct: 0, wrong: 2 });
        await page.locator('.hb-tepsi [data-no="2"]').click();
        await expect(page.locator('.hb-boncuk.dolu')).toHaveCount(1, { timeout: 6000 });
        expect((await puan(page)).correct).toBe(1);
    });
});

// Ayar dosyası hareketi kapatır (reducedMotion: 'reduce'); hareketin kendisi burada açıkken ölçülür
test.describe('kaç hece, hareket açık', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('resme dokununca her sözcükte hece sayısı kadar zıplar; sönük sayıya yeniden dokununca sallanır', async ({ page }) => {
        await ac(page, 4);
        await canlandirma(page);
        await oyna(page, 4, (s) => page.locator(s).click(), 1);
        for (let tur = 2; tur <= 3; tur++) {
            const b = await hazir(page), once = await kez(page, 'hbHece');
            await page.locator('.hb-tabela').click();
            await expect.poll(async () => await kez(page, 'hbHece') - once, { timeout: 6000 }).toBe(b.h.length);
            await expect(page.locator('.hb-nokta i.yandi'), 'sonraki sözcüklerde nokta yanıtı vermez').toHaveCount(0);
            const s = b.yanlis[0], w = (await puan(page)).wrong;
            await page.locator(s).click();
            await expect(page.locator(s)).toHaveClass(/sonuk/);
            await expect(page.locator('.hb-yaprak')).toHaveCount(0, { timeout: 9000 });
            const sal = await kez(page, 'hbSalla');
            await page.locator(s).click();
            await expect.poll(async () => await kez(page, 'hbSalla') - sal).toBe(1);
            expect((await puan(page)).wrong).toBe(w + 1);
            const n = (await puan(page)).correct;
            await oyna(page, 4, (d) => page.locator(d).click(), n + 1);
        }
    });

    test('ilk turun sorusu sonuna kadar okunur: örnek sessiz oynar; hemen sayı seçen çocuğa örnek başlamaz', async ({ page }) => {
        await page.addInitScript(SES_GUNLUGU);
        await ac(page);
        await canlandirma(page);
        await page.evaluate(() => { window.__s.length = 0; GameEngine.startGame(GameEngine.getCurrentGame(), 4, true); });
        const b = await hazir(page);
        await expect.poll(() => kez(page, 'hbHece'), { timeout: 9000 }).toBe(b.h.length);
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 9000 });
        const S = await page.evaluate(() => window.__s), soru = S.indexOf(`${b.h.join('')}. Kaç hece?`);
        expect(soru, 'soru okundu').toBeGreaterThan(-1);
        expect(S.slice(soru + 1), 'sorudan sonra ses kesilmez, yenisi başlamaz').toEqual([]);
        expect(await kez(page, 'hbHece')).toBe(b.h.length);
        // Bölüm açılır açılmaz yanlış sayı seçilir: Kirpi yanlışı gösterirken noktalar yanıtı vermez
        await page.evaluate(() => {
            window.__c.length = 0;
            GameEngine.startGame(GameEngine.getCurrentGame(), 4, true);
            const n = HeceMotor.BANKA[document.querySelector('.hb-s').dataset.r.slice(2)][0].split('-').length;
            document.querySelector(`.hb-tepsi [data-no="${n === 1 ? 2 : 1}"]`).click();
        });
        await expect(page.locator('.hb-balon, .hb-yaprak.fazla')).toHaveCount(1, { timeout: 9000 });
        await expect(page.locator('.hb-yaprak')).toHaveCount(0, { timeout: 9000 });
        expect(await kez(page, 'hbHece')).toBe(0);
        await expect(page.locator('.hb-nokta i')).toHaveCount(0);
        // Yönergeden önce tahtaya dokunan çocuk hecesini duyar; yönerge sonradan başlayıp heceyi kesmez
        const hece = await page.evaluate(() => {
            window.__s.length = 0;
            GameEngine.startGame(GameEngine.getCurrentGame(), 1, true);
            window.__s.length = 0;
            const x = HeceMotor.BANKA[document.querySelector('.hb-s').dataset.r.slice(2)][0].split('-')[0];
            [...document.querySelectorAll('.hb-tahta')].find((e) => e.textContent === x).click();
            return x;
        });
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 9000 });
        expect(await page.evaluate(() => window.__s)).toEqual(['(kes)', hece]);
    });
});

test.describe('akış', () => {
    test('çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa 1. bölüm', async ({ page }) => {
        await ac(page);
        await page.evaluate(() => { [1, 2].forEach((n) => Progress.setLevelStars('hece-birlestirme', n, 2)); GameEngine.startGame(GameEngine.getCurrentGame(), 1); });
        await expect.poll(async () => (await puan(page)).seviye).toBe(3);
        await expect(page.locator('.hb-yuva')).toHaveCount(3);
        await page.evaluate(() => { [3, 4, 5, 6].forEach((n) => Progress.setLevelStars('hece-birlestirme', n, 1)); GameEngine.startGame(GameEngine.getCurrentGame(), 1); });
        await expect.poll(async () => (await puan(page)).seviye).toBe(1);
        await expect(page.locator('.hb-kap')).toHaveCount(1);
    });

    test('gösteren el ilk turda tahtayı boş yerine götürür, dokununca kaybolur, boşta kalınca yine çıkar', async ({ page }) => {
        await ac(page);
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 9000 });
        await page.mouse.click(20, 300);
        await expect(page.locator('.hb-el')).toBeHidden();
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 7000 });
        // El doğru tahtadan kalkıp yerine gider: gösterdiği nokta tahtanın içindedir
        const b = await bak(page), t = await page.locator(b.dogru).boundingBox(), e = await page.locator('.hb-el').evaluate((x) => { const k = document.querySelector('.hb-kap').getBoundingClientRect(); return [parseFloat(x.style.left) + k.left, parseFloat(x.style.top) + k.top]; });
        expect(e[0]).toBeGreaterThan(t.x); expect(e[0]).toBeLessThan(t.x + t.width); expect(e[1]).toBeGreaterThan(t.y); expect(e[1]).toBeLessThan(t.y + t.height);
    });

    test('ses: yönerge ve sözcük okunur; düğme ses listesi sonradan gelince görünür, ekrandan taşmaz', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await page.addInitScript(() => {
            window.__s = []; let f = null;
            const sahte = { getVoices: () => (window.__sesVar ? [{ lang: 'tr-TR', localService: true, name: 'deneme' }] : []), speak: (u) => window.__s.push(u.text), cancel() {}, addEventListener: (t, g) => { f = g; } };
            window.__sesGeldi = () => { window.__sesVar = true; f(); };
            Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
            window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        });
        await ac(page);
        await expect(page.locator('.hb-dinle')).toBeHidden();
        await page.evaluate(() => window.__sesGeldi());
        const d = page.locator('.hb-dinle');
        await expect(d).toBeVisible();
        const r = await d.boundingBox();
        expect(r.x + r.width).toBeLessThanOrEqual(320); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44);
        await d.click();
        const b = await bak(page), soz = b.h.join('');
        expect(await page.evaluate(() => window.__s.at(-1))).toBe(`${soz}. Heceleri sırayla köprüye koy.`);
        await page.locator(b.dogru).click();
        expect(await page.evaluate(() => window.__s.at(-1))).toBe(b.h[0]);
        await page.locator(b.hece[b.h[1]]).click();
        await expect.poll(() => page.evaluate(() => window.__s.at(-1)), { timeout: 6000 }).toBe(soz);
    });

    test('Kirpi geçerken ekran döner: köprüsünde kalır, sıradaki sözcük gelir; geçişte bölüm değişince eski iş kalmaz', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 780 });
        await ac(page, 3);
        let b = await hazir(page);
        for (const h of b.h) await page.locator(b.hece[h]).click();
        await expect(page.locator('.hb-konan')).toHaveCount(3);
        await page.waitForTimeout(700);
        await page.setViewportSize({ width: 844, height: 390 });
        const yerler = () => page.evaluate(() => {
            const k = document.querySelector('.hb-kirpi'), K = document.querySelector('.hb-kap'), W = K.clientWidth, x = +k.dataset.x;
            const y = [...document.querySelectorAll('.hb-konan')].map((e) => e.getBoundingClientRect()), hepsi = y.length === 3 && y.every((r) => r.top > 0 && r.bottom < innerHeight && r.left > 0 && r.right < W);
            return K.dataset.bicim === 'basik' && x > 0 && x < W && hepsi ? 'tamam' : JSON.stringify({ bicim: K.dataset.bicim, x, W, H: innerHeight, y: y.map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)) });
        });
        await expect.poll(yerler, { timeout: 3000 }).toBe('tamam');
        await expect.poll(async () => { const s = await bak(page); return s && s.ad !== b.ad; }, { timeout: 9000 }).toBe(true);
        b = await hazir(page);
        for (const h of b.h) await page.locator(b.hece[h]).click();
        await page.waitForTimeout(600);
        await bolumAc(page, 1);
        await page.waitForTimeout(2500);
        expect(await puan(page)).toMatchObject({ correct: 0, wrong: 0, seviye: 1 });
        await expect(page.locator('.hb-ada')).toHaveCount(1);
        await expect(page.locator('.hb-boncuk.dolu')).toHaveCount(0);
    });

    test('yataydan dikeye dönünce konmuş tahtaların yazısı da küçülür, tahtadan taşmaz', async ({ page }) => {
        await page.setViewportSize({ width: 844, height: 390 });
        await ac(page);
        // Dört heceli sözcük başa gelsin: iki yön arasında tahtanın eni en çok onda değişir
        await page.evaluate(() => { const f = HeceMotor.baslat; HeceMotor.baslat = (...a) => { const O = f(...a), en = (s) => (s.h.length === 4 ? 100 : 0) + Math.max(...s.h.map((x) => x.length)); O.liste.sort((x, y) => en(y) - en(x)); return O; }; });
        await bolumAc(page, 6);
        const b = await hazir(page);
        expect(b.h).toHaveLength(4);
        for (const h of b.h.slice(0, -1)) await page.locator(b.hece[h]).click();
        await expect(page.locator('.hb-konan')).toHaveCount(3);
        // Yazının eni / tahtanın eni: hangi boya dönülürse dönülsün aynı kalır
        const oranlar = () => page.evaluate(() => {
            const y = document.querySelector('.hb-yuva').getBoundingClientRect().width;
            return [innerWidth, ...[...document.querySelectorAll('.hb-konan')].map((e) => {
                const g = document.createRange(), t = e.getBoundingClientRect().width;
                g.selectNodeContents(e.querySelector('.hb-hece'));
                return Math.abs(t - y) < 2 ? g.getBoundingClientRect().width / t : 9;
            })];
        });
        const [, ...ilk] = await oranlar();
        expect(Math.max(...ilk)).toBeLessThan(0.9);
        for (const [w, h] of [[390, 664], [320, 568], [844, 390], [768, 1024]]) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(async () => { const [en, ...o] = await oranlar(); return en === w ? Math.max(...o.map((x, i) => Math.abs(x - ilk[i]))) : 9; }, { message: `${w}×${h}`, timeout: 4000 }).toBeLessThan(0.06);
        }
    });

    test('hareket azaltılmışken de oynanır: kayma yerine geçiş, el durur, resim zıplamadan yanıp söner', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await ac(page, 4);
        await canlandirma(page);
        await oyna(page, 4, (s) => page.locator(s).click(), 1);
        const { h } = await hazir(page);
        await page.locator('.hb-tabela').click();
        await expect.poll(() => kez(page, 'hbYanson'), { timeout: 6000 }).toBeGreaterThanOrEqual(h.length);
        await bolumAc(page, 1);
        await expect(page.locator('.hb-el')).toBeVisible({ timeout: 9000 });
        await oyna(page, 1, (s) => page.locator(s).click(), 2);
        expect(await puan(page)).toMatchObject({ correct: 2, wrong: 0 });
    });

    test('resim hiç inmezse sade biçimlerle oynanır, istek yağmaz', async ({ page, context }) => {
        let istek = 0;
        await context.route(/assets\/images\/oyun\/hece-birlestirme\//, (r) => { istek++; return r.abort(); });
        await ac(page);
        await expect(page.locator('.hb-tahtar.duz').first()).toBeVisible();
        await expect(page.locator('.hb-ad'), 'resim yoksa sözcük yazıyla görünür').toHaveText(/\S/);
        await oyna(page, 1, (s) => page.locator(s).click(), 2);
        expect((await puan(page)).correct).toBe(2);
        expect(istek).toBeLessThan(24);
    });
});

// Sunucuda Türkçe ses yok: düğme sahte sesle görünür
const SAHTE_SES = () => {
    const sahte = { getVoices: () => [{ lang: 'tr-TR', localService: true, name: 'deneme' }], speak() {}, cancel() {}, addEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => sahte });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};

// ---- sığma: [en, boy]; en küçük ekranda da dokunma yeri 56 px
const BOYLAR = [[1366, 768], [1280, 720], [1366, 625], [1920, 945], [2560, 1300], [768, 1024], [390, 780], [360, 640], [320, 568], [844, 390], [568, 320], [320, 454], [568, 274]];
test.describe('sığma', () => {
    for (const [w, h] of BOYLAR) {
        test(`${w}×${h}: altı bölüm ekrana sığar, tahtalar büyük ve ayrı`, async ({ page }) => {
            test.setTimeout(120000);
            await page.setViewportSize({ width: w, height: h });
            await page.addInitScript(SAHTE_SES);                                     // dinle düğmesi de ölçülsün
            await ac(page);
            await expect(page.locator('.hb-dinle')).toBeVisible();
            // En kalabalık tur başa gelsin: çok tahta, uzun sözcük
            await page.evaluate(() => { const f = HeceMotor.baslat; HeceMotor.baslat = (...a) => { const O = f(...a); O.liste.sort((x, y) => (y.tahtalar || y.h).length - (x.tahtalar || x.h).length || y.soz.length - x.soz.length); return O; }; });
            for (const genis of [false, true]) {
                if (genis) await page.addStyleTag({ content: '.hb-kap * { letter-spacing: .05em !important; }' });
                for (const no of [1, 2, 3, 4, 5, 6]) {
                    await bolumAc(page, no);
                    const K = await page.evaluate((n) => {
                        const kap = document.querySelector('.hb-kap'), k = kap.getBoundingClientRect(), S = [];
                        kap.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch (e) { a.cancel(); } });
                        kap.querySelector('.hb-tahta').scrollIntoView({ block: 'start', inline: 'start' });
                        if (kap.scrollLeft || kap.scrollTop) S.push('sahne içten kaydı');
                        const kutu = [...kap.querySelectorAll('.hb-tahta, .hb-tabela, .hb-dinle:not([hidden]), .hb-yuva, .hb-boncuk')].map((e) => [e.className.split(' ')[0], e.getBoundingClientRect()]);
                        const en = Math.min(...kutu.filter(([a]) => a === 'hb-tahta' || a === 'hb-tabela').map(([, r]) => Math.min(r.width, r.height)));
                        kutu.forEach(([ad, r]) => { if (r.left < k.left - 1 || r.right > k.right + 1 || r.top < k.top - 1 || r.bottom > k.bottom + 1) S.push(`${n}. bölüm ${ad} taşıyor ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); });
                        kutu.forEach(([a, r], i) => kutu.slice(i + 1).forEach(([b, q]) => { const x = Math.min(r.right, q.right) - Math.max(r.left, q.left), y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); if (x > 2 && y > 2) S.push(`${n}. bölüm ${a} / ${b} biniyor ${Math.round(x)}×${Math.round(y)}`); }));
                        kap.querySelectorAll('.hb-tahta .hb-hece').forEach((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(), t = e.closest('.hb-tahta').getBoundingClientRect(); if (q.width > t.width * 0.94) S.push(`${n}. bölüm "${e.textContent}" tahtadan taşıyor`); if (parseFloat(getComputedStyle(e).fontSize) < 20) S.push('küçük yazı ' + getComputedStyle(e).fontSize); });
                        const ad = kap.querySelector('.hb-ad');
                        if (ad.textContent) { const g = document.createRange(); g.selectNodeContents(ad); if (g.getBoundingClientRect().width > ad.clientWidth + 1 || parseFloat(getComputedStyle(ad).fontSize) < 14) S.push(`tabeladaki ad: ${ad.textContent}`); }
                        if (document.documentElement.scrollWidth > innerWidth) S.push('yatay kaydırma');
                        const x = +kap.querySelector('.hb-kirpi').dataset.x;
                        if (x < 20 || x > k.width - 20) S.push('Kirpi ekran dışında');
                        return { S, en, sw: kap.querySelector('.hb-yuva') ? kap.querySelector('.hb-yuva').offsetWidth : 99 };
                    }, no);
                    expect(K.S, `${w}×${h}`).toEqual([]);
                    expect(K.en, `${no}. bölüm en küçük dokunma yeri`).toBeGreaterThanOrEqual(w <= 320 || h <= 320 ? 56 : 62);
                    expect(K.sw, 'köprü yeri okunur').toBeGreaterThanOrEqual(38);
                }
            }
        });
    }
});
