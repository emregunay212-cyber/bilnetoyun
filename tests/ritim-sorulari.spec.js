// Ritim Soruları: klavye, dokunma, fare; soruyu EKRANDAN okuyup çözen oyuncu, kayıt, mola, kapanış, resimsiz oyun, her ekranda sığma.
// Kurallar, denge ve soru bankası: ritim-sorulari-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, V, DUGME, menuCiz, yaz, STATS, RitimMotor, RitimCizim, basla, bitti, soruBas, cozumBas, yurut */
// İlk yedisi ekranın kendisi, sonrakiler telefonda iframe'e kalan yer (hub çubuğu düşülmüş)
const EKRANLAR = [[1366, 768], [1366, 625], [2560, 1300], [1920, 945], [390, 780], [320, 568], [844, 390], [390, 688], [320, 476], [844, 344], [640, 314], [568, 274], [667, 285], [375, 497], [320, 512], [768, 1024]];
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!sessionStorage.getItem('tohum')) { localStorage.setItem('ritim_stats', k); sessionStorage.setItem('tohum', '1'); } }, typeof kayit === 'string' ? kayit : JSON.stringify(kayit));
    await page.goto('/games/ritim-sorulari/index.html');
    await expect(page.locator('.sarki')).toHaveCount(4);
    return hatalar;
}
/** Şarkının saatini hızlandırır: kurallar, olaylar ve ekran aynıdır, yalnız beklenen süre kısalır */
const hizlandir = (page, k) => page.evaluate((x) => { const P = RitimMotor.Oyun.prototype, e = P.ilk_ilerle || P.ilerle; P.ilk_ilerle = e; P.ilerle = function (dt) { return e.call(this, dt * x); }; }, k);
const soruda = (page, i) => page.waitForFunction((n) => G.O && G.O.hal === 'soru' && G.O.t >= G.O.acik && G.O.isaret.length === n && !G.durakli, i, { timeout: 15000 });
const durum = (page) => page.evaluate(() => ({ hal: G.O.hal, isaret: G.O.isaret.map((x) => x.iyi), puan: G.O.puan, dogru: G.O.q && G.O.q.dogru, t: G.O.t }));
const kayit = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ritim_stats') || 'null'));
const kuyruk = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]'));

