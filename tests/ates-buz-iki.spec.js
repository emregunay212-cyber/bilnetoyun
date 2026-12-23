/* ============================================
   Ateş & Buz — oyun akışı ve iki oyuncunun eşitlenmesi (tarayıcı, sahte RTDB; canlı veritabanına DOKUNULMAZ).
   --------------------------------------------
   • Yerel oyun: bölüm seçme, iki klavye takımı, duraklatma, bölüm bitince KENDİLİĞİNDEN sıradaki bölüm, yıldız kaydı
   • Çevrim içi: kurucu bölüm seçer, misafir izler; baştan başlatma ve bitiş ekranı iki tarafa da gelir; ayrılan beklenir
   • Siteden giriş: oda kurulur, arkadaş katılınca oyun açılır; tuşlar (P dahil) tıklamadan oyuna gider, çıkınca oda temizlenir
   • Gecikmeli bağlantı: kayıtlı çözümler (tests/ates-buz-cozumler.json) iki ekrana bölünür — Ateş'i kurucu, Buz'u misafir
     oynatır; veriler ~100 ms geç gelir. İki ekranda da bölüm bitmeli (düğme, asansör, küp, rüzgâr eşitlemesi).
     Oyun saati testten yürütülür (rAF kapalı), bu yüzden saniyeler sürer ve makine hızından etkilenmez.
   Çalıştırma: npm run test:ates-buz  ·  yalnız bu: npx playwright test tests/ates-buz-iki.spec.js
   ============================================ */
/* global AtesBuz */
'use strict';

const { test: base, expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { seedGuest } = require('./helpers/guest-seed');
const cozumler = require('./ates-buz-cozumler.json');

const SAYFA = '/games/ates-buz/index.html';
const KAYIT = 'atesbuz_ilerleme';

const test = base.extend({
    context: async ({ context }, use) => {
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await context.addInitScript(fakeFirebaseScript());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const l = [];
        page.on('pageerror', (e) => { const y = e.stack || String(e); if (!/readonly property[\s\S]*bootstrap\.js/.test(y)) l.push(y); });     // WebKit başlangıç betiğini boş çerçevede de çalıştırır: sahte firebase ikinci kez yazılamaz
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) l.push(m.text()); });
        await use();
        expect.soft(l, 'JS hatası / console.error').toEqual([]);
    }, { auto: true }],
});

// '6x0,0,0;26x1,1,1' → [[karakter, yön, zıpla], …]
const ac = (s) => s.split(';').flatMap((p) => { const [n, t] = p.split('x'); return Array(Number(n)).fill(t.split(',').map(Number)); });
// Karakter değişen yerlerden bölünmüş parçalar (kıpırdamayan kareler önceki parçada kalır)
const bol = (l) => l.reduce((r, t) => { const s = r[r.length - 1]; if (s && (s.kim === t[0] || (!t[1] && !t[2]))) s.k.push([s.kim, t[1], t[2]]); else r.push({ kim: t[0], k: [t] }); return r; }, []);
const hazir = (f) => f.waitForFunction(() => window.__ab && window.__ab.hazir);

async function yerel(page) { await page.goto(SAYFA); await hazir(page); }

async function ikili(page, { kurucuKayit } = {}) {
    await page.setViewportSize({ width: 1320, height: 520 });     // iki çerçeve yan yana
    await page.goto('/robots.txt');
    await page.evaluate(({ KAYIT, kurucuKayit }) => {
        if (kurucuKayit) localStorage.setItem(KAYIT, JSON.stringify({ y: kurucuKayit, ses: false }));
        document.body.textContent = '';
        for (const [role, name] of [['host', 'Zeynep'], ['guest', 'Ali']]) {
            const f = document.createElement('iframe');
            f.id = f.name = role;
            f.style.cssText = 'width:640px;height:480px;border:0;display:inline-block';
            f.src = `/games/ates-buz/index.html?role=${role}&lobbyId=IKI&name=${name}`;
            document.body.appendChild(f);
        }
    }, { KAYIT, kurucuKayit });
    await expect.poll(() => ['host', 'guest'].every((name) => page.frame({ name }))).toBe(true);
    const [H, M] = ['host', 'guest'].map((name) => page.frame({ name }));
    await hazir(H); await hazir(M);
    return { H, M, host: page.frameLocator('#host'), guest: page.frameLocator('#guest') };
}
const no = (f) => f.evaluate(() => [window.__ab.mod, window.__ab.no]);
const yerler = (f) => f.evaluate(() => window.__ab.d.p.map((o) => o.x));
/** Tuşu karakter yürüyene dek basılı tutar (yoğun makinede sabit süre yetmiyordu), sonra bırakır ve durmasını bekler */
async function yuru(f, kim, bas, birak) {
    const [a, oteki] = [(await yerler(f))[kim], (await yerler(f))[1 - kim]];
    await bas();
    await expect.poll(async () => Math.abs((await yerler(f))[kim] - a), 'karakter yürür').toBeGreaterThan(15);
    await birak();
    await f.waitForFunction((k) => Math.abs(window.__ab.d.p[k].vx) < 0.01, kim);
    const son = await yerler(f);
    expect(son[1 - kim], 'öteki karakter kıpırdamaz').toBe(oteki);
    return son[kim] - a;
}

