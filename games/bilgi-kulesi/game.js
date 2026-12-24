'use strict';
/* Bilgi Kulesi — akış: menü, soru panosu, yardımlar, yanıt kartı, mola, sürdürme, ses, kayıt. Kurallar js/motor.js'te (DOM'suz),
   sorular js/sorular.js'te, kule sahnesi js/cizim.js'te. Süre sınırı ve günlük hak yok; ara pencere yok: çan bitince sıradaki tırmanış kendi başlar. */
/* global BKMotor, BKSorular, Sahne, OyunGorsel */
const M = BKMotor, { CANLAR, HEPSI, BUYUK } = M, { DERSLER } = BKSorular, { clamp } = EduKit;
const $ = (id) => document.getElementById(id), b = document.body;
const DURGUN = Sahne.DURGUN;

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
const STATS_KEY = 'bilgikulesi_stats';
const gun = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
let S = M.kayit(null, gun());
const kaydet = () => { window.storage.set(STATS_KEY, JSON.stringify(S)); };

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  const can = (hz, g = 0) => { tone(hz, 1.7, 'sine', 0.13, g); tone(hz * 2, 1.1, 'sine', 0.05, g); tone(hz * 3, 0.6, 'sine', 0.025, g); tone(hz * 0.5, 1.3, 'triangle', 0.03, g); };
  return {
    init, can,
    dogru: () => { tone(659, 0.13, 'triangle', 0.08); tone(988, 0.22, 'triangle', 0.08, 0.10); for (const g of [0.55, 0.72]) tone(g > 0.6 ? 1180 : 1560, 0.035, 'square', 0.02, g); },
    in: () => { tone(523, 0.30, 'triangle', 0.05); tone(440, 0.34, 'triangle', 0.05, 0.16); tone(392, 0.5, 'triangle', 0.045, 0.34); },
    balkon: () => [659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, 0.35 + i * 0.09)),
    esinti: () => [300, 420, 560, 420].forEach((f, i) => tone(f, 0.22, 'sine', 0.04, i * 0.09)),
    baykus: () => { tone(392, 0.16, 'sine', 0.08); tone(330, 0.30, 'sine', 0.08, 0.20); },
    halat: () => { tone(220, 0.06, 'square', 0.03); tone(330, 0.10, 'triangle', 0.06, 0.06); },
    bas: () => tone(620, 0.06, 'triangle', 0.05),
    gam: () => CANLAR.forEach((c, i) => can(c.hz, i * 0.26)),
  };
})();
for (const o of ['pointerdown', 'keydown']) addEventListener(o, Ses.init, { capture: true, passive: true });

/* ── Durum ── */
let T = null;                         // süren tırmanış (js/motor.js)
let isler = [];                       // oyun saatiyle bekleyen işler: molada ve sekme gizliyken durur
const bekle = (sn, is) => isler.push({ sn, is });
const G = { state: 'menu', kilit: 0, mola: false, get soru() { return T && T.soru; }, get tirmanis() { return T; } };      // state: menu | soru | gecis | kart | ara | can | son
const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) e.textContent = metin; return e; };
const ikon = (ad, sinif) => { const r = el('img', sinif || 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
const resim = (ad, sinif) => { const r = el('img', sinif); r.src = OyunGorsel.yol('bilgi-kulesi', ad); r.alt = ''; r.draggable = false; return r; };
/* İnmeyen <img> kırık simge göstermez; çan ve şemsiyenin yerine düz şekil gelir (stil.css .duz) */
const inmedi = (r) => { r.classList.add('inmedi'); if (r.parentElement) r.parentElement.classList.add('duz'); };
addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) inmedi(e.target); }, true);
for (const r of document.images) if (r.src && r.complete && !r.naturalWidth) inmedi(r);
const canAd = (c) => (c === BUYUK.no ? 'Büyük çan' : CANLAR[c - 1].ad + ' çanı');
const ekran = (ad) => { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('show', e.id === 'screen-' + ad); b.dataset.ekran = ad; };
const perde = (ad) => { for (const e of document.querySelectorAll('.oy-perde')) e.classList.toggle('show', e.id === ad); };
const acikPerde = () => document.querySelector('.oy-perde.show');

