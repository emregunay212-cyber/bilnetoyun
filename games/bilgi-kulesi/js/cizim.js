/* ============================================
   Bilgi Kulesi sahnesi — gök, kasaba, kule, Tırmanan Zıp, çan (tuval)
   --------------------------------------------
   Dünya ölçüsü çizim pikselidir, y yukarı artar, kule ekseni x = 0. Bir kat 120, kapı katı 140, saat katı 240.
   Kural bilmez: game.js "zıpla, süzül, çanı çal" der. Resimler inmezse aynı yerlere düz şekiller çizilir (R yanlış döner).
   ============================================ */
/* global OyunGorsel, Sahne:writable */
const Sahne = (() => {
  'use strict';
  const { clamp } = EduKit;
  const KAT = 120, KAPI = 140, SAAT = 240, CAN = 170, TAU = Math.PI * 2;
  const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
  const cv = document.getElementById('cv'), c = cv.getContext('2d');

  /* ── Resimler: sayfa inmeden çizim düz şekle düşer; inmeyen sayfa kare başına değil, en çok iki kez yeniden istenir ── */
  const GORSEL = OyunGorsel.ac('bilgi-kulesi', { once: ['kule', 'zip'] }), T = window.OYUN_GORSEL['bilgi-kulesi'], hazir = {};
  GORSEL.hazir.catch(() => {});
  function yukle(ad, n = 0) {
    return GORSEL.yukle(ad).then((r) => { hazir[ad] = r; }, () => { if (n < 2) setTimeout(() => yukle(ad, n + 1), 4000 * (n + 1)); });
  }
  const ilkler = Promise.all([yukle('kule'), yukle('zip')]);
  ilkler.then(() => ['gok', 'kasaba_gece', 'meydan', 'dost', 'kasaba_gunduz'].forEach((ad) => yukle(ad)));
  const R = (ad, x, y, k, a) => !!hazir[T.kare[ad] && T.kare[ad][0]] && GORSEL.ciz(c, ad, x, y, k, a);

  /* ── Görünüm ve durum ── */
  const V = { w: 0, h: 0, ust: 0, taban: 0, ex: 0, k: 1, dik: false, ayak: 0.27 };            // sahnenin oyundaki bölgesi
  const TAM = { ust: 0, taban: 0, ex: 0, k: 1 };                                               // çan çalarken: bütün ekran
  const S = {
    mod: 'menu', tam: 0, kat: 0, gok: 0, hedefGok: 0, zaman: 0,
    zip: { x: -118, y: 0, bak: 1, poz: 'dur', t: 0, ez: 1 }, hareket: null, bosta: 0,
    isik: Array(13).fill(0), yanik: 0, kam: { y: 0, final: 0, hedefFinal: 0 },
    saat: 0, hedefSaat: 0, dakika: 0, canAci: 0, canGuc: 0, ip: 0, ipVar: false, halat: 0, halatVar: false,
    top: { kat: 3, mutlu: 0, var_: true }, baykus: null, ruzgar: 0, parcalar: [], menu: { katlar: 2, k: 1, yanik: 0, gunduz: false },
  };
  const yuva = (n) => {                                                       // n. kata çıkmış Zıp'ın yeri
    if (n <= 0) return { x: -118, y: -3, bak: 1 };
    if (n >= 12) return { x: -112, y: tabanY(12) + 13, bak: 1 };
    const s = n % 2 ? 1 : -1;
    return { x: s * (n % 3 === 0 ? 104 : 94), y: tabanY(n) + 13, bak: -s };
  };
  const tabanY = (n) => KAPI + (n - 1) * KAT;

  function yerles(W, H, b) {
    const o = Math.min(2, window.devicePixelRatio || 1);
    V.w = W; V.h = H; V.o = o;
    if (cv.width !== Math.round(W * o) || cv.height !== Math.round(H * o)) { cv.width = Math.round(W * o); cv.height = Math.round(H * o); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    Object.assign(V, b);
    TAM.taban = H; TAM.ust = 0; TAM.ex = W / 2;
    TAM.k = Math.min(H / 740, W / 380);
    ciz();
  }

  /* ── Komutlar ── */
  function basla(kat) {
    Object.assign(S, { mod: 'oyun', tam: 0.6, kat, gok: kat, hedefGok: kat, hareket: null, bosta: 0, saat: kat, hedefSaat: kat, dakika: 0, canAci: 0, canGuc: 0, ip: 0, ipVar: false, halat: 0, halatVar: false, baykus: null, ruzgar: 0, parcalar: [] });
    for (let i = 0; i < 13; i++) S.isik[i] = i && i <= kat ? 1 : 0;
    S.yanik = kat;
    const y = yuva(kat);
    Object.assign(S.zip, { x: y.x, y: y.y, bak: y.bak, poz: 'dur', t: 0, ez: 1 });
    S.top = { kat: kat < 3 ? 3 : kat < 6 ? 6 : 9, mutlu: 0, var_: kat < 9 };
    S.kam.final = S.kam.hedefFinal = 0;
    S.kam.y = kamHedef();
  }
  function zipla(kat) {
    const a = yuva(kat);
    S.kat = kat; S.hedefSaat = kat; S.hedefGok = Math.max(S.hedefGok, kat); S.yanik = Math.max(S.yanik, kat); S.bosta = 0;
    S.hareket = { tur: 'zipla', t: 0, sure: 0.64, x0: S.zip.x, y0: S.zip.y, x1: a.x, y1: a.y, bak1: a.bak };
    S.zip.bak = a.x > S.zip.x ? 1 : -1;
    S.halatVar = false;
  }
  function suzul(kat) {
    const a = yuva(kat);
    S.kat = kat; S.hedefSaat = kat; S.bosta = 0; S.halatVar = false;
    S.hareket = { tur: 'suzul', t: 0, sure: 1.05, x0: S.zip.x, y0: S.zip.y, x1: a.x, y1: a.y, bak1: a.bak };
  }
  function tutundu() { S.hareket = { tur: 'tut', t: 0, sure: 0.8, x0: S.zip.x, y0: S.zip.y, x1: S.zip.x, y1: S.zip.y, bak1: S.zip.bak }; S.halatVar = false; }
  const halatTak = (v) => { S.halatVar = v; };
  const topKutla = (kat) => { S.top = { kat, mutlu: 2.4, var_: true }; };
  const baykusUc = () => { S.baykus = { t: 0 }; };
  const esintiEs = () => { S.ruzgar = 1; };
  function canCal() { S.ipVar = true; S.kam.hedefFinal = 1; S.top.var_ = false; S.zip.poz = 'ip'; S.zip.t = S.zip.ipT = 0; }
  const canVur = () => { S.canGuc = 1; S.zip.t = 0; sac(-112, tabanY(12) + SAAT + 70, 10, 150); };
  function menu(ayar) { S.mod = 'menu'; S.hareket = null; S.parcalar = []; Object.assign(S.menu, ayar); }

  function sac(x, y, n, hiz) {
    if (DURGUN.matches) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, h = hiz * (0.5 + Math.random() * 0.7); S.parcalar.push({ x, y, vx: Math.cos(a) * h, vy: Math.sin(a) * h + hiz * 0.5, t: 0, sure: 0.7 + Math.random() * 0.5, r: 4 + Math.random() * 5, d: a, renk: ['#ffd057', '#fff3c4', '#8fdcc6'][i % 3] }); }
  }

  /* ── Zaman ── */
  const eas = (u) => 1 - (1 - u) ** 3, yumus = (u) => u * u * (3 - 2 * u);
  const yaklas = (a, b, hiz, dt) => a + (b - a) * (1 - Math.exp(-hiz * dt));
  function kamHedef() {
    const H = (V.taban - V.ust) / V.k;                                        // sahnede görünen boy
    const ayak = S.hareket && S.hareket.tur === 'zipla' ? S.hareket.y1 : S.zip.y;
    return Math.max(-Math.min(64, H * 0.17), ayak - H * V.ayak);
  }
  function adim(dt) {
    S.zaman += dt; S.bosta += dt; S.tam -= dt; S.zip.t += dt; S.zip.ipT += dt * 2.5;
    const h = S.hareket, z = S.zip;
    if (h) {
      h.t += dt;
      const u = clamp(h.t / h.sure, 0, 1);
      if (h.tur === 'zipla') {
        const bas = 0.14, v = clamp((u - bas) / (1 - bas), 0, 1), tepe = Math.max(h.y0, h.y1) - Math.min(h.y0, h.y1) + 46;
        if (u < bas) { z.poz = 'dur'; z.ez = 1 - 0.20 * Math.sin((u / bas) * Math.PI / 2); } else {
          z.ez = 1 + 0.12 * (1 - v);
          z.x = h.x0 + (h.x1 - h.x0) * yumus(v);
          const p = 0.62;                                                     // tepeye varış anı
          z.y = v < p ? h.y0 + tepe * (1 - (1 - v / p) ** 2) : h.y1 + (h.y0 + tepe - h.y1) * (1 - ((v - p) / (1 - p)) ** 2);
          z.poz = v < 0.42 ? 'sicra' : v < 0.72 ? 'tepe' : 'kon';
        }
      } else if (h.tur === 'suzul') {
        const kisa = Math.abs(h.y0 - h.y1) < 20, v = yumus(u), kabar = Math.sin(Math.min(1, u * 1.15) * Math.PI) * (kisa ? 46 : 26);
        z.x = h.x0 + (h.x1 - h.x0) * v + Math.sin(u * TAU * 1.5) * 16 * (1 - u);
        z.y = h.y0 + (h.y1 - h.y0) * v + kabar;
        z.poz = 'semsiye'; z.ez = 1;
      } else if (h.tur === 'tut') {
        const v = Math.sin(u * Math.PI);
        z.y = h.y0 - 16 * v * Math.abs(Math.cos(u * 9)) * (1 - u * 0.4);
        z.x = h.x0 + Math.sin(u * 14) * 7 * (1 - u);
        z.poz = u < 0.75 ? 'kon' : 'dur';
      }
      if (u >= 1) {
        z.x = h.x1; z.y = h.y1; z.bak = h.bak1; z.poz = 'dur'; z.t = 0; S.hareket = null;
        z.inis = h.tur === 'zipla' ? 0.16 : 0;
        if (h.tur === 'zipla') { S.isik[S.kat] = Math.max(S.isik[S.kat], 0.01); sac(0, tabanY(Math.min(11, S.kat)) + 66, S.kat % 3 ? 7 : 12, 120); if (S.kat < 12) { z.poz = 'sevinc'; z.t = 0; } }
      }
    } else {
      if (z.inis > 0) { z.inis -= dt; z.ez = 1 - 0.16 * Math.sin(clamp(z.inis / 0.16, 0, 1) * Math.PI); } else z.ez = 1;
      if (z.poz === 'sevinc' && z.t > 0.9) { z.poz = 'dur'; z.t = 0; }
      if (z.poz === 'dur' && S.bosta > 9) z.poz = 'dusun';
      if (z.poz === 'dusun' && S.bosta < 1) z.poz = 'dur';
    }
    for (let i = 1; i <= S.yanik; i++) if (S.isik[i] > 0) S.isik[i] = Math.min(1, S.isik[i] + dt * 3.2);
    S.gok = yaklas(S.gok, S.hedefGok, S.kam.hedefFinal ? 1.5 : 1.8, dt);
    if (Math.abs(S.saat - S.hedefSaat) > 0.002) { const y = yaklas(S.saat, S.hedefSaat, 4, dt); S.dakika = (S.hedefSaat - y) % 1; S.saat = y; } else { S.saat = S.hedefSaat; S.dakika = 0; }
    S.kam.y = yaklas(S.kam.y, kamHedef(), 5, dt);
    S.kam.final = yaklas(S.kam.final, S.kam.hedefFinal, 3.2, dt);
    S.halat = yaklas(S.halat, S.halatVar ? 1 : 0, 9, dt);
    if (S.canGuc > 0) { S.canGuc = Math.max(0, S.canGuc - dt * 0.75); S.canT = (S.canT || 0) + dt; S.canAci = Math.sin(S.canT * 8.5) * 0.42 * S.canGuc; } else { S.canT = 0; S.canAci = 0; }
    if (S.ruzgar > 0) S.ruzgar = Math.max(0, S.ruzgar - dt / 1.1);
    if (S.baykus) { S.baykus.t += dt / 1.5; if (S.baykus.t >= 1) S.baykus = null; }
    if (S.top.mutlu > 0) { S.top.mutlu -= dt; if (S.top.mutlu <= 0) { const n = S.top.kat + 3; if (n > 9) S.top.var_ = false; else S.top.kat = n; } }
    for (const p of S.parcalar) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 330 * dt; p.d += dt * 5; }
    S.parcalar = S.parcalar.filter((p) => p.t < p.sure);
  }

  /* ── Gök ── */
  const GOK = [[0, '#141b3c', '#2b3a6b'], [3, '#1e2a57', '#4a5a96'], [5, '#3a3f78', '#b0779a'], [6, '#5c6aa8', '#f2a98c'], [8, '#7fb3dc', '#ffe0b0'], [10, '#7cc4ea', '#ddf2f5'], [12, '#6cc0ee', '#fff3cf']]
    .map(([t, a, b]) => [t, a, b].map((v) => (typeof v === 'number' ? v : [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)))));
  function gokRengi(t) {
    let i = 0;
    while (i < GOK.length - 2 && t > GOK[i + 1][0]) i++;
    const [t0, a0, b0] = GOK[i], [t1, a1, b1] = GOK[i + 1], u = clamp((t - t0) / (t1 - t0), 0, 1), k = (x, y) => `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * u))})`;
    return [k(a0, a1), k(b0, b1)];
  }
  const geceMi = (t) => 1 - clamp((t - 4.6) / 3, 0, 1);
  const YILDIZ = Array.from({ length: 70 }, (_, i) => { const r = (n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2) ** 1.3 * 0.78, 0.7 + r(3) * 1.5, r(4) * TAU]; });
  const BULUT = [[0.08, 0.16, 0.95, 0], [0.42, 0.09, 0.8, 1], [0.70, 0.27, 1.05, 3], [0.93, 0.13, 0.75, 2], [0.24, 0.40, 0.7, 2]];

  function gokCiz(t, k, ex, kay) {
    const W = V.w, H = V.h, [a, b] = gokRengi(t), g = c.createLinearGradient(0, 0, 0, H * 0.94), gece = geceMi(t);
    g.addColorStop(0, a); g.addColorStop(1, b);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const sonus = clamp(1 - (t - 2.5) / 2.5, 0, 1);
    if (sonus > 0) {
      c.fillStyle = '#fff6d8';
      for (const [x, y, r, f] of YILDIZ) { c.globalAlpha = sonus * (0.55 + 0.35 * Math.sin(S.zaman * 1.6 + f)); c.beginPath(); c.arc(x * W, y * H, r * Math.max(1, k * 0.9), 0, TAU); c.fill(); }
      c.globalAlpha = 1;
    }
    const isX = Math.max(46 * k, ex - Math.max(178 * k, Math.min(270 * k, ex * 0.6))), yuk = V.taban - V.ust;
    const ay = t / 5.4, r = clamp(k, 0.55, 1.6);
    if (ay < 1.1) {
      const y = V.ust + yuk * (0.17 + 0.55 * ay * ay);
      c.globalAlpha = clamp((1.1 - ay) * 4, 0, 1);
      const p = c.createRadialGradient(isX, y, 20 * r, isX, y, 92 * r);
      p.addColorStop(0, 'rgba(255,240,190,.34)'); p.addColorStop(1, 'rgba(255,240,190,0)');
      c.fillStyle = p; c.fillRect(isX - 92 * r, y - 92 * r, 184 * r, 184 * r);
      if (!R('ay', isX, y, 0.92 * r)) { c.fillStyle = '#fdeeb4'; daire(isX, y, 32 * r); }
      c.globalAlpha = 1;
    }
    if (t > 5) {
      const u = clamp((t - 5) / 7, 0, 1), y = V.ust + yuk * (0.80 - 0.60 * eas(u));
      const p = c.createRadialGradient(isX, y, 20 * r, isX, y, 150 * r);
      p.addColorStop(0, 'rgba(255,232,150,.60)'); p.addColorStop(1, 'rgba(255,232,150,0)');
      c.fillStyle = p; c.fillRect(isX - 150 * r, y - 150 * r, 300 * r, 300 * r);
      if (!R('gunes', isX, y, 1.05 * r, { don: DURGUN.matches ? 0 : S.zaman * 0.06 })) { c.fillStyle = '#ffd34a'; daire(isX, y, 32 * r); }
    }
    for (const [x, y, b2, n] of BULUT) {
      const gen = W + 300 * k, kx = ((x * gen + (DURGUN.matches ? 0 : S.zaman * 5 * b2)) % gen) - 150 * k, ky = H * y + kay * 0.16 * b2;
      if (ky < H * 0.9) R('bulut_' + n, kx, ky, k * b2 * 0.85, { alfa: 0.92 - 0.62 * gece });
    }
  }
  const daire = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

  /* ── Kasaba ve meydan ── */
  let meydanGece = null, cimen = ['#6ba85c', '#33506a'];                        // resmin en alt sırasının rengi: altı aynı renkle sürer
  function kasabaCiz(taban, k, kucul, ex, gece) {
    const W = V.w, kk = Math.max(k * 0.92 * kucul, (W * 1.02) / 1536);
    for (const [ad, alfa] of [['kasaba_gunduz', 1], ['kasaba_gece', gece]]) {
      const r = hazir[ad];
      if (alfa <= 0.01 || (ad === 'kasaba_gunduz' && gece > 0.995 && hazir.kasaba_gece)) continue;      // gecenin altında kalan gündüz çizilmez
      const t = T.tek[ad];
      if (!r || !t) {                                                          // düz çatılar
        c.globalAlpha = alfa; c.fillStyle = ad === 'kasaba_gece' ? '#26315c' : '#d9a184';
        for (let x = -20, i = 0; x < W; x += 58 * k, i++) { const h = (60 + (i * 37) % 50) * k * kucul; c.fillRect(x, taban - h, 50 * k, h + 40 * k); }
        c.globalAlpha = 1;
        continue;
      }
      c.globalAlpha = alfa;
      const gen = t[2] * kk;
      c.drawImage(r, clamp(ex - gen * 0.62, W - gen, 0), taban - t[5] * kk, gen, t[3] * kk);
      c.globalAlpha = 1;
    }
  }
  function meydanCiz(y, k, ex, gece) {
    const W = V.w, H = V.h, r = hazir.meydan, t = T.tek.meydan;
    if (r && t && !meydanGece) {
        meydanGece = document.createElement('canvas'); meydanGece.width = r.width; meydanGece.height = r.height;
        const m = meydanGece.getContext('2d');
        m.drawImage(r, 0, 0); m.globalCompositeOperation = 'source-atop'; m.fillStyle = 'rgba(24,34,84,.62)'; m.fillRect(0, 0, r.width, r.height);
      const n = document.createElement('canvas').getContext('2d'); n.canvas.width = n.canvas.height = 1;
      cimen = [r, meydanGece].map((x) => { n.drawImage(x, 0, x.height - 3, x.width, 1, 0, 0, 1, 1); return `rgb(${[...n.getImageData(0, 0, 1, 1).data].slice(0, 3)})`; });
    }
    c.fillStyle = cimen[0]; c.fillRect(0, y + 60 * k, W, Math.max(0, H - y));
    if (r && t) {
      const gen = t[2] * k, x0 = ex - gen / 2, bas = Math.floor(-x0 / gen) - 1;
      if (gece < 0.995) for (let i = bas; x0 + i * gen < W; i++) c.drawImage(r, x0 + i * gen, y - t[5] * k, gen + 0.6, t[3] * k);
      if (gece > 0.01) { c.globalAlpha = gece; for (let i = bas; x0 + i * gen < W; i++) c.drawImage(meydanGece, x0 + i * gen, y - t[5] * k, gen + 0.6, t[3] * k); c.fillStyle = cimen[1]; c.fillRect(0, y + 81 * k, W, Math.max(0, H - y)); c.globalAlpha = 1; }
    } else {
      c.fillStyle = '#cdb894'; c.fillRect(0, y, W, 14 * k);
      if (gece > 0.01) { c.fillStyle = `rgba(24,34,84,${0.6 * gece})`; c.fillRect(0, y, W, H - y); }
    }
  }

  /* ── Kule ── */
  let parilti = null;
  function isikHalesi(x, y, r, alfa) {
    if (!parilti) { parilti = document.createElement('canvas'); parilti.width = parilti.height = 128; const p = parilti.getContext('2d'), g = p.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(255,205,110,.85)'); g.addColorStop(1, 'rgba(255,190,90,0)'); p.fillStyle = g; p.fillRect(0, 0, 128, 128); }
    c.globalAlpha = alfa; c.drawImage(parilti, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1;
  }
  const duzKat = (x, y, w, h, k, r) => { c.fillStyle = r || '#eadbc2'; c.fillRect(x - w / 2 * k, y - h * k, w * k, h * k + 1); c.fillStyle = '#c77b45'; c.fillRect(x - (w / 2 + 6) * k, y - 7 * k, (w + 12) * k, 10 * k); };
  function pencere(x, y, k, isik) { c.fillStyle = isik ? '#ffd27a' : '#6fb7a4'; c.fillRect(x - 30 * k, y - 100 * k, 60 * k, 72 * k); c.strokeStyle = '#8a4f2a'; c.lineWidth = 4 * k; c.strokeRect(x - 30 * k, y - 100 * k, 60 * k, 72 * k); }

  function katCiz(n, x, y, k, isik, gece) {
    const ad = 'kat_' + (n % 2);
    if (!R(ad, x, y, k)) { duzKat(x, y, 280, KAT, k); pencere(x, y, k, isik > 0.5); return; }
    if (isik > 0) { R(ad + '_isik', x, y, k, isik < 1 ? { alfa: isik } : null); if (gece > 0.05) isikHalesi(x, y - 64 * k, 96 * k, 0.55 * gece * isik); }
  }
  function saatCiz(x, y, k) {
    if (!R('saat_kat', x, y, k)) { duzKat(x, y, 280, SAAT, k); c.fillStyle = '#fff8ea'; daire(x, y - 122 * k, 90 * k); c.strokeStyle = '#c77b45'; c.lineWidth = 10 * k; c.stroke(); }
    const cy = y - 122 * k;
    c.fillStyle = '#3a2418'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${Math.max(7, 21 * k)}px Fredoka, Nunito, sans-serif`;
    for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; c.fillText(i, x + 71 * k * Math.sin(a), cy - 71 * k * Math.cos(a) + k); }
    const ak = S.saat / 12 * TAU, yl = -S.dakika * TAU;
    if (!R('akrep', x, cy, k, { don: ak })) cubuk(x, cy, ak, 48 * k, 9 * k);
    if (!R('yelkovan', x, cy, k, { don: yl })) cubuk(x, cy, yl, 70 * k, 5 * k);
  }
  function cubuk(x, y, a, u, e) { c.strokeStyle = '#3a2418'; c.lineWidth = e; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + u * Math.sin(a), y - u * Math.cos(a)); c.stroke(); }
  function canOdasi(x, y, k) {
    if (!R('can_kat', x, y, k)) { c.fillStyle = '#cdb48f'; c.fillRect(x - 126 * k, y - 170 * k, 40 * k, 170 * k); c.fillRect(x + 86 * k, y - 170 * k, 40 * k, 170 * k); }
    if (!R('can', x, y - 152 * k, 1.28 * k, { don: S.canAci })) { c.fillStyle = '#c77b45'; c.beginPath(); c.moveTo(x - 20 * k, y - 140 * k); c.lineTo(x + 20 * k, y - 140 * k); c.lineTo(x + 46 * k, y - 50 * k); c.lineTo(x - 46 * k, y - 50 * k); c.fill(); }
    if (S.ipVar || S.mod === 'menu') { ipCiz([[x - 14 * k, y - 54 * k], [x - 74 * k, y - 26 * k], [x - 112 * k, y - 4 * k]], k); }
    if (!R('can_kat_on', x, y, k)) { c.fillStyle = '#eadbc2'; c.fillRect(x - 126 * k, y - 170 * k, 252 * k, 34 * k); }
    if (!R('kubbe', x, y - CAN * k, k)) { c.fillStyle = '#6fb7a4'; c.beginPath(); c.ellipse(x, y - CAN * k, 150 * k, 150 * k, 0, Math.PI, 0); c.fill(); }
  }
  function ipCiz(P, k) {
    for (const [r, e] of [['#8a5f2c', 6.4], ['#f0d29a', 4]]) { c.strokeStyle = r; c.lineWidth = e * k; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...P[0]); if (P.length === 3) c.quadraticCurveTo(...P[1], ...P[2]); else for (const p of P.slice(1)) c.lineTo(...p); c.stroke(); }
  }

  /* ── Kişiler ── */
  function zipAdi(z) {
    const t = z.t;
    if (z.poz === 'dur') return 'zip_dur_' + Math.floor(t * 3.2) % 4;
    if (z.poz === 'sevinc') return 'zip_sevinc_' + Math.floor(t * 9) % 4;
    if (z.poz === 'semsiye') return 'zip_semsiye_' + Math.floor(t * 5) % 2;
    if (z.poz === 'ip') return 'zip_ip_' + (S.canGuc > 0.55 ? 1 : 0);
    return 'zip_' + z.poz;
  }
  function zipCiz(x, y, k, z) {
    const ez = z.ez || 1, ad = zipAdi(z);
    if (R(ad, x, y, k, { aynala: z.bak < 0, ex: 1 / Math.sqrt(ez), ey: ez })) return;
    c.fillStyle = '#ee7a26'; c.beginPath(); c.ellipse(x, y - 22 * k, 17 * k, 23 * k, 0, 0, TAU); c.fill(); daire(x + 4 * z.bak * k, y - 52 * k, 20 * k);
    c.fillStyle = '#fff0d2'; daire(x + 14 * z.bak * k, y - 47 * k, 9 * k); c.fillStyle = '#2a1712'; daire(x + 8 * z.bak * k, y - 56 * k, 3.4 * k); daire(x + 17 * z.bak * k, y - 56 * k, 3 * k);
    if (z.poz === 'semsiye') { c.fillStyle = '#6fb7a4'; c.beginPath(); c.arc(x + 10 * k, y - 96 * k, 42 * k, Math.PI, 0); c.fill(); c.strokeStyle = '#8a4f2a'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(x + 10 * k, y - 96 * k); c.lineTo(x + 10 * k, y - 34 * k); c.stroke(); }
  }
  const topCiz = (x, y, k, mutlu, bak) => R(mutlu ? 'top_sevinc_' + Math.floor(S.zaman * 7) % 4 : 'top_dur_' + Math.floor(S.zaman * 2.6) % 4, x, y, k * 0.98, { aynala: bak < 0 });

  function parcaCiz(sx, sy, k) {
    for (const p of S.parcalar) {
      const x = sx(p.x), y = sy(p.y), r = p.r * k * (1 - p.t / p.sure * 0.5);
      c.globalAlpha = clamp((p.sure - p.t) * 3, 0, 1); c.fillStyle = p.renk; c.beginPath();
      for (let i = 0; i < 10; i++) { const a = p.d + i / 10 * TAU, q = i % 2 ? r * 0.45 : r; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
      c.fill();
    }
    c.globalAlpha = 1;
  }

  /* ── Kare ── */
  const sakin = () => S.mod === 'menu' || (!S.hareket && S.bosta > 1.5 && (S.zip.poz === 'dur' || S.zip.poz === 'dusun') && !S.kam.hedefFinal && S.kam.final < 0.001 && !S.parcalar.length && !S.baykus && S.ruzgar <= 0 && Math.abs(S.halat - (S.halatVar ? 1 : 0)) < 0.01);
  let sonCizim = 0;
  /** Her ekran karesinde çağrılır; kıpırtı azken saniyede yaklaşık 24 kez çizer (zayıf telefon, pil) */
  function kare(t) { if (sakin() && t - sonCizim < 40) return; sonCizim = t; ciz(); }
  function ciz() {
    if (!V.w) return;
    c.setTransform(V.o, 0, 0, V.o, 0, 0);
    if (S.mod === 'menu' || S.kam.final > 0 || S.tam > 0 || !V.gor) return sahneCiz(V.h);
    c.save(); c.beginPath(); c.rect(0, 0, V.gor[0], V.gor[1]); c.clip();          // panonun altında kalan boyanmaz
    sahneCiz(V.gor[1]);
    c.restore();
  }
  /** alt: görünen yerin alt kenarı (ekran pikseli) */
  function sahneCiz(alt) {
    if (S.mod === 'menu') return menuCiz();
    const f = yumus(clamp(S.kam.final, 0, 1)), k = V.k + (TAM.k - V.k) * f, ex = V.ex + (TAM.ex - V.ex) * f, taban = V.taban + (TAM.taban - V.taban) * f;
    const kam = S.kam.y + (tabanY(12) - 26 - S.kam.y) * f, sx = (x) => ex + x * k, sy = (y) => taban - (y - kam) * k, t = S.gok, gece = geceMi(t), kay = kam * k;
    const dip = kam - (alt - taban) / k;                                        // görünen en alçak yer: kule buraya dek çizilir, yoksa havada durur
    gokCiz(t, k, ex, kay);
    const yer = sy(0), yuks = clamp(kam / 1500, 0, 1);
    // Kasaba kuleden yavaş alçalır ve küçülür: yükseklik duygusu
    kasabaCiz(Math.min(yer + 6 * k, taban - Math.max(0, 26 - yuks * 60) * k + kay * 0.05), k, 1 - 0.34 * yuks, ex, gece);
    if (yer < V.h + 20 * k) meydanCiz(yer, k, ex, gece);
    else { c.fillStyle = gece > 0.5 ? '#2c3f66' : '#86b973'; }
    if (dip < KAPI + 10) { if (!R('kat_kapi', ex, yer, k)) { duzKat(ex, yer, 280, KAPI, k); c.fillStyle = '#8a5230'; c.fillRect(ex - 34 * k, yer - 110 * k, 68 * k, 110 * k); } else if (gece > 0.05) for (const s of [-70, 70]) isikHalesi(sx(s), yer - 72 * k, 46 * k, 0.6 * gece); }
    const ilk = Math.max(1, Math.floor((dip - KAPI) / KAT)), son = Math.min(11, Math.ceil((kam + (taban + 20) / k - KAPI) / KAT) + 1);
    for (let n = ilk; n <= son; n++) katCiz(n, ex, sy(tabanY(n)), k, S.isik[n], gece);
    if (son >= 11) { saatCiz(ex, sy(tabanY(12)), k); canOdasi(ex, sy(tabanY(12) + SAAT), k); }
    // konulan yerler
    const onler = [];
    for (let n = ilk; n <= Math.max(son, son >= 11 ? 12 : 0); n++) {
      const y = sy(tabanY(n) + 13);
      if (n % 3 === 0) { if (!R('balkon', ex, y, k)) { c.fillStyle = '#c77b45'; c.fillRect(ex - 176 * k, y, 352 * k, 10 * k); } onler.push([n, y]); } else if (!R('pervaz', sx(yuva(n).x), y, k)) { c.fillStyle = '#c77b45'; c.fillRect(sx(yuva(n).x) - 55 * k, y, 110 * k, 8 * k); }
    }
    const u = S.hareket ? 0 : Math.sin(S.zaman * 3) * 3;
    if (S.mod === 'oyun' && !S.hareket && S.kat < 12 && !S.kam.hedefFinal && S.okGoster) okCiz(sx(yuva(S.kat + 1).x), sy(tabanY(S.kat + 1) + 13) - (64 + u) * k, k);
    if (S.top.var_ && S.top.kat >= ilk && S.top.kat <= son + 1) { const b = S.top.kat % 2 ? -1 : 1; topCiz(sx(b * 88), sy(tabanY(S.top.kat) + 30), k, S.top.mutlu > 0, -b); }
    const z = S.zip;
    if (S.halat > 0.02) { const a = [sx(z.x), sy(z.y + 26)], y = sy(tabanY(Math.min(12, S.kat + 1)) + 16), h = [a[0] + (sx(z.x * 0.72) - a[0]), a[1] + (y - a[1]) * S.halat]; ipCiz([a, [(a[0] + h[0]) / 2 + 10 * k, (a[1] + h[1]) / 2], h], k * 0.9); c.fillStyle = '#c77b45'; daire(h[0], h[1], 5 * k); }
    // Çan çalarken ip Zıp'ı korkuluğun üstüne kaldırıp indirir
    const yuk = S.ipVar ? 30 * yumus(clamp(z.ipT || 0, 0, 1)) + 26 * S.canGuc * Math.abs(Math.sin((S.canT || 0) * 4.25)) : 0;
    if (S.ipVar) ipCiz([[sx(-112), sy(tabanY(12) + SAAT + 4)], [sx(z.x + 20), sy(z.y + yuk + (S.canGuc > 0.55 ? 16 : 40))]], k);
    zipCiz(sx(z.x), sy(z.y - 4 + yuk), k, z);
    for (const [n, y] of onler) if (!R('balkon_on', ex, y, k)) { c.strokeStyle = '#a65a2c'; c.lineWidth = 4 * k; c.strokeRect(ex - 172 * k, y - 26 * k, 344 * k, 26 * k); void n; }
    parcaCiz(sx, sy, k);
    if (S.ruzgar > 0) ruzgarCiz(k);
    if (S.baykus) { const q = S.baykus.t, bx = V.ex + (1 - q * 2) * -240 * k, by = V.ust + (V.taban - V.ust) * (0.42 - 0.22 * Math.sin(q * Math.PI)); R('baykus_mutlu', V.ex + (q < 0.5 ? (0.5 - q) * 560 : (0.5 - q) * 560) * k, by, k * 0.62, { don: 0.1 * Math.sin(q * 20), aynala: true }); void bx; }
  }
  function okCiz(x, y, k) {
    c.fillStyle = '#ffd057'; c.strokeStyle = '#7a3f16'; c.lineWidth = 3 * k; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x, y + 15 * k); c.lineTo(x - 15 * k, y - 4 * k); c.lineTo(x - 6 * k, y - 4 * k); c.lineTo(x - 6 * k, y - 19 * k); c.lineTo(x + 6 * k, y - 19 * k); c.lineTo(x + 6 * k, y - 4 * k); c.lineTo(x + 15 * k, y - 4 * k); c.closePath(); c.fill(); c.stroke();
  }
  function ruzgarCiz(k) {
    const u = 1 - S.ruzgar, W = V.w;
    c.strokeStyle = '#ffffff'; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = V.ust + (V.taban - V.ust) * (0.15 + 0.14 * i), x = -200 + (W + 500) * clamp(u * 1.35 - i * 0.06, 0, 1.2);
      c.globalAlpha = 0.65 * Math.sin(clamp(u, 0, 1) * Math.PI); c.lineWidth = (3 + (i % 3) * 1.6) * k;
      c.beginPath(); c.moveTo(x - 170 * k, y); c.bezierCurveTo(x - 90 * k, y - 16 * k, x - 50 * k, y + 14 * k, x, y); c.stroke();
    }
    c.globalAlpha = 1;
  }

  /* ── Menü: aynı parçalardan kısaltılmış kule, dibinde Zıp ── */
  function menuCiz() {
    const m = S.menu, k = m.k, ex = m.ex, yer = m.yer, t = m.gunduz ? 11 : 1.6, gece = geceMi(t);
    gokCiz(t, k, ex, 0);
    kasabaCiz(yer + 4 * k, Math.max(k, 0.55), 1, ex, gece);
    meydanCiz(yer, Math.max(k, 0.6), ex, gece);
    if (!R('kat_kapi', ex, yer, k)) { duzKat(ex, yer, 280, KAPI, k); c.fillStyle = '#8a5230'; c.fillRect(ex - 34 * k, yer - 110 * k, 68 * k, 110 * k); } else if (gece > 0.05) for (const s of [-70, 70]) isikHalesi(ex + s * k, yer - 72 * k, 46 * k, 0.6);
    let y = yer - KAPI * k;
    for (let n = 1; n <= m.katlar; n++) { katCiz(n, ex, y, k, n <= m.yanik || m.gunduz ? 1 : 0, gece); y -= KAT * k; }
    const eski = [S.saat, S.canAci]; S.saat = m.saat; S.canAci = DURGUN.matches ? 0 : Math.sin(S.zaman * 1.5) * 0.05;
    saatCiz(ex, y, k); canOdasi(ex, y - SAAT * k, k);
    [S.saat, S.canAci] = eski;
    if (!m.gunduz && !DURGUN.matches) for (let i = 0; i < 3; i++) {             // uyuyan kule
      const u = (S.zaman * 0.22 + i / 3) % 1; c.globalAlpha = Math.sin(u * Math.PI) * 0.9; c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.font = `700 ${(16 + 20 * u) * Math.max(k, 0.55) * 1.4}px Fredoka, sans-serif`;
      c.fillText('z', ex + (150 + 26 * Math.sin(u * 6 + i) + 34 * u) * k, y - (SAAT * 0.6 + 170 * u) * k); c.globalAlpha = 1;
    }
    const zk = m.zk; zipCiz(ex - 150 * k - 14 * zk, yer + 20 * k + 8 * zk, zk, { poz: 'dur', t: S.zaman, bak: 1, ez: 1 });
  }

  return { GORSEL, S, V, ilkler, hazir, yerles, basla, zipla, suzul, tutundu, halatTak, topKutla, baykusUc, esintiEs, canCal, canVur, menu, adim, ciz, kare, sac, yuva, DURGUN };
})();
