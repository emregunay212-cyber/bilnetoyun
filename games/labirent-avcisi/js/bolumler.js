/* ============================================
   Labirent Avcısı — dünyalar, bölümler, kelimeler (DOM'suz; tarayıcı ve node ortak)
   --------------------------------------------
   Kelimenin resmi: assets/images/oyun/labirent-avcisi/kelime/<dosya(kelime)>.svg (hazır ikon seti, data/icons.json).
   Bölüm: w × h oda (yatık ekran; dik ekranda çevrilir), tohum (labirent hep aynı), kac kelime, havuz (o bölümün kelimeleri),
     bulut (huylar), gecit (sincap geçidi sayısı), kovuk (ağaç kovuğu çifti), kure (kelime başına kar küresi),
     yazi: 'acik' kelime soluk yazılı · 'gizli' bir-iki harfi soru işareti · 'yok' yalnız resim ve boş kutular,
     sahte (kelimede olmayan harf sayısı), ipucu (sn: bu kadar sürede bulunamayan harfin taşı parlar), yeni (bölüm başındaki kısa not), kisa (küçük telefonda tek satıra sığan hâli)
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const DUNYALAR = [
        { ad: 'Çiçekli Bahçe', tema: 'bahce' },
        { ad: 'Oyuncak Odası', tema: 'oyuncak' },
        { ad: 'Kar Vadisi', tema: 'kar' },
        { ad: 'Kristal Mağara', tema: 'kristal' },
        { ad: 'Unutulan Kütüphane', tema: 'kitap' },
    ];

    // Yalnız resmi kelimeyi tartışmasız anlatanlar. Aynı uzunlukta başka adı olanlar (ATEŞ/ALEV) yazılı bölümlerde.
    const K = (s) => s.split(' ');
    const BOLUMLER = [
        // Çiçekli Bahçe: kural öğrenilir
        { w: 6, h: 4, tohum: 11, kac: 1, havuz: K('MUZ KUŞ TOP ARI GÖZ TAÇ DİŞ SÜT'), bulut: [], yazi: 'acik', ipucu: 0, yeni: 'Harfleri sırayla topla' },
        { w: 6, h: 4, tohum: 12, kac: 1, havuz: K('KEDİ ELMA GEMİ UÇAK TREN'), bulut: ['uykulu'], yazi: 'acik', ipucu: 0, yeni: 'Uykulu Bulut geziniyor: değerse son harfini unutursun', kisa: 'Bulut değerse son harf uçar' },
        { w: 7, h: 5, tohum: 13, kac: 2, havuz: K('SAAT KALP AĞAÇ KAPI OKUL KUPA'), bulut: ['uykulu'], kure: 1, yazi: 'acik', ipucu: 7, yeni: 'Kar küresi bulutları dondurur' },
        { w: 7, h: 5, tohum: 14, kac: 2, havuz: K('ATEŞ BULUT GÜNEŞ KÖPEK BALIK'), bulut: ['uykulu', 'uykulu'], kure: 1, yazi: 'acik', ipucu: 8 },
        // Oyuncak Odası: sincap geçidi, peşe takılan bulut
        { w: 7, h: 5, tohum: 21, kac: 2, havuz: K('ARABA BALON KİTAP ROBOT PASTA'), bulut: ['uykulu'], gecit: 2, kure: 1, yazi: 'acik', ipucu: 8, yeni: 'Kütüğün içinden yalnız Zıp geçer', kisa: 'Kütükten yalnız Zıp geçer' },
        { w: 7, h: 5, tohum: 22, kac: 2, havuz: K('ROKET HAVUÇ GİTAR LAMBA MAKAS'), bulut: ['merakli'], gecit: 2, kure: 1, yazi: 'acik', ipucu: 9, yeni: 'Meraklı Bulut yakındaysan peşine takılır', kisa: 'Meraklı Bulut peşine takılır' },
        { w: 8, h: 5, tohum: 23, kac: 2, havuz: K('KİRAZ EKMEK KALEM ÇANTA PİZZA RADYO'), bulut: ['merakli', 'uykulu'], gecit: 2, kure: 1, yazi: 'acik', ipucu: 9 },
        { w: 8, h: 5, tohum: 24, kac: 2, havuz: K('YILDIZ TAVŞAN KAMYON ÇİÇEK BAYRAK'), bulut: ['merakli', 'uykulu'], gecit: 3, kure: 1, yazi: 'acik', ipucu: 10 },
        // Kar Vadisi: eksik harfli kelimeler, ağaç kovuğu
        { w: 8, h: 5, tohum: 31, kac: 2, havuz: K('YATAK ÇEKİÇ KÜREK SEPET ÇADIR'), bulut: ['uykulu', 'merakli'], gecit: 2, kure: 1, yazi: 'gizli', gizli: 1, ipucu: 9, yeni: 'Soru işaretli harfi sen bul' },
        { w: 8, h: 5, tohum: 32, kac: 2, havuz: K('YAPRAK HEDİYE OTOBÜS GÖZLÜK'), bulut: ['merakli'], gecit: 1, kovuk: true, kure: 1, yazi: 'gizli', gizli: 1, ipucu: 10, yeni: 'Ağaç kovuğundan gir, öbüründen çık', kisa: 'Kovuktan gir, öbüründen çık' },
        { w: 8, h: 6, tohum: 33, kac: 2, havuz: K('BARDAK KOLTUK HARİTA PUSULA'), bulut: ['merakli', 'merakli'], gecit: 2, kovuk: true, kure: 1, yazi: 'gizli', gizli: 2, ipucu: 11 },
        { w: 9, h: 6, tohum: 34, kac: 2, havuz: K('CETVEL DÜRBÜN PİYANO KLAVYE'), bulut: ['merakli', 'merakli', 'uykulu'], gecit: 2, kovuk: true, kure: 1, yazi: 'gizli', gizli: 2, ipucu: 12 },
        // Kristal Mağara: yalnız resim, kelimede olmayan harfler, önünü kesen bulut
        { w: 9, h: 6, tohum: 41, kac: 2, havuz: K('KEDİ ELMA UÇAK AĞAÇ SAAT KALP'), bulut: ['merakli'], gecit: 2, kovuk: true, kure: 1, yazi: 'yok', sahte: 1, ipucu: 12, yeni: 'Resme bak, kelimeyi sen yaz' },
        { w: 9, h: 6, tohum: 42, kac: 2, havuz: K('BALIK KÖPEK KİTAP BALON SİLGİ'), bulut: ['sakaci'], gecit: 2, kovuk: true, kure: 1, yazi: 'yok', sahte: 2, ipucu: 13, yeni: 'Şakacı Bulut önünü keser: yön değiştir', kisa: 'Şakacı Bulut önünü keser' },
        { w: 9, h: 6, tohum: 43, kac: 2, havuz: K('MAKAS HAVUÇ GİTAR ROKET KALEM ÇADIR'), bulut: ['sakaci', 'uykulu'], gecit: 2, kovuk: true, kure: 1, yazi: 'yok', sahte: 2, ipucu: 13 },
        { w: 9, h: 6, tohum: 44, kac: 2, havuz: K('YILDIZ TAVŞAN BAYRAK ÇİÇEK GÖZLÜK'), bulut: ['sakaci', 'merakli'], gecit: 3, kovuk: true, kure: 1, yazi: 'yok', sahte: 3, ipucu: 14 },
        // Unutulan Kütüphane: üç kelime, üç bulut, uzun kelimeler
        { w: 9, h: 6, tohum: 51, kac: 3, havuz: K('KİRAZ ARABA ROBOT PASTA LAMBA ÇANTA'), bulut: ['sakaci', 'merakli'], gecit: 3, kovuk: true, kure: 1, yazi: 'yok', sahte: 2, ipucu: 14, yeni: 'Bu kez üç kelime var' },
        { w: 9, h: 6, tohum: 52, kac: 3, havuz: K('ANAHTAR ŞEMSİYE KELEBEK TELEFON MADALYA'), bulut: ['sakaci', 'uykulu', 'uykulu'], gecit: 3, kovuk: true, kure: 2, yazi: 'yok', sahte: 2, ipucu: 14 },
        { w: 9, h: 6, tohum: 53, kac: 3, havuz: K('YUMURTA SÜPÜRGE UÇURTMA KURBAĞA TENCERE'), bulut: ['sakaci', 'merakli', 'uykulu'], gecit: 3, kovuk: true, kure: 2, yazi: 'yok', sahte: 3, ipucu: 15 },
        { w: 9, h: 6, tohum: 54, kac: 3, havuz: K('BİSİKLET DONDURMA MIKNATIS MİKROFON YELKENLİ AMBULANS KURABİYE'), bulut: ['sakaci', 'merakli', 'uykulu'], gecit: 3, kovuk: true, kure: 2, yazi: 'yok', sahte: 3, ipucu: 16 },
    ];
    BOLUMLER.forEach((b, i) => { b.no = i; b.dunya = Math.floor(i / 4); });

    const CEVIR = { Ç: 'c', Ğ: 'g', I: 'i', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
    /** Kelimenin resim dosyası adı: ÇİÇEK → cicek */
    const dosya = (kelime) => [...kelime].map((h) => CEVIR[h] || h.toLowerCase()).join('');

    const Bolumler = { DUNYALAR, BOLUMLER, dosya };
    if (typeof module !== 'undefined' && module.exports) module.exports = Bolumler; else kok.Bolumler = Bolumler;
}(typeof window !== 'undefined' ? window : globalThis));
