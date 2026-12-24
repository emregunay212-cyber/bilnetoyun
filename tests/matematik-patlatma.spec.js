// Matematik Patlatma: sürükleme, dokunma, klavye, bölüm akışı, kayıt, her ekranda sığma. Kurallar ve denge: matematik-patlatma-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global G, M, V, cv, STATS, PatlatmaCizim, PatlatmaBolumler, basla, tabelaYaz, tane, kutla, balon, el, $ */
// İlk altısı ekranın kendisi, sonrakiler telefonda iframe'e kalan yer (hub çubuğu düşülmüş)
const EKRANLAR = [[1366, 768], [1280, 720], [390, 780], [360, 640], [320, 568], [844, 390], [390, 724], [360, 584], [320, 512], [844, 344], [568, 274], [1334, 533], [768, 968], [1024, 708], [2528, 1208],
    [992, 680], [1024, 768], [768, 1024], [667, 375], [640, 360], [568, 320], [390, 664], [360, 560],          // 992x680: 1024x768 tablette hub çerçevesi
    [683, 569], [768, 674], [640, 534], [780, 546], [880, 600], [700, 440], [950, 534]];          // yarım ekran pencereler (ilk üçü hub çerçevesi) ve yerleşim sınırları
const DAR = [[667, 329], [667, 285], [640, 264], [740, 314]];          // küçük yatay telefonlar (ikisi tarayıcı çubuğu düşülmüş): tabela en dar burada
/** Yazı payı: Linux ve Android aynı yazıyı %2-3 geniş çizer. 'tam piksel': orada her harfin eni tam piksele yuvarlanır, yazı küçülünce satır aynı
    oranda daralmaz (letter-spacing bunu göstermez). Tabela yazıları, eni CSS round() ile harf harf yuvarlanan kutuya konur */
const yaziPayi = (page, pay) => (pay !== 'tam piksel' ? page.addStyleTag({ content: `*{letter-spacing:${pay}!important}` }) : page.evaluate(async () => {
    await Promise.all([600, 700].map((k) => document.fonts.load(`${k} 20px Fredoka`)));
    const c = document.createElement('canvas').getContext('2d'), asil = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    for (const id of ['islem', 'enAz', 'hOn', 'hSayi', 'hArka']) Object.defineProperty(document.getElementById(id), 'textContent', { get() { return asil.get.call(this); }, set(yazi) {
        asil.set.call(this, ''); c.font = `${getComputedStyle(this).fontWeight} 1000px Fredoka`;
        String(yazi).split('\n').forEach((satir, i) => {
            if (i) this.append('\n');
            if (!satir) return;
            const e = document.createElement('span'); e.append(satir); this.append(e);
            e.style.cssText = `display:inline-block;width:calc(${[...satir].map((h) => `round(${(c.measureText(h).width / 1000).toFixed(4)}em, 1px)`).join(' + ')})`;
        });
    } });
}));
async function ac(page) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    await page.goto('/games/matematik-patlatma/index.html');
    await page.evaluate(() => PatlatmaCizim.hazir);
    await expect(page.locator('.bolumD')).toHaveCount(24);
    return hatalar;
}
/** Bölümü açar; kur verilirse tahtaya bilinen sayıları ve hedefi yazar (rakam: satır satır, '.' = 9) */
const ac_ = (page, no, rakam, hedef) => page.evaluate(([n, r, h]) => {
    basla(n);
    if (r) G.O.tahta.forEach((t, i) => { t.v = r[i] === undefined || r[i] === '.' ? 9 : +r[i]; t.altin = false; });
    if (h) { G.O.hedef = h; G.O.zincir = []; }
}, [no, rakam, hedef]);
const yer = (page, i) => page.evaluate((k) => PatlatmaCizim.orta(k), i);
const cozum = (page) => page.evaluate(() => M.ipucu(G.O));
const durum = (page) => page.evaluate(() => ({ kova: G.O.kova, alev: G.O.alev, zincir: [...G.O.zincir], dogru: G.O.dogru, yanlis: G.O.yanlis }));
async function surukle(page, yol, adim = 4) {
    const P = []; for (const i of yol) P.push(await yer(page, i));
    await page.mouse.move(...P[0]); await page.mouse.down();
    for (const p of P.slice(1)) await page.mouse.move(...p, { steps: adim });
    await page.mouse.up();
}
const kuyruk = (page) => page.evaluate(async () => JSON.parse((await window.storage.get('bilnet_score_queue') || { value: '[]' }).value));
const T6 = { mod: 't', sayi: 6, enAz: 2 };

