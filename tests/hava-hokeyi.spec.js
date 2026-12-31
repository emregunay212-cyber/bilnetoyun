/* ============================================
   Hava Hokeyi — tek kişilik (Sektirme Okulu, kupalar) ve çevrim içi maç, gerçek fare / dokunma / klavye ile
   --------------------------------------------
   Fizik, rakip zorluğu ve sorular: node tests/hava-hokeyi-motor.mjs. Oda kurma yolu: tests/cevrim-ici-oda.spec.js -g hava-hokeyi.
   Oyunun durumu window.HokeyDurum() ile okunur. Çevrim içi maçta veritabanı sahtedir; canlı Firebase'in HTTP ve WebSocket yolu kapalıdır.
   `sanal`: performance.now ve requestAnimationFrame elle ilerler (__tik): uzun maç saniyeler içinde, her ekran hızında aynı oynanır.
   Çalıştırma: npx playwright test tests/hava-hokeyi.spec.js
   ============================================ */
'use strict';

/* global HokeyDurum, GameEngine, Progress, EduKit, HavaHokeyi */
const { test: base, expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { seedGuest } = require('./helpers/guest-seed');
const { disariKapali, kopru } = require('./helpers/iki-sayfa');

const SAYFA = '/games/hava-hokeyi/index.html', ANAHTAR = 'havahokeyi_ilerleme', OKUL_TAMAM = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 };
const test = base.extend({
    context: async ({ context }, use) => { await disariKapali(context); await use(context); },
    hatalar: async ({ context }, use) => {
        const h = [];
        context.on('page', (p) => { p.on('pageerror', (e) => { const y = e.stack || String(e); if (!/readonly property/.test(y)) h.push(y); }); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED|Kaynak yüklenemedi/.test(m.text())) h.push(m.text()); }); });
        await use(h);
        expect(h, 'JS hatası yok').toEqual([]);
    },
});
test.describe.configure({ timeout: 90000 });

/* ---------- yardımcılar ---------- */
const durum = (p) => p.evaluate(() => { const d = HokeyDurum(); delete d.ekran; return d; });
const evre = (p, e, ms = 40000) => p.waitForFunction((x) => HokeyDurum().evre === x, e, { timeout: ms });
const kayitli = (context, k) => context.addInitScript(([a, v]) => { if (!localStorage.getItem(a)) localStorage.setItem(a, v); }, [ANAHTAR, JSON.stringify(Object.assign({ v: 1 }, k))]);
const kayit = (p) => p.evaluate((a) => JSON.parse(localStorage.getItem(a) || 'null'), ANAHTAR);
/** Masa koordinatı → ekran */
const ekran = (p, x, y) => p.evaluate(([a, b]) => HokeyDurum().ekran(a, b), [x, y]);
async function ac(page, boy, soru = '') { await page.setViewportSize({ width: boy[0], height: boy[1] }); await page.goto(SAYFA + soru); await page.waitForFunction(() => window.HokeyDurum && (HokeyDurum().kip !== 'menu' || document.querySelector('.macKart'))); }
const kart = (p, sinif, i) => p.locator('.' + sinif).nth(i).evaluate((e) => e.click());      // sekmede saklı olsa da
/** Duran diski arkasından düz iter: dy < 0 yukarı (kurucu / çocuk), misafirde aşağı */
async function it(p, x) {
    const d = await durum(p), k = d.yer.ters ? -1 : 1, hx = x === undefined ? d.disk.x : x;
    const a = await ekran(p, hx, d.disk.y + 80 * k), b = await ekran(p, d.disk.x + (d.disk.x - hx) * 0.6, d.disk.y - 24 * k);
    await p.mouse.move(a[0], a[1]); await p.waitForTimeout(80); await p.mouse.move(b[0], b[1], { steps: 4 });
}
/* requestAnimationFrame ve performance.now elle: __tik(ms) bir ekran karesi */
function sanalSaat() {
    if (window === window.top && !/games\/hava-hokeyi/.test(location.pathname)) return;      // hub'ın kendi saati akar; çerçeve boş belgeyle aynı pencereyi kullanır
    let t = 1000, L = [], id = 0;
    performance.now = () => t;
    window.requestAnimationFrame = (f) => { L.push(f); return ++id; };
    window.__tik = (ms) => { t += ms; const K = L; L = []; K.forEach((f) => f(t)); };
    window.__sar = (sn, dur) => { for (let i = 0; i < sn * 20; i++) { window.__tik(50); if (dur && dur()) return (i + 1) / 20; } return sn; };
}
/** Gerçek fareyle oynayan çocuk: diskin arkasına geçer, karşı kalenin rastgele bir yerine vurur. */
async function oyna(p, bitti, ms = 80000, es) {
    const son = Date.now() + ms;
    let vur = 0, nisan = 240;
    while (Date.now() < son) {
        const s = await p.evaluate(() => {
            // Disk karşı yarıdayken (ya da oyun durmuşken) saat büyük adımla ilerler, çocuğun yarısında ikişer kare
            const uzak = () => { const q = HokeyDurum(); return ['say', 'hazir', 'gol'].includes(q.evre) || (q.evre === 'oyna' && (q.yer.ters ? 800 - q.disk.y : q.disk.y) < 330); };
            let kare = 0; if (window.__tik) do { window.__tik(1000 / 60); kare++; } while (kare < 2 || (kare < 10 && uzak()));
            const d = HokeyDurum(), e = d.ekran; return { ...d, sanal: kare, ekran: null, K: [e(0, 0), e(1, 0), e(0, 1)] }; });
        if (bitti(s)) return s;
        if (es) await es.evaluate((n) => { while (n--) window.__tik(1000 / 60); }, s.sanal);
        if (!s.disk || !['oyna', 'hazir', 'say', 'gol'].includes(s.evre)) { if (!s.sanal) await p.waitForTimeout(50); continue; }
        const b = s.yer.ters ? 1 : 0, Y = (y) => (b ? 800 - y : y), d = { x: s.disk.x, y: Y(s.disk.y), vx: s.disk.vx, vy: b ? -s.disk.vy : s.disk.vy }, t = [s.tokmak[b][0], Y(s.tokmak[b][1])];
        let x = 240 + (d.x - 240) * 0.45, y = 690;
        if (s.evre !== 'oyna') { vur = 0; nisan = 240 + (Math.random() - 0.5) * 150; } else if (d.y > 405 && d.vy > -2) {
            const px = d.x + d.vx * 4, py = d.y + d.vy * 4, u = Math.hypot(px - nisan, py), ux = (px - nisan) / u, uy = py / u;
            if (vur > 0) { vur--; x = px - ux * 30; y = py - uy * 30; } else { x = px + ux * 66; y = Math.min(752, py + uy * 66); if (Math.hypot(t[0] - x, t[1] - y) < 26) { vur = 4; nisan = 240 + (Math.random() - 0.5) * 150; } }
        } else vur = 0;
        y = Y(y);
        await p.mouse.move(s.K[0][0] + (s.K[1][0] - s.K[0][0]) * x + (s.K[2][0] - s.K[0][0]) * y, s.K[0][1] + (s.K[1][1] - s.K[0][1]) * x + (s.K[2][1] - s.K[0][1]) * y, { steps: s.sanal ? 1 : 2 });
        if (!s.sanal) await p.waitForTimeout(12);
    }
    throw new Error('maç bitmedi: ' + JSON.stringify(await durum(p)));
}
/** Çok parmaklı dokunma. Chromium'da gerçek dokunma (CDP), WebKit'te işaretçi olayı. */
async function dokunmatik(page, browserName) {
    const P = new Map(); let ilk = null;                                    // ilk: ekrana önce değen parmak (isPrimary)
    const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
    const olay = (tur, id, x, y) => page.evaluate(([t, i, a, b, bir]) => { const h = document.elementFromPoint(a, b) || document.body; h.dispatchEvent(new PointerEvent(t, { pointerId: i + 10, pointerType: 'touch', isPrimary: bir, clientX: a, clientY: b, bubbles: true, cancelable: true })); }, [tur, id, x, y, id === ilk]);
    const yolla = (type, L = P) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...L].map(([id, [x, y]]) => ({ id, x, y })) });
    return {
        async bas(id, x, y) { if (!P.size) ilk = id; P.set(id, [x, y]); if (cdp) await yolla('touchStart'); else await olay('pointerdown', id, x, y); },
        async kay(id, x, y, n = 6) { const [a, b] = P.get(id); for (let i = 1; i <= n; i++) { P.set(id, [a + (x - a) * i / n, b + (y - b) * i / n]); if (cdp) await yolla('touchMove'); else await olay('pointermove', id, ...P.get(id)); } },
        // touchEnd'e KALKAN parmak yazılır (kalanlar yazılırsa Chromium yanlış parmağı kaldırır); son parmakta liste boştur
        async kaldir(id) { const q = P.get(id); P.delete(id); if (cdp) await yolla('touchEnd', P.size ? [[id, q]] : []); else await olay('pointerup', id, ...q); },
    };
}

