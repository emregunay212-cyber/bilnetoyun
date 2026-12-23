/* ============================================
   Kod Macerası (tek kişilik): robot Köpük bloklarla yürütülür (js/games/kod-macerasi*.js)
   Klavyeyle ve dokunarak oynanır; çalışan blok robotla aynı karede parlar, robot kareden kareye atlamadan yürür; takılınca program
   silinmez, hatalı blok işaretlenir; bölüm ve dünya geçişi kendiliğinden; altı ekran boyunda her şey sığar.
   Kurallar ve bölümler: tests/kod-macerasi-motor.mjs. Online sürüm burada AÇILMAZ (canlı odaya yazar), yalnız dosyası yüklenir.
   ============================================ */
'use strict';

/* global KodMacerasi, GameEngine, Progress */
const fs = require('fs');
const path = require('path');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');
const KmMotor = require('../js/games/kod-macerasi-motor.js');
const KmBolumler = require('../js/games/kod-macerasi-bolumler.js');

const ROOT = path.resolve(__dirname, '..');
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{23E9}-\u{23FA}\u{25A0}-\u{25FF}\u{21BB}\u{2302}\u{FE0F}]/u;
const TUS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft', P: 'k' };
const bolumu = (ad) => KmBolumler[ad[0] - 1].bolumler[ad[2] - 1];

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['kod-macerasi']);
        await context.route(/https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => r.abort());
        await context.route(/firebaseio\.com|firebasedatabase\.app/, (r) => r.abort());
        await use(context);
    },
    hatalar: [async ({ page }, use) => {
        const h = [];
        page.on('pageerror', (e) => h.push('JS: ' + e.message));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) h.push('konsol: ' + m.text()); });
        page.on('response', (r) => { if (r.status() >= 400 && /kod-macerasi|gorsel/.test(r.url())) h.push(r.status() + ' ' + r.url()); });
        await use(h);
        expect.soft(h, 'hata yok').toEqual([]);
    }, { auto: true }],
});

const bak = (page) => page.evaluate(() => KodMacerasi.bak());
const durum = (page, d, s = 15000) => expect.poll(async () => (await bak(page)).durum, { timeout: s }).toBe(d);
/** Saati durdurur: kareleri test ilerletir, ölçüm bilgisayarın hızına bağlı kalmaz. Geri açmak: page.clock.resume().
    Saat sayfa açılmadan kurulur (ac'dan önce page.clock.install()): sonradan kurulunca bekleyen gerçek kare araya girip sıçrama gibi görünüyor. */
async function saatDur(page) {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3000));      // pay geniş: yavaş makinede saat bu arada ilerliyor
}
/** Duran saati istenen duruma dek ilerletir, geçen oyun süresini (ms) verir. kare: 16 olağan akış; büyük sayı yavaş cihaz (her adımda tek kare).
    WebKit 16 ms'lik akışı gerçek zamanla aynı hızda işler: çok deneme oynatan test 90 kullanır. */
