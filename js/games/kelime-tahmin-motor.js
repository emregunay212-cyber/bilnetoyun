/* ============================================
   KELİME TAHMİN · KURAL (DOM'suz; node tests/kelime-tahmin-motor.mjs)
   --------------------------------------------
   Çevrim içi maçın kuralı js/multiplayer.js'tedir. Burada "Zıp'la oyna" (tek kişilik altı bölüm), kayıt ve söz kuralları var.
   Bölüm = 2 kelime, kelimeye 8 hak. İkisini bölümün `uc` sayısı kadar tahminde (toplam) bulan 3, ikisini bulan 2, birini bulan 1 yıldız alır.
   Sözcükler js/sozcuk-bankasi.js'ten, işaretler js/harf-ipucu.js'ten gelir (bu dosyadan önce yüklenirler).
   ============================================ */
/* global module, require */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(require('../sozcuk-bankasi'), require('../harf-ipucu'));
    else kok.KelimeTahminMotor = kur(kok.SozcukBankasi, kok.HarfIpucu);
})(typeof self !== 'undefined' ? self : this, function (Banka, Ipucu) {
    'use strict';

    const ANAHTAR = 'kelimetahmin_stats';
    const HAK = 8, EN_COK_CICEK = 24;
    /* harf: kelimenin boyu · konu: konunun kaç yanlış tahminden sonra yazılacağı (0 = baştan) · sakla: çocuk da kelime saklar
       uc: iki kelimede en çok bu kadar tahmin üç yıldız. Dört ve altı harfli kelime az, konu da çıkınca kolay bulunur: son bölümlerde sayı düşer ki zorluk artsın */
    const BOLUMLER = [
        { harf: 4, konu: 0, sakla: false, uc: 10 },
        { harf: 5, konu: 0, sakla: true, uc: 10 },
        { harf: 5, konu: 2, sakla: true, uc: 10 },
        { harf: 4, konu: 4, sakla: true, uc: 10 },
        { harf: 5, konu: 4, sakla: true, uc: 9 },
        { harf: 6, konu: 6, sakla: true, uc: 7 },
    ];

    const sec = (L, rast) => L[Math.floor(rast() * L.length)];

    /* ---- kelime seçimi ---- */
    /** Örnek tahmin: üç işareti de gösteren bir kelime (ilk kelimede Zıp eker). Yoksa null */
    function ornekTahmin(gizli, rast) {
        const L = Banka.liste({ harf: gizli.length }).filter((r) => r.duz !== gizli && new Set(r.duz).size === gizli.length && new Set(Ipucu.degerlendir(r.duz, gizli)).size === 3);
        // Harfler ayrı: aynı harfin biri çiçek, öteki boş kalınca "bu harf yok" sözü kafa karıştırır. Üç işaretten biri yeter: yarısını açan örnek kelimeyi bitirir
        const az = L.filter((r) => Ipucu.degerlendir(r.duz, gizli).filter((d) => d !== 'yok').length === 2);
        return L.length ? sec(az.length ? az : L, rast || Math.random).duz : null;
    }

    /** Bölümün sıradaki kelimesi (banka satırı). haric: bu oturumda çıkanlar; konu: bölümün önceki kelimesinin konusu; ilk: çocuğun ilk kelimesi */
    function kelimeSec(b, { haric = [], konu = null, ilk = false, rast = Math.random } = {}) {
        const hepsi = Banka.liste({ harf: BOLUMLER[b].harf }), cikan = new Set(haric);
        if (ilk) {
            const L = hepsi.filter((r) => r.konu === 'Hayvan' && ornekTahmin(r.duz));
            if (L.length) return sec(L, rast);
        }
        for (const uyar of [(r) => !cikan.has(r.duz) && r.konu !== konu, (r) => !cikan.has(r.duz), () => true]) {
            const L = hepsi.filter(uyar);
            if (L.length) return sec(L, rast);
        }
        return null;
    }
    const konuAcik = (b, yanlis) => yanlis >= BOLUMLER[b].konu;

    /** Zıp'ın tahmini: gördüğü işaretlere uyan bir kelime. gecmis: [{ tahmin, sonuc }] */
    function zipTahmin(gecmis, harf, rast) {
        const denenen = new Set(gecmis.map((g) => g.tahmin)), L = Banka.liste({ harf }).filter((r) => !denenen.has(r.duz));
        const uyan = L.filter((r) => gecmis.every((g) => Ipucu.degerlendir(g.tahmin, r.duz).join() === g.sonuc.join()));
        const S = uyan.length ? uyan : L;
        return S.length ? sec(S, rast || Math.random).duz : null;
    }

    /* ---- çocuğun yazdığı ---- */
    /** Geniş liste yokken bile sözcük olamayacak diziler: ünlüsüz, ünsüzsüz, Ğ ile başlayan, aynı harf üst üste üç kez, dört ünsüz yan yana */
    const olasi = (w) => /[AEIİOÖUÜ]/.test(w) && /[^AEIİOÖUÜ]/.test(w) && !/^Ğ/.test(w) && !/(.)\1\1/.test(w) && !/[^AEIİOÖUÜ]{4}/.test(w);
    /** Tek kişilik tahmin sayılır mı: listede olmayan hak yemez */
    const tahminOlur = (w) => { const g = Banka.gecerliMi(w); return g === true || (g === null && olasi(w)); };
    /** Kelime saklanabilir mi: çevrim içinde de tek başına da yalnız temiz listeden */
    const saklanir = (w) => Banka.gosterilebilir(w) === true;

    /* ---- sözler ---- */
    const sirala = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' ve ' + L[L.length - 1]);
    /** "K yerinde. A var, yeri başka." Hiçbiri yoksa onu söyler */
    function soz(tahmin, sonuc) {
        const T = Array.from(tahmin), al = (d) => [...new Set(T.filter((h, i) => sonuc[i] === d))];
        const Y = al('yerinde'), B = al('baska').filter((h) => !Y.includes(h));
        if (T.length && sonuc.every((d) => d === 'yerinde')) return 'Buldun!';
        const C = [];
        if (Y.length) C.push(sirala(Y) + ' yerinde.');
        if (B.length) C.push(sirala(B) + ' var, yeri başka.');
        return C.length ? C.join(' ') : 'Bu harflerin hiçbiri yok.';
    }

    /* ---- yıldız ve kayıt ---- */
    const yildiz = (b, bulunan, toplam) => (bulunan >= 2 ? (toplam <= BOLUMLER[b].uc ? 3 : 2) : bulunan);

    const sayi = (v, en) => Math.min(Math.max(Math.floor(Number(v)) || 0, 0), en);
    /** Ham kayıt (metin, nesne, null, bozuk) → { yildiz:{b1:3}, enAz:{b1:7}, mac, gosterildi } */
    function kayitOku(ham) {
        let k = ham;
        if (typeof k === 'string') { try { k = JSON.parse(k); } catch (e) { k = null; } }
        if (!k || typeof k !== 'object') k = {};
        const K = { ...k, yildiz: {}, enAz: {}, mac: sayi(k.mac, 9999), gosterildi: k.gosterildi ? 1 : 0 };
        BOLUMLER.forEach((_, b) => {
            const a = 'b' + (b + 1), y = sayi(k.yildiz && k.yildiz[a], 3), n = sayi(k.enAz && k.enAz[a], HAK * 2);
            if (y) K.yildiz[a] = y;
            if (n >= 2) K.enAz[a] = n;
        });
        return K;
    }
    /** Bölümün o anki hâli kayda işlenir; hiçbir şey düşmez. bulunan: bulunan kelime, toplam: iki kelimedeki tahmin sayısı */
    function kayitIsle(kayit, b, bulunan, toplam) {
        const K = kayitOku(kayit), a = 'b' + (b + 1), y = yildiz(b, bulunan, toplam);
        if (y > (K.yildiz[a] || 0)) K.yildiz[a] = y;
        if (bulunan >= 2 && (!K.enAz[a] || toplam < K.enAz[a])) K.enAz[a] = toplam;
        return K;
    }
    /** Menüde ilk düğmenin açacağı bölüm: yıldızı olmayan ilki, yoksa üç yıldızı olmayan ilki, yoksa ilki */
    function siradaki(kayit) {
        const Y = BOLUMLER.map((_, b) => kayitOku(kayit).yildiz['b' + (b + 1)] || 0);
        for (const esik of [1, 3]) { const i = Y.findIndex((y) => y < esik); if (i >= 0) return i; }
        return 0;
    }

    return { ANAHTAR, HAK, EN_COK_CICEK, BOLUMLER, ornekTahmin, kelimeSec, konuAcik, zipTahmin, olasi, tahminOlur, saklanir, soz, yildiz, kayitOku, kayitIsle, siradaki };
});
