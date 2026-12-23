'use strict';
/* Matematik Kafe — gün akışı, kasa (tuşlar, para, malzeme), fiş, kayıt.
   Sorular js/motor.js'te (DOM'suz), günler js/gunler.js'te, sahne js/cizim.js'te.
   Akış: takvim → gün → müşteri gelir ('giris') → sipariş açılır ('soru') → doğru ('dogru') ya da iki yanlıştan sonra fişte çözüm ('cozum') → sıradaki.
   Süre sınırı yoktur: zaman yalnız bahşiş kalplerini azaltır. Kimse kızıp gitmez. */
/* global KafeMotor, KafeSahne, OyunGorsel */
const M = KafeMotor, S = KafeSahne, { GOR } = S;
const { randInt, clamp } = EduKit;
const $ = (id) => document.getElementById(id);
const GECIS = 2.3, COZUM_SN = 5.5, COZUM_EN_AZ = 1.5;      // gün arası bekleme; çözüm fişi dokunulmazsa kaç saniye durur, dokununca en erken ne zaman kapanır

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    tik: () => tone(520, 0.05, 'triangle', 0.05),
    sil: () => tone(300, 0.06, 'triangle', 0.05),
    para: (p) => { tone(900 + p * 3, 0.05, 'triangle', 0.05); tone(1300 + p * 3, 0.06, 'triangle', 0.04, 0.04); },
    kapi: () => { tone(1320, 0.18, 'sine', 0.035); tone(1660, 0.24, 'sine', 0.03, 0.1); },
    dogru: () => { tone(660, 0.1, 'triangle', 0.07); tone(880, 0.12, 'triangle', 0.07, 0.09); tone(1175, 0.16, 'triangle', 0.06, 0.18); },
    dusun: () => { tone(330, 0.14, 'sine', 0.06); tone(294, 0.2, 'sine', 0.06, 0.13); },
    jeton: () => { tone(1400, 0.05, 'triangle', 0.045); tone(1900, 0.08, 'triangle', 0.035, 0.04); },
    gun: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.08, i * 0.12)),
    sus: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, i * 0.1)),
  };
})();
S.jeton = Ses.jeton;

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
const STATS_KEY = 'matkafe_stats';
let STATS = M.kayitOku(null);
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const G = {
  durum: 'menu', evre: 'ara', dur: false, no: 0, gun: null, i: -1, sip: null, giris: '', tabak: {}, deneme: 0, yanlis: 0, gecen: 0,
  puan: 0, bahsis: 0, verilen: 0, yazildi: null, turler: [], isler: [], tohum: 0, raf: 0, son: 0, susVar: [], cozumT: 0, klavye: false, okSoylendi: false,
};
/** Oyun saatine bağlı bekleme: molada durur, gün değişince düşer. */
function sonra(sn, f) { G.isler.push({ t: sn, f }); }
const ikon = (ad, sinif) => { const r = document.createElement('img'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; if (sinif) r.className = sinif; return r; };
const el = (ad, sinif, yazi) => { const e = document.createElement(ad); if (sinif) e.className = sinif; if (yazi !== undefined) e.textContent = yazi; return e; };
const yildizlar = (n) => { const y = el('span', 'y'); for (let k = 0; k < 3; k++) y.append(ikon('yildiz', k >= n ? 'bos' : '')); return y; };

/* ── Yerleşim ── */
function yerlestir() {
  const W = innerWidth, H = innerHeight, menu = G.durum === 'menu', o = S.olcu(W, H, menu), k = document.documentElement.style, b = document.body.classList;
  k.setProperty('--sw', o.sw + 'px'); k.setProperty('--sh', o.sh + 'px'); k.setProperty('--pw', o.pw + 'px'); k.setProperty('--ph', o.ph + 'px');
  b.toggle('genis', o.mod === 'genis'); b.toggle('yan', o.yon === 'yan'); b.toggle('sik', o.mod === 'dar' && o.ph < (o.yon === 'yan' ? 300 : 272)); b.toggle('adli', o.mod === 'dar' && o.sw >= 720);
  o.uzun = o.yon === 'yan' && o.ph > 480; b.toggle('uzun', o.uzun);                 // yüksek kasa: hesap makinesi düzeni
  G.yer = o; G.paraBoy = 0;
  const n = G.gun ? G.gun.pano.length : 6;
  if (o.mod === 'genis') {
    const bos = o.sh - clamp(o.sh * 0.225, 104, 200) - 72 - 16;
    k.setProperty('--panoW', clamp(o.sw * 0.27, 236, 340) + 'px');
    k.setProperty('--satirH', clamp((bos - 44 - 36 - 74) / n, 30, 58) + 'px');
  }
  if (G.gun && G.durum === 'oyun') { panoYaz(); if (G.sip && G.evre !== 'giris' && G.evre !== 'ara') balonYaz(); girisYaz(true); }
  const p = $('pano'), alt = G.durum === 'oyun' && o.mod === 'dar' ? p.offsetTop + p.offsetHeight : 54;
  S.yerlestir($('cv'), W, H, alt, menu);
  balonYer();
}
function balonYer() {
  const b = S.V.balon, e = $('balon').style, genis = S.V.mod === 'genis';
  e.left = b.x + 'px'; e.bottom = b.alt + 'px';
  if (genis) { e.width = ''; e.minWidth = '210px'; e.maxWidth = b.w + 'px'; e.right = ''; } else { e.minWidth = ''; e.maxWidth = b.w + 'px'; e.width = Math.min(b.w, 300) + 'px'; }
  const bos = S.V.h - b.alt - b.ust, h = $('balon').offsetHeight;           // boşluk çoksa balon ağız hizasına kalkar; azsa resimler küçülür
  if (h > bos && G.balonBoy > 24 && !$('balon').hidden) return balonYaz(Math.max(24, G.balonBoy - 6));
  if (!genis && h) e.bottom = b.alt + Math.max(2, Math.min((bos - h) * 0.6, 60 * S.V.yuva[0].k - 26)) + 'px';
}

/* ── Menü: takvim ── */
const SUS_RESIM = ['sus_cicek', 'sus_lamba', 'sus_plak', 'sus_balon', 'sus_kupa'];
function menuYaz() {
  const t = $('takvim'), sira = M.siradaki(STATS), top = Object.values(STATS.gun).reduce((a, b) => a + b, 0);
  t.textContent = '';
  M.BOLUM.forEach((b, i) => {
    const y = el('section', 'yaprak'), h = el('h2'), g = el('div', 'gunler');
    if (i !== 1) h.append(GOR.oge(SUS_RESIM[i], 26));
    h.append(el('span', '', b.ad));
    for (let d = 0; d < 4; d++) {
      const no = i * 4 + d, acik = M.acik(STATS, no), n = STATS.gun[M.anahtar(no)] || 0, k = el('button', 'gun' + (acik && no === sira ? ' sira' : ''));
      k.type = 'button'; k.dataset.no = no;
      k.setAttribute('aria-label', `${b.ad}, ${no + 1}. gün: ${M.GUN[no].ad}${acik ? (n ? `, ${n} yıldız` : '') : ', kilitli'}`);
      if (acik) { k.append(el('span', '', no + 1), yildizlar(n)); k.addEventListener('click', () => { Ses.init(); gunBasla(no); }); } else { k.disabled = true; k.append(ikon('kilit')); }
      g.append(k);
    }
    y.append(h, g); t.append(y);
  });
  $('ac').lastElementChild.textContent = top ? `${sira + 1}. günü aç` : 'Kafeyi aç';
  $('rekor').textContent = STATS.served ? `${STATS.served} müşteri · ${STATS.bestTip} TL bahşiş${top ? ` · ${top}/60 yıldız` : ''}` : '';
}
function menuye() {
  G.isler = []; G.durum = 'menu'; G.evre = 'ara'; G.dur = false; G.gun = null; G.sip = null;
  for (const p of ['molaPerde', 'sonPerde']) $(p).classList.remove('show');
  $('oyun').hidden = true; $('menu').hidden = false; $('afis').hidden = true;
  S.temizle(); menuYaz(); yerlestir();
  G.susVar = M.susler(STATS); S.sus(G.susVar, -1);
  S.sira([{ id: -1, tur: 'kedi' }, { id: -2, tur: 'tavsan' }]);
}

/* ── Gün ── */
function turSec(n) { const L = []; while (L.length < n) { const a = S.TURLER.filter((x) => !L.slice(-3).includes(x)); L.push(a[randInt(0, a.length - 1)]); } return L; }
function gunBasla(no) {
  G.isler = [];
  const gun = M.kur(no, G.tohum || randInt(1, 2 ** 30));
  Object.assign(G, { durum: 'oyun', evre: 'ara', dur: false, no, gun, i: -1, sip: null, giris: '', tabak: {}, deneme: 0, yanlis: 0, gecen: 0, puan: 0, bahsis: 0, verilen: 0, yazildi: null, turler: turSec(gun.siparis.length + M.EK_SINIRI) });
  for (const p of ['molaPerde', 'sonPerde']) $(p).classList.remove('show');
  $('menu').hidden = true; $('oyun').hidden = false; $('balon').hidden = true;
  if (document.activeElement) document.activeElement.blur();
  S.temizle(); tarifGoster(null); fis('Bugün', [M.GUN[no].ad]); kasaAc(false); yerlestir(); girisYaz(); hud();
  G.susVar = M.susler(STATS); S.sus(G.susVar, -1);
  afis(`${M.BOLUM[gun.bolum].ad} · ${no + 1}. gün`, M.GUN[no].ad);
  sonra(1.25, () => { $('afis').hidden = true; siradaki(); });
}
function siraKur() { S.sira([0, 1, 2].map((j) => G.i + j).filter((j) => j < G.gun.siparis.length).map((j) => ({ id: j, tur: G.turler[j] }))); }
function siradaki() {
  G.i++;
  if (G.i >= G.gun.siparis.length) return gunBitti();
  G.sip = G.gun.siparis[G.i]; G.evre = 'giris'; G.deneme = 0; G.gecen = 0; G.giris = ''; G.tabak = {};
  $('balon').hidden = true; S.para(null); kasaAc(false);
  siraKur(); hud(); Ses.kapi(); girisYaz(); tarifGoster(null);
  if (G.i > 0) fis(null, ['Hoş geldin!'], 'bos');
  sonra(G.i ? 0.75 : 1, siparisAc);
}
function siparisAc() {
  const s = G.sip, O = G.gun.ornek;
  G.evre = 'soru'; tarifGoster(s); $('balon').hidden = false; balonYaz(); kasaAc(true); girisYaz();
  if (G.i === 0 && O) fis('Örnek', G.yer.mod === 'genis' ? O.map((x) => `${x[0]} = ${x[1]} = ${x[2]}`) : [O.map((x) => (O.length > 1 ? `${x[1]} = ${x[2]}` : `${x[0]} = ${x[1]} = ${x[2]}`)).join(', ')]);
  else if (G.i > 1) fis(null, [s.tur === 'tarif' ? `${s.ek.hedef} kişilik ${M.URUN[s.kalem[0].u].ad}` : s.kalem.map((k) => `${k.n} ${M.URUN[k.u].ad}`).join(' + ')], 'bos');
  else fis(null, [s.giris === 'para' ? 'Paralara dokun, üstünü ver.' : s.giris === 'say' ? 'Tarife bak, malzemeyi say.' : 'Panodan fiyata bak, yanıtı yaz.'], 'bos');
  if (s.tur === 'tarif') S.tepsi([]); else S.tepsi(s.kalem.map((k) => ({ ad: k.u, n: k.n })));
  if (s.ek && s.ek.para) S.para(s.ek.para);
  sec(s.giris === 'para' && G.klavye ? $('cekmece').firstChild : null);
  if (s.giris === 'para' && G.klavye && !G.okSoylendi) okSoyle();
  document.querySelectorAll('.satir.parla').forEach((x) => x.classList.remove('parla'));
  if (G.no === 0 && G.i === 0) parlat(s);
}
function parlat(s) { for (const k of s.kalem) { const x = document.querySelector(`#fiyat [data-u="${k.u}"]`); if (x) x.classList.add('parla'); } }

/* ── Yazılar ── */
function hud() {
  $('cGun').textContent = `${G.no + 1}. gün`;
  $('cMus').textContent = `${Math.max(1, Math.min(G.i + 1, G.gun.siparis.length))}/${G.gun.siparis.length}`;
  $('cBah').textContent = G.bahsis;
}
function panoYaz() {
  $('fiyat').style.setProperty('--sutun', G.gun.pano.length > 6 ? 4 : 3);
  const L = $('fiyat'), genis = G.yer.mod === 'genis', boy = genis ? Math.min(44, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--satirH')) - 4) : 27, parla = L.querySelector('.parla');
  L.textContent = ''; L.classList.toggle('indirimli', G.gun.pano.some((p) => p.ind));
  for (const p of G.gun.pano) {
    const li = el('li', 'satir' + (parla && parla.dataset.u === p.u ? ' parla' : '')), f = el('span', 'fiyat', p.f);
    li.dataset.u = p.u; li.setAttribute('aria-label', `${M.URUN[p.u].ad} ${p.f} TL${p.ind ? `, yüzde ${p.ind} indirim` : ''}`);
    li.append(GOR.oge(p.u, boy), el('span', 'ad', M.URUN[p.u].ad), f);
    if (!p.ind && !(genis && L.classList.contains('indirimli'))) f.append(el('small', '', ' TL'));      // indirim gününde yer etikete kalsın
    if (p.ind) (genis ? li : f).append(el('span', 'ind', '%' + p.ind));
    else if (genis && L.classList.contains('indirimli')) li.append(el('span', 'ind yok'));            // fiyatlar alt alta hizalı
    L.append(li);
  }
}
/** Tarif siparişinde panoda fiyat yerine o ürünün tarifi yazar. */
function tarifGoster(s) {
  const var_ = !!(s && s.tur === 'tarif'), p = $('pano'), L = $('tarifL');
  if (var_ && !$('fiyat').hidden) p.style.minHeight = p.offsetHeight + 'px';
  $('fiyat').hidden = var_; L.hidden = !var_; $('panoBas').textContent = var_ ? 'Tarif' : 'Fiyatlar';
  if (!var_) { p.style.minHeight = ''; return; }
  const u = s.kalem[0].u, T = G.gun.tarif[u], genis = G.yer.mod === 'genis', b = el('li', 'satir');
  const h = genis ? clamp(G.gun.pano.length * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--satirH')) / (1.25 + Object.keys(T.olcu).length), 30, 56) : 30;
  L.style.setProperty('--satirH', h + 'px');                                      // tarif az satırdır: satırlar panoyu doldurur
  L.textContent = ''; b.id = 'tarifBas'; b.append(GOR.oge(u, genis ? Math.min(54, h) : 27), `${T.kisi} kişilik ${M.URUN[u].ad}`); L.append(b);
  for (const m in T.olcu) { const li = el('li', 'satir'); li.append(GOR.oge('m_' + m, genis ? Math.min(46, h - 6) : 27), el('span', 'ad', genis ? M.MALZEME[m] : M.KISA[m]), el('span', 'fiyat', T.olcu[m])); li.setAttribute('aria-label', `${T.olcu[m]} ${M.MALZEME[m]}`); L.append(li); }
}
const ekli = (n) => n + { 3: '\'lü', 4: '\'lü', 5: '\'li' }[n];
function balonYaz(boy) {
  const s = G.sip, K = $('kalem'), genis = G.yer.mod === 'genis', bosluk = S.V.sh ? S.V.sh : 300, b = boy || (genis ? 74 : bosluk < 290 ? 40 : bosluk < 340 || (s.kalem.length > 1 && s.kalem.some((k) => k.ind || k.n > 1)) ? 46 : 60);
  K.textContent = '';
  s.kalem.forEach((k, i) => {
    if (i) K.append('+');
    const e = el('span', 'k');
    if (k.n > 1) e.append(el('i', '', k.n + '×'));
    e.append(GOR.oge(k.u, b), el('b', 'urunAd', M.URUN[k.u].ad));
    if (k.ind) e.append(el('span', 'ind', '%' + k.ind));
    K.append(e);
  });
  if (s.ek && s.ek.paket) K.append(el('span', 'ek', `${ekli(s.kalem[0].n)} paket ${s.ek.paket} TL`));
  $('soru').textContent = s.yazi;
  $('balon').setAttribute('aria-label', s.kalem.map((k) => `${k.n} ${M.URUN[k.u].ad}`).join(' ve ') + '. ' + s.yazi);
  G.balonBoy = b; kalpYaz(); balonYer();
}
function kalpYaz() {
  const n = M.kalp(G.gecen, G.sip), k = $('kalpler');
  if (!k.children.length) for (let i = 0; i < 3; i++) k.append(GOR.oge('kalp', G.yer.mod === 'genis' ? 25 : 19));
  if (k.dataset.n === String(n)) return;
  k.dataset.n = n; k.setAttribute('aria-label', n + ' kalp');
  [...k.children].forEach((r, i) => r.classList.toggle('gitti', i >= n));
}
function fis(bas, L, sinif) {
  $('fis').className = sinif === 'iyi' ? 'iyi' : (L || []).length > 1 ? 'cok' : ''; $('fisBas').textContent = bas || ''; $('fisBas').hidden = !bas;
  const o = $('fisAdim'); o.textContent = '';
  (L || []).forEach((x, i) => { const li = el('li', sinif === 'bos' ? 'bos' : '', x.replace(/ ([×÷+−]) /g, '\u00a0$1\u00a0').replace(/ = /g, ' =\u00a0')); li.style.animationDelay = i * 0.55 + 's'; o.append(li); });
}
function afis(ust, orta, n, alt, resim) {
  const d = el('div'); d.append(el('small', '', ust), el('b', '', orta));
  if (resim) d.insertBefore(GOR.oge(resim, (S.V.sh < 320 ? 62 : 92) * (resim === 'sus_lamba' ? 2 : 1)), d.lastChild);
  if (n) d.append(yildizlar(n));
  if (alt) d.append(el('p', '', alt));
  $('afis').textContent = ''; $('afis').append(d); $('afis').hidden = false;
}

/* ── Kasa ── */
function kasaAc(a) { const k = $('kasa').classList; k.toggle('bekle', !a); k.remove('cozum', 'tamam'); }
function girisYaz(ayni) {
  const s = G.sip, tur = s ? s.giris : 'tus', uzun = !!G.yer && G.yer.uzun;
  $('gTus').hidden = tur !== 'tus'; $('gPara').hidden = tur !== 'para'; $('gSay').hidden = tur !== 'say';
  if (tur === 'para') {
    if (!G.paraBoy) cekmeceBoy();
    const top = M.toplam(G.tabak), t = $('tabak'); t.textContent = '';
    for (const p of M.PARA) if (G.tabak[p]) { const b = paraDugme(p, G.paraBoy); if (G.tabak[p] > 1) b.append(el('u', '', '×' + G.tabak[p])); b.setAttribute('aria-label', `Tabakta ${G.tabak[p]} tane ${p} TL, birini geri al`); b.dataset.geri = p; t.append(b); }
    if (!top) t.append(el('p', '', 'Tabak boş'));
    $('ekranAd').textContent = 'Tabakta'; $('sayi').textContent = top; $('birim').hidden = false;
  } else if (tur === 'say') {
    const m = s.ek.malzeme, r = $('sayResim');
    if (r.dataset.m !== m + uzun) { r.dataset.m = m + uzun; r.textContent = ''; r.append(GOR.oge('m_' + m, uzun ? 84 : G.yer.sw > 600 ? 76 : 48)); for (const x of $('izgara').children) { x.textContent = ''; x.append(GOR.oge('m_' + m, 40)); } }
    [...$('izgara').children].forEach((x, i) => x.classList.toggle('var', i < +G.giris));
    $('ekranAd').textContent = 'Kaç tane'; $('sayi').textContent = +G.giris || 0; $('birim').hidden = true;
    if (!ayni) S.tepsi(+G.giris ? [{ ad: 'm_' + m, n: +G.giris }] : [], true);
  } else { $('ekranAd').textContent = 'Yanıt'; $('sayi').textContent = G.giris || '?'; $('birim').hidden = false; }
}
function paraDugme(p, boy) {
  const b = el('button', 'para ' + (p <= 5 ? 'metal' : p < 100 ? 'kagit' : 'kagit uc')); b.type = 'button'; b.tabIndex = -1;
  const r = el('span', 'yuz'); r.append(GOR.oge('para_' + p, p <= 5 ? boy * 0.86 : boy * 1.2), el('b', '', p)); r.style.fontSize = Math.max(16, boy * 0.42) + 'px'; b.append(r);
  return b;
}
const TUS = ['1', '2', '3', 'sil', '4', '5', '6', '0', '7', '8', '9', 'ok'];
function kasaKur() {
  for (const t of TUS) {
    const b = el('button', 'tus' + (t === 'sil' ? ' sil' : t === 'ok' ? ' ok' : ''), t === 'sil' ? 'Sil' : t === 'ok' ? '' : t);
    b.type = 'button'; b.tabIndex = -1; b.dataset.t = t;
    if (t === 'ok') { b.append(ikon('tik')); b.setAttribute('aria-label', 'Yanıtı ver'); }
    $('gTus').append(b); bas(b, () => tus(t));
  }
  const dolap = $('cekmece');
  M.PARA.forEach((p) => { const b = paraDugme(p, 56); b.setAttribute('aria-label', `${p} TL ver`); b.dataset.p = p; dolap.append(b); bas(b, () => paraKoy(p)); });
  const v = el('button', 'tus ok', 'Ver'); v.type = 'button'; v.id = 'pVer'; v.tabIndex = -1; dolap.append(v);
  bas(v, () => tus('ok'));
  bas($('sEks'), () => say(-1)); bas($('sArt'), () => say(1)); bas($('sVer'), () => tus('ok'));
  // tabaktaki para her dokunuşta yeniden yazılır: dinleyici kapta durur
  for (let i = 0; i < M.SAY_SINIRI; i++) $('izgara').append(el('span'));
  $('tabak').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-geri]'); if (!b || e.button) return; e.preventDefault(); paraAl(+b.dataset.geri); });
}
/** Paraların boyu çekmece gözüne ve tabağa göre (ekran değişince yeniden ölçülür). */
function cekmeceBoy() {
  const D = $('cekmece').querySelectorAll('.para'), g = D[0].getBoundingClientRect(), t = $('tabak').getBoundingClientRect();
  if (!g.width) return;
  const boy = clamp(Math.min(g.width * 0.76, g.height * 1.02), 36, 112);
  G.paraBoy = clamp(Math.min((t.width - 10) / 6 / 1.2, t.height * 0.72), 34, 66);
  for (const b of D) b.firstChild.replaceWith(paraDugme(+b.dataset.p, boy).firstChild);
}
/** Ekran tuşu: parmak değer değmez çalışır, klavye odağını almaz. Ekran okuyucunun tıklaması (detail 0) da sayılır. */
function bas(b, f) {
  b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); Ses.init(); f(); });
  b.addEventListener('click', (e) => { if (e.detail === 0) f(); });
}
/* Para üstünde klavye: ok seçer, Enter ya da boşluk koyar. Seçim halkası yalnız klavyeyle oynayanda görünür. */
const secili = () => $('cekmece').querySelector('.secili');
function sec(b) { const e = secili(); if (e) e.classList.remove('secili'); if (b) b.classList.add('secili'); }
function okla(dx, dy) {                                      // o yöndeki en yakın para (çekmece ekrana göre 2 ya da 3 sütun)
  const B = [...$('cekmece').children], orta = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  if (!secili()) return sec(B[0]);
  const [x, y] = orta(secili());
  let en = null, uzak = Infinity;
  for (const b of B) { const [p, q] = orta(b), ileri = (p - x) * dx + (q - y) * dy, u = ileri + 2 * Math.abs((p - x) * dy + (q - y) * dx); if (ileri > 6 && u < uzak) { uzak = u; en = b; } }
  if (en) sec(en);
}
function okSoyle() { G.okSoylendi = true; if (!secili()) okla(0, 0); EduKit.toast('Parayı ok tuşlarıyla seç, Enter ile koy.', 3600); }
const acikMi = () => G.durum === 'oyun' && G.evre === 'soru' && !G.dur;
function tus(t) {
  if (!acikMi()) return;
  if (t === 'ok') return ver();
  if (t === 'sil') { G.giris = G.giris.slice(0, -1); Ses.sil(); } else { if (G.giris.length >= 3) return; G.giris = (G.giris + t).replace(/^0+(?=\d)/, ''); Ses.tik(); }
  girisYaz();
}
function paraKoy(p) { if (!acikMi() || G.sip.giris !== 'para' || (G.tabak[p] || 0) >= 12) return; G.tabak[p] = (G.tabak[p] || 0) + 1; G.sonPara = (G.sonPara || []).concat(p); Ses.para(p); girisYaz(); }
function paraAl(p) { if (!acikMi() || !G.tabak[p]) return; G.tabak[p]--; Ses.sil(); girisYaz(); }
function say(d) { if (!acikMi() || G.sip.giris !== 'say') return; const n = clamp((+G.giris || 0) + d, 0, M.SAY_SINIRI); if (n === (+G.giris || 0)) return; G.giris = String(n); if (d > 0) Ses.tik(); else Ses.sil(); girisYaz(); }
function ver() {
  const s = G.sip, v = s.giris === 'para' ? M.toplam(G.tabak) : G.giris === '' ? null : +G.giris;
  if (v === null || (s.giris !== 'tus' && v === 0)) { titre(); return; }       // boş yanıt yanlış sayılmaz
  if (v === s.a) dogru(); else yanlis();
}
function titre() { const e = $('ekran'); e.classList.remove('titre'); void e.offsetWidth; e.classList.add('titre'); Ses.sil(); }

