// Labirent Avcısı: klavye ve parmakla gerçek oynayış, yanlış harf, bulut, mola, bölüm geçişi, kayıt, her ekranda sığma.
// Labirent, adil yerleşim ve bot: labirent-avcisi-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, STATS, BOLUMLER, Labirent, LabirentMotor, Sahne, startLevel, dosya */
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('labirent_stats')) localStorage.setItem('labirent_stats', k); }, kayit);
    await page.goto('/games/labirent-avcisi/index.html');
    await page.evaluate(() => Sahne.G.hazir);
    return hatalar;
}
/** Sıradaki harfe, öteki harflere değmeden ilk adım (oyunu bilen çocuk) */
const yon = (page) => page.evaluate(() => {
    const D = G.D, L = Labirent;
    if (!D || G.state !== 'playing') return G.state === 'playing' ? -1 : -2;
    const h = LabirentMotor.siradaki(D), z = D.zip, bas = z.y >= 0 ? L.komsu(D.L, z.i, z.y) : z.i, e = new Set(D.taslar.filter((t) => t.h !== h).map((t) => t.i));
    const t = D.taslar.find((o) => o.h === h && !o.ucus);
    return t ? L.ilkAdim(D.L, bas, t.i, false, (i) => e.has(i)) : -1;
});
const TUSLAR = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
/** Bölüm bitene kadar tuşlara gerçekten basar */
async function klavyeyleBitir(page) {
    let basili = -1;
    for (let k = 0; k < 900; k++) {
        const y = await yon(page);
        if (y === -2) break;
        if (y !== basili) { if (y >= 0) await page.keyboard.down(TUSLAR[y]); if (basili >= 0) await page.keyboard.up(TUSLAR[basili]); basili = y; }
        await page.waitForTimeout(25);
    }
    if (basili >= 0) await page.keyboard.up(TUSLAR[basili]);
}
const olay = (page, tip, x, y, id = 7) => page.evaluate(([t, X, Y, i]) => document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', isPrimary: true, clientX: X, clientY: Y, bubbles: true })), [tip, x, y, id]);

test('ilk bölüm klavyeyle: kelime yazılır, pencere açılmadan sıradaki bölüme geçer, kayıt kalır', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.lvlBtn:enabled')).toHaveCount(1);
    await page.locator('#bPlay').click();
    await expect(page.locator('#toast')).toContainText('Harfleri sırayla topla');
    await expect(page.locator('.hk')).toHaveCount(3);
    const kelime = await page.evaluate(() => G.D.kelimeler[0]);
    expect(await page.locator('#kutular').innerText()).toMatch(new RegExp([...kelime].join('\\s*')));
    await klavyeyleBitir(page);
    await expect(page.locator('#kartYazi')).toHaveText(kelime);
    await expect(page.locator('#toast')).toContainText('Bölüm tamam! ★★★ Sıradaki: 2. bölüm');
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => [G.no, G.state].join()), { timeout: 5000 }).toBe('1,playing');
    await page.reload();
    await expect(page.locator('.lvlBtn:enabled')).toHaveCount(2);
    expect(await page.evaluate(() => [STATS.words, STATS.plays, STATS.ilerleme.acik, STATS.ilerleme.yildiz[0], STATS.best[1]])).toEqual([1, 1, 2, 3, 3 * 40 + 300]);
    const kuyruk = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(kuyruk[0]).toMatchObject({ gameId: 'labirent-avcisi', score: 420, tier: 1, stats: { words: 1 } });
    expect(hatalar).toEqual([]);
});

