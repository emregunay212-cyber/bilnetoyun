/* ============================================
   SIRALAMA MOTORU — Geçit Töreni; DOM'suz (tests/siralama-motor.mjs Node'da dener)
   --------------------------------------------
   Altı bölüm, dörder tur: boy (aynı nesne, 3 boy) · hayvan (gerçek boy) · uzun (uzundan kısaya) · sayi (1-10) · olay (önce ne oldu) · karışık (hepsi ters yönde).
     bolum(no, rnd)      o bölümün dört turu; T.ogeler tepsideki sıradır, oge.sira doğru yerin numarasıdır (0 = en soldaki)
     dene(T, i, y)       i. öğe y. yere konursa → { s: 'oturdu'|'yanlis'|'dolu', yon: 'buyuk'|'kucuk', yeni, bitti }; oturduysa T'ye işler
     yardim(T, i)        aynı öğede ikinci yanlış denemeden sonra doğru yerin numarası, yoksa -1
     yildiz(ilk, karar)  ilk denemede doğru konanların payı → 1-3 (tek yer kaldıysa seçim değildir, sayılmaz)
     yerlesim(T, E, Y)   E × Y piksellik alanda kart, şef, yerler ve tepsi (dik, yatık, basık telefon)
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.SiralamaMotor = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const TUR = 4, KAT = 2;                                           // bölüm başına tur · hayvanlarda komşu ikisi arasında en az bu kadar kat boy farkı

    // ---------------------------------------------------------------- nesneler (en: boyu 100 iken eni)
    const NESNE = {
        davul: { ad: 'davul', cogul: 'Davulları', en: 109 },
        balon: { ad: 'balon', cogul: 'Balonları', en: 55 },
        ayicik: { ad: 'ayıcık', cogul: 'Ayıcıkları', en: 74 },
        hediye: { ad: 'hediye', cogul: 'Hediyeleri', en: 82 },
        top: { ad: 'top', cogul: 'Topları', en: 101 },
        kek: { ad: 'kek', cogul: 'Kekleri', en: 65 },
    };
    // cm: ayakta duran hayvanın yerden boyu (yetişkin, yaklaşık). Sıralama yalnız aralarında KAT kat fark olanlarla kurulur.
    const HAYVAN = {
        karinca: { ad: 'Karınca', cm: 0.4 },
        ugurbocegi: { ad: 'Uğur böceği', cm: 0.6 },
        fare: { ad: 'Fare', cm: 6 },
        civciv: { ad: 'Civciv', cm: 8 },
        tavsan: { ad: 'Tavşan', cm: 25 },
        kedi: { ad: 'Kedi', cm: 28 },
        koyun: { ad: 'Koyun', cm: 75 },
        at: { ad: 'At', cm: 160 },
        fil: { ad: 'Fil', cm: 320 },
        zurafa: { ad: 'Zürafa', cm: 520 },
    };
    const UZUN = {
        kalem: { ad: 'kalem', cogul: 'Kalemleri', en: 22 },
        bayrak: { ad: 'bayrak', cogul: 'Bayrakları', en: 43 },
        kurdele: { ad: 'kurdele', cogul: 'Kurdeleleri', en: 38 },
        aycicegi: { ad: 'ayçiçeği', cogul: 'Ayçiçeklerini', en: 35 },
    };
    // Geri dönmeyen olaylar: her adım bir öncekinin izini taşır, ters sırası olamaz. dongu: başı tartışılır (yumurtayı da tavuk yumurtlar), ilk resmi hep yerinde gelir
    const OLAY = {
        civciv: { dongu: true, adim: [['yumurta', 'Yumurta'], ['yumurta_catlak', 'Çatlayan yumurta'], ['civciv', 'Civciv'], ['tavuk', 'Tavuk']], soz: 'Yumurta çatladı, civciv çıktı, büyüdü, tavuk oldu.' },
        cicek: { adim: [['cicek_1', 'Tohum'], ['cicek_2', 'Filiz'], ['cicek_3', 'Tomurcuk'], ['cicek_4', 'Çiçek']], soz: 'Tohum filizlendi, tomurcuk verdi, çiçek açtı.' },
        kardan: { adim: [['kar_1', 'Bir kartopu'], ['kar_2', 'İki kartopu'], ['kar_3', 'Üç kartopu'], ['kar_4', 'Kardan adam']], soz: 'Kartopları üst üste kondu, kardan adam oldu.' },
        pasta: { adim: [['pasta_1', 'Hamur'], ['pasta_2', 'Pişmiş kek'], ['pasta_3', 'Süslü pasta'], ['pasta_4', 'Son dilim']], soz: 'Hamur pişti, pasta süslendi, bir dilim kaldı.' },
        elma: { adim: [['elma', 'Elma'], ['elma_isirik', 'Isırılmış elma'], ['elma_kocan', 'Elmanın koçanı']], soz: 'Elma ısırıldı, sonunda koçanı kaldı.' },
        dis: { adim: [['dis_1', 'Kirli diş'], ['dis_2', 'Köpüklü diş'], ['dis_3', 'Tertemiz diş']], soz: 'Kirli diş fırçalandı, tertemiz oldu.' },
        kelebek: { adim: [['tirtil', 'Tırtıl'], ['koza', 'Koza'], ['kelebek', 'Kelebek']], soz: 'Tırtıl koza ördü, kelebek oldu.' },
        dondurma: { adim: [['dondurma_1', 'Dondurma'], ['dondurma_2', 'Yarısı yenmiş dondurma'], ['dondurma_3', 'Külahın ucu']], soz: 'Dondurma yendi, külahın ucu kaldı.' },
        portakal: { adim: [['portakal', 'Portakal'], ['portakal_kesik', 'Kesilmiş portakal'], ['portakal_suyu', 'Portakal suyu']], soz: 'Portakal kesildi, sıkıldı, suyu bardağa doldu.' },
        agac: { adim: [['agac_1', 'Fidan'], ['agac_2', 'Çiçekli ağaç'], ['agac_3', 'Elmalı ağaç']], soz: 'Fidan büyüdü, çiçek açtı, elma verdi.' },
    };
    const BOLUMLER = ['Küçükten büyüğe', 'Hayvanlar', 'Uzundan kısaya', 'Sayılar', 'Önce ne oldu?', 'Karışık'];
    const ORAN = { 3: [1, 0.66, 0.42], 4: [1, 0.76, 0.57, 0.43] };    // aynı nesnenin boyları: komşu ikisi arasında en az 1,3 kat
    const BOYLAR = [[1, 0.77, 0.6, 0.46], [1, 0.77, 0.6, 0.46], [1, 0.8, 0.63, 0.48], [1, 0.82, 0.66, 0.52]];     // uzunluklar: her turda biraz daha yakın
    const RAKAM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];

    // ---------------------------------------------------------------- rastgele
    /** Tohumlu üreteç (testler için). */
    function rastgele(t) { let s = t >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
    function karistir(L, R) { const K = [...L]; for (let i = K.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [K[i], K[j]] = [K[j], K[i]]; } return K; }
    const sec = (L, R) => L[Math.floor(R() * L.length)];

    // ---------------------------------------------------------------- tur kurma
    /** D: doğru sırada öğeler. Tepside doğru sırayla durmazlar. */
    function turKur(tur, yon, D, ek, R) {
        const n = D.length, d = D.map((o, i) => Object.assign({ sira: i, deneme: {}, yanlis: 0, takilma: 0, secimli: false, yer: null }, o));
        let O; do { O = karistir(d, R); } while (O.every((o, i) => o.sira === i));
        const T = Object.assign({ tur, yon, n, ogeler: O, yuva: Array(n).fill(null), hayalet: false }, ek);
        T.soz = metin(T); T.oku = T.oku || T.soz;
        return T;
    }
    const BOYAD = { 3: ['Küçük', 'Orta boy', 'Büyük'], 4: ['En küçük', 'Küçük', 'Büyük', 'En büyük'] };
    function boyTuru(ad, n, yon, R, hayalet) {
        const Q = NESNE[ad], K = ORAN[n].map((f, i) => ({ resim: ad, deger: f, f, ad: BOYAD[n][n - 1 - i] + ' ' + Q.ad }));      // büyükten küçüğe
        return turKur('boy', yon, yon > 0 ? K.reverse() : K, { alt: ad, hayalet, oku: Q.cogul + (yon > 0 ? ' küçükten büyüğe diz.' : ' büyükten küçüğe diz.') }, R);
    }
    const UZUNAD = ['En uzun', 'Uzun', 'Kısa', 'En kısa'];
    function uzunTuru(ad, zorluk, yon, R, hayalet) {
        const Q = UZUN[ad], K = BOYLAR[zorluk].map((f, i) => ({ resim: ad, deger: f, f, ad: UZUNAD[i] + ' ' + Q.ad }));
        return turKur('uzun', yon, yon < 0 ? K : K.reverse(), { alt: ad, hayalet, oku: Q.cogul + (yon < 0 ? ' uzundan kısaya diz.' : ' kısadan uzuna diz.') }, R);
    }
    /** Dört hayvan, küçükten büyüğe; komşu ikisi arasında en az KAT kat. */
    function hayvanSec(R, onceki) {
        const A = Object.keys(HAYVAN);
        for (;;) {
            const S = karistir(A, R).slice(0, 4).sort((a, b) => HAYVAN[a].cm - HAYVAN[b].cm);
            if (S.every((a, i) => !i || HAYVAN[a].cm >= KAT * HAYVAN[S[i - 1]].cm) && S.filter((a) => onceki.includes(a)).length <= 2) return S;
        }
    }
    function hayvanTuru(S, yon, R) {
        const K = S.map((a) => ({ resim: a, deger: HAYVAN[a].cm, f: 1, ad: HAYVAN[a].ad }));
        return turKur('hayvan', yon, yon > 0 ? K : K.reverse(), { alt: 'hayvan', oku: 'Hayvanları gerçek boylarına göre ' + (yon > 0 ? 'küçükten büyüğe diz.' : 'büyükten küçüğe diz.') }, R);
    }
    function ardisik(ilk) { return [0, 1, 2, 3, 4].map((i) => ilk + i); }
    /** 1-10 arasından en az iki boşluklu beş sayı. */
    function atlamali(R) { for (;;) { const S = karistir([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], R).slice(0, 5).sort((a, b) => a - b); if (S.filter((x, i) => i && x - S[i - 1] > 1).length >= 2) return S; } }
    function sayiTuru(S, yon, R) {
        const K = S.map((x) => ({ resim: 'sayi', deger: x, f: 1, metin: String(x), ad: RAKAM[x][0].toLocaleUpperCase('tr') + RAKAM[x].slice(1) }));
        return turKur('sayi', yon, yon > 0 ? K : K.reverse(), { alt: 'sayi', oku: yon > 0 ? 'Sayıları küçükten büyüğe diz.' : 'Sayıları büyükten küçüğe diz. Geriye doğru say.' }, R);
    }
    function olayTuru(ad, R, hazirIlk) {
        const hazir = hazirIlk || OLAY[ad].dongu;
        let T; do T = turKur('olay', 1, OLAY[ad].adim.map(([resim, isim], i) => ({ resim, deger: i, f: 1, ad: isim })), { alt: ad, hikaye: OLAY[ad].soz, oku: 'Önce ne oldu, sonra ne oldu? Resimleri sırala.' }, R);
        while (hazir && T.n > 3 && T.ogeler.filter((o) => o.sira).every((o, i) => o.sira === i + 1));      // tepside kalan üç resim de sıralı durmaz
        if (hazir) { const i = T.ogeler.findIndex((o) => o.sira === 0); T.ogeler[i].yer = 0; T.ogeler[i].hazir = true; T.yuva[0] = i; }      // bölümün ilk olayında da ilk resim yerinde gelir: ne yapılacağı görünür
        return T;
    }

    function bolum(no, rnd) {
        const R = rnd || Math.random;
        if (no === 1) return karistir(Object.keys(NESNE), R).slice(0, TUR).map((a, i) => boyTuru(a, 3, 1, R, i < 2));
        if (no === 2) { const L = [['fare', 'kedi', 'koyun', 'fil']]; while (L.length < TUR) L.push(hayvanSec(R, L[L.length - 1])); return L.map((S) => hayvanTuru(S, 1, R)); }
        if (no === 3) return karistir(Object.keys(UZUN), R).map((a, i) => uzunTuru(a, i, -1, R, i < 1));
        if (no === 4) { const b = atlamali(R); let c; do { c = atlamali(R); } while (c.join() === b.join()); return [ardisik(1), ardisik(sec([3, 4, 5, 6], R)), b, c].map((S) => sayiTuru(S, 1, R)); }
        if (no === 5) { const u = (n) => karistir(Object.keys(OLAY).filter((a) => OLAY[a].adim.length === n), R).slice(0, 2); return [...u(3), ...u(4)].map((a, i) => olayTuru(a, R, i === 0)); }
        const [b, ...L] = [() => boyTuru(sec(Object.keys(NESNE), R), 4, -1, R, false), ...karistir([() => hayvanTuru(hayvanSec(R, []), -1, R), () => uzunTuru(sec(Object.keys(UZUN), R), 1, 1, R, false), () => sayiTuru(sec([ardisik(sec([1, 4, 6], R)), atlamali(R)], R), -1, R)], R)];
        return [b(), ...L.map((f) => f())];
    }

    /** Karttaki kısa yazı (en çok 6 sözcük). */
    function metin(T) {
        if (T.tur === 'olay') return 'Önce ne oldu? Sırala!';
        if (T.tur === 'uzun') return T.yon < 0 ? 'Uzundan kısaya diz!' : 'Kısadan uzuna diz!';
        if (T.tur === 'hayvan') return T.yon > 0 ? 'En küçük hayvan başa!' : 'En büyük hayvan başa!';
        if (T.tur === 'sayi' && T.yon < 0) return 'Geriye doğru say, diz!';
        return T.yon > 0 ? 'Küçükten büyüğe diz!' : 'Büyükten küçüğe diz!';
    }

    // ---------------------------------------------------------------- hamle
    const bosYer = (T) => T.yuva.filter((y) => y === null).length;
    const bitti = (T) => bosYer(T) === 0;
    function dene(T, i, y) {
        const o = T.ogeler[i];
        if (!o || o.yer !== null || T.yuva[y] !== null || y < 0 || y >= T.n) return { s: 'dolu' };
        if (o.sira === y) {
            o.secimli = bosYer(T) > 1 || o.yanlis > 0;
            o.yer = y; T.yuva[y] = i;
            return { s: 'oturdu', bitti: bitti(T) };
        }
        const yeni = !o.deneme[y];
        o.deneme[y] = 1; o.takilma++; if (yeni) o.yanlis++;
        return { s: 'yanlis', yon: (o.sira > y) === (T.yon > 0) ? 'buyuk' : 'kucuk', yeni };
    }
    const yardim = (T, i) => (T.ogeler[i].yer === null && T.ogeler[i].takilma >= 2 ? T.ogeler[i].sira : -1);
    const yildiz = (ilk, karar) => (!karar || ilk / karar >= 0.87 ? 3 : ilk / karar >= 0.7 ? 2 : 1);
    function sonuc(turlar) {
        const K = turlar.flatMap((T) => T.ogeler).filter((o) => o.yer !== null && o.secimli), ilk = K.filter((o) => !o.yanlis).length;
        return { ilk, karar: K.length, yildiz: yildiz(ilk, K.length) };
    }

    // ---------------------------------------------------------------- yerleşim
    const AYNI = { boy: 1, uzun: 1 };                                 // boyu soran türler: tepside ve yerinde ölçek AYNI (göze güvenen çocuk yanılmasın)
    const HB = [0.42, 0.6, 0.8, 1];                                   // hayvan yerine oturunca sırasının boyunu alır
    const enOf = (T) => (T.tur === 'boy' ? NESNE[T.alt].en : T.tur === 'uzun' ? UZUN[T.alt].en : T.tur === 'hayvan' ? 112 : T.tur === 'sayi' ? 114 : 100);
    /** Öğenin kutusu (boyu 100 birim olan ölçekte): tepside ve kendi yerinde. */
    function kutu(T, o, yerde) {
        const g = T.tur === 'hayvan' && yerde ? HB[T.yon > 0 ? o.sira : T.n - 1 - o.sira] : 1, e = enOf(T);
        return T.tur === 'uzun' ? { w: e, h: 100 * o.f } : { w: e * o.f * g, h: 100 * o.f * g };
    }
    /** Verilen genişliklerin yan yana sığdığı en büyük ölçek. */
    function olcekBul(L, W, enCok, enAz, ara) {
        const top = (s) => L.reduce((t, w) => t + Math.max(w * s, enAz), 0) + ara * (L.length - 1);
        if (top(enCok) <= W) return enCok;
        let a = 0, b = enCok; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (top(m) <= W) a = m; else b = m; }
        return a;
    }
    /** Genişlikleri W içinde ortalayarak dizer → [{ x: orta, w: hücre }] */
    function diz(L, s, x0, W, enAz, ara, enCokAra) {
        const w = L.map((k) => Math.max(k * s, enAz)), top = w.reduce((t, k) => t + k, 0), n = L.length, g = Math.max(ara, Math.min(enCokAra, (W - top) / (n + 0.4)));
        let x = x0 + (W - top - g * (n - 1)) / 2;
        return w.map((k) => { const q = { x: x + k / 2, w: k }; x += k + g; return q; });
    }
    function yerlesim(T, E, Y) {
        const dik = E < Y * 0.95, basik = !dik && Y < 420, dar = E < 350 || Y < 300;
        const kisa = Math.min(E, Y), m = kisa < 420 ? 8 : 14, enAz = dar ? 56 : 64, levha = Math.max(22, Math.min(40, kisa * 0.075)), ara = kisa < 420 ? 6 : 14;
        let kart, sef, x0, y0;
        if (dik) {
            const u = Math.max(100, Math.min(200, Y * 0.185)), z = Math.min(u * 0.84, E * 0.27);
            sef = { x: m, y: m + 2, w: z, h: u - 4 }; kart = { x: m + z + 12, y: m + 6, w: E - 2 * m - z - 12, h: u - 12 };
            x0 = m; y0 = m + u;
        } else {
            const w = basik ? Math.max(132, Math.min(196, E * 0.21)) : Math.max(196, Math.min(330, E * 0.2), Math.min(440, E * 0.165)), k = basik ? Math.max(126, Math.min(150, Y * 0.44)) : Math.max(168, Math.min(226, Y * 0.27), Math.min(300, Y * 0.22));
            kart = { x: m, y: basik ? 8 : Math.max(14, Y * 0.03), w, h: k };
            const h = Math.min(w * 1.22, Y - kart.y - k - 22); sef = { x: m, y: Y - h - (basik ? 4 : 14), w, h };
            x0 = m + w + (basik ? 8 : 18); y0 = basik ? 4 : Math.min(64, Y * 0.08);
        }
        const W = E - x0 - m, alt = Y - (dik ? m + 6 : basik ? 6 : 16), bosluk = basik ? 8 : dik ? 20 : 24, R = alt - y0 - levha - bosluk;      // iki sıraya kalan yükseklik
        const Q = T.ogeler.filter((o) => !o.hazir).map((o) => kutu(T, o, false)), nT = Q.length, S = Array.from({ length: T.n }, (_, i) => kutu(T, T.ogeler.find((o) => o.sira === i), true));
        const enUst = E > 1700 ? 4.2 : 3.4;                              // çok geniş ekranda da nesne devleşmesin
        let s, t, sat = 1, Hs, Ht;
        if (AYNI[T.tur]) {
            s = t = Math.min(olcekBul(S.map((k) => k.w), W, Math.min(R / 200, enUst), enAz, ara), olcekBul(Q.map((k) => k.w), W, Math.min(R / 200, enUst), enAz, ara));
            Hs = Ht = 100 * s;
        } else {
            s = olcekBul(S.map((k) => k.w), W, Math.min(R * (T.tur === 'olay' ? 0.5 : 0.47) / 100, enUst), enAz, ara); Hs = 100 * s;
            const e = Q[0].w, G = R - Hs, tek = Math.min((W - ara * (nT - 1)) / nT / e, G / 100, enUst), k2 = Math.ceil(nT / 2), cift = Math.min((W - ara * (k2 - 1)) / k2 / e, (G - ara) / 200, enUst);
            sat = cift > tek * 1.12 ? 2 : 1; t = Math.min(sat === 2 ? cift : tek, Math.max(s * 1.6, enAz / 60)); Ht = 100 * t * sat + (sat - 1) * ara;
        }
        const pay = Math.max(0, R - Hs - Ht), yb = y0 + pay * (dik ? 0.42 : 0.4) + Hs, tb = yb + levha + bosluk + pay * 0.32 + Ht;      // yb: yerlerin, tb: tepsinin taban çizgisi
        const acik = W * (T.tur === 'uzun' ? 0.15 : 0.09);               // öğelerin arası en çok bu kadar açılır; ince uzunlar daha geniş dizilir
        const yuvalar = diz(S.map((k) => k.w), s, x0, W, enAz, ara, acik).map((q, i) => ({ x: q.x, w: q.w, y: yb, bw: S[i].w * s, bh: S[i].h * s }));
        const dizi = [];
        for (let r = 0, i = 0; r < sat; r++) {
            const n = sat === 1 ? nT : r ? nT - Math.ceil(nT / 2) : Math.ceil(nT / 2), D = diz(Q.slice(i, i + n).map((k) => k.w), t, x0, W, enAz, ara, acik);
            D.forEach((q, j) => { const k = Q[i + j]; dizi.push({ x: q.x, w: q.w, y: tb - (sat - 1 - r) * (100 * t + ara), bw: k.w * t, bh: k.h * t }); }); i += n;
        }
        const tepsi = T.ogeler.map((o) => (o.hazir ? { hazir: true, x: yuvalar[0].x, y: yb, w: yuvalar[0].w, bw: Q[0].w * t, bh: Q[0].h * t } : dizi.shift()));      // yerinde gelen öğe tepside yer tutmaz
        const yol = { ust: Math.round(yb - Math.max(20, Math.min(64, Hs * 0.24))), alt: Math.round(yb + levha + (basik ? 2 : 8)) };
        return { dik, basik, dar, enAz, kart, sef, levha, s, t, sat, Hs, yb, yuvalar, tepsi, yol, x0, W, y0 };
    }
    /** Bırakılan öğenin ortası (cx) ve tabanı (cy) hangi boş yerin üstünde: pay kadar dışarısı da sayılır, birden çoksa en yakını. */
    function hedefBul(T, L, cx, cy, pay) {
        let en = -1, d = Infinity;
        L.yuvalar.forEach((q, i) => {
            if (T.yuva[i] !== null) return;
            const dx = Math.max(0, Math.abs(cx - q.x) - q.w / 2), dy = Math.max(0, q.y - L.Hs - cy, cy - q.y - L.levha), u = Math.hypot(dx, dy), k = u * 1000 + Math.abs(cx - q.x);
            if (u <= pay && k < d) { d = k; en = i; }
        });
        return en;
    }

    return { TUR, KAT, NESNE, HAYVAN, UZUN, OLAY, BOLUMLER, ORAN, BOYLAR, RAKAM, rastgele, bolum, metin, dene, yardim, yildiz, sonuc, bitti, bosYer, kutu, yerlesim, hedefBul };
});
