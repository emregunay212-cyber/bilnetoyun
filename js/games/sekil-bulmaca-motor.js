/* ============================================
   ŞEKİL BULMACA MOTORU — DOM'suz; tests/sekil-bulmaca-motor.mjs Node'da dener
   --------------------------------------------
   Şekiller köşe listesidir ve BİR KEZ burada tanımlanır: oyuk, parça, doğruluk ve Blender çizimi (tools/blender/oyunlar/sekil-bulmaca.py)
   aynı listeyi kullanır. Tahta 120 × 100 birimdir; y aşağı artar; açı derece, saat yönü (CSS ile aynı). Dayanak noktası ağırlık merkezidir.
     cevre(ad)              köşeleri yuvarlatılmış çevre (boy 1)            kutu(ad, boy, don)   {x0,y0,x1,y1} dayanağa göre
     bolum(no, rnd)         o bölümün üç tahtası
     dene(T, p, x, y, pay)  p parçası (x, y)'ye bırakılırsa → { s: 'oturdu'|'sekil'|'boy'|'yon'|'yer'|'bos', yer, oyuk, yeni }; oturduysa T'ye işler
     yerler(T, p)           p'nin şu an oturabileceği yerler; birleştirmede kalan parçalarla tamamlanabilen her diziliş
     yerlesim(T, E, Y)      E × Y piksellik alanda tahta, tepsi ve parçaların yerleri (dik ve yatık ekran)
     yildiz(ilk, secimli)   ilk seferde doğru konan parçaların payı → 1-3 yıldız (son kalan parça seçim değildir, sayılmaz)
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.SekilMotor = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const W = 120, H = 100, KENAR = 4, PI2 = Math.PI * 2, K3 = Math.sqrt(3) / 2;
    const yay = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });

    // ---------------------------------------------------------------- şekiller (ham köşeler; bakisim: kaç derecede bir kendine benzer, 0: her açıda)
    const SEKIL = {
        daire: { ad: 'Daire', bakisim: 0, P: yay(0, 0, 0.5, 0.5, 0, 355, 71), kose: [[0, 0]] },
        kare: { ad: 'Kare', bakisim: 90, P: [[0, 0], [1, 0], [1, 1], [0, 1]] },
        ucgen: { ad: 'Üçgen', bakisim: 120, P: [[0, K3], [0.5, 0], [1, K3]] },
        dikdortgen: { ad: 'Dikdörtgen', bakisim: 180, P: [[0, 0], [1, 0], [1, 0.5], [0, 0.5]] },
        oval: { ad: 'Oval', bakisim: 180, P: yay(0, 0, 0.5, 0.32, 0, 355, 71) },
        yildiz: { ad: 'Yıldız', bakisim: 72, P: Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.27 : 0.53, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; }), r: 0.05 },
        kalp: { ad: 'Kalp', bakisim: 360, r: 0.09, P: Array.from({ length: 61 }, (_, i) => i).filter((i) => Math.abs(i - 30.5) > 6 || i === 30).map((i) => { const t = i === 30 ? Math.PI : PI2 * i / 61; return [16 * Math.sin(t) ** 3 / 32, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32]; }) },
        altigen: { ad: 'Altıgen', bakisim: 60, P: Array.from({ length: 6 }, (_, i) => [0.5 * Math.cos(i * Math.PI / 3), 0.5 * Math.sin(i * Math.PI / 3)]) },
        yarimdaire: { ad: 'Yarım daire', bakisim: 360, P: yay(0, 0, 0.5, 0.5, 180, 360, 36), kose: [[0, 0]] },
        eskenar: { ad: 'Eşkenar dörtgen', bakisim: 180, P: [[0, 0], [K3, -0.5], [2 * K3, 0], [K3, 0.5]] },
        yamuk: { ad: 'Yamuk', bakisim: 360, P: [[0, K3 / 2], [0.25, 0], [0.75, 0], [1, K3 / 2]] },
        dikucgen: { ad: 'Üçgen', bakisim: 360, P: [[0, 0], [0.5, -0.5], [1, 0]], r: 0.032 },
        ceyrek: { ad: 'Çeyrek daire', bakisim: 360, P: [[0, 0]].concat(yay(0, 0, 1, 1, -90, 0, 18)), kose: [[0, 0]] },
    };
    const RENK = ['#E4483C', '#F28A1E', '#F6C324', '#43A84A', '#2F86D9', '#8C57C9', '#EC609D'];

    function alan(P) { let s = 0; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); }
    function agirlik(P) {
        let s = 0, x = 0, y = 0;
        for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], k = a[0] * b[1] - b[0] * a[1]; s += k; x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k; }
        return [x / (3 * s), y / (3 * s)];
    }
    /** Sivri köşeleri küçük bir yayla yuvarlar; sık noktalı eğrilere dokunmaz. */
    function yuvarlat(P, r) {
        const C = [], n = P.length;
        for (let i = 0; i < n; i++) {
            const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
            const aci = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv))));
            if (Math.PI - aci < 0.4) { C.push(b); continue; }
            const d = Math.min(r / Math.tan(aci / 2), lu * 0.45, lv * 0.45), p = [b[0] + u[0] / lu * d, b[1] + u[1] / lu * d], q = [b[0] + v[0] / lv * d, b[1] + v[1] / lv * d];
            for (let k = 0; k <= 6; k++) { const t = k / 6, m = 1 - t; C.push([m * m * p[0] + 2 * m * t * b[0] + t * t * q[0], m * m * p[1] + 2 * m * t * b[1] + t * t * q[1]]); }
        }
        return C;
    }
    for (const k in SEKIL) {
        const s = SEKIL[k], m = agirlik(s.P), tasi = (p) => [p[0] - m[0], p[1] - m[1]];
        const kose = s.kose || s.P;
        s.P = s.P.map(tasi); s.kose = kose.map(tasi); s.alan = alan(s.P); s.cevre = yuvarlat(s.P, s.r || 0.045);
        s.R = Math.max(...s.P.map((p) => Math.hypot(...p)));
    }
    const cevre = (ad) => SEKIL[ad].cevre;
    function cevir(P, boy, don, x, y) { const a = (don || 0) * Math.PI / 180, c = Math.cos(a) * boy, s = Math.sin(a) * boy; return P.map((p) => [p[0] * c - p[1] * s + (x || 0), p[0] * s + p[1] * c + (y || 0)]); }
    function kutu(ad, boy, don) { const Q = cevir(SEKIL[ad].cevre, boy, don), X = Q.map((q) => q[0]), Y = Q.map((q) => q[1]); return { x0: Math.min(...X), y0: Math.min(...Y), x1: Math.max(...X), y1: Math.max(...Y) }; }
    function icinde(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
    /** Şeklin iki açısı gözle aynı mı? (kare 90°, daire her açıda) */
    function esAci(ad, a, b) { const q = SEKIL[ad].bakisim; if (!q) return true; const d = ((a - b) % q + q) % q; return d < 1 || q - d < 1; }

    function rastgele(tohum) { let a = tohum >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const sec = (rnd, L) => L[Math.floor(rnd() * L.length)];
    function karistir(rnd, L) { const D = L.slice(); for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } return D; }

    // ---------------------------------------------------------------- tahta kurma
    const DUZEN = {
        3: [{ S: 41, Y: [[33, 28], [87, 28], [60, 73]] }, { S: 41, Y: [[60, 27], [33, 72], [87, 72]] }, { S: 37, Y: [[25, 30], [60, 70], [95, 30]] }],
        4: [{ S: 41, Y: [[33, 27.5], [87, 27.5], [33, 73], [87, 73]] }],
        5: [{ S: 35, Y: [[21.5, 28], [60, 28], [98.5, 28], [40, 73], [80, 73]] }, { S: 35, Y: [[40, 27], [80, 27], [21.5, 72], [60, 72], [98.5, 72]] }],
    };
    const PAYI = { kare: 0.88, daire: 0.95, yildiz: 1.02, eskenar: 1.04, dikdortgen: 1.04, oval: 1.04, yamuk: 1.04, dikucgen: 1.04, yarimdaire: 1.04 };   // göze eşit iri görünsünler
    /** Şekli (cx, cy) merkezli S'lik kareye sığdırır. */
    function oturt(ad, S, cx, cy, don, boy) {
        const q = kutu(ad, 1, don), b = boy || S * (PAYI[ad] || 1) / Math.max(q.x1 - q.x0, q.y1 - q.y0);
        return { sekil: ad, boy: b, don: don || 0, x: cx - (q.x0 + q.x1) / 2 * b, y: cy - (q.y0 + q.y1) / 2 * b };
    }
    /** Tepsideki sıra oyukların sırasıyla bire bir aynı olmaz. */
    function tepsiSirasi(rnd, P) { let D; do D = karistir(rnd, P); while (P.length > 2 && D.every((p, i) => p === P[i])); return D; }
    function tahtaKur(rnd, tur, oyuklar, ek) {
        oyuklar.forEach((o, i) => { o.id = i; o.dolu = false; o.ad = o.ad || SEKIL[o.sekil].ad; });
        const parca = oyuklar.map((o, i) => ({ id: i, sekil: o.sekil, boy: o.boy, don: o.basDon === undefined ? o.don : o.basDon, adim: o.adim || 0, renk: o.renk, ad: o.ad, yanlis: 0, takilma: 0, deneme: {}, yer: null }));
        oyuklar.forEach((o) => { delete o.basDon; });
        return { tur, oyuklar, parcalar: tepsiSirasi(rnd, parca), ...ek };
    }
    function duz(rnd, adlar, renkler, donus, duzen) {
        const d = duzen || sec(rnd, DUZEN[adlar.length]), Y = d.Y;
        return tahtaKur(rnd, 'oyuk', adlar.map((ad, i) => {
            const D = donus ? donus(ad, i) : null, o = oturt(ad, d.S, Y[i][0], Y[i][1], D ? D.don : 0);
            o.renk = renkler[i % renkler.length];
            if (D && D.adim) { o.adim = D.adim; o.basDon = D.bas; }
            return o;
        }));
    }

    function bolum1(rnd) {
        const K = karistir(rnd, [['daire', 'kare', 'ucgen'], ['ucgen', 'daire', 'dikdortgen'], ['kare', 'ucgen', 'daire']]).map((a) => karistir(rnd, a));
        const D = karistir(rnd, DUZEN[3]);                 // üç tahtanın dizilişi de ayrı: aynı üç şekil iki kez gelse bile tahta değişir
        return K.map((a, i) => duz(rnd, a, karistir(rnd, RENK), null, D[i]));
    }
    function bolum2(rnd) {
        const Y = karistir(rnd, ['yildiz', 'kalp', 'altigen', 'yarimdaire', 'eskenar']);
        return [['kare', 'dikdortgen', Y[0], Y[1]], ['daire', 'oval', Y[2], Y[3], 'ucgen'], [Y[4], ...karistir(rnd, [Y[0], Y[1], Y[2], 'oval', 'kare', 'ucgen']).slice(0, 4)]]
            .map((a) => duz(rnd, karistir(rnd, a), karistir(rnd, RENK), null));
    }

    // ---- 3. bölüm: parçalar bir oyuncak olur. [şekil, boy, x, y, açı, renk]; (x, y) kutusunun ortasıdır
    const [KIRMIZI, TURUNCU, SARI, YESIL, MAVI, MOR, PEMBE] = RENK;
    const OYUNCAK = {
        ev: { ad: 'Ev', soz: 'Evi yap.', P: [['dikucgen', 68, 43, 29, 0, KIRMIZI], ['kare', 43, 43, 70.5, 0, SARI], ['oval', 41, 98, 59, 90, YESIL], ['daire', 26, 98, 20, 0, TURUNCU]] },
        tekne: { ad: 'Tekne', soz: 'Tekneyi yap.', P: [['yarimdaire', 80, 60, 74.5, 180, KIRMIZI], ['dikucgen', 58, 82.5, 31, 225, SARI], ['dikucgen', 41, 43, 37, 135, TURUNCU], ['daire', 24, 103, 16, 0, PEMBE]] },
        kedi: { ad: 'Kedi', soz: 'Kediyi yap.', P: [['daire', 41, 36.5, 44, 0, TURUNCU], ['ucgen', 27, 17.6, 19.4, -40, KIRMIZI], ['ucgen', 27, 55.4, 19.4, 40, KIRMIZI], ['oval', 60, 72, 76, 0, TURUNCU], ['oval', 36, 104, 42, -68, SARI]] },
        roket: { ad: 'Roket', soz: 'Roketi yap.', P: [['ucgen', 32, 60, 18, 0, KIRMIZI], ['dikdortgen', 52, 60, 61, 90, MAVI], ['dikucgen', 34, 87.5, 75, 225, TURUNCU], ['dikucgen', 34, 32.5, 75, 135, TURUNCU], ['yildiz', 27, 101, 26, 0, SARI], ['daire', 27, 19, 33, 0, MOR]] },
        balik: { ad: 'Balık', soz: 'Balığı yap.', P: [['oval', 76, 47, 62, 0, TURUNCU], ['ucgen', 34, 102, 62, -90, KIRMIZI], ['dikucgen', 38, 52, 25, 0, SARI], ['daire', 26, 17, 21, 0, MAVI]] },
        robot: { ad: 'Robot', soz: 'Robotu yap.', P: [['kare', 31, 50, 19.5, 0, SARI], ['dikdortgen', 62, 50, 53, 0, MAVI], ['daire', 24, 32, 84, 0, KIRMIZI], ['daire', 24, 68, 84, 0, KIRMIZI], ['kalp', 28, 102, 28, 0, PEMBE]] },
    };
    function oyuncakTahtasi(rnd, k) {
        const t = OYUNCAK[k];
        return tahtaKur(rnd, 'oyuk', t.P.map((p) => Object.assign(oturt(p[0], 0, p[2], p[3], p[4], p[1]), { renk: p[5] })), { oyuncak: k, ad: t.ad, soz: t.soz });
    }
    function bolum3(rnd) {
        return karistir(rnd, Object.keys(OYUNCAK)).slice(0, 3).sort((a, b) => OYUNCAK[a].P.length - OYUNCAK[b].P.length).map((k) => oyuncakTahtasi(rnd, k));
    }

    const BOYLU = ['daire', 'kare', 'ucgen', 'yildiz', 'kalp', 'altigen'];
    function bolum4(rnd) {
        const A = karistir(rnd, BOYLU), R = karistir(rnd, RENK);
        const sira = (ad, boylar, y, renk) => {
            const B = karistir(rnd, boylar.map((S, i) => ({ S, ad: (boylar.length === 3 ? ['Küçük ', 'Orta ', 'Büyük '] : ['Küçük ', 'Büyük '])[i] + SEKIL[ad].ad.toLocaleLowerCase('tr') })));
            const bos = (W - boylar.reduce((t, b) => t + b, 0)) / (boylar.length + 1);
            let x = bos;
            return B.map((b) => { const q = kutu(ad, 1, 0), o = oturt(ad, 0, x + b.S / 2, y, 0, b.S / Math.max(q.x1 - q.x0, q.y1 - q.y0)); x += b.S + bos; o.ad = b.ad; o.renk = renk; return o; });
        };
        // ilk tahta: tek şeklin üç boyu, iri; büyüğün yanı ve küçüklerin sırası değişir
        const ayna = rnd() < 0.5, ters = rnd() < 0.5, ilk = [[54, 32, 50, 'Büyük '], [40, 87, ters ? 72 : 28, 'Orta '], [28, 87, ters ? 23 : 77, 'Küçük ']].map(([S, x, y, b]) => {
            const q = kutu(A[0], 1, 0), o = oturt(A[0], 0, ayna ? W - x : x, y, 0, S / Math.max(q.x1 - q.x0, q.y1 - q.y0));
            o.ad = b + SEKIL[A[0]].ad.toLocaleLowerCase('tr'); o.renk = R[0]; return o;
        });
        return [
            tahtaKur(rnd, 'oyuk', ilk),
            tahtaKur(rnd, 'oyuk', [...sira(A[1], [24, 33, 43], 28, R[1]), ...sira(A[2], [25, 38], 75, R[2])]),
            tahtaKur(rnd, 'oyuk', [...sira(A[3], [25, 38], 25, R[3]), ...sira(A[4], [24, 33, 43], 72, R[4])]),
        ];
    }

    function bolum5(rnd) {
        const R = () => karistir(rnd, RENK);
        /** Oyuk açısı + parçanın gelişte ters duran açısı: dokundukça adım adım döner, doğru açıya mutlaka uğrar. */
        const yon = (adimlar, oyukYonu) => (ad) => {
            const adim = adimlar[ad] || 0, don = adim && oyukYonu ? adim * Math.floor(rnd() * (360 / adim)) : 0;
            if (!adim) return { don: 0 };
            const n = Math.round(360 / adim), K = [];
            for (let k = 1; k < n; k++) if (!esAci(ad, 0, k * adim)) K.push(k);
            const az = K.filter((k) => k <= 3);
            return { don, adim, bas: ((don - sec(rnd, az) * adim) % 360 + 360) % 360 };
        };
        const A1 = { dikdortgen: 90, ucgen: 90, yarimdaire: 90, kalp: 90, oval: 90 }, A2 = { kare: 45, kalp: 90, oval: 90, yarimdaire: 90, ucgen: 90, dikdortgen: 90 }, A3 = { dikdortgen: 45, oval: 45, eskenar: 45, yamuk: 90, ceyrek: 90, kare: 45, dikucgen: 90, yildiz: 36, kalp: 90 };
        const ilk = karistir(rnd, ['ucgen', 'yarimdaire', 'kalp']).slice(0, 2);
        return [
            duz(rnd, karistir(rnd, ['dikdortgen', ...ilk]), R(), yon(A1)),
            duz(rnd, karistir(rnd, ['kare', 'daire', ...karistir(rnd, ['kalp', 'oval', 'yarimdaire', 'ucgen']).slice(0, 2)]), R(), yon(A2)),
            duz(rnd, karistir(rnd, ['yamuk', sec(rnd, ['dikdortgen', 'oval', 'eskenar']), ...karistir(rnd, ['ceyrek', 'dikucgen', 'yildiz', 'kalp', 'kare']).slice(0, 3)]), R(), yon(A3, true)),
        ];
    }

    // ---------------------------------------------------------------- 6. bölüm: bütün oyuk, 2-4 parça. Bütün dizilişler kafes üstünde aranır.
    /** Hedefin düğümleri (parça köşelerinin gelebileceği noktalar) ve hücreleri (köşelerine yakın üç nokta: bir parça hücreyi ya bütün alır ya hiç almaz). a: hedefin boyu. */
    function kafes(ad, a) {
        const D = [], C = [], P = cevir(SEKIL[ad].P, a, 0);
        const hucre = (u) => { const m = [0, 1].map((k) => (u[0][k] + u[1][k] + u[2][k]) / 3); C.push(u.map((p) => [m[0] + (p[0] - m[0]) * 0.8, m[1] + (p[1] - m[1]) * 0.8])); };
        if (ad === 'kare') {
            const x0 = -a / 2, h = a / 2;
            for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) D.push([x0 + i * h, x0 + j * h]);
            for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (const [a1, b1, a2, b2] of [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]) hucre([[x0 + (i + 0.5) * h, x0 + (j + 0.5) * h], [x0 + (i + a1) * h, x0 + (j + b1) * h], [x0 + (i + a2) * h, x0 + (j + b2) * h]]);
        } else if (ad === 'daire') { D.push([0, 0]); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) hucre([[0, 0], [x * a / 2, 0], [0, y * a / 2]]); } else {
            const U = [];
            if (ad === 'altigen') { D.push([0, 0], ...P); P.forEach((p, i) => U.push([[0, 0], p, P[(i + 1) % 6]])); }
            if (ad === 'ucgen') { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [p, q, r] = P, pq = m(p, q), qr = m(q, r), rp = m(r, p); D.push(p, q, r, pq, qr, rp); U.push([p, pq, rp], [pq, q, qr], [rp, qr, r], [pq, qr, rp]); }
            U.forEach(hucre);
        }
        return { D, C, P, alan: SEKIL[ad].alan * a * a, adim: ad === 'kare' ? 45 : ad === 'daire' ? 90 : 30 };
    }
    const esYer = (a, b) => a.sekil === b.sekil && Math.abs(a.boy - b.boy) < 0.6 && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && esAci(a.sekil, a.don, b.don);
    /** parcalar: [[şekil, boy]…] → hedefi tam örten bütün dizilişler [[yer…]…] (yerler hedefin dayanağına göre). */
    function dizilisler(ad, a, parcalar) {
        const F = kafes(ad, a), hucre = F.alan / F.C.length, bellek = {};
        const koyuslar = (s, b) => bellek[s + b] || (bellek[s + b] = (() => {
            const L = [], kac = Math.round(SEKIL[s].alan * b * b / hucre);
            for (let don = 0; don < 360; don += F.adim) for (const k of cevir(SEKIL[s].kose, b, don)) for (const d of F.D) {
                const y = { sekil: s, boy: b, don, x: d[0] - k[0], y: d[1] - k[1] };
                if (L.some((z) => esYer(z, y))) continue;
                const Q = cevir(SEKIL[s].P, b, don, y.x, y.y), H_ = [];
                let kirik = false;
                F.C.forEach((c, i) => { const n = c.filter((q) => icinde(Q, q[0], q[1])).length; if (n === 3) H_.push(i); else if (n) kirik = true; });
                const tasan = cevir(SEKIL[s].P, b * 0.98, don, y.x, y.y).some((q) => !icinde(F.P, q[0], q[1]));
                if (!kirik && H_.length === kac && !tasan) L.push(Object.assign(y, { h: H_, no: s + L.length }));
            }
            return L;
        })());
        const sonuc = {}, dolu = new Set();
        (function ara(kalan, secilen) {
            if (!kalan.length) { if (dolu.size === F.C.length) sonuc[secilen.map((y) => y.no).sort().join('/')] = secilen.slice(); return; }
            const bos = F.C.findIndex((_, i) => !dolu.has(i)), denendi = new Set();
            kalan.forEach((p, i) => {
                if (denendi.has(p[0] + p[1])) return;
                denendi.add(p[0] + p[1]);
                for (const y of koyuslar(p[0], p[1])) {
                    if (!y.h.includes(bos) || y.h.some((q) => dolu.has(q))) continue;
                    y.h.forEach((q) => dolu.add(q)); secilen.push(y);
                    ara(kalan.filter((_, j) => j !== i), secilen);
                    secilen.pop(); y.h.forEach((q) => dolu.delete(q));
                }
            });
        })(parcalar, []);
        return Object.values(sonuc).map((L) => L.map((y) => ({ sekil: y.sekil, boy: y.boy, don: y.don, x: y.x, y: y.y })));
    }
    // hedef şekil: [[parça, hedef boyuna oranı]…]
    const K2 = Math.SQRT2;
    const TARIF = {
        kare_ucgen: ['kare', [['dikucgen', K2], ['dikucgen', K2]]], kare_dik: ['kare', [['dikdortgen', 1], ['dikdortgen', 1]]], kare_kare: ['kare', [['kare', 0.5], ['kare', 0.5], ['kare', 0.5], ['kare', 0.5]]], kare_karma: ['kare', [['dikdortgen', 1], ['kare', 0.5], ['kare', 0.5]]],
        daire_yarim: ['daire', [['yarimdaire', 1], ['yarimdaire', 1]]], daire_ceyrek: ['daire', [['yarimdaire', 1], ['ceyrek', 0.5], ['ceyrek', 0.5]]],
        altigen_yamuk: ['altigen', [['yamuk', 1], ['yamuk', 1]]], altigen_eskenar: ['altigen', [['eskenar', 0.5], ['eskenar', 0.5], ['eskenar', 0.5]]], altigen_karma: ['altigen', [['yamuk', 1], ['eskenar', 0.5], ['ucgen', 0.5]]],
        ucgen_yamuk: ['ucgen', [['yamuk', 1], ['ucgen', 0.5]]], ucgen_karma: ['ucgen', [['eskenar', 0.5], ['ucgen', 0.5], ['ucgen', 0.5]]],
    };
    function birlesim(rnd, L) {
        const R = karistir(rnd, RENK), parca = [];
        const hedefler = L.map(([tarif, S, cx, cy], i) => {
            const [ad, P] = TARIF[tarif], o = oturt(ad, 0, cx, cy, 0, S), hepsi = dizilisler(ad, S, P.map((p) => [p[0], p[1] * S])), D = sec(rnd, hepsi);
            D.forEach((y) => parca.push({ id: parca.length, hedef: i, sekil: y.sekil, boy: y.boy, don: y.don, adim: 0, renk: R[parca.length % R.length], ad: SEKIL[y.sekil].ad, yanlis: 0, takilma: 0, deneme: {}, yer: null }));
            // yalnız eldeki parçaların AÇISIYLA kurulabilen dizilişler kalır (bu bölümde parça döndürülmez)
            const tip = (y) => { const b = SEKIL[y.sekil].bakisim; return y.sekil + '|' + y.boy.toFixed(1) + '|' + (b ? Math.round(((y.don % b) + b) % b) : 0); }, imza = (T) => T.map(tip).sort().join('/');
            return { id: i, sekil: ad, ad: SEKIL[ad].ad, boy: S, don: 0, x: o.x, y: o.y, dolu: false, diziler: hepsi.filter((T) => imza(T) === imza(D)).map((T) => T.map((y) => ({ ...y, x: y.x + o.x, y: y.y + o.y, tip: tip(y) }))) };
        });
        return { tur: 'birlesim', oyuklar: hedefler, parcalar: tepsiSirasi(rnd, parca) };
    }
    function bolum6(rnd) {
        const yer = karistir(rnd, [31, 89]);
        const ikinci = sec(rnd, [['altigen_yamuk', 'daire_ceyrek'], ['altigen_eskenar', 'ucgen_yamuk'], ['altigen_eskenar', 'kare_dik'], ['altigen_yamuk', 'kare_kare']].map((c) => c.slice()));
        const buyuk = sec(rnd, [['kare_karma', 82, 60, 50], ['altigen_karma', 98, 60, 50], ['ucgen_karma', 98, 60, 50]]);
        const EN = { kare: 48, daire: 52, altigen: 56, ucgen: 56 }, koy = (t, x) => [t, EN[TARIF[t][0]], x, 50];
        return [birlesim(rnd, [koy('kare_ucgen', yer[0]), koy('daire_yarim', yer[1])]), birlesim(rnd, [koy(ikinci[0], yer[1]), koy(ikinci[1], yer[0])]), birlesim(rnd, [buyuk])];
    }

    const BOLUM = [
        { kur: bolum1, soz: 'Şekilleri yerine koy.' }, { kur: bolum2, soz: 'Her şekli yerine koy.' }, { kur: bolum3, soz: 'Oyuncağı yap.' },
        { kur: bolum4, soz: 'Büyük mü, küçük mü? Boyuna bak.', boylu: true }, { kur: bolum5, soz: 'Dokun, döndür, yerine koy.' }, { kur: bolum6, soz: 'Parçaları birleştir.' },
    ];
    const bolum = (no, rnd) => { const b = BOLUM[no - 1]; return b.kur(rnd || Math.random).map((T, i) => Object.assign(T, { bolum: no, no: i, soz: T.soz || b.soz, boylu: !!b.boylu })); };

    // ---------------------------------------------------------------- oynama
    const tipi = (p) => { const b = SEKIL[p.sekil].bakisim; return p.sekil + '|' + p.boy.toFixed(1) + '|' + (b ? Math.round(((p.don % b) + b) % b) : 0); };
    const boyUyar = (p, o) => p.sekil === o.sekil && Math.abs(p.boy - o.boy) < 0.6;
    /** p bu oyuğun parçası mı? Döndürülebilen parçada açı aranmaz; döndürülemeyende açı da tutmalı (kedinin sağ ve sol kulağı). */
    const uyuyor = (p, o) => boyUyar(p, o) && (p.adim > 0 || esAci(p.sekil, p.don, o.don));
    /** Birleştirmede: konmuş parçalarla çelişmeyen dizilişlerde p'ye uyan boş yerler (hangisi seçilirse seçilsin kalanlar sığar). */
    function yerler(T, p) {
        if (T.tur !== 'birlesim') return T.oyuklar.filter((o) => !o.dolu && uyuyor(p, o));
        const L = [], t = tipi(p);
        for (const h of T.oyuklar) {
            const konan = T.parcalar.filter((q) => q.yer && q.yer.oyuk === h.id).map((q) => q.yer);
            for (const D of h.diziler) {
                if (konan.some((k) => !D.some((y) => esYer(k, y)))) continue;
                for (const y of D) if (y.tip === t && !konan.some((k) => esYer(k, y)) && !L.some((z) => esYer(z, y))) L.push({ sekil: y.sekil, boy: y.boy, don: y.don, x: y.x, y: y.y, oyuk: h.id });
            }
        }
        return L;
    }
    const kutuda = (o, x, y, pay) => { const q = kutu(o.sekil, o.boy, o.don); return x > o.x + q.x0 - pay && x < o.x + q.x1 + pay && y > o.y + q.y0 - pay && y < o.y + q.y1 + pay; };
    const orta = (o) => { const q = kutu(o.sekil, o.boy, o.don); return [o.x + (q.x0 + q.x1) / 2, o.y + (q.y0 + q.y1) / 2]; };
    const kalan = (T) => T.parcalar.filter((p) => !p.yer).length;
    const bitti = (T) => kalan(T) === 0;

    function koy(T, p, y) {
        p.yer = { sekil: p.sekil, boy: p.boy, don: y.don, x: y.x, y: y.y, oyuk: y.oyuk === undefined ? y.id : y.oyuk };
        const o = T.oyuklar[p.yer.oyuk], ilk = !p.yanlis, secim = p.secimli === undefined ? kalan(T) > 0 : p.secimli;
        p.secimli = secim; p.ilk = ilk;
        o.dolu = T.tur !== 'birlesim' || T.parcalar.filter((q) => q.yer && q.yer.oyuk === o.id).length === o.diziler[0].length;
        return { s: 'oturdu', yer: p.yer, oyuk: o, yeni: true, tamam: o.dolu, bitti: bitti(T) };
    }
    /** yanlis: ayrı yanlışlar (yıldız için; aynısı bir kez sayılır) · takilma: bütün yanlış denemeler (yardım için; aynısı da sayılır). */
    function yanlis(T, p, s, oyuk, anahtar) {
        const yeni = !p.deneme[anahtar];
        p.deneme[anahtar] = 1; p.takilma++; p.sonYanlis = s;
        if (yeni) p.yanlis++;
        if (p.secimli === undefined) p.secimli = kalan(T) > 1;
        return { s, oyuk, yeni };
    }
    /** Belli bir oyuğa bırakma (dokun-dokun, klavye). Birleştirmede x, y verilirse o noktaya en yakın yer, verilmezse uyan ilk yer. */
    function deneOyuk(T, p, id, x, y, pay) {
        const o = T.oyuklar[id];
        if (p.yer || !o || o.dolu) return { s: 'bos' };
        if (T.tur === 'birlesim') {
            const Y = yerler(T, p).filter((q) => q.oyuk === id);
            if (!Y.length) return yanlis(T, p, 'sekil', o, 'h' + id);
            if (x === undefined) return koy(T, p, Y[0]);
            const u = (q) => { const m = orta(q); return Math.hypot(m[0] - x, m[1] - y); }, en = Y.reduce((a, b) => (u(b) < u(a) ? b : a));
            if (u(en) <= Math.max(pay || 0, p.boy * 0.42)) return koy(T, p, en);
            return yanlis(T, p, 'yer', o, 'h' + id + '_' + Math.round(x / 14) + '_' + Math.round(y / 14));
        }
        if (p.sekil !== o.sekil) return yanlis(T, p, 'sekil', o, 'o' + id);
        if (!boyUyar(p, o)) return yanlis(T, p, 'boy', o, 'o' + id);
        if (!esAci(p.sekil, p.don, o.don)) return yanlis(T, p, 'yon', o, 'y' + id + '_' + Math.round(p.don));
        return koy(T, p, o);
    }
    /** (x, y): parçanın ORTASININ bırakıldığı nokta. pay: parmak payı (tahta birimi). Yakındaki uygun oyuk, biraz daha yakındaki uygunsuzu yener. */
    function hedefBul(T, p, x, y, pay) {
        const A = T.oyuklar.filter((o) => !o.dolu && kutuda(o, x, y, pay)).map((o) => { const m = orta(o); return { o, u: Math.hypot(m[0] - x, m[1] - y), uygun: T.tur === 'birlesim' || uyuyor(p, o) }; }).sort((a, b) => a.u - b.u);
        if (!A.length) return null;
        const g = A.find((a) => a.uygun);
        return (g && g.u <= A[0].u * 1.35 + 4 ? g : A[0]).o;
    }
    function dene(T, p, x, y, pay) { const o = p.yer ? null : hedefBul(T, p, x, y, pay); return o ? deneOyuk(T, p, o.id, x, y, pay) : { s: 'bos' }; }
    /** İkinci yanlış denemeden sonraki yardım: '' yok · 'yer' doğru oyuk parlar · 'cevir' oyuğu bildi, yönü ters: parlayan oyuk sorunu anlatmaz, el parçayı döndürmeyi gösterir. */
    function yardim(T, p) {
        if (p.yer || p.takilma < 2) return '';
        return p.sonYanlis === 'yon' && !yerler(T, p).some((q) => esAci(p.sekil, p.don, q.don)) ? 'cevir' : 'yer';
    }
    function dondur(p) { if (p.adim && !p.yer) p.don = (p.don + p.adim) % 360; return p.don; }

    function yildiz(ilk, secimli) { const o = secimli ? ilk / secimli : 1; return o >= 0.9 ? 3 : o >= 0.7 ? 2 : 1; }
    /** Bölümün bütün tahtalarından: { ilk, secimli, yildiz } */
    function sonuc(tahtalar) { const P = tahtalar.flatMap((T) => T.parcalar).filter((p) => p.secimli), ilk = P.filter((p) => p.ilk).length; return { ilk, secimli: P.length, yildiz: yildiz(ilk, P.length) }; }

    // ---------------------------------------------------------------- yerleşim: tahta ile tepsi birlikte en iri hâlini alır (kap pikseli)
    /** Parçanın görünen kutusu, dayanağına göre ortası (x, y); döndürülebilen parça her açıda sığsın diye karedir. */
    function parcaKutusu(p) { if (p.adim) { const R = SEKIL[p.sekil].R * p.boy; return { w: 2 * R, h: 2 * R, x: 0, y: 0 }; } const q = kutu(p.sekil, p.boy, p.don); return { w: q.x1 - q.x0, h: q.y1 - q.y0, x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2 }; }
    /** Parçanın en uzun yeri (birim): küçük ekranda da görünür kalsın diye yerleşim buna bakar. */
    const capi = (p) => { const s = SEKIL[p.sekil]; if (!s.cap) { let en = 0; for (const a of s.cevre) for (const b of s.cevre) en = Math.max(en, Math.hypot(a[0] - b[0], a[1] - b[1])); s.cap = en; } return s.cap * p.boy; };
    /** n öğeyi G × Y alana satır satır dizer. L: her satırın öğe sıraları. Sığmazsa null. */
    function satirDiz(K, L, G, Y, u, enAz, bos) {
        const en = (i) => Math.max(enAz, K[i].w * u), boy = (i) => Math.max(enAz, K[i].h * u), yuk = L.map((S) => Math.max(...S.map(boy))), top = yuk.reduce((a, b) => a + b, 0) + bos * (L.length + 1);
        if (top > Y || L.some((S) => S.reduce((t, i) => t + en(i), 0) + bos * (S.length + 1) > G)) return null;
        const D = [], ara = (Y - top) / (L.length + 1) + bos; let y = ara;
        L.forEach((S, r) => { const g = (G - S.reduce((t, i) => t + en(i), 0)) / (S.length + 1); let x = g; S.forEach((i) => { D[i] = [x + en(i) / 2, y + yuk[r] / 2]; x += en(i) + g; }); y += yuk[r] + ara; });
        return D;
    }
    const bolmeler = {};                                 // n öğenin art arda bütün bölünüşleri
    const bolme = (n) => bolmeler[n] || (bolmeler[n] = Array.from({ length: 1 << (n - 1) }, (_, m) => { const L = [[0]]; for (let i = 1; i < n; i++) { if (m >> (i - 1) & 1) L.push([]); L[L.length - 1].push(i); } return L; }));
    /** Parçaları tepsiye dizer: satır ya da sütun, tepsideki sırayla ya da boya göre; en iri sığan ölçek (en çok 1, `taban`dan büyük) kazanır. */
    function tepsiDiz(K, G, Y, u, enAz, bos, taban) {
        const n = K.length, sira = K.map((_, i) => i), boya = (f) => sira.slice().sort((a, b) => f(K[b]) - f(K[a])), ters = K.map((k) => ({ w: k.h, h: k.w }));
        const S = [[sira, 0], [sira, 1], [boya((k) => k.h), 0], [boya((k) => k.w), 1]];
        for (let s = 1; s > taban; s -= 0.03) {
            let iyi = null;
            for (const [L, sutun] of S) {
                for (const B of bolme(n)) {
                    const B2 = B.map((q) => q.map((i) => L[i])), D = sutun ? satirDiz(ters, B2, Y, G, u * s, enAz, bos) : satirDiz(K, B2, G, Y, u * s, enAz, bos);
                    if (!D) continue;
                    const gen = B2.map((q) => q.reduce((t, i) => t + Math.max(enAz, (sutun ? K[i].h : K[i].w) * u * s), 0)), puan = Math.max(...gen) - Math.min(...gen) + Math.abs(B.length - Math.sqrt(n * (sutun ? G / Y : Y / G))) * 30;
                    if (!iyi || puan < iyi.puan) iyi = { puan, D: sutun ? D.map((q) => [q[1], q[0]]) : D };
                }
                if (iyi) break;                          // önce tepsinin kendi sırası denenir: yerler rastgele kalır
            }
            if (iyi) return { s, Y: iyi.D };
        }
        return null;
    }
    /** E × Y: oyun alanı. → { dik, u: tahta biriminin pikseli, s: tepsideki ölçek, k: tepsi çerçevesi, ust, tahta, tepsi: kutular, Y: parçaların ortaları, enAz } */
    function yerlesim(T, E, Y) {
        return (T.boylu && yerlestir(T, E, Y, 0.99)) || yerlestir(T, E, Y, 0.3);      // boy sorulan bölümde parça tepside de GERÇEK boyundadır: küçültülse büyük parça orta oyuğa benzerdi
    }
    function yerlestir(T, E, Y, taban) {
        const dik = E / Y < 1.08, TW = W + 2 * KENAR, TH = H + 2 * KENAR, K = T.parcalar.map(parcaKutusu), kucuk = Math.min(E, Y), g = Math.max(6, Math.min(22, kucuk * 0.022)), enAz = kucuk < 330 ? 56 : 64, enKucuk = Math.min(...T.parcalar.map(capi));
        let en = null;
        const dene = (u, B, pay) => {
            const ic = Math.max(9, 7.4 * B.k), ust = u * pay; if (en && ust <= en.puan) return;
            const d = tepsiDiz(K, B.tepsi.w - 2 * ic, B.tepsi.h - 2 * ic, u, enAz, Math.max(2, g * 0.35), taban); if (!d) return;
            const puan = u * Math.pow(d.s, 0.5) * Math.min(1, enKucuk * u * d.s / 58) ** 2 * pay;
            if (!en || puan > en.puan) en = { ...B, u, enAz, puan, s: d.s, Y: d.Y.map((q) => [q[0] + B.tepsi.x + ic, q[1] + B.tepsi.y + ic]) };
        };
        if (dik) {
            const ust = Math.round(Math.max(Y < 480 ? 58 : Y < 560 ? 66 : 76, Math.min(150, Y * 0.128)));
            for (let u = (E - 2 * g) / TW, u0 = u; u > u0 * 0.5; u *= 0.97) {
                const by = TH * u, bos = Y - ust - by - 3 * g; if (bos < 70) continue;
                const th = Math.min(bos, 100 * u), fazla = (bos - th) / 3, tw = Math.min(E - 2 * g, Math.max(TW * u * 1.12, Math.min(E - 2 * g, 360)));
                dene(u, { dik, k: Math.min(3.2, tw / 165), ust: { x: g, y: g * 0.6 + fazla * 0.5, w: E - 2 * g, h: ust }, tahta: { x: (E - TW * u) / 2, y: ust + g + fazla }, tepsi: { x: (E - tw) / 2, y: ust + 2 * g + by + 2 * fazla, w: tw, h: th } }, 1);
            }
        } else {
            const sol = Math.round(Math.max(100, Math.min(400, E * (Y < 420 ? 0.165 : 0.175))));
            for (let u = (Y - 2 * g) / TH, u0 = u; u > u0 * 0.5; u *= 0.97) for (const [gen, pay] of [[72, 1], [92, 0.99], [115, 0.98]]) {
                const bx = TW * u, bos = E - sol - bx - 4 * g; if (bos < 100) continue;
                const tw = Math.min(bos, gen * u), fazla = (bos - tw) / 4, y0 = (Y - TH * u) / 2;
                dene(u, { dik, k: Math.min(6, u, tw / 34), ust: { x: g + fazla, y: y0, w: sol, h: TH * u }, tahta: { x: sol + 2 * g + 2 * fazla, y: y0 }, tepsi: { x: sol + 3 * g + 3 * fazla + bx, y: y0, w: tw, h: TH * u } }, pay);
                if (tw === bos) break;
            }
        }
        return en;
    }

    return { W, H, KENAR, SEKIL, RENK, OYUNCAK, BOLUM, TARIF, cevre, cevir, kutu, icinde, alan, esAci, rastgele, bolum, dizilisler, yerler, dene, deneOyuk, hedefBul, yardim, dondur, orta, bitti, kalan, yildiz, sonuc, uyuyor, yerlesim, parcaKutusu, capi };
});
