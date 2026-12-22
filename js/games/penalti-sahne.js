/* ============================================
   PenaltiSahne — Penaltı ve Penaltı Online'ın ortak sahnesi
   --------------------------------------------
   Çizimler Blender'dan gelir (tools/blender/oyunlar/penalti.py → js/gorsel/penalti.js + assets/images/oyun/penalti/).
   Kural, puan ve ses burada YOK: oyun modülü `oyna(...)` der, sahne vuruşu canlandırır.

     const S = PenaltiSahne.kur(kap, { atan: 'zip', kaleci: 'top', sec: (bolge) => {...} });
     S.oyna(topBolge, kaleciBolge, gol)   // vuruş: 0.52 sn'de top varır, 0.55 sn'de kaleci uzanmış olur
     S.sifirla({ atan, kaleci })          // sonraki atışa hazırla (roller değişebilir)
     S.kilitle(true)                      // seçim halkaları kalkar, dokunma kapanır
     S.yaz('GOL!', 'gol')                 // sahne üstü yazı; S.yaz('') siler
     S.ekran(bolge)                       // bölgenin ekrandaki yeri {x, y} (parçacık efekti için)
     S.kapat()

   Sahne koordinatı 400 × 300 çizim pikselidir; kale, üç sütun × üç satır bölgeye ayrılır (ZONES).
   ============================================ */
'use strict';

