// Kelime Kurtarma: kelimeyi dokunarak ve klavyeyle bulma, balonlar, ampul, paraşüt, durak akışı, harita/albüm, eski kayıt,
// her ekranda sığma. Kelime bankası ve kurallar: kelime-kurtarma-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, D, M, STATS, ROTALAR, Sahne, GORSEL, durakAc, harfBas, haritaAc, albumAc, menuAc, winWord, zaman, yerlesim */
const KAYIT = 'kelimekurtarma_stats';
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KAYIT, JSON.stringify(kayit)]);
    await page.goto('/games/kelime-kurtarma/index.html');
    await page.evaluate(() => GORSEL.hazir);
    return hatalar;
}
const kelimeHarfleri = (page) => page.evaluate(() => [...new Set(G.word.w)]);
const yanlisHarfler = (page) => page.evaluate(() => D.havuz.filter((h) => !D.kelime.w.includes(h) && !D.basilan.has(h)));
const oyunda = (page) => expect.poll(() => page.evaluate(() => G.state), { timeout: 8000 }).toBe('playing');
/** Oyun saatini sarar (sahne ve bekleyen işler birlikte ilerler) */
const sar = (page, sn) => page.evaluate((s) => { for (let i = 0; i < s * 30; i++) zaman(1 / 30); }, sn);

test('ilk durak: harflere dokunup kelimeyi yazar, sepet yükselir, sıradaki kelime kendi gelir', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('#playAd')).toHaveText('Uçuşa başla');
    await page.locator('#bPlay').click();
    await expect(page.locator('#screen-game')).toHaveClass(/show/);
    const ilk = await page.evaluate(() => G.word.w);
    expect(await page.locator('.key').count()).toBe(await page.evaluate(() => D.havuz.length));
    await sar(page, 6);
    await expect(page.locator('.key.goster'), 'ilk kez oynayan bekleyince doğru bir taş kıpırdar').toHaveCount(1);
    expect(ilk).toContain(await page.locator('.key.goster').textContent());
    const harf = await kelimeHarfleri(page), son = harf.pop();
    for (const h of harf) await page.locator(`.key[data-h="${h}"]`).click();
    await sar(page, 2);
    // Ekranda gerçekten yükseliyor: en az 60 px yukarı çıkar, dünya da aşağı kayar
    const yol = await page.evaluate((h) => { const y0 = Sahne.olcu().sepetY, k0 = Sahne.S.kay; harfBas(h); let enUst = y0; for (let i = 0; i < 50; i++) { zaman(1 / 30); enUst = Math.min(enUst, Sahne.olcu().sepetY); } return [y0 - enUst, Sahne.S.kay - k0]; }, son);
    expect((await page.locator('#wordRow .slot').allTextContents()).join('')).toBe(ilk);
    await expect(page.locator('.edu-toast.show')).toContainText(ilk);
    expect(yol[0], 'sepet ekranda en az 60 px yükselir').toBeGreaterThan(60);
    expect(yol[1], 'gökyüzü aşağı kayar').toBeGreaterThan(60);
    await oyunda(page);
    expect(await page.evaluate(() => G.word.w)).not.toBe(ilk);
    await expect(page.locator('#yolNokta .oldu')).toHaveCount(1);
    expect(await page.evaluate(() => G.score)).toBe(ilk.length * 20 + 6 * 15);
    const kuyruk = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(kuyruk).toHaveLength(1);
    expect(kuyruk[0]).toMatchObject({ gameId: 'kelime-kurtarma', tier: 1, score: ilk.length * 20 + 90, stats: { words: 1, lastWord: ilk, win: true } });
    expect(hatalar).toEqual([]);
});

