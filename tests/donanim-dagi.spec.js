/* ============================================
   Donanım Dağı testi (js/games/donanim-dagi.js + donanim-dagi-icerik.js) — yazarak tırmanma oyunu.
   --------------------------------------------
   Tarayıcısız (vm): her terim Türkçe Q klavyede yazılabilir ve küçük harfli; ikon dosyaları depoda ve data/icons.json
   kaydında; Kenney görselleri + lisans metni yerinde (pakette başka dosya yok); bölüm sayısı (10) data/games.json ile aynı;
   bölüm tablosunun temposu testere dişi (tanışma → sınav → soluklanma + boşluk tuşu → tırmanış → soluklanma → zirve);
   `sec` her tohumda istenen sayıda, tekrar etmeyen, uzunluk sınırında, kısadan uzuna kelime verir ve iki sözünü tutar:
   en az `ikili` iki kelimelik terim, her dilden en az min(3, adet / 2) kelime (İKİ DİLLİ).
   Tarayıcıda (/?oyun=donanim-dagi, misafir tohumu; yapılandırma gereği hareket azaltma AÇIK):
   - açılış: sahne, ilk kelime (dil etiketi + öteki dildeki karşılığı), üst şerit, tüm görseller yüklü, tavşan basamakta;
   - doğru kelime → tavşan bir üst basamağa iner, parça toplanır, sayaç ve puan artar, sıradaki kelime gelir;
   - yanlış tuş kelimeyi bozmaz, doğruluğu düşürür; Shift / ok / geri silme / Ctrl+harf / tekrar eden basış SAYILMAZ;
   - kaldığı yer: yıldızlı bölümden sonra açılınca ilk yıldızsız bölüm gelir;
   - tam tur: bitiş panosu (yıldız o anda kayıtlı; toplanan parçalar iki dilde, doğruluk, puan) → "Devam" ya da okuma süresi → sıradaki seviye (son seviyede motorun penceresi),
     yıldız kaydı, sıradaki seviye; yıldız eşikleri (3 · 2 · 1);
   - hız ödülü (sahte saat): süre ilk tuşla başlar, altın → gümüş → bronz; sekme gizliyken süre işlemez;
   - zıplama sırasında yazılabilir (zıplamalar kuyruğa girer);
   - hareket AÇIKKEN: hazırlık → yay (tepe noktası hedef basamağın üstünde) → iniş; kamera tavşanı izler;
   - İngilizce dizilimli klavye (e.key), konumdan okuma (Türkçe Q kapağı), Caps Lock; pencere ve yazı kutusu açıkken tuşlar oyuna gitmez;
   - dokunmatik telefon: oyun içi Türkçe klavye açık gelir, parmakla yazılır, sayfa yana taşmaz; düğme klavyeyi açıp kapatır;
   - küçük telefon (320 px) son seviye: en uzun kelime panoya sığar, bitiş panosunda "Devam" ekranda; yatay telefon ve geniş ekran yerleşimi;
   - pencere küçülünce tavşan basamağında kalır; oyundan çıkınca dinleyici ve zamanlayıcı kalmaz.
   Çalıştırma: npm run test:donanim-dagi (PORT=8776 ile başka port).
   ============================================ */
'use strict';
/* global DonanimDagi, GameEngine, Progress -- sayfanın kendi betikleri (page.evaluate içinde) */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const SLUG = 'donanim-dagi';
const GORSEL = 'assets/images/oyun/donanim-dagi/';
const KAYIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8')).games.find((g) => g.slug === SLUG);
const IKON_KAYDI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'icons.json'), 'utf8'));
// Oyunun kullandığı Kenney "Jumper Pack" görselleri (CC0): tavşanın 4 duruşu, 4 zemin, 3 arka plan katmanı, 4 para
const KENNEY = [
    'bunny1_stand', 'bunny1_ready', 'bunny1_jump', 'bunny1_hurt',
    'ground_grass', 'ground_sand', 'ground_stone', 'ground_snow',
    'bg_layer2', 'bg_layer3', 'bg_layer4',
    'gold_1', 'silver_1', 'bronze_1', 'coin_gold',
];

