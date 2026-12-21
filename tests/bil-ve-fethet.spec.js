/* ============================================
   Bil ve Fethet testi (games/bil-ve-fethet/) — harita fethi + bilgi yarışması, tek dosyalık oyun.
   --------------------------------------------
   Kaynak (tarayıcısız):
   - index.html, kaynak/build.py'nin game_template.html + gamedata.json + questionbank.js'ten ürettiğiyle aynı
     (oyun dosyası elle düzenlenmemiş; yayındaki düzeltmeler kaynağa taşınmış);
   - soru bankası: her ders, kademe ve zorlukta 4 farklı seçenek ve geçerli cevap; "aynı cevap" iki seçenek yok;
   - zorluk işe yarıyor: Etek ile Zirve soruları hiç örtüşmez;
   - iki doğru cevaplı sorular düzeldi (iki kıtalı ülkeler, eş anlam zinciri, mide–bağırsak, SI sıcaklık birimi, "They are");
   - eski soru testi (kaynak/test_opts.js) geçiyor;
   - harita: tarih değiştirme çizgisini kesen Rusya ve Fiji haritayı boydan boya şeritle kesmez; başkent
     yıldızı ülkenin içinde; Fiji Pasifik'e, Madagaskar Afrika'ya bağlı, Lesotho denizden bağlanmaz;
     kaynak/harita_duzelt.py tekrar çalışınca veri değişmez;
   - tarih soruları doğru fiille: kanun "kabul edilmiştir", antlaşma "imzalanmıştır".
   Tarayıcıda (/games/bil-ve-fethet/index.html, konsolda hata ve uyarı yok):
   - Türkçe sayı ekleri (%10'u, %20'si, %40'ı, %100'ü); matematik seçenekleri eksiye inmez;
   - ☰ menüsü oyunu durdurur: saat, gelir, karşı saldırı; duyurulmuş karşı saldırı menünün ALTINDA açılmaz,
     "Devam Et" ile yeniden duyurulur ve cevap düğmeleri en üstte olur; sekme gizlenince soru süresi durur;
   - savunma: savunma seviyesi yükseldikçe kaybetme olasılığı artmaz; kayıp en fazla %50;
   - %99'dan 9/10 ile tam fetih (%100 görünen ülke saldırılabilir kalmaz); eski kayıttaki %99,9 tam sayılır;
   - "Yeniden Başlat" iki dokunuş ister ve sefer kaydını silmez; tek ders seçilince matematik sorusu gelmez;
   - harita: Fiji ile başlayınca harita Fiji'ye yakınlaşır (eskiden bütün dünyaya uzaklaşıyordu), komşular
     Vanuatu ve Yeni Kaledonya (eskiden Angola ve Namibya); başkent yıldızı küçük adayı örtmez;
   - telefon: bildirim üst şeridin altında, hedef paneli açıkken yakınlaştırma sütunu gizli, yatay ekranda savaş kartı sığar;
     360 px telefonda anaokulu sayma sorusunun bütün emojileri ekranda (13 yıldızın ikisi dışarıda kalıyordu).
   Çalıştırma: npm run test:bil-ve-fethet (PORT=8777 ile başka port).
   ============================================ */
