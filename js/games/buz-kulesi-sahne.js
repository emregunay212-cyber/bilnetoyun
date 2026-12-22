/* ============================================
   Buz Kulesi — çizim (js/games/buz-kulesi.js kuralları yürütür, bu dosya yalnız resmi çizer)
   --------------------------------------------
     const sahne = BuzSahne.kur(tuval, { G_EN: 400, G_BOY: 640 });
     sahne.hazir                 // ilk resimler indi (indirilemezse de çözülür: düz şekillerle oynanır)
     sahne.ciz(durum, gecen)     // durum: { oyuncu, basamaklar, kameraY, kombo, zeminY, bitti }
     sahne.indi(basamak)         // iniş: kar tozu, basamak esner
     sahne.kapat()
   Birim: çizim pikseli = oyunun kendi birimi. Kule 400 birim geniştir ve ekranın ortasındadır; geniş ekranda iki yanı manzaradır.
   Resimler: tools/blender/oyunlar/buz-kulesi.py (bulutlar ve ay: cevap-kosusu.py).
   ============================================ */
'use strict';

/* global OyunGorsel */
window.BuzSahne = (() => {
    const GENLER = [62, 80, 102, 128, 158];                 // çizilmiş basamak genişlikleri
    const DUVAR = 34, DUVAR_GOR = 13;                       // duvar kalınlığı; dar ekranda görünen en az kısmı
    // Kuşaklar: kaçıncı basamaktan başlar, basamağın görünüşü, üstüne konan süsler
    const KUSAK = [
        { bas: 0, ad: 'orman', sus: ['s_cam', 's_kardan', 's_fener'] },
        { bas: 20, ad: 'buz', sus: ['s_kristal', 's_cam', 's_kristal'] },
        { bas: 45, ad: 'bulut', sus: ['s_yildiz', 's_kardan'] },
        { bas: 75, ad: 'gece', sus: ['s_yildiz', 's_kristal', 's_fener'] },
    ];
    // Gökyüzü: yükseklik (birim) → üst, orta, alt renk; gece: yıldız, ay ve kuzey ışığının görünürlüğü
    const GOK = [
        { y: 0, r: [[62, 150, 228], [128, 196, 246], [214, 238, 255]], gece: 0 },
        { y: 1700, r: [[42, 116, 212], [92, 168, 238], [178, 220, 252]], gece: 0 },
        { y: 3100, r: [[92, 92, 206], [226, 142, 190], [255, 212, 170]], gece: 0 },
        { y: 4500, r: [[52, 44, 134], [138, 88, 176], [244, 158, 168]], gece: 0.35 },
        { y: 6000, r: [[14, 18, 66], [32, 40, 116], [70, 78, 168]], gece: 1 },
    ];
    const BULUT_DENIZI = 3150;                              // bulut denizinin içinden geçilen yükseklik
    const ZIP = 1.14;                                       // Zıp'ın ölçeği (çarpışma kutusu 28 x 32)

    /** Her basamak için hep aynı kalan 0..1 sayı (süs ve yeri çizimden çizime değişmesin). */
    const zar = (n, k) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
    const karis = (a, b, t) => a + (b - a) * t;
    const kusakAl = (i) => { let k = KUSAK[0]; for (const o of KUSAK) if (i >= o.bas) k = o; return k; };

    function kur(tuval, { G_EN, G_BOY }) {
        const ctx = tuval.getContext('2d');
        const G = OyunGorsel.ac('buz-kulesi', { once: ['zip', 'basamak', 'duvar', 'dag', 'koy', 'yer'] });
        const T = window.OYUN_GORSEL['buz-kulesi'].tek;
        const az = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

        let en = 1, boy = 1, dpr = 1, k = 1, sol = 0, ust = 0;   // k: birim başına css pikseli; sol/ust: kulenin dışında görünen pay (birim)
        let t = 0, sonKamera = 0, esne = 0, yerde = true, yol = 0;
        let tozlar = [], taneler = [], kapandi = false, sonDurum = null;
        const karlar = Array.from({ length: az ? 24 : 80 }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.9, h: 16 + Math.random() * 34, d: Math.random(), f: Math.random() * 6.3 }));
        const yildizlar = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.8, r: 0.6 + Math.random() * 1.1, f: Math.random() * 6.3 }));
        const bulutlar = Array.from({ length: 9 }, (_, i) => ({ x: (i + 0.5) / 9 + (Math.random() - 0.5) * 0.08, y: i * 173 + Math.random() * 90, k: 0.8 + Math.random() * 0.7, h: 3 + Math.random() * 6, ad: 'bulut_' + (i % 2) }));

        // Yavaş cihaz: kareler ortalama 22 ms'yi aşarsa tuval çözünürlüğü kademe kademe düşer (oyun akıcı kalsın)
        let kalite = 1, kareTop = 0, kareSay = 0;
        function kaliteOlc(ms) {
            if (ms <= 0 || ms > 250) return;                 // ilk kare ya da sekme değişti, ölçme
            kareTop += ms;
            if (++kareSay < 24) return;
            const ort = kareTop / kareSay;
            kareTop = kareSay = 0;
            if (ort > 22 && kalite > 0.55) { kalite = Math.max(0.55, kalite * (ort > 34 ? 0.7 : 0.85)); boyutla(); }
        }

        function boyutla() {
            en = tuval.clientWidth || 1;
            boy = tuval.clientHeight || 1;
            dpr = Math.min(2, window.devicePixelRatio || 1) * kalite;
            tuval.width = Math.max(1, Math.round(en * dpr));
            tuval.height = Math.max(1, Math.round(boy * dpr));
            k = Math.min(en / (G_EN + 2 * DUVAR_GOR), boy / G_BOY);
            sol = (en / k - G_EN) / 2;
            ust = boy / k - G_BOY;
        }
        // Boyut değişince tuval silinir: oyun bitmiş, döngü durmuşsa da arka plan boş kalmasın diye son kare yeniden çizilir
        const boyutDegisti = () => { boyutla(); if (sonDurum) ciz(sonDurum, 0); };
        const gozcu = window.ResizeObserver ? new ResizeObserver(boyutDegisti) : null;
        if (gozcu) gozcu.observe(tuval); else window.addEventListener('resize', boyutDegisti);
        boyutla();

        // İlk kareden sonra gerekecekler: oyun başladıktan sonra insin
        const hazir = G.hazir.catch(() => {}).then(() => { if (!kapandi) ['sus', 'bulutdeniz', 'kuzey'].forEach((ad) => G.yukle(ad).catch(() => {})); });

        /** Tek dosyalık resmi dayanak noktasından çizer; geniş ekranda kenar boş kalmasın diye gerekirse büyütür. */
        function katman(ad, y, genis) {
            const r = G.resim(ad), o = T[ad];
            if (!r) return false;
            const b = genis ? Math.max(1, (en / k + 4) / o[2]) : 1;
            ctx.drawImage(r, G_EN / 2 - o[4] * b, y - o[5] * b, o[2] * b, o[3] * b);
            return true;
        }
        const dolgu = (renk, y, y2) => { if (y2 > y) { ctx.fillStyle = renk; ctx.fillRect(-sol, y, en / k, y2 - y); } };

        function gokyuzu(h) {
            let i = 0;
            while (i < GOK.length - 2 && h > GOK[i + 1].y) i++;
            const a = GOK[i], b = GOK[i + 1], u = Math.max(0, Math.min(1, (h - a.y) / (b.y - a.y)));
            const g = ctx.createLinearGradient(0, -ust, 0, G_BOY);
            [0, 0.55, 1].forEach((d, n) => g.addColorStop(d, 'rgb(' + [0, 1, 2].map((c) => Math.round(karis(a.r[n][c], b.r[n][c], u))).join() + ')'));
            ctx.fillStyle = g;
            ctx.fillRect(-sol, -ust, en / k, boy / k);
            return karis(a.gece, b.gece, u);
        }

        function geceCiz(gece) {
            ctx.fillStyle = '#fff';
            for (const s of yildizlar) {
                ctx.globalAlpha = gece * (0.55 + 0.45 * Math.sin(t * 1.6 + s.f));
                ctx.beginPath();
                ctx.arc(-sol + s.x * en / k, -ust + s.y * boy / k, s.r, 0, 6.3);
                ctx.fill();
            }
            const r = G.resim('kuzey'), o = T.kuzey;
            if (r) {
                const b = Math.max(1, en / k / o[2] * 1.05);
                ctx.globalAlpha = gece * (0.82 + 0.18 * Math.sin(t * 0.7));
                ctx.drawImage(r, G_EN / 2 - o[2] * b / 2 + 14 * Math.sin(t * 0.21), -ust + 20 + 6 * Math.sin(t * 0.4), o[2] * b, o[3] * b);
            }
            ctx.globalAlpha = Math.max(0, Math.min(1, (gece - 0.4) / 0.35));      // ay ancak hava kararınca belirir
            G.ciz(ctx, 'ay', G_EN - 78, -ust + 92, 1.7);
            ctx.globalAlpha = 1;
        }

        function bulutlarCiz(h, gece) {
            const b = en / k + 240, tur = 1560;
            ctx.globalAlpha = karis(0.95, 0.28, gece);
            for (const c of bulutlar) {
                const y = ((c.y + h * 0.24) % tur + tur) % tur - 260;
                if (y > G_BOY + 60 || y < -ust - 60) continue;
                G.ciz(ctx, c.ad, -sol - 120 + ((c.x * b + t * c.h) % b), y, c.k);
            }
            ctx.globalAlpha = 1;
        }

        function duvarlar(kameraY, zeminY) {
            const r = G.resim('duvar'), o = T.duvar;
            const px = (v) => Math.round((v + ust) * k * dpr) / (k * dpr) - ust;      // döşemeler tam piksele oturur: arada çizgi kalmaz
            for (let n = Math.floor((zeminY - (kameraY + G_BOY)) / o[3]); ; n++) {
                const altY = zeminY + 3 - n * o[3] - kameraY, ustY = altY - o[3];
                if (altY < -ust) break;
                if (n < 0) continue;
                const y0 = px(ustY), y1 = px(altY);
                for (const yan of [0, 1]) {
                    if (r) {
                        ctx.save();
                        ctx.translate(yan ? G_EN + DUVAR / 2 : -DUVAR / 2, 0);
                        if (yan) ctx.scale(-1, 1);
                        ctx.drawImage(r, -o[2] / 2, y0, o[2], y1 - y0);
                        ctx.restore();
                    } else {
                        ctx.fillStyle = '#7cc8f2';
                        ctx.fillRect(yan ? G_EN : -DUVAR, y0, DUVAR, y1 - y0);
                    }
                }
            }
        }

        function basamakCiz(b, y) {
            const kus = kusakAl(b.index), orta = b.x + b.w / 2;
            const g = GENLER.reduce((a, c) => Math.abs(c - b.w) < Math.abs(a - b.w) ? c : a);
            const cok = b.esne > 0 ? Math.sin((1 - b.esne) * Math.PI) * 3.2 : 0;
            if (b.index % 10 === 0) {                        // her on basamakta bir sayılı tabela
                const x = b.x + (zar(b.index, 3) < 0.5 ? 20 : b.w - 20);
                if (G.ciz(ctx, 'tabela', x, y + cok, 1)) {
                    ctx.font = '900 ' + (b.index > 99 ? 12 : 14) + 'px Nunito, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = '#7a3d14';
                    ctx.fillText(b.index, x, y + cok - 26.5);
                }
            } else if (zar(b.index, 1) < 0.34) {
                const s = kus.sus[Math.floor(zar(b.index, 2) * kus.sus.length)];
                G.ciz(ctx, s, b.x + (zar(b.index, 3) < 0.5 ? 13 : b.w - 13), y + cok, 0.9);
            }
            if (!G.ciz(ctx, kus.ad + '_' + g, orta, y + cok, 1, { ex: b.w / g })) {
                ctx.fillStyle = '#4fb6f0';
                ctx.fillRect(b.x, y, b.w, b.h);
                ctx.fillStyle = '#fff';
                ctx.fillRect(b.x, y, b.w, 4);
            }
        }

        function zipCiz(d, kameraY) {
            const p = d.oyuncu, x = p.x + p.w / 2, y = p.y + p.h - kameraY;
            let ad = 'dur_' + (Math.floor(t * 8) % 8), don = 0, orta = false;
            if (d.bitti) ad = 'asagi';
            else if (!p.onGround) {
                if (p.wallSide) ad = 'kayma';
                else if (d.kombo >= 3 && p.dy < 60) { ad = 'takla'; orta = true; don = p.dir * p.takla * 9.5; }
                else ad = p.dy < -170 ? 'yukari' : p.dy < 130 ? 'tepe' : 'asagi';
            } else if (Math.abs(p.dx) > 18) ad = 'kosu_' + (Math.floor(yol / 13) % 8);
            const e = Math.max(0, esne);
            const ayar = { aynala: p.dir < 0, don, ex: 1 + 0.16 * e, ey: 1 - 0.16 * e };
            if (!G.ciz(ctx, ad, x, orta ? y - 19 * ZIP : y, ZIP, ayar)) {
                ctx.fillStyle = '#ee7a26';
                ctx.beginPath();
                ctx.arc(x, y - 16, 15, 0, 6.3);
                ctx.fill();
            }
        }

        function karCiz(gecen, dKamera) {
            const gw = en / k, gh = boy / k;
            for (const on of [0, 1]) {
                ctx.fillStyle = on ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.6)';
                ctx.beginPath();
                for (const s of karlar) {
                    if ((s.d > 0.5 ? 1 : 0) !== on) continue;
                    const p = 0.4 + s.d * 0.8;
                    s.y += (s.h * gecen * p + dKamera * p * 0.8) / gh;
                    s.x += Math.sin(t * 0.8 + s.f) * 9 * gecen / gw;
                    if (s.y > 1.02) { s.y -= 1.04; s.x = Math.random(); }
                    const x = -sol + s.x * gw, y = -ust + s.y * gh;
                    ctx.moveTo(x + s.r, y);
                    ctx.arc(x, y, s.r * (on ? 1.15 : 0.9), 0, 6.3);
                }
                ctx.fill();
            }
        }

        function ciz(d, gecen) {
            if (kapandi) return;
            sonDurum = d;
            kaliteOlc(gecen * 1000);
            const p = d.oyuncu, g = Math.min(0.05, gecen), kam = d.kameraY, h = -kam;
            t += g;
            yol += Math.abs(p.dx) * g;
            esne -= g * 7;
            if (p.onGround && !yerde) esne = 1;
            yerde = p.onGround;
            ctx.setTransform(k * dpr, 0, 0, k * dpr, sol * k * dpr, ust * k * dpr);
            ctx.imageSmoothingQuality = 'high';

            const gece = gokyuzu(h);
            if (gece > 0.02) geceCiz(gece);
            bulutlarCiz(h, gece);
            const alt = G_BOY + 1;
            const dagY = 478 + h * 0.13, koyY = 540 + h * 0.42, yerY = d.zeminY - kam;
            if (dagY - 420 < alt && katman('dag', dagY, true)) dolgu('#b5c9e9', dagY + 19, alt);
            if (koyY - 280 < alt && katman('koy', koyY, true)) dolgu('#d3def3', koyY + 66, alt);
            const denizY = 330 + (h - BULUT_DENIZI) * 0.55;
            if (denizY > -ust - 150 && denizY < alt + 150) katman('bulutdeniz', denizY, true);

            // kulenin içi: basamaklar arkadaki manzaradan ayrılsın
            ctx.fillStyle = 'rgba(28, 62, 130, 0.13)';
            ctx.fillRect(0, -ust, G_EN, Math.min(alt, yerY - 6) + ust);

            if (yerY - 160 < alt) { if (!katman('yer', yerY, true)) dolgu('#eef5ff', yerY, alt); }
            duvarlar(kam, d.zeminY);
            if (yerY < alt + 20) for (const x of [-26, -8, G_EN + 8, G_EN + 26]) G.ciz(ctx, 'kartoz', x, yerY + 8, 1.15);

            for (const b of d.basamaklar) {
                const y = b.y - kam;
                if (b.esne > 0) b.esne -= g * 4.5;
                if (!b.isGround && y > -ust - 20 && y < alt + 60) basamakCiz(b, y);
            }

            if (d.kombo >= 3 && !p.onGround && p.dy < -100 && !d.bitti && Math.random() < g * 34) {
                taneler.push({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 22, y: p.y + p.h - 6, o: 0, k: 0.45 + Math.random() * 0.5, d: Math.random() * 6 });
            }
            taneler = taneler.filter((s) => (s.o += g / 0.6) < 1);
            for (const s of taneler) G.ciz(ctx, 'tane', s.x, s.y - kam + 14 * s.o, s.k, { alfa: 1 - s.o, don: s.d + s.o * 2 });

            zipCiz(d, kam);
            tozlar = tozlar.filter((s) => (s.o += g / 0.42) < 1);
            for (const s of tozlar) G.ciz(ctx, 'kartoz', s.x + s.yon * 20 * s.o, s.y - kam, 0.35 + 0.35 * s.o, { alfa: (1 - s.o) * 0.9 });
            karCiz(g, sonKamera - kam);
            sonKamera = kam;
        }

        return {
            hazir,
            ciz,
            /** Üstte 640 birimin dışında görünen pay: basamaklar o yüksekliğe kadar üretilsin. */
            ustPay: () => ust,
            indi(b, x) {
                b.esne = 1;
                tozlar.push({ x: x - 5, y: b.y + 2, yon: -1, o: 0 }, { x: x + 5, y: b.y + 2, yon: 1, o: 0 });
            },
            sifirla() { tozlar = []; taneler = []; sonKamera = 0; esne = 0; yerde = true; },
            kapat() {
                kapandi = true;
                if (gozcu) gozcu.disconnect(); else window.removeEventListener('resize', boyutDegisti);
            },
        };
    }

    return { kur, kusakAl };
})();
