/* ============================================
   Kod Macerası çevrim içi (Köpük ile Dalga): iki gerçek sayfa, gerçek tuş ve dokunuş
   --------------------------------------------
   Kurallar DOM'suz olarak tests/kod-macerasi-mp-motor.mjs'te sınanır; burada oda, birlikte açma, bozucu durumlar, eski sürüm ve ekranlar.
   Veritabanı sahtedir (tests/helpers/iki-sayfa.js); canlı Firebase'in HTTP ve WebSocket yolu sayfa açılmadan kapanır.
   Çalıştırma: npx playwright test tests/kod-macerasi-mp.spec.js
   ============================================ */
'use strict';

/* global KodMacerasiMP, KodMacerasiCore, KmMotor, KmYaris, Multiplayer, AudioManager, db */
const { test, expect } = require('@playwright/test');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { ikiSayfa, odaKur, say } = require('./helpers/iki-sayfa');

test.describe.configure({ timeout: 150000 });
test.use({ hasTouch: true });

const KOK = path.join(__dirname, '..');
const TUS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft' };
const veri = (s, yol) => s.p.evaluate((y) => window.__rtdb.get(y), yol);
const yaz = (s, yol, v) => s.p.evaluate(([y, d]) => window.__rtdb.set(y, d), [yol, v]);
const bak = (s) => s.p.evaluate(() => KodMacerasiMP.bak());
const hatasiz = (S) => expect(S.flatMap((s) => s.hatalar), 'JS hatası yok').toEqual([]);
/** En kısa ok dizisi. */
const oklar = (s) => s.p.evaluate(() => KmMotor.enKisa(KmMotor.kur({ harita: KodMacerasiMP.bak().iz.split('/') })).program);
const olsun = (s, f, ms = 15000) => s.p.waitForFunction(f, null, { timeout: ms });
const turda = (S, n) => Promise.all(S.map((s) => s.p.waitForFunction((k) => { const b = KodMacerasiMP.bak(); return b && b.tur === k && !b.turBitti && b.durum === 'bekle'; }, n, { timeout: 25000 })));

async function tusla(s, prog, basla = true) {
    await s.p.bringToFront();
    for (const c of prog) await s.p.keyboard.press(TUS[c]);
    if (basla) await s.p.keyboard.press('Enter');
}
async function dokun(s, prog, basla = true) {
    await s.p.bringToFront();
    for (const c of prog) await s.p.locator('.kms-palet .kms-' + c).tap();
    if (basla) await s.p.locator('.kms-basla').first().tap();
}

/** İki sayfa + oda. secenek: { boy, yol, tek: yalnız bir tur, once(S): oda kurulmadan, ad: [Ada'nın, Bora'nın adı] } */
async function mac(context, { boy = { width: 1280, height: 720 }, yol = 'hizli', tur, once, ad } = {}) {
    const S = await ikiSayfa(context, 'kod-macerasi', boy), [A, B] = S;
    if (ad) S.forEach((s, i) => { s.ad = ad[i]; });
    for (const s of S) {
        await s.p.evaluate(() => {                                  // oyunun dinleyicileri: geç ve yinelenen haberleri doğrudan vermek için
            window.__dinle = {}; window.__sesler = [];
            const on = Multiplayer.on, cal = AudioManager.play;
            Multiplayer.on = function (t, f) { window.__dinle[t] = f; return on.call(this, t, f); };
            AudioManager.play = function (a) { window.__sesler.push(a); return cal.apply(this, arguments); };
        });
    }
    if (once) await once(S);
    const oda = await odaKur(A, B, yol);
    for (const s of S) await s.p.waitForSelector('.kms-wrap.kmy.hazir');
    if (tur) await yaz(A, `lobbies/${oda}/totalRounds`, tur);
    return { S, A, B, oda };
}

