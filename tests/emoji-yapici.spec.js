/* Emoji Yapıcı (Keçe Yüzler). Sipariş: öğreten el, bütün bölümler gerçek girişle, yanlışta yalnız uymayan parça sökülür, kaldığı yerden sürer.
   Neden cümlesi sonuna dek durur ve okunur, çift dokunuş bir hatayı iki saymaz, duran parmağın kalkışı basış değildir, klavye oklarıyla oynanır; kendiliğinden gelen ekran odağı oyunun dışından çekmez.
   Serbest: oyun 4 farklı yüzle biter ve "Tekrar Oyna"dan sonra yine biter; dolu koleksiyon korunur ve çocuğa söylenir; bildirim düğmeleri örtmez.
   Ekran: ana düğme her boyda kaydırmadan görünür, bir parmak dayalıyken öteki çalışır, resim inmese de oynanır. Kural ve yıldız: tests/emoji-yapici-motor.mjs */
'use strict';

/* global GameEngine, Progress, EmojiYapiciCizim */
const M = require('../js/games/emoji-yapici-motor.js');
const { hubTesti, oyunuAc, expect } = require('./helpers/hub-oyunu');

const test = hubTesti('emoji-yapici');
const KAYIT = 'emojiyapici_save', ILERLEME = 'oyun_bahcesi_progress';
const BOYLAR = [[1366, 625], [844, 390], [390, 664], [320, 568]];
const kayit = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KAYIT);
const ekleDugmesi = (page) => page.getByRole('button', { name: 'Koleksiyona Ekle' });
const ekle = (page) => ekleDugmesi(page).click();
const bildirim = (page) => page.locator('#app-toast');
const kap = (page) => page.locator('.ey-kap');
const dik = (page) => page.locator('.ey-dik');
const SEKME = { brow: 'Kaş', eyes: 'Göz', mouth: 'Ağız', accessory: 'Yanak' };

/** Pano: ilk n-1 cep dolu, n'incide `sira` yüz dikili (tohum 100+n) */
function pano(n, sira = 0) {
    const P = M.panoOku(null);
    for (let no = 1; no < n; no++) M.bolumKur(no, no).forEach((s) => M.panoIsle(P, no, no, M.ornekYuz(s), 2));
    if (n < M.SERBEST) M.bolumKur(n, 100 + n).slice(0, sira).forEach((s) => M.panoIsle(P, n, 100 + n, M.ornekYuz(s), 2));
    return M.panoYaz(P);
}
/** Oyun bu panoyla açılır; `kalici`: sayfa yenilenince oyunun kendi kaydı durur */
async function panoyla(page, p, kalici) {
    await page.addInitScript(([k, v, kal]) => {
        const eski = kal && sessionStorage.getItem('__ey');
        const d = eski ? JSON.parse(eski) : JSON.parse(localStorage.getItem(k));
        if (!eski && v) d.settings.emojiPano = v;
        localStorage.setItem(k, JSON.stringify(d));
        if (kal) addEventListener('pagehide', () => sessionStorage.setItem('__ey', localStorage.getItem(k)));
    }, [ILERLEME, p, !!kalici]);
}
/** Panosu dolu çocuk doğrudan Serbest'e girer */
const serbestAc = async (page) => { await panoyla(page, pano(7)); await oyunuAc(page, 'emoji-yapici'); await expect(kap(page)).toHaveAttribute('data-mod', 'serbest'); };
const siparis = async (page) => {
    const [b, t, i] = await kap(page).evaluate((e) => [e.dataset.bolum, e.dataset.tohum, e.dataset.sira]);
    return M.bolumKur(Number(b), parseInt(t, 36))[Number(i)];
};
async function parca(page, tur, i) {
    if (await page.locator('.ey-sekme').count() > 1) await page.locator('.ey-sekme', { hasText: SEKME[tur] }).click();
    await page.locator(`[data-parca="${tur}-${i}"]`).click();
}
/** Ekrandaki siparişi örnek yüzün parçalarıyla diker */
async function siparisDik(page) {
    const s = await siparis(page), o = M.ornekYuz(s);
    for (const k of s.sekmeler) await parca(page, k, o[k]);
    await dik(page).click();
    return s;
}
/** Aynı yüzü, uyarı çıkana dek yeniden ekler: eklemeden hemen sonraki basış çift dokunuş sayılıp sessiz geçer */
const ayniYuz = (page) => expect(async () => {
    await ekle(page);
    await expect(bildirim(page)).toContainText('koleksiyonunda var', { timeout: 200 });
}).toPass();
async function yap(page, n) {
    for (const [i, ad] of ['Göz', 'Ağız', 'Aksesuar'].entries()) {
        await page.locator('.ey-tab', { hasText: ad }).click();
        await page.locator('.ey-option').nth((n + i) % 11).click();
    }
    await ekle(page);
}

