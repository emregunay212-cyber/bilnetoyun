// Bilgi Yılanı: gerçek tuş ve dokunmayla oynanış, dönüşün anında olması, akıcılık, kayıt, telefonu çevirme, her ekranda sığma. Kural: bilgi-yilani-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global Oyun, YilanMotor, YilanCizim, YilanBolum */
const EKRANLAR = [[1334, 676], [1248, 628], [390, 724], [360, 584], [320, 512], [844, 344]];   // hub'ın oyuna bıraktığı alan
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('bilgiyilani_stats')) localStorage.setItem('bilgiyilani_stats', k); }, JSON.stringify(kayit));
    await page.goto('/games/bilgi-yilani/index.html');
    await page.waitForSelector('html[data-hazir]');
    return hatalar;
}
const D = (page, f) => page.evaluate(`(() => { const D = Oyun.O.D; return (${f})(D); })()`);
const kayit = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bilgiyilani_stats')));

/** Botun bir sonraki tuşu: doğru meyveye en kısa yol (gövdeye ve yanlış meyveye değmeden); gerekmiyorsa null. Tuşa gerçekten basan testtir. */
const siradakiTus = (page) => page.evaluate(() => {
    const M = YilanMotor, d0 = Oyun.O.D, V = YilanCizim.V;
    if (!d0 || (d0.durum !== 'bekle' && d0.durum !== 'yuru') || d0.sira.length) return null;
    const bekle = d0.durum === 'bekle', yon = bekle ? d0.dugum[0].d : d0.yon, h = bekle || d0.p < 0.3 ? d0.dugum[0] : M.hedef(d0);
    const m = d0.meyveler.find((x) => x.dogru), W = d0.W;
    if (!h || !m) return bekle ? 'ArrowRight' : null;
    const kapali = new Set([...d0.dugum.slice(0, d0.boy - 1), ...d0.meyveler.filter((x) => !x.dogru)].map((n) => n.y * W + n.x)), gor = new Set([h.y * W + h.x]), Q = [[h.x, h.y, null]];
    let ilk = null;
    for (let q = 0; q < Q.length && !ilk; q++) for (const d of M.YONLER) {
        const [x, y, i] = Q[q];
        if (!i && d.x === -yon.x && d.y === -yon.y) continue;
        const n = M.komsu(d0, x, y, d), k = n && n.y * W + n.x;
        if (!n || gor.has(k) || kapali.has(k)) continue;
        if (n.x === m.x && n.y === m.y) { ilk = i || d; break; }
        gor.add(k); Q.push([n.x, n.y, i || d]);
    }
    if (!ilk || (!bekle && ilk.x === yon.x && ilk.y === yon.y)) return null;
    const e = V.dik ? M.cevir(ilk) : ilk;
    return e.x < 0 ? 'ArrowLeft' : e.x > 0 ? 'ArrowRight' : e.y < 0 ? 'ArrowUp' : 'ArrowDown';
});
async function oynat(page, bitti, ver, sure = 60000) {
    const son = Date.now() + sure;
    while (Date.now() < son) {
        if (await page.evaluate(bitti)) return;
        const t = await siradakiTus(page);
        if (t) await ver(t); else await page.waitForTimeout(12);
    }
    throw new Error('oyun süresinde bitmedi: ' + JSON.stringify(await D(page, '(D) => ({ d: D.durum, dogru: D.dogru, yanlis: D.yanlis, yaprak: D.yaprak })')));
}
/** Dokunma: Chromium'da gerçek dokunma olayı (CDP), öteki motorlarda sayfanın aldığı işaretçi olaylarının aynısı */
async function parmak(page) {
    if (test.info().project.name === 'chromium') {
        const c = await page.context().newCDPSession(page), g = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
        return { bas: (x, y) => g('touchStart', [x, y]), git: (x, y) => g('touchMove', [x, y]), kaldir: () => g('touchEnd') };
    }
    let son = [0, 0];
    const g = (tip, x, y) => page.evaluate(([t, a, b]) => document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: a, clientY: b })), [tip, ...(son = [x, y])]);
    return { bas: (x, y) => g('pointerdown', x, y), git: (x, y) => g('pointermove', x, y), kaldir: () => g('pointerup', ...son) };
}

