"use strict";
/* global OyunGorsel */
/* ================= STRINGS (UI metinleri — ileride i18n) ================= */
const STRINGS = {
  comboTag: m => `Seri ×${m}`,
  speedUp: 'Pençe hızlandı!',
  dynamiteGet: 'Kazma kazandın!',
  dynamiteBoom: 'Taş kırıldı!',
  resultTitleGood: 'Altın vardiya!',
  resultTitleOk: 'Vardiya bitti!',
  edu: n => `Bugün ${n} işlem çözdün!`,
  eduZero: 'Pençe hazır, işlemler seni bekliyor!',
  best: (t, s) => `${['','Etek','Yamaç','Tırmanış','Zirve'][t]} rekorun: ${s}`,
};

/* ================= CONFIG (tüm denge sabitleri — EGITSEL-OYUN-PLANI §4.1) ================= */
const CONFIG = {
  ROUND_SEC: 60,                 // tur süresi
  STONES_PER_Q: 4,               // 1 doğru + 3 çeldirici
  POINT_PER_TIER: 50,            // doğru çekme puanı = tier × 50
  COMBO_MULTS: [1, 1, 1.5, 2],   // streak 0-1 → ×1, 2 → ×1.5, 3+ → ×2 (max)
  SPEED_BONUS_STREAK: 3,         // art arda 3 doğru → kanca hızı +%20
  SPEED_BONUS: 1.2,
  DYNAMITE_EVERY: 5,             // 5 doğru cevapla 1 kazma (eski adı dinamit)
  DYNAMITE_MAX: 3,
  WRONG_WEIGHT: 2.4,             // yanlış taş bu kat yavaş gelir
  EXTEND_SPEED: 560,             // px/sn (kanca uzama)
  RETRACT_SPEED: 480,            // px/sn (boş/doğru geri sarma)
  TIERS: {                       // tier farkı: sallanma hızı + soru zorluğu
    1: { swing: 1.15, maxAng: 1.18 },
    2: { swing: 1.40, maxAng: 1.22 },
    3: { swing: 1.62, maxAng: 1.26 },
    4: { swing: 1.85, maxAng: 1.30 },
  },
};

/* ================= FALLBACK_QUESTIONS (gömülü — offline güvence)
   Kaynak: fabrika/soru-bankasi/soru-bankasi-matematik.json (kısa cevaplı seçki) ================= */
const FALLBACK_QUESTIONS = [
  {t:1,q:"6 × 7 = ?",o:["43","49","42","41"],a:2},
  {t:1,q:"5 × 6 = ?",o:["20","30","40","35"],a:1},
  {t:1,q:"46 − 18 = ?",o:["28","30","38","33"],a:0},
  {t:1,q:"18 + 69 = ?",o:["82","77","88","87"],a:3},
  {t:1,q:"34 + 28 = ?",o:["57","62","61","60"],a:1},
  {t:1,q:"6 × 6 = ?",o:["35","36","26","30"],a:1},
  {t:2,q:"6 × 12 = ?",o:["62","78","72","71"],a:2},
  {t:2,q:"6 × 6 = ?",o:["26","46","36","37"],a:2},
  {t:2,q:"38 + 20 − 6 = ?",o:["57","42","53","52"],a:3},
  {t:2,q:"10 × 8 = ?",o:["81","80","79","88"],a:1},
  {t:2,q:"9 × 11 = ?",o:["100","98","90","99"],a:3},
  {t:2,q:"12 × 9 = ?",o:["99","108","96","118"],a:1},
  {t:3,q:"6 × 7 + 39 = ?",o:["81","71","76","83"],a:0},
  {t:3,q:"9 × 9 + 15 = ?",o:["94","96","95","106"],a:1},
  {t:3,q:"3 × 3 + 31 = ?",o:["35","38","40","30"],a:2},
  {t:3,q:"8/12 kesrinin en sade hali?",o:["2/3","8/11","3/4","1/3"],a:0},
  {t:3,q:"12 × 4 = ?",o:["44","48","58","47"],a:1},
  {t:3,q:"3/6 kesrinin en sade hali?",o:["2/3","1/2","1/1","3/5"],a:1},
  {t:4,q:"6/8 kesrinin en sade hali?",o:["1/1","3/4","4/5","1/2"],a:1},
  {t:4,q:"4/10 kesrinin en sade hali?",o:["2/5","3/5","1/5","3/6"],a:0},
  {t:4,q:"4/12 kesrinin en sade hali?",o:["4/11","2/4","1/3","2/3"],a:2},
  {t:4,q:"10/12 kesrinin en sade hali?",o:["2/3","6/7","10/11","5/6"],a:3},
  {t:4,q:"6/12 kesrinin en sade hali?",o:["2/3","6/11","1/2","1/1"],a:2},
  {t:4,q:"4/6 kesrinin en sade hali?",o:["1/3","4/5","2/3","1/1"],a:2},
];

/* ================= QuestionBank =================
   1) fetch('sorular/math-tier{n}.json') denenir (ileride banka dosyaları eklenince)
   2) yoksa: prosedürel üretici (sonsuz, tekrar yok) + FALLBACK karışımı — oyun ASLA kırılmaz */
