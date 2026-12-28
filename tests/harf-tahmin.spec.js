/* Harf Tahmin (Işıklı Tabela), ekranı: Zıp'la oynanan altı dükkân, çevrim içi maçın görünüşü, yerleşim, giriş, kayıt, resimsiz oyun.
   Kurallar tests/harf-tahmin-motor.mjs, ağ ve maç kuralları tests/tahmin-ag-motor.mjs ile tests/tahmin-ag.spec.js.
   Canlı veritabanı kapalıdır (helpers/iki-sayfa.js). Gizli kelimeyi test, motorun kurduğu maçtan okur (window.__mac); çocuk göremez. */
'use strict';
/* global HarfTahminMotor, OyunGorsel, HarfTahmin */
const { test, expect } = require('@playwright/test');
const { ikiSayfa, odaKur: odaAc, disariKapali } = require('./helpers/iki-sayfa');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { seedGuest } = require('./helpers/guest-seed');
const { listeAgi, listeIndi } = require('./helpers/genis-liste');

const ANAHTAR = 'harftahmin_stats';
test.describe.configure({ timeout: 60000 });      // iki sayfalı ve sonuna kadar oynanan testler yavaş bilgisayarda 30 saniyeyi geçer
const hatalar = [];
test.beforeEach(() => { hatalar.length = 0; });
test.afterEach(() => { expect(hatalar, 'JS ve konsol hatası yok').toEqual([]); });

/** Ana sayfadaki karttan lobiyi açar */
async function lobi(context, { kayit = null, once } = {}) {
    await disariKapali(context);
    await seedGuest(context, ['mp:harf-tahmin']);
    await context.addInitScript(fakeFirebaseScript());
    if (kayit) await context.addInitScript(([k, v]) => { if (!sessionStorage.getItem('kayitli')) { sessionStorage.setItem('kayitli', '1'); localStorage.setItem(k, JSON.stringify(v)); } }, [ANAHTAR, kayit]);
    if (once) await once(context);
    const p = context.pages()[0] || await context.newPage();
    p.on('pageerror', (e) => { if (!/readonly property/.test(String(e.stack || e))) hatalar.push('JS: ' + e.message); });
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) hatalar.push('konsol: ' + m.text()); });
    await p.goto('/');
    await kart(p);
    return p;
}
async function kart(p) {
    await p.locator('.game-card[data-online][data-game="harf-tahmin"]').first().evaluate((e) => e.click());
    await p.waitForSelector('.it-dukkan');
    await p.evaluate('if (!window.__sarili) { window.__sarili = 1; const k = HarfTahminMotor.kur; HarfTahminMotor.kur = function () { return (window.__mac = k.apply(this, arguments)); }; }');
}
const tus = (p, h) => p.locator(`.it-klavye [data-harf="${h}"]`);
/** Gerçek klavye. Playwright'ın tuş takımında Türkçe harf yoktur: Türkçe klavyeden gelecek keydown olayı gönderilir */
const yazTus = (p, h) => (/^[A-Z]$/.test(h) ? p.keyboard.press(h) : p.evaluate((key) => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); document.body.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true })); }, h));
/** Oda kurulur, ikisinde de "kelime sakla" ekranı açılır: ondan önce yazılan harf boşa gider (yavaş motorda görüldü) */
async function odaKur(A, B, ...ayar) { const oda = await odaAc(A, B, ...ayar); for (const s of [A, B]) await s.p.locator('.word-setup').waitFor(); return oda; }
const kelime = (p) => p.evaluate(() => window.__mac.sen.kelime);
/** Sonuç kartına dokunur: 6 saniyelik süre durur, ölçerken sıradaki dükkâna geçmez. Yeni kart ilk anda dokunma almaz (taze) */
async function kartiTut(p) {
    await expect(p.locator('.it-son')).toBeVisible();
    await expect(p.locator('[data-taze]')).toHaveCount(0);
    await p.locator('.it-son h2').click({ force: true });
    await expect(p.locator('.it-son')).toHaveClass(/bekliyor/);
}
const sirada = (p) => expect(p.locator('.mp-turn-badge')).toHaveClass(/your-turn/, { timeout: 20000 });
const kayit = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), ANAHTAR);
const olmayan = (p) => p.evaluate(() => [...'JĞFVÖCHGPÜZDUBYS'].filter((h) => !window.__mac.sen.kelime.includes(h) && !window.__mac.sen.harfler.includes(h)));
/** Çocuğun tabelasını yakar. bas(harf): dokunma ya da gerçek klavye */
async function yak(p, bas) { for (const h of new Set(await kelime(p))) { await sirada(p); if (await p.evaluate((x) => window.__mac.sen.harfler.includes(x), h)) continue; await bas(h); } }

