/* ============================================
   Satranç Odası (tek kişilik) ve çevrim içi satrancın görünüşü (js/games/satranc*.js)
   Aynı hamle dokunarak, sürükleyerek ve klavyeyle yapılır; yıldız mat anında BİR kez yazılır; yarım maç kaldığı yerden sürer;
   resimler inmese de oynanır; bütün ekran boylarında 64 kare görünür. Kurallar, huylar, dersler: tests/satranc-motor.mjs.
   Çevrim içi ekran sahte veritabanıyla açılır (tests/helpers/fake-rtdb.js), canlı odaya yazılmaz.
   ============================================ */
'use strict';

/* global Satranc, SatrancKural, Progress */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;
const COBAN = 'e2e4 e7e5 d1h5 b8c6 f1c4 g8f6';           // sıra beyazda: h5f7 mat

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['satranc', 'mp:satranc']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /satranc|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

const bak = (page) => page.evaluate(() => Satranc.bak());
/** Hub'a yazılan yıldızlar sayfada window.__y'de birikir. */
const yildizDinle = (page) => page.addInitScript(() => { window.__y = []; addEventListener('DOMContentLoaded', () => { const f = Progress.setLevelStars; Progress.setLevelStars = function (...a) { window.__y.push(a.join(' ')); return f.apply(this, a); }; }); });
const sira = (page, s, ms = 8000) => expect.poll(async () => (await bak(page)).sira, { timeout: ms, intervals: [50, 100] }).toBe(s);
const hucre = (page, k) => page.locator(`.chess-cell[data-kare="${k}"]`);
const dugme = (page, ad) => page.locator('.st-dugme', { hasText: ad });
async function orta(page, k) { const b = await hucre(page, k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }
async function bas(page, k) { const [x, y] = await orta(page, k); await page.mouse.click(x, y); }
async function hamle(page, a, b) { await bas(page, a); await bas(page, b); }

/** kayit: satranc_ilerleme'nin başlangıç değeri (nesne ya da ham metin). Yalnız ilk açılışta yazılır, yenilemede korunur. */
async function ac(page, kayit) {
    if (kayit) await page.addInitScript((k) => { if (localStorage.getItem('satranc_ilerleme') === null) localStorage.setItem('satranc_ilerleme', k); }, typeof kayit === 'string' ? kayit : JSON.stringify({ v: 1, rakip: {}, okul: {}, mac: null, ...kayit }));
    await page.goto('/?oyun=satranc');
    await page.waitForSelector('.st-basla');
}
/** Verilen hamlelerden sonrasıyla başlayan maç; dönünce sıra çocukta. */
async function mac(page, h, r = 'panda', ek = {}) {
    await ac(page, { mac: { r, h, y: 0 }, ...ek });
    await page.locator(`.chess-diff-card[data-rakip="${r}"]`).click();
    await sira(page, 'ben');
}

test('menü: Enter sıradaki derse girer; hiçbir rakip kilitli değil, ekranda emoji yok', async ({ page }) => {
    await ac(page);
    await expect(page.locator('.chess-diff-card')).toHaveCount(6);
    expect(await page.locator('.chess-diff-card:disabled').count()).toBe(0);
    expect(await page.locator('.st-kap').innerText()).not.toMatch(EMOJI);
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await bak(page)).bulmaca).toBe('kale-1');
    await expect(page.locator('.st-balon')).toHaveText('Kale düz gider. Yıldıza git!');
});

test('aynı hamle: dokunma, sürükleme ve klavye', async ({ page }) => {
    await ac(page);
    await page.locator('.chess-diff-card[data-rakip="panda"]').click();
    await sira(page, 'ben');
    await bas(page, 'e2');
    await expect(hucre(page, 'e4')).toHaveClass(/valid-move/);
    await bas(page, 'e4');
    await expect.poll(async () => (await bak(page)).liste[0]).toBe('e2e4');
    await sira(page, 'ben');

    await dugme(page, 'Geri al').click();
    await expect.poll(async () => (await bak(page)).liste.length).toBe(0);
    const [x, y] = await orta(page, 'e2'), [X, Y] = await orta(page, 'e4');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move((x + X) / 2, (y + Y) / 2, { steps: 4 });
    await page.mouse.move(X, Y, { steps: 4 });
    await expect(hucre(page, 'e4')).toHaveClass(/st-hedef/);
    await page.mouse.up();
    await expect.poll(async () => (await bak(page)).liste[0]).toBe('e2e4');
    await sira(page, 'ben');

    await page.keyboard.press('Backspace');
    await expect.poll(async () => (await bak(page)).liste.length).toBe(0);
    await hucre(page, 'e2').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await bak(page)).liste[0]).toBe('e2e4');
    await sira(page, 'ben');
});

test('ekranda duran öteki parmak oyunu kilitlemez; sağ tık menüsü açılmaz', async ({ page }) => {
    await mac(page, 'e2e4 e7e5');
    await page.evaluate(() => {
        const e = document.querySelector('.st-rakip'), r = e.getBoundingClientRect();
        e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', isPrimary: true, clientX: r.left + 5, clientY: r.top + 5 }));
    });
    await hamle(page, 'd2', 'd4');
    await expect.poll(async () => (await bak(page)).liste[2]).toBe('d2d4');
    expect(await page.evaluate(() => document.querySelector('.st-tahta').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
});

test('taş kareden kareye kayar, atlamaz', async ({ page }) => {
    await mac(page, 'e2e4 e7e5');
    await bas(page, 'g1');
    const [x, y] = await orta(page, 'f3');
    const o = await page.evaluate(async ([x, y]) => {
        const at = document.elementFromPoint(x, y), yer = () => { const r = document.querySelector('.st-tas.kayiyor').getBoundingClientRect(); return r.top + r.height / 2; };
        for (const t of ['pointerdown', 'pointerup']) at.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y }));
        const e = document.querySelector('.st-tas.kayiyor'), an = e.getAnimations()[0];
        an.pause();
        const L = [0, .25, .5, .75].map((k) => { an.currentTime = k * an.effect.getTiming().duration; return yer(); });
        an.play();
        return { L, son: y };
    }, [x, y]);
    for (let i = 1; i < 4; i++) expect(o.L[i], 'her adımda hedefe yaklaşır').toBeLessThan(o.L[i - 1]);
    expect(o.L[3]).toBeGreaterThan(o.son);
    await sira(page, 'ben');
});

