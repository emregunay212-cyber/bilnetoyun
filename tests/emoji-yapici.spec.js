/* Emoji Yapıcı (Keçe Yüzler). Sipariş: öğreten el, bütün bölümler gerçek girişle, yanlışta yalnız uymayan parça sökülür, kaldığı yerden sürer.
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
    for (const k of s.sekmeler) if (k !== 'accessory' || o[k]) await parca(page, k, o[k]);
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
    await oyunuAc(page, 'emoji-yapici');
    await expect(page.locator('.ey-metin')).toHaveText('Balonum uçtu, üzgünüm.');
    await expect(dik(page)).toHaveText('Ağız seç');
    await expect(page.locator('.ey-el')).toBeVisible();
    await expect(dik(page), 'dokunmadan da ağız yerine gelir').toHaveText('Dik', { timeout: 8000 });
    await expect(page.locator('[data-parca="mouth-2"]')).toHaveAttribute('aria-pressed', 'true');
    await dik(page).click();
    await expect(page.locator('.ey-metin')).toContainText('Üzgün: ');
    expect((await page.evaluate(() => Progress.getSettings().emojiPano.b1)).split('/')[3]).toHaveLength(6);
    await expect(kap(page)).toHaveAttribute('data-sira', '1', { timeout: 8000 });
    await expect(page.locator('.ey-yer.dolu')).toHaveCount(1);
});

test('emoji-yapici: altı bölüm ve Serbest gerçek girişle baştan sona', async ({ page }) => {
    test.setTimeout(240000);
    await oyunuAc(page, 'emoji-yapici');
    for (let no = 1; no <= 6; no++) {
        await expect(kap(page)).toHaveAttribute('data-bolum', String(no), { timeout: 8000 });
        for (let i = 0; i < 5; i++) {
            await expect(kap(page)).toHaveAttribute('data-sira', String(i));
            const s = await siparisDik(page);
            await expect(page.locator('.ey-metin')).toContainText(M.DUYGU[s.duygu].ad + ': ');
            if (i < 4) { await expect(dik(page)).toHaveText('Sıradaki'); await dik(page).click(); }
        }
        expect(await page.evaluate((n) => Progress.getLevelStars('emoji-yapici', n), no), 'yıldız beşinci dikişte yazılır').toBe(3);
        await expect(page.locator('#level-complete')).toBeHidden();
    }
    await expect(kap(page)).toHaveAttribute('data-mod', 'serbest', { timeout: 8000 });
    await expect(page.locator('.ey-cep.dolu')).toHaveCount(6);
    for (let i = 0; i < 4; i++) await yap(page, i);
    await expect(page.locator('#level-complete')).toBeVisible();
    expect(await page.evaluate(() => Progress.getLevelStars('emoji-yapici', 7))).toBe(3);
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
    if (o.accessory) await parca(page, 'accessory', 5);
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

test('emoji-yapici: bir parmak dayalıyken öteki parmak seçer ve diker; klavyeyle de oynanır, odak kaybolmaz', async ({ page }) => {
    await panoyla(page, pano(3));
    await oyunuAc(page, 'emoji-yapici');
    const s = await siparis(page), o = M.ornekYuz(s);
    const bas = (secici, id, tur) => page.locator(secici).first().evaluate((e, [i, t]) => {
        const r = e.getBoundingClientRect(), a = { bubbles: true, cancelable: true, pointerId: i, pointerType: 'touch', isPrimary: i === 5, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
        for (const x of t) e.dispatchEvent(new PointerEvent(x, a));
    }, [id, tur]);
    await bas('.ey-mod', 5, ['pointerdown']);                         // tableti tutan başparmak bir düğmenin üstünde duruyor
    await bas(`[data-parca="brow-${o.brow}"]`, 6, ['pointerdown', 'pointerup']);
    await expect(page.locator(`[data-parca="brow-${o.brow}"]`)).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.ey-sekme', { hasText: 'Ağız' }).focus();
    await page.keyboard.press('Enter');
    const agiz = page.locator(`[data-parca="mouth-${o.mouth}"]`);
    await agiz.focus();
    await page.keyboard.press('Enter');
    await expect(agiz).toHaveAttribute('aria-pressed', 'true');
    await expect(agiz, 'seçince odak düğmede kalır').toBeFocused();
    await bas('.ey-dik', 7, ['pointerdown', 'pointerup']);
    await expect(page.locator('.ey-soz')).toHaveAttribute('data-tur', 'dogru');
});

test('emoji-yapici: resimler inmese de düz şekillerle oynanır', async ({ page }) => {
    await page.route(/images\/oyun\//, (r) => r.abort());
    await oyunuAc(page, 'emoji-yapici');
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

test.describe('telefon', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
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
