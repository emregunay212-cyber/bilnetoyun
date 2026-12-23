'use strict';
/* Kelime Kurtarma — akış: menü, harita, albüm, kelime panosu, ses, kayıt. Kurallar js/motor.js'te (DOM'suz), kelimeler
   js/kelimeler.js'te, gökyüzü sahnesi js/cizim.js'te. Ara pencere yok: kelime de durak da kendiliğinden ilerler. */
/* global KKMotor, KKKelimeler, OyunGorsel, Sahne */
const M = KKMotor, { ROTALAR, YAVRULAR } = KKKelimeler, { GORSEL } = Sahne, { clamp } = EduKit;
const $ = (id) => document.getElementById(id), resimImg = $('resimImg');
const DURGUN = matchMedia('(prefers-reduced-motion: reduce)');
const SURE = { resim: 2.2, tanim: 2.4, ingilizce: 2.8, atasozu: 4.2, kacti: 3.4, anlam: 1.8, neden: 1.4, binis: 1.75, durak: 2.6 };     // saniye; anlam: atasözünün anlamı okunsun, neden: eksik yıldızın yazısı okunsun
const GOREV = { resim: 'Resimdeki ne?', tanim: 'Hangi kelime?', ingilizce: 'İngilizcesi ne?', atasozu: 'Atasözünde hangi kelime eksik?' };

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
const STATS_KEY = 'kelimekurtarma_stats';
let STATS = M.kayit(null);
const kaydet = () => { window.storage.set(STATS_KEY, JSON.stringify(STATS)); };