'use strict';
/* global S, DATA, byId, $, onCountryClick, startBattle, finishBattle, npcSkoru, npcSaldirisiDuyur, attackableIds,
   openTarget, closeTarget, toast, persist, refreshHUD, oyunAni, duraklatildi, fusePausedLeft, fuseTimer, sayiEki, yuzde,
   tamamla, MATGEN, anaQuestion, genQuestion, askedQ, DIN, SHAPES, VB, emojiSirasi, emojiGrubu
   -- oyun sayfasının kendi tanımları (page.evaluate içinde) */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { test, expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const OYUN = path.join(ROOT, 'games', 'bil-ve-fethet');
const KAYNAK = path.join(OYUN, 'kaynak');
const ADRES = '/games/bil-ve-fethet/index.html';
const lf = (s) => s.replace(/\r\n/g, '\n');
const oku = (p) => lf(fs.readFileSync(p, 'utf8'));

function banka() {
    const src = oku(path.join(KAYNAK, 'questionbank.js'));
    // soru bankası tarayıcı betiği: Node'da tek kapsamda çalıştırılıp sabitleri döndürülür (kaynak/test_opts.js ile aynı yol)
    return new Function(src + ';return {SUBJGEN,_sameAns,GEO,TR_SYN,IKI_KITA,FEN_SI,EN_BE,DIN};')();
}
const ornekle = (fn, kez) => Array.from({ length: kez }, () => fn());

/* ------------------------------ Kaynak (tarayıcısız) ------------------------------ */
test.describe('kaynak', () => {
    test('oyun dosyası kaynaktan üretilmiş (build.py çıktısıyla aynı)', () => {
        const tpl = oku(path.join(KAYNAK, 'game_template.html'));
        const veri = oku(path.join(KAYNAK, 'gamedata.json'));
        const soru = oku(path.join(KAYNAK, 'questionbank.js'));
        const beklenen = tpl.split('__GAMEDATA__').join(veri).split('__QUESTIONBANK__').join(soru);
        const gercek = oku(path.join(OYUN, 'index.html'));
        let i = 0;
        while (i < beklenen.length && beklenen[i] === gercek[i]) i++;
        expect(i === beklenen.length && i === gercek.length,
            `index.html ${i}. karakterde kaynaktan ayrılıyor: "${gercek.slice(i, i + 80)}" — kaynak/ klasöründe python build.py çalıştır`).toBe(true);
        // yayındaki dosyada elle eklenmiş satırlar artık şablonda
        expect(gercek).toContain('<meta name="robots" content="noindex, follow">');
        expect(gercek).toContain('<link rel="canonical" href="https://bilnetoyun.com/oyunlar/bil-ve-fethet/">');
    });

    test('soru bankası: her ders, kademe ve zorlukta 4 farklı seçenek ve geçerli cevap', () => {
        const { SUBJGEN, _sameAns } = banka();
        const hatalar = [];
        for (const ders of Object.keys(SUBJGEN)) {
            for (const kademe of Object.keys(SUBJGEN[ders])) {
                for (const d of [1, 2, 3, 4]) {
                    for (const q of ornekle(() => SUBJGEN[ders][kademe](d), 300)) {
                        const ayni = q.opts.some((a, i) => q.opts.some((b, j) => j > i && _sameAns(a, b)));
                        if (!q.q || q.opts.length !== 4 || q.ans < 0 || q.ans > 3 || ayni) hatalar.push(`${ders}.${kademe} d=${d}: ${JSON.stringify(q)}`);
                    }
                }
            }
        }
        expect(hatalar.slice(0, 5)).toEqual([]);
    });

    test('zorluk işe yarıyor: Etek ile Zirve soruları hiç örtüşmez', () => {
        const { SUBJGEN } = banka();
        const ortusen = [];
        for (const ders of Object.keys(SUBJGEN)) {
            for (const kademe of Object.keys(SUBJGEN[ders])) {
                const metin = (d) => new Set(ornekle(() => SUBJGEN[ders][kademe](d).q, 3000));
                const etek = metin(1), zirve = metin(4);
                expect(zirve.size, `${ders}.${kademe} Zirve soruları`).toBeGreaterThan(5);
                const ortak = [...etek].filter((q) => zirve.has(q));
                if (ortak.length) ortusen.push(`${ders}.${kademe}: ${ortak.length} ortak, ör. "${ortak[0]}"`);
            }
        }
        expect(ortusen).toEqual([]);
    });

    test('iki doğru cevaplı sorular düzeldi', () => {
        const { SUBJGEN, GEO, TR_SYN, IKI_KITA, FEN_SI, EN_BE, DIN } = banka();
        expect(GEO.map((g) => g[0])).not.toContain('İsrail');
        expect(GEO.map((g) => g[0]), 'Bolivya: anayasal başkent Sucre, hükümet merkezi La Paz').not.toContain('Bolivya');
        expect(TR_SYN.some(([a, b]) => [a, b].sort().join() === 'mutlu,sevinçli'), 'mutlu–sevinçli: "neşeli" sorusunda iki doğru').toBe(false);
        expect(FEN_SI.find((u) => u[0] === 'Sıcaklık')[1]).toBe('Kelvin');
        expect(EN_BE.find((b) => b[0] === 'They')).toEqual(['They', 'are', 'students']);
        expect(DIN.length).toBeGreaterThanOrEqual(20);
        const sorular = [];
        for (const k of ['orta', 'lise']) for (const d of [1, 2, 3, 4]) sorular.push(...ornekle(() => SUBJGEN.cog[k](d), 400));
        for (const k of ['ilk', 'orta']) for (const d of [1, 2, 3, 4]) sorular.push(...ornekle(() => SUBJGEN.fen[k](d), 400));
        let soluk = 0;
        for (const q of sorular) {
            const kita = q.q.match(/^(.+) hangi kıtada yer alır\?$/);
            if (kita) expect(IKI_KITA.has(kita[1]), `${kita[1]} iki kıtada: iki doğru cevap`).toBe(false);
            if (q.q === 'Hangi organımız besinleri sindirir?') expect(q.opts).not.toContain('Bağırsak');
            if (/Soluk alırken vücudumuza aldığımız gaz/.test(q.q)) { soluk++; expect(q.opts, 'soluduğumuz havanın çoğu azot').not.toContain('Azot'); }
            if (q.q === 'Hangi organımız sindirilen besinlerin kana geçmesini sağlar?') expect(q.opts).not.toContain('Mide');
        }
        expect(soluk, 'soluk sorusu örneklemde yok: denetim boşa çalışıyor').toBeGreaterThan(0);
    });

    test('harita: tarih değiştirme çizgisi şerit çizmez, başkent noktası ülkenin içinde, komşuluklar coğrafyaya uygun', () => {
        const veri = JSON.parse(oku(path.join(KAYNAK, 'gamedata.json')));
        const by = Object.fromEntries(veri.map((c) => [c.id, c]));
        const ad = Object.fromEntries(veri.map((c) => [c.n, c]));
        const halkalar = (c) => c.p.map((s) => [...s.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]));
        const icinde = (x, y, r) => {
            let ic = false;
            for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
                const [x1, y1] = r[i], [x2, y2] = r[j];
                if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) ic = !ic;
            }
            return ic;
        };
        const serit = [], disari = [];
        for (const c of veri) {
            const rs = halkalar(c);
            for (const r of rs) if (r.some(([x], i) => Math.abs(x - r[(i + 1) % r.length][0]) > 500)) serit.push(c.n);
            if (!rs.some((r) => icinde(c.x, c.y, r))) disari.push(c.n);
        }
        expect(serit, 'haritayı boydan boya kesen halka (tarih değiştirme çizgisi)').toEqual([]);
        expect(disari, 'başkent yıldızı ülkenin dışında').toEqual([]);
        const komsular = (n) => ad[n].nb.map((id) => by[id].n).sort();
        expect(komsular('Fiji')).toEqual(['Vanuatu', 'Yeni Kaledonya']);
        expect(komsular('Madagaskar')).toContain('Mozambik');
        expect(komsular('Lesotho'), 'karayla çevrili Lesotho denizden bağlanmaz').toEqual(['Güney Afrika']);
        expect(komsular('Birleşik Krallık')).toContain('Fransa');
        // komşuluk iki yönlü ve her ülkeden her ülkeye ulaşılır
        for (const c of veri) for (const n of c.nb) expect(by[n].nb, `${c.n} → ${by[n].n}`).toContain(c.id);
        const gorulen = new Set([veri[0].id]), yigin = [veri[0].id];
        while (yigin.length) for (const n of by[yigin.pop()].nb) if (!gorulen.has(n)) { gorulen.add(n); yigin.push(n); }
        expect(gorulen.size).toBe(veri.length);
    });

    test('harita düzeltmesi tekrar çalışınca veri değişmez; build_map.py de çağırır', () => {
        const gecici = fs.mkdtempSync(path.join(os.tmpdir(), 'bvf-'));
        try {
            const veri = fs.readFileSync(path.join(KAYNAK, 'gamedata.json'), 'utf8');
            fs.writeFileSync(path.join(gecici, 'gamedata.json'), veri);
            execFileSync(process.env.PYTHON || 'python', ['-X', 'utf8', path.join(KAYNAK, 'harita_duzelt.py')], { cwd: gecici, stdio: 'pipe' });
            expect(fs.readFileSync(path.join(gecici, 'gamedata.json'), 'utf8') === veri, 'harita_duzelt.py veriyi yeniden değiştirdi').toBe(true);
        } finally {
            fs.rmSync(gecici, { recursive: true, force: true });
        }
        expect(oku(path.join(KAYNAK, 'build_map.py'))).toContain('from harita_duzelt import duzelt');
    });

    test('tarih soruları doğru fiille sorulur (kanun kabul edilir, antlaşma imzalanır)', () => {
        const { SUBJGEN } = banka();
        const metinler = new Set();
        for (const k of ['orta', 'lise']) for (const d of [1, 2, 3, 4]) ornekle(() => SUBJGEN.sos[k](d).q, 600).forEach((q) => metinler.add(q));
        const yanlis = [...metinler].filter((q) => /(Kanunu|Antlaşması|Kongresi|Genelgesi|Zaferi|İnkılabı) hangi yıl(da)? gerçekleşmiştir/.test(q));
        expect(yanlis).toEqual([]);
        expect([...metinler]).toContain('Lozan Antlaşması hangi yıl imzalanmıştır?');
    });

    test('eski soru testi (kaynak/test_opts.js) geçiyor', () => {
        expect(() => execFileSync(process.execPath, ['test_opts.js'], { cwd: KAYNAK, stdio: 'pipe' })).not.toThrow();
    });
});