/** Ekrandaki tabela ve davul yazıları (kesirler 'pay/payda') */
const oku = (page) => page.evaluate(() => {
    const yazi = (k) => [...k.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.classList.contains('kesir') ? n.children[0].textContent + '/' + n.children[1].textContent : yazi(n))).join('');
    const t = document.getElementById('tabela');
    return { solo: !!t.querySelector('.kutular'), metin: yazi(t.firstChild), davul: [...document.querySelectorAll('.davul .sayi')].map(yazi) };
});
const deger = (s) => { const y = s.match(/^%(\d+)$/), k = s.match(/^(\d+)\/(\d+)$/); return y ? y[1] / 100 : k ? k[1] / k[2] : Number(s); };
/** Motordan bağımsız çözüm: çocuk gibi yalnız ekrandaki yazıya bakar, vurulacak davulları sırayla verir */
function coz({ solo, metin, davul }) {
    if (solo) { const yon = /geriye/.test(metin) ? -1 : 1; return [0, 1, 2, 3].sort((a, b) => yon * (deger(davul[a]) - deger(davul[b]))); }
    let m, c;
    if ((m = metin.match(/^(\d+) sayısının (\S+?)['’]\S+/))) c = m[1] * deger(m[2]);
    else if ((m = metin.match(/^(\d+) ([+−×÷]) \? = (\d+)$/))) c = { '×': m[3] / m[1], '+': m[3] - m[1], '−': m[1] - m[3], '÷': m[1] / m[3] }[m[2]];
    else if ((m = metin.match(/^\? ([+−×÷]) (\d+) = (\d+)$/))) c = { '×': m[3] / m[2], '+': m[3] - m[2], '−': +m[3] + +m[2], '÷': m[3] * m[2] }[m[1]];
    else if ((m = metin.match(/^(\d+) ([+−×÷]) (\d+)( = \?)?$/))) c = { '×': m[1] * m[3], '+': +m[1] + +m[3], '−': m[1] - m[3], '÷': m[1] / m[3] }[m[2]];
    else throw new Error('okunamayan soru: ' + metin);
    const i = davul.map(deger).reduce((L, x, k) => (Math.abs(x - c) < 1e-9 ? [...L, k] : L), []);
    if (i.length !== 1) throw new Error(`"${metin}" için ekranda ${i.length} doğru davul: ${davul}`);
    return i;
}
/** Şarkıyı ekrandan okuyup çözerek çalar. vur(i): gerçek giriş */
async function cal(page, vur, { bas = 0, son = 12, yanlis = [] } = {}) {
    const metinler = [];
    for (let n = bas; n < son; n++) {
        await soruda(page, n);
        const e = await oku(page), s = coz(e);
        metinler.push(e.metin);
        if (yanlis.includes(n)) { await vur((s[0] + 1) % 4); await vur(s[0]); if (!e.solo) continue; }
        for (const i of yanlis.includes(n) ? s.slice(1) : s) await vur(i);
        await expect.poll(() => page.evaluate(() => G.O ? G.O.isaret.length : 12), { message: `${n + 1}. ölçü: ${e.metin} [${e.davul}]` }).toBeGreaterThan(n);
    }
    return metinler;
}
const tus = (page) => (i) => page.keyboard.press('asdf'[i]);

test('klavye: Enter ile başlar, bütün şarkı ekrandan okunup çalınır; kayıt ve puan 12. ölçüde bir kez, sonra sıradaki şarkı', async ({ page }) => {
    test.setTimeout(90000);
    const hatalar = await ac(page);
    await expect(page.locator('#bOyna')).toHaveText('Oyna');
    await expect(page.locator('.sarki:disabled')).toHaveCount(3);
    await hizlandir(page, 3);
    await page.keyboard.press('Enter');
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#tabela')).toContainText('Parla Küçük Yıldız');
    await cal(page, tus(page));
    const k = await kayit(page), q = await kuyruk(page), d = await page.evaluate(() => ({ s: G.O.sonuc, serit: document.querySelectorAll('#serit i.dolu').length }));
    expect(d.serit).toBe(12);
    expect(d.s).toMatchObject({ gecti: true, yildiz: 3, dogru: 12, yanlis: 0, enSeri: 12 });
    expect(k).toMatchObject({ plays: 1, correct: 12, bestCombo: 12, bolum: { '1-1': 3 } });
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ gameId: 'ritim-sorulari', score: d.s.puan, tier: 1, stats: { correct: 12, wrong: 0, maxCombo: 12 } });
    await expect(page.locator('#kutla')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#kutla img:not(.bos)')).toHaveCount(3);
    expect(await page.locator('.edu-toast').last().textContent(), 'sayı iki satıra bölünmez').toContain('12\u00A0/\u00A012');
    await hizlandir(page, 1);
    await expect.poll(() => page.evaluate(() => G.id), { timeout: 10000 }).toBe('1-2');
    expect(await kuyruk(page), 'kutlama bitince ikinci kez yazılmaz').toHaveLength(1);
    await expect(page.locator('#tabela')).toContainText('Küçük Kuzu');
    expect(hatalar).toEqual([]);
});

test('ekrandaki sayı ile yargı her şarkıda aynı: 16 şarkının her sorusu ekrandan okunup çözülür', async ({ page }) => {
    const hatalar = await ac(page);
    const L = await page.evaluate(() => {
        const cik = [];
        for (const id of RitimMotor.SIRA) {
            basla(id);
            const O = G.O;
            O.olculer.forEach((q, n) => {
                O.i = n; O.q = q; O.hal = 'soru'; soruBas();
                const yazi = (k) => [...k.childNodes].map((x) => (x.nodeType === 3 ? x.data : x.classList.contains('kesir') ? x.children[0].textContent + '/' + x.children[1].textContent : yazi(x))).join('');
                const t = document.getElementById('tabela'), e = { solo: !!t.querySelector('.kutular'), metin: yazi(t.firstChild), davul: DUGME.map((d) => yazi(d.firstChild)) };
                const etiket = DUGME.map((d) => d.getAttribute('aria-label'));
                cozumBas(true);
                cik.push({ id, n, e, etiket, beklenen: q.tur === 'solo' ? q.sira : [q.dogru], cozum: yazi(t.firstChild), dogruYazi: q.cozum });
            });
        }
        basla('1-1');                                                        // elle ilerletilen şarkı bırakılır
        return cik;
    });
    expect(L).toHaveLength(16 * 12);
    for (const x of L) {
        expect(coz(x.e), `${x.id} ${x.n + 1}. ölçü: ${x.e.metin} [${x.e.davul}]`).toEqual(x.beklenen);
        expect(x.etiket).toEqual(x.e.davul.map((s, i) => `Davul ${i + 1}: ${s}`));
        if (!x.e.solo) expect(x.cozum.replace(/\s+/g, ' ').trim(), 'tabeladaki çözüm').toBe(x.dogruYazi);
    }
    expect(hatalar).toEqual([]);
});

test('soru değişirken gelen vuruş: ekrandaki sayı neyse ona göre yargılanır, yeni sorunun ilk anında yanlış yazılmaz', async ({ page }) => {
    const hatalar = await ac(page, { plays: 2, correct: 20, best: { 1: 100 }, bestCombo: 4, bolum: { '1-1': 1, '1-2': 1 }, son: '1-3' });
    await page.keyboard.press('Enter');
    // Gerçek dokunuş olayı; değişimin 400 ms önünden 400 ms sonrasına her karede bir davul denenir, o an ekranda yazan ile yargı birlikte kaydedilir
    const L = await page.evaluate(() => new Promise((bitir) => {
        const L = []; let sira = 0;
        const yaz = (d) => { const s = DUGME[d].firstChild; return getComputedStyle(s).opacity === '0' ? '' : s.textContent; };
        const f = () => {
            yurut();                                                        // motorun saati şu ana gelir: kaydedilen ile yargılanan aynı an olsun
            const O = G.O, uzak = O.hal === 'olcu' ? O.sonraki - O.t : O.hal === 'soru' ? O.t - O.soruT : 9;
            if (O.isaret.length >= 6) return bitir(L);
            if (O.hal === 'goster' && O.t > O.acik) DUGME[O.hedefDavul()].dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true, pointerType: 'touch' }));
            else if (uzak < 0.4 && O.hal !== 'giris') {
                const d = sira++ % 4, hal = O.hal, acik = O.acik, n = O.isaret.length, soru = hal === 'soru' ? document.getElementById('tabela').firstChild.textContent : '', solo = !!document.querySelector('.kutular'), adim = O.adim, sayi = yaz(d), hepsi = [0, 1, 2, 3].map(yaz);
                DUGME[d].dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true, pointerType: 'touch' }));
                // O.t: vuruşun yargılandığı an
                L.push({ hal, acik: O.t >= acik, soru, solo, adim, sayi, d, hepsi, yargi: O.isaret.length > n ? O.isaret[n].iyi : null });
            } else if (O.hal === 'soru' && uzak > 0.5) DUGME[O.hedefDavul()].dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true, pointerType: 'touch' }));
            requestAnimationFrame(f);
        };
        f();
    }));
    const yargili = L.filter((x) => x.yargi !== null);
    expect(L.filter((x) => x.hal === 'olcu').length, 'ölçü biterken de vuruldu').toBeGreaterThan(5);
    expect(L.filter((x) => x.hal === 'soru' && !x.acik).length, 'yeni sorunun ilk anında da vuruldu').toBeGreaterThan(5);
    expect(L.filter((x) => (x.hal !== 'soru' || !x.acik) && x.yargi !== null), 'soru okunmadan yargı yok').toEqual([]);
    for (const x of yargili) expect(x.yargi, JSON.stringify(x)).toBe(coz({ solo: x.solo, metin: x.soru, davul: x.hepsi })[x.solo ? x.adim : 0] === x.d);
    expect(hatalar).toEqual([]);
});

