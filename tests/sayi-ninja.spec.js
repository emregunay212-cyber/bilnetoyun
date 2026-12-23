// Sayı Ninja: dokunma, kaydırma, klavye, bölüm akışı, kayıt, her ekranda sığma. Kurallar ve denge: sayi-ninja-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global G, M, V, STATS, SayiCizim, cv, basla, bolum, c2, C, bilgi, HAK_YAZI */
// İlk altısı ekranın kendisi, sonrakiler telefonda iframe'e kalan yer (hub çubuğu düşülmüş)
const EKRANLAR = [[1366, 768], [1280, 720], [390, 780], [360, 640], [320, 568], [844, 390], [390, 724], [320, 512], [844, 344], [640, 314], [568, 274]];
async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.goto('/games/sayi-ninja/index.html');
    await page.evaluate(() => SayiCizim.GORSEL.hazir);
    await expect(page.locator('.bahce')).toHaveCount(5);
    return hatalar;
}
/** Havada en az n fener tepeye varana kadar bekler */
const havada = (page, n = 3) => page.waitForFunction((k) => G.O && G.O.faz === 'dalga' && G.O.fenerler.filter((f) => f.durum === 'ucus' && f.t > 1 && f.t < f.T * 0.6).length >= k, n, { timeout: 15000 });
const fener = (page, dogru) => page.evaluate((d) => { const f = G.O.fenerler.filter((x) => x.durum === 'ucus' && x.dogru === d).sort((a, b) => a.t - b.t)[0]; return f && { id: f.id, x: f.x, y: f.y, yazi: f.yazi }; }, dogru);
const sayac = (page) => page.evaluate(() => [G.O.yakilan, G.O.yanlis]);
const sec = (page, b, n) => page.evaluate(([x, y]) => { G.bahce = x; G.no = y; basla(); }, [b, n]);
/** Bölümü son dalgası bitmiş gibi sonuca götürür; hak 0 ise palamutu bitmiş gibi */
const sonuca = (page, yakilan, yanlis = 0, hak = 5) => page.evaluate(([y, z, h]) => {
    const O = G.O; O.toplam = 20; O.yakilan = y; O.yanlis = z; O.hak = h; O.hakBitti = !h; O.dalgaYakilan = O.dalgaYanlis = 1; O.puan = y * 50; O.dalgaNo = O.bolum.dalgalar.length - 1; O.fenerler = []; O.kuyruk = []; O.faz = 'ara'; O.fazT = 9;
}, [yakilan, yanlis, hak]);

test('fare: tek tık feneri yakar, yanlış fener nedenini söyler', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await expect(page.locator('#kuralKart')).toHaveClass(/show/);
    await expect(page.locator('#kkMetin')).toHaveText('ÇİFT sayıları yak');
    await expect(page.locator('#kkOrnek canvas')).toHaveCount(3);
    await havada(page);
    await expect(page.locator('#kural')).toHaveText('ÇİFT sayıları yak');
    const d = await fener(page, true);
    await page.mouse.click(d.x, d.y);
    expect(await sayac(page)).toEqual([1, 0]);
    await expect(page.locator('#yanan')).toHaveText('1');
    await expect(page.locator('#hak')).toHaveText('5');
    await expect(page.locator('#dalgalar i')).toHaveCount(8);
    const y = await fener(page, false);
    await page.mouse.click(y.x, y.y);
    expect(await sayac(page)).toEqual([1, 1]);
    expect(await page.evaluate(() => G.etiketler.map((e) => e.s))).toEqual([`${y.yazi} tek sayı`]);
    expect(await page.evaluate(() => G.O.puan), 'yanlışta puan eksilmez').toBe(25);
    await expect(page.locator('#hak'), 'yanlış bir palamut götürür, sayaç hep görünür').toHaveText('4');
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });
    test('parmak: tek dokunuş feneri yakar', async ({ page }) => {
        const hatalar = await ac(page);
        await page.locator('#bOyna').tap();
        await havada(page);
        const d = await fener(page, true);
        await page.touchscreen.tap(d.x, d.y);
        expect(await sayac(page)).toEqual([1, 0]);
        expect(hatalar).toEqual([]);
    });
});

