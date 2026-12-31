// Son Kart: gerçek dokunma, fare ve klavyeyle oynanış; haksız ceza olmaması; el düzeni; kayıt ve jeton; iki sayfayla çevrim içi; eski sürümle uyum.
// Kurallar, masaların zorluğu ve öğreticinin dizilişi: son-kart-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { disariKapali, kopru } = require('./helpers/iki-sayfa');
const { seedGuest } = require('./helpers/guest-seed');
const { SahteSunucu, yalnizWebSocket } = require('./helpers/sahte-sunucu');
const { cihaz, kapatHepsi } = require('./helpers/iki-cihaz');

/* global SonKartOyun, SonKartUI, SonKartNet, SK_Engine, SK_Deck, SK_Masalar, EduKit */
const YOL = '/games/son-kart/index.html', BOYLAR = [[320, 512], [360, 584], [390, 724], [844, 344], [1334, 533], [1334, 676], [768, 968], [2528, 1208]];   // hub'ın oyuna bıraktığı alan
const GECTI = (n) => ({ v: 1, masa: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])), kayip: {}, gordu: ['skip', 'rev', 'd2', 'wild', 'wd4'], kazan: 0, oyna: 0 });

// Oyunun süreleri sahte saatle ölçülür; bu sınır yalnız dolu makinede yavaş açılan sayfaya paydır
test.describe.configure({ timeout: 120000 });

/** Sahte saat yalnız testin dediği kadar ilerler; tutulmazsa gerçek süre de eklenir, yavaş bilgisayarda 4 saniyelik halka erken dolar */
const saatiTut = async (page) => page.clock.pauseAt(await page.evaluate(() => Date.now()) + 5000);
/** Dış ağ ve soket, sayfa açılmadan önce kapanır: canlı veritabanına yol yok */
async function ac(page, { kayit, boy, once, yol = YOL, bekle = 'load', saat } = {}) {
    page.saatli = !!saat;
    if (saat) await page.clock.install();
    await disariKapali(page.context());
    const hatalar = [];
    page.on('pageerror', (e) => { if (!/readonly property/.test(String(e.stack || e))) hatalar.push(e.message); });
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|ERR_FAILED/.test(m.text())) hatalar.push(m.text()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('sonkart_stats')) localStorage.setItem('sonkart_stats', k); }, typeof kayit === 'string' ? kayit : JSON.stringify(kayit));
    if (boy) await page.setViewportSize({ width: boy[0], height: boy[1] });
    if (once) await once();
    await page.goto(yol, { waitUntil: bekle });
    await page.waitForFunction(() => window.SonKartOyun && document.querySelector('.masaD'));
    if (saat) await saatiTut(page);
    return hatalar;
}
const stats = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sonkart_stats')));
const kuyruk = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').filter((x) => x.gameId === 'son-kart'));
const O = (page, f, a) => page.evaluate(`(${f})(SonKartOyun, ${JSON.stringify(a === undefined ? null : a)})`);

/** Elde n kart, ortada `ust`; sıra çocukta. kartlar verilirse onlar ("b3" gibi) */
const elKur = (page, n, kartlar, ust = 'b5') => page.evaluate(([n_, K, u]) => {
    const s = SK_Engine.clone(SonKartOyun.s), D = SK_Deck.buildDeck();
    let i = 7; const r = () => (i = (i * 16807 + 11) % 2147483647) / 2147483647;
    for (let k = D.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [D[k], D[j]] = [D[j], D[k]]; }
    const al = (k) => D.splice(D.findIndex((c) => c.c + c.v === k), 1)[0];
    const ust_ = al(u);
    for (const p of s.pids) s.hands[p] = [];
    s.hands.p0 = K ? K.map(al) : D.splice(0, n_);
    for (const p of s.pids) if (p !== 'p0') s.hands[p] = D.splice(0, 5);
    Object.assign(s, { deck: D, discard: [ust_], curColor: ust_.c, turn: 'p0', dir: 1, winner: null, lastDrawn: null, last: { by: 'b1', action: 'play', card: ust_, color: ust_.c, drew: 0 } });
    SonKartOyun.kur(s);
}, [n, kartlar || null, ust]);

/** Kartın görünen bir noktası (uçuşu beklemez: yeri bellidir) */
const kartNoktasi = (page, id) => page.evaluate((k) => {
    const d = document.querySelector(`#el .kart[data-id="${k}"]`), r = document.getElementById('el').getBoundingClientRect(), x0 = r.left + d._yer.x, y0 = r.top + d._yer.y;
    for (const dy of [22, 40, 60, 90]) for (let dx = 6; dx < d.offsetWidth - 3; dx += 4) { const e = document.elementFromPoint(x0 + dx, y0 + dy); if (e && e.closest('.kart') === d) return [x0 + dx + 3, y0 + dy]; }
    return [x0 + 10, y0 + 22];
}, id);
/** Düğmenin ortasına gerçek fare basışı: sahte saatte locator.click'in beklediği kareler gelmeyebilir */
const tikla = async (page, secici) => { await page.locator(secici).waitFor(); await page.mouse.click(...await orta(page, secici)); };
/** İnsan arası: yeni açılan ekranda aynı yere yarım saniyeden çabuk gelen dokunuşu oyun çift dokunuş sayar. Oyunun kendi saatiyle beklenir. */
const nefes = async (page) => { if (page.saatli) { await page.clock.runFor(600); return; } await page.waitForFunction((t) => performance.now() - t > 600, await page.evaluate(() => performance.now())); };
const masaAc = async (page, no) => { await tikla(page, `.masaD[data-no="${no}"]`); await nefes(page); };
const orta = async (page, secici) => { const k = await page.locator(secici).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };

/** Sıradaki akla yatkın dokunuşun yeri: açık pencerenin düğmesi, uyan kart ya da deste. Sıra bende değilse null */
async function siradaki(page, { sonDe = true } = {}) {
    const n = await page.evaluate((de) => {
        const X = window.SonKartOyun, p = SonKartUI.acikPerde();
        if (p === 'tanit') return '#tanitKart'; if (p === 'mevsim') return '#mevsimler button:nth-child(4)'; if (p === 'halka') return de ? '#bHalka' : null; if (p === 'cekilen') return '#bAt';
        if (p || !X.s || X.s.winner || X.s.turn !== X.ben || X.bekleyen || (X.s.last.action === 'draw' && X.s.last.by === X.ben)) return null;
        const u = X.uyanlar(), el = X.s.hands[X.ben];
        return u.length ? el.filter((c) => u.includes(c.id)).sort((a, b) => (a.c === 'w') - (b.c === 'w'))[0].id : '#deste';
    }, sonDe);
    return n === null ? null : typeof n === 'number' ? kartNoktasi(page, n) : orta(page, n);
}
/** Birden çok parmak: Chromium'da gerçek dokunma (CDP), WebKit'te aynı sırayla parmak olayları */
async function parmaklar(page) {
    const yer = new Map(), cdp = test.info().project.name === 'chromium' ? await page.context().newCDPSession(page) : null;
    const nokta = (id) => ({ x: yer.get(id)[0], y: yer.get(id)[1], id });
    const olay = (tur, id) => page.evaluate(([t, i, x, y]) => {
        const H = window.__hedef = window.__hedef || {};
        if (t === 'pointerdown') H[i] = document.elementFromPoint(x, y);
        (H[i].isConnected ? H[i] : document.body).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 10 + i, pointerType: 'touch', isPrimary: i === 1, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
    }, [tur, id, ...yer.get(id)]);
    return {
        bas: async (id, n) => { yer.set(id, n); if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...yer.keys()].map(nokta) }); else await olay('pointerdown', id); },
        kaydir: async (id, n) => { yer.set(id, n); if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [...yer.keys()].map(nokta) }); else await olay('pointermove', id); },
        kaldir: async (id) => { if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [nokta(id)] }); else await olay('pointerup', id); yer.delete(id); },      // liste kalkan parmaktır; ötekiler basılı kalır
    };
}
async function bitir(page, bas, kosul, { saat = true, secenek } = {}) {
    for (let i = 0; i < 1500; i++) {
        if (await page.evaluate(kosul)) return;
        const n = await siradaki(page, secenek);
        if (n) await bas(n);
        if (saat) await page.clock.runFor(n ? 120 : 300); else await page.waitForTimeout(40);
    }
    throw new Error('masa bitmedi: ' + JSON.stringify(await O(page, '(X) => ({ sira: X.s && X.s.turn, el: X.s && X.s.hands, perde: SonKartUI.acikPerde() })')));
}

