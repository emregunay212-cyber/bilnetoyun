// Bilgi Takımı (İzci Kampı): doğru tahta EKRANDAKİ yazıdan bulunur (banka, sözlük, işlemin kendisi); klavye, fare ve dokunmayla yapı kurma,
// takım seçimi, yanlış kartı ve ipler, kazanç anında kayıt, eski kayıt, mola, resimsiz oyun, her boyda sığma. Kurallar: bilgi-takimi-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { BANKA, SOZCUKLER } = require('../games/bilgi-takimi/js/sorular.js');
const { BOLUMLER, ARKADASLAR } = require('../games/bilgi-takimi/js/bolumler.js');

/* global G, T, M, Sahne, zaman, soruYaz, sigdir, basla, menuAc, kutla, balon, takimYaz, yerlesim, ustYaz, BTMotor, BTSorular, EduKit, kisilerYaz */
const KAYIT = 'bilgitakimi_save', IST = 'bilgitakimi_stats', HEPSI = ARKADASLAR.map((a) => a.id);
async function ac(page, kayit, ist) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.addInitScript((v) => { for (const [k, x] of v) if (x && !localStorage.getItem(k)) localStorage.setItem(k, x); }, [[KAYIT, kayit && JSON.stringify(kayit)], [IST, ist && JSON.stringify(ist)]]);
    await page.goto('/games/bilgi-takimi/index.html');
    await expect(page.locator('.yapi')).toHaveCount(5);
    return hatalar;
}
test.describe.configure({ timeout: 60000 });       // Windows WebKit yazılımla çizer: uzun oyun orada daha yavaş

/** Oyun saatini sarar (sahne ve bekleyen işler birlikte ilerler) */
const sar = (page, sn) => page.evaluate((s) => { for (let i = 0; i < s * 20; i++) zaman(1 / 20); }, sn);
const oku = (page, k) => page.evaluate((a) => JSON.parse(localStorage.getItem(a)), k);
const kuyruk = async (page) => (await oku(page, 'bilnet_score_queue')) || [];
const kampli = (biten, takim, chars) => ({ chars: chars || HEPSI.slice(0, 1 + biten), questsDone: biten, kamp: { yildiz: Object.fromEntries(Array.from({ length: biten }, (_, i) => [i + 1, 2])), takim, gorulen: [], senlik: biten === 10 } });

const kesir = (s) => { const [a, b] = s.split('/').map(Number); return b ? a / b : a; };
function dogruYanit(s, siklar) {
    const q = BANKA.find((x) => x.s === s && x.o.every((o) => siklar.includes(o)));       // aynı cümleyi soran birkaç soru var: şıklarıyla birlikte ayrılır
    if (q) return q.o[0];
    let m = s.match(/^“(.+)” Türkçede ne demektir\?$/);
    if (m) return SOZCUKLER.find((w) => w[0] === m[1])[1];
    m = s.match(/^“(.+)” İngilizcede nasıl söylenir\?$/);
    if (m) return SOZCUKLER.find((w) => w[1] === m[1])[0];
    const p = s.replace(' = ?', '').replace(' kesrinin en sade hâli hangisidir?', '').split(' '), u = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };
    let v = kesir(p[0]);
    for (let i = 1; i < p.length; i += 2) v = u[p[i]](v, kesir(p[i + 1]));
    return siklar.find((x) => Math.abs(kesir(x) - v) < 1e-9);
}
async function bak(page) {
    const s = await page.locator('#soruYazi').textContent(), siklar = await page.locator('.tahta .metin').allTextContents(), y = dogruYanit(s, siklar);
    expect(siklar.filter((x) => x === y), `tek doğru: ${s} → ${siklar}`).toHaveLength(1);
    return { s, y, kim: s + y, dogru: siklar.indexOf(y), yanlis: siklar.findIndex((m) => m !== y) };
}
const hazir = async (page) => { await expect.poll(async () => { await sar(page, 0.3); return page.evaluate(() => (G.kilit > 0 ? 'kilitli' : G.state)); }).toBe('soru'); };
const parca = (page) => page.locator('#parcaYazi').textContent();
const tus = (page) => (i) => page.keyboard.press(String(i + 1));
async function bil(page, bas = tus(page)) { await hazir(page); const b = await bak(page); await bas(b.dogru); return b; }
async function bilme(page, bas = tus(page)) { await hazir(page); const b = await bak(page); await bas(b.yanlis); await sar(page, 1.1); return b; }
const kalan = (page) => page.evaluate(() => T.durum !== 'bitti');                // parçalar tamamken dönen soru bekliyor olabilir
/** Açık yapıyı doğru yanıtlarla bitirir (kutlama başlamadan durur) */
async function kur(page, bas) { for (let n = 0; n < 60 && await kalan(page); n++) await bil(page, bas); }

