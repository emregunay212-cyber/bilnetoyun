/* Son Kart kural sınaması (tarayıcısız): node tests/son-kart-motor.mjs
   Dağıtım eskisiyle birebir mi, 10 masa bitiyor ve kazanılabiliyor mu, "Son Kart" demeyen kazanamıyor mu, öğretici dizilişi, tıkanma,
   yıldız, kayıt, sözler, eldeki kartların yeri. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const al = createRequire(import.meta.url), KOK = '../games/son-kart/js/';
const Deck = al(KOK + 'deck.js'), Engine = al(KOK + 'engine.js'), Bot = al(KOK + 'bot.js'), M = al(KOK + 'masalar.js');
let bitti = 0;
const sina = (ad, f) => { f(); bitti++; console.log('  tamam', ad); };
const tohum = (n) => { const r = Deck.makeRng(n); Engine.setRng(r); Bot.setRng(r); return r; };
const kimlikler = (s) => [...s.deck, ...s.discard, ...s.pids.flatMap((p) => s.hands[p])].map((c) => c.id).sort((a, b) => a - b);

sina('ayarsız dağıtım eski sürümle birebir', () => {
  tohum(7);
  let s = Engine.deal(['p0', 'b1', 'b2']);
  assert.deepEqual(s.pids.map((p) => s.hands[p].map((c) => c.id)), [[1, 73, 47, 72, 104, 34, 91], [6, 54, 24, 25, 49, 26, 87], [103, 41, 55, 15, 18, 48, 21]]);
  assert.equal(s.discard[0].id, 76);
  assert.deepEqual(s.deck.slice(0, 5).map((c) => c.id), [69, 11, 3, 90, 53]);
  tohum(42);
  s = Engine.deal(['p0', 'b1', 'b2']);
  assert.deepEqual(s.hands.p0.map((c) => c.id), [64, 70, 27, 46, 71, 98, 0]);
  assert.deepEqual(Object.keys(s).sort(), ['active', 'curColor', 'deck', 'dir', 'discard', 'hands', 'last', 'lastDrawn', 'pids', 'saidUno', 'turn', 'winner']);
});

sina('masa dağıtımı: el boyu, izinli kartlar, ilk kart sayı, yeni kart elde', () => {
  for (const m of M.MASALAR.slice(1)) for (let t = 1; t <= 60; t++) {
    tohum(m.no * 1000 + t);
    const s = M.kur(m), hepsi = [...s.deck, ...s.discard, ...s.pids.flatMap((p) => s.hands[p])];
    assert.ok(s.pids.every((p) => s.hands[p].length === m.el));
    assert.ok(/^\d$/.test(s.discard[0].v), 'ilk kart sayı');
    assert.ok(hepsi.every((c) => /^\d$/.test(c.v) || m.kart.includes(c.v)), 'izinsiz kart');
    assert.equal(new Set(hepsi.map((c) => c.id)).size, hepsi.length);
    if (m.yeni) assert.ok(s.hands.p0.some((c) => c.v === m.yeni), `masa ${m.no}: yeni kart elde yok`);
  }
});

/* Bir masayı sonuna kadar oynatır. cocuk: 'dikkatli' (Baykuş gibi seçer, hep der) | 'orta' (rastgele uyan kart, %30 unutur) | 'demeyen' (hiç demez) */
Object.assign(Bot.HUY, { orta: { cek: 0, unut: 0.3, akil: 0 }, dikkatli: { cek: 0, unut: 0, akil: 2 }, demeyen: { cek: 0, unut: 1, akil: 2 } });
function oyna(m, cocuk, sabir = 0) {
  let s = M.kur(m), unuttu = 0, tur = 0;
  const ilk = kimlikler(s).join();
  while (!s.winner && tur++ < 1500) {
    const p = s.turn, ben = p === 'p0', huy = ben ? cocuk : m.rakip[+p.slice(1) - 1], sb = ben ? 0 : sabir;
    let k = m.ogretici && !ben ? M.ogreticiRakip(s) : Bot.karar(s, p, huy, sb);
    if (k.type === 'draw') {
      s = Engine.draw(s, p);
      const c = s.hands[p].find((x) => x.id === s.lastDrawn);
      if (!c || !Engine.legalMoves(s, p).includes(c.id)) { s = Engine.pass(s, p); continue; }
      k = { cardId: c.id, color: Deck.isWild(c) ? Bot.bestColor(s.hands[p].filter((x) => x !== c)) : undefined };
    }
    const unut = Bot.unutur(huy, sb);
    if (ben && unut && s.hands[p].length === 2) unuttu++;
    s = Engine.play(s, p, k.cardId, k.color, !unut);
    if (tur % 25 === 0) assert.equal(kimlikler(s).join(), ilk, 'kart kayboldu');
  }
  assert.ok(s.winner, `masa ${m.no}: oyun bitmedi`);
  assert.equal(kimlikler(s).join(), ilk, 'kart kayboldu');
  return { kazandi: s.winner === 'p0', unuttu, yildiz: M.yildizlar(m, s, unuttu).yildiz };
}
const oran = (m, cocuk, sabir, n = 300) => { tohum(m.no * 77 + 5); let k = 0; for (let i = 0; i < n; i++) k += oyna(m, cocuk, sabir).kazandi; return k / n; };