test('emoji-yapici: el ilk ağzı gösterir, çocuk "Dik"e basar; yüz panoya yazılır, sıradaki sipariş kendi gelir', async ({ page }) => {
    // Ağız birkaç saniyede kendiliğinden yerine gelir: yavaş bilgisayarda "Ağız seç" anına yetişilemez, ekranda görülenler sayfada tutulur
    await page.addInitScript(() => {
        const G = window.gorulen = new Set();
        new MutationObserver(() => {
            const d = document.querySelector('.ey-dik'), el = document.querySelector('.ey-el');
            if (d) G.add(d.textContent);
            if (el && el.getClientRects().length) G.add('el');
        }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    });
    await oyunuAc(page, 'emoji-yapici');
    await expect(page.locator('.ey-metin')).toHaveText('Balonum uçtu, üzgünüm.');
    await expect(dik(page), 'dokunmadan da ağız yerine gelir').toHaveText('Dik');
    expect(await page.evaluate(() => [...window.gorulen]), 'önce el ağzı gösterir').toEqual(['Ağız seç', 'el', 'Dik']);
    await expect(page.locator('[data-parca="mouth-2"]')).toHaveAttribute('aria-pressed', 'true');
    await dik(page).click();
    await expect(page.locator('.ey-metin')).toContainText('Üzgün: ');
    expect((await page.evaluate(() => Progress.getSettings().emojiPano.b1)).split('/')[3]).toHaveLength(6);
    await expect(kap(page)).toHaveAttribute('data-sira', '1', { timeout: 15000 });
    await expect(page.locator('.ey-yer.dolu')).toHaveCount(1);
});

/** ilk..son bölümleri gerçek girişle diker; her bölüm üç yıldızla ve penceresiz biter */
async function bolumleriDik(page, ilk, son) {
    await panoyla(page, pano(ilk));
    await oyunuAc(page, 'emoji-yapici');
    for (let no = ilk; no <= son; no++) {
        await expect(kap(page)).toHaveAttribute('data-bolum', String(no), { timeout: 8000 });
        for (let i = 0; i < 5; i++) {
            await expect(kap(page)).toHaveAttribute('data-sira', String(i));
            const s = await siparisDik(page);
            await expect(page.locator('.ey-soz')).toHaveAttribute('data-tur', 'dogru');
            if (i < 4) { await expect(page.locator('.ey-metin')).toContainText(M.DUYGU[s.duygu].ad + ': '); await expect(dik(page)).toHaveText('Sıradaki'); await dik(page).click(); }
        }
        expect(await page.evaluate((n) => Progress.getLevelStars('emoji-yapici', n), no), 'yıldız beşinci dikişte yazılır').toBe(3);
        await expect(page.locator('#level-complete')).toBeHidden();
    }
}
for (const [ad, ilk, son] of [['1-3. bölümler', 1, 3], ['4. ve 5. bölüm', 4, 5]]) {
    test(`emoji-yapici: ${ad} gerçek girişle baştan sona`, async ({ page }) => {
        test.setTimeout(180000);                                      // grafik kartsız WebKit'te bir tık 0,4 sn
        await bolumleriDik(page, ilk, son);
        await expect(kap(page), 'sıradaki bölüm kendiliğinden açılır').toHaveAttribute('data-bolum', String(son + 1), { timeout: 8000 });
    });
}
test('emoji-yapici: 6. bölümden sonra Serbest açılır, dört yüzle oyun biter', async ({ page }) => {
    test.setTimeout(180000);
    await bolumleriDik(page, 6, 6);
    await expect(kap(page)).toHaveAttribute('data-mod', 'serbest', { timeout: 8000 });
    await expect(page.locator('.ey-cep.dolu')).toHaveCount(6);
    for (let i = 0; i < 4; i++) await yap(page, i);
    await expect(page.locator('#level-complete')).toBeVisible();
    expect(await page.evaluate(() => Progress.getLevelStars('emoji-yapici', 7))).toBe(3);
});

/** Cihazın Türkçe sesi yerine: söz __sure ms sürer, bitip bitmediği __ses'e yazılır */
const sahteSes = (page) => page.addInitScript(() => {
    const kayit = window.__ses = [];
    let z = 0;
    window.__sure = 300;
    const S = {
        speaking: false, pending: false, getVoices: () => [{ lang: 'tr-TR', localService: true, name: 'T' }], addEventListener() {}, removeEventListener() {},
        cancel() { if (S.speaking) { clearTimeout(z); S.speaking = false; kayit[kayit.length - 1].son = 'kesildi'; } },
        speak(u) { S.speaking = true; kayit.push({ metin: u.text, son: '' }); z = setTimeout(() => { S.speaking = false; kayit[kayit.length - 1].son = 'bitti'; }, window.__sure); },
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: S });
    window.SpeechSynthesisUtterance = function (metin) { this.text = metin; };
});
const okunan = (page, metin) => page.evaluate((m) => (window.__ses.find((s) => s.metin === m) || {}).son, metin);

