/* ============================================
   Ana sayfadaki sincap Zıp (js/zip.js + js/zip-bul.js): çocuk anlatır → uyan oyunlar listelenir.
   Cümle anlama kuralları tarayıcısız denenir (tests/zip-bul.mjs); burada sayfadaki davranış: yazma, dokunma, yaş sorusu,
   bulunamayan / sitede olmayan tür, geri dönüş, öğretmen araması, yaş sayfası + tam ekran, küçük ekranlar, hareket.
   Kurulum tests/hub-ia.spec.js ile aynı: misafir tohumu, sahte Firebase, CDN engelli.   Çalıştırma: npm run test:zip
   ============================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { getActiveSlugs } = require('./helpers/slugs');
const { seedGuest } = require('./helpers/guest-seed');

const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'games.json'), 'utf8'));
const { solo, online } = getActiveSlugs();
const KILITLI = 'tetris';
const anahtarlar = [...solo, ...online.map((id) => 'mp:' + id)].filter((k) => k !== KILITLI);
const oyun = (slug) => DATA.games.find((g) => g.slug === slug);

const FIREBASE = `(() => {
    const ref = (p) => ({ on(ev, cb) { if (p === 'adminConfig') setTimeout(() => cb({ val: () => ({}) }), 0); }, off() {}, once() { return Promise.resolve({ val: () => null }); },
        set() { return Promise.resolve(); }, update() { return Promise.resolve(); }, orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; } });
    const auth = () => ({ onAuthStateChanged(cb) { setTimeout(() => cb(null), 0); }, signOut() { return Promise.resolve(); } });
    auth.GoogleAuthProvider = function () {};
    window.firebase = { initializeApp() {}, database() { return { ref }; }, auth };
})();`;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, anahtarlar);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.addInitScript(FIREBASE);
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const L = [];
        page.on('pageerror', (e) => L.push(e.stack || String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|ERR_FAILED/.test(m.text())) L.push(m.text()); });
        await use(L);
        expect(L, 'sayfa hatası').toEqual([]);
    }, { auto: true }],
});

async function ac(page, yol = '/') {
    await page.goto(yol);
    await expect(page.locator('#hub-grid .game-card').first()).toBeVisible();
    await expect(page.locator('#zip')).toBeVisible();
}
const canli = (page) => expect(page.locator('#zip-sahne')).toHaveClass(/canli/, { timeout: 15000 });
const poz = (page, ad) => expect(page.locator('#zip-sahne')).toHaveAttribute('data-poz', ad);
const soz = (page) => page.locator('#zip-soz');
const cip = (page, ad) => page.locator('#zip-secenek .zip-cip').filter({ hasText: ad });
const bulunan = (page) => page.locator('#hub-grid .raf--zip .game-card').evaluateAll((L) => L.map((k) => k.dataset.game));
async function sor(page, cumle) {
    await page.locator('#zip-yazi').fill(cumle);
    await page.locator('.zip-bul').click();
}

test('yazar: Zıp sevinir, anladığını söyler, uyan oyunları kart olarak dizer; "Bütün oyunlar" rafları geri getirir', async ({ page }) => {
    const istekler = [];
    page.on('request', (r) => istekler.push(r.url() + ' ' + (r.postData() || '')));
    await ac(page);
    await canli(page);
    await expect(soz(page)).toHaveText('Merhaba, ben Zıp! Ne oynamak istersin?');
    await expect(page.locator('#hub-continue'), 'oyun oynamamış çocuğu Zıp karşılar; boş "Devam et" kutusu yok').toBeHidden();

    await page.locator('#zip-yazi').focus();
    await poz(page, 'dinle');
    await page.keyboard.type('zıplamalı ve hayvanlı');
    await page.keyboard.press('Enter');
    await expect(soz(page)).toHaveText(/^Zıplamalı ve hayvanlı \d+ oyun buldum!$/);
    await poz(page, 'buldu');
    const L = await bulunan(page);
    expect(L[0]).toBe('zipla-topla');
    expect(L.length).toBeGreaterThan(1);
    expect(L).not.toContain('satranc');
    await expect(page.locator('#raf-zip-baslik')).toHaveText("Zıp'ın buldukları");
    await expect(page.locator('#hub-nav'), 'süzgeç satırları sonuçların önünde durmaz').toBeHidden();

    // Yazılan hiçbir yere gönderilmez, saklanmaz
    expect(istekler.filter((u) => /hayvanl|z%C4%B1plamal|zıplamal/i.test(u))).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + location.href)).not.toMatch(/hayvanl/i);

    await page.locator('.zip-geri').click();
    await expect(page.locator('#hub-grid .raf--zip')).toHaveCount(0);
    await expect(page.locator('#hub-nav')).toBeVisible();
    await expect(page.locator('#hub-grid .raf[data-shelf]')).toHaveCount(DATA.shelves.length);
    await expect(page.locator('#zip-yazi')).toHaveValue('');
    await expect(soz(page)).toHaveText('Merhaba, ben Zıp! Ne oynamak istersin?');
});

test('dokunur: her hazır seçenek oyun bulur; "Sen seç!" dört oyun seçer ve yeniden dokununca değiştirir', async ({ page }) => {
    await ac(page);
    const adlar = await page.locator('#zip-secenek .zip-cip').allInnerTexts();
    expect(adlar.length).toBeGreaterThanOrEqual(10);
    for (const ad of adlar.filter((a) => a !== 'Sen seç!')) {
        await cip(page, ad).click();
        await expect(page.locator('#hub-grid .raf--zip .game-card').first(), ad).toBeVisible();
        await expect(soz(page), ad).toHaveText(/buldum!$/);
        await page.locator('.zip-geri').click();
    }
    await cip(page, 'Futbol').click();
    expect((await bulunan(page)).slice(0, 2).sort()).toEqual(['penalti', 'penalti-mp']);
    await page.locator('.zip-geri').click();

    await cip(page, 'Sen seç!').click();
    await expect(soz(page)).toHaveText('Senin için bunları seçtim!');
    const gorulen = new Set();
    for (let i = 0; i < 6; i += 1) {
        const L = await bulunan(page);
        expect(L).toHaveLength(4);
        expect(new Set(L).size, 'aynı oyun iki kez yok').toBe(4);
        gorulen.add(L.join());
        await cip(page, 'Sen seç!').click();
    }
    expect(gorulen.size).toBeGreaterThan(1);
});

test('çok oyun varsa yaşı sorar; seçilen yaşa göre daralır; cümlede yaş varsa ya da yaş rafı seçiliyse sormaz', async ({ page }) => {
    await ac(page);
    await sor(page, 'matematik');
    await expect(page.locator('#zip-alt')).toContainText('Kaç yaşındasın?');
    const hepsi = (await bulunan(page)).length;
    await cip(page, 'Anaokulu').click();
    const raf = DATA.shelves[0];
    const L = await bulunan(page);
    expect(L.length).toBeGreaterThan(0);
    expect(L.length).toBeLessThan(hepsi);
    for (const s of L) expect(oyun(s).age[0] <= raf.ages[1] && oyun(s).age[1] >= raf.ages[0], s).toBe(true);
    await expect(page.locator('#zip-alt')).not.toContainText('Kaç yaşındasın?');
    await expect(cip(page, 'Zıplamalı'), 'hazır seçenekler geri gelir').toBeVisible();

    await sor(page, '9 yaşındayım matematik');
    await expect(page.locator('#zip-alt')).not.toContainText('Kaç yaşındasın?');
    for (const s of await bulunan(page)) expect(oyun(s).age[0] <= 9 && oyun(s).age[1] >= 9, s).toBe(true);

    await page.locator('.zip-geri').click();
    await page.locator(`#hub-shelf-nav [data-value="${raf.id}"]`).click();
    await sor(page, 'matematik');
    await expect(page.locator('#zip-alt')).not.toContainText('Kaç yaşındasın?');
    for (const s of await bulunan(page)) expect(oyun(s).age[0] <= raf.ages[1], s).toBe(true);
});

test('hatalı yazılan cümle: Zıp düzeltip anlar, doğrusunu kendi cümlesinde söyler; yazı çok bozuksa emin olmak için sorar', async ({ page }) => {
    await ac(page);
    await sor(page, 'zplamalı hyvanlı oyn istiyrum');
    await expect(soz(page)).toContainText('Zıplamalı ve hayvanlı');
    expect((await bulunan(page))[0]).toBe('zipla-topla');
    await expect(page.locator('#zip-yazi')).toHaveValue('zplamalı hyvanlı oyn istiyrum');        // çocuğun yazısı değiştirilmez

    await sor(page, 'futbl oynamk istiyrm');
    await expect(soz(page)).toContainText('Futbollu');
    expect(await bulunan(page)).toContain('penalti');

    await sor(page, 'layberent');
    await expect(soz(page)).toContainText('Labirentli');
    await expect(page.locator('#zip-alt')).toContainText('Doğru anladım mı?');

    await sor(page, 'dinazor');
    await expect(soz(page)).toHaveText('Dinozorlu oyunum yok ama bunları sevebilirsin!');

    await sor(page, 'meraba');
    await expect(soz(page)).toContainText('Ben sincap Zıp');
    await expect(page.locator('#hub-grid .raf--zip')).toHaveCount(0);
});

test('adını bilmeyen çocuk oyunu görünüşüyle anlatır: Zıp o oyunu ilk sıraya koyar', async ({ page }) => {
    await ac(page);
    await canli(page);
    await sor(page, 'yuvarlak delik olan oyunu istiyorum');
    await expect(soz(page)).toContainText('Bunu mu anlattın?');
    expect((await bulunan(page))[0]).toBe('obur-delik');
    for (const [cumle, oyun] of [['evleri yiyen oyun', 'obur-delik'], ['tavşanın dağa çıktığı oyun', 'donanim-dagi'], ['adamla gezip ev yapmak', 'lego-world'], ['kart açıp eşini bulma', 'hafiza-kartlari']]) {
        await sor(page, cumle);
        expect((await bulunan(page))[0], cumle).toBe(oyun);
    }
});

test('sitede olmayan tür: açıkça söyler, yakınını gösterir; anlamadığında raflar kalır; boş soruda yeniden sorar', async ({ page }) => {
    await ac(page);
    await canli(page);
    await sor(page, 'araba oyunu');
    await expect(soz(page)).toHaveText('Arabalı oyunum yok ama bunları sevebilirsin!');
    expect((await bulunan(page))[0]).toBe('cevap-kosusu');

    await sor(page, 'qwrtyp');
    await expect(soz(page)).toHaveText('Hımm, bunu bulamadım.');
    await poz(page, 'bilemedi');
    await expect(page.locator('#hub-grid .raf--zip')).toHaveCount(0);
    await expect(page.locator('#hub-grid .raf[data-shelf]').first()).toBeVisible();
    await expect(cip(page, 'Sen seç!')).toBeVisible();

    await sor(page, '   ');
    await expect(soz(page)).toHaveText('Nasıl bir oyun istersin?');
    await expect(page.locator('#zip-yazi')).toBeFocused();

    // Kötü niyetli / tuhaf girdi: metin olarak bile yankılanmaz; uzun yazı sınırlı
    await sor(page, '<img src=x onerror=window.__xss=1>');
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(await page.locator('#zip').innerText()).not.toContain('<img');
    await page.locator('#zip-yazi').fill('');
    await page.locator('#zip-yazi').pressSequentially('çok uzun bir cümle '.repeat(8), { delay: 0 });
    expect((await page.locator('#zip-yazi').inputValue()).length).toBe(80);
    await page.locator('.zip-bul').click();
    expect(await page.evaluate(() => document.getElementById('hub').scrollWidth - document.getElementById('hub').clientWidth)).toBeLessThanOrEqual(0);
});

test('kilitli oyun sonda durur ve nasıl açılacağı söylenir; oyundan dönünce sonuçlar durur, Zıp oyun sırasında hareket etmez', async ({ page }) => {
    await ac(page);
    await canli(page);
    await sor(page, 'yapı kurmalı 9 yaş');
    const L = await bulunan(page);
    expect(L[L.length - 1]).toBe(KILITLI);
    await expect(page.locator('#zip-alt')).toContainText('yıldız toplayınca açılır');

    await sor(page, '9 yaş satranç');
    const once = await bulunan(page);
    await page.locator('#hub-grid .raf--zip .game-card[data-game="satranc"]').first().click();
    await expect(page.locator('#game-container')).toBeVisible();
    await expect(page.locator('#zip')).toBeHidden();
    await page.waitForTimeout(400);
    const cizim = await page.evaluate(() => { let n = 0; const p = CanvasRenderingContext2D.prototype, a = p.clearRect; p.clearRect = function (...x) { if (this.canvas.id === 'zip-tuval') n += 1; return a.apply(this, x); }; return new Promise((r) => setTimeout(() => { p.clearRect = a; r(n); }, 700)); });
    expect(cizim, 'oyun açıkken Zıp çizilmez').toBe(0);
    await page.locator('#game-home').click();
    await expect(page.locator('#hub-grid .raf--zip')).toBeVisible();
    expect(await bulunan(page)).toEqual(once);
    await page.locator('.zip-geri').click();
    await expect(page.locator('#hub-continue .game-card[data-game="satranc"]'), 'oynanan oyun artık Devam et satırında').toBeVisible();
});

test('öğretmen araması ile Zıp birbirini kapatır', async ({ page }) => {
    await ac(page);
    await page.locator('#btn-teacher').click();
    await sor(page, 'futbol 9 yaş');
    await expect(page.locator('#hub-grid .raf--zip')).toBeVisible();
    await page.locator('#hub-search-input').fill('satranç');
    await expect(page.locator('#hub-grid .raf--arama')).toBeVisible();
    await expect(page.locator('#hub-grid .raf--zip')).toHaveCount(0);
    await expect(page.locator('#zip-yazi')).toHaveValue('');
    await cip(page, 'Futbol').click();
    await expect(page.locator('#hub-grid .raf--zip')).toBeVisible();
    await expect(page.locator('#hub-search-input')).toHaveValue('');
});

for (const raf of DATA.shelves) {
    test(`yaş sayfası /${raf.yol}/: yalnız o yaşın oyunları, yaş sorulmaz, karşılığı olmayan seçenek yok; tam ekranda yazılabilir`, async ({ page }) => {
        await ac(page, `/${raf.yol}/`);
        const adlar = await page.locator('#zip-secenek .zip-cip').allInnerTexts();
        for (const ad of adlar) {
            await cip(page, ad).click();
            const L = await bulunan(page);
            expect(L.length, ad).toBeGreaterThan(0);
            for (const s of L) expect(oyun(s).age[0] <= raf.ages[1] && oyun(s).age[1] >= raf.ages[0], ad + ' → ' + s).toBe(true);
            await expect(page.locator('#zip-alt'), ad).not.toContainText('Kaç yaşındasın?');
        }
        await page.locator('#zip-yazi').click();
        await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        await page.locator('#zip-yazi').fill('');
        await page.keyboard.type('hayvan 12');
        await page.keyboard.press('Backspace');
        await expect(page.locator('#zip-yazi')).toHaveValue('hayvan 1');
        await page.keyboard.press('Enter');
        expect((await bulunan(page)).length).toBeGreaterThan(0);
    });
}

for (const [w, h, dokun] of [[320, 568, true], [360, 740, true], [390, 844, true], [768, 1024, true], [844, 390, true], [1024, 768, false], [1366, 768, false], [1920, 1080, false]]) {
    test(`yerleşim ${w}×${h}: taşma yok, Zıp yazının üstüne binmez, düğmeler parmağa yeter`, async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: dokun, isMobile: dokun && browser.browserType().name() === 'chromium' });
        await seedGuest(c, anahtarlar);
        await c.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await c.addInitScript(FIREBASE);
        const page = await c.newPage();
        await ac(page);
        await canli(page);
        const olc = () => page.evaluate(() => {
            const k = (s) => document.querySelector(s).getBoundingClientRect(), hub = document.getElementById('hub');
            const yazi = (s) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); return r.getBoundingClientRect(); };
            const z = k('#zip-sahne'), s = yazi('#zip-soz'), a = yazi('#zip-alt'), f = k('#zip-form');
            return {
                tasma: hub.scrollWidth - hub.clientWidth, balonSag: innerWidth - k('.zip-balon').right,
                sozBosluk: Math.min(s.left, a.left) - (z.left + z.width * 0.86),            // karenin sağ %14'ü boş pay
                formUst: f.top - (z.top + z.height * 0.985), formYan: f.left - z.right,
                bul: document.querySelector('.zip-bul').offsetHeight,          /* basılma küçülmesi sayılmaz */ cip: Math.min(...[...document.querySelectorAll('.zip-cip')].map((e) => e.offsetHeight)),
                yaziBoy: parseFloat(getComputedStyle(document.getElementById('zip-yazi')).fontSize), kart: document.querySelector('#hub-grid .game-card').getBoundingClientRect().top,
            };
        });
        for (const cumle of [null, 'matematik', 'iki kişilik zıplamalı hayvanlı', 'bilgisayarla ilgili alışverişli eşleştirmeli', 'qwrtyp']) {
            if (cumle) await sor(page, cumle);
            const o = await olc();
            expect(o.tasma, cumle).toBeLessThanOrEqual(0);
            expect(o.balonSag, cumle).toBeGreaterThanOrEqual(0);
            expect(o.sozBosluk, cumle + ': söz Zıp ile çakışmaz').toBeGreaterThanOrEqual(0);
            expect(Math.max(o.formUst, o.formYan), cumle + ': yazı kutusu Zıp ile çakışmaz').toBeGreaterThanOrEqual(-2);
            expect(o.bul).toBeGreaterThanOrEqual(44);
            expect(o.cip).toBeGreaterThanOrEqual(44);
            expect(o.yaziBoy, 'iOS odakta büyütmesin').toBeGreaterThanOrEqual(16);
        }
        await sor(page, 'futbol');
        if (h > 500) expect((await olc()).kart, 'sonuçların üstü ilk ekranda').toBeLessThan(h - 60);
        await c.close();
    });
}