test('parmak: kayar kaymaz yürür, bırakmadan döner, fiske yol ayrımına götürür, dokunuş bir adım attırır', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    const [y1, y2, bas] = await page.evaluate(() => {               // iki adımlık dönüşlü yol
        const D = G.D, L = Labirent; D.taslar = D.taslar.map((t) => ({ ...t, soluk: 1e6 }));
        for (let i = 0; i < D.L.W * D.L.H; i++) for (const a of L.yollar(D.L, i)) for (const b of L.yollar(D.L, L.komsu(D.L, i, a))) if (a % 2 !== b % 2) { D.zip.i = i; return [a, b, i]; }
        return [-1, -1, -1];
    });
    const V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    await olay(page, 'pointerdown', 200, 500);
    await olay(page, 'pointermove', 200 + V[y1][0] * 22, 500 + V[y1][1] * 22);
    await expect.poll(() => page.evaluate(() => G.D.zip.y), { message: 'parmak kalkmadan yürür' }).toBe(y1);
    await olay(page, 'pointermove', 200 + V[y1][0] * 22 + V[y2][0] * 60, 500 + V[y1][1] * 22 + V[y2][1] * 60);
    await expect.poll(() => page.evaluate(() => G.D.zip.yon), { message: 'ilk açıklıkta döner' }).toBe(y2);
    await olay(page, 'pointerup', 200, 500);
    await expect.poll(() => page.evaluate(() => G.D.zip.y), { message: 'bırakınca oda ortasında durur' }).toBe(-1);

    // hızlı fiske
    await page.evaluate(([i]) => { G.D.zip.i = i; G.D.zip.y = -1; }, [bas]);
    await olay(page, 'pointerdown', 200, 500); await olay(page, 'pointermove', 200 + V[y1][0] * 40, 500 + V[y1][1] * 40); await olay(page, 'pointerup', 200 + V[y1][0] * 40, 500 + V[y1][1] * 40);
    await expect.poll(() => page.evaluate(([i, y]) => { const z = G.D.zip, L = G.D.L; return z.y === -1 && z.i !== i && (Labirent.yollar(L, z.i, true).length !== 2 || !Labirent.acikMi(L, z.i, y, true)); }, [bas, y1])).toBe(true);

    // Zıp'ın yanına dokunuş
    const [x, y] = await page.evaluate(([i, a]) => { const D = G.D; D.zip.i = i; D.zip.y = -1; const p = LabirentMotor.konum(D.L, D.zip); return [Sahne.ex(p.x + Labirent.DX[a]), Sahne.ey(p.y + Labirent.DY[a])]; }, [bas, y1]);
    await olay(page, 'pointerdown', x, y); await olay(page, 'pointerup', x, y);
    await expect.poll(() => page.evaluate(() => [G.D.zip.i, G.D.zip.y].join())).toBe(await page.evaluate(([i, a]) => [Labirent.komsu(G.D.L, i, a), -1].join(), [bas, y1]));

    // yarıda kesilen dokunuş (bildirim, hareket çubuğu) Zıp'ı yürür bırakmaz
    await olay(page, 'pointerdown', 200, 500); await olay(page, 'pointermove', 200 + V[y1][0] * 30, 500 + V[y1][1] * 30); await olay(page, 'pointercancel', 200, 500);
    expect(await page.evaluate(() => G.D.istek)).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('yanlış harf kelimeyi bozmaz, buluta değince yalnız son harf uçar, yıldızlar buna göre söner', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => { startLevel(1); G.D.bulutlar[0].uyku = 1e6; });
    const [kelime, yanlisHarf] = await page.evaluate(() => {        // önce ilk harf, sonra sırası gelmeyen bir harf
        const D = G.D, k = D.kelimeler[0]; D.zip.i = D.taslar.find((t) => t.h === k[0]).i; window.ilkAdim();
        return [k, [...k].slice(2).find((h) => h !== k[1])];
    });
    await expect(page.locator('.hk.dolu')).toHaveText([kelime[0]]);
    await page.evaluate((h) => { G.D.zip.i = G.D.taslar.find((t) => t.h === h).i; }, yanlisHarf);
    await expect.poll(() => page.evaluate(() => G.balon)).toBe('Önce ' + kelime[1]);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => [G.D.yanlis, G.D.hNo]), 'üstünde dururken bir kez sayılır, harf geri gitmez').toEqual([1, 1]);
    await expect(page.locator('.hedef.gitti')).toHaveCount(0);
    const tas = await page.evaluate(() => { const D = G.D; D.zip.dokunma = 0; D.bulutlar[0].i = D.zip.i; D.bulutlar[0].y = -1; return D.taslar.length; });
    await expect.poll(() => page.evaluate(() => G.D.carpma)).toBe(1);
    await expect(page.locator('.hk.dolu')).toHaveCount(0);
    expect(await page.evaluate(() => [G.D.taslar.length, G.D.zip.sersem > 0, G.D.taslar.every((t) => t.i >= 0)])).toEqual([tas + 1, true, true]);
    await page.evaluate(() => { G.D.yanlis = 2; G.D.carpma = 2; window.yildizGoster(); });
    await expect(page.locator('.hedef.gitti')).toHaveCount(2);
    expect(hatalar).toEqual([]);
});