test('yıldız mat anında bir kez yazılır, sonra sıradaki rakibe geçilir', async ({ page }) => {
    await yildizDinle(page);
    const okul = Object.fromEntries((await import('../js/games/satranc-kural.js')).default.OKUL.flatMap((g) => g.dizi.map((b) => [b.id, 3])));
    await mac(page, COBAN, 'panda', { okul });
    await hamle(page, 'h5', 'f7');
    await sira(page, 'bitti', 2000);
    expect(await page.evaluate(() => window.__y), 'kutlama beklenmeden').toEqual(['satranc 1 3']);
    await expect(page.locator('.st-balon')).toHaveText(/^Şah mat!/);
    await expect(page.locator('.st-cizgi')).not.toHaveCount(0);
    expect((await bak(page)).kayit).toMatchObject({ yarim: {}, son: null });
    await expect.poll(async () => (await bak(page)).rakip, { timeout: 12000 }).toBe('tavsan');
    expect(await page.evaluate(() => window.__y)).toEqual(['satranc 1 3']);
});

/** Alttaki ortak bildirim telefonda düğmeleri örter: satranç söyleyeceğini balonda söyler. */
const bildirimDinle = (page) => page.evaluate(() => { window.__b = []; const f = window.HubToast.show; window.HubToast.show = (m) => { window.__b.push(m); f(m); }; });
for (const [r, once, sonra] of [['panda', 'Şah mat! Çok güzel oynadın!', "Panda'yı yendin!"], ['baykus', "Şah mat! Baykuş'u yendin!", "Satranç Odası'nın ustası sensin!"]]) {
    test(`kazanma sözü rakibin balonunda (${r}): alttaki bildirim Devam ile Menü'yü örtmez`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 });
        await mac(page, COBAN, r);
        await bildirimDinle(page);
        await hamle(page, 'h5', 'f7');
        await expect(page.locator('.st-balon')).toHaveText(once);
        await expect(page.locator('.st-balon')).toHaveText(sonra);
        await expect(dugme(page, 'Devam')).toBeVisible();
        expect(await page.evaluate(() => window.__b)).toEqual([]);
    });
}
test('kazanınca Geri tuşuyla maça dönen çocuk sıradaki rakibe atılmaz', async ({ page }) => {
    await mac(page, COBAN);
    // Kutlama daha başlamadan basılırsa hiç başlamaz
    await hamle(page, 'h5', 'f7');
    await sira(page, 'bitti', 2000);
    await page.keyboard.press('Backspace');
    await sira(page, 'ben');
    await page.waitForTimeout(700);
    await expect(dugme(page, 'Devam')).toHaveCount(0);
    await expect(page.locator('.st-sira-yazi')).toHaveText('Senin sıran');
    await hamle(page, 'h5', 'f7');
    await expect(dugme(page, 'Devam')).toBeVisible();
    await page.keyboard.press('Backspace');
    await sira(page, 'ben');
    await page.waitForTimeout(5600);          // kendiliğinden geçiş süresinden (5,2 sn) fazla
    expect(await bak(page)).toMatchObject({ rakip: 'panda', sira: 'ben', liste: COBAN.split(' ') });
    await expect(page.locator('.st-balon')).toHaveText('Tamam, geri aldık.');
});
test('maçta gidilemeyen kareye basınca neden söylenir, taş sallanır ve seçili kalır', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await mac(page, 'e2e4 e7e5');
    const sallaniyor = () => page.evaluate(() => document.querySelector('.st-tas.secili .chess-piece').getAnimations().some((a) => a.effect.getKeyframes().some((k) => /^-7%/.test(k.translate || ''))));
    await bas(page, 'd2');
    await bas(page, 'd6');
    expect(await sallaniyor()).toBe(true);
    await expect(page.locator('.st-balon')).toHaveText('Piyon bir kare gider, ilk hamlede iki.');
    await expect(hucre(page, 'd2')).toHaveClass(/selected/);
    await expect(page.locator('.valid-move')).toHaveCount(2);
    // Başka taş hemen seçilir; sürükleyip bırakmak ve klavye de aynı sözü söyler
    await bas(page, 'e4');
    await bas(page, 'e5');
    await expect(page.locator('.st-balon')).toHaveText('Piyonun önü kapalı.');
    const [x, y] = await orta(page, 'a1'), [X, Y] = await orta(page, 'a4');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(X, Y, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('.st-balon')).toHaveText('Yol kapalı. Taşın üstünden atlayamaz.');
    for (const t of [...'12345'].map(() => 'ArrowRight').concat('Enter', 'ArrowUp', 'ArrowUp', 'Enter')) await page.keyboard.press(t);      // a1'den f1'e, sonra f3'e
    await expect(page.locator('.st-balon')).toHaveText('Fil çapraz gider.');
    await expect(hucre(page, 'f1')).toHaveClass(/selected/);
    // Seçili taşa bir daha basmak bırakır; oyun bozulmadan sürer
    await bas(page, 'f1');
    await expect(page.locator('.chess-cell.selected')).toHaveCount(0);
    expect((await bak(page)).liste.length).toBe(2);
    await hamle(page, 'd2', 'd4');
    await expect.poll(async () => (await bak(page)).liste[2]).toBe('d2d4');
});

test('ileriki rakibi yenen çocuk geriye değil bir üst rakibe geçer; Devam beklemeden götürür', async ({ page }) => {
    await mac(page, COBAN, 'kedi');
    await hamle(page, 'h5', 'f7');
    await dugme(page, 'Devam').click();
    await expect.poll(async () => (await bak(page)).rakip).toBe('kaplumbaga');
});

