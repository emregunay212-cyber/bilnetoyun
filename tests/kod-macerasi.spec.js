/* ============================================
   Kod Macerası (tek kişilik): robot Köpük bloklarla yürütülür (js/games/kod-macerasi*.js)
   Klavyeyle ve dokunarak oynanır; çalışan blok robotla aynı karede parlar, robot kareden kareye atlamadan yürür; takılınca program
   silinmez, hatalı blok işaretlenir; bölüm ve dünya geçişi kendiliğinden; altı ekran boyunda her şey sığar.
   Kurallar ve bölümler: tests/kod-macerasi-motor.mjs. Online sürüm burada AÇILMAZ (canlı odaya yazar), yalnız dosyası yüklenir.
   ============================================ */
'use strict';

/* global KodMacerasi, GameEngine, Progress, AudioManager */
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
/** Haritada bir şey olan kareler, ekran pikseliyle (sahnenin ortasına dizilir; bir kare 72 x 54 çizim birimi). */
async function hedefler(page, B) {
    const o = await page.evaluate(() => { const t = document.querySelector('.kms-tuval').getBoundingClientRect(), b = KodMacerasi.bak(); return { orta: t.left + t.width / 2, ust: t.top, kare: b.kare, alt: b.tahtaAlt }; });
    const en = Math.max(...B.harita.map((s) => s.length)), k = o.kare / 72, L = [];
    const BOY = { S: [26, 58, -6], o: [24, 34, 8], B: [22, 66, 12], D: [28, 24, 10], d: [28, 24, 10], K: [28, 30, 10], k: [28, 30, 10] };       // yarım en, yukarı, aşağı
    B.harita.forEach((s, y) => [...s].forEach((c, x) => {
        if (!BOY[c]) return;
        const X = o.orta + (x - (en - 1) / 2) * o.kare, Y = o.ust + o.alt - o.kare * 0.6 - (B.harita.length - 1 - y) * 54 * k;
        L.push({ ad: `${c} (${x},${y})`, sol: X - BOY[c][0] * k, sag: X + BOY[c][0] * k, ust: Y - BOY[c][1] * k, alt: Y + BOY[c][2] * k });
    }));
    return L;
}
/** Verilen seçicilerden görünen ögelerin örttüğü hedefler (alanının %5'inden çoğu). */
async function ortulen(page, B, secici) {
    const U = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null && +getComputedStyle(e).opacity > 0.05).map((e) => { const r = e.getBoundingClientRect(); return { ad: e.className, sol: r.left, sag: r.right, ust: r.top, alt: r.bottom }; }), secici);
    return (await hedefler(page, B)).flatMap((h) => U.filter((u) => Math.max(0, Math.min(h.sag, u.sag) - Math.max(h.sol, u.sol)) * Math.max(0, Math.min(h.alt, u.alt) - Math.max(h.ust, u.ust)) > 0.05 * (h.sag - h.sol) * (h.alt - h.ust)).map((u) => `${h.ad} ← ${u.ad}`));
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

test('hedefe varmadan biten program: üç denemede ipucu, altı denemede atlama; yardım haritayı örtmez', async ({ page, browserName }) => {
    test.slow(browserName === 'webkit', 'ekran kartsız WebKit 15-33 saniyede bitiriyor');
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
        await expect.poll(() => page.evaluate(() => {
            const t = document.querySelector('.kms-tuval').getBoundingClientRect(), b = KodMacerasi.bak(), alt = t.top + b.tahtaAlt;
            return [...document.querySelectorAll('.kms-yardim')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < t.right && r.right > t.left && r.top < alt - 1 && r.bottom > t.top; }).length;
        }), { message: `${width}: yardım düğmeleri haritayı örtmez` }).toBe(0);
    }
    await page.getByRole('button', { name: 'İpucu' }).click();
    await expect(page.locator('.kms-soz')).toContainText('Parlayan');
    await page.getByRole('button', { name: 'Sonra yaparım' }).click();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
});

test('Tekrarla kutusu: sayı döner, tur sayacı işler; Adım ve Dur çalışır', async ({ page }) => {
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
    await expect(page.locator('.kms-program .kms-blok.yanan'), 'Adım beklerken son yürüyen blok yanık kalır').toHaveCount(1);
    await expect(sayi).toHaveText('1/4');
    await page.keyboard.press('s');
    await durum(page, 'calis'); await durum(page, 'adim');
    expect((await bak(page)).robot.x).toBeCloseTo(H.bas.x + 2, 5);
    // Başlat kaldığı yerden sürer; Dur başa alır ve programı korur
    await saatDur(page);                                             // sahte saat: yavaş makinede Dur'a basana kadar program bitmesin
    const basla = () => page.locator('.kms-basla').dispatchEvent('pointerdown', { button: 0 });
    await basla();
    await page.clock.runFor(96);
    await expect(sayi).toHaveText('3/4');
    await page.clock.runFor(512);                                    // hemen ardından gelen dokunuş çift dokunma sayılır
    expect((await bak(page)).durum).toBe('calis');
    await basla();
    await page.clock.runFor(96);
    expect((await bak(page)).durum).toBe('bekle');
    expect(await bak(page)).toMatchObject({ program: '4(R)', robot: { x: H.bas.x, y: H.bas.y } });
});

