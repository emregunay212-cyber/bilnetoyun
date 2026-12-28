/* ============================================
   Vinç Ustası (lego-macerasi): akış, arayüz ve sahne — kurallar ve 24 işin çözümü tests/lego-macerasi-motor.mjs'te
   Altı ekran boyunda kaydırmasız sığar ve oynanır; blok parlarken vinç de o işi yapar; hata doğru bloğu gösterir, program silinmez;
   Tekrarla, sürükleme, ipucu, gösteri, mola, kayıt ve proje geçişi çalışır; resimler inmezse de oynanır.
   Çalıştırma: npx playwright test tests/lego-macerasi.spec.js
   ============================================ */
'use strict';

/* global LegoMacerasi, VincIsler, VincMotor, GameEngine, Progress, AudioManager */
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
    await hazir(page);
}
/** Oyun hazır ve hub'ın açılış perdesi kalktı: perde solarken üstte durur, ilk dokunuşu yutar. */
async function hazir(page) {
    await expect(page.locator('.vu-wrap.hazir')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('#splash-screen')).toBeHidden();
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
        await expect.poll(() => renkSayisi(page), 'sahne boyandı').toBeGreaterThan(20);    // plan panosu belirerek gelir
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
        await hazir(page);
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
    await page.waitForTimeout(600);                              // ilk yarım saniyedeki ikinci dokunuş "Dur" sayılmaz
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
    await expect(page.locator('.vu-soz.hata')).toBeVisible();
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

test('"Kaç kez?" balonu açıkken de yazılar okunur: boş Tekrarla uyarısı, ipucu, yer kalmadı', async ({ page }) => {
    await ac(page, [1366, 768], kayit(13));
    await page.locator('.vu-ana').click();
    await kur(page, '4-2');                                      // 5 yer
    const balon = page.locator('.vu-kac'), soz = page.locator('.vu-soz');
    await blok(page, 'T').click();
    await expect(balon).toBeVisible();
    await expect(page.locator('.vu-oynat'), 'içi boşken Çalıştır çağırmaz').not.toHaveClass(/cagir/);
    await page.locator('.vu-oynat').click();
    await expect(soz).toHaveText('Tekrarla’nın içi boş. İçine blok koy.');
    await expect(soz).toBeVisible();
    await expect(balon).toBeHidden();
    await expect(page.locator('.vu-hatali')).toHaveClass(/vu-b-t/);
    await blok(page, 'R').click();                               // imleç boş Tekrarla'nın içinde kaldı
    expect((await durum(page)).program).toBe('T2(R)');
    await page.locator('.vu-h.vu-b-t').click();
    await expect(balon).toBeVisible();
    await page.locator('.vu-ampul').click();
    await expect(soz).toBeVisible();
    await expect(soz).toHaveClass(/ipucu/);
    for (const t of 'RRR') await blok(page, t).click();
    await page.locator('.vu-h.vu-b-t').click();
    await expect(balon).toBeVisible();
    await blok(page, 'A').click();
    await expect(soz).toHaveText(/^Yer kalmadı/);
    await expect(soz).toBeVisible();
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
    const ipucu = await page.evaluate(() => VincIsler.PROJELER[0].isler[0].ipucu), ampul = page.locator('.vu-ampul'), soz = page.locator('.vu-soz.ipucu');
    await expect(ampul).toHaveAttribute('aria-label', 'İpucu, 2 tane var');
    await ampul.click();
    await expect(soz, 'önce yön').toHaveText(ipucu[0]);
    await expect(ampul).toHaveAttribute('aria-label', 'İpucu, 1 tane var');
    await ampul.click();
    await expect(soz, 'sonra yaklaştırma').toHaveText(ipucu[1]);
    await ampul.click();
    await expect(soz, 'üç hatadan önce çözüm yok').toHaveText(ipucu[1]);
    await yazTus(page, 'B');
    for (let i = 1; i <= 6; i++) {
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await durum(page)).hatalar, { timeout: 10000 }).toBe(i);
        await sar(page, 3);
        await kur(page, '1-1');
        if (i === 3) {
            await expect(ampul).toHaveClass(/parlak/);
            await ampul.click();
            await expect(soz).toHaveText(/^Böyle başla:/);
            await expect(page.locator('.vu-soz.ipucu .vu-mini')).toHaveCount(2);
            await expect(ampul).not.toHaveClass(/parlak/);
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

test('üç hatadan sonra da ampul sırayı bozmaz: yön, yaklaştırma, en son ilk bloklar; doğru başlangıç sayılır', async ({ page }) => {
    test.setTimeout(60000);
    await ac(page, [1280, 720], kayit(18));
    await page.locator('.vu-ana').click();
    await kur(page, '5-3');
    const ipucu = await page.evaluate(() => VincIsler.PROJELER[4].isler[2].ipucu), soz = page.locator('.vu-soz.ipucu');
    await yazTus(page, 'ARL');
    for (let i = 1; i <= 3; i++) {
        await page.keyboard.press('Enter');
        await expect.poll(async () => { await sar(page, 0.5); return (await durum(page)).hatalar; }, { timeout: 10000 }).toBe(i);
        await sar(page, 3);
        await kur(page, '5-3');
    }
    for (const beklenen of [ipucu[0], ipucu[1], /^Böyle başla:/]) {
        await expect(page.locator('.vu-ampul')).toHaveClass(/parlak/);
        await page.locator('.vu-ampul').click();
        await expect(soz).toHaveText(beklenen);
    }
    await expect(page.locator('.vu-ampul')).not.toHaveClass(/parlak/);
    // 5-1: ilk üç blok kayıtlı çözümle aynı → "Sırada:", sıradaki iki blok, imleç de oraya gelir
    await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('legomacerasi_ilerleme')); delete k.is['5-1']; localStorage.setItem('legomacerasi_ilerleme', JSON.stringify(k)); });
    await page.reload();
    await hazir(page);
    await page.locator('.vu-ana').click();
    await kur(page, '5-1');
    await yazTus(page, 'ALBB');
    for (let i = 1; i <= 3; i++) {
        await page.keyboard.press('Enter');
        await expect.poll(async () => { await sar(page, 0.5); return (await durum(page)).hatalar; }, { timeout: 10000 }).toBe(i);
        await sar(page, 3);
        await kur(page, '5-1');
    }
    for (let i = 0; i < 3; i++) await page.locator('.vu-ampul').click();
    await expect(soz).toHaveText(/^Sırada:/);
    expect((await durum(page)).imlec, 'imleç yanlış bloğun önünde').toEqual({ ust: 3, ic: null });
    expect(await soz.locator('.vu-mini').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')))).toEqual(['Sağa', 'Al']);
});

/** `is` işini açar, üç hata yapar, programı boşaltır, ampulün ilk iki basamağını geçer. */
async function ucuncuBasamak(page, p, n) {
    await page.evaluate(([a, k]) => localStorage.setItem(a, JSON.stringify(k)), [ANAHTAR, kayit((p - 1) * 4 + n - 1)]);
    await page.reload();
    await hazir(page);
    await page.locator('.vu-ana').click();
    await kur(page, `${p}-${n}`);
    await page.keyboard.press('b');
    for (let i = 1; i <= 3; i++) {
        await page.keyboard.press('Enter');
        await expect.poll(async () => { await sar(page, 0.5); return (await durum(page)).hatalar; }, { timeout: 10000 }).toBe(i);
        await sar(page, 3);
        await kur(page, `${p}-${n}`);
    }
    await page.keyboard.press('Backspace');
    for (let i = 0; i < 2; i++) await page.locator('.vu-ampul').click();
}
const TEK_SATIR = 48;                                        // blok grubu 38 + kutu payı 8 = 46; ikinci satır 66'dan başlar
/** Ampule basar; sözü ve gösterdiği blokları ('T3', 'A', 'L' …) verir. */
async function ampulBas(page) {
    await page.locator('.vu-ampul').click();
    return page.locator('.vu-soz').evaluate((e) => ({
        soz: e.firstChild.textContent, boy: e.offsetHeight, sahne: document.querySelector('.vu-sahne').offsetHeight,
        blok: [...e.querySelectorAll('.vu-mini')].map((m) => { const t = m.className.match(/vu-b-(\w)/)[1].toUpperCase(); return t === 'T' ? 'T' + m.innerText.trim().slice(1) : t; }),
    }));
}

for (const [ekran, isler] of [[[390, 780], ['4-1', '4-3', '4-4', '5-1', '5-3', '5-4', '6-1', '6-2', '6-3']], [[360, 640], ['4-4', '5-4']], [[320, 568], ['4-4', '5-4']], [[844, 390], ['4-4', '5-4']]]) {
    test(`${ekran.join('x')}: ampulün gösterdiğini dizen çocuk her basışta ilerler, sonunda çözüme varır; sahne küçülmez`, async ({ page }) => {
        test.setTimeout(150000);
        await ac(page, ekran, kayit(12));
        for (const ad of isler) {
            const [p, n] = ad.split('-').map(Number), hedef = await cozum(page, p, n);
            let onceki = '';
            await ucuncuBasamak(page, p, n);
            const sahne = await page.locator('.vu-sahne').evaluate((e) => e.offsetHeight);
            for (let tur = 0; tur < 12; tur++) {
                const once = (await durum(page)).program, i = await ampulBas(page), iz = `${ad} "${once}" → ${i.soz} ${i.blok}`;
                expect(i.sahne, iz + ': sahne küçülmez').toBeGreaterThanOrEqual(sahne - 1);
                if (once === hedef) { expect(i.soz, iz).toBe('Programın doğru görünüyor. Çalıştır’a bas!'); break; }
                expect(i.blok.length, iz).toBeGreaterThan(0);
                expect(i.boy, iz + ': tek satır').toBeLessThanOrEqual(TEK_SATIR);
                const imza = i.soz + i.blok;
                expect(imza, iz + ': aynı ipucu yinelendi').not.toBe(onceki);
                onceki = imza;
                for (const b of i.blok) {                        // çocuk yalnız gösterileni dizer: Tamam'a basmaz
                    await blok(page, b[0]).click();
                    if (b[0] === 'T') await page.locator('.vu-kac button', { hasText: '×' + b[1] }).click();
                }
                const sonra = (await durum(page)).program;
                expect(hedef.startsWith(sonra.replace(/\)$/, '')), `${iz}: "${sonra}" çözümün başı`).toBe(true);
            }
            expect((await durum(page)).program, ad).toBe(hedef);
        }
    });
}

