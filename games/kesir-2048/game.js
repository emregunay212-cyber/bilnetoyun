'use strict';
/* Kesir 2048 "Pizzacı Zıp" — menü, bölüm akışı, giriş, ses, kayıt. Kurallar js/motor.js'te (DOM'suz), bölümler js/bolumler.js'te, çizim js/cizim.js'te.
   Kural her girişte HEMEN işler; görüntü arkadan gelir. Bölüm sonrası geçişler oyun saatiyle sayılır (G.zaman), bu yüzden molada durur. */
/* global KesirMotor, KesirBolumler, KesirCizim, OyunGorsel */
const M = KesirMotor, C = KesirCizim, { V } = C, { DUKKAN, BOLUM, bul, sonraki, gosterim, acikMi } = KesirBolumler, ADLAR = BOLUM.map((b) => b.ad);
const GECIS = 2.1;              // yıldızlar göründükten kaç saniye sonra sıradaki bölüm
const $ = (id) => document.getElementById(id);
const cv = $('cv'), c2 = cv.getContext('2d');

/* ── Ses: dilim büyüdükçe tizleşir, tam olunca dört notalı ezgi ── */
const Ses = (() => {
  const { init, tone } = EduKit.audio;
  return {
    init,
    kay: () => tone(300, 0.06, 'square', 0.025),
    birles: (v) => { const f = 392 + v * 16; tone(f, 0.13, 'triangle', 0.07); tone(f * 1.5, 0.10, 'sine', 0.03, 0.04); },
    tam: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.15, 'triangle', 0.08, i * 0.09)),
    ver: () => { tone(659, 0.11, 'triangle', 0.07); tone(988, 0.16, 'triangle', 0.07, 0.09); },
    yanlis: () => { tone(262, 0.14, 'sine', 0.06); tone(208, 0.20, 'sine', 0.05, 0.11); },
    hafif: () => tone(349, 0.09, 'sine', 0.045),
    bitti: () => [523, 659, 784, 1046, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.075, i * 0.11)),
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
const STATS_KEY = 'kesir2048_stats';
let STATS = M.kayitOku(null, ADLAR);          // { plays, merges, tams, best{1-4}, bolum{'1-1': yıldız}, son: '2-3' }
async function loadStats() {
  try { const r = await window.storage.get(STATS_KEY); STATS = M.kayitOku(r && r.value, ADLAR); } catch (e) { /* depolama kapalı */ }
  G.secili = acikMi(STATS.bolum, STATS.son) ? STATS.son : '1-1';
  G.dukkan = bul(G.secili).dukkan;
  if (G.durum === 'menu') menuCiz();
}
function saveStats() { try { window.storage.set(STATS_KEY, JSON.stringify(STATS)).catch(() => {}); } catch (e) { /* depolama kapalı */ } }

/* ── Durum ── */
const G = { durum: 'menu', B: null, S: null, secili: '1-1', dukkan: 1, durakli: false, zaman: [], sonTs: 0, parmak: new Map(), sonHamle: 0, kilit: 0, surum: -1, dik: null, yazilan: { m: 0, t: 0 }, kaz: 0, yazT: 0 };
/** Oyun saatiyle `sn` sonra çalışır; molada bekler, bölüm değişince düşer */
function sonra(sn, is) { G.zaman.push({ t: sn, is }); }
function ekran(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === id)); }
const oge = (etiket, sinif, ...ic) => { const e = document.createElement(etiket); if (sinif) e.className = sinif; e.append(...ic); return e; };
const ikon = (ad, sinif) => { const r = oge('img', sinif || 'oy-ikon'); r.src = OyunGorsel.yol('ortak', ad); r.alt = ''; r.draggable = false; return r; };
function kesir(k, sinif) {
  const [p, q] = k, tam = p === q && q === 1;            // 4/4 kesir olarak yazılır: 1/4 + 3/4 = 4/4 = 1
  const e = tam ? oge('span', 'kesir bir', '1') : oge('span', 'kesir', oge('b', '', String(p)), oge('i'), oge('b', '', String(q)));
  if (sinif) e.classList.add(sinif);
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', M.okunus(p, q));
  return e;
}
/** 'Yeni dilim: {1/4}' → yazı ve alt alta kesirler */
function yaziKoy(kutu, metin) {
  for (const p of metin.split(/(\{[^}]+\})/).filter(Boolean)) {
    if (p[0] === '{') { const [a, b] = p.slice(1, -1).split('/').map(Number); kutu.append(kesir([a, b || 1])); } else kutu.append(p);
  }
}

