/* ============================================
   Vinç Ustası (lego-macerasi): akış, arayüz ve sahne — kurallar ve 24 işin çözümü tests/lego-macerasi-motor.mjs'te
   Altı ekran boyunda kaydırmasız sığar ve oynanır; blok parlarken vinç de o işi yapar; hata doğru bloğu gösterir, program silinmez;
   Tekrarla, sürükleme, ipucu, gösteri, mola, kayıt ve proje geçişi çalışır; resimler inmezse de oynanır.
   Çalıştırma: npx playwright test tests/lego-macerasi.spec.js
   ============================================ */
'use strict';

/* global LegoMacerasi, VincIsler, GameEngine, Progress */
const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const EKRANLAR = [[1366, 768], [1280, 720], [390, 780], [360, 640], [320, 568], [844, 390]];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{25A0}-\u{25FF}\u{21BB}\u{2302}\u{FE0F}]/u;
const ANAHTAR = 'legomacerasi_ilerleme';
const TUS = { L: 'ArrowLeft', R: 'ArrowRight', A: 'a', B: 'b', T: 't' };

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['lego-macerasi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (route) => route.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (route) => route.abort());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /lego-macerasi|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

/** Kayıtlı ilerleme: ilk `n` işi 3 yıldızla bitmiş say. */
const kayit = (n, son) => ({ v: 1, is: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${Math.floor(i / 4) + 1}-${i % 4 + 1}`, 3])), son: son || '' });
async function ac(page, ekran, k) {
    await page.setViewportSize({ width: ekran[0], height: ekran[1] });
    if (k) await page.addInitScript(([a, v]) => { if (!localStorage.getItem(a)) localStorage.setItem(a, v); }, [ANAHTAR, JSON.stringify(k)]);
    await page.goto('/?oyun=lego-macerasi');
    await expect(page.locator('.vu-wrap.hazir')).toHaveCount(1, { timeout: 15000 });
}
const durum = (page) => page.evaluate(() => { const d = LegoMacerasi.durum(), s = d.sahne.durum(); return { is: d.proje + '-' + d.no, durum: d.durum, program: d.program, imlec: d.imlec, isaret: d.isaret && d.isaret.yol, hatalar: d.hatalar, sutun: s.sutun, tasi: s.tasi, x: s.x, X: s.X, parcalar: s.parcalar.map((p) => p.ad + p.kol + p.kat).sort(), poz: s.poz }; });
/** Sahne saatini ileri sarar (gerçek süreyi beklemeden). */
const sar = (page, sn) => page.evaluate((x) => LegoMacerasi.durum().sahne.hizlandir(x), sn);
const cozum = (page, p, n) => page.evaluate(([a, b]) => VincIsler.PROJELER[a - 1].isler[b - 1].cozum, [p, n]);
/** 'AT4(R)B' yazımını gerçek tuşlarla dizer. */
async function yazTus(page, p) {
    for (const c of p) {
        if (c === '(') continue;
        await page.keyboard.press(c === ')' ? 't' : TUS[c] || c);
    }
}
const kur = (page, n) => expect.poll(async () => { const d = await durum(page); return d.is + d.durum; }, { timeout: 15000 }).toBe(n + 'kur');
const blok = (page, t) => page.locator(`.vu-palet [data-blok="${t}"]`);
const renkSayisi = (page) => page.evaluate(() => {
    const k = document.createElement('canvas'); k.width = k.height = 24;
    const x = k.getContext('2d'); x.drawImage(document.querySelector('.vu-tuval'), 0, 0, 24, 24);
    const p = x.getImageData(0, 0, 24, 24).data, r = new Set();
    for (let i = 0; i < p.length; i += 4) r.add([p[i] >> 4, p[i + 1] >> 4, p[i + 2] >> 4].join());
    return r.size;
});
/** Görünen her şey oyun alanının içinde mi, düğmeler parmağa yeter mi, blok blokla çakışıyor mu? */
const sigma = (page) => page.evaluate(() => {
    const w = document.querySelector('.vu-wrap').getBoundingClientRect(), D = [];
    const gor = (s) => [...document.querySelectorAll(s)].filter((e) => e.getBoundingClientRect().width);
    for (const e of gor('.vu-wrap button, .vu-soz, .vu-cip, .vu-program > *, .vu-kac')) {
        const r = e.getBoundingClientRect();
        if (r.left < w.left - 0.5 || r.right > w.right + 0.5 || r.top < w.top - 0.5 || r.bottom > w.bottom + 0.5) D.push('taştı: ' + e.className);
        if (e.tagName === 'BUTTON' && Math.min(r.width, r.height) < 39.5) D.push(`küçük: ${e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const P = gor('.vu-program, .vu-palet, .vu-kumanda, .vu-mesaj, .vu-ust').map((e) => [e.className, e.getBoundingClientRect()]);
    P.forEach(([a, r], i) => P.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) D.push(`çakıştı: ${a} / ${b}`); }));
    const soz = document.querySelector('.vu-soz');
    if (soz.scrollHeight > soz.clientHeight + 1 || soz.scrollWidth > soz.clientWidth + 1) D.push('söz kesildi');
    if (document.documentElement.scrollWidth > innerWidth) D.push('sayfa yana taştı');
    return D;
});

