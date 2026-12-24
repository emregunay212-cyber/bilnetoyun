/* ============================================
   Kelime Balonu — akış: menü (dört ip) → bölüm (kelime kelime) → kutlama → sıradaki bölüm. Kurallar js/motor.js'te.
   --------------------------------------------
   Kural dokunuş ANINDA işler (M.vur), görüntü köpük tanesi varınca oynar: hızlı dokunan çocuğun ikinci dokunuşu yeni duruma göre yargılanır.
   Süre yok. Bütün beklemeler oyun saatiyle (sonra) yürür; molada ve sekme gizlenince saat durur.
   P harftir (Kelime Kurtarma'daki gibi): mola düğmeyle ya da sekme gizlenince açılır.
   ============================================ */
/* global EduKit, OyunGorsel, KBMotor, KBKelimeler, KBCizim */
'use strict';
const M = KBMotor, B = KBKelimeler, C = KBCizim, V = C.V;
const $ = (id) => document.getElementById(id), cv = $('cv'), c2 = cv.getContext('2d');
const RESIM = '../../assets/images/oyun/kelime-balonu/kelime/';
const PASTEL = ['#ffc9dd', '#ffe39a', '#c3eabf', '#bfe0fb', '#dccbf8', '#ffd2ab', '#b9ece2', '#f9c6ee'];
const GECIS = 2.3, ARA = 1.7, SERIT = 3.2;            // bölüm sonu → sıradaki bölüm · kelime arası · bölüm başındaki yazı, saniye
const gorun = (en) => 2.5 + 0.4 * Math.max(0, en.length - 4);   // yeni kelime EN AZ bu kadar saniye açık kalır (2-4. ip): 4 harf 2,5 · 8 harf 4,1

/* ── Ses ── */
const Ses = {
  init: () => EduKit.audio.init(),
  cal: (L, tip, v) => L.forEach(([f, t, d]) => EduKit.tone(f, d || 0.14, tip || 'triangle', v || 0.06, t)),
  ufle() { this.cal([[340, 0, 0.10], [430, 0.05, 0.10], [520, 0.10, 0.08]], 'sine', 0.035); },
  pit(n) { const f = 520 * 1.122 ** Math.min(n, 9); this.cal([[f, 0, 0.09]], 'triangle', 0.08); this.cal([[f * 2, 0.03, 0.10]], 'sine', 0.04); },
  yanlis() { this.cal([[247, 0, 0.16], [196, 0.12, 0.22]], 'sine', 0.06); },
  kapali() { this.cal([[300, 0, 0.07], [300, 0.10, 0.07]], 'sine', 0.045); },
  kelime() { this.cal([[523, 0.15], [659, 0.27], [784, 0.39], [1047, 0.51, 0.34]], 'triangle', 0.075); },
  bolum() { this.cal([[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36, 0.2], [1319, 0.52, 0.42]], 'triangle', 0.085); },
};
/** İngilizce okuma: yalnız cihazın kendi sesi varsa (uzak sesler metni sunucuya yollar); yoksa sessiz geçer */
function ingilizSes() { try { return ('speechSynthesis' in window) ? window.speechSynthesis.getVoices().find((v) => /^en/i.test(v.lang) && v.localService) || null : null; } catch (e) { return null; } }
function oku(yazi) {
  const v = ingilizSes();
  if (!v || sesKapali()) return;
  try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(yazi); u.lang = v.lang; u.voice = v; u.rate = 0.8; window.speechSynthesis.speak(u); } catch (e) { /* okuma isteğe bağlı */ }
}
function sus() { try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* yok */ } }
/** Hub'ın ses düğmesi kapalıysa okuma da susar (tonları hub kendisi kısar) */
function sesKapali() { try { const p = JSON.parse(localStorage.getItem('oyun_bahcesi_progress') || 'null'); return !!p && !!p.settings && p.settings.soundEnabled === false; } catch (e) { return false; } }
const dinleTazele = () => { $('bDinle').hidden = !ingilizSes(); };
try { if ('speechSynthesis' in window) window.speechSynthesis.addEventListener('voiceschanged', dinleTazele); } catch (e) { /* eski tarayıcı */ }

