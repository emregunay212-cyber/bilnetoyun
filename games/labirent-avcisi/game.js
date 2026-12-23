'use strict';
/* Labirent Avcısı — akış, denetim, defter (kelime ve yıldızlar), kayıt, ses.
   Kural: js/motor.js · labirent: js/labirent.js · bölüm ve kelimeler: js/bolumler.js · sahne: js/cizim.js */
/* global Bolumler, LabirentMotor, Sahne, OyunGorsel */
const { DUNYALAR, BOLUMLER, dosya } = Bolumler, Motor = LabirentMotor;
const { shuffle, clamp } = EduKit;
const GECIS_MS = 2000;                       // bölüm bitti yazısı → sıradaki bölüm
const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
const KART = {                               // dünya kartı renkleri: açık, orta, koyu
  bahce: ['#d9f0bd', '#8cc65a', '#2f6b22'], oyuncak: ['#ffe1b0', '#f2a94e', '#8a4a06'], kar: ['#d6eafc', '#7db8ea', '#1d5790'],
  kristal: ['#e6dafb', '#a98be0', '#53308f'], kitap: ['#f3dcc4', '#c98d5c', '#6e3b1a'],
};
const SUS = { bahce: 'sus_bahce_0', oyuncak: 'sus_oyuncak_0', kar: 'sus_kar_1', kristal: 'sus_kristal_0', kitap: 'sus_kitap_1' };

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio, GAM = [523, 587, 659, 698, 784, 880, 988, 1046];
  return {
    init,
    harf: (n) => { tone(GAM[n % 8], 0.13, 'triangle', 0.08); tone(GAM[n % 8] * 1.5, 0.1, 'triangle', 0.04, 0.06); },
    yanlis: () => tone(210, 0.2, 'sine', 0.06),
    bulut: () => { tone(440, 0.14, 'sine', 0.07); tone(330, 0.16, 'sine', 0.07, 0.11); tone(247, 0.22, 'sine', 0.06, 0.24); },
    kure: () => [1319, 1568, 2093].forEach((f, i) => tone(f, 0.16, 'sine', 0.05, i * 0.07)),
    cozul: () => tone(620, 0.12, 'sine', 0.03),
    kovuk: () => { tone(300, 0.12, 'triangle', 0.06); tone(500, 0.14, 'triangle', 0.06, 0.32); },
    gecit: () => tone(240, 0.09, 'triangle', 0.05),
    kelime: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, 'triangle', 0.07, i * 0.09)),
    bitti: () => [523, 659, 784, 1046, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.11)),
  };
})();

/* ── Kayıt: eski alanlar (plays, words, best) korunur, ilerleme aynı anahtarın içindedir ── */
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
const STATS_KEY = 'labirent_stats';
let STATS = { plays: 0, words: 0, best: {}, ilerleme: { acik: 1, yildiz: {} } };
const sayi = (v, en) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, en) : 0);
function kayitOku(ham) {                     // eski ya da bozuk kayıt oyunu durdurmasın
  let o = null;
  try { o = JSON.parse(ham); } catch (e) { /* bozuk kayıt */ }
  if (!o || typeof o !== 'object') return;
  const il = o.ilerleme && typeof o.ilerleme === 'object' ? o.ilerleme : {}, yildiz = {};
  BOLUMLER.forEach((b, i) => { const v = sayi((il.yildiz || {})[i], 3); if (v) yildiz[i] = v; });
  STATS = { ...o, plays: sayi(o.plays, 1e9), words: sayi(o.words, 1e9), best: o.best && typeof o.best === 'object' ? o.best : {}, ilerleme: { acik: Math.max(1, sayi(il.acik, BOLUMLER.length)), yildiz } };
}
function loadStats() {
  try { window.storage.get(STATS_KEY).then((r) => { if (r && r.value) kayitOku(r.value); if (G.state === 'menu') renderMenu(); }); } catch (e) { /* depolama kapalı */ }
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const $ = (id) => document.getElementById(id);
const cv = $('cv');
const G = {
  state: 'menu', no: 0, D: null, basladi: false, t: 0, birikim: 0, lastTs: 0, raf: 0, nesil: 0,
  zip: '', zipT: 0, yol: 0, balon: '', balonT: 0, sonKelime: {}, menuCizim: 0,
};
function sonra(ms, is) { const n = G.nesil; setTimeout(() => { if (n === G.nesil) is(); }, ms); }   // menüye dönülünce bekleyen iş düşer
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }
const resim = (kelime) => `../../assets/images/oyun/labirent-avcisi/kelime/${dosya(kelime)}.svg`;
const img = (src, sinif) => { const r = document.createElement('img'); r.src = src; r.alt = ''; r.draggable = false; if (sinif) r.className = sinif; return r; };