test('yerel: bölüm seçilir, iki takım tuş iki karakteri yürütür, P duraklatır', async ({ page }) => {
    await yerel(page);
    const kutular = page.locator('.ab-bolum');
    await expect(kutular).toHaveCount(20);
    await expect(page.locator('.ab-bolum:not(:disabled)'), 'ilk açılışta yalnız 1. bölüm açık').toHaveCount(1);
    await kutular.first().click();
    await expect(page.locator('#ab-ad')).toHaveText('1 · İlk Adımlar');
    await expect(page.locator('#ab-menu')).toBeHidden();
    const tus = (k) => [() => page.keyboard.down(k), () => page.keyboard.up(k)];
    expect(await yuru(page, 0, ...tus('ArrowRight')), 'ok tuşu Ateş').toBeGreaterThan(0);
    expect(await yuru(page, 1, ...tus('a')), 'A tuşu Buz').toBeLessThan(0);
    await page.keyboard.press('p');
    await expect(page.locator('#ab-panel')).toBeVisible();
    await page.waitForTimeout(100);
    const t1 = await page.evaluate(() => window.__ab.d.t); await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.__ab.d.t), 'duraklayınca oyun durur').toBe(t1);
    await page.locator('#ab-bolumlere').click();
    await expect(page.locator('#ab-menu')).toBeVisible();
});

test('yerel: bölüm bitince yıldız kaydedilir ve sıradaki bölüm kendiliğinden başlar; son bölümden sonra bitiş ekranı', async ({ page }) => {
    await yerel(page);
    const oynat = (n) => page.evaluate(async ([n, k]) => {
        window.__ab.basla(n); window.__ab.oynat(k);
        for (let i = 0; i < k.length + 60 && !window.__ab.d.tamam; i++) window.__ab.ilerlet(1, false);
        window.__ab.ilerlet(20);
        return window.__ab.d.tamam;
    }, [n, ac(cozumler[n].tuslar)]);
    expect(await oynat(1)).toBe(true);
    await expect(page.locator('#ab-kutlama')).toBeVisible();
    await expect(page.locator('#ab-kutlama')).toContainText('Sıradaki: Birlikte Geç');
    await expect(page.locator('#ab-kutlama button'), 'kutlamada basılacak düğme yok').toHaveCount(0);
    await expect.poll(() => no(page), 'kendiliğinden 2. bölüm').toEqual(['oyun', 2]);
    await expect(page.locator('#ab-kutlama')).toBeHidden();
    const y = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).y, KAYIT);
    expect(y[0]).toBeGreaterThanOrEqual(1); expect(y[1]).toBe(0);
    expect(await oynat(20)).toBe(true);
    await expect(page.locator('#ab-son')).toBeVisible({ timeout: 8000 });
    await page.locator('#ab-son-tekrar').click();
    expect(await no(page)).toEqual(['oyun', 1]);
});

