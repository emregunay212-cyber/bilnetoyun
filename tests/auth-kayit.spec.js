// @ts-check
/* global Auth, BilnetMeta, Boyama */
/* ============================================
   Hesabın jetonu, serisi, rozetleri ve oyun kayıtları: giriş, çıkış, ikinci çocuk, misafir, yenileme.
   Kurallar: buluttaki kayıt boş ya da başkasının kaydıyla EZİLMEZ; bir çocuğun jetonu, puan kuyruğu, bölüm kaydı ötekine geçmez.
   Firebase sahtedir: bulut da oturum da bu tarayıcının localStorage'ında durur (test_*), yenileme ve ikinci sekme görür.
   Canlı veritabanına gidilmez.
   ============================================ */
const { test, expect } = require('@playwright/test');

function sahteFirebase() {
    if (window !== window.top) return;
    const bulut = () => JSON.parse(localStorage.getItem('test_bulut') || '{}');
    const uyu = (ms) => new Promise((t) => { setTimeout(t, ms); });
    const degistir = (uid, f) => { const b = bulut(); b[uid] = b[uid] || {}; f(b[uid]); localStorage.setItem('test_bulut', JSON.stringify(b)); };
    const ref = (p) => {
        const [, uid, dal] = p.split('/');
        return {
            on() {}, off() {}, orderByChild() { return this; }, endAt() { return this; }, limitToFirst() { return this; },
            async once() {
                do await uyu(30); while (localStorage.getItem('test_beklet'));
                if (localStorage.getItem('test_okunamaz') === dal) throw new Error('PERMISSION_DENIED (deneme)');
                return { val: () => (bulut()[uid] || {})[dal] || null };
            },
            async set(v) { degistir(uid, (h) => { h[dal] = JSON.parse(JSON.stringify(v)); }); },
            async update(v) { degistir(uid, (h) => { h[dal] = h[dal] || {}; for (const k in v) { if (v[k] === null) delete h[dal][k]; else h[dal][k] = v[k]; } }); },
        };
    };
    const dinleyen = [];
    const kim = () => { const u = localStorage.getItem('test_uid'); return u ? { uid: u, isAnonymous: false, displayName: u, email: '' } : null; };
    const haber = () => dinleyen.forEach((f) => f(kim()));
    const o = {
        onAuthStateChanged(f) { dinleyen.push(f); setTimeout(() => f(kim()), 0); },
        async signOut() { localStorage.removeItem('test_uid'); haber(); },
        async signInWithPopup() { localStorage.setItem('test_uid', /** @type {any} */ (window).__secilen); haber(); },
    };
    const auth = Object.assign(() => o, { GoogleAuthProvider: function () {} });
    Object.assign(window, { firebase: { initializeApp() {}, database: () => ({ ref }), auth }, __haber: haber });
    localStorage.setItem('bo_janitor_last', String(Date.now()));
}