/* ── İşlem şeridi: tek satır; yazı şeride sığana kadar küçülür (en az 14 px) ── */
function serit(ic, tur) {
  const s = $('serit');
  G.yazT = V.t;
  s.textContent = ''; s.className = tur || '';
  if (typeof ic === 'string') { const y = oge('span'); yaziKoy(y, ic); s.append(y); } else s.append(...ic);
  seritSigdir();
  void s.offsetWidth; s.classList.add('vur');
}
function seritSigdir() {
  const s = $('serit'), r = document.createRange(), pay = V.ince ? 8 : 20;      // ortalı yazının taşması scrollWidth'te görünmez: yazının kendisi ölçülür
  r.selectNodeContents(s);
  for (let p = V.bicim === 'yatik' ? 19 : EduKit.clamp(V.S.serit[3] * 0.44, 18, 27); p >= 14; p--) { s.style.fontSize = p + 'px'; const k = r.getBoundingClientRect(); if (k.width <= s.offsetWidth - pay && k.height <= s.offsetHeight - 2) break; }
}
const islemYaz = (D) => D.map((x, i) => (Array.isArray(x) ? kesir(x, i === D.length - 1 ? 'son' : '') : x));

/* ── Menü ── */
function menuCiz() {
  const D = $('dukkanlar'), Z = $('dizi');
  D.textContent = ''; Z.textContent = '';
  DUKKAN.forEach((d) => {
    const y = BOLUM.filter((b) => b.dukkan === d.no).reduce((s, b) => s + (STATS.bolum[b.ad] || 0), 0);
    const b = oge('button', 'dukkan' + (d.no === G.dukkan ? ' secili' : ''), C.kucukDilim(...d.dilim, 46), oge('b', '', d.ad), oge('span', '', ikon('yildiz', y ? '' : 'bos'), `${y} / 18`));
    b.type = 'button'; b.setAttribute('aria-pressed', String(d.no === G.dukkan)); b.setAttribute('aria-label', `${d.no}. dükkân: ${d.ad}, ${y} yıldız`);
    b.addEventListener('click', () => {
      Ses.init(); Ses.hafif(); G.dukkan = d.no;
      const L = BOLUM.filter((x) => x.dukkan === d.no), s = L.find((x) => !STATS.bolum[x.ad]);
      G.secili = (s && acikMi(STATS.bolum, s.ad) ? s : L[0]).ad; menuCiz();
    });
    D.append(b);
  });
  BOLUM.filter((b) => b.dukkan === G.dukkan).forEach((b) => {
    const acik = acikMi(STATS.bolum, b.ad), y = STATS.bolum[b.ad] || 0, L = oge('span', 'y'), d = oge('button', 'bolumDugme' + (y ? ' gecti' : '') + (b.ad === G.secili ? ' sira' : ''), oge('span', 'no', acik ? String(b.no) : ikon('kilit', '')));
    for (let k = 0; k < 3; k++) L.append(ikon('yildiz', k < y ? '' : 'bos'));
    if (acik) d.append(L);
    d.type = 'button'; d.disabled = !acik; d.dataset.bolum = b.ad;
    d.setAttribute('aria-label', acik ? `Bölüm ${b.ad}, ${y} yıldız` : `Bölüm ${b.ad} kilitli`);
    d.addEventListener('click', () => { Ses.init(); basla(b.ad); });
    Z.append(d);
  });
  $('oynaYazi').textContent = `Oyna · ${G.secili}`;
  const top = Object.values(STATS.bolum).reduce((s, v) => s + v, 0), t = $('toplam');
  t.textContent = ''; if (top) t.append(ikon('yildiz', ''), ` ${top} / 72`);
}
function menuye() {
  birikenYaz();
  Object.assign(G, { durum: 'menu', S: null, B: null, durakli: false, zaman: [], kaz: 0 });
  G.parmak.clear();
  ['durVeil', 'sonVeil', 'kutla'].forEach((i) => $(i).classList.remove('show'));
  boyut(); menuCiz(); ekran('screen-menu');
  odak();
}
const odak = () => { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); };