function kaynak() {
    const window = {};
    for (const rel of ['js/games/klavye-dizilim.js', 'js/games/donanim-dagi-icerik.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    }
    return { D: window.KlavyeDizilim, I: window.DonanimDagiIcerik };
}
const { D, I } = kaynak();
const TERIMLER = JSON.parse(JSON.stringify(I.TERIMLER));
const SEVIYELER = JSON.parse(JSON.stringify(I.SEVIYELER));
const SON = SEVIYELER.length;                                                // son bölümün numarası
// İçerik dosyasındaki iki sözün testteki bağımsız karşılığı
const dilEnAz = (s) => Math.min(3, Math.floor(s.adet / 2));                  // her dilden en az kaç kelime
const hepIkili = (a) => a.diller.every((d) => a.terim[d].includes(' '));     // hangi dil seçilirse seçilsin iki kelimelik
const kod = (ch) => D.tusOf(ch).code;                       // karakter → fiziksel tuş (Türkçe Q konumu)
const YANLIS = 'Digit7';                                    // hiçbir kelimede rakam yok → her zaman yanlış tuş
const terimBul = (kelime) => TERIMLER.find((t) => t.tr === kelime || t.en === kelime);

// Belirleyici rastgelelik (mulberry32): aynı tohum = aynı kelime dizisi
function rng(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

const test = base.extend({
    context: async ({ context }, use) => {
        await seedGuest(context, [SLUG]);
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

const dd = (page) => page.locator('.dd');
const kelimeKutusu = (page) => page.locator('.dd-kelime');
const etkinKelime = (page) => kelimeKutusu(page).getAttribute('data-kelime');

async function oyunuAc(page, seviye = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('body')).toHaveAttribute('data-active-game', SLUG);
    await expect(page.locator('.dd-kelime[data-kelime]')).toBeVisible();
    if (seviye !== 1) {
        await page.evaluate((s) => GameEngine.startGame(DonanimDagi, s), seviye);
        await expect(dd(page)).toHaveAttribute('data-seviye', String(seviye));
    }
    await expect(dd(page)).toHaveCount(1);
}

/* Etkin kelimeyi fiziksel tuşlarla yazar. `once(i, ch)`: her harften önce çağrılır (yanlış tuş araya sokmak için). */
async function kelimeYaz(page, once) {
    const kelime = await etkinKelime(page);
    const bas = Number(await kelimeKutusu(page).getAttribute('data-imlec'));
    for (let i = bas; i < kelime.length; i += 1) {
        if (once) await once(i, kelime[i]);
        await page.keyboard.press(kod(kelime[i]));
    }
    return kelime;
}

/* Seviyeyi baştan sona yazar; yazılan kelimeleri döndürür. */
async function seviyeyiYaz(page, once) {
    const N = Number(await page.locator('.dd-ilerleme').getAttribute('aria-valuemax'));
    const yazilanlar = [];
    for (let i = 0; i < N; i += 1) yazilanlar.push(await kelimeYaz(page, once));
    await expect(dd(page)).toHaveAttribute('data-yazilan', String(N));
    return yazilanlar;
}

/* Tavşanın ayak noktası `no` numaralı basamağın yüzey çizgisinde ve ortasında (px sapma). */
function ayakSapmasi(page, no) {
    return page.evaluate((n) => {
        const t = document.querySelector('.dd-tavsan').getBoundingClientRect();
        const z = document.querySelector(`.dd-platform[data-no="${n}"] .dd-platform__zemin`).getBoundingClientRect();
        return Math.max(Math.abs(t.top - (z.top + z.height * 0.12)), Math.abs(t.left - (z.left + z.width / 2)));
    }, no);
}
const ayakYerde = (page, no) => expect.poll(() => ayakSapmasi(page, no), `tavşan ${no}. basamağın yüzeyinde`).toBeLessThanOrEqual(1.5);

/* Ekran ölçüleri: sahne, pano, tavşan, sıradaki parça, kelime kutusu, sayfa taşması. */
function olcu(page) {
    return page.evaluate(() => {
        const kutu = (e) => { const b = e.getBoundingClientRect(); return { sol: b.left, ust: b.top, sag: b.right, alt: b.bottom, en: b.width, boy: b.height }; };
        const sec = (s) => document.querySelector(s);
        const kok = sec('.dd');
        const konum = Number(kok.dataset.konum || 0);
        const hedef = sec(`.dd-platform[data-no="${konum + 1}"] .dd-platform__zemin`);
        const klavye = sec('.dd-klavye');
        const kelime = sec('.dd-kelime');
        return {
            ekran: { en: window.innerWidth, boy: window.innerHeight },
            tasma: document.documentElement.scrollWidth - window.innerWidth,
            olcek: Number(getComputedStyle(kok).getPropertyValue('--dd-o')),
            sahne: kutu(sec('.dd-sahne')), pano: kutu(sec('.dd-panel')), serit: kutu(sec('.dd-hud')),
            tavsan: kutu(sec('.dd-tavsan__govde')),
            hedef: hedef ? kutu(hedef) : null,
            klavye: klavye.hidden ? null : kutu(klavye),
            kelime: { sigan: kelime.clientWidth, gereken: kelime.scrollWidth, yazi: parseFloat(getComputedStyle(kelime).fontSize) },
        };
    });
}

/* Her ekranda geçerli yerleşim kuralları: sayfa yana taşmaz; pano sahnenin içinde; tavşan ve sıradaki basamak
   panonun üstünde ve sahnenin içinde görünür; kelime kutusuna sığar. İhlal edilen kuralların listesini döndürür. */
function yerlesimSorunlari(o) {
    const sorun = [];
    const kural = (tamam, ad, deger) => { if (!tamam) sorun.push(`${ad} (${Math.round(deger)})`); };
    kural(o.tasma <= 0, 'sayfa yana taşıyor', o.tasma);
    kural(o.sahne.sag <= o.ekran.en + 0.5, 'sahne ekrandan taşıyor', o.sahne.sag);
    kural(o.pano.sol >= o.sahne.sol - 0.5, 'pano sahnenin solundan taşıyor', o.pano.sol);
    kural(o.pano.sag <= o.sahne.sag + 0.5, 'pano sahnenin sağından taşıyor', o.pano.sag);
    kural(o.pano.alt <= o.sahne.alt + 0.5, 'pano sahnenin altından taşıyor', o.pano.alt);
    kural(o.tavsan.alt <= o.pano.ust + 1, 'tavşan panonun arkasında', o.tavsan.alt - o.pano.ust);
    kural(o.tavsan.ust >= o.sahne.ust - 0.5, 'tavşan sahnenin üstünden taşıyor', o.tavsan.ust);
    kural(o.tavsan.sol >= o.sahne.sol - 0.5, 'tavşan sahnenin solundan taşıyor', o.tavsan.sol);
    kural(o.tavsan.sag <= o.sahne.sag + 0.5, 'tavşan sahnenin sağından taşıyor', o.tavsan.sag);
    if (o.hedef) {
        kural(o.hedef.ust >= o.sahne.ust - 0.5, 'sıradaki basamak sahnenin üstünde kalıyor', o.hedef.ust);
        kural(o.hedef.sol >= o.sahne.sol - 0.5, 'sıradaki basamak sahnenin solundan taşıyor', o.hedef.sol);
        kural(o.hedef.sag <= o.sahne.sag + 0.5, 'sıradaki basamak sahnenin sağından taşıyor', o.hedef.sag);
    }
    kural(o.kelime.gereken <= o.kelime.sigan + 1, 'kelime kutusuna sığmıyor', o.kelime.gereken - o.kelime.sigan);
    kural(o.kelime.yazi >= 15, 'kelime okunmayacak kadar küçük', o.kelime.yazi);
    return sorun;
}
/* Boyut değişince sahne bir sonraki karede yeniden yerleşir (ResizeObserver) → kurallar tutana dek yoklanır. */
const yerlesimDuzgun = (page) => expect.poll(async () => yerlesimSorunlari(await olcu(page)), 'yerleşim kuralları').toEqual([]);

/* Bitiş panosundaki satırlar yazılan kelimelerle aynı sırada ve içerik tablosundaki Türkçe / İngilizce çiftleriyle. */
async function ozetiDogrula(page, yazilanlar, { baslik, dogruluk, puan }) {
    await expect(page.locator('.dd-ozet')).toBeVisible();
    await expect(dd(page)).toHaveAttribute('data-bitti', '1');
    await expect(page.locator('.dd-ozet__baslik')).toHaveText(baslik);
    await expect(page.locator('.dd-ozet__alt')).toHaveText(`${yazilanlar.length} parça topladın. Adlarını iki dilde hatırla:`);
    await expect(page.locator('.dd-ozet__satir')).toHaveCount(yazilanlar.length);
    await expect(page.locator('.dd-ozet__tr')).toHaveText(yazilanlar.map((k) => terimBul(k).tr));
    await expect(page.locator('.dd-ozet__en')).toHaveText(yazilanlar.map((k) => terimBul(k).en));
    await expect(page.locator('.dd-ozet__rozet')).toHaveText([`Doğruluk %${dogruluk}`, `${puan} / ${3 * yazilanlar.length} puan`]);
    const ikonlar = await page.locator('.dd-ozet__ikon').evaluateAll((l) => l.map((g) => g.getAttribute('src')));
    expect(ikonlar).toEqual(yazilanlar.map((k) => `${GORSEL}${terimBul(k).ikon}.svg`));
}

/* Ara seviyede "Devam"dan sonra pencere yok: sıradaki seviye kendiliğinden başlar. Son seviyede "oyun bitti" penceresi. */
async function seviyeSonu(page, yildiz) {
    const seviye = Number(await dd(page).getAttribute('data-seviye'));
    await page.locator('.dd-ozet__devam').click();
    await sonrakiyeGecer(page, seviye, yildiz);
}
async function sonrakiyeGecer(page, seviye, yildiz) {
    if (seviye < SEVIYELER.length) {
        await expect(dd(page)).toHaveAttribute('data-seviye', String(seviye + 1));
        await expect(page.locator('#level-complete')).toBeHidden();
        expect(await kayitliYildiz(page, seviye)).toBe(yildiz);
        return;
    }
    await expect(page.locator('#level-complete')).toBeVisible();
    await expect(page.locator('#complete-stars')).toHaveAttribute('aria-label', `3 üzerinden ${yildiz} yıldız`);
}

const kayitliYildiz = (page, seviye) => page.evaluate((a) => Progress.getLevelStars(a.slug, a.seviye), { slug: SLUG, seviye });

/* Yapay tuş olayı: e.code ile e.key'i ayrı ayrı vermek için (başka dizilimli klavye, Caps Lock, tekrar eden basış). */
function tusOlayi(page, olay) {
    return page.evaluate((o) => {
        const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...o });
        (o.hedef ? document.querySelector(o.hedef) : document).dispatchEvent(e);
        return e.defaultPrevented;
    }, olay);
}

test.describe('içerik (tarayıcısız)', () => {
    test('her terim Türkçe Q klavyede yazılır, küçük harflidir ve iki dilde farklıdır', () => {
        expect(TERIMLER.length).toBeGreaterThanOrEqual(24);
        const gorulen = new Set();
        for (const t of TERIMLER) {
            for (const dil of ['tr', 'en']) {
                const k = t[dil];
                expect(typeof k, `${t.ikon}.${dil}`).toBe('string');
                expect(k, `"${k}": baştaki / sondaki / çift boşluk yok`).toBe(k.trim().replace(/\s+/g, ' '));
                expect(k.length, `"${k}" en az 2 karakter`).toBeGreaterThanOrEqual(2);       // en kısası "ağ"
                for (const ch of k) {
                    expect(D.yazilabilir(ch), `"${k}" içindeki "${ch}" Türkçe Q klavyede yazılır`).toBe(true);
                    expect(D.tusOf(ch).shift, `"${k}" içindeki "${ch}" Shift istemez (küçük harf)`).toBe(false);
                }
                expect(gorulen.has(k), `"${k}" yalnız bir kez geçer`).toBe(false);
                gorulen.add(k);
            }
            expect(t.tr, `${t.ikon}: iki dilde aynı yazılan terim alınmaz`).not.toBe(t.en);
        }
        expect(new Set(TERIMLER.map((t) => t.ikon)).size, 'her terimin kendi ikonu var').toBe(TERIMLER.length);
    });

    test('ikonlar hazır setten: dosya depoda ve data/icons.json kaydında; klasörde başka dosya yok', () => {
        const beklenen = [...TERIMLER.map((t) => t.ikon), 'flag', 'trophy'].sort();
        const klasor = fs.readdirSync(path.join(ROOT, GORSEL)).filter((d) => d.endsWith('.svg')).map((d) => d.slice(0, -4)).sort();
        expect(klasor).toEqual(beklenen);
        for (const ad of beklenen) {
            const kayit = IKON_KAYDI.dosyalar[`${GORSEL}${ad}.svg`];
            expect(kayit, `${ad}.svg data/icons.json "dosyalar" kaydında`).toBeTruthy();
            expect(kayit.ad).toBe(ad);
            expect(kayit.sha256, `${ad}.svg özeti kayıtlı (npm run icons:check denetler)`).toBeTruthy();
        }
        expect(IKON_KAYDI.ikonlar[SLUG], 'hub ikonu kaydı').toBeTruthy();
        expect(fs.existsSync(path.join(ROOT, 'assets/images/hub', `${SLUG}.svg`))).toBe(true);
    });

    test('Kenney görselleri: yalnız kullanılan 15 dosya + lisans metni (CC0)', () => {
        const klasor = path.join(ROOT, GORSEL, 'kenney');
        const dosyalar = fs.readdirSync(klasor).sort();
        expect(dosyalar).toEqual([...KENNEY.map((a) => `${a}.png`), 'LICENSE-kenney.txt'].sort());
        for (const ad of KENNEY) {
            const bas = fs.readFileSync(path.join(klasor, `${ad}.png`)).subarray(0, 8).toString('hex');
            expect(bas, `${ad}.png gerçek bir PNG`).toBe('89504e470d0a1a0a');
        }
        const lisans = fs.readFileSync(path.join(klasor, 'LICENSE-kenney.txt'), 'utf8');
        expect(lisans).toContain('Creative Commons Zero');
        // Oyun kodu ve stil dosyası klasörde olmayan bir Kenney görseline başvurmaz
        const metin = fs.readFileSync(path.join(ROOT, 'js/games/donanim-dagi.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'css/donanim-dagi.css'), 'utf8');
        const anilan = [...new Set(metin.match(/\b(?:bunny\d_[a-z]+|ground_[a-z]+|(?:gold|silver|bronze)_\d|coin_[a-z]+)\b/g))].sort();
        expect(anilan).toEqual(KENNEY.filter((a) => !a.startsWith('bg_layer')).sort());
        expect(metin).toContain('bg_layer');
        expect(fs.readFileSync(path.join(ROOT, 'GORSEL-KAYNAKLARI.md'), 'utf8'), 'kaynak ve lisans kaydı').toContain('Jumper Pack');
    });

    test('bölümler: data/games.json ile aynı sayıda (10), her bölümde seçenek bolluğu; sözleri tutacak kadar aday var', () => {
        expect(KAYIT, 'data/games.json kaydı').toBeTruthy();
        expect(KAYIT.module).toBe('DonanimDagi');
        expect(SEVIYELER.length).toBe(KAYIT.levels);
        expect(SEVIYELER.length, 'bölüm sayısı').toBe(10);
        expect(KAYIT.files.js).toEqual(['js/games/klavye-dizilim.js', 'js/games/donanim-dagi-icerik.js', 'js/games/donanim-dagi.js']);
        expect(KAYIT.files.css).toEqual(['css/donanim-dagi.css']);
        expect(new Set(SEVIYELER.map((s) => s.ad)).size, 'bölüm adları birbirinden farklı').toBe(SEVIYELER.length);
        SEVIYELER.forEach((s, i) => {
            const ne = `bölüm ${i + 1} (${s.ad})`;
            const adaylar = I.adaylar(i + 1);
            expect(s.ad, `${ne}: ad tek kelime, 3–9 harf`).toMatch(/^\S{3,9}$/);
            expect(s.enAz, `${ne}: uzunluk aralığı`).toBeLessThanOrEqual(s.enCok);
            expect(s.harfSn, `${ne}: harf başına süre`).toBeGreaterThanOrEqual(0.75);
            expect(s.harfSn).toBeLessThanOrEqual(2);
            expect(Number.isInteger(s.ikili) && s.ikili >= 0 && s.ikili <= s.adet / 2, `${ne}: ikili 0 … adet / 2`).toBe(true);
            expect(adaylar.length, `${ne}: her turda farklı kelime gelsin diye en az adet + 3 aday`).toBeGreaterThanOrEqual(s.adet + 3);
            if (s.ikili > 0) expect(adaylar.filter(hepIkili).length, `${ne}: iki kelimelik söz için en az ikili + 2 aday`).toBeGreaterThanOrEqual(s.ikili + 2);
            for (const dil of ['tr', 'en']) {
                expect(adaylar.filter((a) => a.diller.includes(dil)).length, `${ne}: ${dil} sözü için aday`).toBeGreaterThanOrEqual(dilEnAz(s) + 2);
            }
        });
        // Havuzda yetim kelime olmasın: her terimin iki yazılışı da en az bir bölümde gelebilir
        const gelmeyen = [];
        for (const t of TERIMLER) {
            for (const dil of ['tr', 'en']) {
                if (!SEVIYELER.some((_, i) => I.adaylar(i + 1).some((a) => a.terim.ikon === t.ikon && a.diller.includes(dil)))) gelmeyen.push(t[dil]);
            }
        }
        expect(gelmeyen, 'hiçbir bölümün uzunluk aralığına girmeyen kelime').toEqual([]);
        expect(I.adaylar(0)).toHaveLength(0);
        expect(I.adaylar(SEVIYELER.length + 1)).toHaveLength(0);
    });

    test('tempo: ilk bölüm en hafif, zirve en ağır; en çok 3 bölüm üst üste ağırlaşır; boşluk tuşu hafif bir bölümde tanıtılır; zirveden önce soluklanma', () => {
        // Bölümün yükü: yazılacak harf (basamak × ortalama uzunluk) / harf başına tanınan süre
        const yuk = SEVIYELER.map((s) => (s.adet * (s.enAz + s.enCok)) / 2 / s.harfSn);
        const son = SEVIYELER.length - 1;
        expect(Math.min(...yuk), 'ilk bölüm en hafifi (tanışma)').toBe(yuk[0]);
        expect(Math.max(...yuk), 'son bölüm en ağırı (zirve)').toBe(yuk[son]);
        expect(Math.max(...SEVIYELER.map((s) => s.enCok)), 'en uzun kelimeler zirvede').toBe(SEVIYELER[son].enCok);
        let ustUste = 0;
        yuk.forEach((y, i) => {
            if (i === 0) return;
            ustUste = y > yuk[i - 1] ? ustUste + 1 : 0;
            expect(ustUste, `bölüm ${i + 1}: üst üste ${ustUste} bölüm ağırlaştı, araya soluklanma girmeli`).toBeLessThanOrEqual(3);
        });
        expect(yuk[son - 1], 'zirveden hemen önce soluklanma bölümü').toBeLessThan(yuk[son - 2]);
        expect(SEVIYELER[son - 1].ikili, 'soluklanma bölümünde iki kelimelik terim yok').toBe(0);

        // Boşluk tuşu (iki kelimelik terim) yeni bir iştir: ilk çıktığı bölüm öncekinden hafif, süresi bol, sözü en küçük
        const ikili = SEVIYELER.map((s) => s.ikili);
        const ilk = ikili.findIndex((n) => n > 0);
        expect(ilk, 'ilk bölümlerde yalnız tek kelimeler').toBeGreaterThanOrEqual(3);
        expect(yuk[ilk], 'boşluk tuşu hafif bir bölümde tanıtılır').toBeLessThan(yuk[ilk - 1]);
        expect(SEVIYELER[ilk].harfSn, 'tanıtım bölümünde süre bol').toBeGreaterThan(SEVIYELER[ilk - 1].harfSn);
        const sozler = ikili.filter((n) => n > 0);
        expect(sozler.length, 'iki kelimelik terim en az 3 bölümde').toBeGreaterThanOrEqual(3);
        expect(sozler, 'iki kelimelik söz bölümden bölüme artar').toEqual(sozler.slice().sort((a, b) => a - b));
        expect(new Set(sozler).size).toBe(sozler.length);
        expect(sozler[sozler.length - 1], 'zirvede en çok').toBe(SEVIYELER[son].ikili);
    });

    test('sec: istenen sayıda, tekrar etmeyen, sınır içinde, kısadan uzuna kelimeler; iki kelimelik terim ve iki dil sözü her tohumda tutulur', () => {
        const sorun = [];
        SEVIYELER.forEach((s, i) => {
            const diziler = new Set();
            for (let tohum = 1; tohum <= 500; tohum += 1) {
                const secilen = I.sec(i + 1, rng(tohum));
                const ne = `seviye ${i + 1}, tohum ${tohum}`;
                const kural = (tamam, ad) => { if (!tamam) sorun.push(`${ne}: ${ad}`); };
                kural(secilen.length === s.adet, `${s.adet} kelime beklenirken ${secilen.length}`);
                kural(new Set(secilen.map((k) => k.ikon)).size === secilen.length, 'terim tekrar ediyor');
                let onceki = 0;
                for (const k of secilen) {
                    const terim = TERIMLER.find((t) => t.ikon === k.ikon);
                    kural(k.dil === 'tr' || k.dil === 'en', `dil "${k.dil}"`);
                    kural(!!terim && k.kelime === terim[k.dil], `"${k.kelime}" içerik tablosunda değil`);
                    kural(!!terim && k.karsilik === terim[k.dil === 'tr' ? 'en' : 'tr'], `"${k.kelime}" karşılığı öteki dilden değil`);
                    kural(k.kelime.length >= s.enAz && k.kelime.length <= s.enCok, `"${k.kelime}" uzunluk sınırı dışında`);
                    kural(s.ikili > 0 || !k.kelime.includes(' '), `"${k.kelime}": bu bölümde iki kelimelik terim olmaz`);
                    kural(k.kelime.length >= onceki, `"${k.kelime}" kısadan uzuna sırayı bozuyor`);
                    onceki = k.kelime.length;
                }
                const tr = secilen.filter((k) => k.dil === 'tr').length;
                kural(tr >= dilEnAz(s), `yalnız ${tr} Türkçe kelime`);
                kural(secilen.length - tr >= dilEnAz(s), `yalnız ${secilen.length - tr} İngilizce kelime`);
                const iki = secilen.filter((k) => k.kelime.includes(' ')).length;
                kural(iki >= s.ikili, `yalnız ${iki} iki kelimelik terim (söz: ${s.ikili})`);
                diziler.add(secilen.map((k) => k.kelime).join('|'));
            }
            if (diziler.size <= 100) sorun.push(`seviye ${i + 1}: 500 tohumda yalnız ${diziler.size} farklı kelime dizisi`);
        });
        expect(sorun.slice(0, 20)).toEqual([]);
        expect(I.sec(1), 'rastgele işlevi verilmeden de çalışır').toHaveLength(SEVIYELER[0].adet);
        expect(I.sec(0)).toHaveLength(0);
        expect(I.sec(99)).toHaveLength(0);
    });
});

test.describe('oyun (/?oyun=donanim-dagi)', () => {
    test('açılış: sahne, ilk kelime, üst şerit ve görseller hazır', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const N = SEVIYELER[0].adet;
        await expect(page.locator('#game-title')).toHaveText('Donanım Dağı');
        await expect(page.locator('.dd-seviye')).toHaveText(SEVIYELER[0].ad);
        await expect(page.locator('.dd-sayac')).toHaveText(`0 / ${N}`);
        await expect(page.locator('.dd-ilerleme')).toHaveAttribute('aria-valuenow', '0');
        await expect(page.locator('.dd-ilerleme')).toHaveAttribute('aria-valuemax', String(N));
        await expect(page.locator('.dd-puan__sayi')).toHaveText('0');
        await expect(page.locator('.dd-platform')).toHaveCount(N + 1);
        await expect(page.locator('.dd-parca')).toHaveCount(N);
        await expect(page.locator('.dd-platform').last().locator('.dd-bayrak')).toHaveCount(1);
        await expect(page.locator('.dd-ipucu')).toHaveText('Kelimeyi yaz, zıplayayım!');
        await expect(page.locator('.dd-ipucu')).not.toHaveClass(/is-gizli/);
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'dur');
        await expect(page.locator('.dd-para')).toHaveAttribute('data-deger', '3');

        // Pano: kelime içerik tablosundan; dil etiketi, öteki dildeki karşılığı ve ikon kelimeyle uyumlu
        const kelime = await etkinKelime(page);
        const terim = terimBul(kelime);
        expect(terim, `"${kelime}" içerik tablosunda`).toBeTruthy();
        const dil = terim.tr === kelime ? 'tr' : 'en';
        await expect(page.locator('.dd-panel')).toHaveAttribute('data-dil', dil);
        await expect(page.locator('.dd-dil')).toHaveText(dil === 'tr' ? 'Türkçe' : 'İngilizce');
        await expect(page.locator('.dd-karsilik__etiket')).toHaveText(dil === 'tr' ? 'İngilizcesi:' : 'Türkçesi:');
        await expect(page.locator('.dd-karsilik__metin')).toHaveText(dil === 'tr' ? terim.en : terim.tr);
        await expect(page.locator('.dd-karsilik__metin')).toHaveAttribute('lang', dil === 'tr' ? 'en' : 'tr');
        await expect(page.locator('.dd-panel__ikon')).toHaveAttribute('src', `${GORSEL}${terim.ikon}.svg`);
        await expect(kelimeKutusu(page)).toHaveAttribute('aria-label', kelime);
        await expect(kelimeKutusu(page)).toHaveAttribute('lang', dil);
        await expect(page.locator('.dd-harf')).toHaveCount(kelime.length);
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-sirada/);
        await expect(page.locator('.dd [aria-live="polite"]')).toHaveText(`Yaz: ${kelime}. ${dil === 'tr' ? 'İngilizcesi' : 'Türkçesi'}: ${dil === 'tr' ? terim.en : terim.tr}.`);
        // Sıradaki basamaktaki parça = yazılacak kelimenin parçası, vurgulu
        await expect(page.locator('.dd-platform[data-no="1"] .dd-parca')).toHaveAttribute('src', `${GORSEL}${terim.ikon}.svg`);
        await expect(page.locator('.dd-platform[data-no="1"] .dd-parca')).toHaveClass(/is-hedef/);

        // Hazır görsellerin hepsi gerçekten yüklenir (süs görselleri: alt="")
        await expect.poll(() => page.evaluate(() => Array.from(document.querySelectorAll('.dd img'))
            .filter((g) => !(g.complete && g.naturalWidth > 0)).map((g) => g.getAttribute('src')))).toEqual([]);
        expect(await page.locator('.dd img').evaluateAll((l) => l.every((g) => g.getAttribute('alt') === ''))).toBe(true);
        const katlar = await page.locator('.dd-kat').evaluateAll((l) => l.map((k) => k.style.backgroundImage));
        expect(katlar).toEqual([2, 3, 4].map((n) => `url("${GORSEL}kenney/bg_layer${n}.png")`));

        // Masaüstünde ekran klavyesi kapalı gelir; tavşan ilk basamakta, yerleşim düzgün
        await expect(page.locator('.dd-klavye')).toBeHidden();
        await expect(page.locator('.dd-klavye-dugme')).toHaveAttribute('aria-pressed', 'false');
        await ayakYerde(page, 0);
        await yerlesimDuzgun(page);
        expect(hatalar).toEqual([]);
    });

    test('kelime yazılınca tavşan bir üst basamağa çıkar, parça toplanır, sıradaki kelime gelir', async ({ page }) => {
        await oyunuAc(page);
        const ilk = await etkinKelime(page);
        await page.keyboard.press(kod(ilk[0]));
        await expect(kelimeKutusu(page)).toHaveAttribute('data-imlec', '1');
        await expect(page.locator('.dd-harf').nth(0)).toHaveClass(/is-yazildi/);
        await expect(page.locator('.dd-harf').nth(0)).not.toHaveClass(/is-sirada/);
        await expect(page.locator('.dd-harf').nth(1)).toHaveClass(/is-sirada/);
        await expect(page.locator('.dd-ipucu'), 'konuşma balonu ilk tuşta kaybolur').toHaveClass(/is-gizli/);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '0');

        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '1');
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'dur');
        await ayakYerde(page, 1);
        await expect(page.locator('.dd-platform[data-no="1"] .dd-parca')).toHaveClass(/is-toplandi/);
        await expect(page.locator('.dd-platform[data-no="0"]'), 'geride kalan basamak solar').toHaveClass(/is-gecildi/);
        await expect(page.locator('.dd-platform.is-gecildi')).toHaveCount(1);
        await expect(page.locator('.dd-sayac')).toHaveText(`1 / ${SEVIYELER[0].adet}`);
        await expect(page.locator('.dd-ilerleme')).toHaveAttribute('aria-valuenow', '1');
        await expect(page.locator('.dd-puan__sayi'), 'hızlı yazılan kelime altın = 3 puan').toHaveText('3');

        const ikinci = await etkinKelime(page);
        expect(ikinci).not.toBe(ilk);
        await expect(kelimeKutusu(page)).toHaveAttribute('data-imlec', '0');
        await expect(page.locator('.dd-panel__ikon')).toHaveAttribute('src', `${GORSEL}${terimBul(ikinci).ikon}.svg`);
        await expect(page.locator('.dd-platform[data-no="2"] .dd-parca')).toHaveClass(/is-hedef/);
        await yerlesimDuzgun(page);
    });

    test('ara seviyede bitiş panosu "Devam" beklemez: okuma süresi dolunca sıradaki seviye kendi başlar', async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-22T09:00:00Z') });
        await oyunuAc(page);
        await seviyeyiYaz(page);
        await expect(page.locator('.dd-ozet__devam')).toBeVisible();
        await page.clock.fastForward(5000);
        await expect(dd(page), 'pano okunacak kadar durur').toHaveAttribute('data-seviye', '1');
        await page.clock.fastForward(3500);
        await page.clock.fastForward(500);
        await page.clock.fastForward(2000);
        await sonrakiyeGecer(page, 1, 3);
        await expect(page.locator('.dd-ozet')).toHaveCount(0);
    });

    test('yanlış tuş kelimeyi bozmaz; tam tur → bitiş panosu → kayıt, sıradaki seviye kendiliğinden', async ({ page }) => {
        await oyunuAc(page);
        const ilk = await etkinKelime(page);
        // Yanlış tuş: kelime ve imleç yerinde, harf sallanır
        await page.keyboard.press(YANLIS);
        expect(await etkinKelime(page)).toBe(ilk);
        await expect(kelimeKutusu(page)).toHaveAttribute('data-imlec', '0');
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-yanlis/);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '0');
        // Karakter üretmeyen ya da kısayol olan tuşlar basış sayılmaz (doğruluk aşağıda tam çıkar)
        for (const tus of ['Shift', 'ArrowUp', 'Backspace', 'F8', `Control+${kod(ilk[0])}`, `Alt+${kod(ilk[0])}`]) await page.keyboard.press(tus);
        await expect(kelimeKutusu(page)).toHaveAttribute('data-imlec', '0');
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-sirada/);

        const yazilanlar = await seviyeyiYaz(page);
        const N = SEVIYELER[0].adet;
        expect(yazilanlar).toHaveLength(N);
        expect(new Set(yazilanlar).size, 'kelime tekrar etmez').toBe(N);
        await expect(page.locator('.dd-panel')).toHaveClass(/is-bitti/);
        // Bittikten sonra basılan tuş sayılmaz
        await page.keyboard.press(YANLIS);
        await page.keyboard.press('KeyA');
        await expect(dd(page)).toHaveAttribute('data-konum', String(N));
        await ayakYerde(page, N);

        const harf = yazilanlar.reduce((n, k) => n + k.length, 0);
        await ozetiDogrula(page, yazilanlar, { baslik: `${SEVIYELER[0].ad} tamam!`, dogruluk: Math.round((harf / (harf + 1)) * 100), puan: 3 * N });
        const devam = page.locator('.dd-ozet__devam');
        await expect(devam, 'düğme kısa bir aradan sonra odaklanır (son tuşlar kazara basmasın)').toBeFocused();
        expect(await page.evaluate(() => {
            const k = document.querySelector('.dd-ozet__kart').getBoundingClientRect();
            const d = document.querySelector('.dd-ozet__devam').getBoundingClientRect();
            return d.bottom <= k.bottom + 0.5 && k.bottom <= window.innerHeight + 0.5 && d.height >= 44;
        }), '"Devam" kartın ve ekranın içinde, basılacak boyda').toBe(true);

        expect(await kayitliYildiz(page, 1), 'pano açıkken yıldız kayıtta: "Devam"a basmadan çıkan çocuk yitirmez').toBe(3);
        await seviyeSonu(page, 3);
        expect(await kayitliYildiz(page, 1)).toBe(3);
        await expect(dd(page)).toHaveAttribute('data-seviye', '2');
        await expect(dd(page)).toHaveCount(1);
        await expect(page.locator('.dd-ozet')).toHaveCount(0);
        await expect(page.locator('.dd-seviye')).toHaveText(SEVIYELER[1].ad);
        await expect(page.locator('.dd-sayac')).toHaveText(`0 / ${SEVIYELER[1].adet}`);
        await expect(page.locator('.dd-puan__sayi')).toHaveText('0');
        await ayakYerde(page, 0);
    });

    test('kaldığı yer: 1. bölümü bitirip "Devam"a basmadan çıkan çocuk yeniden girince 2. bölümden sürer', async ({ page }) => {
        await oyunuAc(page);
        await seviyeyiYaz(page);
        await expect(page.locator('.dd-ozet')).toBeVisible();
        await page.locator('#game-home').click();
        await expect(dd(page)).toHaveCount(0);
        await page.locator('.game-card[data-game="donanim-dagi"]').first().click();
        await expect(dd(page)).toHaveAttribute('data-seviye', '2');
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(2);
        expect(await kayitliYildiz(page, 1)).toBe(3);
    });

    for (const d of [
        { ad: 'altı doğru harfte bir yanlış → 2 yıldız', her: 6, yildiz: 2 },
        { ad: 'her harften önce bir yanlış → 1 yıldız', her: 1, yildiz: 1 },
    ]) {
        test(`yıldız: ${d.ad}`, async ({ page }) => {
            await oyunuAc(page);
            let sira = 0;
            let yanlis = 0;
            const yazilanlar = await seviyeyiYaz(page, async () => {
                if (sira % d.her === 0) { yanlis += 1; await page.keyboard.press(YANLIS); }
                sira += 1;
            });
            const harf = yazilanlar.reduce((n, k) => n + k.length, 0);
            expect(sira).toBe(harf);
            const yuzde = Math.round((harf / (harf + yanlis)) * 100);
            await ozetiDogrula(page, yazilanlar, { baslik: `${SEVIYELER[0].ad} tamam!`, dogruluk: yuzde, puan: 3 * yazilanlar.length });
            await seviyeSonu(page, d.yildiz);
            expect(await kayitliYildiz(page, 1)).toBe(d.yildiz);
        });
    }

    test('hız ödülü: süre ilk tuşla başlar, altın → gümüş → bronz; ağır yazan tam doğrulukla 2 yıldız alır', async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-08T09:00:00Z') });
        await oyunuAc(page);
        await page.clock.pauseAt(new Date('2026-12-08T09:10:00Z'));         // çocuk 10 dakika bekledi: süre başlamadı
        const para = page.locator('.dd-para');
        await expect(para).toHaveAttribute('data-deger', '3');
        await expect(para).toHaveAttribute('aria-label', 'Hız ödülü: altın para');

        const N = SEVIYELER[0].adet;
        const altinMs = (k) => (1.5 + k.length * SEVIYELER[0].harfSn) * 1000;
        const ilk = await etkinKelime(page);
        await page.keyboard.press(kod(ilk[0]));                             // süre başlar
        await page.clock.runFor(altinMs(ilk) - 300);
        await expect(para).toHaveAttribute('data-deger', '3');
        await page.clock.runFor(600);
        await expect(para).toHaveAttribute('data-deger', '2');
        await expect(para).toHaveAttribute('aria-label', 'Hız ödülü: gümüş para');
        await page.clock.runFor(altinMs(ilk) * 0.6);
        await expect(para).toHaveAttribute('data-deger', '1');
        await expect(para).toHaveAttribute('aria-label', 'Hız ödülü: bronz para');
        await kelimeYaz(page);
        await expect(page.locator('.dd-puan__sayi'), 'bronz = 1 puan').toHaveText('1');
        // Sıradaki kelimenin süresi kelime göründüğü an işler; para yeniden altın
        await expect(para).toHaveAttribute('data-deger', '3');

        // Kalan kelimeler de bronz süresinde yazılır
        const yazilanlar = [ilk];
        for (let i = 1; i < N; i += 1) {
            const k = await etkinKelime(page);
            await page.clock.runFor(altinMs(k) * 1.6 + 300);
            await expect(para).toHaveAttribute('data-deger', '1');
            yazilanlar.push(await kelimeYaz(page));
        }
        await expect(dd(page)).toHaveAttribute('data-yazilan', String(N));
        await page.clock.runFor(4000);                                       // zıplamalar + bitiş panosu
        await ozetiDogrula(page, yazilanlar, { baslik: `${SEVIYELER[0].ad} tamam!`, dogruluk: 100, puan: N });
        await page.clock.resume();
        await seviyeSonu(page, 2);
    });

    test('hız ödülü: sekme gizliyken süre işlemez', async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-08T09:00:00Z') });
        await oyunuAc(page);
        await page.clock.pauseAt(new Date('2026-12-08T09:01:00Z'));
        const para = page.locator('.dd-para');
        const gizle = (gizli) => page.evaluate((g) => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => g });
            document.dispatchEvent(new Event('visibilitychange'));
        }, gizli);
        const ilk = await etkinKelime(page);
        const altin = (1.5 + ilk.length * SEVIYELER[0].harfSn) * 1000;
        await page.keyboard.press(kod(ilk[0]));
        await page.clock.runFor(1000);
        await gizle(true);
        await page.clock.runFor(altin * 4);                                  // gizliyken bronz süresinden uzun bekleme
        await expect(para).toHaveAttribute('data-deger', '3');
        await gizle(false);
        await expect(para).toHaveAttribute('data-deger', '3');
        await page.clock.runFor(altin - 1000 - 300);                         // kalan altın süresi korunmuş
        await expect(para).toHaveAttribute('data-deger', '3');
        await page.clock.runFor(600);
        await expect(para).toHaveAttribute('data-deger', '2');
    });

    test('zıplama sırasında yazılmaya devam edilir: zıplamalar kuyruğa girer', async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-08T09:00:00Z') });
        await oyunuAc(page);
        await page.clock.pauseAt(new Date('2026-12-08T09:00:30Z'));         // saat durdu: kare çizilmez, tavşan havada kalır
        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '1');
        await expect(dd(page)).not.toHaveAttribute('data-konum', '1');
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'zipla');
        const ikinci = await etkinKelime(page);
        await page.keyboard.press(kod(ikinci[0]));
        await expect(kelimeKutusu(page), 'tavşan havadayken tuş kabul edilir').toHaveAttribute('data-imlec', '1');
        await page.keyboard.press(YANLIS);
        await expect(page.locator('.dd-tavsan'), 'havadaki tavşan şaşırma duruşuna geçmez').toHaveAttribute('data-hal', 'zipla');
        await kelimeYaz(page);
        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '3');
        await expect(dd(page)).not.toHaveAttribute('data-konum', '1');
        await page.clock.runFor(3000);
        await expect(dd(page)).toHaveAttribute('data-konum', '3');
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'dur');
        await expect(page.locator('.dd-parca.is-toplandi')).toHaveCount(3);
        expect(await ayakSapmasi(page, 3)).toBeLessThanOrEqual(1.5);
        await yerlesimDuzgun(page);
    });

    test('hareket azaltma: yay ve hazırlık yok, tavşan düz ve kısa bir yolla çıkar; yanlış tuşta şaşırır', async ({ page }) => {
        await page.clock.install({ time: new Date('2026-12-08T09:00:00Z') });
        await oyunuAc(page);
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
        await page.clock.pauseAt(new Date('2026-12-08T09:00:30Z'));
        const yuzey = (no) => page.evaluate((n) => {
            const z = document.querySelector(`.dd-platform[data-no="${n}"] .dd-platform__zemin`).getBoundingClientRect();
            return z.top + z.height * 0.12;
        }, no);
        const ayak = () => page.evaluate(() => document.querySelector('.dd-tavsan').getBoundingClientRect().top);
        // Yanlış tuşta tavşan kısa süre şaşırır, sonra toparlanır (saat durduğu için duruş kaçmaz)
        await page.keyboard.press(YANLIS);
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'saskin');
        await page.clock.runFor(200);
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'saskin');
        await page.clock.runFor(100);
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'dur');
        await kelimeYaz(page);
        await expect(page.locator('.dd-tavsan')).toHaveAttribute('data-hal', 'zipla');
        await page.clock.runFor(100);                                        // 200 ms'lik geçişin ortası
        const [alt, ust, y] = [await yuzey(0), await yuzey(1), await ayak()];
        expect(y, 'yolun ortasında: başlangıç basamağının üstünde').toBeLessThan(alt - 5);
        expect(y, 'yay yok: hedef basamağın üstüne çıkmaz').toBeGreaterThan(ust + 5);
        await page.clock.runFor(200);
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        await expect(page.locator('.dd-tavsan__govde')).not.toHaveClass(/is-inis/);
        expect(await ayakSapmasi(page, 1)).toBeLessThanOrEqual(1.5);
    });

    test('İngilizce dizilimli klavye, Türkçe Q kapağı ve Caps Lock: üçü de doğru sayılır', async ({ page }) => {
        await oyunuAc(page);
        const baskaKod = (ch) => (ch === 'q' ? 'KeyW' : 'KeyQ');             // harfin Türkçe Q'daki yeri OLMAYAN bir tuş
        const imlec = () => kelimeKutusu(page).getAttribute('data-imlec');

        // 1) İşletim sistemi dizilimi (e.key): tuşun Türkçe Q konumu başka harf olsa da e.key doğruysa kabul
        let kelime = await etkinKelime(page);
        for (const ch of kelime) expect(await tusOlayi(page, { code: baskaKod(ch), key: ch }), `e.key "${ch}"`).toBe(true);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '1');

        // 2) Türkçe Q kapağı (konum): e.key başka harf verse de tuşun konumu doğruysa kabul
        kelime = await etkinKelime(page);
        for (const ch of kelime) expect(await tusOlayi(page, { code: kod(ch), key: ch === 'x' ? 'y' : 'x' }), `konum "${ch}"`).toBe(true);
        await expect(dd(page)).toHaveAttribute('data-yazilan', '2');

        // 3) Caps Lock açık: büyük harf gelir, yine kabul
        kelime = await etkinKelime(page);
        for (const ch of kelime) {
            await tusOlayi(page, { code: kod(ch), key: ch.toLocaleUpperCase('tr-TR'), modifierCapsLock: true });
        }
        await expect(dd(page)).toHaveAttribute('data-yazilan', '3');

        // 4) Ne konum ne e.key tutuyorsa yanlış
        kelime = await etkinKelime(page);
        const yanlisHarf = kelime[0] === 'q' ? 'w' : 'q';
        expect(await tusOlayi(page, { code: kod(yanlisHarf), key: yanlisHarf })).toBe(true);
        expect(await imlec()).toBe('0');
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-yanlis/);

        // 5) Sayılmayan basışlar: Ctrl / ⌘ / Alt kısayolu, basılı tutma tekrarı, karakter üretmeyen tuş — varsayılan davranış engellenmez
        const dogru = { code: kod(kelime[0]), key: kelime[0] };
        expect(await tusOlayi(page, { ...dogru, ctrlKey: true })).toBe(false);
        expect(await tusOlayi(page, { ...dogru, metaKey: true })).toBe(false);
        expect(await tusOlayi(page, { ...dogru, altKey: true })).toBe(false);
        expect(await tusOlayi(page, { ...dogru, repeat: true })).toBe(false);
        expect(await tusOlayi(page, { code: 'ShiftLeft', key: 'Shift' })).toBe(false);
        expect(await tusOlayi(page, { code: 'Enter', key: 'Enter' })).toBe(false);
        expect(await tusOlayi(page, { code: 'Tab', key: 'Tab' })).toBe(false);
        expect(await imlec()).toBe('0');
        // Boşluk ve geri silme sayfayı kaydırmasın / geri götürmesin diye engellenir; geri silme harf silmez
        expect(await tusOlayi(page, { code: 'Backspace', key: 'Backspace' })).toBe(true);
        expect(await tusOlayi(page, { code: 'Space', key: ' ', repeat: true })).toBe(true);
        expect(await imlec()).toBe('0');

        // 6) Yazı kutusundan ya da açık bir pencere varken gelen tuş oyuna gitmez
        await page.evaluate(() => {
            const kutu = document.createElement('input');
            kutu.id = 'dd-test-kutu';
            document.body.append(kutu);
            const pencere = document.createElement('dialog');
            pencere.id = 'dd-test-pencere';
            document.body.append(pencere);
        });
        expect(await tusOlayi(page, { ...dogru, hedef: '#dd-test-kutu' })).toBe(false);
        expect(await imlec()).toBe('0');
        await page.evaluate(() => document.getElementById('dd-test-pencere').showModal());
        expect(await tusOlayi(page, dogru)).toBe(false);
        expect(await imlec()).toBe('0');
        await page.evaluate(() => document.getElementById('dd-test-pencere').close());
        expect(await tusOlayi(page, dogru)).toBe(true);
        expect(await imlec()).toBe('1');
    });

    test('ekran klavyesi masaüstünde düğmeyle açılır; fareyle yazılır, Boşluk odaktaki düğmeyi tetiklemez', async ({ page }) => {
        await oyunuAc(page);
        const klavye = page.locator('.dd-klavye');
        const dugme = page.locator('.dd-klavye-dugme');
        const once = await olcu(page);
        await dugme.click();
        await expect(klavye).toBeVisible();
        await expect(dugme).toHaveAttribute('aria-pressed', 'true');
        expect(await page.evaluate(() => document.activeElement === document.querySelector('.dd-klavye-dugme')), 'fare tıklaması düğmeye odak vermez').toBe(false);
        // Harf sıraları ortak Türkçe Q diziliminden: 12 + 11 + 9 harf + boşluk
        const siralar = await klavye.locator('.dd-klavye__satir').evaluateAll((l) => l.map((s) => Array.from(s.querySelectorAll('.dd-tus')).map((t) => t.dataset.ch).join('')));
        expect(siralar).toEqual(['qwertyuıopğü', 'asdfghjklşi', 'zxcvbnmöç', ' ']);
        // Klavye açılınca sahne kısalır; tavşan basamağında, yerleşim düzgün kalır
        await yerlesimDuzgun(page);
        await ayakYerde(page, 0);
        const acik = await olcu(page);
        expect(acik.sahne.boy).toBeLessThan(once.sahne.boy);
        expect(acik.klavye.alt, 'klavye ekranın içinde').toBeLessThanOrEqual(acik.ekran.boy + 0.5);

        const kelime = await etkinKelime(page);
        for (const ch of kelime) await klavye.locator(`.dd-tus[data-ch="${ch}"]`).click();
        await expect(dd(page)).toHaveAttribute('data-yazilan', '1');
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        expect(await page.evaluate(() => !document.activeElement || !document.activeElement.closest('.dd-klavye')), 'ekran tuşu odak almaz').toBe(true);

        // Düğme klavyeyle odaklanmışken Boşluk: harf olarak sayılır (bu seviyede yanlış), düğmeyi tetiklemez
        await dugme.focus();
        await page.keyboard.press('Space');
        await expect(dugme).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-yanlis/);
        await dugme.click();
        await expect(klavye).toBeHidden();
        await expect(dugme).toHaveAttribute('aria-pressed', 'false');
        await ayakYerde(page, 1);
        await yerlesimDuzgun(page);
    });

    test('pencere küçülüp büyüyünce tavşan basamağında, yerleşim düzgün kalır', async ({ page }) => {
        await oyunuAc(page);
        await kelimeYaz(page);
        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-konum', '2');
        for (const boyut of [{ width: 700, height: 480 }, { width: 420, height: 700 }, { width: 1600, height: 900 }]) {
            await page.setViewportSize(boyut);
            await yerlesimDuzgun(page);
            await ayakYerde(page, 2);
        }
        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-konum', '3');
        await ayakYerde(page, 3);
    });

    test('oyundan çıkınca dinleyici ve zamanlayıcı kalmaz; yeniden başlatınca tek sahne olur', async ({ page }) => {
        // Oyunun KENDİ betiğinden document'a eklenen keydown / visibilitychange dinleyicilerini say (hub'ınkiler karışmasın:
        // ekleyen betik çağrı yığınından tanınır; hash'li çıktıda dosya adı donanim-dagi.<özet>.js olur)
        await page.addInitScript(() => {
            const canli = { keydown: new Set(), visibilitychange: new Set() };
            const ekle = document.addEventListener.bind(document);
            const kaldir = document.removeEventListener.bind(document);
            document.addEventListener = (tur, fn, ...a) => {
                if (canli[tur] && /games\/donanim-dagi[^/]*\.js/.test(String(new Error().stack))) canli[tur].add(fn);
                return ekle(tur, fn, ...a);
            };
            document.removeEventListener = (tur, fn, ...a) => { if (canli[tur]) canli[tur].delete(fn); return kaldir(tur, fn, ...a); };
            window.__ddDinleyici = () => ({ keydown: canli.keydown.size, visibilitychange: canli.visibilitychange.size });
        });
        await oyunuAc(page);
        const oyunda = await page.evaluate(() => window.__ddDinleyici());
        expect(oyunda, 'oyun açıkken birer dinleyici').toEqual({ keydown: 1, visibilitychange: 1 });

        // Yeniden başlatma (aynı seviye, başka seviye): sahne tek, dinleyici sayısı aynı
        await page.evaluate(() => GameEngine.startGame(DonanimDagi, 1));
        await page.evaluate(() => GameEngine.startGame(DonanimDagi, 3));
        await expect(dd(page)).toHaveCount(1);
        await expect(dd(page)).toHaveAttribute('data-seviye', '3');
        await expect(page.locator('.dd-seviye')).toHaveText(SEVIYELER[2].ad);
        expect(await page.evaluate(() => window.__ddDinleyici())).toEqual(oyunda);

        // Son kelime yazılır yazılmaz (bitiş panosu zamanlayıcısı beklerken) ana sayfaya dönülür
        await page.evaluate(() => GameEngine.startGame(DonanimDagi, 1));
        await seviyeyiYaz(page);
        await page.locator('#game-home').click();
        await expect(dd(page)).toHaveCount(0);
        await expect(page.locator('body')).not.toHaveAttribute('data-active-game', SLUG);
        expect(await page.evaluate(() => window.__ddDinleyici()), 'çıkışta dinleyiciler kaldırıldı').toEqual({ keydown: 0, visibilitychange: 0 });
        await page.keyboard.press('KeyA');
        await page.waitForTimeout(1200);                                     // bekleyen zıplama / pano zamanlayıcısı olsaydı şimdi çalışırdı
        await expect(page.locator('.dd-ozet')).toHaveCount(0);
        await expect(page.locator('#level-complete')).toBeHidden();
        expect(await kayitliYildiz(page, 1), 'son harf yazıldı: pano açılmadan çıkan çocuk yıldızını yitirmez').toBe(3);
        expect(await kayitliYildiz(page, 3), 'yarıda bırakılan bölüm yıldız yazmaz').toBe(0);
    });
});

