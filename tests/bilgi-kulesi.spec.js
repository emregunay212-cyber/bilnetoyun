// Bilgi Kulesi: soruyu EKRANDAKİ yazıdan bankada bulup fare, dokunma ve klavyeyle yanıtlama; şemsiye ve yanıt kartı, yardımlar,
// balkondan sürdürme, çan ve tek seferlik kayıt, mola, resimsiz oyun, her boyda sığma. Kurallar ve sorular: bilgi-kulesi-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { SORULAR } = require('../games/bilgi-kulesi/js/sorular.js');

/* global G, S, M, Sahne, zaman, yanit, soruYaz, sigdir, BKSorular, EduKit, T, menuAc, tirman, yerlesim */
const KAYIT = 'bilgikulesi_stats';
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify(kayit)]);
    await page.goto('/games/bilgi-kulesi/index.html');
    await expect(page.locator('body')).toHaveClass(/resimli/);
    return hatalar;
}
test.describe.configure({ timeout: 60000 });       // Windows WebKit yazılımla çizer: çok tıklamalı test orada 25 sn sürebilir

/** Oyun saatini sarar (sahne ve bekleyen işler birlikte ilerler) */
const sar = (page, sn) => page.evaluate((s) => { for (let i = 0; i < s * 30; i++) zaman(1 / 30); }, sn);
const kayitOku = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KAYIT);
const kuyruk = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]'));
/** Ekranda ne yazıyorsa ondan: doğru şıkkın ve bir yanlış şıkkın sırası */
async function bak(page) {
    const s = await page.locator('#soruYazi').textContent(), q = SORULAR.find((x) => x.s === s), siklar = await page.locator('.sik .metin').allTextContents();
    expect(q, 'ekrandaki soru bankada: ' + s).toBeTruthy();
    expect([...siklar].sort()).toEqual([...q.o].sort());
    return { q, dogru: siklar.indexOf(q.o[0]), yanlis: siklar.findIndex((m) => m !== q.o[0]) };
}
const hazir = async (page) => { await sar(page, 0.5); await expect.poll(() => page.evaluate(() => (G.kilit > 0 ? 'kilitli' : G.state))).toBe('soru'); };
async function dogruBil(page, bas) { const b = await bak(page); await (bas || ((i) => page.keyboard.press(String(i + 1))))(b.dogru); }
async function yanlisBil(page) {
    const b = await bak(page);
    await page.locator('.sik').nth(b.yanlis).click();
    await sar(page, 1.4);
    await expect(page.locator('#kart')).toBeVisible();
    return b;
}
const kat = (page) => page.locator('#katYazi').textContent();

test('ilk oyun: Enter başlatır, önce yalnız soru, üçüncü soruda yardımlar; 12 kat klavyeyle çıkılır, çan bir kez yazılır, sıradaki kendi başlar', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('#playAd')).toHaveText('Tırmanmaya başla');
    await expect(page.locator('.can.kapali')).toHaveCount(6);
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-game')).toHaveClass(/show/);
    await expect(page.locator('#canAdi')).toHaveText('Do çanı');
    const sorulan = new Set();
    for (let n = 0; n < 12; n++) {
        await hazir(page);
        expect(await kat(page)).toBe(`Kat ${n} / 12`);
        await expect(page.locator('#ipucu')).toBeVisible({ visible: n < 2 });
        await expect(page.locator('#yEsinti')).toBeVisible({ visible: n >= 2 });
        await expect(page.locator('#yHalat')).toBeHidden();
        const y0 = await page.evaluate(() => Sahne.S.zip.y), b = await bak(page);
        expect(sorulan.has(b.q.id), 'aynı tırmanışta soru yinelenmez').toBe(false);
        sorulan.add(b.q.id);
        if (n === 11) { await page.keyboard.press(String(b.dogru + 1)); await page.keyboard.press(String(b.dogru + 1)); break; }
        await page.keyboard.press(String(b.dogru + 1));
        await expect(page.locator('.sik.dogru')).toHaveCount(1);
        await sar(page, 0.9);
        expect(await page.evaluate(() => Sahne.S.zip.y), 'Zıp yukarıda').toBeGreaterThan(y0 + 90);
        if (n === 2) await expect(page.locator('.edu-toast.show')).toContainText('Balkon! Saat 3');
        await sar(page, 1);
    }
    // Kayıt kutlama bitmeden, yanıt anında yazılır
    const kayit = await kayitOku(page);
    expect(kayit).toMatchObject({ plays: 1, peaks: 1, can: { 1: 3 } });
    expect(kayit.yerler, 'çalan çanın yeri silinir').toEqual({});
    expect(await kuyruk(page)).toMatchObject([{ gameId: 'bilgi-kulesi', score: 300, tier: 2, stats: { floor: 12, reason: 'peak', correct: 12, wrong: 0 } }]);
    await sar(page, 2);
    await expect(page.locator('.edu-toast.show')).toContainText('Do çanı uyandı! Sıradaki: Re çanı');
    await expect(page.locator('#kutlama .dolu')).toHaveCount(3);
    expect(await page.evaluate(() => Math.abs(Sahne.S.canGuc)), 'çan sallanır').toBeGreaterThan(0.1);
    await sar(page, 3.2);
    await hazir(page);
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    await expect(page.locator('#canAdi')).toHaveText('Re çanı');
    await expect(page.locator('#yHalat')).toBeVisible();
    expect(await kat(page)).toBe('Kat 0 / 12');
    expect(await kuyruk(page)).toHaveLength(1);
    expect((await kayitOku(page)).plays).toBe(2);
    expect(hatalar).toEqual([]);
});

