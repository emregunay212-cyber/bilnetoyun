/* ============================================
   Kod Macerası çevrim içi: odaya yazılacak haritalar
   --------------------------------------------
   js/multiplayer.js oda kurarken generateComplexPuzzle'ı arka arkaya altı kez çağırır: 1. tur kurucu, 1. tur misafir, 2. tur kurucu…
   İki çocuk AYNI haritayı alsın diye her çiftte aynı haritanın kopyası verilir; çiftin sırası sandığın sırasıdır (zorluk azar azar artar).
   Çağrılar tek seferde, eşzamanlı yapılır; sayaç bittikten hemen sonra sıfırlanır. Üreteç: kod-macerasi-yaris.js (KmYaris.uret).
   ============================================ */
/* global KmYaris */
/* exported KodMacerasiCore */

const KodMacerasiCore = (() => {
    let n = 0, son = null;
    function generateComplexPuzzle(boy) {
        if (!n) queueMicrotask(() => { n = 0; });
        if (n % 2 === 0) son = KmYaris.uret(boy, Math.min(3, n / 2 + 1));
        n++;
        return JSON.parse(JSON.stringify(son));
    }
    return { generateComplexPuzzle };
})();