test('klavye: oklarla seç, boşlukla yak, P ile mola', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    await page.keyboard.press('ArrowRight');
    const ilk = await page.evaluate(() => G.imlec && G.imlec.id);
    expect(ilk).toBeTruthy();
    await page.evaluate(() => { G.imlec = G.O.fenerler.find((f) => f.durum === 'ucus' && f.dogru); });
    await page.keyboard.press('Space');
    expect(await sayac(page)).toEqual([1, 0]);
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    const t = await page.evaluate(() => G.O.t);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => G.O.t), 'molada zaman durur').toBe(t);
    await page.keyboard.press('Escape');
    await expect(page.locator('#durVeil')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => G.O.t)).toBeGreaterThan(t);
    expect(hatalar).toEqual([]);
});

test('kaydırma: tek şerit iki feneri yakar ve zincir sürer; yanlışa değen şerit kopar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page, 4);
    // Fenerleri tek sıraya diz: doğru, doğru, yanlış, …  (yerler motorun oran koordinatında)
    await page.evaluate(() => { const U = G.O.fenerler.filter((f) => f.durum === 'ucus').sort((a, b) => b.dogru - a.dogru); U.forEach((f, i) => { f.hx = i / (U.length - 1); f.hy = 0.3; f.t = 1.3; f.faz = 0; }); });
    await page.waitForFunction(() => G.O.fenerler.some((f) => f.durum === 'ucus' && f.t > 1.3));     // yeni yerler bir kare sonra hesaplanır
    const P = await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').sort((a, b) => a.x - b.x).map((f) => [f.x, f.y]));
    await page.mouse.move(P[0][0] - 90, P[0][1]); await page.mouse.down();
    await page.mouse.move(P[1][0], P[1][1], { steps: 5 });
    expect(await sayac(page)).toEqual([2, 0]);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => G.O.faz), 'doğrular bitince dalga biter').not.toBe('dalga');
    await havada(page, 4);
    const y = await fener(page, false);
    await page.mouse.move(y.x, y.y); await page.mouse.down();
    expect(await page.evaluate(() => G.O.serit.kopuk)).toBe(true);
    await page.mouse.up();
    expect(hatalar).toEqual([]);
});

test('bölüm geçilince pencere açılmaz, sıradaki bölüm kendiliğinden gelir; kayıt kalıcı', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.fenerDugme:enabled')).toHaveCount(1);
    await page.locator('#bOyna').click();
    await sonuca(page, 19);
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam! Sıradaki: Tek sayılar');
    await expect(page.locator('#sonVeil')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => `${G.bahce}-${G.no} ${G.durum}`), { timeout: 6000 }).toBe('1-2 oyun');
    await page.locator('#bEv').click();
    await expect(page.locator('.fenerDugme:enabled')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.fenerDugme:enabled'), 'kayıt kalıcı').toHaveCount(2);
    expect(await page.evaluate(() => [STATS.bolum['1-1'], STATS.plays, STATS.cuts, STATS.best[1]])).toEqual([3, 1, 19, 950]);
    const q = await page.evaluate(async () => JSON.parse((await window.storage.get('bilnet_score_queue')).value));
    expect(q.at(-1)).toMatchObject({ gameId: 'sayi-ninja', score: 950, tier: 1, stats: { cuts: 19, badCuts: 0 } });
    expect(hatalar).toEqual([]);
});