async function ilerlet(page, d, kare = 16, enCok = 20000) {
    for (let t = 0; t < enCok;) {
        if (kare === 16) { await page.clock.runFor(96); t += 96; } else { await page.clock.fastForward(kare); t += kare; }
        if ((await bak(page)).durum === d) return t;
    }
    throw new Error(`${enCok} ms içinde "${d}" durumuna gelinmedi`);
}
/** Oyunu açar. ad verilirse bütün dünyalar açık bir kayıtla o bölüme haritadan gidilir. */
async function ac(page, { ekran = [1366, 768], ad = null, kayit = null } = {}) {
    await page.setViewportSize({ width: ekran[0], height: ekran[1] });
    const k = kayit || (ad && Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`${Math.floor(i / 5) + 1}-${i % 5 + 1}`, 1])));
    if (k) await page.addInitScript((v) => { if (!sessionStorage.getItem('km_test')) { sessionStorage.setItem('km_test', '1'); localStorage.setItem('kodmacerasi_ilerleme', v); } }, JSON.stringify({ v: 1, bolum: k }));
    await page.goto('/?oyun=kod-macerasi');
    await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
    if (ad) { await page.getByRole('button', { name: 'Harita', exact: true }).click(); await git(page, ad); }
}
async function git(page, ad) {
    if (!await page.locator('.kms-harita').count()) await page.locator('.kms-harita-dugme').click();
    await page.locator('.kms-goz').nth((ad[0] - 1) * 5 + (ad[2] - 1)).click();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', ad);
}
/** Bölümün örnek çözümünü çocuğun basacağı tuşlarla yazar (paket önce dolar, Tekrarla kutusu sayı tuşuyla ayarlanır). */
async function yaz(page, B, program = B.cozum) {
    const k = page.keyboard;
    for (const c of (B.hazir ? '' : B.paket || '')) await k.press(TUS[c]);
    if (B.paket && !B.hazir && B.paket.length < KmMotor.PAKET_EN_COK) await page.locator('.kms-program .kms-yuva').first().click();
    for (const b of KmMotor.oku(program)) {
        if (typeof b === 'string') { await k.press(TUS[b]); continue; }
        await k.press('t');
        for (const c of b.ic) await k.press(TUS[c]);
        if (b.n > 2) await k.press(String(b.n));
        // dört blokla dolmayan kutudan çıkmak için dıştaki boş yuvaya basılır
        const dis = page.locator('.kms-serit > .kms-yuva');
        if (b.ic.length < KmMotor.IC_EN_COK && await dis.count()) await dis.last().click();
    }
    expect((await bak(page)).program, 'yazılan program').toBe(KmMotor.yaz(KmMotor.oku(program)));
}

test('emoji ikon yok, resimler yerinde, dosyalar online sürüme bağlı değil', () => {
    for (const f of ['js/games/kod-macerasi.js', 'js/games/kod-macerasi-cizim.js', 'js/games/kod-macerasi-motor.js', 'js/games/kod-macerasi-bolumler.js', 'css/kod-macerasi-solo.css']) {
        const m = fs.readFileSync(path.join(ROOT, f), 'utf8');
        expect(m.split(/\r?\n/).findIndex((s) => EMOJI.test(s)) + 1, `${f} emoji içeren satır`).toBe(0);
        expect(m.includes('KodMacerasiCore'), f).toBe(false);
    }
    const g = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/games.json'), 'utf8')).games.find((x) => x.slug === 'kod-macerasi');
    expect(g.levels).toBe(KmBolumler.length);
    expect(g.files.js.some((f) => /shared|-mp/.test(f)), 'tek kişilik sürüm online dosyaları indirmez').toBe(false);
    for (const r of ['kopuk', 'kum', 'deniz', 'hazine', 'arka', 'kopuk_portre', 'i_paket', 'i_harita']) expect(fs.existsSync(path.join(ROOT, 'assets/images/oyun/kod-macerasi', r + '.webp')), r).toBe(true);
});

test('klavye: iki okla sandık açılır, kayıt yazılır, sıradaki bölüm kendiliğinden gelir', async ({ page }) => {
    await ac(page);
    await expect(page.locator('.kms-kart'), 'ilk açılışta kart yok, oyun hemen başlar').toHaveCount(0);
    await expect(page.locator('.kms-palet .kms-R'), 'ilk bölümde sıradaki ok parlar').toHaveClass(/isaret/);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.kms-basla')).toHaveClass(/isaret/);
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-basla')).toContainText('Dur');
    await durum(page, 'kutla');
    await expect(page.locator('.kms-kutlama img.dolu')).toHaveCount(3);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kodmacerasi_ilerleme')))).toEqual({ v: 1, bolum: { '1-1': 3 } });
    await expect(page.locator('.kms-wrap'), 'dokunmadan geçer').toHaveAttribute('data-bolum', '1-2', { timeout: 6000 });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    expect((await bak(page)).program).toBe('');
});

