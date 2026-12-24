// @ts-check
/* global Auth, BilnetMeta, Progress, GameEngine */
/* ============================================
   Site iki sekmede, hesap iki cihazda açıkken jeton, seri ve rozet
   Kurallar: hiçbir durumda azalmaz; bir çocuğun kaydı ötekine geçmez; aynı puan iki kez sayılmaz.
   24 Ara 2026: öteki sekme giriş ekranındayken geri giren çocuğun 640 jetonu 50'ye, 6 günlük serisi 0'a düşüyor, buluta da
   öyle yazılıyordu. Öteki sekme kimse girmemişken puan kuyruğunu boş bellekten sayıp gerçek kaydın üstüne yazıyordu.
   Birleştirme kuralının kendisi (rastgele geçmişlerle): tests/jeton-birlesim-motor.mjs
   Çalıştırma: npx playwright test tests/jeton-sekmeler.spec.js
   ============================================ */
const { test, expect } = require('@playwright/test');
const { sahteFirebase } = require('./helpers/sahte-firebase');

const gun = (/** @type {number} */ once) => { const d = new Date(); d.setDate(d.getDate() - once); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const kayit = (jeton, seri, rozet, ek) => JSON.stringify({ coins: jeton, dayKey: gun(0), coinsToday: 10, streak: seri, bestStreak: Math.max(seri, 6), lastDay: gun(0), lastTs: Date.now() - 1000, badges: rozet, matPoints: 700, seenGames: ['tetris', 'lingo'], ...ek });
const ROZET = ['ilk-adim', 'seri-ustasi', 'mat-kasifi'];
/** Çok oynamış çocuk: hepsi sayılmış yirmi puan hâlâ kuyrukta. Bugün girmiş: girişte jeton eklenmez */
const kuyruk = () => JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ gameId: ['ritim-sorulari', 'satranc', 'bilgi-kulesi'][i % 3], score: 320, ts: Date.now() - (21 - i) * 3600e3, stats: { correct: 12, wrong: i % 2 } })));
const ayse = () => ({ progress: { version: 2, games: { tetris: { levels: { 1: { stars: 3 } }, totalStars: 3 } }, totalStars: 3, lastPlayed: {}, settings: { soundEnabled: true } }, gameSaves: { bilnet_meta: kayit(640, 6, ROZET), bilnet_score_queue: kuyruk(), labirent_stats: '{"y":[3]}' } });
const can = () => ({ gameSaves: { bilnet_meta: kayit(40, 2, ['ilk-adim']) } });

test.beforeEach(async ({ context }) => {
    await context.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
    await context.addInitScript(sahteFirebase);
});