/* "Karalama kazandırmaz" kuralı bu oyunda böyle ölçülür: kart oyununda şans vardır, düğmeye de basan rastgele oyuncu bazen kazanır.
   Ayıran şey cezadır (Son Kart demeyen hiç kazanamaz) ve dikkatli oynayanın daha sık kazanmasıdır. */
sina('10 masa: hepsi biter, dikkatli çocuk kazanabilir, kaybeden çocuğa sabır yardım eder', () => {
  for (const m of M.MASALAR.slice(1)) {
    const d = oran(m, 'dikkatli', 0), o = oran(m, 'orta', 0), os = oran(m, 'orta', 3);
    console.log(`    masa ${m.no}: dikkatli %${Math.round(d * 100)} · orta %${Math.round(o * 100)} · orta, sabır 3 %${Math.round(os * 100)}`);
    assert.ok(d >= 0.3, `masa ${m.no} dikkatli ${d}`);
    assert.ok(os >= 0.7, `masa ${m.no} sabırla ${os}`);
    if (m.no >= 6) assert.ok(d - o >= 0.05, `masa ${m.no}: dikkat fark etmiyor ${d} / ${o}`);
  }
});
sina('"Son Kart" demeyen hiçbir masada kazanamaz (4-10)', () => {
  for (const m of M.MASALAR.slice(3)) assert.equal(oran(m, 'demeyen', 0, 60), 0, `masa ${m.no}`);
});

sina('öğretici dizilişi: çocuğun her iki yolu da kazanır, her adımda yalnız beklenen kart uyar', () => {
  let yol = 0;
  const uyan = (s, p) => Engine.legalMoves(s, p).map((i) => M.kisa(s.hands[p].find((c) => c.id === i)));
  (function git(s, i) {
    if (s.winner) { assert.equal(s.winner, 'p0'); assert.equal(i, M.ADIM.length); yol++; return; }
    const { bekle } = M.ADIM[i], u = uyan(s, 'p0');
    if (bekle === 'cek') { assert.equal(u.length, 0); git(Engine.draw(s, 'p0'), i + 1); return; }
    assert.ok(u.length && u.every((k) => bekle.includes(k)), `adım ${i + 1}: ${u}`);
    for (const k of u) {
      let t = Engine.play(s, 'p0', s.hands.p0.find((c) => M.kisa(c) === k).id, undefined, true);
      if (!t.winner) { const r = M.ogreticiRakip(t); assert.equal(r.type, 'play'); t = Engine.play(t, 'b1', r.cardId, undefined, true); }
      git(t, i + 1);
    }
  })(M.ogreticiKur(), 0);
  assert.equal(yol, 2);
});