test('ilk oyun yalnız klavyeyle: Enter başlatır, ilk iki soruda tek satır söz, çit kurulur; kazanç o anda bir kez yazılır, köprü kendi başlar', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('#playAd')).toHaveText('Başla: Çit');
    await expect(page.locator('#takimSay')).toHaveText('1/10');
    await expect(page.locator('.yapi.kapali')).toHaveCount(4);
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-game')).toHaveClass(/show/);
    await expect(page.locator('#yapiAd')).toHaveText('Çit');
    const sorulan = new Set();
    let n = 0;
    while (await kalan(page)) {
        await hazir(page);
        await expect(page.locator('#balon'), `${n + 1}. soruda söz`).toBeVisible({ visible: n < 2 });
        if (!n) await expect(page.locator('#balon')).toHaveText('Doğru tahtaya dokun, Aslı taşısın!');
        await expect(page.locator('#bTakim')).toBeHidden();
        await expect(page.locator('#oneri')).toBeHidden();
        const once = await page.evaluate(() => T.ok), ders = await page.locator('#ders').textContent(), b = await bil(page);
        expect(sorulan.has(b.kim), 'soru yinelenmez').toBe(false);
        sorulan.add(b.kim);
        await page.keyboard.press(String(b.dogru + 1));                          // ikinci basış sayılmaz
        await expect(page.locator('.tahta.dogru')).toHaveCount(1);
        expect(await page.evaluate(() => T.ok)).toBe(Math.min(9, once + (ders === 'Matematik' ? 2 : 1)));
        n++;
    }
    // Kutlama başlamadan yazılmış
    const k = await oku(page, KAYIT);
    expect(k).toMatchObject({ chars: ['asli', 'defne'], questsDone: 1, xp: 40, kamp: { yildiz: { 1: 3 }, takim: ['asli', 'defne'] } });
    expect(await oku(page, IST)).toMatchObject({ quests: 1, correct: n, wrong: 0, seasonsCompleted: 0 });
    expect(await kuyruk(page)).toMatchObject([{ gameId: 'bilgi-takimi', score: k.score, tier: 1, stats: { correct: n, wrong: 0, quest: 'Çit' } }]);
    expect(k.score).toBeGreaterThanOrEqual(200);
    expect(k.score).toBeLessThanOrEqual(330);
    await sar(page, 1.6);
    await expect(page.locator('#seritBas')).toHaveText('Çit hazır!');
    await expect(page.locator('#seritYazi')).toHaveText('Panda Defne takıma katıldı! Türkçeyi iyi bilir.');
    await expect(page.locator('#seritYildiz img:not(.bosY)')).toHaveCount(3);
    await sar(page, 3.6);
    await hazir(page);
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    await expect(page.locator('#yapiAd')).toHaveText('Köprü');
    await expect(page.locator('.dost')).toHaveCount(2);
    expect(await parca(page)).toBe('0/9');
    expect(await kuyruk(page)).toHaveLength(1);
    expect(hatalar).toEqual([]);
});

test('fareyle: yanlışta doğrusu ve nedeni yazar, 0,8 sn geçilmez, ip gider, soru döner; ipler bitince baştan denenir', async ({ page }) => {
    const hatalar = await ac(page, kampli(2, ['asli', 'defne', 'burak']));
    const tik = (i) => page.locator('.tahta').nth(i).click();
    await expect(page.locator('#playAd')).toHaveText('Sürdür: Çadırlar');
    await page.locator('#bPlay').click();
    if (await page.evaluate(() => 'AudioContext' in window)) await expect.poll(() => page.evaluate(() => EduKit.audio.context().state), 'ses tıklayınca açılır').toBe('running');      // Windows WebKit derlemesinde Web Audio yok
    await expect(page.locator('#ipler img:not(.bitti)')).toHaveCount(3);
    const b = await bilme(page, tik), q = BANKA.find((x) => x.s === b.s && x.o[0] === b.y);
    await expect(page.locator('#kart')).toBeVisible();
    await expect(page.locator('#soruYazi'), 'soru kartın üstünde durur').toHaveText(b.s);
    await expect(page.locator('#kartYanit')).toHaveText(b.y);
    await expect(page.locator('#kartNeden')).toHaveText(q.n);
    await expect(page.locator('#ipler img:not(.bitti)')).toHaveCount(2);
    expect(await parca(page), 'yanlışta parça gitmez').toBe('0/9');
    await page.evaluate(() => { G.kilit = 0.8; devamDene(); function devamDene() { document.getElementById('bDevam').click(); } });
    await expect(page.locator('#kart'), 'ilk 0,8 saniye').toBeVisible();
    await sar(page, 0.9);
    await page.locator('#bDevam').click();
    await expect(page.locator('#kart')).toBeHidden();
    // iki soru sonra aynı soru, doğru yapılınca bir daha gelmez
    for (let i = 0; i < 2; i++) expect((await bil(page, tik)).kim).not.toBe(b.kim);
    expect((await bil(page, tik)).kim, 'yanlış yapılan soru döner').toBe(b.kim);
    for (let i = 0; i < 2; i++) { expect((await bilme(page, tik)).kim).not.toBe(b.kim); await sar(page, 0.9); await page.locator('#bDevam').click(); }
    await bilme(page, tik);
    await expect(page.locator('#ipBitti')).toHaveClass(/show/);
    await expect(page.locator('#ipListe li')).toHaveCount(3);
    expect(await page.locator('#ipBitti button').allTextContents().then((m) => m.map((t) => t.trim()))).toEqual(['Bir daha dene', 'Menü']);
    expect((await oku(page, KAYIT)).kamp.yildiz, 'kamptaki hiçbir şey gitmez').toEqual({ 1: 2, 2: 2 });
    expect(await kuyruk(page)).toEqual([]);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await parca(page)).toBe('0/9');
    await expect(page.locator('#ipler img:not(.bitti)')).toHaveCount(3);
    expect(hatalar).toEqual([]);
});

test('son kontrol: parçalar tamamken dönen soru varsa önce o sorulur, parça eklemez, doğru yapılınca yapı biter', async ({ page }) => {
    const hatalar = await ac(page, kampli(1, ['asli', 'defne']));
    await page.keyboard.press('Enter');
    while (await page.evaluate(() => T.b.parca - T.ok > 1)) await bil(page);
    // Son parçadan hemen önce yanlış: soru en erken iki soru sonra döner, parçalar o arada tamamlanır
    const b = await bilme(page);
    await sar(page, 0.9); await page.keyboard.press('Enter');
    let gordu = false, n = 0;
    for (; n < 12 && await kalan(page); n++) {
        await hazir(page);
        if (await page.evaluate(() => T.ok >= T.b.parca)) { if (!gordu) await expect(page.locator('#balon')).toHaveText('Son kontrol: ipleri sıkıştıralım.'); gordu = true; expect((await bak(page)).kim).toBe(b.kim); expect(await parca(page)).toBe('9/9'); }
        await bil(page);
    }
    expect(gordu, 'son kontrol yaşandı').toBe(true);
    await sar(page, 1.6);
    await expect(page.locator('#seritBas')).toHaveText('Köprü hazır!');
    await expect(page.locator('#seritYildiz img:not(.bosY)')).toHaveCount(3);          // 3 yıldız: en çok 1 yanlış
    expect(hatalar).toEqual([]);
});