/* ── Kayıt ── */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  /** Beklemesiz yazar: sayfa kapanırken de tamamlanır */
  submitScore(p) {
    try {
      const q = JSON.parse(localStorage.getItem(this.QUEUE_KEY) || '[]');
      q.push({ ...p, ts: Date.now() });
      while (q.length > 50) q.shift();
      localStorage.setItem(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* depolama kapalı */ }
  },
};
const STATS_KEY = 'kelimebalonu_stats';
let S = M.kayit(null);                                // { plays, words, bubbles, best{1-4}, bolum{'1-1': yıldız}, son, ogrenilen[en] }
async function yukle() { try { const r = await window.storage.get(STATS_KEY); S = M.kayit(r && r.value); } catch (e) { /* depolama kapalı */ } if (G.durum === 'menu') { G.no = M.siradakiBolum(S); menuCiz(); } }
function yaz() { try { window.storage.set(STATS_KEY, JSON.stringify(S)); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ve oyun saati ── */
const G = { durum: 'menu', durdu: false, no: '1-1', ip: 1, oyunda: false, O: null, ort: null, hedef: null, yol: null, ipucu: null, el: null, elT: 0, gecis: null, dizi: 0, sakli: { bubbles: 0 } };
let IS = [], nesil = 0, sonTs = 0, imlec = null;      // imlec: klavyeyle seçilen köpük
const sonra = (sn, fn) => { IS.push({ kalan: sn, fn }); };
function saatAdim(dt) { const L = IS, n = nesil; IS = []; for (const i of L) { i.kalan -= dt; if (i.kalan > 0) IS.push(i); else i.fn(); if (nesil !== n) return; } }   // yeni bölüm açıldıysa eskinin işleri düşer
const oge = (ad, sinif, yazi) => { const e = document.createElement(ad); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; return e; };
const ikon = (ad, sinif) => { const r = oge('img', sinif || 'oy-ikon'); r.dataset.ikon = ad; r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
/** İnmeyen resim: ikonun yerine düz biçim gelir (oyun.css .duz-*), kelime resmi gizlenir; kırık resim simgesi hiç görünmez */
function inmedi(r) { const ad = r.dataset.ikon || r.dataset.duz; if (ad) r.replaceWith(oge('i', `duz-ikon duz-${ad}${r.classList.contains('bos') ? ' bos' : ''}`)); else r.classList.add('inmedi'); }
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) inmedi(e.target); }, true);
document.querySelectorAll('img[data-ikon], img[data-duz]').forEach((r) => { if (r.complete && !r.naturalWidth) inmedi(r); });   // bu dosyadan önce düşenler

/* ── Çamaşır ve mandal resimleri ── */
function giydir(e, bez, renk) { const u = C.parcaUrl(bez, renk); e.classList.toggle('duz', !u); e.style.backgroundImage = u; e.style.backgroundColor = u ? '' : renk || ''; }
function mandalGiy(m, i) { const u = C.parcaUrl('mandal_' + (i % 2)); if (u) { m.classList.add('resimli'); m.style.backgroundImage = u; } return m; }
const mandal = (i) => mandalGiy(oge('i', 'mandal'), i);
C.GORSEL.hazir.then(dokuGiydir, dokuGiydir);          // sayfalardan biri inmezse inenler kullanılır, eksikler düz şekildir
C.GORSEL.yukle('bez').then(dokuGiydir, () => {});
function dokuGiydir() { if (G.durum === 'menu') menuCiz(); else if (G.O) yuvaCiz(); document.querySelectorAll('#carsaf .mandal').forEach(mandalGiy); document.querySelectorAll('.yuva .mandal').forEach(mandalGiy); }
(function () {
  const kok = document.documentElement.style, r = new Image(), y = OyunGorsel.yol('kelime-balonu', 'carsaf');
  r.onload = () => { kok.setProperty('--carsaf', `url("${y}")`); $('carsaf').classList.add('resimli'); }; r.src = y;
  kok.setProperty('--ortu', `url("${OyunGorsel.yol('kelime-balonu', 'legen_kopuk_0')}")`);
})();

/* ── Menü ── */
function menuCiz() {
  const D = $('menuIpler'), y0 = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.no : '';
  D.replaceChildren(...B.IPLER.map((p) => {
    const k = oge('div', 'ip'), h = oge('h2', '', p.ad + ' '), d = oge('div', 'dizi'); h.append(oge('small', '', '· ' + p.harf)); k.append(h, d); d.append(oge('i', 'halat'));
    B.BOLUMLER.filter((b) => b.ip === p.no).forEach((b, i) => {
      const y = S.bolum[b.no] || 0, acik = M.acik(S, b.no), e = oge('button', 'bez ' + p.bez + (acik ? '' : ' kilitli') + (b.no === G.no ? ' siradaki' : ''));
      e.type = 'button'; e.dataset.no = b.no; e.disabled = !acik; giydir(e, p.bez, y ? PASTEL[(i + p.no * 2) % 8] : acik ? '' : '#dcd8e2'); e.append(mandal(i));
      if (acik) { e.append(oge('b', '', String(b.sira))); const L = oge('span', 'y'); for (let q = 0; q < 3; q++) L.append(ikon('yildiz', q < y ? '' : 'bos')); e.append(L); } else e.append(ikon('kilit', 'kilit'));
      e.setAttribute('aria-label', acik ? `${b.no}: ${b.ad}, ${y} yıldız` : `${b.no} kilitli`);
      e.addEventListener('click', () => { Ses.init(); basla(b.no); });
      d.append(e);
    });
    return k;
  }));
  if (y0) { const e = D.querySelector(`[data-no="${y0}"]`); if (e && !e.disabled) e.focus({ preventScroll: true }); }
  $('oynaYazi').textContent = 'Oyna: ' + G.no;
  const top = Object.values(S.bolum).reduce((a, v) => a + v, 0); $('toplam').textContent = `${top} / ${B.BOLUMLER.length * 3}`; $('toplamCip').hidden = !top;
  const n = S.ogrenilen.length; $('bDolap').hidden = !n; $('dolapSay').textContent = n; $('bDolap').setAttribute('aria-label', `Kelimelerim: ${n} kelime`);
}
/** Kelime dolabı: kurulan kelimeler kendi renginde, ötekiler soru işaretli */
function dolapAc() {
  Ses.init(); $('dolapSayi').textContent = `${S.ogrenilen.length} / ${Object.keys(B.TR).length}`;
  $('dolapListe').replaceChildren(...B.IPLER.flatMap((p) => {
    const d = oge('div', 'raf');
    d.append(...B.OBEK[p.no].flat().map((en, i) => {
      const var_ = S.ogrenilen.includes(en), e = oge(var_ ? 'button' : 'span', 'kelime' + (var_ ? '' : ' yok'));
      if (!var_) { e.append(oge('b', '', '?')); return e; }
      const r = oge('img'), b = oge('b', '', en); e.type = 'button'; e.style.backgroundColor = PASTEL[i % 8]; r.src = RESIM + en + '.svg'; r.alt = ''; r.draggable = false; b.lang = 'en'; e.append(r, b, oge('span', '', B.TR[en]));
      e.addEventListener('click', () => { e.classList.remove('salla'); void e.offsetWidth; e.classList.add('salla'); Ses.pit(i % 6); oku(en); });
      return e;
    }));
    return [oge('h3', '', `${p.ad} · ${p.harf}`), d];
  }));
  $('dolap').classList.add('show'); $('dolapListe').scrollTop = 0; $('bDolapKapa').focus({ preventScroll: true });
}
function dolapKapa() { sus(); $('dolap').classList.remove('show'); $('bDolap').focus({ preventScroll: true }); }
function menuye() {
  sus(); bildirimKapa(); IS = []; nesil++; G.durum = 'menu'; G.O = null; G.oyunda = false; G.durdu = false; sifirla(); C.temizle(); C.zipHis('zip_dur_0', 0);
  G.no = M.siradakiBolum(S); G.ip = B.bul(G.no).ip;
  for (const i of ['durPerde', 'sonPerde', 'serit', 'kutla', 'dolap']) $(i).classList.remove('show');
  $('ipler').hidden = $('ust').hidden = true; $('menu').hidden = false; menuCiz(); boyut();
}
const bildirimKapa = () => { const e = document.querySelector('.edu-toast'); if (e) e.classList.remove('show'); };
function sifirla() { Object.assign(G, { ort: null, hedef: null, yol: null, ipucu: null, el: null, gecis: null }); imlec = null; nisan = null; PR.clear(); }