/** Düğme: basan parmak AYNI düğmede kalkınca çalışır; ekranda duran başka parmak engellemez. Klavyenin click'i (detail 0) ayrıca çalışır. */
function bas(d, is) {
  let id = null;
  const birak = () => { id = null; d.classList.remove('basili'); };
  d.addEventListener('pointerdown', (e) => { if (e.button > 0 || d.disabled) return; id = e.pointerId; d.classList.add('basili'); try { d.setPointerCapture(id); } catch { /* yapay olay */ } });
  d.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    birak();
    const k = d.getBoundingClientRect();
    if (e.clientX >= k.left - 8 && e.clientX <= k.right + 8 && e.clientY >= k.top - 8 && e.clientY <= k.bottom + 8 && !d.disabled) is();
  });
  d.addEventListener('pointercancel', (e) => { if (e.pointerId === id) birak(); });
  d.addEventListener('click', (e) => { if (e.detail === 0 && !d.disabled) is(); });
}

/* ── Yerleşim: sahnenin bölgesi, panonun yeri ve boyları pencereden hesaplanır ── */
function yerlesim() {
  const W = innerWidth, H = innerHeight, s = b.style, px = (ad, v) => s.setProperty(ad, Math.round(v * 10) / 10 + 'px');
  const yatay = H < 480 && W > H * 1.05, dik = !yatay && W < Math.max(760, H * 1.05), genis = !yatay && !dik;
  b.classList.toggle('yatay', yatay); b.classList.toggle('dik', dik); b.classList.toggle('genis', genis);
  const menude = G.state === 'menu';
  let o, bolge, P, ustAlt;
  // Üst çubuk kendi enine sığar (--u); dar kulede şemsiyeler küçülür, çok darda ikinci satıra iner. ustAlt: çubuğun altı
  const ust = (en) => {
    const sigan = (en - 63) / 227, u = Math.max(1, Math.min(o, sigan));
    b.classList.toggle('dar', sigan < 1); b.classList.toggle('iki', en < 241); s.setProperty('--u', u);
    ustAlt = 12 + 46 * u;
  };
  if (genis) {
    const K = Math.min(W, 1.9 * H);
    o = clamp(Math.min(H / 676, K / 1180), 0.8, 1.9);
    const x = (W - K) / 2 + 0.485 * K, w = 0.49 * K, bas = 58 * o + 12, kad = 128 * o;
    P = { x, y: bas + kad * 0.5, w, h: Math.min(H - bas - kad * 0.5 - 14, 566 * o) };
    P.y += Math.max(0, (H - 14 - P.y - P.h) * 0.42);
    px('--kadran', kad); px('--kadran-x', x + w / 2 - kad / 2); px('--kadran-y', P.y - kad * 0.52);
    ust(W);
    bolge = { ust: 0, taban: H, ex: (W - K) / 2 + 0.265 * K, k: 1.25 * o, ayak: 0.25, dik: false, gor: null };
  } else if (dik) {
    o = clamp(Math.min(W / 390, H / 712), 0.84, 1.5);
    const h = clamp(H * 0.555, 360, 590 * o);
    P = { x: 0, y: H - h, w: W, h };
    ust(W);
    const kad = clamp(Math.min(W * 0.21, (P.y - ustAlt) * 0.62), 62, 120);
    px('--kadran', P.y < ustAlt + 58 ? 0 : kad); px('--kadran-x', W - kad - 6); px('--kadran-y', ustAlt);
    bolge = { ust: 50, taban: P.y + 16, ex: W * (P.y / W < 0.6 ? 0.42 : 0.47), k: clamp((P.y - 36) / 252, 0.46, Math.min(1.5, W / 345)), ayak: 0.21, dik: true, gor: [W, P.y + 34 * o] };
  } else {
    o = clamp(Math.min(H / 328, W / 640), 0.84, 1.35);
    const w = W * 0.635;
    P = { x: W - w - 6, y: 6, w, h: H - 12 };
    ust(P.x - 4);
    const kad = 60 * o;
    px('--kadran', kad); px('--kadran-x', P.x - kad * 0.84); px('--kadran-y', ustAlt - 4);
    bolge = { ust: 46, taban: H, ex: P.x * 0.5, k: clamp(Math.min((H - 40) / 262, P.x / 318), 0.6, 1.5), ayak: 0.24, dik: false, gor: [P.x + 28, H] };
  }
  s.setProperty('--o', o);
  px('--pano-x', P.x); px('--pano-y', P.y); px('--pano-en', P.w); px('--pano-boy', P.h); px('--sahne-en', genis ? W : yatay ? P.x - 4 : W);
  px('--bildirim-y', dik ? (P.y < 215 ? 4 : ustAlt) : genis ? 64 * Math.max(1, o) : ustAlt - 4);
  const kadran = parseFloat(s.getPropertyValue('--kadran'));
  px('--bildirim-x', genis ? bolge.ex : ((yatay ? P.x + kadran * 0.16 : W) - kadran - 8) / 2);
  px('--bildirim-en', genis ? Math.min(W * 0.44, 560 * o) : (yatay ? P.x + kadran * 0.16 : W) - kadran - 16);
  // Menü: kule solda (dikte üstte), kutu sağda (dikte altta)
  const kutu = $('menuKutu');
  if (menude) {
    const r = kutu.getBoundingClientRect();
    const alan = dik ? { x: 0, w: W, ust: 0, taban: r.top + (H < 600 ? 14 : 4) } : { x: 0, w: r.left, ust: 0, taban: H };
    const yerPay = dik ? 0.075 : 0.11, boy = (alan.taban - alan.ust) * (1 - yerPay) - 6, katlar = boy > 620 ? 2 : boy > 330 ? 1 : 0;
    const k = Math.min(boy / (KULE_BOY + katlar * 120), (alan.w * 0.86) / 400);
    bolge.ust = 0; bolge.taban = alan.taban;
    Sahne.menu({ katlar, k, ex: alan.x + alan.w * (dik ? 0.53 : 0.52), yer: alan.taban - (alan.taban - alan.ust) * yerPay, zk: Math.max(k * 1.9, dik ? 0.72 : 0.95) });
  }
  Sahne.yerles(W, H, bolge);
  if (T && !menude) sigdir();
}
const KULE_BOY = 140 + 240 + 170 + 264;        // kapı + saat + çan odası + kubbe (menüdeki kısa kule)