test.describe('hareket açık (prefers-reduced-motion: no-preference)', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('zıplama: hazırlık → yay (tepe hedef basamağın üstünde) → iniş; kamera tavşanı izler', async ({ page, hatalar }) => {
        await page.clock.install({ time: new Date('2026-12-08T09:00:00Z') });
        await oyunuAc(page);
        expect(await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
        await page.clock.pauseAt(new Date('2026-12-08T09:00:30Z'));
        await page.clock.runFor(1000);
        const tavsan = page.locator('.dd-tavsan');
        const yuzey = (no) => page.evaluate((n) => {
            const z = document.querySelector(`.dd-platform[data-no="${n}"] .dd-platform__zemin`).getBoundingClientRect();
            return { y: z.top + z.height * 0.12, x: z.left + z.width / 2 };
        }, no);
        const ayak = () => page.evaluate(() => { const b = document.querySelector('.dd-tavsan').getBoundingClientRect(); return { x: b.left, y: b.top }; });
        const durusY = (await ayak()).y;
        expect(await ayakSapmasi(page, 0)).toBeLessThanOrEqual(1.5);

        await kelimeYaz(page);
        await expect(tavsan, 'önce kısa bir çömelme').toHaveAttribute('data-hal', 'hazir');
        expect(await ayakSapmasi(page, 0), 'hazırlıkta yerinden kıpırdamaz').toBeLessThanOrEqual(1.5);
        await page.clock.runFor(120);
        await expect(tavsan).toHaveAttribute('data-hal', 'zipla');
        await page.clock.runFor(240);                                        // 520 ms'lik zıplamanın ortası
        const [a, b, orta] = [await yuzey(0), await yuzey(1), await ayak()];
        expect(orta.y, 'tepe noktası hedef basamağın yüzeyinden yüksek').toBeLessThan(b.y - 5);
        expect(Math.min(a.x, b.x) < orta.x && orta.x < Math.max(a.x, b.x), 'yatayda iki basamağın arasında').toBe(true);
        await expect(dd(page)).not.toHaveAttribute('data-konum', '1');
        await page.clock.runFor(400);
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        await expect(tavsan).toHaveAttribute('data-hal', 'dur');
        await expect(page.locator('.dd-tavsan__govde'), 'iniş esnemesi').toHaveClass(/is-inis/);
        expect(await ayakSapmasi(page, 1)).toBeLessThanOrEqual(1.5);

        // Kamera yumuşakça yetişir: tavşan ekranda yine panonun hemen üstündeki duruş yüksekliğine gelir
        await page.clock.runFor(2500);
        expect(Math.abs((await ayak()).y - durusY), 'kamera tavşanı aynı ekran yüksekliğine getirir').toBeLessThanOrEqual(1.5);
        await yerlesimDuzgun(page);

        // Arka arkaya iki kelime: geride kalan tavşan hazırlıksız ve hızlı zıplar, ikisini de tamamlar
        await kelimeYaz(page);
        await kelimeYaz(page);
        await page.clock.runFor(2500);
        await expect(dd(page)).toHaveAttribute('data-konum', '3');
        expect(await ayakSapmasi(page, 3)).toBeLessThanOrEqual(1.5);
        await page.clock.runFor(2500);
        expect(Math.abs((await ayak()).y - durusY)).toBeLessThanOrEqual(1.5);
        expect(hatalar).toEqual([]);
    });

    test('gerçek saatte tam tur: hareket açıkken de bitiş panosuna ulaşılır', async ({ page }) => {
        await oyunuAc(page);
        const yazilanlar = await seviyeyiYaz(page);
        await ozetiDogrula(page, yazilanlar, { baslik: `${SEVIYELER[0].ad} tamam!`, dogruluk: 100, puan: 3 * yazilanlar.length });
        await ayakYerde(page, yazilanlar.length);
        await seviyeSonu(page, 3);
    });
});

