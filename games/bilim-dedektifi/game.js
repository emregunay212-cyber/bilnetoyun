/* Bilim Dedektifi — akış: müze planı, büyüteç, kanıt çerçeveleri, vaka sınavı, kanıt defteri, kayıt.
   Kurallar js/motor.js'te (Node'da sınanır), çizim js/cizim.js'te. Süre sayacı ve ceza yok. */
'use strict';

/* global OyunGorsel */
const V = window.BD_VAKALAR, M = window.BD_MOTOR;
const SCENES = V.VAKALAR;
const OYUN = 'bilim-dedektifi';
const $ = (id) => document.getElementById(id);
const SADE = matchMedia('(prefers-reduced-motion: reduce)');

/* ================= Ses ================= */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    buldu: () => { tone(660, 0.1, 'triangle', 0.07); tone(880, 0.12, 'triangle', 0.07, 0.08); tone(1175, 0.18, 'sine', 0.05, 0.17); },
    degil: () => { tone(330, 0.12, 'sine', 0.06); tone(277, 0.2, 'sine', 0.06, 0.11); },
    ortu: () => { tone(300, 0.07, 'triangle', 0.05); tone(420, 0.08, 'triangle', 0.05, 0.06); tone(560, 0.07, 'sine', 0.04, 0.12); },
    ipucu: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'sine', 0.045, i * 0.09)),
    dogru: () => { tone(660, 0.1, 'triangle', 0.07); tone(990, 0.16, 'triangle', 0.07, 0.09); },
    yanlis: () => { tone(294, 0.16, 'sine', 0.06); tone(247, 0.24, 'sine', 0.06, 0.13); },
    kapandi: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.07, i * 0.12)),
  };
})();

/* ================= Skor köprüsü ================= */
const BilnetBridge = {
  QUEUE_KEY: 'bilnet_score_queue',
  async submitScore(payload) {
    const rec = { ...payload, ts: Date.now() };
    try {
      const r = await window.storage.get(this.QUEUE_KEY);
      const q = r && r.value ? JSON.parse(r.value) : [];
      q.push(rec); while (q.length > 50) q.shift();
      await window.storage.set(this.QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* kayıt yoksa oyun sürer */ }
  },
};

/* ================= Kayıt (Genç Bilimci rozeti `cases` alanını okur) ================= */
const STATS_KEY = 'bilimdedektifi_stats';
let STATS = { cases: 0, found: 0, stars: {}, defter: [] };   // stars: {vaka: 0-3}, defter: bulunan kanıtlar
async function loadStats() {
  try {
    const r = await window.storage.get(STATS_KEY), o = r && r.value ? JSON.parse(r.value) : null;
    if (o && typeof o === 'object') {
      STATS = { ...STATS, ...o };
      STATS.cases = Number(STATS.cases) || 0;
      STATS.found = Number(STATS.found) || 0;
      if (!STATS.stars || typeof STATS.stars !== 'object') STATS.stars = {};
      if (!Array.isArray(STATS.defter)) STATS.defter = [];
    }
  } catch (e) { /* bozuk kayıt: sıfırdan */ }
  if (G.state === 'menu') renderMenu();
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)); } catch (e) { /* depo kapalı */ } }

/* ================= Resimler ================= */
const GORSEL = window.OYUN_GORSEL && window.OYUN_GORSEL[OYUN] ? OyunGorsel.ac(OYUN, { once: ['muze'] }) : null;
if (GORSEL) GORSEL.hazir.catch(() => {});
const oge = (ad, boy, sinif) => (GORSEL && GORSEL.var(ad) ? GORSEL.oge(ad, boy, sinif) : document.createElement('span'));
const ikon = (ad, sinif) => { const r = new Image(); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; r.className = sinif || 'oy-ikon'; return r; };
function yildizlar(n, kutu) { kutu.replaceChildren(...[0, 1, 2].map((i) => ikon('yildiz', i < n ? '' : 'bos'))); }
/* Bir vakanın istediği dosyalar: salonun resmi ve parça sayfaları (menüde inmez, salona girince iner). */
function salonDosyalari(vaka) {
  if (!GORSEL) return [];
  const K = window.OYUN_GORSEL[OYUN].kare, D = new Set(['sahne_' + vaka.salon]);
  for (const ad of ['zip_bak', 'o_' + vaka.salon, ...Object.keys({ ...vaka.hedef, ...vaka.oteki }).map((x) => 'n_' + x)]) if (K[ad]) D.add(K[ad][0]);
  return [...D];
}
const salonuYukle = (vaka) => Promise.all(salonDosyalari(vaka).map((d) => GORSEL.yukle(d)));

/* ================= Durum ================= */
const G = {
  state: 'menu', onceki: 'menu', scene: null, vaka: null,
  hazir: false, sonra: null, bilgiKalan: 0, sorulan: {}, tanit: 0, ilkBilgi: 0,
};
const C = window.BD_CIZIM.ac({ cv: $('cv'), mercek: $('cam'), gorsel: GORSEL, motor: M, zemin: (s) => V.SALONLAR[s].renk });
C.S.sade = SADE.matches;
/* Büyüteç: (x, y) baktığı nokta (sahne), hedef: altındaki şey, sure: üstünde durma süresi, id: merceği tutan parmak */
const B = { acik: false, tur: 'fare', x: 720, y: 480, gx: 720, gy: 480, px: 0, py: 0, hedef: null, sure: 0, basili: false, id: 0, t0: 0, bx: 0, by: 0, kilit: 0, kx: 0, ky: 0, oynadi: false };

