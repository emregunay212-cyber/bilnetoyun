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
            const o = await page.evaluate(() => { const L = G.D.L, k = Sahne.olcek(), d = document.getElementById('defter').getBoundingClientRect(), y = document.body.classList.contains('yatik'); return { harf: Math.min(...[...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'].map((h) => Sahne.harfBoyu(h))), sol: Sahne.ex(0) - 61 * k, sag: Sahne.ex(L.W - 1) + 61 * k, ust: Sahne.ey(0) - 75 * k, alt: Sahne.ey(L.H - 1) + 58 * k, d: y ? d.right : d.bottom, y }; });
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

/* ── Denetim turu 1: her biri bulunan bir kusuru yakalar ── */
const HARFLER = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'];
const TAM = JSON.stringify({ words: 9, ilerleme: { acik: 20, yildiz: {} } });

for (const [ad, w, h, dpr] of [['site içi 320×568', 288, 476, 2], ['site içi 360×640', 328, 548, 2], ['site içi 390×780', 358, 688, 2], ['bilgisayar', 1334, 676, 1]]) {
    test(`harf taşı, ${ad}: 29 harfin noktası ve kuyruğu taşın iç alanında, noktalar gövdeden ayrı`, async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), page = await c.newPage(), hatalar = await ac(page, TAM);
        await page.evaluate(() => document.fonts.load('900 30px Nunito', 'ĞŞİ'));
        // Çizimin kendisi ölçülür: boş taş ile harfli taşın farkı harftir; boş taşın ortasıyla aynı renkteki alan iç yüzdür
        const sonuc = await page.evaluate(async (H) => {
            startLevel(19); await Sahne.yukle('kitap'); await new Promise((r) => setTimeout(r, 300));
            window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 60));
            const D = G.D, cv = document.getElementById('cv'), x = cv.getContext('2d'), o = Sahne.V.o, k = Sahne.olcek(), i = D.L.W * 3 + 2, kotu = [];
            D.bulutlar = []; D.kure = null; D.zip.i = D.L.W * D.L.H - 1;
            const X = Math.round((Sahne.ex(2) - 40 * k) * o), Y = Math.round((Sahne.ey(3) - 56 * k) * o), W = Math.round(80 * k * o), B = Math.round(90 * k * o);
            const cek = (h, parlak) => { D.kelimeler = [h]; D.kNo = D.hNo = 0; D.gecen = parlak ? 1e9 : 0; D.taslar = [{ h, i, soluk: 0, icinde: false, yas: 9, ucus: null }]; Sahne.ciz(D, { t: 0, zipT: 0, zip: '', yol: 0, balon: '', kol: null, durgun: true }); return x.getImageData(X, Y, W, B).data; };
            const parcaSay = (M) => { const g = new Set(); let n = 0; for (let p = 0; p < W * B; p++) if (M[p] && !g.has(p)) { let boy = 0; const q = [p]; g.add(p); while (q.length) { const a = q.pop(); boy++; for (const b of [a - 1, a + 1, a - W, a + W, a - W - 1, a - W + 1, a + W - 1, a + W + 1]) if (M[b] && !g.has(b)) { g.add(b); q.push(b); } } if (boy >= 3) n++; } return n; };
            for (const parlak of [false, true]) {
                const bos = cek(' ', parlak), orta = ((Math.round((Sahne.ey(3) - 9 * k) * o) - Y) * W + (W >> 1)) * 4;
                const ic = Array.from({ length: W * B }, (_, p) => [0, 1, 2].every((n) => Math.abs(bos[p * 4 + n] - bos[orta + n]) < 40));
                for (const h of H) {
                    const d = cek(h, parlak), fark = (p) => Math.abs(d[p * 4] - bos[p * 4]) + Math.abs(d[p * 4 + 1] - bos[p * 4 + 1]) + Math.abs(d[p * 4 + 2] - bos[p * 4 + 2]);
                    let tasan = 0, harf = 0; const M = new Uint8Array(W * B);
                    for (let p = 0; p < W * B; p++) { const f = fark(p); if (f > 60) { harf++; if (!ic[p]) tasan++; } if (f > 260) M[p] = 1; }
                    const parca = parcaSay(M), gerek = 'ÖÜ'.includes(h) ? 3 : 'İĞ'.includes(h) ? 2 : 1;
                    if (tasan || harf < 20 || parca !== gerek) kotu.push(`${h}${parlak ? ' (parlak)' : ''}: ${harf} pikselin ${tasan} tanesi çerçevede, ${parca} parça (${gerek} olmalı)`);
                }
            }
            return kotu;
        }, HARFLER);
        expect(sonuc).toEqual([]);
        expect(hatalar).toEqual([]);
        await c.close();
    });
}

test('bölüm başında bulut harfin üstünde durmaz (ilk adımı beklerken bütün harfler görünür)', async ({ page }) => {
    const hatalar = await ac(page, TAM);
    const n = await page.evaluate(() => { let k = 0; for (let i = 1; i < 20; i++) for (let s = 0; s < 12; s++) { startLevel(i); if (G.D.bulutlar.some((b) => G.D.taslar.some((t) => t.i === b.i))) k++; } return k; });
    expect(n, '228 kuruluşta örtülen harf').toBe(0);
    expect(hatalar).toEqual([]);
});

test('bulut harfin üstünden geçerken (donmuşken de) harf okunur', async ({ page }) => {
    await page.setViewportSize({ width: 328, height: 548 });
    const hatalar = await ac(page, TAM);
    const zitlik = await page.evaluate(async () => {                // harf boyası ile taşın yüzü arasındaki ortalama ton farkı (0-255)
        startLevel(18); await Sahne.yukle('kitap'); await new Promise((r) => setTimeout(r, 300));
        window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 60));
        const D = G.D, x = document.getElementById('cv').getContext('2d'), o = Sahne.V.o, k = Sahne.olcek(), i = D.L.W * 3 + 2, S = [];
        D.zip.i = D.L.W * D.L.H - 1; D.gecen = 0; D.kelimeler = ['A'];
        const cek = (h) => { D.taslar = [{ h, i, soluk: 0, icinde: false, yas: 9, ucus: null }]; Sahne.ciz(D, { t: 0, zipT: 0, zip: '', yol: 0, balon: '', kol: null, durgun: true }); return x.getImageData((Sahne.ex(2) - 30 * k) * o, (Sahne.ey(3) - 40 * k) * o, 60 * k * o, 60 * k * o).data; };
        const B = D.bulutlar; D.bulutlar = [];
        const bos = cek(' '), dolu = cek('H'), harf = []; for (let p = 0; p < bos.length; p += 4) if (bos[p] - dolu[p] > 200) harf.push(p);
        for (const b of B) for (const don of [0, 5]) { b.i = i; b.y = -1; D.don = don; D.bulutlar = [b]; const f = cek(' '), g = cek('H'); S.push(Math.round(harf.reduce((t, p) => t + f[p] - g[p], 0) / harf.length)); }
        return S;
    });
    expect(zitlik).toHaveLength(6);
    for (const z of zitlik) expect(z, zitlik.join()).toBeGreaterThan(80);
    expect(hatalar).toEqual([]);
});