/* ── Menü ── */
const siradaki = () => { const i = BOLUMLER.findIndex((b) => b.no < STATS.ilerleme.acik && !STATS.ilerleme.yildiz[b.no]); return i < 0 ? 0 : i; };
function renderMenu() {
  const kap = $('dunyalar'), acik = STATS.ilerleme.acik, Y = STATS.ilerleme.yildiz, sira = siradaki();
  kap.textContent = '';
  DUNYALAR.forEach((d, n) => {
    const k = document.createElement('section'), h = document.createElement('h2'), g = document.createElement('div');
    k.className = 'dunya' + (n * 4 < acik ? '' : ' kapali');
    ['--acik', '--orta', '--koyu'].forEach((v, i) => k.style.setProperty(v, KART[d.tema][i]));
    h.textContent = d.ad; g.className = 'bolumler';
    for (let i = n * 4; i < n * 4 + 4; i++) {
      const b = document.createElement('button'), st = Y[i] || 0;
      b.type = 'button'; b.className = 'lvlBtn' + (i === sira && !st ? ' sira' : ''); b.dataset.no = i;
      if (i < acik) {
        b.setAttribute('aria-label', `${i + 1}. bölüm, ${d.ad}, ${st} yıldız`);
        const y = document.createElement('span'); y.className = 'y';
        for (let s = 0; s < 3; s++) y.append(img(OyunGorsel.yol('ortak', 'yildiz'), s < st ? '' : 'bos'));
        b.append(String(i + 1), y);
        b.addEventListener('click', () => { Ses.init(); startLevel(i); });
      } else { b.disabled = true; b.setAttribute('aria-label', `${i + 1}. bölüm kilitli`); b.append(img(OyunGorsel.yol('ortak', 'kilit'))); }
      g.append(b);
    }
    k.append(img(OyunGorsel.yol('labirent-avcisi', SUS[d.tema]), 'sus'), h, g);
    kap.append(k);
  });
  const toplam = Object.values(Y).reduce((s, v) => s + v, 0);
  $('bPlayYazi').textContent = toplam ? (Y[sira] ? 'Yeniden oyna' : `${sira + 1}. bölümü oyna`) : 'Başla';
  $('bestLine').textContent = toplam ? `Yıldız: ${toplam} / ${BOLUMLER.length * 3} · Bulduğun kelime: ${STATS.words}` : '';
}
function menuye() {
  G.nesil++;
  $('pauseVeil').classList.remove('show'); $('endVeil').classList.remove('show'); $('toast').classList.remove('show'); $('kart').classList.remove('show');
  G.state = 'menu'; G.D = null; birakHepsi();
  document.body.classList.remove('oyunda');
  renderMenu(); show('screen-menu'); yerlesim();
}

