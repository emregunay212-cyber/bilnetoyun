// Kesir 2048 "Pizzacı Zıp": kaydırma, servis, klavye, bölüm akışı, kayıt, dilimin doğruluğu, her ekranda sığma. Kurallar ve denge: kesir-2048-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

/* global G, STATS, KesirCizim, KesirMotor, KesirBolumler, EduKit, basla, hamle, menuye, siparis, gosterge, serit, islemYaz, YAZILAR */
const T = 24;
// İlk sekizi ekranın kendisi, sonrakiler iframe'e kalan yer (hub çubuğu düşülmüş)
const EKRANLAR = [[1366, 768], [1366, 625], [1920, 945], [2560, 1300], [390, 780], [360, 640], [320, 568], [844, 390], [1334, 533], [768, 968], [390, 724], [320, 512], [844, 344], [667, 329], [568, 274], [992, 676], [992, 1274], [720, 445], [620, 560], [780, 314], [736, 368], [800, 234], [640, 234], [600, 440], [375, 497], [360, 484], [360, 556], [320, 424]];
/** Pencerenin kartı ekranda, içindeki her şey kartın içinde (ekranla karşılaştırmak yetmez: karttan taşan kutu ekranda kalabilir) */
const karttaMi = (page, pencere) => page.evaluate((v) => {
    const kart = document.querySelector(v + ' .oy-kart'), k = kart.getBoundingClientRect(), K = [];
    if (k.left < -0.6 || k.top < -0.6 || k.right > innerWidth + 0.6 || k.bottom > innerHeight + 0.6) K.push(`kart ekrandan taşıyor ${[k.left, k.top, k.right, k.bottom].map(Math.round)}`);
    kart.querySelectorAll('*').forEach((e) => {
        const r = e.getBoundingClientRect(), pay = Math.min(r.left - k.left, r.top - k.top, k.right - r.right, k.bottom - r.bottom);
        if (r.width && pay < 4) K.push(`${e.id || e.className || e.tagName} kartın kenarını ${Math.round(4 - pay)} px geçiyor`);
    });
    const c = kart.querySelector('#ciftler');
    if (c && (c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1)) K.push('dilimlerin bir kısmı görünmüyor, kaydırmak gerekiyor');
    return K;
}, pencere);
async function ac(page, resimsiz) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    if (!resimsiz) {
        page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
        page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    }
    await page.goto('/games/kesir-2048/index.html');
    await expect(page.locator('.dukkan')).toHaveCount(4);
    if (!resimsiz) await page.waitForFunction(() => KesirCizim.surum >= 6);
    return hatalar;
}
/** Bölümü sabit tezgâhla kurar: hucre [değer | 0], siparis [değer] */
const kur = (page, ad, hucre, istek) => page.evaluate(([a, H, L]) => {
    const Mo = KesirMotor; basla(a, 7); const S = G.S;
    if (H) S.hucre = H.map((v, i) => (v ? { id: 900 + i, v, payda: Mo.sadePayda(v), tur: 'domates' } : null));
    if (L) { S.sip = L.map((v, no) => ({ no, v, payda: v === 24 ? 1 : Mo.sadePayda(v) })); KesirCizim.musterileriKur(S, 0); }
    siparis(); gosterge();
}, [ad, hucre, istek]);
const yer = (page, i) => page.evaluate((k) => KesirCizim.merkez(k), i);
const ozet = (page) => page.evaluate(() => { const S = G.S; return { hamle: S.hamle, zeytin: S.zeytin, sip: S.sip.length, durum: S.durum, dolu: S.hucre.filter(Boolean).length }; });
const YON = { sag: [1, 0], sol: [-1, 0], yukari: [0, -1], asagi: [0, 1] };
async function kaydir(page, yon, birak = true) {
    const { width: w, height: h } = page.viewportSize(), [dx, dy] = YON[yon], x = w / 2, y = h * 0.62;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx * 75, y + dy * 75, { steps: 4 });
    if (birak) await page.mouse.up();
}
const tikla = async (page, i) => { await page.waitForTimeout(160); await page.mouse.click(...await yer(page, i)); };
/** Şeritte görünen her yazıyı oyun saatiyle biriktirir: YAZILAR = [[yazı, saniye], …] */
const yaziTut = (page) => page.evaluate(() => { const s = document.getElementById('serit'); window.YAZILAR = []; new MutationObserver(() => { const t = s.textContent; if (t && (!YAZILAR.length || YAZILAR.at(-1)[0] !== t)) YAZILAR.push([t, KesirCizim.V.t]); }).observe(s, { childList: true, subtree: true }); });
const yazilanlar = (page) => page.evaluate(() => YAZILAR.map((y) => y[0]));
const kuyruk = (page) => page.evaluate(async () => { const r = await window.storage.get('bilnet_score_queue'); return r && r.value ? JSON.parse(r.value) : []; });