test('fare: sürükleyince zincir uzar, hedefte patlar, mısırlar kovaya uçar', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await expect(page.locator('#hSayi')).toHaveText(/^\d+$/);
    const yol = await cozum(page), n = yol.length;
    await surukle(page, yol);
    const d = await durum(page);
    expect([d.dogru, d.yanlis, d.alev, d.zincir.length]).toEqual([1, 0, 5, 0]);
    expect(d.kova).toBeGreaterThanOrEqual(n);
    await expect(page.locator('#islem')).toHaveText(/= \d+$/);
    await expect(page.locator('#puan')).toHaveText(String(n * n * 4));
    await expect.poll(() => page.evaluate(() => G.kovada), { message: 'görünen kova motorla eşitlenir' }).toBe(d.kova);
    expect(hatalar).toEqual([]);
});

test('zincir: geri kaydırınca son tane çıkar, bırakınca ceza olmadan silinir', async ({ page }) => {
    await ac(page);
    await ac_(page, '1-1', '11111.....', T6);
    const P = []; for (const i of [0, 1, 2]) P.push(await yer(page, i));
    await page.mouse.move(...P[0]); await page.mouse.down();
    await page.mouse.move(...P[1], { steps: 4 }); await page.mouse.move(...P[2], { steps: 4 });
    expect((await durum(page)).zincir).toEqual([0, 1, 2]);
    await expect(page.locator('#islem')).toHaveText('1 + 1 + 1 = 3');
    await page.mouse.move(...P[1], { steps: 4 });
    expect((await durum(page)).zincir).toEqual([0, 1]);
    await page.mouse.up();
    const d = await durum(page);
    expect([d.zincir.length, d.alev, d.yanlis]).toEqual([0, 5, 0]);
});

test('hızlı parmak: tek harekette geçilen beş tanenin hiçbiri atlanmaz', async ({ page }) => {
    await ac(page);
    await ac_(page, '1-1', '11112', T6);
    await surukle(page, [0, 4], 1);
    expect(await durum(page)).toMatchObject({ dogru: 1, yanlis: 0 });
    expect(await page.evaluate(() => G.O.enUzun)).toBe(5);
});

test('yanlış zincir: bir alev söner, nedeni yazar, hedef ve tahta değişmez', async ({ page }) => {
    await ac(page);
    await ac_(page, '1-1', '45', T6);
    const once = await page.evaluate(() => JSON.stringify([G.O.tahta, G.O.hedef]));
    await surukle(page, [0, 1]);
    expect(await durum(page)).toMatchObject({ alev: 4, yanlis: 1, dogru: 0, zincir: [] });
    await expect(page.locator('#islem')).toHaveText('4 + 5 = 9, hedef 6');
    expect(await page.evaluate(() => JSON.stringify([G.O.tahta, G.O.hedef]))).toBe(once);
    expect(await page.evaluate(() => PatlatmaCizim.ALEVLER.filter((a) => a.yanik).length)).toBe(4);
});

test('klavye: Enter başlatır, oklar ve boşlukla zincir kurulur, P duraklatır', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('#bOyna')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-game')).toHaveClass(/show/);
    await ac_(page, '1-1', '.......24', T6);
    await page.keyboard.press('ArrowLeft');
    expect(await page.evaluate(() => G.imlec), 'ilk ok imleci ortada gösterir').toBe(12);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Space');
    expect((await durum(page)).zincir).toEqual([7]);
    await page.keyboard.press('ArrowRight');
    expect(await durum(page)).toMatchObject({ dogru: 1, yanlis: 0 });
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    const t = await page.evaluate(() => G.t);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => G.t), 'molada oyun ilerlemez').toBe(t);
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 724 } });
    test('dokuna dokuna: zincir durur, uzar, son taneye dokununca kısalır, uzak tane yeniden başlatır', async ({ page }) => {
        const hatalar = await ac(page), dokun = async (i) => page.touchscreen.tap(...await yer(page, i));
        await page.locator('#bOyna').tap();
        await ac_(page, '1-1', '12....3........4....1....', T6);
        await dokun(0); expect((await durum(page)).zincir).toEqual([0]);
        await dokun(1); expect((await durum(page)).zincir).toEqual([0, 1]);
        await dokun(1); expect((await durum(page)).zincir).toEqual([0]);
        await dokun(15); expect((await durum(page)).zincir, 'komşu olmayan tane yeni zincir başlatır').toEqual([15]);
        await dokun(20); expect((await durum(page)).zincir).toEqual([15, 20]);
        await dokun(21);
        expect(await durum(page), '4 + 1 + 9: aşan dokunuş bir alev söndürür').toMatchObject({ alev: 4, yanlis: 1, zincir: [] });
        await dokun(0); await dokun(1); await dokun(6);
        expect(await durum(page)).toMatchObject({ zincir: [], dogru: 1 });
        expect(hatalar).toEqual([]);
    });
    test('iki parmak: duran avuç oyunu kilitlemez, sürükleyen parmağı bozmaz', async ({ page }) => {
        await ac(page);
        await ac_(page, '1-1', '11112', T6);
        const olay = (tip, id, i) => page.evaluate(([t, k, n]) => { const [x, y] = PatlatmaCizim.orta(n); document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: k, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); }, [tip, id, i]);
        await olay('pointerdown', 7, 24);                         // avuç: köşede duruyor
        await olay('pointerdown', 8, 0); await olay('pointermove', 8, 1);
        expect((await durum(page)).zincir).toEqual([0, 1]);
        await olay('pointerdown', 9, 20); await olay('pointermove', 9, 21);        // sürüklerken üçüncü temas sayılmaz
        await olay('pointermove', 8, 4);
        expect(await durum(page)).toMatchObject({ dogru: 1, yanlis: 0 });
        await olay('pointerup', 8, 4); await olay('pointerup', 7, 24);
        expect((await durum(page)).yanlis).toBe(0);
    });
});

