/* ============================================
   Bilgi Takımı sahnesi — iki bölge, on yapı, takım ve İzci Zıp (tuval)
   --------------------------------------------
   Dünya: bölge 1600 birim enli, zemin çizgisi y = GY, y aşağı artar; yapı yerleri YER. Bölgenin dışı aynadan sürer.
   İki tuval: #arka (gök + fon; yalnız kamera değişince çizilir), #cv (yapılar, arkadaşlar, efektler).
   Kural bilmez: game.js "taşı, çak, sevin" der. Resim inmezse aynı yerlere düz şekil çizilir (R yanlış döner).
   boy: yapının zeminden yüksekliği (kamera ona göre uzaklaşır). Yapıların parça sırası ve yerleri YAPI tablosundadır; parça sayısı js/bolumler.js ile aynı olmalı (tests/bilgi-takimi.spec.js bakar).
   ============================================ */
/* global OyunGorsel, BTBolumler, Sahne:writable */
/* exported Sahne */
const Sahne = (() => {
  'use strict';
  const { clamp } = EduKit, { ARKADASLAR, DERSLER, BOLUMLER } = BTBolumler;
  const GY = 400, EN = 1600, YER = [182, 478, 790, 1100, 1404], TAU = Math.PI * 2, DK = 0.62, ZK = 0.70;
  const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
  const arka = document.getElementById('arka'), a = arka.getContext('2d'), cv = document.getElementById('cv'), c = cv.getContext('2d');

  /* ── Resimler: açılışta hayvanlar + ilk bölge; öteki bölge sonra. İnmeyen dosya kare başına değil, en çok üç kez istenir ── */
  const GORSEL = OyunGorsel.ac('bilgi-takimi', { once: ['hayvan'] }), T = window.OYUN_GORSEL['bilgi-takimi'], hazir = {}, istendi = {};
  GORSEL.hazir.catch(() => {});
  function yukle(ad, n = 0) {
    if (!n && istendi[ad]) return istendi[ad];
    const s = GORSEL.yukle(ad).then((r) => { hazir[ad] = r; V.eski = ''; return true; }, () => { if (n < 2) setTimeout(() => yukle(ad, n + 1), 4000 * (n + 1)); return false; });
    if (!n) istendi[ad] = s;
    return s;
  }
  const FON = ['', 'fon_gol', 'fon_tepe'];
  const kare = (ad) => T.kare[ad];
  function R(ad, x, y, k, o) {
    if (hazir[kare(ad)[0]]) return GORSEL.ciz(c, ad, x, y, k, o);
    duz(ad, x, y, k, o);
    return false;
  }
  const DUZ = [[/^(cadir_bez_1|flama_2|kus_cati_1)/, '#4b9db3'], [/^(cadir|flama_1|yelken)/, '#f0ab3c'], [/^(flama_0|kus_cati_0)/, '#c2413b'], [/^(ev_cati|bayrak|fener)/, '#2f6d52'], [/^(kopru_korkuluk|cadir_iskelet)/, '#e6cf9a'], [/./, '#b57b45']];
  function duz(ad, x, y, k, o = {}) {                         // resim yokken: parçanın kutusu kadar yuvarlak köşeli şekil
    const p = kare(ad);
    c.save();
    c.globalAlpha *= (o.alfa === undefined ? 1 : o.alfa);
    c.translate(x, y); if (o.don) c.rotate(o.don); c.scale((o.aynala ? -1 : 1) * (o.ex || 1), o.ey || 1);
    c.fillStyle = DUZ.find(([d]) => d.test(ad))[1];
    c.strokeStyle = 'rgba(60, 36, 16, .55)'; c.lineWidth = 1.5;
    const w = p[7] * k, h = p[8] * k, ince = /(korkuluk|iskelet|kemer|sal_direk|bayrak|direk)/.test(ad);
    c.beginPath();
    if (/^flama|^cadir_(bez|perde|iskelet)/.test(ad)) { const ters = /^flama/.test(ad), t = ters ? p[6] * k + h : p[6] * k, d = ters ? p[6] * k : p[6] * k + h; c.moveTo(p[5] * k, d); c.lineTo(p[5] * k + w, d); c.lineTo(p[5] * k + w / 2, t); c.closePath(); }
    else c.roundRect(p[5] * k, p[6] * k, w, h, Math.min(w, h) * 0.2);
    if (!ince || /^direk/.test(ad)) c.fill();
    c.stroke();
    c.restore();
  }

  /* ── Yapılar: { x, on: [önceden duran], parca: [{ r: [[resim, dx, dy, ölçek, ayar]], m: [işaret x, y, yarıçap], z }], son: [bitince beliren] } — x, y dünya birimi ── */
  const kemerY = (d) => GY + 16 - 30 * (1 - (d / 126) ** 2);
  const ipY = (sira, u) => GY + 4 - (sira ? 125 : 200) + 22 * 4 * u * (1 - u);
  const ipUclu = (x) => () => { for (const s of [0, 1]) { c.beginPath(); for (let i = 0; i <= 16; i++) { const p = dunya(x - 134 + 268 * i / 16, ipY(s, i / 16)); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); } c.strokeStyle = '#8a6a3c'; c.lineWidth = 4.6 * V.k; c.stroke(); c.strokeStyle = '#ecd5a0'; c.lineWidth = 2.8 * V.k; c.stroke(); } };
  const egim = (sira, u) => Math.atan((22 * 4 * (1 - 2 * u)) / 268);
  const YAPI = [null, ...[
    (x) => {                                                  // 1 Çit: sekiz kazık, ortada kamp kapısı
      const kazik = [...Array(8)].map((_, i) => { const dx = i < 4 ? -166 + 27 * i : 85 + 27 * (i - 4); return { r: [['cit', dx, 0, 1]], m: [dx, -34, 26] }; });
      return { parca: [...kazik, { r: [['tabela', 0, 4, 0.92]], m: [0, -60, 44], yazi: [0, 4 - 60, 'KAMP'] }], zip: (i) => [i < 8 ? kazik[i].m[0] - 42 : -72, 26], dost: [-10, 36] };
    },
    (x) => {                                                  // 2 Köprü
      const p = [...Array(9)].map((_, i) => { const d = -112 + 28 * i; return { r: [['kopru_tahta', d, kemerY(d) - GY, 1.04, { don: Math.atan(0.00378 * d) }]], m: [d, kemerY(d) - GY - 6, 22] }; });
      return { on: [['kopru_kemer', 0, 16, 1]], parca: p, son: [['kopru_korkuluk', 0, 16, 1]], zip: (i) => (i ? [p[i].m[0] - 34, kemerY(p[i].m[0] - 34) - GY + 2] : [-160, 14]), dost: [-164, 36], dostSabit: true, sagdan: 160, gelX: -14, gelY: (d) => kemerY(clamp(d, -126, 126)) - GY + 2 };
    },
    (x) => {                                                  // 3 Çadırlar
      const p = [];
      for (const [i, dx, ay] of [[0, -82, false], [1, 82, true]]) for (const ad of ['cadir_ortu', 'cadir_iskelet', 'cadir_bez_' + i, 'cadir_perde_' + i]) p.push({ r: [[ad, dx, 4, 1.02, { aynala: ay }]], m: [dx, ad === 'cadir_ortu' ? -8 : -46, 36] });
      p.push({ r: [['bayrak_direk', -6, -8, 1]], m: [-6, -110, 34], z: -1 });
      return { parca: p, zip: (i) => (i < 4 ? [-172, 28] : i < 8 ? [-14, 30] : [-52, 28]), dost: [-60, 40] };
    },
    (x) => {                                                  // 4 Flamalar: iki sıra ip
      const p = [];
      for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5 * 0.90 + 0.05, dx = -134 + 268 * u; p.push({ r: [['flama_' + (i + s) % 3, dx, ipY(s, u) - GY - 1, 0.98, { don: egim(s, u) }]], m: [dx, ipY(s, u) - GY + 26, 28] }); }
      return { on: [['direk', -138, 6, 1], ['direk', 138, 6, 1], ipUclu(x)], parca: p, zip: (i) => [p[i].m[0] - 40, 26], dost: [-40, 40] };
    },
    (x) => {                                                  // 5 Sal: suda hafifçe sallanır
      const p = [...Array(8)].map((_, i) => ({ r: [['sal_kutuk', -98 + 28 * i, 30, 1.02]], m: [-98 + 28 * i, 24, 22] }));
      p.push({ r: [['sal_direk', 0, 8, 0.98]], m: [0, -92, 34] }, { r: [['yelken', 0, 8, 0.98]], m: [0, -98, 44] });
      return { parca: p, yuzer: true, zip: (i) => (i < 8 ? [p[i].m[0] - 40, 60] : [-60, 60]), dost: [-130, 64] };
    },
    (x) => {                                                  // 6 Basamaklar: yamaçta alttan üste
      const p = [...Array(12)].map((_, i) => { const dx = 84 - 15.2 * i, dy = 6 - 16.6 * i, k = 1.02 - 0.022 * i; return { r: [['basamak', dx, dy, k]], m: [dx, dy - 8, 26 * k], z: -i }; });
      return { parca: p, zip: (i) => (i ? [p[i].m[0] - 52, p[i].m[1] + 14] : [30, 24]), dost: [150, 36], dostSabit: true };
    },
    (x) => {                                                  // 7 Kuş evleri: üç gövdede ikişer
      const p = [];
      for (const sira of [0, 1]) for (let g = 0; g < 3; g++) { const dx = -88 + 90 * g, dy = sira ? -168 : -52, r = (g + sira) % 2; p.push({ r: [['kus_kutu', dx, dy, 0.98]], m: [dx, dy - 28, 34] }, { r: [['kus_cati_' + r, dx, dy - 41, 0.98]], m: [dx, dy - 56, 34] }); }
      return { boy: 262, parca: p, zip: (i) => [p[i].m[0] - 48, 26], dost: [-30, 40] };
    },
    (x) => {                                                  // 8 Kamp masası
      const ot = (dx, dy, z) => ({ r: [['oturak', dx, dy, 1]], m: [dx, dy - 18, 25], z });
      return { parca: [{ r: [['masa_ayak', -88, 0, 1]], m: [-88, -32, 34], z: 1 }, { r: [['masa_ayak', 88, 0, 1]], m: [88, -32, 34], z: 1 }, { r: [['masa_tabla', 0, -62, 1]], m: [-66, -68, 44], z: 2 }, { r: [['masa_tabla', 0, -62, 1, { aynala: true }]], m: [66, -68, 44], z: 2 },
        ot(-162, 2, 1), ot(162, 2, 1), ot(-34, -14, 0), ot(34, -14, 0), ot(-108, 34, 3), ot(-36, 38, 3), ot(36, 38, 3), ot(108, 34, 3)], zip: (i) => [[-140, 26], [34, 26], [-120, 28], [20, 28], [-200, 30], [122, 34], [-70, 30], [-6, 30], [-150, 44], [-80, 46], [-8, 46], [64, 44]][i], dost: [-70, 52] };
    },
    (x) => {                                                  // 9 Fenerler
      const p = [];
      for (const s of [0, 1]) for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6 * 0.92 + 0.04, dx = -134 + 268 * u; p.push({ r: [['fener', dx, ipY(s, u) - GY - 2, 0.92]], m: [dx, ipY(s, u) - GY + 32, 26], isik: true }); }
      return { on: [['direk', -138, 6, 1], ['direk', 138, 6, 1], ipUclu(x)], parca: p, zip: (i) => [p[i].m[0] - 40, 26], dost: [-40, 40] };
    },
    (x) => {                                                  // 10 Ağaç ev
      const P = -122, p = [...Array(8)].map((_, i) => ({ r: [['ev_basamak', 0, -4 - 13.6 * i, 0.80]], m: [0, -4 - 13.6 * i, 20], z: 0 }));
      for (const [ad, m, z, dy] of [['ev_platform', [-70, 4, 40], 1, 0], ['ev_duvar', [-58, -52, 44], 3, -2], ['ev_cati', [-70, -138, 46], 4, -96], ['ev_korkuluk', [-90, -20, 34], 6, 0]]) for (const ay of [false, true]) p.push({ r: [[ad, 0, P + dy, 1, { aynala: ay }]], m: [ay ? -m[0] : m[0], P + m[1], m[2]], z });
      for (let i = 0; i < 4; i++) { const dx = -102 + 68 * i; p.push({ r: [['flama_' + i % 3, dx, P - 92, 0.62]], m: [dx, P - 76, 22], z: 5 }); }
      return { boy: 314, parca: p, kapi: [P, 8 + 3], zip: (i) => (i < 8 ? [-62, 24] : [i % 2 ? 60 : -128, 26]), dost: [-150, 40] };
    },
  ].map((f, i) => { const x = YER[i % 5]; return { on: [], son: [], boy: 236, x, bolge: i < 5 ? 1 : 2, ...f(x) }; })];

  /* ── Görünüm: kam (x, k), ekrandaki eksen ex ve zemin çizgisi taban; hedefe yumuşak gider ── */
  const V = { w: 0, h: 0, o: 1, x: 800, k: 1, ex: 0, taban: 0, bolge: 1, gece: 0, eski: '' }, H = { x: 800, k: 1, ex: 0, taban: 0, bolge: 1, gece: 0 };
  const dunya = (x, y) => [V.ex + (x - V.x) * V.k, V.taban + (y - GY) * V.k];
  const S = {
    mod: 'menu', no: 1, dizi: {}, secili: 0, kurulu: 0, isaret: 1, gor: {}, dostlar: {}, kampta: [], sira: [],
    zip: { x: 0, y: 26, hx: 0, hy: 26, poz: 'dur', t: 0, bak: 1 }, tasima: null, hop: 0, zaman: 0, toz: [], parla: [], gelen: null, tamam: false, perde: 0,
  };
  function boyut(W, He) {
    const o = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / (W * He)));
    V.w = W; V.h = He; V.o = o; V.eski = '';
    for (const t of [arka, cv]) { const w = Math.round(W * o), h = Math.round(He * o); if (t.width !== w || t.height !== h) { t.width = w; t.height = h; t.style.width = W + 'px'; t.style.height = He + 'px'; } }
  }
  function kamera(h, hemen) {
    if (h.bolge !== undefined && h.bolge !== H.bolge) { S.perde = DURGUN.matches || hemen ? 0 : 1; hemen = true; yukle(FON[h.bolge]); }
    Object.assign(H, h);
    if (hemen || DURGUN.matches) Object.assign(V, { x: H.x, k: H.k, ex: H.ex, taban: H.taban, bolge: H.bolge });
    if (S.ilkYer || hemen) { zipGit(S.kurulu, S.ilkYer); S.ilkYer = false; }
  }

  /* ── Arka tuval: gök, fon, fonun altında süren zemin ── */
  const GOK = { 1: ['#a9d8ea', '#e9f3ee'], 2: ['#8c8fbf', '#f7d9a8'] };
  function arkaCiz() {
    const im = [V.x, V.k, V.ex, V.taban, V.gece].map((v) => v.toFixed(3)).join() + V.bolge + !!hazir[FON[V.bolge]];
    if (im === V.eski) return;
    V.eski = im;
    a.setTransform(V.o, 0, 0, V.o, 0, 0);
    const g = a.createLinearGradient(0, 0, 0, V.taban), [g1, g2] = GOK[V.bolge];
    g.addColorStop(0, g1); g.addColorStop(0.75, g2);
    a.fillStyle = g; a.fillRect(0, 0, V.w, V.h);
    const ad = FON[V.bolge], r = hazir[ad], t = T.tek[ad];
    if (r) {
      const k = V.k, w = EN * k, ust = V.taban - t[5] * k, boy = t[3] * k, sol = V.ex - V.x * k, alt = ust + boy;
      for (let n = Math.floor(-sol / w); sol + n * w < V.w; n++) {
        a.save();
        a.translate(sol + n * w + (n % 2 ? w : 0), 0); if (n % 2) a.scale(-1, 1);
        a.drawImage(r, 0, 0, t[0], t[1], -0.4, ust, w + 0.8, boy);
        if (alt < V.h) a.drawImage(r, 0, t[1] - 3, t[0], 2, -0.4, alt - 1, w + 0.8, V.h - alt + 2);
        a.restore();
      }
    } else {
      const y = (d) => V.taban + d * V.k;
      a.fillStyle = V.bolge === 1 ? '#9fd3e0' : '#8fa88f'; a.fillRect(0, y(-170), V.w, V.h);
      a.fillStyle = '#e3c88f'; a.fillRect(0, y(-34), V.w, V.h);
      const S0 = V.ex - V.x * V.k;
      a.fillStyle = V.bolge === 1 ? '#74b8cc' : '#8a5d3c';
      if (V.bolge === 1) { a.fillRect(S0 + 392 * V.k, y(-34), 164 * V.k, V.h); a.fillRect(S0 + 1265 * V.k, y(-34), 335 * V.k, 90 * V.k); }
      else { for (const x of [390, 480, 570]) a.fillRect(S0 + (x - 22) * V.k, y(-460), 44 * V.k, 462 * V.k); a.fillRect(S0 + 1366 * V.k, y(-260), 84 * V.k, 262 * V.k); }
    }
    if (V.gece > 0.01) { a.fillStyle = `rgba(26, 30, 74, ${0.58 * V.gece})`; a.fillRect(0, 0, V.w, V.h); }
  }

  /* ── Yapı çizimi ── */
  const yay = (t) => 1 + Math.exp(-6 * t) * Math.cos(15 * t) * 0.34;
  const cizR = ([ad, dx, dy, k, o], x, sal, ek) => { const p = dunya(x + dx, GY + dy + sal); R(ad, p[0], p[1], k * V.k * ((ek && ek.k) || 1), ek ? { ...o, ...ek } : o); };
  function yapiCiz(no, kurulu, etkin) {                       // kurulu: kaç parça yerinde; etkin: eksikler hayalet görünür
    const Y = YAPI[no], n = Y.parca.length, sal = Y.yuzer ? 2.2 * Math.sin(S.zaman * 1.5) : 0, bitti = kurulu >= n;
    const p0 = dunya(Y.x, GY);
    c.save();
    if (etkin && S.hop > 0) { const h = Math.sin((1 - S.hop) * Math.PI * 2) * S.hop; c.translate(p0[0], p0[1]); c.scale(1 - 0.05 * h, 1 + 0.09 * h); c.translate(-p0[0], -p0[1]); }
    for (const e of Y.on) if (typeof e === 'function') e(); else cizR(e, Y.x, sal);
    const D = Y.parca.map((p, i) => i).sort((i, j) => (Y.parca[i].z || 0) - (Y.parca[j].z || 0) || i - j);
    let kapi = !Y.kapi;
    for (const i of D) {
      const p = Y.parca[i], var_ = i < kurulu;
      if (!kapi && p.z >= 3) { kapi = true; if (kurulu >= Y.kapi[1]) kapiCiz(Y); }
      if (!var_) { if (etkin && !bitti) p.r.forEach((r) => cizR(r, Y.x, sal, { alfa: 0.24 })); continue; }
      const t = etkin && S.gor[i] !== undefined ? S.zaman - S.gor[i] : 9;
      if (t < 0) continue;
      const e = t < 0.8 && !DURGUN.matches ? { k: yay(t) } : null;
      p.r.forEach((r) => cizR(r, Y.x, sal, e));
      if (p.yazi) yazi(p.yazi, Y.x, e ? e.k : 1);
      if (p.isik) S.isiklar.push([Y.x + p.m[0], GY + p.m[1] + 4, t < 0.9 ? 0.6 + t * 0.5 : 1]);
    }
    if (bitti) for (const e of Y.son) cizR(e, Y.x, sal);
    c.restore();
    if (etkin && !bitti && S.mod === 'oyun') isaretCiz(Y, kurulu, sal);
  }
  function yazi([dx, dy, s], x, e) {
    const p = dunya(x + dx, GY + dy), k = V.k * e;
    c.font = `900 ${19 * k}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a2f1d';
    c.fillText(s, p[0], p[1]);
  }
  function kapiCiz(Y) {
    const p = dunya(Y.x, GY + Y.kapi[0]), k = V.k;
    c.fillStyle = '#5a3a22'; c.beginPath(); c.roundRect(p[0] - 24 * k, p[1] - 104 * k, 48 * k, 104 * k, 4 * k); c.fill();
    c.fillStyle = '#8a5a34'; c.beginPath(); c.roundRect(p[0] - 17 * k, p[1] - 72 * k, 34 * k, 72 * k, [14 * k, 14 * k, 0, 0]); c.fill();
    c.fillStyle = '#ffcb52'; c.beginPath(); c.arc(p[0] + 9 * k, p[1] - 34 * k, 2.6 * k, 0, TAU); c.fill();
  }
  // Sıradaki boş yer: kesik çizgili halka. Öndeki arkadaş dersi biliyorsa iki halka (iki parça taşıyacak)
  function isaretCiz(Y, kurulu, sal) {
    const n = Math.min(S.isaret, Y.parca.length - kurulu);
    for (let i = 0; i < n; i++) {
      const m = Y.parca[kurulu + i].m, p = dunya(Y.x + m[0], GY + m[1] + sal), nb = DURGUN.matches ? 0 : Math.sin(S.zaman * 4 - i * 0.9), r = Math.max(15, (m[2] + 3 + nb * 2) * V.k);
      c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fillStyle = `rgba(255, 246, 214, ${0.30 + 0.12 * nb})`; c.fill();
      c.lineWidth = Math.max(3, 4 * V.k); c.strokeStyle = 'rgba(74, 47, 29, .55)'; c.setLineDash([]); c.stroke();
      c.setLineDash([9, 7]); c.lineDashOffset = -S.zaman * 14; c.lineWidth = Math.max(2.2, 2.8 * V.k); c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]);
    }
  }
  function isikCiz() {                                        // camlı fenerlerin sıcak ışığı
    if (!S.isiklar.length) return;
    c.save(); c.globalCompositeOperation = 'destination-over';      // ışık yapının ARKASINA: üst üste binen haleler fenerleri beyaza boğmasın
    for (const [x, y, g] of S.isiklar) {
      const p = dunya(x, y), r = (46 + 74 * V.gece) * V.k * (0.97 + 0.03 * Math.sin(S.zaman * 2.3 + x)), q = c.createRadialGradient(p[0], p[1], 2, p[0], p[1], r);
      q.addColorStop(0, `rgba(255, 210, 120, ${(0.22 + 0.24 * V.gece) * g})`); q.addColorStop(1, 'rgba(255, 180, 70, 0)');
      c.fillStyle = q; c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
    }
    c.globalCompositeOperation = 'lighter';
    for (const [x, y, g] of S.isiklar) { const p = dunya(x, y + 2), r = 21 * V.k, q = c.createRadialGradient(p[0], p[1], 1, p[0], p[1], r); q.addColorStop(0, `rgba(255, 190, 80, ${0.34 * g})`); q.addColorStop(1, 'rgba(255, 170, 60, 0)'); c.fillStyle = q; c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
    c.restore();
  }

  /* ── Karakterler ── */
  const golge = (x, y, r) => { c.fillStyle = 'rgba(74, 47, 24, .22)'; c.beginPath(); c.ellipse(x, y, r, r * 0.24, 0, 0, TAU); c.fill(); };
  function dostCiz(id, x, y, k, o = {}) {
    const d = ARKADASLAR.find((q) => q.id === id), ad = `${d.tur}_${o.mutlu ? 'mutlu' : 'bekle'}`, z = o.zip || 0;
    golge(x, y - 1, 34 * k * (1 - 0.35 * Math.min(1, z / 40)));
    if (o.alfa !== undefined) { c.save(); c.globalAlpha *= o.alfa; }
    if (hazir.hayvan) R(ad, x, y - z * k, k, { ey: o.ez || 1, ex: o.ez ? 2 - o.ez : 1, don: o.don || 0 });
    else {
      c.fillStyle = DERSLER[d.ders].renk; c.beginPath(); c.ellipse(x, y - z * k - 38 * k, 32 * k, 40 * k, 0, 0, TAU); c.fill();
      c.fillStyle = '#fff3da'; c.beginPath(); c.arc(x, y - z * k - 92 * k, 32 * k, 0, TAU); c.fill();
      c.fillStyle = '#24382f'; c.font = `900 ${34 * k}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.ad[0], x, y - z * k - 91 * k);
    }
    if (o.alfa !== undefined) c.restore();
    if (o.tahta) { const w = 96 * k, h = 26 * k, ty = y - z * k - 98 * k - (d.tur === 'tavsan' ? 26 * k : 0); c.save(); c.translate(x, ty); c.rotate(0.05 * Math.sin(S.zaman * 22)); if (hazir.hayvan) GORSEL.ciz(c, 'tahta', 0, -h / 2, w / 300); else { c.fillStyle = '#e6b26e'; c.beginPath(); c.roundRect(-w / 2, -h, w, h, 5 * k); c.fill(); } c.restore(); }
  }
  function zipCiz() {
    const z = S.zip, t = z.t;
    let ad = 'zip_dur_' + (Math.sin(S.zaman * 2.6) > 0.2 ? 1 : 0), ez = 1 + 0.012 * Math.sin(S.zaman * 2.6), y = 0;
    if (z.poz === 'cak') { const q = t % 0.27; ad = q < 0.13 ? 'zip_cak_0' : q < 0.17 ? 'zip_cak_1' : 'zip_cak_2'; }
    else if (z.poz === 'sevinc') { ad = 'zip_sevinc_' + (Math.floor(t / 0.22) % 2); y = DURGUN.matches ? 0 : Math.abs(Math.sin(t * 7)) * 16; }
    else if (z.poz === 'sasir') ad = 'zip_sasir';
    else if (Math.abs(z.hx - z.x) > 3) y = DURGUN.matches ? 0 : Math.abs(Math.sin(S.zaman * 16)) * 9;
    const p = dunya(YAPI[S.no].x + z.x, GY + z.y), k = ZK * V.k;
    golge(p[0] - 4 * k, p[1] - 1, 34 * k);
    R(ad, p[0], p[1] - y * k, k, { aynala: z.bak < 0, ey: ez });
  }

  /* ── Efektler ── */
  function tozKopar(x, y, n = 7) {
    if (DURGUN.matches) return;
    for (let i = 0; i < n; i++) { const q = -Math.PI * Math.random(), h = 40 + Math.random() * 70; S.toz.push({ x, y, vx: Math.cos(q) * h, vy: Math.sin(q) * h * 0.6, r: 5 + Math.random() * 7, t: 0, s: 0.45 + Math.random() * 0.3 }); }
  }
  function parilti(x, y, n = 8, hiz = 120) {
    if (DURGUN.matches) return;
    for (let i = 0; i < n; i++) { const q = TAU * (i + Math.random() * 0.6) / n, h = hiz * (0.6 + Math.random() * 0.6); S.parla.push({ x, y, vx: Math.cos(q) * h, vy: Math.sin(q) * h - 40, r: 7 + Math.random() * 6, t: 0, s: 0.6 + Math.random() * 0.4, renk: ['#ffd25a', '#fff3c4', '#8fd6c0', '#ff9b84'][i % 4], d: Math.random() * TAU }); }
  }
  function efektCiz(dt) {
    for (const p of S.toz) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; const q = p.t / p.s; if (q >= 1) continue; const e = dunya(p.x, p.y); c.fillStyle = `rgba(243, 224, 180, ${0.8 * (1 - q)})`; c.beginPath(); c.arc(e[0], e[1], p.r * (1 + q) * V.k, 0, TAU); c.fill(); }
    for (const p of S.parla) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt;
      const q = p.t / p.s; if (q >= 1) continue;
      const e = dunya(p.x, p.y), r = p.r * V.k * (1 - q * 0.6);
      c.save(); c.translate(e[0], e[1]); c.rotate(p.d + p.t * 3); c.globalAlpha = 1 - q * q; c.fillStyle = p.renk; c.beginPath();
      for (let i = 0; i < 8; i++) { const w = TAU * i / 8, m = i % 2 ? r * 0.42 : r; c.lineTo(Math.cos(w) * m, Math.sin(w) * m); }
      c.closePath(); c.fill(); c.restore();
    }
    S.toz = S.toz.filter((p) => p.t < p.s); S.parla = S.parla.filter((p) => p.t < p.s);
  }

  /* ── Zaman ── */
  const yumusak = (t) => t * t * (3 - 2 * t);
  function adim(dt) {
    S.zaman += dt; S.zip.t += dt;
    S.hop = Math.max(0, S.hop - dt / 0.8); S.perde = Math.max(0, S.perde - dt / 0.45);
    const f = 1 - Math.exp(-dt * 6.5);
    for (const ad of ['x', 'k', 'ex', 'taban']) { const d = H[ad] - V[ad]; V[ad] = Math.abs(d) < (ad === 'k' ? 0.0008 : 0.25) ? H[ad] : V[ad] + d * f; }
    V.gece += (H.gece - V.gece) * (DURGUN.matches ? 1 : 1 - Math.exp(-dt * 2.4)); if (Math.abs(H.gece - V.gece) < 0.004) V.gece = H.gece;
    const z = S.zip, d = z.hx - z.x, hiz = 520 * dt;
    if (DURGUN.matches || Math.abs(d) <= hiz) { z.x = z.hx; z.y = z.hy; z.bak = z.hbak || 1; } else { z.x += Math.sign(d) * hiz; z.y += (z.hy - z.y) * (hiz / Math.abs(d)); z.bak = Math.sign(d); }
    if (S.tasima) { S.tasima.t += dt; if (S.tasima.t > S.tasima.sure) S.tasima = null; }
    if (S.gelen) S.gelen.t += dt;
  }
  const kucuk = (d) => d.k;                                   // evdeki arkadaşın ölçeği (game.js düğme boyundan verir)
  function kutukCiz(d) {                                      // derede ayağının altına kütük: kimse suda durmaz
    const k = d.k * 1.06;
    c.fillStyle = 'rgba(255, 255, 255, .5)'; c.beginPath(); c.ellipse(d.x, d.y + 7 * k, 58 * k, 13 * k, 0, 0, TAU); c.fill();
    R('basamak', d.x, d.y + 5 * k, k);
  }
  function takimCiz() {
    const t = S.tasima;
    for (const id of S.sira) {
      const d = S.dostlar[id];
      if (d && d.su) kutukCiz(d);
      if (!d || (t && t.id === id)) continue;
      const on = d.on && !DURGUN.matches, z = d.sevin ? Math.abs(Math.sin(S.zaman * 7 + d.x)) * 22 : on ? Math.max(0, Math.sin(S.zaman * 3.4)) * 7 : 0;
      if (d.on) { c.fillStyle = 'rgba(255, 240, 190, .85)'; c.beginPath(); c.ellipse(d.x, d.y - 2, 50 * d.k, 14 * d.k, 0, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = '#e0a93b'; c.stroke(); }
      dostCiz(id, d.x, d.y, kucuk(d) * (d.on ? 1.08 : 1), { mutlu: d.sevin || d.on === 2, zip: z, alfa: d.din ? 0.5 : undefined, ez: d.din ? 0.94 : 1 + 0.012 * Math.sin(S.zaman * 2.2 + d.x) });
    }
    if (!t) return;
    const d = S.dostlar[t.id]; if (!d) return;
    const hd = dunya(YAPI[S.no].x + t.x, GY + t.y), kd = DK * V.k, G = 0.12, V1 = 0.56, D0 = 0.86, q = t.t < V1 ? yumusak(clamp((t.t - G) / (V1 - G), 0, 1)) : t.t < D0 ? 1 : 1 - yumusak(clamp((t.t - D0) / 0.42, 0, 1));
    const x = d.x + (hd[0] - d.x) * q, y = d.y + (hd[1] - d.y) * q, k = d.k + (kd - d.k) * q, yurur = q > 0.01 && q < 0.99;
    dostCiz(t.id, x, y, k, { mutlu: t.t < D0, tahta: t.t < V1 + 0.02 && !t.bos, zip: DURGUN.matches ? 0 : yurur ? Math.abs(Math.sin(t.t * 20)) * 11 : 0, don: yurur && !DURGUN.matches ? 0.05 * Math.sin(t.t * 20) : 0 });
  }
  function kamptakiler() {                                    // menüde ve kutlamada kampta gezinen arkadaşlar
    // Kuru yerler: göl kıyısında dere (x 330-600) atlanır, sal koyunda öne basılır
    const n = S.kampta.length, kuru = V.bolge === 1 ? [[70, 320], [610, 1530]] : [[70, 1530]], tum = kuru.reduce((t, [a, b]) => t + b - a, 0);
    const yerX = (s) => { for (const [a, b] of kuru) { if (s <= b - a) return a + s; s -= b - a; } return 1530; };
    // Sıradaki yapının başında duran Zıp'ın yüzü ya da arkadaşınki örtülmesin: 78 birimden yakınsa yana kayar (dereye değil)
    const zx = S.zipVar ? YAPI[S.no].x + S.zip.hx : -1e4, kuruda = (x) => kuru.some(([a, b]) => x >= a && x <= b);
    const ziptanAyir = (x) => (Math.abs(x - zx) >= 78 ? x : [x < zx ? zx - 78 : zx + 78, x < zx ? zx + 78 : zx - 78].find(kuruda) || x);
    S.kampta.forEach((id, i) => {
      const x0 = ziptanAyir(yerX((i + 0.5) * tum / Math.max(4, n))), w = DURGUN.matches ? 0 : Math.sin(S.zaman * 0.32 + i * 2.1), x = x0 + w * 26, p = dunya(x, GY + 62 + (V.bolge === 1 && x0 > 1240 ? 1 + i % 2 : i % 3) * 20), q = (S.zaman * 0.5 + i * 0.37) % 4;
      dostCiz(id, p[0], p[1], DK * V.k * 1.06, { mutlu: q < 0.7, zip: q < 0.7 && !DURGUN.matches ? Math.abs(Math.sin(q / 0.7 * Math.PI)) * 16 : 0 });
    });
  }
  function ciz(dt = 0) {
    adim(dt); arkaCiz();
    c.setTransform(V.o, 0, 0, V.o, 0, 0); c.clearRect(0, 0, V.w, V.h);
    S.isiklar = [];
    const bas = V.bolge === 1 ? 1 : 6;
    for (let no = bas; no < bas + 5; no++) {
      const n = YAPI[no].parca.length;
      if (S.mod === 'oyun' && no === S.no) yapiCiz(no, S.kurulu, true);
      else if (S.dizi[no]) yapiCiz(no, n, false);
      else if (S.mod === 'menu' && no === S.secili && S.acik) yapiCiz(no, 0, true);
    }
    isikCiz();
    if (S.mod === 'oyun' || S.zipVar) zipCiz();
    if (S.mod === 'menu') kamptakiler();                     // önde (kıyıya yakın) dururlar
    if (S.gelen) {                                            // yeni arkadaş yandan zıplayarak gelir
      const g = S.gelen, Y = YAPI[S.no], q = DURGUN.matches ? 1 : clamp(g.t / 0.9, 0, 1), bas_ = V.w + 60, gx = Y.x + g.dx, hd = dunya(gx, GY + 52), x = bas_ + (hd[0] - bas_) * yumusak(q), gy = Y.gelY ? GY + Y.gelY((x - V.ex) / V.k + V.x - Y.x) : GY + 52;
      dostCiz(g.id, x, dunya(gx, gy)[1], DK * V.k * 1.2, { mutlu: true, zip: DURGUN.matches ? 0 : Math.abs(Math.sin(g.t * 6.5)) * (q < 1 ? 26 : 15) });
      if (q === 1 && !g.vardi) { g.vardi = true; parilti(gx, gy - 82, 14, 160); }
    }
    if (S.mod === 'oyun') takimCiz();
    efektCiz(dt);
    if (S.perde > 0) { c.fillStyle = `rgba(247, 236, 208, ${S.perde})`; c.fillRect(0, 0, V.w, V.h); }
  }

  /* ── Komutlar ── */
  function basla(no, dizi, kurulu = 0) {
    Object.assign(S, { mod: 'oyun', no, dizi, kurulu, gor: {}, tasima: null, hop: 0, gelen: null, zipVar: true, tamam: false });
    poz('dur'); S.ilkYer = true;                              // yeri kamera yerleşince (kamera()) belli olur
    yukle(FON[YAPI[no].bolge]);
  }
  function menu(o) {
    Object.assign(S, { mod: 'menu', tasima: null, gelen: null, zipVar: o.acik, hop: 0 }, o);
    S.no = o.secili;
    poz('dur'); S.ilkYer = true;
  }
  /** Zıp parçanın solunda durur; orası ekranın dışındaysa sağına geçip sola bakar */
  function zipYer(i) {
    const Y = YAPI[S.no], n = clamp(i, 0, Y.parca.length - 1), z = Y.zip(n), sol = H.ex + (Y.x + z[0] - H.x) * H.k;
    return sol > 26 * H.k ? [z[0], z[1], 1] : [Y.parca[n].m[0] + 44, z[1], -1];
  }
  function zipGit(i, hemen) { const z = zipYer(i); Object.assign(S.zip, { hx: z[0], hy: z[1], hbak: z[2] }); if (hemen) Object.assign(S.zip, { x: z[0], y: z[1], bak: z[2] }); }
  /** id arkadaşı tahtayı taşır, Zıp iki kez vurur. n parça yerine oturur (0: düğüm). Süre: parçalar 0,64 ve 0,91 sn'de görünür */
  function tasi(id, n) {
    const Y = YAPI[S.no], i = Math.min(S.kurulu, Y.parca.length - 1), hizli = DURGUN.matches;
    zipGit(i);
    const z = S.zip, yan = Y.dostSabit ? (Y.sagdan && S.dostlar[id] && S.dostlar[id].x > H.ex + 60 * H.k ? Y.sagdan : Y.dost[0]) : z.hbak > 0 && H.ex + (Y.x + z.hx - 54 - H.x) * H.k > 34 * H.k ? z.hx - 54 : Math.max(z.hx, Y.parca[i].m[0]) + 56;
    S.tasima = hizli ? null : { id, t: 0, sure: 1.30, x: yan, y: Math.max(Y.dost[1], Y.dostSabit ? 0 : z.hy + 8), bos: !n };
    for (let j = 0; j < n; j++) S.gor[S.kurulu + j] = S.zaman + (hizli ? 0 : 0.64 + j * 0.27);
    S.kurulu += n;
  }
  const cak = () => { S.zip.poz = 'cak'; S.zip.t = 0; };
  const vur = (i) => { const Y = YAPI[S.no], m = Y.parca[clamp(i, 0, Y.parca.length - 1)].m; tozKopar(Y.x + m[0], GY + m[1] + 10, 8); parilti(Y.x + m[0], GY + m[1], 6, 95); };
  const poz = (p) => { S.zip.poz = p; S.zip.t = 0; };
  function kutla() { const Y = YAPI[S.no]; S.hop = 1; poz('sevinc'); for (const id of S.sira) if (S.dostlar[id]) S.dostlar[id].sevin = true; parilti(Y.x, GY - 90, 26, 230); }
  /** Yeni arkadaş yapının önüne gelir; dar ekranda orada takım duruyorsa iki arkadaşın arasına, Zıp'tan uzak olana */
  function gel(id) {
    const Y = YAPI[S.no], D = S.sira.map((q) => S.dostlar[q].x).sort((p, q) => p - q), sx = (dx) => V.ex + (Y.x + dx - V.x) * V.k, zx = sx(S.zip.hx);
    let dx = Y.gelX || 20;
    if (!Y.gelY && D.some((x) => Math.abs(x - sx(dx)) < 62 * V.k)) {
      const ara = D.length > 1 ? D.slice(1).map((x, i) => (x + D[i]) / 2).sort((p, q) => Math.abs(q - zx) - Math.abs(p - zx))[0] : D[0] + (zx < D[0] ? 78 : -78) * V.k;
      dx = (ara - V.ex) / V.k + V.x - Y.x;
    }
    S.gelen = { id, t: 0, dx };
  }
  const tepe = (id) => -kare(ARKADASLAR.find((q) => q.id === id).tur + '_bekle')[6];      // başın üstü, ayaktan ölçülür

  yukle('hayvan'); yukle('zip');
  const ilk = Promise.all([yukle('hayvan'), yukle('fon_gol'), yukle('kamp1')]).then(() => { yukle('kamp2'); yukle('fon_tepe'); });
  if (DURGUN.addEventListener) DURGUN.addEventListener('change', () => { V.eski = ''; });
  return { S, V, H, YAPI, YER, GY, DURGUN, BOLUMLER, GORSEL, hazir, ilk, boyut, kamera, dunya, ciz, basla, menu, tasi, zipGit, cak, vur, poz, kutla, gel, parilti, tepe };
})();