test('fare: 1-1 kaydır, dokun, kaydır; parmak kalkmadan birleşir, sıradaki bölüm kendiliğinden gelir, kayıt kalıcı', async ({ page }) => {
    const hatalar = await ac(page);
    await expect(page.locator('.bolumDugme:enabled')).toHaveCount(1);
    await yaziTut(page);
    await page.locator('#bOyna').click();
    await expect(page.locator('#serit')).toHaveText('Kaydır, aynı dilimler birleşsin.');
    await expect(page.locator('#balonIc')).toHaveAttribute('aria-label', 'Sipariş: bir tam pizza');
    expect(await page.evaluate(() => KesirCizim.V.el.tip), 'el kaydırmayı gösterir').toBe('kaydir');
    await kaydir(page, 'sag', false);
    expect((await ozet(page)).hamle, 'parmak kalkmadan işler').toBe(1);
    await page.mouse.up();
    expect((await ozet(page)).hamle, 'bir dokunuşta bir hamle').toBe(1);
    await expect(page.locator('#balonIc')).toHaveAttribute('aria-label', 'Sipariş: yarım');
    await expect.poll(() => yazilanlar(page), 'işlem okunur, sonra ne yapılacağı yazar').toEqual(['Kaydır, aynı dilimler birleşsin.', '12+12=1', '12 dilimine dokun.']);
    expect(await page.evaluate(() => YAZILAR[2][1] - YAZILAR[1][1]), 'işlem en az bir saniye görünür').toBeGreaterThan(1);
    const el = await page.evaluate(() => KesirCizim.V.el);
    expect(el.tip, 'el dokunmayı gösterir').toBe('dokun');
    await tikla(page, el.i);
    expect(await ozet(page)).toMatchObject({ sip: 1, zeytin: 4 });
    for (let k = 0; k < 6 && (await ozet(page)).durum === 'oyun'; k++) for (const y of ['sag', 'asagi', 'sol', 'yukari']) { if ((await ozet(page)).durum === 'oyun') await kaydir(page, y); }
    expect((await ozet(page)).durum).toBe('kazandi');
    await expect(page.locator('.edu-toast.show')).toContainText('Bölüm tamam! Sıradaki: 1-2');
    await expect(page.locator('#sonVeil')).not.toHaveClass(/show/);
    await expect.poll(() => page.evaluate(() => `${G.B.ad} ${G.durum}`), { timeout: 8000 }).toBe('1-2 oyun');
    await page.locator('#bDur').click(); await page.locator('#bCik').click();
    await expect(page.locator('.bolumDugme:enabled')).toHaveCount(2);
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna · 1-2');
    await page.reload();
    await expect(page.locator('.bolumDugme:enabled'), 'kayıt kalıcı').toHaveCount(2);
    expect(await page.evaluate(() => [STATS.plays, STATS.bolum['1-1'] >= 1, STATS.tams >= 2, STATS.best[1] >= 100])).toEqual([1, true, true, true]);
    expect(hatalar).toEqual([]);
});

test('bölüm kazanılınca hemen çıkılsa da yıldız ve puan yazılmıştır, iki kez yazılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '2-1', [6, 0, 3, 0, 0, 0, 0, 0, 0], [6]);
    await page.evaluate(() => { STATS.bolum['2-1'] = 0; });
    await tikla(page, 0);
    await page.evaluate(() => menuye());                              // kutlamayı beklemeden
    const S = await page.evaluate(async () => JSON.parse((await window.storage.get('kesir2048_stats')).value));
    expect([S.plays, S.bolum['2-1'], S.son]).toEqual([1, 3, '2-2']);
    await page.waitForTimeout(3200);
    const q = await kuyruk(page);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'kesir-2048', tier: 2, stats: { tams: 0 } });
    expect(typeof q[0].stats.maxTile).toBe('number');
    expect(await page.evaluate(() => [G.durum, STATS.plays]), 'menüden kendiliğinden bölüme atlamaz').toEqual(['menu', 1]);
    expect(hatalar).toEqual([]);
});

test('yanlış dilim: bir zeytin gider, iki kesir yazar, balonda resim açılır; dört yanlışta neyi karıştırdığı resimle görünür', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '2-5', [6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], [12, T]);
    await expect(page.locator('#balonIc canvas'), 'bu bölümde yalnız sayı').toHaveCount(0);
    await tikla(page, 0);
    expect(await ozet(page)).toMatchObject({ zeytin: 3, sip: 3 });
    await expect(page.locator('#serit')).toHaveText('Bu 14. Müşteri 12 istiyor.');
    await expect(page.locator('#serit canvas')).toHaveCount(2);
    await expect(page.locator('#balonIc canvas'), 'yanlıştan sonra resim açılır').toHaveCount(1);
    await expect(page.locator('#zeytinler .gitti')).toHaveCount(1);
    await page.mouse.click(...await yer(page, 0));
    expect((await ozet(page)).zeytin, 'çift dokunuş iki hak götürmez').toBe(3);
    for (let z = 2; z >= 0; z--) { await page.waitForFunction(() => performance.now() > G.kilit); await tikla(page, z ? 0 : 15); expect((await ozet(page)).zeytin).toBe(z); }
    await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 6000 });
    await expect(page.locator('#sonBas')).toHaveText('Zeytinler bitti!');
    await expect(page.locator('.cift')).toHaveCount(2);
    await expect(page.locator('.cift .kesir').first()).toHaveAttribute('aria-label', 'dörtte bir');
    expect(await kuyruk(page), 'kalınan bölüm puan göndermez').toEqual([]);
    await page.keyboard.press('Enter');
    expect(await ozet(page)).toMatchObject({ zeytin: 4, hamle: 0, durum: 'oyun' });
    expect(await page.evaluate(() => G.B.ad)).toBe('2-5');
    expect(hatalar).toEqual([]);
});

test('kayıp penceresi açıkken telefon dönerse dilimler yeni boya uyar, karttan taşmaz', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 724 });
    const hatalar = await ac(page);
    await kur(page, '1-4', [6, 18, 12], [12, T]);
    for (let z = 3; z >= 0; z--) { await page.waitForFunction(() => performance.now() > G.kilit); await tikla(page, z % 2 ? 0 : 1); expect((await ozet(page)).zeytin).toBe(z); }
    await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 20000 });
    for (const [w, h] of [[360, 724], [780, 314], [800, 234], [360, 724]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForFunction(([a, b]) => KesirCizim.V.w === a && KesirCizim.V.h === b, [w, h]);
        await expect(page.locator('.cift')).toHaveCount(2);
        await expect.poll(() => karttaMi(page, '#sonVeil'), { message: `${w}×${h}`, timeout: 15000 }).toEqual([]);
    }
    await page.locator('#bTekrar').click();
    expect(await ozet(page)).toMatchObject({ zeytin: 4, hamle: 0, durum: 'oyun' });
    expect(hatalar).toEqual([]);
});