const QuestionBank = (() => {
  const { randInt: rnd, pick, shuffle } = EduKit;   // paylaşılan yardımcılar (games/_shared/edu-kit.js)
  const sgcd = (a, b) => b ? sgcd(b, a % b) : a;

  // Kısa cevaplı seçenek üretimi: doğru + 3 yakın çeldirici
  function numOpts(ans, spread){
    const set = new Set([ans]);
    let guard = 0;
    while (set.size < 4 && guard++ < 60){
      const v = ans + rnd(-spread, spread);
      if (v !== ans && v >= 0) set.add(v);
    }
    while (set.size < 4) set.add(ans + set.size);
    const o = shuffle([...set].map(String));
    return { o, a: o.indexOf(String(ans)) };
  }
  function fracOpts(num, den){
    const correct = num + '/' + den;
    const set = new Set([correct]);
    let guard = 0;
    while (set.size < 4 && guard++ < 60){
      const v = rnd(1, den + 2) + '/' + rnd(2, den + 4);
      if (v !== correct) set.add(v);
    }
    const o = shuffle([...set]);
    return { o, a: o.indexOf(correct) };
  }

  // Prosedürel üretici — tier başına ayrı zorluk (Etek/Yamaç/Tırmanış/Zirve)
  // kesir ve yüzde okunuşunun eki: 1/2'si, 1/4'ü, %10'u, %25'i, %50'si
  const EK = { 2: 'si', 4: 'ü', 5: 'i', 10: 'u', 25: 'i', 50: 'si' };
  const PROC = {
    1: () => {
      const k = rnd(0, 2);
      if (k === 0){ const a = rnd(2, 9), b = rnd(2, 9); return { q: `${a} + ${b} = ?`, ...numOpts(a + b, 4) }; }
      if (k === 1){ const a = rnd(5, 18), b = rnd(1, a); return { q: `${a} − ${b} = ?`, ...numOpts(a - b, 4) }; }
      const a = rnd(2, 5), b = rnd(2, 5); return { q: `${a} × ${b} = ?`, ...numOpts(a * b, 5) };
    },
    2: () => {
      const k = rnd(0, 2);
      if (k === 0){ const a = rnd(12, 60), b = rnd(12, 39); return { q: `${a} + ${b} = ?`, ...numOpts(a + b, 9) }; }
      if (k === 1){ const a = rnd(2, 9), b = rnd(2, 9); return { q: `${a} × ${b} = ?`, ...numOpts(a * b, 8) }; }
      const b = rnd(2, 9), c = rnd(2, 9); return { q: `${b * c} ÷ ${b} = ?`, ...numOpts(c, 4) };
    },
    3: () => {
      const k = rnd(0, 3);
      if (k === 0){ const a = rnd(6, 15), b = rnd(3, 9); return { q: `${a} × ${b} = ?`, ...numOpts(a * b, 14) }; }
      if (k === 1){ const b = rnd(3, 9), c = rnd(4, 15); return { q: `${b * c} ÷ ${b} = ?`, ...numOpts(c, 5) }; }
      if (k === 2){ const den = pick([2, 4, 5, 10]), n = den * rnd(2, 9); return { q: `${n} sayısının 1/${den}'${EK[den]}?`, ...numOpts(n / den, 5) }; }
      const m = rnd(2, 5), nu = rnd(1, 4) * m, de = rnd(nu / m + 1, 6) * m, g = sgcd(nu, de);
      return { q: `${nu}/${de} kesrinin en sade hali?`, ...fracOpts(nu / g, de / g) };
    },
    4: () => {
      const k = rnd(0, 3);
      if (k === 0){ const a = rnd(3, 9), b = rnd(3, 9), c = rnd(5, 30); return { q: `${a} × ${b} + ${c} = ?`, ...numOpts(a * b + c, 12) }; }
      if (k === 1){ const p = pick([10, 25, 50]), base = (100 / p) * rnd(2, 9); return { q: `${base} sayısının %${p}'${EK[p]}?`, ...numOpts(base * p / 100, 7) }; }
      if (k === 2){ const b2 = rnd(2, 6), e = rnd(2, 3); return { q: `${b2}${e === 2 ? '²' : '³'} = ?`, ...numOpts(Math.pow(b2, e), 11) }; }
      const m = rnd(2, 6), nu = rnd(1, 5) * m, de = rnd(nu / m + 1, 7) * m, g = sgcd(nu, de);
      return { q: `${nu}/${de} kesrinin en sade hali?`, ...fracOpts(nu / g, de / g) };
    },
  };

  let bank = null;          // fetch ile yüklenirse {t,q,o,a} dizisi
  const asked = new Set();  // oturum içi tekrar engelleme

  async function load(tier){
    bank = null;
    try {
      const r = await fetch(`sorular/math-tier${tier}.json`, { cache: 'no-store' });
      if (r.ok){
        const j = await r.json();
        if (Array.isArray(j) && j.length) bank = j;
      }
    } catch (e) { /* offline / dosya yok → prosedürel + fallback */ }
  }
  function next(tier){
    // %25 gömülü gerçek banka sorusu (tekrarsız), gerisi prosedürel
    const pool = (bank || FALLBACK_QUESTIONS).filter(x => (x.t || tier) === tier && !asked.has(x.q));
    if (pool.length && Math.random() < 0.25){
      const q = pick(pool);
      asked.add(q.q);
      return { q: q.q, o: q.o.slice(), a: q.a };
    }
    let g, guard = 0;
    do { g = PROC[tier](); } while (asked.has(g.q) && guard++ < 25);
    asked.add(g.q);
    return g;
  }
  function reset(){ asked.clear(); }
  return { load, next, reset };
})();

