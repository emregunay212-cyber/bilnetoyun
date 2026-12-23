'use strict';
/* ============================================
   Kelime Kurtarma sahnesi — gökyüzü, balonlu sepet, uçan ada, yavru (tuval)
   --------------------------------------------
   Kural bilmez; game.js olayları söyler: durak(), dogru(), yanlis(i), yuksel(n), parasut(), don(), bin(), gecis(is).
   Ölçü birimi çizim pikselidir (tools/blender/oyunlar/kelime-kurtarma.py), k ekrana göre ölçek. Sepet hep aynı yerde kalır,
   dünya aşağı kayar; kelime bulununca sepet bir an gerçekten yukarı fırlar, sonra ada yaklaşmış olarak yerine oturur.
   ============================================ */
/* global OyunGorsel, KKMotor */
/* exported Sahne */
const Sahne = (function () {
  const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
  const GORSEL = OyunGorsel.ac('kelime-kurtarma', { once: ['sepet', 'gok', 'ada', 'zip', 'yavru', 'deniz'] });
  const GOK = [
    { r: ['#b3b2f2', '#f0cbe2', '#ffdcc4'], isik: 'rgba(255,241,205,0.95)', alt: '#e9d3ee' },
    { r: ['#bfa9f3', '#e6d2fb', '#fff1f6'], isik: 'rgba(255,255,255,0.9)', alt: '#eadcf8' },
    { r: ['#53c4d4', '#a2e6e2', '#fdf3d2'], isik: 'rgba(255,250,215,0.95)', alt: '#d5ecea' },
    { r: ['#8a6ac6', '#f28d92', '#ffd28c'], isik: 'rgba(255,226,150,0.95)', alt: '#f1c3c0' },
    { r: ['#6fcdbb', '#bdeed9', '#fdfbe4'], isik: 'rgba(255,255,225,0.95)', alt: '#d8efe4' },
    { r: ['#191844', '#41348a', '#8c66bd'], isik: null, alt: '#6f58ab' },
  ];
  const DIZILIS = {                      // balon düğümlerinin sepet ağzına göre yeri; önce arkadakiler çizilir
    6: [[-53, -96, 4], [-19, -116, 1], [19, -116, 3], [53, -96, 2], [-27, -70, 0], [27, -70, 4]],
    5: [[-47, -96, 3], [0, -112, 1], [47, -96, 4], [-25, -70, 0], [25, -70, 2]],
  };
  const yum = (t) => t * t * (3 - 2 * t), cik = (t) => 1 - Math.pow(1 - t, 3), sicra = (t) => { const c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const ara = (a, b, t) => a + (b - a) * t, kis = (v, a, b) => Math.max(a, Math.min(b, v));

  let cv, c, W = 0, H = 0, O = 1, R = { x: 0, y: 0, w: 1, h: 1 }, k = 1, t = 0, menu = true;
  const S = {
    rota: 0, durakNo: 0, yavru: null, ilerle: 0, kay: 0, atlama: 0, alcal: 0, alcalH: 0, aci: 0, aciV: 0, hop: 0,
    balonlar: [], ucan: [], parca: [], top: 'dur', topT: 0, bindi: 0, yavruMod: 'bekle', yavruT: 0,
    parasut: 0, konus: 0, perde: null, zip: false, misafir: [],
  };
  let gec = [];                          // süren geçişler: { t, sure, bekle, is, son }
  const gecir = (sure, is, son, bekle) => gec.push({ t: 0, sure, bekle: bekle || 0, is, son });

  /* ── Yerleşim ── */
  function yerles(w, h, bolge) {
    W = w; H = h; R = bolge; O = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * O); cv.height = Math.round(H * O);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    k = Math.min(R.h / 248, R.w / 336, 2.1);
  }
  const sepetX = () => R.x + R.w / 2 - 84 * k - kis(R.w / k - 336, 0, 120) * 0.22 * k;
  const sepetY = () => R.y + R.h - 58 * k - (R.h - 248 * k) * 0.42 + (S.alcal - S.ilerle * 3 - S.hop) * k - S.atlama;
  function adaYeri() {                   // uzakta küçük ve yukarıda başlar, her kelimede yaklaşır
    const q = yum(kis(S.ilerle / KKMotor.KELIME_SAYISI, 0, 1)), sx = sepetX(), genis = kis(R.w / k - 336, 0, 150);
    const x1 = sx + 154 * k, y1 = R.y + R.h - 66 * k - (R.h - 248 * k) * 0.42;
    return { x: ara(x1 + (14 + genis * 0.7) * k, x1 + genis * 0.12 * k, q), y: ara(R.y + 66 * k, y1, q), s: ara(0.60, 1, q) * k };
  }
  const adim = () => Math.max(84, 104 * k);      // bir kelimede dünyanın kaydığı ekran pikseli

  /* ── Olaylar ── */
  function balonKur(n) {
    S.balonlar = DIZILIS[n].map(([x, y, renk], i) => ({ x, y, renk, faz: i * 1.7, boy: 1, var_: true, sx: 0, vx: 0 }));
  }
  function durak(a) {
    menu = false;
    gec = [];
    Object.assign(S, {
      rota: a.rota, durakNo: a.durakNo, yavru: a.yavru, ilerle: a.no || 0, kay: (a.durakNo * 4 + (a.no || 0)) * 100, atlama: 0, alcal: 0, alcalH: 0,
      aci: 0, aciV: 0, hop: 0, ucan: [], parca: [], top: 'dur', bindi: 0, yavruMod: 'bekle', yavruT: 0, parasut: 0, konus: 0, zip: !!a.zip, misafir: [],
    });
    balonKur(a.balon);
  }
  function menuKur(rota, misafir) {
    durak({ rota, durakNo: 0, yavru: null, balon: 6, no: 0 });
    menu = true; S.zip = true; S.misafir = misafir || []; S.ilerle = 4; S.perde = null;
  }
  function poz(ad) { S.top = ad; S.topT = 0; }
  function dogru() {
    S.aciV += 0.5; poz('sevinc'); S.topSure = 0.55;
    gecir(0.42, (q) => { S.hop = Math.sin(q * Math.PI) * 9; });
  }
  function yanlis(i) {
    const b = S.balonlar[i];
    poz('saskin'); S.topSure = 1;
    S.aciV += b && b.x < 0 ? -1.5 : 1.5;
    if (!b || !b.var_) return;
    const [x, y] = balonYeri(b);
    b.var_ = false; b.boy = 0;
    S.ucan.push({ renk: b.renk, x, y: y - 30 * k, vx: (b.x < 0 ? -1 : 1) * 150, vy: -210, a: b.x < 0 ? 2.4 : 0.6, t: 0 });
    sac(x, y - 34 * k, 9, RENK[b.renk], 150);
    S.alcalH = S.balonlar.filter((q) => !q.var_).length * 4.2;
  }
  function doldur(bas) {                 // sönen balonlar yeniden şişer
    let n = 0;
    for (const b of S.balonlar) if (!b.var_) {
      b.var_ = true; b.boy = 0.001;
      gecir(0.55, (q) => { b.boy = Math.max(0.001, sicra(q)); }, null, (bas || 0) + n++ * 0.09);
    }
    S.alcalH = 0;
  }
  function yuksel(no) {
    const bas = S.ilerle, kay = S.kay, A = adim(), F = kis(R.h * 0.30, 64, 150);
    poz('sevinc'); S.topSure = 1.7;
    doldur(0.05);
    sac(sepetX(), sepetY() - 60 * k, 16, null, 230);
    gecir(1.35, (q) => {
      S.ilerle = ara(bas, no, yum(kis((q - 0.12) / 0.88, 0, 1)));
      S.kay = ara(kay, kay + A, yum(q));
      S.atlama = F * (q < 0.42 ? cik(q / 0.42) : 1 - yum((q - 0.42) / 0.58));     // önce yukarı fırlar, sonra dünya ona yetişir
    }, () => { S.atlama = 0; S.ilerle = no; });
    S.aciV += 0.7;
  }
  function bin(son) {                    // yavru adadan sepete atlar
    S.yavruMod = 'atla';
    gecir(0.75, (q) => { S.bindi = q; }, () => {
      S.yavruMod = 'sepette'; S.bindi = 1; S.aciV += 1.2; poz('sevinc'); S.topSure = 2.6;
      S.hop = 0; gecir(0.4, (q) => { S.hop = -Math.sin(q * Math.PI) * 6; });
      sac(sepetX() + 24 * k, sepetY() - 30 * k, 22, null, 260);
      if (son) son();
    }, 0.1);
  }
  function parasut() {
    poz('saskin'); S.topSure = 1.2;
    for (const b of S.balonlar) if (b.var_) { b.var_ = false; b.boy = 0; }
    gecir(0.4, (q) => { S.parasut = Math.max(0.001, sicra(q)); });
    gecir(1.1, (q) => { S.konus = yum(q); }, null, 0.5);
    // Paraşüt açılınca sepet yukarı çekilir, sonra panonun üstünde bekleyen buluta yavaşça konar
    const yer = -(R.konma || 28);
    S.alcalH = yer - 16;
    gecir(1.3, (q) => { S.alcalH = yer - 16 * (1 - yum(q)); }, null, 0.45);
  }
  function don() {                       // buluttan yeniden havalanır
    doldur(0);
    gecir(0.35, (q) => { S.parasut = 1 - q; }, () => { S.parasut = 0; });
    gecir(0.8, (q) => { S.konus = 1 - yum(q); }, () => { S.konus = 0; }, 0.25);
  }
  function gecis(is) {                   // bulut katmanından geçiş: tam kapandığı anda `is` çalışır
    S.perde = { t: 0, is };
  }

  /* ── Parçacıklar ── */
  const RENK = ['#ff6b5e', '#ffc23d', '#3cc8a0', '#8b6cf0', '#37a8f0'];
  function sac(x, y, n, renk, guc) {
    if (DURGUN.matches) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, g = guc * (0.35 + Math.random() * 0.75);
      S.parca.push({ x, y, vx: Math.cos(a) * g, vy: Math.sin(a) * g - guc * 0.35, a, va: (Math.random() - 0.5) * 14, renk: renk || RENK[i % 5], t: 0, son: 0.6 + Math.random() * 0.6, b: (3 + Math.random() * 4) * Math.max(0.8, k) });
    }
  }

  const rasgele = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };     // hep aynı dağılım

  /* ── Zaman ── */
  function ilerlet(dt) {
    t += dt; S.topT += dt; S.yavruT += dt;
    const bu = gec; gec = [];
    for (const g of bu) {
      if (g.bekle > 0) { g.bekle -= dt; gec.push(g); continue; }
      g.t = Math.min(1, g.t + dt / g.sure);
      g.is(g.t);
      if (g.t < 1) gec.push(g); else if (g.son) g.son();
    }
    S.alcal += (S.alcalH - S.alcal) * Math.min(1, dt * 5);
    S.aciV += (-S.aci * 26 - S.aciV * 2.6) * dt; S.aci = kis(S.aci + S.aciV * dt, -0.3, 0.3);
    for (const b of S.balonlar) { b.vx += (-b.sx * 40 - b.vx * 3.4 - S.aciV * 60) * dt; b.sx = kis(b.sx + b.vx * dt, -12, 12); }
    for (const u of S.ucan) {            // havası kaçan balon kıvrıla kıvrıla uçar
      u.t += dt; u.a += Math.sin(u.t * 13) * dt * 11;
      const g = 330 * Math.max(0, 1 - u.t * 0.75);
      u.vx += (Math.cos(u.a) * g - u.vx) * dt * 6; u.vy += (-Math.abs(Math.sin(u.a)) * g + u.t * 240 - u.vy) * dt * 6;
      u.x += u.vx * dt; u.y += u.vy * dt;
    }
    S.ucan = S.ucan.filter((u) => u.t < 1.5);
    for (const p of S.parca) { p.t += dt; p.vy += 420 * dt; p.vx *= 1 - dt * 1.6; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; }
    S.parca = S.parca.filter((p) => p.t < p.son);
    if (S.perde) {
      const P = S.perde;
      P.t += dt / (DURGUN.matches ? 0.5 : 1.15);
      if (P.t >= 0.5 && P.is) { const is = P.is; P.is = null; is(); }
      if (P.t >= 1) S.perde = null;
    }
  }

  /* ── Çizim ── */
  let gokBez = null, gokAd = '', ay = [0, 0, 0];         // gökyüzü her karede değil, rota ya da ekran değişince boyanır
  function gok() {
    const ad = [S.rota, W, H, O, S.rota === 5 && !!GORSEL.resim('gok'), R.x, R.y, R.w].join();
    if (ad !== gokAd) {
      gokAd = ad;
      gokBez = gokBez || document.createElement('canvas');
      gokBez.width = cv.width; gokBez.height = cv.height;
      const asil = c;
      c = gokBez.getContext('2d'); c.setTransform(O, 0, 0, O, 0, 0);
      gokBoya();
      c = asil;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(gokBez, 0, 0); c.setTransform(O, 0, 0, O, 0, 0);
    if (S.rota !== 5) return;
    c.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = rasgele(i) * W, y = (rasgele(i + 200) * H + S.kay * 0.05) % (H * 0.86), b = 1.2 + (i % 4) * 0.7;
      if (Math.hypot(x - ay[0], y - ay[1]) < ay[2]) continue;      // ayın önünde yıldız olmaz
      c.globalAlpha = 0.3 + 0.55 * (DURGUN.matches ? 0.5 : 0.5 + 0.5 * Math.sin(t * (0.8 + (i % 5) * 0.3) + i));
      c.beginPath(); c.arc(x, y, b * 0.6, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }
  function gokBoya() {
    const G = GOK[S.rota], g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, G.r[0]); g.addColorStop(0.55, G.r[1]); g.addColorStop(1, G.r[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (G.isik) {                        // ufuktaki güneşin ışığı
      const x = W * 0.16, y = H * 0.80, r = Math.max(W, H) * 0.62, i = c.createRadialGradient(x, y, 0, x, y, r);
      i.addColorStop(0, G.isik); i.addColorStop(0.16, G.isik.replace(/[\d.]+\)$/, '0.55)')); i.addColorStop(1, G.isik.replace(/[\d.]+\)$/, '0)'));
      c.fillStyle = i; c.fillRect(0, 0, W, H);
    } else {
      const dar = W < 760 || H < 480, x = dar ? R.x + R.w * 0.53 : W * 0.10, y = dar ? R.y + 34 * kis(H / 520, 0.7, 1.4) : H * 0.24, r = Math.min(W, H) * 0.32, i = c.createRadialGradient(x, y, 0, x, y, r);
      i.addColorStop(0, 'rgba(255,240,180,0.5)'); i.addColorStop(1, 'rgba(255,240,180,0)');
      c.fillStyle = i; c.fillRect(x - r, y - r, r * 2, r * 2);
      GORSEL.ciz(c, 'ay', x, y, kis(H / 520, 0.7, 1.4));
      ay = [x, y, 44 * kis(H / 520, 0.7, 1.4)];
    }
  }
  const mod = (a, n) => ((a % n) + n) % n;
  function uzak() {                      // puslu uzak adalar ve bulutlar: sepet yükseldikçe aşağı kayar
    const gece = S.rota === 5, ak = DURGUN.matches ? 0 : t, bo = kis(Math.min(W, H) / 620, 0.55, 1.25), ust = H + 260;
    const alfa = gece ? 0.34 : 0.42;
    [[0.07, gece ? 0.56 : 0.30, 0.34, 1], [0.93, 0.60, 0.42, 3], [0.60, 0.86, 0.26, 2], [0.40, 0.10, 0.22, 4]].forEach(([x, y, b, n], i) => {
      GORSEL.ciz(c, 'ada_' + ((S.rota + n) % 6), x * W + Math.sin(ak * 0.18 + i) * 6, mod(y * ust + S.kay * 0.16, ust) - 130, b * bo * 1.25, { alfa });
    });
    const yan = W + 320;
    [[0.10, 0.16, 0.95, 0, 0.30], [0.62, 0.42, 0.75, 1, 0.26], [0.86, 0.22, 1.05, 3, 0.36], [0.33, 0.66, 0.85, 2, 0.34], [0.98, 0.82, 1.1, 0, 0.42], [0.02, 0.92, 1.15, 3, 0.45]].forEach(([x, y, b, n, hiz], i) => {
      GORSEL.ciz(c, 'bulut_' + n, mod(x * yan + ak * (4 + i * 1.4), yan) - 160, mod(y * ust + S.kay * hiz, ust) - 130, b * bo, { alfa: gece ? 0.26 : 0.85 });
    });
  }
  function deniz() {
    const r = GORSEL.resim('deniz'), b = kis(Math.min(W, H) / 560, 0.6, 1.2), g = Math.round(560 * b * O) / O, h = 130 * b;
    if (!r) return;
    const y = H - h * 0.62 + kis(S.ilerle, 0, 4) * 5 * b, ak = DURGUN.matches ? 0 : t * 6;
    c.save();
    if (S.rota === 5) c.globalAlpha = 0.42;
    for (let x = -Math.round(mod(ak, g) * O) / O; x < W; x += g) c.drawImage(r, x, y, g, h);      // tam piksel: ek yeri görünmesin
    c.restore();
  }
  function balonYeri(b) {                // düğümün ekrandaki yeri
    const s = DURGUN.matches ? 0 : Math.sin(t * 1.3 + b.faz) * 2.2, d = DURGUN.matches ? 0 : Math.cos(t * 1.7 + b.faz) * 1.6;
    const x = b.x + b.sx + s, y = b.y + d, a = S.aci * 0.55;
    return [sepetX() + (x * Math.cos(a) - y * Math.sin(a)) * k, sepetY() + konma() + (x * Math.sin(a) + y * Math.cos(a)) * k];
  }
  const konma = () => S.konus * 5 * k;
  const donuk = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  function ip(x1, y1, x2, y2, sark) {
    c.lineCap = 'round';
    for (const [renk, w] of [['rgba(92,64,128,0.75)', 2.5], ['#fff4dc', 1.25]]) {
      c.strokeStyle = renk; c.lineWidth = Math.max(w === 2.5 ? 1.9 : 0.9, w * k);
      c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2 + sark * k, (y1 + y2) / 2, x2, y2); c.stroke();
    }
  }
  function yavruCiz(ad, mutlu, x, y, s, a) {
    if (!GORSEL.ciz(c, `${ad.tur}_${ad.renk}_${mutlu ? 1 : 0}`, x, y, s, a)) { c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(x, y - 22 * s, 20 * s, 0, 7); c.fill(); }
  }
  function ada() {
    const A = adaYeri(), sal = DURGUN.matches ? 0 : Math.sin(t * 0.9) * 2.4 * A.s;
    const y = A.y + sal;
    if (!GORSEL.ciz(c, 'ada_' + S.rota, A.x, y, A.s)) { c.fillStyle = '#9a7cc9'; c.beginPath(); c.ellipse(A.x, y + 20 * A.s, 88 * A.s, 34 * A.s, 0, 0, 7); c.fill(); }
    if (S.zip) GORSEL.ciz(c, 'zip_salla_' + (DURGUN.matches ? 0 : Math.floor(t * 4) % 2), A.x + (menu ? -34 : 22) * A.s, y + 6 * A.s, A.s * 0.92, menu ? undefined : { ex: 1 });
    S.misafir.forEach((m, i) => { const z = t * 2 + i * 1.3; yavruCiz(m, Math.sin(z) > 0.6, A.x + [8, 44, -66][i] * A.s, y + [14, 9, 12][i] * A.s, A.s * 0.72); });
    if (S.yavru && S.yavruMod === 'bekle') {
      const z = S.yavruT % 2.6, el = z > 1.9 || S.ilerle > 3.2, hop = el && !DURGUN.matches ? Math.abs(Math.sin(S.yavruT * 9)) * 5 : 0;
      golge(A.x - 26 * A.s, y + 9 * A.s, 20 * A.s);
      yavruCiz(S.yavru, el, A.x - 26 * A.s, y + (10 - hop) * A.s, A.s * 1.06, { ey: 1 + (DURGUN.matches ? 0 : Math.sin(S.yavruT * 3) * 0.018) });
    }
    return { x: A.x - 26 * A.s, y: y + 10 * A.s, s: A.s * 1.06 };
  }
  function golge(x, y, r) { c.fillStyle = 'rgba(92,60,160,0.20)'; c.beginPath(); c.ellipse(x, y, r, r * 0.3, 0, 0, 7); c.fill(); }
  function sepet(yv) {
    const x = sepetX(), y = sepetY() + konma() + (DURGUN.matches ? 0 : Math.sin(t * 1.4) * 1.8 * k), a = S.aci * 0.8;
    if (S.konus > 0) GORSEL.ciz(c, 'bulut_3', x, y + (56 + (1 - S.konus) * 60) * k, k * 0.92, { alfa: S.rota === 5 ? S.konus * 0.8 : S.konus });
    const uc = (s) => { const [dx, dy] = donuk(s * 43.5, -6, a); return [x + dx * k, y + dy * k]; };
    if (S.parasut > 0) {                 // paraşüt ve askı ipleri
      const px = x + Math.sin(t * 1.5) * 2 * k, py = y - 84 * k, b = S.parasut;
      for (const q of [-74, -44, -16, 16, 44, 74]) ip(px + q * b * k, py + (Math.abs(q) > 60 ? -3 : 7) * k, ...uc(q < 0 ? -1 : 1), 0);
      if (!GORSEL.ciz(c, 'parasut', px, py, k * 0.98, { ex: b, ey: b })) { c.fillStyle = '#ff6b5e'; c.beginPath(); c.arc(px, py, 70 * k * b, Math.PI, 0); c.fill(); }
    }
    for (const b of S.balonlar) if (b.var_) { const [bx, by] = balonYeri(b); ip(bx, by, ...uc(b.x < 0 || (b.x === 0) ? -1 : 1), b.x < 0 ? -3 : 3); }
    for (const b of S.balonlar) if (b.var_) {
      const [bx, by] = balonYeri(b);
      if (!GORSEL.ciz(c, 'balon_' + b.renk, bx, by, k, { don: S.aci * 0.4 + b.sx * 0.012, ex: b.boy, ey: b.boy })) { c.fillStyle = RENK[b.renk]; c.beginPath(); c.arc(bx, by - 34 * k, 21 * k * b.boy, 0, 7); c.fill(); }
    }
    c.save();
    c.translate(x, y); c.rotate(a);
    GORSEL.ciz(c, 'sepet_arka', 0, 0, k);
    let ad = 'top_dur_' + (DURGUN.matches ? 0 : Math.floor(t * 5) % 4);
    if (S.topT < (S.topSure || 0)) ad = S.top === 'saskin' ? 'top_saskin_' + (DURGUN.matches ? 0 : Math.floor(S.topT * 7) % 2) : S.top === 'sevinc' ? 'top_sevinc_' + (DURGUN.matches ? 1 : Math.floor(S.topT * 9) % 4) : ad;
    GORSEL.ciz(c, ad, -15 * k, 1 * k, k);
    if (S.yavruMod === 'sepette') yavruCiz(S.yavru, true, 23 * k, (19 - (DURGUN.matches ? 0 : Math.abs(Math.sin(t * 6)) * 4)) * k, k * 1.02);
    if (!GORSEL.ciz(c, 'sepet_on', 0, 0, k)) { c.fillStyle = '#c98a4b'; c.fillRect(-42 * k, 0, 84 * k, 44 * k); }
    c.restore();
    if (S.yavruMod === 'atla') {         // adadan sepete yay çizerek
      const q = S.bindi, bx = x + 23 * k, by = y + 4 * k;
      yavruCiz(S.yavru, true, ara(yv.x, bx, yum(q)), ara(yv.y, by, q) - Math.sin(q * Math.PI) * 74 * k, ara(yv.s, k * 1.02, q), { don: DURGUN.matches ? 0 : -Math.sin(q * Math.PI * 2) * 0.22 });
    }
  }
  function ciz() {
    gok(); uzak(); deniz();
    const yv = ada();
    sepet(yv);
    for (const u of S.ucan) GORSEL.ciz(c, 'sonmus_' + u.renk, u.x, u.y, k * kis(1.15 - u.t * 0.35, 0.5, 1.15), { don: u.a + Math.PI, alfa: kis((1.5 - u.t) * 2.5, 0, 1) });
    for (const p of S.parca) {
      c.save(); c.globalAlpha = kis((p.son - p.t) * 3, 0, 1); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.renk;
      c.beginPath(); c.ellipse(0, 0, p.b, p.b * 0.55, 0, 0, 7); c.fill(); c.restore();
    }
    if (S.perde) perde(S.perde.t);
  }
  function perde(q) {
    const gece = S.rota === 5, b = Math.max(1, W / 900), dal = 120 * b, boy = H * 1.15 + dal * 2, y = ara(-boy - dal, H + dal, q);
    c.fillStyle = gece ? '#b9a8e6' : '#f1e8fc';
    c.fillRect(0, y + dal * 0.55, W, boy - dal * 1.1);
    const sira = Math.ceil((boy - dal) / (118 * b));       // içi de bulut dolu: düz bir perde gibi durmasın
    for (let n = 0; n <= sira; n++) {
      const ust = y + dal * 0.62 + (boy - dal * 1.04) * n / sira;
      if (ust < -90 * b || ust > H + 90 * b) continue;
      for (let i = -1; i * 150 * b < W + 200; i++) GORSEL.ciz(c, 'bulut_' + mod(i + n * 3, 4), (i + (n % 2) * 0.5) * 150 * b, ust + (i % 2 ? 14 : 0) * b, b * 1.35);
    }
  }

  function kur(tuval) { cv = tuval; c = cv.getContext('2d'); }
  return {
    GORSEL, S, GOK, kur, yerles, durak, menuKur, dogru, yanlis, yuksel, bin, parasut, don, gecis, ilerlet, ciz,
    olcu: () => ({ k, sepetX: sepetX(), sepetY: sepetY() + konma(), R, menu, bosta: !gec.length && !S.perde }),
  };
})();
