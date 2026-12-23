// Kelime Canavarları: öğün akışı (klavye, dokunma, sürükleme), istemsiz dokunuş, yanlışta ikinci şans, büyüme, parti, kayıt, gizli sekme, hub içinde 17 ekranda sığma. Kurallar: kelime-canavarlari-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

// oyun saati kare başına en çok 0,05 sn ilerler: yazılım çizimli, yüklü makinede 1 oyun saniyesi 4 gerçek saniye sürebilir; bekleme payı ona göre
const YUK = 30000;
/* global G, S:writable, IS, Motor, Kelimeler, Ciz, sec, evYaz, evIste, odaAc, eveDon, soruGoster, agizYer */
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('kelimecanavar_save')) localStorage.setItem('kelimecanavar_save', k); }, JSON.stringify(kayit));
    await page.goto('/games/kelime-canavarlari/index.html');
    await page.waitForFunction(() => G.hazir);
    await page.evaluate(() => G.hazir);
    return hatalar;
}
/** Soru gelene kadar bekler; tanıtım kartını dokunarak geçer. Tören başladıysa ya da eve dönüldüyse false */
async function soruBekle(page) {
    for (;;) {
        await page.waitForFunction(() => G.tanitBitir || G.tore || G.ekran === 'ev' || (!G.kilit && G.O && G.O.soru && !G.O.soru.bitti), null, { timeout: YUK });
        const d = await page.evaluate(() => (G.tore || G.ekran === 'ev' ? 'bitti' : G.tanitBitir ? 'tanit' : G.kilit ? 'kilitli' : 'soru'));
        if (d === 'kilitli') continue;                                                     // kart o arada kendiliğinden kapandı: 0,4 sn yanıt kilidi sürüyor
        if (d !== 'tanit') return d === 'soru';
        await page.locator('#tanitKart').click({ timeout: 2000 }).catch(() => {});       // o sırada kendiliğinden geçmiş olabilir
    }
}
const kayitOku = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kelimecanavar_save')));

test('klavyeyle ilk öğün: oda seç, kelimeyi öğren, 1-3 ile besle; yumurta çatlar, eve dönülür, kayıt kalır', async ({ page }) => {
    test.setTimeout(150000);
    const hatalar = await ac(page);
    await expect(page.locator('.odaKapi')).toHaveCount(6);
    await expect(page.locator('.odaKapi').first()).toHaveClass(/isaret/);
    await page.locator('.odaKapi').first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.odaKapi').nth(1)).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page.locator('#tanit')).toHaveClass(/show/);        // ilk kelime önce tanıtılır
    await expect(page.locator('#tanitTr')).not.toBeEmpty();
    let soru = 0;
    while (await soruBekle(page)) {
        await expect(page.locator('.kart')).toHaveCount(3);
        await expect(page.locator('#soru')).toHaveText(await page.evaluate(() => Kelimeler.KELIME[G.O.soru.id].en));
        await page.keyboard.press(String(await page.evaluate(() => G.O.soru.dogru) + 1));
        soru++;
        await page.waitForFunction((n) => G.tore || G.O.gecen === n && G.O.soru.bitti !== true || G.O.gecen === n, soru);
        await page.waitForTimeout(400);
    }
    expect(soru, 'öğün 6 kelime').toBe(6);
    await expect(page.locator('#duyuru')).toHaveClass(/show/, { timeout: YUK });
    await expect(page.locator('#duyuru')).toContainText('Pati yumurtadan çıktı');
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: YUK });   // pencere yok, kendiliğinden eve döner
    await expect(page.locator('#albumSayi')).toHaveText('1/24');
    const k = await kayitOku(page);
    expect(k.counts.animals).toBe(6); expect(k.solved).toBe(6); expect(k.wrong).toBe(0);
    expect(Object.values(k.bilgi).filter((n) => n === 1)).toHaveLength(6);
    const kuyruk = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(kuyruk.pop()).toMatchObject({ gameId: 'kelime-canavarlari', score: 90, tier: 2, stats: { correct: 6, wrong: 0, cat: 'animals' } });
    await page.reload();
    await expect(page.locator('#albumSayi')).toHaveText('1/24');
    expect(hatalar).toEqual([]);
});