/* ================= Audio (Web Audio sentez — ses dosyası yok) ================= */
const Audio2 = (() => {
  const { init, tone } = EduKit.audio;   // tek AudioContext + ilk jestte resume (games/_shared/edu-kit.js)
  return {
    init,
    drop:    () => tone(300, 0.09, 'square', 0.04),
    grab:    () => tone(180, 0.12, 'square', 0.05),
    correct: () => { tone(660, 0.1, 'triangle', 0.07); tone(880, 0.14, 'triangle', 0.07, 0.1); },
    wrong:   () => tone(150, 0.3, 'sawtooth', 0.05),
    combo:   () => { tone(700, 0.08, 'triangle', 0.06); tone(900, 0.08, 'triangle', 0.06, 0.08); tone(1100, 0.1, 'triangle', 0.06, 0.16); },
    dyn:     () => { tone(90, 0.35, 'sawtooth', 0.09); tone(60, 0.4, 'square', 0.07, 0.05); },
    tick:    () => tone(840, 0.05, 'square', 0.03),
    fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.07, i * 0.13)),
  };
})();

/* ================= Bridge (EGITSEL-OYUN-PLANI §6.1 — meta katman v1 stub)
   Skorlar localStorage kuyruğuna yazılır; meta katman v1 backend bağlanınca
   sendToBackend gerçek yazıma çevrilir, oyun dosyasına dokunulmaz. ================= */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(payload){
    const rec = { ...payload, ts: Date.now() };
    try {
      const r = await window.storage.get(this.QUEUE_KEY);
      const q = r && r.value ? JSON.parse(r.value) : [];
      q.push(rec);
      while (q.length > 50) q.shift();   // kuyruk sınırı
      await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) {}
  },
  flushQueue(){ /* meta katman v1: backend bağlanınca doldurulacak */ },
};

/* ================= İstatistik (kalıcı — meta katman okuyacak) ================= */
const STATS_KEY = 'bilgimadenci_stats';
let STATS = { plays: 0, correct: 0, wrong: 0, bestCombo: 0, best: { 1: 0, 2: 0, 3: 0, 4: 0 } };
function loadStats(){
  try { window.storage.get(STATS_KEY).then(r => {
    if (r && r.value){ try { STATS = Object.assign(STATS, JSON.parse(r.value)); } catch (e) {} }
    refreshBestLine();
  }); } catch (e) {}
}
function saveStats(){ try { window.storage.set(STATS_KEY, JSON.stringify(STATS)); } catch (e) {} }

/* ================= Game (state machine: menu → playing → paused → result) ================= */
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx2 = cv.getContext('2d');

const G = {
  state: 'menu', tier: 1,
  score: 0, timeLeft: CONFIG.ROUND_SEC,
  correct: 0, wrong: 0, streak: 0, bestStreak: 0,
  dynamite: 0, sinceDyn: 0,
  hook: { ang: 0, t: 0, mode: 'swing', len: 0, carrying: null, dir: { x: 0, y: 1 } },
  stones: [], cur: null,
  particles: [], fx: [],
  lastTs: 0, raf: 0, secAcc: 0,
  W: 0, H: 0, py: 0, hiz: 1, mucevher: [], kazma: null,   // yalnız görünüm
};

/* Tuval bütün ekrandır; göstergeler üstünde yüzer. Çıkrığın makarası (kancanın döndüğü yer) göstergelerin altında kalır.
   Eskiden tuval gösterge çubuğunun altında başlıyordu: iniş/çekiş süresi aynı kalsın diye hız yeni derinliğe göre ölçülür. */