function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }
function perde(id, acik) { $(id).classList.toggle('show', acik); }

/* ================= Müze planı ================= */
const siradakiVaka = () => { const i = SCENES.findIndex((v) => !STATS.stars[v.id]); return i < 0 ? 0 : M.acikMi(SCENES, STATS.stars, i) ? i : 0; };
function renderMenu() {
  const sira = siradakiVaka(), bitti = SCENES.every((v) => STATS.stars[v.id]), basladi = SCENES.some((v) => STATS.stars[v.id]);
  $('baslaYazi').textContent = bitti ? 'Baştan oyna' : basladi ? `Devam et: ${SCENES[sira].ad}` : 'Başla';
  $('defterYazi').textContent = `Kanıt defteri ${STATS.defter.length}/${V.DEFTER.length}`;
  const P = $('plan');
  P.replaceChildren();
  [['1. kat', 0], ['2. kat', 8]].forEach(([ad, bas]) => {
    const kat = document.createElement('section'), h = document.createElement('h2'), k = document.createElement('div');
    kat.className = 'kat'; h.textContent = ad; k.className = 'kapilar';
    SCENES.slice(bas, bas + 8).forEach((v, j) => {
      const i = bas + j, acik = M.acikMi(SCENES, STATS.stars, i), y = STATS.stars[v.id] || 0;
      const b = document.createElement('button');
      b.className = 'caseCard' + (acik ? '' : ' kilitli') + (i === sira && !bitti ? ' sira' : '');
      b.dataset.i = i;
      b.setAttribute('aria-label', `Vaka ${i + 1}: ${v.ad}, ${V.SALONLAR[v.salon].ad}, ${acik ? y + ' yıldız' : 'kilitli'}`);
      const kapi = document.createElement('span'), yazi = document.createElement('span'), yz = document.createElement('span');
      kapi.className = 'kapi'; kapi.style.setProperty('--renk', V.SALONLAR[v.salon].renk);
      kapi.append(oge('kapi_' + v.salon, 132));
      if (!acik) kapi.append(ikon('kilit', 'kilit'));
      yazi.className = 'caseName'; yazi.textContent = v.ad.replace(/kahra(?=manlar)|dedek(?=tifleri)|solu(?=yanlar)|takı(?=lanlar)/, '$&\u00AD');   // dar telefonda sığmayan sözcük heceden bölünür, komşunun adına binmez
      yz.className = 'caseStars'; yildizlar(y, yz);
      b.append(kapi, yazi, yz);
      k.append(b);
    });
    kat.append(h, k);
    P.append(kat);
  });
}
$('plan').addEventListener('click', (e) => {
  const b = e.target.closest('.caseCard');
  if (!b) return;
  const i = +b.dataset.i;
  if (b.classList.contains('kilitli')) { EduKit.toast(`Bu kapı kilitli. Önce "${SCENES[i - 1].ad}" vakasını kapat.`); return; }
  Ses.init(); startCase(SCENES[i]);
});
$('bBasla').addEventListener('click', () => { Ses.init(); startCase(SCENES[siradakiVaka()]); });

/* ================= Kanıt defteri ================= */
let defterSalon = 'orman';
function defterCiz() {
  const var_ = new Set(STATS.defter), L = $('defterListe');
  $('defterSayi').textContent = `${STATS.defter.length}/${V.DEFTER.length}`;
  const sek = document.createElement('div'), izgara = document.createElement('div');
  sek.className = 'sekmeler'; izgara.className = 'kartlar';
  for (const s of Object.keys(V.SALONLAR)) {
    const D = V.DEFTER.filter((d) => d.salon === s), b = document.createElement('button');
    b.className = 'sekme' + (s === defterSalon ? ' on' : '');
    b.dataset.salon = s;
    b.setAttribute('aria-pressed', s === defterSalon);
    b.textContent = `${V.SALONLAR[s].ad.replace(' salonu', '')} ${D.filter((d) => var_.has(d.id)).length}/${D.length}`;
    sek.append(b);
  }
  for (const d of V.DEFTER.filter((q) => q.salon === defterSalon)) {
    const k = document.createElement('div'), r = document.createElement('div'), y = document.createElement('div'), a = document.createElement('b'), p = document.createElement('p');
    const v = var_.has(d.id);
    k.className = 'kart' + (v ? '' : ' bos');
    r.className = 'resim';
    if (v) r.append(oge('n_' + d.id, 74)); else r.append(ikon('kilit', ''));
    a.textContent = v ? d.ad : 'Bulunmadı';
    p.textContent = v ? d.bilgi : 'Bu kanıt hâlâ müzede bir yerde.';
    y.append(a, p); k.append(r, y); izgara.append(k);
  }
  L.replaceChildren(sek, izgara);
}
$('bDefter').addEventListener('click', () => { G.state = 'defter'; defterCiz(); show('screen-defter'); });
$('bDefterKapat').addEventListener('click', menuyeDon);
$('defterListe').addEventListener('click', (e) => { const b = e.target.closest('.sekme'); if (b) { defterSalon = b.dataset.salon; defterCiz(); $('defterListe').scrollTop = 0; } });