/** Yazılar kutusuna sığana kadar küçülür (14 px'in altına inmez) */
function sigdir() {
  const pano = $('pano'), s = pano.style, tasar = () => {
    if (pano.scrollHeight > pano.clientHeight + 1) return true;
    const c = $('cevap');
    if (c.scrollHeight > c.clientHeight + 1) return true;
    for (const d of $('siklar').children) { const m = d.lastElementChild; if (m.scrollWidth > m.clientWidth + 1 || d.scrollHeight > d.clientHeight + 1) return true; }
    const k = $('kart');
    return !k.hidden && (k.scrollHeight > k.clientHeight + 1 || k.scrollWidth > k.clientWidth + 1);
  };
  for (let y = 1; y > 0.55; y -= 0.06) { s.setProperty('--y', y.toFixed(2)); if (!tasar()) return; }
}

/* ── Kadran göstergesi: 12 dilimli saat ── */
const SVG = 'http://www.w3.org/2000/svg';
function kadranKur() {
  const k = $('kadran'), ek = (ad, o, ana = k) => { const e = document.createElementNS(SVG, ad); for (const [a, v] of Object.entries(o)) e.setAttribute(a, v); ana.appendChild(e); return e; };
  const n = (a, r) => { const t = (a / 12) * Math.PI * 2; return `${(r * Math.sin(t)).toFixed(2)} ${(-r * Math.cos(t)).toFixed(2)}`; };
  ek('circle', { r: 58, class: 'kDis' }); ek('circle', { r: 50, class: 'kIc' });
  for (let i = 1; i <= 12; i++) ek('path', { d: `M${n(i - 1, 21)}L${n(i - 1, 48)}A48 48 0 0 1 ${n(i, 48)}L${n(i, 21)}A21 21 0 0 0 ${n(i - 1, 21)}Z`, class: 'dilim', 'data-n': i });
  for (const i of [3, 6, 9, 12]) { const g = ek('g', { transform: `translate(${n(i, 54)})` }); ek('circle', { r: 9.5, class: 'kBalkon', 'data-n': i }, g); ek('text', { class: 'kSayi', 'text-anchor': 'middle', dy: '4.6' }, g).textContent = i; }
  ek('path', { d: 'M-3.4 6L-2.6 -27L0 -36L2.6 -27L3.4 6Z', class: 'ibre', id: 'ibre' }); ek('circle', { r: 6.5, class: 'gobek' });
}
function kadranYaz() {
  for (const d of document.querySelectorAll('#kadran [data-n]')) { const n = +d.dataset.n; d.classList.toggle('yandi', n <= T.kat); d.classList.toggle('gorulen', n > T.kat && n <= T.enUst); }
  $('ibre').style.transform = `rotate(${T.kat * 30}deg)`;
  $('katYazi').textContent = `Kat ${T.kat} / ${M.KAT}`;
  $('canAdi').textContent = canAd(T.c);
  const s = $('semsiyeler');
  s.setAttribute('aria-label', T.semsiye + ' şemsiye');
  if (s.children.length !== M.SEMSIYE) s.replaceChildren(...Array.from({ length: M.SEMSIYE }, () => { const d = el('i', 'semsiye'); d.append(resim('semsiye')); return d; }));
  [...s.children].forEach((r, i) => r.classList.toggle('bitti', i >= T.semsiye));
}

