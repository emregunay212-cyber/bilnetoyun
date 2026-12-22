/* ============================================
   Zindan Okçusu — oda oda ilerleyen yaylı macera: beceri seçimi, ekipman, dört bölge
   --------------------------------------------
   Klasik <script>; yükleme sırası index.html'de (js/gorsel/*.js → js/oyun-gorsel.js → game.js).
   Zıp vakumlu oklar atar; yenilen yaratık gülümseyip uçar gider (kan, ölüm, silah dili yok).
   Kayıt: localStorage 'zindan_okcusu_save_v1' (altın, ekipman, bölüm, yetenek).
   ============================================ */
'use strict';
/* global OyunGorsel */

const cv=document.getElementById('game'), ctx=cv.getContext('2d');
let W=0,H=0,DPR=1,OLCEK=1, bounds={left:10,top:78,right:0,bottom:0};

function resize(){
  /* Oyun dünyası en az ~980×580 birim: büyük ekranda (akıllı tahta) alan genişlemez, çizimler büyür.
     W/H/bounds dünya birimidir; ekran pikseli = birim × OLCEK. */
  const gen=window.innerWidth, yuk=window.innerHeight;
  OLCEK=clamp(Math.min(gen/980,yuk/580),1,2.8);
  DPR=Math.min(window.devicePixelRatio||1,2)*OLCEK;W=gen/OLCEK;H=yuk/OLCEK;
  cv.width=Math.floor(W*DPR);cv.height=Math.floor(H*DPR);
  cv.style.width=gen+'px';cv.style.height=yuk+'px';
  document.documentElement.style.setProperty('--olcek',OLCEK.toFixed(3));
  document.documentElement.style.setProperty('--ekran',clamp(Math.min(gen/1120,yuk/700),1,2.4).toFixed(3));
  ctx.setTransform(DPR,0,0,DPR,0,0);
  /* Spec #6: dar portrait ekranlarda (9:16, 19.5:9) HUD'ı daha sıkı tut ve
     yan margin'i küçült ki oyuncunun görüş alanı genişlesin (claustrophobia fix). */
  const portrait=H>W, narrow=W<600;
  const sideM=narrow?6:10;
  const topM=(narrow?90:portrait?84:86);
  const botM=narrow?12:10;
  bounds={left:sideM,top:topM,right:W-sideM,bottom:H-botM};
  if(player){player.x=clamp(player.x,bounds.left+player.r,bounds.right-player.r);
             player.y=clamp(player.y,bounds.top+player.r,bounds.bottom-player.r);}
  odaKirli=true;
}
window.addEventListener('resize',()=>{resize();if(isCombat())susDiz();});
window.addEventListener('orientationchange',()=>setTimeout(resize,200));

/* ---- helpers ---- */
const TAU=Math.PI*2;
const rand=(a,b)=>a+Math.random()*(b-a);
const randInt=(a,b)=>Math.floor(rand(a,b+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const chance=p=>Math.random()<p;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const fmt=n=>Math.round(n).toLocaleString('tr-TR');
function dist(ax,ay,bx,by){return Math.hypot(ax-bx,ay-by);}
const $=id=>document.getElementById(id);
function clrNode(n){while(n.firstChild)n.removeChild(n.firstChild);}
function mkEl(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
/* İkon adresi: 'g/ad' oyunun Blender çizimi, 'o/ad' ortak çizim, düz ad hazır ikon seti (ikon/) */
function ikYol(ad){return ad.startsWith('g/')?OyunGorsel.yol('zindan-okcusu',ad.slice(2)):ad.startsWith('o/')?OyunGorsel.yol('ortak',ad.slice(2)):'../../assets/images/oyun/zindan-okcusu/ikon/'+ad+'.svg';}
function ikHtml(ad,ek){return '<img class="ik'+(ek?' '+ek:'')+'" src="'+ikYol(ad)+'" alt="" draggable="false">';}
function ikEl(ad){const r=mkEl('img','ik');r.src=ikYol(ad);r.alt='';r.draggable=false;return r;}
document.querySelectorAll('img[data-plus]').forEach(r=>{r.draggable=false;r.src=ikYol(r.dataset.plus);});

/* ============================ SAVE ============================ */
const SAVE_KEY='zindan_okcusu_save_v1';
function defaultSave(){return{gold:0,chapterProgress:0,mapProgress:0,inventory:[],equipped:{silah:null,zirh:null,yuzuk:null,bot:null,tilsim:null},bestEndless:0,_uid:0};}
let save=defaultSave();
function migrate(s){
  if(!s.equipped)s.equipped={silah:null,zirh:null,yuzuk:null,bot:null,tilsim:null};
  if(!Array.isArray(s.inventory))s.inventory=[];
  if(typeof s.gold!=='number')s.gold=0;
  if(typeof s.mapProgress!=='number')s.mapProgress=0;
  if(typeof s.chapterProgress!=='number')s.chapterProgress=Math.floor((s.mapProgress||0)/5);
  if(typeof s._uid!=='number')s._uid=s.inventory.length;
  if(typeof s.bestEndless!=='number')s.bestEndless=0;
  for(const it of s.inventory){if(it&&!it.variant){const vs=VARIANTS[it.slot];it.variant=vs?vs[0].key:'power';if(!it.name)it.name=genName(it.slot,it.variant);}
    if(it&&it.name)it.name=it.name.replace(/^Kan /,'Mercan ').replace(/^Zehir /,'Yaprak ').replace('Vahşi Mühür','Cesur Mühür');} /* eski kayıttaki adlar */
}
function loadSave(){
  try{const v=localStorage.getItem(SAVE_KEY);if(v){save=JSON.parse(v);migrate(save);}}catch(e){}
}
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch(e){}}

/* ============================ ITEMS ============================ */
const SLOTS=['silah','zirh','yuzuk','bot','tilsim'];
const SLOT_META={silah:{name:'Yay',icon:'g/i_yay'},zirh:{name:'Kalkan',icon:'g/i_zirh'},yuzuk:{name:'Yüzük',icon:'g/i_yuzuk'},bot:{name:'Bot',icon:'g/i_bot'},tilsim:{name:'Tılsım',icon:'g/i_tilsim'}};
const RARITY=[ /* c: çerçeve, t: açık zeminde okunur yazı rengi */
  {key:'common',name:'Sıradan',c:'#9fb0bd',t:'#4e6272',mult:1,   cost:1},
  {key:'rare',  name:'Nadir',  c:'#4a9fe8',t:'#17639f',mult:1.6, cost:1.5},
  {key:'epic',  name:'Epik',   c:'#a26bec',t:'#6b35b8',mult:2.4, cost:2.2},
  {key:'legendary',name:'Efsanevi',c:'#f5b52e',t:'#8a5a00',mult:3.5,cost:3},
  {key:'mythic',name:'Mitik',  c:'#f0567a',t:'#b3204a',mult:5.0, cost:4.2},
];
const rIdx=k=>RARITY.findIndex(r=>r.key===k);
const ADJ=['Alev','Buz','Gölge','Fırtına','Güneş','Yaprak','Kristal','Demir','Mercan','Kadim','Yıldız'];
/* Her slotta farklı varyantlar — farklı stat dağılımları. stats(f,rm,high,myth) */
const VARIANTS={
  silah:[
    {key:'power',name:'Ağır Yay',desc:'Çok güçlü',stats:(f,rm,hi,my)=>({dmg:6.2*f, ...(hi?{fireMul:0.95}:{}), ...(my?{critDmg:0.25*rm}:{})})},
    {key:'swift',name:'Çevik Yay',desc:'Atış hızı odaklı',stats:(f,rm,hi,my)=>({dmg:3.9*f, fireMul:0.90-(hi?0.04:0)-(my?0.03:0), ...(my?{front:1}:{})})},
  ],
  zirh:[
    {key:'guard',name:'Çelik Kalkan',desc:'Yüksek can',stats:(f,rm,hi,my)=>({maxHp:27*f, def:0.02*rm, ...(my?{def:0.05*rm}:{})})},
    {key:'ward',name:'Büyülü Kalkan',desc:'Yüksek savunma',stats:(f,rm,hi,my)=>({maxHp:14*f, def:0.05*rm+(hi?0.02*rm:0)+(my?0.02*rm:0)})},
  ],
  yuzuk:[
    {key:'crit',name:'Nişancı Yüzüğü',desc:'Kritik şans',stats:(f,rm,hi,my)=>({crit:0.05*f, ...(hi?{critDmg:0.2*rm}:{}), ...(my?{crit:0.07*f}:{})})},
    {key:'savage',name:'Cesur Mühür',desc:'Kritik güç',stats:(f,rm,hi,my)=>({crit:0.025*f, critDmg:0.35*rm+(my?0.25*rm:0)})},
  ],
  bot:[
    {key:'swift',name:'Rüzgar Botu',desc:'Hızlı hareket + savunma',stats:(f,rm,hi,my)=>({moveMul:1+0.085*f, def:0.015*rm, ...(my?{maxHp:10*f}:{})})},
    {key:'sturdy',name:'Demir Çizme',desc:'Hareket + can + savunma',stats:(f,rm,hi,my)=>({moveMul:1+0.05*f, maxHp:13*f, def:0.03*rm+(hi?0.02*rm:0)})},
  ],
  tilsim:[
    {key:'greed',name:'Altın Tılsım',desc:'Altın kazancı',stats:(f,rm,hi,my)=>({goldBonus:0.20*rm, xpBonus:0.06*rm, ...(my?{crit:0.04*rm}:{})})},
    {key:'scholar',name:'Bilge Küre',desc:'Tecrübe + kritik',stats:(f,rm,hi,my)=>({xpBonus:0.20*rm, crit:0.03*rm+(my?0.03*rm:0), ...(hi?{goldBonus:0.08*rm}:{})})},
  ],
};
function variantDef(slot,vk){const vs=VARIANTS[slot]||VARIANTS.silah;return vs.find(x=>x.key===vk)||vs[0];}
function genName(slot,vk){return pick(ADJ)+' '+variantDef(slot,vk).name;}
function makeItem(slot,rarity,variant){save._uid=(save._uid||0)+1;const vs=VARIANTS[slot]||VARIANTS.silah;const vk=variant||pick(vs).key;return{uid:'it'+save._uid,slot,rarity,level:1,variant:vk,name:genName(slot,vk)};}
function rollRarity(bias=0){const r=Math.random()-bias;if(r<0.55)return'common';if(r<0.82)return'rare';if(r<0.95)return'epic';if(r<0.992)return'legendary';return'mythic';}
function rollRarityW(w){const tot=w.reduce((a,b)=>a+b,0);let r=Math.random()*tot;for(let i=0;i<w.length&&i<RARITY.length;i++){r-=w[i];if(r<=0)return RARITY[i].key;}return RARITY[0].key;}
function generateItem(slot,bias){return makeItem(slot||pick(SLOTS),rollRarity(bias||0));}
/* Sandık çeşitleri — ağırlıklar RARITY sırasına göre: [sıradan,nadir,epik,efsanevi,mitik]
   Mitik (Red) = spec'in "Red Equipment" tieri. Yüksek tier seyrekleştirildi (spec #1):
   wood %0.1 mitik, silver %0.5 mitik, gold %1.4 mitik — eski %1/%3/%9 yerine. */
const CHESTS=[
  {key:'wood',  name:'Ahşap Sandık',icon:'g/sandik_ahsap',baseCost:120,reqCh:1,c:'#b98a5a',w:[700,280,18,2,1]},
  {key:'silver',name:'Gümüş Sandık',icon:'g/sandik_gumus',baseCost:360,reqCh:2,c:'#cfd6e6',w:[180,520,260,38,5]},
  {key:'gold',  name:'Altın Sandık',icon:'g/sandik_altin',baseCost:820,reqCh:3,c:'#f5c451',w:[20,260,520,186,14]},
];
/* Sandık fiyatı sabit (dinamik chapter-ölçeği kaldırıldı); ilerleme artık reqCh kilidiyle sağlanır. */
function chestCost(c){ return c.baseCost; }
function findItem(uid){return save.inventory.find(i=>i.uid===uid);}
function addItem(it){save.inventory.push(it);}
function isEquipped(uid){return Object.values(save.equipped).includes(uid);}
function mergeGroup(it){return save.inventory.filter(x=>x.slot===it.slot&&x.variant===it.variant&&x.rarity===it.rarity&&!isEquipped(x.uid));}
function canMerge(it){return it&&!isEquipped(it.uid)&&rIdx(it.rarity)<RARITY.length-1&&mergeGroup(it).length>=3;}
function upgradeCost(it){return Math.round(35*RARITY[rIdx(it.rarity)].cost*Math.pow(it.level,1.4));}
function maxItemLevel(){return 3+(save.chapterProgress||0)*3;} /* erken aşırı-güç engeli: item seviye tavanı bölüm ilerleyişiyle açılır (Bölüm1→3, 2→6, 3→9, 4→12) */
function sellValue(it){return Math.round(18*RARITY[rIdx(it.rarity)].mult*it.level)+5;}

function itemStats(it){
  const ri=rIdx(it.rarity),rm=RARITY[ri].mult,lf=1+0.15*(it.level-1),f=rm*lf;
  const high=ri>=2,myth=it.rarity==='mythic';
  return variantDef(it.slot,it.variant).stats(f,rm,high,myth);
}
function formatStat(k,v){
  switch(k){
    case'dmg':return'Güç +'+Math.round(v);
    case'maxHp':return'Can +'+Math.round(v);
    case'def':return'Savunma +%'+Math.round(v*100);
    case'crit':return'Kritik Şans +%'+Math.round(v*100);
    case'critDmg':return'Kritik Güç +%'+Math.round(v*100);
    case'fireMul':return'Atış Hızı +%'+Math.round((1-v)*100);
    case'moveMul':return'Hareket +%'+Math.round((v-1)*100);
    case'front':return'+'+v+' Ok';
    case'healOnKill':return'Yenince +'+Math.round(v)+' Can';
    case'goldBonus':return'Altın +%'+Math.round(v*100);
    case'xpBonus':return'Tecrübe +%'+Math.round(v*100);
  } return '';
}
/* ====== KALICI YETENEK AĞACI (talents) — altınla alınır, HER koşuda geçerli (meta ilerleme) ====== */
const TALENTS=[
  {id:'t_dmg',   name:'Usta Okçu',   icon:'target', cap:8, base:60, desc:l=>'Güç +%'+(l*5),                 apply:(b,l)=>{b.dmg*=(1+0.05*l);}},
  {id:'t_hp',    name:'Sağlam Bünye',icon:'heart', cap:8, base:55, desc:l=>'En çok can +'+(l*10),             apply:(b,l)=>{b.maxHp+=10*l;}},
  {id:'t_crit',  name:'Nişancılık',  icon:'crosshair', cap:5, base:80, desc:l=>'Kritik şans +%'+(l*2),           apply:(b,l)=>{b.crit+=0.02*l;}},
  {id:'t_move',  name:'Tez Ayak',    icon:'footprints', cap:5, base:60, desc:l=>'Hareket +%'+(l*2),               apply:(b,l)=>{b.moveSpeed*=(1+0.02*l);}},
  {id:'t_gold',  name:'Talih',       icon:'coins', cap:5, base:70, desc:l=>'Altın +%'+(l*6),                 apply:(b,l)=>{b.goldBonus+=0.06*l;}},
  {id:'t_regen', name:'Toparlanma',  icon:'heart-pulse', cap:5, base:75, desc:l=>'Saniyede +'+(l*0.4).toFixed(1).replace('.',',')+' can', apply:(b,l)=>{b.regen=(b.regen||0)+0.4*l;}},
  {id:'t_revive',name:'İkinci Şans', icon:'refresh', cap:1, base:900,desc:l=>'Can bitince 1 kez %50 canla devam edersin', apply:(b,l)=>{b.revives=(b.revives||0)+l;}},
];
function talentLevel(id){return (save.talents&&save.talents[id])||0;}
function talentCost(t){return Math.round(t.base*Math.pow(talentLevel(t.id)+1,1.5));}
function applyTalents(b){for(const t of TALENTS){const l=talentLevel(t.id);if(l>0)t.apply(b,l);}}
function computeLoadout(){
  const b={dmg:9,maxHp:100,moveSpeed:218,fireInterval:0.46,front:1,
    crit:0.03,critDmg:1.5,def:0,healOnKill:0,goldBonus:0,xpBonus:0,arrowSpeed:560,arrowSize:6};
  let fireMul=1,moveMul=1,frontAdd=0;
  for(const slot of SLOTS){
    const uid=save.equipped[slot]; if(!uid)continue;
    const it=findItem(uid); if(!it)continue;
    const s=itemStats(it);
    if(s.dmg)b.dmg+=s.dmg; if(s.maxHp)b.maxHp+=s.maxHp; if(s.def)b.def+=s.def;
    if(s.crit)b.crit+=s.crit; if(s.critDmg)b.critDmg+=s.critDmg;
    if(s.healOnKill)b.healOnKill+=s.healOnKill; if(s.goldBonus)b.goldBonus+=s.goldBonus; if(s.xpBonus)b.xpBonus+=s.xpBonus;
    if(s.fireMul)fireMul*=s.fireMul; if(s.moveMul)moveMul*=s.moveMul;
    if(s.front)frontAdd+=s.front;
  }
  b.fireInterval*=fireMul; b.moveSpeed*=moveMul; b.front+=frontAdd;
  applyTalents(b); /* kalıcı yetenek ağacı — her koşunun tabanına işler */
  /* Soft cap formülü (spec #2): saf toplama yerine 1-e^(-α*sum) ile diminishing returns.
     α=1.6 ile: ham 0.30→0.38, 0.50→0.55, 0.70→0.67, 1.0→0.80, 2.0→0.96. Asimptot 1.0
     ama hard cap 0.85 ile gerçek ölümsüzlüğü kapatır (true dmg enrage bunu bypass'lar). */
  const defRaw=b.def;
  b.defRaw=defRaw;
  b.def=Math.min(0.85,1-Math.exp(-1.6*defRaw));
  b.crit=Math.min(b.crit,0.75); b.healOnKill=Math.min(b.healOnKill,3);
  return b;
}
function powerScore(L){return Math.round(L.dmg*5+L.maxHp*0.6+(60/L.fireInterval)+(L.front-1)*60+L.crit*400+(L.critDmg-1.5)*150+L.def*400+(L.moveSpeed-218)*0.6+L.healOnKill*12);}
function ensureStarter(){
  if(!save.inventory||save.inventory.length===0){
    const w=makeItem('silah','common'),a=makeItem('zirh','common');
    addItem(w);addItem(a); save.equipped.silah=w.uid; save.equipped.zirh=a.uid;
    if(!save.gold)save.gold=80; persist();
  }
}

/* ============================ STATE ============================ */
const ST={HUB:0,MAP:1,EQUIP:2,PLAYING:3,LEVELUP:4,PAUSED:5,STAGECLEAR:6,GAMEOVER:7};
let state=ST.HUB;
const isCombat=()=>state>=ST.PLAYING;

const BIOMES=[ /* ad: çizim öneki, zemin/kenar: resim inmeden önceki düz renkler, isik: meşale, orta: ortaya düşen ışık, toz: havada süzülen */
  {name:'Yosun Mağarası',ad:'yosun',zemin:'#b1bfa6',orta:'rgba(222,255,176,',kenar:'#4c6655',isik:'rgba(150,255,235,',toz:'#f6ffb8'},
  {name:'Buz Zindanı',   ad:'buz',  zemin:'#aec0cf',orta:'rgba(214,244,255,',kenar:'#5b82a6',isik:'rgba(205,245,255,',toz:'#ffffff'},
  {name:'Lav Çukuru',    ad:'lav',  zemin:'#beb0ad',orta:'rgba(255,222,184,',kenar:'#5d3942',isik:'rgba(255,190,90,', toz:'#ffc766'},
  {name:'Gölge Tapınağı',ad:'golge',zemin:'#a9a2bd',orta:'rgba(236,214,255,',kenar:'#4b4078',isik:'rgba(225,160,255,',toz:'#ffe58a'},
];
const STAGES_PER_CH=5, TOTAL_STAGES=BIOMES.length*STAGES_PER_CH;

let player=null;
let enemies=[],pProj=[],eProj=[],parts=[],gems=[],dmgs=[],embers=[],bolts=[];
let mode='endless', stageIndex=0, wave=1, waveTime=0, spawnTimer=0, runTime=0;
let score=0, kills=0, runGold=0, pendingLevels=0, shake=0, flashV=0;
let bossAlive=false, bossSpawned=false, bossStage=false;
let spawnBudget=0, spawnedCount=0, dropPending=null, roomVacuum=false;
let aimAngle=0, lastMoveAng=0;
const WAVE_DUR=17;
const owned=new Set();
let novas=[], endlessBossCount=0;
/* Spec #7 yeni efekt havuzları: pNovas oyuncunun storm volley şokdalgaları,
   slowZones incendiary singularity alev kapanları (rear ok düştüğü yere bırakır). */
let pNovas=[], slowZones=[];
/* Spec #8 çevre etkileşimleri: hazards = patlayıcı variller, kinetik grid'ler. */
let hazards=[];
/* Enrage (spec #2): waveStuckTimer ENRAGE_BASE'i aşarsa düşmanlar hızlanır +%50 ve her
   ENRAGE_STACK_S saniyede true damage stack'i +%5. AFK build matematiksel olarak kırılır. */
const ENRAGE_BASE=42, ENRAGE_STACK_S=5, ENRAGE_TRUE_PCT=0.05, ENRAGE_SPEED_MUL=1.5;
let enrageTimer=0, enrageStacks=0, enraged=false, enrageTickCd=0;
function resetEnrage(){enrageTimer=0;enrageStacks=0;enraged=false;enrageTickCd=0;}
const BOSS_KINDS=['demon','golem','lich','serpent'];
const BOSS_BY_CH=['serpent','golem','demon','lich'];

/* ============================ TERRAIN / COLLISION ============================ */
let walls=[], waters=[];
/* Duvar ve havuz çizimlerinin ayak izleri (tools/blender/oyunlar/zindan-okcusu.py DUVAR/HAVUZ ile aynı sıra) */
const DUVAR_BOY=[[50,34],[72,44],[62,62],[100,42],[106,72]], HAVUZ_BOY=[[116,66],[140,78],[158,92],[186,84],[176,108]];
function circleRect(px,py,r,rc){const cx=clamp(px,rc.x,rc.x+rc.w),cy=clamp(py,rc.y,rc.y+rc.h);const dx=px-cx,dy=py-cy;return dx*dx+dy*dy<r*r;}
function blockedAt(px,py,r,fly){
  for(const w of walls)if(circleRect(px,py,r,w))return true;
  if(!fly)for(const wa of waters)if(circleRect(px,py,r,wa))return true;
  return false;
}
function stepEntity(ent,vx,vy,dt,fly){
  const nx=ent.x+vx*dt, ny=ent.y+vy*dt;
  let mx=false,my=false;
  if(!blockedAt(nx,ent.y,ent.r,fly)){ent.x=nx;mx=true;}
  if(!blockedAt(ent.x,ny,ent.r,fly)){ent.y=ny;my=true;}
  if(!mx&&!my&&(vx||vy)){ // stuck: slide perpendicular
    const a=Math.atan2(vy,vx)+(((ent._sd=ent._sd||1))>0?1:-1)*Math.PI/2,sp=Math.hypot(vx,vy);
    const sx=ent.x+Math.cos(a)*sp*dt, sy=ent.y+Math.sin(a)*sp*dt;
    if(!blockedAt(sx,ent.y,ent.r,fly))ent.x=sx; if(!blockedAt(ent.x,sy,ent.r,fly))ent.y=sy;
    if(Math.random()<0.02)ent._sd=-ent._sd;
  }
  ent.x=clamp(ent.x,bounds.left+ent.r,bounds.right-ent.r);
  ent.y=clamp(ent.y,bounds.top+ent.r,bounds.bottom-ent.r);
}
function hitsWall(px,py,r){for(const w of walls)if(circleRect(px,py,r,w))return true;return false;}
function rectOverlap(a,b,pad){return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;}
function generateObstacles(){
  walls=[];waters=[];
  const cx=W/2,cy=(bounds.top+bounds.bottom)/2, clearR=128, M=26;
  const playW=bounds.right-bounds.left, playH=bounds.bottom-bounds.top;
  if(playW<260||playH<320)return; // tiny screens: skip
  if(mode==='endless')return; // sonsuz savaşta engel yok
  const ch=Math.floor(stageIndex/5);
  const nW=bossStage?1:2+Math.min(ch,2), nWa=bossStage?0:(ch>=1?1:(chance(0.5)?1:0));
  function place(into,boylar,maxW,maxH){
    const uygun=boylar.map((b,i)=>i).filter(i=>boylar[i][0]<=maxW&&boylar[i][1]<=maxH);
    for(let t=0;t<26&&uygun.length;t++){
      const i=pick(uygun),[w,h]=boylar[i];
      const x=rand(bounds.left+M,bounds.right-M-w), y=rand(bounds.top+M,bounds.bottom-M-h);
      const rc={x,y,w,h,i};
      if(circleRect(cx,cy,clearR,rc))continue;
      if(circleRect(cx,bounds.top+55,96,rc))continue;
      let bad=false;
      for(const o of walls)if(rectOverlap(rc,o,18)){bad=true;break;}
      if(!bad)for(const o of waters)if(rectOverlap(rc,o,18)){bad=true;break;}
      if(bad)continue;
      into.push(rc);return;
    }
  }
  for(let i=0;i<nWa;i++)place(waters,HAVUZ_BOY,Math.min(190,playW*0.55),110);
  for(let i=0;i<nW;i++)place(walls,DUVAR_BOY,Math.min(110,playW*0.32),Math.min(78,playH*0.2));
}
function safeSpawn(p){ // push an edge spawn out of any obstacle
  for(let t=0;t<8;t++){ if(!blockedAt(p.x,p.y,12,false))return p; p.x=clamp(p.x+rand(-40,40),bounds.left+12,bounds.right-12); p.y=clamp(p.y+rand(-40,40),bounds.top+12,bounds.bottom-12);} return p;
}
/* Spec #8: oda başında 1-3 patlayıcı varil yerleştir. Çakışma kontrolüyle.
   Endless modda yok (zaten obstacle yok). Boss odasında 1 ekstra. */
function generateHazards(){
  hazards=[];
  if(mode==='endless')return;
  const ch=Math.floor(stageIndex/5);
  const base=1+Math.min(ch,2)+(bossStage?1:0);
  const cx=W/2, cy=(bounds.top+bounds.bottom)/2;
  for(let i=0;i<base;i++){
    for(let t=0;t<14;t++){
      const x=rand(bounds.left+40,bounds.right-40), y=rand(bounds.top+50,bounds.bottom-40);
      if(dist(x,y,cx,cy)<100)continue;
      if(blockedAt(x,y,18,false))continue;
      let bad=false;for(const h of hazards)if(dist(x,y,h.x,h.y)<70){bad=true;break;}
      if(bad)continue;
      hazards.push({x,y,r:14,hp:1,kind:'barrel',flash:0});break;
    }
  }
}

/* ============================ INPUT ============================ */
const keys={};
const moveJoy={active:false,id:null,bx:0,by:0,cx:0,cy:0};
let inputDir={x:0,y:0,mag:0};
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();keys[k]=true;
  if(['arrowup','arrowdown','arrowleft','arrowright',' ','tab'].includes(k))e.preventDefault();
  if(k==='tab'){if(skillOpen)closeSkillPanel();else openSkillPanel();return;}
  if(k==='p'||k==='escape'){if(skillOpen){closeSkillPanel();return;}if(state===ST.PLAYING)doPause();else if(state===ST.PAUSED)doResume();}
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
cv.addEventListener('touchstart',e=>{
  if(!isCombat())return; e.preventDefault();
  for(const t of e.changedTouches){
    if(moveJoy.id===null){moveJoy.id=t.identifier;moveJoy.active=true;moveJoy.bx=moveJoy.cx=t.clientX/OLCEK;moveJoy.by=moveJoy.cy=t.clientY/OLCEK;}
  }
},{passive:false});
cv.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(t.identifier===moveJoy.id){moveJoy.cx=t.clientX/OLCEK;moveJoy.cy=t.clientY/OLCEK;}},{passive:false});
function endTouch(e){for(const t of e.changedTouches)if(t.identifier===moveJoy.id){moveJoy.id=null;moveJoy.active=false;}}
cv.addEventListener('touchend',e=>{e.preventDefault();endTouch(e);},{passive:false});
cv.addEventListener('touchcancel',e=>{e.preventDefault();endTouch(e);},{passive:false});
function readInput(){
  let x=0,y=0;
  if(moveJoy.active){
    const dx=moveJoy.cx-moveJoy.bx,dy=moveJoy.cy-moveJoy.by,d=Math.hypot(dx,dy),max=58,m=Math.min(d,max);
    if(d>4){x=dx/d*(m/max);y=dy/d*(m/max);}
  }else{
    if(keys['a']||keys['arrowleft'])x-=1; if(keys['d']||keys['arrowright'])x+=1;
    if(keys['w']||keys['arrowup'])y-=1; if(keys['s']||keys['arrowdown'])y+=1;
    const l=Math.hypot(x,y);if(l>0){x/=l;y/=l;}
  }
  inputDir.x=x;inputDir.y=y;inputDir.mag=Math.hypot(x,y);
  if(inputDir.mag>0.2)lastMoveAng=Math.atan2(y,x);
}

