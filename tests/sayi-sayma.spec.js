// Sayı Sayma (Sayı Treni): altı bölüm gerçek girişle, yıldız kaydı, yanlış, yükleme, klavye, iki parmak, resimsiz oyun, her ekranda sığma. Kurallar: sayi-sayma-motor.mjs
'use strict';
const { test: base, expect } = require('@playwright/test');
const { solo } = require('./helpers/slugs').getActiveSlugs();
const { seedGuest } = require('./helpers/guest-seed');

/* global GameEngine, Progress, SayiSaymaMotor */
const RESIM = /assets\/images\/oyun\/sayi-sayma\//;
const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, solo);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.routeWebSocket(/firebase/, () => {});
        await use(context);
    },
    hatalar: async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push(m.text()); });
        await use(h);
        expect.soft(h, 'JS hatası / console.error').toEqual([]);
    },
});

/** Oyunu açar. saat: zamanlayıcılar elde ilerletilir (altı bölüm saniyeler içinde oynanır). */
async function ac(page, { bolum = 1, saat = true } = {}) {
    if (saat) await page.clock.install();
    await page.goto('/?oyun=sayi-sayma');
    await expect(page.locator('.ss-kok')).toHaveCount(1, { timeout: 20000 });
    if (bolum > 1) await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b), bolum);
    await hazir(page, 1, saat);
}
/** Sıradaki soru sorulana kadar: s - 1 vagon trende, biletler açık. */
async function hazir(page, s, saat = true) {
    await expect.poll(async () => {
        if (saat) await page.clock.runFor(250);
        return page.evaluate((s) => {
            const k = document.querySelector('.ss-kok'), a = document.querySelector('.ss-alt');
            return !!k && !k.classList.contains('ss-bekle') && !k.classList.contains('ss-gosteri') && !k.classList.contains('sayiyor') && document.querySelectorAll('.ss-yuva.dolu').length === s - 1
                && !a.classList.contains('git') && !a.classList.contains('gizli') && !!document.querySelector('.ss-soru:not(.dolu), .ss-zil:not(:disabled)') && /\?$|yükle!$/.test(document.querySelector('.ss-duyuru').textContent) && !document.querySelector('.ss-bilet.dogru');
        }, s);
    }, { timeout: 20000, intervals: [40] }).toBe(true);
    if (saat) await page.clock.runFor(300);
}
const soru = (page) => page.evaluate(() => {
    const i = document.querySelector('.istek');
    return { ver: !!document.querySelector('.ss-zil'), yanit: i ? +i.textContent : document.querySelectorAll('.ss-yolcu').length, vagonda: document.querySelectorAll('.ss-yuk.vagonda').length, peron: document.querySelectorAll('.ss-yuk').length,
        acik: [...document.querySelectorAll('.ss-bilet:not(:disabled)')].map((b) => +b.dataset.sayi) };
});
const bilet = (page, n) => page.locator(`.ss-bilet[data-sayi="${n}"]`);
const yildizlar = (page) => page.evaluate(() => { const L = Progress.getGameProgress('sayi-sayma').levels; return Object.fromEntries(Object.keys(L).map((k) => [k, L[k].stars])); });
const durum = (page) => page.evaluate(() => GameEngine.getCurrentLevel() + ' ' + GameEngine.getState());
/** Yüklenen sayıyı n yapar (dokunarak), zili çalar. */
async function yukle(page, n, bas) {
    for (let v = (await soru(page)).vagonda; v !== n; v += v < n ? 1 : -1) await bas(v < n ? page.locator('.ss-alt .ss-yuk').first() : page.locator('.ss-vagon .ss-yuk').last());
    await bas(page.locator('.ss-zil'));
}
/** 6. bölümü ilk sorusu "a yolcu, b indi" olacak biçimde açar. */
const cikarmaAc = (page, a, b) => page.evaluate(([a, b]) => {
    const M = SayiSaymaMotor, kur = M.asilKur = M.asilKur || M.turKur;
    M.turKur = (n, r) => { for (;;) { const T = kur(n, r), S = T.sorular[0]; if (n !== 6 || (S.a === a && S.b === b)) return T; } };
    GameEngine.startGame(GameEngine.getCurrentGame(), 6);
}, [a, b]);
/** Bir bölümü sonuna dek oynar. sec(soru) → verilecek yanıt. */
async function bolumOyna(page, sec, bas) {
    for (let s = 1; s <= 5; s++) {
        await hazir(page, s);
        for (let deneme = 1; ; deneme++) {
            expect(deneme, 'aynı soruda sıkışıp kaldı').toBeLessThan(40);
            const q = await soru(page), y = sec(q);
            if (q.ver) await yukle(page, y, bas); else await bas(bilet(page, y));
            if (y === q.yanit) break;
            await page.clock.runFor(420 + 10 * 500 + 500);
            await expect(page.locator('.ss-kok.sayiyor')).toHaveCount(0);
        }
    }
}