test('hız: aynı program ×2\'de belirgin kısa sürer', async ({ page }) => {
    await page.clock.install();
    await ac(page, { ad: '3-1' });
    await yaz(page, bolumu('3-1'), '4(R)');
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

test('Başlat ve Dur çift dokunmaya dayanır: ikinci dokunuş tersini yapmaz', async ({ page }) => {
    await page.clock.install();
    await ac(page, { ad: '3-1' });
    await yaz(page, bolumu('3-1'), '4(R)');
    await saatDur(page);
    const dokun = () => page.locator('.kms-basla').dispatchEvent('pointerdown', { button: 0 });
    for (const ara of [64, 304]) {
        await dokun(); await page.clock.runFor(ara); await dokun(); await page.clock.runFor(96);
        expect((await bak(page)).durum, `${ara} ms arayla iki dokunuş: robot yürür`).toBe('calis');
        await page.clock.runFor(512);
        await dokun(); await page.clock.runFor(ara); await dokun(); await page.clock.runFor(96);
        expect(await bak(page), `${ara} ms arayla iki kez Dur: durur, yeniden başlamaz`).toMatchObject({ durum: 'bekle', program: '4(R)' });
        await page.clock.runFor(512);
    }
});

test('yarım kalan program: ne yapılacağı söylenir, yapılamayacak öğüt verilmez; hata sesi bir kez çalar', async ({ page }) => {
    test.setTimeout(90000);
    await page.clock.install();
    await ac(page, { ad: '1-1' });
    await page.locator('.kms-hiz').click();
    await page.evaluate(() => { const c = AudioManager.play; window.__ses = []; AudioManager.play = (ad) => { window.__ses.push(ad); return c.call(AudioManager, ad); }; });
    for (const [ad, tuslar, var_, yok] of [
        ['1-1', 'R', /Blok ekle/, null],
        ['1-1', 'UDUD', /Daha kısa bir yol/, /Blok ekle/],                       // yuva dolu
        ['3-3', 'RURUR', /Tekrarla kutusuna/, /Blok ekle/],                      // dersin tam yeri
        ['6-1', 'RL', /pakete/, /Blok ekle/],
        ['2-1', 'DRRUU', /1 inci/, /Blok ekle/],                                 // sandığın üstünden incisiz geçti
        ['2-3', 'UD', /2 inci/, /Blok ekle/],
        ['3-3', 'Rt', /kutusu boş/, /Blok ekle/],
        ['3-5', 'Lt', /kutusu boş.*2 inci/, /Blok ekle/],
        ['5-4', 'RtU', /kutusunda uyuyan istiridyeye/, null],
        ['3-3', 'tR', /Kutunun 2\. turunda kumun kenarına/, null],
    ]) {
        await git(page, ad);
        for (const c of tuslar) await page.keyboard.press(TUS[c] || c);
        await page.evaluate(() => { window.__ses.length = 0; });
        await saatDur(page);
        await page.keyboard.press('Enter');
        await ilerlet(page, 'donus', 90);
        const soz = await page.locator('.kms-soz').textContent();
        expect(soz, `${ad} ${tuslar}`).toMatch(var_);
        if (yok) expect(soz, `${ad} ${tuslar}`).not.toMatch(yok);
        expect((await page.evaluate(() => window.__ses)).filter((s) => s === 'error').length, `${ad} ${tuslar}: hata sesi`).toBe(1);
        await page.clock.resume();
    }
});

test('yalnız klavyeyle Tekrarla kutusundan çıkılır: 5-5 üç yıldızla biter', async ({ page }) => {
    await page.clock.install();
    await ac(page, { ad: '5-5' });
    const k = page.keyboard, bas = async (L) => { for (const c of L) await k.press(TUS[c] || (c === '_' ? 'Space' : c)); };
    await bas('tRU3');
    await expect(page.locator('.kms-soz'), 'çıkış tuşu söylenir').toContainText('Boşluk');
    await bas('_');
    await expect(page.locator('.kms-soz'), 'çıkınca bu söz kalmaz').not.toContainText('Boşluk');
    await bas('tDL3'); await k.press('Escape'); await bas('LtU3');
    expect((await bak(page)).program).toBe(bolumu('5-5').cozum);
    await saatDur(page);
    await k.press('Enter');
    await ilerlet(page, 'kutla', 90);
    await expect(page.locator('.kms-kutlama img.dolu')).toHaveCount(3);
    await page.clock.resume();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '6-1', { timeout: 10000 });       // dünya bitti: sıradaki kendiliğinden gelir
});

test('kutudan nasıl çıkılırsa çıkılsın "Boşluk tuşuna bas" sözü kalmaz', async ({ page }) => {
    await ac(page, { ad: '5-5' });
    const bas = async (L) => { for (const c of L) await page.keyboard.press(TUS[c] || (c === '_' ? 'Space' : c)); };
    // kutu dolunca ya da dışarı dokununca
    for (const cik of [() => bas('RRRR'), () => page.locator('.kms-program .kms-serit > .kms-yuva').first().click()]) {
        await git(page, '5-5');
        await bas('t');
        await expect(page.locator('.kms-soz')).toContainText('Boşluk');
        await cik();
        await expect(page.locator('.kms-soz')).toHaveText(bolumu('5-5').ilk);
    }
    // kutu fareyle eklendiyse de Boşluk çıkarır, düğmeyi yeniden basmaz
    await git(page, '3-2');
    await page.locator('.kms-palet .kms-T').click();
    await bas('L_U');
    expect((await bak(page)).program).toBe('2(L)U');
});

test('dolmamış Tekrarla kutusundan şeridin boş yerine dokununca çıkılır', async ({ page }) => {
    await ac(page, { ekran: [568, 320], ad: '6-4' });
    for (const ic of ['R', 'RU', 'RUR']) {                                          // üç blokta dıştaki boş yuva alt satıra iner, orada zor görünür
        await git(page, '6-4');
        await page.locator('.kms-program .kms-yuva').first().click();
        await page.locator('.kms-palet .kms-T').click();
        for (const c of ic) await page.locator('.kms-palet .kms-' + c).click();
        await page.waitForTimeout(250);
        const y = await page.evaluate(() => { const k = document.querySelector('.kms-tekrar').getBoundingClientRect(), s = document.querySelector('.kms-program').getBoundingClientRect(); return { x: (k.right + s.right) / 2, y: k.top + k.height / 2, en: s.right - k.right }; });
        expect(y.en, `${ic}: kutunun yanında dokunacak yer`).toBeGreaterThan(24);
        await page.mouse.click(y.x, y.y);
        await page.locator('.kms-palet .kms-U').click();
        expect((await bak(page)).program).toBe(`2(${ic})U`);
    }
});

test('programdaki bloğu sürüklemek onu silmez, dokunmak siler', async ({ page }) => {
    await ac(page, { ad: '6-1' });
    for (const c of 'RL') await page.keyboard.press(TUS[c]);
    for (const s of ['.kms-program .kms-blok', '.kms-paket .kms-blok']) {
        const r = await page.locator(s).first().boundingBox(), once = await bak(page);
        await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
        await page.mouse.move(r.x + r.width / 2 + 40, r.y - 60, { steps: 4 }); await page.mouse.up();
        expect(await bak(page), s).toMatchObject({ program: once.program, paket: once.paket });
    }
    await page.locator('.kms-program .kms-blok').first().click();
    expect((await bak(page)).program).toBe('L');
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
    expect((await bak(page)).hiz, 'seçilen hız yeni dünyada sürer').toBe(2);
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
        for (const ad of ['1-1', '3-5', '5-3', '6-5'].concat(boy >= 720 ? ['5-5'] : [])) {        // 5-5 üç satır: kısa telefonda kayar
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

// adres çubuğu açık sıradan telefonlar: konuşma balonu haritadaki hiçbir şeyi örtmez
for (const [en, boy] of [[390, 664], [375, 667], [360, 640], [320, 568]]) {
    test(`${en}x${boy}: Köpük'ün balonu sandığı, inciyi, düğmeyi ve robotu örtmez`, async ({ page }) => {
        test.setTimeout(90000);
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '1-1' });
        const UST = '.kms-ust > *, .kms-ust-sag > *';
        const okunur = () => page.evaluate(() => { const s = document.querySelector('.kms-soz'), r = s.getBoundingClientRect(), h = document.querySelector('.kms-harita-dugme').getBoundingClientRect(); return { opak: +getComputedStyle(s.parentNode).opacity, sol: r.left, binme: r.right > h.left && r.bottom > h.top && r.top < h.bottom, tasma: s.scrollWidth - s.clientWidth + s.scrollHeight - s.clientHeight }; });
        for (const ad of ['1-1', '2-5', '3-3', '5-3', '6-4', '6-5']) {
            await git(page, ad);
            await page.waitForTimeout(220);
            expect(await ortulen(page, bolumu(ad), UST), `${ad} açılınca`).toEqual([]);
            const o = await okunur();
            expect(o.opak, 'söz görünür').toBe(1); expect(o.sol).toBeGreaterThanOrEqual(0); expect(o.binme, 'harita düğmesine binmez').toBe(false); expect(o.tasma, 'yazı balona sığar').toBeLessThanOrEqual(1);
        }
        // pakete ilk blok konunca söz çekilir, dünya adı geri gelir
        await page.keyboard.press('ArrowUp');
        await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '0');
        await expect(page.locator('.kms-dunya')).toHaveCSS('opacity', '1');
        // en uzun hata sözü de örtmez; düzeltmeye başlayınca çekilir
        await git(page, '5-4');
        for (const c of 'LLDtURRR') await page.keyboard.press(TUS[c] || c);           // 2. turda kapıya çarpar: en uzun söz
        await saatDur(page);
        await page.keyboard.press('Enter');
        await ilerlet(page, 'donus', 90); await ilerlet(page, 'bekle', 90);
        await page.clock.resume();
        await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '1');
        await expect(page.locator('.kms-soz')).toContainText('Önce düğmesine bas');
        expect(await ortulen(page, bolumu('5-4'), UST), 'hatadan sonra').toEqual([]);
        const o = await okunur();
        expect(o.binme).toBe(false); expect(o.tasma).toBeLessThanOrEqual(1);
        await page.keyboard.press('Backspace');
        await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '0');
    });
}