/* ── Bölüm ── */
function basla(ad, tohum) {
  birikenYaz();
  const B = bul(ad);
  Object.assign(G, { durum: 'oyun', B, S: M.kur(B, tohum), secili: ad, dukkan: B.dukkan, durakli: false, zaman: [], sonHamle: 0, kilit: 0, kaz: 0, yazilan: { m: 0, t: 0 } });
  G.parmak.clear();
  if (STATS.son !== ad) { STATS.son = ad; saveStats(); }
  ['durVeil', 'sonVeil', 'kutla'].forEach((i) => $(i).classList.remove('show'));
  $('bolumNo').textContent = ad;
  ekran('screen-game');
  Object.assign(V, { imlec: -1, vurgu: -1, el: null, yanlis: null, ucan: [], toz: [], kagit: [], vitrin: 0, an: null });
  C.zipHal('dur');
  boyut();
  $('zeytinler').replaceChildren(...Array.from({ length: M.HAK }, () => { const r = oge('img'); r.src = OyunGorsel.yol('kesir-2048', 'zeytin'); r.alt = ''; r.draggable = false; r.onerror = () => { r.replaceWith(oge('i', 'yedek')); gosterge(); }; return r; }));
  serit(B.yeni); gosterge(); siparis(); ipucu();
  odak();
}
function gosterge() {
  const S = G.S, top = S.sip.length + G.B.sip.length - S.sip.filter((s) => !s.ek).length, biten = top - S.sip.length;
  $('sayac').replaceChildren(...Array.from({ length: top }, (_, i) => oge('i', i < biten ? 'verildi' : i === biten ? 'simdi' : '')));
  $('sayac').setAttribute('role', 'img'); $('sayac').setAttribute('aria-label', `${top} siparişin ${biten} tanesi verildi`);
  [...$('zeytinler').children].forEach((r, i) => r.classList.toggle('gitti', i >= S.zeytin));
  $('zeytinler').setAttribute('aria-label', `${S.zeytin} hak`);
  $('geriSay').textContent = S.geri; $('bGeri').disabled = !S.geri || !S.gecmis.length || S.durum !== 'oyun';
  $('bGeri').setAttribute('aria-label', `Geri al, ${S.geri} hak`);
}
/** Balon: sıradaki siparişin resmi, yazısı ya da sayısı (bölüme göre; yanlıştan sonra resim hep açılır) */
function siparis(sessiz) {
  const S = G.S, s = S.sip[0], k = $('balonIc'), [, , bw, bh] = V.S.balon;
  $('balon').style.visibility = s ? '' : 'hidden';
  if (!s) { $('sirada').hidden = true; return; }
  const dar = V.S.dar, tur = s.v === M.TAM ? (typeof G.B.tur === 'string' ? G.B.tur : 'domates') : turOf(s), g = S.acik[s.no] ? 'resim' : gosterim(G.B, s.no), kes = s.v === M.TAM ? [1, 1] : M.yaz(s.v, s.payda);
  const boy = Math.round(EduKit.clamp(Math.min(bh - (dar ? 24 : 40), bw * 0.40), 40, 128)), yb = EduKit.clamp(boy * (dar ? 0.40 : 0.36), 18, 42);
  k.textContent = '';
  if (g === 'resim') k.append(C.kucukDilim(s.v, s.payda, tur, boy));
  if (g === 'yazi' && s.v !== M.TAM) { const y = oge('span', 'soz', M.soz(s.v)); y.style.fontSize = EduKit.clamp(bw / 7.4, 18, 34) + 'px'; k.append(y); } else if (s.v === M.TAM) { const y = oge('span', 'soz', g === 'yazi' ? 'bütün pizza' : '1 tam'); y.style.fontSize = EduKit.clamp(g === 'resim' ? boy * 0.30 : bw / 7, 18, 32) + 'px'; k.append(y); } else { const e = kesir(kes); e.style.fontSize = (V.ince || V.alcak ? 18 : g === 'sayi' ? yb * 1.25 : yb) + 'px'; k.append(e); }
  k.setAttribute('aria-label', 'Sipariş: ' + (s.v === M.TAM ? 'bir tam pizza' : M.okunus(kes[0], kes[1])));
  if (!sessiz) { k.classList.remove('vur'); void k.offsetWidth; k.classList.add('vur'); }
  const n = S.sip[1], r = $('sirada');                               // 2. dükkânın 2. bölümünden sonra sıradaki sipariş de görünür
  r.hidden = !n || (V.ince && V.alcak) || ADLAR.indexOf(G.B.ad) < ADLAR.indexOf('2-2');
  if (!r.hidden) { r.textContent = ''; r.append(...(n.v === M.TAM ? ['Sonra 1\u00a0tam'] : ['Sonra', kesir(M.yaz(n.v, n.payda))])); 
    const [sx, sy, sk] = V.mus.sira || [];                          // sıradaki müşterinin başının hemen üstünde, balonun altında; öndeki müşteriye değecekse iki satır
    r.classList.remove('iki'); r.classList.toggle('iki', !V.S.dar && !V.ince && n.v === M.TAM && Math.max(6, sx - r.offsetWidth / 2) + r.offsetWidth > V.mus.x - 26 * V.mus.k);
    r.style.left = V.S.dar ? '' : Math.max(6, sx - r.offsetWidth / 2) + 'px';
    r.style.top = V.S.dar ? '' : (V.ince ? V.S.ust : Math.max(sy - 58 * sk - 6 - r.offsetHeight, V.S.balon[1] + V.S.balon[3] + 2)) + 'px';
  }
}
function turOf(s) { const t = G.B.tur || 'domates'; return typeof t === 'string' ? t : t[s.v + '/' + s.payda] || t[s.v] || t.obur; }

