// Bilgi Yılanı: gerçek tuş ve dokunmayla oynanış, dönüşün anında olması, akıcılık, kayıt, telefonu çevirme, her ekranda sığma. Kural: bilgi-yilani-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global Oyun, YilanMotor, YilanCizim, YilanBolum, EduKit */
const EKRANLAR = [[1334, 676], [1248, 628], [390, 724], [360, 584], [320, 512], [844, 344], [740, 314], [667, 329], [640, 314], [568, 274]];   // hub'ın oyuna bıraktığı alan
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
                // dönüşte baş köşeyi keserek kayar: fark (en çok 0,57 hücre) 0,075 sn'lik eğriyle erir. 60 karede ~1/8 hücre, kare uzarsa o ölçüde çok; hücre atlaması bunun çok üstündedir
                const [ham, x, y, d] = window.kare[i], dt = Math.min(0.05, ham), [, a, b, e] = window.kare[i - 1], u = Math.hypot(x - a, y - b);
                if (d !== 'yuru' || e !== 'yuru' || u > 6) continue;                 // kenardan karşıya geçiş
                n++; if (u > 3.8 * dt * 1.1 + 0.01 + 0.57 * (1 - Math.exp(-dt / 0.075))) kotu.push(window.kare.slice(i - 2, i + 2).map((k) => k.map((v) => (v.toFixed ? +v.toFixed(3) : v)).join(' ')));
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
        await D(page, '(D) => { D.meyveler = []; D.ugur = null; D.koruma = D.okuma = 0; }');
        await page.keyboard.press('ArrowRight');
        await D(page, '(D) => { D.koruma = D.okuma = 0; }');
        await expect(page.locator('#yapraklar .gitti')).toHaveCount(n, { timeout: 8000 });
        if (n < 3) await expect.poll(() => D(page, '(D) => D.durum')).toBe('bekle');
    }
    await expect(page.locator('#sonPerde')).toHaveClass(/show/);
    await expect(page.locator('#sonMetin'), 'öğüt kenarı açık bahçede de doğru').toHaveText('Yapraklar bitti. Çarpmadan önce dön, yolun açılsın.');
    await page.locator('#sonBtn').click();
    await expect(page.locator('#sonPerde')).not.toHaveClass(/show/);
    expect(await D(page, '(D) => [D.B.kod, D.yaprak, D.durum]')).toEqual(['4-1', 3, 'bekle']);
});

