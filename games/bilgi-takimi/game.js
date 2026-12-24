'use strict';
/* Bilgi Takımı — akış: kamp menüsü, soru ve tahtalar, takım seçimi, yanıt kartı, bitiş, mola, ses, kayıt. Kurallar js/motor.js'te (DOM'suz),
   sorular js/sorular.js'te, sahne js/cizim.js'te. Süre, can, enerji ve günlük sınır yok; ara pencere yok: yapı bitince sıradaki kendi başlar. */
/* global BTMotor, BTBolumler, Sahne, OyunGorsel */
const M = BTMotor, { DERSLER, ARKADASLAR, BOLUMLER, BOLGELER } = BTBolumler, { clamp } = EduKit;
const $ = (id) => document.getElementById(id), b = document.body;

/* ── Kayıt ── */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(p) {
    try {
      const r = await window.storage.get(this.QUEUE_KEY), q = r && r.value ? JSON.parse(r.value) : [];
      q.push({ ...p, ts: Date.now() });
      while (q.length > 50) q.shift();
      await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch { /* kayıt kapalıysa oyun yine oynanır */ }
  },
};
const SAVE_KEY = 'bilgitakimi_save', STATS_KEY = 'bilgitakimi_stats';
let S = M.kayit(null).S, STATS = { quests: 0, correct: 0, wrong: 0, seasonsCompleted: 0 };
const kaydet = () => { window.storage.set(SAVE_KEY, JSON.stringify(S)); };
const istatistikYaz = () => { window.storage.set(STATS_KEY, JSON.stringify(STATS)); };

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  const tok = (g = 0) => { tone(190, 0.07, 'triangle', 0.16, g); tone(520, 0.035, 'square', 0.025, g); };
  return {
    init, tok,
    dogru: () => { tone(659, 0.12, 'triangle', 0.07); tone(880, 0.18, 'triangle', 0.07, 0.09); },
    cift: () => { tone(988, 0.12, 'triangle', 0.06); tone(1319, 0.20, 'triangle', 0.06, 0.09); },
    in: () => { tone(440, 0.24, 'triangle', 0.05); tone(370, 0.34, 'triangle', 0.05, 0.18); },
    sec: () => { tone(540, 0.05, 'triangle', 0.05); tone(720, 0.07, 'triangle', 0.045, 0.05); },
    bas: () => tone(620, 0.06, 'triangle', 0.05),
    ip: () => { tone(330, 0.08, 'triangle', 0.05, 0.42); tone(262, 0.12, 'triangle', 0.05, 0.50); },
    bitti: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i > 3 ? 0.30 : 0.17, 'triangle', 0.08, i * 0.12)),
    gel: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.14, 'sine', 0.06, i * 0.08)),
  };
})();
for (const o of ['pointerdown', 'pointerup', 'keydown']) addEventListener(o, Ses.init, { capture: true, passive: true });

/* ── Durum ── */
let T = null;                         // süren yapı (js/motor.js)
let isler = [];                       // oyun saatiyle bekleyen işler: molada ve sekme gizliyken durur
const bekle = (sn, is) => isler.push({ sn, is });
const G = { state: 'yukleniyor', nesil: 0, kilit: 0, mola: false, secili: 1, bolge: 1, degisir: false, get T() { return T; }, get S() { return S; } };      // state: menu | soru | gecis | kart | son | ip | senlik
const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) e.textContent = metin; return e; };
const ikon = (ad, sinif) => { const r = el('img', sinif || 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
const yildizlar = (n) => [1, 2, 3].map((i) => ikon('yildiz', i <= n ? 'yil' : 'yil bosY'));
/* İnmeyen <img> kırık simge göstermez */
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) e.target.classList.add('inmedi'); }, true);
for (const r of document.images) if (r.src && r.complete && !r.naturalWidth) r.classList.add('inmedi');
{ const yol = OyunGorsel.yol('bilgi-takimi', 'tahta'), r = new Image(); r.onload = () => { b.style.setProperty('--tahta', `url("${yol}")`); b.classList.add('resimli'); olc(); }; r.src = yol; }
const ekran = (ad) => { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('show', e.id === 'screen-' + ad); b.dataset.ekran = ad; };
const acikPerde = () => document.querySelector('.oy-perde.show');
const perde = (ad) => { for (const e of document.querySelectorAll('.oy-perde')) e.classList.toggle('show', e.id === ad); $('screen-game').inert = $('screen-menu').inert = !!ad; if (ad) { const d = $(ad).querySelector('.oy-dugme'); d.focus({ preventScroll: true }); } };

/** Düğme: basan parmak AYNI düğmede kalkınca çalışır (dokunmada işaretçi düğmeye bağlıdır, pointerleave gelmez: kalkış yerine bakılır); ekranda duran başka parmak engellemez. Klavyenin click'i (detail 0) ayrıca çalışır. */
function bas(d, is) {
  let id = null;
  const birak = () => { id = null; d.classList.remove('basili'); };
  d.addEventListener('pointerdown', (e) => { if (e.button > 0 || d.disabled) return; id = e.pointerId; d.classList.add('basili'); });
  d.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    birak();
    const k = d.getBoundingClientRect(), p = 10;
    if (!d.disabled && e.clientX > k.left - p && e.clientX < k.right + p && e.clientY > k.top - p && e.clientY < k.bottom + p) is();
  });
  for (const o of ['pointercancel', 'pointerleave']) d.addEventListener(o, (e) => { if (e.pointerId === id) birak(); });
  d.addEventListener('click', (e) => { if (e.detail === 0 && !d.disabled) is(); });
}
/** Tahta ve arkadaş: basınca hemen çalışır, kalkış beklenmez */
function dokun(d, is) {
  d.addEventListener('pointerdown', (e) => { if (e.button > 0) return; is(); });
  d.addEventListener('click', (e) => { if (e.detail === 0) is(); });
}

