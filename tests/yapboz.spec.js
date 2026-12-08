/* ============================================
   Yapboz testi (js/games/yapboz.js) — gerçek resim, tarayıcıda kesilen parçalar.
   --------------------------------------------
   Tarayıcısız: data/yapboz.json kaydı ↔ üretilen js/games/yapboz-resimler.js (aynı sıra, aynı alanlar),
   her resmin dosyası, alt metni ve izinli lisansı var. (Dosya özeti/boyutu: npm run yapboz:check.)
   Tarayıcıda (/?oyun=yapboz, misafir tohumu):
   - resim seçme: her grubun kartları, küçük resimler yüklenir;
   - yaş seviyeleri (seviye = YAŞ, sitenin dört yaş rafı): yaş çipi parça sayısını belirler (4-6 yaş 4→6 · 6-8 yaş 9→12 ·
     8-10 yaş 16→20 · 10-12 yaş 24→30), motor ve yıldız kaydı seçili yaşı izler, seçim kaydedilir (yoksa hub'ın yaş rafı);
     3 yıldız → yaşın üst basamağı, 1 yıldız → ilk basamak; yaşın üst basamağı AŞILMAZ;
   - grup çipleri ("Hepsi" + her grup, hazır ikonlu): seçilen grubun resimleri kalır, yapbozdan dönünce aynı grup
     açık, "Hepsi" hepsini geri getirir; yapboz ekranı resmin grubunun rengini alır;
   - fareyle sürükle-bırak: parça yerine oturur, sayaç artar; yanlış hücre = hata, parça tepsiye döner;
     tahtanın dışına bırakmak hata değildir; dokun-seç + dokun-yerleştir yolu;
   - bitiş (kesintisiz akış): resim bütünleşir; kutlama PENCERESİ açılmaz — tepsinin yerinde ad + yıldızlar + "sıradaki resim"
     düğmesi çıkar, yıldız hemen kaydedilir, süre dolunca sıradaki resim aynı yaş seviyesinde KENDİLİĞİNDEN gelir (resim seçmeye
     dönülmez); düğmeye basan beklemez; "Resimler"e dönen için geçiş olmaz;
   - sıradaki resim: ekrandaki sıranın bir sonraki kartı; grup çipi seçiliyse grubun içinde kalır, sonuncudan başa döner;
   - kesim: 30 parçanın hepsi yerindeyken tahtada DELİK yok ve parçaların alanı toplamı tahtanın alanı
     (kulaklar komşu girintiye tam oturuyor: ne boşluk ne üst üste binme);
   - dik resimde ızgara yer değiştirir; pencere küçülünce yerleşmiş parça yerinde kalır;
   - küçük ekranda 30 parça: tepsiye sığmayanlar sırada bekler ("+N"), parçalar dokunulabilir boyda kalır,
     bir parça oturunca boşalan yuvaya sıradaki gelir;
   - telefonda PARMAKLA sürükleme (CDP dokunma olayları): sayfa kaymaz, parça oturur;
   - telefonda çip satırı yatay kayar (sayfa yana taşmaz), çipler ve kartlar parmakla basılacak boyda.
   Çalıştırma: npm run test:yapboz (PORT=8775 ile başka port).
   ============================================ */
'use strict';
/* global Yapboz, GameEngine, Progress, GAME_SHELVES -- sayfanın kendi betikleri (page.evaluate içinde) */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test: base, expect, devices } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const KAYIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'yapboz.json'), 'utf8'));
const IZINLI_LISANS = /^(?:CC0 1\.0|Kamu malı)/;

function uretilenListe() {
    const window = {};
    const rel = 'js/games/yapboz-resimler.js';
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    return window.YAPBOZ_VERI;
}

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, ['yapboz']);
        await use(context);
    },
    hatalar: async ({ page }, use) => {
        const liste = [];
        page.on('pageerror', (e) => liste.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error') liste.push(m.text()); });
        await use(liste);
        expect(liste, 'sayfa hatası / console.error').toEqual([]);
    },
});

const durum = (page) => page.evaluate(() => Yapboz.__durum());

/* Seviye = yaş grubu; her yaşın iki basamağı (parça sayısı) var. */
const YASLAR = [
    { raf: 'anaokulu', ad: 'Anaokulu', yas: '4-6', parca: [4, 6] },
    { raf: 'sinif-1-2', ad: '1-2. Sınıf', yas: '6-8', parca: [9, 12] },
    { raf: 'sinif-3-4', ad: '3-4. Sınıf', yas: '8-10', parca: [16, 20] },
    { raf: 'sinif-5-6', ad: '5-6. Sınıf', yas: '10-12', parca: [24, 30] },
];
const etiket = (yas, basamak = 0) => `${YASLAR[yas - 1].ad} · ${YASLAR[yas - 1].parca[basamak]} parça`;

/* Oyunu açar; yaş 1 değilse yaş çipine basar (çocuğun yolu), basamak 1 istenirse test kancasıyla kurar. */
async function oyunuAc(page, yas = 1, basamak = 0) {
    await page.goto('/?oyun=yapboz');
    await expect(page.locator('body')).toHaveAttribute('data-active-game', 'yapboz');
    await expect(page.locator('.yb-galeri')).toBeVisible();
    if (yas !== 1) await page.locator(`.yb-yas[data-seviye="${yas}"]`).click();
    if (basamak) await page.evaluate((b) => Yapboz.__basamak(b), basamak);
    await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(yas, basamak));
}

async function resimSec(page, id) {
    await page.locator(`.yb-kart[data-id="${id}"]`).click();
    await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
    return durum(page);
}

async function surukle(page, x0, y0, x1, y1) {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 });
    await page.mouse.move(x1, y1, { steps: 4 });
    await page.mouse.up();
}

/* Resim seçme ekranındaki sıra (gruplar sırayla) ve bir resimden sonra gelecek olan: grup verilirse o grubun içinde, sonuncudan başa. */
const SIRALI = KAYIT.gruplar.flatMap((g) => KAYIT.resimler.filter((r) => r.grup === g.id));
function siradaki(id, grup) {
    const liste = grup ? SIRALI.filter((r) => r.grup === grup) : SIRALI;
    return liste[(liste.findIndex((r) => r.id === id) + 1) % liste.length];
}

/* Tepsideki (sırada beklemeyen) parçaları tek tek yerine sürükler; yapboz bitince durur. */
async function hepsiniYerlestir(page) {
    let d = await durum(page);
    for (let i = 0; i < 80 && !d.bitti; i++) {
        const p = d.parcalar.find((x) => !x.yerinde && !x.sirada);
        expect(p, `görünen parça kalmadı (yerleşen ${d.yerlesen}, sırada ${d.sirada})`).toBeTruthy();
        await surukle(page, p.x, p.y, p.evX, p.evY);
        d = await durum(page);
    }
    return d;
}

