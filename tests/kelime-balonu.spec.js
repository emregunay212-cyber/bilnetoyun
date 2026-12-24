// Kelime Balonu: dokunma, fare, klavye, nişan, duran parmak, akış, kayıt, resimsiz oynanış, her ekranda sığma. Kurallar ve denge: kelime-balonu-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global G, S, KBMotor, KBKelimeler, KBCizim, basla, at, cv, menuye, nisan, sonrakiKelime */
// telefonda iframe'e kalan yer (hub çubuğu düşülmüş) · [en, boy, köpüğün en az çapı]
const EKRANLAR = [[1334, 676, 74], [1334, 533, 60], [1248, 508, 58], [1888, 853, 100], [2528, 1208, 125], [390, 724, 52], [360, 584, 48], [320, 512, 44], [320, 398, 34], [360, 424, 37], [320, 655, 40], [360, 684, 44], [400, 398, 30], [378, 374, 30], [844, 344, 46], [640, 314, 38], [568, 274, 36], [768, 968, 70]];      // 320×398 ve 360×424: adres çubuğu açık küçük telefon
const YOL = '/games/kelime-balonu/index.html';

test.use({ reducedMotion: 'no-preference' });                          // çocuğun gördüğü hareketle; azaltılmışı kendi testinde

async function ac(page, once) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (once) await page.addInitScript(once);
    await page.goto(YOL);
    await page.evaluate(() => KBCizim.GORSEL.hazir);
    await expect(page.locator('.bez')).toHaveCount(24);
    return hatalar;
}
/** Bölümü açar; kelime verilirse o kelimeyle başlayana kadar yeniden kurar */
const sec = (page, no, en) => page.evaluate(([n, e]) => { for (let i = 0; i < 200; i++) { basla(n); if (!e || G.O.kel.en === e) return; } throw new Error(e + ' gelmedi'); }, [no, en || '']);
/** Sıradaki doğru harfin (ya da yanlış bir köpüğün) ekranda göründüğü yer; yükselen köpük yerine varana kadar bekler */
const cikti = (page) => page.waitForFunction(() => G.O.T.b.every((b) => { const k = KBCizim.KP.get(b.id); return !k || k.t > 0.6; }), null, { timeout: 10000 });
const dogru = async (page) => { await cikti(page); return page.evaluate(() => { const b = KBMotor.dogruKopuk(G.O), [x, y] = KBCizim.konum(b); return { x, y, h: b.h, id: b.id, n: KBMotor.patlat({ ...G.O.T }, b, G.O.kalan).patlayan.length }; }); };      // n: bu vuruşun dolduracağı harf (yan yana ikizde 2)
const yanlis = async (page) => { await cikti(page); return page.evaluate(() => { const E = KBMotor.erisim(G.O.T), b = G.O.T.b.find((q) => q.h !== G.O.kalan[0].h && E.has(q)), [x, y] = KBCizim.konum(b); return { x, y, h: b.h, id: b.id }; }); };
const sayac = (page) => page.evaluate(() => [G.O.dogru, G.O.yanlis, G.O.damla]);
const kayit = (page) => page.evaluate(() => [JSON.parse(localStorage.getItem('kelimebalonu_stats') || '{}'), JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]')]);
/** Bölümü son kelimenin son harfine getirir (sonu ikiz harfli kelime tek atışta biter: öyleyse yeniden kurar) */
const sonHarfe = (page) => page.evaluate(() => { while (/(.)\1$/.test(G.O.kel.en)) basla(G.no); const O = G.O; O.L.length = O.k + 1; while (O.kalan.length > 1) at(KBMotor.dogruKopuk(O)); });
/** Bölümü verilen vuruşla baştan sona oynar (her harf gerçek girişle) */
async function oyna(page, vur) {
    const no = await page.evaluate(() => G.no);
    for (let i = 0; i < 60; i++) {
        await page.waitForFunction((n) => G.no !== n || G.O.durum === 'oyun' || G.O.durum === 'gecti', no, { timeout: 10000 });
        if (await page.evaluate((n) => G.no !== n || G.O.durum === 'gecti', no)) return;
        await vur(await dogru(page), i);
    }
    throw new Error('bölüm bitmedi');
}

test('fare: tek tık köpüğü patlatır; yanlışta "k değil, c" yazar, doğru köpük ancak o zaman parlar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    expect(await page.evaluate(() => [G.no, G.durum, G.O.damla])).toEqual(['1-1', 'oyun', 5]);
    await expect(page.locator('.yuva')).toHaveCount(3);
    await expect(page.locator('#sonPerde, #durPerde').first(), 'açıklama penceresi yok').not.toHaveClass(/show/);
    const d = await dogru(page);
    await page.mouse.click(d.x, d.y);
    expect(await sayac(page)).toEqual([1, 0, 5]);
    await expect(page.locator('.yuva').first()).toHaveClass(/dolu/);
    await expect(page.locator('.yuva span').first()).toHaveText(d.h);
    expect(await page.evaluate(() => [G.ipucu, G.O.ipucu]), 'yanlış yokken ipucu yok').toEqual([null, false]);
    const y = await yanlis(page), s = await page.evaluate(() => G.O.kalan[0].h);
    await page.mouse.click(y.x, y.y);
    expect(await sayac(page)).toEqual([1, 1, 4]);
    await expect.poll(() => page.evaluate(() => KBCizim.ETIKET.map((e) => e.s))).toEqual([`${y.h} değil, ${s}`]);
    expect(await page.evaluate(() => G.ipucu.h)).toBe(s);
    await expect(page.locator('.yuva').nth(1)).toHaveClass(/soluk/);
    await expect(page.locator('#damlaCip img.bos')).toHaveCount(1);
    expect(hatalar).toEqual([]);
});

test('ikincide 1-1 sessizce başlar: on saniye beklenmeden ne el ne halka çıkar', async ({ page }) => {
    const hatalar = await ac(page, () => localStorage.setItem('kelimebalonu_stats', JSON.stringify({ plays: 1, bolum: { '1-1': 2 } })));
    await sec(page, '1-1');
    expect(await page.evaluate(() => [G.el, G.ipucu])).toEqual([null, null]);
    await page.evaluate(() => { G.O.bekleme = KBMotor.BEKLE - 0.2; });
    await expect.poll(() => page.evaluate(() => !!G.ipucu), 'bekleyene doğru harf gösterilir').toBe(true);
    expect(await sayac(page), 'beklemek ceza değil').toEqual([0, 0, 5]);
    expect(hatalar).toEqual([]);
});

