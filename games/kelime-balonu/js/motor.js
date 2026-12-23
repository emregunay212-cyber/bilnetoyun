/* ============================================
   Kelime Balonu — kurallar (DOM yok, tohumlu rastgele; tests/kelime-balonu-motor.mjs dener)
   --------------------------------------------
   Birim: köpük çapı = 1. Tahta w sütun, atış (w/2, boy) noktasından çıkar. Atış = ışın-çember kesişimi; önizleme ile atış AYNI işlevdir.
   Tahta KURULARAK yapılır (dene-yanıl değil): önce hepsi çeldirici, sonra kelimenin harfleri sırayla, o anda düz atışla erişilen bir hücreye konur.
   Köpük: { id, c, r, h } — c sütun, r satır, h harf. Olaylar dizi olarak döner; çizim onları sonradan oynatır, kural hiç beklemez.
   ============================================ */
/* global module, require */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(require('./kelimeler.js')); else kok.KBMotor = kur(kok.KBKelimeler); })(typeof self !== 'undefined' ? self : this, function (B) {
  'use strict';
  const CARP = 0.72, DUVAR = 0.24, SEKME = 2, EN = 3;                 // çarpışma uzaklığı, duvar payı, en çok sekme, "erişilir" sayılan en dar pencere (derece)
  const SATIR = 0.866, BEKLE = 10;                                    // satır aralığı; bu kadar saniye hareketsizlikten sonra ipucu
  const TUZAK = { a: 'eu', b: 'dp', c: 'ks', d: 'bt', e: 'ia', f: 'v', g: 'jk', h: 'n', i: 'ey', j: 'gc', k: 'cg', l: 'r', m: 'n', n: 'm', o: 'ua', p: 'bq', q: 'k', r: 'l', s: 'zc', t: 'd', u: 'oa', v: 'wf', w: 'vu', x: 'sz', y: 'ij', z: 's' };
  const HARF = 'abcdefghijklmnoprstuvwyz';
  const PUAN = { kelime: 40, hatasiz: 10, ucan: 2, ucanEn: 10 };

  function rastgele(tohum) {                                          // mulberry32
    let a = tohum >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const sec = (R, n) => Math.floor(R() * n);
  const kar = (R, L) => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = sec(R, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const yer = (b) => ({ x: b.c + 0.5 + (b.r % 2 ? 0.5 : 0), y: 0.5 + b.r * SATIR });

  /** Atış: a radyan (0 sağ, π/2 yukarı). → { hedef: köpük | null, sekme, noktalar: [[x, y], …] } */
  function atis(T, a, sek) {
    const enSek = sek === undefined ? SEKME : sek, N = [[T.w / 2, T.boy]];
    let x = T.w / 2, y = T.boy, vx = Math.cos(a); const vy = -Math.sin(a);
    for (let s = 0; s <= enSek; s++) {
      const td = vx > 1e-9 ? (T.w - DUVAR - x) / vx : vx < -1e-9 ? (DUVAR - x) / vx : 1e9, tt = (y - 0.2) / -vy;
      let en = Math.min(td, tt), h = null;
      for (const b of T.b) {
        const q = yer(b), dx = q.x - x, dy = q.y - y, m = dx * vx + dy * vy;
        if (m <= 0) continue;
        const d2 = dx * dx + dy * dy - m * m;
        if (d2 >= CARP * CARP) continue;
        const t = m - Math.sqrt(CARP * CARP - d2);
        if (t < en) { en = t; h = b; }
      }
      N.push([x + vx * en, y + vy * en]);
      if (h) return { hedef: h, sekme: s, noktalar: N };
      if (tt <= td) return { hedef: null, sekme: s, noktalar: N };
      x += vx * td; y += vy * td; vx = -vx;
    }
    return { hedef: null, sekme: enSek, noktalar: N };
  }
  const ACI = []; for (let d = 8; d <= 172; d += 1) ACI.push(d * Math.PI / 180);
  /** köpük → kaç derecelik düz pencereden görülüyor */
  function erisim(T, sek) { const m = new Map(); for (const a of ACI) { const h = atis(T, a, sek || 0).hedef; if (h) m.set(h, (m.get(h) || 0) + 1); } return m; }

  /** Köpüğe giden yol: önce düz (pencerenin ortası), yoksa sekerek. Yol yoksa null. → { aci, hedef, sekme, noktalar } */
  function yol(T, b) {
    const q = yer(b), dogru = Math.atan2(T.boy - q.y, q.x - T.w / 2), r = atis(T, dogru, 0);
    if (r.hedef === b) return Object.assign(r, { aci: dogru });
    for (const [sek, adim] of [[0, 0.5], [SEKME, 0.5]]) {
      let en = null, bas = null, son = null;
      const kapa = () => { if (bas !== null && (!en || son - bas > en[1] - en[0])) en = [bas, son]; bas = null; };
      for (let d = 6; d <= 174; d += adim) { if (atis(T, d * Math.PI / 180, sek).hedef === b) { if (bas === null) bas = d; son = d; } else kapa(); }
      kapa();
      if (en) { const a = (en[0] + en[1]) / 2 * Math.PI / 180, k = atis(T, a, sek); if (k.hedef === b) return Object.assign(k, { aci: a }); const a2 = en[0] * Math.PI / 180; return Object.assign(atis(T, a2, sek), { aci: a2 }); }
    }
    return null;
  }
  const komsu = (L, b) => { const p = yer(b); return L.filter((q) => { const r = yer(q), d = (p.x - r.x) ** 2 + (p.y - r.y) ** 2; return d > 0.1 && d < 1.2; }); };

  /** b'yi patlatır (kelimede art arda ikizse yanındaki aynı harfi de). kalan: dolacak yuvalar [{ i, h }] sırayla. → { patlayan, ucan, kalan } */
  function patlat(T, b, kalan) {
    const P = [b];
    T.b = T.b.filter((x) => x !== b);
    if (kalan[1] && kalan[1].h === kalan[0].h && kalan[1].i === kalan[0].i + 1) { const q = komsu(T.b, b).find((x) => x.h === b.h); if (q) { P.push(q); T.b = T.b.filter((x) => x !== q); } }
    const son = kalan.slice(P.length), S = new Set(T.b.filter((x) => x.r === 0)), Y = [...S];
    while (Y.length) for (const q of komsu(T.b, Y.pop())) if (!S.has(q)) { S.add(q); Y.push(q); }
    const U = T.b.filter((x) => !S.has(x) && !son.some((k) => k.h === x.h));   // kelimede daha lazım olan harf kopmaz, yerinde süzülür
    T.b = T.b.filter((x) => !U.includes(x));
    return { patlayan: P, ucan: U, kalan: son };
  }
  /** adet hücre: üst satırdan başlar; yarım kalan satırın yerleri rastgele */
  function yuvalar(R, adet, w) {
    const L = [];
    for (let r = 0; L.length < adet; r++) {
      let s = [];
      for (let c = 0; c < (r % 2 ? w - 1 : w); c++) s.push({ c, r });
      if (L.length + s.length > adet) s = kar(R, s).slice(0, adet - L.length);
      L.push(...s);
    }
    return L;
  }
  let sayac = 0;
  const celdir = (R, g, i, tz) => { let q = tz[i % 9]; if (i >= 9 || !q) do q = HARF[sec(R, HARF.length)]; while (g.includes(q)); return q; };
  const tuzaklar = (R, g) => kar(R, [...new Set(g)].reduce((a, h) => a.concat((TUZAK[h] || '').split('')), []).filter((h) => !g.includes(h)));

  /** Kelimenin tahtası. yuva: dolacak harfler [{ i, h }] (hazır verilenler yok). → { w, boy, b } ya da null */
  function kurTahta(kelime, yuva, adet, w, boy, R) {
    const g = kelime.split('');
    for (let den = 1; den <= 40; den++) {
      const T = { w, boy, b: yuvalar(R, adet, w).map((y) => ({ id: ++sayac, c: y.c, r: y.r, h: '' })) }, P = { w, boy, b: T.b.slice() };
      let kalan = yuva.slice(), tamam = true;
      while (kalan.length) {
        const h = kalan[0].h, ikiz = !!kalan[1] && kalan[1].h === h && kalan[1].i === kalan[0].i + 1;
        const E = [...erisim(P)].filter((e) => e[1] >= EN && !e[0].h && komsu(T.b, e[0]).every((q) => q.h !== h)).map((e) => e[0]);
        if (!E.length) { tamam = false; break; }
        const b = E[sec(R, E.length)]; b.h = h;
        if (ikiz) {
          const q = komsu(P.b, b).filter((x) => !x.h && komsu(T.b, x).every((z) => z === b || z.h !== h));
          if (!q.length) { tamam = false; break; }
          q[sec(R, q.length)].h = h;
        }
        kalan = patlat(P, b, kalan).kalan;
        if (!P.b.length && kalan.length) { tamam = false; break; }
      }
      if (!tamam) continue;
      const tz = tuzaklar(R, g);
      kar(R, T.b.filter((b) => !b.h)).forEach((b, i) => { b.h = celdir(R, g, i, tz); });
      T.deneme = den;
      return T;
    }
    return null;
  }

  /** Hazır verilen harflerin yerleri: eksik harfte yarısı (3 harflide biri), kendin kurda ilki */
  function hazirlar(kelime, bicim, R) {
    const n = kelime.length;
    if (bicim === 'kendin') return [0];
    if (bicim !== 'eksik') return [];
    return kar(R, [...kelime].map((_, i) => i)).slice(0, n === 3 ? 1 : Math.floor(n / 2)).sort((a, b) => a - b);
  }
  /** Bölümün kelimeleri: yeni öbek karışık, eski öbekten eklenen en sonda (o kelime "hatırla"dır) */
  function kelimeler(b, R) {
    const O = B.OBEK[b.ip], L = [];
    if (b.yeni !== null) for (const en of kar(R, O[b.yeni])) L.push({ en, bicim: b.bicim });
    if (b.eski) {
      const E = kar(R, b.eski[0].reduce((a, i) => a.concat(O[i]), [])).slice(0, b.eski[1]);
      for (const en of E) L.push({ en, bicim: b.yeni === null ? b.bicim : 'hatirla' });
    }
    return L;
  }

  /** Bölüm durumu. alan: { sutun, boy } */
  function basla(no, alan, tohum) {
    const b = typeof no === 'string' ? B.bul(no) : no, R = rastgele(tohum);
    const O = { b, R, w: alan.sutun, boy: alan.boy, L: kelimeler(b, R), k: -1, damla: b.damla, puan: 0, dogru: 0, yanlis: 0, kopuk: 0, kelime: 0, takas: 0, adim: 0, durum: 'oyun', T: null, yuva: [], kalan: [], ipucu: false, bekleme: 0, harfSay: 0 };
    O.H = O.L.reduce((a, x) => a + x.en.length, 0);
    sonraki(O);
    return O;
  }
  /** Sıradaki kelimenin tahtası */
  function sonraki(O) {
    if (O.durum !== 'oyun' && O.durum !== 'ara') return null;
    const K = O.L[++O.k], g = K.en.split(''), hz = hazirlar(K.en, K.bicim, O.R);
    O.kel = { en: K.en, tr: B.TR[K.en], bicim: K.bicim, hata: 0, ucan: 0 };
    O.yuva = g.map((h, i) => ({ i, h, dolu: hz.includes(i), hazir: hz.includes(i) }));
    O.kalan = O.yuva.filter((y) => !y.dolu).map((y) => ({ i: y.i, h: y.h }));
    O.T = kurTahta(K.en, O.kalan, O.b.adet, O.w, O.boy, O.R);
    O.ipucu = false; O.bekleme = 0; O.gosterilen = false; O.durum = 'oyun';
    return O.kel;
  }
  /** Sıradaki harfe düz yol kalmadıysa öndeki bir çeldiriciyle harf değiştirir. → [köpük, köpük] | null */
  function denetle(O) {
    if (!O.kalan.length) return null;
    const h = O.kalan[0].h, E = erisim(O.T);
    if (O.T.b.some((b) => b.h === h && (E.get(b) || 0) >= EN)) return null;
    const lazim = (b) => O.kalan.some((k) => k.h === b.h), genis = [...E].filter((e) => e[1] >= EN && e[0].h !== h).sort((a, b) => b[1] - a[1]), oncelik = genis.filter((e) => !lazim(e[0]));
    const v = (oncelik.length ? oncelik : genis).slice(0, 3).map((e) => e[0]), q = O.T.b.find((b) => b.h === h);   // öndekilerin hepsi kelimenin harfiyse onlardan biriyle
    if (!v.length) return null;
    const z = v[sec(O.R, v.length)];
    O.takas++;
    if (!q) { z.h = h; return [z]; }                                  // olmaması gerekir; yine de kelime bitirilebilir kalsın
    const e = z.h; z.h = q.h; q.h = e;
    return [z, q];
  }
  const siradaki = (O) => (O.kalan.length ? O.kalan[0].h : null);
  /** İpucunun göstereceği köpük: sıradaki harfin düz yolu en geniş olanı */
  function dogruKopuk(O) {
    const h = siradaki(O); let en = null, k = -1;
    if (!h) return null;
    for (const [b, n] of erisim(O.T)) if (b.h === h && n > k) { en = b; k = n; }
    return en || O.T.b.find((b) => b.h === h) || null;
  }

  /** Köpük vurulur. → olaylar */
  function vur(O, b) {
    const L = [];
    if (O.durum !== 'oyun' || !O.T.b.includes(b)) return L;
    O.bekleme = 0;
    if (b.h !== O.kalan[0].h) {
      O.damla--; O.yanlis++; O.kel.hata++; O.ipucu = true; O.gosterilen = true;
      L.push({ tip: 'yanlis', b, vurulan: b.h, dogru: O.kalan[0].h, yuva: O.kalan[0].i });
      if (O.damla <= 0) { O.durum = 'bitti'; L.push({ tip: 'bitti' }); }
      return L;
    }
    const yuv = O.kalan.slice(0, 2), s = patlat(O.T, b, O.kalan);
    O.kalan = s.kalan; O.ipucu = false; O.gosterilen = false; O.adim++;
    s.patlayan.forEach((p, i) => { O.yuva[yuv[i].i].dolu = true; O.dogru++; O.kopuk++; });
    L.push({ tip: s.patlayan.length > 1 ? 'ikiz' : 'patladi', kopukler: s.patlayan, yuvalar: s.patlayan.map((_, i) => yuv[i].i), harf: b.h });
    if (s.ucan.length) { O.kel.ucan += s.ucan.length; O.kopuk += s.ucan.length; L.push({ tip: 'uctu', kopukler: s.ucan }); }
    if (O.kalan.length) { const t = denetle(O); if (t) L.push({ tip: 'takas', kopukler: t }); return L; }
    const p = PUAN.kelime + (O.kel.hata ? 0 : PUAN.hatasiz) + Math.min(PUAN.ucanEn, O.kel.ucan * PUAN.ucan), kalanlar = O.T.b.slice();
    O.puan += p; O.kelime++; O.kopuk += kalanlar.length; O.T.b = [];
    O.damla = Math.min(O.b.damla, O.damla + 2);
    L.push({ tip: 'kelimeBitti', kelime: O.kel, puan: p, kopukler: kalanlar });
    if (O.k + 1 >= O.L.length) { O.durum = 'gecti'; L.push({ tip: 'bolumBitti', yildiz: yildiz(O) }); } else O.durum = 'ara';
    return L;
  }
  const yildiz = (O) => (O.yanlis <= Math.max(1, Math.round(O.H / 12)) ? 3 : O.yanlis <= Math.max(3, Math.round(O.H / 5)) ? 2 : 1);
  /** Hareketsizlik: BEKLE saniye sonra ipucu halkası. true → halka şimdi çıktı */
  function zaman(O, dt) { if (O.durum !== 'oyun' || O.ipucu) return false; O.bekleme += dt; if (O.bekleme >= BEKLE) { O.ipucu = true; return true; } return false; }

  /** Ekran döndü ya da boyu değişti. Sütun sayısı aynıysa yalnız boy; değiştiyse köpükler aynı harflerle okuma sırasıyla yeniden dizilir */
  function yenidenDiz(O, w, boy) {
    const degisti = w !== O.w;
    O.w = w; O.boy = boy;
    if (!O.T) return null;
    O.T.boy = boy; O.T.w = w;
    if (degisti) {
      const S = O.T.b.slice().sort((a, b) => a.r - b.r || a.c - b.c), Y = yuvalar(O.R, S.length, w).sort((a, b) => a.r - b.r || a.c - b.c);
      S.forEach((b, i) => { b.c = Y[i].c; b.r = Y[i].r; });
    }
    return denetle(O);
  }

  /* ── Kayıt: plays, words, bubbles, best{1..4} eski sürümün alanlarıdır, anlamları değişmez (js/bilnet-meta.js okur) ── */
  function kayit(ham) {
    let k = null;
    try { k = typeof ham === 'string' ? JSON.parse(ham) : ham; } catch (e) { k = null; }
    if (!k || typeof k !== 'object' || Array.isArray(k)) k = {};
    const s = (v) => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0), eb = k.best && typeof k.best === 'object' ? k.best : {}, bl = k.bolum && typeof k.bolum === 'object' ? k.bolum : {};
    const Y = Object.assign({}, k, { plays: s(k.plays), words: s(k.words), bubbles: s(k.bubbles), best: {}, bolum: {}, son: B.bul(k.son) ? k.son : '' });
    for (const t of [1, 2, 3, 4]) Y.best[t] = s(eb[t]);
    for (const b of B.BOLUMLER) if (s(bl[b.no])) Y.bolum[b.no] = Math.min(3, s(bl[b.no]));
    Y.ogrenilen = [...new Set(Array.isArray(k.ogrenilen) ? k.ogrenilen : [])].filter((e) => typeof e === 'string' && Object.hasOwn(B.TR, e));
    return Y;
  }
  /** Her ipin ilk bölümü baştan açık; öbürleri önceki geçilince */
  const acik = (S, no) => { const b = B.bul(no); return !!b && (b.sira === 1 || !!S.bolum[no] || !!S.bolum[b.ip + '-' + (b.sira - 1)]); };
  /** Oyna düğmesinin açacağı bölüm: son oynananın ardından gelen ilk geçilmemiş; hepsi bittiyse ilk yıldızı eksik */
  function siradakiBolum(S) {
    const L = B.BOLUMLER, i0 = Math.max(0, L.findIndex((b) => b.no === S.son)), D = L.slice(i0).concat(L.slice(0, i0));
    const x = D.find((b) => !S.bolum[b.no] && acik(S, b.no)) || L.find((b) => S.bolum[b.no] < 3) || L[0];
    return x.no;
  }

  return { CARP, DUVAR, SEKME, EN, SATIR, BEKLE, rastgele, yer, atis, erisim, yol, komsu, patlat, kurTahta, hazirlar, kelimeler, basla, sonraki, denetle, siradaki, dogruKopuk, vur, yildiz, zaman, yenidenDiz, kayit, acik, siradakiBolum };
});
