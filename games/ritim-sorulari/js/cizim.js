/* Ritim Soruları'nın sahnesi: yerleşim ve tuval. İki tuval vardır: #arka (perde, dekor, zemin, localar; yalnız değişince çizilir) ve
   #cv (sincaplar, davullar, ışıltı; her kare). Sayılar ve tabela yazısı DOM'dadır, burada yalnız yerleri hesaplanır.
   Resim inmezse her parça düz şekille çizilir ve oyun beklemeden oynanır. */
/* global OyunGorsel */
// eslint-disable-next-line no-unused-vars -- game.js kullanır
const RitimCizim = (() => {
  'use strict';
  const OYUN = 'ritim-sorulari', T = (window.OYUN_GORSEL || {})[OYUN] || { tek: {}, kare: {}, sayfalar: [] };
  const GORSEL = OyunGorsel.ac(OYUN, { once: [] }), PI2 = Math.PI * 2;
  const RENK = ['#e4572e', '#f2b01e', '#3f7fd0', '#4fa86a'];
  const CUBUK = ['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'C5'];          // ksilofonun çubukları, soldan sağa
  const CUBUK_RENK = ['#e4572e', '#f07b2c', '#f7a325', '#f8cf3a', '#a9cf4a', '#4fa86a', '#36a79c', '#3f8fd0', '#5a6fd0', '#8a63c8'];
  // Localara gelen seyirciler: geçilen şarkı sırasıyla
  const SEYIRCI = ['civciv_0', 'kuzu_0', 'fil_0', 'tavsan_1', 'kopek_0', 'koala_2', 'kuzu_1', 'fil_1', 'civciv_2', 'kopek_2', 'koala_1', 'tavsan_0', 'civciv_1', 'kopek_1', 'koala_0', 'kuzu_2'];
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
  const V = { w: 0, h: 0, mod: 'tek', menuAlt: 0, davul: [], tabela: {}, serit: {}, loca: [] };
  const S = { perde: 1, perdeH: 1, davul: [], zip: { ad: 'dur', t: 0, yon: 1 }, top: { ad: 'dur', t: 9, k: 0 }, cubuk: CUBUK.map(() => 9), ucan: [], parca: [], yazi: [], tokmak: null, coskun: 0, alkis: 0, seyirci: 0, yeni: 9, t: 0, dekor: 1, kirli: true, menu: true };
  for (let i = 0; i < 4; i++) S.davul.push({ t: 9, iyi: false });
  let arka = null, cv = null, ac = null, cc = null, oran = 1;
  const sin = Math.sin, cos = Math.cos, kis = (v, a, b) => (v < a ? a : v > b ? b : v), yumus = (u) => u * u * (3 - 2 * u);

  /* ── Resimler: her sayfa en çok dört kez denenir, inmeyen parça düz şekille çizilir ── */
  const inen = {}, istendi = {}, dusen = {};
  function yukle(ad, n = 1) {
    if (n === 1) { if (istendi[ad]) return; istendi[ad] = true; }
    GORSEL.yukle(ad).then(() => { inen[ad] = true; S.kirli = true; }, () => { dusen[ad] = true; S.kirli = true; if (n < 4) setTimeout(() => yukle(ad, n + 1), 1500 * n); });
  }
  const parca = (c, ad, x, y, k, a) => { const p = T.kare[ad]; return !!p && !!inen[p[0]] && GORSEL.ciz(c, ad, x, y, k, a); };
  /** Tek dosyalık parça (perde, zemin…): (x, y) dayanak noktası */
  function tek(c, ad, x, y, k, a = {}) {
    const p = T.tek[ad], r = inen[ad] && GORSEL.resim(ad);
    if (!p || !r) return false;
    c.save(); c.translate(x, y); c.scale((a.aynala ? -1 : 1) * k, k * (a.ey || 1));
    if (a.alfa !== undefined) c.globalAlpha *= a.alfa;
    c.drawImage(r, -p[4], -p[5], p[2], p[3]);
    c.restore();
    return true;
  }
  /** Yatayda döşenen parça: x0'dan x1'e */
  function dose(c, ad, x0, x1, y, k) {
    const p = T.tek[ad], g = p && Math.round(p[2] * k);
    if (!p || !inen[ad]) return false;
    const r = GORSEL.resim(ad), w0 = V.w / 2 - g / 2;
    for (let x = w0 - Math.ceil((w0 - x0) / g) * g; x < x1; x += g) c.drawImage(r, x, y - p[5] * k, g + 0.5, p[3] * k);
    return true;
  }

  /* ── Yerleşim (css pikseli). Davul: dayanak derinin ortası, deri yarıçapı 54 × 40 birim ── */
  function yerlesim(w, h) {
    Object.assign(V, { w, h, dik: w / h < 0.95 });
    V.mod = V.dik ? 'iki' : h < 430 ? 'yatik' : 'tek';
    const D = [], cx = w / 2;
    if (V.mod === 'tek') {
      const s = V.s = Math.min(w / 930, h / 676, 2), kd = 1.7 * s, sp = 232 * s, hud = Math.round(60 * kis(s, 0.9, 1.5)), dy = h - 104 * kd - 8 * s;
      for (let i = 0; i < 4; i++) D.push({ x: cx + (i - 1.5) * sp, y: dy, k: kd });
      const ay = dy - 40 * s, th = 100 * s, zk = 3.9 * s, bos = Math.max(0, ay - 54 * zk - hud - th - 60 * s);
      V.zip = { x: cx - 236 * s, y: ay, k: zk }; V.top = { x: cx + 236 * s, y: ay, k: zk }; V.ks = { x: cx, y: ay + 6 * s, k: 1.95 * s };
      V.tabela = { x: cx, y: hud + 4 + th / 2 + bos * 0.4, w: 500 * s, h: th };
      V.yer = ay - 26 * s; V.kd = kd; V.hud = hud;
      const yan = cx - 1.5 * sp - 64 * kd, kl = Math.min((yan - 6) / 222, 1.2 * s, (V.yer + 60 * s - hud) / 352);
      V.loca = [];
      if (kl > 0.55) for (const yon of [-1, 1]) for (const kat of [0, 1]) V.loca.push({ x: cx + yon * (cx - yan / 2), y: hud + (92 + kat * 176) * kl + 6, k: kl, yon, kat });
    } else if (V.mod === 'iki') {
      const kucuk = h < 560, hud = V.hud = w < 360 ? 84 : 92, th = kis(w * 0.215, 64, 136), tw = Math.min(w - 16, 640), alt = hud + th + 6;
      const boy = kis(h * (kucuk ? 0.165 : 0.19), 78, 250), ay = alt + boy, zk = boy / 54, kd = Math.min((w / 2 - 8) / 118, (h - ay + 12 - 4) / 258), top = 40 * kd, fark = Math.max(0, h - 4 - (ay - 12) - 258 * kd);
      const sp = Math.min(w / 2, 170 * kd), y1 = ay - 12 + top + fark * 0.35;
      for (let i = 0; i < 4; i++) D.push({ x: cx + (i % 2 ? 0.5 : -0.5) * sp, y: y1 + (i > 1 ? 118 * kd + fark * 0.3 : 0), k: kd });
      const kk = Math.min(0.54 * zk, (Math.min(w, 700) - 74 * zk) / 150);
      V.ks = { x: cx, y: ay + 2, k: kk }; V.zip = { x: cx - 70 * kk - 21 * zk, y: ay, k: zk }; V.top = { x: cx + 70 * kk + 21 * zk, y: ay, k: zk };
      V.tabela = { x: cx, y: hud + th / 2, w: tw, h: th }; V.yer = ay - boy * 0.13; V.kd = kd; V.s = kd / 1.7; V.loca = [];
    } else {
      const th = kis(h * 0.16, 44, 66), hud = V.hud = th + 40, yan = kis(w * 0.156, 66, 170), kd = Math.min((w - 2 * yan) / (4 * 121), (h - hud - 8) / 146), dy = Math.min(h - 104 * kd - 4, hud + (h - hud) / 2 - 10 * kd);
      for (let i = 0; i < 4; i++) D.push({ x: cx + (i - 1.5) * (w - 2 * yan) / 4, y: dy, k: kd });
      const zk = Math.min(yan / 50, (h - hud) / 82);
      V.zip = { x: yan / 2 + 2, y: h - 12, k: zk }; V.top = { x: w - yan / 2 - 4, y: h - 26, k: zk }; V.ks = { x: w - yan / 2 - 2, y: h - 6, k: (yan - 8) / 152 };
      V.tabela = { x: cx, y: 5 + th / 2, w: Math.min(440, w * 0.52), h: th }; V.yer = hud + (h - hud) * 0.42; V.kd = kd; V.s = kd / 1.7; V.loca = [];
    }
    V.davul = D;
    S.kirli = true;
  }
  function boyut(a, b, w, h) {
    arka = a; cv = b; ac = arka.getContext('2d'); cc = cv.getContext('2d');
    oran = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / (w * h)));
    for (const t of [arka, cv]) { t.width = Math.round(w * oran); t.height = Math.round(h * oran); t.style.width = w + 'px'; t.style.height = h + 'px'; }
    yerlesim(w, h);
  }

  /* ── Değişmeyen katman ── */
  function yuvarlak(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function pelmet(c) { const k = kis(V.w / 900, 0.5, 1.5) * (V.mod === 'yatik' ? 0.6 : 0.86); if (!dose(c, 'pelmet', 0, V.w, 8 * k, k)) { c.fillStyle = '#6b4630'; c.fillRect(0, 0, V.w, 8 * k); c.fillStyle = '#2f7c82'; c.fillRect(0, 8 * k, V.w, 44 * k); } }
  function perdeKumas(c, x0, x1, y1) { const k = Math.max(0.7, y1 / 416, V.w / 1900); if (!dose(c, 'perde_arka', x0, x1, y1 - 209 * k, k)) { c.fillStyle = '#1f5c63'; c.fillRect(x0, 0, x1 - x0, y1); } }
  function arkaCiz() {
    const c = ac, { w, h } = V;
    S.kirli = false;
    c.setTransform(oran, 0, 0, oran, 0, 0);
    perdeAlan(c, 0, w, V.yer + 4, 'arka');
    // dekor: kontrplak tepeler ya da gece dağı
    const dk = V.mod === 'tek' ? 1.7 * V.s : V.mod === 'iki' ? Math.min(w / 450, V.yer / 300) : w / 640, dad = 'dekor_' + S.dekor, dy = V.yer + 4 + (V.mod === 'yatik' ? 50 * dk : 0);      // yatay telefonda dekor zeminin ardına iner: güneşi şeridin altında kalır
    yukle(dad);
    if (tek(c, dad, w / 2, dy, dk)) {                         // iki yana aynadaki eşi: tepeler kenarda kesilmez
      const dg = (T.tek[dad][2] - 11) * dk;
      for (const yon of [-1, 1]) tek(c, dad, w / 2 + yon * dg, dy, dk, { aynala: true });
    }
    // sahne ışığının sıcak halkası
    let g = c.createRadialGradient(w / 2, V.yer, 10, w / 2, V.yer, Math.max(w * 0.42, 220));
    g.addColorStop(0, 'rgba(255,206,120,.20)'); g.addColorStop(1, 'rgba(255,206,120,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, V.yer + 4);
    // tahta zemin: arka kenarı V.yer, ön kenarı pencerenin altı
    const lip = Math.min(18 * Math.max(1, V.s), h * 0.03), kz = (h - V.yer - lip) / 171;
    if (!dose(c, 'zemin', 0, w, h - lip, Math.max(kz, 0.5))) { c.fillStyle = '#d9a86f'; c.fillRect(0, V.yer, w, h - V.yer); c.fillStyle = '#6b4630'; c.fillRect(0, h - lip, w, lip); }
    g = c.createLinearGradient(0, V.yer, 0, V.yer + (h - V.yer) * 0.4);
    g.addColorStop(0, 'rgba(70,36,14,.34)'); g.addColorStop(1, 'rgba(70,36,14,0)');
    c.fillStyle = g; c.fillRect(0, V.yer, w, h - V.yer);
    // yan perdeler ve localar
    const kp = Math.max(V.yer * 1.22 / 640, 0.3) * (V.mod === 'tek' ? 1.06 : 1);
    const kisik = V.mod === 'iki' ? 0.62 : V.mod === 'yatik' ? 0.8 : 1;
    c.save(); c.scale(kisik, 1); tek(c, 'perde_yan', 0, 0, kp); c.restore();
    c.save(); c.translate(w, 0); c.scale(-kisik, 1); tek(c, 'perde_yan', 0, 0, kp); c.restore();
    for (const l of V.loca) if (!tek(c, 'loca', l.x, l.y, l.k, { aynala: l.yon > 0 }) && dusen.loca) { c.fillStyle = '#3f2a20'; c.fillRect(l.x - 88 * l.k, l.y - 80 * l.k, 176 * l.k, 80 * l.k); c.fillStyle = '#8a5c3c'; c.fillRect(l.x - 98 * l.k, l.y - 4, 196 * l.k, 62 * l.k); }
    pelmet(c);
    if (!S.menu) tabelaCiz(c);
    // yerdeki gölgeler
    if (!S.menu) {
      c.fillStyle = 'rgba(70,38,16,.30)';
      const golge = (x, y, rx) => { c.beginPath(); c.ellipse(x, y, rx, rx * 0.2, 0, 0, PI2); c.fill(); };
      for (const d of V.davul) golge(d.x, d.y + 100 * d.k, 52 * d.k);
      golge(V.zip.x, V.zip.y, 20 * V.zip.k); golge(V.top.x, V.top.y, 20 * V.top.k); golge(V.ks.x, V.ks.y, 70 * V.ks.k);
    }
  }
  function perdeAlan(c, x0, x1, y1) { c.save(); c.beginPath(); c.rect(x0, 0, x1 - x0, y1); c.clip(); perdeKumas(c, x0, x1, y1); c.fillStyle = 'rgba(10,32,38,.26)'; c.fillRect(x0, 0, x1 - x0, y1); c.restore(); }
  /** Asılı tabela: uçlar 60 birim, ortası gerilir */
  function tabelaCiz(c) {
    const t = V.tabela, p = T.kare.tabela, x = t.x - t.w / 2, y = t.y - t.h / 2, k = t.h / 90;
    if (!p || !inen[p[0]]) {
      c.fillStyle = '#6b4630'; yuvarlak(c, x, y, t.w, t.h, 14); c.fill(); c.fillStyle = '#fff4de'; yuvarlak(c, x + 7, y + 7, t.w - 14, t.h - 14, 9); c.fill();
      return;
    }
    const r = GORSEL.resim(p[0]), b = p[3] / p[7], u = 60, ust = y + (p[6] + 45) * k;                     // sprite birimi → dosya pikseli
    const dilim = (sx, sw, dx, dw) => c.drawImage(r, p[1] + sx * b, p[2], sw * b, p[4], dx, ust, dw, p[8] * k);
    dilim(0, u, x, u * k); dilim(u, p[7] - 2 * u, x + u * k - 0.5, t.w - 2 * u * k + 1); dilim(p[7] - u, u, x + t.w - u * k, u * k);
  }

  /* ── Oyuncular ── */
  function sincap(c, kim, ad, yer, aynala, ey) {
    if (parca(c, kim + '_' + ad, yer.x, yer.y, yer.k, { aynala, ey, ex: ey ? 2 - ey : 1 })) return;
    if (!dusen[kim]) return;
    const k = yer.k, r = kim === 'zip' ? ['#ee7a26', '#e4572e'] : ['#7f95c6', '#fff1d6'];
    c.fillStyle = r[1]; c.beginPath(); c.ellipse(yer.x, yer.y - 11 * k, 9 * k, 11 * k, 0, 0, PI2); c.fill();
    c.fillStyle = r[0]; c.beginPath(); c.arc(yer.x, yer.y - 29 * k, 11 * k, 0, PI2); c.fill();
    c.fillStyle = '#2a1712'; for (const u of [-4, 4]) { c.beginPath(); c.arc(yer.x + u * k, yer.y - 30 * k, 1.6 * k, 0, PI2); c.fill(); }
  }
  function zipKare(vurus) {
    const z = S.zip;
    if (S.alkis > 0) return 'sevinc_' + (Math.floor(S.t * 4) % 2);
    if (z.ad === 'vur' && z.t < 0.34) return z.t < 0.16 ? 'vur_1' : 'vur_0';
    if (z.ad === 'saskin' && z.t < 1.1) return 'saskin';
    return 'dur_' + (vurus < 0.5 ? 0 : 1);
  }
  function davulCiz(c, i, g) {
    const d = V.davul[i], s = S.davul[i], e = s.t < 0.3 ? sin(Math.min(1, s.t / 0.07) * Math.PI / 2) * (1 - s.t / 0.3) : 0, sek = azHareket.matches ? 0 : 2 * Math.max(0, 1 - g.faz * 4);
    if (!parca(c, 'davul_' + (i + 1), d.x, d.y + e * 3 * d.k - sek * 0.6, d.k, { ey: 1 - 0.05 * e, ex: 1 + 0.03 * e })) {
      const k = d.k;
      c.fillStyle = RENK[i]; c.beginPath(); c.moveTo(d.x - 54 * k, d.y); c.lineTo(d.x - 44 * k, d.y + 72 * k); c.quadraticCurveTo(d.x, d.y + 96 * k, d.x + 44 * k, d.y + 72 * k); c.lineTo(d.x + 54 * k, d.y); c.fill();
      c.fillStyle = '#fff1d6'; c.strokeStyle = '#6b4630'; c.lineWidth = 4 * k; c.beginPath(); c.ellipse(d.x, d.y, 54 * k, 40 * k, 0, 0, PI2); c.fill(); c.stroke();
    }
    const halka = (rk, kal, renk, alfa) => { c.globalAlpha = alfa; c.strokeStyle = renk; c.lineWidth = kal; c.beginPath(); c.ellipse(d.x, d.y, 54 * rk * d.k, 40 * rk * d.k, 0, 0, PI2); c.stroke(); c.globalAlpha = 1; };
    if (g.durum[i] === 'dogru') { halka(1.0, 7 * d.k, '#a35a00', 1); halka(1.0, 4.4 * d.k, '#ffc23a', 1); if (s.iyi && s.t < 0.5) halka(1 + s.t * 0.9, 5 * d.k * (1 - s.t * 2), '#ffe08a', 1 - s.t * 2); }
    else if (g.durum[i] === 'hedef') { const n = 0.5 + 0.5 * sin(S.t * 7); c.globalAlpha = 0.35 + 0.3 * n; c.fillStyle = '#ffd35c'; c.beginPath(); c.ellipse(d.x, d.y, 54 * d.k, 40 * d.k, 0, 0, PI2); c.fill(); c.globalAlpha = 1; halka(1.03 + 0.05 * n, 7.5 * d.k, '#a35a00', 1); halka(1.03 + 0.05 * n, 5 * d.k, '#ffd35c', 1); }
    else if (g.acik && !g.durum[i]) {                              // vuruş halkası: tam vuruş anında deriye kapanır
      const u = 1 - g.faz;
      halka(1.02, 3 * d.k, '#ffe7ae', 0.55);
      halka(1.02 + 0.30 * u, 2.4 * d.k, '#fff4de', 0.62 * (1 - u) + 0.04);
    }
    if (g.secili === i) { halka(1.10, 6 * d.k, '#fff', 1); halka(1.10, 3 * d.k, '#17739f', 1); }
  }
  function ampuller(c, g) {
    const t = V.tabela, r = kis(t.h * 0.052, 3.4, 9), x = t.x - t.w / 2, y = t.y - t.h / 2, yanan = g.sure === null ? 8 : Math.ceil(g.sure * 8 - 1e-6), m = t.h * 0.058;
    for (let i = 0; i < 8; i++) {
      const u = i < 4 ? i : 7 - i, bx = x + t.w * (0.2 + 0.2 * u), by = i < 4 ? y + m : y + t.h - m, yan = i < yanan, par = yan && !azHareket.matches && (i + g.vurusNo) % 2 === 0 ? 1 - g.faz : 0;
      if (yan) { const q = c.createRadialGradient(bx, by, 0, bx, by, r * 3.2); q.addColorStop(0, `rgba(255,214,110,${0.55 + 0.4 * par})`); q.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = q; c.fillRect(bx - r * 3.2, by - r * 3.2, r * 6.4, r * 6.4); }
      c.beginPath(); c.arc(bx, by, r, 0, PI2); c.fillStyle = yan ? (g.sure !== null && g.sure < 0.27 ? '#ff9d5c' : '#fff0b8') : '#4b3122'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = yan ? '#b9741a' : '#2e1c12'; c.stroke();
    }
  }
  function seyirciler(c, g) {
    if (!V.loca.length) return;
    const n = S.seyirci;
    for (let j = 0; j < n; j++) {
      const l = V.loca[[0, 1, 2, 3][j % 4]], yer = Math.floor(j / 4), cos_ = S.alkis > 0 || S.coskun > 0.6 && g.faz < 0.4, son = j === n - 1 && S.yeni < 0.7;
      if (!l) continue;
      const x = l.x + (yer - 1.5) * 40 * l.k, y = l.y + 13 * l.k - (S.alkis > 0 && !azHareket.matches ? Math.abs(sin(S.t * 8 + j * 1.7)) * 5 * l.k : 0) + (son ? (1 - yumus(S.yeni / 0.7)) * 44 * l.k : 0);
      c.save(); c.beginPath(); c.rect(l.x - 82 * l.k, l.y - 76 * l.k, 164 * l.k, 72 * l.k); c.clip();
      parca(c, SEYIRCI[j] + (cos_ ? '_1' : '_0'), x, y, l.k * 1.5);
      c.restore();
    }
  }
  function ksilofon(c) {
    const k = V.ks.k, X = V.ks.x, Y = V.ks.y;
    if (!parca(c, 'ksilofon', X, Y, k)) CUBUK_RENK.forEach((r, i) => { c.fillStyle = r; c.fillRect(X + (-58.5 + 13 * i - 5) * k, Y - (72 - i) * k, 10 * k, (46 - 2.4 * i) * k); });
    S.cubuk.forEach((t, i) => {
      if (t > 0.4) return;
      const a = 1 - t / 0.4, x = X + (-58.5 + 13 * i) * k, y = Y - 51.5 * k, b = (46 - 2.1 * i) * k;
      c.globalAlpha = a * 0.75; c.fillStyle = '#fffbe6'; yuvarlak(c, x - 5.6 * k, y - b / 2, 11.2 * k, b, 2 * k); c.fill(); c.globalAlpha = 1;
    });
  }
  const cubukYeri = (i) => [V.ks.x + (-58.5 + 13 * i) * V.ks.k, V.ks.y - 74 * V.ks.k];
  function konik(c, guc) {                                         // iki sahne ışığı, davullara doğru
    if (guc <= 0.01) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const yon of [-1, 1]) {
      const x = V.w / 2 + yon * Math.min(V.w * 0.36, 470 * V.s), y = V.hud * 0.7, hx = V.w / 2 + yon * 60 * V.s + (azHareket.matches ? 0 : sin(S.t * 1.3 + yon) * 40 * V.s), hy = V.davul[0].y + 40 * V.kd, g = c.createLinearGradient(x, y, hx, hy);
      g.addColorStop(0, `rgba(255,214,130,${0.34 * guc})`); g.addColorStop(1, 'rgba(255,214,130,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.lineTo(hx + 190 * V.s, hy); c.lineTo(hx - 190 * V.s, hy); c.fill();
    }
    c.restore();
    for (const yon of [-1, 1]) parca(c, 'spot', V.w / 2 + yon * Math.min(V.w * 0.36, 470 * V.s), V.hud * 0.7, kis(V.s, 0.6, 1.4), { aynala: yon > 0 });
  }
  function perdeCiz(c) {
    if (S.perde <= 0.001) return;
    const yari = (V.w / 2 + 4) * yumus(S.perde), y1 = V.yer + (V.h - V.yer) * (S.menu ? 0.12 : 0.55) ;
    for (const yon of [-1, 1]) {
      c.save();
      if (yon > 0) { c.translate(V.w, 0); c.scale(-1, 1); }
      c.beginPath(); c.rect(0, 0, yari, y1); c.clip();
      c.save(); c.translate(yari - V.w / 2 - 4, 0); perdeKumas(c, 0, V.w / 2 + 4, y1); c.restore();
      let g = c.createLinearGradient(yari - 26, 0, yari, 0); g.addColorStop(0, 'rgba(6,24,28,0)'); g.addColorStop(1, 'rgba(6,24,28,.5)'); c.fillStyle = g; c.fillRect(yari - 26, 0, 26, y1);
      c.fillStyle = '#ffc23a'; c.fillRect(0, y1 - 7, yari, 7); c.fillStyle = '#c98312'; c.fillRect(0, y1 - 2, yari, 2);
      c.restore();
    }
    pelmet(c);
  }
  function yaziCiz(c, s, x, y, boy, dolgu, kenar) {
    c.font = `700 ${Math.round(boy)}px Fredoka, Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const g = c.measureText(s).width / 2 + 8; x = kis(x, g, V.w - g);
    c.lineWidth = boy * 0.24; c.strokeStyle = kenar; c.strokeText(s, x, y); c.fillStyle = dolgu; c.fillText(s, x, y);
  }

  /** g: { faz, vurusNo, acik, durum[4], sure, secili } */
  function kare(dt, g) {
    const c = cc;
    S.t += dt;
    for (const d of S.davul) d.t += dt;
    S.zip.t += dt; S.top.t += dt; S.yeni += dt;
    for (let i = 0; i < 10; i++) S.cubuk[i] += dt;
    S.perde += kis(S.perdeH - S.perde, -dt / 0.7, dt / 0.45);
    S.coskun += kis((g.coskun ? 1 : 0) - S.coskun, -dt * 2, dt * 2);
    if (S.alkis > 0) S.alkis = Math.max(0, S.alkis - dt);
    if (S.kirli) arkaCiz();
    c.setTransform(oran, 0, 0, oran, 0, 0);
    c.clearRect(0, 0, V.w, V.h);
    if (!S.menu) {
      konik(c, Math.max(S.coskun * 0.75, S.alkis > 0 ? 1 : 0));
      seyirciler(c, g);
      const bas = azHareket.matches ? 1 : 1 - 0.018 * Math.max(0, 1 - g.faz * 3);
      const cal = S.top.t < 0.5 ? 'cal_' + S.top.k : 'dur_' + (g.faz < 0.5 ? 0 : 1);
      const topC = () => sincap(c, 'top', S.alkis > 0 ? 'sevinc_' + (Math.floor(S.t * 4 + 0.5) % 2) : cal, V.top, true, bas);
      if (V.mod === 'yatik') { topC(); ksilofon(c); } else { ksilofon(c); topC(); }
      sincap(c, 'zip', zipKare(g.faz), V.zip, S.zip.yon < 0, bas);
      for (let i = 0; i < 4; i++) davulCiz(c, i, g);
      if (S.tokmak) {
        const k = S.tokmak, d = V.davul[k.i];
        k.t += dt;
        if (k.t > (k.goster ? 1.5 : 0.32)) S.tokmak = null;
        else { const u = k.goster ? Math.abs(sin(k.t * 4.2)) * 26 : Math.max(0, k.t - 0.06) * 210; const yon = d.x > V.w / 2 ? -1 : 1; parca(c, 'tokmak', d.x + yon * 26 * d.k, d.y - (6 + u) * d.k, d.k * 0.82, { don: yon * (0.42 + u * 0.004), alfa: k.goster ? 1 : kis((0.32 - k.t) / 0.12, 0, 1) }); }
      }
      ampuller(c, g);
    } else seyirciler(c, g);
    perdeCiz(c);
    if (S.menu) menuCiz(c, g);
    // uçan notalar, konfeti, yazılar
    for (const u of S.ucan) {
      u.t += dt;
      const q = kis(u.t / u.sure, 0, 1);
      if (u.hx !== undefined) { const e = yumus(q), x = u.x + (u.hx - u.x) * e, y = u.y + (u.hy - u.y) * e - sin(q * Math.PI) * 60 * V.s; parca(c, u.ad, x, y, u.k * (1 + 0.6 * sin(q * Math.PI)), { don: sin(q * 9) * 0.2 }); }
      else parca(c, u.ad, u.x + sin(u.t * 5 + u.f) * 7, u.y - u.t * 62 * Math.max(0.7, V.s), u.k, { alfa: q < 0.7 ? 1 : (1 - q) / 0.3, don: sin(u.t * 4 + u.f) * 0.25 });
    }
    S.ucan = S.ucan.filter((u) => u.t < u.sure);
    for (const p of S.parca) { p.t += dt; p.vy += 420 * dt; p.vx *= 1 - 0.9 * dt; p.x += p.vx * dt; p.y += Math.min(p.vy, 190) * dt; parca(c, p.ad, p.x, p.y, p.k, { don: p.d + p.t * p.w, alfa: kis((p.son - p.t) / 0.5, 0, 1) }); }
    S.parca = S.parca.filter((p) => p.t < p.son && p.y < V.h + 30);
    for (const y of S.yazi) { y.t += dt; const a = kis((0.95 - y.t) / 0.3, 0, 1), b = Math.min(1, 0.6 + y.t * 5); c.globalAlpha = a; yaziCiz(c, y.s, y.x, y.y - y.t * 34, y.boy * b, '#ffe08a', '#7a3a00'); c.globalAlpha = 1; }
    S.yazi = S.yazi.filter((y) => y.t < 0.95);
  }
  /** Menü: kapalı perdenin önünde Zıp, davulu ve (sığarsa) Top ile ksilofon */
  function menuCiz(c, g) {
    const bz = azHareket.matches ? 1 : 1 - 0.018 * Math.max(0, 1 - g.faz * 3);
    if (V.mod === 'iki') {                                         // dik telefon: programın altında kalan yerde
      const boy = Math.min(V.h - V.menuAlt - 26, V.w * 0.52, 330), k = boy / 62, y = V.h - 16;
      if (!(boy > 84)) return;
      c.fillStyle = 'rgba(70,38,16,.30)'; c.beginPath(); c.ellipse(V.w / 2, y, boy * 1.1, boy * 0.1, 0, 0, PI2); c.fill();
      sincap(c, 'zip', 'dur_' + (g.faz < 0.5 ? 0 : 1), { x: V.w / 2 - 38 * k, y: y - 4 * k, k }, false, bz);
      sincap(c, 'top', 'dur_' + (g.faz < 0.5 ? 1 : 0), { x: V.w / 2 + 38 * k, y: y - 4 * k, k }, true, bz);
      parca(c, 'davul_1', V.w / 2, y - 100 * 0.32 * k, 0.32 * k);
      return;
    }
    if (V.mod !== 'tek') return;
    const s = V.s, y = V.h - 34 * s, yan = Math.max(150 * s, (V.w - Math.min(V.w * 0.56, 780 * Math.max(1, s * 0.85))) / 4 - 4), bas = bz;
    c.fillStyle = 'rgba(70,38,16,.30)';
    for (const x of [yan, V.w - yan]) { c.beginPath(); c.ellipse(x, y, 130 * s, 18 * s, 0, 0, PI2); c.fill(); }
    sincap(c, 'zip', 'dur_' + (g.faz < 0.5 ? 0 : 1), { x: yan - 46 * s, y: y - 24 * s, k: 4.6 * s }, false, bas);
    parca(c, 'davul_1', yan + 58 * s, y - 100 * 1.25 * s, 1.25 * s);
    parca(c, 'ksilofon', V.w - yan + 4 * s, y + 6 * s, 1.55 * s);
    sincap(c, 'top', 'dur_' + (g.faz < 0.5 ? 1 : 0), { x: V.w - yan + 4 * s, y: y - 46 * s, k: 4.4 * s }, true, bas);
    parca(c, 'ksilofon', V.w - yan + 4 * s, y + 6 * s, 1.55 * s);
  }

  /* ── Olaylar ── */
  const olay = {
    vurus(i, iyi, tam) {
      Object.assign(S.davul[i], { t: 0, iyi }); S.tokmak = { i, t: 0 };
      S.zip = { ad: 'vur', t: 0, yon: V.davul[i].x < V.zip.x - 4 ? -1 : 1 };
      const d = V.davul[i];
      if (tam) S.yazi.push({ s: 'Tam vuruş!', x: d.x, y: d.y - 50 * d.k, t: 0, boy: kis(20 * d.k, 18, 40) });
    },
    puan(i, n) { const d = V.davul[i]; S.yazi.push({ s: '+' + n, x: d.x - 34 * d.k, y: d.y - 34 * d.k, t: 0, boy: kis(18 * d.k, 18, 38) }); },
    eslik(yon) { S.zip = { ad: 'vur', t: 0, yon }; },                // dinletide Zıp her vuruşta davul çalar
    saskin() { S.zip = { ad: 'saskin', t: 0, yon: 1 }; },
    nota(ad, sira) {                                                // Top çubuğa vurdu
      const i = CUBUK.indexOf(ad);
      if (i < 0) return;
      S.cubuk[i] = 0; S.top.t = 0; S.top.k = 1 - S.top.k;
      const [x, y] = cubukYeri(i);
      if (S.ucan.length < 14) S.ucan.push({ ad: 'nota_' + (1 + sira % 4), x, y, k: V.ks.k * 0.62, t: 0, sure: 0.9, f: i });
    },
    seride(i, hx, hy) { const d = V.davul[i]; S.ucan.push({ ad: 'nota_' + (i + 1), x: d.x, y: d.y - 20 * d.k, hx, hy, k: kis(V.kd * 0.7, 0.7, 1.5), t: 0, sure: 0.5, f: 0 }); },
    goster(i) { S.tokmak = { i, t: 0, goster: true }; },
    isilti(i) { const d = V.davul[i]; if (!azHareket.matches) for (let n = 0; n < 7; n++) { const a = -Math.PI / 2 + (n - 3) * 0.42; S.parca.push({ ad: 'parilti_' + n % 3, x: d.x + cos(a) * 40 * d.k, y: d.y + sin(a) * 26 * d.k, vx: cos(a) * 130 * d.k, vy: sin(a) * 210 * d.k, d: a, w: 3, k: d.k * 0.42, t: 0, son: 0.75 }); } },
    alkis(sn) {
      S.alkis = sn;
      if (!azHareket.matches) for (let n = 0; n < 70; n++) S.parca.push({ ad: 'konfeti_' + n % 6, x: Math.random() * V.w, y: -20 - Math.random() * V.h * 0.5, vx: (Math.random() - 0.5) * 90, vy: 60, d: Math.random() * 6, w: (Math.random() - 0.5) * 8, k: kis(V.s, 0.7, 1.6) * (0.8 + Math.random() * 0.5), t: 0, son: 3.6 });
    },
    seyirci(n, yeni) { S.seyirci = Math.min(16, n); if (yeni) S.yeni = 0; },
    temizle() { S.ucan = []; S.parca = []; S.yazi = []; S.tokmak = null; S.alkis = 0; for (const d of S.davul) d.t = 9; S.zip = { ad: 'dur', t: 9, yon: 1 }; S.top.t = 9; },
  };
  function menuModu(v) { S.menu = v; S.perdeH = v ? 1 : 0; if (v) S.perde = 1; S.kirli = true; }
  function perde(kapali, aninda) { S.perdeH = kapali ? 1 : 0; if (aninda) S.perde = S.perdeH; }
  function dekor(basamak) { if (basamak !== S.dekor) { S.dekor = basamak; S.kirli = true; } yukle('dekor_' + basamak); }
  function onYukle() { for (const a of ['perde_arka', 'pelmet', 'zemin', 'zip', 'calgi', 'top']) yukle(a); }
  function oyunYukle() { for (const a of ['perde_yan', 'loca', 'dekor_' + S.dekor, 'seyirci', 'top']) yukle(a); }

  return { V, S, boyut, kare, olay, menuModu, perde, dekor, onYukle, oyunYukle, inen, SEYIRCI, CUBUK, azHareket };
})();