test('emoji-yapici: neden cümlesi sonuna dek okunur; bölümün son sözünü yeni bölümün ilk sözü kesmez, oyundan çıkınca susar', async ({ page }) => {
    test.setTimeout(60000);
    await sahteSes(page);
    await panoyla(page, pano(1, 3));
    await oyunuAc(page, 'emoji-yapici');
    await page.evaluate(() => { window.__sure = 7500; });
    await siparisDik(page);
    const uzun = await page.locator('.ey-metin').textContent();
    expect(uzun).toMatch(/^.+: .+, .+\.$/);
    await expect(kap(page)).toHaveAttribute('data-sira', '4', { timeout: 15000 });
    expect(await okunan(page, uzun)).toBe('bitti');
    await page.evaluate(() => { window.__sure = 4000; });             // motor yeni bölümü 2,2 sn sonra açar
    await siparisDik(page);
    const kisa = await page.locator('.ey-metin').textContent();
    expect(kisa, 'ekranda az duran söz kısadır').toMatch(/^[^,]+: [^,]+\.$/);
    await expect(kap(page)).toHaveAttribute('data-bolum', '2', { timeout: 8000 });
    expect(await okunan(page, kisa), 'yeni bölüm açıldı, söz sürüyor').toBe('');
    const ilk = await page.locator('.ey-metin').textContent();
    await expect.poll(() => okunan(page, ilk), { timeout: 8000 }).toBeDefined();
    expect(await okunan(page, kisa)).toBe('bitti');
    await page.locator('#game-home').click();
    await expect.poll(() => okunan(page, ilk)).toMatch(/kesildi|bitti/);
});

test('emoji-yapici: bölüm biterken oyundan çıkınca söz susar', async ({ page }) => {
    await sahteSes(page);
    await panoyla(page, pano(1, 4));
    await oyunuAc(page, 'emoji-yapici');
    await page.evaluate(() => { window.__sure = 20000; });
    await siparisDik(page);
    const kisa = await page.locator('.ey-metin').textContent();
    await page.locator('#game-home').click();
    await expect.poll(() => okunan(page, kisa)).toBe('kesildi');
});

test('emoji-yapici: yanlışta yalnız uymayan parça sökülür, ad ve örnek çıkar; ikinci yanlışta doğrusu parlar', async ({ page }) => {
    await panoyla(page, pano(5, 2));                                  // 5. bölümün üçüncü siparişi: duygunun adı yazmaz
    await oyunuAc(page, 'emoji-yapici');
    const s = await siparis(page), o = M.ornekYuz(s), ad = M.DUYGU[s.duygu], uyan = (k, i) => ad[k].includes(i);
    await expect(page.locator('.ey-metin')).toHaveText(`${s.olay.metin}. Ne hissediyorum?`);
    await expect(page.locator('.ey-ornek')).toBeHidden();
    await expect(page.locator('.ey-sekme')).toHaveText(['Kaş', 'Göz', 'Ağız', 'Yanak']);
    // Kaş ile göz doğru, ağız hiçbir kabul edilen duyguya uymayan bir parça
    const yanlis = s.secenek.mouth.filter((i) => s.kabul.every((d) => !M.uyar({ ...o, mouth: i }, d)) && !uyan('mouth', i));
    await parca(page, 'accessory', o.accessory);
    await parca(page, 'brow', o.brow); await parca(page, 'eyes', o.eyes); await parca(page, 'mouth', yanlis[0]);
    await dik(page).click();
    await expect(page.locator('.ey-soz')).toHaveAttribute('data-tur', 'yanlis');
    await expect(page.locator('.ey-metin')).toContainText('bak.');
    await expect(dik(page)).toHaveText('Ağız seç');
    await expect(page.locator(`[data-parca="mouth-${yanlis[0]}"]`)).toBeDisabled();
    await expect(page.locator('.ey-ornek')).toBeVisible();
    await parca(page, 'mouth', yanlis[1]);
    await expect(page.locator('.ey-metin'), 'sipariş geri yazılır, artık adıyla').toHaveText(`${s.olay.metin}, ${ad.ben}.`);
    await dik(page).click();
    await expect(page.locator('.ey-parca.parlak')).toHaveAttribute('data-parca', `mouth-${o.mouth}`);
    await parca(page, 'mouth', o.mouth);
    await dik(page).click();
    await expect(page.locator('.ey-metin')).toContainText(ad.ad + ': ');
});

