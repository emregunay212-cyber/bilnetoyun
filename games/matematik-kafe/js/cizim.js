/* Matematik Kafe sahnesi: duvar, müşteriler, tezgâh, tepsi, Zıp, kavanoz, süsler (tuval).
   Sahne durumunu kendi tutar; game.js yalnız "sırayı kur, tepsiyi doldur, ver, bahşiş at" der. Yazı ve düğmeler DOM'dadır.
   Yerleşim iki biçimdir: 'genis' (pano solda dikey, kasa sağda) ve 'dar' (fiyatlar üstte iki sıra, kasa altta ya da sağda). */
/* global OyunGorsel */
(function (kok) {
  'use strict';
  const GOR = OyunGorsel.ac('matematik-kafe', { once: ['duvar', 'tezgah', 'musteri1', 'musteri2', 'zip', 'urun', 'esya'] });
  const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
  const TURLER = ['tavsan', 'rakun', 'panda', 'baykus', 'kaplumbaga', 'kedi', 'penguen'];
  const JETON = new Image(); JETON.src = OyunGorsel.yol('ortak', 'jeton');
  const BOY = { boy: 1.35, m: { pizza: 0.92, meyve: 0.95 } };
  const sikis = (v, a, b) => Math.max(a, Math.min(b, v)), { sin, abs, PI, exp, ceil, floor, round, min, max } = Math;
  const V = { w: 0, h: 0, o: 1, mod: 'dar', sw: 0, sh: 0, y0: 0, yuva: [], kapi: {}, zip: {}, tepsi: {}, kavanoz: {}, makine: {}, sus: {}, dk: 1, dx: 0, tk: 1 };
  let cv, c, arka = null, masa = null, kalite = 1, tam = true;
  let M = [], T = [], U = [], P = [], B = [], Z = { ad: 'dur', t: 0 }, para = null, doluluk = 0, kavT = 9, susler = [0, 0, 0, 0, 0], susT = [9, 9, 9, 9, 9], t = 0, sonra = [];

  /* ── Yerleşim ── */
  function olcu(W, H, menu) {                                        // kasa paneli ile sahnenin payı (takvim açıkken kasa yok)
    if (menu) return { mod: W >= 760 && H >= 480 ? 'genis' : 'dar', yon: 'yan', sw: W, sh: H, pw: 0, ph: H, menu: true };
    if (W >= 1160 && H >= 480) { const pw = sikis(W * 0.26, 320, 400); return { mod: 'genis', yon: 'yan', sw: W - pw, sh: H, pw, ph: H }; }
    if (W > H * 1.05) { const pw = W < 600 ? 274 : sikis(W * 0.42, 292, 390); return { mod: 'dar', yon: 'yan', sw: W - pw, sh: H, pw, ph: H }; }
    const ph = H < 600 ? sikis(H * 0.445, 224, 262) : sikis(H * 0.47, 300, 470);
    return { mod: 'dar', yon: 'alt', sw: W, sh: H - ph, pw: W, ph };
  }
  /** Tuval yalnız sahne kadardır (kasanın altına uzanmaz); çözünürlüğü ekranınki × kalite. */
  function tuvalBoyu() {
    V.o = min(2, kok.devicePixelRatio || 1) * kalite;
    cv.width = round(V.sw * V.o); cv.height = round(V.sh * V.o); cv.style.width = V.sw + 'px'; cv.style.height = V.sh + 'px';
    arka = masa = null; tam = true;
  }
  /* Yavaş cihaz: hareketli karelerin ortalaması (24 karenin en uzun üçü takılma sayılır, atılır) 22 ms'yi aşarsa çözünürlük kademe kademe düşer.
     En altta kareler hâlâ aynı ve saat gibi düzgünse sebep boyama değildir (30 Hz ekran, güç tasarrufu): ilk çözünürlük geri gelir, bir daha denenmez. */
  const olc = { L: [], ilk: 0, yaradi: false, bitti: false };
  function kaliteOlc(ms) {
    if (olc.bitti || ms <= 0 || ms > 250) return;                    // ilk kare ya da sekme değişti: ölçme
    olc.L.push(ms); if (olc.L.length < 24) return;
    const D = olc.L.sort((a, b) => a - b).slice(0, 21), orta = D.reduce((a, b) => a + b, 0) / 21, duzgun = D[20] - D[1] < 4, dip = max(0.55, 0.75 / min(2, kok.devicePixelRatio || 1));
    olc.L = [];
    if (orta <= 22) { olc.yaradi = kalite < 1; return; }
    if (!olc.ilk) olc.ilk = orta;
    if (kalite > dip) kalite = max(dip, kalite * (orta > 28 ? 0.7 : 0.8)); else { olc.bitti = true; if (olc.yaradi || !duzgun || orta < olc.ilk * 0.97) return; kalite = 1; }
    tuvalBoyu();
  }
  /** panoAlt: fiyat panosunun alt kenarı (px); game.js panoyu yazdıktan sonra çağırır. */
  function yerlestir(tuval, W, H, panoAlt, menu) {
    if (cv !== tuval) tuval.addEventListener('contextrestored', () => { arka = masa = null; tam = true; });
    cv = tuval; c = cv.getContext('2d');
    Object.assign(V, { menu: false }, olcu(W, H, menu), { w: W, h: H });
    tuvalBoyu();
    const { sw, sh } = V, genis = V.mod === 'genis';
    const ch = genis ? sikis(sh * 0.225, 104, 200) : sh < 290 ? 30 : sikis(sh * 0.17, 40, 120);
    const y0 = V.y0 = sh - ch;
    V.tk = genis ? ch / 150 : ch / 78;
    if (genis) {
      const L = V.L = 16 + sikis(sw * 0.27, 236, 340), k = sikis(y0 / 208, 1.6, 3.6);
      V.dk = y0 / 572; V.dx = 0;
      const kx = 434 * V.dk, x = L + (sw - L) * 0.385;
      V.yuva = [{ x, k }, { x: max(kx + 8, L + 62 * k * 0.58), k: k * 0.58 }, { x: max(kx - 74, L + 14), k: k * 0.5 }];
      V.kapi = { x: kx, k: k * 0.46 };
      V.tepsi = { x: x + 6, y: y0 + ch * 0.23, k: ch / 88 };
      V.zip = { x: L + 14 * ch / 66, y: sh + 5, k: ch / 66, ayna: false };
      V.kavanoz = { x: x + 122 * ch / 88 + 34, y: y0 + ch * 0.27, k: ch / 118 };
      V.makine = { x: sw - 58 * ch / 104 - 14, y: y0 + ch * 0.16, k: ch / 104 };
      V.para = { x: x - 96 * ch / 88, y: y0 + ch * 0.27, k: ch / 104 };
      V.sus = { balon: { x: 16 + 30 * ch / 150, y: y0 + ch * 0.2, k: ch / 200 }, plak: { x: 16 + 98 * ch / 150, y: y0 + ch * 0.27, k: ch / 168 }, kupa: { x: 16 + 172 * ch / 150, y: y0 + ch * 0.25, k: ch / 165 }, cicek: { x: V.kavanoz.x - 62 * ch / 118, y: y0 + ch * 0.2, k: ch / 160 }, lamba: { y: 62, k: 1 } };
      if (V.menu) {                                                  // takvim: müşteriler kartın iki yanında
        const m = max(1.1, min(k * 0.8, (sw - min(900, sw - 32)) / 2 / 124));
        V.yuva = [{ x: sw - 62 * m, k: m }, { x: 62 * m, k: m }, { x: -200, k: m }]; V.kapi = { x: 62 * m, k: m };
        V.zip.x = sw / 2 - 200; V.tepsi.x = sw / 2; V.kavanoz.x = sw / 2 + 190; V.makine.x = sw * 2;
      }
      V.balon = { x: x + 48 * k, alt: sh - (y0 - 50 * k), w: min(330, sw - (x + 48 * k) - 14), ust: 66 };
    } else {
      const yer = y0 - panoAlt - 4, k = sikis(yer / 108, 0.6, 3), x = max(52 * k, sw * 0.235);
      V.L = 0; V.dk = max(y0 / 560, 0.4); V.dx = sikis(434 * V.dk - sw * 0.1, 0, max(0, 1536 * V.dk - sw));
      V.yuva = [{ x, k }, { x: x - 44 * k, k: k * 0.62 }, { x: x - 60 * k, k: k * 0.5 }];
      V.kapi = { x: -50 * k, k: k * 0.6 };
      const q = sikis(ch / 62, 0.5, 1.7);
      V.tepsi = { x: max(x, 78 * q), y: y0 + ch * 0.36, k: q };
      V.zip = { x: sw - 46 * (ch + 40) / 74, y: sh + 4, k: (ch + 40) / 74, ayna: true };
      V.kavanoz = { x: V.tepsi.x + 122 * q, y: y0 + ch * 0.42, k: q * 0.8 };
      V.makine = null;
      V.para = { x: V.tepsi.x + 60 * q, y: y0 + ch * 0.62, k: q * 0.9 };
      const s0 = V.kavanoz.x + 38 * q, s1 = V.zip.x - 40 * V.zip.k, A = ['cicek', 'kupa', 'plak'].map((ad, i) => ({ ad, x: s0 + 24 * q + i * 52 * q })).filter((a) => a.x + 20 * q < s1);
      V.sus = { lamba: { y: panoAlt + 2, k: 0.62 } };
      for (const a of A) V.sus[a.ad] = { x: a.x, y: y0 + ch * 0.4, k: q * 0.6 };
      V.balon = { x: x + 46 * k, alt: V.h - y0 + (sh < 290 ? -14 : 4), w: min(420, sw - (x + 46 * k) - 8), ust: panoAlt + 14 };
    }
    for (const m of M) { const y = yuvaOf(m); m.x = m.hx = y.x; m.k = m.hk = y.k; }
    return V;
  }
  const yuvaOf = (m) => (m.yer < 0 ? { x: V.sw + 90 * V.yuva[0].k, k: V.yuva[0].k } : V.yuva[min(m.yer, 2)]);

  /* ── Müşteri sırası: nesneler kalıcıdır, yalnız yerleri değişir ── */
  function sira(L) {
    for (const m of M) if (m.yer >= 0 && !L.some((x) => x.id === m.id)) { m.yer = -1; m.cik = 0; }
    L.forEach((x, i) => {
      let m = M.find((y) => y.id === x.id);
      if (!m) { m = { id: x.id, tur: x.tur, poz: 'bekle', x: V.kapi.x, k: V.kapi.k, a: 0, bek: i * 0.16, faz: Math.random() * 6, pop: 9, yer: i }; M.push(m); if (DURGUN.matches) { const y = V.yuva[i]; m.x = y.x; m.k = y.k; } }
      m.yer = i;
    });
  }
  const on = () => M.find((m) => m.yer === 0);
  function poz(p, sure) { const m = on(); if (!m) return; m.poz = p; m.pop = 0; m.don = sure || 0; }

  /* ── Tepsi ── */
  function dizi(N) {                                                 // tepside N parçanın yeri: [x, y, ölçek]
    if (!N) return [];
    const sat = N <= 4 ? 1 : 2, L = [], o = N === 1 ? 1.12 : N === 2 ? 1 : N <= 4 ? 0.82 : N <= 6 ? 0.72 : N <= 8 ? 0.64 : 0.56;
    for (let s = 0; s < sat; s++) {
      const n = s ? floor(N / 2) : ceil(N / sat), ar = min(40 * o + 2, 104 / n);
      for (let i = 0; i < n; i++) L.push([(i - (n - 1) / 2) * ar, sat === 1 ? 4 : s ? 9 : -5, o]);
    }
    return L;
  }
  /** İki çeşit ürün varsa soldaki küme birinci, sağdaki ikinci çeşittir. */
  function ikili(a, b) {
    const N = a + b, o = N === 2 ? 1 : N === 3 ? 0.86 : 0.74, L = [];
    [a, b].forEach((n, g) => { for (let i = 0; i < n; i++) L.push([(g ? 1 : -1) * (N === 2 ? 24 : 31) + (i - (n - 1) / 2) * (n === 3 ? 20 : 25) * o, n === 1 ? 5 : i % 2 ? 9 : 1, o]); });
    return L;
  }
  /** L: [{ ad, n }]. Çok sayıda ürün varsa birkaçı çizilir, yanına ×n yazılır. */
  function tepsi(L, hizli) {
    const en = L.length > 1 ? 3 : 12, A = L.flatMap((x) => Array.from({ length: min(x.n, en) }, () => x.ad)), D = L.length === 2 ? ikili(min(L[0].n, en), min(L[1].n, en)) : dizi(A.length);
    T = A.map((ad, i) => ({ ad, x: D[i][0], y: D[i][1], o: D[i][2], t: hizli && T[i] ? 1 : hizli ? 0 : -i * 0.09 }));
    T.etiket = L.map((x) => (x.n > en ? '×' + x.n : ''));
    T.bol = L.map((x) => min(x.n, en));
    if (!hizli && L.length) zip('uzat');
  }
  const tepsiYer = (x) => ({ x: V.tepsi.x + x.x * V.tepsi.k, y: V.tepsi.y + x.y * V.tepsi.k });
  function ver() {                                                   // tepsidekiler müşteriye uçar
    const m = on(); if (!m) return;
    T.forEach((x, i) => { const y = tepsiYer(x); U.push({ ad: x.ad, x0: y.x, y0: y.y, x1: m.x, y1: V.y0 - 26 * m.k, t: -i * 0.05, s: 0.42, k0: V.tepsi.k * x.o, k1: V.tepsi.k * 0.5 }); });
    T = []; zip('uzat');
  }
  function paraVer(tabak) {
    const m = on(); if (!m) return;
    let i = 0;
    for (const p in tabak) for (let n = 0; n < min(3, tabak[p]); n++) U.push({ ad: 'para_' + p, yazi: p, x0: V.tepsi.x, y0: V.tepsi.y - 10, x1: m.x + (i % 3 - 1) * 14, y1: V.y0 - 20 * m.k, t: -(i++) * 0.06, s: 0.45, k0: V.tepsi.k, k1: V.tepsi.k * 0.8 });
    para = null;
  }
  function bahsis(kac, toplam) {
    const m = on(), k = V.kavanoz; if (!m) return;
    for (let i = 0; i < kac; i++) U.push({ ad: 'jeton', x0: m.x + 20, y0: V.y0 - 40 * m.k, x1: k.x, y1: k.y - 56 * k.k, t: -0.35 - i * 0.13, s: 0.55, k0: k.k * 0.9, k1: k.k * 0.7, son: () => { kavT = 0; doluluk = !toplam ? 0 : toplam < 60 ? 1 : toplam < 130 ? 2 : 3; if (api.jeton) api.jeton(); } });
  }
  function zip(ad) { Z = { ad, t: 0 }; }
  function sac(ad, x, y, n, g) {
    if (DURGUN.matches) n = min(n, 3);
    for (let i = 0; i < n; i++) P.push({ ad, x, y, vx: (Math.random() - 0.5) * g, vy: -Math.random() * g - g * 0.3, a: Math.random() * 6, va: (Math.random() - 0.5) * 6, t: 0, son: 0.8 + Math.random() * 0.5, k: 0.5 + Math.random() * 0.4 });
  }

  /* ── İlerlet ── */
  function ilerle(dt) {
    t += dt; Z.t += dt; kavT += dt;
    for (let i = 0; i < 5; i++) susT[i] += dt;
    const h = DURGUN.matches ? 1 : 1 - exp(-dt * 5.2);
    for (const m of M) {
      if (m.bek > 0) { m.bek -= dt; continue; }
      const y = yuvaOf(m); m.pop += dt;
      m.yuru = abs(y.x - m.x) > 5;
      if (m.yer < 0) { m.cik += dt; if (!DURGUN.matches) m.x += dt * V.sw * 0.62 * min(1, 0.3 + m.cik); m.a = max(0, m.a - dt * (m.cik > 0.35 ? 2.4 : 0)); }
      else { m.x += (y.x - m.x) * h; m.k += (y.k - m.k) * h; m.a = min(1, m.a + dt * 4); }
      if (m.don > 0 && (m.don -= dt) <= 0) { m.poz = 'bekle'; m.pop = 0; }
    }
    M = M.filter((m) => !(m.yer < 0 && m.a <= 0));
    for (const x of T) x.t = min(1, x.t + dt * 4.5);
    for (const u of U) { u.t += dt / u.s; if (u.t >= 1 && u.son) u.son(); }
    U = U.filter((u) => u.t < 1);
    for (const p of P) { p.t += dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; }
    P = P.filter((p) => p.t < p.son);
    if (V.makine && !DURGUN.matches && Math.random() < dt * 5) B.push({ x: V.makine.x + (Math.random() - 0.5) * 50 * V.makine.k, y: V.makine.y - 96 * V.makine.k, t: 0, r: 4 + Math.random() * 4 });
    for (const b of B) { b.t += dt; b.y -= 20 * dt; b.x += sin(t * 2 + b.r) * 8 * dt; }
    B = B.filter((b) => b.t < 1.6);
    if (sonra.length) sonra = sonra.filter((x) => (x.t -= dt) > 0 || (x.f(), false));
  }

  /* ── Çiz ──
     Her karede sahnenin parça listesi kurulur ve öncekiyle karşılaştırılır; yalnız değişen parçaların yeri yeniden boyanır.
     Duvar, tezgâh, makine, süsler durağandır: müşteri düşünürken yalnız nefes alan müşteriler, Zıp ve buhar boyanır (saniyede 30 kez yeter). */
  let L = [], once = new Map(), sonT = -1;
  /** Tezgâh ve duvar bir kez ekran boyunda çizilir, sonra piksel piksel kopyalanır. */
  function masaKur() {
    const r = GOR.resim('tezgah'), k = V.tk;
    if (!r) return;
    masa = document.createElement('canvas'); masa.width = cv.width; masa.height = ceil(190 * k * V.o);
    const m = masa.getContext('2d'); m.scale(V.o, V.o); m.imageSmoothingQuality = 'high';
    for (let x = -20 * k; x < V.sw; x += 1500 * k) m.drawImage(r, x, 0, 1536 * k, 190 * k);
    m.fillStyle = 'rgba(74,44,23,.10)'; m.fillRect(0, 6 * k, V.sw, 5 * k);
  }
  function arkaKur() {
    const r = GOR.resim('duvar'); if (!r) return;
    arka = document.createElement('canvas'); arka.width = cv.width; arka.height = round((V.y0 + 6) * V.o);
    const a = arka.getContext('2d'); a.imageSmoothingQuality = 'high'; a.scale(V.o, V.o);
    const k = V.dk, W = 1536 * k, top = V.mod === 'genis' ? 0 : V.y0 - 572 * k;
    a.fillStyle = '#fbe6cd'; a.fillRect(0, 0, V.sw, V.y0 + 6);
    a.drawImage(r, -V.dx, top, W, 620 * k);
    if (W - V.dx < V.sw) { a.save(); a.translate(2 * (W - V.dx), 0); a.scale(-1, 1); a.drawImage(r, -V.dx, top, W, 620 * k); a.restore(); }
  }
  /** Listeye parça: imza değişmedikçe yeri boyanmaz. kutu: [x0, y0, x1, y1] (css px). f çizerken yalnız yakaladığı değerleri kullanır. sakin: beklerken kıpırdayan. */
  const koy = (id, imza, kutu, f) => L.push({ id, imza, kutu, f, sakin: false });
  const sakin = (a) => { if (a && L.length) L[L.length - 1].sakin = true; };
  const q4 = (...S) => S.map((v) => round(v * V.o * 4)).join();         // çeyrek pikselden küçük kıpırtı görünmez
  const KARE = kok.OYUN_GORSEL['matematik-kafe'].kare;
  function parca(id, ad, x, y, k, a = {}, ek = '') {
    const p = GOR.olcu(ad); if (!p) return;
    if (!GOR.resim(KARE[ad][0])) ek += '?' + floor(t);                 // resmi inmemiş: inene kadar saniyede bir yeniden dene
    const ex = k * (a.ex || 1), ey = k * (a.ey || 1), r = Math.hypot(max(-p.x, p.x + p.w) * ex, max(-p.y, p.y + p.h) * ey), s = abs(sin(a.don || 0)) * r;
    const K = abs(a.don || 0) > 0.2 ? [-r, -r, r, r] : [(a.aynala ? -p.x - p.w : p.x) * ex - s, p.y * ey - s, (a.aynala ? -p.x : p.x + p.w) * ex + s, (p.y + p.h) * ey + s];
    koy(id, `${ad}${ek}|${q4(x, y, p.w * ex, p.h * ey, r * (a.don || 0))}|${round((a.alfa === undefined ? 1 : a.alfa) * 60)}`, [x + K[0], y + K[1], x + K[2], y + K[3]], () => GOR.ciz(c, ad, x, y, k, a));
  }
  function golge(id, x, y, rx, ry, a) { koy(id, q4(x, y, rx), [x - rx, y - ry, x + rx, y + ry], () => { c.fillStyle = `rgba(74,44,23,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * PI); c.fill(); }); }
  function yazi(s, x, y, b, renk, hat) { c.font = `700 ${b}px Fredoka, Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (hat) { c.lineJoin = 'round'; c.lineWidth = b * 0.26; c.strokeStyle = hat; c.strokeText(s, x, y); } c.fillStyle = renk; c.fillText(s, x, y); }
  const PARA_YAZI = { 1: [0, 0, 17], 5: [0, 0, 17], 10: [11, 1, 19], 20: [11, 1, 19], 50: [11, 1, 19], 100: [11, 1, 17] };
  function paraKoy(id, p, x, y, k) {
    const [dx, dy, b] = PARA_YAZI[p];
    parca(id, 'para_' + p, x, y, k);
    const son = L[L.length - 1], f = son.f; son.f = () => { if (f()) yazi(p, x + dx * k, y + dy * k, b * k, '#4a2c17'); };
  }
  function musteriKoy(m) {
    if (m.bek > 0) return;
    const d = DURGUN.matches, hop = m.yuru && !d ? abs(sin(t * 10 + m.faz)) * 6 * m.k : 0, sev = m.poz === 'mutlu' && m.yer === 0 && !d ? abs(sin(m.pop * 9)) * 7 * m.k * exp(-m.pop * 1.4) : 0;
    const n = d ? 0 : sin(t * 2.2 + m.faz) * 0.008, p = d ? 0 : 0.07 * exp(-m.pop * 9) * sin(m.pop * 26);
    parca('m' + m.id, `${m.tur}_${m.poz}`, m.x, V.y0 + 3 * m.k - hop - sev, m.k, { alfa: m.a, ex: 1 - n - p, ey: 1 + n + p, don: m.yuru && !d ? sin(t * 10 + m.faz) * 0.025 : 0 }, m.yer);
    sakin(!m.yuru && m.a === 1 && m.pop > 1);
  }
  function susKoy(i, ad) {
    const y = V.sus[ad]; if (!susler[i] || !y) return;
    const q = susT[i] < 1 && !DURGUN.matches ? 1 + 0.35 * exp(-susT[i] * 5) * sin(susT[i] * 16) : 1;
    golge('sg' + i, y.x, y.y, 22 * y.k, 6 * y.k, 0.22);
    parca('s' + i, 'sus_' + ad, y.x, y.y, y.k, { ex: q, ey: 2 - q, don: ad === 'balon' && !DURGUN.matches ? sin(t * 0.9) * 0.03 : 0 });
    sakin(q === 1);
  }
  /** Sahnenin o anki parçaları, arkadan öne. */
  function listeKur() {
    const d = DURGUN.matches;
    L = [];
    if (susler[1]) { const { y, k } = V.sus.lamba, a = d ? 1 : min(1, susT[1] * 2); for (let x = 96 * k; x < V.sw + 200 * k; x += 200 * k) parca('l' + round(x), 'sus_lamba', x, y, k, { alfa: a }); }
    for (const m of M.slice().sort((a, b) => (b.yer < 0 ? 0.5 : b.yer) - (a.yer < 0 ? 0.5 : a.yer))) musteriKoy(m);
    koy('masa', '', null, null);
    susKoy(3, 'balon');
    if (V.makine) {
      const { x, y, k } = V.makine;
      golge('mg', x, y, 54 * k, 9 * k, 0.25); parca('makine', 'makine', x, y, k);
      if (B.length) { const D = B.map((b) => [b.x, b.y, b.r * (0.7 + b.t), 0.5 * (1 - b.t / 1.6)]); koy('buhar', D.map((b) => q4(b[0], b[1], b[2])).join(), [min(...D.map((b) => b[0] - b[2])), min(...D.map((b) => b[1] - b[2])), max(...D.map((b) => b[0] + b[2])), max(...D.map((b) => b[1] + b[2]))], () => { for (const b of D) { c.fillStyle = `rgba(255,255,255,${b[3]})`; c.beginPath(); c.arc(b[0], b[1], b[2], 0, 7); c.fill(); } }); sakin(true); }
    }
    susKoy(2, 'plak'); susKoy(0, 'cicek'); susKoy(4, 'kupa');
    { const y = V.kavanoz, q = kavT < 0.6 && !d ? 0.07 * exp(-kavT * 6) * sin(kavT * 30) : 0; golge('kg', y.x, y.y, 28 * y.k, 7 * y.k, 0.22); parca('kavanoz', 'kavanoz_' + doluluk, y.x, y.y, y.k, { ex: 1 + q, ey: 1 - q }); }
    { const y = V.tepsi; golge('tg', y.x, y.y + 12 * y.k, 66 * y.k, 14 * y.k, 0.22); parca('tepsi', 'tepsi', y.x, y.y, y.k); }
    T.forEach((x, i) => { if (x.t <= 0) return; const y = tepsiYer(x), q = d ? 1 : x.t < 1 ? 1 - (1 - x.t) ** 3 : 1, o = V.tepsi.k * x.o * (BOY.m[x.ad] || 1); parca('t' + i, x.ad, y.x, y.y + (q - 1) * 26 * V.tepsi.k, o * (0.5 + 0.5 * q), { alfa: q }); });
    let bas = 0;
    (T.etiket || []).forEach((e, i) => { const n = T.bol[i], G = T.slice(bas, bas + n); bas += n; if (!e || !G.length || G[0].t < 1) return; const x = V.tepsi.x + (G[0].x + G[G.length - 1].x) / 2 * V.tepsi.k, y = V.tepsi.y + 15 * V.tepsi.k, b = max(13, 15 * V.tepsi.k); koy('e' + i, e + q4(x, y), [x - b * 2, y - b, x + b * 2, y + b], () => yazi(e, x, y, b, '#fff', '#4a2c17')); });
    if (para) paraKoy('para', para, V.para.x, V.para.y - 8 * V.para.k, V.para.k);
    { const y = V.zip, ad = Z.ad === 'sevinc' ? 'zip_sevinc_' + (d ? 1 : floor(Z.t * 7) % 3) : Z.ad === 'uzat' ? 'zip_uzat_' + (Z.t < 0.14 || Z.t > 0.5 ? 0 : 1) : Z.ad === 'dusun' ? 'zip_dusun' : 'zip_dur_' + (d ? 0 : floor(t * 1.6) % 2);
      parca('zip', ad, y.x, y.y - (Z.ad === 'sevinc' && !d ? abs(sin(Z.t * 9)) * 8 * y.k : 0), y.k, { aynala: y.ayna }); sakin(Z.ad === 'dur');
      if (Z.ad !== 'dur' && Z.t > (Z.ad === 'uzat' ? 0.65 : 1.3)) zip('dur'); }
    U.forEach((u, i) => {
      if (u.t < 0) return;
      const q = u.t * u.t * (3 - 2 * u.t), x = u.x0 + (u.x1 - u.x0) * q, y = u.y0 + (u.y1 - u.y0) * q - sin(q * PI) * 60, k = u.k0 + (u.k1 - u.k0) * q, r = 17 * k;
      if (u.yazi) paraKoy('u' + i, u.yazi, x, y, k); else if (u.ad === 'jeton') koy('u' + i, q4(x, y, r), [x - r, y - r, x + r, y + r], () => c.drawImage(JETON, x - r, y - r, 2 * r, 2 * r)); else parca('u' + i, u.ad, x, y + (u.ad.startsWith('para') ? 0 : 18 * k), k);
    });
    P.forEach((p, i) => parca('p' + i, p.ad, p.x, p.y, p.k, { don: p.a, alfa: min(1, (p.son - p.t) * 3) }));
  }
  /** Değişen parçaların eski ve yeni yerleri; kesişen kutular birleşir (tuval pikseli). */
  function kirliler(hepsi) {
    const W = cv.width, H = cv.height, R = [], simdi = new Map(), o = V.o;
    V.hareket = tam || hepsi || L.length !== once.size || L.some((x) => { const e = once.get(x.id); return !e || e.imza !== x.imza && !(x.sakin && e.sakin); });
    if (!V.hareket && t - sonT < 0.032 && t >= sonT) return R;
    sonT = t;
    const ekle = (k) => {
      let r = [max(0, floor(k[0] * o) - 2), max(0, floor(k[1] * o) - 2), min(W, ceil(k[2] * o) + 2), min(H, ceil(k[3] * o) + 2)];
      if (r[0] >= r[2] || r[1] >= r[3]) return;
      for (let i = 0; i < R.length; i++) { const x = R[i]; if (x[0] < r[2] && r[0] < x[2] && x[1] < r[3] && r[1] < x[3]) { r = [min(x[0], r[0]), min(x[1], r[1]), max(x[2], r[2]), max(x[3], r[3])]; R.splice(i, 1); i = -1; } }
      R.push(r);
    };
    L = L.map((x) => {
      const e = once.get(x.id), y = e && e.imza === x.imza ? e : x;    // değişmeyen parça önceki değerleriyle kalır: komşusu boyanınca dikiş olmaz
      if (y !== e && x.kutu) { if (e) ekle(e.kutu); ekle(x.kutu); }
      simdi.set(x.id, y); return y;
    });
    for (const [id, e] of once) if (!simdi.has(id) && e.kutu) ekle(e.kutu);
    once = simdi;
    return R;
  }
  function boya([x0, y0, x1, y1]) {
    const w = x1 - x0, o = V.o, my = round((V.y0 - 6 * V.tk) * o);
    const kopya = (r, dy) => { const a = max(y0, dy), b = min(y1, dy + r.height); if (b > a) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(r, x0, a - dy, w, b - a, x0, a, w, b - a); } };
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(x0, y0, w, y1 - y0); c.clip();
    c.clearRect(x0, y0, w, y1 - y0);
    if (arka) kopya(arka, 0); else { c.fillStyle = '#fbe6cd'; c.fillRect(x0, y0, w, y1 - y0); }
    for (const p of L) {
      if (!p.kutu) { if (masa) kopya(masa, my); continue; }
      const k = p.kutu; if (k[0] * o > x1 || k[2] * o < x0 || k[1] * o > y1 || k[3] * o < y0) continue;
      c.setTransform(o, 0, 0, o, 0, 0); c.imageSmoothingQuality = 'high'; p.f();
    }
    c.restore();
  }
  /** Değişen yerleri boyar; tuvalin ne kadarının boyandığını döner (0-1). hepsi: bütün sahneyi yeniden boya. */
  function ciz(hepsi) {
    if (!arka) arkaKur();
    if (!masa) masaKur();
    listeKur();
    let R = kirliler(hepsi);
    if (tam || hepsi) { R = [[0, 0, cv.width, cv.height]]; tam = !arka || !masa; }
    R.forEach(boya);
    return R.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) / (cv.width * cv.height);
  }

  const api = {
    GOR, V, TURLER, DURGUN, olcu, yerlestir, kaliteOlc, sira, poz, tepsi, ver, paraVer, bahsis, zip, sac, ilerle, ciz, on, dizi, PARA_YAZI,
    para: (p) => { para = p; },
    kavanoz: (n) => { doluluk = n; },
    sus: (L, yeni) => { susler = L.slice(); if (yeni >= 0) susT[yeni] = 0; },
    susYeri: (i) => { const y = V.sus[['cicek', 'lamba', 'plak', 'balon', 'kupa'][i]]; return y && y.x ? { x: y.x, y: y.y - 40 * y.k } : { x: V.sw / 2, y: V.sh * 0.5 }; },
    temizle: () => { M = []; T = []; U = []; P = []; para = null; doluluk = 0; Z = { ad: 'dur', t: 0 }; },
    durum: () => ({ musteri: M.map((m) => ({ tur: m.tur, yer: m.yer, poz: m.poz, x: m.x, k: m.k, id: m.id })), tepsi: T.length, ucan: U.length, para }),
    jeton: null,
  };
  kok.KafeSahne = api;
})(window);