test('bilen çocuk: altı bölüm fareyle baştan sona, hepsi 3 yıldız, bölümler kendi geçer', async ({ page, hatalar }) => {
    test.setTimeout(240000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });                    // hareketler açıkken de (ayar dosyası azaltılmış açar)
    await ac(page);
    for (let b = 1; b <= 6; b++) {
        expect(await durum(page)).toBe(b + ' PLAYING');
        await bolumOyna(page, (q) => q.yanit, (l) => l.click());
        // Yıldız son vagonda, tren geçmeden yazılır
        expect((await yildizlar(page))[b], 'yıldız gösteriden önce').toBe(3);
        await page.clock.runFor(2300);
        await expect(page.locator('.ss-kok.ss-gosteri .ss-uzun-tren .ss-vagon')).toHaveCount(b === 5 ? 10 : 5);
        await expect(page.locator('#level-complete')).toBeHidden();
        await page.clock.runFor(5500);
    }
    await expect(page.locator('#level-complete')).toBeVisible();
    expect(await yildizlar(page)).toEqual({ 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 });
    expect(await page.evaluate(() => Progress.getGameProgress('sayi-sayma').totalStars), 'yıldız iki kez sayılmaz').toBe(18);
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

    test('rastgele basan çocuk: altı bölüm biter, sıkışmaz, yıldızı az', async ({ page, hatalar }) => {
        test.setTimeout(240000);
        await ac(page);
        const tam = (n) => Math.floor(Math.random() * n);
        for (let b = 1; b <= 6; b++) {
            expect(await durum(page)).toBe(b + ' PLAYING');
            await bolumOyna(page, (q) => (q.ver ? 1 + tam(q.peron) : q.acik[tam(q.acik.length)]), (l) => l.tap());
            await page.clock.runFor(7800);
        }
        await expect(page.locator('#level-complete')).toBeVisible();
        const y = Object.values(await yildizlar(page));
        expect(y).toHaveLength(6);
        expect(y.reduce((a, b) => a + b, 0), 'rastgele basmak yıldız getirmez: ' + y).toBeLessThanOrEqual(10);
        expect(hatalar).toEqual([]);
    });

    test('dokunarak saymak: üstlerine 1, 2, 3 çıkar, aynı yolcu iki kez sayılmaz, basılı tutmak menü açmaz', async ({ page, hatalar }) => {
        await ac(page, { bolum: 2 });
        const n = await page.locator('.ss-yolcu').count(), rozet = page.locator('.ss-rozetler .ss-rozet');
        await page.locator('.ss-yolcu').nth(n - 1).tap(); await page.locator('.ss-yolcu').nth(n - 1).tap();
        await expect(rozet).toHaveText(['1']);
        for (let i = 0; i < n - 1; i++) await page.locator('.ss-yolcu').nth(i).tap();
        await expect(rozet).toHaveText(Array.from({ length: n }, (_, i) => String(i + 1)));
        await expect(page.locator('.ss-rozet.son')).toHaveCount(1);
        expect(await page.locator('.ss-kok').evaluate((k) => k.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'uzun basış menüsü kapalı').toBe(false);
        expect(hatalar).toEqual([]);
    });
});

