'use strict';
/* Fizik Fırlatma — sahne, nişan, sorular, bölüm akışı. Fizik js/motor.js'te (DOM'suz), bölümler js/bolumler.js'te.
   Dünya birimi u = bir kasanın kenarı; x sağa, y yukarı, sapan x = 0, zemin y = 0. Sahne her ekranda aynı ölçüdedir:
   ekran genişse yanlardan, uzunsa gökten yer eklenir; kutuların arası değişmez. */
/* global FizikMotor, BOLUMLER, OyunGorsel */
const LEVELS = BOLUMLER;
const { randInt, rand, pick, shuffle, clamp } = EduKit;
const GORSEL = OyunGorsel.ac('fizik-firlatma', { once: ['kutu', 'sahne', 'zip', 'zemin_cayir', 'ufuk_cayir'] });
const ILK_SORU = 3;             // bölüm başında üç soru = en çok üç palamut
const GECIS_MS = 2200;          // bölüm bitti yazısı → sıradaki bölüm
const PX = 32;                  // çizim pikseli / u (tools/blender/oyunlar/fizik-firlatma.py)
const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
const TEMA = {
  cayir: { gok: ['#7cc6f2', '#dff3fd'], alt: '#c98c5a', bulut: 1 },
  guz: { gok: ['#f3b27a', '#fdeccb'], alt: '#b47d59', bulut: 0.85 },
  kar: { gok: ['#8fb9ea', '#eaf4ff'], alt: '#a3b4e3', bulut: 1 },
  ay: { gok: ['#141338', '#4b4a8c'], alt: '#9ea4c7', bulut: 0 },
};

/* ── Sorular ── */
const BILGI = [
  ['Yerçekimi cisimleri nereye çeker?', 'Yere doğru', 'Göğe doğru', 'Yana doğru'],
  ['Açı 90° olursa palamut nereye gider?', 'Dik yukarı', 'Dümdüz ileri', 'Geriye'],
  ['Sapanı daha çok çekersen palamut ne yapar?', 'Daha uzağa gider', 'Daha yakına düşer', 'Hiç uçmaz'],
  ['Ay\'da yerçekimi Dünya\'ya göre nasıldır?', 'Daha az', 'Daha çok', 'Aynı'],
  ['Hangisi daha ağırdır?', 'Aynı boyda taş', 'Aynı boyda tahta', 'Aynı boyda sünger'],
  ['Hareketi yavaşlatan kuvvet hangisidir?', 'Sürtünme', 'Ses', 'Işık'],
  ['Dik açı kaç derecedir?', '90°', '45°', '180°'],
  ['45° açı, dik açının ne kadarıdır?', 'Yarısı', 'İki katı', 'Aynısı'],
  ['Gerilen lastik bırakılınca ne olur?', 'Eski hâline döner', 'Uzamaya devam eder', 'Erir'],
  ['Kulenin altındaki kutu kırılırsa üstündeki ne olur?', 'Aşağı düşer', 'Havada kalır', 'Yukarı çıkar'],
];
function ammoQ() {
  const zor = Math.min(3, Math.floor(G.lvlIdx / 3)), tur = randInt(0, 3);
  if (tur === 3) {
    const f = pick(BILGI.filter((x) => x[0] !== G.sonSoru)), o = shuffle(f.slice(1));
    G.sonSoru = f[0];
    return { q: f[0], o, a: o.indexOf(f[1]) };
  }
  let q, c;
  if (tur === 0) { const a = randInt(6, 12 + zor * 12), b = randInt(4, 12 + zor * 8); q = `${a} + ${b} = ?`; c = a + b; }
  else if (tur === 1) { const b = randInt(3, 9 + zor * 6), s = randInt(3, 10 + zor * 10); q = `${b + s} − ${b} = ?`; c = s; }
  else { const a = randInt(2, 6 + zor), b = randInt(2, 9); q = `${a} × ${b} = ?`; c = a * b; }
  const set = new Set([c]);
  while (set.size < 3) { const v = c + randInt(-4, 4); if (v > 0) set.add(v); }
  const o = shuffle([...set].map(String));
  return { q, o, a: o.indexOf(String(c)) };
}

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    ger: (p) => tone(200 + p * 2.4, 0.05, 'sine', 0.025),
    at: () => { tone(380, 0.12, 'triangle', 0.08); tone(560, 0.1, 'triangle', 0.05, 0.07); },
    carp: (g) => tone(190, 0.08, 'triangle', clamp(0.02 + g * 0.012, 0.02, 0.08)),
    kir: () => { tone(170, 0.14, 'triangle', 0.08); tone(110, 0.18, 'triangle', 0.06, 0.06); },
    yildiz: () => { tone(880, 0.1, 'triangle', 0.07); tone(1175, 0.14, 'triangle', 0.07, 0.09); },
    dogru: () => { tone(660, 0.1, 'triangle', 0.07); tone(880, 0.12, 'triangle', 0.07, 0.09); },
    yanlis: () => tone(200, 0.22, 'sine', 0.06),
    bitti: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, i * 0.12)),
  };
})();