test('fareyle 1-1 baştan sona: bir harf nişan alınarak; bölüm sonunda pencere yok, 1-2 kendiliğinden gelir', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await expect.poll(() => page.evaluate(() => !!G.el), 'ilk oyunda el gösterir').toBe(true);
    await oyna(page, async (d, i) => {
        if (i !== 1) return page.mouse.click(d.x, d.y);
        const R = await page.evaluate(() => { const V = KBCizim.V, y = KBMotor.yol(G.O.T, KBMotor.dogruKopuk(G.O)), [x2, y2] = KBCizim.ekr(...y.noktalar[1]); return { x: V.ring.x, y: V.ring.y, D: V.D, x2, y2 }; });
        const u = Math.hypot(R.x2 - R.x, R.y2 - R.y), k = R.D * 1.1 / u;
        await page.mouse.move(R.x, R.y - 4); await page.mouse.down();
        await page.mouse.move(R.x + (R.x2 - R.x) * k, R.y + (R.y2 - R.y) * k, { steps: 6 });
        expect(await page.evaluate(() => G.hedef && G.hedef.id), 'yol çarpacağı köpükte biter').toBe(d.id);
        const once = await sayac(page);
        await page.mouse.up();
        expect((await sayac(page))[0], 'ikiz harfse ikisi birden').toBeGreaterThan(once[0]);
        expect(await page.evaluate(() => G.el), 'el ilk doğrudan sonra gider').toBe(null);
    });
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam! Sıradaki: 1-\u20602', { timeout: 6000 });
    await expect(page.locator('#sonPerde')).not.toHaveClass(/show/);
    await expect(page.locator('#kutla img:not(.bos)')).toHaveCount(3);
    await expect.poll(() => page.evaluate(() => `${G.no} ${G.durum}`), { timeout: 25000 }).toBe('1-2 oyun');
    const [k, q] = await kayit(page);
    expect([k.plays, k.words, k.bolum['1-1'], k.son]).toEqual([1, 4, 3, '1-1']);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'kelime-balonu', tier: 1, score: k.best[1], stats: { words: k.words, wrong: 0 } });
    expect(q[0].score).toBeGreaterThanOrEqual(150); expect(q[0].score, 'bölüm başına 2-3 jeton').toBeLessThanOrEqual(320);
    expect(hatalar).toEqual([]);
});

test('klavyeyle 1-1 baştan sona: harf tuşları, bir harf ok ve boşlukla; P harftir, mola açmaz', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.durum, G.no]), 'menüde Enter sıradaki bölümü başlatır').toEqual(['oyun', '1-1']);
    await oyna(page, async (d, i) => {
        if (i !== 1) return page.keyboard.press(d.h);
        for (let n = 0; n < 40; n++) { await page.keyboard.press(n % 2 && n > 20 ? 'ArrowLeft' : 'ArrowRight'); if (await page.evaluate((id) => G.hedef && G.hedef.id === id, d.id)) break; }
        const once = await sayac(page);
        await page.keyboard.press('Space');
        expect((await sayac(page))[0], 'ikiz harfse ikisi birden').toBeGreaterThan(once[0]);
    });
    expect(await page.evaluate(() => G.O.yanlis)).toBe(0);
    await expect.poll(() => page.evaluate(() => `${G.no} ${G.durum}`), { timeout: 25000 }).toBe('1-2 oyun');
    const yok = await page.evaluate(() => [...'abcdefghijklmnopqrstuvwxyz'].find((h) => !G.O.T.b.some((b) => b.h === h)));
    const o = await sayac(page);
    await page.keyboard.press(yok);
    await expect.poll(() => page.evaluate(() => KBCizim.ETIKET.map((e) => e.s).join())).toContain(`${yok} burada yok`);
    await page.evaluate(() => { const E = KBMotor.erisim(G.O.T), b = [...E.keys()].find((x) => x.h !== G.O.kalan[0].h); G.O.T.b.filter((x) => x.h === 'p').forEach((x) => { x.h = 'q'; }); b.h = 'p'; });
    await page.keyboard.press('P');
    expect(await page.evaluate(() => G.durdu), 'P mola değil').toBe(false);
    expect(await sayac(page), 'P harfi vurdu; olmayan harf ceza vermedi').toEqual([o[0], o[1] + 1, o[2] - 1]);
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 724 } });
    test('parmakla 1-1 baştan sona; ikinci bölümde beklemeden peş peşe dokunmak da çalışır', async ({ page }) => {
        test.setTimeout(90000);
        const hatalar = await ac(page);
        await page.locator('#bOyna').tap();
        await oyna(page, (d) => page.touchscreen.tap(d.x, d.y));
        await expect.poll(() => page.evaluate(() => `${G.no} ${G.durum}`), { timeout: 25000 }).toBe('1-2 oyun');
        const n = await page.evaluate(() => G.O.kalan.length);        // atışlar daha yoldayken
        for (let i = 0; i < n && await page.evaluate(() => G.O.durum === 'oyun'); i++) { const d = await dogru(page); await page.touchscreen.tap(d.x, d.y); }
        expect(await page.evaluate(() => [G.O.kelime, G.O.yanlis])).toEqual([1, 0]);
        await expect.poll(() => page.evaluate(() => G.O.k), { timeout: 8000 }).toBe(1);
        expect(hatalar).toEqual([]);
    });
});

/** Dokunma olayı (iki motorda da çalışsın diye elle): ikinci parmak isPrimary değildir ve "click" üretmez */
const parmak = (page, tur, id, x, y, birinci) => page.evaluate(([t, i, a, b, ilk]) => {
    (document.elementFromPoint(a, b) || document.body).dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', isPrimary: !!ilk, clientX: a, clientY: b, bubbles: true, cancelable: true }));
}, [tur, id, x, y, birinci]);
const orta = (page, s) => page.locator(s).first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });

