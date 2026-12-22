"use strict";
/* global OyunGorsel */
/* ================= CONFIG (EGITSEL-OYUN-PLANI §4.19 — aynen) ================= */
const CONFIG = {
  COLS: 9,
  ENERGY_PER_Q: 25,            // hızlı panel sorusu = 25 enerji
  EP_REFRESH: 10,              // panel sorusu 10 sn'de yenilenir
  START_ENERGY: 75,
  TOWERS: {
    fistikci: { ad:'Fıstıkçı',  cost:50,  hp:120, dmg:18, rof:1.4, kind:'shoot' },
    cifte:    { ad:'Kestaneci', cost:100, hp:120, dmg:18, rof:0.65, kind:'shoot' },
    duvar:    { ad:'Duvar',     cost:75,  hp:420, dmg:0,  rof:0,   kind:'wall' },
    bombaci:  { ad:'Karpuzcu',  cost:150, hp:90,  dmg:60, rof:2.6, kind:'aoe' },
  },
  WAVES: { 1:3, 2:4, 3:5, 4:7 },
  MOB_HP: { 1:60, 2:80, 3:100, 4:120 },
  KILL_POINT: 40, WAVE_BONUS: 120,
};
const { randInt: rnd, pick, shuffle } = EduKit;   // paylaşılan yardımcılar (games/_shared/edu-kit.js)
function quickQ(){   // hızlı panel: numeric/kısa (işlem akıcılığı — §4.19)
  const k = rnd(0,2);
  let q, ans;
  if (k===0){ const a=rnd(3,12),b=rnd(3,12); q=`${a} + ${b} = ?`; ans=a+b; }
  else if (k===1){ const a=rnd(2,9),b=rnd(2,9); q=`${a} × ${b} = ?`; ans=a*b; }
  else { const a=rnd(8,25),b=rnd(2,7); q=`${a} − ${b} = ?`; ans=a-b; }
  const set = new Set([ans]);
  while (set.size<3){ const v=ans+rnd(-4,4); if(v>=0) set.add(v); }
  const o = shuffle([...set]);
  return { q, o:o.map(String), a:o.indexOf(ans) };
}
function mobQ(){    // canavar/boss sorusu: tam 4 şıklı
  const B = [
    {q:'Hangisi canlıdır?',o:['Çiçek','Taş','Bulut','Su'],a:0},
    {q:"'dog' ne demek?",o:['kedi','köpek','kuş','balık'],a:1},
    {q:'6 × 7 = ?',o:['36','40','42','48'],a:2},
    {q:'Suyun donma noktası?',o:['0°C','10°C','100°C','-50°C'],a:0},
    {q:'Hangisi gezegendir?',o:['Ay','Güneş','Mars','Yıldız'],a:2},
    {q:"'kitap' İngilizcesi?",o:['pen','book','desk','bag'],a:1},
    {q:'45 + 28 = ?',o:['63','71','73','83'],a:2},
    {q:'Bitkiler hangi gazı üretir?',o:['Azot','Karbondioksit','Oksijen','Helyum'],a:2},
  ];
  const q = pick(B);
  const order = shuffle([0,1,2,3]);
  return { q:q.q, o:order.map(i=>q.o[i]), a:order.indexOf(q.a) };
}

/* ================= Audio ================= */
const Audio2 = (() => {
  const { init, tone } = EduKit.audio;   // tek AudioContext + ilk jestte resume (games/_shared/edu-kit.js)
  return { init,
    plant: () => tone(420,0.1,'triangle',0.05),
    shoot: () => tone(700,0.05,'square',0.025),
    hit: () => tone(300,0.06,'square',0.03),
    kill: () => { tone(520,0.08,'triangle',0.06); tone(700,0.1,'triangle',0.06,0.07); },
    energy: () => { tone(660,0.08,'triangle',0.06); tone(880,0.1,'triangle',0.06,0.07); },
    bad: () => tone(170,0.22,'sawtooth',0.05),
    wave: () => { tone(330,0.2,'sine',0.07); tone(262,0.25,'sine',0.07,0.16); },
    lose: () => { tone(260,0.3,'sawtooth',0.07); tone(180,0.4,'sawtooth',0.07,0.25); },
    win: () => [523,659,784,1046].forEach((f,i)=>tone(f,0.16,'triangle',0.08,i*0.12)) };
})();
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p){ const rec={...p,ts:Date.now()};
    try{ const r=await window.storage.get(this.QUEUE_KEY); const q=r&&r.value?JSON.parse(r.value):[];
      q.push(rec); while(q.length>50)q.shift(); await window.storage.set(this.QUEUE_KEY,JSON.stringify(q)); }catch(e){} },
};
const STATS_KEY = 'bilgisavunmasi_stats';
let STATS = { plays:0, kills:0, best:{1:0,2:0,3:0,4:0} };
function loadStats(){ try{ window.storage.get(STATS_KEY).then(r=>{ if(r&&r.value){ try{ STATS=Object.assign(STATS,JSON.parse(r.value)); }catch(e){} } refreshBest(); }); }catch(e){} }
function saveStats(){ try{ window.storage.set(STATS_KEY,JSON.stringify(STATS)); }catch(e){} }

