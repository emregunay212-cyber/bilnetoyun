/* ============================================
   DOKUMA ATÖLYESİ ÇİZİMİ (Tetris) — tuval: tezgâh, yamalar, kilim, mekik, uçan sıralar, yumaklar, Zıp
   --------------------------------------------
   C = TetrisCizim
   C.ac()                              resimleri ister (yamalar önce); inmezse motifler kodla, düz renkle çizilir
   C.yerlesim({E, Y, W, H, dok, …})    ekran boyundan bütün yerler: kare HER ZAMAN kare, tezgâhın üstüne hiçbir şey binmez
   C.parca(x, h, yön, X, Y, k)         bir parça · C.kilim(x, desen, n, X, Y, k, ayar)  n sırası dokunmuş kilim
   S = C.sahne(tuval)                  oyun sahnesi: S.kur(yer, D, desen) · S.olay(o) · S.adim(dt) · S.ciz()
   Yama resimleri 64 × 64 ve dikişsizdir; dış kenardaki dikiş, parçanın bağ maskesine göre burada eklenir (tek kumaş görünür).
   ============================================ */
/* global OyunGorsel, TetrisMotor */
window.TetrisCizim = (function () {
    'use strict';

    const M = TetrisMotor, PI = Math.PI;
    const RENK = { I: '#2C4A7C', O: '#B5382F', T: '#E7A92E', S: '#5F7F48', Z: '#6E3F66', J: '#3C8C8C', L: '#D9733A', '.': '#F3E6CC', '#': '#C9B79A' };
    const RESIM = { I: 'yama_i', O: 'yama_o', T: 'yama_t', S: 'yama_s', Z: 'yama_z', J: 'yama_j', L: 'yama_l', '.': 'yama_krem', '#': 'yama_eski' };
    const ZB = 54;                                       // Zıp'ın resimdeki boyu (çizim pikseli)
    const DIKIS = '#4A2E1C', KREM = '#F6EAD2', SAFRAN = '#FFC247';
    const AZALT = window.matchMedia('(prefers-reduced-motion: reduce)');
    const kis = (v, a, b) => Math.max(a, Math.min(b, v)), ara = (a, b, t) => a + (b - a) * t;
    const yumusa = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) * (2 - 2 * t) / 2);

    // Motifler 16 × 16 dokuma çizelgesi (tools/blender/oyunlar/tetris.py MOTIF ile aynı); x sağa, y aşağı
    const u = (v) => Math.abs(v - 7.5);
    const MOTIF = {
        I: (x, y) => Math.abs(y - 4 - u(x)) < 2.1,
        O: (x, y) => { const d = u(x) + u(y); return (d >= 5 && d <= 7) || d <= 2; },
        T: (x, y) => { const a = u(x), b = u(y); return (Math.max(a, b) <= 3.5 || a + b <= 6) && a + b > 1; },
        S: (x, y) => { const a = u(x); return a <= 5.5 && [1, 6.6].some((k) => y - k - a >= 0 && y - k - a < 2.6); },
        Z: (x, y) => x >= 2 && y >= 2 && x < 14 && y < 14 && [3, 4].includes(Math.floor((x - 2) / 3) + Math.floor((y - 2) / 3)),
        J: (x, y) => x >= 2 && x <= 13 && [2, 3, 7, 8, 12, 13].includes(y),
        L: (x, y) => { const d = [2, 3, 4, 5, 10, 11, 12, 13], k = [2, 5, 10, 13]; return d.includes(x) && d.includes(y) && !(k.includes(x) && k.includes(y)); },
    };

    // ================================================================ resimler ve yama önbelleği
    let G = null, resimli = false;
    const kucukler = {}, onbellek = new Map();
    function tuval(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
    function ac(hazirOlunca) {
        if (!G) { if (!(window.OYUN_GORSEL && window.OYUN_GORSEL.tetris)) return; G = OyunGorsel.ac('tetris', { once: [] }); }
        const t = ['yama', 'zip'].map((s) => G.yukle(s).then(() => { tazele(); if (hazirOlunca) hazirOlunca(s); }, () => { /* resim yok: düz renkle oynanır */ }));
        return Promise.all(t);
    }
    function tazele() {
        const r = !!(G && G.resim('yama'));
        if (r !== resimli) { resimli = r; onbellek.clear(); for (const k in kucukler) delete kucukler[k]; }
        return resimli;
    }
    const resimVar = (sayfa) => !!(G && G.resim(sayfa));
    /** Resmin yarı yarıya küçültülmüş boyları: 192 pikselden 17'ye tek adımda inmek motifi kırıştırır. */
    function kucuk(ad, px, w, h) {
        const L = kucukler[ad] = kucukler[ad] || [];
        if (!L.length) { const c = tuval(w, h); G.ciz(c.getContext('2d'), ad, -G.olcu(ad).x * w / G.olcu(ad).w, -G.olcu(ad).y * h / G.olcu(ad).h, w / G.olcu(ad).w); L.push(c); }
        while (L[L.length - 1].width / 2 >= px && L[L.length - 1].width > 4) { const a = L[L.length - 1], c = tuval(a.width / 2, a.height / 2), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, c.width, c.height); L.push(c); }
        for (let i = L.length - 1; i > 0; i--) if (L[i].width >= px) return L[i];
        return L[0];
    }
    function kumas(x, h, px) {                          // kenarsız yama
        if (resimli) { x.imageSmoothingQuality = 'high'; x.drawImage(kucuk(RESIM[h], px, 192, 192), 0, 0, px, px); return; }
        x.fillStyle = RENK[h]; x.fillRect(0, 0, px, px);
        const f = MOTIF[h], b = px / 16;
        x.fillStyle = h === 'T' ? '#7A4A12' : KREM;
        if (f) for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (f(i, j)) x.fillRect(Math.floor(i * b), Math.floor(j * b), Math.ceil(b), Math.ceil(b));
    }
    /** Köşesi iki yanı da açık olan kare yuvarlanır. */
    function koseli(x, m, px, r) {
        const a = !(m & 1), b = !(m & 2), c = !(m & 4), d = !(m & 8), k = (v) => (v ? r : 0);
        x.beginPath();
        x.moveTo(k(d && a), 0); x.lineTo(px - k(a && b), 0); if (a && b) x.arcTo(px, 0, px, r, r);
        x.lineTo(px, px - k(b && c)); if (b && c) x.arcTo(px, px, px - r, px, r);
        x.lineTo(k(c && d), px); if (c && d) x.arcTo(0, px, 0, px - r, r);
        x.lineTo(0, k(d && a)); if (d && a) x.arcTo(0, 0, r, 0, r);
        x.closePath();
    }
    /** tur: 'dolu' yama · 'golge' konacağı yer · 'kilim' dikişsiz kumaş */
    function kare(h, m, px, tur) {
        const ad = h + m + tur + px;
        let c = onbellek.get(ad);
        if (c) return c;
        if (onbellek.size > 900) onbellek.clear();
        c = tuval(px, px);
        const x = c.getContext('2d'), t = Math.max(1.5, px * 0.105), r = px * 0.16;
        if (tur === 'kilim') kumas(x, h, px);
        else if (tur === 'golge') {
            koseli(x, m, px, r); x.fillStyle = RENK[h]; x.globalAlpha = 0.22; x.fill(); x.globalAlpha = 1;
            x.strokeStyle = h === 'T' ? '#9A6A10' : RENK[h]; x.lineWidth = Math.max(1.5, px * 0.09); x.setLineDash([px * 0.2, px * 0.13]); x.lineDashOffset = -px * 0.065;
            const i = x.lineWidth / 2, cz = (a, b, d, e) => { x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); };
            if (!(m & 1)) cz(0, i, px, i); if (!(m & 2)) cz(px - i, 0, px - i, px); if (!(m & 4)) cz(0, px - i, px, px - i); if (!(m & 8)) cz(i, 0, i, px);
        } else {
            x.save(); koseli(x, m, px, r); x.clip();
            kumas(x, h, px);
            const s = resimli && px >= 22 ? kucuk('dikis', px, 256, 40) : null;
            for (let i = 0; i < 4; i++) {
                if (m & (1 << i)) continue;
                x.save(); x.translate(px / 2, px / 2); x.rotate(i * PI / 2); x.translate(-px / 2, -px / 2);
                x.fillStyle = DIKIS; x.globalAlpha = s ? 0.75 : 1; x.fillRect(0, 0, px, t * (s ? 0.75 : 0.92)); x.globalAlpha = 1;
                if (s) x.drawImage(s, 0, 0, px, t * 1.12);
                x.restore();
            }
            x.restore();
        }
        onbellek.set(ad, c);
        return c;
    }
    /** x'in ölçeği o anki cihaz oranıdır; kare cihaz pikseline tam oturursa keskin çıkar. */
    const oran = (x) => { const t = x.getTransform(); return Math.hypot(t.a, t.b); };
    function parca(x, h, yon, X, Y, k, tur, ex) {
        const px = Math.max(2, Math.round(k * oran(x) * (ex || 1)));
        for (const c of M.HUCRE[h][yon]) x.drawImage(kare(h, c.m, px, tur || 'dolu'), X + c.x * k, Y + c.y * k, k, k);
    }
    /** Parçayı kutunun ortasına koyar (sıradaki, sepet, soru şıkları). */
    function ortala(x, h, X, Y, w, y_, k, tur, yon) {
        const L = M.HUCRE[h][yon || 0], a = Math.min(...L.map((c) => c.x)), b = Math.max(...L.map((c) => c.x)), c = Math.min(...L.map((q) => q.y)), d = Math.max(...L.map((q) => q.y)), o = oran(x), y = (v) => Math.round(v * o) / o;
        parca(x, h, yon || 0, y(X + (w - (b - a + 1) * k) / 2 - a * k), y(Y + (y_ - (d - c + 1) * k) / 2 - c * k), k, tur);
    }
    /** n sırası dokunmuş kilim. ayar: { hayalet: kalan desenin belirginliği, puskul: 0|1|2 (altın), soluk } */
    function kilim(x, desen, n, X, Y, k, ayar) {
        const a = ayar || {}, W = desen[0].length, N = desen.length, px = Math.max(1, Math.round(k * oran(x)));
        if (a.hayalet !== undefined && n < N) {
            x.fillStyle = '#F6EBD3'; x.fillRect(X, Y + n * k, W * k, (N - n) * k);
            x.globalAlpha = a.hayalet;
            for (let y = n; y < N; y++) for (let i = 0; i < W; i++) if (desen[y][i] !== '.') x.drawImage(kare(desen[y][i], 15, px, 'kilim'), X + i * k, Y + y * k, k, k);
            x.globalAlpha = 1;
            if (k >= 6) { x.strokeStyle = 'rgba(138,90,52,.22)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= W; i++) { x.moveTo(X + i * k, Y + n * k); x.lineTo(X + i * k, Y + N * k); } for (let y = n + 1; y <= N; y++) { x.moveTo(X, Y + y * k); x.lineTo(X + W * k, Y + y * k); } x.stroke(); }
        }
        for (let y = 0; y < n; y++) for (let i = 0; i < W; i++) x.drawImage(kare(desen[y][i], 15, px, 'kilim'), X + i * k, Y + y * k, k, k);
        if (n) { x.fillStyle = 'rgba(74,46,28,.55)'; const t = Math.max(0.7, k * 0.07); x.fillRect(X, Y, t, n * k); x.fillRect(X + W * k - t, Y, t, n * k); }
        if (a.puskul) puskul(x, a.puskul === 2, X, Y + n * k, W * k, k);
    }
    function puskul(x, altin, X, Y, w, k, ters) {
        const h = kis(k * 0.62, 3, 18), ad = altin ? 'puskul_altin' : 'puskul';
        x.save();
        if (ters) { x.translate(0, 2 * Y); x.scale(1, -1); }
        if (resimVar('yama') && h > 5) { const g = h * 64 / 24, r = kucuk(ad, g * oran(x), 256, 96); x.beginPath(); x.rect(X, Y - 1, w, h + 2); x.clip(); for (let i = 0; i < w; i += g) x.drawImage(r, X + i, Y - h * 0.06, g, h); } else { x.fillStyle = altin ? '#E7A92E' : '#EAD8B4'; const n = Math.max(3, Math.round(w / Math.max(3, h * 0.5))), b = w / n; for (let i = 0; i < n; i++) x.fillRect(X + (i + 0.22) * b, Y, b * 0.56, h); }
        x.restore();
    }

    // ================================================================ yerleşim
    /** Bütün ekran boyları tek yerden: tuval de düğmeler de bu ölçüleri kullanır. Birim css pikseli. */
    function yerlesim(a) {
        const { E, Y, W, H, N, dok, sepet } = a, o = a.oran || 1, dik = E / Y < 1.05, basik = !dik && Y < 480, yer = { E, Y, dik, basik, dok };
        const tam = (v) => Math.floor(v * o) / o;
        if (dik) {
            const sutun = Math.round(kis(E * 0.24, 76, 200)), dug = dok ? (E < 350 ? 60 : E < 600 ? 68 : 84) : 0, ust = 52, buyuk = E >= 600;
            const k = tam(Math.min((E - sutun - 40) / W, (Y - ust - dug - 56) / H, 56)), cer = kis(Math.round(k * 0.5), 12, 20), w = W * k, h = H * k;
            const alt = Y - (dug ? dug + 14 : 8), bos = alt - ust - h - 2 * cer;
            const x = tam((E - sutun - 12 - w) / 2), y = tam(ust + cer + Math.min(bos * 0.5, 60));
            Object.assign(yer, { k, cer, T: { x, y, w, h } });
            const sx = E - sutun - 8, L = yer, kp = Math.min((sutun - 14) / 4, 26);
            let q = Math.max(ust + 4, y - cer);
            L.siraKart = { x: sx, y: q, w: sutun, h: 24 + 3 * (2 * kp + 8) + 4 };
            L.siraYer = [0, 1, 2].map((i) => ({ x: sx, y: q + 24 + i * (2 * kp + 8), w: sutun, h: 2 * kp + 8, k: i ? kp * 0.86 : kp }));
            q += L.siraKart.h + 8;
            if (sepet) { const sh = kis(sutun * 1.02, 78, 150); L.sepet = { x: sx, y: q, w: sutun, h: sh, k: Math.min(sutun / 5.6, 24) }; q += sh + 8; }
            const kk = Math.floor(Math.min((sutun - 6) / W, (alt - q - 14) / N, 24) * o) / o;
            if (kk >= 3) { L.kilim = { x: tam(sx + (sutun - kk * W) / 2), y: tam(q + 4), k: kk }; q += kk * N + 24; }
            const zk = Math.min((alt - q - 6) / ZB, sutun / 40, 3.4);
            if (zk > 0.9) L.zip = { x: sx + sutun * 0.54, y: Math.min(alt - 2, q + ZB * zk + 14), k: zk };
            L.ad = { x: 10, y: 5, w: E - 74, dikey: false }; L.mola = { x: E - 52, y: 4, b: 44 };
            if (dug) { const g = 6, b = Math.min((E - 16 - 4 * g) / 5, 124), bx = (E - 5 * b - 4 * g) / 2; L.dugme = ['sol', 'sag', 'asagi', 'birak', 'cevir'].map((ad, i) => ({ ad, x: bx + i * (b + g), y: Y - dug - 8, w: b, h: dug })); }
            L.bildirim = { x: x + w / 2, y: y + h * 0.27, w: w }; L.buyuk = buyuk;
            return L;
        }
        const enAzYan = basik ? 176 : 236, k = tam(Math.min((Y - (basik ? 32 : 52)) / H, (E - 2 * enAzYan) / W, 64)), cer = basik ? 11 : kis(Math.round(k * 0.5), 14, 20), w = W * k, h = H * k;
        const x = tam((E - w) / 2), y = tam((Y - h) / 2), yan = x - cer - 10, L = Object.assign(yer, { k, cer, T: { x, y, w, h } });
        if (basik) {
            const db = dok ? Math.min(76, Y * 0.21 + 4) : 0, dw = Math.min(88, (yan - 20) / 2), ad = Math.min(148, yan * 0.46), alt = Y - (db ? db + 14 : 8);
            L.ad = { x: 8, y: 6, w: ad, dikey: true };
            const kk = Math.floor(Math.min((yan - ad - 16) / W, (alt - 26) / N, 30) * o) / o;
            L.kilim = { x: tam(yan - kk * W - 4), y: tam(12), k: kk };
            const zk = Math.min((alt - 92) / ZB, (yan - kk * W - 26) / 38, 2.4); if (zk > 0.9) L.zip = { x: 8 + 20 * zk, y: alt - 2, k: zk };
            const rx = x + w + cer + 10, rw = E - rx - 8, kp = Math.min((rw - 60) / 13, 15);
            L.mola = { x: E - 52, y: 6, b: 44 };
            L.siraKart = { x: rx, y: 6, w: rw - 52, h: 22 + 2 * kp + 12 };
            L.siraYer = [0, 1, 2].map((i) => ({ x: rx + 2 + i * (rw - 56) / 3, y: 6 + 22, w: (rw - 56) / 3, h: 2 * kp + 8, k: i ? kp * 0.86 : kp }));
            const sy = L.siraKart.y + L.siraKart.h + 8, sh = Math.min(alt - sy, 112);
            if (sepet) L.sepet = { x: rx, y: sy, w: Math.max(84, sh * 1.1), h: sh, k: Math.min(17, sh / 6) };
            if (dok) {
                const g = 6, uc = Math.min(88, (rw - 2 * g) / 3);
                L.dugme = [{ ad: 'sol', x: 8, w: dw }, { ad: 'sag', x: 8 + dw + g, w: dw }, { ad: 'asagi', x: E - 8 - 3 * uc - 2 * g, w: uc }, { ad: 'birak', x: E - 8 - 2 * uc - g, w: uc }, { ad: 'cevir', x: E - 8 - uc, w: uc }].map((d) => ({ ...d, y: Y - db - 8, h: db }));
            }
            L.bildirim = { x: x + w + cer - Math.max(w + 2 * cer, 236) / 2, y: y + h * 0.24, w: E - 20, en: Math.max(w + 2 * cer, 236) };
            return L;
        }
        const p = Math.min(yan - 8, 400), lx = x - cer - 14 - p, rx = x + w + cer + 14, db = dok ? 84 : 0, alt = Y - (db ? db + 26 : 14);
        L.ad = { x: lx, y: 16, w: p, dikey: true };
        const zk = kis(Y / 250, 1.7, 3.6), zh = ZB * zk, kust = 104, kk = Math.floor(Math.min(p * 0.9 / W, (alt - kust - 30 - (Y > 640 ? zh + 6 : 0)) / N, 58) * o) / o, kx = tam(lx + (p - kk * W) / 2);
        L.kilim = { x: Y > 640 ? kx : tam(lx + p - kk * W - 6), y: tam(kust + 12), k: kk };
        L.zip = Y > 640 ? { x: lx + p * 0.5, y: alt, k: zk } : { x: lx + 20 * zk, y: alt, k: zk };
        const kp = kis(Math.floor(k * 0.62), 16, 34), sw = Math.min(p, Math.max(150, 5.2 * kp));
        L.siraKart = { x: rx, y: 16, w: sw, h: 34 + 3 * (2 * kp + 16) + 4 };
        L.siraYer = [0, 1, 2].map((i) => ({ x: rx, y: 16 + 32 + i * (2 * kp + 16), w: sw, h: 2 * kp + 16, k: i ? kp * 0.86 : kp }));
        const sy = L.siraKart.y + L.siraKart.h + 14;
        if (sepet) { const sh = kis(alt - sy, 96, 170); L.sepet = { x: rx, y: sy, w: sw, h: sh, k: Math.min(kp * 0.9, sh / 6) }; }
        L.mola = { x: Math.min(E - 60, rx + p - 52), y: 16, b: 52 };
        const tx = rx + sw + 16;
        if (!dok && E - tx > 156) L.tuslar = { x: tx, y: alt - 258, w: Math.min(200, E - tx - 12), h: 258 };
        if (dok) { const g = 10, uc = Math.min(110, (p - 2 * g) / 3), iki = Math.min(130, (p - g) / 2); L.dugme = [{ ad: 'sol', x: lx, w: iki }, { ad: 'sag', x: lx + iki + g, w: iki }, { ad: 'asagi', x: rx + p - 3 * uc - 2 * g, w: uc }, { ad: 'birak', x: rx + p - 2 * uc - g, w: uc }, { ad: 'cevir', x: rx + p - uc, w: uc }].map((d) => ({ ...d, y: Y - db - 12, h: db })); }
        L.bildirim = { x: x + w / 2, y: y + h * 0.26, w: Math.max(w + 2 * cer, 330) };
        return L;
    }

    // ================================================================ sahne
    function sahne(cv) {
        const x = cv.getContext('2d');
        let o = 1, L = null, D = null, desen = null, zeminC = null, yiginC = null, yiginKirli = true, kirli = true, saat = 0;
        let gor = { x: 0, y: 0, y0: 0 }, ucan = [], mekikler = [], toz = [], yumaklar = [], cokus = null, vurus = 0, iz = null, kilimN = 0, kilimT = 9, dizi = [], zip = { ad: 'dur', t: 0 }, ipucu = null, tamam = null, yanan = 0, donT = 9;

        const oranBul = (E, Y) => { const d = Math.min(2, window.devicePixelRatio || 1); return Math.min(d, Math.max(1, Math.sqrt(7e6 / (E * Y)))); };
        function kur(yer, tezgah, desen_, n) {
            L = yer; D = tezgah; desen = desen_; o = yer.oran;
            const w = Math.round(L.E * o), h = Math.round(L.Y * o);
            if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
            cv.style.width = L.E + 'px'; cv.style.height = L.Y + 'px';
            zeminC = null; yiginC = null; yiginKirli = kirli = true;
            if (n !== undefined) { ucan = []; mekikler = []; toz = []; yumaklar = []; cokus = null; vurus = 0; iz = null; dizi = []; tamam = null; kilimN = n; kilimT = 9; zip = { ad: 'dur', t: 0 }; }
            if (D.parca) gor = { x: D.parca.x, y: D.parca.y };
        }
        const T = () => L.T, hx = (c) => T().x + c * L.k, hy = (r) => T().y + (r - D.GIZLI) * L.k;

        function zemin() {                              // tezgâh: çözgü, kirişler, dikmeler (bir kez çizilir)
            const c = L.cer, p = 8;
            zeminC = tuval((T().w + 2 * c + 2 * p) * o, (T().h + 2 * c + 2 * p) * o);
            const z = zeminC.getContext('2d'), k = L.k;
            z.setTransform(o, 0, 0, o, 0, 0); z.translate(p + c, p + c);
            z.fillStyle = 'rgba(60,34,16,.28)'; z.fillRect(-c + 1, 3, T().w + 2 * c - 2, T().h + c);
            z.fillStyle = KREM; z.fillRect(0, 0, T().w, T().h);
            const g = z.createLinearGradient(0, 0, 0, T().h); g.addColorStop(0, 'rgba(138,90,52,.20)'); g.addColorStop(0.06, 'rgba(138,90,52,0)');
            for (let i = 0; i < D.W; i++) {
                if (i % 2) { z.fillStyle = 'rgba(138,90,52,.055)'; z.fillRect(i * k, 0, k, T().h); }
                z.strokeStyle = 'rgba(138,90,52,.17)'; z.lineWidth = Math.max(0.6, k * 0.028); z.beginPath();
                for (let j = 0; j < 4; j++) { const q = (i + (j + 0.5) / 4) * k; z.moveTo(q, 0); z.lineTo(q, T().h); }
                z.stroke();
            }
            z.strokeStyle = 'rgba(138,90,52,.13)'; z.lineWidth = 1; z.beginPath(); for (let r = 1; r < D.H - D.GIZLI; r++) { z.moveTo(0, r * k); z.lineTo(T().w, r * k); } z.stroke();
            z.fillStyle = g; z.fillRect(0, 0, T().w, T().h);
            if (resimVar('yama')) {
                const dm = T().h + c, a = G.olcu('dikme').h;
                for (const q of [-c / 2, T().w + c / 2]) for (let y = -c / 2; y < dm - c / 2; y += a * c / 20) { z.save(); z.beginPath(); z.rect(q - c, -c / 2, 2 * c, dm); z.clip(); G.ciz(z, 'dikme', q, y + a * c / 40, c / 20); z.restore(); }
                for (const y of [-c / 2, T().h + c / 2]) kiris(z, -c - 5, y, T().w + 2 * c + 10, c * 1.24);
            } else { z.fillStyle = '#8A5A34'; z.fillRect(-c, -c, c, T().h + 2 * c); z.fillRect(T().w, -c, c, T().h + 2 * c); z.fillStyle = '#7A4C2A'; z.fillRect(-c - 5, -c, T().w + 2 * c + 10, c); z.fillRect(-c - 5, T().h, T().w + 2 * c + 10, c); }
        }
        /** Kiriş: iki ucu sabit, ortası uzar. */
        function kiris(z, X, y, w, h) {
            const m = G.olcu('kiris'), s = h / m.h, uc = Math.min(48 * s, w * 0.3), R = kucuk('kiris', w * o, 960, 960 * m.h / m.w), kx = R.width / m.w;
            z.drawImage(R, 0, 0, 48 * kx, R.height, X, y - h / 2, uc, h); z.drawImage(R, 60 * kx, 0, 200 * kx, R.height, X + uc - 0.5, y - h / 2, w - 2 * uc + 1, h); z.drawImage(R, R.width - 48 * kx, 0, 48 * kx, R.height, X + w - uc, y - h / 2, uc, h);
        }
        function yigin() {                              // duran yamalar
            yiginC = yiginC || tuval(T().w * o, T().h * o);
            const z = yiginC.getContext('2d'), px = Math.round(L.k * o);
            z.setTransform(1, 0, 0, 1, 0, 0); z.clearRect(0, 0, yiginC.width, yiginC.height);
            for (let r = D.GIZLI; r < D.H; r++) for (let c = 0; c < D.W; c++) { const q = D.G[r][c]; if (q) z.drawImage(kare(q.h, q.m, px, 'dolu'), c * px, (r - D.GIZLI) * px); }
            yiginKirli = false;
        }

        // ---------------------------------------------------------------- olaylar
        /** desenSira: dolan sıraların kilimdeki karşılıkları (Serbest'te çocuğun kendi renkleri). */
        function olay(e) {
            kirli = true;
            if (e.t === 'dogdu') { gor = { x: D.parca.x, y: D.parca.y - (AZALT.matches ? 0 : 0.6) }; donT = 9; }
            else if (e.t === 'cevir') { if (e.oldu) donT = 0; }
            else if (e.t === 'birak') { if (e.yol > 1) iz = { yol: e.yol, t: 0, h: null }; vurus = AZALT.matches ? 0 : 1; }
            else if (e.t === 'kilit') {
                yiginKirli = true;
                if (iz && !iz.h) { iz.h = e.h; iz.hucre = e.hucre; }
                if (e.birakti && !AZALT.matches) e.hucre.forEach((c) => { if (!(c.m & 4)) for (let i = 0; i < 2; i++) toz.push({ x: hx(c.x + Math.random()), y: hy(c.y + 1), vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 40, t: 0, om: 0.35 + Math.random() * 0.2, h: e.h }); });
            } else if (e.t === 'sira') {
                yiginKirli = true;
                e.satir.forEach((r, i) => { const d = e.desen[i]; mekikler.push({ r, t: -i * 55, d, yon: i % 2 ? -1 : 1 }); });
                zipYap('dokur');
            } else if (e.t === 'coktu') {
                yiginKirli = true;
                const L_ = mekikler; mekikler = [];
                cokus = AZALT.matches ? null : { satir: e.satir, t: 0 };
                L_.forEach((m, i) => { if (!m.d) return; if (AZALT.matches) { dizi.push(m.d); kilimN++; kilimT = 0; } else ucan.push({ d: m.d, X: T().x, Y: hy(m.r), t: -i * 70, sira: i }); });
            } else if (e.t === 'dugum') {
                yiginKirli = true;
                const s = L.sepet ? { x: L.sepet.x + L.sepet.w / 2, y: L.sepet.y + L.sepet.h * 0.6 } : { x: T().x + T().w / 2, y: T().y + T().h + 30 };
                e.hucre.forEach((c, i) => { if (c.y >= D.GIZLI) yumaklar.push({ x: hx(c.x + 0.5), y: hy(c.y + 0.5), h: c.h, m: c.m, t: -(D.H - c.y) * 9 - (i % 5) * 14, hx: s.x + (Math.random() - 0.5) * 30, hy: s.y }); });
                zipYap('dusun', 900);
            }
        }
        function zipYap(ad, ms) { zip = { ad, t: 0, ms }; kirli = true; }
        /** Sipariş bitti: kilim dalgalanır, püskülü takılır. */
        function kutla(puskulu) { tamam = { t: 0, puskul: puskulu || 1 }; zipYap('sevinc', 1e9); }
        function puskulTak(altin) { if (tamam) tamam.puskul = altin ? 2 : 1; kirli = true; }
        const mesgul = () => ucan.length > 0 || mekikler.length > 0 || yumaklar.length > 0;

        // ---------------------------------------------------------------- zaman
        function adim(dt) {
            saat += dt;
            const p = D.parca, sur = AZALT.matches;
            if (p) { const kx = sur ? 1 : 1 - Math.pow(0.0008, dt / 90), ky = sur ? 1 : 1 - Math.pow(0.0008, dt / 110); const ex = gor.x, ey = gor.y; gor.x = ara(gor.x, p.x, kx); gor.y = ara(gor.y, p.y, ky); if (Math.abs(gor.x - p.x) < 0.02) gor.x = p.x; if (Math.abs(gor.y - p.y) < 0.02) gor.y = p.y; if (ex !== gor.x || ey !== gor.y) kirli = true; }
            if (donT < 1) { donT += dt / 110; kirli = true; }
            if (vurus > 0) { vurus = Math.max(0, vurus - dt / 130); kirli = true; }
            if (iz) { iz.t += dt / 190; if (iz.t >= 1) iz = null; kirli = true; }
            for (const m of mekikler) { m.t += dt; kirli = true; }
            for (const q of toz) { q.t += dt / 1000; q.x += q.vx * dt / 1000; q.y += q.vy * dt / 1000; q.vy += 160 * dt / 1000; kirli = true; }
            toz = toz.filter((q) => q.t < q.om);
            for (const q of ucan) { q.t += dt; kirli = true; if (q.t >= 430) { dizi.push(q.d); kilimN++; kilimT = 0; q.bitti = true; } }
            ucan = ucan.filter((q) => !q.bitti);
            for (const q of yumaklar) { q.t += dt; kirli = true; }
            yumaklar = yumaklar.filter((q) => q.t < 640);
            if (cokus) { cokus.t += dt / 130; if (cokus.t >= 1) cokus = null; kirli = true; }
            if (kilimT < 1) { kilimT += dt / 260; kirli = true; }
            if (tamam) { tamam.t += dt / 900; if (tamam.t < 1.2) kirli = true; }
            const az = !D.serbest && D.doluluk() <= 4 && D.asama === 'in', h = az ? 1 : 0;
            if (yanan !== h) { yanan = ara(yanan, h, Math.min(1, dt / 160)); if (Math.abs(yanan - h) < 0.02) yanan = h; kirli = true; }
            zip.t += dt;
            if (zip.ad === 'dokur' && zip.t > 620) zipYap('dur');
            if (zip.ad === 'dusun' && zip.ms && zip.t > zip.ms) zipYap('dur');
            if (zip.ad === 'dur' && az) zipYap('dusun'); else if (zip.ad === 'dusun' && !zip.ms && !az) zipYap('dur');
            const z = zipKare(); if (z !== zip.son) { zip.son = z; kirli = true; }
            if (ipucu) kirli = true;
        }
        function zipKare() {
            if (zip.ad === 'dokur') return 'zip_dokur_' + Math.min(2, Math.floor(zip.t / 190));
            if (zip.ad === 'sevinc') return 'zip_sevinc_' + (AZALT.matches ? 1 : [0, 1, 2, 1][Math.floor(zip.t / 130) % 4]);
            if (zip.ad === 'dusun') return 'zip_dusun';
            return saat % 3400 < 160 ? 'zip_dur_1' : 'zip_dur_0';
        }

        // ---------------------------------------------------------------- çizim
        function ciz() {
            if (!L || !D) return;
            if (!kirli) return;
            kirli = false;
            if (!zeminC) zemin();
            if (yiginKirli) yigin();
            x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
            x.setTransform(o, 0, 0, o, 0, 0);
            const k = L.k, p = 8 + L.cer, vy = vurus > 0 ? Math.sin(vurus * PI) * 3 : 0;
            kilimCiz();
            if (L.zip && resimVar('zip')) { x.fillStyle = 'rgba(70,42,20,.22)'; x.beginPath(); x.ellipse(L.zip.x, L.zip.y - 1, 17 * L.zip.k, 2.6 * L.zip.k, 0, 0, PI * 2); x.fill(); G.ciz(x, zipKare(), L.zip.x, L.zip.y, L.zip.k); }
            x.save(); x.translate(0, Math.round(vy * o) / o);
            x.drawImage(zeminC, T().x - p, T().y - p, zeminC.width / o, zeminC.height / o);
            if (yanan > 0) { x.globalAlpha = yanan * (0.55 + 0.25 * Math.sin(saat / 240)); const g = x.createLinearGradient(0, T().y, 0, T().y + 3.2 * k); g.addColorStop(0, SAFRAN); g.addColorStop(1, 'rgba(255,194,71,0)'); x.fillStyle = g; x.fillRect(T().x, T().y, T().w, 3.2 * k); x.globalAlpha = 1; }
            x.save(); x.beginPath(); x.rect(T().x, T().y, T().w, T().h); x.clip();
            if (cokus) {                                // üstteki sıralar yumuşakça iner
                const n = cokus.satir.length, alt = (cokus.satir[n - 1] - D.GIZLI + 1) * k, kay = -n * k * (1 - yumusa(cokus.t)), px = Math.round(alt * o);
                x.drawImage(yiginC, 0, 0, yiginC.width, px, T().x, T().y + kay, T().w, alt);
                if (px < yiginC.height) x.drawImage(yiginC, 0, px, yiginC.width, yiginC.height - px, T().x, T().y + alt, T().w, T().h - alt);
            } else x.drawImage(yiginC, T().x, T().y, T().w, T().h);
            if (iz && iz.h) for (const c of iz.hucre) if (!(c.m & 1)) { const y1 = hy(c.y), y0 = Math.max(T().y, y1 - Math.min(iz.yol, 9) * k), g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(255,250,235,0)'); g.addColorStop(1, 'rgba(255,250,235,' + 0.85 * (1 - iz.t) + ')'); x.fillStyle = g; x.fillRect(hx(c.x) + k * 0.1, y0, k * 0.8, y1 - y0); }
            if (D.parca && D.asama !== 'son') parcaCiz(k);
            for (const m of mekikler) mekikCiz(m, k);
            x.restore();
            x.restore();
            siradakiCiz();
            for (const q of toz) { x.globalAlpha = 1 - q.t / q.om; x.fillStyle = RENK[q.h]; x.beginPath(); x.arc(q.x, q.y, k * 0.07 + 1, 0, PI * 2); x.fill(); }
            x.globalAlpha = 1;
            for (const q of yumaklar) yumakCiz(q, k);
            for (const q of ucan) ucanCiz(q, k);
        }
        function parcaCiz(k) {
            const p = D.parca;
            if (ipucu && ipucu.hedef) {                 // öğretme: yamanın gideceği yer parlar
                const q = ipucu.hedef, n = 0.5 + 0.5 * Math.sin(saat / 190);
                for (const c of M.HUCRE[p.h][q.yon]) { x.fillStyle = 'rgba(255,194,71,' + (0.35 + 0.35 * n) + ')'; x.fillRect(hx(q.x + c.x), hy(q.y + c.y), k, k); }
                x.strokeStyle = '#B5382F'; x.lineWidth = Math.max(2, k * 0.08); x.setLineDash([]);
                for (const c of M.HUCRE[p.h][q.yon]) { const X = hx(q.x + c.x), Y = hy(q.y + c.y); x.beginPath(); if (!(c.m & 1)) { x.moveTo(X, Y); x.lineTo(X + k, Y); } if (!(c.m & 2)) { x.moveTo(X + k, Y); x.lineTo(X + k, Y + k); } if (!(c.m & 4)) { x.moveTo(X, Y + k); x.lineTo(X + k, Y + k); } if (!(c.m & 8)) { x.moveTo(X, Y); x.lineTo(X, Y + k); } x.stroke(); }
            }
            const gy = D.golge();
            if (gy > p.y) parca(x, p.h, p.yon, hx(p.x), hy(gy), k, 'golge');
            if (donT < 1 && !AZALT.matches) {
                const n = M.BICIM[p.h][0].length / 2, s = 1 + 0.06 * Math.sin(donT * PI);
                x.save(); x.translate(hx(gor.x + n), hy(gor.y + n)); x.scale(s, s); parca(x, p.h, p.yon, -n * k, -n * k, k, 'dolu', 1 / s); x.restore();
            } else { const X = Math.round(hx(gor.x) * o) / o, Y = Math.round(hy(gor.y) * o) / o; parca(x, p.h, p.yon, X, Y, k); }
        }
        /** Mekik soldan sağa geçer; geçtiği yer kilimin desenine döner. */
        function mekikCiz(m, k) {
            const sure = D.serbest ? 230 : 330, t = kis(m.t / sure, 0, 1), y = hy(m.r), px = Math.round(k * o), d = m.d || new Array(D.W).fill('.').join('');
            if (m.t < 0) return;
            if (AZALT.matches) { x.globalAlpha = kis(m.t / 150, 0, 1); for (let i = 0; i < D.W; i++) x.drawImage(kare(d[i], 15, px, 'kilim'), hx(i), y, k, k); x.globalAlpha = 1; return; }
            const yol = m.yon > 0 ? t * (T().w + 2 * k) - k : T().w + k - t * (T().w + 2 * k), X = T().x + yol;
            x.save(); x.beginPath(); if (m.yon > 0) x.rect(T().x, y, Math.max(0, yol), k); else x.rect(X, y, T().x + T().w - X, k); x.clip();
            for (let i = 0; i < D.W; i++) x.drawImage(kare(d[i], 15, px, 'kilim'), hx(i), y, k, k);
            const pr = kis((m.t - sure) / 150, 0, 1);
            x.fillStyle = 'rgba(255,240,200,' + (t < 1 ? 0.18 : 0.5 * Math.sin(pr * PI)) + ')'; x.fillRect(T().x, y, T().w, k);
            x.restore();
            if (t < 1) {
                x.strokeStyle = '#B5382F'; x.lineWidth = Math.max(1.5, k * 0.09); x.beginPath(); x.moveTo(m.yon > 0 ? T().x : T().x + T().w, y + k / 2); x.lineTo(X, y + k / 2); x.stroke();
                if (resimVar('yama')) G.ciz(x, 'mekik', X, y + k / 2, k * 1.9 / 72); else { x.fillStyle = '#A9713F'; x.beginPath(); x.ellipse(X, y + k / 2, k * 0.9, k * 0.32, 0, 0, PI * 2); x.fill(); }
            }
        }
        function ucanCiz(q, k) {
            const t = yumusa(kis(q.t / 430, 0, 1)), K = L.kilim, n = q.d.length;
            const hk = K ? K.k : k * 0.3, HX = K ? K.x : L.siraKart.x, HY = K ? K.y + kilimYeri(kilimN + ucan.indexOf(q)) * K.k : T().y;
            const b = ara(k, hk, t), X = ara(q.X, HX, t), Y = ara(q.Y, HY, t) - Math.sin(t * PI) * Math.min(70, L.Y * 0.12), px = Math.max(2, Math.round(b * o));
            x.save(); x.shadowColor = 'rgba(60,34,16,.35)'; x.shadowBlur = 8 * o; x.shadowOffsetY = 4 * o; x.fillStyle = KREM; x.fillRect(X, Y, n * b, b); x.restore();
            for (let i = 0; i < n; i++) x.drawImage(kare(q.d[i], 15, px, 'kilim'), X + i * b, Y, b + 0.4, b);
        }
        /** Serbest Dokuma'da kilim uzadıkça yukarı sarılır: son sıralar görünür. */
        const kilimBoy = () => (desen ? desen.length : 16);
        const kilimYeri = (n) => (desen ? n : Math.min(n, kilimBoy() - 1));
        function kilimCiz() {
            const K = L.kilim;
            if (!K) return;
            const w = D.W * K.k, n = desen ? kilimN : Math.min(kilimN, kilimBoy()), L_ = desen || (dizi.length ? dizi.slice(-kilimBoy()) : null);
            x.save();
            if (tamam && tamam.t < 1 && !AZALT.matches) { const s = 1 + 0.05 * Math.sin(tamam.t * PI * 4) * (1 - tamam.t); x.translate(K.x + w / 2, K.y); x.scale(1 / Math.sqrt(s), s); x.rotate(0.025 * Math.sin(tamam.t * PI * 5) * (1 - tamam.t)); x.translate(-K.x - w / 2, -K.y); }
            const boy = (desen ? desen.length : kilimBoy()) * K.k;
            x.fillStyle = 'rgba(70,42,20,.20)'; x.fillRect(K.x + 3, K.y + 4, w, Math.max(desen ? boy : n * K.k, 4));
            if (L_) kilim(x, L_, desen ? n : L_.length, K.x, K.y, K.k, { hayalet: desen ? 0.34 : undefined, puskul: tamam ? tamam.puskul : !desen && n ? 1 : 0 });
            if (!desen && !n) { x.fillStyle = 'rgba(246,234,210,.6)'; x.fillRect(K.x, K.y, w, K.k * 3); }
            if (kilimT < 1 && n) { const y = K.y + (desen ? n - 1 : L_.length - 1) * K.k; x.fillStyle = 'rgba(255,248,225,' + 0.8 * (1 - kilimT) + ')'; x.fillRect(K.x, y, w, K.k); }
            const h = kis(K.k * 0.6, 7, 14);
            if (resimVar('yama')) kiris(x, K.x - h * 0.9, K.y - h * 0.35, w + h * 1.8, h); else { x.fillStyle = '#8A5A34'; x.fillRect(K.x - 6, K.y - h * 0.85, w + 12, h); }
            x.restore();
        }
        function siradakiCiz() {
            D.siradaki.slice(0, 3).forEach((h, i) => { const q = L.siraYer[i]; if (i) x.globalAlpha = 0.92; ortala(x, h, q.x, q.y, q.w, q.h, Math.round(q.k * o) / o); x.globalAlpha = 1; });
            if (L.sepet && D.sepet) {                   // "Sepet" yazısının altından başlar; dar kutuda yama biraz küçülür
                const q = L.sepet, ust = Math.max(25, q.h * 0.16), boy = q.h * 0.62 - ust;
                x.globalAlpha = D.sepetDolu ? 0.55 : 1; ortala(x, D.sepet, q.x, q.y + ust, q.w, boy, Math.floor(Math.min(q.k, boy / 2) * o) / o); x.globalAlpha = 1;
            }
        }
        /** Düğüm çözülünce yama, renginde bir yumağa sarılıp sepete yuvarlanır. */
        function yumakCiz(q, k) {
            if (q.t < 0) { x.drawImage(kare(q.h, q.m, Math.round(k * o), 'dolu'), q.x - k / 2, q.y - k / 2, k, k); return; }
            if (AZALT.matches) { x.globalAlpha = kis(1 - q.t / 200, 0, 1); x.drawImage(kare(q.h, q.m, Math.round(k * o), 'dolu'), q.x - k / 2, q.y - k / 2, k, k); x.globalAlpha = 1; return; }
            const t = kis(q.t / 640, 0, 1), s = yumusa(t), X = ara(q.x, q.hx, s), Y = ara(q.y, q.hy, s) - Math.sin(s * PI) * 60, r = k * ara(0.48, 0.3, t);
            x.save(); x.globalAlpha = t > 0.88 ? (1 - t) / 0.12 : 1; x.translate(X, Y); x.rotate(t * 9);
            x.fillStyle = RENK[q.h]; x.beginPath(); x.arc(0, 0, r, 0, PI * 2); x.fill();
            x.strokeStyle = q.h === '#' ? '#9C8662' : 'rgba(255,240,215,.6)'; x.lineWidth = Math.max(1, r * 0.13);
            for (let i = -1; i <= 1; i++) { x.beginPath(); x.ellipse(0, 0, r * 0.92, r * (0.3 + 0.28 * Math.abs(i)), i * 0.8, 0, PI * 2); x.stroke(); }
            x.restore();
        }

        return {
            kur, olay, adim, ciz, kutla, puskulTak, mesgul, zip: zipYap, oranBul, dizi: () => dizi.concat(ucan.map((q) => q.d)),
            ipucu: (i) => { if (i !== ipucu) { ipucu = i; kirli = true; } }, kirlet: () => { kirli = yiginKirli = true; zeminC = null; },
            bak: () => ({ kilimN, ucan: ucan.length, mekik: mekikler.length, gor: { ...gor }, zip: zip.ad, tamam: tamam && tamam.puskul, yanan }),
        };
    }

    return { ac, tazele, yerlesim, sahne, parca, ortala, kilim, puskul, kare, RENK, AZALT, tuval, resimVar, gorsel: () => G };
})();
