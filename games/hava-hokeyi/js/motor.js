/* ============================================
   Hava Hokeyi — fizik motoru (DOM'suz; Node testi de bunu kullanır)
   --------------------------------------------
   Masa 480 × 800 birim, çocuk / kurucu altta (y büyük), rakip üstte. Bir adım = 1/60 sn; hızlar birim/adım
   (ağdaki pvx / pvy ile aynı anlam). Her adım 4 ara adımdır: tokmak süpürülerek yürür, diskin içinden geçmez.
   m.d disk · m.t[0] alttaki, m.t[1] üstteki tokmak: gerçek yeri x, y; hedefi hx, hy · m.kale [alttakinin, üsttekinin] ağız genişliği
   m.olay o adımda olanlar: ['duvar' | 'direk' | 'engel' | 'kalkan' | 'vurus' | 'ufle', x, y, güç, kim]
   t.it: hızlı savrulan tokmağın önünde taşınan diskin yönü [nx, ny] ya da null (tasi)
   m.enAz > 0: disk bu hızın altına düşmez (uzayan altın gol; js/kural.js açar)
   m.sonVuran (0 / 1 / -1) ve m.sekme: son vuruştan beri yan duvara değme sayısı ("sektirme golü" bununla anlaşılır)
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.HokeyMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const S = { W: 480, H: 800, DUV: 14, DR: 16, TR: 30, KALE: 200, KOSE: 60, SUR: 0.994, SEK: 0.93, ALT: 4, EL: 40, MAXV: 13, VURV: 16, ENAZ: 2.2, ADIM: 1000 / 60, DUBA: 24 };
    const L = S.DUV + S.DR;
    const kis = (v, a, b) => (v < a ? a : v > b ? b : v);

    /** Tokmağı kendi yarısında tutar; yuvarlak köşeye girmez. i: 0 alt yarı, 1 üst yarı. */
    function tokmakSinir(t, i, x, y) {
        x = kis(x, S.DUV + S.TR, S.W - S.DUV - S.TR);
        y = i ? kis(y, S.DUV + S.TR, S.H / 2 - S.TR) : kis(y, S.H / 2 + S.TR, S.H - S.DUV - S.TR);
        const r = S.KOSE - S.TR, cx = x < S.W / 2 ? S.DUV + S.KOSE : S.W - S.DUV - S.KOSE, cy = y < S.H / 2 ? S.DUV + S.KOSE : S.H - S.DUV - S.KOSE;
        if ((x - cx) * (cx - S.W / 2) > 0 && (y - cy) * (cy - S.H / 2) > 0) {
            const d = Math.hypot(x - cx, y - cy);
            if (d > r) { x = cx + (x - cx) / d * r; y = cy + (y - cy) / d * r; }
        }
        t.x = x; t.y = y;
    }

    const yeniTokmak = (i) => { const y = i ? 140 : 660; return { x: 240, y, hx: 240, hy: y, iz: [[0, 0], [0, 0], [0, 0]], vx: 0, vy: 0, pk: null, it: null, yok: false }; };

    /** o: { maxV, kale, engel: [{ x, y, r }], servis: 0 / 1, rnd, yok: rakip tokmağı olmayan masa } */
    function yeni(o) {
        o = o || {};
        const m = { d: null, t: [yeniTokmak(0), yeniTokmak(1)], maxV: o.maxV || S.MAXV, enAz: 0, dur: 0, olay: [], kalkan: [0, 0], kale: o.kale ? o.kale.slice() : [S.KALE, S.KALE], engel: o.engel || [], rnd: o.rnd || Math.random, sonVuran: -1, sekme: 0, sikis: 0 };
        if (o.yok) m.t[1].yok = true;
        servis(m, o.servis || 0);
        return m;
    }
    /** Disk, golü yiyenin yarısında durarak başlar. */
    function servis(m, kim) { diskKoy(m, 240, kim ? 300 : 500); }
    function diskKoy(m, x, y) { m.d = { x, y, vx: 0, vy: 0 }; m.dur = 0; m.sonVuran = -1; m.sekme = 0; }

    function sinirla(m) { const d = m.d, h = Math.hypot(d.vx, d.vy); if (h > m.maxV) { d.vx *= m.maxV / h; d.vy *= m.maxV / h; } }

    /** Uzayan altın gol: masanın havası artar, yavaş disk azar azar m.enAz hızına çıkar ve hep bir kaleye doğru gider. */
    function canlandir(m) {
        const d = m.d, h = Math.hypot(d.vx, d.vy), en = m.enAz, yon = Math.sign(d.vy) || (d.y < S.H / 2 ? 1 : -1);
        if (h >= en) return;
        const hx = h > 0.05 ? d.vx / h * en : 0, hy = h > 0.05 ? d.vy / h * en : yon * en;
        d.vx += kis(hx - d.vx, -0.15, 0.15);
        d.vy += kis((Math.abs(hy) < en * 0.6 ? yon * en * 0.6 : hy) - d.vy, -0.15, 0.15);
    }

    /** Yan ve arka duvar, yuvarlak köşe, kale direği, kalkan. Dönen: golü atan 0 / 1, yoksa -1. */
    function duvar(m) {
        const d = m.d;
        // Geliş açısı = dönüş açısı (tam). Hız kaybı yalnız duvara dik olan pay kadardır.
        const sek = (nx, ny, gir, tur) => {
            d.x += nx * gir; d.y += ny * gir;
            const vn = d.vx * nx + d.vy * ny;
            if (vn >= 0) return;
            const h = Math.hypot(d.vx, d.vy), yeniH = Math.sqrt(Math.max(0, h * h - vn * vn) + S.SEK * vn * S.SEK * vn), k = h ? yeniH / h : 1;
            d.vx = (d.vx - 2 * vn * nx) * k; d.vy = (d.vy - 2 * vn * ny) * k;
            if (tur === 'duvar' && nx && !ny) m.sekme++;
            if (vn < -1) m.olay.push([tur, d.x, d.y, -vn]);
        };
        const ust = d.y < S.H / 2, g = ust ? 1 : 0, K0 = (S.W - m.kale[g]) / 2, K1 = S.W - K0, agiz = d.x > K0 && d.x < K1;
        if (agiz && (ust ? d.y < L : d.y > S.H - L)) {
            if (m.kalkan[g]) {
                m.kalkan[g] = 0;
                m.olay.push(['kalkan', d.x, ust ? S.DUV : S.H - S.DUV, 0, g]);
                sek(0, ust ? 1 : -1, ust ? L - d.y : d.y - (S.H - L), 'buz');
                if (Math.abs(d.vy) < 4) d.vy = ust ? 4 : -4;
                return -1;
            }
            for (const kx of [K0, K1]) {
                const dx = d.x - kx, dy = d.y - (ust ? S.DUV : S.H - S.DUV), u = Math.hypot(dx, dy);
                if (u < S.DR && u > 0) sek(dx / u, dy / u, S.DR - u, 'direk');
            }
            if (ust ? d.y < S.DUV - S.DR : d.y > S.H - S.DUV + S.DR) return ust ? 0 : 1;
            return -1;
        }
        const r = S.KOSE - S.DR, cx = d.x < S.W / 2 ? S.DUV + S.KOSE : S.W - S.DUV - S.KOSE, cy = ust ? S.DUV + S.KOSE : S.H - S.DUV - S.KOSE;
        if ((d.x - cx) * (cx - S.W / 2) > 0 && (d.y - cy) * (cy - S.H / 2) > 0) {
            const u = Math.hypot(d.x - cx, d.y - cy);
            if (u > r) sek((cx - d.x) / u, (cy - d.y) / u, u - r, 'duvar');
            return -1;
        }
        if (d.x < L) sek(1, 0, L - d.x, 'duvar'); else if (d.x > S.W - L) sek(-1, 0, d.x - (S.W - L), 'duvar');
        if (!agiz) { if (d.y < L) sek(0, 1, L - d.y, 'duvar'); else if (d.y > S.H - L) sek(0, -1, d.y - (S.H - L), 'duvar'); }
        return -1;
    }

    /** Okul dubaları */
    function dubalar(m) {
        const d = m.d;
        for (const e of m.engel) {
            const dx = d.x - e.x, dy = d.y - e.y, u = Math.hypot(dx, dy) || 1, R = S.DR + (e.r || S.DUBA);
            if (u >= R) continue;
            const nx = dx / u, ny = dy / u, vn = d.vx * nx + d.vy * ny;
            d.x = e.x + nx * R; d.y = e.y + ny * R;
            if (vn < 0) { d.vx -= (1 + S.SEK) * vn * nx; d.vy -= (1 + S.SEK) * vn * ny; m.olay.push(['engel', d.x, d.y, -vn]); }
        }
    }

    /** Tokmak ile disk. Disk duvara sıkışırsa TOKMAK geri itilir, disk duvar boyunca kayar. */
    function carp(m, i, sx, sy) {
        const d = m.d, t = m.t[i], R = S.DR + S.TR;
        let dx = d.x - t.x, dy = d.y - t.y, u = Math.hypot(dx, dy);
        if (u >= R) return;
        if (u < 0.01) { dx = 0; dy = i ? 1 : -1; u = 1; }
        const nx = dx / u, ny = dy / u, vn = (d.vx - t.vx) * nx + (d.vy - t.vy) * ny;
        d.x = t.x + nx * R; d.y = t.y + ny * R;
        if (vn < 0) {
            d.vx -= 1.9 * vn * nx; d.vy -= 1.9 * vn * ny; sinirla(m);
            m.olay.push(['vurus', d.x - nx * S.DR, d.y - ny * S.DR, -vn, i]);
        }
        m.sonVuran = i; m.sekme = 0;
        if (Math.hypot(d.vx, d.vy) < S.ENAZ) { d.vx = nx * S.ENAZ; d.vy = ny * S.ENAZ; }
        duvar(m);
        m.sekme = 0;
        dx = d.x - t.x; dy = d.y - t.y; u = Math.hypot(dx, dy) || 1;
        if (u >= R - 0.5) { if ((i ? ny : -ny) > 0.15 && (sx * nx + sy * ny) * S.ALT > m.maxV) t.it = [nx, ny]; return; }
        tokmakSinir(t, i, t.x - dx / u * (R - u), t.y - dy / u * (R - u));
        m.sikis++;
        const h = Math.hypot(d.vx, d.vy), yon = d.x < S.W / 2 ? 1 : -1;
        if (h < 5) {
            if (d.x < L + 4 || d.x > S.W - L - 4) { d.vx = yon * 2; d.vy = i ? 5 : -5; } else { d.vx = yon * 5; d.vy = i ? 2 : -2; }
        }
    }

    /** El diskin hız tavanından (m.maxV) hızlı savrulunca disk tokmağın yanından kayıp ARKASINDA kalırdı: çocuğa tokmak diskin içinden
        geçmiş gibi görünür. Tokmak diski ilk değdiği yerde, önünde taşır; yavaşlayınca ya da yana dönünce bırakır. sx, sy: tokmağın bu ara adımda gittiği yol.
        Sıyıran vuruşta (yön 60°den açık) taşımaz: disk yandan geçer. Geri çekilen el de taşımaz (carp): kendi kalesine gol olurdu. Dönen: taşıdı mı. */
    function tasi(m, i, sx, sy) {
        const d = m.d, t = m.t[i], n = t.it;
        if (!n) return false;
        t.it = null;
        const s = Math.hypot(sx, sy), it = sx * n[0] + sy * n[1], x = t.x + n[0] * (S.DR + S.TR), y = t.y + n[1] * (S.DR + S.TR);
        if (it < s * 0.5 || it * S.ALT <= d.vx * n[0] + d.vy * n[1] || Math.hypot(x - d.x, y - d.y) > s + m.maxV / S.ALT) return false;
        d.x = x; d.y = y;
        duvar(m);
        if (Math.hypot(d.x - x, d.y - y) > 0.01) return false;      // duvara dayandı: bildik çarpma çözer
        m.sonVuran = i; m.sekme = 0; t.it = n;
        return true;
    }

    /** Ağdan gelen seyrek yer (20-25 Hz): 4 adıma eşit bölünür, yoksa sıçrama vuruşu haksız sertleştirir. 3 adımda geciken her pakette tokmak bir an dururdu. */
    function paket(m, i, x, y) { const t = m.t[i]; t.pk = { x, y, dx: (x - t.hx) / 4, dy: (y - t.hy) / 4, n: 4 }; }

    /** 1/60 sn ilerletir. Dönen: golü atan 0 / 1, yoksa -1. */
    function adim(m) {
        m.olay.length = 0;
        const d = m.d;
        for (const t of m.t) {
            if (!t.pk) continue;
            if (--t.pk.n <= 0) { t.hx = t.pk.x; t.hy = t.pk.y; t.pk = null; } else { t.hx += t.pk.dx; t.hy += t.pk.dy; }
        }
        d.vx *= S.SUR; d.vy *= S.SUR;
        if (m.enAz) canlandir(m);
        sinirla(m);
        const bas = m.t.map((t) => [t.x, t.y]);
        const yol = m.t.map((t) => { const dx = t.hx - t.x, dy = t.hy - t.y, u = Math.hypot(dx, dy), k = u > S.EL ? S.EL / u : 1; return [dx * k / S.ALT, dy * k / S.ALT]; });
        m.t.forEach((t, i) => {      // vuruş hızı: son 3 adımın ortalaması (imleç titremesi vuruşu değiştirmez)
            const vx = (yol[i][0] * S.ALT + t.iz[1][0] + t.iz[2][0]) / 3, vy = (yol[i][1] * S.ALT + t.iz[1][1] + t.iz[2][1]) / 3, h = Math.hypot(vx, vy), k = h > S.VURV ? S.VURV / h : 1;
            t.vx = vx * k; t.vy = vy * k;
        });
        for (let a = 0; a < S.ALT; a++) {
            const git = m.t.map((t, i) => { const x = t.x, y = t.y; if (!t.yok) tokmakSinir(t, i, x + yol[i][0], y + yol[i][1]); return [t.x - x, t.y - y]; });
            d.x += d.vx / S.ALT; d.y += d.vy / S.ALT;
            const g = duvar(m);
            if (g >= 0) return g;
            dubalar(m);
            for (const i of [0, 1]) if (!m.t[i].yok && !tasi(m, i, git[i][0], git[i][1])) carp(m, i, git[i][0], git[i][1]);
            sinirla(m);
        }
        m.t.forEach((t, i) => { t.iz.pop(); t.iz.unshift([t.x - bas[i][0], t.y - bas[i][1]]); });
        if (Math.hypot(d.vx, d.vy) < 0.8) { if (++m.dur > 180) ufle(m); } else m.dur = 0;
        return -1;
    }
    /** 3 saniye duran diski masanın havası erişilecek yere süzer. */
    function ufle(m) {
        const d = m.d, c = d.y < S.H / 2 ? 1 : -1, uzak = Math.abs(d.y - S.H / 2);
        d.vx = (S.W / 2 - d.x) / 120;
        d.vy = uzak < 20 ? 3 * (m.rnd() < 0.5 ? 1 : -1) : uzak > 250 ? c * 3.4 : -c * 1.6;
        m.dur = 0;
        m.olay.push(['ufle', d.x, d.y, 0]);
    }

    /** Geri sayımda, gol sevincinde: yalnız tokmaklar yürür, disk durur (tokmak diskin içine girmez). */
    function yalnizTokmak(m) {
        m.olay.length = 0;
        m.t.forEach((t, i) => {
            if (t.pk) { if (--t.pk.n <= 0) { t.hx = t.pk.x; t.hy = t.pk.y; t.pk = null; } else { t.hx += t.pk.dx; t.hy += t.pk.dy; } }
            if (t.yok) return;
            const dx = t.hx - t.x, dy = t.hy - t.y, u = Math.hypot(dx, dy), k = u > S.EL ? S.EL / u : 1;
            tokmakSinir(t, i, t.x + dx * k, t.y + dy * k);
            const ex = t.x - m.d.x, ey = t.y - m.d.y, e = Math.hypot(ex, ey), R = S.DR + S.TR + 1;
            if (e < R) { const ny = e ? ey / e : (i ? -1 : 1), nx = e ? ex / e : 0; tokmakSinir(t, i, m.d.x + nx * R, m.d.y + ny * R); }
            t.iz = [[0, 0], [0, 0], [0, 0]]; t.vx = t.vy = 0;
        });
    }

    /** Diskin gideceği yol, motorun kendisiyle: { nokta: [başlangıç, sekme yerleri…, bitiş], sek: [{ x, y, gel, git }], gol }.
        enCok: gösterilecek yan duvar sekmesi sayısı. Kale, duba, köşe ve sürtünme aynen hesaba katılır; tokmaklar yok sayılır. */
    function yol(m, vx, vy, enCok, enUzun) {
        const y = { d: { x: m.d.x, y: m.d.y, vx, vy }, t: [{ x: -999, y: 0, hx: -999, hy: 0, iz: [[0, 0], [0, 0], [0, 0]], yok: true }, { x: -999, y: 0, hx: -999, hy: 0, iz: [[0, 0], [0, 0], [0, 0]], yok: true }], maxV: m.maxV, dur: 0, olay: [], kalkan: [0, 0], kale: m.kale, engel: m.engel, rnd: () => 0.5, sonVuran: 0, sekme: 0, sikis: 0 };
        const nokta = [[y.d.x, y.d.y]], sekler = [];
        let gol = -1, uzun = 0;
        for (let n = 0; n < 420; n++) {
            const ox = y.d.x, oy = y.d.y, gx = y.d.vx, gy = y.d.vy;
            gol = adim(y);
            uzun += Math.hypot(y.d.x - ox, y.d.y - oy);
            if (gol >= 0) break;
            let bitti = false;
            for (const o of y.olay) {
                if (o[0] !== 'duvar' && o[0] !== 'engel' && o[0] !== 'direk') continue;
                nokta.push([o[1], o[2]]);
                if (o[0] === 'duvar') sekler.push({ x: o[1], y: o[2], gel: Math.atan2(gy, gx), git: Math.atan2(y.d.vy, y.d.vx) });
                if (o[0] !== 'duvar' || sekler.length > enCok) { bitti = true; break; }
            }
            if (bitti || (enUzun && uzun > enUzun) || Math.hypot(y.d.vx, y.d.vy) < 1) break;
        }
        const son = nokta[nokta.length - 1];
        if (Math.hypot(son[0] - y.d.x, son[1] - y.d.y) > 2) nokta.push([y.d.x, y.d.y]);
        return { nokta, sek: sekler, gol };
    }

    /** Değişken kare süresini sabit adımlara böler: hız her ekranda aynıdır. ilerle(ms, f) → iki adım arası pay (0..1). */
    function saat() {
        let birik = 0;
        return {
            ilerle(ms, f) { birik += Math.min(Math.max(ms, 0), 100); while (birik >= S.ADIM - 0.001) { birik -= S.ADIM; if (f() === false) { birik = 0; break; } } return Math.min(1, Math.max(0, birik / S.ADIM)); },
            sifirla() { birik = 0; },
        };
    }

    return { S, L, kis, yeni, servis, diskKoy, adim, yalnizTokmak, tokmakSinir, duvar, paket, yol, saat };
});
