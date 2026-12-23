/* ============================================
   Kelime Canavarları — çizim: canavarlar (gövde + kol + yüz yaması), yumurta, odalar, bebek evi, parçacıklar
   --------------------------------------------
   Resimler Blender'dan gelir (tools/blender/oyunlar/kelime-canavarlari.py). Canavar kâğıt bebek gibi kurulur: gövde tek resim,
   iki kol omuzdan döner, açık ağız / gülen yüz gövdenin üstüne yama olarak gelir; nefes, zıplama, göz kırpma ölçekle yapılır.
   Resim inmezse aynı yere düz şekiller çizilir: oyun yine oynanır.
   Ölçü: 1 çizim birimi = 1 "çizim pikseli"; k ile çarpılır.
   ============================================ */
/* global OyunGorsel, Motor */
/* exported Ciz */
'use strict';

const SLUG = 'kelime-canavarlari';
const GORSEL = OyunGorsel.ac(SLUG, { once: [] });

const Ciz = (() => {
  const T = window.OYUN_GORSEL[SLUG].tek, yok = new Set(), inen = new Set();
  const RENK = { pati: '#38bdb1', lokma: '#ff8fb1', boyacik: '#9b6bf2', kalemcik: '#4c8df0', filiz: '#7cc24b', zipir: '#ffc02e', pamuk: '#ff9cc4', alaca: '#ffd0a0', yosun: '#7fce79', gofret: '#e79d45', gonca: '#ffd84f', fikir: '#a08bf0' };
  // omuz x, omuz y, ağız y, göz y (birim; kelime-canavarlari.py --parca '*' → capa.json) · boy: çizim pikseli
  const CAPA = {
    alaca_2: [3.3, 4.9, 6.41, 8.25], boyacik_0: [3.2, 2.2, 1.73, 3.05], boyacik_1: [3.55, 3.3, 3.68, 5.0], boyacik_2: [4.2, 4.4, 4.64, 6.1],
    fikir_2: [3.8, 7.2, 7.57, 9.05], filiz_0: [3.1, 2.3, 2.08, 3.4], filiz_1: [3.3, 3.5, 4.53, 5.85], filiz_2: [4.1, 4.9, 6.19, 7.65],
    gofret_2: [4.3, 5.3, 5.5, 7.25], gonca_2: [2.9, 4.3, 7.03, 8.35], kalemcik_0: [2.85, 2.2, 1.29, 2.95], kalemcik_1: [3.0, 3.6, 3.31, 5.05],
    kalemcik_2: [3.55, 4.8, 4.92, 6.85], lokma_0: [3.05, 1.65, 2.52, 3.7], lokma_1: [3.35, 3.25, 4.62, 5.8], lokma_2: [3.85, 4.4, 5.89, 7.2],
    pamuk_2: [3.85, 4.5, 5.5, 7.3], pati_0: [2.8, 2.1, 1.74, 3.4], pati_1: [2.7, 3.65, 4.59, 6.25], pati_2: [3.3, 4.9, 6.41, 8.25],
    yosun_2: [3.3, 4.9, 6.41, 8.25], zipir_0: [3.15, 3.1, 2.7, 4.0], zipir_1: [3.2, 5.5, 5.67, 7.0], zipir_2: [3.8, 7.2, 7.57, 9.05],
  };
  const BOY = [92, 124, 158], YUM_BOY = 72, GOKKUSAGI = ['#ff8a8a', '#ffbb63', '#ffe873', '#92e58c', '#7cc8ff', '#bba0ff'];

  function iste(ad) {
    if (!T[ad] || yok.has(ad)) return Promise.resolve();
    return GORSEL.yukle(ad).then(() => { inen.add(ad); }, () => { yok.add(ad); });
  }
  const hepsi = (L) => Promise.all(L.map(iste));
  /** Tek dosyalık parçayı dayanak noktasından çizer; ust: yalnız üstteki oran */
  function tek(c, ad, x, y, k, ust) {
    const r = GORSEL.resim(ad), t = T[ad];
    if (!r) { if (t) iste(ad); return false; }
    if (ust) c.drawImage(r, 0, 0, t[0], t[1] * ust, x - t[4] * k, y - t[5] * k, t[2] * k, t[3] * k * ust);
    else c.drawImage(r, x - t[4] * k, y - t[5] * k, t[2] * k, t[3] * k);
    return true;
  }
  const parcalar = (ad) => [ad, ad + '_ac', ad + '_mutlu', ad + '_kol'];
  const yumurtaParca = (tur) => ['yum_' + tur, `yum_${tur}_uyu`, `yum_${tur}_ac`, `yum_${tur}_mutlu`, `yum_${tur}_ust`, `yum_${tur}_alt`];

  function golge(c, x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(70,40,60,${a})`); g.addColorStop(0.6, `rgba(70,40,60,${a * 0.55})`); g.addColorStop(1, 'rgba(70,40,60,0)');
    c.save(); c.translate(0, y * 0.72); c.scale(1, 0.28); c.translate(0, 0);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  }

  function yedek(c, tur, boy, k, d) {                             // resim yoksa: gülümseyen renkli top
    const r = boy * 0.42 * k;
    c.fillStyle = RENK[tur] || '#9b6bf2'; c.beginPath(); c.ellipse(0, -r, r, r, 0, 0, 7); c.fill();
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s * r * 0.36, -r * 1.15, r * 0.25, 0, 7); c.fill();
      c.fillStyle = '#2b1b33'; c.beginPath(); c.arc(s * r * 0.36, -r * 1.15, r * 0.14, 0, 7); c.fill();
    }
    c.strokeStyle = '#2b1b33'; c.lineWidth = Math.max(2, r * 0.06); c.beginPath();
    if (d.yuz === 'ac') c.arc(0, -r * 0.62, r * 0.16, 0, 7); else c.arc(0, -r * 0.75, r * 0.22, 0.4, 2.74);
    c.stroke();
  }

  /** d: { zip, don, ex, ey, yuz: 'ac'|'mutlu'|null, kirp, kol: [sol, sağ] açı (0 sarkık, + dışa) } */
  function canavar(c, tur, e, x, y, k, d) {
    const ad = `${tur}_${e}`, q = CAPA[ad] || [3, 4, 4, 6], z = d.zip || 0;
    if (!d.golgesiz) golge(c, x, y, BOY[e] * 0.46 * k * (1 - Math.min(0.4, z / 160)), 0.34);
    c.save();
    c.translate(x, y - z * k); if (d.don) c.rotate(d.don);
    c.scale(d.ex || 1, d.ey || 1);
    if (tek(c, ad, 0, 0, k)) {
      if (d.yuz) tek(c, ad + '_' + d.yuz, 0, 0, k);
      else if (d.kirp) tek(c, ad + '_mutlu', 0, 0, k, 0.60);      // yalnız göz bölümü
      const kol = d.kol || [0.35, 0.35];
      for (const s of [-1, 1]) {
        c.save(); c.translate(s * q[0] * 10 * k, -q[1] * 9.9 * k); c.scale(-s, 1); c.rotate(kol[s < 0 ? 0 : 1]);
        tek(c, ad + '_kol', 0, 0, k); c.restore();
      }
    } else if (yok.has(ad)) yedek(c, tur, BOY[e], k, d);
    c.restore();
  }

  /** Albüm, davet ve gösterge için kollu portre (kare canvas); çizim inince kendiliğinden dolar */
  function portre(ad, boy, isim) {
    const c = document.createElement('canvas'), n = Math.round(boy * Math.min(2, window.devicePixelRatio || 1)), i = ad.lastIndexOf('_'), e = Number(ad.slice(i + 1));
    c.width = c.height = n;
    if (isim) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', isim); } else c.setAttribute('aria-hidden', 'true');
    hepsi([ad, ad + '_kol']).then(() => canavar(c.getContext('2d'), ad.slice(0, i), e, n / 2, n * 0.97, n / [118, 142, 172][e], { golgesiz: true }));
    return c;
  }

  // çatlak: yumurtanın üst yarısında, ortadan iki yana uzayan kırık çizgi (yumurta birimi; [sağ kol], [sol kol])
  const CATLAK = [[[1, 55], [4.5, 50.5], [8, 55.5], [11.5, 49.5], [15, 53], [18.5, 48]], [[1, 55], [-2.5, 58.5], [-6, 51.5], [-10, 56], [-13.5, 49.5], [-17.5, 52]]];
  function yumurta(c, tur, x, y, k, d) {
    const ad = 'yum_' + tur, z = d.zip || 0;
    if (!d.golgesiz) golge(c, x, y, 34 * k * (1 - Math.min(0.4, z / 160)), 0.36);
    c.save();
    c.translate(x, y - z * k); if (d.don) c.rotate(d.don);
    c.scale(d.ex || 1, d.ey || 1);
    if (tek(c, ad, 0, 0, k)) {
      const yuz = d.yuz || (d.kirp ? 'uyu' : null);
      if (yuz) tek(c, `${ad}_${yuz}`, 0, 0, k);
      if (d.catlak > 0) {                                         // büyüdükçe uzayan çatlak
        const n = Math.min(6, Math.round(2 + d.catlak * 4));
        for (const [w, r] of [[3.0, 'rgba(84,48,44,.80)'], [1.2, 'rgba(255,250,235,.95)']]) {
          c.strokeStyle = r; c.lineWidth = w * k; c.lineCap = c.lineJoin = 'round'; c.beginPath();
          for (const kol of CATLAK) kol.slice(0, n).forEach((p, i) => { if (i) c.lineTo(p[0] * k, -p[1] * k); else c.moveTo(p[0] * k, -p[1] * k); });
          c.stroke();
        }
      }
    } else if (yok.has(ad)) yedek(c, tur, YUM_BOY, k, d);
    c.restore();
  }

  // ---------------------------------------------------------------- odalar
  const ODA_YUK = 320, ODA_AY = 310;
  // [parça, x (oda ortasından), y (ön döşemeden yukarı), ölçek, hangi evrede gelir]
  const ESYA = {
    animals: [['bloklar', 118, 34, 0.62, 1], ['ayicik', -128, 40, 0.80, 2]],
    food: [['vazo', 132, 36, 0.95, 1], ['balon', -134, 30, 0.88, 2]],
    colors: [['lamba', -132, 36, 0.62, 1], ['kalemlik', 152, 22, 0.48, 2]],
    school: [['kitap', 128, 34, 0.78, 1], ['kure', -132, 36, 0.80, 2]],
    nature: [['cali', -128, 36, 0.72, 1], ['mantar', 122, 24, 0.62, 2]],
    body: [['top', -122, 48, 0.95, 1], ['roket', 130, 34, 0.78, 2]],
  };
  const odaParca = (kat, e) => (kat === 'cati' ? ['oda_cati', 'esya_isik'] : ['oda_' + kat, ...ESYA[kat].filter((x) => x[4] <= e).map((x) => 'esya_' + x[0]), ...(e >= 3 ? ['esya_isik'] : [])]);

  /** Oda resmi: (cx, alt) ön döşemenin orta alt noktası; esyaX: geniş ekranda soldaki ve sağdaki eşyanın ekrandaki yeri (canavarın iki yanı) */
  function oda(c, kat, e, cx, alt, k, t, zemin, esyaX) {
    const y = alt - (ODA_YUK - ODA_AY) * k;
    if (!tek(c, 'oda_' + kat, cx, y, k)) {
      c.fillStyle = { animals: '#cdefe0', food: '#ffe9b8', colors: '#ffd6e0', school: '#cfe6ff', nature: '#ddf0c2', body: '#e4dbff', cati: '#f6cfe6' }[kat];
      c.fillRect(cx - 300 * k, alt - 320 * k, 600 * k, 320 * k); c.fillStyle = '#e2b07f'; c.fillRect(cx - 300 * k, alt - 66 * k, 600 * k, 66 * k);
    }
    if (zemin > alt) {                                            // döşeme ekranın altına kadar sürer: resmin son satırı uzar
      const r = GORSEL.resim('oda_' + kat), R = T['oda_' + kat];
      if (r && R) c.drawImage(r, 0, R[1] - 2, R[0], 1, cx - R[4] * k, alt - 1, R[2] * k, zemin - alt + 1);
      else { c.fillStyle = '#d79a66'; c.fillRect(0, alt - 1, 9999, zemin - alt + 1); }
    }
    for (const [ad, x, yy, o, ev] of ESYA[kat] || []) {
      if (e < ev) continue;
      const X = esyaX ? esyaX[x < 0 ? 0 : 1] : cx + x * k;
      golge(c, X, y - yy * k, 34 * o * k, 0.30);
      tek(c, 'esya_' + ad, X, y - yy * k + (ad === 'top' ? -22 * o * k : 0), o * k);
    }
    if (e >= 3 || kat === 'cati') {                               // ışık süsü: büyük canavarın odası parıldar
      const isik = 0.5 + 0.5 * Math.sin(t * 2.2), tel = Math.max(alt - 300 * k, 8 * k);     // geniş ekranda odanın tepesi görünmez: tel ekranın üst kenarına asılır
      for (const s of [-1, 1]) {
        tek(c, 'esya_isik', cx + s * 98 * k, tel, k);
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) {
          const X = cx + (s * 98 - 82 + 41 * i) * k, Y = tel + [26, 38, 43, 38, 26][i] * k, g = c.createRadialGradient(X, Y, 0, X, Y, 20 * k);
          g.addColorStop(0, `rgba(255,214,120,${0.20 + 0.22 * ((i + (s > 0 ? 1 : 0)) % 2 ? isik : 1 - isik)})`); g.addColorStop(1, 'rgba(255,214,120,0)');
          c.fillStyle = g; c.fillRect(X - 20 * k, Y - 20 * k, 40 * k, 40 * k);
        }
        c.restore();
      }
    }
  }

  // ---------------------------------------------------------------- ev ve gece göğü
  const EV = { yatay: { ad: 'ev_yatay', su: 3, ka: 2, og: 300, oy: 190, w: 1080, h: 680 }, dik: { ad: 'ev_dik', su: 2, ka: 3, og: 300, oy: 264, w: 740, h: 1090 } };
  const KALIN = 15, ALT = 36;
  /** Evin ekrandaki yeri: { k, cx, taban, oda: [{x,y,w,h}] (Motor.KATLAR sırası), cati: {…} } */
  function evYer(W, H, ust, alt) {
    const E = W / H > 0.95 ? EV.yatay : EV.dik, k = Math.min((W - 8) / E.w, (H - ust - alt) / E.h), bos = H - ust - alt - E.h * k;
    const taban = H - alt - bos * 0.45 - ALT * k, cx = W / 2, g = E.su * E.og + (E.su + 1) * KALIN, yk = E.ka * E.oy + (E.ka + 1) * KALIN, O = [];
    for (let i = 0; i < 6; i++) {
      const s = i % E.su, r = Math.floor(i / E.su);
      O.push({ x: cx + (-g / 2 + KALIN + s * (E.og + KALIN)) * k, y: taban - (yk - KALIN - r * (E.oy + KALIN)) * k, w: E.og * k, h: E.oy * k });
    }
    return { E, k, cx, taban, oda: O, cati: { x: cx - 110 * k, y: taban - (yk + 154) * k, w: 220 * k, h: 150 * k }, sol: cx - E.w / 2 * k, sag: cx + E.w / 2 * k };
  }

  const YILDIZ = Array.from({ length: 70 }, (_, i) => { const s = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; return [s(1), s(2) * 0.8, 0.6 + s(3) * 1.5, s(4) * 6.3]; });
  function gece(c, W, H, t, taban) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3f4a9c'); g.addColorStop(0.55, '#7d74c4'); g.addColorStop(1, '#c79ad0');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff6d8';
    for (const [x, y, r, f] of YILDIZ) { c.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(t * 0.8 + f)); c.beginPath(); c.arc(x * W, y * H, r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    const o = Math.max(0.55, Math.min(1.1, W / 1100)), ax = W * 0.92, ay = Math.max(58, H * 0.15);
    const h = c.createRadialGradient(ax, ay, 20 * o, ax, ay, 110 * o); h.addColorStop(0, 'rgba(255,240,190,.45)'); h.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = h; c.fillRect(ax - 110 * o, ay - 110 * o, 220 * o, 220 * o);
    tek(c, 'ay', ax, ay, 0.85 * o);
    c.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) tek(c, 'bulut_' + (i % 2), ((i * 0.31 + t * 0.004 * (1 + i % 2)) % 1.2 - 0.1) * W, H * [0.13, 0.27, 0.42, 0.20][i], [1.3, 1.5, 1.2, 1.0][i] * o);
    c.globalAlpha = 1;
    for (const [y, r1, r2, f, b] of [[-46, '#6a72b4', '#6f86b0', 0.6, 26], [-14, '#4d8a86', '#579c78', 2.1, 16], [16, '#4f9f6c', '#3f8a5e', 4.0, 8]]) {   // tepeler ve çimen
      const Y = taban + y, G2 = c.createLinearGradient(0, Y - b, 0, H); G2.addColorStop(0, r1); G2.addColorStop(1, r2);
      c.fillStyle = G2; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, Y - b * Math.sin(x / (170 + 40 * f) + f) - b * 0.4 * Math.sin(x / 90 + f * 2));
      c.lineTo(W, H); c.closePath(); c.fill();
    }
  }

  // ---------------------------------------------------------------- vücut resimleri: Zıp'ın yakınlaştırılmış parçası + parlayan halka
  // [resim, kırpma ortası x, y, kenar, halka x, y, rx, ry] — özgün resmin pikseli (vucut_zip 528, v_zip_vur 330 geniş)
  const HALKA = {
    head: ['vucut_zip', 270, 262, 300, 266, 268, 104, 88], eye: ['vucut_zip', 285, 282, 170, 252, 272, 27, 34], ear: ['vucut_zip', 290, 225, 210, 314, 190, 36, 50],
    nose: ['vucut_zip', 290, 300, 150, 292, 289, 21, 17], mouth: ['vucut_zip', 290, 300, 150, 291, 318, 25, 22], hand: ['vucut_zip', 335, 360, 200, 374, 375, 29, 29],
    arm: ['vucut_zip', 320, 372, 210, 339, 370, 36, 26], foot: ['vucut_zip', 262, 430, 210, 240, 471, 36, 24],
    leg: ['v_zip_vur', 207, 162, 236, 264, 194, 60, 36], tail: ['zip_salla_0', 130, 164, 184, 171, 156, 31, 84],
  };
  const TABAN = { vucut_zip: 528, v_zip_vur: 330, zip_salla_0: 288 };
  /** Zıp'ın halkalı yakın resmi; dönen tuvalin hazir sözü resim çizilince true, inmezse false verir */
  function vucut(ad, boy) {
    const c = document.createElement('canvas'), o = Math.min(2, window.devicePixelRatio || 1), n = Math.round(boy * o), h = HALKA[ad], g = c.getContext('2d');
    c.width = c.height = n;
    c.hazir = iste(h[0]).then(() => {
      const r = GORSEL.resim(h[0]);
      if (!r) return false;
      const s = n / h[3], b = r.naturalWidth / TABAN[h[0]], x0 = h[1] - h[3] / 2, y0 = h[2] - h[3] / 2;
      const halka = () => { g.beginPath(); g.ellipse((h[4] - x0) * s, (h[5] - y0) * s, h[6] * s, h[7] * s, 0, 0, 7); };
      const resim = () => g.drawImage(r, 0, 0, r.naturalWidth, r.naturalHeight, -x0 * s, -y0 * s, r.naturalWidth / b * s, r.naturalHeight / b * s);
      g.globalAlpha = 0.42; resim(); g.globalAlpha = 1;
      g.save(); halka(); g.clip(); g.fillStyle = '#fff'; g.fill(); resim(); g.restore();
      g.lineWidth = n * 0.055; g.strokeStyle = '#fff'; halka(); g.stroke();
      g.lineWidth = n * 0.034; g.strokeStyle = '#ff4f86'; halka(); g.stroke();
      return true;
    });
    return c;
  }

  // ---------------------------------------------------------------- parçacıklar
  const P = [];
  function kalpYolu(c, r) { c.beginPath(); c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.4); c.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.9); }
  function yildizYolu(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 5, q = i % 2 ? r * 0.48 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); }
  function sac(tip, x, y, n, a) {
    a = a || {};
    for (let i = 0; i < n && P.length < 220; i++) {
      const ac = a.yon === undefined ? Math.random() * 6.28 : a.yon + (Math.random() - 0.5) * (a.genis || 1.2), h = (a.hiz || 160) * (0.5 + Math.random() * 0.8);
      P.push({ tip, x: x + (Math.random() - 0.5) * (a.yay || 10), y: y + (Math.random() - 0.5) * (a.yay || 10) * 0.6, vx: Math.cos(ac) * h, vy: Math.sin(ac) * h, g: a.g === undefined ? 420 : a.g, t: 0, omur: (a.omur || 0.9) * (0.7 + Math.random() * 0.6), r: (a.boy || 7) * (0.6 + Math.random() * 0.7), don: Math.random() * 6.3, vd: (Math.random() - 0.5) * 9, renk: (a.renk || GOKKUSAGI)[Math.floor(Math.random() * (a.renk || GOKKUSAGI).length)] });
    }
  }
  function parcacik(c, dt) {
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.t += dt; if (p.t > p.omur) { P.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 1 - 0.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.don += p.vd * dt;
      c.save(); c.globalAlpha = Math.min(1, (p.omur - p.t) / (p.omur * 0.35)); c.translate(p.x, p.y); c.fillStyle = p.renk;
      if (p.tip === 'kalp') { c.rotate(Math.sin(p.don) * 0.3); kalpYolu(c, p.r); c.fill(); }
      else if (p.tip === 'yildiz') { c.rotate(p.don); yildizYolu(c, p.r); c.fill(); }
      else if (p.tip === 'konfeti') { c.rotate(p.don); c.scale(1, Math.cos(p.don * 1.7)); c.fillRect(-p.r * 0.5, -p.r * 0.9, p.r, p.r * 1.8); }
      else { c.beginPath(); c.arc(0, 0, p.r * 0.6, 0, 7); c.fill(); }
      c.restore();
    }
  }
  function isinlar(c, x, y, r, t, a) {
    c.save(); c.translate(x, y); c.rotate(t * 0.35); c.globalAlpha = a;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,240,170,0)');
    c.fillStyle = g;
    for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * Math.PI / 6, i * Math.PI / 6 + 0.27); c.closePath(); c.fill(); }
    c.restore();
  }

  return { T, CAPA, BOY, YUM_BOY, RENK, GOKKUSAGI, ESYA, HALKA, iste, hepsi, tek, parcalar, portre, yumurtaParca, odaParca, canavar, yumurta, oda, evYer, gece, vucut, golge, sac, parcacik, isinlar, P, yok, inen, ODA_YUK, ODA_AY, KATLAR: Motor.KATLAR };
})();
