// Matematik Kafe: üç girdi biçimi, yanlışta çözüm fişi, gün geçişi, kayıt, mola, her ekranda sığma. Sorular: matematik-kafe-motor.mjs
'use strict';
const { test, expect } = require('@playwright/test');

/* global G, S, M, STATS, GOR, gunBasla, siradaki, siparisAc, yanlis, cozumTamam, girisYaz, gunBitti */
async function ac(page, kayit) {
    const hatalar = [];
    page.on('pageerror', (e) => hatalar.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') hatalar.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) hatalar.push(r.status() + ' ' + r.url()); });
    if (kayit) await page.addInitScript((k) => { if (!localStorage.getItem('matkafe_stats')) localStorage.setItem('matkafe_stats', JSON.stringify(k)); }, kayit);
    await page.goto('/games/matematik-kafe/index.html');
    await page.evaluate(async () => { await GOR.hazir; await Promise.all([...document.fonts].map((f) => f.load())); });
    return hatalar;
}
const soruda = (page, i) => expect.poll(() => page.evaluate(() => (G.evre === 'soru' ? G.i : -1)), { timeout: 12000 }).toBe(i);
const yanitNe = (page) => page.evaluate(() => G.sip.a);
/** İstenen günün ilk siparişini bekletmeden açar */
const gun = (page, no, tohum = 7) => page.evaluate(([n, t]) => { G.tohum = t; gunBasla(n); G.isler = []; document.getElementById('afis').hidden = true; siradaki(); G.isler = []; for (let k = 0; k < 40; k++) S.ilerle(0.05); siparisAc(); }, [no, tohum]);

test('matematik-kafe: ilk gün klavyeyle baştan sona; pencere açılmadan ikinci gün, kayıt ve puan', async ({ page }) => {
    test.setTimeout(70000);
    const hatalar = await ac(page);
    await expect(page.locator('.gun:enabled')).toHaveCount(1);
    await page.locator('#ac').click();
    await soruda(page, 0);
    await expect(page.locator('.satir.parla'), 'ilk siparişte simit satırı parlar').toHaveAttribute('data-u', 'simit');
    expect(await yanitNe(page)).toBe(10);
    for (let i = 0; i < 5; i++) {
        await soruda(page, i);
        await page.keyboard.type(String(await yanitNe(page)));
        await page.keyboard.press('Enter');
        await expect(page.locator('#fis')).toHaveClass(/iyi/);
    }
    await expect(page.locator('#afis')).toContainText('Gün bitti');
    await expect(page.locator('#afis .y img:not(.bos)')).toHaveCount(3);
    await expect(page.locator('.edu-toast.show')).toContainText('Sıradaki: Aynısından birkaç tane');
    await expect(page.locator('.oy-perde.show')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => G.no), { timeout: 6000 }).toBe(1);
    const k = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('matkafe_stats')), q: JSON.parse(localStorage.getItem('bilnet_score_queue')) }));
    expect(k.s).toMatchObject({ plays: 1, served: 5, lost: 0, gun: { '1-1': 3 } });
    expect(k.s.best['1']).toBeGreaterThan(0);
    expect(k.q).toHaveLength(1);
    expect(k.q[0]).toMatchObject({ gameId: 'matematik-kafe', tier: 1, score: k.s.best['1'], stats: { served: 5, lost: 0, tips: k.s.bestTip, wrongTries: 0 } });
    await page.reload();
    await expect(page.locator('.gun:enabled'), 'kayıt kalıcı').toHaveCount(2);
    expect(hatalar).toEqual([]);
});

test('matematik-kafe: fareyle yazıp Enter\'a basınca sonraki müşterinin kutusu boştur', async ({ page }) => {
    await ac(page);
    await gun(page, 2);
    for (const d of String(await yanitNe(page))) await page.locator(`#gTus [data-t="${d}"]`).click();
    expect(await page.evaluate(() => document.activeElement.className), 'ekran tuşu odak almaz').not.toContain('tus');
    await page.keyboard.press('Enter');
    await soruda(page, 1);
    await expect(page.locator('#sayi')).toHaveText('?');
    await page.keyboard.press('Enter'); await page.keyboard.press('.');
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => [G.yanlis, G.deneme, G.giris]), 'boş yanıt yanlış sayılmaz').toEqual([0, 0, '']);
    await page.keyboard.type('12345'); await expect(page.locator('#sayi')).toHaveText('123');
    await page.keyboard.press('Backspace'); await expect(page.locator('#sayi')).toHaveText('12');
});