function menuyeDon() {
  G.state = 'menu'; G.sonra = null; G.vaka = null;
  mercekKapat();
  ['quizVeil', 'pauseVeil', 'kapanis'].forEach((x) => perde(x, false));
  renderMenu(); show('screen-menu');
  const s = document.querySelector('.caseCard.sira');
  if (s && SCENES.indexOf(G.scene) >= 0) s.scrollIntoView({ block: 'nearest' });
}

/* ================= Yerleşim ================= */
function boyutla() {
  const ek = $('screen-game'), w = innerWidth, h = innerHeight;
  const yatay = w / h >= 1.2, kisa = yatay && h < 440;
  ek.classList.toggle('yatay', yatay);
  ek.classList.toggle('kisa', kisa);
  // basık pencere (okul bilgisayarı, geniş tahta): levha sahnenin üstünde kalırsa sahne resimden de basık olur ve nesneler küçülür;
  // levha yan sütuna geçer, sahne boydan boya uzar. Sayılar üstte levhalı yerleşimin çerçeve ve boşlukları (stil.css .yatay)
  ek.classList.toggle('yan', yatay && !kisa && (w - 92 - Math.min(Math.max(214, w * 0.21), 280)) / (h - 159) > 1.88);
  if (!ek.classList.contains('show')) return;
  const cer = $('sahne'), dikey = !ek.classList.contains('yatay');
  // dikey ekran: sahne enine göre uzar ama gösterge, levha ve çerçeveler hep ekranda kalır
  const kalan = h - ['gosterge', 'gorev', 'kanit'].reduce((t, x) => t + $(x).offsetHeight, 0) - 34;
  cer.style.maxHeight = dikey ? Math.round(Math.min(cer.offsetWidth * 1.17, kalan)) + 'px' : '';
  const k = $('cv').getBoundingClientRect();
  if (k.width < 20 || k.height < 20) return;
  C.boyutla(k.width, k.height);
  const kk = Math.min(k.width, k.height);
  C.mercekBoyu(Math.round(kk < 330 ? 58 : kk < 480 ? 66 : EduKit.clamp(kk * 0.125, 84, 150)));      // geniş tahtada nesneyle birlikte büyür
  $('mercek').style.setProperty('--r', C.S.R + 'px');
  halkaKur(C.S.R);
}
/* Pirinç halka: camın yarıçapı çizimde 77 piksel; resim yoksa düz halka */
let halkaR = 0;
function halkaKur(R) {
  if (halkaR === R) return;
  halkaR = R;
  const o = GORSEL && GORSEL.olcu('mercek'), h = $('halka');
  h.style.cssText = '';
  if (!o) { h.style.cssText = `left:${-R}px;top:${-R}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;box-shadow:0 0 0 8px #d9a441`; h.replaceChildren(); return; }
  const k = R / 75, c = oge('mercek', Math.max(o.w, o.h) * k);
  c.style.left = o.x * k + 'px'; c.style.top = o.y * k + 'px';
  h.replaceChildren(c);
}
addEventListener('resize', boyutla);
if (window.ResizeObserver) new ResizeObserver(boyutla).observe($('screen-game'));

/* ================= Vaka ================= */
function startCase(scene) {
  G.state = 'playing'; G.scene = scene; G.sonra = null; G.hazir = false; G.bilgiKalan = 0;
  ['quizVeil', 'pauseVeil', 'kapanis'].forEach((x) => perde(x, false));
  $('ucan').replaceChildren();
  const no = SCENES.indexOf(scene);
  const olcu = (ad) => GORSEL && GORSEL.olcu(ad);
  const vaka = new M.Vaka(scene, V.SALONLAR[scene.salon], V.NESNELER, { tohum: (Math.random() * 4294967296) >>> 0, olcu, sorulan: G.sorulan[scene.id] });
  G.vaka = vaka;
  C.yeni(vaka, scene.salon);
  C.S.yedek = false;
  $('vakaNo').textContent = `${no + 1}/${SCENES.length}`;
  $('vakaAd').textContent = scene.ad;
  $('cv').setAttribute('aria-label', `${V.SALONLAR[scene.salon].ad}. Ok tuşlarıyla merceği gezdir, Enter ile seç, Boşluk ile ipucu al.`);
  yuvalariKur();
  ipucuYaz();
  gorevYaz();
  zipKoy('zip_dur_0');
  show('screen-game');
  mercekKapat();
  boyutla();
  $('cv').focus({ preventScroll: true });
  const ilk = STATS.cases === 0 && no === 0;
  G.tanit = ilk && !SADE.matches ? 2.6 : 0;              // merceğin kendiliğinden gösterisi (çocuk oynayınca kesilir)
  G.ilkBilgi = ilk ? 2.8 : 0;                            // "nasıl oynanır" yazısı: gösteri kesilse de çıkar
  B.oynadi = false; B.kilit = 0;                         // önceki vakanın dokunuş kilidi yenisine geçmesin
  const basla = (yedek) => { if (G.vaka === vaka && !G.hazir) { C.S.yedek = yedek; C.S.t = 0; G.hazir = true; } };
  if (!GORSEL) basla(true);
  else {
    salonuYukle(scene).then(() => { if (G.vaka === vaka) { C.S.yedek = false; basla(false); } }, () => basla(true));
    G.yedekKalan = 6;                                   // resimler bu sürede inmezse düz şekillerle başla
  }
}