/* ============================ AUDIO ============================ */
let actx=null,muted=false,master=null;
function audioInit(){if(actx)return;try{actx=new(window.AudioContext||window.webkitAudioContext)();master=actx.createGain();master.gain.value=0.28;master.connect(actx.destination);}catch(e){actx=null;}}
function beep(freq,dur,type='square',vol=0.5,slide=0){if(!actx||muted)return;try{const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.value=freq;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(40,freq+slide),actx.currentTime+dur);g.gain.value=vol;g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+dur);o.connect(g);g.connect(master);o.start();o.stop(actx.currentTime+dur);}catch(e){}}
const sfx={shoot:()=>beep(680,0.05,'square',0.16,-220),hit:()=>beep(240,0.04,'square',0.12,-60),crit:()=>beep(900,0.07,'square',0.2,-200),melee:()=>beep(360,0.09,'sawtooth',0.2,-180),zap:()=>{beep(1400,0.06,'square',0.16,-400);beep(700,0.1,'sawtooth',0.14,-300);},hurt:()=>beep(180,0.18,'sawtooth',0.4,-90),dash:()=>beep(520,0.16,'sine',0.32,420),level:()=>{beep(523,0.1,'triangle',0.4);setTimeout(()=>beep(784,0.18,'triangle',0.4),90);},kill:()=>beep(330,0.07,'triangle',0.16,120),boss:()=>beep(110,0.5,'sawtooth',0.5,-40),win:()=>{[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,0.18,'triangle',0.35),i*110));},die:()=>beep(220,0.5,'sawtooth',0.5,-160),coin:()=>beep(1200,0.05,'square',0.1,200)};

/* ============================ PARTICLES ============================ */
function burst(x,y,color,n,spd,life=0.5,size=3,yildiz=false){for(let i=0;i<n;i++){if(parts.length>340)break;const a=rand(0,TAU),s=rand(spd*0.3,spd);parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life,max:life,color,size:rand(size*0.5,size),drag:0.9,yildiz});}}
function dmgNum(x,y,val,color,big){if(dmgs.length>22)return null;const o={x:x+rand(-6,6),y,val:Math.round(val),life:0.65,color,vy:-46,scale:big?1.4:rand(0.9,1.1)};dmgs.push(o);return o;}

/* ============================ PLAYER ============================ */
function makePlayer(L){return{x:W/2,y:H/2,r:15,hp:L.maxHp,maxHp:L.maxHp,moveSpeed:L.moveSpeed,dmg:L.dmg,
  fireInterval:L.fireInterval,fireTimer:0,arrowSpeed:L.arrowSpeed,arrowSize:L.arrowSize,front:L.front,
  side:false,diag:false,rear:false,pierce:0,
  /* spec #4: bounce ikiye bölündü — chainBounce düşmanlar arası, wallBounce duvar/engel */
  chainBounce:0,wallBounce:0,
  healOnKill:L.healOnKill,crit:L.crit,critDmg:L.critDmg,
  def:L.def,dodge:0,regen:L.regen||0,revives:L.revives||0,regenLock:0,knockback:0,saws:0,sawAng:0,homing:0,homingTimer:0,holy:0,holyTimer:0,goldBonus:L.goldBonus,xpBonus:L.xpBonus,invuln:0,hitFlash:0,
  meleeTimer:0,meleeInterval:0.5,meleeRange:42,meleeMul:1.2,meleeFx:0,shootFx:0,
  orbs:0,orbAng:0,lightning:0,lightTimer:1,aura:0,auraTick:0,_auraR:0,
  picks:{},magnetR:130,
  /* Spec #7 fusion state'leri: stormVolley/vampShadow/incendiary FUSIONS apply'larıyla set edilir. */
  stormVolley:0,stormCharge:0,stillTimer:0,
  vampShadow:0,
  incendiary:0,incendiaryCd:0,
  /* Spec #8 Berserk Meter: hasar aldıkça dolar, max'ta 5s hyper-bolt modu. */
  berserk:0,berserkActive:0,berserkFireTimer:0,
  /* ===== FÜZYON 2.0 — yeni-mekanik bayrakları (hepsi koşu başı kapalı, fusion apply set eder) ===== */
  frenzyOn:false,frenzy:0,        // Berserker A: vuruş kombosu
  salvoOn:false,salvo:0,          // Berserker B: her 4. atış 3'lü salvo
  critDetonate:false,             // Nişan A: kritik → AoE patlama
  markOn:false,                   // Nişan B: kritik → av damgası
  shieldMax:0,shield:0,shieldRe:0,// Muhafız A: rejen kalkan
  thornsOn:false,thornTrail:0,    // Muhafız B: diken-nova + hasarlı iz
  splinterOn:false,clusterBounce:false, // Ricochet A/B
  whirlwind:false,groundSlam:false,     // Kılıç A/B
  arcOrbs:false,arcTimer:0,stormOrb:false,stormOrbTimer:0, // Elementalist A/B
  ionStorm:false,ionTimer:0,volcanic:false,volcTimer:0,    // İnferno A/B
  tornado:0,tornadoAng:0,         // Fırtına B: dönen vorteks
  incendiaryDmg:0,eruption:0,     // Alev A (hasarlı tuzak) / B (patlama)
  xp:0,level:1,xpToNext:8,anim:0};}

/* ============================ ENEMIES ============================ */
const GOLDVAL={swarm:1,chaser:2,shooter:3,tank:6,boss:25,dasher:3,splitter:3,bomber:4,healer:5};
function enemyStats(type,w){
  switch(type){
    case'swarm':return{hp:8+w*2,speed:152,r:10,dmg:6,xp:1,color:'#b07bff'};
    case'chaser':return{hp:20+w*4.5,speed:84+w*1.6,r:15,dmg:11,xp:2,color:'#9fb0e0'};
    case'shooter':return{hp:16+w*3,speed:62,r:14,dmg:9,xp:3,color:'#efe8ff'};
    case'tank':return{hp:90+w*16,speed:46,r:27,dmg:20,xp:7,color:'#7fd98a'};
    case'boss':return{hp:420+w*65,speed:58,r:42,dmg:24,xp:30,color:'#ffd166'};
    case'dasher':return{hp:24+w*4,speed:70,r:13,dmg:13,xp:3,color:'#f0a860'};
    case'splitter':return{hp:30+w*5,speed:72,r:16,dmg:10,xp:3,color:'#6fe690'};
    case'bomber':return{hp:24+w*4,speed:54,r:17,dmg:12,xp:4,color:'#ff7a6e'};
    case'healer':return{hp:30+w*5,speed:66,r:15,dmg:8,xp:5,color:'#ff9ccf'};
  }
}
function spawnAtEdge(){
  const e=randInt(0,3);let x,y;
  if(e===0){x=rand(bounds.left,bounds.right);y=bounds.top+6;}
  else if(e===1){x=rand(bounds.left,bounds.right);y=bounds.bottom-6;}
  else if(e===2){x=bounds.left+6;y=rand(bounds.top,bounds.bottom);}
  else{x=bounds.right-6;y=rand(bounds.top,bounds.bottom);}
  if(player&&dist(x,y,player.x,player.y)<180){x=bounds.right+bounds.left-x;y=bounds.bottom+bounds.top-y;}
  return{x,y};
}
/* Elite/affix düşmanlar — bazıları özel yetenekle doğar + garantili ödül (roguelite mini-hedef) */
const AFFIXES=['armored','fast','giant','explosive'];
function assignAffix(e){
  const a=AFFIXES[randInt(0,AFFIXES.length-1)];e.affix=a;
  if(a==='armored'){e.dmgRed=0.45;e.affixCol='#cfd6e6';}        // zırhlı: gelen hasar -%45
  else if(a==='fast'){e.speed*=1.5;e.affixCol='#7af0ff';}        // hızlı
  else if(a==='giant'){e.r*=1.5;e.hp*=2.2;e.maxHp*=2.2;e.dmg=Math.round(e.dmg*1.3);e.speed*=0.85;e.affixCol='#ff8a3a';} // dev (mini-boss)
  else{e.affixCol='#ffb347';}                                    // explosive (ölünce patlar)
}
function spawnEnemy(type,pos,opt){
  const s=enemyStats(type,wave),p=safeSpawn(pos||spawnAtEdge());
  const fly=(type==='swarm'||type==='boss'||type==='dasher');
  let hp=s.hp,dmg=s.dmg,speed=s.speed;
  if(mode==='endless'){
    const t=Math.max(0,wave-3);
    if(type==='boss'){hp*=1+t*0.16+t*t*0.009;dmg*=1+t*0.07;}
    else{hp*=1+t*0.30+t*t*0.024;dmg*=1+t*0.09;speed*=1+Math.min(0.55,t*0.018);}
  }else{ // sahne (bölüm) modu — bölüm ve oda ilerledikçe sertleşir
    const ch=Math.floor(stageIndex/5), st=stageIndex%5, k=0.22+ch*0.40+ch*ch*0.07+st*0.30; /* zorluk knob: taban + bölüm + KUADRATİK bölüm (geç bölümler dik → ekipman-hasarı şart, ekipmansız iyi kombo bile duvara çarpar) + sahne. Erken bölümler (ch0) değişmedi. */
    if(type==='boss'){hp*=1+k*0.65;dmg*=1+k*0.24;}
    else{hp*=1+k;dmg*=1+k*0.30;}
    if(!ch&&OLCEK>1)dmg*=0.85; /* ilk bölüm: yakın odada başlangıç zorlaşmasın */
  }
  if(OLCEK>1)speed*=0.92; /* yakınlaştırılmış odada mesafe kısalır: tepki süresi eskisi gibi kalsın */
  const _asc=save.ascension||0; if(_asc){hp*=1+_asc*0.5;dmg=Math.round(dmg*(1+_asc*0.25));} /* Kabus zorluk katmanı */
  enemies.push({type,x:p.x,y:p.y,r:s.r,hp,maxHp:hp,speed,dmg,xp:s.xp,color:s.color,fly,
    bossKind:(opt&&opt.bossKind)||'demon',enraged:false,
    flash:0,touchCd:0,shootCd:rand(0.6,1.8),chargeCd:rand(3,5),charging:0,spin:rand(0,TAU),wob:rand(0,TAU),born:0.35,anim:rand(0,6),face:1,arka:false,
    lungeCd:rand(2.5,4),lunging:0,la:0,healCd:rand(1.5,3),healPulse:0,mini:false,
    slamCd:rand(1.6,2.8),summonCd:rand(3,5),spiral:rand(0,TAU)});
  const _ne=enemies[enemies.length-1];
  if(type!=='boss'&&type!=='swarm'&&!(opt&&opt.mini)&&chance(mode==='endless'?Math.min(0.18,0.03+wave*0.006):Math.min(0.16,0.03+Math.floor(stageIndex/5)*0.04+(stageIndex%5)*0.015)))assignAffix(_ne);
}
function pickType(w){
  const r=Math.random();
  if(w<2)return r<0.65?'chaser':'swarm';
  if(w<4)return r<0.34?'chaser':r<0.56?'swarm':r<0.74?'shooter':r<0.88?'dasher':'splitter';
  if(w<7)return r<0.23?'chaser':r<0.41?'swarm':r<0.56?'shooter':r<0.69?'dasher':r<0.81?'splitter':r<0.92?'bomber':'tank';
  return r<0.17?'chaser':r<0.32?'swarm':r<0.46?'shooter':r<0.58?'dasher':r<0.69?'splitter':r<0.79?'bomber':r<0.88?'healer':r<0.96?'tank':'chaser';
}
function spawnLogic(dt){
  if(state!==ST.PLAYING)return;
  runTime+=dt;
  if(mode==='endless'){
    waveTime+=dt;
    if(waveTime>=WAVE_DUR){waveTime=0;wave++;if(wave%5===0&&!bossAlive){bossAlive=true;spawnEnemy('boss',{x:W/2,y:bounds.top+50},{bossKind:BOSS_KINDS[endlessBossCount%BOSS_KINDS.length]});endlessBossCount++;sfx.boss();shake=14;flashV=0.5;}}
    spawnTimer-=dt;
    if(!bossAlive&&spawnTimer<=0&&enemies.length<74){
      const cnt=(wave>=20?randInt(2,3):wave>=10?randInt(1,3):randInt(1,2));
      for(let i=0;i<cnt;i++){const type=pickType(wave);
        if(type==='swarm'){const b=spawnAtEdge();for(let j=0;j<randInt(2,4);j++)spawnEnemy('swarm',{x:b.x+rand(-30,30),y:b.y+rand(-30,30)});}
        else spawnEnemy(type);}
      spawnTimer=Math.max(0.3,1.4-wave*0.07);
    }
  }else{
    if(bossStage&&spawnedCount>=Math.floor(spawnBudget*0.55)&&!bossSpawned){bossSpawned=true;bossAlive=true;spawnedCount=spawnBudget;spawnEnemy('boss',{x:W/2,y:bounds.top+50},{bossKind:BOSS_BY_CH[Math.floor(stageIndex/5)%BOSS_BY_CH.length]});sfx.boss();shake=14;flashV=0.5;}
    spawnTimer-=dt;
    if(!bossAlive&&spawnedCount<spawnBudget&&spawnTimer<=0&&enemies.length<36){
      const type=pickType(wave);
      if(type==='swarm'){const b=spawnAtEdge();const k=randInt(2,3);for(let j=0;j<k&&spawnedCount<spawnBudget;j++){spawnEnemy('swarm',{x:b.x+rand(-26,26),y:b.y+rand(-26,26)});spawnedCount++;}}
      else{spawnEnemy(type);spawnedCount++;}
      spawnTimer=Math.max(0.45,1.2-wave*0.04);
    }
    if(spawnedCount>=spawnBudget&&enemies.length===0&&!bossAlive&&(!bossStage||bossSpawned)){
      if(gems.length)roomVacuum=true; /* önce yerdeki can/tecrübe küreleri karaktere aksın */
      else{roomVacuum=false;roomClear();}                /* hepsi toplanınca bölüm-geçiş açılır */
    }
  }
}

/* ============================ FIRE ============================ */
function nearestEnemy(){let b=null,bd=1e9;for(const e of enemies){const d=dist(e.x,e.y,player.x,player.y);if(d<bd){bd=d;b=e;}}return b;}
function fire(){
  const t=nearestEnemy();if(!t)return;
  aimAngle=Math.atan2(t.y-player.y,t.x-player.x);player.shootFx=0.16; /* sprite ok-atma tetiği */
  const shots=[],n=player.front;
  /* öne çoklu ok: YANA AÇILMAZ — aynı yönde önlü-arkalı (tek hatta peş peşe) dizilir.
     Her ok aimAngle yönünde; 'back' ile aim ekseninde geriye/ileriye kaydırılır. */
  const LINE_STEP=20;
  for(let i=0;i<n;i++)shots.push({off:0,back:(i-(n-1)/2)*LINE_STEP});
  if(player.side){shots.push({off:Math.PI/2,back:0});shots.push({off:-Math.PI/2,back:0});}
  if(player.diag){shots.push({off:Math.PI/4,back:0});shots.push({off:-Math.PI/4,back:0});}
  if(player.rear)shots.push({off:Math.PI,back:0});
  /* Spec #7 incendiary: rear ok atılıyorsa oyuncunun arkasına alev kapanı bırak.
     Cooldown ile spam'i engelle. variant 1 dar, variant 2 geniş alan. */
  if(player.rear&&player.incendiary&&player.incendiaryCd<=0){
    const back=aimAngle+Math.PI;
    const r=(player.incendiary===2?72:48)+(player.incendiaryDmg?14:0);
    const z={x:player.x+Math.cos(back)*40,y:player.y+Math.sin(back)*40,r,life:3.5};
    if(player.incendiaryDmg){z.dmg=player.dmg*0.30;z.tick=0;} /* Alev A: Cehennem Tuzağı — yavaşlatma + hasar */
    slowZones.push(z);
    player.incendiaryCd=0.55;
  }
  if(player.rear&&player.eruption&&player.incendiaryCd<=0){ /* Alev B: Magma Patlaması — arka ok anında patlar */
    const back=aimAngle+Math.PI, ex=player.x+Math.cos(back)*46, ey=player.y+Math.sin(back)*46;
    pNovas.push({x:ex,y:ey,r:6,spd:460,maxR:88,dmg:player.dmg*0.7,hits:new Set()});
    burst(ex,ey,'#ff7a3a',16,260,0.45,4);player.incendiaryCd=0.5;
  }
  /* Spec #3 görsel temizlik:
     - 4-5 ok: alpha 0.85, size ×0.92
     - 6+ ok: alpha 0.7, size ×0.82, dmg ×1.08 (yoğunluk telafisi)
     - 8+ ok: enerji volley modu — sprite "wave", combined multi-hit, life kısa */
  const cnt=shots.length;
  const wave=cnt>=8;
  const sizeMul=wave?1.6:(cnt>=6?0.82:cnt>=4?0.92:1);
  const alpha=wave?0.95:(cnt>=6?0.7:cnt>=4?0.85:1);
  const dmgMul=wave?1.18:(cnt>=6?1.08:1);
  const lowHp=(player.lastStand&&player.hp<player.maxHp*0.35)?player.lastStand:1; /* Son Nefes pasifi */
  const muzY=OK_Y; /* oklar yaydan çıksın, ayaktan değil */
  for(const s of shots){const a=aimAngle+s.off, sd=player.r-s.back;
    pProj.push({x:player.x+Math.cos(a)*sd,y:player.y+Math.sin(a)*sd+muzY,
      vx:Math.cos(a)*player.arrowSpeed,vy:Math.sin(a)*player.arrowSpeed,
      r:Math.min(14,player.arrowSize*sizeMul),dmg:player.dmg*dmgMul*lowHp*(1+0.20*(player.frenzy||0)), /* Berserker A: frenzy hasar zammı */
      pierce:player.pierce+(wave?2:0),
      chainBounce:player.chainBounce||0,wallBounce:player.wallBounce||0,
      ang:a,life:wave?1.1:1.6,hits:new Set(),alpha,wave});}
  if(player.salvoOn){player.salvo=(player.salvo||0)+1;if(player.salvo>=4){player.salvo=0;for(let k=-1;k<=1;k++){const a=aimAngle+k*0.12;pProj.push({x:player.x+Math.cos(a)*player.r,y:player.y+Math.sin(a)*player.r+muzY,vx:Math.cos(a)*player.arrowSpeed*1.1,vy:Math.sin(a)*player.arrowSpeed*1.1,r:Math.min(14,player.arrowSize),dmg:player.dmg*0.7,pierce:player.pierce,chainBounce:0,wallBounce:0,ang:a,life:1.4,hits:new Set(),alpha:1});}burst(player.x,player.y,'#ff9f43',10,240,0.3,3);}} /* Berserker B: Yaylım Ateşi — her 4. atış 3'lü salvo */
  burst(player.x+Math.cos(aimAngle)*player.r,player.y+Math.sin(aimAngle)*player.r+muzY,wave?'#9beaff':'#ffe08a',wave?5:3,wave?220:160,0.25,wave?3.5:2.5);
  sfx.shoot();
}
function spawnSplinters(pr){ /* Ricochet A: 2 parça-ok üret (parça tekrar bölünmez) */
  const base=Math.atan2(pr.vy,pr.vx),sp=Math.hypot(pr.vx,pr.vy)*0.85;
  for(const off of [0.6,-0.6]){const a=base+off;
    pProj.push({x:pr.x,y:pr.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,r:Math.max(3,pr.r*0.72),dmg:pr.dmg*0.5,
      pierce:0,chainBounce:0,wallBounce:0,ang:a,life:0.5,hits:new Set(),alpha:0.9,col:'#ffd27a',splinterChild:true});}
}

