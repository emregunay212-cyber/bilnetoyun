/* ============================================
   HARF TAHMİN (Işıklı Tabela) — kurallar. DOM yok, ağ yok: tests/harf-tahmin-motor.mjs tarayıcısız dener.
   --------------------------------------------
   Çevrim içi maçın kuralı js/multiplayer.js'tedir; burada tek kişilik altı dükkân ("Zıp'la oyna"), çocuğa söylenen
   sözler, sonuç yazısı ve kayıt vardır.

   m = kur(dukkan, { rnd, haric })     yeni maç: { dukkan, sira:'sen'|'zip', sen, zip, bitti, neden }
                                       taraf: { kelime, harfler:[], acik:[bool], yanlis, tamam }
   soyle(m, kim, harf)                 → { kim, harf, var, yerler, tamam, bitti } | null (sırası değil, söylenmiş, harf değil)
   zipHarfi(m, rnd)                    Zıp'ın söyleyeceği harf
   yildiz(m)                           tabela az yanlışla yandıysa 3, yandıysa 2, maç bittiyse 1
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur(kok);
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.HarfTahminMotor = M;
})(typeof self !== 'undefined' ? self : globalThis, function (kok) {
    'use strict';

    const UNLULER = 'AEIİOÖUÜ', HARFLER = Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');
    const HAK = 10, IP_EN_COK = 24;
    const unlu = (h) => UNLULER.includes(h) && h.length === 1;
    /** Ampullerin biçimi: ünlü yuvarlak (true), ünsüz köşeli */
    const kalip = (kelime) => Array.from(kelime).map(unlu);
    const ayri = (w) => new Set(Array.from(w)).size;
    const OZEL = /[ÇĞIÖŞÜ]/;

    /* Her dükkân bir şey öğretir. enCok: üç yıldızda en çok yanlış. usta: Zıp'ın doğru harfi bulma olasılığı (gittikçe iyi oynar) */
    const DUKKANLAR = [
        { ad: 'Fırın', usta: 0.30, enCok: 4, soz: 'Harf seç. Varsa yanar, yine sen seç.', uyar: (w) => w.length === 5 && ayri(w) < 5 && ayri(w) >= 3, ilk: 'ARABA' },
        { ad: 'Manav', usta: 0.36, enCok: 5, soz: 'Yuvarlak ampul ünlü, köşeli ampul ünsüz.', uyar: (w) => w.length === 4 && ayri(w) === 4 },
        { ad: 'Kitapçı', usta: 0.42, enCok: 5, soz: 'Önce ünlüleri dene. En sık A ve E geçer.', uyar: (w) => w.length === 5 && ayri(w) >= 4 && !OZEL.test(w) },
        { ad: 'Çiçekçi', usta: 0.46, enCok: 5, soz: 'Ç Ğ I Ö Ş Ü: en az biri burada!', uyar: (w) => (w.length === 4 || w.length === 5) && ayri(w) >= 4 && OZEL.test(w) },
        { ad: 'Oyuncakçı', usta: 0.50, enCok: 4, soz: 'Altı harfli bir kelime. K, R, N, T de sık geçer.', uyar: (w) => w.length === 6 && ayri(w) >= 5 },
        { ad: 'Sinema', usta: 0.55, enCok: 4, soz: 'En uzun tabela! Sık geçen harflerle başla.', uyar: (w) => (w.length === 7 || w.length === 8) && ayri(w) >= 5 },
    ];

    const banka = () => kok.SozcukBankasi;
    const havuzlar = new Map();
    /** Dükkânın sözcükleri (bankadaki yazımın düz hâli, ör. KAĞIT) */
    function havuz(d) {
        if (!havuzlar.has(d)) havuzlar.set(d, banka().liste({}).map((r) => r.duz).filter(DUKKANLAR[d].uyar));
        return havuzlar.get(d);
    }
    const rastgele = (L, rnd) => L[Math.floor(rnd() * L.length)];

    function taraf(kelime) { return { kelime, harfler: [], acik: Array.from(kelime).map(() => false), yanlis: 0, tamam: false }; }
    function kurMac(dukkan, { rnd = Math.random, haric = [], ilkMi = false } = {}) {
        const D = DUKKANLAR[dukkan], H = havuz(dukkan), yeni = H.filter((w) => !haric.includes(w));
        const gizli = ilkMi && D.ilk ? D.ilk : rastgele(yeni.length ? yeni : H, rnd);
        const benim = rastgele(H.filter((w) => w !== gizli && w.length === gizli.length && !haric.includes(w)).concat(H.filter((w) => w !== gizli).slice(0, 1)), rnd);
        return { dukkan, sira: 'sen', sen: taraf(gizli), zip: taraf(benim), bitti: false, neden: null };
    }
    const kalan = (t) => Math.max(0, HAK - t.yanlis);

    /* Çocuk tabelasını bitirince (ya da ampulü kalmayınca) maç biter; Zıp önce bitirirse çocuk kendi tabelasını sürdürür */
    function soyle(m, kim, harf) {
        const t = m[kim];
        if (m.bitti || m.sira !== kim || !HARFLER.includes(harf) || t.harfler.includes(harf)) return null;
        t.harfler.push(harf);
        const yerler = Array.from(t.kelime).flatMap((h, i) => (h === harf ? [i] : []));
        yerler.forEach((i) => { t.acik[i] = true; });
        if (!yerler.length) t.yanlis++;
        t.tamam = t.acik.every(Boolean);
        if (kim === 'sen' && t.tamam) bitir(m, m.zip.tamam ? 'ikisi' : 'sen');
        else if (kim === 'sen' && !kalan(t)) bitir(m, 'hak');
        else if (kim === 'zip' ? t.tamam || !yerler.length : !yerler.length) m.sira = kim === 'zip' || m.zip.tamam || !kalan(m.zip) ? 'sen' : 'zip';
        return { kim, harf, var: yerler.length > 0, yerler, tamam: t.tamam, bitti: m.bitti };
    }
    function bitir(m, neden) { m.bitti = true; m.neden = neden; }

    /* Zıp arada yanılır: yanlış harfi de akla yatkındır (tabelada olmayan sık harflerden) */
    function zipHarfi(m, rnd = Math.random) {
        const t = m.zip, yeni = (h) => !t.harfler.includes(h), kapali = Array.from(new Set(Array.from(t.kelime).filter(yeni)));
        const yok = sik().filter((h) => yeni(h) && !t.kelime.includes(h));
        if (kapali.length && (rnd() < DUKKANLAR[m.dukkan].usta || !yok.length)) return rastgele(kapali.filter(unlu).length ? kapali.filter(unlu) : kapali, rnd);
        return rastgele(yok.slice(0, 6), rnd);
    }

    const yildiz = (m) => (!m.bitti ? 0 : !m.sen.tamam ? 1 : m.sen.yanlis <= DUKKANLAR[m.dukkan].enCok ? 3 : 2);

    /* ---- söylenen sözler ---- */
    let S = null;
    /** Harfler, bankadaki sözcüklerde geçme sıklığına göre (en sık önce); banka yoksa alfabe sırası */
    function sik() {
        if (S) return S;
        if (!banka()) return HARFLER;
        const n = {};
        for (const r of banka().liste({})) new Set(Array.from(r.duz)).forEach((h) => { n[h] = (n[h] || 0) + 1; });
        return (S = HARFLER.slice().sort((a, b) => (n[b] || 0) - (n[a] || 0)));
    }
    const yokSozu = (harf) => `${harf} bu tabelada yok.`;
    /**
     * Yol gösteren söz: her ikinci yanlıştan sonra (öbürlerinde ''). Harf seçerken işe yarar: sıra çocuktayken ekranda durur.
     * acikUnluKaldi: yanmamış yuvarlak ampul var mı · denenen: çocuğun söylediği harfler
     */
    function ipucu(kacinci, acikUnluKaldi, denenen) {
        if (!kacinci || kacinci % 2) return '';
        const yanYana = (H) => H.join('\u00A0');          // harfler satır sonunda bölünmez
        if (acikUnluKaldi) return `Yuvarlaklar ünlü: ${yanYana(Array.from(UNLULER))}`;
        const L = sik().filter((h) => !unlu(h) && !denenen.includes(h)).slice(0, 5);
        return `Sık geçen ünsüzler: ${yanYana(L)}`;
    }
    const dogruSozu = (harf, adet) => (adet > 1 ? `${adet} tane ${harf} yandı! Yine sen seç.` : `${harf} yandı! Yine sen seç.`);

    /** Çevrim içi maçın sonuç yazısı. d: GAME_OVER olayı, ad: rakibin adı. Ada ek getirilmez (her ada uyan ek yok). */
    function sonucYazisi(d, ad) {
        const ben = d.yourRole, o = ben === 'host' ? 'guest' : 'host', kazandim = d.winner === ben, berabere = d.winner === 'draw';
        const sinif = berabere ? 'draw' : kazandim ? 'win' : 'lose';
        const benim = Number(d[ben + 'Revealed']) || 0, onun = Number(d[o + 'Revealed']) || 0;
        if (d.neden === 'hak') {
            const sayi = berabere ? `İkiniz de ${benim} harf yaktınız.` : `Sen ${benim} harf yaktın, ${ad} ${onun}.`;
            return { sinif, baslik: berabere ? 'Berabere!' : kazandim ? 'Kazandın!' : `${ad} önde bitirdi!`, neden: `Ampuller bitti. ${sayi}` };
        }
        if (berabere) return { sinif, baslik: 'İkiniz de yaktınız!', neden: 'İki tabela da ışıl ışıl.' };
        if (kazandim) return { sinif, baslik: 'Kazandın!', neden: d.neden === 'ayrildi' ? `${ad} erken çıktı. Tabelayı sen yaktın.` : 'Tabelayı önce sen yaktın.' };
        return { sinif, baslik: `${ad} önce yaktı!`, neden: 'Senin tabelan ışıl ışıl.' };
    }
    /** Tek kişilik dükkânın sonucu */
    function dukkanSonucu(m) {
        const D = DUKKANLAR[m.dukkan];
        if (m.neden === 'hak') return { baslik: 'Ampuller bitti', neden: `Kalanını Zıp yaktı. ${D.ad} için bir daha dene!` };
        const kac = m.sen.yanlis ? `${m.sen.yanlis} yanlışla yaktın.` : 'Hiç yanlış yapmadan yaktın!';
        return { baslik: m.neden === 'ikisi' ? 'İkiniz de yaktınız!' : 'Kazandın!', neden: kac };
    }

    /* ---- kayıt: harftahmin_stats { dukkan:{d1:3}, mac, gosterildi } ---- */
    const ANAHTAR = 'harftahmin_stats';
    const tamsayi = (v, en) => Math.min(en, Math.max(0, Math.floor(Number(v)) || 0));
    function kayitCoz(yazi) {
        let v = null;
        try { v = JSON.parse(yazi); } catch (e) { /* bozuk kayıt: boş başlar */ }
        const K = { ...(v && typeof v === 'object' && !Array.isArray(v) ? v : {}), dukkan: {} };
        const eski = v && v.dukkan && typeof v.dukkan === 'object' ? v.dukkan : {};
        DUKKANLAR.forEach((_, i) => { const y = tamsayi(eski['d' + (i + 1)], 3); if (y) K.dukkan['d' + (i + 1)] = y; });
        K.mac = tamsayi(K.mac, 99999);
        K.gosterildi = !!K.gosterildi;
        return K;
    }
    const yildizi = (K, i) => K.dukkan['d' + (i + 1)] || 0;
    const yandi = (K, i) => yildizi(K, i) >= 2;
    /** Yıldız düşmez. Döner: kayıt değişti mi */
    function yildizYaz(K, i, y) { if (y <= yildizi(K, i)) return false; K.dukkan['d' + (i + 1)] = y; return true; }
    /** Sırada hangi dükkân var: ilk yanmamış; hepsi yandıysa üç yıldızı eksik olan; o da yoksa ilki */
    function siradaki(K) {
        const yok = DUKKANLAR.findIndex((_, i) => !yandi(K, i));
        if (yok >= 0) return yok;
        return Math.max(0, DUKKANLAR.findIndex((_, i) => yildizi(K, i) < 3));
    }
    const ipAmpulu = (K) => Math.min(IP_EN_COK, K.mac);

    return {
        UNLULER, HARFLER, HAK, IP_EN_COK, DUKKANLAR, ANAHTAR, unlu, kalip, havuz, kur: kurMac, soyle, kalan, zipHarfi, yildiz, sik,
        yokSozu, ipucu, dogruSozu, sonucYazisi, dukkanSonucu, kayitCoz, yildizi, yandi, yildizYaz, siradaki, ipAmpulu,
    };
});
