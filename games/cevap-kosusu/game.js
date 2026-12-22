"use strict";
/* global OyunGorsel */
/* ================= CONFIG (EGITSEL-OYUN-PLANI §4.21 — aynen) ================= */
const CONFIG = {
  SPEED_MIN: 10, SPEED_MAX: 20,        // m/sn
  SPEED_RAMP: 0.07,                     // sn başına hız artışı
  FORK_START: 15, FORK_MIN: 10,         // yol ayrımı 15 sn → mesafeyle 10 sn'ye iner
  FORK_POINT: 150,                      // doğru ayrım × 150
  COIN_POINT: 5,                        // jeton × 5
  MUD_MS: 5000, MUD_FACTOR: 0.45,       // yanlış ayrım: 5 sn yavaşlama (ölüm yok)
  THEMES: [                             // mesafe (m) → bölge (TEMA)
    { d: 0,    ad:'cayir' },
    { d: 600,  ad:'guz' },
    { d: 1500, ad:'kar' },
    { d: 3000, ad:'gece' },
  ],
};
const { randInt: rnd, pick, shuffle } = EduKit;   // paylaşılan yardımcılar (games/_shared/edu-kit.js)
/* 3 şıklı kısa sorular (tabela boyutu — §4.21) */
function buildQ(){
  const k = rnd(0,3);
  let q, ans, opts;
  if (k===0){ const a=rnd(3,12),b=rnd(3,12); q=`${a}+${b}=?`; ans=String(a+b); opts=[ans,String(a+b+2),String(a+b-2)]; }
  else if (k===1){ const a=rnd(2,9),b=rnd(2,9); q=`${a}×${b}=?`; ans=String(a*b); opts=[ans,String(a*b+a),String(Math.max(1,a*b-b))]; }
  else if (k===2){ const W=[['cat','kedi'],['dog','köpek'],['sun','güneş'],['book','kitap'],['fish','balık'],['star','yıldız']];
    const [en,tr]=pick(W); q=`'${en}'?`; ans=tr;
    const o2=W.filter(w=>w[1]!==tr); opts=[ans,pick(o2)[1],pick(o2)[1]];
    while (new Set(opts).size<3) opts[2]=pick(o2)[1]; }
  else { const F=[['En hızlı?','çita','kaplumbağa','salyangoz'],['Canlı olan?','ağaç','taş','bulut'],['Gece parlar?','ay','güneş','gökkuşağı']];
    const f=pick(F); q=f[0]; ans=f[1]; opts=[f[1],f[2],f[3]]; }
  const o = shuffle([...new Set(opts)]).slice(0,3);
  while (o.length<3) o.push(ans+' ');
  return { q, o, a:o.indexOf(ans) };
}
/* tekrar-önleme: son ~8 sorunun metnini tut, tekrarsa yeniden üret (§4.21) */
const Q_HISTORY = [];
const Q_HISTORY_MAX = 8;
function genQ(){
  let res = buildQ();
  for (let tries=0; tries<12 && Q_HISTORY.includes(res.q); tries++) res = buildQ();
  Q_HISTORY.push(res.q);
  while (Q_HISTORY.length > Q_HISTORY_MAX) Q_HISTORY.shift();
  return res;
}

/* ================= Audio ================= */
const Audio2 = (() => {
  const { init, tone } = EduKit.audio;   // tek AudioContext + ilk jestte resume (games/_shared/edu-kit.js)
  return { init,
    coin: () => tone(900,0.07,'square',0.04),
    jump: () => tone(440,0.09,'square',0.04),
    ok: () => { tone(660,0.1,'triangle',0.07); tone(880,0.13,'triangle',0.07,0.09); },
    mud: () => { tone(180,0.3,'sawtooth',0.06); tone(140,0.35,'sawtooth',0.05,0.15); },
    crash: () => { tone(220,0.25,'sawtooth',0.07); tone(150,0.35,'sawtooth',0.07,0.15); },
    fanfare: () => [523,659,784,1046].forEach((f,i)=>tone(f,0.15,'triangle',0.07,i*0.11)) };
})();
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p){ const rec={...p,ts:Date.now()};
    try{ const r=await window.storage.get(this.QUEUE_KEY); const q=r&&r.value?JSON.parse(r.value):[];
      q.push(rec); while(q.length>50)q.shift(); await window.storage.set(this.QUEUE_KEY,JSON.stringify(q)); }catch(e){} },
};
const STATS_KEY = 'cevapkosusu_stats';
let STATS = { plays:0, best:0, bestDist:0, correct:0 };
function loadStats(){ try{ window.storage.get(STATS_KEY).then(r=>{ if(r&&r.value){ try{ STATS=Object.assign(STATS,JSON.parse(r.value)); }catch(e){} } refreshBest(); }); }catch(e){} }
function saveStats(){ try{ window.storage.set(STATS_KEY,JSON.stringify(STATS)); }catch(e){} }