/* ── Bölüm ── */
function basla(no) {
  sus(); bildirimKapa(); IS = []; nesil++; sifirla(); C.temizle(); C.zipHis('zip_dur_0', 0);
  const b = B.bul(no); G.no = no; G.ip = b.ip; G.durum = 'oyun'; G.oyunda = true; G.durdu = false; G.dizi = 0; G.sakli.bubbles = 0;
  for (const i of ['durPerde', 'sonPerde', 'serit', 'kutla']) $(i).classList.remove('show');
  $('menu').hidden = true; $('ipler').hidden = $('ust').hidden = false;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  C.yerlesim(cv, innerWidth, innerHeight, 5);
  G.O = M.basla(b, { sutun: V.sutun, boy: V.boy }, (Math.random() * 4294967296) >>> 0);
  for (const x of G.O.L) new Image().src = RESIM + x.en + '.svg';                                // bölümün resimleri önden iner
  $('bolumCip').textContent = no; $('puan').textContent = '0'; damlaCiz(true); dinleTazele();
  kelimeAc();
  if (b.serit) serit(b.serit, SERIT);
}
function serit(s, sn) { const e = $('serit'); e.textContent = s; e.classList.add('show'); const im = {}; e._im = im; sonra(sn, () => { if (e._im === im) e.classList.remove('show'); }); }
function kelimeAc() {
  const O = G.O, k = O.kel, tanis = k.bicim === 'tanis', r = $('resim');
  sifirla(); G.dizi = 0;
  $('carsaf').classList.remove('bitti', 'ruzgar');
  $('tr').textContent = k.tr;
  r.classList.remove('inmedi'); r.src = RESIM + k.en + '.svg'; r.hidden = O.b.resimsiz; r.alt = O.b.resimsiz ? '' : k.tr;
  ortu(!tanis);
  boyut(); yuvaCiz(); C.kur(O.T.b);
  if (tanis) { oku(k.en); if (O.b.ip > 1) ortSay(gorun(k.en) + (O.b.serit && !O.k ? SERIT : 0), O.b.sira === 1 && !O.k); }   // alttaki yazıyı okuyan çocuk kelimeyi kaçırmasın
  if (O.b.no === '1-1' && O.k === 0 && !S.bolum['1-1']) { G.el = M.dogruKopuk(O); G.elT = C.saat + 0.5; soluk(O.kalan[0].i, O.kalan[0].h); }
}
/* Yeni kelime (2-4. ip): çocuk okuyup ilk harfi vurana kadar açık durur, sonra köpük örter. Göze dokununca yeniden görünür; ceza yok.
   Göz yalnız yeni kelimededir: "hatırla", "eksik harf" ve "kendin kur"da kelime sorulur, gösterilmez */