test('puan: 20 kez yakalanan çocuk, hiç yakalanmayandan az puan ve jeton alır', async ({ page }) => {
    const hatalar = await ac(page, TAM);
    const kuyruk = () => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]'));
    let sayi = 0;
    const puan = (vurus) => page.evaluate((v) => {                  // bölüm gerçek motorla, elle ilerletilerek bitirilir
        startLevel(1);
        const D = G.D, M = LabirentMotor;
        for (let k = 0; k < 60000 && G.state === 'playing'; k++) {
            const h = M.siradaki(D), t = D.taslar.find((o) => o.h === h && !o.ucus), z = D.zip, b = D.bulutlar[0];
            b.i = 0; b.y = -1; b.uyku = 9;
            if (z.sersem <= 0 && !D.ara) { if (D.carpma < v && D.hNo > 0) { z.dokunma = 0; b.i = z.i; } else if (t) { t.soluk = 0; z.i = t.i; z.y = -1; } }
            M.adim(D); window.olaylar();
        }
        return D.carpma;
    }, vurus).then(async (n) => {
        await expect.poll(() => kuyruk().then((q) => q.length)).toBe(++sayi);
        return [n, (await kuyruk()).pop().score];
    });
    const temiz = await puan(0), cok = await puan(20);
    expect([temiz[0], cok[0]]).toEqual([0, 20]);
    expect(temiz[1]).toBe(4 * 40 + 300);
    expect(Math.floor(temiz[1] / 100), `temiz ${temiz[1]}, 20 kez yakalanan ${cok[1]}`).toBeGreaterThan(Math.floor(cok[1] / 100));
    expect(hatalar).toEqual([]);
});