/* ============================ DAMAGE ============================ */
function damageEnemy(e,d,fx,fy,crit){
  if(player.frenzyOn)player.frenzy=Math.min(1,player.frenzy+0.04); /* Berserker A: her vuruş frenzy doldurur */
  if(e.marked>0)d*=1.35; /* Nişan B: Av Damgası — damgalı düşman tüm kaynaklardan +%35 alır */
  if(e.dmgRed)d*=(1-e.dmgRed); /* zırhlı elite hasar azaltma */
  e.hp-=d;e.flash=0.12;
  if(e._dmgRef&&e._dmgRef.life>0.3){e._dmgRef.val+=Math.round(d);e._dmgRef.life=0.65;e._dmgRef.y=e.y-e.r-4;if(crit){e._dmgRef.color='#ffd166';e._dmgRef.scale=1.4;}}
  else e._dmgRef=dmgNum(e.x,basY(e)-4,d,crit?'#ffd166':'#fff',crit);
  if(crit||Math.random()<0.5)burst(fx,fy,crit?'#ffd166':'#ffd27a',crit?5:2,150,0.3,crit?3.5:2.5);
  crit?sfx.crit():sfx.hit();
  if(e.hp<=0)killEnemy(e);
}
/* Gold drop log scaling (spec #1): erken aşamada baz değer, ileri stage/wave'lerde
   log2(stage+1) çarpanı ama MAX_GOLD_PER_KILL clamp ile patlamayı önler. */
const MAX_GOLD_PER_KILL=85;
// Sonsuz Savaş bir skor/meydan-okuma modu — sınırsız altın faucet'i (hızlı kasılma) olmasın
// diye buradaki altın belirgin şekilde kısılır. Harita/hikaye modu (asıl ilerleme) etkilenmez.
const ENDLESS_GOLD_MULT=0.3;
function goldDrop(baseVal){
  const stageDepth=mode==='endless'?wave:(Math.floor(stageIndex/5)*5+(stageIndex%5)+1);
  const scaled=baseVal*Math.log2(Math.max(1,stageDepth)+1);
  const g=Math.min(scaled*(1+player.goldBonus),MAX_GOLD_PER_KILL*(1+player.goldBonus));
  const ascMul=1+(save.ascension||0)*0.6; /* Kabus ödül çarpanı */
  return (mode==='endless'?g*ENDLESS_GOLD_MULT:g)*ascMul;
}
function killEnemy(e){
  e.dead=true;kills++;score+=e.xp*15+5;
  if(e.marked>0){for(let i=0;i<6;i++){const a=i*(TAU/6);pProj.push({x:e.x,y:e.y,vx:Math.cos(a)*340,vy:Math.sin(a)*340,r:4,dmg:player.dmg*0.6,pierce:0,chainBounce:0,wallBounce:0,ang:a,life:0.45,hits:new Set(),alpha:0.9,col:'#ff8fd6',splinterChild:true});}burst(e.x,e.y,'#ff5ccd',12,240,0.4,3.5);} /* Av Damgası: damgalı ölünce şarapnel saçar */
  runGold+=goldDrop(GOLDVAL[e.type]);
  ucur(e);
  burst(e.x,e.y,'#ffe27a',e.type==='boss'?26:6,e.type==='boss'?340:210,0.7,e.type==='boss'?10:7,true);
  burst(e.x,e.y,e.color,e.type==='boss'?24:7,e.type==='boss'?300:170,0.5,4);
  const drops=e.type==='boss'?6:e.type==='tank'?2:1, val=e.type==='boss'?5:e.xp;
  for(let i=0;i<drops;i++)gems.push({x:e.x+rand(-14,14),y:e.y+rand(-14,14),vx:rand(-40,40),vy:rand(-40,40),val,r:5,pulse:rand(0,TAU)});
  if(e.type!=='boss'&&chance(0.09))gems.push({x:e.x,y:e.y,vx:rand(-30,30),vy:rand(-30,30),heal:Math.max(6,Math.round(player.maxHp*0.07)),r:6,pulse:rand(0,TAU)}); /* ara ara can küresi */
  /* can çalma kaldırıldı — iyileşme yalnız düşmanların ara ara düşürdüğü can küresinden */
  if(e.type==='boss'){bossAlive=false;shake=16;flashV=Math.max(flashV,0.5);
    /* Boss bonusu da log clamp'li (spec #1): 90 + 60*log2(wave+1) ≈ erken 90-150, geç 350-450 */
    const bossBonus=90+60*Math.log2(Math.max(1,wave)+1);
    const bonus=Math.round(Math.min(bossBonus,520)*(1+player.goldBonus)*(mode==='endless'?ENDLESS_GOLD_MULT:1));runGold+=bonus;score+=400;
    for(let i=0;i<16;i++)gems.push({x:e.x+rand(-26,26),y:e.y+rand(-26,26),vx:rand(-70,70),vy:rand(-70,70),val:8,r:6,pulse:rand(0,TAU)});
    player.hp=Math.min(player.maxHp,player.hp+player.maxHp*0.12);
    burst(e.x,e.y,'#ffd166',46,360,0.8,6);sfx.win();sfx.coin();}
  if(e.type==='splitter'&&!e.mini){
    for(let i=0;i<2;i++){const a=rand(0,TAU);
      enemies.push({type:'splitter',mini:true,x:e.x+Math.cos(a)*16,y:e.y+Math.sin(a)*16,r:e.r*0.6,hp:e.maxHp*0.4,maxHp:e.maxHp*0.4,
        speed:e.speed*1.3,dmg:Math.max(5,Math.round(e.dmg*0.7)),xp:1,color:e.color,fly:false,
        flash:0,touchCd:0,shootCd:0,chargeCd:0,charging:0,spin:0,wob:rand(0,TAU),born:0.2,anim:rand(0,6),face:1,arka:false,lungeCd:0,lunging:0,la:0,healCd:0,healPulse:0});}
  }
  if(e.type==='bomber'){
    const bd=Math.max(7,Math.round(e.dmg*0.9));
    for(let i=0;i<12;i++){const a=i*(TAU/12);eProj.push({x:e.x,y:e.y,vx:Math.cos(a)*185,vy:Math.sin(a)*185,r:6,dmg:bd,life:1.7,color:'#ffb347'});}
    shake=Math.max(shake,11);flashV=Math.max(flashV,0.3);burst(e.x,e.y,'#ffb347',26,280,0.6,4.5);
  }
  if(e.affix){ /* elite ödülü: ekstra altın + cevher + sık can küresi; explosive ölünce patlar */
    runGold+=Math.round(goldDrop(GOLDVAL[e.type]||1)*1.5)+8;
    for(let i=0;i<3;i++)gems.push({x:e.x+rand(-16,16),y:e.y+rand(-16,16),vx:rand(-50,50),vy:rand(-50,50),val:(e.xp||1)+1,r:5,pulse:rand(0,TAU)});
    if(chance(0.5))gems.push({x:e.x,y:e.y,vx:rand(-30,30),vy:rand(-30,30),heal:Math.max(6,Math.round(player.maxHp*0.08)),r:6,pulse:rand(0,TAU)});
    burst(e.x,e.y,e.affixCol||'#fff',18,260,0.5,4);
    if(e.affix==='explosive'){const bd=Math.max(8,Math.round(e.maxHp*0.12));for(let i=0;i<14;i++){const a=i*(TAU/14);eProj.push({x:e.x,y:e.y,vx:Math.cos(a)*200,vy:Math.sin(a)*200,r:6,dmg:bd,life:1.6,color:'#ffb347'});}shake=Math.max(shake,10);flashV=Math.max(flashV,0.3);}
  }
  sfx.kill();
}
function hurtPlayer(d,fx,fy){
  if(player.invuln>0)return;
  if(player.dodge&&Math.random()<player.dodge){player.invuln=0.4;burst(player.x,player.y,'#9beaff',8,170,0.4,3);if(sfx.dash)sfx.dash();return;} /* Sıçrama: saldırıyı tamamen savuştur */
  /* Spec #2: Enrage stack'leri true damage olarak savunmayı bypass eder.
     Önce stack'lerin payını ayır, kalan kısmı def ile azalt, sonra ekle. */
  const truePart=d*ENRAGE_TRUE_PCT*enrageStacks;
  const mitigated=(d-truePart)*(1-player.def);
  d=mitigated+truePart;
  if(player.thornsOn){pNovas.push({x:player.x,y:player.y,r:player.r,spd:500,maxR:120,dmg:player.dmg*0.9,hits:new Set()});burst(player.x,player.y,'#9beaff',12,220,0.4,3.5);} /* Muhafız B: Diken Zırhı — vurulunca diken-nova */
  if(player.shieldMax>0){player.shieldRe=2.2; /* Muhafız A: Aegis — kalkan hasarı emer; 2.2s hasarsızda dolar */
    if(player.shield>0){
      if(player.shield>=d){player.shield-=d;player.invuln=0.5;player.hitFlash=0.15;shake=Math.max(shake,4);return;}
      d-=player.shield;player.shield=0;pNovas.push({x:player.x,y:player.y,r:player.r,spd:560,maxR:150,dmg:player.dmg,hits:new Set()});burst(player.x,player.y,'#bfe8ff',26,300,0.6,5);shake=Math.max(shake,9); /* kalkan kırılınca şok dalgası */
    }
  }
  player.hp-=d;player.invuln=0.7;player.hitFlash=0.2;shake=9;flashV=0.35;player.regenLock=1.5; /* hasar alınca yenilenme 1.5s durur (tank-and-heal ölümsüzlüğünü kapatır) */
  /* Spec #8: Berserk meter — sustained damage'i izle. 100'e ulaşırsa 5s hyper-bolt. */
  player.berserk=Math.min(100,player.berserk+d*1.8);
  if(player.berserk>=100&&player.berserkActive<=0){
    player.berserkActive=5;player.berserk=0;
    burst(player.x,player.y,'#ffb02e',36,320,0.7,5);shake=Math.max(shake,12);flashV=Math.max(flashV,0.55);sfx.boss();
  }
  const a=Math.atan2(player.y-fy,player.x-fx),kb=14;
  const nx=player.x+Math.cos(a)*kb, ny=player.y+Math.sin(a)*kb;
  if(!blockedAt(nx,player.y,player.r,false))player.x=nx;
  if(!blockedAt(player.x,ny,player.r,false))player.y=ny;
  player.x=clamp(player.x,bounds.left+player.r,bounds.right-player.r);
  player.y=clamp(player.y,bounds.top+player.r,bounds.bottom-player.r);
  sfx.hurt();
  if(player.hp<=0){
    if(player.revives>0){player.revives--;player.hp=player.maxHp*0.5;player.invuln=2;player.regenLock=0;burst(player.x,player.y,'#bfe8ff',42,360,0.9,6);flashV=Math.max(flashV,0.5);shake=Math.max(shake,12);if(sfx.win)sfx.win();} /* İkinci Şans talenti */
    else{player.hp=0;gameOver();}
  }
}
function unstick(ent){ // eject from any wall/water the entity ended up inside
  const rects=walls.concat(ent.fly?[]:waters);
  for(const w of rects){
    if(!circleRect(ent.x,ent.y,ent.r,w))continue;
    const cx=clamp(ent.x,w.x,w.x+w.w), cy=clamp(ent.y,w.y,w.y+w.h);
    let dx=ent.x-cx, dy=ent.y-cy, dl=Math.hypot(dx,dy);
    if(dl<0.01){
      const L=ent.x-w.x, R=w.x+w.w-ent.x, T=ent.y-w.y, B=w.y+w.h-ent.y, mn=Math.min(L,R,T,B);
      if(mn===L)ent.x=w.x-ent.r-1; else if(mn===R)ent.x=w.x+w.w+ent.r+1; else if(mn===T)ent.y=w.y-ent.r-1; else ent.y=w.y+w.h+ent.r+1;
    }else{const push=(ent.r-dl)+1; ent.x+=dx/dl*push; ent.y+=dy/dl*push;}
  }
  ent.x=clamp(ent.x,bounds.left+ent.r,bounds.right-ent.r);
  ent.y=clamp(ent.y,bounds.top+ent.r,bounds.bottom-ent.r);
}
function enemyShoot(e,ang,color,spd){eProj.push({x:e.x,y:e.y,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,r:6,dmg:e.dmg,life:4,color});}

