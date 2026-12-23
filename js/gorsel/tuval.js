/* tuval görsel tablosu — ELLE DÜZENLEME: tools/blender/oyunlar/paketle.py üretir, js/oyun-gorsel.js okur.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h] (ox/oy/w/h çizim pikseli, (0,0) parçanın dayanak noktası);
   tek: ad → [dosya genişliği, yüksekliği, w, h, ax, ay]. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {})['tuval'] = {
    surum: '2cfcb5489f',
    sayfalar: ["zip"],
    tek: {"masa": [1280, 800, 960, 600, 480.0, 300.0]},
    kare: {
        "zip_alkis_0": ["zip", 484, 0, 246, 320, -20.0, -44.86, 35.14, 45.71],
        "zip_alkis_1": ["zip", 0, 0, 236, 333, -19.57, -46.71, 33.71, 47.57],
        "zip_bak_0": ["zip", 1194, 0, 247, 317, -20.71, -44.43, 35.29, 45.29],
        "zip_bak_1": ["zip", 238, 0, 244, 323, -20.29, -45.29, 34.86, 46.14],
        "zip_bak_2": ["zip", 1443, 0, 250, 313, -21.0, -43.86, 35.71, 44.71],
        "zip_dusun_0": ["zip", 732, 0, 230, 320, -20.57, -44.86, 32.86, 45.71],
        "zip_dusun_1": ["zip", 964, 0, 228, 320, -20.29, -44.86, 32.57, 45.71],
        "zip_yuz": ["zip", 1695, 0, 136, 175, -14.8, -45.0, 27.2, 35.0],
    },
};