const gun = (/** @type {number} */ once) => { const d = new Date(); d.setDate(d.getDate() - once); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/** Dün giren çocuğun kaydı: 2 günlük seri bugün 3 olur (+5 giriş +10 seri), 1 günlük seri 2 olur (+5) */
const meta = (jeton, seri, rozet) => JSON.stringify({ coins: jeton, dayKey: gun(1), coinsToday: 10, streak: seri, bestStreak: 6, lastDay: gun(1), lastTs: 1, badges: rozet, matPoints: 700, seenGames: ['tetris'] });
const AYSE = { gameSaves: { bilnet_meta: meta(200, 2, ['ilk-adim', 'koleksiyoncu']) } };
const CAN = { gameSaves: { bilnet_meta: meta(40, 1, ['ilk-adim']) } };

test.beforeEach(async ({ context }) => {
    await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
    await context.route(/firebasedatabase\.app|firebaseio\.com|identitytoolkit|securetoken/, (r) => r.abort());
    await context.addInitScript(sahteFirebase);
});

async function ac(page, bulut) {
    if (bulut) { await page.goto('/robots.txt'); await page.evaluate((b) => localStorage.setItem('test_bulut', JSON.stringify(b)), bulut); }
    await page.goto('/');
}
async function gir(page, uid) {
    await page.evaluate((u) => { /** @type {any} */ (window).__secilen = u; }, uid);
    await page.locator('#login-google').click();
}
async function misafir(page) { await page.locator('#login-guest').click(); await expect(page.locator('#hub')).toBeVisible(); }
async function cik(page) {
    await page.locator('#user-chip .user-toggle').click();
    await page.locator('#user-chip .user-menu-signout').click();
    await expect(page.locator('#login-screen')).toBeVisible();
}
/** Üst çubukta görünen, bellekteki ve yereldeki jeton: üçü hep aynı olmalı */
const jeton = (page) => page.evaluate(() => { const y = JSON.parse(localStorage.getItem('bilnet_meta') || '{}'), M = BilnetMeta._debug(); return [Number(document.getElementById('total-coins').textContent), M.coins, y.coins].join(' '); });
const jetonOlur = (page, n, ne) => expect.poll(() => jeton(page), { message: ne }).toBe([n, n, n].join(' '));
const buluttaki = (page, uid) => page.evaluate((u) => { const g = (JSON.parse(localStorage.getItem('test_bulut') || '{}')[u] || {}).gameSaves || {}, m = JSON.parse(g.bilnet_meta || '{}'); return { jeton: m.coins, seri: m.streak, rozet: (m.badges || []).length, anahtar: Object.keys(g).sort().join() }; }, uid);
const bulutOlur = (page, uid, beklenen, ne) => expect.poll(() => buluttaki(page, uid), { message: ne }).toMatchObject(beklenen);
/** Çerçevedeki oyun bölüm bitirdi: puanı kuyruğa, bölümü kendi kaydına yazar (gerçek oyun gibi başka bir pencereden) */
async function bolumBitti(page, puan) {
    await page.evaluate(() => { if (!document.getElementById('test-oyun')) { const f = document.createElement('iframe'); f.id = 'test-oyun'; f.src = '/robots.txt'; document.body.appendChild(f); } });
    await expect.poll(() => page.frames().some((f) => f.url().endsWith('/robots.txt'))).toBe(true);
    await page.frames().find((f) => f.url().endsWith('/robots.txt')).evaluate((score) => {
        const q = JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]');
        q.push({ gameId: 'labirent-avcisi', score, tier: 1, stats: {}, ts: Date.now() });
        localStorage.setItem('labirent_stats', '{"y":[3]}');
        localStorage.setItem('bilnet_score_queue', JSON.stringify(q));
    }, puan);
}
const gizlen = (page) => page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });

test('yeni cihazda giriş: hesabın jetonu, serisi, rozetleri gelir; oynayınca buluttaki artar', async ({ page }) => {
    await ac(page, { ayse: AYSE });
    await gir(page, 'ayse');
    await jetonOlur(page, 215, '200 + giriş 5 + üç günlük seri 10');
    await bulutOlur(page, 'ayse', { jeton: 215, seri: 3, rozet: 2 }, 'bugünkü giriş, oyun açılmasa da hesaba yazılır');
    await bolumBitti(page, 420);
    await jetonOlur(page, 219);
    await bulutOlur(page, 'ayse', { jeton: 219, seri: 3, rozet: 2, anahtar: 'bilnet_meta,bilnet_score_queue,labirent_stats' });
});