async function kur(page, bulut) {
    await page.goto('/robots.txt');
    await page.evaluate((b) => localStorage.setItem('test_bulut', JSON.stringify(b)), bulut);
}
async function sekme(context, gec = null) {
    const p = await context.newPage();
    await p.addInitScript((g) => { /** @type {any} */ (window).__gec = g; }, gec);
    await p.goto('/');
    return p;
}
async function gir(page, uid) {
    await page.bringToFront();
    await page.evaluate((u) => { /** @type {any} */ (window).__secilen = u; }, uid);
    await page.locator('#login-google').click();
    await expect(page.locator('#hub')).toBeVisible();
}
async function misafir(page) { await page.bringToFront(); await page.locator('#login-guest').click(); await expect(page.locator('#hub')).toBeVisible(); }
async function cik(page) {
    await page.bringToFront();
    await page.locator('#user-chip .user-toggle').click();
    await page.locator('#user-chip .user-menu-signout').click();
    await expect(page.locator('#login-screen')).toBeVisible();
}
const say = (m) => (m ? [m.coins, m.streak, (m.badges || []).length].join(' ') : 'yok');
/** jeton seri rozet: üst çubuk + bellek, yerel, bulut */
const ekranda = (page) => page.evaluate(() => { const M = BilnetMeta._debug(); return [Number(document.getElementById('total-coins').textContent), M.streak, M.badges.length].join(' '); });
const yerelde = async (page) => say(await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_meta') || 'null')));
const bulutta = async (page, uid) => say(await page.evaluate((u) => { const g = (JSON.parse(localStorage.getItem('test_bulut'))[u] || {}).gameSaves || {}; return JSON.parse(g.bilnet_meta || 'null'); }, uid));
const anahtarlar = (page, uid) => page.evaluate((u) => Object.keys((JSON.parse(localStorage.getItem('test_bulut'))[u] || {}).gameSaves || {}).sort().join(), uid);
async function hepsi(page, uid, n, ne) {
    await expect.poll(async () => [await ekranda(page), await yerelde(page), uid ? await bulutta(page, uid) : n].join(' | '), { message: ne }).toBe([n, n, n].join(' | '));
}
/** Hiçbir an azalmasın: kayıt bir an bile bozulup düzelirse de yakalanır (başka sekmeden, depo olaylarıyla) */
async function izle(page, uid) {
    await page.evaluate((u) => {
        const W = /** @type {any} */ (window); W.__dususler = [];
        const enCok = {};
        const bak = (ad, metin) => { const m = JSON.parse(metin || 'null'); if (!m) return; for (const [a, v] of [['jeton', m.coins], ['seri', m.streak], ['rozet', m.badges.length]]) { const k = ad + ' ' + a; if (v < (enCok[k] || 0)) W.__dususler.push(`${k} ${enCok[k]} → ${v}`); enCok[k] = Math.max(enCok[k] || 0, v); } };
        window.addEventListener('storage', (e) => {
            if (e.key === 'bilnet_meta' && localStorage.getItem('bo_kayit_sahip') === u) bak('yerel', e.newValue);
            if (e.key === 'test_bulut') bak('bulut', ((JSON.parse(e.newValue)[u] || {}).gameSaves || {}).bilnet_meta);
        });
    }, uid);
}
const dususYok = async (page) => expect(await page.evaluate(() => /** @type {any} */ (window).__dususler), 'hiçbir an azalmadı').toEqual([]);
/** Çerçevedeki oyun bölüm bitirdi (gerçek oyun gibi kendi penceresinden yazar) */
async function bolumBitti(page, puan, oyun = 'lingo') {
    await page.evaluate(() => { if (!document.getElementById('test-oyun')) { const f = document.createElement('iframe'); f.id = 'test-oyun'; f.src = '/robots.txt'; document.body.appendChild(f); } });
    const f = () => page.frames().find((x) => x.parentFrame() && x.url().endsWith('/robots.txt'));
    await expect.poll(() => !!f()).toBe(true);
    await f().evaluate(([score, gameId]) => {
        const q = JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]');
        q.push({ gameId, score, tier: 1, stats: {}, ts: Date.now() });
        localStorage.setItem('bilnet_score_queue', JSON.stringify(q));
    }, /** @type {[number, string]} */ ([puan, oyun]));
}
const gizle = (page, gizli) => page.evaluate((g) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (g ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
}, gizli);

for (const oteki of ['giriş ekranında', 'misafirde']) for (const gec of [0, 1000, 2500, null]) {
    test(`öteki sekme ${oteki}, girişi ${gec === null ? 'hiç duymuyor' : gec + ' ms sonra duyuyor'}: jeton, seri, rozet durur`, async ({ page, context }) => {
        await kur(page, { ayse: ayse() });
        const iki = await sekme(context, gec), bir = await sekme(context);
        await izle(page, 'ayse');
        await expect(iki.locator('#login-screen')).toBeVisible();
        if (oteki === 'misafirde') { await misafir(iki); await bolumBitti(iki, 900); await expect.poll(() => ekranda(iki)).toBe('14 1 1'); }
        await gir(bir, 'ayse');
        await hepsi(bir, 'ayse', '640 6 3', 'girince');
        await bir.waitForTimeout((gec || 0) + 1500);      // öteki sekme duyar, bekleyen yazımlar gider
        await hepsi(bir, 'ayse', '640 6 3', 'öteki sekme duyduktan sonra');
        await bolumBitti(bir, 320);
        await hepsi(bir, 'ayse', '643 6 3', 'yeni kazanılan işler');
        if (gec === null) await expect(iki.locator('#login-screen'), 'duymayan sekme kimsenin adına açık kalmaz').toBeVisible();
        else await expect.poll(() => ekranda(iki), 'duyan sekme aynı hesapla açılır').toBe('643 6 3');
        await dususYok(page);
    });
}