/* ================= Game (pseudo-3D segment yol) ================= */
const $ = id => document.getElementById(id);
const cv = $('cv'), ctx2 = cv.getContext('2d');
const G = {
  state:'menu',
  lane:1, targetLane:1, laneX:1,        // 0,1,2
  jumpT:0, slideT:0,
  speed:CONFIG.SPEED_MIN, dist:0, coins:0, correct:0, wrong:0,
  mudUntil:0,
  objs:[],                               // {z, lane, type:'log'|'rock'|'branch'|'coin'|'sign', txt?, correct?}
  q:null, forkTimer:CONFIG.FORK_START, nextSpawn:0,
  raf:0, lastTs:0,
  sure:0, adim:0, gecen:[], camurBas:0, camurSon:0,   // yalnız görünüm: saniye, koşu adımı, altından geçilen kapılar, çamurlu yol
};
const ortak = ad => `<img class="oy-ikon" src="${OyunGorsel.yol('ortak', ad)}" alt="" draggable="false">`;
function soru(txt, tur){ const q = $('qLine'); q.textContent = txt; q.classList.toggle('iyi', tur === 'iyi'); q.classList.toggle('kotu', tur === 'kotu'); }
function show(id){ document.querySelectorAll('.screen').forEach(s=>s.classList.remove('show')); $(id).classList.add('show'); }
function spawnRow(z){
  // engel deseni: kütük (zıpla) / kaya (şerit değiştir) / alçak dal (kay) / jeton dizisi (§4.21)
  const r = Math.random();
  if (r < 0.34){
    const lane = rnd(0,2);
    G.objs.push({ z, lane, type: pick(['log','rock','branch']) });
  } else if (r < 0.6){
    const lane = rnd(0,2);
    for (let i=0;i<4;i++) G.objs.push({ z: z+i*3, lane, type:'coin' });
  } else if (r < 0.72){
    const l1 = rnd(0,2); let l2 = rnd(0,2); while(l2===l1) l2=rnd(0,2);
    G.objs.push({ z, lane:l1, type:pick(['log','rock']) });
    G.objs.push({ z, lane:l2, type:pick(['rock','branch']) });
  }
}
function spawnFork(){
  G.q = genQ();
  soru(G.q.q);
  const z = 70;
  for (let l=0;l<3;l++)
    G.objs.push({ z, lane:l, type:'sign', txt:G.q.o[l], correct:l===G.q.a, used:false });
}
function startRound(){
  G.state='playing';
  layout();
  G.lane=1; G.targetLane=1; G.laneX=1;
  G.jumpT=0; G.slideT=0;
  G.speed=CONFIG.SPEED_MIN; G.dist=0; G.coins=0; G.correct=0; G.wrong=0;
  G.mudUntil=0; G.objs=[]; G.q=null; G.gecen=[]; G.camurSon=0; efektler=[]; sonTema='cayir';
  G.forkTimer=CONFIG.FORK_START; G.nextSpawn=20;
  soru('');
  show('screen-game');
  refreshHUD();
  G.lastTs = performance.now();
  if (G.raf) cancelAnimationFrame(G.raf);   // bayat rAF id'si restart'ta döngüyü engelliyordu (siyah ekran) → temiz başlat
  G.raf = requestAnimationFrame(loop);
}
function refreshHUD(){
  $('distChip').textContent = Math.round(G.dist) + ' m';
  $('coinChip').textContent = G.coins;
  $('okChip').textContent = G.correct;
}
function loop(ts){
  if (G.state!=='playing'){ G.raf=0; return; }
  kaliteOlc(ts - G.lastTs);
  const dt = Math.max(0, Math.min(0.04,(ts-G.lastTs)/1000||0.016));   // ilk karenin saati başlangıçtan önce olabilir: geri koşma
  G.lastTs = ts;
  const now = performance.now();
  const mud = now < G.mudUntil;
  const spd = G.speed * (mud ? CONFIG.MUD_FACTOR : 1);
  G.speed = Math.min(CONFIG.SPEED_MAX, G.speed + CONFIG.SPEED_RAMP*dt);
  G.dist += spd * dt;
  G.sure += dt; G.adim += dt * (1.5 + spd * 0.075);
  temaIndir();
  // şerit yumuşak geçiş
  G.laneX += (G.targetLane - G.laneX) * Math.min(1, dt*12);
  // zıpla/kay zamanlayıcıları
  if (G.jumpT > 0){ G.jumpT -= dt; if (G.jumpT <= 0) for (const v of [-1, 1]) efekt('toz', v * 6, 1, [v * 12, 5]); }
  if (G.slideT > 0) G.slideT -= dt;
  // nesneler yaklaşır
  for (const o of G.objs) o.z -= spd * dt;
  for (const o of G.gecen) o.z -= spd * dt;
  G.gecen = G.gecen.filter(o => o.z > -2.4);
  // çarpışma / toplama (z 0 civarı)
  for (const o of G.objs){
    if (o.z > 1.2 || o.z < -1.2 || o.hit) continue;
    if (o.type === 'sign'){
      if (!o.used && o.z <= 0.6){
        // tabela çizgisini geçti: oyuncunun şeridi neredeyse karar
        G.objs.filter(s=>s.type==='sign').forEach(s=>s.used=true);
        if (o.lane === Math.round(G.laneX) || true){
          const chosen = G.objs.find(s=>s.type==='sign'&&s.lane===Math.round(G.laneX));
          const okSign = chosen && chosen.correct;
          if (okSign){ G.correct++; Audio2.ok(); soru('Doğru yol!', 'iyi'); }
          else { G.wrong++; G.mudUntil = now + CONFIG.MUD_MS; Audio2.mud(); soru('Çamurlu yol! 5 saniye yavaşsın', 'kotu');
            G.camurBas = G.dist + 3; G.camurSon = G.dist + CONFIG.MUD_MS/1000 * G.speed * CONFIG.MUD_FACTOR; }
          setTimeout(()=>{ if(G.state==='playing' && !G.q) soru(''); }, 1400);
          G.q = null;
          G.gecen = G.objs.filter(s=>s.type==='sign');          // kapılar üstümüzden geçip gitsin (yalnız görünüm)
          G.objs = G.objs.filter(s=>s.type!=='sign');
          refreshHUD();
        }
        break;
      }
      continue;
    }
    if (o.lane !== Math.round(G.laneX)) continue;
    if (o.type === 'coin'){
      if (Math.abs(o.z) < 0.9){ o.hit = true; G.coins++; Audio2.coin(); refreshHUD(); efekt('jeton_0', 0, 34, [0, 26]); }
      continue;
    }
    if (Math.abs(o.z) < 0.7){
      const dodged = (o.type==='log' && G.jumpT>0) || (o.type==='branch' && G.slideT>0);
      if (!dodged){
        o.hit = true;
        Audio2.crash();
        return endRound();                     // engele çarpış koşuyu bitirir
      }
    }
  }
  G.objs = G.objs.filter(o => o.z > -3 && !o.hit);
  // spawn ilerisi
  if (G.dist > G.nextSpawn){
    G.nextSpawn += rnd(14, 22);
    if (!G.q) spawnRow(80);
  }
  // yol ayrımı zamanlayıcısı (15sn → 10sn) (§4.21)
  if (!G.q){
    G.forkTimer -= dt;
    if (G.forkTimer <= 0){
      spawnFork();
      G.forkTimer = Math.max(CONFIG.FORK_MIN, CONFIG.FORK_START - G.dist/400);
    }
  }
  refreshHUD();
  draw(dt);
  G.raf = requestAnimationFrame(loop);
}
/* ================= Görünüm =================
   Resimler Blender'da çizildi (tools/blender/oyunlar/cevap-kosusu.py → js/gorsel/cevap-kosusu.js); çizici js/oyun-gorsel.js.
   Oyun kuralı z tabanlıdır, buradaki hiçbir şey çarpışmayı etkilemez.
   Birim: "çizim pikseli" (çp). Yol 193,33 çp, şerit arası 58 çp, 1 m = 28 çp. */