test('eşlik: ölçü çalarken müziğe davulla vuran çocuk yeni soruda haksız yanlış almaz; yanıtı gerçek tuşla sayılır', async ({ page }) => {
    test.setTimeout(60000);
    const hatalar = await ac(page, { plays: 3, correct: 30, best: { 1: 300 }, bestCombo: 5, bolum: { '1-1': 3, '2-1': 3 }, son: '2-2' });
    await page.keyboard.press('Enter');
    await soruda(page, 0);
    // Her karede müziğin vuruşu izlenir: ölçü çalarken ve yeni soru göründükten sonraki 0,6 sn'de her vuruşa bir davul
    await page.evaluate(() => {
        window.__eslik = { olcude: 0, soruda: 0 };
        let once = G.O.t, k = 0;
        const f = () => {
            yurut();
            const O = G.O, vurus = O.vuruslar(once, O.t).length > 0, bas = O.hal === 'soru' && O.adim === 0 && O.t - O.soruT < 0.6;
            once = O.t;
            if (O.isaret.length && vurus && (bas || O.hal === 'olcu')) { window.__eslik[bas ? 'soruda' : 'olcude']++; DUGME[k++ % 4].dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, bubbles: true, cancelable: true, pointerType: 'touch' })); }
            if (O.isaret.length < 7) requestAnimationFrame(f);
        };
        f();
    });
    await cal(page, async (i) => {
        await page.waitForFunction(() => G.O.adim || G.O.t - G.O.soruT > 0.65);                  // çocuk önce eşliği bırakır, sonra yanıtlar
        await soruda(page, await page.evaluate(() => G.O.isaret.length));
        await page.keyboard.press('asdf'[i]);
    }, { son: 7 });
    expect((await durum(page)).isaret, 'yedi ölçü de doğru').toEqual(Array(7).fill(true));
    const e = await page.evaluate(() => window.__eslik);
    expect(e.olcude, 'ölçü çalarken vuruldu').toBeGreaterThan(8);
    expect(e.soruda, 'yeni sorunun başında da vuruldu').toBeGreaterThan(3);
    expect(hatalar).toEqual([]);
});