// ---------------------------------------------------------------- baştan sona
test('üç sandık: biri klavye, biri dokunma; önce varan bekler, sandık birlikte açılır, puan doğru, yeniden oynanır', async ({ context }) => {
    const { S, A, B, oda } = await mac(context);
    for (const s of S) { await expect(s.p.locator('.kod-mp-round')).toHaveText('Tur 1/3'); await expect(s.p.locator('.kod-mp-row')).toHaveCount(1); }
    expect((await bak(A)).iz, 'iki çocuk aynı haritayı görür').toBe((await bak(B)).iz);
    expect((await bak(A)).hazine).toEqual((await bak(B)).hazine);
    await expect(A.p.locator('.kms-T'), '1. sandıkta Tekrarla yok').toBeHidden();

    // 1. sandık: Ada varır ve bekler; Bora altı saniye sonra varır. Bora bloklarını önceden dizer: yavaş makinede dokunuşlar 15 sn'lik beklemeyi doldurmasın
    const p1 = await oklar(A);
    await dokun(B, p1, false);
    await tusla(A, p1);
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await expect(A.p.locator('.kms-soz')).toHaveText('Sandığa ilk sen vardın! Arkadaşını bekle, birlikte açın.');
    await expect(B.p.locator('.kms-soz')).toHaveText('Arkadaşın sandığa vardı, seni bekliyor!');
    expect(await bak(B).then((b) => b.dost.durum)).toBe('vardi');
    await A.p.waitForTimeout(3500);
    expect(await veri(A, `lobbies/${oda}/rounds/1/winner`) || null, 'son hamle elde: tur bitmedi').toBe(null);
    await dokun(B, []);                                            // yalnız Başlat
    for (const s of S) await expect(s.p.locator('.kod-round-card')).toContainText('Sandık açıldı!');
    await expect(A.p.locator('.kod-round-card')).toContainText('Önce varan: Sen');
    await expect(B.p.locator('.kod-round-card')).toContainText('Önce varan: Ada');
    for (const s of S) {
        await expect(s.p.locator('.kmy-host .kmy-puan')).toHaveText('1');
        await expect(s.p.locator('.kmy-guest .kmy-puan')).toHaveText('0');
        const b = await bak(s), H = await s.p.evaluate(() => KmMotor.kur({ harita: KodMacerasiMP.bak().iz.split('/') }).sandik);
        for (const r of [b.robot, b.dost]) expect(Math.abs(r.x - H.x) + Math.abs(r.y - H.y), 'iki robot da sandığın yanında').toBeLessThan(1.6);
        expect(Math.abs(b.robot.x - b.dost.x), 'üst üste durmazlar').toBeGreaterThan(0.5);
    }
    expect(await veri(A, `lobbies/${oda}/rounds/1/winner`)).toBe('host');

    // 2. sandık: Tekrarla gelir; Bora kısa programla önce varır
    await turda(S, 2);
    await expect(B.p.locator('.kms-T')).toBeVisible();
    await expect(B.p.locator('.kms-T'), 'ilk kez gören çocukta parlar').toHaveClass(/isaret/);
    const p2 = await oklar(B);
    await dokun(B, p2);
    await olsun(B, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await tusla(A, p2);
    await expect(A.p.locator('.kod-round-card')).toContainText('Önce varan: Bora');
    expect(await veri(A, `lobbies/${oda}/guestScore`)).toBe(1);

    // 3. sandık
    await turda(S, 3);
    const p3 = await oklar(A);
    await tusla(A, p3);
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await tusla(B, p3);
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Tebrikler!', { timeout: 15000 });
    await expect(B.p.locator('.kod-gameover-title')).toHaveText('İyi Oyundu!');
    await expect(A.p.locator('.kmy-skor')).toHaveText('Önce varan: Sen 2 · Bora 1');
    await expect(B.p.locator('.kmy-skor')).toHaveText('Önce varan: Sen 1 · Ada 2');
    for (const s of S) {
        await expect(s.p.locator('.kmy-hazineler > span')).toHaveCount(3);
        const y = (await bak(s)).yildizlar;
        await expect(s.p.locator('.kmy-yildizyazi')).toHaveText(`Kısa program yıldızların: ${y[0] + y[1] + y[2]} / 9`);
        await expect(s.p.locator('#mp-telafi'), 'üçüne de vardı').toHaveCount(0);
        await expect(s.p.locator('#game-area')).not.toContainText(/kaybet|yenildin|daha hızlı/i);
    }
    // oda silinse de kart değişmez
    await yaz(A, `lobbies/${oda}`, null);
    await A.p.waitForTimeout(5500);
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Tebrikler!');
    await expect(B.p.locator('.kod-gameover-title')).toHaveText('İyi Oyundu!');

    // yeniden: Enter ve dokunma
    const once = await say(A);
    await A.p.bringToFront();
    await A.p.keyboard.press('Enter');
    await B.p.bringToFront();
    await B.p.locator('#mp-play-again').tap();
    for (const s of S) await s.p.waitForSelector('.lobby-main');
    const oda2 = await odaKur(A, B, 'hizli');
    for (const s of S) await s.p.waitForSelector('.kms-wrap.kmy.hazir');
    expect((await say(A)).dinleyici - once.dinleyici, 'dinleyici bir kez kurulur').toBe(1);
    await turda(S, 1);
    const q = await oklar(B);
    await tusla(B, q);
    await olsun(B, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await tusla(A, q);
    await expect.poll(() => veri(A, `lobbies/${oda2}/rounds/1/winner`)).toBe('guest');
    // ana sayfa: ikinci oyundan çıkınca iz kalmaz
    await A.p.locator('#game-home').click();
    await expect(A.p.locator('#hub')).toBeVisible();
    expect(await A.p.evaluate(() => KodMacerasiMP.bak())).toBe(null);
    hatasiz(S);
});

test('arkadaşı hiç oynamasa da sandık 15 saniyede açılır; geride kalan incitilmez, üç hazinesi olur, açamadığı sandığı sonra açar', async ({ context }) => {
    const { S, A, B, oda } = await mac(context);
    const t0 = Date.now();
    await tusla(A, await oklar(A));
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    // beklerken robotuna dokunur: zıplar
    await olsun(A, () => KodMacerasiMP.bak().robot.hal === 'dur');        // kendiliğinden zıplaması bitti
    const yer = await A.p.evaluate(() => { const b = KodMacerasiMP.bak(), r = document.querySelector('.kms-tuval[role=img]').getBoundingClientRect(); return { x: r.left + b.robotYer.x, y: r.top + b.robotYer.y - b.kare * 0.4, kare: b.kare }; });
    const dokunduktan = (x, y) => A.p.mouse.click(x, y).then(() => A.p.evaluate(() => ({ ses: window.__sesler.length, hal: KodMacerasiMP.bak().robot.hal })));
    const uzak = await dokunduktan(yer.x + yer.kare * (yer.x > 400 ? -2 : 2), yer.y), degdi = await dokunduktan(yer.x, yer.y);
    expect(degdi.ses, 'ses yalnız robota değince çıkar').toBe(uzak.ses + 1);
    expect(degdi.hal).toBe('sevinc');
    // Bora bu sırada yarım bir program çalıştırır
    await tusla(B, (await oklar(B)).slice(0, 2));
    await expect(B.p.locator('.kms-soz')).toContainText('sandığa varamadım');
    await expect.poll(() => veri(A, `lobbies/${oda}/rounds/1/winner`), { timeout: 20000 }).toBe('host');
    expect(Date.now() - t0).toBeGreaterThan(14000);
    await expect(B.p.locator('.kod-round-card')).toContainText('Önce varan: Ada');
    const g = await B.p.evaluate(() => ({ sesler: window.__sesler, bulanik: [...document.querySelectorAll('.kms-wrap, .kms-wrap *')].filter((e) => /blur/.test(getComputedStyle(e).filter + getComputedStyle(e).backdropFilter)).length, perde: document.querySelectorAll('.kms-perde').length }));
    expect(g.sesler.filter((a) => /error|wrong|lose/.test(a)), 'hata sesi yok').toEqual([]);
    expect(g.bulanik + g.perde, 'karartma ve bulanıklık yok').toBe(0);
    await expect(B.p.locator('#game-area')).not.toContainText(/kaybet|yenildin|daha hızlı|geç kaldın/i);
    expect((await bak(B)).yildizlar[0], 'varamadığı sandıkta yıldız yok').toBeFalsy();
    for (const t of [2, 3]) {
        await turda(S, t);
        const p = await oklar(A);
        await tusla(A, p);
        await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
        await tusla(B, p);
    }
    await expect(B.p.locator('.kod-gameover-title')).toHaveText('İyi Oyundu!', { timeout: 15000 });
    await expect(B.p.locator('.kmy-skor')).toHaveText('Önce varan: Sen 0 · Ada 3');
    await expect(B.p.locator('.kmy-hazineler > span')).toHaveCount(3);
    // açamadığı sandık: ağsız, süresiz
    await expect(A.p.locator('#mp-telafi')).toHaveCount(0);
    const yazi = await B.p.evaluate(() => window.__rtdb.writes.length);
    await B.p.bringToFront();
    await B.p.locator('#mp-telafi').tap();
    await expect(B.p.locator('.kod-mp-round')).toHaveText('1. sandık');
    await expect(B.p.locator('.kmy-kulvar').first()).toBeHidden();
    await dokun(B, await oklar(B));
    await expect(B.p.locator('.kms-soz')).toHaveText('Sandığı açtın!');
    await expect(B.p.locator('.kod-gameover-title')).toHaveText('İyi Oyundu!');
    await expect(B.p.locator('#mp-telafi')).toHaveCount(0);
    expect((await bak(B)).yildizlar[0]).toBe(3);
    expect((await B.p.evaluate((k) => window.__rtdb.writes.slice(k).map((w) => w.path), yazi)).filter((y) => /rounds|Score/.test(y)), 'telafi ağa yazmaz').toEqual([]);
    hatasiz(S);
});

// ---------------------------------------------------------------- bozucu durumlar
test('program yürürken tur biterse eski hamle yeni turun robotunu yürütmez; geç ve yinelenen haberler ekranı bozmaz', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(B);
    await tusla(B, p.slice(0, -1) + (p.at(-1) === 'U' || p.at(-1) === 'D' ? 'L' : 'U'));       // sandığa varmayan uzun program
    await olsun(B, () => { const b = KodMacerasiMP.bak(); return b.durum === 'calis' && b.robot.x !== KmMotor.kur({ harita: b.iz.split('/') }).bas.x; });
    // Ada'nın son hamlesi bu anda ulaşır
    await A.p.evaluate((o) => { const k = `lobbies/${o}/`; window.__rtdb.set(k + 'rounds/1/winner', 'host'); window.__rtdb.set(k + 'hostScore', 1); window.__rtdb.set(k + 'rounds/1/hostFinished', true); window.__rtdb.set(k + 'rounds/1/guestFinished', true); }, oda);
    await expect(B.p.locator('.kod-round-card')).toContainText('Önce varan: Ada');
    await turda(S, 2);
    const z = await veri(B, `lobbies/${oda}/rounds/2/guestPuzzle`);
    await B.p.waitForTimeout(1200);
    expect(await veri(B, `lobbies/${oda}/rounds/2/guestRobotPos`), 'yeni turda ağdaki yer başlangıç').toEqual(z.start);
    // aynı turun haberi yeniden gelir, eski turun haberi geç gelir
    await tusla(B, (await oklar(B)).slice(0, 3), false);
    await B.p.evaluate((o) => {
        const L = window.__rtdb.get('lobbies/' + o), r2 = L.rounds[2], r1 = L.rounds[1];
        const yeni = (n, r) => window.__dinle.NEW_ROUND({ round: n, totalRounds: 3, myPuzzle: r.guestPuzzle, myRobotPos: r.guestRobotPos, opPuzzle: r.hostPuzzle, opRobotPos: r.hostRobotPos, hostScore: 1, guestScore: 0 });
        yeni(2, r2); yeni(2, r2); yeni(1, r1);
        window.__dinle.ROUND_UPDATE({ round: 1, opRobotPos: r1.hostRobotPos, opFinished: true, myFinished: true, roundWinner: 'host', hostScore: 1, guestScore: 0 });
        window.__dinle.ROUND_UPDATE({ round: 2, opRobotPos: { x: 99, y: -4 }, roundWinner: null });
        window.__dinle.ROUND_UPDATE({ round: 2 });
    }, oda);
    const b = await bak(B);
    expect([b.tur, b.turBitti, b.program.replace(/[^URDL]/g, '').length, b.puan.host]).toEqual([2, false, 3, 1]);
    await expect(B.p.locator('.kod-round-card')).toHaveCount(0);
    hatasiz(S);
});

test('önce varanın sekmesi gizliyken de sandık açılır; sandığın önünde uyuyan arkadaş kimseyi kilitlemez', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(A);
    const uyut = (s) => s.p.evaluate(() => { window.requestAnimationFrame = () => 0; });       // gizli sekmede çizim döngüsü durur, ağ ve saatler işler
    await tusla(A, p);
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await uyut(A);
    const t0 = Date.now();
    await tusla(B, p);
    await expect.poll(() => veri(B, `lobbies/${oda}/rounds/1/winner`)).toBe('host');
    expect(Date.now() - t0).toBeLessThan(p.length * 340 + 3000);
    // 2. sandık: Ada'nın döngüsü duruyor; Bora oynar, yine de tur kapanır
    await B.p.waitForFunction(() => KodMacerasiMP.bak().tur === 2, null, { timeout: 15000 });
    await expect.poll(() => bak(A).then((b) => b.tur)).toBe(2);
    await turda([B], 2);
    // Ada uykuya sandığın bir kare önünde dalmış olsun: ağdaki yeri orada, son hamlesi hiç gelmez
    const z = await veri(A, `lobbies/${oda}/rounds/2/hostPuzzle`), q = await oklar(B), D = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
    const son = [...q].slice(0, -1).reduce((k, c) => ({ x: k.x + D[c][0], y: k.y + D[c][1] }), z.start);
    await yaz(A, `lobbies/${oda}/rounds/2/hostRobotPos`, son);
    await tusla(B, q);
    await olsun(B, () => KodMacerasiMP.bak().tutan === 'birak');
    await expect.poll(() => veri(B, `lobbies/${oda}/rounds/2/winner`), { timeout: 5000 }).toBe('guest');
    hatasiz(S);
});