test('bölüm bitince kayıt o anda bir kez yazılır, sonraki bölüm kendiliğinden açılır', async ({ page }) => {
    const hatalar = await ac(page);
    await ac_(page, '1-1');
    await page.evaluate(() => { G.O.kova = G.O.gerek - 1; G.kovada = G.atanan = G.O.kova; });
    await surukle(page, await cozum(page));
    expect(await page.evaluate(() => [G.durum, STATS.bolum['1-1'], STATS.plays, STATS.chains])).toEqual(['gecis', 3, 1, 1]);
    const q = await kuyruk(page);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'matematik-patlatma', tier: 1, stats: { chains: 1 } });
    await expect(page.locator('#kutla')).toHaveClass(/show/);
    await expect(page.locator('#kutlaYazi')).toContainText('Sıradaki: 1-2');
    await expect(page.locator('#kutlaYazi')).toContainText('Yıldız puanı: +90');
    await expect(page.locator('#puan')).toHaveText(String(q[0].score));
    await expect(page.locator('#bolumNo')).toHaveText('1-2', { timeout: 20000 });
    expect(await page.evaluate(() => [G.durum, G.O.kova, G.O.alev])).toEqual(['oyun', 0, 5]);
    expect(await kuyruk(page)).toHaveLength(1);
    const p = await page.evaluate(() => [G.O.puan, M.YILDIZ_PUAN]);
    expect(p[0], 'yeni bölüm sıfırdan sayar').toBe(0);
    expect(q[0].score, 'üç yıldızın puanı skorda').toBe(q[0].stats.tilesCleared ** 2 * 4 + 3 * p[1]);
    await page.reload();
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: 1-2');
    await expect(page.locator('.bolumD[data-no="1-2"]')).toBeEnabled();
    await expect(page.locator('.bolumD[data-no="1-3"]')).toBeDisabled();
    expect(hatalar).toEqual([]);
});

test('ocak sönünce pencere açılır, skor yazılmaz, bir daha denenir', async ({ page }) => {
    await ac(page);
    await ac_(page, '1-1', '45', T6);
    for (let i = 0; i < 5; i++) await surukle(page, [0, 1], 2);
    await expect(page.locator('#sonBas')).toHaveText('Ocak söndü, yeniden yakalım!');
    await expect(page.locator('#bTekrar')).toBeFocused();
    expect(await kuyruk(page)).toHaveLength(0);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.durum, G.no, G.O.alev])).toEqual(['oyun', '1-1', 5]);
    await expect(page.locator('#sonVeil')).not.toHaveClass(/show/);
});

test('son bölüm: kutlama penceresi, menüye dönüş', async ({ page }) => {
    await ac(page);
    await ac_(page, '4-6');
    await page.evaluate(() => { G.O.kova = G.O.gerek - 1; });
    await surukle(page, await cozum(page));
    await expect(page.locator('#sonBas')).toHaveText('Lunapark ışıl ışıl!', { timeout: 20000 });
    await page.locator('#bSonEv').click();
    await expect(page.locator('#screen-menu')).toHaveClass(/show/);
});

