/* ============================================
   Labirent Dünyası testi (js/games/labirent-dunyasi*.js) — 3B labirent oyunu (three.js r128 + Kenney CC0 modelleri).
   --------------------------------------------
   Tarayıcısız (vm):
   - 10 labirent = data/games.json "levels"; her harita dikdörtgen, dış çerçevesi kapalı, birer S ve F, üç yıldız,
     ışınlanma halkaları çift, anahtar ile kapı birlikte; çözücüyle: çıkışa varılır, üç yıldız alınır, HİÇBİR durumda
     kilitlenme yok (her erişilen durumdan çıkışa dönülür); tempo testere dişi (ilk bölüm öğretir, en çok iki ağır bölüm
     üst üste, zirveden hemen önce soluklanma, yeni mekanik hafif bir bölümde tanışılır);
   - kullanılan her model ve karakter dosyası depoda; data/labirent-modelleri.json kaydı diskle birebir (sha256, başka
     dosya yok), her pakette CC0 lisans metni; şiddet / korku çağrıştıran model adı yok;
   - ikonlar hazır setten (data/icons.json kaydı, klasörde başka dosya yok); three.js kopyası lisanslı ve kayıtlı.
   Tarayıcıda (/?oyun=labirent-dunyasi, misafir tohumu; yapılandırma gereği hareket azaltma AÇIK):
   - açılış: tanıtım panosu (ad, yönerge, 10 çip, karakter, Başla), sahne çizildi; ok tuşu oyunu başlatır;
   - klavye ile yürüme, duvar geçilmez; İpucu okları, Kuş Bakışı; Baştan;
   - her labirent çözücünün rotasıyla baştan sona oynanır: üç yıldız + bütün meyveler → bayrak → dans → motorun
     seviye sonu penceresi (3 yıldız, kayıt); buzda kayılır, ışınlanılır, anahtarla kapı açılır;
   - meyveler eksikken bayrak açılmaz (uyarı);
   - çip ile labirent seçme (araç çubuğu da geçer), karakter seçme (kayıt, yeni açılışta hatırlanır);
   - dokunmatik telefon: parmakla sürükleyince yürür (sanal kol görünür); 320 px'te pano ve düğmeler sığar;
   - oyundan çıkınca dinleyici, döngü ve WebGL bağlamı kalmaz; yeniden başlatınca tek sahne olur;
   - bölüm bitince kendiliğinden gelen labirentte yönerge okunur, "Başla"ya basılmadan başlar.
   Çalıştırma: npm run test:labirent-dunyasi (PORT=8777 ile başka port).
   ============================================ */
'use strict';
/* global LabirentDunyasi, GameEngine, Progress -- sayfanın kendi betikleri (page.evaluate içinde) */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { test: base, expect } = require('@playwright/test');
const { seedGuest } = require('./helpers/guest-seed');

const ROOT = path.resolve(__dirname, '..');
const SLUG = 'labirent-dunyasi';
const IKON = 'assets/images/oyun/labirent-dunyasi/';
const MODEL = 'assets/models/labirent-dunyasi/';
const KAYIT = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'games.json'), 'utf8')).games.find((g) => g.slug === SLUG);
const IKON_KAYDI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'icons.json'), 'utf8'));
const MODEL_KAYDI = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'labirent-modelleri.json'), 'utf8'));
const OYUN_METNI = fs.readFileSync(path.join(ROOT, 'js/games/labirent-dunyasi.js'), 'utf8');

function kaynak() {
    const window = {};
    for (const rel of ['js/games/labirent-dunyasi-kurallar.js', 'js/games/labirent-dunyasi-haritalar.js']) {
        vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { window }, { filename: rel });
    }
    return { K: window.LabirentDunyasiKurallar, H: window.LabirentDunyasiHaritalar };
}
const { K, H } = kaynak();
const LAB = H.LABIRENTLER;

/* ── Rota: çözücünün kurallarıyla (K.hamle) üç yıldız + bütün meyveler → bayrak. Meyveler eksikken bayrağın üstünden
   geçilebilir (oyun yalnız uyarır); tamken bayrağa basılınca oyun biter. ── */