test('duran parmak: boş yerde dururken öbür parmak oynar; kıpırdamadan kalkınca atış olmaz', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 724 });
    const hatalar = await ac(page);
    await sec(page, '1-1', 'cat');
    const [bx, by] = await page.evaluate(() => { const V = KBCizim.V; return [V.bx + 30, V.by + V.D * 3.4]; });
    await parmak(page, 'pointerdown', 51, bx, by, true);
    const d = await dogru(page);
    await parmak(page, 'pointerdown', 52, d.x, d.y); await parmak(page, 'pointerup', 52, d.x, d.y);
    expect(await sayac(page), 'öbür parmak vurur').toEqual([1, 0, 5]);
    await parmak(page, 'pointermove', 51, bx + 5, by + 3); await parmak(page, 'pointerup', 51, bx + 5, by + 3);
    expect(await sayac(page), 'duran parmağın kalkması atış değildir').toEqual([1, 0, 5]);
    // uzun duran parmak sonradan kaysa da nişan almaz; yeni parmak nişanı devralır
    await parmak(page, 'pointerdown', 53, bx, by, true);
    await page.evaluate(() => { G.O.damla = 5; }); const t = await page.evaluate(() => KBCizim.saat); await page.waitForFunction((x) => KBCizim.saat - x > 0.8, t);
    await parmak(page, 'pointermove', 53, bx + 60, by - 40);
    expect(await page.evaluate(() => [G.yol, nisan]), 'tableti tutan parmak').toEqual([null, null]);
    await parmak(page, 'pointerdown', 54, bx + 80, by); await parmak(page, 'pointermove', 54, bx + 120, by - 50);
    expect(await page.evaluate(() => !!G.yol)).toBe(true);
    const once = await page.evaluate(() => G.O.dogru + G.O.yanlis);
    await parmak(page, 'pointerup', 53, bx + 60, by - 40);
    expect(await page.evaluate(() => [!!G.yol, G.O.dogru + G.O.yanlis]), 'duran parmak kalkınca nişan bozulmaz').toEqual([true, once]);
    const hedef = await page.evaluate(() => !!G.hedef);
    await parmak(page, 'pointerup', 54, bx + 120, by - 50);
    expect(await page.evaluate(() => G.O.dogru + G.O.yanlis)).toBe(once + (hedef ? 1 : 0));
    expect(hatalar).toEqual([]);
});

test('duran parmak varken öbür parmak Oyna, Duraklat, Devam et ve bölüm düğmelerine basar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 724 });
    const hatalar = await ac(page);
    const bas = async (s, kac) => { const o = await orta(page, s); await parmak(page, 'pointerdown', 72, ...o); await parmak(page, 'pointerup', 72, ...(kac || o)); };
    await parmak(page, 'pointerdown', 71, 4, 700, true);
    await bas('#bOyna', [4, 300]);
    expect(await page.evaluate(() => G.durum), 'düğmeden kayıp kalkan parmak saymaz').toBe('menu');
    await bas('#bOyna');
    expect(await page.evaluate(() => G.durum)).toBe('oyun');
    await bas('#bDur');
    expect(await page.evaluate(() => G.durdu)).toBe(true);
    await bas('#bDevam');
    expect(await page.evaluate(() => G.durdu)).toBe(false);
    await bas('#bDur'); await bas('#bMenu');
    expect(await page.evaluate(() => G.durum)).toBe('menu');
    await bas('.bez[data-no="1-2"]');
    expect(await page.evaluate(() => G.durum), 'kilitli bölüm açılmaz').toBe('menu');
    await bas('.bez[data-no="2-1"]');
    expect(await page.evaluate(() => [G.durum, G.no])).toEqual(['oyun', '2-1']);
    expect(hatalar).toEqual([]);
});

test.describe('gerçek dokunuş', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 664 } });
    test('iki parmak: biri ekranda dururken öbürü Oyna\'ya, köpüğe ve Duraklat\'a birer kez basar', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'iki parmaklı gerçek dokunma yalnız CDP ile gönderilir');
        const hatalar = await ac(page), cdp = await page.context().newCDPSession(page), duran = { x: 5, y: 520, id: 1 };
        const yolla = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        const bas = async (x, y) => { await yolla('touchStart', [duran, { x, y, id: 2 }]); await yolla('touchEnd', [{ x, y, id: 2 }]); };
        await yolla('touchStart', [duran]);
        await bas(...await orta(page, '#bOyna'));
        await expect.poll(() => page.evaluate(() => G.durum)).toBe('oyun');
        const d = await dogru(page); await bas(d.x, d.y);
        await expect.poll(() => sayac(page)).toEqual([1, 0, 5]);
        await bas(...await orta(page, '#bDur'));
        await expect.poll(() => page.evaluate(() => G.durdu)).toBe(true);
        await yolla('touchEnd', []);
        await page.locator('#bDevam').tap();
        await expect.poll(() => page.evaluate(() => G.durdu)).toBe(false);
        expect(await sayac(page)).toEqual([1, 0, 5]);
        expect(hatalar).toEqual([]);
    });
});

test('nişan: halkanın altına çekip bırakmak atmaz; önü kapalı köpük titrer, damla gitmez', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, '4-6');
    const V = await page.evaluate(() => { const v = KBCizim.V; return { x: v.ring.x, y: v.ring.y, D: v.D }; });
    await page.mouse.move(V.x + V.D, V.y - V.D); await page.mouse.down(); await page.mouse.move(V.x + V.D * 2, V.y - V.D * 1.5, { steps: 4 });
    expect(await page.evaluate(() => !!G.yol)).toBe(true);
    await page.mouse.move(V.x + V.D, V.y + 30, { steps: 4 }); await page.mouse.up();
    expect(await sayac(page), 'vazgeçti').toEqual([0, 0, 6]);
    const k = await page.evaluate(() => { const b = G.O.T.b.find((x) => !KBMotor.yol(G.O.T, x)); return b && KBCizim.yeri(b); });
    expect(k, 'kalabalık tahtada önü kapalı köpük vardır').toBeTruthy();
    await page.mouse.click(k[0], k[1]);
    expect(await sayac(page)).toEqual([0, 0, 6]);
    await expect.poll(() => page.evaluate(() => KBCizim.ETIKET.map((e) => e.s))).toEqual(['Önü kapalı']);
    // fare gezerken yol görünür, tuval dışına çıkınca silinir
    const d = await dogru(page);
    await page.mouse.move(d.x, d.y);
    expect(await page.evaluate(() => G.hedef && G.hedef.id)).toBe(d.id);
    expect(hatalar).toEqual([]);
});

test('yan yana ikiz harf tek atışta patlar, iki mendile birden konar', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, '2-2', 'tree');
    for (let i = 0; i < 40 && !await page.evaluate(() => { const O = G.O; return O.kalan.filter((k) => k.h === 'e').length === 2; }); i++) await sec(page, '2-2', 'tree');
    while (await page.evaluate(() => G.O.kalan[0].h !== 'e')) { const d = await dogru(page); await page.mouse.click(d.x, d.y); }
    const d = await dogru(page), cift = await page.evaluate(() => { const b = KBMotor.dogruKopuk(G.O); return KBMotor.komsu(G.O.T.b, b).some((x) => x.h === 'e'); });
    const once = await page.evaluate(() => G.O.kalan.length);
    await page.mouse.click(d.x, d.y);
    expect(await page.evaluate(() => G.O.kalan.length)).toBe(once - (cift ? 2 : 1));
    if (cift) await expect.poll(() => page.evaluate(() => KBCizim.ETIKET.map((e) => e.s).join())).toContain('İkiz e!');
    expect(hatalar).toEqual([]);
});