test.describe('İlk üç saniye', () => {
    test('dokunma: tek düğme, tek kart; ekranda duran ikinci parmak engel olmaz', async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: 390, height: 724 }, hasTouch: true, baseURL: test.info().project.use.baseURL }), page = await c.newPage();
        const hatalar = await ac(page);
        expect(await page.locator('#oynaAlt').textContent()).toBe('Masa 1: Kaplumbağa');
        await page.touchscreen.tap(...await orta(page, '#bOyna'));
        await expect(page.locator('#bant')).toHaveText('Aynı mevsimi at!');
        expect(await O(page, '(X) => X.uyanlar().length'), 'öğreticide tek kart uyar').toBe(1);
        await expect(page.locator('#isaret')).toBeVisible();
        const id = await O(page, '(X) => X.uyanlar()[0]'), [x, y] = await kartNoktasi(page, id);
        const P = await parmaklar(page);
        await P.bas(1, [200, 300]); await P.bas(2, [x, y]);
        await expect(page.locator('#el .kart.kalkik')).toHaveCount(1);
        await P.kaldir(2);
        await expect.poll(() => O(page, '(X) => [X.s.hands.p0.length, SK_Masalar.kisa(SK_Engine.top(X.s))]')).toEqual([3, 'b3']);
        expect(hatalar).toEqual([]);
        await c.close();
    });
    test('fare', async ({ page }) => {
        const hatalar = await ac(page);
        await page.mouse.click(...await orta(page, '#bOyna'));
        await page.mouse.click(...await siradaki(page));
        await expect.poll(() => O(page, '(X) => X.s.hands.p0.length')).toBe(3);
        expect(hatalar).toEqual([]);
    });
    test('klavye: Enter, ↑, Enter', async ({ page }) => {
        const hatalar = await ac(page);
        await page.keyboard.press('Enter');
        await expect(page.locator('#bant')).toHaveText('Aynı mevsimi at!');
        await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
        await expect.poll(() => O(page, '(X) => X.s.hands.p0.length')).toBe(3);
        expect(hatalar).toEqual([]);
    });
});

test('Öğretici baştan sona dokunarak biter: SON KART beklenir, üç yıldız ve jeton bir kez yazılır, Masa 2 kendi açılır ve yeni kartını tanıtır', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 360, height: 584 }, hasTouch: true, baseURL: test.info().project.use.baseURL }), page = await c.newPage();
    const hatalar = await ac(page, { saat: true }), tap = (n) => page.touchscreen.tap(...n);
    await tap(await orta(page, '#bOyna'));
    const sozler = [];
    for (let i = 0; i < 400 && !(await O(page, '(X) => !!X.s.winner')); i++) {
        const n = await siradaki(page, { sonDe: false }), soz = await page.locator('#bant').textContent();
        if (n && sozler[sozler.length - 1] !== soz) sozler.push(soz);
        if (await page.evaluate(() => SonKartUI.acikPerde() === 'halka')) {
            await page.clock.runFor(9000);                                  // süre yok: düğme bekler
            expect(await page.evaluate(() => SonKartUI.acikPerde())).toBe('halka');
            await tap(await orta(page, '#bHalka'));
        } else if (n) await tap(n);
        await page.clock.runFor(150);
    }
    expect(sozler).toEqual(expect.arrayContaining(['Aynı mevsimi at!', 'Aynı sayı da olur!', 'Uyan kart yok. Desteden çek!', 'Aynı sayıyı at!', 'Bu da uyuyor, bitir!']));
    expect(await O(page, '(X) => X.s.winner')).toBe('p0');
    expect((await stats(page)).masa, 'yıldız kazanma anında yazılır').toEqual({ 1: 3 });
    expect(await kuyruk(page)).toEqual([expect.objectContaining({ gameId: 'son-kart', score: 300, tier: 1 })]);
    await page.clock.runFor(900);
    await expect(page.locator('#odul li:not(.yok)')).toHaveCount(3);
    await page.clock.runFor(3200);
    expect(await O(page, '(X) => X.masa.no')).toBe(2);
    await expect(page.locator('#tanitAd')).toHaveText('Atla');
    expect(await O(page, '(X) => X.s.hands.p0.some((c) => c.v === "skip")'), 'yeni kart çocuğun elinde').toBe(true);
    await page.clock.runFor(2700);
    expect(await page.evaluate(() => SonKartUI.acikPerde())).toBeFalsy();
    expect((await stats(page)).gordu).toEqual(['skip']);
    expect(await kuyruk(page)).toHaveLength(1);
    expect(hatalar).toEqual([]);
    await c.close();
});

for (const [ad, no] of [['fare', 4], ['klavye', 6]]) test(`Masa ${no} ${ad} ile baştan sona oynanır; sonuç yazılır`, async ({ page }) => {
    test.setTimeout(180000);
    const hatalar = await ac(page, { saat: true, kayit: GECTI(no - 1) });
    await tikla(page, `.masaD[data-no="${no}"]`);
    const once = await stats(page);
    if (ad === 'fare') await bitir(page, (n) => page.mouse.click(...n), () => !!window.SonKartOyun.s.winner);
    else for (let i = 0; i < 1500 && !(await O(page, '(X) => !!X.s.winner')); i++) {
        const n = await siradaki(page);
        if (n) {
            const p = await page.evaluate(() => SonKartUI.acikPerde());
            if (p === 'mevsim') await page.keyboard.press('4'); else if (p === 'halka') await page.keyboard.press('s'); else if (p) await page.keyboard.press('Enter');
            else if (await O(page, '(X) => X.uyanlar().length')) { if (await page.locator('#bSon').isVisible()) await page.keyboard.press('s'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); } else await page.keyboard.press('d');
        }
        await page.clock.runFor(n ? 120 : 300);
    }
    const [kazanan, S, K] = [await O(page, '(X) => X.s.winner'), await stats(page), await kuyruk(page)];
    if (kazanan === 'p0') { expect(S.masa[no]).toBeGreaterThanOrEqual(1); expect(K).toEqual([expect.objectContaining({ score: 150 + 50 * S.masa[no], tier: Math.ceil(no / 3) })]); } else { expect(S.kayip[no]).toBe(1); expect(S.masa).toEqual(once.masa); expect(K).toEqual([]); }
    await page.clock.runFor(4500);
    if (kazanan === 'p0') expect(await O(page, '(X) => X.masa.no')).toBe(no + 1);
    else { await expect(page.locator('#sonucBas')).toContainText('kazandı'); await tikla(page, '#sonucDevam'); expect(await O(page, '(X) => [X.masa.no, X.s.winner]')).toEqual([no, null]); }
    expect(await kuyruk(page)).toHaveLength(K.length);
    expect(hatalar).toEqual([]);
});

test.describe('Haksız kayıp yok', () => {
    test('uyan kart varken desteye beş kez basınca el de sıra da değişmez; yalnız Rüzgâr uyuyorsa çekilir', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['b3', 'r7', 'g2']);
        for (let i = 0; i < 5; i++) await page.locator('#deste').click();
        expect(await O(page, '(X) => [X.s.hands.p0.length, X.s.turn]')).toEqual([3, 'p0']);
        await expect(page.locator('#haber')).toHaveText('Atabileceğin kart var');
        await elKur(page, 0, ['wwild', 'r7', 'g2']);
        await page.locator('#deste').click();
        expect(await O(page, '(X) => X.s.hands.p0.length')).toBe(4);
    });
    test('uymayan kart nedenini söyler, ceza yok', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['b3', 'r7', 'g2']);
        await page.mouse.click(...await kartNoktasi(page, await O(page, '(X) => X.s.hands.p0.find((c) => c.c === "r").id')));
        await expect(page.locator('#haber')).toHaveText('Ortada kış 5 var: kış ya da 5 at.');
        expect(await O(page, '(X) => X.s.hands.p0.length')).toBe(3);
    });
    test('düğmeye önceden basmadan ikinci kartını atan: 4 saniyede basarsa ceza yok, basmazsa tam iki kart', async ({ page }) => {
        await ac(page, { saat: true, kayit: GECTI(4) });
        await masaAc(page, 5);
        for (const bas of [true, false]) {
            await elKur(page, 0, ['b3', 'r7']);
            await page.mouse.click(...await siradaki(page));
            await expect(page.locator('#halka')).toBeVisible();
            await page.clock.runFor(3400);
            expect(await O(page, '(X) => !!X.bekleyen'), 'hamle kararı bekler').toBe(true);
            if (bas) await tikla(page, '#bHalka'); else await page.clock.runFor(900);
            expect(await O(page, '(X) => [X.s.hands.p0.length, X.s.last.drew, X.bekleyen]')).toEqual(bas ? [1, 0, null] : [3, -2, null]);
        }
    });
    test('SON KART önceden de denir: düğme yeşil "Dedin" olur, halka çıkmaz', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['b3', 'r7']);
        await page.locator('#bSon').click();
        await expect(page.locator('#bSon')).toHaveText(/Dedin/);
        await page.mouse.click(...await siradaki(page));
        expect(await O(page, '(X) => [X.s.hands.p0.length, X.bekleyen]')).toEqual([1, null]);
    });
    test('çekilen uyan kart sorulur: "Elimde kalsın" sırayı geçirir', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['r7', 'g2']);
        await O(page, '(X) => { const D = X.s.deck, i = D.findIndex((c) => c.c === "b"); D.push(D.splice(i, 1)[0]); }');
        await page.locator('#deste').click();
        await page.locator('#bKalsin').click();
        expect(await O(page, '(X) => [X.s.hands.p0.length, X.s.turn]')).toEqual([3, 'b1']);
    });
    test('mevsim seçmekten vazgeçince kart elde kalır', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['wwild', 'r7', 'g2']);
        await page.mouse.click(...await kartNoktasi(page, await O(page, '(X) => X.uyanlar()[0]')));
        await expect(page.locator('#mevsim')).toBeVisible();
        await page.waitForTimeout(600);                                       // açılır açılmaz gelen dokunuş vazgeçme sayılmaz (Çift dokunuş)
        await page.mouse.click(6, 6);
        await expect(page.locator('#mevsim')).toBeHidden();
        expect(await O(page, '(X) => [X.s.hands.p0.length, X.s.turn]')).toEqual([3, 'p0']);
    });
});

