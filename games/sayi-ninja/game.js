'use strict';
/* Sayı Ninja — menü, bölüm akışı, giriş, kayıt. Kurallar ve fizik js/motor.js'te (DOM'suz), bölümler js/bolumler.js'te, çizim js/cizim.js'te. */
/* global SayiMotor, SayiBolumler, SayiCizim, OyunGorsel */
const M = SayiMotor, C = SayiCizim, { V } = C, { BAHCELER, BOLUMLER, bul } = SayiBolumler;
const LI = { 3: 'lü', 4: 'lü', 6: 'lı', 9: 'lu' };
const GECIS_MS = 2400;          // bölüm bitti yazısı → sıradaki bölüm
const $ = (id) => document.getElementById(id);
const cv = $('cv'), c2 = cv.getContext('2d');

/* ── Ses: art arda yakılan fenerler beş sesli dizide yükselir ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio, DIZI = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  return {
    init,
    yan: (n) => { const f = DIZI[Math.min(n, DIZI.length - 1)]; tone(f, 0.16, 'triangle', 0.08); tone(f * 2, 0.12, 'sine', 0.035, 0.03); },
    yanlis: () => { tone(247, 0.14, 'sine', 0.06); tone(196, 0.20, 'sine', 0.05, 0.10); },
    zincir: (n) => { for (let i = 0; i < Math.min(n, 5); i++) tone(DIZI[i + 2], 0.12, 'triangle', 0.05, i * 0.06); },
    kural: () => { tone(392, 0.14, 'triangle', 0.06); tone(587, 0.18, 'triangle', 0.06, 0.12); },
    bitti: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.12)),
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
const STATS_KEY = 'sayininja_stats';
let STATS = M.kayitOku(null);     // { plays, cuts, best{1-4}, bolum{'1-1': yıldız}, acik[] }
async function loadStats() {
  try { const r = await window.storage.get(STATS_KEY); STATS = M.kayitOku(r && r.value); } catch (e) { /* depolama kapalı */ }
  [G.bahce, G.no] = M.siradaki(STATS);
  if (G.durum === 'menu') menuCiz();
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)).catch(() => {}); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const G = { durum: 'menu', bahce: 1, no: 1, O: null, t: 0, sonTs: 0, etiketler: [], ucan: [], dizi: 0, sira: 0, imlec: null, parmak: null, durakli: false, nesil: 0, kutla: 0, hak: 0, kalma: {} };      // kalma: bölüm → art arda kaç kez kalındı (yalnız bellekte)
const bolum = () => bul(G.bahce, G.no);
const slug = () => BAHCELER[G.bahce - 1].slug;
function sonra(ms, is) { const n = G.nesil; setTimeout(() => { if (n === G.nesil) is(); }, ms); }
function ekran(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }
const oge = (etiket, sinif, ...ic) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; e.append(...ic); return e; };
const ikon = (ad, sinif) => { const r = oge('img', sinif || 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };

/** '*ÇİFT* sayıları yak' → vurgulu parçalar; {1/2} → üst üste kesir */
function kuralYaz(kutu, metin) {
  kutu.textContent = '';
  for (const p of metin.split(/(\*[^*]+\*|\{[^}]+\})/).filter(Boolean)) {
    if (p[0] === '*') kutu.append(oge('b', '', p.slice(1, -1)));
    else if (p[0] === '{') { const [a, b] = p.slice(1, -1).split('/'), k = oge('span', 'kesir', oge('i', '', a), oge('i', '', b)); k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${a} bölü ${b}`); kutu.append(k); } else kutu.append(p);
  }
}

/* ── Menü: bahçe sahnesinin üstünde bahçe seçimi ve fener dizisi ── */
function menuCiz() {
  const sekme = $('bahceler'), dizi = $('dizi'), B = BAHCELER[G.bahce - 1];
  sekme.textContent = ''; dizi.textContent = '';
  BAHCELER.forEach((b, i) => {
    const acik = M.bahceAcik(STATS, i + 1), r = oge('img'), d = oge('button', 'bahce' + (i + 1 === G.bahce ? ' secili' : '') + (acik ? '' : ' kilitli'), r);
    r.src = OyunGorsel.yol('sayi-ninja', 'simge_' + b.slug); r.alt = ''; r.draggable = false;
    if (!acik) d.append(ikon('kilit', 'kilit'));
    d.type = 'button'; d.setAttribute('aria-pressed', String(i + 1 === G.bahce));
    d.setAttribute('aria-label', b.ad + (acik ? '' : ' (kilitli)'));
    d.addEventListener('click', () => { Ses.init(); G.bahce = i + 1; const s = [1, 2, 3, 4, 5].find((n) => !STATS.bolum[`${i + 1}-${n}`]); G.no = s && M.bolumAcik(STATS, i + 1, s) ? s : 1; menuCiz(); });
    sekme.append(d);
  });
  $('bahceAd').textContent = B.ad; $('bahceKonu').textContent = B.konu;
  const acikBahce = M.bahceAcik(STATS, G.bahce);
  B.bolumler.forEach((x, j) => {
    const n = j + 1, y = STATS.bolum[`${G.bahce}-${n}`] || 0, acik = M.bolumAcik(STATS, G.bahce, n), d = oge('button', 'fenerDugme' + (y ? ' yanik' : '') + (acik ? '' : ' kilitli') + (acik && n === G.no ? ' sira' : ''));
    d.type = 'button'; d.disabled = !acik; d.append(oge('span', 'no', acik ? String(n) : ikon('kilit')));
    const L = oge('span', 'y'); for (let k = 0; k < 3; k++) L.append(ikon('yildiz', k < y ? '' : 'bos')); if (acik) d.append(L);
    d.setAttribute('aria-label', acik ? `${n}. bölüm: ${x.ad}, ${y} yıldız` : `${n}. bölüm kilitli`);
    d.addEventListener('click', () => { Ses.init(); G.no = n; basla(); });
    dizi.append(d);
  });
  $('oynaYazi').textContent = !acikBahce ? 'Kilitli' : Object.keys(STATS.bolum).length || STATS.plays ? `Oyna: ${bolum().ad}` : 'Oyna';
  $('bOyna').disabled = !acikBahce;
  $('menuNot').textContent = acikBahce ? '' : `Önce ${BAHCELER[G.bahce - 2].adNin} son bölümünü geç.`;
  const top = Object.values(STATS.bolum).reduce((s, v) => s + v, 0);
  $('toplam').textContent = `${top} / 75`; $('toplamKutu').hidden = !top;
  C.bahceYukle(slug()).catch(() => {});
}
function menuye() {
  G.nesil++; G.durum = 'menu'; G.O = null; G.durakli = false; G.etiketler = []; G.ucan = []; G.kutla = 0;
  ['durVeil', 'sonVeil'].forEach((i) => $(i).classList.remove('show')); $('kuralKart').classList.remove('show');
  C.parcaSil(); C.zipSifirla(); menuCiz(); ekran('screen-menu');
}

/* ── Bölüm ── */
function basla() {
  G.nesil++;
  const O = M.kur(bolum(), V.alan, Math.random, G.kalma[bolum().no] || 0);
  Object.assign(G, { durum: 'oyun', O, hak: O.hak, etiketler: [], ucan: [], dizi: 0, sira: 0, imlec: null, parmak: null, durakli: false, kutla: 0 });
  ['durVeil', 'sonVeil'].forEach((i) => $(i).classList.remove('show'));
  $('kuralKart').classList.remove('molada'); $('hakCip').classList.remove('azaldi', 'artti');
  C.parcaSil(); C.zipSifirla();
  C.bahceYukle(slug()).catch(() => {});
  if (G.no === 5 && G.bahce < 5) C.bahceYukle(BAHCELER[G.bahce].slug).catch(() => {});       // sıradaki bahçe önden iner
  $('bolumNo').textContent = `${G.bahce}-${G.no}`; $('bolumAd').textContent = bolum().ad;
  $('dalgalar').replaceChildren(...bolum().dalgalar.map(() => oge('i')));
  ekran('screen-game'); olaylar(); gosterge();
}
function gosterge() {
  const O = G.O;
  if (!O) return;
  $('yanan').textContent = O.yakilan; $('puan').textContent = O.puan; $('hak').textContent = O.hak;
  const cip = $('hakCip'), biten = O.dalgaNo + (!O.hakBitti && (O.faz === 'ara' || O.faz === 'bitti') ? 1 : 0);   // palamutun bittiği dalga tamamlanmış sayılmaz
  if (O.hak !== G.hak) { cip.classList.remove('azaldi', 'artti'); void cip.offsetWidth; cip.classList.add(O.hak < G.hak ? 'azaldi' : 'artti'); G.hak = O.hak; }
  cip.classList.toggle('son', O.hak <= 1);
  [...$('dalgalar').children].forEach((n, i) => { n.className = i < biten ? 'bitti' : i === Math.max(0, biten) ? 'simdi' : ''; });
  $('dalgalar').setAttribute('aria-label', `${O.bolum.dalgalar.length} dalganın ${Math.max(0, biten)} tanesi bitti`);
}
function kuralGoster(K, ilk) {
  const b = G.O.bolum;
  kuralYaz($('kural'), K.metin); kuralYaz($('kkMetin'), K.metin);
  const orn = $('kkOrnek'), r = V.yatik ? 26 : 32, bicim = K.ornek[0][0].tur === 'islem' ? 'genis' : K.ornek[0][0].tur === 'kesir' ? 'uzun' : 'yuvarlak';
  orn.textContent = '';
  for (const f of K.ornek[0]) orn.append(C.kucukFener(f, r, true, bicim));
  orn.append(C.kucukFener(K.ornek[1][0], r, false, bicim));
  $('kkBas').textContent = ilk ? `${G.bahce}-${G.no}  ${b.ad}` : 'Yeni kural!';
  $('kkBilgi').textContent = ilk && b.ipucu ? b.ipucu : K.bilgi;
  $('kkHak').hidden = !(ilk && b.palamut); $('kkHakMetin').textContent = b.palamut || '';
  $('kuralKart').classList.add('show'); $('kural').classList.add('gizli');
  Ses.kural();
}
/** Palamut ve dağılma yazısı, durağın önünde (fenerler oraya inmez); yenisi eskisinin yerine geçer. satirlar: [yazı, palamutlu mu] */
function bilgi(sure, ...satirlar) {
  G.ucan = G.ucan.filter((u) => !u.bilgi);
  if (!V.dik) satirlar = [[satirlar.map((x) => x[0]).join('. '), satirlar[0][1]]];              // geniş ekranda tek satıra sığar
  const sik = satirlar.length > 1, boy = C.etiketBoyu(sik), alt = V.yatik ? 22 : V.dik ? boy / 2 + (sik ? 4 : 6) : 34;
  satirlar.forEach(([s, palamut], i) => G.ucan.push({ s, palamut, sik, x: V.w / 2, y: V.h - alt - (satirlar.length - 1 - i) * (boy + 2), t: 0.9 - sure, bilgi: true }));
}
const HAK_YAZI = { yanlis: '−1', temiz: 'Yanlışsız dalga: +1', bos: 'Hiç fener yanmadı: −1' };
function olaylar() {
  const O = G.O;
  for (const o of O.olaylar.splice(0)) {
    if (o.tip === 'kural') kuralGoster(o.kural, o.ilk);
    else if (o.tip === 'dalga') { $('kuralKart').classList.remove('show'); $('kural').classList.remove('gizli'); G.dizi = 0; } else if (o.tip === 'yandi') {
      o.f.sira = G.sira++;
      Ses.yan(G.dizi++); C.zipGonder(o.f); C.isilti(o.x, o.y, 10);
      G.ucan.push({ s: '+' + o.puan, x: o.x + V.r * 1.35, y: o.y - V.r * 0.55, t: 0 });      // Zıp fenerin tepesine konar, yazı yanda kalır
    } else if (o.tip === 'yanlis') { G.dizi = 0; Ses.yanlis(); C.zipHis('saskin'); G.etiketler.push({ s: o.neden, f: o.f, t: 0, son: 1.6 }); } else if (o.tip === 'koptu') C.serit.kopuk = true;
    else if (o.tip === 'kacti') { G.dizi = 0; G.etiketler.push({ s: 'Kaçtı: ' + o.f.yazi, f: o.f, t: 0, son: 1.25, renk: 'rgba(138,84,0,.95)' }); } else if (o.tip === 'hak') bilgi(o.k > 0 ? 1.5 : 1.3, [HAK_YAZI[o.neden], true]);
    else if (o.tip === 'dagildi') {
      const L = o.kalan.slice(0, 4).join(', ') + (o.kalan.length > 4 ? '…' : '');
      bilgi(2.1, [o.hakBitti ? 'Palamut bitti' : `${o.yanlis} yanlış oldu`, true], ...(L ? [[(o.kalan.length > 1 ? 'Bunlar yanacaktı: ' : 'Bu yanacaktı: ') + L, false]] : []));
    }
    else if (o.tip === 'zincir') { Ses.zincir(o.n); G.ucan.push({ s: `${o.n}'${LI[o.n] || 'li'} zincir +${o.puan}`, x: o.x, y: o.y + V.r * 2.1, t: -0.25, buyuk: true }); C.isilti(o.x, o.y, 14, 1.3); } else if (o.tip === 'bitti') bitti(o.sonuc);
    gosterge();
  }
}
/** Sonuç bir kez yazılır: son dalga söner sönmez (bitince), bölüm kapanışı beklenmez; o arada çıkan çocuk bölümünü kaybetmez */
const bitmis = (O) => O.faz === 'ara' && (O.hakBitti || O.dalgaNo + 1 >= O.bolum.dalgalar.length);
function yazSonuc(S) {
  if (G.O.yazildi) return;
  G.O.yazildi = true;
  const anahtar = bolum().no, tier = M.BASAMAK[G.bahce - 1];
  STATS.plays++; STATS.cuts += S.yakilan; STATS.best[tier] = Math.max(STATS.best[tier] || 0, S.puan);
  if (S.yildiz > (STATS.bolum[anahtar] || 0)) STATS.bolum[anahtar] = S.yildiz;
  G.kalma[anahtar] = S.gecti ? 0 : (G.kalma[anahtar] || 0) + 1;
  saveStats();
  BilnetBridge.submitScore({ gameId: 'sayi-ninja', score: S.puan, tier, stats: { cuts: S.yakilan, badCuts: S.yanlis, maxCombo: S.enKombo } });
}
function bitti(S) {
  const b = bolum();
  G.durum = 'sonuc';
  yazSonuc(S);
  if (S.gecti) {
    G.kutla = S.yildiz; C.zipHis('sevinc'); Ses.bitti();
    for (let i = 0; i < 5; i++) sonra(i * 260, () => C.isilti(EduKit.rand(V.w * 0.2, V.w * 0.8), EduKit.rand(V.ust, V.yer * 0.5), 12, 1.2));
    const i = BOLUMLER.indexOf(b), s = BOLUMLER[i + 1];
    if (s) {
      EduKit.toast(`Bölüm tamam! Sıradaki: ${s.ad}`, GECIS_MS);
      return sonra(GECIS_MS, () => { G.bahce = s.bahce; G.no = s.sirasi; basla(); });
    }
  }
  sonra(S.gecti ? GECIS_MS : 700, () => sonPencere(S));
}
function sonPencere(S) {
  const L = $('sonListe'); L.textContent = '';
  $('sonVeil').classList.toggle('gecti', S.gecti);
  if (S.gecti) {
    const top = Object.values(STATS.bolum).reduce((s, v) => s + v, 0), eksik = BOLUMLER.length - Object.keys(STATS.bolum).length;
    // Eski oyuncu bahçeleri açık bulur: son bölümü geçmiş ama öncekileri oynamamış olabilir
    $('sonBas').textContent = eksik ? 'Fener Şenliği ışıl ışıl!' : 'Bütün bahçeler ışıl ışıl!';
    $('sonMetin').textContent = eksik ? `Son bölümü geçtin! ${eksik} bölüm daha seni bekliyor.` : `25 bölümü bitirdin. 75 yıldızın ${top} tanesi senin.`;
  } else {
    $('sonBas').textContent = 'Bir daha dene!';
    $('sonMetin').textContent = `Palamutların bitti, ${bolum().dalgalar.length - S.dalga} dalga kalmıştı. ${S.yanlis ? 'Önce kuralı oku, sonra dokun.' : 'Kurala uyan fenerlere dokun.'}`;
    const satir = (a, b) => L.append(oge('li', '', oge('b', '', a), ' ' + b));
    [...new Map(S.yanlislar.map((y) => [y.yazi, y.neden])).values()].slice(0, 3).forEach((n) => satir('Yanlış:', n));
    if (S.kacanlar.length) satir('Kaçanlar:', [...new Set(S.kacanlar)].slice(0, 6).join(', '));
  }
  $('bTekrarYazi').textContent = S.gecti ? 'Bir daha oyna' : 'Bir daha dene';
  $('sonVeil').classList.add('show'); $('bTekrar').focus({ preventScroll: true });
}

/* ── Duraklatma ── */
function duraklat() { if (G.durum !== 'oyun' || G.durakli) return; G.durakli = true; birak(); $('durVeil').classList.add('show'); $('kuralKart').classList.add('molada'); $('bDevam').focus({ preventScroll: true }); }
function devam() { G.durakli = false; $('durVeil').classList.remove('show'); $('kuralKart').classList.remove('molada'); G.sonTs = performance.now(); }

/* ── Giriş: fare, parmak, klavye ── */
function birak() { if (G.O) { M.birak(G.O); olaylar(); } G.parmak = null; }
cv.addEventListener('pointerdown', (e) => {
  Ses.init();
  if (G.durum !== 'oyun' || G.durakli) return;
  if (G.parmak !== null) birak();                                   // kenarda duran parmak oyunu kilitlemesin: yeni dokunan onun yerini alır
  G.parmak = e.pointerId; G.imlec = null;
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
  C.serit.nok = []; C.serit.kopuk = false;
  C.seritEkle(e.clientX, e.clientY, G.t);
  M.dokun(G.O, e.clientX, e.clientY);
  C.serit.kopuk = G.O.serit.kopuk; olaylar();
});
cv.addEventListener('pointermove', (e) => {
  if (G.parmak !== e.pointerId || G.durakli || !G.O) return;
  for (const p of (e.getCoalescedEvents ? e.getCoalescedEvents() : []).concat(e)) { C.seritEkle(p.clientX, p.clientY, G.t); M.kaydir(G.O, p.clientX, p.clientY); }
  olaylar();
});
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => { if (G.parmak === e.pointerId) birak(); });
/* Bir parmak ekranda dururken (tableti tutan el) tarayıcı öbür parmağın dokunuşundan "click" üretmez: Oyna, Duraklat ve öbür düğmeler yine çalışsın.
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
addEventListener('contextmenu', (e) => e.preventDefault());            // uzun basınca tarayıcı menüsü açılmasın
const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (G.durum === 'oyun') { if (G.durakli) devam(); else duraklat(); e.preventDefault(); } return; }
  // menüde Enter ya da boşluk büyük düğmeye basar (tam ekranda Tab kapalı, düğmeye başka türlü gidilemez)
  const odak = document.activeElement, dugme = odak && odak.tagName === 'BUTTON' && odak.getClientRects().length > 0;
  if (G.durum === 'menu' && !dugme && (e.key === 'Enter' || e.key === ' ') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); $('bOyna').click(); return; }
  if (G.durum !== 'oyun' || G.durakli || (dugme && !YON[e.key])) return;
  const O = G.O, su = G.imlec && O.fenerler.includes(G.imlec) && M.dokunulur(O, G.imlec) ? G.imlec : null;
  if (YON[e.key]) {
    Ses.init(); if (document.activeElement) document.activeElement.blur();
    G.imlec = su ? M.enYakin(O, su.x, su.y, YON[e.key], su) || su : M.enYakin(O, V.w / 2, V.h / 2, null);
    e.preventDefault();
  } else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
    Ses.init(); e.preventDefault();
    const f = su || M.enYakin(O, V.w / 2, V.h / 2, null);
    if (!f) return;
    if (!su) { G.imlec = f; return; }                              // ilk basış yalnız ışığı fenere getirir
    M.yak(O, f); G.imlec = M.enYakin(O, f.x, f.y, null, f); olaylar();
  }
});

/* ── Döngü ── */
function dongu(ts) {
  const dt = EduKit.clamp((ts - G.sonTs) / 1000, 0, 0.05);
  G.sonTs = ts;
  if (!G.durakli) {
    G.t += dt;
    if (G.O && G.durum === 'oyun') { M.adim(G.O, dt); olaylar(); if (G.O && bitmis(G.O)) yazSonuc(M.sonuc(G.O)); } else if (G.O) for (const f of G.O.fenerler) f.durumT += dt;
    C.zipAdim(dt);
  }
  ciz(G.durakli ? 0 : dt);
  requestAnimationFrame(dongu);
}
function ciz(dt) {
  const O = G.O, t = G.t;
  C.arkaCiz(c2, slug());
  C.yapraklar(c2, slug(), dt);
  if (O) {
    C.gokCiz(c2, G.sira - O.fenerler.filter((f) => f.durum === 'yandi' && f.durumT < M.SURE.yanma).length, t, G.durum === 'sonuc' && G.kutla > 0);
    C.fenerler(c2, O, t);
  }
  C.onCiz(c2);
  if (O && G.imlec && O.fenerler.includes(G.imlec) && M.dokunulur(O, G.imlec)) {
    const f = G.imlec, B = M.BICIM[f.b];
    c2.strokeStyle = '#fff'; c2.lineWidth = 7; c2.beginPath(); c2.ellipse(f.x, f.y, B.w * V.r + 9, B.h * V.r + 9, 0, 0, 7); c2.stroke();
    c2.strokeStyle = '#d9480f'; c2.lineWidth = 4; c2.stroke();
  }
  C.seritCiz(c2, t);
  C.zipCiz(c2, t, dt);
  C.isiltiCiz(c2, dt);
  for (const e of G.etiketler) { e.t += dt; C.etiket(c2, e.s, e.f.x, e.f.y - V.r * 1.75, Math.min(1, e.t / 0.12, (e.son - e.t) / 0.25), e.renk); }
  G.etiketler = G.etiketler.filter((e) => e.t < e.son);
  for (const u of G.ucan) {
    u.t += dt; const a = EduKit.clamp((0.9 - u.t) / 0.3, 0, 1);
    if (u.bilgi) { C.etiket(c2, u.s, u.x, u.y, a, null, u.palamut, u.sik); continue; }
    const p = u.buyuk ? EduKit.clamp(V.w * 0.05, 22, 32) : EduKit.clamp(V.r * 0.6, 18, 28);
    c2.save(); c2.globalAlpha = a; c2.font = `700 ${p}px Fredoka, Nunito, sans-serif`; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.lineJoin = 'round';
    const x = EduKit.clamp(u.x, c2.measureText(u.s).width / 2 + 8, V.w - c2.measureText(u.s).width / 2 - 8), y = u.y - Math.max(0, u.t) * 34;
    c2.lineWidth = p * 0.26; c2.strokeStyle = '#7a3a00'; c2.strokeText(u.s, x, y); c2.fillStyle = '#ffe08a'; c2.fillText(u.s, x, y); c2.restore();
  }
  G.ucan = G.ucan.filter((u) => u.t < 0.9);
  if (G.kutla) for (let i = 0; i < 3; i++) { const r = $('kutlaY').children[i]; r.classList.toggle('bos', i >= G.kutla); }
  $('kutla').classList.toggle('show', G.kutla > 0);
}

/* ── Kurulum ── */
function boyut() {
  C.yerlesim(cv, innerWidth, innerHeight);
  document.body.classList.toggle('yatik', V.yatik);
  if (G.O) M.alanDegis(G.O, V.alan);
  if (C.Z.faz === 'dur') C.zipSifirla();
}
addEventListener('resize', boyut);
$('bOyna').addEventListener('click', () => { Ses.init(); basla(); });
$('bDur').addEventListener('click', duraklat);
$('bDevam').addEventListener('click', devam);
$('bBastan').addEventListener('click', basla);
$('bTekrar').addEventListener('click', basla);
for (const i of ['bEv', 'bCik', 'bSonEv']) $(i).addEventListener('click', menuye);
EduKit.onHidden(duraklat);
boyut(); C.zipSifirla(); menuCiz(); loadStats();
requestAnimationFrame((ts) => { G.sonTs = ts; dongu(ts); });