test('şah varken korumayan hamle söylenir, koruyan taşlar parlar', async ({ page }) => {
    await mac(page, 'd2d4 e7e6 g1f3 f8b4');
    await expect(page.locator('.st-sira-yazi')).toHaveText('Şah! Şahını koru.');
    await expect(hucre(page, 'e1')).toHaveClass(/in-check/);
    await hamle(page, 'b1', 'a3');
    await expect(page.locator('.st-balon')).toHaveText('Bu hamle şahını korumuyor.');
    for (const k of ['b1', 'c1', 'c2', 'd1', 'f3']) await expect(hucre(page, k)).toHaveClass(/st-parla/);
    expect((await bak(page)).liste.length).toBe(4);
    await hamle(page, 'c2', 'c3');
    await expect.poll(async () => (await bak(page)).liste[4]).toBe('c2c3');
});

test('tehlike ışığı: Panda maçında alınabilecek taş kızarır, Kedi maçında ışık yok', async ({ page }) => {
    await mac(page, 'e2e4 d7d5 g1f3 b8c6');
    await expect(page.locator('.st-acikta')).toHaveCount(1);
    await expect(hucre(page, 'e4')).toHaveClass(/st-acikta/);
    await expect(page.locator('.st-balon')).toHaveText('Dikkat! Kızaran taşın tehlikede.');
    await dugme(page, 'Menü').click();
    await page.evaluate(() => { const k = JSON.parse(localStorage.satranc_ilerleme); k.mac = { r: 'kedi', h: 'e2e4 d7d5 g1f3 b8c6', y: 0 }; localStorage.satranc_ilerleme = JSON.stringify(k); });
    await page.reload();
    await page.waitForSelector('.st-basla');
    await page.keyboard.press('Enter');
    await sira(page, 'ben');
    await expect(page.locator('.st-acikta')).toHaveCount(0);
});

test('piyon son karede dört taştan birini seçtirir; dışına dokunmak vazgeçirir', async ({ page }) => {
    await mac(page, 'a2a4 b7b5 a4b5 a7a6 b5a6 h7h6 a6a7 h6h5');
    await hamle(page, 'a7', 'b8');
    await expect(page.locator('.st-secim button')).toHaveCount(4);
    const k = await page.locator('.st-secim button').first().boundingBox();
    expect(Math.min(k.width, k.height)).toBeGreaterThanOrEqual(56);
    await page.mouse.click(...(await orta(page, 'e1')));
    await expect(page.locator('.st-secim')).toHaveCount(0);
    expect((await bak(page)).liste.length).toBe(8);
    await hamle(page, 'a7', 'b8');
    await page.locator('.st-secim button[data-tas="n"]').click();
    await expect.poll(async () => (await bak(page)).liste[8]).toBe('a7b8n');
    await sira(page, 'ben');
});

test('geri al üç tekrar sayacını bozmaz; beraberlik nedenini söyler ve bir yıldız verir', async ({ page }) => {
    await mac(page, 'e2e3 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8');
    await hamle(page, 'a2', 'a3');
    await sira(page, 'ben');
    await dugme(page, 'Geri al').click();
    await expect.poll(async () => (await bak(page)).liste.length).toBe(8);
    await hamle(page, 'f3', 'g1');
    await sira(page, 'bitti', 3000);
    await expect(page.locator('.st-balon')).toHaveText(/üç kez/i);
    expect((await bak(page)).kayit.rakip.panda).toBe(1);
    await expect(dugme(page, 'Bir daha dene')).toBeVisible();
});

test('taşı az kalan çocuk berabere bitirince yıldız almaz, rakibi geçmiş sayılmaz', async ({ page }) => {
    await yildizDinle(page);
    // beyaz vezirsiz; f3g1 aynı durumu üçüncü kez kurar
    await mac(page, 'e2e4 e7e5 d1h5 g8f6 a2a3 f6h5 h2h3 h5f6 g1f3 f6h5 f3g1 h5f6 g1f3 f6h5');
    await hamle(page, 'f3', 'g1');
    await sira(page, 'bitti', 3000);
    await expect(page.locator('.st-balon')).toHaveText('Aynı durum üç kez oldu. Taşım daha çoktu.');
    await expect(page.locator('.st-ek')).toHaveText('Bir daha dene!');
    expect((await bak(page)).kayit.rakip).toEqual({});
    expect(await page.evaluate(() => window.__y)).toEqual([]);
    await dugme(page, 'Bir daha dene').click();
    await sira(page, 'ben');
    expect(await bak(page)).toMatchObject({ rakip: 'panda', liste: [] });
});

test('kaybedince son hamle geri alınıp maç sürdürülebilir', async ({ page }) => {
    // Kedi yerine Baykuş: dalgın değilken tek hamlede matı kaçırmaz (Stockfish)
    await mac(page, 'f2f3 e7e5 a2a3 a7a6', 'baykus');
    await page.evaluate(() => { Math.random = () => 0.5; });
    await hamle(page, 'g2', 'g4');
    await sira(page, 'bitti', 8000);
    await expect(page.locator('.st-sira-yazi')).toHaveText('Şah mat!');
    expect((await bak(page)).kayit.rakip.baykus || 0).toBe(0);
    await dugme(page, 'Geri al').click();
    await sira(page, 'ben');
    expect((await bak(page)).liste.length).toBe(4);
    await hamle(page, 'e2', 'e3');
    await expect.poll(async () => (await bak(page)).liste.length, { timeout: 5000 }).toBe(6);
});

test('ipucu taşı ve kareyi gösterir, yardım sayılır; aynı durumda ikinci kez sayılmaz', async ({ page }) => {
    await mac(page, COBAN);
    await page.keyboard.press('i');
    await expect(page.locator('.st-ok-ipucu')).toHaveCount(1, { timeout: 5000 });
    await expect(page.locator('.st-balon')).toHaveText('Vezirini buraya oynamayı dene.');
    expect((await bak(page)).yardim).toBe(1);
    await dugme(page, 'İpucu').click();
    await sira(page, 'ben');
    expect((await bak(page)).yardim).toBe(1);
});

