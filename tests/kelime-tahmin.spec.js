/* ============================================
   Kelime Tahmin · "Karşı Balkonlar" (gerçek girişle, sahte veritabanı)
   --------------------------------------------
   Kural ve bölüm zorluğu tarayıcısız denenir (tests/kelime-tahmin-motor.mjs), ağ tests/tahmin-ag*'da. Burada çocuğun gördüğü vardır:
   altı bölüm baştan sona oynanır, yazılan harf her tahminde ekrandadır, kelime bulunduğu anda kaydedilir, sonuç çizgiyle geçer.
   Çözücü ipucunu EKRANDAN okur (saksının data-durum'u): işaret yanlış çizilirse kelimeyi bulamaz.
   Çalıştırma: npx playwright test tests/kelime-tahmin.spec.js
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { disariKapali, ikiSayfa, odaKur } = require('./helpers/iki-sayfa');
const { fakeFirebaseScript } = require('./helpers/fake-rtdb');
const { seedGuest } = require('./helpers/guest-seed');
const { cihaz, kapatHepsi } = require('./helpers/iki-cihaz');
const { SahteSunucu } = require('./helpers/sahte-sunucu');
const { sahteBanka } = require('./helpers/sahte-banka');
const { eski } = require('./helpers/eski-surum');
const { listeAgi, listeIndi } = require('./helpers/genis-liste');
const katalog = require('../data/games.json').games;

const SLUG = 'kelime-tahmin';
const BOYLAR = [[1366, 625], [390, 664], [844, 390], [320, 568]];

/** Tek sayfa, ana sayfadan karta basıp lobiye girer. kayit: kelimetahmin_stats */
async function lobiyeGir(context, { kayit, boy, once } = {}) {
    await disariKapali(context);
    await seedGuest(context, ['mp:' + SLUG, SLUG]);
    await context.addInitScript(fakeFirebaseScript());
    if (kayit) await context.addInitScript((k) => { try { if (!localStorage.getItem('kelimetahmin_stats')) localStorage.setItem('kelimetahmin_stats', JSON.stringify(k)); } catch (e) { /* boş çerçeve */ } }, kayit);
    const p = await context.newPage(), hatalar = [];
    p.on('pageerror', (e) => { const y = e.stack || String(e); if (!/readonly property/.test(y)) hatalar.push(y); });
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Kaynak yüklenemedi|net::ERR_FAILED/.test(m.text())) hatalar.push(m.text()); });
    if (boy) await p.setViewportSize({ width: boy[0], height: boy[1] });
    if (once) await once(p);
    await p.goto('/');
    await karttan(p, SLUG);
    return { p, hatalar };
}
async function karttan(p, slug) {
    await p.locator(`.game-card[data-online][data-game="${slug}"]`).first().evaluate((e) => e.click());
    await p.waitForSelector('.lobby-main');
}
const kaydi = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kelimetahmin_stats') || 'null'));
/** Gerçek klavye. Playwright Türkçe harfte tuşa basmaz, yazıyı yapıştırır (keydown gelmez): o harflerin keydown'ı sayfada üretilir */
async function klavye(p, w) {
    for (const h of w.toLocaleLowerCase('tr')) {
        if (/[a-z]/.test(h)) await p.keyboard.press(h);
        else await p.evaluate((key) => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })), h);
    }
}
const yazili = async (p) => (await p.locator('.kt-saksilar .kt-saksi').evaluateAll((L) => L.map((s) => (s.classList.contains('kt-dolu') ? s.lastChild.textContent : '')))).join('');
const kaydirma = (p) => p.evaluate(() => { const a = document.getElementById('game-area'); return { yan: document.documentElement.scrollWidth - innerWidth, alan: a.scrollWidth - a.clientWidth, dikey: a.scrollHeight - a.clientHeight }; });

/** Raftaki işaretlere uyan bir kelime; ekrandan okur */
const uyan = (p) => p.evaluate(() => {
    const G = [...document.querySelectorAll('.kt-sira')].map((r) => { const S = [...r.querySelectorAll('.kt-saksi')]; return { t: S.map((s) => s.querySelector('.kt-harf').textContent).join(''), d: S.map((s) => s.dataset.durum) }; });
    if (G.some((g) => g.d.includes(undefined))) return null;                 // son sıra daha açılıyor
    const n = document.querySelectorAll('.kt-saksilar .kt-saksi').length, L = window.SozcukBankasi.liste({ harf: n }).map((r) => r.duz);
    return L.find((w) => G.every((g) => g.t !== w && window.HarfIpucu.degerlendir(g.t, w).join() === g.d.join())) || L.find((w) => !G.some((g) => g.t === w));
});
/** Bir kelimeyi gerçek klavyeyle arar; sonuç ekranı gelince döner */
async function kelimeyiBul(p) {
    for (let i = 0; i < 9; i++) {
        let w = null;
        await expect.poll(async () => (await p.locator('.mp-game-over').count()) || !!(w = await uyan(p)), { timeout: 8000 }).toBeTruthy();
        if (await p.locator('.mp-game-over').count()) break;
        const once = await p.locator('.kt-sira').count();
        await klavye(p, w);
        await expect.poll(() => yazili(p)).toBe(w);
        await p.keyboard.press('Enter');
        await expect(p.locator('.kt-sira'), w).toHaveCount(once + 1);
        if (await p.locator('.kt-sira').last().evaluate((r) => new Promise((ok) => setTimeout(() => ok([...r.querySelectorAll('.kt-saksi')].every((s) => s.dataset.durum === 'yerinde')), 900)))) break;
    }
    await p.waitForSelector('.mp-game-over', { timeout: 10000 });
}