test('60 saniye yarışı: üçüncü bölümden sonra açılır, süre ilk tanede başlar, bitince puan bir kez yazılır', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.yarisD'), 'yeni oyuncunun menüsü yalın').toHaveCount(0);
    await page.evaluate(() => window.storage.set('matpatlatma_stats', JSON.stringify({ best: { 1: 1200 }, bolum: { '1-1': 3, '1-2': 3, '1-3': 2 }, son: '1-3' })));
    await page.reload();
    await page.locator('.yarisD[data-bolge="1"]').click();
    await expect(page.locator('#bolumNo')).toHaveText('60');
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => G.sure), 'süre kendiliğinden başlamaz').toBe(60);
    await surukle(page, await cozum(page));
    await expect.poll(() => page.evaluate(() => G.sure)).toBeLessThan(60);
    await ac_(page, '1-6', null, null);                       // bölüm olarak: süre yok, alev var
    expect(await page.evaluate(() => [G.yaris, $('bolumNo').textContent])).toEqual([false, '1-6']);
    await page.evaluate(() => { basla('1-6', true); G.O.tahta[0].v = 6; G.O.tahta[1].v = 6; G.O.hedef = { mod: 't', sayi: 8, enAz: 2 }; });
    await surukle(page, [0, 1]);
    expect(await page.evaluate(() => [G.O.alev, G.sure < 55.1, G.durum])).toEqual([5, true, 'oyun']);
    const boy = page.viewportSize();                          // yarışta ekran dönerse süre durur
    await page.setViewportSize({ width: 500, height: 900 });
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    const kalan = await page.evaluate(() => G.sure);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => G.sure)).toBe(kalan);
    await page.setViewportSize(boy);
    await page.locator('#bDevam').click();
    await surukle(page, await cozum(page));
    await page.evaluate(() => { G.sure = 0.05; });
    await expect.poll(() => page.evaluate(() => G.durum)).not.toBe('oyun');
    const p = await page.evaluate(() => G.O.puan), q = await kuyruk(page);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'matematik-patlatma', tier: 1, score: Math.min(300, p) });
    expect(await page.evaluate(() => [STATS.yaris[1], STATS.best[1], STATS.son]), 'yarış kendi rekoruyla kıyaslanır, bölgenin eski en iyisi durur').toEqual([p, 1200, '1-6']);
    await expect(page.locator('#sonBas')).toHaveText('Yeni rekor!', { timeout: 20000 });
    await page.locator('#bTekrar').click();
    expect(await page.evaluate(() => [G.yaris, G.sure, G.durum])).toEqual([true, 60, 'oyun']);
    expect(await kuyruk(page)).toHaveLength(1);
    await page.evaluate(() => { G.sure = 0.05; G.O.dogru = 1; });                 // ikinci yarış puansız biter: rekor eskisi
    await expect(page.locator('#sonBas')).toHaveText('Süre doldu!', { timeout: 20000 });
    await expect(page.locator('#sonMetin')).toContainText(`Bu yarıştaki rekorun ${p} puan.`);
    expect(await kuyruk(page), 'puansız yarış skor göndermez').toHaveLength(1);
    expect(hatalar).toEqual([]);
});

test('eski kayıt korunur, bozuk kayıt oyunu açtırır', async ({ page }) => {
    await ac(page);
    await page.evaluate(() => window.storage.set('matpatlatma_stats', JSON.stringify({ plays: 7, chains: 90, tiles: 300, longest: 8, best: { 1: 900, 2: 400, 3: 0 } })));
    await page.reload();
    await expect.poll(() => page.evaluate(() => [STATS.plays, STATS.chains, STATS.longest, STATS.best[1], STATS.best[2]])).toEqual([7, 90, 8, 900, 400]);
    await page.evaluate(() => window.storage.set('matpatlatma_stats', '{bozuk'));
    await page.reload();
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: 1-1');
});

test('ekran dönünce tahta aynı kalır, zincir silinir, alev düşmez; gizlenince mola', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await ac(page);
    await ac_(page, '1-2', '11112', T6);
    const once = await page.evaluate(() => G.O.tahta.map((t) => t.v).join());
    await page.mouse.move(...await yer(page, 0)); await page.mouse.down(); await page.mouse.move(...await yer(page, 1), { steps: 3 });
    expect((await durum(page)).zincir).toEqual([0, 1]);
    await page.setViewportSize({ width: 780, height: 390 });
    await expect.poll(() => page.evaluate(() => V.duzen)).toBe('yatay');
    expect(await durum(page)).toMatchObject({ zincir: [], alev: 5, yanlis: 0 });
    expect(await page.evaluate(() => G.O.tahta.map((t) => t.v).join())).toBe(once);
    await page.mouse.up();
    await surukle(page, [0, 4], 2);
    expect((await durum(page)).dogru).toBe(1);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
});

test('ipucu: ilk bölümde el gösterir, bekleyince çözüm kıpırdar', async ({ page }) => {
    await ac(page);
    await ac_(page, '1-1');
    await expect.poll(() => page.evaluate(() => !!el())).toBe(true);
    await surukle(page, await cozum(page));
    expect(await page.evaluate(() => el()), 'ilk doğrudan sonra el gider').toBe(null);
    await page.evaluate(() => { G.ipT = 7.9; });
    await expect.poll(() => page.evaluate(() => G.ipucu && G.ipucu.hepsi)).toBe(false);
    await page.evaluate(() => { G.ipT = 12.9; });
    await expect.poll(() => page.evaluate(() => G.ipucu && G.ipucu.hepsi && G.ipucu.yol.length > 1)).toBe(true);
});