/* Sahte veritabanında her sayfanın ağacı ayrı: transaction ikisinde birden "ilk benim" diyebiliyor. Gerçek sunucu tek kazanan seçer;
   burada sunucunun yerini Playwright tutar: bir yola ilk yazan kazanır, ikincinin transaction'ı düşer. Döner: { yol: ilk yazan } */
async function tekSunucu(context, S) {
    const ilk = {};
    await context.exposeFunction('__ilkYazan', (yol, kim) => { if (ilk[yol]) return false; ilk[yol] = kim; return true; });
    for (const s of S) await s.p.evaluate(() => {
        const sar = (r, yol) => {
            const { transaction, child } = r;
            r.child = (k) => sar(child(k), yol + '/' + k);
            r.transaction = async (fn, ...a) => { const v = fn(window.__rtdb.get(yol)); return v !== undefined && await window.__ilkYazan(yol, v) ? transaction(() => v, ...a) : { committed: false }; };
            return r;
        }, ref = db.ref.bind(db);
        db.ref = (yol) => sar(ref(yol), yol);
    });
    return ilk;
}
test('ikisi aynı anda varırsa tek "önce varan" olur, iki ekran aynı çocuğu söyler', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(A), ilk = await tekSunucu(context, S);
    await tusla(A, p, false);
    await tusla(B, p, false);
    await Promise.all(S.map((s) => s.p.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))));
    for (const s of S) await expect(s.p.locator('.kod-round-card')).toBeVisible();
    const kim = ilk[`lobbies/${oda}/rounds/1/winner`];
    expect(['host', 'guest']).toContain(kim);
    for (const s of S) await expect.poll(() => veri(s, `lobbies/${oda}/rounds/1/winner`)).toBe(kim);
    await expect(A.p.locator('.kod-round-card')).toContainText(kim === 'host' ? 'Önce varan: Sen' : 'Önce varan: Bora');
    await expect(B.p.locator('.kod-round-card')).toContainText(kim === 'host' ? 'Önce varan: Ada' : 'Önce varan: Sen');
    await A.p.waitForTimeout(300);
    expect((await veri(A, `lobbies/${oda}/hostScore`) || 0) + (await veri(A, `lobbies/${oda}/guestScore`) || 0)).toBe(1);
    hatasiz(S);
});