test('sürükleyerek besler, yanlış kart anlamını gösterip söner, ikinci deneme puan vermez, bilinemeyen sonda döner; sıradaki öğün kendiliğinden gelir', async ({ page }) => {
    test.setTimeout(150000);
    const hatalar = await ac(page, { counts: { food: 16 }, solved: 16, wrong: 0, bilgi: { apple: 1, bread: 1, milk: 1, egg: 1, banana: 1, cake: 1, soup: 1, grape: 1, carrot: 1, cherry: 1, pizza: 1, sandwich: 1, cookie: 1, water: 1, orange: 1, lemon: 1, salad: 1, candy: 1, cheese: 1, honey: 1, rice: 1 } });
    await page.locator('.odaKapi').nth(1).click();
    expect(await soruBekle(page)).toBe(true);
    const kelime = await page.evaluate(() => G.O.soru.id), y = await page.evaluate(() => (G.O.soru.dogru + 1) % 4);
    await page.locator('.kart').nth(y).click();
    await expect(page.locator('.kart').nth(y)).toHaveClass(/kapali/);
    await expect(page.locator('.kart').nth(y)).toContainText(await page.evaluate((i) => Kelimeler.KELIME[G.O.soru.secenek[i]].tr, y));
    await page.locator('.kart').nth(y).click({ force: true });
    expect((await kayitOku(page)).wrong, 'aynı yanlışa ikinci dokunuş sayılmaz').toBe(1);
    // sürükle: ağza yaklaşınca ağız açılır, bırakınca yer
    await page.waitForFunction(() => !G.kilit);
    const d = await page.evaluate(() => { const r = document.querySelectorAll('.kart')[G.O.soru.dogru].getBoundingClientRect(), a = agizYer(G.monlar[0]); return [r.left + r.width / 2, r.top + r.height / 2, a.x, a.y]; });
    await page.mouse.move(d[0], d[1]); await page.mouse.down(); await page.mouse.move((d[0] + d[2]) / 2, (d[1] + d[3]) / 2, { steps: 4 }); await page.mouse.move(d[2], d[3], { steps: 4 });
    expect(await page.evaluate(() => G.monlar[0].yuz)).toBe('ac');
    await page.mouse.up();
    await page.waitForFunction(() => G.O.tekrar.length === 1);
    expect((await kayitOku(page)).counts.food, 'ikinci denemede puan yok').toBe(16);
    const sorulan = [];
    for (let i = 0; i < 6; i++) {
        expect(await soruBekle(page)).toBe(true);
        sorulan.push(await page.evaluate(() => { const id = G.O.soru.id; sec(G.O.soru.dogru); return id; }));
    }
    expect(sorulan[5], 'bilinemeyen kelime öğün sonunda döner').toBe(kelime);
    expect(new Set(sorulan).size).toBe(6);
    await expect(page.locator('.edu-toast.show')).toContainText('Doydum', { timeout: YUK });
    expect((await kayitOku(page)).counts.food).toBe(22);
    await page.waitForFunction(() => G.O.gecen === 0 && !G.kilit || G.tanitBitir, null, { timeout: YUK });   // yeni öğün, pencere yok
    // öğünden her an çıkılır; o âna kadarki puan sayılır
    if (await soruBekle(page)) await page.evaluate(() => sec(G.O.soru.dogru));
    await page.locator('#evDon').click();
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: YUK });
    expect((await kayitOku(page)).counts.food).toBe(23);
    expect(hatalar).toEqual([]);
});