test('yanlış bilet: vagon kendini sayar, bilet solar, aynı yanlış iki kez sayılmaz, ikincide doğrusu parlar', async ({ page, hatalar }) => {
    await ac(page, { bolum: 4 });
    await page.evaluate(() => { window.yanlisSay = 0; const f = GameEngine.onWrong; GameEngine.onWrong = function () { window.yanlisSay++; return f.apply(this, arguments); }; });
    const { yanit, acik } = await soru(page), [y1, y2] = acik.filter((x) => x !== yanit);
    await bilet(page, y1).click();
    await expect(page.locator('.ss-kok.sayiyor')).toHaveCount(1);
    await bilet(page, yanit).dispatchEvent('pointerdown', { button: 0 });          // sayarken basılan bilet geçmez
    await expect(page.locator('.ss-bilet.dogru')).toHaveCount(0);
    await page.clock.runFor(420 + yanit * 500 + 600);
    await expect(page.locator('.ss-rozetler .ss-rozet')).toHaveCount(yanit);
    await expect(bilet(page, y1)).toBeDisabled();
    await expect(page.locator('.ss-bilet.parla')).toHaveCount(0);
    await bilet(page, y1).click({ force: true });
    await bilet(page, y2).click();
    await page.clock.runFor(420 + yanit * 500 + 600);
    await expect(page.locator('.ss-bilet.parla')).toHaveAttribute('data-sayi', String(yanit));
    await bilet(page, yanit).click();
    await expect(bilet(page, yanit)).toHaveClass(/dogru/);
    await page.clock.runFor(600);
    await expect(page.locator('.ss-soru')).toHaveText(String(yanit));
    expect(hatalar).toEqual([]);
});

