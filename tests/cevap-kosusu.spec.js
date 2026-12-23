// Cevap Koşusu: zıplama ve kayma parmak kayar kaymaz olur; hangi engelin nasıl geçildiği kesindir.
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, HAREKET, UCUS, loop, kare, jump, slide, isaretYeri, jetonYayi, STATS */
test.use({ viewport: { width: 390, height: 780 }, hasTouch: true });

async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.goto('/games/cevap-kosusu/index.html');
    await page.click('#bPlay');
    await page.evaluate(() => { cancelAnimationFrame(G.raf); window.requestAnimationFrame = () => 0; window.kare = () => loop(G.lastTs + 1000 / 60); G.nextSpawn = G.forkTimer = 1e9; G.objs = []; });   // zamanı sınama ilerletir
    return hatalar;
}
/** Parmağı bırakmadan kaydırır: noktalar tek dokunuşun izlediği yol */
const parmak = (page, noktalar, kaldir) => page.evaluate(([N, son]) => {
    const cv = document.getElementById('cv');
    N.forEach(([x, y], i) => cv.dispatchEvent(new PointerEvent(i ? 'pointermove' : 'pointerdown', { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })));
    if (son) cv.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch', clientX: N.at(-1)[0], clientY: N.at(-1)[1], bubbles: true }));
}, [noktalar, kaldir]);
const durum = (page) => page.evaluate(() => ({ hava: G.hava, dalis: G.dalis, kay: G.slideT > 0, y: G.y, serit: G.targetLane, bekle: !!G.bekle }));
const ilerle = (page, sn) => page.evaluate((s) => { for (let i = 0; i < Math.round(s * 60); i++) kare(); }, sn);

test('parmak kalkmadan zıplar; havadayken aşağı kaydırınca hemen iner ve yuvarlanır', async ({ page }) => {
    const hatalar = await ac(page);
    await parmak(page, [[195, 500], [196, 490], [197, 470]]);
    expect(await durum(page), 'parmak hâlâ ekranda').toMatchObject({ hava: true, kay: false });
    await ilerle(page, 0.25);
    expect((await durum(page)).y).toBeGreaterThan(40);
    await parmak(page, [[195, 400], [196, 440]]);
    expect(await durum(page)).toMatchObject({ hava: true, dalis: true });
    await ilerle(page, 0.1);
    expect(await durum(page), 'onda bir saniyede yerde, yuvarlanıyor').toMatchObject({ hava: false, y: 0, kay: true });
    await parmak(page, [[195, 500], [195, 460]], true);
    expect(await durum(page), 'kayarken yukarı: kaymayı kesip zıplar').toMatchObject({ hava: true, kay: false });
    expect(hatalar).toEqual([]);
});

test('tek dokunuşta yukarı-aşağı iki hareket, uzun tek kaydırma bir hareket', async ({ page }) => {
    await ac(page);
    await parmak(page, [[195, 600], [195, 560], [195, 500], [195, 440]]);
    expect(await durum(page)).toMatchObject({ hava: true, bekle: false });
    await parmak(page, [[195, 600], [195, 560], [195, 540], [195, 600]]);
    expect(await durum(page)).toMatchObject({ dalis: true });
    await parmak(page, [[195, 600], [240, 602], [300, 604], [360, 606]], true);
    expect((await durum(page)).serit, 'uzun kaydırma tek şerit').toBe(2);
    await parmak(page, [[195, 600], [201, 603]], true);
    expect((await durum(page)).serit, 'küçük titreme sayılmaz').toBe(2);
});

test('inmeden az önce basılan zıplama iner inmez olur, erken basılan unutulur', async ({ page }) => {
    await ac(page);
    const sonuc = await page.evaluate(() => [0.1, 0.4].map((once) => {
        G.objs = []; jump();
        for (let t = 0; t < UCUS.sure - once; t += 1 / 60) kare();
        jump();
        let inis = 0, tekrar = false;
        for (let i = 0; i < 40; i++) { const h = G.hava, v = G.vy; kare(); if (h && G.hava && G.vy > v) tekrar = true; if (!G.hava) inis++; }
        for (let i = 0; i < 60; i++) kare();
        return [tekrar, inis > 5];
    }));
    expect(sonuc).toEqual([[true, false], [false, true]]);
});

test('kütük zıplayarak, çalı kayarak, kaya yalnız yana kaçarak geçilir; renkli şerit doğru yeri gösterir', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => { window.draw = () => {}; });   // yalnız kural sınanır: binlerce kare çizilmesin
    const gec = (tur, hareket, hiz, yer) => page.evaluate(([tur, hareket, hiz, yer]) => {
        // yer: şeridin içinde nerede kaydırılıyor (0 = engele en yakın, 1 = en uzak)
        G.state = 'playing'; G.speed = G.hiz = hiz; G.y = G.vy = G.slideT = 0; G.hava = G.dalis = false; G.bekle = null; G.laneX = G.targetLane = 1;
        const [y0, u0] = isaretYeri(tur), z = y0 + (u0 - y0) * yer;
        G.objs = [{ z, lane: 1, type: tur }];
        ({ jump, slide, bos: () => {} })[hareket]();
        for (let i = 0; i < 120 && G.state === 'playing'; i++) kare();
        return G.state === 'playing';
    }, [tur, hareket, hiz, yer]);
    for (const hiz of [10, 15, 19.5]) {
        for (const yer of [0.02, 0.5, 0.95]) {
            expect(await gec('log', 'jump', hiz, yer), `kütük, ${hiz} m/sn, ${yer}`).toBe(true);
            expect(await gec('branch', 'slide', hiz, yer), `çalı, ${hiz} m/sn, ${yer}`).toBe(true);
        }
        for (const [tur, hareket] of [['log', 'slide'], ['log', 'bos'], ['branch', 'jump'], ['branch', 'bos'], ['rock', 'jump'], ['rock', 'slide']]) {
            expect(await gec(tur, hareket, hiz, 0.5), `${tur} ${hareket} ile geçilmez`).toBe(false);
        }
    }
});

test('kirişin altındayken zıplama bekler, altından çıkınca olur', async ({ page }) => {
    await ac(page);
    const [altinda, sonra, surer] = await page.evaluate(() => {
        slide(); for (let i = 0; i < 6; i++) kare();
        G.objs = [{ z: 0.3, lane: 1, type: 'branch' }]; jump();
        const a = G.hava; let s = false; for (let i = 0; i < 20; i++) { kare(); s = s || G.hava; }
        return [a, s, G.state];
    });
    expect([altinda, sonra, surer]).toEqual([false, true, 'playing']);
});

test('altın yayı zıplayışın yolundadır; yazılı ipucu üç geçişten sonra kalkar', async ({ page }) => {
    await ac(page);
    const r = await page.evaluate(() => {
        STATS.ogren = { log: 0, branch: 0, rock: 0 };
        const once = G.coins; G.objs = []; const z = 12; G.objs.push({ z, lane: 1, type: 'log' }); jetonYayi(z, 1);
        let bas = false; for (let i = 0; i < 200; i++) { const k = G.objs.find((o) => o.type === 'log'); if (!bas && k && k.z <= G.hiz * UCUS.sure / 2) { jump(); bas = true; } kare(); }
        return [G.coins - once, STATS.ogren.log, HAREKET.ITIS > 0, G.state];
    });
    expect(r).toEqual([5, 1, true, 'playing']);
});