test('iki sekmede aynı çocuk: puan bir kez sayılır, ikisi de aynı jetonu gösterir; gizli sekmede de işler', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context, 300), iki = await sekme(context, 300);
    await izle(page, 'ayse');
    await gir(bir, 'ayse'); await expect.poll(() => ekranda(iki)).toBe('640 6 3');
    await bolumBitti(bir, 320); await hepsi(bir, 'ayse', '643 6 3'); await hepsi(iki, 'ayse', '643 6 3');
    await bolumBitti(iki, 500); await hepsi(iki, 'ayse', '648 6 3'); await hepsi(bir, 'ayse', '648 6 3');
    await gizle(iki, true); await bolumBitti(iki, 200);                        // bölüm biter bitmez başka sekmeye geçti
    await hepsi(bir, 'ayse', '650 6 3', 'gizli sekmede kazanılan');
    await bir.reload(); await hepsi(bir, 'ayse', '650 6 3', 'yenileyince');
    await gizle(iki, false); await bolumBitti(iki, 100); await bolumBitti(bir, 100);
    await hepsi(bir, 'ayse', '652 6 3', 'aynı anda iki sekmeden'); await hepsi(iki, 'ayse', '652 6 3');
    await dususYok(page);
});

test('yenilenen sekme değişmeyen kaydı yeniden yazmaz: o anda ötekinde kazanılan jetonun üstüne eskisi binmez', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context, 300), iki = await sekme(context, 300);
    await gir(bir, 'ayse'); await expect.poll(() => ekranda(iki)).toBe('640 6 3');
    await bolumBitti(iki, 100); await hepsi(iki, 'ayse', '641 6 3'); await hepsi(bir, 'ayse', '641 6 3');
    await bir.addInitScript(() => {
        const W = /** @type {any} */ (window), asil = Storage.prototype.setItem; W.__bos = [];
        Storage.prototype.setItem = function (k, v) { if (this === localStorage && k === 'bilnet_meta' && this.getItem(k) === v) W.__bos.push(v); return asil.call(this, k, v); };
    });
    await bir.reload();
    await bolumBitti(bir, 100); await hepsi(bir, 'ayse', '642 6 3', 'bulut indi, yeni jeton da sayıldı');
    expect(await bir.evaluate(() => /** @type {any} */ (window).__bos), 'aynı kayıt boşuna yazılmadı').toEqual([]);
});

test('birinde çıkış: öteki sekme beklemeden bırakır; açık oyunu, yıldızları ve artığı sonraki çocuğa geçmez', async ({ page, context }) => {
    await kur(page, { ayse: ayse(), can: can() });
    const bir = await sekme(context), iki = await sekme(context, 300);
    await gir(bir, 'ayse'); await expect.poll(() => ekranda(iki)).toBe('640 6 3');
    await iki.evaluate(() => { /** @type {any} */ (window).__gec = null; });   // çıkışı Firebase'den hiç duymayacak
    await iki.locator('.game-card[data-game="sayi-sayma"]').first().click();
    await expect.poll(() => iki.evaluate(() => GameEngine.getState())).toBe('PLAYING');
    await cik(bir);
    await expect(iki.locator('#login-screen')).toBeVisible();
    expect(await iki.evaluate(() => [Auth.getMode(), GameEngine.getState(), document.body.dataset.activeGame ?? null]), 'oturum ve oyun kapandı').toEqual([null, 'IDLE', null]);
    await iki.evaluate(() => { Progress.touchLastPlayed('tetris'); localStorage.setItem('labirent_stats', '{"y":[1,1]}'); });   // sekmede geciken bir yazım
    await bolumBitti(iki, 900);
    await iki.waitForTimeout(1200);
    expect(await bulutta(iki, 'ayse')).toBe('640 6 3');
    expect(await iki.evaluate(() => JSON.parse(localStorage.getItem('test_bulut')).ayse.progress.totalStars), 'yıldızlar buluttan silinmedi').toBe(3);
    await gir(bir, 'can');
    await hepsi(bir, 'can', '40 2 1', 'artık puan ikinci çocuğa sayılmaz');
    await bir.waitForTimeout(1200);
    expect(await anahtarlar(bir, 'can'), 'ilk çocuğun labirent kaydı geçmez').toBe('bilnet_meta');
    expect(await bir.evaluate(() => localStorage.getItem('bo_jeton_kasasi')), 'buluttaki tamken cihazda kopya kalmaz').toBeNull();
});