/* ============================ UPDATE ============================ */
function efektler(dt){ /* oda bitince de sürer: son yaratık havada donup kalmasın */
  for(const pt of parts){pt.x+=pt.vx*dt;pt.y+=pt.vy*dt;pt.vx*=pt.drag;pt.vy*=pt.drag;pt.life-=dt;}
  parts=parts.filter(pt=>pt.life>0);
  for(const dn of dmgs){dn.y+=dn.vy*dt;dn.vy*=0.92;dn.life-=dt;}
  dmgs=dmgs.filter(dn=>dn.life>0);
  if(bolts.length){for(const b of bolts)b.life-=dt;bolts=bolts.filter(b=>b.life>0);}
  for(const u of ucanlar)u.t+=dt;
  ucanlar=ucanlar.filter(u=>u.t<u.sure);
}
function update(dt){
  if(embers.length<34&&chance(0.3))embers.push({x:rand(0,W),y:H+10,vx:rand(-8,8),vy:rand(-22,-10),life:rand(3,6),max:6,r:rand(0.8,2.2),a:rand(.2,.6)});
  for(const m of embers){m.x+=m.vx*dt;m.y+=m.vy*dt;m.life-=dt;}
  embers=embers.filter(m=>m.life>0&&m.y>-20);
  if(state!==ST.PLAYING){if(state===ST.STAGECLEAR){runTime+=dt;player.anim+=dt;efektler(dt);}shake*=0.85;flashV*=0.9;return;}

  readInput();spawnLogic(dt);
  /* Enrage update (spec #2): wave süre uzadıkça baskı artar.
     ENRAGE_BASE'i geçince düşmanlar bir kerelik hızlanır, sonra her 5s'de stack +1. */
  enrageTimer+=dt;
  if(enrageTimer>=ENRAGE_BASE){
    if(!enraged){enraged=true;for(const e of enemies)e.speed*=ENRAGE_SPEED_MUL;flashV=Math.max(flashV,0.4);shake=Math.max(shake,8);sfx.boss();}
    enrageTickCd-=dt;
    if(enrageTickCd<=0){enrageTickCd=ENRAGE_STACK_S;enrageStacks=Math.min(20,enrageStacks+1);}
  }
  const p=player;
  p.invuln=Math.max(0,p.invuln-dt);p.hitFlash=Math.max(0,p.hitFlash-dt);if(p.regenLock>0)p.regenLock-=dt;if(p.regen&&p.hp<p.maxHp&&(p.regenLock||0)<=0)p.hp=Math.min(p.maxHp,p.hp+p.regen*dt); /* Yenilenme: yalnız son 1.5s hasar almadıysan (kovalanırken iyileşir, tank'larken değil) */
  p.meleeTimer=Math.max(0,p.meleeTimer-dt);p.meleeFx=Math.max(0,p.meleeFx-dt);p.shootFx=Math.max(0,p.shootFx-dt);

  p.anim+=dt;
  stepEntity(p,inputDir.x*p.moveSpeed,inputDir.y*p.moveSpeed,dt,false);
  unstick(p);
  const moving=inputDir.mag>0.2;

  // ranged auto-fire (only when standing still)
  p.fireTimer=Math.min(p.fireTimer+dt,p.fireInterval);
  /* Spec #7 Storm Volley: hareketsiz kalma süresini izle; threshold'u aşınca ateşle
     birlikte şok dalgası fırlat. variant 1: 2.5s büyük dalga, variant 2: 1.5s küçük. */
  if(moving)p.stillTimer=0;else p.stillTimer+=dt;
  p.incendiaryCd=Math.max(0,p.incendiaryCd-dt);
  /* Spec #8 Berserk Mode: aktifken sürekli hyper-bolt fırlat, normal fire devre dışı. */
  if(p.berserkActive>0){
    p.berserkActive-=dt;
    p.berserkFireTimer-=dt;
    if(p.berserkFireTimer<=0&&enemies.length){
      p.berserkFireTimer=0.22;
      const t=nearestEnemy();if(t){
        const a=Math.atan2(t.y-p.y,t.x-p.x);aimAngle=a;
        pProj.push({x:p.x+Math.cos(a)*p.r,y:p.y+Math.sin(a)*p.r,
          vx:Math.cos(a)*p.arrowSpeed*1.4,vy:Math.sin(a)*p.arrowSpeed*1.4,
          r:18,dmg:p.dmg*3.2,pierce:99,
          chainBounce:0,wallBounce:0,ang:a,life:1.4,
          hits:new Set(),alpha:1,wave:true,hyper:true});
        burst(p.x+Math.cos(a)*p.r,p.y+Math.sin(a)*p.r,'#ffb02e',6,260,0.3,4);sfx.zap();
      }
    }
  }else if(!moving&&enemies.length&&p.fireTimer>=p.fireInterval*(1-0.30*(p.frenzy||0))){ /* Berserker A: frenzy atış hızını artırır */
    p.fireTimer=0;fire();
    if(p.stormVolley){
      const need=p.stormVolley===1?2.5:1.5;
      if(p.stillTimer>=need){
        const dmg=p.dmg*(p.stormVolley===1?1.6:0.7); /* Fırtına A: Yıkıcı Şok+ güçlendirildi */
        const maxR=p.stormVolley===1?Math.max(W,H)*0.55:Math.max(W,H)*0.28;
        pNovas.push({x:p.x,y:p.y,r:p.r,spd:560,maxR,dmg,hits:new Set()});
        p.stillTimer=0;shake=Math.max(shake,p.stormVolley===1?7:4);sfx.zap();
      }
    }
  }

  // melee swing — auto-hits any enemy hugging the player (works while moving too)
  if(p.meleeTimer<=0){
    const mRange=p.meleeRange*(p.whirlwind?1.8:1); /* Kılıç A: Kasırga — geniş yarıçap */
    let near=false,nearCount=0;
    for(const e of enemies){if(!e.dead&&dist(e.x,e.y,p.x,p.y)<mRange+e.r){near=true;nearCount++;}}
    if(near){
      p.meleeTimer=p.meleeInterval;p.meleeFx=0.22;
      const mdmg=p.dmg*p.meleeMul;
      for(const e of enemies){if(e.dead)continue;const dd=dist(e.x,e.y,p.x,p.y);if(dd<mRange+e.r){
        let dm=mdmg,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}
        damageEnemy(e,dm,e.x,e.y,crit);
        if(!e.dead){const a=Math.atan2(e.y-p.y,e.x-p.x);e.x+=Math.cos(a)*10;e.y+=Math.sin(a)*10;}
      }}
      burst(p.x,p.y,'#fff3d0',10,230,0.35,3);shake=Math.max(shake,3);sfx.melee();
      if(p.whirlwind)pNovas.push({x:p.x,y:p.y,r:p.r,spd:520,maxR:mRange+34,dmg:mdmg*0.5,hits:new Set()}); /* Kılıç A: halka şok dalgası */
      if(p.groundSlam&&nearCount>=3){pNovas.push({x:p.x,y:p.y,r:p.r,spd:600,maxR:mRange+70,dmg:mdmg*0.8,hits:new Set()});slowZones.push({x:p.x,y:p.y,r:mRange+60,life:1.4});shake=Math.max(shake,8);} /* Kılıç B: Yer Yarması — kalabalıkta dev slam */
    }
  }

  /* player projectiles — spec #4: wallBounce (duvar yansıması) ve chainBounce (düşman zinciri)
     ayrı sayaçlar. Eskiden tek pr.bounce her iki davranışı paylaşıyordu — buggy. */
  for(const pr of pProj){
    if(pr.homing){let t=null,bd=1e9;for(const e of enemies){if(e.dead||pr.hits.has(e))continue;const dd=dist(e.x,e.y,pr.x,pr.y);if(dd<bd){bd=dd;t=e;}}
      if(t){const want=Math.atan2(t.y-pr.y,t.x-pr.x);let cur=Math.atan2(pr.vy,pr.vx),diff=want-cur;while(diff>Math.PI)diff-=TAU;while(diff<-Math.PI)diff+=TAU;const turn=Math.max(-pr.homingTurn*dt,Math.min(pr.homingTurn*dt,diff)),na=cur+turn,sp=Math.hypot(pr.vx,pr.vy);pr.vx=Math.cos(na)*sp;pr.vy=Math.sin(na)*sp;pr.ang=na;}}
    pr.x+=pr.vx*dt;pr.y+=pr.vy*dt;pr.life-=dt;
    // ekran kenarı — sadece wallBounce sayar
    if(pr.x<bounds.left||pr.x>bounds.right){if(pr.wallBounce>0){pr.wallBounce--;pr.vx*=-1;pr.x=clamp(pr.x,bounds.left,bounds.right);pr.ang=Math.atan2(pr.vy,pr.vx);burst(pr.x,pr.y,'#9beaff',2,80,0.18,2);}else pr.life=0;}
    if(pr.y<bounds.top||pr.y>bounds.bottom){if(pr.wallBounce>0){pr.wallBounce--;pr.vy*=-1;pr.y=clamp(pr.y,bounds.top,bounds.bottom);pr.ang=Math.atan2(pr.vy,pr.vx);burst(pr.x,pr.y,'#9beaff',2,80,0.18,2);}else pr.life=0;}
    if(pr.life<=0)continue;
    // engel duvarları (obstacle wall) — Vector3.Reflect benzeri açı yansıması
    /* Spec #8: hazard varili ok değerse patlar — alana hasar + knockback. */
    let hazardHit=false;
    for(const h of hazards){
      if(h.dead)continue;
      if(dist(pr.x,pr.y,h.x,h.y)<h.r+pr.r){
        h.dead=true;
        const blastR=110,blastDmg=p.dmg*1.6;
        for(const e of enemies){if(e.dead)continue;const dd=dist(e.x,e.y,h.x,h.y);if(dd<blastR){damageEnemy(e,blastDmg*(1-dd/blastR*0.5),h.x,h.y,false);const a=Math.atan2(e.y-h.y,e.x-h.x);e.x+=Math.cos(a)*22;e.y+=Math.sin(a)*22;}}
        for(const renk of['#ff6b7d','#ffd84a','#5fd08a','#5fb4ff'])burst(h.x,h.y,renk,9,360,0.8,8,true);shake=Math.max(shake,9);flashV=Math.max(flashV,0.32);sfx.boss();
        pNovas.push({x:h.x,y:h.y,r:6,spd:520,maxR:blastR,dmg:0,hits:new Set()}); // visual ring
        hazardHit=true;break;
      }
    }
    if(hazardHit){pr.life=0;continue;}
    if(hitsWall(pr.x,pr.y,pr.r)){
      if(pr.wallBounce>0){
        pr.wallBounce--;
        // ekseni tahmin et: hangi yöndense onu çevir (basit yaklaşım)
        const stepX=pr.vx*dt,stepY=pr.vy*dt;
        if(!hitsWall(pr.x-stepX,pr.y,pr.r))pr.vx*=-1;
        else if(!hitsWall(pr.x,pr.y-stepY,pr.r))pr.vy*=-1;
        else{pr.vx*=-1;pr.vy*=-1;}
        pr.x-=stepX*1.1;pr.y-=stepY*1.1;
        pr.ang=Math.atan2(pr.vy,pr.vx);
        burst(pr.x,pr.y,'#9beaff',3,90,0.2,2);
      }else{pr.life=0;burst(pr.x,pr.y,'#ffd27a',3,80,0.25,2);continue;}
    }
    for(const e of enemies){
      if(e.dead||pr.hits.has(e))continue;
      if(dist(pr.x,pr.y,e.x,e.y)<e.r+pr.r){
        pr.hits.add(e);
        let d=pr.dmg,crit=false;if(Math.random()<p.crit){d*=p.critDmg;crit=true;}
        damageEnemy(e,d,pr.x,pr.y,crit);
        if(crit&&p.critDetonate){pNovas.push({x:pr.x,y:pr.y,r:6,spd:430,maxR:80,dmg:d*0.55,hits:new Set()});burst(pr.x,pr.y,'#ffd166',9,200,0.3,3.4);pr.pierce++;} /* Nişan A: İnfaz Patlaması — kritik AoE + pierce iade */
        if(crit&&p.markOn&&!e.dead){e.marked=4;burst(e.x,e.y,'#ff5ccd',4,120,0.25,2.5);} /* Nişan B: Av Damgası */
        if(p.knockback&&!e.dead){const kb=p.knockback*(e.type==='boss'?0:e.type==='tank'?0.3:1),ka=Math.atan2(e.y-pr.y,e.x-pr.x);e.x+=Math.cos(ka)*kb;e.y+=Math.sin(ka)*kb;} /* Ağır Ok geri itme (boss bağışık, tank az) */
        /* Spec #7 vampiric shadow: zincir geçişinde kritik vurmuşsa can çal.
           variant 1: +5 can ama mevcut HP -%5 (max'ın), variant 2: +3 can penaltı yok.
           Sadece chainBounce ile yapılan vuruşlarda — yani ilk hit'ten sonra. */
        if(crit&&p.vampShadow&&pr.hits.size>1){
          const heal=p.vampShadow===1?5:3;
          p.hp=Math.min(p.maxHp,p.hp+heal);
          if(p.vampShadow===1)p.hp=Math.max(1,p.hp-p.maxHp*0.05);
        }
        if(!pr.splinterChild&&(pr.pierce>0||pr.chainBounce>0)){
          if(p.splinterOn)spawnSplinters(pr);                  /* Ricochet A: Şarapnel */
          if(p.clusterBounce)pNovas.push({x:pr.x,y:pr.y,r:5,spd:370,maxR:56,dmg:pr.dmg*0.5,hits:new Set()}); /* Ricochet B: Misket */
        }
        if(pr.pierce>0)pr.pierce--;
        else if(pr.chainBounce>0){pr.chainBounce--;let nb=null,bd=1e9;for(const o of enemies){if(o.dead||pr.hits.has(o))continue;const dd=dist(o.x,o.y,pr.x,pr.y);if(dd<bd){bd=dd;nb=o;}}if(nb){const a=Math.atan2(nb.y-pr.y,nb.x-pr.x),sp=Math.hypot(pr.vx,pr.vy);pr.vx=Math.cos(a)*sp;pr.vy=Math.sin(a)*sp;pr.ang=a;}else pr.life=0;}
        else pr.life=0;
        break;
      }
    }
  }
  pProj=pProj.filter(pr=>pr.life>0);
  if(pProj.length>80)pProj.splice(0,pProj.length-80);

  // enemies
  for(const e of enemies){
    if(e.dead)continue;
    e.flash=Math.max(0,e.flash-dt);e.touchCd=Math.max(0,e.touchCd-dt);e.born=Math.max(0,e.born-dt);if(e.cast>0)e.cast-=dt;
    if(e.healPulse>0)e.healPulse=Math.max(0,e.healPulse-dt);
    if(e._orbCd>0)e._orbCd=Math.max(0,e._orbCd-dt);if(e._sawCd>0)e._sawCd=Math.max(0,e._sawCd-dt);if(e._tornCd>0)e._tornCd=Math.max(0,e._tornCd-dt);if(e.marked>0)e.marked=Math.max(0,e.marked-dt);
    e.spin+=dt*(e.type==='boss'?1.2:2.4);e.anim+=dt;
    const ang=Math.atan2(p.y-e.y,p.x-e.x),d=dist(e.x,e.y,p.x,p.y);
    if(p.x<e.x-2)e.face=-1;else if(p.x>e.x+2)e.face=1;
    e.arka=Math.sin(ang)<(e.arka?-0.42:-0.62); /* yukarı giderken sırtı görünür */
    let vx=0,vy=0;
    if(e.type==='shooter'){
      const want=250;
      if(d>want+30){vx=Math.cos(ang)*e.speed;vy=Math.sin(ang)*e.speed;}
      else if(d<want-40){vx=-Math.cos(ang)*e.speed;vy=-Math.sin(ang)*e.speed;}
      else{e.wob+=dt*2;vx=Math.cos(ang+Math.PI/2)*Math.sin(e.wob)*e.speed;vy=Math.sin(ang+Math.PI/2)*Math.sin(e.wob)*e.speed;}
      e.shootCd-=dt;if(e.shootCd<=0&&e.born<=0){e.shootCd=rand(1.6,2.4);enemyShoot(e,ang,'#b98cff',300);}
    }else if(e.type==='boss'){
      const bk=e.bossKind||'demon';
      const en=e.hp<e.maxHp*0.5, cd=en?0.62:1, sp=en?1.3:1;
      if(en&&!e.enraged){e.enraged=true;burst(e.x,e.y,'#ffb02e',22,260,0.6,8,true);shake=Math.max(shake,10);flashV=Math.max(flashV,0.35);sfx.boss();}
      if(bk==='golem'){
        e.slamCd-=dt;e.shootCd-=dt;
        if(e.slamCd<=0&&e.born<=0){e.slamCd=rand(2.8,3.8)*cd;novas.push({x:e.x,y:e.y,r:e.r*0.6,spd:540,maxR:Math.max(W,H)*0.55,dmg:e.dmg*1.05,hit:false});shake=Math.max(shake,12);flashV=Math.max(flashV,0.3);}
        if(e.shootCd<=0&&e.born<=0){e.shootCd=rand(1.9,2.7)*cd;for(let i=-1;i<=1;i++)enemyShoot(e,ang+i*0.3,'#8fd8ff',280);}
        vx=Math.cos(ang)*e.speed*0.7*sp;vy=Math.sin(ang)*e.speed*0.7*sp;
      }else if(bk==='lich'){
        const want=300;
        if(d<want){vx=-Math.cos(ang)*e.speed*sp;vy=-Math.sin(ang)*e.speed*sp;}
        else{e.wob+=dt*1.2;vx=Math.cos(ang+Math.PI/2)*Math.sin(e.wob)*e.speed*0.6;vy=Math.sin(ang+Math.PI/2)*Math.sin(e.wob)*e.speed*0.6;}
        e.shootCd-=dt;e.summonCd-=dt;
        if(e.shootCd<=0&&e.born<=0){e.shootCd=rand(1.6,2.3)*cd;for(let i=-1;i<=1;i++)enemyShoot(e,ang+i*0.22,'#b98cff',300);}
        if(e.summonCd<=0&&e.born<=0){e.summonCd=rand(5,7)*cd;e.cast=0.6;const n=randInt(2,3)+(en?1:0);for(let i=0;i<n&&enemies.length<60;i++){const aa=rand(0,TAU),mx=e.x+Math.cos(aa)*48,my=e.y+Math.sin(aa)*48;spawnEnemy(chance(0.5)?'swarm':'chaser',{x:mx,y:my});burst(mx,my,'#c77bff',12,170,0.45,3);}burst(e.x,e.y,'#c77bff',28,260,0.6,5);shake=Math.max(shake,6);sfx.boss();}
      }else if(bk==='serpent'){
        vx=Math.cos(ang)*e.speed*1.15*sp;vy=Math.sin(ang)*e.speed*1.15*sp;
        e.spiral+=dt*3.2*(en?1.5:1);e.shootCd-=dt;e.chargeCd-=dt;
        if(e.shootCd<=0&&e.born<=0){e.shootCd=0.5*cd;enemyShoot(e,e.spiral,'#6fdc6a',300);enemyShoot(e,e.spiral+Math.PI,'#6fdc6a',300);if(en){enemyShoot(e,e.spiral+Math.PI/2,'#6fdc6a',300);enemyShoot(e,e.spiral-Math.PI/2,'#6fdc6a',300);}}
        if(e.chargeCd<=0&&e.born<=0){e.chargeCd=rand(3.5,5)*cd;for(let i=-2;i<=2;i++)enemyShoot(e,ang+i*0.24,'#a6ec5a',330);}
      }else{ // demon
        let m=1;e.shootCd-=dt;e.chargeCd-=dt;
        if(e.shootCd<=0){e.shootCd=2.2*cd;const N=en?14:10;for(let i=0;i<N;i++)enemyShoot(e,ang+i*(TAU/N),'#ff8f4a',240);}
        if(e.chargeCd<=0){e.chargeCd=rand(4,6)*cd;e.charging=0.5;}
        if(e.charging>0){e.charging-=dt;m=3;}
        vx=Math.cos(ang)*e.speed*m*sp;vy=Math.sin(ang)*e.speed*m*sp;
      }
    }else if(e.type==='dasher'){
      e.lungeCd-=dt;
      if(e.lunging>0){e.lunging-=dt;vx=Math.cos(e.la)*e.speed*4.2;vy=Math.sin(e.la)*e.speed*4.2;}
      else{vx=Math.cos(ang)*e.speed*0.8;vy=Math.sin(ang)*e.speed*0.8;
        if(e.lungeCd<=0&&d<380&&e.born<=0){e.lunging=0.42;e.la=ang;e.lungeCd=rand(2.6,4.2);}}
    }else if(e.type==='healer'){
      const want=300;
      if(d<want){vx=-Math.cos(ang)*e.speed;vy=-Math.sin(ang)*e.speed;}
      else{e.wob+=dt*1.5;vx=Math.cos(ang+Math.PI/2)*Math.sin(e.wob)*e.speed*0.6;vy=Math.sin(ang+Math.PI/2)*Math.sin(e.wob)*e.speed*0.6;}
      e.healCd-=dt;
      if(e.healCd<=0&&e.born<=0){e.healCd=rand(2.6,3.6);e.healPulse=0.5;
        for(const o of enemies){if(o===e||o.dead)continue;if(dist(o.x,o.y,e.x,e.y)<150)o.hp=Math.min(o.maxHp,o.hp+o.maxHp*0.14+8);}
        e.hp=Math.min(e.maxHp,e.hp+8);}
    }else{
      const wob=e.type==='swarm'?Math.sin(runTime*6+e.wob)*0.5:0;
      vx=Math.cos(ang+wob)*e.speed;vy=Math.sin(ang+wob)*e.speed;
    }
    e.moving=(vx*vx+vy*vy)>100;
    /* Spec #7 incendiary singularity: slow zone içindeki düşmanın hızı düşer. */
    if(slowZones.length){
      for(const sz of slowZones){if(dist(e.x,e.y,sz.x,sz.y)<sz.r){vx*=0.45;vy*=0.45;break;}}
    }
    stepEntity(e,vx,vy,dt,e.fly);
    if(d<e.r+p.r&&e.touchCd<=0&&e.born<=0){e.touchCd=0.8;hurtPlayer(e.dmg,e.x,e.y);}
  }
  /* pNovas (storm volley şokdalgaları) — yayılır, düşmana hasar + knockback ver. */
  if(pNovas.length){
    for(const nv of pNovas){
      nv.r+=nv.spd*dt;
      for(const e of enemies){
        if(e.dead||nv.hits.has(e))continue;
        if(e.type==='boss')continue; // spec: boss hariç
        const dd=dist(e.x,e.y,nv.x,nv.y);
        if(nv.r>=dd-e.r){
          nv.hits.add(e);
          damageEnemy(e,nv.dmg,e.x,e.y,false);
          if(!e.dead){const a=Math.atan2(e.y-nv.y,e.x-nv.x);e.x+=Math.cos(a)*46;e.y+=Math.sin(a)*46;}
        }
      }
    }
    pNovas=pNovas.filter(nv=>nv.r<nv.maxR);
  }
  /* slowZones decay */
  if(slowZones.length){
    for(const sz of slowZones){sz.life-=dt;
      if(sz.dmg){sz.tick=(sz.tick||0)-dt;if(sz.tick<=0){sz.tick=0.35;for(const e of enemies){if(e.dead)continue;if(dist(e.x,e.y,sz.x,sz.y)<sz.r+e.r)damageEnemy(e,sz.dmg,e.x,e.y,false);}}}
    }
    slowZones=slowZones.filter(sz=>sz.life>0);
  }

  // --- BECERİLER (skills) ---
  // Füzyon 2.0: sayaç/decay
  if(p.frenzyOn)p.frenzy=Math.max(0,p.frenzy-dt*0.5); /* Berserker A: kombo düşer */
  if(p.shieldMax>0&&p.shield<p.shieldMax){p.shieldRe-=dt;if(p.shieldRe<=0){p.shield=p.shieldMax;burst(p.x,p.y,'#bfe8ff',16,220,0.5,4);}} /* Muhafız A: kalkan dolar */
  // Döner toplar
  if(p.orbs>0){
    p.orbAng+=dt*2.7;const R=p.r+34;
    for(let i=0;i<p.orbs;i++){
      const a=p.orbAng+i*(TAU/p.orbs),ox=p.x+Math.cos(a)*R,oy=p.y+Math.sin(a)*R;
      for(const e of enemies){if(e.dead)continue;
        if((e._orbCd||0)<=0&&dist(ox,oy,e.x,e.y)<e.r+9){
          let dm=p.dmg*0.7,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}
          damageEnemy(e,dm,ox,oy,crit);e._orbCd=0.35;
          const ka=Math.atan2(e.y-p.y,e.x-p.x);e.x+=Math.cos(ka)*6;e.y+=Math.sin(ka)*6;
        }
      }
    }
    if(p.arcOrbs){p.arcTimer-=dt;if(p.arcTimer<=0&&enemies.length){p.arcTimer=0.55; /* Elementalist A: Tesla Yörünge — toplar yakına yıldırım yayar */
      for(let i=0;i<p.orbs;i++){const a=p.orbAng+i*(TAU/p.orbs),ox=p.x+Math.cos(a)*R,oy=p.y+Math.sin(a)*R;
        let tgt=null,bd=1e9;for(const e of enemies){if(e.dead)continue;const dd=dist(e.x,e.y,ox,oy);if(dd<150&&dd<bd){bd=dd;tgt=e;}}
        if(tgt){let dm=p.dmg*0.6,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}damageEnemy(tgt,dm,tgt.x,tgt.y,crit);bolts.push({x1:ox,y1:oy,x2:tgt.x,y2:tgt.y,life:0.16});}}
      sfx.zap&&sfx.zap();}}
    if(p.stormOrb){p.stormOrbTimer-=dt;if(p.stormOrbTimer<=0){p.stormOrbTimer=0.4; /* Elementalist B: Yıldırım Topu — elektrikli hasarlı iz */
      const i=randInt(0,p.orbs-1),a=p.orbAng+i*(TAU/p.orbs),ox=p.x+Math.cos(a)*R,oy=p.y+Math.sin(a)*R;
      slowZones.push({x:ox,y:oy,r:34,life:1.6,dmg:p.dmg*0.22,tick:0});}}
  }
  // Zincir yıldırım
  if(p.lightning>0){
    p.lightTimer-=dt;
    if(p.lightTimer<=0&&enemies.length){
      p.lightTimer=Math.max(0.55,1.7-p.lightning*0.18);
      let first=null,bd=1e9;for(const e of enemies){if(e.dead)continue;const dd=dist(e.x,e.y,p.x,p.y);if(dd<440&&dd<bd){bd=dd;first=e;}}
      if(first){
        const chains=1+p.lightning,used=new Set();let cur=first,prev={x:p.x,y:p.y};
        for(let c=0;c<chains&&cur;c++){
          used.add(cur);
          let dm=p.dmg*1.1,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}
          damageEnemy(cur,dm,cur.x,cur.y,crit);
          bolts.push({x1:prev.x,y1:prev.y,x2:cur.x,y2:cur.y,life:0.18});
          prev={x:cur.x,y:cur.y};
          let nx=null,nd=1e9;for(const e of enemies){if(e.dead||used.has(e))continue;const dd=dist(e.x,e.y,prev.x,prev.y);if(dd<170&&dd<nd){nd=dd;nx=e;}}
          cur=nx;
        }
        sfx.zap();shake=Math.max(shake,3);
      }
    }
  }
  // Ateş aurası
  if(p.aura>0){
    p._auraR=p.r+30+p.aura*12;
    p.auraTick-=dt;
    if(p.auraTick<=0){
      p.auraTick=0.4;const dm=p.dmg*0.22*(1+(p.aura-1)*0.35);
      for(const e of enemies){if(e.dead)continue;if(dist(e.x,e.y,p.x,p.y)<p._auraR+e.r){damageEnemy(e,dm,e.x,e.y,false);}}
    }
    if(p.ionStorm){p.ionTimer-=dt;if(p.ionTimer<=0&&enemies.length){p.ionTimer=0.9; /* İnferno A: İyon Fırtınası — alana zincir yıldırım + yavaşlatma */
      let first=null,bd=1e9;for(const e of enemies){if(e.dead)continue;const dd=dist(e.x,e.y,p.x,p.y);if(dd<p._auraR+50&&dd<bd){bd=dd;first=e;}}
      if(first){const used=new Set();let cur=first,prev={x:p.x,y:p.y};
        for(let c=0;c<3&&cur;c++){used.add(cur);let dm=p.dmg*0.9,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}damageEnemy(cur,dm,cur.x,cur.y,crit);bolts.push({x1:prev.x,y1:prev.y,x2:cur.x,y2:cur.y,life:0.18});prev={x:cur.x,y:cur.y};let nx=null,nd=1e9;for(const e of enemies){if(e.dead||used.has(e))continue;const dd=dist(e.x,e.y,prev.x,prev.y);if(dd<150&&dd<nd){nd=dd;nx=e;}}cur=nx;}sfx.zap&&sfx.zap();}
      slowZones.push({x:p.x,y:p.y,r:p._auraR,life:1.0});}}
    if(p.volcanic){p.volcTimer-=dt;if(p.volcTimer<=0){p.volcTimer=1.4;pNovas.push({x:p.x,y:p.y,r:p.r,spd:480,maxR:p._auraR+70,dmg:p.dmg*0.8,hits:new Set()});burst(p.x,p.y,'#ff7a3a',14,240,0.4,4);sfx.zap&&sfx.zap();}} /* İnferno B: Volkanik Nova */
  }
  // Testere Halkası — geniş, güçlü döner bıçak (orb kalıbı, daha büyük/sert)
  if(p.saws>0){
    p.sawAng=(p.sawAng||0)+dt*1.9;const R=p.r+58;
    for(let i=0;i<p.saws;i++){
      const a=p.sawAng+i*(TAU/p.saws),ox=p.x+Math.cos(a)*R,oy=p.y+Math.sin(a)*R;
      for(const e of enemies){if(e.dead)continue;
        if((e._sawCd||0)<=0&&dist(ox,oy,e.x,e.y)<e.r+15){
          let dm=p.dmg*1.15,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}
          damageEnemy(e,dm,ox,oy,crit);e._sawCd=0.3;
        }
      }
    }
  }
  // Takipçi Mermi — düşmanı kovalayan füze (homing pProj)
  if(p.homing>0){
    p.homingTimer-=dt;
    if(p.homingTimer<=0&&enemies.length){
      p.homingTimer=Math.max(0.5,1.5-p.homing*0.2);
      for(let i=0;i<p.homing;i++){const a=rand(0,TAU);
        pProj.push({x:p.x,y:p.y,vx:Math.cos(a)*300,vy:Math.sin(a)*300,r:7,dmg:p.dmg*1.3,
          pierce:0,chainBounce:0,wallBounce:0,ang:a,life:3,hits:new Set(),alpha:1,homing:true,homingTurn:6,col:'#7ad0ff'});}
      sfx.shoot();
    }
  }
  // Kutsal Zemin — ara sıra ayağa hasar alanı (slowZones'a hasarlı bölge bırakır)
  if(p.holy>0){
    p.holyTimer-=dt;
    if(p.holyTimer<=0){
      p.holyTimer=Math.max(1.6,3-p.holy*0.4);
      slowZones.push({x:p.x,y:p.y,r:60+p.holy*12,life:2.6,dmg:p.dmg*0.30,tick:0,holy:true});
    }
  }
  // Fırtına B: Sürekli Kasırga — dönen büyük vorteks (sürekli hasar + içe çek)
  if(p.tornado){
    p.tornadoAng+=dt*2.2;const R=p.r+70,ox=p.x+Math.cos(p.tornadoAng)*R,oy=p.y+Math.sin(p.tornadoAng)*R;
    p._tornadoX=ox;p._tornadoY=oy;
    for(const e of enemies){if(e.dead)continue;const dd=dist(ox,oy,e.x,e.y);
      if(dd<48+e.r){if((e._tornCd||0)<=0){let dm=p.dmg*0.9,crit=false;if(Math.random()<p.crit){dm*=p.critDmg;crit=true;}damageEnemy(e,dm,ox,oy,crit);e._tornCd=0.2;}
        const a=Math.atan2(oy-e.y,ox-e.x);e.x+=Math.cos(a)*3;e.y+=Math.sin(a)*3;}}
  }
  enemies=enemies.filter(e=>!e.dead);

  // golem şok dalgaları
  if(novas.length){
    for(const nv of novas){nv.r+=nv.spd*dt;if(!nv.hit){const dd=dist(p.x,p.y,nv.x,nv.y);if(nv.r>=dd-p.r){nv.hit=true;hurtPlayer(nv.dmg,nv.x,nv.y);}}}
    novas=novas.filter(nv=>nv.r<nv.maxR);
  }

  // enemy projectiles
  for(const pr of eProj){pr.x+=pr.vx*dt;pr.y+=pr.vy*dt;pr.life-=dt;if(pr.x<bounds.left||pr.x>bounds.right||pr.y<bounds.top||pr.y>bounds.bottom)pr.life=0;else if(hitsWall(pr.x,pr.y,pr.r))pr.life=0;if(pr.life>0&&dist(pr.x,pr.y,p.x,p.y)<p.r+pr.r){pr.life=0;hurtPlayer(pr.dmg,pr.x,pr.y);}}
  eProj=eProj.filter(pr=>pr.life>0);

  // gems
  const mr=roomVacuum?1e9:(p.magnetR||130); /* oda temizlenince TÜM küreleri güçlü çek (mesafe fark etmez) */
  for(const g of gems){
    g.pulse+=dt*4;const d=dist(g.x,g.y,p.x,p.y);
    if(d<mr){const a=Math.atan2(p.y-g.y,p.x-g.x),pull=roomVacuum?Math.max(620,d*7):lerp(440,90,clamp(d/mr,0,1));g.x+=Math.cos(a)*pull*dt;g.y+=Math.sin(a)*pull*dt;}
    else{g.x+=g.vx*dt;g.y+=g.vy*dt;g.vx*=0.92;g.vy*=0.92;}
    if(d<p.r+10){g.dead=true;if(g.heal){player.hp=Math.min(player.maxHp,player.hp+g.heal);sfx.coin();}else gainXP(g.val);}
  }
  gems=gems.filter(g=>!g.dead);

  efektler(dt);

  shake*=0.86;flashV*=0.9;updateHUD();
}
function gainXP(v){
  player.xp+=v*(1+player.xpBonus);
  while(player.xp>=player.xpToNext){player.xp-=player.xpToNext;player.level++;player.xpToNext=8+(player.level-1)*6;pendingLevels++;}
  if(pendingLevels>0&&state===ST.PLAYING)openLevelUp();
}