test('dinleti: çalınmış şarkı baştan sona dinlenir, davullarla eşlik edilir; puan ve kayıt değişmez', async ({ page }) => {
    const eski = { plays: 2, correct: 20, best: { 1: 100 }, bestCombo: 4, bolum: { '1-1': 1 }, son: '1-2' }, hatalar = await ac(page, eski);
    await expect(page.locator('.dinle')).toHaveCount(1);
    await hizlandir(page, 2);
    await page.getByRole('button', { name: 'Parla Küçük Yıldız şarkısını dinle' }).click();
    await expect(page.locator('#tabela')).toContainText('Dinle, davullarla eşlik et!');
    await expect(page.locator('#puanCip')).toBeHidden();
    await page.waitForFunction(() => G.O.i >= 1);
    await page.keyboard.press('d');
    expect(await page.evaluate(() => [RitimCizim.S.davul[2].t < 0.5, G.O.isaret.length])).toEqual([true, 0]);
    await expect(page.locator('#screen-menu')).toBeVisible({ timeout: 20000 });
    expect(await kayit(page)).toEqual(eski);
    expect(await kuyruk(page)).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('fare: yanlışta doğrusu parlar, tabela çözümü yazar, puan eksilmez; parlayan davula vurunca şarkı sürer', async ({ page }) => {
    const hatalar = await ac(page);
    await page.locator('#bOyna').click();
    await soruda(page, 0);
    const e = await oku(page), [d] = coz(e), vur = (i) => page.locator('.davul').nth(i).click();
    await vur((d + 1) % 4);
    await expect(page.locator('.davul').nth(d)).toHaveClass(/hedef/);
    await expect(page.locator('.davul.soluk')).toHaveCount(1);
    await expect(page.locator('#tabela .sonuc')).toHaveText(e.davul[d]);
    await expect(page.locator('#serit i.dolu img')).toHaveAttribute('src', /nota_bos/);
    expect((await durum(page)).puan).toBe(0);
    await vur(d);
    await soruda(page, 1);
    const [d2] = coz(await oku(page));
    await vur(d2);
    const s = await durum(page);
    expect(s.isaret).toEqual([false, true]);
    expect(s.puan).toBeGreaterThanOrEqual(15);
    await expect(page.locator('.davul').nth(d2)).toHaveClass(/dogru/);
    await expect(page.locator('#puan')).toHaveText(String(s.puan));
    expect(hatalar).toEqual([]);
});

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });
    test('parmak değdiği anda vurur; solo sırayla dolar', async ({ page }) => {
        const hatalar = await ac(page, { plays: 1, correct: 9, best: { 1: 150 }, bestCombo: 4, bolum: { '1-1': 2 }, son: '1-2' });
        await page.locator('#bOyna').tap();
        const vur = async (i) => { const b = await page.locator('.davul').nth(i).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height * 0.35); };
        await hizlandir(page, 3);
        await cal(page, vur, { son: 4 });
        await page.evaluate(() => { while (G.O.olculer[G.O.i + 1].tur !== 'solo') { G.O.i++; G.O.isaret.push({ davul: 0, iyi: true }); } });
        const n = await page.evaluate(() => G.O.i + 1);
        await soruda(page, n);
        const e = await oku(page), s = coz(e);
        expect(e.solo).toBe(true);
        await vur(s[0]); await vur(s[1]);
        await expect(page.locator('.kutu.dolu')).toHaveText([e.davul[s[0]], e.davul[s[1]]]);
        await vur(s[2]); await vur(s[3]);
        await expect.poll(() => page.evaluate(() => G.O.isaret.slice(-1)[0].iyi)).toBe(true);
        expect(hatalar).toEqual([]);
    });
    test('iki parmak: duran başparmak öteki parmağı engellemez, kalkması vuruş sayılmaz', async ({ page }) => {
        const hatalar = await ac(page);
        await page.locator('#bOyna').tap();
        await soruda(page, 0);
        // Her parmağın kendi pointerId'si var; olaylar gerçek dokunuşun sırasıyla gider
        const p = (tip, id, sec) => page.evaluate(([t, i, s]) => {
            const [x, y] = Array.isArray(s) ? s : (() => { const r = DUGME[s].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.35]; })(), h = document.elementFromPoint(x, y);
            h.dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', isPrimary: i === 11, clientX: x, clientY: y, bubbles: true, cancelable: true }));
        }, [tip, id, sec]);
        await p('pointerdown', 11, [195, 215]);                             // tableti tutan parmak sahnede durur
        const [d] = coz(await oku(page));
        await p('pointerdown', 12, d);
        expect((await durum(page)).isaret, 'ikinci parmak vurur').toEqual([true]);
        await p('pointerup', 12, d); await p('pointerup', 11, [195, 215]);
        expect((await durum(page)).isaret).toEqual([true]);
        await soruda(page, 1);
        const [b] = coz(await oku(page));
        await p('pointerdown', 11, b);                                      // bu kez parmak davulun üstünde kalır
        expect((await durum(page)).isaret).toEqual([true, true]);
        await soruda(page, 2);
        await p('pointerup', 11, b);
        expect((await durum(page)).isaret, 'kalkan parmak yeni soruyu yanıtlamaz').toEqual([true, true]);
        const [c] = coz(await oku(page));
        await p('pointerdown', 12, c);
        expect((await durum(page)).isaret).toEqual([true, true, true]);
        expect(hatalar).toEqual([]);
    });
});

test('mola: P, gizlenen sekme ve dönen ekran her anda durdurur (perde açılırken, geri sayımda); süre akmaz, iki vuruş sayıp sürer', async ({ page }) => {
    const hatalar = await ac(page, { plays: 4, correct: 40, best: { 1: 200 }, bestCombo: 5, bolum: { '1-1': 2, '1-2': 2 }, son: '1-3' });
    const gizle = () => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('.sarki').nth(2).click();
    expect(await page.evaluate(() => G.O.hal)).toBe('giris');
    await page.keyboard.press('p');                                         // perde açılırken
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await expect(page.locator('#durMetin')).toHaveText("Ördekler Suda. Toplama: 20'ye kadar.");
    await page.keyboard.press('p');
    await expect(page.locator('#durVeil')).not.toHaveClass(/show/);
    await expect(page.locator('#sayim')).toBeVisible();
    await gizle();                                                          // geri sayarken
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await expect(page.locator('#sayim')).toBeHidden();
    await page.locator('#bDevam').click();
    await soruda(page, 0);
    await gizle();
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    const once = await page.evaluate(() => [G.O.t, G.O.kalanSure()]);
    const [d] = coz(await oku(page));
    await page.keyboard.press('asdf'[d]);                                   // molada davul çalmaz
    await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 20 ? r() : requestAnimationFrame(f)); f(); }));
    expect(await page.evaluate(() => [G.O.t, G.O.kalanSure()])).toEqual(once);
    expect((await durum(page)).isaret).toEqual([]);
    await page.locator('#bDevam').click();
    await page.waitForFunction(() => !G.O.sayim);
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width: Math.min(width, height), height: Math.max(width, height) });      // ekran döndü
    await expect(page.locator('#durVeil')).toHaveClass(/show/);
    await page.locator('#bCik').click();
    await expect(page.locator('#screen-menu')).toBeVisible();
    expect(await kuyruk(page)).toEqual([]);
    expect(hatalar).toEqual([]);
});