const YOL_CP = 58 / 0.3, M_CP = 28, YOL_BOY = 448, UZAK = 90;
const RG = OyunGorsel.ac('cevap-kosusu', { once: ['kosucu', 'engel', 'cayir', 'yol_cayir', 'yoluzak_cayir', 'ufuk_cayir'] });
const TEMA = {
  cayir: { gok: ['#4fb0f2', '#d9f3ff'], cim: '#7ed257', pus: '#d9f3ff', sayfa: 'cayir', yol: 'cayir', ufuk: 'cayir', bulut: 1,
    bitki: ['c_agac', 'c_cali', 'c_agac2', 'c_cicek', 'c_cam', 'c_mantar', 'c_cicek', 'c_agac', 'c_cali'] },
  guz: { gok: ['#6fb7ea', '#ffe8c4'], cim: '#dcb656', pus: '#ffe8c4', sayfa: 'guz', yol: 'guz', ufuk: 'guz', bulut: 1,
    bitki: ['s_agac', 's_cali', 's_agac2', 's_cam', 's_cali', 's_agac', 's_agac2'] },
  kar: { gok: ['#7fb9ef', '#eaf6ff'], cim: '#eef5ff', pus: '#eaf6ff', sayfa: 'kar', yol: 'kar', ufuk: 'kar', bulut: 1,
    bitki: ['k_cam', 'k_kaya', 'k_cam2', 'k_cam', 'k_kristal', 'k_cam2'] },
  gece: { gok: ['#1b2266', '#7d7fd6'], cim: '#eef5ff', pus: '#8f93e0', sayfa: 'kar', yol: 'kar', ufuk: 'kar', bulut: 0, ay: 1, golge: '#b3bbf2',
    bitki: ['k_cam', 'k_kristal', 'k_cam2', 'k_kristal', 'k_cam', 'k_kaya'] },
};
let en = 1, boy = 1, dpr = 1;
/* Yavaş cihaz: kareler ortalama 22 ms'yi aşarsa tuval çözünürlüğü kademe kademe düşer (oyun akıcı kalsın) */
let kalite = 1, kareTop = 0, kareSay = 0;
function kaliteOlc(ms){
  if (ms <= 0 || ms > 250) return;                                 // ilk kare ya da sekme değişti, ölçme
  kareTop += ms;
  if (++kareSay < 24) return;
  const ort = kareTop / kareSay; kareTop = kareSay = 0;
  if (ort > 22 && kalite > 0.55){ kalite = Math.max(0.55, kalite * (ort > 34 ? 0.7 : 0.85)); layout(); }
}
function layout(){
  dpr = Math.min(2, devicePixelRatio || 1) * kalite;
  en = innerWidth; boy = innerHeight;
  cv.width = Math.round(en * dpr); cv.height = Math.round(boy * dpr);
  cv.style.width = en + 'px'; cv.style.height = boy + 'px';
}
/* perspektif: z (m, 0 = koşucu) → ekran. k = çizim pikseli başına css pikseli */
const HORIZON = () => boy * 0.40;
function project(z, lane){
  const t = 1 / (1 + (z + 1.2) * 0.14);
  const s = 0.11 + 0.89 * t, roadW = Math.min(en * 1.12, boy * 1.25) * s;
  return { x: en / 2 + (lane - 1) * roadW * 0.3, y: HORIZON() + (boy - HORIZON()) * t, s, roadW, k: roadW / YOL_CP };
}
const temaAdi = d => { let i = 0; CONFIG.THEMES.forEach((th, n) => { if (d >= th.d) i = n; }); return CONFIG.THEMES[i].ad; };
const temaHazir = ad => ['yol_', 'yoluzak_', 'ufuk_'].every(o => RG.resim(o + TEMA[ad].yol)) && RG.resim(TEMA[ad].sayfa);
/** Bu mesafenin teması; resimleri daha inmediyse yürürlükteki tema sürer. */
let sonTema = 'cayir';
const temaAl = d => { const ad = temaAdi(d); return temaHazir(ad) ? ad : sonTema; };
/** Sıradaki temanın resimlerini yol üstünde, varmadan önce indir. */
function temaIndir(){
  for (const th of CONFIG.THEMES) if (G.dist > th.d - 450){
    const t = TEMA[th.ad];
    for (const ad of [t.sayfa, 'yol_' + t.yol, 'yoluzak_' + t.yol, 'ufuk_' + t.ufuk]) RG.yukle(ad).catch(() => {});
  }
}