/* ================= Görünüm =================
   Resimler Blender'da çizildi (tools/blender/oyunlar/bilgi-savunmasi.py). Sahne tek tuvalde (#sahneCv), oyun döngüsünden bağımsız çizilir;
   soru balonları, can çubukları ve dokunma alanları DOM'da kalır. Kimseye vurulmaz: canavarcıklar acıkmıştır, ikramla doyar. */
const OG = OyunGorsel.ac('bilgi-savunmasi');
const resim = ad => OyunGorsel.yol('bilgi-savunmasi', ad);
const ikon = ad => `<img class="oy-ikon" src="${OyunGorsel.yol('ortak', ad)}" alt="">`;
const KULE = {
  fistikci: { kare:'zip_', ikon:'zip_1', atar:'fistik' },
  cifte:    { kare:'top_', ikon:'top_1', atar:'kestane' },
  duvar:    { kare:'duvar_', ikon:'duvar_0' },
  bombaci:  { kare:'mancinik_', ikon:'mancinik_0', atar:'karpuz' },
};
const CANAVAR_BOY = { yesil:{en:44,boy:47}, mor:{en:44,boy:46}, turuncu:{en:42,boy:56}, pembe:{en:44,boy:51}, dev:{en:68,boy:80} };   // çizim pikseli
const TABAN = 0.86;                                     // ayakların şerit içindeki yeri
const sakin = matchMedia('(prefers-reduced-motion: reduce)');
let sure = 0, sonCizim = 0, zemin = null;
const canavarOlcek = () => Math.min(G.cellH * 0.94 / 62, G.cellW * 1.7 / 58);

/* Değişmeyen zemin bir kez çizilip saklanır: gökyüzü, çiftlik, çimen, şeritler, sebzeler */
function sahneHazirla(){
  const c = $('sahneCv'), o = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  c.width = Math.round(W*o); c.height = Math.round(H*o);
  if (!OG.resim('manzara') || !OG.resim('cim')) return;
  zemin = document.createElement('canvas'); zemin.width = c.width; zemin.height = c.height;
  const x = zemin.getContext('2d'); x.scale(o, o);
  const oyunda = G.state !== 'menu' && G.fh > 0, ufuk = oyunda ? G.fy : Math.round(H * 0.42);
  const gok = x.createLinearGradient(0, 0, 0, ufuk); gok.addColorStop(0, '#58b6f3'); gok.addColorStop(1, '#d3f0ff');
  x.fillStyle = gok; x.fillRect(0, 0, W, ufuk);
  const cim = OG.resim('cim'), kw = 340, kh = 250;
  for (let yy = ufuk - 14; yy < H; yy += kh) for (let xx = 0; xx < W; xx += kw) x.drawImage(cim, xx, yy, kw + 0.5, kh + 0.5);
  const mh = Math.max(oyunda ? 120 : 190, Math.min(ufuk * 1.12, 290)), mw = mh * 1700 / 262, mx = W * (W < 600 ? 0.58 : 0.5) - mw / 2;
  const mz = OG.resim('manzara');
  x.drawImage(mz, mx, ufuk - mh + 5, mw, mh);
  for (const yan of [-1, 1]){ x.save(); x.translate(yan < 0 ? mx : mx + 2 * mw, 0); x.scale(-1, 1); x.drawImage(mz, 0.5 * yan, ufuk - mh + 5, mw, mh); x.restore(); }   // geniş ekran: iki yana ayna görüntüsü
  zemin.kanat = { x: mx + mw * 0.753, y: ufuk - mh + 5 + mh * 0.385, boy: mw * 0.086 }; zemin.ufuk = ufuk;
  const yum = x.createLinearGradient(0, ufuk, 0, ufuk + 40); yum.addColorStop(0, '#77c44c'); yum.addColorStop(1, 'rgba(119,196,76,0)');
  x.fillStyle = yum; x.fillRect(0, ufuk + 4, W, 40);
  if (!oyunda) return;
  // şeritler: biçilmiş çim gibi açık/koyu, kareler hafif belli
  for (let r = 0; r < G.rows; r++) for (let q = -3; q < G.cols + 3; q++){
    const xx = G.fx + q * G.cellW, yy = G.fy + r * G.cellH;
    x.fillStyle = r % 2 ? 'rgba(20,86,14,.15)' : 'rgba(236,255,170,.17)'; x.fillRect(xx, yy, G.cellW, G.cellH);
    if ((q + r) % 2 === 0){ x.fillStyle = 'rgba(255,255,255,.055)'; x.fillRect(xx, yy, G.cellW, G.cellH); }
  }
  // soldaki sebze bahçesi ve çiti
  const k = canavarOlcek(), sk = Math.min(k, G.fx * 0.96 / 58), te = Math.max(5, G.fx * 0.075), tx = G.fx - te - 2;
  x.fillStyle = '#9a6437'; x.fillRect(0, G.fy, tx, G.fh);
  for (let r = 0; r < G.rows * 4; r++){ x.fillStyle = r % 2 ? 'rgba(255,214,160,.10)' : 'rgba(60,28,6,.12)'; x.fillRect(0, G.fy + r * G.cellH / 4, tx, G.cellH / 4); }
  x.fillStyle = 'rgba(30,60,14,.28)'; x.fillRect(tx + te, G.fy + 3, 5, G.fh);
  const kl = x.createLinearGradient(tx, 0, tx + te, 0); kl.addColorStop(0, '#e8b777'); kl.addColorStop(0.35, '#d39a58'); kl.addColorStop(1, '#9c6230');
  x.fillStyle = kl; x.fillRect(tx, G.fy - 3, te, G.fh + 3);
  for (let r = 0; r < G.rows; r++) OG.ciz(x, r % 2 ? 'lahana' : 'havuc', tx * 0.5, G.fy + (r + TABAN - 0.06) * G.cellH, sk);
}
function golge(x, sx, sy, r){ x.fillStyle = 'rgba(24,58,14,.26)'; x.beginPath(); x.ellipse(sx, sy, r, r * 0.30, 0, 0, 7); x.fill(); }
const zipla = t => t < 0 || t > 1 ? 1 : 1 + 0.32 * Math.sin(t * Math.PI * 1.5) * (1 - t);