test('yanlışta şemsiyeyle balkona iner, doğrusu ve nedeni yazar; beş şemsiye bitince kaldığı balkondan sürer', async ({ page }) => {
    const hatalar = await ac(page, { plays: 3, peaks: 0, best: 500 });
    await page.locator('#bPlay').click();
    // Windows'taki WebKit derlemesinde Web Audio yok; olan her yerde ilk tıklama sesi açar
    if (await page.evaluate(() => 'AudioContext' in window)) await expect.poll(() => page.evaluate(() => EduKit.audio.context().state), 'ses tıklayınca açılır').toBe('running');
    for (let n = 0; n < 4; n++) { await hazir(page); await dogruBil(page, (i) => page.locator('.sik').nth(i).click()); await sar(page, 2.2); }
    await hazir(page);
    expect(await kat(page)).toBe('Kat 4 / 12');
    for (let n = 1; n <= 5; n++) {
        await hazir(page);
        const { q } = await yanlisBil(page);
        await expect(page.locator('#soruYazi'), 'soru kartın üstünde durur').toHaveText(q.s);
        await expect(page.locator('#kartYanit')).toHaveText(q.o[0]);
        await expect(page.locator('#kartNeden')).toHaveText(q.n);
        expect(await kat(page)).toBe('Kat 3 / 12');
        await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(5 - n);
        await page.locator('#bDevam').click();
    }
    await expect(page.locator('#ara')).toHaveClass(/show/);
    await expect(page.locator('#araBas')).toHaveText('Saat 3’e çıktın!');
    expect(await kuyruk(page)).toMatchObject([{ gameId: 'bilgi-kulesi', score: 0, stats: { floor: 4, reason: 'fall', correct: 4, wrong: 5 } }]);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await kat(page)).toBe('Kat 3 / 12');
    await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(5);
    expect(hatalar).toEqual([]);
});

test('yardımlar: Esinti iki yanlışı kapatır, Baykuş soruyu değiştirir, Halat bir yanlışı tutar; balkon birini geri verir', async ({ page }) => {
    const hatalar = await ac(page, { plays: 3, peaks: 1, can: { 1: 2 } });
    await page.locator('.can[data-c="2"]').click();
    await expect(page.locator('#canAdi')).toHaveText('Re çanı');
    await hazir(page);
    const { q } = await bak(page);
    await page.locator('#yEsinti').click();
    await expect(page.locator('.sik.kapali')).toHaveCount(2);
    for (const m of await page.locator('.sik.kapali .metin').allTextContents()) expect(m).not.toBe(q.o[0]);
    await expect(page.locator('#yEsinti')).toBeDisabled();
    await expect(page.locator('.edu-toast.show')).toHaveText('Esinti iki yanlışı kapattı.');
    await page.keyboard.press('b');
    await expect(page.locator('.edu-toast.show')).toHaveText('Baykuş yeni soru getirdi.');
    await expect(page.locator('#soruYazi')).not.toHaveText(q.s);
    await expect(page.locator('.sik.kapali')).toHaveCount(0);
    await expect(page.locator('#yBaykus')).toBeDisabled();
    await hazir(page);
    await page.keyboard.press('h');
    await expect(page.locator('#yHalat')).toHaveClass(/takili/);
    const b = await bak(page);
    await page.locator('.sik').nth(b.yanlis).click();
    await expect(page.locator('.edu-toast.show')).toContainText('Halat tuttu');
    await expect(page.locator('.sik').nth(b.yanlis)).toBeDisabled();
    await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(5);
    await expect(page.locator('#soruYazi')).toHaveText(b.q.s);
    for (let n = 0; n < 3; n++) { await hazir(page); await dogruBil(page); await sar(page, 2.2); }
    await hazir(page);
    await expect(page.locator('.yardim:not(:disabled)'), 'balkonda bir yardım geri gelir').toHaveCount(1);
    expect(hatalar).toEqual([]);
});

test('sürdürme: sayfa kapanınca kaldığı balkondan, aynı şemsiyeyle; yeni tırmanış sayılmaz', async ({ page }) => {
    await ac(page, { plays: 4, peaks: 0 });
    await page.keyboard.press('Enter');
    for (let n = 0; n < 4; n++) { await hazir(page); await dogruBil(page); await sar(page, 2.2); }
    await hazir(page); await yanlisBil(page);
    await page.reload();
    await expect(page.locator('#playAd')).toHaveText('Sürdür');
    await expect(page.locator('#playAlt')).toHaveText('Do çanı, saat 3');
    await page.locator('#bPlay').click();
    await hazir(page);
    expect(await kat(page)).toBe('Kat 3 / 12');
    await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(4);
    expect((await kayitOku(page)).plays).toBe(5);
});