// aynı kural yan tutulan küçük telefonda: 30 bölümün hepsi, açılış sözü ve oyunun söyleyebildiği en uzun sözler. Son dizi: 30 bölümde karenin en küçük eni (px)
const SOZLER = [
    'Bip! Kutunun 5. turunda uyuyan istiridyeye çarptım. Önce düğmesine bas.', 'Bip! Tekrarla kutusunda uyuyan istiridyeye çarptım. Önce düğmesine bas.', 'Bip! Paketin içinde uyuyan istiridyeye çarptım. Önce düğmesine bas.',
    'Bip! 12. blokta uyuyan istiridyeye çarptım. Önce düğmesine bas.', 'Bip! Kutunun 5. turunda kumun kenarına geldim.', 'Bip! Kutunun 5. turunda kristale çarptım.',
    'Bloklar bitti, sandığa varamadım. Aynı adımları kutuya ya da pakete koy!', 'Bloklar bitti, sandığa varamadım. Aynı adımları Tekrarla kutusuna koy!', 'Bloklar bitti, sandığa varamadım. Aynı adımları pakete koy!', 'Bloklar bitti, sandığa varamadım. Daha kısa bir yol bul!',
    'Program bitti ama sandığa varamadım. Blok ekle!', 'Sandık 3 inci daha istiyor. Önce incileri al!', 'Tekrarla kutusu boş. Sandık da 3 inci istiyor!', 'Sandık açılmadı: 3 inci daha lazım!', 'Yer kalmadı. En çok 12 blok koyabilirsin.', 'Tekrarla kutusu için iki boş yer gerekir.',
];
for (const [en, boy, kareler] of [
    [568, 320, [61.7, 61.7, 54.7, 44.3, 44.3, 48.8, 48.8, 48.8, 44.3, 48.8, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 43.3, 40.3, 40.3, 43.3, 40.3, 37.1, 37.1, 37.1, 37.1, 37.1]],
    [640, 360, [75.8, 75.8, 67.3, 54.5, 54.5, 60.0, 60.0, 60.0, 54.5, 60.0, 55.3, 55.3, 55.3, 55.3, 55.3, 55.3, 54.5, 55.3, 54.5, 55.3, 55.3, 49.6, 49.6, 55.3, 49.6, 47.4, 45.8, 45.8, 47.4, 47.4]],
    [667, 331, [65.6, 65.6, 58.2, 47.1, 47.1, 51.9, 51.9, 51.9, 47.1, 51.9, 59.8, 51.9, 51.9, 58.2, 51.9, 59.8, 47.1, 51.9, 47.1, 51.9, 51.9, 42.9, 42.9, 51.9, 42.9, 51.2, 39.6, 39.6, 42.9, 42.9]],
]) {
    test(`${en}x${boy}: balon 30 bölümün hiçbirinde sandığı, inciyi, düğmeyi ve robotu örtmez`, async ({ page }) => {
        test.setTimeout(120000);
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '1-1' });
        const UST = '.kms-ust > *, .kms-ust-sag > *, .kms-soz', kusur = [];
        for (let i = 0; i < 30; i++) {
            const ad = `${Math.floor(i / 5) + 1}-${i % 5 + 1}`, B = bolumu(ad);
            await git(page, ad);
            await page.waitForTimeout(200);
            const H = await hedefler(page, B);
            const kare = (await bak(page)).kare;
            if (kare < kareler[i] - 0.05) kusur.push(`${ad} kare küçüldü: ${kare.toFixed(1)} < ${kareler[i]}`);
            for (const o of await ortulen(page, B, UST)) kusur.push(`${ad} açılınca: ${o}`);
            // sözleri oyunun koyduğu gibi koyup yalnız yerleşime bakar
            const R = await page.evaluate((L) => {
                const kok = document.querySelector('.kms-wrap'), konus = document.querySelector('.kms-konus'), soz = document.querySelector('.kms-soz'), once = [kok.className, konus.className, soz.textContent], k = (e) => { const r = e.getBoundingClientRect(); return { sol: r.left, sag: r.right, ust: r.top, alt: r.bottom }; };
                kok.classList.add('sozlu'); kok.classList.remove('ilk-soz'); konus.className = 'kms-konus uyari';
                const R = [once[2], ...L].map((t) => { soz.textContent = t; return { t, soz: k(soz), yuz: k(document.querySelector('.kms-yuz')), harita: k(document.querySelector('.kms-harita-dugme')), sahne: k(document.querySelector('.kms-sahne')) }; });
                [kok.className, konus.className, soz.textContent] = once;
                return R;
            }, SOZLER);
            const kesis = (a, b) => Math.max(0, Math.min(a.sag, b.sag) - Math.max(a.sol, b.sol)) * Math.max(0, Math.min(a.alt, b.alt) - Math.max(a.ust, b.ust));
            for (const r of R) {
                for (const h of H) { const y = (kesis(h, r.soz) + kesis(h, r.yuz)) / ((h.sag - h.sol) * (h.alt - h.ust)); if (y > 0.05) kusur.push(`${ad} ${h.ad} %${Math.round(y * 100)} ← ${r.t}`); }
                if (kesis(r.harita, r.soz)) kusur.push(`${ad} harita düğmesi ← ${r.t}`);
                if (r.soz.ust < r.sahne.ust || r.yuz.sol < 0) kusur.push(`${ad} sahneden taşar: ${r.t}`);
            }
        }
        expect([...new Set(kusur)]).toEqual([]);
    });

    test(`${en}x${boy}: gerçek hatalardan sonra da örtülen yok; ilk blokla söz çekilir, ad geri gelir`, async ({ page }) => {
        test.setTimeout(120000);
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '5-3' });
        const UST = '.kms-ust > *, .kms-ust-sag > *, .kms-soz';
        await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '1');
        await page.keyboard.press('ArrowUp');
        await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '0');
        await expect(page.locator('.kms-dunya')).toHaveCSS('opacity', '1');
        for (const [ad, tuslar] of [['5-4', 'LLDtURRR'], ['5-3', 'D'], ['5-1', 'R'], ['5-2', 'RR'], ['4-5', 'D'], ['1-2', 'UU'], ['2-3', 'U'], ['6-5', 'UkL']]) {
            await git(page, ad);
            for (const c of tuslar) await page.keyboard.press(TUS[c] || c);
            await saatDur(page);
            await page.keyboard.press('Enter');
            await ilerlet(page, 'donus', 90); await ilerlet(page, 'bekle', 90);
            await page.clock.resume();
            await expect(page.locator('.kms-konus')).toHaveCSS('opacity', '1');
            await expect(page.locator('.kms-konus')).toHaveClass(/uyari/);
            expect(await ortulen(page, bolumu(ad), UST), `${ad} ${tuslar}: ${await page.locator('.kms-soz').textContent()}`).toEqual([]);
            await page.keyboard.press('Backspace');
            await expect(page.locator('.kms-konus'), 'düzeltmeye başlayınca söz uyarı olmaktan çıkar').not.toHaveClass(/uyari/);
        }
    });
}

