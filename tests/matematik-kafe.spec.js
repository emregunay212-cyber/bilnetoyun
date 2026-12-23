// Matematik Kafe: üç girdi biçimi, yanlışta çözüm fişi, gün geçişi, kayıt, mola, her ekranda sığma. Sorular: matematik-kafe-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, S, M, STATS, GOR, gunBasla, siradaki, siparisAc, yanlis, cozumTamam, girisYaz, gunBitti */
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('matkafe_stats')) localStorage.setItem('matkafe_stats', JSON.stringify(k)); }, kayit);
    await page.goto('/games/matematik-kafe/index.html');
    await page.evaluate(async () => { await GOR.hazir; await Promise.all([...document.fonts].map((f) => f.load())); });
    return hatalar;
}
const soruda = (page, i) => expect.poll(() => page.evaluate(() => (G.evre === 'soru' ? G.i : -1)), { timeout: 12000 }).toBe(i);
const yanitNe = (page) => page.evaluate(() => G.sip.a);
/** İstenen günün ilk siparişini bekletmeden açar */
const gun = (page, no, tohum = 7) => page.evaluate(([n, t]) => { G.tohum = t; gunBasla(n); G.isler = []; document.getElementById('afis').hidden = true; siradaki(); G.isler = []; for (let k = 0; k < 40; k++) S.ilerle(0.05); siparisAc(); }, [no, tohum]);

test('matematik-kafe: ilk gün klavyeyle baştan sona; pencere açılmadan ikinci gün, kayıt ve puan', async ({ page }) => {
    test.setTimeout(70000);
    const hatalar = await ac(page);
    await expect(page.locator('.gun:enabled')).toHaveCount(1);
    await page.locator('#ac').click();
    await soruda(page, 0);
    await expect(page.locator('.satir.parla'), 'ilk siparişte simit satırı parlar').toHaveAttribute('data-u', 'simit');
    expect(await yanitNe(page)).toBe(10);
    for (let i = 0; i < 5; i++) {
        await soruda(page, i);
        await page.keyboard.type(String(await yanitNe(page)));
        await page.keyboard.press('Enter');
        await expect(page.locator('#fis')).toHaveClass(/iyi/);
    }
    await expect(page.locator('#afis')).toContainText('Gün bitti');
    await expect(page.locator('#afis .y img:not(.bos)')).toHaveCount(3);
    await expect(page.locator('.edu-toast.show')).toContainText('Sıradaki: Aynısından birkaç tane');
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => G.no), { timeout: 6000 }).toBe(1);
    const k = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('matkafe_stats')), q: JSON.parse(localStorage.getItem('bilnet_score_queue')) }));
    expect(k.s).toMatchObject({ plays: 1, served: 5, lost: 0, gun: { '1-1': 3 } });
    expect(k.s.best['1']).toBeGreaterThan(0);
    expect(k.q).toHaveLength(1);
    expect(k.q[0]).toMatchObject({ gameId: 'matematik-kafe', tier: 1, score: k.s.best['1'], stats: { served: 5, lost: 0, tips: k.s.bestTip, wrongTries: 0 } });
    await page.reload();
    await expect(page.locator('.gun:enabled'), 'kayıt kalıcı').toHaveCount(2);
    expect(hatalar).toEqual([]);
});

test('matematik-kafe: fareyle yazıp Enter\'a basınca sonraki müşterinin kutusu boştur', async ({ page }) => {
    await ac(page);
    await gun(page, 2);
    for (const d of String(await yanitNe(page))) await page.locator(`#gTus [data-t="${d}"]`).click();
    expect(await page.evaluate(() => document.activeElement.className), 'ekran tuşu odak almaz').not.toContain('tus');
    await page.keyboard.press('Enter');
    await soruda(page, 1);
    await expect(page.locator('#sayi')).toHaveText('?');
    await page.keyboard.press('Enter'); await page.keyboard.press('.');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => [G.yanlis, G.deneme, G.giris]), 'boş yanıt yanlış sayılmaz').toEqual([0, 0, '']);
    await page.keyboard.type('12345'); await expect(page.locator('#sayi')).toHaveText('123');
    await page.keyboard.press('Backspace'); await expect(page.locator('#sayi')).toHaveText('12');
});

