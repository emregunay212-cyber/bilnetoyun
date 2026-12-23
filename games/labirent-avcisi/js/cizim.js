/* ============================================
   Labirent Avcısı — sahne çizimi (tuval bütün ekranı kaplar)
   --------------------------------------------
   Çizim birimi: oda aralığı 90, duvar kalınlığı 26 (tools/blender/oyunlar/labirent-avcisi.py). (0,0) = ilk odanın ortası.
     Sahne.boyut(alan)      pencere değişti: { w, h, sol, ust, sag, alt } = labirente kalan dikdörtgen (css px)
     Sahne.kur(D, tema)     yeni bölüm ya da çevrilen labirent: arka plan (zemin, gölge, süs) bir kez çizilir
     Sahne.ciz(D, S)        kare; S: { t, zipT, zip: 'sevinc'|'', balon, kol, durgun }
     Sahne.menu(tema, yer)  menünün arkası; yer: kartların dikdörtgenleri
   Sıra: arka plan → satır satır (yatay duvar, dikey duvar, direk, o satırdaki taş/Zıp/bulut) → uçanlar, konuşma balonu.
   ============================================ */
/* global Labirent, LabirentMotor, OyunGorsel, EduKit */
window.Sahne = (function () {
    'use strict';

    const P = 90, YARI = 45, DUVAR = 26, UST_PAY = 40, ALT_PAY = 18, YAN_PAY = 16;
    const { clamp, rand } = EduKit;
    // Odanın görünen ortası biraz yukarıdadır: alttaki duvarın boyu odanın dibini örter
    const TAS_Y = -9, AYAK = 9;
    // Harf taşı 52 × 51 birim; açık renkli iç yüzünün ortası YUZ.y, harfe kalan yer YUZ.w × YUZ.h (kenarda pay bırakır)
    const HARF = 46, YUZ = { y: 0.8, w: 36, h: 37 };
    const tasK = () => clamp(0.55 / V.k, 0.94, 1.1);            // küçük ekranda taş, koridora göre daha büyük
    const G = OyunGorsel.ac('labirent-avcisi', { once: ['zip', 'esya'] });
    const cv = document.getElementById('cv'), c = cv.getContext('2d');
    const arka = document.createElement('canvas');
    const V = { w: 0, h: 0, o: 1, k: 1, x0: 0, y0: 0, alan: { sol: 0, ust: 0, sag: 0, alt: 0 } };
    // dış zeminin altındaki düz renk (resim inmeden de duvarla zemin ayrılsın), zemin, duvar, gölge
    const RENK = {
        bahce: ['#8fc866', '#f3e6c8', '#3f9a3a', '58,52,20'], oyuncak: ['#8fd3d6', '#f6dfb4', '#3f7fe0', '92,58,20'],
        kar: ['#cfe0f4', '#eef4fb', '#3577c9', '40,70,120'], kristal: ['#8c7cc0', '#e3dbf4', '#5a3a94', '46,26,92'],
        kitap: ['#b08463', '#f1e3cd', '#8a5230', '74,42,18'],
    };
    const yildizR = new Image();
    yildizR.src = OyunGorsel.yol('ortak', 'yildiz');

    let D0 = null, tema = 'bahce', duvarlar = [], parca = [], ucan = [], surum = 0, menuYer = null;

    function boyut(alan) {
        V.w = innerWidth; V.h = innerHeight; V.o = Math.min(2, devicePixelRatio || 1); V.alan = alan;
        cv.width = Math.round(V.w * V.o); cv.height = Math.round(V.h * V.o);
        cv.style.width = V.w + 'px'; cv.style.height = V.h + 'px';
    }
    const olcekle = (W, H) => Math.min(1.9, (V.alan.sag - V.alan.sol) / ((W - 1) * P + 2 * (YARI + YAN_PAY)), (V.alan.alt - V.alan.ust) / ((H - 1) * P + 2 * YARI + UST_PAY + ALT_PAY));
    /** Labirent dik dursa daha mı büyük görünür? (w × h: bölümün yatık hâli) */
    const dikMi = (w, h) => olcekle(h, w) > olcekle(w, h);

    /** Duvar listesi: satır çizgisi r → yataylar, dikeyler, direkler */
    function duvarKur(L) {
        const sira = [];
        for (let r = 0; r <= L.H; r++) sira.push({ yatay: [], dikey: [], direk: [], gecit: [], kovuk: [] });
        const deg = (x, y, n) => ((x * 7 + y * 13 + (x * y) % 5) % n);
        const yatayVar = (x, r) => x >= 0 && x < L.W && (r === 0 || r === L.H || L.alt[(r - 1) * L.W + x] !== 1);
        const dikeyVar = (s, y) => y >= 0 && y < L.H && (s === 0 || s === L.W || L.sag[y * L.W + s - 1] !== 1);
        for (let r = 0; r <= L.H; r++) {
            for (let x = 0; x < L.W; x++) if (yatayVar(x, r)) {
                sira[r].yatay.push({ x: x * P, y: r * P - YARI, no: deg(x, r, 2) });
                if (r > 0 && r < L.H && L.alt[(r - 1) * L.W + x] === 2) sira[r].gecit.push({ ad: 'gecit_y', x: x * P, y: r * P - YARI, i: (r - 1) * L.W + x, yon: 2 });
            }
            for (let s = 0; s <= L.W; s++) {
                if (r < L.H && dikeyVar(s, r)) {
                    sira[r].dikey.push({ x: s * P - YARI, y: r * P, no: deg(s, r, 2) });
                    if (s > 0 && s < L.W && L.sag[r * L.W + s - 1] === 2) sira[r].gecit.push({ ad: 'gecit_d', x: s * P - YARI, y: r * P, i: r * L.W + s - 1, yon: 1 });
                }
                // direk: köşede, uçta, birleşme yerinde; düz giden duvarda ara sıra süs olsun diye
                const a = dikeyVar(s, r - 1), b = yatayVar(s, r), d = dikeyVar(s, r), e = yatayVar(s - 1, r), n = a + b + d + e;
                const duz = n === 2 && ((a && d) || (b && e));
                if (n && (!duz || deg(s, r, 7) === 3)) sira[r].direk.push({ x: s * P - YARI, y: r * P - YARI, no: deg(s, r, 2) });
            }
        }
        for (const k of L.kovuk) sira[0].kovuk.push({ x: k.oda * P, y: -YARI + 12, oda: k.oda });
        return sira;
    }

    function dose(x, ad, renk, k, X, Y, W, H) {              // dikişsiz zemin döşemesi
        x.fillStyle = renk; x.fillRect(X, Y, W, H);
        const r = G.resim(ad);
        if (!r) return;
        const b = 360 * k;
        for (let yy = Math.floor(Y / b) * b; yy < Y + H; yy += b) for (let xx = Math.floor(X / b) * b; xx < X + W; xx += b) x.drawImage(r, xx, yy, b + 0.6, b + 0.6);
    }
    function yuvarlak(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }

    /** Zemin, duvar gölgeleri ve kenar süsleri: bölüm başında bir kez */
    function arkaCiz() {
        const L = D0 && D0.L, x = arka.getContext('2d'), R = RENK[tema];
        arka.width = cv.width; arka.height = cv.height;
        x.setTransform(V.o, 0, 0, V.o, 0, 0);
        dose(x, 'dis_' + tema, R[0], L ? Math.max(0.62, V.k * 0.8) : 0.8, 0, 0, V.w, V.h);
        if (!L) { kenarSus(x, menuYer); return; }
        const k = V.k, bx = V.x0 - YARI * k, by = V.y0 - YARI * k, bw = L.W * P * k, bh = L.H * P * k;
        // labirentin yere oturduğu yumuşak gölge
        const golge = (ox, oy, bul, renk, is) => { x.save(); x.shadowColor = renk; x.shadowBlur = bul * V.o; x.shadowOffsetX = (ox + 5000) * V.o; x.shadowOffsetY = oy * V.o; x.fillStyle = '#000'; is(); x.restore(); };
        golge(0, 10 * k, 26 * k, `rgba(${R[3]},0.5)`, () => { yuvarlak(x, bx - 14 * k - 5000, by - 14 * k, bw + 28 * k, bh + 28 * k, 16 * k); x.fill(); });
        x.save(); yuvarlak(x, bx - 10 * k, by - 10 * k, bw + 20 * k, bh + 20 * k, 12 * k); x.clip();
        x.save(); x.translate(bx, by); dose(x, 'zemin_' + tema, R[1], k, 0, 0, bw + 14 * k, bh + 14 * k); x.restore();
        golge(5 * k, 9 * k, 9 * k, `rgba(${R[3]},0.42)`, () => {
            for (const s of duvarlar) {
                for (const d of s.yatay) x.fillRect(V.x0 + (d.x - 47) * k - 5000, V.y0 + (d.y - 13) * k, 94 * k, DUVAR * k);
                for (const d of s.dikey) x.fillRect(V.x0 + (d.x - 13) * k - 5000, V.y0 + (d.y - 47) * k, DUVAR * k, 94 * k);
            }
        });
        x.restore();
        kenarSus(x, { x: bx - 20 * k, y: by - 46 * k, w: bw + 40 * k, h: bh + 66 * k });
    }
    /** Boş kalan kenara süs; tahta: üstüne gelinmeyecek dikdörtgen(ler) */
    function kenarSus(x, tahta) {
        const k = clamp(D0 ? V.k : Math.min(V.w, V.h) / 620, 0.6, 1.25), A = V.alan, T = [].concat(tahta || []), S = [], r = Labirent.rastgele(tema.length * 31 + (D0 ? D0.b.no : 0));
        const olur = (X, Y, w, h) => X - w / 2 > -w * 0.25 && X + w / 2 < V.w + w * 0.25 && Y > h * 0.7 && Y < V.h + 6
            && !T.some((t) => X + w / 2 > t.x && X - w / 2 < t.x + t.w && Y > t.y && Y - h < t.y + t.h)
            && !(X - w / 2 < A.sol - 6 && A.sol > 60) && !(Y - h < A.ust - 4 && A.ust > 50)
            && S.every((s) => Math.abs(s.x - X) > (s.w + w) * 0.5 || Math.abs(s.y - Y) > (s.h + h) * 0.42);
        for (let i = 0; i < 260 && S.length < 14; i++) {
            const no = (S.length + (D0 ? D0.b.no : 0)) % 3, o = G.olcu(`sus_${tema}_${no}`), b = k * (0.85 + r() * 0.3), X = r() * V.w, Y = r() * V.h;
            if (o && olur(X, Y, o.w * b, o.h * b)) S.push({ no, x: X, y: Y, w: o.w * b, h: o.h * b, b, a: r() < 0.5 });
        }
        S.sort((a, b) => a.y - b.y).forEach((s) => {
            x.fillStyle = `rgba(${RENK[tema][3]},0.24)`; x.beginPath(); x.ellipse(s.x, s.y - 2 * s.b, s.w * 0.44, 9 * s.b, 0, 0, 7); x.fill();
            G.ciz(x, `sus_${tema}_${s.no}`, s.x, s.y, s.b, s.no < 2 ? { aynala: s.a } : null);
        });
    }

    function yukle(t) { return Promise.all([t, 'dis_' + t, 'zemin_' + t].map((a) => G.yukle(a))); }
    function hazirlan(t) {
        tema = t;
        const s = ++surum;
        yukle(t).then(() => { if (s === surum) arkaCiz(); }, () => {});
        arkaCiz();
    }
    function kur(D, t) {
        D0 = D; parca = []; ucan = [];
        V.k = olcekle(D.L.W, D.L.H);
        V.x0 = (V.alan.sol + V.alan.sag) / 2 - (D.L.W - 1) * P * V.k / 2;
        V.y0 = (V.alan.ust + V.alan.alt) / 2 - ((D.L.H - 1) * P / 2 - (UST_PAY - ALT_PAY) / 2) * V.k;
        duvarlar = duvarKur(D.L);
        hazirlan(t);
    }
    /** yer: menü kartlarının yerleri (süsler altlarında kalmasın) */
    function menu(t, yer) { D0 = null; duvarlar = []; menuYer = yer; hazirlan(t); }

    const ex = (x) => V.x0 + x * P * V.k, ey = (y) => V.y0 + y * P * V.k;

    /* ── Parçacık ve uçan harf ── */
    function sac(x, y, n, tip, guc) {
        for (let i = 0; i < n; i++) { const a = rand(0, 6.28), g = guc * rand(0.4, 1); parca.push({ x, y, vx: Math.cos(a) * g, vy: Math.sin(a) * g - guc * 0.35, tip, t: 0, son: rand(0.5, 0.95), k: rand(0.7, 1.2), a: rand(0, 6) }); }
    }
    /** Toplanan harf, kelime kutusuna uçar; hedef: () => {x, y} (css px) */
    function harfUcur(h, x, y, hedef, varinca) { ucan.push({ h, x: ex(x), y: ey(y), hedef, varinca, t: 0 }); }
    function ilerle(dt) {
        for (const p of parca) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.2 * dt; }
        parca = parca.filter((p) => p.t < p.son);
        for (const u of ucan) if ((u.t += dt * 2.6) >= 1) u.varinca();
        ucan = ucan.filter((u) => u.t < 1);
    }

    /* ── Tek tek öğeler ── */
    function yazi(h, x, y, boy, renk) {
        c.font = `900 ${boy}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillStyle = renk; c.fillText(h, x, y + boy * 0.355);
    }
    /** Harf, noktası ve kuyruğuyla birlikte taşın iç yüzüne sığar ve ortalanır (İ Ö Ü Ğ Ç Ş biraz küçülür). Yazı boyunu döndürür. */
    function tasYazi(h, k, renk) {
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.font = '900 200px Nunito, sans-serif';                // büyük boyda ölçülür: küçükte tarayıcı ölçüyü yuvarlar
        const m = c.measureText(h), ust = m.actualBoundingBoxAscent / 200, alt = m.actualBoundingBoxDescent / 200, sol = m.actualBoundingBoxLeft / 200, sag = m.actualBoundingBoxRight / 200;
        const b = Math.min(HARF, YUZ.h / (ust + alt), YUZ.w / (sol + sag)) * k;
        if (renk) { c.font = `900 ${b}px Nunito, sans-serif`; c.fillStyle = renk; c.fillText(h, (sol - sag) * b / 2, YUZ.y * k + (ust - alt) * b / 2); }
        return b;
    }
    function tasCiz(t, x, y, k, parlak, don, alfa) {
        c.save(); c.translate(x, y); if (don) c.rotate(don);
        if (alfa < 1) c.globalAlpha = alfa;
        if (!G.ciz(c, parlak ? 'harf_1' : 'harf_0', 0, 0, k)) { c.fillStyle = parlak ? '#ffe28a' : '#fff'; yuvarlak(c, -25 * k, -25 * k, 50 * k, 50 * k, 10 * k); c.fill(); }
        tasYazi(t, k, parlak ? '#7a3300' : '#17375e');
        c.restore();
    }
    function tasYerde(D, t, S) {
        if (t.ucus) return;
        const i = t.i, W = D.L.W, k = V.k, buyu = S.durgun ? 1 : clamp(t.yas * 4, 0, 1), z = buyu < 1 ? 1 - (1 - buyu) * (1 - buyu) : 1;
        const parlak = t.h === LabirentMotor.siradaki(D) && LabirentMotor.parla(D), sall = S.durgun ? 0 : Math.sin(S.t * 2.2 + i) * 1.4;
        const titre = t.soluk > 1.55 && t.icinde && !S.durgun ? Math.sin(t.soluk * 60) * 5 : 0, x = ex(i % W) + titre * k, y = ey(Math.floor(i / W)) + (TAS_Y + sall) * k;
        if (parlak) { const n = S.durgun ? 0.5 : (S.t * 0.9) % 1; c.strokeStyle = `rgba(255,186,40,${0.85 * (1 - n)})`; c.lineWidth = 5 * k; const r = 27.5 * tasK() + n * 12; yuvarlak(c, x - r * k, y - r * k, 2 * r * k, 2 * r * k, 15 * k); c.stroke(); }
        tasCiz(t.h, x, y, k * z * tasK(), parlak, 0, t.soluk > 0 ? 0.42 : 1);
    }
    function golgeCiz(x, y, r) { c.fillStyle = `rgba(${RENK[tema][3]},0.26)`; c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, 7); c.fill(); }

    function zipCiz(D, S) {
        const z = D.zip, p = LabirentMotor.konum(D.L, z), k = V.k * 1.24;
        let x = ex(p.x), y = ey(p.y) + AYAK * V.k, b = 1, alfa = 1;
        if (z.kovuk) {                                       // kovuğa girer, öbüründen çıkar
            const t = z.kovuk.t, u = t < 0.35 ? clamp(t / 0.28, 0, 1) : 1 - clamp((t - 0.42) / 0.28, 0, 1);
            y -= u * 44 * V.k; b = 1 - u * 0.55; alfa = u > 0.92 ? 0 : 1;
        } else if (z.y >= 0 && Labirent.aralik(D.L, z.i, z.y) === 2) {   // kütüğün içinden: girerken küçülür, içerde görünmez
            const d = Math.abs(z.t - 0.5) * P, ic = z.y % 2 ? 27 : 23;
            if (d < ic) alfa = 0; b = 0.62 + 0.38 * clamp((d - ic) / 14, 0, 1);
        }
        if (!alfa) return;
        let ad, ayna = false;
        if (z.sersem > 0) ad = 'zip_sersem_' + (S.durgun ? 0 : Math.floor(S.t * 5) % 2);
        else if (S.zip === 'sevinc' && z.y < 0) ad = 'zip_sevinc_' + (S.durgun ? 1 : Math.floor(S.zipT * 9) % 4);
        else {
            const yon = ['arka', 'yan', 'on', 'yan'][z.yon];
            ad = z.y >= 0 || z.kovuk ? `zip_${yon}_yuru_${Math.floor(S.yol * 9) % 6}` : `zip_${yon}_dur_${!S.durgun && S.t % 3.4 < 0.15 ? 1 : 0}`;      // arada bir göz kırpar
            ayna = z.yon === 3;
        }
        golgeCiz(x, y, 17 * k * b);
        if (z.dokunma > 0 && z.sersem <= 0 && D.sure > 1.6) {      // dokunulmazlık: açık renk halka
            c.strokeStyle = `rgba(255,255,255,${0.55 + (S.durgun ? 0 : 0.35 * Math.sin(S.t * 12))})`; c.lineWidth = 3.5 * V.k; c.beginPath(); c.ellipse(x, y, 24 * k, 11 * k, 0, 0, 7); c.stroke();
        }
        if (!G.ciz(c, ad, x, y, k * b, { aynala: ayna, ey: z.y < 0 && !S.durgun ? 1 + Math.sin(S.t * 3.2) * 0.018 : 1 })) { c.fillStyle = '#f08a2c'; c.beginPath(); c.arc(x, y - 18 * k, 18 * k * b, 0, 7); c.fill(); }
        if (z.sersem > 0) for (let i = 0; i < 3; i++) {             // başının üstünde dönen yıldızlar
            const a = (S.durgun ? 0 : S.t * 5) + i * 2.09, b2 = 13 * V.k;
            if (yildizR.complete && yildizR.width) c.drawImage(yildizR, x + Math.cos(a) * 20 * V.k - b2 / 2, y - 58 * V.k + Math.sin(a) * 6 * V.k - b2 / 2, b2, b2);
        }
    }
    function bulutCiz(D, b, S) {
        const p = LabirentMotor.konum(D.L, b), k = V.k * 1.08, no = D.bulutlar.indexOf(b), x = ex(p.x), y = ey(p.y) + (AYAK + 1) * V.k, don = D.don > 0;
        const sall = S.durgun || don ? 0 : Math.sin(S.t * 2.6 + no * 2) * 3 * V.k, tit = don && D.don < 1 && !S.durgun ? Math.sin(S.t * 45) * 1.6 * V.k : 0;
        golgeCiz(x, y + 2 * V.k, 22 * k);
        // harfin üstünden geçerken saydamlaşır: harf hiçbir an gizli kalmaz
        const ust = Math.min(1, ...D.taslar.map((t) => t.ucus ? 1 : Math.hypot(t.i % D.L.W - p.x, Math.floor(t.i / D.L.W) - p.y)));
        c.globalAlpha = clamp(0.5 + ust * 0.7, 0, 1);
        const ad = don ? 'bulut_don' : D.ara > 0 ? `bulut_${b.huy}_mutlu` : `bulut_${b.huy}_${S.durgun ? 0 : Math.floor(S.t * 2.4 + no * 0.5) % 2}`;
        if (!G.ciz(c, ad, x + tit, y - 5 * V.k + sall, k)) { c.fillStyle = '#8a92d8'; c.beginPath(); c.arc(x, y - 20 * k, 22 * k, 0, 7); c.fill(); }
        c.globalAlpha = 1;
        if (don) return;
        if (b.uyku > 0) for (let i = 0; i < 2; i++) { const u = S.durgun ? 0.4 + i * 0.3 : (S.t * 0.7 + i * 0.5) % 1; c.globalAlpha = 1 - u; yazi('z', x + (18 + u * 12) * V.k, y - (44 + u * 22) * V.k, (15 + u * 7) * V.k, '#2c3a78'); c.globalAlpha = 1; }
        else if (b.ilgi > 0 && D.ara <= 0) balon('!', x + 16 * V.k, y - 47 * V.k, 19 * V.k, '#d6336c');
    }
    function balon(m, x, y, boy, renk) {
        c.font = `900 ${boy}px Nunito, sans-serif`;
        const w = Math.max(boy * 1.3, c.measureText(m).width + boy * 0.9), h = boy * 1.5, X = clamp(x, w / 2 + 6, V.w - w / 2 - 6);
        c.fillStyle = '#fffdf6'; c.strokeStyle = 'rgba(31,58,77,0.55)'; c.lineWidth = Math.max(1.5, boy * 0.09);
        yuvarlak(c, X - w / 2, y - h, w, h, h * 0.45); c.stroke(); c.fill();
        c.beginPath(); c.moveTo(x - boy * 0.3, y - 1); c.lineTo(x, y + boy * 0.42); c.lineTo(x + boy * 0.3, y - 1); c.fill();
        yazi(m, X, y - h / 2, boy, renk);
    }

    function ciz(D, S) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(arka, 0, 0);
        if (!D) return;
        c.setTransform(V.o, 0, 0, V.o, 0, 0);
        const L = D.L, k = V.k, R = RENK[tema], hazir = G.resim(tema), z = D.zip;
        const satir = Array.from({ length: L.H }, () => []);
        const ekle = (y, is) => satir[clamp(Math.round(y), 0, L.H - 1)].push([y, is]);
        for (const t of D.taslar) ekle(Math.floor(t.i / L.W) - 0.2, () => tasYerde(D, t, S));
        if (D.kure) { const i = D.kure.i, u = clamp(D.kure.yas * 3, 0.01, 1); ekle(Math.floor(i / L.W), () => { const x = ex(i % L.W), y = ey(Math.floor(i / L.W)) + AYAK * k; golgeCiz(x, y + 2 * k, 17 * k); G.ciz(c, 'kure', x, y - (S.durgun ? 0 : Math.abs(Math.sin(S.t * 2.4)) * 4 * k), k * 1.12 * u); }); }
        for (const b of D.bulutlar) ekle(LabirentMotor.konum(L, b).y, () => bulutCiz(D, b, S));
        ekle(LabirentMotor.konum(L, z).y + 0.01, () => zipCiz(D, S));
        const gecen = z.y >= 0 && Labirent.aralik(L, z.i, z.y) === 2 && Math.abs(z.t - 0.5) < 0.4 ? (z.y === 1 || z.y === 2 ? z.i : Labirent.komsu(L, z.i, z.y)) * 4 + (z.y % 2 ? 1 : 2) : -1;
        duvarlar.forEach((s, r) => {
            for (const d of s.yatay) if (!hazir || !G.ciz(c, `yatay_${tema}_${d.no}`, V.x0 + d.x * k, V.y0 + d.y * k, k)) { c.fillStyle = R[2]; c.fillRect(V.x0 + (d.x - 47) * k, V.y0 + (d.y - 26) * k, 94 * k, 36 * k); }
            for (const d of s.dikey) if (!hazir || !G.ciz(c, `dikey_${tema}_${d.no}`, V.x0 + d.x * k, V.y0 + d.y * k, k)) { c.fillStyle = R[2]; c.fillRect(V.x0 + (d.x - 13) * k, V.y0 + (d.y - 60) * k, 26 * k, 106 * k); }
            for (const d of s.kovuk) { const ac = z.kovuk && (z.i === d.oda) && !S.durgun ? 1 + Math.sin(S.t * 26) * 0.03 : 1; G.ciz(c, 'kovuk', V.x0 + d.x * k, V.y0 + d.y * k, k * ac); }
            for (const d of s.direk) G.ciz(c, `direk_${tema}_${d.no}`, V.x0 + d.x * k, V.y0 + d.y * k, k);
            for (const d of s.gecit) { const sal = gecen === d.i * 4 + d.yon && !S.durgun; G.ciz(c, d.ad, V.x0 + d.x * k, V.y0 + d.y * k, k * (sal ? 1.04 + Math.sin(S.t * 30) * 0.03 : 1)); }
            if (r < L.H) satir[r].sort((a, b) => a[0] - b[0]).forEach((o) => o[1]());
        });
        for (const p of parca) {
            const x = ex(p.x), y = ey(p.y), a = clamp((p.son - p.t) * 3, 0, 1), b = 15 * k * p.k;
            c.globalAlpha = a;
            if (p.tip === 'yildiz') { if (yildizR.complete && yildizR.width) c.drawImage(yildizR, x - b / 2, y - b / 2, b, b); } else { c.fillStyle = p.tip; c.beginPath(); c.arc(x, y, b * 0.3, 0, 7); c.fill(); }
        }
        c.globalAlpha = 1;
        for (const t of D.taslar) if (t.ucus) {                 // buluta değince uçup giden harf
            const u = t.ucus.t, e = u * u * (3 - 2 * u), x = t.ucus.x + (t.i % L.W - t.ucus.x) * e, y = t.ucus.y + (Math.floor(t.i / L.W) - t.ucus.y) * e - Math.sin(u * Math.PI) * 0.9;
            tasCiz(t.h, ex(x), ey(y) + TAS_Y * k, k * tasK() * (1 + Math.sin(u * Math.PI) * 0.25), true, S.durgun ? 0 : u * 6.283, 1);
        }
        if (S.balon) { const p = LabirentMotor.konum(L, z); balon(S.balon, ex(p.x), ey(p.y) - 56 * k, Math.max(18, 25 * k), '#1f3a4d'); }
        if (S.kol) {                                            // parmağın altındaki yüzen kol
            c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3; c.fillStyle = 'rgba(31,58,77,0.22)';
            c.beginPath(); c.arc(S.kol.x, S.kol.y, 40, 0, 7); c.fill(); c.stroke();
            c.fillStyle = 'rgba(255,253,246,0.9)'; c.beginPath(); c.arc(S.kol.x + clamp(S.kol.dx, -26, 26), S.kol.y + clamp(S.kol.dy, -26, 26), 17, 0, 7); c.fill();
        }
        for (const u of ucan) {
            const h = u.hedef(), e = u.t * u.t * (3 - 2 * u.t);
            tasCiz(u.h, u.x + (h.x - u.x) * e, u.y + (h.y - u.y) * e - Math.sin(u.t * Math.PI) * 50, k * (1.1 - 0.45 * e), true, 0, 1);
        }
    }

    return { G, V, boyut, dikMi, kur, menu, ciz, ilerle, sac, harfUcur, yukle, ex, ey, olcek: () => V.k, harfBoyu: (h) => tasYazi(h, tasK() * V.k), tasDip: (y) => ey(y) + (TAS_Y + 25.7 * tasK()) * V.k };
})();