test('klavyeyle ilk bölüm: doğru meyveler, yıldızlar, sıradaki bölüm kendiliğinden, kayıt', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await expect(page.locator('#bolumler button:enabled')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.locator('#hud')).toBeVisible();
    await expect(page.locator('#soz')).toContainText('Doğru cevabı taşıyan meyveyi ye');
    await page.waitForTimeout(400);
    expect(await D(page, '(D) => D.durum'), 'ilk tuşa kadar bekler').toBe('bekle');
    await D(page, '(D) => { D.hedefSayi = 3; }');                    // üç meyve yeter; 25 bölümün tamamı motor testinde
    await oynat(page, () => Oyun.O.D.durum === 'bitti', (t) => page.keyboard.press(t));
    await expect(page.locator('#tamam')).toHaveClass(/show/);
    await expect(page.locator('#tamam .var')).toHaveCount(3);
    await expect(page.locator('#tamamSira')).toHaveText('Sıradaki: 1-2');
    await expect.poll(() => page.evaluate(() => Oyun.L[Oyun.O.i].kod), { timeout: 6000 }).toBe('1-2');
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    const k = await kayit(page);
    expect(k.bolum['1-1']).toBe(3); expect(k.correct).toBe(3); expect(k.best[1]).toBeGreaterThan(0);
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'bilgi-yilani', tier: 1, stats: { correct: 3, wrong: 0, length: 6 } });
    await page.keyboard.press('KeyP');                                // oynarken P: mola, Bahçeler: menü
    await page.locator('#durMenu').click();
    await expect(page.locator('#bolumler button:enabled')).toHaveCount(2);
    expect(hatalar).toEqual([]);
});

test('dönüş tuşa basıldığı anda; sıradaki iki dönüş de kaçmaz', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => {
        Oyun.basla(0); Oyun.O.D.meyveler = [];
        window.iz = [];
        addEventListener('keydown', () => { const d = Oyun.O.D; window.iz.push([d.yon.x, d.yon.y, d.sira.length]); });   // oyunun dinleyicisinden hemen sonra, aynı olayda
    });
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => Oyun.O.D.p > 0.02 && Oyun.O.D.p < 0.3);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowLeft');
    const iz = await page.evaluate(() => window.iz);
    expect(iz[0]).toEqual([1, 0, 0]);
    // yukarı ya o an döndü ya da (hücre ortası geçildiyse) sıradaki ortaya yazıldı; sola hep sırada
    expect(iz[1][1] === -1 || iz[1][2] === 1).toBe(true);
    await page.waitForFunction(() => Oyun.O.D.yon.x === -1);
    expect(await D(page, '(D) => D.dugum[0].y'), 'U dönüşü bir satır yukarıda').toBe(3);
});

test.describe('akıcılık', () => {
    test.use({ reducedMotion: 'no-preference' });
    test('baş kareler arasında sıçramaz, gövde kopmaz, meyve sepete uçar', async ({ page }) => {
        test.setTimeout(60000);
        const hatalar = await ac(page);
        await page.evaluate(() => {
            Oyun.basla(0);
            window.kare = [];
            let once = performance.now();
            const bak = (t) => { const d = Oyun.O.D, y = YilanMotor.bas(d); window.kare.push([(t - once) / 1000, y.x, y.y, d.durum]); once = t; if (window.kare.length < 900) requestAnimationFrame(bak); };
            requestAnimationFrame(bak);
        });
        await oynat(page, () => Oyun.O.D.dogru >= 2, (t) => page.keyboard.press(t));
        await expect(page.locator('.ucan')).toHaveCount(1);
        await expect(page.locator('.ucan')).toHaveCount(0);
        await expect(page.locator('#sayi')).toHaveText('2/8');
        const r = await page.evaluate(() => {
            const kotu = [];
            let n = 0;
            for (let i = 1; i < window.kare.length; i++) {
                // dönüşte baş köşeyi keserek kayar (karede en çok 1/8 hücre fazladan); hücre atlaması bunun çok üstündedir
                const [dt, x, y, d] = window.kare[i], [, a, b, e] = window.kare[i - 1], u = Math.hypot(x - a, y - b);
                if (d !== 'yuru' || e !== 'yuru' || u > 6) continue;                 // kenardan karşıya geçiş
                n++; if (u > 3.8 * Math.min(0.05, dt) * 1.1 + 0.12) kotu.push(window.kare.slice(i - 2, i + 2).map((k) => k.map((v) => (v.toFixed ? +v.toFixed(3) : v)).join(' ')));
            }
            return { n, kotu };
        });
        expect(r.n).toBeGreaterThan(60);
        expect(r.kotu, `${r.n} karede sıçrama`).toEqual([]);
        expect(hatalar).toEqual([]);
    });
});