test('matematik-kafe: yanlışta ipucu, ikinci yanlışta çözüm yazıyla kalır; benzeri günün sonuna eklenir', async ({ page }) => {
    await ac(page);
    await gun(page, 8);
    const s = await page.evaluate(() => ({ n: G.gun.siparis.length, a: G.sip.a, adim: M.cozum(G.sip) }));
    const yanlisYaz = async () => { await page.keyboard.type(String(s.a + 1)); await page.keyboard.press('Enter'); };
    await yanlisYaz();
    const fis = page.locator('#fisAdim'), duz = async () => (await fis.innerText()).replace(/\u00a0/g, ' ');
    expect(await duz()).toContain(s.adim[0]); expect(await duz()).toContain('= ?');
    await expect(page.locator('#sayi')).toHaveText('?');
    await page.waitForTimeout(2600);
    expect(await duz(), 'ipucu en az 2,5 sn durur').toContain(s.adim[0]);
    await yanlisYaz();
    await expect(page.locator('#kasa')).toHaveClass(/cozum/);
    for (const x of s.adim) expect(await duz()).toContain(x);
    await page.waitForTimeout(2600);
    await expect(page.locator('#fisTamam')).toBeVisible();
    expect(await duz()).toContain(s.adim.at(-1));
    await page.locator('#fis').click({ position: { x: 20, y: 20 } });
    await soruda(page, 1);
    const son = await page.evaluate(() => ({ n: G.gun.siparis.length, tur: G.gun.siparis.at(-1).tur, y: G.yanlis, v: G.verilen, b: G.bahsis }));
    expect(son).toEqual({ n: s.n + 1, tur: 'karma', y: 2, v: 1, b: 0 });
});

test('matematik-kafe: para üstünde doğru toplamı veren her birleşim doğrudur; tabaktan geri alınır', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 358, height: 688 }, hasTouch: true, isMobile: browser.browserType().name() !== 'firefox', locale: 'tr-TR' }), page = await c.newPage(), hatalar = await ac(page);
    await gun(page, 5);
    const a = await yanitNe(page), koy = (p) => page.locator(`#cekmece [data-p="${p}"]`).tap();
    expect(a).toBe(20);
    await koy(50); await expect(page.locator('#sayi')).toHaveText('50');
    await page.locator('#tabak [data-geri="50"]').tap(); await expect(page.locator('#sayi')).toHaveText('0');
    await koy(10); for (let i = 0; i < 5; i++) await koy(1); await koy(5);       // 10 + 5×1 + 5: en az para değil, yine doğru
    await expect(page.locator('#tabak [data-geri="1"]')).toContainText('×5');
    await page.locator('#pVer').tap();
    await expect(page.locator('#fis')).toHaveClass(/iyi/);
    await soruda(page, 1);
    // klavye: 1-6 para koyar, Backspace son parayı alır
    await page.keyboard.press('3'); await page.keyboard.press('6'); await expect(page.locator('#sayi')).toHaveText('110');
    await page.keyboard.press('Backspace'); await expect(page.locator('#sayi')).toHaveText('10');
    expect(await page.evaluate(() => S.durum().para)).toBe(50);
    expect(hatalar).toEqual([]);
    await c.close();
});

test('matematik-kafe: tarif siparişinde pano tarife döner, sayılan malzeme tepsiye dizilir', async ({ page }) => {
    await ac(page);
    await gun(page, 10);
    await expect(page.locator('#tarifL')).toBeVisible(); await expect(page.locator('#fiyat')).toBeHidden();
    const a = await yanitNe(page);
    for (let i = 0; i < 15; i++) await page.locator('#sArt').click();
    await expect(page.locator('#sayi')).toHaveText('12');
    for (let i = 12; i > a; i--) await page.keyboard.press('-');
    await expect(page.locator('#sayi')).toHaveText(String(a));
    expect(await page.evaluate(() => S.durum().tepsi)).toBe(a);
    await page.locator('#sVer').click();
    await expect(page.locator('#fis')).toHaveClass(/iyi/);
});

test('matematik-kafe: P molaya alır, Esc almaz; molada süre durur, sekme gizlenince de durur', async ({ page }) => {
    await ac(page);
    await gun(page, 1);
    await page.keyboard.press('Escape'); await expect(page.locator('#molaPerde')).toBeHidden();
    await page.keyboard.press('p'); await expect(page.locator('#molaPerde')).toBeVisible();
    const t = await page.evaluate(() => G.gecen);
    await page.keyboard.type('5'); await page.waitForTimeout(500);
    expect(await page.evaluate(() => [G.gecen, G.giris])).toEqual([t, '']);
    await page.keyboard.press('p'); await expect(page.locator('#molaPerde')).toBeHidden();
    await expect.poll(() => page.evaluate(() => G.gecen)).toBeGreaterThan(t);
    await page.locator('#bMola').click(); await page.keyboard.press('Enter'); await expect(page.locator('#molaPerde'), 'Enter Devam düğmesine basar').toBeHidden();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#molaPerde')).toBeVisible();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#mTakvim').click(); await expect(page.locator('#menu')).toBeVisible();
});