function resize(){
  const eW = G.W, eH = G.H, eP = G.py, o = Math.min(2, devicePixelRatio || 1);
  G.W = innerWidth; G.H = innerHeight;
  cv.width = Math.round(G.W * o); cv.height = Math.round(G.H * o);
  const ust = G.W < 760 ? 108 : G.H < 480 ? 46 : 58;
  G.k = Math.max(0.8, Math.min(1.9, G.H / 440, G.W / 330));
  G.py = Math.round(ust + 56 * G.k);
  G.hiz = (G.H - G.py) / Math.max(220, G.H - 83 - 14);
  if (eW) for (const s of G.stones){ s.x *= G.W / eW; s.y = G.py + (s.y - eP) * (G.H - G.py) / Math.max(1, eH - eP); }
  zeminHazirla();
}
/* ---- Taş yerleşimi: alt %58'lik alana, çakışmasız ---- */
/* Doğru taş pençeye açık mı? (önünde başka taş varsa çocuk cevabı bilse de vuramaz) */
function dogruAcik(){
  const p = pivot(), d = G.stones.find(s => s.correct), uz = Math.hypot(d.x - p.x, d.y - p.y), m = CONFIG.TIERS[G.tier].maxAng - 0.04;
  const a = Math.max(-m, Math.min(m, Math.atan2(d.x - p.x, d.y - p.y))), pay = d.r * 0.6 / uz;
  for (const k of [a, a - pay, a + pay]){
    const dx = Math.sin(k), dy = Math.cos(k);
    if (Math.abs(k) <= m && !G.stones.some(s => { if (s === d) return false; const l = (s.x - p.x) * dx + (s.y - p.y) * dy; return l > 0 && l < uz && Math.abs((s.x - p.x) * dy - (s.y - p.y) * dx) < s.r + 12; })) return true;
  }
  return false;
}
function spawnStones(q){
  for (let deneme = 0; deneme < 60; deneme++){ taslariDiz(q); if (dogruAcik()) return; }
}
function taslariDiz(q){
  G.stones = [];
  const W = G.W, H = G.H, p = pivot(), aci = Math.tan(Math.min(1.45, CONFIG.TIERS[G.tier].maxAng + 0.03));
  const r = Math.max(26, Math.min(40, W / 9));
  const yMin = p.y + (H - p.y) * 0.407, yMax = H - r - 10, xMin = r + 8, xMax = W - r - 8;
  const idx = [0, 1, 2, 3];
  for (let i = 0; i < CONFIG.STONES_PER_Q; i++){
    let x, y, ok = false, guard = 0;
    while (!ok && guard++ < 120){
      x = xMin + Math.random() * (xMax - xMin);
      y = yMin + Math.random() * (yMax - yMin);
      ok = Math.abs(x - p.x) <= aci * (y - p.y) + r * 0.5      // pençenin yetişemeyeceği köşeye taş koyma
        && !(x < 98 + r && y > H - 98 - r)                      // kazma düğmesinin altına da
        && G.stones.every(s => (s.x - x) ** 2 + (s.y - y) ** 2 > (r * 2.25) ** 2);
    }
    G.stones.push({ x, y, r, text: q.o[idx[i]], correct: idx[i] === q.a, dead: false, tur: Math.floor(Math.random() * 4), dogus: sure + i * 0.06 });
  }
}
function newQuestion(){
  G.cur = QuestionBank.next(G.tier);
  $('qText').textContent = G.cur.q;
  spawnStones(G.cur);
}

/* ---- Kanca ---- */
function hookSpeedMult(){ return G.streak >= CONFIG.SPEED_BONUS_STREAK ? CONFIG.SPEED_BONUS : 1; }
function dropHook(){
  if (G.state !== 'playing' || G.hook.mode !== 'swing') return;
  Audio2.init(); Audio2.drop();
  const h = G.hook;
  h.dir = { x: Math.sin(h.ang), y: Math.cos(h.ang) };
  h.mode = 'extend'; h.len = 26;
}
function pivot(){ return { x: G.W / 2, y: G.py }; }

function updateHook(dt){
  const h = G.hook, cfg = CONFIG.TIERS[G.tier], p = pivot();
  if (h.mode === 'swing'){
    h.t += dt * cfg.swing * hookSpeedMult();
    h.ang = Math.sin(h.t) * cfg.maxAng;
  } else if (h.mode === 'extend'){
    h.len += CONFIG.EXTEND_SPEED * G.hiz * hookSpeedMult() * dt;
    const tx = p.x + h.dir.x * h.len, ty = p.y + h.dir.y * h.len;
    for (const s of G.stones){
      if (s.dead) continue;
      if ((s.x - tx) ** 2 + (s.y - ty) ** 2 < (s.r + 7) ** 2){
        h.carrying = s; s.dead = true;
        h.mode = 'retract'; Audio2.grab();
        if (!s.correct) $('bDyn').disabled = G.dynamite <= 0;   // yanlış taşta kazma kullanılabilir
        return;
      }
    }
    const maxLen = Math.hypot(G.W, G.H);
    if (tx < -20 || tx > G.W + 20 || ty > G.H + 20 || h.len > maxLen){ h.mode = 'retract'; }
  } else if (h.mode === 'retract'){
    const w = h.carrying && !h.carrying.correct ? CONFIG.WRONG_WEIGHT : 1;
    h.len -= (CONFIG.RETRACT_SPEED * G.hiz * hookSpeedMult() / w) * dt;
    if (h.carrying){ h.carrying.x = p.x + h.dir.x * h.len; h.carrying.y = p.y + h.dir.y * h.len; }
    if (h.len <= 26){ deliver(); h.mode = 'swing'; h.carrying = null; $('bDyn').disabled = true; }
  }
}

function deliver(){
  const s = G.hook.carrying;
  if (!s) return;
  if (s.correct){
    G.streak++; G.correct++; G.sinceDyn++;
    if (G.streak > G.bestStreak) G.bestStreak = G.streak;
    const mult = CONFIG.COMBO_MULTS[Math.min(G.streak, CONFIG.COMBO_MULTS.length - 1)];
    const pts = Math.round(G.tier * CONFIG.POINT_PER_TIER * mult);
    G.score += pts;
    addFx(`+${pts}`, '#ffe27a');
    burst(s.gx || pivot().x, s.gy || G.py + 80, 'altin');
    G.mucevher.push({ ad: MUCEVHER[G.correct % MUCEVHER.length], x: s.gx || pivot().x, y: s.gy || G.py + 80, t: 0 });   // vagona uçar
    if (mult > 1){ $('comboTag').textContent = STRINGS.comboTag(mult); $('comboTag').classList.add('show'); Audio2.combo(); }
    else Audio2.correct();
    if (G.streak === CONFIG.SPEED_BONUS_STREAK) addFx(STRINGS.speedUp, '#bfe8ff');
    if (G.sinceDyn >= CONFIG.DYNAMITE_EVERY && G.dynamite < CONFIG.DYNAMITE_MAX){
      G.sinceDyn = 0; G.dynamite++;
      addFx(STRINGS.dynamiteGet, '#ffb380');
    }
    newQuestion();
  } else {
    // Yanlış: puan yok, combo sıfır — ceza utandırmaz, sadece zaman kaybı (nötr shake)
    G.wrong++; G.streak = 0;
    burst(s.gx || pivot().x, s.gy || G.py + 80, 'tas');
    $('comboTag').classList.remove('show');
    $('qText').classList.remove('shake'); void $('qText').offsetWidth; $('qText').classList.add('shake');
    Audio2.wrong();
  }
  refreshHUD();
}