test.describe('dokunma', () => {
    test.use({ viewport: { width: 390, height: 724 }, hasTouch: true });
    test('parmağı kaldırmadan art arda dönüş, dokunulan yana dönüş, kaydırarak bölüm', async ({ page }) => {
        test.setTimeout(90000);
        const hatalar = await ac(page), P = await parmak(page);
        await page.locator('#oynaBtn').tap();
        await expect(page.locator('#hud')).toBeVisible();
        await D(page, '(D) => { D.meyveler = []; }');
        // tarayıcı dokunma hareketini bir sonraki kareyle verir: yön kısa süre yoklanır
        const yon = () => page.evaluate(() => { const d = Oyun.O.D, s = d.sira[d.sira.length - 1] || d.yon; return YilanMotor.cevir(s); });   // dik ekran: ekrandaki yön
        await P.bas(195, 420); await P.git(195, 450);                    // aşağı: başlar
        await expect.poll(() => D(page, '(D) => D.durum'), { timeout: 300 }).toBe('yuru'); expect(await yon()).toEqual({ x: 0, y: 1 });
        await P.git(225, 452); await expect.poll(yon, { message: 'parmak kalkmadan sağa', timeout: 300 }).toEqual({ x: 1, y: 0 });
        await page.waitForFunction(() => !Oyun.O.D.sira.length);
        await P.git(226, 420); await expect.poll(yon, { message: 'aynı dokunuşla yukarı', timeout: 300 }).toEqual({ x: 0, y: -1 });
        await P.kaldir();
        await page.waitForFunction(() => !Oyun.O.D.sira.length && Oyun.O.D.p < 0.3);
        await P.bas(30, 400); await P.kaldir();                          // sola kısa dokunuş
        await expect.poll(yon, { timeout: 300 }).toEqual({ x: -1, y: 0 });
        await page.evaluate(() => { Oyun.basla(0); Oyun.O.D.hedefSayi = 2; });
        const G = { ArrowLeft: [-34, 0], ArrowRight: [34, 0], ArrowUp: [0, -34], ArrowDown: [0, 34] };
        await oynat(page, () => Oyun.O.D.durum === 'bitti', async (t) => { await P.bas(200, 500); await P.git(200 + G[t][0], 500 + G[t][1]); await P.kaldir(); });
        await expect(page.locator('#yuvalar .dolu')).toHaveCount(2);
        expect(hatalar).toEqual([]);
    });
});

test('yanlış meyve oyunu bitirmez: doğrusu görünür, boy kısalır, soru sonra yeniden gelir', async ({ page }) => {
    await ac(page, { bolum: { '2-1': 0 } });
    await page.evaluate(() => Oyun.basla(5));
    const soru = await page.locator('#soru').innerText();
    // yanlış meyveyi Kıvrık'ın önüne koy
    await D(page, '(D) => { D.boy = 5; const y = D.meyveler.find((m) => !m.dogru), b = D.dugum[0]; Object.assign(y, { x: b.x + 1, y: b.y }); }');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#soru')).toHaveClass('kotu');
    const s = await D(page, '(D) => ({ boy: D.boy, yaprak: D.yaprak, tam: D.soru.tam, y: D.soru.y, durum: D.durum })');
    expect(s).toMatchObject({ boy: 4, yaprak: 3, durum: 'yuru' });
    await expect(page.locator('#soru .bilinmez')).toHaveText(String(s.y));
    expect((await page.locator('#soru').innerText()).replace(/\s+/g, ' ')).toBe(s.tam);
    await expect(page.locator('#soru')).not.toHaveClass(/kotu/, { timeout: 5000 });
    expect(await page.locator('#soru').innerText()).not.toBe(soru);
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
});

