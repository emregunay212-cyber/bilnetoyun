/* son-kart görsel tablosu — ELLE DÜZENLEME: tools/blender/oyunlar/paketle.py üretir, js/oyun-gorsel.js okur.
   kare: ad → [sayfa, sx, sy, sw, sh, ox, oy, w, h] (ox/oy/w/h çizim pikseli, (0,0) parçanın dayanak noktası);
   tek: ad → [dosya genişliği, yüksekliği, w, h, ax, ay]. */
(window.OYUN_GORSEL = window.OYUN_GORSEL || {})['son-kart'] = {
    surum: '7de6f0cac4',
    sayfalar: ["amb_b", "amb_g", "amb_r", "amb_y", "baykus", "is_atla", "is_bulut", "is_yon", "kaplumbaga", "panda", "rakun", "tavsan"],
    tek: {"dis_b": [1000, 333, 900, 300, 450, 286], "dis_g": [1000, 333, 900, 300, 450, 286], "dis_r": [1000, 333, 900, 300, 450, 286], "dis_y": [1000, 333, 900, 300, 450, 286], "duvar_dik": [900, 352, 768, 300, 384, 296], "duvar_yatay": [1920, 300, 1920, 300, 960, 296], "kart_arka": [340, 476, 200, 280, 100, 140], "kart_b": [340, 476, 200, 280, 100, 140], "kart_g": [340, 476, 200, 280, 100, 140], "kart_r": [340, 476, 200, 280, 100, 140], "kart_w": [340, 476, 200, 280, 100, 140], "kart_y": [340, 476, 200, 280, 100, 140], "masa": [1280, 854, 1536, 1024, 768.0, 512.0], "masa_kenar": [1200, 38, 1536, 48, 768, 24], "yon_halka": [320, 320, 320, 320, 160, 160]},
    kare: {
        "amb_b": ["amb_b", 0, 0, 206, 238, -41.2, -47.6, 82.4, 95.2],
        "amb_g": ["amb_g", 0, 0, 223, 222, -44.4, -44.4, 89.2, 88.8],
        "amb_r": ["amb_r", 0, 0, 209, 218, -41.7, -84.6, 83.8, 87.41],
        "amb_y": ["amb_y", 0, 0, 211, 227, -42.2, -45.6, 84.4, 90.8],
        "baykus_bekle": ["baykus", 212, 0, 232, 291, -38.67, -83.0, 77.33, 97.0],
        "baykus_dusun": ["baykus", 0, 0, 210, 301, -38.67, -86.33, 70.0, 100.33],
        "baykus_mutlu": ["baykus", 446, 0, 282, 289, -47.0, -86.0, 94.0, 96.33],
        "is_atla": ["is_atla", 0, 0, 226, 201, -42.0, -39.2, 90.4, 80.4],
        "is_bulut": ["is_bulut", 0, 0, 227, 159, -43.0, -33.0, 90.8, 63.6],
        "is_yon": ["is_yon", 0, 0, 216, 188, -43.2, -37.6, 86.4, 75.2],
        "kaplumbaga_bekle": ["kaplumbaga", 468, 0, 204, 287, -34.0, -82.67, 68.0, 95.67],
        "kaplumbaga_dusun": ["kaplumbaga", 0, 0, 204, 288, -34.0, -83.0, 68.0, 96.0],
        "kaplumbaga_mutlu": ["kaplumbaga", 206, 0, 260, 288, -43.33, -86.33, 86.67, 96.0],
        "panda_bekle": ["panda", 210, 0, 212, 288, -35.33, -83.0, 70.67, 96.0],
        "panda_dusun": ["panda", 0, 0, 208, 294, -34.67, -85.0, 69.33, 98.0],
        "panda_mutlu": ["panda", 424, 0, 256, 288, -42.67, -86.33, 85.33, 96.0],
        "rakun_bekle": ["rakun", 255, 0, 254, 286, -31.0, -82.33, 84.67, 95.33],
        "rakun_dusun": ["rakun", 0, 0, 253, 293, -30.67, -84.67, 84.33, 97.67],
        "rakun_mutlu": ["rakun", 511, 0, 289, 283, -42.67, -84.67, 96.33, 94.33],
        "tavsan_bekle": ["tavsan", 183, 0, 187, 361, -31.0, -107.33, 62.33, 120.33],
        "tavsan_dusun": ["tavsan", 0, 0, 181, 371, -30.67, -110.67, 60.33, 123.67],
        "tavsan_mutlu": ["tavsan", 372, 0, 256, 358, -42.67, -109.67, 85.33, 119.33],
    },
};
