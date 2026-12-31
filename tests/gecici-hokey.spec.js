'use strict';
/* GEÇİCİ: önce / sonra görüntüleri ve gerçek tarayıcıda ölçüm. master'a girmez. */
/* global HokeyDurum */
const fs = require('fs'), { test, expect } = require('@playwright/test');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb'), { disariKapali, kopru } = require('./helpers/iki-sayfa');
const CIKTI = process.env.CIKTI, SAYFA = '/games/hava-hokeyi/index.html';
fs.mkdirSync(CIKTI, { recursive: true });
const yaz = (ad, v) => fs.writeFileSync(`${CIKTI}/${ad}.json`, JSON.stringify(v, null, 1));

function sanalSaat() {
    let t = 1000, L = [], id = 0;
    performance.now = () => t; window.requestAnimationFrame = (f) => { L.push(f); return ++id; };
    window.__tik = (ms) => { t += ms; const K = L; L = []; K.forEach((f) => f(t)); };
}
/* Öteki sayfanın yazdığı 90 ms (70-110 arası titreyerek) sonra ulaşır; sıra korunur. gercek: gerçek saatle */
function gecikmeliAg(gercek) {
    const B = window.BroadcastChannel, K = []; let son = 0, n = 7;
    const rast = () => (n = (n * 16807) % 2147483647) / 2147483647;
    window.BroadcastChannel = class extends B { set onmessage(f) { super.onmessage = (e) => { const s = performance.now(); son = Math.max(son + 0.01, s + 70 + rast() * 40); if (gercek) setTimeout(() => f(e), son - s); else K.push({ t: son, f: () => f(e) }); }; } };
    window.__agVer = () => { while (K.length && K[0].t <= performance.now()) K.shift().f(); };
}
/* Ölçü: ekranda duran disk ile kendi tokmağım. i: tokmak sırası */
function olcer(i) {
    const s = window.__olcu = { kare: 0, ic: 0, gecis: 0, en: 0, serbest: 0, kirik: 0 }; let once = 0, p1 = null, p2 = null;
    window.__olc = () => {
        const q = HokeyDurum(); if (q.evre !== 'oyna') { p1 = p2 = null; once = 0; return; }
        const u = q.tokmak.map((t) => Math.hypot(q.disk.x - t[0], q.disk.y - t[1])), g = 46 - u[i], x = q.disk.x, y = q.disk.y;
        s.kare++; if (g > 4) { s.ic++; once = Math.max(once, g); } else { if (once > 16) s.gecis++; once = 0; } s.en = Math.max(s.en, g);
        if (p2 && Math.min(...u) > 90 && x > 48 && x < 432 && y > 48 && y < 752) { const v1 = [p1[0] - p2[0], p1[1] - p2[1]], v2 = [x - p1[0], y - p1[1]], h = Math.max(Math.hypot(...v1), Math.hypot(...v2)); if (h > 3) { s.serbest++; if (Math.hypot(v2[0] - v1[0], v2[1] - v1[1]) / h > 0.35) s.kirik++; } }
        p2 = p1; p1 = [x, y];
    };
    /** Misafir ekranda gördüğü diske vurur. tur: 'mouse' | 'touch' */
    let vur = 0, basti = false;
    window.__el = (tx, ty, tur) => {
        const d = HokeyDurum(), e = d.ekran(tx, ty), cv = document.querySelector('#cv');
        if (tur === 'touch') { if (d.yer.yatay) e[0] -= 28; else e[1] += 28; }
        const at = (ad) => cv.dispatchEvent(new PointerEvent(ad, { pointerId: 5, pointerType: tur, isPrimary: true, clientX: e[0], clientY: e[1], bubbles: true, cancelable: true }));
        if (tur === 'touch' && !basti) { basti = true; at('pointerdown'); }
        at('pointermove');
    };
    let el = [240, 110], n = 0; s.vurus = 0; let h0 = 0; const Y = (y) => (i ? y : 800 - y);
    window.__oyna = (tur) => {
        const d = HokeyDurum(), k = { x: d.disk.x, y: Y(d.disk.y) }; let x = 240 + (k.x - 240) * 0.5, y = 110;
        if (d.evre !== 'oyna') vur = 0; else if (vur) { vur--; x = k.x + 6; y = k.y + 60; } else if (k.y < 395) {
            const on = k.y < el[1] + 10; x = k.x + (on ? (k.x < 240 ? 80 : -80) : (n++ % 200 < 100 ? 14 : -14)); y = Math.max(46, k.y - 74); if (!on && Math.hypot(el[0] - x, el[1] - y) < 30) vur = 7;
        }
        const u = Math.hypot(x - el[0], y - el[1]) || 1, a = Math.min(vur ? 34 : 22, u) / u; el = [el[0] + (x - el[0]) * a, el[1] + (y - el[1]) * a];
        const h = (i ? 1 : -1) * d.disk.vy; if (d.evre === 'oyna') { if (h0 < 1 && h > 4 && Math.hypot(d.disk.x - d.tokmak[i][0], d.disk.y - d.tokmak[i][1]) < 90) s.vurus++; h0 = h; } else h0 = 0;
        window.__el(el[0], Y(el[1]), tur);
    };
}
const durum = (p) => p.evaluate(() => { const d = HokeyDurum(); delete d.ekran; return d; });
async function ikili(context, boy, gercek) {
    await disariKapali(context);
    await context.addInitScript(gecikmeliAg, gercek);
    await context.addInitScript(fakeFirebaseScript()); await context.addInitScript(kopru); if (!gercek) await context.addInitScript(sanalSaat);
    const A = await context.newPage(), B = await context.newPage();
    for (const [p, r, ad] of [[A, 'host', 'Bora'], [B, 'guest', 'Ada']]) { await p.setViewportSize(boy); await p.goto(`${SAYFA}?role=${r}&lobbyId=ABCDE&name=${ad}`); await p.waitForFunction(() => window.HokeyDurum); }
    await A.evaluate(() => window.__rtdb.set('lobbies/ABCDE/hh/presence/host', true));
    await A.evaluate(olcer, 0); await B.evaluate(olcer, 1);
    return [A, B];
}
const ilerle = async (A, B, n) => { for (let i = 0; i < n; i++) { await A.evaluate(() => { window.__agVer(); window.__tik(1000 / 60); }); await B.evaluate(() => { window.__agVer(); window.__tik(1000 / 60); }); } };
async function kirp(p, d) {      // masadaki kare: diskin ve tokmağın çevresi
    return p.evaluate(([x0, y0, x1, y1]) => { const e = HokeyDurum().ekran, a = e(x0, y0), b = e(x1, y1); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(a[0] - b[0]), height: Math.abs(a[1] - b[1]) }; }, d);
}