/* ── Ses ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio, GAM = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  return {
    init,
    harf: (n) => { const f = GAM[Math.min(n, GAM.length - 1)]; tone(f, 0.16, 'triangle', 0.08); tone(f * 2, 0.10, 'sine', 0.03, 0.03); },
    pit: () => { tone(980, 0.03, 'square', 0.035); tone(420, 0.09, 'triangle', 0.09, 0.02); tone(250, 0.22, 'sine', 0.05, 0.06); },
    olmaz: () => tone(240, 0.07, 'sine', 0.04),
    ampul: () => { tone(988, 0.10, 'sine', 0.06); tone(1319, 0.18, 'sine', 0.06, 0.08); },
    kazan: () => [0, 2, 4, 5].forEach((n, i) => tone(GAM[n], 0.2, 'triangle', 0.075, i * 0.08)),
    yuksel: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone(330 + i * 70, 0.16, 'sine', 0.035, 0.35 + i * 0.09)),
    parasut: () => [660, 554, 494, 440].forEach((f, i) => tone(f, 0.26, 'sine', 0.05, i * 0.16)),
    yavru: () => { tone(1175, 0.08, 'sine', 0.06); tone(1568, 0.12, 'sine', 0.06, 0.09); },
    durak: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.07, i * 0.11)),
    bas: () => tone(620, 0.06, 'triangle', 0.05),
  };
})();

/* ── Durum ── */
let D = null;                         // süren durak (js/motor.js)
let isler = [];                       // oyun saatiyle bekleyen işler: sekme gizliyken durur
const bekle = (sn, is) => isler.push({ sn, is });
const G = {
  state: 'menu', i: 0, score: 0, rekor: 0, tier: 1, bosta: 0, ilk: false, sutun: 6,
  get word() { return D && D.kelime; },
  get balloons() { return D ? D.balon : 0; },
  set balloons(n) { if (D) D.balon = n; },
  get durak() { return D; },
};
const rota = () => ROTALAR[Math.floor(G.i / 3)];
const ekran = (ad) => { for (const e of document.querySelectorAll('.screen')) e.classList.toggle('show', e.id === 'screen-' + ad); };
const acikEkran = () => document.querySelector('.screen.show').id.slice(7);
const el = (etiket, sinif, metin) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (metin !== undefined) e.textContent = metin; return e; };
const ikon = (ad, sinif) => { const r = el('img', sinif || 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
const yavruResmi = (i, boy, mutlu) => GORSEL.oge(`${YAVRULAR[i].tur}_${YAVRULAR[i].renk}_${mutlu ? 1 : 0}`, boy);

/* ── Yerleşim: sahne, pano ve taş boyu ekrandan hesaplanır; her şey aynı anda görünür ── */
function olcuTut() {
  const R = rota(), grup = R.duraklar[G.i % 3];
  return { tas: Math.max(...grup.map((k) => new Set(k.w).size)) + R.celdirici, harf: Math.max(...grup.map((k) => k.w.length)), resimli: R.tur === 'resim' || R.tur === 'ingilizce', uzun: Math.max(...grup.map((k) => (k.ipucu + (k.anlam || '')).length)) };
}
function yerlesim() {
  const W = innerWidth, H = innerHeight, b = document.body, s = b.style, px = (ad, v) => s.setProperty(ad, Math.round(v) + 'px');
  const yatay = H < 480 && W > H * 1.25, dik = !yatay && W < Math.max(760, H * 1.05);
  b.classList.toggle('yatay', yatay); b.classList.toggle('dik', dik); b.classList.toggle('genis', !yatay && !dik); b.classList.toggle('alcak', yatay && H < 300);
  const o = olcuTut(), sirala = (en, boy, ara, enCok, sira = 12) => {        // en büyük taşı veren sütun sayısı
    let iyi = null;
    for (let sutun = 5; sutun <= 9; sutun++) {
      const satir = Math.ceil(o.tas / sutun), tas = Math.min(enCok, (en - ara * (sutun - 1)) / sutun, (boy - (ara + 2) * (satir - 1) - 4) / satir);
      const artik = sutun * satir - o.tas;
      const deger = tas - satir * sira - artik * 0.4;              // az satır, dolu son satır
      if (!iyi || (tas >= 44 && (iyi.tas < 44 || deger > iyi.deger)) || (iyi.tas < 44 && tas > iyi.tas)) iyi = { deger, tas, sutun, satir, artik, h: satir * tas + (satir - 1) * (ara + 2) + 4 };
    }
    return iyi;
  };
  let P, bolge, T, resim, kutu;
  const buyut = yatay || dik ? 1 : clamp(Math.min(W / 1334, H / 680), 1, 2);      // akıllı tahtada pano da büyür
  const ara = W < 360 ? 6 : Math.round(7 * buyut);
  let bildirim;
  if (yatay) {
    bildirim = [54, H - 50];
    const en = clamp(W * 0.54, 300, 520), pay = H < 300 ? 6 : 10;
    T = sirala(en - pay * 2, Math.max(H * 0.50, 144), ara, H < 300 ? 44 : 58);
    kutu = Math.min(clamp(H * 0.135, 32, 44), (en - pay * 2 - 5 * (o.harf - 1)) / o.harf);
    resim = clamp(H - 12 - pay * 2 - T.h - kutu * 1.16 - 14, 46, 96);
    P = { x: W - en - 6, y: 6, w: en, h: H - 12, pay };
    bolge = { x: 0, y: 48, w: W - en - 8, h: H - 50, konma: 12 };      // altta pano yok: paraşüt alçağa konabilir
  } else if (dik) {
    const pay = W < 360 ? 7 : 12;
    T = sirala(W - pay * 2, H * 0.36, ara, clamp(H * 0.09, 44.5, 64));
    kutu = Math.min(clamp(H * 0.075, 34, 56), (W - pay * 2 - 5 * (o.harf - 1)) / o.harf);
    resim = o.resimli ? clamp(H * 0.14, 60, 128) : clamp(H * 0.12, 66, 100);
    const h = pay * 2 + resim + kutu * 1.16 + T.h + clamp(H * 0.045, 20, 40);
    P = { x: 0, y: H - h, w: W, h, pay };
    bolge = { x: 0, y: 52, w: W, h: H - h - 52 - 14 };
    bildirim = [P.y - 42, P.y - 42];
  } else {
    const B = buyut, en = Math.min(W - 40, 1180 * B), pay = 20 * B;
    T = sirala(Math.min(440 * B, en * 0.44), clamp(H * 0.31, 150, 214 * B), ara + 1, 62 * B, 7 * B);      // geniş ekranda üçüncü sıra taşı küçültmekten iyi
    const h = Math.max(T.h, 168 * B) + pay * 2;
    resim = Math.min(h - pay * 2, 176 * B);
    const sol = en - pay * 2 - (T.sutun * T.tas + (T.sutun - 1) * (ara + 1)) - 26 * B - (o.resimli ? resim + 24 * B : 84 * B);
    kutu = Math.min(58 * B, (sol - 7 * (o.harf - 1)) / o.harf);
    bildirim = [10 * B, 10 * B];
    P = { x: (W - en) / 2, y: H - h - 16, w: en, h, pay };
    bolge = { x: 0, y: 56 * B, w: W, h: H - h - 16 - 56 * B - 22 };
  }
  s.setProperty('--b', buyut);
  const ust = yatay ? bolge.w : W;                // üst göstergenin eni
  b.classList.toggle('darUst', ust < (yatay ? 345 : 381)); b.classList.toggle('rekorsuz', ust < 300);
  px('--pano-x', P.x); px('--pano-y', P.y); px('--pano-en', P.w); px('--pano-boy', P.h); px('--pano-pay', P.pay);
  px('--tas', Math.floor(T.tas)); px('--resim', resim); px('--kutu', Math.floor(kutu)); px('--tas-ara', ara); px('--kutu-ara', o.harf > 7 ? 5 : 7);
  G.sutun = T.sutun; sutunYaz();
  px('--ipucu-yazi', b.classList.contains('genis') ? 24 * buyut : clamp(Math.min(P.w / 19, resim / (o.uzun > 60 ? 4.6 : 3.4)), 15.5, o.uzun > 60 ? 21 : 24));
  px('--bildirim', bildirim[0]); px('--bildirim-alt', bildirim[1]); px('--sahne-orta', bolge.x + bolge.w / 2); px('--sahne-en', bolge.w - 16); px('--sahne-w', yatay ? bolge.w : W);
  if (acikEkran() === 'menu') {
    const ad = $('ad').getBoundingClientRect(), alt = $('menuAlt').getBoundingClientRect();
    bolge = yatay ? { x: 0, y: ad.bottom, w: alt.left - 4, h: H - ad.bottom } : { x: 0, y: ad.bottom + 4, w: W, h: Math.max(120, alt.top - ad.bottom - 4) };
  }
  Sahne.yerles(W, H, bolge);
}

function sutunYaz() {                 // satırlar dengeli dolsun: son satırda tek taş kalmasın
  const n = D ? D.havuz.length : G.sutun;
  document.body.style.setProperty('--sutun', Math.ceil(n / Math.ceil(n / G.sutun)));
}

/* ── Menü ── */
function menuAc() {
  const i = M.kaldigi(STATS), yeni = !Object.keys(STATS.durak).length && !STATS.yarim;
  G.state = 'menu'; D = null; isler = [];
  $('playAd').textContent = yeni ? 'Uçuşa başla' : M.tamam(STATS) ? 'Yeniden uç' : 'Kaldığın yerden uç';
  $('playAlt').textContent = yeni ? '' : `${M.anahtar(i)} · ${ROTALAR[Math.floor(i / 3)].ad}`;
  $('albumSay').textContent = `${STATS.yavru.length}/18`;
  ekran('menu');
  Sahne.menuKur(Math.floor(i / 3), STATS.yavru.slice(-3).map((n) => YAVRULAR[n]));
  yerlesim();
}

/* ── Durak ve kelime ── */
function durakAc(i, puaniTut) {
  const t = ROTALAR[Math.floor(i / 3)].tier, yarim = STATS.yarim && STATS.yarim.i === i && STATS.yarim.no > 0 ? STATS.yarim : null;
  if (yarim) { G.score = Math.max(0, +yarim.skor || 0); G.rekor = Math.max(0, +(yarim.rekor ?? STATS.best[t]) || 0); }      // yarım durak puanıyla sürer
  else if (!puaniTut || t !== G.tier) { G.score = 0; G.rekor = STATS.best[t] || 0; }
  G.i = i; G.tier = t; isler = [];
  G.ilk = STATS.plays === 0;
  D = M.kur(rota(), i % 3, { gorulen: STATS.gorulen, yarim });
  $('endVeil').classList.remove('show');
  ekran('game');
  puanYaz();
  $('yolYavru').replaceChildren(yavruResmi(i, 42));
  document.body.classList.toggle('resimsiz', !['resim', 'ingilizce'].includes(rota().tur));
  yerlesim();
  Sahne.durak({ rota: Math.floor(i / 3), durakNo: i % 3, yavru: YAVRULAR[i], balon: rota().balon, no: D.no, zip: i === M.DURAK_SAYISI - 1 });
  kelimeGoster();
}
function yolCiz() {
  $('yolNokta').replaceChildren(...[0, 1, 2, 3].map((n) => el('i', n < D.no ? 'oldu' : n === D.no && G.state === 'playing' ? 'simdi' : '')));
  $('yolNokta').setAttribute('aria-label', `Kelime ${Math.min(D.no + 1, 4)} / 4`);
}
function ipucuYaz(cozuldu) {
  const R = rota(), k = D.kelime, h = $('hintBox');
  h.replaceChildren();
  if (R.tur === 'atasozu') {
    const [a, b] = k.ipucu.split('___'), basta = !a;
    const kelime = basta ? k.w[0] + k.w.slice(1).toLocaleLowerCase('tr') : k.w.toLocaleLowerCase('tr');
    h.append(a, el('span', 'bos', cozuldu ? kelime : '\u00a0'), b);
    if (cozuldu) h.append(el('span', 'anlam', k.anlam));
  } else if (R.tur === 'ingilizce') h.append(k.ipucu, ...(cozuldu ? [' = ', el('span', 'en', k.w)] : []));
  else h.append(k.ipucu);
  $('gorev').textContent = cozuldu ? '' : G.ilk ? 'Harflere dokun, yaz!' : GOREV[R.tur];
}
function kelimeGoster() {
  const k = D.kelime;
  G.state = 'playing'; G.bosta = 0;
  STATS.gorulen = [...D.gorulen];
  const p = $('pano');
  p.classList.remove('kazandi', 'cozuldu', 'durakSonu', 'pano-gel'); void p.offsetWidth; p.classList.add('pano-gel');
  $('resim').hidden = !k.resim;
  $('resim').replaceChildren(resimImg);
  if (k.resim) { resimImg.src = `../../assets/images/oyun/kelime-kurtarma/kelime/${k.resim}.svg`; resimImg.alt = 'Bulunacak kelimenin resmi'; }
  ipucuYaz(false);
  $('wordRow').lang = $('kb').lang = rota().dil;
  $('wordRow').replaceChildren(...[...k.w].map((_, n) => { const e = el('span', 'slot'); e.style.setProperty('--i', n); return e; }));
  $('kb').replaceChildren(...D.havuz.map((h) => { const b = el('button', 'key', h); b.type = 'button'; b.dataset.h = h; b.setAttribute('aria-label', `${h} harfi`); return b; }));
  sutunYaz(); ampulYaz(); yolCiz();
}
const ampulYaz = () => { $('bAmpul').disabled = !D || G.state !== 'playing' || !M.ampulVar(D); };
const tasi = (h) => document.querySelector(`#kb .key[data-h="${h}"]`);
function kutuYaz(kutular, sinif) {
  for (const n of kutular) { const e = $('wordRow').children[n]; e.textContent = D.kelime.w[n]; e.classList.add('dolu', ...(sinif ? [sinif] : [])); }
}
function ucur(tas, kutular) {         // taş, harfin her kutusuna uçar
  if (DURGUN.matches || !tas.animate) return;
  const a = tas.getBoundingClientRect();
  for (const n of kutular) {
    const b = $('wordRow').children[n].getBoundingClientRect(), u = el('div', 'ucanHarf', D.kelime.w[n]);
    Object.assign(u.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', fontSize: a.width * 0.6 + 'px' });
    document.body.append(u);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, o = b.width / a.width;
    const y = u.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.45}px, ${dy * 0.6 - 26}px) scale(1.12)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${o})` }], { duration: 270, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' });
    y.onfinish = y.oncancel = () => u.remove();
  }
}
function titret(e) { e.classList.remove('titre'); void e.offsetWidth; e.classList.add('titre'); }

function harfBas(h) {
  if (G.state !== 'playing') return;
  const tas = tasi(h), s = M.bas(D, h);
  if (s.tip === 'yok') { Ses.olmaz(); titret(tas || $('kb')); return; }      // havuzda olmayan ya da denenmiş harf: bedeli yok
  G.bosta = 0;
  for (const e of document.querySelectorAll('.key.goster')) e.classList.remove('goster');
  tas.disabled = true;
  if (s.tip === 'dogru') {
    ucur(tas, s.kutular);
    tas.classList.add('hit'); kutuYaz(s.kutular, 'yeni');
    Ses.harf(D.acik.size - 1); Sahne.dogru();
    if (s.bitti) winWord();
  } else {
    tas.classList.add('missK'); tas.setAttribute('aria-label', `${h} harfi yok`);
    Ses.pit(); Sahne.yanlis(EduKit.pick(Sahne.S.balonlar.map((b, n) => (b.var_ ? n : -1)).filter((n) => n >= 0)));
    if (s.bitti) loseWord();
  }
  ampulYaz();
}
function ampulBas() {
  if (G.state !== 'playing') return;
  const h = M.ampul(D);
  if (!h) { titret($('bAmpul')); Ses.olmaz(); return; }
  G.bosta = 0;
  const kutular = [...D.kelime.w].map((x, n) => (x === h ? n : -1)).filter((n) => n >= 0), tas = tasi(h);
  ucur(tas, kutular);
  tas.disabled = true; tas.classList.add('hit'); kutuYaz(kutular, 'yeni');
  for (const n of kutular) $('wordRow').children[n].classList.add('ampul');
  Ses.ampul(); ampulYaz();
}

function puanYaz() {                  // rekor: bu uçuş başlamadan önceki en iyi puan (STATS.best oynarken de yükselir)
  $('scoreChip').textContent = G.score;
  $('rekor').textContent = !G.rekor ? '' : G.score > G.rekor ? 'Yeni rekor!' : `Rekor ${G.rekor}`;
  $('puanCip').classList.toggle('yeniRekor', G.rekor > 0 && G.score > G.rekor);
}
const yarimKaydi = () => ({ i: G.i, skor: G.score, rekor: G.rekor, ...M.yarim(D) });
function puanla(win) {
  STATS.plays++;
  if (win) { G.score += M.puan(D); STATS.saved++; }
  if (G.score > (STATS.best[G.tier] || 0)) STATS.best[G.tier] = G.score;
  puanYaz();
  // Kayıt kelime başınadır: durağın toplamı değil o kelimenin puanı gider (toplam gidince aynı puan her kelimede yeniden jeton oluyordu)
  BilnetBridge.submitScore({ gameId: 'kelime-kurtarma', score: win ? M.puan(D) : 0, tier: G.tier, stats: { words: STATS.saved, lastWord: D.kelime.w, win } });
}
const bildir = (metin, ms, altta) => { document.body.classList.toggle('bildirimAlt', !!altta); EduKit.toast(metin, ms); };
const OVGU = ['Harika!', 'Aferin!', 'Süper!', 'Çok güzel!', 'Bravo!'];
function winWord() {                  // kelime bulundu: sepet yükselir, sıradaki kelime kendiliğinden gelir
  if (G.state !== 'playing') return;
  if (D.durum === 'oyun') M.kazan(D);
  G.state = 'result';
  const k = D.kelime, son = M.bitti(D);
  kutuYaz([...k.w].map((_, n) => n));
  $('pano').classList.add('kazandi', 'cozuldu');
  puanla(true); ipucuYaz(true); yolCiz(); ampulYaz();
  Ses.kazan(); Ses.yuksel();
  Sahne.yuksel(D.no);
  bildir(`${k.w}! ${EduKit.pick(OVGU)}`, 1800, true);
  if (son) { durakTamam(); return; }
  STATS.yarim = yarimKaydi();
  kaydet();
  bekle(SURE[rota().tur], sonrakiKelime);
}
function loseWord() {                 // balon kalmadı: paraşüt açılır, doğru kelime görünür, yerine yenisi gelir
  if (G.state !== 'playing') return;
  if (D.durum === 'oyun') M.kaybet(D);
  G.state = 'result';
  const k = D.kelime;
  [...$('wordRow').children].forEach((e, n) => { if (!e.classList.contains('dolu')) kutuYaz([n], 'kacti'); });
  $('pano').classList.add('cozuldu');
  puanla(false); ipucuYaz(true); yolCiz(); ampulYaz();
  STATS.yarim = yarimKaydi();
  kaydet();
  Ses.parasut(); Sahne.parasut();
  bildir(`Kelime ${k.w} idi. Olsun!`, document.body.classList.contains('yatay') ? 2000 : 3000);
  bekle(SURE.kacti + anlamSuresi(), () => { Sahne.don(); sonrakiKelime(); });
}
const anlamSuresi = () => (rota().tur === 'atasozu' ? SURE.anlam : 0);
function sonrakiKelime() { if (M.ileri(D)) kelimeGoster(); }

function durakTamam() {
  const i = G.i, y = M.yildiz(D), onceTamam = M.tamam(STATS), yeni = M.durakBitti(STATS, i, y), hepsi = M.tamam(STATS);
  const bitis = hepsi && (!onceTamam || i === M.DURAK_SAYISI - 1);
  kaydet();
  bekle(SURE.binis + anlamSuresi(), () => {
    Ses.yavru();
    Sahne.bin(() => {
      Ses.durak();
      const s = el('span', 'sonYildiz');
      for (let n = 0; n < 3; n++) s.append(ikon('yildiz', n < y ? '' : 'bosY'));
      s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${y} yıldız`);
      $('gorev').textContent = `${M.anahtar(i)} tamam`;
      $('pano').classList.add('durakSonu');
      $('resim').hidden = false; $('resim').replaceChildren(yavruResmi(i, 120, true));
      $('hintBox').replaceChildren(yeni ? `${YAVRULAR[i].ad} kurtuldu!` : `${YAVRULAR[i].ad} çok sevindi!`, s);
      const eksik = M.eksikYildiz(D);
      if (eksik.length) { $('gorev').textContent = ''; $('hintBox').append(el('span', 'anlam', `3 yıldız için: ${eksik.join(', ')}.`)); }
      const sonraki = bitis ? -1 : M.acik(STATS, i + 1) ? i + 1 : M.kaldigi(STATS);
      bildir(bitis ? `${YAVRULAR[i].ad} sepette!` : `${YAVRULAR[i].ad} sepette! Sıradaki: ${M.anahtar(sonraki)}`, 2400);
      bekle(SURE.durak + (eksik.length ? SURE.neden : 0), () => { if (bitis) son(); else Sahne.gecis(() => durakAc(sonraki, true)); });
    });
  });
}
function son() {                      // yalnız yolculuğun sonunda pencere
  G.state = 'son';
  const y = [...Array(M.DURAK_SAYISI).keys()].reduce((t, i) => t + M.yildizi(STATS, i), 0);
  $('endYavru').replaceChildren(...[4, 0, 2, 13].map((n) => yavruResmi(n, 78, true)));
  $('endDetail').textContent = `18 yavrunun hepsi albümde. ${y}\u00a0/\u00a054\u00a0yıldız topladın.`;
  $('endVeil').classList.add('show');
  $('endAlbum').focus({ preventScroll: true });
}
function birak() {                    // haritaya dönerken durak kaldığı kelimeden saklanır
  if (D && D.no > 0 && !M.bitti(D)) STATS.yarim = yarimKaydi();
  kaydet();
  $('endVeil').classList.remove('show');
  haritaAc();
}