/* Küçük çocuk çoğu şeye iki kez dokunur, tableti tutan başparmağı da elin üstünde durur. */
test.describe('Çift dokunuş ve duran parmak', () => {
    const OYUN_BOY = [[390, 608], [320, 512], [768, 968], [844, 344], [1334, 533], [1334, 676]], KART = (k) => `(X) => X.s.hands.p0.find((c) => c.c + c.v === "${k}").id`;
    const durum = (page) => O(page, '(X) => [X.s.hands.p0.map((c) => c.c + c.v).join(" "), X.s.turn, SK_Masalar.kisa(SK_Engine.top(X.s))]');
    async function ikiKez(page, n, ara) { await page.mouse.click(...n); await page.clock.runFor(ara); await page.mouse.click(...n); await page.clock.runFor(60); }
    test('Rüzgâr\'a iki kez dokunan çocukta mevsim penceresi açık kalır; sonra boş yere dokununca kapanır', async ({ page }) => {
        await ac(page, { saat: true, kayit: GECTI(6) });
        await masaAc(page, 7);
        for (const [w, h] of OYUN_BOY) {
            await page.setViewportSize({ width: w, height: h });
            for (const ara of [90, 120, 300, 400]) {
                await elKur(page, 0, ['b2', 'g3', 'wwild', 'y7', 'r1']); await page.clock.runFor(1500);
                await ikiKez(page, await kartNoktasi(page, await O(page, KART('wwild'))), ara);
                expect(await page.evaluate(() => SonKartUI.acikPerde()), `${w}x${h}, ${ara} ms`).toBe('mevsim');
                expect(await durum(page)).toEqual(['b2 g3 wwild y7 r1', 'p0', 'b5']);
                await page.clock.runFor(600); await page.mouse.click(4, h - 4); await page.clock.runFor(60);
                expect(await page.evaluate(() => SonKartUI.acikPerde()), 'vazgeçilir').toBeFalsy();
            }
        }
        await elKur(page, 0, ['b2', 'g3', 'wwild', 'y7', 'r1']); await page.clock.runFor(1500);
        await page.keyboard.press('ArrowUp'); await page.evaluate((id) => document.querySelector(`#el .kart[data-id="${id}"]`).focus(), await O(page, KART('wwild')));
        await page.keyboard.press('Enter'); await page.clock.runFor(150); await page.keyboard.press('Enter'); await page.clock.runFor(60);
        expect(await page.evaluate(() => SonKartUI.acikPerde()), 'Enter\'a iki kez basınca mevsim seçilmiş olmaz').toBe('mevsim');
        await page.clock.runFor(600); await page.keyboard.press('Enter'); await page.clock.runFor(60);
        expect((await durum(page))[2]).toBe('wwild');
    });
    test('Atla\'ya iki kez dokununca yerine kayan kart gitmez; masa düğmesine iki kez dokununca yeni kartın tanıtımı kapanmaz', async ({ page }) => {
        await ac(page, { saat: true, kayit: { ...GECTI(6), gordu: [] } });
        for (const [w, h] of OYUN_BOY) {
            await page.setViewportSize({ width: w, height: h }); await page.clock.runFor(60);
            for (const ara of [90, 200, 400]) {
                await ikiKez(page, await orta(page, '.masaD[data-no="4"]'), ara);
                expect(await O(page, '(X) => [SonKartUI.acikPerde(), X.S.gordu.length, X.s.hands.p0.length]'), `${w}x${h}, ${ara} ms`).toEqual(['tanit', 0, 5]);
                await page.evaluate(() => SonKartUI.kapat()); await page.clock.runFor(600);
                await tikla(page, '#bMola'); await page.clock.runFor(600); await tikla(page, '#molaMenu'); await page.clock.runFor(600);
                await page.evaluate(() => { SonKartOyun.S.gordu.length = 0; delete SonKartOyun.S.yarim; });
            }
            await ikiKez(page, await orta(page, '.masaD[data-no="7"]'), 120);
            expect(await O(page, '(X) => [X.masa.no, X.s.hands.p0.length, X.s.last.action]'), 'ikinci dokunuş altına gelen eli oynatmaz').toEqual([7, 6, 'start']);
            for (const ara of [90, 200, 400]) {
                await elKur(page, 0, ['b1', 'bskip', 'b3', 'b7', 'b9', 'r1']); await page.clock.runFor(1500);
                await ikiKez(page, await kartNoktasi(page, await O(page, KART('bskip'))), ara);
                expect(await durum(page), `${w}x${h}, ${ara} ms`).toEqual(['b1 b3 b7 b9 r1', 'p0', 'bskip']);      // iki kişi: Atla'dan sonra sıra yine çocukta
            }
            await page.clock.runFor(600); await tikla(page, '#bMola'); await page.clock.runFor(600); await tikla(page, '#molaMenu'); await page.clock.runFor(600);
            await page.evaluate(() => { SonKartOyun.S.gordu.length = 0; delete SonKartOyun.S.yarim; });
        }
    });
    test('başparmak uyan kartın üstünde dururken öteki parmak kartını atar; başparmak kalkınca hiçbir şey olmaz', async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: 390, height: 608 }, hasTouch: true, baseURL: test.info().project.use.baseURL }), page = await c.newPage();
        const hatalar = await ac(page, { saat: true, kayit: GECTI(6) });
        await masaAc(page, 7);
        const el = ['b2', 'b3', 'g3', 'y7', 'r1'], n = async (k) => kartNoktasi(page, await O(page, KART(k))), kur = async () => { await elKur(page, 0, el); await page.clock.runFor(1500); }, P = await parmaklar(page), git = (ms) => page.clock.runFor(ms);
        for (const duran of ['b2', 'g3']) {                                                           // uyan kart, uymayan kart
            await kur();
            const a = await n(duran), b_ = await n('b3');
            await P.bas(1, a); await git(900); await P.bas(2, b_);
            await expect(page.locator('#el .kart.kalkik')).toHaveAttribute('data-id', String(await O(page, KART('b3'))));
            await git(80); await P.kaldir(2);
            expect(await durum(page), duran + ' üstünde duran parmak').toEqual(['b2 g3 y7 r1', 'b1', 'b3']);
            await git(200); await P.kaldir(1);
            expect((await durum(page))[0], 'kalkan başparmak kart atmaz').toBe('b2 g3 y7 r1');
        }
        await kur();                                                                                  // öteki parmak desteye basar
        await P.bas(1, await n('b2')); await git(900); await P.bas(2, await orta(page, '#deste')); await git(80); await P.kaldir(2);
        await expect(page.locator('#haber')).toHaveText('Atabileceğin kart var');
        await git(200); await P.kaldir(1);
        expect(await durum(page)).toEqual([el.join(' '), 'p0', 'b5']);
        await kur();                                                                                  // parmak destede duruyor
        await P.bas(1, await orta(page, '#deste')); await git(900); await P.bas(2, await n('b3')); await git(80); await P.kaldir(2);
        const soz = await page.locator('#haber').textContent();
        await git(200); await P.kaldir(1);
        expect((await durum(page))[0]).toBe('b2 g3 y7 r1'); await expect(page.locator('#haber')).toHaveText(soz);
        await kur(); await git(600);                                                                  // rakibin sırasında konup kalan parmak, sıra gelince kalkar
        const a = await n('b3'), b2 = await n('b2');
        await page.touchscreen.tap(...a); await P.bas(1, [b2[0], b2[1] + 30]);
        for (let i = 0; i < 60 && (await durum(page))[1] !== 'p0'; i++) await git(200);
        await git(700);
        const once = await durum(page);
        expect(once[1]).toBe('p0');
        await P.kaldir(1);
        expect(await durum(page)).toEqual(once);
        await kur(); await git(600);                                                                  // rakip düşünürken elde GEZİNEN parmak kart seçiyordur: sıra gelince bıraktığı kart gider
        const [ilk, sonra] = [await n('r1'), await n('y7')];
        await page.touchscreen.tap(...(await n('b3'))); await git(600); await P.bas(1, ilk); await git(250); await P.kaydir(1, sonra);
        for (let i = 0; i < 60 && (await durum(page))[1] !== 'p0'; i++) await git(200);
        await git(700);
        const [id, adet] = await O(page, '(X) => [X.uyanlar()[0], X.s.hands.p0.length]'), hedef = await kartNoktasi(page, id);
        await P.kaydir(1, [hedef[0] + 2, hedef[1]]); await git(60); await P.kaldir(1); await git(60);
        expect(await O(page, '(X, k) => [X.s.hands.p0.length, X.s.hands.p0.some((c) => c.id === k)]', id), 'gezinen parmağın bıraktığı kart').toEqual([adet - 1, false]);
        expect(hatalar).toEqual([]);
        await c.close();
    });
});