test('takım: dersi bilen iki parça taşır, taşıyan dinlenir; öneri takıma alır; Takım kartı ilk yanıttan sonra kapanır', async ({ page }) => {
    const hatalar = await ac(page, kampli(3, ['asli', 'defne', 'burak']));
    await page.keyboard.press('Enter');
    await hazir(page);
    await expect(page.locator('#yapiAd')).toHaveText('Flamalar');
    // Flamalar İngilizce ve Matematik sorar; takımda İngilizce bilen yok
    await expect(page.locator('#oneri')).toHaveText('Lina İngilizceyi iyi bilir. Gelsin');
    await page.locator('#oneri').click();
    await expect(page.locator('#oneri')).toBeHidden();
    expect(await page.locator('.dost .ad').allTextContents()).toEqual(['Aslı', 'Burak', 'Lina']);
    // Takım kartı
    await page.keyboard.press('t');
    await expect(page.locator('#takimKart')).toHaveClass(/show/);
    await expect(page.locator('#takimYazi')).toHaveText('Flamalar: İngilizce, Matematik. En çok üç arkadaş seç.');
    await expect(page.locator('.kisi.yok')).toHaveCount(6);
    await expect(page.locator('.kisi.bilir')).toHaveCount(2);
    await page.locator('.kisi[data-id="defne"]').click();
    await expect(page.locator('#takimYazi')).toContainText('Takım dolu');
    await page.locator('.kisi[data-id="burak"]').click();
    await page.locator('.kisi[data-id="defne"]').click();
    await expect(page.locator('.kisi.takimda')).toHaveCount(3);
    await page.keyboard.press('Escape');
    expect(await page.locator('.dost .ad').allTextContents()).toEqual(['Aslı', 'Lina', 'Defne']);
    expect((await oku(page, KAYIT)).kamp.takim).toEqual(['asli', 'lina', 'defne']);
    // Usta seçimi
    await hazir(page);
    const usta = async () => page.locator('.dost:has(.iki)').first(), ders = await page.locator('#ders').textContent();
    await expect(page.locator('.dost:has(.iki)')).toHaveAttribute('data-id', ders === 'İngilizce' ? 'lina' : 'asli');
    await expect(page.locator('#sirada b')).toHaveCount(2);
    const id = await (await usta()).getAttribute('data-id');
    await (await usta()).click();
    await expect(page.locator('.dost.on')).toHaveAttribute('data-id', id);
    await bil(page);
    await expect(page.locator('.dost .iki'), 'yanıttan sonra rozet kalkar').toHaveCount(0);
    expect(await page.evaluate(() => T.ok)).toBe(2);
    await hazir(page);
    await expect(page.locator(`.dost[data-id="${id}"] .ad`)).toHaveText('dinleniyor');
    const no = await page.locator('.dost').evaluateAll((d, k) => d.findIndex((x) => x.dataset.id === k), id);
    await page.keyboard.press('qwe'[no]);
    await expect(page.locator('#balon')).toContainText('şimdi dinleniyor');
    await expect(page.locator('.dost.on')).not.toHaveAttribute('data-id', id);
    // Usta olmayanı klavyeyle gönder: bir parça
    const sec = await page.evaluate(() => T.takim.findIndex((k) => T.din[k] === 0 && !M.usta(k, T.soru.d)));
    if (sec >= 0) { await page.keyboard.press('qwe'[sec]); await expect(page.locator('.dost').nth(sec)).toHaveClass(/on/); await bil(page); expect(await page.evaluate(() => T.ok)).toBe(3); await hazir(page); }
    await page.locator('#bTakim').click();
    await expect(page.locator('#balon')).toHaveText('Takımı sonraki yapıda değiştirebilirsin.');
    await expect(page.locator('#takimKart')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('arkadaş seçmeyi öğreten söz: çocuk seçene ya da yanıtlayana dek durur, seçmediyse bir kez daha çıkar, seçince bir daha çıkmaz', async ({ page }) => {
    const hatalar = await ac(page, kampli(1, ['asli', 'defne'])), soz = page.locator('#balon'), OGRET = /^(Defne Türkçeyi|Burak Fen dersini) iyi bilir\.\s+Ona dokun, iki parça taşısın!$/;
    // Köprü: "2 parça" rozeti ilk kez görünür, ikisi de anlatılır
    for (const [d, metin] of [['tr', 'Defne Türkçeyi iyi bilir. Ona dokun, iki parça taşısın!'], ['mat', 'Aslı Matematiği iyi bilir. İki parça taşır!']]) {
        await page.evaluate((k) => { do basla(2); while (T.soru.d !== k); }, d);
        await expect(soz).toHaveText(metin);
        await expect(page.locator('.dost.ogret')).toHaveCount(d === 'tr' ? 1 : 0);
        await sar(page, 12);
        await expect(soz, 'on iki saniye sonra da duruyor').toHaveText(metin);
        await expect(page.locator('.dost .iki')).toHaveCount(1);
    }
    // Çadırlar: ilk soruda dersi bilen hiçbir zaman önde değildir
    await page.evaluate((k) => { S_(k); function S_(x) { G.S.kamp.yildiz[2] = 3; G.S.chars.push(x); G.S.kamp.takim.push(x); basla(3); } }, 'burak');
    await hazir(page);
    await expect(soz).toHaveText(OGRET);
    await expect(page.locator('.dost.ogret .iki')).toHaveCount(1);
    await page.evaluate(() => { balon('Kısa söz', 1); });
    await expect(soz).toHaveText('Kısa söz');
    await sar(page, 1.2);
    await expect(soz, 'araya giren kısa sözden sonra geri gelir').toHaveText(OGRET);
    // Seçmeden yanıtlar: söz gider; sıradaki soruda dersi bilen yine önde değilse bir kez daha çıkar, üçüncüde çıkmaz
    for (const [ders, metin] of [['fen', 'Burak Fen dersini iyi bilir. Ona dokun, iki parça taşısın!'], ['mat', '']]) {
        await bil(page);
        await expect(soz, 'yanıt verince gider').toBeHidden();
        await page.evaluate((d) => { T.kuyruk[0] = { d, q: null }; }, ders);
        await hazir(page);
        await expect(page.locator('.dost .iki')).toHaveCount(1);
        await expect(page.locator('.dost.on .iki')).toHaveCount(0);
        if (metin) await expect(soz).toHaveText(metin); else await expect(soz).toBeHidden();
        await expect(page.locator('.dost.ogret')).toHaveCount(metin ? 1 : 0);
    }
    await page.evaluate(() => { basla(3); });
    await hazir(page);
    await expect(soz).toHaveText(OGRET);
    const id = await page.locator('.dost.ogret').getAttribute('data-id');
    await page.locator('.dost.ogret').click();
    await expect(page.locator('.dost.on')).toHaveAttribute('data-id', id);
    await expect(soz).toHaveText('Harika! Şimdi doğru tahtaya dokun.');
    await expect(page.locator('.dost.ogret')).toHaveCount(0);
    expect((await oku(page, KAYIT)).kamp.secti).toBe(true);
    await sar(page, 3);
    for (let n = 0; n < 5; n++) { await expect(soz).toBeHidden(); await bil(page); if (!await kalan(page)) break; await hazir(page); }
    await page.reload();
    await page.evaluate(() => { menuAc(2); });
    await page.evaluate(() => { do basla(2); while (T.soru.d !== 'tr'); });
    await expect(soz, 'öğrenen çocuğa bir daha söylenmez').toBeHidden();
    expect(hatalar).toEqual([]);
});

test('eski kayıt: kimse eksilmez, alanlar kalır, borçlu üye bir kez gelir; bozuk kayıt oyunu durdurmaz', async ({ page, browser, baseURL }) => {
    const eski = { energy: 3, energyDay: '2026-12-1', xp: 460, score: 1500, chars: ['asli', 'max', 'burak', 'selin'], questsDone: 23, daily: [{ tip: 'fast' }], dailyDay: 'x', seasonKey: '2026-12', seasonDone: [1, 2] };
    const hatalar = await ac(page, eski, { quests: 23, correct: 90, wrong: 9, seasonsCompleted: 1 });
    await expect(page.locator('#balon')).toContainText('Takımın kampa geldi!');
    await expect(page.locator('#takimSay')).toHaveText('5/10');
    const k = await oku(page, KAYIT);
    expect(k).toMatchObject({ energy: 3, energyDay: '2026-12-1', xp: 460, score: 1500, questsDone: 23, daily: [{ tip: 'fast' }], seasonDone: [1, 2] });
    for (const id of eski.chars) expect(k.chars).toContain(id);
    await page.reload();
    await expect(page.locator('#takimSay')).toHaveText('5/10');
    await expect(page.locator('#balon')).toBeHidden();
    await page.keyboard.press('Enter');
    await kur(page);
    const son = await oku(page, KAYIT);
    expect(son.chars, 'ödül kişi zaten varsa sıradaki gelir').toHaveLength(6);
    expect(son).toMatchObject({ xp: 500, questsDone: 24, energy: 3 });
    expect(await oku(page, IST)).toMatchObject({ quests: 24, seasonsCompleted: 1 });
    expect(hatalar).toEqual([]);
    for (const bozuk of ['{bozuk', '[]', '{"chars":7,"kamp":{"yildiz":4,"takim":["yok"]}}']) {
        const c = await browser.newContext({ baseURL }), p = await c.newPage();
        await p.addInitScript(([a, v]) => { localStorage.setItem(a, v); localStorage.setItem('bilgitakimi_stats', 'x'); }, [KAYIT, bozuk]);
        await p.goto('/games/bilgi-takimi/index.html');
        await expect(p.locator('#playAd')).toHaveText('Başla: Çit');
        await p.keyboard.press('Enter');
        await hazir(p);
        await c.close();
    }
});

test('dokunma: duran parmak engellemez, onun kalkması seçim değildir; menü düğmesinden kayan parmak başlatmaz', async ({ browser, browserName, baseURL }) => {
    const c = await browser.newContext({ baseURL, viewport: { width: 390, height: 712 }, hasTouch: true, ...(browserName === 'chromium' ? { isMobile: true } : {}) }), page = await c.newPage();
    const hatalar = await ac(page, kampli(2, ['asli', 'defne', 'burak']));
    let yolla;                                               // Chromium'da gerçek dokunma (CDP); öteki motorlarda sayfanın aldığı işaretçi olaylarının aynısı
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
            return page.evaluate(([t, i, a, b2]) => { window.hedef = window.hedef || {}; const h = t === 'pointerdown' ? (window.hedef[i] = document.elementFromPoint(a, b2)) : window.hedef[i]; const o = { pointerId: i + 10, clientX: a, clientY: b2, bubbles: true, cancelable: true, pointerType: 'touch' }; h.dispatchEvent(new PointerEvent(t, o)); if (t === 'pointermove' && document.elementFromPoint(a, b2) !== h) h.dispatchEvent(new PointerEvent('pointerleave', o)); }, [{ bas: 'pointerdown', kay: 'pointermove', kalk: 'pointerup' }[tur], id, ...yer.get(id)]);
        };
    }
    const orta = async (l) => { const k = await l.boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
    const oyna = await orta(page.locator('#bPlay'));
    await yolla('bas', 0, ...oyna); await yolla('kay', 0, oyna[0], oyna[1] - 260); await yolla('kalk', 0);
    await expect(page.locator('#screen-menu'), 'kayan parmak başlatmaz').toHaveClass(/show/);
    await yolla('bas', 0, ...oyna); await yolla('kalk', 0);
    await hazir(page);
    await yolla('bas', 1, 40, 150);                          // duran parmak
    const usta = page.locator('.dost:has(.iki)');
    await yolla('bas', 2, ...await orta(usta)); await yolla('kalk', 2);
    await expect(page.locator('.dost.on .iki')).toHaveCount(1);
    const b = await bak(page), tahta = page.locator('.tahta').nth(b.dogru);
    await yolla('bas', 3, ...await orta(tahta)); await yolla('kalk', 3);
    await expect(tahta).toHaveClass(/dogru/);
    await hazir(page);
    expect(await parca(page)).toBe('2/9');
    await yolla('kalk', 1);
    await expect(page.locator('.tahta.dogru, .tahta.yanlis')).toHaveCount(0);
    expect(await page.evaluate(() => G.state)).toBe('soru');
    // Bölümü dokunarak bitir
    await kur(page, async (i) => { await yolla('bas', 5, ...await orta(page.locator('.tahta').nth(i))); await yolla('kalk', 5); });
    expect((await oku(page, KAYIT)).kamp.yildiz[3]).toBe(3);
    expect(hatalar).toEqual([]);
    await c.close();
});

test('mola: P, gizlenen sekme ve düğme; molada saat durur; Tab ve Enter ile yanıt; uzun basma menüsü yok', async ({ page }) => {
    const hatalar = await ac(page, kampli(1, ['asli', 'defne']));
    await page.keyboard.press('Enter');
    await hazir(page);
    let b = await bak(page);
    await page.locator('.tahta').nth(b.dogru).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.tahta.dogru')).toHaveCount(1);
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toHaveClass(/show/);
    await sar(page, 4);
    expect(await page.evaluate(() => G.state), 'molada saat durur').toBe('gecis');
    expect(await page.locator('#mola button').allTextContents().then((m) => m.map((t) => t.trim()))).toEqual(['Devam et', 'Baştan başla', 'Menü']);
    await page.keyboard.press('Enter');
    await expect(page.locator('#mola')).not.toHaveClass(/show/);
    await hazir(page);
    await expect(page.locator('#balon'), 'köprüde dinlenme anlatılır').toContainText('dinleniyor. Şimdi sıra:');
    b = await bilme(page);
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true })));
    await expect(page.locator('#kart'), 'basılı tutulan Enter kartı geçmez').toBeVisible();
    await sar(page, 0.9);
    await page.keyboard.press('Space');
    await expect(page.locator('#kart')).toBeHidden();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#mola')).toHaveClass(/show/);
    expect(await page.evaluate(() => document.getElementById('cv').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
    await page.locator('#molaMenu').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    await expect(page.locator('#playAd')).toHaveText('Sürdür: Köprü');
    // Menü: oklar ve bölge
    await page.locator('#bIleri').click();
    await expect(page.locator('#bolgeAd')).toHaveText('Çam Tepesi');
    await expect(page.locator('.yapi.kapali')).toHaveCount(5);
    await page.locator('.yapi').first().click();
    await expect(page.locator('#balon')).toHaveText('Önce sıradaki yapıyı bitirelim.');
    await page.locator('#bGeri').click();
    await page.locator('.yapi').first().click();
    await expect(page.locator('#playAd')).toHaveText('Yeniden kur');
    expect(hatalar).toEqual([]);
});