for (const ekran of [[390, 780], [320, 568]]) test(`${ekran.join('x')}: ampul döngüsü yarım, sayısı yanlış, içi fazla ya da baştan yanlış programa o hâline göre konuşur`, async ({ page }) => {
    test.setTimeout(60000);
    await ac(page, ekran, kayit(12));
    await ucuncuBasamak(page, 4, 1);                             // çözüm T3(ARBL)
    const dene = async (program, soz, bloklar, imlec) => {
        while ((await durum(page)).program) await page.keyboard.press('Backspace');
        await yazTus(page, program);
        const i = await ampulBas(page);
        expect([i.soz, i.blok, (await durum(page)).imlec], program).toEqual([soz, bloklar, imlec]);
        expect(i.boy, program + ': tek satır').toBeLessThanOrEqual(TEK_SATIR);
    };
    await dene('T3(ARB)', 'Sırada:', ['L'], { ust: 0, ic: 3 });
    await blok(page, 'L').click();                               // döngü kapatılmıştı: blok yine de içine girer
    expect((await durum(page)).program).toBe('T3(ARBL)');
    await dene('T3(ARL)', 'Sırada:', ['B', 'L'], { ust: 0, ic: 2 });
    await dene('T3(RB)', 'İçi böyle başlar:', ['A', 'R'], { ust: 0, ic: 0 });
    await dene('T2(ARBL)', 'Sayıyı değiştir:', ['T3'], { ust: 0, ic: 4 });
    await page.locator('.vu-h[data-yol="0"]').click();
    await page.locator('.vu-kac button', { hasText: '×3' }).click();
    expect((await durum(page)).program).toBe('T3(ARBL)');
    await dene('T3(ARBLL)', 'Tekrarla’da fazla blok var.', [], { ust: 0, ic: 4 });
    await dene('RAB', 'Böyle başla:', ['T3', 'A', 'R'], { ust: 0, ic: null });
});

