/* Kesir 2048 — 4 dükkân × 6 bölüm (tarayıcıda window.KesirBolumler, testte require).
   Birim 1/24. dog: [değer, ağırlık] · sip: [değer, payda?] sırayla müşteriler · sinir: 3 yıldızın hamle sınırı (kusursuz oyuncunun %80'i × 1,35).
   goster: siparişin yazılışı — resim (pizza + kesir), yazi (yarım, çeyrek), sayi (yalnız kesir), karisik (sırayla üçü). Yanlıştan sonra resim hep açılır.
   etiket: doğan dilimin yazılabileceği paydalar · denk: aynı paydalılar birleşince payda korunur (1/8 + 1/8 = 2/8) · yeni: bölüm başındaki cümle; {1/4} kesre dönüşür, \n yalnız yatık telefonda satır başıdır. */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.KesirBolumler = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var S8 = 3, A6 = 4, C = 6, U = 8, S3 = 9, Y = 12, S5 = 15, I = 16, C3 = 18, A5 = 20, S7 = 21, T = 24;
    function b(ad, w, dog, sip, sinir, goster, yeni, ek) {
        var o = { ad: ad, dukkan: +ad[0], no: +ad[2], w: w, dog: dog, sinir: sinir, goster: goster, yeni: yeni, sip: sip.map(function (s) { return Array.isArray(s) ? s : [s]; }) };
        for (var k in ek) o[k] = ek[k];
        return o;
    }
    var DUKKAN = [
        { no: 1, ad: 'Yarım ile Çeyrek', dilim: [C, 4, 'domates'] },
        { no: 2, ad: 'Sekizde Bir', dilim: [S8, 8, 'domates'] },
        { no: 3, ad: 'Üçte Bir, Altıda Bir', dilim: [U, 3, 'mantar'] },
        { no: 4, ad: 'Denk Kesirler', dilim: [Y, 4, 'domates'] },
    ];
    var M = { tur: 'mantar' }, KAR = { obur: 'mantar', 3: 'domates', 6: 'domates', 12: 'domates', 9: 'domates', 15: 'domates', 18: 'domates', 21: 'domates' };
    var BOLUM = [
        b('1-1', 3, [[Y, 1]], [T, Y, T], 8, 'resim', 'Kaydır, aynı dilimler birleşsin.', { acilis: [0, 0, 0, Y, 0, Y, 0, 0, 0] }),
        b('1-2', 3, [[C, 5], [Y, 1]], [T, C, Y, C, T, Y, C, Y], 18, 'resim', 'Yeni dilim: {1/4} + {1/4} = {1/2}'),
        b('1-3', 3, [[C, 5], [Y, 1], [C3, 1]], [T, C3, T, Y, C3, T, C], 19, 'resim', 'Bir tam daha: {3/4} + {1/4} = {1}'),
        b('1-4', 3, [[C, 6], [C3, 1]], [Y, T, C3, C, T, Y, C], 18, 'yazi', 'Yazıyla: yarım {1/2}, çeyrek {1/4}'),
        b('1-5', 3, [[C, 7], [C3, 1]], [T, Y, C, T, C3, T, Y], 22, 'sayi', 'Siparişler bu kez yalnız sayı.'),
        b('1-6', 4, [[C, 8], [C3, 1]], [Y, T, T, C, T, C3, T, Y, T], 30, 'karisik', 'Büyük tezgâh, çok müşteri.'),

        b('2-1', 3, [[S8, 3], [C, 2]], [C, T, Y, T, S8, C], 26, 'resim', 'Yeni dilim: {1/8} + {1/8} = {1/4}'),
        b('2-2', 4, [[S8, 4], [C, 1]], [Y, T, S8, C, T, S8, Y], 32, 'resim', 'Sıradaki müşteriye de bak.'),
        b('2-3', 4, [[S8, 6], [C, 1]], [C, Y, T, S8, T, Y, T], 44, 'yazi', 'Siparişler yazıyla: sekizde bir {1/8}'),
        b('2-4', 4, [[S8, 6], [C, 1], [S7, 1]], [S7, Y, T, C, T, S7, T], 30, 'resim', 'Bir tam daha: {7/8} + {1/8} = {1}'),
        b('2-5', 4, [[S8, 7], [C3, 1]], [C3, Y, T, C, T, C3, T], 32, 'sayi', 'Siparişler bu kez yalnız sayı.'),
        b('2-6', 4, [[S8, 7], [S3, 1], [S5, 1]], [S3, T, Y, T, S5, C, T], 36, 'resim', 'Bir tam daha: {3/8} + {5/8} = {1}'),

        b('3-1', 3, [[U, 1]], [T, U, I, T, U, I, U], 17, 'resim', 'Mantarlı pizza: {1/3} + {1/3} = {2/3}', M),
        b('3-2', 3, [[A6, 3], [U, 2]], [U, T, I, A6, T, I], 25, 'resim', 'Yeni dilim: {1/6} + {1/6} = {1/3}', M),
        b('3-3', 4, [[A6, 5], [U, 1]], [I, T, A6, U, T, I, T], 34, 'yazi', 'Yazıyla:\nüçte bir {1/3}, altıda bir {1/6}', M),
        b('3-4', 4, [[A6, 6], [U, 1], [A5, 1]], [A5, T, I, T, T, U, T, A5], 30, 'resim', 'Bir tam daha: {5/6} + {1/6} = {1}', M),
        b('3-5', 4, [[A6, 4], [U, 1], [Y, 1]], [Y, T, T, I, T, U, T, Y, A6], 33, 'resim', 'Domatesli pizza da var: {1/2}', { tur: KAR }),
        b('3-6', 4, [[A6, 6], [Y, 1], [A5, 1]], [I, T, Y, T, A5, T, U, T], 30, 'sayi', 'Siparişler bu kez yalnız sayı.', { tur: KAR }),

        b('4-1', 4, [[S8, 1], [C, 6], [Y, 1], [C3, 1]], [Y, T, C3, C, T, Y, T, C], 21, 'resim', 'Aynı büyüklük: {1/2} = {2/4}', { denk: true, etiket: { 12: [2, 4] } }),
        b('4-2', 4, [[S8, 4], [C, 2]], [C, T, T, Y, T, C, T, Y], 46, 'sayi', 'Yine aynı büyüklük: {1/4} = {2/8}', { denk: true, etiket: { 6: [4, 8] } }),
        b('4-3', 4, [[A6, 5], [U, 2]], [U, T, I, T, U, T, I], 33, 'resim', 'Bunlar da eşit: {1/3} = {2/6}', { tur: 'mantar', denk: true, etiket: { 8: [3, 6] } }),
        b('4-4', 4, [[A6, 5], [U, 1], [Y, 1]], [Y, T, T, U, T, I, T, Y], 34, 'sayi', 'İki çeşit yarım: {1/2} = {3/6}', { denk: true, etiket: { 12: [2, 6] }, tur: { obur: 'mantar', '12/2': 'domates' } }),
        b('4-5', 4, [[S8, 5], [C, 2], [S3, 1]], [[Y, 8], T, [C3, 8], T, S3, T, [C, 8]], 40, 'sayi', 'Eşit olan da olur: {4/8} = {1/2}'),
        b('4-6', 4, [[S8, 1], [C, 1], [A6, 1], [U, 1]], [Y, T, [U, 6], T, [C, 8], T, [I, 6], T, [Y, 6]], 46, 'sayi', 'Pizza şenliği: bütün dilimler tezgâhta.', { denk: true, etiket: { 6: [4, 8], 8: [3, 6] }, tur: KAR }),
    ];
    function bul(ad) { for (var i = 0; i < BOLUM.length; i++) if (BOLUM[i].ad === ad) return BOLUM[i]; return null; }
    function sonraki(ad) { var i = BOLUM.indexOf(bul(ad)); return BOLUM[i + 1] || null; }
    // dükkânın ilk bölümü hep açık; içeride sırayla
    function acikMi(yildizlar, ad) { var x = bul(ad); return !!x && (x.no === 1 || !!yildizlar[ad] || !!yildizlar[x.dukkan + '-' + (x.no - 1)]); }
    // o siparişin balonda nasıl görüneceği
    function gosterim(B, no) { return B.goster === 'karisik' ? ['resim', 'yazi', 'sayi'][no % 3] : B.goster; }
    return { DUKKAN: DUKKAN, BOLUM: BOLUM, bul: bul, sonraki: sonraki, acikMi: acikMi, gosterim: gosterim };
});
