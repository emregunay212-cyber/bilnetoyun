/* ============================================
   Balon Labirenti — labirent tanımları (6 bölüm × 5 labirent)
   --------------------------------------------
   Kanvas 800×500 mantıksal; koordinatlar px. Her kayıt:
     id 'b<bölüm>-<sıra>' · bolum 1-6 · sira 1-5 · ad
     baslangic {x,y}            topun fırlatma noktası (60 px çevresinde duvar yok; tam çekiş 140 px kanvas içinde kalacak kadar içeride)
     duvarlar  [{x,y,w,h}]      eksene paralel kutu, w/h ≥ 20 (zemin 24)
     balonlar  [{x,y}]          yarıçap 16; duvar yüzeyinden ≥ 20, birbirinden ≥ 30, kenardan ≥ 24
     hareketli [{x,y,w,h,hedef:{x,y},sure}]  (bölüm 4+) x,y ↔ hedef gidiş-dönüş sure s; nişanda başlangıçta bekler
     hava      [{x,y,w,h,guc}]  (bölüm 5+) içindeyken yukarı ivme guc·G; guc 1.2-2.0
     cozum     {aci,kuvvet}     tools/balon-labirenti-coz.js önerisi; test 3×3 toleransla (±1°, ±2) doğrular
     ipucu     (isteğe bağlı)   ilk turda gösterilen kısa yönlendirme
   Zorlayıcı ilkeler (dayanıklı çözüm için): 72-76 px koridor/baca içindeki balon her geçişte patlar;
   kova zeminindeki balonları yuvarlanan top alır; tepe noktası yakınındaki balon kuvvete duyarsızdır.
   ZORLUK HEDEFİ: açı 0-352 (adım 8) × kuvvet 16-100 (adım 4) taramasında tek atışta hepsini patlatan
   atışların oranı 1. bölüm ≥ %6, 2-3. bölüm ≥ %3, 4-6. bölüm ≥ %1,5; hiçbir bölümün İLK labirenti
   o bölümün en zoru olamaz (tests/balon-labirenti-motor.mjs bekçiliğini yapar).
   Alçak yakın duvar + yüksek arka duvar = kolay kutu; iki yanı yüksek dar kova = çok zor.
   Üretim: labirenti yaz → node tools/balon-labirenti-coz.js <id> --ascii → cozum'u yapıştır → npm run test:balon
   ============================================ */