test('yer çan başına: Mi saat 9’dayken Do’ya dokunup dönen çocuk Mi’yi saat 9’dan sürdürür', async ({ page }) => {
    const hatalar = await ac(page, { plays: 9, peaks: 2, can: { 1: 3, 2: 2 }, yer: { c: 3, b: 9, y: 1, s: 4, d: 0, k: [1, 0, 1] } });
    const mi = page.locator('.can[data-c="3"]'), dugme = page.locator('#playAlt'), saat = (c) => page.locator(`.can[data-c="${c}"] .yerSaat`);
    await expect(dugme).toHaveText('Mi çanı, saat 9');
    await expect(saat(3)).toHaveText('9');
    await page.locator('.can[data-c="1"]').click();
    await expect(page.locator('#canAdi')).toHaveText('Do çanı');
    await hazir(page); await dogruBil(page); await sar(page, 2.2);
    await page.locator('#bMenu').click();
    await expect(page.locator('#playAd')).toHaveText('Sürdür');
    await expect(dugme, 'ilk balkona varmayan yeni tırmanış eski yeri silmez').toHaveText('Mi çanı, saat 9');
    // Do'da da balkona varınca ikisi birden durur; sayfa yenilenince de
    await page.locator('.can[data-c="1"]').click();
    for (let n = 0; n < 3; n++) { await hazir(page); await dogruBil(page); await sar(page, 2.2); }
    await page.reload();
    await expect(dugme).toHaveText('Do çanı, saat 3');
    await expect(saat(1)).toHaveText('3');
    await expect(mi).toHaveAttribute('aria-label', 'Mi çanı, açık, kaldığın saat 9');
    await mi.click();
    await hazir(page);
    expect(await kat(page)).toBe('Kat 9 / 12');
    await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(4);
    for (let n = 0; n < 3; n++) { await hazir(page); await dogruBil(page); await sar(page, n < 2 ? 2.2 : 0); }
    expect((await kayitOku(page)).yerler, 'Mi çalınca yalnız onun yeri silinir').toEqual({ 1: { b: 3, y: 0, s: 5, d: 0, k: [1, 1, 0] } });
    expect(hatalar).toEqual([]);
});

test('eski kayıt: 12. kata çıkmış çocukta ilk üç çan açık, alanlar kalır; bozuk kayıt oyunu durdurmaz', async ({ page, browser }) => {
    await ac(page, { day: '2026-6-14', triesToday: 2, best: 64000, plays: 12, peaks: 2 });
    await expect(page.locator('.can:not(.kapali)')).toHaveCount(3);
    await page.locator('.can[data-c="5"]').click();
    await expect(page.locator('.edu-toast.show')).toHaveText('Önce Fa çanını uyandır!');
    await page.locator('.can[data-c="3"]').click();
    await hazir(page);
    expect(await kayitOku(page)).toMatchObject({ best: 64000, plays: 13, peaks: 2 });
    const c = await browser.newContext(), p = await c.newPage();
    await p.addInitScript((k) => localStorage.setItem(k, '{bozuk'), KAYIT);
    await p.goto(new URL('/games/bilgi-kulesi/index.html', page.url()).href);
    await p.keyboard.press('Enter');
    await expect(p.locator('#canAdi')).toHaveText('Do çanı');
    await c.close();
});