test('kayıp penceresi her telefon boyunda sığar, yazı %5 geniş çizilse de; sığmayacak kadar alçakta yalnız dilimler kayar', async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 375, height: 497 });
    const hatalar = await ac(page);
    await kur(page, '1-4', [6, 18, 12], [12, T]);                     // yarım isteyene bir çeyrek, bir dörtte üç: iki ayrı çift
    for (let z = 3; z >= 0; z--) { await page.waitForFunction(() => performance.now() > G.kilit); await tikla(page, z % 2 ? 0 : 1); expect((await ozet(page)).zeytin).toBe(z); }
    await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 20000 });
    const boy = async (w, h) => { await page.setViewportSize({ width: w, height: h }); await page.waitForFunction(([a, b]) => KesirCizim.V.w === a && KesirCizim.V.h === b, [w, h]); await expect(page.locator('.cift')).toHaveCount(2); };
    const kucuk = () => page.evaluate(() => [...document.querySelectorAll('#sonVeil button')].map((e) => e.offsetHeight).concat([...document.querySelectorAll('.cift canvas')].map((e) => e.offsetWidth - 6)).filter((x) => x < 44));
    // önce telefonun bütün ekranı, sonra site çubuğu düşülmüşü
    const BOY = [[320, 480], [320, 568], [360, 560], [375, 553], [390, 664], [568, 320], [640, 360], [844, 390], [320, 424], [320, 512], [360, 504], [375, 497], [390, 608], [568, 274], [640, 314], [844, 344], [320, 398], [360, 484], [412, 548], [590, 604]];
    for (const em of [0, 0.02, 0.03]) {
        await page.evaluate((e) => { const s = document.getElementById('genisYazi') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'genisYazi' })); s.textContent = e ? `body *{letter-spacing:${e}em!important}` : ''; }, em);
        for (const [w, h] of BOY) {
            await boy(w, h);
            await expect.poll(() => karttaMi(page, '#sonVeil'), { message: `${w}×${h}, yazı +${em}em`, timeout: 15000 }).toEqual([]);
            expect(await kucuk(), `${w}×${h}: düğme en az 44, dilim en az 50 px`).toEqual([]);
        }
    }
    await boy(320, 300);
    const gorunen = (s) => page.evaluate((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(), u = document.elementFromPoint(r.left + r.width / 2, r.bottom - 3); return r.top >= 0 && r.bottom <= innerHeight && !!u && (u === e || e.contains(u)); }, s);
    for (const s of ['#sonBas', '#bTekrar', '#bSonEv']) await expect.poll(() => gorunen(s), { message: s }).toBe(true);
    expect(await gorunen('.cift:last-child'), 'bu boyda ikinci çift aşağıda kalır').toBe(false);
    const k = await page.locator('#ciftler').boundingBox();
    await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await page.mouse.wheel(0, 300);
    await expect.poll(() => gorunen('.cift:last-child'), { message: 'kaydırınca görünür' }).toBe(true);
    await page.locator('#bTekrar').click();
    expect(await ozet(page)).toMatchObject({ zeytin: 4, hamle: 0, durum: 'oyun' });
    expect(hatalar).toEqual([]);
});

test('üç yıldız alınmayınca nedeni yazar', async ({ page }) => {
    const hatalar = await ac(page);
    for (const [ek, soz, y] of [[{ yanlis: 1 }, 'Yanlış yapmadan bitir', 2], [{ hamle: 99 }, 'Daha az hamleyle bitir', 2], [{ kurtarma: 1 }, 'Tezgâh dolmadan bitir', 2], [{ yanlis: 3 }, 'Yanlış yapmadan bitir', 1]]) {
        await kur(page, '1-2', [6, 0, 0, 0, 0, 0, 0, 0, 0], [6]);
        await page.evaluate((e) => Object.assign(G.S, e), ek);
        await tikla(page, 0);
        await expect(page.locator('#serit')).toContainText(soz);
        await expect(page.locator('#kutlaY img:not(.bos)')).toHaveCount(y);
    }
    expect(hatalar).toEqual([]);
});

test('bütün pizza isteyene dilim verilmez, hak gitmez; denk kesir kabul edilir ve eşitlik yazar', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '4-5', [12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], [T, 12, T]);
    await tikla(page, 0);
    await expect(page.locator('#serit')).toHaveText('Bu müşteri bütün pizza istiyor. Kaydır.');
    expect((await ozet(page)).zeytin).toBe(4);
    await page.evaluate(() => { G.S.sip = [{ no: 0, v: 12, payda: 8 }, { no: 1, v: 24, payda: 1 }]; siparis(); });
    await expect(page.locator('#balonIc')).toHaveAttribute('aria-label', 'Sipariş: sekizde dört');
    await tikla(page, 0);
    await expect(page.locator('#serit')).toHaveText('12=48');
    expect(await ozet(page)).toMatchObject({ zeytin: 4, sip: 1 });
    expect(hatalar).toEqual([]);
});