/* ── Harita ── */
const YER = [[21, 79], [50, 60], [79, 25]];
function haritaAc() {
  G.state = 'harita'; D = null; isler = []; Sahne.S.perde = null;
  document.querySelector('.edu-toast')?.classList.remove('show');
  const simdi = M.kaldigi(STATS), yol = $('yol');
  yol.replaceChildren(...ROTALAR.map((R, r) => {
    const ters = r % 2 === 1, acik = M.rotaAcik(STATS, r), b = el('div', `rota${ters ? ' ters' : ''}${acik ? '' : ' kapali'}`), ic = el('div', 'rotaIc'), g = Sahne.GOK[r].r, ust = Sahne.GOK[Math.min(5, r + 1)].r;
    const x = (n) => (ters ? 100 - n : n);
    b.style.background = `linear-gradient(180deg, ${r === 5 ? g[0] : ust[2]} 0%, ${g[0]} ${r === 5 ? 0 : 30}%, ${g[1]} 70%, ${g[2]} 100%)`;
    for (let n = 0; n < 4; n++) {      // her rotada başka yerde
      const c = GORSEL.oge('bulut_' + ((r + n) % 4), 130 + ((r * 3 + n * 5) % 7) * 16), yan = (r * 37 + n * 23) % 15 - 4;
      c.classList.add('haritaBulut'); c.style.cssText += `;${n % 2 ? 'left' : 'right'}:${yan}%;top:${(r * 29 + n * 26) % 62 + 4}%;opacity:${r === 5 ? 0.22 : 0.75}`; b.append(c);
    }
    const nokta = YER.map(([a, y]) => [x(a), y]), cizgi = [...(r ? [[nokta[0][0], 100]] : []), ...nokta, ...(r < 5 ? [[nokta[2][0], 0]] : [])];
    ic.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${cizgi.map((p) => p.join(',')).join(' ')}"/></svg>`;
    const ada = GORSEL.oge('ada_' + r, 200, 'rotaAda'), ad = el('div', 'rotaAd');
    ad.append(el('b', '', `${R.no}. ${R.ad}`), el('small', '', acik ? R.alt : `Önce ${M.ONCESI[r] + 1}. rotayı bitir`));
    ic.append(ada, ad);
    nokta.forEach(([a, y], n) => {
      const i = r * 3 + n, yz = M.yildizi(STATS, i), d = el('button', 'durak' + (i === simdi ? ' sira' : ''));
      d.type = 'button'; d.style.left = a + '%'; d.style.top = y + '%'; d.dataset.i = i;
      d.disabled = !M.acik(STATS, i);
      d.setAttribute('aria-label', `Durak ${M.anahtar(i)}${d.disabled ? ', kilitli' : yz ? `, ${yz} yıldız` : ''}`);
      if (d.disabled) d.append(ikon('kilit'));
      else if (yz) {
        const s = el('span', 'y');
        for (let q = 0; q < 3; q++) s.append(ikon('yildiz', q < yz ? '' : 'bosY'));
        d.append(yavruResmi(i, 52, true), s);
      } else d.append(M.anahtar(i));
      ic.append(d);
    });
    b.append(el('div', 'rotaSis'), ic);
    return b;
  }).reverse());
  ekran('harita');
  const s = yol.querySelector('.sira');
  if (s) { const a = s.getBoundingClientRect(), y = yol.getBoundingClientRect(); yol.scrollTop += a.top + a.height / 2 - y.top - y.height * 0.55; }
}

