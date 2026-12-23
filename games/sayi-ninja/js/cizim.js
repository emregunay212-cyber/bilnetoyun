/* ============================================
   Sayı Ninja görünüşü — yerleşim, bahçe, fenerler, Zıp, ışık şeridi (kurallar: motor.js, akış: ../game.js)
   --------------------------------------------
   Resimler Blender'dan: tools/blender/oyunlar/sayi-ninja.py. Işık halesi, şerit ve yazılar kodla çizilir.
   Bahçe (gök + tepeler + ağaçlar) bir kez ayrı tuvale çizilir; her karede yalnız kopyalanır.
   ============================================ */
/* global OyunGorsel, SayiMotor */
(function (kok) {
    'use strict';
    const M = SayiMotor, { rand, clamp } = EduKit;
    const AD = 'sayi-ninja', GORSEL = OyunGorsel.ac(AD, { once: ['fener', 'zip', 'ufak'] });
    const TEK = window.OYUN_GORSEL[AD].tek;
    const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
    const YAZI = 'Fredoka, Nunito, system-ui, sans-serif', MUREKKEP = '#22313a';
    const BAHCE = {
        bambu: { gok: ['#b7ddd2', '#eef6e6'], gunes: 'rgba(255,252,226,.85)', ucan: ['yaprak_0'], hale: 0.75 },
        kiraz: { gok: ['#cfe0ee', '#fdf1ee'], gunes: 'rgba(255,246,236,.9)', ucan: ['kiraz_0', 'kiraz_1'], hale: 0.75 },
        gol: { gok: ['#a9d8de', '#eaf6f0'], gunes: 'rgba(255,255,240,.8)', ucan: ['yaprak_0', 'kiraz_1'], hale: 0.75 },
        akca: { gok: ['#cfe3e0', '#fff1d9'], gunes: 'rgba(255,240,205,.95)', ucan: ['yaprak_1'], hale: 0.8 },
        senlik: { gok: ['#5f64b0', '#cfc3ea'], gunes: 'rgba(255,236,200,.55)', ucan: [], hale: 1 },
    };

    /* ── Yerleşim: hepsi css pikseli ── */
    const V = { w: 0, h: 0, o: 1, dik: false, yatik: false, yer: 0, ust: 0, r: 34, zk: 2, durakX: 0, durakY: 0, alan: null };
    function yerlesim(cv, w, h) {
        Object.assign(V, { w, h, o: Math.min(2, window.devicePixelRatio || 1), dik: h > w, yatik: h <= 430 });
        cv.width = Math.round(w * V.o); cv.height = Math.round(h * V.o);
        cv.style.width = w + 'px'; cv.style.height = h + 'px';
        const k = Math.min(w, h);
        V.yer = Math.round(h * (V.yatik ? 0.92 : 0.90));
        V.r = clamp(k * 0.085, V.yatik ? 30 : 34, 58);
        V.ust = V.yatik ? 60 : 124;
        V.zk = clamp(k / 285, 1.3, 2.45);
        V.durakX = w / 2; V.durakY = V.yer - 24 * V.zk;
        V.alan = { w, h, ust: V.ust, alt: V.yer - (V.yatik ? 26 : 0.55 * 34 * V.zk), r: V.r, engel: { x: V.durakX - 5 * V.zk, w: 27 * V.zk, ust: V.durakY - 58 * V.zk } };
        arka.anahtar = '';
        gokYerleri();
    }

    /* ── Bahçe ── */
    const arka = { cv: document.createElement('canvas'), on: document.createElement('canvas'), anahtar: '' };
    const adlar = (b) => ['uzak_' + b, 'yan_' + b, 'on_' + b, 'durak_' + b];
    const bahceYukle = (b) => Promise.all(adlar(b).map(GORSEL.yukle));
    function tekCiz(c, ad, x, y, s, ayna) {
        const r = GORSEL.resim(ad), t = TEK[ad];
        if (!r || !t) return;
        c.save(); c.translate(x, y); if (ayna) c.scale(-1, 1);
        c.drawImage(r, -t[4] * s, -t[5] * s, t[2] * s, t[3] * s);
        c.restore();
    }
    function arkaHazirla(b) {
        const var_ = adlar(b).filter((a) => GORSEL.resim(a)).length, an = b + var_ + V.w + 'x' + V.h + '@' + V.o;
        if (arka.anahtar === an) return;
        arka.anahtar = an;
        for (const c of [arka.cv, arka.on]) { c.width = Math.round(V.w * V.o); c.height = Math.round(V.h * V.o); }
        const c = arka.cv.getContext('2d'), B = BAHCE[b], { w: W, h: H, yer } = V;
        c.setTransform(V.o, 0, 0, V.o, 0, 0);
        const g = c.createLinearGradient(0, 0, 0, H * 0.8);
        g.addColorStop(0, B.gok[0]); g.addColorStop(1, B.gok[1]);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        const gx = W * 0.5, gy = H * 0.30, gr = Math.max(W, H) * 0.42, n = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
        n.addColorStop(0, B.gunes); n.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = n; c.fillRect(0, 0, W, H);
        if (b === 'senlik') {
            c.fillStyle = '#fff6d8';
            for (let i = 0; i < 60; i++) { c.globalAlpha = 0.25 + 0.5 * ((i * 37 % 10) / 10); c.beginPath(); c.arc((i * 167.3) % W, (i * 71.9) % (H * 0.5), 0.8 + (i % 3) * 0.5, 0, 7); c.fill(); }
            c.globalAlpha = 1;
        }
        const s = Math.max(W / 1536, H * 0.62 / 560);
        tekCiz(c, 'uzak_' + b, W / 2, yer + 6 * s, s);
        const sy = (yer + 10) / 600, kay = Math.min(0, (W * (V.dik ? 0.26 : 0.24) - 250 * sy) * 0.75);
        tekCiz(c, 'yan_' + b, kay, yer + 10, sy); tekCiz(c, 'yan_' + b, W - kay, yer + 10, sy, true);
        const d = arka.on.getContext('2d'), so = clamp(H / 640, 0.62, 1.1);
        d.setTransform(V.o, 0, 0, V.o, 0, 0);
        const x = W / 2, adet = Math.ceil(W / 2 / (1536 * so) + 0.5);
        for (let i = -adet; i <= adet; i++) tekCiz(d, 'on_' + b, x + i * 1536 * so, yer, so);
        tekCiz(d, 'durak_' + b, V.durakX, V.durakY, V.zk * 0.85);
    }

    /* ── Göğe yükselen fenerler: yaktığın her fener orada kalır (bölümün ilerlemesi) ── */
    let GOK = [];
    function gokYerleri() {
        // Eşit dağılan (Halton) yerler: ortadaki oyun alanının üst yarısına, küçük ve uzak
        const h2 = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
        GOK = Array.from({ length: 32 }, (_, i) => ({ x: V.w * (0.06 + 0.88 * h2(i + 1, 2)), y: V.ust * 0.72 + (V.yer - V.ust) * 0.44 * h2(i + 1, 3), k: 0.20 + 0.10 * h2(i + 1, 5) }));
    }
    const gokYeri = (i) => GOK[i % GOK.length];
    function gokCiz(c, n, t, coskun) {
        const kk = V.yatik ? 0.8 : 1.05;
        for (let i = 0; i < n; i++) {
            const g = gokYeri(i), y = g.y + (DURGUN.matches ? 0 : Math.sin(t * 0.7 + i * 1.9) * 4), par = 0.55 + (coskun ? 0.35 : 0.12) * Math.sin(t * (coskun ? 5 : 1.6) + i);
            hale(c, g.x, y, 34 * g.k * kk * 2.6, 0.55 * par);
            GORSEL.ciz(c, 'fener_yuvarlak_yanik', g.x, y, g.k * kk, { alfa: 0.86 });
        }
    }
    // Hale bir kez çizilir, sonra ölçeklenip kopyalanır (gökte 25+ fener varken her karede degrade kurmak telefonu yorar)
    const HALE = document.createElement('canvas');
    HALE.width = HALE.height = 128;
    (() => {
        const c = HALE.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,205,96,1)'); g.addColorStop(0.5, 'rgba(255,190,80,.42)'); g.addColorStop(1, 'rgba(255,180,60,0)');
        c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    })();
    function hale(c, x, y, r, a) {
        const e = c.globalAlpha;
        c.globalAlpha = e * clamp(a, 0, 1); c.drawImage(HALE, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = e;
    }

    /* ── Fener üstündeki yazı: sayı, işlem, kesir (üst üste), pasta ── */
    function yaziyaSigdir(c, s, en, boy, alt) {
        let p = boy;
        c.font = `700 ${p}px ${YAZI}`;
        const w = c.measureText(s).width;
        if (w > en) { p = Math.max(alt, p * en / w); c.font = `700 ${p}px ${YAZI}`; }
        return p;
    }
    function kesirYaz(c, f, x, y, p) {
        c.font = `700 ${p}px ${YAZI}`;
        c.fillText(f.pay, x, y - p * 0.52); c.fillText(f.payda, x, y + p * 0.60);
        const w = Math.max(c.measureText(f.pay).width, c.measureText(f.payda).width) + p * 0.28;
        c.beginPath(); c.roundRect(x - w / 2, y - p * 0.055, w, p * 0.11, p * 0.05); c.fill();
    }
    function pasta(c, f, x, y, r) {
        const b = -Math.PI / 2, dilim = 2 * Math.PI / f.payda;
        c.save();
        c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        c.fillStyle = '#e4572e'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, b, b + dilim * f.pay); c.closePath(); c.fill();
        c.strokeStyle = MUREKKEP; c.lineWidth = Math.max(1.4, r * 0.09);
        c.beginPath(); for (let i = 0; i < f.payda; i++) { c.moveTo(x, y); c.lineTo(x + r * Math.cos(b + i * dilim), y + r * Math.sin(b + i * dilim)); }
        c.stroke(); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
        c.restore();
    }
    function icerik(c, f, x, y, r, enAz) {
        c.fillStyle = MUREKKEP; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (f.tur === 'kesir') {
            const p = Math.max(enAz ? 22 : 0, r * 0.70);
            if (f.pasta) { pasta(c, f, x - r * 0.62, y, r * 0.60); kesirYaz(c, f, x + r * 0.70, y, p); } else kesirYaz(c, f, x, y, Math.max(p, r * 0.82));
            return;
        }
        const s = f.yazi.replace(/ /g, '\u2009');
        yaziyaSigdir(c, s, r * (f.tur === 'islem' ? 2.75 : 1.72), r * (f.tur === 'islem' ? 0.98 : 1.12), enAz ? 28 : 0);
        c.fillText(s, x, y + r * 0.05);
    }
    /** Tek fener (oyun, menü ve kural kartı ortak). f: { tur, yazi…, b }, d: { yanik 0-1, k ölçek, alfa, yazi } */
    function fener(c, f, x, y, r, d = {}) {
        const k = r / 34 * (d.k || 1), b = f.b || 'yuvarlak', yan = d.yanik || 0;
        c.save();
        if (d.alfa !== undefined) c.globalAlpha *= d.alfa;
        if (yan && d.hale !== false) hale(c, x, y, r * 2.5 * (0.9 + 0.1 * yan), 0.62 * yan);
        if (d.don) { c.translate(x, y); c.rotate(d.don); c.translate(-x, -y); }
        GORSEL.ciz(c, `fener_${b}_${yan > 0.5 ? 'yanik' : 'sonuk'}`, x, y, k);
        if (d.yazi !== false) icerik(c, f, x, y, r * (d.k || 1), d.enAz);
        c.restore();
    }

    /* ── Oyundaki fenerler ── */
    function fenerler(c, O, t) {
        const r = V.r;
        for (const f of O.fenerler) {
            const s = f.durumT;
            if (f.durum === 'ucus') {
                const don = O.alan.salinim ? Math.cos(O.t * 1.7) * 0.07 : Math.sin(O.t * 1.3 + f.faz) * 0.025;
                fener(c, f, f.x, f.y, r, { don, alfa: 1 - 0.45 * Math.min(1, O.sonuk / 0.12), yazi: M.acikMi(f), enAz: true, k: f.ac && M.acikMi(f) ? 1 + 0.12 * Math.max(0, 1 - (f.t - f.ac) / 0.18) : 1 });
                if (!M.acikMi(f)) { c.fillStyle = 'rgba(34,49,58,.5)'; for (let i = -1; i < 2; i++) { c.beginPath(); c.arc(f.x + i * r * 0.34, f.y, r * 0.09 * (1 + 0.4 * Math.sin(t * 9 + i)), 0, 7); c.fill(); } }
            } else if (f.durum === 'yandi') {
                const g = gokYeri(f.sira || 0), u = clamp((s - 0.38) / (M.SURE.yanma - 0.38), 0, 1), e = u * u * (3 - 2 * u), hedefK = g.k * (V.yatik ? 0.8 : 1.05) / (r / 34);
                const x = f.x + (g.x - f.x) * e, y = f.y + (g.y - f.y) * e - Math.sin(Math.PI * e) * r * 0.6, k = (1 + (hedefK - 1) * e) * (1 + 0.20 * Math.max(0, 1 - s / 0.22));
                fener(c, f, x, y, r, { yanik: 1, k, yazi: e < 0.9, alfa: 1 - 0.14 * e });
            } else if (f.durum === 'sondu') {
                const u = clamp((s - 1.05) / (M.SURE.sonme - 1.05), 0, 1), dus = Math.min(1, s / 0.5);
                fener(c, f, f.x, f.y + r * (0.18 * dus + 0.7 * u * u), r, { alfa: (1 - 0.42 * dus) * (1 - u), don: Math.sin(s * 9) * 0.10 * Math.max(0, 1 - s / 0.6) });
            } else if (f.durum === 'kacti' || f.durum === 'dagildi') {
                // Yanacaktı ama yanmadı: altın yalnız yakılanındır, bu fener sönük kalır ve kesik çizgili halkayla gösterilir
                const son = f.durum === 'kacti' ? M.SURE.kacis : M.SURE.dagilma, u = clamp((s - son + 0.4) / 0.4, 0, 1);
                fener(c, f, f.x, f.y, r, { alfa: 1 - u });
                halka(c, f, r, s, 1 - u);
            } else if (f.durum === 'gecti') fener(c, f, f.x, f.y - r * 0.3 * (s / M.SURE.gecis), r, { alfa: 1 - s / M.SURE.gecis });
        }
    }
    function halka(c, f, r, s, alfa) {
        const B = M.BICIM[f.b], rx = B.w * r + 8, ry = B.h * r + 8;
        c.save(); c.globalAlpha *= alfa * Math.min(1, s / 0.15);
        c.beginPath(); c.ellipse(f.x, f.y, rx, ry, 0, 0, 7);
        c.strokeStyle = 'rgba(34,49,58,.55)'; c.lineWidth = 7; c.stroke();
        c.setLineDash([11, 9]); c.lineDashOffset = DURGUN.matches ? 0 : -s * 26; c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke();
        c.restore();
    }
    const PALAMUT = new Image();
    PALAMUT.src = OyunGorsel.yol(AD, 'palamut');
    /** Fenerin yanındaki kısa açıklama; ekran dışına taşmaz, uzun yazı küçülür. palamut: yazının başına palamut koyar */
    /** sik: alt alta iki satırın her biri daha basık (bkz. etiketBoyu) */
    const etiketBoyu = (sik) => clamp(V.r * 0.46, 17, 22) * (sik ? 1.55 : 1.75);
    function etiket(c, s, x, y, alfa, renk, palamut, sik) {
        let p = clamp(V.r * 0.46, 17, 22);
        c.save(); c.globalAlpha = alfa; c.font = `700 ${p}px Nunito, system-ui, sans-serif`;
        const im = palamut && PALAMUT.naturalWidth ? p * 1.25 : 0, ek = im ? im + 5 : 0, en = c.measureText(s).width;
        if (en + ek + 38 > V.w) { p = Math.max(14, p * (V.w - 38 - ek) / en); c.font = `700 ${p}px Nunito, system-ui, sans-serif`; }
        const w = c.measureText(s).width + ek + 26, h = Math.min(etiketBoyu(sik), p * 1.75), X = clamp(x, w / 2 + 6, V.w - w / 2 - 6), Y = clamp(y, V.ust + h / 2, V.h - h / 2 - (sik ? 4 : 6));
        c.fillStyle = renk || 'rgba(34,49,58,.94)'; c.beginPath(); c.roundRect(X - w / 2, Y - h / 2, w, h, h / 2); c.fill();
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, X + ek / 2, Y + p * 0.05);
        if (im) { const iw = im * PALAMUT.naturalWidth / PALAMUT.naturalHeight; c.drawImage(PALAMUT, X - w / 2 + 12, Y - im / 2, iw, im); }
        c.restore();
    }

    /* ── Işık şeridi: altın, kıvrılan kurdele; kopunca küle döner ── */
    const SERIT_OMRU = 0.30;
    const serit = { nok: [], kopuk: false };
    function seritEkle(x, y, t) { const s = serit.nok.at(-1); if (!s || Math.hypot(x - s.x, y - s.y) > 3) serit.nok.push({ x, y, t }); }
    function seritCiz(c, t) {
        const N = serit.nok = serit.nok.filter((n) => t - n.t < SERIT_OMRU);
        if (N.length < 2) return;
        const kalin = V.r * 0.42;
        for (const [k, renk] of serit.kopuk ? [[1, 'rgba(120,120,130,.30)'], [0.35, 'rgba(230,230,235,.55)']] : [[2.3, 'rgba(255,176,46,.20)'], [1.15, 'rgba(255,190,66,.62)'], [0.4, 'rgba(255,246,210,.85)']]) {
            const sol = [], sag = [];
            N.forEach((n, i) => {
                const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
                const u = 1 - (t - n.t) / SERIT_OMRU, w = kalin * k * 0.5 * Math.pow(u, 0.7), dal = DURGUN.matches ? 0 : Math.sin(i * 0.9 - t * 22) * V.r * 0.10 * (1 - u);
                sol.push([n.x + nx * (w + dal), n.y + ny * (w + dal)]); sag.push([n.x - nx * (w - dal), n.y - ny * (w - dal)]);
            });
            c.fillStyle = renk; c.beginPath(); c.moveTo(...sol[0]);
            for (const p of sol) c.lineTo(...p);
            const u = N.at(-1); c.arc(u.x, u.y, kalin * k * 0.5, 0, 7);
            for (const p of sag.reverse()) c.lineTo(...p);
            c.closePath(); c.fill();
        }
    }

    /* ── Zıp: durakta bekler, yanan fenerden fenere sıçrar, süzülüp döner ── */
    const Z = { faz: 'dur', t: 0, x: 0, y: 0, bas: null, hedef: null, kuyruk: [], ayna: false, his: '', hisT: 0 };
    function zipSifirla() { Object.assign(Z, { faz: 'dur', t: 0, x: V.durakX, y: V.durakY, kuyruk: [], ayna: false, his: '', hisT: 0 }); }
    const zipHis = (h) => { Z.his = h; Z.hisT = 0; };
    function zipGonder(f) { Z.kuyruk.push(f); if (Z.faz === 'dur' || Z.faz === 'don') { Z.his = ''; zipSonraki(); } }
    function zipSonraki() {
        const f = Z.kuyruk.shift();
        Z.bas = { x: Z.x, y: Z.y }; Z.t = 0;
        Z.hedef = f ? { f, x: f.x, y: f.y - V.r * 0.92 } : { x: V.durakX, y: V.durakY };
        Z.faz = f ? 'sicra' : 'don'; Z.sure = f ? clamp(Math.hypot(Z.hedef.x - Z.x, Z.hedef.y - Z.y) / 3600, 0.08, 0.17) / (1 + Z.kuyruk.length * 0.5) : 0.55;
        if (Math.abs(Z.hedef.x - Z.x) > 6) Z.ayna = Z.hedef.x < Z.x;
    }
    function zipAdim(dt) {
        Z.t += dt; Z.hisT += dt;
        if (Z.his && Z.hisT > (Z.his === 'sevinc' ? 2.2 : 0.9)) Z.his = '';
        if (Z.faz === 'dur') { Z.x = V.durakX; Z.y = V.durakY; return; }
        if (Z.faz === 'bin') { if (Z.kuyruk.length || Z.t > 0.26) zipSonraki(); return; }
        const u = Math.min(1, Z.t / Z.sure), H = Z.hedef, e = Z.faz === 'don' ? u * u * (3 - 2 * u) : 1 - (1 - u) ** 2;
        Z.x = Z.bas.x + (H.x - Z.bas.x) * e;
        Z.y = Z.bas.y + (H.y - Z.bas.y) * e - Math.sin(Math.PI * u) * V.r * (Z.faz === 'don' ? 0.9 : 0.6);
        if (u >= 1) { Z.t = 0; if (Z.faz === 'don') { Z.faz = 'dur'; Z.ayna = false; Z.kon = 0.16; } else Z.faz = 'bin'; }
    }
    function zipCiz(c, t, dt) {
        const u = Z.sure ? Math.min(1, Z.t / Z.sure) : 0;
        let ad;
        if (Z.faz === 'sicra') ad = 'zip_sicra_' + Math.min(2, 1 + Math.floor(u * 2));
        else if (Z.faz === 'bin') ad = 'zip_kon_0';
        else if (Z.faz === 'don') ad = 'zip_sicra_' + (u < 0.2 ? 2 : 3);
        else if (Z.kon > 0) { Z.kon -= dt; ad = 'zip_kon_1'; } else if (Z.his === 'sevinc') ad = 'zip_sevinc_' + Math.floor(t * 7) % 4;
        else if (Z.his === 'saskin') ad = 'zip_saskin_' + Math.floor(Z.hisT * 4) % 2;
        else ad = 'zip_dur_' + (DURGUN.matches ? 0 : Math.floor(t * 4) % 4);
        const k = V.zk * (Z.faz === 'dur' ? 1 : 0.86);
        if (Z.faz === 'dur') { c.fillStyle = 'rgba(30,24,40,.20)'; c.beginPath(); c.ellipse(Z.x, Z.y, 17 * k, 4 * k, 0, 0, 7); c.fill(); }
        GORSEL.ciz(c, ad, Z.x, Z.y, k, { aynala: Z.ayna });
    }

    /* ── Uçuşan yapraklar ve ışıltılar ── */
    let YAPRAK = [], PARCA = [];
    function yapraklar(c, b, dt) {
        const L = BAHCE[b].ucan.filter((a) => GORSEL.var(a));
        if (!L.length || DURGUN.matches) return;
        const n = V.w < 600 ? 7 : 13;
        while (YAPRAK.length < n) YAPRAK.push({ x: rand(0, V.w), y: rand(-20, V.yer), v: rand(14, 30), a: rand(0, 6), s: rand(0.45, 0.8), i: YAPRAK.length });
        for (const p of YAPRAK) {
            p.y += p.v * dt; p.a += dt * 1.2; p.x += Math.sin(p.a) * 18 * dt - 9 * dt;
            if (p.y > V.yer + 10) { p.y = -20; p.x = rand(0, V.w * 1.1); }
            GORSEL.ciz(c, L[p.i % L.length], p.x, p.y, p.s * V.r / 40, { don: Math.sin(p.a) * 0.9, alfa: 0.8 });
        }
    }
    function isilti(x, y, n, guc = 1) {
        if (DURGUN.matches) n = Math.ceil(n / 3);
        for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(50, 170) * guc; PARCA.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, son: rand(0.4, 0.85), i: i % 3, k: rand(0.45, 0.95) }); }
    }
    function isiltiCiz(c, dt) {
        for (const p of PARCA) { p.t += dt; p.vx *= 1 - 2.4 * dt; p.vy = p.vy * (1 - 2.4 * dt) + 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const u = p.t / p.son; if (u < 1) GORSEL.ciz(c, 'parilti_' + p.i, p.x, p.y, p.k * (1 - u * 0.6) * V.r / 34, { alfa: 1 - u, don: p.t * 3 }); }
        PARCA = PARCA.filter((p) => p.t < p.son);
    }
    function arkaCiz(c, b) { arkaHazirla(b); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(arka.cv, 0, 0); c.setTransform(V.o, 0, 0, V.o, 0, 0); }
    function onCiz(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(arka.on, 0, 0); c.setTransform(V.o, 0, 0, V.o, 0, 0); }
    /** Kural kartı ve üst şerit için küçük fener resmi */
    function kucukFener(f, r, yanik, b) {
        const c = document.createElement('canvas'), B = M.BICIM[b], w = 2 * (B.w + 0.35) * r, h = (B.u + B.a + 0.35) * r, o = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(w * o); c.height = Math.round(h * o); c.style.width = w + 'px'; c.style.height = h + 'px';
        const x = c.getContext('2d'); x.scale(o, o);
        fener(x, { ...f, b }, w / 2, (B.u + 0.15) * r, r, { yanik: yanik ? 1 : 0, hale: false });
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', f.yazi + (yanik ? ' yanar' : ' yanmaz'));
        return c;
    }

    kok.SayiCizim = { V, Z, GORSEL, DURGUN, serit, yerlesim, bahceYukle, arkaCiz, onCiz, gokCiz, gokYeri, fenerler, fener, etiket, hale, etiketBoyu, seritEkle, seritCiz, zipSifirla, zipGonder, zipHis, zipAdim, zipCiz, yapraklar, isilti, isiltiCiz, kucukFener, parcaSil: () => { PARCA = []; serit.nok = []; } };
}(window));