sina('tıkanma: deste bitince en az kartı olan kazanır, sonsuz pas olmaz', () => {
  const K = (c, v, id) => ({ c, v, id });
  const s = { pids: ['p0', 'b1', 'b2'], hands: { p0: [K('r', '1', 1), K('r', '2', 2)], b1: [K('g', '3', 3)], b2: [K('y', '4', 4)] }, deck: [], discard: [K('b', '5', 5)], curColor: 'b', dir: 1, turn: 'p0',
    active: { p0: true, b1: true, b2: true }, saidUno: {}, winner: null, last: null, lastDrawn: null };
  const t = Engine.pass(Engine.draw(s, 'p0'), 'p0');
  assert.equal(t.winner, 'b1', 'eşitlikte sırası önce gelen');
  assert.equal(Engine.tikandi({ ...s, hands: { ...s.hands, b2: [K('b', '4', 4)] } }), null, 'uyan kart varken tıkanma yok');
  assert.equal(Engine.pass({ ...s, deck: [K('r', '9', 9)] }, 'p0').winner, null);
});

sina('yıldızlar ve kayıt', () => {
  const m = M.MASALAR[3], s = { winner: 'p0', pids: ['p0', 'b1', 'b2'], hands: { p0: [], b1: Array(5).fill(0), b2: Array(3).fill(0) } };
  assert.equal(M.yildizlar(m, s, 0).yildiz, 3);
  assert.equal(M.yildizlar(m, s, 1).yildiz, 2);
  assert.equal(M.yildizlar(m, { ...s, hands: { p0: [], b1: [0], b2: [0] } }, 1).yildiz, 1);
  assert.equal(M.yildizlar(m, { ...s, winner: 'b1' }, 0).yildiz, 0);
  for (const x of M.MASALAR.slice(1)) {                                 // açılıştaki hedef ile sonuç aynı sözü söyler
    const cok = x.rakip.length > 1, son = M.yildizlar(x, s, 0).liste[2].soz;
    assert.equal(M.hedefSozu(x), `3. yıldız: ${cok ? 'rakiplerde' : 'rakipte'} ${x.hedef} kart kalsın`);
    assert.equal(son, `${cok ? 'Rakiplerde' : 'Rakipte'} 8 kart kaldı (hedef ${x.hedef})`);
  }
  for (const bozuk of [null, undefined, '', '{', '[]', '5', '{"masa":7,"kayip":"x","gordu":{}}', '{"masa":{"2":-1,"3":"a","99":3}}']) {
    const S = M.kayitOku(bozuk);
    assert.deepEqual(S, { v: 1, masa: {}, kayip: {}, gordu: [], kazan: 0, oyna: 0 }, String(bozuk));
  }
  const S = M.kayitOku('{"v":1,"masa":{"1":3,"2":9},"kayip":{"3":2},"gordu":["skip","yok"],"kazan":4,"oyna":6}');
  assert.deepEqual(S.masa, { 1: 3, 2: 3 });
  assert.deepEqual(S.gordu, ['skip']);
  assert.equal(M.sirada(S), 3);
  assert.ok(M.acik(S, 3) && !M.acik(S, 4));
  M.kazandi(S, 3, 1);
  assert.equal(M.sabir(S, 3), 0);
  M.kazandi(S, 3, 3); M.kazandi(S, 3, 2);
  assert.equal(S.masa[3], 3, 'yıldız azalmaz');
  for (let i = 0; i < 6; i++) M.kaybetti(S, 4);
  assert.equal(M.sabir(S, 4), 3);
  assert.deepEqual([1, 2, 3].map(M.puan), [200, 250, 300]);
});

sina('yarım kalan masa: yazılan geri açılır, bozulan yok sayılır', () => {
  Engine.setRng(Deck.makeRng(4));
  for (const m of M.MASALAR.slice(1)) {
    const s = M.kur(m), k = JSON.parse(JSON.stringify(M.yarimYaz(m.no, s, true))), a = M.yarimAc(k);
    assert.deepEqual([a.hands, a.deck, a.discard, a.curColor, a.turn, a.dir], [s.hands, s.deck, s.discard, s.curColor, s.turn, s.dir]);
    assert.ok(JSON.stringify(k).length < 700);
    for (const bozuk of [{ ...k, d: k.d.slice(1) }, { ...k, el: [k.a, ...k.el.slice(1)] }, { ...k, s: 9 }, { ...k, r: 'q' }, { ...k, no: 1 }, { ...k, el: null }, null, 5]) assert.equal(M.yarimAc(bozuk), null);
    const S = M.kayitOku(JSON.stringify({ masa: { [m.no]: 2 }, yarim: k }));
    assert.equal(S.yarim.no, m.no); assert.equal(M.kayitOku({ yarim: { ...k, d: [] } }).yarim, undefined);
    M.kazandi(S, m.no, 3); assert.equal(S.yarim, undefined);
  }
});

