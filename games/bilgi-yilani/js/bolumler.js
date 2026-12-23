/* Bilgi Yılanı — beş bahçe, 25 bölüm ve soru üretimi. DOM yok: tests/bilgi-yilani-motor.mjs Node'da yükler.
   Harita 13 × 9: . boş · # engel · a/b sepet tüneli (aynı harf iki kez) · u uğur böceğinin yolu · S Kıvrık'ın başı (sağa bakar). */
/* global module */
'use strict';
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.YilanBolum = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    const BAHCELER = [
        { ad: 'Piknik Örtüsü', konu: 'Toplama ve çıkarma', tier: 1, hiz: 3.8, boy: 3, kapali: false, kendi: false, engel: null, oku: 5 },
        { ad: 'Kumsal', konu: 'Çarpma (2, 3, 4, 5, 10) ve çıkarma', tier: 2, hiz: 4.2, boy: 3, kapali: false, kendi: true, engel: 'kale', oku: 5 },
        { ad: 'Çini Avlu', konu: '6, 7, 8, 9 ile çarpma ve bölme', tier: 3, hiz: 4.6, boy: 4, kapali: false, kendi: true, engel: 'saksi', oku: 5 },
        { ad: 'Kilim', konu: 'Eksik sayıyı bulma', tier: 3, hiz: 4.9, boy: 4, kapali: true, kendi: true, engel: 'yastik', oku: 5 },
        { ad: 'Pazar Tezgâhı', konu: 'İşlem sırası ve yüzde', tier: 4, hiz: 5.2, boy: 5, kapali: true, kendi: true, engel: 'kasa', oku: 4 },
    ];
    // oku: soru gelince çitin ve engelin yaprak götürmediği süre (sn, yürürken sayılır); bahçenin ilk bölümünde ILK_OKU kadar uzun
    const ILK_OKU = 2, BOS = '.............';
    // [meyve sayısı, soru türleri, harita, başlarken söylenecek]
    const H = [
        [
            [2, ['top10'], [BOS, BOS, BOS, BOS, '....S........', BOS, BOS, BOS, BOS], 'Doğru cevabı taşıyan meyveyi ye!'],
            [2, ['top20'], [BOS, BOS, BOS, BOS, '....S........', BOS, BOS, BOS, BOS], 'Kenardan çık, karşıdan gir!'],
            [3, ['cik10'], [BOS, BOS, BOS, BOS, '....S........', BOS, BOS, BOS, BOS], 'Artık üç meyve var.'],
            [3, ['cik20'], [BOS, BOS, BOS, BOS, '....S........', BOS, BOS, BOS, BOS], ''],
            [3, ['top20', 'cik20'], [BOS, BOS, BOS, BOS, '....S........', BOS, BOS, BOS, BOS], 'Artı mı, eksi mi? İyi bak!'],
        ],
        [
            [3, ['carp2', 'carp10'], [BOS, BOS, '...#.........', BOS, '....S........', BOS, '.........#...', BOS, BOS], 'Kum kalesine çarpma, yanından dolan.'],
            [3, ['carp5', 'carp2'], [BOS, BOS, '...#.....#...', BOS, '....S........', BOS, '...#.....#...', BOS, BOS], ''],
            [3, ['carp3', 'carp4'], [BOS, '..#.......#..', BOS, '......#......', '...S.........', '......#......', BOS, '..#.......#..', BOS], ''],
            [3, ['cik60'], [BOS, '...##...##...', BOS, BOS, '....S........', BOS, BOS, '...##...##...', BOS], ''],
            [3, ['carp2', 'carp3', 'carp4', 'carp5', 'carp10', 'cik60'], [BOS, '..#...#...#..', BOS, BOS, '..#...S...#..', BOS, BOS, '..#...#...#..', BOS], ''],
        ],
        [
            [3, ['carp6', 'carp5'], [BOS, BOS, BOS, '...a.....a...', BOS, BOS, '....S........', BOS, BOS], 'Bir sepetten gir, ötekinden çık!'],
            [3, ['carp7', 'carp6'], [BOS, '..a..........', BOS, '......#......', BOS, '......#......', '....S........', '..........a..', BOS], ''],
            [4, ['carp8', 'carp9'], [BOS, '..a...#...a..', BOS, '......#......', BOS, '......#......', '...S.........', '......#......', BOS], 'Dört meyve! Önce hesapla, sonra dön.'],
            [4, ['bol'], [BOS, '.a.........b.', BOS, '.....#.#.....', BOS, '.....#.#.....', '...S.........', '.b.........a.', BOS], 'Aynı renkli sepetler birbirine çıkar.'],
            [4, ['carp6', 'carp7', 'carp8', 'carp9', 'bol'], [BOS, '..a...#...b..', BOS, '...#.....#...', '......S......', '...#.....#...', BOS, '..b...#...a..', BOS], ''],
        ],
        [
            [4, ['eksikTop'], [BOS, BOS, '...uuuuuuu...', BOS, '....S........', BOS, BOS, BOS, BOS], 'Çitten geçilmez. Uğur böceğine yol ver!'],
            [4, ['eksikCik'], [BOS, BOS, '...#.....#...', BOS, '....S........', BOS, '...uuuuuuu...', BOS, BOS], ''],
            [4, ['eksikCarpKolay'], [BOS, BOS, '......#......', BOS, '..uuuuuuuuu..', '....S........', '...#.....#...', BOS, BOS], ''],
            [4, ['eksikCarp', 'eksikBol'], [BOS, '..##.....##..', BOS, '......u......', '....S.u......', '......u......', BOS, '..##.....##..', BOS], ''],
            [4, ['eksikTop', 'eksikCik', 'eksikCarp', 'eksikBol'], [BOS, '..#...#...#..', BOS, '..uuuuuuuuu..', BOS, '.....S.......', BOS, '..#...#...#..', BOS], ''],
        ],
        [
            [4, ['oncelikKolay'], [BOS, BOS, '...#.....#...', BOS, '.....S.......', BOS, '...#.....#...', BOS, BOS], 'Önce çarpmayı yap, sonra topla.'],
            [4, ['oncelik'], [BOS, '..a.......#..', BOS, BOS, '.....S.......', BOS, BOS, '..#.......a..', BOS], 'Önce çarp, sonra topla ya da çıkar!'],
            [4, ['yuzde50', 'yuzde10'], [BOS, '..a...#...#..', BOS, '......#......', '.....S.......', '......#......', BOS, '..#...#...a..', BOS], "%50'si yarısı demek, %10'u onda biri."],
            [4, ['yuzde25', 'yuzde20'], [BOS, '..#..a....#..', BOS, '...uuuuuuu...', BOS, '.....S.......', BOS, '..#....a..#..', BOS], "%25'i dörtte biri, %20'si beşte biri."],
            [4, ['oncelik', 'yuzde50', 'yuzde10', 'yuzde25', 'yuzde20'], [BOS, '..a...#...b..', BOS, '...#.....#...', '....uuuuu....', '...#.....#...', '......S......', '..b...#...a..', BOS], 'Son bölüm! Hepsi bir arada.'],
        ],
    ];
    const BOLUMLER = [];
    H.forEach((B, b) => B.forEach(([meyve, tur, harita, soz], i) => BOLUMLER.push({ kod: `${b + 1}-${i + 1}`, bahce: b, sira: i, meyve, tur, harita, soz, ...BAHCELER[b], oku: BAHCELER[b].oku + (i ? 0 : ILK_OKU) })));

    /* ---------------- sorular ---------------- */
    const EKSI = '−', CARPI = '×', BOLU = '÷';
    // Yüzde ekleri elle: yüzde elli-si, yirmi-si, on-u, yirmi beş-i
    const EK = { 50: "%50'si", 25: "%25'i", 20: "%20'si", 10: "%10'u" };
    /** Bir türün bütün soruları: [soru, tamamlanmış hali, yanıt, yakışan yanlışlar] */
    const HAVUZ = {};
    const ekle = (t, s, tam, y, yan) => { (HAVUZ[t] = HAVUZ[t] || []).push({ tur: t, s, tam, y, yan: yan.filter((v, i, d) => Number.isInteger(v) && v > 0 && v !== y && d.indexOf(v) === i) }); };
    const yakin = (y) => (y > 20 ? [y + 1, y - 1, y + 2, y - 2, y + 10, y - 10] : [y + 1, y - 1, y + 2, y - 2]);
    const topla = (t, a, b) => ekle(t, `${a} + ${b} = ?`, `${a} + ${b} = ${a + b}`, a + b, yakin(a + b));
    const cikar = (t, a, b) => ekle(t, `${a} ${EKSI} ${b} = ?`, `${a} ${EKSI} ${b} = ${a - b}`, a - b, [...yakin(a - b), a > 20 ? a - b + 10 : a - b + 3]);
    const carp = (t, a, b) => ekle(t, `${a} ${CARPI} ${b} = ?`, `${a} ${CARPI} ${b} = ${a * b}`, a * b, [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a * b + 1, a * b - 1, a * b + 2, a * b + 10]);
    const aralik = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

    for (const a of aralik(1, 9)) for (const b of aralik(1, 9)) {
        if (a + b <= 10) topla('top10', a, b);
        if (a + b > 10) topla('top20', a, b);
    }
    for (const a of aralik(3, 10)) for (const b of aralik(1, a - 1)) cikar('cik10', a, b);
    for (const a of aralik(11, 18)) for (const b of aralik(2, 9)) if (a - b >= 2) cikar('cik20', a, b);
    for (const a of aralik(21, 60)) for (const b of aralik(5, 14)) if (a % 10 && a % 10 !== b % 10) cikar('cik60', a, b);
    for (const a of [2, 3, 4, 5, 10]) for (const b of aralik(2, 10)) carp('carp' + a, a, b);
    for (const a of [6, 7, 8, 9]) for (const b of aralik(2, 10)) carp('carp' + a, a, b);
    for (const b of aralik(2, 9)) for (const c of aralik(2, 10)) if (b * c > 10) ekle('bol', `${b * c} ${BOLU} ${b} = ?`, `${b * c} ${BOLU} ${b} = ${c}`, c, [c + 1, c - 1, c + 2, c - 2, b === c ? c + 3 : b]);
    // Eksik sayı: en sık yanılgı verilen iki sayıyı toplamak / çıkarmak
    for (const x of aralik(2, 9)) for (const b of aralik(2, 9)) if (x + b > 9) {
        if (x !== b || x > 5) {
            ekle('eksikTop', `? + ${b} = ${x + b}`, `${x} + ${b} = ${x + b}`, x, [x + 1, x - 1, x + 2, x + b + b, x - 2]);
            ekle('eksikTop', `${b} + ? = ${x + b}`, `${b} + ${x} = ${x + b}`, x, [x + 1, x - 1, x - 2, x + b + b, x + 2]);
        }
        ekle('eksikCik', `${x + b} ${EKSI} ? = ${b}`, `${x + b} ${EKSI} ${x} = ${b}`, x, [x + 1, x - 1, x + b + b, x + 2, x - 2]);
        ekle('eksikCik', `? ${EKSI} ${b} = ${x}`, `${x + b} ${EKSI} ${b} = ${x}`, x + b, [x + b + 1, x + b - 1, Math.abs(x - b), x + b + 2, x + b - 2]);
    }
    const eksikCarp = (t, a, x) => {
        ekle(t, `${a} ${CARPI} ? = ${a * x}`, `${a} ${CARPI} ${x} = ${a * x}`, x, [x + 1, x - 1, x + 2, x - 2, a === x ? x + 3 : a]);
        ekle(t, `? ${CARPI} ${a} = ${a * x}`, `${x} ${CARPI} ${a} = ${a * x}`, x, [x + 1, x - 1, x + 2, x - 2, a === x ? x + 3 : a]);
    };
    for (const x of aralik(2, 9)) { for (const a of [2, 3, 4, 5]) eksikCarp('eksikCarpKolay', a, x); for (const a of [6, 7, 8, 9]) eksikCarp('eksikCarp', a, x); }
    for (const x of aralik(3, 9)) for (const c of aralik(3, 9)) ekle('eksikBol', `${x * c} ${BOLU} ? = ${c}`, `${x * c} ${BOLU} ${x} = ${c}`, x, [x + 1, x - 1, x + 2, x - 2, x === c ? x + 3 : c]);
    // İşlem önceliği: yanlışların başında soldan sağa yapanın bulduğu sayı var
    for (const a of aralik(2, 9)) for (const b of aralik(2, 9)) for (const c of aralik(1, 9)) {
        const kolay = a <= 5 && b <= 5, p = a * b;
        // a × b + c soldan sağa da doğru çıkar: azı yeter, çoğunda çarpma sonda dursun
        const duz = (a + b + c) % 3 === 0;
        if (kolay && c !== a) ekle('oncelikKolay', `${c} + ${a} ${CARPI} ${b} = ?`, `${c} + ${a} ${CARPI} ${b} = ${p + c}`, p + c, [(c + a) * b, p + c + 1, p + c - 1, p, p + c + 10, p - c]);
        if (kolay && duz) ekle('oncelikKolay', `${a} ${CARPI} ${b} + ${c} = ?`, `${a} ${CARPI} ${b} + ${c} = ${p + c}`, p + c, [a * (b + c), p + c + 1, p + c - 1, p, p + c + 10, p - c]);
        if (p > 10 && c > 1 && !kolay) {
            if (duz) ekle('oncelik', `${a} ${CARPI} ${b} + ${c} = ?`, `${a} ${CARPI} ${b} + ${c} = ${p + c}`, p + c, [a * (b + c), p + c + 1, p + c - 1, p + c + 10, a * (b + 1) + c]);
            if (c !== a) ekle('oncelik', `${c} + ${a} ${CARPI} ${b} = ?`, `${c} + ${a} ${CARPI} ${b} = ${p + c}`, p + c, [(c + a) * b, p + c + 1, p + c - 1, p + c + 10, a * (b - 1) + c]);
            ekle('oncelik', `${p + c} ${EKSI} ${a} ${CARPI} ${b} = ?`, `${p + c} ${EKSI} ${a} ${CARPI} ${b} = ${c}`, c, [(p + c - a) * b, c + 1, c - 1, c + 2, c + 10, c - 2]);
            if (duz) ekle('oncelik', `${a} ${CARPI} ${b} ${EKSI} ${c} = ?`, `${a} ${CARPI} ${b} ${EKSI} ${c} = ${p - c}`, p - c, [b > c ? a * (b - c) : p + c, p - c + 1, p - c - 1, p - c + 10, p + c]);
        }
    }
    const yuzde = (p, taban) => { const y = taban * p / 100; ekle('yuzde' + p, `${taban} sayısının ${EK[p]} kaç?`, `${taban} sayısının ${EK[p]} ${y}`, y, [p, y * 2, taban - y, y + 1, y - 1, y + 10, y + 5, Math.floor(y / 2)]); };
    for (const n of aralik(3, 25)) yuzde(50, n * 4);
    for (const n of aralik(2, 30)) yuzde(10, n * 10);
    for (const n of aralik(2, 25)) yuzde(25, n * 4);
    for (const n of aralik(2, 20)) yuzde(20, n * 5);

    const karistir = (d, rng) => { d = d.slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
    /** Bölümün soru sırası: tekrar etmez (havuz biterse baştan), yanlış yapılan üç soru sonra bir kez daha gelir. */
    function sorucu(bolum, rng) {
        let kullanilan = new Set(), geri = [], tur = karistir(bolum.tur, rng), n = 0;
        const sirada = [];                                         // yanıtın büyüklük sırası kaç kez kullanıldı
        return {
            sonraki(n_meyve) {
                let s = null;
                geri.forEach((g) => { g.kalan--; });
                const i = geri.findIndex((g) => g.kalan <= 0);
                if (i >= 0) s = geri.splice(i, 1)[0].s;
                else {
                    for (let k = 0; k < tur.length && !s; k++) {
                        const bos = HAVUZ[tur[(n + k) % tur.length]].filter((x) => !kullanilan.has(x.s));
                        if (bos.length) s = bos[Math.floor(rng() * bos.length)];
                    }
                    if (!s) { kullanilan = new Set(); s = HAVUZ[tur[0]][Math.floor(rng() * HAVUZ[tur[0]].length)]; }
                    n++;
                    if (n % tur.length === 0) tur = karistir(tur, rng);
                    kullanilan.add(s.s);
                }
                return { ...s, secenek: karistir([s.y, ...yanlislar(s, (n_meyve || bolum.meyve) - 1, rng, sirada)], rng) };
            },
            yanlis(s) { if (!s.tekrar) geri.push({ s: { ...s, tekrar: true }, kalan: 4 }); },
        };
    }
    /** Yanlışlar. Önce yanıtın kaçıncı büyüklükte olacağı seçilir (o bölümde en az kullanılan sıra): "hep küçüğünü ye" gibi bir yol işe yaramasın.
        Baştaki yanlış en "yakışan"dır, yeri varsa çoğunlukla o da konur; kalanı rastgele. */
    function yanlislar(s, n, rng, sirada) {
        const olur = aralik(0, Math.min(n, s.y - 1)), en = Math.min(...olur.map((k) => sirada[k] || 0));
        const L = olur.filter((k) => (sirada[k] || 0) === en), kucuk = L[Math.floor(rng() * L.length)], yer = { true: kucuk, false: n - kucuk }, y = [];
        sirada[kucuk] = en + 1;
        const al = (v) => { const k = v < s.y; if (yer[k] > 0 && v > 0 && v !== s.y && !y.includes(v)) { y.push(v); yer[k]--; } };
        if (rng() < 0.85) al(s.yan[0]);
        karistir(s.yan, rng).forEach(al);
        for (let k = 1; y.length < n; k++) { al(s.y + k); al(s.y - k); }
        return y;
    }
    return { BAHCELER, BOLUMLER, HAVUZ, sorucu, HEDEF: 8 };
});