// uzun dik telefon: balon kendi satırındadır, en uzun söz bile üstteki ada ve alttaki haritaya taşmaz
for (const [en, boy] of [[390, 780], [360, 740], [412, 915]]) {
    test(`${en}x${boy}: en uzun hata sözü ne üst satıra ne haritaya biner`, async ({ page }) => {
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '5-4' });
        for (const c of 'LLDtURRR') await page.keyboard.press(TUS[c] || c);
        await saatDur(page);
        await page.keyboard.press('Enter');
        await ilerlet(page, 'donus', 90); await ilerlet(page, 'bekle', 90);
        await page.clock.resume();
        await expect(page.locator('.kms-soz')).toContainText('2. turunda uyuyan istiridyeye');
        expect(await ortulen(page, bolumu('5-4'), '.kms-soz, .kms-yuz')).toEqual([]);
        expect(await page.evaluate(() => {
            const s = document.querySelector('.kms-soz').getBoundingClientRect();
            return Math.max(...[...document.querySelectorAll('.kms-cip, .kms-harita-dugme')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().bottom)) - s.top;
        }), 'üst satıra binme (px)').toBeLessThanOrEqual(0);
    });
}

// yan tutulan küçük telefonlar: pano taşmaz, dolan kutunun sayısı elin altında kalır
for (const [en, boy] of [[568, 320], [640, 360], [667, 331]]) {
    test(`${en}x${boy}: yazılar ve yuvalar taşmaz, dolan Tekrarla kutusunun sayısı görünür kalır`, async ({ page }) => {
        test.setTimeout(90000);
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '5-3' });
        const tasan = () => page.evaluate(() => {
            const gor = (s, k = document) => [...k.querySelectorAll(s)].filter((e) => e.offsetParent !== null), L = [], ic = (a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return p.left >= q.left - 0.6 && p.right <= q.right + 0.6 && p.top >= q.top - 0.6 && p.bottom <= q.bottom + 0.6; };
            for (const d of gor('.kms-palet button, .kms-islem button')) for (const s of gor('span', d)) if (!ic(s, d)) L.push('düğme yazısı: ' + s.textContent);
            for (const y of gor('.kms-paket button, .kms-paket .kms-baslik > *')) if (!ic(y, document.querySelector('.kms-paket'))) L.push('paket: ' + y.className);
            for (const s of gor('.kms-sayac > span, .kms-baslik > span, .kms-dugme')) if (s.getClientRects().length && s.scrollHeight > parseFloat(getComputedStyle(s).fontSize) * 2.4 && !s.querySelector('img') && !s.matches('.kms-dugme')) L.push('iki satır: ' + s.textContent);
            const C = gor('.kms-ust .kms-cip, .kms-harita-dugme').map((e) => e.getBoundingClientRect());
            C.forEach((a, i) => C.slice(i + 1).forEach((b) => { if (a.right > b.left + 0.5 && b.right > a.left + 0.5 && a.bottom > b.top + 0.5 && b.bottom > a.top + 0.5) L.push('üst satırda binme'); }));
            for (const g of gor('.kms-goz')) for (const y of gor('.kms-goz-yildiz img', g)) if (!ic(y, g)) L.push('harita yıldızı');
            return [...new Set(L)];
        });
        for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
        expect(await tasan(), '5-3, 10 blok').toEqual([]);
        await page.locator('.kms-harita-dugme').click();
        expect(await tasan(), 'harita').toEqual([]);
        await page.keyboard.press('Escape');
        await git(page, '5-5');
        await yaz(page, bolumu('5-5'));
        await page.waitForTimeout(260);
        expect(await tasan(), '5-5').toEqual([]);
        const altta = await page.evaluate(() => {
            const b = document.querySelector('.kms-program .kms-baslik').getBoundingClientRect(), L = [], serit = document.querySelector('.kms-program .kms-serit');
            serit.scrollTop = 999; serit.dispatchEvent(new Event('scroll'));
            for (let x = b.left + 4; x < b.right; x += 12) for (const e of document.elementsFromPoint(x, b.bottom - 5)) if (e.closest('.kms-serit') && !e.matches('.kms-serit')) L.push(e.className);
            return { L: [...new Set(L)], kaydi: serit.scrollTop };
        });
        if (en === 640) expect(altta.kaydi, '5-5 burada kaymadan sığar').toBe(0); else expect(altta.kaydi, '5-5 burada kayar').toBeGreaterThan(10);
        expect(altta.L, 'kayan bloklar başlığın altına girmez').toEqual([]);
        for (const ad of ['6-4', '6-5']) {
            const B = bolumu(ad), T = KmMotor.oku(B.cozum)[0];
            await git(page, ad);
            await page.waitForTimeout(200);
            expect(await tasan(), ad).toEqual([]);
            expect(await page.evaluate(() => document.querySelector('.kms-program .kms-serit').scrollTop), `${ad}: önceki bölümün kaydırması kalmaz`).toBe(0);
            for (const c of B.paket) await page.keyboard.press(TUS[c]);
            await page.locator('.kms-program .kms-yuva').first().click();
            await page.locator('.kms-palet .kms-T').click();
            for (const c of T.ic) await page.locator('.kms-palet .kms-' + c).click();
            const gorunen = () => page.evaluate(() => { const a = document.querySelector('.kms-sayi').getBoundingClientRect(), s = document.querySelector('.kms-program .kms-serit').getBoundingClientRect(); return (Math.min(a.bottom, s.bottom) - Math.max(a.top, s.top)) / a.height; });
            expect(await gorunen(), `${ad}: sayı düğmesi görünür`).toBeGreaterThan(0.97);
            const r = await page.locator('.kms-sayi').boundingBox();
            for (const n of [3, 4, 5, 2, 3]) { await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await expect(page.locator('.kms-sayi'), 'aynı yere basınca sayı döner').toHaveText(n + '×'); }
            for (const c of KmMotor.oku(B.cozum).slice(1)) await page.locator('.kms-palet .kms-' + c).click();
            await saatDur(page);
            await page.locator('.kms-basla').dispatchEvent('pointerdown', { button: 0 });
            await ilerlet(page, 'kutla', 90, 30000);
            await expect(page.locator('.kms-kutlama img.dolu'), `${ad}: 3 yıldız`).toHaveCount(3);
            await page.clock.resume();
            if (ad === '6-4') await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '6-5', { timeout: 10000 });
        }
    });
}