/* ── Zıp'ın sözü ── */
let balonIs = null, kalici = '';      // kalici: çocuk bir şey yapana dek duran söz; araya giren kısa söz bitince geri gelir
function balon(metin, sn = 2.6) {
  const d = $('balon');
  if (balonIs) balonIs.iptal = true;
  balonIs = null;
  if (!metin || !sn) kalici = metin;
  if (!metin) { d.hidden = true; return; }
  d.textContent = metin; d.hidden = true; void d.offsetWidth; d.hidden = false;
  if (sn) { const is = { sn, is: () => { if (balonIs === is) balon(kalici, 0); } }; balonIs = is; isler.push(is); }
}

/* ── Yerleşim: sahne, takım ve pano pencereden hesaplanır ── */
const Y = { taban: 0, ex: 0, k: 1, sahneEn: 0, dar: false };      // dar: arkadaşın yeri "dinleniyor" yazısına yetmiyor
function yerlesim() {
  const W = innerWidth, H = innerHeight, s = b.style, px = (ad, v) => s.setProperty(ad, Math.round(v * 10) / 10 + 'px');
  const yatay = H < 480 && W > H * 1.05, dik = !yatay && W < Math.max(720, H * 1.02), genis = !yatay && !dik;
  b.classList.toggle('yatay', yatay); b.classList.toggle('dik', dik); b.classList.toggle('genis', genis);
  Sahne.boyut(W, H);
  let o;
  if (G.state === 'menu' || G.state === 'yukleniyor') {
    o = dik ? clamp(Math.min(W / 390, H / 700), 0.8, 1.6) : genis ? clamp(Math.min(H / 680, W / 1180), 0.78, 1.9) : clamp(Math.min(H / 328, W / 760), 0.84, 1.3);
    s.setProperty('--o', o);
    oynaYaz();
    const P = H - $('menuPano').offsetHeight, en = genis ? Math.max(W / 1600, Math.min(P / 470, 1.75)) : clamp(P / 400, 0.4, 1.5), taban = P - (yatay ? 104 : 112) * en;
    const yarim = W / 2 / en, x = W / en > 1560 ? 800 : clamp(Sahne.YER[(G.secili - 1) % 5], Math.min(yarim, 800), Math.max(1600 - yarim, 800));
    Sahne.kamera({ x, k: en, ex: W / 2, taban, bolge: G.bolge, gece: 0 }, Y.mod !== 'menu' || Y.w !== W || Y.h !== H);
    px('--balon-x', W / 2); px('--balon-y', (yatay ? 48 : 78) * o); px('--balon-en', W - 24);
    Object.assign(Y, { mod: 'menu', w: W, h: H });
    return;
  }
  const boy = Sahne.YAPI[T.b.no].boy, n = T.takim.length, takimVar = S.chars.length > 3, kopru = T.b.no === 2;
  let P, takim;                                             // P: pano, takim: { x, alt (ayak), en, ara, boy }
  if (genis) {
    o = clamp(Math.min(H / 680, W / 1240), 0.78, 1.9);
    const h = 214 * o;
    P = { x: 0, y: H - h, w: W, h };
    const kw = Math.min(W, 1500 * o), sol = (W - kw) / 2;
    takim = { x: sol + 18 * o, en: 112 * o, ara: 6 * o, boy: 142 * o, alt: P.y - 6 * o };
    const bas = takim.x + 3 * takim.en + 12 * o, k = clamp(Math.min((P.y - 142 * o) / Math.max(262, boy), W / 1080), 0.62, 1.72);
    Object.assign(Y, { taban: P.y - 84 * o, k, ex: Math.max(bas + 186 * k, Math.min((bas + W) / 2, W - 200 * k)), sahneEn: W });
    if (Y.ex + 190 * k > W) Y.ex = W - 190 * k;
    px('--bt-x', takim.x + (n * (takim.en + takim.ara)) + 2); px('--bt-y', takim.alt - 48 * o);
    px('--on-x', takim.x); px('--on-y', takim.alt - takim.boy - 78 * o); px('--on-en', 3.4 * takim.en);
    px('--balon-x', Y.ex); px('--balon-y', 60 * o); px('--balon-en', W * 0.5);
  } else if (dik) {
    o = clamp(Math.min(W / 390, H / 712), 0.8, 1.6);
    const h = 298 * o, td = H < 540 ? 88 * o : 112 * o;
    P = { x: 0, y: H - h, w: W, h };
    const btEn = 78 * Math.max(1, o * 0.94), en = Math.min(112 * o, (takimVar ? W - 12 - btEn : W - 16) / 3);      // Takım düğmesinin yeri ayrılır: 320 px'te arkadaşın üstüne binmesin
    takim = { x: takimVar ? 8 : Math.max(8, (W - n * en) / 2), en, ara: 0, boy: td + 14 * o, alt: P.y - 6 * o };
    const taban = P.y - td - 10 * o, k = clamp(Math.min((taban - (boy > 240 ? 48 : 30)) / boy, W / 392), 0.5, 1.5);
    Object.assign(Y, { taban, k, ex: W / 2 + 6 * k, sahneEn: W });
    px('--bt-x', W - btEn); px('--bt-y', takim.alt - td * 0.62);
    px('--on-x', 10); px('--on-y', takim.alt - takim.boy - 24 - 48 * Math.max(1, o)); px('--on-en', W - 20);
    px('--balon-x', W / 2); px('--balon-y', 56 * Math.max(1, o)); px('--balon-en', W - 20);
  } else {
    o = clamp(Math.min(H / 328, W / 760), 0.84, 1.35);
    const w = W * 0.535;
    P = { x: W - w, y: 0, w, h: H };
    const en = Math.min(92 * o, (P.x - (takimVar ? 38 + 3 * Math.max(15, 17 * o) : 12)) / 3);      // Takım düğmesinin eni yazısıyla büyür
    takim = { x: 8, en, ara: 0, boy: 98 * o, alt: H - 4 };
    const taban = H - 92 * o, k = clamp(Math.min((taban - (boy > 240 ? 50 : 30)) / boy, P.x / 372), 0.48, 1.4);
    Object.assign(Y, { taban, k, ex: P.x / 2, sahneEn: P.x });
    px('--bt-y', H - 52);
    px('--on-x', 8); px('--on-y', takim.alt - takim.boy - 70); px('--on-en', P.x - 16);
    px('--balon-x', P.x / 2); px('--balon-y', 54); px('--balon-en', P.x - 14);
  }
  s.setProperty('--o', o);
  px('--pano-x', P.x); px('--pano-y', P.y); px('--pano-en', P.w); px('--pano-boy', P.h); px('--sahne-en', Y.sahneEn);
  px('--takim-y', takim.alt - takim.boy); px('--dost-en', takim.en); px('--dost-boy', takim.boy);
  b.classList.toggle('darT', takim.en < 80);
  if ((takim.en < 66) !== Y.dar) { Y.dar = !Y.dar; takimYaz(); }
  // Tuvaldeki yerler: ayak, ad etiketinin hemen üstünde. Köprü'de iki arkadaş iki kıyıda durur; dereye denk gelenin altına kütük çizilir
  const ad = 24 * Math.max(0.9, o), kd = Math.min((takim.boy - ad - 8 * o) / 146, takim.en / 104);
  const kiyi = kopru && !genis && n === 2 && !takimVar;
  T.takim.forEach((id, i) => {
    const d = Sahne.S.dostlar[id] || (Sahne.S.dostlar[id] = {}), e = $('takim').children[i].style, yari = takim.en / 2;
    const x = kiyi ? clamp(Y.ex + [-112, 124][i] * Y.k, yari + 2, Y.sahneEn - yari - 2) : takim.x + i * (takim.en + takim.ara) + yari, yer = (x - Y.ex) / Y.k;
    Object.assign(d, { x, y: takim.alt - ad, k: kd, su: kopru && yer > -98 && yer < 104 });
    e.setProperty('--yer', x - yari + 'px'); e.setProperty('--tepe', ad + Sahne.tepe(id) * kd * 1.08 + 'px');
  });
  Sahne.S.sira = T.takim;
  Sahne.kamera({ x: Sahne.YER[(T.b.no - 1) % 5], k: Y.k, ex: Y.ex, taban: Y.taban, bolge: T.b.bolge, gece: T.b.no === 9 ? 0.55 + 0.45 * T.ok / T.b.parca : 0 }, Y.w !== W || Y.h !== H);
  Object.assign(Y, { mod: 'oyun', w: W, h: H });
  ustSigdir(); siradaYaz();
  sigdir();
}
/** Üst sıra dar gelirse önce ipler tek yumak + sayı olur, yetmezse yapının adı gizlenir; parça sayacı hep görünür. En geniş sayıyla ölçülür: yapı kurulurken ad gidip gelmesin */
function ustSigdir() {
  const u = $('ust'), p = $('parcaYazi'), yazi = p.textContent;
  b.classList.remove('sayili', 'adsiz');
  p.textContent = `${T.b.parca}/${T.b.parca}`;
  for (const s of ['sayili', 'adsiz']) if (u.scrollWidth > u.clientWidth) b.classList.add(s);
  p.textContent = yazi;
}
/** Yazılar kutusuna sığana kadar küçülür (14 px'in altına inmez) */
function sigdir() {
  const s = $('pano').style, tasar = () => {
    const p = $('pano'), k = $('kart'), r = $('serit'), q = $('soruYazi');
    if (p.scrollHeight > p.clientHeight + 1 || q.scrollWidth > q.clientWidth + 1) return true;
    for (const d of $('siklar').children) { const m = d.querySelector('.metin'); if (m.scrollWidth > m.clientWidth + 1 || m.offsetHeight > d.clientHeight - 6 || m.offsetWidth > d.clientWidth - 12) return true; }
    if ($('siklar').scrollHeight > $('cevap').clientHeight + 1) return true;
    return [k, r].some((e) => !e.hidden && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1));
  };
  for (let y = 1; y > 0.6; y -= 0.05) { s.setProperty('--y', y.toFixed(2)); if (!tasar()) return; }
}