/* ── 1-1: el işareti kaydırmayı, sonra dokunmayı gösterir. Yazısı, az önceki işlem okunduktan sonra gelir (V.el.yaz: kaçıncı saniyede) ── */
function ipucu(bekle) {
  V.el = null; V.vurgu = -1;
  const S = G.S;
  if (G.B.ad !== '1-1' || G.durum !== 'oyun' || S.sip.length < 2) return;
  if (S.sip[0].v === M.TAM) {
    for (const y of ['sag', 'sol', 'asagi', 'yukari']) { const r = M.dene(S.hucre, S.w, S.h, ...M.YON[y]); if (r.birlesen.length) { V.el = { tip: 'kaydir', a: r.birlesen[0].nereden, b: r.birlesen[0].i, t: 0 }; break; } }
    return;
  }
  const i = S.hucre.findIndex((t) => t && t.v === S.sip[0].v);
  if (i >= 0) { V.el = { tip: 'dokun', i, t: 0, yaz: bekle || (V.an && V.an.birlesen.length ? 1.8 : 0.01) }; V.vurgu = i; }
}

/* ── Hamle ── */
/** Dilimler dayandı ama birleşmedi: nedenini yazar. Yeni yazılmış işlem okunmadan üstüne yazmaz. */
function birlesmez(yon) {
  const S = G.S, n = S.w, [dx, dy] = M.YON[yon], L = [];
  if (V.t - G.yazT < 1.2) return;
  S.hucre.forEach((t, i) => {
    const x = i % n + dx, y = Math.floor(i / n) + dy, o = x >= 0 && y >= 0 && x < n && y < n && S.hucre[y * n + x];
    if (t && o) L.push({ asar: t.v + o.v > M.TAM, yazi: (dx + dy < 0 ? [o, t] : [t, o]).map((k) => `{${M.yaz(k.v, k.payda).join('/')}}`).join(' ile ') });
  });
  const c = L.find((k) => !k.asar) || L[0];
  if (c) serit(c.yazi + (c.asar ? ' bir tamı geçer, birleşmez.' : ' aynı değil, birleşmez.'));
}
function hamle(yon) {
  const S = G.S;
  if (G.durum !== 'oyun' || G.durakli) return false;
  C.anBitir();
  const O = M.kaydir(S, yon);
  if (!O.oynadi) { birlesmez(yon); return false; }
  G.sonHamle = performance.now();
  V.yanlis = null;
  Ses.kay();
  const bekleyen = O.servisler.slice();
  C.hamleGoster(O, () => {
    O.birlesen.forEach((b) => {
      C.toz(b.i);
      if (b.sonuc.v < M.TAM) { Ses.birles(b.sonuc.v); return; }
      Ses.tam();
      const alici = bekleyen.shift();
      C.tamUcur(b, (x, y) => C.kutuUcur(x, y, alici ? 'paket' : 'vitrin', () => { if (alici) Ses.ver(); else V.vitrin++; }));
    });
    if (O.birlesen.length) serit(islemYaz(O.birlesen[O.birlesen.length - 1].islem));
    if (O.kurtarilan.length) serit('Tezgâh doldu. Zıp iki dilimi kaldırdı.');
  });
  O.kurtarilan.forEach((x) => C.toz(x.i));
  O.servisler.forEach((s) => C.musteriGitsin(s.no + (s.ek ? 'e' : ''), 1.4));
  ardindan(O.servisler.length > 0, 1.5);
  return true;
}
function ardindan(degisti, bekle) {
  C.musterileriEsle(G.S); gosterge();
  if (degisti) siparis();
  if (G.S.durum === 'kazandi') kazandi(bekle); else ipucu();
}