test.describe('dokunmatik telefon (390 × 780)', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

    test('oyun içi Türkçe klavye açık gelir; parmakla tam tur yazılır, sayfa yana taşmaz', async ({ page }) => {
        await oyunuAc(page);
        const klavye = page.locator('.dd-klavye');
        await expect(klavye).toBeVisible();
        await expect(page.locator('.dd-klavye-dugme')).toHaveAttribute('aria-pressed', 'true');
        await expect(klavye.locator('.dd-tus')).toHaveCount(33);
        const ilk = await olcu(page);
        expect(yerlesimSorunlari(ilk)).toEqual([]);
        expect(ilk.klavye.alt, 'klavye ekranın içinde').toBeLessThanOrEqual(ilk.ekran.boy + 0.5);
        expect(ilk.klavye.ust, 'klavye sahnenin altında').toBeGreaterThanOrEqual(ilk.sahne.alt - 0.5);
        const tuslar = await klavye.locator('.dd-tus').evaluateAll((l) => l.map((t) => { const b = t.getBoundingClientRect(); return { ch: t.dataset.ch, en: b.width, boy: b.height, sol: b.left, sag: b.right }; }));
        for (const t of tuslar) {
            expect(t.boy, `"${t.ch}" tuşu parmakla basılacak yükseklikte`).toBeGreaterThanOrEqual(40);
            expect(t.en, `"${t.ch}" tuşu parmakla basılacak genişlikte`).toBeGreaterThanOrEqual(24);
            expect(t.sol >= -0.5 && t.sag <= 390.5, `"${t.ch}" tuşu ekranın içinde`).toBe(true);
        }
        expect(tuslar.find((t) => t.ch === ' ').en, 'boşluk tuşu geniş').toBeGreaterThanOrEqual(150);

        const tusla = (ch) => klavye.locator(`.dd-tus[data-ch="${ch}"]`).tap();
        // Yanlış harf de sayılır
        const kelime = await etkinKelime(page);
        await tusla(kelime[0] === 'q' ? 'w' : 'q');
        await expect(page.locator('.dd-harf').first()).toHaveClass(/is-yanlis/);
        const N = SEVIYELER[0].adet;
        const yazilanlar = [];
        for (let i = 0; i < N; i += 1) {
            const k = await etkinKelime(page);
            for (const ch of k) await tusla(ch);
            yazilanlar.push(k);
            await expect(dd(page)).toHaveAttribute('data-yazilan', String(i + 1));
        }
        await expect(dd(page)).toHaveAttribute('data-konum', String(N));
        const harf = yazilanlar.reduce((n, k) => n + k.length, 0);
        await ozetiDogrula(page, yazilanlar, { baslik: `${SEVIYELER[0].ad} tamam!`, dogruluk: Math.round((harf / (harf + 1)) * 100), puan: 3 * N });
        expect(await page.evaluate(() => {
            const d = document.querySelector('.dd-ozet__devam').getBoundingClientRect();
            return d.top >= 0 && d.bottom <= window.innerHeight + 0.5 && d.height >= 44 && document.documentElement.scrollWidth <= window.innerWidth;
        }), '"Devam" ekranda, sayfa yana taşmıyor').toBe(true);
        await page.locator('.dd-ozet__devam').tap();
        await sonrakiyeGecer(page, 1, 3);
    });

    // Gerçek iki parmak: CDP dokunuşu, tarayıcı pointerdown'ı kendi üretir (ikinci parmak isPrimary: false)
    test('iki elle yazan çocuk: bir parmak tuşun üstünde dururken öteki parmağın harfi sayılır', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'CDP yalnız Chromium');
        await oyunuAc(page);
        const cdp = await page.context().newCDPSession(page);
        const yer = async (ch) => { const k = await page.locator(`.dd-tus[data-ch="${ch}"]`).boundingBox(); return { x: k.x + k.width / 2, y: k.y + k.height / 2 }; };
        const kelime = await etkinKelime(page);
        const bir = { ...await yer(kelime[0]), id: 1 };
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [bir] });
        await expect(kelimeKutusu(page)).toHaveAttribute('data-imlec', '1');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [bir, { ...await yer(kelime[1]), id: 2 }] });
        // İki harfli kelimede ("ağ") ikinci harf kelimeyi bitirir: sayaç artar, imleç sıradaki kelimenin başına döner
        const durum = async () => [await dd(page).getAttribute('data-yazilan'), await kelimeKutusu(page).getAttribute('data-imlec')];
        await expect.poll(durum, 'ikinci parmağın harfi sayıldı').toEqual(kelime.length > 2 ? ['0', '2'] : ['1', '0']);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    });

    test('her bölümde sahnede yana taşan parça yok: zirve bayrağı sağdaki basamakta da sahnenin içinde kalır', async ({ page }) => {
        // Basamaklar sağa sola dizilir; basamak sayısı tek olan bölümde (5, 9) zirve basamağı sağda kalır → bayrak içe dönmeli
        await oyunuAc(page);
        const sorun = [];
        for (let bolum = 1; bolum <= SON; bolum += 1) {
            await page.evaluate((n) => GameEngine.startGame(DonanimDagi, n), bolum);
            await expect(dd(page)).toHaveAttribute('data-seviye', String(bolum));
            await yerlesimDuzgun(page);
            const o = await page.evaluate(() => {
                const sahne = document.querySelector('.dd-sahne');
                const sk = sahne.getBoundingClientRect();
                const disarida = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < sk.left - 0.5 || r.right > sk.right + 0.5); };
                return {
                    bayrak: document.querySelectorAll('.dd-bayrak').length,
                    tasan: [...sahne.querySelectorAll('.dd-dunya *')].filter(disarida).map((e) => e.className),
                    kayik: sahne.scrollLeft, sayfa: document.documentElement.scrollWidth - window.innerWidth,
                };
            });
            if (o.bayrak !== 1) sorun.push(`bölüm ${bolum}: ${o.bayrak} bayrak`);
            if (o.tasan.length) sorun.push(`bölüm ${bolum}: sahneden yana taşan ${o.tasan.join(', ')}`);
            if (o.kayik !== 0 || o.sayfa > 0) sorun.push(`bölüm ${bolum}: sahne ${o.kayik} px, sayfa ${o.sayfa} px yana kaymış`);
        }
        expect(sorun).toEqual([]);
    });

    test('klavye düğmesi klavyeyi kapatıp açar; sahne yeniden yerleşir', async ({ page }) => {
        await oyunuAc(page);
        const dugme = page.locator('.dd-klavye-dugme');
        const acik = await olcu(page);
        expect((await dugme.boundingBox()).height, 'düğme parmakla basılacak boyda').toBeGreaterThanOrEqual(44);
        await dugme.tap();
        await expect(page.locator('.dd-klavye')).toBeHidden();
        await yerlesimDuzgun(page);
        await ayakYerde(page, 0);
        expect((await olcu(page)).sahne.boy).toBeGreaterThan(acik.sahne.boy + 100);
        await dugme.tap();
        await expect(page.locator('.dd-klavye')).toBeVisible();
        await yerlesimDuzgun(page);
        await ayakYerde(page, 0);
    });
});