// zorlanan çocukta her şey ufalmasın: yardım düğmeleri çıkınca kareler küçülmez
for (const [en, boy] of [[390, 780], [320, 568], [844, 390], [568, 320], [640, 360], [667, 331]]) {
    test(`${en}x${boy}: yardım düğmeleri çıkınca harita küçülmez, düğmeler parmağa yeter`, async ({ page }) => {
        test.setTimeout(90000);
        await page.clock.install();
        await ac(page, { ekran: [en, boy], ad: '6-5' });
        await page.waitForTimeout(250);                                           // 6-5'in paket panosu yerleşsin: erken okununca önceki bölümün boyu geliyor
        const once = (await bak(page)).kare;
        for (const c of 'UkD') await page.keyboard.press(TUS[c] || c);
        await page.locator('.kms-program .kms-yuva').first().click();
        await page.locator('.kms-hiz').click();
        await saatDur(page);
        await page.keyboard.press('ArrowLeft');                                    // sola ilk adım: kumun kenarı
        for (let i = 0; i < 6; i++) { await page.keyboard.press('Enter'); await ilerlet(page, 'bekle', 90); }
        await page.clock.resume();
        await expect(page.locator('.kms-yardim:visible')).toHaveCount(2);
        await page.waitForTimeout(250);
        expect((await bak(page)).kare, `kare ${once.toFixed(1)} px idi`).toBeGreaterThan(once * 0.96);
        const D = await page.evaluate(() => [...document.querySelectorAll('.kms-yardim')].map((e) => {
            const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, bu = (a, b) => e.contains(document.elementFromPoint(a, b));
            return { sol: r.left, sag: r.right, en: r.width, boy: Array.from({ length: 81 }, (_, i) => i - 40).filter((d) => bu(x, y + d)).length, tasma: Math.max(...[...e.children].filter((c) => c.offsetParent !== null).map((c) => { const q = c.getBoundingClientRect(); return Math.max(r.left - q.left, q.right - r.right); })) };
        }));
        for (const d of D) { expect(d.sol).toBeGreaterThanOrEqual(0); expect(d.sag).toBeLessThanOrEqual(en); expect(d.en).toBeGreaterThanOrEqual(36); expect(d.boy, 'dokunma alanının boyu').toBeGreaterThanOrEqual(36); expect(d.tasma).toBeLessThanOrEqual(0); }
        const sayac = await page.evaluate(() => { const s = document.querySelector('.kms-program .kms-sayac').getBoundingClientRect(), y = document.querySelector('.kms-yardimlar').getBoundingClientRect(); return y.right <= s.left + 0.5 || y.bottom <= s.top || y.top >= s.bottom || y.left >= s.right; });
        expect(sayac, 'sayaca binmez').toBe(true);
        expect(await page.evaluate(() => document.querySelector('.kms-program').getBoundingClientRect().right - document.querySelector('.kms-program .kms-sayac').getBoundingClientRect().right), 'sayaç pano kenarına dayanmaz').toBeGreaterThanOrEqual(5);
        await page.getByRole('button', { name: 'Sonra yaparım' }).click();
        await expect(page.locator('dialog[open]')).toBeVisible({ timeout: 8000 });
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

    test('haritada kilitli bölüme dokununca hiçbir şey olmaz, açık bölüm açılır', async ({ page }) => {
        await ac(page, { ekran: [390, 664], kayit: { '1-1': 3, '1-2': 3 } });
        await page.getByRole('button', { name: 'Harita', exact: true }).tap();
        for (const n of [3, 7, 25]) await kilideBas(page, n, (x, y) => page.touchscreen.tap(x, y));
        await page.locator('.kms-goz').nth(2).tap();
        await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
    });
});

// ---------------------------------------------------------------- ortak kusur sınıfları (çıkış, iki parmak, menü, ağ, geniş-basık ekran)
const hubYildiz = (page, d) => page.evaluate((n) => Progress.getLevelStars('kod-macerasi', n), d);

test('dünyanın son bölümü biter bitmez hub yıldızı kaydolur: kutlama sürerken çıkan çocuk onu kaybetmez', async ({ page }) => {
    await ac(page, { kayit: { '1-1': 3, '1-2': 3, '1-3': 3, '1-4': 3 } });
    await page.locator('.kms-devam').click();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-5');
    await yaz(page, bolumu('1-5'));
    await page.locator('.kms-hiz').click();
    await page.keyboard.press('Enter');
    await durum(page, 'kutla', 20000);
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    expect(await hubYildiz(page, 1)).toBe(3);
    await expect(page.locator('#total-stars')).toHaveText('3');
});

test('eski kayıt: bitmiş ama yıldızı yazılmamış dünya açılışta bir kez tamamlanır; sonradan sıfırlanan yıldız geri gelmez', async ({ page }) => {
    await ac(page, { kayit: { '1-1': 3, '1-2': 1, '1-3': 2, '1-4': 0, '1-5': 1, '2-1': 3 } });
    expect([await hubYildiz(page, 1), await hubYildiz(page, 2)], 'ortalama 1,4 → 1; yarım dünya yazılmaz').toEqual([1, 0]);
    await expect(page.locator('.kms-devam')).toContainText('2. dünya, 2. bölüm');
    await page.reload();                                         // sayfa her açılışta hub'ın ilerlemesini boş başlatır: yönetici sıfırlamış gibi
    await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
    expect(await hubYildiz(page, 1)).toBe(0);
});

/** Ekranda başka bir parmak dururken gelen dokunuş: tarayıcı bu dokunuş için tıklama üretmez, yalnız işaretçi olayları gelir. */
async function ikinciParmak(page, yer) {
    const r = await yer.boundingBox(), o = { button: 0, buttons: 1, pointerId: 7, pointerType: 'touch', isPrimary: false, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
    await yer.dispatchEvent('pointerdown', o);
    await page.evaluate((e) => document.elementFromPoint(e.clientX, e.clientY).dispatchEvent(new PointerEvent('pointerup', { ...e, buttons: 0, bubbles: true, cancelable: true })), o);
}
test('ekranda duran parmak varken öteki parmak her düğmeyi kullanır: blok ekler, çıkarır, kutunun sayısını çevirir, haritada gezer', async ({ page }) => {
    await ac(page, { ekran: [390, 780], ad: '3-2' });
    await page.keyboard.press('ArrowRight');
    await ikinciParmak(page, page.locator('.kms-palet .kms-U'));
    expect((await bak(page)).program).toBe('RU');
    await ikinciParmak(page, page.locator('.kms-program .kms-blok').first());
    expect((await bak(page)).program, 'dokunulan blok çıkar, yerine kayan blok kalır').toBe('U');
    await ikinciParmak(page, page.locator('.kms-palet .kms-T'));
    await ikinciParmak(page, page.locator('.kms-sayi'));
    expect((await bak(page)).program).toContain('3(');
    await ikinciParmak(page, page.locator('.kms-harita-dugme'));
    await expect(page.locator('.kms-harita')).toHaveCount(1);
    await ikinciParmak(page, page.getByRole('button', { name: 'Haritayı kapat' }));
    await expect(page.locator('.kms-harita')).toHaveCount(0);
    await ikinciParmak(page, page.locator('.kms-harita-dugme'));
    await ikinciParmak(page, page.locator('.kms-goz').first());
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-1');
});

test('iki parmak aynı anda: her basış bir kez sayılır, basılı Sil başka parmak kalkınca durmaz', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'çok parmak yalnız CDP ile gönderilir');
    await ac(page, { ekran: [390, 780], ad: '1-5' });
    const cdp = await page.context().newCDPSession(page), T = (type, ...n) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: n });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const yer = async (s, id) => { const r = await page.locator(s).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }; };
    const R = await yer('.kms-palet .kms-R', 1), L = await yer('.kms-palet .kms-L', 2), S = await yer('.kms-tuval', 3);
    await T('touchStart', R); await T('touchStart', R, L); await T('touchEnd', L); await T('touchStart', R, S); await T('touchEnd', S); await T('touchEnd');
    await page.waitForTimeout(350);
    expect((await bak(page)).program).toBe('RL');
    // sahnede duran parmakla: şeritteki blok bir dokunuşta bir blok çıkar
    await T('touchStart', S); const B = await yer('.kms-program .kms-blok', 4); await T('touchStart', S, B); await T('touchEnd', B);
    await page.waitForTimeout(350);
    expect((await bak(page)).program).toBe('L');
    await T('touchEnd');
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    const X = await yer('.kms-sil', 5);
    await T('touchStart', X); await T('touchStart', X, S); await T('touchEnd', S);
    await expect.poll(async () => (await bak(page)).program, { message: 'Sil hâlâ basılı' }).toBe('');
    await T('touchEnd');
});