test('şerit: arkadaşla oyunda misafirin vuruşu', async ({ context }) => {
    test.setTimeout(120000);
    const [A, B] = await ikili(context, { width: 1366, height: 712 });
    for (let i = 0; i < 600 && ((await durum(A)).evre !== 'oyna' || (await durum(B)).evre !== 'oyna'); i++) await ilerle(A, B, 1);
    const el = (p, x, y) => p.evaluate(([a, b]) => window.__el(a, b, 'mouse'), [x, y]);
    await el(B, 60, 100); await el(A, 240, 640); await ilerle(A, B, 20);
    for (let y = 640; y > 500; y -= 14) { await el(A, 240, y); await ilerle(A, B, 1); }
    for (let i = 0; i < 400 && (await durum(B)).skor[0] < 1; i++) await ilerle(A, B, 1);
    await el(A, 60, 740);
    for (let i = 0; i < 400 && !((await durum(B)).evre === 'oyna' && (await durum(B)).disk.y < 320); i++) { await el(B, 246, 200 + 6 * Math.sin(i / 6)); await ilerle(A, B, 1); }
    // yankı ölçülsün diye el biraz gezinir
    for (let i = 0; i < 50; i++) { await el(B, 246 + 90 * Math.sin(i / 7), 150); await ilerle(A, B, 1); }
    for (let i = 0; i < 16; i++) { await el(B, 246, 190); await ilerle(A, B, 1); }
    const K = [], alan = await kirp(B, [120, 150, 380, 520]);
    for (let i = 0; i < 24; i++) { await el(B, 246, Math.min(350, 190 + i * 22)); await ilerle(A, B, 1); const d = await durum(B); K.push({ i, disk: d.disk, tokmak: d.tokmak[1] }); await B.screenshot({ path: `${CIKTI}/ag-${String(i).padStart(2, '0')}.png`, clip: alan }); if (i === 9) await B.screenshot({ path: `${CIKTI}/ag-tam.png` }); }
    yaz('ag-serit', K);
});

