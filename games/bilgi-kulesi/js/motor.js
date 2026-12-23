/* ============================================
   Bilgi Kulesi motoru — kurallar, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Kule 12 kattır (12 saat). Doğru yanıt bir kat çıkarır; yanlışta şemsiyeyle son balkona (3, 6, 9 ya da yer) inilir.
   Tırmanış:  T = Motor.kur(S, can, { rnd, sorular, yer })      S: kayıt (Motor.kayit), can: 1-7 (8: büyük çan, karışık), yer: S.yerler[can] verilirse o balkondan
              Motor.yanitla(T, i)  → { tip: 'dogru'|'yanlis'|'tutuldu'|'yok', once, kat, balkon, geri, bitti: null|'can'|'semsiye' }
              Motor.ileri(T)       → sıradaki soru (doğru ya da yanlış yanıttan sonra)
              Motor.surdur(T)      → şemsiyeler bitince kaldığı balkondan, yenilenmiş hâlde
              Motor.esinti(T) → kapanan iki şık · Motor.baykus(T) → true · Motor.halat(T) → true (yoksa null / false)
              Motor.yildiz(T)      → 1-3
   Kayıt:     Motor.kayit(ham, gun) · Motor.yerYaz(S, T) · Motor.kazan(S, T, gun) → { puan, yeniYildiz, yildiz } · Motor.acik(S, c) · Motor.siradaki(S)
   ============================================ */