/* ── Sonuç ── */
function teslim(k) {                                       // sipariş müşteriye gider
  const s = G.sip;
  G.verilen++;
  if (s.giris === 'para') S.paraVer(G.tabak);
  if (s.tur === 'tarif') S.tepsi([{ ad: s.kalem[0].u, n: 1 }], true);
  sonra(s.tur === 'tarif' ? 0.3 : 0, () => { S.ver(); S.poz('mutlu'); });
  if (k) { G.bahsis += k * 10; S.bahsis(k, G.bahsis); }
}
function dogru() {
  const k = M.kalp(G.gecen, G.sip), n = M.bahsis(G.deneme, k) / 10, m = S.on();
  G.evre = 'dogru'; G.puan += M.puan(G.deneme, k);
  $('balon').hidden = true; kasaAc(false); document.querySelectorAll('.satir.parla').forEach((x) => x.classList.remove('parla'));
  fis('Doğru!', M.cozum(G.sip).slice(G.yer.mod === 'genis' ? -3 : -2), 'iyi'); $('kasa').classList.add('tamam');
  teslim(n); gunYaz(); S.zip('sevinc'); Ses.dogru(); hud();
  if (m) S.sac('kalp', m.x, S.V.y0 - 100 * m.k, 6, 170);
  sonra(1.45, siradaki);
}
function yanlis() {
  G.yanlis++; G.deneme++; G.giris = ''; Ses.dusun(); S.zip('dusun'); titre();
  if (G.deneme === 1) {
    S.poz('dusun', 1.8);
    fis('Birlikte bakalım', M.ipucu(G.sip)); parlat(G.sip.tur === 'tek' ? G.sip : { kalem: [] });
    if (G.sip.giris === 'tus') girisYaz(); else if (G.sip.giris === 'say') { G.giris = '0'; girisYaz(); }
    return;
  }
  // ikinci yanlış: çözüm fişte yazar, dokununcaya kadar (ya da birkaç saniye) durur; benzeri günün sonuna eklenir
  G.evre = 'cozum'; G.cozumT = 0; S.poz('dusun', 1.4); girisYaz();
  fis('Çözümü burada', M.cozum(G.sip)); $('kasa').classList.add('cozum');
  const r = el('li', 'resim'); $('fisAdim').prepend(r);
  for (const k of G.sip.kalem) { if (k.n > 1) r.append(el('b', '', k.n + '×')); r.append(GOR.oge(k.u, 72)); }
  M.ekle(G.gun, G.sip); hud();
}
function cozumTamam() {
  if (G.evre !== 'cozum' || G.dur || G.cozumT < COZUM_EN_AZ) return;
  G.evre = 'dogru'; $('balon').hidden = true; G.tabak = M.enAz(G.sip.giris === 'para' ? G.sip.a : 0);
  kasaAc(false); teslim(0); gunYaz(); girisYaz(true);
  sonra(1.1, siradaki);
}

