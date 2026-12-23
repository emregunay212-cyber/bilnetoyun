/* Matematik Kafe kuralları (DOM yok; Node'da da çalışır: tests/matematik-kafe-motor.mjs).
   kur(gün, tohum) günün fiyat panosunu ve siparişlerini üretir; aynı tohum hep aynı günü verir.
   Sipariş: { tur, giris: 'tus'|'para'|'say', kalem: [{u, n, ind}], ek, yazi, a: yanıt, adim: [{ad, islem, sonuc}], sure, imza }
   Günün G.ornek'i (çözümlü örnek) ilk siparişin yanıtını asla söylemez.
   Bütün yanıtlar tam sayı ve 0'dan büyüktür; fişin son adımı yanıtın kendisidir. */
/* global module, require */
(function (kok, kur) { if (typeof module === 'object' && module.exports) module.exports = kur(require('./gunler.js')); else kok.KafeMotor = kur(kok.KafeGunler); })(this, function (V) {
  'use strict';
  const { URUN, MALZEME, KISA, TARIF, BOLUM, GUN } = V;
  const PARA = [1, 5, 10, 20, 50, 100], EK_SINIRI = 2, SAY_SINIRI = 12;

  function rastgele(t) {                               // mulberry32
    return () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  const sec = (r, D) => D[Math.floor(r() * D.length)];
  function karistir(r, D) { D = D.slice(); for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } return D; }

  /* ── Fiyat panosu ── */
  const BOLEN = { 50: 2, 10: 10, 20: 5, 25: 4 };
  function panoKur(r, no) {
    const P = GUN[no].pano, bolum = Math.floor(no / 4) + 1, ind = P.ind || [];
    let ad = karistir(r, Object.keys(URUN).filter((u) => URUN[u].bolum <= bolum && u !== P.ilk)).slice(0, P.n - (P.ilk ? 1 : 0));
    // bölümün yeni ürünü o bölümde panoda mutlaka görünsün
    const yeni = Object.keys(URUN).filter((u) => URUN[u].bolum === bolum && bolum > 1);
    for (const y of yeni) if (!ad.includes(y)) ad[ad.findIndex((u) => !yeni.includes(u))] = y;
    if (P.ilk) ad.push(P.ilk);
    ad.sort((a, b) => URUN[a].pahalilik - URUN[b].pahalilik);
    const oranlar = karistir(r, ind.concat(Array(P.n - ind.length).fill(0))), dolu = new Set();
    // indirimli ürünün fiyatı tam bölünmeli: seçeneği az olan önce yazılır
    const L = ad.map((u, i) => ({ u, o: oranlar[i] })).sort((a, b) => (BOLEN[b.o] || 1) - (BOLEN[a.o] || 1)).map(({ u, o }) => {
      const adim = o ? BOLEN[o] : 1, hedef = P.lo + (P.hi - P.lo) * (0.72 * URUN[u].pahalilik + 0.28 * r());
      let en = 0;
      for (let f = Math.ceil(P.lo / adim) * adim; f <= P.hi; f += adim) if (!dolu.has(f) && (!en || Math.abs(f - hedef) < Math.abs(en - hedef))) en = f;
      dolu.add(en);
      return { u, f: en, ind: o };
    });
    for (const k of P.kolay || []) {                   // ilk sipariş için yuvarlak fiyatlar: en yakın fiyatlı ürüne verilir
      if (L.some((x) => x.f === k)) continue;
      const aday = L.filter((x) => !P.kolay.includes(x.f) && (!x.ind || k % BOLEN[x.ind] === 0)).sort((a, b) => Math.abs(a.f - k) - Math.abs(b.f - k))[0];
      if (aday) aday.f = k;
    }
    if (P.ilk) {
      const a = L.find((x) => x.u === P.ilk), b = L.find((x) => x.f === P.kolay[0]);
      if (a !== b && b) [a.f, b.f] = [b.f, a.f];
    }
    return karistir(r, L);
  }

  /* ── Sipariş üreticileri: panodan çıkabilecek bütün adayları listeler ── */
  const adet = (n, u) => `${n} ${URUN[u].ad}`;
  const kat = (n, p) => ({ ad: adet(n, p.u), islem: `${n} × ${p.f}`, sonuc: n * p.f });
  const bas = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  const TUR = {
    tek: (P) => P.map((p) => ({ kalem: [{ u: p.u, n: 1 }], yazi: 'Kaç TL?', a: p.f, adim: [{ ad: adet(1, p.u), islem: null, sonuc: p.f }], sure: 12, kolay: p.u === 'simit' })),
    kat: (P, o) => P.flatMap((p) => o.n.map((n) => ({ kalem: [{ u: p.u, n }], yazi: 'Hepsi kaç TL?', a: n * p.f, adim: [kat(n, p)], sure: 14, kolay: p.f === 10 || p.f === 5 }))),
    topla: (P) => P.flatMap((p, i) => P.slice(i + 1).map((q) => ({ kalem: [{ u: p.u, n: 1 }, { u: q.u, n: 1 }], yazi: 'Toplam kaç TL?', a: p.f + q.f, adim: [{ ad: 'Toplam', islem: `${p.f} + ${q.f}`, sonuc: p.f + q.f }], sure: 16, kolay: p.f % 10 === 0 && q.f % 10 === 0 }))),
    karma: (P, o) => P.flatMap((p) => P.filter((q) => q !== p).flatMap((q) => o.a.flatMap((n) => o.b.map((m) => {
      const A = n * p.f, B = m * q.f;
      return { kalem: [{ u: p.u, n }, { u: q.u, n: m }], yazi: 'Toplam kaç TL?', a: A + B, adim: [kat(n, p), ...(m > 1 ? [kat(m, q)] : []), { ad: 'Toplam', islem: `${A} + ${B}`, sonuc: A + B }], sure: m > 1 ? 28 : 22, kolay: p.f % 5 === 0 && q.f % 5 === 0 && A + B <= 60 };
    })))),
    okul: (P, o) => TUR.karma(P, o).filter((s) => s.kalem.every((k) => { const f = P.find((p) => p.u === k.u).f; return k.n === 10 || f % 5 === 0 || (k.n === 5 && f % 2 === 0) || (k.n === 20 && f <= 12); })).map((s) => ({ ...s, yazi: 'Okul için! Toplam kaç TL?', sure: 32, kolay: s.kalem.every((k) => P.find((p) => p.u === k.u).f % 5 === 0) && s.a <= 200 })),
    ust: (P, o) => o.bicim.flatMap((b) => TUR[b](P, { n: [2, 3, 4] })).filter((s) => s.a < o.para && s.a > { 20: 4, 50: 20, 100: 50 }[o.para]).map((s) => ({
      ...s, giris: 'para', ek: { para: o.para }, yazi: `${o.para} TL verdim. Para üstü?`, a: o.para - s.a,
      adim: [...s.adim.filter((x) => x.islem), { ad: 'Para üstü', islem: `${o.para} − ${s.a}`, sonuc: o.para - s.a }], sure: s.adim[0].islem ? 26 : 20, kolay: s.a % 10 === 0,
    })),
    ind: (P, o) => {
      const T = P.filter((p) => p.ind && (!o.oran || p.ind === o.oran)), D = P.filter((p) => !p.ind), L = [];
      const ekle = (p, n, q) => {
        const t = n * p.f, b = BOLEN[p.ind];
        if (t % b) return;
        const i = t / b, k = t - i, adim = n > 1 ? [kat(n, p)] : [];
        if (p.ind === 50) adim.push({ ad: 'Yarısı', islem: `${t} ÷ 2`, sonuc: k });
        else adim.push({ ad: `%${p.ind}`, islem: `${t} ÷ ${b}`, sonuc: i }, { ad: 'Kalan', islem: `${t} − ${i}`, sonuc: k });
        if (q) adim.push({ ad: 'Toplam', islem: `${k} + ${q.f}`, sonuc: k + q.f });
        L.push({ kalem: [{ u: p.u, n, ind: p.ind }, ...(q ? [{ u: q.u, n: 1 }] : [])], yazi: q ? 'Toplam kaç TL?' : 'İndirimle kaç TL?', a: k + (q ? q.f : 0), adim, sure: 14 + 6 * adim.length, kolay: t % 20 === 0 && t <= 40 && (!q || q.f % 5 === 0) });
      };
      for (const p of T) for (const b of o.bicim) { if (b === 'tek') ekle(p, 1); else if (b === 'cift') ekle(p, 2); else D.forEach((q) => ekle(p, 1, q)); }
      return L;
    },
    paket: (P, o) => P.flatMap((p) => o.n.flatMap((n) => {
      const t = n * p.f, K = [...new Set([0.1, 0.17, 0.25].map((x) => Math.max(1, Math.round(t * x))).concat(p.f % 5 === 0 ? [5] : []))].filter((k) => k < t * 0.4);
      return K.map((k) => ({ kalem: [{ u: p.u, n }], ek: { paket: t - k }, yazi: 'Paket kaç TL daha ucuz?', a: k, adim: [kat(n, p), { ad: 'Kazanç', islem: `${t} − ${t - k}`, sonuc: k }], sure: 26, kolay: p.f % 10 === 0 && k % 5 === 0 }));
    })),
    kdv: (P, o) => o.bicim.flatMap((b) => TUR[b](P, { n: [2, 3, 4] })).filter((s) => s.a % 10 === 0 && s.a >= 20).map((s) => ({
      ...s, ek: { kdv: 10 }, yazi: '%10 KDV ile kaç TL?', a: s.a + s.a / 10,
      adim: [...s.adim.filter((x) => x.islem), { ad: '%10', islem: `${s.a} ÷ 10`, sonuc: s.a / 10 }, { ad: 'KDV ile', islem: `${s.a} + ${s.a / 10}`, sonuc: s.a + s.a / 10 }], sure: 26, kolay: s.a <= 40,
    })),
    tarif: (P, o, r, G) => Object.keys(G.tarif).flatMap((u) => o.k.flatMap((k) => Object.keys(MALZEME).map((m) => {
      const { kisi, olcu } = G.tarif[u], n = olcu[m], a = n * k, hedef = kisi * k;
      return { kalem: [{ u, n: 1 }], giris: 'say', ek: { malzeme: m, kisi, hedef }, yazi: `${hedef} kişilik ${URUN[u].ad}. Kaç ${MALZEME[m]}?`, a: a > SAY_SINIRI ? 0 : a,
        adim: k === 0.5 ? [{ ad: 'Yarısı', islem: `${n} ÷ 2`, sonuc: a }] : k === 2 ? [{ ad: 'İki katı', islem: `${n} × 2`, sonuc: a }] : [{ ad: 'Kaç kat', islem: `${hedef} ÷ ${kisi}`, sonuc: k }, { ad: bas(KISA[m]), islem: `${n} × ${k}`, sonuc: a }],
        sure: 20, kolay: a <= 6 && n > 1 };
    }))),
  };

  /** Günün tarifleri: her ürünün tarifi gün boyu aynıdır; malzeme sayıları birbirinden farklıdır (yanlış satır okununca sonuç da farklı çıksın). */
  function tarifKur(r, no) {
    const K = GUN[no].sip.filter(([t]) => t === 'tarif').flatMap(([, o]) => o.k), T = {};
    if (!K.length) return T;
    const yarim = K.includes(0.5), enCok = Math.max(...K);
    for (const u of TARIF) {
      const n = karistir(r, yarim ? [2, 4, 6] : [1, 2, 3, 4]);
      T[u] = { kisi: yarim ? sec(r, [4, 6]) : enCok >= 5 ? 2 : sec(r, [2, 3]), olcu: { yumurta: n[0], un: n[1], seker: n[2] } };
    }
    return T;
  }

  function imza(s) { return [s.kalem.map((k) => `${k.n}${k.u}${k.ind || ''}`).sort().join('+'), s.giris, JSON.stringify(s.ek || {})].join('|'); }
  /** Panodan bu türde, daha önce sorulmamış bir sipariş çıkarır (yoksa null). */
  function uret(G, tur, ayar, kolay) {
    const P = ['ind', 'tarif'].includes(tur) ? G.pano : G.pano.filter((p) => !p.ind);
    let L = TUR[tur](P, ayar || {}, G.r, G).map((s) => ({ giris: 'tus', ek: null, ...s, tur, ayar })).filter((s) => Number.isInteger(s.a) && s.a > 0 && s.a < 1000);
    L = L.filter((s) => !G.sorulan.has(imza(s)));
    if (kolay && L.some((s) => s.kolay)) L = L.filter((s) => s.kolay);
    else if (G.son) { const baska = L.filter((s) => s.kalem.every((k) => !G.son.includes(k.u))), yari = L.filter((s) => s.kalem[0].u !== G.son[0]); L = baska.length ? baska : yari.length ? yari : L; }
    if (!L.length) return null;
    // önce ürünü, sonra o ürünün siparişlerinden birini seç: çok adayı olan ürün hep çıkmasın
    const u = sec(G.r, [...new Set(L.map((s) => s.kalem[0].u))]), s = sec(G.r, L.filter((x) => x.kalem[0].u === u));
    s.imza = imza(s); G.sorulan.add(s.imza); G.son = s.kalem.map((k) => k.u);
    return s;
  }
  function kur(no, tohum) {
    for (let d = 0; d < 60; d++) {
      const r = rastgele((tohum | 0) + d * 7919 + no * 104729), G = { no, bolum: Math.floor(no / 4), gun: no % 4, r, pano: panoKur(r, no), tarif: tarifKur(r, no), sorulan: new Set(), son: null, ek: 0, siparis: [] };
      for (const [i, [tur, ayar]] of GUN[no].sip.entries()) { const s = uret(G, tur, ayar, i === 0); if (!s) break; G.siparis.push(s); }
      if (G.siparis.length < GUN[no].sip.length || !(G.siparis[0].kolay || d > 40)) continue;   // yeni konu kolay sayıyla başlasın
      const { ornek, yedek } = GUN[no];                                                         // örnek yanıtı söylemesin: iki örneğin sonucu ayrıdır, biri hep uyar
      G.ornek = ornek && ornek[ornek.length - 1][2] === G.siparis[0].a ? yedek : ornek || null;
      return G;
    }
    throw new Error(`gün kurulamadı: ${no}, tohum ${tohum}`);
  }
  /** Çözülemeyen siparişin yerine günün sonuna aynı türden yeni sayılı bir tane (en çok 2). */
  function ekle(G, s) {
    if (G.ek >= EK_SINIRI) return null;
    const O = s.ayar || {}, GENIS = { ust: ['tek', 'kat', 'topla'], ind: ['tek', 'cift'], kdv: ['tek', 'kat', 'topla'] };
    const y = uret(G, s.tur, O) || uret(G, s.tur, { ...O, n: [2, 3, 4], bicim: O.bicim && [...O.bicim, ...(GENIS[s.tur] || [])] });
    if (y) { G.ek++; y.ek_mi = true; G.siparis.push(y); }
    return y;
  }

  const yildiz = (yanlis) => (yanlis <= 1 ? 3 : yanlis <= 3 ? 2 : 1);
  const kalp = (gecen, s) => (gecen <= s.sure ? 3 : gecen <= s.sure * 2 ? 2 : 1);
  const puan = (deneme, k) => (deneme === 0 ? 50 + k * 10 : deneme === 1 ? 25 + k * 10 : 0);
  const bahsis = (deneme, k) => (deneme < 2 ? k * 10 : 0);
  const toplam = (tabak) => PARA.reduce((t, p) => t + p * (tabak[p] || 0), 0);
  function enAz(t) { const T = {}; for (const p of PARA.slice().reverse()) { T[p] = Math.floor(t / p); t -= T[p] * p; } return T; }
  const adimYaz = (x, gizli) => (x.islem ? `${x.ad} = ${x.islem} = ${gizli ? '?' : x.sonuc}` : `${x.ad} = ${gizli ? '?' : x.sonuc} TL`);
  /** İlk yanlışta fişe yazılan ipucu: ilk adım çözülü, sıradaki adım soru işaretli. */
  function ipucu(s) {
    if (s.tur === 'tek') return ['Panoda ' + URUN[s.kalem[0].u].ad + ' satırına bak.'];
    return s.adim.length === 1 ? [adimYaz(s.adim[0], true)] : [adimYaz(s.adim[0]), adimYaz(s.adim[1], true)];
  }
  const cozum = (s) => s.adim.map((x) => adimYaz(x));

  /* ── Kayıt: hangi günler açık (eski dört zorluğun rekoru da kapı açar) ── */
  function kayitOku(ham) {
    const S = { plays: 0, served: 0, lost: 0, bestTip: 0, best: { 1: 0, 2: 0, 3: 0, 4: 0 }, ...(ham || {}) };
    S.best = { 1: 0, 2: 0, 3: 0, 4: 0, ...(S.best || {}) };
    if (!S.gun || typeof S.gun !== 'object') { S.gun = {}; S.eski = [1, 2, 3, 4].filter((t) => S.best[t] > 0).reduce((m, t) => Math.max(m, [0, 1, 2, 4, 5][t]), 0); }
    return S;
  }
  const anahtar = (no) => `${Math.floor(no / 4) + 1}-${no % 4 + 1}`;
  const acik = (S, no) => no === 0 || no < (S.eski || 0) * 4 || !!S.gun[anahtar(no - 1)] || !!S.gun[anahtar(no)];
  function siradaki(S) { for (let i = 0; i < GUN.length; i++) if (acik(S, i) && !S.gun[anahtar(i)]) return i; return GUN.length - 1; }
  const susler = (S) => BOLUM.map((b, i) => [0, 1, 2, 3].every((g) => S.gun[`${i + 1}-${g + 1}`]));

  return { PARA, EK_SINIRI, SAY_SINIRI, URUN, MALZEME, KISA, BOLUM, GUN, rastgele, kur, ekle, yildiz, kalp, puan, bahsis, toplam, enAz, ipucu, cozum, adimYaz, kayitOku, anahtar, acik, siradaki, susler };
});