test.describe('Zıp’la oyna', () => {
    test.describe.configure({ timeout: 240000 });

    test('Enter ilk bölümü açar; örnek üç işareti anlatır; gerçek klavyeyle ELMA yazılır, listesiz kelime hak yemez', async ({ context }) => {
        const { p, hatalar } = await lobiyeGir(context, { boy: [1366, 625] });
        await expect(p.locator('.kt-ziple')).toBeFocused();
        await expect(p.locator('.kt-ziple')).toContainText('1. bölüm');
        await p.keyboard.press('Enter');
        await expect(p.locator('.kt-saksilar .kt-saksi')).toHaveCount(4);
        await expect(p.locator('.kt-konu')).toContainText('Hayvan');
        const soz = p.locator('.kt-soz');
        for (const k of [/çiçek açtı: tam yerinde/, /tomurcuk: kelimede var, yeri başka/, /boş kaldı: bu harf yok/]) await expect(soz).toHaveText(k, { timeout: 8000 });
        await p.locator('.kt-raf').click();                                                      // dokununca geçer
        await expect(soz).toHaveText('Şimdi sen 4 harfli bir hayvan yaz.');
        await expect(p.locator('.kt-hak'), 'örnek hak yemez').toHaveAttribute('aria-label', '8 hakkın var');
        await expect(p.locator('.kt-el'), 'duraksayan çocuğa el').toBeVisible({ timeout: 9000 });
        expect((await kaydi(p)).gosterildi).toBe(1);

        await klavye(p, 'elma');
        expect(await yazili(p)).toBe('ELMA');
        await expect(p.locator('.kt-el')).toHaveCount(0);
        await p.keyboard.press('Backspace');
        expect(await yazili(p)).toBe('ELM');
        for (let i = 0; i < 3; i++) await p.keyboard.press('Backspace');
        for (const w of ['aaaa', 'ğğğğ']) {
            await klavye(p, w);
            await p.keyboard.press('Enter');
            await expect(soz).toHaveText('Bunu listemizde bulamadık, başka dene.');
            await expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', '8 hakkın var');
            for (let i = 0; i < 4; i++) await p.keyboard.press('Backspace');
        }
        await klavye(p, 'elma');
        await p.keyboard.press('Enter');
        await expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', '7 hakkın var');
        await expect(p.locator('.kt-sira').last().locator('[data-durum]').last()).toBeVisible();
        await klavye(p, 'elma');
        await p.keyboard.press('Enter');
        await expect(soz, 'aynı kelime hak yemez').toHaveText('Bunu yazmıştın, başka bir kelime dene.');
        await expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', '7 hakkın var');
        expect(hatalar).toEqual([]);
    });

    test('altı bölüm baştan sona oynanır; yıldız bulunduğu anda yazılır, lobide çiçek olur', async ({ context }) => {
        const { p, hatalar } = await lobiyeGir(context, { boy: [1366, 625], kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        const harf = [4, 5, 5, 4, 5, 6];
        await p.keyboard.press('Enter');
        for (let b = 0; b < 6; b++) {
            for (let deneme = 0; ; deneme++) {
                for (let k = 0; k < 2; k++) {
                    if (b) {
                        await p.waitForSelector('.kt-sakla');
                        await expect(p.locator('.word-box')).toHaveCount(harf[b]);
                        await p.locator('.kt-oneri').nth(k).click();
                        await p.keyboard.press('Enter');
                    }
                    await p.waitForSelector('.kt-saksilar');
                    await expect(p.locator('.mp-turn-badge')).toHaveText(`${b + 1}. bölüm · ${k + 1}/2`);
                    await expect(p.locator('.kt-saksilar .kt-saksi')).toHaveCount(harf[b]);
                    await kelimeyiBul(p);
                    const buldu = (await p.locator('.kt-kart-ust').first().innerText()).includes('tahminde buldun');
                    if (buldu) expect((await kaydi(p)).yildiz['b' + (b + 1)], 'bulunduğu anda kayıtta').toBeGreaterThanOrEqual(1);
                    await expect(p.locator('.kt-kart')).toHaveCount(b ? 2 : 1);
                    await expect(p.locator('.kt-kart .kt-anlam').first()).not.toBeEmpty();
                    if (!k) await p.locator('.kt-ana').click();
                }
                if ((await kaydi(p)).yildiz['b' + (b + 1)] || deneme > 1) break;
                await p.getByRole('button', { name: 'Bir daha dene' }).click();
            }
            const y = (await kaydi(p)).yildiz['b' + (b + 1)];
            expect(y, `${b + 1}. bölüm`).toBeGreaterThanOrEqual(1);
            await expect(p.locator('.kt-son .kt-yer > *')).toHaveCount(y);
            await expect(p.locator('.kt-ana')).toHaveText(b < 5 ? 'Sonraki bölüm' : 'Menü');
            await p.locator('.kt-ana').click();
        }
        await p.waitForSelector('.kt-lobi');
        const k = await kaydi(p);
        await expect(p.locator('.kt-bolum .kt-yer > *')).toHaveCount(Object.values(k.yildiz).reduce((a, b) => a + b, 0));
        expect(Object.keys(k.enAz).length, 'iki kelimesi de bulunan bölümde en az tahmin yazar').toBeGreaterThanOrEqual(4);
        expect(hatalar).toEqual([]);
    });

    test('sonuç çizgisi 6 saniyede geçer; ekrana dokunan bekletir, yeniden dokunan geçer', async ({ context }) => {
        const { p, hatalar } = await lobiyeGir(context, { boy: [390, 664], kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await kelimeyiBul(p);
        const t = Date.now();
        await expect(p.locator('.mp-turn-badge')).toContainText('2/2', { timeout: 9000 });
        expect(Date.now() - t).toBeGreaterThan(4500);
        await kelimeyiBul(p);
        await p.locator('.kt-son h2').click();
        await expect(p.locator('.kt-bekle')).toHaveText('Bekliyor. Geçmek için dokun.');
        await p.waitForTimeout(7000);
        await expect(p.locator('.kt-son'), 'bekletilen sonuç geçmez').toBeVisible();
        await p.locator('.kt-son h2').click();
        await expect(p.locator('.kt-son')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });

    test('Zıp çocuğun kelimesini arar; YANLIZ saklanamaz; çocuğun yazması Zıp’ı beklemez', async ({ context }) => {
        const { p, hatalar } = await lobiyeGir(context, { boy: [844, 390], kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        // Zıp'ın kelimesi listenin sonundan, çocuğunkini de ilk üçte bulmasın: denenen, sıranın hiç beklemediği
        await p.evaluate(() => { const M = window.KelimeTahminMotor, zip = M.zipTahmin; M.kelimeSec = () => window.SozcukBankasi.liste({ harf: 6 }).at(-1); M.zipTahmin = (g, n) => { const w = zip(g, n); return w === window.__sakli ? window.SozcukBankasi.liste({ harf: n }).map((r) => r.duz).find((x) => x !== w && !g.some((y) => y.tahmin === x)) : w; }; });
        await p.locator('.kt-bolum').nth(5).click();
        await klavye(p, 'yanlız');
        await p.keyboard.press('Enter');
        await expect(p.locator('.word-setup-status')).toHaveText('Bunu listemizde bulamadık, başka dene.');
        await expect(p.locator('.kt-saksilar')).toHaveCount(0);
        await p.locator('.kt-oneri').first().click();
        const sakli = (await p.locator('.word-box').allTextContents()).join('');
        await p.getByRole('button', { name: 'Sakla' }).click();
        await expect(p.locator('.kt-benim')).toHaveAttribute('aria-label', 'Senin kelimen: ' + sakli);
        await p.evaluate((s) => { window.__sakli = s; }, sakli);
        const L = await p.evaluate((s) => window.SozcukBankasi.liste({ harf: 6 }).map((r) => r.duz).filter((w) => w !== s).slice(0, 3), sakli);
        for (const w of L) { await klavye(p, w); await p.keyboard.press('Enter'); }       // ara vermeden
        await expect(p.locator('.kt-sira')).toHaveCount(3);
        await expect.poll(() => p.locator('.kt-gecmis .kt-gecmis-sira').count(), 'Zıp her tahmine bir tahminle karşılık verir').toBe(3);
        expect(hatalar).toEqual([]);
    });
});

test.describe('geniş sözcük listesi', () => {
    test.describe.configure({ timeout: 90000 });
    const HAZIR = { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 };
    const hak = (p, n) => expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', n + ' hakkın var');
    const sil = async (p, n) => { for (let i = 0; i < n; i++) await p.keyboard.press('Backspace'); };
    const enter = async (p, w) => { await klavye(p, w); await p.keyboard.press('Enter'); };

    test('yalnız lobi açılınca iner; listede olmayan tahmin hak yemez; EVLER saklanamaz ve nedeni doğrudur; bankada olmayan kelime saklanır, sonuçta boş satır yoktur', async ({ context }) => {
        const L = await listeAgi(context);
        let anaSayfada = null;
        const { p, hatalar } = await lobiyeGir(context, { boy: [390, 664], kayit: HAZIR, once: (q) => { q.on('domcontentloaded', () => { anaSayfada = L.istek.length; }); } });
        expect(anaSayfada, 'ana sayfa listeyi istemez').toBe(0);
        await listeIndi(p);
        expect([...L.istek].sort()).toEqual(['dict.js', 'suzgec.txt', 'words.txt', 'yaygin.txt']);
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await enter(p, 'kebi');
        await expect(p.locator('.kt-soz')).toHaveText('Bunu listemizde bulamadık, başka dene.');
        await hak(p, 8);
        await sil(p, 4);
        await enter(p, 'yuva');                                  // bankada yok, listede var
        await hak(p, 7);
        await p.getByRole('button', { name: 'Menü' }).click();
        await p.locator('.kt-bolum').nth(1).click();
        await p.waitForSelector('.kt-sakla');
        await enter(p, 'evler');
        await expect(p.locator('.word-setup-status')).toHaveText('Ekli kelime olmaz. Eksiz bir kelime dene.');
        await sil(p, 1);
        await expect(p.locator('.word-setup-status'), 'yazınca uyarı gider').toHaveText('');
        await sil(p, 4);
        await enter(p, 'melek');
        await expect(p.locator('.kt-benim')).toHaveAttribute('aria-label', 'Senin kelimen: MELEK');
        await kelimeyiBul(p);
        await p.locator('.kt-son h2').click();
        const kart = p.locator('.kt-kart').nth(1);
        await expect(kart.locator('b')).toHaveText('MELEK');
        await expect(kart.locator('.kt-anlam, .kt-cumle')).toHaveCount(0);
        expect(await p.locator('.kt-kartlar *').evaluateAll((E) => E.filter((e) => !e.textContent.trim()).length), 'boş satır yok').toBe(0);
        expect(L.istek.length, 'ikinci kez inmez').toBe(4);
        expect(hatalar).toEqual([]);
    });

    test('inmezse (404) oyun sürer, saklarken nedeni yazar; sonraki saklama ekranında yeniden denenir', async ({ context }) => {
        const L = await listeAgi(context);
        L.kapat();
        const { p, hatalar } = await lobiyeGir(context, { boy: [320, 568], kayit: HAZIR });
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await enter(p, 'kebi');                                  // bilinmiyor: tahmin sayılır
        await hak(p, 7);
        await p.getByRole('button', { name: 'Menü' }).click();
        await p.locator('.kt-bolum').nth(1).click();
        await p.waitForSelector('.kt-sakla');
        await enter(p, 'melek');
        await expect(p.locator('.word-setup-status')).toHaveText('Kelime listesi inmedi, önerilerden seç.');
        await expect(p.locator('.kt-oneri')).toHaveCount(3);
        L.ac();
        await p.getByRole('button', { name: 'Menü' }).click();
        await p.locator('.kt-bolum').nth(1).click();
        await p.waitForSelector('.kt-sakla');
        await listeIndi(p);
        await enter(p, 'melek');
        await expect(p.locator('.kt-benim')).toHaveAttribute('aria-label', 'Senin kelimen: MELEK');
        expect(hatalar).toEqual([]);
    });

    test('oyun sırasında inerse yazılan harfler, raf ve hak yerinde kalır; denetim o andan başlar', async ({ context }) => {
        const L = await listeAgi(context);
        L.tut();
        const { p, hatalar } = await lobiyeGir(context, { boy: [844, 390], kayit: HAZIR });
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await enter(p, 'kebi');
        await hak(p, 7);
        await klavye(p, 'ke');
        L.ac();
        await listeIndi(p);
        expect(await yazili(p)).toBe('KE');
        await expect(p.locator('.kt-sira')).toHaveCount(1);
        await enter(p, 'bu');
        await expect(p.locator('.kt-soz')).toHaveText('Bunu listemizde bulamadık, başka dene.');
        await hak(p, 7);
        await sil(p, 4);
        await kelimeyiBul(p);
        expect(hatalar).toEqual([]);
    });
});

test('kelime saklarken Menü lobiye döner, seçili bölüm odakta; uzun basınca menü açılmaz', async ({ context }) => {
    const { p, hatalar } = await lobiyeGir(context, { boy: [390, 664], kayit: { yildiz: { b1: 3 }, enAz: {}, mac: 0, gosterildi: 1 } });
    await p.keyboard.press('Enter');
    await p.waitForSelector('.kt-sakla');
    const engellendi = await p.evaluate(() => ['.kt-sakla', '.kt-saksi', '.kt-oneri', '.word-klavye'].map((q) => !document.querySelector(q).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))));
    expect(engellendi).toEqual([true, true, true, true]);
    await p.getByRole('button', { name: 'Menü' }).click();
    await expect(p.locator('.kt-lobi .kt-ziple')).toBeFocused();
    expect(hatalar).toEqual([]);
});

test.describe('dokunma', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 664 } });
    test('bir parmak ekranda dururken öteki yazar; her dokunuş bir harf', async ({ context, browserName }) => {
        const { p, hatalar } = await lobiyeGir(context, { kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        await p.locator('.kt-bolum').first().tap();
        await p.waitForSelector('.kt-saksilar');
        await p.waitForTimeout(500);
        const orta = async (h) => { const r = await p.locator(`[data-harf="${h}"]`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
        if (browserName === 'chromium') {
            const cdp = await context.newCDPSession(p), gonder = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
            const duran = { x: 200, y: 200, id: 1 };
            await gonder('touchStart', [duran]);
            for (const h of 'ELMA') { const q = { ...await orta(h), id: 2 }; await gonder('touchStart', [duran, q]); await gonder('touchEnd', [q]); }
            await gonder('touchEnd', []);
        } else for (const h of 'ELMA') { const q = await orta(h); await p.touchscreen.tap(q.x, q.y); }
        expect(await yazili(p)).toBe('ELMA');
        await p.locator('#mp-guess-btn').tap();
        await expect(p.locator('.kt-sira')).toHaveCount(1);
        await expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', '7 hakkın var');
        expect(hatalar).toEqual([]);
    });

    /** 1. bölüm, gizli kelimeler belli */
    const bolum = async (context, L) => {
        const o = await lobiyeGir(context, { kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        await o.p.evaluate((l) => { let i = 0; window.KelimeTahminMotor.kelimeSec = () => window.SozcukBankasi.bul(l[i++ % l.length]); }, L);
        return o;
    };
    const dokunYaz = async (p, w) => { for (const h of w) await p.locator(`[data-harf="${h}"]`).tap(); };
    const ipuclari = (p) => p.locator('.kt-saksilar .kt-saksi').evaluateAll((L) => L.map((s) => { const e = s.querySelector('.kt-ipucu'); return e.getClientRects().length ? e.textContent : ''; }));

    test('bulunan harf saksıda yazılmış gibi durmaz; eksik harfle "Gir" nedenini söyler', async ({ context }) => {
        const { p, hatalar } = await bolum(context, ['KEDİ']);
        await p.locator('.kt-bolum').first().tap();
        await p.waitForSelector('.kt-saksilar');
        const gir = p.locator('#mp-guess-btn'), soz = p.locator('.kt-soz'), harfler = () => p.locator('.kt-saksilar .kt-harf').allTextContents();
        for (const [k, s] of [['SERİ', 'E ve İ yerinde.'], ['KURT', 'K yerinde.']]) {
            await dokunYaz(p, k);
            await gir.tap();
            await gir.tap();                                                     // çift dokunan "Gir" ipucu cümlesini silmez
            await expect(soz).toHaveText(s);
        }
        await expect.poll(() => ipuclari(p)).toEqual(['K', 'E', '', 'İ']);
        expect(await harfler(), 'saksılar boş').toEqual(['', '', '', '']);
        await dokunYaz(p, 'D');
        expect(await harfler()).toEqual(['D', '', '', '']);
        expect(await ipuclari(p), 'K’nin yeri hâlâ yazar').toEqual(['K', 'E', '', 'İ']);
        const ortusen = await p.locator('.kt-saksilar .kt-saksi').first().evaluate((s) => s.querySelector('.kt-ipucu').getBoundingClientRect().bottom - s.querySelector('.kt-harf').getBoundingClientRect().top);
        expect(ortusen, 'etiket yazılan harfin üstüne binmez').toBeLessThanOrEqual(1);
        await p.locator('[data-harf="Sil"]').tap();
        await dokunYaz(p, 'KED');
        expect([await harfler(), await ipuclari(p)]).toEqual([['K', 'E', 'D', ''], ['', '', '', 'İ']]);
        await p.waitForTimeout(500);
        await gir.tap();
        await expect(soz).toHaveText('Bütün harfleri yaz.');
        await expect(p.locator('.kt-saksilar .kt-saksi').nth(3)).toHaveClass(/kt-salla/);
        await expect(p.locator('.kt-hak'), 'hak gitmez').toHaveAttribute('aria-label', '6 hakkın var');
        await expect(p.locator('.kt-sira')).toHaveCount(2);
        await dokunYaz(p, 'İ');
        await expect(soz, 'yazınca ipucu cümlesi geri gelir').toHaveText('K yerinde.');
        await gir.tap();
        await expect(p.locator('.kt-son h2')).toHaveText('Buldun!');
        expect(hatalar).toEqual([]);
    });

    test('çift dokunuşun ikincisi yeni ekrana geçmez; başka yere hemen dokunan çocuğun harfi yazılır', async ({ context }) => {
        const { p, hatalar } = await bolum(context, ['KEDİ', 'KAPI']);
        await p.locator('.kt-bolum').first().tap();
        await p.waitForSelector('.kt-saksilar');
        await p.locator('[data-harf="K"]').tap();                                // hemen
        expect(await yazili(p)).toBe('K');
        await dokunYaz(p, 'EDİ');
        await p.locator('#mp-guess-btn').tap();
        const son = p.locator('.kt-son');
        await expect(son).toBeVisible();
        await p.waitForTimeout(400);                                             // kart yerine otursun
        const r = await p.locator('.kt-ana').boundingBox(), x = r.x + r.width * 0.35, y = r.y + r.height / 2;
        const altinda = () => p.evaluate(([a, b]) => !!document.elementFromPoint(a, b).closest('[data-harf]'), [x, y]);
        await p.touchscreen.tap(x, y);
        await p.touchscreen.tap(x, y);
        await expect(p.locator('.mp-turn-badge')).toContainText('2/2');
        expect(await altinda(), 'eski düğmenin yerinde bir harf tuşu var').toBe(true);
        expect(await yazili(p)).toBe('');
        await p.waitForTimeout(600);
        await p.touchscreen.tap(x, y);
        expect((await yazili(p)).length, 'sonra aynı yer yazar').toBe(1);
        expect(hatalar).toEqual([]);
    });

    test('bir parmak ekranda dururken düğmeler de çalışır; duran parmağın kalkması dokunuş sayılmaz', async ({ context, browserName }) => {
        test.skip(browserName !== 'chromium', 'iki parmak yalnız CDP ile verilir');
        const { p, hatalar } = await bolum(context, ['KEDİ', 'KAPI']);
        const cdp = await context.newCDPSession(p), gonder = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints }), duran = { x: 6, y: 300, id: 1 };
        const orta = async (q) => { const r = await p.locator(q).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 2 }; };
        const oteki = async (q) => { const m = await orta(q); await gonder('touchStart', [duran, m]); await gonder('touchEnd', [m]); };
        await gonder('touchStart', [duran]);
        await oteki('.kt-ziple');
        await p.waitForSelector('.kt-saksilar');
        for (const h of 'KEDİ') await oteki(`[data-harf="${h}"]`);
        await oteki('#mp-guess-btn');
        await expect(p.locator('.kt-son')).toBeVisible();
        await p.waitForTimeout(400);
        await oteki('.kt-son h2');
        await expect(p.locator('.kt-bekle'), 'dokunan bekletir').toContainText('Bekliyor');
        await oteki('.kt-ana');
        await expect(p.locator('.mp-turn-badge')).toContainText('2/2');
        expect(await yazili(p)).toBe('');
        // Uzun duran ikinci parmak "Menü"nün üstündeyken kalkarsa basılmış sayılmaz
        const m = await orta('.kt-menu');
        await gonder('touchStart', [duran, m]);
        await p.waitForTimeout(1100);
        await gonder('touchEnd', [m]);
        await p.waitForTimeout(200);
        await expect(p.locator('.kt-saksilar')).toBeVisible();
        await oteki('.kt-menu');
        await expect(p.locator('.kt-lobi')).toBeVisible();
        await gonder('touchEnd', []);
        expect(hatalar).toEqual([]);
    });
});

test.describe('ekran', () => {
    test.describe.configure({ timeout: 180000 });

    for (const [w, h] of BOYLAR) {
        test(`${w}x${h}: 8 harf, sınırsız hak: 1-12. tahminde basılan her harf görünür, tuş yalnız yazma sırasını yeniler`, async ({ context }) => {
            const S = await ikiSayfa(context, SLUG, { width: w, height: h }), [A, B] = S;
            await B.p.emulateMedia({ reducedMotion: 'reduce' });
            await odaKur(A, B, 'oda', async (p) => { await p.locator('[data-name="wordLength"] .pill[data-value="8"]').click(); await p.locator('[data-name="maxTurns"] .pill').last().click(); });
            for (const [s, k] of [[A, 'MERDİVEN'], [B, 'ÇİKOLATA']]) { await s.p.waitForSelector('.word-setup'); for (const x of k) await s.p.locator(`[data-harf="${x}"]`).click(); await s.p.locator('.lobby-submit-btn').click(); }
            const p = A.p, L = await (async () => { await p.waitForSelector('.kt-saksilar'); return p.evaluate(() => window.SozcukBankasi.liste({ harf: 8 }).map((r) => r.duz).filter((x) => !['MERDİVEN', 'ÇİKOLATA'].includes(x)).slice(0, 12)); })();
            expect(L.length).toBe(12);
            await expect(p.locator('.kt-hak')).toHaveAttribute('aria-label', 'Hak sınırı yok');
            const siram = (s) => expect(s.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/, { timeout: 15000 });
            for (let i = 0; i < 12; i++) {
                await siram(A);
                await p.bringToFront();
                const o = await p.evaluate(async (kelime) => {
                    // Yazarken raf hiç değişmez; her harf kendi saksısında, ekranda ve üstü açık
                    const raf = document.querySelector('.kt-raf-ic'), kusur = [];
                    let degisti = 0;
                    const g = new MutationObserver((M) => { degisti += M.length; });
                    await new Promise((ok) => setTimeout(ok, 1500));                              // son sıra açılıp bitsin
                    g.observe(raf, { subtree: true, childList: true, characterData: true, attributes: true });
                    const H = [...kelime];
                    H.forEach((x, k) => {
                        document.querySelector(`[data-harf="${x}"]`).click();
                        const e = document.querySelectorAll('.kt-saksilar .kt-harf')[k], r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                        if (e.textContent !== x || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !e.closest('.kt-saksi').contains(t)) kusur.push(`${k + 1}. harf ${x}: ${e.textContent} ${Math.round(r.left)},${Math.round(r.top)}`);
                    });
                    await new Promise((ok) => setTimeout(ok, 30));
                    g.disconnect();
                    const son = document.querySelector('.kt-raf-ic').lastElementChild, R = document.querySelector('.kt-raf').getBoundingClientRect(), y = son && son.getBoundingClientRect();
                    // Rafta tam görünen her sıranın harfleri okunur: üstünü hiçbir şey örtmez
                    const gorunen = [...document.querySelectorAll('.kt-sira')].filter((r) => { const q = r.lastElementChild.lastElementChild.getBoundingClientRect(); return q.top >= R.top && q.bottom <= R.bottom + 1; });
                    const ortulu = gorunen.flatMap((r) => [...r.querySelectorAll('.kt-harf')].filter((e) => { const q = e.getBoundingClientRect(); return !e.closest('.kt-sira').contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height * 0.7)); }).map((e) => e.textContent));
                    return { ortulu, sira: gorunen.length, kusur, degisti, sonGorunur: !son || (y.top >= R.top - 1 && y.bottom <= R.bottom + 1), saksi: document.querySelector('.kt-saksilar .kt-saksi').getBoundingClientRect().width };
                }, L[i]);
                expect(o.kusur, `${i + 1}. tahmin`).toEqual([]);
                expect(o.ortulu, 'raftaki harflerin üstü açık').toEqual([]);
                expect(o.sira, 'rafta görünen sıra').toBeGreaterThanOrEqual(Math.min(i, h === 568 ? 2 : h === 390 ? 3 : 4));
                expect(o.degisti, 'tuş rafı yeniden çizmez').toBe(0);
                expect(o.sonGorunur, 'en yeni tahmin rafta görünür').toBe(true);
                expect(o.saksi).toBeGreaterThanOrEqual(w < 350 ? 34 : 26);
                await p.locator('#mp-guess-btn').click();
                await siram(B);
                await B.p.bringToFront();
                await klavye(B.p, L[(i + 5) % 12]);
                await B.p.keyboard.press('Enter');
            }
            expect(await kaydirma(p), 'ekran kaymaz').toEqual({ yan: 0, alan: 0, dikey: 0 });
            expect(S.flatMap((s) => s.hatalar)).toEqual([]);
        });

        test(`${w}x${h}: lobi, saklama, oyun ve sonuç ekrana sığar; düğmeler en az 44 px, yazı en az 14 px, emoji yok`, async ({ context }) => {
            const { p, hatalar } = await lobiyeGir(context, { boy: [w, h], kayit: { yildiz: { b1: 3, b2: 2 }, enAz: { b1: 7 }, mac: 24, gosterildi: 1 } });
            const bak = async (ad) => {
                await p.waitForTimeout(500);
                const o = await p.evaluate(() => {
                    const kok = document.querySelector('.kt'), alan = document.getElementById('game-area').getBoundingClientRect(), gorunur = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
                    const D = [...kok.querySelectorAll('button')].filter(gorunur).map((b) => [b.textContent.slice(0, 20), b.getBoundingClientRect()]);
                    const kucuk = [...kok.querySelectorAll('*')].filter((e) => gorunur(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13.99 && !e.closest('.kt-benim')).map((e) => e.className + ' ' + e.textContent.slice(0, 20) + ' ' + getComputedStyle(e).fontSize);
                    return {
                        kucukDugme: D.filter(([, r]) => r.width < 43.99 || r.height < 43.99).map(([m, r]) => `${m} ${Math.round(r.width)}x${Math.round(r.height)}`),
                        disari: D.filter(([, r]) => r.left < alan.left - 1 || r.right > alan.right + 1 || r.bottom > innerHeight + 1 || r.top < alan.top - 1).map(([m]) => m),
                        binen: D.flatMap(([m, r], i) => D.slice(i + 1).filter(([, q]) => Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1).map(([n]) => `${m} / ${n}`)),
                        kucuk, emoji: (kok.innerText.match(/\p{Extended_Pictographic}/gu) || []).filter((c) => !'↔✓'.includes(c)),
                    };
                });
                expect(o, ad).toEqual({ kucukDugme: [], disari: [], binen: [], kucuk: [], emoji: [] });
                expect((await kaydirma(p)).yan, ad).toBeLessThanOrEqual(0);
                expect((await kaydirma(p)).alan, ad).toBeLessThanOrEqual(0);
            };
            await bak('lobi');
            await expect(p.locator('.kt-balkon > *')).toHaveCount(24);
            await p.locator('.kt-bolum').nth(5).click();
            await p.waitForSelector('.kt-sakla');
            await bak('saklama');
            await p.locator('.kt-oneri').first().click();
            await p.keyboard.press('Enter');
            await p.waitForSelector('.kt-saksilar');
            await kelimeyiBul(p);
            await p.locator('.kt-son h2').click();          // beklesin
            await bak('kelime sonucu');
            await p.locator('.kt-ana').click();
            await p.locator('.kt-oneri').first().click();
            await p.keyboard.press('Enter');
            await p.waitForSelector('.kt-saksilar');
            await bak('oyun');
            await kelimeyiBul(p);
            await p.locator('.kt-son h2').click();
            await bak('bölüm sonucu');
            expect(hatalar).toEqual([]);
        });
    }

    test('resimler inmese de oynanır; istek yağmuru olmaz', async ({ context }) => {
        let istek = 0;
        const { p, hatalar } = await lobiyeGir(context, {
            boy: [390, 664], kayit: { yildiz: {}, enAz: {}, mac: 3, gosterildi: 1 },
            once: (q) => q.route('**/assets/images/oyun/**', (r) => { istek++; return r.abort(); }),
        });
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await kelimeyiBul(p);
        await expect(p.locator('.kt-kart b').first()).not.toBeEmpty();
        await p.locator('.kt-ana').click();
        await expect(p.locator('.kt-saksilar .kt-saksi')).toHaveCount(4);
        // Damlanın hata olayı ekran açıldıktan hemen sonra gelir: son durum beklenir
        await expect.poll(() => p.evaluate(() => ({ kirik: [...document.querySelectorAll('.kt img')].filter((i) => i.complete && !i.naturalWidth).length, hak: document.querySelector('.kt-hak').innerText.replace(/\s+/g, ' '), saksi: [...document.querySelectorAll('.kt-saksilar .kt-kil')].map((e) => getComputedStyle(e).backgroundColor) })), { message: 'kırık resim yok, boş saksı düz kil renginde' })
            .toEqual({ kirik: 0, hak: 'Hak 8', saksi: Array(4).fill('rgb(180, 85, 47)') });
        expect(istek, 'her dosya en çok birkaç kez istenir').toBeLessThan(40);
        expect(hatalar).toEqual([]);
    });

    test('hareketi azaltılmış cihazda çiçekler beklemeden açılır, süs kımıldamaz', async ({ browser, baseURL }) => {
        const c = await browser.newContext({ baseURL, reducedMotion: 'reduce', locale: 'tr-TR' });
        const { p, hatalar } = await lobiyeGir(c, { kayit: { yildiz: {}, enAz: {}, mac: 0, gosterildi: 1 } });
        await p.locator('.kt-bolum').first().click();
        await p.waitForSelector('.kt-saksilar');
        await klavye(p, 'elma');
        await p.keyboard.press('Enter');
        const o = await p.evaluate(() => ({ acik: document.querySelectorAll('.kt-sira [data-durum].kt-saksi').length, hareket: document.querySelector('.kt').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length }));
        expect(o).toEqual({ acik: 4, hareket: 0 });
        expect(hatalar).toEqual([]);
        await c.close();
    });
});

test.describe('arkadaşınla', () => {
    test.describe.configure({ timeout: 120000 });

    for (const [w, h] of [[320, 490], [320, 454], [568, 274], [390, 664]]) {
        test(`${w}x${h}: liste asılıyken saklamak en çok 4 sn bekletir, nedenini söyler, uyarı sığar; önerilen kelime gider`, async ({ context }) => {
            (await listeAgi(context)).tut();
            const S = await ikiSayfa(context, SLUG, { width: w, height: h }), [A, B] = S;
            await odaKur(A, B, 'oda');
            const p = A.p, durum = p.locator('.word-setup-status');
            await p.waitForSelector('.kt-sakla');
            for (const x of 'MELEK') await p.locator(`[data-harf="${x}"]`).click();
            const t = Date.now();
            await p.locator('.lobby-submit-btn').click();
            await expect(durum).toHaveText('Kelime listesi inmedi, önerilerden seç.');
            expect(Date.now() - t).toBeLessThan(6500);
            const o = await durum.evaluate((e) => { const r = e.getBoundingClientRect(), a = document.getElementById('game-area').getBoundingClientRect(); return { sigar: r.left >= a.left && r.right <= a.right && r.top >= a.top - 0.5 && r.bottom <= innerHeight && e.scrollWidth <= e.clientWidth + 1, binen: ['.word-boxes', '.word-gir', '.word-klavye', '.kt-oneriler'].filter((q) => { const t2 = document.querySelector('.kt-sakla ' + q).getBoundingClientRect(); return Math.min(r.right, t2.right) - Math.max(r.left, t2.left) > 1 && Math.min(r.bottom, t2.bottom) - Math.max(r.top, t2.top) > 1; }) }; });
            expect(o).toEqual({ sigar: true, binen: [] });
            await p.locator('.kt-oner').click();
            await p.locator('.kt-oneri').first().click();
            await p.locator('.lobby-submit-btn').click();
            await expect(durum).toHaveText(/kabul edildi/);
            expect(S.flatMap((s) => s.hatalar)).toEqual([]);
        });
    }

    for (const [w, h] of [[320, 490], [320, 454], [568, 274]]) {
        test(`${w}x${h}: kelime saklanınca haber başlığın yerine geçer, üstüne binmez`, async ({ context }) => {
            const S = await ikiSayfa(context, SLUG, { width: w, height: h }), [A, B] = S;
            await odaKur(A, B, 'oda');
            const p = A.p, baslik = p.locator('.kt-sakla h2'), durum = p.locator('.word-setup-status');
            await expect(baslik).toBeVisible();
            await p.locator('[data-harf="K"]').click();
            await p.locator('.lobby-submit-btn').click({ force: true });                    // eksik harf: düğme kapalı ama nedenini söyler
            await expect(durum).toHaveText('Bütün harfleri yaz.');
            await p.locator('[data-harf="Sil"]').click();
            await listeIndi(p);
            for (const [k, soz] of [['ORJİN', 'Bunu listemizde bulamadık, başka dene.'], ['EVLER', 'Ekli kelime olmaz. Eksiz bir kelime dene.'], ['KALEM', /kabul edildi/]]) {
                for (const x of k) await p.locator(`[data-harf="${x}"]`).click();
                await p.locator('.lobby-submit-btn').click();
                await expect(durum).toHaveText(soz);
                await expect(baslik, k).toBeHidden();
                const o = await durum.evaluate((e) => { const r = e.getBoundingClientRect(), a = document.getElementById('game-area').getBoundingClientRect(); return { sigar: r.left >= a.left && r.right <= a.right && r.top >= a.top - 0.5 && e.scrollWidth <= e.clientWidth + 1, binen: ['.word-boxes', '.word-gir', '.word-klavye'].filter((q) => { const t = document.querySelector('.kt-sakla ' + q).getBoundingClientRect(); return Math.min(r.right, t.right) - Math.max(r.left, t.left) > 1 && Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top) > 1; }) }; });
                expect(o, k).toEqual({ sigar: true, binen: [] });
                for (let i = 0; i < 5 && k !== 'KALEM'; i++) await p.locator('[data-harf="Sil"]').click();
            }
            expect(S.flatMap((s) => s.hatalar)).toEqual([]);
        });
    }

    test('maç iki ekranda biter; kelimeler, anlam ve çiçek görünür; sonuç kendiliğinden geçmez', async ({ context }) => {
        const S = await ikiSayfa(context, SLUG), [A, B] = S;
        B.ad = '<b>Bora</b>';
        await odaKur(A, B, 'oda');
        for (const [s, k] of [[A, 'KALEM'], [B, 'KİTAP']]) { await s.p.waitForSelector('.word-setup'); await s.p.bringToFront(); await klavye(s.p, k); await s.p.keyboard.press('Enter'); }
        for (const s of S) await s.p.waitForSelector('.kt-saksilar');
        await expect(A.p.locator('.kt-ad'), 'ad yazı olarak görünür').toContainText('Bora');
        expect(await A.p.locator('.kt-ad b, .kt-soz b').count()).toBe(0);
        const tahmin = async (s, k) => { await expect(s.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/, { timeout: 15000 }); await s.p.bringToFront(); await klavye(s.p, k); await s.p.keyboard.press('Enter'); };
        // Sıra ondayken de yazılır; yalnız "Gir" kapalıdır
        await B.p.bringToFront(); await klavye(B.p, 'melek'); expect(await yazili(B.p)).toBe('MELEK');
        await expect(B.p.locator('#mp-guess-btn')).toHaveAttribute('aria-disabled', 'true');
        for (let i = 0; i < 5; i++) await B.p.keyboard.press('Backspace');
        await tahmin(A, 'kapak');
        await tahmin(B, 'balık');
        await expect(B.p.locator('.kt-sira .kt-saksi').nth(4)).toHaveAttribute('data-durum', 'baska');
        await expect(A.p.locator('.kt-benim [data-durum=baska]').first(), 'rakibin bulduğu harf kendi saksımda açar').toBeVisible();
        await expect(A.p.locator('.kt-gecmis'), 'rakibin yazdığı harf okunmaz').toHaveText('');
        await tahmin(A, 'kitap');
        await expect(B.p.locator('.kt-soz')).toContainText('Son bir hakkın var!');
        await tahmin(B, 'kalem');
        for (const s of S) { await expect(s.p.locator('.mp-game-over')).toContainText('İkiniz de buldunuz!', { timeout: 15000 }); for (const k of ['KALEM', 'KİTAP']) await expect(s.p.locator('.kt-kartlar')).toContainText(k); expect((await kaydi(s.p)).mac).toBeGreaterThanOrEqual(1); }
        await expect(A.p.locator('.kt-kart .kt-anlam')).toHaveCount(2);
        await A.p.waitForTimeout(7500);
        await expect(A.p.locator('#mp-play-again')).toBeVisible();
        await expect(A.p.locator('.kt-cizgi')).toHaveCount(0);
        await A.p.locator('#mp-play-again').click();
        await expect(A.p.locator('.kt-lobi')).toBeVisible();
        expect(S.flatMap((s) => s.hatalar)).toEqual([]);
    });

    test('rakip 45 saniye düşünürse çıkma düğmesi gelir; çıkan ana sayfaya döner', async ({ context }) => {
        const S = await ikiSayfa(context, SLUG), [A, B] = S;
        await odaKur(A, B, 'oda');
        await B.p.clock.install();
        for (const [s, k] of [[A, 'KALEM'], [B, 'KİTAP']]) { await s.p.waitForSelector('.word-setup'); for (const x of k) await s.p.locator(`[data-harf="${x}"]`).click(); await s.p.locator('.lobby-submit-btn').click(); }
        await expect(B.p.locator('.mp-turn-badge')).toHaveText('Sıra onda');
        await expect(B.p.locator('.kt-cik')).toBeHidden();
        await B.p.clock.fastForward(46000);
        await expect(B.p.locator('.kt-soz')).toHaveText('Ada düşünüyor… İstersen çıkabilirsin.');
        await B.p.locator('.kt-cik').click();
        await expect(B.p.locator('#hub')).toBeVisible();
        await expect(A.p.locator('.lobby-error-toast')).toContainText('ayrıldı');
        expect(S.flatMap((s) => s.hatalar)).toEqual([]);
    });

    test('eski sürümdeki rakibin listesiz kelimesi ekrana girmez; anlamı olmayan kelimede satır çizilmez', async ({ browser, baseURL }) => {
        const D = ['js/multiplayer.js', 'js/lobby.js', 'js/games/kelime-tahmin.js', 'js/games/harf-tahmin.js'];
        test.skip(eski(D[0]) === null, 'eski sürüm git geçmişinde yok');
        const sunucu = new SahteSunucu();
        const tarayici = (eskiMi) => ({ async newContext(o) { const c = await browser.newContext(o); await c.addInitScript(sahteBanka, { genis: true }); if (eskiMi) for (const y of D) await c.route((u) => u.pathname === '/' + y, (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: eski(y) })); return c; } });
        const A = await cihaz(tarayici(false), sunucu, SLUG, 'Ada', { baseURL }), B = await cihaz(tarayici(true), sunucu, SLUG, 'Bora', { baseURL });
        const yaz = async (s, k) => { for (const h of k) await s.p.locator(`[data-harf="${h}"], .kb-key[data-key="${h}"]`).first().click(); };
        await A.p.locator('.lobby-btn-create').first().click();
        await A.p.locator('[data-name="maxTurns"] .pill[data-value="5"]').click();
        await A.p.locator('.lobby-submit-btn').click();
        await A.p.waitForSelector('.lobby-code');
        const oda = await A.p.locator('.lobby-code').textContent();
        await expect.poll(() => sunucu.al(`lobbies/${oda}/presence/host`)).toBe(true);
        await B.p.locator('.lobby-btn-join').first().click();
        await B.p.locator(`.lobby-join-btn[data-id="${oda}"]`).click();
        for (const [s, k] of [[A, 'KALEM'], [B, 'ĞĞĞĞJ']]) { await s.p.waitForSelector('.word-setup'); await yaz(s, k); await s.p.locator('.word-setup .lobby-submit-btn').click(); }
        const tahmin = async (s, k) => { await expect(s.p.locator('.mp-turn-badge')).toHaveClass(/your-turn/, { timeout: 15000 }); await yaz(s, k); await s.p.locator('#mp-guess-btn, [data-harf="Gir"]').first().click(); };
        await tahmin(A, 'BALIK');
        await tahmin(B, 'KALEM');
        for (const [s, m] of [[A, 'İyi oyundu!'], [B, 'Kazandın']]) await expect(s.p.locator('.mp-game-over')).toContainText(m, { timeout: 15000 });
        await expect(A.p.locator('.kt-kart').first()).toContainText('•••••');
        await expect(A.p.locator('.kt-kart').first().locator('.kt-anlam, .kt-cumle')).toHaveCount(0);
        expect(await A.p.locator('#game-area').innerHTML()).not.toContain('ĞĞ');
        expect([...A.hatalar, ...B.hatalar]).toEqual([]);
        await kapatHepsi([A, B]);
    });

    test('öteki çevrim içi oyunların lobisi eskisiyle aynı; Kelime Tahmin’in giysisi onlara bulaşmaz', async ({ browser, baseURL }) => {
        const eskiLobi = eski('js/lobby.js');
        test.skip(eskiLobi === null, 'eski sürüm git geçmişinde yok');
        const L = katalog.filter((g) => g.online && g.active !== false && !['kelime-tahmin', 'harf-tahmin'].includes(g.slug)).map((g) => g.slug);
        const oku = async (govde) => {
            const c = await browser.newContext({ baseURL, locale: 'tr-TR' });
            await disariKapali(c);
            await seedGuest(c, katalog.flatMap((g) => [g.slug, 'mp:' + g.slug]));
            await c.addInitScript(fakeFirebaseScript());
            if (govde) await c.route((u) => u.pathname === '/js/lobby.js', (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: govde }));
            const p = await c.newPage(), cikti = {};
            await p.goto('/');
            if (!govde) { await karttan(p, SLUG); await p.waitForSelector('.kt-lobi'); await p.locator('.lobby-back-btn').click(); }
            for (const s of L) {
                await p.locator(`.game-card[data-online][data-game="${s}"]`).first().evaluate((e) => e.click());
                const var1 = await p.waitForSelector('.lobby-main', { timeout: 4000 }).catch(() => null);
                cikti[s] = var1 ? await p.locator('.lobby-main').evaluate((e) => e.outerHTML.replace(/ style="[^"]*"/g, '')) : 'lobisiz';
                await p.goto('/');
            }
            await c.close();
            return cikti;
        };
        const [yeni, once] = [await oku(null), await oku(eskiLobi)];
        expect(Object.values(yeni).filter((h) => h !== 'lobisiz').length).toBeGreaterThanOrEqual(4);
        expect(yeni).toEqual(once);
    });
});