test('dokunma: ekranda duran parmak engellemez, duran parmağın kalkması seçim değildir; parmak düğmeden kayarsa seçilmez', async ({ browser, browserName, baseURL }) => {
    const c = await browser.newContext({ baseURL, viewport: { width: 378, height: 712 }, hasTouch: true, ...(browserName === 'chromium' ? { isMobile: true } : {}) }), page = await c.newPage();
    await ac(page, { plays: 3, peaks: 0 });
    // Chromium'da gerçek dokunma (CDP); öteki motorlarda sayfanın aldığı işaretçi olaylarının aynısı
    let yolla;
    if (browserName === 'chromium') {
        const cdp = await c.newCDPSession(page), P = new Map();
        yolla = (tur, id, x, y) => {
            if (tur === 'bas') P.set(id, { x, y, id }); else if (tur === 'kay') Object.assign(P.get(id), { x, y });
            const nokta = tur === 'kalk' ? [P.get(id)] : [...P.values()];        // touchEnd yalnız KALKAN parmağı alır
            if (tur === 'kalk') P.delete(id);
            return cdp.send('Input.dispatchTouchEvent', { type: { bas: 'touchStart', kay: 'touchMove', kalk: 'touchEnd' }[tur], touchPoints: nokta });
        };
    } else {
        const yer = new Map();
        yolla = (tur, id, x, y) => {
            if (tur !== 'kalk') yer.set(id, [x, y]);
            return page.evaluate(([t, i, a, b2]) => { window.hedef = window.hedef || {}; const h = t === 'pointerdown' ? (window.hedef[i] = document.elementFromPoint(a, b2)) : window.hedef[i]; h.dispatchEvent(new PointerEvent(t, { pointerId: i + 10, clientX: a, clientY: b2, bubbles: true, cancelable: true, pointerType: 'touch' })); }, [{ bas: 'pointerdown', kay: 'pointermove', kalk: 'pointerup' }[tur], id, ...yer.get(id)]);
        };
    }
    const orta = async (l) => { const k = await l.boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
    await yolla('bas', 0, ...await orta(page.locator('#bPlay'))); await yolla('kalk', 0);
    await hazir(page);
    await yolla('bas', 1, 60, 200);                                              // duran parmak
    const b = await bak(page), sik = page.locator('.sik').nth(b.dogru), [x, y] = await orta(sik);
    await yolla('bas', 2, x, y);
    await expect(sik).toHaveClass(/basili/);
    await yolla('kay', 2, x, y - 200); await yolla('kalk', 2);
    await expect(page.locator('.sik.dogru, .sik.yanlis'), 'kayan parmak seçmez').toHaveCount(0);
    await yolla('bas', 3, x, y); await yolla('kalk', 3);
    await expect(sik).toHaveClass(/dogru/);
    await sar(page, 2); await hazir(page);
    expect(await kat(page)).toBe('Kat 1 / 12');
    await yolla('kalk', 1);
    await expect(page.locator('.sik.dogru, .sik.yanlis')).toHaveCount(0);
    expect(await kat(page)).toBe('Kat 1 / 12');
    if (browserName === 'chromium') expect(await page.evaluate(() => EduKit.audio.context().state), 'ses dokununca açılır').toBe('running');      // yapay olay WebKit'te sesi açmaz
    await c.close();
});

test('klavye: oklar şıklarda gezer, Enter seçer; P mola; basılı tutulan Enter kartı geçmez', async ({ page }) => {
    const hatalar = await ac(page, { plays: 3, peaks: 0 });
    await page.keyboard.press('Enter');
    await hazir(page);
    const b = await bak(page), sirada = () => page.evaluate(() => (document.activeElement.dataset || {}).i);
    await page.keyboard.press('ArrowDown');
    expect(await sirada()).toBe('0');
    const iki = await page.evaluate(() => getComputedStyle(document.getElementById('siklar')).gridTemplateColumns.split(' ').length === 2);
    for (const t of iki ? (b.dogru % 2 ? ['ArrowRight'] : []).concat(b.dogru > 1 ? ['ArrowDown'] : []) : Array(b.dogru).fill('ArrowDown')) await page.keyboard.press(t);
    expect(await sirada()).toBe(String(b.dogru));
    await page.keyboard.press('Enter');
    await expect(page.locator('.sik.dogru')).toHaveCount(1);
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toHaveClass(/show/);
    const y = await page.evaluate(() => { zaman(1); return Sahne.S.zip.y; });
    expect(await page.evaluate(() => { zaman(1); return Sahne.S.zip.y; }), 'molada zıplama da durur').toBe(y);
    expect(await page.locator('#mola button').allTextContents().then((m) => m.map((t) => t.trim()))).toEqual(['Devam et', 'Baştan başla', 'Menü']);
    await page.keyboard.press('Enter');
    await expect(page.locator('#mola')).not.toHaveClass(/show/);
    await sar(page, 2); await hazir(page);
    expect(await kat(page)).toBe('Kat 1 / 12');
    await yanlisBil(page);
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true })));
    await expect(page.locator('#kart')).toBeVisible();
    await sar(page, 0.4);
    await page.keyboard.press('Space');
    await expect(page.locator('#kart')).toBeHidden();
    // Sekme gizlenince mola; uzun basınca tarayıcı menüsü yok
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#mola')).toHaveClass(/show/);
    expect(await page.evaluate(() => document.getElementById('cv').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
    await page.locator('#molaMenu').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('son çan: balkondan sürdürülür, yedi çan penceresi açılır, Enter büyük çanı (karışık) başlatır; büyük çan kendini yineler', async ({ page }) => {
    const can = { 1: 3, 2: 3, 3: 2, 4: 3, 5: 1, 6: 2 };
    await ac(page, { plays: 9, peaks: 6, can, yer: { c: 7, b: 9, y: 1, s: 4, d: 0, k: [1, 1, 1] } });
    await page.keyboard.press('Enter');
    for (let n = 0; n < 3; n++) { await hazir(page); await dogruBil(page); await sar(page, n < 2 ? 2.2 : 0); }
    expect(await kayitOku(page)).toMatchObject({ peaks: 7, can: { ...can, 7: 3 } });
    await sar(page, 6.4);
    await expect(page.locator('#son')).toHaveClass(/show/);
    await expect(page.locator('#sonBas')).toHaveText('Yedi çan da uyandı!');
    await expect(page.locator('#sonYazi')).toContainText('17 yıldız');
    await page.keyboard.press('Enter');
    await hazir(page);
    await expect(page.locator('#canAdi')).toHaveText('Büyük çan');
    expect((await kuyruk(page)).map((k) => k.score)).toEqual([300]);
    for (let n = 0; n < 12; n++) { await hazir(page); await dogruBil(page); await sar(page, n < 11 ? 2.2 : 2); }
    await expect(page.locator('.edu-toast.show')).toHaveText('Büyük çan çaldı! Bir tur daha!');
    await sar(page, 3.2); await hazir(page);
    await expect(page.locator('#canAdi')).toHaveText('Büyük çan');
    expect(await kat(page)).toBe('Kat 0 / 12');
    await page.locator('#bMenu').click();
    await expect(page.locator('.can')).toHaveCount(8);
    await expect(page.locator('#playAd')).toHaveText('Büyük çana tırman');
});

test('resimler inmezse düz şekillerle oynanır, sürekli yeniden istenmez', async ({ page }) => {
    let istek = 0;
    await page.route('**/assets/images/oyun/bilgi-kulesi/**', (r) => { istek++; return r.abort(); });
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.goto('/games/bilgi-kulesi/index.html');
    await page.keyboard.press('Enter');
    await expect(page.locator('#canAdi')).toHaveText('Do çanı');
    await hazir(page);
    // Tuval boş değil: kule sütununda birden çok renk var
    expect(await page.evaluate(() => { Sahne.ciz(); const c = document.getElementById('cv'), g = c.getContext('2d'), R = new Set(), x = Math.round(Sahne.V.ex * Sahne.V.o); for (let y = 0; y < c.height; y += 9) R.add(g.getImageData(x, y, 1, 1).data.join()); return R.size; })).toBeGreaterThan(4);
    for (let n = 0; n < 3; n++) { await hazir(page); await dogruBil(page); await sar(page, 2.2); }
    await hazir(page);
    expect(await kat(page)).toBe('Kat 3 / 12');
    const once = istek;
    await page.evaluate(() => new Promise((r) => { let n = 40; const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); }));
    expect(istek - once, '40 karede kare başına istek yok (sayfa başına en çok iki yeniden deneme)').toBeLessThan(20);
    expect(hatalar).toEqual([]);
});

test('kule yere oturur: duvar taş kaidenin altından sarkmaz, en altta yalnız kapı basamağı var', async ({ page }) => {
    await ac(page);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await kat(page)).toBe('Kat 0 / 12');
    // Oyunun çizdiği yoldan, iki kat büyük: her sütunda en alttaki dolu nokta (çizim pikseli; 0 = kulenin yere bastığı çizgi)
    const alt = await page.evaluate(() => {
        const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 680; c.height = 360;
        if (!Sahne.GORSEL.ciz(g, 'kat_kapi', 340, 320, 2)) return null;
        const d = g.getImageData(0, 0, 680, 360).data, A = {};
        for (let x = -150; x <= 150; x += 2) { let y = 359; while (y >= 0 && d[(y * 680 + 340 + x * 2) * 4 + 3] < 128) y--; A[x] = (y - 320) / 2; }
        return A;
    });
    expect(alt, 'kapı katının resmi çizildi').toBeTruthy();
    const yan = Object.entries(alt).filter(([x]) => Math.abs(x) >= 70 && Math.abs(x) <= 146);      // basamağın iki yanı: duvar ve kaide
    expect(yan.length).toBeGreaterThan(70);
    expect(yan.filter(([, y]) => y > 5 || y < -8), 'kaide yere oturur, altından duvar inmez').toEqual([]);
    expect(alt[0], 'en altta basamak').toBeGreaterThan(Math.max(...yan.map(([, y]) => y)));
});