/* ── Menü: kampın kendisi ── */
const bolgeNo = (no) => (no > 5 ? 2 : 1);
function yapilarYaz() {
  const tire = { 'Basamaklar': 'Basa\u00ADmaklar', 'Flamalar': 'Flama\u00ADlar', 'Fenerler': 'Fener\u00ADler', 'Çadırlar': 'Çadır\u00ADlar' };
  $('yapilar').replaceChildren(...BOLUMLER.filter((q) => q.bolge === G.bolge).map((q) => {
    const y = S.kamp.yildiz[q.no] || 0, acik = M.acik(S, q.no), d = el('button', 'yapi' + (acik ? '' : ' kapali') + (q.no === G.secili ? ' secili' : ''));
    d.type = 'button'; d.dataset.no = q.no;
    d.setAttribute('aria-label', `${q.ad}, ${!acik ? 'kapalı' : y ? y + ' yıldız' : 'sırada'}`);
    if (q.no === G.secili) d.setAttribute('aria-current', 'true');
    const alt = el('span', 'yildizlar');
    if (acik) alt.append(...yildizlar(y)); else alt.append(ikon('kilit', 'kilitI'));
    d.append(el('b', '', tire[q.ad] || q.ad), alt);
    bas(d, () => yapiSec(q.no));
    return d;
  }));
}
/** Büyük düğme: basık telefonda iki düğme yan yana sığmıyorsa yalnız yapının adı yazar */
function oynaYaz() {
  const m = $('menuAlt');
  for (const s of G.oyna || []) { $('playAd').textContent = s; if (m.scrollWidth <= m.clientWidth) break; }
}
function yapiSec(no) {
  Ses.bas();
  if (!M.acik(S, no)) { balon('Önce sıradaki yapıyı bitirelim.', 2); return; }
  G.secili = no; G.bolge = bolgeNo(no);
  menuYaz(); $('yapilar').querySelector('.secili').focus({ preventScroll: true });
}
function menuYaz() {
  const q = BOLUMLER[G.secili - 1], y = S.kamp.yildiz[q.no], ilk = !Object.keys(S.kamp.yildiz).length;
  $('bolgeAd').textContent = BOLGELER[G.bolge - 1].ad;
  $('bGeri').disabled = G.bolge === 1; $('bIleri').disabled = G.bolge === 2;
  G.oyna = y ? ['Yeniden kur'] : [(ilk ? 'Başla: ' : 'Sürdür: ') + q.ad, q.ad];
  $('takimSay').textContent = `${S.chars.length}/${ARKADASLAR.length}`;
  yapilarYaz();
  Sahne.menu({ secili: q.no, dizi: S.kamp.yildiz, kampta: S.chars, acik: !y && bolgeNo(q.no) === G.bolge });
  yerlesim();
}
function menuAc(secili) {
  G.state = 'menu'; G.mola = G.takimAcik = false; G.nesil++; T = null; isler = []; balonIs = null;
  perde(''); balon('');
  G.secili = secili || M.siradaki(S) || 10; G.bolge = bolgeNo(G.secili);
  ekran('menu'); menuYaz();
}
function bolgeGit(n) {
  if (n < 1 || n > 2 || n === G.bolge) return;
  Ses.bas();
  G.bolge = n;
  const acik = BOLUMLER.filter((q) => q.bolge === n && M.acik(S, q.no)), hedef = acik.find((q) => !S.kamp.yildiz[q.no]) || acik[acik.length - 1];
  if (hedef) G.secili = hedef.no;
  menuYaz();
  if (!hedef) { Sahne.S.acik = false; Sahne.S.zipVar = false; }
}
const oynaSecili = () => { basla(bolgeNo(G.secili) === G.bolge ? G.secili : M.siradaki(S) || 10); };