test('matematik-kafe: yanlışta ipucu, ikinci yanlışta çözüm yazıyla kalır; benzeri günün sonuna eklenir', async ({ page }) => {
    await ac(page);
    await gun(page, 8);
    const s = await page.evaluate(() => ({ n: G.gun.siparis.length, a: G.sip.a, adim: M.cozum(G.sip) }));
    const yanlisYaz = async () => { await page.keyboard.type(String(s.a + 1)); await page.keyboard.press('Enter'); };
    await yanlisYaz();
    const fis = page.locator('#fisAdim'), duz = async () => (await fis.innerText()).replace(/\u00a0/g, ' ');
    expect(await duz()).toContain(s.adim[0]); expect(await duz()).toContain('= ?');
    await expect(page.locator('#sayi')).toHaveText('?');
    await page.waitForTimeout(2600);
    expect(await duz(), 'ipucu en az 2,5 sn durur').toContain(s.adim[0]);
    await yanlisYaz();
    await expect(page.locator('#kasa')).toHaveClass(/cozum/);
    for (const x of s.adim) expect(await duz()).toContain(x);
    await page.evaluate(() => { G.cozumT = 0; }); await page.keyboard.press('Enter'); await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.locator('#fis').click({ position: { x: 20, y: 20 } });
    expect(await page.evaluate(() => [G.evre, G.cozumT < 1.5]), 'hızlı basınca çözüm okunmadan kapanmaz').toEqual(['cozum', true]);
    await expect.poll(() => page.evaluate(() => G.cozumT)).toBeGreaterThan(1.6);
    await expect(page.locator('#fisTamam')).toBeVisible();
    expect(await duz()).toContain(s.adim.at(-1));
    await page.locator('#fis').click({ position: { x: 20, y: 20 } });
    await soruda(page, 1);
    const son = await page.evaluate(() => ({ n: G.gun.siparis.length, tur: G.gun.siparis.at(-1).tur, y: G.yanlis, v: G.verilen, b: G.bahsis }));
    expect(son).toEqual({ n: s.n + 1, tur: 'karma', y: 2, v: 1, b: 0 });
});

test('matematik-kafe: para üstünde doğru toplamı veren her birleşim doğrudur; tabaktan geri alınır', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 358, height: 688 }, hasTouch: true, isMobile: browser.browserType().name() !== 'firefox', locale: 'tr-TR' }), page = await c.newPage(), hatalar = await ac(page);
    await gun(page, 5);
    const a = await yanitNe(page), koy = (p) => page.locator(`#cekmece [data-p="${p}"]`).tap();
    expect(a).toBe(20);
    await koy(50); await expect(page.locator('#sayi')).toHaveText('50');
    await page.locator('#tabak [data-geri="50"]').tap(); await expect(page.locator('#sayi')).toHaveText('0');
    await koy(10); for (let i = 0; i < 5; i++) await koy(1); await koy(5);       // 10 + 5×1 + 5: en az para değil, yine doğru
    await expect(page.locator('#tabak [data-geri="1"]')).toContainText('×5');
    await page.locator('#pVer').tap();
    await expect(page.locator('#fis')).toHaveClass(/iyi/);
    await soruda(page, 1);
    expect(await page.evaluate(() => S.durum().para)).toBe(50);
    expect(hatalar).toEqual([]);
    await c.close();
});

test('matematik-kafe: para üstü klavyeyle: ok seçer, Enter koyar, rakam para koymaz ama yol gösterir', async ({ page }) => {
    const hatalar = await ac(page);
    await gun(page, 5);
    const a = await yanitNe(page), secili = () => page.evaluate(() => { const b = document.querySelector('#cekmece .secili'); return b ? b.dataset.p || b.id : null; });
    expect(a).toBe(20);
    expect(await secili(), 'fareyle oynayanda seçim halkası yok').toBeNull();
    for (const t of ['5', '2', '0']) await page.keyboard.press(t);
    await expect(page.locator('#sayi'), 'rakam başka para koymaz').toHaveText('0');
    await expect(page.locator('.edu-toast.show')).toContainText('Enter');
    expect(await secili(), 'yol gösterirken ilk para seçilir').toBe('1');
    await page.keyboard.press('ArrowRight'); expect(await secili()).toBe('5');
    await page.keyboard.press('ArrowDown'); expect(await secili()).toBe('20');
    const halka = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('#cekmece .secili')); return [c.outlineStyle, parseFloat(c.outlineWidth)]; });
    expect(halka[0]).not.toBe('none'); expect(halka[1]).toBeGreaterThanOrEqual(3);
    await page.keyboard.press('Enter'); await page.keyboard.press(' '); await expect(page.locator('#sayi')).toHaveText('40');
    await page.keyboard.press('Backspace'); await expect(page.locator('#sayi')).toHaveText('20');
    for (let i = 0; i < 4 && await secili() !== 'pVer'; i++) await page.keyboard.press('ArrowDown');
    expect(await secili(), 'aşağı ok sonunda Ver düğmesine iner').toBe('pVer');
    await page.keyboard.press('Enter');
    await expect(page.locator('#fis')).toHaveClass(/iyi/);
    // klavyeyle oynayanda sonraki müşteride seçim hazır gelir; fareye dönünce halka kalkar, Enter tabağı verir
    await soruda(page, 1); expect(await secili()).toBe('1');
    const b = await yanitNe(page);
    await page.evaluate((x) => { G.tabak = M.enAz(x); girisYaz(); }, b - 1);
    await page.locator('#cekmece [data-p="1"]').click(); expect(await secili()).toBeNull();
    await page.keyboard.press('Enter'); await expect(page.locator('#fis')).toHaveClass(/iyi/);
    expect(await page.evaluate(() => G.yanlis)).toBe(0);
    expect(hatalar).toEqual([]);
});