test('kule havada durmaz: her boyda, her katta, sıçrarken, süzülürken ve çan çalarken duvar görünen yerin dibine dek iner', async ({ page }) => {
    test.slow();                                    // 22 boyda yüzlerce kare: Windows WebKit'te yarım dakika sürer
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    await hazir(page);
    const kotu = [];
    let olculen = 0;
    for (const [w, h] of [[828, 328], [916, 368], [724, 298], [651, 313], [624, 298], [552, 258], [568, 320], [640, 360], [844, 390], [1000, 690], [1334, 676], [1334, 533], [1888, 853], [308, 412], [320, 480], [320, 568], [348, 492], [363, 485], [378, 596], [378, 712], [390, 664], [752, 940]]) {
        await page.setViewportSize({ width: w, height: h });
        const r = await page.evaluate((boy) => {
            yerlesim();
            const D = Sahne.S, V = Sahne.V, tuval = document.getElementById('cv'), g = tuval.getContext('2d'), asil = Sahne.GORSEL.ciz, W = innerWidth, H = innerHeight, kotu = [];
            const pano = document.getElementById('pano').getBoundingClientRect(), k = Math.min(V.k, H / 740, W / 380), o = V.o;
            let n = 0;
            // Aynı an bir kuleyle, bir kulesiz çizilir (önünden geçen Zıp ve Top ikisinde de yok); farkı kulenin boyadığı yerdir. Görünen yerin alt %30'unda her sıra duvar eni kadar dolu olmalı
            const cizdir = (yok) => { Sahne.GORSEL.ciz = function (c, ad) { return yok.test(ad) || asil.apply(this, arguments); }; Sahne.ciz(); Sahne.GORSEL.ciz = asil; };
            const bak = (ne) => {
                const acik = D.kam.final > 0 || D.tam > 0, gorunen = V.dik && !acik ? pano.top + 4 : H, dip = D.kam.final > 0 ? H : Math.min(gorunen, V.taban + D.kam.y * V.k - 2);
                const ust = Math.floor(gorunen * 0.7 * o), boyu = Math.floor(dip * o) - ust, oku = (yok) => { cizdir(yok); return new Uint32Array(g.getImageData(0, ust, tuval.width, boyu).data.buffer); };
                const a = oku(/^(zip|top)_/), b = oku(/^(zip_|top_|kat_|saat_kat|can_kat|kubbe|balkon|pervaz)/);
                let bos = 0;
                for (let y = 0; y < boyu; y++) { let en = 0; for (let i = y * tuval.width, son = i + tuval.width; i < son; i++) if (a[i] !== b[i]) en++; if (en < 190 * k * o) bos++; }
                if (bos) kotu.push(`${boy} ${ne}: ${Math.round(bos / o)} px boş`);
                n++;
            };
            const ilerle = (kare, ne, bitti) => { for (let i = 1; i <= 60 && !bitti(); i++) { Sahne.adim(1 / 30); if (i % kare === 0) bak(ne + ' ' + i); } };
            for (const kat of [0, 1, 2, 3, 4, 7, 11]) { Sahne.basla(kat); if (kat % 3 === 0) bak(kat + '. katta açılış'); D.tam = 0; bak(kat + '. kat'); }
            Sahne.basla(0); D.tam = 0;
            for (const kat of [1, 2, 3]) { Sahne.zipla(kat); ilerle(5, kat + '. kata sıçrarken', () => !D.hareket); }
            Sahne.suzul(0); ilerle(8, 'yere süzülürken', () => !D.hareket);
            Sahne.basla(12); D.tam = 0; Sahne.canCal(); ilerle(3, 'çan çalarken', () => D.kam.final > 0.9);
            Sahne.basla(0);
            return { kotu, n };
        }, `${w}x${h}`);
        kotu.push(...r.kotu); olculen += r.n;
    }
    expect(kotu).toEqual([]);
    expect(olculen).toBeGreaterThan(600);
    expect(hatalar).toEqual([]);
});

