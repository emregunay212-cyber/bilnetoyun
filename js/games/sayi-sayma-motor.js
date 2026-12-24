/* ============================================
   SAYI SAYMA (Sayı Treni) — kural ve soru üretimi (DOM yok; Node'da da çalışır)
   --------------------------------------------
     SayiSaymaMotor.turKur(bolum, rnd) → Tur: beş soruluk bir bölüm. Sahne (sayi-sayma.js) yalnız bunun söylediğini gösterir.
   Soru türleri:
     say    vagondaki yolcuları say, doğru sayılı bileti seç
     ver    perondan istenen kadar yükü vagona koy, zili çal
     topla  iki vagonun yolcuları birlikte kaç eder
     cikar  inenlerden sonra vagonda kaç yolcu kaldı
   Yanlış sayılan her şey BİR kez sayılır: denenen bilet söner, aynı sayıda yükle zile yeniden basmak yeni yanlış değildir.
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.SayiSaymaMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const SORU = 5;                 // her bölümde soru = trene takılan vagon
    const IPUCU = 2;                // bu kadar yanlıştan sonra doğrusu parlar
    const HAYVANLAR = ['tavsan', 'rakun', 'panda', 'kedi', 'penguen', 'kaplumbaga', 'baykus'];
    const YUKLER = [
        { ad: 'elma', soz: 'elma' }, { ad: 'balkabagi', soz: 'balkabağı' },
        { ad: 'hediye', soz: 'hediye' }, { ad: 'top', soz: 'top' },
    ];

    const BOLUMLER = [
        { tur: 'say', az: 1, cok: 3, secenek: 3, koltuk: 3 },
        { tur: 'say', az: 2, cok: 5, secenek: 3, koltuk: 5 },
        { tur: 'ver', az: 2, cok: 6, secenek: 0, koltuk: 10 },
        { tur: 'say', az: 5, cok: 10, secenek: 4, koltuk: 10 },
        { tur: 'topla', az: 3, cok: 10, secenek: 4, koltuk: 5 },
        { tur: 'cikar', az: 1, cok: 9, secenek: 4, koltuk: 10 },
    ];

    const SAYI = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki'];
    const sayiSoz = (n) => SAYI[n] || String(n);

    /** Tekrarlanabilir rastgele sayı (test için); oyunda Math.random kullanılır. */
    function rastgele(tohum) {
        let a = tohum >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const tam = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1));
    const sec = (rnd, d) => d[Math.floor(rnd() * d.length)];
    function karistir(rnd, d) {
        const k = d.slice();
        for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
        return k;
    }

    /** Beş yanıt: aralıktaki sayılar önce birer kez çıkar, sonra tekrar eder; aynı sayı arka arkaya gelmez. */
    function yanitlar(B, rnd) {
        const hepsi = [];
        for (let n = B.az; n <= B.cok; n++) hepsi.push(n);
        const cikan = [];
        let torba = [];
        while (cikan.length < SORU) {
            if (!torba.length) torba = karistir(rnd, hepsi);
            const son = cikan[cikan.length - 1];
            let i = torba.findIndex((n) => n !== son);
            if (i < 0) { torba = karistir(rnd, hepsi); i = torba.findIndex((n) => n !== son); }
            cikan.push(torba.splice(i, 1)[0]);
        }
        return cikan;
    }

    /** Yanlış biletler yakın sayılardır (±1, ±2); 1'in altına inilmez. Yalnız yanıt 1 iken dördüncü bilet için 4'e çıkılır.
        Önce kaçının yanıttan küçük olacağı seçilir: doğru bilet hep ortadaki ya da en büyük sayı olmasın. */
    function secenekler(yanit, adet, rnd) {
        const gerek = adet - 1, kucuk = karistir(rnd, [1, 2].filter((f) => yanit - f >= 1)), buyuk = karistir(rnd, [1, 2]);
        const k = kucuk.length < 2 ? kucuk.length : tam(rnd, gerek - 2, 2);
        const yanlis = [...kucuk.slice(0, k).map((f) => yanit - f), ...buyuk.slice(0, gerek - k).map((f) => yanit + f)];
        for (let n = yanit + 3; yanlis.length < gerek; n++) yanlis.push(n);
        return karistir(rnd, [yanit, ...yanlis]);
    }

    /** n yolcu: bir-üç tür, aynı türler yan yana (sayarken gözü yormasın). */
    function yolcular(n, turSay, rnd, ilk) {
        const T = karistir(rnd, HAYVANLAR);
        if (ilk) { T.splice(T.indexOf(ilk), 1); T.unshift(ilk); }
        const k = Math.max(1, Math.min(turSay, n)), d = [];
        for (let i = 0; i < n; i++) d.push(T[Math.floor((i * k) / n)]);
        return d;
    }

    function soruKur(bolum, yanit, sira, rnd) {
        const B = BOLUMLER[bolum - 1], S = { bolum, sira, tur: B.tur, yanit, secenek: [], koltuk: B.koltuk };
        if (B.tur === 'say') {
            const ilk = bolum === 1 && sira === 0;
            S.yolcu = yolcular(yanit, ilk || bolum === 1 ? 1 : bolum === 2 ? 2 : 3, rnd, ilk ? 'tavsan' : null);
        } else if (B.tur === 'ver') {
            S.yuk = sec(rnd, YUKLER);
            S.peron = yanit + tam(rnd, 2, 3);
        } else if (B.tur === 'topla') {
            // iki vagonun her biri en çok beş yolcu taşır
            const a = tam(rnd, Math.max(1, yanit - 5), Math.min(5, yanit - 1));
            S.a = a; S.b = yanit - a;
            const T = karistir(rnd, HAYVANLAR);
            S.yolcu = [...Array(S.a).fill(T[0]), ...Array(S.b).fill(T[1])];
        } else {
            const inen = tam(rnd, Math.max(1, 3 - yanit), Math.min(4, 10 - yanit));
            S.a = yanit + inen; S.b = inen;
            S.koltuk = S.a <= 5 ? 5 : 10;
            S.yolcu = yolcular(S.a, 2, rnd);
        }
        if (B.secenek) S.secenek = secenekler(yanit, B.secenek, rnd);
        return S;
    }

    /** Ekrandaki kısa yönerge (en çok altı sözcük). Türkçede sayıdan sonra çoğul eki gelmez. */
    function metin(S) {
        if (S.tur === 'say') return 'Kaç yolcu var?';
        if (S.tur === 'ver') return S.yanit + ' ' + S.yuk.soz + ' yükle!';
        if (S.tur === 'topla') return 'Toplam kaç yolcu?';
        return 'Kaç yolcu kaldı?';
    }
    /** Okunan yönerge: sayıları sözle söyler. */
    function okunus(S) {
        if (S.tur === 'say') return 'Kaç yolcu var? Dokunarak say.';
        if (S.tur === 'ver') return 'Vagona ' + sayiSoz(S.yanit) + ' ' + S.yuk.soz + ' yükle. Sonra zili çal.';
        if (S.tur === 'topla') return sayiSoz(S.a) + ' yolcu, ' + sayiSoz(S.b) + ' yolcu daha. Toplam kaç yolcu?';
        return sayiSoz(S.a) + ' yolcu vardı, ' + sayiSoz(S.b) + ' yolcu indi. Kaç yolcu kaldı?';
    }

    function turKur(bolum, rnd) {
        const R = rnd || Math.random, B = BOLUMLER[bolum - 1];
        const T = { bolum, no: 0, dogru: 0, yanlis: 0, bitti: false, soru: null, sorular: yanitlar(B, R) };
        if (bolum === 1) {
            // ilk soru hep iki tavşan: gösteren el onu anlatır
            const i = T.sorular.indexOf(2);
            if (i > 0) { T.sorular[i] = T.sorular[0]; T.sorular[0] = 2; }
            for (let k = 1; k < SORU; k++) if (T.sorular[k] === T.sorular[k - 1]) return turKur(bolum, R);
        }
        T.sorular = T.sorular.map((y, i) => soruKur(bolum, y, i, R));

        function soruyaGec() {
            T.soru = T.sorular[T.no];
            T.denenen = new Set();      // yanlış denenen sayılar
            T.sayilan = [];             // dokunulan yolcular, dokunuş sırasıyla
            T.vagonda = [];             // vagondaki yükler (peron sırasıyla değil, konuş sırasıyla)
            T.bilindi = false;
        }
        /** Yolcuya dokunuldu: kaçıncı sayıldığını döndürür; ikinci dokunuşta 0 (yalnız sevinir). */
        T.say = (i) => {
            if (T.bilindi || T.sayilan.includes(i)) return 0;
            T.sayilan.push(i);
            return T.sayilan.length;
        };
        T.sayimiSil = () => { T.sayilan = []; };
        T.ipucuVar = () => T.denenen.size >= IPUCU;
        function sonuc(n) {
            if (n === T.soru.yanit) { T.bilindi = true; T.dogru++; return 'dogru'; }
            if (T.denenen.has(n)) return 'ayni';
            T.denenen.add(n); T.yanlis++;
            return 'yanlis';
        }
        /** Bilet seçildi: 'dogru' | 'yanlis' | 'ayni' (sönük bilet) | 'kilitli' */
        T.sec = (n) => (T.bilindi || T.bitti || !T.soru.secenek.includes(n) ? 'kilitli' : sonuc(n));
        T.yukle = (i) => {
            if (T.bilindi || T.soru.tur !== 'ver' || T.vagonda.includes(i) || i < 0 || i >= T.soru.peron) return 0;
            T.vagonda.push(i);
            return T.vagonda.length;
        };
        T.indir = (i) => {
            const k = T.vagonda.indexOf(i);
            if (T.bilindi || k < 0) return false;
            T.vagonda.splice(k, 1);
            return true;
        };
        /** Zil: vagondaki yük sayısını yanıtlar. Boş vagonda zil yanlış sayılmaz. */
        T.zil = () => (T.bilindi || T.bitti || T.soru.tur !== 'ver' ? 'kilitli' : !T.vagonda.length ? 'bos' : sonuc(T.vagonda.length));
        /** Sıradaki soru; bölüm bittiyse false. */
        T.ileri = () => {
            if (!T.bilindi) return true;
            if (T.no + 1 >= SORU) { T.bitti = true; return false; }
            T.no++; soruyaGec();
            return true;
        };
        soruyaGec();
        return T;
    }

    /** js/engine.js calculateStars ile aynı hesap (test bunu motorla karşılaştırır). */
    function yildiz(dogru, yanlis) {
        const o = dogru / Math.max(1, dogru + yanlis);
        return o >= 0.95 ? 3 : o >= 0.7 ? 2 : 1;
    }

    return { SORU, IPUCU, BOLUMLER, HAYVANLAR, YUKLER, rastgele, karistir, turKur, metin, okunus, sayiSoz, yildiz };
});