/* ── Bölüm ── */
function basla(no) {
  Ses.bas();
  T = M.kur(S, no, {});
  isler = []; balonIs = null; balon('');
  G.state = 'gecis'; G.nesil++; G.mola = G.takimAcik = false; G.ogretSay = 0;
  perde('');
  Sahne.S.dostlar = {};
  const dizi = { ...S.kamp.yildiz };
  delete dizi[no];
  Sahne.basla(no, dizi);
  ekran('game');
  $('pano').classList.remove('kartli'); $('kart').hidden = $('serit').hidden = true;
  ustYaz(); soruYaz();
}
const bastan = () => basla(T.b.no);
function ustYaz(ok = T.ok) {
  $('yapiAd').textContent = T.b.ad;
  $('parcaYazi').textContent = `${ok}/${T.b.parca}`;
  $('dolu').style.width = ok / T.b.parca * 100 + '%';
  $('yapiCip').setAttribute('aria-label', `${T.b.ad}: ${T.b.parca} parçanın ${ok} tanesi yerinde`);
  const s = $('ipler');
  s.setAttribute('aria-label', `${T.ip} yedek ip`);
  if (s.children.length !== T.b.ip + 1) s.replaceChildren(...Array.from({ length: T.b.ip }, () => { const r = el('img'); r.src = OyunGorsel.yol('bilgi-takimi', 'ip'); r.alt = ''; r.draggable = false; return r; }), el('b'));
  [...s.querySelectorAll('img')].forEach((r, i) => r.classList.toggle('bitti', i >= T.ip));
  s.lastElementChild.textContent = T.ip;
}
function tahtaKur() {
  $('siklar').replaceChildren(...[0, 1, 2, 3].map((i) => {
    const d = el('button', 'tahta');
    d.type = 'button'; d.dataset.i = i; d.setAttribute('aria-keyshortcuts', i + 1);
    d.append(el('i', 'no', i + 1), el('span', 'metin'));
    dokun(d, () => yanit(i));
    return d;
  }));
}
function soruYaz() {
  const q = T.soru, pano = $('pano'), D = DERSLER[q.d];
  G.state = 'soru'; G.kilit = 0.25; G.degisir = T.dogruSay + T.yanlis === 0;
  G.sira = T.takim.length > 1 ? M.gorunen(T) : [];
  $('ders').textContent = D.ad; $('ders').style.setProperty('--ders', D.renk);
  $('soruYazi').textContent = q.s;
  [...$('siklar').children].forEach((d, i) => { d.className = 'tahta'; d.querySelector('.metin').textContent = q.siklar[i]; d.setAttribute('aria-label', `${i + 1}: ${q.siklar[i]}`); const t = d.querySelector('.tikI'); if (t) t.remove(); });
  $('kart').hidden = $('serit').hidden = true; pano.classList.remove('kartli');
  $('siklar').inert = false;
  pano.classList.toggle('kisaS', q.s.length <= 20); pano.classList.toggle('kisaC', q.siklar.every((m) => m.length <= 5));      // işlem sorusu: iri rakam
  pano.classList.remove('yeni'); void pano.offsetWidth; pano.classList.add('yeni');
  takimYaz(); oneriYaz(); ustYaz();
  yerlesim();
  soz();
  if (G.odak) $('siklar').children[0].focus({ preventScroll: true });      // Tab ile oynayan yerini kaybetmesin
}
/** Sıradaki dersler. Dar kartta "Sonra:" sözü yerini küçük oka bırakır, yetmezse yalnız ilk ders yazar */
function siradaYaz() {
  const g = G.sira, s = $('sirada'), u = $('soruUst');
  const yaz = (D, bas_) => { s.replaceChildren(bas_, ...D.map((d, i) => { const e = el('b', '', DERSLER[d].ad + (i < D.length - 1 ? ',' : '')); e.style.setProperty('--ders', DERSLER[d].renk); return e; })); return u.scrollWidth <= u.clientWidth; };
  s.hidden = !g.length; u.classList.remove('dar');
  s.setAttribute('aria-label', 'Sonra: ' + g.map((d) => DERSLER[d].ad).join(', '));
  if (yaz(g, 'Sonra:')) return;
  u.classList.add('dar');
  if (!yaz(g, el('i', 'okS'))) yaz(g.slice(0, 1), el('i', 'okS'));
}
/** Kısa öğretici sözler: yalnız yeni bir şey geldiğinde */
function soz() {
  const n = T.dogruSay + T.yanlis, no = T.b.no, yeni = !S.kamp.yildiz[no], onde = M.kisi(T.onde).ad;
  G.ogret = ''; ogretYaz();
  if (no === 1 && yeni && n < 2) return balon(`Doğru tahtaya dokun, ${onde} taşısın!`, 0);
  if (T.kontrol && !T.kontrolDendi) { T.kontrolDendi = true; return balon('Son kontrol: ipleri sıkıştıralım.', 3); }
  if (no === 2 && yeni && n === 1 && T.takim.length > 1) { const din = T.takim.find((id) => T.din[id]); if (din) return balon(`${M.kisi(din).ad} dinleniyor. Şimdi sıra: ${onde}`, 3.2); }
  if (T.takim.length > 1 && !T.kontrol && !G.oneri) {
    // Arkadaş seçmeyi öğretir: çocuk ilk kez birini seçene dek ilk beş yapıda en çok ikişer kez; söz seçene ya da yanıt verene kadar durur
    const U = M.uygun(T).filter((id) => M.usta(id, T.soru.d)), bilir = DERSLER[T.soru.d].bilir;
    if (!S.kamp.secti && U.length && !U.includes(T.onde) && no <= 5 && G.ogretSay < 2) {
      G.ogretSay++; G.ogret = U[0];
      ogretYaz();
      return balon(`${M.kisi(U[0]).ad} ${bilir}\nOna dokun, iki parça taşısın!`, 0);
    }
    if (no === 2 && yeni && n === 0 && U.includes(T.onde)) return balon(`${onde} ${bilir}\nİki parça taşır!`, 0);
    if (no === 3 && yeni && n === 0) return balon('Dersi iyi bilen iki parça taşır. Kim gitsin?', 0);
  }
  if (balonIs) kalici = ''; else balon('');
}
const ogretYaz = () => { for (const d of $('takim').children) d.classList.toggle('ogret', d.dataset.id === G.ogret); };