for (const tur of ['tuş', 'kaydırma', 'dokunuş', 'fare']) test(`köşede kilitlenmez: çarpıp geri kaydıktan sonra köşeye giren Kıvrık çıkar (${tur})`, async ({ page }) => {
    test.setTimeout(60000);
    await ac(page);
    const P = await parmak(page);
    for (const dik of [false, true]) {
        await page.setViewportSize(dik ? { width: 390, height: 724 } : { width: 1334, height: 676 });
        // 4-1, üst sırada sağa gidiyor; çarpma sonrası koruması sürüyor
        await page.evaluate(() => {
            Oyun.basla(15);
            const D = Oyun.O.D, s = { x: 1, y: 0 };
            D.ugur = null; D.meyveler = []; D.sorucu = null;
            D.dugum = [9, 8, 7, 6, 5, 4, 3].map((x) => ({ x, y: 0, gx: x, gy: 0, d: s }));
            Object.assign(D, { yon: s, durum: 'bekle', p: 0, koruma: YilanMotor.KORUMA, okuma: 0 });
        });
        // kural yönü → ekrandaki girdi (dik ekranda satır ile sütun yer değiştirir)
        const bas = async (x, y) => {
            const [ex, ey] = dik ? [y, x] : [x, y];
            if (tur === 'tuş') return page.keyboard.press(ex > 0 ? 'ArrowRight' : ex < 0 ? 'ArrowLeft' : ey > 0 ? 'ArrowDown' : 'ArrowUp');
            if (tur === 'kaydırma') { await P.bas(200, 420); await P.git(200 + ex * 40, 420 + ey * 40); return P.kaldir(); }
            // başın bir hücre yanı: beklerken yön oku tam orada çizilir
            const [px, py] = await page.evaluate(([dx, dy]) => { const b = Oyun.O.D.dugum[0], C = YilanCizim; return [C.ekranX(b.x + dx, b.y + dy), C.ekranY(b.x + dx, b.y + dy)]; }, [x * 0.95, y * 0.95]);
            if (tur === 'fare') return page.mouse.click(px, py);
            await P.bas(px, py); await P.kaldir();
        };
        await bas(1, 0);
        await page.waitForFunction(() => Oyun.O.D.dugum[0].x >= 11);
        await bas(0, -1);
        await expect.poll(() => D(page, '(D) => D.durum'), { timeout: 4000 }).toBe('dayan');
        await page.waitForTimeout(700);
        expect(await D(page, '(D) => [D.durum, D.yaprak, D.dugum[0].x, D.dugum[0].y]'), 'çitte durur, yaprak gitmez').toEqual(['dayan', 3, 12, 0]);
        // beklerken yüzü çitin altında kalmaz: başın ortası hücrenin içinde
        expect(await page.evaluate(() => Math.abs(YilanMotor.bas(Oyun.O.D).y)), 'baş hücrenin içinde').toBeLessThan(0.2);
        await bas(0, 1);
        await expect.poll(() => D(page, '(D) => D.dugum[0].y'), { message: `${dik ? 'dik' : 'yatık'} ekranda ${tur} ile gösterilen oka doğru çıkar`, timeout: 3000 }).toBeGreaterThan(0);
        expect(await D(page, '(D) => [D.durum, D.yaprak]')).toEqual(['yuru', 3]);
    }
});

test('soru okunurken çit yaprak götürmez, Kıvrık yön bekler', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => { Oyun.basla(15); const D = Oyun.O.D; D.ugur = null; });
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => D(page, '(D) => D.durum'), { timeout: 8000 }).toBe('dayan');
    await page.waitForTimeout(1500);
    expect(await D(page, '(D) => [D.durum, D.yaprak, D.yanlis]')).toEqual(['dayan', 3, 0]);
    await expect(page.locator('#yapraklar .gitti')).toHaveCount(0);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => D(page, '(D) => [D.durum, D.dugum[0].y < 4]'), { timeout: 3000 }).toEqual(['yuru', true]);
});