/* ── Menü ── */
function canlarYaz() {
  const sira = M.siradaki(S);
  $('canlar').replaceChildren(...HEPSI.filter((c) => c !== BUYUK || M.bitti(S)).map((c) => {
    const y = S.can[c.no] || 0, acik = M.acik(S, c.no), yer = S.yerler[c.no], d = el('button', 'can' + (y ? ' kazanildi' : '') + (acik ? '' : ' kapali') + (c.no === sira ? ' sira' : ''));
    d.type = 'button'; d.dataset.c = c.no;
    d.setAttribute('aria-label', `${canAd(c.no)}, ${!acik ? 'kapalı' : y ? y + ' yıldız' : 'açık'}${yer ? ', kaldığın saat ' + yer.b : ''}`);
    const kutu = el('span', 'canResim');
    kutu.append(resim(acik ? 'can' : 'can_gri'));
    if (!acik) kutu.append(ikon('kilit', 'kilit'));
    if (yer) kutu.append(el('i', 'yerSaat', yer.b));
    const yl = el('span', 'yildizlar');
    for (let i = 1; i <= 3; i++) yl.append(ikon('yildiz', i <= y ? '' : 'bosY'));
    d.append(kutu, el('b', '', c.ad), yl);
    bas(d, () => {
      if (!M.acik(S, c.no)) { Ses.bas(); EduKit.toast(`Önce ${CANLAR[c.no - 2].ad} çanını uyandır!`, 2200); return; }
      Ses.can(c.hz); tirman(c.no);
    });
    return d;
  }));
}
function menuAc() {
  S = M.kayit(S, gun());
  G.state = 'menu'; G.mola = false; T = null; isler = [];
  perde(''); kutlamaSil();
  const bitti = M.bitti(S), sira = M.siradaki(S), y = S.yerler[sira];
  $('playAd').textContent = y ? 'Sürdür' : bitti ? 'Büyük çana tırman' : 'Tırmanmaya başla';
  $('playAlt').textContent = y ? `${canAd(sira)}, saat ${y.b}` : bitti ? 'Karışık sorular' : S.plays ? canAd(sira) : '';
  canlarYaz();
  ekran('menu');
  Sahne.menu({ yanik: Math.min(2, Object.keys(S.can).length), gunduz: bitti, saat: y ? y.b : 12 });
  yerlesim();
}

/* ── Tırmanış ── */
/** c çanına tırmanır: o çanda kaldığı balkon varsa oradan (yer: null → baştan) */
function tirman(c, yer = S.yerler[c]) {
  Ses.bas();
  if (!yer) S.plays++;
  T = M.kur(S, c, { yer });
  isler = [];
  kaydet();
  G.state = 'gecis'; G.mola = false;
  perde(''); kutlamaSil();
  ekran('game'); b.classList.remove('gosteri');
  Sahne.basla(T.kat);
  soruYaz();
  yerlesim();
}
const oyna = () => tirman(M.siradaki(S));
const bastan = () => tirman(T.c, null);