test('denk dükkânında ekranda yazan işlem: 1/4 + 3/4 = 4/4 = 1; hiçbir bölümde eşitliğin iki yanı aynı yazılmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '4-1', [6, 18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], [T, 12]);
    await kaydir(page, 'sol');
    await expect(page.locator('#serit')).toHaveText('14+34=44=1');
    expect(await page.locator('#serit .kesir').evaluateAll((L) => L.map((e) => e.getAttribute('aria-label')))).toEqual(['dörtte bir', 'dörtte üç', 'dörtte dört', 'bir tam']);
    const S = await page.evaluate(() => {                             // 24 bölümde gerçek hamlelerin işlemleri, ekrana yazıldığı biçimiyle
        const Mo = KesirMotor, kotu = new Set(); let n = 0, tam = 0;
        for (const B of KesirBolumler.BOLUM) for (let k = 0; k < 4; k++) {
            const D = Mo.kur(B, k * 53 + 9); D.sip = [{ no: 0, v: 24, payda: 1 }]; for (let i = 1; i < 99; i++) D.sip.push({ no: i, v: 24, payda: 1 });
            for (let i = 0; i < 80; i++) {
                const y = ['sol', 'asagi', 'sag', 'yukari'].find((q, j) => Mo.dene(D.hucre, D.w, D.h, ...Mo.YON[q]).oynadi && (j + i) % 3) || ['yukari', 'sag', 'asagi', 'sol'].find((q) => Mo.dene(D.hucre, D.w, D.h, ...Mo.YON[q]).oynadi);
                for (const b of Mo.kaydir(D, y).birlesen) {
                    const e = document.createElement('div'); e.append(...islemYaz(b.islem)); n++;
                    const yanlar = [...e.childNodes].map((c) => (c.nodeType === 3 ? c.data : c.children.length ? `(${c.children[0].textContent}/${c.children[2].textContent})` : c.textContent)).join('').split('=');
                    if (new Set(yanlar).size !== yanlar.length) kotu.add(yanlar.join(' = '));
                    if (/\((\d)\/\1\)$/.test(yanlar.at(-2))) tam++;
                }
            }
        }
        return { kotu: [...kotu], n, tam };
    });
    expect(S.kotu).toEqual([]);
    expect(S.n).toBeGreaterThan(1500); expect(S.tam, 'n/n = 1 yazılan işlem').toBeGreaterThan(20);
    expect(hatalar).toEqual([]);
});

test('birleşmeyen dilimler: nedenini yazar, hamle sayılmaz; yeni yazılmış işlemin üstüne yazmaz', async ({ page }) => {
    const hatalar = await ac(page), oku = () => page.evaluate(() => { const V = KesirCizim.V; return V.t - G.yazT > 1.3; });
    for (const [ad, H, yon, soz] of [['1-2', [6, 12, 0, 0, 0, 0, 0, 0, 0], 'sol', '14 ile 12 aynı değil, birleşmez.'], ['1-3', [0, 0, 18, 0, 0, 18, 0, 0, 0], 'yukari', '34 ile 34 bir tamı geçer, birleşmez.']]) {
        await kur(page, ad, H, [T, 12]);
        const ilk = await page.locator('#serit').textContent();
        await kaydir(page, yon);
        await expect(page.locator('#serit'), 'bölüm sözü okunmadan silinmez').toHaveText(ilk);
        await expect.poll(oku).toBe(true);
        await kaydir(page, yon);
        await expect(page.locator('#serit')).toHaveText(soz);
        expect(await ozet(page)).toMatchObject({ hamle: 0, dolu: 2, zeytin: 4 });
    }
    await kur(page, '1-2', [6, 0, 0, 0, 0, 0, 0, 0, 0], [T, 12]);
    const ilk = await page.locator('#serit').textContent();
    await expect.poll(oku).toBe(true);
    await kaydir(page, 'sol');
    await expect(page.locator('#serit'), 'tek dilim kenarda: açıklanacak bir şey yok').toHaveText(ilk);
    expect(hatalar).toEqual([]);
});

test('ağır basan çocuk: 0,75 sn süren dokunuş dilimi verir; çok uzunu vermez, ne yapacağını yazar, hak gitmez', async ({ page }) => {
    const hatalar = await ac(page);
    const bas = async (ms) => { await page.mouse.move(...await yer(page, 0)); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); };
    await kur(page, '1-4', [12, 6, 0, 0, 0, 0, 0, 0, 0], [12, T]);
    await bas(750);
    expect(await ozet(page)).toMatchObject({ sip: 1, zeytin: 4 });
    await kur(page, '1-4', [12, 6, 0, 0, 0, 0, 0, 0, 0], [6, T]);
    await bas(1300);
    expect(await ozet(page)).toMatchObject({ sip: 2, zeytin: 4, hamle: 0 });
    await expect(page.locator('#serit')).toHaveText('Dilime kısa dokun.');
    expect(hatalar).toEqual([]);
});