test('tableti tutan başparmak dururken öteki parmak blok dizer, başparmak kalkınca blok eklenmez', async ({ context, browserName }) => {
    test.skip(browserName !== 'chromium', 'çok parmak yalnız CDP ile gönderilir');
    const { S, A } = await mac(context, { boy: { width: 390, height: 780 } }), cdp = await context.newCDPSession(A.p);
    await A.p.bringToFront();
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const T = (type, ...n) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: n }), dizi = () => A.p.evaluate(() => KodMacerasiMP.bak().program);
    const yer = async (q, id) => { const r = await A.p.locator(q).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }; };
    const bas = await yer('.kms-tuval[role=img]', 1), L = await yer('.kms-palet .kms-L', 2), U = await yer('.kms-palet .kms-U', 3), R = await yer('.kms-palet .kms-R', 4);
    await T('touchStart', bas);
    for (const o of [L, U, L]) { await T('touchStart', bas, o); await T('touchEnd', o); }
    await expect.poll(dizi).toBe('LUL');
    await T('touchStart', bas, R); await T('touchEnd', bas); await T('touchEnd');       // iki parmak birden: önce duran kalkar
    await A.p.waitForTimeout(400);                                                      // geç gelen bir tıklama blok eklemesin
    expect(await dizi()).toBe('LULR');
    hatasiz(S);
});

test('arkadaşı çıkınca kart gelir, sahne arkada kalır, yarım kalan sandık açılabilir', async ({ context }) => {
    const { S, A, B } = await mac(context);
    await tusla(A, (await oklar(A)).slice(0, 2));
    await B.p.bringToFront();
    await B.p.locator('#game-home').click();
    await A.p.bringToFront();
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı');
    await expect(A.p.locator('.kmy-son')).toContainText('Arkadaşın oyundan çıktı. İyi yürüdünüz!');
    await expect(A.p.locator('.kmy-son')).not.toContainText(/kazan/i);
    await expect(A.p.locator('.kms-tuval[role=img]')).toBeVisible();
    await A.p.locator('#mp-telafi').click();
    await expect(A.p.locator('.kod-gameover-card')).toHaveCount(0);
    await A.p.locator('.kmy-don').click();                                  // vazgeçip karta döner
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı');
    await A.p.locator('#mp-telafi').click();
    await tusla(A, await oklar(A));
    await expect(A.p.locator('.kms-soz')).toHaveText('Sandığı açtın!');
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı');
    await expect(A.p.locator('.kmy-hazineler > span')).toHaveCount(1);
    await A.p.locator('#mp-go-hub').click();
    await expect(A.p.locator('#hub')).toBeVisible();
    hatasiz(S);
});

test('arkadaşı sayfayı yenilerse (bağı düşerse) bekleyen çocuk takılmaz', async ({ context }) => {
    const { S, A, B, oda } = await mac(context);
    await tusla(A, await oklar(A));
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await B.p.reload();
    await yaz(A, `lobbies/${oda}/presence/guest`, null);                    // canlıda onDisconnect yazar
    await A.p.bringToFront();
    await expect(A.p.locator('.kod-gameover-title')).toHaveText('Rakip Ayrıldı', { timeout: 20000 });
    await expect(A.p.locator('.kmy-hazineler > span'), 'sandıkta bekliyordu: hazinesi onun').toHaveCount(1);
    await expect(A.p.locator('#mp-telafi')).toHaveCount(0);
    expect(S[0].hatalar).toEqual([]);
});

test('bağlantı yavaşlarsa söylenir, onaylar gelince maç sürer', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(A);
    await tusla(B, p);
    await olsun(B, () => KodMacerasiMP.bak().tutan === 'arkadas');
    await A.p.evaluate(() => {                                             // Ada'nın yazıları yolda kalır
        const g = Multiplayer.send.bind(Multiplayer), kuyruk = [];
        window.__birak = () => { Multiplayer.send = g; return kuyruk.reduce((s, a) => s.then(() => g(...a)), Promise.resolve()); };
        Multiplayer.send = (...a) => { kuyruk.push(a); return Promise.resolve(); };
    });
    await tusla(A, p);
    // Bora'nın yeri görünmüştü: Ada sıranın onda olduğunu sanır, 2,5 sn sonra kendi hamlesini yollar, yanıt gelmez
    await expect(A.p.locator('.kms-soz')).toHaveText('Bağlantı bekleniyor…', { timeout: 12000 });
    await A.p.evaluate(() => window.__birak());
    for (const s of S) await expect(s.p.locator('.kod-round-card')).toBeVisible();
    await turda(S, 2);
    // sunucu onayları geç gelir
    await A.p.evaluate(() => window.__rtdb.holdAcks(true));
    const q = await oklar(A);
    await tusla(A, q);
    await A.p.waitForTimeout(1500);
    await A.p.evaluate(() => window.__rtdb.holdAcks(false));
    await tusla(B, q);
    await expect.poll(() => veri(B, `lobbies/${oda}/rounds/2/winner`), { timeout: 25000 }).toBeTruthy();
    await turda(S, 3);
    hatasiz(S);
});