for (const [w, h] of [[1248, 628], [358, 688], [288, 476], [552, 258]]) {
    test(`matematik-kafe: para sayıları ${w}x${h} çerçevede koyu ve okunur (kontrast ≥ 4,5, yazı ≥ 16 px)`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await ac(page);
        await gun(page, 7);
        const K = await page.evaluate(async () => {
            G.tabak = { 1: 2, 5: 2, 10: 2, 20: 12, 50: 2, 100: 2 }; girisYaz();
            await new Promise((r) => setTimeout(r, 120));                         // para resimleri kendi tuvallerine bir kare sonra çizilir
            const isik = (r) => { const [a, b, c] = r.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * a + 0.7152 * b + 0.0722 * c; }, H = [];
            for (const p of document.querySelectorAll('#cekmece .para, #tabak .para')) {
                const b = p.querySelector('.yuz b'), cv = p.querySelector('canvas'), s = getComputedStyle(b), q = document.createRange(); q.selectNodeContents(b);
                const y = q.getBoundingClientRect(), k = cv.getBoundingClientRect(), o = cv.width / k.width, ad = `${p.dataset.geri ? 'tabak' : 'çekmece'} ${b.textContent}`;
                const x0 = Math.max(0, (y.left - k.left) * o), y0 = Math.max(0, (y.top - k.top) * o + y.height * o * 0.25), en = Math.min(cv.width - x0, y.width * o), boy = Math.min(cv.height - y0, y.height * o * 0.5);
                const D = cv.getContext('2d').getImageData(x0, y0, Math.max(1, en), Math.max(1, boy)).data, yazi = isik(s.color.match(/\d+/g).slice(0, 3).map(Number)), L = [];
                for (let i = 0; i < D.length; i += 4) if (D[i + 3] > 200) { const z = isik([D[i], D[i + 1], D[i + 2]]); L.push((Math.max(z, yazi) + 0.05) / (Math.min(z, yazi) + 0.05)); }
                L.sort((m, n) => m - n);
                if (!L.length || L[Math.floor(L.length * 0.1)] < 4.5) H.push(`${ad}: kontrast ${L.length ? L[Math.floor(L.length * 0.1)].toFixed(2) : 'yok'}`);
                if (s.textShadow !== 'none') H.push(`${ad}: gölgeli`);
                if (parseFloat(s.fontSize) < 16) H.push(`${ad}: ${s.fontSize}`);
                if (y.left < k.left - 0.5 || y.right > k.right + 0.5) H.push(`${ad}: sayı paradan taşıyor`);
                const u = p.querySelector('u'), z = u && u.getBoundingClientRect(), t0 = y.top + y.height * 0.24;      // rakamın kendisi satır kutusunun ortasındadır
                if (z && Math.min(z.right, y.right) - Math.max(z.left, y.left) > 1 && Math.min(z.bottom, y.bottom) - t0 > 1) H.push(`${ad}: adet etiketi sayıyı örtüyor`);
            }
            // sahnedeki (tuval) paranın sayısı da aynı koyulukta, dış çizgisiz
            const T = CanvasRenderingContext2D.prototype, f = T.fillText, st = T.strokeText; let renk = '', cizgi = 0;
            T.fillText = function (m, ...r) { if (String(m) === '50') renk = this.fillStyle; return f.call(this, m, ...r); }; T.strokeText = function (m, ...r) { if (String(m) === '50') cizgi++; return st.call(this, m, ...r); };
            S.para(50); S.ciz(true); T.fillText = f; T.strokeText = st;
            if (renk !== '#4a2c17' || cizgi) H.push(`tuvaldeki 50: ${renk} ${cizgi}`);
            return H;
        });
        expect(K).toEqual([]);
    });
}

test('matematik-kafe: örnek kutusu hiçbir gün ilk siparişin yanıtını söylemez', async ({ page }) => {
    await ac(page);
    const H = await page.evaluate(() => {
        const L = [];
        for (let g = 0; g < 20; g++) for (let t = 1; t <= 12; t++) {
            G.tohum = t; gunBasla(g); G.isler = []; siradaki(); G.isler = []; siparisAc();
            const y = document.getElementById('fis').textContent;
            if (y.startsWith('Örnek') && +y.match(/(\d+)\D*$/)[1] === G.sip.a) L.push(`${g + 1}/${t}: ${y}`);
        }
        return L;
    });
    expect(H).toEqual([]);
});

test('matematik-kafe: gün numarası takvimde, tabelada ve üst çubukta aynıdır', async ({ page }) => {
    await ac(page, { best: { 1: 9, 2: 9, 3: 9, 4: 9 } });
    expect(await page.locator('.gun > span:first-child').allTextContents()).toEqual(Array.from({ length: 20 }, (_, i) => String(i + 1)));
    await expect(page.locator('.gun[data-no="18"]')).toHaveAttribute('aria-label', /^Büyük gün, 19\. gün: Okul siparişi/);
    await page.locator('.gun[data-no="18"]').click();
    await expect(page.locator('#afis small')).toHaveText('Büyük gün · 19. gün');
    await expect(page.locator('#cGun')).toHaveText('19. gün');
});