test.describe('El', () => {
    test('sekiz boyda 7, 15, 18, 22 kart: hepsi ekranda, kaydırma yok, uyan kartın boş şeridi ≥ 44 (22 kartta 38), ötekilerin ≥ 22 px', async ({ page }) => {
        test.setTimeout(180000);
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        const kotu = [];
        for (const [w, h] of BOYLAR) {
            await page.setViewportSize({ width: w, height: h });
            for (const n of [7, 15, 18, 22]) {
                await elKur(page, n);
                await page.evaluate(() => Promise.all(document.getAnimations().map((a) => { try { a.finish(); } catch { /* sonsuz */ } return 0; })));
                kotu.push(...await page.evaluate(([W, H, N]) => {
                    const L = [], r = document.getElementById('el').getBoundingClientRect(), X = window.SonKartOyun, u = new Set(X.uyanlar());
                    for (const d of document.querySelectorAll('#el .kart')) {
                        const id = +d.dataset.id, uyan = u.has(id), x0 = r.left + d._yer.x, y0 = r.top + d._yer.y - (uyan ? 14 : 0), g = d.offsetWidth, y = y0 + 20;
                        let serit = 0, en = 0;
                        for (let x = Math.ceil(x0); x < x0 + g; x++) { const e = document.elementFromPoint(x, y); if (e && e.closest('.kart') === d) en = Math.max(en, ++serit); else serit = 0; }
                        const gerek = uyan ? (N === 22 ? 38 : 44) : (N === 22 ? 16 : 22);
                        if (x0 < -0.5 || x0 + g > W + 0.5 || y0 < 0 || y0 + d.offsetHeight > H + 0.5) L.push(`${W}x${H} ${N} kart: ${id} ekran dışında`);
                        if (en < gerek - 1) L.push(`${W}x${H} ${N} kart: ${uyan ? 'uyan' : 'öteki'} şerit ${en}`);
                    }
                    if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) L.push(`${W}x${H} kaydırma`);
                    if (document.querySelectorAll('#el .kart').length !== N) L.push('kart sayısı');
                    return L;
                }, [w, h, n]));
            }
        }
        expect(kotu).toEqual([]);
    });
    test('dar yerde "Kaplumbağa" hecesinden bölünür: masada ve bekleme odasında, geniş yazıyla da; kısalmaz', async ({ page }) => {
        await ac(page, { kayit: GECTI(10) });
        /** Ekrandaki adların satırları; sığmayan ad "…" sayılır */
        const satirlar = (sec) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => /Kap/.test(e.textContent)).map((e) => {
            const t = e.firstChild, L = []; let ust = null;
            for (let i = 0; i < t.length; i++) { if (t.data[i] === '\u00AD') continue; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1); const K = r.getClientRects(), k = K[K.length - 1]; if (!k) continue; if (ust === null || k.top > ust + 4) { L.push(''); ust = k.top; } L[L.length - 1] += t.data[i]; }
            return L.join('-') + (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2 ? '…' : '');
        }), sec);
        const HECE = /^Kap-?lum-?ba-?ğa$/, kotu = [];
        for (const a of ['0', '.02em', '.05em']) {
            await page.addStyleTag({ content: `.koltuk span, .rakip .isim { letter-spacing: ${a} }` });
            for (const [w, h] of [[320, 408], [320, 512], [360, 584], [390, 608], [568, 228], [568, 274], [640, 314], [844, 344], [1334, 533]]) {
                await page.setViewportSize({ width: w, height: h });
                await page.evaluate(() => SonKartUI.lobi({ kod: 'WK7M', kurucu: true, baslar: true, koltuklar: ['rakun', 'tavsan', 'baykus', 'kaplumbaga'].map((huy) => ({ ad: SK_Masalar.HAYVAN[huy], huy })), ileti: '' }));
                const oda = await satirlar('.koltuk span');
                await page.evaluate(() => document.getElementById('bAyril').click()); await page.evaluate(() => { document.querySelector('.masaD[data-no="8"]').click(); });
                const masa = await satirlar('.rakip .isim');
                for (const [yer, L] of [['oda', oda], ['masa', masa]]) if (L.length !== 1 || !HECE.test(L[0])) kotu.push(`${yer} ${w}x${h} ${a}: ${L}`);
                await page.evaluate(() => { document.getElementById('bMola').click(); document.getElementById('molaMenu').click(); });
            }
        }
        expect(kotu).toEqual([]);
    });
    test('rakip adları kısalmaz: "Kaplumbağa" sekiz boyda, üç rakiple bile tam okunur', async ({ page }) => {
        await ac(page, { kayit: GECTI(10) });
        await page.locator('#bSerbest').click(); await tikla(page, '#serbestler button:nth-child(3)');
        for (const [w, h] of BOYLAR) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(() => page.evaluate(() => {
                const L = [...document.querySelectorAll('.rakip .isim')]; L.forEach((e) => { e.textContent = 'Kaplum\u00ADbağa'; e.style.letterSpacing = '.02em'; });
                return L.length === 3 && L.every((e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 2 && parseFloat(getComputedStyle(e).fontSize) >= 14);
            }), { message: `${w}x${h}` }).toBe(true);
        }
    });
    test('320 px, 18 kart: her birine parmakla ulaşılır; dışarı kaydırınca vazgeçilir', async ({ browser }) => {
        const c = await browser.newContext({ viewport: { width: 320, height: 512 }, hasTouch: true, baseURL: test.info().project.use.baseURL }), page = await c.newPage();
        await ac(page, { kayit: GECTI(4) });
        await page.locator('.masaD[data-no="5"]').tap();
        await elKur(page, 18);
        const P = await parmaklar(page);
        for (const id of await O(page, '(X) => X.s.hands.p0.map((c) => c.id)')) {
            const n = await kartNoktasi(page, id);
            await P.bas(1, n);
            await expect(page.locator('#el .kart.kalkik')).toHaveAttribute('data-id', String(id));
            await P.kaydir(1, [n[0], 150]); await P.kaydir(1, [n[0], 60]); await P.kaldir(1);
        }
        expect(await O(page, '(X) => [X.s.hands.p0.length, X.s.turn]'), 'vazgeçilen kart elde kalır').toEqual([18, 'p0']);
        await c.close();
    });
    test('kartlar her hamlede yeniden kurulmaz: kalan kartların düğümü aynıdır', async ({ page }) => {
        await ac(page, { kayit: GECTI(4) });
        await masaAc(page, 5);
        await elKur(page, 0, ['b3', 'r7', 'g2', 'y1']);
        await page.evaluate(() => { window.__d = [...document.querySelectorAll('#el .kart')]; });
        await page.mouse.click(...await siradaki(page));
        expect(await page.evaluate(() => window.__d.filter((d) => d.isConnected).length)).toBe(3);
    });
});

test('Yan telefonda üçüncü yıldızın hedefi masa açılırken bantta iki saniye durur; tanıtım varsa ondan sonra', async ({ page }) => {
    await ac(page, { boy: [844, 344], kayit: { ...GECTI(6), gordu: [] } });
    await page.locator('.masaD[data-no="7"]').click();
    await expect(page.locator('#bant')).toHaveText('3. yıldız: rakipte 4 kart kalsın');
    await expect(page.locator('#bant')).toHaveText(/^(Sıra sende|Desteden çek)!$/, { timeout: 4000 });
    await page.locator('#bMola').click(); await page.locator('#molaMenu').click();
    await page.locator('.masaD[data-no="4"]').click();
    await expect(page.locator('#tanit')).toBeVisible(); await expect(page.locator('#tanit')).toBeHidden({ timeout: 5000 });
    await expect(page.locator('#bant')).toHaveText('3. yıldız: rakiplerde 8 kart kalsın');
});

test('Mola, açık kural sayfası ve gizli sekme rakibi ve halkayı durdurur', async ({ page }) => {
    await ac(page, { saat: true, kayit: GECTI(4) });
    await masaAc(page, 5);
    const sira = () => O(page, '(X) => X.s.turn');
    const gizle = (evet) => page.evaluate((g) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => g }); document.dispatchEvent(new Event('visibilitychange')); }, evet);
    await elKur(page, 0, ['b3', 'r7', 'g2', 'y1']);
    await page.mouse.click(...await siradaki(page));
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toBeVisible();
    await page.clock.runFor(6000);
    expect(await sira()).toBe('b1');
    await page.keyboard.press('p');
    await gizle(true); await page.clock.runFor(6000);
    expect(await sira()).toBe('b1');
    await gizle(false); await page.clock.runFor(6000);
    expect(await O(page, '(X) => X.s.last.by')).toBe('b1');
    await elKur(page, 0, ['b3', 'r7']);
    await page.mouse.click(...await siradaki(page));
    await gizle(true); await page.clock.runFor(8000); await gizle(false);
    expect(await O(page, '(X) => !!X.bekleyen'), 'halka gizliyken durur').toBe(true);
    await tikla(page, '#bHalka');
    expect(await O(page, '(X) => X.s.hands.p0.length')).toBe(1);
});

test('Kazanma anında çıkılsa da yıldız ve jeton bir kez durur; bozuk kayıt oyunu bozmaz', async ({ page }) => {
    const hatalar = await ac(page, { kayit: '{"v":1,"masa":{"1":9,"2":"x","3":-1},"kayip":[],"gordu":"skip","kazan":null' });
    expect(await O(page, '(X) => X.S')).toEqual({ v: 1, masa: {}, kayip: {}, gordu: [], kazan: 0, oyna: 0 });
    await page.evaluate((k) => localStorage.setItem('sonkart_stats', k), JSON.stringify(GECTI(4)));
    await page.reload(); await page.waitForFunction(() => window.SonKartOyun && window.SonKartOyun.S.masa[4]);
    await masaAc(page, 5);
    await elKur(page, 0, ['b3']);
    await page.mouse.click(...await siradaki(page));
    expect(await O(page, '(X) => X.s.winner')).toBe('p0');
    await page.reload(); await page.waitForFunction(() => window.SonKartOyun);
    const S = await stats(page);
    expect(S.masa[5]).toBe(3); expect(S.kazan).toBe(1);
    expect(await kuyruk(page)).toHaveLength(1);
    expect(hatalar).toEqual([]);
});