function ortu(var_) { const k = G.O.kel; $('enKutu').classList.toggle('ortulu', var_); $('en').textContent = var_ ? '' : k.en; $('bBak').hidden = !var_ || k.bicim !== 'tanis'; }
function ortSay(sn, ilk) { const im = G.ort = { doldu: false, ilk }; sonra(sn, () => { im.doldu = true; if (G.ort === im) ortDene(); }); }
function ortDene() {
  const O = G.O, q = G.ort;
  if (!q || !q.doldu || O.durum !== 'oyun' || O.kalan.length === O.yuva.length) return;                     // süre dolmadı, kelime bitti ya da daha başlamadı
  G.ort = null; ortu(true); if (q.ilk) serit('Unutursan göze dokun', SERIT);
}
function bak() { if (!oynanir()) return; const en = G.O.kel.en; $('serit').classList.remove('show'); ortu(false); sigdir(); oku(en); ortSay(gorun(en)); G.O.bekleme = 0; }
/** Mendiller: dolu harf, hazır verilen harf, sıradaki boş */
function yuvaCiz() {
  const O = G.O, D = $('yuvalar'), bez = B.IPLER[O.b.ip - 1].bez, si = O.kalan.length ? O.kalan[0].i : -1;
  if (D.children.length !== O.yuva.length || D.dataset.en !== O.kel.en + O.k) {
    D.dataset.en = O.kel.en + O.k;
    D.replaceChildren(...O.yuva.map((y, i) => { const e = oge('div', 'yuva ' + bez), h = oge('span'); h.lang = 'en'; e.style.setProperty('--i', i); e.append(mandal(i), h); return e; }));
  }
  O.yuva.forEach((y, i) => {
    const e = D.children[i], ucuyor = e.dataset.yolda === '1', dolu = y.dolu && !ucuyor;
    giydir(e, bez, dolu ? (y.hazir ? '#d9deee' : PASTEL[i % 8]) : '');
    if (dolu) { e.lastChild.textContent = y.h; e.classList.remove('soluk'); }
    e.classList.toggle('sira', i === si); e.classList.toggle('dolu', dolu);
  });
}
function soluk(i, h) { const e = $('yuvalar').children[i]; if (e && !e.classList.contains('dolu')) { e.classList.add('soluk'); e.lastChild.textContent = h; } }
function damlaCiz(ilk) {
  const O = G.O, D = $('damlaCip');
  if (D.children.length !== O.b.damla) D.replaceChildren(...Array.from({ length: O.b.damla }, () => ikon('damla', '')));
  [...D.children].forEach((r, i) => r.classList.toggle('bos', i >= O.damla));
  D.classList.toggle('son', O.damla <= 1); D.setAttribute('aria-label', `${O.damla} damla sabun suyu kaldı`);
  if (!ilk && D._n > O.damla) { D.classList.remove('azaldi'); void D.offsetWidth; D.classList.add('azaldi'); } D._n = O.damla;
}