/* ── Takım ── */
const HARF = ['Q', 'W', 'E'];
function takimYaz() {
  const uy = M.uygun(T), tek = T.takim.length < 2, kutu = $('takim'), son = G.state === 'son';      // kutlamada dinlenen de sevinir
  if (kutu.children.length !== T.takim.length || [...kutu.children].some((d, i) => d.dataset.id !== T.takim[i])) {
    kutu.replaceChildren(...T.takim.map((id, i) => { const d = el('button', 'dost'); d.type = 'button'; d.dataset.id = id; d.setAttribute('aria-keyshortcuts', HARF[i]); d.append(el('span', 'ad')); dokun(d, () => dostSec(id)); return d; }));
  }
  for (const d of kutu.children) {
    const id = d.dataset.id, k = M.kisi(id), din = !son && !uy.includes(id), on = !son && T.onde === id, iki = !tek && !din && G.state === 'soru' && M.usta(id, T.soru.d) && !T.kontrol;
    d.classList.toggle('on', on && !din); d.classList.toggle('din', din);
    d.setAttribute('aria-pressed', on ? 'true' : 'false');
    d.setAttribute('aria-label', `${k.tam}, ${DERSLER[k.ders].ad}${din ? ', dinleniyor' : iki ? ', iki parça taşır' : ''}`);
    d.querySelector('.ad').textContent = din ? (Y.dar ? 'yorgun' : 'dinleniyor') : k.ad;
    const e = d.querySelector('.iki');
    if (iki && !e) d.append(el('span', 'iki', '2 parça')); else if (!iki && e) e.remove();
    const q = Sahne.S.dostlar[id] || (Sahne.S.dostlar[id] = {});
    q.on = on && G.state === 'soru' && !din ? 1 : 0; q.din = din; q.sevin = false;
  }
  Sahne.S.isaret = T.kontrol ? 0 : M.usta(T.onde, T.soru.d) ? 2 : 1;
  const t = $('bTakim');
  t.hidden = S.chars.length < 4 || son;      // kutlamada gizli: dördüncü arkadaş gelince yeri henüz ayrılmamıştır
  t.classList.toggle('kilitli', !G.degisir);
}
function dostSec(id) {
  if (G.state !== 'soru' || G.mola) return;
  const once = T.onde;
  if (!M.sec(T, id)) { Ses.bas(); balon(`${M.kisi(id).ad} şimdi dinleniyor.`, 1.8); return; }
  Ses.sec(); takimYaz();
  if (id !== once && !S.kamp.secti) { S.kamp.secti = true; kaydet(); }
  if (G.ogret && id !== once) { G.ogret = kalici = ''; ogretYaz(); balon(M.usta(id, T.soru.d) ? 'Harika! Şimdi doğru tahtaya dokun.' : ''); }
}
function oneriYaz() {
  const o = G.degisir ? M.oneri(S, T.b.no) : null, d = $('oneri');
  d.hidden = !o; G.oneri = o;
  if (o) d.replaceChildren(`${M.kisi(o.gelen).ad} ${DERSLER[o.ders].bilir.replace(/\.$/, '')}. `, el('b', '', 'Gelsin'));
}
function oneriAl() {
  const o = G.oneri;
  if (!o || G.state !== 'soru' || !G.degisir) return;
  Ses.gel();
  if (o.giden) M.takimdanCik(S, o.giden);
  M.takimaAl(S, o.gelen);
  takimDegisti();
}
function takimDegisti() {
  M.takimKur(T, S.kamp.takim); kaydet();
  Sahne.S.dostlar = {};
  G.sira = T.takim.length > 1 ? M.gorunen(T) : []; G.ogretSay = 0;
  takimYaz(); oneriYaz(); yerlesim(); soz();
}

