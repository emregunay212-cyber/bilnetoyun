'use strict';
// Bütün çizimler: Zıp'ın yüzleri ve bölüm sonunda sevinen hâli (Blender: tools/blender/oyunlar/patidoku.py), fare, palamut, parçacıklar.
globalThis.Art = (() => {
  const RESIM = '../../assets/images/oyun/patidoku/', PALAMUT = '../../assets/images/oyun/zipla-topla/palamut.webp';
  // Yüzler zip.webp'te yan yana (patidoku-paketle.py SIRA). Kare 100×100'lük çizimden biraz taşar: kulakları karenin üstüne çıkar.
  const YUZ = { 0: 0, 1: 1, 2: 3, 3: 0, 4: 4, joy: 5, sing: 5, no: 6, sad: 7 }, EN = 97.17;
  const kare = (dosya, adet, i, en, x, y, w, h) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${en} 100" preserveAspectRatio="none" style="width:${w}px;height:${h}px;overflow:hidden"><image style="--en:${-en}px" href="${RESIM}${dosya}.webp" x="${-i * en}" width="${en * adet}" height="100" preserveAspectRatio="none"/></svg>`;
  // Tahtadaki Zıp 5 saniyede bir sağa sola bakar, göz kırpar (style.css .live); buyuk: ana ekrandaki büyük çizim
  const live = (delay, buyuk = false) => `<svg class="cat live" style="--dl:${delay}s" viewBox="0 0 100 100" aria-hidden="true">${buyuk ? kare('zip-buyuk', 4, 0, 88.59, 5, -2, 90, 101.6) : kare('zip', 8, 0, 91.67, 1.4, -5, EN, 106)}</svg>`;
  const cat = (f = 0, cls = '') => `<svg class="cat ${cls}" viewBox="0 0 100 100" aria-hidden="true">${kare('zip', 8, YUZ[f], 91.67, 1.4, -5, EN, 106)}</svg>`;
  // An X drawn in two strokes, as with a brush
  const mark = (bad, wait = 0) => `<svg class="m${bad ? ' bad' : ''}" style="--w:${wait}ms" viewBox="0 0 40 40" aria-hidden="true"><path pathLength="1" d="M10 10L30 30"/><path pathLength="1" d="M30 10L10 30"/></svg>`;
  const heart = `<svg class="heart" viewBox="0 0 40 40" aria-hidden="true"><path class="whole" d="M20 35C-6 18 8 1 20 11C32 1 46 18 20 35Z"/><g class="split"><path class="hl" d="M19 34C-6 18 7 1 19 10L15 17L21 21L16 26Z"/><path class="hr" d="M21 34C46 18 33 1 21 10L18 16L25 21L19 26Z"/></g></svg>`;
  const flame = '<svg class="flame" viewBox="0 0 24 28" aria-hidden="true"><path d="M13 1Q14 7 18 11Q23 16 20 22Q17 27 12 27Q5 27 3 21Q2 15 7 11Q8 14 10 14Q9 6 13 1Z" fill="currentColor"/><path d="M12 25Q7 24 8 19Q10 17 12 14Q16 18 16 21Q15 25 12 25Z" fill="#ffe3d2"/></svg>';
  const paw = n => `<svg viewBox="0 0 120 116" aria-hidden="true"><path d="M60 6Q74 4 80 18Q98 14 104 30Q118 38 112 56Q118 80 98 92Q90 112 60 110Q30 112 22 92Q2 80 8 56Q2 38 16 30Q22 14 40 18Q46 4 60 6Z" fill="#ffc23a" stroke="#fff1a8" stroke-width="2"/><path d="M60 14Q70 13 74 27Q92 22 96 36Q109 43 104 57Q108 76 92 86Q84 103 60 101Q36 103 28 86Q12 76 16 57Q11 43 24 36Q28 22 46 27Q50 13 60 14Z" fill="#f4632a"/><text x="60" y="76" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="${n > 99 ? 38 : 50}" fill="#fff" stroke="#b83c0e" stroke-width="5" paint-order="stroke">${n}</text></svg>`;
  const thumb = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 22L23 5Q25 2 28.500 4Q32 6 31 11L29 18H39Q44 18 43.500 23L41 38Q40 43 35 43H20L15 40Z" fill="#ffc93c" stroke="#b8730c" stroke-width="2" stroke-linejoin="round"/><path d="M31 25H42M30 31H41M30 37H40" stroke="#d9920f" stroke-width="2" stroke-linecap="round"/><rect x="4" y="21" width="12" height="22" rx="4" fill="#ff8f2e" stroke="#b8730c" stroke-width="2"/></svg>';
  const mouse = `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#6d7075" stroke-width="2"><circle cx="24" cy="30" r="20" fill="#a9adb3"/><circle cx="76" cy="30" r="20" fill="#a9adb3"/></g><circle cx="24" cy="31" r="12" fill="#f4b7c0"/><circle cx="76" cy="31" r="12" fill="#f4b7c0"/><path d="M50 22C74 22 86 42 82 60C78 80 62 92 50 92S22 80 18 60C14 42 26 22 50 22Z" fill="#b9bdc3"/><path d="M50 58C66 58 70 68 66 78Q60 90 50 90T34 78C30 68 34 58 50 58Z" fill="#e8eaed"/><circle cx="37" cy="52" r="5.500" fill="#25212b"/><circle cx="63" cy="52" r="5.500" fill="#25212b"/><circle cx="39" cy="50" r="1.800" fill="#fff"/><circle cx="65" cy="50" r="1.800" fill="#fff"/><ellipse cx="50" cy="66" rx="6" ry="4.500" fill="#f08a9a"/><path d="M50 71v7M46 79h8v6h-8z" stroke="#6d7075" stroke-width="1.500" fill="#fff"/><path d="M30 68L10 64M30 74L11 77M70 68L90 64M70 74L89 77" stroke="#7d8187" stroke-width="1.700" stroke-linecap="round"/></svg>`;
  const x = (bad = false) => `<svg class="x${bad ? ' bad' : ''}" viewBox="0 0 40 40" aria-hidden="true"><path d="M10 4L20 14 30 4Q33 2 36 4T36 10L26 20 36 30Q38 33 36 36T30 36L20 26 10 36Q7 38 4 36T4 30L14 20 4 10Q2 7 4 4T10 4Z"/></svg>`;
  const palamut = `<svg viewBox="0 0 44 30" aria-hidden="true"><image href="${PALAMUT}" x="8" y="-2" width="28" height="34"/></svg>`;
  // Tahtanın üstündeki küçük işaretler: bulunan renk Zıp'ın yüzü ve o rengin noktası, bulunmayan renk sincap başı biçiminde leke
  const yuz = kare('zip', 8, 0, 91.67, 1.5, -.5, 21, 22.9);
  const head = (c, on) => `<svg viewBox="0 0 24 22" aria-hidden="true">${on ? yuz + `<circle cx="20" cy="18" r="4" fill="${c}" stroke="#fff"/>` : `<path d="M4.200 8.500Q2.600 3.600 4.300.4Q7.600 1.600 9.300 4.700Q12 4.100 14.700 4.700Q16.400 1.600 19.700.4Q21.400 3.600 19.800 8.500Q22 10.800 22 13.800Q21.600 21.500 12 21.500T2 13.800Q2 10.800 4.200 8.500Z" fill="${c}"/>`}</svg>`;
  const band = `<svg class="band" viewBox="0 0 260 300" aria-hidden="true"><g class="bh1">${kare('sevinc', 2, 0, 60.18, 36, -6, 187, 310)}</g><g class="bh2">${kare('sevinc', 2, 1, 60.18, 36, -6, 187, 310)}</g></svg>`;
  // ---- particles: spark, puff, confetti
  let cv, g, ps = [], on = false, last = 0;
  const tick = t => {
    const dt = Math.min(.04, (t - last) / 1000 || .016); last = t; const d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== innerWidth * d | 0 || cv.height !== innerHeight * d | 0) { cv.width = innerWidth * d; cv.height = innerHeight * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    ps = ps.filter(p => (p.a += dt) < p.life);
    for (const p of ps) {
      if (p.a < 0) continue; const drag = Math.exp(-p.drag * dt); p.vx *= drag; p.vy = p.vy * drag + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      const q = p.a / p.life; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.globalAlpha = Math.min(1, (1 - q) * 2.5);
      if (p.k === 'conf') { g.scale(1, Math.cos(p.a * p.spin)); g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); }
      else if (p.k === 'shard') { g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .8); }
      else if (p.k === 'paw') { const s = p.s; g.beginPath(); g.ellipse(0, s * .2, s * .5, s * .4, 0, 0, 7); for (const [u, v] of [[-.55, -.2], [-.2, -.55], [.2, -.55], [.55, -.2]]) { g.moveTo(u * s + s * .17, v * s); g.arc(u * s, v * s, s * .17, 0, 7); } g.fill(); }
      else if (p.k === 'rib') { g.strokeStyle = p.c; g.lineWidth = p.s * .7; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 48; i++) g.lineTo(Math.sin(i * .2 + p.a * 5) * p.s * 1.5, i * p.s * .19); g.stroke(); }
      else if (p.k === 'puff') { g.globalAlpha = (1 - q) * .8; g.beginPath(); g.arc(0, 0, p.s * (.5 + q), 0, 7); g.fill(); }
      else { const s = p.s * (1 - q * .6); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .35 : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
      g.restore();
    }
    if (ps.length) requestAnimationFrame(tick); else on = false;
  };
  const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const add = l => { cv ??= document.getElementById('fx'); g ??= cv.getContext('2d'); ps.push(...l); if (!on) { on = true; last = performance.now(); requestAnimationFrame(tick); } };
  const base = { vx: 0, vy: 0, a: 0, r: 0, vr: 0, drag: 3, grav: 0, spin: 0 };
  const burst = (x, y, k, n, colors, v = 180, s = 7) => add(Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + R(-.2, .2), u = R(.5, 1) * v; return { ...base, k, x, y, vx: Math.cos(a) * u, vy: Math.sin(a) * u, s: R(.6, 1.2) * s, c: pick(colors), life: R(.45, .8), vr: R(-4, 4) }; }));
  const party = () => { const C = ['#ff5a6e', '#ffd23f', '#38c6e0', '#7ddc6a', '#c46bf0', '#ff9a3d']; for (let w = 0; w < 3; w++) for (const side of [0, 1]) add(Array.from({ length: 34 }, () => ({ ...base, a: -w * .7 - R(0, .15), k: Math.random() < .75 ? 'conf' : 'spark', x: side ? innerWidth : 0, y: innerHeight * .78, vx: (side ? -1 : 1) * R(120, 760), vy: -R(500, 1250), drag: 1.1, grav: 620, s: R(6, 12), c: pick(C), life: R(2, 3.4), vr: R(-6, 6), spin: R(5, 14) }))); };
  const shards = (x, y, w, c) => add(Array.from({ length: 16 }, () => ({ ...base, k: 'shard', x: x + R(-.4, .4) * w, y: y + R(-.3, .4) * w, vx: R(-3, 3) * w, vy: R(-5, 1) * w, grav: w * 24, drag: .6, s: R(.1, .24) * w, c, life: R(.6, 1.1), vr: R(-9, 9) })));
  const paws = () => add(Array.from({ length: 16 }, (_, i) => ({ ...base, a: -R(0, .3), k: Math.random() < .7 ? 'paw' : 'spark', x: R(0, innerWidth), y: R(10, 90), vx: R(-40, 40), vy: R(-50, 10), grav: 60, drag: 1, s: R(12, 24), c: pick(['#f7a823', '#ffc64a', '#ffdf8a']), life: R(.9, 1.4), r: R(-.6, .6), vr: R(-.8, .8) })));
  const pop = (x, y) => { const C = ['#2f8df0', '#ff4f6d', '#ffc531', '#c46bf0', '#38c6e0']; add(Array.from({ length: 11 }, (_, i) => ({ ...base, k: 'rib', x, y, vx: R(40, 330), vy: -R(260, 560), grav: 420, drag: 1.2, s: R(5, 9), c: C[i % 5], life: R(1.5, 2.3), r: R(-1, 1), vr: R(-1.5, 1.5) }))); add(Array.from({ length: 70 }, () => { const a = R(-2.6, -.3), u = R(200, 900); return { ...base, k: Math.random() < .8 ? 'conf' : 'spark', x, y, vx: Math.cos(a) * u, vy: Math.sin(a) * u, grav: 300, drag: 1.5, s: R(6, 12), c: pick(C), life: R(2, 4), vr: R(-6, 6), spin: R(5, 14) }; })); };
  // A yellow comet with a tail from one point to another, then cb()
  const comet = (x0, y0, x1, y1, w, cb) => { const T = 520, t0 = performance.now(), cx = (x0 + x1) / 2 + (x1 > x0 ? 1 : -1) * w, cy = Math.max(y0, y1) - w * .2; let px = x0, py = y0; const f = t => { const q = Math.min(1, (t - t0) / T), e = q * q, x = (1 - e) ** 2 * x0 + 2 * e * (1 - e) * cx + e * e * x1, y = (1 - e) ** 2 * y0 + 2 * e * (1 - e) * cy + e * e * y1, m = Math.max(1, Math.hypot(x - px, y - py) / 5 | 0); add(Array.from({ length: m }, (_, i) => ({ ...base, k: 'puff', x: px + (x - px) * i / m, y: py + (y - py) * i / m, s: w * .13, c: i % 3 ? '#ffe833' : '#fff59a', life: .26 })).concat({ ...base, k: 'spark', x, y, s: w * .45, c: '#ffe100', life: .1 })); if (Math.random() < .5) add([{ ...base, k: 'spark', x, y, vx: R(-30, 30), vy: R(-20, 50), s: w * .1, c: '#ffd34d', life: .6 }]); px = x; py = y; q < 1 ? requestAnimationFrame(f) : cb(); }; requestAnimationFrame(f); };
  return { thumb, live, mark, heart, flame, paw, mouse, shards, paws, pop, comet, cat, yuz, x, palamut, head, band, burst, party, clear: () => { ps = []; } };
})();
