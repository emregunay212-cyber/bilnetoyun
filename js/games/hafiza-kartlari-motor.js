/* global module */
/* ============================================
   HAFIZA KARTLARI — kurallar ve yerleşim (js/games/hafiza-kartlari.js sahnesi bunu kullanır)
   --------------------------------------------
   DOM'suz: tarayıcıda window.HafizaMotor, Node'da require (tests/hafiza-kartlari-motor.mjs).
     const O = HafizaMotor.baslat(1);        // kapılar karışık dizilir
     O.kapilar[3]                            // { kim: 'tavsan', golge: false }
     O.ac(3)                                 // { sonuc: 'acildi' | 'es' | 'farkli' | 'yok', cift, kapanan, hata, yardim, bitti }
     O.kapat()                               // eşleşmeyen iki kapı kapanır
     O.yildiz()                              // 1-3
   Hata = DAHA ÖNCE GÖRÜLMÜŞ kapıyı unutmak. Şansla açılan kapı hata değildir; süre, can, kaybetme yok.
   ============================================ */
'use strict';

(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.HafizaMotor = kur();
})(typeof window !== 'undefined' ? window : this, function () {

    const HAYVAN = { tavsan: 'Tavşan', rakun: 'Rakun', panda: 'Panda', kaplumbaga: 'Kaplumbağa', kedi: 'Kedi', penguen: 'Penguen', kopek: 'Köpek', koala: 'Koala', kuzu: 'Kuzu', tilki: 'Tilki', ayi: 'Ayı', kurbaga: 'Kurbağa' };
    const ESYA = { semsiye: 'Şemsiye', roket: 'Roket', papatya: 'Papatya', mantar: 'Mantar', yumak: 'Yumak', kitap: 'Kitap', tren: 'Tren', hediye: 'Hediye', top: 'Top', balkabagi: 'Balkabağı' };
    // Birbirine benzeyen komşular: aynı hayvanın sade, bereli ve atkılı hâli
    const SOYLAR = ['kopek', 'ayi', 'penguen'];
    const EKLER = { bere: 'Bereli', atki: 'Atkılı' };
    const benzerleri = (s) => [s, s + '_bere', s + '_atki'];
    // Gölgesi tek bakışta tanınanlar (birbirine benzeyen gölge yok)
    const GOLGELI = ['tavsan', 'kaplumbaga', 'koala', 'tilki', 'kurbaga', 'kedi', 'semsiye', 'roket', 'papatya', 'mantar', 'tren', 'hediye'];
    // Küçük boyda aynı bölümde karışabilecekler: ikisi birlikte seçilmez
    const KARISAN = [['rakun', 'koala'], ['kuzu', 'panda']];

    function ad(kim) {
        if (HAYVAN[kim] || ESYA[kim]) return HAYVAN[kim] || ESYA[kim];
        const [soy, ek] = kim.split('_');
        return EKLER[ek] + ' ' + HAYVAN[soy].toLocaleLowerCase('tr');
    }

    // ogret: ilk çiftte el, açılan kapının ikizini gösterir (yeni kural yazısız anlaşılsın)
    const BOLUMLER = [
        { cift: 2, hayvan: 2, ogret: true },
        { cift: 3, hayvan: 3 },
        { cift: 4, hayvan: 4 },
        { cift: 5, hayvan: 3, esya: 2 },
        { cift: 6, hayvan: 3, esya: 3 },
        { cift: 6, benzer: 6, soy: 2, ogret: true },
        { cift: 8, benzer: 8, soy: 3 },
        { cift: 8, golge: 8, ogret: true },
        { cift: 10, hayvan: 4, esya: 3, benzer: 3, soy: 1 },
        { cift: 12, hayvan: 3, esya: 3, benzer: 3, soy: 1, golge: 3 },
    ];

    const karistir = (L, r) => { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    // Bölümün çiftleri: [{ kim, golge }]
    function ciftler(B, r) {
        const cik = [], dolu = new Set();
        const al = (havuz, n, golge) => {
            for (const kim of karistir(havuz, r)) {
                if (n <= 0) break;
                if (dolu.has(kim) || (!golge && KARISAN.some((k) => k.includes(kim) && dolu.has(k[k[0] === kim ? 1 : 0])))) continue;
                dolu.add(kim); cik.push({ kim, golge: !!golge }); n--;
            }
            if (n > 0) throw new Error('havuz yetmedi');
        };
        const soylar = karistir(SOYLAR, r).slice(0, B.soy || 0);
        if (B.benzer) al(soylar.flatMap(benzerleri), B.benzer);
        soylar.forEach((s) => dolu.add(s));
        if (B.golge) {
            const h = Math.ceil(B.golge * 0.6);              // gölgelerin çoğu hayvan
            al(GOLGELI.filter((k) => HAYVAN[k]), h, true);
            al(GOLGELI.filter((k) => ESYA[k]), B.golge - h, true);
        }
        if (B.hayvan) al(Object.keys(HAYVAN), B.hayvan);
        if (B.esya) al(Object.keys(ESYA), B.esya);
        return cik;
    }

    function baslat(bolum, r) {
        r = r || Math.random;
        const B = BOLUMLER[bolum - 1], C = ciftler(B, r);
        const L = C.flatMap((c, n) => [{ kim: c.kim, golge: false, cift: n }, { kim: c.kim, golge: c.golge, cift: n }]);
        // İlk bölümlerde ikizler yan yana ya da çapraz fark etmez; yalnız bütün çiftlerin sırayla bitişik düşmesi engellenir
        let kapilar = karistir(L, r);
        for (let t = 0; t < 20 && B.cift > 2 && kapilar.every((k, i) => i % 2 || k.cift === kapilar[i + 1].cift); t++) kapilar = karistir(L, r);
        const gorulen = new Set(), bulundu = new Set();
        let acik = [], ardarda = 0, turGoruldu = [];
        const ikiz = (i) => kapilar.findIndex((k, j) => j !== i && k.cift === kapilar[i].cift);
        const O = {
            B, kapilar, hata: 0, tur: 0,
            get acik() { return [...acik]; },
            get bulunan() { return bulundu.size / 2; },
            bulunduMu: (i) => bulundu.has(i),
            goruldu: (i) => gorulen.has(i),
            ikiz,
            bitti: () => bulundu.size === kapilar.length,
            // Eşleşmeyen iki kapı kapanır; kapananları verir
            kapat() { if (acik.length < 2) return []; const k = acik; acik = []; return k; },
            ac(i) {
                if (!kapilar[i] || bulundu.has(i) || acik.includes(i)) return { sonuc: 'yok' };
                const kapanan = O.kapat();
                acik.push(i);
                if (acik.length === 1) {
                    turGoruldu = [gorulen.has(i), gorulen.has(ikiz(i))];
                    gorulen.add(i);
                    // Yardım: öğreten bölümün ilk çiftinde ya da üst üste iki unutmadan sonra, ikizi daha önce görüldüyse
                    const ogret = !!B.ogret && !bulundu.size && O.tur === 0;
                    return { sonuc: 'acildi', kapi: i, kapanan, ogret, yardim: ogret || (ardarda >= 2 && turGoruldu[1]) ? ikiz(i) : -1 };
                }
                const [a, b] = acik;
                O.tur++;
                if (kapilar[a].cift === kapilar[b].cift) {
                    acik = []; ardarda = 0;
                    bulundu.add(a); bulundu.add(b);
                    gorulen.add(b);
                    return { sonuc: 'es', cift: [a, b], kapanan, bitti: O.bitti() };
                }
                const hata = turGoruldu[1] || gorulen.has(b);
                gorulen.add(b);
                if (hata) { O.hata++; ardarda++; }
                return { sonuc: 'farkli', cift: [a, b], kapanan, hata };
            },
            yildiz: () => yildiz(O.hata, B.cift),
        };
        return O;
    }

    // Kusursuz hafıza 0 hata yapar. Birkaç unutma üç yıldızı bozmaz; çift sayısı arttıkça pay büyür.
    const PAY3 = 0.25, PAY2 = 1.2;
    function yildiz(hata, cift) { return hata <= Math.max(cift > 2 ? 1 : 0, Math.floor(cift * PAY3)) ? 3 : hata <= Math.round(cift * PAY2) ? 2 : 1; }

    const gozatSure = (cift) => Math.min(3000, 1300 + 145 * cift);

    // ------------------------------------------------------------ yerleşim
    const ORAN = 100 / 88;                                   // kapı takımının boyu / eni

    // n kapı, w × h alana: en büyük kapı. %10'dan az fark varsa alanın biçimine benzeyen ve tam dikdörtgen olan dizi seçilir;
    // artan kapılar ortadaki sıralara gider.
    function dizilim(n, w, h, ara, ust) {
        const aday = [];
        for (let s = 1; s <= n; s++) {
            const k = Math.ceil(n / s);
            if (s > 1 && Math.ceil(n / (s - 1)) === k) continue;
            aday.push({ s, k, b: Math.min((w - ara * (k - 1)) / k, (h - ara * (s - 1)) / s / ORAN, ust), tam: n % s === 0 });
        }
        const en = Math.max(...aday.map((a) => a.b));
        const puan = (a) => a.b / en - 0.12 * Math.abs(Math.log(a.k / (a.s * ORAN) / (w / h))) - (a.tam ? 0 : 0.04) - (a.s === 1 ? 0.2 : 0);
        const iyi = aday.filter((a) => a.b >= en * 0.9).sort((x, y) => puan(y) - puan(x));
        const { s, b } = iyi[0], taban = Math.floor(n / s), fazla = n - taban * s;
        const orta = [...Array(s).keys()].sort((x, y) => Math.abs(x - (s - 1) / 2) - Math.abs(y - (s - 1) / 2) || x - y).slice(0, fazla);
        const satir = [...Array(s).keys()].map((i) => taban + (orta.includes(i) ? 1 : 0));
        return { b: Math.floor(b * 10) / 10, satir, k: Math.max(...satir) };
    }

    // Bütün sahne: baykuş, balon, fenerler, gövde, kapılar. sol/sag: çentik payı.
    function yerlesim(W, H, n, sol, sag) {
        sol = sol || 0; sag = sag || 0;
        const cift = n / 2, basik = H < 430 && W > H * 1.25, dik = !basik && W / H < 1.05;
        const Y = { bicim: basik ? 'basik' : dik ? 'dik' : 'yan', W, H, soz: null };
        let A, D, ara;                                       // kapı alanı, dizilim, aralık
        const kutu = (x, y, w, h) => ({ x, y, w, h });
        if (dik) {
            const o = Y.o = Math.max(1, Math.min(1.9, W / 430));
            const dar = W < 380, fen = Math.round(Math.min(H * 0.075, 44 * o));
            ara = Math.round((n > 16 ? 5 : n > 8 ? 9 : 14) * o);
            const yan = Math.round((n > 16 ? 7 : 16) * o), en = W - sol - sag - yan * 2;
            const dene = (ust, alt) => { A = kutu(sol + yan, ust, en, H - ust - alt); D = dizilim(n, A.w, A.h, ara, 250 * o); };
            // Baykuşun şeridi, kapıları küçültmediği sürece büyür
            let bant = Math.round((dar ? 62 : 74) * o);
            const alt = 8 + Math.round(H * 0.012), dar0 = bant;
            dene(fen + bant + 8, alt);
            for (const k of [1.8, 1.6, 1.45, 1.3, 1.15]) {
                const b0 = D.b, D0 = D, A0 = A;
                bant = Math.round(dar0 * k);
                dene(fen + bant + 8, alt);
                if (D.b >= b0 * 0.99) break;
                bant = dar0; D = D0; A = A0;
            }
            Y.fener = { ...kutu(sol + 8, 0, W - sol - sag - 16, fen), kol: cift };
            Y.baykus = kutu(sol + 6, fen - 6, Math.round(bant * 1.02), bant + 8);
            Y.soz = kutu(sol + Y.baykus.w + 12, fen + 2, W - sol - sag - Y.baykus.w - 20, bant - 6);
            if (D.b < 60) {                                  // kısa ekran, çok kapı: balon gider, baykuş ile fenerler tek şeritte
                const s = 50;
                ara = 4;
                dene(s + 2, 4);
                Y.soz = null;
                Y.baykus = kutu(sol + 3, 1, 48, s);
                Y.fener = { ...kutu(sol + 56, 4, W - sol - sag - 62, s - 14), kol: cift };
            }
        } else if (basik) {
            Y.o = 1;
            ara = n > 16 ? 6 : 9;
            const kolEn = Math.max(58, Math.min(190, W * 0.2)), dene = (kol, pay) => { A = kutu(sol + kol + pay, 6, W - sol - sag - kol - pay * 2, H - 14); D = dizilim(n, A.w, A.h, ara, 150); };
            let kol = Math.round(kolEn);
            dene(kol, 20);
            if (D.b < 66) { ara = 4; kol = Math.round(Math.max(56, W * 0.1)); dene(kol, 6); }
            const sozVar = kol >= 104 && H >= 250, kf = Math.min(cift, sozVar ? 6 : kol >= 104 ? 6 : 3), sf = Math.ceil(cift / kf);
            const fb = Math.min(26, (kol - 8) / kf), fy = sf * fb * 1.4;
            Y.fener = { ...kutu(sol + 4 + (kol - 8 - fb * kf) / 2, 6, fb * kf, fy), kol: kf };
            const bay = Math.min(kol - 2, H - fy - (sozVar ? 66 : 0) - 26);
            Y.soz = sozVar ? kutu(sol + 4, fy + 10, kol - 4, 60) : null;
            Y.baykus = kutu(sol + (kol - bay * 0.92) / 2, H - bay - 14, bay * 0.92, bay);
        } else {
            const o = Y.o = Math.max(0.82, Math.min(1.9, H / 712));
            const kol = Math.max(200 * Math.min(1, o), Math.min(W * 0.2, 330 * o)), ust = Math.round(H * 0.135), pay = Math.round(58 * o);
            ara = Math.round((n > 16 ? 12 : 18) * o);
            const alan = (w) => { A = kutu(0, ust, w, H - ust - Math.round(26 * o)); D = dizilim(n, A.w, A.h, ara, 262 * o); };
            alan(W - sol - sag - kol - pay * 2 - 10 * o);
            const dw = D.k * D.b + (D.k - 1) * ara, tw = dw + pay * 2;
            // Ağaç, yer varsa ekranın ortasında; çok kapıda sağa kayar, baykuşun sütunu açık kalır
            const cx = Math.min(Math.max(W / 2, sol + kol + tw / 2), W - sag - tw / 2 - 8 * o);
            A.x = cx - A.w / 2;
            const solBos = cx - tw / 2;
            const bw = Math.min(236 * o, solBos * 0.86);
            Y.baykus = kutu(sol + Math.max(6, (solBos - sol - bw) / 2), H * 0.60 - bw * 0.62, bw, bw * 1.094);
            const sw = Math.min(264 * o, solBos - sol - 12), sh = Math.min(136 * o, sw / 1.55, Y.baykus.y - H * 0.13);
            Y.soz = kutu(sol + Math.max(6, (solBos - sol - sw) / 2), Y.baykus.y - sh - 8 * o, sw, sh);
            const fw = Math.min(dw, cift * 74 * o);
            Y.fener = { ...kutu(cx - fw / 2, H * 0.02, fw, H * 0.105), kol: cift };
        }
        const db = D.b, dy = db * ORAN, sayi = D.satir.length, boy = sayi * dy + (sayi - 1) * ara, y0 = A.y + (A.h - boy) / 2;
        // Artan yer aralıklara da dağılır: kapılar ağaca yayılır
        const dikAra = ara + Math.min(ara * 1.1, Math.max(0, A.h - boy) / (sayi + 1)), yb = sayi * dy + (sayi - 1) * dikAra, yy = sayi > 1 ? A.y + (A.h - yb) / 2 : y0;
        const yatAra = ara + Math.min(ara * 1.1, Math.max(0, A.w - (D.k * db + (D.k - 1) * ara)) / (D.k + 1));
        Y.kapi = { b: db, h: dy, k: D.k, satir: D.satir };
        Y.kapilar = [];
        D.satir.forEach((m, s) => {
            const w = m * db + (m - 1) * yatAra;
            for (let i = 0; i < m; i++) Y.kapilar.push({ x: A.x + A.w / 2 - w / 2 + i * (db + yatAra), y: yy + s * (dy + dikAra) });
        });
        const x0 = Math.min(...Y.kapilar.map((p) => p.x)), x1 = Math.max(...Y.kapilar.map((p) => p.x)) + db, gp = dik ? Math.max(20, W * 0.06) : basik ? 34 : 58 * Y.o;
        Y.govde = { x: x0 - gp, w: x1 - x0 + gp * 2 };
        if (dik && Y.govde.w < W * 0.9) { const w = W * 0.9; Y.govde = { x: (x0 + x1) / 2 - w / 2, w }; }
        return Y;
    }

    return { HAYVAN, ESYA, SOYLAR, GOLGELI, BOLUMLER, ORAN, ad, baslat, yildiz, gozatSure, dizilim, yerlesim };
});
