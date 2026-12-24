/* ============================================
   Matematik Patlatma bölümleri — 4 bölge × 6 bölüm (kurallar: motor.js)
   --------------------------------------------
   Bölge numarası kayıttaki eski basamaktır (best[1..4]). Yeni bölüm için bir satır yeter; motor testi dengeyi ölçer.
   n: tahta kenarı · tane: { değer: ağırlık } · hedef: [işlem, sayılar, en az tane] (işlem: t toplam, f fark, c çarpım)
   kova: gereken patlamış mısır · altin: altın tane çıkar mı · yeni: bölüm başındaki tek satırlık tanıtım · goster: tanıtım sürerken zıplayan tane
   Kural: toplam ve çarpımda en küçük hedef en büyük taneden büyüktür (tek tane zaten hedef olmasın).
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.PatlatmaBolumler = kur();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const ar = (a, b, ek) => { const o = {}; for (let i = a; i <= b; i++) o[i] = 1; return Object.assign(o, ek); };
    const liste = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const T = (a, b, n = 2) => ['t', liste(a, b), n], F = (...L) => ['f', L, 2], X = (n, ...L) => ['c', L, n];

    const BOLGELER = [
        { ad: 'Atlıkarınca', konu: 'Toplama', bolumler: [
            { n: 5, tane: ar(1, 5, { 5: 0.7 }), hedef: [T(6, 6)], kova: 20 },
            { n: 5, tane: ar(1, 6), hedef: [T(7, 8)], kova: 20, yeni: 'Hedef her 3 patlatmada bir değişir.' },
            { n: 5, tane: ar(1, 6), hedef: [T(7, 9)], kova: 20, yeni: 'Uzun zincir çok daha fazla puan verir.' },
            { n: 5, tane: ar(1, 7), hedef: [T(8, 9)], kova: 20, altin: true, yeni: 'Yeni: yıldızlı altın tane. Kovaya 3 mısır atar!', goster: 'altin' },
            { n: 5, tane: ar(1, 9), hedef: [T(10, 10)], kova: 18, altin: true, yeni: 'Bu bölümde hep 10 yapıyoruz.' },
            { n: 5, tane: ar(1, 6), hedef: [T(7, 10)], kova: 24, altin: true, yeni: 'Atlıkarıncanın son bölümü: büyük kova!' },
        ] },
        { ad: 'Dönme Dolap', konu: 'Büyük toplama', bolumler: [
            { n: 6, tane: ar(1, 9), hedef: [T(10, 12)], kova: 22, altin: true, yeni: 'Yeni: büyük tava, daha çok tane.' },
            { n: 6, tane: ar(0, 9), hedef: [T(10, 14)], kova: 26, altin: true, yeni: 'Yeni: 0 tanesi. Toplamı değiştirmez, kovayı doldurur.' },
            { n: 6, tane: ar(1, 9), hedef: [T(12, 15)], kova: 26, altin: true, yeni: 'Hedefler büyüyor: 12 ile 15 arası.' },
            { n: 6, tane: ar(1, 7), hedef: [T(11, 15, 3)], kova: 28, altin: true, yeni: 'Yeni: uzun sipariş. En az 3 tane birleştir.' },
            { n: 6, tane: ar(1, 9), hedef: [T(15, 18)], kova: 28, altin: true, yeni: 'Hedefler büyüyor: 15 ile 18 arası.' },
            { n: 6, tane: ar(0, 9), hedef: [T(12, 20), T(12, 18, 3)], kova: 32, altin: true, yeni: 'Dönme dolabın son bölümü: dev kova!' },
        ] },
        { ad: 'Uçan Salıncak', konu: 'Fark', bolumler: [
            { n: 6, tane: ar(1, 9), hedef: [F(1, 2)], kova: 16, altin: true, yeni: 'Yeni: fark. Tam iki tane seç, büyükten küçüğü çıkar.' },
            { n: 6, tane: ar(1, 9), hedef: [F(2, 3, 4)], kova: 18, altin: true, yeni: 'Farklar büyüyor: 2, 3 ve 4.' },
            { n: 6, tane: ar(1, 9), hedef: [F(3, 4, 5)], kova: 18, altin: true, yeni: 'Farklar büyüyor: 3, 4 ve 5.' },
            { n: 6, tane: ar(1, 9), hedef: [F(1, 2, 3, 4), T(10, 15)], kova: 24, altin: true, yeni: 'Tabelaya bak: bazen fark, bazen toplam.' },
            { n: 6, tane: ar(1, 9, { 1: 2, 2: 2, 8: 2, 9: 2 }), hedef: [F(5, 6, 7)], kova: 18, altin: true, yeni: 'Büyük farklar: 5, 6 ve 7.' },
            { n: 6, tane: ar(1, 9), hedef: [F(2, 3, 4, 5, 6), T(12, 20)], kova: 28, altin: true, yeni: 'Uçan salıncağın son bölümü: fark ve toplam.' },
        ] },
        { ad: 'Işık Gecesi', konu: 'Çarpma', bolumler: [
            { n: 6, tane: ar(1, 6), hedef: [X(2, 8, 10, 12)], kova: 16, altin: true, yeni: 'Yeni: çarpma. Taneleri birbiriyle çarp.' },
            { n: 6, tane: ar(2, 6, { 1: 0.4 }), hedef: [X(2, 12, 15, 16, 18, 20)], kova: 18, altin: true, yeni: 'Çarpımlar büyüyor: 12 ile 20 arası.' },
            { n: 6, tane: ar(2, 6, { 1: 1.5, 8: 1 }), hedef: [X(2, 12, 16, 18, 24, 30)], kova: 22, altin: true, yeni: '1 tanesi çarpımı değiştirmez, kovayı doldurur.' },
            { n: 6, tane: ar(1, 6, { 2: 2, 3: 2 }), hedef: [X(3, 12, 18, 24, 30, 36)], kova: 24, altin: true, yeni: 'Uzun sipariş: en az 3 taneyi çarp.' },
            { n: 6, tane: ar(3, 9, { 3: 0.6 }), hedef: [X(2, 36, 42, 48, 54, 56, 63, 72)], kova: 18, altin: true, yeni: 'Çarpım tablosunun büyükleri: 36 ile 72 arası.' },
            { n: 6, tane: ar(1, 9), hedef: [X(2, 12, 18, 24, 36), T(12, 20), F(2, 3, 4, 5)], kova: 30, altin: true, yeni: 'Son bölüm: toplam, fark ve çarpım bir arada!' },
        ] },
    ];
    const BOLUMLER = [];
    BOLGELER.forEach((B, i) => B.bolumler.forEach((b, j) => { Object.assign(b, { bolge: i + 1, sira: j + 1, no: `${i + 1}-${j + 1}` }); BOLUMLER.push(b); }));
    const bul = (no) => BOLUMLER.find((b) => b.no === no) || null;
    return { BOLGELER, BOLUMLER, bul };
}));