function tamRota(n, { yildizsiz = false, meyvesiz = false } = {}) {
    const k = K.oku(LAB[n - 1].harita);
    const tumY = yildizsiz ? 0 : (1 << k.yildizlar.length) - 1;
    const tumM = meyvesiz ? 0 : (1 << k.meyveler.length) - 1;
    const ad = (d) => `${d.i}|${d.an ? 1 : 0}${d.ka ? 1 : 0}|${d.me & tumM}|${d.ym & tumY}`;
    const bas = { i: k.S, an: false, ka: false, me: 0, ym: 0 };
    const once = new Map([[ad(bas), null]]);
    const kuyruk = [bas];
    while (kuyruk.length) {
        const s = kuyruk.shift();
        if (s.i === k.F && (s.me & tumM) === tumM && (s.ym & tumY) === tumY) {
            const adimlar = [];
            let a = ad(s);
            while (once.get(a)) { const o = once.get(a); adimlar.unshift(o.adim); a = o.onceki; }
            return { k, adimlar };
        }
        for (let y = 0; y < 4; y++) {
            const iz = [];
            const n2 = K.hamle(k, s, y, iz);
            if (!n2) continue;
            let ym = s.ym;
            iz.forEach((i) => { const j = k.yildizlar.indexOf(i); if (j >= 0) ym |= 1 << j; });
            const yeni = { ...n2, ym };
            // Meyveler tamken bayrağa basmak oyunu bitirir (hamle orada durur): yıldızlar eksikse bu hamle seçilmez
            if (K.hedefte(k, yeni) && (ym & tumY) !== tumY) continue;
            const na = ad(yeni);
            if (once.has(na)) continue;
            const son = iz[iz.length - 1], onceki = iz[iz.length - 2];
            const isik = iz.length >= 2 && k.esler.get(onceki) === son;
            once.set(na, { onceki: ad(s), adim: { y, hedef: n2.i, ozel: iz.length > 1, halka: isik ? onceki : -1 } });
            kuyruk.push(yeni);
        }
    }
    return { k, adimlar: null };
}

/** Başlangıçtan açık bir yönün ok tuşu (yürüme testleri için) */
function acikYon(n) {
    const k = K.oku(LAB[n - 1].harita);
    const y = [0, 1, 2, 3].find((y2) => K.hamle(k, { i: k.S, an: false, ka: false, me: 0 }, y2, []));
    return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][y];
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

const ld = (page) => page.locator('.ld');
// Sahne yükleme süresi sınırı: CI'da WebGL yazılımla (SwiftShader) çizilir, gölge ve gölgelendirici derlemesi yavaş
const YUKLEME = 45000;
const durum = (page) => page.evaluate(() => LabirentDunyasi.__durum());

async function oyunuAc(page, seviye = 1) {
    await page.goto(`/?oyun=${SLUG}`);
    await expect(page.locator('body')).toHaveAttribute('data-active-game', SLUG);
    await expect(ld(page)).toHaveCount(1, { timeout: 20000 });                 // oyun betikleri yüklendi, init çalıştı
    if (seviye !== 1) await page.evaluate((s) => GameEngine.startGame(LabirentDunyasi, s), seviye);
    await expect(ld(page)).toHaveAttribute('data-seviye', String(seviye));
    await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
    await expect(ld(page)).toHaveCount(1);
}
async function baslat(page) {
    await page.locator('.ld-basla').click();
    await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
}

/* Rotayı sayfanın içinde sürer: gerçek ok tuşu olayları (oyunun document dinleyicisi) + oyun saati elle (__adim, 1/60 sn adım;
   yazılım WebGL'de kare hızından bağımsız ve belirlenimci). Dönüşten önce hedef karenin ortasına tam oturulur. */
function rotaSur(page, adimlar) {
    return page.evaluate((adimlar) => {
        const L = LabirentDunyasi;
        const HIZ = 3.1, ADIM = 1 / 60;
        const KOD = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        const YON = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const tus = (tur, k) => document.dispatchEvent(new KeyboardEvent(tur, { key: k, code: k, bubbles: true, cancelable: true }));
        const merkez = (d, i) => ({ x: (i % d.sut) - (d.sut - 1) / 2, z: ((i / d.sut) | 0) - (d.sat - 1) / 2 });
        const iz = { kayma: false, isik: false, kapi: false, adim: 0 };
        let basili = null;
        let d = L.__adim(ADIM);
        let sonKare = d.kare;
        const ilerlet = (dt) => {
            d = L.__adim(dt);
            iz.adim++;
            if (d.kayiyor) { iz.kayma = true; if (basili) { tus('keyup', basili); basili = null; } }
            if (d.kapiAcik) iz.kapi = true;
            const r0 = (sonKare / d.sut) | 0, c0 = sonKare % d.sut;
            if (Math.abs(d.satir - r0) + Math.abs(d.sutun - c0) > 1) iz.isik = true;   // tek adımda birden çok kare: ışınlanma
            sonKare = d.kare;
        };
        try {
            for (let j = 0; j < adimlar.length; j++) {
                const a = adimlar[j];
                const k = KOD[a.y];
                if (basili !== k) { if (basili) tus('keyup', basili); tus('keydown', k); basili = k; }
                for (let sayac = 0; ; sayac++) {
                    ilerlet(ADIM);
                    if (d.bitti) return { iz, d, j };
                    if (d.kare === a.hedef && !d.kayiyor) break;
                    if (sayac > 2000) return { hata: 'takıldı', j, a, d };
                }
                const sonraki = adimlar[j + 1];
                if (sonraki && sonraki.y === a.y && !a.ozel && !sonraki.ozel && basili) continue;   // düz yolda tuş basılı kalır
                for (let s = 0; s < 120 && basili; s++) {                                          // kare ortasına otur
                    const m = merkez(d, a.hedef);
                    const [dr, dc] = YON[a.y];
                    const ileri = dc ? (m.x - d.x) * dc : (m.z - d.z) * dr;
                    if (ileri <= 1e-3) break;
                    ilerlet(Math.min(ADIM, ileri / HIZ));
                }
                if (basili) { tus('keyup', basili); basili = null; }
                ilerlet(ADIM);
                if (d.bitti) return { iz, d, j };
            }
            return { iz, d };
        } finally {
            if (basili) tus('keyup', basili);
            L.__adim(0);
        }
    }, adimlar);
}