test('damla bitince kelimenin yazılışı gösterilir, puan yazılmaz; Bir daha dene aynı bölümü açar', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, '1-1');
    const en = await page.evaluate(() => G.O.kel);
    for (let i = 0; i < 5; i++) { const y = await yanlis(page); await page.mouse.click(y.x, y.y); }
    expect(await page.evaluate(() => G.O.durum)).toBe('bitti');
    await expect(page.locator('#sonPerde')).toHaveClass(/show/, { timeout: 6000 });
    await expect(page.locator('#sonBas')).toHaveText('Köpük bitti, yeniden çırpalım!');
    await expect(page.locator('#sonKelime')).toHaveText(`${en.en} = ${en.tr}`);
    const [k, q] = await kayit(page);
    expect([k.plays, k.words, q.length]).toEqual([1, 0, 0]);
    await expect(page.locator('#bTekrar')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.no, G.durum, G.O.damla])).toEqual(['1-1', 'oyun', 5]);
    expect(hatalar).toEqual([]);
});

test('son harf atıldığı anda kazanılır: hemen çıkan bölümünü kaybetmez, kutlamada ikinci kez yazılmaz', async ({ page }) => {
    const hatalar = await ac(page, () => { if (!localStorage.getItem('kelimebalonu_stats')) localStorage.setItem('kelimebalonu_stats', JSON.stringify({ plays: 7, words: 40, bubbles: 300, best: { 1: 900, 4: 2400 } })); });
    expect(await page.evaluate(() => [S.plays, S.words, S.best[1], S.best[4]]), 'eski kayıt okunur').toEqual([7, 40, 900, 2400]);
    await sec(page, '1-1', 'cat'); await sonHarfe(page);
    expect((await kayit(page))[1]).toHaveLength(0);
    const d = await dogru(page);
    await page.mouse.click(d.x, d.y);
    let [k, q] = await kayit(page);                                    // köpük daha yolda
    expect([k.plays, k.words, k.best[1], k.best[4], k.bolum['1-1'], q.length]).toEqual([8, 41, 900, 2400, 3, 1]);
    expect(Object.keys(k).sort()).toEqual(['best', 'bolum', 'bubbles', 'ogrenilen', 'plays', 'son', 'words']);
    expect(k.ogrenilen).toEqual(['cat']);
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam!', { timeout: 6000 });
    expect((await kayit(page))[1]).toHaveLength(1);
    await page.reload();
    await expect(page.locator('.bez[data-no="1-2"]')).toBeEnabled();
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: 1-2');
    await sec(page, '1-1', 'cat'); await sonHarfe(page);
    const s = await dogru(page); await page.mouse.click(s.x, s.y);
    await page.goto('/robots.txt'); await page.goto(YOL);              // aynı anda sayfadan çıkış
    [k, q] = await kayit(page);
    expect([k.plays, k.words, q.length]).toEqual([9, 42, 2]);
    expect(hatalar).toEqual([]);
});

test('kelime bitince yazılışı ve Türkçesi çarşafta durur; dokununca sıradaki kelime beklemeden gelir', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, '2-3', 'cake');
    await expect(page.locator('#enKutu')).toHaveClass(/ortulu/);
    await expect(page.locator('#en'), 'gizli kelime sayfada da yazmaz').toHaveText('');
    await expect(page.locator('#tr')).toHaveText('pasta');
    await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
    await expect(page.locator('#carsaf')).toHaveClass(/bitti/, { timeout: 6000 });
    await expect(page.locator('#en')).toHaveText('cake');
    await page.waitForFunction(() => G.gecis && KBCizim.saat - G.gecis.t > 0.45);
    await page.mouse.click(300, 300);
    expect(await page.evaluate(() => [G.O.k, G.O.durum, G.O.dogru + G.O.yanlis > 0])).toEqual([1, 'oyun', true]);
    // resimsiz bölüm: resim kelime bitince açılır
    await sec(page, '4-6'); await expect(page.locator('#resim')).toBeHidden();
    await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
    await expect(page.locator('#resim')).toBeVisible({ timeout: 6000 });
    await sec(page, '1-2'); expect(await page.evaluate(() => document.getElementById('en').textContent)).not.toBe('');
    expect(hatalar).toEqual([]);
});

const saat = (page) => page.evaluate(() => KBCizim.saat);
const gecsin = async (page, sn) => { const t = await saat(page); await page.waitForFunction((x) => KBCizim.saat > x, t + sn, { timeout: 40000 }); };      // oyun saatiyle bekler: yavaş bilgisayarda da aynı şeyi ölçer
test('yeni kelime okunmadan örtülmez: ilk harf vurulana kadar durur; örtülünce göze dokunan yeniden görür', async ({ page }) => {
    test.setTimeout(120000);
    const hatalar = await ac(page), en = page.locator('#en'), goz = page.locator('#bBak'), serit = page.locator('#serit');
    await page.locator('.bez[data-no="2-1"]').click();
    const kel = await page.evaluate(() => G.O.kel.en);
    await expect(serit).toHaveText('Kelimeyi aklında tut, köpük örtecek');
    await expect(serit, 'yazı kendiliğinden kapanır').not.toHaveClass(/show/, { timeout: 20000 });
    await gecsin(page, 4);                                             // yazıyı, sonra kelimeyi okuyan çocuk (toplam 7 sn'den çok)
    await expect(en, 'başlamadan örtülmez').toHaveText(kel); await expect(goz).toBeHidden();
    const y = await yanlis(page); await page.mouse.click(y.x, y.y); await gecsin(page, 0.6);
    await expect(en, 'yanlış vuruş örtmez').toHaveText(kel);
    const d = await dogru(page); await page.mouse.click(d.x, d.y);
    await expect(page.locator('#enKutu')).toHaveClass(/ortulu/); await expect(en).toHaveText('');
    await expect(serit).toHaveText('Unutursan göze dokun'); await expect(serit).toHaveClass(/show/);
    const damla = (await sayac(page))[2];
    await expect.poll(async () => { const k = await goz.boundingBox(); return Math.min(k.width, k.height); }, 'göz parmakla vurulur').toBeGreaterThanOrEqual(43.5);
    await goz.click(); const t = await saat(page);
    await expect(en).toHaveText(kel); await expect(goz).toBeHidden(); await expect(serit).not.toHaveClass(/show/);
    await expect(en, 'sonra yine örtülür').toHaveText('', { timeout: 20000 });
    expect(await saat(page) - t).toBeGreaterThan(2);
    expect((await sayac(page))[2], 'bakmak damla götürmez').toBe(damla);
    // hatırlanacak ve kendin kurulacak kelimede göz yoktur
    await page.evaluate(() => { basla('2-2'); while (G.O.kel.bicim !== 'hatirla') { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); sonrakiKelime(); } });
    await expect(page.locator('#enKutu')).toHaveClass(/ortulu/); await expect(goz).toBeHidden();
    await sec(page, '2-6'); await expect(page.locator('#enKutu')).toHaveClass(/ortulu/); await expect(goz).toBeHidden();
    expect(hatalar).toEqual([]);
});