test('ortak bilgisayar: çıkan çocuğun jetonu ne sonraki hesaba ne misafire geçer', async ({ page }) => {
    await ac(page, { ayse: AYSE, can: CAN });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await bolumBitti(page, 420);
    await cik(page);                                                     // beklemeden: son kazanılan da hesapta kalır
    await bulutOlur(page, 'ayse', { jeton: 219, seri: 3, rozet: 2 }, 'çıkmadan hemen önce kazanılan');
    await gir(page, 'can'); await jetonOlur(page, 45, 'ikinci çocuk kendi jetonunu görür');
    await bolumBitti(page, 300); await jetonOlur(page, 48);
    await bulutOlur(page, 'can', { jeton: 48, seri: 2, rozet: 1 });
    await cik(page); await misafir(page); await jetonOlur(page, 5, 'misafir sıfırdan başlar');
    await bolumBitti(page, 400); await jetonOlur(page, 9);
    await cik(page); await gir(page, 'yeni'); await jetonOlur(page, 5, 'bulutta kaydı olmayan yeni hesap');
    await bulutOlur(page, 'yeni', { jeton: 5, seri: 1, rozet: 0, anahtar: 'bilnet_meta' });
    expect(await buluttaki(page, 'ayse')).toMatchObject({ jeton: 219, seri: 3, rozet: 2 });
    expect(await buluttaki(page, 'can')).toMatchObject({ jeton: 48, seri: 2, rozet: 1 });
});

test('çevrim içi oyunlara yazılan ad: sayfa yenilenince durur, çıkışta silinir, buluta hiç gitmez', async ({ page }) => {
    await ac(page, { ayse: AYSE });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await page.evaluate(() => localStorage.setItem('mp_name', 'Deneme Ad'));
    const ad = () => page.evaluate(() => localStorage.getItem('mp_name'));
    await page.reload(); await expect(page.locator('#hub')).toBeVisible(); await jetonOlur(page, 215);
    expect(await ad()).toBe('Deneme Ad');
    await cik(page); expect(await ad()).toBe(null);
    expect(await page.evaluate(() => localStorage.getItem('test_bulut'))).not.toContain('Deneme Ad');
    await page.evaluate(() => localStorage.setItem('mp_name', 'Deneme Ad'));
    await misafir(page); expect(await ad()).toBe(null);
});

test('Tetris, Hava Hokeyi ve Son Kart ilerlemesi: çıkışta cihazdan silinir, hesapta kalır, sahibi dönünce geri gelir', async ({ page }) => {
    const ANAHTAR = ['tetris_ilerleme', 'havahokeyi_ilerleme', 'sonkart_stats'];
    const yerel = () => page.evaluate((A) => A.map((k) => localStorage.getItem(k)), ANAHTAR);
    await ac(page, { ayse: AYSE, can: CAN });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await page.evaluate((A) => A.forEach((k) => localStorage.setItem(k, '{"kimin":"ayse"}')), ANAHTAR);
    await cik(page);
    expect(await yerel(), 'çıkışta').toEqual([null, null, null]);
    await gir(page, 'can'); await jetonOlur(page, 45);
    expect(await yerel(), 'sonraki çocuk').toEqual([null, null, null]);
    await cik(page); await gir(page, 'ayse');
    await expect.poll(yerel, 'sahibi döndü').toEqual(ANAHTAR.map(() => '{"kimin":"ayse"}'));
});

test('Boyama: gerçekten boyanan resim sonraki çocuğa da misafire de görünmez, sahibi dönünce geri gelir', async ({ page }) => {
    test.slow();
    const ayAc = async () => {
        await page.locator('#hub .game-card[data-game="boyama"]').first().click();
        const acik = () => page.evaluate(() => { const d = Boyama.durum(); return !!d && d.resim === 'gunes' && d.hazir && d.bolge.length > 0; });
        await expect(async () => {                                       // oyun açılır açılmaz gelen dokunuş bilerek sayılmaz (hub kartına çift dokunan çocuk): yeniden dokunulur
            if (!await page.evaluate(() => Boyama.durum().resim)) await page.locator('.by-kart[data-ad="gunes"]').click();
            expect(await acik(), 'güneş açıldı').toBe(true);
        }).toPass({ timeout: 20000 });
    };
    const boyali = () => page.evaluate(() => Boyama.durum().bolge.filter((b) => b.renk).map((b) => b.ad + ':' + b.renk).join());
    const eve = async () => { await page.locator('#game-home').click(); await expect(page.locator('#hub')).toBeVisible(); };
    await ac(page, { ayse: AYSE, can: CAN });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await ayAc(); expect(await boyali(), 'başta boş').toBe('');
    await page.locator('.by-kalem[data-kalem="5"]').click();
    const b = await page.evaluate(() => Boyama.durum().bolge.reduce((e, z) => (z.r > e.r ? z : e)));
    await page.mouse.click(b.x, b.y);
    await expect.poll(boyali, 'dokunulan yer boyandı').toBe(b.ad + ':5');
    await eve(); await cik(page);
    await gir(page, 'can'); await expect(page.locator('#hub')).toBeVisible();
    await ayAc(); expect(await boyali(), 'ikinci çocuk').toBe('');
    await eve(); await cik(page); await misafir(page);
    await ayAc(); expect(await boyali(), 'misafir').toBe('');
    await eve(); await cik(page); await gir(page, 'ayse'); await expect(page.locator('#hub')).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('boyama_resimler')), 'hesabın kaydı indi').not.toBe(null);
    await ayAc(); expect(await boyali(), 'sahibi döndü').toBe(b.ad + ':5');
});