/* ─────────────────────────── Tarayıcısız ─────────────────────────── */
test.describe('içerik (tarayıcısız)', () => {
    test('10 labirent: data/games.json ile aynı sayıda; haritalar kapalı, birer başlangıç / bayrak, üç yıldız, çift halka, anahtarla kapı', () => {
        expect(LAB.length).toBe(KAYIT.levels);
        expect(LAB.length).toBeGreaterThanOrEqual(10);
        const temalar = new Set();
        for (const L of LAB) {
            const h = L.harita, sat = h.length, sut = h[0].length;
            expect(h.every((s) => s.length === sut), `${L.ad}: satırlar eşit uzunlukta`).toBe(true);
            expect(h[0]).toBe('#'.repeat(sut));
            expect(h[sat - 1]).toBe('#'.repeat(sut));
            expect(h.every((s) => s[0] === '#' && s[sut - 1] === '#'), `${L.ad}: dış çerçeve kapalı`).toBe(true);
            const say = (ch) => h.join('').split(ch).length - 1;
            expect(say('S'), `${L.ad}: tek başlangıç`).toBe(1);
            expect(say('F'), `${L.ad}: tek bayrak`).toBe(1);
            expect(say('*'), `${L.ad}: üç yıldız`).toBe(3);
            expect(h.join('').replace(/[#.SF*~=_oaAm12]/g, ''), `${L.ad}: bilinmeyen harita karakteri yok`).toBe('');
            for (const r of ['1', '2']) expect([0, 2], `${L.ad}: ${r}. halka çifti`).toContain(say(r));
            expect(say('a'), `${L.ad}: anahtar ile kapı birlikte`).toBe(say('A'));
            expect(say('a')).toBeLessThanOrEqual(1);
            expect(L.yonerge.length, `${L.ad}: yönerge`).toBeGreaterThan(20);
            temalar.add(L.tema);
        }
        expect(temalar.size, 'her labirent ayrı bir dünya (tema)').toBe(LAB.length);
    });

    test('çözücü: her labirentte çıkışa varılır, üç yıldız alınır, hiçbir durumda kilitlenme yok', () => {
        for (const L of LAB) {
            const c = K.coz(L.harita);
            expect(c.cozulur, `${L.ad}: çıkışa varılır`).toBe(true);
            expect(c.kilitli.length, `${L.ad}: kilitlenme (çıkışa dönülemeyen durum) yok`).toBe(0);
            expect(c.yildizlar, `${L.ad}: üç yıldız da alınabilir`).toEqual([true, true, true]);
            expect(c.enKisa, `${L.ad}: en kısa yol çok kısa değil`).toBeGreaterThanOrEqual(12);
        }
        // Rota bulucu (tarayıcı testleri bunu sürer) her bölümde üç yıldız + meyvelerle bayrağa varır
        LAB.forEach((L, j) => expect(tamRota(j + 1).adimlar, `${L.ad}: tam rota`).toBeTruthy());
    });

    test('karmaşıklık: bayrak çıkmaz sokakta; bayrağa giden en kısa yolda en az 7 kavşak (yön seçimi), en az 5 çıkmaz sokak', () => {
        const acik = (ch) => ch !== undefined && !K.GECILMEZ.has(ch);
        for (const L of LAB) {
            const k = K.oku(L.harita);
            const ch = (i) => L.harita[(i / k.sut) | 0][i % k.sut];
            const komsu = (i) => [-k.sut, k.sut, -1, 1].filter((d) => !((d === -1 && i % k.sut === 0) || (d === 1 && i % k.sut === k.sut - 1)) && acik(ch(i + d)));
            expect(komsu(k.F).length, `${L.ad}: bayrak çıkmaz sokakta (yolun ortasında değil)`).toBe(1);
            // Çözücünün kurallarıyla (buz, kapı, ışınlanma, meyve) bayrağa giden en kısa yolun kareleri
            const tam = (1 << k.meyveler.length) - 1;
            const ad = (d) => `${d.i}|${d.an ? 1 : 0}${d.ka ? 1 : 0}|${d.me}`;
            const bas = { i: k.S, an: false, ka: false, me: 0 };
            const once = new Map([[ad(bas), null]]);
            const kuyruk = [bas];
            let son = null;
            while (kuyruk.length && !son) {
                const s = kuyruk.shift();
                if (s.i === k.F && s.me === tam) { son = s; break; }
                for (let y = 0; y < 4; y++) {
                    const iz = [];
                    const n = K.hamle(k, s, y, iz);
                    if (!n || once.has(ad(n))) continue;
                    once.set(ad(n), { onceki: ad(s), iz });
                    kuyruk.push(n);
                }
            }
            const kareler = new Set([k.S]);
            for (let a = ad(son); once.get(a); a = once.get(a).onceki) once.get(a).iz.forEach((i) => kareler.add(i));
            const karar = [...kareler].filter((i) => komsu(i).length >= 3).length;
            expect(karar, `${L.ad}: yolda yön seçilen kavşak`).toBeGreaterThanOrEqual(7);
            let cikmaz = 0;
            for (let i = 0; i < k.sat * k.sut; i++) if (acik(ch(i)) && !'SF'.includes(ch(i)) && komsu(i).length === 1) cikmaz++;
            expect(cikmaz, `${L.ad}: çıkmaz sokak`).toBeGreaterThanOrEqual(5);
        }
    });

    test('mekanikler: buz, ışınlanma, anahtar-kapı, su-köprü ve meyve en az bir labirentte; ilk labirent yalnız yürüyüş', () => {
        const var_ = (ch) => LAB.filter((L) => L.harita.join('').includes(ch)).map((L) => L.ad);
        expect(var_('_').length).toBeGreaterThan(0);
        expect(var_('1').length).toBeGreaterThan(0);
        expect(var_('A').length).toBeGreaterThan(0);
        expect(var_('~').length).toBeGreaterThan(0);
        expect(var_('=').length).toBeGreaterThan(0);
        expect(var_('m').length).toBeGreaterThan(0);
        expect(LAB[0].harita.join('').replace(/[#.SF*]/g, ''), 'ilk labirentte yalnız yol, duvar, yıldız').toBe('');
    });

    test('tempo testere dişi: öğretir başlar, en çok iki ağır bölüm üst üste, zirveden önce soluklanma, mekanik önce hafif bölümde', () => {
        expect(LAB[0].tur).toBe('ogret');
        expect(LAB[LAB.length - 1].tur).toBe('zirve');
        expect(LAB[LAB.length - 2].tur, 'zirveden hemen önce soluklanma').toBe('dinlen');
        let ust = 0;
        for (const L of LAB) {
            ust = L.yogunluk >= 0.7 ? ust + 1 : 0;
            expect(ust, `${L.ad}: en çok iki ağır bölüm üst üste`).toBeLessThanOrEqual(2);
        }
        // Bir mekanik ilk kez çıktığı bölüm ağır değil (zirve hariç: orada yalnız tanıdık mekanikler birleşir)
        const ilk = {};
        LAB.forEach((L, j) => {
            for (const ch of new Set(L.harita.join('').replace(/[#.SF*]/g, ''))) if (!(ch in ilk)) ilk[ch] = j;
        });
        for (const [ch, j] of Object.entries(ilk)) {
            expect(LAB[j].tur, `"${ch}" ilk kez ${LAB[j].ad} labirentinde: zirvede tanışılmaz`).not.toBe('zirve');
            expect(LAB[j].yogunluk, `"${ch}" ilk kez ${LAB[j].ad} labirentinde: ağır değil`).toBeLessThan(0.8);
        }
        const yogun = LAB.map((L) => L.yogunluk);
        expect(Math.max(...yogun)).toBe(yogun[yogun.length - 1]);
    });

    test('modeller: kullanılan her dosya depoda; kayıt diskle birebir (sha256), her pakette CC0 lisans metni', () => {
        const paketler = Object.keys(MODEL_KAYDI.paketler);
        // Oyun kodunun andığı modeller ('paket/ad') + karakterler + karakter önizlemeleri
        const anilan = new Set();
        const re = new RegExp(`'((?:${paketler.join('|')})/[A-Za-z0-9_-]+)'`, 'g');
        for (const m of OYUN_METNI.matchAll(re)) anilan.add(`${m[1]}.glb`);
        const kar = [...OYUN_METNI.matchAll(/\{ id: '(animal-[a-z]+)', ad: '[^']+' \}/g)].map((m) => m[1]);
        expect(kar.length, 'en az 6 karakter').toBeGreaterThanOrEqual(6);
        kar.forEach((id) => { anilan.add(`cube-pets/${id}.glb`); anilan.add(`cube-pets/Previews/${id}.png`); });
        for (const p of anilan) expect(fs.existsSync(path.join(ROOT, MODEL, p)), `${p} depoda`).toBe(true);

        const diskte = [];
        const gez = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? gez(path.join(d, e.name)) : diskte.push(path.relative(path.join(ROOT, MODEL), path.join(d, e.name)).split(path.sep).join('/'))));
        gez(path.join(ROOT, MODEL));
        const kayitli = [];
        for (const [p, v] of Object.entries(MODEL_KAYDI.paketler)) {
            expect(v.lisans, `${p} lisansı`).toBe('CC0 1.0');
            expect(v.kaynak, `${p} kaynağı`).toMatch(/^https:\/\/kenney\.nl\/assets\//);
            expect(v.dosyalar['LICENSE-kenney.txt'], `${p}: lisans metni kayıtlı`).toBeTruthy();
            const lisans = fs.readFileSync(path.join(ROOT, MODEL, p, 'LICENSE-kenney.txt'), 'utf8');
            expect(lisans, `${p}: CC0 metni`).toMatch(/Creative Commons Zero|CC0/);
            for (const [dosya, sha] of Object.entries(v.dosyalar)) {
                const tam = path.join(ROOT, MODEL, p, dosya);
                expect(crypto.createHash('sha256').update(fs.readFileSync(tam)).digest('hex'), `${p}/${dosya} özeti`).toBe(sha);
                kayitli.push(`${p}/${dosya}`);
            }
        }
        expect(diskte.sort(), 'klasörde kayıt dışı dosya yok').toEqual(kayitli.sort());
        // Kullanılmayan model taşınmaz: her .glb oyun kodunda anılıyor
        expect(diskte.filter((d) => d.endsWith('.glb')).sort()).toEqual([...anilan].filter((d) => d.endsWith('.glb')).sort());
        // Çocuk sitesi: şiddet / korku çağrıştıran model yok
        expect(diskte.filter((d) => /weapon|turret|cannon|sword|gun|skull|bone|grave|zombie|ghost|spike|bomb|saw|blade|axe|knife/i.test(d))).toEqual([]);
        expect(fs.readFileSync(path.join(ROOT, 'GORSEL-KAYNAKLARI.md'), 'utf8'), 'kaynak ve lisans kaydı').toContain('Labirent Dünyası');
    });

    test('ikonlar hazır setten; three.js kopyası lisanslı ve kayıtlı; oyun kaydı tam', () => {
        const beklenen = Object.keys(IKON_KAYDI.dosyalar).filter((d) => d.startsWith(IKON)).map((d) => d.slice(IKON.length)).sort();
        expect(beklenen.length).toBeGreaterThanOrEqual(6);
        expect(fs.readdirSync(path.join(ROOT, IKON)).sort()).toEqual(beklenen);
        for (const d of beklenen) expect(OYUN_METNI.includes(`'${d.replace('.svg', '')}'`) || OYUN_METNI.includes(d), `${d} oyunda kullanılıyor`).toBe(true);
        expect(IKON_KAYDI.ikonlar[SLUG], 'hub ikonu kaydı').toBeTruthy();
        expect(fs.existsSync(path.join(ROOT, 'assets/images/hub', `${SLUG}.svg`))).toBe(true);

        // js/lib/README.md kuralı: özet LF hâlinin (git blob) özeti; Windows çalışma ağacı CRLF olabilir
        const three = Buffer.from(fs.readFileSync(path.join(ROOT, 'js/lib/three.r128.min.js'), 'latin1').split('\r\n').join('\n'), 'latin1');
        expect(crypto.createHash('sha256').update(three).digest('hex')).toBe('9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2');
        expect(fs.existsSync(path.join(ROOT, 'js/lib/LICENSES/three.js-r128-MIT.txt'))).toBe(true);
        expect(fs.readFileSync(path.join(ROOT, 'js/lib/README.md'), 'utf8')).toContain('three.r128.min.js');

        expect(KAYIT.module).toBe('LabirentDunyasi');
        expect(KAYIT.files.js.slice(0, 2)).toEqual(['js/lib/three.r128.min.js', 'js/lib/GLTFLoader.r128.js']);
        expect(KAYIT.files.js.indexOf('js/games/labirent-dunyasi-kurallar.js')).toBeLessThan(KAYIT.files.js.indexOf('js/games/labirent-dunyasi.js'));
    });
});

/* ─────────────────────────── Tarayıcıda ─────────────────────────── */
test.describe('oyun (/?oyun=labirent-dunyasi)', () => {
    test.use({ viewport: { width: 960, height: 600 } });   // yazılım WebGL'de daha az piksel: daha hızlı kare
    test.describe.configure({ timeout: 90000 });
    test('açılış: tanıtım panosu, 10 çip, karakter, sahne çizildi; Başla ile oyun, HUD', async ({ page, hatalar }) => {
        await oyunuAc(page);
        const kart = page.locator('.ld-kart');
        await expect(kart.locator('.ld-baslik')).toHaveText(`1. ${LAB[0].ad}`);
        await expect(kart.locator('.ld-yonerge')).toHaveText(LAB[0].yonerge);
        await expect(page.locator('.ld-cip')).toHaveCount(LAB.length);
        await expect(page.locator('.ld-cip[aria-pressed="true"]')).toHaveAttribute('data-seviye', '1');
        await expect(page.locator('.ld-karakter-dugme img')).toHaveJSProperty('complete', true);
        // Sahne gerçekten çizildi: tuvalin ekran görüntüsünde çok renk var (WebGL tamponu doğrudan okunamaz)
        const png = (await page.locator('.ld-tuval').screenshot()).toString('base64');
        const renkler = await page.evaluate(async (b64) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + b64;
            await img.decode();
            const o = document.createElement('canvas');
            o.width = 48; o.height = 48;
            o.getContext('2d').drawImage(img, 0, 0, 48, 48);
            const v = o.getContext('2d').getImageData(0, 0, 48, 48).data;
            const s = new Set();
            for (let i = 0; i < v.length; i += 4) s.add((v[i] >> 4) + ',' + (v[i + 1] >> 4) + ',' + (v[i + 2] >> 4));
            return s.size;
        }, png);
        expect(renkler, 'sahnede çok renk (model çizildi)').toBeGreaterThan(8);
        await baslat(page);
        await expect(page.locator('.ld-kart')).toHaveCount(0);
        await expect(page.locator('.ld-ust')).toContainText(LAB[0].ad);
        await expect(page.locator('.ld-dugmeler button')).toHaveCount(4);
        await expect(page.locator('.ld-dugmeler')).toBeVisible();
        const d = await durum(page);
        expect(d).toMatchObject({ durum: 'oyun', seviye: 1, yildiz: 0, bitti: false, kamKip: 'oyun' });
        expect(hatalar).toEqual([]);
    });

    test('ok tuşu tanıtımda oyunu başlatır; klavyeyle yürür, duvardan geçemez', async ({ page }) => {
        await oyunuAc(page);
        const k = K.oku(LAB[0].harita);
        const s0 = await durum(page);
        expect(s0.kare).toBe(k.S);
        await page.keyboard.down('ArrowRight');
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        await expect.poll(async () => (await durum(page)).x, 'sağa yürüdü').toBeGreaterThan(s0.x + 1.5);
        await page.keyboard.up('ArrowRight');
        // S'nin yukarısı duvar: yukarı basılı tutulsa da aynı satırda kalır
        const s1 = await durum(page);
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(700);
        await page.keyboard.up('ArrowUp');
        const s2 = await durum(page);
        const kuzeyDuvar = LAB[0].harita[s1.satir - 1][s1.sutun] === '#';
        if (kuzeyDuvar) {
            expect(s2.satir, 'duvardan geçilmedi').toBe(s1.satir);
            expect(s2.z, 'duvarın içine girmedi').toBeGreaterThan(s1.z - 0.25);
        }
        // WASD da yürütür
        await page.keyboard.down('KeyA');
        await expect.poll(async () => (await durum(page)).x).toBeLessThan(s2.x - 0.5);
        await page.keyboard.up('KeyA');
    });

    for (let n = 1; n <= LAB.length; n++) {
        test(`baştan sona: ${n}. ${LAB[n - 1].ad} — üç yıldız${LAB[n - 1].harita.join('').includes('m') ? ' + meyveler' : ''} → bayrak → seviye sonu`, async ({ page, hatalar }) => {
            test.setTimeout(120000);
            const { adimlar } = tamRota(n);
            const harita = LAB[n - 1].harita.join('');
            await oyunuAc(page, n);
            await baslat(page);
            const s = await rotaSur(page, adimlar);
            expect(s.hata, JSON.stringify(s)).toBeUndefined();
            expect(s.d.yildiz, 'üç yıldız toplandı').toBe(3);
            expect(s.d.bitti, 'bayrağa varıldı').toBe(true);
            if (harita.includes('_')) expect(s.iz.kayma, 'buzda kayıldı').toBe(true);
            if (harita.includes('1')) expect(s.iz.isik, 'ışınlanıldı').toBe(true);
            if (harita.includes('A')) expect(s.iz.kapi, 'anahtarla kapı açıldı').toBe(true);
            if (harita.includes('m')) expect(s.d.meyve).toBe(harita.split('m').length - 1);
            await expect(ld(page)).toHaveAttribute('data-bitti', '1');
            await expect(ld(page)).toHaveAttribute('data-yildiz', '3');
            if (n < LAB.length) {                                          // ara labirent: pencere yok, sıradaki kendiliğinden gelir
                await expect(ld(page)).toHaveAttribute('data-seviye', String(n + 1));
                await expect(page.locator('#level-complete')).toBeHidden();
            } else await expect(page.locator('#level-complete')).toBeVisible();
            expect(await page.evaluate((m) => Progress.getLevelStars('labirent-dunyasi', m), n), 'kayıt: 3 yıldız').toBe(3);
            expect(hatalar).toEqual([]);
        });
    }

    test('meyveler eksikken bayrak açılmaz: uyarı çıkar, oyun sürer', async ({ page }) => {
        const n = LAB.findIndex((L) => L.harita.join('').includes('m')) + 1;
        const { adimlar } = tamRota(n, { yildizsiz: true, meyvesiz: true });
        await oyunuAc(page, n);
        await baslat(page);
        await expect(page.locator('.ld-ust')).toContainText('0 / ');
        const s = await rotaSur(page, adimlar);
        expect(s.hata, JSON.stringify(s)).toBeUndefined();
        expect(s.d.kare).toBe(K.oku(LAB[n - 1].harita).F);
        expect(s.d.bitti, 'meyvesiz bitmez').toBe(false);
        await expect(page.locator('.ld-bilgi')).toContainText('Önce bütün meyveleri topla!');
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        await expect(page.locator('#level-complete')).toBeHidden();
    });

    test('İpucu okları, Kuş Bakışı ve Baştan', async ({ page }) => {
        await oyunuAc(page, 2);
        await baslat(page);
        await page.keyboard.press('KeyH');
        await expect.poll(async () => (await durum(page)).ipucu, 'ipucu okları').toBeGreaterThan(0);
        await page.locator('.ld-kus').click();
        await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'true');
        expect((await durum(page)).kamKip).toBe('kus');
        await page.keyboard.press('KeyM');
        expect((await durum(page)).kamKip).toBe('oyun');
        await expect(page.locator('.ld-kus')).toHaveAttribute('aria-pressed', 'false');
        // Açık yöne biraz yürü, sonra Baştan: başlangıç karesine döner, oyun sürer
        const S = K.oku(LAB[1].harita).S;
        const tus = acikYon(2);
        await page.keyboard.down(tus);
        await expect.poll(async () => (await durum(page)).kare).not.toBe(S);
        await page.keyboard.up(tus);
        await page.locator('.ld-dugmeler button', { hasText: 'Baştan' }).click();
        await expect.poll(async () => { const d = await durum(page); return d.durum === 'oyun' && d.kare; }).toBe(S);
    });

    test('çiple labirent seçilir (araç çubuğu da geçer); karakter seçilir ve kaydedilir', async ({ page }) => {
        await oyunuAc(page);
        await page.locator('.ld-cip[data-seviye="4"]').click();
        await expect(ld(page)).toHaveAttribute('data-seviye', '4');
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await expect(page.locator('.ld-kart .ld-baslik')).toHaveText(`4. ${LAB[3].ad}`);
        await expect(page.locator('#toolbar-level .level-dot.active')).toHaveCount(1);
        expect(await page.evaluate(() => GameEngine.getCurrentLevel())).toBe(4);

        await page.locator('.ld-karakter-dugme').click();
        await expect(page.locator('.ld-karakter')).toHaveCount(8);
        await page.locator('.ld-karakter[data-karakter="animal-panda"]').click();
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await expect(page.locator('.ld-karakter-dugme')).toContainText('Panda');
        expect((await durum(page)).karakter).toBe('animal-panda');
        expect(await page.evaluate(() => Progress.getSettings().labirentKarakter)).toBe('animal-panda');
        // Yeniden başlatınca seçim hatırlanır
        await page.evaluate(() => GameEngine.startGame(LabirentDunyasi, 1));
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        expect((await durum(page)).karakter).toBe('animal-panda');
    });

    test('oyundan çıkınca dinleyici, döngü ve WebGL bağlamı kalmaz; yeniden başlatınca tek sahne olur', async ({ page }) => {
        await page.addInitScript(() => {
            const canli = { keydown: new Set(), keyup: new Set(), visibilitychange: new Set() };
            const ekle = document.addEventListener.bind(document);
            const kaldir = document.removeEventListener.bind(document);
            document.addEventListener = (tur, fn, ...a) => {
                if (canli[tur] && /games\/labirent-dunyasi[^/]*\.js/.test(String(new Error().stack))) canli[tur].add(fn);
                return ekle(tur, fn, ...a);
            };
            document.removeEventListener = (tur, fn, ...a) => { if (canli[tur]) canli[tur].delete(fn); return kaldir(tur, fn, ...a); };
            window.__ldDinleyici = () => ({ keydown: canli.keydown.size, keyup: canli.keyup.size, visibilitychange: canli.visibilitychange.size });
            // Açılan WebGL bağlamları: kaybedilmeyen kalmasın
            const baglamlar = [];
            const asil = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (tur, ...a) {
                const b = asil.call(this, tur, ...a);
                if (b && /webgl/.test(tur) && !baglamlar.includes(b)) baglamlar.push(b);
                return b;
            };
            window.__ldBaglam = () => baglamlar.filter((b) => !b.isContextLost()).length;
        });
        await oyunuAc(page);
        const oyunda = await page.evaluate(() => window.__ldDinleyici());
        expect(oyunda).toEqual({ keydown: 1, keyup: 1, visibilitychange: 1 });
        expect(await page.evaluate(() => window.__ldBaglam())).toBe(1);

        await page.evaluate(() => GameEngine.startGame(LabirentDunyasi, 3));
        await expect(ld(page)).toHaveCount(1);
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        expect(await page.evaluate(() => window.__ldDinleyici())).toEqual(oyunda);
        expect(await page.evaluate(() => window.__ldBaglam()), 'eski bağlam bırakıldı').toBe(1);

        await baslat(page);
        await page.locator('#game-home').click();
        await expect(ld(page)).toHaveCount(0);
        expect(await page.evaluate(() => window.__ldDinleyici())).toEqual({ keydown: 0, keyup: 0, visibilitychange: 0 });
        expect(await page.evaluate(() => window.__ldBaglam()), 'WebGL bağlamı kalmadı').toBe(0);
        await page.keyboard.press('ArrowLeft');
        await page.waitForTimeout(400);
        expect(await page.evaluate(() => LabirentDunyasi.__durum().durum)).toBe('yukleniyor');
    });

    // 24 Ara 2026: tests/otomatik-gecis.spec.js'ten taşındı. Orada dört işçiyle, obur-delik ve penaltı testlerinin yanında koşuyordu;
    // yazılım WebGL işlemciyi paylaşınca sahne 60 sn'de açılmıyordu (dört çekirdekte ölçüm: tek başına 38 sn, onların yanında 144 sn).
    test('Labirent Dünyası: kendiliğinden gelen labirentte yönerge okunur, "Başla" beklenmez', async ({ page, hatalar }) => {
        test.setTimeout(180000);
        await page.setViewportSize({ width: 640, height: 400 });     // yazılımla çizimde süre piksel sayısıyla büyür
        await page.goto(`/?oyun=${SLUG}`);
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: 60000 });
        await page.waitForTimeout(7000);
        await expect(ld(page), 'çocuğun kendi açtığı ilk labirent "Başla"yı bekler').toHaveAttribute('data-durum', 'tanitim');
        await page.evaluate(() => GameEngine.onComplete(3));
        await expect(ld(page)).toHaveAttribute('data-seviye', '2', { timeout: 20000 });
        await expect(ld(page)).toHaveAttribute('data-durum', /^(tanitim|oyun)$/, { timeout: 60000 });
        await expect(ld(page), '"Başla"ya basılmadan başlar').toHaveAttribute('data-durum', 'oyun', { timeout: 30000 });
        await expect(page.locator('.ld-kart')).toHaveCount(0);
        expect(hatalar).toEqual([]);
    });
});

test.describe('dokunmatik telefon (390 × 780)', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    // Sahne yükleme sınırı (YUKLEME, 45 sn) varsayılan 30 sn test süresine sığmaz: oyun testleriyle aynı pay
    test.describe.configure({ timeout: 90000 });

    test('parmakla sürükleyince yürür, sanal kol görünür; bırakınca durur; sayfa yana taşmaz', async ({ page, hatalar }) => {
        await oyunuAc(page);
        await page.locator('.ld-basla').tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'oyun');
        const s0 = await durum(page);
        const kutu = await page.locator('.ld-tuval').boundingBox();
        const x0 = kutu.x + kutu.width / 2, y0 = kutu.y + kutu.height * 0.6;
        // Dokunma sürüklemesi: pointer olayları (dokunma kaynağı) — CDP ile gerçek dokunuş
        const cdp = await page.context().newCDPSession(page);
        const dokun = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        await dokun('touchStart', x0, y0);
        for (let i = 1; i <= 6; i++) await dokun('touchMove', x0 + i * 10, y0);
        await expect(page.locator('.ld-kol')).toHaveClass(/acik/);
        // Yazılım WebGL yükte saniyede birkaç kare çizebilir (kare başına oyun saati en çok 0,05 sn): bekleme payı geniş
        await expect.poll(async () => (await durum(page)).x, { message: 'sağa yürüdü', timeout: 20000 }).toBeGreaterThan(s0.x + 0.5);
        await dokun('touchEnd', x0 + 60, y0);
        await expect(page.locator('.ld-kol')).not.toHaveClass(/acik/);
        const s1 = await durum(page);
        await page.waitForTimeout(400);
        expect(Math.abs((await durum(page)).x - s1.x), 'bırakınca durdu').toBeLessThan(0.05);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        expect(hatalar).toEqual([]);
    });
});

test.describe('küçük telefon (320 × 568)', () => {
    test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
    // Kale (25×25) sahnesi CI'da yazılım WebGL'de iki kez kurulur (açılış + karakter değişimi): 30 sn yetmiyor
    test.describe.configure({ timeout: 90000 });

    test('tanıtım panosu, 10 çip, karakter seçimi ve oyun düğmeleri ekrana sığar', async ({ page }) => {
        await oyunuAc(page, 10);
        const sigar = async (sel) => {
            const b = await page.locator(sel).first().boundingBox();
            expect(b, `${sel} görünür`).toBeTruthy();
            expect(b.x, `${sel} solda taşmaz`).toBeGreaterThanOrEqual(0);
            expect(b.x + b.width, `${sel} sağda taşmaz`).toBeLessThanOrEqual(320.5);
        };
        await sigar('.ld-kart');
        await sigar('.ld-cipler');
        await expect(page.locator('.ld-basla')).toBeInViewport();
        for (const c of await page.locator('.ld-cip').all()) {
            const b = await c.boundingBox();
            expect(Math.min(b.width, b.height), 'çip dokunma hedefi ≥ 40 px').toBeGreaterThanOrEqual(40);
        }
        await page.locator('.ld-karakter-dugme').tap();
        await sigar('.ld-karakterler');
        await page.locator('.ld-karakter').first().tap();
        await expect(ld(page)).toHaveAttribute('data-durum', 'tanitim', { timeout: YUKLEME });
        await page.locator('.ld-basla').tap();
        for (const b of await page.locator('.ld-dugmeler button').all()) {
            await expect(b).toBeInViewport();
            const k = await b.boundingBox();
            expect(Math.min(k.width, k.height), 'oyun düğmesi ≥ 44 px').toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
});