/* ── Yanıt ── */
function yanit(i) {
  if (G.state !== 'soru' || G.mola || G.kilit > 0) return;
  const q = T.soru, once = T.ok, y = M.yanitla(T, i), D = $('siklar').children;
  if (y.tip === 'yok') return;
  G.state = 'gecis'; G.degisir = false; G.odak = D[i] === document.activeElement;
  $('siklar').inert = true; $('oneri').hidden = true; $('bTakim').classList.add('kilitli');
  for (const e of $('takim').querySelectorAll('.iki')) e.remove();      // arkadaş taşımaya gidince rozeti boş yerde asılı kalmasın; takimYaz() yeni soruda geri koyar
  G.ogret = ''; ogretYaz();
  kaydet();
  if (balonIs) kalici = ''; else balon('');
  if (y.tip === 'dogru') {
    D[i].classList.add('dogru'); D[i].append(ikon('tik', 'tikI'));
    for (const d of D) if (d !== D[i]) d.classList.add('soluk');
    Ses.dogru();
    Sahne.tasi(y.kim, y.parca);
    if (y.bitti) { kazan(); G.sira = []; siradaYaz(); }      // gelmeyecek dersin adı kalmasın
    bekle(0.46, Sahne.cak);
    bekle(0.64, () => { Ses.tok(); Sahne.vur(once); if (y.parca) ustYaz(once + 1); });
    bekle(0.91, () => { Ses.tok(); Sahne.vur(once + Math.max(0, y.parca - 1)); if (y.parca > 1) { ustYaz(); Ses.cift(); balon(T.takim.length > 1 || T.cift < 3 ? `Çift! ${M.kisi(y.kim).ad} iki parça taşıdı.` : 'Çift!', 1.5); } });
    bekle(1.06, () => Sahne.poz('dur'));
    bekle(y.bitti ? 1.25 : 1.32, () => (y.bitti ? kutla() : ilerle()));
    if (T.b.no === 9) Sahne.kamera({ gece: 0.55 + 0.45 * T.ok / T.b.parca });
    return;
  }
  D[i].classList.add('yanlis');
  bekle(0.30, () => { D[q.dogru].classList.add('dogru'); });
  Ses.in(); Ses.ip(); Sahne.poz('sasir');
  bekle(0.35, () => ustYaz());
  bekle(0.95, () => {
    Sahne.poz('dur');
    if (y.ipBitti) return ipBitti();
    G.state = 'kart'; G.kilit = 0.8;
    $('kartYanit').textContent = q.siklar[q.dogru]; $('kartNeden').textContent = q.n;
    $('kart').hidden = false; $('pano').classList.add('kartli');
    sigdir();
    $('bDevam').focus({ preventScroll: true });
  });
}
function ilerle() { M.ileri(T); kaydet(); soruYaz(); }
function devam() {
  if (G.state !== 'kart' || G.mola || G.kilit > 0) return;
  Ses.bas(); ilerle();
}
function ipBitti() {
  G.state = 'ip';
  balon('');
  $('ipListe').replaceChildren(...T.yanlislar.slice(-3).map((q) => { const l = el('li', '', q.s); l.append(el('b', '', q.o[0])); return l; }));
  perde('ipBitti');
}