test('matematik-kafe: tarif siparişinde pano tarife döner, sayılan malzeme tepsiye dizilir', async ({ page }) => {
    await ac(page);
    await gun(page, 10);
    await expect(page.locator('#tarifL')).toBeVisible(); await expect(page.locator('#fiyat')).toBeHidden();
    const a = await yanitNe(page);
    for (let i = 0; i < 15; i++) await page.locator('#sArt').click();
    await expect(page.locator('#sayi')).toHaveText('12');
    for (let i = 12; i > a; i--) await page.keyboard.press('-');
    await expect(page.locator('#sayi')).toHaveText(String(a));
    expect(await page.evaluate(() => S.durum().tepsi)).toBe(a);
    await page.locator('#sVer').click();
    await expect(page.locator('#fis')).toHaveClass(/iyi/);
});

test('matematik-kafe: P molaya alır, Esc almaz; molada süre durur, sekme gizlenince de durur', async ({ page }) => {
    await ac(page);
    await gun(page, 1);
    await page.keyboard.press('Escape'); await expect(page.locator('#molaPerde')).toBeHidden();
    await page.keyboard.press('p'); await expect(page.locator('#molaPerde')).toBeVisible();
    const t = await page.evaluate(() => G.gecen);
    await page.keyboard.type('5'); await page.waitForTimeout(500);
    expect(await page.evaluate(() => [G.gecen, G.giris])).toEqual([t, '']);
    await page.keyboard.press('p'); await expect(page.locator('#molaPerde')).toBeHidden();
    await expect.poll(() => page.evaluate(() => G.gecen)).toBeGreaterThan(t);
    await page.locator('#bMola').click(); await page.keyboard.press('Enter'); await expect(page.locator('#molaPerde'), 'Enter Devam düğmesine basar').toBeHidden();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(page.locator('#molaPerde')).toBeVisible();
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.locator('#mTakvim').click(); await expect(page.locator('#menu')).toBeVisible();
});

test('matematik-kafe: zaman yalnız kalbi azaltır; müşteri gitmez', async ({ page }) => {
    await ac(page);
    await gun(page, 0);
    await expect(page.locator('#kalpler .gitti')).toHaveCount(0);
    await page.evaluate(() => { G.gecen = 13; }); await expect(page.locator('#kalpler .gitti')).toHaveCount(1);
    await page.evaluate(() => { G.gecen = 900; }); await expect(page.locator('#kalpler .gitti')).toHaveCount(2);
    await page.keyboard.type('10'); await page.keyboard.press('Enter');
    await soruda(page, 1);
    expect(await page.evaluate(() => [G.bahsis, G.verilen])).toEqual([10, 1]);
});

test('matematik-kafe: eski kayıt okunur, sayılar korunur, zorluğun bölümleri açık gelir', async ({ page }) => {
    const eski = { plays: 12, served: 80, lost: 9, bestTip: 140, best: { 1: 410, 2: 300, 3: 0, 4: 0 } };
    const hatalar = await ac(page, eski);
    await expect(page.locator('.gun:enabled')).toHaveCount(8);
    await expect(page.locator('#rekor')).toContainText('80 müşteri');
    await page.locator('.gun[data-no="5"]').click();
    await page.evaluate(() => { G.puan = 5; G.verilen = 6; G.isler = []; gunBitti(); });
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('matkafe_stats')));
    expect(s).toMatchObject({ plays: 13, served: 86, lost: 9, bestTip: 140, best: { 1: 410, 2: 300, 3: 0, 4: 0 }, gun: { '2-2': 3 } });
    expect(hatalar).toEqual([]);
});

test('matematik-kafe: bölüm bitince süs gelir; yirminci günden sonra tek pencere', async ({ page }) => {
    await ac(page, { gun: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`${Math.floor(i / 4) + 1}-${i % 4 + 1}`, 3])), best: { 4: 900 } });
    await gun(page, 19);
    expect(await page.evaluate(() => G.susVar)).toEqual([true, true, true, true, false]);
    await page.evaluate(() => { G.puan = 700; G.verilen = 8; G.isler = []; gunBitti(); });
    await expect(page.locator('#afis')).toContainText('En İyi Kafe kupası', { timeout: 6000 });
    await expect(page.locator('#sonPerde')).toBeVisible({ timeout: 6000 });
    await expect(page.locator('#sonYazi')).toContainText('60 yıldızın 60 tanesi');
    expect(await page.evaluate(() => STATS.best[4]), 'rozetin baktığı rekor düşmez').toBe(900);
    await expect(page.locator('#sonBas')).toHaveText('En İyi Kafe seninki!'); await expect(page.locator('#sonPerde .kupa')).toBeVisible();
    await page.locator('#sTakvim').click(); await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('.gun:enabled')).toHaveCount(20);
});