test('uzun basınca ya da sağ tıklayınca tarayıcı menüsü açılmaz', async ({ page }) => {
    await ac(page);
    await page.keyboard.press('ArrowRight');
    const A = await page.evaluate(() => ['.kms-tuval', '.kms-soz', '.kms-program', '.kms-program .kms-blok', '.kms-palet .kms-R', '.kms-basla'].filter((s) => document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))));
    expect(A, 'menüsü engellenmeyen yerler').toEqual([]);
});

test('açılış kartında ve haritada odak kaçsa da Enter çalışır', async ({ page }) => {
    await ac(page, { kayit: { '1-1': 3, '1-2': 3 } });
    await page.mouse.click(30, 700);                             // kartın dışı: odak düğmeden kalkar
    expect(await page.evaluate(() => !document.activeElement.closest('.kms-kart'))).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-kart')).toHaveCount(0);
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
    await page.locator('.kms-harita-dugme').click();
    await page.locator('.kms-harita h2').click();
    await page.keyboard.press('Enter');
    await expect(page.locator('.kms-harita'), 'haritada durduğu bölüme döner').toHaveCount(0);
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
});

/** Kilitli gözün ortasına gerçek basış (Playwright'ın click'i kapalı düğmeyi beklediği için koordinatla). */
async function kilideBas(page, n, bas) {
    const g = page.locator('.kms-goz').nth(n);
    await expect(g).toBeDisabled();
    await g.scrollIntoViewIfNeeded();
    const r = await g.boundingBox();
    await bas(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForTimeout(120);
    await expect(page.locator('.kms-harita'), `${n}. göz kilitli: harita açık kalır`).toHaveCount(1);
    expect(await page.locator('.kms-wrap').getAttribute('data-bolum'), `${n}. göz kilitli: bölüm değişmez`).toBe('1-1');
}
test('haritada kilitli bölüme fareyle basınca hiçbir şey olmaz, açık bölüm açılır', async ({ page }) => {
    await ac(page, { kayit: { '1-1': 3, '1-2': 3 } });
    await page.getByRole('button', { name: 'Harita', exact: true }).click();
    for (const n of [3, 7, 25]) await kilideBas(page, n, (x, y) => page.mouse.click(x, y));
    await ikinciParmak(page, page.locator('.kms-goz').nth(25));
    await expect(page.locator('.kms-harita')).toHaveCount(1);
    await page.locator('.kms-goz').nth(2).click();
    await expect(page.locator('.kms-wrap')).toHaveAttribute('data-bolum', '1-3');
    expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('kodmacerasi_ilerleme')).bolum)), 'kayıtta yeni bölüm yok').toEqual(['1-1', '1-2']);
});