test('oyunda emoji ikon ve marka sözü yok; düğme resimleri dosyada', async ({ page }) => {
    for (const f of ['js/games/lego-macerasi.js', 'js/games/lego-macerasi-cizim.js', 'js/games/lego-macerasi-isler.js', 'css/lego-macerasi.css']) {
        const satir = fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).findIndex((s) => EMOJI.test(s));
        expect(satir + 1, `${f} emoji içeren satır`).toBe(0);
    }
    for (const r of ['i_ok', 'i_al', 'i_birak', 'i_tekrar', 'i_adim', 'i_oynat', 'i_dur', 'i_silgi', 'i_kasaba', 'parca', 'vinc', 'zip', 'sus', 'ufuk', 'zemin', 'deniz']) {
        expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/lego-macerasi', r + '.webp')), r).toBe(true);
    }
    await ac(page, [1366, 768], kayit(23));
    const yazi = () => page.locator('.vu-wrap').evaluate((e) => e.innerText + [...e.querySelectorAll('[aria-label], [title]')].map((x) => x.getAttribute('aria-label') + ' ' + x.title).join(' '));
    expect(await yazi()).not.toMatch(/lego/i);
    await page.locator('.vu-ana').click();
    expect(await yazi()).not.toMatch(/lego/i);
});

for (const ekran of EKRANLAR) {
    test(`${ekran.join('x')}: kaydırmadan sığar, ilk iş oynanır, sıradaki iş kendi gelir`, async ({ page }) => {
        await ac(page, ekran);
        expect(await sigma(page)).toEqual([]);
        expect(await renkSayisi(page), 'sahne boyandı').toBeGreaterThan(20);
        await kur(page, '1-1');
        for (const t of 'ARRB') await blok(page, t).click();
        expect((await durum(page)).program).toBe('ARRB');
        await page.locator('.vu-oynat').click();
        await expect(page.locator('.vu-oynat')).toHaveText('Dur');

        // Parlayan blok ile vincin yaptığı iş aynı: 2. ve 3. blok yanarken araba sırayla 1→2→3. sütunlara gider
        const iz = await page.evaluate(() => new Promise((r) => {
            const iz = [], bas = performance.now();
            const kare = () => {
                const d = LegoMacerasi.durum(), s = d.sahne.durum(), el = document.querySelector('.vu-simdi');
                if (d.durum === 'calis' && el) iz.push([el.dataset.yol, s.sutun, s.tasi, s.x]);
                if (d.durum === 'kutla' || performance.now() - bas > 15000) r(iz); else requestAnimationFrame(kare);
            };
            kare();
        }));
        expect([...new Set(iz.map((q) => q[0]))], 'bloklar sırayla parlar').toEqual(['0', '1', '2', '3']);
        for (const [yol, sutun, tasi] of iz) {
            if (yol === '1') expect([sutun, tasi]).toEqual([2, 'duvar']);
            if (yol === '2') expect([sutun, tasi]).toEqual([3, 'duvar']);
        }
        const x1 = iz.filter((q) => q[0] === '1').map((q) => q[3]);
        expect(Math.max(...x1) - Math.min(...x1), 'vinç gerçekten yürür').toBeGreaterThan(20);

        await expect(page.locator('.vu-kutla.goster')).toBeVisible();
        await expect(page.locator('.vu-kutla img.dolu')).toHaveCount(3);
        await kur(page, '1-2');
        expect((await durum(page)).parcalar, 'konan tuğla yerinde kaldı').toContain('duvar30');
        expect(await page.evaluate((a) => JSON.parse(localStorage.getItem(a)), ANAHTAR)).toEqual({ v: 1, is: { '1-1': 3 }, son: '1-2' });
        expect(await sigma(page)).toEqual([]);

        // En kalabalık iş: 14 yer, Tekrarla, sayı seçici
        await page.evaluate((a) => { const is = {}; for (let p = 1; p < 5; p++) for (let n = 1; n < 5; n++) is[p + '-' + n] = 3; is['5-1'] = is['5-2'] = is['5-3'] = 3; localStorage.setItem(a, JSON.stringify({ v: 1, is, son: '5-4' })); }, ANAHTAR);
        await page.reload();
        await expect(page.locator('.vu-ana')).toHaveText('Devam et: 5. Şato');
        expect(await page.locator('.vu-menu').evaluate((e) => e.scrollHeight - e.clientHeight), 'menü kaydırmasız').toBeLessThanOrEqual(1);
        await page.locator('.vu-ana').click();
        await kur(page, '5-4');
        await yazTus(page, await cozum(page, 5, 4));
        expect(await sigma(page)).toEqual([]);
        await page.locator('.vu-h.vu-b-t').first().click();
        await expect(page.locator('.vu-kac')).toBeVisible();
        expect(await sigma(page)).toEqual([]);
    });
}