test('erken çıkış: kapanış sürerken menüye dönülse de yıldız ve puan yerindedir; kapanış Enter ile geçilir', async ({ page }) => {
    const hatalar = await ac(page);
    await hizlandir(page, 4);
    await page.keyboard.press('Enter');
    await cal(page, tus(page), { yanlis: [2, 5] });
    const k = await kayit(page);
    expect(k.bolum['1-1']).toBe(2);
    expect(await kuyruk(page)).toHaveLength(1);
    await page.locator('#bDur').click();
    await page.locator('#bCik').click();
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: Küçük Kuzu');
    await expect(page.locator('.sarki').first().locator('.y img:not(.bos)')).toHaveCount(2);
    expect(await kayit(page)).toEqual(k);
    await page.keyboard.press('Enter');
    await expect(page.locator('#tabela')).toContainText('Küçük Kuzu');
    await cal(page, tus(page));
    expect(await kuyruk(page)).toHaveLength(2);
    await page.waitForFunction(() => G.O.t > G.sonucT + 0.7);
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => G.id)).toBe('1-3');
    await page.reload();
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: Ördekler Suda');
    expect(hatalar).toEqual([]);
});

test('kalınca ne kaçırdığını gösterir, puan yazılmaz; son şarkıdan sonra final kartı', async ({ page }) => {
    const bolum = Object.fromEntries(['1', '2', '3', '4'].flatMap((b) => ['1', '2', '3', '4'].map((n) => [`${b}-${n}`, 1])));
    delete bolum['4-4'];
    const hatalar = await ac(page, { plays: 30, correct: 300, best: { 1: 200, 2: 200, 3: 200, 4: 200 }, bestCombo: 9, bolum, son: '4-4' });
    await hizlandir(page, 5);
    await expect(page.locator('#oynaYazi')).toHaveText('Oyna: Neşeye Övgü');
    await page.keyboard.press('Enter');
    await cal(page, tus(page), { yanlis: [0, 1, 2, 3, 4, 5, 6] });
    await expect(page.locator('#sonVeil')).toHaveClass(/show/, { timeout: 15000 });
    await expect(page.locator('#sonBas')).toHaveText('Bir daha dene!');
    await expect(page.locator('#sonMetin')).toContainText('12 ölçünün 5 tanesini bildin');
    expect(await page.locator('#sonListe li').count()).toBeGreaterThan(2);
    expect(await kuyruk(page)).toEqual([]);
    expect((await kayit(page)).bolum['4-4'] || 0).toBe(0);
    await page.locator('#bTekrar').click();
    await cal(page, tus(page));
    await expect(page.locator('#sonBas')).toHaveText('Bütün konser tamam!', { timeout: 15000 });
    await expect(page.locator('#sonMetin')).toContainText('16 şarkıyı da çaldın. 48 yıldızın 18 tanesi senin.');
    expect(await kuyruk(page)).toHaveLength(1);
    await page.locator('#bSonEv').click();
    await expect(page.locator('#screen-menu')).toBeVisible();
    expect(hatalar).toEqual([]);
});

test('eski kayıt bozulmaz, bozuk kayıt oyunu düşürmez', async ({ page, context }) => {
    const hatalar = await ac(page, { plays: 12, correct: 340, best: { 1: 420, 2: 310, 3: 0, 4: 0 }, bestCombo: 17 });
    expect(await page.evaluate(() => STATS)).toMatchObject({ plays: 12, correct: 340, best: { 1: 420, 2: 310 }, bestCombo: 17 });
    await expect(page.locator('.sarki').first()).toBeEnabled();
    expect(hatalar).toEqual([]);
    const p2 = await context.newPage(), h2 = await ac(p2, '{bozuk');
    await p2.keyboard.press('Enter');
    await soruda(p2, 0);
    expect(h2).toEqual([]);
});

test('ses: ilk girişte bağlam açılır, ezgi gerçekten duyulur, molada susar', async ({ page }) => {
    await page.addInitScript(() => {
        window.__ses = [];
        if (!window.AudioContext) return;
        const o = AudioContext.prototype.createOscillator, b = AudioNode.prototype.connect;
        AudioContext.prototype.createOscillator = function () { const x = o.call(this), s = x.start; x.start = function (t) { window.__ses.push(Math.round(x.frequency.value)); return s.call(this, t); }; return x; };
        AudioNode.prototype.connect = function (d, ...a) {                 // hoparlöre giden her şey önce ölçerden geçer
            if (!(d instanceof AudioDestinationNode)) return b.call(this, d, ...a);
            if (!window.__olcer) { window.__olcer = this.context.createAnalyser(); b.call(window.__olcer, d); }
            return b.call(this, window.__olcer, ...a);
        };
        window.__duyulan = () => { if (!window.__olcer) return 0; const d = new Float32Array(window.__olcer.fftSize); window.__olcer.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length); };
    });
    const hatalar = await ac(page);
    test.skip(await page.evaluate(() => typeof AudioContext === 'undefined'), 'bu tarayıcı yapısında Web Audio yok (sessiz oynanışı öteki testler dener)');
    await page.locator('#bOyna').click();
    await soruda(page, 0);
    await page.waitForFunction(() => EduKit.audio.context() && EduKit.audio.context().state === 'running'); // eslint-disable-line no-undef
    const once = await page.evaluate(() => window.__ses.length), [d] = coz(await oku(page));
    await page.keyboard.press('asdf'[d]);
    await page.waitForFunction(() => window.__duyulan() > 0.01);
    await soruda(page, 1);
    const [L, nota] = await page.evaluate((n) => [window.__ses.slice(n), G.O.s.nota[0].map((x) => x.nota)], once);
    const PERDE = { G3: 392, A3: 440, B3: 494, C4: 523, D4: 587, E4: 659, F4: 698, G4: 784, A4: 880, C5: 1047 };          // ksilofon bir oktav yukarıda
    expect(L.filter((f) => Object.values(PERDE).includes(f)), 'ezginin ilk ölçüsü, sırayla').toEqual(nota.map((n) => PERDE[n]));
    const [d2] = coz(await oku(page));
    await page.keyboard.press('asdf'[d2]);
    await page.waitForFunction(() => window.__duyulan() > 0.01);
    await page.keyboard.press('p');
    await page.waitForFunction(() => window.__duyulan() < 0.0005);
    const sus = await page.evaluate(() => window.__ses.length);
    await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 40 ? r() : requestAnimationFrame(f)); f(); }));
    expect(await page.evaluate(() => [window.__ses.length, window.__duyulan() < 0.0005]), 'molada yeni ses yok').toEqual([sus, true]);
    expect(hatalar).toEqual([]);
});

