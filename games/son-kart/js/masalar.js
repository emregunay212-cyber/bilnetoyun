/* ============================================
   SON KART — Masalar (SAF): 10 tek kişilik masa, öğretici dizilişi, yıldız, kayıt, sözler, eldeki kartların yeri.
   Hem tarayıcı (window.SK_Masalar) hem Node. Rakip huyları bot.js'te, kurallar engine.js'te.
   ============================================ */
(function (root, factory) {
  const Deck = (typeof require !== 'undefined') ? require('./deck.js') : root.SK_Deck;
  const Engine = (typeof require !== 'undefined') ? require('./engine.js') : root.SK_Engine;
  const mod = factory(Deck, Engine);
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  root.SK_Masalar = mod;
})(typeof self !== 'undefined' ? self : this, function (Deck, Engine) {
  'use strict';

  /* ── Adlar ── */
  const MEVSIM = { g: 'ilkbahar', y: 'yaz', r: 'sonbahar', b: 'kış' };
  const MEVSIM_BAS = { g: 'İlkbahar', y: 'Yaz', r: 'Sonbahar', b: 'Kış' };
  const SIRA = ['g', 'y', 'r', 'b'];                                  // mevsim sırası: el, düğmeler ve 1-4 tuşları
  const HAYVAN = { kaplumbaga: 'Kaplumbağa', panda: 'Panda', tavsan: 'Tavşan', rakun: 'Rakun', baykus: 'Baykuş' };
  const OZEL = { skip: 'Atla', rev: 'Yön', d2: '+2', wild: 'Rüzgâr', wd4: 'Rüzgâr +4' };
  const ACIKLAMA = {
    skip: 'Sıradaki oyuncu bu tur bekler.', rev: 'Oyun ters yöne döner.', d2: 'Sıradaki iki kart alır ve bekler.',
    wild: 'Her karta uyar. Yeni mevsimi sen seçersin.', wd4: 'Mevsimi seçersin, sıradaki dört kart alır ve bekler.'
  };
  const RAKAM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];

  /** Kartın adı: "kış 7", "yaz +2", "Rüzgâr" */
  function kartAdi(c) { return Deck.isWild(c) ? OZEL[c.v] : MEVSIM[c.c] + ' ' + (OZEL[c.v] || c.v); }
  const basHarf = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);

  /* ── 10 masa ── hedef: üçüncü yıldız için rakiplerin elinde kalması gereken kart */
  const A = ['skip'], B = ['skip', 'd2'], C = ['skip', 'd2', 'rev'], D = C.concat('wild'), E = D.concat('wd4');
  const MASALAR = [
    { no: 1, rakip: ['kaplumbaga'], el: 4, kart: [], hedef: 0, ogretici: true },
    { no: 2, rakip: ['kaplumbaga'], el: 5, kart: A, yeni: 'skip', hedef: 3 },
    { no: 3, rakip: ['kaplumbaga'], el: 5, kart: B, yeni: 'd2', hedef: 4 },
    { no: 4, rakip: ['kaplumbaga', 'panda'], el: 5, kart: C, yeni: 'rev', hedef: 8 },
    { no: 5, rakip: ['tavsan'], el: 5, kart: D, yeni: 'wild', hedef: 3 },
    { no: 6, rakip: ['tavsan', 'kaplumbaga'], el: 6, kart: E, yeni: 'wd4', hedef: 9 },
    { no: 7, rakip: ['rakun'], el: 6, kart: E, hedef: 4 },
    { no: 8, rakip: ['tavsan', 'kaplumbaga', 'panda'], el: 6, kart: E, hedef: 14 },
    { no: 9, rakip: ['baykus'], el: 7, kart: E, hedef: 4 },
    { no: 10, rakip: ['tavsan', 'rakun'], el: 7, kart: E, hedef: 8 }
  ];
  const SERBEST = [['tavsan'], ['tavsan', 'panda'], ['tavsan', 'panda', 'rakun']];
  /** Masa 1-3'te "SON KART!" için süre yoktur, düğme bekler. */
  const suresiz = no => no >= 1 && no <= 3;
  const rakipte = masa => (masa.rakip.length > 1 ? 'rakiplerde ' : 'rakipte ');
  const hedefSozu = masa => '3. yıldız: ' + rakipte(masa) + masa.hedef + ' kart kalsın';

  /** "Kaplumbağa", "Tavşan ve Panda", "Tavşan, Kaplumbağa ve Panda" */
  function adDizisi(huylar) {
    const a = huylar.map(h => HAYVAN[h]);
    return a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' ve ' + a[a.length - 1];
  }

  /* ── Masa 1: dizili öğretici ── destenin SONU önce çekilir; rakibin hamleleri sabit */
  const DIZI = { ust: 'b5', cocuk: ['b3', 'r3', 'g8', 'y8'], rakip: ['b8', 'g1', 'y1', 'r8', 'b6'], deste: ['r2', 'g4', 'y6', 'b1'] };
  const RAKIP_SIRA = ['b8', 'g1', 'y1', 'r8'];
  const ADIM = [
    { bekle: ['b3'], soz: 'Aynı mevsimi at!' },
    { bekle: ['g8', 'y8'], soz: 'Aynı sayı da olur!' },
    { bekle: 'cek', soz: 'Uyan kart yok. Desteden çek!' },
    { bekle: ['b1'], soz: 'Çektiğin uydu, at!' },
    { bekle: ['g8', 'y8'], soz: 'Aynı sayıyı at!' },
    { bekle: ['r3'], soz: 'Bu da uyuyor, bitir!' }
  ];
  const kisa = c => c.c + c.v;
  function ogreticiKur() {
    let id = 0;
    const K = k => ({ c: k[0], v: k.slice(1), id: id++ });
    const s = {
      pids: ['p0', 'b1'], hands: { p0: DIZI.cocuk.map(K), b1: DIZI.rakip.map(K) }, deck: DIZI.deste.map(K), discard: [K(DIZI.ust)],
      curColor: DIZI.ust[0], dir: 1, turn: 'p0', active: { p0: true, b1: true }, saidUno: { p0: false, b1: false }, winner: null, last: null, lastDrawn: null
    };
    s.last = { by: null, action: 'start', card: s.discard[0], color: s.curColor, drew: 0 };
    return s;
  }
  /** Öğreticide rakibin atacağı kart (sırası sabit) */
  function ogreticiRakip(s) {
    const uyan = Engine.legalMoves(s, 'b1'), el = s.hands.b1;
    for (const k of RAKIP_SIRA) { const c = el.find(x => kisa(x) === k && uyan.indexOf(x.id) >= 0); if (c) return { type: 'play', cardId: c.id }; }
    return uyan.length ? { type: 'play', cardId: uyan[0] } : { type: 'draw' };
  }

  /** Masanın başlangıç durumu */
  function kur(masa) {
    if (masa.ogretici) return ogreticiKur();
    return Engine.deal(['p0'].concat(masa.rakip.map((_, i) => 'b' + (i + 1))), { el: masa.el, kart: masa.kart, garanti: masa.yeni });
  }

  /* ── Yıldız ── üç satır: kazandın, Son Kart'ı hiç unutmadın, rakiplerde şu kadar kart kaldı */
  function yildizlar(masa, durum, unuttu) {
    const kalan = durum.pids.reduce((t, p) => t + (p === 'p0' ? 0 : (durum.hands[p] || []).length), 0);
    const L = [
      { tamam: durum.winner === 'p0', soz: 'Kazandın' },
      { tamam: !unuttu, soz: unuttu ? 'Son Kart demeyi unuttun' : 'Son Kart demeyi unutmadın' },
      { tamam: masa.ogretici || kalan >= masa.hedef, soz: masa.ogretici ? 'Kuralları öğrendin' : basHarf(rakipte(masa)) + kalan + ' kart kaldı (hedef ' + masa.hedef + ')' }
    ];
    return { liste: L, yildiz: L[0].tamam ? L.filter(x => x.tamam).length : 0, kalan };
  }
  const puan = yildiz => 150 + 50 * yildiz;

  /* ── Yarım kalan masa ── kart yerine kimliği yazılır; okurken kartların tamamı ve sayısı denetlenir, uymuyorsa yok sayılır */
  const YUZ = Deck.buildDeck();
  const masaKarti = m => YUZ.filter(c => /^\d$/.test(c.v) || m.kart.indexOf(c.v) >= 0).map(c => c.id);
  function yarimYaz(no, s, unuttu) {
    const id = a => a.map(c => c.id);
    return { no, el: s.pids.map(p => id(s.hands[p])), d: id(s.deck), a: id(s.discard), r: s.curColor, y: s.dir, s: s.pids.indexOf(s.turn), u: unuttu ? 1 : 0 };
  }
  function yarimAc(k) {
    const m = k && MASALAR.find(x => x.no === k.no);
    if (!m || m.ogretici || !Array.isArray(k.el) || k.el.length !== m.rakip.length + 1 || !Array.isArray(k.d) || !Array.isArray(k.a) || !k.a.length) return null;
    if (!k.el.every(e => Array.isArray(e) && e.length) || SIRA.indexOf(k.r) < 0 || !k.el[k.s]) return null;
    if ([].concat(k.d, k.a, ...k.el).sort((x, y) => x - y).join() !== masaKarti(m).join()) return null;
    const pids = ['p0'].concat(m.rakip.map((_, i) => 'b' + (i + 1))), al = L => L.map(i => YUZ[i]), hands = {}, active = {}, saidUno = {};
    pids.forEach((p, i) => { hands[p] = al(k.el[i]); active[p] = true; saidUno[p] = false; });
    const discard = al(k.a), ust = discard[discard.length - 1];
    if (!Deck.isWild(ust) && ust.c !== k.r) return null;
    return { pids, hands, deck: al(k.d), discard, curColor: k.r, dir: k.y === -1 ? -1 : 1, turn: pids[k.s], active, saidUno, winner: null, last: { by: null, action: 'start', card: ust, color: k.r, drew: 0 }, lastDrawn: null };
  }

  /* ── Kayıt: sonkart_stats ── bozuksa boş sayılır */
  function kayitOku(ham) {
    let k = null;
    try { k = typeof ham === 'string' ? JSON.parse(ham) : ham; } catch (e) { k = null; }
    if (!k || typeof k !== 'object' || Array.isArray(k)) k = {};
    const S = { v: 1, masa: {}, kayip: {}, gordu: [], kazan: 0, oyna: 0 };
    const tam = (v, en) => (Number.isInteger(v) && v > 0 ? Math.min(v, en) : 0);
    MASALAR.forEach(m => {
      const y = tam(k.masa && k.masa[m.no], 3), q = tam(k.kayip && k.kayip[m.no], 99);
      if (y) S.masa[m.no] = y;
      if (q) S.kayip[m.no] = q;
    });
    if (Array.isArray(k.gordu)) S.gordu = Object.keys(OZEL).filter(v => k.gordu.indexOf(v) >= 0);
    S.kazan = tam(k.kazan, 1e6); S.oyna = tam(k.oyna, 1e6);
    if (yarimAc(k.yarim) && acik(S, k.yarim.no)) S.yarim = k.yarim;
    return S;
  }
  const acik = (S, no) => no === 1 || !!S.masa[no] || !!S.masa[no - 1];
  /** Sıradaki masa: geçilmemiş ilk masa; hepsi geçildiyse son masa */
  function sirada(S) { const m = MASALAR.find(x => !S.masa[x.no]); return m ? m.no : MASALAR.length; }
  const sabir = (S, no) => Math.min(3, S.kayip[no] || 0);
  function kazandi(S, no, yildiz) { delete S.yarim; S.oyna++; S.kazan++; S.masa[no] = Math.max(S.masa[no] || 0, yildiz); delete S.kayip[no]; return S; }
  function kaybetti(S, no) { delete S.yarim; S.oyna++; S.kayip[no] = (S.kayip[no] || 0) + 1; return S; }

  /* ── Sözler ── hazır kalıplar; hiçbir ada ek üretilmez. ben: hamleyi yapan çocuk mu, kurban: sırası geçen oyuncu */
  function olaySozu(last, ad, ben, kurbanAd, kurbanBen, ikiKisi) {
    if (!last) return '';
    const kim = ben ? '' : ad + ' ', c = last.card;
    if (last.action === 'start') return 'Ortada ' + kartAdi(c) + ' var';
    if (last.action === 'draw') return ben ? 'Bir kart çektin' : ad + ' bir kart çekti';
    if (last.action === 'pass') return ben ? 'Sıranı geçtin' : ad + ' sırasını geçti';
    if (last.drew === -2) return ben ? 'Unuttun: iki kart aldın' : ad + ' Son Kart demeyi unuttu, iki kart çekti!';
    const adi = kartAdi(c);
    const at = ben ? basHarf(adi) + ' attın' : kim + adi + ' attı';
    if (c.v === 'wild') return ben ? 'Mevsimi değiştirdin: ' + MEVSIM[last.color] : ad + ' mevsimi değiştirdi: ' + MEVSIM[last.color];
    if (c.v === 'rev') return ikiKisi ? at + (ben ? ': sıra yine sende' : ': sıra yine onda') : at + ': sıra ters döndü';
    if (c.v === 'skip') return kurbanBen ? at + ': sıran geçti' : at + '. ' + kurbanAd + ' bu tur bekler';
    if (c.v === 'd2' || c.v === 'wd4') {
      const n = c.v === 'd2' ? 'iki' : 'dört', yeni = c.v === 'wd4' ? '. Şimdi ' + MEVSIM[last.color] : '';
      return (kurbanBen ? at + ': ' + n + ' kart aldın, sıran geçti' : at + '. ' + kurbanAd + ' ' + n + ' kart aldı, sırası geçti') + yeni;
    }
    return at;
  }
  /** Uymayan karta basınca nedeni: "Ortada kış 5 var: kış ya da 5 at." */
  function uymazSozu(ust, renk) {
    if (Deck.isWild(ust)) return 'Şimdi mevsim ' + MEVSIM[renk] + ': ' + MEVSIM[renk] + ' at.';
    const d = OZEL[ust.v] || ust.v;
    return 'Ortada ' + kartAdi(ust) + ' var: ' + MEVSIM[ust.c] + ' ya da ' + d + ' at.';
  }

  /* ── El ── */
  const DEGER = v => { const i = '0123456789'.indexOf(v); return i >= 0 && v.length === 1 ? i : 10 + ['skip', 'rev', 'd2', 'wild', 'wd4'].indexOf(v); };
  /** Sıralı el: mevsim, sonra sayı; Rüzgâr sonda */
  function sirala(el) {
    const m = c => (Deck.isWild(c) ? 9 : SIRA.indexOf(c.c));
    return el.slice().sort((a, b) => m(a) - m(b) || DEGER(a.v) - DEGER(b.v) || a.id - b.id);
  }
  /* Eldeki kartların yeri. kartlar: [{uyan}] sıralı; gen: el alanının eni; kg: kart eni (boy kg*1.4).
     Döner: { sira, adim, yer: [{x, s}] } x: sol kenar, s: sıra (0 arkadaki). Her uyan kartın görünen şeridi ≥ 44 px, ötekilerin ≥ 22 px.
     Sıra sayısı en az olandır; yer kalırsa şeritler eşit oranda açılır (en çok kart eni + 6). Kaydırma yoktur. */
  function elDuzeni(kartlar, gen, kg) {
    const n = kartlar.length;
    if (!n) return { sira: 0, adim: 0, yer: [] };
    for (const [U, D_] of [[44, 22], [38, 16], [30, 12], [22, 8], [14, 6]]) for (let R = 1; R <= 3; R++) {
      const serit = i => (kartlar[i].uyan ? U : D_), top = kartlar.reduce((t, _, i) => t + serit(i), 0), sig = gen - kg;
      const L = [[]];
      let g = 0;                                                      // dengeli böl: her sıra toplamın 1/R'si dolunca biter
      for (let i = 0; i < n; i++) {
        const son = L[L.length - 1];
        if (son.length && L.length < R && g + serit(i) / 2 > top / R) { L.push([]); g = 0; }
        L[L.length - 1].push(i); g += serit(i);
      }
      if (!L.every(l => l.slice(0, -1).reduce((t, i) => t + serit(i), 0) <= sig)) continue;
      const yer = [];
      L.forEach((l, s) => {
        const ic = l.slice(0, -1), dar = ic.reduce((t, i) => t + serit(i), 0), ac = ic.length * (kg + 6), k = ac > dar ? Math.min(1, (sig - dar) / (ac - dar)) : 0;
        const gs = ic.map(i => serit(i) + (kg + 6 - serit(i)) * k), W = gs.reduce((a, z) => a + z, 0) + kg;
        let x = (gen - W) / 2;
        l.forEach((i, j) => { yer[i] = { x: Math.round(x * 10) / 10, s }; x += gs[j] || 0; });
      });
      return { sira: L.length, adim: Math.max(44, Math.round(kg * 1.4 * 0.52)), yer, U, D: D_ };
    }
    const a = (gen - kg) / Math.max(1, n - 1);                        // 40+ kart: hepsi tek sırada, eşit aralık
    return { sira: 1, adim: 44, yer: kartlar.map((_, i) => ({ x: Math.round(i * a * 10) / 10, s: 0 })), U: a, D: a };
  }

  return {
    MEVSIM, MEVSIM_BAS, SIRA, HAYVAN, OZEL, ACIKLAMA, RAKAM, kartAdi, basHarf, MASALAR, SERBEST, suresiz, hedefSozu, adDizisi,
    DIZI, ADIM, ogreticiKur, ogreticiRakip, kisa, kur, yildizlar, puan, yarimYaz, yarimAc, kayitOku, acik, sirada, sabir, kazandi, kaybetti,
    olaySozu, uymazSozu, sirala, elDuzeni
  };
});
