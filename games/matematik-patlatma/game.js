'use strict';
/* Matematik Patlatma — menü, bölüm akışı, giriş, kayıt. Kurallar js/motor.js'te (DOM'suz), bölümler js/bolumler.js'te, çizim js/cizim.js'te. */
/* global PatlatmaMotor, PatlatmaBolumler, PatlatmaCizim, OyunGorsel */
const M = PatlatmaMotor, C = PatlatmaCizim, { V } = C, { BOLGELER, BOLUMLER, bul } = PatlatmaBolumler;
const GECIS = 2.9, IPUCU = [8, 13], IPUCU_KOLAY = [4, 7];          // saniye: bölüm sonu kutlaması; ilk tane kıpırdar, çözüm parlar
const YARIS = 60, YARIS_CEZA = 5, YARIS_ACAN = 3;                   // saniye; yanlış zincir kaç saniye götürür; bölgenin kaçıncı bölümü geçilince açılır
const TANIT = 3.4;                                                 // saniye: altın tanenin ilk bölümünde tane zıplayarak kendini gösterir
const EN_KUCUK = 15, NEDEN_SURE = 2.4;                             // px: işlem satırı bundan küçük yazılmaz, kısaltılır; saniye: yanlışın nedeni (yeni zincir başlayınca hemen gider)
const SOZ = { t: ['+', 'Toplamı', 'yap'], f: ['−', 'Farkı', 'olsun'], c: ['×', 'Çarpımı', 'yap'] };
const $ = (id) => document.getElementById(id);
const cv = $('cv'), c2 = cv.getContext('2d');