test('altın tane: 1-4 açılınca iki kez zıplar; yıldızı ve ışıklı çerçevesiyle aynı sayılı sarı taneden ayrılır', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 390, height: 724 });
    const hatalar = await ac(page);
    await page.evaluate(() => {
        basla('1-4');
        G.O.tahta.forEach((t, i) => { t.v = i === 11 || i === 12 ? 5 : 1; t.altin = i === 12; });
        // her karede altın tanenin üst komşusuyla arasına bakılır: zıplayınca orası boyanır
        window.IZ = []; const r = cv.getContext('2d'), o = cv.width / innerWidth;
        const bak = () => {
            const [x, y] = PatlatmaCizim.orta(12), h = V.hucre, d = r.getImageData((x - h * 0.2) * o, (y - h * 0.72) * o, h * 0.4 * o, h * 0.2 * o).data;
            window.IZ.push([G.balonT > 0, d]); if (!window.IZ.son) requestAnimationFrame(bak);
        };
        bak();
    });
    await expect(page.locator('#balon')).toContainText('altın tane');
    await expect.poll(() => page.evaluate(() => G.balonT), { timeout: 20000 }).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => {                     // zıplama: durgun hâlden belirgin uzaklaşıp dönme (taneler tavaya düşüp yerleşmeden önceki kısım sayılmaz)
        const son = window.IZ.at(-1)[1], L = window.IZ.map(([b, d]) => [b, d.reduce((t, v, i) => t + Math.abs(v - son[i]), 0) / d.length]), bas = L.findIndex((_, i) => L.slice(i, i + 4).every((k) => k[1] < 3)); let n = 0, disari = false;
        for (const [balonda, u] of L.slice(bas)) if (!disari && balonda && u > 12) disari = true; else if (disari && u < 3) { disari = false; n++; }
        return n;
    }), 'balon dururken en az iki kez zıplar').toBeGreaterThanOrEqual(2);
    // aynı sayılı sıradan sarı taneyle piksel piksel karşılaştırma
    const fark = await page.evaluate(() => {
        window.IZ.son = true; const r = cv.getContext('2d'), o = cv.width / innerWidth, h = V.hucre, al = (i) => { const [x, y] = PatlatmaCizim.orta(i); return r.getImageData(Math.round((x - h / 2) * o), Math.round((y - h / 2) * o), Math.round(h * o), Math.round(h * o)).data; };
        const a = al(11), b = al(12); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 120) n++;
        return n / (a.length / 4);
    });
    expect(fark, 'altın tanenin farklı görünen payı').toBeGreaterThan(0.2);
    expect(hatalar).toEqual([]);
});