test('yanlış harf bir balon söndürür; art arda iki yanlış iki ayrı balonu söndürür; aynı harf ikinci kez sayılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    const y = await yanlisHarfler(page), acikBalon = () => page.evaluate(() => Sahne.S.balonlar.filter((b) => b.var_).length);
    expect(await acikBalon()).toBe(6);
    await page.evaluate(([a, b]) => { harfBas(a); harfBas(b); }, y);
    expect(await acikBalon()).toBe(4);
    expect(await page.evaluate(() => [G.balloons, Sahne.S.ucan.length])).toEqual([4, 2]);
    await expect(page.locator('.key.missK')).toHaveCount(2);
    await expect(page.locator(`.key[data-h="${y[0]}"]`)).toBeDisabled();
    await page.evaluate((h) => harfBas(h), y[0]);
    expect(await acikBalon()).toBe(4);
    for (const h of await kelimeHarfleri(page)) await page.evaluate((x) => harfBas(x), h);
    await sar(page, 1.5);
    expect(await acikBalon(), 'doğru kelimede balonlar yeniden şişer').toBe(6);
    expect(hatalar).toEqual([]);
});

test('klavye: Türkçe i/ı ayrımı, havuzda olmayan harf bedelsiz, P harftir, boşluk ampuldür; İngilizcede i → I', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    const kelimeKoy = (r, w) => page.evaluate(([rt, wd]) => { durakAc(rt * 3); D.kelime = ROTALAR[rt].duraklar.flat().find((k) => k.w === wd); D.havuz = M.havuz(wd, ROTALAR[rt].dil, 7, Math.random); D.acik.clear(); D.basilan.clear(); window.kelimeGoster(); }, [r, w]);
    await kelimeKoy(0, 'PİL');
    await page.keyboard.press('p');
    expect(await page.evaluate(() => [G.state, [...D.acik].join('')])).toEqual(['playing', 'P']);
    const once = await page.evaluate(() => G.balloons), yok = await page.evaluate(() => 'ABCÇDEFGĞHIJKLMNOÖRSŞTUÜVYZ'.split('').find((h) => !D.havuz.includes(h)));
    const tus = (k) => page.evaluate((x) => { dispatchEvent(new KeyboardEvent('keydown', { key: x })); }, k);      // keyboard.type ABD klavyesinde olmayan harfte keydown üretmez
    await tus(yok.toLocaleLowerCase('tr'));
    expect(await page.evaluate(() => G.balloons)).toBe(once);
    await page.keyboard.type('i');
    expect(await page.evaluate(() => D.acik.has('İ'))).toBe(true);
    await tus('ı');
    expect(await page.evaluate(() => [D.basilan.has('I') || !D.havuz.includes('I'), D.acik.has('I')])).toEqual([true, false]);
    await page.keyboard.press('Space');
    expect(await page.evaluate(() => [D.ampul, G.state]), 'son harfi ampul açmaz').toEqual([0, 'playing']);
    await page.keyboard.type('l');
    expect(await page.evaluate(() => G.state)).toBe('result');
    await kelimeKoy(4, 'FISH');
    await page.keyboard.type('fish');
    expect(await page.evaluate(() => G.state)).toBe('result');
    expect(hatalar).toEqual([]);
});

test('ampul kelimede bir harf açar, kutusu başka renktedir, durak en çok iki yıldız olur', async ({ page }) => {
    await ac(page);
    await page.locator('#bPlay').click();
    await page.locator('#bAmpul').click();
    expect(await page.locator('.slot.ampul').count()).toBeGreaterThan(0);
    await expect(page.locator('#bAmpul')).toBeDisabled();
    expect(await page.evaluate(() => M.yildiz(D))).toBe(2);
});

test('balon kalmayınca paraşüt açılır, doğru kelime görünür, yol geri gitmeden yeni kelime gelir', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    await page.evaluate(() => winWord());
    await sar(page, 3); await oyunda(page);
    const w = await page.evaluate(() => G.word.w);
    for (const h of (await yanlisHarfler(page)).slice(0, 6)) await page.evaluate((x) => harfBas(x), h);
    expect(await page.evaluate(() => [G.state, D.no, D.parasut])).toEqual(['result', 1, 1]);
    await expect(page.locator('.edu-toast.show')).toContainText(`Kelime ${w} idi`);
    expect((await page.locator('#wordRow .slot').allTextContents()).join('')).toBe(w);
    await sar(page, 1);
    expect(await page.evaluate(() => Sahne.S.parasut)).toBeGreaterThan(0.9);
    await sar(page, 5); await oyunda(page);
    expect(await page.evaluate((x) => [D.no, G.balloons, G.word.w === x, Sahne.S.parasut], w)).toEqual([1, 6, false, 0]);
    expect(hatalar).toEqual([]);
});