/* ── Atış ── */
const yolu = { iz: '', y: null };
function yolBul(b) { const O = G.O, iz = [b.id, O.k, O.adim, O.T.b.length, O.w, O.boy].join(); if (yolu.iz !== iz) { yolu.iz = iz; yolu.y = M.yol(O.T, b); } return yolu.y; }
const oynanir = () => G.durum === 'oyun' && !G.durdu && G.O && G.O.durum === 'oyun';
/** Köpüğe üfle. y verilmezse yol aranır; yol yoksa ceza yok */
function at(b, y) {
  const O = G.O; y = y || yolBul(b);
  if (!y) { C.sars(b); Ses.kapali(); const [x, yy] = C.yeri(b); C.etiket('Önü kapalı', x, yy - V.D * 0.75, 1.1, '#5d4f74'); O.bekleme = 0; return; }
  const L = M.vur(O, b);
  if (!L.length) return;
  G.yol = G.hedef = null; G.el = null; imlec = null;
  if (L[0].tip !== 'yanlis') G.ipucu = null;
  for (const o of L) {                                                                           // harf değişen köpük hemen köpürür: çocuk hep doğru harfi görür
    if (o.tip === 'takas') o.kopukler.forEach(C.degis);
    if (o.tip === 'patladi' || o.tip === 'ikiz') o.yuvalar.forEach((i) => { const e = $('yuvalar').children[i]; if (e) e.dataset.yolda = '1'; });
    if (o.tip === 'kelimeBitti') { if (!S.ogrenilen.includes(o.kelime.en)) S.ogrenilen.push(o.kelime.en); S.words++; S.bubbles += O.kopuk - G.sakli.bubbles; G.sakli.bubbles = O.kopuk; }
    if (o.tip === 'bolumBitti') kazan(O, o.yildiz); else if (o.tip === 'bitti') S.plays++;
  }
  if (L.some((o) => o.tip === 'kelimeBitti' || o.tip === 'bitti')) yaz();
  Ses.ufle(); C.ates(y.noktalar, () => oynat(L)); yuvaCiz();
}
/** Bölüm son harfin atıldığı anda kazanılır; kutlama beklenmez */
function kazan(O, yildiz) {
  S.plays++; S.best[O.b.ip] = Math.max(S.best[O.b.ip] || 0, O.puan); S.son = O.b.no;
  if (yildiz > (S.bolum[O.b.no] || 0)) S.bolum[O.b.no] = yildiz;
  BilnetBridge.submitScore({ gameId: 'kelime-balonu', score: O.puan, tier: O.b.ip, stats: { words: O.kelime, bubblesPopped: O.kopuk, correct: O.dogru, wrong: O.yanlis } });
}
/** Köpük tanesi vardı: olaylar sırayla görünür */
function oynat(L) {
  const O = G.O;
  if (!O) return;
  for (const o of L) {
    if (o.tip === 'patladi' || o.tip === 'ikiz') {
      Ses.pit(G.dizi++); if (o.tip === 'ikiz') { Ses.pit(G.dizi++); const [x, y] = C.konum(o.kopukler[0]); C.etiket(`İkiz ${o.harf}!`, x, y - V.D * 0.7, 1.1, '#b52e72'); }
      o.kopukler.forEach((b, i) => { const p = C.patlat(b, i * 0.06), e = $('yuvalar').children[o.yuvalar[i]]; if (!p || !e) return; const k = e.getBoundingClientRect(); C.harfUcur(b.h, p[0], p[1], k.left + k.width / 2, k.top + k.height * 0.52, () => kondu(o.yuvalar[i], b.h, O.k), i * 0.06); }); ortDene();
    } else if (o.tip === 'uctu') { o.kopukler.forEach(C.ucur); const [x, y] = C.konum(o.kopukler[0]); if (o.kopukler.length > 1) C.etiket(`${o.kopukler.length} köpük uçtu`, x, y, 1.0, '#2f6f9a'); } else if (o.tip === 'yanlis') {
      C.sars(o.b); Ses.yanlis(); C.zipHis('zip_sasir', 0.9); damlaCiz(); soluk(o.yuva, o.dogru);
      const [x, y] = C.yeri(o.b), dk = M.dogruKopuk(O); C.etiket(`${o.vurulan} değil, ${o.dogru}`, x, y + (y - V.D < V.by ? V.D * 0.8 : -V.D * 0.75), 1.5, '#8a3412', dk && C.yeri(dk));
      if (O.ipucu) G.ipucu = M.dogruKopuk(O);
    } else if (o.tip === 'bitti') sonra(1.3, kaldi); else if (o.tip === 'kelimeBitti') bosalincaya(() => kelimeSonu(o, L.find((q) => q.tip === 'bolumBitti')));
  }
}
function bosalincaya(fn) { const O = G.O; if (C.mesgul) sonra(0.03, () => { if (O === G.O) bosalincaya(fn); }); else fn(); }
function kondu(i, h, k) {
  if (!G.O || G.O.k !== k) return;
  const e = $('yuvalar').children[i]; if (!e) return;
  delete e.dataset.yolda; yuvaCiz(); e.classList.remove('kondu'); void e.offsetWidth; e.classList.add('kondu');
  const r = e.getBoundingClientRect(); C.serp('parilti', 4, r.left + r.width / 2, r.top + r.height / 2, V.D * 1.6);
}
function kelimeSonu(o, bolum) {
  const O = G.O, k = o.kelime;
  o.kopukler.forEach((b, i) => { C.patlat(b, 0.05 + i * 0.03); if (i % 3 === 0) EduKit.tone(620 + 40 * i, 0.06, 'triangle', 0.035, 0.05 + i * 0.03); });
  $('serit').classList.remove('show'); Ses.kelime(); C.zipHis('sevinc', 1.5); damlaCiz(); $('puan').textContent = O.puan;
  ortu(false); $('resim').hidden = false; $('resim').alt = k.tr; sigdir();
  const cr = $('carsaf'); cr.classList.add('bitti', 'ruzgar'); [...$('yuvalar').children].forEach((e) => { e.classList.remove('kondu'); e.classList.add('ruzgar'); });
  sonra(0.45, () => oku(k.en));
  const y = $('yuvalar').getBoundingClientRect(); C.serp('konfeti', 12, y.left + y.width / 2, y.top + y.height / 2, V.D * 4.5);
  C.etiket('+' + o.puan, V.ring.x, V.ring.y - V.D * 1.5, 1.2, '#b52e72');
  if (bolum) return sonra(1.35, () => bolumSonu(bolum.yildiz));
  const im = {}; G.gecis = { im, t: C.saat }; sonra(ARA, () => { if (G.gecis && G.gecis.im === im) sonrakiKelime(); });
}
function sonrakiKelime() { G.gecis = null; if (G.O && G.O.durum === 'ara') { M.sonraki(G.O); kelimeAc(); } }
function bolumSonu(yildiz) {
  const O = G.O, i = B.BOLUMLER.indexOf(O.b), s = B.BOLUMLER[i + 1];
  Ses.bolum(); C.zipHis('sevinc', 4); C.yaprakYagdir(26);
  $('kutla').replaceChildren(...[0, 1, 2].map((q) => ikon('yildiz', q < yildiz ? '' : 'bos'))); $('kutla').classList.add('show');
  if (!s) return sonra(GECIS, sonKart);
  EduKit.toast(`Bölüm tamam! Sıradaki: ${s.no.replace('-', '-\u2060')} ${s.ad}`, GECIS * 1000);
  sonra(GECIS, () => basla(s.no));
}

/* ── Kartlar ── */
function kart(bas, metin, tekrar) { $('sonBas').textContent = bas; $('sonMetin').textContent = metin; $('tekrarYazi').textContent = tekrar; $('kutla').classList.remove('show'); $('sonPerde').classList.add('show'); $('bTekrar').focus({ preventScroll: true }); }
function kaldi() {
  const k = G.O.kel; sus();
  $('sonKelime').hidden = false; $('sonResim').classList.remove('inmedi'); $('sonResim').src = RESIM + k.en + '.svg'; $('sonEn').textContent = k.en; $('sonTr').textContent = k.tr;
  kart('Köpük bitti, yeniden çırpalım!', 'Doğru yazılışına bak, sonra bir daha kur.', 'Bir daha dene'); G.durum = 'son';
}
function sonKart() {
  const n = Object.keys(S.bolum).length, top = Object.values(S.bolum).reduce((a, v) => a + v, 0), eksik = B.BOLUMLER.length - n;
  $('sonKelime').hidden = true;
  kart(eksik ? 'Son bölümü geçtin!' : 'Bütün çamaşırlar mis gibi!', eksik ? `Avluda ${eksik} bölüm daha seni bekliyor.` : `24 bölümü bitirdin, 64 kelime kurdun. ${top} yıldızın var.`, 'Bir daha oyna'); G.durum = 'son';
}
function durdur() { if (G.durum !== 'oyun' || G.durdu) return; G.durdu = true; sus(); nisan = null; PR.clear(); G.yol = G.hedef = null; $('durPerde').classList.add('show'); $('bDevam').focus({ preventScroll: true }); }
function devam() { G.durdu = false; $('durPerde').classList.remove('show'); $('bDevam').blur(); }