test('çarpınca yaprak düşer ve geri gelir; üç yaprak bitince yeniden denenir', async ({ page }) => {
    test.setTimeout(60000);
    await ac(page);
    await page.evaluate(() => Oyun.basla(15));
    for (let n = 1; n <= 3; n++) {
        await D(page, '(D) => { D.meyveler = []; D.ugur = null; D.koruma = 0; }');
        await page.keyboard.press('ArrowRight');
        await D(page, '(D) => { D.koruma = 0; }');
        await expect(page.locator('#yapraklar .gitti')).toHaveCount(n, { timeout: 8000 });
        if (n < 3) await expect.poll(() => D(page, '(D) => D.durum')).toBe('bekle');
    }
    await expect(page.locator('#sonPerde')).toHaveClass(/show/);
    await page.locator('#sonBtn').click();
    await expect(page.locator('#sonPerde')).not.toHaveClass(/show/);
    expect(await D(page, '(D) => [D.B.kod, D.yaprak, D.durum]')).toEqual(['4-1', 3, 'bekle']);
});

test('telefonu çevirince yılan, meyve ve soru aynı kalır; oyun mola verir, Devam sayarak sürer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 724 });
    await ac(page, { bolum: { '3-1': 0 } });
    await page.evaluate(() => Oyun.basla(10));
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => Oyun.O.D.zaman > 0.6);
    const oku = () => D(page, '(D) => JSON.stringify([D.dugum, D.boy, D.yon, D.p, D.meyveler, D.soru.s, D.yaprak, D.durum])');
    await page.evaluate(() => Oyun.duraklat());
    const once = await oku();
    await page.setViewportSize({ width: 844, height: 344 });
    await expect(page.locator('html')).toHaveAttribute('data-yer', 'yan');
    expect(await oku()).toBe(once);
    await page.locator('#devamBtn').click();
    await expect(page.locator('#geriSay')).toHaveText('3');
    expect(await oku(), 'sayarken durur').toBe(once);
    await expect.poll(oku, { timeout: 5000 }).not.toBe(once);
    await page.setViewportSize({ width: 390, height: 724 });            // oynarken çevirmek de mola
    await expect(page.locator('#durPerde')).toHaveClass(/show/);
    expect(await D(page, '(D) => D.yaprak')).toBe(3);
});

test('sekme gizlenince mola', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => Oyun.basla(0));
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#durPerde')).toHaveClass(/show/);
});

test('eski kayıt: puanı olan basamağın bahçeleri açık, sayılar korunur', async ({ page }) => {
    await ac(page, { plays: 12, correct: 90, wrong: 7, longest: 19, best: { 1: 240, 2: 0, 3: 310, 4: 0 } });
    const acik = await page.evaluate(() => Oyun.L.map((b, i) => (Oyun.acik(i) ? b.kod : '')).filter(Boolean));
    expect(acik).toEqual(['1-1', '3-1', '4-1']);
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: 4-1');
    await page.locator('#bahceler button').nth(2).click();
    await expect(page.locator('#bahceAd')).toContainText('Çini Avlu');
    await page.locator('#bolumler button').first().click();
    const k = await kayit(page);
    expect(k).toMatchObject({ plays: 13, correct: 90, wrong: 7, longest: 19 });
    expect(k.best[3]).toBe(310);
});