test('resimler inmezse oyun yine oynanır, aynı resim bir daha istenmez', async ({ page }) => {
    const istek = {};
    await page.route('**/assets/images/oyun/matematik-patlatma/**', (r) => { const u = r.request().url().split('?')[0]; istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    await page.goto('/games/matematik-patlatma/index.html');
    await page.evaluate(() => PatlatmaCizim.hazir);
    await page.locator('#bOyna').click();
    await surukle(page, await cozum(page));
    expect((await durum(page)).dogru).toBe(1);
    await page.waitForTimeout(600);
    expect(Object.values(istek).length).toBeGreaterThan(5);
    expect(Math.max(...Object.entries(istek).filter(([u]) => !/top_sevinc_1/.test(u)).map(([, n]) => n))).toBe(1);
});

for (const pay of ['normal', '.02em', '.03em']) test(`her ekranda tahta, tabela, kova ve düğmeler ekranda; hedefler ve yazılar yeterince büyük (yazı payı ${pay})`, async ({ page }) => {
    test.slow();
    const hatalar = await ac(page);
    await yaziPayi(page, pay);
    for (const [w, h] of EKRANLAR) {
        await page.setViewportSize({ width: w, height: h });
        await expect.poll(() => page.evaluate(() => [G.w, G.h])).toEqual([w, h]);
        const ad = `${w}x${h}`;
        for (const [no, hedef] of [['1-1', { mod: 't', sayi: 6, enAz: 2 }], ['4-6', { mod: 'c', sayi: 48, enAz: 3 }], ['3-1', { mod: 'f', sayi: 7, enAz: 2 }]]) {
            await page.evaluate(([n, H]) => { basla(n); G.O.hedef = H; tabelaYaz(true); }, [no, hedef]);
            const s = await page.evaluate(() => {
                const P = V.pano, r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, ic = ([a, b, c, d]) => a >= -0.5 && b >= -0.5 && c <= innerWidth + 0.5 && d <= innerHeight + 0.5;
                const Y = V.yuz, h = r($('hedef')), i = r($('islem'));
                return { hucre: V.hucre, tahta: ic([P.x, P.y, P.x + P.w, P.y + P.h]), kova: ic([V.kova.x - 50 * V.kova.k, V.kova.y - 94 * V.kova.k, V.kova.x + 50 * V.kova.k, V.kova.y]), top: ic([V.top.x - 34 * V.top.k, V.top.y - 50 * V.top.k, V.top.x + 24 * V.top.k, V.top.y]),
                    alev: V.alev.every((a) => ic([a.x - 14 * a.k, a.y - 40 * a.k, a.x + 14 * a.k, a.y])), dugme: [...document.querySelectorAll('#screen-game button')].map((b) => { const q = r(b); return ic(q) ? Math.min(q[2] - q[0], q[3] - q[1]) : 0; }),
                    hedefIcinde: h[0] >= Y.x - 1 && h[2] <= Y.x + Y.w + 1 && h[1] >= Y.y - 4 && i[3] <= Y.y + Y.h + 5, sayi: parseFloat(getComputedStyle($('hSayi')).fontSize), islem: parseFloat(getComputedStyle($('islem')).fontSize), kovaTahta: V.kova.x - 50 * V.kova.k >= P.x + P.w - 2 || V.kova.y - 94 * V.kova.k >= P.y + P.h || V.kova.y <= P.y };
            });
            const N = `${ad} ${no}`;
            expect(s.hucre, `${N} hücre`).toBeGreaterThanOrEqual(43);
            for (const k of ['tahta', 'kova', 'top', 'alev', 'hedefIcinde', 'kovaTahta']) expect(s[k], `${N} ${k}`).toBe(true);
            expect(Math.min(...s.dugme), `${N} düğme`).toBeGreaterThanOrEqual(43.5);
            expect(s.sayi, `${N} hedef sayısı`).toBeGreaterThanOrEqual(34);
            expect(s.islem, `${N} işlem`).toBeGreaterThanOrEqual(18);
        }
        // Top'un sözleri: hiçbiri ekrandan ya da tahtanın üstüne taşmaz
        expect(await page.evaluate(() => {
            const kotu = [], P = V.pano;
            for (const s of [...PatlatmaBolumler.BOLUMLER.map((b) => b.yeni).filter(Boolean), 'Süre ilk tanede başlar. Yanlış zincir: −5 saniye.']) {
                balon(s, 1); const e = $('balon'), R = document.createRange(), x = e.offsetLeft, y = e.offsetTop, r = x + e.offsetWidth, a = y + e.offsetHeight;
                if (x < 0 || y < 0 || r > innerWidth || a > innerHeight || (R.selectNodeContents(e), R.getBoundingClientRect().width > e.getBoundingClientRect().width) || (r > P.x + 1 && x < P.x + P.w - 1 && a > P.y && y < P.y + P.h - 1)) kotu.push([s, x, y, r, a].join());
            }
            return kotu;
        }), `${ad} balon`).toEqual([]);
        await page.evaluate(() => { STATS.bolum = { '1-3': 3, '2-3': 3, '3-3': 3, '4-3': 3 }; document.getElementById('bEv').click(); });
        expect(await page.evaluate(() => [...document.querySelectorAll('.yarisD')].filter((y) => { const k = y.parentElement.querySelector('.bolgeKonu').getBoundingClientRect(), s = y.firstChild.getBoundingClientRect(), b = y.getBoundingClientRect(); return k.right + 12 > s.left || b.width < 43.5 || b.height < 43.5; }).length), `${ad} yarış düğmesi: konu yazısına en az 12 px`).toBe(0);
        const m = await page.evaluate(() => { const K = $('menuPano'), o = $('bOyna').getBoundingClientRect(), L = [...document.querySelectorAll('.bolumD')].map((e) => e.getBoundingClientRect()); return { yatay: K.scrollWidth - K.clientWidth, oyna: o.top >= 0 && o.bottom <= innerHeight && o.left >= 0 && o.right <= innerWidth, tas: L.filter((b) => b.left < -0.5 || b.right > innerWidth + 0.5).length, boy: Math.min(...L.map((b) => Math.min(b.width, b.height))) }; });
        expect(m.yatay, `${ad} menü yana kaymaz`).toBeLessThanOrEqual(1);
        expect(m.oyna, `${ad} Oyna düğmesi kaydırmadan görünür`).toBe(true);
        expect(m.tas, `${ad} bölüm düğmeleri`).toBe(0);
        expect(m.boy, `${ad} bölüm düğmesi`).toBeGreaterThanOrEqual(43.5);
    }
    expect(hatalar).toEqual([]);
});

// Tabeladaki en uzun yazılar: gerçek zincirle kurulur; yazı boyu varsa küçültme (transform) sayılarak ölçülür
const UZUN = [['t', 22, 2, [6, 1, 1, 6]], ['t', 16, 2, [6, 1, 1, 6, 8]], ['t', 18, 2, [5, 1, 4, 9]], ['t', 30, 2, [2, 1, 1, 3, 4, 5]], ['t', 15, 3, [6, 1, 1, 6, 3]], ['t', 20, 3, [2, 1, 0, 3, 4, 5, 9]], ['t', 15, 3, [9, 6]],
    ['c', 72, 2, [6, 8]], ['c', 18, 3, [2, 3, 2]], ['c', 24, 3, [2, 3, 2, 1, 1, 5]], ['f', 3, 2, [9, 4]]];
for (const pay of ['normal', '.02em', '.03em', 'tam piksel']) test(`işlem ve yanlışın nedeni her ekranda okunur: kesilmez, 14 pikselin altına inmez, hedefi oynatmaz (yazı payı ${pay})`, async ({ page }) => {
    test.slow();
    const hatalar = await ac(page);
    await yaziPayi(page, pay);
    for (const [w, h] of [...DAR, ...EKRANLAR]) {
        await page.setViewportSize({ width: w, height: h });
        await expect.poll(() => page.evaluate(() => [G.w, G.h])).toEqual([w, h]);
        const S = await page.evaluate((L) => L.map(([mod, sayi, enAz, D]) => {
            basla('2-6'); G.O.hedef = { mod, sayi, enAz }; tabelaYaz(true);
            const Y = [0, 1, 2, 3, 4, 5, 11], yer0 = $('hedef').offsetTop; D.forEach((v, i) => { Object.assign(G.O.tahta[Y[i]], { v, altin: false }); });
            const son = D.map((_, i) => tane(Y[i])).pop().pop();
            const e = $('islem'), r = e.getBoundingClientRect(), T = V.tabela, k = V.kT, n = $('enAz').getBoundingClientRect(), a = $('hedef').getBoundingClientRect(), x0 = T.x + 16.5 * k, x1 = T.x + T.w - 16.5 * k;      // çerçevenin iç kenarı
            return { yazi: e.textContent.replace('\n', ' '), tip: son.tip, toplam: M.sonuc(mod, D), hedef: sayi, px: parseFloat(getComputedStyle(e).fontSize) * r.width / e.offsetWidth, icinde: r.left >= x0 && r.right <= x1 && r.bottom <= T.y + T.h - 13 * k + 1 && r.top >= a.bottom - 5, etiket: !n.width || (n.left >= x0 && n.right <= x1), oynadi: $('hedef').offsetTop - yer0 };
        }), UZUN);
        for (const s of S) {
            const N = `${w}x${h} "${s.yazi}"`;
            expect(s.px, `${N} yazı boyu`).toBeGreaterThanOrEqual(13.95);
            expect([s.icinde, s.etiket, s.oynadi], `${N} tabelanın içinde, hedef yerinde`).toEqual([true, true, 0]);
            if (s.tip === 'yanlis') expect(s.yazi, N).toMatch(new RegExp(`(\\b${s.toplam}( oldu)?, hedef ${s.hedef}$)|(^${s.hedef}, ${s.toplam}'(y?[ae]) tam bölünmez$)`));
            else if (s.tip === 'uzadi') expect(s.yazi, N).toMatch(new RegExp(` = ${s.toplam}$`));
            else expect(s.yazi, N).toBe('En az 3 tane birleştir');
        }
        // bölüm sonu kutlaması da ekranda
        expect(await page.evaluate(() => { basla('2-6'); G.O.yildizPuan = 90; kutla(); const y = $('kutlaYildiz'), k = $('kutlaYazi'); return $('kutla').offsetTop >= 0 && $('kutla').offsetTop + k.offsetTop + k.offsetHeight <= innerHeight && k.offsetWidth <= innerWidth && k.offsetTop >= y.offsetTop + y.offsetHeight; }), `${w}x${h} kutlama`).toBe(true);
    }
    expect(hatalar).toEqual([]);
});

test('yazılar: en az 14 px, zıtlık en az 4,5, emoji yok', async ({ page }) => {
    await ac(page);
    const olc = () => page.evaluate(() => {
        const sayi = (s) => (s.match(/[\d.]+/g) || []).map(Number), par = (r) => r.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
        const kotu = [];
        for (const e of document.querySelectorAll('.show *, .screen.show *')) {
            const m = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(''), b = e.getBoundingClientRect();
            if (!m || !b.width || getComputedStyle(e).visibility === 'hidden') continue;
            const s = getComputedStyle(e); let z = null;
            for (let p = e; p && !z; p = p.parentElement) { const q = getComputedStyle(p), g = q.backgroundImage.match(/rgba?\([^)]*\)/g), k = sayi(q.backgroundColor); if (g) z = sayi(g.at(-1)); else if (k.length === 3 || k[3] > 0.85) z = k; }
            if (!z && e.closest('#tabela')) z = [255, 243, 214];
            const [a, c] = [par(sayi(s.color)), par(z || [255, 255, 255])].sort((x, y) => y - x), oran = (a + 0.05) / (c + 0.05);
            if (parseFloat(s.fontSize) < 14 || oran < 4.5 || /\p{Extended_Pictographic}/u.test(m)) kotu.push(`${m} ${s.fontSize} ${oran.toFixed(1)}`);
        }
        return kotu;
    });
    expect(await olc()).toEqual([]);
    for (const no of ['2-4', '3-1', '4-1']) { await ac_(page, no); await page.waitForTimeout(60); expect(await olc(), no).toEqual([]); }
    await page.locator('#bDur').click();
    expect(await olc(), 'mola').toEqual([]);
});

// Yarım ekran pencere: menüde arabaya yer kalmayınca tane boyu eksiye düşüyor, çizim hata verip döngüyü durduruyordu (tahta hiç çizilmiyor, büyütmek de düzeltmiyordu)
for (const [w, h] of [[683, 569], [768, 674], [640, 534], [780, 546], [700, 440]]) test(`yarım ekran pencere ${w}x${h}: menü, oyun, menüye dönüş ve büyütme çalışır`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const hatalar = await ac(page);
    const canli = async (ad) => { const t = await page.evaluate(() => G.t); await expect.poll(() => page.evaluate(() => G.t), { message: `${ad}: döngü yürür`, timeout: 4000 }).toBeGreaterThan(t); };
    const cizildi = () => page.evaluate(() => { const [x, y] = PatlatmaCizim.orta(0), p = cv.getContext('2d').getImageData(Math.round(x * V.o), Math.round((y - V.hucre * 0.3) * V.o), 1, 1).data; return p[3] === 255 && p[0] > 200 && p[1] > 150 && p[2] < 190; });          // ilk tanenin mısır sarısı
    await canli('menü');
    await page.locator('#bOyna').click();
    await canli('oyun');
    await expect.poll(cizildi, { message: 'taneler tahtada' }).toBe(true);
    await surukle(page, await cozum(page));
    await expect.poll(async () => (await durum(page)).kova, { message: 'zincir patlar' }).toBeGreaterThan(0);
    await page.locator('#bEv').click();
    await canli('menüye dönüş');
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect.poll(() => page.evaluate(() => [G.w, V.duzen])).toEqual([1366, 'genis']);
    await canli('büyütünce');
    await page.locator('#bOyna').click();
    await page.setViewportSize({ width: w, height: h });
    await expect.poll(() => page.evaluate(() => G.w)).toBe(w);
    await page.locator('#bEv').click();
    await canli('oynarken yarıma alıp menüye dönünce');
    expect(hatalar).toEqual([]);
});