test("Altın Avı'nda yenilenen sekmenin yarış kaydı çıkışta silinir: sonraki çocuk öncekinin sandalına geçmez", async ({ page }) => {
    await ac(page, { ayse: AYSE });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await page.evaluate(() => sessionStorage.setItem('aa_yaris', '{"kod":"ABCDE"}'));
    const kayit = () => page.evaluate(() => sessionStorage.getItem('aa_yaris'));
    await page.reload(); await expect(page.locator('#hub')).toBeVisible(); await jetonOlur(page, 215);
    expect(await kayit(), 'yenilemede durur').not.toBe(null);
    await cik(page); expect(await kayit()).toBe(null);
});

test('misafir sekmeyi kapatıp gitti: bekleyen puanı ve bölümü sonraki çocuğun hesabına yazılmaz', async ({ page, context }) => {
    await ac(page, { ayse: AYSE });
    await misafir(page); await bolumBitti(page, 5000); await jetonOlur(page, 55);
    await page.evaluate(() => { const q = JSON.parse(localStorage.getItem('bilnet_score_queue')); q.push({ gameId: 'tetris', score: 900, stats: {}, ts: Date.now() + 1000 }); localStorage.setItem('bilnet_score_queue', JSON.stringify(q)); });
    await page.close();
    const yeni = await context.newPage();
    await yeni.goto('/'); await gir(yeni, 'ayse');
    await jetonOlur(yeni, 215);
    await bulutOlur(yeni, 'ayse', { jeton: 215, anahtar: 'bilnet_meta' }, 'misafirin puan kuyruğu ve labirent kaydı hesaba girmez');
});

test('başka cihazda kazanılıp sayılmamış puan bir kez sayılır, yenileyince iki kez değil', async ({ page }) => {
    const kuyruk = JSON.stringify([{ gameId: 'tetris', score: 300, stats: {}, ts: Date.now() - 60000 }]);
    await ac(page, { can: { gameSaves: { ...CAN.gameSaves, bilnet_score_queue: kuyruk } } });
    await gir(page, 'can'); await jetonOlur(page, 48);
    await bulutOlur(page, 'can', { jeton: 48 });
    await page.reload(); await jetonOlur(page, 48);
    await expect.poll(() => page.evaluate(() => Auth.getMode())).toBe('google');
    await jetonOlur(page, 48);
});