/* global module, BKSorular */
(function (kok, sorular) {
    'use strict';

    const KAT = 12, SEMSIYE = 5, GOR_SINIR = 160, YAN_SINIR = 12, GUNLUK_TEKRAR = 3;
    // b: üçer katlık dört dilimin soru basamağı
    const CANLAR = [
        { no: 1, ad: 'Do', hz: 523.25, b: [1, 1, 1, 2] },
        { no: 2, ad: 'Re', hz: 587.33, b: [1, 1, 2, 2] },
        { no: 3, ad: 'Mi', hz: 659.25, b: [1, 2, 2, 2] },
        { no: 4, ad: 'Fa', hz: 698.46, b: [1, 2, 2, 3] },
        { no: 5, ad: 'Sol', hz: 783.99, b: [2, 2, 3, 3] },
        { no: 6, ad: 'La', hz: 880.00, b: [2, 3, 3, 4] },
        { no: 7, ad: 'Si', hz: 987.77, b: [2, 3, 4, 4] },
    ];
    // Yedi çandan sonra açılır ve bitmez: her soru 2-4. basamaktan rastgele. Kalın Do.
    const BUYUK = { no: 8, ad: 'Büyük', hz: 261.63, b: [2, 3, 3, 4] }, HEPSI = CANLAR.concat(BUYUK);
    const ESKI_PUAN = [50, 100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600, 51200, 102400];      // `best` alanı bu tabloyla yazılır
    const YARDIMLAR = ['esinti', 'baykus', 'halat'];

    const karistir = (dizi, rnd) => {
        const a = dizi.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    };
    const basamak = (c, kat, rnd) => (c === BUYUK.no && rnd ? 2 + Math.floor(rnd() * 3) : HEPSI[c - 1].b[Math.min(3, Math.floor(kat / 3))]);      // kat: şu an durulan; sıradaki katın sorusu
    const enYakinBalkon = (kat) => Math.min(9, Math.floor(kat / 3) * 3);

    /* ── Soru seçimi ── */
    function sec(T, yasakDers) {
        const S = T.S, b = basamak(T.c, T.kat, T.rnd), taze = T.sorular.filter((q) => q.b === b && !T.sorulan.includes(q.id));
        const kosullar = [
            (q) => !T.dilim.includes(q.d) && q.d !== yasakDers && (T.ders[q.d] || 0) < 3,
            (q) => !T.dilim.includes(q.d) && q.d !== yasakDers,
            (q) => q.d !== yasakDers,
            () => true,
        ];
        for (const k of kosullar) {
            const aday = taze.filter(k);
            if (!aday.length) continue;
            const bekleyen = T.yanSay < 2 ? aday.filter((q) => S.yan.includes(q.id)) : [];
            if (bekleyen.length) { T.yanSay++; return bekleyen[Math.floor(T.rnd() * bekleyen.length)]; }
            const yeni = aday.filter((q) => !S.gor.includes(q.id));
            if (yeni.length) return yeni[Math.floor(T.rnd() * yeni.length)];
            return aday.reduce((x, q) => (S.gor.indexOf(q.id) < S.gor.indexOf(x.id) ? q : x));
        }
        T.sorulan = [];                                     // basamağın bütün soruları bu tırmanışta soruldu: baştan
        return sec(T, yasakDers);
    }

    function soruKur(T, q) {
        const son = T.yerler, yasak = son.length > 1 && son[son.length - 1] === son[son.length - 2] ? son[son.length - 1] : -1;
        const olur = [0, 1, 2, 3].filter((i) => i !== yasak), dogru = olur[Math.floor(T.rnd() * olur.length)];
        const siklar = karistir(q.o.slice(1), T.rnd);
        siklar.splice(dogru, 0, q.o[0]);
        son.push(dogru);
        T.sorulan.push(q.id);
        T.soru = { id: q.id, b: q.b, d: q.d, s: q.s, n: q.n, siklar, dogru, kapali: [] };
        T.durum = 'soru';
        return T.soru;
    }
    const ileri = (T) => soruKur(T, sec(T));

    function kur(S, c, ayar) {
        const a = ayar || {}, y = a.yer;
        S.sonCan = c;
        const T = {
            S, c, rnd: a.rnd || Math.random, sorular: a.sorular || sorular.SORULAR,
            kat: 0, balkon: 0, enUst: 0, yanlis: 0, dogruSay: 0, semsiye: SEMSIYE, surdu: false,
            yardim: { esinti: 1, baykus: 1, halat: c >= 2 ? 1 : 0 }, cikilan: [], halatli: false,
            sorulan: [], yerler: [], dilim: [], ders: {}, yanSay: 0, soru: null, durum: 'soru',
        };
        if (y) {
            T.kat = T.balkon = T.enUst = y.b;
            T.yanlis = y.y;
            T.semsiye = y.s;
            T.surdu = !!y.d;
            T.cikilan = [3, 6, 9].filter((b) => b <= y.b);
            YARDIMLAR.forEach((ad, i) => { T.yardim[ad] = y.k[i]; });
        }
        ileri(T);
        return T;
    }

    /* ── Yanıt ── */
    function gorulduYaz(S, id) {
        S.gor = S.gor.filter((x) => x !== id);
        S.gor.push(id);
        if (S.gor.length > GOR_SINIR) S.gor = S.gor.slice(-GOR_SINIR);
    }

    function yanitla(T, i) {
        const q = T.soru, once = T.kat;
        if (T.durum !== 'soru' || !(i >= 0 && i < 4) || q.kapali.includes(i)) return { tip: 'yok' };
        if (i !== q.dogru && T.halatli) {                   // halat ilk yanlışı tutar: kat, şemsiye, yıldız değişmez
            T.halatli = false;
            q.kapali.push(i);
            return { tip: 'tutuldu', once, kat: T.kat, balkon: false, geri: null, bitti: null };
        }
        T.halatli = false;
        gorulduYaz(T.S, q.id);
        if (i === q.dogru) {
            T.S.yan = T.S.yan.filter((x) => x !== q.id);
            T.kat++;
            T.dogruSay++;
            T.enUst = Math.max(T.enUst, T.kat);
            T.dilim.push(q.d);
            if (T.yanlis === 0) T.ders[q.d] = (T.ders[q.d] || 0) + 1;
            const balkon = T.kat % 3 === 0 && T.kat < KAT;
            let geri = null;
            if (T.kat % 3 === 0) T.dilim = [];
            if (balkon) {
                T.balkon = T.kat;
                if (!T.cikilan.includes(T.kat)) {           // balkona ilk çıkış: kullanılmış bir yardım geri gelir
                    T.cikilan.push(T.kat);
                    geri = YARDIMLAR.find((ad) => T.yardim[ad] === 0 && (ad !== 'halat' || T.c >= 2)) || null;
                    if (geri) T.yardim[geri] = 1;
                }
            }
            T.durum = T.kat >= KAT ? 'can' : 'gecis';
            return { tip: 'dogru', once, kat: T.kat, balkon, geri, bitti: T.kat >= KAT ? 'can' : null };
        }
        if (!T.S.yan.includes(q.id)) { T.S.yan.push(q.id); if (T.S.yan.length > YAN_SINIR) T.S.yan.shift(); }
        T.yanlis++;
        T.semsiye--;
        T.kat = T.balkon;
        T.dilim = [];
        T.durum = T.semsiye > 0 ? 'gecis' : 'semsiye';
        return { tip: 'yanlis', once, kat: T.kat, balkon: true, geri: null, bitti: T.semsiye > 0 ? null : 'semsiye' };
    }

    function surdur(T) {
        if (T.durum !== 'semsiye') return false;
        T.semsiye = SEMSIYE;
        T.surdu = true;
        T.yardim = { esinti: 1, baykus: 1, halat: T.c >= 2 ? 1 : 0 };
        ileri(T);
        return true;
    }

    /* ── Yardımlar ── */
    function esinti(T) {
        if (T.durum !== 'soru' || !T.yardim.esinti) return null;
        const acik = [0, 1, 2, 3].filter((i) => i !== T.soru.dogru && !T.soru.kapali.includes(i));
        if (acik.length < 2) return null;                   // geriye tek yanlış kaldıysa boşa gitmesin
        const kapanan = karistir(acik, T.rnd).slice(0, 2);
        T.yardim.esinti = 0;
        T.soru.kapali.push(...kapanan);
        return kapanan;
    }
    function baykus(T) {
        if (T.durum !== 'soru' || !T.yardim.baykus) return false;
        T.yardim.baykus = 0;
        T.yerler.pop();
        soruKur(T, sec(T, T.soru.d));                       // bırakılan soru görülmüş ya da bilinememiş sayılmaz
        return true;
    }
    function halat(T) {
        if (T.durum !== 'soru' || !T.yardim.halat || T.halatli || T.soru.kapali.length > 2) return false;
        T.yardim.halat = 0;
        T.halatli = true;
        return true;
    }

    const yildiz = (T) => (T.surdu ? 1 : T.yanlis <= 1 ? 3 : T.yanlis <= 3 ? 2 : 1);

    /* ── Kayıt ── */
    const sayi = (v) => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
    const kimlikler = (v, n) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-n) : []);
    function kayit(ham, gun) {
        const h = ham && typeof ham === 'object' ? ham : {}, S = Object.assign({}, h);
        for (const a of ['plays', 'best', 'peaks', 'triesToday']) S[a] = sayi(h[a]);
        S.day = typeof h.day === 'string' ? h.day : '';
        S.can = {};
        for (const c of HEPSI) { const y = sayi(h.can && h.can[c.no]); if (y) S.can[c.no] = Math.min(3, y); }
        S.gor = kimlikler(h.gor, GOR_SINIR);
        S.yan = kimlikler(h.yan, YAN_SINIR);
        S.acik = Math.max(sayi(h.acik), !h.can && S.peaks > 0 ? 3 : 1);       // eski kulede zirveye çıkmış çocuk: ilk üç çan açık
        // Yer çan başına: başka çana geçmek kaldığı balkonu silmez. İlk sürümün tek `yer` alanı kendi çanına taşınır
        const tek = h.yer && typeof h.yer === 'object' ? h.yer : {};
        S.yerler = {};
        for (const { no } of HEPSI) {
            const y = (h.yerler && h.yerler[no]) || (tek.c === no ? tek : null);
            if (y && acik(S, no) && [3, 6, 9].includes(y.b)) S.yerler[no] = { b: y.b, y: sayi(y.y), s: Math.min(SEMSIYE, sayi(y.s) || SEMSIYE), d: y.d ? 1 : 0, k: YARDIMLAR.map((ad, i) => (ad === 'halat' && no < 2 ? 0 : Array.isArray(y.k) ? +!!y.k[i] : 1)) };
        }
        S.sonCan = sayi(h.sonCan || tek.c);
        delete S.yer;
        if (gun && S.day !== gun) { S.day = gun; S.triesToday = 0; }
        return S;
    }
    function acik(S, c) { return c === BUYUK.no ? bitti(S) : Number.isInteger(c) && c >= 1 && c <= CANLAR.length && (c <= Math.max(1, S.acik || 1) || !!S.can[c - 1] || !!S.can[c]); }
    const bitti = (S) => CANLAR.every((c) => S.can[c.no]);
    /** Çalınmamış ilk çan; içlerinde yarıda kalan varsa önce o */
    function yeniCan(S) {
        const uyuyan = CANLAR.filter((c) => !S.can[c.no] && acik(S, c.no));
        return (uyuyan.find((c) => S.yerler[c.no]) || uyuyan[0] || BUYUK).no;
    }
    /** Menünün büyük düğmesi: son oynanan çan yarıda kaldıysa o, yoksa yeni çan */
    const siradaki = (S) => (S.yerler[S.sonCan] ? S.sonCan : yeniCan(S));
    /** c bittikten sonra kendiliğinden başlayan çan */
    const sonraki = (S, c) => (c < CANLAR.length && !S.can[c + 1] && acik(S, c + 1) ? c + 1 : yeniCan(S));
    // Yer balkona varınca yazılır: baştan başlayan çocuğun eski yeri de ilk balkona dek durur. Yalnız çan çalınca silinir (kazan)
    function yerYaz(S, T) {
        const s = T.durum === 'semsiye';
        if (T.balkon) S.yerler[T.c] = { b: T.balkon, y: T.yanlis, s: s ? SEMSIYE : T.semsiye, d: s || T.surdu ? 1 : 0, k: YARDIMLAR.map((ad) => (s ? +(ad !== 'halat' || T.c >= 2) : T.yardim[ad])) };
        S.best = Math.max(S.best, T.enUst ? ESKI_PUAN[T.enUst - 1] : 0);
    }
    function kazan(S, T, gun) {
        const y = yildiz(T), eski = S.can[T.c] || 0;
        let puan;
        if (!eski) puan = 150 + 50 * y;
        else if (y > eski) puan = 100 * (y - eski);
        else {
            if (S.day !== gun) { S.day = gun; S.triesToday = 0; }
            puan = S.triesToday < GUNLUK_TEKRAR ? 100 : 50;
            S.triesToday++;
        }
        S.can[T.c] = Math.max(eski, y);
        S.peaks++;
        S.best = Math.max(S.best, ESKI_PUAN[KAT - 1]);
        delete S.yerler[T.c];
        return { puan, yildiz: y, yeniYildiz: Math.max(0, y - eski), ilk: !eski };
    }

    /* ── Yazı ── */
    const YONELME = ['', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a', 'a', 'e', 'ye'];        // sayı okunuşuna göre: üçe, altıya, dokuza, on ikiye
    const saateKadar = (n) => `${n}’${YONELME[n]}`;

    const API = { KAT, SEMSIYE, CANLAR, BUYUK, HEPSI, YARDIMLAR, basamak, enYakinBalkon, kur, ileri, yanitla, surdur, esinti, baykus, halat, yildiz, kayit, acik, bitti, siradaki, sonraki, yerYaz, kazan, saateKadar };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    else kok.BKMotor = API;
})(typeof window !== 'undefined' ? window : globalThis, typeof module !== 'undefined' && module.exports ? module.require('./sorular.js') : BKSorular);