test('resimler inmezse oyun düz şekille oynanır, istek yağmaz', async ({ page }) => {
    let istek = 0;
    await page.route('**/assets/images/oyun/ritim-sorulari/**', (r) => { istek++; return r.abort(); });
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    await page.goto('/games/ritim-sorulari/index.html');
    await hizlandir(page, 3);
    await page.keyboard.press('Enter');
    await cal(page, tus(page), { son: 5 });
    expect(istek, 'en çok dört deneme').toBeLessThan(13 * 4 + 20);
    expect(hatalar).toEqual([]);
});

test('ilk soruda bekleyen çocuğa tokmak doğru davulu gösterir; süresiz şarkıda soru kaçmaz', async ({ page }) => {
    const hatalar = await ac(page);
    await page.keyboard.press('Enter');
    await soruda(page, 0);
    await page.waitForFunction(() => RitimCizim.S.tokmak && RitimCizim.S.tokmak.goster, null, { timeout: 15000 });
    const x = await page.evaluate(() => [RitimCizim.S.tokmak.i, G.O.q.dogru, G.O.kalanSure()]);
    expect(x[0]).toBe(x[1]);
    expect(x[2]).toBeNull();
    expect(hatalar).toEqual([]);
});

for (const [w, h] of EKRANLAR) {
    test(`sığar: ${w}×${h}`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page, { plays: 3, correct: 30, best: { 1: 200 }, bestCombo: 4, bolum: Object.fromEntries([1, 2, 3, 4].flatMap((b) => [1, 2, 3, 4].map((n) => [`${b}-${n}`, 1 + (b + n) % 3]))), son: '1-4' });
        // Menü: Oyna görünür, hiçbir düğme taşmaz ve 44 pikselden küçük değildir
        const bitsin = () => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));      // kart açılışı
        await bitsin();
        const menu = await page.evaluate(() => { const k = document.getElementById('program').getBoundingClientRect(); return [...document.querySelectorAll('#screen-menu button')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { ad: b.textContent, ust: r.top, alt: r.bottom, sol: r.left - k.left, sag: k.right - r.right, w: r.width, h: r.height, tasma: b.scrollWidth - b.clientWidth }; }); });
        for (const b of menu) {
            expect(b.h, b.ad).toBeGreaterThanOrEqual(44); expect(b.w, b.ad).toBeGreaterThanOrEqual(44);
            expect(b.sol, b.ad).toBeGreaterThanOrEqual(2); expect(b.sag, b.ad).toBeGreaterThanOrEqual(2);
            expect(b.tasma, b.ad).toBeLessThanOrEqual(1); expect(b.ust, b.ad).toBeGreaterThanOrEqual(0); expect(b.alt, b.ad).toBeLessThanOrEqual(h);
        }
        for (const b of [2, 3, 4, 1]) expect(await page.evaluate((n) => { G.basamak = n; G.id = n + '-4'; menuCiz(); const cik = []; for (const k of document.querySelectorAll('.sarkiKutu')) { const n = k.querySelector('.dinle'); if (!n || !n.offsetParent) continue; const r = n.getBoundingClientRect(); for (const e of [...k.querySelectorAll('.y img'), k.querySelector('.ad'), k.querySelector('.konu')]) { const g = document.createRange(); g.selectNodeContents(e); for (const q of e.tagName === 'IMG' ? [e.getBoundingClientRect()] : g.getClientRects()) if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2) cik.push(k.textContent); } } return cik; }, b), 'dinle düğmesi yazıyı ve yıldızı örtmez').toEqual([]);
        // Oyna, sıradaki şarkının adı ne kadar uzun olursa olsun kartın içinde kalır ve şarkıların üstüne binmez; menüde 14 pikselden küçük yazı yok
        expect(await page.evaluate(() => {
            const cik = [], kutu = (e) => e.getBoundingClientRect(), kart = kutu(document.getElementById('program'));
            for (const id of RitimMotor.SIRA) {
                G.id = id; G.basamak = RitimMotor.SARKI[id].basamak; menuCiz();
                const o = kutu(document.getElementById('bOyna'));
                if (o.left < kart.left + 4 || o.right > kart.right - 4) cik.push(`${id} Oyna karttan taştı`);
                for (const s of document.querySelectorAll('.sarki')) { const r = kutu(s); if (Math.min(r.right, o.right) - Math.max(r.left, o.left) > 0 && Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top) > 0) cik.push(`${id} Oyna şarkının üstünde`); }
            }
            for (const e of document.querySelectorAll('#program *')) if (e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14) cik.push('küçük yazı: ' + e.textContent);
            G.id = '1-4'; G.basamak = 1; menuCiz();
            return cik;
        })).toEqual([]);
        const L = await page.evaluate(() => {
            const cik = [], kutu = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
            for (const id of RitimMotor.SIRA) {
                basla(id);
                const O = G.O, t = document.getElementById('tabela'), bak = (ne) => {
                    const c = kutu(t);
                    for (const s of t.children) { const r = kutu(s); if (r.x < c.x + 6 || r.r > c.r - 6 || r.y < c.y - 1 || r.b > c.b + 1) cik.push(`${id} ${ne} tabeladan taştı: ${t.textContent} ${Math.round(r.w)}×${Math.round(r.h)} / ${Math.round(c.w)}×${Math.round(c.h)}`); }
                    const p = parseFloat(getComputedStyle(t).fontSize); if (p < (innerHeight < 300 ? 16 : 19)) cik.push(`${id} ${ne} tabela yazısı küçük: ${p}`);
                    for (const s of t.querySelectorAll('.baslik, .alt, .kesir, .kutu')) { const b = parseFloat(getComputedStyle(s).fontSize); if (b < 14) cik.push(`${id} ${ne} yazısı küçük: ${s.textContent} ${b}`); }
                };
                bak('ad');
                O.olculer.forEach((q, n) => {
                    O.i = n; O.q = q; O.hal = 'soru'; soruBas(); bak('soru');
                    DUGME.forEach((d, i) => {
                        const s = d.firstChild, g = document.createRange(); g.selectNodeContents(s);
                        const r = g.getBoundingClientRect(), k = V.davul[i], yari = 54 * k.k;
                        if (r.width / 2 > yari * 0.86 || r.height / 2 > 40 * k.k * 0.8) cik.push(`${id} davul yazısı deriden taştı: ${s.textContent} ${Math.round(r.width)} / ${Math.round(2 * yari)}`);
                        const p = parseFloat(getComputedStyle(s).fontSize); if (p < (innerHeight < 300 ? 20 : 24)) cik.push(`${id} davul yazısı küçük: ${p}`);
                    });
                    if (q.tur !== 'solo') { cozumBas(false); bak('çözüm'); } else {
                        const k = [...t.querySelectorAll('.kutu')]; k.forEach((x, i) => { x.className = 'kutu dolu'; yaz(x, q.dizi[i]); }); bak('dolu solo');
                        for (const x of k) { const g = document.createRange(), r = kutu(x); g.selectNodeContents(x); const y = (x.querySelector('.kesir') || g).getBoundingClientRect(); if (y.left < r.x || y.right > r.r || y.top < r.y - 1 || y.bottom > r.b + 1) cik.push(`${id} solo kutusundan taştı: ${x.textContent} ${Math.round(y.width)}×${Math.round(y.height)} / ${Math.round(r.w)}×${Math.round(r.h)}`); }
                    }
                });
            }
            const olcum = { cik: [...new Set(cik)].slice(0, 12), mod: V.mod, davul: DUGME.map(kutu), deri: V.davul.map((d) => ({ x: d.x, y: d.y, k: d.k })), dur: kutu(document.getElementById('bDur')), puan: kutu(document.getElementById('puanCip')), seri: kutu(document.getElementById('seriCip')), serit: kutu(document.getElementById('serit')), tabela: kutu(document.getElementById('tabela')) };
            basla('1-1');                                                    // elle ilerletilen şarkı bırakılır
            return olcum;
        });
        expect(L.cik).toEqual([]);
        const kes = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1;
        for (const [i, d] of L.davul.entries()) {
            expect(d.x, `davul ${i + 1} sol`).toBeGreaterThanOrEqual(-1); expect(d.r, `davul ${i + 1} sağ`).toBeLessThanOrEqual(w + 1); expect(d.b, `davul ${i + 1} alt`).toBeLessThanOrEqual(h + 1);
            expect(L.deri[i].k * 108, 'deri genişliği').toBeGreaterThanOrEqual(84);
            expect(d.w, `davul ${i + 1} eni`).toBeGreaterThanOrEqual(h < 500 ? 88 : 100); expect(d.h, `davul ${i + 1} boyu`).toBeGreaterThanOrEqual(80);
            expect(kes(d, L.tabela), 'davul tabelayı örtmez').toBe(false);
            for (let j = 0; j < i; j++) { const e = L.deri[i], f = L.deri[j]; expect(Math.hypot((e.x - f.x) / 108, (e.y - f.y) / 80) / e.k, 'deriler üst üste binmez').toBeGreaterThanOrEqual(1); }
        }
        const p = [L.dur, L.puan, L.serit, L.tabela, L.seri];
        for (let i = 0; i < p.length; i++) { expect(p[i].x).toBeGreaterThanOrEqual(0); expect(p[i].r).toBeLessThanOrEqual(w); for (let j = 0; j < i; j++) expect(kes(p[i], p[j]), `üst sıra ${j}-${i}`).toBe(false); }
        expect(Math.min(L.dur.w, L.dur.h)).toBeGreaterThanOrEqual(44);
        // Kartlar
        for (const ac_ of ['duraklat()', "bitti({ id: G.id, gecti: false, dogru: 3, eksik: [...G.O.olculer].sort((a, b) => (a.tur === 'solo' ? 0 : 1) - (b.tur === 'solo' ? 0 : 1)).map((q) => q.cozum) })"]) {
            await page.evaluate((s) => { (0, eval)("basla('4-4')"); (0, eval)(s); }, ac_);
            await bitsin();
            const t = await page.evaluate(() => [...document.querySelectorAll('.oy-perde.show .oy-kart, .oy-perde.show button')].map((e) => { const r = e.getBoundingClientRect(); return { ad: e.textContent.trim().slice(0, 30), x: r.left, y: r.top, r: r.right, b: r.bottom, h: r.height, kay: e.scrollHeight - e.clientHeight }; }));
            for (const r of t) { expect(r.x, r.ad).toBeGreaterThanOrEqual(0); expect(r.r, r.ad).toBeLessThanOrEqual(w); expect(r.y, r.ad).toBeGreaterThanOrEqual(0); expect(r.b, r.ad).toBeLessThanOrEqual(h); expect(r.h, r.ad).toBeGreaterThanOrEqual(44); }
            expect(await page.evaluate(() => [...document.querySelectorAll('.oy-perde.show p, .oy-perde.show li, .oy-perde.show .kesir')].map((e) => [e.textContent, parseFloat(getComputedStyle(e).fontSize)]).filter((x) => x[1] < 14)), 'kartta 14 pikselden küçük yazı yok').toEqual([]);
        }
        expect(hatalar).toEqual([]);
    });
}

