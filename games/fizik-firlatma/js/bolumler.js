/* ============================================
   Fizik Fırlatma — 12 bölüm (ölçü: motor.js; sapan x = 0, zemin y = 0)
   --------------------------------------------
   kutular: [tip, orta x, ALT y]  ·  yildizlar: [x, y, sabit?] — sabit: havada asılı durur, yalnız palamut toplar;
   öbürleri altındaki kutuya bağlıdır (kutu üstü + 0.55): dayanağı yıkılınca düşer ve toplanmış sayılır.
   atis: 3 yıldız için atış hakkı (bir fazlası 2, daha fazlası 1 yıldız). Bu kadar atışta çözülebildiğini tests/fizik-firlatma-motor.mjs doğrular.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';
    const kule = (tip, x, n, y) => Array.from({ length: n }, (_, i) => [tip, x, (y || 0) + i]);

    const BOLUMLER = [
        { ad: 'İlk Atış', tema: 'cayir', g: 1, atis: 1, kutular: [['kasa', 8, 0]], yildizlar: [[8, 1.55]] },
        { ad: 'İkiz Kule', tema: 'cayir', g: 1, atis: 2, kutular: [...kule('kasa', 7, 2), ...kule('kasa', 11, 2)], yildizlar: [[7, 2.55], [11, 2.55]] },
        { ad: 'Köprü', tema: 'cayir', g: 1, atis: 1, kutular: [['dikme', 8, 0], ['dikme', 10, 0], ['kalas3', 9, 2]], yildizlar: [[9, 0.6, 1], [9, 3.05]] },
        { ad: 'Merdiven', tema: 'cayir', g: 1, atis: 2, kutular: [['kasa', 7, 0], ...kule('kasa', 9.2, 2), ...kule('kasa', 11.4, 3)], yildizlar: [[7, 1.55], [9.2, 2.55], [11.4, 3.55]] },
        { ad: 'Kale Duvarı', tema: 'cayir', g: 1, atis: 2, kutular: [...kule('tas', 8, 2), ...kule('tas', 11, 2), ['kalas3', 9.5, 2], ['kasa', 9.5, 2.5]], yildizlar: [[9.5, 0.6, 1], [9.5, 4.05]] },
        { ad: 'Ay Bölümü', tema: 'ay', g: 0.38, atis: 1, kutular: [...kule('aykasa', 8, 2), ['aydikme', 11, 0], ['aykasa', 11, 2]], yildizlar: [[8, 2.55], [11, 3.55]] },
        { ad: 'Çifte Köprü', tema: 'guz', g: 1, atis: 2, kutular: [['dikme', 6.6, 0], ['dikme', 8.4, 0], ['kalas3', 7.5, 2], ['dikme', 10.4, 0], ['dikme', 12.2, 0], ['kalas3', 11.3, 2]], yildizlar: [[7.5, 3.05], [11.3, 3.05], [9.4, 0.6, 1]] },
        { ad: 'Piramit', tema: 'guz', g: 1, atis: 1, kutular: [['kasa', 8.4, 0], ['kasa', 9.5, 0], ['kasa', 10.6, 0], ['kasa', 8.95, 1], ['kasa', 10.05, 1], ['kasa', 9.5, 2]], yildizlar: [[9.5, 3.55]] },
        { ad: 'Yüksek Burç', tema: 'guz', g: 1, atis: 2, kutular: [['tasdik', 9.5, 0], ['tasdik', 9.5, 2], ['kasa', 9.5, 4]], yildizlar: [[9.5, 5.55], [11.6, 0.6, 1]] },
        { ad: 'Ay Kalesi', tema: 'ay', g: 0.38, atis: 2, kutular: [['aydikme', 8, 0], ['aydikme', 10.4, 0], ['aykalas3', 9.2, 2], ['aydikme', 8.4, 2.5], ['aydikme', 10, 2.5], ['aykalas2', 9.2, 4.5]], yildizlar: [[9.2, 0.6, 1], [9.2, 3.05], [9.2, 5.55]] },
        { ad: 'Kış Geçidi', tema: 'kar', g: 1, atis: 2, kutular: [...kule('tas', 6.8, 2), ['tasdik', 9.4, 0], ['kasa', 9.4, 2], ...kule('kasa', 12, 2)], yildizlar: [[8.1, 0.6, 1], [9.4, 3.55], [12, 2.55]] },
        { ad: 'Büyük Final', tema: 'kar', g: 1, atis: 3, kutular: [['tasdik', 7.6, 0], ['tasdik', 9.9, 0], ['kalas3', 8.75, 2], ['dikme', 8, 2.5], ['dikme', 9.5, 2.5], ['kalas2', 8.75, 4.5], ...kule('kasa', 12.4, 3)], yildizlar: [[8.75, 0.6, 1], [8.75, 5.55], [12.4, 3.55]] },
    ];
    if (typeof module !== 'undefined' && module.exports) module.exports = BOLUMLER; else kok.BOLUMLER = BOLUMLER;
}(typeof window !== 'undefined' ? window : globalThis));
