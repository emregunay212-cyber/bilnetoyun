/* global module, require */
/* Eşleştirme Ustası — kurallar (DOM'suz; Node'da da çalışır: tests/eslestirme-ustasi-motor.mjs).
   Durak = tanışma masası (mektuplar açık) + zarf masası. Pul kuralı: KEŞİF BEDAVA, görüp unutmak bir pul götürür.
   Eşleşme değerle denetlenir: 6 × 6 da 9 × 4 de 36'yı kabul eder; masa kurucu zaten aynı değeri ikinci kez koymaz. */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('./desteler.js'));
    else kok.EslestirmeMotor = kur(kok.EslestirmeDeste);
})(typeof self !== 'undefined' ? self : this, function (D) {
    'use strict';

    // tani: açık masadaki çift · cift: zarf masasındaki çift · tek: bütün zarflar aynı renk · bakis: masa başta kaç ms açık
    var DURAK = [
        { tani: 4, cift: 4, tek: false, bakis: 0, pul: 4, tier: 1 },
        { tani: 5, cift: 5, tek: false, bakis: 0, pul: 5, tier: 1 },
        { tani: 5, cift: 6, tek: false, bakis: 0, pul: 6, tier: 2 },
        { tani: 4, cift: 6, tek: false, bakis: 5400, pul: 5, tier: 2 },
        { tani: 4, cift: 6, tek: true, bakis: 5400, pul: 6, tier: 3 },
        { tani: 4, cift: 8, tek: false, bakis: 0, pul: 9, tier: 3 },
        { tani: 4, cift: 8, tek: true, bakis: 7200, pul: 10, tier: 4 },
        { tani: 0, cift: 10, tek: true, bakis: 9000, pul: 14, tier: 4 },
    ];
    var N = DURAK.length;

    // Tohumlu rastgele (testler aynı masayı yeniden kurabilsin)
    function rastgele(t) {
        return function () { t = (t + 0x6D2B79F5) | 0; var x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    }
    function kar(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    function yuzAdi(y) { return typeof y === 'string' ? y : 'r:' + y.r; }
    function cakisir(a, b) { return D.CAKISMA.some(function (p) { return (p[0] === a.deger && p[1] === b.deger) || (p[1] === a.deger && p[0] === b.deger); }); }
    // Masaya girebilir mi: ne değeri ne yüzü tekrar etsin, çakışan ikili yan yana gelmesin
    function girer(L, c) {
        return L.every(function (x) {
            return x.deger !== c.deger && !cakisir(x, c) && [x.sol, x.sag].every(function (p) { return yuzAdi(p) !== yuzAdi(c.sol) && yuzAdi(p) !== yuzAdi(c.sag); });
        });
    }
    function doldur(L, havuz, n) { for (var i = 0; i < havuz.length && L.length < n; i++) if (girer(L, havuz[i])) L.push(havuz[i]); return L; }
    // Bitişik iki sonuç var mı (54 / 56): işlemi gerçekten yapmadan bilinmesin
    function yakin(L) { return L.some(function (a, i) { return L.some(function (b, j) { return j > i && Math.abs(a.deger - b.deger) <= 2; }); }); }

    function ciftler(yol, durak, rnd) {
        var n = DURAK[durak].cift, L = [], i;
        if (yol === 'mat') {
            for (var deneme = 0; deneme < 200; deneme++) {
                L = [];
                for (i = 0; L.length < n && i < 400; i++) { var c = D.MAT[durak](rnd, L.length); if (girer(L, c)) L.push(c); }
                if (L.length === n && (durak < 5 || yakin(L))) return kar(L, rnd);
            }
            return L;
        }
        if (yol === 'en') {
            if (durak === 5) {                                       // benzer iki sayı çifti (13/30, 18/80…) mutlaka gelir
                kar(D.SAYI_IKIZ, rnd).slice(0, 2).forEach(function (p) { doldur(L, D.EN[5].filter(function (x) { return p.indexOf(x.sol) >= 0; }), L.length + 2); });
                return kar(doldur(L, kar(D.EN[5], rnd), n), rnd);
            }
            if (durak === 7) {
                doldur(L, kar(D.EN[6], rnd), 3);
                [0, 1, 2, 3, 4].forEach(function (k) { doldur(L, kar(D.EN[k], rnd), L.length + 1); });
                return kar(doldur(L, kar([].concat(D.EN[0], D.EN[1], D.EN[2], D.EN[3], D.EN[4]), rnd), n), rnd);
            }
            return doldur(L, kar(D.EN[durak], rnd), n);
        }
        if (durak === 7) {
            for (i = 1; i < 7; i++) doldur(L, kar(D.FEN[i], rnd), L.length + 1);
            return kar(doldur(L, kar([].concat.apply([], D.FEN.slice(1)), rnd), n), rnd);
        }
        return doldur(L, kar(D.FEN[durak], rnd), n);
    }

    function kartlar(L, rnd) {
        var K = [];
        L.forEach(function (c, i) { K.push({ yuz: c.sol, yan: 0, deger: c.deger, cift: i }, { yuz: c.sag, yan: 1, deger: c.deger, cift: i }); });
        return kar(K, rnd);
    }

    // Durağın bütün hâli. Zorla: testler kendi çiftlerini verebilir.
    function masaKur(yol, durak, rnd, zorla) {
        rnd = rnd || Math.random;
        var T = DURAK[durak], L = zorla || ciftler(yol, durak, rnd), d = { yol: yol, durak: durak, ciftler: L, masalar: [], pul: T.pul, tier: T.tier, giden: 0, hamle: 0, ardisik: 0, bitti: false, kaldi: false };
        if (T.tani) d.masalar.push({ tur: 'tani', tek: false, bakis: 0, kartlar: kartlar(L.slice(0, T.tani), rnd) });
        d.masalar.push({ tur: 'zarf', tek: T.tek, bakis: T.bakis, kartlar: kartlar(L, rnd) });
        masayaGec(d, 0);
        return d;
    }
    function masayaGec(d, m) {
        d.m = m; d.masa = d.masalar[m]; d.kartlar = d.masa.kartlar;
        d.ilk = -1; d.eslesen = d.kartlar.map(function () { return false; }); d.gorulen = d.kartlar.map(function () { return false; });
        d.kalan = d.kartlar.length / 2;
    }

    function esit(a, b) { return a.yan !== b.yan && a.deger === b.deger; }
    function esi(d, i) { return d.kartlar.findIndex(function (k, j) { return j !== i && !d.eslesen[j] && esit(k, d.kartlar[i]); }); }

    /* Karta dokunuş. Sonuç tur:
       'olmaz'  açılamaz (sebep: 'kapali' eşleşmiş ya da açık · 'renk' aynı renkten ikinci zarf · 'son' durak bitmiş)
       'birak'  açık masada seçim kalktı ya da aynı renge geçti (i: yeni seçim, -1 yok)
       'acildi' ilk kart
       'es'     doğru: soz, masaBitti, bitti
       'kesif'  eşleşmedi ama yeni mektuptu: pul gitmez
       'pul'    görülmüş mektup unutuldu: bir pul gider; yardim: üst üste ikincide ilk mektubun eşinin yeri; kaldi: pul bitti
                neden: 'es' ilk mektubun eşi görülmüştü · 'zarf' eş görülmemişti ama ikinci zarf daha önce açılmıştı · 'tani' açık masada yanlış */
    function ac(d, i) {
        var k = d.kartlar[i], tani = d.masa.tur === 'tani';
        if (d.bitti || d.kaldi) return { tur: 'olmaz', sebep: 'son' };
        if (!k || d.eslesen[i]) return { tur: 'olmaz', sebep: 'kapali' };
        if (d.ilk === i) { if (!tani) return { tur: 'olmaz', sebep: 'kapali' }; d.ilk = -1; return { tur: 'birak', i: -1 }; }
        if (d.ilk < 0) { d.ilk = i; return { tur: 'acildi', i: i }; }
        var a = d.ilk, A = d.kartlar[a];
        if (A.yan === k.yan && !d.masa.tek) {
            if (!tani) return { tur: 'olmaz', sebep: 'renk' };
            d.ilk = i; return { tur: 'birak', i: i };
        }
        d.hamle++; d.ilk = -1;
        if (esit(A, k)) {
            d.eslesen[a] = d.eslesen[i] = true; d.kalan--; d.ardisik = 0;
            var masaBitti = d.kalan === 0;
            if (masaBitti && d.m === d.masalar.length - 1) d.bitti = true;
            // cümle iki kartın kendisinden: zorla konmuş eş değerli masada da doğru okunur
            return { tur: 'es', a: a, b: i, soz: d.ciftler[(A.yan ? k : A).cift].soz, masaBitti: masaBitti, bitti: d.bitti };
        }
        var es = esi(d, a), neden = tani ? 'tani' : es >= 0 && d.gorulen[es] ? 'es' : d.gorulen[i] ? 'zarf' : '';
        d.gorulen[a] = d.gorulen[i] = true;
        if (!neden) { d.ardisik = 0; return { tur: 'kesif', a: a, b: i }; }
        d.giden++; d.ardisik++;
        var s = { tur: 'pul', neden: neden, a: a, b: i, yardim: d.ardisik >= 2 ? es : -1 };
        if (d.ardisik >= 2) d.ardisik = 0;
        if (d.giden >= d.pul) { d.kaldi = true; s.kaldi = true; }
        return s;
    }

    function yildiz(giden, pul) { return giden >= pul ? 0 : giden <= Math.floor(pul / 5) ? 3 : giden <= Math.floor(pul / 2) ? 2 : 1; }
    function puan(y) { return 150 + 50 * y; }
    function kalanCiftler(d) { return d.ciftler.filter(function (c, i) { return d.kartlar.some(function (k, j) { return k.cift === i && !d.eslesen[j]; }); }); }

    /* ── Kayıt: eslestirme_stats = { plays, pairs, best:{1..4} } (eskisi aynen) + yol:{ en, mat, fen, acik } + son ──
       acik: eski sürümde oynamış çocuğa baştan açılan durak sayısı (yeni oyuncuda 1). */
    function tamSayi(v) { return typeof v === 'number' && isFinite(v) && v >= 0 ? Math.floor(v) : 0; }
    function kayitOku(metin) {
        var h = null;
        try { h = JSON.parse(metin); } catch (e) { /* bozuk kayıt: sıfırdan */ }
        if (!h || typeof h !== 'object' || Array.isArray(h)) h = {};
        var k = Object.assign({}, h), b = h.best && typeof h.best === 'object' ? h.best : {}, y = h.yol && typeof h.yol === 'object' ? h.yol : null, i, enust = 0;
        k.plays = tamSayi(h.plays); k.pairs = tamSayi(h.pairs); k.best = Object.assign({}, b);
        for (i = 1; i <= 4; i++) { k.best[i] = tamSayi(b[i]); if (k.best[i] > 0) enust = i; }
        k.yol = { acik: y ? Math.max(1, Math.min(N, tamSayi(y.acik))) : enust ? Math.min(N, 2 * enust + 1) : 1 };
        D.YOLLAR.forEach(function (Y) {
            var L = y && Array.isArray(y[Y.kod]) ? y[Y.kod] : [];
            k.yol[Y.kod] = DURAK.map(function (_, j) { return Math.min(3, tamSayi(L[j])); });
        });
        k.son = D.YOLLAR.some(function (Y) { return Y.kod === h.son; }) ? h.son : 'en';
        return k;
    }
    // Bu yolda açık durak sayısı: ilk durak + kazanılmış her durağın bir sonrası
    function acikDuraklar(k, yol) {
        var n = k.yol.acik;
        k.yol[yol].forEach(function (y, i) { if (y > 0) n = Math.max(n, Math.min(N, i + 2)); });
        return n;
    }
    // Yolun kaldığı yer: açık olup henüz bitmemiş ilk durak; hepsi bittiyse son durak
    function siradaki(k, yol) {
        var L = k.yol[yol], n = acikDuraklar(k, yol);
        for (var i = 0; i < n; i++) if (!L[i]) return i;
        return Math.min(n, N) - 1;
    }
    // Geçilen durağı kayda işler (yalnız masa bittiği anda, bir kez çağrılır)
    function isle(k, d) {
        var y = yildiz(d.giden, d.pul), p = puan(y);
        k.plays++; k.pairs += d.ciftler.length;
        k.best[d.tier] = Math.max(k.best[d.tier] || 0, p);
        k.yol[d.yol][d.durak] = Math.max(k.yol[d.yol][d.durak], y);
        k.son = d.yol;
        return { yildiz: y, puan: p };
    }

    return { DURAK: DURAK, rastgele: rastgele, masaKur: masaKur, masayaGec: masayaGec, ac: ac, esit: esit, esi: esi, yildiz: yildiz, puan: puan, kalanCiftler: kalanCiftler,
        kayitOku: kayitOku, acikDuraklar: acikDuraklar, siradaki: siradaki, isle: isle };
});