test('matematik-kafe: bütün günleri açık gelen eski oyuncu son günü bitirince pencere yalnız yaptığını söyler', async ({ page }) => {
    await ac(page, { best: { 1: 9, 2: 9, 3: 9, 4: 9 }, gun: { '5-3': 3 }, eski: 5 });
    await gun(page, 19);
    await page.evaluate(() => { G.puan = 700; G.verilen = 8; G.isler = []; gunBitti(); });
    await expect(page.locator('#sonPerde')).toBeVisible({ timeout: 9000 });
    await expect(page.locator('#sonYazi')).toContainText('2 gün bitti'); await expect(page.locator('#sonYazi')).toContainText('18 gün'); await expect(page.locator('#sonYazi')).toContainText('6 yıldız');
    await expect(page.locator('#sonPerde')).not.toContainText(/Yirmi günü|En İyi Kafe seninki/); await expect(page.locator('#sonPerde .kupa'), 'kupa henüz onun değil').toBeHidden();
});

test('matematik-kafe: müşteri düşünürken yalnız kıpırdayan yer boyanır; parça parça boyanan sahne bütün boyananla aynıdır', async ({ page }) => {
    for (const [w, h] of [[1248, 628], [358, 688]]) {
        await page.setViewportSize({ width: w, height: h });
        await ac(page, { gun: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`${Math.floor(i / 4) + 1}-${i % 4 + 1}`, 3])) });
        await gun(page, 16);
        const r = await page.evaluate(() => {
            cancelAnimationFrame(G.raf);                                          // kareleri test ilerletir
            const cv = document.getElementById('cv'), veri = () => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, fark = [], pay = [];
            const bak = (ad) => { for (let k = 0; k < 4; k++) { S.ilerle(1 / 60); if (S.ciz()) break; } const a = veri(); S.ciz(true); const b = veri(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; if (n > 4) fark.push(`${ad}: ${n} piksel`); };
            const oyna = (sn, f) => { for (let k = 0; k < sn * 60; k++) { S.ilerle(1 / 60); const p = S.ciz(); if (f) f(p); } };
            oyna(3); bak('sipariş geldi');
            oyna(2, (p) => pay.push(p)); bak('düşünüyor');
            S.bahsis(3, 30); S.ver(); S.poz('mutlu'); S.sac('kalp', S.V.sw / 2, S.V.sh / 2, 6, 170); oyna(0.4); bak('ürünler uçuyor');
            S.sira([{ id: 1, tur: 'panda' }, { id: 2, tur: 'kedi' }]); oyna(0.3); bak('sıra yürüyor'); oyna(3); bak('yeni müşteri');
            return { fark, pay: pay.reduce((x, y) => x + y, 0) / pay.length, enCok: Math.max(...pay) };
        });
        expect(r.fark).toEqual([]);
        expect(r.pay, `${w}: düşünürken kare başına boyanan pay`).toBeLessThan(0.15);
        await page.evaluate(() => localStorage.clear());
    }
});

test('matematik-kafe: yavaş cihazda tuval çözünürlüğü kendiliğinden düşer, görünen boy değişmez; işe yaramazsa geri gelir', async ({ browser }) => {
    const c = await browser.newContext({ viewport: { width: 820, height: 1088 }, deviceScaleFactor: 2, locale: 'tr-TR' }), page = await c.newPage();
    // Ölçümü yalnız test besler: test makinesi yavaşsa oyunun kendi kareleri araya girip çözünürlüğü önceden düşürüyordu (0 ms'lik kare ölçülmez)
    await page.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); let t = 0; window.requestAnimationFrame = (f) => r(() => f(window.yuru ? t += 16.7 : t)); });
    await ac(page);
    await page.evaluate(() => { const olc = S.kaliteOlc; let test = false; S.kaliteOlc = (ms) => { if (test) olc(ms); }; window.testOlcer = () => { test = true; }; window.yuru = true; });
    await gun(page, 3);
    const r = await page.evaluate(() => {
        cancelAnimationFrame(G.raf); window.testOlcer();
        const cv = document.getElementById('cv'), oku = () => ({ w: cv.width, css: cv.style.width, x: S.durum().musteri[0].x }), ver = (ms) => { for (let i = 0; i < 24; i++) S.kaliteOlc(ms); return oku(); };
        const R = { ilk: oku() };
        R.hizli = ver(16.7); R.yavas = ver(48); R.daha = ver(30); R.takilma = (() => { for (let i = 0; i < 24; i++) S.kaliteOlc(i % 8 ? 17 : 200); return oku(); })();
        S.ciz(); const d = cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data; R.dolu = d[3];
        return R;
    });
    expect(r.hizli).toEqual(r.ilk);
    expect(r.yavas.w).toBeLessThan(r.ilk.w); expect(r.daha.w, '30 ms de yavaştır: bir kademe daha').toBeLessThan(r.yavas.w);
    expect(r.takilma.w, 'tek tük takılma çözünürlüğü düşürmez').toBe(r.daha.w);
    expect([r.daha.css, r.daha.x], 'görünen boy ve müşterinin yeri aynı').toEqual([r.ilk.css, r.ilk.x]);
    expect(r.daha.w / r.ilk.w).toBeGreaterThanOrEqual(0.54); expect(r.dolu, 'düşürünce sahne hemen yeniden boyanır').toBe(255);
    // 30 Hz'e kilitli ekran (güç tasarrufu): düşürmek kareyi hızlandırmaz, ilk çözünürlük geri gelir ve orada kalır
    await page.reload(); await page.evaluate(async () => { await GOR.hazir; });
    const k = await page.evaluate(() => { cancelAnimationFrame(G.raf); const cv = document.getElementById('cv'), W = [cv.width]; for (let n = 0; n < 9; n++) { for (let i = 0; i < 24; i++) S.kaliteOlc(33.3); W.push(cv.width); } return W; });
    expect(Math.min(...k)).toBeLessThan(k[0] * 0.6); expect(k.slice(-4)).toEqual([k[0], k[0], k[0], k[0]]);
    // düzensiz yavaşlık gerçekten yavaş cihazdır: düşük çözünürlük kalır
    await page.reload(); await page.evaluate(async () => { await GOR.hazir; });
    const z = await page.evaluate(() => { cancelAnimationFrame(G.raf); const cv = document.getElementById('cv'), W = [cv.width]; for (let n = 0; n < 9; n++) { for (let i = 0; i < 24; i++) S.kaliteOlc(i % 2 ? 26 : 44); W.push(cv.width); } return W; });
    expect(z.at(-1)).toBe(Math.min(...z)); expect(z.at(-1)).toBeLessThan(z[0] * 0.6);
    await c.close();
});