test('parmaklar: duran parmak engel olmaz ve kalkınca servis yapmaz; titrek dokunuş hiçbir şey yapmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '1-6', [12, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [12, T, 12, T]);
    const p = (tur, id, x, y) => page.evaluate(([t, i, a, b]) => { document.getElementById('cv').dispatchEvent(new PointerEvent(t, { pointerId: i, clientX: a, clientY: b, bubbles: true, cancelable: true, pointerType: 'touch', button: 0 })); }, [tur, id, x, y]);
    const [x, y] = await yer(page, 0), [ux, uy] = await yer(page, 9);
    // 12 px titreyen parmak: ne hamle ne servis
    await p('pointerdown', 5, x, y); await p('pointermove', 5, x + 12, y + 3); await p('pointerup', 5, x + 12, y + 3);
    expect(await ozet(page)).toMatchObject({ hamle: 0, sip: 4, dolu: 2 });
    // tarayıcının iptal ettiği dokunuş
    await p('pointerdown', 6, x, y); await p('pointercancel', 6, x, y); await p('pointerup', 6, x, y);
    expect(await ozet(page)).toMatchObject({ hamle: 0, sip: 4 });
    // başparmak dilimin üstünde duruyor, öteki parmak kaydırıyor
    await p('pointerdown', 7, x, y); await page.waitForTimeout(300);
    await p('pointerdown', 8, ux, uy); await p('pointermove', 8, ux + 80, uy + 4);
    expect((await ozet(page)).hamle, 'öteki parmak kaydırır').toBe(1);
    await p('pointermove', 8, ux + 200, uy + 4); await p('pointerup', 8, ux + 200, uy + 4);
    expect((await ozet(page)).hamle, 'tek kaydırma tek hamle').toBe(1);
    await page.waitForTimeout(400);
    await p('pointerup', 7, x, y);
    expect(await ozet(page), 'duran parmağın kalkması servis değildir').toMatchObject({ hamle: 1, sip: 4, zeytin: 4 });
    // kısa ve kıpırtısız dokunuş verir
    const i = await page.evaluate(() => G.S.hucre.findIndex((t) => t && t.v === 12)), [a, b] = await yer(page, i);
    await p('pointerdown', 9, a, b); await p('pointermove', 9, a + 4, b + 2); await p('pointerup', 9, a + 4, b + 2);
    expect((await ozet(page)).sip).toBe(3);
    expect(await page.evaluate(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.getElementById('cv').dispatchEvent(e); return e.defaultPrevented; }), 'uzun basınca menü açılmaz').toBe(true);
    expect(hatalar).toEqual([]);
});

test('klavye: menüde Enter başlatır; oklar, WASD imleci, boşluk, Z ve P', async ({ page }) => {
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [G.durum, G.B.ad])).toEqual(['oyun', '1-1']);
    await page.keyboard.press('ArrowRight');
    expect((await ozet(page)).hamle).toBe(1);
    const h = await page.evaluate(() => G.S.hucre.findIndex(Boolean));
    await page.keyboard.press('Space');
    expect((await ozet(page)).sip, 'ilk basış yalnız imleci gösterir').toBe(2);
    expect(await page.evaluate(() => KesirCizim.V.imlec)).toBe(h);
    await page.keyboard.press('d'); await page.keyboard.press('a');
    expect(await page.evaluate(() => KesirCizim.V.imlec % 3)).toBe(Math.max(0, h % 3 === 2 ? 1 : h % 3));
    await page.evaluate((i) => { KesirCizim.V.imlec = i; }, h);
    await page.keyboard.press('Space');
    expect((await ozet(page)).sip).toBe(1);
    const oncesi = await page.evaluate(() => { G.S.durum = 'oyun'; return JSON.stringify(G.S.hucre); });
    const yon = await page.evaluate(() => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][['yukari', 'asagi', 'sol', 'sag'].findIndex((y) => { const r = KesirMotor.dene(G.S.hucre, 3, 3, ...KesirMotor.YON[y]); return r.oynadi && !r.birlesen.length; })]);
    await page.keyboard.press(yon);
    await page.keyboard.press('z');
    expect(await page.evaluate(() => JSON.stringify(G.S.hucre))).toBe(oncesi);
    await expect(page.locator('#geriSay')).toHaveText('2');
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await expect(page.locator('#durBas')).toHaveText('Mola');
    const n = (await ozet(page)).hamle;
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowRight');
    expect((await ozet(page)).hamle, 'molada hamle yok').toBe(n);
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).not.toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('hızlı basınca hamle yutulmaz: her geçerli tuş bir hamle ve bir yeni dilim', async ({ page }) => {
    const hatalar = await ac(page);
    await kur(page, '4-6', null, Array(60).fill(T));
    const S = await page.evaluate(() => {
        const ilk = G.S.hucre.filter(Boolean).length; let n = 0, dogan = 0; const asil = KesirMotor.kaydir;
        KesirMotor.kaydir = (s, y) => { const r = asil(s, y); if (r.oynadi) { n++; if (r.dogan) dogan++; } return r; };
        for (let k = 0; n < 40 && k < 400; k++) window.dispatchEvent(new KeyboardEvent('keydown', { key: ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][k % 4], bubbles: true }));
        KesirMotor.kaydir = asil;
        return { ilk, n, dogan, hamle: G.S.hamle, dolu: G.S.hucre.filter(Boolean).length, bir: G.S.birlesme, tam: G.S.tam, kur: G.S.kurtarma };
    });
    expect([S.n, S.dogan, S.hamle]).toEqual([40, 40, 40]);
    expect(S.dolu).toBe(S.ilk + 40 - S.bir - S.tam - 2 * S.kur);
    expect(hatalar).toEqual([]);
});

test('ilk bölüm yazı okumadan, yalnız el işareti izlenerek 15 saniyede biter', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    const t = Date.now();
    for (let k = 0; k < 14 && (await ozet(page)).durum === 'oyun'; k++) {
        await page.waitForTimeout(500);
        const el = await page.evaluate(() => KesirCizim.V.el && { ...KesirCizim.V.el });
        if (el && el.tip === 'dokun') await tikla(page, el.i);
        else if (el) { const [a, b] = [await yer(page, el.a), await yer(page, el.b)]; await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up(); } else await kaydir(page, ['sag', 'asagi', 'sol', 'yukari'][k % 4]);
    }
    expect((await ozet(page)).durum).toBe('kazandi');
    expect(Date.now() - t).toBeLessThan(15000);
    expect(hatalar).toEqual([]);
});