test('emoji-yapici: üçüncü siparişin hemen ardından çıkan ya da sayfayı yenileyen kaldığı yerden sürer; Serbest yarım siparişi bozmaz', async ({ page }) => {
    await panoyla(page, null, true);
    await oyunuAc(page, 'emoji-yapici');
    for (let i = 0; i < 3; i++) { await siparisDik(page); if (i < 2) await dik(page).click(); }
    const sirada = M.bolumKur(1, parseInt(await kap(page).getAttribute('data-tohum'), 36))[3].olay.metin;
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    await page.reload();
    await oyunuAc(page, 'emoji-yapici');
    await expect(kap(page)).toHaveAttribute('data-sira', '3');
    await expect(page.locator('.ey-metin')).toContainText(sirada);
    const sec = page.locator('.ey-parca').first();
    await sec.click();
    await page.locator('.ey-mod', { hasText: 'Serbest' }).click();
    await expect(page.locator('.game-instruction')).toContainText('(0/4)');
    await page.locator('.ey-mod', { hasText: 'Sipariş' }).click();
    await expect(kap(page)).toHaveAttribute('data-sira', '3');
    await expect(page.locator('.ey-parca').first(), 'seçtiği parça duruyor').toHaveAttribute('aria-pressed', 'true');
});

test('emoji-yapici: aynı yüz sayılmaz; 4 farklı yüz bitirir, "Tekrar Oyna" sonrası yine bitirir', async ({ page }) => {
    test.setTimeout(90000);                                            // 60'tan çok gerçek tık; grafik kartsız WebKit'te biri 0,4 sn
    await serbestAc(page);
    const pencere = page.locator('#level-complete'), yonerge = page.locator('.game-instruction');
    await expect(yonerge).toContainText('(0/4)');
    await ekleDugmesi(page).dblclick();
    await expect(page.locator('.ey-coll-item')).toHaveCount(1);
    await expect(bildirim(page)).toContainText('Yüzün eklendi (1/4)');
    await ayniYuz(page);
    await expect(page.locator('.ey-coll-item')).toHaveCount(1);

    // İlk turda bir yüz (birkaç kez basılan) sayıldı, üçü daha bitirir; ikinci turda kayıtta 4 yüz varken dördü yeniden yapılır
    for (const [tur, adet] of [[0, 3], [1, 4]]) {
        await expect(pencere).toBeHidden();
        await expect(yonerge).toContainText(`(${4 - adet}/4)`);
        for (let i = 0; i < adet; i++) await yap(page, tur * 4 + i);
        await expect(pencere).toBeVisible();
        if (!tur) await page.locator('#btn-replay').click();
    }
    expect(await kayit(page)).toHaveLength(8);
});

test('emoji-yapici: bildirim hiçbir ekranda düğmeleri ve araç çubuğunu örtmez', async ({ page }) => {
    await serbestAc(page);
    await yap(page, 3);
    await page.setViewportSize({ width: 1366, height: 625 });
    await page.locator('.game-instruction').evaluate((e) => { e.style.letterSpacing = '.02em'; });   // Linux ve Android yazıyı geniş çizer
    expect((await page.locator('.game-instruction').boundingBox()).height, 'yönerge tek satır: düğmeler aşağı itilmez').toBeLessThanOrEqual(50);
    for (const [width, height] of BOYLAR) {
        await page.setViewportSize({ width, height });
        await ayniYuz(page);
        const b = await bildirim(page).boundingBox(), boy = `${width}x${height}`;
        expect(b.x, boy).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, boy).toBeLessThanOrEqual(width);
        for (const l of [page.locator('.game-toolbar'), ...await page.locator('.ey-btn').all()]) {
            const k = await l.boundingBox();
            expect(k.y + k.height <= b.y || k.y >= b.y + b.height, `${boy} ${await l.textContent()}`).toBe(true);
        }
    }
});

test('emoji-yapici: oyundan çıkınca "Yüzün eklendi" bildirimi ana sayfada kalmaz', async ({ page }) => {
    await serbestAc(page);
    await yap(page, 3);
    await expect(bildirim(page)).toContainText('Yüzün eklendi');
    await page.locator('#game-home').click();
    await expect(page.locator('#hub')).toBeVisible();
    expect(await bildirim(page).evaluate((e) => e.textContent.includes('Yüzün') && e.classList.contains('show'))).toBe(false);
});