/* ---------- tek kişilik ---------- */
test('yeni çocuk: Başla → disk, çizgi, söz; düz itiş gol olur; yıldız o an yazılır; yenileyince "Devam et"', async ({ page, hatalar }) => {
    await ac(page, [1366, 712]);
    await expect(page.locator('#baslaYazi')).toHaveText('Başla');
    await expect(page.locator('#arkadas'), 'üst sayfa yoksa çevrim içi düğmesi yok').toBeHidden();
    await page.keyboard.press('Enter');                                   // menüde Enter = Başla
    await page.waitForFunction(() => { const d = HokeyDurum(); return d.kip === 'okul' && d.evre === 'oyna' && d.yol; }, null, { timeout: 1500 });
    await expect(page.locator('#soz')).toHaveText('Diski karşı kaleye it!');
    const t = Date.now();
    await it(page);
    await evre(page, 'kutla', 5000);
    expect(Date.now() - t, 'ilk gol 5 sn içinde').toBeLessThan(5000);
    expect((await kayit(page)).okul, 'yıldız kutlama sırasında yazılı').toEqual({ 1: 3 });
    await page.waitForFunction(() => HokeyDurum().no === 2 && HokeyDurum().evre === 'oyna');
    await page.reload();
    await expect(page.locator('#baslaYazi')).toHaveText('Devam et');
    await expect(page.locator('#siradaki')).toHaveText('Sektirme Okulu, 2. görev');
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(q.map((x) => [x.gameId, x.score])).toEqual([['hava-hokeyi', 100]]);
    expect(hatalar).toEqual([]);
});

test('okul: kaçan disk yerine döner, 4 denemeden sonra duvardaki yer bulunur, sektirince gol', async ({ page, hatalar }) => {
    await page.addInitScript(sanalSaat);
    await ac(page, [1366, 712]);
    await kart(page, 'okulKart', 2);
    await page.evaluate(() => window.__sar(1));
    const vur = async (x) => { const d = await durum(page), a = await ekran(page, x, d.disk.y + 60), b = await ekran(page, 480 - x, d.disk.y - 60); await page.mouse.move(a[0], a[1]); await page.evaluate(() => window.__sar(0.3)); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); await page.evaluate(() => { for (let i = 0; i < 4; i++) window.__tik(1000 / 60); }); };
    for (let i = 1; i <= 4; i++) {
        await vur(240);                                                    // düz: önü kapalı
        await page.evaluate(() => window.__sar(4, () => HokeyDurum().evre === 'don'));
        await page.evaluate(() => window.__sar(1, () => HokeyDurum().evre === 'oyna'));
        const d = await durum(page);
        expect([d.deneme, Math.round(d.disk.x), Math.round(d.disk.y)]).toEqual([i, 240, 540]);
    }
    expect((await kayit(page) || { okul: {} }).okul[3], 'henüz gol yok').toBeUndefined();
    for (const x of [203, 200, 206, 197, 209, 194, 212, 191]) {            // duvara doğru: birkaç açıdan biri dar kapıdan geçer
        await vur(x);
        if (await page.evaluate(() => { window.__sar(4, () => ['kutla', 'don'].includes(HokeyDurum().evre)); return HokeyDurum().evre; }) === 'kutla') break;
        await page.evaluate(() => window.__sar(1, () => HokeyDurum().evre === 'oyna'));
    }
    const son = await durum(page);
    expect(son.evre).toBe('kutla');
    await expect(page.locator('#sonSoz')).toHaveText('Sektirme golü!');
    expect((await kayit(page)).okul[3]).toBe(son.deneme <= 5 ? 2 : 1);
    expect(hatalar).toEqual([]);
});

