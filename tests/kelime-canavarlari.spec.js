// Kelime Canavarları: öğün akışı (klavye, dokunma, sürükleme), yanlışta ikinci şans, büyüme, parti, kayıt, gizli sekme, her ekranda sığma. Kurallar: kelime-canavarlari-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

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
        await page.waitForFunction(() => G.tanitBitir || G.tore || G.ekran === 'ev' || (!G.kilit && G.O && G.O.soru && !G.O.soru.bitti), null, { timeout: 12000 });
        const d = await page.evaluate(() => (G.tore || G.ekran === 'ev' ? 'bitti' : G.tanitBitir ? 'tanit' : 'soru'));
        if (d !== 'tanit') return d === 'soru';
        await page.locator('#tanitKart').click({ timeout: 2000 }).catch(() => {});       // o sırada kendiliğinden geçmiş olabilir
    }
}
const kayitOku = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kelimecanavar_save')));

test('klavyeyle ilk öğün: oda seç, kelimeyi öğren, 1-3 ile besle; yumurta çatlar, eve dönülür, kayıt kalır', async ({ page }) => {
    test.setTimeout(90000);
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
    await expect(page.locator('#duyuru')).toHaveClass(/show/, { timeout: 5000 });
    await expect(page.locator('#duyuru')).toContainText('Pati yumurtadan çıktı');
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: 9000 });   // pencere yok, kendiliğinden eve döner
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
    test.setTimeout(90000);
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
    await expect(page.locator('.edu-toast.show')).toContainText('Doydum', { timeout: 6000 });
    expect((await kayitOku(page)).counts.food).toBe(22);
    await page.waitForFunction(() => G.O.gecen === 0 && !G.kilit || G.tanitBitir, null, { timeout: 8000 });   // yeni öğün, pencere yok
    // öğünden her an çıkılır; o âna kadarki puan sayılır
    if (await soruBekle(page)) await page.evaluate(() => sec(G.O.soru.dogru));
    await page.locator('#evDon').click();
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: 5000 });
    expect((await kayitOku(page)).counts.food).toBe(23);
    expect(hatalar).toEqual([]);
});