/* ── Servis: dilime dokunuldu ── */
function servis(i) {
  if (G.durum !== 'oyun' || G.durakli || i < 0 || performance.now() < G.kilit) return;
  C.anBitir();
  const S = G.S, r = M.servis(S, i);
  if (r.tur === 'bos') return;
  if (r.tur === 'tamister') { Ses.hafif(); serit('Bu müşteri bütün pizza istiyor. Kaydır.'); return; }
  if (r.tur === 'yanlis') { yanlis(i, r); return; }
  V.yanlis = null;
  Ses.ver(); C.toz(i);
  C.dilimUcur(i, r.tas); C.musteriGitsin(r.siparis.no + (r.siparis.ek ? 'e' : ''), 0.36);
  r.servisler.forEach((s, k) => { const [x, y] = C.vitrinYeri(Math.max(0, --V.vitrin)); C.kutuUcur(x, y, 'paket'); C.musteriGitsin(s.no + (s.ek ? 'e' : ''), 0.4 + k * 0.1); });
  if (S.durum === 'oyun' && V.zip.hal !== 'kurek') C.zipHal('sevinc', null, 0.6);
  const k = M.yaz(r.tas.v, r.tas.payda);
  serit(r.denk ? islemYaz(r.denk) : [kesir(k, 'son'), ' ' + M.okunus(k[0], k[1])], 'iyi');
  if (r.kurtarilan.length) serit('Tezgâh doldu. Zıp iki dilimi kaldırdı.');
  ardindan(true, 0.9);
}
function yanlis(i, r) {
  const S = G.S, a = M.yaz(r.tas.v, r.tas.payda), b = M.yaz(r.siparis.v, r.siparis.payda), boy = Math.round(EduKit.clamp(V.S.serit[3] - 8, 30, 50));
  G.kilit = performance.now() + 650;                                 // çift dokunuş iki hak götürmesin
  V.yanlis = { i, t: 0 };
  Ses.yanlis(); C.zipHal('dusun');
  $('zeytinler').classList.remove('azaldi'); void $('zeytinler').offsetWidth; $('zeytinler').classList.add('azaldi');
  const genis = V.S.serit[2] > 285;
  serit([...(genis ? [C.kucukDilim(r.tas.v, r.tas.payda, r.tas.tur, boy)] : []), V.ince ? oge('span', '', kesir(a), ' değil, ', kesir(b)) : oge('span', '', 'Bu ', kesir(a), '. Müşteri ', kesir(b), ' istiyor.'), ...(genis ? [C.kucukDilim(r.siparis.v, r.siparis.payda, turOf(r.siparis), boy)] : [])], 'kotu');
  C.musterileriEsle(S); gosterge(); siparis(true);
  if (S.durum === 'kaybetti') { G.durum = 'sonuc'; V.el = null; V.vurgu = -1; birikenYaz(); sonra(1.5, () => pencere(false)); }
}