test('sekme gizlenince ve molada hiçbir şey ilerlemez, yanlış sayılmaz', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await page.locator('.odaKapi').nth(3).click();
    expect(await soruBekle(page)).toBe(true);
    const bak = () => page.evaluate(() => [G.O.soru.id, G.O.soru.deneme, G.O.gecen, S.wrong, G.t]);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    const once = await bak();
    await page.waitForTimeout(2500);
    expect(await bak(), 'oyun saati gizliyken durur (30 sn de geçse aynı)').toEqual(once);
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(400);
    expect((await bak()).slice(0, 4)).toEqual(once.slice(0, 4));
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).toHaveClass(/show/);
    const t = (await bak())[4];
    await page.keyboard.press('1');
    await page.waitForTimeout(500);
    expect((await bak()).slice(1), 'molada tuşla yanıt verilmez').toEqual([0, 0, 0, t]);
    await page.keyboard.press('p');
    await expect(page.locator('#mola')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('her evrede görünen canavar değişir; parti yalnız iki büyük canavarla açılır, bilinemeyen döner, yeni arkadaş gelir; 24/24 tek sonuç penceresi', async ({ page }) => {
    test.setTimeout(180000);
    const tam = { animals: 40, food: 40, colors: 36, school: 121, nature: 61, body: 34 };
    const hatalar = await ac(page, { counts: tam, hybrids: ['animals+colors', 'animals+nature', 'food+school', 'colors+nature', 'school+body'], solved: 400, wrong: 5 });
    await expect(page.locator('#albumSayi')).toHaveText('22/24');
    await expect(page.locator('#partiRozet')).toHaveText('1');
    await page.locator('#cati').click();
    await expect(page.locator('.davet')).toHaveCount(6);
    await expect(page.locator('.davet .oy-dugme')).toHaveCount(1);
    await page.locator('.davet .oy-dugme').click();
    let n = 0, yanildi = false;
    while (await soruBekle(page)) {
        n++;
        if (!yanildi) { yanildi = true; await page.evaluate(() => sec((G.O.soru.dogru + 1) % G.O.soru.secenek.length)); await page.waitForFunction(() => !G.kilit); }
        await page.evaluate(() => { IS.forEach((i) => { i.kalan = Math.min(i.kalan, 0.2); }); sec(G.O.soru.dogru); IS.forEach((i) => { i.kalan = Math.min(i.kalan, 0.3); }); });
        await page.waitForTimeout(350);
    }
    expect(n, '10 kelime + bilinemeyen').toBe(11);
    await expect(page.locator('#duyuru')).toContainText('Yeni arkadaş: Pamuk', { timeout: 30000 });
    // kare başına en çok 0,05 sn ilerler: yüklü makinede duvar saati uzar, bu yüzden süre oyun saatiyle ölçülür
    const t0 = await page.evaluate(() => G.t);
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: 30000 });
    expect(await page.evaluate(() => G.t) - t0, 'tören biter bitmez eve dönülür (oyun saati)').toBeLessThan(4.5);
    await expect(page.locator('#albumSayi')).toHaveText('23/24');
    await expect(page.locator('#son')).not.toHaveClass(/show/);
    expect((await kayitOku(page)).hybrids).toContain('animals+food');
    // son evre: Zıpır büyür (öğün yarıda bırakılsa da kutlanır) → 24/24
    const once = await page.evaluate(() => { odaAc('body'); return G.monlar[0].e; });
    expect(await soruBekle(page)).toBe(true);
    await page.evaluate(() => sec(G.O.soru.dogru));
    await page.waitForTimeout(500);
    await page.locator('#evDon').click();
    await expect(page.locator('#duyuru')).toContainText('Zıpır büyüdü', { timeout: 30000 });
    expect(await page.evaluate(() => G.monlar[0].e)).toBe(once + 1);
    await expect(page.locator('#son')).toHaveClass(/show/, { timeout: 30000 });
    await page.locator('#sonEv').click();
    await expect(page.locator('#albumSayi')).toHaveText('24/24');
    expect(hatalar).toEqual([]);
});

test('eski kayıtlar açılır: evre düşmez, albüm azalmaz; görünen resim evreyle değişir', async ({ page }) => {
    const hatalar = await ac(page);
    let onceki = '', sayi = 0;
    for (const [n, e] of [[0, 0], [12, 1], [26, 2], [61, 3], [121, 3]]) {
        const r = await page.evaluate(async ([x]) => {
            localStorage.setItem('kelimecanavar_save', JSON.stringify({ counts: { nature: x }, hybrids: [], solved: x, wrong: 0 }));
            S = Motor.kayit(JSON.parse(localStorage.getItem('kelimecanavar_save'))); evYaz(); await evIste();
            const cizilen = [], tek = CanvasRenderingContext2D.prototype.drawImage;
            CanvasRenderingContext2D.prototype.drawImage = function (g, ...a) { if (g.src && /filiz/.test(g.src)) cizilen.push(g.src.replace(/^.*\/|\.webp.*$/g, '')); return tek.call(this, g, ...a); };
            await new Promise((t) => requestAnimationFrame(() => requestAnimationFrame(t)));
            CanvasRenderingContext2D.prototype.drawImage = tek;
            return { evre: Motor.evre(S, 'nature'), resim: [...new Set(cizilen)].sort().join(), sayi: Motor.albumSayi(S) };
        }, [n]);
        expect(r.evre).toBe(e); expect(r.sayi).toBeGreaterThanOrEqual(sayi); expect(r.resim).not.toBe('');
        if (n && n < 100) expect(r.resim, `${n} doğruda resim değişmeli`).not.toBe(onceki);
        onceki = r.resim; sayi = r.sayi;
    }
    expect(hatalar).toEqual([]);
});

test('resimler inmese de oyun düz şekillerle oynanır', async ({ page }) => {
    await page.route('**/oyun/kelime-canavarlari/*.webp*', (r) => r.abort());
    await page.goto('/games/kelime-canavarlari/index.html');
    await page.locator('.odaKapi').first().click();
    expect(await soruBekle(page)).toBe(true);
    await page.evaluate(() => sec(G.O.soru.dogru));
    await page.waitForFunction(() => G.O.gecen === 1);
});