test('azaltılmış hareket: Zıp duruşunu değiştirir ama oynamaz', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ac(page);
    await canli(page);
    const resim = () => page.evaluate(() => document.getElementById('zip-tuval').toDataURL());
    const a = await resim();
    await page.waitForTimeout(700);
    expect(await resim()).toBe(a);
    await expect.poll(async () => { await sor(page, 'futbol'); return (await resim()) !== a; }, { timeout: 10000 }).toBe(true);
    const b = await resim();
    await page.waitForTimeout(700);
    expect(await resim()).toBe(b);
});

test('Zıp her harekette görünür (boş kare yok); resimler inmezse duran resim kalır ve bulucu yine çalışır', async ({ page, context }) => {
    await ac(page);
    await canli(page);
    await page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /zip_tepki/.test(r.name)));
    const dolu = () => page.evaluate(async () => {
        const t = document.getElementById('zip-tuval'), c = t.getContext('2d'), L = [];
        for (let i = 0; i < 30; i += 1) {
            const d = c.getImageData(0, 0, t.width, t.height).data; let n = 0;
            for (let k = 3; k < d.length; k += 40) if (d[k] > 40) n += 1;
            L.push(n / (d.length / 40)); await new Promise((r) => setTimeout(r, 70));
        }
        return Math.min(...L);
    });
    for (const cumle of [null, 'futbol', 'qwrtyp', 'araba']) {
        if (cumle) await sor(page, cumle);
        expect(await dolu(), String(cumle)).toBeGreaterThan(0.12);
    }

    await context.route(/ana-sayfa\/zip/, (r) => r.abort());
    const p2 = await context.newPage();
    await ac(p2);
    await p2.waitForTimeout(1500);
    await expect(p2.locator('.zip-resim')).toBeVisible();
    await sor(p2, 'futbol');
    expect((await bulunan(p2)).length).toBeGreaterThan(0);
});