// son satır yavaş cihaz: 90 ms'lik karelerde de blok ile robot ayrılmaz, adım atlanmaz
for (const [ad, kare] of [['1-3', 16], ['3-3', 16], ['3-3', 90]]) {
    test(`parlayan blok robotla aynı karede; robot kareden kareye atlamadan yürür (${ad}, ${kare} ms)`, async ({ page }) => {
        const B = bolumu(ad), H = KmMotor.kur(B);
        await page.clock.install();
        await ac(page, { ad });
        await yaz(page, B);
        await saatDur(page);
        await page.evaluate(() => {
            window.__iz = [];
            const kare = () => {
                const b = KodMacerasi.bak();
                if (!b) return;
                const yanan = [...document.querySelectorAll('.kms-program .kms-blok')].findIndex((e) => e.classList.contains('yanan'));
                window.__iz.push({ d: b.durum, x: b.robot.x, y: b.robot.y, yanan, v: b.vurgu });
                if (b.durum !== 'kutla') requestAnimationFrame(kare);
            };
            requestAnimationFrame(kare);
        });
        await page.keyboard.press('Enter');
        await ilerlet(page, 'kutla', kare);
        const iz = (await page.evaluate(() => window.__iz)).filter((k) => k.d === 'calis');
        expect(iz.length, 'yeterli kare ölçüldü').toBeGreaterThan(kare === 16 ? 120 : 20);
        // her çalışan karede robot, parlayan bloğun yürüttüğü iki karenin arasındadır
        const S = KmMotor.calistir(H, KmMotor.oku(B.cozum), []).adimlar;
        let adim = 0;
        for (const k of iz) {
            while (adim < S.length - 1 && !(S[adim].op.i === k.v.i && S[adim].op.j === k.v.j && S[adim].op.tur === k.v.tur)) adim++;
            const yan = adim === S.length - 1 ? 0.65 : 0.01;                          // sandığın önünü kapatmaz, yanında durur
            const once = adim ? S[adim - 1].durum : { x: H.bas.x, y: H.bas.y }, son = S[adim].durum;
            expect(k.x, `${ad} ${adim + 1}. adım`).toBeGreaterThanOrEqual(Math.min(once.x, son.x) - yan);
            expect(k.x).toBeLessThanOrEqual(Math.max(once.x, son.x) + yan);
            expect(k.y).toBeGreaterThanOrEqual(Math.min(once.y, son.y) - 0.01);
            expect(k.y).toBeLessThanOrEqual(Math.max(once.y, son.y) + 0.15);
            expect(k.yanan, 'panoda parlayan blok var').toBeGreaterThanOrEqual(0);
        }
        expect(adim, 'bütün adımlar görüldü').toBe(S.length - 1);
        for (let i = 1; i < iz.length; i++) expect(Math.abs(iz[i].x - iz[i - 1].x) + Math.abs(iz[i].y - iz[i - 1].y), 'sıçrama yok').toBeLessThan(kare === 16 ? 0.08 : 0.4);
        expect(iz.filter((k) => Math.abs(k.x - Math.round(k.x)) + Math.abs(k.y - Math.round(k.y)) > 0.1).length, 'ara konumlar çizilir').toBeGreaterThan(kare === 16 ? 60 : 8);
        await page.clock.resume();
        await durum(page, 'bekle');
    });
}

test('takılınca program silinmez, hatalı blok işaretlenir, tek dokunuşla değişir', async ({ page }) => {
    await ac(page, { ad: '1-2' });
    const B = bolumu('1-2');
    for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-soz')).toContainText('2. blokta kumun kenarına');
    await expect(page.locator('.kms-program .kms-blok').nth(1)).toHaveClass(/hatali/);
    await durum(page, 'bekle');
    const b = await bak(page), H = KmMotor.kur(B);
    expect(b.program, 'program yerinde').toBe('RRU');
    expect([b.robot.x, b.robot.y], 'robot başa döndü').toEqual([H.bas.x, H.bas.y]);
    await page.locator('.kms-program .kms-blok').nth(1).click();
    await page.locator('.kms-palet .kms-L').click();
    expect((await bak(page)).program, 'yenisi aynı yere girer').toBe('RLU');
    await page.keyboard.press('ArrowDown');
    expect((await bak(page)).program, 'sonraki blok sona eklenir').toBe('RLUD');
});