/** Oyunu çocuğun gördüğü yerde, hub'ın içinde açar (/?oyun=…); dönen f: oyunun çerçevesi. İngilizce ses varmış gibi: okuma düğmesi de yerini kaplar */
async function hubdaAc(page, context, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await seedGuest(context, ['kelime-canavarlari', 'mp:kelime-canavarlari']);
    await page.addInitScript((k) => {
        localStorage.setItem('kelimecanavar_save', k);
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => [{ lang: 'en-US', localService: true }], cancel() {}, speak() {} } });
    }, JSON.stringify(kayit));
    await page.goto('/?oyun=kelime-canavarlari');
    await expect(page.locator('.kc-iframe')).toBeVisible({ timeout: 20000 });
    let f;
    await expect.poll(async () => { f = page.frames().find((x) => x.url().includes('/games/kelime-canavarlari')); return f ? f.evaluate(() => typeof G !== 'undefined' && !!G.hazir).catch(() => false) : false; }, { timeout: 20000 }).toBe(true);
    await f.evaluate(() => G.hazir);
    return { f, hatalar };
}
/** Soruyu elle kurar: kelime, biçim, seçenekler */
const kur = (f, id, bicim, secenek) => f.evaluate(([i, b, L]) => {
    G.nesil++; window.tanitKapat();
    const O = { tur: 'ogun', kat: Kelimeler.KELIME[i].kat, evre: 1, kuyruk: [i], toplam: 6, gecen: 0, dogru: 0, yanlis: 0, tekrar: [], soru: { id: i, bicim: b, yeni: false, deneme: 0, kapali: [], secenek: L, dogru: L.indexOf(i) } };
    if (b === 'harf') { const en = Kelimeler.KELIME[i].en; Object.assign(O.soru, { delik: en.length - 2, secenek: [en[en.length - 2], 'm', 'w', 'g'], dogru: 0 }); }
    G.O = O; soruGoster(O.soru); document.getElementById('masa').style.transition = 'none';
}, [id, bicim, secenek || []]);