test('4:3 ekranda ve ekran dönünce taş ağaç kovuğunun çıkışına gelmez', async ({ page }) => {
    test.slow();                                                 // 528 kuruluş: yüklü makinede WebKit'te 30 sn'yi bulur
    const hatalar = await ac(page, TAM);
    const say = () => page.evaluate(() => { const D = G.D; return D.L.kovuk.filter((k) => D.taslar.some((t) => t.i === k.oda)).length; });
    for (const [w, h] of [[1024, 768], [1080, 810], [1248, 932], [768, 1024]]) {
        await page.setViewportSize({ width: w, height: h });
        await expect.poll(() => page.evaluate(() => Sahne.V.w)).toBe(w);
        const [taslar, cevrilen] = await page.evaluate(() => {
            const asil = LabirentMotor.cevir, kur = Sahne.kur; let n = 0, k = 0; LabirentMotor.cevir = (D) => { k++; asil(D); };
            Sahne.kur = () => {};                                    // yalnız yerleşime bakılır: kare girmeden 132 zemin boyamak WebKit'i dakikalarca kilitler
            for (let i = 9; i < 20; i++) for (let s = 0; s < 12; s++) { startLevel(i); if (G.D.L.kovuk.some((o) => G.D.taslar.some((t) => t.i === o.oda))) n++; }
            Sahne.kur = kur; startLevel(9); LabirentMotor.cevir = asil; return [n, k];
        });
        expect(taslar, `${w}×${h}: 132 kuruluşta kovuk ağzındaki taş`).toBe(0);
        expect(cevrilen, `${w}×${h}: bölüm doğru yönde kurulur, sonradan çevrilmez`).toBe(0);
    }
    for (let i = 0; i < 12; i++) {
        await page.setViewportSize(i % 2 ? { width: 390, height: 780 } : { width: 780, height: 390 });
        await expect.poll(() => page.evaluate(() => [Sahne.V.w, G.D.dik].join())).toBe(i % 2 ? '390,true' : '780,false');
        expect(await say(), 'dönüşten sonra').toBe(0);
        if (i % 2) await page.evaluate((n) => startLevel(n), 9 + (i % 11));
    }
    expect(hatalar).toEqual([]);
});