test('klavyeyle seçilen Ana sayfa ve Tam ekran düğmesinde Enter o düğmeyi çalıştırır: kart, harita ve oyun açıkken', async ({ page }) => {
    const buyuk = page.locator('#game-container.is-fullscreen'), kart = page.locator('.kms-kart'), harita = page.locator('.kms-harita');
    const tus = async (sec, t) => { await page.locator(sec).focus(); await page.keyboard.press(t); };
    // ölçülen, tuşun hangi düğmeye gittiği: tarayıcının gerçek tam ekranı geç haber verip hızlı açıp kapamada büyütmeyi siliyor, yalnız CSS büyütmesi kalır
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); Element.prototype.webkitRequestFullscreen = () => {}; });
    await ac(page, { kayit: { '1-1': 3, '1-2': 3 } });
    for (const [ad, yer] of [['kart', kart], ['harita', harita], ['oyun', null]]) {
        if (ad === 'harita') await page.getByRole('button', { name: 'Harita', exact: true }).click();
        if (ad === 'oyun') { await page.keyboard.press('Escape'); await page.keyboard.press('ArrowRight'); }
        await tus('#game-fullscreen', 'Enter');
        await expect(buyuk, `${ad}: büyür`).toHaveCount(1);
        await tus('#game-fullscreen', 'Space');
        await expect(buyuk, `${ad}: küçülür`).toHaveCount(0);
        if (yer) await expect(yer, `${ad} açık kalır`).toHaveCount(1);
    }
    expect(await bak(page), 'oyun yerinde durur').toMatchObject({ durum: 'bekle', program: 'R' });
    await tus('#game-fullscreen', 'Enter');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await durum(page, 'calis');
    await expect(buyuk, 'klavyeyle büyütüp blok dizen çocuğun Enter tuşu programı başlatır, büyütmeyi geri almaz').toHaveCount(1);
    await page.keyboard.press('p');
    await tus('#game-fullscreen', 'Enter');
    await expect(buyuk).toHaveCount(0);
    // fareyle basılan düğme Enter'ı almaz: çocuk büyütüp oyuna devam eder
    await page.locator('#game-fullscreen').click();
    await expect(buyuk).toHaveCount(1);
    await page.keyboard.press('Enter');
    await durum(page, 'calis');
    await expect(buyuk).toHaveCount(1);
    await page.reload();
    await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
    await page.locator('#game-fullscreen').click();
    await page.keyboard.press('Enter');
    await expect(kart, 'kart: fareyle büyütüp Enter oyunu başlatır').toHaveCount(0);
    await expect(buyuk).toHaveCount(1);
    for (const ad of ['kart', 'harita', 'oyun']) {
        await page.goto('/?oyun=kod-macerasi');                      // hub'a dönünce adres oyunu göstermez: yenilemek hub'ı açar
        await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
        if (ad === 'harita') await page.getByRole('button', { name: 'Harita', exact: true }).click();
        if (ad === 'oyun') await page.locator('.kms-devam').click();
        await tus('#game-home', 'Enter');
        await expect(page.locator('#hub'), `${ad}: hub'a döner`).toBeVisible();
    }
});

test('klavyeyle Sil düğmesine bir kez basmak bir blok siler', async ({ page }) => {
    await ac(page, { ad: '1-4' });
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await page.locator('.kms-sil').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1200);
    expect((await bak(page)).program).toBe('RRR');
});

