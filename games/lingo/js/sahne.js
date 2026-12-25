/* Lingo — sahne: dut dalı, tırtıl, yapraklar, uçan dut, koza, kelebek (tuval) ve boğumların yerleşimi.
   Harfler HTML'dir (.tile); tuval yalnız altlarındaki resmi çizer, harf kutusunu boğumla birlikte oynatır. Resim inmezse düz şekil çizilir.
   window.LingoSahne: yerlesim(n, en, boy, satir) saf hesap · kur({ zemin, tuval }) → sahne. Zaman game.js'ten gelir (ciz(dt)). */
/* global OyunGorsel */
window.LingoSahne = (function () {
    'use strict';
    const GORSEL = OyunGorsel.ac('lingo', { once: ['tirtil', 'dal', 'yaprak_taze', 'yaprak_yazi'] });
    GORSEL.hazir.catch(() => { /* inmeyen resmin yerine düz şekil çizilir */ });
    const DURGUN = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { min, max, sin, cos, PI, abs, round, floor, ceil } = Math;
    const kis = (v, a, b) => max(a, min(b, v)), yum = (t) => 1 - Math.pow(1 - kis(t, 0, 1), 3);
    const BOGUM = 88, BAS = 118;                 // çizim pikseli: boğum ve başın çapı (tools/blender/oyunlar/lingo.py)
    const RENK = { yesil: ['#a4d64a', '#7fb52f'], kaplan: ['#ffa94d', '#d97a1e'], yunus: ['#74c5f0', '#3d8fc9'] };
    const DUZ = { yerinde: '#7a3b93', baska: '#ffe2a6', yok: '#c4ccb9', acik: '#d9f0a0' };

    /** n boğumlu tırtıl ve `satir` yaprak en x boy alana en iri nasıl sığar? Yaprak kutusu q; d: boğum çapı.
        Sığmazsa yaprak satırı azalır: en son tahminler görünür. yEnCok: yapraklara kalan en (geniş pencerede solda ağaç durur) */
    const dalBoy = (d) => kis(d / 70, 0.5, 1.5);
    /** Ayak hizasından ilk yaprağın üstüne: dal + kısa filiz */
    const dalAlt = (d, r) => 27 * dalBoy(d) + (r === 1 ? kis(d * 0.14 - 2, 1, 10) : r ? 4 : 0);
    function yerlesim(n, en, boy, satir, yEnCok = en) {
        const enCokD = kis(boy * 0.40, 60, 200), enCokQ = kis(boy * 0.085, 26, 54);
        for (let R = satir; R >= 0; R--) {
            let iyi = null;
            for (const c of R ? [5, 3, 2, 1] : [1]) {
                if (c > R && c > 1) continue;
                const r = R ? ceil(R / c) : 0;
                for (let q = floor(enCokQ); q >= 20; q--) {
                    const yEn = q * n + q * 1.75 + 12, ara = q >= 28 ? 9 : 3, yBoy = q + (q >= 26 ? 8 : 2);
                    if (R && yEn * c + (c - 1) * 10 > yEnCok) continue;
                    // Boydan: tırtıl 1,78 d · dal ve filiz (dalAlt) · yaprak sıraları
                    const alt = R ? r * (yBoy + ara) - ara + 2 : 0;
                    let d = min(enCokD, en / (n + 1.85));
                    while (d > 18 && d * 1.78 + dalAlt(d, r) + alt > boy) d -= 0.5;
                    if (d < (R > 1 ? max(26, min(40, 0.8 * en / (n + 1.85))) : 22)) continue;      // yaprak sığsın diye tırtıl ufalmaz: harf okunur kalsın
                    const puan = 2.2 * min(1, d / 84) + min(1, q / 32) + (r === 1 ? 0.12 : 0) - (c === 3 || c === 2 ? 0.04 : 0);
                    if (!iyi || puan > iyi.puan) iyi = { puan, c, r, q, d, yEn, yBoy, ara, alt, R };
                    if (!R) break;
                }
            }
            if (iyi) return iyi;
        }
        return { c: 1, r: 0, alt: 0, q: 20, d: min(en / (n + 1.85), boy / 1.9), yEn: 0, yBoy: 0, ara: 0, R: 0 };
    }

    function kur({ zemin, tuval }) {
        let ctx = tuval.getContext('2d'), kutular = [];
        const zx = zemin.getContext('2d');
        let W = 0, H = 0, O = 1, incelik = 2, T = 0, alan = { x: 0, y: 0, w: 100, h: 100 }, Y = null, taban = 0, x0 = 0, kir = true;
        let tur = 'yesil', seg = [], satirlar = [], vine = [];
        const bas = { x: 0, y: 0, ifade: 'bekle', sure: 0, kirp: 3, zip: 0, hiz: 0, bak: 0 };
        let parca = [], ucan = [], koza = null, bahceSay = 0, isaret = null, imlec = -1, uyku = 0, alfa = 1;

        ['bahce', 'agac', 'kume', 'gok'].forEach((ad) => GORSEL.yukle(ad).then(() => { kir = true; }, () => { /* düz zemin */ }));
        GORSEL.hazir.then(() => { kir = true; return GORSEL.yukle('koza'); }).catch(() => { /* düz şekil; koza gösterisi atlanır */ });

        /* ---------- ölçü ---------- */
        function boyut(w, h) {
            W = w; H = h; O = min(incelik, window.devicePixelRatio || 1);
            for (const c of [zemin, tuval]) { c.width = round(w * O); c.height = round(h * O); }
            kir = true;
        }
        /** kutu: tuvalde tırtıl ile yaprakların alanı. Döner: { yer, bogum: [{x,y,d}], satir: [{x,y,w,h}] } (hepsi pencere pikseli) */
        function yerles(kutu, n, buyu) {
            alan = kutu;
            const govde = W >= 1000 ? 118 : 0;
            Y = yerlesim(n, kutu.w, kutu.h, 5, kutu.w - govde);
            const { d, c, r, q, yEn, yBoy, ara } = Y, k = d * 1.08 / BOGUM, bosluk = max(0, kutu.h - d * 1.78 - dalAlt(d, r) - Y.alt);
            taban = kutu.y + d * 1.78 + bosluk * 0.42;
            x0 = kutu.x + (kutu.w - d * (n + 1.75)) / 2 + d * 0.45;
            const eski = seg;
            seg = Array.from({ length: n }, (_, i) => {
                const e = eski[i], x = x0 + d * (i + 0.5), s = { x, y: taban - 48.5 * k, d, tur: 'acik', cev: null, zip: 0, hiz: 0, sx: 0, so: 1 };
                if (buyu && !DURGUN) { if (e) { s.sx = e.x - x; s.so = e.d / d; } else { s.so = 0.6; } }
                return s;
            });
            const eskiBas = bas.x; bas.x = x0 + d * n + BAS * k * 0.41; bas.y = taban; bas.k = k; bas.kay = buyu && !DURGUN && eskiBas ? eskiBas - bas.x : 0;
            // Yapraklar dalın altında: tek sırada dala, çok sırada aşağı inen filize bağlı
            satirlar = []; vine = [];
            const dalK = dalBoy(d), ust = taban + dalAlt(d, r), kEn = c * yEn + (c - 1) * 10, bx = max(kutu.x + (kutu.w - kEn) / 2, kutu.x + govde);
            for (let i = 0; i < Y.R; i++) {
                const s = floor(i / r), t = i % r;             // sütun sütun iner
                satirlar.push({ x: bx + s * (yEn + 10), y: ust + t * (yBoy + ara), w: yEn, h: yBoy, q, dolu: false, ac: 0 });
            }
            for (let s = 0; s < ceil(Y.R / max(1, r)); s++) vine.push({ x: bx + s * (yEn + 10) + 5, y0: taban + 20 * dalK, y1: ust + (min(r, Y.R - s * r) - 1) * (yBoy + ara) + yBoy / 2, r });
            Y.dalK = dalK; kir = true;
            return { yer: Y, bogum: seg.map((s) => ({ x: s.x, y: s.y, d })), satir: satirlar };
        }

        /* ---------- zemin: gök, uzak bahçe, ağaç, sağ üst dal (yalnız ölçü değişince çizilir) ---------- */
        function zeminCiz() {
            kir = false;
            zx.setTransform(O, 0, 0, O, 0, 0);
            const g = zx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#a9dcf3'); g.addColorStop(0.55, '#e3f6f4'); g.addColorStop(1, '#eaf8d3');
            zx.fillStyle = g; zx.fillRect(0, 0, W, H);
            const b = GORSEL.resim('bahce'), ufuk = min(H * 0.56, alan.y + alan.h * 0.66);
            if (b) {
                const k = max(W / 1680, (H - ufuk) / 310, 0.62);
                zx.drawImage(b, (W - 1680 * k) / 2, ufuk - 210 * k, 1680 * k, 520 * k);
            } else { zx.fillStyle = '#cdebb0'; zx.beginPath(); zx.ellipse(W / 2, H * 1.5, W, H * 0.95, 0, 0, 7); zx.fill(); }
            dalCiz(zx);
        }
        function dalCiz(c) {
            const k = Y ? Y.dalK : 1, r = GORSEL.resim('dal'), bx = W >= 1000 ? 70 : -20;
            if (!r) { c.fillStyle = '#a9764a'; c.beginPath(); c.roundRect(bx, taban, W - bx + 20, 24 * k, 12 * k); c.fill(); return; }
            for (let x = bx; x < W + 20; x += 480 * k) c.drawImage(r, r.width * 80 / 640, 0, r.width * 480 / 640, r.height, x, taban - 12 * k + 1, 480 * k + 0.6, 76 * k);
        }

        /* ---------- parçalar ---------- */
        function yaprakCiz(s, i) {
            const ad = s.dolu ? 'yaprak_yazi' : 'yaprak_taze', r = GORSEL.resim(ad), h = s.h * 1.2, k = h / 74, y = s.y - (h - s.h) / 2, w = s.w + 12, x = s.x - 6;
            ctx.save();
            if (!s.dolu && !DURGUN) { ctx.translate(x, y + h / 2); ctx.rotate(0.012 * sin(T * 1.3 + i * 1.7)); ctx.translate(-x, -y - h / 2); }
            if (s.ac > 0) { ctx.translate(x, y + h / 2); ctx.scale(1, 1 + 0.18 * sin(PI * s.ac)); ctx.translate(-x, -y - h / 2); }
            if (!r) { ctx.fillStyle = s.dolu ? '#dff2b5' : '#5fb04a'; ctx.beginPath(); ctx.roundRect(x + 4, y + 3, w - 8, h - 6, [h / 2, h / 2, h / 2, h / 2]); ctx.fill(); ctx.restore(); return; }
            const q = r.width / 420, sol = 110, sag = 130, kk = min(k, (w - 4) / (sol + sag));
            ctx.drawImage(r, 0, 0, sol * q, r.height, x, y, sol * kk, h);
            let px = x + sol * kk; const son = x + w - sag * kk, adim = 120 * k;
            while (px < son - 0.5) { const g = min(adim, son - px); ctx.drawImage(r, 170 * q, 0, 120 * q * g / adim, r.height, px - 0.3, y, g + 0.6, h); px += g; }
            ctx.drawImage(r, r.width - sag * q, 0, sag * q, r.height, son, y, sag * kk, h);
            ctx.restore();
        }
        function filizCiz() {
            ctx.strokeStyle = '#6f9a3a'; ctx.lineWidth = max(2, 3.2 * Y.dalK); ctx.lineCap = 'round';
            for (const v of vine) { ctx.beginPath(); ctx.moveTo(v.x + 6, v.y0); ctx.bezierCurveTo(v.x - 8, v.y0 + 10, v.x + (v.r > 1 ? 5 : 0), v.y1 - 12, v.x - 1, v.y1); ctx.stroke(); }
        }
        const GOV = { yesil: 'bogum_yesil', kaplan: 'bogum_kaplan', yunus: 'bogum_yunus' }, TUR = { yerinde: 'bogum_mor', baska: 'bogum_krem', yok: 'bogum_soluk', acik: 'bogum_acik' };
        function bogumCiz(s, i) {
            const k = s.d * 1.08 / BOGUM * s.so, yer = taban + s.zip, nef = DURGUN ? 0 : 0.012 * sin(T * 2.2 - i * 0.55), ezik = kis(-s.hiz * 0.0006, -0.10, 0.14);
            const c = s.cev ? abs(cos(PI * min(1, s.cev.t))) : 1, x = s.x + s.sx, t = s.tur === 'dolu' ? GOV[tur] : TUR[s.tur];
            if (i === imlec) {
                const p = DURGUN ? 1 : 0.75 + 0.25 * sin(T * 4.2);
                ctx.strokeStyle = `rgba(122,59,147,${0.85 * p})`; ctx.lineWidth = max(2.5, s.d * 0.055);
                ctx.beginPath(); ctx.arc(x, s.y + s.zip, s.d * 0.545, 0, 7); ctx.stroke();
            }
            if (!GORSEL.ciz(ctx, t, x, yer, k, { ex: max(0.06, c) * (1 - nef), ey: (1 + nef) * (1 - ezik) })) {
                const r = s.d * 0.52 * s.so;
                ctx.fillStyle = s.tur === 'dolu' ? RENK[tur][0] : DUZ[s.tur]; ctx.strokeStyle = 'rgba(40,60,20,.35)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.ellipse(x, s.y + s.zip, r * max(0.06, c), r, 0, 0, 7); ctx.fill(); ctx.stroke();
            }
        }
        function kuyrukCiz() {
            const s = seg[0]; if (!s) return;
            const k = s.d * 1.08 / BOGUM * s.so * 0.92, x = s.x + s.sx - s.d * 0.42, a = DURGUN ? 0 : 0.05 * sin(T * 1.8);
            if (!GORSEL.ciz(ctx, 'kuyruk_' + tur, x, taban + s.zip * 0.6, k, { don: a })) { ctx.fillStyle = RENK[tur][1]; ctx.beginPath(); ctx.arc(x - s.d * 0.1, taban - s.d * 0.28, s.d * 0.27, 0, 7); ctx.fill(); }
        }
        function basCiz() {
            const d = seg.length ? seg[0].d : 40, k = (bas.k || 1) * 0.98, x = bas.x + (bas.kay || 0), y = taban + bas.zip + (DURGUN ? 0 : 1.3 * sin(T * 2.2 - seg.length * 0.55));
            let ad = bas.ifade;
            if (ad === 'bekle' && bas.kirp < 0.14) ad = 'kirp';
            if (tur !== 'yesil') ad = (ad === 'sevin' || ad === 'ye' || ad === 'cigne' ? 'sevin' : 'bekle');
            const don = DURGUN ? 0 : 0.02 * sin(T * 1.1) + (ad === 'cigne' ? 0.03 * sin(T * 16) : 0);
            if (!GORSEL.ciz(ctx, tur === 'yesil' ? 'bas_' + ad : `bas_${tur}_${ad}`, x, y, k, { don, ey: 1 + (ad === 'cigne' ? 0.02 * sin(T * 20) : 0) })) {
                const r = BAS * k / 2, cy = y - 62 * k;
                ctx.fillStyle = RENK[tur][0]; ctx.beginPath(); ctx.arc(x, cy, r, 0, 7); ctx.fill();
                ctx.fillStyle = '#23301a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * r * 0.36, cy - r * 0.06, d * 0.07, 0, 7); ctx.fill(); }
                ctx.strokeStyle = '#23301a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, cy + r * 0.18, r * 0.28, 0.2, PI - 0.2); ctx.stroke();
            }
        }
        const agiz = () => ({ x: bas.x, y: taban - 45 * (bas.k || 1) });

        function kelebekCiz(x, y, k, t, benek, aci = 0) {
            const cirp = DURGUN ? 0.94 : 0.62 + 0.38 * abs(cos(t * 5.2));
            ctx.save(); ctx.translate(x, y); ctx.rotate(aci);
            for (const s of [1, -1]) {
                ctx.save(); ctx.scale(s, 1);
                if (!GORSEL.ciz(ctx, 'kanat', 6 * k, 0, k, { ex: cirp })) { ctx.fillStyle = '#8a48a8'; ctx.beginPath(); ctx.ellipse(66 * k * cirp, -50 * k, 62 * k * cirp, 48 * k, -0.5, 0, 7); ctx.ellipse(48 * k * cirp, 42 * k, 44 * k * cirp, 36 * k, 0.5, 0, 7); ctx.fill(); }
                BENEK.filter((b) => b[3] === s).slice(0, s > 0 ? ceil(benek / 2) : floor(benek / 2)).forEach((b) => {
                    ctx.fillStyle = '#ffe7ae'; ctx.beginPath(); ctx.ellipse((6 + b[0] * cirp) * k, b[1] * k, b[2] * k * cirp, b[2] * k, 0, 0, 7); ctx.fill();
                    ctx.fillStyle = '#f2b441'; ctx.beginPath(); ctx.ellipse((6 + b[0] * cirp) * k, b[1] * k, b[2] * 0.45 * k * cirp, b[2] * 0.45 * k, 0, 0, 7); ctx.fill();
                });
                ctx.restore();
            }
            GORSEL.ciz(ctx, 'kelebek', 0, 0, k);
            ctx.restore();
        }
        // Kanattaki benek yerleri: [x, y, r, yan]; bulunan her kelimeye bir benek (önce sağ, sonra sol)
        const BENEK = [[88, -78, 15, 1], [56, -48, 12, 1], [56, 46, 13, 1], [104, -46, 10, 1], [82, 58, 9, 1], [88, -78, 15, -1], [56, -48, 12, -1], [56, 46, 13, -1], [104, -46, 10, -1]];

        const RK = ['#f2a7c9', '#ffd166', '#8fd3f4', '#b99be8', '#ff9f7a'], boyali = {};
        function kucukKelebek(i) {
            if (boyali[i % 5]) return boyali[i % 5];
            const p = (window.OYUN_GORSEL.lingo || { kare: {} }).kare.kelebek_n, r = p && GORSEL.resim(p[0]);
            if (!r) { if (p) GORSEL.yukle(p[0]).catch(() => { /* bahçe kelebeksiz */ }); return null; }
            const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = p[3]; c.height = p[4];
            x.drawImage(r, p[1], p[2], p[3], p[4], 0, 0, p[3], p[4]);
            x.globalCompositeOperation = 'multiply'; x.fillStyle = RK[i % 5]; x.fillRect(0, 0, c.width, c.height);
            x.globalCompositeOperation = 'destination-in'; x.drawImage(r, p[1], p[2], p[3], p[4], 0, 0, p[3], p[4]);
            return (boyali[i % 5] = c);
        }
        /** Özetin arkasında biten seri sayısı kadar kelebek (en çok 12) */
        function bahceCiz() {
            for (let i = 0; i < min(12, bahceSay); i++) {
                const c = kucukKelebek(i); if (!c) return;
                const yan = i % 2 ? 1 : -1, hiz = 0.16 + 0.03 * (i % 4), fx = 0.5 + yan * (0.30 + 0.17 * sin(T * hiz + i * 2.1)), fy = 0.14 + 0.72 * ((i * 0.37) % 1) + 0.05 * sin(T * 0.7 + i), b = kis(W / 24, 30, 56), cirp = DURGUN ? 0.9 : 0.45 + 0.55 * abs(cos(T * 6 + i));
                ctx.save(); ctx.translate(fx * W, fy * H); ctx.rotate(0.25 * sin(T * hiz * 2 + i)); ctx.scale(cirp, 1); ctx.drawImage(c, -b / 2, -b * 0.39, b, b * 0.78); ctx.restore();
            }
        }

        /* ---------- koza: tırtıl örer, uyur, kelebek çıkar ---------- */
        const KZ = [[0, 'koza_1'], [1.0, 'koza_2'], [1.9, 'koza_3'], [3.5, 'koza_acik']];
        function kozaCiz(dt) {
            const z = koza; z.t += dt;
            const k = min((H - taban - 8) / 192, W * 0.8 / 230, 2.1), x = W / 2, y = taban + 12 * Y.dalK, t = z.t, ad = KZ.filter((a) => t >= a[0]).pop();
            const icin = t - ad[0], giris = DURGUN ? 1 : yum(icin / 0.3), sars = t > 2.6 && t < 3.5 && !DURGUN ? 0.05 * sin(t * 26) * sin(PI * (t - 2.6) / 0.9) : DURGUN ? 0 : 0.012 * sin(t * 2);
            if (!GORSEL.var(ad[1]) || t >= 6.4) { const f = z.son; koza = null; f(); return; }
            ctx.save(); ctx.globalAlpha = min(1, t / 0.25) * kis((4.55 - t) / 0.45, 0, 1);          // kelebek belirirken koza silinir: iki canlı birden görünmesin
            GORSEL.ciz(ctx, ad[1], x, y, k * (0.94 + 0.06 * giris), { don: sars });
            ctx.restore();
            if (z.ad !== ad[1]) { z.ad = ad[1]; z.adim(ad[1]); if (ad[1] === 'koza_acik') sac(x, y + 60 * k, 26); }
            if (t > 4.1) {
                const u = kis((t - 4.1) / 2.2, 0, 1), e = u * u * (3 - 2 * u);
                ctx.save(); ctx.globalAlpha = kis((t - 4.1) / 0.35, 0, 1);
                kelebekCiz(x + sin(u * 5) * min(60 * k, W * 0.2), y + 84 * k - e * (y + 260 * k), k * (0.62 + 0.2 * yum(u * 2)), t, z.benek, 0.2 * sin(u * 7));
                ctx.restore();
            }
        }

        /* ---------- parçacık, uçan dut, el ---------- */
        function sac(x, y, n) {
            if (DURGUN) return;
            for (let i = 0; i < n; i++) { const a = -PI / 2 + (Math.random() - 0.5) * 2.6, v = 130 + Math.random() * 240; parca.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, r: 4 + Math.random() * 5, a: Math.random() * 6, va: (Math.random() - 0.5) * 9, t: 0, s: 1 + Math.random() * 0.6, c: ['#8fd45c', '#5fb04a', '#8a48a8', '#ffd166', '#f2a7c9'][i % 5] }); }
        }
        function parcaCiz(dt) {
            parca = parca.filter((p) => (p.t += dt) < p.s);
            for (const p of parca) {
                p.vy += 420 * dt; p.vx *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
                ctx.save(); ctx.globalAlpha = kis((p.s - p.t) * 3, 0, 1); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, 7); ctx.fill(); ctx.restore();
            }
            ucan = ucan.filter((u) => {
                u.t += dt; const e = kis(u.t / u.s, 0, 1), h = agiz(), x = u.x + (h.x - u.x) * e, y = u.y + (h.y - u.y) * e - sin(PI * e) * 46, k = kis(seg[0].d / 95, 0.42, 1) * (1 - 0.35 * e);
                if (!GORSEL.ciz(ctx, u.ad, x, y, k, { don: e * 5 })) { ctx.fillStyle = '#6a2f86'; ctx.beginPath(); ctx.arc(x, y, 14 * k + 5, 0, 7); ctx.fill(); }
                if (e < 1) return true;
                u.son(); return false;
            });
            if (isaret) { const s = DURGUN ? 0 : abs(sin(T * 3)) * 9; GORSEL.ciz(ctx, 'el', isaret.x, isaret.y - 4 - s, 0.78); }
        }

        /** Bulutlar ağacın ve sağ üst dalın arkasından geçer; ikisi de yalnız geniş pencerede */
        function agacCiz() {
            const kume = W >= 900 && GORSEL.resim('kume'), a = W >= 1000 && GORSEL.resim('agac');
            if (kume) { const k = kis(W / 1500, 0.8, 1.5); ctx.drawImage(kume, W - 300 * k, 34 * k, 340 * k, 220 * k); }
            if (a) { const k = max(kis(H / 640, 0.85, 1.6) * 0.86, (H - taban + 8) / 418); ctx.drawImage(a, -40 * k, taban - 440 * k + 6, 300 * k, 860 * k); }
        }
        const BULUT = [[0, 0.10, 0.05, 9], [2, 0.18, 0.42, 6], [1, 0.07, 0.72, 7.5]];
        function bulutCiz() {
            const k = kis(W / 1300, 0.45, 1.25);
            for (const [no, y, f, v] of BULUT) { const g = W + 260 * k, x = ((f * g + (DURGUN ? 0 : T * v)) % g) - 130 * k; GORSEL.ciz(ctx, 'bulut_' + no, x, 40 * k + y * H, k, { alfa: 0.9 }); }
        }

        /* ---------- her kare ---------- */
        function ciz(gecen) {
            const dt = min(gecen, 0.05);                       // zıplama ve konfeti küçük adım ister; koza ve göz kırpma gerçek saatle yürür (yavaş cihazda gösteri uzamasın)
            T += gecen;
            if (kir && Y) zeminCiz();
            ctx.setTransform(O, 0, 0, O, 0, 0); ctx.clearRect(0, 0, W, H);
            if (!Y) return;
            bas.sure -= gecen; if (bas.sure <= 0 && bas.ifade !== 'bekle' && bas.sure > -9) { bas.ifade = 'bekle'; bas.sure = 0; }
            bas.kirp -= gecen; if (bas.kirp < 0) bas.kirp = 2.4 + Math.random() * 3;
            uyku += gecen; if (uyku > 24) { uyku = 0; if (bas.ifade === 'bekle') ifade('uyku', 1.8); }
            for (const s of [...seg, bas]) { if (s.zip || s.hiz) { s.hiz += 1900 * dt; s.zip += s.hiz * dt; if (s.zip > 0) { s.zip = 0; s.hiz = abs(s.hiz) > 170 ? -s.hiz * 0.28 : 0; } } }
            const yak = 1 - Math.exp(-13 * dt);
            for (const s of seg) { s.sx -= s.sx * yak; s.so += (1 - s.so) * yak; if (abs(s.sx) < 0.2) s.sx = 0; if (abs(1 - s.so) < 0.003) s.so = 1; }
            if (bas.kay) { bas.kay -= bas.kay * yak; if (abs(bas.kay) < 0.2) bas.kay = 0; }
            for (const s of seg) if (s.cev) { const c = s.cev; c.t += gecen / 0.24; if (!c.bitti && c.t >= 0.5) { c.bitti = true; s.tur = c.tur; c.yari(); } if (c.t >= 1) s.cev = null; }
            for (const s of satirlar) if (s.ac > 0) s.ac = max(0, s.ac - dt * 3);
            bulutCiz(); agacCiz();
            alfa += ((koza || bahceSay ? 0 : 1) - alfa) * (1 - Math.exp(-9 * dt));
            if (alfa > 0.02) {
                ctx.globalAlpha = alfa;
                filizCiz(); satirlar.forEach(yaprakCiz);
                kuyrukCiz(); seg.forEach(bogumCiz); basCiz();
                ctx.globalAlpha = 1;
            }
            if (koza) kozaCiz(gecen);
            if (bahceSay) bahceCiz();
            parcaCiz(dt);
            kutular.forEach((el, i) => {
                const s = seg[i]; if (!s) return;
                const t = s.sx || s.zip || s.cev || s.so !== 1 ? `translate(${s.sx.toFixed(1)}px,${s.zip.toFixed(1)}px) scale(${(s.so * (s.cev ? max(0.06, abs(cos(PI * min(1, s.cev.t)))) : 1)).toFixed(3)},${s.so.toFixed(3)})` : '';
                if (el.dataset.t !== t) { el.dataset.t = t; el.style.transform = t; }
            });
        }
        function ifade(ad, sn) { bas.ifade = ad; bas.sure = sn || 1.2; uyku = 0; }
        const zipla = (s, v) => { if (!DURGUN && s) { s.hiz = -v; s.zip = min(s.zip, -0.1); } };

        return {
            boyut, yerles, ciz, ifade, DURGUN,
            hafifle() { if (O > 1) { incelik = O > 1.5 ? 1.5 : 1; boyut(W, H); } },
            get seg() { return seg; }, get zamanda() { return T; }, get kozada() { return !!koza; },
            tur(t) { tur = t; },
            /** Boğumun hâli: acik | dolu | yerinde | baska | yok. cevir: döner, tam yan durunca yari() çağrılır */
            bogum(i, t) { const s = seg[i]; if (s) { s.tur = t; s.cev = null; } },
            cevir(i, tur_, yari) { const s = seg[i]; if (s) s.cev = { t: 0, tur: tur_, yari }; },
            /** Harf kutuları: boğumla birlikte oynar */
            kutular(L) { kutular = L; },
            zipla(i, v = 190) { zipla(seg[i], v); uyku = 0; }, basZipla(v = 240) { zipla(bas, v); },
            imlec(i) { imlec = i; },
            yaprak(i, dolu, ac) { const s = satirlar[i]; if (s) { s.dolu = dolu; if (ac) s.ac = 1; } },
            dutUcur(x, y, ad, son) { if (DURGUN) { son(); return; } ucan.push({ x, y, ad, t: 0, s: 0.62, son }); },
            sac(n) { const h = agiz(); sac(h.x, h.y - 20, n || 18); },
            isaret(p) { isaret = p; },
            koza(benek, adim, son) { koza = { t: 0, benek, adim, son, ad: '' }; }, kozaGec() { if (koza) { const f = koza.son; koza = null; f(); } },
            bahce(n) { bahceSay = n; }, temizle() { ucan = []; parca = []; },
            /** Özet kartındaki büyük kelebek */
            kelebekKart(cv, benek, t) {
                const en = cv.clientWidth, by = cv.clientHeight; if (!en) return;
                if (cv.width !== round(en * O)) { cv.width = round(en * O); cv.height = round(by * O); }
                const c2 = cv.getContext('2d'); c2.setTransform(O, 0, 0, O, 0, 0); c2.clearRect(0, 0, en, by);
                const eski = ctx; ctx = c2;
                kelebekCiz(en / 2, by * 0.56 + (DURGUN ? 0 : 3 * sin(t * 2)), min(by / 235, en / 330), t * 0.45, benek);
                ctx = eski;
            },
        };
    }
    return { kur, yerlesim, GORSEL, DURGUN };
}());