/* ============================ ÇİZİM ============================
   Resimler Blender'dan: tools/blender/oyunlar/zindan-okcusu.py → paketle.py → js/gorsel/zindan-okcusu.js.
   Oda (zemin, arka duvar, havuz, süs, gölge) bir kez odaCv'ye çizilir; her karede yalnız canlılar, duvarlar ve efektler. */
const G=OyunGorsel.ac('zindan-okcusu',{once:['zip','yaratik1','yaratik2','zemin_yosun','sur_yosun','oda_yosun']});
G.hazir.then(()=>{odaKirli=true;},()=>{});
const yildizResmi=new Image();yildizResmi.src=OyunGorsel.yol('ortak','yildiz');
const AZ_HAREKET=window.matchMedia('(prefers-reduced-motion: reduce)');

/* r: yaratığın temel yarıçapı (enemyStats), k: o yarıçapta çizim ölçeği, hiz: kare/sn, uc: yerden yükseklik */
const YARATIK={
  swarm:{ad:'yarasa',r:10,k:1.12,hiz:14,uc:16}, chaser:{ad:'fare',r:15,k:1.25,hiz:12}, shooter:{ad:'hayalet',r:14,k:1.3,hiz:8,uc:7},
  tank:{ad:'kaplumbaga',r:27,k:1.3,hiz:7}, dasher:{ad:'kirpi',r:13,k:1.32,hiz:12}, splitter:{ad:'jole',r:16,k:1.3,hiz:9},
  bomber:{ad:'mantar',r:17,k:1.35,hiz:10}, healer:{ad:'cicek',r:15,k:1.22,hiz:9},
};
const BUYUK={serpent:'yilan',golem:'golem',demon:'ejderha',lich:'baykus'}, BUYUK_K=1.32, BUYUK_R=42;
const ZIP_K=1.3, AYAK=0.75, OK_Y=-10; /* ayak = merkez + r*AYAK; oklar yay hizasından çıkar */

let odaKirli=true, odaNo=-1, susler=[], ucanlar=[];
const odaCv=document.createElement('canvas'), odaCx=odaCv.getContext('2d');
function bolgeNo(){return (mode==='endless'?Math.floor((wave-1)/5):Math.floor(stageIndex/5))%BIOMES.length;}
function bolgeYukle(no){const b=BIOMES[no].ad;return Promise.all(['zemin_'+b,'sur_'+b,'oda_'+b].map(G.yukle)).then(()=>{odaKirli=true;},()=>{});}
function gorselHazirla(){ /* odanın bölgesi + sıradaki bölge + bölümün büyük yaratığı önceden iner */
  const no=bolgeNo();bolgeYukle(no);bolgeYukle((no+1)%BIOMES.length);
  G.yukle(BUYUK[mode==='endless'?BOSS_KINDS[endlessBossCount%BOSS_KINDS.length]:BOSS_BY_CH[no]]).catch(()=>{});
}
function susDiz(){ /* çarpışmasız küçük süsler yalnız kenar şeridinde: oynanan yerde yaratık ve cevherden başka şey olmasın */
  susler=[];
  const gen=bounds.right-bounds.left, yuk=bounds.bottom-bounds.top, n=clamp(Math.round(gen*yuk/52000),5,20);
  for(let t=0;t<n*30&&susler.length<n;t++){
    const x=rand(bounds.left+22,bounds.right-22), y=rand(bounds.top+30,bounds.bottom-12);
    if(Math.min(x-bounds.left,bounds.right-x,y-bounds.top,bounds.bottom-y)>54)continue;
    if(walls.concat(waters).some(o=>rectOverlap({x:x-20,y:y-20,w:40,h:30},o,6)))continue;
    if(susler.some(s=>dist(s.x,s.y,x,y)<62)||hazards.some(h=>dist(h.x,h.y,x,y)<40))continue;
    susler.push({x,y,i:randInt(0,4),yon:chance(0.5)});
  }
  susler.sort((a,b)=>a.y-b.y);odaKirli=true;
}
function odaCiz(){
  const no=bolgeNo(), B=BIOMES[no], c=odaCx, zemin=G.resim('zemin_'+B.ad), sur=G.resim('sur_'+B.ad);
  if(no!==odaNo&&odaNo>=0&&mode==='endless'){gorselHazirla();susDiz();}
  odaKirli=false;odaNo=no;
  odaCv.width=cv.width;odaCv.height=cv.height;c.setTransform(DPR,0,0,DPR,0,0);
  const L=bounds.left,T=bounds.top,R=bounds.right,A=bounds.bottom, x0=((W/2)%480)-480;
  c.fillStyle=B.zemin;c.fillRect(0,0,W,H);
  if(zemin)for(let y=T-20;y<H;y+=480)for(let x=x0;x<W;x+=480)c.drawImage(zemin,x,y,480.5,480.5);
  for(const wa of waters)G.ciz(c,'havuz_'+B.ad+'_'+wa.i,wa.x+wa.w/2,wa.y+wa.h/2,1);
  /* ortaya düşen yumuşak ışık: göz oyunun olduğu yerde kalsın */
  const o=c.createRadialGradient(W/2,(T+A)/2,20,W/2,(T+A)/2,Math.max(W,H)*0.55);o.addColorStop(0,B.orta+'0.34)');o.addColorStop(1,B.orta+'0)');c.fillStyle=o;c.fillRect(0,0,W,H);
  /* yumuşak gölgeler: duvarlar ve süsler */
  c.save();c.shadowColor='rgba(12,14,40,0.55)';c.shadowBlur=13*DPR;c.shadowOffsetX=5*DPR;c.shadowOffsetY=6*DPR;c.fillStyle=B.kenar;
  for(const w of walls)c.fillRect(w.x+4,w.y+4,w.w-8,w.h-8);
  c.restore();
  c.fillStyle='rgba(12,14,40,0.20)';
  for(const s of susler){c.beginPath();c.ellipse(s.x+2,s.y+1,15,5.5,0,0,TAU);c.fill();}
  for(const s of susler)G.ciz(c,'sus_'+B.ad+'_'+s.i,s.x,s.y,0.92,{aynala:s.yon});
  /* kenar: yanlar ve alt, içe düşen gölgeyle */
  c.save();c.beginPath();c.rect(-40,-40,W+80,H+80);
  const r=18;c.moveTo(L+r,A);c.arcTo(L,A,L,T,r);c.lineTo(L,T);c.lineTo(R,T);c.arcTo(R,A,L,A,r);c.closePath();
  c.shadowColor='rgba(12,14,40,0.6)';c.shadowBlur=16*DPR;c.shadowOffsetY=2*DPR;c.fillStyle=B.kenar;c.fill('evenodd');c.restore();
  c.save();c.strokeStyle='rgba(255,255,255,0.28)';c.lineWidth=2;c.beginPath();c.moveTo(L-1,T);c.lineTo(L-1,A-r);c.arcTo(L-1,A+1,R,A+1,r);c.lineTo(R-r,A+1);c.arcTo(R+1,A+1,R+1,T,r);c.lineTo(R+1,T);c.stroke();c.restore();
  /* arka duvar, dibinde gölge, üstünde meşaleler */
  const g=c.createLinearGradient(0,T-4,0,T+34);g.addColorStop(0,'rgba(12,14,40,0.45)');g.addColorStop(1,'rgba(12,14,40,0)');c.fillStyle=g;c.fillRect(0,T-4,W,38);
  c.fillStyle=B.kenar;c.fillRect(0,0,W,T-60);
  if(sur)for(let x=x0;x<W;x+=480)c.drawImage(sur,x,T-92,480.5,106);
  const ara=250, adet=Math.max(1,Math.floor((W-120)/ara));
  for(let i=0;i<adet;i++){
    const x=W/2+(i-(adet-1)/2)*ara, y=T-34, h=c.createRadialGradient(x,y-14,4,x,y-6,96);
    h.addColorStop(0,B.isik+'0.42)');h.addColorStop(1,B.isik+'0)');c.fillStyle=h;c.fillRect(x-100,y-110,200,220);
    G.ciz(c,'lamba_'+B.ad,x,y,1);
  }
  const v=c.createRadialGradient(W/2,H*0.52,Math.min(W,H)*0.45,W/2,H*0.52,Math.max(W,H)*0.72);v.addColorStop(0,'rgba(12,14,40,0)');v.addColorStop(1,'rgba(12,14,40,0.18)');c.fillStyle=v;c.fillRect(0,0,W,H);
}

function render(){
  if(!isCombat())return; /* üs ekranları tuvali örter */
  if(odaKirli||odaNo!==bolgeNo())odaCiz();
  let sx=0,sy=0;const sars=AZ_HAREKET.matches?0:Math.min(7,shake*0.5);if(sars>0.3){sx=rand(-sars,sars);sy=rand(-sars,sars);}
  ctx.fillStyle=BIOMES[odaNo].kenar;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(sx,sy);
  ctx.drawImage(odaCv,0,0,W,H);
  drawSlowZones();drawAura();drawGems();
  /* derinlik sırası: duvarın arkasındaki yaratık duvarın arkasında kalır */
  const S=[];
  for(const w of walls)S.push([w.y+w.h/2,drawDuvar,w]);
  for(const h of hazards)if(!h.dead)S.push([h.y,drawFici,h]);
  for(const e of enemies)S.push([e.y,drawYaratik,e]);
  if(player&&state!==ST.GAMEOVER)S.push([player.y,drawPlayer,player]);
  S.sort((a,b)=>a[0]-b[0]);
  for(const s of S)s[1](s[2]);
  for(const e of enemies)drawCanCubugu(e);
  drawOrbs();drawFusionFx();drawBolts();drawPProj();drawEProj();drawUcanlar();drawNovas();drawPNovas();drawTozlar();drawParticles();drawDmg();
  ctx.restore();
  drawJoystick();drawUyari();
}
function golge(x,y,r,alfa){ctx.fillStyle='rgba(12,14,40,'+(alfa||0.28)+')';ctx.beginPath();ctx.ellipse(x,y,r,r*0.42,0,0,TAU);ctx.fill();}
function yerHalka(x,y,r,renk,alfa,kalin){ctx.save();ctx.globalAlpha=alfa;ctx.strokeStyle=renk;ctx.lineWidth=kalin||3;ctx.beginPath();ctx.ellipse(x,y,r,r*0.5,0,0,TAU);ctx.stroke();ctx.restore();}
function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();if(r<=0)return;ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function yildizYolu(x,y,r,don){ctx.beginPath();for(let i=0;i<10;i++){const q=i%2?r*0.48:r,a=don+i*Math.PI/5-Math.PI/2;ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}ctx.closePath();}
function yedekTop(x,y,r,renk){ctx.fillStyle=renk;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();} /* resim inmediyse */

function drawDuvar(w){if(!G.ciz(ctx,'duvar_'+BIOMES[odaNo].ad+'_'+w.i,w.x+w.w/2,w.y+w.h/2,1)){ctx.fillStyle=BIOMES[odaNo].kenar;rr(w.x,w.y,w.w,w.h,8);ctx.fill();}}
function drawFici(h){golge(h.x,h.y+9,16);if(!G.ciz(ctx,'fici',h.x,h.y+11,0.95+Math.sin(runTime*4+h.x)*0.015))yedekTop(h.x,h.y,h.r,'#a9632f');}

/* ---- yaratıklar ---- */
function yaratikParca(e){return e.type==='boss'?BUYUK[e.bossKind]:YARATIK[e.type].ad;}
function yaratikOlcek(e){return e.type==='boss'?BUYUK_K*e.r/BUYUK_R:YARATIK[e.type].k*e.r/YARATIK[e.type].r;}
function drawYaratik(e){
  const boss=e.type==='boss', Y=boss?null:YARATIK[e.type], ad=yaratikParca(e);
  const ay=e.y+e.r*AYAK, uc=Y&&Y.uc?Y.uc+Math.sin(e.anim*4)*3:0;
  const kare=Math.floor(e.anim*(boss?8:e.moving===false?4:Y.hiz))%6;
  golge(e.x,ay-1,e.r*(uc?0.9:boss?1.15:1.12),uc?0.22:0.34);
  if(e.cast>0)drawCagri(e,ay);
  if(e.affix)yerHalka(e.x,ay-1,e.r*1.45,e.affixCol||'#fff',0.6+0.3*Math.sin(runTime*5),3.5);
  if(boss&&e.enraged)yerHalka(e.x,ay-1,e.r*1.4+Math.sin(runTime*8)*3,'#ff9a3c',0.8,4);
  if(e.marked>0)yerHalka(e.x,ay-1,e.r*1.25,'#ff6ac1',0.8,3);
  if(e.healPulse>0)yerHalka(e.x,ay-1,e.r+(1-e.healPulse/0.5)*130,'#7dffa8',e.healPulse*1.5,4);
  const p=ad+(!boss&&e.arka?'_arka_':'_on_')+kare, k=yaratikOlcek(e)*(e.born>0?1-e.born/0.35*0.65:1), a={aynala:e.face<0};
  if(e.flash>0){const t=e.flash/0.12;a.ex=1+0.12*t;a.ey=1-0.10*t;}
  else if(e.lunging>0||e.charging>0){a.ex=1.12;a.ey=0.94;}
  if(!G.ciz(ctx,p,e.x,ay-uc,k,a)){yedekTop(e.x,e.y,e.r,e.color);return;}
  if(e.flash>0){ctx.save();ctx.globalCompositeOperation='lighter';a.alfa=0.5;G.ciz(ctx,p,e.x,ay-uc,k,a);ctx.restore();}
}
/* yaratığın çiziminin tepesi: can çubuğu ve sayılar yüzü kapatmasın */
function basY(e){const o=G.olcu(yaratikParca(e)+'_on_0'),Y=YARATIK[e.type];return e.y+e.r*AYAK-(Y&&Y.uc||0)+(o?o.y:-50)*yaratikOlcek(e);}
function drawCanCubugu(e){
  if(!(e.type==='tank'||e.type==='boss'||e.type==='healer'||e.affix)||e.hp>=e.maxHp)return;
  const boss=e.type==='boss', g=boss?104:e.type==='tank'?52:38, h=boss?10:7, o=clamp(e.hp/e.maxHp,0,1);
  const y=basY(e)-h-6;
  ctx.fillStyle='rgba(20,22,48,0.75)';rr(e.x-g/2-2,y-2,g+4,h+4,(h+4)/2);ctx.fill();
  ctx.fillStyle=boss?'#ffb02e':'#ff6b7d';if(o>0.02){rr(e.x-g/2,y,g*o,h,h/2);ctx.fill();}
  ctx.fillStyle='rgba(255,255,255,0.35)';if(o>0.06){rr(e.x-g/2+2,y+1.5,g*o-4,h*0.3,2);ctx.fill();}
}
function drawCagri(e,ay){ /* baykuşun çağırma halkası */
  const p=clamp(1-e.cast/0.6,0,1);for(let r=0;r<2;r++)yerHalka(e.x,ay,e.r*0.8+(p+r*0.22)*e.r*2.4,'#d7a8ff',(1-p)*0.8,4);
}
/* yenilen yaratık ezilmez: gülümseyip yıldızlarla uçar gider */
function ucur(e){const boss=e.type==='boss';ucanlar.push({p:yaratikParca(e)+'_mutlu',x:e.x,y:e.y+e.r*AYAK,k:yaratikOlcek(e),yon:e.face<0,t:0,sure:boss?1.5:0.8,don:rand(-0.35,0.35)});if(ucanlar.length>40)ucanlar.shift();}
function drawUcanlar(){for(const u of ucanlar){const t=u.t/u.sure, c=1-(1-t)*(1-t);G.ciz(ctx,u.p,u.x,u.y-c*(u.sure>1?120:74),u.k*(1+0.12*Math.sin(Math.min(1,t*3)*Math.PI)-0.25*t),{aynala:u.yon,don:u.don*c,alfa:clamp((1-t)*2.6,0,1)});}}

/* ---- Zıp ---- */
function yonNo(a){return Math.round(Math.acos(clamp(Math.sin(a),-1,1))/(Math.PI/4));} /* 0 bize doğru … 2 yan … 4 öteye */
function drawPlayer(p){
  const yuru=inputDir.mag>0.2&&state===ST.PLAYING, hedef=!yuru&&enemies.length?nearestEnemy():null;
  if(hedef&&p.shootFx<=0)aimAngle=Math.atan2(hedef.y-p.y,hedef.x-p.x);
  const aci=yuru?lastMoveAng:aimAngle, no=yonNo(aci), ay=p.y+p.r*AYAK;
  let kare;
  if(yuru)kare='yuru_'+Math.floor(p.anim*12)%6;
  else if(p.shootFx>0)kare='at_'+(p.shootFx>0.08?0:1);
  else if(hedef)kare='ger_'+Math.min(2,Math.floor(clamp(p.fireTimer/p.fireInterval,0,0.999)*3));
  else kare='dur_'+Math.floor(p.anim*5)%4;
  golge(p.x,ay-1,17,0.36);yerHalka(p.x,ay-1,22,'#ffffff',0.9,3);
  if(p.meleeFx>0){ /* kuyruk vuruşu */
    const t=1-p.meleeFx/0.22, R=p.meleeRange*(p.whirlwind?1.8:1)*lerp(0.7,1.05,t);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(aci+t*5);ctx.globalAlpha=(1-t)*0.85;ctx.lineCap='round';
    for(const [d,g,renk] of [[0,15,'#ff8f3c'],[0,6,'#fff3d6']]){ctx.strokeStyle=renk;ctx.lineWidth=g*(1-t*0.5);ctx.beginPath();ctx.arc(0,0,R,d,d+3.6);ctx.stroke();}
    ctx.restore();
  }
  const a={aynala:no>0&&no<4&&Math.cos(aci)<0}, vurul=p.hitFlash>0;
  if(p.invuln>0&&!vurul&&Math.floor(runTime*12)%2===0)a.alfa=0.55;
  const ad='zip_'+no+'_'+kare;
  if(!G.ciz(ctx,ad,p.x,ay,ZIP_K,a)){yedekTop(p.x,p.y,p.r,'#ff8a3a');return;}
  if(vurul){ctx.save();ctx.globalCompositeOperation='lighter';a.alfa=0.5;G.ciz(ctx,ad,p.x,ay,ZIP_K,a);ctx.restore();}
}

/* ---- oklar, toplar, toplananlar ---- */
const topKasa={};
function topResmi(renk){ /* yaratıkların attığı top: beyaz çerçeveli, her zeminde seçilir */
  if(topKasa[renk])return topKasa[renk];
  const c=document.createElement('canvas'), q=c.getContext('2d');c.width=c.height=64;
  q.fillStyle='rgba(20,22,48,0.45)';q.beginPath();q.arc(32,34,28,0,TAU);q.fill();
  q.fillStyle='#fff';q.beginPath();q.arc(32,32,27,0,TAU);q.fill();
  q.fillStyle=renk;q.beginPath();q.arc(32,32,22,0,TAU);q.fill();
  const g=q.createRadialGradient(25,23,2,32,34,24);g.addColorStop(0,'rgba(255,255,255,0.85)');g.addColorStop(0.35,'rgba(255,255,255,0.12)');g.addColorStop(1,'rgba(30,10,60,0.22)');
  q.fillStyle=g;q.beginPath();q.arc(32,32,22,0,TAU);q.fill();
  return topKasa[renk]=c;
}
function drawEProj(){for(const pr of eProj){const b=pr.r*3;ctx.drawImage(topResmi(pr.color),pr.x-b/2,pr.y-b/2,b,b);}}
function drawPProj(){
  ctx.save();ctx.lineCap='round';
  for(const pr of pProj){
    const k=(pr.wave?1.25:0.9)*pr.r/(pr.wave?9.6:6), alfa=pr.alpha||1, renk=pr.wave?'#9beaff':pr.homing?'#3fa9f0':pr.col||'#ff9d3b', c=Math.cos(pr.ang), s=Math.sin(pr.ang), b=22*k;
    ctx.globalAlpha=alfa*0.5;ctx.strokeStyle=renk;
    for(const [u,g] of [[2.4,3],[1.7,5.5]]){ctx.lineWidth=g*k*(pr.wave?2.2:1);ctx.beginPath();ctx.moveTo(pr.x-c*b*0.8,pr.y-s*b*0.8);ctx.lineTo(pr.x-c*b*u,pr.y-s*b*u);ctx.stroke();}
    ctx.globalAlpha=1;
    if(!G.ciz(ctx,'ok',pr.x,pr.y,k,{don:pr.ang,alfa}))yedekTop(pr.x,pr.y,pr.r,'#ffe08a');
  }
  ctx.restore();
}
function drawGems(){for(const g of gems){const y=g.y-3-Math.abs(Math.sin(g.pulse*0.7))*4;golge(g.x,g.y+7,6,0.22);if(!G.ciz(ctx,g.heal?'can':'cevher',g.x,y,(g.heal?0.9:0.72)*g.r/(g.heal?6:5)))yedekTop(g.x,y,g.r,g.heal?'#ff5d7a':'#7af0ff');}}
function drawOrbs(){
  const p=player;if(!p)return;
  if(p.orbs)for(let i=0;i<p.orbs;i++){const a=p.orbAng+i*(TAU/p.orbs),x=p.x+Math.cos(a)*(p.r+34),y=p.y+Math.sin(a)*(p.r+34);ctx.drawImage(topResmi('#38b6ff'),x-14,y-14,28,28);}
  if(p.saws)for(let i=0;i<p.saws;i++){const a=(p.sawAng||0)+i*(TAU/p.saws);ctx.save();ctx.translate(p.x+Math.cos(a)*(p.r+58),p.y+Math.sin(a)*(p.r+58));ctx.rotate(a*2.4);if(yildizResmi.naturalWidth)ctx.drawImage(yildizResmi,-18,-18,36,36);ctx.restore();}
}

