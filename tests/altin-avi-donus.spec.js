/* ============================================
   Altın Avı: yarış sürerken sayfası yenilenen kaptan aynı yarışa döner (js/games/altin-avi.js "YARIŞA DÖNÜŞ")
   --------------------------------------------
   İki ayrı cihaz, gerçek Firebase SDK'sı, kuralları uygulayan sahte sunucu (helpers/iki-cihaz.js). Dönüş yalnız bu sekmenin
   sessionStorage'ında duran kayıtla olur: oda verisine yeni yol ya da alan yazılmaz, kural dosyası değişmez.
   Çalıştırma: npx playwright test tests/altin-avi-donus.spec.js
   ============================================ */
'use strict';

const { test, expect } = require('@playwright/test');
const { ikiCihaz, ac, kapatHepsi } = require('./helpers/iki-cihaz');

test.describe.configure({ timeout: 120000 });

const ALANLAR = ['answered', 'correct', 'gold', 'id', 'joinedAt', 'name', 'online'];
const dugme = (s, ad) => s.p.getByRole('button', { name: ad, exact: true });
const oda = (sunucu, kod) => sunucu.al('rooms/altin-avi/' + kod);
const ben = (sunucu, kod, ad) => Object.values((oda(sunucu, kod) || {}).players || {}).find((p) => p.name === ad);
const hatasiz = (S) => expect(S.flatMap((s) => s.hatalar), 'JS hatası yok').toEqual([]);

// Ada (öğretmen) odayı kurar, Bora kodla katılır, yarış başlar
async function yaris(browser, baseURL) {
    const { sunucu, A, B } = await ikiCihaz(browser, 'altin-avi', { baseURL });
    await dugme(A, 'Oda aç').click();
    await dugme(A, 'Odayı kur').click();
    await expect(A.p.locator('#aa-start-btn')).toBeVisible();
    const kod = (await A.p.locator('#aa-code-value').textContent()).trim();
    await dugme(B, 'Kodla katıl').click();
    await B.p.locator('#aa-code-input').fill(kod);
    await dugme(B, 'Katıl').click();
    await expect(A.p.locator('.aa-player-chip')).toHaveCount(2);
    await dugme(A, 'Yarışı başlat').click();
    for (const s of [A, B]) await expect(s.p.locator('.aa-question-card')).toBeVisible();
    return { sunucu, A, B, kod };
}
const soru = (s) => s.p.locator('.aa-question-text').textContent();
async function cevapla(s, dogru) {
    await s.p.waitForFunction(() => { const b = document.querySelector('.aa-option-btn'); return b && !b.disabled; });
    await s.p.evaluate((d) => [...document.querySelectorAll('.aa-option-btn')].find((b) => !!b.dogruMu === d).click(), dogru);
}
async function sandikAc(s) {
    await s.p.locator('.aa-chest-box').first().click();
    await expect(s.p.locator('.aa-continue-btn, .aa-target-box').first()).toBeVisible();
    if (await s.p.locator('.aa-target-box').count()) await s.p.locator('.aa-target-box').first().click();
    await s.p.locator('.aa-continue-btn').click();
}
async function yenile(s, sunucu, kod) {
    await s.p.reload();
    await expect.poll(() => ben(sunucu, kod, s.ad), 'sunucu yenilenen kaptanı düşürür').toBeUndefined();
    await ac(s);
}
const yarista = (s) => expect(s.p.locator('.aa-question-card'), s.ad + ' yarışta').toBeVisible({ timeout: 20000 });

test('sayfası yenilenen öğrenci aynı yarışa altını ve doğru sayısıyla döner; iki cihaz aynı kürsüyü görür', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL);
    await cevapla(B, true);
    await sandikAc(B);
    await expect.poll(() => ben(sunucu, kod, 'Bora').correct).toBe(1);
    const once = ben(sunucu, kod, 'Bora'), sirada = await soru(B);
    await yenile(B, sunucu, kod);
    await expect(B.p.locator('.aa-entry-card')).toContainText('Yarışın sürüyor');
    await dugme(B, 'Yarışa dön').click();
    await yarista(B);
    await expect.poll(() => ben(sunucu, kod, 'Bora')).toEqual(once);                    // aynı kimlik, altın, doğru, giriş anı
    expect(Object.keys(ben(sunucu, kod, 'Bora')).sort(), 'odaya yeni alan yazılmaz').toEqual(ALANLAR);
    await expect(B.p.locator('#aa-my-gold')).toHaveText(String(once.gold));
    await expect(B.p.locator('#aa-my-stats')).toHaveText('1 / 1');
    expect(await soru(B), 'kaldığı sorudan sürer').toBe(sirada);
    await expect(A.p.locator('.aa-lb-row')).toHaveCount(2);
    await cevapla(B, true);
    await expect.poll(() => ben(sunucu, kod, 'Bora').correct).toBe(2);
    await dugme(A, 'Yarışı bitir').click();
    await A.p.locator('.aa-onay-evet').click();
    for (const s of [A, B]) await expect(s.p.locator('.aa-podium-slot')).toHaveCount(2);
    const kursu = (s) => s.p.locator('.aa-podium-slot').allInnerTexts();
    await expect.poll(async () => JSON.stringify(await kursu(A)) === JSON.stringify(await kursu(B)), 'aynı kürsü').toBe(true);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('sayfası yenilenen öğretmen odanın sahibi olarak döner ve yarışı bitirebilir', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL), sahip = oda(sunucu, kod).hostId;
    await yenile(A, sunucu, kod);
    await expect.poll(() => oda(sunucu, kod).hostId, 'o yokken oda sahipsiz kalmaz').not.toBe(sahip);
    await dugme(A, 'Yarışa dön').click();
    await yarista(A);
    expect(oda(sunucu, kod).hostId).toBe(sahip);
    await dugme(A, 'Yarışı bitir').click();
    await A.p.locator('.aa-onay-evet').click();
    for (const s of [A, B]) await expect(s.p.locator('.aa-podium-slot')).toHaveCount(2);
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('yanlışın beklemesi ve cevabı görülen soru yenilemeyle atlatılmaz: sıradaki soru gelir', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL), gorulen = await soru(B);
    await cevapla(B, false);
    await expect.poll(() => ben(sunucu, kod, 'Bora').answered).toBe(1);
    await yenile(B, sunucu, kod);
    await dugme(B, 'Yarışa dön').click();
    await yarista(B);
    expect(await soru(B)).not.toBe(gorulen);
    await expect(B.p.locator('#aa-my-stats')).toHaveText('0 / 1');
    await kapatHepsi([A, B]);
});

