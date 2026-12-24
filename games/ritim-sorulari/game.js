'use strict';
/* Ritim Soruları — menü, şarkı akışı, ses, giriş, kayıt. Kurallar ve müziğin zamanı js/motor.js'te (DOM'suz), sahne js/cizim.js'te. */
/* global RitimMotor, RitimCizim, OyunGorsel */
const M = RitimMotor, C = RitimCizim, { V } = C;
const $ = (id) => document.getElementById(id);
const oge = (etiket, sinif, ...ic) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; e.append(...ic); return e; };
const ikon = (ad, sinif) => { const r = oge('img', sinif || ''); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };

/* ── Ses: müziğin saati motordadır; notalar en çok 0,2 sn önceden Web Audio'ya yazılır. Ses kurulamazsa oyun aynı hızda yürür ── */
const Ses = (() => {
  const { context } = EduKit.audio, ILERI = 0.2;
  const F = { G2: 98, C3: 130.81, G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25 };
  let cikis = null, kuyruk = [], fark = null, planT = 0, gurultu = null;
  /** İlk girişte bağlamı kurar; iPhone arka plandan dönünce ('interrupted') yeniden uyandırır */
  function init() {
    EduKit.audio.init();
    const x = context();
    if (x && x.state !== 'running') { const p = x.resume(); if (p && p.catch) p.catch(() => {}); }
  }
  const hazir = () => { const x = context(); return x && x.state === 'running' ? x : null; };
  function yol() { const x = context(); if (!cikis) { cikis = x.createGain(); cikis.connect(x.destination); } return cikis; }
  function osil(f, t, sn, ses, tur = 'sine', f2 = 0) {
    const x = context(), o = x.createOscillator(), g = x.createGain();
    o.type = tur; o.frequency.value = f; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + sn * 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ses, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + sn);
    o.connect(g); g.connect(yol()); o.start(t); o.stop(t + sn + 0.02);
  }
  function hisirti(t, sn, ses, tip, f) {
    const x = context();
    if (!gurultu) { gurultu = x.createBuffer(1, x.sampleRate * 0.5, x.sampleRate); const d = gurultu.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const b = x.createBufferSource(), g = x.createGain(), s = x.createBiquadFilter();
    b.buffer = gurultu; s.type = tip; s.frequency.value = f;
    g.gain.setValueAtTime(ses, t); g.gain.exponentialRampToValueAtTime(0.0001, t + sn);
    b.connect(s); s.connect(g); g.connect(yol()); b.start(t, Math.random() * 0.2); b.stop(t + sn + 0.02);
  }
  const ks = (ad, t, ses) => { const f = F[ad] * 2; osil(f, t, 0.5, 0.17 * ses); osil(f * 4, t, 0.08, 0.035 * ses); };        // bir oktav yukarıda: ksilofon tınısı
  const DAVUL = [
    (t, s) => { hisirti(t, 0.13, 0.16 * s, 'highpass', 1800); osil(190, t, 0.12, 0.20 * s, 'triangle', 150); },
    (t, s) => { osil(420, t, 0.14, 0.22 * s, 'sine', 300); hisirti(t, 0.03, 0.08 * s, 'bandpass', 2600); },
    (t, s) => { osil(210, t, 0.24, 0.30 * s, 'sine', 120); },
    (t, s) => { osil(130, t, 0.34, 0.40 * s, 'sine', 60); osil(260, t, 0.05, 0.08 * s, 'triangle'); },
  ];
  const simdi = () => context().currentTime;
  const guvenli = (is) => (...a) => { if (hazir()) { try { is(...a); } catch (e) { /* ses kurulamadı: oyun sessiz sürer */ } } };
  return {
    init,
    davul: guvenli((i, s = 1) => DAVUL[i](simdi(), s)),
    tok: guvenli(() => { const t = simdi(); osil(150, t, 0.16, 0.22, 'triangle', 90); osil(98, t + 0.09, 0.22, 0.16, 'sine', 80); }),
    zil: guvenli(() => { const t = simdi(); osil(1568, t, 0.35, 0.05); osil(2093, t + 0.05, 0.4, 0.04); }),
    sayi: guvenli((son) => osil(son ? 880 : 660, simdi(), 0.12, 0.10, 'triangle')),
    dugme: guvenli(() => osil(520, simdi(), 0.08, 0.06, 'triangle', 640)),
    alkis: guvenli(() => { const t = simdi(); for (let i = 0; i < 60; i++) hisirti(t + Math.random() * 2.2, 0.05, 0.03 + Math.random() * 0.04, 'bandpass', 900 + Math.random() * 1400); }),
    ekle(o) { for (const n of o.notalar) kuyruk.push({ t: n.t, nota: n.nota, ses: o.kisik ? 0.4 : 1, takim: o.takim }); },
    akor(t) { for (const n of ['C4', 'E4', 'G4', 'C5']) kuyruk.push({ t, nota: n, ses: 0.8, takim: false }); kuyruk.push({ t, davul: 3, ses: 0.9 }); },
    /** Her kare: motorun saatinden Web Audio saatine çeviri ve önümüzdeki 0,2 sn'nin notaları */
    planla: guvenli((O, coskun) => {
      const x = context(), f = x.currentTime - O.t;
      fark = fark === null || Math.abs(f - fark) > 0.03 ? f : fark + (f - fark) * 0.05;
      const son = O.t + ILERI, an = (t) => Math.max(x.currentTime, t + fark);
      kuyruk = kuyruk.filter((n) => {
        if (n.t > son) return true;
        if (n.t > O.t - 0.3) { if (n.davul !== undefined) DAVUL[n.davul](an(n.t), n.ses); else { ks(n.nota, an(n.t), n.ses); if (n.takim) { const u = F[n.nota]; osil(u, an(n.t), 0.4, 0.07, 'triangle'); hisirti(an(n.t), 0.05, 0.04, 'highpass', 5000); } } }
        return false;
      });
      if (planT < O.t - 0.3 || planT > son + 1) planT = O.t;
      for (const v of O.vuruslar(planT, son)) {                      // arkadaki çok kısık vuruş: ölçü başı pes davul, ötekiler fırça
        const t = an(v.t);
        if (v.no === 0) { osil(96, t, 0.20, 0.13, 'sine', 52); if (coskun) osil(F.C3, t, 0.34, 0.09, 'triangle'); } else { hisirti(t, 0.05, 0.022, 'highpass', 6500); if (coskun && v.no === Math.floor(O.s.vurus / 2)) osil(F.G2, t, 0.3, 0.08, 'triangle'); }
      }
      planT = son;
    }),
    /** Mola: planlanmış notalar susar, çalınmamış olanlar kuyrukta kalır */
    sus(t, sifirla) {
      if (cikis) { try { cikis.gain.setTargetAtTime(0, context().currentTime, 0.02); const e = cikis; setTimeout(() => e.disconnect(), 150); } catch (e) { /* kapalı bağlam */ } cikis = null; }
      if (sifirla) kuyruk = [];
      planT = t; fark = null;
    },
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
const STATS_KEY = 'ritim_stats';
let STATS = M.kayitOku(null);          // { plays, correct, best{1-4}, bestCombo, bolum{'1-1': yıldız}, son, tam }
async function loadStats() {
  try { const r = await window.storage.get(STATS_KEY); STATS = M.kayitOku(r && r.value); } catch (e) { /* depolama kapalı */ }
  if (G.durum === 'menu') { G.id = M.devamSarkisi(STATS); G.basamak = M.SARKI[G.id].basamak; menuCiz(); }
}
function saveStats() { try { const s = window.storage.set(STATS_KEY, JSON.stringify(STATS)); if (s && s.catch) s.catch(() => {}); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const G = { durum: 'menu', id: '1-1', basamak: 1, O: null, durakli: false, son: performance.now(), menuT: 0, davul: ['', '', '', ''], secili: -1, ipucu: 0, sonucT: 0, puan: 0, notaSira: 0, dikey: null };
const sarki = () => M.SARKI[G.id];
const DUGME = [0, 1, 2, 3].map((i) => {
  const d = oge('button', 'davul', oge('span', 'sayi'), oge('kbd', '', 'ASDF'[i]), ikon('tik', 'im tik'), ikon('carpi', 'im carpi'));
  d.type = 'button'; d.dataset.d = i;
  $('davullar').append(d);
  return d;
});
for (let i = 0; i < 12; i++) $('serit').append(oge('i'));
function ekran(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }

/** '24 sayısının 1/4'ü' → üst üste kesir; '?' ve sonuç renkli */
function yaz(kutu, metin, sonuc) {
  for (const p of String(metin).split(/(\d+\/\d+|\?)/).filter(Boolean)) {
    if (p === '?') kutu.append(oge('span', 'soruIsaret', '?'));
    else if (/^\d+\/\d+$/.test(p)) { const [a, b] = p.split('/'), k = oge('span', 'kesir', oge('i', '', a), oge('i', '', b)); k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${a} bölü ${b}`); kutu.append(k); } else kutu.append(p);
  }
  if (sonuc !== undefined) kutu.append(oge('b', 'sonuc', sonuc));
}

/* ── Menü: konser programı ── */
function menuCiz() {
  const B = $('basamaklar'), L = $('sarkilar');
  B.textContent = ''; L.textContent = '';
  for (const n of [1, 2, 3, 4]) {
    const b = M.BASAMAK[n], d = oge('button', 'basamak' + (n === G.basamak ? ' secili' : ''), oge('b', '', b.ad), oge('span', '', b.konu));
    d.type = 'button'; d.setAttribute('aria-pressed', String(n === G.basamak));
    d.addEventListener('click', () => { Ses.init(); Ses.dugme(); G.basamak = n; const ids = M.SIRA.filter((x) => x[0] === String(n) && M.acikMi(STATS, x)); G.id = ids.find((x) => !STATS.bolum[x]) || ids[0]; menuCiz(); });
    B.append(d);
  }
  for (const id of M.SIRA.filter((x) => x[0] === String(G.basamak))) {
    const s = M.SARKI[id], acik = M.acikMi(STATS, id), y = STATS.bolum[id] || 0, yl = oge('span', 'y');
    if (acik) for (let k = 0; k < 3; k++) yl.append(ikon('yildiz', k < y ? '' : 'bos')); else yl.append(ikon('kilit', 'kilit'));
    const d = oge('button', 'sarki' + (acik ? '' : ' kilitli') + (y ? ' calindi' : '') + (acik && id === G.id ? ' sira' : ''), oge('span', 'ad', s.ad), yl, oge('span', 'konu', s.konu));
    d.type = 'button'; d.disabled = !acik; d.dataset.id = id;
    d.setAttribute('aria-label', `${s.ad}, ${s.konu}` + (acik ? `, ${y} yıldız` : ', kilitli: önce önceki şarkıyı çal'));
    d.addEventListener('click', () => { Ses.init(); basla(id); });
    const kutu = oge('div', 'sarkiKutu', d);
    if (y) {                                                          // çalınmış şarkı baştan sona dinlenir
      const r = oge('img'), n = oge('button', 'dinle', r);
      r.src = OyunGorsel.yol('ritim-sorulari', 'nota_1'); r.alt = ''; n.type = 'button'; n.setAttribute('aria-label', `${s.ad} şarkısını dinle`); n.title = 'Dinle';
      n.addEventListener('click', () => { Ses.init(); basla(id, true); });
      kutu.append(n);
    }
    L.append(kutu);
  }
  const top = M.yildizToplam(STATS), sey = M.gecilen(STATS);
  $('oynaAd').textContent = STATS.plays ? `: ${sarki().ad}` : '';           // dar ekranda gizlenir, düğmede yalnız 'Oyna' kalır
  $('bOyna').setAttribute('aria-label', 'Oyna' + $('oynaAd').textContent);
  $('toplamlar').hidden = !top; $('toplamYildiz').textContent = `${top} / 48`; $('toplamSeyirci').textContent = V.loca.length ? `Seyirci ${sey} / 16` : `Şarkı ${sey} / 16`;
  C.olay.seyirci(sey);
  const alt = $('program').getBoundingClientRect().bottom; if (alt) V.menuAlt = alt;
}
function menuye() {
  Ses.sus(0, true);
  Object.assign(G, { durum: 'menu', O: null, durakli: false, secili: -1 });
  ['durVeil', 'sonVeil'].forEach((i) => $(i).classList.remove('show')); $('kutla').classList.remove('show'); $('sayim').classList.remove('show');
  G.id = M.devamSarkisi(STATS); G.basamak = sarki().basamak;
  C.olay.temizle(); C.menuModu(true); ekran('screen-menu'); menuCiz();
  $('bOyna').focus({ preventScroll: true });
}

/* ── Şarkı ── */
/** dinle: soru sorulmaz, şarkı baştan sona çalar; davullarla eşlik edilir */
function basla(id = G.id, dinle = false) {
  Ses.sus(0, true);
  G.id = id; G.basamak = sarki().basamak;
  Object.assign(G, { durum: 'oyun', O: new M.Oyun(id, { dinle }), durakli: false, vurusNo: 0, davul: ['', '', '', ''], secili: -1, ipucu: id === '1-1' && !STATS.bolum['1-1'] ? 1 : 0, sonucT: 0, puan: 0, notaSira: 0 });
  ['durVeil', 'sonVeil'].forEach((i) => $(i).classList.remove('show')); $('kutla').classList.remove('show'); $('sayim').classList.remove('show');
  C.dekor(G.basamak); C.oyunYukle(); C.olay.temizle(); C.olay.seyirci(M.gecilen(STATS));
  C.menuModu(false); C.perde(true, true); C.perde(false); $('screen-game').classList.add('kapali');
  ekran('screen-game'); simdi();
  [...$('serit').children].forEach((x) => { x.className = ''; x.textContent = ''; });
  gosterge();
  DUGME.forEach((d, i) => { d.firstChild.textContent = ''; d.setAttribute('aria-label', `Davul ${i + 1}`); });
  davulHal();
  const t = $('tabela'); t.className = ''; t.textContent = '';
  t.append(oge('span', '', sarki().ad), oge('span', 'alt', dinle ? 'Dinle, davullarla eşlik et!' : sarki().konu));
  tabelaSigdir();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
}
function gosterge() {
  const O = G.O;
  $('puan').textContent = O.puan; $('puanCip').hidden = O.dinle;
  $('seriCip').classList.toggle('gizli', O.seri < 3);
  [...$('serit').children].forEach((x, i) => { x.classList.toggle('simdi', i === O.isaret.length && O.i >= 0); });
  $('serit').setAttribute('aria-label', `12 ölçüden ${O.isaret.length} tanesi çalındı, ${O.dogru} tanesi doğru`);
}
function davulHal() {
  const O = G.O, acik = O && O.hal === 'soru' && O.t >= O.acik;
  DUGME.forEach((d, i) => { const h = G.davul[i]; for (const s of ['dogru', 'soluk', 'gizli', 'sonuk', 'hedef']) d.classList.toggle(s, h === s); d.classList.toggle('acik', !!acik); });
}
const olcer = document.createElement('canvas').getContext('2d');
olcer.font = '600 100px Fredoka, Nunito, sans-serif';
/** Yazı tabelaya sığana kadar küçülür. Yatay telefonda tabela alçaktır: solo'nun başlığı kutuların yanında durur */
function tabelaSigdir() {
  const t = $('tabela'), y = V.tabela, en = y.w - y.h * 0.62, yan = V.mod === 'yatik' && !!t.querySelector('.kutular');
  Object.assign(t.style, { left: y.x - y.w / 2 + 'px', top: y.y - y.h / 2 + 'px', width: y.w + 'px', height: y.h + 'px' });
  t.classList.toggle('yan', yan);
  let p = y.h * (yan ? 0.6 : t.querySelector('.kutular') ? 0.42 : t.querySelector('.alt') ? 0.38 : 0.56);
  for (let i = 0; i < 3; i++) {                                      // en küçük boya (14 px) dayanan yazı oranla küçülmez: bir daha ölçülür
    t.style.fontSize = p + 'px';
    const c = [...t.children], g = yan ? c[1].getBoundingClientRect().right - c[0].getBoundingClientRect().left : Math.max(...c.map((x) => Math.max(x.scrollWidth, x.offsetWidth)), 1);
    if (g <= en) break;
    p *= en / g;
  }
}
/** Tabela ve dört davul TEK soru nesnesinden, aynı anda basılır: ekranda eski sorunun yanıtı kalamaz */
function soruBas() {
  const O = G.O, q = O.q, t = $('tabela');
  O.acik = Math.max(O.acik, O.t + M.KILIT);                          // kare geciktiyse okuma payı soru GÖRÜNDÜĞÜ andan sayılır
  G.davul = ['', '', '', ''];
  t.className = ''; t.textContent = '';
  if (q.tur === 'solo') {
    const kutu = oge('span', 'kutular'), en = 0.3 + Math.max(...q.dizi.map((x) => (x.includes('/') ? 0 : olcer.measureText(x).width / 100)));
    kutu.style.setProperty('--en', Math.max(1.75, en) + 'em');                          // en uzun sayıya göre: kutular dolunca genişlemez
    q.dizi.forEach((x, i) => kutu.append(oge('span', 'kutu' + (i === 0 ? ' sirada' : ''))));
    t.append(oge('span', 'baslik', q.metin), kutu);
  } else { const s = oge('span', 'satir'); yaz(s, q.metin); t.append(s); }
  q.sayilar.forEach((x, i) => {
    const s = DUGME[i].firstChild;
    s.textContent = ''; yaz(s, x); s.dataset.sayi = x;
    DUGME[i].setAttribute('aria-label', `Davul ${i + 1}: ${x}`);
  });
  sayiBoyu(); tabelaSigdir(); davulHal();
}
function sayiBoyu() {
  DUGME.forEach((d) => { const s = d.firstChild, x = s.dataset.sayi || ''; s.style.fontSize = V.kd * (x.includes('/') ? 34 : x[0] === '%' ? (x.length > 3 ? 27 : 32) : x.length > 2 ? 33 : 40) + 'px'; });
}
/** Yanıt belli olunca tabela işlemi tamamlar: 7 × 8 = 56 */
function cozumBas(iyi) {
  const q = G.O.q, t = $('tabela');
  if (q.tur === 'solo') return;
  const s = oge('span', 'satir'), eksik = q.konu === 'eksik';
  t.textContent = ''; t.className = iyi ? 'dogru' : '';
  if (eksik) { const [a, b] = q.metin.split('?'); s.append(a, oge('b', 'sonuc', String(q.cevap)), b); } else yaz(s, q.metin.replace(' = ?', '') + ' = ', String(q.cevap));
  t.append(s); tabelaSigdir();
}
function seritYeri(i) { const r = $('serit').children[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

/** Motorun olayları → ekran ve ses */
function islet() {
  const O = G.O;
  if (!O) return;
  for (const o of O.olaylar()) {
    if (o.tip === 'soru') { soruBas(); gosterge(); } else if (o.tip === 'vurus') {
      const i = o.davul;
      if (o.sonuc === 'yanlis') { Ses.tok(); DUGME[i].classList.remove('titre'); void DUGME[i].offsetWidth; DUGME[i].classList.add('titre'); } else Ses.davul(i, o.sonuc === 'serbest' ? 0.7 : 1);
      C.olay.vurus(i, o.sonuc === 'dogru', o.tam);
      if (o.tam) Ses.zil();
      if (o.sonuc === 'dogru') C.olay.isilti(i);
    } else if (o.tip === 'nota') { Ses.ekle(o); for (const n of o.notalar) G.cubuk.push(n); } else if (o.tip === 'adim') {
      G.davul[o.davul] = 'dogru';
      const kutu = $('tabela').querySelectorAll('.kutu');
      if (kutu[o.k]) { kutu[o.k].className = 'kutu dolu'; yaz(kutu[o.k], O.q.dizi[o.k]); if (kutu[o.k + 1]) kutu[o.k + 1].className = 'kutu sirada'; }
      G.davul = G.davul.map((h) => (h === 'dogru' ? h : ''));
      davulHal();
    } else if (o.tip === 'yargi') {
      const x = $('serit').children[o.i], r = oge('img'), ad = o.iyi ? 'nota_' + (O.isaret[o.i].davul + 1) : 'nota_bos';
      r.src = OyunGorsel.yol('ritim-sorulari', ad); r.alt = ''; x.textContent = ''; x.append(r); x.className = 'dolu' + (o.iyi ? '' : ' hemen');
      if (o.iyi) { C.olay.seride(O.isaret[o.i].davul, ...seritYeri(o.i)); C.olay.puan(O.isaret[o.i].davul, O.puan - G.puan); }
      G.puan = O.puan;
      gosterge();
    } else if (o.tip === 'goster') {
      if (o.kacti) Ses.tok();
      G.davul = G.davul.map((h, i) => (h === 'dogru' ? h : i === o.hedef ? 'hedef' : i === o.davul ? 'soluk' : 'sonuk'));
      cozumBas(false); C.olay.saskin(); C.olay.goster(o.hedef); davulHal();
    } else if (o.tip === 'olcu') {
      if (O.q.tur !== 'solo') G.davul = [0, 1, 2, 3].map((i) => (i === O.q.dogru ? 'dogru' : 'gizli'));
      if (!o.kisik) cozumBas(true);
      davulHal();
    } else if (o.tip === 'dinleti') {
      const x = $('serit').children[o.i], r = oge('img');
      r.src = OyunGorsel.yol('ritim-sorulari', 'nota_' + (1 + o.i % 4)); r.alt = ''; x.append(r); x.className = 'dolu hemen';
    } else if (o.tip === 'sonuc') kaydet(o);
    else if (o.tip === 'alkis') kutla();
    else if (o.tip === 'sayim') { const s = $('sayim'); s.textContent = o.kalan; s.classList.add('show'); Ses.sayi(o.kalan === 1); } else if (o.tip === 'surdu') $('sayim').classList.remove('show');
    else if (o.tip === 'bitti') return bitti(o);
  }
}
/** Şarkının sonucu 12. ölçü yargılandığı ANDA, bir kez yazılır; kutlama yarıda kesilse de kayıt yerindedir */
function kaydet(z) {
  const once = M.gecilen(STATS);
  M.kayitIsle(STATS, z); saveStats();
  G.sonucT = G.O.t; G.yeniSeyirci = M.gecilen(STATS) > once;
  if (z.gecti) BilnetBridge.submitScore({ gameId: 'ritim-sorulari', score: z.puan, tier: sarki().basamak, stats: { correct: z.dogru, wrong: z.yanlis, maxCombo: z.enSeri } });
}
function kutla() {
  if (G.O.dinle) { C.olay.alkis(2.5); Ses.alkis(); return; }
  const z = G.O.sonuc, k = $('kutla');
  C.olay.alkis(4); C.olay.seyirci(M.gecilen(STATS), G.yeniSeyirci); Ses.alkis();
  Ses.akor(G.O.muzikSon);
  [...k.children].forEach((r, i) => r.classList.toggle('bos', i >= z.yildiz));
  k.classList.add('show');
  EduKit.toast(`${sarki().ad} tamam! ${z.dogru}\u00A0/\u00A012`, 3000);          // sayı iki satıra bölünmez
}
function bitti(z) {
  if (z.dinle) return menuye();
  const s = M.siradaki(z.id);
  if (z.gecti && s) return basla(s);
  G.durum = 'sonuc'; $('kutla').classList.remove('show');
  const L = $('sonListe'); L.textContent = '';
  $('sonVeil').classList.toggle('gecti', z.gecti);
  if (z.gecti) {
    const kalan = 16 - M.gecilen(STATS), top = M.yildizToplam(STATS);
    $('sonBas').textContent = kalan ? 'Büyük final tamam!' : 'Bütün konser tamam!';
    $('sonMetin').textContent = kalan ? `48 yıldızın ${top} tanesi senin. Çalınacak ${kalan} şarkı daha var.` : `16 şarkıyı da çaldın. 48 yıldızın ${top} tanesi senin.`;
  } else {
    $('sonBas').textContent = 'Bir daha dene!';
    $('sonMetin').textContent = `12 ölçünün ${z.dogru} tanesini bildin. 7 tane bilince şarkı tamam olur.` + (z.eksik.length ? ' Bunlara bir bak:' : '');
    [...new Set(z.eksik)].slice(0, 5).forEach((x) => {                     // sığmayanı listeSigdir gizler
      const li = oge('li'), [ad, dizi] = x.split(': ');
      yaz(li, ad);
      if (dizi) { const s = oge('span', 'dizi'); yaz(s, dizi); li.append(': ', s); }                             // sıralama iki satıra bölünmez
      L.append(li);
    });
  }
  $('bTekrarYazi').textContent = z.gecti ? 'Bir daha çal' : 'Bir daha dene';
  $('sonVeil').classList.add('show'); listeSigdir(); $('bTekrar').focus({ preventScroll: true });
}
/** Sığmayan örnek gizlenir: Menü her ekranda ve her yazı eninde (Linux, Android daha geniş çizer) kartın içinde kalır */
function listeSigdir() {
  const k = document.querySelector('#sonVeil .oy-kart'), L = [...$('sonListe').children];
  for (const x of L) x.hidden = false;
  for (let i = L.length - 1; i > 0 && k.scrollHeight > k.clientHeight + 1; i--) L[i].hidden = true;
}

/* ── Mola ── */
function duraklat() {
  if (G.durum !== 'oyun' || G.durakli) return;
  yurut();
  if (G.durum !== 'oyun') return;
  G.durakli = true; G.O.mola(); Ses.sus(G.O.t, false);
  $('sayim').classList.remove('show');
  $('durMetin').textContent = G.O.dinle ? `${sarki().ad} çalıyor.` : `${sarki().ad}. ${sarki().konu}.`;
  $('durVeil').classList.add('show'); $('bDevam').focus({ preventScroll: true });
}
function devam() {
  if (!G.durakli) return;
  G.durakli = false; $('durVeil').classList.remove('show'); simdi();
  G.O.devam(); islet();
  if (document.activeElement) document.activeElement.blur();
}

/* ── Giriş: dokunma, fare, klavye. Vuruş parmak DEĞDİĞİ anda sayılır; duran parmak ve kalkan parmak hiçbir şeyi etkilemez ── */
function vur(i) {
  Ses.init();
  if (G.durum !== 'oyun' || G.durakli) return;
  yurut();                                                          // motorun saati tam şu ana gelir
  if (G.durum !== 'oyun' || !G.O) return;
  G.O.vur(i); islet();
}
DUGME.forEach((d, i) => {
  d.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); G.secili = -1; vur(i); });
  d.addEventListener('click', (e) => { if (e.detail === 0) vur(i); });              // ekran okuyucu
});
$('screen-game').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) gec(); });
function gec() { if (G.durum === 'oyun' && !G.durakli && G.O.sonuc && G.O.sonuc.gecti && G.O.t > G.sonucT + 0.6) { G.O.atla(); islet(); } }
const TUS = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
addEventListener('keydown', (e) => {
  Ses.init();
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' || e.key === 'p' || e.key === 'P') { if (!e.repeat && G.durum === 'oyun') { if (G.durakli) devam(); else duraklat(); e.preventDefault(); } return; }
  const dugme = document.activeElement && document.activeElement.tagName === 'BUTTON' && !document.activeElement.classList.contains('davul');
  if (G.durum === 'menu') { if (e.key === 'Enter' && !dugme && !e.repeat) { e.preventDefault(); basla(); } return; }
  if (G.durum !== 'oyun' || G.durakli) return;
  if (TUS[e.code] !== undefined) { e.preventDefault(); if (!e.repeat) { G.secili = -1; vur(TUS[e.code]); } return; }
  const adim = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: V.mod === 'iki' ? -2 : 0, ArrowDown: V.mod === 'iki' ? 2 : 0 }[e.key];
  if (adim) { e.preventDefault(); G.secili = G.secili < 0 ? (adim > 0 ? 0 : 3) : Math.min(3, Math.max(0, G.secili + adim)); DUGME[G.secili].focus({ preventScroll: true }); return; }
  if ((e.key === ' ' || e.key === 'Enter') && !dugme) {
    e.preventDefault();
    if (e.repeat) return;
    const o = DUGME.indexOf(document.activeElement), i = o >= 0 ? o : G.secili;
    if (G.O.sonuc && e.key === 'Enter') gec(); else if (i >= 0) { G.secili = i; vur(i); }
  }
});
for (const t of ['pointerdown', 'pointerup']) addEventListener(t, () => Ses.init(), { capture: true, passive: true });      // Safari sesi parmak kalkınca açar
addEventListener('contextmenu', (e) => e.preventDefault());
for (const t of ['selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault());

/* ── Döngü ── */
G.cubuk = [];
function simdi() { const n = performance.now(), dt = Math.min(0.25, Math.max(0, (n - G.son) / 1000)); G.son = n; return dt; }
function yurut() { const dt = simdi(); if (G.O && G.durum === 'oyun' && !G.durakli) { G.O.ilerle(dt); islet(); } return dt; }
function dongu() {
  const dt = yurut(), O = G.O;
  G.menuT += dt;
  if (O && G.durum === 'oyun' && !G.durakli) {
    if (!O.sayim) Ses.planla(O, O.dinle || O.seri >= 4);
    G.cubuk = G.cubuk.filter((n) => { if (n.t > O.t) return true; if (n.t > O.t - 0.3) C.olay.nota(n.nota, G.notaSira++); return false; });
    if (O.hal === 'soru' && !DUGME[0].classList.contains('acik') && O.t >= O.acik) davulHal();
    if (G.ipucu && O.hal === 'soru' && O.i === 0 && O.t - O.soruT > 3) { G.ipucu = 0; C.olay.goster(O.q.dogru); }        // ilk soruda bekleyene tokmak doğru davulu gösterir
    if (O.hal === 'soru' && O.q.tur === 'solo' && G.id === '1-2' && O.adim === 0 && O.ilk && !G.soloGordu && O.t - O.soruT > 1.2) { G.soloGordu = true; C.olay.goster(O.q.sira[0]); }
    if (O.hal === 'kapanis' && O.sonraki - O.t < 0.45) C.perde(true);
    $('screen-game').classList.toggle('kapali', C.S.perdeH ? C.S.perde > 0.1 : C.S.perde > 0.45);
  }
  const bek = 0.6, faz = O ? O.vurusFaz() : (G.menuT % bek) / bek, no = O ? Math.floor((O.t - O.capa()) / O.s.vurusSn) : 0;
  if (O && O.dinle && O.hal === 'olcu' && !G.durakli && no !== G.vurusNo) { G.vurusNo = no; C.olay.eslik(no % 2 ? -1 : 1); }
  C.kare(G.durakli ? 0 : dt, { faz, vurusNo: no, acik: !!O && O.hal === 'soru' && O.t >= O.acik && !G.durakli, durum: G.davul, sure: O ? O.kalanSure() : null, secili: G.secili, coskun: !!O && (O.dinle || O.seri >= 4) });
  requestAnimationFrame(dongu);
}

/* ── Yerleşim ── */
function boyut() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), dik = h > w;
  if (G.dikey !== null && dik !== G.dikey) duraklat();                // ekran döndü
  G.dikey = dik;
  C.boyut($('arka'), $('cv'), w, h);
  document.body.classList.toggle('yatik', V.mod === 'yatik');
  DUGME.forEach((d, i) => {
    const p = V.davul[i], k = p.k, alt = V.mod === 'iki' && i < 2 ? 76 : 82;
    Object.assign(d.style, { left: p.x - 57 * k + 'px', top: p.y - 42 * k + 'px', width: 114 * k + 'px', height: (42 + alt - 6) * k + 'px' });
    d.firstChild.style.height = 84 * k + 'px'; d.children[1].style.top = (42 + (V.mod === 'yatik' ? 44 : 46)) * k + 'px'; d.children[1].style.fontSize = Math.max(16, 10 * k) + 'px';
  });
  const s = $('serit'), ust = document.querySelector('.ust');
  if (V.mod === 'tek') {
    const hs = Math.min(1.5, Math.max(0.9, V.s)), en = Math.min(w * 0.46, 620 * hs);
    ust.style.zoom = hs > 1.05 ? hs : ''; Object.assign(s.style, { left: (w - en) / 2 + 'px', width: en + 'px', top: 7 * hs + 'px', height: 44 * hs + 'px' });
  } else {
    ust.style.zoom = '';
    const en = V.mod === 'iki' ? Math.min(w - 16, 560) : Math.min(420, w * 0.5), y = V.mod === 'iki' ? (w < 360 ? 51 : 57) : V.tabela.h + 9;
    Object.assign(s.style, { left: (w - en) / 2 + 'px', width: en + 'px', top: y + 'px', height: (V.mod === 'iki' ? (w < 360 ? 30 : 32) : 28) + 'px' });
  }
  sayiBoyu(); if ($('tabela').firstChild) tabelaSigdir();
  if (G.durum === 'menu') menuCiz(); else if (G.durum === 'sonuc') listeSigdir();
  // geri sayım tabelayla davulların arasında durur: davuldaki sayılara karışmaz
  const ust_ = Math.max(V.tabela.y + V.tabela.h / 2, V.hud), alt_ = Math.min(...V.davul.map((d) => d.y - 42 * d.k));
  Object.assign($('sayim').style, { top: (ust_ + alt_) / 2 + 'px', fontSize: Math.min(170, (alt_ - ust_) * 0.8) + 'px' });
  $('kutla').style.top = ust_ + 5 + 'px'; $('kutla').style.setProperty('--yildiz', Math.min(w * 0.17, 180, Math.max(44, (alt_ - ust_) * 0.5)) + 'px');
}
addEventListener('resize', boyut);
$('bOyna').addEventListener('click', () => { Ses.init(); basla(); });
$('bDur').addEventListener('click', duraklat);
$('bDevam').addEventListener('click', () => { Ses.init(); devam(); });
$('bBastan').addEventListener('click', () => basla(G.id, G.O.dinle));
$('bTekrar').addEventListener('click', () => { Ses.init(); basla(); });
for (const i of ['bCik', 'bSonEv']) $(i).addEventListener('click', menuye);
EduKit.onHidden(duraklat);
C.onYukle(); C.menuModu(true); boyut(); menuCiz(); loadStats();
document.fonts.ready.then(() => { if (G.durum === 'menu') menuCiz(); else if ($('tabela').firstChild) tabelaSigdir(); }, () => {});
$('bOyna').focus({ preventScroll: true });
requestAnimationFrame(dongu);
setTimeout(C.oyunYukle, 1200);                                      // çocuk menüye bakarken sahnenin kalanı iner