test('Tekrarla’ya çift dokunuş bloğu silmez, sayı balonu ve sözü açık kalır; yarım saniye sonra Tamam boş Tekrarla’yı kapatır', async ({ page }) => {
    await ac(page, [390, 780], kayit(12));
    await page.locator('.vu-ana').click();
    await kur(page, '4-1');
    const k = await blok(page, 'T').boundingBox(), dokun = () => page.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
    for (const ara of [60, 180, 300]) {
        await dokun();
        await page.waitForTimeout(ara - 20);
        await dokun();
        expect((await durum(page)).program, ara + ' ms').toBe('T2()');
        expect((await durum(page)).imlec).toEqual({ ust: 0, ic: 0 });
        await expect(page.locator('.vu-kac')).toBeVisible();
        await expect(page.locator('.vu-soz')).toHaveText('İçine blok koy, bitince Tamam’a bas.');
        await page.waitForTimeout(550);
        await dokun();
        expect((await durum(page)).program, 'bilerek kapatma sürer').toBe('');
        await page.waitForTimeout(100);
    }
});

test('Dolu Tekrarla’da Tamam’a çift dokunuş yeni bir boş Tekrarla koymaz; 0,4 saniye sonra ikincisi konur', async ({ page }) => {
    await ac(page, [390, 780], kayit(12));
    await page.locator('.vu-ana').click();
    await kur(page, '4-1');
    const k = await blok(page, 'T').boundingBox(), dokun = () => page.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
    await dokun();
    await blok(page, 'A').click();
    for (const ara of [60, 180]) {
        await dokun();
        await page.waitForTimeout(ara - 20);
        await dokun();
        expect((await durum(page)).program, ara + ' ms').toBe('T2(A)');
        await page.waitForTimeout(400);
        await dokun();
        expect((await durum(page)).program, 'bilerek ikinci Tekrarla').toBe('T2(A)T2()');
        await page.waitForTimeout(550);
        await dokun();
        expect((await durum(page)).program).toBe('T2(A)');
        await page.waitForTimeout(100);
        await page.locator('.vu-sil').click();
        expect((await durum(page)).program, 'silgi Tekrarla’nın içine girer').toBe('T2()');
        await blok(page, 'A').click();
    }
});