/* Öteki sekmede bir şey açık kalmışken çocuk dışarı alınır. Görünmeyen açık pencere (<dialog>) giriş ekranını kilitliyordu:
   ekran sağlam görünür, hiçbir düğme basılmazdı. Tık gerçek: üstünü kapatan ya da kilitleyen varsa düşer. */
const pencereler = {
    'bölüm sonu penceresi': async (p) => {
        await p.locator('.game-card[data-game="sayi-sayma"]').first().click();
        await expect.poll(() => p.evaluate(() => GameEngine.getState())).toBe('PLAYING');
        await p.evaluate(() => { const o = GameEngine.getCurrentGame(); GameEngine.startGame(o, o.levels.length); GameEngine.onComplete(3); });
        await expect(p.locator('#level-complete')).toBeVisible();
    },
    'ilerleme paneli': async (p) => { await p.locator('#coin-counter').click(); await expect(p.locator('#meta-panel')).toBeVisible(); },
};
for (const kim of ['misafir', 'ayse']) for (const [ad, ac] of Object.entries(pencereler)) {
    test(`öteki sekmede ${ad} açıkken çıkış (${kim}): giriş ekranı donmaz, düğmesi basılır`, async ({ page, context }) => {
        await kur(page, { ayse: ayse() });
        const bir = await sekme(context, 300), iki = await sekme(context, 300);
        if (kim === 'misafir') { await misafir(bir); await misafir(iki); } else { await gir(bir, 'ayse'); await expect.poll(() => ekranda(iki)).toBe('640 6 3'); await iki.bringToFront(); }
        await ac(iki);
        await cik(bir);
        await expect(iki.locator('#login-screen')).toBeVisible();
        await expect(iki.locator('dialog[open]'), 'açık pencere kalmaz').toHaveCount(0);
        await misafir(iki);
        await iki.locator('.game-card[data-game="sayi-sayma"]').first().click();
        await expect.poll(() => iki.evaluate(() => GameEngine.getState()), 'yeni çocuk oynar').toBe('PLAYING');
    });
}

test('öteki sekmede online oyun açıkken ya da oyun inerken çıkış: giriş ekranının arkasında oyun kalmaz, sonradan da başlamaz', async ({ page, context }) => {
    await kur(page, {});
    const bir = await sekme(context, 300), iki = await sekme(context, 300), uc = await sekme(context, 300);
    await misafir(bir); await misafir(iki); await misafir(uc);
    await iki.bringToFront(); await iki.locator('.game-card[data-online][data-game="son-kart"]').first().click();
    await expect(iki.locator('#game-area iframe')).toBeVisible();
    let birak = () => {}, istendi = false; const kapi = new Promise((r) => { birak = () => r(null); });
    await uc.route(/\/js\/games\/.*\.js/, async (r) => { istendi = true; await kapi; await r.continue(); });
    await uc.bringToFront(); await uc.locator('.game-card[data-game="sayi-sayma"]').first().click();
    await expect.poll(() => istendi).toBe(true);
    await cik(bir);
    for (const s of [iki, uc]) await expect(s.locator('#login-screen')).toBeVisible();
    const indi = uc.waitForResponse(/\/js\/games\/.*\.js/); birak(); await indi;
    await uc.waitForTimeout(600);
    await expect(iki.locator('#game-area iframe'), 'online oyun kapandı').toHaveCount(0);
    expect(await uc.evaluate(() => GameEngine.getState()), 'geç inen oyun başlamadı').toBe('IDLE');
});

