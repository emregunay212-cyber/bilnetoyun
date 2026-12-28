/* ============================================
   SAYILARLA BOYAMA (Mozaik Avlusu) — tuval çizimleri: taş, kum yuva, noktalar, kâse, çerçeve, Sarmal, avlu, resimlerin canlanması
   --------------------------------------------
   Taşlar ve kâse yığınları Blender'dan beyaz gelir, rengi burada çarpılır (tools/blender/oyunlar/sayilarla-boyama.py).
   Resim inmezse her parça düz şekille çizilir: oyun resimsiz de oynanır.
   Kural: sayilarla-boyama-motor.js · akış ve dokunma: sayilarla-boyama.js
   ============================================ */
'use strict';

/* global SayilarlaBoyamaMotor, OyunGorsel */
window.SayilarlaBoyamaCizim = (function () {
    const M = SayilarlaBoyamaMotor, id = 'sayilarla-boyama', KAHVE = '#4A3018', KUM = '#EFDDB6', KREM = '#F3E7CC', DERZ = '#CDB387';
    let G = null;
    const gelen = new Set(), boyali = new Map();
    const karma = (i) => (Math.imul(i + 7, 2654435761) >>> 0) / 4294967296;

    // ---------------------------------------------------------------- resimler
    const OYUN = ['taslar', 'kaseler', 'sarmal', 'cerceve', 'zemin', 'seki'], AVLU = ['bolum_havuz', 'bolum_cesme', 'bolum_duvar', 'bolum_yol', 'yerler', 'sus'];
    /** Sırayla iner; her inende geldi(ad) çağrılır. İnmeyen parça düz şekil kalır. */
    function yukle(geldi) {
        if (!(window.OYUN_GORSEL || {})[id]) return;
        try { G = G || OyunGorsel.ac(id, { once: [] }); } catch (e) { G = null; return; }
        OYUN.concat(AVLU).reduce((s, ad) => s.then(() => G.yukle(ad)).then(() => { gelen.add(ad); geldi(ad); }, () => { /* inmedi: düz şekil */ }), Promise.resolve());
    }
    const hazir = (sayfa) => !!G && gelen.has(sayfa);

    // ---------------------------------------------------------------- renk
    const sayi = (r) => [1, 3, 5].map((k) => parseInt(r.slice(k, k + 2), 16));
    /** Aynı renkteki taşlar birbirinin aynı olmasın: ışığı azıcık oynar (elde kesilmiş çini) */
    function ton(renk, i) {
        const k = 1 + (Math.floor(karma(i * 3 + 1) * 3) - 1) * 0.055;
        return '#' + sayi(renk).map((c) => Math.round(Math.max(0, Math.min(255, c * k + (k > 1 ? 6 : 0)))).toString(16).padStart(2, '0')).join('');
    }
    const koyu = (renk, k) => 'rgb(' + sayi(renk).map((c) => Math.round(c * k)).join(',') + ')';
    /** Beyaz çekilmiş parça × renk; ekran boyunda saklanır */
    function renkli(ad, renk, w, h, kw, kh, ax, ay) {
        const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h)), anahtar = ad + renk + W + 'x' + H;
        let c = boyali.get(anahtar);
        if (c) return c;
        if (boyali.size > 900) boyali.clear();
        c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d'), ciz = () => { x.setTransform(W / kw, 0, 0, H / kh, 0, 0); G.ciz(x, ad, ax, ay, 1); x.setTransform(1, 0, 0, 1, 0, 0); };
        ciz();
        x.globalCompositeOperation = 'multiply'; x.fillStyle = renk; x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = 'destination-in'; ciz();
        boyali.set(anahtar, c);
        return c;
    }
    function yuvarlak(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

    // ---------------------------------------------------------------- taş, yuva. (x, y) sol üst köşe, b yuva boyu, o ekran katı
    function tas(c, renk, i, x, y, b, o) {
        const r = ton(renk, i);
        if (b * o < 9) { c.fillStyle = r; c.fillRect(x + b * 0.04, y + b * 0.04, b * 0.92, b * 0.92); return; }
        if (hazir('taslar')) { c.drawImage(renkli('tas_' + Math.floor(karma(i) * 4), r, b * o, b * o, 60, 60, 30, 30), x, y, b, b); return; }
        const p = b * 0.05;
        yuvarlak(c, x + p, y + p, b - 2 * p, b - 2 * p, b * 0.1); c.fillStyle = koyu(r, 0.78); c.fill();
        yuvarlak(c, x + p, y + p, b - 2 * p, b - 2 * p - b * 0.05, b * 0.1); c.fillStyle = r; c.fill();
    }
    function krem(c, i, x, y, b, o) {
        if (b * o >= 9 && hazir('taslar')) { G.ciz(c, 'krem_' + Math.floor(karma(i) * 3), x + b / 2, y + b / 2, b / 60); return; }
        const p = b * 0.05; yuvarlak(c, x + p, y + p, b - 2 * p, b - 2 * p, b * 0.08); c.fillStyle = karma(i) > 0.5 ? '#E3CFA6' : '#E9D8B4'; c.fill();
    }
    function kum(c, i, x, y, b, o) {
        if (b * o >= 9 && hazir('taslar')) { G.ciz(c, 'kum_' + (karma(i) > 0.5 ? 1 : 0), x + b / 2, y + b / 2, b / 60, karma(i + 9) > 0.5 ? { aynala: true } : undefined); return; }
        c.fillStyle = '#D9C08C'; c.fillRect(x, y, b, b);
        const p = b * 0.045; yuvarlak(c, x + p, y + p, b - 2 * p, b - 2 * p, b * 0.07); c.fillStyle = '#F4E4C0'; c.fill();
    }

    // ---------------------------------------------------------------- noktalar
    const ZAR = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]];
    const onluk = (k) => [(k % 5) - 2, Math.floor(k / 5) - 0.5];
    function benek(c, x, y, r, renk) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = renk; c.fill(); }
    function carpi(c, x, y, r) { c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.lineWidth = Math.max(1.5, r * 0.42); c.strokeStyle = '#A32020'; c.lineCap = 'round'; c.stroke(); }
    /** Onluk kart: beşerli iki sıra; sayi kadar dolu, `cizik` kadarı üstü çizili, `ikinci`den sonrası öteki renkte. (x, y) orta, w en */
    function kart(c, sayi_, x, y, w, a) {
        const g = w / 5, r = g * 0.36, bos = !a || a.bos !== false, son = a && a.gorunen !== undefined ? a.gorunen : sayi_;
        for (let k = 0; k < 10; k++) {
            const [kx, ky] = onluk(k), px = x + kx * g, py = y + ky * g * 1.06;
            if (k >= sayi_) { if (bos) { c.beginPath(); c.arc(px, py, r * 0.92, 0, 7); c.lineWidth = Math.max(1, r * 0.22); c.strokeStyle = 'rgba(74,48,24,.42)'; c.stroke(); } continue; }
            if (k >= son) { c.beginPath(); c.arc(px, py, r * 0.92, 0, 7); c.lineWidth = Math.max(1, r * 0.22); c.strokeStyle = 'rgba(74,48,24,.42)'; c.stroke(); continue; }
            const ciz = a && a.cizik && k >= sayi_ - a.cizik;
            benek(c, px, py, r, ciz ? '#C9B08A' : a && a.ikinci !== undefined && k >= a.ikinci ? '#2F5DA8' : KAHVE);
            if (ciz) carpi(c, px, py, r * 0.95);
        }
    }
    function zar(c, n, x, y, b, son) {
        (ZAR[n] || []).forEach(([kx, ky], k) => { if (son === undefined || k < son) benek(c, x + kx * b * 0.25, y + ky * b * 0.25, b * 0.105, KAHVE); });
    }
    /** Yuvadaki resimli yazı (rakam ve işlemin kendisi DOM'dadır) */
    function yuvaYazi(c, Y, n, x, y, b) {
        if (Y.tur === 'nokta') zar(c, n, x + b / 2, y + b / 2, b);
        else if (Y.tur === 'kart') kart(c, n, x + b / 2, y + b / 2, b * 0.82);
        else if (Y.ogret) kart(c, Y.tur === 'topla' ? n : Y.a, x + b / 2, y + b * 0.7, b * 0.72, Y.tur === 'topla' ? { bos: false, ikinci: Y.a } : { bos: false, cizik: Y.b });
    }

    // ---------------------------------------------------------------- kâse. (x, y, w): kutu; dolu: 0 boş, 1 az, 2 çok
    function kase(c, renk, x, y, w, dolu, o) {
        const k = w / 100;
        if (hazir('kaseler')) {
            G.ciz(c, 'kase', x + 50 * k, y + 66 * k, k);
            if (dolu) c.drawImage(renkli(dolu > 1 ? 'kase_dolu' : 'kase_az', renk, 100 * k * o, 84 * k * o, 100, 84, 50, 66), x, y, 100 * k, 84 * k);
            return;
        }
        c.beginPath(); c.moveTo(x + 10 * k, y + 34 * k); c.bezierCurveTo(x + 14 * k, y + 78 * k, x + 86 * k, y + 78 * k, x + 90 * k, y + 34 * k); c.closePath(); c.fillStyle = '#C9AE7C'; c.fill();
        c.beginPath(); c.ellipse(x + 50 * k, y + 34 * k, 40 * k, 16 * k, 0, 0, 7); c.fillStyle = '#E7D3A8'; c.fill();
        if (!dolu) return;
        for (let i = 0; i < (dolu > 1 ? 9 : 4); i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * 30; tas(c, renk, i, x + (50 + r * Math.cos(a) - 9) * k, y + (29 + r * 0.42 * Math.sin(a) - 9) * k, 18 * k, o); }
    }

    // ---------------------------------------------------------------- çerçeve ve resim
    function dokuz(c, R, kose, x, y, w, h, k) {                       // dokuz parçalı germe; ortası çizilmez
        const s = R.naturalWidth, d = Math.min(k, w / 2, h / 2), q = s - kose;
        [[0, 0, kose, kose, x, y, d, d], [q, 0, kose, kose, x + w - d, y, d, d], [0, q, kose, kose, x, y + h - d, d, d], [q, q, kose, kose, x + w - d, y + h - d, d, d],
            [kose, 0, s - 2 * kose, kose, x + d, y, w - 2 * d, d], [kose, q, s - 2 * kose, kose, x + d, y + h - d, w - 2 * d, d],
            [0, kose, kose, s - 2 * kose, x, y + d, d, h - 2 * d], [q, kose, kose, s - 2 * kose, x + w - d, y + d, d, h - 2 * d]].forEach((p) => { if (p[6] > 0.5 && p[7] > 0.5) c.drawImage(R, ...p); });
    }
    /** Pano: gölge, taş çerçeve, kum taban. cer: çerçevenin eni */
    function cerceve(c, x, y, w, h, cer) {
        c.save(); c.shadowColor = 'rgba(92,62,22,.42)'; c.shadowBlur = Math.max(6, cer * 1.1); c.shadowOffsetY = Math.max(2, cer * 0.4); c.fillStyle = '#D8BF8E'; yuvarlak(c, x, y, w, h, Math.max(3, cer * 0.3)); c.fill(); c.restore();
        const R = cer >= 6 && hazir('cerceve') && G.resim('cerceve');
        if (R) dokuz(c, R, R.naturalWidth * 40 / 240, x, y, w, h, cer * 40 / 25);
        else if (cer >= 6) { c.lineWidth = Math.max(2, cer * 0.22); c.strokeStyle = '#2F5DA8'; yuvarlak(c, x + cer * 0.42, y + cer * 0.42, w - cer * 0.84, h - cer * 0.84, 3); c.stroke(); }
        c.fillStyle = DERZ; c.fillRect(x + cer, y + cer, w - 2 * cer, h - 2 * cer);
    }
    /** Bütün resim. konan: null ise bitmiş. derz: aralarını dolduran renk, kum: boş yuvanın düz rengi (küçük resimde silüet seçilsin). yalniz: 'arka' (krem taşlar) ya da 'on' (renkli taşlar) */
    function resim(c, no, konan, x, y, b, o, a) {
        const C = M.coz(no); a = a || {};
        if (a.derz) { c.fillStyle = a.derz; c.fillRect(x, y, b * C.en, b * C.boy); }
        C.n.forEach((n, i) => {
            const px = x + (i % C.en) * b, py = y + Math.floor(i / C.en) * b;
            if (!n) { if (a.yalniz !== 'on') krem(c, i, px, py, b, o); return; }
            if (a.yalniz === 'arka') return;
            if (!konan || konan[i]) tas(c, M.renk(no, n), i, px, py, b, o); else if (a.kum) { c.fillStyle = a.kum; c.fillRect(px + b * 0.05, py + b * 0.05, b * 0.9, b * 0.9); } else kum(c, i, px, py, b, o);
        });
    }
    /** Resmin kendi tuvali (avlu, küçük bütün, uçan resim) */
    function resimTuval(no, konan, w, o, derz) {
        const C = M.coz(no), t = document.createElement('canvas'), b = w / Math.max(C.en, C.boy);
        t.width = Math.max(2, Math.round(b * C.en * o)); t.height = Math.max(2, Math.round(b * C.boy * o));
        const x = t.getContext('2d'); x.scale(o, o); resim(x, no, konan, 0, 0, b, o, { derz: derz || DERZ });
        return t;
    }

    // ---------------------------------------------------------------- Sarmal. (x, y): ayağının ortası, k: çizim pikseli başına ekran pikseli
    function sarmal(c, kare, x, y, k, a) {
        const ad = 'sarmal_' + kare;
        if (hazir('sarmal') && G.var(ad)) return G.ciz(c, ad, x, y, k, a);
        c.save(); c.translate(x, y); c.scale((a && a.aynala ? -1 : 1) * k, k);
        c.lineCap = 'round'; c.strokeStyle = '#9DB457'; c.lineWidth = 12; c.beginPath(); c.moveTo(-26, -6); c.lineTo(16, -6); c.quadraticCurveTo(26, -8, 25, -22); c.stroke();
        c.lineWidth = 3; c.beginPath(); c.moveTo(23, -26); c.lineTo(19, -38); c.moveTo(27, -26); c.lineTo(32, -37); c.stroke();
        ['#2F5DA8', '#E8A92E', '#C2413B', '#F1E4CF'].forEach((r, i) => benek(c, -5, -20, 16 - i * 4, r));
        benek(c, 19, -40, 4, '#FFF'); benek(c, 32, -39, 4, '#FFF'); benek(c, 20, -40, 2, '#222'); benek(c, 33, -39, 2, '#222');
        c.strokeStyle = '#222'; c.lineWidth = 1.4; c.beginPath(); c.arc(28, -22, 3, 0.3, 2.6); c.stroke();
        c.restore();
        return true;
    }

    // ---------------------------------------------------------------- avlu
    const BOLUM = [['havuz', '#5FBDD2'], ['cesme', '#D99A72'], ['duvar', '#F0E5D0'], ['yol', '#CDBB95']];
    function bolum(c, z, x, y, w, h) {
        const [ad, renk] = BOLUM[z], R = hazir('bolum_' + ad) && G.resim('bolum_' + ad), r = Math.min(18, h * 0.08);
        c.save(); c.shadowColor = 'rgba(92,62,22,.38)'; c.shadowBlur = 10; c.shadowOffsetY = 3; c.fillStyle = renk; yuvarlak(c, x, y, w, h, r); c.fill(); c.restore();
        if (R) { c.save(); yuvarlak(c, x, y, w, h, r); c.clip(); const k = Math.max(w / R.naturalWidth, h / R.naturalHeight, 0.42), gw = w / k, gh = h / k; c.drawImage(R, (R.naturalWidth - gw) / 2, (R.naturalHeight - gh) / 2, gw, gh, x, y, w, h); c.restore(); }
        c.lineWidth = Math.max(2, r * 0.22); c.strokeStyle = 'rgba(120,86,40,.55)'; yuvarlak(c, x, y, w, h, r); c.stroke();
    }
    function yer(c, z, x, y, b) {
        const ad = 'yer_' + BOLUM[z][0];
        c.save(); c.shadowColor = 'rgba(60,38,10,.45)'; c.shadowBlur = b * 0.08; c.shadowOffsetY = b * 0.035; c.fillStyle = '#E3CFA4'; yuvarlak(c, x, y, b, b, b * 0.05); c.fill(); c.restore();
        if (hazir('yerler') && G.var(ad)) G.ciz(c, ad, x + b / 2, y + b / 2, b / 140);
        c.fillStyle = DERZ; c.fillRect(x + b * 0.114, y + b * 0.114, b * 0.772, b * 0.772);
    }
    const IC = 0.772;                                                 // yer çerçevesinin içi (payı)
    function sus(c, ad, x, y, k, a) { return hazir('sus') && G.var('sus_' + ad) ? G.ciz(c, 'sus_' + ad, x, y, k, a) : false; }
    /** Yere düşen yaprak gölgesi: sarmaşığın kendisi, büyük ve soluk. (x, y) sol üst, w en */
    function golge(c, x, y, w, alfa, ters, o) {
        if (!hazir('sus')) return;
        const hh = w * 110 / 190, r = renkli('sus_sarmasik', '#4a3010', Math.min(380, w * o), Math.min(220, hh * o), 190, 110, 30, 102);
        c.save(); c.globalAlpha = alfa; if (ters) { c.translate(x + w, y + hh); c.rotate(Math.PI); c.drawImage(r, 0, 0, w, hh); } else c.drawImage(r, x, y, w, hh); c.restore();
    }
    const parca = (c, sayfa, ad, x, y, k, a) => (hazir(sayfa) && G.var(ad) ? G.ciz(c, ad, x, y, k, a) : false);

    // ---------------------------------------------------------------- canlanma: taşın (sütun u, satır v; -0,5…0,5) t anındaki kayması, yuva biriminde
    const don = (u, v, a, ox, oy, C) => { const x = (u - ox) * C.en, y = (v - oy) * C.boy, s = Math.sin(a), k = Math.cos(a); return [x * k - y * s - x, x * s + y * k - y]; };
    const CANLAN = {
        kalp: (u, v, t, C) => { const a = 0.10 * Math.max(0, Math.sin(t * 7.5)) ** 2; return [u * C.en * a, v * C.boy * a]; },
        yildiz: (u, v, t, C) => don(u, v, 0.26 * Math.sin(t * 5), 0, 0.02, C),
        elma: (u, v, t, C) => don(u, v, 0.16 * Math.sin(t * 6), 0, -0.6, C),
        balik: (u, v, t) => [0.5 * Math.sin(t * 3), 0.55 * Math.sin(t * 8 - u * 7) * (0.4 + Math.abs(u))],
        cicek: (u, v, t, C) => (v > 0.06 ? [0.35 * Math.sin(t * 5) * (0.5 - v), 0] : don(u, v, 0.22 * Math.sin(t * 5), 0, -0.15, C)),
        kelebek: (u, v, t, C) => [-u * C.en * 0.32 * (0.5 - 0.5 * Math.cos(t * 10)), -0.35 * Math.sin(t * 5)],
        yelkenli: (u, v, t, C) => (v > 0.3 ? [0.4 * Math.sin(t * 6 + (v > 0.41 ? 2 : 0)), 0] : don(u, v, 0.10 * Math.sin(t * 4), 0, 0.35, C)),
        ordek: (u, v, t) => (v > 0.27 ? [0.5 * Math.sin(t * 5), 0] : [0.5 * Math.sin(t * 2.5), 0.3 * Math.sin(t * 7)]),
        kedi: (u, v, t, C) => don(u, v, 0.11 * Math.sin(t * 5), 0, 0.5, C),
        nar: (u, v, t, C) => { const a = 0.05 * Math.sin(t * 9), d = don(u, v, 0.10 * Math.sin(t * 5), 0, -0.55, C); return [d[0] + u * C.en * a, d[1] + v * C.boy * a]; },
        baykus: (u, v, t, C) => don(u, v, 0.15 * Math.sin(t * 4), 0, 0.45, C),
        sarmal: (u, v, t) => [0.7 * Math.sin(t * 3), 0.22 * Math.sin(t * 9 - u * 8)],
    };
    /** Göz kırpan resimler: gözdeki taşlar kısa süre komşu renge döner. { yuvalar, numara } */
    const KIRP = { kedi: { goz: 8, kapak: 6 }, baykus: { goz: 8, kapak: 6 } };
    function canlan(c, no, x, y, b, o, t, guc) {
        const C = M.coz(no), f = CANLAN[C.R.ad], kirp = KIRP[C.R.ad], kapali = kirp && t % 1.1 > 0.62 && t % 1.1 < 0.82;
        c.save(); c.shadowColor = 'rgba(70,44,12,.30)'; c.shadowBlur = b * 0.22; c.shadowOffsetY = b * 0.12;
        C.n.forEach((n, i) => {
            if (!n) return;
            const k = i % C.en, s = Math.floor(i / C.en), d = f((k + 0.5) / C.en - 0.5, (s + 0.5) / C.boy - 0.5, t, C), goz = kapali && n === kirp.goz && s < C.boy * 0.6;
            tas(c, M.renk(no, goz ? kirp.kapak : n), i, x + (k + d[0] * guc) * b, y + (s + d[1] * guc) * b, b * 1.02, o);
        });
        c.restore();
    }

    return { KAHVE, KUM, KREM, DERZ, IC, yukle, hazir, karma, yuvarlak, tas, krem, kum, kart, zar, benek, carpi, onluk, ZAR, yuvaYazi, kase, cerceve, dokuz, resim, resimTuval, sarmal, bolum, yer, sus, golge, parca, canlan, adres: (ad) => OyunGorsel.yol(id, ad), G: () => G };
})();