function yuvalariKur() {
  const L = $('yuvalar');
  L.style.setProperty('--n', G.vaka.toplam);
  L.replaceChildren(...Array.from({ length: G.vaka.toplam }, () => {
    const y = document.createElement('div'), c = document.createElement('div'), a = document.createElement('span');
    y.className = 'yuva'; c.className = 'cam'; a.className = 'ad';
    y.append(c, a);
    return y;
  }));
}
const ipucuYaz = () => { $('ipucuSayi').textContent = G.vaka.ipucu; $('bIpucu').disabled = G.vaka.ipucu <= 0; };
/* Pirinç levha: görev ya da (bir süreliğine) seçilen nesnenin bilgisi */
function gorevYaz() {
  const g = $('gorev'), i = $('gorevIc'), b = document.createElement('b');
  g.className = '';
  b.textContent = G.vaka.toplam;
  const [once, sonra] = G.scene.gorev.split('{n}');
  i.replaceChildren(once, b, sonra);
}
function bilgi(tur, ad, yazi, sure = 4) {
  const g = $('gorev'), i = $('gorevIc'), b = document.createElement('b');
  g.className = '';
  void g.offsetWidth;                                     // aynı renkte iki bilgi üst üste gelince yine kıpırdasın
  g.className = tur;
  // cümle zaten adla başlıyorsa ad iki kez yazılmaz; koyu yazı ekiyle birlikte sözcüğün sonuna dek sürer ("Salyangozun")
  const basta = yazi.startsWith(ad), son_ = basta ? ad.length + /^[\p{L}’']*/u.exec(yazi.slice(ad.length))[0].length : 0;
  b.textContent = basta ? yazi.slice(0, son_) : /[.!?]$/.test(ad) ? ad : ad + '.';
  i.replaceChildren(b, basta ? yazi.slice(son_) : ` ${yazi}`);
  G.bilgiKalan = sure;
}
let zipSon = '';
function zipKoy(ad) {
  if (zipSon === ad) return;
  zipSon = ad;
  $('zipKose').replaceChildren(oge(ad, 128));
}

function nesneSec(i) {
  const s = G.vaka.sec(i);
  if (!s) return;
  const n = s.n, k = M.kutu(n, C.S.g.yon, C.S.g.olcek, 1);
  if (s.tur === 'dogru') {
    if (n.ortu >= 0) G.vaka.ortu[n.ortu].acik = true;      // örtünün ardından seçildiyse örtü de açılsın
    C.yildizSac(k.cx, k.cy);
    Ses.buldu();
    ucur(n, k);
    if (!STATS.defter.includes(n.id)) { STATS.defter.push(n.id); saveStats(); }
    bilgi('iyi', n.ad, s.yazi, s.son ? 30 : Math.max(4.5, M.okuma(s.yazi)));
    zipKoy('zip_sevinc_1'); G.zipKalan = 1.4;
    if (s.son) { mercekKapat(); salonOnyukle(); }
  } else {
    n.v.salla = 1;
    if (s.tur === 'yanlis') Ses.degil();
    bilgi('degil', n.ad, s.yazi, Math.max(4.5, M.okuma(`${n.ad} ${s.yazi}`)));
    zipKoy('zip_bak'); G.zipKalan = 1.8;
  }
  B.hedef = null; B.sure = 0;
}
function ortuAc(i) {
  const o = G.vaka.ortu[i], s = G.vaka.ortuAc(i);
  if (!s) return;
  const k = M.ortuKutu(o, C.S.g.yon, C.S.g.olcek);
  C.sac(k.cx, k.cy, C.RENK[G.scene.salon], 9, 260);
  Ses.ortu();
  if (s.bos) bilgi('degil', 'Burası boş.', 'Başka bir yere bak.', 1.6);
  B.hedef = null; B.sure = 0;
  if (B.tur === 'tus' && !s.bos) {                         // klavyede imleç açılan nesnede kalır: yeniden ok aramak gerekmez
    const d = M.duraklar(G.vaka, C.S.g.yon, C.S.g.olcek).find((h) => h.tur === 'nesne' && h.i === s.nesne);
    B.gx = d.x; B.gy = d.y; B.hedef = { tur: 'nesne', i: s.nesne };
  }
}
function eylem(h) { if (h) { B.oynadi = true; if (h.tur === 'ortu') ortuAc(h.i); else nesneSec(h.i); } }
/* Fare ve parmak: çift dokunuşun ikincisi, açılan örtünün ya da alınan kanıtın yanındakini seçmesin */
function dokunusEylemi(h) {
  if (B.kilit > 0 && Math.hypot(B.px - B.kx, B.py - B.ky) < 32) return;
  if (h) { B.kilit = M.AYAR.ORTU_KILIT; B.kx = B.px; B.ky = B.py; }
  eylem(h);
}

/* Bulunan nesne kanıt çerçevesine uçar (yalnız gösteri; oyun buna bağlı değildir). */
function ucur(n, k) {
  const y = $('yuvalar').children[G.vaka.bulunan.length - 1];
  if (!y) return;
  const cam = y.querySelector('.cam'), hedef = cam.getBoundingClientRect(), t = $('cv').getBoundingClientRect();
  y.classList.add('dolu');
  y.querySelector('.ad').textContent = n.ad;
  const ic = Math.min(hedef.width, hedef.height) * 0.78, r = GORSEL && GORSEL.var('n_' + n.id) && !C.S.yedek ? oge('n_' + n.id, ic) : null;
  if (!r) { cam.textContent = n.ad.slice(0, 2); return; }
  cam.replaceChildren(r);
  if (SADE.matches) return;
  const boy = Math.max(k.w, k.h) * C.S.g.s, u = oge('n_' + n.id, Math.max(boy, ic)), d = document.createElement('div');
  const x0 = t.left + C.ekranX(k.cx), y0 = t.top + C.ekranY(k.cy), x1 = hedef.left + hedef.width / 2, y1 = hedef.top + hedef.height / 2;
  d.append(u);
  $('ucan').append(d);
  if (!d.animate) { d.remove(); return; }
  r.style.opacity = 0;
  const son = ic / Math.max(boy, ic), ara = Math.min(y0, y1) - 60;
  const T = (x, y2, s) => `translate(${x}px, ${y2}px) translate(-50%, -50%) scale(${s})`;
  const a = d.animate([
    { transform: T(x0, y0, boy / Math.max(boy, ic)), easing: 'cubic-bezier(.2,.8,.4,1)' },
    { transform: T(x0 + (x1 - x0) * 0.25, Math.max(40, Math.min(y0 - 40, ara + 40)), 1.35), offset: 0.4, easing: 'cubic-bezier(.5,0,.7,.4)' },
    { transform: T(x1, y1, son) },
  ], { duration: 720 });
  const bitir = () => { r.style.opacity = ''; y.classList.add('kondu'); d.remove(); };
  a.onfinish = bitir; a.oncancel = bitir;
}

function ipucu() {
  if (!oynanir()) return;                                  // son gerekçe okunurken ipucu yok, yazıyı silmesin
  const i = G.vaka.ipucuVer();
  if (i < 0) { bilgi('degil', 'İpucun kalmadı.', 'Merceği köşelerde gezdir.', 2.4); return; }
  const k = M.kutu(G.vaka.nesne[i], C.S.g.yon, C.S.g.olcek, G.vaka.nesne[i].acik ? 1 : 0), s = C.S.g;
  const sinir = (v, a, b) => Math.min(Math.max(v, a), b);
  C.S.isik = { x: sinir(k.cx + (Math.random() - 0.5) * 70, s.x + 90, s.x + s.w - 90), y: sinir(k.cy + (Math.random() - 0.5) * 50, s.y + 90, s.y + s.h - 90), r: 165, t: 0, sure: 3.4 };
  Ses.ipucu();
  ipucuYaz();
  bilgi('ipucu', 'Işığın altına bak!', 'Aradığın kanıt orada.', 3);
}
$('bIpucu').addEventListener('click', () => { ipucu(); $('cv').focus({ preventScroll: true }); });

/* ================= Büyüteç ================= */
function mercekKapat() {
  B.acik = false; B.basili = false; B.hedef = null; B.sure = 0;
  $('mercek').classList.remove('show'); $('etiket').classList.remove('show');
}
const pay = () => Math.min(46, Math.max(14, 17 / C.S.g.s));
const altindaki = () => M.vur(G.vaka, C.S.g.yon, C.S.g.olcek, B.x, B.y, pay());
const ayni = (a, b) => !!a && !!b && a.tur === b.tur && a.i === b.i;
function bak(px, py) {
  const k = $('cv').getBoundingClientRect();
  B.px = px; B.py = py;
  B.x = C.sahneX(Math.min(Math.max(px - k.left, 0), k.width));
  B.y = C.sahneY(Math.min(Math.max(py - k.top, 0), k.height));
  const h = altindaki();
  if (!ayni(h, B.hedef)) { B.hedef = h; B.sure = 0; }
}
const oynanir = () => G.state === 'playing' && G.hazir && G.vaka.asama === 'ara';
const cv = $('cv');
cv.addEventListener('pointerdown', (e) => {
  if (G.state === 'playing' && G.vaka.asama === 'gecis') { G.vaka.gec(); return; }   // son gerekçeyi okuyan beklemez
  if (!oynanir() || (e.pointerType === 'mouse' && e.button)) return;
  e.preventDefault();
  Ses.init(); G.tanit = 0;
  cv.focus({ preventScroll: true });
  B.acik = true;
  if (e.pointerType === 'mouse') { B.tur = 'fare'; bak(e.clientX, e.clientY); dokunusEylemi(B.hedef); return; }
  B.tur = 'parmak'; B.basili = true; B.id = e.pointerId; B.t0 = performance.now(); B.bx = e.clientX; B.by = e.clientY; B.surukle = false;
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* yapay olay */ }
  bak(e.clientX, e.clientY);
});
cv.addEventListener('pointermove', (e) => {
  if (!oynanir()) return;
  if (e.pointerType === 'mouse') { B.tur = 'fare'; B.acik = true; G.tanit = 0; } else if (!B.basili || e.pointerId !== B.id) return;      // tuvalde duran öbür parmak merceği oynatmaz
  else if (Math.hypot(e.clientX - B.bx, e.clientY - B.by) > 10) B.surukle = true;
  bak(e.clientX, e.clientY);
});
cv.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse' || !B.basili || e.pointerId !== B.id) return;
  const h = B.hedef, kisa = !B.surukle, durdu = B.sure >= 0.3;
  mercekKapat();
  // kısa dokunuş seçer; sürüklerken ancak üstünde durulan şey seçilir (yanlışlıkla seçim olmasın)
  if (oynanir() && (kisa || durdu)) dokunusEylemi(h);
});
cv.addEventListener('pointercancel', (e) => { if (!B.basili || e.pointerId === B.id) mercekKapat(); });
cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && B.tur === 'fare') mercekKapat(); });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