test('hiçbir pencere boyunda tane boyu eksiye düşmez, çizim hata vermez', async ({ page }) => {
    const hatalar = await ac(page);
    const kotu = await page.evaluate(() => {
        const K = [], c = cv.getContext('2d');
        for (const [w, h] of [[0, 0], [1, 700], [700, 1]]) for (const m of [true, false]) { PatlatmaCizim.yerlesim(cv, w, h, 6, m); if (!(V.hucre > 0)) K.push([w, h, m, V.hucre].join()); }
        for (let w = 280; w <= 1400; w += 40) for (let h = 240; h <= 1000; h += 38) for (const m of [true, false]) {
            PatlatmaCizim.yerlesim(cv, w, h, 6, m);
            const genis = !m && w >= 560;          // daha darı telefon boyları: onları "her ekranda" testi ölçer
            if (!(V.hucre >= (genis ? 38 : 1)) || V.pano.x < -0.5 || V.pano.x + V.pano.w > w + 0.5 || (genis && !(V.tabela.w >= 120))) K.push([w, h, m ? 'menü' : 'oyun', V.duzen, V.hucre, Math.round(V.pano.x), Math.round(V.tabela.w)].join());
        }
        try { for (const [w, h] of [[0, 0], [280, 240], [660, 640], [760, 700], [900, 440]]) for (const m of [true, false]) { PatlatmaCizim.yerlesim(cv, w, h, 5, m); PatlatmaCizim.sahne(c, G.O, { t: 1, dt: 0, bolge: 1, kovada: 0, ipucu: null, el: null, imlec: -1, tanit: -1, basili: -1 }); } } catch (e) { K.push(e.message); }
        return K;
    });
    expect(kotu).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('hub: oyun çerçevede açılır, klavye tıklamadan çalışır', async ({ page, context }) => {
    await seedGuest(context, ['matematik-patlatma', 'mp:matematik-patlatma']);
    await page.goto('/?oyun=matematik-patlatma');
    const f = page.frameLocator('.mtp-iframe');
    await expect(f.locator('#bOyna')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.mtp-iframe')).toHaveAttribute('src', /[?](v=2|h=)/);
    await expect(f.locator('#bOyna')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(f.locator('#screen-game')).toHaveClass(/show/);
});