test('yük verme: sürükleyip bırakma, geri alma, boşa bırakma, eksik ve fazla yükte zil', async ({ page, hatalar }) => {
    await ac(page, { bolum: 3, saat: false });
    const n = (await soru(page)).yanit, vagonda = page.locator('.ss-vagon .ss-yuk'), v = await page.locator('.ss-vagon .ss-ic').boundingBox();
    const yer = async (l) => { const k = await l.boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
    const surukle = async (l, x, y) => { const [a, b] = await yer(l); await page.mouse.move(a, b); await page.mouse.down(); await page.mouse.move((a + x) / 2, (b + y) / 2, { steps: 4 }); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up(); };
    await page.locator('.ss-zil').click();                                         // boş vagonla zil: yanlış sayılmaz
    await expect(vagonda).toHaveCount(0);
    await surukle(page.locator('.ss-alt .ss-yuk').first(), v.x, v.y - 40);
    await expect(vagonda).toHaveCount(1);
    await surukle(page.locator('.ss-alt .ss-yuk').first(), 30, 120);               // boşluğa bırakılan yerine döner
    await expect(vagonda).toHaveCount(1);
    const [zx, zy] = await yer(page.locator('.ss-zil'));
    await surukle(vagonda.first(), zx - 160, zy);                                  // vagondan perona geri
    await expect(vagonda).toHaveCount(0);
    for (let i = 0; i < n + 1; i++) await page.locator('.ss-alt .ss-yuk').first().click();
    await page.locator('.ss-zil').click();
    await expect(page.locator('.ss-rozet.fazla')).toHaveText(String(n + 1), { timeout: 8000 });
    await expect(page.locator('.ss-kok.sayiyor')).toHaveCount(0);
    await vagonda.last().click();
    await expect(vagonda).toHaveCount(n);
    await page.locator('.ss-zil').click();
    await expect(page.locator('.ss-yuva.dolu')).toHaveText(String(n), { timeout: 8000 });
    expect(hatalar).toEqual([]);
});

test('yük verme: noktalar yük kadar dolar, zil yalnız istenen sayıda parlar, yeşil rozet yalnız doğruda', async ({ page, hatalar }) => {
    await ac(page, { bolum: 3 });
    const n = (await soru(page)).yanit, dolu = page.locator('.ss-noktalar i.dolu'), zil = page.locator('.ss-zil'), rozet = page.locator('.ss-rozetler .ss-rozet');
    const parliyor = (e) => expect(zil, 'zil parlıyor mu').toHaveClass(e ? /hazir/ : /^(?!.*hazir)/);
    await expect(dolu).toHaveCount(0); await parliyor(false);
    for (let i = 1; i <= n + 1; i++) {
        await page.locator('.ss-alt .ss-yuk').first().click();
        await expect(dolu).toHaveCount(Math.min(i, n)); await parliyor(i === n);
    }
    await expect(rozet.last(), 'fazla yük mor sayılır').toHaveClass(/fazla/);
    for (const kalan of [n, n - 1]) { await page.locator('.ss-vagon .ss-yuk').last().click(); await expect(dolu).toHaveCount(kalan); await parliyor(kalan === n); }
    await page.setViewportSize({ width: 390, height: 780 }); await page.clock.runFor(600);
    await expect(dolu, 'ekran dönünce noktalar kalır').toHaveCount(n - 1); await parliyor(false);
    await zil.click();                                                              // eksik yük: vagon sayılır, sonuncusu yeşil olmaz
    await page.clock.runFor(420 + (n - 2) * 500 + 100);
    await expect(rozet).toHaveCount(n - 1); await expect(page.locator('.ss-rozet.son')).toHaveCount(0);
    await page.clock.runFor(1200);
    await expect(dolu).toHaveCount(n - 1);
    await page.locator('.ss-alt .ss-yuk').first().click(); await parliyor(true);
    await zil.click();
    await expect(page.locator('.ss-rozet.son')).toHaveText(String(n)); await parliyor(false);
    expect(hatalar).toEqual([]);
});

test('çıkarma: inen yolcuların hepsi her boyda peronda görünür, iniş sürerken ekran dönse de', async ({ page, hatalar }) => {
    test.setTimeout(150000);
    await ac(page);
    const olc = () => page.evaluate(() => {
        const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()), [kok] = r('.ss-kok'), engel = [...r('.ss-bilet'), ...r('.ss-kart')], koltuk = r('.ss-yolcu');
        const deger = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
        const iyi = r('.ss-inen .ss-mutlu').filter((q) => q.height >= 42 && q.left > kok.left - 1 && q.right < kok.right + 1 && q.bottom < kok.bottom + 1 && !engel.some((e) => deger(q, e)) && !koltuk.some((k) => deger(q, { left: k.left, right: k.right, top: k.top, bottom: k.top + k.width * 0.9 })));
        return { gorunen: iyi.length, kalan: koltuk.length, dar: Math.min(...koltuk.map((q) => q.width)) };
    });
    for (const [en, boy] of [[1366, 768], [1024, 768], [800, 700], [768, 1024], [390, 780], [390, 664], [360, 640], [320, 568], [320, 454], [844, 390], [664, 390], [568, 274]]) {
        await page.setViewportSize({ width: en, height: boy });
        for (const [a, b] of [[10, 4], [6, 1], [5, 4]]) {
            await cikarmaAc(page, a, b);
            await hazir(page, 1);
            await expect.poll(async () => { const o = await olc(); return [o.gorunen, o.kalan, o.dar >= (boy > 460 ? 55.5 : 50)]; }, { message: `${en}x${boy}: ${a} - ${b}`, timeout: 4000 }).toEqual([b, a - b, true]);
        }
    }
    await cikarmaAc(page, 9, 4);
    await expect.poll(async () => { await page.clock.runFor(60); return page.locator('.ss-inen').count(); }, { intervals: [20] }).toBe(2);
    await page.setViewportSize({ width: 390, height: 780 }); await page.clock.runFor(60);
    await expect(page.locator('.ss-inen')).not.toHaveCount(0);
    await hazir(page, 1);
    await expect.poll(async () => { const o = await olc(); return [o.gorunen, o.kalan]; }).toEqual([4, 5]);
    expect(hatalar).toEqual([]);
});

