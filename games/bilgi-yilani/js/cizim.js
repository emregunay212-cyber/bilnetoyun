/* Bilgi Yılanı — çizim. Üç tuval üst üste: #zemin (doku, süs; yalnız yerleşimde çizilir), #cv (Kıvrık, meyve, engel; her kare), #cerceve (kenar şeridi, çit).
   Kural js/motor.js'te hep 13 × 9 hesaplanır; dik ekranda burada satır-sütun yer değiştirir (V.dik). Resimler: tools/blender/oyunlar/bilgi-yilani.py */
/* global OyunGorsel, YilanMotor */
'use strict';
window.YilanCizim = (function () {
    const M = YilanMotor, PI2 = Math.PI * 2;
    const GORSEL = OyunGorsel.ac('bilgi-yilani', { once: ['kivrik', 'meyve', 'bahce', 'zemin_1', 'dis_1'] });
    const MEYVE = ['elma', 'armut', 'portakal', 'limon', 'cilek', 'karpuz', 'uzum', 'seftali'];
    const MEYVE_RENK = ['#e8352e', '#c3d23a', '#f59a1c', '#f7cf2b', '#ee2f50', '#3c9a48', '#c43a7c', '#ff8a6a'];
    const ZEMIN_RENK = [['#fff6ee', '#f9d9d2', '#cfe6ea'], ['#f7e6c2', '#eed7a6', '#9fdfe0'], ['#f7fafd', '#dfeaf6', '#e6d3bd'], ['#eed4ab', '#e0be8f', '#a9cbc5'], ['#edd6b4', '#e1c294', '#cfe0ea']];
    const YAZI = '#33274F', KONTUR = '#2f1c78';
    // alanın dışındaki süsler: [ad, yan (-1 sol, 1 sağ), dikey yer 0..1, boy, dönme]
    const SUS = [
        [['s_tabak', -1, 0.34, 1.15, 0], ['s_catal', -1, 0.76, 1.05, -0.16], ['s_bardak', 1, 0.24, 1.1, 0]],
        [['s_kova', -1, 0.36, 1.2, 0], ['s_yildiz', -1, 0.80, 1.05, -0.2], ['s_kabuk', 1, 0.22, 1.1, 0.25]],
        [['s_caydanlik', -1, 0.36, 1.1, 0], ['s_cay', -1, 0.78, 1.15, 0], ['s_cay', 1, 0.24, 1.0, 0]],
        [['s_yumak', -1, 0.36, 1.2, 0], ['yastik_1', -1, 0.80, 1.35, 0], ['yastik_0', 1, 0.24, 1.2, 0.2]],
        [['s_terazi', -1, 0.36, 1.05, 0], ['kasa_1', -1, 0.80, 1.35, 0], ['kasa_0', 1, 0.24, 1.2, 0]],
    ];
    const $ = (id) => document.getElementById(id);
    const tz = $('zemin'), cv = $('cv'), tc = $('cerceve'), zx = tz.getContext('2d'), cx = cv.getContext('2d'), kx = tc.getContext('2d');
    const az = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const yildizR = new Image(); yildizR.src = OyunGorsel.yol('ortak', 'yildiz');

    const V = { w: 0, h: 0, dpr: 1, dik: false, hucre: 40, k: 0.6, km: 0.6, x0: 0, y0: 0, sut: 13, sat: 9, bant: 10, bahce: 0, tur: 'genis', sepet: null };
    let serit = null, seritP = 0, seritH = 0;
    // çizimin kendi belleği: süslü geçişler (kuralı etkilemez)
    const G = { boy: 3, aci: 0, meyve: new Map(), efekt: [], parca: [], sisler: [], yuz: '', yuzSure: 0, kirp: 2, sapka: 0, sepetZip: 0, sepette: [], cikis: null, titre: 0 };

    const ekranX = (x, y) => V.x0 + ((V.dik ? y : x) + 0.5) * V.hucre, ekranY = (x, y) => V.y0 + ((V.dik ? x : y) + 0.5) * V.hucre;
    const yumusak = (u) => u * u * (3 - 2 * u), zipla = (u) => (u >= 1 ? 1 : 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2));

    /* ---------------- yerleşim ---------------- */
    /** Alanın yerini ve hücre boyunu hesaplar; V.tur: genis | yan | dik | kisa (stil buna göre dizilir) */
    function olc(w, h) {
        const dik = h > w * 1.02;
        let tur, hucre, ust, bant, sol = 0;
        if (dik) {
            const gen = (w - 14) / 9, normal = Math.min(gen, (h - 110 - 48 - 26) / 13), kisa = Math.min(gen, (h - 62 - 8) / 13);
            tur = normal >= Math.min(40, kisa * 0.95) ? 'dik' : 'kisa';
            hucre = tur === 'dik' ? normal : kisa;
            ust = tur === 'dik' ? 110 : 62; bant = Math.max(8, Math.min(24, hucre * 0.4));
        } else {
            // yatık telefon: solda soru, sağda sepet; dar ekranda soruya sepetten çok yer ayrılır (en uzun sözcük "sayısının" büyük yazıyla sığsın)
            const kisaE = h < 500, yan = Math.max(104, Math.min(190, w * 0.15)), SOL = 130, SAG = 86;
            tur = kisaE ? 'yan' : 'genis';
            hucre = Math.min((w - (kisaE ? SOL + SAG : 2 * yan)) / 13, kisaE ? (h - 18) / 9 : (h - 66 - 50) / 9, 92);
            ust = kisaE ? 0 : 66; bant = kisaE ? 12 : Math.min(26, hucre * 0.36);
            if (kisaE) sol = Math.max(SOL, (w - 13 * hucre) / 2);
        }
        hucre = Math.floor(hucre * 2) / 2;
        const sut = dik ? 9 : 13, sat = dik ? 13 : 9, alt = tur === 'dik' ? 48 : 0;
        if (tur === 'dik') bant = Math.min(bant, (h - ust - alt - hucre * sat) / 2);
        const y0 = ust + (h - ust - alt - hucre * sat) / 2;
        return { w, h, dik, tur, hucre, sut, sat, bant, k: hucre / 64, x0: Math.round(sol || (w - hucre * sut) / 2), y0: Math.round(tur === 'dik' ? Math.min(y0, ust + bant + 22) : tur === 'genis' ? ust + bant - 2 + Math.max(0, (h - ust - 2 * bant - hucre * sat) / 2) : y0) };
    }
    function yerles(bahce) {
        Object.assign(V, olc(innerWidth, innerHeight), { bahce, dpr: Math.min(2, window.devicePixelRatio || 1) });
        V.km = Math.max(V.k * 1.02, Math.min(V.k * (V.hucre < 30 ? 1.36 : 1.28), 0.70));
        for (const c of [tz, cv, tc]) { c.width = Math.round(V.w * V.dpr); c.height = Math.round(V.h * V.dpr); c.style.width = V.w + 'px'; c.style.height = V.h + 'px'; }
        const sag = V.w - (V.x0 + V.hucre * V.sut + V.bant);
        V.sepet = V.tur === 'genis' || V.tur === 'yan' ? { x: V.w - sag / 2, y: V.tur === 'yan' ? V.h * 0.60 : V.h * 0.62, k: Math.min(1.35, (sag - 14) / 142) } : null;
        serit = null;
        const e = document.documentElement;
        e.dataset.yer = V.tur;
        const S = { '--yan': V.x0 - V.bant + 'px', '--sag': sag + 'px', '--alan-y': V.y0 + 'px', '--alan-alt': V.y0 + V.hucre * V.sat + 'px', '--bant': V.bant + 'px', '--sepet-x': (V.sepet ? V.sepet.x : 0) + 'px', '--sepet-alt': (V.sepet ? V.sepet.y + 62 * V.sepet.k : 0) + 'px' };
        for (const a in S) e.style.setProperty(a, S[a]);
        zeminCiz(); cerceveCiz();
        return V;
    }
    function bahceYukle(b) {
        const L = ['zemin_' + (b + 1), 'dis_' + (b + 1), 'sus'].map((a) => GORSEL.yukle(a));
        return Promise.all(L).then(() => { if (V.bahce === b && V.w) zeminCiz(); }, () => {});
    }

    function dose(c, ad, x, y, boy, gen, yuk) {
        const r = GORSEL.resim(ad);
        if (!r) return false;
        const d = V.dpr, b = Math.round(boy * d);
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
        for (let i = 0; i * b < gen * d; i++) for (let j = 0; j * b < yuk * d; j++) c.drawImage(r, Math.round(x * d) + i * b, Math.round(y * d) + j * b, b + (b % 1 ? 1 : 0), b);
        c.restore();
        return true;
    }
    function zeminCiz() {
        const c = zx, b = V.bahce + 1, R = ZEMIN_RENK[V.bahce], G_ = V.hucre * V.sut, Y = V.hucre * V.sat;
        c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
        c.fillStyle = R[2]; c.fillRect(0, 0, V.w, V.h);
        dose(c, 'dis_' + b, 0, 0, Math.max(150, 256 * V.k), V.w, V.h);
        const ay = c.createRadialGradient(V.w / 2, V.h / 2, Math.min(V.w, V.h) * 0.3, V.w / 2, V.h / 2, Math.max(V.w, V.h) * 0.7);
        ay.addColorStop(0, 'rgba(255,255,255,.12)'); ay.addColorStop(1, 'rgba(60,40,90,.16)');
        c.fillStyle = ay; c.fillRect(0, 0, V.w, V.h);
        susCiz(c);
        // alan: gölge, zemin, kenardan içeri düşen gölge
        c.save(); c.shadowColor = 'rgba(50,30,70,.38)'; c.shadowBlur = 22 * V.dpr; c.shadowOffsetY = 7 * V.dpr; c.fillStyle = R[0];
        c.fillRect(V.x0 - V.bant * 0.7, V.y0 - V.bant * 0.7, G_ + V.bant * 1.4, Y + V.bant * 1.4); c.restore();
        c.save(); c.beginPath(); c.rect(V.x0 - 2, V.y0 - 2, G_ + 4, Y + 4); c.clip();
        for (let i = 0; i < V.sut; i++) for (let j = 0; j < V.sat; j++) { c.fillStyle = R[(i + j) % 2]; c.fillRect(V.x0 + i * V.hucre, V.y0 + j * V.hucre, V.hucre + 1, V.hucre + 1); }
        const r = GORSEL.resim('zemin_' + b);
        if (r) for (let i = 0; i < V.sut; i += 4) for (let j = 0; j < V.sat; j += 4) c.drawImage(r, V.x0 + i * V.hucre, V.y0 + j * V.hucre, V.hucre * 4 + 0.3, V.hucre * 4 + 0.3);
        const n = V.hucre * 0.30;
        for (const [x, y, x2, y2] of [[0, 0, 0, n], [0, Y, 0, Y - n], [0, 0, n, 0], [G_, 0, G_ - n, 0]]) {
            const g = c.createLinearGradient(V.x0 + x, V.y0 + y, V.x0 + x2, V.y0 + y2);
            g.addColorStop(0, 'rgba(80,45,70,.20)'); g.addColorStop(1, 'rgba(80,45,70,0)');
            c.fillStyle = g; c.fillRect(V.x0, V.y0, G_, Y);
        }
        c.restore();
    }
    function golge(c, x, y, rx, ry, a) { c.fillStyle = `rgba(60,34,70,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, PI2); c.fill(); }
    const susVar = (ad) => !!GORSEL.resim(window.OYUN_GORSEL['bilgi-yilani'].kare[ad][0]);
    function susCiz(c) {
        if (V.tur === 'dik' || V.tur === 'kisa') {                    // alttaki boş şerit
            const ust = V.y0 + V.hucre * V.sat + V.bant + 52, yer = V.h - ust - 8, [a, , e] = SUS[V.bahce];
            if (V.tur === 'kisa' || yer < 56) return;
            for (const [ad, x] of [[a[0], 0.2], [e[0], 0.8]]) {
                const o = GORSEL.olcu(ad);
                if (!o || !susVar(ad)) continue;
                const k = Math.min(1.2, yer / o.h), y = ust - o.y * k + (yer - o.h * k) / 2;
                golge(c, V.w * x + 4, y + o.h * 0.20 * k, o.w * 0.46 * k, o.h * 0.30 * k, 0.13);
                GORSEL.ciz(c, ad, V.w * x, y, k);
            }
            return;
        }
        const gen = V.x0 - V.bant;
        for (const [ad, yan, u, boy, don] of SUS[V.bahce]) {
            if (V.tur === 'yan') continue;
            const o = GORSEL.olcu(ad);
            if (!o || !susVar(ad)) continue;
            const k = Math.min(boy * 1.1, (gen - 22) / o.w), x = yan < 0 ? gen / 2 : V.w - gen / 2, y = 70 + (V.h - 90) * u;
            golge(c, x + 5, y + o.h * 0.20 * k, o.w * 0.46 * k, o.h * 0.30 * k, 0.13);
            GORSEL.ciz(c, ad, x, y, k, { don });
        }
    }
    function cerceveCiz() {
        const c = kx, b = V.bahce + 1, G_ = V.hucre * V.sut, Y = V.hucre * V.sat, kb = V.bant / 30, ic = 15 * kb;
        c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.w, V.h);
        const kenar = (x, y, boy, don) => {
            const n = Math.max(1, Math.round(boy / (128 * kb))), g = boy / n, ex = g / (128 * kb);
            for (let i = 0; i < n; i++) { const t = -boy / 2 + g * (i + 0.5); GORSEL.ciz(c, 'kenar_' + b, x + t * Math.cos(don), y + t * Math.sin(don), kb, { don, ex: ex * 1.012 }); }
        };
        kenar(V.x0 + G_ / 2, V.y0 - ic, G_, 0); kenar(V.x0 + G_ + ic, V.y0 + Y / 2, Y, Math.PI / 2);
        kenar(V.x0 + G_ / 2, V.y0 + Y + ic, G_, Math.PI); kenar(V.x0 - ic, V.y0 + Y / 2, Y, -Math.PI / 2);
        [[-ic, -ic, 0], [G_ + ic, -ic, 1], [G_ + ic, Y + ic, 2], [-ic, Y + ic, 3]].forEach(([x, y, i]) => GORSEL.ciz(c, 'kose_' + b, V.x0 + x, V.y0 + y, kb * 1.06, { don: i * Math.PI / 2 }));
        if (V.bahce < 3) return;
        // çit: arka sıra, yanlar, ön sıra, köşe direkleri
        const h = V.hucre, k = V.k;
        for (let i = 0; i < V.sut; i++) GORSEL.ciz(c, 'cit_yatay', V.x0 + (i + 0.5) * h, V.y0 - 1 * k, k, { ex: 1.01 });
        for (let j = 0; j < V.sat; j++) for (const x of [V.x0 - 9 * k, V.x0 + G_ + 9 * k]) GORSEL.ciz(c, 'cit_dikey', x, V.y0 + (j + 0.5) * h, k, { ey: 1.01 });
        for (let i = 0; i < V.sut; i++) GORSEL.ciz(c, 'cit_yatay', V.x0 + (i + 0.5) * h, V.y0 + Y + 19 * k, k, { ex: 1.01 });
        for (const [x, y] of [[-9, 0], [G_ / k + 9, 0], [-9, Y / k + 19], [G_ / k + 9, Y / k + 19]]) GORSEL.ciz(c, 'cit_kose', V.x0 + x * k, V.y0 + y * k, k * 1.05);
    }

    /* ---------------- Kıvrık ---------------- */
    function seritHazirla() {
        const T = window.OYUN_GORSEL['bilgi-yilani'].kare.govde, r = GORSEL.resim('kivrik');
        if (!r || !T) return false;
        const [, sx, sy, sw, sh, ox, , w, h] = T, q = sw / w, P = Math.round(V.hucre * V.dpr), Y = Math.ceil(h * V.k * V.dpr);
        serit = document.createElement('canvas'); serit.width = P * 2; serit.height = Y;
        const s = serit.getContext('2d');
        s.imageSmoothingQuality = 'high';
        for (let i = 0; i < 2; i++) s.drawImage(r, sx + (-32 - ox) * q, sy, 64 * q, sh, i * P, 0, P, Y);
        seritP = P; seritH = Y;
        return true;
    }
    /** Baştan d hücre gerideki nokta, ekran konumu ve yönüyle */
    function nokta(D, d) {
        const s = D.durum === 'giris' ? D.giren - d : D.p - d;
        if (D.durum === 'giris' && s > 0) return null;
        if (D.durum === 'bitti') return null;
        const y = M.yol(D, s), a = Math.max(0, 1 - d / 1.1), q = a * a;
        const x = y.x + D.kay.x * q, z = y.y + D.kay.y * q;
        return { x: ekranX(x, z), y: ekranY(x, z), dx: V.dik ? y.dy : y.dx, dy: V.dik ? y.dx : y.dy, delik: y.delik };
    }
    /** Kenarı açık bahçede haritadan taşan parça karşı kenarda da görünür */
    function kopyalar(D, x, y, f) {
        f(x, y);
        if (D.B.kapali) return;
        const G_ = V.hucre * V.sut, Y = V.hucre * V.sat, p = V.hucre * 0.95;
        if (x < V.x0 + p) f(x + G_, y); else if (x > V.x0 + G_ - p) f(x - G_, y);
        if (y < V.y0 + p) f(x, y + Y); else if (y > V.y0 + Y - p) f(x, y - Y);
    }
    function yilanCiz(D, t) {
        const c = cx, h = V.hucre, dpr = V.dpr, adim = Math.max(2, 2.6 / dpr * 1.3) / h, L = G.boy - 1 + 0.42, P = [];
        for (let d = 0; d <= L; d += d > L - 1.3 ? adim / 2.5 : adim) {   // incelen kuyrukta dilimler sık: kenarı basamaklanmasın
            const n = nokta(D, d); if (n) { n.d = d; P.push(n); } }
        if (!P.length) return;
        const kal = (d) => { const u = Math.min(1, (L - d) / 1.25); let r = 0.16 + 0.84 * Math.sin(u * Math.PI / 2); for (const s of G.sisler) r *= 1 + 0.34 * Math.exp(-(((d - s.d) / 0.38) ** 2)); return r; };
        // gölge: tek yol, yarı saydam
        const gx = h * 0.05, gy = h * 0.12;
        c.save(); c.strokeStyle = 'rgba(58,30,84,.20)'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = h * 0.72;
        c.beginPath();
        let o = null;
        for (const n of P) {
            if (n.d > L - 0.45) break;
            if (!o || Math.hypot(n.x - o.x, n.y - o.y) > h * 0.6 || n.delik !== undefined && n.delik < 0.3) c.moveTo(n.x + gx, n.y + gy); else c.lineTo(n.x + gx, n.y + gy);
            o = n;
        }
        c.stroke(); c.restore();
        if (!serit && !seritHazirla()) return yedekYilan(D, P);
        // gövde: şeritten ince dilimler, kuyruktan başa
        const gen = adim * h * 2.3, pay = gen * dpr;
        const u = P[P.length - 1];
        kopyalar(D, u.x, u.y, (x, y) => { c.fillStyle = KONTUR; c.beginPath(); c.arc(x, y, h * 0.36 * kal(u.d) + 2.4 * V.k, 0, PI2); c.fill(); c.fillStyle = '#7a56dc'; c.beginPath(); c.arc(x, y, h * 0.36 * kal(u.d), 0, PI2); c.fill(); });
        for (let i = P.length - 1; i >= 0; i--) {
            const n = P[i];
            if (n.d < 0.12) break;
            let r = kal(n.d);
            if (n.delik !== undefined) { if (n.delik < 0.08) continue; r *= 0.62 + 0.38 * Math.min(1, n.delik / 0.45); }
            const sx = (((-n.d * seritP - pay / 2) % seritP) + seritP) % seritP, yk = seritH / dpr * r;
            kopyalar(D, n.x, n.y, (x, y) => {
                c.setTransform(n.dx * dpr, n.dy * dpr, -n.dy * dpr, n.dx * dpr, x * dpr, y * dpr);
                c.drawImage(serit, sx, 0, pay, seritH, -gen / 2, -yk / 2, gen, yk);
            });
        }
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        basCiz(D, P[0], t);
    }
    /** Resim inmeden (yavaş ağ) oynanırken: düz gövde, başı belli olsun diye iri ve gözlü */
    function yedekYilan(D, P) {
        const b = P[0], h = V.hucre, daire = (x, y, r, renk) => { cx.fillStyle = renk; cx.beginPath(); cx.arc(x, y, r * h, 0, PI2); cx.fill(); };
        for (const n of P) kopyalar(D, n.x, n.y, (x, y) => daire(x, y, 0.36, '#7a5ae0'));
        kopyalar(D, b.x, b.y, (x, y) => {
            daire(x, y, 0.46, '#7a5ae0');
            for (const s of [-1, 1]) for (const [on, r, renk] of [[0.16, 0.13, '#fff'], [0.21, 0.07, KONTUR]]) daire(x + (b.dx * on - b.dy * s * 0.2) * h, y + (b.dy * on + b.dx * s * 0.2) * h, r, renk);
        });
    }
    function basCiz(D, n, t) {
        if (n.d > 0.3) return;
        const c = cx, k = V.k * 1.04, kucul = n.delik === undefined ? 1 : 0.25 + 0.75 * Math.min(1, n.delik / 0.5);
        const ad = 'bas_' + yuzSec(D), sal = az ? 0 : Math.sin(t * 7) * 0.035;
        const zor = G.titre > 0 ? Math.sin(t * 60) * 3 * G.titre : 0;
        kopyalar(D, n.x + zor, n.y, (x, y) => {
            if (!GORSEL.ciz(c, ad, x, y, k * kucul, { don: G.aci })) { c.fillStyle = '#7a5ae0'; c.beginPath(); c.arc(x, y, V.hucre * 0.5, 0, PI2); c.fill(); }
            const g = -21 * k * kucul;
            GORSEL.ciz(c, 'sapka', x + g * Math.cos(G.aci), y + g * Math.sin(G.aci), k * kucul * 1.02, { don: G.aci + sal + G.sapka });
        });
        if (D.koruma > 0 && D.durum !== 'geri') {                      // koruma: çevresinde açık halka
            c.save(); c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 12); c.strokeStyle = '#fff'; c.lineWidth = 4 * V.k + 1; c.beginPath(); c.arc(n.x, n.y, V.hucre * 0.78, 0, PI2); c.stroke(); c.restore();
        }
        if (G.yuz === 'sersem') for (let i = 0; i < 4; i++) {          // başın üstünde dönen yıldızlar
            const a = t * 5 + i * PI2 / 4, s = V.hucre * 0.34;
            if (yildizR.complete && yildizR.naturalWidth) c.drawImage(yildizR, n.x + Math.cos(a) * V.hucre * 0.72 - s / 2, n.y - V.hucre * 0.30 + Math.sin(a) * V.hucre * 0.34 - s / 2, s, s);
        }
    }
    function yuzSec(D) {
        if (G.yuzSure > 0) return G.yuz;
        G.yuz = '';
        if (D.durum === 'bitis' || D.durum === 'giris') return 'mutlu';
        if (D.durum === 'yuru' || D.durum === 'dayan') {               // önünde iki hücre içinde meyve varsa ağzını açar
            const h = D.dugum[0];
            for (const m of D.meyveler) { const x = m.x - h.x, y = m.y - h.y, u = x * D.yon.x + y * D.yon.y - D.p; if (Math.abs(x * D.yon.y) + Math.abs(y * D.yon.x) === 0 && u > 0 && u < 1.9) return 'ac'; }
        }
        return G.kirp < 0.14 ? 'kirp' : 'dur';
    }
    function yuz(ad, sn) { G.yuz = ad; G.yuzSure = sn; }

    /* ---------------- meyve, engel, sepet ---------------- */
    const yaziBoy = (d) => (String(d).length > 2 ? 31 : 35);
    function meyveCiz(m, x, y, k, alfa) {
        const c = cx;
        if (alfa !== undefined) { c.save(); c.globalAlpha = alfa; }
        if (!GORSEL.ciz(c, 'm_' + MEYVE[m.tur], x, y, k)) {
            c.fillStyle = MEYVE_RENK[m.tur]; c.beginPath(); c.arc(x, y, 40 * k, 0, PI2); c.fill();
            c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(x - 33 * k, y - 21 * k, 66 * k, 42 * k, 16 * k); c.fill();
        }
        c.font = `900 ${yaziBoy(m.deger) * k}px Nunito, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = YAZI;
        c.fillText(m.deger, x, y + yaziBoy(m.deger) * 0.355 * k);
        if (alfa !== undefined) c.restore();
    }
    function meyveler(D, t, dt) {
        const gor = new Set();
        const L = D.meyveler.slice().sort((a, b) => ekranY(a.x, a.y) - ekranY(b.x, b.y));
        for (const m of L) {
            gor.add(m.no);
            const g = G.meyve.get(m.no) || { t: -0.09 * L.indexOf(m) };
            g.t += dt; G.meyve.set(m.no, g);
            const u = Math.max(0, Math.min(1, g.t / 0.34));
            if (u <= 0) continue;
            const k = V.km * (az ? 1 : zipla(u)) * (1 + (az ? 0 : 0.018 * Math.sin(t * 2.4 + m.no * 1.7))), x = ekranX(m.x, m.y), y = ekranY(m.x, m.y);
            golge(cx, x + 3 * k, y + 37 * k, 35 * k, 13 * k, 0.17);
            meyveCiz(m, x, y - (az ? 0 : 1.5 * k * Math.sin(t * 2.4 + m.no * 1.7)), k);
        }
        for (const no of G.meyve.keys()) if (!gor.has(no)) G.meyve.delete(no);
    }
    /** Yazıya yer (dar ekranda ipucu alanın içine konur): gen × yuk kutunun meyveye ve Kıvrık'ın başına değmediği; yön okunu, engeli ve gövdeyi en az örttüğü yer. u < 0: değmeden sığmıyor */
    function bosYer(D, gen, yuk) {
        const h = V.hucre, b = D.dugum[0], N = (L, r) => L.map((n) => ({ x: ekranX(n.x, n.y), y: ekranY(n.x, n.y), r }));
        const L = [...N(D.meyveler, 40 * V.km), ...N([b], h * 0.5)], E = N([...M.YONLER.map((d) => ({ x: b.x + d.x, y: b.y + d.y })), ...D.dugum.slice(1, D.boy), ...[...D.engel, ...D.tunel.keys()].map((q) => ({ x: q % D.W, y: Math.floor(q / D.W) }))], h * 0.4);
        const uz = (q, x, y) => Math.hypot(Math.max(0, Math.abs(q.x - x) - gen / 2), Math.max(0, Math.abs(q.y - y) - yuk / 2)) - q.r;
        const ox = V.x0 + V.sut * h / 2, oy = V.y0 + V.sat * h / 2, ax = Math.max(0, V.sut * h / 2 - gen / 2 - 3), ay = V.sat * h / 2 - yuk / 2 - 3;
        let en = { x: ox, y: oy, p: -Infinity };
        for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
            const x = ox + ax * i / 16, y = oy + ay * j / 16, u = Math.min(...L.map((q) => uz(q, x, y)), h * 0.3), p = u - (u < 0 ? h : 0) - 0.04 * h * E.filter((q) => uz(q, x, y) < 0).length - 0.02 * h * (Math.abs(i) + Math.abs(j)) / 16;
            if (p > en.p) en = { x, y, p, u };
        }
        return en;
    }
    function engeller(D) {
        if (!D.B.engel) return;
        const L = [...D.engel].map((q) => ({ x: q % D.W, y: Math.floor(q / D.W) })).sort((a, b) => ekranY(a.x, a.y) - ekranY(b.x, b.y));
        for (const e of L) {
            const x = ekranX(e.x, e.y), y = ekranY(e.x, e.y), k = V.k;
            golge(cx, x + 4 * k, y + 10 * k, 37 * k, 27 * k, 0.18);
            if (!GORSEL.ciz(cx, D.B.engel + '_' + (e.x * 3 + e.y * 5) % 2, x, y + 5 * k, k)) { cx.fillStyle = '#b07a45'; cx.beginPath(); cx.roundRect(x - 28 * k, y - 28 * k, 56 * k, 56 * k, 12 * k); cx.fill(); }
        }
    }
    function tuneller(D, ust) {
        for (const ad in D.cift) for (const q of D.cift[ad]) {
            const x = ekranX(q % D.W, Math.floor(q / D.W)), y = ekranY(q % D.W, Math.floor(q / D.W)), k = V.k * 0.98;
            if (!ust) { golge(cx, x + 3 * k, y + 7 * k, 42 * k, 42 * k, 0.16); GORSEL.ciz(cx, 'tunel_' + ad, x, y, k); continue; }
            const g = cx.createRadialGradient(x, y, 3 * k, x, y, 25 * k);   // ağzın karanlığı Kıvrık'ın üstüne düşer
            g.addColorStop(0, 'rgba(38,22,46,1)'); g.addColorStop(0.45, 'rgba(38,22,46,.82)'); g.addColorStop(1, 'rgba(38,22,46,0)');
            cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 25 * k, 0, PI2); cx.fill();
        }
    }
    function ugur(D, t) {
        if (!D.ugur) return;
        const c = cx, y = M.ugurYeri(D), u = G.ucus;
        let x = ekranX(y.x, y.y), z = ekranY(y.x, y.y), k = V.k * 1.05, a = V.dik ? Math.atan2(y.dx, y.dy) : Math.atan2(y.dy, y.dx), kalk = 0;
        if (u) { const q = yumusak(u.t); x = ekranX(u.x + (u.x2 - u.x) * q, u.y + (u.y2 - u.y) * q); z = ekranY(u.x + (u.x2 - u.x) * q, u.y + (u.y2 - u.y) * q); kalk = Math.sin(q * Math.PI); k *= 1 + 0.35 * kalk; }
        golge(c, x + 2, z + (6 + 26 * kalk) * k, 24 * k, 16 * k, 0.16);
        G.ugurAci = G.ugurAci === undefined ? a : G.ugurAci + aciFark(a, G.ugurAci) * 0.18;
        GORSEL.ciz(c, 'ugur_' + (D.ugur.bekle > 0 && !u ? 0 : Math.floor(t * 8) % 2), x, z - 26 * kalk * k, k, { don: G.ugurAci });
    }
    const aciFark = (a, b) => { let d = (a - b) % PI2; if (d > Math.PI) d -= PI2; if (d < -Math.PI) d += PI2; return d; };

    /** Yandaki sepet: toplanan meyveler üst üste */
    const YIGIN = [[-30, 2], [28, 0], [0, 6], [-14, -14], [16, -16], [-36, -20], [36, -22], [0, -30]];
    function yanSepet() {
        const S = V.sepet;
        if (!S) return;
        const c = cx, k = S.k * (1 + 0.10 * Math.sin(Math.min(1, G.sepetZip) * Math.PI));
        golge(c, S.x + 4 * k, S.y + 26 * k, 62 * k, 26 * k, 0.16);
        GORSEL.ciz(c, 'sepet_0', S.x, S.y, k);
        // arka sıradan öne: üsttekiler alttakilerin arkasında kalır
        G.sepette.map((m, i) => ({ m, p: YIGIN[i % 8] })).sort((a, b) => a.p[1] - b.p[1]).forEach(({ m, p }) => GORSEL.ciz(c, 'k_' + MEYVE[m], S.x + p[0] * k, S.y - 20 * k + p[1] * 0.62 * k, k * 0.42));
    }
    /** Bölüm sonu sepeti: Kıvrık içine kıvrılır, sonra başını çıkarır */
    function sonSepet(D, t, dt) {
        const b = D.bitis;
        if (!b) return;
        G.sonT = (G.sonT || 0) + dt;
        const u = Math.min(1, G.sonT / 0.35), k = V.k * 1.15 * (az ? 1 : zipla(u)), x = ekranX(b.x, b.y), y = ekranY(b.x, b.y) + 12 * k;
        golge(cx, x + 5 * k, y + 22 * k, 66 * k, 30 * k, 0.18);
        GORSEL.ciz(cx, 'sepet_0', x, y, k);
        if (D.durum === 'bitti') {
            G.cikis = Math.min(1, (G.cikis || 0) + dt / 0.45);
            const q = az ? 1 : zipla(G.cikis);
            {
                // sepetin içinden büyüyerek çıkar, sevinçle sallanır
                const by = y - 14 * k - 6 * k * q + (az ? 0 : 2.5 * k * Math.sin(t * 6)), kb = k * (0.35 + 0.61 * q), sal = az ? 0 : 0.07 * Math.sin(t * 6);
                cx.save(); cx.globalAlpha = Math.min(1, G.cikis * 4);
                GORSEL.ciz(cx, 'bas_mutlu', x, by, kb, { don: Math.PI / 2 + sal });
                GORSEL.ciz(cx, 'sapka', x + 21 * kb * sal, by - 21 * kb, kb, { don: 1.6 * sal });
                cx.restore();
            }
        }
    }

    /* ---------------- efektler ---------------- */
    function parca(x, y, n, renkler, guc) {
        if (az) return;
        for (let i = 0; i < n; i++) { const a = PI2 * (i + Math.random() * 0.7) / n, v = V.hucre * (1.6 + Math.random() * 2.2) * (guc || 1); G.parca.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - V.hucre * 0.8, t: 0, o: 0.55 + Math.random() * 0.35, r: V.hucre * (0.07 + Math.random() * 0.08), renk: renkler[i % renkler.length], yildiz: i % 3 === 0, d: Math.random() * 6 }); }
    }
    function efektler(D, t, dt) {
        const c = cx;
        G.efekt = G.efekt.filter((e) => {
            e.t += dt;
            const u = Math.min(1, e.t / e.sure);
            if (e.t < 0) { if (e.tur !== 'yut') meyveCiz(e.m, e.x, e.y, V.km); return true; }
            if (e.tur === 'sil') meyveCiz(e.m, e.x, e.y, V.km * (1 + 0.25 * Math.sin(u * Math.PI)) * (1 - u * u), 1 - u * 0.5);
            else if (e.tur === 'goster') {                              // yanlışta: doğru meyve soluk durur; "gel ye" demez, yalnız hangisi olduğunu gösterir
                const s = Math.max(0, Math.min(1, (e.sure - e.t) / 0.25));
                meyveCiz(e.m, e.x, e.y, V.km * (0.9 + 0.1 * s), 0.5 * s);
            } else if (e.tur === 'halka') { c.save(); c.globalAlpha = 1 - u; c.strokeStyle = e.renk; c.lineWidth = V.hucre * 0.12 * (1 - u) + 1; c.beginPath(); c.arc(e.x, e.y, V.hucre * (0.5 + u * 0.9), 0, PI2); c.stroke(); c.restore(); }
            return u < 1;
        });
        G.parca = G.parca.filter((p) => {
            p.t += dt; p.vy += V.hucre * 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            const u = p.t / p.o;
            if (u >= 1) return false;
            c.save(); c.globalAlpha = 1 - u * u;
            if (p.yildiz && yildizR.naturalWidth) { const s = p.r * 4.2; c.translate(p.x, p.y); c.rotate(p.d + p.t * 5); c.drawImage(yildizR, -s / 2, -s / 2, s, s); } else { c.fillStyle = p.renk; c.beginPath(); c.arc(p.x, p.y, p.r, 0, PI2); c.fill(); }
            c.restore();
            return true;
        });
    }
    function okCiz(x, y, a, boy, alfa) {
        const c = cx;
        c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = alfa; c.lineCap = c.lineJoin = 'round';
        for (const [r, w] of [[KONTUR, 0.46], ['#ffffff', 0.27]]) { c.strokeStyle = r; c.lineWidth = boy * w; c.beginPath(); c.moveTo(-boy * 0.28, -boy * 0.5); c.lineTo(boy * 0.28, 0); c.lineTo(-boy * 0.28, boy * 0.5); c.stroke(); }
        c.restore();
    }
    const dayali = (D) => D.durum === 'dayan' && D.nazik && !D.ugurda;
    /** Beklerken (başta, çarpmadan sonra, soru okurken çitte) gidilebilen yönlerde ok; açık kenara yaklaşınca karşı kenarda çıkış oku */
    function ipucu(D, t) {
        const b = D.dugum[0];
        if ((D.durum === 'bekle' && G.yuz !== 'sersem') || dayali(D)) {
            for (const d of M.YONLER) {
                if (d.x === -b.d.x && d.y === -b.d.y || !(dayali(D) ? M.acik(D, d) : M.hedef(D, d))) continue;
                const u = az ? 0.5 : (t * 1.3) % 1, on = d.x === b.d.x && d.y === b.d.y, m = 0.92 + (az ? 0 : 0.16 * Math.sin(u * Math.PI));
                okCiz(ekranX(b.x + d.x * m, b.y + d.y * m), ekranY(b.x + d.x * m, b.y + d.y * m), V.dik ? Math.atan2(d.x, d.y) : Math.atan2(d.y, d.x), V.hucre * (on ? 0.46 : 0.36), on ? 1 : 0.8);
            }
        }
        if (D.B.kapali || D.durum !== 'yuru') return;
        const uz = D.yon.x > 0 ? D.W - 1 - b.x : D.yon.x < 0 ? b.x : D.yon.y > 0 ? D.H - 1 - b.y : b.y;
        if (uz > 2) return;
        const a = Math.min(1, (2 - uz + D.p) / 2) * (uz ? 1 : 1 - 2.2 * D.p), i = (n) => (D.yon.x ? [D.yon.x > 0 ? -0.1 + n : D.W - 0.9 - n, b.y] : [b.x, D.yon.y > 0 ? -0.1 + n : D.H - 0.9 - n]), [x, y] = i(az ? 0.1 : 0.18 * ((t * 1.6) % 1));
        okCiz(ekranX(x, y), ekranY(x, y), V.dik ? Math.atan2(D.yon.x, D.yon.y) : Math.atan2(D.yon.y, D.yon.x), V.hucre * 0.42, 0.85 * Math.max(0, a));
    }

    /* ---------------- olaylar ve kare ---------------- */
    function sifirla(D) {
        Object.assign(G, { boy: D.boy, meyve: new Map(), efekt: [], parca: [], sisler: [], yuz: '', yuzSure: 0, sepette: [], cikis: 0, sonT: 0, titre: 0, ucus: null, ugurAci: undefined, aci: V.dik ? Math.PI / 2 : 0 });
    }
    function olay(D, o) {
        if (o.t === 'ye') {
            const x = ekranX(o.m.x, o.m.y), y = ekranY(o.m.x, o.m.y);
            G.sisler.push({ d: 0.3 });
            if (o.dogru) { yuz('mutlu', 0.9); parca(x, y, 14, [MEYVE_RENK[o.m.tur], '#ffd75e', '#ffffff']); G.efekt.push({ tur: 'halka', x, y, t: 0, sure: 0.4, renk: '#ffd75e' }); } else { yuz('eksi', 1.1); G.titre = 1; }
            for (const m of o.kalan) G.efekt.push({ tur: m.dogru ? 'goster' : 'sil', m, x: ekranX(m.x, m.y), y: ekranY(m.x, m.y), t: 0, sure: m.dogru ? 1.9 : 0.28 });
        } else if (o.t === 'carp') { yuz('sersem', 1.5); const n = nokta(D, -0.5) || nokta(D, 0); if (n) parca(n.x, n.y, 8, ['#ffffff', '#ffe08a']); } else if (o.t === 'ugurUc') G.ucus = { t: 0, x: o.x, y: o.y, x2: o.x2, y2: o.y2 };
        else if (o.t === 'bitti') { yuz('mutlu', 9); const x = ekranX(D.bitis.x, D.bitis.y), y = ekranY(D.bitis.x, D.bitis.y); parca(x, y - V.hucre * 0.6, 30, ['#ff7a66', '#ffd75e', '#6fdccb', '#9a7cf4', '#ffffff'], 1.7); } else if (o.t === 'yola' && G.yuz === 'sersem') G.yuzSure = 0;
    }
    /** Ekran döndü: yolda olan geçişler eski yerlerinde kalmasın */
    function donduruldu() { G.efekt = []; G.parca = []; G.aci = null; }

    function ciz(D, t, dt) {
        const c = cx;
        G.boy += (D.boy - G.boy) * (1 - Math.exp(-dt / 0.12));
        G.yuzSure = Math.max(0, G.yuzSure - dt); G.titre = Math.max(0, G.titre - dt * 2.2); G.sepetZip = G.sepetZip > 0 && G.sepetZip < 1 ? G.sepetZip + dt / 0.3 : 0;
        G.kirp -= dt; if (G.kirp < 0) G.kirp = 2.2 + Math.random() * 2.6;
        G.sisler = G.sisler.filter((s) => { s.d += dt * 9; return s.d < G.boy + 1; });
        if (G.ucus) { G.ucus.t += dt / 0.8; if (G.ucus.t >= 1) G.ucus = null; }
        // baş yöne yumuşak ama çabuk döner; sırada dönüş varsa bakışı önden gider
        const n = nokta(D, 0);
        if (n) {
            const d = D.sira[0] && D.p > 0.3 && n.delik === undefined ? { x: n.dx * 0.6 + (V.dik ? D.sira[0].y : D.sira[0].x) * 0.4, y: n.dy * 0.6 + (V.dik ? D.sira[0].x : D.sira[0].y) * 0.4 } : { x: n.dx, y: n.dy };
            const h = Math.atan2(d.y, d.x);
            if (G.aci === null || G.aci === undefined) G.aci = h;
            const f = aciFark(h, G.aci);
            G.aci += f * (1 - Math.exp(-dt / 0.045)); G.sapka += (-f * 0.35 - G.sapka) * (1 - Math.exp(-dt / 0.08));
        }
        c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.w, V.h);
        yanSepet();
        c.save(); c.beginPath(); c.rect(V.x0, V.y0, V.hucre * V.sut, V.hucre * V.sat); c.clip();
        tuneller(D, false);
        yilanCiz(D, t);
        ugur(D, t);                                                    // üstte: Kıvrık'ın üstünden yürüyüp geçebilir
        tuneller(D, true);
        ipucu(D, t);
        c.restore();
        engeller(D);
        meyveler(D, t, dt);
        sonSepet(D, t, dt);
        efektler(D, t, dt);
    }
    return { GORSEL, V, G, MEYVE, olc, yerles, bahceYukle, ciz, olay, sifirla, yuz, donduruldu, zeminCiz, cerceveCiz, ekranX, ekranY, bosYer, yaziBoy, sepeteDustu: (tur) => { G.sepette.push(tur); G.sepetZip = 0.01; } };
})();