test('yarım maç: sayfa yenilenince kaldığı yerden sürer', async ({ page }) => {
    await ac(page);
    await page.locator('.chess-diff-card[data-rakip="tavsan"]').click();
    await sira(page, 'ben');
    await hamle(page, 'd2', 'd4');
    await expect.poll(async () => (await bak(page)).liste.length).toBe(2);
    await sira(page, 'ben');
    const once = await bak(page);
    await page.reload();
    await page.waitForSelector('.st-basla');
    await expect(page.locator('.st-basla')).toContainText('Tavşan ile yarım maç');
    await page.keyboard.press('Enter');
    await sira(page, 'ben');
    const simdi = await bak(page);
    expect(simdi.liste).toEqual(once.liste);
    expect(simdi.dizilim).toEqual(once.dizilim);
});

test('her rakibin yarım maçı ayrı durur: Panda ile oynamak Kedi maçını silmez', async ({ page }) => {
    await ac(page, { mac: { r: 'kedi', h: 'e2e4 e7e5 g1f3 b8c6', y: 1 } });      // önceki kayıt biçimi de okunur
    await page.locator('.chess-diff-card[data-rakip="panda"]').click();
    await sira(page, 'ben');
    await hamle(page, 'd2', 'd4');
    await expect.poll(async () => (await bak(page)).liste.length).toBe(2);
    await sira(page, 'ben');
    await page.reload();
    await page.waitForSelector('.st-basla');
    await expect(page.locator('.st-basla'), 'sıradaki: en son oynanan').toContainText('Panda ile yarım maç');
    await expect(page.locator('.chess-diff-card', { hasText: 'Yarım maç' })).toHaveCount(2);
    await page.locator('.chess-diff-card[data-rakip="kedi"]').click();
    await sira(page, 'ben');
    expect(await bak(page)).toMatchObject({ rakip: 'kedi', liste: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], yardim: 1 });
    await dugme(page, 'Baştan başla').click();
    await dugme(page, 'Emin misin?').click();
    await expect.poll(async () => Object.keys((await bak(page)).kayit.yarim)).toEqual(['panda']);
});

test('baştan başla ilk basışta sorar', async ({ page }) => {
    await mac(page, COBAN);
    await dugme(page, 'Baştan başla').click();
    expect((await bak(page)).liste.length).toBe(6);
    await dugme(page, 'Emin misin?').click();
    await expect.poll(async () => (await bak(page)).liste.length).toBe(0);
});

test('bozuk kayıt ve eski hub yıldızı oyunu düşürmez', async ({ page }) => {
    await page.addInitScript(() => addEventListener('DOMContentLoaded', () => Progress.setLevelStars('satranc', 1, 2)));
    await ac(page, '{bozuk');
    await expect(page.locator('.chess-diff-card').first()).toBeVisible();
    const k = (await bak(page)).kayit;
    expect(k.rakip.panda).toBe(2);
    expect(k.yarim).toEqual({});
});

test('Taş Okulu: kale grubu biter, sıradaki gruba kendiliğinden geçer; yanlış kareye basmak ceza değil', async ({ page }) => {
    await ac(page);
    await page.locator('.st-basla').click();
    await sira(page, 'ben');
    await bas(page, 'd5');
    expect((await bak(page)).yanlis).toBe(0);
    for (const id of ['kale-1', 'kale-2', 'kale-3', 'kale-4']) {
        await expect.poll(async () => (await bak(page)).bulmaca, { timeout: 6000 }).toBe(id);
        await sira(page, 'ben');
        const yol = await page.evaluate((i) => SatrancKural.dersCoz(SatrancKural.dersKur(SatrancKural.bulmaca(i)), 9), id);
        for (const [n, k] of yol.entries()) { await bas(page, k); if (n < yol.length - 1) await sira(page, 'ben'); }
        await sira(page, 'bitti', 2000);
        expect((await bak(page)).kayit.okul[id]).toBe(3);
    }
    await expect.poll(async () => (await bak(page)).bulmaca, { timeout: 6000 }).toBe('fil-1');
});

test('ders grubu bitince sıradaki ders Baykuş\'un balonunda söylenir, bildirim düğmeleri örtmez', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await ac(page, { okul: { 'vezir-1': 3, 'vezir-2': 3, 'vezir-3': 3 } });
    await page.locator('.st-grup[data-grup="vezir"]').click();
    await bildirimDinle(page);
    for (const k of ['e8', 'b8', 'b1', 'h1']) { await sira(page, 'ben'); await bas(page, k); }
    await expect(page.locator('.st-balon')).toHaveText('Vezir tamam! Sırada At var.');
    await expect.poll(async () => (await bak(page)).bulmaca, { timeout: 6000 }).toBe('at-1');
    await expect(page.locator('.st-balon')).toHaveText('At "L" çizer: iki kare, bir yana.');
    expect(await page.evaluate(() => window.__b)).toEqual([]);
});