/* ------------------------------ Tarayıcıda ------------------------------ */
async function ac(page) {
    const hatalar = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') hatalar.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => hatalar.push('pageerror: ' + e.message));
    await page.goto(ADRES);
    await page.waitForFunction(() => typeof DATA !== 'undefined' && document.querySelectorAll('.country').length > 100);
    return hatalar;
}

// Menüden gerçek düğmelerle sefer başlat; ülke seçimi haritanın tıklama işleyicisiyle
async function baslat(page, kademe = 'orta', ulke = 'Türkiye') {
    await page.click('#btnSingle');
    await page.click(`.kademeBtn[data-k="${kademe}"]`);
    await page.click('#btnPickCountry');
    await page.waitForFunction(() => S.phase === 'pick');
    await page.evaluate((ad) => onCountryClick(DATA.find((c) => c.n === ad).id), ulke);
    await page.waitForSelector('#confirmVeil.show');
    await page.click('#btnStart');
    await page.waitForFunction(() => S.phase === 'play');
}

const soruHazir = (page, idx) => page.waitForFunction(
    (i) => S.battle && S.battle.idx === i && document.querySelectorAll('#optGrid button:not([disabled])').length === 4, idx);
const komsu = (page) => page.evaluate(() => [...attackableIds()].find((id) => !(S.own[id] > 0)));