/* yol dokusunun küçültülmüş kopyaları: uzakta satırlar titremesin */
const kucukler = {};
function doku(ad){
  if (!kucukler[ad]){
    const r = RG.resim(ad); if (!r) return null;
    const d = [r];
    for (let i = 0; i < 5; i++){
      const o = d[i], c = document.createElement('canvas');
      c.width = o.width; c.height = Math.max(4, o.height >> 1);
      const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high';
      cx.drawImage(o, 0, 0, o.width, o.height, 0, 0, c.width, c.height);
      d.push(c);
    }
    kucukler[ad] = d;
  }
  return kucukler[ad];
}
function satir(ad, genCp, bas, son, y, dy, k, kx){
  const d = doku(ad); if (!d) return;
  const cp = (son - bas) * M_CP;                                  // satırın kapladığı yol boyu
  let i = 0; while (i < d.length - 1 && cp * d[i].height / YOL_BOY > 2 * dy * dpr) i++;
  const r = d[i], H = r.height, h = Math.min(H, Math.max(1, cp * H / YOL_BOY));
  const u = (((son * M_CP) % YOL_BOY) + YOL_BOY) % YOL_BOY;
  const sy = Math.min(H - h, Math.max(0, H - u * H / YOL_BOY));
  const g = genCp * k;
  ctx2.drawImage(r, 0, sy, r.width, h, kx - g / 2, y, g, dy + 0.6);
  if (ad.startsWith('yoluzak') && g < en){                         // dokunun yetmediği kenarlar: aynı çimen, ayna
    const p = r.width * 0.36, pg = p * g / r.width;
    ctx2.save(); ctx2.scale(-1, 1);
    ctx2.drawImage(r, 0, sy, p, h, -(kx - g / 2) - 0.5, y, pg, dy + 0.6);
    ctx2.drawImage(r, r.width - p, sy, p, h, -(kx + g / 2) - pg + 0.5, y, pg, dy + 0.6);
    ctx2.restore();
  }
}
/** Bölge sınırında (±9 m) iki zemin birbirine karışır: [[doku, alfa], …] */
function zeminTemasi(d){
  const t = TEMA[temaAl(d)].yol;
  for (const th of CONFIG.THEMES) if (th.d && Math.abs(d - th.d) < 9){
    const a = TEMA[temaAl(th.d - 1)].yol, b = TEMA[temaAl(th.d)].yol;
    return a === b ? [[a, 1]] : [[a, 1], [b, (d - th.d + 9) / 18]];
  }
  return [[t, 1]];
}
function zeminCiz(){
  const H = HORIZON(), D = boy - H, kx = en / 2;
  ctx2.fillStyle = TEMA[temaAl(G.dist + UZAK)].cim; ctx2.fillRect(0, H, en, D);
  const zz = y => 1 / (0.14 * Math.max(0.012, (y - H) / D)) - 1 / 0.14 - 1.2;
  for (let y = H; y < boy;){
    const dy = Math.max(1 / dpr, Math.min(4, 1.4 + (y - H) * 0.009)), bas = zz(y + dy), son = zz(y);
    const p = 0.11 + 0.89 * (y + dy / 2 - H) / D, k = Math.min(en * 1.12, boy * 1.25) * p / YOL_CP;
    for (const [t, alfa] of zeminTemasi(G.dist + bas)){
      ctx2.globalAlpha = alfa;
      if (k <= 0.8 || 2.2 * YOL_CP * k < en) satir('yoluzak_' + t, 6.5 * YOL_CP, G.dist + bas, G.dist + son, y, dy, k, kx);   // yakın doku ekranı kaplıyorsa altı görünmez
      if (k > 0.8) satir('yol_' + t, 2.4 * YOL_CP, G.dist + bas, G.dist + son, y, dy, k, kx);
    }
    ctx2.globalAlpha = 1;
    y += dy;
  }
}
/* gökyüzü geçişi ile ufuk resmi tuval çözünürlüğünde bir kez hazırlanır, her karede olduğu gibi basılır */
const gokler = {};
function gokHazir(ad){
  const t = TEMA[ad], u = RG.resim('ufuk_' + t.ufuk), anahtar = [cv.width, cv.height, !!u].join();
  if (gokler[ad] && gokler[ad].anahtar === anahtar) return gokler[ad];
  const H = HORIZON(), k = Math.max(en / 1360, H / 330), pay = Math.ceil(en * 0.03), yap = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };
  const [zemin, x1] = yap(en, H + 1), g = x1.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, t.gok[0]); g.addColorStop(1, t.gok[1]); x1.fillStyle = g; x1.fillRect(0, 0, en, H + 1);
  let ufuk = null; const w = 1600 * k, h = 280 * k;
  if (u){ const [c, x2] = yap(en + 2 * pay, h); x2.imageSmoothingQuality = 'high'; x2.drawImage(u, en / 2 + pay - w / 2, 0, w, h); ufuk = c; }
  return (gokler[ad] = { anahtar, zemin, ufuk, pay, k, y: H + 5 * k - h * 262 / 280, h });
}
function gokCiz(ad, alfa){
  const t = TEMA[ad], H = HORIZON();
  ctx2.save(); ctx2.globalAlpha = alfa;
  const g = gokHazir(ad), k = g.k, kay = (G.laneX - 1) * -en * 0.012;
  ctx2.drawImage(g.zemin, 0, 0, g.zemin.width / dpr, g.zemin.height / dpr);
  if (t.ay){
    ctx2.fillStyle = '#fff';
    for (let i = 0; i < 46; i++){                                  // yıldızlar
      const r = kesir(i * 7.13);
      ctx2.globalAlpha = alfa * (0.35 + 0.55 * Math.abs(Math.sin(G.sure * (0.6 + r) + i)));
      ctx2.beginPath(); ctx2.arc(kesir(i * 3.7) * en, kesir(i * 5.31) * H * 0.62, 0.8 + r * 1.5, 0, 7); ctx2.fill();
    }
    ctx2.globalAlpha = alfa;
    RG.ciz(ctx2, 'ay', en * 0.68 + kay, H * 0.21, k * 1.9);
  }
  if (t.bulut) for (let i = 0; i < 5; i++){
    const gen = en + 320 * k, x = ((kesir(i * 9.7 + 0.2) * gen + G.sure * (5 + i * 2)) % gen) - 160 * k;
    RG.ciz(ctx2, 'bulut_' + (i % 2), x + kay, H * (0.20 + 0.11 * ((i * 2) % 5)), k * (0.75 + 0.12 * (i % 3)));
  }
  if (g.ufuk) ctx2.drawImage(g.ufuk, Math.round((kay * 2 - g.pay) * dpr) / dpr, Math.round(g.y * dpr) / dpr, g.ufuk.width / dpr, g.ufuk.height / dpr);
  ctx2.restore();
}
const kesir = v => { const s = Math.sin(v * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

/* yumuşak gölge: bir kez çizilir, her yerde yassıltılıp kullanılır */
const golgeRes = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(38,28,22,.55)'); g.addColorStop(0.55, 'rgba(38,28,22,.32)'); g.addColorStop(1, 'rgba(38,28,22,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })();
function golge(x, y, rx, ry, alfa = 1){ const a = ctx2.globalAlpha; ctx2.globalAlpha = a * alfa; ctx2.drawImage(golgeRes, x - rx, y - ry, rx * 2, ry * 2); ctx2.globalAlpha = a; }

/* yol kenarı bitkileri: yerleri mesafeden hesaplanır (kayıt tutulmaz) */
const ARALIK = 4.2;
function bitkiler(liste){
  for (let i = Math.floor((G.dist - 3) / ARALIK); i * ARALIK < G.dist + UZAK + 12; i++) for (const yan of [-1, 1]){
    const n = i * 2 + (yan > 0 ? 1 : 0), r = kesir(n * 1.7), D = i * ARALIK + r * 2.6, z = D - G.dist;
    if (z < -2.6 || z > UZAK + 12) continue;
    const b = TEMA[temaAl(D)].bitki, ad = b[Math.floor(kesir(n * 2.3) * b.length)], o = RG.olcu(ad);
    if (!o) continue;
    const yer = 1.86 + o.w / 2 / 58 + kesir(n * 3.1) * (o.h > 50 ? 1.9 : 0.8);         // şerit birimi: yolun dışında
    liste.push({ z, ciz(p){ golge(p.x, p.y, o.w * 0.46 * p.k, o.w * 0.13 * p.k, 0.75); RG.ciz(ctx2, ad, p.x, p.y, p.k * (0.86 + kesir(n * 4.7) * 0.34), { aynala: kesir(n * 5.9) > 0.5 }); }, lane: 1 + yan * yer });
  }
}
function tabelaYaz(txt, p){
  const w = 47 * p.k, h = 19 * p.k, y = p.y - 60 * p.k;
  let f = h * 0.92;
  ctx2.font = `900 100px Nunito, system-ui`;
  f = Math.min(f, w * 100 / Math.max(1, ctx2.measureText(txt).width));
  ctx2.font = `900 ${f}px Nunito, system-ui`;
  ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle'; ctx2.fillStyle = '#5a2f10';
  ctx2.fillText(txt, p.x, y + f * 0.05);
}
const NESNE = {
  coin(o, p){ const y = 13 + Math.sin(G.sure * 4 + o.z) * 1.5; golge(p.x, p.y, 8 * p.k, 2.4 * p.k, 0.7);
    RG.ciz(ctx2, 'jeton_' + (Math.floor(G.sure * 11 + o.z * 0.6 + 800) % 8), p.x, p.y - y * p.k, p.k * 1.12); },
  log(o, p){ golge(p.x, p.y, 31 * p.k, 6 * p.k); RG.ciz(ctx2, 'kutuk', p.x, p.y, p.k); },
  rock(o, p){ golge(p.x, p.y, 30 * p.k, 7 * p.k); RG.ciz(ctx2, 'kaya', p.x, p.y, p.k); },
  branch(o, p){ golge(p.x, p.y, 32 * p.k, 5 * p.k, 0.8); RG.ciz(ctx2, 'dal', p.x, p.y, p.k); },
  sign(o, p){ for (const y of [-25, 25]) golge(p.x + y * p.k, p.y, 8 * p.k, 2.6 * p.k); RG.ciz(ctx2, 'kapi', p.x, p.y, p.k); tabelaYaz(o.txt, p); },
};
const SURE_HAREKET = 0.55;                                         // zıplama / kayma süresi (jump, slide ile aynı)
function kosucuCiz(){
  if (G.state === 'menu') return;                                 // menüde Zıp panonun üstünde, yüzü bize dönük
  const p = project(0, G.laneX), k = p.k * 1.08;
  const j = G.jumpT > 0 ? Math.min(1, (SURE_HAREKET - G.jumpT) / SURE_HAREKET) : 0;
  const yuk = G.jumpT > 0 ? Math.sin(j * Math.PI) * 34 : 0;
  let ad = 'kos_' + (Math.floor(G.adim * 8) % 8);
  if (G.jumpT > 0) ad = j < 0.36 ? 'yukari' : j < 0.62 ? 'tepe' : 'asagi';
  else if (G.slideT > 0) ad = 'kay';
  golge(p.x, p.y - 1 * p.k, (17 - yuk * 0.14) * p.k, (5 - yuk * 0.05) * p.k, 1 - yuk * 0.012);
  RG.ciz(ctx2, ad, p.x, p.y - yuk * p.k, k, { don: (G.targetLane - G.laneX) * 0.16 });
}
/* kısa efektler: toz, toplanan jeton */
let efektler = [];
function efekt(ad, dx, dy, v){ efektler.push({ ad, dx, dy, v, t: 0, serit: G.laneX, dist: G.dist }); }
function efektCiz(dt){
  efektler = efektler.filter(e => (e.t += dt) < 0.45);
  for (const e of efektler){
    const u = e.t / 0.45, p = project(e.ad === 'toz' ? Math.max(-1.1, e.dist - G.dist) : 0, e.serit);
    RG.ciz(ctx2, e.ad, p.x + (e.dx + e.v[0] * u) * p.k, p.y - (e.dy + e.v[1] * u) * p.k, p.k * (0.55 + u * 0.75), { alfa: 1 - u });
  }
}
function draw(dt = 0){
  ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
  const H = HORIZON(), simdi = temaAl(G.dist), ileri = temaAl(G.dist + 70);
  if (!RG.resim('kosucu')){ ctx2.fillStyle = '#8fd0f4'; ctx2.fillRect(0, 0, en, boy); return; }
  sonTema = simdi;
  gokCiz(simdi, 1);
  if (ileri !== simdi){                                            // yeni bölge ufukta belirdikçe gökyüzü de değişir
    const s = CONFIG.THEMES.find(th => th.ad === ileri).d; gokCiz(ileri, Math.max(0, Math.min(1, 1 - (s - G.dist) / 70)));
  }
  zeminCiz();
  const pus = ctx2.createLinearGradient(0, H, 0, H + (boy - H) * 0.22), pr = TEMA[ileri].pus;
  pus.addColorStop(0, pr); pus.addColorStop(1, pr + '00');
  ctx2.globalAlpha = 0.5; ctx2.fillStyle = pus; ctx2.fillRect(0, H - 1, en, (boy - H) * 0.22 + 1); ctx2.globalAlpha = 1;
  // çamur birikintileri yolun üstünde
  if (G.camurSon > G.dist) for (let m = Math.ceil((G.camurBas - 2) / 2.2) * 2.2; m < Math.min(G.camurSon, G.dist + 45); m += 2.2){
    const z = m - G.dist; if (z < -1.4) continue;
    const n = Math.round(m / 2.2), p = project(z, (n * 2) % 3 + (kesir(n) - 0.5) * 0.3); RG.ciz(ctx2, 'camur', p.x, p.y, p.k * (0.75 + kesir(n * 2) * 0.35), { ey: 0.8 });
  }
  const liste = [];
  bitkiler(liste);
  for (const o of G.objs) if (o.z >= -1.6 && o.z <= UZAK + 6) liste.push({ z: o.z, lane: o.lane, ciz: p => NESNE[o.type](o, p) });
  for (const o of G.gecen) liste.push({ z: o.z, lane: o.lane, ciz: p => NESNE.sign(o, p) });
  liste.sort((a, b) => b.z - a.z);
  let kosucu = false;
  for (const o of liste){
    if (!kosucu && o.z < 0){ kosucu = true; kosucuCiz(); }
    const p = project(o.z, o.lane);
    ctx2.globalAlpha = Math.max(0, Math.min(1, (UZAK + 6 - o.z) / 14, (o.z + 2.4) / 1.1));
    if (p.x > -120 * p.k && p.x < en + 120 * p.k) o.ciz(p);
    ctx2.globalAlpha = 1;
  }
  if (!kosucu) kosucuCiz();
  efektCiz(dt);
  const gg = TEMA[simdi].golge;
  if (gg){ ctx2.globalCompositeOperation = 'multiply'; ctx2.fillStyle = gg; ctx2.fillRect(0, 0, en, boy); ctx2.globalCompositeOperation = 'source-over'; }
}
/* menünün arkasında yol usulca akar (hareket azaltma açıksa durur) */
const AZ_HAREKET = matchMedia('(prefers-reduced-motion: reduce)');
let vitrinSon = 0;
function vitrin(ts){
  if (G.state !== 'menu') return;
  if (vitrinSon) kaliteOlc(ts - vitrinSon);
  const dt = Math.min(0.05, (ts - vitrinSon) / 1000 || 0); vitrinSon = ts;
  G.sure += dt; G.dist += dt * 5; G.adim += dt * 1.7;
  draw(dt);
  if (!AZ_HAREKET.matches) requestAnimationFrame(vitrin);
}
function vitrinAc(){
  G.objs = []; G.gecen = []; G.camurSon = 0; G.dist = 40; G.laneX = G.targetLane = 1; G.jumpT = G.slideT = 0;
  layout(); requestAnimationFrame(vitrin);
}
function endRound(){
  if (G.state!=='playing') return;
  G.state='result';
  const score = Math.round(G.dist) + G.correct*CONFIG.FORK_POINT + G.coins*CONFIG.COIN_POINT;   // §4.21 skor formülü
  STATS.plays++; STATS.correct += G.correct;
  const isBest = score > STATS.best;
  if (isBest) STATS.best = score;
  if (G.dist > STATS.bestDist) STATS.bestDist = Math.round(G.dist);
  saveStats();
  BilnetBridge.submitScore({ gameId:'cevap-kosusu', score, tier: G.dist>=3000?4:G.dist>=1500?3:G.dist>=600?2:1,
    stats:{ dist:Math.round(G.dist), correct:G.correct, wrong:G.wrong, coins:G.coins } });
  $('resTitle').textContent = G.dist>=3000 ? 'Zirveye koştun!' : 'Koşu bitti!';
  $('resScore').textContent = score;
  $('resStats').innerHTML = `<span>${ortak('bayrak')} ${Math.round(G.dist)} m</span><span>${ortak('tik')} ${G.correct} doğru yol</span>` +
    `<span>${ortak('damla')} ${G.wrong} çamur</span><span>${ortak('jeton')} ${G.coins}</span>` + (isBest?`<span class="rekor">${ortak('kupa')} Yeni rekor!</span>`:'');
  $('eduLine').textContent = G.correct>0 ? `Koşarken ${G.correct} soruya doğru yön verdin!` : 'Ayakların ısındı. Soruyu oku, doğru kapıya gir!';
  if (G.dist>=1500) Audio2.fanfare();
  show('screen-result');
  refreshBest();
}
function refreshBest(){
  $('bestLine').textContent = STATS.best>0 ? `Rekorun: ${STATS.best} puan, ${STATS.bestDist} m` : '';
}
/* giriş: swipe 4 yön (§4.21) + ok tuşları */
let touchStart=null;
cv.addEventListener('pointerdown', e=>{ touchStart={x:e.clientX,y:e.clientY}; });
cv.addEventListener('pointerup', e=>{
  if (!touchStart || G.state!=='playing'){ touchStart=null; return; }
  const dx=e.clientX-touchStart.x, dy=e.clientY-touchStart.y;
  touchStart=null;
  if (Math.abs(dx)<18 && Math.abs(dy)<18) return;
  if (Math.abs(dx)>Math.abs(dy)) move(Math.sign(dx));
  else dy<0 ? jump() : slide();
});
function move(d){ G.targetLane = Math.max(0, Math.min(2, G.targetLane + d)); }
function jump(){ if (G.jumpT<=0 && G.slideT<=0){ G.jumpT=0.55; Audio2.jump(); } }
function slide(){ if (G.slideT<=0 && G.jumpT<=0){ G.slideT=0.55; for (const v of [-1, 1]) efekt('toz', v * 8, 2, [v * 14, 7]); } }
addEventListener('keydown', e=>{
  if (G.state!=='playing') return;
  if (e.code==='ArrowLeft'||e.code==='KeyA') move(-1);
  if (e.code==='ArrowRight'||e.code==='KeyD') move(1);
  if (e.code==='ArrowUp'||e.code==='KeyW'||e.code==='Space'){ e.preventDefault(); jump(); }
  if (e.code==='ArrowDown'||e.code==='KeyS') slide();
  if (e.code==='KeyP'||e.code==='Escape') pauseGame();
});
$('bPlay').addEventListener('click',()=>{ Audio2.init(); startRound(); });
$('bAgain').addEventListener('click',startRound);
function menuye(){ G.state='menu'; show('screen-menu'); refreshBest(); vitrinAc(); }
$('bMenu').addEventListener('click', menuye);
function pauseGame(){ if(G.state!=='playing')return; G.state='paused'; $('pauseVeil').classList.add('show'); }
$('bPause').addEventListener('click',pauseGame);
$('bResume').addEventListener('click',()=>{ if(G.state!=='paused')return; G.state='playing'; $('pauseVeil').classList.remove('show'); G.lastTs=performance.now(); if(!G.raf)G.raf=requestAnimationFrame(loop); });
$('bQuit').addEventListener('click',()=>{ $('pauseVeil').classList.remove('show'); menuye(); });
EduKit.onHidden(() => { if (G.state === 'playing'){ pauseGame(); saveStats(); } });   // gizlenince duraklat, pagehide'da da kaydet
addEventListener('resize',()=>{ layout(); if (G.state!=='playing') draw(); });
loadStats();
layout(); draw();
RG.hazir.then(() => { if (G.state==='menu') vitrinAc(); }, () => {});   // resim inmezse oyun yine çalışır (düz renk)