/* Ok tuşları: o yöndeki en yakın nesneye ya da örtüye atlar */
function okla(dx, dy) {
  if (!oynanir()) return;
  G.tanit = 0;
  const L = M.duraklar(G.vaka, C.S.g.yon, C.S.g.olcek), ilk = !B.acik || B.tur !== 'tus';
  if (ilk) { B.x = B.gx = 720; B.y = B.gy = 480; }
  const iyi = ilk ? L.reduce((a, h) => (Math.hypot(h.x - 720, h.y - 480) < Math.hypot(a.x - 720, a.y - 480) ? h : a)) : M.komsu(L, B.gx, B.gy, dx, dy);
  B.tur = 'tus'; B.acik = true;
  if (iyi) { B.gx = iyi.x; B.gy = iyi.y; B.hedef = { tur: iyi.tur, i: iyi.i }; B.sure = 0; }
}

let etiketYazi = '';
function mercekCiz(dt, gecen) {
  const el = $('mercek'), et = $('etiket'), t = cv.getBoundingClientRect(), R = C.S.R;
  if (G.tanit > 0 && oynanir()) {                          // ilk vaka: mercek kendiliğinden bir örtünün üstünden geçer
    G.tanit -= dt;
    const k = M.ortuKutu(G.vaka.ortu[0], C.S.g.yon, C.S.g.olcek), q = 1 - Math.max(0, G.tanit) / 2.6, e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
    B.tur = 'tanit'; B.acik = G.tanit > 0;
    B.x = 720 + (k.cx - 720) * e; B.y = 300 + (k.cy - 300) * e; B.hedef = null;
  }
  if (!B.acik || !oynanir()) { el.classList.remove('show'); et.classList.remove('show'); return; }
  if (B.tur === 'tus') { const h = SADE.matches ? 1 : 1 - Math.exp(-dt * 16); B.x += (B.gx - B.x) * h; B.y += (B.gy - B.y) * h; }
  if (B.hedef) B.sure += gecen;
  let cx, cy, aci = -42;                                     // fare: cam imlecin üstünde, sap sağ altta
  if (B.tur === 'parmak') {
    cx = B.px; cy = B.py - R - 52;
    if (cy < R * 0.8) { cy = Math.max(R * 0.8, cy); cx = B.px + (B.px > innerWidth / 2 ? -1 : 1) * (R + 48); }
    cx = Math.min(Math.max(cx, R + 4), innerWidth - R - 4);
    aci = -Math.atan2(B.px - cx, B.py + 8 - cy) * 180 / Math.PI;
  } else { cx = t.left + C.ekranX(B.x); cy = t.top + C.ekranY(B.y); }
  C.camCiz(B.x, B.y);
  el.style.transform = `translate(${cx}px, ${cy}px)`;
  $('halka').style.transform = `rotate(${aci}deg)`;
  el.classList.add('show');
  const goster = B.hedef && B.sure >= (B.tur === 'tus' ? 0.12 : 0.3);
  if (goster) {
    const y = B.hedef.tur === 'ortu' ? 'Arkasına bak' : G.vaka.nesne[B.hedef.i].ad;
    const z = B.tur === 'parmak' ? 'Bırak: ' + (B.hedef.tur === 'ortu' ? 'aç' : 'seç') : '';
    if (etiketYazi !== y + z) {
      etiketYazi = y + z;
      const i = document.createElement('i'); i.textContent = z;
      et.replaceChildren(y, ...(z ? [i] : []));
    }
    const gen = et.offsetWidth / 2 + 6;
    // etiket halkanın altında asılı durur; ekranın dibinde halkanın üstüne çıkar
    const ey = cy + R - 6 + et.offsetHeight > innerHeight - 4 ? cy - R + 6 - et.offsetHeight : cy + R - 6;
    et.style.transform = `translate(${Math.min(Math.max(cx, gen), innerWidth - gen)}px, ${ey}px) translate(-50%, 0)`;
  }
  et.classList.toggle('show', !!goster);
}