test('dört kelimede yavru sepete atlar ve albüme girer; sıradaki durak kendi açılır; yarım durak kaldığı kelimeden sürer', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    for (let n = 0; n < 4; n++) { await page.evaluate(() => winWord()); if (n < 3) { await sar(page, 3); await oyunda(page); } }
    await sar(page, 3.2);
    expect(await page.evaluate(() => Sahne.S.yavruMod)).toBe('sepette');
    await expect(page.locator('.edu-toast.show')).toContainText('Sıradaki: 1-2');
    await expect(page.locator('#hintBox')).toContainText('kurtuldu');
    await expect(page.locator('#endVeil')).not.toHaveClass(/show/);
    await sar(page, 4.5); await oyunda(page);
    expect(await page.evaluate(() => [G.i, D.no, STATS.durak['1-1'], STATS.yavru.join()])).toEqual([1, 0, 3, '0']);
    await page.evaluate(() => winWord());
    await sar(page, 3); await oyunda(page);
    await page.locator('#bQuitTop').click();
    await expect(page.locator('#screen-harita')).toHaveClass(/show/);
    await expect(page.locator('.durak:enabled')).toHaveCount(2);
    await expect(page.locator('.durak.sira')).toHaveAttribute('data-i', '1');
    await page.reload();
    await page.evaluate(() => GORSEL.hazir);
    await expect(page.locator('#playAd')).toHaveText('Kaldığın yerden uç');
    await expect(page.locator('#playAlt')).toContainText('1-2');
    await page.locator('#bPlay').click();
    expect(await page.evaluate(() => [G.i, D.no]), 'yarım durak ikinci kelimeden sürer').toEqual([1, 1]);
    await page.keyboard.press('Escape');
    await page.locator('#hAlbum').click();
    await expect(page.locator('.yavruKart:not(.kapali)')).toHaveCount(1);
    await expect(page.locator('.yavruKart').first()).toContainText('Limon');
    expect(hatalar).toEqual([]);
});

test('gökyüzü geçişi sürerken haritaya dönülünce eski durak geri gelmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    await page.evaluate(() => { D.no = 3; winWord(); for (let i = 0; i < 400 && !Sahne.S.perde; i++) zaman(1 / 30); });
    expect(await page.evaluate(() => !!Sahne.S.perde)).toBe(true);
    await page.locator('#bQuitTop').click();
    await page.locator('.durak[data-i="0"]').click();
    await sar(page, 2);
    expect(await page.evaluate(() => [G.i, G.state])).toEqual([0, 'playing']);
    expect(hatalar).toEqual([]);
});

test('eski kayıt: sayılar korunur, oynadığı basamağın rotası açık gelir', async ({ page }) => {
    const hatalar = await ac(page, { plays: 31, saved: 24, best: { 1: 900, 2: 0, 3: 460, 4: 0 } });
    await page.locator('#bHarita').click();
    expect(await page.locator('.durak:enabled').evaluateAll((d) => d.map((e) => +e.dataset.i).sort((a, b) => a - b))).toEqual([0, 12]);
    await page.locator('.durak[data-i="12"]').click();
    await page.evaluate(() => winWord());
    const k = await page.evaluate((a) => JSON.parse(localStorage.getItem(a)), KAYIT);
    expect([k.plays, k.saved, k.best[1], k.best[3]]).toEqual([32, 25, 900, 460]);
    expect(hatalar).toEqual([]);
});