test('bütün kamp: on yapı arka arkaya kendiliğinden, her birinde yeni arkadaş; onuncudan sonra Kamp Şenliği; kazanç on kez', async ({ page }) => {
    test.setTimeout(180000);
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    for (const b of BOLUMLER) {
        await hazir(page);
        await expect(page.locator('#yapiAd')).toHaveText(b.ad);
        expect(await page.evaluate(() => Sahne.YAPI[T.b.no].parca.length), `${b.ad}: çizimdeki parça sayısı`).toBe(b.parca);
        // usta varsa onu seçerek
        for (let n = 0; n < 60 && await kalan(page); n++) { await hazir(page); await page.evaluate(() => { const u = M.uygun(T).find((k) => M.usta(k, T.soru.d)); if (u) document.querySelector(`.dost[data-id="${u}"]`).dispatchEvent(new PointerEvent('pointerdown', { pointerId: 4, button: 0, bubbles: true })); }); await bil(page); }
        await sar(page, 1.6);
        await expect(page.locator('#seritBas')).toHaveText(b.biter);
        await expect(page.locator('#sirada'), 'biten yapıda gelmeyecek ders yazmaz').toBeHidden();
        await expect(page.locator('#bTakim'), 'Takım düğmesi kutlamada belirmez').toBeHidden();
        await expect(page.locator('.dost.din')).toHaveCount(0);
        expect(await page.evaluate(() => Sahne.S.kurulu)).toBe(b.parca);
        await sar(page, 3.4);
        await expect(page.locator('#senlik')).toHaveClass(b.no === 10 ? /show/ : /^((?!show).)*$/);
    }
    await expect(page.locator('#senlikYazi')).toContainText('10 arkadaş');
    expect(await oku(page, IST)).toMatchObject({ quests: 10, seasonsCompleted: 1, wrong: 0 });
    expect(await kuyruk(page)).toHaveLength(10);
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
    await expect(page.locator('#takimSay')).toHaveText('10/10');
    await expect(page.locator('#bolgeAd')).toHaveText('Çam Tepesi');
    // Yeniden kurulan yapı yıldızı düşürmez, sıradaki kendi başlar
    await page.locator('#bGeri').click();
    await page.locator('.yapi').first().click();
    await page.keyboard.press('Enter');
    await bilme(page); await sar(page, 0.9); await page.keyboard.press('Enter');
    await bilme(page); await sar(page, 0.9); await page.keyboard.press('Enter');
    await kur(page);
    await sar(page, 5);
    await expect(page.locator('#yapiAd')).toHaveText('Köprü');
    expect((await oku(page, KAYIT)).kamp.yildiz[1]).toBe(3);
    expect(await oku(page, IST)).toMatchObject({ quests: 11, seasonsCompleted: 1 });
    expect(hatalar).toEqual([]);
});