test.describe('küçük telefon (320 × 568), son seviye', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

    test('uzun ve iki kelimelik terimler panoya sığar; bitiş panosunda "Devam" ekranda kalır', async ({ page }) => {
        test.slow();
        await oyunuAc(page, SON);
        const N = SEVIYELER[SON - 1].adet;
        await expect(page.locator('.dd-seviye')).toHaveText(SEVIYELER[SON - 1].ad);
        await expect(page.locator('.dd-sayac')).toHaveText(`0 / ${N}`);
        await yerlesimDuzgun(page);
        const yazilanlar = [];
        for (let i = 0; i < N; i += 1) {
            const o = await olcu(page);
            expect(o.kelime.gereken, `"${await etkinKelime(page)}" panoya sığar`).toBeLessThanOrEqual(o.kelime.sigan + 1);
            expect(o.kelime.yazi).toBeGreaterThanOrEqual(15);
            expect(o.tasma).toBeLessThanOrEqual(0);
            yazilanlar.push(await kelimeYaz(page));
        }
        expect(yazilanlar.filter((k) => k.includes(' ')).length, 'son bölümde söz verilen kadar iki kelimelik terim gelir').toBeGreaterThanOrEqual(SEVIYELER[SON - 1].ikili);
        await expect(dd(page)).toHaveAttribute('data-konum', String(N));
        await ayakYerde(page, N);
        await ozetiDogrula(page, yazilanlar, { baslik: 'Zirvedesin!', dogruluk: 100, puan: 3 * N });
        const kart = await page.evaluate(() => {
            const k = document.querySelector('.dd-ozet__kart');
            const kb = k.getBoundingClientRect();
            const d = document.querySelector('.dd-ozet__devam').getBoundingClientRect();
            const l = document.querySelector('.dd-ozet__liste');
            return {
                tasma: k.scrollHeight - k.clientHeight, kartAlt: kb.bottom, kartUst: kb.top, dugmeAlt: d.bottom, dugmeBoy: d.height,
                ekran: window.innerHeight, listeKayar: l.scrollHeight > l.clientHeight, listeBoy: l.clientHeight, yanTasma: document.documentElement.scrollWidth - window.innerWidth,
            };
        });
        expect(kart.tasma, 'kart kendi içinde taşmaz (liste kayar)').toBeLessThanOrEqual(1);
        expect(kart.kartUst).toBeGreaterThanOrEqual(-0.5);
        expect(kart.kartAlt).toBeLessThanOrEqual(kart.ekran + 0.5);
        expect(kart.dugmeAlt, '"Devam" kartın içinde').toBeLessThanOrEqual(kart.kartAlt + 0.5);
        expect(kart.dugmeBoy).toBeGreaterThanOrEqual(44);
        expect(kart.listeBoy, 'liste en az bir satır gösterir').toBeGreaterThanOrEqual(60);
        expect(kart.yanTasma).toBeLessThanOrEqual(0);
        await page.locator('.dd-ozet__devam').tap();
        await expect(page.locator('#level-complete')).toBeVisible();
        await expect(page.locator('#complete-stars')).toHaveAttribute('aria-label', '3 üzerinden 3 yıldız');
        expect(await kayitliYildiz(page, SON)).toBe(3);
    });
});

