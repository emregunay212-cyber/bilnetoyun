/* desen görsel tablosu — ELLE DÜZENLEME: tools/blender/oyunlar/paketle.py üretir, js/oyun-gorsel.js okur.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h] (ox/oy/w/h çizim pikseli, (0,0) parçanın dayanak noktası);
   tek: ad → [dosya genişliği, yüksekliği, w, h, ax, ay]. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {})['desen'] = {
    surum: 'fe19d57f13',
    sayfalar: ["atolye", "ilk"],
    tek: {"tepsi": [480, 480, 300, 300, 150, 150]},
    kare: {
        "aski": ["atolye", 0, 348, 906, 109, -188.75, -26.0, 377.5, 45.42],
        "boncuk_elmas_n": ["ilk", 1595, 0, 229, 206, -33.65, -25.71, 67.3, 60.54],
        "boncuk_kalp_n": ["ilk", 948, 0, 233, 213, -34.24, -28.65, 68.47, 62.6],
        "boncuk_kup_n": ["ilk", 1183, 0, 193, 209, -28.36, -30.71, 56.72, 61.42],
        "boncuk_kure_n": ["ilk", 1378, 0, 215, 209, -31.59, -30.71, 63.18, 61.42],
        "boncuk_silindir_n": ["ilk", 0, 342, 245, 184, -36.0, -26.89, 72.0, 54.07],
        "boncuk_yildiz_n": ["ilk", 547, 0, 229, 219, -33.65, -31.59, 67.3, 64.36],
        "dokuk": ["atolye", 1372, 0, 344, 144, -62.0, -38.36, 122.79, 51.4],
        "el": ["ilk", 778, 0, 168, 215, -2.75, -0.5, 42.0, 53.75],
        "goz": ["ilk", 243, 0, 302, 302, -58.15, -58.15, 116.3, 116.3],
        "makara": ["atolye", 1718, 0, 299, 142, -39.84, -39.05, 106.91, 50.77],
        "panda_bekle": ["ilk", 0, 0, 241, 340, -30.58, -82.13, 67.0, 94.53],
        "panda_dusun": ["atolye", 0, 0, 248, 346, -30.03, -83.8, 68.95, 96.2],
        "panda_mutlu": ["atolye", 250, 0, 302, 340, -41.98, -82.13, 83.96, 94.53],
        "raf": ["atolye", 554, 0, 816, 226, -185.45, -71.73, 370.91, 102.73],
        "toka": ["ilk", 247, 342, 128, 93, -19.12, -13.65, 37.65, 27.35],
    },
};