test('kendi isteğiyle ayrılana dönüş önerilmez', async ({ browser, baseURL }) => {
    const { A, B } = await yaris(browser, baseURL);
    await B.p.locator('.aa-leave-btn').click();
    await B.p.locator('.aa-onay-evet').click();
    await expect(B.p.locator('#hub')).toBeVisible();
    await ac(B);
    await expect(dugme(B, 'Kodla katıl')).toBeVisible();
    await expect(dugme(B, 'Yarışa dön')).toHaveCount(0);
    await kapatHepsi([A, B]);
});

test('o yokken biten yarışa dönmek isteyen öğrenir; biten odaya bir şey yazılmaz', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL);
    await yenile(B, sunucu, kod);
    await expect(dugme(B, 'Yarışa dön')).toBeVisible();
    await dugme(A, 'Yarışı bitir').click();
    await A.p.locator('.aa-onay-evet').click();
    await expect.poll(() => oda(sunucu, kod).state).toBe('FINISHED');
    await dugme(B, 'Yarışa dön').click();
    await expect(B.p.locator('.aa-toast')).toHaveText(/O yarış bitti/);
    await expect(dugme(B, 'Kodla katıl')).toBeVisible();
    expect(ben(sunucu, kod, 'Bora')).toBeUndefined();
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});

test('dönüş ekranında "Vazgeç" giriş ekranını açar; yeni yarış eskisinin yerini alır', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL);
    await yenile(B, sunucu, kod);
    await dugme(B, 'Vazgeç').click();
    await dugme(B, 'Oda aç').click();
    await dugme(B, 'Odayı kur').click();
    await dugme(B, 'Yarışı başlat').click();
    await yarista(B);
    const yeni = Object.keys(sunucu.al('rooms/altin-avi')).find((k) => k !== kod);
    await B.p.reload();
    await expect.poll(() => ben(sunucu, yeni, 'Bora')).toBeUndefined();
    await ac(B);
    await dugme(B, 'Yarışa dön').click();
    await yarista(B);
    expect(ben(sunucu, yeni, 'Bora'), 'tek kişilik odaya da dönülür').toBeTruthy();
    expect(ben(sunucu, kod, 'Bora')).toBeUndefined();
    await kapatHepsi([A, B]);
});

test('dönerken ağ yoksa çocuk takılı kalmaz: söylenir, ağ gelince döner', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL);
    await yenile(B, sunucu, kod);
    await expect(dugme(B, 'Yarışa dön')).toBeVisible();
    B.hat.kes();
    await dugme(B, 'Yarışa dön').click();
    await expect(B.p.locator('.aa-toast')).toHaveText(/İnternet/, { timeout: 20000 });
    await expect(dugme(B, 'Yarışa dön')).toBeVisible();
    B.hat.ac();
    await expect(async () => {
        if (await dugme(B, 'Yarışa dön').isVisible()) await dugme(B, 'Yarışa dön').click();
        await expect(B.p.locator('.aa-question-card')).toBeVisible({ timeout: 13000 });
    }).toPass({ timeout: 60000 });
    expect(ben(sunucu, kod, 'Bora')).toBeTruthy();
    await kapatHepsi([A, B]);
});

test('dönüş yarım kalırsa odada sahipsiz sandal kalmaz', async ({ browser, baseURL }) => {
    const { sunucu, A, B, kod } = await yaris(browser, baseURL);
    await yenile(B, sunucu, kod);
    sunucu.gecikme = 500;                                     // yazım yolda iken çıkar
    await dugme(B, 'Yarışa dön').click();
    await expect(B.p.locator('.aa-loading')).toBeVisible();
    await B.p.locator('#game-home').click();
    await expect(B.p.locator('#hub')).toBeVisible();
    await B.p.waitForTimeout(3000);                           // yokluk ölçülür: gecikmiş yazımın gelip gitmesine yetecek süre
    expect(ben(sunucu, kod, 'Bora')).toBeUndefined();
    hatasiz([A, B]);
    await kapatHepsi([A, B]);
});