/* ── Giriş: her parmak ayrı izlenir ── köpüğe basınca hemen atış; boş yerden sürükleyince nişan, bırakınca atış */
const PR = new Map(); let nisan = null;                // nisan: nişan alan parmağın kimliği
const ESIK = 12, DURAN = 0.7;                          // bu kadar piksel kayınca nişandır; bu kadar saniye kıpırdamayan parmak tableti tutuyordur
function nisanAl(x, y) { const a = C.aci(x, y); if (a === null) { G.yol = G.hedef = null; return; } G.yol = M.atis(G.O.T, a); G.hedef = G.yol.hedef; }
cv.addEventListener('pointerdown', (e) => {
  Ses.init();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (G.gecis && !G.durdu && C.saat - G.gecis.t > 0.4) return sonrakiKelime();
  if (!oynanir()) return;
  const b = C.bul(G.O.T.b, e.clientX, e.clientY);
  if (b) { G.yol = G.hedef = null; nisan = null; at(b); return; }
  PR.set(e.pointerId, { x: e.clientX, y: e.clientY, t: C.saat, suruyor: false }); nisan = e.pointerId; G.O.bekleme = 0;
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
});
cv.addEventListener('pointermove', (e) => {
  if (!oynanir()) return;
  const p = PR.get(e.pointerId);
  if (!p) {
    if (e.pointerType !== 'mouse' || e.buttons) return;                                          // fare gezerken yol görünür
    const b = C.bul(G.O.T.b, e.clientX, e.clientY); imlec = null;
    if (b) { const y = yolBul(b); G.yol = y; G.hedef = y ? b : null; } else nisanAl(e.clientX, e.clientY);
    return;
  }
  if (nisan !== e.pointerId) return;
  if (!p.suruyor) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < ESIK) return; if (e.pointerType !== 'mouse' && C.saat - p.t > DURAN) { nisan = null; return; } p.suruyor = true; }
  nisanAl(e.clientX, e.clientY);
});
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && nisan === null) G.yol = G.hedef = null; });
function birak(e, iptal) {
  const p = PR.get(e.pointerId); PR.delete(e.pointerId);
  if (nisan !== e.pointerId) return;
  nisan = null;
  const y = G.yol; G.yol = G.hedef = null;
  if (!p || !p.suruyor || iptal || !oynanir() || !y || !y.hedef || !G.O.T.b.includes(y.hedef)) return;   // hareketsiz basıp bırakmak ve Zıp'ın altına çekmek atmaz
  at(y.hedef, y);
}
cv.addEventListener('pointerup', (e) => birak(e, false)); cv.addEventListener('pointercancel', (e) => birak(e, true));
/* Bir parmak ekranda dururken tarayıcı öbür parmaktan "click" üretmez: düğmeler yine çalışsın. Üstünde uzun duran parmak kalkınca basmış sayılmaz */
let ikinci = null, ikinciSon = { an: -1e4, x: 0, y: 0 };
const dugmesi = (e) => { const d = document.elementFromPoint(e.clientX, e.clientY); return d && d.closest('button:not(:disabled)'); };
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) ikinci = { id: e.pointerId, d: dugmesi(e), t: e.timeStamp }; });
addEventListener('pointerup', (e) => { const q = ikinci; if (!q || e.pointerId !== q.id) return; ikinci = null; if (q.d && q.d === dugmesi(e) && e.timeStamp - q.t < 900) { q.d.click(); ikinciSon = { an: performance.now(), x: e.clientX, y: e.clientY }; } });
addEventListener('click', (e) => { if (e.isTrusted && e.detail && performance.now() - ikinciSon.an < 350 && Math.hypot(e.clientX - ikinciSon.x, e.clientY - ikinciSon.y) < 24) {   // aynı dokunuşun yankısı
  e.stopImmediatePropagation(); e.preventDefault(); } }, true);
addEventListener('contextmenu', (e) => e.preventDefault());