test('dilim doğru: alanı bütünün değer/24 kadarı; kesir yazısı dilimi örtmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.evaluate(() => basla('4-6', 3));
    const L = await page.evaluate(() => {
        const C = KesirCizim, Mo = KesirMotor, { V, PZ } = C, asil = V.hs, hs = V.hs = 420, N = Math.ceil(hs * 1.4), o = N / (hs * 1.4), R = hs * PZ.r;      // büyük çizilir: kenar yumuşatması alanı şişirmesin
        const say = (ciz) => { const t = document.createElement('canvas'); t.width = t.height = N; const c = t.getContext('2d'); c.setTransform(o, 0, 0, o, N / 2, N / 2); ciz(c); const d = c.getImageData(0, 0, N, N).data, S = new Uint8Array(N * N); let n = 0; for (let i = 0; i < S.length; i++) if (d[i * 4 + 3] > 127) { S[i] = 1; n++; } return [n, S]; };
        const dilim = (v, p) => say((c) => c.drawImage(C.dilimTuval(v, p, 'domates', R), hs * PZ.x - R * 1.15, hs * PZ.y - R * 1.15, R * 2.3, R * 2.3));
        const tam = dilim(24, 1)[0];
        const L = [[3, 8], [4, 6], [6, 4], [6, 8], [8, 3], [8, 6], [9, 8], [12, 2], [12, 4], [12, 6], [12, 8], [15, 8], [16, 3], [16, 6], [18, 4], [18, 8], [20, 6], [21, 8]].map(([v, p]) => {
            const [n, S] = dilim(v, p), [, w, h] = C.etiketTuval(v, p);
            const E = say((c) => c.fillRect(-hs * 0.485 + 3, hs * 0.485 - h + 3, w - 6, h - 6))[1];
            let ort = 0; for (let i = 0; i < S.length; i++) if (S[i] && E[i]) ort++;
            return { v, p, oran: n / tam, fark: Math.abs(n / tam - v / 24), orten: ort / n, okunus: Mo.okunus(...Mo.yaz(v, p)) };
        });
        V.hs = asil; return L;
    });
    for (const d of L) { expect(d.fark, `${d.okunus}: ${d.oran.toFixed(3)}`).toBeLessThanOrEqual(0.015); expect(d.orten, d.okunus + ' yazısı dilimi örter').toBeLessThanOrEqual(d.v <= 18 ? 0.004 : 0.12); }
    expect(hatalar).toEqual([]);
});

test('ekran dönünce tezgâh ve etiketler aynı kalır; kutlama sırasında dönerse ya da P\'ye basılırsa mola', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hatalar = await ac(page);
    await kur(page, '4-1', null, [12, T]);
    await page.evaluate(() => { G.S.hucre[0] = { id: 77, v: 12, payda: 4, tur: 'domates' }; });
    const once = await page.evaluate(() => JSON.stringify(G.S.hucre));
    await page.setViewportSize({ width: 780, height: 390 });
    await expect.poll(() => page.evaluate(() => KesirCizim.V.bicim)).toBe('yatik');
    expect(await page.evaluate(() => JSON.stringify(G.S.hucre))).toBe(once);
    await tikla(page, 0);                                             // iki dörtte = yarım, kabul
    expect((await ozet(page)).sip).toBe(1);
    await page.evaluate(() => { G.S.sip = [{ no: 0, v: 12, payda: 2 }]; G.S.hucre[5] = { id: 78, v: 12, payda: 2, tur: 'domates' }; });
    await tikla(page, 5);
    await page.waitForFunction(() => G.kaz > 0);
    await page.setViewportSize({ width: 390, height: 780 });
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await page.waitForTimeout(2600);
    expect(await page.evaluate(() => G.B.ad), 'molada sıradaki bölüme geçmez').toBe('4-1');
    await page.locator('#bDevam').click();
    await expect.poll(() => page.evaluate(() => `${G.B.ad} ${G.durum}`), { timeout: 8000 }).toBe('4-2 oyun');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#durVeil'), 'sekme gizlenince mola').toHaveClass(/show/);
    expect(hatalar).toEqual([]);
});

test('eski kayıt korunur, bozuk kayıt oyunu durdurmaz', async ({ page }) => {
    await page.addInitScript(() => { const k = sessionStorage.getItem('kayit'); if (k !== null && !sessionStorage.getItem('kondu')) { localStorage.setItem('kesir2048_stats', k); sessionStorage.setItem('kondu', '1'); } });
    const hatalar = await ac(page);
    const koy = async (k) => { await page.evaluate((x) => { sessionStorage.setItem('kayit', x); sessionStorage.removeItem('kondu'); }, k); await page.reload(); await expect(page.locator('.dukkan')).toHaveCount(4); };
    await koy(JSON.stringify({ plays: 7, merges: 140, tams: 9, best: { 1: 400, 2: 90, 3: 0, 4: 12 } }));
    await expect.poll(() => page.evaluate(() => [STATS.plays, STATS.merges, STATS.tams, STATS.best[1], STATS.best[4]])).toEqual([7, 140, 9, 400, 12]);
    await kur(page, '1-2', [6, 0, 0, 0, 0, 0, 0, 0, 0], [6]);
    await tikla(page, 0);
    expect(await page.evaluate(async () => { const S = JSON.parse((await window.storage.get('kesir2048_stats')).value); return [S.plays, S.merges, S.tams, S.best[1], S.bolum['1-2']]; })).toEqual([8, 140, 9, 400, 3]);
    for (const k of ['null', '[]', '"x"', '{"best":null,"bolum":{"1-1":99,"9-9":3},"plays":"çok","son":"9-9"}', '{bozuk']) {
        await koy(k);
        await expect(page.locator('#oynaYazi')).toHaveText('Oyna · 1-1');
        await page.locator('#bOyna').click();
        expect(await page.evaluate(() => [G.durum, STATS.plays, Math.max(0, ...Object.values(STATS.bolum)) <= 3])).toEqual(['oyun', 0, true]);
    }
    expect(hatalar).toEqual([]);
});

