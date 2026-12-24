/* ============================================
   Hava Hokeyi — sahne: yerleşim ve çizim
   --------------------------------------------
   İki tuval: #zemin (salon + masa, yalnız boy değişince çizilir) ve #cv (her kare). Geniş ekranda masa yatay durur, çocuk solda;
   dik ekranda çocuk altta. Motorun koordinatı hiç değişmez, yalnız görünüm çevrilir: E(x, y) masadan ekrana, D(X, Y) ekrandan masaya.
   Resim inmezse her parça düz şekille çizilir; oyun beklemez.
   ============================================ */
/* global OyunGorsel, HokeyMotor */
'use strict';

window.HokeySahne = (function () {
    const S = HokeyMotor.S, kis = HokeyMotor.kis, PI2 = Math.PI * 2;
    const MERCAN = '#f2604f', MAVI = '#2f8fd8', LACI = '#1d3461', LIMON = '#f7d53b', YOL = '#e2650f';
    const RENK = [MERCAN, MAVI], ACIK = ['#ffb3a6', '#a9d4f5'], KOYU = ['#b53a2c', '#1c639c'];
    const YUZ = { panda: '#4a4a5a', tavsan: '#f3b8b0', top: '#7f95c4', kedi: '#ecd49a', penguen: '#4f78c4', kaplumbaga: '#7cc45e', baykus: '#a7623a', zip: '#ee7a26' };

    /** Masanın ekrandaki yeri. ters: çevrim içi misafir (kendisini hep solda / altta görür).
        gorev: üç yıldız görevi gösterilecek; yanlarda yer yoksa altta yazıyla bir şerit olur (serit). */
    function yerlesim(en, boy, ters, gorev) {
        const yatay = en / boy >= 1.05, basik = yatay && boy < 420, c = yatay && !basik ? 22 : 12;
        let s, ust, yan = 0, alt = 0, x0, y0, serit = false;
        if (yatay) {
            ust = basik ? 0 : Math.round(0.14 * boy);
            yan = basik ? Math.max(84, 0.155 * en) : Math.max(96, 0.09 * en);
            s = Math.min((en - 2 * yan) / (800 + 2 * c), (boy - ust - 6) / (480 + 2 * c), 2.2);
            serit = !!gorev && !basik && (en - (800 + 2 * c) * s) / 2 < 160;
            const dip = serit ? 44 : 0;
            s = Math.min(s, (boy - ust - 6 - dip) / (480 + 2 * c));
            const w = (800 + 2 * c) * s, h = (480 + 2 * c) * s;
            yan = (en - w) / 2;
            x0 = yan + c * s; y0 = ust + (boy - ust - dip - h) / 2 + c * s;
        } else {
            ust = Math.round(Math.max(52, 0.125 * boy));
            s = Math.min(en / (480 + 2 * c), (boy - ust - 46) / (800 + 2 * c), 2.2);
            const w = (480 + 2 * c) * s, h = (800 + 2 * c) * s;
            yan = (en - w) / 2;
            x0 = yan + c * s; y0 = ust + (boy - ust - 46 - h) / 2 + c * s; alt = Math.round(boy - (y0 + (800 + c) * s));
            serit = !!gorev && en - Math.min(alt, 108) * 0.9 - 126 >= 545;
        }
        return { en, boy, yatay, basik, serit, c, s, ust, yan, alt, x0, y0, ters: !!ters, w: (yatay ? 800 : 480) * s, h: (yatay ? 480 : 800) * s };
    }

    function kur(zemin, cv, ayar) {
        const zc = zemin.getContext('2d'), c = cv.getContext('2d'), azalt = !!(ayar && ayar.azalt);
        const G = OyunGorsel.ac('hava-hokeyi', { once: ['bekle', 'masaustu'] });
        G.hazir.catch(() => {});
        let V = yerlesim(800, 500, false), dpr = 1, salonAd = '', T = 0, sar = 0, zeminKirli = true;
        let iz = [], halka = [], kagit = [], isik = [0, 0], bas = 0, basAci = 0, hopla = 0, buz = [0, 0];

        const E = (x, y) => { let X, Y; if (V.yatay) { X = V.ters ? y : S.H - y; Y = x; } else { X = x; Y = V.ters ? S.H - y : y; } return [V.x0 + X * V.s, V.y0 + Y * V.s]; };
        const D = (X, Y) => { X = (X - V.x0) / V.s; Y = (Y - V.y0) / V.s; return V.yatay ? [Y, V.ters ? X : S.H - X] : [X, V.ters ? S.H - Y : Y]; };
        /** Ekrandaki yönü masa yönüne çevirir (ok tuşları). */
        const yon = (X, Y) => (V.yatay ? [Y, V.ters ? X : -X] : [X, V.ters ? -Y : Y]);

        function boyutla(en, boy, ters, gorev) {
            V = yerlesim(en, boy, ters, gorev);
            dpr = Math.min(2, window.devicePixelRatio || 1);
            for (const t of [zemin, cv]) { t.width = Math.round(en * dpr); t.height = Math.round(boy * dpr); t.style.width = en + 'px'; t.style.height = boy + 'px'; }
            salonAd = en / boy >= 0.9 ? 'salon_yatay' : 'salon_dik';
            zeminKirli = true;
            for (const ad of [salonAd, 'masa']) G.yukle(ad).then(() => { zeminKirli = true; }, () => {});
            return V;
        }

        /* ---------- durağan zemin ---------- */
        function yuvar(k, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); k.beginPath(); k.moveTo(x + r, y); k.arcTo(x + w, y, x + w, y + h, r); k.arcTo(x + w, y + h, x, y + h, r); k.arcTo(x, y + h, x, y, r); k.arcTo(x, y, x + w, y, r); k.closePath(); }
        function zeminCiz(masaVar) {
            zeminKirli = false;
            const k = zc, { en, boy, s, x0, y0, w, h } = V;
            k.setTransform(dpr, 0, 0, dpr, 0, 0);
            const r = G.resim(salonAd);
            if (r) {
                const o = Math.max(en / r.width, boy / r.height), gw = r.width * o;
                k.drawImage(r, (en - gw) / 2, 0, gw, r.height * o);
            } else {
                const u = boy * 0.28;
                k.fillStyle = '#f7eee3'; k.fillRect(0, 0, en, u); k.fillStyle = '#e6cda8'; k.fillRect(0, u, en, boy - u);
            }
            if (!masaVar) return;
            const p = V.c * s, X = x0 - p, Y = y0 - p, W = w + 2 * p, H = h + 2 * p, R = 60 * s + p;
            k.save(); k.shadowColor = 'rgba(80, 50, 20, 0.42)'; k.shadowBlur = 22 * s; k.shadowOffsetY = 9 * s * dpr; k.fillStyle = '#c98f55'; yuvar(k, X, Y, W, H, R); k.fill(); k.restore();
            const m = G.resim('masa');
            if (m) {
                k.save(); yuvar(k, X, Y, W, H, R); k.clip();
                const o = m.width / 844, kes = (22 - V.c) * o;
                k.translate(x0 + w / 2, y0 + h / 2);
                if (!V.yatay) k.rotate(Math.PI / 2);
                const mw = (800 + 2 * V.c) * s, mh = (480 + 2 * V.c) * s;
                k.drawImage(m, kes, kes, m.width - 2 * kes, m.height - 2 * kes, -mw / 2, -mh / 2, mw, mh);
                k.restore();
                return;
            }
            k.fillStyle = LACI; yuvar(k, x0, y0, w, h, 66 * s); k.fill();
            k.fillStyle = '#f2fafd'; yuvar(k, x0 + 14 * s, y0 + 14 * s, w - 28 * s, h - 28 * s, 60 * s); k.fill();
            k.strokeStyle = '#9ccbe3'; k.lineWidth = 4 * s; k.beginPath();
            const [ax, ay] = E(14, 400), [bx, by] = E(466, 400), [mx, my] = E(240, 400);
            k.moveTo(ax, ay); k.lineTo(bx, by); k.stroke(); k.beginPath(); k.arc(mx, my, 78 * s, 0, PI2); k.stroke();
        }

        /* ---------- parçalar ---------- */
        const parca = (ad, x, y, k, a) => G.ciz(c, ad, x, y, k, a);
        const daire = (x, y, r, renk) => { c.fillStyle = renk; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, PI2); c.fill(); };

        function kaleler(d) {
            for (const g of [0, 1]) {
                const kim = d.ben === g ? 0 : 1, y = g ? 0 : S.H, ic = g ? 1 : -1, K0 = (S.W - d.kale[g]) / 2, K1 = S.W - K0, s = V.s;
                const [mx, my] = E(240, y + ic * S.DUV), r = d.kale[g] / 2 * s;
                c.save();                                                  // kale önü: sahibinin renginde açık yarım daire
                const [p0x, p0y] = E(14, 14), [p1x, p1y] = E(466, 786);
                c.beginPath(); c.rect(Math.min(p0x, p1x), Math.min(p0y, p1y), Math.abs(p1x - p0x), Math.abs(p1y - p0y)); c.clip();
                c.globalAlpha = 0.16 + 0.5 * isik[g]; daire(mx, my, r, RENK[kim]);
                c.globalAlpha = 0.75; c.strokeStyle = RENK[kim]; c.lineWidth = 3 * s; c.beginPath(); c.arc(mx, my, r, 0, PI2); c.stroke();
                c.restore();
                const [ax, ay] = E(K0, y + ic * 1), [bx, by] = E(K1, y + ic * S.DUV);
                const x = Math.min(ax, bx), yy = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
                c.fillStyle = KOYU[kim]; c.fillRect(x, yy, w, h);
                c.fillStyle = RENK[kim];
                if (V.yatay) c.fillRect(x + (mx > V.en / 2 ? w * 0.35 : 0), yy, w * 0.65, h); else c.fillRect(x, yy + (my > V.boy / 2 ? h * 0.35 : 0), w, h * 0.65);
                for (const kx of [K0, K1]) { const [dx, dy] = E(kx, y + ic * S.DUV); daire(dx, dy, 6.5 * s, '#fffdf6'); daire(dx, dy, 4 * s, RENK[kim]); }
                if (d.kalkan[g] || buz[g] > 0) {
                    const [qx, qy] = E(240, y + ic * (S.DUV + 7)), a = d.kalkan[g] ? 1 : buz[g], o = V.s * d.kale[g] / 204;
                    if (!parca('kalkan', qx, qy, o, { don: V.yatay ? Math.PI / 2 : 0, alfa: a, ey: 1.25 * (d.kalkan[g] ? 1 : 1 + 0.5 * (1 - a)) })) {
                        c.save(); c.globalAlpha = a; c.strokeStyle = '#8fd6f2'; c.lineWidth = 15 * s; c.lineCap = 'round'; const [u0, v0] = E(K0 + 8, y + ic * 21), [u1, v1] = E(K1 - 8, y + ic * 21); c.beginPath(); c.moveTo(u0, v0); c.lineTo(u1, v1); c.stroke(); c.restore();
                    }
                }
            }
        }

        function tokmakCiz(x, y, kim, k) {
            const [X, Y] = E(x, y), s = V.s;
            c.save(); c.globalAlpha = 0.20; daire(X + 3 * s, Y + 6 * s, S.TR * s, '#0d1c3a'); c.restore();
            if (parca(kim ? 'tokmak_mavi' : 'tokmak_mercan', X, Y, s * (k || 1))) return;
            daire(X, Y, S.TR * s, KOYU[kim]); daire(X, Y, 27 * s, RENK[kim]); daire(X, Y, 12 * s, ACIK[kim]);
        }
        function diskCiz(d) {
            const [X, Y] = E(d.x, d.y), s = V.s;
            iz.forEach((p, i) => { const [a, b] = E(p[0], p[1]); c.globalAlpha = 0.05 + 0.05 * i; daire(a, b, S.DR * s * (0.45 + 0.08 * i), '#e8b90f'); });
            c.globalAlpha = 0.20; daire(X + 2 * s, Y + 4 * s, S.DR * s, '#0d1c3a'); c.globalAlpha = 1;
            c.save(); c.translate(X, Y); if (bas > 0) { const q = 0.22 * bas; c.rotate(basAci); c.scale(1 - q, 1 + q * 0.6); c.rotate(-basAci); }
            if (!parca('disk', 0, 0, s)) { daire(0, 0, S.DR * s, LACI); daire(0, 0, 12 * s, LIMON); }
            c.restore();
        }

        /** Sekme çizgisi: kesik yol, duvarda parlak nokta, iki yanında eşit açı yayları. */
        function yolCiz(y, alfa) {
            const P = y.nokta.map((p) => E(p[0], p[1])), s = V.s;
            c.save(); c.globalAlpha = alfa === undefined ? 1 : alfa; c.lineCap = 'round'; c.lineJoin = 'round';
            for (const [r, w] of [['rgba(255,255,255,0.9)', 8.5], [YOL, 4.5]]) { c.strokeStyle = r; c.lineWidth = w * s; c.setLineDash([12 * s, 10 * s]); c.lineDashOffset = azalt ? 0 : -T * 34 * s; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }
            c.setLineDash([]);
            for (const q of y.sek.slice(0, 2)) {
                const [X, Y] = E(q.x, q.y), [gx, gy] = E(q.x - Math.cos(q.gel) * 100, q.y - Math.sin(q.gel) * 100), [hx, hy] = E(q.x + Math.cos(q.git) * 100, q.y + Math.sin(q.git) * 100);
                if (q.x < HokeyMotor.L + 3 || q.x > S.W - HokeyMotor.L - 3) {
                    const r = 36 * s;
                    for (const [ux, uy] of [[gx, gy], [hx, hy]]) {
                        const a = Math.atan2(uy - Y, ux - X), [wx, wy] = E(q.x, q.y + (V.yatay ? (V.ters ? 1 : -1) : (V.ters ? -1 : 1)) * 50), d0 = Math.atan2(wy - Y, wx - X);
                        const fark = (p) => Math.atan2(Math.sin(a - p), Math.cos(a - p)), d1 = Math.abs(fark(d0)) < Math.PI / 2 ? d0 : d0 + Math.PI, f = fark(d1);
                        c.fillStyle = 'rgba(255, 196, 46, 0.55)'; c.strokeStyle = YOL; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, r, d1, d1 + f, f < 0); c.closePath(); c.fill(); c.beginPath(); c.arc(X, Y, r, d1, d1 + f, f < 0); c.stroke();
                    }
                }
                daire(X, Y, 9 * s, '#fff'); daire(X, Y, 6 * s, YOL);
            }
            c.restore();
        }

        /** Tokmağı ileri iten el işareti. o: 0..1 yol payı */
        function elCiz(x, y, o) {
            const [X, Y] = E(x, y), s = V.s * 1.15;
            c.save(); c.translate(X, Y); c.scale(s, s); c.rotate(-0.25); c.globalAlpha = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, o * 1.1));
            c.beginPath(); c.moveTo(-7, 4); c.quadraticCurveTo(-7, -6, 0, -6); c.quadraticCurveTo(7, -6, 7, 4); c.lineTo(7, 24); c.quadraticCurveTo(24, 24, 27, 33); c.quadraticCurveTo(29, 58, 14, 62); c.lineTo(-6, 62); c.quadraticCurveTo(-22, 50, -24, 36); c.quadraticCurveTo(-22, 28, -14, 34); c.lineTo(-7, 40); c.closePath();
            c.fillStyle = '#fff6e6'; c.strokeStyle = LACI; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore();
        }

        /** Karakter, verilen DOM kutusunun dibinde durur. kirp: masanın üst kenarının arkasında kalır. */
        function kisi(tur, poz, kutu, o) {
            if (!kutu || !kutu.h) return;
            const hz = tur === 'zip' || tur === 'top', ad = tur + '_' + poz, [boyu, en, dip] = hz ? [84, 58, 3] : [109, 84, 13.7];      // çizim pikseli: dayanağın üstü, en, altı
            const k = o.kirp ? Math.min(kutu.h * (hz ? 1.15 : 1.28) / boyu, kutu.w * 1.2 / en) : Math.min(kutu.h / (boyu + dip), kutu.w / en);
            const sic = azalt || !o.sevin ? 0 : Math.abs(Math.sin(T * 7 + (o.faz || 0))) * hopla * 9 * k, nefes = azalt ? 0 : Math.sin(T * 2.4 + (o.faz || 0)) * 0.012;
            const x = kutu.x + kutu.w / 2 + (hz ? (o.aynala ? -4.7 : 4.7) * k : 0), y = (o.kirp ? kutu.y + boyu * k : kutu.y + kutu.h - dip * k) - sic;
            if (!parca(ad, x, y, k, { aynala: o.aynala, ey: 1 + nefes, ex: 1 - nefes }) && !parca(tur + (hz ? '_dur_0' : '_bekle'), x, y, k, { aynala: o.aynala })) {
                daire(x, y - 34 * k, 26 * k, tur === 'zip' ? MERCAN : tur === 'top' ? MAVI : '#fff4dc'); daire(x, y - 74 * k, 25 * k, YUZ[tur]); daire(x - 9 * k, y - 78 * k, 3.4 * k, '#22181a'); daire(x + 9 * k, y - 78 * k, 3.4 * k, '#22181a');
            }
        }

        /** Yazıyı verilen ene sığdırır (en küçük 14 px). */
        function yaz(t, x, y, boy, en, renk, dis, kalin) {
            let b = boy;
            c.font = `${kalin || 700} ${b}px Fredoka, Nunito, sans-serif`;
            const g = c.measureText(t).width; if (g > en) { b = Math.max(14, Math.floor(b * en / g)); c.font = `${kalin || 700} ${b}px Fredoka, Nunito, sans-serif`; }
            c.textAlign = 'center'; c.textBaseline = 'middle';
            if (dis) { c.lineJoin = 'round'; c.lineWidth = Math.max(4, b * 0.18); c.strokeStyle = dis; c.strokeText(t, x, y); }
            c.fillStyle = renk; c.fillText(t, x, y);
            return b;
        }
        /** Masanın ortasındaki büyük söz. y: { ust, alt, renk, pano, boy, kay } */
        function buyuk(y) {
            const X = V.x0 + V.w / 2, Y = V.y0 + V.h / 2 + (y.kay || 0) * V.h, en = V.w * 0.86, b = kis(V.s * (y.boy || 74), 26, 150), ab = kis(V.s * 26, 15, 34);
            c.save();
            if (y.pano) {
                c.font = `700 ${b}px Fredoka, Nunito, sans-serif`; const g = Math.min(en, c.measureText(y.ust).width); let a = 0; if (y.alt) { c.font = `600 ${ab}px Fredoka, Nunito, sans-serif`; a = Math.min(en, c.measureText(y.alt).width); }
                const w = Math.min(V.w * 0.95, Math.max(g, a) + b * 0.9), h = b * 1.35 + (y.alt ? ab * 1.5 : 0);
                c.fillStyle = 'rgba(29, 52, 97, 0.94)'; yuvar(c, X - w / 2, Y - b * 0.68, w, h, b * 0.42); c.fill();
            }
            const o = azalt || !y.yas ? 1 : 1 + 0.35 * Math.max(0, 1 - y.yas / 0.22);
            c.translate(X, Y); c.scale(o, o);
            yaz(y.ust, 0, b * 0.04, b, en, y.renk || LACI, y.pano ? null : '#ffffff');
            if (y.alt) yaz(y.alt, 0, b * 0.70 + ab * 0.5, ab, en, y.pano ? '#fff6e0' : LACI, y.pano ? null : '#ffffff', 600);
            c.restore();
        }

        /* ---------- etkiler ---------- */
        const etki = {
            vurus(x, y, guc, aci) { bas = 1; basAci = aci; if (guc > 4) halka.push({ x, y, r: 6, b: kis(guc * 3.2, 14, 40), t: 0, renk: '#ffffff' }); },
            duvar(x, y, guc) { halka.push({ x, y, r: 5, b: kis(guc * 3, 12, 34), t: 0, renk: '#7fc0e2' }); },
            ufle(x, y) { for (const r of [30, 46, 62]) halka.push({ x, y, r: 10, b: r, t: -0.06 * (r / 30), renk: '#9ccbe3' }); },
            kalkan(g) { buz[g] = 1; },
            gol(g, benim) {
                isik[g] = 1; hopla = 1; if (azalt) return;
                sar = 1;
                const [X, Y] = E(240, g ? 20 : 780), n = benim ? 26 : 12;
                for (let i = 0; i < n; i++) { const a = Math.random() * PI2, h = 120 + Math.random() * 380; kagit.push({ x: X, y: Y, vx: Math.cos(a) * h * V.s * 1.3 + (V.en / 2 - X) * 0.5, vy: Math.sin(a) * h * V.s - 130 + (V.boy / 2 - Y) * 0.4, d: Math.random() * 6, vd: Math.random() * 10 - 5, n: i % 6, t: 0, o: 0.7 + Math.random() * 0.6 }); }
            },
            kutla() { hopla = 1; if (azalt) return; for (let i = 0; i < 46; i++) kagit.push({ x: Math.random() * V.en, y: -20 - Math.random() * V.boy * 0.5, vx: Math.random() * 40 - 20, vy: 90 + Math.random() * 120, d: Math.random() * 6, vd: Math.random() * 8 - 4, n: i % 6, t: -1.6, o: 0.8 + Math.random() * 0.6 }); },
            sil() { iz = []; halka = []; kagit = []; isik = [0, 0]; hopla = 0; sar = 0; bas = 0; },
            izSil() { iz = []; },
        };
        function yuru(dt, d) {
            T += dt;
            bas = Math.max(0, bas - dt / 0.09); sar = Math.max(0, sar - dt / 0.3); hopla = Math.max(0, hopla - dt / 1.6);
            for (const g of [0, 1]) { isik[g] = Math.max(0, isik[g] - dt / 1.1); buz[g] = Math.max(0, buz[g] - dt / 0.5); }
            halka = halka.filter((h) => (h.t += dt) < 0.32);
            kagit = kagit.filter((k) => { k.t += dt; k.vy += 420 * dt; k.vx *= 1 - 0.9 * dt; k.vy = Math.min(k.vy, 260); k.x += k.vx * dt; k.y += k.vy * dt; k.d += k.vd * dt; return k.t < 1.9 && k.y < V.boy + 30; });
            if (d && !azalt && d.hiz > 5.5) { iz.push([d.disk.x, d.disk.y]); if (iz.length > 6) iz.shift(); } else if (iz.length) iz.shift();
        }

        /* ---------- bir kare ---------- */
        /** d: { disk, hiz, t: [{x,y},{x,y}], ben, kale, kalkan, engel, rakip, kutuBen, kutuO, pozBen, pozO, seyirci, yol, yolAlfa, hayalet, parla, el, yazi, masa } */
        function ciz(d, dt) {
            if (zeminKirli) zeminCiz(d.masa !== false);
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.clearRect(0, 0, V.en, V.boy);
            yuru(dt, d.masa === false ? null : d);
            if (d.masa !== false) {
                const ustu = V.y0 - V.c * V.s;
                c.save(); c.beginPath(); c.rect(0, 0, V.en, ustu + 1); c.clip();
                if (V.ust > 0) {
                    const yer = V.yatay ? [0.13, 0.28, 0.72, 0.87] : V.en >= 560 ? [0.20, 0.80] : [];
                    yer.forEach((q, i) => { const t = d.seyirci && d.seyirci[i]; if (t) { const w = V.ust * 1.05; kisi(t, hopla > 0.05 ? (t === 'zip' || t === 'top' ? 'sevinc_0' : 'mutlu') : (t === 'top' ? 'dur_0' : 'bekle'), { x: V.x0 + V.w * q - w / 2, y: ustu - V.ust * 0.93, w, h: V.ust * 0.93 }, { kirp: true, sevin: true, faz: i * 1.3 }); } });
                    if (!V.yatay && d.rakip) kisi(d.rakip, d.pozO, d.kutuO, { kirp: true, sevin: d.sevinO, aynala: d.rakip === 'top' });
                }
                c.restore();
                if (V.yatay && d.rakip) kisi(d.rakip, d.pozO, d.kutuO, { sevin: d.sevinO, aynala: d.rakip === 'top' });
                kisi('zip', d.pozBen, d.kutuBen, { sevin: d.sevinBen });
                c.save();
                if (sar > 0) c.translate(Math.sin(T * 70) * 4 * sar * V.s, Math.cos(T * 61) * 3 * sar * V.s);
                kaleler(d);
                if (d.parla) { const [X, Y] = E(d.parla[0], d.parla[1]), n = 0.5 + 0.5 * Math.sin(T * 6); c.globalAlpha = 0.35 + 0.35 * n; daire(X, Y, (26 + 8 * n) * V.s, '#ffd23c'); c.globalAlpha = 1; daire(X, Y, 10 * V.s, YOL); }
                for (const e of d.engel || []) { const [X, Y] = E(e.x, e.y); c.globalAlpha = 0.2; daire(X + 2 * V.s, Y + 5 * V.s, e.r * V.s, '#0d1c3a'); c.globalAlpha = 1; if (!parca('duba', X, Y, V.s * e.r / 24)) { daire(X, Y, e.r * V.s, LACI); daire(X, Y, e.r * 0.8 * V.s, '#fff'); daire(X, Y, e.r * 0.5 * V.s, '#3f6fc0'); } }
                if (d.yol) yolCiz(d.yol, d.yolAlfa);
                if (d.disk) diskCiz(d.disk);
                const o = 1 - d.ben;
                if (d.t[o] && !d.t[o].yok) tokmakCiz(d.t[o].x, d.t[o].y, 1);
                tokmakCiz(d.t[d.ben].x, d.t[d.ben].y, 0);
                for (const q of halka) { if (q.t < 0) continue; const u = q.t / 0.32, [X, Y] = E(q.x, q.y); c.globalAlpha = 0.9 * (1 - u); c.strokeStyle = q.renk; c.lineWidth = 4 * V.s * (1 - 0.6 * u); c.beginPath(); c.arc(X, Y, (q.r + (q.b - q.r) * u) * V.s, 0, PI2); c.stroke(); }
                c.globalAlpha = 1;
                if (d.el) elCiz(d.el[0], d.el[1], d.el[2]);
                c.restore();
            }
            if (d.dizi) {                                                              // kupa töreni: Zıp ve arkadaşları altta zıplar
                hopla = 1;
                const iki = V.en < V.boy && V.boy >= 600, A = d.dizi, sira = (L, w, h, y) => L.forEach((t, i) => kisi(t, t === 'zip' ? 'sevinc_0' : 'mutlu', { x: V.en / 2 + (i - L.length / 2) * w, y, w, h }, { sevin: true, faz: i * 0.9 }));
                if (iki) {                                                              // dik ekran: arkada dört, önde üç
                    const w = Math.min(V.en / 3, V.boy * 0.22), h = w * 1.15, y = V.boy - h - 8, w2 = w * 0.75;
                    sira(A.slice(0, 4), w2, w2 * 1.15, y - w2 * 0.92); sira([A[4], 'zip', A[5]], w, h, y);
                } else { const L = [...A.slice(0, 3), 'zip', ...A.slice(3)], w = Math.min(V.en / L.length, V.boy * 0.34), h = Math.min(w * 1.15, V.boy * 0.36); sira(L, w, h, V.boy - h - 6); }
            }
            for (const k of kagit) { const o = kis(V.boy / 460, 0.8, 1.9) * k.o; c.globalAlpha = kis((1.9 - k.t) / 0.5, 0, 1); if (!parca('konfeti_' + k.n, k.x, k.y, o, { don: k.d })) { c.save(); c.translate(k.x, k.y); c.rotate(k.d); c.fillStyle = [MERCAN, '#ff9a4d', '#58c46a', MAVI, '#a06be0', LIMON][k.n]; c.fillRect(-5, -4, 10, 8); c.restore(); } }
            c.globalAlpha = 1;
            if (d.yazi) buyuk(d.yazi);
        }

        return { G, E, D, yon, boyutla, ciz, etki, kirlet() { zeminKirli = true; }, yer: () => V };
    }

    return { kur, yerlesim, RENK };
})();
