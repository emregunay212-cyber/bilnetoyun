/* ============================================
   Kesir 2048 — çizim: yerleşim, dilim kesme, tezgâh canlandırması, dükkân sahnesi (window.KesirCizim)
   --------------------------------------------
   Pizza tepeden BÜTÜN bir resimdir; dilim burada kesilir (açı = değer × 15°), bu yüzden 1/4 tam çeyrektir.
   Yön: 1/2 ve küçükler saat 12'den saat yönünde, büyükler saat 6'da biter; sol alt köşe boş kalır, kesir hep orada yazar.
   Kural durumu motordadır; burada yalnız son hamlenin görüntüsü (V.an) ve uçan parçalar tutulur: hızlı oynanınca görüntü atlar, kural atlamaz.
   Resim inmezse aynı yerleşim düz şekillerle çizilir; başarısız resim en çok 3 kez istenir.
   ============================================ */
/* global OyunGorsel, KesirMotor */
(function () {
  'use strict';
  const M = KesirMotor, T = M.TAM, PI2 = Math.PI * 2, OYUN = 'kesir-2048', kis = EduKit.clamp;
  const RENK = { 3: '#5b8fa8', 4: '#8a6ba8', 6: '#7c8b3b', 8: '#c98f12', 12: '#c4603a', 16: '#a8456a' }, RENK_OBUR = '#6b5b4b';
  const YAZI = '#3e2417', KREM = '#fff8ec';
  const SURE = { kay: 0.12, don: 0.17, gel: 0.16, uc: 0.42 };
  const MUSTERI = ['civciv_0', 'kuzu_0', 'fil_0', 'kopek_0', 'koala_0', 'tavsan_1'];
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
  const giris = (u) => { u = kis(u, 0, 1); return u * u * (3 - 2 * u); };
  const kabar = (u) => { u = kis(u, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };

  /* ── resimler ── */
  const TABLO = (window.OYUN_GORSEL || {})[OYUN] || { kare: {}, sayfalar: [], tek: {} };
  const ONCE = ['dukkan', 'sahne', 'zip'].filter((s) => TABLO.sayfalar.includes(s) || TABLO.tek[s]);
  const GORSEL = TABLO.surum ? OyunGorsel.ac(OYUN, { once: ONCE }) : null;
  let surum = 0;                                                    // yeni resim inince saklanan çizimler tazelenir
  function indir(ad, kez) {
    GORSEL.yukle(ad).then(() => { surum++; depo.clear(); V.zemin = null; }, () => { if (kez < 3) setTimeout(() => indir(ad, kez + 1), 4000); });
  }
  const var_ = (ad) => { const p = TABLO.kare[ad]; return !!(p && GORSEL && GORSEL.resim(p[0])); };
  const tekResim = (ad) => (GORSEL && TABLO.tek[ad] ? GORSEL.resim(ad) : null);
  const koy = (c, ad, x, y, k, a) => var_(ad) && GORSEL.ciz(c, ad, x, y, k, a);

  /* ── yerleşim ── */
  const V = { w: 0, h: 0, dpr: 1, bicim: 'genis', B: 0, bx: 0, by: 0, hs: 0, n: 4, zemin: null, an: null, ucan: [], toz: [], kagit: [], imlec: -1, vurgu: -1, el: null, yanlis: null, t: 0, musteri: [], zip: { hal: 'dur', t: 0 }, isik: 0, vitrin: 0 };
  function yerlesim(w, h, n, menu) {
    const genisB = Math.min(h - (h < 560 ? 74 : 82), 1080, w - 430), dikB = Math.min(w - 12, h - (h < 560 ? 110 : 118) - Math.max(112, h * 0.22), 900), yatikB = Math.min(h - 12, w - 306);
    const yatik = h <= 430 && w > h && yatikB > dikB, dik = !yatik && (w < h * 1.05 || genisB < dikB);
    const ince = yatik && (menu ? w < 720 || h < 292 : w - yatikB < 424);      // ince: tezgâhın yanında dar yer kalan yatık telefon (menüde: dar ya da çok alçak ekran)
    const alcak = yatik && h < 262;      // tarayıcı çubuğu açık küçük telefon: balon kısalır, dar yanda "Sonra" yazısı gizlenir
    V.ince = ince; V.alcak = alcak; V.w = w; V.h = h; V.n = n; V.bicim = yatik ? 'yatik' : dik ? 'dik' : 'genis';
    let B, S = {};
    if (yatik) {
      B = yatikB;
      const yan = (w - B) / 2;
      V.by = (h - B) / 2;
      S = ince ? { sol: [0, alcak ? 52 : 93, yan - 4, h], sag: [w - yan + 4, 102, w, h], serit: [5, h - 60, yan - 12, 55], ust: 52 } : { sol: [0, 52, yan - 6, h], sag: [w - yan + 6, 52, w, h], serit: [8, h - 60, yan - 20, 55], ust: 52 };
      S.dar = false;
    } else if (dik) {
      const ser = h < 560 ? 40 : 48, ust = 52;
      B = dikB;
      const sah = h - ust - ser - B - 18;
      V.by = h - B - 6;
      S = { sol: [0, ust, w * 0.5, ust + sah], sag: [w * 0.5, ust, w, ust + sah], serit: [6, V.by - ser - 6, w - 12, ser], ust };
      S.dar = sah < 172;
      if (menu) { const y0 = Math.max(ust, h - Math.min(w * 0.72, h * 0.42)); S.sol = [0, y0, w * 0.46, h]; S.sag = [w * 0.42, y0, w, h]; S.dar = false; }
    } else {
      const ser = h < 560 ? 48 : 56;
      B = genisB;
      const bos = h - ser - 26 - B;
      V.by = ser + 16 + bos / 2;
      const yan = menu ? Math.max(200, (w - 616) / 2) : (w - B) / 2, en = Math.max(460, h * 0.5);
      S = { sol: [Math.max(0, yan - en), 64, yan - 8, h], sag: [w - yan + 8, 64, Math.min(w, w - yan + en), h], ust: 64 };
      const kis_ = menu ? 0 : Math.max(0, 226 - yan);                  // dar tablette üst düğmeler şeridin hizasındadır: şerit iki yandan eşit kısalır
      S.serit = [yan + kis_, V.by - ser - 8, B - 2 * kis_, ser];
      S.dar = false;
    }
    B = Math.floor(B);
    V.B = B; V.bx = Math.round((w - B) / 2); V.S = S;
    V.cer = kis(B * 0.075, 22, 60);
    V.pay = V.cer * 0.48;
    V.hs = (B - 2 * V.pay) / n;
    // sahne: solda banko ve müşteri, sağda fırın ve Zıp
    const [x0, y0, x1, y1] = S.sol, sw = x1 - x0, sh = y1 - y0;
    if (S.dar) {
      const k = kis(sh / 100, 0.8, 1.6);
      V.mus = { k, x: 8 + 37 * k, y: y1 - 14 * k, sira: null, paket: null };
      V.banko = { k: (74 * k + 26) / 250, x: 8 + 37 * k, y: y1 - 18 * k };
      S.balon = [14 + 74 * k, y0 + 2, Math.min(w * 0.62, 14 + 74 * k + 124) - 14 - 74 * k, sh - 6];
    } else {
      const altPay = yatik ? 66 : dik ? 4 : Math.max(16, h * 0.035), bk = Math.min((sw - 4) / 250, Math.max(1.75, h / 560)), ay = y1 - altPay;
      const by = ay - (ince || alcak ? 9 : yatik ? 20 : dik ? Math.min(66 * bk, sh * 0.20) : 92 * bk), k = kis(Math.min(sw / 132, ince && !alcak ? (by - y0 - 69) / 51 : (by - y0 - (yatik || dik ? 78 : 120)) / 56), 0.7, 4), ox = dik ? 0.55 : 0.52;
      V.mus = { k, x: x0 + sw * ox, y: by + 7 * k, sira: [x0 + sw * 0.17, by + 5 * k, k * 0.70], paket: [x0 + sw * 0.86, by + 7 * k, k * 0.86] };
      V.banko = { k: bk, x: x0 + sw / 2, y: by };
      const bustu = V.mus.y - 58 * k - 12;
      S.balon = [x0 + sw * (ox + (dik ? 0.06 : 0) - 0.34), Math.max(y0, bustu - (yatik || dik ? 104 : 178)), sw * 0.68, 0];
      S.balon[3] = bustu - S.balon[1];
    }
    const [fx0, fy0, fx1, fy1] = S.sag, fw = fx1 - fx0, fh = fy1 - fy0, fAlt = yatik ? 8 : dik ? 4 : Math.max(16, h * 0.035);
    const fk = Math.min(fw * (S.dar ? 0.72 : 0.94) / 300, (fh - fAlt) / (dik || yatik ? 246 : 262), Math.max(2.1, h / 480));
    V.fir = { k: fk, x: fx1 - (S.dar ? 4 : fw * 0.03) - 150 * fk, y: fy1 - fAlt };
    V.zip.k = fk * 2.55; V.zip.x = V.fir.x - 48 * V.zip.k; V.zip.y = V.fir.y + 4 * fk;
    if (S.dar) S.balon[2] = Math.min(S.balon[2], V.zip.x - 34 * V.zip.k - 6 - S.balon[0]);
    V.zemin = null; V.an = null; V.ucan = [];
    depo.clear();
    return V;
  }
  const merkez = (i) => [V.bx + V.pay + (i % V.n + 0.5) * V.hs, V.by + V.pay + (Math.floor(i / V.n) + 0.5) * V.hs];
  function hucre(x, y) {
    const c = Math.floor((x - V.bx - V.pay) / V.hs), r = Math.floor((y - V.by - V.pay) / V.hs);
    return c < 0 || r < 0 || c >= V.n || r >= V.n ? -1 : r * V.n + c;
  }

  /* ── dilim ── */
  const depo = new Map();
  const bas = (v) => (v <= T / 2 ? 0 : 180 - v * 15);               // derece, saat 12'den saat yönünde
  const rad = (d) => (d - 90) * Math.PI / 180;
  function tuval(anahtar, w, h, ciz) {
    let c = depo.get(anahtar);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(w * V.dpr); c.height = Math.ceil(h * V.dpr);
      const x = c.getContext('2d');
      x.scale(V.dpr, V.dpr);
      ciz(x);
      if (depo.size > 400) depo.clear();
      depo.set(anahtar, c);
    }
    return c;
  }
  function pizza(c, R, tur) {
    if (koy(c, 'pizza_' + tur, 0, 0, R / 77.6)) return;
    const mantar = tur === 'mantar';
    c.fillStyle = '#d9914a'; c.beginPath(); c.arc(0, 0, R, 0, PI2); c.fill();
    c.fillStyle = mantar ? '#ffe7a8' : '#ffd056'; c.beginPath(); c.arc(0, 0, R * 0.8, 0, PI2); c.fill();
    c.fillStyle = mantar ? '#b98a5e' : '#d2321f';
    for (let i = 0, n = mantar ? 6 : 8; i < n; i++) { const a = PI2 * (i + 0.5) / n; c.beginPath(); c.arc(R * 0.55 * Math.cos(a), R * 0.55 * Math.sin(a), R * 0.11, 0, PI2); c.fill(); }
  }
  /** Dilim: payda sayısınca parçaya kesilir, parçalar birbirinden incecik ayrılır; alan değişmez. (0,0) pizzanın ortası. */
  function dilimKes(c, R, v, payda, tur) {
    const n = v * payda / T, ad = 360 / payda, b0 = v === T ? 0 : bas(v), bosluk = Math.max(1.4, R * 0.032), it = n > 1 && ad < 180 ? bosluk / (2 * Math.sin(ad * Math.PI / 360)) : n > 1 ? bosluk / 2 : 0;
    const kalin = Math.max(1.2, R * 0.03);
    for (let i = 0; i < n; i++) {
      const a0 = rad(b0 + i * ad), a1 = rad(b0 + (i + 1) * ad), am = (a0 + a1) / 2;
      c.save();
      if (payda > 1) c.translate(it * Math.cos(am), it * Math.sin(am));
      c.beginPath();
      if (payda > 1) { c.moveTo(0, 0); c.arc(0, 0, R * 1.03, a0, a1); c.closePath(); } else c.arc(0, 0, R * 1.03, 0, PI2);
      c.clip();
      pizza(c, R, tur);
      if (payda > 1) {                                             // kesik yüz: hamur rengi çizgi, içine ince gölge
        c.lineJoin = 'round';
        c.beginPath(); c.moveTo(R * 0.985 * Math.cos(a0), R * 0.985 * Math.sin(a0)); c.lineTo(0, 0); c.lineTo(R * 0.985 * Math.cos(a1), R * 0.985 * Math.sin(a1));
        c.strokeStyle = 'rgba(120,58,20,.38)'; c.lineWidth = kalin * 4.4; c.stroke();
        c.strokeStyle = '#ffdda0'; c.lineWidth = kalin * 2.4; c.stroke();
      }
      c.restore();
    }
  }
  const dilimTuval = (v, payda, tur, R) => tuval(`d${v}/${payda}/${tur}/${Math.round(R * 4)}`, R * 2.3, R * 2.3, (c) => { c.translate(R * 1.15, R * 1.15); dilimKes(c, R, v, payda, tur); });
  /** boş kalan parçalar: bütünün soluk çevresi ve payda çizgileri */
  function kalanCiz(c, R, v, payda) {
    c.save();
    c.fillStyle = 'rgba(196,96,58,.09)'; c.beginPath(); c.arc(0, 0, R * 0.97, 0, PI2); c.fill();
    c.strokeStyle = 'rgba(140,96,64,.42)'; c.lineWidth = Math.max(1, R * 0.022); c.setLineDash([R * 0.09, R * 0.08]);
    c.beginPath(); c.arc(0, 0, R * 0.96, 0, PI2); c.stroke();
    if (payda > 1) { c.beginPath(); for (let i = 0; i < payda; i++) { const a = rad(bas(v) + i * 360 / payda); c.moveTo(0, 0); c.lineTo(R * 0.96 * Math.cos(a), R * 0.96 * Math.sin(a)); } c.stroke(); }
    c.restore();
  }
  function kesirYaz(c, x, y, boy, pay, payda) {
    c.fillStyle = YAZI; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `700 ${boy}px Fredoka, Nunito, sans-serif`;
    c.fillText(pay, x, y - boy * 0.16); c.fillText(payda, x, y + boy * 0.86);
    c.fillRect(x - boy * 0.36, y - boy * 0.045, boy * 0.72, Math.max(1.6, boy * 0.09));
  }
  const etiketTuval = (v, payda) => {
    const b = Math.max(16, V.hs * 0.25), w = b * 1.12, h = b * 2.02;
    return [tuval(`e${v}/${payda}`, w + 6, h + 6, (c) => {
      c.fillStyle = 'rgba(70,40,20,.22)'; c.beginPath(); c.roundRect(3, 4.5, w, h, b * 0.3); c.fill();
      c.fillStyle = KREM; c.beginPath(); c.roundRect(3, 3, w, h, b * 0.3); c.fill();
      c.strokeStyle = 'rgba(62,36,23,.28)'; c.lineWidth = 1.2; c.stroke();
      const k = M.yaz(v, payda);
      kesirYaz(c, 3 + w / 2, 3 + h / 2 + b * 0.02, b, k[0], k[1]);
    }), w + 6, h + 6];
  };
  // yuva içi ölçüler: tabak ortada, pizza biraz sağ üstte, kesir sol alt köşede
  const PZ = { x: 0.05, y: -0.05, r: 0.395 };
  function tabakCiz(c, x, y, v) {
    const hs = V.hs, r = hs * 0.468;
    if (!var_('tabak')) { c.fillStyle = 'rgba(80,50,30,.18)'; c.beginPath(); c.arc(x, y + hs * 0.02, r, 0, PI2); c.fill(); c.fillStyle = '#fffdf8'; c.beginPath(); c.arc(x, y, r, 0, PI2); c.fill(); } else {
      const t = tuval('tabak', hs, hs, (q) => { q.fillStyle = 'rgba(80,50,30,.22)'; q.beginPath(); q.arc(hs / 2, hs / 2 + hs * 0.022, r, 0, PI2); q.fill(); koy(q, 'tabak', hs / 2, hs / 2, r / 78); });
      c.drawImage(t, x - hs / 2, y - hs / 2, hs, hs);
    }
    c.strokeStyle = RENK[v] || RENK_OBUR; c.lineWidth = Math.max(2, hs * 0.03); c.beginPath(); c.arc(x, y, r - c.lineWidth * 0.8, 0, PI2); c.stroke();
  }
  function dilimKoy(c, x, y, v, payda, tur, don) {
    const R = V.hs * PZ.r, t = dilimTuval(v, payda, tur, R), px = x + V.hs * PZ.x, py = y + V.hs * PZ.y;
    if (!don) { c.drawImage(t, px - R * 1.15, py - R * 1.15, R * 2.3, R * 2.3); return; }
    c.save(); c.translate(px, py); c.rotate(don * Math.PI / 180); c.drawImage(t, -R * 1.15, -R * 1.15, R * 2.3, R * 2.3); c.restore();
  }
  function etiketKoy(c, x, y, v, payda, k) {
    const [t, w, h] = etiketTuval(v, payda), ex = x - V.hs * 0.485 + w / 2, ey = y + V.hs * 0.485 - h / 2;
    k = k === undefined ? 1 : k;
    if (k > 0.02) c.drawImage(t, ex - w / 2 * k, ey - h / 2 * k, w * k, h * k);
  }
  function tasCiz(c, x, y, t, k) {
    k = k === undefined ? 1 : k;
    const b = V.hs * 1.1, r = tuval(`t${t.v}/${t.payda}/${t.tur}`, b, b, (q) => {      // hazır taş: tabak, soluk bütün, dilim, kesir
      q.translate(b / 2, b / 2); tabakCiz(q, 0, 0, t.v);
      q.save(); q.translate(V.hs * PZ.x, V.hs * PZ.y); kalanCiz(q, V.hs * PZ.r, t.v, t.payda); q.restore();
      dilimKoy(q, 0, 0, t.v, t.payda, t.tur); etiketKoy(q, 0, 0, t.v, t.payda);
    });
    c.drawImage(r, x - b / 2 * k, y - b / 2 * k, b * k, b * k);
  }
  /** DOM için küçük dilim resmi (balon, şerit, menü, sonuç) */
  function kucukDilim(v, payda, tur, boy) {
    const o = Math.min(2, window.devicePixelRatio || 1), t = document.createElement('canvas');
    t.width = t.height = Math.round(boy * o); t.style.width = t.style.height = boy + 'px'; t.setAttribute('aria-hidden', 'true');
    t.dilim = [v, payda, tur, boy];
    kucukBoya(t);
    return t;
  }
  function kucukBoya(t) {
    const [v, payda, tur, boy] = t.dilim, c = t.getContext('2d'), o = t.width / boy, R = boy * 0.46;
    c.setTransform(o, 0, 0, o, 0, 0); c.clearRect(0, 0, boy, boy); c.translate(boy / 2, boy / 2);
    c.fillStyle = '#fffdf8'; c.beginPath(); c.arc(0, 0, boy * 0.495, 0, PI2); c.fill();
    c.strokeStyle = 'rgba(110,70,40,.35)'; c.lineWidth = 1; c.stroke();
    if (v < T) kalanCiz(c, R, v, payda);
    dilimKes(c, R, v, v === T ? 1 : payda, tur);
    t.surum = surum;
  }

  /* ── zemin: duvar, fırın, banko, mermer (bir kez çizilir, saklanır) ── */
  const SAAT = { 2: '#e6f1e4', 3: '#ffd9b0', 4: '#c9b3d6' };
  function zeminCiz(oyunda) {
    const z = document.createElement('canvas'), c = z.getContext('2d'), { w, h } = V;
    z.width = Math.ceil(w * V.dpr); z.height = Math.ceil(h * V.dpr); z.oyunda = oyunda;
    c.scale(V.dpr, V.dpr);
    c.fillStyle = '#eccdb4'; c.fillRect(0, 0, w, h);
    const dik = V.bicim === 'dik';
    const dy = dik && oyunda ? masaUstu() : h;                       // telefonda duvar yalnız üst sahnededir, altı tezgâhın masası
    const D = tekResim('dukkan');
    if (D) {
      const pay = dik && oyunda ? 0.10 : 0.055;                        // zemin karosunun görünen payı
      const kat = Math.max(w / D.width, dy / (D.height * (0.835 + pay)), dik ? 0.42 : 0);
      const gw = D.width * kat, gh = D.height * kat, ust = dy - gh * (0.835 + pay);
      c.save(); c.beginPath(); c.rect(0, 0, w, dy); c.clip();
      c.drawImage(D, dik ? Math.min(0, w * 0.5 - gw * 0.13) : (w - gw) / 2, Math.min(0, ust), gw, gh);
      c.restore();
    } else { c.fillStyle = '#d79c7b'; c.fillRect(0, dy - 40, w, 40); }
    // her dükkânın kendi saati: sabah, öğle, ikindi, akşam (duvar boyanır, fırın ve tezgâh hep aynı ışıkta)
    const saat = SAAT[V.dukkan];
    if (saat) { c.globalCompositeOperation = 'multiply'; c.fillStyle = saat; c.fillRect(0, 0, w, dy); c.globalCompositeOperation = 'source-over'; }
    // ışık sol üstten sıcak, altta hafif koyu
    const g = c.createLinearGradient(0, 0, w * 0.5, dy);
    g.addColorStop(0, 'rgba(255,232,190,.34)'); g.addColorStop(0.55, 'rgba(255,236,205,.10)'); g.addColorStop(1, 'rgba(120,58,30,.10)');
    c.fillStyle = g; c.fillRect(0, 0, w, dy);
    if (dik && oyunda) {
      const m = c.createLinearGradient(0, dy, 0, h);
      m.addColorStop(0, '#a4683f'); m.addColorStop(0.03, '#c28455'); m.addColorStop(1, '#b0744a');
      c.fillStyle = m; c.fillRect(0, dy, w, h - dy);
    }
    firinCiz(c);
    if (oyunda) mermerCiz(c);
    return z;
  }
  function golge(c, x, y, rx, ry) { c.fillStyle = 'rgba(80,38,20,.22)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, PI2); c.fill(); }
  function firinCiz(c) {
    const { x, y, k } = V.fir;
    golge(c, x, y - 2 * k, 140 * k, 12 * k);
    if (koy(c, 'firin', x, y, k)) return;
    c.fillStyle = '#c9ab8e'; c.fillRect(x - 130 * k, y - 48 * k, 260 * k, 48 * k);
    c.fillStyle = '#f3dfc2'; c.beginPath(); c.arc(x, y - 50 * k, 128 * k, Math.PI, 0); c.fill();
    c.fillStyle = '#c4603a'; c.beginPath(); c.arc(x, y - 56 * k, 76 * k, Math.PI, 0); c.fill();
    c.fillStyle = '#5a2415'; c.beginPath(); c.arc(x, y - 56 * k, 54 * k, Math.PI, 0); c.fill();
  }
  function mermerCiz(c) {
    const { bx, by, B, cer } = V, r = tekResim('mermer');
    c.save(); c.shadowColor = 'rgba(70,34,16,.42)'; c.shadowBlur = 18; c.shadowOffsetY = 7; c.fillStyle = '#8a5230';
    c.beginPath(); c.roundRect(bx + 2, by + 2, B - 4, B - 4, cer * 0.28); c.fill(); c.restore();
    if (r) {
      const p = r.width * 46 / 396, o = r.width - 2 * p, X = [[0, p, bx, cer], [p, o, bx + cer, B - 2 * cer], [r.width - p, p, bx + B - cer, cer]], Y = [[0, p, by, cer], [p, o, by + cer, B - 2 * cer], [r.height - p, p, by + B - cer, cer]];
      X.forEach(([sx, sw, dx, dw]) => Y.forEach(([sy, sh, dy, dh]) => c.drawImage(r, sx, sy, sw, sh, dx, dy, dw + 0.4, dh + 0.4)));
    } else { c.fillStyle = '#efe6d8'; c.beginPath(); c.roundRect(bx + cer * 0.4, by + cer * 0.4, B - cer * 0.8, B - cer * 0.8, 8); c.fill(); }
    for (let i = 0; i < V.n * V.n; i++) {                             // yuvalar: sığ oyuk
      const [x, y] = merkez(i), R = V.hs * 0.455;
      const g = c.createRadialGradient(x, y + R * 0.12, R * 0.5, x, y, R);
      g.addColorStop(0, 'rgba(214,199,176,.95)'); g.addColorStop(0.86, 'rgba(206,189,163,.95)'); g.addColorStop(1, 'rgba(166,142,112,.95)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, PI2); c.fill();
      c.strokeStyle = 'rgba(255,253,247,.85)'; c.lineWidth = Math.max(1.2, V.hs * 0.014); c.beginPath(); c.arc(x, y + 0.8, R + c.lineWidth * 0.4, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    }
  }

  /* ── sahne: alev, Zıp, müşteriler ── */
  function atesCiz(c, t) {
    const { x, y, k } = V.fir, n = azHareket.matches ? 0 : Math.floor(t * 8) % 3, y0 = y - 58 * k;
    c.save(); c.globalCompositeOperation = 'lighter';
    const p = 0.55 + 0.10 * Math.sin(t * 9) + 0.07 * Math.sin(t * 23) + V.isik * 0.5, g = c.createRadialGradient(x, y0 - 14 * k, 4 * k, x, y0 - 14 * k, 74 * k);
    g.addColorStop(0, `rgba(255,150,50,${0.55 * p})`); g.addColorStop(1, 'rgba(255,110,30,0)');
    c.fillStyle = g; c.fillRect(x - 80 * k, y0 - 90 * k, 160 * k, 150 * k); c.restore();
    c.save(); c.beginPath(); c.rect(x - 52 * k, y - 118 * k, 104 * k, 64 * k); c.clip();
    if (!koy(c, 'alev_' + n, x, y0 + 3 * k, k * 0.98)) { c.fillStyle = '#ffb04a'; c.beginPath(); c.ellipse(x, y0, 34 * k, (20 + 4 * Math.sin(t * 9)) * k, 0, 0, PI2); c.fill(); }
    c.restore();
  }
  const ZIP_KARE = { dur: (t) => 'zip_dur_' + (t % 2.4 < 1.2 ? 0 : 1), sevinc: (t) => 'zip_sevinc_' + (Math.floor(t * 5) % 2), dusun: () => 'zip_dusun', kurek: (t) => 'zip_kurek_' + (t < 0.16 ? 0 : t < 0.50 ? 1 : 2) };
  const ZIP_SURE = { sevinc: 1.3, dusun: 1.6, kurek: 0.85 };
  function zipCiz(c, dt) {
    const Z = V.zip; Z.t += dt;
    if (ZIP_SURE[Z.hal] && Z.t > (Z.son || ZIP_SURE[Z.hal])) { Z.hal = Z.sira || 'dur'; Z.sira = null; Z.son = 0; Z.t = 0; }
    const zipla = Z.hal === 'sevinc' && !azHareket.matches ? Math.abs(Math.sin(Z.t * Math.PI * 2.5)) * 9 * Z.k : 0, ad = ZIP_KARE[Z.hal](Z.t);
    golge(c, Z.x, Z.y - 2, 26 * Z.k, 5 * Z.k);
    if (koy(c, ad, Z.x, Z.y - zipla, Z.k, { aynala: Z.hal !== 'kurek' })) return;
    c.fillStyle = '#ee7a26'; c.beginPath(); c.ellipse(Z.x, Z.y - 34 * Z.k, 20 * Z.k, 34 * Z.k, 0, 0, PI2); c.fill();
    c.fillStyle = '#c94f34'; c.beginPath(); c.arc(Z.x, Z.y - 54 * Z.k, 18 * Z.k, Math.PI, 0); c.fill();
  }
  function zipHal(hal, sira, son) { Object.assign(V.zip, { hal, sira: sira || null, t: 0, son: son || 0 }); }
  /** S.sip'in önündeki iki müşteri durur; verilen müşteri paket yerine geçer, kutusu gelince sevinip tezgâhın arkasına iner. */
  function musterileriKur(S, kaydirma) {
    V.kim = kaydirma; V.musteri = [];
    musterileriEsle(S, true);
  }
  function musterileriEsle(S, hemen) {
    const { mus } = V;
    S.sip.slice(0, 2).forEach((s, i) => {
      const ad = s.no + (s.ek ? 'e' : ''), y = i ? mus.sira : [mus.x, mus.y, mus.k];
      let m = V.musteri.find((q) => q.ad === ad && !q.gidiyor);
      if (!m) { m = { ad, kim: MUSTERI[(s.no + V.kim + (s.ek ? 3 : 0)) % 6], x: hemen && y ? y[0] : -60, y: (y || [0, mus.y])[1], k: (y || [0, 0, mus.k])[2], t: 0, his: 0 }; V.musteri.push(m); }
      m.hedef = y; m.sirada = i;
    });
  }
  function musteriGitsin(ad, bekle) {
    const m = V.musteri.find((q) => q.ad === ad && !q.gidiyor);
    if (!m) return;
    m.gidiyor = true; m.bekle = bekle; m.g = 0; m.hedef = V.mus.paket || [V.mus.x, V.mus.y, V.mus.k];
  }
  function musteriCiz(c, dt) {
    const hiz = 1 - Math.exp(-dt * 11);
    V.musteri = V.musteri.filter((m) => !(m.gidiyor && m.g > m.bekle + 1.25));
    c.save(); c.beginPath(); c.rect(0, 0, V.w, V.banko.y + 40 * V.banko.k); c.clip();      // tezgâhın arkasına inen müşteri altından görünmez
    [...V.musteri].sort((a, b) => (b.sirada || 0) - (a.sirada || 0) || (a.gidiyor ? 1 : 0) - (b.gidiyor ? 1 : 0)).forEach((m) => {
      m.t += dt; if (m.gidiyor) m.g += dt;
      if (!m.hedef) return;                                          // dar ekranda sıradaki müşteri çizilmez, siparişi yazıyla görünür
      const yol = Math.abs(m.hedef[0] - m.x);
      m.x += (m.hedef[0] - m.x) * hiz; m.y += (m.hedef[1] - m.y) * hiz; m.k += (m.hedef[2] - m.k) * hiz;
      const sev = m.gidiyor && m.g > m.bekle, in_ = m.gidiyor ? giris((m.g - m.bekle - 0.75) / 0.4) : 0, dar = m.gidiyor && V.S.dar ? giris(m.g / 0.3) : 0;
      const zip = azHareket.matches ? 0 : (yol > 3 ? Math.abs(Math.sin(m.t * 13)) * 6 : 0) + (sev ? Math.abs(Math.sin((m.g - m.bekle) * 9)) * 12 * (1 - in_) : 0), nefes = 1 + 0.012 * Math.sin(m.t * 3);
      const y = m.y - zip * m.k + Math.max(in_, dar) * 82 * m.k;
      if (!koy(c, m.kim + (sev ? '_1' : '_0'), m.x, y, m.k, { ey: nefes, alfa: m.sirada && !m.gidiyor ? 0.92 : 1 })) {
        c.fillStyle = ['#ffd23c', '#f4efe6', '#7fb2ea', '#d59a5b', '#a9b2cf', '#d98a4e'][MUSTERI.indexOf(m.kim)]; c.beginPath(); c.arc(m.x, y - 30 * m.k, 29 * m.k, 0, PI2); c.fill();
        c.fillStyle = '#2a1a1c'; for (const s of [-1, 1]) { c.beginPath(); c.arc(m.x + s * 9 * m.k, y - 34 * m.k, 3.4 * m.k, 0, PI2); c.fill(); }
        c.strokeStyle = '#2a1a1c'; c.lineWidth = 2 * m.k; c.beginPath(); c.arc(m.x, y - 26 * m.k, (sev ? 9 : 6) * m.k, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      }
      if (sev && in_ < 0.6 && !V.S.dar) koy(c, 'kutu_1', m.x, V.banko.y + 8 * V.banko.k, m.k * 0.52);
    });
    c.restore();
  }
  const masaUstu = () => V.S.sol[3] + 2;                             // dik ekranda duvarın bittiği, tezgâh masasının başladığı yer
  function bankoCiz(c, oyunda) {
    const { x, y, k } = V.banko;
    c.save();
    if (oyunda && V.bicim === 'dik') { c.beginPath(); c.rect(0, 0, V.w, masaUstu()); c.clip(); }      // tablette banko masadan uzundur: masanın arkasında kalır
    if (!koy(c, 'banko', x, y, k)) { c.fillStyle = '#b97a48'; c.fillRect(x - 122 * k, y, 244 * k, 14 * k); c.fillStyle = '#8b9947'; c.fillRect(x - 112 * k, y + 14 * k, 224 * k, 84 * k); }
    c.restore();
  }
  const vitrinYeri = (i) => [V.fir.x + 104 * V.fir.k, V.fir.y - 52 * V.fir.k - i * 15 * V.fir.k];
  function vitrinCiz(c, n) {
    for (let i = 0; i < Math.min(3, n); i++) { const [x, y] = vitrinYeri(i); if (!koy(c, 'kutu_1', x, y, V.fir.k * 0.62)) { c.fillStyle = '#e8c795'; c.fillRect(x - 24 * V.fir.k, y - 14 * V.fir.k, 48 * V.fir.k, 13 * V.fir.k); } }
    if (n > 3) { const [x, y] = vitrinYeri(3), b = Math.max(16, 15 * V.fir.k); c.font = `700 ${b}px Fredoka, sans-serif`; c.textAlign = 'center'; c.lineWidth = b * 0.25; c.lineJoin = 'round'; c.strokeStyle = KREM; c.strokeText(n, x, y - b * 0.4); c.fillStyle = YAZI; c.fillText(n, x, y - b * 0.4); }
  }

  /* ── tezgâh: son hamlenin canlandırması ── */
  /** O: motor.kaydir sonucu. Görüntü her an yarıda kesilebilir (yeni hamle gelince). */
  function hamleGoster(O, sonra) {
    const A = { t: 0, kayan: O.kayan, birlesen: O.birlesen, dogan: O.dogan, gizli: new Set(), sonra, bitti: false };
    O.kayan.forEach((k) => A.gizli.add(k.nereye));
    O.birlesen.forEach((b) => A.gizli.add(b.i));
    if (O.dogan) A.gizli.add(O.dogan.i);
    A.don = O.birlesen.length ? SURE.don : 0;
    A.sure = SURE.kay + Math.max(A.don, O.dogan ? SURE.gel : 0);
    V.an = A;
  }
  function anBitir() { const A = V.an; if (A && !A.bitti) { A.bitti = true; if (A.sonra) A.sonra(true); } V.an = null; }
  function tezgahCiz(c, S, dt) {
    const A = V.an;
    S.hucre.forEach((t, i) => { if (t && !(A && A.gizli.has(i)) && !(V.yanlis && V.yanlis.i === i)) { const [x, y] = merkez(i); tasCiz(c, x, y, t); } });
    if (!A) return;
    A.t += dt;
    const u = giris(A.t / SURE.kay), d = giris((A.t - SURE.kay) / SURE.don);
    A.kayan.forEach((k) => {
      if (A.birlesen.some((b) => b.hedef === k.tas)) return;          // üstüne birleşilen taş birleşmeyle çizilir
      const [x0, y0] = merkez(k.nereden), [x1, y1] = merkez(k.nereye);
      tasCiz(c, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, k.tas);
    });
    A.birlesen.forEach((b) => {
      const kh = A.kayan.find((k) => k.tas === b.hedef), [x1, y1] = merkez(b.i), [hx, hy] = kh ? merkez(kh.nereden) : [x1, y1], [gx, gy] = merkez(b.nereden);
      const v = b.sonuc.v, b0 = v === T ? 0 : bas(v), kis_ = (a) => ((a % 360) + 540) % 360 - 180;
      const x = hx + (x1 - hx) * u, y = hy + (y1 - hy) * u;
      if (A.t < SURE.kay) { tasCiz(c, x, y, b.hedef); tasCiz(c, gx + (x1 - gx) * u, gy + (y1 - gy) * u, b.giden); return; }
      if (A.t < SURE.kay + SURE.don) {                               // iki dilim dönerek yan yana gelir
        tabakCiz(c, x1, y1, d < 0.5 ? b.hedef.v : v);
        if (v < T) { c.save(); c.translate(x1 + V.hs * PZ.x, y1 + V.hs * PZ.y); kalanCiz(c, V.hs * PZ.r, v, b.sonuc.payda); c.restore(); }
        dilimKoy(c, x1, y1, b.hedef.v, b.hedef.payda, b.hedef.tur, kis_(b0 - bas(b.hedef.v)) * d);
        dilimKoy(c, x1, y1, b.giden.v, b.giden.payda, b.giden.tur, kis_(b0 + b.hedef.v * 15 - bas(b.giden.v)) * d);
        if (d < 0.5) etiketKoy(c, x1, y1, b.hedef.v, b.hedef.payda, 1 - d * 2); else if (v < T) etiketKoy(c, x1, y1, v, b.sonuc.payda, d * 2 - 1);
        return;
      }
      if (v < T) tasCiz(c, x1, y1, b.sonuc);
    });
    if (A.dogan && A.t > SURE.kay) { const [x, y] = merkez(A.dogan.i); tasCiz(c, x, y, A.dogan.tas, azHareket.matches ? 1 : 0.55 + 0.45 * kabar((A.t - SURE.kay) / SURE.gel)); }
    if (!A.donBitti && A.t >= SURE.kay + A.don) { A.donBitti = true; if (A.sonra) A.sonra(false); A.bitti = true; }
    if (A.t >= A.sure) V.an = null;
  }

  /* ── uçan parçalar ── */
  /** tam pizza: parlar, fırına uçar, kutusu çıkar (müşteriye ya da vitrine) */
  function tamUcur(b, sonra) {
    const [x, y] = merkez(b.i);
    V.ucan.push({ tip: 'tam', x: x + V.hs * PZ.x, y: y + V.hs * PZ.y, a: [b.hedef.v, b.hedef.tur], b: [b.giden.v, b.giden.tur], t: 0, sonra });
  }
  function dilimUcur(i, t, sonra) { const [x, y] = merkez(i); V.ucan.push({ tip: 'dilim', x, y, tas: t, t: 0, sonra }); }
  function kutuUcur(x, y, ad, sonra) { V.ucan.push({ tip: 'kutu', x, y, ad, t: 0, sonra }); }
  const paketYeri = () => (V.mus.paket ? [V.mus.paket[0], V.mus.paket[1] - 24 * V.mus.k] : [V.mus.x, V.mus.y - 24 * V.mus.k]);
  function pizzaKoy(c, x, y, R, p, ey) {
    c.save(); c.translate(x, y); c.scale(1, ey || 1);
    if (p.a[1] === p.b[1]) c.drawImage(dilimTuval(T, 1, p.a[1], R), -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
    else {                                                          // yarısı domatesli yarısı mantarlı
      c.drawImage(dilimTuval(12, 2, p.a[1], R), -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
      c.rotate(Math.PI); c.drawImage(dilimTuval(12, 2, p.b[1], R), -R * 1.15, -R * 1.15, R * 2.3, R * 2.3);
    }
    c.restore();
  }
  function ucanCiz(c, dt) {
    const hizli = azHareket.matches ? 2 : 1;
    V.ucan = V.ucan.filter((p) => {
      p.t += dt * hizli;
      if (p.tip === 'tam') {
        const R = V.hs * PZ.r, par = kis(p.t / 0.34, 0, 1), u = giris((p.t - 0.34) / SURE.uc), fx = V.fir.x, fy = V.fir.y - 62 * V.fir.k;
        if (u <= 0) {
          c.save(); c.globalAlpha = Math.sin(par * Math.PI) * 0.85; const g = c.createRadialGradient(p.x, p.y, R * 0.7, p.x, p.y, R * 1.7); g.addColorStop(0, 'rgba(255,214,110,.95)'); g.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, R * 1.7, 0, PI2); c.fill(); c.restore();
          pizzaKoy(c, p.x, p.y - par * 5, R * (1 + 0.10 * Math.sin(par * Math.PI * 0.5)), p);
        } else {
          if (!p.kurek) { p.kurek = true; zipHal('kurek'); V.zip.t = 0.05; }
          const s = 1.1 + ((46 * V.fir.k) / R - 1.1) * u, yay = Math.sin(u * Math.PI) * Math.min(90, V.h * 0.10);
          pizzaKoy(c, p.x + (fx - p.x) * u, p.y - 5 + (fy - p.y + 5) * u - yay, R * s, p, 1 - 0.62 * u);
        }
        if (p.t >= 0.34 + SURE.uc) { V.isik = 1; p.sonra && p.sonra(fx, fy); return false; }
      } else if (p.tip === 'kutu') {
        const u = giris(p.t / 0.38), [hx, hy] = p.ad === 'vitrin' ? [...vitrinYeri(Math.max(0, V.vitrin))] : paketYeri(), k = (p.ad === 'vitrin' ? V.fir.k * 0.62 : V.mus.k * 0.55);
        const x = p.x + (hx - p.x) * u, y = p.y + (hy - p.y) * u - Math.sin(u * Math.PI) * Math.min(80, V.h * 0.12);
        if (!koy(c, 'kutu_1', x, y, k * (0.7 + 0.3 * u))) { c.fillStyle = '#e8c795'; c.fillRect(x - 28 * k, y - 20 * k, 56 * k, 26 * k); }
        if (p.t >= 0.38) { p.sonra && p.sonra(); return false; }
      } else if (p.tip === 'dilim') {
        const u = giris(p.t / 0.36), [hx, hy] = paketYeri(), k = 1 + (0.45 - 1) * u, x = p.x + (hx - p.x) * u, y = p.y + (hy - p.y) * u - Math.sin(u * Math.PI) * Math.min(100, V.h * 0.14);
        c.save(); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); dilimKoy(c, x, y, p.tas.v, p.tas.payda, p.tas.tur); c.restore();
        if (p.t >= 0.36) { p.sonra && p.sonra(); return false; }
      }
      return p.t < 3;
    });
    // un tozu
    V.toz = V.toz.filter((p) => { p.t += dt; const n = Math.floor(p.t / 0.10); if (n > 2) return false; c.save(); c.globalAlpha = 0.9 - p.t * 2; if (!koy(c, 'un_' + n, p.x, p.y, p.k * (1 + p.t * 1.6))) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(p.x, p.y, (8 + p.t * 60) * p.k, 0, PI2); c.fill(); } c.restore(); return true; });
    V.kagit = V.kagit.filter((p) => { p.t += dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > V.h + 20) return false; if (!koy(c, 'feslegen', p.x, p.y, p.k, { don: p.t * p.d })) { c.fillStyle = '#5f9a3c'; c.fillRect(p.x, p.y, 8, 5); } return true; });
  }
  function toz(i) { const [x, y] = merkez(i); V.toz.push({ x: x + V.hs * PZ.x, y: y + V.hs * PZ.y, t: 0, k: V.hs / 52 }); }
  function serp() { if (azHareket.matches) return; for (let i = 0; i < 26; i++) V.kagit.push({ x: V.w * (0.15 + 0.7 * Math.random()), y: -20 - Math.random() * 140, vx: EduKit.rand(-50, 50), vy: EduKit.rand(20, 160), k: EduKit.rand(0.5, 1), d: EduKit.rand(-5, 5), t: 0 }); }

  /* ── vurgular ── */
  function halka(c, i, renk, kal, don) { const [x, y] = merkez(i); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = kal + 4; c.beginPath(); c.arc(x, y, V.hs * 0.475 + don, 0, PI2); c.stroke(); c.strokeStyle = renk; c.lineWidth = kal; c.stroke(); }
  /** halkalar taşların altında: kesir hep okunur */
  function halkalar(c, S) {
    if (V.vurgu >= 0 && S.hucre[V.vurgu]) halka(c, V.vurgu, '#c4603a', 5, V.hs * 0.012 + (azHareket.matches ? 0 : 2 + 2 * Math.sin(V.t * 6)));
    if (V.imlec >= 0) halka(c, V.imlec, '#1f6f9c', 6, V.hs * 0.012);
  }
  function vurguCiz(c, S, dt) {
    if (V.yanlis) { const Y = V.yanlis; Y.t += dt; if (Y.t > 1.2) V.yanlis = null; else { const [x, y] = merkez(Y.i), s = azHareket.matches ? 0 : Math.sin(Y.t * 34) * 5 * Math.max(0, 1 - Y.t * 2.2); c.save(); c.translate(s, 0); halka(c, Y.i, '#b3261e', 7, V.hs * 0.012); if (S.hucre[Y.i]) tasCiz(c, x, y, S.hucre[Y.i]); c.restore(); } }
    if (V.el) {                                                      // öğretici el: kaydırır ya da dokunur
      const E = V.el, k = kis(V.hs / 92, 0.75, 1.7); E.t += dt;
      let x, y, a = 0.92, b = 1;
      if (E.tip === 'kaydir') { const u = E.t % 1.7 / 1.7, [x0, y0] = merkez(E.a), [x1, y1] = merkez(E.b), s = giris((u - 0.12) / 0.56) * 0.66; x = x0 + (x1 - x0) * s; y = y0 + (y1 - y0) * s + V.hs * 0.12; a *= Math.min(1, u / 0.10, (1 - u) / 0.18); } else { const [hx, hy] = merkez(E.i), u = E.t % 1.1 / 1.1, s = Math.sin(kis(u / 0.5, 0, 1) * Math.PI); x = hx + V.hs * 0.12; y = hy + V.hs * 0.10; b = 1 - 0.10 * s; }
      if (!koy(c, 'el', x, y, k * b, { alfa: kis(a, 0, 1) })) { c.save(); c.globalAlpha = kis(a, 0, 1); c.fillStyle = '#fff'; c.strokeStyle = YAZI; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 13 * k * b, 0, PI2); c.fill(); c.stroke(); c.restore(); }
    }
  }

  /* ── kare ── */
  function kare(c, S, dt) {
    V.t += dt; V.isik = Math.max(0, V.isik - dt * 1.6);
    c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    if (!V.zemin || V.zemin.oyunda !== !!S) V.zemin = zeminCiz(!!S);
    c.drawImage(V.zemin, 0, 0, V.w, V.h);
    atesCiz(c, V.t);
    vitrinCiz(c, V.vitrin);
    musteriCiz(c, dt);
    bankoCiz(c, !!S);
    zipCiz(c, dt);
    if (S) {
      halkalar(c, S);
      tezgahCiz(c, S, dt);
      vurguCiz(c, S, dt);
    }
    ucanCiz(c, dt);
  }
  if (GORSEL) {
    GORSEL.hazir.catch(() => {});
    ONCE.concat(TABLO.sayfalar, Object.keys(TABLO.tek)).filter((s, i, L) => L.indexOf(s) === i).forEach((s) => indir(s, 1));
  }
  if (document.fonts && document.fonts.load) document.fonts.load('700 20px Fredoka', '1/2').then(() => depo.clear(), () => {});

  window.KesirCizim = { V, SURE, merkez, hucre, yerlesim, dilimTuval, dilimKes, kucukDilim, kucukBoya, etiketTuval, bas, kare, hamleGoster, anBitir, tamUcur, dilimUcur, kutuUcur, toz, serp, zipHal, musterileriKur, musterileriEsle, musteriGitsin, vitrinYeri, var_, PZ, get surum() { return surum; } };
})();