test('matematik-kafe: zaman yalnız kalbi azaltır; müşteri gitmez', async ({ page }) => {
    await ac(page);
    await gun(page, 0);
    await expect(page.locator('#kalpler .gitti')).toHaveCount(0);
    await page.evaluate(() => { G.gecen = 13; }); await expect(page.locator('#kalpler .gitti')).toHaveCount(1);
    await page.evaluate(() => { G.gecen = 900; }); await expect(page.locator('#kalpler .gitti')).toHaveCount(2);
    await page.keyboard.type('10'); await page.keyboard.press('Enter');
    await soruda(page, 1);
    expect(await page.evaluate(() => [G.bahsis, G.verilen])).toEqual([10, 1]);
});

test('matematik-kafe: eski kayıt okunur, sayılar korunur, zorluğun bölümleri açık gelir', async ({ page }) => {
    const eski = { plays: 12, served: 80, lost: 9, bestTip: 140, best: { 1: 410, 2: 300, 3: 0, 4: 0 } };
    const hatalar = await ac(page, eski);
    await expect(page.locator('.gun:enabled')).toHaveCount(8);
    await expect(page.locator('#rekor')).toContainText('80 müşteri');
    await page.locator('.gun[data-no="5"]').click();
    await page.evaluate(() => { G.puan = 5; G.verilen = 6; G.isler = []; gunBitti(); });
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('matkafe_stats')));
    expect(s).toMatchObject({ plays: 13, served: 86, lost: 9, bestTip: 140, best: { 1: 410, 2: 300, 3: 0, 4: 0 }, gun: { '2-2': 3 } });
    expect(hatalar).toEqual([]);
});

test('matematik-kafe: bölüm bitince süs gelir; yirminci günden sonra tek pencere', async ({ page }) => {
    await ac(page, { gun: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`${Math.floor(i / 4) + 1}-${i % 4 + 1}`, 3])), best: { 4: 900 } });
    await gun(page, 19);
    expect(await page.evaluate(() => G.susVar)).toEqual([true, true, true, true, false]);
    await page.evaluate(() => { G.puan = 700; G.verilen = 8; G.isler = []; gunBitti(); });
    await expect(page.locator('#afis')).toContainText('En İyi Kafe kupası', { timeout: 6000 });
    await expect(page.locator('#sonPerde')).toBeVisible({ timeout: 6000 });
    await expect(page.locator('#sonYazi')).toContainText('60 yıldızın 60 tanesi');
    expect(await page.evaluate(() => STATS.best[4]), 'rozetin baktığı rekor düşmez').toBe(900);
    await page.locator('#sTakvim').click(); await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('.gun:enabled')).toHaveCount(20);
});