test('hub içinde kupa maçı fareyle kazanılır: yıldız, puan ve kayıt bir kez, son golde; sonra soru ve kalkan', async ({ page, context, hatalar, browserName }) => {
    const agir = browserName === 'webkit' ? 2 : 1;                       // Windows'taki WebKit hub'ı ağır çizer
    test.setTimeout(270000 * agir);
    await seedGuest(context, ['hava-hokeyi']);
    await kayitli(context, { okul: { 1: 3, 2: 3, 3: 3 } });
    await context.addInitScript(sanalSaat);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/?oyun=hava-hokeyi');
    await expect(page.locator('iframe.hh-iframe')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#toolbar-level')).toBeHidden();
    const kutu = await page.locator('iframe.hh-iframe').boundingBox();
    expect([Math.round(kutu.x), Math.round(kutu.width), Math.round(kutu.y + kutu.height)], 'çerçeve üst şeridin altını doldurur').toEqual([0, 1366, 768]);
    const bul = () => page.frames().find((x) => /games\/hava-hokeyi/.test(x.url()));
    await expect.poll(() => !!bul(), { timeout: 15000 }).toBe(true);     // çerçeve önce boş sayfayla açılır
    const f = bul();
    await f.waitForSelector('.macKart');
    await f.locator('#basla').click();
    // Fare üst sayfanın koordinatıyla gider: çerçevenin üst payı eklenir
    const p = { evaluate: (...a) => f.evaluate(...a), waitForTimeout: (n) => page.waitForTimeout(n), mouse: { move: (x, y, o) => page.mouse.move(x + kutu.x, y + kutu.y, o) } };
    let s = await oyna(p, (d) => d.evre === 'kutla' || d.evre === 'son', 130000 * agir);
    if (s.skor[0] <= s.skor[1]) { await f.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'son')); await f.locator('#yeniden').click(); s = await oyna(p, (d) => d.evre === 'kutla', 120000 * agir); }
    const k = await f.evaluate((a) => JSON.parse(localStorage.getItem(a)), ANAHTAR), y = k.mac[1];
    expect(y).toBeGreaterThanOrEqual(1);
    expect(await page.evaluate(() => [GameEngine.getCurrentLevel(), Progress.getLevelStars('hava-hokeyi', 1), window.GameEngine ? GameEngine.getState() : 'PLAYING']), 'hub yıldızı kazanıldığı an').toEqual([1, y, 'PLAYING']);
    await f.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'soru'));
    expect(await f.evaluate(() => HokeyDurum().evre)).toBe('soru');
    const q = (await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]'))).filter((x) => x.gameId === 'hava-hokeyi');
    if (q.length) expect(q.map((x) => x.score), 'puan bir kez').toEqual([150 + 50 * y]);
    await expect(page.locator('#level-complete'), 'hub penceresi açılmaz').toBeHidden();
    const d = (await f.evaluate(() => HokeyDurum().dogru));
    await f.locator('#soruSik button').nth(d).click();
    await expect(f.locator('#soruDers')).toHaveText('Doğru! Kalkan senin.');
    await f.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'say'));
    expect(await f.evaluate(() => [HokeyDurum().no, HokeyDurum().kalkan[0]])).toEqual([2, 1]);
    // Hub'ın ses düğmesi oyunu da susturur: çerçevenin sesi hub'ın kısıcısından geçer
    if (await f.evaluate(() => !!window.AudioContext)) {                    // Windows'taki WebKit'te Web Audio yok
        const kisici = () => f.evaluate(() => [...window.__bilnetKisici.values()].map((g) => g.gain.value));
        expect([await f.evaluate(() => !!EduKit.audio.context()), await kisici()]).toEqual([true, [1]]);
        await page.evaluate(() => document.getElementById('btn-sound').click());
        await expect.poll(kisici).toEqual([0]);
    }
    // Oyundan çıkınca köprü kalkar
    await page.locator('#game-home').click();
    await expect.poll(() => page.evaluate(() => typeof window.HavaHokeyiKopru)).toBe('undefined');
    expect(hatalar).toEqual([]);
});

test('kaybeden: tek düğme, aynı maç, kalkanla başlar; yıldız yazılmaz; yanlış yanıtta doğrusu gösterilir', async ({ page, context, hatalar }) => {
    await kayitli(context, { okul: OKUL_TAMAM, mac: { 1: 1 } });
    await page.addInitScript(sanalSaat);
    await ac(page, [844, 344]);
    await kart(page, 'macKart', 8);
    const kose = await ekran(page, 60, 460); await page.mouse.move(...kose);      // kenarda duran çocuk: final rakibi kazanır
    await page.evaluate(() => window.__sar(300, () => HokeyDurum().evre === 'son'));
    const d = await durum(page);
    expect(d.evre).toBe('son'); expect(d.skor[1]).toBeGreaterThan(d.skor[0]);
    await expect(page.locator('#sonSoz')).toHaveText('Bu maç Top’un. İyi oynadın!');
    await expect(page.locator('#sonYildiz')).toBeHidden();
    expect(await kayit(page)).toMatchObject({ mac: { 1: 1 }, yenilgi: { 9: 1 }, son: 'mac-9' });
    expect(await page.evaluate(() => localStorage.getItem('bilnet_score_queue')), 'kaybedene puan yok').toBeNull();
    await page.locator('#yeniden').click();
    expect(await durum(page)).toMatchObject({ kip: 'mac', no: 9, evre: 'say', skor: [0, 0], kalkan: [1, 0] });
    // Sıradaki maç 2: önce soru; yanlış yanıt
    await page.keyboard.press('KeyP'); await page.locator('#menuye').click();
    await expect(page.locator('#siradaki')).toHaveText('Teneffüs Kupası, 2. maç: Tavşan');
    await page.locator('#basla').click();
    const c = (await durum(page)).dogru;
    await page.keyboard.press(String((c + 1) % 3 + 1));
    await expect(page.locator('#soruSik button').nth(c)).toHaveClass(/right/);
    await expect(page.locator('#soruDers')).not.toHaveText('');
    await page.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'say'));
    expect(await durum(page)).toMatchObject({ no: 2, evre: 'say', kalkan: [0, 0] });
    expect(hatalar).toEqual([]);
});

test('kupa biter: tören, kupa kaydı, menüye dönüş', async ({ page, context, hatalar }) => {
    test.setTimeout(180000);
    await kayitli(context, { okul: OKUL_TAMAM, mac: { 1: 3, 2: 2 }, yenilgi: { 3: 3 } });      // üç yenilgi: rakip en yavaş hâlinde, maç kısa sürer
    await page.addInitScript(sanalSaat);
    await ac(page, [390, 724]);
    await page.locator('#basla').click();
    await page.locator('#soruSik button').nth((await durum(page)).dogru).click();
    await page.evaluate(() => window.__sar(3, () => HokeyDurum().evre === 'say'));
    let s;
    for (let i = 0; i < 3; i++) { s = await oyna(page, (d) => ['kutla', 'son'].includes(d.evre)); if (s.skor[0] > s.skor[1]) break; await page.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'son')); await page.locator('#yeniden').click(); }
    expect(s.skor[0]).toBeGreaterThan(s.skor[1]);
    expect((await kayit(page)).kupa, 'kupa son golde yazılır').toEqual({ 1: true });
    await page.evaluate(() => window.__sar(4, () => HokeyDurum().evre === 'toren'));
    await expect(page.locator('#torenAd')).toHaveText('Teneffüs Kupası senin!');
    await page.keyboard.press('Enter');
    s = await durum(page);
    expect(s.kip).toBe('menu');
    await expect(page.locator('#siradaki')).toHaveText('Sınıf Kupası, 1. maç: Kedi');
    expect(hatalar).toEqual([]);
});