/* Bitiş panosu: kutlama penceresi AÇILMAZ; tepsinin yerinde yıldızlar + "sıradaki resim" düğmesi görünür ve oraya sığar. */
async function bitisPanosu(page, yildiz, sonraki) {
    await expect(page.locator('.yb-sahne')).toHaveClass(/yb-bitti/);
    await expect(page.locator('.yb-altyazi')).toBeVisible();
    await expect(page.locator('.yb-yildizlar')).toHaveAttribute('aria-label', `3 üzerinden ${yildiz} yıldız`);
    await expect(page.locator('.yb-yildiz:not(.yb-yildiz-bos)')).toHaveCount(yildiz);
    await expect(page.locator('.yb-yildiz')).toHaveCount(3);
    const dugme = page.locator('.yb-sonraki');
    await expect(dugme).toBeVisible();
    await expect(dugme).toHaveAttribute('aria-label', `Sıradaki resim: ${sonraki.ad}`);
    await expect(dugme).toHaveAttribute('data-id', sonraki.id);
    await expect(page.locator('#level-complete'), 'kutlama penceresi açılmaz').toBeHidden();
    // hazır ikonlar (yıldız, ok) ve sıradaki resmin küçüğü gerçekten yüklenir
    for (const img of await page.locator('.yb-yildiz, .yb-sonraki img').all()) {
        await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth), await img.getAttribute('src')).toBeGreaterThan(0);
    }
    // giriş animasyonu bitince: panonun görünen her öğesi tepsinin yerinde kalır (tahtaya / ekran dışına taşmaz), düğme parmakla basılacak boyda
    await expect.poll(() => page.evaluate(() => document.querySelector('.yb-altyazi').getAnimations().every((a) => a.playState === 'finished'))).toBe(true);
    const olcu = await page.evaluate(() => {
        const k = Yapboz.__durum().tepsiKutu;
        const kutular = [...document.querySelector('.yb-altyazi').children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => c.getBoundingClientRect());
        const d = document.querySelector('.yb-sonraki').getBoundingClientRect();
        return {
            ust: Math.min(...kutular.map((b) => b.top)) - k.y, alt: k.y + k.h - Math.max(...kutular.map((b) => b.bottom)),
            sol: Math.min(...kutular.map((b) => b.left)) - k.x, sag: k.x + k.w - Math.max(...kutular.map((b) => b.right)),
            dugmeEn: d.width, dugmeBoy: d.height,
        };
    });
    for (const kenar of ['ust', 'alt', 'sol', 'sag']) expect(olcu[kenar], `bitiş panosu tepsinin yerine sığar (${kenar})`).toBeGreaterThanOrEqual(-1);
    expect(olcu.dugmeBoy, '"sıradaki resim" düğmesi parmakla basılacak boyda').toBeGreaterThanOrEqual(44);
    expect(olcu.dugmeEn).toBeGreaterThanOrEqual(44);
}

/* Tepsideki parçaların kulakları kesikli çerçevenin dışına taşmaz (yuvalar çerçeveden kulak payı kadar içeride). */
function kulaklarTepside(d) {
    const pay = 0.5 + 3 * 0.1 + 0.035;                       // yarım hücre + kulak (3 × KULAK) + kesim oynaması
    const yx = d.hucre[0] * d.olcek * pay; const yy = d.hucre[1] * d.olcek * pay;
    const k = d.tepsiKutu;
    for (const p of d.parcalar.filter((q) => !q.yerinde && !q.sirada)) {
        expect(p.x - yx, 'kulak tepsinin solundan taşmaz').toBeGreaterThanOrEqual(k.x - 1);
        expect(p.x + yx, 'kulak tepsinin sağından taşmaz').toBeLessThanOrEqual(k.x + k.w + 1);
        expect(p.y - yy, 'kulak tepsinin üstünden taşmaz').toBeGreaterThanOrEqual(k.y - 1);
        expect(p.y + yy, 'kulak tepsinin altından taşmaz').toBeLessThanOrEqual(k.y + k.h + 1);
    }
    // yuvaların alanı görünen çerçevenin içinde
    expect(d.tepsi.x >= k.x && d.tepsi.y >= k.y && d.tepsi.x + d.tepsi.w <= k.x + k.w && d.tepsi.y + d.tepsi.h <= k.y + k.h).toBe(true);
}

test.describe('resim kaydı (tarayıcısız)', () => {
    test('üretilen liste kayıtla aynı; her resmin dosyası, alt metni ve izinli lisansı var', () => {
        const V = uretilenListe();
        expect(V.gruplar).toEqual(KAYIT.gruplar.map((g) => ({ id: g.id, ad: g.ad })));
        expect(V.resimler.map((r) => r.id)).toEqual(KAYIT.resimler.map((r) => r.id));
        expect(new Set(V.resimler.map((r) => r.id)).size, 'tekrar eden resim kimliği').toBe(V.resimler.length);
        expect(V.resimler.length, 'en az 12 resim').toBeGreaterThanOrEqual(12);
        for (const g of V.gruplar) expect(V.resimler.some((r) => r.grup === g.id), `grup boş: ${g.id}`).toBe(true);
        // arayüz ikonları hazır setten (data/icons.json "dosyalar"): her grubun çipi/başlığı + oyunun kullandıkları
        const kayitliIkon = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'icons.json'), 'utf8')).dosyalar;
        for (const ad of [...V.gruplar.map((g) => `grup-${g.id}`), 'hepsi', 'geri', 'ileri', 'goz', 'kutlama']) {
            const yol = `assets/images/oyun/yapboz/${ad}.svg`;
            expect(fs.existsSync(path.join(ROOT, yol)), `ikon yok: ${yol}`).toBe(true);
            expect(kayitliIkon[yol], `ikon kayıtsız (elle çizim olmasın): ${yol}`).toBeTruthy();
        }
        for (const k of KAYIT.resimler) {
            const r = V.resimler.find((x) => x.id === k.id);
            expect(r, k.id).toMatchObject({ grup: k.grup, ad: k.ad, alt: k.alt, altyazi: k.altyazi, dosya: k.dosya, kucuk: k.kucuk, en: k.en, boy: k.boy });
            expect(k.alt.trim().length, `${k.id}: alt metin`).toBeGreaterThan(10);
            expect(k.altyazi.trim().length, `${k.id}: altyazı (yapan)`).toBeGreaterThan(3);
            expect(Math.max(k.en, k.boy) / Math.min(k.en, k.boy), `${k.id}: en-boy oranı`).toBeLessThanOrEqual(KAYIT.olcu.enCokOran + 0.01);
            expect(k.kunye.lisans, `${k.id}: lisans`).toMatch(IZINLI_LISANS);
            expect(k.kunye.adres, `${k.id}: kaynak adresi`).toMatch(/^https:\/\/(?:commons\.wikimedia\.org|www\.metmuseum\.org)\//);
            for (const f of [k.dosya, k.kucuk]) {
                expect(f, k.id).toMatch(/^assets\/images\/yapboz\/(?:kucuk\/)?[a-z0-9-]+\.jpg$/);
                expect(fs.existsSync(path.join(ROOT, f)), `dosya yok: ${f}`).toBe(true);
            }
        }
    });
});