test('resimler inmezse bölüm yine oynanır, aynı resim en çok üç kez istenir', async ({ page }) => {
    const istek = {};
    await page.route(/\.webp/, (r) => { const u = r.request().url().split('?')[0]; istek[u] = (istek[u] || 0) + 1; return r.abort(); });
    const hatalar = await ac(page, true), t = Date.now();
    await page.locator('#bOyna').click();
    await kaydir(page, 'sag');
    await tikla(page, await page.evaluate(() => KesirCizim.V.el.i));
    for (let k = 0; k < 8 && (await ozet(page)).durum === 'oyun'; k++) await kaydir(page, ['sag', 'asagi', 'sol', 'yukari'][k % 4]);
    expect((await ozet(page)).durum).toBe('kazandi');
    expect(await page.evaluate(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, R = new Set(); for (let i = 0; i < d.length; i += 4000) R.add(d[i] + ',' + d[i + 1]); return R.size; }), 'boş ekran değil').toBeGreaterThan(20);
    await expect.poll(() => Date.now() - t, { timeout: 15000 }).toBeGreaterThan(10000);
    expect(Object.keys(istek).length).toBeGreaterThan(5);
    expect(Object.entries(istek).filter(([, n]) => n > 3)).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('ses ilk girişte açılır', async ({ page }) => {
    const hatalar = await ac(page);
    test.skip(!await page.evaluate(() => !!(window.AudioContext || window.webkitAudioContext)), 'bu tarayıcı derlemesinde ses yok');
    expect(await page.evaluate(() => EduKit.audio.context())).toBeNull();
    await page.locator('#bOyna').click();
    await expect.poll(() => page.evaluate(() => EduKit.audio.context() && EduKit.audio.context().state)).toBe('running');
    expect(await page.evaluate(() => { const c = EduKit.audio.context(), asil = c.createOscillator.bind(c); let n = 0; c.createOscillator = () => { n++; return asil(); }; hamle('sag'); return n; }), 'hamle ses çıkarır').toBeGreaterThan(0);
    expect(hatalar).toEqual([]);
});

for (const [w, h] of EKRANLAR) {
    test(`${w}×${h}: menü, tezgâh, sipariş, zeytinler ve pencereler sığar; yazılar okunur`, async ({ page }) => {
        test.slow();
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const bak = (sec, enAz) => page.evaluate(([s, n]) => {
            const K = [];
            document.querySelectorAll(s).forEach((e) => {
                const r = e.getBoundingClientRect(), ad = (e.id || e.className) + ' ' + e.textContent.slice(0, 20);
                if (!r.width || getComputedStyle(e).visibility === 'hidden') return;
                if (r.left < -0.6 || r.top < -0.6 || r.right > innerWidth + 0.6 || r.bottom > innerHeight + 0.6) K.push(`${ad} taşıyor ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
                if (n && Math.min(r.width, r.height) < n - 0.5) K.push(`${ad} küçük ${Math.round(r.width)}×${Math.round(r.height)}`);
            });
            return K;
        }, [sec, enAz]);
        const yazilar = () => page.evaluate(() => {
            const K = [], y = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            while (y.nextNode()) {
                const e = y.currentNode.parentElement; if (!y.currentNode.data.trim() || e.closest('script,style') || !e.getClientRects().length) continue;
                const p = parseFloat(getComputedStyle(e).fontSize), z = e.closest('.kesir') ? 16 : 14;
                if (p < z - 0.01) K.push(`${y.currentNode.data} ${p}px`);
                if (/\p{Extended_Pictographic}/u.test(y.currentNode.data)) K.push('emoji: ' + y.currentNode.data);
            }
            return K;
        });
        const cakisan = () => page.evaluate(() => window.cakisan());
        await page.evaluate(() => { window.cakisan = () => {
            const V = KesirCizim.V, kut = (s) => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width && getComputedStyle(e).visibility !== 'hidden' ? [r.left, r.top, r.right, r.bottom] : null; };
            const L = { tezgah: [V.bx, V.by, V.bx + V.B, V.by + V.B], dur: kut('#bDur'), bolum: kut('#bolumCip'), zeytin: kut('#zeytinler'), geri: kut('#bGeri'), serit: kut('#serit'), balon: kut('#balonIc'), sirada: kut('#sirada') }, K = [], A = Object.keys(L);
            for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = L[A[i]], b = L[A[j]]; if (a && b && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1) K.push(A[i] + ' × ' + A[j]); }
            if (V.bx < 0 || V.by < 0 || V.bx + V.B > innerWidth || V.by + V.B > innerHeight) K.push('tezgâh taşıyor');
            const s = document.getElementById('serit'), a = document.createRange(); a.selectNodeContents(s); const y0 = a.getBoundingClientRect(); if (y0.width > s.offsetWidth - 7 || y0.height > s.offsetHeight - 1) K.push(`şerit taşıyor: ${s.textContent} ${Math.round(y0.width)}/${s.offsetWidth} ${Math.round(y0.height)}/${s.offsetHeight}`);
            for (const k of ['balonIc']) { const e = document.getElementById(k); if (e.scrollWidth > e.clientWidth + 1) K.push(k + ' taşıyor'); }
            if (V.hs < 44) K.push('hücre küçük ' + V.hs);
            const [x, y] = KesirCizim.merkez(0); if (x - V.hs * 0.5 < V.bx || y - V.hs * 0.5 < V.by) K.push('taş çerçeveye taşar');
            return K;
        }; });
        expect(await bak('#screen-menu .oy-kart')).toEqual([]); expect(await bak('.dukkan, .bolumDugme, #bOyna', 43.5)).toEqual([]); expect(await yazilar()).toEqual([]);
        for (let i = 0; i < 24; i++) {
            const [ad, K] = await page.evaluate((k) => {              // bölümün her siparişi
                const a = KesirBolumler.BOLUM[k].ad, L = []; basla(a, k);
                for (;;) { window.cakisan().forEach((x) => L.push(`${G.S.sip.length} sipariş kala: ${x}`)); if (G.S.sip.length < 2) break; G.S.sip.shift(); siparis(); }
                return [a, L];
            }, i);
            expect(K, ad).toEqual([]);
            if (i % 5 === 0) { expect(await bak('.hud button', 43.5), ad).toEqual([]); expect(await bak('#serit, #balonIc, #sirada, .hud > *'), ad).toEqual([]); expect(await yazilar(), ad).toEqual([]); }
        }
        // sahne tezgâhın üstüne binmez: boş tezgâh, saklanan zeminle nokta nokta aynıdır (dik ekranda çerçevesi de; öbürlerinde Zıp çerçevenin köşesinin önünde durabilir)
        expect(await page.evaluate(async () => {
            const V = KesirCizim.V, cv = document.getElementById('cv'), kare = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            basla('4-1', 7); G.S.hucre.fill(null); V.el = null; V.vurgu = -1; await kare(); await kare();
            const z = document.createElement('canvas'), ic = V.bicim === 'dik' ? 0 : V.pay, x = Math.ceil((V.bx + ic) * V.dpr), y = Math.ceil((V.by + ic) * V.dpr), n = Math.floor((V.B - 2 * ic) * V.dpr) - 2;
            z.width = z.height = n; z.getContext('2d').drawImage(V.zemin, -x, -y);
            const a = cv.getContext('2d').getImageData(x, y, n, n).data, b = z.getContext('2d').getImageData(0, 0, n, n).data; let k = 0;
            for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) k++;
            return k;
        }), 'tezgâhın üstünde banko, müşteri ya da Zıp var').toBe(0);
        // en uzun şeritler
        await kur(page, '4-6', [12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], [T, 12]);
        await tikla(page, 0); expect(await cakisan(), 'bütün pizza').toEqual([]);
        for (const m of ['Tezgâh doldu. Zıp iki dilimi kaldırdı.', 'Yanlış yapmadan bitir, üç yıldız al.', 'Tezgâh dolmadan bitir, üç yıldız al.', 'Daha az hamleyle bitir, üç yıldız al.', '{1/4} ile {1/2} aynı değil, birleşmez.', '{3/4} ile {5/8} bir tamı geçer, birleşmez.', 'Dilime kısa dokun.']) { await page.evaluate((x) => serit(x), m); expect(await cakisan(), m).toEqual([]); }
        await page.evaluate(() => { serit(islemYaz([[1, 8], '+', [1, 8], '=', [2, 8], '=', [1, 4]])); }); expect(await cakisan()).toEqual([]);
        await page.evaluate(() => { G.S.sip = [{ no: 0, v: 9, payda: 8 }, { no: 1, v: 12, payda: 2 }]; siparis(); });
        await tikla(page, 0); expect((await ozet(page)).zeytin).toBe(3); expect(await cakisan(), 'yanlış').toEqual([]); expect(await yazilar()).toEqual([]);
        // pencereler
        for (const k of [15, 0, 15]) { await page.waitForFunction(() => performance.now() > G.kilit); await tikla(page, k); }
        await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 20000 });
        await expect(page.locator('.cift')).toHaveCount(2);
        await expect.poll(() => karttaMi(page, '#sonVeil'), { timeout: 15000 }).toEqual([]); await expect.poll(() => bak('#sonVeil button', 43.5), { timeout: 15000 }).toEqual([]); expect(await yazilar()).toEqual([]);
        await kur(page, '4-6', [12, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3], [12]);
        await page.keyboard.press('p');
        await expect.poll(() => karttaMi(page, '#durVeil'), { timeout: 15000 }).toEqual([]); await expect.poll(() => bak('#durVeil button', 43.5), { timeout: 15000 }).toEqual([]);
        await page.keyboard.press('p'); await tikla(page, 0);
        await page.waitForFunction(() => G.kaz > 0); await expect.poll(() => bak('#kutlaY, .edu-toast'), { timeout: 15000 }).toEqual([]);
        await expect(page.locator('#sonVeil')).toHaveClass(/gecti/, { timeout: 20000 });
        await expect.poll(() => karttaMi(page, '#sonVeil'), { timeout: 15000 }).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

for (const [w, h, ust] of [[1366, 768, 0], [390, 780, 56], [320, 568, 56], [844, 390, 46]]) {
    test(`${w}×${h}: site içinde açılır, klavye odağı oyundadır, telefonda boş şerit kalmaz`, async ({ page, context }) => {
        await page.setViewportSize({ width: w, height: h });
        await seedGuest(context, ['kesir-2048', 'mp:kesir-2048']);
        await page.goto('/?oyun=kesir-2048');
        const f = page.locator('iframe.k2-iframe'), c = page.frameLocator('iframe.k2-iframe');
        await expect(f).toBeVisible({ timeout: 15000 });
        if (ust) {
            await expect.poll(async () => { const k = await f.boundingBox(); return k && [Math.round(k.x), Math.round(k.width), Math.round(h - k.y - k.height)]; }).toEqual([0, w, 0]);
            expect((await f.boundingBox()).y, 'üst çubuğun altından başlar').toBeLessThanOrEqual(ust + 1);
        }
        expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight), 'sayfa kaymaz').toBeLessThanOrEqual(0);
        await expect(c.locator('.dukkan')).toHaveCount(4);
        await c.locator('#bOyna').click();
        await expect(c.locator('#serit')).toHaveText('Kaydır, aynı dilimler birleşsin.');
        await page.keyboard.press('ArrowRight');
        await expect(c.locator('#balonIc'), 'odak oyunda').toHaveAttribute('aria-label', 'Sipariş: yarım');
    });
}