/* ── Gün sonu: pencere yok, tabela + bildirim, sonra sıradaki gün ── */
/** Günü bir kez kaydeder: son müşteri doyar doymaz, tabela beklenmeden (o sırada çıkan çocuk gününü kaybetmesin). */
function gunYaz() {
  if (G.yazildi || G.i < G.gun.siparis.length - 1) return;
  const b = M.BOLUM[G.gun.bolum], a = M.anahtar(G.no), n = M.yildiz(G.yanlis);
  G.yazildi = { n, once: M.susler(STATS) };
  STATS.plays++; STATS.served += G.verilen; STATS.bestTip = Math.max(STATS.bestTip, G.bahsis);
  STATS.best[b.tier] = Math.max(STATS.best[b.tier] || 0, G.puan);
  STATS.gun[a] = Math.max(STATS.gun[a] || 0, n);
  saveStats();
  BilnetBridge.submitScore({ gameId: 'matematik-kafe', score: G.puan, tier: b.tier, stats: { served: G.verilen, lost: 0, tips: G.bahsis, wrongTries: G.yanlis } });
}
function gunBitti() {
  G.i = G.gun.siparis.length; gunYaz();
  G.evre = 'ara'; G.sip = null; G.giris = ''; S.sira([]); $('balon').hidden = true; kasaAc(false); girisYaz(); tarifGoster(null);
  fis('Gün sonu', [`${G.verilen} müşteri, ${G.puan} puan`]);
  const { n, once } = G.yazildi, b = M.BOLUM[G.gun.bolum], sus = M.susler(STATS), yeni = sus.findIndex((x, i) => x && !once[i]), son = G.no === M.GUN.length - 1;
  S.zip('sevinc'); Ses.gun();
  afis('Gün bitti!', `Bahşiş ${G.bahsis} TL`, n);
  if (!son) EduKit.toast(`Sıradaki: ${M.GUN[G.no + 1].ad}`, GECIS * 1000 + (yeni >= 0 ? 2300 : 0));
  sonra(GECIS, () => {
    if (yeni < 0) return gunSonrasi(son);
    G.susVar = sus; S.sus(sus, yeni); Ses.sus();
    const y = S.susYeri(yeni); S.sac('kalp', y.x, y.y, 10, 240);
    afis('Kafeye yeni süs geldi', b.susAd.charAt(0).toLocaleUpperCase('tr') + b.susAd.slice(1), 0, '', SUS_RESIM[G.gun.bolum]);
    sonra(2.3, () => gunSonrasi(son));
  });
}
function gunSonrasi(son) {
  if (!son) return gunBasla(G.no + 1);
  const L = Object.values(STATS.gun), t = L.reduce((x, y) => x + y, 0), kalan = M.GUN.length - L.length, kupa = M.susler(STATS)[4];   // eski oyuncuda bütün günler açıktır: bitmemiş günü bitmiş sayma
  $('afis').hidden = true;
  $('sonPerde').querySelector('.kupa').hidden = !kupa; $('sonBas').textContent = kupa ? 'En İyi Kafe seninki!' : 'Şenlik günü bitti!';
  $('sonYazi').textContent = kalan ? `${L.length} gün bitti, takvimde ${kalan} gün daha var. ${t} yıldızın oldu.${kupa ? '' : ' Büyük günün dördünü de bitirince kupa kafene gelir.'}` : `Yirmi günü bitirdin, kafe şenlik içinde. 60 yıldızın ${t} tanesi senin.`;
  $('sonPerde').classList.add('show'); $('sTakvim').focus();
}

