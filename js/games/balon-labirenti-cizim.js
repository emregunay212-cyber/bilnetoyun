/* ============================================
   Balon Labirenti — sahne çizimi ("Bilim Fuarı Masası")
   --------------------------------------------
   Resimler Blender'dan (tools/blender/oyunlar/balon-labirenti.py → js/gorsel/balon-labirenti.js), js/oyun-gorsel.js çizer.
   Resim inmezse her parçanın düz çizimi vardır; oyun yine oynanır.
   Tuvaller alttan üste:
     .bl-arka   bütün oyun alanı, durağan: kareli kâğıt, eskiz, duvar gölgeleri, masa, süsler
     .bl-canvas labirentin 800×500 kutusu (.bl-wrap içinde, odak ve test kancası burada), durağan: duvarlar
     .bl-hareket bütün oyun alanı, her kare: rüzgâr, kapaklar, balonlar, fırlatıcı, izler, top, konfeti
     .bl-yastik yalnız dik telefon: parmağın çektiği büyük fırlatıcı ve açıölçer
   Üç düzen (yerlesim): yan = iki kenarda sütun · ust = üstte gösterge satırı · dik = üstte satır, altta nişan yastığı.
   Bu dosyada oyun kuralı yok; kurallar balon-labirenti-kural.js ve balon-labirenti.js'te.
   ============================================ */
/* global OyunGorsel */
'use strict';