test('yavaş ağda resimler asılı kalırsa oyun düz şekillerle başlar; resimler inince yerine gelir', async ({ page }) => {
    let birak;
    const gelsin = new Promise((r) => { birak = r; });
    await page.route(/assets\/images\/oyun\/kod-macerasi\//, async (r) => { await gelsin; await r.continue().catch(() => {}); });
    await page.setViewportSize({ width: 390, height: 780 });
    await page.goto('/?oyun=kod-macerasi', { waitUntil: 'commit' });
    await expect(page.locator('.kms-wrap')).toHaveCount(1, { timeout: 20000 });
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await durum(page, 'kutla', 12000);
    await expect(page.locator('.kms-tuval').last()).toHaveCSS('opacity', '1');
    const renk = () => page.evaluate(() => { const S = new Set(); for (const t of document.querySelectorAll('canvas.kms-tuval')) { if (!t.width) continue; const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'); x.drawImage(t, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; for (let i = 0; i < d.length; i += 4) S.add([d[i] >> 4, d[i + 1] >> 4, d[i + 2] >> 4].join()); } return S.size; });
    const once = await renk();
    birak();
    await expect.poll(renk, { message: 'resimler inince sahne zenginleşir', timeout: 8000 }).toBeGreaterThan(once + 30);
});

test('resimler inmezken istek yağmaz; ağ düzelince sahne kendiliğinden resme döner', async ({ page, hatalar }) => {
    const istek = {};
    let ag = false;
    await page.route(/assets\/images\/oyun\/kod-macerasi\/(kopuk|kum|deniz|arka|hazine)\.webp/, (r) => {
        const ad = r.request().url().match(/(\w+)\.webp/)[1];
        istek[ad] = (istek[ad] || 0) + 1;
        return ag ? r.continue() : r.abort();
    });
    await ac(page, { ekran: [390, 780] });
    await page.waitForTimeout(3000);
    for (const ad of ['kopuk', 'kum', 'deniz', 'arka']) expect(istek[ad], `${ad} birkaç saniyede bir istenir, her karede değil`).toBeLessThanOrEqual(3);
    // deniz dibi ve kareler (alttaki sabit katman) da yenilenir: bölüm değişmesi beklenmez
    const renk = () => page.evaluate(() => { const k = document.createElement('canvas'), S = new Set(); k.width = k.height = 32; const x = k.getContext('2d'); x.drawImage(document.querySelector('canvas.kms-tuval'), 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; for (let i = 0; i < d.length; i += 4) S.add([d[i] >> 4, d[i + 1] >> 4, d[i + 2] >> 4].join()); return S.size; });
    const once = await renk();
    ag = true;
    await expect.poll(renk, { message: 'sabit katman resme döner', timeout: 10000 }).toBeGreaterThan(once + 30);
    hatalar.length = 0;
});

test('resimler inmeyince kırık resim simgesi görünmez; yalnız resimli düğmeler yazıyla anlaşılır', async ({ page, hatalar }) => {
    await page.route(/assets\/images\/oyun\//, (r) => r.abort());
    await ac(page, { ekran: [390, 780], ad: '6-3' });
    await page.keyboard.press('Escape');
    await page.keyboard.press('k');
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.kms-wrap img')].filter((e) => e.checkVisibility({ visibilityProperty: true })).length)).toBe(0);
    const yazi = (s) => page.locator(s).evaluate((e) => getComputedStyle(e, '::after').content);
    expect([await yazi('.kms-harita-dugme'), await yazi('.kms-program .kms-P')]).toEqual(['"Harita"', '"P"']);
    hatalar.length = 0;
});

/** Görünen düz zeminli yazıların karşıtlığı ve boyu (kapalı düğmeler sayılmaz). */
const okunmayan = (page) => page.evaluate(() => {
    const isik = (r) => { const [a, b, c] = r.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * a + 0.7152 * b + 0.0722 * c; }, say = (s) => (s.match(/[\d.]+/g) || []).map(Number), L = [];
    const w = document.createTreeWalker(document.querySelector('.kms-wrap'), NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
        const e = w.currentNode.parentElement, d = e.closest('button');
        if (!w.currentNode.data.trim() || (d && d.disabled) || e.closest('[inert]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        let z = null;
        for (let q = e; q && !z; q = q.parentElement) { const s = getComputedStyle(q), r = say(s.backgroundColor); z = s.backgroundImage.startsWith('linear') ? say(s.backgroundImage.match(/rgb\([^)]*\)/)[0]) : r.length && (r.length < 4 || r[3] > 0.9) ? r.slice(0, 3) : null; }
        const s = getComputedStyle(e), a = isik(say(s.color).slice(0, 3)), b = isik(z), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), px = parseFloat(s.fontSize);
        if (k < 4.5 || px < 12) L.push(`${w.currentNode.data.trim()} ${px}px ${k.toFixed(2)}`);
    }
    return [...new Set(L)];
});
for (const ekran of [[1366, 768], [320, 568], [568, 320]]) {
    test(`${ekran.join('x')}: yazılar okunur (karşıtlık ≥ 4,5, en az 12 px), açılış kartı ekrana sığar`, async ({ page }) => {
        await ac(page, { ekran, kayit: { '1-1': 3, '1-2': 2, '1-3': 1, '1-4': 3, '1-5': 2, '2-1': 3 } });
        expect(await okunmayan(page), 'kart').toEqual([]);
        const k = await page.evaluate(() => { const r = document.querySelector('.kms-kart').getBoundingClientRect(), d = document.querySelector('.kms-devam'), w = document.querySelector('.kms-wrap').getBoundingClientRect(), t = [...d.children].map((e) => e.getBoundingClientRect()), b = d.getBoundingClientRect(); return { sol: r.left - w.left, sag: w.right - r.right, alt: w.bottom - r.bottom, yazi: Math.min(t[0].left - b.left, b.right - t[1].right) }; });
        for (const y of ['sol', 'sag', 'alt']) expect(k[y], `kartın ${y} payı`).toBeGreaterThanOrEqual(8);
        expect(k.yazi, 'düğmenin yazısı kenara dayanmaz').toBeGreaterThanOrEqual(6);
        await page.getByRole('button', { name: 'Harita', exact: true }).click();
        expect(await okunmayan(page), 'harita').toEqual([]);
        await page.keyboard.press('Escape');
        await page.evaluate(() => localStorage.setItem('kodmacerasi_ilerleme', JSON.stringify({ v: 1, bolum: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [`${Math.floor(i / 5) + 1}-${i % 5 + 1}`, 1])) })));
        await page.reload();
        await expect(page.locator('.kms-wrap.hazir')).toHaveCount(1, { timeout: 20000 });
        await page.getByRole('button', { name: 'Harita', exact: true }).click();
        for (const ad of ['5-5', '6-4']) { await git(page, ad); await page.keyboard.press('ArrowUp'); await expect.poll(() => okunmayan(page), { message: ad }).toEqual([]); }      // düğmenin rengi yumuşak geçer: oturmasını bekler
    });
}

// geniş ama basık ekran (adres çubuğu açık dizüstü) ve akıllı tahta
for (const [en, boy] of [[1366, 625], [1280, 577], [1536, 700], [2560, 1300]]) {
    test(`${en}x${boy}: paketli bölümde de örnek çözüm kaydırmadan görünür, düğmeler ekrana sığar`, async ({ page }) => {
        test.slow(en > 2000);
        await ac(page, { ekran: [en, boy], ad: '5-5' });
        await saatDur(page);                                     // ölçülen yalnız düzen: WebKit ekran kartsız makinede bu boyda saniyede 20 kare çiziyor
        for (const ad of ['5-5', '6-4', '6-5']) {
            await git(page, ad);
            await yaz(page, bolumu(ad));
            await page.waitForTimeout(260);
            const o = await page.evaluate(() => { const s = document.querySelector('.kms-program .kms-serit'), w = document.querySelector('.kms-wrap').getBoundingClientRect(); return { kayan: s.scrollHeight - s.clientHeight, kaydi: s.scrollTop, disari: [...document.querySelectorAll('.kms-panel button, .kms-kutu')].filter((e) => e.offsetParent && !e.closest('.kms-serit')).filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > w.bottom + 0.5 || r.right > w.right + 0.5; }).map((e) => e.className) }; });
            expect(o, ad).toEqual({ kayan: expect.any(Number), kaydi: 0, disari: [] });
            expect(o.kayan, `${ad}: program kaymaz`).toBeLessThanOrEqual(1);
        }
    });
}