test('ilk harfe hemen basan çocukta da kelime uzunluğuna göre açık kalır; yazılı bölümde süre yazı kapanınca başlar', async ({ page }) => {
    test.setTimeout(120000);
    const hatalar = await ac(page);
    for (const [no, kel, enAz] of [['2-1', 'fish', 5.7], ['2-2', 'cake', 5.7], ['3-2', 'bread', 2.9], ['4-5', 'umbrella', 4.1]]) {
        await sec(page, no, kel); const t = await saat(page);
        const d = await dogru(page); await page.mouse.click(d.x, d.y);
        await expect(page.locator('#en')).toHaveText('', { timeout: 30000 });
        const sure = await saat(page) - t;
        expect(sure, `${no} ${kel}`).toBeGreaterThan(enAz - 0.15); expect(sure, `${no} ${kel}`).toBeLessThan(enAz + 1.5);
    }
    expect(hatalar).toEqual([]);
});

test('mola: düğmeyle ve sekme gizlenince açılır, saat durur; kelime arasında da çalışır', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await page.locator('#bDur').click();
    await expect(page.locator('#durPerde')).toHaveClass(/show/);
    await expect(page.locator('#durBas')).toHaveText('Mola');
    await expect(page.locator('#bDevam')).toBeFocused();
    const t = await page.evaluate(() => KBCizim.saat);
    await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 12 ? r() : requestAnimationFrame(f)); f(); }));
    expect(await page.evaluate(() => KBCizim.saat), 'molada zaman durur').toBe(t);
    await page.keyboard.press('Enter');
    await expect(page.locator('#durPerde')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => KBCizim.saat)).toBeGreaterThan(t);
    // kelime arasında sekme gizlenirse sıradaki kelime gelmez, dönünce gelir
    await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
    await page.waitForFunction(() => !!G.gecis);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#durPerde')).toHaveClass(/show/);
    expect(await page.evaluate(() => G.O.k)).toBe(0);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
    await page.locator('#bDevam').click();
    await expect.poll(() => page.evaluate(() => G.O.k), { timeout: 6000 }).toBe(1);
    await page.locator('#bDur').click(); await page.locator('#bBastan').click();
    expect(await page.evaluate(() => [G.no, G.O.k, G.O.puan, G.durdu])).toEqual(['1-1', 0, 0, false]);
    await page.locator('#bDur').click(); await page.locator('#bMenu').click();
    await expect(page.locator('#bOyna')).toBeVisible();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => G.durum), 'menüye dönünce Enter yine başlatır').toBe('oyun');
    expect(await page.evaluate(() => cv.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'uzun basınca tarayıcı menüsü açılmaz').toBe(false);
    expect(hatalar).toEqual([]);
});

test('ses ilk girişte açılır, vuruş ses çıkarır; İngilizce ses varsa biten kelime okunur, molada susar', async ({ page }) => {
    const hatalar = await ac(page, () => {
        window.__ton = 0; window.__oku = []; window.__sus = 0;
        const A = window.AudioContext || window.webkitAudioContext;
        if (A) { const k = A.prototype.createOscillator; A.prototype.createOscillator = function () { window.__ton++; return k.call(this); }; }
        window.SpeechSynthesisUtterance = function (s) { this.text = s; };
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'tr-TR', localService: true }, { lang: 'en-GB', localService: true }], cancel() { window.__sus++; }, speak(u) { window.__oku.push([u.text, u.lang]); }, addEventListener() {} } });
    });
    await page.locator('#bOyna').click();
    const en = await page.evaluate(() => G.O.kel.en);
    expect(await page.evaluate(() => window.__oku), 'yeni kelime okunur').toEqual([[en, 'en-GB']]);
    await expect(page.locator('#bDinle')).toBeVisible();
    const once = await page.evaluate(() => window.__ton), d = await dogru(page);
    await page.mouse.click(d.x, d.y);
    if (await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext))) await expect.poll(() => page.evaluate(() => window.__ton)).toBeGreaterThan(once);   // bu makinedeki WebKit'te Web Audio yok
    await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
    await expect.poll(() => page.evaluate(() => window.__oku.length), { timeout: 6000 }).toBe(2);
    expect(await page.evaluate(() => window.__oku[1][0])).toBe(en);
    const s = await page.evaluate(() => window.__sus);
    await page.locator('#bDur').click();
    expect(await page.evaluate(() => window.__sus)).toBeGreaterThan(s);
    await page.locator('#bDevam').click();
    await page.evaluate(() => localStorage.setItem('oyun_bahcesi_progress', JSON.stringify({ settings: { soundEnabled: false } })));
    const n = await page.evaluate(() => window.__oku.length);
    await sec(page, '1-1');
    expect(await page.evaluate(() => window.__oku.length), 'site sesi kapalıysa okumaz').toBe(n);
    expect(hatalar).toEqual([]);
});

/** Kırık resim simgesi olarak görünen resimler */
const kirik = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((r) => r.getClientRects().length && r.complete && !r.naturalWidth && !r.closest('.oy-perde:not(.show)')).map((r) => r.dataset.ikon || r.id || r.outerHTML.slice(0, 80)));
test('resimler inmese de 1-1 oynanıp biter; kırık resim görünmez, her karede yeniden istenmez', async ({ page }) => {
    test.setTimeout(90000);
    const istek = {}, hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.route(/\/assets\/images\/.*\.(webp|svg|png)/, (r) => { const u = new URL(r.request().url()).pathname; istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    await page.goto(YOL);
    await expect(page.locator('.bez')).toHaveCount(24);
    await expect.poll(() => kirik(page), 'menü').toEqual([]);
    await page.locator('#bOyna').click();
    await expect(page.locator('#damlaCip .duz-damla:not(.bos)'), 'damla yerine düz daire').toHaveCount(5);
    await expect(page.locator('#bDur .duz-duraklat')).toBeVisible();
    await expect.poll(() => kirik(page), 'oyun').toEqual([]);
    const y = await yanlis(page); await page.mouse.click(y.x, y.y);
    await expect(page.locator('#damlaCip .duz-damla.bos')).toHaveCount(1);
    await page.locator('#bDur').click(); await expect.poll(() => kirik(page), 'mola').toEqual([]); await page.locator('#bDevam').click();
    await oyna(page, (d) => page.mouse.click(d.x, d.y));
    await expect.poll(() => page.evaluate(() => `${G.no} ${G.durum}`), { timeout: 25000 }).toBe('1-2 oyun');
    await expect(page.locator('#tr')).not.toHaveText('');
    expect(Object.entries(istek).filter(([u, n]) => n > (u.includes('/ortak/') || u.includes('/ui/') ? 200 : 12)), 'tekrar tekrar istenen resim').toEqual([]);
    const top = Object.values(istek).reduce((a, b) => a + b, 0);
    await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 30 ? r() : requestAnimationFrame(f)); f(); }));
    expect(Object.values(istek).reduce((a, b) => a + b, 0) - top, 'kare başına istek yok').toBeLessThanOrEqual(3);
    expect(hatalar).toEqual([]);
});

