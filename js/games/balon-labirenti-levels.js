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
   EZBER ATIŞ YOK: aynı bölümün iki labirentini aynı atış (tam sayı açı + kuvvet) çözmez, yani bir atış
   30 labirentin en çok 6'sını çözebilir. Araçlar: bazı labirentlerde atış sağdan (baslangic.x > 400),
   alçak tavan ya da perde, duvar boyu, balon yeri. Bir labirenti oynatınca: TAM=1 node tests/balon-labirenti-motor.mjs
   Üretim: labirenti yaz → node tools/balon-labirenti-coz.js <id> --ascii → cozum'u yapıştır → npm run test:balon
   ============================================ */

window.BALON_LABIRENTI_LEVELS = [
    // ===== BÖLÜM 1 — KOVA: düşür (parabol, kuvvet = mesafe) =====
    {
        id: 'b1-1', bolum: 1, sira: 1, ad: 'Koca Kutu',
        baslangic: { x: 202, y: 188 },
        duvarlar: [
            { x: 306, y: 438, w: 262, h: 24 },
            { x: 306, y: 326, w: 24, h: 112 },
            { x: 544, y: 266, w: 24, h: 172 },
        ],
        balonlar: [{ x: 378, y: 346 }, { x: 396, y: 414 }, { x: 460, y: 414 }],
        cozum: { aci: 359, kuvvet: 35 },
        ipucu: 'Topu geri çek, kutuya at!',
    },
    {
        id: 'b1-2', bolum: 1, sira: 2, ad: 'Uzak Kutu',
        baslangic: { x: 110, y: 188 },
        duvarlar: [
            { x: 452, y: 436, w: 341, h: 24 },
            { x: 452, y: 250, w: 24, h: 186 },
            { x: 769, y: 40, w: 24, h: 396 },
        ],
        balonlar: [{ x: 586, y: 372 }, { x: 616, y: 412 }, { x: 706, y: 372 }],
        cozum: { aci: 29, kuvvet: 64 },
        ipucu: 'Daha uzağa: daha çok çek.',
    },
    {
        id: 'b1-3', bolum: 1, sira: 3, ad: 'Basamak',
        baslangic: { x: 698, y: 158 },
        duvarlar: [
            { x: 430, y: 316, w: 128, h: 154 },
            { x: 364, y: 378, w: 66, h: 92 },
            { x: 126, y: 446, w: 238, h: 24 },
            { x: 126, y: 146, w: 24, h: 300 },
            { x: 610, y: 20, w: 24, h: 118 },
        ],
        balonlar: [{ x: 390, y: 354 }, { x: 318, y: 422 }, { x: 236, y: 422 }],
        cozum: { aci: 173, kuvvet: 39 },
        ipucu: 'Perdenin altından basamağa at.',
    },
    {
        id: 'b1-4', bolum: 1, sira: 4, ad: 'Yüksek Raf',
        baslangic: { x: 621, y: 311 },
        duvarlar: [
            { x: 67, y: 297, w: 403, h: 24 },
            { x: 67, y: 224, w: 24, h: 73 },
            { x: 390, y: 166, w: 322, h: 24 },
        ],
        balonlar: [{ x: 394, y: 273 }, { x: 279, y: 273 }, { x: 167, y: 273 }],
        cozum: { aci: 126, kuvvet: 49 },
        ipucu: 'Rafa çıkar; topun yolu bir yay çizer.',
    },
    {
        id: 'b1-5', bolum: 1, sira: 5, ad: 'Huni',
        baslangic: { x: 630, y: 214 },
        duvarlar: [
            { x: 344, y: 336, w: 236, h: 98 },
            { x: 60, y: 360, w: 188, h: 74 },
            { x: 248, y: 410, w: 96, h: 24 },
            { x: 410, y: 56, w: 142, h: 24 },
            { x: 260, y: 190, w: 208, h: 24 },
        ],
        balonlar: [{ x: 322, y: 386 }, { x: 278, y: 386 }, { x: 322, y: 330 }],
        cozum: { aci: 104, kuvvet: 36 },
        ipucu: 'Ortadaki çukura düşür.',
    },

    // ===== BÖLÜM 2 — SEKME: yansıma =====
    {
        id: 'b2-1', bolum: 2, sira: 1, ad: 'Zemin Sekmesi',
        baslangic: { x: 152, y: 174 },
        duvarlar: [
            { x: 6, y: 426, w: 794, h: 24 },
            { x: 510, y: 60, w: 290, h: 24 },
            { x: 510, y: 60, w: 24, h: 296 },
            { x: 778, y: 84, w: 22, h: 342 },
        ],
        balonlar: [{ x: 442, y: 402 }, { x: 516, y: 402 }, { x: 629, y: 402 }, { x: 678, y: 402 }],
        cozum: { aci: 348, kuvvet: 70 },
        ipucu: 'Aşağı at; yerden sekip kapının altından girsin.',
    },
    {
        id: 'b2-2', bolum: 2, sira: 2, ad: 'Tünel',
        baslangic: { x: 680, y: 346 },
        duvarlar: [
            { x: 20, y: 318, w: 460, h: 24 },
            { x: 20, y: 436, w: 460, h: 24 },
            { x: 20, y: 342, w: 24, h: 94 },
        ],
        balonlar: [{ x: 410, y: 404 }, { x: 270, y: 404 }, { x: 208, y: 404 }, { x: 120, y: 404 }],
        cozum: { aci: 147, kuvvet: 43 },
        ipucu: 'Tünelin ağzını tuttur, gerisi sekme.',
    },
    {
        id: 'b2-3', bolum: 2, sira: 3, ad: 'Ayna',
        baslangic: { x: 634, y: 282 },
        duvarlar: [
            { x: 26, y: 406, w: 764, h: 24 },
            { x: 376, y: 250, w: 24, h: 156 },
            { x: 26, y: 54, w: 24, h: 352 },
        ],
        balonlar: [{ x: 330, y: 382 }, { x: 220, y: 382 }, { x: 160, y: 382 }],
        cozum: { aci: 124, kuvvet: 61 },
        ipucu: 'Direğin üstünden aşır; duvar geri gönderir.',
    },
    {
        id: 'b2-4', bolum: 2, sira: 4, ad: 'Dar Ağızlı Kutu',
        baslangic: { x: 151, y: 224 },
        duvarlar: [
            { x: 500, y: 339, w: 258, h: 24 },
            { x: 500, y: 234, w: 24, h: 105 },
            { x: 736, y: 20, w: 22, h: 319 },
            { x: 500, y: 234, w: 62, h: 24 },
            { x: 500, y: 100, w: 119, h: 24 },
        ],
        balonlar: [{ x: 554, y: 315 }, { x: 604, y: 315 }, { x: 700, y: 315 }],
        cozum: { aci: 33, kuvvet: 70 },
        ipucu: 'Arka duvara çarpsın, kutuya düşsün.',
    },
    {
        id: 'b2-5', bolum: 2, sira: 5, ad: 'Köşe',
        baslangic: { x: 120, y: 180 },
        duvarlar: [
            { x: 300, y: 436, w: 496, h: 24 },
            { x: 300, y: 394, w: 24, h: 42 },
            { x: 772, y: 80, w: 24, h: 356 },
            { x: 484, y: 370, w: 288, h: 24 },
            { x: 484, y: 200, w: 288, h: 24 },
            { x: 460, y: 56, w: 250, h: 24 },
        ],
        balonlar: [{ x: 630, y: 310 }, { x: 750, y: 310 }, { x: 444, y: 412 }],
        cozum: { aci: 55, kuvvet: 44 },
        ipucu: 'Kovuğa gir; duvar geri gönderir, top aşağı düşer.',
    },

    // ===== BÖLÜM 3 — BACA: yönlendirme =====
    {
        id: 'b3-1', bolum: 3, sira: 1, ad: 'S Koridoru',
        baslangic: { x: 100, y: 119 },
        duvarlar: [
            { x: 2, y: 178, w: 24, h: 280 },
            { x: 780, y: 110, w: 20, h: 348 },
            { x: 26, y: 206, w: 498, h: 24 },
            { x: 276, y: 321, w: 504, h: 24 },
            { x: 26, y: 434, w: 754, h: 24 },
            { x: 386, y: 80, w: 280, h: 24 },
        ],
        balonlar: [{ x: 526, y: 182 }, { x: 436, y: 182 }, { x: 284, y: 410 }, { x: 408, y: 410 }, { x: 198, y: 312 }, { x: 162, y: 410 }],
        cozum: { aci: 349, kuvvet: 39 },
        ipucu: 'Rafın ucundan düşsün, bir sonrakine geçsin.',
    },
    {
        id: 'b3-2', bolum: 3, sira: 2, ad: 'Tamponlar',
        baslangic: { x: 644, y: 272 },
        duvarlar: [
            { x: 16, y: 364, w: 556, h: 24 },
            { x: 548, y: 224, w: 24, h: 140 },
            { x: 16, y: 22, w: 24, h: 342 },
            { x: 340, y: 112, w: 42, h: 48 },
            { x: 420, y: 210, w: 46, h: 40 },
            { x: 260, y: 210, w: 30, h: 40 },
            { x: 560, y: 60, w: 100, h: 24 },
        ],
        balonlar: [{ x: 368, y: 340 }, { x: 308, y: 340 }, { x: 220, y: 340 }, { x: 152, y: 340 }],
        cozum: { aci: 124, kuvvet: 60 },
        ipucu: 'Kitapların arasından süzül, zeminde yuvarlan.',
    },
    {
        id: 'b3-3', bolum: 3, sira: 3, ad: 'Çatı',
        baslangic: { x: 110, y: 134 },
        duvarlar: [
            { x: 370, y: 290, w: 24, h: 146 },
            { x: 394, y: 290, w: 200, h: 24 },
            { x: 370, y: 436, w: 430, h: 24 },
            { x: 776, y: 84, w: 24, h: 352 },
        ],
        balonlar: [{ x: 408, y: 232 }, { x: 488, y: 412 }, { x: 684, y: 412 }],
        cozum: { aci: 30, kuvvet: 45 },
        ipucu: 'Çatıyı aş, duvardan dön, altına yuvarlan.',
    },
    {
        id: 'b3-4', bolum: 3, sira: 4, ad: 'Baca',
        baslangic: { x: 120, y: 300 },
        duvarlar: [
            { x: 490, y: 300, w: 24, h: 170 },
            { x: 642, y: 90, w: 24, h: 380 },
            { x: 490, y: 446, w: 176, h: 24 },
            { x: 424, y: 300, w: 66, h: 24 },
        ],
        balonlar: [{ x: 598, y: 422 }, { x: 558, y: 370 }, { x: 558, y: 422 }],
        cozum: { aci: 42, kuvvet: 64 },
        ipucu: 'Bacanın ağzına yukarıdan düşür.',
    },
    {
        id: 'b3-5', bolum: 3, sira: 5, ad: 'Çivili Tahta',
        baslangic: { x: 646, y: 160 },
        duvarlar: [
            { x: 24, y: 422, w: 350, h: 24 },
            { x: 350, y: 270, w: 24, h: 152 },
            { x: 24, y: 96, w: 24, h: 326 },
            { x: 300, y: 170, w: 20, h: 20 },
            { x: 220, y: 170, w: 20, h: 20 },
            { x: 110, y: 170, w: 20, h: 20 },
            { x: 255, y: 240, w: 20, h: 20 },
            { x: 165, y: 240, w: 20, h: 20 },
            { x: 506, y: 66, w: 234, h: 24 },
            { x: 152, y: 86, w: 128, h: 24 },
        ],
        balonlar: [{ x: 300, y: 362 }, { x: 250, y: 398 }, { x: 168, y: 398 }, { x: 120, y: 398 }],
        cozum: { aci: 145, kuvvet: 52 },
        ipucu: 'Çivilerden süzülüp kutuya.',
    },

    // ===== BÖLÜM 4 — KAPI: hareketli kapak, zamanlama =====
    {
        id: 'b4-1', bolum: 4, sira: 1, ad: 'Kayan Köprü',
        baslangic: { x: 100, y: 264 },
        duvarlar: [
            { x: 0, y: 433, w: 260, h: 24 },
            { x: 490, y: 433, w: 298, h: 24 },
            { x: 764, y: 294, w: 24, h: 139 },
            { x: 220, y: 208, w: 140, h: 24 },
        ],
        hareketli: [{ x: 260, y: 433, w: 100, h: 24, hedef: { x: 376, y: 433 }, sure: 2.0 }],
        balonlar: [{ x: 366, y: 409 }, { x: 560, y: 409 }, { x: 608, y: 409 }, { x: 662, y: 409 }, { x: 726, y: 409 }],
        cozum: { aci: 8, kuvvet: 45 },
        ipucu: 'Köprü boşluğu kapatınca geç.',
    },
    {
        id: 'b4-2', bolum: 4, sira: 2, ad: 'Kayan Kapak',
        baslangic: { x: 668, y: 344 },
        duvarlar: [
            { x: 92, y: 436, w: 314, h: 24 },
            { x: 382, y: 260, w: 24, h: 176 },
            { x: 92, y: 100, w: 24, h: 336 },
        ],
        hareketli: [{ x: 302, y: 240, w: 80, h: 20, hedef: { x: 210, y: 240 }, sure: 2.0 }],
        balonlar: [{ x: 300, y: 412 }, { x: 240, y: 412 }, { x: 180, y: 412 }],
        cozum: { aci: 120, kuvvet: 70 },
        ipucu: 'Attığın an kapak kaymaya başlar.',
    },
    {
        id: 'b4-3', bolum: 4, sira: 3, ad: 'İnen Çıkan Kapı',
        baslangic: { x: 626, y: 266 },
        duvarlar: [
            { x: 36, y: 300, w: 424, h: 24 },
            { x: 36, y: 436, w: 424, h: 24 },
            { x: 36, y: 324, w: 24, h: 112 },
            { x: 0, y: 80, w: 220, h: 24 },
        ],
        hareketli: [{ x: 270, y: 328, w: 20, h: 24, hedef: { x: 270, y: 368 }, sure: 2.0 }],
        balonlar: [{ x: 390, y: 400 }, { x: 210, y: 400 }, { x: 110, y: 400 }],
        cozum: { aci: 174, kuvvet: 36 },
        ipucu: 'Kapı inip çıkar; açık yanından geç.',
    },
    {
        id: 'b4-4', bolum: 4, sira: 4, ad: 'Perde',
        baslangic: { x: 670, y: 220 },
        duvarlar: [
            { x: 16, y: 168, w: 404, h: 24 },
            { x: 130, y: 308, w: 290, h: 24 },
            { x: 16, y: 446, w: 466, h: 24 },
            { x: 16, y: 192, w: 24, h: 254 },
            { x: 38, y: 72, w: 192, h: 24 },
        ],
        hareketli: [{ x: 418, y: 192, w: 20, h: 24, hedef: { x: 418, y: 282 }, sure: 2.0 }],
        balonlar: [{ x: 328, y: 266 }, { x: 254, y: 266 }, { x: 158, y: 236 }],
        cozum: { aci: 179, kuvvet: 74 },
        ipucu: 'Perdenin yanından üst kata gir.',
    },
    {
        id: 'b4-5', bolum: 4, sira: 5, ad: 'Çift Kapak',
        baslangic: { x: 100, y: 304 },
        duvarlar: [
            { x: 377, y: 436, w: 361, h: 24 },
            { x: 377, y: 264, w: 24, h: 172 },
            { x: 714, y: 24, w: 24, h: 412 },
            { x: 386, y: 140, w: 112, h: 24 },
        ],
        hareketli: [
            { x: 500, y: 196, w: 40, h: 20, hedef: { x: 401, y: 196 }, sure: 2.0 },
            { x: 560, y: 196, w: 40, h: 20, hedef: { x: 674, y: 196 }, sure: 2.0 },
        ],
        balonlar: [{ x: 492, y: 382 }, { x: 580, y: 412 }, { x: 628, y: 412 }],
        cozum: { aci: 35, kuvvet: 72 },
        ipucu: 'Kapaklar açılırken ortadan düşür.',
    },

    // ===== BÖLÜM 5 — RÜZGÂR: sıcak hava =====
    {
        id: 'b5-1', bolum: 5, sira: 1, ad: 'Sıcak Hava',
        baslangic: { x: 650, y: 177 },
        duvarlar: [
            { x: 620, y: 428, w: 176, h: 24 },
            { x: 20, y: 428, w: 540, h: 24 },
            { x: 418, y: 197, w: 24, h: 147 },
            { x: 318, y: 234, w: 24, h: 194 },
            { x: 243, y: 56, w: 243, h: 24 },
        ],
        hava: [{ x: 342, y: 226, w: 76, h: 202, guc: 1.6 }],
        balonlar: [{ x: 408, y: 404 }, { x: 378, y: 356 }, { x: 378, y: 308 }, { x: 378, y: 260 }, { x: 378, y: 212 }],
        cozum: { aci: 202, kuvvet: 46 },
        ipucu: 'Çukuru atla, topu sıcak havanın içine yuvarla; hava yükseltir.',
    },
    {
        id: 'b5-2', bolum: 5, sira: 2, ad: 'Rüzgâr Köprüsü',
        baslangic: { x: 700, y: 360 },
        duvarlar: [
            { x: 670, y: 436, w: 124, h: 24 },
            { x: 424, y: 260, w: 24, h: 120 },
            { x: 0, y: 336, w: 424, h: 24 },
            { x: 0, y: 140, w: 24, h: 196 },
        ],
        hava: [{ x: 448, y: 100, w: 112, h: 260, guc: 2.0 }],
        balonlar: [{ x: 352, y: 312 }, { x: 270, y: 312 }, { x: 150, y: 272 }, { x: 110, y: 172 }],
        cozum: { aci: 112, kuvvet: 65 },
        ipucu: 'Sıcak havaya uç; hava duvarın üstünden aşırır.',
    },
    {
        id: 'b5-3', bolum: 5, sira: 3, ad: 'Yükselen Baca',
        baslangic: { x: 140, y: 220 },
        duvarlar: [
            { x: 10, y: 436, w: 150, h: 24 },
            { x: 270, y: 436, w: 490, h: 24 },
            { x: 390, y: 88, w: 24, h: 202 },
            { x: 510, y: 214, w: 24, h: 222 },
            { x: 240, y: 140, w: 80, h: 24 },
        ],
        hava: [{ x: 414, y: 88, w: 96, h: 348, guc: 1.8 }],
        balonlar: [{ x: 424, y: 412 }, { x: 482, y: 350 }, { x: 462, y: 268 }, { x: 442, y: 196 }, { x: 482, y: 124 }],
        cozum: { aci: 339, kuvvet: 64 },
        ipucu: 'Bacanın dibinden gir, hava seni yukarı taşır.',
    },
    {
        id: 'b5-4', bolum: 5, sira: 4, ad: 'Rüzgâr Kapısı',
        baslangic: { x: 110, y: 360 },
        duvarlar: [
            { x: 20, y: 446, w: 140, h: 24 },
            { x: 290, y: 446, w: 510, h: 24 },
            { x: 478, y: 140, w: 24, h: 190 },
            { x: 628, y: 140, w: 24, h: 306 },
            { x: 20, y: 140, w: 240, h: 24 },
        ],
        hareketli: [{ x: 532, y: 110, w: 40, h: 20, hedef: { x: 568, y: 110 }, sure: 2.0 }],
        hava: [{ x: 502, y: 130, w: 126, h: 316, guc: 1.6 }],
        balonlar: [{ x: 570, y: 392 }, { x: 530, y: 340 }, { x: 530, y: 268 }, { x: 550, y: 196 }, { x: 530, y: 422 }],
        cozum: { aci: 3, kuvvet: 75 },
        ipucu: 'Yükselirken kapağın açık yanından çık.',
    },
    {
        id: 'b5-5', bolum: 5, sira: 5, ad: 'İki Rüzgâr',
        baslangic: { x: 182, y: 250 },
        duvarlar: [
            { x: 10, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 530, h: 24 },
            { x: 290, y: 90, w: 24, h: 230 },
            { x: 400, y: 200, w: 24, h: 236 },
            { x: 424, y: 200, w: 136, h: 24 },
            { x: 560, y: 200, w: 24, h: 236 },
            { x: 674, y: 30, w: 24, h: 406 },
        ],
        hava: [
            { x: 314, y: 200, w: 86, h: 236, guc: 1.6 },
            { x: 584, y: 200, w: 90, h: 236, guc: 1.6 },
        ],
        balonlar: [{ x: 362, y: 412 }, { x: 362, y: 300 }, { x: 634, y: 300 }, { x: 614, y: 240 }],
        cozum: { aci: 324, kuvvet: 60 },
        ipucu: 'Birinci rüzgâr seni rafa, raf ikinci rüzgâra atar.',
    },

    // ===== BÖLÜM 6 — FIRTINA: hepsi birden =====
    {
        id: 'b6-1', bolum: 6, sira: 1, ad: 'Fırtına Kovası',
        baslangic: { x: 689, y: 348 },
        duvarlar: [
            { x: 620, y: 430, w: 180, h: 24 },
            { x: 126, y: 430, w: 370, h: 24 },
            { x: 472, y: 304, w: 24, h: 126 },
            { x: 126, y: 280, w: 24, h: 80 },
            { x: 6, y: 430, w: 120, h: 24 },
            { x: 20, y: 120, w: 24, h: 310 },
            { x: 496, y: 198, w: 158, h: 24 },
        ],
        hava: [{ x: 44, y: 140, w: 82, h: 290, guc: 1.6 }],
        balonlar: [{ x: 240, y: 406 }, { x: 200, y: 406 }, { x: 82, y: 406 }, { x: 82, y: 340 }, { x: 82, y: 268 }, { x: 82, y: 196 }],
        cozum: { aci: 137, kuvvet: 66 },
        ipucu: 'Çukuru atla, kovada yuvarlan, sıcak bacaya gir.',
    },
    {
        id: 'b6-2', bolum: 6, sira: 2, ad: 'Uzun Yol',
        baslangic: { x: 142, y: 138 },
        duvarlar: [
            { x: 0, y: 200, w: 24, h: 258 },
            { x: 776, y: 200, w: 24, h: 260 },
            { x: 24, y: 200, w: 492, h: 24 },
            { x: 274, y: 324, w: 502, h: 24 },
            { x: 24, y: 436, w: 752, h: 24 },
        ],
        hava: [{ x: 24, y: 244, w: 76, h: 192, guc: 2.0 }],
        balonlar: [{ x: 516, y: 176 }, { x: 430, y: 176 }, { x: 342, y: 268 }, { x: 274, y: 176 }, { x: 102, y: 412 }, { x: 143, y: 412 }, { x: 118, y: 268 }],
        cozum: { aci: 346, kuvvet: 59 },
        ipucu: 'S yolunun sonunda sıcak hava bekliyor.',
    },
    {
        id: 'b6-3', bolum: 6, sira: 3, ad: 'Kapılı Baca',
        baslangic: { x: 680, y: 294 },
        duvarlar: [
            { x: 712, y: 436, w: 88, h: 24 },
            { x: 0, y: 436, w: 524, h: 24 },
            { x: 298, y: 68, w: 24, h: 284 },
            { x: 198, y: 66, w: 24, h: 370 },
            { x: 452, y: 232, w: 86, h: 24 },
        ],
        hareketli: [
            { x: 258, y: 304, w: 40, h: 20, hedef: { x: 222, y: 304 }, sure: 1.6 },
            { x: 222, y: 183, w: 40, h: 20, hedef: { x: 258, y: 183 }, sure: 1.6 },
        ],
        hava: [{ x: 222, y: 96, w: 76, h: 340, guc: 1.8 }],
        balonlar: [{ x: 258, y: 412 }, { x: 258, y: 250 }, { x: 258, y: 130 }, { x: 258, y: 80 }],
        cozum: { aci: 180, kuvvet: 76 },
        ipucu: 'İki kapı, iki zamanlama; hava sabırlıdır.',
    },
    {
        id: 'b6-4', bolum: 6, sira: 4, ad: 'Fırtınalı Çiviler',
        baslangic: { x: 116, y: 317 },
        duvarlar: [
            { x: 360, y: 416, w: 300, h: 24 },
            { x: 360, y: 317, w: 24, h: 99 },
            { x: 636, y: 100, w: 24, h: 220 },
            { x: 660, y: 416, w: 140, h: 24 },
            { x: 736, y: 116, w: 24, h: 300 },
            { x: 463, y: 170, w: 20, h: 20 },
            { x: 550, y: 170, w: 20, h: 20 },
            { x: 78, y: 120, w: 202, h: 24 },
        ],
        hava: [{ x: 660, y: 120, w: 76, h: 296, guc: 1.6 }],
        balonlar: [{ x: 520, y: 392 }, { x: 600, y: 392 }, { x: 658, y: 392 }, { x: 698, y: 320 }, { x: 698, y: 248 }, { x: 698, y: 176 }],
        cozum: { aci: 57, kuvvet: 64 },
        ipucu: 'Çivilerden kutuya, kutudan sıcak bacaya.',
    },
    {
        id: 'b6-5', bolum: 6, sira: 5, ad: 'Büyük Final',
        baslangic: { x: 108, y: 341 },
        duvarlar: [
            { x: 0, y: 436, w: 180, h: 24 },
            { x: 260, y: 436, w: 540, h: 24 },
            { x: 279, y: 160, w: 20, h: 136 },
            { x: 299, y: 340, w: 261, h: 24 },
            { x: 560, y: 120, w: 24, h: 244 },
            { x: 660, y: 57, w: 24, h: 379 },
            { x: 0, y: 57, w: 160, h: 24 },
            { x: 180, y: 340, w: 70, h: 24 },
        ],
        hareketli: [{ x: 279, y: 296, w: 20, h: 60, hedef: { x: 279, y: 360 }, sure: 1.2 }],
        hava: [{ x: 584, y: 100, w: 76, h: 336, guc: 1.8 }],
        balonlar: [{ x: 347, y: 400 }, { x: 402, y: 400 }, { x: 476, y: 400 }, { x: 624, y: 400 }, { x: 624, y: 330 }, { x: 624, y: 248 }, { x: 624, y: 166 }, { x: 604, y: 84 }],
        cozum: { aci: 311, kuvvet: 73 },
        ipucu: 'Aşağı ve güçlü at: yerden sekip tünele girsin.',
    },
];