test('çevrim içi: kurucu bölüm seçer, misafir aynı bölüme gelir; baştan başlatma ve bitiş ekranı eşitlenir', async ({ page }) => {
    const { H, M, host, guest } = await ikili(page, { kurucuKayit: [3, 2, 1] });
    await expect(host.locator('#ab-menu')).toBeVisible();
    await expect(guest.locator('#ab-menu-not')).toHaveText('Ali bölüm seçiyor. Birazdan başlıyorsunuz…');
    await expect(guest.locator('.ab-bolum:not(:disabled)'), 'misafir seçemez').toHaveCount(0);
    await host.locator('.ab-bolum[data-no="4"]').click();
    await expect.poll(() => no(M)).toEqual(['oyun', 4]);
    // Baştan başlat: misafir de baştan başlar
    await H.evaluate(() => { window.__ab.d.tas[0] = 1; });
    await expect.poll(() => M.evaluate(() => window.__ab.d.tas[0])).toBe(1);
    await host.locator('#ab-duraklat').click();
    await host.locator('#ab-bastan').click();
    await expect.poll(() => M.evaluate(() => window.__ab.d.tas[0])).toBe(0);
    // Misafirin menüsünde bölüm değiştiren düğme yok
    await guest.locator('#ab-duraklat').click();
    await expect(guest.locator('#ab-bastan')).toBeHidden(); await expect(guest.locator('#ab-bolumlere')).toBeHidden();
    await guest.locator('#ab-devam').click();
    await H.evaluate(() => window.__ab.bitti());
    await expect(guest.locator('#ab-son')).toBeVisible();
    await expect(guest.locator('#ab-son-dugmeler')).toBeHidden();
    await host.locator('#ab-son-tekrar').click();
    await expect.poll(() => no(M)).toEqual(['oyun', 1]);
});

test('çevrim içi: ayrılan oyuncu beklenir, dönünce sürer', async ({ page }) => {
    const { H, host } = await ikili(page);
    await expect.poll(() => no(H)).toEqual(['oyun', 1]);
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__rtdb.set('lobbies/IKI/ab/presence/guest', null));
    await expect(host.locator('#ab-bekle')).toHaveText('Zeynep oyundan ayrıldı. Geri gelmesi bekleniyor…', { timeout: 9000 });
    await page.evaluate(() => window.__rtdb.set('lobbies/IKI/ab/presence/guest', true));
    await expect(host.locator('#ab-bekle')).toBeHidden();
});

test('çevrim içi: ~100 ms gecikmede kayıtlı çözümler iki ekranda da bitiyor', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/robots.txt');
    await page.evaluate(() => {
        // Veritabanı olaylarını 6-7 kare geciktir (sıra korunur)
        const eski = window.firebase.database, kuyruk = []; let son = 0, say = 0;
        window.simK = 0;
        const sar = (r) => ({ ...r, child: (x) => sar(r.child(x)), on: (e, cb) => {
            const f = (s) => { const v = s.val(), at = Math.max(son, window.simK + 6 + (say++ % 2)); son = at; kuyruk.push({ at, f: () => cb({ val: () => v, exists: () => v !== null }) }); };
            r.on(e, f); return f;
        } });
        const yeni = () => ({ ref: (x) => sar(eski().ref(x)) }); yeni.ServerValue = eski.ServerValue; window.firebase.database = yeni;
        window.dagit = () => { while (kuyruk.length && kuyruk[0].at <= window.simK) kuyruk.shift().f(); };
        document.body.textContent = '';
        for (const role of ['host', 'guest']) {
            const f = document.createElement('iframe'); f.id = f.name = role; f.style.cssText = 'width:612px;height:360px;border:0';
            f.src = `/games/ates-buz/index.html?role=${role}&lobbyId=GEC&name=Ali`; document.body.appendChild(f);
        }
    });
    await expect.poll(() => page.evaluate(() => { window.simK++; window.dagit(); return ['host', 'guest'].every((n) => window.frames[n].__ab && window.frames[n].__ab.hazir); })).toBe(true);
    const sonuc = await page.evaluate(async (bolumler) => {
        const H = window.frames.host, M = window.frames.guest; let saat = 1e7;
        for (const w of [H, M]) { w.requestAnimationFrame = () => 0; w.performance.now = () => saat; }
        await new Promise((r) => setTimeout(r, 100));
        const adimla = async (n) => { for (let i = 0; i < n; i++) { window.simK++; saat += 1000 / 60; window.dagit(); H.__ab.ilerlet(1, false); M.__ab.ilerlet(1, false); await null; await null; await null; } };
        const cikis = {};
        for (const [n, parcalar] of bolumler) {
            H.__ab.basla(n); await adimla(60);
            for (const { kim, k } of parcalar) { (kim ? M : H).__ab.oynat(k); await adimla(k.length + 45); if (H.__ab.d.tamam) break; }
            await adimla(40);
            cikis[n] = [H.__ab.d.tamam, M.__ab.no === n && M.__ab.d.tamam, H.__ab.d.tas.join('') === M.__ab.d.tas.join('')];
        }
        return cikis;
    }, [2, 3, 6, 8, 12, 13, 16, 17, 19].map((n) => [n, bol(ac(cozumler[n].tuslar))]));
    for (const [n, [kurucu, misafir, tas]] of Object.entries(sonuc)) {
        expect.soft(kurucu, `${n}. bölüm kurucuda biter`).toBe(true);
        expect.soft(misafir, `${n}. bölüm misafirde biter`).toBe(true);
        expect.soft(tas, `${n}. bölüm taşlar iki ekranda aynı`).toBe(true);
    }
});