test('dokunma: tokmak parmağın 28 px ilerisinde; duran parmak engel olmaz, kalkması bir şey değiştirmez', async ({ browser, browserName, baseURL }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 724 }, baseURL });
    await disariKapali(context);
    const page = await context.newPage();
    await ac(page, [390, 724]);
    await page.locator('#basla').click();
    await evre(page, 'oyna');
    const D = await dokunmatik(page, browserName), tokmak = async () => { await page.waitForTimeout(120); const d = await durum(page); return ekran(page, ...d.tokmak[0]); };
    const a = await ekran(page, 100, 700);
    await D.bas(1, a[0], a[1] + 28);
    let t = await tokmak();
    expect(Math.hypot(t[0] - a[0], t[1] - a[1]), 'parmağın 28 px ilerisi').toBeLessThanOrEqual(4);
    // İkinci parmak masanın dışına iner ve durur: tokmağı almaz
    await D.bas(2, 195, 715);
    t = await tokmak(); expect(Math.hypot(t[0] - a[0], t[1] - a[1])).toBeLessThanOrEqual(4);
    const b = await ekran(page, 240, 660);
    await D.kay(1, b[0], b[1] + 28);
    t = await tokmak(); expect(Math.hypot(t[0] - b[0], t[1] - b[1]), 'duran parmak varken öteki çalışır').toBeLessThanOrEqual(4);
    await D.kaldir(2);
    t = await tokmak(); expect(Math.hypot(t[0] - b[0], t[1] - b[1]), 'duran parmak kalkınca tokmak yerinde').toBeLessThanOrEqual(4);
    const c = await ekran(page, 240, 470);
    await D.kay(1, c[0], c[1] + 28, 5);
    await evre(page, 'kutla', 6000);
    await D.kaldir(1);
    await context.close();
});

test('duran parmak varken düğmeler çalışır: Başla, yanıt, Mola, Devam et; tokmağı tutan parmak moladan sonra da oynar', async ({ browser, browserName, baseURL }) => {
    for (const boy of [[390, 724], [1024, 712]]) {
        const context = await browser.newContext({ hasTouch: true, viewport: { width: boy[0], height: boy[1] }, baseURL });
        await disariKapali(context);
        await kayitli(context, { okul: OKUL_TAMAM, mac: { 1: 2 } });
        const page = await context.newPage();
        await page.addInitScript(() => { window.__tik1 = []; window.addEventListener('click', (e) => window.__tik1.push(e.target.closest('button') ? e.target.closest('button').id || 'şık' : '-')); });
        await ac(page, boy);
        const D = await dokunmatik(page, browserName);
        const bas = async (l) => { await l.evaluate((e) => Promise.all(e.closest('body').getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => 0)))); const k = await l.boundingBox(); await D.bas(2, k.x + k.width / 2, k.y + k.height / 2); await page.waitForTimeout(50); await D.kaldir(2); };
        await D.bas(1, 5, boy[1] * 0.55);                                   // tableti tutan başparmak
        await bas(page.locator('#basla'));
        await evre(page, 'soru', 2000);
        await bas(page.locator('#soruSik button').nth((await durum(page)).dogru));
        await expect(page.locator('#soruDers')).toHaveText('Doğru! Kalkan senin.');
        await D.kaldir(1);
        await evre(page, 'oyna');
        const tokmak = async (x, y) => { await page.waitForTimeout(150); const t = await ekran(page, ...(await durum(page)).tokmak[0]), a = await ekran(page, x, y); return Math.hypot(t[0] - a[0], t[1] - a[1]); };
        const yer = async (x, y) => { const e = await ekran(page, x, y); return boy[0] > boy[1] ? [e[0] - 28, e[1]] : [e[0], e[1] + 28]; };
        await D.bas(1, ...(await yer(120, 720)));                           // tokmağı tutan parmak
        expect(await tokmak(120, 720)).toBeLessThanOrEqual(4);
        await bas(page.locator('#molaBtn'));
        await expect(page.locator('#mola')).toBeVisible();
        await bas(page.locator('#devam'));
        await expect(page.locator('#mola')).toBeHidden();
        await D.kay(1, ...(await yer(330, 700)));
        expect(await tokmak(330, 700), 'hiç kalkmayan parmak tokmağı sürer').toBeLessThanOrEqual(4);
        await D.kaldir(1);
        expect(await page.evaluate(() => window.__tik1), 'her basış bir kez sayılır').toEqual(['basla', 'şık', 'molaBtn', 'devam']);
        await context.close();
    }
});