/** Klavyenin gezdiği köpükler: yolu olanlar, soldan sağa */
const gezilen = () => { const E = M.erisim(G.O.T); return G.O.T.b.filter((b) => E.has(b)).sort((a, b) => M.yer(a).x - M.yer(b).x || a.r - b.r); };
function harfTusu(h) {
  const O = G.O, L = O.T.b.filter((b) => b.h === h), E = M.erisim(O.T);
  if (!L.length) { Ses.kapali(); C.etiket(`${h} burada yok`, V.ring.x, V.ring.y - V.D * 0.9, 1.1, '#5d4f74'); return; }
  at(L.slice().sort((a, b) => (E.get(b) || 0) - (E.get(a) || 0)).find((b) => M.yol(O.T, b)) || L[0]);
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const odak = document.activeElement, dugme = odak && odak.tagName === 'BUTTON' && odak.getClientRects().length > 0, sec = e.key === 'Enter' || e.key === ' ', yon = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
  if (G.durum === 'menu') {
    if ($('dolap').classList.contains('show')) return;                                            // dolapta Tab, Enter ve kaydırma tarayıcının işi
    if (sec && !dugme && !e.repeat) { e.preventDefault(); $('bOyna').click(); } else if (yon) { const L = [...document.querySelectorAll('.bez:not(:disabled)')], i = L.indexOf(odak); L[(i < 0 ? Math.max(0, L.findIndex((x) => x.dataset.no === G.no)) : i + yon + L.length) % L.length].focus({ preventScroll: true }); e.preventDefault(); }
    return;
  }
  if (sec && dugme) return;                                                                      // kartlardaki ve moladaki düğme kendisi çalışır
  if (G.gecis && !G.durdu && !e.repeat && (sec || e.key.length === 1) && C.saat - G.gecis.t > 0.4) { e.preventDefault(); return sonrakiKelime(); }
  if (!oynanir()) return;
  if (yon) {
    Ses.init(); e.preventDefault(); const L = gezilen(); if (!L.length) return;
    const i = L.indexOf(imlec); imlec = i < 0 ? L.reduce((a, b) => (Math.abs(C.yeri(b)[0] - V.ring.x) < Math.abs(C.yeri(a)[0] - V.ring.x) ? b : a)) : L[(i + yon + L.length) % L.length];
    G.hedef = imlec; G.yol = yolBul(imlec); G.O.bekleme = 0; return;
  }
  if (sec) { e.preventDefault(); if (e.repeat) return; Ses.init(); const b = imlec && G.O.T.b.includes(imlec) ? imlec : null; if (b) at(b); return; }
  const h = e.key === 'ı' || e.key === 'I' || e.key === 'İ' ? 'i' : e.key.toLowerCase();
  if (/^[a-z]$/.test(h) && !e.repeat) { Ses.init(); e.preventDefault(); harfTusu(h); }
});