test('rekor görünür; yarım durağın puanı korunur; geçilen rekor "Yeni rekor!" olur', async ({ page }) => {
    const hatalar = await ac(page, { plays: 31, saved: 24, best: { 1: 250, 2: 0, 3: 460, 4: 0 } });
    await page.locator('#bPlay').click();
    await expect(page.locator('#rekor')).toHaveText('Rekor 250');
    await page.evaluate(() => winWord());
    const puan = await page.evaluate(() => G.score);
    expect(puan).toBeGreaterThan(100);
    await sar(page, 3); await oyunda(page);
    await page.locator('#bQuitTop').click();
    await page.reload();
    await page.evaluate(() => GORSEL.hazir);
    await page.locator('#bPlay').click();
    expect(await page.evaluate(() => [D.no, G.score])).toEqual([1, puan]);
    await expect(page.locator('#scoreChip')).toHaveText(String(puan));
    await expect(page.locator('#rekor')).toHaveText('Rekor 250');
    await page.evaluate(() => winWord());
    await expect(page.locator('#rekor')).toHaveText('Yeni rekor!');
    await page.evaluate(() => durakAc(0));
    expect(await page.evaluate(() => STATS.best[1])).toBeGreaterThan(250);
    await page.evaluate(() => { STATS.yarim = null; durakAc(0); });
    expect(await page.evaluate(() => [G.score, G.rekor === STATS.best[1]])).toEqual([0, true]);
    expect(hatalar).toEqual([]);
});

test('eksik yıldızın nedeni yazar; kaçırılan atasözü bulunandan az durmaz; paraşütlü sepet panonun üstünde konar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => { durakAc(0); D.no = 3; D.ampul = 1; D.yanlis = 5; winWord(); });
    await sar(page, 3.4);
    await expect(page.locator('#hintBox')).toContainText('3 yıldız için: ampulsüz, en çok 4 yanlış.');
    await page.evaluate(() => { durakAc(15); D.havuz.filter((h) => !D.kelime.w.includes(h)).slice(0, 5).forEach((h) => harfBas(h)); });
    expect(await page.evaluate(() => G.state)).toBe('result');
    await sar(page, 2.4);
    const yer = await page.evaluate(() => { const o = Sahne.olcu(), p = document.getElementById('pano').getBoundingClientRect(); return p.top - (o.sepetY + 44 * o.k); });
    expect(yer, 'sepetin altı panonun üstünde, buluta yer var').toBeGreaterThan(24);
    await sar(page, 1.9);
    expect(await page.evaluate(() => G.state), '4,3. saniyede atasözü hâlâ ekranda').toBe('result');
    await sar(page, 1.2); await oyunda(page);
    expect(hatalar).toEqual([]);
});

test('son durak: 18 yavru tamam olunca tek pencere açılır, albüme gider', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => { for (let i = 0; i < 17; i++) M.durakBitti(STATS, i, 2); durakAc(17); D.no = 3; winWord(); });
    await sar(page, 9);
    await expect(page.locator('#endVeil')).toHaveClass(/show/);
    await expect(page.locator('#endDetail')).toContainText('37 / 54');
    await page.locator('#endAlbum').click();
    await expect(page.locator('.yavruKart:not(.kapali)')).toHaveCount(18);
    expect(hatalar).toEqual([]);
});

