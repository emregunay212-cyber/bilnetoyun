/* ============================================
   Bilgi Takımı tabloları: on arkadaş, dört ders, on yapı
   --------------------------------------------
   ARKADASLAR sırası kazanma sırasıdır (Aslı baştan takımda). `ders: 'mix'` gezgindir: her derste iki parça taşır. `din`: taşıdıktan sonra kaç tur dinlenir.
   BOLUMLER: parca = kaç parçayla biter, ip = kaç yanlışı kaldırır, dersler = soruların ders torbası, z = [baş, son üçte bir] basamak
   (dersZ: o derste başka basamak aralığı), odul = bitince gelen arkadaş. Sayılar benzetimle seçildi; değişirse: node tests/bilgi-takimi-motor.mjs
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const DERSLER = {
        mat: { ad: 'Matematik', bilir: 'Matematiği iyi bilir.', renk: '#275f9c' },
        tr: { ad: 'Türkçe', bilir: 'Türkçeyi iyi bilir.', renk: '#b23732' },
        fen: { ad: 'Fen', bilir: 'Fen dersini iyi bilir.', renk: '#266b42' },
        en: { ad: 'İngilizce', bilir: 'İngilizceyi iyi bilir.', renk: '#7a4fb0' },
        mix: { ad: 'Her ders', bilir: 'Her dersi iyi bilir.', renk: '#865500' },
    };

    const ARKADASLAR = [
        { id: 'asli', ad: 'Aslı', tam: 'Tavşan Aslı', tur: 'tavsan', ders: 'mat', din: 1 },
        { id: 'defne', ad: 'Defne', tam: 'Panda Defne', tur: 'panda', ders: 'tr', din: 1 },
        { id: 'burak', ad: 'Burak', tam: 'Rakun Burak', tur: 'rakun', ders: 'fen', din: 1 },
        { id: 'lina', ad: 'Lina', tam: 'Penguen Lina', tur: 'penguen', ders: 'en', din: 1 },
        { id: 'kerem', ad: 'Kerem', tam: 'Kaplumbağa Kerem', tur: 'kaplumbaga', ders: 'mix', din: 2 },
        { id: 'pamuk', ad: 'Pamuk', tam: 'Kedi Pamuk', tur: 'kedi', ders: 'mat', din: 1 },
        { id: 'gulce', ad: 'Gülce', tam: 'Kuzu Gülce', tur: 'kuzu', ders: 'tr', din: 1 },
        { id: 'baykus', ad: 'Baykuş', tam: 'Bilge Baykuş', tur: 'baykus', ders: 'fen', din: 1 },
        { id: 'max', ad: 'Max', tam: 'Köpek Max', tur: 'kopek', ders: 'en', din: 1 },
        { id: 'selin', ad: 'Selin', tam: 'Koala Selin', tur: 'koala', ders: 'mix', din: 1 },
    ];

    const BOLUMLER = [
        { no: 1, ad: 'Çit', bolge: 1, parca: 9, ip: 3, dersler: ['mat', 'mat', 'tr'], z: [1, 1], tier: 1, odul: 'defne', biter: 'Çit hazır!' },
        { no: 2, ad: 'Köprü', bolge: 1, parca: 9, ip: 3, dersler: ['tr', 'mat'], z: [1, 1], tier: 1, odul: 'burak', biter: 'Köprü hazır!' },
        { no: 3, ad: 'Çadırlar', bolge: 1, parca: 9, ip: 3, dersler: ['fen', 'tr'], z: [1, 1], tier: 1, odul: 'lina', biter: 'Çadırlar hazır!' },
        { no: 4, ad: 'Flamalar', bolge: 1, parca: 10, ip: 4, dersler: ['en', 'mat'], z: [1, 1], tier: 1, odul: 'kerem', biter: 'Flamalar hazır!' },
        { no: 5, ad: 'Sal', bolge: 1, parca: 10, ip: 4, dersler: ['fen', 'en', 'tr'], z: [1, 2], tier: 1, odul: 'pamuk', biter: 'Sal hazır!' },
        { no: 6, ad: 'Basamaklar', bolge: 2, parca: 12, ip: 4, dersler: ['mat', 'fen'], z: [2, 2], tier: 2, odul: 'gulce', biter: 'Basamaklar hazır!' },
        { no: 7, ad: 'Kuş evleri', bolge: 2, parca: 12, ip: 4, dersler: ['fen', 'tr'], z: [2, 2], tier: 2, odul: 'baykus', biter: 'Kuş evleri hazır!' },
        { no: 8, ad: 'Kamp masası', bolge: 2, parca: 12, ip: 4, dersler: ['tr', 'en'], z: [2, 2], tier: 2, odul: 'max', biter: 'Kamp masası hazır!' },
        { no: 9, ad: 'Fenerler', bolge: 2, parca: 12, ip: 5, dersler: ['mat', 'tr', 'fen', 'en'], z: [2, 3], tier: 2, odul: 'selin', biter: 'Fenerler yandı!' },
        { no: 10, ad: 'Ağaç ev', bolge: 2, parca: 20, ip: 7, dersler: ['mat', 'tr', 'fen', 'en'], z: [3, 3], dersZ: { mat: [2, 3], en: [2, 3] }, tier: 3, odul: null, biter: 'Ağaç ev hazır!' },
    ];
    const BOLGELER = [{ no: 1, ad: 'Göl Kıyısı' }, { no: 2, ad: 'Çam Tepesi' }];

    const B = { DERSLER, ARKADASLAR, BOLUMLER, BOLGELER };
    if (typeof module !== 'undefined' && module.exports) module.exports = B;
    kok.BTBolumler = B;
})(typeof window !== 'undefined' ? window : globalThis);