for (const ara of [90, 180, 300]) {
    test(`Çalıştır'a ${ara} ms arayla çift dokunuş koşuyu iptal etmez; Dur sonra çalışır, o da çift dokunuşta yeniden başlatmaz`, async ({ page }) => {
        await ac(page, [390, 780]);
        await yazTus(page, 'ARRB');
        const cift = async () => {
            const k = await page.locator('.vu-oynat').boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 2;
            await page.mouse.click(x, y);
            await page.waitForTimeout(ara);
            await page.mouse.click(x, y);
        };
        await cift();
        await page.waitForTimeout(250);
        expect((await durum(page)).durum).toBe('calis');
        await expect(page.locator('.vu-oynat')).toHaveText('Dur');
        await page.waitForTimeout(400);
        await cift();
        await page.waitForTimeout(250);
        expect((await durum(page)).durum).toBe('kur');
        await page.waitForTimeout(400);
        await page.locator('.vu-oynat').click();
        await kur(page, '1-2');
    });
}

test('Tekrarla’nın içindeki hata: kaçıncı tur olduğu yazar, rozet kalır; hata sesi bir kez çalar', async ({ page }) => {
    test.setTimeout(60000);
    await ac(page, [390, 780], kayit(12));
    await page.locator('.vu-ana').click();
    await kur(page, '4-1');
    await page.evaluate(() => { window.__ses = []; const e = AudioManager.play; AudioManager.play = (a) => { window.__ses.push(a); return e.call(AudioManager, a); }; });
    const hata = async (p) => {
        while ((await durum(page)).program) await page.keyboard.press('Backspace');
        await yazTus(page, p);
        await page.evaluate(() => { window.__ses = []; });
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await durum(page)).durum, { timeout: 15000 }).toBe('hata');
        await page.waitForTimeout(400);
        return page.evaluate(() => window.__ses.filter((a) => a === 'error').length);
    };
    expect(await hata('T3(ARB)'), 'hata sesi').toBe(1);
    await expect(page.locator('.vu-soz.hata')).toHaveText(/^2\. turda: bu parça yerine oturdu/);
    await expect(page.locator('.vu-h.vu-b-t .vu-tur')).toHaveText('2/3');
    await kur(page, '4-1');
    await expect(page.locator('.vu-h.vu-b-t .vu-tur'), 'çocuk düzeltene kadar durur').toHaveText('2/3');
    for (const p of ['B', 'L', 'AA', 'A']) {
        expect(await hata(p), p + ' hata sesi').toBe(1);
        await expect(page.locator('.vu-tur')).toHaveCount(0);
        await kur(page, '4-1');
    }
    expect(await page.evaluate(() => GameEngine.getScore().wrong), 'hub her hatayı bir kez sayar').toBe(5);
});