// Oyun hub çerçevesinde açılır: çerçeve ekrandan 32 px dar, 92 px kısadır (yatay telefonda 16 ve 62)
const EKRAN = [['1366x768', 1334, 676], ['1280x720', 1248, 628], ['390x780', 358, 688], ['360x640', 328, 548], ['320x568', 288, 476], ['844x390', 828, 328], ['667x375', 651, 313], ['640x360', 624, 298], ['568x320', 552, 258], ['1024x768', 992, 676], ['390x780 tam', 390, 780], ['1920x1080', 1888, 988]];
for (const [ad, w, h] of EKRAN) {
    test(`matematik-kafe: ${ad} ekranda yirmi günün her siparişi sığar, hiçbir şey öbürünü örtmez`, async ({ page }) => {
        test.setTimeout(90000);
        await page.setViewportSize({ width: w, height: h });
        const hatalar = await ac(page);
        const menu = await page.evaluate(() => {
            const H = [], k = (e) => e.getBoundingClientRect();
            for (const e of document.querySelectorAll('#menu button, #menu h1, .yaprak')) { const r = k(e); if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) H.push('menü taşıyor: ' + e.className + e.id + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); if (e.tagName === 'BUTTON' && (r.width < 43.9 || r.height < 43.9)) H.push('küçük: ' + e.className + Math.round(r.width) + 'x' + Math.round(r.height)); }
            return H;
        });
        expect(menu).toEqual([]);
        const kusur = await page.evaluate(() => {
            const H = new Set(), $ = (x) => document.getElementById(x), k = (e) => e.getBoundingClientRect(), EMOJI = /(?![\d#*])\p{Extended_Pictographic}/u;
            const ortus = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
            const gorunur = (e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed' && !e.hidden;
            const bak = (yer) => {
                // Ölçü, hareket bittikten sonraki yerden alınır. Az hareket ayarında punto değişimi de geçiştir ve üst öğeden alta iner: birkaç tur bitir.
                for (let n = 0; n < 5; n++) for (const a of document.getAnimations()) try { a.finish(); } catch (e) { a.cancel(); }
                const V = S.V, y = V.yuva[0], yuz = { left: y.x - 26 * y.k, right: y.x + 26 * y.k, top: V.y0 - 98 * y.k, bottom: V.y0 - 46 * y.k };
                const P = { pano: k($('pano')), hud: k($('hud')), kasa: k($('kasa')), yuz };
                if (!$('balon').hidden) P.balon = k($('balon'));
                const A = Object.keys(P);
                for (const a of A) { const r = P[a]; if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) H.add(`${yer}: ${a} ekran dışında ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
                A.forEach((a, i) => A.slice(i + 1).forEach((b) => { if (ortus(P[a], P[b])) H.add(`${yer}: ${a} ile ${b} üst üste`); }));
                if (P.balon && ortus(P.pano, k($('kalpler')))) H.add(`${yer}: kalpler panoyu örtüyor`);
                for (const e of document.querySelectorAll('#oyun button')) { if (!gorunur(e)) continue; const r = k(e); if (r.width < 43.9 || r.height < 43.9) H.add(`${yer}: küçük düğme ${e.id || e.dataset.t || e.className} ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) H.add(`${yer}: düğme dışarıda ${e.id || e.dataset.t}`); }
                for (const e of [$('fis'), $('tabak'), $('balon'), $('pano'), $('ekran'), ...document.querySelectorAll('.satir')]) {     // yazı ve resimler kendi kutusunun içinde (fişin yırtık kenarı ile kalpler süs, bilerek dışarı taşar)
                    if (!gorunur(e)) continue;
                    const kutu = k(e), q = document.createRange(); q.selectNodeContents(e);
                    const ic = [...e.querySelectorAll('canvas, img, button')].filter((x) => !x.closest('#kalpler')).map(k).concat(e.id === 'balon' ? [] : [...q.getClientRects()]).filter((r) => r.width && r.height);
                    for (const r of ic) if (r.left < kutu.left - 1.5 || r.right > kutu.right + 1.5 || r.top < kutu.top - 3 || r.bottom > kutu.bottom + 3) { H.add(`${yer}: ${e.id || e.className} taşıyor "${e.textContent.slice(0, 40)}" ${[r.left - kutu.left, kutu.right - r.right, r.top - kutu.top, kutu.bottom - r.bottom].map(Math.round)}`); break; }
                }
                for (const e of document.querySelectorAll('.satir .ad')) if (gorunur(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden') H.add(`${yer}: ad kesik "${e.textContent}"`);
                const q = document.createRange(); q.selectNodeContents($('soru'));
                if (P.balon && new Set([...q.getClientRects()].map((r) => Math.round(r.top))).size > 2) H.add(`${yer}: soru ikiden çok satır`);
                if (EMOJI.test($('oyun').textContent)) H.add(`${yer}: emoji`);
            };
            const ustBak = (g) => {                                                    // üst çubuk: en uzun yazıyla da mola düğmesinin her yeri basılır, kasanın altına girmez
                const e = [$('cMus').textContent, $('cBah').textContent];
                for (const [m, b] of [e, ['5/8', '120'], ['10/10', '300']]) {
                    $('cMus').textContent = m; $('cBah').textContent = b;
                    const r = k($('bMola')), n = [0.04, 0.3, 0.5, 0.7, 0.96].filter((x) => { const o = document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2); return o && o.closest('#bMola'); }).length;
                    if (n < 5) H.add(`üst çubuk ${g + 1}. gün ${m} ${b}: mola düğmesinin ${n}/5'i basılıyor`);
                }
                [$('cMus').textContent, $('cBah').textContent] = e;
            };
            for (let g = 0; g < 20; g++) for (const t of [3, 11]) {
                G.tohum = t; gunBasla(g); G.isler = []; $('afis').hidden = true;
                if (t === 3 && g % 9 === 0) ustBak(g);
                for (let i = 0; i < M.GUN[g].sip.length; i++) {
                    siradaki(); G.isler = []; siparisAc(); bak(`${g + 1}. gün ${i + 1}. sipariş`);
                    if (G.sip.giris === 'para') { G.tabak = { 1: 2, 5: 1, 10: 1, 20: 1, 50: 1, 100: 1 }; girisYaz(); bak(`${g + 1}. gün dolu tabak`); G.tabak = {}; }
                    if (t === 3 || i < 2) { yanlis(); bak(`${g + 1}. gün ipucu`); yanlis(); bak(`${g + 1}. gün çözüm`); G.cozumT = 9; cozumTamam(); G.isler = []; }
                }
            }
            const tur = {};                                                       // aynı kusur yirmi gün boyunca tekrar yazılmasın
            for (const x of H) { const [yer, ne] = x.split(': '), a = ne.replace(/[\d"].*/, ''); (tur[a] = tur[a] || { n: 0, ilk: `${yer}: ${ne}` }).n++; }
            return Object.values(tur).map((t) => `${t.ilk} (${t.n} kez)`);
        });
        expect(kusur).toEqual([]);
        expect(hatalar).toEqual([]);
    });
}

test('matematik-kafe: ekran yan dönünce oyun sürer, sahne ve düğmeler yeniden yerleşir', async ({ page }) => {
    await page.setViewportSize({ width: 358, height: 688 });
    await ac(page);
    await gun(page, 7);
    await page.locator('#cekmece [data-p="10"]').click();
    await page.setViewportSize({ width: 828, height: 328 });
    await expect.poll(() => page.evaluate(() => S.V.w)).toBe(828);
    await expect(page.locator('#sayi')).toHaveText('10');
    const r = await page.locator('#pVer').boundingBox();
    expect(r.x + r.width).toBeLessThanOrEqual(828); expect(r.y + r.height).toBeLessThanOrEqual(328);
});

test('matematik-kafe: son müşteri doyar doymaz gün kaydolur, gün sonunda ikinci kez sayılmaz; yeni süs yine kutlanır', async ({ page }) => {
    await ac(page, { gun: { '1-1': 3, '1-2': 3, '1-3': 3 } });
    await gun(page, 3);
    const oku = () => page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('matkafe_stats')), q: JSON.parse(localStorage.getItem('bilnet_score_queue') || '[]') }));
    await page.evaluate(() => { G.gun.siparis.splice(2); G.i = 0; });
    const cevapla = async () => { const a = await yanitNe(page); await page.evaluate((x) => { if (G.sip.giris === 'para') { G.tabak = M.enAz(x); girisYaz(); } else { G.giris = String(x); girisYaz(); } }, a); await page.keyboard.press('Enter'); if (await page.evaluate(() => G.evre) === 'soru') await page.evaluate(() => document.getElementById('pVer').click()); };
    await cevapla();
    expect((await oku()).s.gun['1-4'], 'sondan önceki müşteride gün bitmiş sayılmaz').toBeUndefined();
    await soruda(page, 1);
    await cevapla();
    expect(await page.evaluate(() => G.evre), 'son müşteri henüz karşıda').toBe('dogru');
    const k = await oku();
    expect(k.s).toMatchObject({ plays: 1, served: 2, gun: { '1-4': 3 } });
    expect(k.q).toHaveLength(1);
    expect(k.q[0]).toMatchObject({ gameId: 'matematik-kafe', tier: 1, stats: { served: 2, wrongTries: 0 } });
    await expect(page.locator('#afis')).toContainText('Kafeye yeni süs geldi', { timeout: 9000 });
    const s = await oku();
    expect([s.s.plays, s.s.served, s.q.length]).toEqual([1, 2, 1]);
});

test('matematik-kafe: son müşteride çözüme bakılınca da gün hemen kaydolur', async ({ page }) => {
    await ac(page);
    await gun(page, 0);
    await page.evaluate(() => { G.gun.siparis.splice(1); G.gun.ek = M.EK_SINIRI; yanlis(); yanlis(); G.cozumT = 9; cozumTamam(); });
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('matkafe_stats')));
    expect(s).toMatchObject({ plays: 1, served: 1 }); expect(s.gun['1-1']).toBeGreaterThan(0);
});