/* ---- Kazma: yanlış taşı çekerken kır ---- */
$('bDyn').addEventListener('click', e => {
  e.stopPropagation();
  const h = G.hook;
  if (G.state !== 'playing' || G.dynamite <= 0) return;
  if (h.mode !== 'retract' || !h.carrying || h.carrying.correct) return;
  G.dynamite--;
  G.kazma = { x: h.carrying.gx || h.carrying.x, y: h.carrying.gy || h.carrying.y, t: 0 };
  burst(G.kazma.x, G.kazma.y, 'tas');
  addFx(STRINGS.dynamiteBoom, '#ffb380');
  Audio2.dyn();
  h.carrying = null;          // taş kırıldı — kanca boş ve hızlı döner
  $('bDyn').disabled = true;
  refreshHUD();
});

/* ---- Efektler ---- */
function addFx(text, color){ G.fx.push({ text, color, y: G.py + 58 + G.fx.length * 32, life: 1 }); }
function burst(x, y, tur){
  for (let i = 0; i < 14; i++){
    const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 170;
    G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.8, tur, no: i % 3, boy: 0.6 + Math.random() * 0.7, don: Math.random() * 6 });
  }
}

/* ================= Görünüm =================
   Resimler Blender'da çizildi (tools/blender/oyunlar/bilgi-madencisi.py). Sahne, oyun döngüsünden bağımsız her karede çizilir. */
const OG = OyunGorsel.ac('bilgi-madencisi');
const ikon = ad => `<img class="oy-ikon" src="${OyunGorsel.yol('ortak', ad)}" alt="">`;
const MUCEVHER = ['elmas', 'altin', 'yakut', 'zumrut', 'ametist'];
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
const kazmaResmi = new Image(); kazmaResmi.src = OyunGorsel.yol('bilgi-madencisi', 'kazma');
let sure = 0, sonCizim = 0, zemin = null;

