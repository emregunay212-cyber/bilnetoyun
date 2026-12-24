/* ============================================
   Kelime Balonu — kelime bankası ve bölümler (DOM yok; motor testi de okur)
   --------------------------------------------
   4 ip (kademe) × 4 öbek (a b c d) × 4 kelime = 64 kelime. Resim: assets/images/oyun/kelime-balonu/kelime/<en>.svg
   (data/icons.json "dosyalar" → npm run icons). Resmi ya da Türkçesi iki anlama gelen kelime buraya girmez.
   ============================================ */
/* global module */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(); else kok.KBKelimeler = kur(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const IPLER = [
    { no: 1, ad: 'Mendiller', harf: '3 harf', bez: 'mendil', obek: ['cat:kedi dog:köpek sun:güneş bee:arı', 'car:araba bus:otobüs egg:yumurta key:anahtar', 'map:harita bed:yatak eye:göz bag:çanta', 'sea:deniz box:kutu pot:tencere ear:kulak'] },
    { no: 2, ad: 'Çoraplar', harf: '4 harf', bez: 'corap', obek: ['fish:balık star:yıldız book:kitap milk:süt', 'cake:pasta ship:gemi tree:ağaç door:kapı', 'moon:ay bird:kuş bell:zil kite:uçurtma', 'leaf:yaprak lamp:lamba gift:hediye tent:çadır'] },
    { no: 3, ad: 'Tişörtler', harf: '5 harf', bez: 'tisort', obek: ['apple:elma train:tren house:ev heart:kalp', 'bread:ekmek clock:saat plane:uçak tiger:kaplan', 'water:su cloud:bulut truck:kamyon tooth:diş', 'crown:taç phone:telefon candy:şeker brush:fırça'] },
    { no: 4, ad: 'Yastıklar', harf: '6-8 harf', bez: 'yastik', obek: ['banana:muz rabbit:tavşan flower:çiçek school:okul', 'turtle:kaplumbağa spider:örümcek pencil:kalem rocket:roket', 'guitar:gitar cherry:kiraz cookie:kurabiye basket:sepet', 'rainbow:gökkuşağı umbrella:şemsiye mountain:dağ scissors:makas'] },
  ];
  const TR = {}, OBEK = {};                                          // en → tr · OBEK[ip][öbek no] = [en, …]
  for (const p of IPLER) OBEK[p.no] = p.obek.map((s) => s.split(' ').map((x) => { const [en, tr] = x.split(':'); TR[en] = tr; return en; }));

  /* biçim: tanis = kelime görünür (1. ipte hep, sonrakilerde ilk harf vurulana kadar; sonra göze dokununca yeniden) · hatirla = resim + Türkçesi · eksik = harflerin yarısı hazır
     · kendin = resim + Türkçesi, ilk harf hazır (4. ipte resim de saklı)
     yeni: baştan sona gelen öbek · eski: [öbekler, kaç kelime] · serit: bölüm başında bir kez yazan öğretici cümle */
  const KALIP = [
    { yeni: 0, bicim: 'tanis', ad: 'Yeni kelimeler' },
    { yeni: 1, eski: [[0], 1], bicim: 'tanis', ad: 'Yeni kelimeler' },
    { eski: [[0, 1], 5], bicim: 'eksik', ad: 'Eksik harfler' },
    { yeni: 2, eski: [[1], 1], bicim: 'tanis', ad: 'Yeni kelimeler' },
    { yeni: 3, eski: [[2], 1], bicim: 'tanis', ad: 'Yeni kelimeler' },
    { eski: [[0, 1, 2, 3], 6], bicim: 'kendin', ad: 'Kelimeyi kendin kur' },
  ];
  const ADET = { 1: [7, 9, 12, 12, 14, 16], 2: [12, 14, 16, 18, 18, 20], 3: [16, 18, 20, 22, 22, 24], 4: [20, 22, 24, 26, 26, 28] };
  const SERIT = {
    '1-2': 'Son kelimeyi hatırla: yazısı saklı!',
    '1-3': 'Eksik harfleri tamamla',
    '1-6': 'İlk harf hazır, gerisi sende',
    '2-1': 'Kelimeyi aklında tut, köpük örtecek',
    '3-1': 'Kelimeyi aklında tut, köpük örtecek',
    '4-1': 'Kelimeyi aklında tut, köpük örtecek',
    '2-2': 'Yan yana iki aynı harf birlikte patlar',
    '2-3': 'Köpük direkten seker: önü kapalıysa yandan vur',
    '4-6': 'Resim saklı: Türkçesinden bul',
  };
  const DAMLA = { 1: 5, 2: 5, 3: 5, 4: 6 };
  const BOLUMLER = [];
  for (const p of IPLER) KALIP.forEach((k, i) => {
    const no = p.no + '-' + (i + 1), eski = p.no === 4 && i === 4 ? null : k.eski;
    BOLUMLER.push({ no, ip: p.no, sira: i + 1, ad: k.ad, bicim: k.bicim, yeni: k.yeni === undefined ? null : k.yeni, eski, adet: ADET[p.no][i], damla: DAMLA[p.no], serit: SERIT[no] || '', resimsiz: p.no === 4 && k.bicim === 'kendin' });
  });
  const bul = (no) => BOLUMLER.find((b) => b.no === no);
  return { IPLER, TR, OBEK, BOLUMLER, bul };
});