test('ilk iş yazısız da anlaşılır: ışık sıradaki bloğu, program tamamlanınca Çalıştır’ı gösterir', async ({ page }) => {
    await ac(page, [390, 780]);
    const parlayan = () => page.locator('.vu-wrap .cagir').evaluateAll((e) => e.map((x) => x.dataset.blok || 'oynat'));
    for (const t of 'ARRB') {
        expect(await parlayan()).toEqual([t]);
        await blok(page, t).click();
    }
    expect(await parlayan()).toEqual(['oynat']);
    await page.keyboard.press('Backspace');
    expect(await parlayan()).toEqual(['B']);
    await page.keyboard.press('ArrowLeft');                      // bu işte Sola yok: program değişmez
    await page.keyboard.press('a');                              // yoldan çıktı: ne yanlış blok ne Çalıştır parlar
    expect(await parlayan()).toEqual([]);
});

test('üç yıldız sözü doğru: daha kısası varken "en kısa" denmez', async ({ page }) => {
    await ac(page, [1280, 720], kayit(16));
    await page.locator('.vu-ana').click();
    await kur(page, '5-1');
    await page.locator('.vu-hiz').click();
    await yazTus(page, 'ALBRALLB');
    await page.keyboard.press('Enter');
    await expect(page.locator('.vu-soz.iyi')).toHaveText('Üç yıldız! 8 blok. Tekrarla ile daha kısası da var.', { timeout: 20000 });
    await kur(page, '5-2');
});