test('Zıp\'la oyna: altı dükkân baştan sona, dokunarak ve gerçek klavyeyle; sonunda bütün sokak yanar', async ({ context }) => {
    test.setTimeout(150000);
    const p = await lobi(context), dokun = (h) => tus(p, h).click(), yaz = (h) => yazTus(p, h);
    await p.locator('#it-tek').click();
    for (let d = 0; d < 6; d++) {
        const bas = d % 2 ? yaz : dokun, D = await p.evaluate((i) => HarfTahminMotor.DUKKANLAR[i], d);
        await expect(p.locator('.it')).toHaveAttribute('data-dukkan', String(d + 1));
        await expect(p.locator('.it-buyuk h3')).toHaveText(D.ad);
        await expect(p.locator('.it-soz')).toContainText(D.soz);
        const k = await kelime(p);
        await expect(p.locator('#my-reveal .it-ampul')).toHaveCount(k.length);
        // Ünlü yuvarlak, ünsüz köşeli: baştan belli
        expect(await p.locator('#my-reveal .it-ampul').evaluateAll((L) => L.map((a) => a.dataset.tur === 'unlu'))).toEqual([...k].map((h) => 'AEIİOÖUÜ'.includes(h)));
        // Bir yanlış: ampul söner, sıra Zıp'a geçer, klavye kapanır, sonra geri gelir
        await sirada(p);
        const [y] = await olmayan(p);
        await bas(y);
        await expect(p.locator('.it-kutu')).toHaveAttribute('aria-label', 'Yedek ampul: 9');
        await expect(tus(p, y)).toHaveAttribute('data-durum', 'yok');
        await yak(p, bas);
        await expect(p.locator('.it-son h2')).toBeVisible();
        await expect(p.locator('#my-reveal .yanik')).toHaveCount(k.length);
        await expect(p.locator('.it-anlamlar dd').first()).not.toBeEmpty();
        expect((await kayit(p)).dukkan['d' + (d + 1)]).toBeGreaterThanOrEqual(1);
        await p.locator('#it-ileri').click();
    }
    await expect(p.locator('.it-final h2')).toHaveText('Bütün sokak ışıl ışıl!');
    await expect(p.locator('.it-final .it-dukkan.yanik')).toHaveCount(6);
    await p.locator('#it-ileri').click();
    await expect(p.locator('.it')).toHaveAttribute('data-dukkan', '1');
});

test('ampuller biterse: Zıp kalanı yakar, aynı dükkân yeni kelimeyle gelir, yıldız eksilmez', async ({ context }) => {
    test.setTimeout(90000);
    const p = await lobi(context, { kayit: { dukkan: { d2: 3 }, mac: 0, gosterildi: true } });
    await p.locator('.it-dukkan[data-dukkan="2"]').click();
    const ilk = await kelime(p);
    for (let i = 0; i < 10; i++) { await sirada(p); await tus(p, (await olmayan(p))[0]).click(); }
    await expect(p.locator('.it-son h2')).toHaveText('Ampuller bitti', { timeout: 20000 });
    await expect(p.locator('#my-reveal .it-ampul.sonradan')).toHaveCount(ilk.length);
    expect((await kayit(p)).dukkan.d2).toBe(3);
    await p.locator('#it-ileri').click();
    await expect(p.locator('.it')).toHaveAttribute('data-dukkan', '2');
    expect(await kelime(p)).not.toBe(ilk);
});

test('ilk oyunda el A\'yı gösterir; son harften hemen sonra çıkan çocuğun yıldızı kayıtlıdır', async ({ context }) => {
    const p = await lobi(context);
    await p.locator('#it-tek').click();
    expect(await kelime(p)).toBe('ARABA');
    await expect(p.locator('.it-el')).toBeVisible();
    await expect(tus(p, 'A')).toHaveClass(/it-isaretli/);
    await yak(p, (h) => tus(p, h).click());
    await p.locator('#game-home').click();                // sonuç kartı gelmeden
    await expect(p.locator('#hub')).toBeVisible();
    expect(await kayit(p)).toMatchObject({ dukkan: { d1: 3 }, gosterildi: true });
    await kart(p);
    await expect(p.locator('.it-dukkan[data-dukkan="1"]')).toHaveClass(/yanik/);
    await expect(p.locator('.it-dukkan.siradaki')).toHaveAttribute('data-dukkan', '2');
    await p.locator('#it-tek').click();
    await expect(p.locator('.it-el')).toHaveCount(0);
});

test('sonuç kendiliğinden geçer; karta dokunan bekletir; sekme gizliyken saymaz', async ({ context }) => {
    test.setTimeout(120000);
    const p = await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
    await p.locator('#it-tek').click();
    await yak(p, (h) => tus(p, h).click());
    await expect(p.locator('.it-son')).toBeVisible();
    await p.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }));
    await p.waitForTimeout(7000);
    await expect(p.locator('.it-son'), 'gizli sekmede geçmez').toBeVisible();
    await p.evaluate(() => { delete document.hidden; });
    await expect(p.locator('.it')).toHaveAttribute('data-dukkan', '2', { timeout: 9000 });
    await yak(p, (h) => tus(p, h).click());
    await kartiTut(p);
    await p.waitForTimeout(7000);
    await expect(p.locator('.it-son'), 'dokunan bekletir').toBeVisible();
    await p.locator('.it-son h2').click();
    await expect(p.locator('.it')).toHaveAttribute('data-dukkan', '3');
});