test.describe('tarayıcıda', () => {
    test('Türkçe sayı ekleri ve matematik seçenekleri', async ({ page }) => {
        const hatalar = await ac(page);
        const ekler = await page.evaluate(() => Object.fromEntries(
            [0, 2, 3, 4, 5, 6, 9, 10, 12, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100, 1000].map((n) => [n, sayiEki(n)])));
        expect(ekler).toEqual({
            0: 'ı', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 9: 'u', 10: 'u', 12: 'si', 20: 'si', 25: 'i',
            30: 'u', 40: 'ı', 50: 'si', 60: 'ı', 70: 'i', 75: 'i', 80: 'i', 90: 'ı', 100: 'ü', 1000: 'i',
        });
        expect(await page.evaluate(() => [yuzde(0.994), yuzde(0.5), yuzde(1), tamamla(0.995), tamamla(0.99)])).toEqual([99, 50, 100, 1, 0.99]);

        const sonuc = await page.evaluate(() => {
            const kotu = [], ek = [];
            for (const k of ['ana', 'ilk', 'orta', 'lise']) {
                for (let d = 1; d <= 4; d++) {
                    for (let i = 0; i < 400; i++) {
                        const q = k === 'ana' ? anaQuestion(d) : MATGEN[k](d);
                        const s = q.opts.map(String);
                        const dogru = Number(s[q.ans]);
                        if (s.length !== 4 || new Set(s).size !== 4 || q.ans < 0 || q.ans > 3) kotu.push('seçenek: ' + q.q + ' ' + s);
                        else if (dogru >= 0 && s.some((o) => Number(o) < 0)) kotu.push('eksi çeldirici: ' + q.q + ' ' + s);
                        if (/hazırlık/.test(q.q)) kotu.push('garip metin: ' + q.q);
                        for (const m of q.q.matchAll(/%(\d+)'([a-zçğıöşü]+)/g)) if (m[2] !== sayiEki(+m[1])) ek.push(q.q);
                    }
                }
            }
            return { kotu: [...new Set(kotu)].slice(0, 5), ek: [...new Set(ek)].slice(0, 5), sekiller: SHAPES.map((x) => x[1]) };
        });
        expect(sonuc.kotu).toEqual([]);
        expect(sonuc.ek).toEqual([]);
        expect(sonuc.sekiller, 'kare de bir dörtgendir: iki doğru cevap').not.toContain('dörtgen');
        expect(hatalar).toEqual([]);
    });

    test("harita: Fiji ile başlayınca Fiji'ye yakınlaşır, komşular Pasifik'te; başkent yıldızı adayı örtmez", async ({ page }) => {
        const hatalar = await ac(page);
        const rusya = await page.evaluate(() => DATA.find((c) => c.n === 'Rusya')._fbb.x);
        expect(rusya, 'Rusya yakınlaşma kutusu haritanın öbür ucundaki Çukotka parçasını saymaz').toBeGreaterThan(500);
        await baslat(page, 'orta', 'Fiji');
        await expect.poll(() => page.evaluate(() => VB.w), { message: 'Fiji seçilince harita bütün dünyaya uzaklaşmamalı' }).toBeLessThan(200);
        const s = await page.evaluate(() => ({ x: VB.x, komsu: [...attackableIds()].map((id) => byId[id].n).sort(), yildiz: $('capStar').getBBox().width }));
        expect(s.x).toBeGreaterThan(800);
        expect(s.komsu, 'eskiden Angola ve Namibya').toEqual(['Vanuatu', 'Yeni Kaledonya']);
        expect(s.yildiz, 'başkent yıldızı Fiji adasını örtmemeli').toBeLessThan(3);
        expect(hatalar).toEqual([]);
    });

    test('☰ menüsü oyunu durdurur: saat, gelir ve karşı saldırı işlemez; Devam Et sürdürür', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        await page.evaluate(() => { S.startedAt -= 65000; refreshHUD(); });
        await page.click('#zMenu');
        await expect(page.locator('#pauseVeil')).toHaveClass(/show/);
        const once = await page.evaluate(() => ({ saat: $('clockV').textContent, altin: S.gold, an: oyunAni(), gelir: !!S._tickT, hud: !!S._hudT }));
        expect(once).toMatchObject({ saat: '01:05', gelir: false, hud: false });
        await page.waitForTimeout(2200);
        expect(await page.evaluate(() => ({ saat: $('clockV').textContent, altin: S.gold, an: oyunAni() })))
            .toEqual({ saat: once.saat, altin: once.altin, an: once.an });
        await page.click('#btnResume');
        await expect(page.locator('#pauseVeil')).not.toHaveClass(/show/);
        await page.waitForTimeout(1200);
        const gecen = await page.evaluate(() => Math.floor((oyunAni() - S.startedAt) / 1000));
        expect(gecen, 'menüde geçen süre oyun saatine işlememeli').toBeGreaterThanOrEqual(65);
        expect(gecen).toBeLessThanOrEqual(67);
        expect(await page.evaluate(() => !!S._tickT && !!S._hudT && !duraklatildi())).toBe(true);
        expect(hatalar).toEqual([]);
    });

    test('duyurulan karşı saldırı menünün altında açılmaz; Devam Et ile gelir ve cevaplanabilir', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        const id = await page.evaluate(() => { const id = byId[S.startId].nb.find((n) => S.npc[n]); npcSaldirisiDuyur(id); return id; });
        await page.click('#zMenu');   // duyurudan sonraki 1,6 sn içinde
        await page.waitForTimeout(2400);
        expect(await page.evaluate(() => ({
            savas: $('battleVeil').classList.contains('show'), menu: $('pauseVeil').classList.contains('show'), bekleyen: S._npcBekleyen,
        }))).toEqual({ savas: false, menu: true, bekleyen: id });

        await page.click('#btnResume');
        await expect(page.locator('#battleVeil')).toHaveClass(/show/, { timeout: 4000 });
        await soruHazir(page, 0);
        expect(await page.evaluate(() => S.battle.mode)).toBe('defend');
        const ustte = await page.evaluate(() => [...document.querySelectorAll('#optGrid button')].every((b) => {
            const r = b.getBoundingClientRect();
            const ust = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !!ust && b.contains(ust);
        }));
        expect(ustte, 'cevap düğmelerinin üstünde başka katman olmamalı').toBe(true);
        const ans = await page.evaluate(() => S.battle.cur.ans);
        await page.click(`#optGrid button:nth-child(${ans + 1})`);
        await page.waitForFunction(() => S.battle.idx === 1 && S.battle.correct === 1);
        expect(hatalar).toEqual([]);
    });

    test('sekme gizlenince soru süresi durur, cevaptan sonra gelen soru da duraklı başlar', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        const gizle = (h) => page.evaluate((h) => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
            document.dispatchEvent(new Event('visibilitychange'));
        }, h);
        const fitil = () => page.evaluate(() => parseFloat($('fuse').style.width));
        await page.evaluate(() => startBattle({ mode: 'attack', enemyId: [...attackableIds()][0], diff: 1 }));
        await soruHazir(page, 0);
        await page.waitForTimeout(400);
        await gizle(true);
        const durdu = await fitil();
        await page.waitForTimeout(1200);
        expect(await fitil()).toBe(durdu);
        expect(await page.evaluate(() => duraklatildi() && fusePausedLeft !== null)).toBe(true);
        await gizle(false);
        await page.waitForTimeout(700);
        expect(await fitil()).toBeLessThan(durdu);

        // cevap ver, hemen gizle: 850 ms sonra gelen yeni soru duraklı başlamalı
        const ans = await page.evaluate(() => S.battle.cur.ans);
        await page.click(`#optGrid button:nth-child(${ans + 1})`);
        await gizle(true);
        await page.waitForFunction(() => S.battle.idx === 1 && document.querySelectorAll('#optGrid button:not([disabled])').length === 4);
        await page.waitForTimeout(600);
        expect(await page.evaluate(() => ({ zamanlayici: fuseTimer, kalan: fusePausedLeft > S.qTime * 1000 - 300 })))
            .toEqual({ zamanlayici: null, kalan: true });
        await gizle(false);
        expect(hatalar).toEqual([]);
    });

    test('savunma: seviye yükseldikçe kaybetme olasılığı artmaz, kayıp en fazla %50', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        // tetik koşulu: komşunun saldırı seviyesi = oyuncunun savunma seviyesi; çocuk soruların %60'ını biliyor
        const oran = await page.evaluate(() => {
            const r = {};
            for (let L = 1; L <= 4; L++) {
                S.defLvl = L;
                let kayip = 0;
                for (let i = 0; i < 6000; i++) {
                    let n = 0;
                    for (let k = 0; k < 10; k++) if (Math.random() < 0.6) n++;
                    if (n < npcSkoru(L)) kayip++;
                }
                r[L] = kayip / 6000;
            }
            S.defLvl = 1;
            return r;
        });
        expect(oran[1]).toBeLessThan(0.15);
        for (const L of [2, 3, 4]) expect(oran[L], `savunma ${L}: ${JSON.stringify(oran)}`).toBeLessThanOrEqual(oran[L - 1] + 0.02);

        const kayip = (dogru) => page.evaluate((dogru) => {
            const id = byId[S.startId].nb.find((n) => S.npc[n]);
            S.npc[id].atk = 4; S.defLvl = 1;                 // en güçlü saldıran (beklenen 6–8 doğru)
            const once = DATA.reduce((t, c) => t + (S.own[c.id] || 0) * c.c, 0);
            S.inBattle = true; S.battle = { mode: 'defend', enemyId: id, diff: 1, idx: 10, correct: dogru, results: [] };
            finishBattle();
            const sonra = DATA.reduce((t, c) => t + (S.own[c.id] || 0) * c.c, 0);
            $('resultVeil').classList.remove('show'); S.inBattle = false; S.battle = null;
            return { oran: +(1 - sonra / once).toFixed(3), ayrinti: $('resDetail').textContent };
        }, dogru);
        const sifir = await kayip(0);
        expect(sifir.oran).toBeCloseTo(0.5, 2);
        expect(sifir.ayrinti).toContain("%50'si gitti");
        const dort = await kayip(4);
        expect(dort.oran).toBeCloseTo(0.1, 2);
        expect(dort.ayrinti).toContain("%10'u gitti");
        expect(hatalar).toEqual([]);
    });

    test("%99'dan 9/10 ile tam fetih; eski kayıttaki %99,9 tam sayılır", async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        const h = await komsu(page);
        await page.evaluate((h) => { S.own[h] = 0.994; openTarget(h); }, h);
        await expect(page.locator('#tpOwn')).toHaveText('%99 senin');
        await page.evaluate((h) => {
            closeTarget(); S.own[h] = 0.99;
            S.inBattle = true; S.battle = { mode: 'attack', enemyId: h, diff: 1, idx: 10, correct: 9, results: [] };
            finishBattle();
        }, h);
        await expect(page.locator('#resDetail')).toContainText("%100'ü artık senin");
        expect(await page.evaluate((h) => ({ sahip: S.own[h], saldirilabilir: attackableIds().has(h) }), h)).toEqual({ sahip: 1, saldirilabilir: false });
        await page.click('#resultVeil .bigBtn');

        // eski sürümün kaydı: %99,9'da kalmış ülke → menüden "Devam Et" ile dönünce tam
        const h2 = await komsu(page);
        await page.evaluate((h2) => { S.own[h2] = 0.999; }, h2);
        await page.click('#zMenu');
        await page.click('#btnMainMenu');
        await expect(page.locator('#btnContinue')).toBeVisible();
        await page.click('#btnContinue');
        await page.waitForFunction(() => S.phase === 'play');
        expect(await page.evaluate((h2) => S.own[h2], h2)).toBe(1);
        expect(hatalar).toEqual([]);
    });

    test('Yeniden Başlat iki dokunuş ister ve sefer kaydını silmez', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        await page.evaluate(() => persist());
        const kayit = () => page.evaluate(() => localStorage.getItem('bilfethet_save') !== null);
        expect(await kayit()).toBe(true);
        await page.click('#zMenu');
        await page.click('#btnRestart');
        await expect(page.locator('#btnRestart')).toContainText('Emin misin');
        await expect(page.locator('#pauseVeil')).toHaveClass(/show/);
        expect(await page.evaluate(() => S.phase)).toBe('play');
        // menü kapanıp açılınca onay sıfırlanır
        await page.click('#btnResume');
        await page.click('#zMenu');
        await expect(page.locator('#btnRestart')).not.toContainText('Emin misin');
        await page.click('#btnRestart');
        await page.click('#btnRestart');
        await expect(page.locator('#pauseVeil')).not.toHaveClass(/show/);
        expect(await page.evaluate(() => S.phase)).toBe('pick');
        expect(await kayit(), 'yeni ülke seçilmeden eski sefer silinmemeli').toBe(true);
        expect(hatalar).toEqual([]);
    });

    test('tek ders seçilince havuz bitse de matematik sorusu gelmez', async ({ page }) => {
        const hatalar = await ac(page);
        const disari = await page.evaluate(() => {
            S.kademe = 'orta'; S.subjects = ['din']; askedQ.clear();
            const dinSorulari = new Set(DIN.map((x) => x[0]));
            const yabanci = [];
            for (let i = 0; i < 300; i++) { const q = genQuestion(1 + (i % 4)); if (!dinSorulari.has(q.q)) yabanci.push(q.q); }
            S.subjects = ['mat']; askedQ.clear();
            return [...new Set(yabanci)].slice(0, 5);
        });
        expect(disari).toEqual([]);
        expect(hatalar).toEqual([]);
    });
});