/* ── Albüm ── */
let albumdenGeri = menuAc;
function albumAc(geri) {
  albumdenGeri = geri; G.state = 'album';
  $('aSay').textContent = `${STATS.yavru.length}/18`;
  const ic = el('div'); ic.id = 'albumIc';
  ic.append(...YAVRULAR.map((y, i) => {
    const var_ = STATS.yavru.includes(i), k = el('button', 'yavruKart' + (var_ ? '' : ' kapali'));
    k.type = 'button'; k.dataset.i = i;
    k.append(yavruResmi(i, 100, var_), el('span', '', var_ ? y.ad : `Durak ${M.anahtar(i)}`));
    k.setAttribute('aria-label', var_ ? `${y.ad}, ${y.cins}` : `Durak ${M.anahtar(i)}: henüz kurtarılmadı`);
    return k;
  }));
  $('albumKutu').replaceChildren(ic);
  $('albumKutu').scrollTop = 0;
  ekran('album');
}

/* ── Girdi ── */
const tik = (id, is) => $(id).addEventListener('click', () => { Ses.init(); Ses.bas(); is(); });
tik('bPlay', () => durakAc(M.kaldigi(STATS)));
tik('bHarita', haritaAc);
tik('bAlbum', () => albumAc(menuAc));
tik('hGeri', menuAc);
tik('hAlbum', () => albumAc(haritaAc));
tik('aGeri', () => albumdenGeri());
tik('bQuitTop', birak);
tik('endHarita', birak);
tik('endAlbum', () => { $('endVeil').classList.remove('show'); D = null; albumAc(haritaAc); });
$('yol').addEventListener('click', (e) => { const d = e.target.closest('.durak'); if (d && !d.disabled) { Ses.init(); Ses.bas(); durakAc(+d.dataset.i); } });
$('albumKutu').addEventListener('click', (e) => {
  const k = e.target.closest('.yavruKart');
  if (!k) return;
  Ses.init();
  if (k.classList.contains('kapali')) { Ses.olmaz(); return; }
  Ses.yavru(); k.classList.remove('hopla'); void k.offsetWidth; k.classList.add('hopla');
});
// Harf taşı parmak değer değmez basılır (click 100-300 ms geç gelebilir); klavye odağı ve ekran okuyucu click ile gelir (detail 0)
$('kb').addEventListener('pointerdown', (e) => { const t = e.target.closest('.key'); if (t && e.button === 0) { e.preventDefault(); Ses.init(); harfBas(t.dataset.h); } });
$('kb').addEventListener('click', (e) => { const t = e.target.closest('.key'); if (t && e.detail === 0) harfBas(t.dataset.h); });
$('bAmpul').addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); Ses.init(); ampulBas(); } });
$('bAmpul').addEventListener('click', (e) => { if (e.detail === 0) ampulBas(); });
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const ek = acikEkran();
  if (e.key === 'Escape') { if (ek === 'game') birak(); else if (ek === 'album') albumdenGeri(); else if (ek === 'harita') menuAc(); return; }
  if (ek === 'menu' && e.key === 'Enter' && !document.activeElement.matches('button')) { e.preventDefault(); $('bPlay').click(); return; }
  if (ek !== 'game' || G.state !== 'playing') return;
  if (e.key === ' ' && !document.activeElement.matches('button')) { e.preventDefault(); Ses.init(); ampulBas(); return; }
  if (e.key.length !== 1) return;
  const h = rota().dil === 'tr' ? e.key.toLocaleUpperCase('tr') : e.key.toUpperCase().replace('İ', 'I');
  if (M.HARFLER[rota().dil].includes(h)) { Ses.init(); harfBas(h); }           // P de harftir: duraklatma tuşu yok
});
document.addEventListener('contextmenu', (e) => { if (e.target.closest('#pano, #cv')) e.preventDefault(); });