/* ── Mola ── */
function mola(a) {
  if (G.durum !== 'oyun' || $('sonPerde').classList.contains('show') || G.dur === a) return;
  G.dur = a; $('molaPerde').classList.toggle('show', a);
  if (a) $('mDevam').focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur();
}

/* ── Girdi ── */
$('ac').addEventListener('click', () => { Ses.init(); gunBasla(M.siradaki(STATS)); });
$('bMola').addEventListener('click', () => mola(true));
$('mDevam').addEventListener('click', () => mola(false));
$('mBastan').addEventListener('click', () => gunBasla(G.no));
$('mTakvim').addEventListener('click', menuye);
$('sTakvim').addEventListener('click', menuye);
$('kasa').addEventListener('pointerdown', (e) => { if (G.evre === 'cozum') { e.preventDefault(); cozumTamam(); } });
$('fisTamam').addEventListener('click', (e) => { if (e.detail === 0) cozumTamam(); });
addEventListener('pointerdown', () => { G.klavye = false; sec(null); }, true);
addEventListener('keydown', (e) => {
  G.klavye = true;
  if (G.durum === 'menu' && e.key === 'Enter' && !e.repeat && document.activeElement === document.body) { e.preventDefault(); $('ac').click(); return; }      // takvimde Enter: sıradaki gün
  if (G.durum !== 'oyun' || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.key;
  if (t === 'p' || t === 'P') { e.preventDefault(); if (!e.repeat) mola(!G.dur); return; }
  if (G.dur || $('sonPerde').classList.contains('show')) return;
  const d = document.activeElement;
  if ((t === 'Enter' || t === ' ') && d && d.id === 'bMola') return;            // klavyeyle mola düğmesine gelinmiş
  const tur = G.sip && G.sip.giris, b = tur === 'para' && secili();
  if (t === 'Enter' || t === ' ') { e.preventDefault(); if (e.repeat) return; if (G.evre === 'cozum') cozumTamam(); else if (b && b.dataset.p) paraKoy(+b.dataset.p); else if (b || t === 'Enter') tus('ok'); return; }
  if (!G.sip) return;
  if (tur === 'para') {
    const ok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[t];
    if (ok) { e.preventDefault(); if (acikMi()) okla(...ok); } else if (/^\d$/.test(t)) { e.preventDefault(); if (acikMi()) okSoyle(); }
    else if (t === 'Backspace' || t === 'Delete') { e.preventDefault(); let p; do p = (G.sonPara || []).pop(); while (p && !G.tabak[p]); if (p) paraAl(p); }
  } else if (tur === 'say') {
    if (['+', 'ArrowUp', 'ArrowRight'].includes(t)) { e.preventDefault(); say(1); } else if (['-', 'ArrowDown', 'ArrowLeft', 'Backspace'].includes(t)) { e.preventDefault(); say(-1); }
    else if (/^\d$/.test(t) && acikMi()) { const n = +(G.giris + t); G.giris = String(n <= M.SAY_SINIRI ? n : +t); Ses.tik(); girisYaz(); }
  } else if (/^\d$/.test(t)) { e.preventDefault(); tus(t); } else if (t === 'Backspace' || t === 'Delete') { e.preventDefault(); tus('sil'); }
});
addEventListener('contextmenu', (e) => e.preventDefault());
EduKit.onHidden(() => mola(true));

/* ── Döngü ── */
function dongu(ts) {
  if (S.V.hareket) S.kaliteOlc(ts - G.son);                            // yavaş cihaz yalnız sahne hareketliyken ölçülür: beklerken az şey boyanır
  const dt = clamp((ts - G.son) / 1000, 0, 0.25); G.son = ts;          // yavaş tablette de oyun saati gerçek zamanla aynı; sahne küçük adımlarla ilerler
  if (!G.dur) {
    if (G.evre === 'soru') { G.gecen += dt; kalpYaz(); }
    if (G.evre === 'cozum') { G.cozumT += dt; if (G.cozumT > COZUM_SN + G.sip.adim.length * 0.8) cozumTamam(); }
    const L = G.isler; G.isler = [];
    for (const x of L) { x.t -= dt; if (x.t > 0) G.isler.push(x); }
    for (const x of L) if (x.t <= 0) x.f();
    for (let k = dt; k > 0; k -= 0.05) S.ilerle(Math.min(k, 0.05));
  }
  S.ciz();
  G.raf = requestAnimationFrame(dongu);
}
let boyutT = 0;
addEventListener('resize', () => { cancelAnimationFrame(boyutT); boyutT = requestAnimationFrame(yerlestir); });

document.documentElement.style.setProperty('--cerceve', `url("${OyunGorsel.yol('matematik-kafe', 'pano')}")`);
GOR.yukle('urun').catch(() => { document.body.classList.add('resimsiz'); yerlestir(); });      // ürün resmi inmediyse siparişte ve panoda adı yazar
kasaKur(); $('cMus').before(GOR.oge('tavsan_bekle', 32)); menuye();
try { window.storage.get(STATS_KEY).then((r) => { if (r && r.value) { try { STATS = M.kayitOku(JSON.parse(r.value)); } catch (e) { /* bozuk kayıt */ } } if (G.durum === 'menu') menuye(); }); } catch (e) { /* depolama kapalı */ }
if (document.fonts) document.fonts.load('700 20px Fredoka').catch(() => {});
G.son = performance.now(); G.raf = requestAnimationFrame(dongu);