test('yıldız görevleri her ekranda yazıyla okunur: geri sayım, mola, maç sonu; Baştan başla kalkanı korur', async ({ page, context, hatalar }) => {
    test.setTimeout(150000);
    const GOREV = ['Maçı kazan', 'En çok 1 gol ye', 'Bir golü duvardan sektir'];
    await kayitli(context, { okul: OKUL_TAMAM, mac: { 1: 3 }, yenilgi: { 2: 5 } });
    await page.addInitScript(sanalSaat);
    const okunan = (kap) => page.evaluate((k) => [...document.querySelectorAll(k + ' span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 20 && getComputedStyle(e).position !== 'absolute' && e.checkVisibility(); }).map((e) => e.textContent), kap);
    for (const boy of [[390, 618], [844, 344], [768, 978], [1024, 722]]) {
        const ad = boy.join('x');
        await ac(page, boy);
        await page.locator('#basla').click();
        await page.locator('#soruSik button').nth((await durum(page)).dogru).click();
        await page.evaluate(() => { window.__sar(5, () => HokeyDurum().evre === 'say'); window.__sar(0.5); });
        expect(await okunan('#gorevler'), ad + ' geri sayım').toEqual(GOREV);
        const telefon = Math.min(...boy) < 700;
        await page.evaluate(() => window.__sar(4, () => HokeyDurum().evre === 'oyna'));
        expect(await okunan('#gorevler'), ad + ' oyun: telefonda masa açılır, tablette yazı durur').toEqual(telefon ? [] : GOREV);
        await page.keyboard.press('KeyP');
        expect(await okunan('#molaGorev'), ad + ' mola').toEqual(GOREV);
        await expect(page.locator('#molaGorev img[data-ikon="kilit"], #gorevler img[data-ikon="kilit"]')).toHaveCount(0);
        await page.locator('#bastan').click();
        expect(await durum(page), ad + ' soruyla kazanılan kalkan durur').toMatchObject({ no: 2, evre: 'say', skor: [0, 0], kalkan: [1, 0] });
    }
    let s;
    for (let i = 0; i < 3; i++) { s = await oyna(page, (d) => ['kutla', 'son'].includes(d.evre)); if (s.skor[0] > s.skor[1]) break; await page.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'son')); await expect(page.locator('#sonAlt'), 'kaybedene bir öğüt').not.toHaveText(''); await page.locator('#yeniden').click(); }
    const sonuc = await page.evaluate(() => [...document.querySelectorAll('#sonYildiz span')].map((e) => [e.textContent, e.className === 'dolu'])), y = (await kayit(page)).mac[2];
    expect(sonuc.map((x) => x[0]), 'alınmayan yıldızın görevi de yazılı').toEqual(GOREV);
    expect([sonuc[0][1], sonuc[1][1], sonuc.filter((x) => x[1]).length]).toEqual([true, s.skor[1] <= 1, y]);
    expect(hatalar).toEqual([]);
});

test('çevrim içi açılıştan tek başına geçilince kazanılan yıldız hub\'a yazılır', async ({ page, context, hatalar, browserName }) => {
    test.setTimeout(browserName === 'webkit' ? 360000 : 180000);        // Windows'taki WebKit hub'ı ağır çizer
    await seedGuest(context, ['hava-hokeyi']);
    await kayitli(context, { okul: { 1: 3, 2: 3, 3: 3 }, yenilgi: { 1: 5 } });
    await context.addInitScript(sanalSaat);
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    await page.waitForFunction(() => typeof Progress !== 'undefined' && document.getElementById('total-stars'));
    await page.addScriptTag({ url: '/js/games/hava-hokeyi.js' });
    await page.evaluate(() => { const k = document.createElement('div'); k.id = 'deneme'; k.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff'; document.body.append(k); HavaHokeyi.init(k, { lobbyId: 'HUBYILDIZ', yourRole: 'guest', opponentName: 'Bora' }); document.querySelector('.hh-iframe').style.cssText = 'width:100%;height:100%;border:0'; });
    const f = await (await page.waitForSelector('.hh-iframe')).contentFrame();
    await f.waitForFunction(() => window.HokeyDurum && window.__sar);
    await f.evaluate(() => window.__sar(1));
    await f.locator('#sonMenu').click();                                    // "Bağlantı kurulamadı" → Menü
    await f.waitForSelector('.macKart');
    await expect(f.locator('#arkadas'), 'odadayken ikinci oda açılmaz').toBeHidden();
    await f.locator('#basla').click();
    const p = { evaluate: (...a) => f.evaluate(...a), waitForTimeout: (n) => page.waitForTimeout(n), mouse: page.mouse };
    for (let i = 0; i < 4; i++) { const s = await oyna(p, (d) => ['kutla', 'son'].includes(d.evre), browserName === 'webkit' ? 240000 : 80000);     // Windows'taki WebKit ağır çizer
        if (s.skor[0] > s.skor[1]) break; await f.evaluate(() => window.__sar(5, () => HokeyDurum().evre === 'son')); await f.locator('#yeniden').click(); }
    const y = await f.evaluate((a) => JSON.parse(localStorage.getItem(a)).mac[1], ANAHTAR);
    expect(y).toBeGreaterThanOrEqual(1);
    expect(await page.evaluate(() => [Progress.getLevelStars('hava-hokeyi', 1), document.getElementById('total-stars').textContent])).toEqual([y, String(y)]);
    await page.evaluate(() => HavaHokeyi.destroy());
    expect(await page.evaluate(() => typeof window.HavaHokeyiKopru)).toBe('undefined');
    expect(hatalar).toEqual([]);
});

test('klavye: ok tuşu ekrandaki yöne götürür, Boşluk vurur ve gol olur (yatay ve dikey)', async ({ page, hatalar }) => {
    for (const [boy, ileri] of [[[1366, 712], 'ArrowRight'], [[390, 724], 'KeyW']]) {
        await ac(page, boy);
        await page.evaluate(() => localStorage.clear()); await page.reload();
        await page.locator('#basla').click();
        await evre(page, 'oyna');
        const y0 = (await durum(page)).tokmak[0][1];
        await page.keyboard.down(ileri === 'KeyW' ? 'KeyS' : 'ArrowLeft'); await page.waitForTimeout(200); await page.keyboard.up(ileri === 'KeyW' ? 'KeyS' : 'ArrowLeft');
        expect((await durum(page)).tokmak[0][1], 'geri').toBeGreaterThan(y0 + 10);
        await page.keyboard.down(ileri);
        await evre(page, 'kutla', 6000);
        await page.keyboard.up(ileri);
        await page.waitForFunction(() => HokeyDurum().no === 2 && HokeyDurum().evre === 'oyna');
        await page.keyboard.press('Space');
        await page.waitForFunction(() => HokeyDurum().deneme === 1);
    }
    expect(hatalar).toEqual([]);
});

test('mola: geri sayımda P, sekme gizlenince ve ekran dönünce; sonra 3-2-1', async ({ page, context, hatalar }) => {
    await kayitli(context, { okul: OKUL_TAMAM });
    await ac(page, [844, 344]);
    await kart(page, 'macKart', 0);
    await evre(page, 'say');
    await page.keyboard.press('KeyP');
    await expect(page.locator('#mola')).toBeVisible();
    const n = (await durum(page)).n; await page.waitForTimeout(300);
    expect((await durum(page)).n, 'molada sayaç durur').toBe(n);
    await page.locator('#devam').click();
    expect(await durum(page)).toMatchObject({ mola: false, evre: 'say' });
    await page.setViewportSize({ width: 344, height: 700 });
    await expect(page.locator('#mola'), 'dönünce mola').toBeVisible();
    await page.keyboard.press('KeyP');
    await expect(page.locator('#mola')).toBeHidden();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect((await durum(page)).mola, 'sekme gizlenince mola').toBe(true);
    await page.locator('#menuye').click();
    await expect(page.locator('#menu')).toBeVisible();
    expect(hatalar).toEqual([]);
});

test('hız ekran tazelemesine bağlı değil: 30-165 Hz geri sayım 3 sn, aynı vuruşta disk 1 sn sonra aynı yerde', async ({ page, context, hatalar }) => {
    await kayitli(context, { okul: OKUL_TAMAM });
    await page.addInitScript(sanalSaat);
    const YER = [];
    for (const hz of [30, 50, 60, 75, 90, 120, 144, 165]) {
        await ac(page, [1366, 712]);
        await kart(page, 'macKart', 4);
        const sn = await page.evaluate((h) => { let n = 0; while (HokeyDurum().evre !== 'oyna' && n < h * 5) { window.__tik(1000 / h); n++; } return n / h; }, hz);
        expect(Math.abs(sn - 3), `${hz} Hz: ${sn} sn`).toBeLessThanOrEqual(0.05);
        await page.keyboard.press('KeyP'); await page.locator('#menuye').click();
        await kart(page, 'okulKart', 2);
        // 30. adımda el diskin içinden geçer; 60 adım (1 sn) sonra disk nerede ve kaç saniye geçti
        YER.push(await page.evaluate((h) => {
            const el = (x, y) => { const e = HokeyDurum().ekran(x, y); document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: e[0], clientY: e[1], bubbles: true })); };
            const Y = {}; let vurdu = 0, sn = 0, n0 = 0;
            while (HokeyDurum().evre !== 'oyna') window.__tik(1000 / h);
            el(228, 632);
            for (let i = 0; i < h * 4; i++) {
                window.__tik(1000 / h); const d = HokeyDurum();
                if (vurdu) { sn += 1 / h; Y[d.n - n0] = [d.disk.x, d.disk.y]; if (d.n - n0 >= 60) break; } else if (d.n >= 30) { el(235, 562); vurdu = 1; n0 = d.n; }
            }
            const u = Object.keys(Y).map(Number), a = Math.max(...u.filter((q) => q <= 60)), b = Math.min(...u.filter((q) => q >= 60)), o = b === a ? 0 : (60 - a) / (b - a);
            return { h, x: Y[a][0] + (Y[b][0] - Y[a][0]) * o, y: Y[a][1] + (Y[b][1] - Y[a][1]) * o, sn };
        }, hz));
    }
    const o = YER[2];
    expect(Math.hypot(o.x - 240, o.y - 540), 'disk gerçekten gitti').toBeGreaterThan(60);
    for (const q of YER) { expect(Math.hypot(q.x - o.x, q.y - o.y), JSON.stringify([q, o])).toBeLessThanOrEqual(2); expect(Math.abs(q.sn - 1), q.h + ' Hz süre').toBeLessThanOrEqual(0.05); }
    expect(hatalar).toEqual([]);
});