window.BalonSahne = (() => {
    const W = 800, H = 500, MASA = 44, PI2 = Math.PI * 2;
    const CEKME = 140;                                  // fizikteki CEKME_MAX
    const TOP_K = 0.88;                                 // resimdeki top çarpışma dairesinden %30 büyük
    const MUREKKEP = '#22384A', VURGU = '#E5533D';
    // zemin/zemin2/delik: kâğıdın arkasındaki delikli pano · duvar: resim yoksa düz renk ve arayüzdeki bölüm rengi
    const BOLUM = [
        { duvar: '#C98B4F', koyu: '#7A4A1C', zemin: '#F0D3AE', zemin2: '#E3BA88', delik: 'rgba(122,74,28,.34)', sus: ['s_kalemlik', 's_koli'] },
        { duvar: '#F2B632', koyu: '#8A5200', zemin: '#FFE9A6', zemin2: '#F8CF63', delik: 'rgba(138,82,0,.32)', sus: ['s_beher', 's_kalemlik'] },
        { duvar: '#E5533D', koyu: '#8E1F14', zemin: '#FAC4B7', zemin2: '#EE9886', delik: 'rgba(142,31,20,.3)', sus: ['s_kitap', 's_beher'] },
        { duvar: '#4B57C8', koyu: '#262F8C', zemin: '#C6CCF6', zemin2: '#9BA5E6', delik: 'rgba(38,47,140,.32)', sus: ['s_tren', 's_kitap'] },
        { duvar: '#2E9E76', koyu: '#0F5B40', zemin: '#B9E7D5', zemin2: '#83CBAE', delik: 'rgba(15,91,64,.32)', sus: ['s_gul', 's_koli'] },
        { duvar: '#8A4FC4', koyu: '#4C1F85', zemin: '#DDC5F4', zemin2: '#B78EE0', delik: 'rgba(76,31,133,.3)', sus: ['s_lamba', 's_tren'] },
    ];
    const BALON = ['#FF5E7E', '#FFB547', '#58C86B', '#4FA8F5', '#B27BF0'];
    const kis = (v, a, b) => (v < a ? a : v > b ? b : v);
    const rasgele = (a, b) => a + Math.random() * (b - a);
    const INMEDI = {};                                  // resim dosyası → inemediği an (bölüm değişince de hatırlanır)

    // ---- Yerleşim (saf: motor testi de çağırır). w×h oyun alanı, kutu: dik telefonda görünecek x aralığı ----
    function yerlesim(w, h, kutu) {
        if (h > w * 1.05) {
            const hud = w < 350 ? 52 : 58, en = kutu.x1 - kutu.x0;
            const s = Math.min(w / en, (h - hud - 34 - Math.max(200, h * 0.36)) / (H + 26));
            // Yastık yeterince büyüyünce kalan boy sahnenin üstüne "gökyüzü" olur: yüksek atışlar görünür, yazı orada durur
            // Küçük telefonda da en az 34 px: iki satırlık ipucu labirentin tavanına binmesin
            const gok = kis(h - hud - (H + 26) * s - Math.min(w - 40, 320), 34, 170);
            const oy = hud + gok, ust = oy + H * s, y = Math.round(ust + 26 * s), r = Math.min(w / 2 - 14, (h - y) / 2 - 10, 190);
            return {
                duzen: 'dik', w, h, s, x0: kutu.x0, ox: (w - en * s) / 2, oy, masaY: ust, ustY: hud,
                sahne: { x: (w - en * s) / 2, y: oy, w: en * s, h: H * s },
                yastik: { x: 0, y, w, h: h - y, cx: w / 2, cy: (h - y) / 2 + 2, r, olcek: (r - 16) / CEKME },
            };
        }
        const tam = h / (H + MASA), kenar = (w - W * tam) / 2, yan = kenar >= (h < 420 ? 78 : 118);
        const hud = yan ? 0 : 60, s = yan ? tam : Math.min(w / W, (h - hud) / (H + MASA)), ox = (w - W * s) / 2;
        return { duzen: yan ? 'yan' : 'ust', w, h, s, x0: 0, ox, oy: hud, ustY: hud, masaY: hud + H * s, sahne: { x: ox, y: hud, w: W * s, h: H * s }, yastik: null };
    }

    // ---- Nişan yastığının açı yazıları (saf). r: yastığın yarıçapı · olc: yazı → genişlik (px). Çentiklerin içinde kalır ----
    // Alt yarı kutudaki dille: "aşağı 90°"; yanlardakilere yalnız sayı sığar
    function yastikYazilari(r, olc) {
        return [0, 45, 90, 135, 180, 225, 270, 315].map((aci) => {
            const yazi = aci === 270 ? 'aşağı 90°' : (aci <= 180 ? aci : 360 - aci) + '°', g = olc(yazi), a = -aci * Math.PI / 180, kos = Math.cos(a), sin = Math.sin(a);
            const u = r - 20 - Math.min(Math.abs(g / 2 / (kos || 1e-9)), Math.abs(8 / (sin || 1e-9)));
            return { aci, yazi, g, x: kos * u, y: sin * u };
        });
    }

    // t: { kok, wrap, arka, duvar, hareket, yastik } · K: kurallar · F: fizik
    function ac(t, F, K) {
        const G = window.OyunGorsel && (window.OYUN_GORSEL || {})['balon-labirenti'] ? OyunGorsel.ac('balon-labirenti', { once: [] }) : null;        // sayfaları kur() ister
        const tablo = G ? window.OYUN_GORSEL['balon-labirenti'] : null;
        const A = t.arka.getContext('2d'), D = t.duvar.getContext('2d'), C = t.hareket.getContext('2d'), Y = t.yastik.getContext('2d');
        let g = null, dpr = 1, lab = null, bolum = 1, kapandi = false, dogum = 0;
        let parca = [], iz = [], onceki = [], carpmalar = [], ezik = null, yastikAnahtar = '';

        // İnemeyen dosya 4 saniye sonra yeniden istenir (labirent ve bölüm değişse de); o arada düz çizimle oynanır
        const dinlen = (s) => Date.now() - INMEDI[s] < 4000, soruldu = {};
        const yukle = (s) => (dinlen(s) ? Promise.reject(new Error('az önce inmedi: ' + s)) : G.yukle(s).catch((e) => { INMEDI[s] = Date.now(); throw e; }));
        const ciz = (c, ad, x, y, k, a) => {
            if (!G || !G.var(ad)) return false;
            const s = tablo.kare[ad][0];
            if (G.resim(s)) return G.ciz(c, ad, x, y, k, a);
            if (!(Date.now() < soruldu[s])) { soruldu[s] = Date.now() + 500; yukle(s).catch(() => {}); }        // her karede sorulur
            return false;
        };
        const tek = (c, ad, x, y, k) => {
            const r = G && G.resim(ad), o = r && tablo.tek[ad];
            if (!r) return false;
            c.drawImage(r, x - o[4] * k, y - o[5] * k, o[2] * k, o[3] * k);
            return true;
        };
        const kutuYol = (c, x, y, w, h, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); };

        // ── Boyut ──
        function boyutla() {
            if (kapandi || !lab) return;
            const w = t.kok.clientWidth, h = t.kok.clientHeight;
            if (!w || !h) return;
            g = yerlesim(w, h, K.kameraKutusu(lab));
            dpr = Math.min(2, window.devicePixelRatio || 1);
            t.kok.dataset.duzen = g.duzen;
            t.kok.classList.toggle('is-dar', g.duzen === 'dik' ? w < 385 : g.duzen === 'yan' && g.sahne.x < 128);   // yazılar sığmaz: yalnız simge ve sayı
            const yer = (el, x, y, en, boy) => { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = en + 'px'; el.style.height = boy + 'px'; };
            const tuval = (c, en, boy) => { const a = Math.round(en * dpr), b = Math.round(boy * dpr); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } };
            yer(t.wrap, g.sahne.x, g.sahne.y, g.sahne.w, g.sahne.h);
            tuval(t.duvar, g.sahne.w, g.sahne.h);
            tuval(t.arka, w, h); tuval(t.hareket, w, h);
            t.yastik.hidden = !g.yastik;
            if (g.yastik) { yer(t.yastik, 0, g.yastik.y, g.yastik.w, g.yastik.h); tuval(t.yastik, g.yastik.w, g.yastik.h); }
            for (const [ad, v] of [['--sahne-x', g.sahne.x], ['--sahne-y', g.ustY], ['--sahne-w', g.sahne.w], ['--sahne-h', g.sahne.h], ['--kenar', g.sahne.x]]) t.kok.style.setProperty(ad, Math.round(v) + 'px');
            yastikAnahtar = '';
            duragan();
        }

        // ── Durağan katman ──
        function duragan() {
            if (!g || !lab) return;
            const b = BOLUM[bolum - 1], w = g.w, h = g.h, s = g.s, X = (x) => g.ox + (x - g.x0) * s, YY = (y) => g.oy + y * s;
            A.setTransform(dpr, 0, 0, dpr, 0, 0);
            // Pano: bölüm renginde delikli tahta
            const pan = A.createLinearGradient(0, 0, 0, h);
            pan.addColorStop(0, b.zemin); pan.addColorStop(1, b.zemin2);
            A.fillStyle = pan;
            A.fillRect(0, 0, w, h);
            const ara = kis(24 * s, 15, 30), del = ara * 0.13;
            for (const [renk, kay] of [['rgba(255,255,255,.4)', del * 0.7], [b.delik, 0]]) {
                A.fillStyle = renk;
                A.beginPath();
                for (let y = ara * 0.6; y < g.masaY; y += ara) for (let x = (w / 2) % ara; x < w; x += ara) { A.moveTo(x + del, y + kay); A.arc(x, y + kay, del, 0, PI2); }
                A.fill();
            }
            // Kareli kâğıt: sahnenin boyunda, bantla tutturulmuş; altı masanın arkasına iner
            const dar = g.duzen === 'dik', pay = dar ? 0 : Math.max(8, g.sahne.x - 12), alt = g.masaY + 6, kagitUst = g.ustY + (g.duzen === 'yan' ? 9 : dar ? 2 : 4);
            A.save();
            A.shadowColor = 'rgba(34,56,74,.34)'; A.shadowBlur = 14 * dpr; A.shadowOffsetY = 3 * dpr;
            A.fillStyle = '#F4F8FB';
            A.fillRect(pay, kagitUst, w - pay * 2, alt - kagitUst);
            A.restore();
            A.save();
            A.beginPath(); A.rect(pay, kagitUst, w - pay * 2, alt - kagitUst); A.clip();
            const adim = 20 * s, kalin = 5;
            for (let i = Math.ceil((pay - X(0)) / adim); X(i * 20) < w - pay; i++) {
                A.fillStyle = i % kalin ? 'rgba(164,208,216,.42)' : 'rgba(128,186,198,.62)';
                A.fillRect(Math.round(X(i * 20)), kagitUst, 1, alt);
            }
            for (let i = Math.ceil((kagitUst - YY(0)) / adim); YY(i * 20) < alt; i++) {
                A.fillStyle = i % kalin ? 'rgba(164,208,216,.42)' : 'rgba(128,186,198,.62)';
                A.fillRect(pay, Math.round(YY(i * 20)), w, 1);
            }
            const e = K.eskizYeri(lab);
            if (e) { A.globalAlpha = 0.4; tek(A, 'eskiz_' + bolum, X(e.x), YY(e.y), e.k * s); A.globalAlpha = 1; }
            A.restore();
            if (!dar) for (const [x, y, a] of [[pay + 7, kagitUst + 7, -0.7], [w - pay - 7, kagitUst + 7, 0.7]]) {
                A.save(); A.translate(x, y); A.rotate(a);
                A.shadowColor = 'rgba(34,56,74,.25)'; A.shadowBlur = 4 * dpr; A.shadowOffsetY = 1.5 * dpr;
                A.fillStyle = '#FFE9A8'; A.fillRect(-32, -10, 64, 20);
                A.restore();
            }
            // Duvar gölgeleri: hepsi birden, birbirlerinin üstüne düşmesin
            A.save();
            A.shadowColor = 'rgba(34,56,74,.34)'; A.shadowBlur = 9 * s * dpr; A.shadowOffsetX = 3 * s * dpr; A.shadowOffsetY = 6 * s * dpr;
            A.fillStyle = b.koyu;
            for (const d of lab.duvarlar) { kutuYol(A, X(d.x) + 1, YY(d.y) + 1, d.w * s - 2, d.h * s - 2, 3 * s); A.fill(); }
            A.restore();
            masaCiz(b, w, h, s);
            // Duvarlar
            D.setTransform(dpr * s, 0, 0, dpr * s, -g.x0 * dpr * s, 0);
            D.clearRect(0, 0, W, H);
            for (const d of lab.duvarlar) duvarCiz(D, d);
        }

        function masaCiz(b, w, h, s) {
            const y = g.masaY;
            if (g.duzen === 'dik') {                    // masanın üstü yukarıdan: nişan yastığı burada durur
                const gr = A.createLinearGradient(0, y, 0, h);
                gr.addColorStop(0, '#F3DAB4'); gr.addColorStop(0.08, '#E7C9A0'); gr.addColorStop(1, '#D9B384');
                A.save();
                A.shadowColor = 'rgba(80,48,16,.4)'; A.shadowBlur = 8 * dpr; A.shadowOffsetY = -2 * dpr;
                A.fillStyle = gr; A.fillRect(0, y, w, h - y);
                A.restore();
                A.fillStyle = 'rgba(255,255,255,.55)'; A.fillRect(0, y, w, 2);
                A.fillStyle = 'rgba(150,98,44,.16)';          // tahta damarı
                for (let i = 1, yy = y + 16; yy < h; i++, yy += 13 + (i * 7) % 11) A.fillRect((i * 97) % 60 - 30, yy, w * (0.4 + (i * 37 % 60) / 100), 1.4), A.fillRect(w * 0.55 + (i * 53) % 90, yy + 5, w, 1.2);
                return;
            }
            const k = kis((h - y) / 76, 0.42, 1.3), en = 1536 * k;
            A.save();
            A.shadowColor = 'rgba(80,48,16,.35)'; A.shadowBlur = 10 * dpr; A.shadowOffsetY = -3 * dpr;
            A.fillStyle = '#E7C9A0'; A.fillRect(0, y, w, h - y);
            A.restore();
            for (let i = 0, x = w / 2 - en / 2 - Math.ceil((w / 2 - en / 2) / en) * en; x < w; i++, x += en) {
                A.save();
                A.translate(x + en / 2, y + 22 * k);
                if (i % 2) A.scale(-1, 1);
                tek(A, 'masa', 0, 0, k);
                A.restore();
            }
            if (g.duzen !== 'yan') return;
            b.sus.forEach((ad, i) => {                  // kenarlardaki eşyalar: gösterge sütununun altında
                const o = tablo && tablo.tek[ad];
                if (!o || !G.resim(ad)) return;         // resmi inmeyen eşyanın gölgesi de çizilmesin
                const kk = Math.min(1.12 * s, g.sahne.x * 0.84 / o[2]), x = i ? w - g.sahne.x * 0.5 : g.sahne.x * 0.5;
                const gr = A.createRadialGradient(x, y + 12 * k, 2, x, y + 12 * k, o[2] * kk * 0.52);
                gr.addColorStop(0, 'rgba(70,40,12,.42)'); gr.addColorStop(1, 'rgba(70,40,12,0)');
                A.save(); A.translate(0, (y + 12 * k) * 0.78); A.scale(1, 0.22); A.fillStyle = gr;
                A.fillRect(x - o[2] * kk, y + 12 * k - o[2] * kk, o[2] * kk * 2, o[2] * kk * 2); A.restore();
                tek(A, ad, x, y + 13 * k, kk);
            });
        }

        // Duvar parçası → dilimler: 24 px uçlar sabit, orta desen birimine göre döşenir
        const BIRIM = [24, 24, 48, 48, 24, 0];
        function dilim(c, ad, kare) {                    // kare: [kaynak x, y, w, h, hedef x, y, w, h] (resmin kutu koordinatları)
            const p = tablo.kare[ad], r = G.resim(p[0]);
            if (!r) return false;
            // Resmin kırpılmış sınırına oturt: dışı komşu parçaya ait
            const q = p[3] / p[7], ex = kare[6] / kare[2], ey = kare[7] / kare[3];
            const x0 = Math.max(kare[0], p[5]), y0 = Math.max(kare[1], p[6]), x1 = Math.min(kare[0] + kare[2], p[5] + p[7]), y1 = Math.min(kare[1] + kare[3], p[6] + p[8]);
            if (x1 <= x0 || y1 <= y0) return true;
            c.drawImage(r, p[1] + (x0 - p[5]) * q, p[2] + (y0 - p[6]) * q, (x1 - x0) * q, (y1 - y0) * q, kare[4] + (x0 - kare[0]) * ex, kare[5] + (y0 - kare[1]) * ey, (x1 - x0) * ex, (y1 - y0) * ey);
            return true;
        }
        function duvarCiz(c, d) {
            const b = BOLUM[bolum - 1];
            if (!G || !tablo.kare['y' + bolum] || !G.resim('duvar' + bolum)) {
                c.fillStyle = b.koyu; kutuYol(c, d.x, d.y, d.w, d.h, 5); c.fill();
                c.fillStyle = b.duvar; kutuYol(c, d.x + 1.5, d.y + 1.5, d.w - 3, d.h - 4, 4); c.fill();
                return;
            }
            if (d.w <= 24 && d.h <= 24 && ciz(c, 'civi', d.x, d.y, d.w / 20)) return;
            const yatay = d.w >= d.h, uzun = Math.max(d.w, d.h), ince = Math.min(d.w, d.h);
            if (ince > 26 || uzun <= 40) return blokCiz(c, d);
            // Çerçeve payı: resim kutudan her yana 4 px taşar (gölge kenarı, pah)
            const ad = (yatay ? 'y' : 'd') + bolum, o = 4, kk = ince / 24;
            const koy = (a0, al, b0, bl, on, son) => {
                const ka = a0 - (on ? o : 0), kl = al + (on ? o : 0) + (son ? o : 0), oran = bl / al;
                const ha = b0 - (on ? o * kk : 0), hl = al === 0 ? 0 : al * oran + (on ? o * kk : 0) + (son ? o * kk : 0);
                if (yatay) dilim(c, ad, [ka, -o, kl, 24 + 2 * o, d.x + ha, d.y - o * kk, hl, (24 + 2 * o) * kk]);
                else dilim(c, ad, [-o, ka, 24 + 2 * o, kl, d.x - o * kk, d.y + ha, (24 + 2 * o) * kk, hl]);
            };
            const uc = Math.min(24 * kk, uzun / 2), orta = uzun - 2 * uc, birim = BIRIM[bolum - 1];
            if (orta > 0.5) {
                const kaynak = birim ? Math.max(birim, Math.round(orta / kk / birim) * birim) : 144, oran = orta / kaynak;
                for (let a = 0; a < kaynak; a += 144) {
                    const al = Math.min(144, kaynak - a);
                    koy(24, al, uc + a * oran, al * oran + (a + al < kaynak ? 0.3 : 0), false, false);
                }
            }
            koy(0, 24, 0, uc + 0.3, true, false);
            koy(168, 24, uzun - uc, uc, false, true);
        }
        function blokCiz(c, d) {
            const ad = 'b' + bolum, o = 4;
            if (d.w <= 40 && d.h <= 40) { dilim(c, ad, [-o, -o, 80, 80, d.x - o * d.w / 72, d.y - o * d.h / 72, d.w * 80 / 72, d.h * 80 / 72]); return; }
            // Büyük kutu: bant ortada kendi kalınlığında, iki yanındaki düz yüz uzar
            const kes = (L) => { const y = (L - 16 - 48) / 2; return y > 4 ? [[-o, 24 + o, -o, 24 + o], [24, 4, 24, y], [28, 16, 24 + y, 16], [44, 4, 40 + y, y], [48, 24 + o, 40 + 2 * y, 24 + o]] : [[-o, 72 + 2 * o, -o, L + 2 * o]]; };
            const dik = [[-o, 24 + o, -o, 24 + o], [24, 24, 24, d.h - 48], [48, 24 + o, d.h - 24, 24 + o]];
            for (const [sy, sh, hy, hh] of dik) for (const [sx, sw, hx, hw] of kes(d.w)) dilim(c, ad, [sx, sy, sw, sh, d.x + hx, d.y + hy, hw + (hx + hw < d.w ? 0.3 : 0), hh + (hy + hh < d.h ? 0.3 : 0)]);
        }

        // ── Labirent değişti ──
        function kur(m, zaman) {
            lab = m; bolum = m.bolum; dogum = zaman;
            parca = []; iz = []; onceki = []; carpmalar = []; ezik = null;
            boyutla();
            if (!G) return Promise.resolve();
            const gerek = ['duvar' + bolum, 'masa', 'oyun'];
            const susler = ['eskiz_' + bolum].concat(BOLUM[bolum - 1].sus);
            const ciz2 = () => { if (!kapandi && lab.bolum === m.bolum) duragan(); };
            susler.forEach((ad) => yukle(ad).then(ciz2, () => {}));
            return Promise.all(gerek.map(yukle)).then(ciz2, ciz2);
        }

        // ── Olaylar ──
        function patla(x, y, i, az) {
            parca.push({ tur: 'pat', x, y, t: 0, omur: 0.2 });
            for (let n = 0; n < (az ? 5 : 13); n++) {
                const a = n / 13 * PI2 + i, v = rasgele(90, 260);
                parca.push({ tur: 'kagit', ad: 'konfeti_' + (n % 6), renk: BALON[(i + n) % 5], x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 110, don: a, w: rasgele(-9, 9), k: rasgele(0.8, 1.25), t: 0, omur: rasgele(0.7, 1.15) });
            }
        }
        function kutla(az) {
            if (az || !g) return;
            for (let n = 0; n < 46; n++) parca.push({ tur: 'kagit', ad: 'konfeti_' + (n % 6), renk: BALON[n % 5], x: g.x0 + rasgele(0.04, 0.96) * g.sahne.w / g.s, y: rasgele(-150, -10), vx: rasgele(-30, 30), vy: rasgele(90, 210), don: rasgele(0, 6), w: rasgele(-7, 7), k: rasgele(0.95, 1.5), t: 0, omur: rasgele(1.3, 2.1), yagmur: true });
        }
        function carp(x, y, nx, ny, siddet, az) {
            carpmalar.push([x - nx * 12, y - ny * 12]);
            if (carpmalar.length > 14) carpmalar.shift();
            if (siddet < 120 || az) return;
            ezik = { nx, ny, t: 0, k: Math.min(0.3, siddet / 2400) };
            for (let n = 0; n < Math.min(6, siddet / 90); n++) {
                const a = Math.atan2(ny, nx) + rasgele(-1.2, 1.2), v = rasgele(30, 90);
                parca.push({ tur: 'toz', x: x - nx * 11, y: y - ny * 11, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rasgele(2, 4), t: 0, omur: rasgele(0.22, 0.4) });
            }
        }
        function izEkle(x, y) {
            const p = iz[iz.length - 1];
            if (!p || Math.hypot(p[0] - x, p[1] - y) > 13) iz.push([x, y]);
        }
        function izKapat(sakla) { if (sakla) onceki = iz; iz = []; carpmalar = []; ezik = null; }

        function ilerlet(dt) {
            for (let i = parca.length - 1; i >= 0; i--) {
                const p = parca[i];
                p.t += dt;
                if (p.t >= p.omur) { parca.splice(i, 1); continue; }
                if (p.tur === 'kagit') {
                    p.vy += (p.yagmur ? 60 : 420) * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - (p.yagmur ? 0.5 : 1.8) * dt; p.don += p.w * dt;
                }
                if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; }
            }
            if (ezik) { ezik.t += dt; if (ezik.t > 0.16) ezik = null; }
        }

        // ── Hareketli katman ──
        // d: { durum, t, az, top:{x,y,don,yuz,k}|null, zaman (labirent saati), patladi[], cekis:{dx,dy}|null, atis, onizleme, ipucu:{yol,kademe,alfa}|null, el:{x,y,alfa,bas}|null, yay }
        function kareCiz(d) {
            if (!g || !lab) return;
            const s = g.s;
            C.setTransform(dpr, 0, 0, dpr, 0, 0);
            C.clearRect(0, 0, g.w, g.h);
            C.setTransform(dpr * s, 0, 0, dpr * s, dpr * (g.ox - g.x0 * s), dpr * g.oy);
            C.save();                                   // masanın hizasından aşağısı görünmez: düşen top masanın arkasına iner
            C.beginPath(); C.rect(g.x0 - g.ox / s, -g.oy / s, g.w / s, g.oy / s + H + 1); C.clip();
            havaCiz(d); kapakCiz(d);
            noktalar(onceki, 'rgba(34,56,74,.26)', 2.1);
            if (d.ipucu) ipucuCiz(d.ipucu);
            balonCiz(d);
            firlaticiAlt(d);
            noktalar(iz, BOLUM[bolum - 1].koyu, 2.7);
            C.strokeStyle = BOLUM[bolum - 1].koyu; C.lineWidth = 1.6;
            for (const [x, y] of carpmalar) { C.beginPath(); C.arc(x, y, 5, 0, PI2); C.stroke(); }
            if (d.onizleme) onizlemeCiz(d.onizleme);
            firlaticiUst(C, d, lab.baslangic.x, lab.baslangic.y, 1, 1);
            if (d.top) {
                topCiz(C, d.top.x, d.top.y, TOP_K * (d.top.k === undefined ? 1 : d.top.k) * (g.duzen === 'dik' ? 1.25 : 1), d.top);
                if (d.top.y < (g.ustY - g.oy) / s - 8) okYukari(d.top);
            }
            for (const p of parca) if (p.tur !== 'kagit') parcaCiz(p);
            C.restore();
            for (const p of parca) if (p.tur === 'kagit') parcaCiz(p);
            if (d.el && g.duzen !== 'dik') elCiz(C, d.el, 1 / Math.max(0.8, s) * 1.05, lab.baslangic.x, lab.baslangic.y, 1);
            if (g.yastik) yastikCiz(d);
        }

        function noktalar(yol, renk, r) {
            C.fillStyle = renk;
            C.beginPath();
            for (const [x, y] of yol) { C.moveTo(x + r, y); C.arc(x, y, r, 0, PI2); }
            C.fill();
        }
        function onizlemeCiz(yol) {
            for (let i = 1; i < yol.length; i++) {
                const k = 1 - i / yol.length, r = 2.6 + 2.6 * k;
                C.globalAlpha = 0.35 + 0.65 * k;
                C.fillStyle = '#fff'; C.beginPath(); C.arc(yol[i][0], yol[i][1], r + 1.6, 0, PI2); C.fill();
                C.fillStyle = VURGU; C.beginPath(); C.arc(yol[i][0], yol[i][1], r, 0, PI2); C.fill();
            }
            C.globalAlpha = 1;
        }
        function ipucuCiz(p) {
            C.save();
            C.globalAlpha = p.alfa; C.lineCap = C.lineJoin = 'round';
            C.beginPath();
            p.yol.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y)));
            C.setLineDash([1, 12]);
            C.strokeStyle = '#fff'; C.lineWidth = 10; C.stroke();
            C.strokeStyle = '#1E8E4E'; C.lineWidth = 6; C.stroke();
            C.setLineDash([]);
            const n = p.yol.length, [x, y] = p.yol[n - 1], [px, py] = p.yol[Math.max(0, n - 2)], a = Math.atan2(y - py, x - px);
            C.translate(x, y); C.rotate(a);
            C.beginPath(); C.moveTo(15, 0); C.lineTo(-3, -9); C.lineTo(-3, 9); C.closePath();
            C.lineWidth = 5; C.strokeStyle = '#fff'; C.stroke(); C.fillStyle = '#1E8E4E'; C.fill();
            C.restore();
        }

        function havaCiz(d) {
            for (const z of lab.hava || []) {
                const alt = z.y + z.h, gr = C.createLinearGradient(0, alt, 0, z.y), n = Math.max(2, Math.round(z.w / 30));
                gr.addColorStop(0, 'rgba(255,150,60,.42)'); gr.addColorStop(0.7, 'rgba(255,186,90,.18)'); gr.addColorStop(1, 'rgba(255,200,110,.03)');
                C.fillStyle = gr; C.fillRect(z.x, z.y, z.w, z.h);
                C.save();
                C.beginPath(); C.rect(z.x, z.y - 14, z.w, z.h + 14); C.clip();
                for (let i = 0; i < n * 3; i++) {
                    const u = ((d.az ? 0.2 : d.t * (0.34 + z.guc * 0.12)) + i * 0.381) % 1, y = alt - u * z.h;
                    const x = z.x + ((i % n) + 0.5) * z.w / n + (d.az ? 0 : Math.sin(d.t * 3 + i * 2 + u * 7) * 5), alfa = Math.min(1, u * 5, (1 - u) * 3.2) * 0.85;
                    if (!ciz(C, 'kurdele_' + (i % 3), x, y, 0.86, { alfa, aynala: i % 2 === 1 })) {
                        C.globalAlpha = alfa; C.strokeStyle = '#F08A2C'; C.lineWidth = 3; C.beginPath(); C.moveTo(x, y + 14); C.quadraticCurveTo(x + 7, y, x, y - 14); C.stroke(); C.globalAlpha = 1;
                    }
                }
                C.restore();
                const k = Math.min(1.15, z.w / 82), y = Math.min(alt, H - 27 * k);      // geniş sütunda yalnız enine büyür: duvarın altından taşmasın
                if (!ciz(C, 'pervane_' + (d.az ? 0 : Math.floor(d.t * 16) % 4), z.x + z.w / 2, y, 1, { ex: k, ey: Math.min(k, 1) })) { C.fillStyle = '#54708A'; C.fillRect(z.x + 2, y, z.w - 4, 22); }
            }
        }

        function kapakCiz(d) {
            for (const p of lab.hareketli || []) {
                const cx = p.w / 2, cy = p.h / 2, ax = p.x + cx, ay = p.y + cy, bx = p.hedef.x + cx, by = p.hedef.y + cy;
                C.lineCap = 'round';
                C.strokeStyle = 'rgba(34,56,74,.55)'; C.lineWidth = 7; C.beginPath(); C.moveTo(ax, ay); C.lineTo(bx, by); C.stroke();
                C.strokeStyle = '#C9D6DF'; C.lineWidth = 3.4; C.beginPath(); C.moveTo(ax, ay); C.lineTo(bx, by); C.stroke();
                for (const [x, y] of [[ax, ay], [bx, by]]) { C.fillStyle = '#54708A'; C.beginPath(); C.arc(x, y, 6, 0, PI2); C.fill(); C.fillStyle = '#E6EEF3'; C.beginPath(); C.arc(x, y, 2.6, 0, PI2); C.fill(); }
                // Durağı soluk göster: kapağın nereye kayacağı atıştan önce belli olsun
                C.globalAlpha = 0.24; C.fillStyle = '#F07A36'; kutuYol(C, p.hedef.x, p.hedef.y, p.w, p.h, 5); C.fill(); C.globalAlpha = 1;
                const q = F.platformAt(p, d.zaman);
                if (!ciz(C, 'kapak_' + p.w + 'x' + p.h, q.x, q.y, 1)) { C.fillStyle = '#F07A36'; kutuYol(C, q.x, q.y, p.w, p.h, 5); C.fill(); }
            }
        }

        function balonCiz(d) {
            const engel = lab.duvarlar.concat(lab.hareketli || []);
            lab.balonlar.forEach((b, i) => {
                if (d.patladi && d.patladi[i]) return;
                let k = 0.94 * (g.duzen === 'dik' ? 1.06 : 1);
                if (!d.az) {                             // yeni labirentte balonlar sırayla şişer
                    const u = kis((d.t - dogum - 0.05 - i * 0.055) / 0.34, 0, 1);
                    k *= u >= 1 ? 1 : Math.max(0, 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2));
                }
                if (k < 0.02) return;
                const sal = d.az ? 0 : Math.sin(d.t * 1.9 + i * 1.7), don = sal * 0.05, y = b.y + (d.az ? 0 : Math.cos(d.t * 2.3 + i) * 0.8);
                if (!engel.some((e) => b.x > e.x - 10 && b.x < e.x + e.w + 10 && e.y > b.y && e.y < b.y + 62) && !lab.balonlar.some((e) => Math.abs(e.x - b.x) < 26 && e.y > b.y && e.y < b.y + 84)) {
                    C.strokeStyle = 'rgba(34,56,74,.5)'; C.lineWidth = 1.5;
                    C.beginPath(); C.moveTo(b.x - sal * 1.4, y + 27 * k); C.bezierCurveTo(b.x + 6 + sal * 3, y + 36, b.x - 6 + sal * 3, y + 44, b.x + sal * 5, y + 54); C.stroke();
                }
                if (ciz(C, 'balon_' + (i % 5), b.x, y, k, { don })) return;
                C.fillStyle = BALON[i % 5]; C.beginPath(); C.ellipse(b.x, y, 18 * k, 21 * k, don, 0, PI2); C.fill();
                C.fillStyle = 'rgba(255,255,255,.7)'; C.beginPath(); C.ellipse(b.x - 6, y - 8, 4, 6, -0.5, 0, PI2); C.fill();
            });
        }

        // ── Fırlatıcı ──
        const aciRad = (a) => -a * Math.PI / 180;       // ekranda y aşağı
        function firlaticiAlt(d) {
            const b = lab.baslangic;
            if (!ciz(C, 'firlatici_taban', b.x, b.y, 1.06)) {
                C.fillStyle = '#BFE6EA'; C.beginPath(); C.arc(b.x, b.y, 36, 0, PI2); C.fill();
                C.strokeStyle = '#0F6F7C'; C.lineWidth = 3; C.stroke();
            }
            if (d.atis && d.durum === 'nisan' && !d.gosteri) yayCiz(C, b.x, b.y, 45, d.atis, 4.5);
        }
        // Açıölçer yayı: 0°'den atış yönüne; ucunda ok
        function yayCiz(c, x, y, r, atis, kalin) {
            const a = K.yaySupurme(atis.aci) * Math.PI / 180;      // yatayın altına inince yay da aşağı açılır
            c.save();
            c.lineCap = 'round';
            c.strokeStyle = 'rgba(34,56,74,.35)'; c.lineWidth = kalin * 0.45;
            c.beginPath(); c.moveTo(x, y); c.lineTo(x + r + kalin * 2, y); c.stroke();
            for (const [renk, w] of [['#fff', kalin + 3], [VURGU, kalin]]) { c.strokeStyle = renk; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, a, a <= 0); c.stroke(); }
            c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); c.rotate(a);
            c.beginPath(); c.moveTo(kalin * 3.6, 0); c.lineTo(-kalin * 0.6, -kalin * 1.8); c.lineTo(-kalin * 0.6, kalin * 1.8); c.closePath();
            c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.fillStyle = VURGU; c.fill();
            c.restore();
        }
        // Lastikler + çanak. px: 1 dünya birimi kaç tuval birimi (yastıkta büyük), k: resim ölçeği
        function firlaticiUst(c, d, x, y, px, k) {
            const aci = d.yon, a = aciRad(aci), cx = x + (d.cekis ? d.cekis.dx * px : 0) + (d.yay ? -Math.cos(a) * d.yay * k : 0), cy = y + (d.cekis ? d.cekis.dy * px : 0) + (d.yay ? -Math.sin(a) * d.yay * k : 0);
            const nx = -Math.sin(a), ny = Math.cos(a);
            c.lineCap = 'round';
            for (const [renk, w] of [['#7E2A0A', 6.4], ['#FF8A3C', 3.8]]) {
                c.strokeStyle = renk; c.lineWidth = w * k;
                for (const y2 of [-1, 1]) { c.beginPath(); c.moveTo(x + nx * 25 * y2 * k, y + ny * 25 * y2 * k); c.lineTo(cx + (nx * 15 * y2 - Math.cos(a) * 6) * k, cy + (ny * 15 * y2 - Math.sin(a) * 6) * k); c.stroke(); }
            }
            for (const y2 of [-1, 1]) { c.fillStyle = '#22384A'; c.beginPath(); c.arc(x + nx * 25 * y2 * k, y + ny * 25 * y2 * k, 5.4 * k, 0, PI2); c.fill(); c.fillStyle = '#F4F8FB'; c.beginPath(); c.arc(x + nx * 25 * y2 * k - k, y + ny * 25 * y2 * k - k, 2.3 * k, 0, PI2); c.fill(); }
            if (!ciz(c, 'firlatici_kase', cx, cy, k * 0.94, { don: a })) { c.strokeStyle = '#E5533D'; c.lineWidth = 6 * k; c.beginPath(); c.arc(cx, cy, 17 * k, a + 1.1, a - 1.1); c.stroke(); }
        }

        function topCiz(c, x, y, k, top) {
            const yap = () => {
                if (!ciz(c, 'top_govde', x, y, k, { don: top.don || 0 })) {
                    c.fillStyle = '#7A3614'; c.beginPath();
                    for (let i = 0; i < 24; i++) { const a = i / 24 * PI2 + (top.don || 0), r = (i % 2 ? 18 : 13) * k; if (i) c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
                    c.closePath(); c.fill();
                    c.fillStyle = '#FFE2B4'; c.beginPath(); c.ellipse(x, y, 11 * k, 9.5 * k, 0, 0, PI2); c.fill();
                    c.fillStyle = MUREKKEP; for (const i of [-1, 1]) { c.beginPath(); c.arc(x + 4 * i * k, y - k, 1.8 * k, 0, PI2); c.fill(); }
                    return;
                }
                ciz(c, 'top_yuz_' + (top.yuz || 'bak'), x + (top.bakX || 0) * k, y + (1 + (top.bakY || 0)) * k, k * 1.04, { don: top.egim || 0 });
            };
            if (!ezik || c !== C) { yap(); return; }
            const q = Math.sin(ezik.t / 0.16 * Math.PI) * ezik.k, a = Math.atan2(ezik.ny, ezik.nx);
            c.save(); c.translate(x, y); c.rotate(a); c.scale(1 - q, 1 + q * 0.7); c.rotate(-a); c.translate(-x, -y); yap(); c.restore();
        }
        // Top görünen alanın üstündeyken: tavanda ok
        function okYukari(top) {
            C.save(); C.translate(kis(top.x, g.x0 + 16, g.x0 + g.sahne.w / g.s - 16), (g.ustY - g.oy) / g.s + 24);
            C.fillStyle = '#fff'; C.strokeStyle = MUREKKEP; C.lineWidth = 2.5;
            C.beginPath(); C.moveTo(0, -18); C.lineTo(13, -3); C.lineTo(5, -3); C.lineTo(5, 9); C.lineTo(-5, 9); C.lineTo(-5, -3); C.lineTo(-13, -3); C.closePath(); C.fill(); C.stroke();
            C.restore();
        }

        function parcaCiz(p) {
            const u = p.t / p.omur;
            if (p.tur === 'pat') {
                if (!ciz(C, 'pat', p.x, p.y, 0.55 + 0.6 * (1 - Math.pow(1 - u, 3)), { alfa: 1 - u * u, don: p.x })) { C.globalAlpha = 1 - u; C.strokeStyle = '#FFC02A'; C.lineWidth = 4; C.beginPath(); C.arc(p.x, p.y, 16 + 16 * u, 0, PI2); C.stroke(); C.globalAlpha = 1; }
            } else if (p.tur === 'toz') {
                C.globalAlpha = 0.5 * (1 - u); C.fillStyle = '#8FA9B8'; C.beginPath(); C.arc(p.x, p.y, p.r * (1 + u), 0, PI2); C.fill(); C.globalAlpha = 1;
            } else if (!ciz(C, p.ad, p.x, p.y, p.k, { don: p.don, ex: Math.max(0.15, Math.abs(Math.cos(p.don * 1.3))), alfa: Math.min(1, (1 - u) * 3) })) {
                C.globalAlpha = Math.min(1, (1 - u) * 3); C.fillStyle = p.renk; C.fillRect(p.x - 3, p.y - 3, 6, 6); C.globalAlpha = 1;
            }
        }

        function elCiz(c, el, k, x, y, px) {
            if (el.alfa <= 0) return;
            c.save(); c.globalAlpha = el.alfa;
            const X = x + el.dx * px, YY = y + el.dy * px;
            if (el.bas) { c.strokeStyle = 'rgba(34,56,74,.45)'; c.lineWidth = 3 * k; c.beginPath(); c.arc(X, YY, 17 * k, 0, PI2); c.stroke(); }
            ciz(c, 'el', X, YY + 2, k * (el.bas ? 0.94 : 1));
            c.restore();
        }

        // ── Nişan yastığı (dik telefon) ──
        function yastikCiz(d) {
            const y = g.yastik, bosta = d.durum !== 'nisan';
            const dy = d.cekisHam ? Object.assign({}, d, { cekis: d.cekisHam }) : d;      // sahnede top kenara takılır, yastıkta parmağı izler
            const ah = [d.durum, d.yon, dy.cekis && Math.round(dy.cekis.dx * 2), dy.cekis && Math.round(dy.cekis.dy * 2), d.yay && d.yay.toFixed(1), d.atis && d.atis.kuvvet, d.el && d.el.alfa.toFixed(2), d.top && d.top.yuz, d.top && Math.round((d.top.ziplama || 0) * 4), G && !!G.resim('oyun')].join();
            if (ah === yastikAnahtar) return;
            yastikAnahtar = ah;
            const c = Y, cx = y.cx, cy = y.cy, r = y.r, o = y.olcek, b = BOLUM[bolum - 1];
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            c.clearRect(0, 0, y.w, y.h);
            c.save();
            c.save();
            c.shadowColor = 'rgba(80,48,16,.35)'; c.shadowBlur = 10 * dpr; c.shadowOffsetY = 3 * dpr;
            c.fillStyle = '#F7FBFC'; c.beginPath(); c.arc(cx, cy, r, 0, PI2); c.fill();
            c.restore();
            // Yatayın altı hafif koyu: "aşağı" açıların yarısı
            c.fillStyle = 'rgba(128,186,198,.2)'; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI); c.fill();
            c.strokeStyle = b.duvar; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, r - 2.5, 0, PI2); c.stroke();
            // Kuvvet halkaları: çekiş uzadıkça parmak dış halkaya yaklaşır
            c.strokeStyle = 'rgba(128,186,198,.75)'; c.lineWidth = 1.5; c.setLineDash([4, 5]);
            for (const k of [0.25, 0.5, 0.75, 1]) { c.beginPath(); c.arc(cx, cy, CEKME * k * o, 0, PI2); c.stroke(); }
            c.setLineDash([]);
            c.strokeStyle = MUREKKEP;
            for (let a = 0; a < 360; a += 10) {
                const kos = Math.cos(aciRad(a)), sin = Math.sin(aciRad(a)), l = a % 30 ? 5 : 9;
                c.lineWidth = a % 30 ? 1.2 : 2; c.globalAlpha = a % 30 ? 0.45 : 0.75;
                c.beginPath(); c.moveTo(cx + kos * (r - 7), cy + sin * (r - 7)); c.lineTo(cx + kos * (r - 7 - l), cy + sin * (r - 7 - l)); c.stroke();
            }
            c.globalAlpha = 1;
            c.fillStyle = MUREKKEP; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 ' + (r > 110 ? 14 : 12) + "px Nunito, sans-serif";
            for (const e of yastikYazilari(r, (t) => c.measureText(t).width)) {
                if (e.aci % 180 === 0) { c.fillStyle = 'rgba(34,56,74,.28)'; c.fillRect(cx, cy - 0.75, Math.sign(e.x) * (Math.abs(e.x) - e.g / 2 - 5), 1.5); c.fillStyle = MUREKKEP; }   // yatay çizgi rakama kadar
                c.fillText(e.yazi, cx + e.x, cy + e.y);
            }
            const k = kis(r / 88, 0.85, 1.75);
            ciz(c, 'firlatici_taban', cx, cy, k * 1.06);
            if (d.atis && !d.gosteri && !bosta) yayCiz(c, cx, cy, 46 * k, d.atis, 5.5);
            firlaticiUst(c, dy, cx, cy, o, k);
            if (!bosta && d.top) topCiz(c, cx + (dy.cekis ? dy.cekis.dx * o : 0), cy + (dy.cekis ? dy.cekis.dy * o : 0) - (d.top.ziplama || 0) * k, k * TOP_K, d.top);
            if (d.el) elCiz(c, d.el, 1.15, cx, cy, o);
            c.restore();
        }

        // ── Koordinatlar ──
        function dunyaya(px, py) { return { x: (px - g.ox) / g.s + g.x0, y: (py - g.oy) / g.s }; }
        // Çekiş ölçeği: parmak yastıktaysa yastığın büyük ölçeği
        function cekisOlcegi(py) { return g.yastik && py >= g.masaY ? g.yastik.olcek : g.s; }
        // Top çekilirken ekrandan çıkmasın: görünen alanın dünya sınırları
        function sinir() { const a = dunyaya(20, g.ustY + 14), b = dunyaya(g.w - 20, g.masaY - 12); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; }

        const gozcu = window.ResizeObserver ? new ResizeObserver(boyutla) : null;
        if (gozcu) gozcu.observe(t.kok); else window.addEventListener('resize', boyutla);
        function kapat() { kapandi = true; if (gozcu) gozcu.disconnect(); else window.removeEventListener('resize', boyutla); }

        return { kur, boyutla, kareCiz, ilerlet, patla, kutla, carp, izEkle, izKapat, dunyaya, cekisOlcegi, sinir, kapat, yer: () => g, oge: (ad, boy, sinif) => (G && !dinlen('oyun') ? G.oge(ad, boy, sinif) : null), resimli: () => !!(G && G.resim('oyun')) };
    }

    return { ac, yerlesim, yastikYazilari, BOLUM };
})();