/* ── Bölüm sonu: yıldız ve puan KAZANILDIĞI anda yazılır, kutlama sonra gelir ── */
function birikenYaz() {
  const S = G.S;
  if (!S) return;
  const m = S.birlesme - G.yazilan.m, t = S.tam - G.yazilan.t;
  if (m > 0 || t > 0) { STATS.merges += Math.max(0, m); STATS.tams += Math.max(0, t); G.yazilan = { m: S.birlesme, t: S.tam }; saveStats(); }
}
function kazandi(bekle) {
  const S = G.S, B = G.B, y = M.yildiz(S), puan = M.puan(S), s = sonraki(B.ad);
  G.durum = 'sonuc'; V.el = null; V.vurgu = -1; V.imlec = -1;
  STATS.plays++;
  STATS.best[B.dukkan] = Math.max(STATS.best[B.dukkan] || 0, puan);
  STATS.bolum[B.ad] = Math.max(STATS.bolum[B.ad] || 0, y);
  STATS.son = s ? s.ad : B.ad;
  birikenYaz(); saveStats();
  BilnetBridge.submitScore({ gameId: 'kesir-2048', score: puan, tier: B.dukkan, stats: { tams: S.tam, maxTile: Math.round(S.enBuyuk / 3) } });
  sonra(bekle, () => {
    G.kaz = y; Ses.bitti(); C.serp(); C.zipHal('sevinc', null, 3);
    [...$('kutlaY').children].forEach((r, i) => r.classList.toggle('bos', i >= y));
    $('kutla').classList.add('show');
    if (y < 3) serit(S.yanlis ? 'Yanlış yapmadan bitir, üç yıldız al.' : S.kurtarma ? 'Tezgâh dolmadan bitir, üç yıldız al.' : 'Daha az hamleyle bitir, üç yıldız al.');
    if (s) EduKit.toast(`Bölüm tamam! Sıradaki: ${s.ad}`, GECIS * 1000);
    sonra(GECIS, () => (s ? basla(s.ad) : pencere(true)));
  });
}
function atla() { if (G.durum === 'sonuc' && G.kaz && !G.durakli && G.zaman.length && G.zaman[0].t < GECIS - 0.5) { const z = G.zaman.shift(); z.is(); } }
function pencere(gecti) {
  const L = $('ciftler'), S = G.S;
  G.durum = 'pencere'; G.zaman = []; L.textContent = '';
  $('kutla').classList.remove('show');
  $('sonVeil').classList.toggle('gecti', gecti);
  $('bTekrarYazi').textContent = gecti ? 'Bir daha oyna' : 'Bir daha dene';
  $('sonVeil').classList.add('show');
  if (gecti) {
    const top = Object.values(STATS.bolum).reduce((s, v) => s + v, 0), kalan = BOLUM.length - Object.keys(STATS.bolum).length;
    $('sonBas').textContent = kalan ? 'Şenlik bitti!' : 'Bütün siparişler tamam!';
    $('sonMetin').textContent = kalan ? `Son bölümü bitirdin. ${kalan}\u00a0bölüm daha seni bekliyor.` : `Dört dükkânı da bitirdin. 72 yıldızın ${top} tanesi senin.`;
  } else {
    $('sonBas').textContent = 'Zeytinler bitti!';
    $('sonMetin').textContent = 'Bunlar aynı büyüklükte değil:';
    const gor = new Set(), H = S.hatalar.filter((h) => { const a = [h.verilen[0], h.istenen[0]].sort().join(); return !gor.has(a) && gor.add(a); }).slice(-2);
    const ilk = V.ince && V.h < 340 ? 50 : V.bicim === 'yatik' ? 66 : V.w < 360 ? (V.h < 560 ? 58 : 74) : 92;
    // kart sığana kadar dilimler küçülür, her boyda önce kesir altta sonra yanda (.sik); boy sınırı yazmak yerine ölçülür: aynı yazı her telefonda aynı yeri tutmaz
    [ilk, 74, 66, 58, 50].filter((b) => b <= ilk).some((boy) => [false, true].some((sik) => {
      const f = ([v, p]) => oge('figure', '', C.kucukDilim(v, p, turOf({ v, payda: p }), boy), oge('figcaption', '', kesir(M.yaz(v, p))));
      $('sonVeil').classList.toggle('sik', sik); L.textContent = '';
      L.append(...H.map((h) => oge('div', 'cift', f(h.verilen), oge('span', 'esitdegil'), f(h.istenen))));
      return L.parentElement.offsetHeight <= innerHeight && L.scrollHeight <= L.clientHeight + 1 && L.scrollWidth <= L.clientWidth + 1;
    }));
  }
  $('bTekrar').focus({ preventScroll: true });
}