test('telefonu çevirince yılan, meyve ve soru aynı kalır; oyun mola verir, Devam et sayarak sürer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 724 });
    await ac(page, { bolum: { '3-1': 0 } });
    await page.evaluate(() => Oyun.basla(10));
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => Oyun.O.D.zaman > 0.6);
    const oku = () => D(page, '(D) => JSON.stringify([D.dugum, D.boy, D.yon, D.p, D.meyveler, D.soru.s, D.yaprak, D.durum])');
    await page.evaluate(() => Oyun.duraklat());
    await expect(page.locator('#durBas')).toHaveText('Mola'); await expect(page.locator('#devamBtn')).toHaveText('Devam et');   // öbür oyunlarla aynı söz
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
    for (const i of [0, 7, 12, 15, 16, 19, 21, 22, 23, 24]) {
        // 23: en uzun soruyla (yazı ölçülerek küçülür)
        await page.evaluate((n) => { const L = Oyun.L[n], tur = L.tur; if (n === 23) { L.tur = ['yuzde10']; const U = YilanBolum.HAVUZ.yuzde10; YilanBolum.HAVUZ.yuzde10 = U.filter((q) => q.s.length === Math.max(...U.map((x) => x.s.length))); Oyun.basla(n); YilanBolum.HAVUZ.yuzde10 = U; L.tur = tur; } else Oyun.basla(n); }, i);
        const o = await page.evaluate(() => {
            const V = YilanCizim.V, r = (id) => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return b.width ? { id, l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
            const alan = { id: 'alan', l: V.x0, t: V.y0, r: V.x0 + V.hucre * V.sut, b: V.y0 + V.hucre * V.sat };
            const L = [alan, r('bolumCip'), r('yapraklar'), r('sayac'), r('soru'), r('durBtn'), r('yuvalar')].filter(Boolean), bin = [], z = r('soz');
            if (z) for (const p of [r('soru'), r('durBtn'), r('bolumCip')]) if (Math.min(p.r, z.r) - Math.max(p.l, z.l) > 1 && Math.min(p.b, z.b) - Math.max(p.t, z.t) > 1) bin.push('soz+' + p.id);
            if (z && (z.b > innerHeight - 1 || z.l < 0 || z.r > innerWidth || z.t < 0)) bin.push('soz taştı ' + Math.round(z.b));
            const m = document.getElementById('soz'); if (z && m.scrollWidth > m.clientWidth + 1) bin.push('soz yazısı taştı');
            if (z) for (const y of Oyun.O.D.meyveler) { const x = YilanCizim.ekranX(y.x, y.y), k = YilanCizim.ekranY(y.x, y.y), q = 30 * V.km; if (x + q > z.l && x - q < z.r && k + q > z.t && k - q < z.b) bin.push('soz meyveyi örtüyor'); }
            for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (Math.min(p.r, q.r) - Math.max(p.l, q.l) > 1 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 1) bin.push(p.id + '+' + q.id); }
            for (const p of L) if (p.l < -0.5 || p.t < -0.5 || p.r > innerWidth + 0.5 || p.b > innerHeight + 0.5) bin.push(p.id + ' taştı');
            const s = document.getElementById('soru');
            return { bin, hucre: V.hucre, sayi: YilanCizim.yaziBoy(88) * V.km, uc: YilanCizim.yaziBoy(188) * V.km, soru: parseFloat(getComputedStyle(s).fontSize), uzun: s.textContent.includes('%'), tasma: Math.max(...[...s.children].map((e) => { const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(); return Math.max(b.left + 5 - a.left, a.right - b.right + 5); })), dur: document.getElementById('durBtn').offsetWidth };
        });
        const ad = `bölüm ${i + 1}: ${JSON.stringify(o)}`;
        expect(o.bin, ad).toEqual([]);
        expect(o.hucre, ad).toBeGreaterThanOrEqual({ 1334: 62, 390: 40, 320: 34, 740: 32, 667: 33, 640: 32, 568: 27 }[w] || 36);
        expect(o.sayi, ad).toBeGreaterThanOrEqual(20); expect(o.uc, ad).toBeGreaterThanOrEqual(w === 568 ? 17 : 18);
        expect(o.soru, ad).toBeGreaterThanOrEqual((w < 370 || h < 340) && o.uzun ? 20 : 24); expect(o.tasma, 'soru kutunun kenarına değmez ' + ad).toBeLessThanOrEqual(0);
        expect(o.dur, ad).toBeGreaterThanOrEqual(44);
    }
    const kart = await page.evaluate(() => ['durPerde', 'sonPerde'].map((id) => {
        const p = document.getElementById(id); document.getElementById('sonBas').textContent = 'Haydi, yeniden!'; document.getElementById('sonMetin').textContent = 'Sepete 4 meyve koydun. Dolması için 4 meyve daha gerek.'; document.getElementById('durMetin').textContent = 'Bölüm 5-4 · Sepette 4 meyve var.';
        p.classList.add('show'); const b = [...p.querySelectorAll('button')].map((x) => x.getBoundingClientRect()); const k = p.querySelector('.oy-kart').getBoundingClientRect(), r = { id, ust: k.top, alt: innerHeight - k.bottom, kay: p.scrollHeight - p.clientHeight, dis: b.filter((x) => x.left < k.left + 8 || x.right > k.right - 8).length, kirik: [...p.querySelectorAll('button')].filter((x) => x.offsetHeight > 62).length, simge: [...p.querySelectorAll('button')].filter((x) => !x.querySelector('img[data-ikon]')).length + [...p.querySelectorAll('.oy-sessiz img[data-ikon="tekrar"]')].filter((x) => getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)').length }; p.classList.remove('show'); return r;
    }));
    for (const k of kart) { expect(Math.min(k.ust, k.alt), JSON.stringify(k)).toBeGreaterThanOrEqual(0); expect(k.kay, JSON.stringify(k)).toBeLessThanOrEqual(0); expect([k.dis, k.kirik, k.simge], 'düğmeler kartın içinde, tek satır, simgeli (beyaz ikonun koyu zemini var) ' + JSON.stringify(k)).toEqual([0, 0, 0]); }
    expect(hatalar).toEqual([]);
});

