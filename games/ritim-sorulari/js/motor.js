/* Ritim Soruları'nın kuralları: soru üretimi, müziğin zamanı, yargı, puan, kayıt. Ekransız ve sessizdir; olayları game.js çizer ve çalar.
   Soru TEK nesnedir ({ metin, sayilar[4], dogru }) ve vuruş yalnız o nesneye bakar: ekranda eski sorunun yanıtı kalamaz.
   const o = new RitimMotor.Oyun('1-1', { tohum: 7 });  o.ilerle(dt);  o.vur(davul 0-3);  o.olaylar() → son olaylar */
/* global module, require */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('./ezgiler.js'));
    else kok.RitimMotor = kur(kok.RitimEzgiler);
})(typeof self !== 'undefined' ? self : this, function (EZGI) {
    'use strict';

    // Süreler (saniye)
    var KILIT = 0.35;          // yeni soru gelince bu kadar vuruş yargılanmaz
    // Ölçü çalarken müziğe davulla eşlik eden çocuğun sıradaki vuruşu yeni sorunun başına düşer: kilit o vuruşu da kapsar
    var ESLIK = { ara: 2.2, pay: 0.13, en: 1.2 };      // ara: son serbest vuruş bu kadar vuruştan yeniyse eşlik ediyordur · pay: vuruştan sonra (sn) · en: sorudan sonra en çok (sn)
    var BEKLE = 0.9;           // doğru vuruştan sonra yeni soru en erken
    var KENDI = 3;             // doğrusu gösterilince vurulmazsa kendi sürer
    var TAM = 0.12;            // müziğin vuruşuna bu kadar yakınsa tam vuruş
    var GIRIS = 1.3;           // perde açılışı
    var GECER = 7;             // geçmek için gereken ilk denemede doğru
    var OLCU = 12;

    function rastgele(tohum) {                      // mulberry32
        var a = (tohum >>> 0) || 1;
        return function () {
            a = (a + 0x6d2b79f5) | 0;
            var t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function arac(r) {
        return {
            tam: function (a, b) { return a + Math.floor(r() * (b - a + 1)); },
            sec: function (d) { return d[Math.floor(r() * d.length)]; },
            kar: function (d) {
                d = d.slice();
                for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; }
                return d;
            },
        };
    }

    // ---------------------------------------------------------------- Türkçe ekler (sayının okunuşuna göre)
    var BIR = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
    var ON = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
    function sonSoz(n) { return n % 10 ? BIR[n % 10] : n % 100 ? ON[(n % 100) / 10] : n ? 'yüz' : 'sıfır'; }
    function sonUnlu(s) { return s.replace(/[^aeıioöuü]/g, '').slice(-1); }
    function unluyleBiter(s) { return /[aeıioöuü]$/.test(s); }
    function ulestirme(n) {                          // 2'şer, 3'er, 6'şar, 9'ar
        var s = sonSoz(n);
        return n + "'" + (unluyleBiter(s) ? 'ş' : '') + ('aıou'.indexOf(sonUnlu(s)) >= 0 ? 'ar' : 'er');
    }
    function iyelikEk(n) {                           // 50 → si, 10 → u, 4 → ü
        var s = sonSoz(n), u = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[sonUnlu(s)];
        return (unluyleBiter(s) ? 's' : '') + u;
    }
    function yuzde(p) { return '%' + p + "'" + iyelikEk(p); }
    function kesir(p, q) { return p + '/' + q + "'" + iyelikEk(q); }          // payda okunur: "bir bölü iki"si

    // ---------------------------------------------------------------- sorular
    // Her üreteç { metin, cevap, cozum, tur, anahtar, aday } döndürür. aday: gerçek yanlışlardan çeldiriciler, yakından uzağa.
    function soru(metin, cevap, cozum, tur, anahtar, aday) { return { metin: metin, cevap: cevap, cozum: cozum, tur: tur, anahtar: anahtar, aday: aday }; }
    function komsu(c) { return c >= 20 ? [c - 1, c + 1, c - 2, c + 2, c - 10, c + 10] : [c - 1, c + 1, c - 2, c + 2, c - 3, c + 3]; }
    function topla(a, b, ek) {
        var c = a + b;
        return soru(a + ' + ' + b + ' = ?', c, a + ' + ' + b + ' = ' + c, 'topla', 't' + Math.min(a, b) + '+' + Math.max(a, b), (ek || []).concat(komsu(c)));
    }
    function cikar(a, b, ek) {
        var c = a - b;
        return soru(a + ' − ' + b + ' = ?', c, a + ' − ' + b + ' = ' + c, 'cikar', 'c' + a + '-' + b, (ek || []).concat(komsu(c)));
    }
    function carp(a, b) {
        var c = a * b;
        return soru(a + ' × ' + b + ' = ?', c, a + ' × ' + b + ' = ' + c, 'carp', 'x' + Math.min(a, b) + 'x' + Math.max(a, b),
            [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b, c - 1, c + 1, c - 2, c + 2, c + 10]);
    }
    function bol(b, c) {
        return soru(b * c + ' ÷ ' + b + ' = ?', c, b * c + ' ÷ ' + b + ' = ' + c, 'bol', 'b' + b * c + '/' + b, [c - 1, c + 1, c - 2, c + 2, b, c + 3, c - 3]);
    }
    function eksik(a, b) {
        return soru(a + ' × ? = ' + a * b, b, a + ' × ' + b + ' = ' + a * b, 'eksik', 'x' + Math.min(a, b) + 'x' + Math.max(a, b), [b - 1, b + 1, b - 2, b + 2, a, b + 3, b - 3]);
    }
    function kesri(n, p, q) {
        var c = n * p / q, bir = n / q;
        return soru(n + ' sayısının ' + kesir(p, q), c, n + ' sayısının ' + kesir(p, q) + ' = ' + c, 'kesir', 'k' + n + '*' + p / q,
            [p > 1 ? bir : n / 2, c + bir, c - bir, n - c, c - 1, c + 1, c - 2, c + 2, c + 5].filter(function (x) { return x % 1 === 0 && x < n; }));
    }
    function yuzdesi(n, p) {
        var c = n * p / 100;
        return soru(n + ' sayısının ' + yuzde(p), c, n + ' sayısının ' + yuzde(p) + ' = ' + c, 'yuzde', 'y' + n + '%' + p,
            [n / 10, n / 5, n / 4, n / 2, c - 5, c + 5, c + 10, c - 1, c + 1, c + 2, c - 2].filter(function (x) { return x % 1 === 0 && x < n; }));
    }
    function carpan(liste) { return function (r) { var a = r.sec(liste), b = r.tam(2, 10); return r.tam(0, 1) ? carp(a, b) : carp(b, a); }; }
    function kesirSorusu(r, paydalar, enCok, hepsiBirim) {
        for (;;) {
            var q = r.sec(paydalar), p = hepsiBirim || r.tam(0, 2) === 0 ? 1 : r.tam(1, q - 1), n = q * r.tam(2, Math.min(12, Math.floor(enCok / q)));
            if (n >= 6 && obeb(p, q) === 1) return kesri(n, p, q);
        }
    }
    function obeb(a, b) { return b ? obeb(b, a % b) : a; }
    function yuzdeSorusu(r) {
        var p = r.sec([10, 20, 25, 50]), n = p === 25 ? 4 * r.sec([2, 3, 4, 5, 10, 15, 20, 25, 30, 40]) : p === 50 ? 10 * r.tam(2, 18) : 10 * r.tam(2, 20);
        return yuzdesi(n, p);
    }

    // ---------------------------------------------------------------- davul solosu (ritmik sayma, sıralama)
    function say(adim, bas, geri) {                  // geri: bastan aşağı sayar
        var d = [0, 1, 2, 3].map(function (i) { return bas + (geri ? -i : i) * adim; });
        return { baslik: ulestirme(adim) + (geri ? ' geriye say!' : ' say!'), dizi: d.map(String), deger: d, geri: !!geri };
    }
    function sirala(dizi) {
        return { baslik: 'Küçükten büyüğe vur!', dizi: dizi, deger: dizi.map(degeri), geri: false };
    }
    function degeri(s) {
        if (s[0] === '%') return +s.slice(1) / 100;
        var p = s.split('/');
        return p.length === 2 ? p[0] / p[1] : +s;
    }

    // ---------------------------------------------------------------- 16 şarkı
    // tur: konuyla sorunun aynı olduğunu test eder. soru(r, sira): sira = kaçıncı soru (0-11, solo dahil değil)
    var SURE = { 1: 12, 2: 11, 3: 10, 4: 14 };
    var BASAMAK = {
        1: { ad: 'Etek', konu: 'Toplama, çıkarma' },
        2: { ad: 'Yamaç', konu: 'İki basamaklı, çarpım' },
        3: { ad: 'Tırmanış', konu: 'Çarpım, bölme' },
        4: { ad: 'Zirve', konu: 'Kesir, yüzde' },
    };
    var S = {
        '1-1': { konu: "Toplama: 10'a kadar", sure: 0, soru: function (r) { var c = r.tam(3, 10), a = r.tam(1, c - 1); return topla(a, c - a); }, solo: {} },
        '1-2': { konu: "Çıkarma: 10'a kadar", sure: 0, soru: function (r) { var a = r.tam(4, 10), b = r.tam(1, a - 1); return cikar(a, b, [b]); },
            solo: { 6: function (r) { return say(2, r.sec([2, 4])); } } },
        '1-3': { konu: "Toplama: 20'ye kadar", soru: function (r) { var c = r.tam(11, 20), b = r.tam(Math.max(2, c - 15), 9), a = c - b; return r.tam(0, 1) ? topla(a, b) : topla(b, a); },
            solo: { 5: function (r) { return say(5, r.sec([5, 10, 15])); } } },
        '1-4': { konu: "Toplama ve çıkarma: 20'ye kadar", soru: function (r, i) {
            if (i % 2) { var c = r.tam(11, 20), b = r.tam(Math.max(2, c - 15), 9); return topla(c - b, b); }
            var a = r.tam(11, 20), d = r.tam(2, 9); return cikar(a, d, [a - 10 > 0 ? a - 10 : 1]); },
            solo: { 7: function (r) { return say(10, 10 * r.tam(1, 7)); } } },
        '2-1': { konu: "Çarpma: 2'ler ve 5'ler", soru: carpan([2, 5]),
            solo: { 5: function (r) { return say(2, 2 * r.tam(2, 7)); }, 11: function (r) { return say(5, 5 * r.tam(1, 7)); } } },
        '2-2': { konu: "Çarpma: 3'ler ve 4'ler", soru: carpan([3, 4]),
            solo: { 5: function (r) { return say(3, 3 * r.tam(1, 6)); }, 9: function (r) { return say(4, 4 * r.tam(1, 6)); } } },
        '2-3': { konu: 'Toplama: iki basamaklı', soru: function (r, i) {
            var a, b;
            if (i < 6) { var o1 = r.tam(1, 7), b1 = r.tam(1, 7), o2 = r.tam(1, 8 - o1), b2 = r.tam(1, 9 - b1); a = o1 * 10 + b1; b = o2 * 10 + b2; }       // eldesiz
            else do { a = r.tam(14, 69); b = r.tam(13, 69); } while (a + b > 98 || a % 10 + b % 10 < 10);
            return topla(a, b, i < 6 ? [] : [a + b - 10]); },
            solo: { 5: function (r) { return say(10, r.tam(1, 5) * 10 + r.tam(1, 9)); }, 11: function (r) { return say(5, 5 * r.tam(8, 18), true); } } },
        '2-4': { konu: 'Çıkarma: iki basamaklı', soru: function (r, i) {
            var a, b;
            if (i < 6) { var o1 = r.tam(3, 9), b1 = r.tam(2, 9), o2 = r.tam(1, o1 - 1), b2 = r.tam(1, b1 - 1); a = o1 * 10 + b1; b = o2 * 10 + b2; }      // onluk bozmadan
            else do { a = r.tam(31, 94); b = r.tam(13, 78); } while (a - b < 8 || a % 10 >= b % 10);
            return cikar(a, b, i < 6 ? [] : [a - b + 10]); },
            solo: { 3: function (r) { return say(10, r.tam(4, 9) * 10 + r.tam(1, 9), true); }, 11: function (r) { return say(3, 3 * r.tam(5, 12), true); } } },
        '3-1': { konu: "Çarpma: 6'lar ve 7'ler", soru: carpan([6, 7]),
            solo: { 6: function (r) { return say(6, 6 * r.tam(1, 6)); }, 11: function (r) { return say(7, 7 * r.tam(1, 6)); } } },
        '3-2': { konu: "Çarpma: 8'ler ve 9'lar", soru: carpan([8, 9]),
            solo: { 5: function (r) { return say(8, 8 * r.tam(1, 6)); }, 11: function (r) { return say(9, 9 * r.tam(1, 6)); } } },
        '3-3': { konu: 'Bölme', soru: function (r) { return bol(r.tam(2, 9), r.tam(2, 10)); },
            solo: { 3: function (r) { return say(7, 7 * r.tam(5, 10), true); }, 11: function (r) { return say(8, 8 * r.tam(5, 10), true); } } },
        '3-4': { konu: 'Çarpma, bölme, eksik çarpan', soru: function (r, i) {
            return i % 3 === 0 ? carp(r.tam(3, 9), r.tam(3, 9)) : i % 3 === 1 ? bol(r.tam(3, 9), r.tam(3, 9)) : eksik(r.tam(3, 9), r.tam(3, 9)); },
            solo: { 5: function (r) { return say(25, r.sec([25, 25, 50, 75])); }, 11: function (r) { return say(9, 9 * r.tam(5, 10), true); } } },
        '4-1': { konu: 'Yarım ve çeyrek', soru: function (r, i) { return i % 2 ? kesri(4 * r.tam(2, 20), 1, 4) : kesri(2 * r.tam(5, 40), 1, 2); },
            solo: { 5: function () { return sirala(['1/4', '2/4', '3/4', '4/4']); }, 10: function (r) { return say(50, 50 * r.tam(1, 5)); } } },
        '4-2': { konu: 'Bir sayının kesri', soru: function (r) { return kesirSorusu(r, [3, 4, 5, 8, 10], 60); },
            solo: { 4: function () { return sirala(['1/5', '2/5', '3/5', '4/5']); }, 11: function () { return sirala(['1/5', '1/4', '1/3', '1/2']); } } },
        '4-3': { konu: 'Yüzdeler', soru: yuzdeSorusu,
            solo: { 5: function () { return sirala(['%25', '%50', '%75', '%100']); }, 11: function () { return sirala(['%10', '%20', '%25', '%50']); } } },
        '4-4': { konu: 'Kesir, yüzde, çarpma', soru: function (r, i) { return i % 3 === 0 ? kesirSorusu(r, [2, 3, 4, 5, 8, 10], 60) : i % 3 === 1 ? yuzdeSorusu(r) : carp(r.tam(4, 9), r.tam(6, 9)); },
            solo: { 5: function () { return sirala(['%10', '1/4', '%50', '3/4']); }, 11: function () { return sirala(['1/10', '%20', '1/2', '%100']); } } },
    };
    var SIRA = Object.keys(S);
    SIRA.forEach(function (id) {
        var s = S[id], e = EZGI[id];
        s.id = id; s.basamak = +id[0]; s.no = +id[2]; s.ad = e.ad; s.bpm = e.bpm; s.vurus = e.vurus;
        s.vurusSn = 60 / e.bpm; s.olcuSn = s.vurusSn * e.vurus;
        s.adim = s.vurusSn / (e.bpm < 100 ? 3 : 2);              // ölçü en yakın yarım vuruşta başlar (ağır üçlemeli şarkıda üçte bir)
        if (s.sure === undefined) s.sure = SURE[s.basamak];
        if (s.sure) s.sure = Math.ceil(s.sure / s.olcuSn - 1e-6) * s.olcuSn;
        s.nota = e.olcu.map(function (o) {
            var t = 0;
            return o.split(' ').map(function (n) { var p = n.split(':'), u = p[1] ? +p[1] : 1, k = { nota: p[0], bas: t * s.vurusSn, sure: u * s.vurusSn }; t += u; return k; });
        });
    });

    // Doğru davulun yeri: her davul 2-4 kez, üst üste en çok 2
    function yerler(n, r) {
        for (;;) {
            var d = r.kar([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3]).slice(0, n), say_ = [0, 0, 0, 0], iyi = true;
            d.forEach(function (v, i) { say_[v]++; if (i > 1 && d[i - 1] === v && d[i - 2] === v) iyi = false; });
            if (iyi && Math.min.apply(null, say_) >= 2) return d;
        }
    }
    // Çeldirici adayları: yanıttan küçükler ve büyükler, en gerçekçi yanlış önde
    function adaylar(q) {
        var c = q.cevap, k = { alt: [], ust: [] };
        q.aday.concat(komsu(c), [c + 4, c - 4, c + 5, c - 5, c + 6]).forEach(function (x) {
            if (x < 1 || x === c || x % 1) return;
            var y = x < c ? k.alt : k.ust;
            if (y.indexOf(x) < 0) y.push(x);
        });
        return k;
    }

    function sarkiKur(id, r01) {
        var s = S[id], r = arac(r01), n = OLCU - Object.keys(s.solo).length, yer = yerler(n, r);
        var var_ = {}, once = null, k = 0, olculer = [], sorular = [];
        for (var i = 1; i <= OLCU; i++) {
            if (s.solo[i]) {
                var d = s.solo[i](r), yerl = r.kar([0, 1, 2, 3]), say_ = [];
                yerl.forEach(function (davul, j) { say_[davul] = d.dizi[j]; });          // yerl[j]: j. sıradaki sayının davulu
                olculer.push({ no: i - 1, tur: 'solo', metin: d.baslik, sayilar: say_, sira: yerl, dizi: d.dizi, geri: d.geri, cozum: d.baslik.slice(0, -1) + ': ' + d.dizi.join(', ') });
                once = null;
                continue;
            }
            var q, dene = 0;
            do q = s.soru(r, k); while ((var_[q.anahtar] || q.cevap === once) && dene++ < 400);
            var_[q.anahtar] = 1;
            once = q.cevap;
            var o = { no: i - 1, tur: 'soru', metin: q.metin, sayilar: [], dogru: yer[k], cevap: q.cevap, cozum: q.cozum, konu: q.tur, anahtar: q.anahtar };
            olculer.push(o);
            sorular.push({ o: o, k: adaylar(q) });
            k++;
        }
        // Yanıt, küçükten büyüğe sırada hep aynı yerde durmasın: 0-3 hedefleri dengeli dağıtılır, büyük hedef önce uygun soruyu seçer
        var hedefler = r.kar([0, 1, 2, 3]).concat(r.kar([0, 1, 2, 3]), r.kar([0, 1, 2, 3])).slice(0, n).sort(function (a, b) { return b - a; }), kalan = r.kar(sorular);
        hedefler.forEach(function (h) {
            var j = kalan.findIndex(function (x) { return x.k.alt.length >= h; });
            if (j < 0) j = 0;
            var x = kalan.splice(j, 1)[0], al = function (d, m) { return r.kar(d.slice(0, m + 1)).slice(0, m); };
            h = Math.min(h, x.k.alt.length);
            var y = r.kar(al(x.k.alt, h).concat(al(x.k.ust, 3 - h)));
            for (var i = 0; i < 4; i++) x.o.sayilar.push(String(i === x.o.dogru ? x.o.cevap : y.pop()));
        });
        return olculer;
    }

    // ---------------------------------------------------------------- bir şarkının çalınışı
    // hal: 'giris' → ('soru' → ['goster'] → 'olcu') × 12 → 'kapanis' → 'bitti'
    function Oyun(id, ayar) {
        ayar = ayar || {};
        this.s = S[id];
        this.id = id;
        this.r = rastgele(ayar.tohum || Math.floor(Math.random() * 4294967295) + 1);
        this.dinle = !!ayar.dinle;                    // dinleti: soru yok, 12 ölçü baştan sona çalar; davullar serbest
        this.olculer = this.dinle ? [] : sarkiKur(id, this.r);
        this.t = 0;                                   // müziğin saati (mola ve giriş sayımında durur)
        this.capalar = [0];                           // vuruş ızgarasının çapaları: her ölçü kendi başından sayar
        this.hal = 'giris';
        this.i = -1;
        this.q = null;
        this.sonraki = Math.ceil(GIRIS / this.s.adim) * this.s.adim;
        this.muzikSon = 0;                            // çalan ölçünün bittiği an
        this.serbestT = -9;                           // yargısız son vuruş (eşlik)
        this.isaret = [];                             // nota şeridi: { davul, iyi }
        this.puan = 0; this.dogru = 0; this.seri = 0; this.enSeri = 0; this.tam = 0;
        this.sonuc = null;
        this.molada = false; this.sayim = 0;
        this.o = [];
    }
    var P = Oyun.prototype;
    P.olay = function (tip, k) { k = k || {}; k.tip = tip; k.t = k.t === undefined ? this.t : k.t; this.o.push(k); };
    P.olaylar = function () { var o = this.o; this.o = []; return o; };
    P.mola = function () { if (this.hal !== 'bitti') { this.molada = true; this.sayim = 0; } };
    P.devam = function () {                           // iki vuruş giriş sayımı
        if (!this.molada) return;
        this.molada = false;
        this.sayim = 2 * this.s.vurusSn;
        this.olay('sayim', { kalan: 2 });
    };
    P.kalanSure = function () {                       // 1 → 0; süre yoksa null
        if (!this.s.sure || this.hal !== 'soru') return null;
        return Math.max(0, Math.min(1, (this.son - this.t) / this.sureToplam));
    };
    // t0 < x <= t1 arasındaki vuruşlar: { t, no } (no 0 = ölçü başı)
    P.vuruslar = function (t0, t1) {
        var L = [], V = this.s.vurusSn, c = this.capalar;
        for (var i = 0; i < c.length; i++) {
            var bit = i + 1 < c.length ? c[i + 1] - 0.02 : Infinity;
            if (bit < t0) continue;
            for (var k = Math.max(0, Math.floor((t0 - c[i]) / V)); ; k++) {
                var x = c[i] + k * V;
                if (x > t1 || x >= bit) break;
                if (x > t0) L.push({ t: x, no: k % this.s.vurus });
            }
        }
        return L;
    };
    P.capa = function () { for (var i = this.capalar.length - 1; i > 0; i--) if (this.capalar[i] <= this.t + 1e-9) return this.capalar[i]; return this.capalar[0]; };
    P.vurusFaz = function () { var f = (this.t - this.capa()) / this.s.vurusSn; return f - Math.floor(f); };      // 0 = tam vuruş anı
    P.vurusaUzak = function () { var f = this.vurusFaz(); return Math.min(f, 1 - f) * this.s.vurusSn; };

    P.ilerle = function (dt) {
        if (this.molada || this.hal === 'bitti' || !(dt > 0)) return;
        if (this.sayim > 0) {
            var once = Math.ceil(this.sayim / this.s.vurusSn - 1e-9);
            this.sayim -= dt;
            if (this.sayim > 0) { var sim = Math.ceil(this.sayim / this.s.vurusSn - 1e-9); if (sim < once) this.olay('sayim', { kalan: sim }); return; }
            dt = -this.sayim;
            this.sayim = 0;
            this.olay('surdu');
        }
        var hedef = this.t + dt;
        for (var g = 0; g < 50; g++) {                 // zamanı gelen her geçiş kendi anında olur
            var an = this.gecisAni();
            if (an > hedef) break;
            this.t = Math.max(this.t, an);
            this.gecis();
            if (this.hal === 'bitti') return;
        }
        this.t = hedef;
    };
    P.gecisAni = function () {
        if (this.hal === 'soru') return this.s.sure ? this.son : Infinity;
        if (this.hal === 'goster') return this.kendi;
        return this.sonraki;
    };
    P.gecis = function () {
        if (this.hal === 'giris' || this.hal === 'olcu') return this.i + 1 < OLCU ? (this.dinle ? this.dinleti() : this.yeniSoru()) : this.kapanis();
        if (this.hal === 'soru') return this.kacti();
        if (this.hal === 'goster') return this.surdur(null);
        if (this.hal === 'kapanis') { this.hal = 'bitti'; this.olay('bitti', this.dinle ? { id: this.id, dinle: true } : this.sonuc); }
    };
    // Dinleti: ölçüler tam vuruşta uç uca eklenir (notalar çeyrek saniye önceden kuyruğa girer)
    P.dinleti = function () {
        var bas = this.i < 0 ? this.sonraki + this.s.vurusSn : this.muzikSon;
        this.i++;
        this.hal = 'olcu';
        this.capalar.push(bas);
        this.muzikSon = bas + this.s.olcuSn;
        this.sonraki = this.muzikSon - (this.i < OLCU - 1 ? 0.25 : 0);
        this.olay('nota', { kisik: false, bas: bas, takim: true, notalar: this.s.nota[this.i].map(function (x) { return { nota: x.nota, t: bas + x.bas, sure: x.sure }; }) });
        this.olay('dinleti', { i: this.i });
    };
    P.yeniSoru = function () {
        this.i++;
        this.q = this.olculer[this.i];
        this.hal = 'soru';
        this.adim = 0;                                // solo: sıradaki kaçıncı
        this.ilk = true;                              // ilk denemede doğru gidiyor
        this.soruT = this.t;
        var v = this.s.vurusSn;
        this.acik = this.t + (this.t - this.serbestT < ESLIK.ara * v ? Math.max(KILIT, v + ESLIK.pay) : KILIT);
        this.sureToplam = this.s.sure;
        this.son = this.t + this.s.sure;
        this.olay('soru', { i: this.i });
    };
    P.hedefDavul = function () { return !this.q ? -1 : this.q.tur === 'solo' ? (this.adim < 4 ? this.q.sira[this.adim] : -1) : this.q.dogru; };

    // Döner: 'dogru' | 'yanlis' | 'devam' (parlayan davula vuruldu) | 'serbest' (yargı yok)
    P.vur = function (davul) {
        if (this.molada || this.sayim > 0 || this.hal === 'bitti' || !(davul >= 0 && davul < 4)) return null;
        var n = 'serbest', tam = false, hedef = this.hedefDavul();
        if (this.hal === 'soru' && this.t >= this.acik - 1e-9) {
            n = davul === hedef ? 'dogru' : 'yanlis';
        } else if (this.hal === 'goster' && davul === hedef && this.t >= this.acik - 1e-9) n = 'devam';
        if (n === 'dogru') tam = this.vurusaUzak() <= TAM;
        this.olay('vurus', { davul: davul, sonuc: n, tam: tam, no: this.i, sayi: this.q && this.hal !== 'giris' ? this.q.sayilar[davul] : null });
        if (n === 'dogru') {
            if (this.q.tur === 'solo' && this.adim < 3) this.soloAdim();
            else { if (this.q.tur === 'solo') this.soloAdim(); this.yargi(this.ilk, davul, tam); this.surdur(davul); }
        } else if (n === 'yanlis') { this.yanlis(davul); }
        else if (n === 'devam') this.surdur(davul);
        else {
            this.serbestT = this.t;                    // yeni sorunun başında eşlik sürüyorsa kilit bir vuruş daha uzar
            if (this.hal === 'soru' && this.adim === 0 && this.ilk) this.acik = Math.max(this.acik, Math.min(this.soruT + ESLIK.en, this.t + this.s.vurusSn + ESLIK.pay));
        }
        return n;
    };
    // Solo: her vuruş ölçünün notalarından payına düşeni çalar
    P.soloAdim = function () {
        var N = this.s.nota[this.i], k = this.adim, L;
        if (N.length < 4) L = [N[Math.min(k, N.length - 1)]];
        else L = N.slice(Math.floor(k * N.length / 4), Math.floor((k + 1) * N.length / 4));
        var t0 = this.t, b = L[0].bas, son = 0;
        this.olay('nota', { kisik: false, solo: true, notalar: L.map(function (x) { var u = Math.min(x.sure, 0.9); son = x.bas - b + u; return { nota: x.nota, t: t0 + x.bas - b, sure: u }; }) });
        this.olay('adim', { k: k, davul: this.q.sira[k] });
        this.soloSon = this.t + son;
        this.adim++;
        this.hal = 'soru';
        this.acik = this.t;                            // sıradaki vuruş hemen gelebilir
        this.sureToplam = this.s.sure ? Math.min(this.s.sure, Math.max(4, 8 * this.s.vurusSn)) : 0;
        this.son = this.t + this.sureToplam;
    };
    P.yanlis = function (davul) {
        this.hal = 'goster';
        this.acik = this.t + KILIT;                    // doğrusunu görmeden geçilmesin
        this.kendi = this.t + (davul === null && this.q.tur === 'solo' && !this.ilk ? 1.2 : KENDI);
        if (this.ilk) { this.ilk = false; this.seri = 0; if (this.q.tur !== 'solo') this.yargi(false, this.q.dogru, false); else this.yargi(false, davul === null ? this.hedefDavul() : davul, false); }
        this.olay('goster', { davul: davul, hedef: this.hedefDavul(), kacti: davul === null });
    };
    P.kacti = function () { this.yanlis(null); };
    // Ölçünün yargısı bir kez verilir; on ikincide şarkının sonucu O ANDA bellidir ve yazılır
    P.yargi = function (iyi, davul, tam) {
        if (this.isaret.length > this.i) return;
        this.isaret.push({ davul: davul, iyi: iyi });
        if (iyi) {
            this.dogru++; this.seri++;
            this.enSeri = Math.max(this.enSeri, this.seri);
            this.puan += 15 * (this.seri >= 4 ? 2 : 1);
            if (tam) { this.puan += 3; this.tam++; }
        }
        this.olay('yargi', { i: this.i, iyi: iyi, seri: this.seri });
        if (this.i === OLCU - 1) {
            var d = this.dogru, gecti = d >= GECER;
            if (gecti) this.puan += 50;
            this.sonuc = { id: this.id, gecti: gecti, yildiz: gecti ? (d >= 11 ? 3 : d >= 9 ? 2 : 1) : 0, dogru: d, yanlis: OLCU - d, puan: this.puan, enSeri: this.enSeri, tam: this.tam,
                eksik: this.isaret.map(function (x, i) { return x.iyi ? null : this.olculer[i].cozum; }, this).filter(Boolean) };
            this.olay('sonuc', this.sonuc);
        }
    };
    // Doğru davula vuruldu (ya da bekleme bitti): şarkının sıradaki ölçüsü çalar
    P.surdur = function (davul) {
        var q = this.q, kisik = !this.isaret[this.i].iyi;
        if (q.tur === 'solo') {
            if (!this.ilk && this.hal === 'goster') {
                this.soloAdim();
                if (this.adim < 4) { if (davul === null) { this.son = this.t + 1.2; if (!this.s.sure) this.son = Infinity; } return; }
            }
            this.muzikSon = this.soloSon;
            this.sonraki = Math.max(this.t + BEKLE, this.soloSon - this.s.vurusSn);
        } else {
            var bas = Math.max(this.muzikSon, this.izgara(this.t)), N = this.s.nota[this.i];
            this.capalar.push(bas);
            this.muzikSon = bas + this.s.olcuSn;
            this.olay('nota', { kisik: kisik, bas: bas, takim: this.i === OLCU - 1 && !!this.sonuc && this.sonuc.gecti, notalar: N.map(function (x) { return { nota: x.nota, t: bas + x.bas, sure: x.sure }; }) });
            this.sonraki = Math.max(this.t + BEKLE, this.muzikSon - this.s.vurusSn);
        }
        this.hal = 'olcu';
        this.olay('olcu', { i: this.i, davul: davul, kisik: kisik });
        if (this.i === OLCU - 1) {                                                   // son ölçü sonuna kadar duyulur; geçildiyse kutlama onunla başlar
            this.sonraki = this.muzikSon;
            if (this.sonuc.gecti) this.olay('alkis', { bas: q.tur === 'solo' ? this.t : this.capalar[this.capalar.length - 1] });
        }
    };
    P.izgara = function (t) {                          // en yakın adım; vuruş az önce geçtiyse ona sayılır (ilk nota hemen çalar, ızgara kaymaz)
        var a = this.s.adim, c = this.capa(), x = c + Math.round((t - c) / a) * a;
        return x < t - 0.06 ? x + a : x;
    };
    P.kapanis = function () {
        this.hal = 'kapanis';
        this.q = null;
        this.sonraki = this.t + (this.dinle || this.sonuc.gecti ? 1.4 : 0.3);
        if (this.dinle) this.olay('alkis', { bas: this.t });
    };
    P.atla = function () { if (this.sonuc && this.hal !== 'bitti') { this.hal = 'bitti'; this.olay('bitti', this.sonuc); } };       // kapanışı geç

    // ---------------------------------------------------------------- kayıt (ritim_stats; eski alanlar aynen)
    function kayitOku(yazi) {
        var k = { plays: 0, correct: 0, best: { 1: 0, 2: 0, 3: 0, 4: 0 }, bestCombo: 0, bolum: {}, son: '', tam: 0 }, v = null;
        try { v = JSON.parse(yazi); } catch (e) { v = null; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) return k;
        var sayi = function (x) { return typeof x === 'number' && isFinite(x) && x > 0 ? x : 0; };
        Object.keys(v).forEach(function (a) { if (!(a in k)) k[a] = v[a]; });           // bilinmeyen alan korunur
        k.plays = sayi(v.plays); k.correct = sayi(v.correct); k.bestCombo = sayi(v.bestCombo); k.tam = sayi(v.tam);
        [1, 2, 3, 4].forEach(function (n) { k.best[n] = sayi(v.best && v.best[n]); });
        SIRA.forEach(function (id) { var y = Math.floor(sayi(v.bolum && v.bolum[id])); if (y) k.bolum[id] = Math.min(3, y); });
        if (S[v.son]) k.son = v.son;
        return k;
    }
    function acikMi(k, id) {
        var s = S[id];
        return s.no === 1 || !!k.bolum[id] || !!k.bolum[s.basamak + '-' + (s.no - 1)] || (s.no === 2 && k.best[s.basamak] > 0);
    }
    function siradaki(id) { return SIRA[SIRA.indexOf(id) + 1] || null; }
    function calinmamis(k) { return SIRA.filter(function (id) { return !k.bolum[id] && acikMi(k, id); })[0]; }
    function devamSarkisi(k) { return k.son && acikMi(k, k.son) ? k.son : calinmamis(k) || '1-1'; }
    function yildizToplam(k) { return SIRA.reduce(function (t, id) { return t + (k.bolum[id] || 0); }, 0); }
    function gecilen(k) { return SIRA.filter(function (id) { return k.bolum[id]; }).length; }
    // Şarkının sonucunu kayda işler; geçilince sıradaki şarkı "kaldığın yer" olur
    function kayitIsle(k, z) {
        k.plays++; k.correct += z.dogru; k.tam += z.tam;
        if (z.enSeri > k.bestCombo) k.bestCombo = z.enSeri;
        if (z.gecti) {
            var b = S[z.id].basamak;
            if (z.puan > k.best[b]) k.best[b] = z.puan;
            k.bolum[z.id] = Math.max(k.bolum[z.id] || 0, z.yildiz);
            k.son = siradaki(z.id) || calinmamis(k) || z.id;
        } else k.son = z.id;
        return k;
    }

    return { Oyun: Oyun, SARKI: S, SIRA: SIRA, BASAMAK: BASAMAK, rastgele: rastgele, sarkiKur: sarkiKur, degeri: degeri, ulestirme: ulestirme, iyelikEk: iyelikEk, yuzde: yuzde, kesir: kesir,
        kayitOku: kayitOku, kayitIsle: kayitIsle, acikMi: acikMi, siradaki: siradaki, devamSarkisi: devamSarkisi, yildizToplam: yildizToplam, gecilen: gecilen,
        OLCU: OLCU, GECER: GECER, KILIT: KILIT, TAM: TAM };
});