for (const ekran of [[768, 1024], [1024, 768], [667, 375], [568, 320]]) {
    test(`${ekran.join('x')}: tablet ve küçük yan ekranda en uzun program da panele sığar`, async ({ page }) => {
        await ac(page, ekran, kayit(19));
        await page.locator('.vu-ana').click();
        await kur(page, '5-4');
        await yazTus(page, await cozum(page, 5, 4));
        const alcak = ekran[1] < 350;                            // 320 px: panel kendi içinde kayar, yana taşmaz
        expect((await sigma(page)).filter((s) => !(alcak && /^taştı/.test(s)))).toEqual([]);
        expect(await page.locator('.vu-panel').evaluate((e) => e.scrollWidth - e.clientWidth), 'yana kayma yok').toBeLessThanOrEqual(1);
        if (alcak) {
            await page.locator('.vu-oynat').scrollIntoViewIfNeeded();
            await expect(page.locator('.vu-oynat')).toBeInViewport({ ratio: 1 });
        }
    });
}

test('Sekme ve Enter ile programdaki blok çıkarılır, düğmeler çalışır', async ({ page }) => {
    await ac(page, [1280, 720]);
    await yazTus(page, 'ARR');
    await page.locator('.vu-h[data-yol="1"]').focus();
    await page.keyboard.press('Enter');
    expect((await durum(page)).program).toBe('AR');
    await blok(page, 'B').focus();
    await page.keyboard.press('Enter');
    expect((await durum(page)).program, 'imleç çıkan bloğun yerinde').toBe('ABR');
});

test('hata: yanlış blok işaretlenir, nedeni yazılır, program silinmez, parçalar yerine döner', async ({ page }) => {
    test.setTimeout(60000);                                      // üç ayrı yürüyüş gerçek hızda izlenir
    await ac(page, [1366, 768], kayit(1));
    await page.locator('.vu-ana').click();
    await kur(page, '1-2');
    const once = (await durum(page)).parcalar;
    await yazTus(page, 'LARB');                                  // kapı yanlış yere: palete konur, sonra hiçbir şey kalmaz
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await durum(page)).durum, { timeout: 15000 }).toBe('hata');
    let d = await durum(page);
    expect(d.isaret, 'komutlar bitti, plan dolmadı: tek blok suçlu değil').toBeNull();
    await expect(page.locator('.vu-soz.hata')).not.toHaveText('');
    await kur(page, '1-2');
    d = await durum(page);
    expect(d.program).toBe('LARB');
    expect(d.parcalar, 'parçalar başlangıç yerinde').toEqual(once);

    await page.keyboard.press('Backspace');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('b');                              // LARRRB: kapı dolu sütunun üstüne gelir
    await page.keyboard.press('Enter');
    await expect(page.locator('.vu-hatali')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('.vu-hatali')).toHaveAttribute('data-yol', '5');
    await expect(page.locator('.vu-hatali')).toHaveClass(/vu-b-b/);
    await expect(page.locator('.vu-soz.hata')).toBeVisible();
    await kur(page, '1-2');
    // İşaretli bloktan bir öncekine dokun: çıkar, imleç orada kalır; program düzelir
    await page.locator('.vu-h[data-yol="4"]').click();
    expect((await durum(page)).program).toBe('LARRB');
    await expect(page.locator('.vu-hatali')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await kur(page, '1-3');
});

