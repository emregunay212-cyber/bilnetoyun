/* ============================================
   Klavye Kâşifi — kurallar (saf: DOM, saat ve ses yok; modülden ÖNCE yüklenir, tests/klavye-kasifi-motor.mjs Node'da dener)
   --------------------------------------------
   Yıldız ölçüsü, turun hedefi, yanlışta söylenecek öğretici yönerge, bölüm sonu "zor tuşlar", dar ekranda tuş isabeti.
   ============================================ */
'use strict';

window.KlavyeKasifiMotor = (() => {
    const BOSLUK = ' ';
    const buyuk = (s) => s.toLocaleUpperCase('tr-TR');
    const kucuk = (s) => s.toLocaleLowerCase('tr-TR');
    const basBuyuk = (s) => buyuk(s.charAt(0)) + s.slice(1);

    const ISARET = {
        '.': 'nokta', ',': 'virgül', '?': 'soru işareti', '!': 'ünlem', ':': 'iki nokta', ';': 'noktalı virgül', "'": 'kesme işareti', '^': 'şapka işareti',
        '+': 'artı', '%': 'yüzde', '&': 've işareti', '/': 'eğik çizgi', '(': 'parantez', ')': 'parantez', '=': 'eşittir', '*': 'yıldız',
    };
    // Harf adı (sesli okuma)
    const HARF_ADI = {
        A: 'a', B: 'be', C: 'ce', Ç: 'çe', D: 'de', E: 'e', F: 'fe', G: 'ge', Ğ: 'yumuşak ge', H: 'he',
        I: 'ı', İ: 'i', J: 'je', K: 'ke', L: 'le', M: 'me', N: 'ne', O: 'o', Ö: 'ö', P: 'pe', Q: 'ku',
        R: 're', S: 'se', Ş: 'şe', T: 'te', U: 'u', Ü: 'ü', V: 've', W: 'dabılyu', X: 'iks', Y: 'ye', Z: 'ze',
    };
    // Birbirine karışan eş harfler: yanlışta farkı söylenir ("Bu noktasız I. Noktalı İ yanan tuşta.")
    const ES = {
        I: ['İ', 'noktasız'], İ: ['I', 'noktalı'], O: ['Ö', 'noktasız'], Ö: ['O', 'noktalı'], U: ['Ü', 'noktasız'], Ü: ['U', 'noktalı'],
        S: ['Ş', 'çengelsiz'], Ş: ['S', 'çengelli'], C: ['Ç', 'çengelsiz'], Ç: ['C', 'çengelli'], G: ['Ğ', 'düz'], Ğ: ['G', 'yumuşak'],
    };

    // ── Yıldız: ölçü ilk basışta doğru tuş; kısım yıldızı bölümlerin en iyi yıldızlarının kısımdaki BÜTÜN bölümlere payı ──
    function bolumYildizi(ilkDogru, toplam) {
        const oran = toplam ? ilkDogru / toplam : 0;
        return oran >= 0.9 ? 3 : oran >= 0.75 ? 2 : 1;
    }
    const anahtar = (kisim, bolum) => 'k' + (kisim + 1) + 'b' + (bolum + 1);   // harfle başlar: bulut, salt sayı anahtarlı nesneyi diziye çevirir
    function kisimYildizi(kayit, kisim, bolumSayisi) {
        let toplam = 0;
        for (let i = 0; i < bolumSayisi; i++) toplam += Math.min(3, Number(kayit[anahtar(kisim, i)]) || 0);
        return Math.max(1, Math.round(toplam / bolumSayisi));
    }

    function karistir(dizi, rastgele) {
        const a = dizi.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rastgele() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    /* Turun hedefi. foto: KLAVYE_KASIFI_FOTO adı ya da null (durağın manzarasından parça); ad: fotoğrafın altındaki söz;
       oku: sesli okunan; es: küçük harfin yanında gösterilen büyüğü; yanik: tuş baştan yanar. */
    function hedefKur(bolum, oge, FOTO, HARF, rastgele) {
        const metin = Array.isArray(oge) ? oge[0] : oge, ek = (Array.isArray(oge) && oge[2]) || {};
        let foto = (Array.isArray(oge) && oge[1]) || null;
        const harfler = [...metin].map(buyuk);
        let ad = '';
        if (bolum.kind === 'key') {
            if (!foto && HARF[metin]) foto = HARF[metin][Math.floor(rastgele() * HARF[metin].length)];
            // Küçük harfin fotoğrafının altı da küçük harfle yazılır (ı → ışık)
            ad = foto ? (metin === harfler[0] ? basBuyuk(FOTO[foto].kok[0]) : FOTO[foto].kok[0]) : (ISARET[metin] ? basBuyuk(ISARET[metin]) : metin);
        } else if (bolum.kind === 'word') ad = foto ? basBuyuk(kucuk(metin)) : metin;
        return { metin, harfler, foto, ad, es: ek.es || '', yanik: !!ek.yanik, oku: bolum.kind === 'key' ? HARF_ADI[harfler[0]] || ISARET[metin] || metin : metin };
    }
    /* Bölümde fotoğrafın altına yazılabilecek bütün sözler: çocuğun yazdığı sözcükler ve biten fotoğrafın adı (harfte her aday).
       Fotoğrafın eni bunların en uzununa göre kurulur. */
    function altYazilar(bolum, ogeler, FOTO, HARF) {
        const soz = new Set();
        ogeler.forEach((o) => {
            const metin = Array.isArray(o) ? o[0] : o, aday = bolum.kind === 'key' && HARF[metin] ? HARF[metin].length : 1;
            if (bolum.kind !== 'key') metin.split(BOSLUK).forEach((s) => soz.add(s));
            for (let i = 0; i < aday; i++) soz.add(hedefKur(bolum, o, FOTO, HARF, () => (i + 0.5) / aday).ad);
        });
        return [...soz].filter(Boolean);
    }
    const vurus = (bolum, oge) => [...(Array.isArray(oge) ? oge[0] : oge)].length + (bolum.kind === 'word' ? 1 : 0);

    /* Yanlışta yönerge farkı öğretir. basilan / beklenen: büyük harf ya da işaret; kucukYaz: kapakta iki harf varken hedef küçükse küçük yaz;
       taban: Shift'li işaret → aynı tuşun Shift'siz hâli ('?' → '*'). Tuş doğru, yalnız Shift yanlışsa söylenen odur. */
    function yanlisSozu(basilan, beklenen, kucukYaz, taban) {
        const T = taban || {};
        if (T[beklenen] === basilan) return "Tuş doğru! Shift'i basılı tut, yeniden bas.";
        if (T[basilan] === beklenen) return "Tuş doğru! Bu kez Shift'e basmadan.";
        const yaz = (h) => (ISARET[h] ? ISARET[h] : h === BOSLUK ? 'Boşluk' : kucukYaz ? kucuk(h) : h);
        const es = ES[basilan] && ES[basilan][0] === beklenen;
        // "Bu 3. 8 yanan tuşta" üçüncü ya da 3.8 diye okunur: sayının yanında "tuşu" yazar
        const bu = 'Bu ' + (es ? ES[basilan][1] + ' ' : '') + yaz(basilan) + (/\d/.test(basilan) ? ' tuşu' : '') + '. ';
        const kisa = ISARET[basilan] ? '' : bu;          // işaretin adı uzun: dar ekranda söz iki satırı aşmasın
        if (beklenen === BOSLUK) return kisa + 'Şimdi yanan Boşluk tuşuna bas.';
        if (T[beklenen]) return kisa + "Shift'i basılı tut, yanan tuşa bas.";
        if (es) return bu + basBuyuk(ES[beklenen][1]) + ' ' + yaz(beklenen) + ' yanan tuşta.';
        if (ISARET[beklenen]) return bu + basBuyuk(ISARET[beklenen]) + ' yanan tuşta.';
        return bu + yaz(beklenen) + ' yanan tuşta.';
    }

    /* Çift basış: doğru yazılan tuş hemen ardından yeniden gelirse parmak sekmiştir, çocuk yeni harfi daha görmedi.
       son / basis: { tus: basılan düğme (Shift'li, Shift'siz aynı), an: ms }. Sıradaki harf o tuşsa çağrılmaz, yazılır. */
    const CIFT_MS = 400;
    const ciftBasis = (son, basis) => !!son && !!basis && son.tus === basis.tus && basis.an - son.an < CIFT_MS;

    // Bölümde ilk basışta bilinemeyen tuşlar: en çok üç tane, en çok takılandan başlayarak
    function zorTuslar(sayac, enCok) {
        return Object.keys(sayac).filter((k) => sayac[k] > 0).sort((a, b) => sayac[b] - sayac[a]).slice(0, enCok || 3);
    }

    /* Dar tuşta isabet: parmağın altındaki tuş `altta`, beklenen tuş `bekle` ({ x, y, w, h } sol üst köşeli).
       Beklenenin alanı `alan` (44) pikselden darsa çevresine o kadar büyür; komşunun orta yarısı yine komşudur (yanlış yanlıştır). */
    function beklenenMi(x, y, bekle, altta, alan) {
        const a = alan || 44, gx = Math.max(0, (a - bekle.w) / 2), gy = Math.max(0, (a - bekle.h) / 2);
        if (x < bekle.x - gx || x > bekle.x + bekle.w + gx || y < bekle.y - gy || y > bekle.y + bekle.h + gy) return false;
        if (!altta || altta === bekle) return true;
        return Math.abs(x - altta.x - altta.w / 2) >= altta.w * 0.25 || Math.abs(y - altta.y - altta.h / 2) >= altta.h * 0.38;
    }

    // Albüm ızgarası: n fotoğraf kaç sütuna dizilir (dik ekranda iki sıra, genişte üç sıraya kadar)
    function izgara(n, dik) {
        if (n <= 6) return n;
        if (dik || n % 2 === 0 && n <= 10) return Math.ceil(n / 2);
        return n === 9 ? 3 : 4;
    }

    return { BOSLUK, ISARET, buyuk, kucuk, bolumYildizi, kisimYildizi, anahtar, karistir, hedefKur, altYazilar, vurus, yanlisSozu, CIFT_MS, ciftBasis, zorTuslar, beklenenMi, izgara };
})();