test('Yarım kalan masa sürer: menüde "Devam et", aynı el; "Baştan başla" yeni el dağıtır', async ({ page }) => {
    await ac(page, { saat: true, kayit: GECTI(4) });
    await masaAc(page, 5);
    for (let i = 0; i < 60 && !(await O(page, '(X) => X.s.last.by === "b1" && X.s.last.action !== "draw"')); i++)      /* biten hamle yazılır; çekiş ortasında yenileyen aynı kartı yine çeker */ { const n = await siradaki(page); if (n) await page.mouse.click(...n); await page.clock.runFor(200); }
    const el = await O(page, '(X) => X.s.hands');
    await page.reload(); await page.waitForFunction(() => window.SonKartOyun && window.SonKartOyun.S.yarim);
    await expect(page.locator('#oynaYazi')).toHaveText('Devam et'); await expect(page.locator('#oynaAlt')).toHaveText('Masa 5: Tavşan');
    await tikla(page, '#bOyna');
    expect(await O(page, '(X) => X.s.hands')).toEqual(el);
    await tikla(page, '#bMola'); await tikla(page, '#molaBastan');
    expect(await O(page, '(X) => X.s.hands')).not.toEqual(el);
});

test('Onuncu masa bitince usta penceresi, sonra serbest masa; serbest masada kazanınca 200', async ({ page }) => {
    await ac(page, { saat: true, kayit: GECTI(9) });
    await tikla(page, '#bOyna');
    expect(await O(page, '(X) => X.masa.no')).toBe(10);
    await elKur(page, 0, ['b3']);
    await page.mouse.click(...await siradaki(page));
    await page.clock.runFor(5000);
    await expect(page.locator('#sonucBas')).toHaveText('Ağaç evin ustası sensin!');
    await tikla(page, '#sonucDevam'); await nefes(page);
    await tikla(page, '#serbestler button:nth-child(3)'); await nefes(page);
    expect(await O(page, '(X) => X.s.pids.length')).toBe(4);
    await elKur(page, 0, ['b3']);
    await page.mouse.click(...await siradaki(page));
    await page.clock.runFor(2000);
    await expect(page.locator('#sonucBas')).toHaveText('Kazandın!');
    expect((await kuyruk(page)).map((x) => x.score)).toEqual([expect.any(Number), 200]);
});

test('gstatic yanıt vermezken menü hemen açılır, masa oynanır; "Arkadaşınla" anlaşılır ileti verir ve Firebase ancak orada istenir', async ({ page }) => {
    const istek = [];
    const t0 = Date.now();
    await ac(page, { once: () => page.route(/gstatic|firebase/, (r) => { istek.push(r.request().url()); if (/firebase-config/.test(r.request().url())) return r.continue(); return new Promise(() => {}); }) });
    expect(Date.now() - t0).toBeLessThan(5000);
    await expect(page.locator('#bOyna')).toBeVisible();
    await page.mouse.click(...await orta(page, '#bOyna'));
    await page.mouse.click(...await siradaki(page));
    await expect.poll(() => O(page, '(X) => X.s.hands.p0.length')).toBe(3);
    expect(istek, 'oyun Firebase istemez').toEqual([]);
    await page.locator('#bMola').click(); await page.locator('#molaMenu').click();
    await page.locator('#bArkadas').click(); await page.locator('#bKur').click();
    await expect(page.locator('#bVazgec')).toBeVisible();
    await expect(page.locator('#bHizli')).toBeDisabled();
    await expect(page.locator('#agIleti')).toHaveText('Şu an bağlanılamıyor. Tek başına oynayabilirsin.', { timeout: 14000 });
    await expect(page.locator('#bHizli')).toBeEnabled();
    expect(istek.length).toBeGreaterThan(0);
});