function soruYaz() {
  const q = T.soru, pano = $('pano');
  G.state = 'soru'; G.kilit = 0.3;
  $('ders').textContent = DERSLER[q.d];
  $('soruYazi').textContent = q.s;
  $('siklar').replaceChildren(...q.siklar.map((m, i) => {
    const d = el('button', 'sik');
    d.type = 'button'; d.dataset.i = i; d.setAttribute('aria-keyshortcuts', i + 1);
    d.append(el('i', 'no', i + 1), el('span', 'metin', m));
    bas(d, () => yanit(i));
    return d;
  }));
  pano.classList.toggle('kisa', q.siklar.every((m) => m.length <= (innerWidth < 340 ? 9 : 12)));
  $('kart').hidden = true; pano.classList.remove('kartli');
  $('siklar').inert = $('altSira').inert = false;
  pano.classList.remove('yeni'); void pano.offsetWidth; pano.classList.add('yeni');
  // İlk kez oynayan: iki soru yalnız "doğru yanıta dokun"; yardımlar üçüncü soruda gelir
  const acemi = S.plays <= 1 && !S.peaks && T.dogruSay + T.yanlis < 2;
  pano.classList.toggle('acemi', acemi);
  Sahne.S.okGoster = acemi;
  $('yHalat').hidden = T.c < 2;
  kadranYaz(); yardimYaz(); kapaliYaz(); sigdir();
}
function yardimYaz() {
  const acik = G.state === 'soru';
  for (const [id, ad] of [['yEsinti', 'esinti'], ['yBaykus', 'baykus'], ['yHalat', 'halat']]) {
    const d = $(id);
    d.disabled = !T.yardim[ad] || !acik;
    d.classList.toggle('bitti', !T.yardim[ad]);
    d.classList.remove('parla');
  }
  $('yHalat').classList.toggle('takili', T.halatli);
}
function kapaliYaz() {
  for (const d of $('siklar').children) if (T.soru.kapali.includes(+d.dataset.i)) { d.classList.add('kapali'); d.disabled = true; d.setAttribute('aria-label', 'Kapalı'); }
}
const yarida = () => { M.yerYaz(S, T); kaydet(); };

function yanit(i) {
  if (G.state !== 'soru' || G.mola || G.kilit > 0) return;
  const q = T.soru, r = M.yanitla(T, i), d = $('siklar').children[i];
  if (r.tip === 'yok') return;
  if (r.tip === 'tutuldu') {
    G.kilit = 0.5;
    Ses.halat(); Sahne.tutundu();
    kapaliYaz(); yardimYaz();
    EduKit.toast('Halat tuttu! Bir daha dene.', 2200);
    return;
  }
  G.state = 'gecis';
  $('siklar').inert = $('altSira').inert = true;
  yardimYaz();
  if (r.tip === 'dogru') {
    d.classList.add('dogru'); d.querySelector('.no').replaceChildren(ikon('tik'));
    Ses.dogru();
    if (r.bitti) return canBitti();
    Sahne.zipla(T.kat);
    if (r.balkon) {
      Ses.balkon();
      bekle(0.5, () => {
        Sahne.topKutla(T.kat);
        if (r.geri) { yardimYaz(); $({ esinti: 'yEsinti', baykus: 'yBaykus', halat: 'yHalat' }[r.geri]).classList.add('geldi'); }
        EduKit.toast(`Balkon! Saat ${T.kat} oldu.` + (r.geri ? ` Top ${{ esinti: 'Esinti’yi', baykus: 'Baykuş’u', halat: 'Halat’ı' }[r.geri]} geri verdi.` : ''), r.geri ? 2400 : 1700);
      });
    }
    yarida(); kadranYaz();
    bekle(r.balkon ? 1.9 : 1.3, () => { M.ileri(T); soruYaz(); });
    return;
  }
  d.classList.add('yanlis');
  Ses.in();
  Sahne.suzul(T.kat);
  yarida(); kadranYaz();
  bekle(0.55, () => {
    G.state = 'kart'; G.kilit = 0.3;
    $('kartYanit').textContent = q.siklar[q.dogru];
    $('kartNeden').textContent = q.n;
    $('kart').hidden = false; $('pano').classList.add('kartli');
    sigdir();
    $('bDevam').focus({ preventScroll: true });
  });
}
function devam() {
  if (G.state !== 'kart' || G.mola || G.kilit > 0) return;
  Ses.bas();
  if (T.durum === 'semsiye') return araAc();
  M.ileri(T); soruYaz();
}