test.describe('yatay telefon (780 × 360)', () => {
    test.use({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

    test('klavye sahnenin yanına geçer; ikisi de ekrana sığar', async ({ page }) => {
        await oyunuAc(page, 2);
        await yerlesimDuzgun(page);
        const o = await olcu(page);
        expect(o.klavye, 'dokunmatikte klavye açık').toBeTruthy();
        expect(o.klavye.sol, 'klavye sahnenin sağında').toBeGreaterThanOrEqual(o.sahne.sag - 0.5);
        expect(o.klavye.alt).toBeLessThanOrEqual(o.ekran.boy + 0.5);
        expect(o.klavye.sag).toBeLessThanOrEqual(o.ekran.en + 0.5);
        expect(o.sahne.boy, 'sahne ekranın yüksekliğini kullanır').toBeGreaterThanOrEqual(240);
        await ayakYerde(page, 0);
        const kelime = await etkinKelime(page);
        for (const ch of kelime) await page.locator(`.dd-tus[data-ch="${ch}"]`).tap();
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        await ayakYerde(page, 1);
        await yerlesimDuzgun(page);
    });
});

test.describe('geniş ekran (1920 × 1080)', () => {
    test.use({ viewport: { width: 1920, height: 1080 } });

    test('sahne ekranla büyür: ölçek üst sınırda, kelime iri', async ({ page }) => {
        await oyunuAc(page);
        await yerlesimDuzgun(page);
        const o = await olcu(page);
        expect(o.olcek, 'ölçek üst sınırı').toBe(1.6);
        expect(o.kelime.yazi, 'kelime iri yazılır').toBeGreaterThanOrEqual(52);
        expect(o.tavsan.boy, 'tavşan büyük ekranda küçük kalmaz').toBeGreaterThanOrEqual(120);
        await ayakYerde(page, 0);
        await kelimeYaz(page);
        await expect(dd(page)).toHaveAttribute('data-konum', '1');
        await ayakYerde(page, 1);
    });
});