// Boylar merkezin (hub) içindeki gerçek çerçeve boyudur: 320×568 → 308×490, 844×390 → 828×328, 1366×768 → 1334×680…
for (const [ad, w, h] of [['küçük telefon', 308, 490], ['telefon dik', 348, 562], ['telefon', 378, 702], ['telefon yatay', 828, 328], ['orta yatay', 651, 313], ['küçük yatay', 552, 258], ['tablet', 768, 956], ['dizüstü', 1248, 632], ['bilgisayar', 1334, 680], ['akıllı tahta', 1888, 992]]) {
    test(`${ad} (${w}×${h}): resim, kutular, bütün harfler ve sahne aynı anda görünür`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const tasan = () => page.evaluate(() => [...document.querySelectorAll('#ad, #menuSoz, #bPlay, .yanDugme, #pano, #resim, #hintBox, #gorev, #bAmpul, .slot, .key, .oy-cip, .oy-yuvarlak, .ustSerit, .rotaAd, .yavruKart, .edu-toast.show')].filter((e) => e.checkVisibility()).filter((e) => {
            const r = e.getBoundingClientRect(), kayan = e.closest('#yol, #albumKutu');
            return r.width && (r.left < -1 || r.right > innerWidth + 1 || (!kayan && (r.top < -1 || r.bottom > innerHeight + 1)) || e.scrollWidth > e.clientWidth + 1);
        }).map((e) => (e.id || e.className) + ' ' + e.textContent.slice(0, 20)));
        expect(await tasan(), 'menü').toEqual([]);
        await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });      // ölçü hemen otursun: bankanın bütün kelimeleri denenir
        for (let i = 0; i < 18; i++) {
            const s = await page.evaluate(async ([n, h]) => {
                for (const t of [1, 2, 3, 4]) STATS.best[t] = 98750;
                durakAc(n);
                document.getElementById('scoreChip').textContent = '98750';      // en uzun puan ve rekor da sığmalı
                const grup = ROTALAR[Math.floor(n / 3)].duraklar[n % 3];
                const sonuc = [];
                for (const k of grup) for (const cozuk of h >= 300 ? [false, true] : [false]) {
                    D.kelime = k; D.havuz = M.havuz(k.w, ROTALAR[Math.floor(n / 3)].dil, ROTALAR[Math.floor(n / 3)].celdirici, Math.random); D.acik.clear();
                    window.kelimeGoster(); if (cozuk) window.ipucuYaz(true);
                    const K = (q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()), P = K('#pano')[0], Q = Sahne.olcu();
                    const parca = ['#resim', '#ipucuYazi', '#bAmpul', '#wordRow', '#kb'].flatMap(K), tas = [...document.querySelectorAll('.key')].map((e) => ({ width: e.offsetWidth, height: e.offsetHeight })), disari = parca.filter((r) => r.top < P.top - 1 || r.bottom > P.bottom + 1 || r.left < P.left - 1 || r.right > P.right + 1).map((r) => [r.left - P.left, r.top - P.top, r.right - P.right, r.bottom - P.bottom].map(Math.round).join()).join(' ; ');
                    const binen = parca.some((a, x) => parca.some((b, y) => y > x && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
                    sonuc.push({ w: k.w, disari, binen, tas: Math.min(...tas.map((r) => Math.min(r.width, r.height))), lamba: Math.min(...K('#bAmpul').map((r) => r.width)), sahne: Math.round(Q.R.h), sepet: Q.sepetY > Q.R.y && Q.sepetY + 44 * Q.k < Q.R.y + Q.R.h + 6 && Q.sepetX - 50 * Q.k > 0 });
                }
                return sonuc;
            }, [i, h]);
            for (const x of s) {
                expect(x, `${i + 1}. durak ${x.w}`).toMatchObject({ disari: '', binen: false, sepet: true });
                expect(x.tas, `${x.w}: harf taşı en az 44 px`).toBeGreaterThanOrEqual(h < 300 ? 40 : 44);      // 568×320'de üç sıra ancak 40 px ile sığar
                expect(x.lamba).toBeGreaterThanOrEqual(43.9);
                expect(x.sahne, `${x.w}: sahne yüksekliği`).toBeGreaterThan(120);
            }
            expect(await tasan(), `${i + 1}. durak`).toEqual([]);
            if (w > 1800) expect(Math.min(...s.map((x) => x.tas)), 'büyük ekranda taş da büyür').toBeGreaterThan(66);
        }
        for (const i of [0, 11, 17]) {      // durak sonu: yavru, yıldızlar ve eksik yıldızın nedeni de panoya sığar
            const son = await page.evaluate((n) => {
                durakAc(n); D.no = 3; D.ampul = 1; D.yanlis = 9; winWord();
                for (let q = 0; q < 160 && !document.querySelector('.sonYildiz'); q++) zaman(1 / 30);
                const P = document.getElementById('pano').getBoundingClientRect();
                return { yazi: document.getElementById('hintBox').textContent, disari: ['resim', 'ipucuYazi', 'bAmpul', 'wordRow', 'kb'].map((x) => document.getElementById(x)).filter((e) => e.checkVisibility()).filter((e) => { const r = e.getBoundingClientRect(); return r.top < P.top - 1 || r.bottom > P.bottom + 1; }).map((e) => e.id) };
            }, i);
            expect(son.yazi).toContain('ampulsüz, en çok 4 yanlış');
            expect(son.disari, `${i + 1}. durağın sonu`).toEqual([]);
            expect(await tasan(), `${i + 1}. durağın sonu`).toEqual([]);
        }
        await page.evaluate(() => { for (let i = 0; i < 9; i++) M.durakBitti(STATS, i, 2); haritaAc(); });
        expect(await tasan(), 'harita').toEqual([]);
        expect(await page.locator('.durak').evaluateAll((d) => Math.min(...d.map((e) => e.getBoundingClientRect().width)))).toBeGreaterThanOrEqual(44);
        await page.evaluate(() => albumAc(menuAc));
        expect(await tasan(), 'albüm').toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

test('ekranda emoji yok; dokunuş click beklemeden, parmak değince işler; ekran dönünce yerleşim yenilenir', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bPlay').click();
    const h = (await kelimeHarfleri(page))[0];
    await page.locator(`.key[data-h="${h}"]`).dispatchEvent('pointerdown', { button: 0, pointerType: 'touch' });
    expect(await page.evaluate((x) => D.acik.has(x), h)).toBe(true);
    const yazi = await page.evaluate(() => { for (let i = 0; i < 18; i++) M.durakBitti(STATS, i, 2); let s = document.body.textContent; haritaAc(); s += document.body.textContent; albumAc(menuAc); return s + document.body.textContent + JSON.stringify(ROTALAR); });
    expect(yazi).not.toMatch(/\p{Extended_Pictographic}/u);
    await page.evaluate(() => durakAc(0));
    await page.setViewportSize({ width: 740, height: 360 });
    await expect(page.locator('body')).toHaveClass(/yatay/);
    await page.evaluate(() => yerlesim());
    expect(hatalar).toEqual([]);
});

test.describe('az hareket', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    test('az hareket isteyende de durak biter, uçan harf çıkmaz', async ({ page }) => {
        const hatalar = await ac(page);
        await page.locator('#bPlay').click();
        for (const h of await kelimeHarfleri(page)) await page.locator(`.key[data-h="${h}"]`).click();
        expect(await page.locator('.ucanHarf').count()).toBe(0);
        await oyunda(page);
        expect(await page.evaluate(() => D.no)).toBe(1);
        expect(hatalar).toEqual([]);
    });
});