for (const ekran of [...EKRANLAR, [768, 1024], [667, 375]]) {
    test(`${ekran.join('x')}: bütün ipuçları ve hata cümleleri kesilmeden sığar`, async ({ page }) => {
        await ac(page, ekran, kayit(19));
        await page.locator('.vu-ana').click();
        await kur(page, '5-4');                                  // en kalabalık panel: 14 yer
        await yazTus(page, 'T2(ALBR)LT2(ALLBRR)');
        const kotu = await page.evaluate(() => {
            const S = new Set(), e = document.querySelector('.vu-soz'), w = document.querySelector('.vu-wrap'), sinif = e.className, D = [];
            VincIsler.PROJELER.forEach((P, i) => P.isler.forEach((_, j) => {
                const is = VincIsler.kur(i + 1, j + 1), b = VincMotor.basla(is), M = VincMotor;
                is.ipucu.forEach((c) => S.add(c));
                S.add(is.soz);
                const gor = new Set(), sira = [b];               // bu işte gerçekten çıkabilen her cümle, en uzun hâliyle (tur sözüyle)
                while (sira.length && gor.size < 1500) {
                    const d = sira.shift(), k = JSON.stringify([d.x, d.kanca, d.yigin]);
                    if (gor.has(k) || !M.eksik(d)) continue;
                    gor.add(k);
                    S.add(d.kanca ? VincIsler.neden('havada', { parca: d.kanca }) : VincIsler.neden('eksik', { eksik: M.eksik(d) }));
                    for (const t of 'LRAB') { const c = M.kopya(d), s = M.yap(c, t); if (s.tamam) sira.push(c); else S.add(VincIsler.neden(s.neden, s, is.blok.includes('T') ? 3 : 0)); }
                }
            }));
            const pr = document.querySelector('.vu-kumanda').getBoundingClientRect().bottom;
            for (const c of S) {
                e.textContent = c;
                e.className = 'vu-soz hata';
                const r = e.getBoundingClientRect(), k = document.querySelector('.vu-kumanda').getBoundingClientRect(), W = w.getBoundingClientRect();
                if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) D.push('kesildi: ' + c);
                if (k.bottom > W.bottom + 0.5 || r.top < W.top) D.push(`panel taştı (${Math.round(k.bottom - W.bottom)}): ` + c);
                if (r.height > 62) D.push(`${Math.round(r.height)} px yüksek: ` + c);
            }
            e.className = sinif;
            return { adet: S.size, D: D.slice(0, 8), pr };
        });
        expect(kotu.adet).toBeGreaterThan(150);
        expect(kotu.D).toEqual([]);
    });
}

/** Sahne koordinatından tuval pikseli: [r, g, b] */
const piksel = (page, noktalar) => page.evaluate((N) => {
    const s = LegoMacerasi.durum().sahne.durum(), t = document.querySelector('.vu-tuval'), x = t.getContext('2d'), q = s.tuval;
    return N.map(([a, b]) => [...x.getImageData(Math.round(a * q.olc + q.x), Math.round(b * q.olc + q.y), 1, 1).data].slice(0, 3));
}, noktalar);

test('sahne: vinç rayında kesik yok', async ({ page }) => {
    for (const [i, ekran] of [[1366, 768], [1280, 720], [1024, 768]].entries()) {
        if (i) { await page.setViewportSize({ width: ekran[0], height: ekran[1] }); await page.waitForTimeout(400); } else await ac(page, ekran);
        const kesik = await page.evaluate(() => {
            const s = LegoMacerasi.durum().sahne.durum(), t = document.querySelector('.vu-tuval'), x = t.getContext('2d'), q = s.tuval;
            const y0 = Math.round((s.ray - 16) * q.olc + q.y), x0 = Math.max(0, Math.round(-190 * q.olc + q.x)), g = Math.round((s.x - 50) * q.olc + q.x) - x0, b = Math.max(4, Math.round(8 * q.olc));
            const p = x.getImageData(x0, y0, g, b).data, koyu = (i) => p[i] + p[i + 1] + p[i + 2] < 420, D = [];
            const sutun = Array.from({ length: g }, (_, i) => { for (let j = 0; j < b; j++) if (koyu((j * g + i) * 4)) return 1; return 0; });
            const ilk = sutun.indexOf(1);
            for (let i = ilk; i < g; i++) if (!sutun[i]) D.push(i + x0);
            return { ilk, g, D };
        });
        expect(kesik.ilk, 'ray bulundu').toBeGreaterThanOrEqual(0);
        expect(kesik.g - kesik.ilk, 'rayın görünen boyu').toBeGreaterThan(100);
        expect(kesik.D, ekran.join('x') + ' kesik sütunlar').toEqual([]);
    }
});