test.describe('oyun (/?oyun=yapboz)', () => {
    test('resim seçme: her grup ve kart çizilir, küçük resimler yüklenir', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await expect(page.locator('#game-title')).toHaveText('Yapboz');
        await expect(page.locator('.yb-grup-ad')).toHaveText(KAYIT.gruplar.map((g) => g.ad));
        await expect(page.locator('.yb-kart')).toHaveCount(KAYIT.resimler.length);
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(1));
        // lazy yükleme: her kartı görünür yapıp resmin gerçekten çözüldüğünü doğrula
        for (const r of KAYIT.resimler) {
            const img = page.locator(`.yb-kart[data-id="${r.id}"] img`);
            await img.scrollIntoViewIfNeeded();
            await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth), `${r.id}: küçük resim`).toBeGreaterThan(100);
        }
        expect(hatalar).toEqual([]);
    });

    test('yaş seviyeleri: yaş çipi parça sayısını belirler, motor ve yıldız seçili yaşı izler; 3 yıldız üst basamağa çıkarır, 1 yıldız indirir; seçim kaydedilir, yoksa hub\'ın yaş rafı', async ({ page, hatalar }) => {
        test.slow();
        await oyunuAc(page);
        // seviyeler sitenin yaş raflarıyla aynı (ad + yaş aralığı); dört çip, ilki seçili
        expect(await page.evaluate(() => Yapboz.levels.map((s) => [s.raf, s.ad, s.yas]))).toEqual(YASLAR.map((y) => [y.raf, y.ad, y.yas]));
        expect(await page.evaluate(() => JSON.stringify(Yapboz.levels.map((s) => [s.raf, s.ad, s.yas])) === JSON.stringify(GAME_SHELVES.map((s) => [s.id, s.label, s.yas]))), 'Yapboz seviyeleri = yaş rafları').toBe(true);
        expect(await page.evaluate(() => Yapboz.levels.map((s) => s.basamak.map(([u, k]) => u * k)))).toEqual(YASLAR.map((y) => y.parca));
        const yasCip = page.locator('.yb-yas');
        const seciliYas = page.locator('.yb-yas[aria-pressed="true"]');
        await expect(yasCip).toHaveText(YASLAR.map((y) => `${y.yas}yaş`));
        await expect(page.locator('.yb-yaslar')).toHaveAttribute('aria-label', 'Yaş seviyesi');
        await expect(yasCip.nth(2)).toHaveAttribute('aria-label', '8-10 yaş, 3-4. Sınıf');
        await expect(seciliYas).toHaveText('4-6yaş');
        await expect(seciliYas).toHaveCount(1);
        await expect(page.locator('#toolbar-level .level-dot')).toHaveCount(4);

        // her yaşın ilk basamağı: etiket + motorun seviyesi + kayıt
        for (const no of [2, 3, 4, 1, 3]) {
            await yasCip.nth(no - 1).click();
            await expect(seciliYas).toHaveText(`${YASLAR[no - 1].yas}yaş`);
            await expect(seciliYas).toHaveCount(1);
            await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(no));
            await expect(page.locator('#toolbar-level .level-dot').nth(no - 1)).toHaveClass(/active/);
            expect(await page.evaluate(() => [GameEngine.getCurrentLevel(), Progress.getSettings().yapbozYas, GameEngine.getScore().total])).toEqual([no, no, YASLAR[no - 1].parca[0]]);
        }

        // 8-10 yaş: 16 parça (4 × 4), soluk resim kapalı başlar; hatasız bitince yıldız 3. seviyeye yazılır, sıradaki resim 20 parça
        await page.evaluate(() => Yapboz.__bekle(1200));
        let d = await resimSec(page, 'kizil-panda');
        expect(d).toMatchObject({ sut: 4, sat: 4, n: 16, seviye: 3, basamak: 0 });
        await expect(page.locator('.yb-sahne')).not.toHaveClass(/yb-hayal-acik/);
        d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ yerlesen: 16, iska: 0, bitti: true, seviye: 3, basamak: 1, sonrakiParca: 20 });
        expect(await page.evaluate(() => [1, 2, 3, 4].map((s) => Progress.getLevelStars('yapboz', s)).concat(GameEngine.getCurrentLevel()))).toEqual([0, 0, 3, 0, 3]);
        const ikinci = siradaki('kizil-panda');
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 8000 }).toBe(ikinci.id);
        d = await durum(page);
        expect(d).toMatchObject({ sut: 5, sat: 4, n: 20, seviye: 3, basamak: 1, bitti: false });
        await page.evaluate(() => Yapboz.__bekle(60000));       // aşağıdaki pano denetimi geçişle yarışmasın

        // çok zorlanan çocuk (hata > parça sayısı → 1 yıldız) yaşının ilk basamağına iner: sıradaki resim yine 16 parça
        const yanlis = d.parcalar.find((p) => p.sat === 0 && p.sut === 0);
        const baskaHucre = d.parcalar.find((p) => p.sat === 3 && p.sut === 4);
        for (let i = 0; i < 21; i++) await surukle(page, yanlis.x, yanlis.y, baskaHucre.evX, baskaHucre.evY);
        expect(await durum(page)).toMatchObject({ yerlesen: 0, iska: 21 });
        d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ yerlesen: 20, iska: 21, bitti: true, seviye: 3, basamak: 0, sonrakiParca: 16 });
        await expect(page.locator('.yb-yildizlar')).toHaveAttribute('aria-label', '3 üzerinden 1 yıldız');
        expect(await page.evaluate(() => Progress.getLevelStars('yapboz', 3)), 'en iyi yıldız korunur').toBe(3);
        await page.locator('.yb-geri').click();
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(3, 0));
        await expect(seciliYas).toHaveText('8-10yaş');

        // oyun yeniden açılınca (hub hep 1. seviyeyle açar) kayıtlı yaş gelir
        await page.evaluate(() => GameEngine.startGame(Yapboz, 1));
        await expect(page.locator('.yb-yas[aria-pressed="true"]')).toHaveText('8-10yaş');
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(3));
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(3);
        await expect(page.locator('#toolbar-level .level-dot').nth(2)).toHaveClass(/active/);

        // kayıt yoksa hub'da seçili yaş rafı; o da yoksa ("Hepsi") en küçükler
        await page.evaluate(() => { Progress.saveSetting('yapbozYas', null); localStorage.setItem('bo_shelf', 'sinif-1-2'); GameEngine.startGame(Yapboz, 1); });
        await expect(page.locator('.yb-yas[aria-pressed="true"]')).toHaveText('6-8yaş');
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(2));
        expect(await page.evaluate(() => [GameEngine.getCurrentLevel(), Progress.getSettings().yapbozYas]), 'raftan gelen yaş kayda yazılmaz').toEqual([2, null]);
        await page.evaluate(() => { localStorage.setItem('bo_shelf', 'hepsi'); GameEngine.startGame(Yapboz, 1); });
        await expect(page.locator('.yb-yas[aria-pressed="true"]')).toHaveText('4-6yaş');
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(1));

        // en dar telefon (320 px): dört çip tek satırda, yazı çipe sığar, sayfa yana taşmaz
        await page.setViewportSize({ width: 320, height: 568 });
        const dar = await page.evaluate(() => ({
            sayfaEn: document.documentElement.scrollWidth,
            cipler: [...document.querySelectorAll('.yb-yas')].map((c) => { const k = c.getBoundingClientRect(); return { x: k.left, y: k.top, w: k.width, h: k.height, tasma: c.scrollWidth - c.clientWidth }; }),
        }));
        expect(dar.sayfaEn).toBeLessThanOrEqual(320);
        for (const c of dar.cipler) {
            expect(c.y, '320 px: yaş çipleri tek satırda').toBe(dar.cipler[0].y);
            expect(c.w, '320 px: yaş çipi genişliği').toBeGreaterThanOrEqual(44);
            expect(c.h, '320 px: yaş çipi yüksekliği').toBeGreaterThanOrEqual(44);
            expect(c.tasma, '320 px: yazı çipe sığar').toBeLessThanOrEqual(1);
            expect(c.x >= 0 && c.x + c.w <= 320.5, '320 px: yaş çipi ekranın içinde').toBe(true);
        }
        expect(hatalar).toEqual([]);
    });

    test('grup çipleri: seçilen grubun resimleri kalır, yapbozdan dönünce aynı grup açık; "Hepsi" hepsini getirir', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const gorunenKart = page.locator('.yb-kart:visible');
        const basili = page.locator('.yb-cip[aria-pressed="true"]');
        await expect(page.locator('.yb-cip')).toHaveText(['Hepsi', ...KAYIT.gruplar.map((g) => g.ad)]);
        await expect(basili).toHaveText('Hepsi');
        await expect(gorunenKart).toHaveCount(KAYIT.resimler.length);
        // çiplerin, grup başlıklarının ve başlığın hazır ikonları gerçekten yüklenir
        for (const ikon of await page.locator('.yb-cip-ikon, .yb-grup-ikon, .yb-baslik-ikon').all()) {
            await ikon.scrollIntoViewIfNeeded();
            await expect.poll(() => ikon.evaluate((el) => el.complete && el.naturalWidth), await ikon.getAttribute('src')).toBeGreaterThan(0);
        }

        const uzay = KAYIT.resimler.filter((r) => r.grup === 'uzay');
        await page.locator('.yb-cip[data-grup="uzay"]').click();
        await expect(basili).toHaveText('Uzay');
        await expect(basili).toHaveCount(1);
        await expect(gorunenKart).toHaveCount(uzay.length);
        await expect(page.locator('.yb-grup:visible .yb-grup-ad')).toHaveText(['Uzay']);
        expect(await gorunenKart.evaluateAll((l) => l.map((k) => k.dataset.id))).toEqual(uzay.map((r) => r.id));

        // yapboz ekranı grubun rengini alır; "Resimler" ile dönünce aynı grup açık kalır
        await resimSec(page, uzay[0].id);
        await expect(page.locator('.yb-oyun')).toHaveAttribute('data-grup', 'uzay');
        const cerceve = await page.locator('.yb-tahta').evaluate((el) => getComputedStyle(el).boxShadow);
        expect(cerceve, 'tahtanın renkli çerçevesi').toContain('rgb(139, 92, 246)');
        await page.locator('.yb-geri').click();
        await expect(page.locator('.yb-galeri')).toBeVisible();
        await expect(basili).toHaveText('Uzay');
        await expect(gorunenKart).toHaveCount(uzay.length);

        await page.locator('.yb-cip[data-grup="hepsi"]').click();
        await expect(basili).toHaveText('Hepsi');
        await expect(gorunenKart).toHaveCount(KAYIT.resimler.length);
        await expect(page.locator('.yb-grup:visible .yb-grup-ad')).toHaveText(KAYIT.gruplar.map((g) => g.ad));
        expect(hatalar).toEqual([]);
    });

    test('sürükle-bırak: doğru yer oturur, yanlış hücre hata sayılır, tahta dışı sayılmaz; bitişte pencere açılmaz, 3 yıldız kaydedilir, sıradaki resim aynı yaşın üst basamağıyla (6 parça) kendiliğinden gelir', async ({ page, hatalar }) => {
        await oyunuAc(page);
        let d = await resimSec(page, 'kizil-panda');
        expect(d).toMatchObject({ resim: 'kizil-panda', sut: 2, sat: 2, n: 4, yerlesen: 0, iska: 0, bitti: false, seviye: 1, sonraki: null });
        expect(d.bekle, 'biten resim varsayılan 4 sn ekranda kalır').toBe(4000);
        await page.evaluate(() => Yapboz.__bekle(6000));        // pano denetimleri yavaş makinede süreyle yarışmasın
        await expect(page.locator('.yb-parca')).toHaveCount(4);
        await expect(page.locator('.yb-sayac')).toHaveText('0 / 4');
        await expect(page.locator('.yb-sahne'), 'ilk seviyede resmin soluk hali açık').toHaveClass(/yb-hayal-acik/);
        await expect(page.locator('.yb-ornek')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.yb-tahta-resim')).toHaveAttribute('alt', KAYIT.resimler.find((r) => r.id === 'kizil-panda').alt);
        // yapbozda sayfa kaymaz (parçanın saydam kenar payı kaydırma çubuğu çıkarmasın)
        expect(await page.locator('#game-area').evaluate((el) => getComputedStyle(el).overflowY)).toBe('hidden');
        kulaklarTepside(d);
        // parçalar tepside, tahtanın dışında başlar
        for (const p of d.parcalar) {
            expect(p.yerinde).toBe(false);
            expect(p.x >= d.tepsi.x && p.x <= d.tepsi.x + d.tepsi.w && p.y >= d.tepsi.y && p.y <= d.tepsi.y + d.tepsi.h, 'parça tepside').toBe(true);
        }

        // 1) yanlış hücre: (0,0) parçasını (1,1) hücresine bırak → hata, tepsiye döner
        const p00 = d.parcalar.find((p) => p.sat === 0 && p.sut === 0);
        const p11 = d.parcalar.find((p) => p.sat === 1 && p.sut === 1);
        await surukle(page, p00.x, p00.y, p11.evX, p11.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 0, iska: 1 });
        let q = d.parcalar.find((p) => p.sat === 0 && p.sut === 0);
        expect(q.yerinde).toBe(false);
        expect([Math.round(q.x), Math.round(q.y)], 'tepsideki yuvasına döner').toEqual([Math.round(p00.x), Math.round(p00.y)]);

        // 2) tahtanın dışına (tepsinin köşesine) bırakmak hata değil: çocuk vazgeçti
        await surukle(page, p00.x, p00.y, d.tepsi.x + 6, d.tepsi.y + 6);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 0, iska: 1 });

        // 3) doğru yer (merkezden biraz kaçık bırakınca da oturur)
        await surukle(page, p00.x, p00.y, p00.evX + 14, p00.evY - 11);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 1, iska: 1 });
        q = d.parcalar.find((p) => p.sat === 0 && p.sut === 0);
        expect(q.yerinde).toBe(true);
        expect([Math.round(q.x), Math.round(q.y)], 'tam yerine çekilir').toEqual([Math.round(q.evX), Math.round(q.evY)]);
        await expect(page.locator('.yb-sayac')).toHaveText('1 / 4');
        // yerleşmiş parça artık tutulamaz
        await surukle(page, q.x, q.y, d.tepsi.x + d.tepsi.w / 2, d.tepsi.y + 10);
        expect((await durum(page)).yerlesen).toBe(1);

        // 4) dokun-seç + dokun-yerleştir
        const p01 = d.parcalar.find((p) => p.sat === 0 && p.sut === 1);
        await page.mouse.click(p01.x, p01.y);
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(1);
        await page.mouse.click(p01.evX, p01.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 2, iska: 1 });
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(0);

        // 5) kalanlar → bitiş: pencere açılmaz; yıldız HEMEN seçili yaşa kaydedilir, yaş seviyesi değişmez (oyun sürüyor);
        //    3 yıldız → sıradaki resim yaşın üst basamağında (6 parça)
        const sonraki = siradaki('kizil-panda');
        for (const p of d.parcalar.filter((x) => !x.yerinde)) await surukle(page, p.x, p.y, p.evX, p.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 4, iska: 1, bitti: true, seviye: 1, basamak: 1, sonrakiParca: 6, sonraki: sonraki.id });
        expect(await page.evaluate(() => [Progress.getLevelStars('yapboz', 1), GameEngine.getCurrentLevel(), GameEngine.getState()]),
            '4 parçada 1 hata 3 yıldızı bozmaz').toEqual([3, 1, 'PLAYING']);
        await expect(page.locator('.yb-altyazi-ad')).toHaveText('Kızıl Panda');
        await bitisPanosu(page, 3, sonraki);
        await expect(page.locator('#toolbar-level .level-dot'), 'araç çubuğu: dört yaş seviyesi').toHaveCount(4);
        await expect(page.locator('#toolbar-level .level-dot').nth(0), 'araç çubuğu aynı yaş seviyesinde').toHaveClass(/active/);

        // süre dolunca sıradaki resim KENDİLİĞİNDEN gelir: aynı yaş, üst basamak (6 parça); resim seçmeye dönülmez
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 12000 }).toBe(sonraki.id);
        d = await durum(page);
        expect(d).toMatchObject({ n: 6, yerlesen: 0, iska: 0, bitti: false, seviye: 1, basamak: 1, sonraki: null });
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        await expect(page.locator('.yb-galeri')).toHaveCount(0);
        await expect(page.locator('.yb-sayac')).toHaveText('0 / 6');
        await expect(page.locator('.yb-parca')).toHaveCount(6);
        await expect(page.locator('#level-complete')).toBeHidden();
        for (const p of d.parcalar) expect(p.x >= d.tepsi.x && p.x <= d.tepsi.x + d.tepsi.w && p.y >= d.tepsi.y && p.y <= d.tepsi.y + d.tepsi.h, 'yeni resmin parçası tepside').toBe(true);

        // çocuk isterse "Resimler" ile resim seçmeye döner: aynı yaş seçili, etikette o an açılacak parça sayısı
        await page.locator('.yb-geri').click();
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(1, 1));
        await expect(page.locator('.yb-yas[aria-pressed="true"]')).toHaveText('4-6yaş');
        expect(await page.locator('#game-area').evaluate((el) => getComputedStyle(el).overflowY), 'resim listesi kayar').not.toBe('hidden');
        expect(hatalar).toEqual([]);
    });

    test('sıradaki resim: seçili grubun içinde kalır, sonuncudan başa döner; "Hepsi"de sıra sonraki gruba geçer; bitişte "Resimler"e dönünce geçiş olmaz', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.evaluate(() => Yapboz.__bekle(1500));        // kısa süre: yalnız durum okunur, pano denetlenmez
        const tasit = KAYIT.resimler.filter((r) => r.grup === 'tasit');
        await page.locator('.yb-cip[data-grup="tasit"]').click();
        await resimSec(page, tasit[tasit.length - 1].id);
        let d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ bitti: true, sonraki: tasit[0].id, bekle: 1500 });
        expect(siradaki(tasit[tasit.length - 1].id, 'tasit').id).toBe(tasit[0].id);
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 6000 }).toBe(tasit[0].id);
        expect(await durum(page)).toMatchObject({ n: 6, seviye: 1, bitti: false });
        await expect(page.locator('.yb-oyun')).toHaveAttribute('data-grup', 'tasit');

        // bu resmi de bitir; pano görünürken "Resimler"e dön: geçiş OLMAZ, yıldız yine de kaydedilmiştir
        await page.evaluate(() => Yapboz.__bekle(3000));
        d = await hepsiniYerlestir(page);
        expect(d, 'yaşın üst basamağı aşılmaz: 6 parçadan sonra yine 6').toMatchObject({ bitti: true, seviye: 1, basamak: 1, sonrakiParca: 6, sonraki: tasit[1].id });
        await expect(page.locator('.yb-sonraki')).toBeVisible();
        await page.locator('.yb-geri').click();
        await expect(page.locator('.yb-galeri')).toBeVisible();
        await page.waitForTimeout(3900);                         // bekleme + solma süresi geçti
        await expect(page.locator('.yb-galeri')).toBeVisible();
        expect(await durum(page), 'resim seçmedeyken yapboz kendiliğinden açılmaz').toBeNull();
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(1, 1));
        await expect(page.locator('.yb-cip[aria-pressed="true"]')).toHaveText('Taşıtlar');
        expect(await page.evaluate(() => [Progress.getLevelStars('yapboz', 1), Progress.getLevelStars('yapboz', 2), GameEngine.getCurrentLevel()]),
            'yıldız seçili yaşa yazılır; öbür yaşlara dokunulmaz').toEqual([3, 0, 1]);

        // "Hepsi" seçiliyken sıra gruplar arası sürer: ilk grubun son resminden sonra ikinci grubun ilk resmi
        await page.evaluate(() => { GameEngine.startGame(Yapboz, 1); Yapboz.__bekle(60000); });
        await page.locator('.yb-cip[data-grup="hepsi"]').click();
        const ilkGrup = KAYIT.resimler.filter((r) => r.grup === KAYIT.gruplar[0].id);
        const ikinciGrup = KAYIT.resimler.filter((r) => r.grup === KAYIT.gruplar[1].id);
        await resimSec(page, ilkGrup[ilkGrup.length - 1].id);
        d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ bitti: true, sonraki: ikinciGrup[0].id });
        await bitisPanosu(page, 3, ikinciGrup[0]);
        // beklemek istemeyen düğmeye basar: hemen geçer
        await page.locator('.yb-sonraki').click();
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 3000 }).toBe(ikinciGrup[0].id);
        expect(await durum(page)).toMatchObject({ n: 6, seviye: 1, bitti: false });
        await expect(page.locator('.yb-oyun')).toHaveAttribute('data-grup', KAYIT.gruplar[1].id);
        expect(hatalar).toEqual([]);
    });

    test('30 parça (10-12 yaş, üst basamak): hepsi yerindeyken tahtada delik yok, parçaların alanı tahtanın alanı; parça sayısı 30\'u aşmaz, resimler sürer', async ({ page, hatalar }) => {
        test.slow();
        await oyunuAc(page, 4, 1);
        await page.evaluate(() => Yapboz.__bekle(60000));       // ölçüm bitmeden sıradaki resme geçmesin
        let d = await resimSec(page, 'kapadokya');
        expect(d).toMatchObject({ sut: 6, sat: 5, n: 30 });
        await expect(page.locator('.yb-sahne'), 'üst seviyede soluk resim kapalı başlar').not.toHaveClass(/yb-hayal-acik/);
        // örnek resim düğmesi soluk resmi açar/kapatır
        await page.locator('.yb-ornek').click();
        await expect(page.locator('.yb-sahne')).toHaveClass(/yb-hayal-acik/);
        await page.locator('.yb-ornek').click();
        await expect(page.locator('.yb-sahne')).not.toHaveClass(/yb-hayal-acik/);
        // tepside her parçanın ayrı yuvası var
        const yuvalar = new Set(d.parcalar.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
        expect(yuvalar.size).toBe(30);

        // sonuncusu hariç hepsini yerleştir, sonra kesimi ölç
        const sirali = d.parcalar.slice();
        for (const p of sirali.slice(0, 29)) await surukle(page, p.x, p.y, p.evX, p.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 29, iska: 0, bitti: false });
        const son = sirali[29];
        // son parçayı da yerine koymadan ÖNCE: 29 parçayla tek bir parça biçiminde delik olmalı
        const olcum = () => page.evaluate(() => {
            const d = Yapboz.__durum();
            const olcek = 2;
            const c = document.createElement('canvas');
            c.width = Math.round(d.tahta.w * olcek); c.height = Math.round(d.tahta.h * olcek);
            const x = c.getContext('2d');
            let parcaAlani = 0;
            for (const el of document.querySelectorAll('.yb-parca.yb-yerinde canvas')) {
                const k = el.getBoundingClientRect();
                x.drawImage(el, (k.left - d.tahta.x) * olcek, (k.top - d.tahta.y) * olcek, k.width * olcek, k.height * olcek);
                // parçanın kendi alanı: tam opak pikseller (gölge en çok ~%45 opak → sayılmaz)
                const px = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
                let n = 0;
                for (let i = 3; i < px.length; i += 4) if (px[i] >= 200) n++;
                parcaAlani += n / ((el.width / k.width) * (el.height / k.height));
            }
            const px = x.getImageData(0, 0, c.width, c.height).data;
            let delik = 0;
            for (let yy = 4; yy < c.height - 4; yy++) {
                for (let xx = 4; xx < c.width - 4; xx++) if (px[(yy * c.width + xx) * 4 + 3] < 128) delik++;
            }
            return { delik: delik / (olcek * olcek), parcaAlani, tahtaAlani: d.tahta.w * d.tahta.h, hucreAlani: d.hucre[0] * d.hucre[1] };
        });
        const eksik = await olcum();
        expect(eksik.delik, 'bir parça eksikken o parça kadar delik').toBeGreaterThan(eksik.hucreAlani * 0.6);
        expect(eksik.delik).toBeLessThan(eksik.hucreAlani * 1.4);

        await surukle(page, son.x, son.y, son.evX, son.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 30, iska: 0, bitti: true });
        const tam = await olcum();
        expect(tam.delik, 'tahtada delik (komşu parçalar arasında boşluk)').toBeLessThan(tam.hucreAlani * 0.01);
        expect(tam.parcaAlani / tam.tahtaAlani, 'parça alanları toplamı / tahta alanı (üst üste binme ya da boşluk)').toBeGreaterThan(0.97);
        expect(tam.parcaAlani / tam.tahtaAlani).toBeLessThan(1.03);

        // en üst basamak: pencere yok; yıldız 4. seviyeye (10-12 yaş) yazılır, seviye değişmez, sıradaki resim yine 30 parça
        const sonraki = siradaki('kapadokya');
        expect(d).toMatchObject({ seviye: 4, basamak: 1, sonrakiParca: 30, sonraki: sonraki.id });
        expect(await page.evaluate(() => [Progress.getLevelStars('yapboz', 4), GameEngine.getCurrentLevel(), GameEngine.getState()])).toEqual([3, 4, 'PLAYING']);
        await bitisPanosu(page, 3, sonraki);
        await page.locator('.yb-sonraki').click();
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 3000 }).toBe(sonraki.id);
        expect(await durum(page)).toMatchObject({ n: 30, seviye: 4, yerlesen: 0, bitti: false });
        await expect(page.locator('#level-complete')).toBeHidden();
        expect(hatalar).toEqual([]);
    });

    test('dik resimde ızgara yer değiştirir; pencere küçülünce yerleşmiş parça yerinde, kalanlar tepside kalır; "Resimler" geri döner', async ({ page, hatalar }) => {
        await oyunuAc(page, 2, 1);                               // 1-2. sınıf, üst basamak: 4 × 3
        let d = await resimSec(page, 'kaplumbaga-terbiyecisi');
        expect(d, 'dik resim: 3 sütun × 4 satır').toMatchObject({ sut: 3, sat: 4, n: 12 });
        expect(d.tahta.h).toBeGreaterThan(d.tahta.w);
        const ilk = d.parcalar[5];
        await surukle(page, ilk.x, ilk.y, ilk.evX, ilk.evY);
        expect((await durum(page)).yerlesen).toBe(1);

        await page.setViewportSize({ width: 700, height: 520 });
        await expect.poll(async () => Math.round((await durum(page)).tahta.h), 'yeniden yerleşim').toBeLessThan(Math.round(d.tahta.h));
        d = await durum(page);
        expect(d.yerlesen).toBe(1);
        for (const p of d.parcalar) {
            if (p.yerinde) expect([Math.round(p.x), Math.round(p.y)]).toEqual([Math.round(p.evX), Math.round(p.evY)]);
            else expect(p.x >= d.tepsi.x && p.x <= d.tepsi.x + d.tepsi.w && p.y >= d.tepsi.y && p.y <= d.tepsi.y + d.tepsi.h, 'parça tepside').toBe(true);
        }
        kulaklarTepside(d);
        // tahta ve tepsi ekrana sığıyor, üst üste binmiyor
        const g = page.viewportSize();
        expect(d.tahta.x >= 0 && d.tahta.x + d.tahta.w <= g.width && d.tahta.y + d.tahta.h <= g.height).toBe(true);
        expect(d.tepsi.x + d.tepsi.w <= g.width + 1 && d.tepsi.y + d.tepsi.h <= g.height + 1).toBe(true);
        expect(d.yan ? d.tepsi.x >= d.tahta.x + d.tahta.w : d.tepsi.y >= d.tahta.y + d.tahta.h).toBe(true);
        // küçülmüş pencerede de sürükleme çalışır
        const sonraki = d.parcalar.find((p) => !p.yerinde);
        await surukle(page, sonraki.x, sonraki.y, sonraki.evX, sonraki.evY);
        expect((await durum(page)).yerlesen).toBe(2);

        await page.locator('.yb-geri').click();
        await expect(page.locator('.yb-galeri')).toBeVisible();
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(2, 1));
        expect(await durum(page), 'resim listesinde açık yapboz yok').toBeNull();
        // hub'a dönüş: oyun temizlenir, hata yok
        await page.locator('#game-home').click();
        await expect(page.locator('#hub')).toBeVisible();
        expect(hatalar).toEqual([]);
    });
});

