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
   - kayıt: yarım yapboz saklanır ve kaldığı yerden sürer, biten resim kartta yıldızla görünür, sıradaki önce yapılmamış; üst çubuk panoyla aynı;
   - klavyeyle baştan sona oynanır; sağ tık menüsü açılmaz; yavaş / kopan ağda küçük resimle oynanır, "Bir daha dene";
     ağ menü açıldıktan sonra kopsa da düğme ikonları görünür, inmeyen ikonun yerinde kırık resim çıkmaz;
   - tablette parmak doğru gözdeyken parça oturur; tepside duran başparmak ötekini engellemez, iki parmak iki parça taşır;
   - telefonda çip satırı yatay kayar (sayfa yana taşmaz), çipler ve kartlar parmakla basılacak boyda.
   Kural denetimi (kayıt metni, bırakma kararı, klavyede tepsi) tarayıcısız: node tests/yapboz-motor.mjs.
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
    // Ekran kartsız WebKit galeriyi (72 fotoğraf, jöle gölgeler) iki kat yoğunlukta saniyede 1-2 kare çizer: orada tek kat yeter
    deviceScaleFactor: async ({ deviceScaleFactor, browserName }, use) => { await use(browserName === 'webkit' ? 1 : deviceScaleFactor); },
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

test.beforeEach(({ browserName }) => { if (browserName === 'webkit') test.setTimeout(240000); });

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

/* Birden çok parmak. Chromium'da gerçek dokunma olayları (CDP); öbür motorlarda aynı sıradaki pointer olayları.
   bas / oynat / kaldir(no, x, y): `no` parmağın numarası, öteki parmaklar yerinde durur. */
async function parmaklar(page) {
    const chromium = page.context().browser().browserType().name() === 'chromium';
    const cdp = chromium ? await page.context().newCDPSession(page) : null;
    const gonder = async (tur, no, x, y) => {
        const nokta = { x: Math.round(x), y: Math.round(y) };
        if (cdp) {                                           // yalnız değişen parmak bildirilir: listeye yazılan her nokta basmış / kalkmış sayılır
            await cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: [{ ...nokta, id: no }] });
            return;
        }
        await page.evaluate(([olay, id, n]) => {
            window.__hedef = window.__hedef || {};
            if (olay === 'pointerdown') { window.__ilk = window.__ilk || id; window.__hedef[id] = document.elementFromPoint(n.x, n.y); }
            const isPrimary = window.__ilk === id;           // ekrana ilk değen parmak
            if (olay === 'pointerup' && isPrimary) window.__ilk = 0;
            window.__hedef[id].dispatchEvent(new PointerEvent(olay, { pointerId: 100 + id, pointerType: 'touch', isPrimary, clientX: n.x, clientY: n.y, button: 0, bubbles: true, cancelable: true }));
        }, [{ touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[tur], no, nokta]);
    };
    const el = {
        bas: (no, x, y) => gonder('touchStart', no, x, y),
        oynat: async (no, x0, y0, x1, y1) => { for (let i = 1; i <= 8; i++) await gonder('touchMove', no, x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); },
        kaldir: (no, x = 0, y = 0) => gonder('touchEnd', no, x, y),
        surukle: async (no, x0, y0, x1, y1) => { await el.bas(no, x0, y0); await el.oynat(no, x0, y0, x1, y1); await el.kaldir(no, x1, y1); },
    };
    return el;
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
        await expect(page.locator('.yb-grup-metin')).toHaveText(KAYIT.gruplar.map((g) => g.ad));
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
        await expect(page.locator('.yb-grup:visible .yb-grup-metin')).toHaveText(['Uzay']);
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
        await expect(page.locator('.yb-grup:visible .yb-grup-metin')).toHaveText(KAYIT.gruplar.map((g) => g.ad));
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