test('Resimler inmezken kartlar çizilir ve oynanır; aynı adres saniyede birden çok istenmez', async ({ page }) => {
    const say = {};
    const hatalar = await ac(page, { once: () => page.route(/images\/oyun\//, (r) => { const u = r.request().url(); say[u] = (say[u] || 0) + 1; return r.abort(); }) });
    await page.locator('#bOyna').click();
    await page.mouse.click(...await siradaki(page));
    await expect.poll(() => O(page, '(X) => X.s.hands.p0.length')).toBe(3);
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('#iskarta .kart:last-child')).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    expect(Object.entries(say).filter(([, n]) => n > 5)).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('Resim inmezse Atla, Yön ve Rüzgâr kartının adı köşesinde okunur; üst üste duran elde de örtülmez', async ({ page }) => {
    await ac(page, { kayit: GECTI(6), once: () => page.route(/images\/oyun\/son-kart\//, (r) => r.abort()) });
    await page.locator('.masaD[data-no="7"]').click();
    for (const [w, h] of [[320, 512], [390, 608], [568, 274]]) {
        await page.setViewportSize({ width: w, height: h });
        await elKur(page, 0, ['g4', 'y8', 'yskip', 'r6', 'bskip', 'brev', 'bd2', 'wwild', 'wwd4']);
        await page.evaluate(() => Promise.all(document.getAnimations().map((a) => { try { a.finish(); } catch { /* sonsuz */ } return 0; })));
        expect(await page.evaluate(() => [...document.querySelectorAll('#el .kart.uyan:not([class*="v-d2"])')].filter((k) => !/v-\d/.test(k.className)).map((k) => {
            const s = k.querySelector('.kose'), r = s.getBoundingClientRect(), st = getComputedStyle(s, '::before'), e = document.elementFromPoint(r.left + 32, r.top + 9);
            return st.content.replace(/["\u00AD]/g, '') + (e && e.closest('.kart') === k ? '' : ' örtülü') + (parseFloat(st.fontSize) >= 14 ? '' : ' küçük');
        })), `${w}x${h}`).toEqual(['ATLA', 'YÖN', 'RÜZGÂR', 'RÜZGÂR']);
    }
});

test('Yavaş ağda "Oyna"ya hemen basan çocuk boş ekran görmez: resimler gelmeden kartlar çizilidir ve ilk hamle yapılır', async ({ page }) => {
    let birak = () => {}; const kapi = new Promise((r) => { birak = r; });
    await ac(page, { bekle: 'domcontentloaded', once: () => page.route(/images\/oyun\//, async (r) => { await kapi; await r.continue().catch(() => {}); }) });
    await page.locator('#bOyna').click({ timeout: 8000 });                         // gerçek tıklama kare ister: WebKit hiç çizmiyorsa burada düşer
    await expect(page.locator('#el .kart')).toHaveCount(4);
    expect(await page.evaluate(() => [...document.querySelectorAll('#el .kart')].every((k) => /\S/.test(k.textContent) && getComputedStyle(k).backgroundColor !== 'rgba(0, 0, 0, 0)'))).toBe(true);
    await page.mouse.click(...await siradaki(page));
    await expect.poll(() => O(page, '(X) => X.s.hands.p0.length')).toBe(3);
    birak();
});

test('Site içinde: karttan açılınca klavye tıklamadan oyundadır, ses ilk tuşla çalar; uzun basış menüsü açılmaz', async ({ page, context }) => {
    await disariKapali(context); await seedGuest(context, ['son-kart', 'mp:son-kart']); await context.addInitScript(fakeFirebaseScript());
    await context.addInitScript(() => { window.__ton = 0; const T = window.AudioContext || window.webkitAudioContext; if (T) { const o = T.prototype.createOscillator; T.prototype.createOscillator = function () { window.__ton++; return o.call(this); }; } });
    await page.goto('/');
    await page.locator('.game-card[data-online][data-game="son-kart"]').first().click();
    const f = page.frameLocator('iframe.sk-iframe');
    await expect(f.locator('#bOyna')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.activeElement && document.activeElement.className)).toContain('sk-iframe');
    await page.keyboard.press('Enter');
    await expect(f.locator('#bant')).toHaveText('Aynı mevsimi at!');
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
    const ic = page.frames().find((x) => x.url().includes('games/son-kart'));
    await expect.poll(() => ic.evaluate(() => SonKartOyun.s.hands.p0.length)).toBe(3);
    if (await ic.evaluate(() => !!(window.AudioContext || window.webkitAudioContext))) {
        await expect.poll(() => ic.evaluate(() => window.__ton)).toBeGreaterThan(0);
        expect(await ic.evaluate(() => EduKit.audio.context().state)).toBe('running');
    }
    expect(await ic.evaluate(() => [...document.querySelectorAll('#el .kart, #deste, #bMola, body')].map((x) => x.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))))).not.toContain(true);
});

test('Dosyalar: satır içi betik, emoji, dış yazı tipi yok; resimler ≤ 700 KB', () => {
    const kok = path.join(__dirname, '..'), oku = (f) => fs.readFileSync(path.join(kok, f), 'utf8');
    const html = oku('games/son-kart/index.html');
    expect(html.match(/<script(?![^>]*\bsrc=)[^>]*>/g)).toBeNull();
    expect(html).not.toMatch(/googleapis|gstatic|databaseURL|on(click|load)=/);
    for (const f of ['index.html', 'game.js', 'js/ui.js', 'js/kart.js', 'js/net.js', 'js/masalar.js', 'css/style.css'].map((x) => 'games/son-kart/' + x)) expect(oku(f).match(/\p{Extended_Pictographic}/gu), f).toBeNull();
    const d = path.join(kok, 'assets/images/oyun/son-kart');
    expect(fs.readdirSync(d).reduce((t, f) => t + fs.statSync(path.join(d, f)).size, 0)).toBeLessThan(700 * 1024);
});

/* ═════════ Çevrim içi: iki gerçek sayfa, sahte veritabanı ═════════ */
/* Bağlantı kopmasını taklit eder: __baglanti(false) → .info/connected false olur. */
function kancalar() {
    if (!window.__rtdb || !window.firebase) return;
    const db = window.firebase.database, dinle = [];
    let var_ = true;
    window.firebase.database = Object.assign(() => { const D = db(); return { ref: (p) => (p === '.info/connected' ? { on(_, cb) { dinle.push(cb); Promise.resolve().then(() => cb({ val: () => var_ })); }, off() { dinle.length = 0; } } : p === 'rooms/son-kart' && window.__bosListe ? { orderByChild: () => ({ equalTo: () => ({ once: async () => ({ forEach() {} }) }) }) } : D.ref(p)) }; }, { ServerValue: db.ServerValue });
    window.__baglanti = (v) => { var_ = v; dinle.forEach((cb) => cb({ val: () => v })); };
}
async function ikiSayfa(context, { saat, yolB = YOL, yolA = YOL } = {}) {
    await disariKapali(context);
    if (saat) await context.clock.install();                                       // saat bağlamındır: iki sayfada birlikte ilerler
    await context.addInitScript(fakeFirebaseScript()); await context.addInitScript(kancalar); await context.addInitScript(kopru);
    const S = [];
    for (const yol of [yolA, yolB]) {
        const p = await context.newPage(); p.hatalar = [];
        p.on('pageerror', (e) => { if (!/readonly property/.test(String(e.stack || e))) p.hatalar.push(e.message); });
        p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|ERR_FAILED/.test(m.text())) p.hatalar.push(m.text()); });
        await p.goto(yol); S.push(p);
    }
    return S;
}
const kodu = async (p) => { await expect(p.locator('#lobiKod')).toHaveText(/^[A-Z2-9]{4}$/); return p.locator('#lobiKod').textContent(); };
async function odaKur(A, B) {
    await tikla(A, '#bArkadas'); await tikla(A, '#bKur');
    const kod = await kodu(A);
    await expect.poll(() => B.evaluate((k) => !!window.__rtdb.get('rooms/son-kart/' + k), kod)).toBe(true);
    await tikla(B, '#bArkadas'); await B.locator('#kod').fill(kod.toLowerCase()); await tikla(B, '#bKatil');
    await expect(B.locator('#lobiKod')).toHaveText(kod);
    await expect(A.locator('#lobiIleti')).toHaveText('Hazırsınız, başlat!');
    return kod;
}
const oda = (p, kod) => p.evaluate((k) => window.__rtdb.get('rooms/son-kart/' + k), kod);
async function basladi(...S) { for (const p of S) await expect.poll(() => O(p, '(X) => !!X.s')).toBe(true); }
async function birTur(p) { const n = await siradaki(p); if (n) await p.mouse.click(...n); return !!n; }
async function macBitir(S, tur = 900) { for (let i = 0; i < tur; i++) { for (const p of S) await birTur(p); if (await O(S[0], '(X) => !!(X.s && X.s.winner)')) return; await S[0].waitForTimeout(40); } throw new Error('maç bitmedi'); }

test.describe('Çevrim içi', () => {
    test('olmayan kod ileti verir, veritabanına hiçbir şey yazılmaz; art arda basınca tek oda açılır', async ({ context }) => {
        const [A] = await ikiSayfa(context);
        await tikla(A, '#bArkadas');
        await A.locator('#kod').fill('ZZZZ'); await tikla(A, '#bKatil');
        await expect(A.locator('#agIleti')).toHaveText('Bu kodda oda yok.');
        expect(await A.evaluate(() => window.__rtdb.get('rooms'))).toBeNull();
        await A.evaluate(() => { for (let i = 0; i < 5; i++) { document.getElementById('bKur').click(); document.getElementById('bHizli').click(); } });
        await kodu(A);
        expect(Object.keys(await A.evaluate(() => window.__rtdb.get('rooms/son-kart')))).toHaveLength(1);
    });
    test('oda kur, kodla katıl, baştan sona gerçek tıkla oyna, aynı kazanan, "Bir daha oyna" ile ikinci el', async ({ context }) => {
        test.setTimeout(180000);
        const [A, B] = await ikiSayfa(context), kod = await odaKur(A, B);
        expect(await A.evaluate(() => Object.keys(window.__rtdb.get('rooms/son-kart')).length)).toBe(1);
        await expect(A.locator('.koltuk span').first()).toHaveText('Rakun'); await expect(B.locator('.koltuk').nth(1)).toContainText('Tavşan');
        await tikla(A, '#bBaslat'); await basladi(A, B);
        expect(await O(A, '(X) => X.s.hands[X.ben].map((c) => c.id)')).not.toEqual(await O(B, '(X) => X.s.hands[X.ben].map((c) => c.id)'));
        await macBitir([A, B]);
        await expect.poll(() => O(B, '(X) => X.s.winner')).toBe(await O(A, '(X) => X.s.winner'));
        expect(new Set(Object.keys(await oda(A, kod)))).toEqual(new Set(['state', 'hostId', 'pids', 'names', 'presence', 'createdAt', 'hands', 'deck', 'discard', 'curColor', 'dir', 'turn', 'active', 'saidUno', 'winner', 'last'].filter((x) => x !== 'lastDrawn')));
        await expect(A.locator('#sonuc')).toBeVisible(); await expect(B.locator('#sonuc')).toBeVisible();
        await expect(B.locator('#sonucDevam')).toBeHidden();
        const n = await orta(A, '#sonucDevam');
        await A.mouse.click(...n); await A.mouse.click(...n);                       // iki kez dokunur: altına gelen "Başlat" basılmış sayılmaz
        await expect(B.locator('#lobiIleti')).toHaveText('Kurucu başlatınca başlar'); await nefes(A);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        expect(await O(B, '(X) => [X.s.winner, X.s.hands[X.ben].length >= 7]')).toEqual([null, true]);
        expect((await oda(A, kod)).pids).toHaveLength(2);
        expect([...A.hatalar, ...B.hatalar]).toEqual([]);
    });
    test('biri çıkınca öteki hemen sonuca varır; sekmesi kapanan 25 saniyede düşer', async ({ context }) => {
        test.setTimeout(180000);
        const [A, B] = await ikiSayfa(context, { saat: true });
        let kod = await odaKur(A, B);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        await tikla(B, '#bMola'); await expect(B.locator('#cik')).toBeVisible(); await tikla(B, '#cikCik');
        await expect(B.locator('#bOyna')).toBeVisible();
        await expect.poll(() => O(A, '(X) => X.s.winner === X.ben')).toBe(true);
        await A.clock.fastForward(2000);
        await expect(A.locator('#sonucBas')).toHaveText('Kazandın!');
        await tikla(A, '#sonucMenu');
        kod = await odaKur(A, B);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        const pid = await O(B, '(X) => X.ben');
        await B.close();
        await A.evaluate(([k, p]) => window.__rtdb.set(`rooms/son-kart/${k}/presence/${p}`, false), [kod, pid]);
        await A.clock.fastForward(15000);
        expect(await O(A, '(X) => X.s.winner')).toBeNull();
        await A.clock.fastForward(10000);
        await expect.poll(() => O(A, '(X) => X.s.winner === X.ben')).toBe(true);
    });
    test('sayfayı yenileyen "Oyuna dön" ile aynı eli görür', async ({ context }) => {
        const [A, B] = await ikiSayfa(context), kod = await odaKur(A, B);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        const once = await O(B, '(X) => [X.ben, X.s.hands[X.ben].map((c) => c.id)]'), r = await oda(A, kod);
        await B.reload(); await B.waitForFunction(() => window.SonKartOyun);
        await B.evaluate(([k, v]) => window.__rtdb.set('rooms/son-kart/' + k, v), [kod, r]);         // sahte ağaç yenilemede sıfırlanır: sunucudaki oda geri konur
        await B.locator('#bDon').click(); await basladi(B);
        expect(await O(B, '(X) => [X.ben, X.s.hands[X.ben].map((c) => c.id)]')).toEqual(once);
        expect((await oda(A, kod)).pids).toHaveLength(2);
    });
    test('hareketsiz oyuncu: 25 sn uyarı, 45 sn kendi istemcisi çekip geçer; donmuş istemcinin yerine öteki geçer, üç kez olunca koltuk kapanır', async ({ context }) => {
        test.setTimeout(180000);
        const [A, B] = await ikiSayfa(context, { saat: true }); await odaKur(A, B);                        // sahte saat iki sayfada birlikte ilerler
        await tikla(A, '#bBaslat'); await basladi(A, B);
        const ilk = await O(A, '(X) => [X.s.turn === X.ben, X.s.hands[X.ben].length]');
        expect(ilk[0]).toBe(true);
        await A.clock.fastForward(26000);
        await expect(A.locator('#haber')).toHaveText('Sıra sende!');
        await A.clock.fastForward(20000);
        await expect.poll(() => O(B, '(X) => X.s.turn === X.ben')).toBe(true);
        expect(await O(A, '(X) => X.s.hands[X.ben].length')).toBe(ilk[1] + 1);
        await B.evaluate(() => { const t = performance.now(); performance.now = () => t; });               // B dondu (ya da eski sürüm: kendi yerine geçmez)
        for (let i = 0; i < 3; i++) {
            const n = await O(A, '(X) => X.s.hands[X.s.pids.find((p) => p !== X.ben)].length');
            await A.clock.fastForward(50000);
            expect(await O(A, '(X) => X.s.turn === X.ben'), '60 saniyeden önce karışmaz').toBe(false);
            await A.clock.fastForward(12000);
            if (i === 2) break;
            await expect.poll(() => O(A, '(X) => X.s.turn === X.ben')).toBe(true);
            expect(await O(A, '(X) => X.s.hands[X.s.pids.find((p) => p !== X.ben)].length')).toBe(n + 1);
            await A.mouse.click(8, 200);                                                                    // A burada: kendi boş sırası sayılmaz
            await A.clock.fastForward(46000);
            await expect.poll(() => O(A, '(X) => X.s.turn === X.ben')).toBe(false);
        }
        await expect.poll(() => O(A, '(X) => X.s.winner === X.ben')).toBe(true);
    });
    test('bağlantı kopunca şerit çıkar, gelince kalkar; kopukken hiçbir karar verilmez', async ({ context }) => {
        const [A, B] = await ikiSayfa(context, { saat: true }); await odaKur(A, B);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        await B.evaluate(() => window.__baglanti(false));
        await B.clock.fastForward(3000);
        await expect(B.locator('#kopuk')).toBeVisible();
        await B.clock.fastForward(43000);                                                                   // A'nın sırası 45 sn'de geçer
        await expect.poll(() => O(B, '(X) => X.s.turn === X.ben')).toBe(true);
        await B.clock.fastForward(50000);
        expect(await O(B, '(X) => X.s.turn === X.ben'), 'kopuk istemci kendi yerine de geçmez').toBe(true);
        await B.evaluate(() => window.__baglanti(true)); await B.clock.fastForward(500);
        await expect(B.locator('#kopuk')).toBeHidden();
    });
    test('aynı anda "Hızlı eşleş"e basan iki çocuk: ikisi de oda kursa bile birkaç saniyede eski odada buluşur, başlatıp oynar', async ({ context }) => {
        const [A, B] = await ikiSayfa(context);
        await tikla(A, '#bArkadas'); await tikla(A, '#bHizli'); const eski = await kodu(A);
        await B.evaluate(() => { window.__bosListe = true; });                                            // B'nin sorgusu A'nın odasından önce yanıtlandı
        await tikla(B, '#bArkadas'); await tikla(B, '#bHizli'); const yeni = await kodu(B);
        expect(yeni).not.toBe(eski);
        await B.evaluate(() => { window.__bosListe = false; });
        await expect(B.locator('#lobiKod')).toHaveText(eski, { timeout: 8000 });
        await expect(A.locator('#lobiIleti')).toHaveText('Hazırsınız, başlat!');
        await expect.poll(() => A.evaluate(() => Object.keys(window.__rtdb.get('rooms/son-kart')))).toEqual([eski]);
        await tikla(A, '#bBaslat'); await basladi(A, B);
        expect([...A.hatalar, ...B.hatalar]).toEqual([]);
    });
    test('kodla kurulan oda yerinden oynamaz: kodu bekleyen arkadaş boş oda bulmaz', async ({ context }) => {
        const [A, B] = await ikiSayfa(context);
        await tikla(A, '#bArkadas'); await tikla(A, '#bHizli'); await kodu(A);
        await tikla(B, '#bArkadas'); await tikla(B, '#bKur'); const kod = await kodu(B);
        expect(await B.evaluate(() => SonKartNet.eskiyeGec())).toBe(false);
        await expect(B.locator('#lobiKod')).toHaveText(kod);
    });
    test('beklerken kısa kopma: sunucunun sildiği oda aynı kodla geri gelir, oyun ekranı açılmaz; misafir hayalet oda bırakmaz', async ({ context }) => {
        const [A, B] = await ikiSayfa(context);
        await tikla(A, '#bArkadas'); await tikla(A, '#bKur'); const kod = await kodu(A);
        await A.evaluate((k) => { window.__baglanti(false); window.__rtdb.set('rooms/son-kart/' + k, null); window.__baglanti(true); }, kod);
        await expect.poll(async () => { const r = await oda(A, kod); return r && [r.state, r.pids.length, r.createdAt > 0]; }).toEqual(['WAITING', 1, true]);
        await expect(A.locator('#lobiKod')).toHaveText(kod); expect(await A.evaluate(() => document.body.dataset.ekran)).toBe('lobi');
        await tikla(B, '#bArkadas'); await B.locator('#kod').fill(kod); await tikla(B, '#bKatil');
        await expect(A.locator('#lobiIleti')).toHaveText('Hazırsınız, başlat!');
        await B.evaluate(() => window.__baglanti(false));
        await tikla(A, '#bAyril');
        await B.evaluate(() => window.__baglanti(true));
        await expect.poll(() => B.evaluate(() => document.body.dataset.ekran)).toBe('menu');
        await expect.poll(() => oda(B, kod)).toBeNull();
    });
    test('kapanan koltuk dokununca geri alınır; adı aynı olanlar hayvanıyla ayrılır', async ({ context }) => {
        await context.addInitScript(() => localStorage.setItem('mp_name', 'Ali'));
        const [A, B, C] = [...await ikiSayfa(context, { saat: true })], kod = await odaKur(A, B);
        expect(C).toBeUndefined();
        await expect(A.locator('.koltuk span').first()).toHaveText('Ali (Rakun)');
        await tikla(A, '#bBaslat'); await basladi(A, B);
        const pid = await O(B, '(X) => X.ben');
        await A.evaluate(([k]) => { const r = window.__rtdb.get('rooms/son-kart/' + k); r.pids.push('x1'); r.hands.x1 = r.deck.splice(0, 5); r.active.x1 = true; r.saidUno.x1 = false; r.names.x1 = 'Zeynep Uzun Bir Ad'; window.__rtdb.set('rooms/son-kart/' + k, r); }, [kod]);
        await A.evaluate(([k, p]) => window.__rtdb.set(`rooms/son-kart/${k}/active/${p}`, false), [kod, pid]);
        await expect(B.locator('#bant')).toHaveText('Oyuna dönmek için dokun');
        await B.mouse.click(5, 200);
        await expect.poll(async () => (await oda(A, kod)).active[pid]).toBe(true);
    });
    test('vazgeçilen katılma geç yanıt verse de ekranı değiştirmez, koltuk bırakılır', async ({ context }) => {
        const [A, B] = await ikiSayfa(context);
        await tikla(A, '#bArkadas'); await tikla(A, '#bKur');
        const kod = await kodu(A);
        await expect.poll(() => oda(B, kod)).toBeTruthy();
        await tikla(B, '#bArkadas'); await B.evaluate(() => window.__rtdb.holdAcks(true));
        await B.locator('#kod').fill(kod); await tikla(B, '#bKatil');
        await B.locator('#bVazgec').click();
        await B.evaluate(() => window.__rtdb.holdAcks(false));
        await expect.poll(async () => (await oda(A, kod)).pids.length).toBe(1);
        await expect(B.locator('#ekran-ag')).toBeVisible();
    });
});

/* ═════════ Çevrim içi: gerçek Firebase SDK'sı, her çocuk ayrı cihazda ═════════
   Yukarıdaki sahte veritabanında SDK'nın yerel kopyası ve işlemin ara değeri yoktur. 31 Ara 2026: kodu giren çocuğun işlemi boş kopyayla
   çalışıp odayı bir an silinmiş gösteriyordu; çocuk "Oda kapandı" ile menüye dönüyor, koltuğu dolu kaldığı için oyun yalnız kurucuda başlıyordu. */
test.describe('Çevrim içi, gerçek SDK', () => {
    let sunucu, S;
    test.beforeEach(() => { sunucu = new SahteSunucu(); S = []; });
    test.afterEach(() => Promise.all(S.map((p) => p.context().close())));
    async function cocuk(browser, ad) {
        const c = await browser.newContext({ baseURL: test.info().project.use.baseURL, locale: 'tr-TR', viewport: { width: 1024, height: 700 } });
        await c.addInitScript((a) => { try { localStorage.setItem('mp_name', a); } catch { /* boş çerçeve */ } }, ad);
        await yalnizWebSocket(c);
        const p = await c.newPage(); p.hatalar = []; p.hat = await sunucu.kur(p);
        p.on('pageerror', (e) => p.hatalar.push(ad + ': ' + e.message));
        await p.goto(YOL); await p.waitForFunction(() => window.SonKartOyun); S.push(p);
        return p;
    }
    const ekran = (p) => p.evaluate(() => document.body.dataset.ekran);
    const kur = async (A) => { await tikla(A, '#bArkadas'); await tikla(A, '#bKur'); return kodu(A); };
    const gir = async (p, kod) => { if (await ekran(p) === 'menu') await tikla(p, '#bArkadas'); await p.locator('#kod').fill(kod); await tikla(p, '#bKatil'); };
    const kisiler = (p) => p.evaluate(() => [...document.querySelectorAll('.koltuk span')].map((d) => d.textContent));
    const odada = async (L, adlar) => { for (const p of L) { await expect.poll(async () => (await kisiler(p)).slice(0, adlar.length)).toEqual(adlar); expect(await ekran(p)).toBe('lobi'); } };
    const masaOzeti = (p) => O(p, '(X) => X.s && [X.s.turn, X.s.dir, X.s.curColor, X.s.winner, X.s.discard.map((c) => c.id), X.s.pids.map((q) => X.s.hands[q].map((c) => c.id)), X.s.pids.map((q) => X.s.active[q])]');
    const ayniMasa = (L) => expect.poll(async () => new Set((await Promise.all(L.map(masaOzeti))).map((x) => JSON.stringify(x))).size).toBe(1);
    async function oyna(L, n) {
        for (let i = 0, once = ''; n > 0 && i < 600; i++) {
            for (const p of L) await birTur(p);
            const y = JSON.stringify(await masaOzeti(L[0])); if (y !== once) { once = y; n--; }
            if (await O(L[0], '(X) => !!X.s.winner')) return;
            await L[0].waitForTimeout(40);
        }
        expect(n, 'oyun ilerliyor').toBe(0);
    }

    test('site içinde: kodu giren arkadaş odada kalır, oyun ikisinde de başlar', async ({ browser, baseURL }) => {
        const L = [await cihaz(browser, sunucu, 'son-kart', 'Ada', { baseURL }), await cihaz(browser, sunucu, 'son-kart', 'Bora', { baseURL })], [A, B] = L.map((s) => s.p.frameLocator('iframe.sk-iframe'));
        await A.locator('#bArkadas').click(); await A.locator('#bKur').click();
        await expect(A.locator('#lobiKod')).toHaveText(/^[A-Z2-9]{4}$/);
        await B.locator('#bArkadas').click(); await B.locator('#kod').fill(await A.locator('#lobiKod').textContent()); await B.locator('#bKatil').click();
        await expect(B.locator('#lobiIleti')).toHaveText('Kurucu başlatınca başlar');
        await expect(A.locator('#lobiIleti')).toHaveText('Hazırsınız, başlat!');
        await A.locator('#bBaslat').click();
        for (const f of [A, B]) await expect(f.locator('#el .kart').first()).toBeVisible();
        expect(L.flatMap((s) => s.hatalar)).toEqual([]);
        await kapatHepsi(L);
    });
    test('dört çocuk aynı odada başlar, hamleler dördüne de ulaşır; yanlış kod, dolu oda ve başlamış oyun söylenir', async ({ browser }) => {
        for (const ad of ['Ada', 'Bora', 'Can', 'Defne', 'Efe']) await cocuk(browser, ad);
        const [A, B, C, D, E] = S, L = [A, B, C, D];
        await gir(B, 'ZZZZ'); await expect(B.locator('#agIleti')).toHaveText('Bu kodda oda yok.');
        const kod = await kur(A);
        for (const p of [B, C, D]) { await gir(p, kod); await expect(p.locator('#lobiKod')).toHaveText(kod); }
        await odada(L, ['Ada', 'Bora', 'Can', 'Defne']);
        await gir(E, kod); await expect(E.locator('#agIleti')).toHaveText('Bu oda dolu.');
        await tikla(A, '#bBaslat'); await basladi(...L); await ayniMasa(L);
        await gir(E, kod); await expect(E.locator('#agIleti')).toHaveText('Bu odada oyun başlamış.');
        await oyna(L, 10); await ayniMasa(L);
        expect(S.flatMap((p) => p.hatalar)).toEqual([]);
    });
    test('yavaş ağda da girilir; beklerken ağı kopan ya da sayfayı yenileyen misafir odasına döner', async ({ browser }) => {
        for (const ad of ['Ada', 'Bora', 'Can']) await cocuk(browser, ad);
        const [A, B, C] = S;
        sunucu.gecikme = 250;
        const kod = await kur(A);
        for (const p of [B, C]) { await gir(p, kod); await expect(p.locator('#lobiKod')).toHaveText(kod); }
        await odada(S, ['Ada', 'Bora', 'Can']);
        sunucu.gecikme = 0;
        B.hat.kes(); await odada([A, C], ['Ada', 'Can']);
        B.hat.ac(); await odada(S, ['Ada', 'Bora', 'Can']);
        await C.reload(); await C.waitForFunction(() => window.SonKartOyun); await odada([A, B], ['Ada', 'Bora']);
        await tikla(C, '#bDon'); await odada(S, ['Ada', 'Bora', 'Can']);
        await tikla(A, '#bBaslat'); await basladi(...S); await ayniMasa(S);
        await oyna(S, 4); await ayniMasa(S);
        expect(S.flatMap((p) => p.hatalar)).toEqual([]);
    });
});

/* Eski sürümü açık çocukla aynı oda: 66caf25'teki dosyalar depodan okunup ayrı bir adresten verilir. */
const ESKI = '/eski-son-kart/index.html';
function eskiDosya(f) { try { return execFileSync('git', ['show', '66caf25:games/son-kart/' + f], { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }); } catch { return null; } }
/** Eski sayfada bir hamle: kendi düğmeleriyle ("SON KART!" önce, sonra kart) */
const eskiHamle = (p) => p.evaluate(() => {
    const gor = (x) => { const d = document.querySelector(x); return d && d.offsetParent !== null ? d : null; };
    if (gor('#sk-colormodal.show')) { document.querySelector('#sk-colormodal button[data-c="b"]').click(); return true; }
    if (!gor('.sk-hand.myturn')) return false;
    const son = gor('.sk-uno-btn'), kart = gor('.sk-hand .sk-card.playable'), gec = [...document.querySelectorAll('.sk-actions .sk-btn')].find((d) => d.textContent === 'Pas Geç' && d.offsetParent !== null);
    if (kart) { if (son) son.click(); kart.click(); return true; }
    (gec || document.querySelector('.sk-draw-card')).click();
    return true;
});
for (const eskiKurucu of [true, false]) test(`Eski sürümle aynı odada maç biter (${eskiKurucu ? 'eski kurucu' : 'yeni kurucu'}); oda alanları aynı kalır`, async ({ context }) => {
    test.setTimeout(180000);
    test.skip(!eskiDosya('index.html'), 'depo geçmişi yok');
    await context.route('**/eski-son-kart/**', (r) => { const f = new URL(r.request().url()).pathname.replace('/eski-son-kart/', ''), d = eskiDosya(f); return d ? r.fulfill({ body: d, contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }) : r.fulfill({ status: 404, body: '' }); });
    const S = await ikiSayfa(context, eskiKurucu ? { yolA: ESKI } : { yolB: ESKI }), [E, Y] = eskiKurucu ? S : [S[1], S[0]];
    const acilis = (d) => d.locator('.sk-code-box .code');
    let kod;
    if (eskiKurucu) {
        await E.locator('button', { hasText: 'Oda Kur' }).click();
        kod = await acilis(E).textContent();
        await expect.poll(() => Y.evaluate((k) => !!window.__rtdb.get('rooms/son-kart/' + k), kod)).toBe(true);
        await Y.locator('#bArkadas').click(); await Y.locator('#kod').fill(kod); await Y.locator('#bKatil').click();
        await expect(Y.locator('#lobiIleti')).toHaveText('Kurucu başlatınca başlar');
        await E.locator('button', { hasText: 'Başlat' }).click();
    } else {
        await Y.locator('#bArkadas').click(); await Y.locator('#bKur').click(); kod = await kodu(Y);
        await expect.poll(() => E.evaluate((k) => !!window.__rtdb.get('rooms/son-kart/' + k), kod)).toBe(true);
        await E.locator('.sk-field input').fill(kod); await E.locator('.sk-field button').click();
        await expect(Y.locator('#lobiIleti')).toHaveText('Hazırsınız, başlat!');
        await Y.locator('#bBaslat').click();
    }
    await basladi(Y);
    const alanlar = new Set();
    for (let i = 0; i < 900 && !(await O(Y, '(X) => !!X.s.winner')); i++) {
        for (const a of Object.keys(await oda(Y, kod))) alanlar.add(a);
        await eskiHamle(E); await birTur(Y); await Y.waitForTimeout(40);
    }
    const w = await O(Y, '(X) => X.s.winner');
    expect(w).toBeTruthy();
    await expect(E.locator('#sk-resultmodal.show')).toBeVisible(); await expect(Y.locator('#sonuc')).toBeVisible();
    expect((await oda(E, kod)).winner).toBe(w);
    const eskiAlan = ['state', 'hostId', 'pids', 'names', 'presence', 'createdAt', 'hands', 'deck', 'discard', 'curColor', 'dir', 'turn', 'active', 'saidUno', 'winner', 'last', 'lastDrawn'];
    expect([...alanlar].filter((a) => !eskiAlan.includes(a))).toEqual([]);
    expect(Y.hatalar).toEqual([]);
});