// Oyun hub çerçevesinde açılır: çerçeve ekrandan 32 px dar, 92 px kısadır (yatay telefonda 16 ve 62)
const EKRAN = [['1366x768', 1334, 676], ['1280x720', 1248, 628], ['390x780', 358, 688], ['360x640', 328, 548], ['320x568', 288, 476], ['844x390', 828, 328], ['667x375', 651, 313], ['1024x768', 992, 676], ['390x780 tam', 390, 780], ['1920x1080', 1888, 988]];
for (const [ad, w, h] of EKRAN) {
    test(`matematik-kafe: ${ad} ekranda yirmi günün her siparişi sığar, hiçbir şey öbürünü örtmez`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const menu = await page.evaluate(() => {
            const H = [], k = (e) => e.getBoundingClientRect();
            for (const e of document.querySelectorAll('#menu button, #menu h1, .yaprak')) { const r = k(e); if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) H.push('menü taşıyor: ' + e.className + e.id + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); if (e.tagName === 'BUTTON' && (r.width < 43.9 || r.height < 43.9)) H.push('küçük: ' + e.className + Math.round(r.width) + 'x' + Math.round(r.height)); }
            return H;
        });
        expect(menu).toEqual([]);
        const kusur = await page.evaluate(() => {
            const H = new Set(), $ = (x) => document.getElementById(x), k = (e) => e.getBoundingClientRect(), EMOJI = /(?![\d#*])\p{Extended_Pictographic}/u;
            const ortus = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
            const gorunur = (e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && !e.hidden;
            const bak = (yer) => {
                // Ölçü, hareket bittikten sonraki yerden alınır. Az hareket ayarında punto değişimi de geçiştir ve üst öğeden alta iner: birkaç tur bitir.
                for (let n = 0; n < 5; n++) for (const a of document.getAnimations()) try { a.finish(); } catch (e) { a.cancel(); }
                const V = S.V, y = V.yuva[0], yuz = { left: y.x - 26 * y.k, right: y.x + 26 * y.k, top: V.y0 - 98 * y.k, bottom: V.y0 - 46 * y.k };
                const P = { pano: k($('pano')), hud: k($('hud')), kasa: k($('kasa')), yuz };
                if (!$('balon').hidden) P.balon = k($('balon'));
                const A = Object.keys(P);
                for (const a of A) { const r = P[a]; if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) H.add(`${yer}: ${a} ekran dışında ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
                A.forEach((a, i) => A.slice(i + 1).forEach((b) => { if (ortus(P[a], P[b])) H.add(`${yer}: ${a} ile ${b} üst üste`); }));
                if (P.balon && ortus(P.pano, k($('kalpler')))) H.add(`${yer}: kalpler panoyu örtüyor`);
                for (const e of document.querySelectorAll('#oyun button')) { if (!gorunur(e)) continue; const r = k(e); if (r.width < 43.9 || r.height < 43.9) H.add(`${yer}: küçük düğme ${e.id || e.dataset.t || e.className} ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) H.add(`${yer}: düğme dışarıda ${e.id || e.dataset.t}`); }
                for (const e of [$('fis'), $('tabak'), $('balon'), $('pano'), $('ekran'), ...document.querySelectorAll('.satir')]) {     // yazı ve resimler kendi kutusunun içinde (fişin yırtık kenarı ile kalpler süs, bilerek dışarı taşar)
                    if (!gorunur(e)) continue;
                    const kutu = k(e), q = document.createRange(); q.selectNodeContents(e);
                    const ic = [...e.querySelectorAll('canvas, img, button')].filter((x) => !x.closest('#kalpler')).map(k).concat(e.id === 'balon' ? [] : [...q.getClientRects()]).filter((r) => r.width && r.height);
                    for (const r of ic) if (r.left < kutu.left - 1.5 || r.right > kutu.right + 1.5 || r.top < kutu.top - 3 || r.bottom > kutu.bottom + 3) { H.add(`${yer}: ${e.id || e.className} taşıyor "${e.textContent.slice(0, 40)}" ${[r.left - kutu.left, kutu.right - r.right, r.top - kutu.top, kutu.bottom - r.bottom].map(Math.round)}`); break; }
                }
                for (const e of document.querySelectorAll('.satir .ad')) if (gorunur(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden') H.add(`${yer}: ad kesik "${e.textContent}"`);
                const q = document.createRange(); q.selectNodeContents($('soru'));
                if (P.balon && new Set([...q.getClientRects()].map((r) => Math.round(r.top))).size > 2) H.add(`${yer}: soru ikiden çok satır`);
                if (EMOJI.test($('oyun').textContent)) H.add(`${yer}: emoji`);
            };
            for (let g = 0; g < 20; g++) for (const t of [3, 11]) {
                G.tohum = t; gunBasla(g); G.isler = []; $('afis').hidden = true;
                for (let i = 0; i < M.GUN[g].sip.length; i++) {
                    siradaki(); G.isler = []; siparisAc(); bak(`${g + 1}. gün ${i + 1}. sipariş`);
                    if (G.sip.giris === 'para') { G.tabak = { 1: 2, 5: 1, 10: 1, 20: 1, 50: 1, 100: 1 }; girisYaz(); bak(`${g + 1}. gün dolu tabak`); G.tabak = {}; }
                    if (t === 3 || i < 2) { yanlis(); bak(`${g + 1}. gün ipucu`); yanlis(); bak(`${g + 1}. gün çözüm`); G.cozumT = 9; cozumTamam(); G.isler = []; }
                }
            }
            const tur = {};                                                       // aynı kusur yirmi gün boyunca tekrar yazılmasın
            for (const x of H) { const [yer, ne] = x.split(': '), a = ne.replace(/[\d"].*/, ''); (tur[a] = tur[a] || { n: 0, ilk: `${yer}: ${ne}` }).n++; }
            return Object.values(tur).map((t) => `${t.ilk} (${t.n} kez)`);
        });
        expect(kusur).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

test('matematik-kafe: ekran yan dönünce oyun sürer, sahne ve düğmeler yeniden yerleşir', async ({ page }) => {
    await page.setViewportSize({ width: 358, height: 688 });
    await ac(page);
    await gun(page, 7);
    await page.locator('#cekmece [data-p="10"]').click();
    await page.setViewportSize({ width: 828, height: 328 });
    await expect.poll(() => page.evaluate(() => S.V.w)).toBe(828);
    await expect(page.locator('#sayi')).toHaveText('10');
    const r = await page.locator('#pVer').boundingBox();
    expect(r.x + r.width).toBeLessThanOrEqual(828); expect(r.y + r.height).toBeLessThanOrEqual(328);
});
