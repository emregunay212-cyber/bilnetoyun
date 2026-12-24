/* ============================================
   Kelime Balonu — yerleşim ve tuval çizimi. Kural bilmez: köpüklerin yerini motorun (c, r) değerinden, hareketi kendi saatinden alır.
   --------------------------------------------
   Üç düzen: dik (telefon), genis (bilgisayar, tablet yatay), yatik (yatay telefon: çarşaf solda sütunda).
   Değişmeyen sahne (avlu, çardak, begonvil) bir kez ayrı tuvale çizilir, her karede tek resim olarak basılır.
   ============================================ */
/* global OyunGorsel, KBMotor */
'use strict';
window.KBCizim = (function () {
  const M = KBMotor, GORSEL = OyunGorsel.ac('kelime-balonu', { once: ['zip', 'kopuk', 'bahce', 'bez'] });
  const AZ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const YAZI = '#2b2350', V = { w: 0, h: 0, dpr: 1, mod: 'dik', sutun: 7, boy: 8, D: 50, bx: 0, by: 0, ring: { x: 0, y: 0 }, kz: 1.6, kt: 0.8, yer: 0 };
  let saat = 0;
  const kis = (v, a, b) => Math.max(a, Math.min(b, v));
  const ORTU = { 1: ['#fff3d6', 0.10], 2: ['#ffffff', 0], 3: ['#ffc27a', 0.17], 4: ['#7d6ac4', 0.20] };       // ipler günün saatidir: sabah, öğle, ikindi, akşamüstü

  /* ── Yerleşim ── n: kelimenin harf sayısı. Dönen kutular DOM içindir */
  function yerlesim(cv, w, h, n, menu) {
    V.w = w; V.h = h; V.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * V.dpr), ph = Math.round(h * V.dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const kare = w < 540 && h >= 350;                                         // bölünmüş ekran: kareye yakın küçük pencere iki sütuna dar gelir, telefon düzeni sığar
    V.mod = kare ? 'dik' : h <= 430 && w > h ? 'yatik' : w >= h * 1.1 ? 'genis' : 'dik';
    V.sutun = V.mod === 'dik' ? 7 : 11;
    V.kisa = V.mod === 'dik' && h < 620;                                    // kısa telefon: çarşaf üst çubuğun içinde, damla ve kupa leğenin yanında
    V.yer = h - (V.mod === 'yatik' ? (h < 300 ? 3 : 5) : kis(h * 0.018, 8, 26));
    V.yanda = false; const K = {}; let x0 = 0, x1 = w, ust, kenar = 6, satir = 5.9;                             // satir: dik ekranda tavandan halkaya en az kaç köpük boyu
    if (V.mod === 'dik') {
      const cik = kis((500 - h) / 100, 0, 1);                                // adres çubuğu açık küçük telefon (0…1): çamaşır ve Zıp küçülür, köpüğe yer kalır
      const u = kis(Math.min(w / 390, h / 724), 0.8, 2.1), kucuk = V.kisa, us = Math.round(kucuk ? 0 : 54 * Math.max(1, u * 0.94)), mn = Math.round(kucuk ? 9 : 11 * u);
      const ch = Math.round((kucuk ? 68 : 82) * (kucuk ? 1 : u)), yh = Math.round(kucuk ? 45 - 7 * cik : 60 * u), yb = kucuk ? 2 : Math.round(5 * u), yw = Math.floor(Math.min(yh, (w - 14 - yb * (n - 1)) / n));
      K.ck = ch / 90; K.carsaf = { x: 0, y: us + mn, w: 0, h: ch, orta: w / 2 }; K.halat1 = { x: -4, y: us + mn - 3, w: w + 8 };
      const y2 = us + mn + ch + mn + (kucuk ? 5 : 9); K.yuva = { x: 0, y: y2, w, yw, yh, yb }; K.halat2 = { x: -4, y: y2 - 3, w: w + 8 }; K.mn = mn;
      ust = y2 + yh + (kucuk ? 6 : 12); V.kz = kis(Math.min(w / 172, h / 310), 1.5, 4); V.kt = V.kz * 0.38; kenar = 4; if (kucuk) { V.kz = kis(h / 370, 1.3, 1.6) * (1 - 0.22 * cik); V.kt = V.kz * 0.36; satir -= 0.7 * cik; }
      V.yanda = menu && h < 640; if (V.yanda) { x0 = w * (w < 345 ? 0.7 : 0.62); V.kz = h < 470 ? 0.7 : w < 345 ? 1.05 : 1.25; V.kt = V.kz * 0.36; }                      // kısa telefon menüsü: Zıp düğmenin sağında
    } else if (V.mod === 'yatik') {
      const sol = Math.round(kis(w * 0.235, 146, 210)), kucuk = h < 300, yh = kucuk ? 36 : 45, yb = kucuk ? 3 : 5, yw = Math.floor(Math.min(yh, (w - sol - 16 - yb * (n - 1)) / n)), mn = kucuk ? 8 : 9;
      const cy = 48 + mn, ch = h - cy - 40;
      K.sol = sol; K.ck = kis(Math.min(ch / 150, sol / 190), 0.62, 1.1); K.carsaf = { x: 6, y: cy, w: sol - 14, h: Math.min(ch, 214), dikey: true }; K.halat1 = { x: -4, y: cy - 3, w: sol + 2 };
      K.yuva = { x: sol, y: mn + 4, w: w - sol, yw, yh, yb }; K.halat2 = { x: sol - 4, y: mn + 1, w: w - sol + 8 }; K.mn = mn;
      x0 = menu ? 0 : sol; if (menu) x1 = w * 0.44; ust = mn + 4 + yh + 5; V.kz = menu && h < 300 ? 0.82 : kis(h / 275, 0.98, 1.6); V.kt = V.kz * 0.36;
    } else {
      const u = kis(Math.min(h / 676, w / 1100), 0.72, 1.9), mn = Math.round(12 * u), ch = Math.round(kis(h * 0.158, 78, 200)), kose = h > 1100 ? 290 : 204;
      let yh = Math.round(kis(h * 0.112, 56, 132)); const yb = Math.round(yh * 0.09), cw = Math.round(ch * (2.15 + 0.14 * n)), bos = w - kose * 2 - 20;
      yh = Math.min(yh, Math.floor((bos - cw - 24 - yb * (n - 1)) / n));
      const top = cw + 24 + n * yh + (n - 1) * yb, x = Math.round((w - top) / 2), y = mn + 8;
      K.ck = ch / 96; K.carsaf = { x, y, w: cw, h: ch }; K.halat1 = { x: -4, y: y - 3, w: w + 8 }; K.halat2 = null;
      K.yuva = { x: x + cw + 24, y, w: n * yh + (n - 1) * yb, yw: yh, yh, yb }; K.mn = mn;
      ust = y + ch + 10; V.kz = kis(h / 285, 1.7, 4.2); V.kt = V.kz * 0.42; kenar = 40; if (menu && h < 640) x1 = w * 0.5;                // basık pencere menüsü: Zıp solda, düğme ortada
    }
    // Zıp leğenin arkasında: halka, köpüğün tepesinden 30 birim yukarıda (yüzü ve atkısı görünür). Kirişin payı köpük boyuna bağlı olduğundan iki kez hesaplanır
    const rx = (x0 + x1) / 2, ry = Math.round(V.yer - 70 * V.kt - 30 * V.kz), enAz = V.mod === 'dik' ? satir : V.mod === 'yatik' ? 4.2 : 4.35, enCok = V.mod === 'yatik' ? 60 : 146;
    let D = 50;
    for (let i = 0; i < 3; i++) { V.kb = D * (V.mod === 'genis' ? 0.0125 : V.mod === 'dik' ? 0.0100 : 0.0085); V.by = ust + 34 * V.kb; D = Math.min((x1 - x0 - kenar * 2) / V.sutun, (ry - V.by) / enAz, enCok); }
    V.D = D; V.ring = { x: rx, y: ry }; V.bx = rx - V.sutun * D / 2; V.boy = (ry - V.by) / D; V.x0 = x0; V.ust = ust;
    K.yf = Math.round(Math.min(K.yuva.yw * 0.66, K.yuva.yh * 0.60));
    return K;
  }
  const ekr = (x, y) => [V.bx + x * V.D, V.by + y * V.D];                 // tahta birimi → ekran
  const yeri = (b) => { const q = M.yer(b); return ekr(q.x, q.y); };
  /** 3. ipte rüzgâr: küme ağır ağır salınır. Yalnız görünüş; atış hedefi aynı köpüktür, dokunuş da salınan yerine bakar (bul) */
  const esinti = (b) => (V.ruzgar && !AZ.matches ? Math.sin(saat * 0.85 + b.r * 0.5) * V.D * (V.mod === 'dik' ? 0.07 : 0.13) : 0);
  /** Ekran noktası tahtada hangi yöne bakıyor (nişan açısı); halkanın altındaysa null */
  function aci(px, py) { const dx = px - V.ring.x, dy = V.ring.y - py; if (dy < V.D * 0.25) return null; return kis(Math.atan2(dy, dx), 0.12, Math.PI - 0.12); }
  /** Dokunulan köpük: yarıçapın biraz dışı da sayılır, en yakın olan seçilir. Önce GÖRÜNEN yere bakılır (yükselen, rüzgârda salınan); orada köpük yoksa varacağı yere */
  function bul(L, px, py) {
    for (const gorunen of [true, false]) {
      let en = null, k = (Math.max(22, V.D * 0.56)) ** 2;
      for (const b of L) { const g = KP.get(b.id); if (gorunen && (!g || g.t < 0)) continue; const [x, y] = gorunen ? konum(g, saat) : yeri(b), d = (x - px) ** 2 + (y - py) ** 2; if (d < k) { k = d; en = b; } }
      if (en) return en;
    }
    return null;
  }

  /* ── Sahne (değişmeyen) ── */
  const SAHNE = document.createElement('canvas'); let imza = '';
  function sahne(ip, oyunda) {
    V.oyunda = oyunda;
    const iz = [V.w, V.h, V.dpr, ip, oyunda, !!GORSEL.resim('bahce'), !!GORSEL.resim(V.mod === 'dik' ? 'avlu_dik' : 'avlu')].join();
    if (iz === imza) return;
    imza = iz;
    SAHNE.width = Math.round(V.w * V.dpr); SAHNE.height = Math.round(V.h * V.dpr);
    const c = SAHNE.getContext('2d'); c.scale(V.dpr, V.dpr);
    const ad = V.mod === 'dik' ? 'avlu_dik' : 'avlu', r = GORSEL.resim(ad), duvar = V.ring.y + 30 * V.kz;       // duvarın dibi leğenin ağzına gelir
    c.fillStyle = '#f8efe0'; c.fillRect(0, 0, V.w, V.h);
    if (r) {
      const [g, y, alt] = V.mod === 'dik' ? [780, 1080, 150] : [1536, 700, 96], k = Math.max(V.w / g, duvar / (y - alt), (V.h - duvar) / alt);
      const kay = V.mod === 'yatik' ? V.x0 * 0.5 : 0;
      c.drawImage(r, (V.w - g * k) / 2 + kay, duvar - (y - alt) * k, g * k, y * k);
      if (kay) { const s = (V.w - g * k) / 2 + kay; if (s > 0) c.drawImage(r, 0, 0, 4, r.height, 0, duvar - (y - alt) * k, s + 1, y * k); }
    } else { GORSEL.yukle(ad).then(() => { imza = ''; }, () => {}); c.fillStyle = '#e3d3bc'; c.fillRect(0, duvar, V.w, V.h - duvar); }
    const [renk, a] = ORTU[ip] || ORTU[2];
    if (a) { c.globalAlpha = a; c.fillStyle = renk; c.fillRect(0, 0, V.w, V.h); c.globalAlpha = 1; }
    if (oyunda) cardak(c, ip);
    else saksilar(c);
  }
  function saksilar(c) {
    const k = V.kt * (V.mod === 'yatik' ? 1.5 : 1.35), y = V.yer - 30 * k;
    const yan = Math.max(0, V.bx - V.x0 - V.D * 0.4), L = V.yanda || (V.kisa && V.oyunda) ? [] : V.mod === 'dik' ? [[V.w * 0.10, 0], [V.w * 0.90, 1]] : V.mod === 'yatik' ? [[V.w * 0.93, 1]] : !V.oyunda ? (V.h < 640 ? [[V.w * 0.87, 0], [V.w * 0.94, 1]] : [[V.w * 0.05, 0], [V.w * 0.12, 1], [V.w * 0.88, 0], [V.w * 0.95, 1]]) : yan > 130 * k ? [[yan * 0.27, 0], [yan * 0.70, 1], [V.w - yan * 0.27, 1], [V.w - yan * 0.70, 0]] : [[yan * 0.45, 0], [V.w - yan * 0.45, 1]];   // direklerin dışında dursun
    for (const [x, i] of L) { c.fillStyle = 'rgba(90,70,60,.18)'; c.beginPath(); c.ellipse(x, V.yer + 1, 26 * k, 6 * k, 0, 0, 7); c.fill(); GORSEL.ciz(c, 'saksi_' + i, x, y + 12 * k, k); }
  }
  function cardak(c, ip) {
    const D = V.D, x0 = V.bx, x1 = V.bx + V.sutun * D, y = V.by, kb = V.kb, tas = D * 0.35, dk = D * (V.mod === 'dik' ? 0.013 : 0.0135);
    // kümenin arkası hafif koyulur: beyaz köpük beyaz duvardan ayrılsın
    const gr = c.createLinearGradient(0, y, 0, V.ring.y); gr.addColorStop(0, 'rgba(150,120,170,.20)'); gr.addColorStop(0.75, 'rgba(150,120,170,.10)'); gr.addColorStop(1, 'rgba(150,120,170,0)');
    c.fillStyle = gr; c.fillRect(x0, y, x1 - x0, V.ring.y - y);
    if (V.mod !== 'yatik') saksilar(c);
    for (const [x, s] of [[x0, -1], [x1, 1]]) if (!GORSEL.ciz(c, 'direk', x + s * 10 * dk, V.yer - 2, 1, { ex: dk, ey: (V.yer - y) / 405 })) { c.fillStyle = '#b98a5a'; c.fillRect(x + (s < 0 ? -20 * dk : 0), y, 20 * dk, V.yer - y); }
    c.save(); c.beginPath(); c.rect(x0 - tas, y - 60 * kb, x1 - x0 + tas * 2, 80 * kb); c.clip();
    let cizildi = true;
    for (let x = x0 - tas + 100 * kb; x < x1 + tas + 100 * kb; x += 200 * kb) cizildi = GORSEL.ciz(c, 'kiris', x, y + 2 * kb, kb) && cizildi;
    if (!cizildi) { c.fillStyle = '#b98a5a'; c.fillRect(x0 - tas, y - 22 * kb, x1 - x0 + tas * 2, 24 * kb); }
    c.restore();
    if (ip === 4) for (let i = 0, k = Math.min(1.1, D / 60), n = Math.max(1, Math.round((x1 - x0) / (190 * k))); i < n; i++) GORSEL.ciz(c, 'esya_isik', x0 + (x1 - x0) * (i + 0.5) / n, y - 4 * kb, (x1 - x0) / n / 196);
    const kc = D / (V.mod === 'genis' ? 68 : 74);
    if (V.mod === 'genis') {
      GORSEL.ciz(c, 'begonvil_dal', x0 - tas * 0.8, y + 4, kc * 0.95); GORSEL.ciz(c, 'begonvil_dal', x1 + tas * 0.8, y + 2, kc * 0.85, { aynala: true });
      GORSEL.ciz(c, 'begonvil_0', x0 + D * 0.15, y - 13 * kb, kc * 0.92); GORSEL.ciz(c, 'begonvil_1', x1 - D * 0.1, y - 12 * kb, kc * 0.95, { aynala: true });
      GORSEL.ciz(c, 'begonvil_1', x0 + (x1 - x0) * 0.63, y - 24 * kb, kc * 0.55);
    } else { GORSEL.ciz(c, 'begonvil_1', x0 + D * 0.12, y - 17 * kb, kc * 0.72); GORSEL.ciz(c, 'begonvil_1', x1 - D * 0.12, y - 17 * kb, kc * 0.72, { aynala: true }); }
    if (V.mod === 'genis' && x0 > 330) {                                    // çok geniş ekran: yanlarda uçuşan çarşaflar
      const k = kis((x0 - 60) / 330, 0.7, 1.7), yy = V.ust + V.h * 0.10;
      for (const s of [-1, 1]) { const ox = s < 0 ? (x0 - 40) / 2 : V.w - (V.w - x1 - 40) / 2; c.strokeStyle = '#b08a57'; c.lineWidth = 5; c.beginPath(); c.moveTo(s < 0 ? -5 : x1 + tas, yy - 6); c.quadraticCurveTo(ox, yy + 8, s < 0 ? x0 - tas : V.w + 5, yy - 6); c.stroke(); GORSEL.ciz(c, 'carsaf_ucan', ox, yy, k * 0.86, { aynala: s > 0 }); for (const q of [-1, 1]) GORSEL.ciz(c, 'mandal_' + (q < 0 ? 0 : 1), ox + q * 100 * k, yy, k); }
    }
  }

  /* ── Köpükler: görünen küme. Kural anında değişir, buradaki köpük olayını sonradan oynar ── */
  const KP = new Map(), YUKSEL = 0.55;                                     // köpüğün leğenden yerine çıkışı, saniye
  const olcek = () => V.D * 0.94 / 64;
  function kur(L, hemen) {                                                 // yeni tahta: köpükler leğenden yükselir
    KP.clear();
    L.slice().sort((a, b) => a.r - b.r || a.c - b.c).forEach((b, i) => KP.set(b.id, { b, h: b.h, t: hemen || AZ.matches ? 9 : -i * 0.02, sars: 0, parla: 0, faz: (b.id * 1.7) % 6.28, cesit: (b.id * 7) % 3, buyu: 1 }));
  }
  const PATLAK = [], UCAN = [], HARFLER = [], TANE = [], ETIKET = [], ATIS = [];
  const temizle = () => { KP.clear(); for (const h of HARFLER) h.e.remove(); for (const L of [PATLAK, UCAN, HARFLER, TANE, ETIKET, ATIS]) L.length = 0; };
  function konum(k, t) {
    const [x, y] = yeri(k.b);
    if (k.t >= YUKSEL) return [x + esinti(k.b) * Math.min(1, k.t - YUKSEL) + (AZ.matches ? 0 : Math.sin(t * 1.1 + k.faz) * V.D * 0.012), y + (AZ.matches ? 0 : Math.cos(t * 0.9 + k.faz * 1.3) * V.D * 0.016)];
    const u = kis(k.t / YUKSEL, 0, 1), e = 1 - (1 - u) ** 3, sx = V.ring.x + Math.sin(k.faz * 3) * V.D * 0.9, sy = V.yer - 58 * V.kt;
    return [sx + (x - sx) * e + Math.sin(u * 5 + k.faz) * V.D * 0.22 * (1 - u), sy + (y - sy) * e];
  }
  function kopukCiz(c, x, y, k, cesit, alfa) {
    if (GORSEL.ciz(c, 'kopuk_' + cesit, x, y, k, alfa === undefined ? null : { alfa })) return;
    c.save(); if (alfa !== undefined) c.globalAlpha = alfa;
    c.fillStyle = 'rgba(255,255,255,.72)'; c.strokeStyle = '#7d86c9'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 31 * k, 0, 7); c.fill(); c.stroke(); c.restore();
  }
  function harfCiz(c, h, x, y, boy, renk) { c.font = `600 ${boy}px Fredoka, Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = renk || YAZI; c.fillText(h, x, y + boy * 0.27); }

  /** Zıp üfler: köpük tanesi yolu izler, varınca (vardı) çağrılır. noktalar: tahta birimi */
  function ates(noktalar, vardi) {
    const P = noktalar.map((q) => ekr(q[0], q[1])); let uz = 0;
    for (let i = 1; i < P.length; i++) uz += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    ATIS.push({ P, uz, t: 0, sure: AZ.matches ? 0.05 : kis(uz / (V.D * 26), 0.12, 0.42), vardi });
    zipUfle(P);
  }
  function patlat(b, gecikme) { const k = KP.get(b.id); if (!k) return; KP.delete(b.id); const [x, y] = konum(k, saat); PATLAK.push({ x, y, t: -(gecikme || 0), k: olcek(), cesit: k.cesit, h: k.h }); return [x, y]; }
  function ucur(b) { const k = KP.get(b.id); if (!k) return; KP.delete(b.id); const [x, y] = konum(k, saat); UCAN.push({ x, y, t: 0, k: olcek(), cesit: k.cesit, h: k.h, vx: (Math.random() - 0.5) * V.D * 1.4, faz: Math.random() * 6 }); }
  /** Harf köpükten çamaşıra uçar: çamaşırlar sayfa öğesi olduğundan harf de öyledir (tuvalde kalsa arkalarından geçerdi) */
  function harfUcur(h, x, y, x2, y2, kondu, gecikme) {
    const e = document.createElement('span'); e.className = 'ucanHarf'; e.lang = 'en'; e.textContent = h; e.style.fontSize = Math.round(V.D * 0.56) + 'px'; e.style.visibility = 'hidden'; document.body.append(e);
    HARFLER.push({ e, h, x, y, x2, y2, t: -(gecikme || 0), sure: AZ.matches ? 0.05 : 0.42, kondu });
  }
  function degis(b) { const k = KP.get(b.id); if (!k) return; k.h = b.h; k.kopur = 0.5; }
  function sars(b) { const k = KP.get(b.id); if (k) k.sars = 0.5; }
  function serp(ad, n, x, y, yay) { if (AZ.matches) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = yay * (0.35 + Math.random() * 0.65); TANE.push({ ad: ad + '_' + Math.floor(Math.random() * (ad === 'konfeti' ? 6 : ad === 'kiraz' ? 2 : 3)), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - yay * 0.5, g: ad === 'parilti' ? 0 : V.h * 0.55, don: a, vd: (Math.random() - 0.5) * 8, t: 0, son: ad === 'parilti' ? 0.6 : 1.9, k: ad === 'parilti' ? 0.7 * V.kz / 1.7 : ad === 'kiraz' ? 0.65 : 1.1 }); } }
  /** Yukarıdan süzülen begonvil yaprakları */
  function yaprakYagdir(n) { if (AZ.matches) return; for (let i = 0; i < n; i++) TANE.push({ ad: 'kiraz_' + (i % 2), x: Math.random() * V.w, y: -20 - Math.random() * V.h * 0.5, vx: (Math.random() - 0.3) * 40, vy: V.h * (0.22 + Math.random() * 0.2), g: 0, don: Math.random() * 6, vd: (Math.random() - 0.5) * 4, t: 0, son: 4, k: 0.55 + Math.random() * 0.4 }); }
  /** kac: örtülmeyecek köpüğün yeri [x, y]; yazı ona değecekse yana kayar */
  function etiket(s, x, y, sure, renk, kac) { for (let i = ETIKET.length - 1; i >= 0; i--) if (Math.abs(ETIKET[i].y - y) < 40) ETIKET.splice(i, 1); ETIKET.push({ s, x, y, t: 0, son: sure || 1.4, renk: renk || '#2b2350', kac }); }

  /* ── Zıp ── GOV: gövdenin halkaya göre yeri (çizim pikseli); poz değişince gövde sıçramaz, yana kayar */
  const GOV = { zip_dur_0: [16.5, 38], zip_dur_1: [16.5, 38], zip_ufle_orta: [-17, 40], zip_ufle_yan: [-25, 33], zip_sevinc_0: [22, 42], zip_sevinc_1: [19, 44], zip_sasir: [18, 35] };
  const Z = { poz: 'zip_dur_0', t: 0, sure: 0, yan: 1, bx: 0, kur: false };
  function zipUfle(P) { const dx = P[1][0] - P[0][0], dy = P[0][1] - P[1][1], c = dx / Math.hypot(dx, dy); if (Math.abs(c) > 0.18) Z.yan = c > 0 ? -1 : 1; Z.poz = Math.abs(c) > 0.62 ? 'zip_ufle_yan' : 'zip_ufle_orta'; Z.t = 0; Z.sure = 0.34; }
  function zipHis(ad, sure) { Z.poz = ad; Z.t = 0; Z.sure = sure; }
  function zipCiz(c, dt, t) {
    Z.t += dt; const k = V.kz, rx = V.ring.x, ry = V.ring.y;
    let poz = Z.poz;
    if (Z.sure && Z.t > Z.sure) { Z.poz = poz = 'zip_dur_0'; Z.sure = 0; }
    if (poz === 'sevinc') poz = AZ.matches ? 'zip_sevinc_0' : 'zip_sevinc_' + (Math.floor(Z.t / 0.22) % 2);
    if (poz === 'zip_dur_0' && t % 3.4 < 0.16) poz = 'zip_dur_1';
    const hedef = 17 * Z.yan; Z.bx = Z.kur ? Z.bx + (hedef - Z.bx) * Math.min(1, dt * 16) : hedef; Z.kur = true;
    const g = GOV[poz], ayna = Math.sign(g[0]) !== Z.yan, zip = poz === 'zip_sevinc_1' ? -7 * k : 0, sal = AZ.matches ? 0 : Math.sin(t * 2.2) * 0.5 * k;
    const x = rx + (Z.bx - (ayna ? -g[0] : g[0])) * k, y = ry + (40 - g[1]) * k + zip + sal;
    if (!GORSEL.ciz(c, poz, x, y, k, ayna ? { aynala: true } : null)) { c.fillStyle = '#ee7a26'; c.beginPath(); c.arc(rx + Z.bx * k, ry + 16 * k, 14 * k, 0, 7); c.fill(); c.strokeStyle = '#3fa7d6'; c.lineWidth = 4; c.beginPath(); c.arc(rx, ry, 10 * k, 0, 7); c.stroke(); }
    // leğen ve taşan köpük
    const kt = V.kt, ly = V.yer, nef = AZ.matches ? 0 : Math.sin(t * 1.7) * 0.035;
    c.fillStyle = 'rgba(90,70,60,.20)'; c.beginPath(); c.ellipse(rx, ly + 1, 92 * kt, 9 * kt, 0, 0, 7); c.fill();
    if (!GORSEL.ciz(c, 'legen', rx, ly - 5 * kt, kt)) { c.fillStyle = '#3fa7d6'; c.beginPath(); c.roundRect(rx - 100 * kt, ly - 60 * kt, 200 * kt, 60 * kt, 16 * kt); c.fill(); }
    GORSEL.ciz(c, 'legen_kopuk_0', rx - 66 * kt, ly - 57 * kt, kt * 0.95 * (1 + nef)); GORSEL.ciz(c, 'legen_kopuk_1', rx + 68 * kt, ly - 56 * kt, kt * 0.9 * (1 - nef));
  }

  /* ── Nişan yolu: noktalar çarpacağı köpükte biter ── */
  function yolCiz(c, r, t) {
    const P = r.noktalar.map((q) => ekr(q[0], q[1])); if (r.hedef) P[P.length - 1][0] += esinti(r.hedef);
    const ad = Math.max(9, V.D * 0.24), b = Math.max(2.5, V.D * 0.052);
    let kay = AZ.matches ? ad : (t * V.D * 1.3) % ad;
    for (let i = 1; i < P.length; i++) {
      const [x, y] = P[i - 1], dx = P[i][0] - x, dy = P[i][1] - y, uz = Math.hypot(dx, dy); let s = kay;
      for (; s < uz; s += ad) { if (i === 1 && s < V.D * 0.3) continue; const px = x + dx * s / uz, py = y + dy * s / uz; c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, b + 1.8, 0, 7); c.fill(); c.fillStyle = '#b52e72'; c.beginPath(); c.arc(px, py, b, 0, 7); c.fill(); }
      kay = s - uz;
      if (i < P.length - 1) { c.fillStyle = '#ffc864'; c.strokeStyle = '#8a5a00'; c.lineWidth = 2; c.beginPath(); c.arc(P[i][0] + (dx > 0 ? V.D * 0.2 : -V.D * 0.2), P[i][1], b * 1.9, 0, 7); c.fill(); c.stroke(); }
    }
  }
  function halka(c, x, y, r, renk, kal) { c.strokeStyle = '#fff'; c.lineWidth = kal + 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = renk; c.lineWidth = kal; c.stroke(); }

  /** G: { ip, oyunda, hedef (nişandaki/klavyedeki köpük), yol, ipucu (köpük), el (köpük) } */
  function ciz(c, G, dt) {
    saat += dt; const t = saat; V.ruzgar = G.oyunda && G.ip === 3;
    sahne(G.ip, G.oyunda);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(SAHNE, 0, 0); c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    const ok = olcek(), hb = Math.round(V.D * 0.56);
    if (G.oyunda && G.yol) yolCiz(c, G.yol, t);
    zipCiz(c, dt, t);
    for (const k of KP.values()) {
      k.t += dt; if (k.t < 0) continue;
      let [x, y] = konum(k, t), s = ok * kis(0.35 + k.t * 1.6, 0.35, 1);
      if (k.sars > 0) { k.sars -= dt; x += Math.sin(k.sars * 46) * V.D * 0.09 * Math.max(0, k.sars * 2); }
      const secili = G.hedef && G.hedef.id === k.b.id, ip = G.ipucu && G.ipucu.id === k.b.id;
      k.buyu += ((secili ? 1.13 : 1) - k.buyu) * Math.min(1, dt * 18); s *= k.buyu;
      if (ip && !AZ.matches) { s *= 1 + 0.05 * Math.sin(t * 6); x += Math.sin(t * 9) * V.D * 0.015; }
      if (k.t >= 0.4 && ip) halka(c, x, y, 33 * s, '#f5a614', Math.max(4, V.D * 0.075));
      kopukCiz(c, x, y, s, k.cesit);
      if (secili) halka(c, x, y, 32 * s, '#2b6cb0', Math.max(3, V.D * 0.05));
      harfCiz(c, k.h, x, y, hb * (s / ok));
      if (k.kopur > 0) { k.kopur -= dt; const u = k.kopur / 0.5; GORSEL.ciz(c, 'legen_kopuk_0', x, y, ok * 1.05 * Math.min(1, u * 2.4), { alfa: Math.min(1, u * 2) }); }
    }
    for (const p of UCAN) { p.t += dt; const u = p.t / 1.1; if (u >= 1) continue; const x = p.x + p.vx * p.t + Math.sin(p.t * 6 + p.faz) * V.D * 0.1, y = p.y - V.D * 3.4 * p.t * (0.5 + p.t), a = 1 - u * u; kopukCiz(c, x, y, p.k * (1 - 0.2 * u), p.cesit, a); c.globalAlpha = a; harfCiz(c, p.h, x, y, hb * (1 - 0.2 * u)); c.globalAlpha = 1; }
    for (const p of PATLAK) { p.t += dt; if (p.t < 0) { kopukCiz(c, p.x, p.y, p.k, p.cesit); harfCiz(c, p.h, p.x, p.y, hb); continue; } const i = Math.floor(p.t / 0.085); if (i < 3 && !GORSEL.ciz(c, 'kopuk_pat_' + i, p.x, p.y, p.k * (1.02 + p.t))) { c.strokeStyle = 'rgba(125,134,201,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 34 * p.k * (1 + p.t), 0, 7); c.stroke(); } }
    for (const a of ATIS) {
      a.t += dt; let s = kis(a.t / a.sure, 0, 1) * a.uz, i = 1;
      for (; i < a.P.length - 1; i++) { const u = Math.hypot(a.P[i][0] - a.P[i - 1][0], a.P[i][1] - a.P[i - 1][1]); if (s <= u) break; s -= u; }
      const [x, y] = a.P[i - 1], u = Math.hypot(a.P[i][0] - x, a.P[i][1] - y) || 1;
      const px = x + (a.P[i][0] - x) * Math.min(1, s / u), py = y + (a.P[i][1] - y) * Math.min(1, s / u);
      for (let q = 0; q < 3; q++) kopukCiz(c, px - (a.P[i][0] - x) / u * V.D * 0.26 * q + Math.sin(a.t * 40 + q * 2) * V.D * 0.05, py - (a.P[i][1] - y) / u * V.D * 0.26 * q, ok * (0.42 - 0.11 * q), q % 3);
      if (a.t >= a.sure) { a.bitti = true; a.vardi(); }
    }
    for (const h of HARFLER) {
      h.t += dt; const u = kis(h.t / h.sure, 0, 1), e = u * u * (3 - 2 * u), x = h.x + (h.x2 - h.x) * e, y = h.y + (h.y2 - h.y) * e - Math.sin(u * Math.PI) * V.D * 0.35, b = 1 + 0.35 * Math.sin(u * Math.PI);
      if (h.t < 0) continue;
      h.e.style.visibility = ''; h.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${b.toFixed(3)})`;
      if (u >= 1) { h.bitti = true; h.e.remove(); h.kondu(); }
    }
    if (G.el) { const k = KP.get(G.el.id); if (k && k.t > 0.7) { const [x, y] = konum(k, t), u = (t - G.elT) % 3, bas = AZ.matches ? 0 : u < 0.5 ? 1 - u / 0.5 : u < 0.62 ? 0 : u < 0.8 ? 0 : Math.min(1, (u - 0.8) / 0.5), kk = V.D / 62; if (u > 0.5 && u < 1.0) halka(c, x, y, V.D * (0.36 + (u - 0.5) * 0.5), `rgba(181,46,114,${1 - (u - 0.5) * 2})`, 3); GORSEL.ciz(c, 'el', x + V.D * 0.10, y + V.D * (0.16 + bas * 0.55), kk * 1.15); } }
    for (const p of TANE) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.don += p.vd * dt; GORSEL.ciz(c, p.ad, p.x, p.y, p.k, { don: p.don, alfa: kis((p.son - p.t) / 0.5, 0, 1) }); }
    for (const e of ETIKET) {
      e.t += dt; const a = Math.min(1, e.t / 0.1, (e.son - e.t) / 0.25), b = kis(V.D * 0.40, 18, 34); if (a <= 0) continue;
      c.save(); c.globalAlpha = a; c.font = `600 ${b}px Fredoka, Nunito, sans-serif`; const g = c.measureText(e.s).width + b * 1.2, sig = (q) => kis(q, V.x0 + g / 2 + 4, V.w - g / 2 - 4), yk = b * 1.62; let x = sig(e.x);
      if (e.kac && Math.abs(e.y - e.kac[1]) < yk / 2 + V.D * 0.52) { const u = g / 2 + V.D * 0.52, yon = x < e.kac[0] ? -1 : 1, deger = (q) => Math.abs(q - e.kac[0]) < u - 1; if (deger(x)) { x = sig(e.kac[0] + yon * u); if (deger(x)) x = sig(e.kac[0] - yon * u); } }
      c.fillStyle = e.renk; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - g / 2, e.y - yk / 2, g, yk, yk / 2); c.fill(); c.stroke();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(e.s, x, e.y + b * 0.05); c.restore();
    }
    for (const L of [PATLAK, UCAN, ATIS, HARFLER, TANE, ETIKET]) for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (q.bitti || (L === PATLAK && q.t > 0.26) || (L === UCAN && q.t > 1.1) || (q.son && q.t >= q.son)) L.splice(i, 1); }
  }

  /* ── DOM parçaları: beyaz çamaşır verilen renge boyanır (çarpma), adresi saklanır ── */
  const BOYALI = {};
  function parcaUrl(ad, renk) {
    const iz = ad + (renk || '');
    if (BOYALI[iz]) return BOYALI[iz];
    const p = GORSEL.olcu(ad), r = GORSEL.resim(ad.startsWith('mandal') ? 'kopuk' : 'bez');
    if (!p || !r) return '';
    const o = ad.startsWith('mandal') ? 3 : 2.6, c = document.createElement('canvas'); c.width = Math.round(p.w * o); c.height = Math.round(p.h * o);
    const x = c.getContext('2d'); GORSEL.ciz(x, ad, -p.x * o, -p.y * o, o);
    if (renk) { x.globalCompositeOperation = 'multiply'; x.fillStyle = renk; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; GORSEL.ciz(x, ad, -p.x * o, -p.y * o, o); }
    return (BOYALI[iz] = `url(${c.toDataURL('image/png')})`);
  }
  return { V, KP, GORSEL, AZ, yerlesim, ekr, yeri, konum: (b) => { const k = KP.get(b.id); return k ? konum(k, saat) : yeri(b); }, aci, bul, kur, temizle, ates, patlat, ucur, harfUcur, degis, sars, serp, yaprakYagdir, etiket, zipHis, ciz, parcaUrl, get saat() { return saat; }, get mesgul() { return ATIS.length + HARFLER.length; }, ETIKET };
})();