/* ── Mola ── */
function duraklat() {
  if ((G.durum !== 'oyun' && G.durum !== 'sonuc') || G.durakli) return;
  G.durakli = true; G.parmak.clear();
  document.querySelectorAll('.edu-toast.show').forEach((t) => t.classList.remove('show'));
  $('durVeil').classList.add('show'); $('bDevam').focus({ preventScroll: true });
}
function devam() { G.durakli = false; $('durVeil').classList.remove('show'); G.sonTs = performance.now(); odak(); }
function geriAl() {
  if (G.durum !== 'oyun' || G.durakli) return;
  C.anBitir();
  if (!M.geriAl(G.S)) return;
  Ses.hafif();
  Object.assign(V, { yanlis: null, ucan: [], vitrin: G.S.vitrin });
  C.musterileriKur(G.S, G.B.no + G.B.dukkan);
  serit('Bir hamle geri alındı.');
  gosterge(); siparis(true); ipucu(1.3);
}

/* ── Giriş: her parmak ayrı izlenir. Kaydırma parmak kalkmadan işler; kıpırtısız dokunuş dilimi verir; arada kalan hiçbir şey yapmaz.
   Ağır basan çocuk için dokunuş 1,2 sn'ye kadar uzayabilir; ekranda ikinci parmak varsa biri tableti tutuyordur, o zaman kısa sınır geçerlidir ── */
const DOKUNMA_YOL = 10, DOKUNMA_MS = 1200, DOKUNMA_COK = 600;
const esik = () => Math.max(18, V.hs * 0.22);
cv.addEventListener('pointerdown', (e) => {
  Ses.init();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (G.durum === 'sonuc') { atla(); return; }
  if (G.durum !== 'oyun' || G.durakli) return;
  V.imlec = -1;
  for (const q of G.parmak.values()) q.cok = true;
  G.parmak.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), yol: 0, bitti: false, cok: G.parmak.size > 0 });
  try { cv.setPointerCapture(e.pointerId); } catch (x) { /* eski tarayıcı */ }
});
addEventListener('pointermove', (e) => {
  const p = G.parmak.get(e.pointerId);
  if (!p || p.bitti) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y, ax = Math.abs(dx), ay = Math.abs(dy), u = Math.max(ax, ay);
  p.yol = Math.max(p.yol, Math.hypot(dx, dy));
  if (u < esik() || (Math.max(ax, ay) < Math.min(ax, ay) * 1.15 && u < esik() * 1.8)) return;      // tam çapraz: yön belli olana kadar bekle
  p.bitti = true;
  hamle(ax > ay ? (dx > 0 ? 'sag' : 'sol') : dy > 0 ? 'asagi' : 'yukari');
});
addEventListener('pointerup', (e) => {
  const p = G.parmak.get(e.pointerId);
  G.parmak.delete(e.pointerId);
  if (!p || p.bitti || p.yol >= DOKUNMA_YOL || G.durum !== 'oyun') return;
  const i = C.hucre(p.x, p.y), sure = performance.now() - p.t;
  if (sure > (p.cok ? DOKUNMA_COK : DOKUNMA_MS)) { if (!p.cok && G.S.hucre[i]) { Ses.hafif(); serit('Dilime kısa dokun.'); } return; }
  if (performance.now() - G.sonHamle < 140) return;                  // dilimler hâlâ kayarken basılan yer şaşmasın
  servis(i);
});
addEventListener('pointercancel', (e) => G.parmak.delete(e.pointerId));
addEventListener('contextmenu', (e) => e.preventDefault());
const OK = { ArrowLeft: 'sol', ArrowRight: 'sag', ArrowUp: 'yukari', ArrowDown: 'asagi' }, GEZ = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const harf = e.key.length === 1 ? e.key.toLocaleLowerCase('tr') : e.key, dugme = document.activeElement && document.activeElement.tagName === 'BUTTON', sec = e.key === 'Enter' || e.key === ' ';
  Ses.init();
  if (harf === 'p') { e.preventDefault(); if (!e.repeat) { if (G.durakli) devam(); else duraklat(); } return; }
  if (sec && dugme) return;                                          // odaktaki düğme kendi işini yapar
  if (G.durum === 'menu') { if (sec && !e.repeat) { e.preventDefault(); basla(G.secili); } return; }
  if (G.durakli) { if (sec && !e.repeat) { e.preventDefault(); devam(); } return; }
  if (G.durum === 'pencere') { if (sec && !e.repeat) { e.preventDefault(); $('bTekrar').click(); } return; }
  if (G.durum === 'sonuc') { if (sec || OK[e.key]) { e.preventDefault(); if (!e.repeat) atla(); } return; }
  if (OK[e.key]) { e.preventDefault(); if (!e.repeat) { odak(); hamle(OK[e.key]); } return; }
  if (GEZ[e.code]) {
    e.preventDefault(); odak();
    const n = G.S.w, d = GEZ[e.code];
    if (V.imlec < 0) { V.imlec = Math.max(0, G.S.hucre.findIndex(Boolean)); return; }
    const x = EduKit.clamp(V.imlec % n + d[0], 0, n - 1), y = EduKit.clamp(Math.floor(V.imlec / n) + d[1], 0, n - 1);
    V.imlec = y * n + x;
  } else if (sec && !e.repeat) {
    e.preventDefault();
    if (V.imlec < 0) { V.imlec = Math.max(0, G.S.hucre.findIndex(Boolean)); return; }   // ilk basış yalnız imleci gösterir
    servis(V.imlec);
  } else if (harf === 'z' && !e.repeat) { e.preventDefault(); geriAl(); }
});