/* ── Yerleşim: defter solda mı üstte mi, labirent yatık mı dik mi ── */
function alanBul() {
  const w = innerWidth, h = innerHeight, oyunda = G.state !== 'menu', yatik = w > h * 1.05, kok = document.documentElement.style;
  document.body.classList.toggle('yatik', yatik);
  const alcak = h < 345;
  // alçak ekranda labirenti boy sınırlar: artan en deftere verilir, uzun kelimenin kutuları büyür
  const defter = clamp(h < 480 ? Math.min(w * 0.36, w - h * 1.5 - 24) : w * 0.27, 210, w < 1500 ? 340 : 440);
  kok.setProperty('--defter', defter + 'px');
  kok.setProperty('--resim', clamp(h * (alcak ? 0.32 : 0.36), 84, h < 820 ? 260 : 340) + 'px');
  let alan = { sol: 0, ust: 0, sag: w, alt: h };
  if (oyunda) {
    kutuBoyu();
    const r = $('defter').getBoundingClientRect();
    alan = yatik ? { sol: r.right + 10, ust: 8, sag: w - 8, alt: h - 8 } : { sol: 3, ust: r.bottom + 8, sag: w - 3, alt: h - 4 };
  }
  kok.setProperty('--alan-sol', (oyunda && yatik ? alan.sol : 0) + 'px');
  kok.setProperty('--alan-ust', (oyunda && !yatik ? alan.ust : 0) + 'px');
  return alan;
}
function yerlesim() {
  Sahne.boyut(alanBul());
  const D = G.D;
  if (!D) {
    G.menuCizim = 0;
    const yer = ['menuBas', 'dunyalar'].map((id) => { const r = $(id).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    Sahne.menu(DUNYALAR[BOLUMLER[siradaki()].dunya].tema, yer);
    return;
  }
  if (Sahne.dikMi(D.b.w, D.b.h) !== D.dik) { Motor.cevir(D); birakHepsi(); }
  Sahne.kur(D, DUNYALAR[D.b.dunya].tema);
}
/** Bölüm dik mi kurulsun? Defter açıkken labirente kalan alana bakılır (4:3 ekranda pencerenin eni boyu yanıltır) */
function yonBul(b) { Sahne.boyut(alanBul()); return Sahne.dikMi(b.w, b.h); }
/** Harf kutusu: en uzun kelime de tek satıra sığsın */
function kutuBoyu() {
  const n = $('kutular').children.length || 3, yatik = document.body.classList.contains('yatik'), en = $('kutular').clientWidth || 200;
  $('kutular').style.setProperty('--kutu', Math.floor(clamp((en - (n - 1) * 4) / n, 20, yatik ? (innerHeight < 480 ? 40 : innerHeight < 820 ? 54 : 74) : innerHeight <= 560 ? 34 : 44)) + 'px');
}

/* ── Bölüm ── */
/** Havuzdan kelime: son oynananlar en sona kalır, böylece bölüm tekrarında yenileri gelir */
function kelimeSec(b) {
  const son = G.sonKelime[b.no] || [], sirali = shuffle(b.havuz).sort((x, y) => son.includes(x) - son.includes(y)), sec = sirali.slice(0, b.kac);
  G.sonKelime[b.no] = sec.concat(son).slice(0, Math.max(b.kac, b.havuz.length - b.kac));
  return sec.sort((x, y) => x.length - y.length);
}
function startLevel(i) {
  G.nesil++;
  const b = BOLUMLER[i], tema = DUNYALAR[b.dunya].tema;
  G.no = i; G.state = 'playing'; G.basladi = false;
  document.body.classList.add('oyunda'); show('screen-game');
  G.D = Motor.kur(b, { dik: yonBul(b), tohum: 1 + Math.floor(Math.random() * 1e9), kelimeler: kelimeSec(b) });
  Object.assign(G, { birikim: 0, zip: '', zipT: 0, balon: '', balonT: 0 });
  birakHepsi();
  $('endVeil').classList.remove('show'); $('pauseVeil').classList.remove('show'); $('kart').classList.remove('show');
  $('lvlChip').textContent = i + 1; $('lvlAd').textContent = DUNYALAR[b.dunya].ad;
  $('kelimeHedef').textContent = b.kac > 1 ? `${b.kac} kelimeyi bul` : 'Kelimeyi bul';
  $('bulutHedef').textContent = b.bulut.length ? `Buluta en çok ${b.kac} yakalanma` : 'Bulut yok, rahat ol';
  G.D.kelimeler.forEach((k) => { new Image().src = resim(k); });
  kelimeGoster(); yildizGoster(); yerlesim();
  G.D.olaylar.length = 0;
  not(notYazisi(b));
  Sahne.yukle(tema).catch(() => {});
  if (b.no % 4 === 3 && DUNYALAR[b.dunya + 1]) Sahne.yukle(DUNYALAR[b.dunya + 1].tema).catch(() => {});   // sıradaki dünya önceden insin
  basla();
}
function notYazisi(b) {
  const kisa = !document.body.classList.contains('yatik') && innerHeight <= 560;      // not labirentin altında durur: tek satır olmalı
  if (b.no === 0) {
    if (matchMedia('(pointer: coarse)').matches) return kisa ? 'Kaydır, harfleri sırayla topla!' : 'Parmağını kaydır, Zıp yürüsün. Harfleri sırayla topla!';
    return kisa ? 'Oklarla harfleri sırayla topla!' : 'Ok tuşlarıyla yürü. Harfleri sırayla topla!';
  }
  return b.yeni ? (kisa && b.kisa || b.yeni) + '.' : `${b.no + 1}. bölüm. Hazırsan yürü!`;
}
/** Bölüm başındaki not ilk adıma kadar durur (oyun da ilk adımı bekler) */
function not(m) { $('toast').classList.add('defterde'); EduKit.toast(m, 600000); }
function ilkAdim() {
  if (G.basladi || G.state !== 'playing') return;
  G.basladi = true;
  const m = $('toast').textContent, n = G.nesil;
  setTimeout(() => { if (n === G.nesil && $('toast').textContent === m) EduKit.toast(m, 1); }, 1600);
}

/* ── Defter ── */
function kelimeGoster() {
  const D = G.D, k = [...Motor.kelime(D)], kap = $('kutular');
  $('kResim').src = resim(k.join('')); $('kResim').alt = D.b.yazi === 'yok' ? 'Bu resmin adını yaz' : k.join('').toLocaleLowerCase('tr');
  $('kSayac').textContent = D.kelimeler.length > 1 ? `${D.kNo + 1}/${D.kelimeler.length}` : '';
  $('resimKutu').classList.remove('yeni'); void $('resimKutu').offsetWidth; $('resimKutu').classList.add('yeni');
  kap.textContent = '';
  k.forEach(() => { const e = document.createElement('span'); e.className = 'hk'; kap.append(e); });
  kutuBoyu(); kutuGoster();
}
function kutuGoster(kondu) {
  const D = G.D, k = [...Motor.kelime(D)];
  [...$('kutular').children].forEach((e, i) => {
    const dolu = i < D.hNo, gizli = D.gizli.includes(i);
    e.className = 'hk' + (dolu ? ' dolu' : i === D.hNo ? ' sira' : '') + (i === kondu ? ' kondu' : '');
    e.textContent = dolu ? k[i] : !gizli ? k[i] : D.b.yazi === 'gizli' ? '?' : '';
  });
}
function yildizGoster() { const y = Motor.yildizlar(G.D); document.querySelectorAll('.hedef').forEach((e, i) => e.classList.toggle('gitti', !y[i])); }
const soyle = (m, sn) => { G.balon = m; G.balonT = sn; };

/* ── Motor olayları ── */
function olaylar() {
  const D = G.D, W = D.L.W;
  for (const o of D.olaylar.splice(0)) {
    const p = Motor.konum(D.L, D.zip);
    if (o.tip === 'harf') {
      Ses.harf(o.no);
      Sahne.sac(p.x, p.y - 0.2, DURGUN.matches ? 3 : 9, 'yildiz', 1.5);
      const e = $('kutular').children[o.no], nesil = G.nesil, kNo = D.kNo;
      Sahne.harfUcur(o.h, o.i % W, Math.floor(o.i / W), () => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
        () => { if (nesil === G.nesil && D.kNo === kNo) kutuGoster(D.hNo > o.no ? o.no : -1); });
      kutuGoster();
      if (G.balon && G.balon !== '!') G.balonT = 0;
    } else if (o.tip === 'yanlis') {
      Ses.yanlis(); yildizGoster();
      soyle(o.sahte ? `${o.tas.h} bu kelimede yok` : `Önce ${o.gerek}`, 1.9);
      $('kutular').classList.remove('titre'); void $('kutular').offsetWidth; $('kutular').classList.add('titre');
    } else if (o.tip === 'carpti') {
      Ses.bulut(); yildizGoster(); kutuGoster();
      Sahne.sac(p.x, p.y, DURGUN.matches ? 3 : 10, '#e9ecff', 1.4);
      soyle(o.harf ? `${o.harf} uçtu!` : 'Başım döndü!', 1.6);
    } else if (o.tip === 'kelime') {
      Ses.kelime();
      STATS.words++;
      if (o.son) bolumYaz(); else saveStats();
      G.zip = 'sevinc'; G.zipT = 0; G.balonT = 0;
      $('kartResim').src = resim(o.kelime); $('kartYazi').textContent = o.kelime;
      $('kart').classList.remove('bitti'); $('kart').classList.add('show');
      Sahne.sac(p.x, p.y - 0.3, DURGUN.matches ? 4 : 18, 'yildiz', 2.2);
    } else if (o.tip === 'yeni') { $('kart').classList.remove('show'); G.zip = ''; kelimeGoster(); }
    else if (o.tip === 'bitti') endLevel();
    else if (o.tip === 'kure') { Ses.kure(); Sahne.sac(p.x, p.y - 0.2, DURGUN.matches ? 3 : 12, '#ffffff', 1.8); }
    else if (o.tip === 'cozuldu') Ses.cozul();
    else if (o.tip === 'kovuk') Ses.kovuk();
    else if (o.tip === 'gecit') Ses.gecit();
  }
}
const yildizSay = (D) => Motor.yildizlar(D).filter(Boolean).length;
/** Son kelime tamam: bölüm o an yazılır, kelime kartı ekrandayken çıkan çocuk yıldızını kaybetmez */
function bolumYaz() {
  const D = G.D, i = G.no, tier = Math.min(4, D.b.dunya + 1), skor = Motor.puan(D);
  if (D.yazildi) return;
  D.yazildi = true;
  STATS.plays++;
  STATS.best[tier] = Math.max(STATS.best[tier] || 0, skor);
  STATS.ilerleme.yildiz[i] = Math.max(STATS.ilerleme.yildiz[i] || 0, yildizSay(D));
  STATS.ilerleme.acik = Math.max(STATS.ilerleme.acik, Math.min(BOLUMLER.length, i + 2));
  saveStats();
  BilnetBridge.submitScore({ gameId: 'labirent-avcisi', score: skor, tier, stats: { words: D.kelimeler.length } });
}
function endLevel() {
  const y = yildizSay(G.D), i = G.no;
  bolumYaz();
  G.state = 'result'; birakHepsi();
  Ses.bitti(); G.zip = 'sevinc'; G.zipT = 0;
  [...$('kartYildiz').children].forEach((r, k) => r.classList.toggle('bos', k >= y));
  $('kart').classList.add('bitti'); $('toast').classList.remove('defterde');
  // Ara bölüm: pencere yok, sıradaki bölüm kendiliğinden. Pencere yalnız son bölümde.
  if (i + 1 < BOLUMLER.length) {
    EduKit.toast(`Bölüm tamam! ${'★'.repeat(y)}${'☆'.repeat(3 - y)} Sıradaki: ${i + 2}. bölüm`, GECIS_MS);
    sonra(GECIS_MS, () => { if (G.state === 'result') startLevel(i + 1); });
    return;
  }
  sonra(900, () => {
    const toplam = Object.values(STATS.ilerleme.yildiz).reduce((s, v) => s + v, 0), oz = $('endOzet');
    oz.textContent = '';
    [['yildiz', `${toplam} / ${BOLUMLER.length * 3} yıldız`], ['kitap', `${STATS.words} kelime`]].forEach(([ik, m]) => { const s = document.createElement('span'); s.append(img(OyunGorsel.yol('ortak', ik), 'oy-ikon'), m); oz.append(s); });
    $('kart').classList.remove('show');
    $('endVeil').classList.add('show');
    $('endMenu').focus();
  });
}

/* ── Mola ── */
function duraklat() {
  if (G.state !== 'playing') return;
  G.state = 'paused'; birakHepsi();
  $('pauseVeil').classList.add('show');
  $('bResume').focus();
}
function devam() {
  if (G.state !== 'paused') return;
  $('pauseVeil').classList.remove('show');
  G.state = 'playing'; G.lastTs = performance.now(); G.birikim = 0;
}

/* ── Klavye: basılı tuşlar yığını, en son basılan önce gelir ── */
const TUS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 };
const basili = [];
const kollar = new Map();                    // her parmağın yüzen kolu: { x, y (dayanak), dx, dy, bx, by (ilk değen yer), t0, yon, suren }
let kol = null;                              // yönü veren parmağın kolu (en son kayan)
function birakHepsi() { basili.length = 0; kol = null; kollar.clear(); if (G.D) Motor.iste(G.D, []); }
addEventListener('keydown', (e) => {
  // menüde Enter ana düğmedir: tam ekranda Tab çalışmaz, klavyeyle oynayan çocuk yine başlayabilsin
  if (e.key === 'Enter' && G.state === 'menu' && !e.repeat && document.activeElement === document.body) { e.preventDefault(); $('bPlay').click(); return; }
  if (e.code === 'KeyP' && !e.repeat) { if (G.state === 'playing') duraklat(); else devam(); return; }
  const y = TUS[e.code];
  if (y === undefined || G.state !== 'playing' || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  if (e.repeat || basili.includes(y)) return;
  Ses.init();
  basili.unshift(y); ilkAdim();
  Motor.dokun(G.D, y); Motor.iste(G.D, basili.slice());
});
addEventListener('keyup', (e) => {
  const k = basili.indexOf(TUS[e.code]);
  if (k < 0) return;
  basili.splice(k, 1);
  if (G.D && G.state === 'playing') Motor.iste(G.D, basili.slice());
});
addEventListener('blur', birakHepsi);

/* ── Parmak / fare: kayar kaymaz yön; dayanak parmağı izler; hızlı fiske yol ayrımına kadar götürür.
   Yönü en son kayan parmak verir: tableti tutan başparmak ya da ekrana konan avuç ötekini engellemez ── */
const ESIK = 14, KOL = 44;
function kolYonleri(dx, dy, onceki) {
  const ax = Math.abs(dx), ay = Math.abs(dy), yx = dx > 0 ? 1 : 3, yy = dy > 0 ? 2 : 0;
  // iki yön yakınsa eski eksende kal: köşeden kayarken titremesin
  const yatay = onceki === undefined ? ax >= ay : onceki % 2 ? ax * 1.2 >= ay : ax >= ay * 1.2;
  const Y = yatay ? [yx] : [yy];
  if (Math.min(ax, ay) > ESIK * 0.8 && Math.min(ax, ay) > Math.max(ax, ay) * 0.35) Y.push(yatay ? yy : yx);
  return Y;
}
function kolKur(e, suren) {
  const k = { x: e.clientX, y: e.clientY, bx: e.clientX, by: e.clientY, dx: 0, dy: 0, t0: performance.now(), yon: undefined, suren };
  kollar.set(e.pointerId, k);
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
  return k;
}
/** Yön bu parmağa geçer; ötekiler durdukları yerden yeniden kaymadıkça sayılmaz, kalkınca da adım attırmaz */
function kolDevral(k) {
  for (const o of kollar.values()) if (o !== k) Object.assign(o, { x: o.x + o.dx, y: o.y + o.dy, dx: 0, dy: 0, yon: undefined, suren: true });
  kol = k;
}
cv.addEventListener('pointerdown', (e) => {
  if (G.state !== 'playing' || e.button > 0) return;
  Ses.init();
  kolKur(e, false);
});
cv.addEventListener('pointermove', (e) => {
  if (G.state !== 'playing') return;
  // bölüm değişirken parmak ekranda kaldıysa kol bu noktadan yeniden kurulur
  const k = kollar.get(e.pointerId) || (e.buttons & 1 ? kolKur(e, true) : null);
  if (!k) return;
  let dx = e.clientX - k.x, dy = e.clientY - k.y;
  const b = Math.hypot(dx, dy);
  if (b > KOL) { k.x += dx * (1 - KOL / b); k.y += dy * (1 - KOL / b); dx = e.clientX - k.x; dy = e.clientY - k.y; }
  k.dx = dx; k.dy = dy;
  if (Math.hypot(dx, dy) < ESIK) return;
  if (kol !== k) kolDevral(k);
  const Y = kolYonleri(dx, dy, k.yon);
  k.yon = Y[0]; ilkAdim();
  Motor.iste(G.D, Y);
});
function kolBirak(e, tamam) {
  const k = kollar.get(e.pointerId), yonVeren = !!k && k === kol;
  if (!k) return;
  kollar.delete(e.pointerId);
  if (yonVeren) kol = null;
  if (!G.D || G.state !== 'playing') return;
  if (yonVeren) Motor.iste(G.D, []);
  if (!tamam) return;
  const sure = performance.now() - k.t0;
  if (yonVeren) { if (sure < 260) Motor.fiske(G.D, k.yon); return; }
  if (kol || k.suren || sure > 400) return;             // dokunma: Zıp'ın o yanına bir adım
  const p = Motor.konum(G.D.L, G.D.zip), dx = k.bx - Sahne.ex(p.x), dy = k.by - Sahne.ey(p.y);
  if (Math.hypot(dx, dy) < 12) return;
  ilkAdim(); Motor.dokun(G.D, Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
}
cv.addEventListener('pointerup', (e) => kolBirak(e, true));
cv.addEventListener('pointercancel', (e) => kolBirak(e, false));
cv.addEventListener('contextmenu', (e) => e.preventDefault());

/* ── Döngü: sabit adım ── */
function basla() { G.lastTs = performance.now(); if (!G.raf) G.raf = requestAnimationFrame(loop); }
function loop(ts) {
  const dt = clamp((ts - G.lastTs) / 1000, 0, 0.1);
  G.lastTs = ts;
  if (G.state === 'playing' || G.state === 'result') {
    G.t += dt; G.zipT += dt;
    if (G.state === 'playing') {
      if (G.basladi) {
        G.birikim += dt;
        while (G.birikim >= Motor.DT && G.state === 'playing') {
          G.birikim -= Motor.DT;
          Motor.adim(G.D);
          if (G.D.zip.y >= 0) G.yol += Motor.DT * 1.35;
          if (G.D.olaylar.length) olaylar();
        }
      } else for (const t of G.D.taslar) t.yas += dt;
    }
    if (G.balonT > 0 && (G.balonT -= dt) <= 0) G.balon = '';
    Sahne.ilerle(dt);
  }
  if (G.state === 'menu') { if (ts - G.menuCizim > 250) { G.menuCizim = ts; Sahne.ciz(null); } }   // menü durgun: pil harcanmasın
  else Sahne.ciz(G.D, { t: G.t, zipT: G.zipT, zip: G.zip, yol: G.yol, balon: G.balonT > 0 ? G.balon : '', kol, durgun: DURGUN.matches });
  G.raf = requestAnimationFrame(loop);
}

/* ── Düğmeler ── */
$('bPlay').addEventListener('click', () => { Ses.init(); startLevel(siradaki()); });
$('bPause').addEventListener('click', () => { if (G.state === 'playing') duraklat(); });
$('bResume').addEventListener('click', devam);
$('bBastan').addEventListener('click', () => startLevel(G.no));
$('bQuit').addEventListener('click', menuye);
$('endMenu').addEventListener('click', menuye);
EduKit.onHidden(() => { duraklat(); saveStats(); });
addEventListener('resize', yerlesim);
loadStats(); renderMenu(); yerlesim();
if (document.fonts && document.fonts.load) document.fonts.load('900 30px Nunito', 'ĞŞİ').catch(() => {});
Sahne.G.hazir.then(basla, basla);