test('yanlış program: robot çarpar, başa döner, ağdaki yeri de başa döner; program durur ve düzenlenir', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(A), z = await veri(A, `lobbies/${oda}/rounds/1/hostPuzzle`);
    // sandığa varmayan, kuma sığmayan program: ilk doğru adımlar, sonra yeniden yeniden aynı yöne
    await tusla(A, p[0] + p[0].repeat(4));
    await expect(A.p.locator('.kms-konus')).toHaveClass(/uyari/);
    await expect.poll(() => bak(A).then((b) => b.durum), { timeout: 6000 }).toBe('bekle');
    await expect.poll(() => veri(A, `lobbies/${oda}/rounds/1/hostRobotPos`)).toEqual(z.start);
    await expect.poll(() => bak(B).then((b) => [b.dost.x, b.dost.y].join()), 'Bora da başa döndüğünü görür').toBe(await bak(A).then((b) => [b.robot.x, b.robot.y].join()));
    // Dur: yürürken basılınca program yerinde kalır, robot ve ağdaki yeri başa gelir
    for (let i = 0; i < 5; i++) await A.p.keyboard.press('Backspace');
    await tusla(A, p);
    await expect.poll(() => veri(A, `lobbies/${oda}/rounds/1/hostRobotPos`), 'yürüyor').not.toEqual(z.start);
    await A.p.keyboard.press('p');
    expect(await bak(A).then((b) => [b.durum, b.program.replace(/[^URDL]/g, '')])).toEqual(['bekle', p]);
    await expect.poll(() => veri(A, `lobbies/${oda}/rounds/1/hostRobotPos`)).toEqual(z.start);
    await A.p.waitForTimeout(500);
    expect(await veri(A, `lobbies/${oda}/rounds/1/hostRobotPos`), 'durduktan sonra hamle gitmez').toEqual(z.start);
    await tusla(A, '');
    await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
    hatasiz(S);
});

/** Çocuğun üst satırda okuduğu söz; saydam ya da gizliyse boş. */
const okunan = (s) => s.p.evaluate(() => { const k = document.querySelector('.kms-konus'), c = getComputedStyle(k); return c.visibility === 'hidden' || Number(c.opacity) < 0.9 ? '' : document.querySelector('.kms-soz').textContent; });
const BEKLIYOR = 'Arkadaşın sandığa vardı, seni bekliyor!';
for (const [w, h] of [[390, 664], [320, 568], [568, 320]]) {
    test(`küçük telefon ${w}x${h}: blok dizmekte olan çocuk arkadaşının sandıkta beklediğini sandık açılana kadar okur`, async ({ context }) => {
        const { S, A, B } = await mac(context), p = await oklar(A);
        await B.p.bringToFront();
        await ekran(B, w, h);
        await dokun(B, p.slice(0, 2), false);
        await expect.poll(() => okunan(B), 'ilk söz ilk blokla çekilir').toBe('');
        await expect(B.p.locator('.kmy-pano')).toHaveCSS('opacity', '1');
        await tusla(A, p);
        await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
        await B.p.bringToFront();
        await expect.poll(() => okunan(B)).toBe(BEKLIYOR);
        await expect(B.p.locator('.kmy-pano'), 'söz, iki yolun yerine geçer').toHaveCSS('opacity', '0');
        await dokun(B, p.slice(2, 3), false);
        const g = await B.p.evaluate(async () => {                     // sandık kendiliğinden açılana kadar (en çok 15 sn) hep okunur mu
            let gorunmez = 0, n = 0;
            while (!KodMacerasiMP.bak().turBitti) { const c = getComputedStyle(document.querySelector('.kms-konus')); n++; if (c.visibility === 'hidden' || Number(c.opacity) < 0.9) gorunmez++; await new Promise((r) => setTimeout(r, 100)); }
            return { gorunmez, n, soz: document.querySelector('.kms-soz').textContent, program: KodMacerasiMP.bak().program.length };
        });
        expect(g).toEqual({ gorunmez: 0, n: g.n, soz: BEKLIYOR, program: 3 });
        expect(g.n, 'bekleme ölçüldü').toBeGreaterThan(20);
        await expect(B.p.locator('.kod-round-card')).toContainText('Önce varan: Ada');
        hatasiz(S);
    });
}

test('arkadaş, robot yürürken ya da hata sözü ekrandayken varırsa: haber yine okunur, hata sözü de okunur; arkadaş başa dönerse haber kalkar', async ({ context }) => {
    const { S, A, B, oda } = await mac(context), p = await oklar(B), z = await veri(B, `lobbies/${oda}/rounds/1/hostPuzzle`);
    const D = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] }, onunde = [...p].slice(0, -1).reduce((k, c) => ({ x: k.x + D[c][0], y: k.y + D[c][1] }), z.start);
    const arkadas = (yer) => yaz(A, `lobbies/${oda}/rounds/1/hostRobotPos`, yer), sil = async (n) => { for (let i = 0; i < n; i++) await B.p.keyboard.press('Backspace'); };
    await B.p.bringToFront();
    await ekran(B, 390, 664);
    // Ekranda okunan sözlerin süresi (ms), sırasıyla; yürürken okunanın başında * var
    await B.p.evaluate(() => {
        window.__sozler = [];
        const bak_ = () => {
            const k = document.querySelector('.kms-konus'), c = getComputedStyle(k), b = KodMacerasiMP.bak(), y = c.visibility === 'hidden' || Number(c.opacity) < 0.9 ? '' : (b.durum === 'calis' ? '*' : '') + document.querySelector('.kms-soz').textContent, L = window.__sozler, son = L[L.length - 1], t = performance.now();
            if (son && son.y === y) son.ms = t - son.t; else L.push({ y, t, ms: 0 });
        };
        setInterval(bak_, 40);
    });
    const sozler = () => B.p.evaluate(() => window.__sozler.filter((q) => q.y).map((q) => [q.y, Math.round(q.ms)]));
    // 1. yürürken: uzun ama sandığa varmayan program; arkadaş bu sırada varır
    await tusla(B, p.slice(0, -1) + (/[UD]/.test(p.at(-1)) ? 'L' : 'U'), false);
    await arkadas(onunde);
    await B.p.keyboard.press('Enter');
    await expect.poll(async () => (await sozler()).some(([y]) => y === '*' + BEKLIYOR), 'yürürken okunur').toBe(true);
    await expect(B.p.locator('.kms-konus')).toHaveClass(/uyari/);
    // başa dönen arkadaş artık beklemiyor
    await arkadas(z.start);
    await expect.poll(() => bak(B).then((b) => b.dost.durum)).not.toBe('vardi');
    await olsun(B, () => KodMacerasiMP.bak().durum === 'bekle');
    await sil(1);
    await expect(B.p.locator('.kms-soz')).toHaveText('Okları diz, Başlat\'a bas!');
    // 2. hata sözü ekrandayken: iki bloklu yarım program; çocuk ekrana hiç dokunmaz
    await sil(p.length);
    await B.p.evaluate(() => { window.__sozler = []; });
    await tusla(B, p.slice(0, 2), false);
    await arkadas(onunde);
    await B.p.keyboard.press('Enter');
    await expect.poll(async () => { const L = await sozler(); return L.length > 0 && L[L.length - 1][0] === BEKLIYOR; }, 'çocuk dokunmadan haber gelir').toBe(true);
    const L = await sozler(), hata = L.find(([y]) => /varamadım/.test(y));
    expect(hata && hata[1], 'hata sözü okunacak kadar kaldı: ' + JSON.stringify(L)).toBeGreaterThan(1800);
    hatasiz(S);
});