test.describe('küçük ekran: sırada bekleyen parçalar', () => {
    test.use({ viewport: { width: 360, height: 640 } });

    test('30 parça tepsiye sığmaz: fazlası sırada bekler, parçalar küçülmez; oturan parçanın yuvasına sıradaki gelir; hepsi bitirilebilir', async ({ page, hatalar }) => {
        test.slow();
        await oyunuAc(page, 4, 1);
        await page.evaluate(() => Yapboz.__bekle(60000));
        let d = await resimSec(page, 'ayasofya');
        expect(d.n).toBe(30);
        expect(d.kapasite, 'tepsi 30 parçayı birden almaz').toBeLessThan(30);
        // üst şerit (geri · sayaç · örnek resim) dar ekrana sığar, sayaç tek satırda; 320 px'te de (geri düğmesi yalnız ok)
        const ustSerit = () => page.evaluate(() => {
            const k = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x0: r.left, x1: r.right, h: r.height }; };
            return { geri: k('.yb-geri'), sayac: k('.yb-sayac'), ornek: k('.yb-ornek'), en: innerWidth, yazi: getComputedStyle(document.querySelector('.yb-geri span')).display };
        });
        const sigar = (u, ad) => {
            expect(u.sayac.h, `${ad}: sayaç tek satır`).toBeLessThanOrEqual(48);
            expect(u.geri.x0 >= 0 && u.geri.x1 <= u.sayac.x0 && u.sayac.x1 <= u.ornek.x0 && u.ornek.x1 <= u.en + 10, `${ad}: üst şerit üst üste binmez, taşmaz`).toBe(true);
            expect(u.geri.x1 - u.geri.x0, `${ad}: geri düğmesi parmakla basılacak boyda`).toBeGreaterThanOrEqual(44);
        };
        let u = await ustSerit();
        sigar(u, '360 px');
        expect(u.yazi).not.toBe('none');
        await page.setViewportSize({ width: 320, height: 640 });
        await expect.poll(async () => (await ustSerit()).en).toBe(320);
        u = await ustSerit();
        sigar(u, '320 px');
        expect(u.yazi, '320 px: "Resimler" yazısı gizli, ok ikonu kalır').toBe('none');
        await expect(page.locator('.yb-geri')).toHaveAttribute('aria-label', 'Resimlere dön');
        await page.setViewportSize({ width: 360, height: 640 });
        await expect.poll(async () => Math.round((await durum(page)).tahta.w)).toBe(Math.round(d.tahta.w));
        d = await durum(page);
        expect(d.kapasite).toBeGreaterThanOrEqual(6);
        expect(d.sirada).toBe(30 - d.kapasite);
        expect(d.parcalar.filter((p) => p.sirada).length).toBe(d.sirada);
        // tepsideki parça parmakla tutulabilir boyda: kısa kenar ≥ 44 px ya da tahtadaki boyunun kendisi
        const kisa = Math.min(d.hucre[0], d.hucre[1]);
        expect(kisa * d.olcek).toBeGreaterThanOrEqual(Math.min(44, kisa) - 0.5);
        await expect(page.locator('.yb-sirada-sayi')).toHaveText(`+${d.sirada}`);
        await expect(page.locator('.yb-parca.yb-sirada')).toHaveCount(d.sirada);
        expect(await page.locator('.yb-parca.yb-sirada').first().evaluate((el) => getComputedStyle(el).visibility), 'sıradaki parça görünmez').toBe('hidden');
        // görünen parçaların yuvaları ayrı ve tepsinin içinde
        const gorunen = d.parcalar.filter((p) => !p.sirada);
        expect(new Set(gorunen.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)).size).toBe(d.kapasite);
        for (const p of gorunen) expect(p.x > d.tepsi.x && p.x < d.tepsi.x + d.tepsi.w && p.y > d.tepsi.y && p.y < d.tepsi.y + d.tepsi.h).toBe(true);
        kulaklarTepside(d);

        // bir parça oturunca: sıra bir azalır, boşalan yuvaya başka bir parça gelir
        const ilk = gorunen[0];
        const onceki = d.sirada;
        await surukle(page, ilk.x, ilk.y, ilk.evX, ilk.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 1, iska: 0, sirada: onceki - 1 });
        await expect(page.locator('.yb-sirada-sayi')).toHaveText(`+${onceki - 1}`);
        const gelen = d.parcalar.filter((p) => !p.yerinde && !p.sirada && Math.round(p.x) === Math.round(ilk.x) && Math.round(p.y) === Math.round(ilk.y));
        expect(gelen.length, 'boşalan yuvaya sıradaki parça geldi').toBe(1);
        expect([gelen[0].sat, gelen[0].sut]).not.toEqual([ilk.sat, ilk.sut]);

        // hep görünen parçalardan yerleştirerek bitir (sıra hiçbir zaman oyunu kilitlemez)
        for (let i = 0; i < 40 && !d.bitti; i++) {
            const p = d.parcalar.find((x) => !x.yerinde && !x.sirada);
            expect(p, `görünen parça kalmadı (yerleşen ${d.yerlesen}, sırada ${d.sirada})`).toBeTruthy();
            await surukle(page, p.x, p.y, p.evX, p.evY);
            d = await durum(page);
        }
        expect(d).toMatchObject({ yerlesen: 30, iska: 0, sirada: 0, bitti: true });
        await expect(page.locator('.yb-sirada-sayi')).toBeHidden();
        await bitisPanosu(page, 3, siradaki('ayasofya'));
        expect(hatalar).toEqual([]);
    });

    test('en sıkışık bitiş panosu: 320 px telefonda dik resim — ad, yıldızlar ve "sıradaki resim" tepsinin yerine sığar', async ({ page, hatalar }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await oyunuAc(page);
        await page.evaluate(() => Yapboz.__bekle(60000));
        let d = await resimSec(page, 'kaplumbaga-terbiyecisi');
        expect(d.tahta.h, 'dik resim').toBeGreaterThan(d.tahta.w);
        expect(d.tepsiKutu.h, 'tepsi alçak: pano sıkışık düzende').toBeLessThan(176);
        d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ yerlesen: 4, bitti: true });
        await bitisPanosu(page, 3, siradaki('kaplumbaga-terbiyecisi'));
        await expect(page.locator('.yb-altyazi')).toHaveClass(/yb-siki/);
        await expect(page.locator('.yb-altyazi-ikon'), 'alçak panoda süs ikonu yok').toBeHidden();
        await expect(page.locator('.yb-altyazi-ad')).toHaveText('Kaplumbağa Terbiyecisi');
        // yatay çevrilince (tepsi yanda, dar): düğmede yazı gizlenir, adı aria-label'da kalır; pano yine sığar
        await page.setViewportSize({ width: 568, height: 320 });
        await expect.poll(async () => (await durum(page)).yan).toBe(true);
        await expect(page.locator('.yb-altyazi')).toHaveClass(/yb-dar/);
        await expect(page.locator('.yb-sonraki-yazi')).toBeHidden();
        await bitisPanosu(page, 3, siradaki('kaplumbaga-terbiyecisi'));
        expect(hatalar).toEqual([]);
    });
});