/* ── Kayıt ── */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p) {
    try {
      const r = await window.storage.get(this.QUEUE_KEY), q = r && r.value ? JSON.parse(r.value) : [];
      q.push({ ...p, ts: Date.now() });
      while (q.length > 50) q.shift();
      await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* depolama kapalı */ }
  },
};
const STATS_KEY = 'fizikfirlatma_stats';
let STATS = { stars: {}, unlocked: 1 };   // stars: { bölüm: 0-3 }
function loadStats() {
  try {
    window.storage.get(STATS_KEY).then((r) => {
      if (r && r.value) { try { STATS = Object.assign(STATS, JSON.parse(r.value)); } catch (e) { /* bozuk kayıt */ } }
      renderMenu();
    });
  } catch (e) { /* depolama kapalı */ }
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const $ = (id) => document.getElementById(id);
const cv = $('cv'), c2 = cv.getContext('2d');
const G = {
  state: 'menu', lvlIdx: 0, lvl: LEVELS[0], D: FizikMotor.kur(LEVELS[0]),
  ammo: 0, soruKaldi: 0, atilan: 0, starsGot: 0, sonSoru: '',
  angle: 45, power: 70, drag: null, iz: [], eskiIz: [], bekle: 0, enIyi: null,
  parca: [], ucan: [], zip: 'dur', zipT: 0, t: 0, raf: 0, lastTs: 0, birikim: 0, nesil: 0,
};
const sleepTimers = new Set();
function sonra(ms, is) {                          // bölüm değişince / menüye dönülünce bekleyen iş düşer
  const nesil = G.nesil, z = setTimeout(() => { sleepTimers.delete(z); if (nesil === G.nesil) is(); }, ms);
  sleepTimers.add(z);
}
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }

/* ── Görünüş: dünya → ekran ── */
const V = { w: 0, h: 0, o: 1, s: 40, x0: 0, yer: 0 };
function layout() {
  V.w = innerWidth; V.h = innerHeight; V.o = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(V.w * V.o); cv.height = Math.round(V.h * V.o);
  cv.style.width = V.w + 'px'; cv.style.height = V.h + 'px';
  const dar = V.w < V.h, en = dar ? 16.4 : 17.6, ust = Math.min(120, V.h * 0.2);
  V.s = Math.min(V.w / en, (V.h - ust * 0.5) / 9.4);
  V.yer = V.h - Math.max(V.s * 1.35, V.h * (dar ? 0.16 : 0.13));
  V.x0 = (dar ? 3 : 3.4) + (V.w / V.s - en) * 0.36;          // sapanın solunda kalan yer (u)
}
const ex = (x) => (x + V.x0) * V.s, ey = (y) => V.yer - y * V.s;