test('şerit: tek kişilik hızlı savurma', async ({ page, context }) => {
    test.setTimeout(60000);
    await disariKapali(context); await context.addInitScript(sanalSaat);
    await page.setViewportSize({ width: 1366, height: 712 }); await page.goto(SAYFA); await page.waitForSelector('.macKart'); await page.evaluate(olcer, 0);
    await page.locator('#basla').click();
    const tik = () => page.evaluate(() => window.__tik(1000 / 60)), el = (x, y) => page.evaluate(([a, b]) => window.__el(a, b, 'mouse'), [x, y]);
    for (let i = 0; i < 40; i++) { await el(254, 690); await tik(); }
    const K = [], alan = await kirp(page, [120, 330, 380, 740]);
    for (let i = 0; i < 16; i++) { await el(254, Math.max(445, 690 - (i + 1) * 28)); await tik(); const d = await durum(page); K.push({ i, disk: d.disk, tokmak: d.tokmak[0] }); await page.screenshot({ path: `${CIKTI}/tek-${String(i).padStart(2, '0')}.png`, clip: alan }); }
    yaz('tek-serit', K);
});

test('ölçü: sanal saatle 3000 kare, okul ağı', async ({ context }) => {
    test.setTimeout(150000);
    const [A, B] = await ikili(context, { width: 1366, height: 712 });
    for (let i = 0; i < 600 && ((await durum(A)).evre !== 'oyna' || (await durum(B)).evre !== 'oyna'); i++) await ilerle(A, B, 1);
    for (let i = 0; i < 1500; i++) await Promise.all([A, B].map((p) => p.evaluate(() => { for (let k = 0; k < 2; k++) { window.__oyna('mouse'); window.__agVer(); window.__tik(1000 / 60); window.__olc(); } })));
    yaz('olcu-sanal', { misafir: await B.evaluate(() => window.__olcu), kurucu: await A.evaluate(() => window.__olcu), skor: (await durum(B)).skor });
});

for (const [ad, boy, tur] of [['tahta', { width: 1920, height: 1080 }, 'touch'], ['tablet', { width: 1024, height: 768 }, 'touch'], ['telefon', { width: 390, height: 724 }, 'touch']]) {
    test(`ölçü: gerçek saatle, dokunarak, ${ad}`, async ({ browser, baseURL }) => {
        test.setTimeout(120000);
        const context = await browser.newContext({ hasTouch: true, viewport: boy, baseURL });
        const [A, B] = await ikili(context, boy, true), hata = []; for (const p of [A, B]) p.on('pageerror', (e) => hata.push(String(e)));
        for (const p of [A, B]) await p.evaluate(() => { const f = () => { if (window.__dur) return; window.__oyna('touch'); window.__olc(); requestAnimationFrame(f); }; requestAnimationFrame(f); });
        await B.waitForFunction(() => window.__olcu.kare > 60, null, { timeout: 40000 });
        await B.waitForTimeout(3000); await B.screenshot({ path: `${CIKTI}/oyun-${ad}.png` });
        await B.waitForTimeout(27000);
        yaz('olcu-' + ad, { misafir: await B.evaluate(() => window.__olcu), kurucu: await A.evaluate(() => window.__olcu), skor: (await durum(B)).skor, hata });
        await context.close();
        expect(hata).toEqual([]);
    });
}