/* Değişmeyen arka plan bir kez çizilip saklanır: gökyüzü, dağlar, toprak kesiti, süsler, çimen kenarı */
function zeminHazirla(){
  if (!OG.resim('toprak') || !OG.resim('sus')) return;
  const W = G.W, H = G.H, o = cv.width / W, k = G.k, yer = G.py + 5 * k;
  zemin = document.createElement('canvas'); zemin.width = cv.width; zemin.height = cv.height;
  const x = zemin.getContext('2d'); x.scale(o, o);
  const gok = x.createLinearGradient(0, 0, 0, yer); gok.addColorStop(0, '#4fb0f2'); gok.addColorStop(1, '#d3f0ff');
  x.fillStyle = gok; x.fillRect(0, 0, W, yer);
  const u = OG.resim('ufuk_cayir'), uh = Math.max(150, (yer - 10) * 0.98), uw = uh * u.width / u.height;
  for (let i = -Math.ceil(W / 2 / uw); i <= Math.ceil(W / 2 / uw); i++) x.drawImage(u, W / 2 - uw / 2 + i * uw, yer - uh * 0.90 - 8 * k, uw + 0.5, uh);
  for (let yy = yer; yy < H; yy += 300) for (let xx = (W / 2) % 300 - 300; xx < W; xx += 300) x.drawImage(OG.resim('toprak'), xx, yy, 300.5, 300.5);
  // süsler toprağın içinde: kenarlarda, derinlik karartmasının altında kalır
  const d = H - yer, sk = Math.min(1.7, k * 1.05), S = [['kristal_0', 0.07, 0.99, 1.25], ['fosil', 0.20, 0.60, 0.95], ['kristal_1', 0.95, 0.76, 1.0], ['fosil', 0.72, 0.42, 0.7], ['kristal_1', 0.33, 1.0, 0.8], ['kristal_0', 0.62, 1.0, 0.7]];
  for (const [ad, fx, fy, b] of S) if (W > 600 || b > 0.9) OG.ciz(x, ad, W * fx, yer + d * fy, sk * b, { alfa: 0.92, aynala: fx > 0.5 });
  const der = x.createLinearGradient(0, yer, 0, H); der.addColorStop(0, 'rgba(50,22,8,.10)'); der.addColorStop(0.55, 'rgba(46,20,10,.34)'); der.addColorStop(1, 'rgba(28,12,20,.62)');
  x.fillStyle = der; x.fillRect(0, yer, W, d);
  const c = OG.resim('cimkenar'), ck = Math.max(0.95, k * 0.85), cw = 800 * ck;
  for (let xx = W / 2 - cw * Math.ceil(W / 2 / cw + 0.5); xx < W; xx += cw) x.drawImage(c, xx, yer - 24 * ck, cw + 0.5, 64 * ck);
  // çimenin toprağa düşen gölgesi
  zemin.yer = yer;
}
function yazi(x, m, px, py, boy, renk, kenar){
  x.font = `900 ${boy}px Nunito, 'Segoe UI', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (kenar){ x.lineJoin = 'round'; x.lineWidth = boy * 0.24; x.strokeStyle = kenar; x.strokeText(m, px, py); }
  x.fillStyle = renk; x.fillText(m, px, py);
}
function tasCiz(x, s, px, py, k, don){
  OG.ciz(x, 'tas_' + s.tur, px, py, k, don ? { don } : null);
  yazi(x, s.text, px, py + 1.1 * k, Math.min(s.r * 0.80, s.r * 2.55 / Math.max(2, s.text.length)), '#3a2413');
}
function isik(x, px, py, r, renk){ const g = x.createRadialGradient(px, py, r * 0.3, px, py, r); g.addColorStop(0, renk); g.addColorStop(1, 'rgba(255,200,60,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
function halat(x, ax, ay, bx, by, kal){
  x.lineCap = 'round'; x.strokeStyle = '#7a5528'; x.lineWidth = kal + 2.5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
  x.strokeStyle = '#f0d79b'; x.lineWidth = kal; x.stroke();
  x.strokeStyle = 'rgba(150,104,48,.75)'; x.lineWidth = 1.4; const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / (L || 1), uy = (by - ay) / (L || 1), n = kal / 2;
  x.beginPath(); for (let q = 6 - (0); q < L; q += 8){ const mx = ax + ux * q, my = ay + uy * q; x.moveTo(mx - uy * n - ux * 2, my + ux * n - uy * 2); x.lineTo(mx + uy * n + ux * 2, my - ux * n + uy * 2); } x.stroke();
}
function vagonYeri(){ return { x: Math.min(G.W - 46 * G.k, G.W / 2 + Math.max(82 * G.k, G.W * 0.17)), y: G.py + 1 * G.k }; }

function sahneCiz(ts){
  requestAnimationFrame(sahneCiz);
  const dt = Math.min(0.05, (ts - sonCizim) / 1000 || 0.016); sonCizim = ts;
  if (G.state === 'paused') return;
  sure += dt;
  if (!zemin) return;
  const x = ctx2, o = cv.width / G.W, W = G.W, H = G.H, k = G.k, oyunda = G.state !== 'menu';
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(zemin, 0, 0); x.setTransform(o, 0, 0, o, 0, 0);
  const by = sakin.matches ? 0 : sure * 7;
  OG.ciz(x, 'bulut_0', (W * 0.14 + by) % (W + 200) - 60, zemin.yer * 0.34, 0.62 * k); OG.ciz(x, 'bulut_1', (W * 0.80 + by * 0.7) % (W + 200) - 60, zemin.yer * 0.24, 0.62 * k);
  // köstebek arada bir göz kırpar, doğru cevapta sevinip zıplar
  const kk = Math.min(1.5, k), hop = G.mucevher.length && !sakin.matches ? Math.abs(Math.sin(sure * 9)) * 3 : 0;
  isik(x, W - 80 * kk, H - 24 * kk, (34 + (sakin.matches ? 0 : Math.sin(sure * 3))) * kk, 'rgba(255,206,92,.55)'); OG.ciz(x, 'fener', W - 80 * kk, H - 8, kk * 0.85);
  OG.ciz(x, sure % 4.2 < 0.16 || hop ? 'kostebek_1' : 'kostebek_0', W - 38 * kk, H - 10 - hop, kk);

  const p = oyunda || W > 900 ? { x: oyunda ? W / 2 : W * 0.17, y: G.py } : null, h = G.hook, v = vagonYeri();
  OG.ciz(x, 'vagon_' + (oyunda ? (G.correct >= 5 ? 2 : G.correct ? 1 : 0) : 2), oyunda ? v.x : W * 0.84, v.y, k * 0.80);
  // cevap taşları — HEPSİ AYNI TÜR görünür (görsel ipucu yok, fark bilgide)
  if (oyunda) for (const s of G.stones){
    if (s.dead) continue;
    const d = Math.min(1, Math.max(0, (sure - s.dogus) / 0.34)), b = d < 1 ? 1 - Math.pow(1 - d, 3) * (1 - 2.4 * d * 0.4) : 1;
    x.fillStyle = 'rgba(20,8,4,.34)'; x.beginPath(); x.ellipse(s.x + 2, s.y + s.r * 0.16, s.r * 1.18 * b, s.r * 1.14 * b, 0, 0, 7); x.fill();
    if (b > 0.98) tasCiz(x, s, s.x, s.y, s.r / 10 * 1.06); else OG.ciz(x, 'tas_' + s.tur, s.x, s.y, s.r / 10 * 1.06 * b);
  }
  if (p){
    // halat ve pençe: halka, tutma noktasından biraz geridedir; makaraya girmez
    const r = G.stones[0] ? G.stones[0].r : 36, pk = r / 17, sar = h.carrying ? r + 19 * pk : 21 * pk;
    const swing = h.mode === 'swing' || !oyunda, a = swing ? (oyunda ? h.ang : Math.sin(sure * 1.1) * 0.7) : Math.atan2(h.dir.x, h.dir.y);
    const dx = Math.sin(a), dy = Math.cos(a), hl = swing ? 9 * k : Math.max(9 * k, h.len - sar), rx = p.x + dx * hl, ry = p.y + dy * hl;
    const donme = swing ? 0 : h.len / (4.7 * k);
    OG.ciz(x, 'cikrik_' + ((Math.floor(donme) % 8) + 8) % 8, p.x, p.y, k);
    if (G.streak >= CONFIG.SPEED_BONUS_STREAK && oyunda) isik(x, rx + dx * 14 * pk, ry + dy * 14 * pk, 30 * pk, 'rgba(255,214,90,.75)');
    halat(x, p.x, p.y, rx, ry, Math.max(4, 2.6 * k));
    if (h.carrying && oyunda){
      const s = h.carrying; s.gx = p.x + dx * (hl + sar); s.gy = p.y + dy * (hl + sar);
      const zor = s.correct || sakin.matches ? 0 : Math.sin(sure * 30) * 0.05;
      if (s.correct) isik(x, s.gx, s.gy, s.r * 1.75, 'rgba(255,222,110,.9)');
      tasCiz(x, s, s.gx, s.gy, s.r / 10 * 1.06, zor);
      if (!s.correct && !sakin.matches) for (let i = 0; i < 3; i++){ const q = (sure * 1.6 + i / 3) % 1; x.globalAlpha = 1 - q; x.fillStyle = '#7fd4ff'; x.beginPath(); x.ellipse(p.x - 26 * k - q * 15 * k - i * 3, p.y - 46 * k + (q * q * 24 - i * 4) * k, 1.6 * k, 2.4 * k, 0.5, 0, 7); x.fill(); x.globalAlpha = 1; }   // ağır taş: Zıp terler
    }
    OG.ciz(x, h.carrying ? 'kanca_kapali' : 'kanca_acik', rx, ry, pk, { don: -a });
  }
  if (!oyunda) return;
  // kazma darbesi
  if (G.kazma){ const q = G.kazma; q.t += dt; const e = Math.min(1, q.t / 0.34); if (kazmaResmi.naturalWidth){ x.save(); x.translate(q.x + 26, q.y - 6); x.rotate(-1.1 + 1.5 * e * e); x.globalAlpha = q.t > 0.34 ? Math.max(0, 1 - (q.t - 0.34) / 0.2) : 1; x.drawImage(kazmaResmi, -14, -74, 72, 80); x.restore(); } if (q.t > 0.54) G.kazma = null; }
  for (const m of G.mucevher){                             // mücevher vagona uçar
    m.t += dt / 0.75; const q = Math.min(1, m.t), e = q * q * (3 - 2 * q), gy = v.y - 34 * k;
    OG.ciz(x, m.ad, m.x + (v.x - m.x) * e, m.y + (gy - m.y) * e - Math.sin(q * Math.PI) * 60, k * (1.5 - 0.7 * q), { don: q * 5 });
  }
  G.mucevher = G.mucevher.filter(m => m.t < 1);
  for (const pt of G.particles){
    if (pt.tur === 'tas') OG.ciz(x, 'kirik_' + pt.no, pt.x, pt.y, k * pt.boy * 0.9, { alfa: Math.min(1, pt.life * 2.2), don: pt.don + pt.life * 6 });
    else { x.save(); x.translate(pt.x, pt.y); x.rotate(pt.don + pt.life * 4); x.globalAlpha = Math.min(1, pt.life * 2); x.fillStyle = ['#ffd44a', '#fff3b8', '#ffb02e'][pt.no]; const b = 7 * pt.boy; x.beginPath(); for (let i = 0; i < 8; i++) x.lineTo(Math.cos(i * 0.7854) * (i % 2 ? b * 0.42 : b * 1.3), Math.sin(i * 0.7854) * (i % 2 ? b * 0.42 : b * 1.3)); x.fill(); x.restore(); }
  }
  for (const f of G.fx){ x.globalAlpha = Math.max(0, Math.min(1, f.life * 2)); yazi(x, f.text, W / 2, f.y, 27, f.color, '#4a2408'); }
  x.globalAlpha = 1;
}

/* ---- Döngü ---- */
function loop(ts){
  if (G.state !== 'playing'){ G.raf = 0; return; }
  const dt = Math.max(0, Math.min(0.05, (ts - G.lastTs) / 1000 || 0.016));
  G.lastTs = ts;
  // süre
  G.secAcc += dt;
  if (G.secAcc >= 1){
    G.secAcc -= 1; G.timeLeft--;
    if (G.timeLeft <= 5 && G.timeLeft > 0) Audio2.tick();
    refreshHUD();
    if (G.timeLeft <= 0){ endRound(); return; }
  }
  updateHook(dt);
  for (const pt of G.particles){ pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 320 * dt; pt.life -= dt; }
  G.particles = G.particles.filter(pt => pt.life > 0);
  for (const f of G.fx){ f.y -= 26 * dt; f.life -= dt * 0.8; }
  G.fx = G.fx.filter(f => f.life > 0);
  G.raf = requestAnimationFrame(loop);
}

function refreshHUD(){
  $('scoreChip').textContent = G.score;
  $('timeChip').textContent = Math.max(0, G.timeLeft);
  $('timeChip').parentElement.classList.toggle('low', G.timeLeft <= 10);
  $('dynCnt').textContent = G.dynamite;
  if (G.streak < 2) $('comboTag').classList.remove('show');
}

/* ---- Akış ---- */
function show(id){ document.querySelectorAll('.screen').forEach(s => s.classList.remove('show')); $(id).classList.add('show'); }

async function startRound(){
  G.state = 'playing';
  G.score = 0; G.timeLeft = CONFIG.ROUND_SEC; G.secAcc = 0;
  G.correct = 0; G.wrong = 0; G.streak = 0; G.bestStreak = 0;
  G.dynamite = 0; G.sinceDyn = 0;
  G.hook = { ang: 0, t: 0, mode: 'swing', len: 0, carrying: null, dir: { x: 0, y: 1 } };
  G.particles = []; G.fx = []; G.mucevher = []; G.kazma = null; G.stones = [];
  QuestionBank.reset();
  show('screen-game');
  resize();
  await QuestionBank.load(G.tier);
  newQuestion();
  refreshHUD();
  $('bDyn').disabled = true;
  G.lastTs = performance.now();
  if (!G.raf) G.raf = requestAnimationFrame(loop);
}

function endRound(){
  G.state = 'result';
  if (G.raf){ cancelAnimationFrame(G.raf); G.raf = 0; }
  // istatistik + rekor
  STATS.plays++; STATS.correct += G.correct; STATS.wrong += G.wrong;
  if (G.bestStreak > STATS.bestCombo) STATS.bestCombo = G.bestStreak;
  const isBest = G.score > (STATS.best[G.tier] || 0);
  if (isBest) STATS.best[G.tier] = G.score;
  saveStats();
  // Bridge: skor kuyruğa (meta katman v1 backend bağlayacak)
  BilnetBridge.submitScore({
    gameId: 'bilgi-madencisi', score: G.score, tier: G.tier,
    stats: { correct: G.correct, wrong: G.wrong, maxCombo: G.bestStreak },
  });
  // sonuç ekranı + eğitsel özet (§5: kazanım söylenir)
  const acc = G.correct + G.wrong > 0 ? Math.round(100 * G.correct / (G.correct + G.wrong)) : 0;
  $('resTitle').textContent = G.correct >= 8 ? STRINGS.resultTitleGood : STRINGS.resultTitleOk;
  $('resScore').textContent = G.score;
  $('resStats').innerHTML =
    `<span>${ikon('tik')} ${G.correct} doğru</span><span>${ikon('carpi')} ${G.wrong} yanlış</span><span>${ikon('hedef')} %${acc} isabet</span><span>${ikon('simsek')} En iyi seri ${G.bestStreak}</span>` +
    `<span><img class="oy-ikon" src="${OyunGorsel.yol('bilgi-madencisi', 'elmas')}" alt=""> +${Math.floor(G.score / 100)} jeton</span>` +
    (isBest ? `<span class="rekor">${ikon('kupa')} Yeni ${['', 'Etek', 'Yamaç', 'Tırmanış', 'Zirve'][G.tier]} rekoru!</span>` : '');
  $('eduLine').textContent = G.correct > 0 ? STRINGS.edu(G.correct) : STRINGS.eduZero;
  if (G.correct >= 5) Audio2.fanfare();
  show('screen-result');
  refreshBestLine();
}

function refreshBestLine(){
  const b = STATS.best[G.tier] || 0;
  $('bestLine').textContent = b > 0 ? STRINGS.best(G.tier, b) : '';
}

/* ---- Menü etkileşimi ---- */
document.querySelectorAll('.tierBtn').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tierBtn').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
  G.tier = parseInt(b.dataset.t, 10);
  refreshBestLine();
}));
$('bPlay').addEventListener('click', () => { Audio2.init(); startRound(); });
for (const id of ['bHelp', 'bHelpClose']) $(id).addEventListener('click', () => $('helpBox').classList.toggle('show'));
$('bAgain').addEventListener('click', startRound);
$('bMenu').addEventListener('click', () => { G.state = 'menu'; show('screen-menu'); refreshBestLine(); });

/* ---- Oyun girdisi: dokunmatik birincil (canvas'a dokun = kancayı bırak) ---- */
cv.addEventListener('pointerdown', dropHook);
addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'ArrowDown'){ e.preventDefault(); dropHook(); }
  if (e.code === 'KeyP' || e.code === 'Escape'){ if (G.state === 'playing') pauseGame(); }
});

/* ---- Duraklatma + visibilitychange (zorunlu davranış §5) ---- */
function pauseGame(){
  if (G.state !== 'playing') return;
  G.state = 'paused';
  if (G.raf){ cancelAnimationFrame(G.raf); G.raf = 0; }
  $('pauseVeil').classList.add('show');
}
function resumeGame(){
  if (G.state !== 'paused') return;
  G.state = 'playing';
  $('pauseVeil').classList.remove('show');
  G.lastTs = performance.now();
  if (!G.raf) G.raf = requestAnimationFrame(loop);
}
$('bPause').addEventListener('click', pauseGame);
$('bResume').addEventListener('click', resumeGame);
$('bQuit').addEventListener('click', () => {
  $('pauseVeil').classList.remove('show');
  G.state = 'menu'; show('screen-menu'); refreshBestLine();
});
EduKit.onHidden(() => {
  if (G.state === 'playing'){ pauseGame(); saveStats(); }   // teneffüs zili güvencesi
});   // gizlenince duraklat, pagehide'da da kaydet

/* ---- Başlat ---- */
resize();
OG.hazir.then(zeminHazirla, () => {});
requestAnimationFrame(sahneCiz);
loadStats();