test.describe('telefon (dokunmatik)', () => {
    // defaultBrowserType describe içinde verilemez (yeni worker ister); geri kalanı: 412×839, dokunmatik, mobil
    const { defaultBrowserType: _atla, ...telefon } = devices['Pixel 7'];
    test.use(telefon);

    test('resim seçme telefonda: çip satırı yatay kayar, sayfa yana taşmaz; çipler ve kartlar parmakla basılacak boyda', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const g = page.viewportSize();
        const olcu = await page.evaluate(() => {
            const kutu = (el) => { const k = el.getBoundingClientRect(); return { x: k.left, y: k.top, w: k.width, h: k.height }; };
            const satir = document.querySelector('.yb-cipler');
            return {
                sayfaEn: document.documentElement.scrollWidth,
                alanEn: document.getElementById('game-area').scrollWidth,
                satir: { kayar: satir.scrollWidth > satir.clientWidth + 1, tasma: getComputedStyle(satir).overflowX },
                cipler: [...document.querySelectorAll('.yb-cip')].map(kutu),
                yaslar: [...document.querySelectorAll('.yb-yas')].map(kutu),
                kartlar: [...document.querySelectorAll('.yb-kart')].slice(0, 6).map(kutu),
            };
        });
        // yaş çipleri: dördü tek satırda, ekranın içinde, parmakla basılacak boyda
        expect(olcu.yaslar.length).toBe(4);
        for (const y of olcu.yaslar) {
            expect(y.y, 'yaş çipleri tek satırda').toBe(olcu.yaslar[0].y);
            expect(y.w, 'yaş çipi genişliği').toBeGreaterThanOrEqual(44);
            expect(y.h, 'yaş çipi yüksekliği').toBeGreaterThanOrEqual(44);
            expect(y.x >= 0 && y.x + y.w <= g.width + 0.5, 'yaş çipi ekranın içinde').toBe(true);
        }
        expect(olcu.sayfaEn, 'sayfa yana taşmaz').toBeLessThanOrEqual(g.width);
        expect(olcu.alanEn, 'oyun alanı yana taşmaz').toBeLessThanOrEqual(g.width);
        expect(olcu.satir.kayar, 'çipler tek satırda, satır yatay kayar').toBe(true);
        expect(['auto', 'scroll']).toContain(olcu.satir.tasma);
        for (const c of olcu.cipler) expect(c.h, 'çip yüksekliği').toBeGreaterThanOrEqual(44);
        for (const k of olcu.kartlar) {
            expect(k.w, 'kart genişliği').toBeGreaterThanOrEqual(120);
            expect(k.x >= 0 && k.x + k.w <= g.width + 0.5, 'kart ekranın içinde').toBe(true);
        }
        expect(Math.abs(olcu.kartlar[0].h - olcu.kartlar[1].h), 'yan yana kartlar aynı boyda').toBeLessThan(1.5);

        // son çip satırı kaydırarak görünür olur ve parmakla seçilir
        const son = KAYIT.gruplar[KAYIT.gruplar.length - 1];
        const sonCip = page.locator(`.yb-cip[data-grup="${son.id}"]`);
        await sonCip.scrollIntoViewIfNeeded();
        await sonCip.tap();
        await expect(page.locator('.yb-cip[aria-pressed="true"]')).toHaveText(son.ad);
        await expect(page.locator('.yb-kart:visible')).toHaveCount(KAYIT.resimler.filter((r) => r.grup === son.id).length);
        expect(await page.evaluate(() => window.scrollX), 'çip satırını kaydırmak sayfayı kaydırmaz').toBe(0);
        expect(hatalar).toEqual([]);
    });

    test('parmakla sürükleme: sayfa kaymaz, parça parmağın üstünde taşınır ve yerine oturur; dokun-dokun da çalışır', async ({ page, hatalar }) => {
        await oyunuAc(page, 1, 1);                               // anaokulu, üst basamak: 3 × 2
        await page.evaluate(() => Yapboz.__bekle(60000));
        let d = await resimSec(page, 'zebra');
        expect(d).toMatchObject({ sut: 3, sat: 2, n: 6, yan: false });
        expect(d.tepsi.y, 'dik ekranda tepsi tahtanın altında').toBeGreaterThanOrEqual(d.tahta.y + d.tahta.h);
        const g = page.viewportSize();
        expect(d.tahta.x >= 0 && d.tahta.x + d.tahta.w <= g.width, 'tahta ekrana sığar').toBe(true);
        expect(d.tepsi.y + d.tepsi.h <= g.height + 1, 'tepsi ekrana sığar').toBe(true);
        kulaklarTepside(d);
        expect(await page.locator('.yb-sahne').evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');

        const cdp = await page.context().newCDPSession(page);
        const dokun = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }] });
        const parmakla = async (x0, y0, x1, y1) => {
            await dokun('touchStart', x0, y0);
            for (let i = 1; i <= 8; i++) await dokun('touchMove', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8);
            await dokun('touchEnd');
        };
        const kayma = () => page.evaluate(() => [window.scrollY, document.getElementById('game-area').scrollTop]);

        // parça parmağın 0,55 hücre ÜSTÜNDE taşınır → parmağı hedefin o kadar altına götür
        const p = d.parcalar[0];
        await parmakla(p.x, p.y, p.evX, p.evY + d.hucre[1] * 0.55);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 1, iska: 0 });
        expect(await kayma(), 'sürüklerken sayfa kaymadı').toEqual([0, 0]);

        // dokun-seç + dokun-yerleştir (sürüklemeyi beceremeyen küçükler için)
        const q = d.parcalar.find((x) => !x.yerinde);
        await page.touchscreen.tap(q.x, q.y);
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(1);
        await page.touchscreen.tap(q.evX, q.evY);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 2, iska: 0 });

        // kalanları parmakla bitir
        for (const r of d.parcalar.filter((x) => !x.yerinde)) await parmakla(r.x, r.y, r.evX, r.evY + d.hucre[1] * 0.55);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 6, bitti: true });
        // bitiş: pencere yok; "sıradaki resim" düğmesine dokununca hemen gelir — aynı yaş, parça sayısı 6'da kalır.
        // Yukarıdaki sürüklemeler parmağı hareket ederken kaldırır (savurma); Chromium bunun ardından gelen ilk dokunuşta
        // `click` ÜRETMEZ (yalnız pointerdown/pointerup) — düğme yine de çalışmalı (pointerup yolu).
        const sonraki = siradaki('zebra');
        await bitisPanosu(page, 3, sonraki);
        await page.locator('.yb-sonraki').tap();
        await expect.poll(async () => (await durum(page))?.resim, { timeout: 3000 }).toBe(sonraki.id);
        d = await durum(page);
        expect(d).toMatchObject({ n: 6, seviye: 1, yerlesen: 0, bitti: false });
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        expect(await kayma(), 'geçişte sayfa kaymadı').toEqual([0, 0]);
        kulaklarTepside(d);
        expect(hatalar).toEqual([]);
    });
});