test('emoji-yapici: dört boyda ana düğme kaydırmadan görünür, yüz ve seçenekler yeterince büyük, sekme değişince düğmeler oynamaz', async ({ page }) => {
    await panoyla(page, pano(4));
    await oyunuAc(page, 'emoji-yapici');
    const YUZ = { '1366x625': 300, '844x390': 210, '390x664': 190, '320x568': 150 };
    for (const serbest of [false, true]) {
        if (serbest) await page.locator('.ey-mod', { hasText: 'Serbest' }).click();
        for (const [width, height] of BOYLAR) {
            const boy = `${width}x${height}${serbest ? ' Serbest' : ''}`;
            await page.setViewportSize({ width, height });
            // Yeni boy bir kare sonra uygulanır; oyun ölçtüğü yüksekliği --h'ye yazar
            await expect.poll(() => kap(page).evaluate((e) => [e.clientWidth, e.style.getPropertyValue('--h') === e.clientHeight + 'px'])).toEqual([width, true]);
            const ana = serbest ? page.locator('.ey-btn-add') : dik(page), sekmeler = page.locator(serbest ? '.ey-tab' : '.ey-sekme');
            const yuz = await page.locator('.ey-yuzkap').boundingBox();
            expect(Math.min(yuz.width, yuz.height), boy + ' yüz').toBeGreaterThanOrEqual(YUZ[`${width}x${height}`]);
            const yerler = async () => JSON.stringify(await page.locator(serbest ? '.ey-tab, .ey-btn' : '.ey-sekme, .ey-dik').evaluateAll((L) => L.map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight])));
            const ilk = await yerler();
            for (const s of await sekmeler.all()) {
                await s.click();
                expect(await yerler(), boy + ': sekme değişince düğmeler yerinde').toBe(ilk);
                const enAz = serbest ? 48 : width === 320 ? 56 : 64;
                for (const b of await page.locator(serbest ? '.ey-option' : '.ey-parca').evaluateAll((L) => L.map((e) => [e.offsetWidth, e.offsetHeight]))) expect(Math.min(...b), boy + ' seçenek').toBeGreaterThanOrEqual(enAz);
            }
            const a = await ana.boundingBox();
            expect(a.y + a.height, boy + ' ana düğme').toBeLessThanOrEqual(height);
            await expect(ana).toBeInViewport({ ratio: 1 });
        }
    }
});

test('emoji-yapici: klavye: odak açılışta oyunda, oklarla parça ve sekme seçilir, seçince odak kaybolmaz', async ({ page }) => {
    await panoyla(page, pano(3));
    await oyunuAc(page, 'emoji-yapici');
    const s = await siparis(page), o = M.ornekYuz(s), odakta = page.locator(':focus');
    let tus = 0;
    const bas = async (...L) => { for (const k of L) { tus++; await page.keyboard.press(k); } };
    /** Odak seçeneklerin kabındayken: ok ilk parçaya geçer, oklar 2x2 ızgarada gezer (1280x720 geniş düzen) */
    const sec = async (k) => {
        const i = s.secenek[k].indexOf(o[k]);
        await expect(page.locator('.ey-secenekler')).toHaveAttribute('aria-label', SEKME[k] + ' seçenekleri');
        await bas('ArrowDown');
        await expect(odakta).toHaveAttribute('data-parca', `${k}-${s.secenek[k][0]}`);
        if (i % 2) await bas('ArrowRight');
        if (i > 1) await bas('ArrowDown');
        await expect(odakta).toHaveAttribute('data-parca', `${k}-${o[k]}`);
        await bas('Enter');
        await expect(odakta, 'seçince odak düğmede kalır').toHaveAttribute('aria-pressed', 'true');
        await expect(odakta).toHaveAttribute('data-parca', `${k}-${o[k]}`);
        while (!await odakta.evaluate((e) => e.classList.contains('ey-dik'))) { expect(tus).toBeLessThan(30); await bas('ArrowDown'); }
    };
    await expect(page.locator('.ey-secenekler'), 'odak oyunda; hiçbir parça "doğrusu bu" gibi halkalı durmaz').toBeFocused();
    await sec('brow');
    await expect(dik(page)).toHaveText('Ağız seç');
    await bas('Enter');                                               // eksik parçanın sekmesini açar, odağı oraya taşır
    await sec('mouth');
    await bas('Enter');
    await expect(page.locator('.ey-soz')).toHaveAttribute('data-tur', 'dogru');
    expect(tus, 'iki parçalı sipariş').toBeLessThanOrEqual(16);
    await expect(dik(page)).toHaveAttribute('aria-disabled', 'false');
    await bas('Enter');
    await expect(kap(page)).toHaveAttribute('data-sira', '1');
    await expect(page.locator('.ey-secenekler')).toBeFocused();
    await bas('ArrowUp');
    await page.locator('.ey-sekme', { hasText: 'Kaş' }).focus();
    await bas('ArrowRight', 'Enter');
    await expect(page.locator('.ey-sekme', { hasText: 'Ağız' })).toHaveAttribute('aria-pressed', 'true');
});