/* ── Yapı bitti: kayıt ANINDA, kutlama sonra ── */
function kazan() {
  G.kazanc = M.kazan(S, STATS, T);
  if (!G.kazanc) return;
  kaydet(); istatistikYaz();
  BilnetBridge.submitScore({ gameId: 'bilgi-takimi', score: G.kazanc.puan, tier: T.b.tier, stats: { correct: T.dogruSay, wrong: T.yanlis, quest: T.b.ad } });
}
function kutla() {
  const k = G.kazanc, a = k.uye && M.kisi(k.uye), no = T.b.no;
  G.state = 'son';
  balon('');
  $('seritYildiz').replaceChildren(...yildizlar(k.yildiz));
  $('seritBas').textContent = T.b.biter;
  $('seritYazi').textContent = a ? `${a.tam} takıma katıldı! ${DERSLER[a.ders].bilir}` : k.yildiz === 3 ? 'Takım harika çalıştı!' : 'Eline sağlık!';
  $('serit').hidden = false; $('pano').classList.add('kartli');
  sigdir();
  takimYaz(); Ses.bitti(); Sahne.kutla();
  if (a) bekle(0.35, () => { Ses.gel(); Sahne.gel(a.id); });
  bekle(a ? 3.2 : 2.6, () => {
    if (k.senlik) return senlikAc();
    if (no < 10 && M.acik(S, no + 1)) basla(no + 1); else menuAc(no);
  });
}
function senlikAc() {
  G.state = 'senlik';
  const t = Object.values(S.kamp.yildiz).reduce((x, y) => x + y, 0);
  $('senlikYildiz').replaceChildren(...yildizlar(3));
  $('senlikYazi').textContent = `On yapı ve ${S.chars.length} arkadaş: kampın hazır! ${t === 30 ? 'Bütün yıldızlar senin.' : `Yıldızların: ${t}/30. Yapıları yeniden kurup hepsini toplayabilirsin.`}`;
  Ses.bitti();
  perde('senlik');
}

/* ── Takım kartı ── */
function takimAc() {
  if (G.state !== 'menu' && !(G.state === 'soru' && T)) return;
  Ses.bas();
  if (T && !G.degisir) { balon('Takımı sonraki yapıda değiştirebilirsin.', 2.2); return; }
  G.takimAcik = true;
  kisilerYaz(); perde('takimKart');
}
function kisilerYaz() {
  const no = T ? T.b.no : G.secili, D = [...new Set(BOLUMLER[no - 1].dersler)], odak = document.activeElement && document.activeElement.dataset.id;
  $('takimYazi').textContent = `${BOLUMLER[no - 1].ad}: ${D.map((d) => DERSLER[d].ad).join(', ')}. En çok üç arkadaş seç.`;
  const boy = innerHeight < 420 ? 48 : innerWidth < 620 ? 64 : 84;
  $('kisiler').replaceChildren(...ARKADASLAR.map((a) => {
    const var_ = S.chars.includes(a.id), ic = S.kamp.takim.includes(a.id), d = el('button', 'kisi' + (var_ ? '' : ' yok') + (ic ? ' takimda' : '') + (var_ && D.some((q) => M.usta(a.id, q)) ? ' bilir' : ''));
    d.type = 'button'; d.dataset.id = a.id;
    d.style.setProperty('--ders', DERSLER[a.ders].renk);
    d.append(Sahne.GORSEL.oge(a.tur + (ic ? '_mutlu' : '_bekle'), boy), el('b', '', var_ ? a.ad : '?'), el('span', '', var_ ? DERSLER[a.ders].ad : 'gelecek'));
    if (ic) d.append(ikon('tik', 'tikI'));
    d.setAttribute('aria-pressed', ic ? 'true' : 'false');
    d.setAttribute('aria-label', var_ ? `${a.tam}, ${DERSLER[a.ders].ad}${ic ? ', takımda' : ''}` : 'Henüz gelmedi: bir yapı bitir');
    bas(d, () => kisiSec(a.id, var_, ic));
    return d;
  }));
  if (odak) { const d = $('kisiler').querySelector(`[data-id="${odak}"]`); if (d) d.focus({ preventScroll: true }); }
}
function kisiSec(id, var_, ic) {
  if (!var_) { Ses.bas(); $('takimYazi').textContent = 'Bir yapı bitir, yeni arkadaş gelsin.'; return; }
  if (ic) { if (M.takimdanCik(S, id)) Ses.bas(); else { $('takimYazi').textContent = 'Takımda en az bir arkadaş kalsın.'; return; } }
  else if (M.takimaAl(S, id)) Ses.sec();
  else { Ses.bas(); $('takimYazi').textContent = 'Takım dolu. Önce birine dokun, dinlensin.'; return; }
  kaydet(); kisilerYaz();
}
function takimKapat() {
  if (!G.takimAcik) return;
  G.takimAcik = false;
  Ses.bas(); perde('');
  if (T) { takimDegisti(); $('bTakim').focus({ preventScroll: true }); } else $('bTakimMenu').focus({ preventScroll: true });
}