test('mat bulmacası: mat olmayan hamlede şahın kaçışı gösterilir, sonra düzelir', async ({ page }) => {
    await ac(page);
    await page.locator('.st-grup[data-grup="mat"]').click();
    await sira(page, 'ben');
    const { fen } = await bak(page);
    const [a, b] = await page.evaluate((f) => { const g = new window.Chess(f), m = g.moves({ verbose: true }).filter((x) => !/#/.test(x.san) && !x.promotion).find((x) => { g.move(x); const k = g.moves({ verbose: true }).some((y) => y.piece === 'k'); g.undo(); return k; }); return [m.from, m.to]; }, fen);
    await hamle(page, a, b);
    await expect(page.locator('.st-balon')).toHaveText('Mat değil: şah şuraya kaçar.');
    await sira(page, 'ben');
    expect((await bak(page)).fen).toBe(fen);
    const [c, d] = await page.evaluate((f) => { const m = new window.Chess(f).moves({ verbose: true }).find((x) => /#/.test(x.san)); return [m.from, m.to]; }, fen);
    await hamle(page, c, d);
    await sira(page, 'bitti', 2000);
    expect((await bak(page)).kayit.okul['mat-1']).toBeGreaterThan(0);
});

test('Stockfish yalnız gerekince iner; Penguen iki saniyede oynar', async ({ page }) => {
    const L = [];
    page.on('request', (r) => { if (/stockfish/.test(r.url())) L.push(r.url()); });
    await mac(page, 'e2e4 e7e5', 'panda');
    await hamle(page, 'g1', 'f3');
    await sira(page, 'ben');
    expect(L, 'Panda kendi motoruyla oynar').toEqual([]);
    await dugme(page, 'Menü').click();
    await page.locator('.chess-diff-card[data-rakip="penguen"]').click();
    await sira(page, 'ben');
    await hamle(page, 'e2', 'e4');
    const t = Date.now();
    await expect.poll(async () => (await bak(page)).liste.length, { timeout: 6000, intervals: [30] }).toBe(2);
    expect(Date.now() - t).toBeLessThan(2500);
    expect(L.length).toBeGreaterThan(0);
});

test('Stockfish hiç inmezse Baykuş ve ipucu yedek motorla oynar, sıra takılmaz', async ({ page }) => {
    await page.route(/stockfish/, (r) => r.abort());
    await mac(page, 'e2e4 e7e5', 'baykus');
    await hamle(page, 'g1', 'f3');
    await expect.poll(async () => (await bak(page)).liste.length, { timeout: 5000 }).toBe(4);
    await sira(page, 'ben');
    await dugme(page, 'İpucu').click();
    await expect(page.locator('.st-ok-ipucu')).toHaveCount(1, { timeout: 5000 });
});

test('sekme gizliyken rakip oynamaz, dönünce oynar', async ({ page }) => {
    await mac(page, 'e2e4 e7e5', 'kedi');
    const gizle = (g) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, g);
    await gizle(true);
    await hamle(page, 'g1', 'f3');
    await sira(page, 'rakip');
    await page.waitForTimeout(2500);          // rakibin en uzun süresinden (1,5 sn) fazla
    expect((await bak(page)).liste.length).toBe(3);
    await gizle(false);
    await expect.poll(async () => (await bak(page)).liste.length).toBe(4);
    await sira(page, 'ben');
});

test('resimler inmezse eski çizimlerle oynanır', async ({ page }) => {
    const istek = {};
    await page.route(/images\/oyun\/satranc\/tas_/, (r) => { const u = r.request().url(); istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    await page.route(/images\/oyun\/satranc\/(?!tas_)/, (r) => r.abort());
    await ac(page);
    await page.locator('.chess-diff-card[data-rakip="panda"]').click();
    await sira(page, 'ben');
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.st-tas')].filter((e) => { const i = e.querySelector('img'); return i ? i.complete && i.naturalWidth > 0 : e.textContent.trim(); }).length)).toBe(32);
    await hamle(page, 'e2', 'e4');
    await expect.poll(async () => (await bak(page)).liste[0]).toBe('e2e4');
    await sira(page, 'ben');
    const once = JSON.stringify(istek);
    await dugme(page, 'Menü').click();
    await page.locator('.st-grup[data-grup="kale"]').click();
    await sira(page, 'ben');
    expect(JSON.stringify(istek), 'inmeyen resim yeniden istenmez').toBe(once);
});

test('hiçbir resim inmezse ders yıldızı ve düğmeler yine görünür, kırık resim kutusu yok', async ({ page }) => {
    const istek = {};
    await page.route(/images\/oyun\//, (r) => { const u = r.request().url(); istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    const kirik = () => page.evaluate(() => [...document.querySelectorAll('.st-kap img')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && !(e.complete && e.naturalWidth)).map((e) => e.className + ' ' + e.src.slice(-30)));
    await ac(page, { okul: { 'kale-1': 3 } });
    await expect.poll(kirik, 'menü').toEqual([]);
    await page.locator('.st-basla').click();                     // kale-2: f6'daki yıldıza ilk hamlede gidilemez
    await sira(page, 'ben');
    await expect.poll(kirik, 'ders').toEqual([]);
    await expect(page.locator('.st-yildiz')).toHaveCount(2);
    await expect(hucre(page, 'f6')).toHaveClass(/st-yildiz/);
    // Yıldız gerçekten boyanıyor mu: karenin ortası boş kareninkinden belirgin sarı
    await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important}' });
    const renk = async (k) => { const b = await hucre(page, k).boundingBox(), s = b.width * .16; const r = await page.screenshot({ clip: { x: b.x + b.width / 2 - s / 2, y: b.y + b.height / 2 - s / 2, width: s, height: s } });
        return page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(i.width >> 1, i.height >> 1, 1, 1).data].slice(0, 3); }, 'data:image/png;base64,' + r.toString('base64')); };
    const [r, g, b] = await renk('f6'), bos = await renk('f4');
    expect(r - b, `sarı yıldız (${[r, g, b]}), boş kare ${bos}`).toBeGreaterThan(bos[0] - bos[2] + 60);
    await dugme(page, 'İpucu').click();
    await dugme(page, 'Menü').click();
    const once = { ...istek };
    await page.locator('.st-basla').click();
    await sira(page, 'ben');
    await dugme(page, 'Menü').click();
    expect(istek, 'inmeyen resim yeniden istenmez').toEqual(once);
});

/** Ekranda taşan, kutusundan çıkan, küçük ya da üstü örtülü ne varsa L'de döner. */
const yerlesimOlc = (page) => page.evaluate(() => {
    const L = [], k = document.querySelector('.st-kap'), S = k.getBoundingClientRect(), ad = (e) => e.textContent.trim().slice(0, 30);
    const tasar = (r) => r.left < S.left - 1 || r.top < S.top - 1 || r.right > S.right + 1 || r.bottom > S.bottom + 1;
    for (const e of k.querySelectorAll('button:not(.chess-cell)')) { const r = e.getBoundingClientRect(); if (r.width < 44 || r.height < 44) L.push('küçük düğme ' + ad(e)); if (tasar(r)) L.push('taşan düğme ' + ad(e)); for (const [x, y] of [[r.left + 3, r.top + r.height / 2], [r.right - 3, r.top + r.height / 2], [r.left + r.width / 2, r.top + 3], [r.left + r.width / 2, r.bottom - 3]]) if (!e.contains(document.elementFromPoint(x, y))) { L.push('üstü örtülü düğme ' + ad(e)); break; } }
    for (const e of k.querySelectorAll('p, b, small, span, h2, figcaption')) {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest('.st-harf')) continue;
        const r = e.getBoundingClientRect();
        if (!r.width) continue;
        if (parseFloat(getComputedStyle(e).fontSize) < 14) L.push('küçük yazı ' + ad(e));
        if (tasar(r)) L.push('taşan yazı ' + ad(e));
        const q = (e.closest('button, .st-kart') || k).getBoundingClientRect();
        if (r.right > q.right + 2 || r.left < q.left - 2 || r.bottom > q.bottom + 2 || r.top < q.top - 2) L.push('kutudan taşan ' + ad(e));
    }
    const c = [...k.querySelectorAll('.chess-cell')].map((e) => e.getBoundingClientRect()), T = k.querySelector('.st-cerceve');
    if (T) for (const s of ['.st-balon', '.st-ben', '.st-karsi .st-tepsi']) { const a = k.querySelector(s).getBoundingClientRect(), b = T.getBoundingClientRect(); if (a.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) L.push(s + ' tahtanın üstünde'); }
    return { L, kare: c.length ? c[0].width : 0, gorunen: c.filter((r) => !tasar(r)).length, kay: k.scrollHeight - k.clientHeight };
});
/** Aynı yazıyı Linux ve Android birkaç piksel geniş çizer: yazı %2 ve %3 aralıkla da ölçülür. */
async function aralikli(page, ne) {
    for (const a of ['.02em', '.03em']) {
        const e = await page.addStyleTag({ content: `.st-kap *{letter-spacing:${a}}` }), o = await yerlesimOlc(page);
        await e.evaluate((s) => s.remove());
        expect(o.L, `${ne}, ${a} aralıklı yazı`).toEqual([]);
    }
}
for (const [w, h, enAz] of [[1366, 768, 82], [1280, 720, 76], [1366, 625, 64], [2560, 1300, 130], [1024, 768, 62], [768, 1024, 80], [390, 780, 46], [390, 664, 46], [360, 640, 43], [360, 560, 37], [320, 568, 37], [844, 390, 41],
    [667, 375, 38], [640, 360, 36], [568, 320, 32], [740, 360, 36], [700, 700, 50], [800, 640, 50]]) {      // küçük telefon yan, bölünmüş ekran
    test(`yerleşim ${w}x${h}: 64 kare ve bütün düğmeler görünür, yazı 14 pikselden küçük değil`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await ac(page, { mac: { r: 'kaplumbaga', h: 'e2e4 d7d5 e4d5 d8d5 b1c3 d5e5 f1e2 c8g4 d2d4 g4e2 g1e2 e5a5 c1d2 b8c6 d4d5 e8c8 e1g1 c6e5 d2f4 e5c4 b2b4 a5b4', y: 1 } });
        const olc = () => yerlesimOlc(page);
        // Açılış perdesi ve günlük giriş bildirimi menünün üstünden geçer; düğmenin örtülüp örtülmediği onlar gidince ölçülür
        await page.addStyleTag({ content: '#app-toast{display:none!important}' });
        await page.waitForFunction(() => { const e = document.querySelector('.st-basla'), r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
        expect((await olc()).L, 'menü').toEqual([]);
        await aralikli(page, 'menü');
        await page.locator('.st-basla').click();
        await sira(page, 'ben');
        let o = await olc();
        expect(o.L, 'maç').toEqual([]);
        expect(o.gorunen).toBe(64);
        expect(o.kare).toBeGreaterThanOrEqual(enAz);
        expect(o.kay).toBe(0);
        await aralikli(page, 'maç');
        for (const g of ['sah', 'piyon', 'vezir']) {      // piyon ve vezir: en uzun ders satırı ("Piyon · 1/4", yıldızlar, "Tahta takımda")
            await dugme(page, 'Menü').click();
            await page.locator(`.st-grup[data-grup="${g}"]`).click();
            await sira(page, 'ben');
            o = await olc();
            expect(o.L, 'ders ' + g).toEqual([]);
            expect(o.gorunen).toBe(64);
            await aralikli(page, 'ders ' + g);
        }
        // Kutlamada yıldızlar büyür: satır yine karta sığar
        await page.evaluate(() => document.querySelector('.st-ek .st-yildizlar').classList.add('kutla'));
        await page.addStyleTag({ content: '.st-kap *{animation:none!important}' });
        await aralikli(page, 'ders sonu');
    });
}
for (const [w, h] of [[1366, 768], [1024, 768], [768, 1024], [844, 390], [667, 375], [640, 360], [568, 320], [390, 780], [390, 664], [360, 560], [320, 568]]) {
    test(`balondaki sözler ${w}x${h}: maç sonu, ders sonu ve gidilemeyen karenin nedeni sığar`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await mac(page, 'e2e4 d7d5 e4d5 d8d5 b1c3 d5e5', 'kaplumbaga');
        const soz = async (L, ne) => { for (const m of L) { await page.evaluate((x) => { const b = document.querySelector('.st-balon'); b.classList.remove('yeni'); b.textContent = x; }, m); expect((await yerlesimOlc(page)).L, `${ne}: ${m}`).toEqual([]); await aralikli(page, `${ne}: ${m}`); } };
        await soz(['Yol kapalı. Taşın üstünden atlayamaz.', 'Piyon bir kare gider, ilk hamlede iki.', 'At "L" çizer: iki kare, bir yana.', 'O taş oynarsa şahın açıkta kalır.', 'Şah mat! Baykuş\'u yendin!', 'Satranç Odası\'nın ustası sensin!', 'Kaplumbağa\'yı yendin!'], 'maç');
        await dugme(page, 'Menü').click();
        await page.locator('.st-grup[data-grup="mat"]').click();
        await sira(page, 'ben');
        for (let i = 0; i < 2; i++) { await page.keyboard.press('Backspace'); await sira(page, 'ben'); }
        await expect(dugme(page, 'Sonraki')).toBeVisible();      // iki yanlıştan sonra dört düğme
        await soz(['Mat etmeyi öğrendin! Şimdi Kaplumbağa ile oyna!', 'Mat etmeyi öğrendin! Atladığın derse dönelim.', 'Mat etmeyi öğrendin! Bütün dersler bitti!', 'Şah tamam! Şimdi mat etmeyi öğren!', 'Piyon tamam! Sırada Şah var.'], 'ders');
    });
}

/** Çentik payı yalnız Chromium'da taklit edilebilir. */
async function centik(page, sol, sag) {
    const c = await page.context().newCDPSession(page);
    await c.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: sol, right: sag, bottom: 21, top: 0 } });
    await page.evaluate(() => dispatchEvent(new Event('resize')));
}
const centikAltinda = (page, secici) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.left < 47 || r.right > innerWidth - 47)).map(([e]) => (e.className || e.tagName) + ' ' + e.textContent.trim().slice(0, 20)), secici);
test('çentikli telefon yan tutulunca hiçbir düğme ve yazı çentiğin altında kalmaz', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'çentik payı yalnız Chromium\'da taklit edilir');
    await page.setViewportSize({ width: 844, height: 390 });
    await ac(page);
    await centik(page, 47, 47);
    expect(await centikAltinda(page, '.st-kap button, .st-kap p, .st-kap b')).toEqual([]);
    await page.locator('.chess-diff-card[data-rakip="kedi"]').click();
    await sira(page, 'ben');
    expect(await centikAltinda(page, '.st-kap button, .st-kap p, .st-kap b, .st-rakip')).toEqual([]);
    expect(await hucre(page, 'a1').evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThanOrEqual(36);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });
    test('parmakla dokunarak oynanır', async ({ page }) => {
        await ac(page);
        await page.locator('.chess-diff-card[data-rakip="panda"]').tap();
        await sira(page, 'ben');
        for (const k of ['g1', 'f3']) await page.touchscreen.tap(...(await orta(page, k)));
        await expect.poll(async () => (await bak(page)).liste[0]).toBe('g1f3');
        await sira(page, 'ben');
        await dugme(page, 'Geri al').tap();
        await expect.poll(async () => (await bak(page)).liste.length).toBe(0);
    });
});