for (const [w, h] of [[1334, 676], [1334, 533], [2528, 1208], [1888, 853], [378, 712], [378, 596], [363, 485], [348, 572], [348, 492], [308, 500], [308, 412], [828, 328], [630, 298], [558, 258], [768, 900]]) test(`${w}x${h} boyunda sığar: 201 sorunun hepsi, yanıt kartları, menü ve mola, geniş yazıyla da; yazı ≥ 14 px, düğme ≥ 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await ac(page, { plays: 9, peaks: 8, can: { 1: 3, 2: 2, 3: 1, 4: 3, 5: 3, 6: 2, 7: 3, 8: 1 }, yerler: { 2: { b: 3 }, 8: { b: 9 } } });      // sekiz çanlı, en kalabalık menü
    const denetle = (ne) => page.evaluate((n) => {
        const D = [], W = innerWidth, H = innerHeight;
        for (const e of document.querySelectorAll('button, #soruYazi, #ders, #canAdi, #katYazi, #kartDogru, #kartNeden, #ipucu, h1, h2, .oy-perde.show p, .metin, small, .can b')) {
            const r = e.getBoundingClientRect();
            if (!r.width || getComputedStyle(e).visibility === 'hidden' || !e.checkVisibility()) continue;
            const ad = n + ' ' + (e.id || e.className || e.tagName);
            if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) D.push(ad + ' taşıyor ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
            if (e.tagName === 'BUTTON' && (r.width < 43.9 || r.height < 43.9)) D.push(ad + ' küçük ' + Math.round(r.width) + 'x' + Math.round(r.height));
            if (parseFloat(getComputedStyle(e).fontSize) < 13.9) D.push(ad + ' yazı ' + getComputedStyle(e).fontSize);
            if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) D.push(ad + ' kutusundan taşıyor: ' + e.textContent);
        }
        const kutu = (id) => document.getElementById(id).getBoundingClientRect();
        if (document.body.dataset.ekran === 'game') {
            const s = kutu('soruYazi'), c = document.getElementById('kart').hidden ? kutu('siklar') : kutu('kart');
            if (s.bottom > c.top + 1) D.push(n + ' soru şıkların üstüne biniyor: ' + document.getElementById('soruYazi').textContent);
        }
        return D;
    }, ne);
    const boy = `${w}x${h}`;
    // Linux ve Android aynı yazıyı %2-5 geniş çizer: her ölçüm bir de aralığı açılmış yazıyla
    const genis = (acik) => page.evaluate((a) => { let s = document.getElementById('genisYazi'); if (!s) { s = document.createElement('style'); s.id = 'genisYazi'; s.textContent = '*{letter-spacing:.02em !important}'; document.head.append(s); } s.disabled = !a; yerlesim(); }, acik);
    expect(await denetle(boy + ' menü')).toEqual([]);
    await genis(true);
    expect(await denetle(boy + ' geniş menü')).toEqual([]);
    await genis(false);
    await page.locator('.can[data-c="2"]').click();
    await hazir(page);
    expect(await denetle(boy + ' soru')).toEqual([]);
    const sorular = (ne) => page.evaluate((n) => {
        const kotu = [], pano = document.getElementById('pano'), kart = document.getElementById('kart'), cevap = document.getElementById('cevap');
        for (const q of BKSorular.SORULAR) {
            Object.assign(G.soru, { d: q.d, s: q.s, n: q.n, siklar: [q.o[2], q.o[0], q.o[1], q.o[3]], dogru: 1, kapali: [] });
            soruYaz();
            const tas = () => pano.scrollHeight > pano.clientHeight + 1 || cevap.scrollHeight > cevap.clientHeight + 1;
            if (tas()) kotu.push(n + ' ' + q.id);
            for (const d of document.querySelectorAll('.sik')) { const r = d.getBoundingClientRect(); if (r.height < 43.9 || r.width < 43.9) kotu.push(`${n} şık küçük ${q.id} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`); }      // giriş hareketi sürerken de ≥ 44
            for (const m of document.querySelectorAll('.metin')) if (m.scrollWidth > m.clientWidth + 1) kotu.push(n + ' şık ' + m.textContent);
            const s = document.getElementById('soruYazi').getBoundingClientRect(), k = document.getElementById('siklar').getBoundingClientRect(), y = document.getElementById('yardimlar').getBoundingClientRect(), p = pano.getBoundingClientRect();
            if (s.bottom > k.top + 1 || k.bottom > y.top + 1 || y.bottom > p.bottom) kotu.push(n + ' üst üste ' + q.id);
            document.getElementById('kartYanit').textContent = q.o[0]; document.getElementById('kartNeden').textContent = q.n;
            kart.hidden = false; pano.classList.add('kartli'); sigdir();
            if (kart.scrollHeight > kart.clientHeight + 1 || kart.scrollWidth > kart.clientWidth + 1) kotu.push(n + ' kart ' + q.id);
        }
        soruYaz(); G.kilit = 0;
        return kotu;
    }, ne);
    expect(await sorular(boy)).toEqual([]);
    await genis(true);
    expect(await sorular(boy + ' geniş')).toEqual([]);
    await genis(false);
    await page.keyboard.press('p');
    expect(await denetle(boy + ' mola')).toEqual([]);
    await genis(true);
    expect(await denetle(boy + ' geniş mola')).toEqual([]);
    await page.keyboard.press('p');
});

test('ara boylar: üst çubuk, saat göstergesi ve pano yazıları birbirine binmez; menü sığar, komşu çanların yıldızları ayrı durur', async ({ page }) => {
    await ac(page, { plays: 9, peaks: 8, can: { 1: 3, 2: 2, 3: 1, 4: 3, 5: 3, 6: 2, 7: 3, 8: 1 } });
    const kotu = [], YER = { 1: { b: 3 }, 6: { b: 9 }, 8: { b: 6 } };
    for (const w of [300, 344, 412, 480, 560, 640, 655, 740, 800, 932, 1024, 1280, 1700, 2200]) for (const h of [250, 300, 360, 420, 470, 520, 640, 768, 1000, 1300]) {
        if (w / h > 3.2 || h / w > 2.6 || (h < 480 && w > h * 1.05 ? w < 480 : h < 430)) continue;       // sitede görülmeyen oranlar
        await page.setViewportSize({ width: w, height: h });
        kotu.push(...await page.evaluate(([boy, YER]) => {
            const D = [], W = innerWidth, H = innerHeight, bin = (a, b) => a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            const yazi = (id) => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); return r.getBoundingClientRect(); };
            // Menü: sekiz çan ve yedi çan, bir de %2 geniş yazıyla (Linux ve Android aynı yazıyı daha geniş çizer)
            const m = document.getElementById('menuKutu'), genis = document.createElement('style');
            genis.textContent = 'body * { letter-spacing: .02em !important; }';
            for (const [can, gen] of [[8, 0], [8, 1], [7, 1]]) {
                if (gen) document.head.append(genis);
                S.can = Object.fromEntries(Array.from({ length: can }, (_, i) => [i + 1, 1 + i % 3])); S.yerler = Object.assign({}, YER);
                if (can < 8) { delete S.can[7]; delete S.yerler[8]; }
                menuAc();
                const r = m.getBoundingClientRect(), n = `${boy} ${can} çan${gen ? ' geniş yazı' : ''}`;
                if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1 || m.scrollHeight > m.clientHeight + 1) D.push(n + ' menü taşıyor');
                const C = [...document.querySelectorAll('.can')].map((c) => {
                    const y = c.querySelectorAll('.yildizlar img'), a = document.createRange(), s = c.querySelector('.yerSaat'), k = c.getBoundingClientRect(), i = y[0].getBoundingClientRect();
                    a.selectNodeContents(c.querySelector('b'));
                    const ad = a.getBoundingClientRect();
                    if (k.width < 43.9 || k.height < 43.9) D.push(`${n} ${c.dataset.c}. çan küçük ${k.width.toFixed(1)}`);
                    if (ad.left < k.left + 2.5 || ad.right > k.right - 2.5) D.push(`${n} ${c.textContent} yazısı çerçevesine değiyor`);
                    if (i.width < 12) D.push(`${n} yıldız ${i.width.toFixed(1)} px`);
                    if (s) { const q = s.getBoundingClientRect(); if (q.right > k.right + 1 || q.top < k.top - 1 || q.bottom > ad.top + 1) D.push(`${n} ${c.dataset.c}. çanın saati taşıyor`); }
                    return { sol: i.left, sag: y[2].getBoundingClientRect().right, ust: i.top };
                });
                C.slice(1).forEach((c, i) => { if (Math.abs(c.ust - C[i].ust) < 8 && c.sol - C[i].sag < 4) D.push(`${n} yıldızlar arası ${(c.sol - C[i].sag).toFixed(1)} px`); });
            }
            genis.remove(); S.yerler = {};
            tirman(6); T.kat = 10; T.soru.d = 'hay'; soruYaz(); yerlesim();
            const o = Object.fromEntries(['bMenu', 'bMola', 'semsiyeler', 'kadran'].map((id) => [id, document.getElementById(id).getBoundingClientRect()]).concat(['canAdi', 'ders', 'katYazi', 'soruYazi'].map((id) => [id, yazi(id)]))), ad = Object.keys(o);
            ad.forEach((a, i) => { for (const b of ad.slice(i + 1)) if (bin(o[a], o[b])) D.push(`${boy} ${a} × ${b}`); if (o[a].left < -1 || o[a].top < -1 || o[a].right > W + 1 || o[a].bottom > H + 1) D.push(`${boy} ${a} dışarıda`); });
            return D;
        }, [`${w}x${h}`, YER]));
    }
    expect(kotu).toEqual([]);
});

test('küçük yazıların karşıtlığı ≥ 4,5; büyük yazı ve düğmelerde ≥ 3', async ({ page }) => {
    await ac(page, { plays: 3, peaks: 0 });
    await page.keyboard.press('Enter');
    await hazir(page);
    const K = await page.evaluate(() => {
        const say = (r) => r.match(/[\d.]+/g).slice(0, 3).map(Number), isik = (r) => { const [a, b, c] = say(r).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * b + 0.0722 * c; }, oran = (a, b) => { const [x, y] = [isik(a), isik(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        const yazi = (s) => getComputedStyle(document.querySelector(s)).color, D = {};
        for (const s of ['#ders', '#canAdi', '#katYazi', '#soruYazi', '#menuSoz', '#ipucu', '#kartNeden', '#kartDogru small', '#kartYanit', '#molaMenu', '.oy-baslik', '#ad']) D[s] = oran(yazi(s), 'rgb(255, 243, 220)');
        D['#bPlay'] = oran('rgb(255,255,255)', 'rgb(217,100,31)'); D['.yardim'] = oran('rgb(255,255,255)', 'rgb(47,138,117)'); D['.no'] = oran(yazi('.no'), 'rgb(247,227,196)');
        return D;
    });
    for (const [s, o] of Object.entries(K)) expect(o, s + ' karşıtlığı').toBeGreaterThanOrEqual(['#bPlay', '.yardim', '.oy-baslik', '#ad'].includes(s) ? 3 : 4.5);
});

test('ilk balkona varmadan şemsiyeler bitince kart nedenini söyler: "Şemsiyeler bitti!" ve solmuş beş şemsiye; Enter baştan başlatır', async ({ page }) => {
    for (const [w, h] of [[378, 596], [558, 258]]) {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        await page.locator('#bPlay').click();
        for (let n = 1; n <= 5; n++) { await hazir(page); await yanlisBil(page); await page.locator('#bDevam').click(); }
        await expect(page.locator('#ara')).toHaveClass(/show/);
        await expect(page.locator('#araBas')).toHaveText('Şemsiyeler bitti!');
        await expect(page.locator('#araYazi')).toHaveText('Haydi yeniden!');
        await expect(page.locator('#ara .kartResim'), 'sağlam şemsiye resmi yok').toBeHidden();
        await expect(page.locator('#araSemsiyeler img')).toHaveCount(5);
        expect(await page.evaluate(() => {
            const k = document.querySelector('#ara .oy-kart').getBoundingClientRect(), K = [];
            for (const e of document.querySelectorAll('#ara img, #ara h2, #ara p, #ara button')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < k.left || r.right > k.right || r.top < k.top || r.bottom > k.bottom || r.bottom > innerHeight)) K.push(e.id || e.tagName); }
            for (const e of document.querySelectorAll('#araSemsiyeler img')) if (!(e.getBoundingClientRect().width > 20) || !/grayscale/.test(getComputedStyle(e).filter)) K.push('şemsiye solmuş görünmüyor');
            return K;
        })).toEqual([]);
        await page.keyboard.press('Enter');
        await hazir(page);
        await expect(page.locator('#ara')).not.toHaveClass(/show/);
        await expect(page.locator('#semsiyeler .semsiye:not(.bitti)')).toHaveCount(5);
        expect(hatalar).toEqual([]);
        await page.evaluate(() => localStorage.clear());
    }
});

// Linux'un kendi geniş çizimi bu payların üstüne biner: 308x500'deki .07, orada da .03'ün sığdığını bu bilgisayarda gösterir
for (const [w, h, ...paylar] of [[558, 258, 0.02, 0.03, 0.05], [308, 500, 0.02, 0.03, 0.05, 0.07], [630, 298, 0.03], [308, 412, 0.03], [348, 492, 0.03], [378, 712, 0.03]]) test(`${w}x${h} telefonda 201 sorunun şıkları geniş çizen aygıtta da (Linux, Android; .03em) panoya sığar`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await ac(page, { plays: 9, peaks: 1, can: { 1: 3 } });
    await page.addStyleTag({ content: '.pay * { letter-spacing: var(--payi) !important; }' });
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await page.evaluate(async (paylar) => {
        await document.fonts.ready;
        const K = [], pano = document.getElementById('pano'), cevap = document.getElementById('cevap'), q = (id) => document.getElementById(id).getBoundingClientRect();
        document.documentElement.classList.add('pay');
        for (const pay of paylar) {
            document.documentElement.style.setProperty('--payi', pay + 'em'); yerlesim();
            for (const s of BKSorular.SORULAR) {
                Object.assign(G.soru, { d: s.d, s: s.s, n: s.n, siklar: [s.o[2], s.o[0], s.o[1], s.o[3]], dogru: 1, kapali: [] });
                soruYaz();
                const ne = `${pay} ${s.id}`;
                if (pano.scrollHeight > pano.clientHeight + 1 || cevap.scrollHeight > cevap.clientHeight + 1) K.push(ne + ' pano taşıyor');
                for (const m of document.querySelectorAll('.metin')) if (m.scrollWidth > m.clientWidth + 1) K.push(`${ne} ${m.textContent}`);
                if (q('soruYazi').bottom > q('siklar').top + 1 || q('siklar').bottom > q('yardimlar').top + 1 || q('yardimlar').bottom > q('pano').bottom) K.push(ne + ' üst üste');
            }
        }
        return K.slice(0, 10);
    }, paylar)).toEqual([]);
});