test('ağ yavaşken Oyna\'ya hemen basan çocuk boş ekran görmez, oynar', async ({ page }) => {
    const hatalar = []; page.on('pageerror', (e) => hatalar.push(e.message));
    let birak; const kapi = new Promise((r) => { birak = r; });
    await page.route(/\/oyun\/kelime-balonu\/.*\.webp/, async (r) => { await kapi; await r.continue(); });
    await page.goto(YOL, { waitUntil: 'domcontentloaded' });
    await page.locator('#bOyna').click();
    const d = await dogru(page);
    await page.mouse.click(d.x, d.y);
    expect(await sayac(page)).toEqual([1, 0, 5]);
    await expect.poll(() => page.evaluate(() => { const [x, y] = KBCizim.konum(G.O.T.b[0]); const o = KBCizim.V.dpr, p = cv.getContext('2d').getImageData((x - 40) * o, (y - 40) * o, 80 * o, 80 * o).data, R = new Set(); for (let i = 0; i < p.length; i += 4) R.add(p[i] >> 4 << 8 | p[i + 1] >> 4 << 4 | p[i + 2] >> 4); return R.size; }), 'köpük düz şekille çizilir').toBeGreaterThan(3);
    birak();
    await page.evaluate(() => KBCizim.GORSEL.hazir);
    await expect(page.locator('.yuva .mandal.resimli').first()).toBeAttached({ timeout: 8000 });
    expect(await page.evaluate(() => G.durum)).toBe('oyun');
    expect(hatalar).toEqual([]);
});

test('ekran dönünce harfler aynı kalır, bölüm sürer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    for (const no of ['1-3', '4-6']) {
        await page.setViewportSize({ width: 390, height: 780 });
        do await sec(page, no); while (await page.evaluate(() => new Set(G.O.kalan.map((k) => k.h)).size < 2));      // en az iki ayrı harf: ikiz tek atışta biter
        const d = await dogru(page); await page.mouse.click(d.x, d.y);
        const oku = () => page.evaluate(() => ({ kel: G.O.kel.en, dolu: G.O.yuva.map((y) => (y.dolu ? y.h : '_')).join(''), dogru: G.O.dogru, damla: G.O.damla, disari: G.O.T.b.map((b) => KBCizim.yeri(b)).filter(([x, y]) => x < 15 || y < 15 || x > innerWidth - 15 || y > KBCizim.V.ring.y - 10).length, gerekli: G.O.kalan.every((k) => G.O.T.b.some((b) => b.h === k.h)) }));
        const once = await oku();
        for (const [w, h] of [[780, 390], [390, 780]]) {
            await page.setViewportSize({ width: w, height: h });
            await expect.poll(() => page.evaluate(() => KBCizim.V.w)).toBe(w);
            const son = await oku();
            expect(son, `${no} ${w}×${h}`).toEqual({ ...once, disari: 0, gerekli: true });
        }
        const s = await dogru(page); await page.mouse.click(s.x, s.y);
        expect((await sayac(page)).slice(0, 2)).toEqual([once.dogru + s.n, 0]);
    }
    expect(hatalar).toEqual([]);
});

test('son bölüm: kart kalan bölümleri, hepsi bitince kutlamayı söyler', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await sec(page, '4-6'); await sonHarfe(page); await page.evaluate(() => at(KBMotor.dogruKopuk(G.O)));
    await expect(page.locator('#sonPerde')).toHaveClass(/show/, { timeout: 25000 });
    await expect(page.locator('#sonMetin')).toHaveText('Avluda 23 bölüm daha seni bekliyor.');
    await page.evaluate(() => { for (const b of KBKelimeler.BOLUMLER) S.bolum[b.no] = 3; });
    await sec(page, '4-6'); await sonHarfe(page); await page.evaluate(() => at(KBMotor.dogruKopuk(G.O)));
    await expect(page.locator('#sonPerde')).toHaveClass(/show/, { timeout: 25000 });
    await expect(page.locator('#sonMetin')).toHaveText('24 bölümü bitirdin, 64 kelime kurdun. 72 yıldızın var.');
    await page.locator('#bSonMenu').click();
    await expect(page.locator('#toplam')).toHaveText('72 / 72');
    await expect(page.locator('.bez:enabled')).toHaveCount(24);
    expect(hatalar).toEqual([]);
});

test('kelime dolabı: kurulan kelime girer, dokununca okunur; ötekiler soru işaretli; kapanınca Enter yine başlatır', async ({ page }) => {
    const hatalar = await ac(page, () => {
        window.__oku = []; window.SpeechSynthesisUtterance = function (s) { this.text = s; };
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'en-US', localService: true }], cancel() {}, speak(u) { window.__oku.push(u.text); }, addEventListener() {} } });
    });
    await expect(page.locator('#bDolap'), 'hiç kelime yokken düğme yok').toBeHidden();
    await sec(page, '1-1', 'sun');
    await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
    await page.locator('#bDur').click(); await page.locator('#bMenu').click();
    await expect(page.locator('#dolapSay')).toHaveText('1');
    await page.locator('#bDolap').click();
    await expect(page.locator('#dolap')).toHaveClass(/show/);
    await expect(page.locator('#dolapSayi')).toHaveText('1 / 64');
    await expect(page.locator('.kelime')).toHaveCount(64);
    await expect(page.locator('button.kelime')).toHaveText(['sungüneş']);
    expect(await page.locator('.kelime.yok').first().textContent(), 'kurulmayan kelime yazmaz').toBe('?');
    await page.evaluate(() => { window.__oku = []; });
    await page.locator('button.kelime').click();
    expect(await page.evaluate(() => window.__oku)).toEqual(['sun']);
    await page.mouse.move(400, 400); await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => document.getElementById('dolapListe').scrollTop), 'liste kayar').toBeGreaterThan(50);
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => G.durum), 'dolap açıkken oyun tuşları çalışmaz').toBe('menu');
    await page.locator('#bDolapKapa').click();
    await expect(page.locator('#dolap')).not.toHaveClass(/show/);
    await page.reload(); await expect(page.locator('#dolapSay'), 'kayıt kalıcı').toHaveText('1');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => G.durum)).toBe('oyun');
    expect(hatalar).toEqual([]);
});