for (const [w, h] of EKRANLAR) test(`${w}×${h}: sığar, sayılar okunur, hiçbir şey üst üste binmez`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const hatalar = await ac(page, { bolum: Object.fromEntries([1, 2, 3, 4, 5].flatMap((b) => [1, 2, 3, 4, 5].map((s) => [`${b}-${s}`, 3]))) });
    const menu = await page.evaluate(() => {
        const m = document.getElementById('menu'), k = m.querySelector('.oy-kart').getBoundingClientRect();
        return { tasma: m.scrollHeight - m.clientHeight, yan: m.scrollWidth - m.clientWidth, ust: k.top, alt: innerHeight - k.bottom, dis: [...m.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < k.left + 6 || r.right > k.right - 6; }).length, baslik: m.querySelector('h1').offsetHeight / parseFloat(getComputedStyle(m.querySelector('h1')).fontSize), dugme: Math.min(...[...m.querySelectorAll('button')].map((b) => Math.min(b.offsetWidth, b.offsetHeight))) };
    });
    expect(menu.tasma, 'menü taşmaz').toBeLessThanOrEqual(0); expect(menu.yan).toBeLessThanOrEqual(0); expect(menu.ust).toBeGreaterThanOrEqual(0); expect(menu.alt).toBeGreaterThanOrEqual(0);
    expect(menu.dis, 'düğmeler kartın içinde').toBe(0); expect(menu.baslik, 'başlık tek satır').toBeLessThan(1.5);
    expect(menu.dugme, 'dokunma hedefi').toBeGreaterThanOrEqual(44);
    for (const i of [0, 7, 16, 19, 23, 24]) {
        // 23: en uzun soruyla (yazı ölçülerek küçülür)
        await page.evaluate((n) => { const L = Oyun.L[n], tur = L.tur; if (n === 23) { L.tur = ['yuzde10']; const U = YilanBolum.HAVUZ.yuzde10; YilanBolum.HAVUZ.yuzde10 = U.filter((q) => q.s.length === Math.max(...U.map((x) => x.s.length))); Oyun.basla(n); YilanBolum.HAVUZ.yuzde10 = U; L.tur = tur; } else Oyun.basla(n); }, i);
        const o = await page.evaluate(() => {
            const V = YilanCizim.V, r = (id) => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return b.width ? { id, l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
            const alan = { id: 'alan', l: V.x0, t: V.y0, r: V.x0 + V.hucre * V.sut, b: V.y0 + V.hucre * V.sat };
            const L = [alan, r('bolumCip'), r('yapraklar'), r('sayac'), r('soru'), r('durBtn'), r('yuvalar')].filter(Boolean), bin = [], z = r('soz');
            if (z) for (const p of [r('soru'), r('durBtn'), r('bolumCip')]) if (Math.min(p.r, z.r) - Math.max(p.l, z.l) > 1 && Math.min(p.b, z.b) - Math.max(p.t, z.t) > 1) bin.push('soz+' + p.id);
            if (z && z.b > innerHeight + 1) bin.push('soz taştı');
            for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (Math.min(p.r, q.r) - Math.max(p.l, q.l) > 1 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 1) bin.push(p.id + '+' + q.id); }
            for (const p of L) if (p.l < -0.5 || p.t < -0.5 || p.r > innerWidth + 0.5 || p.b > innerHeight + 0.5) bin.push(p.id + ' taştı');
            const s = document.getElementById('soru');
            return { bin, hucre: V.hucre, sayi: YilanCizim.yaziBoy(88) * V.km, uc: YilanCizim.yaziBoy(188) * V.km, soru: parseFloat(getComputedStyle(s).fontSize), uzun: s.textContent.includes('%'), tasma: s.scrollWidth - s.clientWidth, dur: document.getElementById('durBtn').offsetWidth };
        });
        const ad = `bölüm ${i + 1}: ${JSON.stringify(o)}`;
        expect(o.bin, ad).toEqual([]);
        expect(o.hucre, ad).toBeGreaterThanOrEqual({ 1334: 62, 390: 40, 320: 34 }[w] || 36);
        expect(o.sayi, ad).toBeGreaterThanOrEqual(20); expect(o.uc, ad).toBeGreaterThanOrEqual(18);
        expect(o.soru, ad).toBeGreaterThanOrEqual(w < 370 && o.uzun ? 20 : 24); expect(o.tasma, ad).toBeLessThanOrEqual(1);
        expect(o.dur, ad).toBeGreaterThanOrEqual(44);
    }
    expect(hatalar).toEqual([]);
});