const BOYLAR = [[1366, 712], [1366, 569], [1920, 889], [2560, 1244], [844, 344], [568, 228], [768, 968], [390, 724], [360, 584], [320, 512], [320, 398]];
test('yerleşim: 11 boyda masa ve iki kale tam ekranda; düğme ≥ 44 px, yazı ≥ 14 px, taşma yok', async ({ page, context, hatalar }) => {
    test.setTimeout(150000);
    await kayitli(context, { okul: OKUL_TAMAM, mac: { 1: 3 } });
    const kusur = [];
    const olc = (ad) => page.evaluate((a) => {
        document.getAnimations().forEach((q) => { try { q.finish(); } catch (e) { q.cancel(); } });       // açılış hareketinin ortasında ölçme
        const K = [], en = innerWidth, boy = innerHeight, gorunur = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
        for (const e of document.querySelectorAll('button')) { if (!gorunur(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) K.push(`${a}: küçük düğme ${e.id || e.className} ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); if (r.left < -1 || r.top < -1 || r.right > en + 1 || r.bottom > boy + 1) K.push(`${a}: taşan düğme ${e.id || e.textContent}`); }
        for (const e of document.querySelectorAll('p, b, span, small, strong, h1, h2, button, #sure')) { if (!e.textContent.trim() || !gorunur(e) || e.closest('#gorevler') && getComputedStyle(e).position === 'absolute') continue; if (parseFloat(getComputedStyle(e).fontSize) < 14) K.push(`${a}: küçük yazı ${e.textContent.trim()} ${getComputedStyle(e).fontSize}`); const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > en + 1 || r.top < -1 || r.bottom > boy + 1) K.push(`${a}: taşan yazı ${e.textContent.trim().slice(0, 30)}`); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') K.push(`${a}: kesilen yazı ${e.textContent.trim().slice(0, 30)}`); }
        if (document.documentElement.scrollWidth > en || document.documentElement.scrollHeight > boy) K.push(a + ': sayfa kayıyor');
        return K;
    }, ad);
    for (const boy of BOYLAR) {
        const ad = boy.join('x');
        await ac(page, boy);
        kusur.push(...await olc(ad + ' menü'));
        for (const b of await page.locator('#sekmeler button:visible').all()) {      // sekmeler ile kutular birbirine binmez
            await b.click();
            const y = await b.textContent();
            kusur.push(...await olc(`${ad} ${y} sekmesi`), ...await page.evaluate((a) => { const alt = document.getElementById('sekmeler').getBoundingClientRect().bottom, L = [...document.querySelectorAll('.kutu')].map((e) => e.getBoundingClientRect()).filter((r) => r.height); return L.filter((r) => r.top < alt - 1 || r.bottom > innerHeight + 1).map((r) => `${a}: kutu ${Math.round(r.top)}-${Math.round(r.bottom)}, sekme altı ${Math.round(alt)}`); }, `${ad} ${y}`));
        }
        await kart(page, 'macKart', 6);
        const m = await page.evaluate(() => { const d = HokeyDurum(), c = d.yer.c, a = d.ekran(-c, -c), b = d.ekran(480 + c, 800 + c); return { sol: Math.min(a[0], b[0]), ust: Math.min(a[1], b[1]), sag: innerWidth - Math.max(a[0], b[0]), alt: innerHeight - Math.max(a[1], b[1]), yatay: d.yer.yatay }; });
        if (Math.min(m.sol, m.ust, m.sag, m.alt) < -4) kusur.push(ad + ': masa taşıyor ' + JSON.stringify(m));
        expect(m.yatay, ad + ' yön').toBe(boy[0] / boy[1] >= 1.05);
        kusur.push(...await olc(ad + ' maç'));
        // Geri sayımda görevler, tuvaldeki rakip sözünün (sahne.js buyuk) altında ve ekranda kalır
        kusur.push(...await page.evaluate((a) => {
            const V = HokeyDurum().yer, g = document.getElementById('gorevler').getBoundingClientRect(), kis = (x, p, q) => Math.max(p, Math.min(q, x)), kay = !V.yatay ? -0.17 : V.basik ? -0.14 : 0;
            const alt = V.y0 + V.h * (0.5 + kay) + kis(V.s * 120, 26, 150) * 0.7 + kis(V.s * 26, 15, 34);
            return g.top < alt - 2 && g.right > V.x0 && g.left < V.x0 + V.w || g.bottom > innerHeight + 1 ? [`${a}: görevler rakip sözüne biniyor (${Math.round(g.top)} < ${Math.round(alt)})`] : [];
        }, ad));
        await page.keyboard.press('KeyP'); kusur.push(...await olc(ad + ' mola')); await page.locator('#menuye').click();
        // Maç sonu: üç görev yazılı kart ve öğütlü kayıp kartı (en uzun sözlerle)
        for (const kaz of [true, false]) { await page.evaluate((k) => { const s = document.getElementById('son'), y = document.getElementById('sonYildiz'), uc = [...document.querySelectorAll('#gorevler li span')].map((e) => e.textContent); s.hidden = false; y.hidden = !k; y.className = 'gorevli'; document.getElementById('sonSoz').textContent = k ? 'Kazandın!' : 'Bu maç Kaplumbağa’nın. İyi oynadın!'; document.getElementById('sonAlt').textContent = k ? '' : 'Vurduktan sonra kalenin önüne dön.'; y.replaceChildren(...uc.map((t) => { const a = document.createElement('span'), i = document.createElement('img'), b = document.createElement('small'); i.className = 'bos'; b.textContent = t; a.append(i, b); return a; })); document.getElementById('yeniden').hidden = k; document.getElementById('sonMenu').hidden = k; }, kaz); kusur.push(...await olc(`${ad} ${kaz ? 'kazandı' : 'kaybetti'}`)); }
        await page.evaluate(() => { document.getElementById('son').hidden = true; });
        await page.locator('#basla').click();
        kusur.push(...await olc(ad + ' soru'));
        await page.keyboard.press('1'); kusur.push(...await olc(ad + ' yanıt'));
    }
    expect(kusur).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('resimler inmezse iki kip de oynanır, istek yağmaz; ses gerçekten çalar; simge ve satır içi betik kuralları', async ({ page, context, hatalar }) => {
    let istek = 0;
    await context.route(/assets\/images\/oyun\/hava-hokeyi/, (r) => { istek++; return r.abort(); });
    await context.addInitScript(fakeFirebaseScript());
    await ac(page, [1366, 712]);
    await page.evaluate(() => { window.__ses = 0; if (!window.AudioContext) return; const c = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__ses++; return c.call(this); }; });
    await page.locator('#basla').click();
    await evre(page, 'oyna');
    await it(page);
    await evre(page, 'kutla', 6000);
    expect(await page.evaluate(() => (window.AudioContext ? [!!EduKit.audio.context(), window.__ses > 3] : [true, true])), 'ses gerçekten çalar').toEqual([true, true]);
    await page.waitForTimeout(1500);
    expect(istek, 'her karede istek gitmez').toBeLessThan(40);
    await ac(page, [1366, 712], '?role=host&lobbyId=RESIM&name=Bora');
    await page.evaluate(() => window.__rtdb.set('lobbies/RESIM/hh/presence/guest', true));
    await evre(page, 'oyna');
    expect(await page.evaluate(() => [...document.scripts].filter((s) => !s.src).length), 'satır içi betik').toBe(0);
    expect(await page.evaluate(() => /\p{Extended_Pictographic}/u.test(document.body.innerText)), 'emoji').toBe(false);
    expect(hatalar).toEqual([]);
});

/* ---------- çevrim içi: iki sayfa, sahte veritabanı ---------- */
async function ikili(context, adA = 'Bora', adB = 'Ada', oda = 'ABCDE', betik) {
    await context.addInitScript(fakeFirebaseScript());
    await context.addInitScript(kopru);
    if (betik) await context.addInitScript(betik);
    const A = await context.newPage(), B = await context.newPage();
    await ac(A, [1366, 712], `?role=host&lobbyId=${oda}&name=${encodeURIComponent(adA)}`);
    await ac(B, [390, 724], `?role=guest&lobbyId=${oda}&name=${encodeURIComponent(adB)}`);
    await A.evaluate((o) => window.__rtdb.set(`lobbies/${o}/hh/presence/host`, true), oda);      // köprü, sonradan açılan sayfaya eskiyi taşımaz
    return [A, B];
}
const veri = (p, yol, oda = 'ABCDE') => p.evaluate((y) => window.__rtdb.get(y), `lobbies/${oda}/hh${yol}`);
const kenara = async (p) => { const d = await durum(p); await p.mouse.move(...(await ekran(p, 52, d.yer.ters ? 340 : 460))); };

test('çevrim içi: 7 gol, iki tarafta doğru sonuç, yazım durur, yeniden maç; biten maçta ayrılan söylenir', async ({ context, hatalar, browserName }) => {
    const agir = browserName === 'webkit' ? 3 : 1;                          // WebKit iki sayfayı yavaş sürer
    test.setTimeout(170000 * agir);
    const [A, B] = await ikili(context, '%50 <b>Bora', 'Ayşegül Şahinoğlu Çok', 'ABCDE', sanalSaat);
    /** İki sayfanın saatini birlikte ilerletir. */
    const git = async (sn, kosul) => { for (let i = 0; i < sn * 30; i++) { for (const p of [A, B]) if (!p.isClosed()) await p.evaluate(() => { window.__tik(1000 / 60); window.__tik(1000 / 60); }); if (kosul && await kosul()) return; } if (kosul) throw new Error('beklenen olmadı: ' + JSON.stringify(await durum(A))); };
    const ikisi = (e) => async () => (await durum(A)).evre === e && (await durum(B)).evre === e;
    await expect(A.locator('#adO')).toHaveText('%50 <b>Bora');
    await expect(B.locator('#adO')).toHaveText('Ayşegül Şah…');
    await git(6, ikisi('oyna'));
    await kenara(A);
    await oyna(B, (s) => s.skor[1] === 1, 60000 * agir, A);                       // misafir de gol atar
    await git(1);
    expect([(await durum(A)).skor, (await durum(B)).skor]).toEqual([[0, 1], [0, 1]]);
    await kenara(B);
    await oyna(A, (s) => s.evre === 'son', 110000 * agir, B);
    await git(1);
    await expect(A.locator('#sonSoz')).toHaveText('Kazandın!');
    await expect(B.locator('#sonSoz')).toHaveText('Bu maçı Ayşegül Şah… kazandı. İyi oynadın!');
    expect((await durum(A)).skor[0]).toBe(7);
    expect((await durum(B)).skor).toEqual((await durum(A)).skor);
    expect(Object.keys(await veri(A, '/hostState')).sort()).toEqual(['cd', 'gx', 'gy', 'hx', 'hy', 'ls', 'ph', 'pvx', 'pvy', 'px', 'py', 'sg', 'sh']);
    expect(Object.keys(await veri(A, '/guestInput')).sort()).toEqual(['px', 'py']);
    const say = (p, y) => p.evaluate((x) => window.__rtdb.writes.filter((w) => w.path.endsWith(x)).length, y), yazim = async () => [await say(A, 'hostState'), await say(B, 'guestInput')];
    const once = await yazim();
    await git(1.5);
    expect(await yazim(), 'bitince yazım durur').toEqual(once);
    await B.locator('#yeniden').click();
    await git(0.3);
    await expect(A.locator('#sonSoz')).toHaveText('Kazandın! %50 <b>Bora hazır!');
    await expect(B.locator('#sonSoz')).toContainText('Arkadaşını bekliyoruz…');
    await expect(B.locator('#tek')).toBeHidden();
    await git(11);
    await expect(B.locator('#tek'), 'kurucu 10 sn basmazsa tek başına yolu açılır').toBeVisible();
    await A.locator('#yeniden').click();
    await git(6, ikisi('oyna'));
    expect([(await durum(A)).skor, (await durum(B)).skor]).toEqual([[0, 0], [0, 0]]);
    await expect(B.locator('#son')).toBeHidden();
    const t0 = await yazim();
    await git(3);
    const t1 = await yazim();
    expect((t1[0] - t0[0]) / 3, 'kurucu yazımı / sn').toBeLessThanOrEqual(31);
    expect((t1[1] - t0[1]) / 3, 'misafir yazımı / sn').toBeLessThanOrEqual(26);
    expect(Math.min(t1[0] - t0[0], t1[1] - t0[1])).toBeGreaterThan(55);
    // Misafir gider: 6 sn sonra "Rakip ayrıldı", yazım yok, oda dalı yeniden doğmaz, tek başına sürer
    await B.close();
    await A.evaluate(() => window.__rtdb.set('lobbies/ABCDE', null));
    await git(8, () => A.evaluate(() => window.__tuvalYazi.has('Rakip ayrıldı')));
    await git(1);
    expect(await veri(A, ''), 'oda yeniden doğmaz').toBeNull();
    await A.locator('#tek').click();
    await A.waitForURL(/index\.html\?basla=1$/);
    await A.waitForFunction(() => window.HokeyDurum && HokeyDurum().kip === 'okul');
    expect(hatalar).toEqual([]);
});

/* Öteki sayfanın yazdığı `ms` (sanal) sonra ulaşır: kopru'dan ÖNCE eklenir, __agVer() vakti geleni verir. */
function gecikmeliAg(ms) {
    const B = window.BroadcastChannel, K = [];
    window.BroadcastChannel = class extends B { set onmessage(f) { super.onmessage = (e) => K.push({ t: performance.now() + ms, f: () => f(e) }); } };
    window.__agVer = () => { while (K.length && K[0].t <= performance.now()) K.shift().f(); };
}
/* Sayfada: EKRANDA GÖRDÜĞÜ diskin arkasına geçip içinden ileri savuran, sonra kalesine dönen çocuk (i: 0 kurucu, 1 misafir). Her karede diskle tokmağının iç içeliğini ölçer. */
function oyuncu(i) {
    const s = window.__olcu = { kare: 0, ic: 0, en: 0, vurus: 0 }, Y = (y) => (i ? y : 800 - y); let vur = 0, h0 = 0, el = [240, 110], n = 0;
    window.__oyna = () => {
        const d = HokeyDurum(), k = { x: d.disk.x, y: Y(d.disk.y) }; let x = 240 + (k.x - 240) * 0.5, y = 110;
        if (d.evre !== 'oyna') vur = 0; else if (vur) { vur--; x = k.x + 6; y = k.y + 60; } else if (k.y < 395) {
            const on = k.y < el[1] + 10; x = k.x + (on ? (k.x < 240 ? 80 : -80) : (n++ % 200 < 100 ? 14 : -14)); y = Math.max(46, k.y - 74); if (!on && Math.hypot(el[0] - x, el[1] - y) < 30) vur = 7;
        }
        const u = Math.hypot(x - el[0], y - el[1]) || 1, a = Math.min(vur ? 34 : 22, u) / u; el = [el[0] + (x - el[0]) * a, el[1] + (y - el[1]) * a];
        const e = d.ekran(el[0], Y(el[1]));
        document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: e[0], clientY: e[1], bubbles: true }));
        window.__agVer(); window.__tik(1000 / 60);
        const q = HokeyDurum(), g = 46 - Math.hypot(q.disk.x - q.tokmak[i][0], q.disk.y - q.tokmak[i][1]), h = (i ? 1 : -1) * q.disk.vy;
        if (q.evre !== 'oyna') { h0 = 0; return; }
        s.kare++; if (g > 4) s.ic++; s.en = Math.max(s.en, g); if (h0 < 1 && h > 4 && g > -40) s.vurus++; h0 = h;
    };
}
test('çevrim içi, 90 ms gecikmeli ağ: disk misafirin tokmağının içinden geçmez, vurunca tokmağın önünden gider', async ({ context, hatalar }) => {
    test.setTimeout(150000);
    await context.addInitScript(gecikmeliAg, 90);
    const [A, B] = await ikili(context, 'Bora', 'Ada', 'GECIK', sanalSaat);
    const ilerle = (p) => p.evaluate(() => { for (let i = 0; i < 2; i++) { window.__agVer(); window.__tik(1000 / 60); } });
    await expect.poll(async () => { await ilerle(A); await ilerle(B); return (await durum(A)).evre + (await durum(B)).evre; }, { intervals: [0], timeout: 60000 }).toBe('oynaoyna');
    await A.evaluate(oyuncu, 0); await B.evaluate(oyuncu, 1);
    for (let i = 0; i < 900; i++) await Promise.all([A, B].map((p) => p.evaluate(() => { window.__oyna(); window.__oyna(); })));
    const [a, b] = [await A.evaluate(() => window.__olcu), await B.evaluate(() => window.__olcu)], ek = JSON.stringify([a, b]);
    for (const o of [a, b]) {
        expect(o.vurus, 'ikisi de vurdu ' + ek).toBeGreaterThan(8);
        expect(o.ic / o.kare, 'iç içe geçen kare payı ' + ek).toBeLessThanOrEqual(0.005);
        expect(o.en, 'en derin ' + ek).toBeLessThanOrEqual(9);
    }
    expect(hatalar).toEqual([]);
});

test('çevrim içi: kopan arkadaş 6 sn içinde dönerse maç 3-2-1 ile sürer; P mola vermez; susan kurucu beklenir', async ({ context, hatalar }) => {
    test.setTimeout(150000);
    const [A, B] = await ikili(context, 'Bora', 'Ada', 'KOPMA');
    await evre(A, 'oyna');
    await A.keyboard.press('KeyP');
    await expect(A.locator('.edu-toast')).toHaveText('Arkadaşın oynuyor, mola yok.');
    expect((await durum(A)).mola).toBe(false);
    const var1 = (v) => B.evaluate((x) => window.__rtdb.set('lobbies/KOPMA/hh/presence/guest', x), v);
    await var1(null);
    await evre(A, 'koptu');
    const d = (await durum(A)).disk;
    await A.waitForTimeout(2500);
    expect((await durum(A)).disk, 'disk donar').toEqual(d);
    await var1(true);
    await evre(A, 'say'); await evre(B, 'say');
    await evre(A, 'oyna'); await evre(B, 'oyna');
    // Kurucu susarsa misafir bekler, dönünce sürer
    await A.evaluate(() => { window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__bekleyen = f; return 0; }; });
    await B.waitForFunction(() => /Bağlantı bekleniyor/.test(HokeyDurum().yazi), null, { timeout: 20000 });
    await A.evaluate(() => { window.requestAnimationFrame = window.__raf; window.__raf(window.__bekleyen); });
    await B.waitForFunction(() => HokeyDurum().yazi === '');
    // Kurucu çıkar: misafir takılıp kalmaz
    await A.close();
    await B.evaluate(() => window.__rtdb.set('lobbies/KOPMA/hh', null));
    await evre(B, 'ayrildi', 30000);
    await expect(B.locator('#tek')).toBeVisible();
    expect(hatalar).toEqual([]);
});

test('çevrim içi: Firebase yoksa "Bağlantı kurulamadı" ve tek başına oynama yolu', async ({ page, hatalar }) => {
    await ac(page, [844, 344], '?role=guest&lobbyId=YOK&name=Bora');
    await expect(page.locator('#sonSoz')).toHaveText('Bağlantı kurulamadı');
    await page.locator('#sonMenu').click();
    await expect(page.locator('#menu')).toBeVisible();
    expect(hatalar).toEqual([]);
});