/* ── Menü ── */
function renderMenu() {
  const g = $('lvlGrid');
  g.textContent = '';
  LEVELS.forEach((L, i) => {
    const acik = i < STATS.unlocked, st = STATS.stars[i] || 0, b = document.createElement('button');
    b.type = 'button';
    b.className = 'lvlBtn' + (acik ? '' : ' lockedL') + (acik && !st && i + 1 === STATS.unlocked ? ' sira' : '');
    b.setAttribute('aria-label', acik ? `${i + 1}. bölüm: ${L.ad}, ${st} yıldız` : `${i + 1}. bölüm kilitli`);
    if (acik) {
      b.append(String(i + 1));
      const y = document.createElement('span');
      y.className = 'y';
      for (let k = 0; k < 3; k++) { const r = document.createElement('img'); r.src = OyunGorsel.yol('ortak', 'yildiz'); r.alt = ''; if (k >= st) r.className = 'bos'; y.append(r); }
      b.append(y);
      b.addEventListener('click', () => { Ses.init(); startLevel(i); });
    } else {
      const r = document.createElement('img'); r.src = OyunGorsel.yol('ortak', 'kilit'); r.alt = '';
      b.append(r); b.disabled = true;
    }
    g.append(b);
  });
  const toplam = Object.values(STATS.stars).reduce((s, v) => s + v, 0);
  $('bestLine').textContent = toplam > 0 ? `Toplam yıldız: ${toplam} / ${LEVELS.length * 3}` : '';
}
function menuye() {
  G.nesil++;
  $('ammoVeil').classList.remove('show'); $('endVeil').classList.remove('show');
  G.state = 'menu'; G.drag = null;
  renderMenu(); show('screen-menu');
}

/* ── Bölüm ── */
function startLevel(i) {
  G.nesil++;
  Object.assign(G, {
    state: 'earn', lvlIdx: i, lvl: LEVELS[i], D: FizikMotor.kur(LEVELS[i]), ammo: 0, soruKaldi: ILK_SORU, atilan: 0, starsGot: 0,
    angle: 45, power: 70, drag: null, iz: [], eskiIz: [], bekle: 0, enIyi: null, parca: [], ucan: [], zip: 'dur', zipT: 0, birikim: 0,
  });
  GORSEL.yukle('zemin_' + G.lvl.tema); GORSEL.yukle('ufuk_' + G.lvl.tema);
  if (G.lvl.tema === 'ay') GORSEL.yukle('aykutu');
  $('endVeil').classList.remove('show');
  show('screen-game'); refreshHUD(); earnAmmo(); basla();
}
function earnAmmo() {
  G.state = 'earn';
  const q = ammoQ(), kutu = $('aqOpts');
  $('aqQ').textContent = q.q;
  $('aqBas').textContent = G.atilan ? 'Palamut bitti. Bil, bir tane daha al' : `Bil, palamudu kazan (${ILK_SORU - G.soruKaldi + 1} / ${ILK_SORU})`;
  kutu.textContent = '';
  q.o.forEach((o, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'oy-sik'; b.textContent = o;
    b.addEventListener('click', () => {
      const dogru = i === q.a;
      [...kutu.children].forEach((x, j) => { x.disabled = true; if (j === q.a) x.classList.add('right'); else if (j === i) x.classList.add('wrong'); });
      if (dogru) { G.ammo++; Ses.dogru(); } else Ses.yanlis();
      G.soruKaldi--;
      refreshHUD();
      sonra(dogru ? 650 : 1500, () => {               // yanlışta doğru şık okunacak kadar durur
        if (G.soruKaldi > 0) return earnAmmo();
        if (G.ammo <= 0) { G.soruKaldi = 1; return earnAmmo(); }
        $('ammoVeil').classList.remove('show');
        G.state = 'playing';
      });
    });
    kutu.append(b);
  });
  $('ammoVeil').classList.add('show');
}
function refreshHUD() {
  $('lvlChip').textContent = G.lvlIdx + 1;
  $('lvlAd').textContent = '. ' + G.lvl.ad;
  $('ammoChip').textContent = G.ammo;
  $('starChip').textContent = `${G.starsGot}/${G.lvl.yildizlar.length}`;
  $('aciYaz').textContent = Math.round(G.angle) + '°';
  $('kuvYaz').textContent = Math.round(G.power);
}