test('hedefe varmadan biten program: üç denemede ipucu, altı denemede atlama; yardım haritayı örtmez', async ({ page }) => {
    await page.clock.install();
    await ac(page, { ad: '1-2' });
    for (const c of 'RLUD') await page.keyboard.press(TUS[c]);
    await page.locator('.kms-hiz').click();
    await saatDur(page);
    for (let i = 0; i < 6; i++) {
        await expect(page.locator('.kms-yardim').first()).toBeVisible({ visible: i >= 3 });
        await page.keyboard.press('Enter');
        expect((await bak(page)).durum).toBe('calis');
        await ilerlet(page, 'bekle', 90);
    }
    await page.clock.resume();
    for (const [width, height] of [[844, 390], [390, 780], [1366, 768]]) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => page.evaluate(() => document.querySelector('.kms-yardim').getBoundingClientRect().top - document.querySelector('.kms-sahne').getBoundingClientRect().top - KodMacerasi.bak().tahtaAlt), { message: `${width}: yardım düğmeleri haritayı örtmez` }).toBeGreaterThan(-1);
    }
    await page.getByRole('button', { name: 'İpucu' }).click();
    await expect(page.locator('.kms-soz')).toContainText('Parlayan');
    await page.getByRole('button', { name: 'Sonra yaparım' }).click();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
});

test('Tekrarla kutusu: sayı döner, tur sayacı işler; Adım, Dur ve hız çalışır', async ({ page }) => {
    await page.clock.install();
    await ac(page, { ad: '3-1' });
    await page.locator('.kms-palet .kms-T').click();
    await expect(page.locator('.kms-tekrar')).toHaveClass(/icte/);
    await page.locator('.kms-palet .kms-R').click();
    expect((await bak(page)).program).toBe('2(R)');
    const sayi = page.locator('.kms-sayi');
    for (const n of [3, 4, 5, 2, 3, 4]) { await sayi.click(); await expect(sayi).toHaveText(n + '×'); }
    // Adım: bir ok yürür ve bekler
    await page.getByRole('button', { name: 'Adım' }).click();
    await durum(page, 'adim');
    const H = KmMotor.kur(bolumu('3-1'));
    expect((await bak(page)).robot.x).toBeCloseTo(H.bas.x + 1, 5);
    await page.keyboard.press('s');
    await durum(page, 'calis'); await durum(page, 'adim');
    expect((await bak(page)).robot.x).toBeCloseTo(H.bas.x + 2, 5);
    // Başlat kaldığı yerden sürer; Dur başa alır ve programı korur
    await page.locator('.kms-basla').click();
    await expect(sayi).toHaveText('3/4');
    await page.locator('.kms-basla').click();
    await durum(page, 'bekle');
    expect(await bak(page)).toMatchObject({ program: '4(R)', robot: { x: H.bas.x, y: H.bas.y } });
    // hız: aynı program ×2'de belirgin kısa sürer
    await saatDur(page);
    const sure = async () => { await page.keyboard.press('Enter'); const s = await ilerlet(page, 'hata'); await ilerlet(page, 'bekle'); return s; };
    const yavas = await sure();
    await page.locator('.kms-hiz').click();
    expect(await sure()).toBeLessThan(yavas * 0.65);
    await page.clock.resume();
    await expect(page.locator('.kms-soz')).toContainText('sandığa varamadım');
});

test('boş kutu, boş paket ve dolu pano sessiz kalmaz', async ({ page }) => {
    await ac(page, { ad: '3-1' });
    await page.keyboard.press('t');
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-soz')).toContainText('kutusu boş');
    await page.keyboard.press('Backspace');
    expect((await bak(page)).program).toBe('');
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowUp');
    expect((await bak(page)).program.length, 'yuva sayısı aşılmaz').toBe(bolumu('3-1').yuva);
    await expect(page.locator('.kms-soz')).toContainText('Yer kalmadı');
    await git(page, '6-2');
    await page.keyboard.press('k');
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-soz')).toContainText('Paket boş');
});

test('son dünya baştan sona oynanır: Paket çalışır, sonda pencere açılır', async ({ page }) => {
    test.setTimeout(120000);
    await ac(page, { ad: '6-1' });
    await page.locator('.kms-hiz').click();
    for (let n = 1; n <= 5; n++) {
        const B = bolumu('6-' + n);
        await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '6-' + n, { timeout: 10000 });
        await yaz(page, B);
        await page.keyboard.press('Enter');
        await durum(page, 'kutla', 30000);
        await expect(page.locator('.kms-kutlama img.dolu'), `6-${n}: örnek çözüm 3 yıldız`).toHaveCount(3);
    }
    await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 8000 });
    expect(await page.evaluate(() => Progress.getLevelStars('kod-macerasi', 6))).toBe(3);
});