test('gösteren el hayvanın üstünde durur, vagon duvarında değil', async ({ page, hatalar }) => {
    await ac(page);
    for (const b of [1, 4, 5]) {
        await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b), b);
        await hazir(page, 1);
        await expect.poll(async () => { await page.clock.runFor(200); return page.evaluate(() => !document.querySelector('.ss-el').hidden); }, { intervals: [20], timeout: 20000 }).toBe(true);
        const yeri = await page.evaluate(() => { const u = document.querySelector('.ss-el').getBoundingClientRect(), q = document.querySelector('.ss-yolcu').getBoundingClientRect(); return [(u.left - q.left) / q.width, (u.top - q.top) / q.width]; });
        expect(yeri[0]).toBeCloseTo(0.5, 1);
        expect(yeri[1], `${b}. bölüm: yüz ile vagon duvarı (0,96) arası`).toBeGreaterThan(0.5); expect(yeri[1]).toBeLessThan(0.9);
    }
    expect(hatalar).toEqual([]);
});

test('klavye: rakamla bilet, oklarla yük ve zil, odak halkası', async ({ page, hatalar }) => {
    await ac(page);
    await page.keyboard.press(String((await soru(page)).yanit));
    await hazir(page, 2);
    await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 3));
    await hazir(page, 1);
    const n = (await soru(page)).yanit;
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.ss-kok')).toHaveAttribute('data-giris', 'tus');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'odak görünür').toBe('solid');
    for (let i = 0; i < n; i++) { await page.locator('.ss-alt .ss-yuk').first().focus(); await page.keyboard.press('Enter'); }
    await expect(page.locator('.ss-vagon .ss-yuk')).toHaveCount(n);
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.classList.contains('ss-zil'))); i++) { await page.locator('.ss-alt .ss-yuk').last().focus(); await page.keyboard.press('ArrowRight'); }
    await expect(page.locator('.ss-zil')).toBeFocused();
    await page.keyboard.press('Space');
    await hazir(page, 2);
    expect(hatalar).toEqual([]);
});

test('son vagondan sonra çıkan çocuğun yıldızı kalır, oyun geri açılmaz', async ({ page, hatalar }) => {
    await ac(page);
    await bolumOyna(page, (q) => q.yanit, (l) => l.click());
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    await page.clock.runFor(8000);
    await expect(page.locator('#game-container')).toBeHidden();
    expect(await yildizlar(page)).toEqual({ 1: 3 });
    expect(hatalar).toEqual([]);
});

test('resimler inmezse düz şekillerle oynanır, istek yağmuru olmaz', async ({ page, context, hatalar }) => {
    let istek = 0;
    await context.route(RESIM, (r) => { istek++; return r.abort(); });
    await ac(page);
    await expect(page.locator('.ss-loko > .ss-duz')).toBeVisible();
    await expect(page.locator('.ss-duz-yolcu').first()).toBeVisible();
    const renk = await bilet(page, (await soru(page)).yanit).evaluate((b) => getComputedStyle(b, '::before').backgroundColor);
    expect(renk, 'bilet düz kart olarak görünür').toBe('rgb(255, 250, 240)');
    await bolumOyna(page, (q) => q.yanit, (l) => l.click());
    expect(await yildizlar(page)).toEqual({ 1: 3 });
    await page.clock.runFor(30000);
    expect(istek, 'başarısız resim her karede yeniden istenmez').toBeLessThan(40);
    expect(hatalar).toEqual([]);
});