test('sahne: plandaki sarı parçanın gölgesi sarımsı görünür, gri değil', async ({ page }) => {
    for (const ekran of [[390, 780], [1366, 768]]) {
        await page.setViewportSize({ width: ekran[0], height: ekran[1] });
        await ac(page, ekran, kayit(12));
        await page.locator('.vu-ana').click();
        await kur(page, '4-1');
        await page.waitForTimeout(900);
        const X = (await page.evaluate(() => LegoMacerasi.durum().sahne.durum().X))[1];
        const N = []; for (let a = -16; a <= 16; a += 8) for (const b of [-16, -22, -28]) N.push([X + a, -2 * 44 + b]);
        const R = await piksel(page, N), ort = [0, 1, 2].map((i) => R.reduce((t, q) => t + q[i], 0) / R.length);
        expect(ort[0] - ort[2], `ortalama renk ${ort.map(Math.round)}`).toBeGreaterThan(35);
        expect(ort[1] - ort[2], `ortalama renk ${ort.map(Math.round)}`).toBeGreaterThan(20);
    }
});

test('telefonda koşarken alttaki blok, üstündeki Tekrarla’nın ×sayısını örtmez', async ({ page }) => {
    await ac(page, [390, 780], kayit(20));
    await page.locator('.vu-ana').click();
    await kur(page, '6-1');
    await yazTus(page, 'T3(ARRRBLL)');
    await page.keyboard.press('Enter');
    const ortulu = await page.evaluate(() => new Promise((r) => {
        const gor = new Set(), kotu = new Set(), bas = performance.now(), kare = () => {
            const a = document.querySelector('.vu-h.vu-simdi:not(.vu-b-t)'), n = document.querySelector('.vu-n');
            if (a && n) {
                gor.add(a.dataset.yol);
                // Parlayan bloğun çerçevesi (4 px) rozete değiyorsa Tekrarla onun üstünde çizilmeli (gölge elementFromPoint'e görünmez)
                const k = n.getBoundingClientRect(), r = a.getBoundingClientRect(), z = (e) => +getComputedStyle(e).zIndex || 0;
                if (r.left - 5 < k.right && r.right + 5 > k.left && r.top - 5 < k.bottom && r.bottom > k.top && z(n.closest('.vu-h')) <= z(a)) kotu.add(a.dataset.yol);
            }
            if (gor.size === 7 || performance.now() - bas > 12000) r({ gor: gor.size, kotu: [...kotu] }); else requestAnimationFrame(kare);
        };
        kare();
    }));
    expect(ortulu).toEqual({ gor: 7, kotu: [] });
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

test('klavyeyle seçilen Ana sayfa ve Tam ekran düğmesinde Enter o düğmeyi çalıştırır: Kasabam ve oyun açıkken', async ({ page }) => {
    const buyuk = page.locator('#game-container.is-fullscreen'), menu = page.locator('.vu-menu');
    const tus = async (sec, t) => { await page.locator(sec).focus(); await page.keyboard.press(t); };
    // ölçülen, tuşun hangi düğmeye gittiği: tarayıcının gerçek tam ekranı geç haber verip hızlı açıp kapamada büyütmeyi siliyor, yalnız CSS büyütmesi kalır
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); Element.prototype.webkitRequestFullscreen = () => {}; });
    await ac(page, [1280, 720], kayit(2, '1-3'));
    for (const yer of ['Kasabam', 'oyun']) {
        if (yer === 'oyun') { await page.locator('.vu-ana').click(); await kur(page, '1-3'); }
        await tus('#game-fullscreen', 'Enter');
        await expect(buyuk, `${yer}: büyür`).toHaveCount(1);
        await tus('#game-fullscreen', 'Space');
        await expect(buyuk, `${yer}: küçülür`).toHaveCount(0);
        await expect(menu).toBeVisible({ visible: yer === 'Kasabam' });
    }
    // blok dizmeye dönen çocuğun Enter'ı yine Çalıştır'dır; fareyle basılan düğme de Enter'ı almaz
    const calisir = async (neden) => {
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        await expect.poll(async () => (await durum(page)).durum, { message: neden }).toBe('calis');
        await expect(buyuk, neden).toHaveCount(1);
    };
    await tus('#game-fullscreen', 'Enter');
    await calisir('klavyeyle büyüttükten sonra');
    await page.reload();
    await hazir(page);
    await page.locator('#game-fullscreen').click();
    await page.keyboard.press('Enter');
    await expect(menu, 'Kasabam: fareyle büyütüp Enter oyunu başlatır').toBeHidden();
    await kur(page, '1-3');
    await calisir('fareyle büyüttükten sonra');
    for (const yer of ['Kasabam', 'oyun']) {
        await page.goto('/?oyun=lego-macerasi');                    // hub'a dönünce adres oyunu göstermez
        await hazir(page);
        if (yer === 'oyun') { await page.locator('.vu-ana').click(); await kur(page, '1-3'); }
        await tus('#game-home', 'Enter');
        await expect(page.locator('#hub'), `${yer}: hub'a döner`).toBeVisible();
    }
});

