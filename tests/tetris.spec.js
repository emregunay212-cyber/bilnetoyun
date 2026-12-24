/* ============================================
   Tetris — Dokuma Atölyesi (js/games/tetris*.js)
   Baştan sona klavyeyle ve dokunarak; his (basılı tutma, kilit, çift bırakma), hareketler ve iki parmak, sıranın kilime uçması,
   kazanıldığı anda tek kayıt, eski kayıt, mola her aşamada, dokuz ekranda yerleşim, resimsiz oyun, skor listesi (sahte veritabanı).
   Dört soru türü küçük telefonda kaydırmadan sığar; Boşluk'a basmayı sürdüren çocuk soruyu görmeden yanıtlamaz.
   Kural, siparişler, zorluk ve sorular: tests/tetris-motor.mjs. Canlı veritabanına hiç gidilmez.
   Zamana bağlı testler sahte saatle ilerler (gec): yavaş bilgisayarda da aynı kareyi ölçer.
   ============================================ */
'use strict';

/* global Tetris, Progress, App */
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const M = require('../js/games/tetris-motor.js');

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{25A0}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{FE0F}]/u;

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['tetris']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await context.routeWebSocket(/firebaseio\.com|firebasedatabase\.app/, (ws) => ws.close());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /tetris|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
        expect.soft(await page.evaluate(() => (typeof Tetris === 'undefined' ? '' : document.querySelector('#game-area').innerText)), 'emoji ya da ok yazı işareti yok').not.toMatch(EMOJI);
    }, { auto: true }],
});

const bak = (page) => page.evaluate(() => { const b = Tetris.bak(); return { ...b, yer: b.yer && { k: b.yer.k, T: b.yer.T, dik: b.yer.dik }, kayit: JSON.parse(JSON.stringify(b.kayit)) }; });
const gec = (page, ms) => page.clock.runFor(ms);
const tahta = (b) => JSON.stringify([b.D.G, b.D.parca, b.D.sira, b.D.sayi]);
const kayitli = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tetris_ilerleme') || 'null'));
/** İlk n siparişi bitmiş kayıt; ipuçları gösterilmiş sayılır. */
const ilerleme = (n, ek = {}) => ({ v: 1, s: Object.fromEntries(M.SIPARIS.slice(0, n).map((s) => [s.no, 3])), p: {}, d: {}, ogr: { kaydir: 1, cevir: 1, sepet: 1 }, ...ek });

/** kayit: tetris_ilerleme (nesne ya da ham metin). Hub'a yazılan yıldızlar window.__y'de birikir. */
async function ac(page, { kayit, best, saat = true, hub } = {}) {
    if (saat) await page.clock.install();
    await page.addInitScript(([k, b, h]) => {
        window.__y = [];
        // Torba sabit tohumla gelir: rastgele torbada robot 1-4'te %8 olasılıkla düğüm çözdürüp 2 yıldız alıyordu (rastgele oyunları tests/tetris-motor.mjs dener). Sorular rastgele kalır.
        let motor; Object.defineProperty(window, 'TetrisMotor', { configurable: true, get: () => motor, set: (m) => { const yeni = m.yeni; m.yeni = (a) => yeni({ tohum: 2, ...a }); motor = m; } });
        addEventListener('DOMContentLoaded', () => { const f = Progress.setLevelStars; Progress.setLevelStars = function (...a) { window.__y.push(a.join(' ')); return f.apply(this, a); }; });
        if (sessionStorage.getItem('__tohum')) return;
        sessionStorage.setItem('__tohum', '1');
        if (k) localStorage.setItem('tetris_ilerleme', k);
        if (b) localStorage.setItem('tetris-best', b);
        if (h) { const p = JSON.parse(localStorage.getItem('oyun_bahcesi_progress')); p.games.tetris = h; localStorage.setItem('oyun_bahcesi_progress', JSON.stringify(p)); }
    }, [kayit && (typeof kayit === 'string' ? kayit : JSON.stringify(kayit)), best, hub]);
    await page.goto('/?oyun=tetris');
    await page.waitForSelector('.tt-basla');
    if (saat) await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1500)));
}
async function siparis(page, no, ek = {}) {
    await ac(page, { kayit: ilerleme(M.sirasi(no), ek.kayit), ...ek.ac });
    await page.locator(`[data-no="${no}"]`).click();
    expect((await bak(page)).no).toBe(no);
    if (!(ek.ac && ek.ac.saat === false)) await gec(page, 60);
}

// ---------------------------------------------------------------- oynayan robot (motorun gördüğünü görür, gerçek girişle koyar)
function enIyi(D) {
    const G = D.G.map((r) => [...r].map((c) => c !== '.'));
    const olur = (h, yon, x, y) => M.HUCRE[h][yon].every((c) => { const X = x + c.x, Y = y + c.y; return X >= 0 && X < D.W && Y < D.H && (Y < 0 || !G[Y][X]); });
    let iyi = null;
    for (let yon = 0; yon < 4; yon++) for (let x = -2; x < D.W; x++) {
        let y = D.parca.y;
        if (!olur(D.parca.h, yon, x, y)) continue;
        while (olur(D.parca.h, yon, x, y + 1)) y++;
        const g = G.map((r) => r.slice());
        M.HUCRE[D.parca.h][yon].forEach((c) => { if (y + c.y >= 0) g[y + c.y][x + c.x] = true; });
        const kal = g.filter((r) => !r.every(Boolean)), dolan = D.H - kal.length;
        while (kal.length < D.H) kal.unshift(new Array(D.W).fill(false));
        let boy = 0, delik = 0, puruz = 0, once = null;
        for (let c = 0; c < D.W; c++) { const u = kal.findIndex((r) => r[c]), b = u < 0 ? 0 : D.H - u; if (u >= 0) for (let r = u; r < D.H; r++) if (!kal[r][c]) delik++; boy += b; if (once !== null) puruz += Math.abs(b - once); once = b; }
        const p = -0.51 * boy + 0.76 * dolan - 0.9 * delik - 0.18 * puruz;
        if (!iyi || p > iyi.p) iyi = { p, yon, x };
    }
    return iyi;
}
const TUS = { sol: 'ArrowLeft', sag: 'ArrowRight', cevir: 'ArrowUp', birak: 'Space', sepet: 'c' };
const klavye = (page) => (k) => page.keyboard.press(TUS[k]);
const dugmeler = (page) => (k) => (k === 'sepet' ? page.locator('.tt-sepet') : page.locator(`[data-ad="${k}"]`)).tap();
async function koy(page, bas) {
    const b = await bak(page);
    if (!b.D.parca || b.D.bitti) return b;
    const h = enIyi(b.D);
    for (let i = (h.yon - b.D.parca.yon + 4) % 4; i > 0; i--) await bas('cevir');
    for (let i = 0; i < 12; i++) { const q = await bak(page); if (!q.D.parca || q.D.sayi !== b.D.sayi || q.D.parca.x === h.x) break; await bas(q.D.parca.x < h.x ? 'sag' : 'sol'); }
    await bas('birak');
    return bak(page);
}
/** Siparişi bitirir; son sıra dolduğu andaki durumu döndürür (kutlama henüz başlamamıştır). */
async function bitir(page, bas) {
    for (let i = 0; i < 260; i++) { const b = await koy(page, bas); if (b.D.bitti) return b; await gec(page, 520); }
    throw new Error('sipariş bitmedi');
}
/** Soru gelir; açıldıktan sonraki ilk 600 ms'de yanıt alınmaz. */
async function soruyaKadar(page) { for (let i = 0; i < 12; i++) { await gec(page, 300); const b = await bak(page); if (b.soru) { await gec(page, 700); return b.soru; } } throw new Error('soru gelmedi'); }

