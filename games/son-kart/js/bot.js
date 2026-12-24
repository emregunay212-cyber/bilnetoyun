/* ============================================
   SON KART — Bilgisayar rakipler (SAF)
   Beş hayvan, dört huy. karar(state, pid, huy, sabir) → { type:'play', cardId, color? } | { type:'draw' }
   unutur(huy, sabir) → bu hamlede "Son Kart" demeyi unuttu mu.
   sabır: aynı masada art arda kaybeden çocuk için (0-3) rakip daha sık çeker ve unutur; çocuğa söylenmez.
   choose(state, pid): eski sade seçici (tools/ altındaki sınamalar ve sırası gelmeyen koltuk için).
   ============================================ */
(function (root, factory) {
  const Deck = (typeof require !== 'undefined') ? require('./deck.js') : root.SK_Deck;
  const Engine = (typeof require !== 'undefined') ? require('./engine.js') : root.SK_Engine;
  const mod = factory(Deck, Engine);
  if (typeof module !== 'undefined' && module.exports) module.exports = mod;
  root.SK_Bot = mod;
})(typeof self !== 'undefined' ? self : this, function (Deck, Engine) {
  'use strict';

  let _rng = Math.random;
  function setRng(fn) { _rng = fn || Math.random; }
  const sec = a => a[Math.floor(_rng() * a.length)];

  // cek: uyan kartı varken yine de çekme olasılığı · unut: "Son Kart" demeyi unutma · akil: 0 rastgele, 1 joker saklar, 2 düşünür
  const HUY = {
    kaplumbaga: { cek: 0.20, unut: 0.50, akil: 0 }, panda: { cek: 0.20, unut: 0.50, akil: 0 },
    tavsan: { cek: 0, unut: 0.25, akil: 0 }, rakun: { cek: 0, unut: 0.10, akil: 1 }, baykus: { cek: 0, unut: 0, akil: 2 }
  };
  const SABIR_CEK = 0.12, SABIR_UNUT = 0.10, UNUT_EN = 0.60;

  function renkSay(hand) {
    const s = { r: 0, y: 0, g: 0, b: 0 };
    hand.forEach(c => { if (s[c.c] != null) s[c.c]++; });
    return s;
  }
  // Elde en çok bulunan renk (joker hariç); eşitlikte rastgele.
  function bestColor(hand) {
    const s = renkSay(hand), en = Math.max(s.r, s.y, s.g, s.b);
    return sec(Deck.COLORS.filter(c => s[c] === en));
  }

  function karar(state, pid, huy, sabir) {
    const h = HUY[huy] || HUY.rakun, hand = state.hands[pid] || [], ids = Engine.legalMoves(state, pid);
    const uyan = hand.filter(c => ids.indexOf(c.id) >= 0);
    if (!uyan.length || _rng() < h.cek + (sabir || 0) * SABIR_CEK) return { type: 'draw' };
    const oyna = (c, renk) => (Deck.isWild(c) ? { type: 'play', cardId: c.id, color: renk || bestColor(hand.filter(x => x !== c)) } : { type: 'play', cardId: c.id });
    if (h.akil === 0) return oyna(sec(uyan), sec(Deck.COLORS));
    if (h.akil === 1) return oyna(uyan.find(c => !Deck.isWild(c)) || uyan[0]);
    // Baykuş: sıradakinin eli azsa Atla / +2 / +4, yoksa elinde çok olan mevsim
    const n = state.pids.length;
    let k = state.pids.indexOf(pid);
    do { k = (k + state.dir + n) % n; } while (!Engine.isActive(state, state.pids[k]) && state.pids[k] !== pid);
    const az = state.hands[state.pids[k]].length, say = renkSay(hand);
    const puan = c => (Deck.isWild(c) ? (az <= 2 ? (c.v === 'wd4' ? 60 : 5) : -20)
      : say[c.c] * 3 + (Deck.ACTIONS.indexOf(c.v) >= 0 ? (az <= 3 ? 25 : n === 2 ? 4 : -2) : 0) + _rng());
    const p = uyan.map(puan);
    return oyna(uyan[p.indexOf(Math.max.apply(null, p))]);
  }

  function unutur(huy, sabir) {
    const h = HUY[huy] || HUY.rakun;
    return _rng() < Math.max(h.unut, Math.min(UNUT_EN, h.unut + (sabir || 0) * SABIR_UNUT));
  }

  function choose(state, pid) {
    const hand = state.hands[pid] || [], ids = Engine.legalMoves(state, pid);
    if (!ids.length) return { type: 'draw' };
    const legal = hand.filter(c => ids.indexOf(c.id) >= 0);
    const pick = legal.find(c => !Deck.isWild(c)) || legal[0];
    return Deck.isWild(pick) ? { type: 'play', cardId: pick.id, color: bestColor(hand.filter(c => c.id !== pick.id)) } : { type: 'play', cardId: pick.id };
  }

  return { HUY, setRng, karar, unutur, choose, bestColor };
});