/* ── Döngü ── */
function dongu(ts) {
  const dt = EduKit.clamp((ts - G.sonTs) / 1000, 0, 0.05);
  G.sonTs = ts;
  if (!G.durakli) {
    for (const z of G.zaman) z.t -= dt;
    while (G.zaman.length && G.zaman[0].t <= 0) G.zaman.shift().is();
  }
  if (V.el && V.el.yaz && V.el.t >= V.el.yaz) { V.el.yaz = 0; serit('{1/2} dilimine dokun.'); }
  if (G.surum !== C.surum) { G.surum = C.surum; document.querySelectorAll('canvas').forEach((t) => { if (t.dilim) C.kucukBoya(t); }); }
  C.kare(c2, G.S, G.durakli ? 0 : dt);
  requestAnimationFrame(dongu);
}

/* ── Yerleşim ── */
function boyut() {
  const w = innerWidth, h = innerHeight, S = G.S;
  V.dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * V.dpr) || cv.height !== Math.round(h * V.dpr)) { cv.width = Math.round(w * V.dpr); cv.height = Math.round(h * V.dpr); }
  V.dukkan = S ? G.B.dukkan : 1;
  C.yerlesim(w, h, S ? S.w : 4, !S);
  document.body.classList.toggle('ince', V.ince); document.body.classList.toggle('yatik', V.bicim === 'yatik'); document.body.classList.toggle('dik', V.bicim === 'dik'); document.body.classList.toggle('darYan', V.bicim === 'genis' && V.bx < 290);
  C.musterileriKur(S || { sip: [{ no: 0 }, { no: 1 }] }, S ? G.B.no + G.B.dukkan : G.dukkan);
  if (!S) return;
  const yer = (e, [x, y, gw, gh]) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: gw + 'px', height: gh + 'px' }); };
  yer($('serit'), V.S.serit); yer($('balon'), V.S.balon);
  Object.assign($('kutla').style, { top: V.by + 'px', height: V.B + 'px' });
  $('balon').classList.toggle('yan', V.S.dar);
}
addEventListener('resize', () => {
  const dik = innerHeight > innerWidth, dondu = G.dik !== null && dik !== G.dik;
  G.dik = dik;
  C.anBitir(); boyut();
  if (G.S) { seritSigdir(); siparis(true); gosterge(); if (G.durum === 'oyun') ipucu(); }
  if (G.durum === 'pencere') pencere($('sonVeil').classList.contains('gecti'));      // dilimler yeni boya göre
  if (dondu && G.durum === 'sonuc') duraklat();                      // sıradaki bölüme geçerken ekran döndü
});
G.dik = innerHeight > innerWidth;
const tik = (id, is) => $(id).addEventListener('click', (e) => { Ses.init(); if (e.detail) e.currentTarget.blur(); is(); });
tik('bOyna', () => basla(G.secili));
tik('bDur', duraklat);
tik('bDevam', devam);
tik('bBastan', () => basla(G.B.ad));
tik('bTekrar', () => basla(G.B.ad));
tik('bCik', menuye);
tik('bSonEv', menuye);
tik('bGeri', geriAl);
EduKit.onHidden(() => { birikenYaz(); duraklat(); });
boyut(); menuCiz(); loadStats();
requestAnimationFrame((ts) => { G.sonTs = ts; dongu(ts); });