/* ── Son inceleme ── */
/** Birkaç parmak bir arada: bas/git/kalk(no, x, y). Chromium'da gerçek dokunma (CDP), öteki motorlarda aynı işaretçi olayları */
async function parmaklar(page) {
    const L = new Map();
    if (test.info().project.name === 'chromium') {
        const c = await page.context().newCDPSession(page), g = (type, N) => c.send('Input.dispatchTouchEvent', { type, touchPoints: N.map(([id, [x, y]]) => ({ id, x, y })) });
        return { bas: (id, x, y) => { L.set(id, [x, y]); return g('touchStart', [...L]); }, git: (id, x, y) => { L.set(id, [x, y]); return g('touchMove', [...L]); }, kalk: (id) => { const p = [id, L.get(id)]; L.delete(id); return g('touchEnd', [p]); } };
    }
    const g = (tip, id, [x, y]) => page.evaluate(([t, i, a, b, ilk]) => document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: 20 + i, pointerType: 'touch', isPrimary: ilk, bubbles: true, cancelable: true, clientX: a, clientY: b })), [tip, id, x, y, id === 1]);
    return { bas: (id, x, y) => { L.set(id, [x, y]); return g('pointerdown', id, [x, y]); }, git: (id, x, y) => { L.set(id, [x, y]); return g('pointermove', id, [x, y]); }, kalk: (id) => { const p = L.get(id); L.delete(id); return g('pointerup', id, p); } };
}
test.describe('iki parmak', () => {
    test.use({ viewport: { width: 390, height: 724 }, hasTouch: true });
    test('tuvalde bir parmak dururken öteki parmak dört yöne de döndürür; duran parmak kalkınca Kıvrık dönmez', async ({ page }) => {
        const hatalar = await ac(page), P = await parmaklar(page);
        await page.locator('#oynaBtn').tap();
        await D(page, '(D) => { D.meyveler = []; D.sorucu = null; }');
        const yon = () => page.evaluate(() => { const d = Oyun.O.D, s = d.sira[d.sira.length - 1] || d.yon, y = YilanMotor.cevir(s); return `${d.durum} ${y.x},${y.y}`; });
        await P.bas(1, 24, 600);                                     // tableti tutan başparmak
        await page.waitForTimeout(450);
        for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            await P.bas(2, 220, 420); await P.git(2, 220 + x * 34, 420 + y * 34);
            await expect.poll(yon, { message: `kaydırma ${x},${y}`, timeout: 600 }).toBe(`yuru ${x},${y}`);
            await P.git(1, 26, 603);                                 // duran parmak biraz oynar
            await P.kalk(2);
            await page.waitForFunction(() => !Oyun.O.D.sira.length);
        }
        await P.kalk(1); await page.waitForTimeout(80);
        expect(await yon(), 'duran parmağın kalkması dokunuş sayılmaz').toBe('yuru -1,0');
        // iki başparmak: sağdaki basılı kalırken soldaki döndürür
        await P.bas(1, 300, 420); await P.git(1, 300, 380); await expect.poll(yon, { timeout: 600 }).toBe('yuru 0,-1');
        await page.waitForFunction(() => !Oyun.O.D.sira.length);
        await P.bas(2, 90, 420); await P.git(2, 130, 420); await expect.poll(yon, { timeout: 600 }).toBe('yuru 1,0');
        await P.kalk(1); await P.kalk(2);
        expect(hatalar).toEqual([]);
    });
    test('yön veren parmak basılıyken kısa değen avuç döndürmez; kaydırdıktan sonra öylece duran parmak öteki elin dokunuşunu engellemez', async ({ page }) => {
        const hatalar = await ac(page), P = await parmaklar(page);
        await page.locator('#oynaBtn').tap();
        await D(page, '(D) => { D.meyveler = []; D.sorucu = null; }');
        const yon = () => page.evaluate(() => { const d = Oyun.O.D, y = YilanMotor.cevir(d.sira[d.sira.length - 1] || d.yon); return `${y.x},${y.y}`; });
        for (const [x, y] of [[1, 0], [0, -1]]) {                    // sol alt köşe birinde aşağıya, ötekinde sola düşer
            await P.bas(1, 220, 420); await P.git(1, 220 + x * 40, 420 + y * 40);
            await expect.poll(yon, { timeout: 600 }).toBe(`${x},${y}`);
            await page.waitForFunction(() => !Oyun.O.D.sira.length);
            await P.bas(2, 40, 660); await P.kalk(2); await page.waitForTimeout(80);
            expect(await yon(), 'avuç yönü değiştirmez').toBe(`${x},${y}`);
            if (x) await P.kalk(1);
        }
        await P.git(1, 262, 380); await expect.poll(yon, { message: 'aynı parmak yön vermeyi sürdürür', timeout: 600 }).toBe('1,0');
        await page.waitForTimeout(3100);
        await P.bas(2, 200, 700); await P.kalk(2);
        await expect.poll(yon, { message: 'duran parmak dokunuşu yutmaz', timeout: 600 }).toBe('0,1');
        await P.kalk(1);
        expect(hatalar).toEqual([]);
    });
    test('iki başparmakla dokunarak: üst üste binen iki dokunuşun ikisi de sayılır (U dönüşü)', async ({ page }) => {
        const hatalar = await ac(page), P = await parmaklar(page);
        await page.locator('#oynaBtn').tap();
        await D(page, '(D) => { D.meyveler = []; D.sorucu = null; D.B = { ...D.B, hiz: 0.4 }; }');
        await P.bas(1, 200, 420); await P.git(1, 240, 420); await P.kalk(1);
        await expect.poll(() => D(page, '(D) => D.durum')).toBe('yuru');
        await page.waitForFunction(() => Oyun.O.D.p > 0.4 && !Oyun.O.D.sira.length);        // hücrenin ortası: ilk dönüş sırada bekler
        const b = await page.evaluate(() => { const h = Oyun.O.D.dugum[0], r = document.getElementById('cv').getBoundingClientRect(); return [r.left + YilanCizim.ekranX(h.x, h.y), r.top + YilanCizim.ekranY(h.x, h.y)]; });
        await P.bas(1, b[0] + 60, b[1] - 80); await P.kalk(1);           // sabırsız çocuk aynı yere iki kez dokunur: tek dönüştür
        await P.bas(1, b[0] + 60, b[1] - 80); await P.bas(2, b[0] - 60, b[1] + 3); await P.kalk(1); await P.kalk(2);
        await page.waitForTimeout(50);
        expect(await page.evaluate(() => Oyun.O.D.sira.map((s) => { const y = YilanMotor.cevir(s); return `${y.x},${y.y}`; })), 'yukarı, sonra sola').toEqual(['0,-1', '-1,0']);
        await P.bas(1, b[0] - 60, b[1] + 3); await P.kalk(1); await page.waitForTimeout(50);
        expect(await D(page, '(D) => D.sira.length'), 'fazladan dokunuş üçüncü dönüş eklemez').toBe(2);
        expect(hatalar).toEqual([]);
    });
});