// Kart rastgele sorularla kurulur, yazıyı Linux ve Android daha geniş çizer: en uzun eksiklerle, beş yazı eninde. İlk dördü telefonda hub'ın oyuna bıraktığı yer
test('kaybetme kartı: en uzun örneklerle, geniş yazıyla ve ekran dönünce de Menü kartın içinde, hiçbir örnek kesilmez', async ({ page }) => {
    const hatalar = await ac(page);
    await page.addStyleTag({ content: '.pay * { letter-spacing: var(--payi) !important; }' });
    const eksik = await page.evaluate(() => {
        const solo = new Set(), oteki = new Set(), uzun = (s) => [...s].sort((a, b) => b.length - a.length);
        for (let i = 0; i < 60; i++) { basla('4-4'); for (const q of G.O.olculer) (q.tur === 'solo' ? solo : oteki).add(q.cozum); }
        return [...uzun(solo).slice(0, 2), ...uzun(oteki).slice(0, 5)];
    });
    expect(eksik.length).toBeGreaterThan(5);
    const olc = (enAz) => page.evaluate((n) => {
        for (const a of document.getAnimations()) a.finish();
        const K = [], k = document.querySelector('#sonVeil .oy-kart'), q = k.getBoundingClientRect(), L = [...document.querySelectorAll('#sonListe li:not([hidden])')];
        if (q.top < 0 || q.bottom > innerHeight || k.scrollHeight > k.clientHeight + 1 || k.scrollWidth > k.clientWidth + 1) K.push(`kart taşıyor ${k.scrollHeight} / ${k.clientHeight}`);
        for (const e of [...L, ...k.querySelectorAll('button')]) { const r = e.getBoundingClientRect(); if (r.left < q.left || r.right > q.right || r.bottom > q.bottom || r.bottom > innerHeight) K.push(`${e.textContent.trim()} kartın dışında`); }
        if (L.length < n) K.push(`yalnız ${L.length} örnek`);
        return K;
    }, enAz);
    for (const [w, h, enAz] of [[308, 490, 3], [348, 482, 3], [378, 586, 4], [558, 258, 2], [320, 568, 3], [320, 476, 3], [308, 412, 2], [624, 298, 3], [844, 390, 3], [1366, 768, 5]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const pay of [0, 0.02, 0.03, 0.05, 0.07]) {      // Linux kendi geniş çizimini bunların üstüne ekler: .07 o payı bu bilgisayarda ölçer
            await page.evaluate(([p, e]) => { document.documentElement.classList.toggle('pay', p > 0); document.documentElement.style.setProperty('--payi', p + 'em'); basla('4-4'); bitti({ id: G.id, gecti: false, dogru: 3, eksik: e }); }, [pay, eksik]);
            await expect.poll(() => olc(enAz), `${w}×${h} ${pay}em`).toEqual([]);
        }
    }
    await page.setViewportSize({ width: 378, height: 712 });
    await page.evaluate((e) => { document.documentElement.style.setProperty('--payi', '.02em'); basla('4-4'); bitti({ id: G.id, gecti: false, dogru: 3, eksik: e }); }, eksik);
    await expect(page.locator('#sonListe li:not([hidden])')).toHaveCount(5);
    await page.setViewportSize({ width: 712, height: 330 });
    await expect.poll(() => olc(2), 'kart açıkken telefon dönünce').toEqual([]);
    await page.setViewportSize({ width: 378, height: 712 });
    await expect.poll(() => olc(5), 'geri dönünce örnekler de geri gelir').toEqual([]);
    expect(hatalar).toEqual([]);
});