test('yalnız ikinci tren sayfası gecikirse iki katlı vagon düz şekille görünür, sayfa inince resme döner', async ({ page, context, hatalar }) => {
    let birak; const kapi = new Promise((r) => { birak = r; });
    await context.route(/sayi-sayma\/tren2\b/, async (r) => { await kapi; await r.continue(); });
    await ac(page, { bolum: 4 });
    await expect(page.locator('.ss-vagon > .ss-duz-ic')).toBeVisible();
    await expect(page.locator('.ss-loko > .ss-duz')).toBeHidden();
    birak();
    await expect(page.locator('.ss-vagon.resimli > .ss-duz-ic')).toBeHidden();
    expect(hatalar).toEqual([]);
});

test('ekran dönünce soru, sayılanlar ve yük yerinde kalır; hareket azaltılmışken de oynanır', async ({ page, hatalar }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ac(page, { bolum: 3 });
    for (let i = 0; i < 2; i++) await page.locator('.ss-alt .ss-yuk').first().click();
    await page.setViewportSize({ width: 390, height: 780 });
    await page.clock.runFor(600);
    await expect(page.locator('.ss-kok')).toHaveAttribute('data-duzen', 'dik');
    await expect(page.locator('.ss-vagon .ss-yuk')).toHaveCount(2);
    await yukle(page, (await soru(page)).yanit, (l) => l.click());
    await hazir(page, 2);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.clock.runFor(600);
    await expect(page.locator('.ss-kok')).toHaveAttribute('data-duzen', 'basik');
    await expect(page.locator('.ss-yuva.dolu')).toHaveCount(1);
    expect(hatalar).toEqual([]);
});

test('tren geçerken ekran dönerse tren rayda kalır, yol ekrana sığar, yıldız durur', async ({ page, hatalar }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 390, height: 664 });
    await ac(page);
    await bolumOyna(page, (q) => q.yanit, (l) => l.click());
    await page.clock.runFor(2300);
    await expect(page.locator('.ss-uzun-tren')).toHaveCount(1);
    for (const [width, height, duzen] of [[664, 390, 'basik'], [390, 664, 'dik']]) {
        await page.setViewportSize({ width, height }); await page.clock.runFor(100);
        await expect(page.locator('.ss-kok')).toHaveAttribute('data-duzen', duzen);
        const o = await page.evaluate(() => { const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()), [k] = r('.ss-kok'), [y] = r('.ss-yol'); return { tasan: r('.ss-uzun-tren .ss-teker .ss-p').filter((t) => t.bottom > k.bottom).length, yol: y.left >= k.left && y.right <= k.right, dolu: r('.ss-yuva.dolu').length }; });
        expect(o, `${width}x${height}`).toEqual({ tasan: 0, yol: true, dolu: 5 });
    }
    await page.clock.runFor(6000);
    expect(await durum(page)).toBe('2 PLAYING');
    expect(await yildizlar(page)).toEqual({ 1: 3 });
    expect(hatalar).toEqual([]);
});