test('dünya bitince hub sıradaki dünyayı kendiliğinden açar; yeni dünya kartsız başlar', async ({ page }) => {
    await ac(page, { ad: '1-5' });
    await yaz(page, bolumu('1-5'));
    await page.locator('.kms-hiz').click();
    await page.keyboard.press('Enter');
    await durum(page, 'kutla', 20000);
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '2-1', { timeout: 10000 });
    await expect(page.locator('dialog[open], .kms-kart')).toHaveCount(0);
    expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(2);
    await expect(page.locator('.kms-wrap')).toHaveCount(1);
});

test('kayıt: "Devam et" kaldığı bölümü açar, harita kilitleri doğru, bozuk kayıt oyunu bozmaz', async ({ page }) => {
    await ac(page, { kayit: { '1-1': 3, '1-2': 2, '1-3': 1, '1-4': 3, '1-5': 2, '2-1': 3 } });
    await expect(page.locator('.kms-devam')).toBeFocused();
    await expect(page.locator('.kms-devam')).toContainText('2. dünya, 2. bölüm');
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '2-2');
    expect(await page.evaluate(() => GameEngine.getCurrentLevel()), 'hub seviyesi de geçer').toBe(2);
    await page.locator('.kms-harita-dugme').click();
    expect(await page.locator('.kms-goz:disabled').count()).toBe(30 - 7);
    await expect(page.locator('.kms-goz.var')).toHaveCount(6);
    expect(await page.evaluate(() => document.querySelector('.kms-panel').inert), 'harita açıkken alttaki düğmeler seçilmez').toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.kms-harita')).toHaveCount(0);
    await page.locator('.kms-harita-dugme').click();
    await page.getByRole('button', { name: 'Haritayı kapat' }).click();
    await page.keyboard.press('ArrowUp');
    expect((await bak(page)).program).toBe('U');
    await page.evaluate(() => localStorage.setItem('kodmacerasi_ilerleme', '{"v":1,"bolum":{"9-9":3,"1-1":"x"},'));
    await page.reload();
    await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-1');
});

test('oyundan çıkınca iz kalmaz: tuşlar sayfaya döner, yeniden açılır', async ({ page }) => {
    await ac(page);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    await page.evaluate(() => KodMacerasi.destroy());
    expect(await bak(page)).toBeNull();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    await expect(page.locator('#game-area > *')).toHaveCount(0);
    await page.evaluate(() => GameEngine.startGame(GameEngine.getCurrentGame(), 1));
    await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1);
    expect((await bak(page)).program).toBe('');
});