function kuleCiz(x, t){
  const K = KULE[t.kind], k0 = canavarOlcek(), px = G.fx + (t.c + 0.5) * G.cellW, py = G.fy + (t.r + TABAN) * G.cellH;
  let no = 0;
  if (t.kind === 'duvar') no = t.hp > t.maxHp * 0.66 ? 0 : t.hp > t.maxHp * 0.33 ? 1 : 2;
  else if (sure - t.atis < 0.24) no = 2;
  else if (t.cd < 0.30 && G.mobs.some(m => !m.dead && m.r === t.r && m.x > (t.c + 1) * G.cellW - 6)) no = 1;
  const en = OG.olcu(K.kare + '0').w, k = Math.min(k0 * 1.02, G.cellW * 1.8 / en), d = Math.min(1, (sure - t.dogus) / 0.42);
  const nefes = t.kind === 'duvar' || sakin.matches ? 1 : 1 + 0.018 * Math.sin(sure * 3.2 + t.c * 1.7 + t.r), b = d < 1 ? zipla(d) * (0.6 + 0.4 * Math.min(1, d * 2.2)) : 1;
  const sars = sure - t.yenen < 0.12 && !sakin.matches ? Math.sin(sure * 46) * 1.6 : 0;
  golge(x, px, py, en * k * 0.36);
  OG.ciz(x, K.kare + no, px + sars, py, k, { ex: b / nefes, ey: b * nefes });
}
function canavarCiz(x, m, k){
  const px = G.fx + m.x, py = G.fy + (m.r + TABAN) * G.cellH + 2, yer = sure - m.yiyor < 0.15;
  const kare = Math.floor(((m.faz + sure * (yer ? 9 : m.boss ? 5 : 7)) % 6 + 6) % 6), v = sure - m.vurus, lok = v < 0.22 ? Math.sin(v / 0.22 * Math.PI) : 0;
  golge(x, px, py, CANAVAR_BOY[m.tur].en * k * 0.42);
  OG.ciz(x, m.tur + '_' + kare, px, py, k, { ex: 1 + 0.09 * lok, ey: 1 - 0.09 * lok, don: yer ? -0.07 * Math.abs(Math.sin(sure * 9)) : 0 });
}
function atilanCiz(x, b, k){
  const ad = KULE[b.tur].atar, yol = Math.max(1, b.hedef - b.x0), o = Math.max(0, Math.min(1, (b.x - b.x0) / yol)), yay = Math.sin(o * Math.PI) * G.cellH * (b.aoe ? 0.62 : 0.10);
  const px = G.fx + b.x, yy = G.fy + (b.r + TABAN) * G.cellH;
  golge(x, px, yy, 9 * k * (1 - 0.4 * Math.sin(o * Math.PI)));
  OG.ciz(x, ad, px, yy - 24 * k - yay, k * (b.aoe ? 1.05 : 0.95), { don: b.x / 26 });
}
const EZ = { fistikci: ['#e0a65a', '#f2c886'], cifte: ['#7a3a1c', '#e2b98a'], bombaci: ['#ff4d55', '#5cbf4a', '#ff8088'] };
function kirinti(fx, r, tur){
  const k = canavarOlcek();
  for (let i = 0, n = tur === 'bombaci' ? 16 : 6; i < n; i++) G.efekt.push({ tip:'k', x:fx, y:(r + TABAN) * G.cellH - 24 * k, vx:(Math.random() - 0.35) * 190, vy:-60 - Math.random() * 150, b:(1.6 + Math.random() * 2.2) * k, renk:pick(EZ[tur]), t:0, son:0.55 });
}
function toz(c, r){ for (let i = 0; i < 9; i++){ const a = i * 0.7; G.efekt.push({ tip:'t', x:(c + 0.5) * G.cellW, y:(r + 0.6) * G.cellH, vx:Math.cos(a) * 70, vy:Math.sin(a) * 34 - 26, b:G.cellH * 0.16, t:0, son:0.6 }); } }
function doyanCiz(x, d, k){
  const o = d.t / 1.15, px = G.fx + d.x, py = G.fy + (d.r + TABAN) * G.cellH;
  const h = Math.abs(Math.sin(Math.min(o * 2, 1) * Math.PI)) * 18 * k, alfa = o < 0.62 ? 1 : 1 - (o - 0.62) / 0.38;
  x.save(); x.globalAlpha = Math.max(0, alfa);
  golge(x, px, py, CANAVAR_BOY[d.tur].en * k * 0.4); OG.ciz(x, d.tur + '_mutlu', px, py - h, k);
  for (let i = 0; i < 3; i++){ const q = o * 1.25 - i * 0.12; if (q > 0 && q < 1) OG.ciz(x, 'kalp', px + (i - 1) * 17 * k + Math.sin(q * 7 + i) * 4, py - (46 + 44 * q) * k, k * 0.62 * Math.min(1, q * 5), { alfa: 1 - q * q }); }
  x.restore();
}
/* Menü ve sonuç arkasında yürüyen canavarcıklar */
function vitrinCiz(x, W, H){
  const k = Math.min(2.2, Math.max(1.25, H / 480)), T = ['yesil', 'pembe', 'mor', 'turuncu'], y0 = H - Math.max(16, H * 0.05), ara = Math.max(150, W / 4.2), yol = ara * 5;
  for (let i = 0; i < 5; i++){
    const px = W + 90 - ((sure * 26 + i * ara) % yol + yol) % yol + 40, py = y0 - (i % 2) * 14;
    if (px < -90 || px > W + 90) continue;
    golge(x, px, py, 19 * k); OG.ciz(x, T[i % 4] + '_' + Math.floor((sure * 7 + i * 2) % 6), px, py, k);
  }
}
function sahneCiz(ts){
  requestAnimationFrame(sahneCiz);
  const dt = Math.min(0.05, (ts - sonCizim) / 1000 || 0.016); sonCizim = ts;
  if (G.state !== 'mobq') sure += dt;                      // soru açıkken sahne de bekler
  if (!zemin) return;
  const c = $('sahneCv'), x = c.getContext('2d'), o = c.width / innerWidth, W = innerWidth, H = innerHeight;
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(zemin, 0, 0); x.setTransform(o, 0, 0, o, 0, 0);
  const kn = kanatResmi; if (kn.complete && kn.naturalWidth){ const q = zemin.kanat; x.save(); x.translate(q.x, q.y); x.rotate(sakin.matches ? 0.4 : performance.now() / 2300); x.drawImage(kn, -q.boy / 2, -q.boy / 2, q.boy, q.boy); x.restore(); }
  if (G.state === 'menu'){ vitrinCiz(x, W, H); return; }
  const k = canavarOlcek();
  for (let r = 0; r < G.rows; r++){                        // arka şeritten öne
    for (const a of Object.keys(G.towers)) if (G.towers[a].r === r) kuleCiz(x, G.towers[a]);
    for (const d of G.doyan) if (d.r === r) doyanCiz(x, d, k);
    for (const m of G.mobs) if (!m.dead && m.r === r) canavarCiz(x, m, k);
    for (const b of G.bullets) if (b.r === r) atilanCiz(x, b, k);
    const sag = W - G.fx - G.fieldW; OG.ciz(x, 'cali', W - sag * 0.30, G.fy + (r + 0.90) * G.cellH, k * 1.12);
  }
  for (const d of G.doyan) d.t += G.state === 'mobq' ? 0 : dt;
  G.doyan = G.doyan.filter(d => d.t < 1.15);
  for (const e of G.efekt){
    e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.tip === 'k') e.vy += 620 * dt; else { e.vx *= 0.93; e.vy *= 0.93; }
    const q = Math.min(1, e.t / e.son); x.globalAlpha = 1 - q * q; x.fillStyle = e.tip === 'k' ? e.renk : '#fff6e2';
    x.beginPath(); x.arc(G.fx + e.x, G.fy + e.y, e.tip === 'k' ? e.b : e.b * (0.6 + q), 0, 7); x.fill();
  }
  x.globalAlpha = 1; G.efekt = G.efekt.filter(e => e.t < e.son);
}
function enerjiUcur(dugme){                                // doğru cevap: şimşek düğmeden göstergeye uçar
  if (sakin.matches) return;
  const a = dugme.getBoundingClientRect(), b = $('energyChip').parentElement.getBoundingClientRect(), im = new Image();
  im.src = OyunGorsel.yol('ortak', 'simsek'); im.className = 'ucan'; im.alt = ''; im.style.left = a.left + a.width / 2 - 20 + 'px'; im.style.top = a.top + 'px'; document.body.appendChild(im);
  im.animate([{ transform:'scale(.7)' }, { transform:'translateY(-34px) scale(1.2)', offset:0.25 }, { transform:`translate(${b.left - a.left - a.width / 2 + 24}px,${b.top - a.top}px) scale(.6)` }], { duration:620, easing:'cubic-bezier(0.77, 0, 0.175, 1)' }).onfinish = () => { im.remove(); $('energyChip').parentElement.animate([{ transform:'scale(1.14)' }, { transform:'scale(1)' }], 180); };
}
function panelTepki(iyi){ const q = $('epQ'); q.classList.remove('iyi', 'kotu'); void q.offsetWidth; q.classList.add(iyi ? 'iyi' : 'kotu'); }

