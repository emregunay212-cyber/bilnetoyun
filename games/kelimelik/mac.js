/* ============================================
   KELİMELİK — Maç kuralları (ekran ve ağ yok; tests/kelimelik-mac-motor.mjs tarayıcısız sınar)
   Robota karşı, tek başına ve çevrim içi oyun aynı "oda" nesnesini ve aynı işlevleri kullanır.
     oda = { state: WAITING | PLAYING | OVER, pids, names, scores, racks, bag, board: [{ r, c, l, j? }], turn, passes, last, winner, leftBy }
   Çevrim içi odada bu alanların adı ve anlamı DEĞİŞMEZ (eski sürümü açık çocukla aynı odada oynanır). Sonradan eklenenleri eski
   sürüm görmezden gelir:
     board[].j   1: bu taş jokerdi, puanı 0 (l gerçek harftir)
     koptu/{kim} bağlantısı koptuğu an (sunucu saati); yanında leftBy de yazılır ki eski sürüm "ayrıldı" desin. Dönünce ikisi silinir
     cikti/{kim} 1: bilerek çıktı, dönmeyecek. leftBy tek yerdir, ötekinin kopması onu ezebilir; bu alan ezilmez, dönen de silmez
     hizli       1: Hızlı Eşleş'in açtığı oda (net.js komsuyaBak)
     bitis       'tas' bir taraf taşını bitirdi · 'pas' dört pas · 'koptu' kopan geri dönmedi
   Odayı değiştiren işlevler yeni odayı döner; hamle artık geçerli değilse undefined (işlem böylece yazmadan biter).
   ============================================ */