test('sekme gizlenince ve molada hiçbir şey ilerlemez, yanlış sayılmaz', async ({ page }) => {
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
    test.setTimeout(120000);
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
    await expect(page.locator('#duyuru')).toContainText('Yeni arkadaş: Pamuk', { timeout: 9000 });
    await expect(page.locator('#ev')).not.toHaveClass(/gizli/, { timeout: 9000 });
    await expect(page.locator('#albumSayi')).toHaveText('23/24');
    await expect(page.locator('#son')).not.toHaveClass(/show/);
    expect((await kayitOku(page)).hybrids).toContain('animals+food');
    // son evre: Zıpır büyür (öğün yarıda bırakılsa da kutlanır) → 24/24
    const once = await page.evaluate(() => { odaAc('body'); return G.monlar[0].e; });
    expect(await soruBekle(page)).toBe(true);
    await page.evaluate(() => sec(G.O.soru.dogru));
    await page.waitForTimeout(500);
    await page.locator('#evDon').click();
    await expect(page.locator('#duyuru')).toContainText('Zıpır büyüdü', { timeout: 6000 });
    expect(await page.evaluate(() => G.monlar[0].e)).toBe(once + 1);
    await expect(page.locator('#son')).toHaveClass(/show/, { timeout: 9000 });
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

for (const [ad, w, h] of [['1366×768', 1366, 768], ['1280×720', 1280, 720], ['390×780', 390, 780], ['360×640', 360, 640], ['320×568', 320, 568], ['844×390 yatay', 844, 390], ['820×310 kısa yatay', 820, 310]]) {
    test(`${ad}: ev, bütün soru biçimleri, tanıtım ve pencereler ekrana sığar`, async ({ page }) => {
        test.setTimeout(60000);
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, { counts: { animals: 40, food: 40, colors: 20, school: 9, nature: 2, body: 0 }, hybrids: ['animals+food'] });
        // görünen her düğme/yazı ekranın içinde, içi taşmıyor, dokunma hedefi en az 44 px
        const tasan = (sec_) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => {
            const r = e.getBoundingClientRect(), b = getComputedStyle(e);
            return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 || (b.overflow !== 'hidden' && e.scrollWidth > e.clientWidth + 1) || (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)));
        }).map((e) => (e.id || e.className) + ' "' + e.textContent.slice(0, 24) + '" ' + JSON.stringify(e.getBoundingClientRect())), sec_);
        expect(await tasan('#baslik, #albumAc, .odaKapi, .odaKapi .etiket, #cati'), 'ev').toEqual([]);
        expect(await page.evaluate(() => { const a = document.querySelector('#albumAc').getBoundingClientRect(), b = document.createRange(); b.selectNodeContents(document.querySelector('#baslik')); const r = b.getBoundingClientRect(); return r.right <= a.left + 1; }), 'başlık albüm düğmesine binmez').toBe(true);
        await page.evaluate(() => odaAc('animals'));
        await page.waitForFunction(() => G.O && !G.gecis);
        // en uzun kelimelerle her biçim
        const D = await page.evaluate(async () => {
            const L = [], K = Kelimeler.KELIME;
            for (const [kat, evre] of [['animals', 0], ['animals', 1], ['animals', 2], ['animals', 3], ['school', 0], ['school', 1], ['school', 2], ['school', 3], ['colors', 1], ['nature', 2], ['body', 0]]) {
                const uzun = Kelimeler.KAT[kat].filter((i) => K[i].resimli).sort((a, b) => K[b].en.length + K[b].tr.length - K[a].en.length - K[a].tr.length)[0];
                for (let n = 0; n < 40; n++) {
                    const O = { tur: 'ogun', kat, evre, kuyruk: [uzun], toplam: 6, gecen: 0, dogru: 0, yanlis: 0, tekrar: [], soru: null };
                    const q = Motor.soruKur(S, O, Math.random);
                    if (evre === 3 && q.bicim !== 'harf') continue;
                    L.push(O); break;
                }
            }
            return L;
        });
        for (const O of D) {
            await page.evaluate((o) => { G.nesil++; G.O = o; document.getElementById('tanit').classList.remove('show'); soruGoster(o.soru); document.getElementById('masa').style.transition = 'none'; }, O);
            await page.waitForTimeout(60);
            const ne = `${O.soru.bicim} ${O.soru.id}`;
            expect(await tasan('.kart, #balon, #soru, #soru > *, #istek, #tepsi, #evDon, #durdur, #buyume'), ne).toEqual([]);
            const g = await page.evaluate(() => {
                const m = G.monlar[0], boy = Ciz.BOY[m.e - 1] * m.k, u = m.y - boy, B = document.querySelector('#balon').getBoundingClientRect(), T = document.querySelector('#ust').getBoundingClientRect(), k = document.querySelector('.kart').getBoundingClientRect();
                const agiz = agizYer(m);
                return { ustte: u > -4, balonAgzaBinmez: !(agiz.x > B.left && agiz.x < B.right && agiz.y > B.top - 4 && agiz.y < B.bottom), ust: agiz.y > T.bottom, kart: k.width };
            });
            expect(g, ne).toMatchObject({ ustte: true, balonAgzaBinmez: true, ust: true });
            if (O.soru.bicim === 'resim') expect(g.kart, 'resimli kart en az 88 px').toBeGreaterThanOrEqual(88);
        }
        await page.evaluate(() => { G.nesil++; G.kilit = true; window.tanit('calculator', () => {}); });
        await page.waitForTimeout(550);
        expect(await tasan('#tanitKart, #tanitKart > *'), 'tanıtım').toEqual([]);
        await page.evaluate(() => { window.tanitKapat(); eveDon(); });
        await page.waitForFunction(() => G.ekran === 'ev' && !G.gecis);
        for (const [dugme, p] of [['#albumAc', '#album'], ['#cati', '#davet']]) {
            await page.locator(dugme).click();
            await expect(page.locator(p)).toHaveClass(/show/);
            await page.waitForTimeout(380);
            expect(await tasan(`${p} .oy-kart, ${p} .kapat, ${p} .oy-baslik`), p).toEqual([]);
            await page.locator(p + ' .kapat').click();
            await expect(page.locator(p)).not.toHaveClass(/show/);
        }
        expect(hatalar).toEqual([]);
    });
}