/* ---- efektler ---- */
function drawAura(){
  const p=player;if(!p||!p.aura)return;const R=p._auraR||(p.r+30),n=0.5+Math.sin(runTime*5)*0.5, g=ctx.createRadialGradient(p.x,p.y,R*0.35,p.x,p.y,R);
  g.addColorStop(0,'rgba(255,190,90,0)');g.addColorStop(0.75,'rgba(255,170,70,'+(0.20+0.06*n)+')');g.addColorStop(1,'rgba(255,130,50,'+(0.36+0.1*n)+')');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,R,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(255,226,150,'+(0.6+0.3*n)+')';ctx.lineWidth=3;ctx.setLineDash([10,9]);ctx.lineDashOffset=-runTime*30;ctx.beginPath();ctx.arc(p.x,p.y,R,0,TAU);ctx.stroke();ctx.setLineDash([]);
}
function drawFusionFx(){ /* coşku halkası + kalkan + kasırga */
  const p=player;if(!p)return;
  if(p.frenzyOn&&p.frenzy>0.05){ctx.save();ctx.globalAlpha=0.35+0.45*p.frenzy;ctx.strokeStyle='#ffb02e';ctx.lineWidth=2+3*p.frenzy;ctx.beginPath();ctx.arc(p.x,p.y-8,p.r+16+6*p.frenzy,0,TAU);ctx.stroke();ctx.restore();}
  if(p.shieldMax>0&&p.shield>0){ctx.save();const o=p.shield/p.shieldMax,R=p.r+20,y=p.y-10,g=ctx.createRadialGradient(p.x-R*0.3,y-R*0.4,2,p.x,y,R);g.addColorStop(0,'rgba(255,255,255,0.55)');g.addColorStop(0.5,'rgba(150,215,255,0.12)');g.addColorStop(1,'rgba(120,200,255,0.45)');ctx.globalAlpha=0.35+0.6*o;ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,y,R,0,TAU);ctx.fill();ctx.strokeStyle='#e6f7ff';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();}
  if(p.tornado&&p._tornadoX!=null){ctx.save();ctx.translate(p._tornadoX,p._tornadoY+16);golge(0,0,22,0.22);ctx.lineCap='round';for(let k=0;k<5;k++){const R=9+k*7,y=-k*11,a=p.tornadoAng*4+k*0.9;ctx.globalAlpha=0.85-k*0.08;ctx.strokeStyle=k%2?'#ffffff':'#a9e4ff';ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(Math.sin(a)*3,y,R,R*0.32,0,a%TAU,a%TAU+4.6);ctx.stroke();}ctx.restore();}
}
function drawBolts(){
  if(!bolts.length)return;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const b of bolts){
    const n=6,dx=(b.x2-b.x1)/n,dy=(b.y2-b.y1)/n;ctx.globalAlpha=clamp(b.life/0.18,0,1);
    ctx.beginPath();ctx.moveTo(b.x1,b.y1);for(let i=1;i<n;i++)ctx.lineTo(b.x1+dx*i+rand(-8,8),b.y1+dy*i+rand(-8,8));ctx.lineTo(b.x2,b.y2);
    ctx.strokeStyle='rgba(255,196,40,0.75)';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#fffbe0';ctx.lineWidth=3;ctx.stroke();
  }
  ctx.restore();
}
function dalgalar(L,dis,ic){for(const n of L){const a=clamp(1-n.r/n.maxR,0,1);ctx.save();ctx.globalAlpha=a*0.85;ctx.strokeStyle=dis;ctx.lineWidth=8;ctx.beginPath();ctx.arc(n.x,n.y,n.r,0,TAU);ctx.stroke();ctx.globalAlpha=a;ctx.strokeStyle=ic;ctx.lineWidth=3;ctx.beginPath();ctx.arc(n.x,n.y,Math.max(0,n.r-6),0,TAU);ctx.stroke();ctx.restore();}}
function drawNovas(){dalgalar(novas,'#ff9f4a','#fff2d0');}
function drawPNovas(){dalgalar(pNovas,'#7fdcff','#ffffff');}
function drawSlowZones(){
  for(const z of slowZones){
    const a=clamp(z.life/1.2,0,1), r=z.holy?'255,232,130':'255,150,70', g=ctx.createRadialGradient(z.x,z.y,z.r*0.15,z.x,z.y,z.r);
    g.addColorStop(0,'rgba('+r+','+a*0.55+')');g.addColorStop(0.8,'rgba('+r+','+a*0.32+')');g.addColorStop(1,'rgba('+r+',0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,TAU);ctx.fill();
    ctx.save();ctx.globalAlpha=a*0.8;ctx.fillStyle='#fff6cf';for(let i=0;i<5;i++){const q=i*TAU/5+runTime*0.8;yildizYolu(z.x+Math.cos(q)*z.r*0.62,z.y+Math.sin(q)*z.r*0.62,3.5,q);ctx.fill();}ctx.restore();
  }
}
function drawTozlar(){ctx.fillStyle=BIOMES[odaNo].toz;for(const m of embers){ctx.globalAlpha=(m.life/m.max)*m.a;ctx.beginPath();ctx.arc(m.x,m.y,m.r*1.4,0,TAU);ctx.fill();}ctx.globalAlpha=1;}
function drawParticles(){for(const pt of parts){const a=clamp(pt.life/pt.max,0,1);ctx.globalAlpha=Math.min(1,a*1.6);ctx.fillStyle=pt.color;if(pt.yildiz)yildizYolu(pt.x,pt.y,pt.size*(0.5+a*0.7),pt.x*0.05);else{ctx.beginPath();ctx.arc(pt.x,pt.y,pt.size*a+0.5,0,TAU);}ctx.fill();}ctx.globalAlpha=1;}
function drawDmg(){ctx.save();ctx.textAlign='center';ctx.lineJoin='round';ctx.font="900 17px 'Nunito', system-ui, sans-serif";ctx.strokeStyle='rgba(20,22,48,0.85)';ctx.lineWidth=4;for(const dn of dmgs){ctx.globalAlpha=clamp(dn.life/0.4,0,1);ctx.save();ctx.translate(dn.x,dn.y);ctx.scale(dn.scale,dn.scale);ctx.strokeText(dn.val,0,0);ctx.fillStyle=dn.color;ctx.fillText(dn.val,0,0);ctx.restore();}ctx.restore();}
function drawJoystick(){if(!moveJoy.active)return;ctx.save();ctx.fillStyle='rgba(255,255,255,.14)';ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(moveJoy.bx,moveJoy.by,58,0,TAU);ctx.fill();ctx.stroke();const dx=moveJoy.cx-moveJoy.bx,dy=moveJoy.cy-moveJoy.by,d=Math.min(Math.hypot(dx,dy),58),a=Math.atan2(dy,dx),kx=moveJoy.bx+Math.cos(a)*d,ky=moveJoy.by+Math.sin(a)*d;ctx.fillStyle='rgba(255,154,74,.92)';ctx.beginPath();ctx.arc(kx,ky,25,0,TAU);ctx.fill();ctx.strokeStyle='#fff';ctx.stroke();ctx.restore();}
function drawUyari(){ /* kısa beyaz parlama; can azalınca pembe kenar */
  if(flashV>0.02&&!AZ_HAREKET.matches){ctx.fillStyle='rgba(255,255,255,'+Math.min(0.22,flashV*0.4)+')';ctx.fillRect(0,0,W,H);}
  if(player&&state!==ST.GAMEOVER&&player.hp/player.maxHp<0.3){const r=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.35,W/2,H/2,Math.max(W,H)*0.7);r.addColorStop(0,'rgba(255,110,140,0)');r.addColorStop(1,'rgba(255,110,140,'+(0.30+Math.sin(runTime*4)*0.10)+')');ctx.fillStyle=r;ctx.fillRect(0,0,W,H);}
}

/* ============================ HUD ============================ */
function updateHUD(){
  const p=player;if(!p)return;
  $('hpFill').style.transform='scaleX('+clamp(p.hp/p.maxHp,0,1)+')';$('hpTxt').textContent=Math.ceil(p.hp);
  $('xpFill').style.transform='scaleX('+clamp(p.xp/p.xpToNext,0,1)+')';$('lvlbadge').textContent='Seviye '+p.level;
  $('goldNum').textContent=fmt(runGold);
  const m=Math.floor(runTime/60),s=Math.floor(runTime%60);$('timeNum').textContent=m+':'+(s<10?'0':'')+s;
  const satir=[];
  if(mode==='endless'){$('waveLbl').textContent='Dalga';$('waveNum').textContent=wave;}
  else{
    $('waveLbl').textContent='Bölüm';$('waveNum').textContent=(Math.floor(stageIndex/5)+1)+'-'+(stageIndex%5+1);
    satir.push((bossStage?'Büyük yaratık odası, ':'')+'Yaratık '+Math.min(spawnedCount,spawnBudget)+'/'+spawnBudget);
  }
  satir.push('Beceri '+(p.picks?Object.keys(p.picks).filter(isActiveId).length:0)+'/'+MAX_SKILL_SLOTS);
  if(enraged)satir.push('Hızlandılar x'+enrageStacks);
  if(p.berserkActive>0)satir.push('Süper atış '+p.berserkActive.toFixed(1)+' sn');
  else if(p.berserk>0)satir.push('Süper atış %'+Math.round(p.berserk));
  const el=$('stageLabel');el.textContent=satir.join('  •  ');
  el.classList.toggle('hizli',enraged||p.berserkActive>0);
}