/* ── Şemsiyeler bitti: kaldığı balkondan sürer ── */
function araAc() {
  G.state = 'ara';
  const k = T.balkon;
  $('ara').classList.toggle('hepsiBitti', !k);                    // balkon yoksa oyunun neden durduğunu söyler, solmuş beş şemsiyeyi gösterir
  if (!k) $('araSemsiyeler').replaceChildren(...Array.from({ length: M.SEMSIYE }, () => resim('semsiye')));
  $('araBas').textContent = k ? `Saat ${M.saateKadar(k)} çıktın!` : 'Şemsiyeler bitti!';
  $('araYazi').textContent = k ? 'Şemsiyeler kurusun, buradan sürdürelim!' : 'Haydi yeniden!';
  $('araDevamYazi').textContent = k ? 'Devam et' : 'Bir daha dene';
  $('araBastan').hidden = !k;
  BilnetBridge.submitScore({ gameId: 'bilgi-kulesi', score: 0, tier: M.basamak(T.c, Math.min(11, T.enUst)), stats: { floor: T.enUst, reason: 'fall', correct: T.dogruSay, wrong: T.yanlis } });
  perde('ara');
}
function surdur() {
  if (!T.balkon) return bastan();
  Ses.bas();
  M.surdur(T); yarida();
  perde(''); Sahne.basla(T.kat); soruYaz();
}

/* ── On ikinci kat: kayıt ANINDA, kutlama sonra ── */
function canBitti() {
  G.state = 'can';
  const c = T.c, k = M.kazan(S, T, gun()), buyuk = c === BUYUK.no, son = k.ilk && !buyuk && M.bitti(S), sonraki = M.sonraki(S, c);
  kaydet();
  BilnetBridge.submitScore({ gameId: 'bilgi-kulesi', score: k.puan, tier: HEPSI[c - 1].b[3], stats: { floor: M.KAT, reason: 'peak', correct: T.dogruSay, wrong: T.yanlis } });
  Sahne.zipla(12); kadranYaz();
  bekle(0.75, () => { b.classList.add('gosteri'); Sahne.canCal(); });
  for (const g of [1.35, 2.15, 2.95]) bekle(g, () => { Sahne.canVur(); Ses.can(HEPSI[c - 1].hz); });
  bekle(1.5, () => { kutla(k.yildiz); EduKit.toast(buyuk ? 'Büyük çan çaldı! Bir tur daha!' : `${canAd(c)} uyandı!` + (son ? '' : ` Sıradaki: ${canAd(sonraki)}`), 3000); });
  if (son) { bekle(3.9, Ses.gam); bekle(6.2, sonAc); return; }
  bekle(4.3, () => b.classList.add('kararti'));
  bekle(4.75, () => { tirman(sonraki); b.classList.remove('kararti'); });
}
function kutla(n) {
  const k = $('kutlama');
  k.replaceChildren(...[1, 2, 3].map((i) => { const r = ikon('yildiz', i <= n ? 'dolu' : 'bosY'); r.style.animationDelay = i * 140 + 'ms'; return r; }));
  k.classList.add('show');
}
const kutlamaSil = () => { $('kutlama').classList.remove('show'); b.classList.remove('gosteri', 'kararti'); const t = document.querySelector('.edu-toast'); if (t) t.classList.remove('show'); };
function sonAc() {
  G.state = 'son';
  const top = CANLAR.reduce((a, c) => a + (S.can[c.no] || 0), 0);
  $('sonYazi').textContent = `${top} yıldız topladın. Sırada büyük çan var: sorular karışık!`;
  $('sonCanlar').replaceChildren(...CANLAR.map(() => resim('can')));
  perde('son');
}

/* ── Yardımlar ── */
function yardim(ad) {
  if (G.state !== 'soru' || G.mola || G.kilit > 0 || $('pano').classList.contains('acemi')) return;
  if (ad === 'esinti' && M.esinti(T)) { Ses.esinti(); Sahne.esintiEs(); kapaliYaz(); yardimYaz(); EduKit.toast('Esinti iki yanlışı kapattı.', 2200); } else if (ad === 'halat' && M.halat(T)) { Ses.halat(); Sahne.halatTak(true); yardimYaz(); EduKit.toast('Halat takıldı: ilk yanlışta seni tutar.', 2200); } else if (ad === 'baykus' && M.baykus(T)) { Ses.baykus(); Sahne.baykusUc(); soruYaz(); EduKit.toast('Baykuş yeni soru getirdi.', 2200); } else return;
  Sahne.S.bosta = 0;
}

/* ── Mola ── */
function molaAc() {
  if (G.state === 'menu' || G.state === 'ara' || G.state === 'son' || G.mola) return;
  G.mola = true; perde('mola');
}
function molaKapat() { if (!G.mola) return; G.mola = false; perde(''); }