// telefon boyları tarayıcı çubukları açıkken kalan yerdir (iPhone SE 375×553, yatay 667×331 …)
const BOYLAR = [[320, 568], [360, 560], [360, 640], [375, 553], [375, 667], [390, 664], [393, 700], [412, 732], [390, 780], [568, 320], [667, 331], [640, 360], [844, 390], [768, 1024], [820, 310], [1280, 720], [1366, 768]];
for (const [w, h] of BOYLAR) {
    test(`hub içinde ${w}×${h}: çerçeve ekranı doldurur; ev, bütün soru biçimleri, tanıtım ve pencereler sığar`, async ({ browser }) => {
        test.setTimeout(150000);
        const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: w, height: h }, deviceScaleFactor: w < 1100 ? 2 : 1 }), page = await context.newPage();   // telefon ve tablet ekranı en az 2 kat sıktır
        const { f, hatalar } = await hubdaAc(page, context, { counts: { animals: 40, food: 40, colors: 20, school: 9, nature: 2, body: 0 }, hybrids: [] });
        const c = await page.evaluate(() => { const r = document.querySelector('.kc-iframe').getBoundingClientRect(), a = document.querySelector('#game-area'); return { sol: r.left, sag: innerWidth - r.right, alt: innerHeight - r.bottom, kayar: Math.max(a.scrollHeight - a.clientHeight, a.scrollWidth - a.clientWidth) }; });
        const bosluk = w <= 768 || h <= 500 ? 1 : 40;                // telefonda kenar boşluğu yok, masaüstünde ince çerçeve
        for (const y of ['sol', 'sag', 'alt']) { expect.soft(c[y], `çerçevenin ${y} boşluğu`).toBeLessThanOrEqual(bosluk); expect.soft(c[y], `çerçeve ${y} yandan taşmaz`).toBeGreaterThanOrEqual(-1); }
        expect.soft(c.kayar, 'hub sayfası kaymaz').toBeLessThanOrEqual(1);
        // görünen her düğme/yazı çerçevenin içinde, içi taşmıyor, dokunma hedefi en az 44 px
        const tasan = (sec_) => f.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => {
            const r = e.getBoundingClientRect(), b = getComputedStyle(e);
            return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (b.overflow !== 'hidden' && e.id !== 'cati' && e.scrollWidth > e.clientWidth + 1) || (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)));
        }).map((e) => (e.id || e.className) + ' "' + e.textContent.slice(0, 24) + '" ' + JSON.stringify(e.getBoundingClientRect())), sec_);
        // yazı üstüne düğme binmez, kelime ortasından bölünmez, sönen kartın yazısı kartın içinde, her kart dokunulabilir
        const binen = () => f.evaluate(() => {
            const L = [], el = (q) => document.querySelector(q), kutu = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
            const degen = (a, b) => a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            if (G.ekran === 'ev') { const r = el('#partiRozet').getBoundingClientRect(); if (!r.width) L.push('parti rozeti görünmüyor'); if (degen(r, kutu([...el('#cati .ad').childNodes].find((n) => n.nodeType === 3)))) L.push('parti rozeti yazıyı örtüyor'); return L; }
            const ok = el('#oku').getBoundingClientRect(), bu = el('#buyume').getBoundingClientRect(), so = el('#soru > span') || el('#soru');
            const ik = kutu(el('#istek')), sk = kutu(so);
            if (ik.width && sk.width && ik.bottom > sk.top + 0.2 * parseFloat(getComputedStyle(so).fontSize)) L.push('istek yazısı soruya biniyor');
            for (const e of [el('#istek'), so]) { if (degen(ok, kutu(e))) L.push('okuma düğmesi "' + e.textContent + '" yazısını örtüyor'); if (degen(bu, kutu(e))) L.push('büyüme çubuğu "' + e.textContent + '" yazısını örtüyor'); }
            for (const e of document.querySelectorAll('#soru > span:not(.resim), .kart > span[lang]:not(.anlam)')) {
                const o = [...e.childNodes].filter((n) => n.nodeName !== 'SMALL').flatMap((n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()]; }).map((r) => r.top + r.height / 2);
                if (!e.textContent.includes(' ') && Math.max(...o) - Math.min(...o) > 14) L.push('kelime bölündü: ' + e.textContent);
            }
            // yazı kendi kartının ve balonun kenarını aşmaz
            const B = el('#balon').getBoundingClientRect(), sy = kutu(el('#soru'));
            if (sy.width && (sy.left < B.left + 3 || sy.right > B.right - 3)) L.push(`soru balonu aşıyor: ${so.textContent} ${Math.round(B.left - sy.left)}/${Math.round(sy.right - B.right)}`);
            for (const e of document.querySelectorAll('.kart:not(.ucuyor) > span[lang]:not(.anlam)')) { const q = kutu(e), r = e.parentNode.getBoundingClientRect(); if (q.left < r.left + 3 || q.right > r.right - 3) L.push(`kelime kartı aşıyor: ${e.textContent} ${Math.round(q.right - r.right)}`); if (parseFloat(getComputedStyle(e).fontSize) < 16.5) L.push('kelime çok küçük: ' + e.textContent + ' ' + getComputedStyle(e).fontSize); }
            for (const k of document.querySelectorAll('.kart')) {
                const r = k.getBoundingClientRect(), u = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                if (!u || !k.contains(u)) L.push('karta dokunulamıyor: ' + k.textContent);
                for (const a of k.querySelectorAll('.resim > *')) { const q = a.getBoundingClientRect(); if (!k.matches('.ucuyor') && (q.top < r.top - 1 || q.bottom > r.bottom + 1)) L.push('resim karttan taşıyor'); }
                for (const a of k.querySelectorAll('.anlam')) { const q = kutu(a); if (q.left < r.left + 1 || q.right > r.right - 1 || q.bottom > r.bottom + 1) L.push('sönen karttan taşıyor: ' + a.textContent); }
            }
            return L;
        });
        expect.soft(await tasan('#baslik, #albumAc, .odaKapi, .odaKapi .etiket, #cati, #partiRozet'), 'ev').toEqual([]);
        expect.soft(await binen(), 'ev').toEqual([]);
        expect.soft(await f.evaluate(() => { const a = document.querySelector('#albumAc').getBoundingClientRect(), b = document.createRange(); b.selectNodeContents(document.querySelector('#baslik')); const r = b.getBoundingClientRect(); return r.right <= a.left + 1; }), 'başlık albüm düğmesine binmez').toBe(true);
        await f.evaluate(() => odaAc('animals'));
        await f.waitForFunction(() => G.O && !G.gecis);
        // en uzun kelimelerle her biçim, canavarın her boyunda
        for (const [evre, id, bicim, sec_] of [
            [0, 'turtle', 'resim', ['butterfly', 'turtle', 'rabbit']], [1, 'butterfly', 'yazi', ['penguin', 'monkey', 'butterfly']], [2, 'turtle', 'ceviri', ['turtle', 'rabbit', 'spider', 'penguin']], [3, 'butterfly', 'harf'],
            [0, 'calculator', 'resim', ['calculator', 'scissors', 'pencil']], [1, 'calculator', 'yazi', ['calculator', 'scissors', 'notebook']], [2, 'calculator', 'ceviri', ['calculator', 'scissors', 'notebook', 'teacher']], [3, 'calculator', 'harf'],
            [1, 'mushroom', 'yazi', ['mushroom', 'snowflake', 'mountain']], [3, 'mushroom', 'harf'], [3, 'sandwich', 'harf'], [3, 'snowflake', 'harf'], [1, 'turquoise', 'yazi', ['turquoise', 'palette', 'purple']], [2, 'rainbow', 'resim', ['mushroom', 'rainbow', 'mountain']], [0, 'mouth', 'resim', ['mouth', 'hand', 'tail']],
        ]) {
            await f.evaluate((e) => { const m = G.monlar[0]; m.e = e; window.odaYerles(); }, evre);
            await kur(f, id, bicim, sec_);
            await page.waitForTimeout(60);
            const ne = `${bicim} ${id} (evre ${evre})`;
            expect.soft(await tasan('.kart, #balon, #soru, #soru > *, #istek, #tepsi, #evDon, #durdur, #buyume'), ne).toEqual([]);
            expect.soft(await binen(), ne).toEqual([]);
            const g = await f.evaluate(() => {
                const m = G.monlar[0], boy = (m.e ? Ciz.BOY[m.e - 1] : Ciz.YUM_BOY) * m.k, u = m.y - boy, B = document.querySelector('#balon').getBoundingClientRect(), T = document.querySelector('#ust').getBoundingClientRect(), k = document.querySelector('.kart').getBoundingClientRect();
                const agiz = agizYer(m);
                return { ustte: u > -4, balonAgzaBinmez: !(agiz.x > B.left && agiz.x < B.right && agiz.y > B.top - 4 && agiz.y < B.bottom), ust: agiz.y > T.bottom, kart: k.width };
            });
            expect.soft(g, ne).toMatchObject({ ustte: true, balonAgzaBinmez: true, ust: true });
            if (bicim === 'resim') {
                expect.soft(g.kart, 'resimli kart en az 88 px (568 px yatayda 76)').toBeGreaterThanOrEqual(w === 568 ? 76 : 88);
                // yanlış kartlar anlamını göstererek söner: yazı kartın içinde kalır
                await f.waitForFunction(() => !G.kilit);
                await f.evaluate(() => { const y = [0, 1, 2].find((i) => i !== G.O.soru.dogru); G.O.soru.secenek.forEach((o, i) => { if (i !== G.O.soru.dogru && i !== y) window.hayir(document.querySelectorAll('.kart')[i], i, G.O.soru, G.monlar[0]); }); sec(y); });
                await page.waitForTimeout(500);
                expect.soft(await tasan('.kart'), ne + ' yanlıştan sonra').toEqual([]);
                expect.soft(await binen(), ne + ' yanlıştan sonra').toEqual([]);
            }
            if (id === 'calculator') {                                // doğru yanıtta "calculator = hesap makinesi" yazar
                await f.waitForFunction(() => !G.kilit);
                await f.evaluate(() => sec(G.O.soru.dogru));
                await page.waitForTimeout(100);
                expect.soft(await tasan('#balon, #soru, #soru > *, #istek, #tepsi, .kart:not(.ucuyor)'), ne + ' doğrudan sonra').toEqual([]);
                expect.soft((await binen()).filter((x) => !x.startsWith('karta')), ne + ' doğrudan sonra').toEqual([]);
            }
        }
        for (const id of ['calculator', 'butterfly', 'crayon', 'student', 'mushroom', 'snowflake', 'turquoise', 'notebook', 'mountain']) {
            await f.evaluate((i) => { G.nesil++; G.kilit = true; window.tanitKapat(); window.tanit(i, () => {}); }, id);
            await page.waitForTimeout(550);
            expect.soft(await tasan('#tanitKart, #tanitKart > *'), 'tanıtım ' + id).toEqual([]);
            expect.soft(await f.evaluate(() => { const g = document.createRange(), k = document.querySelector('#tanitKart').getBoundingClientRect(); return ['#tanitEn', '#tanitTr'].map((q) => { g.selectNodeContents(document.querySelector(q)); const r = g.getBoundingClientRect(); return Math.round(Math.max(k.left + 8 - r.left, r.right - k.right + 8)); }).filter((x) => x > 0); }), 'tanıtım ' + id + ': yazı kartın içinde').toEqual([]);
            expect.soft(await f.evaluate(() => { const r = document.querySelector('#tanitResim'); return !r.offsetParent || !!r.firstChild; }), 'resimsiz kelimede boş resim yeri kalmaz').toBe(true);
        }
        await f.evaluate(() => { window.tanitKapat(); eveDon(); });
        await f.waitForFunction(() => G.ekran === 'ev' && !G.gecis);
        for (const [dugme, p] of [['#albumAc', '#album'], ['#cati', '#davet']]) {
            await f.locator(dugme).click();
            await expect(f.locator(p)).toHaveClass(/show/);
            await page.waitForTimeout(380);
            expect.soft(await tasan(`${p} .oy-kart, ${p} .kapat, ${p} .oy-baslik`), p).toEqual([]);
            await f.locator(p + ' .kapat').click();
            await expect(f.locator(p)).not.toHaveClass(/show/);
        }
        expect(hatalar).toEqual([]);
        await context.close();
    });
}

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });
    test('"Yeni kelime" kartına çift dokunmak, tam kapanırken dokunmak ya da tuşa iki kez basmak yanıt sayılmaz', async ({ page }) => {
        test.setTimeout(180000);
        const hatalar = await ac(page), bek = (ms) => page.waitForTimeout(ms);
        const dokun = (x, y) => page.touchscreen.tap(x, y), fare = (x, y) => page.mouse.click(x, y);
        const cift = (vur, ara) => async (x, y) => { await vur(x, y); await bek(ara); await vur(x, y); };
        const kapanirken = (vur) => async (x, y) => { await page.waitForFunction(() => !G.tanitBitir, null, { polling: 10 }); await bek(60); await vur(x, y); };
        const adimlar = [
            ['dokunma 60 ms', cift(dokun, 60)], ['dokunma 180 ms', cift(dokun, 180)], ['dokunma 280 ms', cift(dokun, 280)], ['kapanırken dokunma', kapanirken(dokun)],
            ['fare', cift(fare, 120)], ['kapanırken fare', kapanirken(fare)], ['kapanınca basılı tutup bırakma', async (x, y) => { await dokun(x, y); await page.mouse.move(x, y); await page.mouse.down(); await bek(600); await page.mouse.up(); }],
            ['Enter', async () => { await page.keyboard.press('Enter'); await bek(120); await page.keyboard.press('Enter'); }], ['rakam', async () => { await page.keyboard.press('2'); await bek(120); await page.keyboard.press('2'); await bek(60); await page.keyboard.press('1'); }],
        ];
        for (let n = 0; n < adimlar.length; n++) {
            if (n % 4 === 0) { await page.waitForFunction(() => G.ekran === 'ev' && !G.gecis); await page.locator('.odaKapi').nth(n / 4).tap(); }
            await page.waitForFunction(() => G.tanitBitir);
            await bek(420);                                          // kart dönüşünü bitirsin
            const r = await page.locator('#tanitKart').boundingBox(), oku = () => page.evaluate(() => [S.wrong, S.solved, G.O.soru.deneme]), once = await oku();
            await adimlar[n][1](r.x + r.width / 2, r.y + r.height * 0.75);
            await bek(150);
            expect(await oku(), adimlar[n][0] + ': istemsiz yanıt').toEqual(once);
            // kilit açılınca oyun sürer: bilerek dokunulan kart sayılır
            await page.waitForFunction(() => !G.kilit && !G.tanitBitir);
            await page.locator('.kart').nth(await page.evaluate(() => G.O.soru.dogru)).tap();
            expect((await oku())[1], adimlar[n][0] + ': bilerek verilen yanıt').toBe(once[1] + 1);
            if (n % 4 === 3) { await page.locator('#evDon').tap(); }
        }
        expect(hatalar).toEqual([]);
    });
});

