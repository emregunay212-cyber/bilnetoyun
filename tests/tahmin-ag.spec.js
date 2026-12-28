/* ============================================
   Kelime Tahmin ve Harf Tahmin'in ortak çevrim içi temeli, iki ayrı cihazla (gerçek Firebase SDK'sı, sahte sunucu)
   --------------------------------------------
   Kuralların ve olayların tamamı tarayıcısız denenir (tests/tahmin-ag-motor.mjs); burada çocuğun gördüğü ekran vardır:
   listesiz sözcük rakibe gitmez, kısa kopmada harf yitmez, kazanan iki ekranda aynıdır, çıkan rakibin saati yeni oyunu kapatmaz,
   sekmesi açık kalmış eski sürümle iki yönde de maç biter (tests/helpers/eski-surum.js), geniş listeden saklanan sözcükle de.
   Çalıştırma: npx playwright test tests/tahmin-ag.spec.js
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { cihaz, kapatHepsi } = require('./helpers/iki-cihaz');
const { SahteSunucu } = require('./helpers/sahte-sunucu');
const { sahteBanka } = require('./helpers/sahte-banka');
const { eski } = require('./helpers/eski-surum');
const { listeAgi, listeIndi } = require('./helpers/genis-liste');

test.describe.configure({ timeout: 120000 });

const ESKI_DOSYALAR = ['js/multiplayer.js', 'js/lobby.js', 'js/games/kelime-tahmin.js', 'js/games/harf-tahmin.js'];
/** Bağlam açılırken sözcük bankası kurulur; eskiMi: ağ, lobi ve oyun dosyaları yayındaki eski sürümden gelir */
const tarayici = (browser, eskiMi, listesiz) => ({
    async newContext(o) {
        const c = await browser.newContext(o);
        if (listesiz) (await listeAgi(c)).kapat();
        await c.addInitScript(sahteBanka, { genis: true });
        if (eskiMi) for (const y of ESKI_DOSYALAR) await c.route((u) => u.pathname === '/' + y, (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: eski(y) }));
        return c;
    },
});
async function iki(browser, baseURL, slug, { eskiA = false, eskiB = false, listesizB = false } = {}) {
    const sunucu = new SahteSunucu();
    return { sunucu, A: await cihaz(tarayici(browser, eskiA), sunucu, slug, 'Ada', { baseURL }), B: await cihaz(tarayici(browser, eskiB, listesizB), sunucu, slug, 'Bora', { baseURL }) };
}

// Harf klavyesi: bugünkü (.kb-key) ve ortak (js/harf-klavyesi.js, data-harf)
const tus = (s, h) => s.p.locator(`[data-harf="${h}"], .kb-key[data-key="${h}"]`).first();
const yazHarf = async (s, k) => { for (const h of k) await tus(s, h).click(); };
const gonder = (s) => s.p.locator('.word-setup .lobby-submit-btn').click();
const sirada = (s) => expect(s.p.locator('.mp-turn-badge'), `${s.ad} sırada`).toHaveClass(/your-turn/, { timeout: 15000 });
const tahmin = async (s, k) => { await sirada(s); await yazHarf(s, k); await s.p.locator('#mp-guess-btn, [data-harf="Gir"]').first().click(); };
const harf = async (s, h) => { await sirada(s); await tus(s, h).click(); };
const sonuc = (s, y) => expect(s.p.locator('.mp-game-over'), `${s.ad} sonucu`).toContainText(y, { timeout: 15000 });
// Harf Tahmin'de yalnız YANAN ampulün harfi sayılır (kendi tabelanın harfleri sönükken de okunur); sönük: ·
const satir = (s, q) => s.p.locator(q).evaluate((e) => [...e.children].map((k) => (k.matches('.it-ampul:not(.yanik)') ? '·' : k.textContent.trim())).join(''));
const hatasiz = (S) => expect(S.flatMap((s) => s.hatalar), 'JS hatası yok').toEqual([]);

/** Ada kurar, Bora katılır, ikisi de kelimesini yazar. Döner: oda kodu */
async function mac(sunucu, A, B, kA, kB, tur = 10) {
    await A.p.locator('.lobby-btn-create').first().click();
    for (const [ad, d] of [['wordLength', kA.length], ['maxTurns', tur]]) await A.p.locator(`[data-name="${ad}"] .pill[data-value="${d}"]`).click();
    await A.p.locator('.lobby-submit-btn').click();
    await A.p.waitForSelector('.lobby-code');
    const oda = await A.p.locator('.lobby-code').textContent();
    await expect.poll(() => sunucu.al(`lobbies/${oda}/presence/host`)).toBe(true);
    await B.p.locator('.lobby-btn-join').first().click();
    await B.p.locator(`.lobby-join-btn[data-id="${oda}"]`).click();
    for (const [s, k] of [[A, kA], [B, kB]]) { await s.p.waitForSelector('.word-setup'); await yazHarf(s, k); await gonder(s); }
    for (const s of [A, B]) await expect(s.p.locator('.mp-game')).toBeVisible({ timeout: 15000 });
    return oda;
}