test('resimler inmezse düz şekillerle oynanır, sürekli yeniden istenmez', async ({ page }) => {
    let istek = 0;
    await page.route('**/assets/images/oyun/bilgi-takimi/**', (r) => { istek++; return r.abort(); });
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.goto('/games/bilgi-takimi/index.html');
    await expect(page.locator('.yapi')).toHaveCount(5);
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await page.evaluate(() => { Sahne.ciz(); const c = document.getElementById('cv'), g = c.getContext('2d'), R = new Set(), y = Math.round((Sahne.V.taban - 20 * Sahne.V.k) * Sahne.V.o); for (let x = 0; x < c.width; x += 7) R.add(g.getImageData(x, y, 1, 1).data.join()); return R.size; }), 'tuvalde yapı ve arkadaş var').toBeGreaterThan(3);
    await expect(page.locator('#ipler b'), 'yumak resmi yoksa ip sayısı yazıyla').toBeVisible();
    await expect(page.locator('#ipler b')).toHaveText('3');
    await kur(page);
    await sar(page, 1.6);
    await expect(page.locator('#seritBas')).toHaveText('Çit hazır!');
    const once = istek;
    await page.evaluate(() => { for (let i = 0; i < 120; i++) zaman(1 / 60); });
    expect(istek - once, '120 karede kare başına istek yok').toBeLessThan(12);
    expect(hatalar).toEqual([]);
});