test('kalınca kaçanlar ve nedenler yazar, aynı bölüm yeniden başlar; son bölümde bitiş penceresi', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await page.evaluate(() => { G.O.kacanlar = ['8', '12']; G.O.yanlislar = [{ yazi: '13', neden: '13 tek sayı' }]; });
    await sonuca(page, 6, 5, 0);
    await expect(page.locator('#sonVeil')).toHaveClass(/show/);
    await expect(page.locator('#sonBas')).toHaveText('Bir daha dene!');
    await expect(page.locator('#sonMetin'), 'neden kaldığı yazar').toContainText('Palamutların bitti');
    await expect(page.locator('#sonListe')).toContainText('13 tek sayı');
    await expect(page.locator('#sonListe')).toContainText('8, 12');
    await page.locator('#bTekrar').click();
    expect(await page.evaluate(() => [G.bahce, G.no, G.durum, G.O.yakilan])).toEqual([1, 1, 'oyun', 0]);
    // Eski oyuncu bahçeleri açık bulur: 5-5'i geçmek 25 bölümü bitirmek değildir
    await sec(page, 5, 5);
    await sonuca(page, 20);
    await expect(page.locator('#sonVeil')).toHaveClass(/gecti/, { timeout: 6000 });
    await expect(page.locator('#sonBas')).toHaveText('Fener Şenliği ışıl ışıl!');
    await expect(page.locator('#sonMetin')).toHaveText('Son bölümü geçtin! 24 bölüm daha seni bekliyor.');
    await page.evaluate(() => { for (let b = 1; b <= 5; b++) for (let n = 1; n <= 5; n++) STATS.bolum[`${b}-${n}`] = 3; });
    await sec(page, 5, 5);
    await sonuca(page, 20);
    await expect(page.locator('#sonBas')).toHaveText('Bütün bahçeler ışıl ışıl!', { timeout: 6000 });
    await expect(page.locator('#sonMetin')).toHaveText('25 bölümü bitirdin. 75 yıldızın 75 tanesi senin.');
    expect(hatalar).toEqual([]);
});

test('ikinci yanlışta nedeni ve yanacak olanlar yazar; dağılan fener yanmış gibi görünmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page, 4);
    for (let i = 0; i < 2; i++) { await page.waitForFunction(() => G.O.sonuk <= 0); const y = await fener(page, false); await page.mouse.click(y.x, y.y); }
    const D = await page.evaluate(() => {
        const F = G.O.fenerler.filter((f) => f.dogru), cizilen = [], asil = SayiCizim.GORSEL.ciz;
        SayiCizim.GORSEL.ciz = (c, ad) => { cizilen.push(ad); };
        const c = document.createElement('canvas').getContext('2d');
        for (const t of [0.05, 0.2, 0.4, 0.6, 0.8]) SayiCizim.fenerler(c, { ...G.O, fenerler: F.map((f) => ({ ...f, durumT: t })) }, 0);
        SayiCizim.GORSEL.ciz = asil;
        return { yazi: G.ucan.filter((u) => u.bilgi).map((u) => u.s).join(' | '), sayilar: F.map((f) => f.yazi), cizilen: [...new Set(cizilen)] };
    });
    expect(D.sayilar.length).toBeGreaterThan(0);
    expect(D.yazi).toContain('2 yanlış oldu');
    for (const s of D.sayilar) expect(D.yazi).toContain(s);
    expect(D.cizilen.filter((a) => a.includes('yanik')), 'altın yalnız yakılan fenerindir').toEqual([]);
    expect(hatalar).toEqual([]);
});

test('palamut bitince bölüm o anda biter, sona kadar oynatılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    await page.evaluate(() => { G.O.hak = 1; });
    const y = await fener(page, false);
    await page.mouse.click(y.x, y.y);
    await expect(page.locator('#hak')).toHaveText('0');
    await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 6000 });
    await expect(page.locator('#sonMetin')).toHaveText('Palamutların bitti, 8 dalga kalmıştı. Önce kuralı oku, sonra dokun.');
    await expect(page.locator('#dalgalar i.bitti'), 'noktalar yazıyla aynı şeyi söyler: palamutun bittiği dalga tamamlanmış sayılmaz').toHaveCount(0);
    expect(hatalar).toEqual([]);
});