// edu-kit.css "hareketi azalt" kuralı * için transition-duration verir: transition-property yazılmamış her öğede bütün
// özellikler geçişle değişir, ölçüm o an eski boyu görür (Safari'de balon taşıyor, düğme yazıyı örtüyordu)
test('"hareketi azalt" açıkken yazı ve balon boyu aynı anda değişir: uzun karşılık balona sığar', async ({ page }) => {
    const hatalar = await ac(page, { counts: { school: 9 }, hybrids: [] });
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    await page.setViewportSize({ width: 667, height: 285 });
    await page.evaluate(() => odaAc('school'));
    await page.waitForFunction(() => G.O && !G.gecis);
    for (const [bicim, L] of [['resim', ['calculator', 'scissors', 'pencil']], ['yazi', ['calculator', 'scissors', 'notebook']], ['ceviri', ['calculator', 'scissors', 'notebook', 'teacher']], ['harf']]) {
        await kur(page, 'calculator', bicim, L);
        await page.waitForFunction(() => !G.kilit);
        const r = await page.evaluate(() => {
            const B = document.querySelector('#balon'), s = document.querySelector('#soru'), once = B.offsetHeight;
            sec(G.O.soru.dogru);
            const bic = getComputedStyle(B), y = parseFloat(getComputedStyle(s).fontSize);
            return { boy: B.offsetHeight - once, sag: parseFloat(bic.paddingRight), yazi: y, istenen: parseFloat(s.style.fontSize) || y, uzun: s.classList.contains('uzun') };
        });
        expect.soft(r.boy, bicim + ': balon boyu değişmez').toBeLessThanOrEqual(1);
        expect.soft(r.sag, bicim + ': okuma düğmesinin yeri').toBeLessThan(80);
        expect.soft(r.yazi, bicim + ': yazı boyu hemen uygulanır').toBe(r.istenen);
        expect.soft(r.yazi, bicim + ': gereğinden çok küçülmez').toBeGreaterThanOrEqual(19);
    }
    const kalan = await page.evaluate(() => [...document.querySelectorAll('#oda *, #tanit *, #ev *')].filter((e) => { const b = getComputedStyle(e); return b.transitionProperty !== 'none' && parseFloat(b.transitionDuration) > 0; }).map((e) => e.id || e.className).slice(0, 5));
    expect(kalan, '"hareketi azalt"ta hiçbir öğe geçişle değişmez').toEqual([]);
    expect(hatalar).toEqual([]);
});