test('hareket azaltılmışsa taşıma ve sekme yok, parça yerinde belirir', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const hatalar = await ac(page, kampli(1, ['asli', 'defne']));
    await page.keyboard.press('Enter');
    await bil(page);
    expect(await page.evaluate(() => [Sahne.S.tasima, Sahne.S.toz.length, Sahne.S.parla.length])).toEqual([null, 0, 0]);
    await hazir(page);
    expect(await parca(page)).not.toBe('0/9');
    expect(hatalar).toEqual([]);
});

/* ── Sığma: bütün banka, sözlük ve üretilen işlemler her boyda; yazı %2 genişken de (Linux ve Android aynı yazıyı daha geniş çizer) ── */
const BOYLAR = [[1346, 680], [1346, 537], [390, 712], [360, 572], [320, 500], [828, 328], [2540, 1212], [768, 936], [640, 298], [552, 258]];
for (const [en, boy] of BOYLAR) {
    test(`sığma ${en}×${boy}: her soru, kart ve şerit taşmadan; düğme en az 44, yazı en az 14 px`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: en, height: boy });
        const hatalar = await ac(page, kampli(9, ['burak', 'defne', 'kerem'], HEPSI.slice(0, 9)));
        await page.evaluate(() => document.fonts.ready);
        for (const aralik of ['0', '.02em']) {
            await page.addStyleTag({ content: `body, body * { letter-spacing: ${aralik} !important; }` });
            await page.evaluate(() => { menuAc(9); });
            expect(await tasanlar(page, '#screen-menu'), 'menü ' + aralik).toEqual([]);
            const sorun = await page.evaluate(() => {
                basla(8);
                const r = Math.random, Q = BTSorular.BANKA.map((q) => ({ ...q })), kotu = [];
                for (const w of BTSorular.SOZCUKLER) for (const y of [0, 1]) Q.push(BTMotor.enSoru(r, w, y));
                for (let i = 0; i < 90; i++) Q.push(BTMotor.matSoru(r, 1 + i % 3));
                // Harflerin satır kutusundan taşan payı (satır aralığı 1,12) taşma değildir; pay bir satırdan küçüktür, fazladan satır yakalanır
                const tasar = (e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 + 0.3 * parseFloat(getComputedStyle(e).fontSize);
                const gor = (id) => document.getElementById(id), icinde = (a, b2, p) => { const x = a.getBoundingClientRect(), y = b2.getBoundingClientRect(); return x.left >= y.left - p && x.right <= y.right + p && x.top >= y.top - p && x.bottom <= y.bottom + p; };
                for (const q of Q) {
                    T.soru = { id: q.id, d: q.d, z: q.z, s: q.s, n: q.n, ham: q, siklar: q.o, dogru: 0 }; T.durum = 'soru';
                    soruYaz();
                    if (tasar(gor('pano')) || tasar(gor('soruYazi')) || !icinde(gor('soruYazi'), gor('soru'), 1)) kotu.push('soru: ' + q.s);
                    for (const d of document.querySelectorAll('.tahta')) { const m = d.querySelector('.metin'), k = d.getBoundingClientRect(); if (!icinde(m, d, -3) || tasar(m)) kotu.push(`tahta: ${m.textContent} (${q.s})`); if (k.height < 44 || k.width < 44 || k.bottom > innerHeight + 0.5) kotu.push('küçük tahta ' + k.height); }
                    if (parseFloat(getComputedStyle(gor('soruYazi')).fontSize) < 16 || parseFloat(getComputedStyle(document.querySelector('.tahta')).fontSize) < 14) kotu.push('küçük yazı');
                    G.state = 'kart'; gor('kartYanit').textContent = q.o[0]; gor('kartNeden').textContent = q.n; gor('kart').hidden = false; gor('pano').classList.add('kartli'); sigdir();
                    if (tasar(gor('kart')) || !icinde(gor('kartYazi'), gor('kart'), 0) || !icinde(gor('bDevam'), gor('kart'), 0)) kotu.push('kart: ' + q.n);
                }
                for (const b of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { G.kazanc = { yildiz: 3, uye: BTBolumler_uye(b) }; kutla(); if (tasar(gor('serit')) || !icinde(gor('seritYazi'), gor('serit'), 0)) kotu.push('şerit: ' + gor('seritYazi').textContent); }
                function BTBolumler_uye(b) { return ['defne', 'burak', 'lina', 'kerem', 'pamuk', 'gulce', 'baykus', 'max', 'selin'][b - 1]; }
                return [...new Set(kotu)].slice(0, 12);
            });
            expect(sorun, 'aralık ' + aralik).toEqual([]);
            await page.evaluate(() => { basla(10); });
            await sar(page, 0.4);
            expect(await tasanlar(page, '#screen-game'), 'oyun ' + aralik).toEqual([]);
            for (const [id, ac_] of [['takimKart', () => { G.takimAcik = true; kisilerYaz(); document.getElementById('takimKart').classList.add('show'); }], ['mola', () => document.getElementById('mola').classList.add('show')], ['ipBitti', () => { const enUzun = BTSorular.BANKA.slice().sort((a, b2) => b2.s.length + b2.o[0].length - a.s.length - a.o[0].length).slice(0, 3); document.getElementById('ipListe').replaceChildren(...enUzun.map((q) => { const l = document.createElement('li'), y = document.createElement('b'); y.textContent = q.o[0]; l.append(q.s, y); return l; })); document.getElementById('ipBitti').classList.add('show'); }]]) {
                await page.evaluate(() => { for (const e of document.querySelectorAll('.oy-perde')) e.classList.remove('show'); G.takimAcik = false; });
                await page.evaluate(ac_);
                expect(await tasanlar(page, '#' + id), id + aralik).toEqual([]);
                for (const d of await page.locator(`#${id} .dugmeler button`).all()) { const k = await d.boundingBox(); expect(k.y >= 0 && k.y + k.height <= boy, `${id}: ${await d.textContent()} kaydırmadan görünür`).toBe(true); }
                if (id !== 'takimKart') continue;
                const k = await page.locator('#takimTamam').boundingBox();
                expect(k.y + k.height, 'Tamam kaydırmadan görünür').toBeLessThanOrEqual(boy);
                // Tamam yapışkandır, liste altından kayar: her kişi odaklanınca Tamam'ın altından çıkar ve dokunulabilir
                expect(await page.evaluate(async () => {
                    const T_ = document.getElementById('takimTamam'), kotu = [];
                    const acik = (e) => { const r = e.getBoundingClientRect(), t = T_.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && h.closest('.kisi') === e && !(r.bottom > t.top + 2 && r.top < t.bottom && r.right > t.left && r.left < t.right); };
                    for (const e of document.querySelectorAll('.kisi')) { e.focus(); let n = 30; while (!acik(e) && n--) await new Promise((r) => requestAnimationFrame(r)); if (!acik(e)) kotu.push(e.textContent); }       // WebKit odağa bir kare sonra kaydırır
                    return kotu;
                }), 'ulaşılamayan kişi').toEqual([]);
            }
        }
        expect(hatalar).toEqual([]);
    });
}

