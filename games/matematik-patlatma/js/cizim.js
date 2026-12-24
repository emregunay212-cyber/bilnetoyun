/* ============================================
   Matematik Patlatma görünüşü — yerleşim, lunapark, mısır arabası, taneler, uçan mısır, kova, Top (kurallar: motor.js, akış: ../game.js)
   --------------------------------------------
   Resimler Blender'dan: tools/blender/oyunlar/matematik-patlatma.py. Tava, rakamlar, ampuller, ışık çizgisi kodla çizilir.
   Durağan kısımlar iki ayrı tuvalde hazır durur (gök; meydan + araba), her karede kopyalanır.
   İnmeyen resim listede "yok" diye işaretlenir: yerine düz şekil çizilir, aynı resim bir daha istenmez.
   ============================================ */
/* global OyunGorsel, PatlatmaMotor */
(function (kok) {
    'use strict';
    const { rand, clamp } = EduKit, M = PatlatmaMotor, AD = 'matematik-patlatma', PI2 = Math.PI * 2;
    const TABLO = (window.OYUN_GORSEL || {})[AD] || { kare: {}, tek: {}, sayfalar: [] };
    window.OYUN_GORSEL = Object.assign(window.OYUN_GORSEL || {}, { [AD]: TABLO });
    const GORSEL = OyunGorsel.ac(AD, { once: [] });
    const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
    const YAZI = 'Fredoka, Nunito, system-ui, sans-serif', KAHVE = '#3f1f08';
    const BOLGE = [
        { gok: ['#bfe5f8', '#fff6df'], oyuncak: ['atlikarinca'], ufuk: 0.55, bulut: 0.95 },
        { gok: ['#9fd8f5', '#edf8fd'], oyuncak: ['cark'], ufuk: 0.6, bulut: 1 },
        { gok: ['#ffd3a1', '#fff0da'], oyuncak: ['salincak'], ufuk: 0.5, bulut: 0.8 },
        { gok: ['#33407a', '#7a80bf'], oyuncak: ['cark', 'cadir'], ufuk: 0.35, bulut: 0.28, gece: true },
    ];

    /* ── Resimler: her dosya bir kez istenir ── */
    const DURUM = {};                                            // ad → 'yolda' | 'var' | 'yok'
    let surum = 0;                                               // yeni resim inince durağan tuvaller yenilenir
    function iste(ad) {
        if (DURUM[ad] || !(TABLO.tek[ad] || TABLO.sayfalar.includes(ad))) return Promise.resolve();
        DURUM[ad] = 'yolda';
        return GORSEL.yukle(ad).then(() => { DURUM[ad] = 'var'; surum++; }, () => { DURUM[ad] = 'yok'; });
    }
    const TEMEL = ['tane', 'araba', 'top'], MEYDAN = ['park', 'zemin', 'ufuk', 'flama'];
    const OYUNCAK = { cark: ['cark', 'cark_ayak'], atlikarinca: ['atlikarinca'], salincak: ['salincak'], cadir: ['cadir'] };
    const bolgeYukle = (b) => Promise.all(BOLGE[b - 1].oyuncak.flatMap((o) => OYUNCAK[o]).map(iste));
    const hazir = Promise.all(TEMEL.map(iste)).then(() => Promise.all(MEYDAN.map(iste)));
    const ORTAK = OyunGorsel.ac('ortak', { once: [] });          // altın tanenin yıldızı hazır ikondur
    ORTAK.yukle('yildiz').then(() => { surum++; }, () => {});
    const var_ = (ad) => DURUM[TABLO.tek[ad] ? ad : (TABLO.kare[ad] || [])[0]] === 'var';
    /** Parçayı dayanak noktasından çizer; resmi yoksa false döner (çağıran düz şekil çizer) */
    function ciz(c, ad, x, y, k, a) {
        if (!var_(ad)) return false;
        const t = TABLO.tek[ad];
        if (!t) return GORSEL.ciz(c, ad, x, y, k, a);
        c.save(); c.translate(x, y);
        if (a && a.don) c.rotate(a.don);
        if (a && a.alfa !== undefined) c.globalAlpha *= a.alfa;
        c.scale(a && a.aynala ? -k : k, k * ((a && a.ey) || 1));
        c.drawImage(GORSEL.resim(ad), -t[4], -t[5], t[2], t[3]);
        c.restore();
        return true;
    }
    const kutu = (c, x, y, w, h, r, renk) => { c.fillStyle = renk; c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); c.fill(); };

    /* ── Hazır küçük resimler: taneler ve kova ekran boyunda bir kez çizilir, her karede yalnız kopyalanır ── */
    let KUCUK = new Map(), kucukSurum = -1;
    /** Merkezi (x, y) olan g×b kutuyu basar; yap(c): kutu merkezine göre çizer */
    function bas(c, an, x, y, g, b, yap, k = 1, don = 0) {
        if (kucukSurum !== surum || KUCUK.size > 160) { KUCUK = new Map(); kucukSurum = surum; }
        let t = KUCUK.get(an);
        if (!t) { t = document.createElement('canvas'); t.width = Math.ceil(g * V.o); t.height = Math.ceil(b * V.o); const q = t.getContext('2d'); q.setTransform(V.o, 0, 0, V.o, t.width / 2, t.height / 2); yap(q); KUCUK.set(an, t); }
        const w = t.width / V.o, h = t.height / V.o;
        if (k === 1 && !don) { c.drawImage(t, Math.round((x - w / 2) * V.o) / V.o, Math.round((y - h / 2) * V.o) / V.o, w, h); return; }
        c.save(); c.translate(x, y); if (don) c.rotate(don); c.scale(k, k); c.drawImage(t, -w / 2, -h / 2, w, h); c.restore();
    }

    /* ── Yerleşim (css pikseli). Tahta boyu bölüme bağlıdır: ekran dönünce yalnız ölçek değişir ── */
    const V = { w: 0, h: 0, o: 1, N: 6, duzen: '', hucre: 60, tx: 0, ty: 0 };
    function yerlesim(cv, w, h, N, menu) {
        w = Math.max(w, 240); h = Math.max(h, 200);           // gizli çerçeve 0x0 bildirir: tane boyu eksiye düşmesin
        const o = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * o) || cv.height !== Math.round(h * o)) { cv.width = Math.round(w * o); cv.height = Math.round(h * o); }
        cv.style.width = w + 'px'; cv.style.height = h + 'px';
        // Yarım ekran pencere: menüde pano (640 px) arabaya yer bırakmıyorsa telefondaki gibi dizilir; oyunda yandaki tabelaya yer yoksa tabela tahtanın üstüne çıkar
        const duzen = h > w * 0.95 ? 'dik' : h <= 430 ? 'yatay' : menu && w < 820 + h * 0.133 ? 'dik' : h < 560 && (menu || w >= h * 0.87 + 480) ? 'basik' : 'genis';
        Object.assign(V, { w, h, o, N, duzen, menu: !!menu, dar: false });
        const S = V.S = duzen === 'dik' ? clamp(Math.min(w / 390, h / 724), 0.82, 1.9) : clamp(h / 676, 0.55, 2.1);
        const pay = V.pay = Math.round(duzen === 'yatay' ? (h < 300 ? 3 : 5) : clamp(8 * S, 6, 14)), EN = 132;
        let hu, cx = w / 2;
        if (duzen === 'dik') {
            const ust = 52, tabH = Math.round(clamp(h * 0.148, 88, 104 * S)), en = Math.floor((w - 12 - 2 * pay) / N), sig = (alt, t) => Math.floor((h - ust - tabH - 2 * pay - 6 - t - alt) / N);
            const rahat = Math.min(en, sig(138 * S, 18 * S));
            V.dar = rahat < Math.min(en, 62);
            hu = V.dar ? Math.min(en, sig(62, 0)) : rahat;
            hu = Math.min(hu, EN);
            const T = N * hu + 2 * pay, kalan = h - ust - tabH - T - 6, tente = V.dar ? clamp(kalan - 66, 0, 18) : clamp(kalan - 152 * S, 12, 58 * S);
            V.pano = { x: Math.round(cx - T / 2), y: Math.round(ust + tente + tabH + 4), w: T, h: T };
            const altY = V.pano.y + T, kovaEn = V.dar ? 78 : 0, tw = Math.min(w - 12, T + 8);
            V.tabela = { x: Math.round(cx - tw / 2), y: ust + tente, w: tw - kovaEn, h: tabH };
            V.tente = { x: cx, y: ust - 6, w: Math.min(w + 10, T + 46), h: tente + 14, var: tente > 8 };
            V.tabanK = T / 668; V.taban = { x: cx, y: altY - 2 };
            const yer = V.yer = h - (V.dar ? 5 : 9 * S), alt = h - altY;
            if (V.dar) {
                V.kova = { x: V.tabela.x + tw - 36, y: V.tabela.y + tabH - 4, k: clamp(tabH / 128, 0.62, 0.8) };
                V.top = { x: w - 40, y: yer, k: clamp(alt / 56, 1, 1.5), ayna: true };
            } else {
                const bos = alt - 68 * V.tabanK / 0.56 * 0.9;             // tabanın altındaki yer: kova ve Top alevleri örtmez
                const k = clamp(bos / 88, 0.72, Math.min(1.9, (w - 165) / 208));           // solda söz balonuna yer kalır
                V.kova = { x: w - 162 * k, y: yer - 2, k: k * 0.92 }; V.top = { x: w - 56 * k, y: yer, k: k * 1.72, ayna: true };
            }
            V.balon = V.dar ? { x: 6, y: altY + 3, w: V.top.x - 34 * V.top.k - 12, h: alt - 8, yon: 'sag' } : { x: 8, y: altY + 64 * V.tabanK / 0.56, w: V.kova.x - 50 * V.kova.k - 22, h: yer - altY - 64 * V.tabanK / 0.56, yon: 'sag' };
            if (V.balon.w > 260 * S) { V.balon.x += V.balon.w - 260 * S; V.balon.w = 260 * S; }
            V.ufukY = V.dar ? altY + alt * 0.3 : Math.min(h - 40, altY + 26 * S);
            V.oyuncak = null;
        } else if (duzen === 'yatay') {
            const tente = h < 300 ? 0 : 13, bos = h < 300 ? 2 : 8;
            hu = Math.min(EN, Math.floor((h - bos - tente - 2 * pay) / N), Math.max(44, Math.floor((w - 282 - 2 * pay) / N)));      // yanda en az 141 px: tabela "tam bölünmez" yazısını 14 pikselle alır
            const T = N * hu + 2 * pay, yan = (w - T) / 2, x = Math.round(cx - T / 2);
            V.pano = { x, y: Math.round(bos / 2 + tente + (h - bos - tente - T) / 2), w: T, h: T };
            V.tente = { x: cx, y: -6, w: T + 26, h: tente + 16, var: tente > 0 };
            const kb = yan < 190 ? 6 : 9;
            V.tabela = { x: kb, y: 56, w: yan - 2 * kb, h: clamp(h * 0.42, Math.min(140, h - 130), 150) };
            V.taban = null; V.yer = h - 8;
            const k = clamp(yan / 250, 0.62, 1.15);
            V.top = { x: w - 58 * k, y: V.yer, k: 2 * k, ayna: true };
            V.kova = { x: x + T + 10 + 50 * k, y: V.yer - 2, k: 0.92 * k };
            V.balon = { x: x + T + 8, y: 56, w: yan - 16, h: Math.max(56, V.yer - 100 * k - 64), yon: 'alt' };
            V.ufukY = h * 0.72; V.oyuncak = null;
        } else {
            const basik = duzen === 'basik' && !menu, tente = (basik ? 26 : 35) * S, tabH = basik ? 0 : menu ? 103 * S : Math.max(88, 103 * S), taban = 58 * S, ust = basik ? 2 : 6 * S;
            hu = Math.min(EN, Math.floor((h - ust - tente - tabH - taban - 8 * S - 2 * pay) / N));
            const bos = menu ? Math.min(w * 0.44, w - 660) : w;           // menüde pano sağda: arabaya kalan yer
            if (menu) hu = Math.floor(Math.min(hu * 0.82, (bos - 90 * S - 2 * pay) / N));
            const T = N * hu + 2 * pay;
            cx = menu ? bos / 2 + 8 : w / 2;
            const x = Math.round(cx - T / 2), yan = (w - T) / 2;
            const in_ = menu ? h - 14 * S - taban - T - 2 * S - tabH - tente - ust : 0;       // menüde araba yere iner, üstünde gök kalır
            V.pano = { x, y: Math.round(in_ + ust + tente + tabH + 2 * S), w: T, h: T };
            V.tente = { x: cx, y: in_ + ust, w: T + 70 * S, h: tente + 10 * S, var: true };
            V.tabela = basik ? { x: Math.round(yan / 2 - Math.min(yan - 60, 330) / 2), y: 66, w: Math.min(yan - 60, 330), h: 146 } : { x: Math.round(cx - (T + 8) / 2), y: Math.round(in_ + ust + tente), w: T + 8, h: Math.round(tabH) };
            V.tabanK = (T + 36 * S) / 668; V.taban = { x: cx, y: V.pano.y + T - 3 }; V.tabanEy = Math.min(1.15, (h - V.taban.y - 3) / (120 * V.tabanK));
            V.yer = h - 10 * S;
            const k = Math.min(S * (basik ? 1.15 : 1), yan / 390), sag = cx + T / 2;
            V.kova = { x: sag + 108 * k, y: V.yer - 2 * S, k: 1.42 * k }; V.top = { x: sag + 276 * k, y: V.yer, k: 3.5 * k, ayna: true };
            if (menu) { const q = Math.min(S, bos / 560); V.top = { x: cx + T / 2 + 48 * q, y: V.yer + 4, k: 2.9 * q, ayna: true }; V.kova = { x: cx - T / 2 - 22 * q, y: V.yer + 2, k: 1.12 * q }; }
            const bw = Math.max(Math.min(330 * k, yan - 80), Math.min(yan - 12, 180));           // dar pencerede söz balonu yanın tamamını kullanır
            V.balon = { x: Math.min(sag + 64 * k, w - bw - 6), y: V.yer - 232 * k - 92, w: bw, h: 78, yon: 'alt' };
            V.ufukY = h - 116 * S;
            V.oyuncak = menu ? null : { x: yan / 2 - 8 * S, y: V.ufukY + 26 * S, k: Math.min(yan / 350, (h - 150 * S) / 380, (basik ? (V.ufukY - 236) / 300 : 9)) };
        }
        V.sade = menu && (duzen === 'dik' || duzen === 'yatay');
        if (V.sade && duzen === 'dik') { V.tente = { x: w / 2, y: -4, w: w + 34, h: 56, var: true }; V.ufukY = Math.round(h * 0.62); }
        // yazı alanı: tabelanın krem yüzü, güneşliğin sarkan ucu düşülmüş
        const kT = (V.kT = duzen === 'yatay' ? clamp(V.tabela.w / 230, 0.75, 0.95) : duzen === 'basik' && !menu ? 0.95 : clamp(V.tabela.h / 92, 0.85, 1.7)) * 13, yy = Math.max(V.tabela.y + kT, V.tente.var && duzen !== 'yatay' && (duzen !== 'basik' || menu) ? V.tente.y + V.tente.h : 0);
        V.yuz = { x: V.tabela.x + kT, y: yy, w: V.tabela.w - 2 * kT, h: V.tabela.y + V.tabela.h - kT - yy, ic: V.tabela.w - 2 * (17.2 * V.kT + 2) };      // ic: yazının eni (çerçevenin kabarık iç kenarı da düşülmüş)
        V.hucre = hu; V.tx = V.pano.x + pay; V.ty = V.pano.y + pay; V.cx = cx;
        const kr = V.tabanK, ocak = duzen === 'yatay'
            ? { x: V.tabela.x + V.tabela.w / 2, y: Math.min(h - 10, V.tabela.y + V.tabela.h + 58), ara: Math.min(46, V.tabela.w / 5), k: Math.min(0.92, V.tabela.w / 5 / 46) }
            : { x: cx, y: V.taban.y + 79 * kr * (V.tabanEy || 1), ara: 76 * kr, k: (duzen === 'dik' ? 1.18 : 1.12) * kr * 1.12 };
        if (duzen === 'dik') V.tabanEy = 1;
        V.alev = Array.from({ length: M.ALEV }, (_, i) => ({ x: ocak.x + (i - 2) * ocak.ara, y: ocak.y, k: ocak.k }));
        ONBELLEK.gok = ONBELLEK.on = ''; kucukSurum = -1;
        kovaYerleri(V.gerek || 20);
        return V;
    }
    const orta = (i) => [V.tx + (i % V.N + 0.5) * V.hucre, V.ty + (Math.floor(i / V.N) + 0.5) * V.hucre];
    /** Noktanın hücresi; esik: hücrenin orta payı (köşe kesmeyi önler). Tahtanın dışında -1 */
    function hucre(x, y, esik = 1) {
        const a = (x - V.tx) / V.hucre, b = (y - V.ty) / V.hucre, c = Math.floor(a), r = Math.floor(b);
        if (c < 0 || r < 0 || c >= V.N || r >= V.N) return -1;
        return Math.max(Math.abs(a - c - 0.5), Math.abs(b - r - 0.5)) <= esik / 2 ? r * V.N + c : -1;
    }

    /* ── Durağan tuvaller ── */
    const GOK = document.createElement('canvas'), ON = document.createElement('canvas'), ONBELLEK = { gok: '', on: '' };
    function tuval(k) { k.width = Math.round(V.w * V.o); k.height = Math.round(V.h * V.o); const c = k.getContext('2d'); c.setTransform(V.o, 0, 0, V.o, 0, 0); return c; }
    function gokHazirla(b) {
        const an = [b, V.w, V.h, V.o, surum, V.menu].join();
        if (ONBELLEK.gok === an) return;
        ONBELLEK.gok = an;
        const c = tuval(GOK), B = BOLGE[b - 1], g = c.createLinearGradient(0, 0, 0, V.ufukY);
        g.addColorStop(0, B.gok[0]); g.addColorStop(1, B.gok[1]);
        c.fillStyle = g; c.fillRect(0, 0, V.w, V.h);
        if (B.gece) {
            c.fillStyle = '#fff6d8';
            for (let i = 0; i < 70; i++) { c.globalAlpha = 0.25 + 0.06 * (i * 37 % 10); c.beginPath(); c.arc((i * 167.3) % V.w, (i * 71.9) % (V.ufukY * 0.8), 0.8 + (i % 3) * 0.5, 0, 7); c.fill(); }
            c.globalAlpha = 1;
        } else {
            const r = Math.max(V.w, V.h) * 0.5, n = c.createRadialGradient(V.w * 0.2, 0, 0, V.w * 0.2, 0, r);
            n.addColorStop(0, 'rgba(255,253,230,.75)'); n.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = n; c.fillRect(0, 0, V.w, V.h);
        }
        const k = Math.max(V.w / 1536, 0.62 * V.S * (V.duzen === 'dik' ? 0.75 : 1));
        if (!V.dar) ciz(c, 'ufuk', V.w / 2, V.ufukY + 4, k, { alfa: B.ufuk });
    }
    function flamalar(c, B) {
        if (V.duzen === 'dik') return;
        const ad = B.gece ? 'esya_isik' : 'flama', sol = V.menu ? V.cx - V.pano.w / 2 - 30 : V.tente.x - V.tente.w / 2, k = Math.max(0.4, sol / (B.gece ? 184 : 408));
        if (V.duzen === 'yatay' || sol < 60) return;
        if (B.gece) { const n = Math.max(1, Math.round(sol / 210)), q = sol / n / 200; for (let i = 0; i < n; i++) for (const s of [0, V.w - sol]) ciz(c, ad, s + (i + 0.5) * sol / n, 2, q); return; }
        if (V.menu) { const n = Math.max(2, Math.round(V.w / (460 * V.S))); for (let i = 0; i < n; i++) ciz(c, ad, (i + 0.5) * V.w / n, -4, V.w / n / 408); return; }
        ciz(c, ad, sol / 2, 0, Math.min(k, 1.6)); ciz(c, ad, V.w - sol / 2, 0, Math.min(k, 1.6));
    }
    function onHazirla(b) {
        const an = [b, V.w, V.h, V.o, surum, V.menu, V.N].join();
        if (ONBELLEK.on === an) return;
        ONBELLEK.on = an;
        const c = tuval(ON), B = BOLGE[b - 1], P = V.pano, y = V.ufukY;
        // meydan
        c.fillStyle = '#e6dac4'; c.fillRect(0, y, V.w, V.h - y);
if (var_('zemin')) zeminCiz(c, y);
        const g = c.createLinearGradient(0, y, 0, y + 60 * V.S); g.addColorStop(0, B.gece ? 'rgba(70,74,120,.62)' : 'rgba(255,250,236,.75)'); g.addColorStop(1, B.gece ? 'rgba(70,74,120,.38)' : 'rgba(255,250,236,0)');
        c.fillStyle = g; c.fillRect(0, y, V.w, V.h - y);
        for (const o of B.oyuncak) if (V.oyuncak && o !== 'cark') { const K = V.oyuncak, cd = o === 'cadir'; golge(c, K.x + (cd ? K.k * 90 : 0), K.y, 130 * K.k * (cd ? 0.62 : 1), 0.16); ciz(c, o, K.x + (cd ? K.k * 90 : 0), K.y, K.k * (cd ? 0.62 : 1)); }
        flamalar(c, B);
        if (V.sade) { if (V.duzen === 'dik') tenteCiz(c); return; }
        // araba: direkler, tava, taban, tabela, tente
        if (V.taban) golge(c, V.cx, V.taban.y + 112 * V.tabanK * V.tabanEy, P.w * 0.56, 0.22);
        if (V.duzen !== 'yatay' && V.tente.var && V.duzen !== 'dik') for (const s of [-1, 1]) { const x = V.cx + s * (P.w / 2 + 9 * V.S), y0 = V.tente.y + 14 * V.S, b2 = V.taban.y + 6 - y0; if (var_('direk')) { c.save(); c.translate(x, y0); c.scale(V.S * 0.95, b2 / 296); ciz(c, 'direk', 0, 0, 1); c.restore(); } else kutu(c, x - 6, y0, 12, b2, 6, '#7cc4ea'); }
        if (V.taban && !ciz(c, 'taban', V.taban.x, V.taban.y, V.tabanK, { ey: V.tabanEy })) kutu(c, V.cx - P.w / 2, V.taban.y, P.w, 84 * V.tabanK, 12, '#6dbbe6');
        tava(c, P);
        const T = V.tabela;
        if (V.duzen === 'basik' && !V.menu) for (const s of [0.2, 0.8]) { c.fillStyle = '#3f8fc4'; c.fillRect(T.x + T.w * s - 4, 0, 8, T.y + 10); }
        if (var_('tabela')) dokuz(c, 'tabela', T.x, T.y, T.w, T.h, 24, V.kT); else { kutu(c, T.x, T.y, T.w, T.h, 18, '#6dbbe6'); kutu(c, T.x + 11, T.y + 11, T.w - 22, T.h - 22, 10, '#fff7e3'); }
        if (V.menu) { c.fillStyle = '#1e4e79'; c.textAlign = 'center'; c.textBaseline = 'middle'; const p = T.h * 0.42; c.font = `700 ${p}px ${YAZI}`; c.font = `700 ${p * Math.min(1, V.yuz.ic * 0.92 / c.measureText('Mısırcı Top').width)}px ${YAZI}`; c.fillText('Mısırcı Top', T.x + T.w / 2, T.y + T.h * 0.52); }
        if (V.tente.var) tenteCiz(c);
    }
    function tenteCiz(c) {
        const T = V.tente, k = T.w / 684, ey = T.h / (114 * k);
        if (!ciz(c, 'tente', T.x, T.y, k, { ey })) for (let i = 0; i < 12; i++) kutu(c, T.x - T.w / 2 + i * T.w / 12, T.y, T.w / 12, T.h, 8, i % 2 ? '#fff' : '#7cc4ea');
    }
    /** Taş meydan: resim ince şeritler hâlinde, uzakta küçük yakında büyük çizilir (duvar gibi durmasın) */
    function zeminCiz(c, y0) {
        // Önce yatay sıkıştırılmamış, dikey yarıya inmiş kopya: uzak şeritlerde ince derz kırık çizgiye dönmesin
        const t = TABLO.tek.zemin, o = t[0] / t[2], ust = 6 * o, boy = Math.floor((t[3] - 15) * o);
        const kucult = (r, w, h, sy, sh) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const q = k.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(r, 0, sy, r.width, sh, 0, 0, w, h); return k; };
        const L = [kucult(GORSEL.resim('zemin'), t[0], boy, ust, boy)];
        for (let i = 0; i < 3; i++) L.push(kucult(L[i], L[i].width >> 1, L[i].height >> 1, 0, L[i].height));
        const adim = 1 / V.o;
        for (let y = y0, v = 0; y < V.h; y += adim) {
            const k = (0.34 + 0.0060 * (y - y0) / V.S) * V.S, en = 768 * k, dv = adim / (k * 0.56) * o, m = clamp(Math.round(Math.log2(dv)), 0, 3), r = L[m], h = r.height, d = dv * h / boy, sy = Math.min(h - d, (v % boy) * h / boy);
            for (let x = V.w / 2 - Math.ceil(V.w / 2 / en + 0.5) * en; x < V.w; x += en) if (x + en > 0) c.drawImage(r, 0, sy, r.width, Math.max(1, d), x, y, en + 0.6, adim * 1.5);
            v += dv;
        }
    }
    function golge(c, x, y, r, a) { c.fillStyle = `rgba(52,38,60,${a})`; c.beginPath(); c.ellipse(x, y, r, r * 0.13, 0, 0, 7); c.fill(); }
    /** Çerçeveyi köşeleri bozmadan esnetir (dokuz dilim); pay: köşe, çizim pikseli */
    function dokuz(c, ad, x, y, w, h, pay, k) {
        const p = TABLO.kare[ad], r = GORSEL.resim(p[0]), o = p[3] / p[7], s = pay * o, d = pay * k, X = [[0, s, x, d], [s, p[3] - 2 * s, x + d, w - 2 * d], [p[3] - s, s, x + w - d, d]], Y = [[0, s, y, d], [s, p[4] - 2 * s, y + d, h - 2 * d], [p[4] - s, s, y + h - d, d]];
        for (const [sx, sw, dx, dw] of X) for (const [sy, sh, dy, dh] of Y) c.drawImage(r, p[1] + sx, p[2] + sy, sw, sh, dx, dy, dw + 0.4, dh + 0.4);
    }
    function tava(c, P) {
        const r = V.pay * 1.7 + 8, g = c.createLinearGradient(0, P.y, 0, P.y + P.h);
        g.addColorStop(0, '#d8935f'); g.addColorStop(0.5, '#a9643b'); g.addColorStop(1, '#8a4d2b');
        c.save(); c.shadowColor = 'rgba(40,20,10,.35)'; c.shadowBlur = 12 * V.o; c.shadowOffsetY = 3 * V.o; kutu(c, P.x, P.y, P.w, P.h, r, g); c.restore();
        const q = V.pay * 0.55; kutu(c, P.x + q, P.y + q, P.w - 2 * q, P.h - 2 * q, r - q, '#5e3822');
        for (let i = 0; i < V.N * V.N; i++) { const [x, y] = orta(i), h = V.hucre; kutu(c, x - h * 0.455, y - h * 0.455, h * 0.91, h * 0.91, h * 0.3, '#4c2c19'); }
        c.strokeStyle = 'rgba(255,226,190,.55)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(P.x + 2, P.y + 2, P.w - 4, P.h - 4, r - 2); c.stroke();
    }

    /* ── Taneler: motorun tahtası hemen değişir, görüntü arkadan yetişir (düşme en çok ~0,35 sn) ── */
    let TANE = new Map();                                        // kimlik → { y: sıra (kesirli), v: hız, gec, k: büyüklük, sx }
    const EFEKT = { ucan: [], parca: [], yazi: [], silkele: null, kovaK: 0, parla: 0 };
    function tahtaKur(O, dusme) {
        TANE = new Map();
        O.tahta.forEach((t, i) => TANE.set(t.id, { y: Math.floor(i / O.N) - (dusme && !DURGUN.matches ? O.N + 1 + (i % O.N) * 0.35 : 0), v: 0, gec: 0, x: i % O.N }));
        Object.assign(EFEKT, { ucan: [], parca: [], yazi: [], silkele: null, kovaK: 0 });
    }
    function dusur(O, olay) {
        for (const p of olay.yol) TANE.delete(p.id);
        const gec = DURGUN.matches ? 0 : 0.10;
        for (const d of olay.dusen) { const q = TANE.get(d.id); if (q) { q.gec = gec; q.v = 0; } }
        for (const y of olay.yeni) TANE.set(O.tahta[y.i].id, { y: Math.floor(y.i / O.N) - y.ust, v: 0, gec: gec + 0.02 * y.ust, x: y.i % O.N });
        tanelerEsitle(O);
    }
    /** Motorda olup görüntüde olmayan (ya da tersi) tane kalmasın */
    function tanelerEsitle(O) {
        const var2 = new Set(O.tahta.map((t) => t.id));
        for (const k of TANE.keys()) if (!var2.has(k)) TANE.delete(k);
        O.tahta.forEach((t, i) => { if (!TANE.has(t.id)) TANE.set(t.id, { y: Math.floor(i / O.N), v: 0, gec: 0, x: i % O.N }); });
    }
    function taneAdim(O, dt) {
        O.tahta.forEach((t, i) => {
            const q = TANE.get(t.id), r = Math.floor(i / O.N), c = i % O.N;
            if (!q) return;
            q.x += (c - q.x) * Math.min(1, dt * 14);
            if (Math.abs(c - q.x) < 0.01) q.x = c;
            if (q.gec > 0) { q.gec -= dt; return; }
            if (DURGUN.matches) { q.y = r; return; }
            if (q.y > r) { q.y += (r - q.y) * Math.min(1, dt * 14); if (q.y - r < 0.01) q.y = r; return; }
            if (q.y < r || q.v) {
                q.v += 62 * dt; q.y += q.v * dt;
                if (q.y >= r) { q.y = r; q.v = q.v > 6 ? -q.v * 0.16 : 0; }
            }
        });
    }
    const taneAdi = (t) => (t.altin ? 'tane_altin' : t.v <= 3 ? 'tane_acik' : t.v <= 6 ? 'tane_orta' : 'tane_koyu');
    const DUZ = { tane_acik: '#ffe68a', tane_orta: '#ffc93a', tane_koyu: '#f39a2e', tane_altin: '#ffd23a' };
    /** yazi: rakam da basılır (seçili tanede ayrı çizilir: ışık çizgisi rakamın altından geçer) */
    function tane(c, t, x, y, h, k = 1, don = 0, yazi = false) {
        const ad = taneAdi(t), g = t.altin ? 1.3 : 1.12;
        bas(c, ad + (yazi ? t.v : ''), x, y, h * g, h * g, (q) => {
            if (t.altin) hale(q, V.hucre);
            if (!ciz(q, ad, 0, 0, V.hucre * 0.0133)) kutu(q, -V.hucre * 0.44, -V.hucre * 0.44, V.hucre * 0.88, V.hucre * 0.88, V.hucre * 0.26, DUZ[ad]);
            if (yazi) rakam(q, t.v, 0, 0, V.hucre);
        }, k, don);
    }
    /** Altın tane 4-6 tanesiyle aynı sarıdadır: onu ışıklı çerçevesi ve köşesindeki yıldız ayırır */
    function hale(c, h) {
        c.save(); c.shadowColor = '#ffc21a'; c.shadowBlur = h * 0.13 * V.o; c.fillStyle = '#ffdc55';
        c.beginPath(); c.roundRect(-h * 0.485, -h * 0.485, h * 0.97, h * 0.97, h * 0.33); c.fill(); c.fill(); c.restore();
    }
    function yildizCiz(c, x, y, h) {
        const r = ORTAK.resim('yildiz'), b = h * 0.42;
        if (r) bas(c, 'yildiz', x + h * 0.33, y - h * 0.34, b * 1.3, b * 1.3, (q) => {
            const f = Math.max(1.2, h * 0.032);                    // koyu kenar: sarı yıldız sarı tanede seçilsin
            for (let i = 0; i < 12; i++) q.drawImage(r, Math.cos(i * PI2 / 12) * f - b / 2, Math.sin(i * PI2 / 12) * f - b / 2, b, b);
            q.globalCompositeOperation = 'source-in'; q.fillStyle = '#8a4a08'; q.fillRect(-b, -b, 2 * b, 2 * b); q.globalCompositeOperation = 'source-over';
            q.drawImage(r, -b / 2, -b / 2, b, b);
        });
    }
    function rakam(c, v, x, y, h, k = 1) {
        const p = h * 0.52 * k;
        c.font = `700 ${p}px ${YAZI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = KAHVE;
        c.fillText(v, x, y + p * 0.04);
        if (v === 6 || v === 9) { const w = p * 0.40; c.beginPath(); c.roundRect(x - w / 2, y + p * 0.45, w, Math.max(2, p * 0.08), p * 0.04); c.fill(); }
    }
    /** Tanıtım: iki zıplama, kısa ara, iki zıplama daha (0-1) */
    const zipla = (t) => { const u = t % 1.7; return u < 0.2 || u > 1.1 ? 0 : Math.abs(Math.sin((u - 0.2) / 0.45 * Math.PI)); };
    function taneler(c, O, d) {
        const h = V.hucre, P = V.pano, secili = new Map(O.zincir.map((i, s) => [i, s])), t = d.t;
        const tanit = d.tanit > 0.1, z = tanit && !DURGUN.matches ? zipla(d.tanit) : 0;
        c.save(); if (!tanit) { c.beginPath(); c.roundRect(P.x + 3, P.y + 3, P.w - 6, P.h - 6, V.pay * 1.7 + 6); c.clip(); }      // tanıtımda taneler yerindedir: üst sıradaki altın tane tavadan taşarak zıplar
        const yer = O.tahta.map((n, i) => {
            const q = TANE.get(n.id), s = secili.has(i);
            let x = V.tx + ((q ? q.x : i % O.N) + 0.5) * h, y = V.ty + ((q ? q.y : Math.floor(i / O.N)) + 0.5) * h, k = s ? 1.08 : 1, don = 0;
            const E = EFEKT.silkele;
            if (E && E.kim.has(n.id)) x += Math.sin(E.t * 42) * h * 0.09 * (1 - E.t / 0.42);
            if (d.ipucu && d.ipucu.yol.includes(i)) { const u = d.ipucu.hepsi ? 1 : d.ipucu.yol[0] === i ? 1 : 0; if (u) { k *= 1 + 0.07 * Math.abs(Math.sin(t * 6)); don = 0.09 * Math.sin(t * 11); } }
            if (d.basili === i && !s) k *= 0.95;
            if (n.altin && !s) { y -= z * h * 0.26; k *= 1 + 0.12 * z; }
            return { n, i, x, y, k, don, s };
        });
        for (const q of yer) if (!q.s && !q.n.altin) tane(c, q.n, q.x, q.y, h, q.k, q.don, true);
        for (const q of yer) if (!q.s && q.n.altin) tane(c, q.n, q.x, q.y, h, q.k, q.don, true);
        for (const q of yer) if (q.s) {
            if (q.n.altin) tane(c, q.n, q.x, q.y, h, q.k * 0.94);       // çerçevesi geniştir: beyaz seçim halkası üstte kalır
            c.save(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(3, h * 0.07); c.shadowColor = '#fff2a8'; c.shadowBlur = 10 * V.o; c.beginPath(); c.roundRect(q.x - h * 0.475, q.y - h * 0.475, h * 0.95, h * 0.95, h * 0.30); c.stroke(); c.restore();
            if (!q.n.altin) tane(c, q.n, q.x, q.y, h, q.k * 0.94);
        }
        if (d.ipucu) isikYolu(c, d.ipucu.hepsi ? d.ipucu.yol : [], 0.55 + 0.35 * Math.sin(t * 6), true);
        isikYolu(c, O.zincir, 0.95);
        if (d.el && d.el.yol.length > 1) isikYolu(c, d.el.yol, 0.6 * d.el.alfa, true, d.el.u);
        const cizgili = new Set([...(d.el ? d.el.yol : []), ...(d.ipucu && d.ipucu.hepsi ? d.ipucu.yol : [])]);
        for (const q of yer) {
            if (q.s) rakam(c, q.n.v, q.x, q.y, h, 1.08);
            else if (cizgili.has(q.i)) rakam(c, q.n.v, q.x, q.y, h);          // ışık çizgisi rakamı örtmesin
            if (q.n.altin) { const a = DURGUN.matches ? 0.8 : 0.5 + 0.5 * Math.sin(t * 4 + q.i); yildizCiz(c, q.x, q.y, h); ciz(c, 'parilti_0', q.x - h * 0.36, q.y + h * 0.30, h / 34 * 0.42 * (0.7 + 0.4 * a), { alfa: 0.5 + 0.5 * a }); }
            if (d.ipucu && d.ipucu.yol.includes(q.i) && (d.ipucu.hepsi || d.ipucu.yol[0] === q.i)) { c.strokeStyle = `rgba(255,255,255,${0.55 + 0.4 * Math.sin(t * 6)})`; c.lineWidth = 4; c.beginPath(); c.roundRect(q.x - h * 0.46, q.y - h * 0.46, h * 0.92, h * 0.92, h * 0.28); c.stroke(); }
        }
        c.restore();
        if (d.imlec >= 0) { const [x, y] = orta(d.imlec); for (const [r, g] of [['#1e4e79', 7], ['#ffffff', 3.5]]) { c.strokeStyle = r; c.lineWidth = g; c.beginPath(); c.roundRect(x - h * 0.49, y - h * 0.49, h * 0.98, h * 0.98, h * 0.26); c.stroke(); } }
    }
    /** Tanelerin ortasından geçen ışık çizgisi; u: yolun ne kadarı (0-1) */
    function isikYolu(c, yol, alfa, kesik, u = 1) {
        if (yol.length < 2) return;
        const L = kismi(yol, u);
        c.save(); c.lineCap = c.lineJoin = 'round'; c.globalAlpha *= clamp(alfa, 0, 1);
        for (const [r, k] of [['rgba(255,214,84,.65)', 0.30], ['#fffdf0', 0.15]]) { c.strokeStyle = r; c.lineWidth = V.hucre * k * (kesik ? 0.85 : 1); c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); }
        c.restore();
    }
    function kismi(yol, u) {
        const P = yol.map(orta), n = (P.length - 1) * clamp(u, 0, 1), t = Math.floor(n), L = P.slice(0, t + 1);
        if (t < P.length - 1) { const a = P[t], b = P[t + 1], f = n - t; L.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
        return L;
    }

    /* ── Kova: önü pencereli; içine düşen her mısır görünür ── */
    let YER = [];
    function kovaYerleri(n) {
        V.gerek = n;
        for (let s = 26; s > 9; s -= 0.5) if (yigin(s, n + 4, n)) return;
    }
    /** s boyunda en az n mısır kovaya (ağzından en çok 30 birim taşarak) sığıyorsa yerlerini yazar */
    function yigin(s, n, tohum) {
        const dx = s * 0.80, dy = s * 0.64, R = M.rastgele(tohum + 5);
        YER = [];
        for (let z = 17 + s * 0.42, r = 0; z < 120; z += dy, r++) {
            const en = z < 86 ? 2 * (34 + 13 * z / 93) - s * 0.9 : (94 - s) * Math.sqrt(1 - (z - 86) / 40), k = Math.max(1, Math.floor(en / dx) + (r % 2));
            const L = Array.from({ length: k }, (_, i) => ({ x: (i - (k - 1) / 2) * (k > 1 ? Math.min(dx * 1.15, en / (k - 1)) : 0) + (R() - 0.5) * 3, y: -z - 2 + (R() - 0.5) * 2.5, k: s / 44, i: Math.floor(R() * 4), don: (R() - 0.5) * 1.6 }));
            for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
            YER.push(...L);
        }
        return YER.length >= n;
    }
    const kovaYeri = (i) => { const q = YER[Math.min(i, YER.length - 1)], K = V.kova; return [K.x + q.x * K.k, K.y + q.y * K.k]; };
    function misir(c, i, x, y, k, don, alfa) { if (!ciz(c, 'misir_' + i, x, y, k, { don, alfa })) { c.save(); c.globalAlpha *= alfa === undefined ? 1 : alfa; c.fillStyle = '#fffdf0'; c.strokeStyle = '#b98a3c'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 19 * k, 0, 7); c.fill(); c.stroke(); c.restore(); } }
    /** gerek 0: menüdeki süs kova, sayaçsız */
    function kova(c, dolu, gerek) {
        const K = V.kova, z = EFEKT.kovaK, ex = 1 + 0.07 * z, ey = 1 - 0.07 * z;
        golge(c, K.x, K.y, 46 * K.k, 0.24);
        const g = 124 * K.k, b = 250 * K.k, n = Math.min(dolu, YER.length);
        c.save(); c.translate(K.x, K.y); c.scale(ex, ey);
        bas(c, 'kova' + n, 0, 0, g, b, (q) => {
            q.scale(K.k, K.k);
            if (!ciz(q, 'kova_arka', 0, 0, 1)) { q.fillStyle = '#8fc3e0'; q.beginPath(); q.moveTo(-46, -92); q.lineTo(46, -92); q.lineTo(34, 0); q.lineTo(-34, 0); q.fill(); }
            for (let i = 0; i < n; i++) misir(q, YER[i].i, YER[i].x, YER[i].y, YER[i].k, YER[i].don);
            ciz(q, 'kova_on', 0, 0, 1);
        }, 1);
        c.restore();
        if (!gerek) return;
        const p = Math.max(15, 15.5 * K.k), s = gerek === Infinity ? String(dolu) : `${Math.min(dolu, gerek)}/${gerek}`;
        c.font = `700 ${p}px ${YAZI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        const w = c.measureText(s).width + p * 1.1, y = K.y - 7 * K.k - p * 0.25;
        kutu(c, K.x - w / 2 - 1.5, y - p * 0.75 - 1.5, w + 3, p * 1.5 + 3, 99, '#1e4e79'); kutu(c, K.x - w / 2, y - p * 0.75, w, p * 1.5, 99, '#fff7e3');
        c.fillStyle = '#1e4e79'; c.fillText(s, K.x, y + p * 0.05);
    }

    /* ── Uçan mısırlar, parçacıklar, yazılar ── */
    /** Patlama olayı → tane kabarır, mısır olur, yay çizip kovaya uçar. ilk: kovadaki sıra */
    function patlat(olay, ilk, islem) {
        const D = DURGUN.matches; let s = ilk, x = 0, y = 0;
        olay.yol.forEach((p, n) => {
            const [a, b] = orta(p.i); x += a; y += b;
            for (let k = 0; k < (p.altin ? 3 : 1); k++) {
                EFEKT.ucan.push({ tane: k ? null : p, x0: a, y0: b, sira: s++, t: -(D ? 0 : n * 0.055 + k * 0.05), son: D ? 0.22 : rand(0.50, 0.62), i: (p.id + k) % 4, don: rand(-7, 7), yuk: rand(0.8, 1.3), dx: (k - 1) * (p.altin ? 0.18 : 0) });
            }
            kivilcim(a, b, D ? 1 : p.altin ? 7 : 4, D ? 0 : n * 0.055);
        });
        x /= olay.yol.length; y /= olay.yol.length;
        yazi('+' + olay.puan, x, y);
        if (islem) yazi(islem, x, y - V.hucre * 0.62, 0.8);
        EFEKT.parla = 1.1;
    }
    function yazi(s, x, y, boy = 1) { EFEKT.yazi.push({ s, x, y, t: 0, boy }); }
    function kivilcim(x, y, n, gec = 0, guc = 1) { for (let i = 0; i < n; i++) { const a = rand(0, PI2), v = rand(60, 190) * guc * V.S; EFEKT.parca.push({ ad: 'parilti_' + (i % 3), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 160, t: -gec, son: rand(0.35, 0.65), k: rand(0.35, 0.7) * V.hucre / 60, don: rand(-4, 4), sol: true }); } }
    function konfeti(n) {
        const K = V.kova;
        if (DURGUN.matches) n = Math.min(n, 8);
        for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + rand(-0.75, 0.75), v = rand(300, 760) * Math.sqrt(V.h / 676) * (V.dar ? 0.6 : 1), m = i % 4 === 0; EFEKT.parca.push({ ad: m ? 'misir_' + (i % 3) : 'konfeti_' + (i % 6), x: K.x, y: K.y - 96 * K.k, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, t: -rand(0, 0.35), son: rand(1.5, 2.3), k: m ? 0.55 * K.k : clamp(1.1 * V.S, 0.8, 1.7), don: rand(-6, 6) }); }
    }
    const hiz = (u) => 1 - (1 - u) ** 2;
    /** inen: kovaya varan her mısır için çağrılır */
    function efektAdim(dt, inen) {
        for (const p of EFEKT.ucan) { const once = p.t; p.t += dt; if (once <= 0 && p.t > 0) { p.basladi = true; if (inen) inen('patla', p); } if (p.t >= p.son && !p.indi) { p.indi = true; EFEKT.kovaK = 1; if (inen) inen('indi', p); } }
        EFEKT.ucan = EFEKT.ucan.filter((p) => !p.indi);
        for (const p of EFEKT.parca) { p.t += dt; if (p.t > 0) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
        EFEKT.parca = EFEKT.parca.filter((p) => p.t < p.son && p.y < V.h + 60);
        for (const y of EFEKT.yazi) y.t += dt;
        EFEKT.yazi = EFEKT.yazi.filter((y) => y.t < 1);
        EFEKT.kovaK = Math.max(0, EFEKT.kovaK - dt * 6); EFEKT.parla = Math.max(0, EFEKT.parla - dt);
        if (EFEKT.silkele && (EFEKT.silkele.t += dt) > 0.42) EFEKT.silkele = null;
    }
    function efektCiz(c) {
        const h = V.hucre;
        for (const p of EFEKT.ucan) {
            if (p.t <= 0) { if (p.tane) { const u = clamp(1 + p.t / 0.12, 0, 1); tane(c, p.tane, p.x0, p.y0, h, 1 + 0.16 * u, 0.10 * Math.sin(p.t * 60) * u, true); } continue; }
            const u = clamp(p.t / p.son, 0, 1), e = u * u * (3 - 2 * u), [x1, y1] = kovaYeri(p.sira), son = YER[Math.min(p.sira, YER.length - 1)].k * V.kova.k, bas = h / 48 * 1.05, k = u < 0.18 ? bas * (0.5 + 0.7 * hiz(u / 0.18)) : bas * 1.2 + (son - bas * 1.2) * ((u - 0.18) / 0.82);
            const yay = Math.max(h * 0.9, Math.abs(y1 - p.y0) * 0.22) * p.yuk;
            misir(c, p.i, p.x0 + (x1 - p.x0) * e + p.dx * h * Math.sin(Math.PI * u), p.y0 + (y1 - p.y0) * e - Math.sin(Math.PI * u) * yay, k, p.don * u);
        }
        for (const p of EFEKT.parca) if (p.t > 0) { const u = p.t / p.son; ciz(c, p.ad, p.x, p.y, p.k * (p.sol ? 1 - 0.7 * u : 1), { don: p.don * p.t, alfa: p.sol ? 1 - u : clamp((1 - u) * 4, 0, 1) }); }
        for (const y of EFEKT.yazi) {
            const p = clamp(h * 0.5, 24, 54) * y.boy * Math.min(1, 0.6 + y.t * 4);
            c.save(); c.globalAlpha *= clamp((1 - y.t) / 0.3, 0, 1); c.font = `700 ${p}px ${YAZI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
            c.lineWidth = p * 0.24; c.strokeStyle = KAHVE; const Y = Math.max(V.pano.y + p * 0.6, y.y) - y.t * h * 0.9, e = c.measureText(y.s).width / 2 + 6, X = clamp(y.x, Math.min(V.w / 2, e), Math.max(V.w / 2, V.w - e)); c.strokeText(y.s, X, Y); c.fillStyle = '#ffffff'; c.fillText(y.s, X, Y); c.restore();
        }
    }

    /* ── Ocak alevleri ── */
    const ALEV = Array.from({ length: M.ALEV }, () => ({ yanik: true, t: 9 }));
    function alevAyar(n, sessiz) { ALEV.forEach((a, i) => { const y = i < n; if (a.yanik !== y || sessiz) { a.yanik = y; a.t = sessiz ? 9 : 0; } }); }
    function alevler(c, t, dt) {
        ALEV.forEach((a, i) => {
            a.t += dt;
            const q = V.alev[i], u = Math.min(1, a.t / 0.35), s = DURGUN.matches ? 0 : Math.sin(t * 7 + i * 1.9) * 0.04, ad = a.yanik ? 'alev_' + (DURGUN.matches ? 0 : Math.floor(t * 5 + i * 0.7) % 2) : 'alev_sonuk';
            const buyu = a.yanik ? 0.4 + 0.6 * u + 0.35 * Math.sin(Math.PI * u) : 1;
            if (a.yanik) bas(c, 'isik', q.x, q.y - 26 * q.k, 84 * q.k, 84 * q.k, (z) => { const g = z.createRadialGradient(0, 0, 0, 0, 0, 40 * q.k); g.addColorStop(0, 'rgba(255,179,71,.38)'); g.addColorStop(1, 'rgba(255,150,40,0)'); z.fillStyle = g; z.fillRect(-42 * q.k, -42 * q.k, 84 * q.k, 84 * q.k); }, u);
            c.save(); c.translate(q.x, q.y); c.scale(1 - s, (1 + s) * buyu);
            bas(c, ad, 0, 0, 54 * q.k, 112 * q.k, (z) => { z.scale(q.k, q.k); if (!ciz(z, ad, 0, 0, 1)) { z.fillStyle = a.yanik ? '#ff8a2a' : '#8fa3b3'; z.beginPath(); z.arc(0, a.yanik ? -20 : -8, a.yanik ? 15 : 8, 0, 7); z.fill(); } }, 1);
            c.restore();
        });
    }

    /* ── Mısırcı Top ── */
    const TOP = { his: '', t: 0 };
    function topHis(h) { TOP.his = h; TOP.t = 0; }
    const HIS = { sevinc: [0.9, 4, 9], zafer: [2.6, 4, 9], saskin: [1.1, 2, 3], salla: [1.1, 2, 9] };
    function topCiz(c, t, dt, K = V.top) {
        TOP.t += dt;
        const H = HIS[TOP.his];
        if (H && TOP.t > H[0]) TOP.his = '';
        const ad = TOP.his ? `top_${TOP.his === 'zafer' ? 'sevinc' : TOP.his}_${DURGUN.matches ? 1 : Math.floor(TOP.t * H[2]) % H[1]}` : 'top_dur_' + (DURGUN.matches ? 0 : [0, 1, 0, 3, 0, 1, 2, 3][Math.floor(t * 2.6) % 8]);
        golge(c, K.x, K.y - 1, 26 * K.k, 0.24);
        ciz(c, ad, K.x, K.y, K.k, { aynala: K.ayna });
    }

    /* ── Bütün sahne ── */
    const BULUT = [[0.08, 0.13, 0.9, 0], [0.86, 0.20, 0.75, 1], [0.30, 0.26, 0.55, 2], [0.68, 0.09, 0.6, 3], [0.97, 0.36, 0.5, 2]];
    /** Çark: gövde sabit, çember döner, kabinler dik asılır */
    function cark(c, t, b) {
        const K = V.oyuncak, gece = BOLGE[b - 1].gece;
        if (!K || !BOLGE[b - 1].oyuncak.includes('cark')) return;
        const k = K.k * 0.80, x = K.x - (gece ? 40 * K.k : 0), y = K.y - 300 * k, a = DURGUN.matches ? 0.2 : t * 0.12 * (1 + 5 * Math.min(1, EFEKT.parla));
        if (!var_('cark')) return;
        bas(c, 'ayak', x, y, 320 * k, 660 * k, (q) => ciz(q, 'cark_ayak', 0, 0, k)); bas(c, 'cark', x, y, 424 * k, 424 * k, (q) => ciz(q, 'cark', 0, 0, k), 1, a);
        for (let i = 0; i < 8; i++) { const q = a + i * PI2 / 8; bas(c, 'kabin' + (i % 2), x + 190 * k * Math.cos(q), y + 190 * k * Math.sin(q), 72 * k, 130 * k, (z) => ciz(z, 'kabin_' + (i % 2), 0, 0, k * 0.86), 1, DURGUN.matches ? 0 : 0.06 * Math.sin(t * 1.4 + i)); }
        if (gece) for (let i = 0; i < 16; i++) { const q = a + i * PI2 / 16; ampul(c, x + 190 * k * Math.cos(q), y + 190 * k * Math.sin(q), 5 * k, true); }
    }
    function ampul(c, x, y, r, yanik) {
        bas(c, 'ampul' + yanik + r, x, y, r * 4.4, r * 4.4, (q) => {
            if (yanik) { q.fillStyle = 'rgba(255,214,90,.34)'; q.beginPath(); q.arc(0, 0, r * 2.1, 0, 7); q.fill(); }
            q.fillStyle = yanik ? '#fff3b0' : '#d9b65a'; q.strokeStyle = 'rgba(120,80,20,.55)'; q.lineWidth = Math.max(0.8, r * 0.2); q.beginPath(); q.arc(0, 0, r, 0, 7); q.fill(); q.stroke();
        });
    }
    function ampuller(c, t) {
        const T = V.tabela, k = V.kT, p = 6.2 * k, r = 3.3 * k, x0 = T.x + p + 8 * k, x1 = T.x + T.w - p - 8 * k, y0 = T.y + p, y1 = T.y + T.h - p, L = [], n = Math.max(4, Math.round((x1 - x0) / (25 * k))), m = Math.max(2, Math.round((T.h - 40 * k) / (22 * k)));
        for (let i = 0; i <= n; i++) L.push([x0 + (x1 - x0) * i / n, y0]);
        for (let i = 1; i < m; i++) L.push([T.x + T.w - p, y0 + 9 * k + (y1 - y0 - 18 * k) * i / m]);
        for (let i = n; i >= 0; i--) L.push([x0 + (x1 - x0) * i / n, y1]);
        for (let i = m - 1; i > 0; i--) L.push([T.x + p, y0 + 9 * k + (y1 - y0 - 18 * k) * i / m]);
        const hizli = EFEKT.parla > 0, s = DURGUN.matches ? 0 : Math.floor(t * (hizli ? 12 : 1.6));
        L.forEach(([x, y], i) => ampul(c, x, y, r, hizli ? (i + s) % 3 !== 0 : (i + s) % 2 === 0));
    }
    /** O: motor durumu (yoksa yalnız sahne); d: { t, dt, bolge, kovada, ipucu, el, imlec, basili } */
    function sahne(c, O, d) {
        const { t, dt, bolge } = d, B = BOLGE[bolge - 1];
        gokHazirla(bolge); onHazirla(bolge);
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(GOK, 0, 0); c.setTransform(V.o, 0, 0, V.o, 0, 0);
        const kb = clamp(V.w / 900, 0.5, 1.6);
        BULUT.forEach(([x, y, k, i], n) => { if (!var_('bulut_' + i)) return; const en = 260 * kb, X = ((x * V.w + (DURGUN.matches ? 0 : t * (5 + n * 1.5))) % (V.w + 2 * en)) - en * 0.5; if (X > -en && X < V.w + en) { c.globalAlpha = B.bulut; bas(c, 'bulut' + n, X, y * V.ufukY + 40 * kb, 230 * k * kb, 130 * k * kb, (q) => ciz(q, 'bulut_' + i, 0, 0, k * kb)); c.globalAlpha = 1; } });
        if (V.oyuncak && var_('sus_balon')) {                                   // sağ gökte süzülen balon demeti
            const k = V.S * 1.15, s = DURGUN.matches ? 0 : Math.sin(t * 0.5), x = Math.min(V.w - 60 * k, V.top.x + 30 * k) - 26 * k * s, y = V.ufukY - 235 * V.S + 12 * k * (DURGUN.matches ? 0 : Math.sin(t * 0.8));
            bas(c, 'balon', x, y, 220 * k, 260 * k, (q) => ciz(q, 'sus_balon', 0, 0, k), 1, 0.05 * s);
        }
        cark(c, t, bolge);
        c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(ON, 0, 0); c.setTransform(V.o, 0, 0, V.o, 0, 0);
        if (V.sade) return;
        ampuller(c, t);
        if (!O) return;
        taneler(c, O, d);
        alevler(c, t, dt);
        kova(c, d.kovada, V.menu ? 0 : O.gerek); topCiz(c, t, dt);
        efektCiz(c);
        if (d.el && d.el.yol.length) { const L = kismi(d.el.yol, d.el.u), p = L[L.length - 1], k = V.hucre / 60 * 1.05; c.save(); c.globalAlpha *= d.el.alfa; if (!ciz(c, 'el', p[0], p[1] + V.hucre * 0.06, k)) { c.fillStyle = 'rgba(255,255,255,.9)'; c.strokeStyle = KAHVE; c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], 14, 0, 7); c.fill(); c.stroke(); } c.restore(); }
    }

    kok.PatlatmaCizim = {
        V, TOP, EFEKT, DURUM, DURGUN, GORSEL, hazir, yerlesim, bolgeYukle, orta, hucre, sahne, tahtaKur, dusur, tanelerEsitle, taneAdim, patlat, yazi, kivilcim, konfeti, efektAdim, alevAyar, topHis, topCiz, kovaYerleri, ALEVLER: ALEV,
        silkele: (O, yol) => { EFEKT.silkele = { t: 0, kim: new Set(yol.map((i) => O.tahta[i].id)) }; },
        oturdu: () => [...TANE.values()].every((q) => !q.v && q.gec <= 0 && q.y % 1 === 0),
        durgun: () => [...TANE.values()].every((q) => !q.v && q.gec <= 0) && !EFEKT.ucan.length,
        taneYeri: (id) => TANE.get(id),
    };
}(window));