test('iki kez kalınan bölüm 6 palamutla başlar, sayaç doğru gösterir; kayıtta izi yok', async ({ page }) => {
    const hatalar = await ac(page), hak = page.locator('#hak');
    await sec(page, 1, 1); await expect(hak).toHaveText('5');
    for (const beklenen of ['5', '6', '6']) {
        await sonuca(page, 3, 5, 0);
        await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 6000 });
        await page.locator('#bTekrar').click(); await expect(hak).toHaveText(beklenen);
        await expect(page.locator('#hakCip'), 'başlangıç sayısı kazanılmış gibi zıplamaz').not.toHaveClass(/artti|azaldi/);
    }
    await sec(page, 1, 2); await expect(hak, 'öbür bölüm etkilenmez').toHaveText('5');
    await sec(page, 1, 1); await sonuca(page, 19); await page.waitForFunction(() => G.durum === 'sonuc');
    await sec(page, 1, 1); await expect(hak, 'geçince sıfırlanır').toHaveText('5');
    expect(await page.evaluate(() => Object.keys(STATS).sort())).toEqual(['acik', 'best', 'bolum', 'cuts', 'plays']);
    expect(hatalar).toEqual([]);
});
test('1-1 kartı palamut kuralını söyler, okunacak kadar kalır; öbür bölümlerde yazmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, 1, 1);
    await expect(page.locator('#kkHak')).toHaveText('Yanlış fener 1 palamut götürür. Bitmesin!');
    await expect(page.locator('#kkHak')).toBeVisible();
    expect(await page.locator('#kkHak img').evaluate((r) => r.complete && r.naturalWidth), 'palamut resmi').toBeGreaterThan(0);
    await expect(page.locator('#kkBilgi')).toHaveText('Fenere dokun ya da parmağını kaydır.');
    expect(await page.evaluate(() => { const O = M.kur(bolum(), V.alan); let t = 0; while (O.faz === 'kural') { M.adim(O, 1 / 60); t += 1 / 60; } return t; }), 'dört satır okunur').toBeGreaterThanOrEqual(3.3);
    await sec(page, 1, 2); await expect(page.locator('#kuralKart')).toHaveClass(/show/); await expect(page.locator('#kkHak')).toBeHidden();
    expect(hatalar).toEqual([]);
});
for (const [w, h] of [[390, 724], [360, 584], [320, 512], [768, 968], [844, 344], [1334, 676]]) {
    test(`${w}×${h}: palamut yazıları fenerlerin üstüne binmez`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const S = await page.evaluate(() => {
            const kutular = [], rr = c2.roundRect.bind(c2), et = C.etiket;
            c2.roundRect = (x, y, en, boy, r) => { kutular.push([x, y, en, boy]); return rr(x, y, en, boy, r); };
            let binen = 0, bakilan = 0, disari = 0, ustuste = 0; const ornek = [];
            for (const [b, n] of [[1, 1], [1, 4], [3, 1], [4, 4], [5, 1], [5, 4]]) for (let k = 0; k < 3; k++) {
                G.bahce = b; G.no = n; basla(); G.durakli = true; const O = G.O;
                for (const yazi of [() => bilgi(9, [HAK_YAZI.yanlis, true]), () => bilgi(9, [HAK_YAZI.temiz, true]), () => bilgi(9, ['2 yanlış oldu', true], ['Bunlar yanacaktı: 12 × 1, 28 − 4, 6 + 6', false])]) {
                    yazi(); kutular.length = 0;
                    for (const u of G.ucan) et(c2, u.s, u.x, u.y, 1, null, u.palamut, u.sik);
                    const L = kutular.slice();
                    if (L.length === 2 && L[0][1] + L[0][3] > L[1][1]) ustuste++;
                    for (const [x, y, en, boy] of L) if (x < 0 || y < V.ust || x + en > V.w || y + boy > V.h) disari++;
                    M.adim(O, 0); let t = 0;
                    const D = M.kur(O.bolum, V.alan); D.hak = 7;
                    while (D.faz !== 'bitti' && t < 40) {
                        M.adim(D, 1 / 20); t += 1 / 20; D.hak = 7;
                        for (const f of D.fenerler) {
                            if (f.durum !== 'ucus' || !M.dokunulur(D, f)) continue;
                            // Dik telefonda tek satır (−1, +1): fenerin gövdesine bile değmez. Ötekilerde ölçüt sayının kendisi; çalıdan yeni çıkan fener (çeyrek yarıçap) sayılmaz
                            const siki = V.dik && L.length === 1, B = M.BICIM[f.b], pay = siki ? B.h * V.r * 0.55 : f.tur === 'kesir' ? 23 : 14;
                            if (f.y > V.alan.alt - (siki ? 0 : V.r / 4)) continue;
                            bakilan++;
                            for (const [x, y, en, boy] of L) if (Math.abs(f.x - x - en / 2) < en / 2 + B.w * V.r * 0.7 && Math.abs(f.y - y - boy / 2) < boy / 2 + pay) { binen++; if (ornek.length < 3) ornek.push([b + '-' + n, f.yazi, L.length, Math.round(f.y), Math.round(y)]); }
                        }
                    }
                }
            }
            return { binen, bakilan, disari, ustuste, ornek };
        });
        expect(S.bakilan).toBeGreaterThan(5000); expect(S.disari, 'yazı ekranda kalır').toBe(0); expect(S.ustuste, 'iki satır birbirine binmez').toBe(0);
        expect(S.binen, JSON.stringify(S.ornek)).toBe(0); expect(hatalar).toEqual([]);
    });
}