/* ============================ UPGRADES (in-run) ============================ */
/* tag: Saldırı/Yön/Ok/Dayanıklılık = normal · İkili = 2 etki · Risk = ödünleşme · Sinerji = önceki seçime göre açılır · cap = maks seçilme sayısı */
function addFront(p){p.front=Math.min(2,p.front+1);}
const UPGRADES=[
  // --- temel ---
  {id:'dmg',name:'Kuvvetli Kol',icon:'dumbbell',tag:'Atış',c:'#ff9f43',g:'rgba(255,159,67,.3)',cap:5,desc:'Güç +%22',apply:p=>p.dmg*=1.22},
  {id:'as',name:'Çeviklik',icon:'zap',tag:'Atış',c:'#ffd166',g:'rgba(255,209,102,.3)',cap:5,desc:'Atış hızı +%20',apply:p=>p.fireInterval*=0.83},
  {id:'multi',name:'Çoklu Ok',icon:'chevrons-up',tag:'Atış',c:'#ffe08a',g:'rgba(255,224,138,.3)',cap:1,req:p=>p.front<2,desc:'Önüne +1 ok (en çok 2)',apply:p=>addFront(p)},
  {id:'crit',name:'Keskin Nişan',icon:'crosshair',tag:'Atış',c:'#ffd166',g:'rgba(255,209,102,.3)',cap:4,desc:'Kritik şans +%8',apply:p=>p.crit=Math.min(0.85,p.crit+0.08)},
  /* Spec #5 "Mutually Exclusive Vectors": side/diag/rear birbirini dışlar — bir tane seçince
     diğerleri rollUpgrades listesinden düşer. Tek build kimliği zorlanır. */
  {id:'side',name:'Yan Oklar',icon:'arrow-left-right',tag:'Yön',c:'#7af0ff',g:'rgba(122,240,255,.3)',desc:'İki yanına da ok atar',once:true,exclusive:'arrowDir',apply:p=>p.side=true},
  {id:'diag',name:'Çapraz Ok',icon:'split',tag:'Yön',c:'#7af0ff',g:'rgba(122,240,255,.3)',desc:'İki çapraz ok atar',once:true,exclusive:'arrowDir',apply:p=>p.diag=true},
  {id:'rear',name:'Arka Ok',icon:'arrow-down',tag:'Yön',c:'#7af0ff',g:'rgba(122,240,255,.3)',desc:'Arkana da 1 ok atar',once:true,exclusive:'arrowDir',apply:p=>p.rear=true},
  {id:'pierce',name:'Durmayan Ok',icon:'target',tag:'Ok',c:'#b06bff',g:'rgba(176,107,255,.3)',cap:4,desc:'Ok durmadan +1 yaratığa daha gider',apply:p=>p.pierce++},
  {id:'bounce',name:'Zincir Atış',icon:'link',tag:'Ok',c:'#b06bff',g:'rgba(176,107,255,.3)',cap:4,exclusive:'arrowBounce',desc:'Ok +1 yaratığa daha sıçrar',apply:p=>p.chainBounce++},
  {id:'ricochet',name:'Duvar Sektirici',icon:'corner-up-right',tag:'Ok',c:'#9beaff',g:'rgba(155,234,255,.3)',cap:3,exclusive:'arrowBounce',desc:'Ok +1 duvardan seker ve Güç +%10',apply:p=>{p.wallBounce++;p.dmg*=1.10;}},
  {id:'big',name:'Ağır Ok',icon:'weight',tag:'Ok',c:'#ff5ccd',g:'rgba(255,92,205,.3)',cap:3,desc:'Güç +%12, oklar büyür ve yaratığı geri iter',apply:p=>{p.dmg*=1.12;p.arrowSize*=1.12;p.knockback=(p.knockback||0)+12;}},
  {id:'spd',name:'Hızlı Ok',icon:'wind',tag:'Ok',c:'#ff5ccd',g:'rgba(255,92,205,.3)',cap:3,desc:'Ok hızı +%26, oklar biraz büyür',apply:p=>{p.arrowSpeed*=1.26;p.arrowSize*=1.05;}},
  {id:'hp',name:'Can Kalkanı',icon:'shield-plus',tag:'Dayanıklılık',c:'#4fe3ff',g:'rgba(79,227,255,.3)',cap:5,desc:'En çok can +30, hemen dolar',apply:p=>{p.maxHp+=30;p.hp+=30;}},
  {id:'heal',name:'Şifa',icon:'heart',tag:'Dayanıklılık',c:'#5dff8f',g:'rgba(93,255,143,.3)',cap:99,desc:'Canının yarısı dolar',apply:p=>p.hp=Math.min(p.maxHp,p.hp+p.maxHp*0.5)},
  {id:'move',name:'Atik Adım',icon:'footprints',tag:'Dayanıklılık',c:'#5dff8f',g:'rgba(93,255,143,.3)',cap:4,desc:'Hareket hızı +%12',apply:p=>p.moveSpeed*=1.12},
  // --- savunma (pasif, slotsuz) — tür standardı: zırh/sıçrama/yenilenme ---
  {id:'armor',name:'Zırh',icon:'shield',tag:'Dayanıklılık',c:'#9ad0ff',g:'rgba(154,208,255,.3)',cap:5,desc:'Savunma +%5',apply:p=>p.def=Math.min(0.85,p.def+0.05)},
  {id:'dodge',name:'Sıçrama',icon:'feather',tag:'Dayanıklılık',c:'#9beaff',g:'rgba(155,234,255,.3)',cap:4,desc:'%6 olasılıkla topların arasından sıyrılır',apply:p=>p.dodge=Math.min(0.40,(p.dodge||0)+0.06)},
  {id:'regen',name:'Yenilenme',icon:'heart-pulse',tag:'Dayanıklılık',c:'#5dff8f',g:'rgba(93,255,143,.3)',cap:4,desc:'Saniyede +1,2 can',apply:p=>p.regen=(p.regen||0)+1.2},
  /* lifekill (Can Çalan) KALDIRILDI — can çalma mekaniği tamamen çıkarıldı; iyileşme artık can küresinden.
     Bağımlı 'vampire' (req healOnKill>0) ve 'fz_vamp_shadow' (need lifekill) otomatik devre dışı. */
  {id:'magnet',name:'Cevher Mıknatısı',icon:'magnet',tag:'Beceri',c:'#9ad0ff',g:'rgba(154,208,255,.4)',cap:3,desc:'Cevherleri daha uzaktan çeker',apply:p=>p.magnetR+=95},
  {id:'palausta',name:'Kuyruk Ustası',icon:'paw-print',tag:'Yakın',c:'#ff9f43',g:'rgba(255,159,67,.3)',cap:3,desc:'Kuyruk vuruşu +%50 güçlenir, daha uzağa yetişir',apply:p=>{p.meleeMul+=0.5;p.meleeRange+=12;}},
  {id:'hizlipala',name:'Çevik Kuyruk',icon:'rotate-cw',tag:'Yakın',c:'#ffd166',g:'rgba(255,209,102,.3)',cap:3,desc:'Kuyruk vuruşu %30 daha sık',apply:p=>p.meleeInterval*=0.7},
  {id:'orb',name:'Döner Top',icon:'water-balloon',tag:'Beceri',c:'#4fe3ff',g:'rgba(79,227,255,.4)',cap:3,desc:'Etrafında dönen bir top ekler',apply:p=>p.orbs++},
  {id:'light',name:'Zincir Yıldırım',icon:'cloud-lightning',tag:'Beceri',c:'#7ad0ff',g:'rgba(122,208,255,.4)',cap:3,desc:'Ara sıra yıldırım çakar, yakındakilere sıçrar',apply:p=>p.lightning++},
  {id:'aura',name:'Sıcak Halka',icon:'flame',tag:'Beceri',c:'#ff7a3a',g:'rgba(255,122,58,.4)',cap:3,desc:'Çevrendeki yaratıkları sürekli zayıflatır',apply:p=>p.aura++},
  {id:'saw',name:'Yıldız Halkası',icon:'star',tag:'Beceri',c:'#9beaff',g:'rgba(155,234,255,.4)',cap:3,desc:'Etrafında geniş ve güçlü bir yıldız döner',apply:p=>p.saws++},
  {id:'homing',name:'Takipçi Ok',icon:'navigation',tag:'Beceri',c:'#7ad0ff',g:'rgba(122,208,255,.4)',cap:3,desc:'Ara sıra hedefini kendi bulan ok fırlatır',apply:p=>p.homing++},
  {id:'holy',name:'Işıltılı Zemin',icon:'sparkles',tag:'Beceri',c:'#ffe08a',g:'rgba(255,224,138,.4)',cap:3,desc:'Ara sıra bulunduğun yerde ışıltılı bir alan açılır',apply:p=>p.holy++},
  // --- İkili (2 etki birden) ---
  {id:'cengaver',name:'Cengaver',icon:'award',tag:'İkili',c:'#ff7a43',g:'rgba(255,122,67,.35)',cap:3,desc:'Güç +%18 ve Atış hızı +%12',apply:p=>{p.dmg*=1.18;p.fireInterval*=0.88;}},
  {id:'izci',name:'İzci',icon:'binoculars',tag:'İkili',c:'#ffd166',g:'rgba(255,209,102,.35)',cap:2,desc:'+1 ok (en çok 2) ve Güç +%10 (ok doluysa +%16)',apply:p=>{const capd=p.front>=2;addFront(p);p.dmg*=capd?1.16:1.10;}},
  {id:'zirhli',name:'Zırhlı',icon:'shield-check',tag:'İkili',c:'#4fe3ff',g:'rgba(79,227,255,.35)',cap:3,desc:'En çok can +25 ve Hareket +%8',apply:p=>{p.maxHp+=25;p.hp+=25;p.moveSpeed*=1.08;}},
  {id:'nisanci',name:'Nişancı',icon:'eye',tag:'İkili',c:'#ffe08a',g:'rgba(255,224,138,.35)',cap:3,desc:'Kritik şans +%7 ve Kritik güç +%25',apply:p=>{p.crit=Math.min(0.85,p.crit+0.07);p.critDmg+=0.25;}},
  // --- Risk (ödünleşme) ---
  {id:'glass',name:'Cam Küre',icon:'snow-globe',tag:'Risk',c:'#ff5ccd',g:'rgba(255,92,205,.35)',cap:1,desc:'Güç +%30 ama en çok can -%20',apply:p=>{p.dmg*=1.30;p.maxHp=Math.round(p.maxHp*0.8);p.hp=Math.min(p.hp,p.maxHp);}},
  {id:'titan',name:'Koca Dağ',icon:'mountain',tag:'Risk',c:'#9aa0b5',g:'rgba(154,160,181,.35)',cap:1,desc:'En çok can +%55 ama Güç -%12',apply:p=>{const add=Math.round(p.maxHp*0.55);p.maxHp+=add;p.hp+=add;p.dmg*=0.88;}},
  // --- Sinerji (önceki seçime göre açılır) ---
  {id:'piercemaster',name:'Durmayan Ok Ustası',icon:'badge-check',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Ok +1 yaratığa daha gider ve Güç +%10',req:p=>p.pierce>0,apply:p=>{p.pierce++;p.dmg*=1.10;}},
  {id:'bouncemaster',name:'Zincir Ustası',icon:'link-2',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Sıçrama +1 ve Atış hızı +%12',req:p=>p.chainBounce>0,apply:p=>{p.chainBounce++;p.fireInterval*=0.88;}},
  {id:'rain',name:'Ok Yağmuru',icon:'cloud-rain',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Ok +1 yaratığa daha gider ve +1 kez sıçrar',req:p=>p.front>=2,apply:p=>{p.pierce++;p.chainBounce++;}},
  {id:'deadly',name:'Süper İsabet',icon:'north-star',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Kritik güç +%50',req:p=>p.crit>=0.2,apply:p=>{p.critDmg+=0.5;}},
  /* 'vampire' KALDIRILDI — can-çalma (healOnKill) mekaniği yok; req asla sağlanmıyordu (ölü yetenek). */
  {id:'siege',name:'Çok Yönlü Usta',icon:'compass',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Güç +%18 (yan, çapraz ve arka oklar da)',req:p=>p.side||p.diag||p.rear,apply:p=>{p.dmg*=1.18;}},
  {id:'storm',name:'Ok Fırtınası',icon:'tornado',tag:'Sinerji',c:'#f5c451',g:'rgba(245,196,81,.4)',cap:2,desc:'Atış hızı +%18 ve Kritik şans +%5',req:p=>p.fireInterval<0.36,apply:p=>{p.fireInterval*=0.82;p.crit=Math.min(0.85,p.crit+0.05);}},
  // --- YENİ pasifler (slotsuz) ---
  {id:'hazavci',name:'Hazine Avcısı',icon:'coins',tag:'Beceri',c:'#ffd700',g:'rgba(255,215,0,.35)',cap:3,desc:'Altın +%25 ve Tecrübe +%15',apply:p=>{p.goldBonus+=0.25;p.xpBonus+=0.15;}},
  {id:'sonnefes',name:'Son Gayret',icon:'battery-low',tag:'Risk',c:'#ff4d6d',g:'rgba(255,77,109,.35)',cap:2,desc:'Canın azken (%35 altı) Güç +%25',apply:p=>{p.lastStand=(p.lastStand||1)+0.25;}},
];
/* ============================ BİRLEŞİMLER (FUSIONS) ============================ */
/* İki uyumlu beceri maks seviyeye gelince açılır; oyuncu hangi tarafın daha çok artacağını seçer */
/* FÜZYON 2.0 — her füzyonun 2 varyantı da AYRI bir YENİ MEKANİK (artık "+aynı stat" yok).
   Varyant apply'ları p.<bayrak> set eder; mekanik motor hook'larında işler (hepsi koşu başı kapalı). */
const FUSIONS=[
  {id:'fz_berserk',need:['dmg','as'],icon:'party-popper',name:'Coşku',variants:[
    {label:'Coşku Seli',desc:'İsabet ettikçe coşku dolar: atış hızı +%30, güç +%20 (ara verince düşer)',apply:p=>{p.frenzyOn=true;}},
    {label:'Üçlü Atış',desc:'Her 4. atışta öne 3 hızlı ok birden gider',apply:p=>{p.salvoOn=true;}}]},
  {id:'fz_marks',need:['crit','pierce'],icon:'stamp',name:'Nişan Ustası',variants:[
    {label:'Yıldız Patlaması',desc:'Kritik isabet yıldız gibi açılır, ok durmadan devam eder',apply:p=>{p.critDetonate=true;p.crit=Math.min(0.85,p.crit+0.05);}},
    {label:'Renkli Damga',desc:'Kritik isabet yaratığı damgalar: damgalı +%35 etkilenir, giderken yıldız saçar',apply:p=>{p.markOn=true;p.critDmg+=0.2;}}]},
  {id:'fz_bastion',need:['hp','move'],icon:'shield-user',name:'Muhafız',variants:[
    {label:'Koruma Kalkanı',desc:'Topları tutan kalkan; dağılınca çevreyi iter, sonra yeniden dolar',apply:p=>{p.shieldMax=80;p.shield=80;p.shieldRe=0;p.maxHp+=20;p.hp+=20;}},
    {label:'Kirpi Zırhı',desc:'Sana dokununca çevreye dalga yayılır; koşunca arkanda iz bırakırsın',apply:p=>{p.thornsOn=true;p.moveSpeed*=1.10;}}]},
  {id:'fz_arrow',need:['pierce','bounce'],icon:'shuffle',name:'Sekme Ustası',variants:[
    {label:'İkiye Bölünen Ok',desc:'Ok sekince ya da geçince 2 küçük oka bölünür',apply:p=>{p.splinterOn=true;}},
    {label:'Konfeti Oku',desc:'Ok her geçişte küçük bir konfeti patlatır',apply:p=>{p.clusterBounce=true;}}]},
  {id:'fz_melee',need:['palausta','hizlipala'],icon:'medal',name:'Kuyruk Şampiyonu',variants:[
    {label:'Kasırga',desc:'Kuyruk vuruşu dört yanı süpürür ve çevreyi iter',apply:p=>{p.whirlwind=true;p.meleeInterval*=0.85;}},
    {label:'Güm Güm',desc:'3 yaratık birden sarınca yer sallanır: hepsi geri gider ve yavaşlar',apply:p=>{p.groundSlam=true;p.meleeMul+=0.3;}}]},
  {id:'fz_elem',need:['orb','light'],icon:'atom',name:'Fırtına Topları',variants:[
    {label:'Yıldırımlı Top',desc:'Dönen toplar ara sıra yakına yıldırım yollar',apply:p=>{p.arcOrbs=true;}},
    {label:'Elektrikli İz',desc:'Toplar geçtiği yerde parlak bir iz bırakır',apply:p=>{p.stormOrb=true;}}]},
  {id:'fz_inferno',need:['aura','light'],icon:'sun',name:'Güneş Fırtınası',variants:[
    {label:'Yıldırımlı Halka',desc:'Sıcak halkaya düzenli yıldırım düşer, yaratıklar yavaşlar',apply:p=>{p.ionStorm=true;}},
    {label:'Güneş Dalgası',desc:'Sıcak halka ara sıra dışarı doğru dalga yollar',apply:p=>{p.volcanic=true;}}]},
  {id:'fz_storm_volley',need:['big','spd'],icon:'waves',name:'Fırtına',variants:[
    {label:'Büyük Dalga',desc:'Durup ok atınca güçlü bir dalga yayılır',apply:p=>{p.stormVolley=1;p.stormCharge=0;}},
    {label:'Sürekli Kasırga',desc:'Etrafında dönen kasırga yaratıkları içine çeker',apply:p=>{p.tornado=1;}}]},
  {id:'fz_incendiary',need:['rear','aura'],icon:'firecracker',name:'Sıcak Kapan',variants:[
    {label:'Sıcak Zemin',desc:'Arka oklar geniş, yavaşlatan bir alan bırakır',apply:p=>{p.incendiary=1;p.incendiaryDmg=1;}},
    {label:'Lav Fıskiyesi',desc:'Arka oklar yere değince fıskiye gibi patlar',apply:p=>{p.eruption=1;}}]},
];
function capOf(id){const u=UPGRADES.find(x=>x.id===id);return u?(u.cap||3):3;}
/* ===== EVRİM (Faz B) — cap'lenmiş bir beceriyi boss ölünce üst-forma yükselt (fusion'dan ayrı, boss-kapılı güç sıçraması) ===== */
const evolvedSet=new Set(); let pendingEvo=false;
const EVOLUTIONS=[
  {base:'orb',   name:'Yörünge Kalkanı',icon:'shield',desc:'+2 Döner Top: etrafını kalkan gibi sarar',apply:p=>{p.orbs+=2;}},
  {base:'light', name:'Gök Gürültüsü',icon:'cloud-lightning',desc:'+2 Zincir Yıldırım: daha sık ve daha uzağa',apply:p=>{p.lightning+=2;}},
  {base:'aura',  name:'Kocaman Halka',icon:'flame',desc:'+2 Sıcak Halka: çok geniş alan',apply:p=>{p.aura+=2;}},
  {base:'saw',   name:'Yıldız Çemberi',icon:'star',desc:'+2 Yıldız Halkası',apply:p=>{p.saws+=2;}},
  {base:'homing',name:'Ok Sürüsü',icon:'navigation',desc:'+2 Takipçi Ok',apply:p=>{p.homing+=2;}},
  {base:'holy',  name:'Işık Seli',icon:'sparkles',desc:'+2 Işıltılı Zemin',apply:p=>{p.holy+=2;}},
  {base:'pierce',name:'Ok Seli',icon:'target',desc:'Ok +3 yaratığa daha gider ve Güç +%25',apply:p=>{p.pierce+=3;p.dmg*=1.25;}},
  {base:'multi', name:'Üçlü Atış',icon:'chevrons-up',desc:'+1 ok ve Atış hızı +%15',apply:p=>{addFront(p);p.fireInterval*=0.85;}},
];
function availableEvos(){if(!player)return[];return EVOLUTIONS.filter(ev=>!evolvedSet.has(ev.base)&&(player.picks[ev.base]||0)>=capOf(ev.base));}
function availableFusions(){
  if(!player)return[];
  return FUSIONS.filter(f=>!owned.has(f.id)&&f.need.every(id=>!fusedAway.has(id))&&f.need.every(id=>(player.picks[id]||0)>=capOf(id)));
}
/* Spec #4 + #5: exclusive grup kilidi — bir gruptan biri seçildiyse aynı grubun
   diğer üyeleri level-up listesinden düşer. arrowBounce: chain vs ricochet,
   arrowDir: side/diag/rear birbirini dışlar (spec #5 "Mutually Exclusive Vectors"). */
function lockedExclusives(){
  const locked=new Set();
  for(const u of UPGRADES){
    if(!u.exclusive)continue;
    if((player.picks[u.id]||0)>0){
      for(const o of UPGRADES)if(o.exclusive===u.exclusive&&o.id!==u.id)locked.add(o.id);
    }
  }
  return locked;
}
/* Spec #5 hard cap: oyuncu en fazla MAX_SKILL_SLOTS farklı beceri seçebilir.
   Slot dolduğunda yalnızca mevcut seçimlerin level-up'ları görünür (tactical depth). */
const MAX_SKILL_SLOTS=5;
/* Aktif skiller (slot kaplar, füzyon düğümü/mekanik); geri kalan UPGRADES pasif (slotsuz). */
const ACTIVE_IDS=new Set(['dmg','as','multi','crit','side','diag','rear','pierce','bounce','ricochet','hp','move','palausta','hizlipala','orb','light','aura','saw','homing','holy']);
const fusedAway=new Set(); // füzyona harcanmış temel skiller — bir daha gelmez
const banished=new Set(); // bu koşuda elenen yetenekler (banish) — havuzdan çıkar
let banishLeft=0, banishMode=false;
function isActiveId(id){ return ACTIVE_IDS.has(id)||FUSIONS.some(f=>f.id===id); }
function activeSlotCount(){ return Object.keys(player.picks).filter(isActiveId).length; }
function rollUpgrades(n,kind){
  const locked=lockedExclusives();
  const slotFull=activeSlotCount()>=MAX_SKILL_SLOTS;
  // füzyon partner önceliği: sahip olunan aktiflerin füzyon eşlerini öne çıkar (kombinasyona ulaşılsın)
  const partner=new Set();
  for(const f of FUSIONS){
    if(owned.has(f.id)||f.need.some(id=>fusedAway.has(id)))continue;
    if(f.need.some(id=>(player.picks[id]||0)>0))for(const id of f.need)if(!fusedAway.has(id))partner.add(id);
  }
  const elig=UPGRADES.filter(u=>{
    if(u.once&&owned.has(u.id))return false;
    if(fusedAway.has(u.id))return false;
    if(banished.has(u.id))return false;
    if(kind==='active'&&!ACTIVE_IDS.has(u.id))return false;
    if(kind==='passive'&&ACTIVE_IDS.has(u.id))return false;
    if((player.picks[u.id]||0)>=(u.cap||3))return false;
    if(u.req&&!u.req(player))return false;
    if(locked.has(u.id))return false;
    if(slotFull&&ACTIVE_IDS.has(u.id)&&!player.picks[u.id])return false; // yeni AKTİF slot açamaz (pasifler serbest)
    return true;
  });
  const wOf=u=>(u.rare?1:4)*(partner.has(u.id)?3:1);
  const out=[];
  while(out.length<n&&elig.length){
    const total=elig.reduce((s,u)=>s+wOf(u),0);
    let r=Math.random()*total,idx=0;
    for(let i=0;i<elig.length;i++){r-=wOf(elig[i]);if(r<=0){idx=i;break;}}
    out.push(elig.splice(idx,1)[0]);
  }
  return out;
}
function cardEl(opt,onClick){
  const card=mkEl('button','card');card.type='button';
  card.style.setProperty('--cardglow',opt.g);
  const tur=opt.id?(ACTIVE_IDS.has(opt.id)?'yuva kaplar':'kalıcı'):'';
  card.innerHTML='<span class="cardIcon">'+ikHtml(opt.icon)+'</span><span class="cardTag">'+opt.tag+(tur?' · '+tur:'')+'</span><span class="cardName">'+opt.name+'</span><span class="cardDesc">'+opt.desc+'</span>';
  card.onclick=onClick;return card;
}
let rerollUsed=false;
function renderLevelCards(){
  const wrap=$('cards');while(wrap.firstChild)wrap.removeChild(wrap.firstChild);
  const fus=availableFusions();
  const addUpg=(u)=>{const c=cardEl(u,()=>pickOrBanish(u));c.dataset.upg='1';wrap.appendChild(c);};
  if(fus.length){
    const f=fus[0];
    for(const v of f.variants)wrap.appendChild(cardEl({tag:'Birleşim: '+f.name,icon:f.icon,name:v.label,desc:v.desc,c:'#ff5ccd',g:'rgba(255,92,205,.5)'},()=>chooseFusion(f,v)));
    const extra=rollUpgrades(1);if(extra.length)addUpg(extra[0]);
  }else{
    /* garanti karışım: en az 1 AKTİF + 1 PASİF (hepsi aktif olmasın) */
    const picked=[],A=rollUpgrades(1,'active'),P=rollUpgrades(1,'passive');
    if(A[0])picked.push(A[0]);if(P[0])picked.push(P[0]);
    for(const u of rollUpgrades(3)){if(picked.length>=3)break;if(picked.indexOf(u)<0)picked.push(u);}
    for(const u of picked.slice(0,3))addUpg(u);
  }
  /* Özel kart (Melek/Şeytan/Çark) — biri, düşük şansla; karar anı katar (Archero oda mantığı, level-up overlay'i tekrar kullanır) */
  if((save.chapterProgress||0)>=1&&!fus.length&&chance(0.14)){
    const sp=randInt(0,2);
    if(sp===0)wrap.appendChild(cardEl({tag:'Peri',icon:'wand-sparkles',name:'Peri Dokunuşu',desc:'Canın tümüyle dolar, en çok can +15',c:'#9beaff',g:'rgba(155,234,255,.5)'},()=>{if(!banishMode)chooseAngel();}));
    else if(sp===1)wrap.appendChild(cardEl({tag:'Risk',icon:'handshake',name:'Cesur Anlaşma',desc:'Güç +%30 ama en çok can -%15',c:'#ff4d6d',g:'rgba(255,77,109,.5)'},()=>{if(!banishMode)chooseDevil();}));
    else wrap.appendChild(cardEl({tag:'Şans',icon:'dices',name:'Şans Çarkı',desc:'Yeni eşya da çıkabilir, bir eşyan da gidebilir',c:'#c79bff',g:'rgba(199,155,255,.45)'},()=>{if(!banishMode)openWheel();}));
  }
  if(!wrap.firstChild)
    wrap.appendChild(cardEl({tag:'Hediye',icon:'heart',name:'Toparlan',desc:'Canının %40’ı dolar ve +40 altın',c:'#5dff8f',g:'rgba(93,255,143,.4)'},chooseFallback));
  const hasUpg=[...wrap.children].some(c=>c.dataset.upg);
  wrap.classList.toggle('banishpick',banishMode);
  const rb=$('luReroll');if(rb){rb.style.display=(rerollUsed||fus.length||banishMode)?'none':'';rb.onclick=rerollCards;}
  const bb=$('luBanish');if(bb){const canB=!fus.length&&banishLeft>0&&hasUpg;bb.style.display=canB?'':'none';clrNode(bb);bb.appendChild(ikEl(banishMode?'arrow-left':'ban'));bb.appendChild(document.createTextNode(banishMode?'Vazgeç':'Ele ('+banishLeft+')'));bb.classList.toggle('active',banishMode);bb.onclick=()=>{if(banishLeft<=0)return;banishMode=!banishMode;renderLevelCards();};}
  const sb=$('luSkip');if(sb){sb.style.display=banishMode?'none':'';sb.onclick=skipLevel;}
  const sub=$('luSub');if(sub)sub.textContent=banishMode?'Bir daha gelmesin istediğin kartı seç':'Bir güç seç';
}
function pickOrBanish(u){ if(banishMode)doBanish(u); else chooseUpgrade(u); }
function doBanish(u){ if(banishLeft<=0){banishMode=false;renderLevelCards();return;} banished.add(u.id); banishLeft--; banishMode=false; if(sfx&&sfx.hit)sfx.hit(); renderLevelCards(); }
function skipLevel(){ banishMode=false; const g=18+Math.round((player.level||1)*2); runGold+=g; player.hp=Math.min(player.maxHp,player.hp+player.maxHp*0.12); afterPick(); }
function rerollCards(){if(rerollUsed)return;rerollUsed=true;renderLevelCards();}
function openLevelUp(){
  state=ST.LEVELUP;sfx.level();rerollUsed=false;banishMode=false;
  const wrap=$('cards');wrap.innerHTML='';
  renderLevelCards();
  $('levelup').classList.add('show');
}
function afterPick(){burst(player.x,player.y,'#7af0ff',16,200,0.5,4);pendingLevels--;$('levelup').classList.remove('show');if(pendingLevels>0)setTimeout(openLevelUp,120);else state=ST.PLAYING;}
function chooseFallback(){player.hp=Math.min(player.maxHp,player.hp+player.maxHp*0.4);runGold+=40;afterPick();}
function chooseAngel(){player.maxHp+=15;player.hp=player.maxHp;burst(player.x,player.y,'#9beaff',24,240,0.6,4);if(sfx.win)sfx.win();afterPick();}
function chooseDevil(){player.dmg*=1.30;player.maxHp=Math.round(player.maxHp*0.85);player.hp=Math.min(player.hp,player.maxHp);burst(player.x,player.y,'#ff4d6d',24,260,0.6,4);if(sfx.boss)sfx.boss();afterPick();}
function chooseUpgrade(u){u.apply(player);owned.add(u.id);player.picks[u.id]=(player.picks[u.id]||0)+1;afterPick();}
function chooseFusion(f,v){v.apply(player);owned.add(f.id);for(const id of f.need){delete player.picks[id];fusedAway.add(id);}player.picks[f.id]=1;/* 2 temel aktif slottan kalkar, füzyon 1 slot → net -1 */burst(player.x,player.y,'#ff5ccd',26,260,0.6,5);shake=Math.max(shake,8);afterPick();}
/* ===== Kader Çarkı: gambler kartı → dönen risk/ödül çarkı =====
   Mitik %3 · Efsanevi %8 · Item kaybı %44 · Altın %45 (kullanıcı: "Dengeli risk") */
const WHEEL_SEGS=[
  {type:'gold',w:15,col:'#ffd166'},
  {type:'lose',w:15,col:'#8d9bb0'},
  {type:'gold',w:15,col:'#ffe08a'},
  {type:'lose',w:14.5,col:'#a3b0c2'},
  {type:'gold',w:15,col:'#ffd166'},
  {type:'lose',w:14.5,col:'#8d9bb0'},
  {type:'legendary',w:8,col:'#ff9a4a'},
  {type:'mythic',w:3,col:'#6cc4ff'},
];
const WHEEL_SYM={gold:'o/jeton',lose:'x-circle',legendary:'star',mythic:'gem'};
let curWheelSegs=WHEEL_SEGS;
// Kuşanılı ekipman gücü (nadirlik×seviye toplamı) — çark ödül şansını buna bağlarız.
function wheelGearPow(){
  let sum=0;
  for(const slot of SLOTS){const uid=save.equipped[slot];if(!uid)continue;const it=findItem(uid);if(!it)continue;sum+=RARITY[rIdx(it.rarity)].mult*(1+0.15*((it.level||1)-1));}
  return sum;
}
// Efsanevi/Mitik ağırlığını güce göre ölçekle: zayıf/kalitesiz gear → düşük şans
// (kötü eşya kuşanıp risksiz çark çevirme istismarını engeller). q: gear-pow 2→20 arası 0..1.
function buildWheelSegs(){
  const q=Math.max(0,Math.min(1,(wheelGearPow()-2)/18));
  const legW=0.6+7.4*q,mytW=0.25+2.75*q;
  return WHEEL_SEGS.map(s=>s.type==='legendary'?Object.assign({},s,{w:legW}):(s.type==='mythic'?Object.assign({},s,{w:mytW}):s));
}
function buildWheelDisc(){
  const disc=$('wheelDisc');clrNode(disc);
  const segs=curWheelSegs,tot=segs.reduce((x,s)=>x+s.w,0),deg=360/tot; // ağırlık toplamı 100 değilse 360'a normalize
  let a=0;const stops=[];
  for(const s of segs){
    const a2=a+s.w*deg,mid=(a+a2)/2;
    stops.push(s.col+' '+a.toFixed(2)+'deg '+a2.toFixed(2)+'deg');
    const lab=ikEl(WHEEL_SYM[s.type]);
    const q=mid*Math.PI/180;lab.style.left=(50+35*Math.sin(q)).toFixed(2)+'%';lab.style.top=(50-35*Math.cos(q)).toFixed(2)+'%';
    disc.appendChild(lab);
    a=a2;
  }
  disc.style.background='conic-gradient(from 0deg,'+stops.join(',')+')';
}
function openWheel(){
  state=ST.LEVELUP; $('levelup').classList.remove('show');
  $('wheelGo').onclick=closeWheel; $('wheelGo').style.display='none';
  curWheelSegs=buildWheelSegs();              // efsanevi/mitik şansı = kuşanılı ekipman gücüne bağlı
  $('wheel').classList.add('show');           // önce göster → ölçüler doğru + oyuncu dilimleri görsün
  buildWheelDisc();
  const disc=$('wheelDisc');disc.style.transition='none';disc.style.transform='rotate(0deg)';
  $('wheelResult').textContent='Çevirmek için çarka dokun';
  // 2 adım: UI/dilimler görünsün, oyuncu çarka dokununca dönmeye başlasın
  const wrap=$('wheelWrap');wrap.style.cursor='pointer';
  wrap.onclick=function(){wrap.onclick=null;wrap.style.cursor='default';spinWheel();};
}
function spinWheel(){
  $('wheelResult').textContent='';
  const segs=curWheelSegs,tot=segs.reduce((s,x)=>s+x.w,0),deg=360/tot;let rr=Math.random()*tot,idx=0,acc=0;
  for(let i=0;i<segs.length;i++){acc+=segs[i].w;if(rr<=acc){idx=i;break;}}
  let a=0;for(let i=0;i<idx;i++)a+=segs[i].w*deg;const arc=segs[idx].w*deg,mid=a+arc/2;
  const R=360*6-mid+(Math.random()-0.5)*arc*0.6;
  const disc=$('wheelDisc');
  disc.style.transition='none';disc.style.transform='rotate(0deg)';void disc.offsetWidth;disc.style.transition='transform 3.6s cubic-bezier(.16,.84,.3,1)';
  setTimeout(function(){disc.style.transform='rotate('+R.toFixed(2)+'deg)';},60);
  setTimeout(function(){resolveWheel(segs[idx].type);},3800);
}
function resolveWheel(type){
  const res=$('wheelResult');
  if(type==='mythic'||type==='legendary'){
    const it=makeItem(pick(SLOTS),type);addItem(it);persist();
    res.textContent=(type==='mythic'?'Mitik':'Efsanevi')+' eşya kazandın: '+it.name+'!';
    burst(player.x,player.y,'#ffd166',44,340,0.8,6);sfx.win();sfx.coin();shake=Math.max(shake,9);
  }else if(type==='gold'){
    runGold+=80;res.textContent='+80 altın';sfx.coin();
  }else{
    // KAYIP: kuşanılmış (üzerindeki) ekipmanlardan birini götür — gerçek risk.
    // (Envanter yığınından rastgele biri gitse risk çok düşük olurdu; kullanıcı isteği.)
    const equippedUids=Object.values(save.equipped).filter(Boolean);
    if(equippedUids.length){
      const lostUid=equippedUids[Math.floor(Math.random()*equippedUids.length)];
      const lost=findItem(lostUid);
      for(const sl in save.equipped)if(save.equipped[sl]===lostUid)save.equipped[sl]=null;
      save.inventory=save.inventory.filter(i=>i.uid!==lostUid);
      // Silah kaybedildiyse silahsız kalma: envanterdeki EN İYİ silahı (kalite→seviye, eşitlikte
      // rastgele) otomatik kuşan; hiç silah yoksa başlangıç silahı ver.
      let replName='';
      if(lost&&lost.slot==='silah'&&!save.equipped.silah){
        let repl;const weapons=save.inventory.filter(i=>i.slot==='silah');
        if(weapons.length){
          const sc=w=>rIdx(w.rarity)*100+(w.level||1);
          const top=Math.max.apply(null,weapons.map(sc));
          const best=weapons.filter(w=>sc(w)===top);
          repl=best[Math.floor(Math.random()*best.length)];
        }else{repl=makeItem('silah','common');addItem(repl);}
        save.equipped.silah=repl.uid;replName=repl.name;
      }
      persist();
      res.textContent=(lost?lost.name:'Eşya')+' gitti.'+(replName?' '+replName+' takıldı.':'');
      burst(player.x,player.y,'#ff4d6d',30,300,0.6,4.5);sfx.hurt();shake=Math.max(shake,10);flashV=Math.max(flashV,0.4);
    }else{runGold+=50;res.textContent='+50 altın';sfx.coin();}
  }
  $('wheelGo').style.display='';
}
function closeWheel(){$('wheel').classList.remove('show');afterPick();}

/* ============================ FLOW ============================ */
function hideAllOverlays(){['hub','map','equip','talents'].forEach(i=>$(i).classList.remove('show'));['levelup','pause','stageclear','gameover','skillPanel'].forEach(i=>$(i).classList.remove('show'));skillOpen=false;$('hud').style.display='none';$('miniBtns').classList.remove('show');}
function updateGoldDisplays(){document.querySelectorAll('.goldval').forEach(el=>el.textContent=fmt(save.gold));}

function goHub(){hideAllOverlays();state=ST.HUB;renderHub();renderAsc();$('hub').classList.add('show');}
function renderAsc(){
  const wrap=$('ascRow');clrNode(wrap);
  const maxA=(save.chapterProgress||0)>=4?5:0;
  if(maxA<=0){wrap.textContent='Usta modu 4. bölümü bitirince açılır.';return;}
  const asc=save.ascension||0;
  wrap.appendChild(mkEl('div',null,'Usta modu '+asc+': yaratıklar +%'+(asc*50)+' can, ödül +%'+(asc*60)));
  const satir=mkEl('div','satir');
  const mk=(ad,etiket,d)=>{const b=mkEl('button','kucukDugme');b.type='button';b.setAttribute('aria-label',etiket);b.appendChild(ikEl(ad));b.disabled=(d<0&&asc<=0)||(d>0&&asc>=maxA);b.onclick=()=>cycleAsc(d);return b;};
  satir.appendChild(mk('arrow-left','Kolaylaştır',-1));satir.appendChild(mk('arrow-right','Zorlaştır',1));
  wrap.appendChild(satir);
}
function cycleAsc(d){const maxA=(save.chapterProgress||0)>=4?5:0;save.ascension=Math.max(0,Math.min(maxA,(save.ascension||0)+d));persist();renderAsc();}
function goMap(){hideAllOverlays();state=ST.MAP;renderMap();$('map').classList.add('show');}
function goEquip(){hideAllOverlays();state=ST.EQUIP;renderEquip();$('equip').classList.add('show');}
function goTalents(){hideAllOverlays();state=ST.HUB;renderTalents();$('talents').classList.add('show');}
function renderTalents(){
  updateGoldDisplays();
  const wrap=$('talentList');clrNode(wrap);
  for(const t of TALENTS){
    const l=talentLevel(t.id),max=l>=t.cap,cost=talentCost(t);
    const row=mkEl('div','yetSatir'),orta=mkEl('div');
    orta.appendChild(mkEl('b',null,t.name));orta.appendChild(mkEl('span',null,t.desc(max?t.cap:l+1)));
    const nok=mkEl('div','noktalar');for(let i=0;i<t.cap;i++)nok.appendChild(mkEl('i',i<l?'dolu':''));orta.appendChild(nok);
    const btn=mkEl('button','kucukDugme');btn.type='button';
    if(max)btn.textContent='Tamam';else{btn.appendChild(ikEl('o/jeton'));btn.appendChild(document.createTextNode(fmt(cost)));}
    btn.disabled=max||save.gold<cost;btn.onclick=()=>buyTalent(t.id);
    row.appendChild(ikEl(t.icon));row.appendChild(orta);row.appendChild(btn);
    wrap.appendChild(row);
  }
}
function buyTalent(id){const t=TALENTS.find(x=>x.id===id);if(!t)return;const l=talentLevel(t.id);if(l>=t.cap)return;const cost=talentCost(t);if(save.gold<cost)return;save.gold-=cost;if(!save.talents)save.talents={};save.talents[id]=l+1;persist();sfx.level();renderTalents();}

function setupRoom(idx){ // configure a room WITHOUT touching player stats / runGold
  roomVacuum=false;stageIndex=idx;
  const ch=Math.floor(idx/5),st=idx%5;
  wave=ch*5+st*2+2; spawnBudget=10+ch*5+st*4; spawnedCount=0; spawnTimer=0.5;
  bossStage=(st===4); bossAlive=false; bossSpawned=false;
  enemies=[];pProj=[];eProj=[];parts=[];gems=[];dmgs=[];bolts=[];novas=[];pNovas=[];slowZones=[];hazards=[];ucanlar=[];
  runTime=0;shake=0;flashV=0;resetEnrage();
  resize();generateObstacles();generateHazards();susDiz();gorselHazirla();
  player.x=W/2;player.y=H/2;player.invuln=0.6;player.fireTimer=0;
  $('hud').style.display='flex';$('miniBtns').classList.add('show');
  state=ST.PLAYING;updateHUD();
}
function startChapter(ch){ // begin a chapter from room 1 with FRESH abilities
  audioInit();if(actx&&actx.state==='suspended')actx.resume();
  mode='stage';
  const L=computeLoadout();player=makePlayer(L);owned.clear();fusedAway.clear();banished.clear();banishLeft=3;banishMode=false;evolvedSet.clear();pendingEvo=false;
  runGold=0;score=0;kills=0;pendingLevels=0;
  hideAllOverlays();
  setupRoom(ch*5);
}
function nextRoom(){ // continue to next room in same chapter, KEEP player + runGold + abilities
  $('stageclear').classList.remove('show');
  setupRoom(stageIndex+1);
}
function startEndless(){
  audioInit();if(actx&&actx.state==='suspended')actx.resume();
  mode='endless';
  const L=computeLoadout();player=makePlayer(L);owned.clear();fusedAway.clear();banished.clear();banishLeft=3;banishMode=false;evolvedSet.clear();pendingEvo=false;
  enemies=[];pProj=[];eProj=[];parts=[];gems=[];dmgs=[];walls=[];waters=[];bolts=[];novas=[];pNovas=[];slowZones=[];hazards=[];ucanlar=[];endlessBossCount=0;
  runTime=0;score=0;kills=0;pendingLevels=0;runGold=0;shake=0;flashV=0;bossAlive=false;bossSpawned=false;resetEnrage();
  wave=1;waveTime=0;spawnTimer=0.6;bossStage=false;
  resize();susDiz();gorselHazirla();player.x=W/2;player.y=H/2;
  hideAllOverlays();$('hud').style.display='flex';$('miniBtns').classList.add('show');
  state=ST.PLAYING;updateHUD();
}
function doPause(){if(state!==ST.PLAYING)return;state=ST.PAUSED;$('pause').classList.add('show');}
function doResume(){if(state!==ST.PAUSED)return;state=ST.PLAYING;$('pause').classList.remove('show');}
/* ===== Oyun içi Beceri Paneli (Tab) — aktif slotlar + birleştirme rehberi ===== */
let skillOpen=false;
function upgDef(id){return UPGRADES.find(u=>u.id===id)||FUSIONS.find(f=>f.id===id)||null;}
function abilityName(id){const d=upgDef(id);return d?d.name:id;}
function renderSkillPanel(){
  const p=player;if(!p)return;
  /* --- 5 beceri yuvası --- */
  const slots=$('skillSlots');clrNode(slots);
  const actIds=Object.keys(p.picks).filter(isActiveId);
  for(let i=0;i<MAX_SKILL_SLOTS;i++){
    const id=actIds[i],box=mkEl('div','sk-slot');
    if(id){
      const d=upgDef(id),f=FUSIONS.find(x=>x.id===id);
      if(f)box.classList.add('sk-fuse');
      if(d)box.appendChild(ikEl(d.icon));
      box.appendChild(mkEl('div','nm',d?d.name:id));
      box.appendChild(mkEl('div','lv2',f?'Birleşim':(p.picks[id]||1)+'/'+capOf(id)));
      if(f)box.appendChild(mkEl('div','cont',f.need.map(abilityName).join(' + ')));
    }else{box.classList.add('empty');box.appendChild(ikEl('plus'));box.appendChild(mkEl('div','cont','Boş yuva'));}
    slots.appendChild(box);
  }
  /* --- yuva kaplamayan kalıcı güçler --- */
  const pas=$('skillPassives');clrNode(pas);
  const pasIds=Object.keys(p.picks).filter(id=>!isActiveId(id));
  if(pasIds.length)pas.appendChild(mkEl('span',null,'Kalıcı güçler:'));
  for(const id of pasIds){const d=upgDef(id),c=p.picks[id]||1,s=mkEl('span','sk-chip');if(d)s.appendChild(ikEl(d.icon));s.appendChild(document.createTextNode((d?d.name:id)+(c>1?' ×'+c:'')));pas.appendChild(s);}
  /* --- birleştirme rehberi --- */
  const fg=$('fusionGuide');clrNode(fg);fg.appendChild(mkEl('div','fg-title','Birleştirme rehberi'));
  for(const f of FUSIONS){
    const isOwned=owned.has(f.id);
    if(!isOwned&&f.need.some(id=>fusedAway.has(id)))continue; /* bu koşuda erişilemez (başka birleşime gitti) */
    const ready=f.need.every(id=>(p.picks[id]||0)>=capOf(id));
    const haveAny=f.need.some(id=>(p.picks[id]||0)>0);
    const needTxt=f.need.map(id=>{const c=p.picks[id]||0,cp=capOf(id);return abilityName(id)+' ('+Math.min(c,cp)+'/'+cp+')';}).join(' + ');
    let cls,st,rest;
    if(isOwned){cls='fg-done';st='Yapıldı';rest=f.need.map(abilityName).join(' + ');}
    else if(ready){cls='fg-ready';st='Hazır';rest=needTxt+'. Seviye atlayınca seç!';}
    else if(haveAny){cls='fg-part';st='Az kaldı';rest=needTxt;}
    else{cls='fg-lock';st='';rest=f.need.map(abilityName).join(' + ');}
    const row=mkEl('div','fg-row '+cls), body=mkEl('span','fg-body');
    row.appendChild(ikEl(f.icon));
    body.appendChild(mkEl('b',null,f.name));body.appendChild(document.createTextNode(': '+rest));
    row.appendChild(body);row.appendChild(mkEl('span','fg-st',st));
    fg.appendChild(row);
  }
}
function openSkillPanel(){if(state!==ST.PLAYING||!player)return;state=ST.PAUSED;renderSkillPanel();$('skillPanel').classList.add('show');skillOpen=true;}
function closeSkillPanel(){if(!skillOpen)return;$('skillPanel').classList.remove('show');skillOpen=false;if(state===ST.PAUSED)state=ST.PLAYING;}
function quitCombat(){
  if(isCombat()){save.gold+=Math.round(runGold);if(mode==='endless'&&score>save.bestEndless)save.bestEndless=score;runGold=0;persist();}
  goHub();
}

function roomClear(){
  state=ST.STAGECLEAR;
  const ch=Math.floor(stageIndex/5),st=stageIndex%5, last=(st===STAGES_PER_CH-1);
  runGold+=8+ch*6+st*4;
  dropPending=null;
  if(last){const bias=ch*0.12+0.22;dropPending=generateItem(null,bias);addItem(dropPending);persist();} /* eşya YALNIZ boss (son sahne) ölünce düşer — ara odalarda düşmez */
  if(last){ // chapter complete → commit gold, unlock next chapter
    sfx.win();
    save.gold+=Math.round(runGold);
    if(ch+1>save.chapterProgress)save.chapterProgress=ch+1;
    persist();
  }else sfx.kill();
  showRoomClear(last,ch,st);
}
/* Oda / bölüm arası pencere yok (22 Ara 2026): kısa yazı, sonra sıradaki oda kendi başlar. Pencere yalnız SON bölümde.
   Çıkmak ve ekipman takmak: duraklat → Üsse Dön (altın korunur). */
const GECIS_MS=1500, GECIS_BOLUM_MS=3500;
let gecisYaziT=0;
function gecisYazisi(metin,ms){
  const e=$('gecisYazi');e.textContent=metin;e.classList.add('show');
  clearTimeout(gecisYaziT);gecisYaziT=setTimeout(()=>e.classList.remove('show'),ms);
}
function showRoomClear(last,ch,st){
  if(!last||ch+1<BIOMES.length){
    const oda=stageIndex, ms=last?GECIS_BOLUM_MS:GECIS_MS;
    gecisYazisi(last?'BÖLÜM '+(ch+1)+' TAMAMLANDI! +'+fmt(runGold)+' altın'+(dropPending?' · Yeni ekipman: '+dropPending.name:'')
                    :'ODA '+(st+1)+'/'+STAGES_PER_CH+' TEMİZLENDİ · '+fmt(runGold)+' altın',ms);
    setTimeout(()=>{if(state!==ST.STAGECLEAR||stageIndex!==oda)return;if(last)startChapter(ch+1);else nextRoom();},ms);
    return;
  }
  $('hud').style.display='none';$('miniBtns').classList.remove('show');
  let html='<div class="goldGain">'+ikHtml('o/jeton')+'+'+fmt(runGold)+'</div>';
  if(dropPending){const r=RARITY[rIdx(dropPending.rarity)];html+='<div class="dropCard" style="border-color:'+r.c+'">'+ikHtml(SLOT_META[dropPending.slot].icon)+'<div><div class="nm">'+dropPending.name+'</div><div class="rr" style="color:'+r.t+'">Yeni eşya: '+r.name+' '+SLOT_META[dropPending.slot].name.toLocaleLowerCase('tr')+'</div></div></div>';}
  $('scReward').innerHTML=html;
  const nx=$('scNext'), mp=$('scMap');
  $('scTitle').textContent='Bölüm '+(ch+1)+' tamamlandı!';
  nx.textContent='Tüm Bölümler Bitti — Üsse Dön';nx.onclick=goHub;
  mp.textContent='Haritaya Dön';mp.onclick=goMap;
  $('stageclear').classList.add('show');
}
function gameOver(){
  state=ST.GAMEOVER;sfx.die();save.gold+=Math.round(runGold);
  if(mode==='endless'&&score>save.bestEndless)save.bestEndless=score;
  persist();
  $('hud').style.display='none';$('miniBtns').classList.remove('show');
  const m=Math.floor(runTime/60),s=Math.floor(runTime%60),tt=m+':'+(s<10?'0':'')+s, kutu=(b,a)=>'<div class="s"><b>'+b+'</b><span>'+a+'</span></div>';
  $('goStats').innerHTML=(mode==='endless'?kutu(wave,'Dalga')+kutu(fmt(score),'Puan'):kutu((Math.floor(stageIndex/5)+1)+'-'+(stageIndex%5+1),'Oda'))+kutu(player.level,'Seviye')+kutu(tt,'Süre');
  $('goGoldLine').innerHTML=ikHtml('o/jeton')+' '+fmt(runGold)+' altın kazandın'+(mode==='endless'&&save.bestEndless>0?'. Rekorun: '+fmt(save.bestEndless):'');
  const rt=$('goRetry');
  if(mode==='endless'){rt.textContent='Tekrar Dene';rt.onclick=startEndless;}
  else{rt.textContent='Bölümü Baştan Dene';rt.onclick=()=>startChapter(Math.floor(stageIndex/5));}
  $('gameover').classList.add('show');
}

/* ============================ META RENDER ============================ */
function esyaKutu(it,ek,etiket){ /* takılı eşya ya da çanta gözü */
  const r=RARITY[rIdx(it.rarity)];
  return '<button type="button" class="'+ek+'" data-uid="'+it.uid+'" aria-label="'+it.name+'" style="border-color:'+r.c+';background:'+r.c+'22">'+ikHtml(SLOT_META[it.slot].icon)+'<span class="lv">'+it.level+'</span>'+(etiket||'')+'</button>';
}
function renderHub(){
  updateGoldDisplays();
  const L=computeLoadout();
  $('hubPower').textContent=fmt(powerScore(L));
  $('hubSlots').innerHTML=SLOTS.map(slot=>{const uid=save.equipped[slot],it=uid?findItem(uid):null;
    return it?esyaKutu(it,'slot'):'<button type="button" class="slot" aria-label="'+SLOT_META[slot].name+' yok">'+ikHtml(SLOT_META[slot].icon,'empt')+'</button>';}).join('');
  const rows=[['Güç',Math.round(L.dmg)],['Can',Math.round(L.maxHp)],['Saniyede ok',(1/L.fireInterval).toFixed(1).replace('.',',')],['Ok sayısı',L.front],['Kritik','%'+Math.round(L.crit*100)],['Savunma','%'+Math.round(L.def*100)]];
  $('hubStats').innerHTML=rows.map(r=>'<div class="row"><span>'+r[0]+'</span><b>'+r[1]+'</b></div>').join('');
  $('bestLine').textContent=save.bestEndless>0?'Sonsuz mod rekorun: '+fmt(save.bestEndless):'';
}
function renderMap(){
  updateGoldDisplays();
  $('mapPath').innerHTML=BIOMES.map((b,ch)=>{
    const unlocked=ch<=save.chapterProgress, cleared=ch<save.chapterProgress;
    let pips='';for(let st=0;st<STAGES_PER_CH;st++)pips+='<span class="pip">'+(st===STAGES_PER_CH-1?ikHtml('crown'):(st+1))+'</span>';
    const etiket=cleared?'<span class="chTag done">'+ikHtml('o/tik')+'Tamamlandı</span>':unlocked?'<span class="chTag play">'+ikHtml('o/oynat')+'Oyna</span>':'<span class="chTag lock">'+ikHtml('o/kilit')+'Önceki bölümü bitir</span>';
    return '<button type="button" class="chCard '+(!unlocked?'locked':cleared?'cleared':'current')+'" data-bolum="'+ch+'"'+(unlocked?'':' disabled')+'>'
      +'<span class="resim" style="background-image:url('+OyunGorsel.yol('zindan-okcusu','zemin_'+b.ad)+')"><img src="'+OyunGorsel.yol('zindan-okcusu',BUYUK[BOSS_BY_CH[ch]]+'_on_0')+'" alt="" draggable="false"></span>'
      +'<span><span class="chNo">Bölüm '+(ch+1)+'</span><span class="chName" style="display:block">'+b.name+'</span><span class="pips">'+pips+'</span>'+etiket+'</span></button>';
  }).join('');
}
function playChapter(ch){if(ch>save.chapterProgress)return;startChapter(ch);}

let selectedUid=null;
function renderEquip(){
  updateGoldDisplays();
  $('chestRow').innerHTML=CHESTS.map(c=>{const cost=chestCost(c),locked=(save.chapterProgress||0)<c.reqCh;return '<button type="button" class="chestBtn" data-sandik="'+c.key+'"'+(locked||save.gold<cost?' disabled':'')+'><img class="ci" src="'+ikYol(c.icon)+'" alt="" draggable="false"><span class="cn">'+c.name+'</span><span class="cc">'+(locked?ikHtml('o/kilit')+c.reqCh+'. bölüm':ikHtml('o/jeton')+fmt(cost))+'</span></button>';}).join('');
  $('eqSlots').innerHTML=SLOTS.map(slot=>{const uid=save.equipped[slot],it=uid?findItem(uid):null;
    return it?esyaKutu(it,'slot'+(it.uid===selectedUid?' sel':'')):'<span class="slot" title="'+SLOT_META[slot].name+'">'+ikHtml(SLOT_META[slot].icon,'empt')+'</span>';}).join('');
  renderDetail();
  const inv=[...save.inventory].sort((a,b)=>{const ea=isEquipped(a.uid)?0:1,eb=isEquipped(b.uid)?0:1;if(ea!==eb)return ea-eb;const sa=SLOTS.indexOf(a.slot),sb=SLOTS.indexOf(b.slot);if(sa!==sb)return sa-sb;const ra=rIdx(b.rarity)-rIdx(a.rarity);if(ra)return ra;return b.level-a.level;});
  $('invGrid').innerHTML=inv.length?inv.map(it=>esyaKutu(it,'invCell'+(it.uid===selectedUid?' sel':''),isEquipped(it.uid)?'<span class="eqmark">'+ikHtml('o/tik')+'</span>':'')).join(''):'<p class="empty-detail" style="grid-column:1/-1">Çanta boş</p>';
}
function renderDetail(){
  const el=$('eqDetail'), it=selectedUid&&findItem(selectedUid);
  if(!it){el.innerHTML='<p class="empty-detail">Bir eşyaya dokun: geliştir, tak ya da sat.</p>';return;}
  const r=RARITY[rIdx(it.rarity)],eq=isEquipped(it.uid),stats=itemStats(it),lines=Object.keys(stats).map(k=>formatStat(k,stats[k])).filter(Boolean);
  const cost=upgradeCost(it),atCap=it.level>=maxItemLevel(),bir=canMerge(it);
  const dugme=(is,cls,yazi,kapali)=>'<button type="button" class="sbtn '+cls+'" data-is="'+is+'"'+(kapali?' disabled':'')+'>'+yazi+'</button>';
  el.innerHTML='<div class="dName">'+it.name+'</div>'
    +'<div class="dMeta"><b style="color:'+r.t+'">'+r.name+'</b> '+SLOT_META[it.slot].name.toLocaleLowerCase('tr')+', '+variantDef(it.slot,it.variant).desc.toLocaleLowerCase('tr')+', seviye '+it.level+'</div>'
    +'<div class="dStats">'+lines.map(l=>'<span class="s">'+l+'</span>').join('')+'</div>'
    +(bir?'<div class="dMeta">'+mergeGroup(it).length+' tane aynısı var: 3 tanesi birleşip bir üst kaliteye çıkar.</div>':'')
    +'<div class="dBtns">'
    +dugme('yukselt','up',atCap?'En yüksek<small>'+((save.chapterProgress||0)+1)+'. bölümü bitir</small>':'Geliştir<small>'+ikHtml('o/jeton')+fmt(cost)+'</small>',atCap||save.gold<cost)
    +(bir?dugme('birlestir','merge','Birleştir<small>3 eşya</small>'):'')
    +(eq?dugme('cikar','un','Çıkar'):dugme('tak','eq','Tak')+dugme('sat','sell','Sat<small>'+ikHtml('o/jeton')+fmt(sellValue(it))+'</small>'))
    +'</div>';
}
function selectItem(uid){selectedUid=uid;renderEquip();}
function doEquip(){const it=findItem(selectedUid);if(!it)return;save.equipped[it.slot]=it.uid;persist();sfx.coin();renderEquip();}
function doUnequip(){const it=findItem(selectedUid);if(!it)return;if(save.equipped[it.slot]===it.uid)save.equipped[it.slot]=null;persist();renderEquip();}
function doSell(){const it=findItem(selectedUid);if(!it||isEquipped(it.uid))return;save.gold+=sellValue(it);save.inventory=save.inventory.filter(i=>i.uid!==it.uid);selectedUid=null;persist();sfx.coin();renderEquip();}
function doUpgrade(){const it=findItem(selectedUid);if(!it)return;if(it.level>=maxItemLevel())return;const cost=upgradeCost(it);if(save.gold<cost)return;save.gold-=cost;it.level++;persist();sfx.level();renderEquip();}
function doMerge(){const it=findItem(selectedUid);if(!canMerge(it))return;const grp=mergeGroup(it).slice(0,3),ids=grp.map(g=>g.uid);save.inventory=save.inventory.filter(x=>!ids.includes(x.uid));const nr=RARITY[rIdx(it.rarity)+1].key;const ni=makeItem(it.slot,nr,it.variant);addItem(ni);selectedUid=ni.uid;persist();sfx.win();renderEquip();}
function openChest(key){const c=CHESTS.find(x=>x.key===key)||CHESTS[0];if((save.chapterProgress||0)<c.reqCh)return;const cost=chestCost(c);if(save.gold<cost)return;save.gold-=cost;const it=makeItem(pick(SLOTS),rollRarityW(c.w));addItem(it);selectedUid=it.uid;persist();sfx.win();renderEquip();}

/* ============================ WIRE ============================ */
function resetProgress(){
  if(!confirm('Altınların, eşyaların ve geçtiğin bölümler silinecek. Baştan başlamak istiyor musun?'))return;
  save=defaultSave();ensureStarter();persist();renderHub();
}
$('goMapBtn').onclick=goMap;
$('goEquipBtn').onclick=goEquip;
$('goTalentsBtn').onclick=goTalents;
$('talBack').onclick=goHub;
$('hubSlots').onclick=e=>{if(e.target.closest('.slot'))goEquip();};
$('mapPath').onclick=e=>{const k=e.target.closest('[data-bolum]');if(k)playChapter(+k.dataset.bolum);};
for(const id of['eqSlots','invGrid'])$(id).onclick=e=>{const k=e.target.closest('[data-uid]');if(k)selectItem(k.dataset.uid);};
$('chestRow').onclick=e=>{const k=e.target.closest('[data-sandik]');if(k)openChest(k.dataset.sandik);};
const ESYA_IS={yukselt:doUpgrade,birlestir:doMerge,cikar:doUnequip,tak:doEquip,sat:doSell};
$('eqDetail').onclick=e=>{const k=e.target.closest('[data-is]');if(k)ESYA_IS[k.dataset.is]();};
$('goEndlessBtn').onclick=startEndless;
$('resetProgBtn').onclick=resetProgress;
$('mapBack').onclick=goHub;
$('eqBack').onclick=goHub;
$('resumeBtn').onclick=doResume;
$('quitBtn').onclick=quitCombat;
$('scMap').onclick=goMap;
$('goHomeBtn').onclick=goHub;
$('pauseBtn').onclick=()=>{if(skillOpen)return closeSkillPanel();return state===ST.PLAYING?doPause():doResume();};
$('muteBtn').onclick=()=>{muted=!muted;$('muteIk').src='../../assets/images/ui/ses-'+(muted?'kapali':'acik')+'.svg';$('muteBtn').setAttribute('aria-label',muted?'Sesi aç':'Sesi kapat');};
$('skillBtn').onclick=()=>skillOpen?closeSkillPanel():openSkillPanel();
$('skillClose').onclick=closeSkillPanel;
$('skillPanel').onclick=e=>{if(e.target===$('skillPanel'))closeSkillPanel();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state===ST.PLAYING)doPause();});

/* ============================ BOOT ============================ */
let last=performance.now();
function loop(t){let dt=(t-last)/1000;last=t;if(dt>0.05)dt=0.05;if(!document.hidden)update(dt);render();requestAnimationFrame(loop);}
for(const ad of['zemin','sur'])document.documentElement.style.setProperty('--'+ad,'url("'+new URL(OyunGorsel.yol('zindan-okcusu',ad+'_yosun'),document.baseURI).href+'")');
resize();
state=ST.HUB;$('hub').classList.add('show');
// ÖNCE kaydı yükle, SONRA ensureStarter — aksi halde ensureStarter varsayılan kaydı
// persist edip gerçek kaydı (altın/ekipman/bölüm) eziyordu (boot yarışı → ilerleme sıfırlanması).
loadSave();ensureStarter();renderHub();
requestAnimationFrame(loop);
