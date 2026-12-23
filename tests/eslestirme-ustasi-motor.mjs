/* Eşleştirme Ustası kural sınaması (tarayıcısız): node tests/eslestirme-ustasi-motor.mjs
   24 durağın masaları tek anlamlı mı, içerik doğru mu, pul kuralı adil mi, karalama kazandırmıyor mu, kayıt bozulmadan okunuyor mu. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const D = require('../games/eslestirme-ustasi/js/desteler.js'), M = require('../games/eslestirme-ustasi/js/motor.js');
const MASA = Number(process.env.MASA || 2000), TUR = Number(process.env.TUR || 2000), YOL = D.YOLLAR.map((y) => y.kod);
let say = 0;
const dene = (ad, f) => { f(); say++; console.log('✓', ad); };
const yuzAdi = (y) => (typeof y === 'string' ? y : 'r:' + y.r);

dene('desteler: resimler diskte, cümleler dolu, yüzler tekil, durak adı 8’er', () => {
    const kullanma = ['yumurta', 'orumcek', 'cam', 'kiraz', 'durbun', 'koltuk'];
    for (const deste of [...D.EN, ...D.FEN]) {
        const yuzler = deste.flatMap((c) => [yuzAdi(c.sol), yuzAdi(c.sag)]);
        assert.equal(new Set(yuzler).size, yuzler.length, 'yinelenen yüz: ' + yuzler);
        for (const c of deste) {
            assert.ok(c.soz.length > 4 && !/\u00AD/.test(c.soz), 'cümle: ' + JSON.stringify(c));
            for (const y of [c.sol, c.sag]) if (y.r) {
                assert.ok(!kullanma.includes(y.r), 'kullanılmayacak resim: ' + y.r);
                assert.ok(fs.existsSync(path.join(KOK, D.resimYolu(y.r))), 'resim yok: ' + D.resimYolu(y.r));
            }
        }
    }
    D.YOLLAR.forEach((y) => assert.equal(y.duraklar.length, M.DURAK.length));
    D.CAKISMA.flat().forEach((ad) => assert.ok([...D.EN, ...D.FEN].flat().some((c) => c.deger === ad), 'çakışma listesinde olmayan değer: ' + ad));
});

const hesap = (s) => { const [a, i, b] = s.split(/[\s\u00A0]+/); return { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[i]; };
dene(`24 durak × ${MASA} masa: her kartın tek eşi var, hiçbir yüz yinelenmez, çakışan ikili gelmez, matematik doğru`, () => {
    for (const yol of YOL) for (let durak = 0; durak < 8; durak++) {
        const rnd = M.rastgele(durak * 97 + yol.length * 13), T = M.DURAK[durak];
        for (let n = 0; n < MASA; n++) {
            const d = M.masaKur(yol, durak, rnd);
            assert.equal(d.ciftler.length, T.cift, `${yol} ${durak + 1}: çift sayısı`);
            assert.equal(d.masalar.length, T.tani ? 2 : 1);
            for (const m of d.masalar) {
                const yuzler = m.kartlar.map((k) => yuzAdi(k.yuz));
                assert.equal(new Set(yuzler).size, yuzler.length, `${yol} ${durak + 1}: ${yuzler}`);
                for (const k of m.kartlar) assert.equal(m.kartlar.filter((x) => M.esit(x, k)).length, 1, 'tam bir eş');
            }
            const deger = d.ciftler.map((c) => c.deger);
            for (const [a, b] of D.CAKISMA) assert.ok(!(deger.includes(a) && deger.includes(b)), `${a} ile ${b} aynı masada`);
            if (yol === 'mat') for (const c of d.ciftler) {
                const r = hesap(c.sol);
                assert.equal(r, c.deger); assert.equal(String(r), c.sag); assert.ok(Number.isInteger(r) && r >= 1);
                assert.equal(c.soz, c.sol.replace(/\u00A0/g, ' ') + ' = ' + r);
            }
        }
    }
});

dene('durağın adı içeriğine uyar (matematik yolu)', () => {
    const rnd = M.rastgele(5), hepsi = (durak, f) => { for (let i = 0; i < 400; i++) for (const c of M.masaKur('mat', durak, rnd).ciftler) { const [a, i2, b] = c.sol.split('\u00A0'); assert.ok(f(+a, i2, +b, c.deger), `durak ${durak + 1}: ${c.sol}`); } };
    hepsi(0, (a, i, b, r) => i === '+' && r <= 12);
    hepsi(1, (a, i, b, r) => i === '−' && a <= 20 && r >= 1);
    hepsi(2, (a, i, b) => i === '×' && [2, 5, 10].some((x) => x === a || x === b));
    hepsi(3, (a, i, b) => i === '×' && [3, 4].some((x) => x === a || x === b));
    hepsi(4, (a, i, b, r) => (i === '+' ? a % 10 + b % 10 > 9 : i === '−' && a % 10 < b % 10) && a > 9 && b > 9 && r > 9 && r < 100);
    hepsi(5, (a, i, b) => i === '×' && [6, 7, 8, 9].some((x) => x === a || x === b));
    hepsi(6, (a, i, b, r) => i === '÷' && b > 1 && r > 1 && r <= 10);
    const isaret = new Set(); hepsi(7, (a, i) => isaret.add(i)); assert.equal(isaret.size, 4);
    for (let i = 0; i < 300; i++) for (const durak of [5, 6, 7]) { const r = M.masaKur('mat', durak, rnd).ciftler.map((c) => c.deger).sort((a, b) => a - b); assert.ok(r.some((x, j) => j && x - r[j - 1] <= 2), 'yakın iki sonuç yok: ' + r); }
    for (let i = 0; i < 300; i++) { const s = M.masaKur('en', 5, rnd).ciftler.map((c) => c.sol); assert.ok(D.SAYI_IKIZ.filter((p) => p.every((x) => s.includes(x))).length >= 2, 'benzer sayılar: ' + s); }
});

dene('6 × 6 ile 9 × 4 zorla aynı masada: ikisi de 36 ile eşleşir', () => {
    const L = [D.islem(6, '×', 6), D.islem(9, '×', 4)];
    for (const [i, soz] of [[0, '6 × 6 = 36'], [1, '9 × 4 = 36']]) for (const j of [0, 1]) {
        const d = M.masaKur('mat', 7, M.rastgele(3), L), K = d.kartlar;
        assert.equal(M.ac(d, K.findIndex((k) => k.cift === i && k.yan === 0)).tur, 'acildi');
        const s = M.ac(d, K.findIndex((k) => k.cift === j && k.yan === 1));
        assert.equal(s.tur, 'es'); assert.equal(s.soz, soz);
        // kalan çift de eşleşir: masa kilitlenmez
        const kalan = K.map((_, k) => k).filter((k) => !d.eslesen[k]);
        M.ac(d, kalan[0]); assert.ok(M.ac(d, kalan[1]).bitti);
    }
});

const bul = (d, cift, yan) => d.kartlar.findIndex((k) => k.cift === cift && k.yan === yan);
dene('pul kuralı: keşif bedava, görüp unutmak tam bir pul; aynı renk zarf bedelsiz; bakış “görülmüş” sayılmaz', () => {
    let d = M.masaKur('en', 3, M.rastgele(1)); M.masayaGec(d, 1);
    assert.equal(d.masa.bakis, 5400); assert.ok(d.gorulen.every((x) => !x), 'bakışta görülen sayılmaz');
    M.ac(d, bul(d, 0, 0)); assert.equal(M.ac(d, bul(d, 1, 0)).sebep, 'renk'); assert.equal(d.hamle, 0);
    assert.equal(M.ac(d, bul(d, 1, 1)).tur, 'kesif'); assert.equal(d.giden, 0);                       // ikisi de yeni
    M.ac(d, bul(d, 2, 0)); assert.equal(M.ac(d, bul(d, 3, 1)).tur, 'kesif'); assert.equal(d.giden, 0);
    M.ac(d, bul(d, 1, 0)); let s = M.ac(d, bul(d, 4, 1)); assert.equal(s.tur, 'pul'); assert.equal(s.neden, 'es'); assert.equal(s.yardim, -1); assert.equal(d.giden, 1);   // eşi görülmüştü
    M.ac(d, bul(d, 5, 0)); s = M.ac(d, bul(d, 4, 1)); assert.equal(s.tur, 'pul'); assert.equal(s.neden, 'zarf'); assert.equal(s.yardim, bul(d, 5, 1)); assert.equal(d.giden, 2); // ikinci kart görülmüştü + yardım
    M.ac(d, bul(d, 0, 0)); assert.equal(M.ac(d, bul(d, 0, 0)).tur, 'olmaz');
    assert.equal(M.ac(d, bul(d, 0, 1)).tur, 'es'); assert.equal(M.ac(d, bul(d, 0, 1)).tur, 'olmaz');
    d = M.masaKur('en', 0, M.rastgele(2));                                                            // tanışma masasında her yanlış bir pul
    M.ac(d, bul(d, 0, 0)); assert.equal(M.ac(d, bul(d, 1, 0)).tur, 'birak'); assert.equal(d.giden, 0); // aynı renk: seçim değişir
    assert.equal(M.ac(d, bul(d, 1, 0)).i, -1); M.ac(d, bul(d, 1, 0));
    for (let i = 0; i < 4; i++) { s = M.ac(d, bul(d, 2, 1)); assert.equal(s.tur, 'pul'); assert.equal(s.neden, 'tani'); if (i < 3) M.ac(d, bul(d, 1, 0)); }
    assert.ok(s.kaldi && d.kaldi); assert.equal(M.ac(d, 0).sebep, 'son'); assert.equal(M.kalanCiftler(d).length, 4);
});

dene(`pulun nedeni doğru söylenir (${TUR} rastgele tur): ‘es’ yalnız ilk mektubun eşi açılmışsa, ‘zarf’ yalnız ikinci zarf açılmışsa`, () => {
    const say = { es: 0, zarf: 0, kesif: 0 };
    for (let t = 0; t < TUR; t++) {
        const rnd = M.rastgele(t + 9), d = M.masaKur(YOL[t % 3], t % 8, rnd); M.masayaGec(d, d.masalar.length - 1);
        const acildi = new Set();                                                                    // testin kendi defteri: motorun ‘gorulen’ine güvenmez
        while (!d.bitti && !d.kaldi) {
            const i = Math.floor(rnd() * d.kartlar.length), a = d.ilk, s = M.ac(d, i);
            if (s.tur === 'pul') {
                const es = acildi.has(M.esi(d, a)), zarf = acildi.has(i); say[s.neden]++;
                assert.equal(s.neden, es ? 'es' : 'zarf'); assert.ok(es || zarf, 'çocuk ikisini de ilk kez açtı, pul gidemez');
            } else if (s.tur === 'kesif') { say.kesif++; assert.ok(!acildi.has(M.esi(d, a)) && !acildi.has(i)); }
            if (s.tur !== 'olmaz') acildi.add(i);
        }
    }
    assert.ok(say.es > 500 && say.zarf > 500 && say.kesif > 500, JSON.stringify(say));
});

dene('tanıtım metni (games.json) oyundaki mektupları anlatır: tırnak içindeki her çift gerçekten eşleşir', () => {
    const o = JSON.parse(fs.readFileSync(path.join(KOK, 'data/games.json'), 'utf8')), kayit = (Array.isArray(o) ? o : o.games).find((g) => g.slug === 'eslestirme-ustasi');
    const kucuk = (s) => s.toLocaleLowerCase('tr').replace(/[\u00AD\u00A0]/g, (c) => (c === '\u00A0' ? ' ' : '')), ciftler = new Set([...D.EN, ...D.FEN].flat().map((c) => kucuk(D.ad(c.sol)) + '|' + kucuk(D.ad(c.sag))));
    let n = 0;
    for (const metin of [kayit.short, kayit.about]) for (const [, a, b, c] of metin.matchAll(/"([^"]+)" ile (?:"([^"]+)"|(\S+))/g)) {
        const es = kucuk(b || c).replace(/[^\p{L}\d ÷×−+]/gu, ''); n++;
        if (/[×÷+−]/.test(a)) assert.equal(String(hesap(a)), es, a); else assert.ok(ciftler.has(kucuk(a) + '|' + es), `oyunda böyle bir çift yok: ${a} ile ${es}`);
    }
    assert.ok(n >= 5, 'metindeki çiftler okunamadı: ' + n);
});

/* Robotlar: bellek kaç kart tutar, bilgi doğru düşünme oranı. Motorun kendisini oynar (inceleme/eslestirme-ustasi-pul.js'in aynısı). */
function oyna(yol, durak, bot, rnd) {
    const d = M.masaKur(yol, durak, rnd), sec = (L) => L[Math.floor(rnd() * L.length)];
    let adim = 0;
    for (let m = 0; m < d.masalar.length && !d.kaldi; m++) {
        M.masayaGec(d, m);
        const K = d.kartlar, bil = new Set(), hatirla = (i) => { bil.delete(i); bil.add(i); while (bil.size > bot.bellek) bil.delete(bil.values().next().value); };
        if (d.masa.bakis) K.map((_, i) => i).sort(() => rnd() - 0.5).slice(0, bot.bellek).forEach(hatirla);
        while (d.kalan && !d.kaldi) {
            assert.ok(++adim < 4000, 'oyun bitmiyor');
            const kap = K.map((_, i) => i).filter((i) => !d.eslesen[i]), akil = rnd() < bot.bilgi;
            let a, b;
            if (d.masa.tur === 'tani') { a = sec(kap); b = akil ? M.esi(d, a) : sec(kap.filter((i) => K[i].yan !== K[a].yan)); }
            else {
                const uy = (i) => i !== a && (d.masa.tek || K[i].yan !== K[a].yan), B = [...bil].filter((i) => !d.eslesen[i]), yeni = kap.filter((i) => !d.gorulen[i] && !bil.has(i));
                if (akil) for (const i of B) { const j = B.find((x) => x !== i && M.esit(K[x], K[i])); if (j !== undefined) { a = i; b = j; break; } }
                if (a === undefined) {
                    a = sec(akil && yeni.length ? yeni : kap);
                    const es = akil ? B.find((j) => j !== a && M.esit(K[j], K[a])) : undefined, Y = yeni.filter(uy);
                    b = es !== undefined ? es : sec(akil && Y.length ? Y : kap.filter(uy));
                }
            }
            assert.equal(M.ac(d, a).tur, 'acildi');
            const s = M.ac(d, b); assert.ok(['es', 'kesif', 'pul'].includes(s.tur), s.tur);
            if (s.tur !== 'es' && bot.bellek) { hatirla(a); hatirla(b); }
        }
    }
    return M.yildiz(d.giden, d.pul);
}
const oran = (yol, durak, bot, olcu) => { const rnd = M.rastgele(1000 + durak); let n = 0; for (let i = 0; i < TUR; i++) n += olcu(oyna(yol, durak, bot, rnd)) ? 1 : 0; return n / TUR; };
dene(`robotlar (${TUR} tur): kusursuz bellek hep 3 yıldız, karalayan geçemez, %75’lik çocuk geçer`, () => {
    const satir = [];
    for (let durak = 0; durak < 8; durak++) {
        const yol = YOL[durak % 3], kusursuz = oran(yol, durak, { bellek: 99, bilgi: 1 }, (y) => y === 3), rast = oran(yol, durak, { bellek: 0, bilgi: 0 }, (y) => y > 0), cocuk = oran(yol, durak, { bellek: 6, bilgi: 0.75 }, (y) => y > 0), kucuk = oran(yol, durak, { bellek: 4, bilgi: 0.75 }, (y) => y > 0);
        satir.push(`${durak + 1}: rastgele %${(rast * 100).toFixed(1)}, 6 kart %${(cocuk * 100).toFixed(0)}, 4 kart %${(kucuk * 100).toFixed(0)}`);
        assert.equal(kusursuz, 1, `durak ${durak + 1}: hiç unutmayan 3 yıldız alamadı`);
        assert.ok(rast <= (durak ? 0.05 : 0.15), `durak ${durak + 1}: karalayan %${rast * 100} geçiyor`);
        assert.ok(cocuk >= 0.93, `durak ${durak + 1}: çocuk %${cocuk * 100}`);
        assert.ok(kucuk >= 0.78, `durak ${durak + 1}: küçük çocuk %${kucuk * 100}`);
    }
    for (const yol of YOL) for (let durak = 0; durak < 8; durak++) for (let i = 0; i < 50; i++) assert.equal(oyna(yol, durak, { bellek: 99, bilgi: 1 }, M.rastgele(i)), 3);
    console.log('  ' + satir.join('\n  '));
});