/* ── Ses: zincir uzadıkça tizleşir, taneler pıt pıt patlar ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    tane: (n) => tone(380 + n * 55, 0.08, 'triangle', 0.06),
    geri: () => tone(300, 0.06, 'triangle', 0.04),
    pit: (n) => { tone(620 + (n % 7) * 75, 0.05, 'square', 0.022); tone(240 + (n % 5) * 30, 0.06, 'triangle', 0.06); },
    indi: () => tone(980, 0.04, 'sine', 0.022),
    dogru: (n) => { tone(523, 0.12, 'triangle', 0.05, 0.05); tone(659 + Math.min(n, 6) * 40, 0.16, 'triangle', 0.05, 0.14); },
    yanlis: () => { tone(233, 0.16, 'sine', 0.07); tone(185, 0.22, 'sine', 0.06, 0.11); },
    alev: () => tone(880, 0.14, 'sine', 0.04, 0.25),
    hedef: () => { tone(520, 0.09, 'triangle', 0.045, 0.32); tone(700, 0.12, 'triangle', 0.045, 0.41); },
    tik: () => tone(1250, 0.035, 'sine', 0.035),
    salla: () => { for (let i = 0; i < 6; i++) tone(180 + (i % 2) * 60, 0.05, 'triangle', 0.05, i * 0.08); },
    bitti: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.13)),
    sondu: () => [392, 330, 262].forEach((f, i) => tone(f, 0.2, 'sine', 0.06, i * 0.16)),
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
const STATS_KEY = 'matpatlatma_stats';
let STATS = M.kayitOku(null);      // { plays, chains, tiles, longest, best{1-4}, bolum{'1-1': yıldız}, yaris{1-4}, son }
async function loadStats() {
  try { const r = await window.storage.get(STATS_KEY); STATS = M.kayitOku(r && r.value); } catch (e) { /* depolama kapalı */ }
  if (G.durum === 'menu') menuye();
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)).catch(() => {}); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── durum: menu | oyun | gecis (bölüm bitti, sıradaki geliyor) | sondu | son (pencere açık) */
const G = {
  durum: 'menu', no: '1-1', O: null, t: 0, sonTs: 0, durakli: false, kovada: 0, atanan: 0, parmak: null, imlec: -1, klavye: false,
  ipucu: null, ipT: 0, elT: 0, sayac: 0, kutlandi: false, notT: 0, not: null, balonT: 0, kalma: {}, tanit: -1, yaris: false, sure: 0, w: 0, h: 0, yazi: 18,       // kalma: bölüm → art arda kaç kez geçilemedi (yalnız bellekte)
};
const bolge = () => +G.no[0];
const oge = (etiket, sinif, ...ic) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; e.append(...ic); return e; };
const ikon = (ad, sinif) => { const r = oge('img', sinif || ''); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
function ekran(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }
function pencereKapat() { ['durVeil', 'sonVeil'].forEach((i) => $(i).classList.remove('show')); }

/* ── Menü ── */
function menuCiz() {
  const K = $('bolgeler');
  K.textContent = '';
  BOLGELER.forEach((B, i) => {
    const D = oge('div', 'bolumler');
    B.bolumler.forEach((b) => {
      const y = STATS.bolum[b.no] || 0, acik = M.acikMi(STATS, i + 1, b.sira), L = oge('span', 'y'), d = oge('button', 'bolumD' + (y ? ' gecti' : '') + (acik ? '' : ' kilitli') + (b.no === G.no ? ' sira' : ''), oge('span', 'no', acik ? String(b.sira) : ikon('kilit')));
      if (acik) { for (let k = 0; k < 3; k++) L.append(ikon('yildiz', k < y ? '' : 'bos')); d.append(L); }
      d.type = 'button'; d.disabled = !acik; d.dataset.no = b.no;
      d.setAttribute('aria-label', acik ? `${B.ad} ${b.sira}. bölüm, ${y} yıldız` : `${B.ad} ${b.sira}. bölüm kilitli`);
      d.addEventListener('click', () => { Ses.init(); basla(b.no); });
      D.append(d);
    });
    const kart = oge('div', 'bolge', oge('div', 'bolgeUst', oge('span', 'bolgeAd', B.ad), oge('span', 'bolgeKonu', B.konu)), D);
    if (STATS.bolum[`${i + 1}-${YARIS_ACAN}`]) {
      const y = oge('button', 'yarisD', oge('span', '', ikon('saat'), String(YARIS)));
      y.type = 'button'; y.dataset.bolge = i + 1; y.setAttribute('aria-label', `${B.ad}: ${YARIS} saniye yarışı${STATS.yaris[i + 1] ? `, rekorun ${STATS.yaris[i + 1]} puan` : ''}`);
      y.addEventListener('click', () => { Ses.init(); basla(`${i + 1}-6`, true); });
      kart.append(y);
    }
    K.append(kart);
  });
  $('oynaYazi').textContent = `Oyna: ${G.no}`;
}
function menuye() {
  G.durum = 'menu'; G.no = M.siradaki(STATS); G.durakli = G.yaris = false; G.parmak = null; G.ipucu = null; G.imlec = G.tanit = -1;
  pencereKapat(); $('balon').classList.remove('show'); $('kutla').classList.remove('show');
  G.O = M.kur(bul('1-1'), 12); G.kovada = 24;
  boyut(true); C.tahtaKur(G.O, false); C.alevAyar(M.ALEV, true); C.topHis('');
  menuCiz(); ekran('screen-menu'); C.bolgeYukle(bolge());
  $('bOyna').focus({ preventScroll: true });
}

/* ── Bölüm ── */
function basla(no, yaris = false) {
  const b = bul(no), O = M.kur(b, Math.floor(Math.random() * 2 ** 31), yaris);
  Object.assign(G, { durum: 'oyun', no, O, yaris, sure: YARIS, durakli: false, kovada: 0, atanan: 0, parmak: null, imlec: -1, klavye: false, ipucu: null, ipT: 0, elT: -0.7, sayac: 0, kutlandi: false, notT: 0, balonT: 0, tanit: b.goster === 'altin' && !yaris ? 0 : -1 });
  if (!yaris) { STATS.son = no; saveStats(); }
  pencereKapat(); $('kutla').classList.remove('show'); $('balon').classList.remove('show');
  ekran('screen-game');
  C.V.gerek = yaris ? 40 : O.gerek; boyut(true); C.tahtaKur(O, true); C.alevAyar(M.ALEV, true); C.topHis('');
  C.bolgeYukle(bolge()); if (b.sira === 6 && bolge() < 4) C.bolgeYukle(bolge() + 1);
  $('screen-game').classList.toggle('yaris', yaris); sureYaz(true);
  tabelaYaz(true); gosterge();
  if (yaris) balon(`Süre ilk tanede başlar. Yanlış zincir: −${YARIS_CEZA} saniye.`, 4); else if (b.yeni) balon(b.yeni, b.goster ? 4.4 : 3.2);
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (document.hidden) duraklat();
}
/** Yarışta süre: çipte saniye, ocakta her alev 12 saniye */
function sureYaz(ilk) {
  const s = Math.max(0, Math.ceil(G.sure)), e = $('bolumNo');
  if (!G.yaris) { e.textContent = G.no; return; }
  if (!ilk && e.textContent === String(s)) return;
  e.textContent = s; $('screen-game').classList.toggle('az', s <= 10);
  C.alevAyar(Math.ceil(s / (YARIS / M.ALEV)), ilk);
  if (!ilk && s <= 10 && s) Ses.tik();
}
function gosterge() {
  const O = G.O, y = M.yildiz(O), R = $('yildizlar');
  $('puan').textContent = O.puan - (G.kutlandi ? 0 : O.yildizPuan);      // yıldız puanı kutlamada eklenir
  [...R.children].forEach((r, i) => r.classList.toggle('bos', i >= y)); R.setAttribute('aria-label', `${y} yıldız`);
}
/** İşlem satırı: uzundan kısaya biçimlerden ilk sığanı yazar. Önce yazı küçülür, EN_KUCUK'e inince kısa biçime geçilir.
    Her boyda yeniden ölçülür: Linux ve Android harf enini tam piksele yuvarlar, yazı küçülünce satır aynı oranda daralmaz */
function sigdir(L, boy) {
  const e = $('islem'), en = V.yuz.ic;
  for (const s of L) {
    const dip = s === L[L.length - 1] ? 9 : EN_KUCUK;
    e.textContent = s;
    for (let p = Math.floor(G.yazi * 10) / 10; p >= dip;) {
      e.style.fontSize = p + 'px';
      const r = e.getBoundingClientRect(), k = Math.min(en / r.width, boy / r.height);
      if (k >= 1) return;
      p = Math.floor(Math.min(p - 0.1, p * k) * 10) / 10;
    }
  }
}
const yanda = () => V.duzen === 'yatay' || V.duzen === 'basik';
function tabelaYaz(yeni) {
  const H = G.O.hedef, [is, on, arka] = SOZ[H.mod], h = $('hedef');
  $('tabela').dataset.mod = H.mod; $('hIsaret').textContent = is; $('hOn').textContent = on; $('hSayi').textContent = H.sayi; $('hArka').textContent = arka;
  // "en az 3 tane": yer varsa hep görünür, yoksa boş duran işlem satırında yazar
  $('enAz').textContent = yanda() ? kosul() : ''; $('alt').className = '';
  h.style.transform = ''; const w = h.offsetWidth; if (w > V.yuz.ic) h.style.transform = `scale(${V.yuz.ic / w})`;
  // alt kutunun boyu sabit: yazı iki satır olunca hedef yerinden oynamaz. Yandaki tabelada iki satırlık yer ayrılır
  const e = $('enAz'); G.hap = e.textContent ? e.offsetHeight + e.offsetTop - $('alt').offsetTop : 0;
  G.alt = Math.max(G.hap + 1.2 * G.yazi, yanda() ? Math.min(40, V.yuz.h - h.offsetHeight) : 0); $('alt').style.height = G.alt + 'px';
  if (yeni) { h.classList.remove('yeni'); void h.offsetWidth; h.classList.add('yeni'); }
  islemYaz();
}
const kosul = () => (G.O.hedef.mod === 'f' ? 'tam iki tane' : G.O.hedef.enAz > 2 ? `en az ${G.O.hedef.enAz} tane` : '');
/** L: aynı yazının uzundan kısaya biçimleri; sure saniye durur. L yoksa zincirin kendisi (yanlışın nedeni duruyorsa o kalır) */
function islemYaz(L, sinif, sure) {
  if (L) { G.notT = sure; G.not = [L, sinif]; }
  else if (G.notT > 0 && !G.O.zincir.length) [L, sinif] = G.not;
  else { G.notT = 0; L = G.O.zincir.length ? M.islemler(G.O.hedef.mod, M.degerler(G.O)) : [$('enAz').textContent ? '' : kosul()]; sinif = ''; }
  const uzun = sinif === 'neden' || sinif === 'kisa';              // bu ikisi "en az 3 tane" etiketinin yerini de kullanır
  $('alt').className = uzun ? 'uzun' : ''; $('islem').className = sinif;
  sigdir(L, uzun ? G.alt : G.alt - G.hap);
}
function balon(yazi, sure) { const b = $('balon'); b.textContent = yazi.replace('n az ', 'n\u00a0az '); G.balonT = sure; b.classList.add('show'); balonYer(); }
function balonYer() {
  const b = $('balon'), B = V.balon;
  b.classList.toggle('sag', B.yon === 'sag'); b.classList.toggle('alt', B.yon === 'alt');
  Object.assign(b.style, { left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', fontSize: V.duzen === 'dik' ? Math.round(EduKit.clamp(16 * V.S, 16, 26)) + 'px' : Math.round(EduKit.clamp(17 * V.S, 16, 30)) + 'px' });
  if (B.yon === 'alt') b.style.top = Math.max(52, B.y + B.h - b.offsetHeight) + 'px'; else b.style.top = Math.min(B.y + Math.max(0, (B.h - b.offsetHeight) / 2), G.h - b.offsetHeight - 4) + 'px';
}

/* ── Motorun olayları: ses, çizim, kayıt ── */
function olaylar(L) {
  const O = G.O;
  for (const o of L) {
    if (o.tip === 'uzadi') Ses.tane(O.zincir.length || 2);
    else if (o.tip === 'geri') Ses.geri();
    else if (o.tip === 'kisa') { islemYaz([' ', '\n'].map((a) => `En az ${o.enAz} tane${a}birleştir`), 'kisa', 1.4); }
    else if (o.tip === 'patladi') patladi(o);
    else if (o.tip === 'alevYandi') { C.alevAyar(O.alev); Ses.alev(); }
    else if (o.tip === 'sallandi') { C.tanelerEsitle(O); C.topHis('salla'); Ses.salla(); balon('Top tavayı salladı!', 1.8); }
    else if (o.tip === 'yanlis') yanlis(o);
    else if (o.tip === 'sondu') sondu();
    else if (o.tip === 'bolumBitti') bolumBitti();
  }
  if (L.length && !L.some((o) => o.tip === 'yanlis' || o.tip === 'kisa' || o.tip === 'patladi')) islemYaz();
}
function patladi(o) {
  const O = G.O, H = o.yol.map((p) => p.v);
  const metin = M.islemler($('tabela').dataset.mod, H);
  C.patlat(o, G.atanan, o.hedefDegisti ? metin[0] : ''); G.atanan += o.misir; C.dusur(O, o);
  Ses.dogru(o.yol.length); C.topHis('sevinc');
  G.ipT = 0; G.tanit = -1; G.ipucu = null; G.imlec = G.klavye ? G.imlec : -1;
  if (o.hedefDegisti) { G.notT = 0; tabelaYaz(true); Ses.hedef(); } else islemYaz(metin, 'iyi', 0.9);      // hedef değiştiyse işlem tahtanın üstünde yazar: yeni hedefin altında eski sonuç durmasın
  STATS.chains++; STATS.tiles += o.yol.length; STATS.longest = Math.max(STATS.longest, o.yol.length);
  saveStats(); gosterge();
}
function yanlis(o) {
  const O = G.O;
  C.silkele(O, o.yol);
  if (G.yaris) { const [x, y] = C.orta(o.yol[o.yol.length - 1]); G.sure -= YARIS_CEZA; C.yazi(`−${YARIS_CEZA} sn`, x, y); sureYaz(); } else C.alevAyar(O.alev); C.topHis('saskin'); Ses.yanlis();
  islemYaz(o.bicim, 'neden', NEDEN_SURE); gosterge();
  if (O.hedefYanlis >= 2) { O.hedefYanlis = 0; G.bekleyenIpucu = 1.2; }       // aynı hedefte iki yanlış: çözüm bir kez parlar
}
/** Kazanıldığı ANDA bir kez yazılır; kutlama beklenmez, pencere kapansa da kayıt tamdır */
function bolumBitti() {
  const O = G.O, y = M.yildiz(O), b = bolge();
  G.durum = 'gecis'; G.sayac = GECIS; G.parmak = null; G.ipucu = null; G.kalma[G.no] = 0;
  STATS.plays++; STATS.best[b] = Math.max(STATS.best[b] || 0, O.puan); STATS.bolum[G.no] = Math.max(STATS.bolum[G.no] || 0, y);
  saveStats();
  BilnetBridge.submitScore({ gameId: 'matematik-patlatma', score: O.puan, tier: b, stats: { chains: O.dogru, tilesCleared: O.tane, longestChain: O.enUzun } });
}
function kutla() {
  const y = M.yildiz(G.O), s = BOLUMLER[BOLUMLER.indexOf(bul(G.no)) + 1];
  G.kutlandi = true;
  [...$('kutlaYildiz').children].forEach((r, i) => r.classList.toggle('bos', i >= y));
  $('kutla').classList.add('show'); $('balon').classList.remove('show');
  C.topHis('zafer'); C.konfeti(46); Ses.bitti(); C.EFEKT.parla = 2.6; gosterge();
  $('kutlaYazi').replaceChildren(oge('b', '', 'Bölüm tamam!'), oge('span', '', `Yıldız puanı: +${G.O.yildizPuan}`), s ? `Sıradaki: ${s.sira === 1 ? BOLGELER[s.bolge - 1].ad : s.no}` : 'Bütün lunaparkı dolaştın!');
}
/** Yarış süresi doldu: puan o anda bir kez yazılır (en çok 300: jetonu bir bölümünki kadar kalsın) */
function yarisBitti() {
  const O = G.O, b = bolge();
  M.bitir(O); G.durum = 'sondu'; G.sayac = 1.3; G.parmak = null; G.ipucu = null;
  G.rekor = O.puan > STATS.yaris[b];                               // yarış yalnız yarışla kıyaslanır; best bölgenin en büyüğünü tutar (rozet)
  STATS.plays++; STATS.yaris[b] = Math.max(STATS.yaris[b], O.puan); STATS.best[b] = Math.max(STATS.best[b], O.puan); saveStats();
  if (O.puan) BilnetBridge.submitScore({ gameId: 'matematik-patlatma', score: Math.min(300, O.puan), tier: b, stats: { chains: O.dogru, tilesCleared: O.tane, longestChain: O.enUzun } });
  Ses.bitti(); C.topHis('zafer'); if (O.puan) C.konfeti(30);
}
function sondu() { G.durum = 'sondu'; G.sayac = 1.5; G.parmak = null; G.kalma[G.no] = (G.kalma[G.no] || 0) + 1; STATS.plays++; saveStats(); Ses.sondu(); }
function sonPencere(gecti) {
  const O = G.O, Y = G.yaris, top = Object.values(STATS.bolum).reduce((a, v) => a + v, 0), eksik = BOLUMLER.length - Object.keys(STATS.bolum).length;
  G.durum = 'son';
  $('sonVeil').classList.toggle('gecti', gecti || (Y && O.puan > 0)); $('kutla').classList.remove('show');
  $('sonBas').textContent = Y ? (G.rekor ? 'Yeni rekor!' : 'Süre doldu!') : gecti ? 'Lunapark ışıl ışıl!' : 'Ocak söndü, yeniden yakalım!';
  $('sonMetin').textContent = Y ? `${O.puan} puan, kovada ${O.kova} mısır.${G.rekor ? '' : ` Bu yarıştaki rekorun ${STATS.yaris[bolge()]} puan.`}` : !gecti ? `Kovada ${O.kova} mısır var, ${O.gerek - O.kova} tane kalmıştı. Zinciri kurarken işlemi tabeladan izle.`
    : eksik ? `Son bölümü geçtin! ${eksik} bölüm daha seni bekliyor.` : `24 bölümü bitirdin. 72 yıldızın ${top} tanesi senin.`;
  $('bTekrarYazi').textContent = gecti || Y ? 'Bir daha oyna' : 'Bir daha dene';
  $('sonVeil').classList.add('show'); $('bTekrar').focus({ preventScroll: true });
}

/* ── Duraklatma ── */
function duraklat() {
  if (G.durakli || !['oyun', 'gecis', 'sondu'].includes(G.durum)) return;
  birak(); G.durakli = true;
  $('durMetin').textContent = `${G.yaris ? `Kalan süre: ${Math.ceil(G.sure)} saniye` : `Kova: ${G.O.kova}/${G.O.gerek}`}. Hazır olunca devam et.`;
  $('durVeil').classList.add('show'); $('bDevam').focus({ preventScroll: true });
}
function devam() { G.durakli = false; $('durVeil').classList.remove('show'); G.sonTs = performance.now(); if (document.activeElement) document.activeElement.blur(); }

/* ── Giriş ──
   Sürükleme: basınca ilk tane, parmak kaydıkça zincir uzar, bırakınca temizlenir.
   Dokuna dokuna: tek hücrede başlayıp biten basış; zincir bırakınca silinmez, komşuya dokununca uzar.
   Zinciri yalnız onu başlatan parmak sürer (pointerId); duran parmak varken yeni basan parmak devralır. */
function birak() { if (G.O && G.durum === 'oyun') olaylar(M.birak(G.O)); G.parmak = null; }
function tane(i) {
  const L = M.ekle(G.O, i);
  olaylar(L);
  if (G.parmak && L.some((o) => o.tip === 'patladi' || o.tip === 'yanlis')) G.parmak.bitti = true;      // bu parmak kalkana kadar yeni zincir başlatmaz
  return L;
}
cv.addEventListener('pointerdown', (e) => {
  Ses.init();
  if (G.durum === 'menu') { if (e.button <= 0 && C.hucre(e.clientX, e.clientY) >= 0 && (V.duzen === 'genis' || V.duzen === 'basik')) basla(G.no); return; }
  if (G.durum !== 'oyun' || G.durakli || e.button > 0) return;
  const i = C.hucre(e.clientX, e.clientY), P = G.parmak;
  if (i < 0) return;
  if (P && !P.bitti && P.surukle && e.pointerId !== P.id && performance.now() - P.son < 350) return;       // sürükleyen parmak varken avuç değdi
  if (P && P.id !== e.pointerId && !P.bitti) { P.is = null; if (P.surukle || P.basladi) M.birak(G.O); }    // duran parmağın tuttuğu tane bırakılır
  G.klavye = false; G.imlec = -1;
  const Y = G.parmak = { id: e.pointerId, bas: i, x: e.clientX, y: e.clientY, son: performance.now(), surukle: false, bitti: false, is: null, basladi: false };
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
  const Z = G.O.zincir, y = M.dene(G.O, i);
  if (Z.length && Z[Z.length - 1] === i) Y.is = () => olaylar(Z.length > 1 ? M.geri(G.O) : M.birak(G.O));   // son taneye dokununca o çıkar (parmak kalkınca)
  else if (y === 'geri') Y.is = () => olaylar(M.geri(G.O));
  else if (y === 'yanlis') Y.is = () => tane(i);                   // aşma parmak kalkınca yargılanır: sürüklemeye dönebilir
  else { if (Z.length && !y) M.birak(G.O); Y.basladi = !G.O.zincir.length; tane(i); }
});
cv.addEventListener('pointermove', (e) => {
  const P = G.parmak;
  if (!P || P.id !== e.pointerId || P.bitti || G.durakli || G.durum !== 'oyun') return;
  for (const p of (e.getCoalescedEvents ? e.getCoalescedEvents() : []).concat(e)) {
    const n = Math.max(1, Math.ceil(Math.hypot(p.clientX - P.x, p.clientY - P.y) / (V.hucre / 3))), x0 = P.x, y0 = P.y;
    for (let k = 1; k <= n && !P.bitti && G.durum === 'oyun'; k++) {      // hızlı parmakta ara noktalar da sayılır: tane atlanmaz
      const i = C.hucre(x0 + (p.clientX - x0) * k / n, y0 + (p.clientY - y0) * k / n, 0.72);
      if (i < 0 || (!P.surukle && i === P.bas)) continue;
      if (!P.surukle) {
        P.surukle = true; P.is = null;
        if (G.O.zincir.length !== 1 || G.O.zincir[0] !== P.bas) { M.birak(G.O); tane(P.bas); }
      }
      if (G.O.zincir[G.O.zincir.length - 1] !== i) { tane(i); P.son = performance.now(); }
    }
    P.x = p.clientX; P.y = p.clientY;
  }
});
for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => {
  const P = G.parmak;
  if (!P || P.id !== e.pointerId) return;
  G.parmak = null;
  if (G.durum !== 'oyun' || G.durakli || P.bitti) return;
  if (P.surukle || t === 'pointercancel') olaylar(M.birak(G.O)); else if (P.is) P.is();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'p' || e.key === 'P') { if (e.repeat) return; if (G.durakli) devam(); else duraklat(); return; }
  const a = document.activeElement, dugme = a && a.tagName === 'BUTTON';
  if (G.durum === 'menu') { if (e.key === 'Enter' && !dugme) { e.preventDefault(); Ses.init(); basla(G.no); } return; }
  if (G.durum !== 'oyun' || G.durakli) return;
  const O = G.O, d = YON[e.key];
  if (d) {
    Ses.init(); e.preventDefault(); if (dugme) a.blur();
    if (G.imlec < 0) { G.klavye = true; G.imlec = O.zincir.length ? O.zincir[O.zincir.length - 1] : Math.floor(O.N / 2) * O.N + Math.floor(O.N / 2); return; }
    const c = G.imlec % O.N + d[0], r = Math.floor(G.imlec / O.N) + d[1];
    if (c < 0 || r < 0 || c >= O.N || r >= O.N) return;
    const i = r * O.N + c;
    G.klavye = true;
    if (O.zincir.length) { if (M.dene(O, i)) { G.imlec = i; tane(i); } } else G.imlec = i;
  } else if ((e.key === ' ' || e.key === 'Enter') && !dugme) {
    e.preventDefault(); if (e.repeat) return;
    Ses.init(); G.klavye = true;
    if (G.imlec < 0) { G.imlec = Math.floor(O.N / 2) * O.N + Math.floor(O.N / 2); return; }
    if (O.zincir.length) olaylar(M.birak(O)); else tane(G.imlec);
  }
});

/* ── İpucu ve gösteren el ── */
function ipucuAdim(dt) {
  const O = G.O, S = (G.kalma[G.no] || 0) >= 2 ? IPUCU_KOLAY : IPUCU, once = G.ipT;
  if (G.ipucu && (G.ipucu.t += dt) > G.ipucu.son) G.ipucu = null;
  if (G.bekleyenIpucu > 0 && (G.bekleyenIpucu -= dt) <= 0 && !O.zincir.length) G.ipucu = { yol: M.ipucu(O), hepsi: true, t: 0, son: 1.8 };
  if (elVar()) { if (!O.zincir.length) G.elT += dt; else G.elT = -0.8; return; }
  G.ipT += dt;
  if (once < S[0] && G.ipT >= S[0]) G.ipucu = { yol: M.ipucu(O), hepsi: false, t: 0, son: 2 };
  if (once < S[1] && G.ipT >= S[1]) { G.ipucu = { yol: M.ipucu(O), hepsi: true, t: 0, son: 2 }; G.ipT = S[0] - 6; }
}
const elVar = () => G.durum === 'oyun' && G.no === '1-1' && !G.O.dogru;
function el() {
  if (!elVar() || G.elT < 0 || G.O.zincir.length || G.klavye) return null;
  const t = G.elT % 3, u = EduKit.clamp((t - 0.45) / 1.2, 0, 1);
  return t > 2.5 ? null : { yol: M.ipucu(G.O), u: u * u * (3 - 2 * u), alfa: Math.min(1, t / 0.3, (2.5 - t) / 0.3) };
}

/* ── Döngü ── */
let pitSay = 0;
const inen = (tip) => { if (tip === 'patla') Ses.pit(pitSay++); else { G.kovada++; Ses.indi(); } };
function dongu(ts) {
  requestAnimationFrame(dongu);                                  // önce sıradaki kare: çizimde bir hata çıkarsa oyun durup kalmasın
  const dt = EduKit.clamp((ts - G.sonTs) / 1000, 0, 0.05);
  G.sonTs = ts;
  if (!G.durakli) adim(dt);
  C.sahne(c2, G.O, { t: G.t, dt: G.durakli ? 0 : dt, bolge: bolge(), kovada: G.kovada, ipucu: G.ipucu, el: G.durum === 'oyun' ? el() : null, imlec: G.klavye && G.durum === 'oyun' ? G.imlec : -1, tanit: G.tanit, basili: G.parmak && G.parmak.is ? G.parmak.bas : -1 });
}
function adim(dt) {
  G.t += dt;
  C.taneAdim(G.O, dt); C.efektAdim(dt, G.durum === 'menu' ? null : inen);
  if (G.notT > 0 && (G.notT -= dt) <= 0) { G.notT = 0; if (G.durum === 'oyun') islemYaz(); }
  if (G.balonT > 0 && (G.balonT -= dt) <= 0) $('balon').classList.remove('show');
  if (G.tanit >= 0 && C.oturdu() && (G.tanit += dt) > TANIT) G.tanit = -1;
  if (G.durum === 'oyun') {
    ipucuAdim(dt);
    if (G.yaris && (G.sure < YARIS || G.O.zincir.length || G.O.dogru)) { G.sure -= dt; if (G.sure <= 0) { G.sure = 0; sureYaz(); yarisBitti(); } else sureYaz(); }
  }
  else if (G.durum === 'gecis') {
    G.sayac -= dt;
    if (!G.kutlandi && G.sayac < GECIS - 0.55) kutla();
    if (G.sayac <= 0) { const s = BOLUMLER[BOLUMLER.indexOf(bul(G.no)) + 1]; if (s) basla(s.no); else sonPencere(true); }
  } else if (G.durum === 'sondu' && (G.sayac -= dt) <= 0) sonPencere(false);
}

/* ── Kurulum ── */
function boyut(zorla) {
  const w = innerWidth, h = innerHeight;
  if (!zorla && w === G.w && h === G.h) return;
  const yon = G.w && (G.w > G.h) !== (w > h), genislik = w !== G.w;
  G.w = w; G.h = h;
  C.yerlesim(cv, w, h, G.O ? G.O.N : 5, G.durum === 'menu');
  document.body.className = 'oy-govde ' + V.duzen + (V.dar ? ' dar' : '');
  document.body.style.setProperty('--z', (V.duzen === 'dik' ? EduKit.clamp(Math.min(w / 390, h / 730), 1, 1.8) : EduKit.clamp(Math.min(V.S, w / 1250), 1, 1.8)).toFixed(2));
  if (!zorla && (yon || genislik)) birak();                       // ekran döndü: zincir temizlenir, alev düşmez
  const T = V.yuz, yan = yanda(), iki = yan && T.w < 170, b = iki ? 36 : Math.max(34, Math.min(yan ? 48 : 92, T.h * (yan ? 0.42 : 0.57)));
  G.yazi = Math.max(18, Math.min(36, T.h * (yan ? 0.21 : 0.30)));
  Object.assign($('tabela').style, { left: T.x + 'px', top: T.y + 'px', width: T.w + 'px', height: T.h + 'px' });
  $('tabela').style.setProperty('--b', b + 'px');
  $('tabela').classList.toggle('iki', iki);
  if (G.O && G.durum !== 'menu') { tabelaYaz(false); balonYer(); }
  if (!zorla && yon && G.yaris && G.durum === 'oyun' && G.sure < YARIS) duraklat();        // yarışta süre işler: tableti çeviren çocuk saniye yitirmesin
}
addEventListener('resize', () => boyut(false));
$('bOyna').addEventListener('click', () => { Ses.init(); basla(G.no); });
$('bDur').addEventListener('click', duraklat);
$('bDevam').addEventListener('click', devam);
$('bBastan').addEventListener('click', () => basla(G.no, G.yaris));
$('bTekrar').addEventListener('click', () => basla(G.no, G.yaris));
for (const i of ['bEv', 'bCik', 'bSonEv']) $(i).addEventListener('click', menuye);
EduKit.onHidden(duraklat);
menuye(); loadStats();
if (document.fonts) document.fonts.ready.then(() => { if (G.durum !== 'menu') tabelaYaz(false); });       // yazı tipi geç indiyse yeniden sığdır
requestAnimationFrame((ts) => { G.sonTs = ts; dongu(ts); });