/* İlk vakada "nasıl oynanır": görev okunduktan sonra, herkese bir kez. O sırada bir bilgi duruyorsa onun bitmesini bekler. */
function ilkBilgi(gecen) {
  if (!(G.ilkBilgi > 0) || !oynanir()) return;
  G.ilkBilgi -= gecen;
  if (G.ilkBilgi > 0) return;
  if (G.bilgiKalan > 0) { G.ilkBilgi = 0.3; return; }
  const parmak = B.tur === 'parmak' || (B.tur !== 'fare' && matchMedia('(pointer: coarse)').matches);
  bilgi('ipucu', 'Çalıların arkasına da bak!', B.tur === 'tus' ? 'Oklarla gez, Enter ile seç.' : parmak ? 'Parmağını basılı tutup merceği gezdir.' : 'Merceği gezdir, bulunca tıkla.', 5.5);
}

/* ================= Vaka sınavı ================= */
function salonOnyukle() {                                 // sınav sürerken sıradaki salon insin
  const s = SCENES[SCENES.indexOf(G.scene) + 1];
  if (s && GORSEL) salonuYukle(s).catch(() => {});
}
function showQuizQ() {
  const K = G.vaka, q = K.sorular[K.soruNo];
  G.state = 'quiz';
  G.bilgiKalan = 0; gorevYaz();
  $('qzInfo').textContent = `Vaka sınavı ${K.soruNo + 1}/${K.sorular.length}`;
  $('qzZip').replaceChildren(oge('zip_dusun', 64));
  $('qzText').textContent = q.soru;
  $('qzAc').textContent = '';
  $('qzAc').className = '';
  $('qzOpts').className = 'yeni';                         // şıklar yarım saniyede belirir (o sırada yanıt sayılmaz)
  $('bGec').classList.remove('show');
  $('qzOpts').replaceChildren(...q.sik.map((s, i) => {
    const b = document.createElement('button'), h = document.createElement('b'), y = document.createElement('span');
    b.className = 'oy-sik'; h.textContent = i + 1; y.textContent = s;
    b.append(h, y);
    b.addEventListener('click', (e) => { e.stopPropagation(); if (G.vaka.asama === 'cevap') gec(); else cevapla(i); });
    return b;
  }));
  perde('quizVeil', true);
}
function cevapla(i) {
  const c = G.state === 'quiz' && G.vaka.cevapla(i);
  if (!c) return;
  $('bGec').classList.add('show');
  $('qzOpts').className = 'bitti';
  [...$('qzOpts').children].forEach((b, j) => { if (j === c.dogruSik) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
  $('qzAc').className = c.dogru ? 'iyi' : 'degil';
  const b = document.createElement('b');
  b.textContent = c.dogru ? 'Doğru!' : `Doğrusu: ${G.vaka.sorular[G.vaka.soruNo].sik[c.dogruSik]}.`;
  $('qzAc').replaceChildren(b, ` ${c.aciklama}`);
  $('qzZip').replaceChildren(oge(c.dogru ? 'zip_sevinc_1' : 'zip_bak', 64));
  if (c.dogru) Ses.dogru(); else Ses.yanlis();
  if (G.vaka.soruNo === G.vaka.sorular.length - 1) vakaYaz();
}
function gec() { if (G.state === 'quiz' && G.vaka.asama === 'cevap') G.vaka.gec(); }
$('quizVeil').addEventListener('click', gec);

/* ================= Vaka sonu ================= */
const GECIS_SN = 2.4;
/* Vakanın sonucu son yanıtla birlikte yazılır (bir kez): son açıklamayı okurken çıkan çocuk vakayı kaybetmez */
function vakaYaz() {
  const K = G.vaka, yildiz = K.yildiz;
  if (K.yazildi) return;
  K.yazildi = true;
  G.sorulan[G.scene.id] = K.sorular.map((s) => s.no);
  if ((STATS.stars[G.scene.id] || 0) < yildiz) STATS.stars[G.scene.id] = yildiz;
  STATS.cases++; STATS.found += K.bulunan.length;
  saveStats();
  BilnetBridge.submitScore({
    gameId: OYUN, score: K.puan, tier: G.scene.tier,
    stats: { found: K.bulunan.length, total: K.toplam, quizOk: K.dogru, scene: G.scene.id },
  });
}
function finishCase() {
  const yildiz = G.vaka.yildiz, no = SCENES.indexOf(G.scene);
  perde('quizVeil', false);
  mercekKapat();
  G.state = 'result';
  vakaYaz();
  Ses.kapandi();
  const siradaki = SCENES[no + 1];
  // Sırada vaka varsa sonuç ekranı açılmaz, kendiliğinden geçer; ekran yalnız son vakada (oyun bitti) çıkar.
  if (siradaki) {
    EduKit.toast(`Vaka kapandı! ${yildiz} yıldız. Sıradaki: ${siradaki.ad}`, GECIS_SN * 1000);
    $('kapanisYazi').textContent = G.scene.ad;
    yildizlar(yildiz, $('kapanisYildiz'));
    $('kapanisZip').replaceChildren(oge('zip_sevinc_0', 150), oge('zip_sevinc_1', 150));
    perde('kapanis', true);
    G.sonra = { kalan: GECIS_SN, is: () => startCase(siradaki) };
    return;
  }
  const top = SCENES.reduce((a, v) => a + (STATS.stars[v.id] || 0), 0);
  $('resZip').replaceChildren(oge('zip_sevinc_1', 150));
  $('resTitle').textContent = SCENES.every((v) => STATS.stars[v.id]) ? 'Müze düzene girdi!' : 'Son vaka kapandı!';
  $('resStats').textContent = `${top}/${SCENES.length * 3} yıldız topladın, kanıt defterinde ${STATS.defter.length} kanıt var. ${top < SCENES.length * 3 ? 'Eksik yıldızlar için salonlara yeniden girebilirsin.' : 'Eksik yıldızın kalmadı!'}`;
  show('screen-result');
}
$('bAgain').addEventListener('click', () => startCase(SCENES[0]));
$('bMenu').addEventListener('click', menuyeDon);

/* ================= Duraklatma ================= */
const durdurulur = () => G.state === 'playing' || G.state === 'quiz' || (G.state === 'result' && !!G.sonra);
function pauseGame() {
  if (!durdurulur()) return;
  G.onceki = G.state; G.state = 'paused';
  mercekKapat();
  perde('pauseVeil', true);
  $('bResume').focus({ preventScroll: true });
}
function devam() {
  if (G.state !== 'paused') return;
  G.state = G.onceki; son = 0;
  perde('pauseVeil', false);
  if (G.state === 'playing') cv.focus({ preventScroll: true });
}
$('bPause').addEventListener('click', pauseGame);
$('bResume').addEventListener('click', devam);
$('bYeniden').addEventListener('click', () => { if (G.state === 'paused') startCase(G.scene); });
$('bQuit').addEventListener('click', menuyeDon);
EduKit.onHidden(() => { pauseGame(); saveStats(); });

/* ================= İkinci parmak ================= */
/* Bir parmak ekranda dururken (tableti tutan el) tarayıcı öbür parmağın dokunuşundan "click" üretmez: şıklar ve düğmeler yine çalışsın.
   Düğmenin üstünde uzun duran parmak (yine tutan el) kalkınca basmış sayılmaz */
let ikinci = null, ikinciAn = -1e4;
const dugmesi = (e) => { const d = document.elementFromPoint(e.clientX, e.clientY); return d && d.closest('button:not(:disabled)'); };
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) ikinci = { id: e.pointerId, d: dugmesi(e), t: e.timeStamp }; });
addEventListener('pointerup', (e) => {
  const q = ikinci;
  if (!q || e.pointerId !== q.id) return;
  ikinci = null;
  if (q.d && q.d === dugmesi(e) && e.timeStamp - q.t < 900) { q.d.click(); ikinciAn = performance.now(); }
});
addEventListener('click', (e) => { if (e.isTrusted && e.detail && performance.now() - ikinciAn < 350) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);   // tarayıcı yine de üretirse iki kez sayılmaz

/* ================= Klavye ================= */
const OK = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'p' || e.key === 'P') { if (G.state === 'paused') devam(); else pauseGame(); return; }
  const dugme = document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement.getClientRects().length > 0;
  // menüde ve son ekranda Enter ya da boşluk büyük düğmeye basar (tam ekranda Tab kapalı, düğmeye başka türlü gidilemez)
  if ((e.key === 'Enter' || e.key === ' ') && !dugme && (G.state === 'menu' || (G.state === 'result' && !G.sonra))) { e.preventDefault(); if (!e.repeat) $(G.state === 'menu' ? 'bBasla' : 'bAgain').click(); return; }
  if (G.state === 'playing') {
    if (OK[e.key]) { e.preventDefault(); Ses.init(); okla(...OK[e.key]); }
    else if (e.key === ' ' && !(dugme && document.activeElement.id === 'bPause')) { e.preventDefault(); if (!e.repeat) { Ses.init(); ipucu(); } }
    else if (e.key === 'Enter' && !dugme) {
      e.preventDefault();
      if (e.repeat) return;
      if (G.vaka.asama === 'gecis') G.vaka.gec(); else if (oynanir() && B.acik) eylem(B.hedef);
    }
  } else if (G.state === 'quiz') {
    if (e.repeat) { e.preventDefault(); return; }            // basılı kalan tuş soruyu yanıtlamaz
    if (e.key >= '1' && e.key <= '4') { if (G.vaka.asama === 'cevap') gec(); else cevapla(+e.key - 1); }
    else if ((e.key === 'Enter' || e.key === ' ') && G.vaka.asama === 'cevap') { e.preventDefault(); gec(); }
  }
});