test.describe('kayıt: yarım kalan ve biten resimler', () => {
    const kart = (page, id) => page.locator(`.yb-kart[data-id="${id}"]`);

    test('yarım yapboz sormadan saklanır: kartta "5 / 30", aynı yaşta kaldığı yerden (parça sayısı ve hata da) sürer; başka yaşta baştan; bitince silinir', async ({ page, hatalar }) => {
        test.slow();
        await oyunuAc(page, 4, 1);
        let d = await resimSec(page, 'kelebek');
        expect(d.n).toBe(30);
        const [a, b] = [d.parcalar[0], d.parcalar[29]];
        await surukle(page, a.x, a.y, b.evX, b.evY);                              // bir hata
        const konan = [3, 8, 14, 21, 27];
        for (const i of konan) { const p = (await durum(page)).parcalar[i]; await surukle(page, p.x, p.y, p.evX, p.evY); }
        expect(await durum(page)).toMatchObject({ yerlesen: 5, iska: 1 });
        await page.locator('.yb-geri').click();
        await expect(kart(page, 'kelebek').locator('.yb-kart-yarim')).toHaveText('5 / 30');
        await expect(kart(page, 'kelebek')).toHaveAttribute('aria-label', 'Kelebek, yarım, 30 parçadan 5 tanesi yerinde');
        await expect(kart(page, 'kelebek'), 'liste bırakılan resimden açılır').toBeInViewport({ ratio: 0.9 });
        await expect(page.locator('.yb-isaret')).toHaveCount(1);

        const ayni = async (ad) => {
            const e = await resimSec(page, 'kelebek');
            expect(e, ad).toMatchObject({ n: 30, yerlesen: 5, iska: 1, bitti: false });
            expect(e.parcalar.map((p, i) => (p.yerinde ? i : -1)).filter((i) => i >= 0), ad).toEqual(konan);
            for (const i of konan) expect([Math.round(e.parcalar[i].x), Math.round(e.parcalar[i].y)], 'yerleşmiş parça yerinde görünür').toEqual([Math.round(e.parcalar[i].evX), Math.round(e.parcalar[i].evY)]);
            await expect(page.locator('.yb-sayac')).toHaveText('5 / 30');
        };
        await ayni('"Resimler"den dönünce');
        // araç çubuğundaki evle çıkıp oyunu yeniden açınca: parça sayısı (30) da korunur
        await page.locator('#game-home').click();
        await expect(page.locator('#hub')).toBeVisible();
        await page.locator('.game-card[data-game="yapboz"]').first().click();
        await expect(page.locator('.yb-galeri-alt')).toHaveText(etiket(4, 0));
        await expect(kart(page, 'kelebek').locator('.yb-kart-yarim')).toHaveText('5 / 30');
        await ayni('evle çıkıp dönünce');
        // başka yaşta aynı resim baştan başlar, işaret de o yaşın
        await page.locator('.yb-geri').click();
        await page.locator('.yb-yas[data-seviye="1"]').click();
        await expect(page.locator('.yb-isaret')).toHaveCount(0);
        d = await resimSec(page, 'kelebek');
        expect(d).toMatchObject({ n: 4, yerlesen: 0, iska: 0 });

        // yarım kalan bitince: yıldız yazılır, yarım kaydı silinir; hatalar unutulmaz
        await page.evaluate(() => Yapboz.__bekle(60000));
        for (let i = 0; i < 2; i++) { const p = (await durum(page)).parcalar[i]; await surukle(page, p.x, p.y, p.evX, p.evY); }
        const son = (await durum(page)).parcalar[3]; const ilk = d.parcalar[0];
        for (let i = 0; i < 2; i++) await surukle(page, son.x, son.y, ilk.evX, ilk.evY);
        await page.locator('.yb-geri').click();
        await expect(kart(page, 'kelebek').locator('.yb-kart-yarim')).toHaveText('2 / 4');
        await resimSec(page, 'kelebek');
        d = await hepsiniYerlestir(page);
        expect(d).toMatchObject({ yerlesen: 4, iska: 2, bitti: true });
        await page.locator('.yb-geri').click();
        await expect(kart(page, 'kelebek').locator('.yb-kart-yarim')).toHaveCount(0);
        await expect(kart(page, 'kelebek').locator('.yb-kart-bitti img:not(.yb-yildiz-bos)')).toHaveCount(2);
        expect(await page.evaluate(() => Progress.getSettings().yapbozYarim), 'öbür yaşın yarımı durur').toEqual({ kelebek_4: '1.1.3,8,14,21,27' });
        d = await resimSec(page, 'kelebek');
        expect(d, 'biten resim yeniden açılınca baştan').toMatchObject({ n: 4, yerlesen: 0, iska: 0 });

        // bozuk kayıt oyunu bozmaz: yok sayılır
        await page.evaluate(() => { Progress.saveSetting('yapbozYarim', { kelebek_4: '1.0.99', zebra_1: 5 }); Progress.saveSetting('yapbozBiten', 'x'); GameEngine.startGame(Yapboz, 1); });
        await expect(page.locator('.yb-kart')).toHaveCount(KAYIT.resimler.length);
        await expect(page.locator('.yb-isaret')).toHaveCount(0);
        expect(await resimSec(page, 'zebra')).toMatchObject({ n: 4, yerlesen: 0 });
        expect(hatalar).toEqual([]);
    });

    test('biten resim kartta yıldızla görünür, grupta "1 / 18"; sıradaki resim önce yapılmamışlardan gelir; üst çubuk panoyla aynı yıldızı gösterir', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.evaluate(() => Yapboz.__bekle(60000));
        const hayvan = KAYIT.resimler.filter((r) => r.grup === 'hayvan');
        const sayi = page.locator('.yb-grup[data-grup="hayvan"] .yb-grup-sayi');
        const dolu = page.locator('#toolbar-stars .toolbar-star.earned');
        await expect(sayi).toHaveText(`0 / ${hayvan.length}`);
        await expect(page.locator('.yb-isaret')).toHaveCount(0);

        // ikinci hayvan bitti: kartında üç yıldız, grupta 1 / 18, üst çubukta da üç yıldız
        await resimSec(page, hayvan[1].id);
        await expect(dolu).toHaveCount(0);
        await hepsiniYerlestir(page);
        await expect(page.locator('.yb-yildizlar')).toHaveAttribute('aria-label', '3 üzerinden 3 yıldız');
        await expect(dolu, 'pano ile üst çubuk aynı').toHaveCount(3);
        await page.locator('.yb-geri').click();
        await expect(dolu).toHaveCount(0);
        await expect(sayi).toHaveText(`1 / ${hayvan.length}`);
        await expect(sayi).toHaveAttribute('aria-label', `${hayvan.length} resimden 1 tanesi bitti`);
        await expect(kart(page, hayvan[1].id).locator('.yb-kart-bitti img:not(.yb-yildiz-bos)')).toHaveCount(3);
        await expect(kart(page, hayvan[1].id)).toHaveAttribute('aria-label', `${hayvan[1].ad}, bitti, 3 üzerinden 3 yıldız`);
        await expect(kart(page, hayvan[2].id)).toHaveAttribute('aria-label', hayvan[2].ad);
        await expect(page.locator('.yb-isaret')).toHaveCount(1);

        // birinciden sonra bitmiş ikinci atlanır: üçüncü gelir
        await resimSec(page, hayvan[0].id);
        const d = await hepsiniYerlestir(page);
        expect(d.sonraki).toBe(hayvan[2].id);
        await page.locator('.yb-sonraki').click();
        await expect.poll(async () => (await durum(page))?.resim).toBe(hayvan[2].id);
        await expect(dolu, 'yeni resimde yıldızlar boşalır').toHaveCount(0);
        await page.locator('.yb-geri').click();
        await expect(sayi).toHaveText(`2 / ${hayvan.length}`);

        // işaretler seçili yaşındır; oynanmamış yaşlar üst çubukta yeşil (bitti) olmaz
        await page.locator('.yb-yas[data-seviye="4"]').click();
        await expect(page.locator('.yb-isaret')).toHaveCount(0);
        await expect(sayi).toHaveText(`0 / ${hayvan.length}`);
        await expect(page.locator('#toolbar-level .level-dot').nth(3)).toHaveClass(/active/);
        expect(await page.locator('#toolbar-level .level-dot').evaluateAll((l) => l.map((n) => n.classList.contains('done')))).toEqual([true, false, false, false]);
        // grubun hepsi bittiyse sıra bir sonrakiyle sürer
        await page.evaluate((ids) => { Progress.saveSetting('yapbozBiten', Object.fromEntries(ids.map((i) => [i, '1111']))); GameEngine.startGame(Yapboz, 1); }, KAYIT.resimler.map((r) => r.id));
        await page.locator('.yb-yas[data-seviye="1"]').click();
        await expect(sayi).toHaveText(`${hayvan.length} / ${hayvan.length}`);
        await resimSec(page, hayvan[3].id);
        expect((await hepsiniYerlestir(page)).sonraki).toBe(hayvan[4].id);
        expect(hatalar).toEqual([]);
    });
});