test.describe('telefon (dikey)', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

    test('bildirim üst şeridin altında; hedef paneli açıkken yakınlaştırma sütunu gizli; menüde iç terim yok', async ({ page }) => {
        const hatalar = await ac(page);
        await expect(page.locator('#menuVeil')).toContainText('Online Oyun — Yakında');
        await expect(page.locator('#menuVeil')).not.toContainText('Faz 3');
        await baslat(page);
        await page.evaluate(() => toast('deneme bildirimi', 5000));
        await expect(page.locator('#toast')).toHaveClass(/show/);
        await page.waitForTimeout(400);
        const k = await page.evaluate(() => ({ hud: $('hud').getBoundingClientRect().bottom, toast: $('toast').getBoundingClientRect().top }));
        expect(k.toast, `bildirim (${k.toast}) üst şeridi (${k.hud}) örtmemeli`).toBeGreaterThanOrEqual(k.hud);

        const h = await komsu(page);
        await page.evaluate((h) => openTarget(h), h);
        await expect(page.locator('#zoomCtl')).toBeHidden();
        await page.evaluate(() => closeTarget());
        await expect(page.locator('#zoomCtl')).toBeVisible();
        expect(hatalar).toEqual([]);
    });
});

test.describe('telefon (yatay)', () => {
    test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

    test('savaş kartı kaydırmadan sığar', async ({ page }) => {
        const hatalar = await ac(page);
        await baslat(page);
        await page.evaluate(() => startBattle({ mode: 'attack', enemyId: [...attackableIds()][0], diff: 1 }));
        await soruHazir(page, 0);
        const olcu = await page.evaluate(() => {
            const veil = $('battleVeil');
            const alt = Math.max(...[...document.querySelectorAll('#optGrid button, #dots')].map((e) => e.getBoundingClientRect().bottom));
            return { alt: Math.round(alt), yukseklik: innerHeight, tasma: veil.scrollHeight - veil.clientHeight };
        });
        expect(olcu.alt, JSON.stringify(olcu)).toBeLessThanOrEqual(olcu.yukseklik);
        expect(olcu.tasma, JSON.stringify(olcu)).toBeLessThanOrEqual(1);
        expect(hatalar).toEqual([]);
    });
});