test.describe('çevrim içi görünüş (sahte veritabanı)', () => {
    /** Kurucu beyaz; fen: başlangıç dizilimi. */
    async function odaAc(page, context, fen, ad = 'Deneme') {
        await context.addInitScript(fakeFirebaseScript());
        await page.goto('/');
        await page.locator('.game-card[data-online][data-game="satranc"]').first().evaluate((e) => e.click());
        await page.locator('.lobby-btn-create').first().click();
        await page.locator('.lobby-submit-btn').click();
        await expect.poll(() => page.evaluate(() => Object.keys(window.__rtdb.get('lobbies') || {}).length)).toBe(1);
        await page.evaluate(([f, a]) => { const L = window.__rtdb.get('lobbies'), id = Object.keys(L)[0]; window.__rtdb.set('lobbies/' + id, { ...L[id], guestId: 'g1', guestName: a, state: 'PLAYING', presence: { host: true, guest: true }, fen: f }); }, [fen, ad]);
        await page.waitForSelector('.chess-board');
    }
    for (const [w, h, enAz] of [[1366, 768, 80], [844, 390, 40], [667, 375, 38], [640, 360, 36], [568, 320, 31], [700, 700, 50], [800, 640, 50], [390, 664, 44], [320, 568, 36]]) {
        test(`çevrim içi yerleşim ${w}x${h}: 64 kare ve adlar görünür`, async ({ page, context }) => {
            await page.setViewportSize({ width: w, height: h });
            await odaAc(page, context, 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Kahraman Abdurrahman');
            const olc = () => page.evaluate(() => {
                const R = (e) => e.getBoundingClientRect(), K = [...document.querySelectorAll('.st-mp .chess-cell')].map(R), tahta = R(document.querySelector('.st-mp .chess-board')), L = [];
                const disarida = (r) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1, biner = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                const P = [...document.querySelectorAll('.chess-player-info, .chess-mp-turn')];
                P.forEach((e, i) => { const r = R(e); if (disarida(r)) L.push('taşan ' + e.className); if (biner(r, tahta)) L.push('tahtaya binen ' + e.className); P.slice(i + 1).forEach((q) => { if (biner(r, R(q))) L.push(e.className + ' ↔ ' + q.className); }); if (e.scrollWidth > e.clientWidth + 1) L.push('sığmayan yazı ' + e.className); });
                if (Math.abs(tahta.left + tahta.right - innerWidth) > 8) L.push('tahta ortada değil ' + tahta.left + ' ' + tahta.right);
                return { L, kare: K[0].width, gorunen: K.filter((r) => !disarida(r)).length };
            });
            let o = await olc();
            expect(o.L).toEqual([]);
            expect(o.gorunen).toBe(64);
            expect(o.kare).toBeGreaterThanOrEqual(enAz);
            // İki tepsi de dolu: her iki tarafın 15 taşı alınmış, sıra rakipte (en uzun yazı)
            await page.locator('.st-mp .chess-cell').nth(36).click();
            await page.locator('.st-mp .chess-cell').nth(27).click();
            await expect(page.locator('.chess-mp-turn')).toHaveText('Kahraman Abdurrahman düşünüyor...');
            await page.evaluate(() => { const t = document.querySelector('.chess-player-info.player .chess-captured img'); document.querySelectorAll('.chess-captured').forEach((k) => { while (k.children.length < 15) k.append(t.cloneNode(true)); }); });
            o = await olc();
            expect(o.L, 'dolu tepsiyle').toEqual([]);
            expect(o.gorunen).toBe(64);
        });
    }
    test('çevrim içi ekranda da adlar çentiğin altında kalmaz', async ({ page, context, browserName }) => {
        test.skip(browserName !== 'chromium', 'çentik payı yalnız Chromium\'da taklit edilir');
        await page.setViewportSize({ width: 844, height: 390 });
        await odaAc(page, context, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        await centik(page, 47, 47);
        expect(await centikAltinda(page, '.st-mp .chess-player-info, .st-mp .chess-mp-turn, .st-mp .chess-board')).toEqual([]);
        expect(await page.locator('.st-mp .chess-cell').first().evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThanOrEqual(36);
    });
    test('yeni takım, doğru renkte alınan taş, ağ biçimi aynı, emoji yok', async ({ page, context }) => {
        await odaAc(page, context, 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2');
        const kare = (q) => page.locator('.chess-cell').nth((8 - +q[1]) * 8 + q.charCodeAt(0) - 97);
        await expect(kare('e4').locator('img.chess-piece')).toHaveAttribute('src', /tas_bp/);
        await kare('e4').click();
        await kare('d5').click();
        await expect(page.locator('.chess-player-info.player .chess-captured img')).toHaveAttribute('src', /tas_sp/);
        const y = await page.evaluate(() => window.__rtdb.writes.slice(-6));
        expect(y.find((a) => /lastMove$/.test(a.path)).value).toMatchObject({ from: 'e4', to: 'd5', mover: 'host' });
        expect(await page.locator('.st-mp').innerText()).not.toMatch(EMOJI);
        const b = await page.locator('.chess-board').boundingBox(), v = page.viewportSize();
        expect(b.y + b.height).toBeLessThanOrEqual(v.height);
    });

    // Bitiş kartı: tek düğmesi 62x16 px'ti, kartın biçimi yüklenmiyordu. Yazı payı: Linux ve Android aynı yazıyı %2-5 geniş çizer (.03em ≈ %5)
    for (const [w, h] of [[1366, 768], [1024, 768], [768, 1024], [844, 390], [667, 375], [640, 360], [568, 320], [390, 780], [390, 664], [360, 560], [320, 568]]) {
        test(`çevrim içi maç sonu ${w}x${h}: "Şah mat!" görünür, kart ortada ve sığar, düğme en az 44 px`, async ({ page, context }) => {
            await page.setViewportSize({ width: w, height: h });
            await odaAc(page, context, '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Kahraman Abdurrahman');
            await page.locator('.st-mp .chess-cell').nth(56).click();
            await page.locator('.st-mp .chess-cell').nth(0).click();
            await expect(page.locator('.chess-mp-turn')).toHaveText('Şah mat!');
            const kart = page.locator('.st-mp-kart');
            await expect(kart.locator('.st-mp-baslik')).toHaveText('Tebrikler!');
            await expect(kart.locator('.st-mp-neden')).toHaveText('Şah mat!');
            await expect.poll(() => kart.locator('img').evaluate((e) => e.naturalWidth)).toBeGreaterThan(0);
            for (const pay of [0, 0.02, 0.03]) for (const [baslik, neden] of [['Tebrikler!', 'Şah mat!'], ['Rakip ayrıldı', 'Sen kazandın!'], ['Berabere!', 'Pat: oynanacak hamle kalmadı.']]) {
                const o = await page.evaluate(([p, b, n]) => {
                    document.querySelector('.st-mp-baslik').textContent = b; document.querySelector('.st-mp-neden').textContent = n;
                    document.querySelectorAll('.st-mp-kart, .st-mp-kart *').forEach((e) => { e.style.letterSpacing = p + 'em'; });
                    const R = (e) => e.getBoundingClientRect(), alan = document.getElementById('game-area'), A = R(alan), k = R(document.querySelector('.st-mp-kart')), d = R(document.querySelector('.st-mp-dugme'));
                    const satir = (sec) => { const r = document.createRange(); r.selectNodeContents(document.querySelector(sec)); const y = R(r); return { ic: y.left >= k.left + 6 && y.right <= k.right - 6, boy: Math.round(y.height / parseFloat(getComputedStyle(document.querySelector(sec)).lineHeight)) }; };
                    return { dugme: [d.width, d.height], tasma: alan.scrollHeight - alan.clientHeight, icinde: k.left >= 0 && k.right <= innerWidth && k.top >= A.top && k.bottom <= innerHeight && d.bottom <= k.bottom - 6, orta: [Math.abs((k.left + k.right) / 2 - innerWidth / 2), Math.abs((k.top + k.bottom) / 2 - (A.top + A.bottom) / 2)], satirlar: ['.st-mp-baslik', '.st-mp-neden', '.st-mp-dugme'].map(satir) };
                }, [pay, baslik, neden]);
                const ne = `${neden} .${pay * 100}em`;
                expect(Math.min(...o.dugme), ne + ' düğme').toBeGreaterThanOrEqual(44);
                expect(o.dugme[0], ne + ' düğme eni').toBeGreaterThanOrEqual(120);
                expect(o.icinde, ne + ' kart ekranda').toBe(true);
                expect(o.tasma, ne + ' kaydırma yok').toBeLessThanOrEqual(0);
                expect(Math.max(...o.orta), ne + ' ortada').toBeLessThanOrEqual(9);
                expect(o.satirlar.map((x) => x.ic), ne + ' yazılar kartın içinde').toEqual([true, true, true]);
                expect(o.satirlar.map((x) => x.boy), ne + ' tek satır (dar telefonda uzun neden iki satır olabilir)').toEqual([1, w <= 360 && neden.length > 20 && o.satirlar[1].boy === 2 ? 2 : 1, 1]);
            }
            await kart.locator('.st-mp-dugme').click();
            await expect(page.locator('#hub')).toBeVisible();
        });
    }
    test('çevrim içi: pat "Berabere!" der ve nedenini yazar; maç bitince oda silinse de kart değişmez', async ({ page, context }) => {
        await odaAc(page, context, '7k/8/8/6Q1/8/8/8/K7 w - - 0 1');
        await page.locator('.st-mp .chess-cell').nth(30).click();
        await page.locator('.st-mp .chess-cell').nth(22).click();
        await expect(page.locator('.chess-mp-turn')).toHaveText('Berabere!');
        await page.evaluate(() => window.__rtdb.set('lobbies', null));
        await expect(page.locator('.st-mp-baslik')).toHaveText('Berabere!');
        await expect(page.locator('.st-mp-neden')).toHaveText('Pat: oynanacak hamle kalmadı.');
        expect(await page.locator('.st-mp-kart').innerText()).not.toMatch(EMOJI);
    });
    test('çevrim içi: maç sürerken oda kapanırsa "Rakip ayrıldı" kartı çıkar', async ({ page, context }) => {
        await odaAc(page, context, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        await page.evaluate(() => window.__rtdb.set('lobbies', null));
        await expect(page.locator('.st-mp-baslik')).toHaveText('Rakip ayrıldı');
        const b = await page.locator('.st-mp-dugme').boundingBox();
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
    });
});