test('Firebase öteki girişi depo haberinden önce bildirirse: açık oyun yeni çocuğun hesabında sürmez', async ({ page, context }) => {
    await kur(page, { ayse: ayse(), can: can() });
    const iki = await sekme(context, null);
    await gir(iki, 'ayse'); await hepsi(iki, 'ayse', '640 6 3');
    await iki.locator('.game-card[data-game="sayi-sayma"]').first().click();
    await expect.poll(() => iki.evaluate(() => GameEngine.getState())).toBe('PLAYING');
    await iki.evaluate(() => { localStorage.setItem('test_uid', 'can'); /** @type {any} */ (window).__haber(); });
    await hepsi(iki, 'can', '40 2 1');
    expect(await iki.evaluate(() => [GameEngine.getState(), document.body.dataset.activeGame ?? null])).toEqual(['IDLE', null]);
    await expect(iki.locator('#hub')).toBeVisible();
    expect(await bulutta(iki, 'ayse')).toBe('640 6 3');
});

test('geç gelen "çıktı" haberi yeni girmiş misafirin açık oyununu kapatmaz', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context, 300), iki = await sekme(context, 4000);
    await gir(bir, 'ayse');
    await iki.bringToFront();
    await expect(iki.locator('#hub')).toBeVisible({ timeout: 10000 });
    await cik(bir);
    await iki.bringToFront();
    await expect(iki.locator('#login-guest')).toBeVisible();
    await misafir(iki);
    await iki.locator('.game-card[data-game="sayi-sayma"]').first().click();
    await expect(iki.locator('#game-container')).toBeVisible();
    await iki.waitForTimeout(5000);                              // haber bu arada gelir
    await expect(iki.locator('#game-container')).toBeVisible();
    await expect(iki.locator('#hub')).toBeHidden();
    expect(await iki.evaluate(() => Auth.getMode())).toBe('guest');
});

test('ağ açıkken: jetonu öteki cihazda ya da öteki sekmede kazanılan çocuk çıkınca cihazda kopya kalmaz', async ({ page, context }) => {
    const kasa = () => page.evaluate(() => localStorage.getItem('bo_jeton_kasasi'));
    await kur(page, { ayse: ayse(), can: can() });
    const bir = await sekme(context, 300), iki = await sekme(context, 300);
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    const otekiCihaz = (k) => bir.evaluate((m) => /** @type {any} */ (window).__bulutaYaz(['ayse', 'gameSaves', 'bilnet_meta'], m), k);
    await otekiCihaz(kayit(660, 6, ROZET)); await hepsi(bir, 'ayse', '660 6 3');
    await cik(bir);
    expect(await kasa(), 'bulut tam: çıkışta kopya silinir').toBeNull();
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '660 6 3'); await expect.poll(() => ekranda(iki)).toBe('660 6 3');
    await otekiCihaz(kayit(670, 6, ROZET)); await hepsi(bir, 'ayse', '670 6 3'); await hepsi(iki, 'ayse', '670 6 3');
    await cik(iki); await gir(iki, 'can'); await hepsi(iki, 'can', '40 2 1');
    await expect.poll(kasa, { message: 'öteki sekmeden başka çocuk girince de kalmaz' }).toBeNull();
    expect(await bulutta(page, 'ayse')).toBe('670 6 3');
});

