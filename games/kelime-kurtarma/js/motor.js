/* ============================================
   Kelime Kurtarma motoru — kurallar, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Durak:   D = Motor.kur(rota, durak, { gorulen, rnd, yarim })
            Motor.bas(D, 'A')   → { tip: 'dogru'|'yanlis'|'yok', kutular: [i…], bitti: null|'kazandi'|'kaybetti' }
            Motor.ampul(D)      → açılan harf ya da null
            Motor.ileri(D)      → sıradaki kelimeye geçer; durak bittiyse false
            Motor.yildiz(D)     → 1-3 · Motor.eksikYildiz(D) → üçüncü yıldız için yapılacaklar
   Kayıt:   Motor.kayit(ham)    → eksik alanları tamamlanmış kayıt (eski kayıt bozulmaz)
            Motor.acik(S, i) · Motor.kaldigi(S) · Motor.durakBitti(S, i, yildiz)
   Durak numarası i: 0-17 (rota × 3 + durak). Kayıt anahtarı '1-1'…'6-3'.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const KELIME_SAYISI = 4, DURAK_SAYISI = 18, HARF_PUAN = 20, BALON_PUAN = 15, YANLIS_SINIR = 4;
    const HARFLER = { tr: 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ', en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' };
    // Karıştırılan harfler: çeldiriciler önce bunlardan seçilir
    const BENZER = {
        tr: ['Iİ', 'OÖ', 'UÜ', 'SŞ', 'CÇ', 'GĞ', 'BP', 'DT', 'MN', 'VF', 'KG', 'ZS', 'EA', 'ÇŞ'],
        en: ['CK', 'SZ', 'VW', 'BP', 'DT', 'MN', 'IE', 'OU', 'GJ', 'FV', 'AE', 'IY', 'QK', 'LR'],
    };
    // Rota i hangi rota bitince açılır (0 tabanlı). İngilizce (4) Türkçe yolunu kilitlemez.
    const ONCESI = [null, 0, 1, 2, 1, 3];
    const ESKI_TIER = { 1: [0], 2: [1, 2], 3: [4], 4: [3, 5] };

    const karistir = (dizi, rnd) => {
        const a = dizi.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    };

    function havuz(kelime, dil, celdirici, rnd, es) {        // es: harfleri çeldirici olmayacak öteki yanıt (kelimeler.js ESLER)
        const benzersiz = [...new Set(kelime)], var_ = new Set(benzersiz), cel = [], olmaz = es || '';
        const ekle = (h) => { if (cel.length < celdirici && !var_.has(h) && !olmaz.includes(h)) { var_.add(h); cel.push(h); } };
        for (const cift of karistir(BENZER[dil], rnd)) {
            for (const [a, b] of [[cift[0], cift[1]], [cift[1], cift[0]]]) if (kelime.includes(a)) ekle(b);
        }
        for (const h of karistir([...HARFLER[dil]], rnd)) if (h !== 'J' && h !== 'Q' && h !== 'X') ekle(h);   // ender harf boşa yer tutmasın
        for (const h of HARFLER[dil]) ekle(h);
        return karistir(benzersiz.concat(cel), rnd);
    }

    function kelimeSec(D) {
        const R = D.rota, bu = R.duraklar[D.durak], yeni = (k) => !D.gecen.includes(k.w);
        let aday = bu.filter((k) => yeni(k) && !D.gorulen.has(k.w));
        if (!aday.length) aday = bu.filter(yeni);
        if (!aday.length) aday = R.duraklar.flat().filter(yeni);       // çok kelime kaçtı: rotanın öteki duraklarından
        if (!aday.length) aday = bu.filter((k) => !D.kelime || k.w !== D.kelime.w);
        const k = aday[Math.floor(D.rnd() * aday.length)];
        D.kelime = k;
        D.gecen.push(k.w);
        D.gorulen.add(k.w);
        D.acik = new Set();
        D.basilan = new Set();
        D.acilan = null;                                               // ampulün açtığı harf
        D.balon = R.balon;
        D.havuz = havuz(k.w, R.dil, R.celdirici, D.rnd, k.es);
        D.durum = 'oyun';
    }

    function kur(rota, durak, ayar) {
        const a = ayar || {}, y = a.yarim;
        const D = {
            rota, durak, rnd: a.rnd || Math.random, gorulen: new Set(a.gorulen || []), gecen: [], no: 0,
            parasut: 0, yanlis: 0, ampul: 0, kelime: null, durum: 'oyun',
        };
        const taze = rota.duraklar[durak].filter((k) => !D.gorulen.has(k.w)).length;
        if (taze < KELIME_SAYISI) for (const k of rota.duraklar[durak]) D.gorulen.delete(k.w);      // öbek tükendi: baştan
        if (y && y.no > 0 && y.no < KELIME_SAYISI) Object.assign(D, { no: y.no, parasut: y.parasut || 0, yanlis: y.yanlis || 0, ampul: y.ampul || 0, gecen: (y.gecen || []).slice() });
        kelimeSec(D);
        return D;
    }
    const yarim = (D) => ({ no: D.no, parasut: D.parasut, yanlis: D.yanlis, ampul: D.ampul, gecen: D.durum === 'oyun' ? D.gecen.slice(0, -1) : D.gecen.slice() });

    const eksik = (D) => [...new Set(D.kelime.w)].filter((h) => !D.acik.has(h));

    function ac(D, h) {
        D.acik.add(h);
        const kutular = [...D.kelime.w].map((x, i) => (x === h ? i : -1)).filter((i) => i >= 0);
        if (!eksik(D).length) kazan(D);
        return kutular;
    }
    function bas(D, h) {
        if (D.durum !== 'oyun' || D.basilan.has(h) || !D.havuz.includes(h)) return { tip: 'yok', kutular: [], bitti: null };
        D.basilan.add(h);
        if (D.kelime.w.includes(h)) {
            const kutular = ac(D, h);
            return { tip: 'dogru', kutular, bitti: D.durum === 'kazandi' ? 'kazandi' : null };
        }
        D.balon--; D.yanlis++;
        if (D.balon <= 0) kaybet(D);
        return { tip: 'yanlis', kutular: [], bitti: D.durum === 'kaybetti' ? 'kaybetti' : null };
    }
    const ampulVar = (D) => D.durum === 'oyun' && !D.acilan && eksik(D).length > 1;      // son harfi çocuk bulur
    function ampul(D) {
        if (!ampulVar(D)) return null;
        const e = eksik(D), h = e[Math.floor(D.rnd() * e.length)];
        D.acilan = h; D.ampul++; D.basilan.add(h);
        ac(D, h);
        return h;
    }
    function kazan(D) {
        for (const h of D.kelime.w) D.acik.add(h);
        D.durum = 'kazandi'; D.no++;
    }
    function kaybet(D) {
        for (const h of D.kelime.w) D.acik.add(h);
        D.durum = 'kaybetti'; D.balon = 0; D.parasut++;                // yol geri gitmez, yalnız kelime değişir
    }
    const puan = (D) => D.kelime.w.length * HARF_PUAN + D.balon * BALON_PUAN;
    const bitti = (D) => D.no >= KELIME_SAYISI && D.durum !== 'oyun';
    function ileri(D) {
        if (bitti(D)) return false;
        kelimeSec(D);
        return true;
    }
    function yildiz(D) {
        if (!D.parasut && !D.ampul && D.yanlis <= YANLIS_SINIR) return 3;
        return D.parasut <= 1 ? 2 : 1;
    }
    const eksikYildiz = (D) => [D.ampul && 'ampulsüz', D.yanlis > YANLIS_SINIR && `en çok ${YANLIS_SINIR} yanlış`].filter(Boolean);      // paraşüt zaten 5+ yanlış demek

    /* ── Kayıt ── */
    const anahtar = (i) => `${Math.floor(i / 3) + 1}-${i % 3 + 1}`;
    const sayi = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
    function kayit(ham) {
        const h = ham && typeof ham === 'object' ? ham : {}, b = h.best || {};
        const S = Object.assign({}, h, { plays: sayi(h.plays), saved: sayi(h.saved), best: { ...b, 1: sayi(b[1]), 2: sayi(b[2]), 3: sayi(b[3]), 4: sayi(b[4]) } });
        S.durak = h.durak && typeof h.durak === 'object' ? { ...h.durak } : {};
        S.yavru = Array.isArray(h.yavru) ? h.yavru.slice() : [];
        S.gorulen = Array.isArray(h.gorulen) ? h.gorulen.slice() : [];
        S.yarim = h.yarim && typeof h.yarim === 'object' ? h.yarim : null;
        // Eski kayıt (durak alanı yokken yazılmış): oynadığı basamakların rotaları açık gelir. Bir kez hesaplanır,
        // yoksa yeni oyunda alınan ilk puan da rotaları açardı.
        S.eskiAcik = Array.isArray(h.eskiAcik) ? h.eskiAcik.slice() : (h.durak ? [] : [1, 2, 3, 4].filter((t) => S.best[t] > 0).flatMap((t) => ESKI_TIER[t]));
        return S;
    }
    const yildizi = (S, i) => sayi(S.durak[anahtar(i)]);
    function rotaAcik(S, r) {
        return r === 0 || S.eskiAcik.includes(r) || yildizi(S, ONCESI[r] * 3 + 2) > 0;
    }
    function acik(S, i) {
        return i % 3 === 0 ? rotaAcik(S, i / 3) || yildizi(S, i) > 0 : yildizi(S, i) > 0 || yildizi(S, i - 1) > 0;
    }
    function kaldigi(S) {
        const hepsi = [...Array(DURAK_SAYISI).keys()], ac_ = hepsi.filter((i) => acik(S, i));
        if (S.yarim && ac_.includes(S.yarim.i)) return S.yarim.i;
        const yeni = ac_.find((i) => !yildizi(S, i));
        if (yeni !== undefined) return yeni;
        return hepsi.reduce((m, i) => (yildizi(S, i) < yildizi(S, m) ? i : m), 0);    // hepsi bitti: en az yıldızlı durak
    }
    function durakBitti(S, i, y) {
        S.durak[anahtar(i)] = Math.max(yildizi(S, i), y);
        const yeni = !S.yavru.includes(i);
        if (yeni) S.yavru.push(i);
        S.yarim = null;
        return yeni;
    }
    const tamam = (S) => [...Array(DURAK_SAYISI).keys()].every((i) => yildizi(S, i) > 0);

    const API = {
        KELIME_SAYISI, DURAK_SAYISI, HARFLER, BENZER, YANLIS_SINIR, ONCESI,
        havuz, kur, yarim, bas, ampul, ampulVar, eksik, kazan, kaybet, puan, bitti, ileri, yildiz, eksikYildiz,
        anahtar, kayit, yildizi, rotaAcik, acik, kaldigi, durakBitti, tamam,
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    else kok.KKMotor = API;
})(typeof self !== 'undefined' ? self : this);