/* ================= Game ================= */
const $ = id => document.getElementById(id);
const G = {
  state:'menu', tier:1, rows:5, cols:CONFIG.COLS,
  energy:CONFIG.START_ENERGY, score:0, kills:0, manualKills:0,
  wave:0, totalWaves:3, mobsLeft:0, spawnQueue:[],
  towers:{}, mobs:[], bullets:[],
  selTower:null, epAnswer:null, epTimer:null,
  raf:0, lastTs:0, cellW:0, cellH:0, fieldW:0,
  pendingMob:null, mvLeft:0,
  fx:0, fy:0, fh:0, hiz:1, doyan:[], efekt:[],   // yalnız görünüm
};
function show(id){ document.querySelectorAll('.screen').forEach(s=>s.classList.remove('show')); $(id).classList.add('show'); }
/* Alan kenarlardan içeridedir: solda sebze bahçesi, sağda canavarcıkların çıktığı çalılar. Yürüme süresi değişmesin diye hız da aynı oranda ölçülür. */
function layout(){
  G.rows = innerHeight > innerWidth ? 4 : 5;   // mobil dikeyde 4 şerit (§4.19)
  const f = $('field').getBoundingClientRect(), eski = G.fieldW;
  G.fieldW = f.width; G.fx = f.left; G.fy = f.top; G.fh = f.height;
  G.hiz = f.width / innerWidth;
  G.cellW = f.width / G.cols;
  G.cellH = f.height / G.rows;
  if (eski && eski !== f.width) for (const o of [...G.mobs, ...G.bullets]) o.x *= f.width / eski;   // pencere boyu değişince yerinde kalsın
  const grid = $('grid');
  grid.style.gridTemplateColumns = `repeat(${G.cols}, 1fr)`;
  grid.style.gridTemplateRows = `repeat(${G.rows}, 1fr)`;
  sahneHazirla();
}
function buildShop(){
  const s = $('towerShop');
  s.innerHTML = '';
  for (const [k,t] of Object.entries(CONFIG.TOWERS)){
    const b = document.createElement('button');
    b.className='shopBtn'; b.dataset.k = k; b.setAttribute('aria-pressed','false');
    b.innerHTML = `<img src="${resim(KULE[k].ikon)}" alt="" draggable="false"><span class="ad">${t.ad}</span><span class="bedel">${ikon('simsek')}${t.cost}</span>`;
    b.addEventListener('click', ()=>{
      G.selTower = G.selTower===k ? null : k;
      [...s.children].forEach(x=>{ x.classList.toggle('sel', x.dataset.k===G.selTower); x.setAttribute('aria-pressed', x.dataset.k===G.selTower); });
      $('field').classList.toggle('sec', !!G.selTower);
    });
    s.appendChild(b);
  }
}
function refreshShop(){
  [...$('towerShop').children].forEach(b=>{
    b.disabled = CONFIG.TOWERS[b.dataset.k].cost > G.energy;
  });
}
function buildGrid(){
  const grid = $('grid');
  grid.innerHTML = '';
  for (let r=0;r<G.rows;r++) for (let c=0;c<G.cols;c++){
    const el = document.createElement('div');
    el.className='cellF'; el.dataset.r=r; el.dataset.c=c;
    el.addEventListener('click', ()=>placeTower(r,c,el));
    grid.appendChild(el);
  }
}
function placeTower(r,c,el){
  if (G.state!=='playing' || !G.selTower) return;
  const key = r+','+c;
  if (G.towers[key]) return;
  const T = CONFIG.TOWERS[G.selTower];
  if (G.energy < T.cost) return;
  G.energy -= T.cost;
  G.towers[key] = { r, c, kind:G.selTower, hp:T.hp, maxHp:T.hp, cd:0, el, dogus:sure };
  el.classList.add('dolu');
  el.innerHTML = '<div class="hpBar"><i style="width:100%"></i></div>';
  Audio2.plant();
  refreshHUD();
}
/* enerji paneli (hızlı soru — §4.19) */
function newEpQ(){
  const q = quickQ();
  G.epAnswer = q.a;
  $('epQ').textContent = q.q;
  const box = $('epOpts');
  box.innerHTML = '';
  q.o.forEach((o,i)=>{
    const b = document.createElement('button');
    b.className='epOpt'; b.textContent=o;
    b.addEventListener('click', ()=>{
      if (G.state!=='playing') return;
      if (i===G.epAnswer){
        G.energy += CONFIG.ENERGY_PER_Q;
        Audio2.energy();
        enerjiUcur(b);
        refreshHUD();
      } else Audio2.bad();
      panelTepki(i===G.epAnswer);
      newEpQ();
    });
    box.appendChild(b);
  });
  clearTimeout(G.epTimer);
  G.epTimer = setTimeout(()=>{ if(G.state==='playing') newEpQ(); }, CONFIG.EP_REFRESH*1000);
}
/* dalga sistemi (§4.19): dalga başına canavar sayısı/hızı artar */
function startWave(){
  G.wave++;
  Audio2.wave();
  $('waveChip').textContent = `Dalga ${G.wave}/${G.totalWaves}`;
  const count = 3 + G.wave*2 + G.tier;
  const isBossWave = G.tier===4 && G.wave===G.totalWaves;
  G.spawnQueue = [];
  for (let i=0;i<count;i++){
    G.spawnQueue.push({ delay: i*(3.2 - Math.min(1.8, G.wave*0.3)), boss:false });
  }
  if (isBossWave) G.spawnQueue.push({ delay: count*2 + 3, boss:true });
  G.mobsLeft = G.spawnQueue.length;
}
function spawnMob(boss){
  const r = rnd(0, G.rows-1);
  const q = mobQ();
  const el = document.createElement('div');
  el.className = 'mob';
  const baseHp = CONFIG.MOB_HP[G.tier] * (1 + G.wave*0.18);
  const m = { r, x: G.fieldW + 20, hp: boss? baseHp*4 : baseHp, maxHp: boss? baseHp*4 : baseHp,
    speed: (14 + G.wave*1.6 + G.tier*2) * (boss?0.6:1), q, boss, bossQLeft: boss?3:1, el, eating:null,
    tur: boss ? 'dev' : pick(['yesil','mor','turuncu','pembe']), faz: Math.random()*6, vurus:-9, yiyor:-9 };
  el.innerHTML = `<div class="mq">${q.q.length>14? q.q.slice(0,13)+'…' : q.q}</div><div class="hpBar"><i style="width:100%"></i></div>`;
  const b = CANAVAR_BOY[m.tur], k = canavarOlcek();
  el.style.width = Math.max(48, b.en*k) + 'px'; el.style.height = b.boy*k + 34 + 'px';
  el.addEventListener('click', ()=>openMobQ(m));
  $('field').appendChild(el);
  G.mobs.push(m);
}
/* SON ŞANS: kuleye ulaşan/yürüyen canavarın sorusu manuel cevaplanır (§4.19) */
function openMobQ(m){
  if (G.state!=='playing' || m.dead) return;
  G.state='mobq';
  G.pendingMob = m;
  G.mvLeft = m.boss ? m.bossQLeft : 1;
  showMobQ();
}
function showMobQ(){
  const m = G.pendingMob;
  const q = m.boss ? mobQ() : m.q;
  m.curQ = q;
  $('mvBas').textContent = m.boss ? `Koca canavar: ${4-G.mvLeft}. soru (3 soru)` : 'Bil, canavarcık hemen doysun!';
  $('mvResim').replaceChildren(OG.oge(m.tur + '_0', 128));
  $('mvQ').textContent = q.q;
  const box = $('mvOpts');
  box.innerHTML = '';
  q.o.forEach((o,i)=>{
    const b = document.createElement('button');
    b.className='opt oy-sik'; b.textContent=o;
    b.addEventListener('click', ()=>{
      [...box.children].forEach((x,j)=>{ x.disabled=true; if(j===q.a)x.classList.add('right'); else if(j===i)x.classList.add('wrong'); });
      if (i===q.a){
        G.mvLeft--;
        if (G.mvLeft<=0){
          setTimeout(()=>{ killMob(m, true); $('mobVeil').classList.remove('show'); G.state='playing'; }, 600);
        } else setTimeout(showMobQ, 700);
      } else {
        // yanlış: canavar yürümeye devam eder (ceza yok — sadece şans gitti)
        Audio2.bad();
        setTimeout(()=>{ $('mobVeil').classList.remove('show'); G.state='playing'; }, 800);
      }
    });
    box.appendChild(b);
  });
  $('mobVeil').classList.add('show');
}
function killMob(m, manual){
  if (m.dead) return;
  m.dead = true;
  m.el.remove();
  G.doyan.push({ x:m.x, r:m.r, tur:m.tur, t:0 });          // gülümseyip gider
  G.kills++; if (manual) G.manualKills++;
  G.score += CONFIG.KILL_POINT * (m.boss?5:1);
  G.mobsLeft--;
  Audio2.kill();
  refreshHUD();
}
function refreshHUD(){
  $('energyChip').textContent = G.energy;
  $('scoreChip').textContent = G.score;
  refreshShop();
}
function loop(ts){
  if (G.state!=='playing' && G.state!=='mobq'){ G.raf=0; return; }
  const dt = G.state==='mobq' ? 0 : Math.max(0, Math.min(0.05,(ts-G.lastTs)/1000||0.016));
  G.lastTs = ts;
  // spawn kuyruğu
  for (const s of G.spawnQueue){ s.delay -= dt; if (s.delay<=0 && !s.done){ s.done=true; spawnMob(s.boss); } }
  G.spawnQueue = G.spawnQueue.filter(s=>!s.done);
  // kuleler ateş eder (şeritteki en yakın canavar — §4.19)
  for (const key of Object.keys(G.towers)){
    const t = G.towers[key];
    const T = CONFIG.TOWERS[t.kind];
    if (T.kind==='wall') continue;
    t.cd -= dt;
    if (t.cd<=0){
      const targets = G.mobs.filter(m=>!m.dead && m.r===t.r && m.x > (t.c+1)*G.cellW - 6);
      if (targets.length){
        t.cd = T.rof;
        const tx = (t.c+0.7)*G.cellW;
        t.atis = sure;
        G.bullets.push({ x:tx, x0:tx, hedef:Math.min(...targets.map(m=>m.x)), r:t.r, dmg:T.dmg, aoe:T.kind==='aoe', tur:t.kind });
        Audio2.shoot();
      }
    }
  }
  // mermiler
  for (const b of G.bullets){
    b.x += 420*dt;
    const hit = G.mobs.find(m=>!m.dead && m.r===b.r && Math.abs(m.x - b.x) < 18);
    if (hit){
      b.done = true;
      Audio2.hit();
      kirinti(b.x, b.r, b.tur);
      if (b.aoe){
        G.mobs.filter(m=>!m.dead && m.r===b.r && Math.abs(m.x-b.x)<G.cellW*1.2).forEach(m=>damageMob(m,b.dmg));
      } else damageMob(hit, b.dmg);
    }
    if (b.x > G.fieldW+20) b.done = true;
  }
  G.bullets = G.bullets.filter(b=>!b.done);
  // canavarlar yürür / kule kemirir
  for (const m of G.mobs){
    if (m.dead) continue;
    const col = Math.floor(m.x / G.cellW) - 1;
    const tKey = m.r+','+Math.max(0,col);
    const tw = G.towers[tKey];
    if (tw && m.x <= (col+1)*G.cellW + 8 && col>=0){
      // kuleyi kemir
      tw.hp -= 26*dt;
      const bar = tw.el.querySelector('.hpBar i');
      if (bar) bar.style.width = Math.max(0,(tw.hp/tw.maxHp)*100)+'%';
      tw.el.classList.add('hasar'); m.yiyor = tw.yenen = sure;
      if (tw.hp<=0){ tw.el.innerHTML=''; tw.el.classList.remove('dolu','hasar'); toz(tw.c, tw.r); delete G.towers[tKey]; }
    } else {
      m.x -= m.speed*G.hiz*dt;
    }
    m.el.style.transform = `translate(${m.x}px, ${(m.r+TABAN)*G.cellH}px) translate(-50%,-100%)`;
    const bar = m.el.querySelector('.hpBar i');
    if (bar) bar.style.width = Math.max(0,(m.hp/m.maxHp)*100)+'%';
    if (m.x < -10) return endRound(false);     // bahçeye girdi
  }
  // dalga bitti mi?
  if (G.mobsLeft<=0 && !G.spawnQueue.length && G.mobs.every(m=>m.dead)){
    G.score += CONFIG.WAVE_BONUS;
    if (G.wave >= G.totalWaves) return endRound(true);
    startWave();
  }
  G.raf = requestAnimationFrame(loop);
}
function damageMob(m, dmg){
  m.hp -= dmg; m.vurus = sure;
  if (m.hp<=0) killMob(m,false);
}
function startRound(){
  G.state='playing';
  G.energy = CONFIG.START_ENERGY + (G.tier===1?25:0);
  G.score=0; G.kills=0; G.manualKills=0;
  G.wave=0; G.totalWaves = CONFIG.WAVES[G.tier];
  G.towers={}; G.selTower=null;
  G.mobs.forEach(m=>m.el && m.el.remove()); G.mobs=[];
  G.bullets=[]; G.doyan=[]; G.efekt=[]; $('field').classList.remove('sec');
  show('screen-game');
  buildShop(); newEpQ();                    // alt çubuk dolsun ki alan son ölçüsünü alsın
  layout(); buildGrid();
  startWave();
  refreshHUD();
  $('waveChip').textContent = `Dalga 1/${G.totalWaves}`;
  G.lastTs = performance.now();
  if (!G.raf) G.raf = requestAnimationFrame(loop);
}
function endRound(win){
  if (G.state!=='playing' && G.state!=='mobq') return;
  G.state='result';
  if (G.raf) cancelAnimationFrame(G.raf); G.raf=0;   // loop() içinden return ile gelince raf sıfırlanmıyor, "Tekrar Savun" döngüyü bir daha kurmuyordu
  clearTimeout(G.epTimer);
  win ? Audio2.win() : Audio2.lose();
  STATS.plays++; STATS.kills += G.kills;
  const isBest = G.score > (STATS.best[G.tier]||0);
  if (isBest) STATS.best[G.tier] = G.score;
  saveStats();
  BilnetBridge.submitScore({ gameId:'bilgi-savunmasi', score:G.score, tier:G.tier,
    stats:{ kills:G.kills, manualKills:G.manualKills, waves:G.wave, win } });
  $('resImg').src = resim(win ? 'zip_1' : 'yesil_mutlu');
  $('resTitle').textContent = win ? 'Bahçe korundu!' : 'Bahçeye girdiler!';
  $('resScore').textContent = G.score;
  $('resStats').innerHTML = `<span>${ikon('bayrak')} Dalga ${G.wave}/${G.totalWaves}</span><span><img class="oy-ikon" src="${resim('kalp')}" alt=""> ${G.kills} canavarcık doydu</span><span>${ikon('ampul')} ${G.manualKills} soruyla</span>` +
    (isBest?`<span class="rekor">${ikon('kupa')} Yeni rekor!</span>`:'');
  $('eduLine').textContent = 'Enerjini bilgiyle ürettin!';
  show('screen-result');
  refreshBest();
}
function refreshBest(){
  const b = STATS.best[G.tier]||0;
  $('bestLine').textContent = b>0 ? `${['','Etek','Yamaç','Tırmanış','Zirve'][G.tier]} rekorun: ${b}` : '';
}
document.querySelectorAll('.tierBtn').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.tierBtn').forEach(x=>x.classList.remove('on'));
  b.classList.add('on'); G.tier=parseInt(b.dataset.t,10); refreshBest();
}));
$('bPlay').addEventListener('click',()=>{ Audio2.init(); startRound(); });
$('bAgain').addEventListener('click',startRound);
$('bMenu').addEventListener('click',()=>{ G.state='menu'; clearTimeout(G.epTimer); show('screen-menu'); sahneHazirla(); refreshBest(); });
$('bQuitTop').addEventListener('click',()=>{ G.state='menu'; clearTimeout(G.epTimer); show('screen-menu'); sahneHazirla(); refreshBest(); });
EduKit.onHidden(() => { if (G.state === 'playing' || G.state === 'mobq') saveStats(); });   // gizlenince ve pagehide'da kaydet
addEventListener('resize',()=>{ if(G.state==='playing' || G.state==='mobq') layout(); else sahneHazirla(); });
const kanatResmi = new Image(); kanatResmi.src = resim('kanat');
OG.hazir.then(sahneHazirla, () => {});
sahneHazirla();
requestAnimationFrame(sahneCiz);
loadStats();