for (const kayma of [-3, -1, 1]) {
    test(`takvimi ${Math.abs(kayma)} gün ${kayma < 0 ? 'geri' : 'ileri'} ikinci cihaz: durmadan yazışmazlar; o en son kapansa da jeton, seri, rozet durur`, async ({ page, context, browser }) => {
        const D = await browser.newContext();
        await D.route((u) => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), (r) => r.abort());
        await D.addInitScript((k) => { const F = k * 864e5, G = Date; /** @type {any} */ (window).Date = class extends G { constructor(...a) { if (a.length) super(.../** @type {[any]} */ (a)); else super(G.now() + F); } static now() { return G.now() + F; } }; }, kayma);
        await D.addInitScript(sahteFirebase);
        const oteki = await D.newPage(), d = ayse();
        await kur(page, { ayse: d }); await kur(oteki, { ayse: d });
        let yazim = 0;                                     // iki tarayıcının sahte bulutu birbirine bağlanır
        for (const [bu, o] of [[page, oteki], [oteki, page]]) {
            await bu.exposeFunction('__kopru', async (v) => { yazim++; await o.evaluate((x) => { if (localStorage.getItem('test_bulut') !== x) localStorage.setItem('test_bulut', x); }, v); });
            await bu.evaluate(() => { window.addEventListener('storage', (e) => { if (e.key === 'test_bulut') /** @type {any} */ (window).__kopru(e.newValue); }); });
        }
        const a = await sekme(context, 0), b = await sekme(D, 0);
        await gir(a, 'ayse'); await hepsi(a, 'ayse', '640 6 3');
        await gir(b, 'ayse');
        const [j, seri] = kayma === 1 ? [670, 7] : [640, 6];   // bir gün ileride yeni gündür: serinin 7. günü, 5 + 25 jeton
        const ikisi = (jeton, seri) => expect.poll(async () => [await ekranda(a), await ekranda(b), await bulutta(a, 'ayse')].map((x) => x.split(' ').slice(0, 2).join(' ')).join(' | ')).toBe(Array(3).fill(jeton + ' ' + seri).join(' | '));
        await ikisi(j, seri);
        await a.waitForTimeout(1500);
        const once = yazim; await a.waitForTimeout(4500);
        expect(yazim - once, 'açık dururken bulut yazımı yok').toBe(0);
        await bolumBitti(a, 300); await ikisi(j + 3, seri);
        await cik(a); await cik(b);
        await expect.poll(() => bulutta(oteki, 'ayse')).toMatch(new RegExp(`^${j + 3} ${seri} [34]$`));
        await D.close();
    });
}

test('birinde başka çocuk girer: öteki sekme eski çocuğun adına yazmaz, yeni hesapla açılır; dönen çocuk kaydını bulur', async ({ page, context }) => {
    await kur(page, { ayse: ayse(), can: can() });
    const bir = await sekme(context), iki = await sekme(context, 2500);
    await gir(bir, 'ayse'); await expect.poll(() => ekranda(iki)).toBe('640 6 3');
    await bolumBitti(iki, 500); await hepsi(iki, 'ayse', '645 6 3');
    await cik(bir); await gir(bir, 'can'); await hepsi(bir, 'can', '40 2 1');
    await bolumBitti(bir, 300); await hepsi(bir, 'can', '43 2 1');
    await expect.poll(() => iki.evaluate(() => Auth.getUser() && Auth.getUser().uid), 'duyunca yeni hesap').toBe('can');
    await hepsi(iki, 'can', '43 2 1');
    await cik(iki); await gir(iki, 'ayse'); await hepsi(iki, 'ayse', '645 6 3', 'ilk çocuk geri döndü');
    await expect.poll(() => bir.evaluate(() => Auth.getUser() && Auth.getUser().uid), 'hiç duymayan sekme de bırakır').toBeNull();
    expect(await bulutta(iki, 'can')).toBe('43 2 1');
});

test('bir sekmede misafir oynuyor: hesap girince misafirin oyunu kapanır, puanı hesaba yazılmaz; iki misafir sekmesi birbirine jeton geri koymaz', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const iki = await sekme(context), bir = await sekme(context), uc = await sekme(context);
    await misafir(iki); await bolumBitti(iki, 900); await expect.poll(() => ekranda(iki)).toBe('14 1 1');
    await misafir(uc); await expect.poll(() => ekranda(uc), 'yeni misafir sıfırdan').toBe('5 1 0');
    await uc.waitForTimeout(300); await hepsi(iki, null, '5 1 0', 'eski misafirin belleği geri yazılmadı');
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    for (const s of [iki, uc]) await expect(s.locator('#login-screen')).toBeVisible();
    await iki.reload(); await expect(iki.locator('#hub'), 'yenileyen misafir sekmesi hesapla açılır').toBeVisible();
    await hepsi(iki, 'ayse', '640 6 3');
});