test('listede olmayan sözcük sunucuya hiç gitmez; çocuk nedenini okur, yeniden yazar', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await iki(browser, baseURL, 'kelime-tahmin');
    await A.p.locator('.lobby-btn-quick').click();
    await A.p.waitForSelector('.lobby-code');
    await B.p.locator('.lobby-btn-quick').click();
    await A.p.waitForSelector('.word-setup');
    await yazHarf(A, 'ĞĞĞĞĞ');
    await gonder(A);
    await expect(A.p.locator('.word-setup-status')).toContainText('listemizde bulamadık');
    for (let i = 0; i < 5; i++) await A.p.locator('[data-harf="Sil"], .kb-key[data-key="⌫"]').first().click();
    await yazHarf(A, 'KALEM');
    await gonder(A);
    await expect(A.p.locator('.word-setup-status')).toContainText('kabul edildi');
    expect(JSON.stringify(sunucu.gunluk)).not.toContain('ĞĞĞ');
    expect(JSON.stringify(sunucu.gunluk)).toContain('KALEM');
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('harf-tahmin: ağı kısa kopan çocuk dönünce rakibinin açtığı iki harfin ikisini de görür', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin');
    const oda = await mac(sunucu, A, B, 'KİTAP', 'KALEM');
    await harf(A, 'Z');
    await sirada(B);
    A.hat.kes();
    await harf(B, 'K');
    await expect(B.p.locator('#my-reveal')).toContainText('K');
    await harf(B, 'A');
    await expect.poll(() => Object.keys(sunucu.al(`lobbies/${oda}/guestGuesses`) || {}).length).toBe(2);
    A.hat.ac();
    await expect.poll(() => satir(A, '#op-reveal'), { timeout: 20000 }).toBe('K··A·');
    await harf(B, 'Z');
    await sirada(A);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('harf-tahmin: ağ yokken basılan harfler yitmez, bağlantı gelince rakibe ulaşır', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin');
    const oda = await mac(sunucu, A, B, 'KİTAP', 'KALEM');
    await harf(A, 'Z');
    await sirada(B);
    B.hat.kes();
    for (const h of 'KA') { await harf(B, h); await expect(B.p.locator('#my-reveal')).toContainText(h); }
    expect(sunucu.al(`lobbies/${oda}/guestGuesses`)).toBe(null);
    B.hat.ac();
    await expect.poll(() => satir(A, '#op-reveal'), { timeout: 20000 }).toBe('K··A·');
    await harf(B, 'Z');
    await sirada(A);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('harf-tahmin: ilk harfini son hakkında bulan kazanır, iki ekran da aynısını yazar (3 harf, 5 hak)', async ({ browser, baseURL }) => {
    const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin');
    await mac(sunucu, A, B, 'KAR', 'BAL', 5);
    for (const h of 'ZÜÖŞ') { await harf(A, h); await harf(B, h); }
    await harf(A, 'V');
    await harf(B, 'K');
    // Yeni kuralda doğru harf hak yemez: Bora sürdürür, son yanlışında sayılır. Eski kod burada "Berabere" yazıyordu
    await harf(B, 'V');
    await sonuc(A, 'Bora önde bitirdi!');
    await sonuc(B, 'Kazandın');
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

for (const slug of ['kelime-tahmin', 'harf-tahmin']) {
    test(`${slug}: rakibi çıkan çocuk hemen başka oyuna girerse oradan atılmaz`, async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await iki(browser, baseURL, slug);
        await mac(sunucu, A, B, 'KALEM', 'KİTAP');
        await B.p.locator('#game-home').click();
        await expect(A.p.locator('.lobby-error-toast')).toContainText('ayrıldı');
        await A.p.locator('#game-home').click();
        await expect(A.p.locator('#hub')).toBeVisible();
        await A.p.locator(`.game-card[data-online][data-game="${slug}"]`).first().evaluate((e) => e.click());
        await expect(A.p.locator('.lobby-main')).toBeVisible();
        await A.p.waitForTimeout(4000);      // eski saat 3 saniyelikti
        await expect(A.p.locator('.lobby-main')).toBeVisible();
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });
}

// MELEK bankada yok, yalnız geniş listede var: rakibin sürümü eski de olsa, listesi inmemiş de olsa maç doğru biter
const bosSatir = (s) => s.p.locator('.kt-kartlar *, .it-anlamlar *').evaluateAll((E) => E.filter((e) => !e.textContent.trim()).length);
for (const [ad, ayar] of [['rakibin listesi inmemiş', { listesizB: true }], ['rakip eski sürümde', { eskiB: true }]]) {
    test(`kelime-tahmin, geniş listeden kelime, ${ad}: ikisi de bulur, berabere biter; anlamı olmayan kelime boş satır bırakmaz`, async ({ browser, baseURL }) => {
        test.skip(!!ayar.eskiB && eski(ESKI_DOSYALAR[0]) === null, 'eski sürüm git geçmişinde yok');
        const { sunucu, A, B } = await iki(browser, baseURL, 'kelime-tahmin', ayar);
        await listeIndi(A.p);
        await mac(sunucu, A, B, 'MELEK', 'KALEM');
        await tahmin(A, 'YELEK');
        await tahmin(B, 'BALIK');
        if (ayar.listesizB) await expect(B.p.locator('.kt-gecmis'), 'rakibin yazdığı okunmaz').not.toContainText('YELEK');
        await tahmin(A, 'KALEM');
        await tahmin(B, 'MELEK');
        await sonuc(A, 'KALEM'); await sonuc(A, 'MELEK');
        await sonuc(B, 'KALEM'); await sonuc(B, ayar.listesizB ? '•••••' : 'MELEK');
        for (const s of [A, B]) await expect(s.p.locator('.mp-game-over')).toHaveClass(/draw/);
        expect(await bosSatir(A)).toBe(0);
        await expect(A.p.locator('.kt-kart').filter({ hasText: 'MELEK' }).locator('.kt-anlam, .kt-cumle')).toHaveCount(0);
        if (ayar.listesizB) expect(await bosSatir(B)).toBe(0);
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test(`harf-tahmin, geniş listeden kelime, ${ad}: bulan kazanır, iki ekran aynı sonucu yazar; boş satır yok`, async ({ browser, baseURL }) => {
        test.skip(!!ayar.eskiB && eski(ESKI_DOSYALAR[0]) === null, 'eski sürüm git geçmişinde yok');
        const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin', ayar);
        await listeIndi(A.p);
        await mac(sunucu, A, B, 'MELEK', 'KALEM');
        await harf(A, 'Z');
        await harf(B, 'E');
        if (ayar.listesizB) await expect.poll(() => satir(B, '#my-reveal')).toBe('·•·•·');
        await expect.poll(() => satir(A, '#op-reveal')).toBe('·E·E·');
        for (const h of 'MLK') await harf(B, h);
        await sonuc(A, 'Bora önce yaktı');
        await sonuc(B, 'Kazandın');
        await sonuc(A, 'MELEK');
        await sonuc(B, ayar.listesizB ? '•••••' : 'MELEK');
        expect(await bosSatir(A)).toBe(0);
        if (ayar.listesizB) { expect(await bosSatir(B)).toBe(0); await expect(B.p.locator('.it-anlamlar dd'), 'yalnız KALEM’in anlamı').toHaveCount(1); }
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });
}

test.describe('eski sürümü açık kalmış çocukla', () => {
    test.skip(() => eski(ESKI_DOSYALAR[0]) === null, 'eski sürüm git geçmişinde yok');

    test('kelime-tahmin: yeni kurucu önce bulur, eski katılan son hakkını oynar', async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await iki(browser, baseURL, 'kelime-tahmin', { eskiB: true });
        await mac(sunucu, A, B, 'KALEM', 'KİTAP');
        await tahmin(A, 'BALIK');
        await tahmin(B, 'BALIK');
        await tahmin(A, 'KİTAP');
        await tahmin(B, 'ARABA');
        await sonuc(A, 'Kazandın');
        await sonuc(B, 'Kaybettin');
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test('kelime-tahmin: eski kurucu, yeni katılan', async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await iki(browser, baseURL, 'kelime-tahmin', { eskiA: true });
        await mac(sunucu, A, B, 'KALEM', 'KİTAP');
        await tahmin(A, 'BALIK');
        await tahmin(B, 'KALEM');
        await sonuc(A, 'Kaybettin');
        await sonuc(B, 'Kazandın');
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test('harf-tahmin: yeni kurucu, eski katılan: eski kural geçer; eskinin listesiz sözcüğü ekrana yazılmaz', async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin', { eskiB: true });
        await mac(sunucu, A, B, 'KALEM', 'ĞĞĞĞJ');
        await harf(A, 'Z');
        await harf(B, 'Z');
        await harf(A, 'Ğ');
        await expect.poll(() => satir(A, '#my-reveal')).toBe('••••·');
        await harf(A, 'J');
        await sonuc(A, 'Kazandın');
        await sonuc(B, 'Kaybettin');
        await expect(A.p.locator('.mp-game-over')).toContainText('•••••');
        expect(await A.p.locator('#game-area').innerHTML()).not.toContain('ĞĞ');
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });

    test('harf-tahmin: eski kurucu, yeni katılan', async ({ browser, baseURL }) => {
        const { sunucu, A, B } = await iki(browser, baseURL, 'harf-tahmin', { eskiA: true });
        await mac(sunucu, A, B, 'KALEM', 'KİTAP');
        await harf(A, 'Z');
        for (const h of 'KALEM') { await harf(B, h); await expect(B.p.locator('#my-reveal')).toContainText(h); }
        await sonuc(A, 'Kaybettin');
        await sonuc(B, 'Kazandın');
        hatasiz([A, B]);
        await kapatHepsi([A, B]);
    });
});