/** Gerçek dokunma (Chromium: CDP; WebKit'te bu yol yok, tarayıcının üreteceği olay parmağın altındaki öğeye gönderilir) */
async function parmak(page, browserName) {
    if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page), g = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
        return { bas: (x, y) => g('touchStart', [x, y]), git: (x, y) => g('touchMove', [x, y]), kalk: () => g('touchEnd') };
    }
    const g = (tip, x, y) => page.evaluate(([t, X, Y]) => { if (t === 'pointerdown') window.hedef = document.elementFromPoint(X, Y); window.hedef.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'touch', isPrimary: true, buttons: t === 'pointerup' ? 0 : 1, clientX: X, clientY: Y, bubbles: true })); }, [tip, x, y]);
    return { bas: (x, y) => g('pointerdown', x, y), git: (x, y) => g('pointermove', x, y), kalk: () => g('pointerup', 0, 0) };
}
for (const [ad, w, h] of [['dik', 390, 780], ['yatay', 844, 390]]) {
    test(`parmak ekrandayken bölüm değişince kaydırma çalışır (${ad} telefon)`, async ({ browser, browserName }) => {
        const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), page = await c.newPage(), hatalar = await ac(page, TAM), p = await parmak(page, browserName);
        const sonHarf = (no) => page.evaluate((n) => { startLevel(n); const D = G.D; D.bulutlar = []; D.kNo = D.kelimeler.length - 1; D.hNo = [...D.kelimeler[D.kNo]].length - 1; D.taslar = [{ h: D.kelimeler[D.kNo].slice(-1), i: D.zip.i, soluk: 0, icinde: false, yas: 1, ucus: null }]; }, no);
        const kaydir = async (X, Y) => {                               // Zıp'ın açık bir yönüne
            const y = await page.evaluate(() => Labirent.yollar(G.D.L, G.D.zip.i, true)[0]), V = [[0, -1], [1, 0], [0, 1], [-1, 0]][y];
            for (let k = 1; k <= 5; k++) { await p.git(X + V[0] * 9 * k, Y + V[1] * 9 * k); await page.waitForTimeout(30); }
            await expect.poll(() => page.evaluate((a) => [G.basladi, G.D.zip.yon === a && G.D.sure > 0].join(), y), { message: 'kaydırınca oyun başlar, Zıp o yöne yürür', timeout: 3000 }).toBe('true,true');
        };
        const X = Math.round(w * 0.6), Y = Math.round(h * 0.6);
        // (a) parmak bölüm bitmeden önce de ekranda, hiç kalkmıyor
        await sonHarf(0); await p.bas(X, Y); await p.git(X + 20, Y);
        await expect.poll(() => page.evaluate(() => [G.no, G.state, G.basladi].join()), { timeout: 9000 }).toBe('1,playing,false');
        await kaydir(X, Y); await p.kalk();
        expect(await page.evaluate(() => G.D.istek)).toEqual([]);
        // (b) parmak kutlama sürerken, tam ortadaki kelime kartının üstüne konuyor
        await sonHarf(2); await page.evaluate(() => window.ilkAdim());
        await expect(page.locator('#kart')).toHaveClass(/bitti/, { timeout: 5000 });
        const [kx, ky] = await page.evaluate(() => { const r = document.getElementById('kart').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; });
        await p.bas(kx, ky);
        await expect.poll(() => page.evaluate(() => [G.no, G.state, G.basladi].join()), { timeout: 5000 }).toBe('3,playing,false');
        await kaydir(kx, ky); await p.kalk();
        expect(hatalar).toEqual([]);
        await c.close();
    });
}

for (const [ad, w, h] of [['site içi 320×568', 288, 476], ['site içi 360×640', 328, 548]]) {
    test(`${ad}: bölüm başı notu tek satır, alt sıradaki harfi örtmez`, async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await c.newPage(), hatalar = await ac(page, TAM);
        await page.evaluate(() => document.fonts.load('900 30px Nunito', 'ĞŞİ'));
        const kotu = await page.evaluate(() => { const K = []; for (let i = 0; i < 20; i++) { startLevel(i); const t = document.getElementById('toast'), r = t.getBoundingClientRect(), dip = Sahne.tasDip(G.D.L.H - 1), g = document.createRange(); g.selectNodeContents(t); if (r.top < dip || new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size > 1 || t.scrollWidth > t.clientWidth + 1) K.push(`${i + 1}. bölüm "${t.textContent}": not ${r.top.toFixed(1)}, taşın dibi ${dip.toFixed(1)}`); } return K; });
        expect(kotu).toEqual([]);
        expect(hatalar).toEqual([]);
        await c.close();
    });
}