test('basılı tutmak bir harf yazar; iki tuşa birden basan tek harf gönderir; kilitli ve sırasız tuş yazmaz', async ({ context }) => {
    const p = await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
    await p.locator('.it-dukkan[data-dukkan="6"]').click();
    const denenen = () => p.evaluate(() => window.__mac.sen.harfler.length), [y] = await olmayan(p), k = [...new Set(await kelime(p))];
    const r = await tus(p, k[0]).boundingBox();
    await expect(p.locator('.it')).not.toHaveAttribute('data-taze', /.*/);      // yeni ekran ilk anda dokunma almaz
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(900);
    expect(await denenen()).toBe(1);
    await p.mouse.up();
    expect(await denenen()).toBe(1);
    await tus(p, k[0]).click({ force: true });                     // yandı: kilitli
    await yazTus(p, k[0]);
    expect(await denenen()).toBe(1);
    await p.evaluate(([a, b]) => { for (const h of [a, b]) document.querySelector(`.it-klavye [data-harf="${h}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: h.charCodeAt(0), pointerType: 'touch', isPrimary: h === a, button: 0 })); }, [y, k[1]]);
    expect(await denenen(), 'ilk harf yanlıştı, sıra geçti: ikincisi sayılmaz').toBe(2);
    await yazTus(p, k[1]);
    expect(await denenen(), 'Zıp oynarken yazılmaz').toBe(2);
});

test('resim inmezse oyun düz biçimlerle oynanır, kırık resim simgesi görünmez', async ({ context }) => {
    const p = await lobi(context, { once: (c) => c.route(/assets\/images\/oyun\//, (r) => r.abort()) });
    await p.locator('#it-tek').click();
    await yak(p, (h) => tus(p, h).click());
    await kartiTut(p);
    await expect(p.locator('.it')).toHaveClass(/duz/);
    expect(await p.locator('.it img').evaluateAll((L) => L.filter((i) => i.complete && !i.naturalWidth && getComputedStyle(i).visibility !== 'hidden' && i.offsetWidth).length)).toBe(0);
});

test('yanık/sönük ve ünlü/ünsüz ampul renksiz resimde de ayrılır', async ({ context }) => {
    const p = await lobi(context);
    const o = await p.evaluate(async () => {
        const S = {};
        for (const ad of ['u0', 'u1', 'k0', 'k1']) {
            const r = new Image(); r.src = OyunGorsel.yol('harf-tahmin', 'ampul_' + ad); await r.decode();
            const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(r, 0, 0, 64, 64);
            const d = x.getImageData(0, 0, 64, 64).data, gri = (i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; let t = 0, n = 0;
            for (let y = 16; y < 48; y++) for (let k = 16; k < 48; k++) { t += gri((y * 64 + k) * 4); n++; }
            S[ad] = { parlak: t / n, kose: d[(8 * 64 + 8) * 4 + 3] };
        }
        return S;
    });
    for (const t of ['u', 'k']) expect(o[t + '1'].parlak - o[t + '0'].parlak).toBeGreaterThan(70);
    expect([o.u0.kose, o.u1.kose], 'yuvarlağın köşesi boş').toEqual([0, 0]);
    expect(Math.min(o.k0.kose, o.k1.kose), 'köşelinin köşesi dolu').toBeGreaterThan(200);
});

/** Oyunu hub'dan geçmeden açar: { tek: true, dukkan } ya da çevrim içi veri. Yeni ekran ilk anda dokunma almaz (taze), o bitene kadar bekler */
async function oyunAc(p, veri) {
    await p.evaluate((v) => HarfTahmin.init(document.getElementById('game-area'), v), veri);
    await expect(p.locator('.it')).not.toHaveAttribute('data-taze', /.*/);
}
const cevrimici = (n, ek) => ({ yourRole: 'host', opponentName: 'Zeynep Nur', wordLength: n, maxTurns: 10, yourWord: 'DONDURMA'.slice(0, n), siraSende: true, yeniKural: true, kalan: { sen: 10, rakip: 10 }, ...ek });

for (const [w, h] of [[1366, 625], [390, 664], [360, 560], [320, 568], [320, 454], [844, 390], [667, 375], [568, 320]]) {
    test(`yerleşim ${w}x${h}: 3-8 harfin hepsinde tuşlar ekranda ve parmağa yeter, tabela sarmaz, söz tabelayı örtmez`, async ({ context }) => {
        test.setTimeout(90000);
        const p = await context.newPage();
        await p.setViewportSize({ width: w, height: h });
        await lobi(context);
        for (const veri of [...[0, 1, 2, 3, 4, 5].map((dukkan) => ({ tek: true, dukkan })), ...[3, 4, 5, 6, 7, 8].map((n) => cevrimici(n)), ...['Muhammed Emin', 'Abdurrahman'].map((opponentName) => cevrimici(8, { opponentName, siraSende: false }))]) {
            await oyunAc(p, veri);
            await expect(p.locator('.it')).not.toHaveClass(/duz/);
            for (const soz of ['Sıra sende!', 'Zeynep Nur Ğ dedi: sende yok. Yuvarlaklar ünlü: A E I İ O Ö U Ü']) {      // en uzun söz de sığar
                await p.locator('.it-soz p').evaluate((e, s) => { e.textContent = s; }, soz);
                await expect.poll(() => p.evaluate(() => {
                    const a = document.querySelector('.it').getBoundingClientRect(), K = [], kutu = (e) => e.getBoundingClientRect(), dis = (r) => r.left < a.left - 1 || r.top < a.top - 1 || r.right > a.right + 1 || r.bottom > Math.min(a.bottom, innerHeight) + 1;
                    const al = (q) => kutu(document.querySelector(q)), biner = (x, y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1;
                    for (const e of document.querySelectorAll('.it-klavye [data-harf], #my-reveal .it-ampul, #op-reveal .it-ampul, .it-kutu, .it-sira, .it-soz')) { const r = kutu(e); if (r.width && dis(r)) K.push('taşan ' + (e.dataset.harf || e.className)); }
                    for (const e of document.querySelectorAll('.it-klavye [data-harf]')) { const r = kutu(e); if (Math.min(r.width, r.height) < 43.5) K.push('küçük tuş ' + e.dataset.harf); }
                    for (const q of ['#my-reveal', '#op-reveal']) {
                        for (const o of ['.it-klavye', '.it-soz']) if (biner(al(q), al(o))) K.push(`${o} ${q} üstünde`);
                        const L = [...document.querySelectorAll(q + ' .it-ampul')].map(kutu);
                        if (innerHeight > innerWidth && new Set(L.map((r) => Math.round(r.top))).size > 1) K.push('sardı ' + q);
                        if (Math.min(...L.map((r) => r.width)) < (q !== '#my-reveal' ? 20 : innerWidth > innerHeight ? 30 : 26)) K.push('küçük ampul ' + q + ' ' + Math.round(L[0].width));
                    }
                    const rozet = document.querySelector('.it-sira');
                    if (rozet.scrollWidth > rozet.clientWidth + 1 || rozet.scrollHeight > rozet.clientHeight + 1 || biner(al('.it-sira'), al('.it-kutu')) || biner(al('.it-sira'), al('#my-reveal'))) K.push('rozet kesik ya da biniyor');
                    if (document.documentElement.scrollWidth > innerWidth) K.push('yatay kaydırma');
                    return K;
                }), JSON.stringify(veri)).toEqual([]);
            }
        }
    });
}

for (const [w, h] of [[320, 568], [667, 375]]) {
    test(`sonuç kartı ${w}x${h}: iki kelimenin anlamı da okunur, rozet kesilmez, kart taşmaz`, async ({ context }) => {
        test.setTimeout(90000);
        const p = await context.newPage();
        await p.setViewportSize({ width: w, height: h });
        await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
        const bak = () => p.evaluate(() => {
            const gor = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1; }, r = document.querySelector('.it-sira');
            return { anlam: [...document.querySelectorAll('.it-anlamlar dd')].filter((e) => gor(e) && e.textContent.trim()).length, dugme: [...document.querySelectorAll('.it-son button')].filter(gor).length, rozetKesik: r.scrollWidth > r.clientWidth + 1 };
        });
        await oyunAc(p, { tek: true, dukkan: 5 });
        await yak(p, (x) => tus(p, x).click());
        await kartiTut(p);
        await expect.poll(bak).toEqual({ anlam: 2, dugme: 2, rozetKesik: false });
        await oyunAc(p, { tek: true, dukkan: 5 });
        for (let i = 0; i < 10; i++) { await sirada(p); await tus(p, (await olmayan(p))[0]).click(); }
        await expect(p.locator('.it-son h2')).toHaveText('Ampuller bitti', { timeout: 20000 });
        await expect(p.locator('.it-sira')).toHaveText('Dükkân kapandı');
        await expect.poll(bak).toEqual({ anlam: 2, dugme: 2, rozetKesik: false });
    });
}

for (const [w, h] of [[390, 664], [320, 454]]) {
    test(`ipucu ${w}x${h}: çocuğun sırasında ekrandadır ve harf seçilene kadar durur`, async ({ context }) => {
        const p = await context.newPage(), soz = p.locator('.it-soz');
        await p.setViewportSize({ width: w, height: h });
        await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
        await oyunAc(p, { tek: true, dukkan: 5 });
        for (let i = 0; i < 2; i++) {
            await sirada(p);
            const [y] = await olmayan(p);
            await tus(p, y).click();
            await expect(soz).toContainText(`${y} bu tabelada yok.`);
            await expect(soz).not.toContainText(/ünlü|ünsüz/);          // Zıp'ın sırasında yazılsaydı okunmadan silinirdi
        }
        await sirada(p);
        await expect(soz).toContainText(/Yuvarlaklar ünlü|Sık geçen ünsüzler/);
        await p.waitForTimeout(5000);
        await expect(soz).toContainText(/Yuvarlaklar ünlü|Sık geçen ünsüzler/);
        await expect(soz).toBeVisible();
    });
}

test('hızlı çift dokunuş: "Zıp\'la oyna" ve "Sonraki"den hemen sonra gelen dokunuş harf söylemez', async ({ context }) => {
    const p = await context.newPage();
    await p.setViewportSize({ width: 390, height: 664 });
    await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
    const soylenen = () => p.evaluate(() => window.__mac.sen.harfler.length);
    /** Düğmeye çift basar. İkinci basış, düğmenin yerine gelen tuşun üstüne düşer */
    const cift = async (q) => {
        await expect(p.locator('[data-taze]')).toHaveCount(0);
        const r = await p.locator(q).boundingBox(), x = r.x + r.width / 2 + 24, y = r.y + r.height / 2;      // ortası iki tuşun arasına gelir
        await p.mouse.dblclick(x, y);
        await expect(p.locator('.it-klavye')).toBeVisible();
        await expect(p.locator('[data-taze]')).toHaveCount(0);
        expect(await p.evaluate(([X, Y]) => !!document.elementFromPoint(X, Y).closest('.it-klavye [data-harf]'), [x, y]), q + ' yerinde tuş var').toBe(true);
        expect(await soylenen(), q).toBe(0);
        await sirada(p);
    };
    await cift('#it-tek');
    await yak(p, (h) => tus(p, h).click());                    // tuşlar az sonra çalışır
    await p.locator('.it-son').waitFor();
    await cift('#it-ileri');
    await tus(p, 'J').click();
    expect(await soylenen()).toBe(1);
});

/** Yavaş bilgisayarda ikinci dokunuş, yeni ekranın 0,6 saniyelik "dokunma almaz" süresine yetişmeyebilir: süre testte uzatılır */
const tazeyiBitir = (p) => p.evaluate(() => { delete document.querySelector('[data-taze]').dataset.taze; });
async function tazeyiUzat(p) {
    await expect(p.locator('[data-taze]')).toHaveCount(0);
    await p.evaluate(() => { const f = window.setTimeout; window.setTimeout = (is, ms, ...a) => f(is, ms === 600 ? 8000 : ms, ...a); });
}

test('hızlı çift dokunuş: lobide yeni ekranın düğmesine düşmez; "Oluştur" odayı kapatmaz, "İptal" oyun açmaz', async ({ context }) => {
    await (await context.newPage()).setViewportSize({ width: 390, height: 664 });
    const p = await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
    await p.locator('.lobby-name-input').fill('Ada');
    await tazeyiUzat(p);
    /** Düğmeye basar; yeni ekran gelir gelmez oradaki `dusen` düğmesinin ortasına dokunulur (ikinci dokunuşun düşebileceği en kötü yer) */
    const cift = async (dugme, ekran, dusen) => {
        await p.locator(dugme).click();
        await p.locator(ekran + '[data-taze]').waitFor();
        await p.locator(`${ekran} ${dusen}`).scrollIntoViewIfNeeded();
        const r = await p.locator(`${ekran} ${dusen}`).boundingBox();
        await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
        await tazeyiBitir(p);
        await expect(p.locator(ekran)).toBeVisible();
    };
    await cift('.lobby-btn-create', '.lobby-create', '[data-name="maxTurns"] .pill[data-value="15"]');
    await expect(p.locator('[data-name="maxTurns"] .pill.active')).toHaveAttribute('data-value', '10');
    await cift('.lobby-create .lobby-submit-btn', '.lobby-waiting', '[data-action="cancel"]');
    await cift('.lobby-waiting [data-action="cancel"]', '.lobby-main', '#it-tek');
    await expect(p.locator('.it')).toHaveCount(0);
    await p.locator('#it-tek').click();                      // süre bitince düğme çalışır
    await expect(p.locator('.it')).toBeVisible();
});

test('hızlı çift dokunuş: "Hızlı Oyun"dan sonra gelen dokunuş kelime kutusuna harf yazmaz', async ({ context }) => {
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 320, height: 568 }), kutular = B.p.locator('.word-box');
    await A.p.locator('.lobby-name-input').fill('Ada');
    await A.p.locator('.lobby-btn-quick').click();
    const oda = await A.p.locator('.lobby-code').textContent();
    await expect.poll(() => B.p.evaluate((o) => !!window.__rtdb.get(`lobbies/${o}/presence/host`), oda)).toBe(true);
    await B.p.locator('.lobby-name-input').fill('Bora');
    await B.p.locator('.lobby-btn-quick').scrollIntoViewIfNeeded();
    const r = await B.p.locator('.lobby-btn-quick').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
    await tazeyiUzat(B.p);
    await B.p.mouse.click(x, y);
    await B.p.locator('.word-setup').waitFor();
    await B.p.mouse.click(x, y);
    await tazeyiBitir(B.p);
    expect((await kutular.allTextContents()).join('')).toBe('');
    // Düğmenin yerinde gerçekten klavye var; az sonra aynı yer yazar
    await B.p.mouse.click(x, y);
    await expect(B.p.locator('.word-box.filled')).toHaveCount(1);
});

test('hareket açıkken: harf tuştan tabelaya uçar, öğesi birikmez; hareket azaltılınca uçmaz', async ({ context }) => {
    const p = await lobi(context, { kayit: { dukkan: {}, mac: 0, gosterildi: true } });
    await p.locator('.it-dukkan[data-dukkan="1"]').click();
    const bak = () => p.evaluate(() => { window.__ucan = 0; new MutationObserver((L) => L.forEach((m) => m.addedNodes.forEach((e) => { if (e.className === 'it-ucan') window.__ucan++; }))).observe(document.querySelector('.it'), { childList: true }); });
    await bak();
    const k = await kelime(p), [a, b] = new Set(k), adet = (x) => [...k].filter((h) => h === x).length;
    await tus(p, a).click();
    expect(await p.evaluate(() => window.__ucan)).toBe(0);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await tus(p, b).click();
    expect(await p.evaluate(() => window.__ucan)).toBe(adet(b));
    await expect(p.locator('.it-ucan')).toHaveCount(0);
});

test('çevrim içi: iki taraf aynı maçı görür, katılan son sırasını oynar; sonuçta iki kelimenin anlamı yazar', async ({ context }) => {
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 390, height: 664 });
    await odaKur(A, B);
    for (const [s, k] of [[A, 'KİTAP'], [B, 'KALEM']]) {
        await s.p.locator('.it-oneri.yeni').click();
        await expect(s.p.locator('.it-oneri:not(.yeni)')).toHaveCount(3);
        for (const h of k) await yazTus(s.p, h);
        await expect(s.p.locator('.word-box.filled')).toHaveCount(5);
        await s.p.locator('.word-setup .lobby-submit-btn').click();
    }
    for (const s of [A, B]) await expect(s.p.locator('.mp-game.it')).toBeVisible({ timeout: 15000 });
    // İki oyuncu aynı tarayıcının iki sekmesi, depoları ortak: maç sayısına değil, her sayfanın kaç kez yazdığına bakılır
    for (const s of [A, B]) await s.p.evaluate((k) => { window.__yazis = 0; const f = Storage.prototype.setItem; Storage.prototype.setItem = function (ad, d) { if (ad === k) window.__yazis++; return f.call(this, ad, d); }; }, ANAHTAR);
    await expect(A.p.locator('.it-buyuk h3')).toHaveText('Bora sakladı');
    // Ünlünün yeri çevrim içinde de belli: KALEM ve KİTAP, köşeli yuvarlak köşeli yuvarlak köşeli
    for (const s of [A, B]) expect(await s.p.locator('#my-reveal .it-ampul').evaluateAll((L) => L.map((a) => a.dataset.tur))).toEqual(['unsuz', 'unlu', 'unsuz', 'unlu', 'unsuz']);
    await expect(B.p.locator('.mp-turn-badge')).toHaveText('Ada seçiyor…');
    await expect(A.p.locator('.it-soz')).toHaveText('Harf seç. Varsa yanar, yine sen seç.');
    await expect(B.p.locator('.it-soz'), 'bekleyene "harf seç" denmez').toHaveText('Önce Ada seçiyor. Bulduğu harf senin tabelanda yanar.');
    for (const h of 'KALE') { await sirada(A.p); await tus(A.p, h).click(); await expect(A.p.locator('#my-reveal')).toContainText(h); }
    await expect(B.p.locator('#op-reveal .yanik')).toHaveCount(4);
    await sirada(A.p);
    await tus(A.p, 'M').click();
    await expect(B.p.locator('.it-soz')).toContainText('Son sıran');
    await sirada(B.p);
    await tus(B.p, 'Z').click();
    await expect(A.p.locator('.it-son h2')).toContainText('Kazandın');
    await expect(B.p.locator('.it-son h2')).toContainText('önce yaktı');
    for (const s of [A, B]) {
        await expect(s.p.locator('.it-anlamlar dd')).toHaveCount(2);
        expect(await s.p.evaluate(() => window.__yazis), s.ad + ' maçı bir kez yazar').toBe(1);
        expect(s.hatalar).toEqual([]);
    }
});

test('çevrim içi: kötü niyetli ad ve kelime HTML olarak işlenmez; 45 saniye bekleyene "Çık" gelir, basınca ana sayfa', async ({ context }) => {
    const p = await lobi(context);
    await p.clock.install();
    await p.evaluate(() => HarfTahmin.init(document.getElementById('game-area'), { yourRole: 'guest', opponentName: '<img src=x onerror=window.__xss=1>', wordLength: 5, maxTurns: 10, yourWord: '<b>AB', siraSende: false, yeniKural: true, kalan: { sen: 10, rakip: 10 } }));
    await expect(p.locator('.it-buyuk h3')).toContainText('<img');
    expect(await p.locator('.it-tabela img, .it-tabela b b').count()).toBe(0);
    // Ünlü kalıbı gelmediyse ampul yansız: "hepsi ünsüz" denmez
    expect(await p.locator('#my-reveal .it-ampul').evaluateAll((L) => L.map((a) => a.dataset.tur))).toEqual(Array(5).fill('belirsiz'));
    await p.clock.fastForward(46000);
    await expect(p.locator('.it-soz')).toContainText('İstersen çıkabilirsin');
    expect(await p.evaluate(() => window.__xss)).toBeUndefined();
    await p.locator('.it-kucukdugme').click();
    await expect(p.locator('#hub')).toBeVisible();
});

test('ELMA gerçek klavyeyle ve tableti tutan parmak ekranda dururken yazılır', async ({ context, browserName }) => {
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 390, height: 664 });
    await odaKur(A, B, 'oda', (p) => p.locator('[data-name="wordLength"] .pill[data-value="4"]').click());
    for (const h of 'ELMA') await yazTus(A.p, h);                 // gerçek klavye
    expect(await A.p.locator('.word-box').allTextContents()).toEqual(['E', 'L', 'M', 'A']);
    if (browserName === 'chromium') {                             // iki parmak: CDP yalnız Chromium'da
        const c = await context.newCDPSession(B.p), duran = { x: 195, y: 20, id: 1 };
        await expect(B.p.locator('.word-setup')).not.toHaveAttribute('data-taze', /.*/);
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [duran] });
        for (const h of 'ELMA') {
            const r = await B.p.locator(`.word-setup [data-harf="${h}"]`).boundingBox(), yazan = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 };
            await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [duran, yazan] });
            await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [yazan] });      // yalnız yazan parmak kalkar
        }
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect(await B.p.locator('.word-box').allTextContents()).toEqual(['E', 'L', 'M', 'A']);
    }
    for (const s of [A, B]) expect(s.hatalar).toEqual([]);
});

test('lobide Enter sıradaki dükkânı açar; uzun basınca tarayıcı menüsü açılmaz', async ({ context }) => {
    const p = await lobi(context);
    await expect(p.locator('#it-tek')).toBeFocused();
    await p.keyboard.press('Enter');
    await expect(p.locator('.mp-game.it')).toBeVisible();
    expect(await p.locator('.it-levha').first().evaluate((e) => e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(false);
});

test('listede olmayan ya da ekli kelime gitmez: nedeni yazılır, odaya yazılmaz; geniş listedeki kelime kabul edilir', async ({ context }) => {
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 390, height: 664 });
    await odaKur(A, B, 'oda', (p) => p.locator('[data-name="wordLength"] .pill[data-value="6"]').click());
    const durum = A.p.locator('.word-setup-status');
    await A.p.waitForSelector('.word-setup');
    await listeIndi(A.p);
    for (const [kotu, soz] of [['YANLIZ', 'Bunu listemizde bulamadık, başka dene.'], ['ĞĞĞĞĞĞ', 'Bunu listemizde bulamadık, başka dene.'], ['ODALAR', 'Ekli kelime olmaz. Eksiz bir kelime dene.']]) {
        for (const h of kotu) await yazTus(A.p, h);
        await expect(A.p.locator('.word-box.filled')).toHaveCount(6);
        await A.p.locator('.word-setup .lobby-submit-btn').click();
        await expect(durum).toHaveText(soz);
        await expect(durum).toHaveClass(/error/);
        expect(await A.p.evaluate((k) => JSON.stringify(window.__rtdb.writes).includes(k), kotu)).toBe(false);
        await A.p.keyboard.press('Backspace');
        await expect(durum, 'yazınca uyarı gider').toHaveText('');
        for (let i = 0; i < 5; i++) await A.p.keyboard.press('Backspace');
        await expect(A.p.locator('.word-box.filled')).toHaveCount(0);
    }
    expect(await A.p.evaluate(() => window.SozcukBankasi.bul('MARKET'))).toBe(null);
    for (const h of 'MARKET') await yazTus(A.p, h);
    await A.p.locator('.word-setup .lobby-submit-btn').click();
    await expect(durum).toContainText('kabul edildi');
    await expect(durum).toHaveClass(/accepted/);
    for (const s of [A, B]) expect(s.hatalar).toEqual([]);
});

test('liste asılı kalırsa saklamak en çok 4 sn bekletir ve nedenini söyler; önerilen kelimeyle maç oynanır', async ({ context }) => {
    test.setTimeout(90000);
    const L = await listeAgi(context);
    L.tut();
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 320, height: 568 });
    await odaKur(A, B);
    for (const h of 'MELEK') await yazTus(A.p, h);
    const t = Date.now();
    await A.p.locator('.word-setup .lobby-submit-btn').click();
    await expect(A.p.locator('.word-setup-status')).toHaveText('Kelime listesi inmedi, önerilerden seç.');
    expect(Date.now() - t).toBeLessThan(6500);
    expect(await A.p.evaluate(() => JSON.stringify(window.__rtdb.writes).includes('MELEK'))).toBe(false);
    await A.p.locator('.it-oneri.yeni').click();
    await A.p.locator('.it-oneri:not(.yeni)').first().click();
    await expect(A.p.locator('.word-setup-status')).toHaveText('');
    await A.p.locator('.word-setup .lobby-submit-btn').click();
    for (const h of 'KALEM') await yazTus(B.p, h);
    await B.p.locator('.word-setup .lobby-submit-btn').click();
    for (const s of [A, B]) await expect(s.p.locator('.mp-game.it')).toBeVisible({ timeout: 15000 });
    await sirada(A.p);
    await tus(A.p, 'K').click();
    L.ac();                                                       // maç sürerken iner
    await listeIndi(A.p);
    await expect(A.p.locator('#my-reveal')).toContainText('K');
    await tus(A.p, 'A').click();
    await expect(A.p.locator('#my-reveal')).toContainText('A');
    await expect(B.p.locator('#op-reveal .yanik')).toHaveCount(2);
    for (const s of [A, B]) expect(s.hatalar).toEqual([]);
});

for (const [w, h] of [[320, 568], [360, 560], [390, 664], [667, 375], [320, 454]]) {
    test(`tabelana kelime sakla ${w}x${h}: öneri ya da uyarı gelince klavye kaymaz, "Gönder" ekranda; uyarı kelimeyle birlikte kalkar`, async ({ context }) => {
        const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: w, height: h });
        await odaKur(A, B, 'oda', (p) => p.locator('[data-name="wordLength"] .pill[data-value="8"]').click());
        const p = A.p, durum = p.locator('.word-setup-status');
        await p.evaluate(() => Promise.all(document.querySelector('.word-setup').getAnimations().map((x) => x.finished)));
        const olc = () => p.evaluate(() => {
            const Q = [...document.querySelectorAll('.word-setup :is([data-harf], .lobby-submit-btn, .it-oneri, .word-box, .word-klavye button)')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && !e.closest('[style*="hidden"]'));
            return { dis: Q.filter((e) => { const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight + 0.5 || r.left < -0.5 || r.right > innerWidth + 0.5; }).map((e) => e.textContent), yer: Math.round(document.querySelector('.word-klavye').getBoundingClientRect().top) };
        });
        const bos = await olc();
        expect(bos.dis).toEqual([]);
        await expect(p.locator('.word-setup-info')).toContainText('Bora harf harf yakacak');
        await p.locator('.it-oneri.yeni').click();
        await expect(p.locator('.it-oneri:not(.yeni)').first()).toBeVisible();
        expect(await olc(), 'öneri açık').toEqual(bos);
        for (let i = 0; i < 8; i++) await p.locator('.word-setup [data-harf="Ğ"]').click();
        await p.locator('.word-setup .lobby-submit-btn').click();
        await expect(durum).toContainText('listemizde bulamadık');
        await expect(p.locator('.word-setup')).toHaveAttribute('data-mesaj', 'durum');
        expect(await olc(), 'uyarı').toEqual(bos);
        expect(await durum.evaluate((e) => e.scrollHeight > e.clientHeight + 1), 'uyarı kesilmez').toBe(false);
        await p.keyboard.press('Backspace');
        await expect(durum).toHaveText('');
        await expect(p.locator('.word-setup')).toHaveAttribute('data-mesaj', 'oneri');
        const o = p.locator('.it-oneri:not(.yeni)').first(), k = await o.textContent();
        await o.click();
        expect((await p.locator('.word-box').allTextContents()).join('')).toBe(k);
        await p.locator('.word-setup .lobby-submit-btn').click();
        await expect(durum).toHaveClass(/accepted/);
        await expect(p.locator('.it-oneri.yeni')).toBeDisabled();
        for (const s of [A, B]) expect(s.hatalar).toEqual([]);
    });
}

test('rakip çıkarsa rozet "seçiyor" demez: "Ada ayrıldı" yazar, tuşlar kapanır, sonra ana sayfa', async ({ context }) => {
    const [A, B] = await ikiSayfa(context, 'harf-tahmin', { width: 390, height: 664 });
    await odaKur(A, B);
    for (const [s, k] of [[A, 'KİTAP'], [B, 'KALEM']]) { for (const h of k) await yazTus(s.p, h); await s.p.locator('.word-setup .lobby-submit-btn').click(); }
    for (const s of [A, B]) await expect(s.p.locator('.mp-game.it')).toBeVisible({ timeout: 15000 });
    await expect(B.p.locator('.mp-turn-badge')).toHaveText('Ada seçiyor…');
    await A.p.locator('#game-home').click();
    await expect(B.p.locator('.mp-turn-badge')).toHaveText('Ada ayrıldı');
    await expect(B.p.locator('.mp-turn-badge')).not.toHaveClass(/your-turn/);
    await expect(B.p.locator('#hub')).toBeVisible({ timeout: 10000 });
});