test('3. ipte rüzgâr: köpük görünen yerinden vurulur', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, '3-5');
    await cikti(page);
    await page.waitForFunction(() => { const b = KBMotor.dogruKopuk(G.O), p = KBCizim.konum(b), q = KBCizim.yeri(b); return KBCizim.saat > 0 && Math.abs(p[0] - q[0]) > KBCizim.V.D * 0.08; }, null, { timeout: 15000 });
    for (let i = 0; i < 3; i++) {
        if (await page.evaluate(() => G.O.durum !== 'oyun')) break;
        const [x, y, sag, n] = await page.evaluate(() => { const b = KBMotor.dogruKopuk(G.O), p = KBCizim.konum(b), q = KBCizim.yeri(b); return [p[0], p[1], Math.sign(p[0] - q[0]) * KBCizim.V.D * 0.4, G.O.dogru]; });
        await page.mouse.click(x + sag, y);
        expect(await page.evaluate(() => G.O.dogru), 'salınan köpüğün kenarı da vurur').toBeGreaterThan(n);
    }
    expect(await page.evaluate(() => G.O.yanlis)).toBe(0);
    expect(hatalar).toEqual([]);
});

test('hareketi azalt: oyun aynı akar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await sonHarfe(page); await page.evaluate(() => at(KBMotor.dogruKopuk(G.O)));
    await expect.poll(() => page.evaluate(() => `${G.no} ${G.durum}`), { timeout: 25000 }).toBe('1-2 oyun');
    expect(hatalar).toEqual([]);
});

/** Görünen öğelerin kutuları: ekrandan taşan, küçük düğme, küçük yazı */
const denetle = (page) => page.evaluate(() => {
    const H = [], kutu = (e) => e.getBoundingClientRect(), gor = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.oy-perde:not(.show)');
    for (const e of document.querySelectorAll('button, .oy-cip, h1, h2, .oy-kart, #carsaf, .yuva, #serit.show, #en, #tr')) {
        if (!gor(e)) continue;
        const k = kutu(e), ad = e.id || e.className || e.tagName;
        if (k.left < -1 || k.top < -1 || k.right > innerWidth + 1 || k.bottom > innerHeight + 1) H.push(`${ad} taşıyor ${[k.left, k.top, k.right, k.bottom].map(Math.round)}`);
        if (e.tagName === 'BUTTON' && Math.min(k.width, k.height) < 43.5) H.push(`${ad} küçük ${Math.round(k.width)}×${Math.round(k.height)}`);
    }
    for (const e of document.querySelectorAll('body *')) {
        if (!gor(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        const b = parseFloat(getComputedStyle(e).fontSize), en = { en: 26, tr: 20 }[e.id] || 14;
        if (b < en - 0.01) H.push(`${e.id || e.className || e.tagName} yazısı ${b}`);
    }
    return H;
});
/** Oyundaki göstergeler birbirine ve köpüklere binmez */
const binen = (page) => page.evaluate(() => {
    const L = ['#bDur', '#bolumCip', '#damlaCip', '#puanCip', '#carsaf', ...G.O.yuva.map((_, i) => `.yuva:nth-child(${i + 1})`)].map((s) => [s, document.querySelector(s).getBoundingClientRect()]), H = [], pay = 3;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [a, p] = L[i], [b, q] = L[j]; if (p.left < q.right - pay && q.left < p.right - pay && p.top < q.bottom - pay && q.top < p.bottom - pay) H.push(a + ' × ' + b); }
    const r = KBCizim.V.D * 0.47;
    for (const b of G.O.T.b) { const [x, y] = KBCizim.yeri(b); if (x - r < -1 || x + r > innerWidth + 1) H.push('köpük taştı ' + b.h); for (const [a, p] of L) if (x + r - pay > p.left && x - r + pay < p.right && y + r - pay > p.top && y - r + pay < p.bottom) H.push(a + ' × köpük ' + b.h); }
    return H;
});
/** Kelime dolabı: kart ekranda, sözler kutusunda, yazılar okunur boyda */
const dolapta = (page) => page.evaluate(() => {
    const H = [], k = document.querySelector('#dolap .oy-kart').getBoundingClientRect(), L = document.getElementById('dolapListe');
    if (k.left < -1 || k.top < -1 || k.right > innerWidth + 1 || k.bottom > innerHeight + 1) H.push('kart taşıyor');
    if (L.scrollWidth > L.clientWidth + 1) H.push('liste yana kayıyor'); if (L.clientHeight < 90) H.push('liste basık ' + L.clientHeight);
    for (const e of L.querySelectorAll('.kelime')) { if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) H.push(e.textContent + ' sığmıyor'); for (const s of e.querySelectorAll('b, span')) { const q = document.createRange(); q.selectNodeContents(s); if (q.getBoundingClientRect().width > e.clientWidth) H.push(s.textContent + ' taşıyor'); } }
    const u = document.getElementById('dolapUst'), b = document.getElementById('bDolapKapa').getBoundingClientRect(); if (u.scrollWidth > u.clientWidth + 1 || Math.min(b.width, b.height) < 43.5 || document.getElementById('dolapSayi').getClientRects()[0].height > 34) H.push('üst satır');
    return H;
});
for (const [w, h, enAz] of EKRANLAR) {
    test(`${w}×${h}: menü, sekiz harfli kelime, şerit ve kartlar sığar; yazılar okunur`, async ({ page }) => {
        test.setTimeout(120000);                                       // on iki sahne iki kez ölçülür; yavaş bilgisayarda 30 sn yetmez
        const bos = async (f, ad) => { let L; for (let i = 0; i < 25; i++) { L = await f(page); if (!L.length) return; await page.waitForTimeout(60); } expect.soft(L, ad).toEqual([]); };   // açılış hareketi bitene kadar bakar
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, () => {
            Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'en-US', localService: true }], cancel() {}, speak() {}, addEventListener() {} } });
            window.SpeechSynthesisUtterance = function () {};
        });
        for (const aralik of ['', '.02em']) {                          // Linux ve Android yazıyı 1-3 px geniş çizer
            await page.evaluate((a) => { document.body.style.letterSpacing = a; document.querySelectorAll('button').forEach((b) => { b.style.letterSpacing = a; }); S = KBMotor.kayit({ bolum: Object.fromEntries(KBKelimeler.BOLUMLER.map((b) => [b.no, 3])) }); menuye(); }, aralik);
            await bos(denetle, 'menü' + aralik);
            for (const [no, en] of [['1-1', 'cat'], ['4-6', 'umbrella'], ['2-3', '']]) {
                await sec(page, no, en);
                await bos(denetle, no + aralik);
                await bos(binen, no + aralik);
            }
            expect(await page.evaluate(() => KBCizim.V.D)).toBeGreaterThanOrEqual(enAz);
            await sec(page, '4-5', 'umbrella'); await page.evaluate(() => at(KBMotor.dogruKopuk(G.O)));
            await expect(page.locator('#bBak')).toBeVisible({ timeout: 30000 });
            await bos(denetle, 'göz' + aralik); await bos(binen, 'göz' + aralik);
            await page.evaluate(() => { S.ogrenilen = Object.keys(KBKelimeler.TR); menuye(); document.getElementById('bDolap').click(); });
            await page.evaluate((a) => document.querySelectorAll('button').forEach((b) => { b.style.letterSpacing = a; }), aralik);      // düğme aralığı miras almaz, dolap yeni açıldı
            await bos(dolapta, 'dolap' + aralik);
            await page.evaluate(() => document.getElementById('bDolapKapa').click());
            await bos(denetle, 'dolap düğmeli menü' + aralik);
            // uzun kelimenin açık hâli ve en uzun Türkçe
            for (const en of ['umbrella', 'rainbow']) {
                await sec(page, '4-6', en); await page.evaluate(() => { while (G.O.kalan.length) at(KBMotor.dogruKopuk(G.O)); });
                await page.waitForFunction(() => document.getElementById('carsaf').classList.contains('bitti'));
                await page.waitForFunction(() => document.getAnimations().filter((a) => a.effect.target && a.effect.target.id === 'carsaf' && a.playState === 'running').length === 0);
                await bos(denetle, en + aralik);
                const s = await page.evaluate(() => { const c = document.getElementById('carsaf').getBoundingClientRect(); return ['en', 'tr'].map((i) => document.getElementById(i).getBoundingClientRect()).filter((k) => k.left < c.left || k.right > c.right || k.bottom > c.bottom).length; });
                expect(s, 'yazı çarşafın içinde').toBe(0);
            }
            await page.evaluate(() => { basla('1-1'); document.getElementById('bDur').click(); });
            await bos(denetle, 'mola' + aralik);
            await page.evaluate(() => { basla('1-1'); while (G.O.durum === 'oyun') { const E = KBMotor.erisim(G.O.T); at(G.O.T.b.find((x) => x.h !== G.O.kalan[0].h && E.has(x))); } });
            await expect(page.locator('#sonPerde')).toHaveClass(/show/, { timeout: 30000 });   // kart oyun saatiyle gelir
            await bos(denetle, 'köpük bitti' + aralik);
        }
        expect(hatalar).toEqual([]);
    });
}