test('dik telefonda dünya adlarının kuyruğu bölüm düğmesine değmez', async ({ page }) => {
    const hatalar = await ac(page, TAM);
    for (const [w, h] of [[288, 476], [320, 568], [328, 548], [360, 640], [358, 688], [390, 780]]) {
        await page.setViewportSize({ width: w, height: h });
        const kotu = await page.evaluate(async () => {
            await document.fonts.ready; await new Promise((r) => setTimeout(r, 120));
            const x = document.createElement('canvas').getContext('2d');
            return [...document.querySelectorAll('.dunya')].map((d) => {
                const a = d.querySelector('h2'), s = getComputedStyle(a), i = document.createElement('span'); i.style.cssText = 'display:inline-block;width:0;height:0'; a.append(i);
                const taban = i.getBoundingClientRect().bottom; i.remove(); x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
                const bosluk = d.querySelector('.lvlBtn').getBoundingClientRect().top - 2.5 - taban - x.measureText('çpğ').actualBoundingBoxDescent;     // 2,5: düğmenin çerçevesi
                return bosluk < 0.5 ? `${a.textContent}: ${bosluk.toFixed(1)} px` : '';
            }).filter(Boolean);
        });
        expect(kotu, `${w}×${h}`).toEqual([]);
    }
    expect(hatalar).toEqual([]);
});

test('mola ve sonuç penceresi açılınca klavye odağı düğmede: Enter çalışır', async ({ page }) => {
    const hatalar = await ac(page, TAM);
    await page.evaluate(() => startLevel(4));
    await page.keyboard.press('p');
    await expect(page.locator('#bResume')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => G.state)).toBe('playing');
    await page.evaluate(() => { startLevel(19); window.ilkAdim(); const D = G.D; D.bulutlar = []; D.kNo = 2; D.hNo = [...D.kelimeler[2]].length - 1; D.taslar = [{ h: D.kelimeler[2].slice(-1), i: D.zip.i, soluk: 0, icinde: false, yas: 1, ucus: null }]; });
    await expect(page.locator('#endMenu')).toBeFocused({ timeout: 8000 });
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

/* ── Son inceleme: tuvalde duran ikinci parmak, kelime kartı ekrandayken çıkış, menüde Enter ── */
/** Birkaç parmak bir arada: bas/git/kalk(no, x, y). Chromium'da gerçek dokunma (CDP), WebKit'te aynı işaretçi olayları */
async function parmaklar(page, browserName) {
    const L = new Map();
    if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page), g = (type, N) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: N.map(([id, [x, y]]) => ({ id, x, y })) });
        return { bas: (id, x, y) => { L.set(id, [x, y]); return g('touchStart', [...L]); }, git: (id, x, y) => { L.set(id, [x, y]); return g('touchMove', [...L]); }, kalk: (id) => { const p = [id, L.get(id)]; L.delete(id); return g('touchEnd', [p]); } };
    }
    const g = (tip, id, [x, y]) => page.evaluate(([t, i, X, Y, ilk]) => document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: 20 + i, pointerType: 'touch', isPrimary: ilk, buttons: t === 'pointerup' ? 0 : 1, clientX: X, clientY: Y, bubbles: true })), [tip, id, x, y, id === 1]);
    return { bas: (id, x, y) => { L.set(id, [x, y]); return g('pointerdown', id, [x, y]); }, git: (id, x, y) => { L.set(id, [x, y]); return g('pointermove', id, [x, y]); }, kalk: (id) => { const p = L.get(id); L.delete(id); return g('pointerup', id, p); } };
}
test('tuvalde bir parmak dururken öteki parmak dört yöne de yürütür; duran parmak yönü bozmaz', async ({ browser, browserName }) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(), hatalar = await ac(page, TAM), P = await parmaklar(page, browserName);
    await page.evaluate(() => { startLevel(0); G.D.taslar.forEach((t) => { t.soluk = 1e6; }); });
    const V = [[0, -1], [1, 0], [0, 1], [-1, 0]], istek = () => page.evaluate(() => G.D.istek[0]);
    await P.bas(1, 24, 720);                                         // tableti tutan başparmak
    await page.waitForTimeout(450);
    for (let y = 0; y < 4; y++) {
        await page.evaluate((a) => { const D = G.D; D.zip.y = -1; D.zip.i = [...Array(D.L.W * D.L.H).keys()].find((i) => Labirent.acikMi(D.L, i, a, true)); }, y);
        const oda = await page.evaluate(() => G.D.zip.i);
        await P.bas(2, 250, 500); await P.git(2, 250 + V[y][0] * 30, 500 + V[y][1] * 30);
        await expect.poll(istek, { message: `${TUSLAR[y]}: duran parmak kaydırmayı yutmaz` }).toBe(y);
        await expect.poll(() => page.evaluate(() => G.D.zip.i), { message: 'Zıp yürür' }).not.toBe(oda);
        await P.git(1, 27, 722);                                     // duran parmak biraz oynar
        await page.waitForTimeout(60);
        expect(await istek(), 'duran parmağın titremesi yönü değiştirmez').toBe(y);
        await page.waitForTimeout(260); await P.kalk(2);
        await expect.poll(() => page.evaluate(() => G.D.istek.length)).toBe(0);
    }
    // iki başparmak sırayla: ikincisi kayınca yön onundur, birincinin kalkması durdurmaz
    await P.bas(2, 250, 500); await P.git(2, 280, 500); await expect.poll(istek).toBe(1);
    await P.git(1, 24, 680); await expect.poll(istek, { message: 'duran parmak kayınca yön onun' }).toBe(0);
    await P.git(2, 282, 500); await page.waitForTimeout(60); expect(await istek()).toBe(0);
    await P.kalk(2); await page.waitForTimeout(60); expect(await istek()).toBe(0);
    await P.kalk(1); await expect.poll(() => page.evaluate(() => G.D.istek.length)).toBe(0);
    // yön veren parmak sürerken konan avuç yönü almaz, kalkınca adım attırmaz
    await P.bas(1, 250, 500); await P.git(1, 250, 530); await expect.poll(istek).toBe(2);
    await P.bas(2, 40, 700); await P.kalk(2); await page.waitForTimeout(60);
    expect(await page.evaluate(() => [G.D.istek[0], G.D.tampon])).toEqual([2, null]);
    await P.kalk(1);
    expect(hatalar).toEqual([]);
    await c.close();
});