/* ── Atış ── */
function firlat() {
  if (G.state !== 'playing' || G.ammo <= 0) return;
  G.ammo--; G.atilan++;
  G.eskiIz = G.iz; G.iz = []; G.birikim = 0; G.bekle = 0;
  G.basta = G.starsGot;
  FizikMotor.at(G.D, G.angle, G.power);
  G.state = 'flying'; G.zip = 'at'; G.zipT = 0;
  Ses.at(); refreshHUD();
}
function sac(ad, x, y, n, guc) {
  if (DURGUN.matches) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) G.parca.push({ ad: typeof ad === 'string' ? ad : pick(ad), x: x + rand(-0.35, 0.35), y: y + rand(-0.3, 0.3), vx: rand(-1, 1) * guc, vy: rand(0.3, 1.2) * guc, a: rand(0, 6), va: rand(-7, 7), t: 0, son: rand(0.6, 1.1), k: rand(0.8, 1.2) });
}
const KIRIK = { tahta: ['kiymik_0', 'kiymik_1', 'kiymik_2'], tas: ['cakil_0', 'cakil_1'], ay: ['aykirinti_0', 'aykirinti_1'] };
function olaylar() {
  for (const o of G.D.olaylar.splice(0)) {
    if (o.tip === 'carp') { if (o.guc > 0.6) { Ses.carp(o.guc); sac('toz', o.x, o.y, 2, 0.8); } }
    else if (o.tip === 'kir') { Ses.kir(); sac(KIRIK[o.tur], o.x, o.y, Math.round(5 + o.w * o.h * 2), 3.4); sac('toz', o.x, o.y, 4, 1.2); }
    else if (o.tip === 'yildiz') { G.starsGot++; Ses.yildiz(); G.ucan.push({ x: ex(o.x), y: ey(o.y), t: 0 }); G.zip = 'sevinc'; G.zipT = 0; refreshHUD(); }
  }
}
function atisBitti() {
  if (!G.enIyi || G.starsGot - G.basta > G.enIyi.yildiz) G.enIyi = { aci: Math.round(G.angle), kuvvet: Math.round(G.power), yildiz: G.starsGot - G.basta };
  if (G.starsGot >= G.lvl.yildizlar.length) return endLevel(true);
  if (G.starsGot === G.basta) { G.zip = 'uzgun'; G.zipT = 0; }
  if (G.ammo <= 0) { G.soruKaldi = 1; G.state = 'earn'; return sonra(500, earnAmmo); }   // palamut bitince oyun bitmez
  G.state = 'playing';
}
function endLevel(hepsi) {
  G.state = 'result';
  const stars = !hepsi ? 0 : G.atilan <= G.lvl.atis ? 3 : G.atilan === G.lvl.atis + 1 ? 2 : 1;
  if ((STATS.stars[G.lvlIdx] || 0) < stars) STATS.stars[G.lvlIdx] = stars;
  if (stars > 0) STATS.unlocked = Math.max(STATS.unlocked, Math.min(LEVELS.length, G.lvlIdx + 2));
  saveStats();
  BilnetBridge.submitScore({ gameId: 'fizik-firlatma', score: G.starsGot * 200 + G.ammo * 100 + stars * 150, tier: Math.min(4, 1 + Math.floor(G.lvlIdx / 3)), stats: { level: G.lvlIdx + 1, stars, starsGot: G.starsGot } });
  if (stars > 0) { Ses.bitti(); G.zip = 'sevinc'; G.zipT = 0; }
  // Ara bölüm: pencere yok, sıradaki bölüm kendiliğinden. Pencere yalnız son bölümde (oyun bitti).
  if (stars > 0 && G.lvlIdx + 1 < LEVELS.length) {
    const sonraki = G.lvlIdx + 1;
    EduKit.toast(`Bölüm tamam! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} Sıradaki: ${sonraki + 1}. bölüm`, GECIS_MS);
    sonra(GECIS_MS, () => { if (G.state === 'result') startLevel(sonraki); });
    return;
  }
  const toplam = Object.values(STATS.stars).reduce((s, v) => s + v, 0);
  $('endTitle').textContent = stars > 0 ? 'Hepsini bitirdin!' : 'Bir daha dene!';
  $('endDetail').textContent = (stars > 0 ? `${LEVELS.length * 3} yıldızın ${toplam} tanesi senin.` : 'Yıldızları toplamak için açıyı değiştir.') +
    (G.enIyi && G.enIyi.yildiz ? ` En iyi atışın: ${G.enIyi.aci}° açı, ${G.enIyi.kuvvet} kuvvet.` : '');
  $('endVeil').classList.add('show');
}