test('ağ kesik: kazanılan jeton çıkıştan sonra da kaybolmaz, geri girince buluta işlenir; arada giren çocuğa geçmez', async ({ page, context }) => {
    await kur(page, { ayse: ayse(), can: can() });
    const bir = await sekme(context, 300);
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    await bir.evaluate(() => localStorage.setItem('test_kesik', '1'));
    await bolumBitti(bir, 700); await expect.poll(() => ekranda(bir)).toBe('647 6 3');
    await bir.waitForTimeout(1200);
    await cik(bir);
    await bir.evaluate(() => localStorage.removeItem('test_kesik'));
    await bir.waitForTimeout(300);
    expect(await bulutta(bir, 'ayse'), 'çıkıştan sonra yazım reddedildi').toBe('640 6 3');
    await gir(bir, 'can'); await hepsi(bir, 'can', '40 2 1');
    await cik(bir); await gir(bir, 'ayse');
    await hepsi(bir, 'ayse', '647 6 3', 'bağlantısız kazanılan yerinde');
    expect(await bir.evaluate(() => localStorage.getItem('bo_jeton_kasasi')), 'işlenince cihazda kopya kalmaz').toBeNull();
});

test('ağ kesikken Firebase inmeyen sekme misafir açılır: hesabın yetişmeyen jetonu durur, sekmesi geri girince sürer', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context);
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    await bir.evaluate(() => localStorage.setItem('test_kesik', '1'));
    await bolumBitti(bir, 400); await expect.poll(() => ekranda(bir)).toBe('644 6 3');
    const iki = await context.newPage();
    await iki.addInitScript(() => { Object.defineProperty(window, 'firebase', { value: undefined, writable: false }); });
    await iki.goto('/'); await expect.poll(() => ekranda(iki)).toBe('5 1 0');
    await expect(bir.locator('#login-screen')).toBeVisible();
    await bir.evaluate(() => localStorage.removeItem('test_kesik'));
    await gir(bir, 'ayse');                                     // aynı hesap: Firebase değişiklik bildirmez
    await hepsi(bir, 'ayse', '644 6 3');
    await expect(iki.locator('#login-screen')).toBeVisible();
});

test('iki cihaz: öteki cihazda kazanılan canlı gelir; bağlantısı kopan cihaz buluttakini geri almaz, ikisi toplanır', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context);
    await izle(page, 'ayse');
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    const otekiCihaz = (k) => bir.evaluate((m) => /** @type {any} */ (window).__bulutaYaz(['ayse', 'gameSaves', 'bilnet_meta'], m), k);
    await otekiCihaz(kayit(650, 6, [...ROZET, 'nisanci']));
    await hepsi(bir, 'ayse', '650 6 4', 'öteki cihazda kazanılan');
    await bir.evaluate(() => localStorage.setItem('test_kesik', '1'));
    await bolumBitti(bir, 400); await expect.poll(() => ekranda(bir)).toBe('654 6 4');
    await bir.waitForTimeout(1200);                                             // yazım sırada bekliyor
    await otekiCihaz(kayit(670, 6, [...ROZET, 'nisanci', 'koleksiyoncu'], { lastTs: Date.now() - 60000 }));
    await bir.evaluate(() => localStorage.removeItem('test_kesik'));
    await hepsi(bir, 'ayse', '674 6 5', 'öteki cihazın 670 jetonu + burada kazanılan 4');
    await dususYok(page);
});

test('eski sürümü açık kalmış sekme kaydı bozarsa açık sekme onu geri düzeltir', async ({ page, context }) => {
    await kur(page, { ayse: ayse() });
    const bir = await sekme(context);
    await gir(bir, 'ayse'); await hepsi(bir, 'ayse', '640 6 3');
    await page.evaluate((m) => localStorage.setItem('bilnet_meta', m), kayit(50, 1, ['ilk-adim'], { bestStreak: 1 }));
    await hepsi(bir, 'ayse', '640 6 3');
    await bir.waitForTimeout(1300); await hepsi(bir, 'ayse', '640 6 3');
});