/* ── Yerleşim ── */
/** Uzun kelime dar çarşafa sığmazsa yazı küçülür (en az 14 px; ölçülen ekranlarda gerekmez) */
function sigdir() {
  const k = $('carsaf'), y = $('carsafYazi'); y.style.zoom = '';
  for (const e of [$('en'), $('tr')]) e.style.fontSize = '';
  if (!k.classList.contains('dikey')) return;
  const en = k.clientWidth;
  for (const e of [$('en'), $('tr')]) { let f = parseFloat(getComputedStyle(e).fontSize); while (e.getBoundingClientRect().width > en && f > 14) { f -= 1; e.style.fontSize = f + 'px'; } }
}
const kutula = (e, r) => { if (!r) { e.hidden = true; return; } e.hidden = false; e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w ? r.w + 'px' : ''; if (r.h) e.style.height = r.h + 'px'; };
function boyut() {
  const w = innerWidth, h = innerHeight, O = G.O, K = C.yerlesim(cv, w, h, O && O.kel ? O.kel.en.length : 3, G.durum === 'menu'), kok = document.documentElement.style, sin = document.body.classList;
  for (const m of ['dik', 'genis', 'yatik']) sin.toggle(m, V.mod === m);
  sin.toggle('dar', w < 360); sin.toggle('ince', V.mod === 'dik' && !V.kisa && w < 375); sin.toggle('bassiz', V.mod === 'dik' && h < 396); sin.toggle('yanda', V.yanda); sin.toggle('kisa', V.kisa); sin.toggle('kisacik', V.mod === 'dik' && h < 470); sin.toggle('darsol', !!K.sol && K.sol < 190); sin.toggle('buyuk', Math.min(w / 1.2, h) > 880);
  for (const [a, v] of [['--mn', K.mn], ['--yw', K.yuva.yw], ['--yh', K.yuva.yh], ['--yb', K.yuva.yb], ['--yf', K.yf]]) kok.setProperty(a, v + 'px');
  kok.setProperty('--ck', K.ck.toFixed(3)); if (K.sol) kok.setProperty('--sol', K.sol + 'px');
  const c = $('carsaf'); kutula(c, K.carsaf); c.classList.toggle('dikey', !!K.carsaf.dikey);
  if (!K.carsaf.w) { c.style.left = '0'; c.style.right = '0'; c.style.margin = '0 auto'; c.style.width = 'fit-content'; } else { c.style.right = ''; c.style.margin = ''; }
  kutula($('halat1'), K.halat1); kutula($('halat2'), K.halat2);
  const y = $('yuvalar'); y.style.left = K.yuva.x + 'px'; y.style.top = K.yuva.y + 'px'; y.style.width = K.yuva.w + 'px';
  const s = $('serit').style; s.bottom = Math.round(h - V.ring.y + 15 * V.kz) + 'px'; s.left = V.ring.x + 'px'; kok.setProperty('--tx', V.ring.x + 'px'); kok.setProperty('--tb', Math.round(h - V.ring.y + 26 * V.kz) + 'px'); s.maxWidth = Math.round(V.mod === 'dik' ? w - 20 : V.sutun * V.D) + 'px';   // Zıp'ın hemen üstü: köpükler de Zıp da görünür
  if (O && O.T) { const t = M.yenidenDiz(O, V.sutun, V.boy); if (t) t.forEach(C.degis); if (G.ipucu) G.ipucu = M.dogruKopuk(O); if (G.el) G.el = M.dogruKopuk(O); G.yol = G.hedef = null; sigdir(); }
  const k = $('kutla').style, yb = Math.round(Math.max(62, Math.min(V.D * 1.75, 190))); k.left = V.ring.x + 'px'; k.top = Math.round(Math.max(V.by + 4, Math.min((V.by + V.ring.y) / 2 - yb * 0.75, V.ring.y - 26 * V.kz - (w < 360 ? 66 : 52) - yb * 1.28))) + 'px'; kok.setProperty('--yildiz', yb + 'px');
  menuBoyut(w, h, kok);
}
/** Menü: dört ip dikte alt alta, genişte ikişer. Çamaşır boyu kalan yere göre (en az 44 px) */
function menuBoyut(w, h, kok) {
  const cik = V.mod === 'dik' && h < 470;                                    // telefonda adres çubuğu açıkken kalan yer: başlık ve aralıklar daralır
  const sut = V.mod === 'dik' ? 1 : 2, sat = 4 / sut, u = Math.max(1, Math.min(2, Math.min(w / (sut === 1 ? 390 : 1100), h / 700))), bas = V.mod === 'yatik' ? (h < 300 ? 26 : 32) : cik ? (h < 396 ? 0 : 23) : Math.round(Math.min((h < 600 ? 32 : 40) * u, sut === 1 ? w * 0.083 : 99));
  const if_ = V.mod === 'yatik' ? 15 : cik ? 14 : Math.round((h < 600 ? 15 : 17) * u), oyna = cik ? 53 : (V.mod === 'yatik' ? 50 : 66 * u) + 12, alt = V.mod === 'yatik' || cik ? 4 : V.yanda ? 14 : Math.max(24, Math.min(h * 0.24, V.kz * 58));
  const bg = Math.round(V.mod === 'yatik' && w < 640 ? 1 : 4 * u), mg = V.mod === 'yatik' ? 4 : cik ? 2 : h < 600 ? 5 : Math.round(10 * u), satir = if_ * 1.15 + 3 + (cik ? 1 : 4) + 9 + mg, ust = cik ? 14 : 26;
  const bz = Math.floor(Math.max(44, Math.min((h - bas - ust - oyna - alt) / sat - satir, (w - 24 - (sut - 1) * 24) / sut / 6.3 - bg, Math.max(112, h * 0.135))));
  const kalan = h - bas - ust - oyna - alt - sat * (bz + satir), aral = V.mod === 'yatik' ? 0 : Math.max(0, Math.min(kalan / (sat + 1), 26 * u)); kok.setProperty('--ma', (w < 600 && sut === 2 ? 12 : Math.round(bz * 0.55)) + 'px');
  for (const [a, v] of [['--bz', bz], ['--bg', bg], ['--mg', Math.round(mg + aral)], ['--hf', bas], ['--if', if_], ['--mu', V.mod === 'yatik' || cik ? 2 : Math.round(8 + aral * 0.4)], ['--ou', V.mod === 'yatik' ? 8 : cik ? 4 : Math.round(14 + aral * 0.6)]]) kok.setProperty(a, v + 'px');
  kok.setProperty('--sut', sut);
  const m = $('menuAlt').classList; m.remove('icte'); if (!$('bDolap').hidden && $('bDolap').getBoundingClientRect().right > w - 4) m.add('icte');      // dar telefon: kitap düğmesi Oyna'nın yanına, ikisi birlikte ortaya
}
addEventListener('resize', boyut);

/* ── Döngü ── */
function dongu(ts) {
  const dt = Math.max(0, Math.min(0.05, (ts - sonTs) / 1000)); sonTs = ts;
  if (!G.durdu) { saatAdim(dt); if (oynanir() && !C.mesgul && M.zaman(G.O, dt)) { G.ipucu = M.dogruKopuk(G.O); soluk(G.O.kalan[0].i, G.O.kalan[0].h); } }
  C.ciz(c2, G, G.durdu ? 0 : dt);
  requestAnimationFrame(dongu);
}

/* ── Kurulum ── */
$('bOyna').addEventListener('click', () => { Ses.init(); basla(G.no); });
$('bDolap').addEventListener('click', dolapAc); $('bDolapKapa').addEventListener('click', dolapKapa);
$('bDur').addEventListener('click', () => { Ses.init(); durdur(); });
$('bDevam').addEventListener('click', devam);
$('bBastan').addEventListener('click', () => basla(G.no));
$('bTekrar').addEventListener('click', () => { Ses.init(); basla(G.no); });
for (const i of ['bMenu', 'bSonMenu']) $(i).addEventListener('click', menuye);
$('bDinle').addEventListener('click', () => { $('bDinle').blur(); if (G.O) { if (sesKapali()) EduKit.toast('Sitenin sesi kapalı', 1500); else oku(G.O.kel.en); } });
$('bBak').addEventListener('click', () => { $('bBak').blur(); bak(); });
EduKit.onHidden(durdur);
G.no = M.siradakiBolum(S); boyut(); menuCiz(); yukle();
requestAnimationFrame((ts) => { sonTs = ts; dongu(ts); });