test('P duraklatır, Esc duraklatmaz; molada ve sekme gizliyken hiçbir süre akmaz; oyun ilk adımı bekler', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => startLevel(6));
    const once = await page.evaluate(() => G.D.bulutlar.map((b) => b.i + '/' + b.t).join());
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => [G.D.sure, G.D.bulutlar.map((b) => b.i + '/' + b.t).join()]), 'ilk adıma kadar bulutlar da bekler').toEqual([0, once]);
    await page.keyboard.down('ArrowUp'); await page.waitForTimeout(150);
    await page.evaluate(() => { G.D.don = 5; });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => G.state)).toBe('playing');
    await page.keyboard.press('p');
    await expect(page.locator('#pauseVeil')).toHaveClass(/show/);
    const don = await page.evaluate(() => [G.D.don, G.D.sure]);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => [G.D.don, G.D.sure])).toEqual(don);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('p');
    await expect(page.locator('#pauseVeil')).not.toHaveClass(/show/);
    expect(await page.evaluate(() => G.D.istek), 'molada bırakılan tuş basılı kalmaz').toEqual([]);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    expect(await page.evaluate(() => G.state)).toBe('paused');
    await page.locator('#bQuit').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('telefon oyun ortasında dönünce labirent çevrilir, toplanan harf ve taşlar yerinde kalır', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    const durum = () => page.evaluate(() => { const D = G.D, c = (i) => D.dik ? [Math.floor(i / D.L.W), i % D.L.W] : [i % D.L.W, Math.floor(i / D.L.W)]; return { dik: D.dik, zip: c(D.zip.i), hNo: D.hNo, tas: D.taslar.map((t) => t.h + c(t.i)).sort() }; });
    await page.evaluate(() => { startLevel(10); const D = G.D; D.zip.i = D.taslar.find((t) => t.h === D.kelimeler[0][0]).i; D.bulutlar.forEach((b) => { b.uyku = 1e6; }); window.ilkAdim(); });
    await expect.poll(() => page.evaluate(() => G.D.hNo)).toBe(1);
    await page.keyboard.press('p');
    const a = await durum();
    expect(a.dik).toBe(true);
    await page.setViewportSize({ width: 780, height: 390 });
    await expect.poll(async () => (await durum()).dik).toBe(false);
    const b = await durum();
    expect({ ...b, dik: true }).toEqual(a);
    await page.setViewportSize({ width: 390, height: 780 });
    await expect.poll(async () => (await durum()).dik).toBe(true);
    expect(await durum()).toEqual(a);
    expect(hatalar).toEqual([]);
});

test('son bölümden sonra sonuç penceresi açılır; eski ve bozuk kayıt oyunu bozmaz', async ({ page }) => {
    const hatalar = await ac(page, JSON.stringify({ plays: 7, words: 30, best: { 1: 999, 4: 50 } }));
    await expect(page.locator('.lvlBtn:enabled')).toHaveCount(1);
    expect(await page.evaluate(() => [STATS.plays, STATS.words, STATS.best[1]])).toEqual([7, 30, 999]);
    await page.evaluate(() => { startLevel(19); window.ilkAdim(); const D = G.D; D.bulutlar = []; D.kNo = 2; D.hNo = [...D.kelimeler[2]].length - 1; D.taslar = [{ h: D.kelimeler[2].slice(-1), i: D.zip.i, soluk: 0, icinde: false, yas: 1, ucus: null }]; });
    await expect(page.locator('#endVeil')).toHaveClass(/show/, { timeout: 8000 });
    await expect(page.locator('#endOzet')).toContainText('3 / 60 yıldız');
    await page.locator('#endMenu').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    expect(await page.evaluate(() => [STATS.best[1], STATS.plays])).toEqual([999, 8]);
    for (const bozuk of ['{{', '5', 'null', '{"ilerleme":{"acik":"x","yildiz":7},"best":3}', '{"ilerleme":{"acik":99,"yildiz":{"0":9}}}']) {
        await page.evaluate((k) => localStorage.setItem('labirent_stats', k), bozuk);
        await page.reload();
        await expect(page.locator('.lvlBtn')).toHaveCount(20);
        await page.locator('.lvlBtn').first().click();
        await expect(page.locator('.hk')).toHaveCount(3);
    }
    expect(hatalar).toEqual([]);
});