test('sütun dışına yürüyünce tam o blok işaretlenir; Dur ve Adım çalışır', async ({ page }) => {
    await ac(page, [390, 780], kayit(1));
    await page.locator('.vu-ana').click();
    await yazTus(page, 'LLA');
    await page.locator('.vu-oynat').click();
    await expect(page.locator('.vu-hatali')).toHaveAttribute('data-yol', '1', { timeout: 15000 });
    await kur(page, '1-2');
    await page.locator('.vu-h[data-yol="1"]').click();
    await page.keyboard.press('ArrowRight');                     // imleç aynı yerde: LRA
    expect((await durum(page)).program).toBe('LRA');
    await page.locator('.vu-adim').click();
    await expect.poll(async () => (await durum(page)).sutun).toBe(0);
    await page.waitForTimeout(700);
    expect((await durum(page)).sutun, 'adım tek blok yürütür').toBe(0);
    await page.locator('.vu-adim').click();
    await expect.poll(async () => (await durum(page)).sutun).toBe(1);
    await page.waitForTimeout(600);
    await page.locator('.vu-oynat').click();                     // kalanı kendi yürür
    await expect(page.locator('.vu-oynat')).toHaveText('Dur');
    await page.locator('.vu-oynat').click();
    await kur(page, '1-2');
    expect((await durum(page)).program).toBe('LRA');
});

test('proje klavyeyle baştan sona biter: hub 2. seviyeye geçer, kulübe Kasabam’da durur', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page, [1280, 720]);
    await page.locator('.vu-hiz').click();
    await expect(page.locator('.vu-hiz')).toHaveText('×2');
    for (let n = 1; n <= 4; n++) {
        await kur(page, '1-' + n);
        await yazTus(page, await cozum(page, 1, n));
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await durum(page)).durum, { timeout: 20000 }).toBe('kutla');
        await sar(page, n < 4 ? 2.2 : 1);
    }
    await expect(page.locator('.vu-kutla b')).toHaveText('Kulübe hazır!');
    await expect(page.locator('#app-toast')).toHaveText(/2\. seviye geliyor/, { timeout: 10000 });
    await kur(page, '2-1');
    expect(await page.evaluate(() => [GameEngine.getCurrentLevel(), Progress.getLevelStars('lego-macerasi', 1)])).toEqual([2, 3]);
    await page.locator('.vu-ev').click();
    await expect(page.locator('.vu-kart.bitti')).toHaveCount(1);
    await expect(page.locator('.vu-kart').nth(1)).toBeEnabled();
    await expect(page.locator('.vu-kart').nth(2), '3. proje kilitli').toBeDisabled();
    await page.locator('.vu-kart').nth(1).click();
    await kur(page, '2-1');
});

test('kayıttan devam ve proje seçimi hub seviyesini de değiştirir', async ({ page }) => {
    await ac(page, [844, 390], kayit(9, '3-2'));
    await expect(page.locator('.vu-ana')).toHaveText('Devam et: 3. Deniz Feneri');
    await page.locator('.vu-kart').nth(1).click();
    await kur(page, '2-1');
    expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(2);
    await page.locator('.vu-ev').click();
    await page.locator('.vu-kart').nth(2).click();
    await kur(page, '3-2');
    expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
});

test('Tekrarla: dokunarak kurulur, sayı seçilir, içi boşken uyarır, tur sayacı yürür, 3 yıldız', async ({ page }) => {
    await ac(page, [390, 780], kayit(12));
    await page.locator('.vu-ana').click();
    await kur(page, '4-1');
    await expect(blok(page, 'T').locator('em')).toHaveText('Yeni');
    await blok(page, 'T').click();
    await expect(page.locator('.vu-kac')).toBeVisible();
    await page.locator('.vu-kac button', { hasText: '×3' }).click();
    await expect(page.locator('.vu-kac')).toBeHidden();
    await expect(page.locator('.vu-n')).toHaveText('×3');
    await page.locator('.vu-oynat').click();
    await expect(page.locator('.vu-soz.hata')).toContainText('içi boş');
    for (const t of 'ARBL') await blok(page, t).click();
    await expect(blok(page, 'T')).toHaveText(/Tamam/);
    await blok(page, 'T').click();
    expect((await durum(page)).program).toBe('T3(ARBL)');
    // İçteki blokların rengi mor şeridin altında kalmaz
    const orta = await page.locator('.vu-h.vu-b-a').boundingBox();
    const renk = await page.evaluate(async (k) => { const e = document.elementFromPoint(k.x + 6, k.y + k.height / 2); return getComputedStyle(e).backgroundColor + ' ' + getComputedStyle(e).zIndex + ' ' + getComputedStyle(e, '::after').zIndex; }, orta);
    expect(renk).toBe('rgb(28, 129, 71) auto -1');
    await page.locator('.vu-oynat').click();
    await expect(page.locator('.vu-tur')).toHaveText('1/3');
    await expect(page.locator('.vu-tur')).toHaveText('3/3', { timeout: 20000 });
    await expect(page.locator('.vu-kutla img.dolu')).toHaveCount(3, { timeout: 15000 });
    await kur(page, '4-2');
});

