/* ============================================
   SPACE WAVES — sahne: gök, gezegen, ışık şeridi, engeller, kapı, roket ve iniş (tuval)
   --------------------------------------------
   S = SwSahne.kur(tuval, { azalt }) ;  S.boyut(en, boy, dikey) ;  S.adim(u) her 1/60'ta, S.ciz({ u, pay, … }) her karede.
   Dünya ölçüsü motorla aynıdır (yükseklik 420). Resimler js/gorsel/space-waves.js tablosundan gelir; inmeyen parça
   düz şekille çizilir, oyun beklemez. Kural burada yoktur: bu dosya yalnız u'yu okur.
   ============================================ */
/* global SwMotor, OyunGorsel */

window.SwSahne = (() => {
    const M = SwMotor, id = 'space-waves';
    /* Rotanın göğü: üst, alt, bulutsu */
    const GOK = {
        ay: ['#2a1e5c', '#3b2f7e'], venus: ['#351f58', '#583a7c'], merkur: ['#29235f', '#463e82'], mars: ['#3a1c50', '#642f66'], ceres: ['#242660', '#3b4688'],
        jupiter: ['#341f56', '#5b3c70'], saturn: ['#2e2060', '#524284'], uranus: ['#1c2c60', '#2a5486'], neptun: ['#182460', '#264290'], pluton: ['#271a4e', '#46337a'],
    };
    const RENK = { ay: '#e6e1ee', venus: '#f6cf7e', merkur: '#cdb7a6', mars: '#e07a48', ceres: '#a3abc8', jupiter: '#e7c39c', saturn: '#efc682', uranus: '#97e6e8', neptun: '#4f86ec', pluton: '#c39f82' };
    const GOVDE = { saturn: 87, uranus: 107, merkur: 115, ceres: 110, pluton: 105 };   // resimdeki küre yarıçapı (ötekiler 122)
    const TURK = '94,230,224', BAL = '255,210,94', KREM = '#fff6e6', TUR = '#ff9a4d', KENAR_R = '#1b1240';
    const yum = (q) => { const x = M.kis(q, 0, 1); return x * x * (3 - 2 * x); };
    const zipla = (q) => { const x = M.kis(q, 0, 1) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };

    function kur(tuval, ayar) {
        const c = tuval.getContext('2d'), G_ = OyunGorsel.ac(id, { once: ['menu'] }), azalt = !!(ayar && ayar.azalt);
        let W = 1, H = 1, k = 1, G = 800, rx = 120, oran = 1, kalite = 1, dik = false, saat = 0;
        let iz = [], par = [], don = 0, sars = 0, mutlu = 0, saskin = 0, yanma = 0, kapiX = -1, gok = 'ay', eski = null, gecis = 1, parlak = {};
        G_.hazir.then(() => G_.yukle('ucus')).then(() => G_.yukle('sevinc')).catch(() => {});

        /* ---------- hazır dokular: yıldızlar ve ışıma ---------- */
        /** Yıldız karosu (512 birim): [x, y, yarıçap, renk]. Tek tek çizilir; ekran dolusu saydam resim bindirmekten ucuzdur. */
        function yildizlar(n, enk, tohum) {
            const r = M.rasgele(tohum), L = [];
            for (let i = 0; i < n; i++) L.push([r() * 512, r() * M.YUK, enk * (0.5 + r() * 0.8), (r() < 0.25 ? 'rgba(160,226,255,' : 'rgba(236,228,255,') + (0.18 + r() * 0.36).toFixed(2) + ')']);
            return L;
        }
        const Y1 = yildizlar(80, 0.75, 3), Y2 = yildizlar(28, 1.3, 8);
        function isima(rgb) {
            if (!parlak[rgb]) {
                const t = document.createElement('canvas'); t.width = t.height = 96;
                const x = t.getContext('2d'), g = x.createRadialGradient(48, 48, 2, 48, 48, 48);
                g.addColorStop(0, `rgba(${rgb},0.85)`); g.addColorStop(0.35, `rgba(${rgb},0.32)`); g.addColorStop(1, `rgba(${rgb},0)`);
                x.fillStyle = g; x.fillRect(0, 0, 96, 96);
                parlak[rgb] = t;
            }
            return parlak[rgb];
        }
        const isik = (rgb, x, y, r, a) => { c.globalAlpha = a; c.drawImage(isima(rgb), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };

        function boyut(en, boy, dikey) {
            W = Math.max(1, en); H = Math.max(1, boy); dik = dikey;
            // Piksel sayısı sınırlı: büyük tahtada ve Retina ekranda kare hızı düşmesin
            oran = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.6e6 / (W * H))) * kalite;
            tuval.width = Math.round(W * oran); tuval.height = Math.round(H * oran);
            tuval.style.width = W + 'px'; tuval.style.height = H + 'px';
            k = H / M.YUK; G = W / k;
            rx = M.kis(G * 0.2, dikey ? 92 : 84, 150);
        }

        /** Kareler yetişmiyorsa tuval bir kademe seyreltilir (en çok iki kez). */
        function sadelestir() { if (kalite < 0.6) return; kalite *= 0.75; boyut(W, H, dik); }

        function sifirla(gezegen) {
            iz = []; par = []; don = 0; sars = mutlu = saskin = yanma = 0; kapiX = -1;
            if (gezegen && gezegen !== gok) { eski = gok; gok = gezegen; gecis = azalt ? 1 : 0; }
        }

        /* ---------- olaylar ve parçacıklar ---------- */
        function serp(n, X, y, renk, hiz, omur, boy) {
            for (let i = 0; i < (azalt ? Math.ceil(n / 3) : n) && par.length < 160; i++) {
                const a = Math.random() * 6.28, v = hiz * (0.35 + Math.random() * 0.75);
                par.push({ X, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, o: omur * (0.6 + Math.random() * 0.6), r: boy * (0.6 + Math.random() * 0.7), renk, y4: Math.random() < 0.4 });
            }
        }
        function olay(ad, u) {
            const X = u ? M.yolu(u) : 0;
            if (ad === 'isik') serp(4, X + 14, u.y, BAL, 70, 0.4, 3);
            else if (ad === 'halka') serp(16, X, u.y, BAL, 150, 0.7, 4);
            else if (ad === 'carpti') { sars = 0.45; saskin = 0.9; serp(12, X + 16, u.y, '226,205,255', 130, 0.6, 5); }
            else if (ad === 'tasi') iz = [];
            else if (ad === 'yandi') { yanma = 1; mutlu = 1.2; kapiX = u.gecilen + u.aralar[u.k].uzun; serp(26, kapiX, M.ORTA, TURK, 190, 0.9, 5); }
            else if (ad === 'sonuk') { yanma = 0.35; kapiX = u.gecilen + u.aralar[u.k].uzun; }
        }

        /** Her uçuş adımında: şerit uzar, roket döner, parçacıklar ilerler. */
        function adim(u) {
            const X = M.yolu(u), dt = M.ADIM;
            if (u.durum !== 'tasi' && u.durum !== 'bekle' && u.durum !== 'soru') { if (!iz.length || X - iz[iz.length - 1].X > 3) iz.push({ X, y: u.y }); }
            while (iz.length && iz[0].X < X - 430) iz.shift();
            const egim = u.durum === 'uc' || u.durum === 'suzul' ? Math.atan2(u.vy, Math.max(90, u.hizSimdi)) * 0.62 : 0;
            don += (egim - don) * Math.min(1, dt * 11);
        }
        function zaman(dt) {
            saat += dt;
            sars = Math.max(0, sars - dt); mutlu = Math.max(0, mutlu - dt); saskin = Math.max(0, saskin - dt);
            gecis = Math.min(1, gecis + dt * 1.4);
            for (const p of par) { p.t += dt; p.X += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.8; p.vy *= 1 - dt * 1.8; }
            par = par.filter((p) => p.t < p.o);
        }

        /* ---------- gök ---------- */
        function gokCiz(kay, bulut) {
            const boya = (ad, a) => {
                const g = c.createLinearGradient(0, 0, 0, M.YUK);
                g.addColorStop(0, GOK[ad][0]); g.addColorStop(1, GOK[ad][1]);
                c.globalAlpha = a; c.fillStyle = g; c.fillRect(0, 0, G, M.YUK); c.globalAlpha = 1;
            };
            if (gecis < 1 && eski) { boya(eski, 1); boya(gok, gecis); } else boya(gok, 1);
            const d = azalt ? 0.25 : 1;
            if (bulut) {
                const B = 1500;
                for (const [ad, x0, y, hiz, ol] of [['bulutsu_0', 300, 130, 0.05, 0.92], ['bulutsu_1', 1050, 310, 0.07, 0.8]]) {
                    let x = (x0 - kay * hiz * d) % B; if (x < -360) x += B;
                    for (; x < G + 360; x += B) G_.ciz(c, ad, x, y, ol, { alfa: 0.34 });
                }
            }
            for (const [L, hiz] of [[Y1, 0.06], [Y2, 0.14]]) {
                const x0 = -((kay * hiz * d) % 512);
                for (const [sx, y, r, renk] of L) {
                    c.fillStyle = renk;
                    for (let x = x0 + sx; x < G + 2; x += 512) { if (x < -2) continue; if (L === Y1) c.fillRect(x - r, y - r, r * 2, r * 2); else { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
                }
            }
        }

        /* ---------- parçalar ---------- */
        function gezegenCiz(ad, x, y, r, a) {
            const ol = r / (GOVDE[ad] || 122);
            if (G_.ciz(c, 'g_' + ad, x, y, ol, { alfa: a === undefined ? 1 : a })) return;
            c.save(); c.globalAlpha *= a === undefined ? 1 : a;
            c.fillStyle = RENK[ad]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
            if (ad === 'saturn') { c.strokeStyle = '#f6dcae'; c.lineWidth = r * 0.16; c.beginPath(); c.ellipse(x, y, r * 1.8, r * 0.5, -0.3, 0, 7); c.stroke(); }
            c.restore();
        }
        function kayaCiz(o, x, t) {
            const y = M.kayaY(o, t);
            if (o.sal) {                                         // salınan kayanın yolu: noktalı ray
                c.strokeStyle = 'rgba(226,205,255,0.30)'; c.lineWidth = 3; c.setLineDash([1, 9]); c.lineCap = 'round';
                c.beginPath(); c.moveTo(x, o.y - o.sal - 4); c.lineTo(x, o.y + o.sal + 4); c.stroke(); c.setLineDash([]);
            }
            const d = o.don + (azalt ? 0 : saat * (o.no % 2 ? 0.16 : -0.13));
            if (G_.ciz(c, 'kaya_' + o.no, x, y, o.c / 35, { don: Math.sin(d) * 0.5 })) return;
            c.fillStyle = o.no % 2 ? '#f0a9c8' : '#c9a7ee'; c.strokeStyle = KENAR_R; c.lineWidth = 3;
            c.beginPath(); c.arc(x, y, o.c, 0, 7); c.fill(); c.stroke();
        }
        function sutunCiz(o, x) {
            const m = x + o.w / 2, boy = o.b - o.a, uc = o.ust ? o.b : o.a, yon = o.ust ? -1 : 1;
            if (G_.var('sutun_uc') && G_.ciz(c, 'sutun_uc', m, uc - yon * 2, 0.86, o.ust ? { ey: -1 } : undefined)) {
                for (let y = 96 * 0.86 - 1; y < boy + 4; y += 80 * 0.86 - 0.6) G_.ciz(c, 'sutun_govde', m, uc + yon * (y - 2), 0.86, o.ust ? { ey: -1 } : undefined);
                return;
            }
            c.fillStyle = '#d5bdf6'; c.strokeStyle = KENAR_R; c.lineWidth = 3;
            c.beginPath();
            c.moveTo(x - 6, uc + yon * boy); c.lineTo(x - 6, uc + yon * 26); c.quadraticCurveTo(x - 6, uc, m, uc); c.quadraticCurveTo(x + o.w + 6, uc, x + o.w + 6, uc + yon * 26); c.lineTo(x + o.w + 6, uc + yon * boy);
            c.closePath(); c.fill(); c.stroke();
        }
        function isikCiz(o, x) {
            const y = o.y + (azalt ? 0 : Math.sin(saat * 3 + o.x * 0.02) * 2);
            isik(BAL, x, y, 19, 0.5);
            if (G_.ciz(c, 'isik', x, y, 0.72)) return;
            c.fillStyle = '#ffd25e'; c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill();
        }
        function halkaCiz(o, x, on) {
            if (o.al === 1) return;
            if (G_.ciz(c, on ? 'halka_on' : 'halka_arka', x, o.y, 0.92, { alfa: o.al ? 0.4 : 1 })) return;
            c.strokeStyle = '#ffd25e'; c.lineWidth = 8; c.lineCap = 'round';
            c.beginPath(); c.ellipse(x, o.y, 25, 48, 0, on ? 1.57 : -1.57, on ? 4.71 : 1.57); c.stroke();
        }
        /** Işık kapısı. yanik: 0 kapalı (perde), 1 yeni yandı. */
        function kapiCiz(x, on, perde, yanik) {
            const ol = 0.8;
            if (!on) {
                if (perde > 0) {
                    const n = azalt ? 0 : saat, g = c.createRadialGradient(x, M.ORTA, 6, x, M.ORTA, 104);
                    g.addColorStop(0, `rgba(${TURK},${0.10 * perde})`); g.addColorStop(0.7, `rgba(${TURK},${0.26 * perde})`); g.addColorStop(1, `rgba(${TURK},${0.46 * perde})`);
                    c.save(); c.beginPath(); c.ellipse(x, M.ORTA, 52, 104, 0, 0, 7); c.fillStyle = g; c.fill(); c.clip();
                    c.strokeStyle = `rgba(255,255,255,${0.20 * perde})`; c.lineWidth = 5; c.lineCap = 'round';
                    for (let i = 0; i < 5; i++) {
                        const y = M.ORTA - 112 + ((i * 48 + n * 26) % 240);
                        c.beginPath(); for (let q = -56; q <= 56; q += 8) c.lineTo(x + q, y + Math.sin(q * 0.07 + n * 2 + i) * 7); c.stroke();
                    }
                    c.restore();
                }
                if (yanik > 0) { isik(TURK, x, M.ORTA, 190, 0.75 * yanik); isik('255,255,255', x, M.ORTA, 90, 0.5 * yanik); }
            }
            if (G_.ciz(c, on ? 'kapi_on' : 'kapi_arka', x, M.ORTA, ol)) return;
            c.strokeStyle = KREM; c.lineWidth = 24; c.lineCap = 'round';
            c.beginPath(); c.ellipse(x, M.ORTA, 58, 114, 0, on ? 1.57 : -1.57, on ? 4.71 : 1.57); c.stroke();
        }

        /** Işık şeridi: geniş, yumuşak, kuyruğa doğru sönen kurdele. */
        function izCiz(kam, basX, basY) {
            const n = iz.length;
            if (n < 2) return;
            const P = [];
            for (let i = 0; i < n; i += 4) P.push([iz[i].X - kam, iz[i].y]);
            P.push([basX - 24, basY]);
            const x0 = P[0][0], g = (a) => { const q = c.createLinearGradient(x0, 0, basX, 0); q.addColorStop(0, `rgba(${TURK},0)`); q.addColorStop(1, a); return q; };
            c.lineJoin = c.lineCap = 'round';
            const cizgi = (en, renk) => {
                c.strokeStyle = g(renk); c.lineWidth = en;
                c.beginPath(); c.moveTo(P[0][0], P[0][1]);
                for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
                c.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
                c.stroke();
            };
            cizgi(26, `rgba(${TURK},0.20)`); cizgi(14, `rgba(${TURK},0.62)`); cizgi(5, 'rgba(240,255,253,0.92)');
        }

        function roketCiz(x, y, aci, ol, d) {
            const itis = d.hizli ? 1.25 : d.dur ? 0.55 : 1;
            c.save();
            c.translate(x, y); c.rotate(aci); c.scale(ol, ol);
            const a = 'alev_' + (azalt ? 0 : Math.floor(saat * 14) % 3);
            isik('255,154,77', -40, 2, 30 * itis, 0.5);
            if (!G_.ciz(c, a, -31, 6, 0.62 * itis)) { c.fillStyle = '#ffb54a'; c.beginPath(); c.moveTo(-28, -4); c.quadraticCurveTo(-52 * itis, 4, -28, 14); c.fill(); }
            const kirp = saat % 3.4 < 0.14;
            const ad = d.bos ? 'roket_bos' : saskin > 0 ? 'roket_saskin' : mutlu > 0 || d.mutlu ? 'roket_mutlu' : kirp ? 'roket_1' : 'roket_0';
            if (!G_.ciz(c, ad, 0, 0, 0.72)) {
                c.strokeStyle = KENAR_R; c.lineWidth = 2;
                c.fillStyle = TUR; c.beginPath(); c.moveTo(-26, -4); c.lineTo(-38, -22); c.lineTo(-12, -10); c.lineTo(-12, 22); c.lineTo(-38, 30); c.lineTo(-26, 12); c.closePath(); c.fill(); c.stroke();
                c.fillStyle = '#c9f6ff'; c.beginPath(); c.arc(0, -8, 14, 0, 7); c.fill(); c.stroke();
                if (!d.bos) { c.fillStyle = TUR; c.beginPath(); c.arc(1, -7, 8, 0, 7); c.fill(); }
                c.fillStyle = KREM; c.beginPath(); c.ellipse(0, 7, 30, 13, 0, 0, 7); c.fill(); c.stroke();
                c.fillStyle = TUR; c.beginPath(); c.moveTo(22, -2); c.quadraticCurveTo(38, 7, 22, 15); c.closePath(); c.fill(); c.stroke();
            }
            c.restore();
        }
        /** Kalkan balonu: halka sayısı kalan kalkandır; değince esner. */
        function balon(x, y, u) {
            const dolu = u.durum === 'tasi', n = dolu ? 3 : Math.max(0, u.kalkan);
            if (!n && !(sars > 0)) return;
            const q = sars > 0 ? Math.sin(sars * 34) * sars * 0.34 : 0, R = dolu ? 50 : 43, son = u.koru > 0 && !azalt && Math.floor(u.koru * 9) % 2 ? 0.45 : 1;
            c.save(); c.translate(x, y); c.scale(1 + q, 1 - q);
            const g = c.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
            g.addColorStop(0, `rgba(${TURK},0)`); g.addColorStop(1, `rgba(${TURK},${(dolu ? 0.5 : 0.10 + n * 0.055) * son})`);
            c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
            for (let i = 0; i < n; i++) { c.strokeStyle = `rgba(190,255,250,${(0.62 - i * 0.12) * son})`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R - 1 - i * 4.5, 0, 7); c.stroke(); }
            c.strokeStyle = `rgba(255,255,255,${0.75 * son})`; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, R - 9, 3.6, 4.4); c.stroke();
            c.restore();
        }
        function parcaciklar(kam) {
            for (const p of par) {
                const q = 1 - p.t / p.o, x = p.X - kam;
                c.fillStyle = `rgba(${p.renk},${Math.min(1, q * 1.6)})`;
                const r = p.r * (0.5 + q * 0.6);
                c.beginPath();
                if (p.y4) { c.moveTo(x, p.y - r * 2); c.quadraticCurveTo(x, p.y, x + r * 2, p.y); c.quadraticCurveTo(x, p.y, x, p.y + r * 2); c.quadraticCurveTo(x, p.y, x - r * 2, p.y); c.quadraticCurveTo(x, p.y, x, p.y - r * 2); } else c.arc(x, p.y, r, 0, 7);
                c.fill();
            }
        }

        /* ---------- uçuş sahnesi ---------- */
        function ucusCiz(d) {
            const u = d.u, pay = d.pay || 0, X = d.X0 + (M.yolu(u) - d.X0) * pay;
            let y = d.y0 + (u.y - d.y0) * pay;
            const kam = X - rx;
            if (u.durum === 'bekle' || u.durum === 'soru') y += azalt ? 0 : Math.sin(saat * 2.2) * 5;
            gokCiz(X, true);
            // Varış gezegeni uzakta, soluk; yaklaştıkça büyür. İniş yolunda yerini gerçek gezegen alır.
            if (u.mod === 'rota') {
                const ol = u.r.g === 'saturn' ? 0.74 : 1;        // halkası gövdenin iki katı yer tutar
                const q = Math.min(1, M.yolu(u) / (u.r.uzun * 5)), sol = u.k >= M.KAPI ? Math.max(0, 1 - u.x / 200) : 1;
                if (sol > 0) gezegenCiz(u.r.g, G * 0.80 - q * G * 0.10, 128 + q * 20, (92 + q * 44) * ol, 0.36 * sol);
                if (u.k >= M.KAPI) gezegenCiz(u.r.g, u.gecilen + M.INIS + 330 - kam, M.ORTA, 150 * ol, Math.min(1, u.x / 260));
            }
            const A = [];
            let bas = u.gecilen;
            for (let i = u.k; i <= u.k + 1; i++) { const a = u.aralar[i]; if (a) A.push([a, bas, i]); if (a) bas += a.uzun; }
            const gor = (x, p) => x > -p && x < G + p;
            // kapının ardında kalan önceki kapı kısa süre daha görünür
            const kapilar = A.map(([a, b, i]) => [b + a.uzun, i]);
            if (u.k > 0) kapilar.unshift([u.gecilen, u.k - 1]);
            for (const [a, b] of A) {
                for (const o of a.halka) { const x = b + o.x - kam; if (gor(x, 60)) halkaCiz(o, x, false); }
                for (const o of a.isik) { const x = b + o.x - kam; if (!o.al && gor(x, 30)) isikCiz(o, x); }
            }
            for (const [KX, i] of kapilar) {
                const x = KX - kam;
                if (!gor(x, 120)) continue;
                const buKapi = Math.abs(KX - kapiX) < 1, gecildi = KX <= X + 1 || (buKapi && yanma > 0) || i < u.k;
                kapiCiz(x, false, gecildi ? 0 : 1, buKapi ? yanma : 0);
            }
            for (const [a, b, i] of A) for (const o of a.engel) {
                const x = b + o.x - kam;
                if (!gor(x, 100)) continue;
                if (o.c) kayaCiz(o, x, i === u.k ? u.t : o.x / 150); else sutunCiz(o, x);
            }
            const sy = sars > 0 && !azalt ? Math.sin(sars * 60) * sars * 5 : 0;
            izCiz(kam, rx, y);
            roketCiz(rx, y + sy, don, 1, { hizli: u.durum === 'gec', dur: u.durum === 'soru' || u.durum === 'bekle' });
            balon(rx, y + sy, u);
            for (const [KX] of kapilar) { const x = KX - kam; if (gor(x, 120)) kapiCiz(x, true); }
            for (const [a, b] of A) for (const o of a.halka) { const x = b + o.x - kam; if (gor(x, 60)) halkaCiz(o, x, true); }
            parcaciklar(kam);
        }

        /* ---------- iniş: gezegen büyür, roket konar, Zıp sevinir ---------- */
        function inisCiz(d) {
            const g = d.gezegen, t = d.t, e = azalt ? 1 : yum(t / 1.1), X = 5000;
            gokCiz(X + e * 200, true);
            const govde = g === 'saturn' ? 150 : 190, r0 = g === 'saturn' ? 111 : 150, px = rx + 330 + (G * 0.5 - rx - 330) * e, py = M.ORTA + (252 + govde * 0.72 - M.ORTA) * e, r = r0 + (govde - r0) * e;
            isik(TURK, px, py, r * 1.5, 0.22);
            gezegenCiz(g, px, py, r);
            const dx = -r * 0.55, sy = py - Math.sqrt(Math.max(0, r * r - dx * dx));
            const kx = rx + (px + dx - rx) * e, ky = d.y0 + (sy - 20 - d.y0) * e - Math.sin(e * Math.PI) * 60;
            roketCiz(kx, ky, -0.42 * e, 1, { dur: t > 1, mutlu: true, bos: t > 0.95 || azalt });
            if (t > 0.95 || azalt) {
                const q = azalt ? 1 : zipla((t - 0.95) / 0.4), kare = azalt ? 1 : [0, 1, 1, 2, 3][Math.floor(t * 8) % 5], ol = 0.98 * q;
                if (!G_.ciz(c, 'zip_sevinc_' + kare, px + r * 0.14, py - r + 6, ol)) { c.fillStyle = '#ff9a4d'; c.beginPath(); c.arc(px + r * 0.14, py - r - 26 * q, 22 * q, 0, 7); c.fill(); }
            }
            if (!azalt && t > 1 && t < 2.6 && Math.random() < 0.35) serp(3, X + G * (0.12 + Math.random() * 0.44), 40 + Math.random() * 120, Math.random() < 0.5 ? BAL : TURK, 60, 0.9, 4);
            parcaciklar(X);
        }

        function menuCiz() { gokCiz(saat * 60, true); }

        /** d: { ekran, u, pay, X0, y0, t, gezegen } */
        function ciz(d) {
            c.setTransform(oran * k, 0, 0, oran * k, 0, 0);
            if (d.ekran === 'menu' || !d.u) menuCiz(); else if (d.ekran === 'kutla') inisCiz(d); else ucusCiz(d);
        }

        return { boyut, sadelestir, kalite: () => kalite, sifirla, olay, adim, zaman, ciz, G: G_, gok: (g) => { if (g !== gok) { eski = gok; gok = g; gecis = azalt ? 1 : 0; } },
            olcek: () => ({ k, G, rx, W, H }), parca: () => par.length, iz: () => iz.length };
    }

    return { kur, GOK, RENK };
})();
