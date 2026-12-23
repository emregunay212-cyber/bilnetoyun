/* Matematik Kafe — ürünler ve 20 gün (5 bölüm × 4 gün). Yalnız veri; siparişleri motor.js üretir.
   Ürün: ad, pahalilik (0 ucuz, 1 pahalı), bolum (hangi bölümde kafeye gelir).
   Gün: ad (tanıtım yazısı), ornek (çözümlü örnek, fişte ilk siparişte görünür; sonucu siparişin yanıtıyla aynı çıkarsa motor yedek'i seçer.
   Örnekteki ürünler kafede satılmaz: elma, muz. Yoksa panodaki fiyatla çelişir), pano (kaç ürün, fiyat aralığı, indirimler),
   sip: [tür, ayar] listesi = müşteriler, sırayla. İlk sipariş hep en kolay sayılarla gelir. Bir günde en çok BİR yeni şey vardır;
   3. bölümden sonra günün içine eskiden bir sipariş karışır (tekrar). */
/* global module */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(); else kok.KafeGunler = kur(); })(this, function () {
  'use strict';
  const URUN = {
    simit: { ad: 'simit', pahalilik: 0.08, bolum: 1 }, cay: { ad: 'çay', pahalilik: 0, bolum: 1 }, ayran: { ad: 'ayran', pahalilik: 0.15, bolum: 1 },
    pogaca: { ad: 'poğaça', pahalilik: 0.22, bolum: 1 }, kurabiye: { ad: 'kurabiye', pahalilik: 0.30, bolum: 1 }, limonata: { ad: 'limonata', pahalilik: 0.40, bolum: 1 },
    kek: { ad: 'kek', pahalilik: 0.55, bolum: 1 }, tost: { ad: 'tost', pahalilik: 0.65, bolum: 1 }, kakao: { ad: 'kakao', pahalilik: 0.42, bolum: 2 },
    dondurma: { ad: 'dondurma', pahalilik: 0.48, bolum: 2 }, sandvic: { ad: 'sandviç', pahalilik: 0.80, bolum: 3 }, portakal: { ad: 'portakal suyu', pahalilik: 0.52, bolum: 3 },
    pizza: { ad: 'pizza', pahalilik: 1, bolum: 4 }, meyve: { ad: 'meyve', pahalilik: 0.88, bolum: 4 },
  };
  const MALZEME = { yumurta: 'yumurta', un: 'kâse un', seker: 'kaşık şeker' }, KISA = { yumurta: 'yumurta', un: 'un', seker: 'şeker' };
  const TARIF = ['kek', 'kurabiye', 'pogaca'];
  const BOLUM = [
    { ad: 'Açılış', tier: 1, sus: 'cicek', susAd: 'çiçekler' }, { ad: 'Para üstü', tier: 2, sus: 'lamba', susAd: 'renkli lambalar' },
    { ad: 'Kalabalık', tier: 3, sus: 'plak', susAd: 'plak çalar' }, { ad: 'İndirim', tier: 3, sus: 'balon', susAd: 'balonlar' },
    { ad: 'Büyük gün', tier: 4, sus: 'kupa', susAd: 'En İyi Kafe kupası' },
  ];
  const cok = (n, s) => Array.from({ length: n }, () => s);
  const GUN = [
    /* 1 Açılış */
    { ad: 'Fiyatı panodan oku', pano: { n: 7, lo: 5, hi: 30, kolay: [10], ilk: 'simit' }, sip: cok(5, ['tek']) },
    { ad: 'Aynısından birkaç tane', ornek: [['2 elma', '2 × 5', 10]], yedek: [['2 elma', '2 × 6', 12]], pano: { n: 6, lo: 5, hi: 12, kolay: [10, 5] }, sip: [['kat', { n: [2] }], ['kat', { n: [2] }], ['kat', { n: [3] }], ['kat', { n: [2, 3] }], ['kat', { n: [3, 4] }]] },
    { ad: 'İki şeyi topla', ornek: [['Toplam', '5 + 10', 15]], yedek: [['Toplam', '10 + 7', 17]], pano: { n: 6, lo: 5, hi: 40, kolay: [10, 20] }, sip: cok(6, ['topla']) },
    { ad: 'Biraz ondan, biraz bundan', pano: { n: 6, lo: 5, hi: 38, kolay: [10, 5] }, sip: [['kat', { n: [2] }], ['topla'], ['kat', { n: [3] }], ['topla'], ['kat', { n: [3, 4] }], ['topla']] },
    /* 2 Para üstü */
    { ad: '20 TL veriyorlar', ornek: [['Para üstü', '20 − 15', 5]], yedek: [['Para üstü', '20 − 12', 8]], pano: { n: 7, lo: 5, hi: 19, kolay: [10] }, sip: [['ust', { para: 20, bicim: ['tek'] }], ['ust', { para: 20, bicim: ['tek'] }], ['ust', { para: 20, bicim: ['tek'] }], ['ust', { para: 20, bicim: ['tek', 'kat'] }], ['ust', { para: 20, bicim: ['kat'] }]] },
    { ad: '50 TL veriyorlar', ornek: [['Para üstü', '50 − 45', 5]], yedek: [['Para üstü', '50 − 35', 15]], pano: { n: 7, lo: 9, hi: 47, kolay: [30, 20] }, sip: [['ust', { para: 50, bicim: ['tek'] }], ['ust', { para: 50, bicim: ['tek'] }], ['ust', { para: 50, bicim: ['kat'] }], ['ust', { para: 50, bicim: ['tek'] }], ['ust', { para: 50, bicim: ['kat'] }], ['ust', { para: 50, bicim: ['kat'] }]] },
    { ad: '100 TL veriyorlar', ornek: [['Para üstü', '100 − 90', 10]], yedek: [['Para üstü', '100 − 85', 15]], pano: { n: 7, lo: 12, hi: 60, kolay: [40, 60] }, sip: [['ust', { para: 100, bicim: ['tek', 'kat'] }], ['ust', { para: 100, bicim: ['kat'] }], ['ust', { para: 100, bicim: ['tek', 'kat'] }], ['ust', { para: 100, bicim: ['kat'] }], ['ust', { para: 100, bicim: ['kat'] }], ['ust', { para: 100, bicim: ['kat'] }]] },
    { ad: 'Önce topla, sonra para üstü', ornek: [['Toplam', '20 + 20', 40], ['Para üstü', '50 − 40', 10]], yedek: [['Toplam', '20 + 10', 30], ['Para üstü', '50 − 30', 20]], pano: { n: 7, lo: 8, hi: 56, kolay: [10, 20] }, sip: [['ust', { para: 50, bicim: ['topla'] }], ['ust', { para: 50, bicim: ['topla'] }], ['ust', { para: 100, bicim: ['topla'] }], ['ust', { para: 50, bicim: ['topla'] }], ['ust', { para: 100, bicim: ['topla'] }], ['ust', { para: 100, bicim: ['topla'] }]] },
    /* 3 Kalabalık */
    { ad: 'Kalabalık masa', ornek: [['2 elma', '2 × 5', 10], ['Toplam', '10 + 20', 30]], yedek: [['2 elma', '2 × 10', 20], ['Toplam', '20 + 6', 26]], pano: { n: 7, lo: 5, hi: 34, kolay: [10, 5, 20] }, sip: [['karma', { a: [2], b: [1] }], ['karma', { a: [2], b: [1] }], ['karma', { a: [2], b: [1] }], ['ust', { para: 50, bicim: ['topla'] }], ['karma', { a: [2, 3], b: [1] }], ['karma', { a: [3], b: [1] }]] },
    { ad: 'Daha da kalabalık', ornek: [['3 elma', '3 × 5', 15], ['2 muz', '2 × 10', 20], ['Toplam', '15 + 20', 35]], yedek: [['3 elma', '3 × 10', 30], ['2 muz', '2 × 6', 12], ['Toplam', '30 + 12', 42]], pano: { n: 7, lo: 5, hi: 30, kolay: [10, 5] }, sip: [['karma', { a: [3], b: [2] }], ['karma', { a: [3], b: [2] }], ['ust', { para: 100, bicim: ['topla', 'kat'] }], ['karma', { a: [3], b: [2] }], ['karma', { a: [3, 4], b: [2] }], ['karma', { a: [4], b: [2, 3] }]] },
    { ad: 'Tarifin iki katı, yarısı', ornek: [['İki katı', '3 × 2', 6]], yedek: [['İki katı', '5 × 2', 10]], pano: { n: 7, lo: 5, hi: 30, kolay: [10] }, sip: [['tarif', { k: [2] }], ['tarif', { k: [2] }], ['tarif', { k: [0.5] }], ['tarif', { k: [2] }], ['tarif', { k: [0.5] }], ['tarif', { k: [2, 0.5] }]] },
    { ad: 'Tarif büyüyor', ornek: [['Kaç kat', '6 ÷ 2', 3], ['Elma', '4 × 3', 12]], yedek: [['Kaç kat', '6 ÷ 2', 3], ['Elma', '2 × 3', 6]], pano: { n: 7, lo: 5, hi: 30, kolay: [10, 5] }, sip: [['tarif', { k: [3] }], ['tarif', { k: [3] }], ['tarif', { k: [4] }], ['karma', { a: [2], b: [2] }], ['tarif', { k: [3, 4] }], ['tarif', { k: [3, 5] }], ['tarif', { k: [4, 5] }]] },
    /* 4 İndirim */
    { ad: 'Her şey yarı fiyatına', ornek: [['%50, yarısı', '10 ÷ 2', 5]], yedek: [['%50, yarısı', '12 ÷ 2', 6]], pano: { n: 8, lo: 8, hi: 60, kolay: [20], ind: [50, 50, 50, 50, 50, 50, 50, 50] }, sip: [['ind', { bicim: ['tek'] }], ['ind', { bicim: ['tek'] }], ['ind', { bicim: ['tek'] }], ['tarif', { k: [2, 0.5] }], ['ind', { bicim: ['tek'] }], ['ind', { bicim: ['cift'] }]] },
    { ad: 'Onda bir indirim: %10', ornek: [['%10', '30 ÷ 10', 3], ['Kalan', '30 − 3', 27]], yedek: [['%10', '20 ÷ 10', 2], ['Kalan', '20 − 2', 18]], pano: { n: 8, lo: 10, hi: 60, kolay: [], ind: [10, 10, 10, 10, 10] }, sip: [['ind', { bicim: ['tek'] }], ['ind', { bicim: ['tek'] }], ['ind', { bicim: ['tek'] }], ['ust', { para: 100, bicim: ['topla', 'kat'] }], ['ind', { bicim: ['tek'] }], ['ind', { bicim: ['cift'] }]] },
    { ad: 'Dörtte bir ve beşte bir', ornek: [['%25', '20 ÷ 4', 5], ['Kalan', '20 − 5', 15]], yedek: [['%25', '12 ÷ 4', 3], ['Kalan', '12 − 3', 9]], pano: { n: 8, lo: 10, hi: 60, kolay: [40], ind: [25, 25, 25, 25, 20, 20, 20, 20] }, sip: [['ind', { bicim: ['tek'], oran: 25 }], ['ind', { bicim: ['tek'], oran: 25 }], ['ind', { bicim: ['tek'], oran: 20 }], ['ind', { bicim: ['tek'], oran: 20 }], ['tarif', { k: [3, 4] }], ['ind', { bicim: ['tek'], oran: 25 }], ['ind', { bicim: ['tek'], oran: 20 }]] },
    { ad: 'İndirimli ve indirimsiz', ornek: [['Yarısı', '20 ÷ 2', 10], ['Toplam', '10 + 5', 15]], yedek: [['Yarısı', '12 ÷ 2', 6], ['Toplam', '6 + 10', 16]], pano: { n: 8, lo: 8, hi: 60, kolay: [20], ind: [50, 10, 20, 25] }, sip: [['ind', { bicim: ['arti'], oran: 50 }], ['ind', { bicim: ['arti'], oran: 10 }], ['ust', { para: 100, bicim: ['topla', 'kat'] }], ['ind', { bicim: ['arti'], oran: 20 }], ['ind', { bicim: ['arti'], oran: 25 }], ['ind', { bicim: ['arti'] }], ['ind', { bicim: ['arti'] }]] },
    /* 5 Büyük gün */
    { ad: 'Paket mi, tek tek mi?', ornek: [['3 elma', '3 × 10', 30], ['Kazanç', '30 − 26', 4]], yedek: [['3 elma', '3 × 5', 15], ['Kazanç', '15 − 12', 3]], pano: { n: 8, lo: 6, hi: 40, kolay: [10, 20] }, sip: [['paket', { n: [3] }], ['paket', { n: [3] }], ['paket', { n: [4] }], ['ust', { para: 100, bicim: ['topla'] }], ['paket', { n: [3, 4] }], ['paket', { n: [4, 5] }]] },
    { ad: 'KDV ekle: %10', ornek: [['%10', '20 ÷ 10', 2], ['KDV ile', '20 + 2', 22]], yedek: [['%10', '50 ÷ 10', 5], ['KDV ile', '50 + 5', 55]], pano: { n: 8, lo: 5, hi: 60, kolay: [10, 30, 40, 15] }, sip: [['kdv', { bicim: ['tek'] }], ['kdv', { bicim: ['tek', 'kat'] }], ['kdv', { bicim: ['kat'] }], ['tarif', { k: [2, 3] }], ['kdv', { bicim: ['kat'] }], ['kdv', { bicim: ['topla'] }], ['kdv', { bicim: ['topla'] }]] },
    { ad: 'Okul siparişi', ornek: [['10 elma', '10 × 5', 50], ['5 muz', '5 × 8', 40], ['Toplam', '50 + 40', 90]], yedek: [['10 elma', '10 × 6', 60], ['5 muz', '5 × 10', 50], ['Toplam', '60 + 50', 110]], pano: { n: 8, lo: 5, hi: 40, kolay: [10, 5, 20] }, sip: [['okul', { a: [10], b: [5] }], ['okul', { a: [10], b: [5] }], ['okul', { a: [20], b: [5] }], ['ust', { para: 100, bicim: ['topla'] }], ['okul', { a: [20], b: [10] }], ['tarif', { k: [4, 5] }], ['okul', { a: [15, 25], b: [10] }]] },
    { ad: 'Şenlik! Hepsinden var', pano: { n: 8, lo: 6, hi: 60, kolay: [10, 20], ind: [50, 10, 20] }, sip: [['topla'], ['ust', { para: 100, bicim: ['topla', 'kat'] }], ['karma', { a: [3], b: [2] }], ['tarif', { k: [3, 4] }], ['ind', { bicim: ['arti'] }], ['paket', { n: [3, 4] }], ['kdv', { bicim: ['kat', 'topla'] }], ['okul', { a: [10, 20], b: [5, 10] }]] },
  ];
  return { URUN, MALZEME, KISA, TARIF, BOLUM, GUN };
});