/* ================= Oyun saati ================= */
let son = 0;
function kare(t) {
  requestAnimationFrame(kare);
  // bekleyişler gerçek saatle akar (yavaş cihazda 2,4 sn uzayıp 8 sn olmasın); canlandırma ve mercek küçük adımla
  const gecen = son ? Math.min(0.25, (t - son) / 1000) : 0, dt = Math.min(0.05, gecen);
  son = t;
  if (G.state !== 'playing' && G.state !== 'quiz' && G.state !== 'result') return;
  if (G.sonra) {
    G.sonra.kalan -= gecen;
    if (G.sonra.kalan <= 0) { const q = G.sonra.is; G.sonra = null; q(); }
  }
  if (G.state === 'playing' && !G.hazir) {
    G.yedekKalan -= gecen;
    if (G.yedekKalan <= 0) { C.S.yedek = true; C.S.t = 0; G.hazir = true; }
  }
  if (!G.vaka || G.state === 'result') { if (G.vaka) { C.ilerle(dt); C.ciz(); } return; }
  if (G.hazir) {
    for (const o of G.vaka.ilerle(gecen)) {
      if (o.tur === 'soru') showQuizQ();
      else if (o.tur === 'bitti') { finishCase(); return; }
      else if (o.tur === 'kipir') {
        const n = G.vaka.nesne[o.nesne];
        n.v.kipir = 1;
        if (!n.acik) G.vaka.ortu[n.ortu].v.salla = 1;
      }
    }
    C.ilerle(dt);
  }
  if (G.bilgiKalan > 0) { G.bilgiKalan -= gecen; if (G.bilgiKalan <= 0 && G.state === 'playing') gorevYaz(); }
  if (B.kilit > 0) B.kilit -= gecen;
  ilkBilgi(gecen);
  if (G.zipKalan > 0) { G.zipKalan -= gecen; if (G.zipKalan <= 0) zipKoy('zip_dur_0'); }
  if (G.state === 'playing') { C.ciz(); mercekCiz(dt, gecen); }
}

/* ================= Başlat ================= */
$('menuZip').append(oge('zip_dur_1', 150));
renderMenu();
loadStats();
requestAnimationFrame(kare);