window.BALON_LABIRENTI_LEVELS = [
    // ===== BÖLÜM 1 — KOVA: düşür (parabol, kuvvet = mesafe) =====
    {
        id: 'b1-1', bolum: 1, sira: 1, ad: 'Koca Kutu',
        baslangic: { x: 130, y: 280 },
        duvarlar: [
            { x: 304, y: 436, w: 472, h: 24 },
            { x: 304, y: 340, w: 24, h: 96 },
            { x: 752, y: 148, w: 24, h: 288 },
        ],
        balonlar: [{ x: 540, y: 412 }, { x: 600, y: 412 }, { x: 660, y: 412 }],
        cozum: { aci: 28, kuvvet: 43 },
        ipucu: 'Topu geri çek, kutuya at!',
    },
    {
        id: 'b1-2', bolum: 1, sira: 2, ad: 'Uzak Kutu',
        baslangic: { x: 110, y: 240 },
        duvarlar: [
            { x: 400, y: 436, w: 400, h: 24 },
            { x: 400, y: 340, w: 24, h: 96 },
            { x: 776, y: 60, w: 24, h: 376 },
        ],
        balonlar: [{ x: 600, y: 412 }, { x: 650, y: 412 }, { x: 700, y: 412 }],
        cozum: { aci: 25, kuvvet: 55 },
        ipucu: 'Daha uzağa: daha çok çek.',
    },
    {
        id: 'b1-3', bolum: 1, sira: 3, ad: 'Basamak',
        baslangic: { x: 110, y: 200 },
        duvarlar: [
            { x: 296, y: 340, w: 144, h: 120 },
            { x: 440, y: 388, w: 120, h: 72 },
            { x: 560, y: 436, w: 216, h: 24 },
            { x: 752, y: 124, w: 24, h: 312 },
        ],
        balonlar: [{ x: 500, y: 364 }, { x: 620, y: 412 }, { x: 690, y: 412 }],
        cozum: { aci: 359, kuvvet: 46 },
        ipucu: 'Top basamaklardan kendi iner.',
    },
    {
        id: 'b1-4', bolum: 1, sira: 4, ad: 'Yüksek Raf',
        baslangic: { x: 130, y: 320 },
        duvarlar: [
            { x: 360, y: 340, w: 416, h: 24 },
            { x: 752, y: 40, w: 24, h: 300 },
        ],
        balonlar: [{ x: 560, y: 316 }, { x: 620, y: 316 }, { x: 680, y: 316 }],
        cozum: { aci: 35, kuvvet: 55 },
        ipucu: 'Rafa çıkar; topun yolu bir yay çizer.',
    },
    {
        id: 'b1-5', bolum: 1, sira: 5, ad: 'Huni',
        baslangic: { x: 110, y: 240 },
        duvarlar: [
            { x: 300, y: 364, w: 192, h: 96 },
            { x: 636, y: 364, w: 140, h: 96 },
            { x: 492, y: 436, w: 144, h: 24 },
            { x: 752, y: 80, w: 24, h: 284 },
        ],
        balonlar: [{ x: 540, y: 412 }, { x: 588, y: 412 }, { x: 564, y: 350 }],
        cozum: { aci: 20, kuvvet: 46 },
        ipucu: 'Ortadaki çukura düşür.',
    },

    // ===== BÖLÜM 2 — SEKME: yansıma =====
    {
        id: 'b2-1', bolum: 2, sira: 1, ad: 'Zemin Sekmesi',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 800, h: 24 },
            { x: 520, y: 180, w: 280, h: 24 },
            { x: 520, y: 180, w: 24, h: 180 },
            { x: 776, y: 204, w: 24, h: 232 },
        ],
        balonlar: [{ x: 532, y: 398 }, { x: 600, y: 412 }, { x: 660, y: 412 }, { x: 720, y: 412 }],
        cozum: { aci: 359, kuvvet: 35 },
        ipucu: 'Alçak at, zeminden seksin, kapının altından girsin.',
    },
    {
        id: 'b2-2', bolum: 2, sira: 2, ad: 'Tünel',
        baslangic: { x: 130, y: 340 },
        duvarlar: [
            { x: 340, y: 308, w: 440, h: 24 },
            { x: 340, y: 436, w: 440, h: 24 },
            { x: 756, y: 332, w: 24, h: 104 },
        ],
        balonlar: [{ x: 430, y: 404 }, { x: 520, y: 404 }, { x: 610, y: 404 }, { x: 700, y: 404 }],
        cozum: { aci: 19, kuvvet: 46 },
        ipucu: 'Tünelin ağzını tuttur, gerisi sekme.',
    },
    {
        id: 'b2-3', bolum: 2, sira: 3, ad: 'Ayna',
        baslangic: { x: 110, y: 300 },
        duvarlar: [
            { x: 0, y: 436, w: 800, h: 24 },
            { x: 400, y: 220, w: 24, h: 216 },
            { x: 776, y: 40, w: 24, h: 396 },
        ],
        balonlar: [{ x: 470, y: 412 }, { x: 560, y: 412 }, { x: 650, y: 412 }],
        cozum: { aci: 54, kuvvet: 70 },
        ipucu: 'Direğin üstünden aşır; duvar geri gönderir.',
    },
    {
        id: 'b2-4', bolum: 2, sira: 4, ad: 'Dar Ağızlı Kutu',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 420, y: 436, w: 312, h: 24 },
            { x: 420, y: 240, w: 24, h: 196 },
            { x: 708, y: 60, w: 24, h: 376 },
            { x: 420, y: 240, w: 96, h: 24 },
        ],
        balonlar: [{ x: 510, y: 412 }, { x: 570, y: 412 }, { x: 630, y: 412 }],
        cozum: { aci: 47, kuvvet: 70 },
        ipucu: 'Arka duvara çarpsın, kutuya düşsün.',
    },
    {
        id: 'b2-5', bolum: 2, sira: 5, ad: 'Köşe',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 300, y: 436, w: 476, h: 24 },
            { x: 300, y: 364, w: 24, h: 72 },
            { x: 752, y: 80, w: 24, h: 356 },
            { x: 500, y: 340, w: 252, h: 24 },
            { x: 500, y: 200, w: 252, h: 24 },
        ],
        balonlar: [{ x: 600, y: 310 }, { x: 690, y: 310 }, { x: 420, y: 412 }],
        cozum: { aci: 67, kuvvet: 60 },
        ipucu: 'Kovuğa gir; duvar geri gönderir, top aşağı düşer.',
    },

    // ===== BÖLÜM 3 — BACA: yönlendirme =====
    {
        id: 'b3-1', bolum: 3, sira: 1, ad: 'S Koridoru',
        baslangic: { x: 100, y: 120 },
        duvarlar: [
            { x: 0, y: 140, w: 24, h: 320 },
            { x: 776, y: 140, w: 24, h: 320 },
            { x: 24, y: 200, w: 500, h: 24 },
            { x: 276, y: 320, w: 500, h: 24 },
            { x: 24, y: 436, w: 752, h: 24 },
        ],
        balonlar: [{ x: 480, y: 176 }, { x: 430, y: 176 }, { x: 310, y: 296 }, { x: 360, y: 296 }, { x: 200, y: 412 }, { x: 130, y: 412 }],
        cozum: { aci: 359, kuvvet: 36 },
        ipucu: 'Rafın ucundan düşsün, bir sonrakine geçsin.',
    },
    {
        id: 'b3-2', bolum: 3, sira: 2, ad: 'Tamponlar',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 240, y: 436, w: 560, h: 24 },
            { x: 240, y: 280, w: 24, h: 156 },
            { x: 776, y: 120, w: 24, h: 316 },
            { x: 420, y: 200, w: 40, h: 40 },
            { x: 340, y: 290, w: 40, h: 40 },
            { x: 500, y: 290, w: 40, h: 40 },
        ],
        balonlar: [{ x: 420, y: 412 }, { x: 500, y: 412 }, { x: 580, y: 412 }, { x: 660, y: 412 }],
        cozum: { aci: 43, kuvvet: 58 },
        ipucu: 'Kitapların arasından süzül, zeminde yuvarlan.',
    },
    {
        id: 'b3-3', bolum: 3, sira: 3, ad: 'Çatı',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 800, h: 24 },
            { x: 300, y: 240, w: 500, h: 24 },
            { x: 300, y: 240, w: 24, h: 120 },
            { x: 776, y: 264, w: 24, h: 172 },
        ],
        balonlar: [{ x: 312, y: 398 }, { x: 560, y: 412 }, { x: 640, y: 412 }, { x: 720, y: 412 }],
        cozum: { aci: 359, kuvvet: 35 },
        ipucu: 'Çatının altına alçaktan gir.',
    },
    {
        id: 'b3-4', bolum: 3, sira: 4, ad: 'Baca',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 520, y: 280, w: 24, h: 180 },
            { x: 652, y: 60, w: 24, h: 400 },
            { x: 520, y: 436, w: 156, h: 24 },
            { x: 424, y: 280, w: 96, h: 24 },
        ],
        balonlar: [{ x: 598, y: 412 }, { x: 598, y: 370 }, { x: 598, y: 328 }],
        cozum: { aci: 45, kuvvet: 76 },
        ipucu: 'Bacanın ağzına yukarıdan düşür.',
    },
    {
        id: 'b3-5', bolum: 3, sira: 5, ad: 'Çivili Tahta',
        baslangic: { x: 120, y: 320 },
        duvarlar: [
            { x: 400, y: 436, w: 376, h: 24 },
            { x: 400, y: 280, w: 24, h: 156 },
            { x: 752, y: 80, w: 24, h: 356 },
            { x: 480, y: 170, w: 20, h: 20 },
            { x: 570, y: 170, w: 20, h: 20 },
            { x: 660, y: 170, w: 20, h: 20 },
            { x: 525, y: 240, w: 20, h: 20 },
            { x: 615, y: 240, w: 20, h: 20 },
        ],
        balonlar: [{ x: 500, y: 412 }, { x: 560, y: 412 }, { x: 620, y: 412 }, { x: 680, y: 412 }],
        cozum: { aci: 42, kuvvet: 67 },
        ipucu: 'Çivilerden süzülüp kutuya.',
    },

    // ===== BÖLÜM 4 — KAPI: hareketli kapak, zamanlama =====
    {
        id: 'b4-1', bolum: 4, sira: 1, ad: 'Kayan Köprü',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 260, h: 24 },
            { x: 460, y: 436, w: 340, h: 24 },
            { x: 776, y: 240, w: 24, h: 196 },
        ],
        hareketli: [{ x: 260, y: 436, w: 100, h: 24, hedef: { x: 360, y: 436 }, sure: 2.0 }],
        balonlar: [{ x: 360, y: 412 }, { x: 520, y: 412 }, { x: 600, y: 412 }, { x: 680, y: 412 }, { x: 750, y: 412 }],
        cozum: { aci: 313, kuvvet: 46 },
        ipucu: 'Köprü boşluğu kapatınca geç.',
    },
    {
        id: 'b4-2', bolum: 4, sira: 2, ad: 'Kayan Kapak',
        baslangic: { x: 120, y: 340 },
        duvarlar: [
            { x: 400, y: 436, w: 304, h: 24 },
            { x: 400, y: 260, w: 24, h: 176 },
            { x: 680, y: 100, w: 24, h: 336 },
        ],
        hareketli: [{ x: 424, y: 240, w: 80, h: 20, hedef: { x: 520, y: 240 }, sure: 2.0 }],
        balonlar: [{ x: 500, y: 412 }, { x: 560, y: 412 }, { x: 620, y: 412 }],
        cozum: { aci: 57, kuvvet: 70 },
        ipucu: 'Attığın an kapak kaymaya başlar.',
    },
    {
        id: 'b4-3', bolum: 4, sira: 3, ad: 'İnen Çıkan Kapı',
        baslangic: { x: 130, y: 340 },
        duvarlar: [
            { x: 340, y: 300, w: 440, h: 24 },
            { x: 340, y: 436, w: 440, h: 24 },
            { x: 756, y: 324, w: 24, h: 112 },
        ],
        hareketli: [{ x: 500, y: 328, w: 20, h: 24, hedef: { x: 500, y: 408 }, sure: 2.0 }],
        balonlar: [{ x: 410, y: 400 }, { x: 590, y: 400 }, { x: 680, y: 400 }],
        cozum: { aci: 19, kuvvet: 46 },
        ipucu: 'Kapı inip çıkar; açık yanından geç.',
    },
    {
        id: 'b4-4', bolum: 4, sira: 4, ad: 'Perde',
        baslangic: { x: 130, y: 340 },
        duvarlar: [
            { x: 380, y: 148, w: 400, h: 24 },
            { x: 380, y: 308, w: 300, h: 24 },
            { x: 320, y: 436, w: 460, h: 24 },
            { x: 756, y: 172, w: 24, h: 264 },
        ],
        hareketli: [{ x: 352, y: 172, w: 20, h: 24, hedef: { x: 352, y: 276 }, sure: 2.0 }],
        balonlar: [{ x: 480, y: 266 }, { x: 550, y: 266 }, { x: 620, y: 266 }],
        cozum: { aci: 32, kuvvet: 79 },
        ipucu: 'Perdenin yanından üst kata gir.',
    },
    {
        id: 'b4-5', bolum: 4, sira: 5, ad: 'Çift Kapak',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 380, y: 436, w: 340, h: 24 },
            { x: 380, y: 240, w: 24, h: 196 },
            { x: 696, y: 60, w: 24, h: 376 },
        ],
        hareketli: [
            { x: 500, y: 216, w: 40, h: 20, hedef: { x: 404, y: 216 }, sure: 2.0 },
            { x: 560, y: 216, w: 40, h: 20, hedef: { x: 656, y: 216 }, sure: 2.0 },
        ],
        balonlar: [{ x: 480, y: 412 }, { x: 550, y: 412 }, { x: 620, y: 412 }],
        cozum: { aci: 53, kuvvet: 73 },
        ipucu: 'Kapaklar açılırken ortadan düşür.',
    },

    // ===== BÖLÜM 5 — RÜZGÂR: sıcak hava =====
    {
        id: 'b5-1', bolum: 5, sira: 1, ad: 'Sıcak Hava',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 400, y: 180, w: 24, h: 180 },
            { x: 500, y: 180, w: 24, h: 256 },
        ],
        hava: [{ x: 424, y: 180, w: 76, h: 256, guc: 1.6 }],
        balonlar: [{ x: 462, y: 412 }, { x: 462, y: 370 }, { x: 462, y: 328 }, { x: 462, y: 286 }, { x: 462, y: 244 }],
        cozum: { aci: 301, kuvvet: 40 },
        ipucu: 'Çukuru atla, topu sıcak havanın içine yuvarla; hava yükseltir.',
    },
    {
        id: 'b5-2', bolum: 5, sira: 2, ad: 'Rüzgâr Köprüsü',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 160, h: 24 },
            { x: 360, y: 360, w: 24, h: 100 },
            { x: 384, y: 436, w: 416, h: 24 },
            { x: 776, y: 240, w: 24, h: 196 },
        ],
        hava: [{ x: 240, y: 200, w: 120, h: 300, guc: 2.0 }],
        balonlar: [{ x: 460, y: 412 }, { x: 540, y: 412 }, { x: 620, y: 412 }, { x: 700, y: 412 }],
        cozum: { aci: 310, kuvvet: 37 },
        ipucu: 'Sıcak havaya uç; hava duvarın üstünden aşırır.',
    },
    {
        id: 'b5-3', bolum: 5, sira: 3, ad: 'Yükselen Baca',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 400, y: 60, w: 24, h: 300 },
            { x: 500, y: 60, w: 24, h: 376 },
        ],
        hava: [{ x: 424, y: 100, w: 76, h: 336, guc: 1.8 }],
        balonlar: [{ x: 462, y: 412 }, { x: 462, y: 340 }, { x: 462, y: 268 }, { x: 462, y: 196 }, { x: 462, y: 124 }],
        cozum: { aci: 304, kuvvet: 37 },
        ipucu: 'Bacanın dibinden gir, hava seni yukarı taşır.',
    },
    {
        id: 'b5-4', bolum: 5, sira: 4, ad: 'Rüzgâr Kapısı',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 478, y: 100, w: 24, h: 260 },
            { x: 578, y: 100, w: 24, h: 336 },
        ],
        hareketli: [{ x: 502, y: 120, w: 40, h: 20, hedef: { x: 538, y: 120 }, sure: 2.0 }],
        hava: [{ x: 502, y: 140, w: 76, h: 296, guc: 1.6 }],
        balonlar: [{ x: 540, y: 412 }, { x: 540, y: 340 }, { x: 540, y: 268 }, { x: 540, y: 196 }, { x: 540, y: 80 }],
        cozum: { aci: 24, kuvvet: 38 },
        ipucu: 'Yükselirken kapağın açık yanından çık.',
    },
    {
        id: 'b5-5', bolum: 5, sira: 5, ad: 'İki Rüzgâr',
        baslangic: { x: 110, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 300, y: 60, w: 24, h: 260 },
            { x: 400, y: 200, w: 24, h: 236 },
            { x: 424, y: 200, w: 136, h: 24 },
            { x: 560, y: 200, w: 24, h: 236 },
            { x: 684, y: 40, w: 24, h: 396 },
        ],
        hava: [
            { x: 324, y: 200, w: 76, h: 236, guc: 1.6 },
            { x: 584, y: 200, w: 100, h: 236, guc: 1.6 },
        ],
        balonlar: [{ x: 362, y: 412 }, { x: 362, y: 320 }, { x: 634, y: 300 }, { x: 634, y: 240 }],
        cozum: { aci: 358, kuvvet: 51 },
        ipucu: 'Birinci rüzgâr seni rafa, raf ikinci rüzgâra atar.',
    },

    // ===== BÖLÜM 6 — FIRTINA: hepsi birden =====
    {
        id: 'b6-1', bolum: 6, sira: 1, ad: 'Fırtına Kovası',
        baslangic: { x: 110, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 300, y: 436, w: 380, h: 24 },
            { x: 300, y: 300, w: 24, h: 136 },
            { x: 656, y: 120, w: 24, h: 240 },
            { x: 680, y: 436, w: 120, h: 24 },
            { x: 756, y: 120, w: 24, h: 316 },
        ],
        hava: [{ x: 680, y: 140, w: 76, h: 296, guc: 1.6 }],
        balonlar: [{ x: 560, y: 412 }, { x: 620, y: 412 }, { x: 718, y: 412 }, { x: 718, y: 340 }, { x: 718, y: 268 }, { x: 718, y: 196 }],
        cozum: { aci: 47, kuvvet: 58 },
        ipucu: 'Çukuru atla, kovada yuvarlan, sıcak bacaya gir.',
    },
    {
        id: 'b6-2', bolum: 6, sira: 2, ad: 'Uzun Yol',
        baslangic: { x: 100, y: 120 },
        duvarlar: [
            { x: 0, y: 140, w: 24, h: 320 },
            { x: 776, y: 140, w: 24, h: 320 },
            { x: 24, y: 200, w: 500, h: 24 },
            { x: 276, y: 320, w: 500, h: 24 },
            { x: 24, y: 436, w: 752, h: 24 },
        ],
        hava: [{ x: 24, y: 244, w: 76, h: 192, guc: 2.0 }],
        balonlar: [{ x: 480, y: 176 }, { x: 430, y: 176 }, { x: 310, y: 296 }, { x: 360, y: 296 }, { x: 62, y: 412 }, { x: 62, y: 350 }, { x: 62, y: 288 }],
        cozum: { aci: 210, kuvvet: 66 },
        ipucu: 'S yolunun sonunda sıcak hava bekliyor.',
    },
    {
        id: 'b6-3', bolum: 6, sira: 3, ad: 'Kapılı Baca',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 478, y: 60, w: 24, h: 300 },
            { x: 578, y: 60, w: 24, h: 376 },
        ],
        hareketli: [
            { x: 502, y: 300, w: 40, h: 20, hedef: { x: 538, y: 300 }, sure: 1.6 },
            { x: 538, y: 180, w: 40, h: 20, hedef: { x: 502, y: 180 }, sure: 1.6 },
        ],
        hava: [{ x: 502, y: 100, w: 76, h: 336, guc: 1.8 }],
        balonlar: [{ x: 540, y: 412 }, { x: 540, y: 250 }, { x: 540, y: 130 }, { x: 540, y: 80 }],
        cozum: { aci: 15, kuvvet: 68 },
        ipucu: 'İki kapı, iki zamanlama; hava sabırlıdır.',
    },
    {
        id: 'b6-4', bolum: 6, sira: 4, ad: 'Fırtınalı Çiviler',
        baslangic: { x: 120, y: 320 },
        duvarlar: [
            { x: 380, y: 436, w: 300, h: 24 },
            { x: 380, y: 320, w: 24, h: 116 },
            { x: 656, y: 120, w: 24, h: 240 },
            { x: 680, y: 436, w: 120, h: 24 },
            { x: 756, y: 120, w: 24, h: 316 },
            { x: 480, y: 190, w: 20, h: 20 },
            { x: 570, y: 190, w: 20, h: 20 },
        ],
        hava: [{ x: 680, y: 140, w: 76, h: 296, guc: 1.6 }],
        balonlar: [{ x: 560, y: 412 }, { x: 620, y: 412 }, { x: 718, y: 412 }, { x: 718, y: 340 }, { x: 718, y: 268 }, { x: 718, y: 196 }],
        cozum: { aci: 46, kuvvet: 62 },
        ipucu: 'Çivilerden kutuya, kutudan sıcak bacaya.',
    },
    {
        id: 'b6-5', bolum: 6, sira: 5, ad: 'Büyük Final',
        baslangic: { x: 100, y: 340 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 300, y: 120, w: 20, h: 180 },
            { x: 320, y: 340, w: 240, h: 24 },
            { x: 560, y: 60, w: 24, h: 304 },
            { x: 660, y: 60, w: 24, h: 376 },
        ],
        hareketli: [{ x: 300, y: 300, w: 20, h: 60, hedef: { x: 300, y: 360 }, sure: 1.2 }],
        hava: [{ x: 584, y: 100, w: 76, h: 336, guc: 1.8 }],
        balonlar: [{ x: 345, y: 400 }, { x: 400, y: 400 }, { x: 480, y: 400 }, { x: 622, y: 412 }, { x: 622, y: 330 }, { x: 622, y: 248 }, { x: 622, y: 166 }, { x: 622, y: 84 }],
        cozum: { aci: 296, kuvvet: 44 },
        ipucu: 'Çukur, kapı, tünel, baca: tek atışta hepsi.',
    },
];