test('kenarda duran parmak oyunu kilitlemez; ışık sönükken fenerler solar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    const d = await fener(page, true);
    await page.evaluate(([x, y]) => {
        const cv = document.getElementById('cv'), bas = (id, a, b) => cv.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, clientX: a, clientY: b, bubbles: true, pointerType: 'touch' }));
        bas(51, 4, innerHeight - 4); bas(52, x, y);
    }, [d.x, d.y]);
    expect(await sayac(page)).toEqual([1, 0]);
    const solgun = await page.evaluate(() => {
        const asil = SayiCizim.GORSEL.ciz, c = document.createElement('canvas').getContext('2d'), f = G.O.fenerler.find((x) => x.durum === 'ucus'); let a = 0;
        SayiCizim.GORSEL.ciz = (k) => { a = k.globalAlpha; };
        const olc = (sonuk) => { SayiCizim.fenerler(c, { ...G.O, sonuk, fenerler: [f] }, 0); return a; }, s = [olc(0), olc(0.4)];
        SayiCizim.GORSEL.ciz = asil; return s;
    });
    expect(solgun[0]).toBe(1); expect(solgun[1]).toBeLessThan(0.75);
    expect(hatalar).toEqual([]);
});

test('eski oyuncunun kaydı silinmez, ulaştığı bahçeler açık gelir', async ({ page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem('sayininja_stats')) localStorage.setItem('sayininja_stats', JSON.stringify({ plays: 9, cuts: 210, best: { 1: 1200, 2: 800, 3: 300, 4: 0 } })); });
    const hatalar = await ac(page);
    await expect(page.locator('.bahce:not(.kilitli)')).toHaveCount(4);
    expect(await page.evaluate(() => [STATS.plays, STATS.cuts, STATS.best[2]])).toEqual([9, 210, 800]);
    expect(hatalar).toEqual([]);
});