/* ── Nişan: parmak nereden başlarsa başlasın, çekme miktarı ve yönü sayılır ── */
const cekmeBoyu = () => clamp(Math.min(V.w, V.h) * 0.34, 100, 240);
cv.addEventListener('pointerdown', (e) => {
  if (G.state !== 'playing' || G.drag || G.ammo <= 0) return;
  Ses.init();
  G.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, boy: 0, ses: 0 };
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
  cv.classList.add('cekiyor');
});
cv.addEventListener('pointermove', (e) => {
  const d = G.drag;
  if (!d || d.id !== e.pointerId) return;
  const dx = d.x - e.clientX, dy = e.clientY - d.y;
  d.boy = Math.hypot(dx, dy);
  if (d.boy < 12) return;
  G.angle = clamp(Math.atan2(dy, dx) * 180 / Math.PI, 5, 85);
  if (dx < 0 && dy <= 0) G.angle = 5;
  G.power = clamp(d.boy / cekmeBoyu() * 100, 15, 100);
  if (Math.abs(G.power - d.ses) > 6) { d.ses = G.power; Ses.ger(G.power); }
  G.zip = 'ger';
  refreshHUD();
});
function birak(e, at) {
  const d = G.drag;
  if (!d || d.id !== e.pointerId) return;
  G.drag = null; cv.classList.remove('cekiyor');
  if (at && d.boy >= 12) firlat(); else G.zip = 'dur';
}
cv.addEventListener('pointerup', (e) => birak(e, true));
cv.addEventListener('pointercancel', (e) => birak(e, false));
addEventListener('keydown', (e) => {
  if (G.state !== 'playing' || G.drag) return;
  const k = { ArrowUp: ['angle', 1, 5, 85], ArrowDown: ['angle', -1, 5, 85], ArrowRight: ['power', 2, 15, 100], ArrowLeft: ['power', -2, 15, 100] }[e.key];
  if (k) { G[k[0]] = clamp(G[k[0]] + k[1], k[2], k[3]); G.zip = 'ger'; refreshHUD(); e.preventDefault(); }
  else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && document.activeElement !== $('bQuitTop')) { firlat(); e.preventDefault(); }
});

/* ── Döngü ── */
function basla() { G.lastTs = performance.now(); if (!G.raf) G.raf = requestAnimationFrame(loop); }
function loop(ts) {
  const dt = clamp((ts - G.lastTs) / 1000, 0, 0.05);
  G.lastTs = ts; G.t += dt; G.zipT += dt;
  if (G.state !== 'menu') {
    G.birikim += dt;
    while (G.birikim >= FizikMotor.DT) {
      G.birikim -= FizikMotor.DT;
      FizikMotor.adim(G.D);
      if (G.D.palamut && G.state === 'flying') { G.izN = (G.izN || 0) + 1; if (G.izN % 6 === 0 && !G.D.palamut.carpti) G.iz.push([G.D.palamut.x, G.D.palamut.y]); }
      olaylar();
    }
    if (G.state === 'flying') {
      const hepsi = G.starsGot >= G.lvl.yildizlar.length;
      if (hepsi || !G.D.palamut) G.bekle += dt;
      if (hepsi ? G.bekle > 0.8 : (!G.D.palamut && (FizikMotor.durgun(G.D) || G.bekle > 3))) { G.D.palamut = null; atisBitti(); }
    }
    for (const p of G.parca) { p.t += dt; p.vy -= G.D.cekim * 0.7 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.a += p.va * dt; }
    G.parca = G.parca.filter((p) => p.t < p.son);
    for (const u of G.ucan) u.t += dt * 1.7;
    G.ucan = G.ucan.filter((u) => u.t < 1);
  }
  draw();
  G.raf = requestAnimationFrame(loop);
}