test('yenileme: hesap da misafir de kaldığı yerden sürer; yeni sekmede misafir sıfırdan başlar', async ({ page, context }) => {
    await ac(page, { ayse: AYSE });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await bolumBitti(page, 420); await bulutOlur(page, 'ayse', { jeton: 219 });
    // Son kazanılan buluta yetişmemiş olsun (bağlantı koptu): aynı hesabın yereldeki kaydı ileridedir, geri gitmez
    await page.evaluate((m) => { const b = JSON.parse(localStorage.getItem('test_bulut')); b.ayse.gameSaves.bilnet_meta = JSON.stringify({ ...JSON.parse(b.ayse.gameSaves.bilnet_meta), coins: m }); localStorage.setItem('test_bulut', JSON.stringify(b)); }, 215);
    await page.addInitScript(() => localStorage.setItem('test_beklet', '1'));   // yanıt gelene dek yazım yok
    await page.evaluate(() => { window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); });
    await page.reload(); await jetonOlur(page, 219);
    await page.evaluate(() => localStorage.removeItem('test_beklet'));
    await bulutOlur(page, 'ayse', { jeton: 219, seri: 3, rozet: 2 });
    await jetonOlur(page, 219);

    const m = await context.browser().newContext(); await m.addInitScript(sahteFirebase);
    await m.route(/gstatic\.com|firebasedatabase|firebaseio/, (r) => r.abort());
    const p = await m.newPage(); await p.goto(new URL('/', page.url()).href);
    await misafir(p); await bolumBitti(p, 400); await jetonOlur(p, 9);
    await p.reload(); await jetonOlur(p, 9, 'misafir yenileyince jetonu durur');
    const q = await m.newPage(); await q.goto(new URL('/', page.url()).href); await misafir(q); await jetonOlur(q, 5, 'yeni sekme yeni giriş');
    await m.close();
});

test('yavaş bağlantı: bulut inmeden kapanan sayfa buluttakini ezmez; geç gelen yanıt sonraki çocuğa karışmaz', async ({ page }) => {
    await ac(page, { ayse: AYSE, can: CAN });
    await page.evaluate(() => localStorage.setItem('test_beklet', '1'));
    await gir(page, 'ayse');
    await page.waitForTimeout(300); await gizlen(page);
    expect(await buluttaki(page, 'ayse'), 'boş yerel kayıt buluta yazılmadı').toMatchObject({ jeton: 200, seri: 2, rozet: 2 });
    await page.evaluate(() => Auth.signOut()); await gir(page, 'can');
    await page.evaluate(() => localStorage.removeItem('test_beklet'));
    await jetonOlur(page, 45); await bulutOlur(page, 'can', { jeton: 45, seri: 2, rozet: 1 });
    expect(await buluttaki(page, 'ayse')).toMatchObject({ jeton: 200 });
});

test('kayıtlar okunamazsa buluta yazılmaz: ne varsa durur', async ({ page }) => {
    await ac(page, { ayse: AYSE });
    await page.evaluate(() => localStorage.setItem('test_okunamaz', 'gameSaves'));
    await gir(page, 'ayse'); await expect(page.locator('#hub')).toBeVisible();
    await bolumBitti(page, 420); await page.waitForTimeout(1300); await gizlen(page);
    expect(await buluttaki(page, 'ayse')).toMatchObject({ jeton: 200, seri: 2, rozet: 2, anahtar: 'bilnet_meta' });
    await page.evaluate(() => localStorage.removeItem('test_okunamaz'));
    await page.reload(); await jetonOlur(page, 219, 'okununca hesabın jetonu + bu cihazda bekleyen puan');
});

test('iki sekme: birinde çıkış yapılınca öteki sekme hesabın kayıtlarını buluttan silmez', async ({ page, context }) => {
    await ac(page, { ayse: AYSE });
    await gir(page, 'ayse'); await jetonOlur(page, 215);
    await bolumBitti(page, 420); await bulutOlur(page, 'ayse', { jeton: 219 });
    const iki = await context.newPage(); await iki.goto('/'); await jetonOlur(iki, 219);
    await cik(iki);                                                      // ilk sekmenin haberi henüz yok
    await page.waitForTimeout(1400); await gizlen(page);
    expect(await buluttaki(iki, 'ayse')).toMatchObject({ jeton: 219, seri: 3, rozet: 2, anahtar: 'bilnet_meta,bilnet_score_queue,labirent_stats' });
    await page.evaluate(() => /** @type {any} */ (window).__haber());
    await expect(page.locator('#login-screen')).toBeVisible();
    await misafir(iki); await bolumBitti(iki, 400);
    await page.waitForTimeout(300); await jetonOlur(iki, 9, 'öteki sekmenin belleğindeki jeton misafire yazılmaz');
});