test('bildirimin simgesi hazır resim, yazısında emoji yok; on bir ekranda geniş yazıyla da ekranın içinde, oyunda düğmeleri örtmez', async ({ page, context }) => {
    test.setTimeout(90000);       // 198 ölçüm: GitHub'daki gibi dört işçiyle 19 sn sürdü, varsayılan sınır 30 sn
    const EMOJI = /\p{Extended_Pictographic}/u;
    await kur(page, { ayse: { gameSaves: { bilnet_meta: kayit(30, 2, [], { lastDay: gun(1), dayKey: gun(1), seenGames: ['a', 'b', 'c', 'd'] }) } } });
    const bir = await sekme(context), t = bir.locator('#meta-toast');
    await bir.evaluate(() => {
        const W = /** @type {any} */ (window); W.__soz = [];
        new MutationObserver((l) => l.filter((k) => k.addedNodes.length).forEach((k) => W.__soz.push([[...k.addedNodes].map((d) => d.textContent).join(''), [...k.addedNodes].map((d) => d instanceof HTMLImageElement && d.getAttribute('src')).find(Boolean)]))).observe(document.getElementById('meta-toast'), { childList: true });
    });
    await gir(bir, 'ayse'); await bolumBitti(bir, 9000);
    await expect(t).toHaveText('+50 jeton kazandın! Günlük tavan doldu, yarın yine kazan!');
    const sozler = await bir.evaluate(() => /** @type {any} */ (window).__soz);
    expect(sozler.map((s) => s[0])).toEqual(['3 günlük seri! +15 jeton', 'Rozet kazandın: İlk Adım!', 'Rozet kazandın: Koleksiyoncu!', '+50 jeton kazandın! Günlük tavan doldu, yarın yine kazan!']);
    for (const [soz, ikon] of sozler) { expect(soz).not.toMatch(EMOJI); expect(ikon).toBe(/^Rozet/.test(soz) ? 'assets/images/ui/yildiz.svg' : 'assets/images/ui/jeton.svg'); }
    expect(await t.locator('img').evaluate((r) => /** @type {HTMLImageElement} */ (r).decode().then(() => /** @type {HTMLImageElement} */ (r).naturalWidth > 0)), 'resim indi').toBe(true);
    for (const oyun of [false, true]) for (const [w, h] of [[1366, 768], [1024, 768], [768, 1024], [844, 390], [667, 375], [640, 360], [568, 320], [390, 780], [390, 664], [360, 560], [320, 568]]) {
        await bir.setViewportSize({ width: w, height: h });
        if (oyun && w === 1366) { await bir.locator('.game-card[data-game="sayi-sayma"]').first().click(); await expect(bir.locator('#game-home')).toBeVisible(); }
        for (const aralik of ['0', '.02em', '.03em']) for (const soz of ['Günaydın! Günlük giriş +5 jeton', '+3 jeton kazandın!', '+50 jeton kazandın! Günlük tavan doldu, yarın yine kazan!']) {
            const o = await t.evaluate((e, [a, s]) => {
                e.style.letterSpacing = a; e.style.transition = 'none'; e.classList.add('show');
                e.querySelector('span').textContent = s;
                const k = e.getBoundingClientRect(), y = e.querySelector('span').getBoundingClientRect(), r = e.querySelector('img').getBoundingClientRect();
                const satir = Math.round(y.height / parseFloat(getComputedStyle(e).fontSize) / 1.2);
                return { sol: k.left, sag: innerWidth - k.right, tasma: e.scrollWidth - e.clientWidth, satir, yaziSol: y.left - r.right, yaziSag: k.right - y.right, resim: r.width, ust: k.top, alt: innerHeight - k.bottom,
                    dugme: ['game-home', 'game-fullscreen'].map((id) => document.getElementById(id)).filter((d) => d && d.offsetParent).map((d) => { const s = (d.querySelector('svg,img') || d).getBoundingClientRect(); return Math.max(k.left - s.right, s.left - k.right); }) };
            }, /** @type {[string, string]} */ ([aralik, soz]));
            const ne = `${oyun ? 'oyunda' : 'ana sayfada'} ${w}x${h} ${aralik} ${soz} ${JSON.stringify(o)}`;
            expect(Math.min(o.sol, o.sag, o.ust, o.alt), ne).toBeGreaterThanOrEqual(0);
            expect(o.dugme.length, ne).toBe(oyun ? 2 : 0);
            for (const d of o.dugme) expect(d, 'düğme örtülmez ' + ne).toBeGreaterThan(0);
            expect(o.tasma, ne).toBeLessThanOrEqual(0);
            expect(Math.min(o.yaziSol, o.yaziSag), ne).toBeGreaterThanOrEqual(4);
            expect(o.resim, ne).toBe(22);
            expect(o.satir, ne).toBeLessThanOrEqual(soz.length < 40 ? (oyun && w < 400 ? 2 : 1) : 4);
        }
    }
});