test('her kelime yalnız kendi puanını yollar; paraşütle inen kelime puan getirmez', async ({ page }) => {
    await ac(page);
    await page.locator('#bPlay').click();
    const P = [];
    for (let n = 0; n < 2; n++) { const once = await page.evaluate(() => G.score); await page.evaluate(() => winWord()); P.push(await page.evaluate((o) => G.score - o, once)); await sar(page, 3); await oyunda(page); }
    for (const h of (await yanlisHarfler(page)).slice(0, 6)) await page.evaluate((x) => harfBas(x), h);
    expect(await page.evaluate(() => [G.state, D.parasut])).toEqual(['result', 1]);
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue')));
    expect(q.map((k) => [k.score, k.stats.win])).toEqual([[P[0], true], [P[1], true], [0, false]]);
    expect(await page.evaluate(() => STATS.best[1]), 'rekor durağın toplam puanıdır').toBe(P[0] + P[1]);
});

test('resme, kutulara ve panoya uzun basınca tarayıcı menüsü açılmaz', async ({ page }) => {
    await ac(page);
    await page.locator('#bPlay').click();
    const M_ = await page.evaluate(() => ['#cv', '#pano', '#resim', '#hintBox', '#wordRow .slot', '.key'].filter((s) => document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))));
    expect(M_, 'menüsü engellenmeyen yerler').toEqual([]);
});

for (const [w, h] of [[308, 490], [348, 562]]) {
    test(`${w}x${h}: harita ve albümün geri düğmesi ezilmez`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await ac(page);
        const boy = (s) => page.locator(s).evaluate((e) => [e.offsetWidth, e.offsetHeight]);
        await page.evaluate(() => haritaAc());
        const harita = await page.locator('#screen-harita .ustSerit .oy-yuvarlak').evaluateAll((L) => L.map((e) => [e.offsetWidth, e.offsetHeight]));
        await page.evaluate(() => albumAc(menuAc));
        const album = await boy('#aGeri');
        for (const b of [...harita, album]) expect(b).toEqual([48, 48]);
    });
}