test('büyük canavarın odası: ışık süsünün teli ekranda, yeni eşyalar canavarın arkasında kalmaz', async ({ page }) => {
    const hatalar = await ac(page, { counts: { animals: 40, food: 40, colors: 40, school: 40, nature: 40, body: 40 }, hybrids: [] });
    for (const [w, h] of [[1334, 676], [844, 344], [1100, 900], [390, 724], [768, 968]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const kat of ['animals', 'food', 'colors', 'school', 'nature', 'body']) {
            const r = await page.evaluate(async (k) => {
                G.nesil++; G.gecis = null; window.tanitKapat(); odaAc(k); await Ciz.hepsi([...Ciz.odaParca(k, 3), ...Ciz.parcalar(G.monlar[0].resim + '_2')]);
                const L = {}, tek = CanvasRenderingContext2D.prototype.drawImage;
                CanvasRenderingContext2D.prototype.drawImage = function (g, ...a) {
                    const ad = g.src && g.src.replace(/^.*\/|\.webp.*$/g, '');
                    if (ad && a.length === 4) { const t = this.getTransform(), o = window.innerWidth / this.canvas.width; (L[ad] = L[ad] || []).push([(t.a * a[0] + t.e) * o, (t.d * a[1] + t.f) * o, t.a * a[2] * o, t.d * a[3] * o]); }
                    return tek.call(this, g, ...a);
                };
                for (let i = 0; i < 90 && (G.gecis || !L.esya_isik); i++) await new Promise((t) => requestAnimationFrame(t));
                for (const a in L) delete L[a];
                await new Promise((t) => requestAnimationFrame(() => requestAnimationFrame(t)));
                CanvasRenderingContext2D.prototype.drawImage = tek;
                const m = G.monlar[0], isik = L.esya_isik[0], esya = Object.keys(L).filter((a) => a.startsWith('esya_') && a !== 'esya_isik').map((a) => ({ a, x: L[a][0][0] + L[a][0][2] / 2, w: L[a][0][2] }));
                eveDon(); G.gecis = null; G.nesil++; G.ekran = 'ev';
                return { isikUst: isik[1] / isik[3], genis: G.genis, mx: m.x, govde: Ciz.BOY[m.e - 1] * m.k * 0.36, esya, W: innerWidth };
            }, kat);
            expect.soft(r.isikUst, `${w}×${h} ${kat}: ışık süsü tepeden kesik`).toBeGreaterThan(-0.12);
            expect.soft(r.esya, kat).toHaveLength(2);
            for (const e of r.esya) {
                expect.soft(Math.abs(e.x - r.mx), `${w}×${h} ${kat}: ${e.a} canavarın arkasında`).toBeGreaterThan(r.govde);
                expect.soft(e.x > 0 && e.x < r.W * (r.genis ? 0.49 : 1), `${w}×${h} ${kat}: ${e.a} ekranda (${Math.round(e.x)})`).toBe(true);
            }
        }
    }
    expect(hatalar).toEqual([]);
});