test('siteden: oda kurulur, arkadaş katılınca oyun açılır; tuşlar oyuna gider, çıkınca oyun verisi silinir', async ({ page, context }) => {
    await seedGuest(context, ['mp:ates-buz']);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/?oyun=ates-buz');
    await page.locator('.lobby-btn-create').first().click();
    await expect(page.locator('.lobby-create')).toContainText('20 bölüm');
    await page.locator('.lobby-submit-btn').click();
    await expect.poll(() => page.evaluate(() => Object.keys(window.__rtdb.get('lobbies') || {}).length)).toBe(1);
    const oda = await page.evaluate(() => {
        const L = window.__rtdb.get('lobbies'), id = Object.keys(L)[0];
        window.__rtdb.set('lobbies/' + id, { ...L[id], guestId: 'g1', guestName: 'Ayşe <b>Su</b>', state: 'PLAYING', presence: { host: true, guest: true } });
        return id;
    });
    const cerceve = page.locator('#game-area iframe.ab-iframe');
    await expect(cerceve).toHaveAttribute('src', new RegExp(`role=host&lobbyId=${oda}&`));
    await expect.poll(() => !!page.frames().find((f) => f.url().includes('role=host'))).toBe(true);
    const oyun = page.frames().find((f) => f.url().includes('role=host')), ic = page.frameLocator('#game-area iframe.ab-iframe');
    await hazir(oyun);
    expect(await no(oyun)).toEqual(['oyun', 1]);
    const kutu = await cerceve.boundingBox();
    expect(kutu.width, 'oyun ekranı dolduruyor').toBeGreaterThan(900); expect(kutu.y + kutu.height, 'altı kesilmiyor').toBeLessThanOrEqual(721);
    // Yan tutulan telefon: karakterler sahnenin altında, çerçeve ekrandan taşmaz
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => { const k = await cerceve.boundingBox(); return k.y + k.height; }).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1280, height: 720 });
    // Odak sitedeyken de tuşlar oyuna gider
    await page.evaluate(() => { document.activeElement.blur(); window.focus(); });
    expect(await yuru(oyun, 0, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight')), 'ok tuşu kendi karakterini yürütür').toBeGreaterThan(0);
    await page.keyboard.press('p'); await expect(ic.locator('#ab-panel')).toBeVisible();
    await page.keyboard.press('p'); await expect(ic.locator('#ab-panel')).toBeHidden();
    expect(await page.evaluate((id) => !!window.__rtdb.get(`lobbies/${id}/ab/hostState`), oda)).toBe(true);
    await page.evaluate(() => AtesBuz.destroy());
    expect(await page.evaluate((id) => window.__rtdb.get(`lobbies/${id}/ab`), oda)).toBe(null);
});

test.describe('dokunmatik', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    test('ekran düğmeleri seçili karakteri yürütür; Ateş/Buz düğmesi karakteri değiştirir', async ({ page }) => {
        await yerel(page);
        await page.locator('.ab-bolum').first().tap();
        const parmak = (tus) => ['pointerdown', 'pointerup'].map((olay) => async () => {
            const d = page.locator(`[data-tus="${tus}"]`), k = await d.boundingBox();
            await d.dispatchEvent(olay, { pointerId: 5, pointerType: 'touch', clientX: k.x + k.width / 2, clientY: k.y + k.height / 2, bubbles: true });
        });
        expect(await yuru(page, 0, ...parmak('t-sag'))).toBeGreaterThan(0);
        await page.locator('#ab-degis').tap(); await expect(page.locator('#ab-degis')).toHaveText('Buz');
        expect(await yuru(page, 1, ...parmak('t-sol'))).toBeLessThan(0);
        // Düğmeler sahnenin üstüne binmez (karakterler sol altta başlar)
        const kutu = await page.locator('#canvas').boundingBox(), sag = await page.locator('[data-tus="t-sag"]').boundingBox(), zip = await page.locator('[data-tus="t-zipla"]').boundingBox();
        expect(sag.x + sag.width).toBeLessThanOrEqual(kutu.x + 4); expect(zip.x).toBeGreaterThanOrEqual(kutu.x + kutu.width - 4);
    });
});