const hubYildiz = (page, p) => page.evaluate((n) => Progress.getLevelStars('lego-macerasi', n), p);

test('projenin son işi biter bitmez hub yıldızı kaydolur: kutlama sürerken çıkan çocuk onu kaybetmez', async ({ page }) => {
    await ac(page, [1280, 720], kayit(3, '1-4'));
    await page.locator('.vu-ana').click();
    await kur(page, '1-4');
    await yazTus(page, await cozum(page, 1, 4));
    await page.keyboard.press('Enter');
    await expect.poll(async () => { await sar(page, 0.5); return (await durum(page)).durum; }, { timeout: 20000 }).toBe('kutla');       // sarma: yavaş makinede gerçek süreye bağlı kalmasın
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    expect(await hubYildiz(page, 1)).toBe(3);
    await expect(page.locator('#total-stars')).toHaveText('3');
});

test('eski kayıt: bitmiş ama yıldızı yazılmamış proje açılışta bir kez tamamlanır; sonradan sıfırlanan yıldız geri gelmez', async ({ page }) => {
    await ac(page, [1280, 720], { v: 1, is: { '1-1': 3, '1-2': 1, '1-3': 2, '1-4': 0, '2-1': 3 }, son: '2-1' });
    expect([await hubYildiz(page, 1), await hubYildiz(page, 2)], 'ortalama 1,5 → 2; yarım proje yazılmaz').toEqual([2, 0]);
    await expect(page.locator('.vu-ana')).toHaveText('Devam et: 2. Köprü');
    await page.reload();                                         // sayfa her açılışta hub'ın ilerlemesini boş başlatır: yönetici sıfırlamış gibi
    await hazir(page);
    expect(await hubYildiz(page, 1)).toBe(0);
});

// Deniz Feneri (3-1, 3-4) üst satırın en dolu hâlidir: en uzun ad, 3-4'te iki basamaklı hedef
for (const ekran of [[320, 568], [346, 700], [360, 640], [375, 667], [568, 320], [667, 375], [760, 360], [800, 370], [844, 390]]) {
    test(`${ekran.join('x')}: üst satır dolu işte de Kasabam düğmesi ekranın içinde ve parmağa yeter`, async ({ page }) => {
        for (const n of [8, 11]) {
            await page.goto('/');
            await page.evaluate(([a, k]) => localStorage.setItem(a, JSON.stringify(k)), [ANAHTAR, kayit(n)]);
            await ac(page, ekran);
            await page.locator('.vu-ana').click();
            await kur(page, `3-${n - 7}`);
            const r = await page.evaluate(() => {
                const w = document.querySelector('.vu-wrap').getBoundingClientRect(), e = document.querySelector('.vu-ev').getBoundingClientRect(), C = [...document.querySelectorAll('.vu-ust > *')].map((x) => x.getBoundingClientRect()).filter((x) => x.width);
                return { sag: Math.round(w.right - e.right), en: e.width, boy: e.height, binen: C.some((a, i) => C.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)) };
            });
            expect(r.sag, `3-${n - 7}: sağda pay`).toBeGreaterThanOrEqual(0);
            expect(Math.min(r.en, r.boy + 2)).toBeGreaterThanOrEqual(43.5);
            expect(r.binen, 'üst satırda binme').toBe(false);
        }
    });
}