/* ── Çizim ── */
function gok(T) {
  const g = c2.createLinearGradient(0, 0, 0, V.yer);
  g.addColorStop(0, T.gok[0]); g.addColorStop(1, T.gok[1]);
  c2.fillStyle = g; c2.fillRect(0, 0, V.w, V.h);
}
function draw() {
  const L = G.lvl, T = TEMA[L.tema], k = V.s / PX;
  c2.setTransform(V.o, 0, 0, V.o, 0, 0);
  gok(T);
  if (L.tema === 'ay') {
    c2.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) { c2.globalAlpha = 0.35 + 0.5 * ((i * 37 % 10) / 10); c2.beginPath(); c2.arc((i * 167.3) % V.w, (i * 89.7) % (V.yer * 0.8), 1 + (i % 3) * 0.5, 0, 7); c2.fill(); }
    c2.globalAlpha = 1;
    GORSEL.ciz(c2, 'dunya', V.w * 0.8, V.h * 0.24, k * 1.5);
  } else {
    const kay = DURGUN.matches ? 0 : G.t * 5;
    [[0.1, 0.2, 1.15, 0], [0.52, 0.12, 0.85, 1], [0.86, 0.3, 1.0, 0]].forEach(([x, y, b, n], i) => {
      const gen = V.w + 260;
      GORSEL.ciz(c2, 'bulut_' + n, ((x * V.w + kay * (0.7 + i * 0.2) + 130) % gen) - 130, V.h * y, k * b, { alfa: T.bulut });
    });
  }
  const uf = GORSEL.resim('ufuk_' + L.tema), ze = GORSEL.resim('zemin_' + L.tema);
  if (uf) { const w = Math.max(V.w * 1.02, 1600 * k * 0.8), h = w * uf.height / uf.width; c2.drawImage(uf, (V.w - w) / 2, V.yer - h * 0.936 + 2, w, h); }
  c2.fillStyle = T.alt; c2.fillRect(0, V.yer + V.s * 0.3, V.w, V.h);
  if (ze) { const w = 384 * k, h = 84 * k; for (let x = (ex(0) % w) - w; x < V.w; x += w - 0.5) c2.drawImage(ze, x, V.yer - 8 * k, w, h);
    const g = c2.createLinearGradient(0, V.yer + h * 0.45, 0, V.yer - 8 * k + h);           // çizimin altı düz toprağa karışır
    g.addColorStop(0, T.alt + '00'); g.addColorStop(1, T.alt); c2.fillStyle = g; c2.fillRect(0, V.yer + h * 0.45, V.w, h); }

  // önceki atışın izi: yeni açıyı ona göre seçsin
  noktalar(G.state === 'flying' ? [] : G.iz, 'rgba(255,255,255,0.55)', 0.05);
  noktalar(G.state === 'flying' ? G.iz : [], 'rgba(255,255,255,0.9)', 0.07);

  for (const s of G.D.yildizlar) {
    if (s.alindi) continue;
    const sal = s.bagli || DURGUN.matches ? 0 : Math.sin(G.t * 2.4 + s.x) * 0.07;
    GORSEL.ciz(c2, 'yildiz', ex(s.x), ey(s.y + sal), k * 1.02, { don: DURGUN.matches ? 0 : Math.sin(G.t * 1.8 + s.x * 2) * 0.09 });
  }
  for (const b of G.D.kutular) GORSEL.ciz(c2, `${b.tip}_${b.can / b.tam <= 0.62 ? 1 : 0}`, ex(b.x), ey(b.y), k, { don: -b.a });

  sapan(k);
  const p = G.D.palamut;
  if (p) GORSEL.ciz(c2, G.starsGot > (G.basta || 0) ? 'palamut_mutlu' : 'palamut', ex(p.x), ey(p.y), k, { don: -p.a });
  for (const q of G.parca) GORSEL.ciz(c2, q.ad, ex(q.x), ey(q.y), k * q.k * (q.ad === 'toz' ? 1 + q.t : 1), { don: q.a, alfa: clamp((q.son - q.t) * 3, 0, 1) });
  // ekranın üstünden çıkan palamudun yeri
  if (p && ey(p.y) < -10) { c2.fillStyle = '#fff'; const x = ex(p.x); c2.beginPath(); c2.moveTo(x, 104); c2.lineTo(x - 11, 122); c2.lineTo(x + 11, 122); c2.fill(); }
  for (const u of G.ucan) {
    const h = $('starChip').getBoundingClientRect(), e = u.t * u.t * (3 - 2 * u.t), yay = Math.sin(u.t * Math.PI) * -60;
    GORSEL.ciz(c2, 'yildiz', u.x + (h.x - 14 - u.x) * e, u.y + (h.y + 14 - u.y) * e + yay, k * (1.3 - 0.4 * u.t));
  }
}
function noktalar(P, renk, r) {
  c2.fillStyle = renk; c2.strokeStyle = 'rgba(24,52,78,0.38)'; c2.lineWidth = 1.5;       // ince koyu kenar: karda da seçilsin
  for (const [x, y] of P) { c2.beginPath(); c2.arc(ex(x), ey(y), Math.max(1.8, r * V.s), 0, 7); c2.stroke(); c2.fill(); }
}
function sapan(k) {
  const S = FizikMotor.SAPAN, geri = G.state === 'playing' && (G.drag || G.zip === 'ger') ? 0.35 + G.power / 100 * 1.15 : 0, r = G.angle * Math.PI / 180;
  const px = S.x - Math.cos(r) * geri, py = Math.max(0.36, S.y - Math.sin(r) * geri), dolu = G.state === 'playing' && G.ammo > 0;
  zip(k);
  // sıradaki palamutlar yerde bekler
  for (let i = 0; i < G.ammo - (dolu ? 1 : 0); i++) GORSEL.ciz(c2, 'palamut', ex(-0.75 + i * 0.62), ey(0.3), k * 0.8);
  GORSEL.ciz(c2, 'sapan_arka', ex(0), ey(0), k);
  const bant = (x) => { c2.lineCap = 'round'; c2.lineWidth = 0.13 * V.s; c2.strokeStyle = '#7a3f22'; c2.beginPath(); c2.moveTo(ex(x), ey(1.98)); c2.lineTo(ex(px - Math.cos(r) * 0.2), ey(py - Math.sin(r) * 0.2)); c2.stroke(); };
  bant(0.28);
  if (dolu) {
    if (geri) {                                     // gideceği yol; son üç bölümde yalnız başı görünür
      const uzun = G.lvlIdx < LEVELS.length - 3 ? 26 : 9;
      noktalar(FizikMotor.yol(G.lvl, G.angle, G.power, uzun, 7), 'rgba(255,255,255,0.95)', 0.075);
      aciYayi(r);
    }
    GORSEL.ciz(c2, 'palamut', ex(px), ey(py), k);
  }
  GORSEL.ciz(c2, 'kese', ex(px - Math.cos(r) * (dolu ? 0.24 : 0.05)), ey(py - Math.sin(r) * (dolu ? 0.24 : 0.05)), k, { don: -r });
  bant(-0.3);
  GORSEL.ciz(c2, 'sapan_on', ex(0), ey(0), k);
}
function aciYayi(r) {                               // açının kendisi: yatay çizgi + dilim
  const x = ex(0), y = ey(1.9), R = 1.5 * V.s;
  c2.save();
  c2.fillStyle = 'rgba(255,217,122,0.45)'; c2.beginPath(); c2.moveTo(x, y); c2.arc(x, y, R, -r, 0); c2.fill();
  c2.strokeStyle = 'rgba(255,255,255,0.85)'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + R * 1.12, y); c2.stroke();
  c2.restore();
}
function zip(k) {
  const t = G.zipT;
  let ad = 'zip_dur_' + (DURGUN.matches ? 0 : Math.floor(G.t * 7) % 8);
  if (G.zip === 'ger' && G.state === 'playing') ad = 'zip_ger';
  else if (G.zip === 'at' && t < 0.7) ad = 'zip_at';
  else if (G.zip === 'sevinc' && t < 1.6) ad = 'zip_sevinc_' + (DURGUN.matches ? 1 : Math.floor(t * 10) % 6);
  else if (G.zip === 'uzgun' && t < 1.2) ad = 'zip_uzgun';
  GORSEL.ciz(c2, ad, ex(-1.75), ey(0), k * 1.25);
}

$('endMenu').addEventListener('click', menuye);
$('bQuitTop').addEventListener('click', menuye);
EduKit.onHidden(saveStats);
addEventListener('resize', layout);
layout(); loadStats(); renderMenu();
GORSEL.hazir.then(basla, basla);