test('emoji-yapici: sıradaki sipariş ve yeni bölüm kendiliğinden gelince odak oyundaysa oyunda, araç çubuğundaysa orada kalır', async ({ page }) => {
    test.setTimeout(90000);
    await panoyla(page, pano(1, 2));
    await oyunuAc(page, 'emoji-yapici');
    const secenekler = page.locator('.ey-secenekler'), ev = page.locator('#game-home');
    await siparisDik(page);
    await dik(page).focus();
    await expect(kap(page)).toHaveAttribute('data-sira', '3', { timeout: 15000 });
    await expect(secenekler).toBeFocused();
    await siparisDik(page);
    await ev.focus();
    await expect(kap(page)).toHaveAttribute('data-sira', '4', { timeout: 15000 });
    await expect(ev, 'sıradaki sipariş odağı "Ana sayfa"dan çekmez').toBeFocused();
    await siparisDik(page);
    await ev.focus();
    await expect(kap(page)).toHaveAttribute('data-bolum', '2', { timeout: 15000 });
    await expect(ev, 'yeni bölüm de çekmez').toBeFocused();
    await dik(page).focus();
    await page.keyboard.press('Enter');
    await expect(secenekler, 'oyuna dönen çocuğun odağı yine oyunda').toBeFocused();
});

test('emoji-yapici: resimler inmese de düz şekillerle oynanır', async ({ page }) => {
    await page.route(/images\/oyun\//, (r) => r.abort());
    await oyunuAc(page, 'emoji-yapici');
    await expect(page.locator('.ey-olay'), 'kırık resim simgesi görünmez').toBeHidden();
    await siparisDik(page);
    await expect(page.locator('.ey-soz')).toHaveAttribute('data-tur', 'dogru');
    const boyali = await page.locator('.ey-kat-govde').evaluate((c) => { const d = c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data; return d[3]; });
    expect(boyali, 'yüz boş değil').toBeGreaterThan(200);
});

test('emoji-yapici: altı yüzde kaş, göz, ağız, yanak ve maske yüzün içinde; şapka ve taç yüze göre; güneş gözlüğü gözü örter', async ({ page }) => {
    await oyunuAc(page, 'emoji-yapici');
    await expect.poll(() => page.evaluate(() => EmojiYapiciCizim.resimli()), { timeout: 15000 }).toBe(true);
    const kusur = await page.evaluate(() => {
        const C = EmojiYapiciCizim, N = 306, H = [], bos = { color: 1, brow: 0, eyes: null, mouth: null, accessory: 0 }, oran = Math.min(2, Math.max(1, devicePixelRatio || 1));
        const maske = (y, ad) => { const c = C.katman(document.createElement('canvas'), y, ad, N / oran), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 140; m.en = c.width; return m; };   // 140: gölge sayılmaz
        const say = (m) => m.reduce((a, b) => a + b, 0);
        const enAt = (m, y) => { let a = m.en, b = -1; for (let x = 0; x < m.en; x++) if (m[y * m.en + x]) { a = Math.min(a, x); b = x; } return b - a + 1; };
        for (let shape = 0; shape < 6; shape++) {
            const govde = maske({ ...bos, shape }, 'govde');
            const ic = (y, ad, nedir) => { const m = maske({ ...bos, shape, ...y }, ad), t = say(m), i = m.reduce((a, v, j) => a + (v && govde[j]), 0); if (!t || i / t < 0.98) H.push(`${nedir} yüz ${shape}: %${(100 * i / t).toFixed(1)}`); return m; };
            for (let i = 1; i < 7; i++) ic({ brow: i }, 'kas', 'kaş ' + i);
            for (let i = 0; i < 11; i++) { ic({ eyes: i }, 'goz', 'göz ' + i); ic({ mouth: i }, 'agiz', 'ağız ' + i); }
            ic({ accessory: 5 }, 'yanak', 'yanak'); ic({ accessory: 10 }, 'taki', 'maske');
            for (const i of [3, 4]) {
                const m = maske({ ...bos, shape, accessory: i }, 'taki'); let alt = 0, en = 0;
                for (let y = 0; y < m.en; y++) { const w = enAt(m, y); if (w > 0) { alt = y; en = Math.max(en, w); } }
                const k = en / enAt(govde, Math.min(m.en - 1, alt)); if (k < 0.9 || k > 1.25) H.push(`${i === 3 ? 'şapka' : 'taç'} yüz ${shape}: ${k.toFixed(2)} kat`);
            }
            for (const e of [0, 1, 5, 7]) { const g = maske({ ...bos, shape, eyes: e }, 'goz'), t = maske({ ...bos, shape, accessory: 2 }, 'taki'), k = g.reduce((a, v, j) => a + (v && t[j]), 0) / say(g); if (k < 0.97) H.push(`güneş gözlüğü yüz ${shape} göz ${e}: %${(100 * k).toFixed(0)}`); }
        }
        return H;
    });
    expect(kusur).toEqual([]);
});

/** Birkaç parmak birden: Chromium'da gerçek dokunma (CDP), WebKit'te aynı sırayla pointer olayları */
async function parmaklar(page) {
    const basili = new Map(), c = page.context().browser().browserType().name() === 'chromium' ? await page.context().newCDPSession(page) : null;
    const yolla = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints });
    const olay = (tur, id) => page.evaluate(([x, p]) => document.elementFromPoint(p.x, p.y).dispatchEvent(new PointerEvent(x, { bubbles: true, cancelable: true, pointerId: 10 + p.id, pointerType: 'touch', isPrimary: !p.id, clientX: p.x, clientY: p.y })), [tur, basili.get(id)]);
    return {
        async in(id, l) { const k = await l.boundingBox(); basili.set(id, { id, x: k.x + k.width / 2, y: k.y + k.height / 2 }); await (c ? yolla('touchStart', [...basili.values()]) : olay('pointerdown', id)); },
        async kalk(id) { const p = basili.get(id); if (!c) await olay('pointerup', id); basili.delete(id); if (c) await yolla('touchEnd', basili.size ? [p] : []); },   // ötekiler dayalıyken yalnız kalkan parmak yazılır
    };
}