for (const gordu of [true, false]) {
    test(`bağı kopan çocuk sonradan gelip "önce varan" olmaz (arkadaşının vardığını ${gordu ? 'görmüştü' : 'görmemişti'})`, async ({ context }) => {
        const { S, A, B, oda } = await mac(context), p = await oklar(A), ilk = await tekSunucu(context, S);
        const kopar = () => B.p.evaluate(() => {                          // canlıdaki gibi: yazılar yerelde işler, giden ve gelen bekler, onay gelmez; bağ gelince önce gelenler, sonra gidenler, sonra onaylar
            const K = BroadcastChannel.prototype, yolla = K.postMessage, koy = window.__rtdb.set, giden = [], gelen = [];
            K.postMessage = function (m) { giden.push([this, m]); };
            window.__rtdb.set = (...a) => { gelen.push(a); };
            window.__rtdb.holdAcks(true);
            window.__bagla = () => { window.__rtdb.set = koy; K.postMessage = yolla; gelen.forEach((a) => koy(...a)); giden.forEach(([k, m]) => k.postMessage(m)); setTimeout(() => window.__rtdb.holdAcks(false), 0); };
        });
        if (!gordu) await kopar();
        await tusla(A, p);
        await olsun(A, () => KodMacerasiMP.bak().tutan === 'arkadas');
        await expect(A.p.locator('.kms-soz')).toContainText('Sandığa ilk sen vardın!');
        if (gordu) { await expect(B.p.locator('.kms-soz')).toHaveText(BEKLIYOR); await kopar(); }
        await tusla(B, p);
        await expect(B.p.locator('.kms-soz')).toContainText(gordu ? 'Bağlantı bekleniyor…' : 'Sandığa ilk sen vardın!', { timeout: 10000 });
        await B.p.evaluate(() => window.__bagla());
        await expect.poll(() => ilk[`lobbies/${oda}/rounds/1/winner`]).toBe('host');
        await expect(A.p.locator('.kod-round-card')).toContainText('Önce varan: Sen');
        await expect(B.p.locator('.kod-round-card')).toContainText('Önce varan: Ada');
        expect((await bak(B)).yildizlar[0], 'kopukken bitirdiği programın yıldızı durur').toBe(3);
        await turda(S, 2);
        hatasiz(S);
    });
}