/* ── Giriş ── */
bas($('bPlay'), oyna); bas($('bMenu'), menuAc); bas($('bMola'), molaAc); bas($('bDevam'), devam);
bas($('yEsinti'), () => yardim('esinti')); bas($('yBaykus'), () => yardim('baykus')); bas($('yHalat'), () => yardim('halat'));
bas($('molaDevam'), () => { Ses.bas(); molaKapat(); }); bas($('molaBastan'), bastan); bas($('molaMenu'), menuAc);
bas($('araDevam'), surdur); bas($('araBastan'), bastan); bas($('araMenu'), menuAc);
bas($('sonDevam'), () => tirman(M.siradaki(S))); bas($('sonMenu'), menuAc);

function okla(yon) {                  // ok tuşları şıklar arasında gezdirir
  const D = [...$('siklar').children], acik = D.filter((d) => !d.disabled), su = document.activeElement;
  if (!acik.length) return;
  if (!D.includes(su)) { acik[0].focus({ focusVisible: true }); return; }
  const k = su.getBoundingClientRect(), ox = k.left + k.width / 2, oy = k.top + k.height / 2, [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[yon];
  let iyi = null;
  for (const d of acik) {
    const r = d.getBoundingClientRect(), x = r.left + r.width / 2 - ox, y = r.top + r.height / 2 - oy, ileri = x * dx + y * dy, yan = Math.abs(x * dy) + Math.abs(y * dx);
    if (d !== su && ileri > 4 && (!iyi || ileri + yan * 3 < iyi.p)) iyi = { d, p: ileri + yan * 3 };
  }
  if (iyi) iyi.d.focus({ focusVisible: true });
}
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.key, bosmu = t === 'Enter' || t === ' ', dugmede = document.activeElement instanceof HTMLButtonElement && !document.activeElement.disabled && document.activeElement.getClientRects().length > 0;
  if (e.repeat && (bosmu || /^[1-4]$/.test(t))) { e.preventDefault(); return; }
  if (t === 'p' || t === 'P') { if (G.mola) molaKapat(); else molaAc(); return; }
  const acik = acikPerde();
  if (acik) { if (bosmu && !(dugmede && acik.contains(document.activeElement))) { e.preventDefault(); acik.querySelector('.oy-dugme').click(); } return; }
  if (G.state === 'menu') { if (bosmu && !(dugmede && $('screen-menu').contains(document.activeElement))) { e.preventDefault(); oyna(); } return; }
  if (G.state === 'kart') { if (bosmu) { e.preventDefault(); devam(); } return; }
  if (G.state !== 'soru') { if (bosmu && !dugmede) e.preventDefault(); return; }
  if (/^[1-4]$/.test(t)) yanit(+t - 1);
  else if (t.startsWith('Arrow')) { e.preventDefault(); okla(t); } else if (t === 'e' || t === 'E') yardim('esinti');
  else if (t === 'b' || t === 'B') yardim('baykus');
  else if (t === 'h' || t === 'H') yardim('halat');
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', yerlesim);
EduKit.onHidden(() => { molaAc(); son = 0; });

/* ── Zaman ── */
let son = 0;
function zaman(dt) {
  if (G.mola) return;
  G.kilit = Math.max(0, G.kilit - dt);
  for (const i of isler) i.sn -= dt;
  while (true) {
    const i = isler.findIndex((x) => x.sn <= 0);
    if (i < 0) break;
    isler.splice(i, 1)[0].is();
  }
  Sahne.adim(dt);
  if (G.state === 'soru' && Sahne.S.bosta > 20 && Sahne.S.bosta - dt <= 20) for (const d of $('yardimlar').children) if (!d.disabled) d.classList.add('parla');
}
function kare(t) {
  requestAnimationFrame(kare);
  const dt = son ? Math.min(0.1, (t - son) / 1000) : 0;
  son = t;
  for (let k = dt; k > 0; k -= 1 / 30) zaman(Math.min(k, 1 / 30));
  Sahne.kare(t);
}

kadranKur();
menuAc();
b.classList.toggle('durgun', DURGUN.matches);
document.fonts.ready.then(yerlesim);
Sahne.ilkler.then(() => b.classList.add('resimli'));
window.storage.get(STATS_KEY).then((r) => {
  let ham = null;
  try { ham = r && r.value ? JSON.parse(r.value) : null; } catch { /* bozuk kayıt: sıfırdan */ }
  S = M.kayit(ham, gun());
  if (G.state === 'menu') menuAc(); else { S.plays++; S.sonCan = T.c; T.S = S; }
});
requestAnimationFrame(kare);