test.describe('küçük telefon', () => {
    test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });

    test('anaokulu sayma sorusunda bütün emojiler ekranda (⭐ satır kırmıyordu)', async ({ page }) => {
        const hatalar = await ac(page);
        const olc = await page.evaluate(() => {
            $('battleVeil').classList.add('show');
            const qT = $('qText'), sonuc = [];
            for (const html of [emojiSirasi('⭐', 13) + '<br>Kaç tane var?',
                `Hangi grup daha çok?<br>A) ${emojiGrubu('⭐', 9)}<br>B) ${emojiGrubu('⭐', 8)}`]) {
                qT.innerHTML = html;
                const r = document.createRange(); r.selectNodeContents(qT);
                const k = r.getBoundingClientRect();
                sonuc.push({ html: html.slice(0, 20), sol: Math.round(k.left), sag: Math.round(k.right), ekran: innerWidth });
            }
            // oyunun ürettiği sayma sorusu 5'li sıralarla gelir
            let q;
            do { q = anaQuestion(4); } while (!/Kaç tane var/.test(q.q));
            return { sonuc, siralar: q.q.split('<br>').slice(0, -1).map((s) => [...s].length) };
        });
        for (const s of olc.sonuc) {
            expect(s.sol, JSON.stringify(s)).toBeGreaterThanOrEqual(0);
            expect(s.sag, JSON.stringify(s)).toBeLessThanOrEqual(s.ekran);
        }
        expect(Math.max(...olc.siralar)).toBeLessThanOrEqual(5);
        expect(hatalar).toEqual([]);
    });
});