/* global OyunGorsel */
window.PenaltiSahne = (() => {
    const ZONES = [
        { label: 'Sol üst köşe', tx: 70, ty: 65 }, { label: 'Orta üst', tx: 200, ty: 55 }, { label: 'Sağ üst köşe', tx: 330, ty: 65 },
        { label: 'Sol orta', tx: 80, ty: 120 }, { label: 'Tam orta', tx: 200, ty: 115 }, { label: 'Sağ orta', tx: 320, ty: 120 },
        { label: 'Sol alt köşe', tx: 90, ty: 170 }, { label: 'Orta alt', tx: 200, ty: 170 }, { label: 'Sağ alt köşe', tx: 310, ty: 170 },
    ];
    const ZEMIN = 197;                       // kale çizgisinin y'si
    const PERDE = 151;                       // tribünün önündeki tahtanın üst kenarı: seyirciler bunun ardında durur
    const TOP = { x: 200, y: 262, k: 1.7 };  // penaltı noktasındaki top
    const VURAN = { x: 134, y: 288, k: 2.0 };
    const KALECI_K = 1.62;
    const BAKIS = { x0: 26, x1: 374, y0: 30, y1: 296 };   // her ekranda görünmesi gereken alan
    const ARKA = { x: -300, y: -10, w: 1000, h: 490 };    // saha resminin kapladığı alan

    // Vuruşun zaman çizelgesi (ms)
    const Z = { ayak: 110, varis: 520, sicra: 200, uzan: 550, dus: 760, yer: 990, tepki: 1060, sonuc: 700 };

    // Kalecinin bölgeye göre karesi: [ad, yatıklık (derece)]; soldaki bölgelerde ayna
    const DALIS = [['dal_ust', 48], ['zipla', 0], ['dal_ust', 48], ['dal_orta', 70], ['zipla', 0], ['dal_orta', 70], ['dal_alt', 82], ['kucak', 0], ['dal_alt', 82]];
    const EL_BOYU = 45;                      // ayakta uzanmış kalecinin eli yerden kaç çizim pikseli yukarıda (ölçeksiz)

    const kis = (v, a, b) => Math.max(a, Math.min(b, v));
    const ara = (a, b, u) => a + (b - a) * u;
    const cikis = (u) => 1 - (1 - u) * (1 - u);

    // Tribün: her açılışta aynı düzen
    const SEYIRCI = (() => {
        let t = 7;
        const rnd = () => (t = (t * 16807) % 2147483647) / 2147483647;
        const L = [];
        for (const [y, k, n, dx] of [[127, 1.12, 13, 38], [144.6, 1.17, 14, 39], [164, 1.23, 14, 40]]) {
            for (let i = 0; i < n; i++) {
                if (rnd() < 0.26) continue;
                L.push({ kim: ['kahve', 'krem', 'gri', 'zip', 'top'][Math.floor(rnd() * 5)], x: 200 + (i - (n - 1) / 2) * dx + (rnd() - 0.5) * 8, y, k, faz: rnd() * 6.28, hiz: 0.85 + rnd() * 0.4 });
            }
        }
        return L;
    })();

    function kur(kap, ayar) {
        const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
        let atan = ayar.atan || 'zip', kaleci = ayar.kaleci || 'top';
        const once = ['saha', 'direk', 'ag', 'sahne', 'kaleci_' + kaleci, 'vuran_' + atan];
        const G = OyunGorsel.ac('penalti', { once });

        kap.classList.add('pen-sahne');
        kap.innerHTML = `
            <canvas class="pen-tuval" aria-hidden="true"></canvas>
            <div class="pen-hedefler">${ZONES.map((z, i) => `<button type="button" class="pen-target" data-zone="${i}" aria-label="${z.label}"></button>`).join('')}</div>
            <div class="pen-msg" role="status" aria-live="polite"></div>`;
        const tuval = kap.querySelector('.pen-tuval');
        const ctx = tuval.getContext('2d');
        const msg = kap.querySelector('.pen-msg');
        const dugmeler = [...kap.querySelectorAll('.pen-target')];

        let W = 0, H = 0, oran = 1, s = 1, ox = 0, oy = 0, kalite = 1;
        let zemin = null;                    // gökyüzü + saha: boyut değişince bir kez hazırlanır
        let kilit = false, uzeri = -1, secili = -1;
        let vurus = null;                    // { t0, top, kal, gol }
        let baslangic = performance.now(), hazirMs = baslangic, tezahurat = 0, oncekiX = 200;
        let istek = 0, son = 0, yavas = 0, bitti = false;

        // ---------------------------------------------------------------- yerleşim
        function yerles() {
            W = kap.clientWidth; H = kap.clientHeight;
            if (!W || !H) return;
            oran = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.6e6 / (W * H))) * kalite;
            tuval.width = Math.round(W * oran); tuval.height = Math.round(H * oran);
            const pay = ayar.pay ? ayar.pay() : { ust: 0, alt: 0 };
            const gen = BAKIS.x1 - BAKIS.x0, yuk = BAKIS.y1 - BAKIS.y0, h = Math.max(80, H - pay.ust - pay.alt);
            s = Math.max(Math.min(W / gen, h / yuk), W / ARKA.w);
            ox = W / 2 - 200 * s;
            let ust = BAKIS.y0 - (h / s - yuk) * 0.55 - pay.ust / s;          // tuvalin tepesindeki sahne y'si
            ust = Math.min(ust, ARKA.y + ARKA.h - H / s);                     // altta çimen bitmesin
            oy = -ust * s;
            ZONES.forEach((z, i) => {
                const b = dugmeler[i].style;
                // Kenar düğmeleri ekrandan taşmaz: taşan düğmeye dokununca tarayıcı sahneyi yana kaydırıyordu
                const sol = Math.max(0, X(z.tx - 50)), sag = Math.min(W, X(z.tx + 50));
                b.left = sol + 'px'; b.top = Y(z.ty - 25) + 'px'; b.width = sag - sol + 'px'; b.height = (i > 5 ? 72 : 50) * s + 'px';
            });
            msg.style.top = Y(84) + 'px';
            msg.style.fontSize = kis(46 * s, 34, 96) + 'px';
            zemin = null;
        }
        const X = (x) => ox + x * s, Y = (y) => oy + y * s;

        function zeminHazirla() {
            const r = G.resim('saha');
            const c = document.createElement('canvas');
            c.width = tuval.width; c.height = tuval.height;
            const g = c.getContext('2d');
            g.scale(oran, oran);
            const gok = g.createLinearGradient(0, Y(-170), 0, Y(135));
            gok.addColorStop(0, '#5fb6ee'); gok.addColorStop(0.55, '#a5dcf8'); gok.addColorStop(1, '#eafaff');
            g.fillStyle = gok; g.fillRect(0, 0, W, H);
            if (!r) { g.fillStyle = '#57b545'; g.fillRect(0, Y(165), W, H); return c; }
            g.imageSmoothingQuality = 'high';
            g.drawImage(r, X(ARKA.x), Y(ARKA.y), ARKA.w * s, ARKA.h * s);
            zemin = c;
            return c;
        }

        // ---------------------------------------------------------------- çizim yardımcıları
        const ciz = (ad, x, y, k, a) => G.ciz(ctx, ad, X(x), Y(y), k * s, a);
        function golge(x, y, rx, alfa) {
            ctx.save();
            ctx.translate(X(x), Y(y)); ctx.scale(1, 0.26);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * s);
            g.addColorStop(0, `rgba(16,56,20,${alfa})`); g.addColorStop(0.55, `rgba(16,56,20,${alfa * 0.7})`); g.addColorStop(1, 'rgba(16,56,20,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx * s, 0, 6.2832); ctx.fill();
            ctx.restore();
        }

        // Ağ: durgunken tek resim; top değince ızgara hücreleri dalgaya göre kaydırılır
        function agCiz(t) {
            const r = G.resim('ag');
            if (!r) return;
            const [rw, rh, w, h, ax, ay] = window.OYUN_GORSEL.penalti.tek.ag;
            const x0 = -ax, y0 = -ay;
            ctx.save();
            ctx.globalAlpha = 0.85;
            const d = vurus && vurus.gol ? (t - Z.varis - 30) / 1000 : -1;
            const A = d < 0 || d > 1.3 ? 0 : (RM.matches ? 5 : 11) * Math.exp(-3.4 * d) * Math.cos(19 * d);
            if (!A) { ctx.drawImage(r, X(x0), Y(y0), w * s, h * s); ctx.restore(); return; }
            const m = ZONES[vurus.top], N = 16, M = 9, S2 = 2 * 36 * 36;
            const P = (i, j) => {
                const u = i / N, v = j / M, x = x0 + u * w, y = y0 + v * h, dx = x - m.tx, dy = y - m.ty;
                const e = A * Math.exp(-(dx * dx + dy * dy) / S2) * Math.min(1, v * 5) * Math.min(1, (1 - v) * 7) * Math.min(1, u * 10, (1 - u) * 10);
                return [X(x + dx / 30 * e), Y(y + dy / 30 * e - 0.45 * e)];
            };
            for (let j = 0; j < M; j++) {
                for (let i = 0; i < N; i++) {
                    const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), cw = rw / N, ch = rh / M;
                    ctx.setTransform(oran * (b[0] - a[0]) / cw, oran * (b[1] - a[1]) / cw, oran * (c[0] - a[0]) / ch, oran * (c[1] - a[1]) / ch, oran * a[0], oran * a[1]);
                    const px = i < N - 1 ? 1 : 0, py = j < M - 1 ? 1 : 0;
                    ctx.drawImage(r, i * cw, j * ch, cw + px, ch + py, 0, 0, cw + px, ch + py);
                }
            }
            ctx.restore();
        }

        // Kalenin içi hafif gölgeli: kalabalığın önünde ağ, kaleci ve halkalar seçilir
        function kaleIciCiz() {
            const g = ctx.createLinearGradient(0, Y(44), 0, Y(190));
            g.addColorStop(0, 'rgba(18,58,84,0.34)'); g.addColorStop(0.75, 'rgba(18,58,84,0.40)'); g.addColorStop(1, 'rgba(18,58,84,0.10)');
            ctx.fillStyle = g;
            ctx.beginPath();
            for (const [x, y] of [[44, 45], [356, 45], [341, 188], [59, 188]]) ctx.lineTo(X(x), Y(y));
            ctx.closePath(); ctx.fill();
        }

        function seyirciCiz(ms) {
            ctx.save();
            ctx.beginPath(); ctx.rect(0, 0, W, Y(PERDE)); ctx.clip();
            const T = ms / 1000;
            for (const p of SEYIRCI) {
                let kare = 0, dy = 0;
                if (!RM.matches) {
                    if (tezahurat > 0.02) {
                        const f = Math.abs(Math.sin(T * 6.4 * p.hiz + p.faz));
                        dy = -f * 9 * Math.min(1, tezahurat); kare = f > 0.25 ? 1 : 0;
                    } else dy = 0.9 * Math.sin(T * 1.7 * p.hiz + p.faz);
                } else if (tezahurat > 0.02) kare = 1;
                ciz(`s_${p.kim}_${kare}`, p.x, p.y + dy, p.k);
            }
            ctx.restore();
        }

        // ---------------------------------------------------------------- kaleci
        // Döndürdüğü: elin sahnedeki yeri (kurtarışta top oraya yapışır)
        function kaleciYeri(t) {
            const b = vurus.kal, z = ZONES[b], [ad, yatik] = DALIS[b], sol = b % 3 === 0, yon = sol ? -1 : 1;
            const q = kis((t - Z.sicra) / (Z.uzan - Z.sicra), 0, 1), p = cikis(q);
            const bas = { x: 200, y: ZEMIN - (ad === 'kucak' ? 7 : EL_BOYU) * KALECI_K };
            let x = ara(bas.x, z.tx, p), y = ara(bas.y, z.ty, p) - 8 * Math.sin(Math.PI * q) * (ad === 'kucak' ? 0 : 1);
            let don = -yatik * (1 - p);                                      // başta dik, uzanınca yatık
            if (t > Z.dus) {                                                 // yere iniş
                const u = kis((t - Z.dus) / (Z.yer - Z.dus), 0, 1), d = u * u;
                y = ara(y, yatik ? ZEMIN - 13 : bas.y, d);
                x += yon * 6 * u * (yatik ? 1 : 0);
                don += (yatik ? (82 - yatik) : 0) * d;
            }
            return { ad, x, y, don: don * yon * Math.PI / 180, sol };
        }
        function kaleciCiz(t, ms) {
            const on = `k_${kaleci}_`;
            if (!vurus) {
                const u = kis((ms - hazirMs) / 260, 0, 1), x = ara(oncekiX, 200, cikis(u));
                const i = RM.matches ? 0 : Math.floor(ms / 130) % 6;
                golge(x, ZEMIN + 1, 26, 0.34);
                ciz(on + 'dur_' + i, x, ZEMIN, KALECI_K);
                return null;
            }
            if (t < Z.sicra) {                                               // çömelip hazırlanır
                const u = t / Z.sicra;
                golge(200, ZEMIN + 1, 26, 0.34);
                if (t < 70) ciz(on + 'dur_0', 200, ZEMIN, KALECI_K);
                else ciz(on + 'cok', 200 + 1.8 * KALECI_K, ZEMIN - 2 * KALECI_K, KALECI_K, { ex: 1 + 0.03 * u, ey: 1 - 0.05 * u });
                return null;
            }
            if (t < Z.tepki) {
                const k = kaleciYeri(t), yukari = kis((ZEMIN - k.y) / 140, 0, 1);
                golge(ara(k.x, 200, k.sol || vurus.kal % 3 === 2 ? 0.22 : 0), ZEMIN + 1, 30 - 6 * yukari, 0.34 - 0.18 * yukari);
                ciz(on + k.ad, k.x, k.y, KALECI_K, { don: k.don, aynala: k.sol });
                return k;
            }
            const z = ZONES[vurus.kal], x = vurus.kal % 3 === 1 ? 200 : ara(z.tx, 200, 0.22);
            const v = t - Z.tepki, b = kis(v / 130, 0, 1), i = Math.floor(v / 115);
            oncekiX = x;
            golge(x, ZEMIN + 1, 27, 0.34);
            const bic = { ex: 1.10 - 0.10 * b, ey: 0.88 + 0.12 * b };
            if (vurus.gol) { ciz(on + 'uzgun_' + (RM.matches ? 0 : Math.floor(v / 420) % 2), x, ZEMIN, KALECI_K, bic); return null; }
            const kare = RM.matches ? 0 : i % 4;
            ciz(on + 'sevinc_' + kare, x, ZEMIN, KALECI_K, bic);
            return { x: x + 2.7 * KALECI_K, y: ZEMIN - ([11, 15.8, 11, 10][kare] + 3) * KALECI_K };
        }

        // ---------------------------------------------------------------- top
        function topYeri(t, el) {
            if (!vurus) return { x: TOP.x, y: TOP.y, k: TOP.k * kis((performance.now() - hazirMs) / 180, 0, 1), i: 0, yer: TOP.y + 15, on: true };
            const z = ZONES[vurus.top];
            if (t < Z.ayak) return { x: TOP.x, y: TOP.y, k: TOP.k, i: 0, yer: TOP.y + 15, on: true };
            const p = kis((t - Z.ayak) / (Z.varis - Z.ayak), 0, 1), e = cikis(p) * 0.55 + p * 0.45;
            const satir = Math.floor(vurus.top / 3), i = Math.floor(e * 21) % 8;
            const uc = { x: ara(TOP.x, z.tx, e), y: ara(TOP.y, z.ty, e) - [6, 14, 20][satir] * Math.sin(Math.PI * p), k: ara(TOP.k, 0.98, e), i, yer: ara(TOP.y + 15, ZEMIN + 2, e), on: true };
            if (p < 1) return uc;
            if (!vurus.gol) return el ? { x: el.x, y: el.y, k: 0.98, i: 5, yer: 0, on: true } : uc;
            // ağa çarptı: birkaç piksel geride kalır, sonra yere düşüp seker
            const d = (t - Z.varis) / 1000, yer = 181, g = 620;
            let kalan = Math.max(0, d - 0.10), sure = Math.sqrt(2 * (yer - z.ty) / g), v = g * sure, y = yer;
            if (kalan < sure) y = z.ty + g * kalan * kalan / 2;
            else {
                kalan -= sure;
                for (let sek = 0; sek < 3; sek++) {
                    v *= 0.45; sure = 2 * v / g;
                    if (kalan < sure) { y = yer - (v * kalan - g * kalan * kalan / 2); break; }
                    kalan -= sure;
                }
            }
            return { x: ara(z.tx, 200, kis(d * 0.10, 0, 0.12)), y, k: 0.9, i: (5 + Math.floor(kis(d, 0, 0.9) * 9)) % 8, yer: yer + 8, on: false };
        }
        function topCiz(b) {
            if (!b || b.k <= 0.02) return;
            if (b.yer) { const yuks = kis((b.yer - b.y) / 130, 0, 1); golge(b.x, b.yer, 13 * b.k * (1 - 0.35 * yuks), 0.42 * (1 - 0.6 * yuks)); }
            ciz('futbol_' + b.i, b.x, b.y, b.k);
        }

        // ---------------------------------------------------------------- vuran
        function vuranCiz(t, ms) {
            const on = `v_${atan}_`;
            let ad, x = VURAN.x, a;
            if (!vurus || t > Z.ayak + 330 && t < Z.sonuc) ad = 'dur_' + (RM.matches ? 0 : Math.floor(ms / 190) % 4);
            else if (t < Z.ayak) { ad = 'ger'; x += 14 * (t / Z.ayak); }
            else if (t < Z.sonuc) { ad = 'vur'; x += 14; } else if (vurus.gol) ad = 'sevinc_' + (RM.matches ? 0 : Math.floor((t - Z.sonuc) / 105) % 4);
            else { ad = 'uzgun'; const b = kis((t - Z.sonuc) / 140, 0, 1); a = { ex: 1.06 - 0.06 * b, ey: 0.92 + 0.08 * b }; }
            if (ad.startsWith('dur') && vurus) x += 14;
            else if (vurus && t >= Z.sonuc) x += 6;
            if (G.resim('vuran_' + atan)) golge(x, VURAN.y + 1, 36, 0.36);
            ciz(on + ad, x, VURAN.y, VURAN.k, a);
        }

        function halkaCiz(ms) {
            const nabiz = RM.matches ? 0 : Math.sin(ms / 420);
            ZONES.forEach((z, i) => {
                const parlak = i === secili || (!kilit && i === uzeri);
                if (kilit && i !== secili) return;
                // Alt orta: halka kalecinin yüzüne binmesin diye ayaklarının önünde, yere yatık durur
                const yer = i === 7;
                ciz('hedef', z.tx, yer ? ZEMIN + 9 : z.ty, (parlak ? 1.0 : 0.74) + 0.03 * nabiz, { alfa: parlak ? 1 : 0.84 + 0.10 * nabiz, ey: yer ? 0.45 : 1 });
            });
        }

        // ---------------------------------------------------------------- döngü
        function kare(ms) {
            istek = 0;
            if (bitti) return;
            if (!tuval.isConnected) { kapat(); return; }
            istek = requestAnimationFrame(kare);
            if (!W || !H) { yerles(); if (!W || !H) return; }
            const gecen = son ? Math.min(100, ms - son) : 16;
            son = ms;
            if (gecen > 30 && gecen < 100) { if (++yavas > 45 && kalite > 0.6) { kalite = 0.6; yavas = 0; yerles(); } } else if (yavas) yavas--;
            const t = vurus ? Math.max(0, ms - vurus.t0) : 0;
            tezahurat = vurus && vurus.gol && t > Z.varis ? 1 : Math.max(0, tezahurat - gecen / 700);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(zemin || zeminHazirla(), 0, 0);
            ctx.setTransform(oran, 0, 0, oran, 0, 0);
            const kay = RM.matches ? 0 : (ms - baslangic) / 1000 * 3.2, gen = W / s + 240;
            for (const [ad, x, y, k] of [['bulut_0', 40, 12, 0.72], ['bulut_1', 330, 22, 0.66], ['bulut_1', -170, 30, 0.6], ['bulut_0', 560, 4, 0.8], ['bulut_1', 150, -70, 0.9], ['bulut_0', 330, -120, 1.0]]) {
                ciz(ad, ((x + kay + 5 * gen + W / s / 2 - 200 + 120) % gen) - W / s / 2 + 200 - 120, y, k, { alfa: 0.92 });
            }
            seyirciCiz(ms);
            kaleIciCiz();
            agCiz(t);
            // Kaleci çizilmeden topun yeri gerekir (ağdaki top kalecinin ardında kalır)
            const once_ = vurus && vurus.gol && t >= Z.varis ? topYeri(t, null) : null;
            if (once_) topCiz(once_);
            G.resim('direk') && cizTek('direk');
            const el = kaleciCiz(t, ms);
            halkaCiz(ms);
            if (!once_) topCiz(topYeri(t, el));
            vuranCiz(t, ms);
        }
        function cizTek(ad) {
            const [, , w, h, ax, ay] = window.OYUN_GORSEL.penalti.tek[ad];
            ctx.drawImage(G.resim(ad), X(-ax), Y(-ay), w * s, h * s);
        }

        // ---------------------------------------------------------------- olaylar
        dugmeler.forEach((b, i) => {
            b.addEventListener('click', () => { if (!kilit && ayar.sec) ayar.sec(i); });
            b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') uzeri = i; });
            b.addEventListener('pointerleave', () => { if (uzeri === i) uzeri = -1; });
            b.addEventListener('focus', () => { if (b.matches(':focus-visible')) uzeri = i; });
            b.addEventListener('blur', () => { if (uzeri === i) uzeri = -1; });
        });
        const olcer = new ResizeObserver(yerles);
        olcer.observe(kap);

        function kilitle(k, sec = -1) {
            kilit = k; secili = sec;
            kap.classList.toggle('kilitli', k);
            dugmeler.forEach((b) => { b.disabled = k; });
        }
        function oyna(topB, kalB, gol) {
            kilitle(true);
            const ms = performance.now();
            vurus = { t0: ms, top: topB, kal: kalB, gol };
        }
        function sifirla(rol) {
            if (rol) {
                atan = rol.atan; kaleci = rol.kaleci;
                G.yukle('kaleci_' + kaleci).catch(() => {}); G.yukle('vuran_' + atan).catch(() => {});
            }
            if (!vurus) oncekiX = 200;
            vurus = null; hazirMs = performance.now();
            yaz('');
            kilitle(false);
        }
        function yaz(metin, tur) {
            msg.textContent = metin;
            msg.className = 'pen-msg' + (metin ? ' goster ' + tur : '');
        }
        function ekran(b) {
            const r = tuval.getBoundingClientRect(), z = ZONES[b];
            return { x: r.left + X(z.tx), y: r.top + Y(z.ty) };
        }
        function kapat() {
            if (bitti) return;
            bitti = true;
            if (istek) cancelAnimationFrame(istek);
            olcer.disconnect();
            zemin = null; tuval.width = tuval.height = 1;      // büyük tuvaller belleği hemen bıraksın
        }

        yerles();
        const ac = () => { zemin = null; hazirMs = performance.now(); kap.classList.add('hazir'); };
        if (ayar.yedek) ['kaleci_top', 'kaleci_zip', 'vuran_top', 'vuran_zip'].forEach((ad) => G.yukle(ad).catch(() => {}));
        G.hazir.then(ac, ac);                                  // resim gelmezse de oyun oynanır (düz renk saha)
        istek = requestAnimationFrame(kare);

        return { oyna, sifirla, kilitle, yaz, ekran, kapat, yerles, gorsel: G, hazir: G.hazir };
    }

    return { ZONES, kur };
})();