test('yazıların karşıtlığı en az 4,5; oyunda emoji yok, bölüm sözü kelime uzunluğuna uyar', async ({ page, request }) => {
    const hatalar = await ac(page);
    const oran = await page.evaluate(async () => {
        const L = (r) => r.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
        const rgb = (s) => s.match(/[\d.]+/g).map(Number), k = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const renk = (s) => rgb(getComputedStyle(document.querySelector(s)).color), duvar = [248, 236, 216], O = {};
        O.baslik = k(renk('h1'), duvar); O.ip = k(renk('.ip h2 small'), [255, 253, 246]);
        basla('1-1'); O.tr = k(renk('#tr'), [246, 246, 244]); O.en = k(renk('#en'), [246, 246, 244]);
        document.querySelector('.yuva').classList.add('soluk'); O.soluk = k(renk('.yuva.soluk span'), [255, 255, 255]);
        for (const c of ['#ffc9dd', '#dccbf8', '#ffd2ab', '#d9deee', '#bfe0fb']) O['harf ' + c] = k(renk('.yuva:nth-child(2) span'), [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
        for (const c of ['#5d4f74', '#8a3412', '#b52e72', '#2f6f9a']) O['etiket ' + c] = k([255, 255, 255], [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
        O.serit = k(renk('#serit'), [43, 35, 80]); O.metin = k(renk('#sonMetin'), [252, 248, 240]);
        return O;
    });
    for (const [ad, o] of Object.entries(oran)) expect(o, ad).toBeGreaterThanOrEqual(4.5);
    for (const d of ['index.html', 'game.js', 'oyun.css', 'js/kelimeler.js', 'js/motor.js', 'js/cizim.js']) {
        const m = await (await request.get('/games/kelime-balonu/' + d)).text();
        expect(m.match(/\p{Extended_Pictographic}/gu) || [], d).toEqual([]);
    }
    const yanlisIp = await page.evaluate(() => KBKelimeler.IPLER.flatMap((p) => { const [a, b] = p.harf.match(/\d/g).map(Number); return KBKelimeler.OBEK[p.no].flat().filter((e) => e.length < a || e.length > (b || a)).map((e) => p.ad + ': ' + e); }));
    expect(yanlisIp, 'ipte yazan harf sayısı').toEqual([]);
    expect(hatalar).toEqual([]);
});

for (const [w, h, ust] of [[390, 780, 56], [320, 568, 56], [844, 390, 46], [1366, 768, 400]]) {
    test(`${w}×${h}: site içinde oyun çerçeveyi doldurur, sayfa kaymaz, harf tuşu tıklamadan çalışır`, async ({ page, context }) => {
        await page.setViewportSize({ width: w, height: h });
        await seedGuest(context, ['kelime-balonu', 'mp:kelime-balonu']);
        await page.goto('/?oyun=kelime-balonu');
        const c = page.locator('iframe.kb-iframe');
        await expect(c).toBeVisible({ timeout: 15000 });
        if (w < 900) await expect.poll(async () => { const k = await c.boundingBox(); return k && [Math.round(k.x), Math.round(k.width), Math.round(h - k.y - k.height)]; }).toEqual([0, w, 0]);
        const k = await c.boundingBox();
        expect(k.y, 'üst çubuğun altından başlar').toBeLessThanOrEqual(ust + 1); expect(k.y + k.height).toBeLessThanOrEqual(h + 1);
        expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight), 'sayfa kaymaz').toBeLessThanOrEqual(0);
        let f; await expect.poll(async () => { f = page.frames().find((x) => x.url().includes('/games/kelime-balonu')); return f ? f.evaluate(() => typeof G !== 'undefined' && document.hasFocus()).catch(() => false) : false; }, { timeout: 15000 }).toBe(true);
        await page.keyboard.press('Enter');
        await expect.poll(() => f.evaluate(() => G.durum)).toBe('oyun');
        const d = await f.evaluate(() => KBMotor.dogruKopuk(G.O).h);
        await page.keyboard.press(d);
        await expect.poll(() => f.evaluate(() => G.O.dogru)).toBe(1);
    });
}
