/* ============================================
   Fizik Fırlatma motoru — kutular + tek palamut, DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Birim: 1 u = bir kasanın kenarı. x sağa, y YUKARI, zemin y = 0. Adım sabit (DT); aynı atış her ekranda aynı sonucu verir.
   Çözücü: sıralı itme (sequential impulses), temas belleğiyle; kutular devrilir, yığınlar durur, durunca uyur.
   Dünya:  D = Motor.kur(bolum)            → { kutular, yildizlar, palamut, olaylar }
           Motor.at(D, aci, kuvvet)        → palamudu sapandan bırakır
           Motor.adim(D)                   → bir DT ilerletir; D.olaylar'a { tip: 'carp'|'catla'|'kir'|'yildiz'|'bitti', … } ekler
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const DT = 1 / 120, TUR = 10, YER_CEKIMI = 16, SAPAN = { x: 0, y: 1.9 };
    const HIZ = 0.192;                 // kuvvet (0-100) → u/sn: 100 kuvvet, 45°, Dünya'da ~24 u gider
    const R = 0.34;                    // palamudun yarıçapı
    // can: kırılma eşiği (itme birimi); yog: yoğunluk
    const TIP = {
        kasa: { w: 1, h: 1, can: 5.5, yog: 0.55, tur: 'tahta' }, dikme: { w: 0.5, h: 2, can: 5, yog: 0.6, tur: 'tahta' },
        kalas2: { w: 2, h: 0.5, can: 5, yog: 0.55, tur: 'tahta' }, kalas3: { w: 3, h: 0.5, can: 5.5, yog: 0.55, tur: 'tahta' },
        tas: { w: 1, h: 1, can: 13, yog: 1.5, tur: 'tas' }, tasdik: { w: 1, h: 2, can: 16, yog: 1.5, tur: 'tas' },
        aykasa: { w: 1, h: 1, can: 6, yog: 0.55, tur: 'ay' }, aydikme: { w: 0.5, h: 2, can: 5, yog: 0.6, tur: 'ay' },
        aykalas2: { w: 2, h: 0.5, can: 5, yog: 0.5, tur: 'ay' }, aykalas3: { w: 3, h: 0.5, can: 5.5, yog: 0.5, tur: 'ay' },
    };
    const SURTUNME = 0.55, KURTAR = 0.2, PAY = 0.006, UYKU = 0.5;

    function kutu(tip, x, y, a) {
        const t = TIP[tip], m = t.w * t.h * t.yog;
        return { tip, tur: t.tur, w: t.w, h: t.h, x, y: y + t.h / 2, a: a || 0, vx: 0, vy: 0, w0: 0, im: 1 / m, ii: 12 / (m * (t.w * t.w + t.h * t.h)), can: t.can, tam: t.can, uyku: 0, uyur: true, no: 0 };
    }

    function kur(b) {
        const D = { cekim: YER_CEKIMI * (b.g || 1), sag: b.sag || 17, kutular: b.kutular.map((k) => kutu(...k)), yildizlar: b.yildizlar.map((y) => ({ x: y[0], y: y[1], vy: 0, alindi: false, bagli: null, sabit: !!y[2] })), palamut: null, olaylar: [], t: 0, temas: new Map(), no: 1 };
        for (const k of D.kutular) k.no = D.no++;
        // yıldız altındaki kutuya bağlıdır: kutu kayar ya da kırılırsa yıldız düşer
        for (const s of D.yildizlar) {
            for (const k of D.kutular) if (Math.abs(s.x - k.x) < k.w / 2 + 0.1 && Math.abs(s.y - 0.55 - (k.y + k.h / 2)) < 0.12) s.bagli = { k, dx: s.x - k.x, dy: s.y - k.y };
        }
        return D;
    }

    function hiz(aci, kuvvet) {
        const r = aci * Math.PI / 180, v = kuvvet * HIZ;
        return { vx: Math.cos(r) * v, vy: Math.sin(r) * v };
    }

    function at(D, aci, kuvvet) {
        const v = hiz(aci, kuvvet), m = Math.PI * R * R * 1.9;
        D.palamut = { top: true, x: SAPAN.x, y: SAPAN.y, a: 0, vx: v.vx, vy: v.vy, w0: -v.vx * 0.35, im: 1 / m, ii: 2 / (m * R * R), t: 0, dur: 0, no: 0, carpti: false };
        for (const k of [...D.temas.keys()]) if (k.startsWith('0:')) D.temas.delete(k);
    }

    // Atış yolu (öngörü çizgisi): adim() ile aynı integrasyon
    function yol(b, aci, kuvvet, n, ara) {
        const v = hiz(aci, kuvvet), g = YER_CEKIMI * (b.g || 1), P = [];
        let x = SAPAN.x, y = SAPAN.y, vy = v.vy;
        for (let i = 1; i <= n * ara && y > R; i++) { vy -= g * DT; x += v.vx * DT; y += vy * DT; if (i % ara === 0) P.push([x, y]); }
        return P;
    }

    const kose = (k) => {
        const c = Math.cos(k.a), s = Math.sin(k.a), w = k.w / 2, h = k.h / 2;
        return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [k.x + c * x - s * y, k.y + s * x + c * y]);
    };

    // n: b'ye doğru; dönen temaslar: { x, y, nx, ny, d (girinti), id }
    function zeminTemas(k, L) {
        if (k.top) { if (k.y < R) L.push({ a: null, b: k, x: k.x, y: 0, nx: 0, ny: 1, d: R - k.y, id: k.no + ':z' }); return; }
        if (k.y > k.w + k.h) return;
        kose(k).forEach((p, i) => { if (p[1] < 0) L.push({ a: null, b: k, x: p[0], y: p[1], nx: 0, ny: 1, d: -p[1], id: k.no + ':z' + i }); });
    }

    function topKutu(t, k, L) {
        const c = Math.cos(k.a), s = Math.sin(k.a), dx = t.x - k.x, dy = t.y - k.y, w = k.w / 2, h = k.h / 2;
        const lx = c * dx + s * dy, ly = -s * dx + c * dy;
        let qx = Math.max(-w, Math.min(w, lx)), qy = Math.max(-h, Math.min(h, ly)), nx = lx - qx, ny = ly - qy, u = Math.hypot(nx, ny), d;
        if (u > R) return;
        if (u > 1e-6) { nx /= u; ny /= u; d = R - u; } else if (w - Math.abs(lx) < h - Math.abs(ly)) { nx = Math.sign(lx) || 1; ny = 0; d = w - Math.abs(lx) + R; qx = nx * w; } else { nx = 0; ny = Math.sign(ly) || 1; d = h - Math.abs(ly) + R; qy = ny * h; }
        L.push({ a: k, b: t, x: k.x + c * qx - s * qy, y: k.y + s * qx + c * qy, nx: c * nx - s * ny, ny: s * nx + c * ny, d, id: '0:' + k.no });
    }

    function kutuKutu(a, b, L) {
        const rr = (a.w + a.h + b.w + b.h) / 2;
        if (Math.abs(a.x - b.x) > rr || Math.abs(a.y - b.y) > rr) return;
        const A = kose(a), B = kose(b);
        let en = -1e9, yuz = null;
        for (const [P, Q, ters] of [[A, B, 0], [B, A, 1]]) {
            for (let i = 0; i < 4; i++) {
                const p = P[i], q = P[(i + 1) % 4], u = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / u, ny = -(q[0] - p[0]) / u;
                let en2 = 1e9;
                for (const z of Q) en2 = Math.min(en2, (z[0] - p[0]) * nx + (z[1] - p[1]) * ny);
                if (en2 > 0) return;
                if (en2 > en + (ters ? 0.004 : 0)) { en = en2; yuz = { P, Q, i, nx, ny, ters }; }
            }
        }
        const { P, Q, i, nx, ny, ters } = yuz;
        let j = 0, en3 = 1e9;                                   // karşı kutunun en ters yüzü
        for (let k = 0; k < 4; k++) {
            const p = Q[k], q = Q[(k + 1) % 4], z = (q[1] - p[1]) * nx - (q[0] - p[0]) * ny;
            if (z < en3) { en3 = z; j = k; }
        }
        let S = [[...Q[j], j], [...Q[(j + 1) % 4], (j + 1) % 4]];
        const p = P[i], q = P[(i + 1) % 4], u = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / u, ty = (q[1] - p[1]) / u;
        for (const [ex, ey, sx, sy, e] of [[p[0], p[1], tx, ty, 4], [q[0], q[1], -tx, -ty, 5]]) {
            const d0 = (S[0][0] - ex) * sx + (S[0][1] - ey) * sy, d1 = (S[1][0] - ex) * sx + (S[1][1] - ey) * sy, Y = [];
            if (d0 >= 0) Y.push(S[0]);
            if (d1 >= 0) Y.push(S[1]);
            if (d0 * d1 < 0) { const o = d0 / (d0 - d1); Y.push([S[0][0] + o * (S[1][0] - S[0][0]), S[0][1] + o * (S[1][1] - S[0][1]), e]); }
            S = Y;
            if (S.length < 2) return;
        }
        for (const z of S) {
            const d = -((z[0] - p[0]) * nx + (z[1] - p[1]) * ny);
            if (d >= 0) L.push({ a: ters ? b : a, b: ters ? a : b, x: z[0], y: z[1], nx, ny, d, id: `${ters ? b.no : a.no}:${ters ? a.no : b.no}:${i}${z[2]}` });
        }
    }

    const uyandir = (k) => { if (k && !k.top) { k.uyur = false; k.uyku = 0; } };

    function itme(c, px, py) {
        const { a, b } = c;
        if (a && !a.uyur) { a.vx -= px * a.im; a.vy -= py * a.im; a.w0 -= a.ii * (c.ax * py - c.ay * px); }
        if (!b.uyur) { b.vx += px * b.im; b.vy += py * b.im; b.w0 += b.ii * (c.bx * py - c.by * px); }
    }
    const goreli = (c) => {
        const { a, b } = c;
        return [b.vx - b.w0 * c.by - (a ? a.vx - a.w0 * c.ay : 0), b.vy + b.w0 * c.bx - (a ? a.vy + a.w0 * c.ax : 0)];
    };

    function temaslar(D) {
        const L = [], K = D.kutular, t = D.palamut;
        for (let i = 0; i < K.length; i++) {
            if (!K[i].uyur) zeminTemas(K[i], L);
            for (let j = i + 1; j < K.length; j++) if (!K[i].uyur || !K[j].uyur) kutuKutu(K[i], K[j], L);
            if (t) topKutu(t, K[i], L);
        }
        if (t) zeminTemas(t, L);
        return L;
    }

    function adim(D) {
        const g = D.cekim, K = D.kutular, t = D.palamut;
        D.t += DT;
        for (const k of K) if (!k.uyur) k.vy -= g * DT;
        if (t) { t.vy -= g * DT; t.t += DT; }

        let L = temaslar(D);
        // uyuyan kutuya hızlı bir şey değerse uyanır (temaslar bir kez daha bulunur)
        let yeni = false;
        for (const c of L) {
            for (const [x, y] of [[c.a, c.b], [c.b, c.a]]) if (x && !x.top && x.uyur && y && (y.top ? Math.hypot(y.vx, y.vy) > 0.6 : !y.uyur && Math.hypot(y.vx, y.vy) + Math.abs(y.w0) > 0.25)) { uyandir(x); yeni = true; }
        }
        if (yeni) L = temaslar(D);

        const eski = D.temas;
        D.temas = new Map();
        for (const c of L) {
            const { a, b } = c, sa = a && !a.uyur, sb = !b.uyur;
            c.ax = a ? c.x - a.x : 0; c.ay = a ? c.y - a.y : 0; c.bx = c.x - b.x; c.by = c.y - b.y;
            const kut = (nx, ny) => { const ra = c.ax * ny - c.ay * nx, rb = c.bx * ny - c.by * nx; return 1 / Math.max(1e-9, (sa ? a.im + a.ii * ra * ra : 0) + (sb ? b.im + b.ii * rb * rb : 0)); };
            c.mn = kut(c.nx, c.ny); c.mt = kut(c.ny, -c.nx);
            const [vx, vy] = goreli(c), vn = vx * c.nx + vy * c.ny;
            const sek = b.top && vn < -2 ? 0.28 : 0;
            c.hedef = -sek * vn + Math.min(1.2, KURTAR / DT * Math.max(0, c.d - PAY));
            c.vn0 = vn;
            const e = eski.get(c.id);
            c.pn = e ? e.pn : 0; c.pt = e ? e.pt : 0;
            if (e) itme(c, c.pn * c.nx + c.pt * c.ny, c.pn * c.ny - c.pt * c.nx);
            D.temas.set(c.id, c);
        }
        for (let i = 0; i < TUR; i++) {
            for (const c of L) {
                let [vx, vy] = goreli(c), p0 = c.pn;
                c.pn = Math.max(0, p0 + c.mn * (c.hedef - vx * c.nx - vy * c.ny));
                itme(c, (c.pn - p0) * c.nx, (c.pn - p0) * c.ny);
                [vx, vy] = goreli(c); p0 = c.pt;
                const en = SURTUNME * c.pn;
                c.pt = Math.max(-en, Math.min(en, p0 - c.mt * (vx * c.ny - vy * c.nx)));
                itme(c, (c.pt - p0) * c.ny, -(c.pt - p0) * c.nx);
            }
        }
        hasar(D, L);

        for (const k of D.kutular) {
            if (k.uyur) continue;
            k.x += k.vx * DT; k.y += k.vy * DT; k.a += k.w0 * DT;
            k.w0 *= 0.9985;
            k.uyku = Math.hypot(k.vx, k.vy) < 0.10 && Math.abs(k.w0) < 0.10 ? k.uyku + DT : 0;
            if (k.uyku > UYKU) { k.uyur = true; k.vx = k.vy = k.w0 = 0; }
        }
        if (t) {
            t.x += t.vx * DT; t.y += t.vy * DT; t.a += t.w0 * DT;
            if (t.carpti) { t.vx *= 0.9975; t.w0 *= 0.99; }
            t.dur = Math.hypot(t.vx, t.vy) < 0.45 ? t.dur + DT : 0;
        }
        yildizAdim(D);
        if (t && (t.dur > 0.35 || t.x > D.sag + 1.5 || t.x < -6 || t.t > 9)) { D.palamut = null; D.olaylar.push({ tip: 'bitti', x: t.x, y: t.y }); }
    }

    // Çarpma şiddeti = temas itmesi. Yalnız çarpma anı sayılır (durgun yükün ağırlığı kutuyu kırmaz).
    function hasar(D, L) {
        for (const c of L) {
            if (c.vn0 > -1.6) continue;
            const P = c.pn * Math.min(1, -c.vn0 / 3);
            if (c.b.top || (c.a && c.a.top)) { const p = c.b.top ? c.b : c.a; if (!p.carpti || P > 1) D.olaylar.push({ tip: 'carp', x: c.x, y: c.y, guc: P, zemin: !c.a }); p.carpti = true; }
            for (const k of [c.a, c.b]) {
                if (!k || k.top || k.can <= 0 || P < 0.7) continue;
                const once = k.can / k.tam;
                k.can -= P * (c.b.top ? 1.5 : 0.8);
                if (k.can <= 0) continue;
                if (once > 0.62 && k.can / k.tam <= 0.62) D.olaylar.push({ tip: 'catla', x: k.x, y: k.y, tur: k.tur });
            }
        }
        const olu = D.kutular.filter((k) => k.can <= 0);
        if (!olu.length) return;
        D.kutular = D.kutular.filter((k) => k.can > 0);
        for (const o of olu) {
            D.olaylar.push({ tip: 'kir', x: o.x, y: o.y, w: o.w, h: o.h, a: o.a, tur: o.tur });
            for (const k of D.kutular) if (Math.abs(k.x - o.x) < (k.w + k.h + o.w + o.h) / 2 && Math.abs(k.y - o.y) < (k.w + k.h + o.w + o.h) / 2) uyandir(k);
            if (D.palamut) { D.palamut.vx *= 0.92; D.palamut.vy *= 0.92; }
        }
    }

    function yildizAdim(D) {
        const t = D.palamut;
        for (const s of D.yildizlar) {
            if (s.alindi) continue;
            const b = s.bagli;
            if (b) {
                const e = Math.abs(Math.atan2(Math.sin(b.k.a), Math.cos(b.k.a)));
                if (b.k.can <= 0 || e > 0.30) s.bagli = null;       // dayanağı kırıldı ya da devrildi
                else { const c = Math.cos(b.k.a), q = Math.sin(b.k.a); s.x = b.k.x + c * b.dx - q * b.dy; s.y = b.k.y + q * b.dx + c * b.dy; }
            } else if (!s.sabit) {
                s.vy = Math.max(-6, s.vy - D.cekim * 0.55 * DT);
                s.y += s.vy * DT;
            }
            if ((t && Math.hypot(t.x - s.x, t.y - s.y) < R + 0.42) || s.y < 0.42) { s.alindi = true; D.olaylar.push({ tip: 'yildiz', x: s.x, y: s.y }); }
        }
    }

    const durgun = (D) => !D.palamut && D.kutular.every((k) => k.uyur || Math.hypot(k.vx, k.vy) < 0.25) && D.yildizlar.every((s) => s.alindi || s.bagli || s.sabit);

    const Motor = { DT, SAPAN, R, TIP, YER_CEKIMI, kur, at, adim, yol, hiz, kose, durgun };
    if (typeof module !== 'undefined' && module.exports) module.exports = Motor; else kok.FizikMotor = Motor;
}(typeof window !== 'undefined' ? window : globalThis));