test.describe('klavye, sağ tık, ağ', () => {
    test('klavyeyle baştan sona: karta Enter, oklarla gez, Enter al, Enter koy; yanlış göz hata; bitince Enter sıradakini açar', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.evaluate(() => Yapboz.__bekle(60000));
        const imlec = page.locator('.yb-imlec');
        const kutu = async () => { const k = await imlec.boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2 }; };
        const bas = async (t) => { await page.keyboard.press(t); };
        const yerinde = (n) => expect.poll(async () => { const k = await kutu(); return Math.hypot(k.x - n.x, k.y - n.y) < 6; }, 'imleç yerinde').toBe(true);
        await page.locator('.yb-kart[data-id="kizil-panda"]').focus();
        await bas('Enter');
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeFocused();
        await expect(imlec, 'klavyeyle gelen çocuk nerede olduğunu görür').toBeVisible();
        let d = await durum(page);

        // tepside her parçaya ulaşılır (sağ ok sırayla gezer)
        const sirali = d.parcalar.slice().sort((a, b) => (Math.abs(a.y - b.y) > 3 ? a.y - b.y : a.x - b.x));
        for (const p of sirali) { await yerinde(p); await bas('ArrowRight'); }
        for (let i = 0; i < 4; i++) await bas('ArrowLeft');
        await yerinde(sirali[0]);

        // al → imleç tahtada, parça da onunla; bilerek yanlış göze koy: hata, parça seçili kalır
        const goz = (sat, sut) => { const p = d.parcalar.find((x) => x.sat === sat && x.sut === sut); return { x: p.evX, y: p.evY }; };
        const gotur = async (p) => {                    // imleci tahtanın sol üst gözüne al, oradan parçanın gözüne yürü
            await bas('ArrowLeft'); await bas('ArrowUp'); await yerinde(goz(0, 0));
            for (let i = 0; i < p.sut; i++) await bas('ArrowRight');
            for (let i = 0; i < p.sat; i++) await bas('ArrowDown');
            await yerinde(goz(p.sat, p.sut));
        };
        await bas('Enter');
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(1);
        const p0 = sirali[0];
        const yanlis = d.parcalar.find((p) => p.sat !== p0.sat && p.sut !== p0.sut);
        await gotur(yanlis);
        await bas('Enter');
        expect(await durum(page)).toMatchObject({ yerlesen: 0, iska: 1 });
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(1);
        await gotur(p0);
        await bas('Enter');
        expect(await durum(page)).toMatchObject({ yerlesen: 1, iska: 1 });
        await expect(imlec).toBeVisible();
        // vazgeçmek: tahtanın tepsiye bakan kenarından çıkınca imleç tepsiye döner, başka parça alınır
        await bas('Enter');
        d = await durum(page);
        expect(d.yan).toBe(true);
        for (let i = 0; i < d.sut; i++) await bas('ArrowRight');
        await expect.poll(async () => (await kutu()).x).toBeGreaterThan(d.tepsi.x);
        await bas('ArrowRight'); await bas('Enter');
        await expect(page.locator('.yb-parca.yb-secili')).toHaveCount(1);
        // dolu göze Enter hata sayılmaz
        const dolu = d.parcalar.find((p) => p.yerinde);
        await gotur(dolu); await bas('Enter');
        expect(await durum(page)).toMatchObject({ yerlesen: 1, iska: 1 });
        // kalanlar
        for (let i = 0; i < 6; i++) {
            const secili = await page.evaluate(() => [...document.querySelectorAll('.yb-parca')].findIndex((e) => e.classList.contains('yb-secili')));
            if (secili < 0) { await bas('Enter'); continue; }
            await gotur((await durum(page)).parcalar[secili]);
            await bas('Enter');
            if ((await durum(page)).bitti) break;
        }
        expect(await durum(page)).toMatchObject({ yerlesen: 4, iska: 1, bitti: true });
        await expect(page.locator('.yb-sonraki')).toBeFocused();
        await expect(imlec).toBeHidden();
        await bas('Enter');
        await expect.poll(async () => (await durum(page))?.resim).toBe(siradaki('kizil-panda').id);
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeFocused();
        // fareye geçince imleç kalkar; "Resimler"den dönen odak o resmin kartında
        const q = (await durum(page)).parcalar[0];
        await surukle(page, q.x, q.y, q.evX, q.evY);
        await expect(imlec).toBeHidden();
        expect((await durum(page)).yerlesen).toBe(1);
        await page.locator('.yb-geri').focus();
        await bas('Enter');
        await expect(page.locator(`.yb-kart[data-id="${siradaki('kizil-panda').id}"]`)).toBeFocused();
        expect(hatalar).toEqual([]);
    });

    test('galeride klavye: Enter sıradaki resmi açar (önce yarım kalan, sonra yapılmamış), ok tuşu o karta iner ve kartlar arasında gezer', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const bosalt = () => page.evaluate(() => { document.activeElement?.blur(); Yapboz.__bekle(60000); });
        const ilk = SIRALI.slice(0, 4).map((r) => r.id);
        const odakta = () => page.evaluate(() => document.activeElement.dataset.id);
        // ilk resim bitmiş → sıradaki ikinci
        await page.evaluate((id) => { Progress.saveSetting('yapbozBiten', { [id]: '3000' }); GameEngine.startGame(Yapboz, 1); }, ilk[0]);
        await bosalt();
        await page.keyboard.press('ArrowRight');
        await expect(page.locator(`.yb-kart[data-id="${ilk[1]}"]`)).toBeFocused();
        await page.keyboard.press('ArrowRight');
        expect(await odakta()).toBe(ilk[2]);
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowLeft');
        expect(await odakta()).toBe(ilk[0]);
        await page.keyboard.press('ArrowLeft');
        expect(await odakta(), 'başta kalır').toBe(ilk[0]);
        await page.keyboard.press('ArrowDown');
        const alttaki = await odakta();
        expect(SIRALI.findIndex((r) => r.id === alttaki), 'aşağı ok bir alt sıraya iner').toBeGreaterThan(2);
        await page.keyboard.press('ArrowUp');
        expect(await odakta()).toBe(ilk[0]);
        await bosalt();
        await page.keyboard.press('Enter');
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeFocused();
        expect((await durum(page)).resim).toBe(ilk[1]);
        // yarım kalan öne geçer
        await page.locator('.yb-geri').click();
        await page.evaluate((id) => { Progress.saveSetting('yapbozYarim', { [`${id}_1`]: '0.0.2' }); GameEngine.startGame(Yapboz, 1); }, ilk[3]);
        await bosalt();
        await page.keyboard.press('Enter');
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        expect(await durum(page)).toMatchObject({ resim: ilk[3], yerlesen: 1 });
        expect(hatalar).toEqual([]);
    });

    test('sağ tık (uzun basma) tarayıcı menüsünü açmaz: galeride ve yapbozda', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.evaluate(() => { window.__menu = []; window.addEventListener('contextmenu', (e) => window.__menu.push(e.defaultPrevented)); });
        await page.locator('.yb-kart').first().click({ button: 'right' });
        const d = await resimSec(page, 'zebra');
        await page.mouse.click(d.parcalar[0].x, d.parcalar[0].y, { button: 'right' });
        await page.mouse.click(d.tahta.x + 20, d.tahta.y + 20, { button: 'right' });
        await page.locator('.yb-ornek').click({ button: 'right' });
        expect(await page.evaluate(() => window.__menu)).toEqual([true, true, true, true]);
        expect(await durum(page)).toMatchObject({ yerlesen: 0, iska: 0 });
        expect(hatalar).toEqual([]);
    });

    test('yavaş / kopan ağ: büyük resim inmezse küçükle oynanır, inince yerine geçer; hiçbiri inmezse "Bir daha dene", ağ dönünce kendiliğinden', async ({ page }) => {
        const kapali = new Set(['yildizli-gece.jpg', 'fil.jpg']);
        let istek = 0; let bekleyen = null; let bekledi = false;
        // Oyun açılmadan kurulur: galeri küçük resimleri önceden indirip önbelleğe koymasın
        await page.route('**/assets/images/yapboz/**', async (r) => {
            const u = r.request().url();
            if (/yapboz\/kelebek\.jpg/.test(u) && !bekledi) { bekledi = true; await new Promise((c) => { bekleyen = c; }); return r.continue(); }
            if ([...kapali].some((k) => u.endsWith(k))) { istek++; return r.abort(); }
            return r.continue();
        });
        await oyunuAc(page);
        // büyüğü yolda: oyun küçük resimle başlar, bir parça konur; büyüğü gelince yerleşen parça yerinde kalır
        let d = await resimSec(page, 'kelebek');
        expect(d.buyukResim).toBe(false);
        const p = d.parcalar[0];
        await surukle(page, p.x, p.y, p.evX, p.evY);
        const tuval = () => page.evaluate(() => { const t = document.querySelector('.yb-parca.yb-yerinde canvas'); return t.getContext('2d').getImageData(t.width / 2 - 20, t.height / 2 - 20, 40, 40).data.reduce((a, b) => a + b, 0); });
        const once = await tuval();
        expect(once, 'küçük resimden kesilen parça boş değil').toBeGreaterThan(40 * 40 * 255);
        bekleyen();
        await expect.poll(async () => (await durum(page)).buyukResim).toBe(true);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 1, iska: 0 });
        await expect.poll(() => page.locator('.yb-tahta-resim').getAttribute('src')).toMatch(/yapboz\/kelebek\.jpg$/);

        // hiçbiri inmiyor: ikonlu düğme çıkar, her karede yeniden istek gitmez; ağ dönünce düğmeyle açılır
        await page.locator('.yb-geri').click();
        istek = 0;                                            // galerinin kendi istekleri sayılmasın
        await page.locator('.yb-kart[data-id="yildizli-gece"]').click();
        const dugme = page.locator('.yb-tekrar');
        await expect(dugme).toBeVisible();
        await expect(dugme).toHaveText('Bir daha dene');
        expect((await dugme.boundingBox()).height).toBeGreaterThanOrEqual(44);
        expect(istek, 'küçük + büyük: iki istek').toBeLessThanOrEqual(4);
        await expect(page.locator('.yb-ornek img').first(), 'kırık resim simgesi görünmez').toHaveCSS('visibility', 'hidden');
        const once2 = istek;
        await dugme.click();                                  // ağ hâlâ yok: yeniden istenir, düğme yine gelir
        await expect.poll(() => istek).toBeGreaterThan(once2);
        await expect(dugme).toBeVisible();
        kapali.delete('yildizli-gece.jpg');
        await page.evaluate(() => document.querySelector('.yb-tekrar')?.click());   // yavaş makinede resim bu arada kendiliğinden gelmiş olabilir
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        await expect(page.locator('.yb-ornek img').first(), 'örnek resim de gelir').toHaveCSS('visibility', 'visible');

        // "ağ geri geldi" haberi: düğmeye basmadan açılır
        await page.locator('.yb-geri').click();
        await page.locator('.yb-kart[data-id="fil"]').click();
        await expect(dugme).toBeVisible();
        kapali.clear();
        expect(await page.evaluate(() => { window.dispatchEvent(new Event('online')); return document.querySelector('.yb-sahne:not(.yb-hazir) .yb-yukleniyor')?.textContent; }), 'hemen yeniden ister').toBe('Resim geliyor…');
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        expect((await durum(page)).resim).toBe('fil');
    });

    /* Düğme ikonlarının hâli: indi mi (naturalWidth), görünüyor mu. `kirik`: ekranda kırık resim simgesi gösterecek resim sayısı. */
    const ikonHali = (page, secici) => page.evaluate((liste) => ({
        ikon: liste.map((s) => { const i = document.querySelector(s); return !!i && i.naturalWidth > 0 && i.checkVisibility({ visibilityProperty: true }) && i.getBoundingClientRect().width >= 20; }),
        kirik: [...document.querySelectorAll('.yb-oyun img[src]')].filter((i) => i.complete && !i.naturalWidth && getComputedStyle(i).visibility !== 'hidden').length,
    }), secici);
    const UC_DUGME = ['.yb-geri img', '.yb-ornek-goz', '.yb-tekrar img'];

    test('menü açıldıktan sonra ağ koparsa düğme ikonları yine görünür: "Resimler" oku, göz, "Bir daha dene", sıradaki resmin oku', async ({ page, context }) => {
        const inen = new Set();
        page.on('requestfinished', (r) => { const m = /\/(geri|goz|ileri|tekrar)\.(?:svg|webp)$/.exec(r.url()); if (m) inen.add(m[1]); });
        let kapali = true;                                    // bu iki kartın resmi menüde inmemiş olsun
        await page.route(/yapboz\/(?:kucuk\/)?(?:yildizli-gece|fil)\.jpg$/, (r) => (kapali ? r.abort() : r.continue()));
        await oyunuAc(page);
        await expect.poll(() => [...inen].sort(), 'dördü de menü açılınca iner').toEqual(['geri', 'goz', 'ileri', 'tekrar']);
        await context.setOffline(true);
        for (const kart of ['yildizli-gece', 'fil']) {        // ikinci kart: ikonlar yeniden kullanılınca da duruyor
            await page.locator(`.yb-kart[data-id="${kart}"]`).click();
            await expect(page.locator('.yb-tekrar')).toBeVisible();
            expect(await ikonHali(page, UC_DUGME), kart).toEqual({ ikon: [true, true, true], kirik: 0 });
            if (kart !== 'fil') await page.locator('.yb-geri').click();
        }
        kapali = false;
        await context.setOffline(false);                      // ağ döndü: resim kendiliğinden gelir
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        await context.setOffline(true);                       // yapboz sürerken koparsa bitiş panosundaki ok da görünür
        await page.evaluate(() => Yapboz.__bekle(60000));
        await hepsiniYerlestir(page);
        await expect(page.locator('.yb-bitti .yb-sonraki')).toBeVisible();
        expect(await ikonHali(page, ['.yb-geri img', '.yb-ornek-goz', '.yb-sonraki .yb-ikon'])).toEqual({ ikon: [true, true, true], kirik: 0 });
        await context.setOffline(false);
    });

    test('düğme ikonları hiç inmediyse kırık resim görünmez, 320 px telefonda ok yerine "Resimler" yazar; ağ dönünce ikonlar gelir', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        let kapali = true;
        await page.route(/\/(?:geri|goz|ileri|tekrar)\.(?:svg|webp)$|yapboz\/(?:kucuk\/)?yildizli-gece\.jpg$/, (r) => (kapali ? r.abort() : r.continue()));
        await oyunuAc(page);
        await page.locator('.yb-kart[data-id="yildizli-gece"]').click();
        await expect(page.locator('.yb-tekrar')).toBeVisible();
        await expect(page.locator('.yb-geri span')).toBeVisible();
        await expect.poll(() => ikonHali(page, UC_DUGME)).toEqual({ ikon: [false, false, false], kirik: 0 });
        const kutu = await page.evaluate(() => ['.yb-geri', '.yb-sayac', '.yb-ornek'].map((s) => { const k = document.querySelector(s).getBoundingClientRect(); return [k.left, k.right]; }));
        expect(kutu[0][0], 'yazılı düğme üst şeride sığar').toBeGreaterThanOrEqual(0);
        expect(kutu[1][0]).toBeGreaterThanOrEqual(kutu[0][1]);
        expect(kutu[2][0]).toBeGreaterThanOrEqual(kutu[1][1]);
        expect(kutu[2][1]).toBeLessThanOrEqual(320);
        kapali = false;
        await page.evaluate(() => { window.dispatchEvent(new Event('online')); });
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        await expect.poll(() => ikonHali(page, ['.yb-geri img', '.yb-ornek-goz'])).toEqual({ ikon: [true, true], kirik: 0 });
        await expect(page.locator('.yb-geri span'), 'yine yalnız ok').toBeHidden();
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
        // en küçük yazı 14 px (yaş, grup adları, işaretler)
        const kucuk = await page.evaluate(() => [...document.querySelectorAll('.yb-galeri *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.className));
        expect(kucuk, '14 px altı yazı').toEqual([]);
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
        await expect(page.locator('.yb-imlec'), 'klavye imleci parmakla oynayana görünmez').toBeHidden();
        expect(d.tepsi.y, 'dik ekranda tepsi tahtanın altında').toBeGreaterThanOrEqual(d.tahta.y + d.tahta.h);
        const g = page.viewportSize();
        expect(d.tahta.x >= 0 && d.tahta.x + d.tahta.w <= g.width, 'tahta ekrana sığar').toBe(true);
        expect(d.tepsi.y + d.tepsi.h <= g.height + 1, 'tepsi ekrana sığar').toBe(true);
        kulaklarTepside(d);
        expect(await page.locator('.yb-sahne').evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');

        const el = await parmaklar(page);
        const parmakla = (x0, y0, x1, y1) => el.surukle(1, x0, y0, x1, y1);
        const kayma = () => page.evaluate(() => [window.scrollY, document.getElementById('game-area').scrollTop]);

        // parça parmağın ÜSTÜNDE taşınır (gözün 0,55'i, en çok 44 px) → parmağı hedefin o kadar altına götür
        expect(d.parmakPayi).toBeCloseTo(Math.min(d.hucre[1] * 0.55, 44), 3);
        const p = d.parcalar[0];
        await parmakla(p.x, p.y, p.evX, p.evY + d.parmakPayi);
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
        for (const r of d.parcalar.filter((x) => !x.yerinde)) await parmakla(r.x, r.y, r.evX, r.evY + d.parmakPayi);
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

    test('savrularak bırakılan parçadan sonra "Resimler" ilk dokunuşta çalışır, altındaki karta hayalet dokunuş gitmez', async ({ page, hatalar }) => {
        await oyunuAc(page, 2);
        const d = await resimSec(page, 'zebra');
        const el = await parmaklar(page);
        const p = d.parcalar[0];
        await el.surukle(1, p.x, p.y, p.evX, p.evY + d.parmakPayi);
        const k = await page.locator('.yb-geri').boundingBox();
        await el.bas(1, k.x + 30, k.y + 20);
        await el.kaldir(1, k.x + 30, k.y + 20);
        await expect(page.locator('.yb-galeri')).toBeVisible();
        await expect(page.locator('.yb-kart[data-id="zebra"] .yb-kart-yarim')).toHaveText('1 / 9');
        await page.waitForTimeout(500);                              // hayalet tıklama gelecekse gelmiştir
        await expect(page.locator('.yb-galeri')).toBeVisible();
        expect(hatalar).toEqual([]);
    });
});

test.describe('tablet ve yatay telefon (dokunmatik)', () => {
    test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true });

    test('büyük parça parmaktan kopmaz: parmak doğru gözün neresinde olursa olsun parça oturur, hata yazılmaz', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.evaluate(() => Yapboz.__bekle(60000));
        const el = await parmaklar(page);
        for (const [id, oy] of [['penguen', 0.5], ['fil', 0.1], ['sincap', 0.9]]) {
            let d = await resimSec(page, id);
            for (let i = 0; i < d.n; i++) {
                d = await durum(page);
                const p = d.parcalar[i];
                await el.surukle(1, p.x, p.y, p.evX, p.evY + d.hucre[1] * (oy - 0.5));
            }
            d = await durum(page);
            expect(d, `${id}: parmak gözün %${oy * 100} yüksekliğinde`).toMatchObject({ yerlesen: d.n, iska: 0, bitti: true });
            expect(d.parmakPayi, 'parça parmağın en çok 44 px üstünde').toBeLessThanOrEqual(44);
            await page.locator('.yb-geri').click();
            await page.evaluate(() => Yapboz.__basamak(0));
        }
        // ikisi de yanlış gözde: hata; parmak tepside: vazgeçti
        let d = await resimSec(page, 'zebra');
        const [p, q] = [d.parcalar[0], d.parcalar[3]];
        await el.surukle(1, p.x, p.y, q.evX, q.evY);
        expect(await durum(page)).toMatchObject({ yerlesen: 0, iska: 1 });
        await el.surukle(1, p.x, p.y, d.tepsi.x + 40, d.tepsi.y + 20);
        d = await durum(page);
        expect(d).toMatchObject({ yerlesen: 0, iska: 1 });
        expect(hatalar).toEqual([]);
    });

    test('tepside duran başparmak ötekini engellemez: parça oturur, dokun-dokun çalışır; başparmak kalkınca parça seçilmez; iki parmak iki parça taşır', async ({ page, hatalar }) => {
        await page.setViewportSize({ width: 844, height: 390 });
        await oyunuAc(page, 3);
        let d = await resimSec(page, 'zebra');
        const el = await parmaklar(page);
        const T = [d.tepsiKutu.x + d.tepsiKutu.w - 8, d.tepsiKutu.y + d.tepsiKutu.h - 8];
        const uzaktaki = async (k = 0) => { d = await durum(page); return d.parcalar.filter((p) => !p.yerinde && !p.sirada).sort((a, b) => (a.x + a.y) - (b.x + b.y))[k]; };
        const secili = page.locator('.yb-parca.yb-secili');
        await el.bas(2, ...T);
        for (let i = 1; i <= 3; i++) {
            const p = await uzaktaki();
            await el.surukle(1, p.x, p.y, p.evX, p.evY + d.parmakPayi);
            expect(await durum(page), 'başparmak dururken parça oturur').toMatchObject({ yerlesen: i, iska: 0 });
        }
        const r = await uzaktaki();
        await el.bas(1, r.x, r.y); await el.kaldir(1, r.x, r.y);
        await expect(secili).toHaveCount(1);
        await el.bas(1, r.evX, r.evY); await el.kaldir(1, r.evX, r.evY);
        expect((await durum(page)).yerlesen).toBe(4);
        await el.kaldir(2, ...T);
        await expect(secili, 'duran parmağın kalkması dokunuş sayılmaz').toHaveCount(0);

        // başparmağın altındaki parça da alınabilir
        d = await durum(page);
        const alt = d.parcalar.filter((p) => !p.yerinde && !p.sirada).sort((a, b) => Math.hypot(a.x - T[0], a.y - T[1]) - Math.hypot(b.x - T[0], b.y - T[1]))[0];
        await el.bas(2, ...T);
        await el.surukle(1, alt.x, alt.y, alt.evX, alt.evY + d.parmakPayi);
        expect((await durum(page)).yerlesen).toBe(5);
        await el.kaldir(2, ...T);
        await expect(secili).toHaveCount(0);

        // başparmak tepside dururken düğmeler ve kartlar da çalışır (tarayıcı `click`i yalnız ilk parmağa üretir)
        const dokun = async (sec) => { const k = await page.locator(sec).boundingBox(); const [x, y] = [k.x + k.width / 2, k.y + k.height / 2]; await el.bas(1, x, y); await el.kaldir(1, x, y); };
        await el.bas(2, ...T);
        await dokun('.yb-ornek');
        await expect(page.locator('.yb-ornek')).toHaveAttribute('aria-pressed', 'true');
        await dokun('.yb-geri');
        await expect(page.locator('.yb-galeri')).toBeVisible();
        await dokun('.yb-kart[data-id="zebra"]');
        await expect(page.locator('.yb-sahne.yb-hazir')).toBeVisible();
        expect(await durum(page)).toMatchObject({ resim: 'zebra', yerlesen: 5 });
        await el.kaldir(2, ...T);

        // iki parmak aynı anda iki ayrı parça taşır, ikisi de oturur
        const a = await uzaktaki(0); const b = await uzaktaki(1);
        await el.bas(1, a.x, a.y); await el.bas(2, b.x, b.y);
        await el.oynat(1, a.x, a.y, a.evX, a.evY + d.parmakPayi);
        await el.oynat(2, b.x, b.y, b.evX, b.evY + d.parmakPayi);
        await el.kaldir(1, a.evX, a.evY + d.parmakPayi); await el.kaldir(2, b.evX, b.evY + d.parmakPayi);
        expect(await durum(page)).toMatchObject({ yerlesen: 7, iska: 0 });
        await expect(page.locator('.yb-parca.yb-havada')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });

    test('sığma: dik resmin örnek düğmesi 44 px, "+N" etiketi alçak ekranda da kesilmez, yazılar 14 px', async ({ page, hatalar }) => {
        await oyunuAc(page, 4, 1);
        await page.evaluate(() => Yapboz.__bekle(60000));
        let etiketli = 0;
        for (const [en, boy] of [[320, 568], [568, 274], [844, 390], [360, 640]]) {
            await page.setViewportSize({ width: en, height: boy });
            for (const id of ['penguen', 'kaplumbaga-terbiyecisi', 'zebra']) {
                await resimSec(page, id);
                const o = await page.evaluate(() => {
                    const k = (s) => document.querySelector(s).getBoundingClientRect();
                    const e = document.querySelector('.yb-sirada-sayi');
                    const kare = document.querySelector('.yb-ornek');
                    const alan = document.getElementById('game-area').getBoundingClientRect();
                    return { ornek: [kare.offsetWidth, kare.offsetHeight], etiket: e.hidden ? null : { alt: k('.yb-sirada-sayi').bottom, yazi: parseFloat(getComputedStyle(e).fontSize), ust: Number(getComputedStyle(e).zIndex) > Math.max(...[...document.querySelectorAll('.yb-parca:not(.yb-havada)')].map((x) => Number(getComputedStyle(x).zIndex) || 0)) }, alanAlt: Math.min(alan.bottom, innerHeight) };
                });
                expect(Math.min(...o.ornek), `${en}x${boy} ${id}: örnek resim düğmesi`).toBeGreaterThanOrEqual(44);
                if (o.etiket) {
                    expect(o.etiket.alt, `${en}x${boy} ${id}: "+N" ekranın içinde`).toBeLessThanOrEqual(o.alanAlt);
                    expect(o.etiket.yazi).toBeGreaterThanOrEqual(14);
                    expect(o.etiket.ust, `${en}x${boy} ${id}: parça çıkıntısı "+N"i örtmez`).toBe(true);
                    etiketli++;
                }
                await page.locator('.yb-geri').click();
            }
        }
        expect(etiketli, 'etiketin göründüğü durum gerçekten ölçüldü').toBeGreaterThan(0);
        expect(hatalar).toEqual([]);
    });
});