/* ── Döngü ── */
function zaman(dt) {
  const bu = isler; isler = [];
  for (const s of bu) { s.sn -= dt; if (s.sn > 0) isler.push(s); else s.is(); }
  if (G.state === 'playing') {        // ilk kelimede biraz bekleyen çocuğa doğru bir taş kıpırdar
    G.bosta += dt;
    if (G.ilk && G.bosta > 5 && !document.querySelector('.key.goster')) tasi(M.eksik(D)[0])?.classList.add('goster');
  }
  Sahne.ilerlet(dt);
}
let sonZ = 0, gizli = false;
function dongu(z) {
  requestAnimationFrame(dongu);
  const dt = clamp((z - sonZ) / 1000, 0, 0.15), ek = acikEkran();
  sonZ = z;
  if (gizli || ek === 'harita' || ek === 'album') return;
  const parca = Math.ceil(dt / 0.05);        // yavaş cihazda oyun saati geri kalmasın, hareket de sıçramasın
  for (let i = 0; i < parca; i++) zaman(dt / parca);
  Sahne.ciz();
}
EduKit.onHidden(() => { gizli = true; if (D && G.state !== 'menu') kaydet(); }, () => { gizli = false; sonZ = performance.now(); });

Sahne.kur($('cv'));
window.storage.get(STATS_KEY).then((r) => {
  let ham = null;
  try { ham = r && r.value ? JSON.parse(r.value) : null; } catch { /* bozuk kayıt: baştan */ }
  STATS = M.kayit(ham);
  if (acikEkran() === 'menu') menuAc();
});
menuAc();
addEventListener('resize', yerlesim);
document.fonts.ready.then(yerlesim);
requestAnimationFrame(dongu);