test.describe('telefon', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
    for (const [width, height] of [[768, 1024], [844, 390]]) {
        test(`emoji-yapici: ${width}x${height}: duran parmak basış değildir, öteki parmak seçer ve diker`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await panoyla(page, pano(3));
            await oyunuAc(page, 'emoji-yapici');
            const s = await siparis(page), o = M.ornekYuz(s), f = await parmaklar(page), tur = page.locator('.ey-soz');
            const kas = page.locator(`[data-parca="brow-${o.brow}"]`), serbest = page.locator('.ey-mod', { hasText: 'Serbest' });
            await f.in(0, serbest);                                   // tableti tutan başparmak bir düğmenin üstünde
            await f.in(1, kas); await f.kalk(1);
            await expect(kas).toHaveAttribute('aria-pressed', 'true');
            await f.kalk(0);                                          // öteki parmak iş yaptı: kalkışı basış değildir
            await parca(page, 'mouth', s.secenek.mouth.find((i) => !M.DUYGU[s.duygu].mouth.includes(i)));
            await expect(kap(page)).toHaveAttribute('data-mod', 'siparis');
            await expect(dik(page)).toHaveText('Dik');
            await f.in(0, dik(page));
            await expect(dik(page)).toHaveClass(/basili/);
            await expect(dik(page), 'uzun duran parmakta düğme kendiliğinden kalkar').not.toHaveClass(/basili/);
            await f.kalk(0);
            await page.locator('.ey-sekme', { hasText: 'Kaş' }).tap();
            await expect(tur, 'uzun duran parmak kalkınca yüz dikilmez').toHaveAttribute('data-tur', 'siparis');
            await parca(page, 'mouth', o.mouth);
            await f.in(0, page.locator('.ey-yuzkap'));
            await f.in(1, dik(page)); await f.kalk(1);
            await expect(tur).toHaveAttribute('data-tur', 'dogru');
            await f.kalk(0);
        });
    }

    test('emoji-yapici: bakılmayan yanak sekmesi sorulur, yanlış sayılmaz; hızlı çift dokunuş hatayı ikiye katlamaz, kutlamayı atlatmaz', async ({ page }) => {
        let t = 1, sira = -1;                                         // adsız utangaç: kaş, göz, ağız doğru
        while (sira < 0) sira = M.bolumKur(5, ++t).findIndex((x) => !x.adli && x.duygu === 'utangac' && x.kabul.length === 1);
        const P = M.panoOku(pano(5)), L = M.bolumKur(5, t), cift = async () => { const k = await dik(page).boundingBox(); for (let i = 0; i < 2; i++) { await page.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2); await page.waitForTimeout(120); } };
        L.slice(0, sira).forEach((s) => M.panoIsle(P, 5, t, M.ornekYuz(s), 2));
        await panoyla(page, M.panoYaz(P));
        await oyunuAc(page, 'emoji-yapici');
        const o = M.ornekYuz(L[sira]);
        for (const k of ['brow', 'eyes', 'mouth']) await parca(page, k, o[k]);
        const yanak = page.locator('.ey-sekme', { hasText: 'Yanak' });
        await expect(dik(page)).toHaveText('Yanak seç');
        await expect(yanak).toHaveClass(/eksik/);
        await cift();
        await expect(yanak).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.ey-soz'), 'yanağı seçilmemiş yüz dikilmez').toHaveAttribute('data-tur', 'siparis');
        await page.getByRole('button', { name: 'Yanak yok' }).tap();
        await expect(yanak).toHaveClass(/dolu/);
        await expect(dik(page)).toHaveText('Dik');
        await cift();
        await expect(page.locator('.ey-metin')).toContainText('Yanaklarına bak.');
        await expect(yanak).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.ey-parca.parlak'), 'doğrusu yalnız ikinci yanlışta parlar').toHaveCount(0);
        await dik(page).tap();                                        // bir şey değiştirmeden yeniden basmak yanlış sayılmaz
        await expect(dik(page)).toHaveText('Yanak seç');
        await expect(page.locator('.ey-parca.parlak')).toHaveCount(0);
        await page.locator(`[data-parca="accessory-${M.YANAK}"]`).tap();
        await cift();
        await expect(page.locator('.ey-soz'), 'kutlama ve neden cümlesi duruyor').toHaveAttribute('data-tur', 'dogru');
        await expect(kap(page)).toHaveAttribute('data-sira', String(sira));
        const kod = await page.evaluate(() => Progress.getSettings().emojiPano.b5);
        expect(sira === 4 ? M.dolu(M.panoOku({ b5: kod }), 5) : M.panoOku({ b5: kod })[5].suren.puan[sira], 'tek yanlış: 1 puan').toBe(sira === 4 ? true : 1);
    });

    test('emoji-yapici: 24 yüz doluyken 25. yüz hiçbirini silmez, uyarı ekrana sığar', async ({ page }) => {
        const dolu = Array.from({ length: 24 }, (_, i) => ({ shape: i % 6, color: i % 16, brow: i % 7, eyes: 0, mouth: 0, accessory: 0 }));
        await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KAYIT, JSON.stringify(dolu)]);
        await serbestAc(page);
        await yap(page, 3);
        const toast = bildirim(page);
        await expect(toast).toHaveText('Koleksiyonun doldu: 24 yüz. Yenisi için birini sil!');
        expect(await kayit(page)).toEqual(dolu);
        expect((await toast.boundingBox()).height, 'uyarı düğmeleri örtmez').toBeLessThanOrEqual(90);
        for (const l of [toast, page.locator('.game-instruction')]) {
            const [k, tasan] = await l.evaluate((e) => { const b = e.getBoundingClientRect(); return [[b.left, b.right], e.scrollWidth - e.clientWidth]; });
            expect(k[0]).toBeGreaterThanOrEqual(0);
            expect(k[1]).toBeLessThanOrEqual(320);
            expect(tasan).toBeLessThanOrEqual(0);
        }
    });

    test('emoji-yapici: Kutum panelinde yüz düzeltilir, silinir, "Geri al" getirir; Pano panelinden bölüm açılır', async ({ page }) => {
        const uc = [1, 2, 3].map((i) => ({ shape: i, color: i, brow: 1, eyes: 1, mouth: i, accessory: 0 }));
        await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [KAYIT, JSON.stringify(uc)]);
        await serbestAc(page);
        const ac = page.locator('.ey-panelac');
        await ac.tap();
        await expect(page.getByRole('dialog', { name: 'Kutum' })).toBeVisible();
        await page.locator('.ey-coll-item').nth(1).tap();
        await page.locator('.ey-coll-del').tap();
        expect(await kayit(page)).toEqual([uc[0], uc[2]]);
        await page.keyboard.press('Escape');
        await expect(page.locator('.ey-kutu')).toBeHidden();
        await page.getByRole('button', { name: 'Geri al' }).tap();
        expect(await kayit(page)).toEqual(uc);
        await ac.tap();
        await page.locator('.ey-coll-item').first().tap();
        await page.getByRole('button', { name: 'Düzelt' }).tap();
        await page.locator('.ey-tab', { hasText: 'Ağız' }).tap();
        await page.locator('.ey-option').nth(8).tap();
        await page.getByRole('button', { name: 'Düzeltmeyi kaydet' }).tap();
        expect((await kayit(page)).map((y) => y.mouth), 'aynı yerde değişti').toEqual([8, 2, 3]);
        await page.locator('.ey-mod', { hasText: 'Sipariş' }).tap();
        await ac.tap();
        await page.locator('.ey-cep').nth(2).tap();
        await expect(kap(page)).toHaveAttribute('data-bolum', '3');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
        await expect(page.locator('.ey-pano')).toBeHidden();
    });
});