test('klavye: yazı kutusu → Bul → seçenekler → sonuç kartı sırayla gezilir, kart Enter ile açılır', async ({ page }) => {
    await ac(page);
    await page.locator('#zip-yazi').focus();
    await page.keyboard.type('satranç 9 yaş');
    await page.keyboard.press('Tab');
    await expect(page.locator('.zip-bul')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#hub-grid .raf--zip')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('#zip-secenek .zip-cip').first()).toBeFocused();
    const n = await page.locator('#zip-secenek .zip-cip').count();
    for (let i = 0; i < n; i += 1) await page.keyboard.press('Tab');
    await expect(page.locator('.zip-geri')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#hub-grid .raf--zip .game-card').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#game-container')).toBeVisible();
});

test('oyun bağlantısıyla açılınca Zıp\'ın kareleri inmez (oyunun resimlerinden önce 436 KB); ana sayfaya dönünce iner ve canlanır', async ({ page }) => {
    const kareler = [];
    page.on('request', (r) => { if (/ana-sayfa\/zip/.test(r.url())) kareler.push(r.url()); });
    await page.goto('/?oyun=lego-macerasi');
    await expect(page.locator('#game-area > *').first()).toBeVisible();
    await page.waitForLoadState('load');
    await page.waitForTimeout(3200);                                     // boşta bekleme süresi (2,5 sn) dolsun
    expect(kareler).toEqual([]);
    await page.locator('#game-home').click();
    await canli(page);
    expect(kareler.length).toBeGreaterThan(0);
});