test('kural değişen bölümde yeni kural fenersiz gösterilir', async ({ page }) => {
    const hatalar = await ac(page);
    await sec(page, 1, 5);
    await havada(page);
    await page.evaluate(() => { G.O.dalgaNo = 1; G.O.fenerler = []; G.O.kuyruk = []; G.O.faz = 'ara'; G.O.fazT = 9; });
    await expect(page.locator('#kkBas')).toHaveText('Yeni kural!');
    await expect(page.locator('#kkMetin')).toHaveText('TEK sayıları yak');
    expect(await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').length)).toBe(0);
    await havada(page);
    await expect(page.locator('#kuralKart')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

for (const [w, h] of EKRANLAR) {
    test(`${w}×${h}: menü, kural ve fenerler sığar; yazılar okunur`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const icinde = async (s) => { for (const b of await page.locator(s).all()) { const k = await b.boundingBox(); expect(k, s).toBeTruthy(); expect(k.x, s).toBeGreaterThanOrEqual(-0.5); expect(k.y, s).toBeGreaterThanOrEqual(-0.5); expect(k.x + k.width, s).toBeLessThanOrEqual(w + 0.5); expect(k.y + k.height, s).toBeLessThanOrEqual(h + 0.5); } };
        await icinde('.oy-kart:visible'); await icinde('.bahce'); await icinde('.fenerDugme'); await icinde('#bOyna');
        for (const b of await page.locator('.bahce, .fenerDugme, #bOyna').all()) { const k = await b.boundingBox(); expect(Math.min(k.width, k.height), 'dokunma alanı').toBeGreaterThanOrEqual(43.5); }
        // en uzun kurallar: kesir, işlem, kat
        for (const [b, n] of [[1, 1], [5, 1], [5, 4], [3, 1], [2, 1]]) {
            await sec(page, b, n);
            await expect(page.locator('#kuralKart')).toHaveClass(/show/);
            await page.waitForTimeout(320); await icinde('#kuralKart');
            const kart = await page.evaluate(() => { const K = document.getElementById('kuralKart'), r = K.getBoundingClientRect(); return { tasma: Math.max(...[K, ...K.children].map((e) => e.scrollWidth - e.clientWidth)), boy: Math.min(...['kkBilgi', 'kkHak'].map((i) => document.getElementById(i)).filter((e) => e && e.offsetHeight).map((e) => parseFloat(getComputedStyle(e).fontSize))), cakisan: [...document.querySelectorAll('#screen-game .oy-cip, .oy-yuvarlak')].filter((x) => { const c = x.getBoundingClientRect(); return c.width && c.left < r.right && c.right > r.left && c.top < r.bottom && c.bottom > r.top; }).length }; });
            expect(kart.tasma, 'kart yazısı taşmaz').toBeLessThanOrEqual(0); expect(kart.boy, 'kart yazısı').toBeGreaterThanOrEqual(15); expect(kart.cakisan, 'kart göstergeleri örtmez').toBe(0);
            await page.evaluate(() => { document.getElementById('kuralKart').classList.remove('show'); document.getElementById('kural').classList.remove('gizli'); });
            await page.waitForTimeout(320);
            await icinde('#kural'); await icinde('#screen-game .oy-cip:visible'); await icinde('.oy-yuvarlak:visible'); await icinde('#hakCip');
            for (const b of await page.locator('.oy-yuvarlak:visible').all()) { const k = await b.boundingBox(); expect(k.width, 'mola ve ev düğmesi ezilmez').toBeGreaterThanOrEqual(43.5); expect(Math.abs(k.width - k.height), 'düğme yuvarlak').toBeLessThanOrEqual(1); }
            const k = await page.evaluate(() => { const e = document.getElementById('kural'), c = e.getBoundingClientRect(); return { boy: parseFloat(getComputedStyle(e).fontSize), satir: c.height, tasma: e.scrollWidth - e.clientWidth, ust: V.ust, alt: c.bottom, cakisan: [...document.querySelectorAll('#screen-game .oy-cip, .oy-yuvarlak')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.left < c.right - 1 && r.right > c.left + 1 && r.top < c.bottom - 1 && r.bottom > c.top + 1; }).length }; });
            expect(k.boy, 'kural yazısı').toBeGreaterThanOrEqual(20); expect(k.tasma, 'kural tek satır').toBeLessThanOrEqual(0);
            expect(k.cakisan, 'kural göstergelerin üstüne binmez').toBe(0); expect(k.alt, 'fenerler kuralın altında').toBeLessThanOrEqual(k.ust + 4);
        }
        // sayı en az 28, kesir en az 22 css pikseli
        const boylar = await page.evaluate(() => {
            const c = document.createElement('canvas').getContext('2d'), B = [];
            Object.defineProperty(c, 'fillText', { value() { B.push(parseFloat(c.font.match(/([\d.]+)px/)[1])); } });
            const o = (b, y) => { B.length = 0; SayiCizim.fener(c, { ...M.coz(y), b }, 0, 0, V.r, { enAz: true }); return Math.min(...B); };
            return { sayi: Math.min(o('yuvarlak', '100'), o('altigen', '36'), o('genis', '12 × 1'), o('genis', '28 − 4')), kesir: Math.min(o('uzun', '9/10'), o('uzun', '3/4')) };
        });
        expect(boylar.sayi).toBeGreaterThanOrEqual(28); expect(boylar.kesir).toBeGreaterThanOrEqual(22);
        expect(hatalar).toEqual([]);
    });
}

test('ekran dönünce fenerler ekranda kalır, bölüm sürer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await havada(page);
    await page.setViewportSize({ width: 780, height: 390 });
    await page.waitForTimeout(150);
    const F = await page.evaluate(() => G.O.fenerler.filter((f) => f.durum === 'ucus').map((f) => [f.x, f.y, innerWidth, innerHeight]));
    expect(F.length).toBeGreaterThan(0);
    for (const [x, y, w, h] of F) { expect(x).toBeGreaterThan(20); expect(x).toBeLessThan(w - 20); expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(h + 60); }
    expect(hatalar).toEqual([]);
});

for (const [w, h, ust] of [[390, 780, 56], [360, 640, 56], [320, 568, 56], [844, 390, 46], [568, 320, 46]]) {
    test(`${w}×${h}: site içinde oyun ekranı doldurur, altta boş şerit kalmaz`, async ({ page, context }) => {
        await page.setViewportSize({ width: w, height: h });
        await seedGuest(context, ['sayi-ninja', 'mp:sayi-ninja']);
        await page.goto('/?oyun=sayi-ninja');
        const c = page.locator('iframe.sn-iframe');
        await expect(c).toBeVisible({ timeout: 15000 });
        await expect.poll(async () => { const k = await c.boundingBox(); return k && [Math.round(k.x), Math.round(k.width), Math.round(h - k.y - k.height)]; }).toEqual([0, w, 0]);
        const k = await c.boundingBox();
        expect(k.y, 'üst çubuğun altından başlar').toBeLessThanOrEqual(ust + 1);
        expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight), 'sayfa kaymaz').toBeLessThanOrEqual(0);
    });
}