for (const ne of ['sekme gizlenince', 'ekran dönünce', 'P', 'mola düğmesi']) test(`moladan dönüş sayılırken de mola verilir: ${ne}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 724 });
    await ac(page);
    await page.locator('#oynaBtn').click();
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => Oyun.O.D.zaman > 0.3);
    await page.keyboard.press('KeyP');
    await page.locator('#devamBtn').click();
    await expect(page.locator('#geriSay')).toHaveClass('at');
    const zaman = await D(page, '(D) => D.zaman');
    if (ne === 'P') await page.keyboard.press('KeyP');
    else if (ne === 'mola düğmesi') await page.locator('#durBtn').click();
    else if (ne === 'ekran dönünce') await page.setViewportSize({ width: 844, height: 344 });
    else await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#durPerde')).toHaveClass(/show/);
    await expect(page.locator('#geriSay')).not.toHaveClass('at');
    await page.waitForTimeout(2300);
    expect(await D(page, '(D) => [D.zaman, Oyun.O.dur]'), 'sayım arkada bitip oyunu yürütmez').toEqual([zaman, true]);
    await page.locator('#devamBtn').click();
    await expect.poll(() => D(page, '(D) => D.zaman'), { timeout: 6000 }).toBeGreaterThan(zaman);
});

test('sepet dolar dolmaz bölüm yazılır: Kıvrık sepete girerken çıkılsa da kaybolmaz; geçilen bölüm en az bir jeton', async ({ page }) => {
    test.setTimeout(60000);
    const hatalar = await ac(page);
    await page.locator('#oynaBtn').click();
    await D(page, '(D) => { D.dogru = 7; D.yaprak = 1; D.yanlis = 3; }');       // geçilen en zor bölüm: iki yaprak, üç yanlış
    await oynat(page, () => Oyun.O.D.durum === 'bitis', (t) => page.keyboard.press(t));
    const oku = () => page.evaluate(() => ({ durum: Oyun.O.D.durum, bolum: JSON.parse(localStorage.getItem('bilgiyilani_stats')).bolum, kuyruk: JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]') }));
    const o = await oku();
    expect([o.durum, o.bolum, o.kuyruk.length]).toEqual(['bitis', { '1-1': 2 }, 1]);
    expect(Math.floor(o.kuyruk[0].score / 100), `puan ${o.kuyruk[0].score}`).toBeGreaterThanOrEqual(1);
    await expect(page.locator('#tamamSira')).toHaveText('Sıradaki: 1-2', { timeout: 8000 });
    expect((await oku()).kuyruk, 'kutlamada ikinci kez yazılmaz').toHaveLength(1);
    expect(hatalar).toEqual([]);
});

test('son bölüm: bütün bahçeler ilk kez bitince söylenir', async ({ page }) => {
    test.setTimeout(60000);
    await ac(page, { bolum: Object.fromEntries([1, 2, 3, 4, 5].flatMap((b) => [1, 2, 3, 4, 5].map((s) => [`${b}-${s}`, b === 5 && s === 5 ? 0 : 3]))) });
    await page.locator('#oynaBtn').click();
    expect(await D(page, '(D) => D.B.kod')).toBe('5-5');
    await D(page, '(D) => { D.dogru = 7; }');
    await oynat(page, () => Oyun.O.D.durum === 'bitis', (t) => page.keyboard.press(t));
    await expect(page.locator('#sonBas')).toHaveText('Bütün bahçeler tamam!', { timeout: 10000 });
});

test('art arda yanlışsız bölümlerin doğruları toplanıp gider (Keskin Nişancı: 10 doğru, 0 yanlış); yanlışta baştan sayılır', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page);
    // yavaş makinede bot geç kalıp fazladan yanlış yiyebilir: bilerek yenen dışında yanlış meyve tahtada durmaz
    await page.evaluate(() => { window.temiz = true; setInterval(() => { const D = Oyun.O.D; if (window.temiz && D) D.meyveler = D.meyveler.filter((m) => m.dogru); }, 8); });
    const gonderilen = async (yanlis) => {
        const n = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').length);
        await page.evaluate((y) => { window.temiz = !y; Oyun.basla(0); Oyun.O.D.hedefSayi = 3; if (y) { const D = Oyun.O.D, k = D.meyveler.find((m) => !m.dogru), b = D.dugum[0]; Object.assign(k, { x: b.x + 1, y: b.y }); } }, yanlis);
        if (yanlis) { await page.keyboard.press('ArrowRight'); await page.waitForFunction(() => Oyun.O.D.yanlis === 1 && (window.temiz = true)); }
        await oynat(page, () => Oyun.O.D.durum === 'bitis' || Oyun.O.D.durum === 'bitti', (t) => page.keyboard.press(t));
        await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').length), { timeout: 8000 }).toBe(n + 1);
        return page.evaluate(() => { const s = JSON.parse(localStorage.getItem('bilnet_score_queue')).pop().stats; return [s.correct, s.wrong]; });
    };
    expect([await gonderilen(), await gonderilen(), await gonderilen(true), await gonderilen()]).toEqual([[3, 0], [6, 0], [3, 1], [3, 0]]);
});

test('ses: Oyna ses bağlamını kurar, doğru meyvede nota çalar', async ({ page }) => {
    await page.addInitScript(() => { window.nota = 0; if (window.OscillatorNode) { const s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (...a) { window.nota++; return s.apply(this, a); }; } });
    await ac(page);
    test.skip(!await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext)), 'bu tarayıcıda Web Audio yok');
    await page.locator('#oynaBtn').click();
    expect(await page.evaluate(() => !!EduKit.audio.context()), 'ses bağlamı').toBe(true);
    await oynat(page, () => Oyun.O.D.dogru >= 1, (t) => page.keyboard.press(t));
    expect(await page.evaluate(() => window.nota)).toBeGreaterThanOrEqual(4);       // dönüş + üç notalı "doğru"
});

test('yavaş ağ: resimler inmeden Oyna\'ya basan çocuk kaldığı bölümde oynar, menüye atılmaz', async ({ page }) => {
    let ac_; const kapi = new Promise((r) => { ac_ = r; });
    await page.route(/oyun\/bilgi-yilani\/(kivrik|meyve|bahce|zemin_\d|dis_\d|sus)\.webp/, async (r) => { await kapi; await r.continue().catch(() => {}); });
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.addInitScript((k) => localStorage.setItem('bilgiyilani_stats', k), JSON.stringify({ plays: 5, bolum: { '1-1': 3, '1-2': 2, '1-3': 2, '1-4': 2, '1-5': 2, '2-1': 2, '2-2': 0 } }));
    await page.goto('/games/bilgi-yilani/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#oynaYazi'), 'menü resimleri beklemez').toHaveText('Oyna: 2-2');
    await page.locator('#oynaBtn').click();
    expect(await page.locator('html').getAttribute('data-hazir'), 'resimler daha inmedi').toBeNull();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => D(page, '(D) => D.zaman'), { message: 'resimsiz de oynanır' }).toBeGreaterThan(0.2);
    const kenar = () => page.evaluate(() => { const V = YilanCizim.V, c = document.getElementById('cerceve'); return c.getContext('2d').getImageData((V.x0 + V.hucre * 3) * V.dpr, (V.y0 - V.bant / 2) * V.dpr, 1, 1).data[3]; });
    expect(await kenar()).toBe(0);
    ac_();
    await page.waitForSelector('html[data-hazir]');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => [Oyun.O.ekran, Oyun.O.D && Oyun.O.D.B.kod])).toEqual(['oyun', '2-2']);
    await expect(page.locator('#menu')).toBeHidden();
    expect(await kenar(), 'alanın kenarı resim inince çizilir').toBeGreaterThan(200);
    expect(hatalar).toEqual([]);
});