/* ── On yapının onunda: parça sayacı kesilmez, "Sonra" satırı kartta kalır, ad ve rozetler yüze ve birbirine binmez, kimse suda durmaz ── */
for (const [en, boy] of [...BOYLAR, [651, 313], [724, 298], [355, 598]]) {
    test(`üst sıra ve takım ${en}×${boy}: sayaç, sıradaki dersler, adlar ve "2 parça" rozeti yerine sığar`, async ({ page }) => {
        await page.setViewportSize({ width: en, height: boy });
        const hatalar = await ac(page, kampli(10, ['asli', 'defne', 'kerem']));
        await page.evaluate(() => Promise.all([document.fonts.ready, Sahne.ilk]));
        for (const aralik of ['0', '.02em']) {
            await page.addStyleTag({ content: `body, body * { letter-spacing: ${aralik} !important; }` });
            const sorun = await page.evaluate(() => {
                const kotu = [], gor = (id) => document.getElementById(id), kutu = (e) => e.getBoundingClientRect(), yazi = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
                const biner = (a, b2, p = 0) => Math.min(a.right, b2.right) - Math.max(a.left, b2.left) > p && Math.min(a.bottom, b2.bottom) - Math.max(a.top, b2.top) > p;
                const ust = (ad) => {
                    const c = kutu(gor('yapiCip')), y = yazi(gor('parcaYazi')), i = kutu(gor('ipler')), m = kutu(gor('bMola'));
                    if (y.width < 15 || y.left < c.left + 5 || y.right > c.right - 5) kotu.push(`${ad}: sayaç çipten taşıyor ${(y.right - c.right).toFixed(0)}`);
                    if (c.right > i.left || i.right > m.left || c.left < kutu(gor('bMenu')).right) kotu.push(`${ad}: üst sıra üst üste`);
                };
                const takim = (ad) => {
                    const D = [...document.querySelectorAll('.dost')], A = D.map((d) => kutu(d.querySelector('.ad'))), R = [...document.querySelectorAll('.dost .iki')].map(kutu), t = gor('bTakim').hidden || getComputedStyle(gor('bTakim')).visibility === 'hidden' ? null : kutu(gor('bTakim')), o = gor('oneri').hidden ? null : kutu(gor('oneri'));
                    A.forEach((a, i) => { if (a.left < -0.5 || a.right > innerWidth + 0.5) kotu.push(`${ad}: ad ekran dışında`); if (i && biner(A[i - 1], a, 0.5)) kotu.push(`${ad}: adlar üst üste ${(A[i - 1].right - a.left).toFixed(1)}`); if (t && biner(a, t, 0.5)) kotu.push(`${ad}: ad Takım düğmesinin altında`); });
                    R.forEach((r, i) => { if (r.left < -0.5) kotu.push(`${ad}: rozet ekran dışında`); if (i && biner(R[i - 1], r, 0.5)) kotu.push(`${ad}: rozetler üst üste`); if (o && biner(r, o)) kotu.push(`${ad}: öneri rozeti örtüyor`); });
                    for (const d of D) { const r = d.querySelector('.iki'), s = Sahne.S.dostlar[d.dataset.id]; if (r && kutu(r).bottom > s.y - Sahne.tepe(d.dataset.id) * s.k + 1) kotu.push(`${ad}: rozet yüzü örtüyor`); }
                };
                for (const b of BTBolumler_()) {
                    basla(b.no); ust(b.ad);
                    takim(b.ad);
                    for (const ok of [b.parca - 1, b.parca]) { ustYaz(ok); ust(b.ad + ' ' + ok); }
                    ustYaz();
                    const D = [...new Set(b.dersler)], K = gor('soru');
                    for (const x of D) for (const y of D) for (const z of D) {
                        T.soru.d = x; T.kuyruk = [{ d: y }, { d: z }]; soruYaz();
                        const e = gor('ders'), q = yazi(gor('sirada')), k = kutu(K), P = parseFloat(getComputedStyle(K).paddingRight), n = gor('sirada').querySelectorAll('b').length, ad = `${b.ad} ${x}|${y},${z}`;
                        if (q.right > k.right - P + 1 || kutu(e).right > q.left - 3 || q.height > 2 * parseFloat(getComputedStyle(gor('sirada')).fontSize)) kotu.push(`${ad}: sıradaki dersler taşıyor`);
                        if (n < 1 || (n < 2 && innerWidth > 330 && innerWidth !== 552)) kotu.push(`${ad}: ${n} ders yazıyor`);
                    }
                    // biri dinlenirken (en uzun ad etiketi) ve herkes iki parça taşırken
                    G.degisir = false;                      // biri dinleniyorsa ilk yanıt verilmiştir: Takım düğmesi kilitlidir
                    for (const i of [0, 1, 2]) { T.takim.forEach((k, j) => { T.din[k] = i === j ? 1 : 0; }); T.onde = T.takim[(i + 1) % 3]; takimYaz(); yerlesim(); takim(`${b.ad} dinlenen ${i}`); }
                }
                // Köprü: iki kişi kıyıda; üç kişide dereye denk gelenin altında kütük
                const kiyi = (ad, iki) => { for (const k of T.takim) { const d = Sahne.S.dostlar[k], yer = (d.x - Sahne.H.ex) / Sahne.H.k; if (iki ? d.su || Math.abs(yer) < 98 : Math.abs(yer) < 95 && !d.su) kotu.push(`Köprü ${ad}: ${k} suda (${yer.toFixed(0)})`); } };
                basla(2); kiyi('üç kişi', false);
                const C = G.S.chars; G.S.chars = ['asli', 'defne']; G.S.kamp.takim = ['asli', 'defne']; basla(2); kiyi('iki kişi', true); takim('Köprü iki kişi'); G.S.chars = C;
                function BTBolumler_() { return window.BTBolumler.BOLUMLER; }
                return [...new Set(kotu)].slice(0, 14);
            });
            expect(sorun, 'aralık ' + aralik).toEqual([]);
            // Menü: her yapının "Sürdür: …" düğmesi (en uzunu Kamp masası)
            for (const b of BOLUMLER) {
                await page.evaluate((no) => { const y = G.S.kamp.yildiz; G.S.kamp.yildiz = Object.fromEntries(Object.entries(y).filter(([k]) => +k < no)); menuAc(no); G.S.kamp.yildiz = y; }, b.no);
                expect(await tasanlar(page, '#screen-menu'), `menü ${b.ad} ${aralik}`).toEqual([]);
                expect(await page.evaluate((ad) => { const p = document.getElementById('playAd'), o = document.getElementById('bPlay'); return [p.textContent.endsWith(ad), p.offsetHeight < 1.7 * parseFloat(getComputedStyle(p).fontSize), p.getBoundingClientRect().right < o.getBoundingClientRect().right - 8]; }, b.ad), `menüde büyük düğme ${b.ad} ${aralik}`).toEqual([true, true, true]);
            }
        }
        expect(hatalar).toEqual([]);
    });
}
/** Görünen düğme ve yazılar: ekranın içinde, en az 44 px / 14 px, düğmeler üst üste binmez, düğmedeki yazı taşmaz */
function tasanlar(page, kok) {
    return page.evaluate((k) => {
        const kotu = [], K = document.querySelector(k), gorunur = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden', kayan = K.querySelector('.oy-kart');
        const D = [...K.querySelectorAll('button')].filter(gorunur).map((e) => [e, e.getBoundingClientRect()]);
        for (const [e, r] of D) {
            const ad = e.id || e.className + ' ' + e.textContent;
            if (r.width < 43.5 || r.height < 43.5) kotu.push(`küçük: ${ad} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
            if (r.left < -0.5 || r.right > innerWidth + 0.5 || (!kayan && (r.top < -0.5 || r.bottom > innerHeight + 0.5))) kotu.push('ekran dışı: ' + ad);
            if (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('dost')) kotu.push('yazı taşıyor: ' + ad);
        }
        D.forEach(([a, r], i) => D.slice(i + 1).forEach(([b, q]) => { if (b.id !== 'takimTamam' && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) kotu.push(`üst üste: ${a.id || a.className} / ${b.id || b.className}`); }));
        for (const e of K.querySelectorAll('*')) if (gorunur(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14) kotu.push(`küçük yazı: ${e.id || e.className} ${getComputedStyle(e).fontSize}`);
        const u = K.querySelector('#ust'); if (u && (u.scrollWidth > u.clientWidth + 1)) kotu.push('üst sıra taşıyor');
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) kotu.push('sayfa kayıyor');
        return kotu;
    }, kok);
}

test('ekranda emoji ve eski düzenin sözleri yok; yazı karşıtlığı en az 4,5', async ({ page }) => {
    await ac(page, kampli(5, ['asli', 'lina', 'burak']));
    const oran = () => page.evaluate(() => {
        const par = (r) => { const m = r.match(/[\d.]+/g).map(Number); return m; }, isik = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const zemin = (e) => { for (; e; e = e.parentElement) { const s = getComputedStyle(e), g = s.backgroundImage.match(/rgba?\([^)]+\)/g); if (e.classList.contains('tahta')) return [par('rgb(226, 169, 104)')]; if (g) return g.map(par); const c = par(s.backgroundColor); if (c.length < 4 || c[3] > 0.6) return [c]; } return []; };
        const kotu = [];
        for (const e of document.querySelectorAll('body *')) {
            if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden' || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.id === 'ad' || e.closest(':disabled')) continue;
            const y = isik(par(getComputedStyle(e).color));
            for (const z of zemin(e)) { const q = isik(z), o = (Math.max(y, q) + 0.05) / (Math.min(y, q) + 0.05); if (o < 4.5) kotu.push(`${e.id || e.className}: ${e.textContent.trim().slice(0, 20)} ${o.toFixed(2)}`); }
        }
        return [...new Set(kotu)];
    });
    const temiz = async () => { const t = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')); expect(t).not.toMatch(/\p{Extended_Pictographic}/u); expect(t).not.toMatch(/enerji|XP|sezon|günlük/i); };
    expect(await oran()).toEqual([]); await temiz();
    await page.keyboard.press('Enter');
    await hazir(page);
    expect(await oran()).toEqual([]); await temiz();
    await bil(page); await bilme(page);
    expect(await oran()).toEqual([]);
    await page.evaluate(() => { menuAc(6); });
    await page.locator('#bTakimMenu').click();
    expect(await oran()).toEqual([]); await temiz();
});

test('hub içinde: çerçeve görünen alana oturur, klavye odağı oyundadır, sayfa kaymaz', async ({ page }) => {
    const { seedGuest } = require('./helpers/guest-seed');
    await seedGuest(page.context(), ['bilgi-takimi']);
    await page.context().route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());      // canlı veritabanına hiç bağlanılmaz
    await page.goto('/?oyun=bilgi-takimi');
    const cerceve = page.locator('iframe.bt-iframe');
    await expect(cerceve).toBeVisible({ timeout: 20000 });
    const k = await cerceve.boundingBox(), v = page.viewportSize();
    expect(k.y + k.height).toBeLessThanOrEqual(v.height);
    const f = page.frameLocator('iframe.bt-iframe');
    await expect(f.locator('#playAd')).toHaveText('Başla: Çit');
    await expect.poll(async () => { await page.keyboard.press('Enter'); return f.locator('#screen-game').evaluate((e) => e.classList.contains('show')); }, 'Enter hemen başlatır').toBe(true);
});