test('son dalga biter bitmez sonuç yazılır: o anda çıkan bölümünü kaybetmez, bekleyende ikinci kez yazılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    const kayit = () => page.evaluate(() => [JSON.parse(localStorage.getItem('sayininja_stats') || '{}').plays || 0, JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]').length]);
    await page.locator('#bOyna').click();
    await havada(page);
    // son dalganın son feneri: gerçek tıkla yanar
    await page.evaluate(() => { const O = G.O; O.dalgaNo = O.bolum.dalgalar.length - 1; O.kuyruk = []; O.fenerler = [O.fenerler.find((f) => f.durum === 'ucus' && f.dogru)]; });
    expect(await kayit()).toEqual([0, 0]);
    const d = await fener(page, true);
    await page.mouse.click(d.x, d.y);
    await expect.poll(() => page.evaluate(() => G.O.faz)).not.toBe('dalga');
    expect(await page.evaluate(() => (G.durum === 'oyun' ? G.O.yazildi : 'geç kaldı')), 'bölüm kapanışından önce').toBe(true);
    expect(await kayit()).toEqual([1, 1]);
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam!', { timeout: 10000 });
    expect(await kayit()).toEqual([1, 1]);
    expect(hatalar).toEqual([]);
});

test('menüde Enter bölümü başlatır; kilitli bahçe ne istediğini doğru ekle söyler; uzun basınca tarayıcı menüsü açılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    for (const [i, ad] of [[1, "Bambu Bahçesi'nin"], [2, "Kiraz Köprüsü'nün"], [3, "Nilüfer Gölü'nün"], [4, "Kızıl Akçaağaç'ın"]]) {
        await page.locator('.bahce').nth(i).click();
        await expect(page.locator('#menuNot')).toHaveText(`Önce ${ad} son bölümünü geç.`);
    }
    await page.reload();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.durum, G.bahce, G.no])).toEqual(['oyun', 1, 1]);
    expect(await page.evaluate(() => cv.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))), 'menü engellenir').toBe(false);
    await page.locator('#bEv').click();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => G.durum), 'bölümden dönünce de').toBe('oyun');
    expect(hatalar).toEqual([]);
});

/** Dokunma olayı (iki motorda da çalışsın diye elle): ikinci parmak isPrimary değildir ve "click" üretmez */
const parmak = (page, tur, id, x, y, birinci) => page.evaluate(([t, i, a, b, ilk]) => {
    (document.elementFromPoint(a, b) || document.body).dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', isPrimary: !!ilk, clientX: a, clientY: b, bubbles: true, cancelable: true }));
}, [tur, id, x, y, birinci]);
const orta = (page, sec) => page.locator(sec).first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });

test('ekranda duran parmak varken öbür parmak Oyna, Duraklat, Devam et ve bahçe düğmelerine basar; düğmenin dışında kalkarsa saymaz', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    const hatalar = await ac(page);
    const bas = async (sec, kac) => { const o = await orta(page, sec); await parmak(page, 'pointerdown', 72, ...o); await parmak(page, 'pointerup', 72, ...(kac || o)); };
    await parmak(page, 'pointerdown', 71, 4, 655, true);
    await bas('#bOyna', [4, 300]);
    expect(await page.evaluate(() => G.durum), 'düğmeden kayıp kalkan parmak saymaz').toBe('menu');
    const uzun = async (sec) => { const o = await orta(page, sec); await parmak(page, 'pointerdown', 74, ...o); await page.waitForTimeout(1000); await parmak(page, 'pointerup', 74, ...o); };
    await uzun('#bOyna');
    expect(await page.evaluate(() => G.durum), 'düğmenin üstünde uzun duran parmak basmış sayılmaz').toBe('menu');
    await bas('#bOyna');
    expect(await page.evaluate(() => G.durum)).toBe('oyun');
    await page.waitForFunction(() => G.O.faz === 'dalga', null, { timeout: 15000 });
    await bas('#bDur');
    expect(await page.evaluate(() => G.durakli)).toBe(true);
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await bas('#bDevam');
    expect(await page.evaluate(() => G.durakli)).toBe(false);
    await havada(page, 2);                                            // ikinci parmak feneri yine bir kez yakar
    const d = await fener(page, true);
    await parmak(page, 'pointerdown', 73, d.x, d.y); await parmak(page, 'pointerup', 73, d.x, d.y);
    expect(await sayac(page)).toEqual([1, 0]);
    await bas('#bEv');
    expect(await page.evaluate(() => G.durum)).toBe('menu');
    await bas('.bahce:nth-child(2)');
    await expect(page.locator('#bahceAd')).toHaveText('Kiraz Köprüsü');
    await bas('#bOyna');
    expect(await page.evaluate(() => G.durum), 'kilitli bahçede Oyna çalışmaz').toBe('menu');
    expect(hatalar).toEqual([]);
});

test.describe('gerçek dokunuş', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 664 } });
    test('iki parmak: biri dururken Oyna, Duraklat ve Devam et birer kez çalışır', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'iki parmaklı gerçek dokunma yalnız CDP ile gönderilir');
        const hatalar = await ac(page), cdp = await page.context().newCDPSession(page);
        const dokun = (type, ...n) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: n.map(([x, y], i) => ({ x, y, id: i + 1 })) });
        await page.evaluate(() => { window.__tik = []; for (const i of ['bOyna', 'bDur', 'bDevam']) document.getElementById(i).addEventListener('click', () => window.__tik.push(i)); });
        const duran = [4, 655], bas = async (sec) => { const o = await orta(page, sec); await dokun('touchStart', duran, o); await page.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: o[0], y: o[1], id: 2 }] }); await page.waitForTimeout(150); };
        await dokun('touchStart', duran);
        await bas('#bOyna'); await bas('#bDur');
        expect(await page.evaluate(() => [G.durum, G.durakli])).toEqual(['oyun', true]);
        await bas('#bDevam');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(450);
        expect(await page.evaluate(() => [G.durum, G.durakli, window.__tik]), 'her düğme bir kez').toEqual(['oyun', false, ['bOyna', 'bDur', 'bDevam']]);
        await page.locator('#bDur').tap();                            // tek parmakla dokunuş eskisi gibi
        expect(await page.evaluate(() => [G.durakli, window.__tik.length])).toEqual([true, 4]);
        expect(hatalar).toEqual([]);
    });
});

test('mola düğmeleri simgeli; basık telefonda pencere ekrana sığar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await page.keyboard.press('p');
    await expect(page.locator('#bBastan')).toHaveText('Baştan başla');
    for (const [w, h] of [[288, 476], [320, 512], [568, 274], [1334, 676]]) {
        await page.setViewportSize({ width: w, height: h });
        const r = () => page.evaluate(() => {
            const k = document.querySelector('#durVeil .oy-kart').getBoundingClientRect();
            return [k.top >= 0 && k.bottom <= innerHeight && k.left >= 0 && k.right <= innerWidth, ...['bBastan', 'bCik', 'bSonEv'].map((i) => { const g = document.querySelector(`#${i} img`); return g && g.complete && g.naturalWidth > 0 ? g.dataset.ikon : 'yok'; })];
        });
        await expect.poll(r, { message: `${w}×${h}`, timeout: 5000 }).toEqual([true, 'tekrar', 'ev', 'ev']);          // WebKit yeni ölçüyü bir iki kare sonra yerleştirir
    }
    // puanın simgesi yıldız değil: yıldız başarıyı gösterir
    expect(await page.locator('#puanCip img').getAttribute('data-ikon')).toBe('kupa');
    expect(hatalar).toEqual([]);
});