test('menü: yirmi kilim, yalnız sıradaki açık; Enter sıradaki siparişi başlatır, odak oyundadır', async ({ page }) => {
    await ac(page);
    await expect(page.locator('.tt-kilim')).toHaveCount(20);
    await expect(page.locator('.tt-kilim.kilitli')).toHaveCount(19);
    await page.locator('[data-no="1-2"]').click();
    expect((await bak(page)).ekran, 'kilitli kilim açılmaz').toBe('menu');
    expect(await page.locator('.tt-kap').innerText()).not.toMatch(EMOJI);
    await page.locator('.tt-basla').focus();
    await page.keyboard.press('Enter');
    expect((await bak(page)).no).toBe('1-1');
    await page.keyboard.press('ArrowLeft');
    const b = await bak(page);
    expect(b.D.parca.x, 'ilk ok tuşu yamayı kaydırır').toBe(1);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('menüde oklar kilimler arasında gezer; Enter seçili kilimi açar', async ({ page }) => {
    await ac(page, { kayit: ilerleme(5) });
    await page.locator('[data-no="1-1"]').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('[data-no="1-3"]')).toBeFocused();
    await page.keyboard.press('Enter');
    expect((await bak(page)).no).toBe('1-3');
});

/** 1-1 → soru → 1-2 → soru → 1-3; ilk iki siparişte ipuçlarını izler, hiçbir pencere açılmaz. */
async function bastanSona(page, bas) {
    test.slow();
    await ac(page);
    await page.locator('.tt-basla').click();
    await gec(page, 100);
    for (let i = 0; i < 40; i++) { const b = await bak(page); if (!b.ipucu) { if (b.D.sira) break; await gec(page, 200); continue; } await bas(b.ipucu); await gec(page, 120); }
    let b = await bak(page);
    expect(b.D.sira, 'üç kare yama iki sıra doldurur').toBe(2);
    expect(b.kayit.ogr.kaydir).toBe(1);
    await bitir(page, bas);
    expect((await kayitli(page)).s['1-1'], 'yıldız son sıra dolduğu anda yazılı').toBe(3);
    let q = await soruyaKadar(page);
    await page.locator('.tt-sik').nth(q.sik.indexOf(q.dogru)).click();
    expect((await kayitli(page)).p['1-1'], 'bilince altın püskül').toBe(1);
    await expect(page.locator('.tt-soru-soz')).toHaveText('Bildin! Kilimine altın püskül taktık.');
    await page.locator('.tt-gec').click();
    await gec(page, 100);
    expect((await bak(page)).no).toBe('1-2');
    for (let i = 0; i < 12; i++) { b = await bak(page); if (!b.ipucu) break; await bas(b.ipucu); await gec(page, 100); }
    b = await bak(page);
    expect(b.D.sira, 'dikilen uzun yama boşluğu doldurur').toBeGreaterThan(0);
    expect(b.kayit.ogr.cevir).toBe(1);
    await gec(page, 600);
    await bitir(page, bas);
    q = await soruyaKadar(page);
    await page.locator('.tt-sik').nth(q.sik.findIndex((s) => s !== q.dogru)).click();
    await expect(page.locator('.tt-soru-soz')).toHaveText(q.neden);
    await expect(page.locator('.tt-sik.dogru')).toHaveCount(1);
    await gec(page, 6400);                               // yanlışta da kendiliğinden sürer
    b = await bak(page);
    expect(b.no).toBe('1-3');
    expect(b.kayit.p['1-2'], 'bilemeyen püskül almaz').toBeUndefined();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect(await page.evaluate(() => window.__y)).toEqual(['tetris 2 1']);        // Minik tezgâh rafı: 6 yıldız = 1
}
test('baştan sona klavyeyle: 1-1, soru, 1-2, soru, 1-3', async ({ page }) => { await bastanSona(page, klavye(page)); });

test.describe('dokunmatik', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    test('baştan sona düğmelerle: 1-1, soru, 1-2, soru, 1-3', async ({ page }) => { await bastanSona(page, dugmeler(page)); });

    /** Gerçek dokunuş: Chromium'da CDP, WebKit'te aynı sırayla işaretçi olayları. */
    async function parmaklar(page, browserName) {
        const P = new Map();
        if (browserName === 'chromium') {
            const cdp = await page.context().newCDPSession(page), yolla = (type, L = [...P]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: L.map(([id, [x, y]]) => ({ id, x, y })) });
            return { bas: (id, x, y) => { P.set(id, [x, y]); return yolla('touchStart'); }, git: (id, x, y) => { P.set(id, [x, y]); return yolla('touchMove'); }, kalk: (id) => { const q = P.get(id); P.delete(id); return yolla('touchEnd', P.size ? [[id, q]] : []); } };      // touchEnd'de kalkan parmak yazılır
        }
        const yolla = (tur, id, x, y) => page.evaluate(([t, i, X, Y]) => { const e = document.elementFromPoint(X, Y); (t === 'pointerdown' ? e : (window.__h = window.__h || {})[i] || e).dispatchEvent(new PointerEvent(t, { pointerId: i + 10, pointerType: 'touch', isPrimary: i === 0, bubbles: true, cancelable: true, clientX: X, clientY: Y })); if (t === 'pointerdown') (window.__h = window.__h || {})[i] = e; }, [tur, id, x, y]);
        return { bas: (id, x, y) => { P.set(id, [x, y]); return yolla('pointerdown', id, x, y); }, git: (id, x, y) => { P.set(id, [x, y]); return yolla('pointermove', id, x, y); }, kalk: (id) => { const q = P.get(id); P.delete(id); return yolla('pointerup', id, ...q); } };
    }
    for (const duran of [false, true]) {
        test(`hareketler: sürükle, dokun, yavaş indir, fiske${duran ? ' (öteki parmak ekranda dururken)' : ''}`, async ({ page, browserName }) => {
            await siparis(page, '2-1', { ac: { saat: false } });
            const F = await parmaklar(page, browserName), { yer } = await bak(page), a = Math.max(yer.k, 24), alan = await page.locator('.tt-kap').boundingBox();
            const X = alan.x + yer.T.x + 60, Y = alan.y + yer.T.y + yer.T.h * 0.5;
            if (duran) { await F.bas(5, alan.x + alan.width - 12, alan.y + alan.height * 0.72); await page.waitForTimeout(350); }
            const yeni = async () => { await expect.poll(async () => !!(await bak(page)).D.parca).toBe(true); return (await bak(page)).D; };
            const kaydir = async (x0, y0, dx, dy, adim, bekle) => { await F.bas(1, x0, y0); for (let i = 1; i <= adim; i++) { await F.git(1, x0 + dx * i / adim, y0 + dy * i / adim); if (bekle) await page.waitForTimeout(bekle); } await F.kalk(1); };
            // yana sürükleme: üç kare sağa
            let D = await yeni(); const x0 = D.parca.x;
            for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
            const sol = (await yeni()).parca.x;
            expect(sol).toBeLessThanOrEqual(x0);
            await kaydir(X, Y, a * 2.7, 0, 9, 20);
            D = (await bak(page)).D;
            expect(D.parca.x, 'sürükleme üç kare sağa götürür').toBe(sol + 3);
            // dokunma: bir kez çevirir (O dönmez: başka yama gelene dek bırak)
            for (let i = 0; i < 4 && (await yeni()).parca.h === 'O'; i++) await page.keyboard.press('Space');
            D = await yeni(); const once = D.parca.yon, sayi = D.sayi;
            await F.bas(1, X, Y); await F.kalk(1);
            D = (await bak(page)).D;
            expect([D.sayi, D.parca.yon], 'dokunma bir kez çevirir').toEqual([sayi, (once + 1) % 4]);
            // parmak 13 px kaysa da dokunuştur; yama yana gitmez
            const xd = D.parca.x;
            await F.bas(1, X, Y); await F.git(1, X + 3, Y + 7); await F.git(1, X + 5, Y + 12); await F.kalk(1);
            D = (await bak(page)).D;
            expect([D.sayi, D.parca.yon, D.parca.x], 'biraz kayan dokunuş da çevirir').toEqual([sayi, (once + 2) % 4, xd]);
            // küçük çocuğun yavaş dokunuşu da çevirir, uzun duran parmak çevirmez
            for (const [sure, n] of [[300, 3], [650, 3]]) {
                await F.bas(1, X, Y); await page.waitForTimeout(sure); await F.kalk(1);
                D = (await bak(page)).D;
                expect([D.sayi, D.parca.yon], sure + ' ms dokunuş').toEqual([sayi, (once + n) % 4]);
            }
            // yavaş aşağı sürükleme indirir ama bırakmaz
            const y0 = D.parca.y;
            await kaydir(X, Y - 60, 0, yer.k * 3.4, 12, 45);
            D = (await bak(page)).D;
            expect(D.sayi, 'yavaş sürükleme bırakmaz').toBe(sayi);
            expect(D.parca.y - y0).toBeGreaterThanOrEqual(3);
            // aşağı fiske: bir kez bırakır
            await kaydir(X, Y - 80, 4, 170, 3, 0);
            await expect.poll(async () => (await bak(page)).D.sayi).toBe(sayi + 1);
            await page.waitForTimeout(250);
            expect((await bak(page)).D.sayi, 'fiske tek yama bırakır').toBe(sayi + 1);
            // yukarı fiske: sepet (2-1'de sepet açık)
            const h = (await yeni()).parca.h;
            await kaydir(X, Y + 80, 4, -170, 3, 0);
            await expect.poll(async () => (await bak(page)).D.sepet).toBe(h);
            if (duran) { const D1 = (await yeni()), t = [D1.parca.yon, D1.sayi]; await F.kalk(5); const D2 = (await bak(page)).D; expect([D2.parca.yon, D2.sayi], 'duran parmağın kalkması dokunuş sayılmaz').toEqual(t); }
        });
    }

    test('simgeler inerken düğmeler boş kare durmaz: ne işe yaradıkları yazar, resim gelince yazı kalkar', async ({ page }) => {
        let birak; const kapi = new Promise((r) => { birak = r; });
        await ac(page, { kayit: ilerleme(1) });
        await page.route(/assets\/images\/oyun\//, async (r) => { await kapi; await r.continue().catch(() => {}); });     // menü açıldıktan sonra: yoksa sayfanın kendi "load"u da bekler
        await page.locator('[data-no="1-1"]').click();
        await gec(page, 60);
        const sol = page.locator('[data-ad="sol"]'), sozler = ['sol', 'sag', 'asagi'].map((a) => page.locator('[data-ad="' + a + '"] .tt-soz'));
        await expect(sol).toBeVisible();                                                     // düğmeler gerçekten ekranda: yoksa aşağıdaki denetim boşa geçer
        for (const [i, soz] of ['Sol', 'Sağ', 'İndir'].entries()) { await expect(sozler[i]).toBeVisible(); await expect(sozler[i]).toHaveText(soz); }
        await expect(page.locator('.tt-mola .tt-dur')).toBeVisible();
        birak();
        await expect(page.locator('.tt-ikon.bekler')).toHaveCount(0);
        for (const s of sozler) await expect(s).toBeHidden();
        await expect(sol.locator('img')).toBeVisible();
        await expect(page.locator('.tt-mola .tt-dur')).toBeHidden();
    });

    test('düğme basılıyken öteki düğme çalışır; parmak düğmeden kayınca kaydırma takılı kalmaz', async ({ page, browserName }) => {
        await siparis(page, '2-1');
        const F = await parmaklar(page, browserName), yer = async (ad) => { const b = await page.locator(`[data-ad="${ad}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
        const sag = await yer('sag'), cevir = await yer('cevir');
        let b = await bak(page); const yon = b.D.parca.yon, o = b.D.parca.h === 'O';
        await F.bas(1, ...sag); await gec(page, 700);
        await F.bas(2, ...cevir); await F.kalk(2);
        b = await bak(page);
        expect(Math.max(...M.HUCRE[b.D.parca.h][b.D.parca.yon].map((c) => c.x)) + b.D.parca.x, 'basılı düğme yamayı duvara götürür').toBeGreaterThanOrEqual(b.D.W - 2);
        if (!o) expect(b.D.parca.yon).toBe((yon + 1) % 4);
        await F.kalk(1);
        await page.locator('[data-ad="sol"]').tap();
        const x = (await bak(page)).D.parca.x;
        await gec(page, 500);
        expect((await bak(page)).D.parca.x, 'bırakılınca kaymaz').toBe(x);
    });
});

test('his: basılı aşağı ok saniyede 25 sıra iner, sonraki yamaya geçmez; çift boşluk iki yama düşürmez', async ({ page }) => {
    await siparis(page, '2-1');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
    const y0 = (await bak(page)).D.parca.y;
    await page.keyboard.down('ArrowDown');
    for (let i = 0; i < 12; i++) { await gec(page, 33); await page.keyboard.down('ArrowDown'); }       // işletim sisteminin tekrar olayları
    let b = await bak(page);
    expect(b.D.parca.y - y0, '400 ms').toBeGreaterThanOrEqual(8);
    for (let i = 0; i < 60 && b.D.sayi === 1; i++) { await gec(page, 50); b = await bak(page); }
    expect(b.D.sayi).toBe(2);
    const y1 = b.D.parca.y;
    await gec(page, 300);
    expect((await bak(page)).D.parca.y - y1, 'tuş basılı kalsa da sonraki yama yavaş iner').toBeLessThanOrEqual(1);
    await page.keyboard.up('ArrowDown');
    const s = (await bak(page)).D.sayi;
    await page.keyboard.press('Space'); await gec(page, 60); await page.keyboard.press('Space');
    await gec(page, 60);
    expect((await bak(page)).D.sayi, 'çift dokunuş tek yama').toBe(s + 1);
});

test('his: basılı ok duvara götürür; pencere odağı gidince kendi kendine kaymaz', async ({ page }) => {
    await siparis(page, '2-1');
    await page.keyboard.down('ArrowLeft'); await gec(page, 1000);
    let p = (await bak(page)).D.parca;
    expect(Math.min(...M.HUCRE[p.h][p.yon].map((c) => c.x)) + p.x).toBe(0);
    await page.keyboard.down('ArrowRight'); await gec(page, 40);
    p = (await bak(page)).D.parca;
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    let b = await bak(page);
    expect(b.mola, 'odak gidince mola').toBe('kart');
    await page.keyboard.press('Enter');
    await gec(page, 2300);
    b = await bak(page);
    expect([b.mola, b.D.parca.x]).toEqual(['', p.x]);
    await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowRight');
});

test('sıra dolunca önce dokunur, sonra uçup kilime eklenir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await ac(page);
    await page.locator('.tt-basla').click();
    let b;
    for (let i = 0; i < 40; i++) { b = await bak(page); if (b.D.sira) break; await klavye(page)(b.ipucu || 'birak'); if (!(await bak(page)).D.sira) await gec(page, 100); }
    expect((await bak(page)).D.sira).toBe(2);
    for (const ms of [100, 200]) { await gec(page, ms); b = await bak(page); expect([b.S.mekik, b.S.kilimN, b.D.asama], ms + '. ms: sıralar tezgâhta dokunuyor').toEqual([2, 0, 'sil']); }
    await gec(page, 260);
    expect((await bak(page)).S.ucan, 'sıralar uçuyor').toBeGreaterThan(0);
    await gec(page, 520);
    b = await bak(page);
    expect([b.S.kilimN, b.S.ucan, b.S.mekik]).toEqual([2, 0, 0]);
});

test('kayıt: son sıra dolduğu anda yazılır, bir kez; çıkınca durur', async ({ page }) => {
    await siparis(page, '1-4', { kayit: {} });
    await bitir(page, klavye(page));
    expect((await kayitli(page)).s['1-4']).toBe(3);
    expect(await page.evaluate(() => window.__y)).toEqual(['tetris 2 3']);                       // raf 12 yıldız = 3
    await page.evaluate(() => App.goHome ? App.goHome() : document.querySelector('#game-home').click());
    await gec(page, 4000);
    expect(await page.evaluate(() => window.__y), 'çıkınca ikinci kez yazılmaz').toEqual(['tetris 2 3']);
    expect((await kayitli(page)).son).toBe('1-4');
});

test('duvar tamam: usta sözü, tek büyük düğme Serbest Dokuma açar; bitmiş kilim yeniden dokunur', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await ac(page, { kayit: ilerleme(20), best: '900' });
    await expect(page.locator('.tt-baslik')).toContainText('Atölyenin ustası sensin!');
    await expect(page.locator('.tt-serbest')).toBeHidden();
    await expect(page.locator('.tt-basla')).toContainText('Serbest Dokuma');
    const g = await page.evaluate(() => { const b = document.querySelector('.tt-basla').getBoundingClientRect(), k = document.querySelector('.tt-kap').getBoundingClientRect(); return [b.width / k.width, b.right <= k.right, b.bottom <= k.bottom]; });
    expect(g[0]).toBeGreaterThan(0.8); expect(g.slice(1)).toEqual([true, true]);
    await page.locator('.tt-basla').focus();
    for (const t of ['ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(t);        // gizli düğmeye odak gitmez
    expect(await page.evaluate(() => document.activeElement.getBoundingClientRect().width)).toBeGreaterThan(0);
    await page.locator('.tt-basla').click();
    expect((await bak(page)).no).toBe('serbest');
    await page.keyboard.press('p');
    await page.locator('.tt-mola-perde .tt-dugme', { hasText: 'Menü' }).click();
    await page.locator('[data-no="2-1"]').click();
    expect((await bak(page)).no).toBe('2-1');
});

test('eski kayıt: rekor ve Serbest yıldızları durur; rekor geçildiği anda yazılır', async ({ page }) => {
    await ac(page, { best: '4321', hub: { levels: { 1: { stars: 2 } }, totalStars: 2 } });
    await expect(page.locator('.tt-serbest')).toContainText('Rekorun: 4321');
    await page.locator('.tt-serbest').click();
    await gec(page, 60);
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => localStorage.getItem('tetris-best')), 'küçük puan rekoru ezmez').toBe('4321');
    expect(await page.evaluate(() => Progress.getLevelStars('tetris', 1))).toBe(2);
    await page.evaluate(() => localStorage.setItem('tetris-best', '5'));
    await page.reload();
    await page.waitForSelector('.tt-serbest');
    await page.locator('.tt-serbest').click();
    await gec(page, 60);
    await page.keyboard.press('Space');
    const b = await bak(page);
    expect(b.D.puan).toBeGreaterThan(5);
    expect(await page.evaluate(() => localStorage.getItem('tetris-best'))).toBe(String(b.D.puan));
});

test('bozuk ilerleme kaydıyla oyun açılır', async ({ page }) => {
    await ac(page, { kayit: '{"v":1,"s":{"1-1":"x","9-9":3},"p":7', best: 'abc' });
    await expect(page.locator('.tt-kilim:not(.kilitli)')).toHaveCount(1);
    await page.locator('.tt-basla').click();
    expect((await bak(page)).no).toBe('1-1');
});

test('mola: P, düğme, gizlenen sekme, dönen ekran; oyunda, sayımda, uçuşta ve soruda; tahta kıpırdamaz', async ({ page }) => {
    test.slow();
    await siparis(page, '1-1', { ac: { kayit: ilerleme(0) } });
    await page.keyboard.press('Space'); await gec(page, 100);
    const once = tahta(await bak(page));
    await page.keyboard.press('p');
    await expect(page.locator('.tt-mola-perde h2')).toHaveText('Mola');
    await gec(page, 4000);
    expect(tahta(await bak(page)), 'molada zaman durur').toBe(once);
    for (const k of ['Space', 'ArrowLeft', 'c']) { if (k !== 'Space') await page.keyboard.press(k); }
    expect(tahta(await bak(page))).toBe(once);
    await page.locator('.tt-mola-perde .tt-ana').click();
    await gec(page, 700);
    let b = await bak(page);
    expect(b.mola, 'dönüşte sayım').toBe('say');
    // sayım sırasında sekme gizlenir
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    b = await bak(page);
    expect([b.mola, tahta(b)]).toEqual(['kart', once]);
    await page.evaluate(() => { delete document.hidden; });
    await page.keyboard.press('p');
    await gec(page, 1900);
    expect((await bak(page)).mola).toBe('');
    // ekran döner
    await page.setViewportSize({ width: 600, height: 900 });
    await expect.poll(async () => { await gec(page, 50); return (await bak(page)).mola; }).toBe('kart');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.keyboard.press('p'); await gec(page, 1900);
    // kilim kutlanırken: mola, dönüş, soru
    await bitir(page, klavye(page));
    await gec(page, 300);
    await page.locator('.tt-mola').click();
    await gec(page, 5000);
    b = await bak(page);
    expect([b.mola, b.soru]).toEqual(['kart', null]);
    await page.locator('.tt-mola-perde .tt-ana').click();
    const q = await soruyaKadar(page);
    await page.locator('.tt-sik').nth(q.sik.indexOf(q.dogru)).click();
    await page.keyboard.press('p');
    await gec(page, 9000);
    b = await bak(page);
    expect([b.no, b.mola], 'sorudan sonraki geçiş de molada durur').toEqual(['1-1', 'kart']);
    await page.keyboard.press('p'); await gec(page, 2300);
    expect((await bak(page)).no).toBe('1-2');
});

test('tezgâh dolunca düğüm çözülür, sıralar durur; üçüncüde "Bir daha dene" (844×390)', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await siparis(page, '1-3');
    let b, n = 0;
    const doldur = async (hedef) => { for (let i = 0; i < 40; i++) { b = await bak(page); if (b.D.dugum >= hedef || b.D.bitti) return; await page.keyboard.press('Space'); await gec(page, 200); } };
    for (n = 1; n <= 2; n++) { await doldur(n); expect(b.D.dugum).toBe(n); await expect(page.locator('.tt-bildirim')).toHaveText('Düğümü çözdük! Kilimin duruyor.'); await gec(page, 1400); expect((await bak(page)).D.G.join('')).toMatch(/^\.+$/); }
    await doldur(3); await gec(page, 1300);
    await expect(page.locator('.tt-karisti h2')).toHaveText('Tezgâh bu sefer çok karıştı.');
    for (const ad of ['Bir daha dene', 'Menü']) { const k = await page.locator('.tt-karisti .tt-dugme', { hasText: ad }).boundingBox(); expect(k.y).toBeGreaterThan(40); expect(k.y + k.height).toBeLessThanOrEqual(390); }
    expect((await kayitli(page)).d['1-3']).toBe(1);
    await page.keyboard.press('Enter');
    await gec(page, 60);
    b = await bak(page);
    expect([b.no, b.D.sira, b.D.dugum, b.yardim]).toEqual(['1-3', 0, 0, false]);
});

test('yarım kilim sorusu: üç ayrı yarı; doğrusu ayna eşidir, altın püskül takılır; 1 2 3 tuşları çalışır', async ({ page }) => {
    await siparis(page, '4-3');
    await bitir(page, klavye(page));
    const q = await soruyaKadar(page);
    expect(q.tur).toBe('yarim');
    await expect(page.locator('.tt-sik').first()).toHaveAttribute('aria-label', '1. kilim yarısı');
    const resim = await page.locator('.tt-sik canvas').evaluateAll((L) => L.map((c) => c.toDataURL()));
    expect(new Set(resim).size).toBe(3);
    expect(q.yarilar[q.dogru].map((r) => r.join(''))).toEqual(q.sol.map((r) => r.slice().reverse().join('')));
    await page.keyboard.press(String(q.sik.indexOf(q.dogru) + 1));
    expect((await kayitli(page)).p['4-3']).toBe(1);
    await expect(page.locator('.tt-puskullu')).toBeVisible();
});

test('Boşluk\'a basmayı sürdüren çocuk soruyu görmeden yanıtlamaz; eli durunca ilk basış geçer', async ({ page }) => {
    await siparis(page, '1-1', { ac: { kayit: ilerleme(0, { ogr: { kaydir: 1 } }) } });
    await bitir(page, klavye(page));
    let acik = 0;
    for (let i = 0; i < 60 && acik < 12; i++) { await page.keyboard.press('Space'); await gec(page, 180); const s = (await bak(page)).soru; if (s) { acik++; expect(s.secilen, acik + '. basış').toBeNull(); } }
    expect(acik).toBe(12);
    await expect(page.locator('.tt-soru-soz')).toHaveText('Oklarla seç, Boşluk tuşuna bas.');
    await gec(page, 700);
    await page.keyboard.press('Space');
    const s = (await bak(page)).soru;
    expect(s.secilen, 'durunca ilk basış seçer').toBe(s.sik[0]);
    await gec(page, 180); await page.keyboard.press('Space');
    expect((await bak(page)).no, 'açıklama okunmadan geçilmez').toBe('1-1');
    await gec(page, 700); await page.keyboard.press('Space'); await gec(page, 60);
    expect((await bak(page)).no).toBe('1-2');
});

test('dört soru türü: soru, açıklama ve "Sırada" düğmesi kısa telefonda ve basık pencerede kaydırmadan görünür', async ({ page }) => {
    test.slow();
    const BOY = [[320, 568], [360, 560], [360, 640], [375, 553], [320, 490], [1366, 625], [844, 390], [568, 330]], ARALIK = [0, 0.02, 0.05];
    const olc = () => page.evaluate(() => {
        const w = document.querySelector('.tt-pencere'), W = w.getBoundingClientRect(), kesik = [];
        for (const e of w.querySelectorAll('h2, .tt-soru-resim, .tt-sik, .tt-soru-soz, .tt-gec')) { const r = e.getBoundingClientRect(); if (r.top < W.top - 1 || r.bottom > Math.min(W.bottom, innerHeight) + 1 || r.left < W.left - 1 || r.right > W.right + 1) kesik.push(e.className || e.tagName); }
        return [w.scrollHeight - w.clientHeight > 1 ? 'kaydırma ' + (w.scrollHeight - w.clientHeight) : '', kesik.join(' '), document.querySelector('.tt-soru-resim').clientHeight >= 24 ? '' : 'resim küçük'];
    });
    for (const [no, tur] of [['1-1', 'oruntu'], ['2-1', 'ayna'], ['2-2', 'bosluk'], ['4-3', 'yarim']]) {
        await page.setViewportSize({ width: 390, height: 664 });
        if (no === '1-1') await ac(page, { kayit: ilerleme(20) }); else { await page.reload(); await page.waitForSelector('.tt-basla'); }
        await page.locator(`[data-no="${no}"]`).click(); await gec(page, 60);
        await bitir(page, klavye(page));
        const q = await soruyaKadar(page);
        expect(q.tur).toBe(tur);
        for (const yanit of [false, true]) {
            if (yanit) { await page.locator('.tt-sik').nth(q.sik.findIndex((s) => (s === q.dogru) === (no === '2-1'))).click(); await expect(page.locator('.tt-gec')).toBeVisible(); }      // birinde doğru (kilim resmi de çıkar), ötekilerde yanlış
            for (const [width, height] of BOY) {
                await page.setViewportSize({ width, height });
                for (const a of ARALIK) {
                    await page.evaluate((v) => { let e = document.getElementById('aralik'); if (!e) { e = document.createElement('style'); e.id = 'aralik'; document.head.append(e); } e.textContent = v ? `*{letter-spacing:${v}em !important}` : ''; dispatchEvent(new Event('resize')); }, a);
                    expect(await olc(), `${no} ${yanit ? 'yanıt' : 'soru'} ${width}×${height} aralık ${a}`).toEqual(['', '', '']);
                }
            }
        }
    }
});

test('ayna sorusunun yamaları gerçekten sağ-sol eş görünür; mor basamak bu yüzden sorulmaz', async ({ page }) => {
    await ac(page);
    await expect.poll(() => page.evaluate(() => window.TetrisCizim.tazele())).toBe(true);
    const fark = await page.evaluate(() => Object.fromEntries(window.TetrisMotor.HARF.map((h) => {
        const n = 64, d = window.TetrisCizim.kare(h, 15, n, 'kilim').getContext('2d').getImageData(0, 0, n, n).data; let t = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) t += Math.abs(d[(y * n + x) * 4 + k] - d[(y * n + n - 1 - x) * 4 + k]);
        return [h, t / (n * n * 3)];
    })));
    const es = M.ESMOTIF.map((h) => fark[h]), degil = M.HARF.filter((h) => !M.ESMOTIF.includes(h)).map((h) => fark[h]);
    expect(degil).toHaveLength(1);
    expect(Math.max(...es) * 2, JSON.stringify(fark)).toBeLessThan(Math.min(...degil));
});

test('menüde kilim adlarının noktaları ve kuyrukları kutusuna sığar (İlk kilim, Üç şerit)', async ({ page }) => {
    for (const [width, height] of [[768, 1024], [1366, 768], [1366, 625]]) {
        await page.setViewportSize({ width, height });
        if (width === 768) await ac(page, { kayit: ilerleme(9) }); else await gec(page, 100);
        const kesik = await page.locator('.tt-kilim-ad').evaluateAll((L) => L.map((e) => {
            const c = getComputedStyle(e), x = document.createElement('canvas').getContext('2d'); x.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
            const m = x.measureText(e.textContent), bas = (e.clientHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;      // yazı satırının tabanı
            return [e.textContent, bas - m.actualBoundingBoxAscent, e.clientHeight - bas - m.actualBoundingBoxDescent];
        }).filter((r) => r[1] < 0 || r[2] < 0));
        expect(kesik, `${width}×${height}`).toEqual([]);
    }
});

test('sepetteki yama "Sepet" yazısına binmez', async ({ page }) => {
    for (const [width, height] of [[320, 568], [390, 664], [844, 390], [568, 330]]) {
        await page.setViewportSize({ width, height });
        if (width === 320) await siparis(page, '2-1');
        for (const h of ['J', 'O', 'T']) {
            const o = await page.evaluate((h) => {
                // oyunun kendi yerleşimiyle, sepetinde istenen yama olan ikinci bir sahne çizilir
                const t = document.querySelector('.tt-tuval'), s = document.querySelector('.tt-sepet').getBoundingClientRect(), K = t.getBoundingClientRect(), o = t.width / t.clientWidth, sip = window.TetrisMotor.siparis('2-1');
                const D = window.TetrisMotor.yeni({ ...sip, tohum: 1 }), cv = document.createElement('canvas'), S = window.TetrisCizim.sahne(cv); D.sepet = h; S.kur(Tetris.bak().yer, D, sip.desen, 0); S.ciz();
                const say = (Y, b) => { const d = cv.getContext('2d').getImageData((s.left - K.left) * o, (s.top - K.top + Y) * o, s.width * o, b * o).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; };
                return { yazida: say(0, 23), altta: say(24, s.height - 24) };
            }, h);
            expect(o.yazida, `${width}×${height} ${h}`).toBe(0);
            expect(o.altta, `${width}×${height} ${h}`).toBeGreaterThan(200);
        }
    }
});

test('sepet: 1-3\'te yok, 1-4\'te öğretilir; yama başına bir kez', async ({ page }) => {
    await siparis(page, '1-3');
    await expect(page.locator('.tt-sepet')).toBeHidden();
    await siparis(page, '1-4', { ac: { kayit: ilerleme(3, { ogr: { kaydir: 1, cevir: 1 } }) } }).catch(() => {});
    await page.evaluate((k) => localStorage.setItem('tetris_ilerleme', k), JSON.stringify(ilerleme(3, { ogr: { kaydir: 1, cevir: 1 } })));
    await page.reload(); await page.waitForSelector('.tt-basla');
    await page.locator('.tt-basla').click(); await gec(page, 60);
    await page.keyboard.press('Space'); await gec(page, 200);
    await expect(page.locator('.tt-ipucu')).toContainText('Uymayan yamayı sepete koy');
    const h = (await bak(page)).D.parca.h;
    await page.keyboard.press('c'); await gec(page, 50);
    let b = await bak(page);
    expect([b.D.sepet, b.kayit.ogr.sepet, b.ipucu]).toEqual([h, 1, '']);
    await page.keyboard.press('c');
    expect((await bak(page)).D.sepet, 'aynı yamada ikinci kez değişmez').toBe(h);
});

// ---------------------------------------------------------------- yerleşim (plan tablosu: kare boyu 6 / 8 / 10 genişlik ve Serbest)
const EKRAN = [[1366, 768, 0, 41, 41, 33], [1366, 625, 0, 32, 32, 25], [1920, 945, 0, 52, 52, 41], [2560, 1300, 0, 64, 64, 59], [768, 1024, 1, 48, 48, 38], [390, 780, 1, 34, 25, 25], [360, 640, 1, 25, 23, 20], [320, 568, 1, 21, 20, 17], [844, 390, 1, 19, 19, 15], [568, 320, 1, 15, 15, 12]];
for (const [en, boy, dok, k6, k10, kS] of EKRAN) {
    test.describe(`${en}×${boy}`, () => {
        test.use({ viewport: { width: en, height: boy }, hasTouch: !!dok, isMobile: !!dok });
        test('yerleşim: kareler kare ve tablodaki boyda, tezgâhın üstünde hiçbir şey yok, taşma yok', async ({ page }) => {
            await ac(page, { kayit: ilerleme(19) });
            const olc = () => page.evaluate(() => {
                const kap = document.querySelector('.tt-kap'), K = kap.getBoundingClientRect(), y = Tetris.bak().yer, T = { l: K.left + y.T.x, t: K.top + y.T.y, r: K.left + y.T.x + y.T.w, b: K.top + y.T.y + y.T.h }, binen = [], kucuk = [], tasan = [];
                for (const e of kap.querySelectorAll('.tt-bilgi, .tt-sira-kart, .tt-sepet, .tt-mola, .tt-tus, .tt-tuslar')) {
                    const r = e.getBoundingClientRect(); if (!r.width) continue;
                    if (r.right > T.l + 0.5 && r.left < T.r - 0.5 && r.bottom > T.t + 0.5 && r.top < T.b - 0.5) binen.push(e.className);
                    if (r.left < K.left - 0.5 || r.top < K.top - 0.5 || r.right > K.right + 0.5 || r.bottom > K.bottom + 0.5) tasan.push(e.className);
                    if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 43.5) kucuk.push(e.className + ' ' + r.width + 'x' + r.height);
                }
                return { k: y.k, kare: [y.T.w / y.k, y.T.h / y.k], T: T.l >= K.left && T.t >= K.top && T.r <= K.right && T.b <= K.bottom, binen, kucuk, tasan, kaydirma: kap.scrollHeight - kap.clientHeight + kap.scrollWidth - kap.clientWidth };
            });
            for (const [no, k, W, H] of [['1-1', k6, 6, 16], ['5-3', k10, 10, 16], ['serbest', kS, 10, 20]]) {
                if (no === 'serbest') await page.locator('.tt-serbest').click(); else await page.locator(`[data-no="${no}"]`).click();
                await gec(page, 60);
                const o = await olc();
                expect(Math.abs(o.k - k), `${no}: kare ${o.k}, tabloda ${k}`).toBeLessThanOrEqual(1.5);
                expect({ ...o, k: 0, kare: o.kare.map(Math.round) }, no).toEqual({ k: 0, kare: [W, H], T: true, binen: [], kucuk: [], tasan: [], kaydirma: 0 });
                await page.keyboard.press('p');
                await page.locator('.tt-mola-perde .tt-dugme', { hasText: 'Menü' }).click();
            }
            const m = await page.evaluate(() => { const k = document.querySelector('.tt-kap').getBoundingClientRect(); return [...document.querySelectorAll('.tt-kilim, .tt-menu .tt-dugme')].filter((e) => { const r = e.getBoundingClientRect(); return r.width < 40 || r.height < 40 || r.bottom > k.bottom + 0.5 || r.right > k.right + 0.5 || r.left < k.left; }).length; });
            expect(m, 'menüde yirmi kilim ve iki düğme görünür, basılabilir').toBe(0);
        });
    });
}

test('resimler inmezse oyun düz renk ve kodla çizilen motifle biter; aynı adrese sürekli istek gitmez', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\/(tetris|ortak)\//, (r) => { if (/yama/.test(r.request().url())) istek++; return r.abort(); });
    await siparis(page, '1-1', { ac: { kayit: ilerleme(0, { ogr: { kaydir: 1 } }) } });
    await expect(page.locator('.tt-tuslar .tt-soz').first()).toBeVisible();
    expect(await page.locator('.tt-tuslar kbd').allInnerTexts()).toEqual(['Sol', 'Sağ', 'Üst', 'Alt', 'Boşluk', 'P']);
    await page.keyboard.press('Space'); await gec(page, 100);
    const renk = await page.evaluate(() => { const b = Tetris.bak(), c = document.querySelector('.tt-tuval'), o = c.width / c.clientWidth, y = b.yer, x = c.getContext('2d'), r = b.D.G.length - 1, s = new Set(); const i = [...b.D.G[r]].findIndex((q) => q !== '.'); const d = x.getImageData((y.T.x + i * y.k) * o, (y.T.y + (r - 2) * y.k) * o, y.k * o, y.k * o).data; for (let q = 0; q < d.length; q += 4) s.add((d[q] >> 5) + ',' + (d[q + 1] >> 5) + ',' + (d[q + 2] >> 5)); return s.size; });
    expect(renk, 'yama, motif ve dikiş renkleri ayrı').toBeGreaterThanOrEqual(3);
    await bitir(page, klavye(page));
    await soruyaKadar(page);
    await expect(page.locator('.tt-sik')).toHaveCount(3);
    expect(istek, 'yama sayfası birkaç kez istenir').toBeLessThanOrEqual(12);
});

test('uzun basınca tarayıcı menüsü açılmaz; ses hub ayarıyla çalar', async ({ page }) => {
    await page.addInitScript(() => { window.__ses = []; addEventListener('DOMContentLoaded', () => { const A = window.AudioManager || (0, eval)('typeof AudioManager === "undefined" ? null : AudioManager'); if (A) { const f = A.play; A.play = function (ad) { window.__ses.push(ad); return f.apply(this, arguments); }; } }); });
    await siparis(page, '1-1', { ac: { kayit: ilerleme(0) } });
    expect(await page.locator('.tt-kap').evaluate((e) => !e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(true);
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Space'); await gec(page, 100);
    const s = await page.evaluate(() => window.__ses);
    expect(s).toContain('pop');
    expect(s, 'hata sesi hiç çalmaz').not.toContain('error');
});

// ---------------------------------------------------------------- skor listesi
/** Sahte veritabanı: yalnız leaderboards/tetris; bütün istekler window.__db'de birikir. */
const sahteDb = (page, { hata } = {}) => page.addInitScript((h) => {
    const L = Array.from({ length: 23 }, (_, i) => ({ key: 'k' + i, v: { name: 'Çocuk ' + i, score: 5000 - i * 200, timestamp: i } }));
    window.__db = { baglanti: 0, yazilan: [] };
    const sonuc = (d) => ({ forEach: (f) => d.forEach((x) => { f({ key: x.key, val: () => x.v }); }), val: () => null });
    const sorgu = (yol, S) => ({
        orderByChild: () => sorgu(yol, S), limitToLast: (n) => sorgu(yol, { ...S, n }), startAfter: (v) => sorgu(yol, { ...S, v }), endAt: () => sorgu(yol, S), limitToFirst: () => sorgu(yol, S), on() {}, off() {}, set: async () => {}, update: async () => {},
        once: async () => { let d = yol === 'leaderboards/tetris' ? L.slice().sort((a, b) => a.v.score - b.v.score) : []; if (S.v !== undefined) d = d.filter((x) => x.v.score > S.v); return sonuc(S.n ? d.slice(-S.n) : d); },
        push: (v) => (h ? Promise.reject(new Error('ağ yok')) : (window.__db.yazilan.push([yol, v]), L.push({ key: 'ben', v: { ...v, timestamp: 99 } }), Promise.resolve({ key: 'ben' }))),
    });
    const db = () => { window.__db.baglanti++; return { ref: (y) => sorgu(y, {}) }; };
    db.ServerValue = { TIMESTAMP: 'SUNUCU' };
    window.__kur = () => { window.firebase = { database: db }; };
}, !!hata);
async function serbestBitir(page) {
    await ac(page, { kayit: ilerleme(1) });
    await page.evaluate(() => window.__kur());
    await page.locator('.tt-serbest').click();
    await gec(page, 60);
    for (let i = 0; i < 60; i++) { if ((await bak(page)).D.bitti) break; await page.keyboard.press('Space'); await gec(page, 200); }
    await gec(page, 900);
    await expect(page.locator('.tt-son')).toBeVisible();
}
test('skor listesi: yalnız "Skoru kaydet"e basınca bağlanır, tek kayıt yazar, sırayı gösterir', async ({ page }) => {
    await sahteDb(page);
    await serbestBitir(page);
    const puan = (await bak(page)).D.puan;
    expect(await page.evaluate(() => window.__db.baglanti), 'basmadan bağlantı yok').toBe(0);
    await page.locator('.tt-skor-dugme').click();
    await page.locator('.tt-adsor input').pressSequentially('Zeynep p c', { delay: 0 });          // oyun tuşları kutuda yazıdır
    await page.keyboard.press('Enter');
    await expect(page.locator('.tt-kayit')).toHaveText('Kaydedildi!');
    await expect(page.locator('.tt-liste li.ben')).toContainText('Zeynep p c');
    expect(await page.evaluate(() => window.__db.yazilan)).toEqual([['leaderboards/tetris', { name: 'Zeynep p c', score: puan, timestamp: 'SUNUCU' }]]);
    await expect(page.locator('.tt-skor-dugme')).toBeHidden();
    await page.locator('.tt-sayfa .tt-dugme', { hasText: 'Önceki' }).click();
    await expect(page.locator('.tt-liste li')).toHaveCount(10);
    expect((await bak(page)).ekran).toBe('oyun');
});
test('skor listesi: ağ yokken düzgün yazı çıkar, yeniden denenebilir', async ({ page }) => {
    await sahteDb(page, { hata: true });
    await serbestBitir(page);
    await page.locator('.tt-skor-dugme').click();
    await page.locator('.tt-adsor input').fill('Ece');
    await page.locator('.tt-adsor .tt-ana').click();
    await expect(page.locator('.tt-kayit')).toHaveText('Şu an kaydedilemedi. Biraz sonra yeniden dene.');
    await expect(page.locator('.tt-skor-dugme')).toBeVisible();
});