test('matematik-kafe: takvimde Enter sıradaki günü açar (Tab gerekmez)', async ({ page }) => {
    await ac(page, { gun: { '1-1': 3 } });
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('#hud')).toBeVisible();
    expect(await page.evaluate(() => [G.durum, G.no])).toEqual(['oyun', 1]);
});

test('matematik-kafe: mola penceresi öteki oyunlarla aynı sözleri kullanır', async ({ page }) => {
    await ac(page);
    await gun(page, 0);
    await expect(page.getByRole('button', { name: 'Duraklat' })).toBeVisible();
    await page.keyboard.press('p');
    await expect(page.locator('#molaBas')).toHaveText('Mola');
    await expect(page.locator('#mDevam')).toHaveText('Devam et');
});

test('matematik-kafe: indirim ve adet etiketinin küçük yazısı zeminden ayrılır (karşıtlık ≥ 4,5)', async ({ page }) => {
    await ac(page);
    const no = await page.evaluate(() => M.GUN.findIndex((_, i) => M.kur(i, 7).pano.some((p) => p.ind)));
    const olc = (s) => page.locator(s).first().evaluate((e) => {
        const isik = (r) => { const [a, b, c] = r.match(/\d+/g).slice(0, 3).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * a + 0.7152 * b + 0.0722 * c; }, s = getComputedStyle(e), a = isik(s.color), b = isik(s.backgroundColor);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    await gun(page, no);
    expect(await olc('#fiyat .ind:not(.yok)')).toBeGreaterThanOrEqual(4.5);
    await gun(page, 5);
    await page.evaluate(() => { G.tabak = { 5: 3 }; girisYaz(); });
    expect(await olc('#tabak .para u')).toBeGreaterThanOrEqual(4.5);
});

for (const [w, h] of [[328, 548], [1248, 628]]) {
    test(`matematik-kafe: ${w}x${h} çerçevede ürün resimleri inmezse adları yazar, soru çözülebilir ve sığar`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await page.route(/assets\/images\/oyun\/matematik-kafe\/urun/, (r) => r.abort());
        await page.goto('/games/matematik-kafe/index.html');
        for (const no of [0, 6, 13]) {
            await gun(page, no);
            expect(await page.locator('#cekmece .para b').first().evaluate((e) => getComputedStyle(e).color), 'para resmi yokken rakam koyu çekmecede okunur').toBe('rgb(255, 233, 194)');
            const r = await page.evaluate(() => {
                const gor = (e) => e && e.checkVisibility() && e.getBoundingClientRect().width > 4, k = G.sip.kalem[0].u, b = document.getElementById('balon').getBoundingClientRect(), H = [];
                for (const e of document.querySelectorAll('#fiyat .satir')) { const s = e.getBoundingClientRect(), q = document.createRange(); q.selectNodeContents(e); for (const c of q.getClientRects()) if (c.width && (c.left < s.left - 1.5 || c.right > s.right + 1.5 || c.top < s.top - 3 || c.bottom > s.bottom + 3)) { H.push(e.textContent); break; } }
                const y = document.querySelector('#kalem .urunAd');
                return { ad: gor(y) && y.textContent, beklenen: M.URUN[k].ad, pano: [...document.querySelectorAll('#fiyat .satir')].filter((e) => gor(e.querySelector('.ad'))).map((e) => e.dataset.u), hepsi: G.gun.pano.map((p) => p.u), tarif: G.sip.tur === 'tarif', tasan: H, balon: b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 };
            });
            expect(r.ad, `${no + 1}. gün balon`).toBe(r.beklenen);
            if (!r.tarif) expect(r.pano, `${no + 1}. gün pano`).toEqual(r.hepsi);
            expect(r.tasan, `${no + 1}. gün pano yazıları`).toEqual([]); expect(r.balon).toBe(true);
        }
    });
}