const KelimelikMac = (() => {
  const E = KelimelikEngine;
  const KOPMA_MS = 30000, EL = 7, TAS = 100;

  /** Veritabanı boş diziyi saklamaz, seyrek diziyi nesneye çevirir */
  const dizi = (v) => (Array.isArray(v) ? v.slice() : v && typeof v === 'object' ? Object.values(v) : []);
  const TASLAR = new Set(Object.keys(E.VALUES)), tasMi = (l) => TASLAR.has(l);
  const kareMi = (n) => Number.isInteger(n) && n >= 0 && n < E.SIZE;
  const puanMi = (n) => Number.isFinite(n) && n >= 0 && n < 100000;
  const rakip = (oda, ben) => dizi(oda.pids).find(p => p !== ben);
  const puani = (oda, kim) => { const n = (oda.scores || {})[kim]; return puanMi(n) ? n : 0; };
  const koptuMu = (oda, kim) => typeof (oda.koptu || {})[kim] === 'number';
  /** Bilerek çıktı mı. Eski sürüm yalnız leftBy yazar; onu koptu ile birlikte yazılmışsa kopmadır */
  const ciktiMi = (oda, kim) => !!kim && (!!(oda.cikti || {})[kim] || (oda.leftBy === kim && !koptuMu(oda, kim)));
  const eli = (oda, kim) => dizi((oda.racks || {})[kim]);

  /* ── Başlangıç ── */
  const bekleme = (kod, ben, ad, zaman) => ({ code: kod, state: 'WAITING', createdAt: zaman, hostId: ben, pids: [ben], names: { [ben]: ad }, scores: { [ben]: 0 }, racks: {}, bag: E.newBag(), board: [], turn: null, passes: 0, last: null, winner: null });
  function dagit(pids, bag) {
    const racks = {}, scores = {};
    for (const p of pids) { racks[p] = E.draw(bag, EL); scores[p] = 0; }
    return { state: 'PLAYING', pids, scores, racks, bag, board: [], turn: pids[0], passes: 0, last: null, winner: null };
  }
  const yeni = (pids) => dagit(pids, E.newBag());

  /* ── Odaya katılma ── */
  /** Bekleyen ve kurucusu sağlam oda. Bozuk kimlik (nokta, nesne) alan adı olamaz: işlem içinde hata fırlatıp eşleşmeyi kilitlerdi */
  function katilabilir(oda) {
    const P = dizi((oda || {}).pids);
    return !!oda && oda.state === 'WAITING' && P.length === 1 && typeof P[0] === 'string' && /^[\w-]{1,40}$/.test(P[0]);
  }
  function misafirOl(oda, ben, ad) {
    const P = dizi(oda.pids);
    if (oda.state === 'PLAYING' && P[1] === ben) return dondu(oda, ben) || oda;      // önceki yazım varmış, yanıtı yolda kaybolmuş
    if (!katilabilir(oda) || P[0] === ben) return undefined;
    const bag = dizi(oda.bag), saglam = bag.length === TAS && bag.every(tasMi);
    for (const eski of ['koptu', 'cikti', 'leftBy', 'hizli']) delete oda[eski];       // katılırken kopmuş önceki misafirin izi
    return Object.assign(oda, dagit([P[0], ben], saglam ? bag : E.newBag()), { names: Object.assign({}, oda.names, { [ben]: ad }) });
  }
  const nedenKatilamaz = (oda) => (!oda || !oda.state ? 'not-found' : oda.state === 'PLAYING' ? 'full' : 'over');
  /** Katılırken vazgeçti: hiç oynanmadıysa kurucu beklemeyi sürdürür */
  function katilmaktanVazgec(oda, ben) {
    const P = dizi(oda.pids), kurucu = P[0];
    if (oda.state !== 'PLAYING' || P[1] !== ben || dizi(oda.board).length || oda.passes || koptuMu(oda, kurucu) || ciktiMi(oda, kurucu)) return ayril(oda, ben);
    return bekleme(oda.code, kurucu, (oda.names || {})[kurucu] || 'Oyuncu', oda.createdAt);
  }

  /* ── Hamle ── */
  function elSonu(oda, kim) {
    if (oda.bag.length || eli(oda, kim).length) return oda;
    return bitir(oda, 'tas');
  }
  function bitir(oda, neden) {
    const [a, b] = dizi(oda.pids), x = puani(oda, a), y = b ? puani(oda, b) : -1;
    return Object.assign(oda, { state: 'OVER', bitis: neden, winner: x > y ? a : y > x ? b : 'draw' });
  }
  const sirada = (oda, ben) => oda.state === 'PLAYING' && oda.turn === ben;

  /** konan: [{ r, c, letter, joker? }]. Sözlük denetimi çağıranındır. goster(sozcuk): rakibin ekranına yazılabilir mi */
  function hamle(oda, ben, konan, ad, goster) {
    if (!sirada(oda, ben)) return undefined;
    const el = eli(oda, ben);
    for (const p of konan) {
      const i = el.indexOf(p.joker ? '*' : p.letter);
      if (i < 0) return undefined;
      el.splice(i, 1);
    }
    const sonuc = E.evaluateMove(tahta(oda), konan);
    if (!sonuc.ok) return undefined;
    const bag = dizi(oda.bag);
    oda.racks = Object.assign({}, oda.racks, { [ben]: el.concat(E.draw(bag, EL - el.length)) });
    oda.scores = Object.assign({}, oda.scores, { [ben]: puani(oda, ben) + sonuc.score });
    Object.assign(oda, {
      board: dizi(oda.board).concat(konan.map(p => (p.joker ? { r: p.r, c: p.c, l: p.letter, j: 1 } : { r: p.r, c: p.c, l: p.letter }))),
      bag, turn: rakip(oda, ben) || ben, passes: 0,
      last: { by: ben, name: ad || '', words: sonuc.words.map(w => w.word).filter(w => !goster || goster(w)), score: sonuc.score },
    });
    return elSonu(oda, ben);
  }
  /** Pas: eldeki BÜTÜN taşlar (tahtada bekleyenler de elde sayılır) torbadan yenileriyle değişir. enAzTorba: torba bundan azsa değişmez */
  function gec(oda, ben, ad, enAzTorba = 0) {
    if (!sirada(oda, ben)) return undefined;
    const eski = dizi(oda.bag), tek = !rakip(oda, ben), bosTorba = !eski.length;
    if (eski.length >= enAzTorba) {
      const bag = E.shuffle(eski.concat(eli(oda, ben)));
      oda.racks = Object.assign({}, oda.racks, { [ben]: E.draw(bag, EL) });
      oda.bag = bag;
    } else oda.bag = eski;
    Object.assign(oda, { turn: rakip(oda, ben) || ben, passes: (oda.passes || 0) + 1, last: { by: ben, name: ad || '', pass: true } });
    return oda.passes >= (tek ? 2 : 4) && (!tek || bosTorba) ? bitir(oda, 'pas') : oda;
  }

  /* ── Tahta ── */
  function tahta(oda) {
    const B = E.newBoard();
    for (const t of dizi(oda.board)) B[t.r][t.c] = { letter: t.l, joker: !!t.j };
    return B;
  }
  /** Odadan gelen oyun çizilebilir mi: → { tahta, sozler } ya da null. Kare sınırı, tek Türkçe harf, taşlar ortadan birbirine
      bağlı, yan yana duran her dizi geçerli sözcük, el ve torba yalnız taş. Eski sürüm jokeri harfini sormadan '*' yazar (en çok
      iki tane olur): geçtiği bütün sözcükleri geçerli yapan harfle doldurulur, öyle çizilir (noktalı yarım sözcük gösterilmez).
      tercih(sozcuk): birkaç harf uyuyorsa önce bunun geçirdiği seçilir. Uyan harf yoksa oda geçersizdir. */
  function denetle(oda, ben, gecerli, tercih) {
    const T = dizi(oda.board), el = eli(oda, ben), bag = dizi(oda.bag), B = E.newBoard();
    if (T.length > TAS || el.length > EL || bag.length > TAS || !el.every(tasMi) || !bag.every(tasMi)) return null;
    if (T.filter(t => t && t.l === '*').length > E.DIST['*']) return null;
    for (const t of T) {
      if (!t || !kareMi(t.r) || !kareMi(t.c) || !tasMi(t.l) || B[t.r][t.c]) return null;
      B[t.r][t.c] = { letter: t.l, joker: !!t.j || t.l === '*' };
    }
    const dolu = (r, c) => kareMi(r) && kareMi(c) && !!B[r][c];
    if (T.length) {
      const gorulen = new Set(), yigin = [[E.CENTER, E.CENTER]];
      while (yigin.length) {
        const [r, c] = yigin.pop(), k = r * E.SIZE + c;
        if (gorulen.has(k) || !dolu(r, c)) continue;
        gorulen.add(k);
        yigin.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]);
      }
      if (gorulen.size !== T.length) return null;
    }
    const diziler = [];
    for (const [dr, dc] of [[0, 1], [1, 0]]) for (const { r, c } of T) {
      if (dolu(r - dr, c - dc)) continue;                        // dizinin başı değil
      const d = [];
      for (let i = r, k = c; dolu(i, k); i += dr, k += dc) d.push(B[i][k]);
      if (d.length > 1) diziler.push(d);
    }
    const oku = (d) => d.map(t => t.letter).join(''), harfsiz = diziler.filter(d => oku(d).includes('*'));
    if (!diziler.every(d => harfsiz.includes(d) || gecerli(oku(d)))) return null;
    const joker = T.map(t => B[t.r][t.c]).filter(t => t.letter === '*');
    const doldur = (i, uyar) => i === joker.length || [...E.ALFABE].some(h => {
      joker[i].letter = h;
      if (harfsiz.every(d => !d.includes(joker[i]) || oku(d).includes('*') || uyar(oku(d))) && doldur(i + 1, uyar)) return true;
      joker[i].letter = '*';
      return false;
    });
    if (!(tercih && doldur(0, s => gecerli(s) && tercih(s))) && !doldur(0, gecerli)) return null;
    return { tahta: B, sozler: new Set(diziler.map(oku)) };
  }
  /** Eski sürümün harfsiz jokerlerine, bu ekranda çizilen harfi yazar: sıradaki hamle herkes için aynı sözcüğe eklenir */
  function harfle(oda, B) {
    oda.board = dizi(oda.board).map(t => (t.l === '*' && B[t.r][t.c] ? { r: t.r, c: t.c, l: B[t.r][t.c].letter, j: 1 } : t));
    return oda;
  }
  /** Eldeki taşların kimliğini ve çocuğun dizdiği sırayı koruyarak yeni eli kurar */
  function elBirlestir(eskiEl, harfler, kimlik) {
    const kalan = harfler.slice(), L = [];
    for (const t of eskiEl) { const i = kalan.indexOf(t.letter); if (i >= 0) { kalan.splice(i, 1); L.push(t); } }
    return L.concat(kalan.map(l => ({ id: kimlik(), letter: l })));
  }

  /* ── Kopma, dönüş, ayrılma ── */
  /** 'oynuyor' | 'koptu' (bekleniyor) | 'donmedi' | 'ayrildi'. geldim: kendi bağlantımın geldiği an; okulun ağı ikimizde birden
      kesildiyse önce dönen, ötekine de tam süre tanır */
  function rakipDurumu(oda, ben, simdi, geldim) {
    const r = rakip(oda, ben);
    if (ciktiMi(oda, r)) return 'ayrildi';
    if (koptuMu(oda, r)) return simdi - Math.max(oda.koptu[r], geldim || 0) >= KOPMA_MS ? 'donmedi' : 'koptu';
    return 'oynuyor';
  }
  function kopmaylaBitir(oda, ben, simdi, geldim) {
    if (oda.state !== 'PLAYING' || rakipDurumu(oda, ben, simdi, geldim) !== 'donmedi') return undefined;
    return Object.assign(oda, { state: 'OVER', bitis: 'koptu', winner: ben });
  }
  function dondu(oda, ben) {
    if (oda.state !== 'PLAYING' || (!koptuMu(oda, ben) && oda.leftBy !== ben)) return undefined;
    if (oda.koptu) delete oda.koptu[ben];
    if (oda.leftBy === ben) delete oda.leftBy;
    return oda;
  }
  /** Bilerek çıkan. Bekleyen kurucunun odası ve öteki oyuncunun da çıkmış olduğu oda silinir (null) */
  function ayril(oda, ben) {
    if (!dizi(oda.pids).includes(ben)) return undefined;
    if (oda.state === 'WAITING' || ciktiMi(oda, rakip(oda, ben))) return null;
    if (oda.koptu) delete oda.koptu[ben];
    return Object.assign(oda, { leftBy: ben, cikti: Object.assign({}, oda.cikti, { [ben]: 1 }) });
  }

  /* ── Sözler ── */
  function benimSozum(puan, sozler, goster) {
    const L = sozler.filter(goster);
    return '+' + puan + ' puan!' + (L.length ? ' (' + L.join(', ') + ')' : '');
  }
  /** Rakibin son hamlesi. Yalnız gerçekten tahtada duran ve gösterilebilen sözcük yazılır; gerisi yalnız puandır */
  function rakipSozu(last, tahtadakiler, goster) {
    if (!last) return '';
    if (last.pass) return 'Rakip pas geçti. ';
    const L = dizi(last.words).filter(w => typeof w === 'string' && !w.includes('*') && tahtadakiler.has(w) && goster(w)), p = puanMi(last.score) ? last.score : 0;
    return L.length ? 'Rakip: ' + L.join(', ') + ' (+' + p + '). ' : p ? 'Rakibin ' + p + ' puan aldı. ' : 'Rakibin oynadı. ';
  }
  function bitisSozu(oda, ben, oteki) {
    const son = oda.last && oda.last.by === ben;
    if (oda.bitis === 'tas') return son ? 'Bütün taşlarını kullandın.' : oteki + ' bütün taşlarını kullandı.';
    if (oda.bitis === 'pas') return rakip(oda, ben) ? 'Art arda dört kez pas geçildi.' : 'Torba boşaldı.';
    return '';
  }
  function oyuncuAdi(oda, kim, yedek) {
    const n = (oda.names || {})[kim], a = typeof n === 'string' ? n.trim().slice(0, 16) : '';
    return a && a !== 'Oyuncu' ? a : yedek;
  }

  return {
    KOPMA_MS, bekleme, yeni, katilabilir, misafirOl, nedenKatilamaz, katilmaktanVazgec, hamle, gec, tahta, denetle, harfle, elBirlestir, rakip, puani, eli,
    rakipDurumu, kopmaylaBitir, dondu, ayril, benimSozum, rakipSozu, bitisSozu, oyuncuAdi, dizi,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = KelimelikMac;
