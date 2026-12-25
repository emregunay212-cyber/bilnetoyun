/* ============================================
   EMOJİ YAPICI ÇİZİMİ — keçe yüzler
   --------------------------------------------
   Parçalar tools/blender/oyunlar/emoji-yapici.py'den gelir, tam önden çekilmiştir; burada yüzün bağlama noktalarına oturtulur.
     yuz(tuval, yuz, boy)              bütün yüz (Kutum, pano, örnek yüz)
     katman(tuval, yuz, ad, boy)       tezgâhtaki yüzün tek katmanı: govde · yanak · agiz · goz · kas · taki (ayrı ayrı canlanırlar)
     parca(tuval, tur, i, en, boy)     seçenek düğmesindeki parça
     tebesir(tuval, yuz, turler, boy)  henüz dikilmemiş parçaların tebeşir çizgisi
     parcalar(yuz)                     [{ katman, ad, x, y, k, a }]: hangi resim nereye (ölçüm testleri de bunu okur)
   Birim: yüzün 200 × 200'lük alanı; tuval 204 birim (PAY kadar taşar). Resim inmediyse eski düz şekiller çizilir.
   ============================================ */

/* global OyunGorsel */
window.EmojiYapiciCizim = (function () {
    'use strict';
    const M = window.EmojiYapiciMotor;
    const ALAN = 204, SOL = 2, UST = 9;                               // tuvalin yüz birimindeki eni, sol ve üst payı
    const KATMANLAR = ['govde', 'yanak', 'agiz', 'goz', 'kas', 'taki'];
    const KATMAN = { shape: 'govde', color: 'govde', mouth: 'agiz', eyes: 'goz', brow: 'kas', accessory: 'taki' };

    // Yüz başına bağlama noktaları. goz: [ortadan uzaklık, y, ölçek] · kas: y · agiz: [y, ölçek] · bas: [y, en] başa takılanın oturduğu yer ve oradaki yüz eni
    // yan: yanak [uzaklık, y] · ter: [x, y] · orta: sallanma merkezi
    const YER = [
        { goz: [30, 94, 1], kas: 68, agiz: [138, 1], bas: [50, 112], yan: [49, 121], ter: [148, 64], orta: 105 },
        { goz: [26, 92, 0.92], kas: 67, agiz: [138, 0.88], bas: [45, 92], yan: [42, 119], ter: [137, 56], orta: 104 },
        { goz: [32, 98, 1], kas: 73, agiz: [138, 0.96], bas: [58, 116], yan: [54, 124], ter: [154, 70], orta: 108 },
        { goz: [31, 95, 1.02], kas: 68, agiz: [140, 1.02], bas: [48, 126], yan: [50, 122], ter: [156, 62], orta: 107 },
        { goz: [23, 98, 0.84], kas: 75, agiz: [143, 0.86], bas: [48, 82], yan: [40, 125], ter: [130, 62], orta: 108 },
        { goz: [29, 88, 0.92], kas: 64, agiz: [126, 0.76], bas: [52, 118], yan: [44, 111], ter: [152, 66], orta: 104 },
    ];
    const SAPKA_EN = 146, TAC_EN = 104;                               // resimdeki en (çizim pikseli)

    // Tek gözler: [resim, ölçek, aşağı kayma, sol göz aynalanır mı]
    const GOZ = [['nokta', 0.92], ['iri', 1], ['yay', 1, 1], ['kalp', 0.95], ['yildiz', 0.98], ['saskin', 1.02], null, ['uykulu', 1], ['yumuk', 1, 0, true], ['iri', 0.95, -2], ['iri', 1.3]];
    // Kaşlar: [resim, içe doğru dönüş (derece; artı: ortası kalkar), yukarı kayma, en, boy]
    const KAS = [null, ['kas_duz', 0, 0, 0.92, 0.92], ['kas_yay', -4, 6, 0.95, 0.95], ['kas_duz', -24, -5, 1.08, 1.12], ['kas_duz', 0, 0, 1.12, 1.55], ['kas_duz', 24, 3, 0.98, 0.98], ['kas_yay', -4, 15, 0.92, 0.62]];
    const AGIZ = [['agiz_gulus'], ['agiz_kahkaha'], ['agiz_gulus', 1, -1], ['agiz_o'], ['agiz_dil'], ['kas_duz', 1.75, 1.0], ['agiz_siritis'], ['agiz_opucuk'], ['agiz_buyuk'], ['agiz_dalgali'], ['agiz_o', 0.55, 0.55]];

    let G = null, dinleyen = null;
    /** Resimler ilk açılışta istenir; inince `hazir` bir kez çağrılır. */
    function hazirla(hazir) {
        dinleyen = hazir;
        if (G || typeof OyunGorsel === 'undefined' || !(window.OYUN_GORSEL || {})['emoji-yapici']) return;
        G = OyunGorsel.ac('emoji-yapici', { once: ['yuz', 'parca'] });
        const haber = () => { bellek.clear(); if (dinleyen) dinleyen(); };
        G.hazir.then(haber, () => { /* inmedi: düz şekiller durur, ciz() yeniden ister */ });
        G.yukle('koala').then(haber, () => {});
    }
    const var_ = (ad) => !!(G && G.resim(ad));
    const resimli = () => var_('yuz') && var_('parca');

    function parcalar(y) {
        const Y = YER[y.shape], L = [], [gx, gy, gk] = Y.goz;
        const ekle = (katman, ad, x, yy, k, a) => L.push({ katman, ad, x, y: yy, k, a });
        const cift = (katman, ad, dx, yy, k, a, ayna) => { ekle(katman, ad, 100 + dx, yy, k, a); ekle(katman, ad, 100 - dx, yy, k, { ...a, don: a && a.don ? -a.don : 0, aynala: ayna }); };
        const taki = [y.accessory, y.bas].filter((i) => i);
        ekle('govde', 'yuz_' + y.shape, 100, 100, 1);
        if (taki.includes(5)) cift('yanak', 'yanak', Y.yan[0], Y.yan[1], gk * 0.95);
        if (taki.includes(9)) ekle('yanak', 'goz_kalp', 100 + Y.yan[0], Y.yan[1], gk * 0.72, { don: 0.2 });
        if (y.mouth !== null && AGIZ[y.mouth]) {
            const [ad, ex = 1, ey = 1] = AGIZ[y.mouth];
            ekle('agiz', ad, 100, Y.agiz[0], Y.agiz[1], { ex, ey });
        }
        if (y.eyes === 6) { ekle('goz', 'goz_nokta', 100 - gx, gy, gk * 1.05); ekle('goz', 'goz_yay', 100 + gx, gy + 1, gk); }
        else if (y.eyes !== null) {
            const [ad, k, dy = 0, ayna] = GOZ[y.eyes];
            cift('goz', 'goz_' + ad, gx, gy + dy, gk * k, null, ayna);
            if (y.eyes === 9) cift('goz', 'damla', gx + 3 * gk, gy + 23 * gk, gk * 0.72);
        }
        if (y.brow) {
            const [ad, don, yukari, ex, ey] = KAS[y.brow], buyuk = y.eyes === 10 ? 5 : y.eyes === 5 || y.eyes === 7 ? 2 : 0;
            cift('kas', ad, gx + 1, Y.kas - (yukari + buyuk) * gk, gk, { don: don * Math.PI / 180, ex, ey }, true);
        }
        for (const i of taki) {
            if (i === 1) ekle('taki', 'gozluk', 100, gy, gx / 28);
            if (i === 2) ekle('taki', 'gunes', 100, gy + 1, gx / 28 * 1.02);
            if (i === 3) ekle('taki', 'sapka', 100, Y.bas[0], Y.bas[1] * 1.14 / SAPKA_EN);
            if (i === 4) { const k = Y.bas[1] / TAC_EN; ekle('taki', 'tac', 100, Y.bas[0], k, { ey: Math.min(1, (Y.bas[0] + UST - 1) / (58 * k)) }); }   // geniş alında taç basılır: tepesi tuvalden taşmasın
            if (i === 6) ekle('taki', 'fiyonk', 100 + Y.bas[1] * 0.27, Y.bas[0] - 2, Math.min(0.92, Y.bas[1] / 118), { don: 0.26 });
            if (i === 7) ekle('taki', 'damla', 100 + gx + 4, gy + 24 * gk, gk * 0.92);
            if (i === 8) ekle('taki', 'damla', Y.ter[0], Y.ter[1], 0.8, { don: -0.35 });
            if (i === 10) ekle('taki', 'maske', 100, Y.agiz[0] - 1, Y.maske || 1);
        }
        return L;
    }

    // ---------------------------------------------------------------- düz şekiller (resim inmezse): 'yol|dolgu|çizgi|kalınlık'
    const K = '#2b2b2b';
    const DUZ = {
        shape: [
            ['M22,105 a78,78 0 1 0 156,0 a78,78 0 1 0 -156,0 Z'],
            ['M34,104 a66,82 0 1 0 132,0 a66,82 0 1 0 -132,0 Z'],
            ['M16,108 a84,70 0 1 0 168,0 a84,70 0 1 0 -168,0 Z'],
            ['M66,36 h68 a38,38 0 0 1 38,38 v66 a38,38 0 0 1 -38,38 h-68 a38,38 0 0 1 -38,-38 v-66 a38,38 0 0 1 38,-38 Z'],
            ['M40,108 a60,84 0 1 0 120,0 a60,84 0 1 0 -120,0 Z'],
            ['M100,176 C44,134 32,82 58,58 C78,40 100,52 100,74 C100,52 122,40 142,58 C168,82 156,134 100,176 Z'],
        ],
        brow: [
            [],
            ['M62,68 h22 a2,2 0 0 1 2,2 v1 a2,2 0 0 1 -2,2 h-22 a2,2 0 0 1 -2,-2 v-1 a2,2 0 0 1 2,-2 Z|K', 'M116,68 h22 a2,2 0 0 1 2,2 v1 a2,2 0 0 1 -2,2 h-22 a2,2 0 0 1 -2,-2 v-1 a2,2 0 0 1 2,-2 Z|K'],
            ['M60,73 Q73,64 86,71||K|5', 'M114,71 Q127,64 140,73||K|5'],
            ['M58,62 L86,75||K|6', 'M142,62 L114,75||K|6'],
            ['M62,64 h22 a4,4 0 0 1 4,4 v0 a4,4 0 0 1 -4,4 h-22 a4,4 0 0 1 -4,-4 v-0 a4,4 0 0 1 4,-4 Z|K', 'M116,64 h22 a4,4 0 0 1 4,4 v0 a4,4 0 0 1 -4,4 h-22 a4,4 0 0 1 -4,-4 v-0 a4,4 0 0 1 4,-4 Z|K'],
            ['M60,74 L86,64||K|5', 'M140,74 L114,64||K|5'],
            ['M60,60 Q73,50 86,58||K|3.5', 'M114,58 Q127,50 140,60||K|3.5'],
        ],
        eyes: [
            ['M64,92 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|K', 'M120,92 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|K'],
            ['M57,92 a15,15 0 1 0 30,0 a15,15 0 1 0 -30,0 Z|#fff|K|2', 'M66,94 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|K', 'M67,89 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 Z|#fff', 'M113,92 a15,15 0 1 0 30,0 a15,15 0 1 0 -30,0 Z|#fff|K|2', 'M122,94 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|K', 'M123,89 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 Z|#fff'],
            ['M60,94 Q72,84 84,94||K|4', 'M116,94 Q128,84 140,94||K|4'],
            ['M72,98.5 C58.5,85.5 67,77.4 72,86 C77,77.4 85.5,85.5 72,98.5 Z|#FF4D6D', 'M128,98.5 C114.5,85.5 123,77.4 128,86 C132.9,77.4 141.5,85.5 128,98.5 Z|#FF4D6D'],
            ['M72,80L75.2,87.6L83.4,88.3L77.1,93.7L79.1,101.7L72,97.4L64.9,101.7L66.9,93.7L60.6,88.3L68.8,87.6Z|#FFD93D|#E0A800|1', 'M128,80L131.2,87.6L139.4,88.3L133.1,93.7L135.1,101.7L128,97.4L120.9,101.7L122.9,93.7L116.6,88.3L124.8,87.6Z|#FFD93D|#E0A800|1'],
            ['M59,92 a13,13 0 1 0 26,0 a13,13 0 1 0 -26,0 Z|#fff|K|2', 'M67,92 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z|K', 'M115,92 a13,13 0 1 0 26,0 a13,13 0 1 0 -26,0 Z|#fff|K|2', 'M123,92 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z|K'],
            ['M64,92 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|K', 'M116,92 Q128,84 140,92||K|4'],
            ['M60,90 Q72,86 84,90||K|3', 'M67,95 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z|K', 'M116,90 Q128,86 140,90||K|3', 'M123,95 a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0 Z|K'],
            ['M62,83 L80,92 L62,101||K|5', 'M138,83 L120,92 L138,101||K|5'],
            ['M59,90 a13,13 0 1 0 26,0 a13,13 0 1 0 -26,0 Z|#fff|K|2', 'M65,92 a7,7 0 1 0 14,0 a7,7 0 1 0 -14,0 Z|K', 'M70,104 Q67,118 72,119 Q77,118 74,104 Z|#7BDFF2', 'M115,90 a13,13 0 1 0 26,0 a13,13 0 1 0 -26,0 Z|#fff|K|2', 'M121,92 a7,7 0 1 0 14,0 a7,7 0 1 0 -14,0 Z|K', 'M126,104 Q123,118 128,119 Q133,118 130,104 Z|#7BDFF2'],
            ['M54,92 a18,18 0 1 0 36,0 a18,18 0 1 0 -36,0 Z|#fff|K|2', 'M62,94 a11,11 0 1 0 22,0 a11,11 0 1 0 -22,0 Z|K', 'M64,88 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 Z|#fff', 'M110,92 a18,18 0 1 0 36,0 a18,18 0 1 0 -36,0 Z|#fff|K|2', 'M118,94 a11,11 0 1 0 22,0 a11,11 0 1 0 -22,0 Z|K', 'M120,88 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 Z|#fff'],
        ],
        mouth: [
            ['M72,132 Q100,154 128,132||K|5'],
            ['M70,128 Q100,136 130,128 Q120,162 100,162 Q80,162 70,128 Z|#7a2233', 'M80,131 Q100,134 120,131 Q112,141 100,141 Q88,141 80,131 Z|#fff'],
            ['M72,146 Q100,128 128,146||K|5'],
            ['M87,142 a13,17 0 1 0 26,0 a13,17 0 1 0 -26,0 Z|#7a2233'],
            ['M74,130 Q100,150 126,130||K|5', 'M89,147 a11,9 0 1 0 22,0 a11,9 0 1 0 -22,0 Z|#FF7A99'],
            ['M76,140 L124,140||K|5'],
            ['M68,130 Q100,142 132,130 Q100,166 68,130 Z|#fff|K|4'],
            ['M90,138 Q100,128 110,138 Q100,148 90,138 Z|#FF7A99'],
            ['M66,127 Q100,172 134,127 Z|#7a2233', 'M76,130 Q100,138 124,130 Q112,142 100,142 Q88,142 76,130 Z|#fff'],
            ['M70,138 Q77,128 84,138 Q91,148 98,138 Q105,128 112,138 Q119,148 130,136||K|4.5'],
            ['M92,140 a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 Z|#7a2233'],
        ],
        accessory: [
            [],
            ['M52,92 a20,20 0 1 0 40,0 a20,20 0 1 0 -40,0 Z||#3b3b3b|3', 'M108,92 a20,20 0 1 0 40,0 a20,20 0 1 0 -40,0 Z||#3b3b3b|3', 'M92,92 L108,92||#3b3b3b|3'],
            ['M60,80 h24 a8,8 0 0 1 8,8 v8 a8,8 0 0 1 -8,8 h-24 a8,8 0 0 1 -8,-8 v-8 a8,8 0 0 1 8,-8 Z|#222', 'M116,80 h24 a8,8 0 0 1 8,8 v8 a8,8 0 0 1 -8,8 h-24 a8,8 0 0 1 -8,-8 v-8 a8,8 0 0 1 8,-8 Z|#222', 'M92,88 L108,88||#222|4'],
            ['M42,54 Q100,18 158,54 L158,60 L42,60 Z|#E63946', 'M38,57 h124 a4,4 0 0 1 4,4 v1 a4,4 0 0 1 -4,4 h-124 a4,4 0 0 1 -4,-4 v-1 a4,4 0 0 1 4,-4 Z|#C1121F'],
            ['M55,54 L70,30 L85,48 L100,26 L115,48 L130,30 L145,54 Z|#FFD93D|#E0A800|2', 'M96,26 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 Z|#FF6B6B'],
            ['M45,120 a11,11 0 1 0 22,0 a11,11 0 1 0 -22,0 Z|#FF8FAB', 'M133,120 a11,11 0 1 0 22,0 a11,11 0 1 0 -22,0 Z|#FF8FAB'],
            ['M100,42 L76,31 L79,53 Z|#FF5D8F', 'M100,42 L124,31 L121,53 Z|#FF5D8F', 'M94,42 a6,6 0 1 0 12,0 a6,6 0 1 0 -12,0 Z|#E63973'],
            ['M128,106 Q123,124 130,127 Q137,124 132,106 Z|#7BDFF2'],
            ['M150,52 Q144,68 152,71 Q160,68 154,52 Z|#7BDFF2'],
            ['M150,120.5 C136.5,107.5 145.1,99.4 150,108 C154.9,99.4 163.5,107.5 150,120.5 Z|#FF4D6D'],
            ['M58,116 Q100,106 142,116 L139,150 Q100,164 61,150 Z|#A0E7E5|#5BC0C0|2', 'M58,120 L40,110||#5BC0C0|2', 'M142,120 L160,110||#5BC0C0|2'],
        ],
    };
    const TUR = { govde: 'shape', agiz: 'mouth', goz: 'eyes', kas: 'brow' };
    function duzYol(ctx, L, dolgu) {
        if (typeof Path2D === 'undefined') return;
        ctx.lineCap = ctx.lineJoin = 'round';
        for (const s of L) {
            const [d, f, c, w] = s.split('|'), p = new Path2D(d);
            if (dolgu || f) { ctx.fillStyle = dolgu || (f === 'K' ? K : f); ctx.fill(p); }
            if (dolgu || c) { ctx.strokeStyle = dolgu ? 'rgba(58,46,16,.55)' : c === 'K' ? K : c; ctx.lineWidth = dolgu ? 2.5 : Number(w) || 1; ctx.stroke(p); }
        }
    }
    function duzKatman(ctx, y, ad) {
        if (ad === 'yanak' || ad === 'taki') { for (const i of [y.accessory, y.bas]) if (i && (i === 5 || i === 9) === (ad === 'yanak')) duzYol(ctx, DUZ.accessory[i]); return; }
        const t = TUR[ad];
        if (y[t] !== null) duzYol(ctx, DUZ[t][y[t]], ad === 'govde' ? M.COLORS[y.color] : '');
    }

    // ---------------------------------------------------------------- keçeyi boyama
    // Yüz orta gri çekildi: parlaklık renkle çarpılır; griden açık yerler (dikiş ipi, ışık) beyaza kayar. Aynı yüz bir kez boyanır.
    const ORTA = 196, bellek = new Map();
    function boyali(ad, renk, en, boy) {
        const o = [ad, renk, en, boy].join(), v = bellek.get(o);
        if (v) return v;
        const c = document.createElement('canvas'), p = G.olcu(ad);
        c.width = en; c.height = boy;
        const x = c.getContext('2d', { willReadFrequently: true }), k = en / p.w;
        x.imageSmoothingQuality = 'high';
        if (!G.ciz(x, ad, -p.x * k, -p.y * k, k)) return null;
        const r = [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16));
        try {
            const d = x.getImageData(0, 0, en, boy), b = d.data, T = [0, 1, 2].map((j) => Uint8ClampedArray.from({ length: 256 }, (_, l) => (l <= ORTA ? r[j] * (0.10 + 0.90 * l / ORTA) : r[j] + (255 - r[j]) * Math.pow((l - ORTA) / (255 - ORTA), 1.25))));
            for (let i = 0; i < b.length; i += 4) if (b[i + 3]) { const l = b[i + 1]; b[i] = T[0][l]; b[i + 1] = T[1][l]; b[i + 2] = T[2][l]; }
            x.putImageData(d, 0, 0);
        } catch (e) { return null; }
        if (bellek.size > 160) bellek.delete(bellek.keys().next().value);
        bellek.set(o, c);
        return c;
    }
    /** Boyalı parçayı (yüz, cep) dayanağıyla çizer. s: tuvalin birim başına pikseli */
    function boyaliCiz(ctx, ad, renk, x, y, k, s) {
        const p = G.olcu(ad), en = Math.max(1, Math.round(p.w * k * s)), boy = Math.max(1, Math.round(p.h * k * s)), c = boyali(ad, renk, en, boy);
        if (!c) return false;
        ctx.drawImage(c, x + p.x * k, y + p.y * k, p.w * k, p.h * k);
        return true;
    }

    const oran = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    /** stil: tuvalin ekrandaki boyunu da yaz (css'in germediği tuvaller) */
    function ac(c, en, boy, stil) {
        const o = oran(), w = Math.round(en * o), h = Math.round(boy * o);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        if (stil) { c.style.width = en + 'px'; c.style.height = boy + 'px'; }
        const ctx = c.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingQuality = 'high';
        return ctx;
    }
    /** Parçanın keçeye düşürdüğü yumuşak gölge */
    function golge(ctx, s, acik) { ctx.shadowColor = acik ? 'rgba(74,38,30,.42)' : 'transparent'; ctx.shadowBlur = acik ? 3.2 * s : 0; ctx.shadowOffsetY = acik ? 2 * s : 0; }

    function altGolge(ctx, s, dy, blur, renk) { ctx.shadowColor = renk; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = dy * s; ctx.shadowBlur = blur * s; }
    function katmanCiz(ctx, y, ad, s, buyuk) {
        if (!resimli()) { duzKatman(ctx, y, ad); return; }
        for (const p of parcalar(y)) {
            if (p.katman !== ad) continue;
            if (ad === 'govde') { golge(ctx, 0, false); if (buyuk) altGolge(ctx, s, 2.6, 3.4, 'rgba(80,44,20,.38)'); boyaliCiz(ctx, p.ad, M.COLORS[y.color], p.x, p.y, p.k, s); } else { golge(ctx, s, true); G.ciz(ctx, p.ad, p.x, p.y, p.k, p.a || undefined); }
        }
        golge(ctx, 0, false);
    }
    function yuzAc(c, px, stil) { const ctx = ac(c, px, px, stil), s = c.width / ALAN; ctx.setTransform(s, 0, 0, s, SOL * s, UST * s); return [ctx, s]; }
    function yuz(c, y, px, stil) { const [ctx, s] = yuzAc(c, px, stil); for (const ad of KATMANLAR) katmanCiz(ctx, y, ad, s); return c; }
    /** Sahnedeki büyük yüzün katı. Gövdenin gölgesi tuvale bir kez çizilir: css süzgeci her karede yeniden hesaplanıyordu */
    function katman(c, y, ad, px) { const [ctx, s] = yuzAc(c, px); katmanCiz(ctx, y, ad, s, ad === 'govde'); return c; }

    /** Tebeşir çizgileri: dikilecek parçanın yeri */
    function tebesir(c, y, turler, px) {
        const [ctx] = yuzAc(c, px), Y = YER[y.shape], [gx, gy, gk] = Y.goz;
        if (typeof Path2D === 'undefined') return;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.setLineDash([5.5, 6]);
        ctx.shadowColor = 'rgba(74,38,30,.85)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
        const ciz = (p) => { ctx.beginPath(); p(); ctx.stroke(); };
        for (const t of turler) {
            if (t === 'mouth') ciz(() => ctx.ellipse(100, Y.agiz[0], 27 * Y.agiz[1], 12 * Y.agiz[1], 0, 0, 7));
            for (const e of [-1, 1]) {
                if (t === 'eyes') ciz(() => ctx.ellipse(100 + e * gx, gy, 15 * gk, 15 * gk, 0, 0, 7));
                if (t === 'brow') ciz(() => { ctx.moveTo(100 + e * (gx + 14 * gk), Y.kas - 1); ctx.quadraticCurveTo(100 + e * gx, Y.kas - 9, 100 + e * (gx - 14 * gk), Y.kas - 1); });
            }
        }
    }

    // ---------------------------------------------------------------- seçenek düğmesindeki parça
    const BOLGE = { brow: [100, 78, 98, 62], eyes: [100, 95, 106, 56], mouth: [100, 138, 82, 52], shape: [100, 100, 178, 178], accessory: [100, 100, 140, 140] };
    const TAKI_BOLGE = { 1: [100, 94, 124, 50], 2: [100, 94, 128, 58], 3: [100, 24, 134, 66], 4: [100, 24, 118, 66], 5: [100, 121, 134, 40], 6: [130, 45, 80, 56], 7: [134, 118, 30, 40], 8: [148, 64, 34, 40], 9: [149, 121, 34, 34], 10: [100, 138, 124, 60] };
    function parca(c, tur, i, en, boy, renk) {
        const y = { shape: 0, color: 0, brow: 0, eyes: null, mouth: null, accessory: 0 }, B = tur === 'accessory' ? TAKI_BOLGE[i] || BOLGE.accessory : BOLGE[tur];
        if (tur === 'color') { y.color = i; y.shape = 0; } else y[tur] = i;
        const ctx = ac(c, en, boy, true), o = c.width / en, b = B || BOLGE.shape, k = Math.min(en / b[2], boy / b[3]), s = k * o;
        ctx.setTransform(s, 0, 0, s, c.width / 2 - b[0] * s, c.height / 2 - b[1] * s);
        if (tur === 'shape' || tur === 'color') { if (tur === 'shape') y.color = renk || 0; katmanCiz(ctx, y, 'govde', s); return c; }
        if (tur === 'brow') { ctx.globalAlpha = 0.34; katmanCiz(ctx, { ...y, brow: 0, eyes: 0 }, 'goz', s); ctx.globalAlpha = 1; }   // gözle birlikte: kaş olduğu anlaşılsın
        if (tur === 'accessory') katmanCiz(ctx, y, 'yanak', s);
        katmanCiz(ctx, y, KATMAN[tur], s);
        return c;
    }

    /** Koala: poz = bekle · goster · dusun · dik · sevin. Resim inmediyse boş kalır (süs; bilgi balonda yazar). */
    function koala(c, poz, boy) {
        const ctx = ac(c, boy * 144 / 114, boy, true), s = c.height / 114;
        ctx.setTransform(s, 0, 0, s, 0, 0);
        if (G) G.ciz(ctx, 'koala_' + poz, 62, 107, 1);
    }
    /** Gösteren el (harf-tanima'dan hazır); parmak ucu sol üstte */
    function isaret(c, boy) {
        const ctx = ac(c, boy, boy, true), p = G && G.olcu('el');
        if (!p) return;
        const s = c.height / (p.h + 4);
        ctx.setTransform(s, 0, 0, s, 2 * s, 2 * s);
        G.ciz(ctx, 'el', -p.x, -p.y, 1);
    }
    /** Keçe cep; dayanak ağzının ortası */
    function cep(c, renk, en, boy) {
        const ctx = ac(c, en, boy), s = c.width / 124;
        ctx.setTransform(s, 0, 0, c.height / 68, 0, 0);               // en-boy serbest: panoda cep basıktır, yüzlere yer kalır
        if (var_('parca')) { altGolge(ctx, s, 1.6, 2.6, 'rgba(50,40,20,.4)'); boyaliCiz(ctx, 'cep', renk, 62, 6, 1, s); return; }
        if (typeof Path2D === 'undefined') return;
        ctx.fillStyle = renk; ctx.fill(new Path2D('M4,3 h116 v16 h-3 v20 a26,26 0 0 1 -26,26 h-58 a26,26 0 0 1 -26,-26 v-20 h-3 Z'));
    }

    return { ALAN, KATMANLAR, KATMAN, YER, hazirla, parcalar, yuz, katman, parca, tebesir, koala, isaret, cep, resimli };
})();