/* ── Mola ── */
const oyunda = () => ['soru', 'gecis', 'kart', 'son'].includes(G.state);
function molaAc() {
  if (!oyunda() || G.mola) return;
  if (G.takimAcik) { G.takimAcik = false; takimDegisti(); }
  G.mola = true; perde('mola');
}
function molaKapat() { if (!G.mola) return; Ses.bas(); G.mola = false; perde(''); if (G.state === 'kart') $('bDevam').focus({ preventScroll: true }); }

/* ── Bağlantılar ── */
bas($('bPlay'), oynaSecili); bas($('bTakimMenu'), takimAc); bas($('bGeri'), () => bolgeGit(G.bolge - 1)); bas($('bIleri'), () => bolgeGit(G.bolge + 1));
bas($('bMenu'), () => { Ses.bas(); menuAc(T && T.b.no); }); bas($('bMola'), molaAc); bas($('bTakim'), takimAc); bas($('oneri'), oneriAl); bas($('bDevam'), devam);
bas($('molaDevam'), molaKapat); bas($('molaBastan'), bastan); bas($('molaMenu'), () => { Ses.bas(); menuAc(T.b.no); });
bas($('ipTekrar'), bastan); bas($('ipMenu'), () => { Ses.bas(); menuAc(T.b.no); });
bas($('takimTamam'), takimKapat); bas($('senlikMenu'), () => { Ses.bas(); menuAc(10); });
$('cv').addEventListener('pointerdown', (e) => {               // menüde kamptaki yapıya dokununca o yapı seçilir
  if (G.state !== 'menu' || e.button > 0) return;
  const x = (e.clientX - Sahne.V.ex) / Sahne.V.k + Sahne.V.x, i = Sahne.YER.findIndex((q) => Math.abs(q - x) < 150);
  if (i >= 0) yapiSec(i + 1 + (G.bolge - 1) * 5);
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const p = acikPerde(), a = document.activeElement, tus = e.key.toLocaleLowerCase('tr'), gir = e.key === 'Enter' || e.key === ' ';
  if (e.repeat) { if (gir) e.preventDefault(); return; }
  if (p) {
    if (e.key === 'Escape' || (tus === 'p' && G.mola)) { e.preventDefault(); if (G.mola) molaKapat(); else if (G.takimAcik) takimKapat(); return; }
    if (tus === 't' && G.takimAcik) return takimKapat();
    if (gir && (!a || !p.contains(a) || a.tagName !== 'BUTTON')) { e.preventDefault(); p.querySelector('.oy-dugme').click(); }
    return;
  }
  if (G.state === 'menu') {
    if (tus === 't') return takimAc();
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = G.secili + (e.key === 'ArrowRight' ? 1 : -1); if (n >= 1 && n <= 10) yapiSec(n); return; }
    if (gir && (!a || a.tagName !== 'BUTTON' || a.classList.contains('secili'))) { e.preventDefault(); oynaSecili(); }
    return;
  }
  if (!oyunda()) return;
  if (tus === 'p' || e.key === 'Escape') { e.preventDefault(); return molaAc(); }
  if (tus === 't') return $('bTakim').hidden ? undefined : takimAc();
  if (G.state === 'kart' && gir) { e.preventDefault(); return devam(); }
  if (/^[1-4]$/.test(e.key)) { e.preventDefault(); return yanit(+e.key - 1); }
  const h = ['q', 'w', 'e'].indexOf(tus);
  if (h >= 0 && T.takim[h]) dostSec(T.takim[h]);
});
/* Odaktaki tahtaya ya da Devam'a Enter/Boşluk: Devam yukarıdaki dinleyiciden, tahta kendi click'inden çalışır */
let olcuIs = 0;
const olc = () => { cancelAnimationFrame(olcuIs); olcuIs = requestAnimationFrame(yerlesim); };
addEventListener('resize', olc);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(olc);
EduKit.onHidden(() => { if (oyunda()) molaAc(); });

/** Oyun saati: bekleyen işler ve sahne birlikte ilerler; molada ikisi de durur (testler bunu çağırarak saati sarar) */
function zaman(dt) {
  if (!G.mola && !G.takimAcik) {
    G.kilit = Math.max(0, G.kilit - dt);
    if (isler.length) {
      for (const q of isler) q.sn -= dt;
      const biten = isler.filter((q) => q.sn <= 0).sort((x, y) => x.sn - y.sn), nesil = G.nesil;
      isler = isler.filter((q) => q.sn > 0);
      for (const q of biten) { if (G.nesil !== nesil) break; if (!q.iptal) q.is(); }      // iş ekranı değiştirdiyse eskiler çalışmaz
    }
    Sahne.ciz(dt);
  } else Sahne.ciz(0);
}
let onceki = 0;
function kareCiz(t) { zaman(Math.min(0.05, (t - onceki) / 1000 || 0)); onceki = t; requestAnimationFrame(kareCiz); }

/* ── Açılış ── */
tahtaKur();
(async () => {
  const oku = async (ad) => { try { const r = await window.storage.get(ad); return r && r.value ? JSON.parse(r.value) : null; } catch { return null; } };
  const k = M.kayit(await oku(SAVE_KEY)), st = await oku(STATS_KEY);
  S = k.S;
  if (st && typeof st === 'object' && !Array.isArray(st)) STATS = Object.assign(STATS, st);
  if (k.eski) kaydet();
  menuAc();
  if (k.eski) balon(k.yeniUye.length ? `Takımın kampa geldi! Yeni gelen: ${k.yeniUye.map((id) => M.kisi(id).ad).join(', ')}` : 'Takımın kampa geldi!', 4.5);
  requestAnimationFrame(kareCiz);
})();