dene('yıldız ve puan: 200-300 (2-3 jeton), pul bitince geçilmez', () => {
    for (const T of M.DURAK) { assert.equal(M.yildiz(0, T.pul), 3); assert.equal(M.yildiz(T.pul - 1, T.pul), 1); assert.equal(M.yildiz(T.pul, T.pul), 0); }
    assert.deepEqual([1, 2, 3].map(M.puan), [200, 250, 300]);
});

dene('kayıt: eskisi bozulmadan okunur, bozuk kayıt düşürmez, sıradaki durak doğru', () => {
    const eski = M.kayitOku(JSON.stringify({ plays: 7, pairs: 41, best: { 1: 300, 2: 0, 3: 0, 4: 0 } }));
    assert.equal(eski.plays, 7); assert.equal(eski.pairs, 41); assert.equal(eski.best[1], 300);
    for (const y of YOL) { assert.equal(M.acikDuraklar(eski, y), 3); assert.equal(M.siradaki(eski, y), 0); }
    assert.equal(M.acikDuraklar(M.kayitOku('{"best":{"4":640}}'), 'fen'), 8);
    for (const m of [null, '', 'x{', '[]', '5', '{"best":5,"yol":7}', '{"yol":{"en":"a","mat":[9,-1,null]},"son":"xx","plays":"3"}']) {
        const k = M.kayitOku(m); assert.equal(k.son, 'en'); YOL.forEach((y) => { assert.equal(k.yol[y].length, 8); assert.ok(M.siradaki(k, y) >= 0); });
    }
    const k = M.kayitOku(null), d = M.masaKur('mat', 0, M.rastgele(4)); d.giden = 1;
    assert.equal(M.acikDuraklar(k, 'mat'), 1);
    assert.deepEqual(M.isle(k, d), { yildiz: 2, puan: 250 });
    assert.equal(M.acikDuraklar(k, 'mat'), 2); assert.equal(M.acikDuraklar(k, 'en'), 1); assert.equal(M.siradaki(k, 'mat'), 1); assert.equal(k.best[1], 250); assert.equal(k.pairs, 4); assert.equal(k.son, 'mat');
    // yeni kayıt yeniden okununca ‘eski oyuncu’ sanılmaz (best[1] dolu ama yol var)
    const y = M.kayitOku(JSON.stringify(Object.assign({ baska: 1 }, k))); assert.equal(M.acikDuraklar(y, 'en'), 1); assert.equal(M.acikDuraklar(y, 'mat'), 2); assert.equal(y.baska, 1);
});

console.log(`\nEşleştirme Ustası motor: ${say} sınama geçti`);