test('bütün kelime resimleri açılır, hiçbir yerde emoji yok', async ({ page }) => {
    const hatalar = await ac(page);
    const kotu = await page.evaluate(async () => {
        const K = [...new Set(BOLUMLER.flatMap((b) => b.havuz))];
        const S = await Promise.all(K.map((k) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.width ? '' : k); i.onerror = () => r(k); i.src = `../../assets/images/oyun/labirent-avcisi/kelime/${dosya(k)}.svg`; })));
        return S.filter(Boolean);
    });
    expect(kotu).toEqual([]);
    const metin = await page.evaluate(() => { let m = document.body.innerHTML; for (let i = 0; i < 20; i++) { startLevel(i); m += document.body.innerHTML; } return m; });
    expect(metin.match(/\p{Extended_Pictographic}/gu)).toBeNull();
    expect(hatalar).toEqual([]);
});

for (const [ad, w, h] of [['1366×768', 1366, 768], ['1280×720', 1280, 720], ['390×780', 390, 780], ['360×640', 360, 640], ['320×568', 320, 568], ['844×390', 844, 390], ['tablet', 768, 1024], ['1920×1080', 1920, 1080],
    ['site içi 360×640', 328, 548], ['site içi 320×568', 288, 476], ['site içi 844×390', 828, 328], ['site içi 740×360', 724, 298]]) {
    test(`${ad}: menü ve 20 bölüm ekrana sığar, harfler okunur`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, JSON.stringify({ words: 1200, ilerleme: { acik: 20, yildiz: Object.fromEntries([...Array(20).keys()].map((i) => [i, 3])) } }));
        const tasan = () => page.evaluate(() => [...document.querySelectorAll('.lvlBtn, #menuBas, .dunya, .dunya h2, #bPlay, #bestLine, #defter, #bPause, #kutular, .hk, #resimKutu, #bolumAd, .hedef, #toast, .oy-kart, .oy-dugme, .oy-sessiz')].filter((e) => e.getClientRects().length).filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (e.id !== 'resimKutu' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)));
        }).map((e) => (e.id || e.className) + ': ' + e.textContent.trim().slice(0, 24) + ' ' + [e.getBoundingClientRect().top, e.getBoundingClientRect().bottom, e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight].map(Math.round)));
        const kucuk = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).filter((b) => { const r = b.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((b) => b.id || b.textContent));
        await expect(page.locator('.lvlBtn:enabled')).toHaveCount(20);
        expect(await tasan(), 'menü').toEqual([]);
        expect(await kucuk(), 'menü dokunma hedefleri').toEqual([]);
        for (let i = 0; i < 20; i++) {
            await page.evaluate((n) => { startLevel(n); G.D.kelimeler[0] = BOLUMLER[n].havuz.slice().sort((a, b) => b.length - a.length)[0]; G.D.gizli = []; window.kelimeGoster(); }, i);
            expect(await tasan(), `${i + 1}. bölüm`).toEqual([]);
            const o = await page.evaluate(() => { const L = G.D.L, k = Sahne.olcek(), d = document.getElementById('defter').getBoundingClientRect(), y = document.body.classList.contains('yatik'); return { harf: Sahne.harfBoyu(), sol: Sahne.ex(0) - 61 * k, sag: Sahne.ex(L.W - 1) + 61 * k, ust: Sahne.ey(0) - 75 * k, alt: Sahne.ey(L.H - 1) + 58 * k, d: y ? d.right : d.bottom, y }; });
            expect(o.harf, `${i + 1}. bölüm harf boyu`).toBeGreaterThanOrEqual(18);
            expect([o.sol >= (o.y ? o.d : -0.5), o.ust >= (o.y ? -0.5 : o.d), o.sag <= w + 0.5, o.alt <= h + 0.5], `${i + 1}. bölüm labirent alanı ${JSON.stringify(o)}`).toEqual([true, true, true, true]);
        }
        expect(await kucuk(), 'oyun dokunma hedefleri').toEqual([]);
        await page.locator('#bPause').click();
        expect(await tasan(), 'mola').toEqual([]);
        await page.evaluate(() => { document.getElementById('pauseVeil').classList.remove('show'); document.getElementById('endVeil').classList.add('show'); });
        expect(await tasan(), 'sonuç').toEqual([]);
        expect(hatalar).toEqual([]);
    });
}