test('iki parmak: ikisi de yük taşır; duran parmağın kalkması dokunuş sayılmaz', async ({ browser, browserName, baseURL }) => {
    test.skip(browserName !== 'chromium', 'gerçek çoklu dokunuş yalnız Chromium (CDP) ile verilir');
    const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    await seedGuest(c, solo); await c.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort()); await c.routeWebSocket(/firebase/, () => {});
    const page = await c.newPage(), cdp = await c.newCDPSession(page);
    await ac(page, { bolum: 3, saat: false });
    const orta = async (l) => { const k = await l.boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2 }; };
    const v = await orta(page.locator('.ss-vagon .ss-ic')), a = await orta(page.locator('.ss-alt .ss-yuk').nth(0)), b = await orta(page.locator('.ss-alt .ss-yuk').nth(2));
    const gonder = (type, ...n) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: n.map((q, id) => ({ x: q.x, y: q.y, id })) });
    await gonder('touchStart', a); await gonder('touchStart', a, b);
    for (let i = 1; i <= 6; i++) await gonder('touchMove', { x: a.x + (v.x - 60 - a.x) * i / 6, y: a.y + (v.y - 20 - a.y) * i / 6 }, { x: b.x + (v.x + 60 - b.x) * i / 6, y: b.y + (v.y - 20 - b.y) * i / 6 });
    await expect(page.locator('.ss-suruklenen')).toHaveCount(2);
    await gonder('touchEnd');
    await expect(page.locator('.ss-vagon .ss-yuk')).toHaveCount(2);
    // yükün üstünde uzun süre duran parmak kalkınca yük yerinde kalır
    await gonder('touchStart', await orta(page.locator('.ss-alt .ss-yuk').first()));
    await page.waitForTimeout(1700);
    await gonder('touchEnd');
    await expect(page.locator('.ss-yuk.tutulu, .ss-suruklenen')).toHaveCount(0);
    await expect(page.locator('.ss-vagon .ss-yuk')).toHaveCount(2);
    await c.close();
});

for (const [en, boy] of [[1366, 768], [1920, 945], [768, 1024], [390, 780], [320, 568], [844, 390]]) {
    test(`${en}x${boy}: altı bölümde hedefler ekranda ve iri, hiçbir şey üst üste binmez`, async ({ page, hatalar }) => {
        await page.setViewportSize({ width: en, height: boy });
        await ac(page);
        for (let b = 1; b <= 6; b++) {
            await page.evaluate((b) => GameEngine.startGame(GameEngine.getCurrentGame(), b), b);
            await hazir(page, 1);
            await expect.poll(() => page.evaluate(() => {
                const kok = document.querySelector('.ss-kok').getBoundingClientRect(), r = (e) => e.getBoundingClientRect(), kusur = [];
                const hedef = [...document.querySelectorAll('.ss-bilet, .ss-alt .ss-yuk, .ss-zil')].map(r);
                hedef.forEach((q, i) => {
                    if (Math.min(q.width, q.height) < 55.5) kusur.push(`küçük hedef ${q.width}x${q.height}`);
                    if (q.left < kok.left - 1 || q.right > kok.right + 1 || q.bottom > kok.bottom + 1) kusur.push(`ekran dışı hedef ${i}`);
                    hedef.forEach((p, j) => { if (j > i && Math.min(q.right, p.right) - Math.max(q.left, p.left) > 2 && Math.min(q.bottom, p.bottom) - Math.max(q.top, p.top) > 2) kusur.push(`binen hedef ${i}-${j}`); });
                });
                const kart = r(document.querySelector('.ss-kart')), ic = [...document.querySelectorAll('.ss-gor > *, .ss-soz p')].map(r), dugme = document.querySelector('.ss-oku'), sag = dugme.hidden ? kart.right : r(dugme).left;      // ses motoru yoksa düğme gizlidir
                if (ic.some((q) => q.left < kart.left - 1 || q.right > sag + 1 || q.bottom > kart.bottom + 1 || q.top < kart.top - 1)) kusur.push('karttan taşan yazı');
                if (parseFloat(getComputedStyle(document.querySelector('.ss-soz p')).fontSize) < 14 || parseFloat(getComputedStyle(document.querySelector('.ss-gor')).fontSize) < kart.height * 0.22) kusur.push('kartta küçük yazı');
                [...document.querySelectorAll('.ss-yolcu')].map(r).forEach((q, i) => { if (q.left < kok.left - 1 || q.right > kok.right + 1 || q.top < kok.top - 1) kusur.push(`ekran dışı yolcu ${i}`); });
                if (document.documentElement.scrollWidth > innerWidth) kusur.push('yatay kaydırma');
                return kusur;
            }), { message: `${b}. bölüm`, timeout: 4000 }).toEqual([]);
        }
        expect(hatalar).toEqual([]);
    });
}