test('son kelimenin kartı ekrandayken çıkılınca bölüm, yıldız ve puan yazılmıştır; bir kez yazılır', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    let basili = -1;
    for (let k = 0; k < 900 && await page.evaluate(() => !G.D.ara); k++) {   // gerçek tuşla son harfe kadar
        const y = await yon(page);
        if (y !== basili) { if (y >= 0) await page.keyboard.down(TUSLAR[y]); if (basili >= 0) await page.keyboard.up(TUSLAR[basili]); basili = y; }
        await page.waitForTimeout(20);
    }
    await expect(page.locator('#kart')).toHaveClass(/show/);
    const oku = () => page.evaluate(() => { const k = JSON.parse(localStorage.getItem('labirent_stats')); return [G.state, k.plays, k.words, k.ilerleme.acik, k.ilerleme.yildiz[0], JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').length]; });
    expect(await oku(), 'geçişi beklemeden').toEqual(['playing', 1, 1, 2, 3, 1]);
    await expect.poll(() => page.evaluate(() => [G.no, G.state].join()), { timeout: 8000 }).toBe('1,playing');
    expect((await oku()).slice(1), 'geçişte ikinci kez yazılmaz').toEqual([1, 1, 2, 3, 1]);
    expect(hatalar).toEqual([]);
});

test('menüde Enter sıradaki bölümü başlatır (tam ekranda Tab kapalı); düğme odaktaysa o düğme çalışır', async ({ page }) => {
    const hatalar = await ac(page, JSON.stringify({ ilerleme: { acik: 3, yildiz: { 0: 3, 1: 2 } } }));
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.no, G.state].join())).toBe('2,playing');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.no, G.state].join()), 'oyunda Enter bir şey yapmaz').toBe('2,playing');
    await page.keyboard.press('p');
    await expect(page.locator('#bBastan')).toHaveText('Baştan başla');           // öbür oyunlarla aynı söz
    await page.locator('#bQuit').click();
    await page.locator('.lvlBtn').first().focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.no, G.state].join())).toBe('0,playing');
    expect(hatalar).toEqual([]);
});