test('resimler inmese de oynanır', async ({ page, hatalar }) => {
    await page.route(/assets\/images\/oyun\//, (r) => r.abort());
    await ac(page);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await durum(page, 'kutla');
    hatalar.length = 0;
});

test('online sürümün dosyaları yanına yüklenince tek kişilik oyun bozulmaz (oda açılmaz)', async ({ page }) => {
    await ac(page);
    await page.addStyleTag({ url: '/css/kod-macerasi.css' });
    for (const f of ['shared', 'mp']) await page.addScriptTag({ url: `/js/games/kod-macerasi-${f}.js` });
    expect(await page.evaluate(() => typeof KodMacerasiMP + ' ' + typeof KodMacerasiCore + ' ' + typeof KodMacerasi.bak)).toBe('object object function');
    const once = await page.locator('.kms-palet .kms-R').boundingBox();
    expect(once.width).toBeGreaterThan(60);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await durum(page, 'kutla');
});

// ---------------------------------------------------------------- ekranlar
// son iki sayı: bir karenin en küçük eni (px), genelde / 7 sütunlu son dünyada
for (const [en, boy, kare, kare6] of [[1366, 768, 90, 90], [1280, 720, 90, 90], [390, 780, 56, 53], [360, 640, 50, 46], [320, 568, 46, 38], [844, 390, 44, 44]]) {
    test(`${en}x${boy}: pano ve sahne sığar, düğmeler büyük, çözüm kaydırmadan görünür`, async ({ page }) => {
        test.setTimeout(90000);
        await ac(page, { ekran: [en, boy], ad: '1-1' });
        for (const ad of ['1-1', '3-5', '5-3', '6-5']) {
            await git(page, ad);
            await yaz(page, bolumu(ad));
            await page.waitForTimeout(260);                              // blok konma hareketi bitsin
            const o = await page.evaluate(() => {
                const k = (e) => { const r = e.getBoundingClientRect(); return { ad: e.className + '|' + e.textContent.trim().slice(0, 14), sol: r.left, sag: r.right, ust: r.top, alt: r.bottom, en: r.width, boy: r.height }; };
                const gorunen = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null).map(k), serit = document.querySelector('.kms-program .kms-serit');
                return {
                    tasma: document.documentElement.scrollWidth - innerWidth, serit: serit.scrollHeight - serit.clientHeight,
                    sahne: k(document.querySelector('.kms-sahne')), hepsi: gorunen('.kms-wrap button, .kms-cip, .kms-konus'), dugme: gorunen('.kms-palet button, .kms-islem button, .kms-harita-dugme'), blok: gorunen('.kms-serit button'),
                    bas: document.querySelector('.game-area').getBoundingClientRect().top,
                };
            });
            const b = await bak(page);
            expect(o.tasma, 'yatay taşma yok').toBeLessThanOrEqual(0);
            expect(o.serit, `${ad}: program kaydırmadan görünür`).toBeLessThanOrEqual(1);
            for (const e of o.hepsi) {
                expect(e.sol, `${ad} ${e.ad}`).toBeGreaterThanOrEqual(-0.5); expect(e.sag, `${ad} ${e.ad}`).toBeLessThanOrEqual(en + 0.5);
                expect(e.ust, `${ad} ${e.ad}`).toBeGreaterThanOrEqual(o.bas - 0.5); expect(e.alt, `${ad} ${e.ad}`).toBeLessThanOrEqual(boy + 0.5);
            }
            for (const e of o.dugme) { expect(e.boy, `${ad} ${e.ad} boyu`).toBeGreaterThanOrEqual(e.ad.includes('harita') ? 38 : 44); expect(e.en, `${ad} ${e.ad} eni`).toBeGreaterThanOrEqual(43); }
            for (const e of o.blok) expect(Math.min(e.en, e.boy), `${ad} ${e.ad} blok`).toBeGreaterThanOrEqual(34);
            expect(b.kare, `${ad} kare boyu`).toBeGreaterThanOrEqual(ad === '6-5' ? kare6 : kare);
        }
    });
}

test.describe('dokunmatik', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
    test('parmakla: tek dokunuş tek blok, bloğa dokununca çıkar, basılı Sil hepsini siler, sandık açılır', async ({ page, browserName }) => {
        test.skip(browserName === 'firefox', 'isMobile yok');
        await ac(page, { ekran: [390, 780] });
        const R = page.locator('.kms-palet .kms-R');
        for (let i = 0; i < 3; i++) await R.tap();
        expect((await bak(page)).program, 'dokunuş başına bir blok').toBe('RRR');
        await page.locator('.kms-program .kms-blok').first().tap();
        expect((await bak(page)).program).toBe('RR');
        const s = await page.locator('.kms-sil').boundingBox();
        await page.mouse.move(s.x + 20, s.y + 20); await page.mouse.down();
        await expect.poll(async () => (await bak(page)).program).toBe('');
        await page.mouse.up();
        // taşan programda bloğa basıp kaydırmak silmez, dokunup bırakmak siler
        await git(page, '1-1');
        await page.evaluate(() => { document.querySelector('.kms-program .kms-serit').style.height = '40px'; });
        await R.tap(); await R.tap();
        const blok = page.locator('.kms-program .kms-blok').first();
        await blok.dispatchEvent('pointerdown', { button: 0 });
        await blok.dispatchEvent('pointercancel');
        expect((await bak(page)).program).toBe('RR');
        await blok.tap();
        expect((await bak(page)).program).toBe('R');
        await page.evaluate(() => { document.querySelector('.kms-program .kms-serit').style.height = ''; });
        await R.tap();
        await page.locator('.kms-basla').tap();
        await durum(page, 'kutla');
        await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-2', { timeout: 6000 });
        expect(await page.evaluate(() => scrollY)).toBe(0);
    });
});
