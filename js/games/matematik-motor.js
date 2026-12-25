/* ============================================
   MATEMATİK (Bal Peteği) — kural ve soru üretimi (DOM yok; Node'da da çalışır)
   --------------------------------------------
     MatematikMotor.turKur(bolum, rnd) → Tur: altı soruluk bir bölüm. Sahne (matematik.js) yalnız bunun söylediğini gösterir.
   Her soru  a işlem b = c  biçimindedir; `bos` hangisinin sorulduğunu söyler (a, b ya da c).
   Petek gözünün hâli:  a = ilk sayının balı (sarı) · b = ikinci sayının balı (turuncu) · x = boşalan göz · o = sorulan boş göz · '' = kullanılmayan göz
   Süre, can yok. Denenen çiçek söner; aynı yanlış ikinci kez sayılmaz.
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.MatematikMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const SORU = 6;                 // her bölümde soru = kavanozda bir basamak
    const IPUCU = 2;                // bu kadar yanlıştan sonra doğru çiçek parlar

    // cok: sayıların üst sınırı · goz: petekteki göz · tepe: seçenekte çıkabilecek en büyük sayı · kapali: panjur istenince açılır
    const BOLUMLER = [
        { ad: 'topla5', cok: 5, goz: 5, secenek: 3, tepe: 7 },
        { ad: 'topla10', cok: 10, goz: 10, secenek: 4, tepe: 12 },
        { ad: 'cikar10', cok: 10, goz: 10, secenek: 4, tepe: 12 },
        { ad: 'tamamla', cok: 10, goz: 10, secenek: 4, tepe: 10 },
        { ad: 'karisik10', cok: 10, goz: 10, secenek: 4, tepe: 12, kapali: true },
        { ad: 'eksik', cok: 10, goz: 10, secenek: 4, tepe: 12 },
        { ad: 'topla20', cok: 20, goz: 20, secenek: 4, tepe: 22 },
        { ad: 'karisik20', cok: 20, goz: 20, secenek: 4, tepe: 22, kapali: true },
    ];

    const BIR = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
    /** 0-29 arası sayının okunuşu. */
    const sayiSoz = (n) => (n < 10 ? BIR[n] : (n < 20 ? 'on' : 'yirmi') + (n % 10 ? ' ' + BIR[n % 10] : ''));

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
    const tam = (R, a, b) => a + Math.floor(R() * (b - a + 1));
    function karistir(R, d) {
        const k = d.slice();
        for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
        return k;
    }

    // ---------------------------------------------------------------- işlem havuzları: [a, işlem, b, sorulan, zorluk]
    const topla = (a, b, bos, z) => ({ a, op: '+', b, c: a + b, bos: bos || 'c', z: z || a + b });
    const cikar = (a, b, bos, z) => ({ a, op: '-', b, c: a - b, bos: bos || 'c', z: z || a });
    function havuz(f) { const d = []; f(d); return d; }
    const TOPLA5 = havuz((d) => { for (let c = 2; c <= 5; c++) for (let a = 1; a < c; a++) d.push(topla(a, c - a)); });
    const TOPLA10 = havuz((d) => { for (let c = 4; c <= 10; c++) for (let a = 1; a < c; a++) d.push(topla(a, c - a)); });
    const CIKAR10 = havuz((d) => { for (let a = 3; a <= 10; a++) for (let b = 1; b < a; b++) d.push(cikar(a, b)); });
    const TAMAMLA = havuz((d) => { for (let a = 1; a <= 9; a++) d.push(topla(a, 10 - a, 'b', a >= 8 || a === 5 ? 1 : 10 - a)); });
    const EKSIK_BAS = havuz((d) => { for (let c = 4; c <= 10; c++) for (let b = 1; b < c; b++) d.push(topla(c - b, b, 'a')); });
    const EKSIK_SON = havuz((d) => { for (let c = 4; c <= 9; c++) for (let a = 1; a < c; a++) d.push(topla(a, c - a, 'b')); });
    const EKSIK_CIK = havuz((d) => { for (let a = 4; a <= 10; a++) for (let b = 1; b < a; b++) d.push(cikar(a, b, 'b')); });
    const ON_ARTI = havuz((d) => { for (let n = 1; n <= 9; n++) d.push(topla(10, n, 'c', 1)); });
    const ON_GEC = havuz((d) => { for (let a = 3; a <= 9; a++) for (let b = 2; b <= 9; b++) if (a + b > 10) d.push(topla(a, b, 'c', 20 + a + b)); });
    const ON_UST = havuz((d) => { for (let a = 11; a <= 18; a++) for (let b = 2; b <= 9 && a + b <= 20; b++) d.push(topla(a, b, 'c', 10 + b)); });
    const CIK_UST = havuz((d) => { for (let a = 12; a <= 20; a++) for (let b = 1; b <= 10 && a - b >= 10; b++) d.push(cikar(a, b, 'c', 10 + b)); });
    const CIK_GEC = havuz((d) => { for (let a = 11; a <= 18; a++) for (let b = 2; b <= 9; b++) if (a - b < 10) d.push(cikar(a, b, 'c', 20 + a)); });
    // sıfırlı işlemler ancak arada bir gelir (bölüm başına en çok bir, dörtte bir olasılık)
    const SIFIR_T = havuz((d) => { for (let n = 3; n <= 9; n++) d.push(topla(n, 0), topla(0, n)); });
    const SIFIR_C = havuz((d) => { for (let n = 3; n <= 9; n++) d.push(cikar(n, 0), cikar(n, n)); });

    /** Bölümün altı işlemi: hangi havuzdan kaçar tane. */
    function tarif(bolum, R) {
        const sifir = R() < 0.25;
        switch (bolum) {
        case 1: return [[TOPLA5, 6]];
        case 2: return sifir ? [[TOPLA10, 5], [SIFIR_T, 1]] : [[TOPLA10, 6]];
        case 3: return sifir ? [[CIKAR10, 5], [SIFIR_C, 1]] : [[CIKAR10, 6]];
        case 4: return [[TAMAMLA, 6]];
        case 5: return sifir ? [[TOPLA10, 3], [CIKAR10, 2], [SIFIR_C, 1]] : [[TOPLA10, 3], [CIKAR10, 3]];
        case 6: return [[EKSIK_SON, 1], [EKSIK_BAS, 3], [EKSIK_CIK, 2]];
        case 7: return [[ON_ARTI, 1], [ON_UST, 1], [ON_GEC, 4]];
        default: return [[ON_GEC, 2], [ON_UST, 1], [CIK_UST, 1], [CIK_GEC, 2]];
        }
    }
    const anahtar = (q) => q.a + q.op + q.b + q.bos;
    const yanitOf = (q) => q[q.bos];

    /** Altı ayrı soru; kolaydan zora yaklaşık sıralı, aynı yanıt art arda gelmez, aynı işlem türü üst üste en çok iki kez. */
    function diz(bolum, R) {
        for (let deneme = 0; ; deneme++) {
            const d = [], var_ = new Set();
            tarif(bolum, R).forEach(([H, n]) => {
                for (const q of karistir(R, H)) { if (!n) break; if (var_.has(anahtar(q))) continue; var_.add(anahtar(q)); d.push(q); n--; }
            });
            let sira = d.map((q) => ({ q, z: q.z + R() * 5 })).sort((x, y) => x.z - y.z).map((x) => x.q);
            if (bolum === 1) {                                      // ilk soru hep 2 + 1: gösteren el onu anlatır
                const ilk = TOPLA5.find((q) => q.a === 2 && q.b === 1);
                sira = [ilk, ...sira.filter((q) => q !== ilk)].slice(0, SORU);
            }
            const karisik = bolum === 5 || bolum === 8;
            if (karisik && deneme < 400) sira = karistir(R, sira);
            const iyi = sira.every((q, i) => (!i || yanitOf(q) !== yanitOf(sira[i - 1])) && (!karisik || i < 2 || !(q.op === sira[i - 1].op && q.op === sira[i - 2].op)));
            if (iyi || deneme > 2000) return sira;
        }
    }

    /** Yanlış sayılar gerçek yanılgılardır: bir eksik / bir fazla saymak, öbür işlemi yapmak, verilen sayıyı yinelemek, onluğu unutmak.
        Kaçının yanıttan küçük olacağı önce seçilir: doğru sayı hep en büyük ya da ortanca olmasın. */
    function yanilgilar(q, B) {
        const y = yanitOf(q), ters = q.op === '+' ? Math.abs(q.a - q.b) : q.a + q.b, verilen = ['a', 'b', 'c'].filter((k) => k !== q.bos).map((k) => q[k]);
        const onlu = B.cok > 10 ? [y - 10, y + 10] : [];
        const toplam = q.bos === 'c' ? ters : q.op === '+' ? q.c + (q.bos === 'a' ? q.b : q.a) : q.a + q.c;
        const olur = (n) => n !== y && n >= 0 && n <= B.tepe;
        const ayikla = (L) => [...new Set(L)].filter(olur);
        const yakin = ayikla([y - 1, y + 1]), yanilgi = ayikla([toplam, ...onlu, ...verilen]), kalan = ayikla([y - 2, y + 2, y - 3, y + 3, y + 4, y - 4]);
        return { yakin, yanilgi, kalan };
    }
    function secenekler(q, B, R) {
        const y = yanitOf(q), G = yanilgilar(q, B), gerek = B.secenek - 1;
        // öncelik: yakın sayı ile yanılgı karışık önde, uzaklar yalnız yer doldurur
        const sira = [...karistir(R, [...G.yakin, ...karistir(R, G.yanilgi).slice(0, 2)]), ...karistir(R, G.yanilgi), ...G.kalan].filter((n, i, d) => d.indexOf(n) === i);
        const kucuk = sira.filter((n) => n < y), buyuk = sira.filter((n) => n > y);
        const az = Math.max(0, gerek - buyuk.length), cok = Math.min(gerek, kucuk.length), k = tam(R, az, cok);
        const yanlis = [...kucuk.slice(0, k), ...buyuk.slice(0, gerek - k)];
        // en az bir "bir eksik / bir fazla" hep bulunsun: göz kararı yetmez, saymak gerekir
        if (!yanlis.some((n) => Math.abs(n - y) === 1)) { const n = karistir(R, G.yakin)[0]; yanlis[n < y ? 0 : yanlis.length - 1] = n; }
        return karistir(R, [y, ...new Set(yanlis)]);
    }

    // ---------------------------------------------------------------- petek
    const dizi = (n, h) => Array.from({ length: Math.max(0, n) }, () => h);
    /** Soru sorulurken gözlerin hâli (uzunluk = petekteki göz sayısı). */
    function gozler(S) {
        let d;
        if (S.op === '-') d = [...dizi(S.c, 'a'), ...dizi(S.b, 'x')];
        else if (S.bos === 'c') d = [...dizi(S.a, 'a'), ...dizi(S.b, 'b')];
        else if (S.bos === 'b') d = [...dizi(S.a, 'a'), ...dizi(S.b, 'o')];
        else d = [...dizi(S.a, 'o'), ...dizi(S.b, 'b')];
        return [...d, ...dizi(S.goz - d.length, '')];
    }
    /** Sayılınca yanıtı veren gözler. */
    function sayilacak(S) {
        const G = gozler(S), h = S.bos === 'c' ? (S.op === '+' ? 'ab' : 'a') : S.op === '-' ? 'x' : 'o';
        return G.map((g, i) => (g && h.includes(g) ? i : -1)).filter((i) => i >= 0);
    }
    /** Söylenen sayı bitmeden sıradakine geçilmez (ms). Cihazın Türkçe sesiyle ölçüldü: 10'a kadar en çok 0,55 sn, sonrası 0,73 sn; üstü sesin geç başlama payı. */
    const sozSure = (n) => (n > 10 ? 900 : 700);
    /** Yanlışta petek işlemi adım adım yapar. bas: başlangıç hâli · etiket: başta yazan sayı [göz, sayı] · adim: [{i, hal, sayi, soz}] (sayi 0: yazılmaz; soz: sesle söylenir) · ara: onluk tamamlanınca karttaki yazı. */
    function anlat(S) {
        const G = gozler(S), bas = dizi(S.goz, ''), adim = [];
        let etiket = null, ara = null;
        if (S.op === '+' && S.bos === 'c') {
            const birer = S.c <= 5;                                 // küçük toplamda hepsi, büyükte ilk sayının üstüne sayılır
            if (!birer) { for (let i = 0; i < S.a; i++) bas[i] = 'a'; if (S.a) etiket = [S.a - 1, S.a]; }
            for (let i = birer ? 0 : S.a; i < S.c; i++) adim.push({ i, hal: G[i], sayi: i + 1 });
            if (S.a < 10 && S.c > 10) ara = { sonra: 10 - S.a, metin: '10 + ' + (S.c - 10) + ' = ?', soz: 'Önce on yaptık. On artı ' + sayiSoz(S.c - 10) + '.' };
        } else if (S.op === '-') {
            for (let i = 0; i < S.a; i++) bas[i] = 'a';
            const sor = S.bos === 'b';
            for (let i = S.a - 1; i >= S.c; i--) adim.push({ i, hal: 'x', sayi: sor ? S.a - i : 0 });
            if (!sor && S.c <= 10) for (let i = 0; i < S.c; i++) adim.push({ i, hal: 'a', sayi: i + 1 });
            else if (!sor) adim.push({ i: S.c - 1, hal: 'a', sayi: S.c });
            if (S.a > 10 && S.c < 10) ara = { sonra: S.a - 10, metin: '10 − ' + (10 - S.c) + ' = ?', soz: 'Önce ona indik. On eksi ' + sayiSoz(10 - S.c) + '.' };
        } else {
            for (let i = 0; i < S.goz; i++) bas[i] = G[i];
            let n = 0;
            G.forEach((g, i) => { if (g === 'o') adim.push({ i, hal: S.bos === 'a' ? 'a' : 'b', sayi: ++n }); });
        }
        // 20'lik petekte uzun sayma (5'ten çok) hızlı geçer: yalnız "on" ile son sayı söylenir, yoksa anlatım 10 saniyeyi bulur
        const L = adim.filter((x) => x.sayi), hepsi = S.goz <= 10 || L.length <= 5;
        L.forEach((x, j) => { x.soz = hepsi || x.sayi === 10 || j === L.length - 1; });
        return { bas, etiket, adim, ara };
    }
    /** 20'lik petekte onluk yardımı: işlemin küçülmüş hâli. 8 + 5 → 10 + 3 · 13 − 5 → 10 − 2 · 17 − 3 → petekte 10 + 4 kaldı. Petekte tam on kaldıysa null: gözler sayılır. */
    function onlukla(S) {
        const { ara } = anlat(S), kalan = S.c - 10;
        return ara || (kalan > 0 ? { metin: '10 + ' + kalan + ' = ?', soz: 'On artı ' + sayiSoz(kalan) + '.' } : null);
    }

    // ---------------------------------------------------------------- yazı ve ses
    const eksi = '−';
    /** İşlemin parçaları: [{y: yazı, r: 'a' | 'b' | 'c' | 'im', sor}] */
    function islem(S) {
        const p = (k) => ({ y: String(S[k]), r: k, sor: S.bos === k });
        return [p('a'), { y: S.op === '+' ? '+' : eksi, r: 'im' }, p('b'), { y: '=', r: 'im' }, p('c')];
    }
    /** Karttaki kısa yazı (en çok altı sözcük; yalnız ek, işlem ve petek yazısız anlatır). */
    function metin(S) {
        if (S.bos === 'c') return S.kapali ? 'Kaç eder?' : S.op === '+' ? 'Kaç göz doldu?' : 'Kaç göz dolu kaldı?';
        if (S.bolum === 4) return '10\'a kaç kaldı?';
        return 'Hangi sayı saklandı?';
    }
    const bas = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
    /** Sesli yönerge: "Üç artı beş, kaç eder?" · "Kaç artı dört, dokuz eder?" */
    function okunus(S) {
        const s = (k) => (S.bos === k ? 'kaç' : sayiSoz(S[k])), im = S.op === '+' ? ' artı ' : ' eksi ';
        return bas(s('a')) + im + s('b') + ', ' + (S.bos === 'c' ? 'kaç' : sayiSoz(S.c)) + ' eder?';
    }

    // ---------------------------------------------------------------- tur
    function soruKur(bolum, q, sira, R) {
        const B = BOLUMLER[bolum - 1], S = { bolum, sira, a: q.a, op: q.op, b: q.b, c: q.c, bos: q.bos, yanit: yanitOf(q), goz: B.goz, kapali: !!B.kapali };
        S.secenek = bolum === 1 && sira === 0 ? karistir(R, [2, 3, 4]) : secenekler(q, B, R);
        return S;
    }
    function turKur(bolum, rnd) {
        const R = rnd || Math.random;
        const T = { bolum, no: 0, dogru: 0, yanlis: 0, bitti: false, soru: null };
        T.sorular = diz(bolum, R).map((q, i) => soruKur(bolum, q, i, R));
        // doğru çiçek üç soru üst üste aynı yerde durmaz
        T.sorular.forEach((S, i) => {
            const y = (j) => T.sorular[j].secenek.indexOf(T.sorular[j].yanit);
            for (let k = 0; i > 1 && k < 50 && y(i) === y(i - 1) && y(i) === y(i - 2); k++) S.secenek = karistir(R, S.secenek);
        });

        function soruyaGec() {
            T.soru = T.sorular[T.no];
            T.denenen = new Set();      // yanlış denenen sayılar
            T.sayilan = [];             // dokunulan gözler, dokunuş sırasıyla
            T.bilindi = false;
            T.acik = !T.soru.kapali;    // panjur açık mı
        }
        /** Göze dokunuldu: kaçıncı sayıldığını döndürür; sayılmayacak ya da sayılmış gözde 0. */
        T.say = (i) => {
            if (T.bilindi || T.sayilan.includes(i) || !sayilacak(T.soru).includes(i)) return 0;
            T.sayilan.push(i);
            return T.sayilan.length;
        };
        T.sayimiSil = () => { T.sayilan = []; };
        T.kapakAc = () => { const once = T.acik; T.acik = true; return !once; };
        T.ipucuVar = () => T.denenen.size >= IPUCU;
        /** Çiçek seçildi: 'dogru' | 'yanlis' | 'ayni' (sönük çiçek) | 'kilitli' */
        T.sec = (n) => {
            if (T.bilindi || T.bitti || !T.soru.secenek.includes(n)) return 'kilitli';
            if (n === T.soru.yanit) { T.bilindi = true; T.dogru++; return 'dogru'; }
            if (T.denenen.has(n)) return 'ayni';
            T.denenen.add(n); T.yanlis++;
            return 'yanlis';
        };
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

    return { SORU, IPUCU, BOLUMLER, rastgele, karistir, turKur, gozler, sayilacak, anlat, onlukla, sozSure, islem, metin, okunus, sayiSoz, yildiz };
});