// ---------------------------------------------------------------- eski sürüm ve ağ biçimi
const eskiDosya = (f) => { try { return execFileSync('git', ['show', '66caf25:js/games/' + f], { cwd: KOK, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8'); } catch (e) { return null; } };
for (const eskiKurucu of [true, false]) {
    test(`birleşmeden önceki sürümle: ${eskiKurucu ? 'eski kurar, yeni katılır' : 'yeni kurar, eski katılır'}`, async ({ context }) => {
        const eski = { mp: eskiDosya('kod-macerasi-mp.js'), shared: eskiDosya('kod-macerasi-shared.js') };
        test.skip(!eski.mp || !eski.shared, 'depo geçmişi yok (sığ kopya)');
        // Yalnız bir sayfa eski dosyaları alır: ilk açılan sayfa kurucudur
        const sayfalar = [];
        context.on('page', (p) => {
            const eskiMi = sayfalar.push(p) === (eskiKurucu ? 1 : 2);
            if (eskiMi) for (const f of ['mp', 'shared']) p.route(new RegExp(`kod-macerasi-${f}(\\.[0-9a-f]+)?\\.js`), (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: eski[f] }));
        });
        const S = await ikiSayfa(context, 'kod-macerasi'), [A, B] = S, [E, Y] = eskiKurucu ? [A, B] : [B, A], [er, yr] = eskiKurucu ? ['host', 'guest'] : ['guest', 'host'];
        const oda = await odaKur(A, B, 'hizli');
        await Y.p.waitForSelector('.kms-wrap.kmy.hazir');
        await E.p.waitForSelector('.kod-block-btn');
        expect((await bak(Y)).ortak, 'eski kurucu iki ayrı harita verir').toBe(!eskiKurucu);
        const D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
        const yolBul = (z) => {
            const dolu = new Set((z.obstacles || []).map((o) => o.x + ',' + o.y)), K = [[z.start.x, z.start.y, []]];
            for (const [x, y, L] of K) { if (x === z.target.x && y === z.target.y) return L; for (const t in D) { const u = x + D[t][0], v = y + D[t][1], k = u + ',' + v; if (u < 0 || v < 0 || u >= z.size || v >= z.size || dolu.has(k)) continue; dolu.add(k); K.push([u, v, L.concat(t)]); } }
            return [];
        };
        for (const t of [1, 2, 3]) {
            await turda([Y], t);
            const z = await veri(E, `lobbies/${oda}/rounds/${t}/${er}Puzzle`), yol = yolBul(z);
            if (t === 1) { await tusla(Y, await oklar(Y)); await olsun(Y, () => KodMacerasiMP.bak().tutan === 'arkadas'); }        // yeni önce varır ve bekler
            await E.p.bringToFront();
            let [x, y] = [z.start.x, z.start.y];
            for (const [i, k] of yol.entries()) {
                await E.p.keyboard.press(k);
                x += D[k][0]; y += D[k][1];
                if (await veri(E, `lobbies/${oda}/rounds/${t}/winner`)) break;
                await expect.poll(() => veri(E, `lobbies/${oda}/rounds/${t}/${er}RobotPos`)).toEqual({ x, y });
                // Bekleyen yeni sürüm, eski arkadaşı sandığa bir adım kala son hamlesini yollar (test son adımı insandan hızlı basmasın)
                if (t === 1 && i === yol.length - 2) await expect.poll(() => veri(E, `lobbies/${oda}/rounds/1/winner`), 'arkadaş bir adım kala önce varan yazılır').toBe(yr);
            }
            await expect.poll(() => veri(Y, `lobbies/${oda}/rounds/${t}/winner`)).toBe(t === 1 ? yr : er);
            await expect(Y.p.locator('.kod-round-card')).toContainText('Sandık açıldı!');
        }
        for (const s of S) await expect(s.p.locator('.kod-gameover-card')).toBeVisible({ timeout: 15000 });
        await expect(Y.p.locator('.kmy-skor')).toHaveText(`Önce varan: Sen 1 · ${E.ad} 2`);
        // Yeni sürümün yazdığı yollar eskisinin yazdıklarının alt kümesi; değerler kuraldaki biçimde
        const yollar = (s) => s.p.evaluate((o) => [...new Set(window.__rtdb.writes.map((w) => w.path).filter((q) => q.startsWith('lobbies/' + o + '/')).map((q) => q.split('/').slice(2).join('/').replace(/\d+/g, 'N').replace(/host|guest/g, 'R')))].sort(), oda);
        const izinli = /^(rounds\/N\/(RRobotPos(\/[xy])?|RFinished|winner)|RScore|currentRound|state|winner|presence\/R|RId|RName|lastActivity|guestId|guestName)$/;
        for (const s of S) for (const q of await yollar(s)) expect(q.replace(/^rounds\/N\/R(RobotPos|Finished)/, 'rounds/N/R$1')).toMatch(izinli);
        hatasiz([Y]);
    });
}

test('üretilen oda eski alanlardan başkasını taşımaz; aynı turun iki haritası aynıdır, ikinci odada sıra baştan başlar', async ({ context }) => {
    const { S, A, oda } = await mac(context);
    const L = await veri(A, `lobbies/${oda}`);
    for (const r of [1, 2, 3]) {
        expect(L.rounds[r].hostPuzzle, `${r}. tur`).toEqual(L.rounds[r].guestPuzzle);
        expect(Object.keys(L.rounds[r].hostPuzzle).filter((k) => !['size', 'grid', 'start', 'target', 'collectibles', 'obstacles', 'optimal'].includes(k))).toEqual([]);
    }
    const boy = await A.p.evaluate(() => { const L = Array.from({ length: 6 }, () => KodMacerasiCore.generateComplexPuzzle(6)); return L.map((z) => z.optimal); });
    expect(boy[0], '1. sandık yine kolay').toBe(5);
    expect(boy[4]).toBeGreaterThanOrEqual(7);
    hatasiz(S);
});

// ---------------------------------------------------------------- ekranlar
/** Ekran boyunu değiştirir; sayfa yeni boyu gerçekten görene kadar bekler (yazılım çiziminde gecikir). */
async function ekran(s, w, h) {
    await s.p.setViewportSize({ width: w, height: h });
    await s.p.waitForFunction(([a, b]) => innerWidth === a && innerHeight === b, [w, h]);
    await s.p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await s.p.waitForTimeout(150);
}
const EKRAN = [[1366, 768, 90], [1280, 720, 90], [1366, 625, 72], [390, 780, 50], [360, 640, 44], [320, 568, 34], [844, 390, 40], [2560, 1300, 150]];
test('sekiz ekranda pano, kulvar ve en büyük harita kaydırmadan sığar; uzun ad ve geniş yazı taşmaz', async ({ context }) => {
    test.setTimeout(240000);
    const { S, A, oda } = await mac(context, {
        ad: ['Ada', 'MWMWMWMWMWMWMWMWMWMW'],
        async once([K]) {                                                  // üç sandık da en büyük harita: 7x5
            await K.p.evaluate(() => {
                let P;
                do P = KmYaris.uret(7, 3); while (KmYaris.harita(P).satir.length < 5 || KmYaris.harita(P).satir[0].length < 7);
                KodMacerasiCore.generateComplexPuzzle = () => JSON.parse(JSON.stringify(P));
            });
        },
    });
    await yaz(A, `lobbies/${oda}/currentRound`, 3);                        // Tekrarla düğmesi de olsun
    await turda([A], 3);
    await A.p.bringToFront();
    for (const [w, h, enAz] of EKRAN) {
        await ekran(A, w, h);
        for (const aralik of ['', '.02em']) {
            await A.p.evaluate((a) => { document.querySelector('.kms-wrap').style.letterSpacing = a; }, aralik);
            await A.p.waitForTimeout(260);
            const o = await A.p.evaluate(() => {
                const g = document.querySelector('#game-area'), W = innerWidth, H = innerHeight, dis = [], kesik = [], kucuk = [];
                const gorunen = [...document.querySelectorAll('.kms-palet button, .kms-islem button, .kmy-pano, .kmy-kulvar, .kod-mp-round, .kmy-puan, .kmy-yuz, .kms-sayac, .kms-soz, .kms-yuva')].filter((e) => e.getClientRects().length);
                for (const e of gorunen) {
                    const r = e.getBoundingClientRect(), ad = e.className + ' ' + e.textContent.slice(0, 12);
                    if (r.left < -0.5 || r.right > W + 0.5 || r.top < 0 || r.bottom > H + 0.5) dis.push(ad);
                    if (e.tagName === 'BUTTON' && !e.classList.contains('kms-yuva') && Math.min(r.width, r.height) < 43.5) kucuk.push(ad + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
                    if (e.scrollWidth > e.clientWidth + 1 && !e.matches('.kmy-yuz')) kesik.push(ad + ' ' + e.scrollWidth + '>' + e.clientWidth);
                }
                const p = document.querySelector('.kmy-pano').getBoundingClientRect();
                for (const e of document.querySelectorAll('.kmy-kulvar, .kod-mp-round')) { const r = e.getBoundingClientRect(); if (r.right > p.right || r.left < p.left || r.top < p.top - 0.5 || r.bottom > p.bottom + 0.5) dis.push('kulvar panodan taşıyor'); }
                const yol = Math.min(...[...document.querySelectorAll('.kmy-yol')].map((e) => e.getBoundingClientRect().width));
                return { kare: KodMacerasiMP.bak().kare, dis, kesik, kucuk, yol, kayar: [g.scrollHeight - g.clientHeight, g.scrollWidth - g.clientWidth] };
            });
            const ad = `${w}x${h} ${aralik}`;
            expect(o.kare, `${ad} kare boyu`).toBeGreaterThanOrEqual(enAz);
            expect([o.dis, o.kesik, o.kucuk], ad).toEqual([[], [], []]);
            expect(o.kayar.map((n) => Math.max(0, n)), `${ad} kaymaz`).toEqual([0, 0]);
            expect(o.yol, `${ad} yol kısalmaz`).toBeGreaterThan(70);
        }
    }
    hatasiz(S);
});

test('maç sonu kartı sekiz ekranda sığar (açılamayan sandık düğmesiyle)', async ({ context }) => {
    test.setTimeout(240000);
    const { S, B } = await mac(context, { ad: ['MWMWMWMWMWMWMWMWMWMW', 'Bora'] });
    await B.p.bringToFront();
    // Bora üç sandığa da varamamış gibi: haber doğrudan verilir
    await B.p.evaluate(() => { window.__dinle.ROUND_UPDATE({ round: 1, roundWinner: 'host' }); });
    await expect(B.p.locator('.kod-round-card')).toBeVisible();
    const kart = (sec) => B.p.evaluate((q) => {
        const e = document.querySelector(q), r = e.getBoundingClientRect(), D = [...e.querySelectorAll('button')].map((b) => b.getBoundingClientRect()), R = e.querySelector('.kmy-robotlar');
        const kesik = [...e.querySelectorAll('h2, p, button, span')].filter((x) => !x.matches('.kmy-skor') && x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).textOverflow !== 'ellipsis').map((x) => x.className + x.textContent.slice(0, 20));
        return { dis: r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || (R ? R.getBoundingClientRect().top : r.top) < 0, kucuk: D.some((b) => b.height < 44), kesik };
    }, sec);
    for (const [w, h] of EKRAN) {
        await ekran(B, w, h);
        await expect.poll(() => kart('.kod-round-card'), `${w}x${h} sandık kartı`).toEqual({ dis: false, kucuk: false, kesik: [] });
    }
    await B.p.evaluate(() => window.__dinle.GAME_OVER({ winner: 'host', hostScore: 3, guestScore: 0 }));
    await expect(B.p.locator('#mp-telafi')).toBeVisible();
    for (const [w, h] of EKRAN) {
        await ekran(B, w, h);
        await expect.poll(() => kart('.kod-gameover-card'), `${w}x${h} maç sonu`).toEqual({ dis: false, kucuk: false, kesik: [] });
    }
    hatasiz(S);
});

// ---------------------------------------------------------------- sağlamlık
test('resimler inmezse iki robot iki renkli düz şekille çizilir, sandık yine açılır; adın içindeki etiket yazı olarak kalır', async ({ context }) => {
    await context.route(/assets\/images\/oyun\//, (r) => r.abort());
    const { S, A, B } = await mac(context, { tur: 1, ad: ['<b>A</b><i>x</i>', 'Bora'] });
    await expect(B.p.locator('.kmy-host .kmy-ad')).toHaveText('<b>A</b><i>x</i>');
    expect(await B.p.locator('.kmy-kulvar b b, .kmy-kulvar i i').count()).toBe(0);
    const renk = await A.p.evaluate(() => {
        const c = document.querySelector('.kms-tuval[role=img]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, say = { sari: 0, lila: 0 };
        for (let i = 0; i < d.length; i += 4) { if (Math.abs(d[i] - 255) + Math.abs(d[i + 1] - 197) + Math.abs(d[i + 2] - 49) < 12) say.sari++; if (Math.abs(d[i] - 183) + Math.abs(d[i + 1] - 139) + Math.abs(d[i + 2] - 240) < 12) say.lila++; }
        return say;
    });
    expect(renk.sari).toBeGreaterThan(300);
    expect(renk.lila).toBeGreaterThan(300);
    const p = await oklar(A);
    await tusla(A, p);
    await tusla(B, p);
    for (const s of S) await expect(s.p.locator('.kod-gameover-card')).toBeVisible({ timeout: 20000 });
    await expect(B.p.locator('.kod-gameover-title'), 'ad kartta da yazıdır').toHaveText(/Oyundu|Tebrikler/);
    hatasiz(S);
});

test('rastgele basan iki çocuk: hata yok, kilitlenme yok, sonra maç yine oynanır', async ({ context }) => {
    test.setTimeout(180000);
    const { S, A, B, oda } = await mac(context);
    const son = Date.now() + 20000, T = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 't', '3', ' ', 'Backspace', 'Enter', 'Enter', 'p', 'Escape', 's', 'k'];
    let n = 11;
    const z = (k) => { n = (n * 1103515245 + 12345) & 0x7fffffff; return n % k; };
    while (Date.now() < son) for (const s of S) await s.p.keyboard.press(T[z(T.length)]);
    const bitti = await A.p.locator('.kod-gameover-card').count();
    if (!bitti) {
        // hangi turda kaldıysa oradan bitirilir
        for (let t = (await bak(A)).tur; t <= 3; t++) {
            await Promise.all(S.map((s) => s.p.waitForFunction((k) => KodMacerasiMP.bak().tur === k, t, { timeout: 25000 })));
            for (const s of [A, B]) {
                if ((await bak(s)).turBitti || (await bak(s)).durum === 'kutla') continue;
                await s.p.bringToFront();
                await s.p.keyboard.press('p');
                await expect.poll(() => bak(s).then((b) => b.durum)).toMatch(/bekle|kutla/);
                for (let i = 0; i < 40 && await bak(s).then((b) => b.durum === 'bekle' && b.program !== ''); i++) await s.p.keyboard.press('Backspace');
                await s.p.keyboard.press('Escape');
                await tusla(s, await oklar(s));
            }
            await expect.poll(() => veri(A, `lobbies/${oda}/rounds/${t}/winner`), { timeout: 25000 }).toBeTruthy();
        }
        for (const s of S) await expect(s.p.locator('.kod-gameover-card')).toBeVisible({ timeout: 15000 });
    }
    hatasiz(S);
});

test('kaynak: tezgâh tek yerde, ağdan gelen metin innerHTML ile basılmaz, emoji yok, doğrudan veritabanı yok', () => {
    const oku = (f) => fs.readFileSync(path.join(KOK, f), 'utf8'), mp = oku('js/games/kod-macerasi-mp.js'), tezgah = oku('js/games/kod-macerasi-tezgah.js'), solo = oku('js/games/kod-macerasi.js');
    for (const ad of ['sonrakiBlok', 'ekle', 'okSimge', 'baslat', 'isIlerle', 'tusla', 'donusIlerle']) expect([mp, solo, tezgah].map((s) => (s.match(new RegExp(`function ${ad}\\(`, 'g')) || []).length), ad).toEqual([0, 0, 1]);
    for (const s of [mp, tezgah, oku('js/games/kod-macerasi-yaris.js'), oku('js/games/kod-macerasi-shared.js'), oku('css/kod-macerasi.css')]) expect(s.match(/innerHTML|insertAdjacentHTML|\bdb\.ref|firebase\.|\p{Emoji_Presentation}/gu)).toBe(null);
    expect(mp.match(/Multiplayer\.send\('(\w+)'/g).filter((x) => !/SUBMIT_MOVE|LEAVE_LOBBY/.test(x))).toEqual([]);
    const kb = ['kopuk.webp', 'kopuk_portre.webp'].reduce((a, f) => a + fs.statSync(path.join(KOK, 'assets/images/oyun/kod-macerasi-mp', f)).size, 0) / 1024;
    expect(kb).toBeLessThanOrEqual(240);
    const sesler = oku('js/audio.js');                       // AudioManager bilmediği adda uyarmaz, sessiz kalır
    for (const [, ad] of (mp + tezgah + solo).matchAll(/\bses\('(\w+)'\)/g)) expect(sesler, `"${ad}" sesi var`).toMatch(new RegExp(`^\\s*${ad}: \\{ freq`, 'm'));
});