test('blok sürüklenerek yer değiştirir; şeridin dışına bırakılan çıkar; yer dolunca söylenir', async ({ page }) => {
    await ac(page, [1366, 768]);
    await kur(page, '1-1');
    await yazTus(page, 'RARB');
    const kutu = (y) => page.locator(`.vu-h[data-yol="${y}"]`).boundingBox();
    const surukle = async (a, x, y) => { const k = await kutu(a); await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await page.mouse.down(); await page.mouse.move(x, y, { steps: 8 }); await page.mouse.up(); };
    const h = await kutu(0);
    await surukle(1, h.x + 8, h.y + h.height / 2);
    expect((await durum(page)).program, 'Al başa geldi').toBe('ARRB');
    await surukle(3, h.x, h.y - 220);
    expect((await durum(page)).program).toBe('ARR');
    await expect(page.locator('.vu-golge')).toHaveCount(0);
    await yazTus(page, 'BAAA');
    await expect(page.locator('.vu-soz.hata')).toContainText('Yer kalmadı');
    expect((await durum(page)).program).toHaveLength(6);
});

test('ipucu: üç hatadan sonra ilk bloklar, altı hatadan sonra Zıp gösterir; gösteri yıldız vermez', async ({ page }) => {
    test.setTimeout(90000);
    await ac(page, [360, 640]);
    await page.locator('.vu-ampul').click();
    await expect(page.locator('.vu-soz.ipucu')).toHaveText(await page.evaluate(() => VincIsler.PROJELER[0].isler[0].ipucu));
    await yazTus(page, 'B');
    for (let i = 1; i <= 6; i++) {
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await durum(page)).hatalar, { timeout: 10000 }).toBe(i);
        await sar(page, 3);
        await kur(page, '1-1');
        if (i === 3) {
            await expect(page.locator('.vu-ampul')).toHaveClass(/parlak/);
            await page.locator('.vu-ampul').click();
            await expect(page.locator('.vu-soz.ipucu .vu-mini')).toHaveCount(2);
            await expect(page.locator('.vu-gec')).toBeHidden();
        }
    }
    await expect(page.locator('.vu-gec')).toBeVisible();
    expect(await sigma(page)).toEqual([]);
    await page.locator('.vu-gec').click();
    await expect.poll(async () => (await durum(page)).durum).toBe('gosteri');
    await kur(page, '1-2');
    expect(await page.evaluate((a) => JSON.parse(localStorage.getItem(a)).is, ANAHTAR)).toEqual({ '1-1': 0 });
});

test('mola: P durdurur, vinç kıpırdamaz, aynı yerden sürer', async ({ page }) => {
    await ac(page, [1280, 720]);
    await yazTus(page, 'ARRB');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await durum(page)).sutun, { timeout: 8000 }).toBe(2);
    await page.keyboard.press('p');
    await expect(page.locator('.vu-perde')).toBeVisible();
    const x = (await durum(page)).x;
    await page.waitForTimeout(700);
    expect((await durum(page)).x).toBe(x);
    await page.locator('.vu-perde').click();
    await expect(page.locator('.vu-perde')).toBeHidden();
    await kur(page, '1-2');
});

test('resimler inmezse de düz şekillerle oynanır, istek yağmaz', async ({ page }) => {
    let istek = 0;
    await page.route(/assets\/images\/oyun\/lego-macerasi\//, (r) => { istek++; return r.abort(); });
    await ac(page, [390, 780]);
    await kur(page, '1-1');
    await page.waitForTimeout(1500);
    expect(istek, 'aynı sayfa her karede yeniden istenmez').toBeLessThan(45);
    expect(await renkSayisi(page)).toBeGreaterThan(8);
    for (const t of 'ARRB') await blok(page, t).click();
    await page.locator('.vu-oynat').click();
    await kur(page, '1-2');
});

test('oyundan çıkınca kare döngüsü, tuş dinleyicisi ve sahne kalmaz', async ({ page }) => {
    await ac(page, [1280, 720]);
    await yazTus(page, 'ARRB');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    await expect(page.locator('.vu-wrap')).toHaveCount(0);
    await page.keyboard.press('a');
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => LegoMacerasi.durum().sahne)).toBeNull();
});