sina('sözler: her hamlenin bir cümlesi var, çocuk için yüklem uyumlu', () => {
  for (const c of Deck.buildDeck()) for (const ben of [true, false]) for (const kurbanBen of ben ? [false] : [true, false]) for (const iki of [true, false]) {
    const drew = c.v === 'd2' ? 2 : c.v === 'wd4' ? 4 : 0;
    const t = M.olaySozu({ by: 'x', action: 'play', card: c, color: 'b', drew }, 'Tavşan', ben, 'Panda', kurbanBen, iki);
    assert.ok(t.length > 5 && !/undefined|null|Sen /.test(t), t);
    assert.ok(ben ? !/^Tavşan/.test(t) : /^Tavşan /.test(t), t);
    if (ben) assert.ok(/(attın|değiştirdin)/.test(t) && !/ attı[ :.]/.test(t), t);
    if (!Deck.isWild(c)) assert.ok(M.uymazSozu(c, c.c).startsWith('Ortada '));
  }
  assert.equal(M.olaySozu({ action: 'draw' }, 'Panda', true), 'Bir kart çektin');
  assert.equal(M.olaySozu({ action: 'play', card: { c: 'y', v: 'd2' }, drew: -2 }, 'Tavşan', false), 'Tavşan Son Kart demeyi unuttu, iki kart çekti!');
  assert.equal(M.olaySozu({ action: 'play', card: { c: 'b', v: '7' }, drew: 0 }, 'Tavşan', false), 'Tavşan kış 7 attı');
  assert.equal(M.olaySozu({ action: 'play', card: { c: 'g', v: '7' }, drew: 0 }, 'Tavşan', true), 'İlkbahar 7 attın');
  assert.equal(M.uymazSozu({ c: 'b', v: '5' }, 'b'), 'Ortada kış 5 var: kış ya da 5 at.');
  assert.equal(M.adDizisi(['tavsan', 'kaplumbaga', 'panda']), 'Tavşan, Kaplumbağa ve Panda');
});

sina('eldeki kartlar: 22 karta kadar sekiz boyda taşmaz, uyan şerit geniş', () => {
  const r = Deck.makeRng(9);
  for (const [gen, kg] of [[308, 62], [348, 71], [378, 78], [523, 60], [827, 83], [827, 105], [756, 118], [1178, 170]]) for (const n of [1, 2, 7, 15, 18, 22, 40]) for (let t = 0; t < 80; t++) {
    const d = Deck.shuffle(Deck.buildDeck(), r), ust = d.find((c) => c.c !== 'w');
    const el = M.sirala(d.slice(20, 20 + n)).map((c) => ({ ...c, uyan: Deck.canPlay(c, ust, ust.c) })), o = M.elDuzeni(el, gen, kg);
    assert.equal(o.yer.length, n);
    assert.ok(o.sira <= 3);
    el.forEach((c, i) => {
      const { x, s } = o.yer[i], sonra = o.yer[i + 1];
      assert.ok(x > -0.2 && x + kg <= gen + 0.2, `taştı ${gen} ${n}`);
      if (n <= 22 && sonra && sonra.s === s) assert.ok(sonra.x - x >= (c.uyan ? (n < 22 ? 43.8 : 37.8) : n < 22 ? 21.8 : 15.8), `dar şerit ${gen}/${kg} ${n} kart: ${sonra.x - x}`);
    });
  }
  const s = M.sirala(Deck.buildDeck());
  assert.equal(s[0].c, 'g');
  assert.ok(s.slice(-8).every((c) => c.c === 'w'), 'Rüzgâr sonda');
});
console.log(`Son Kart motoru: ${bitti} sınama geçti`);
