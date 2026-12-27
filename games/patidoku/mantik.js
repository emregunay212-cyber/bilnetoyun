'use strict';
// Bulmaca kuralı: çözüm, ipucu basamakları, zorluk ölçümü. DOM'suz; tests/patidoku-motor.mjs de bunu kullanır.
globalThis.Logic = (() => {
  const attacks = (n, reg, a, b) => {
    if (a === b) return false;
    const r = a / n | 0, c = a % n, R = b / n | 0, C = b % n;
    return r === R || c === C || reg[a] === reg[b] || (Math.abs(r - R) < 2 && Math.abs(c - C) < 2);
  };
  // All solutions up to `max`; each is an array of the cat's column per row.
  const solve = (n, reg, max = 2) => {
    const out = [], p = [];
    const go = (r, cols, regs) => {
      if (r === n) { out.push(p.slice()); return out.length >= max; }
      for (let c = 0; c < n; c++) {
        const g = reg[r * n + c];
        if (cols >> c & 1 || regs >> g & 1 || (r && Math.abs(p[r - 1] - c) < 2)) continue;
        p[r] = c;
        if (go(r + 1, cols | 1 << c, regs | 1 << g)) return true;
      }
      return false;
    };
    go(0, 0, 0);
    return out;
  };
  const subsets = (a, k, from = 0) => k === 0 ? [[]] :
    a.slice(from).flatMap((x, i) => subsets(a, k - 1, from + i + 1).map(s => [x, ...s]));
  const TYPES = ['region', 'row', 'col'];
  const idx = (n, reg, t, x) => t === 'region' ? reg[x] : t === 'row' ? x / n | 0 : x % n;
  // Next human deduction. cand[i] = cell may still hold a cat. Returns
  // {rank, place|kill, why, unit, in?} or null when no technique applies.
  // `easy` (the hint button) prefers a pair that spans no more squares than the "no room left" step.
  const step = (n, reg, cand, easy) => {
    const cells = []; for (let i = 0; i < n * n; i++) if (cand[i]) cells.push(i);
    const by = {};
    for (const t of TYPES) {
      const m = new Map();
      for (const x of cells) { const i = idx(n, reg, t, x); m.has(i) ? m.get(i).push(x) : m.set(i, [x]); }
      by[t] = m;
    }
    for (const t of TYPES) for (const [i, u] of by[t]) if (u.length === 1)
      return { rank: 1, place: u[0], why: u, unit: [t, [i]] };
    const pairs = [['region', 'row'], ['region', 'col'], ['row', 'region'], ['col', 'region']];
    const sets = k => {
      for (const [a, b] of pairs) {
        const ks = [...by[a].keys()];
        if (ks.length <= k) continue;
        for (const s of subsets(ks, k)) {
          const why = s.flatMap(i => by[a].get(i)), to = new Set(why.map(x => idx(n, reg, b, x)));
          if (to.size !== k) continue;
          const kill = cells.filter(x => to.has(idx(n, reg, b, x)) && !s.includes(idx(n, reg, a, x)));
          if (kill.length) return { rank: k === 1 ? 2 : k + 2, kill, why, unit: [a, s], in: [b, [...to]] };
        }
      }
    };
    let h = sets(1); if (h) return h;
    let best = null;
    for (const t of TYPES) for (const [i, u] of by[t]) {
      if (u.length > 6) continue;
      const kill = cells.filter(x => !u.includes(x) && u.every(y => attacks(n, reg, x, y)));
      if (kill.length && (!best || u.length < best.why.length)) best = { rank: 3, kill, why: u, unit: [t, [i]] };
    }
    if (easy && best) { const p = sets(2); if (p && p.why.length <= best.why.length + 2) return p; }
    return best || sets(2) || sets(3) || sets(4) || null;
  };
  const WEIGHT = [0, 1, 3, 5, 14, 30, 50];
  // Solves by deduction only; returns {score, top, kills} or null if a guess would be needed.
  // `given` is a cat already on the board at the start.
  const grade = (n, reg, given = -1) => {
    const cand = Array(n * n).fill(true); let left = n, score = 0, top = 0, kills = 0;
    if (given >= 0) { left--; for (let i = 0; i < n * n; i++) if (i === given || attacks(n, reg, i, given)) cand[i] = false; }
    while (left) {
      const h = step(n, reg, cand); if (!h) return null;
      score += WEIGHT[h.rank]; top = Math.max(top, h.rank);
      if (h.kill) kills++, h.kill.forEach(x => cand[x] = false);
      else { left--; for (let i = 0; i < n * n; i++) if (i === h.place || attacks(n, reg, i, h.place)) cand[i] = false; }
    }
    return { score, top, kills };
  };
  // One of the 8 rotated/mirrored views of a board (0 = as it is). The cats move, the logic stays the same.
  const turn = (n, list, v) => { const t = Array(n * n); list.forEach((x, i) => { let r = i / n | 0, c = i % n; if (v & 1) c = n - 1 - c; if (v & 2) r = n - 1 - r; t[v & 4 ? c * n + r : r * n + c] = x; }); return t; };
  // Every deduction of the easiest kind available right now: {rank, moves: [{cells, kill|place}]}
  const options = (n, reg, cand) => {
    const cells = [], by = {}; for (let i = 0; i < n * n; i++) if (cand[i]) cells.push(i);
    for (const t of TYPES) { by[t] = new Map(); for (const x of cells) { const i = idx(n, reg, t, x), l = by[t].get(i); l ? l.push(x) : by[t].set(i, [x]); } }
    const found = new Map(), units = TYPES.flatMap(t => [...by[t].values()]);
    const put = (kill, why) => { const k = kill.join(), o = found.get(k); if (!o || why < o.why) found.set(k, { kill, why }); };
    for (const u of units) if (u.length === 1) found.set(u[0], { place: u[0], why: 1 });
    if (found.size) return { rank: 1, moves: [...found.values()] };
    const sets = k => {
      for (const [a, b] of [['region', 'row'], ['region', 'col'], ['row', 'region'], ['col', 'region']]) {
        const ks = [...by[a].keys()]; if (ks.length <= k) continue;
        const to = new Map(ks.map(i => [i, [...new Set(by[a].get(i).map(x => idx(n, reg, b, x)))]])), ok = ks.filter(i => to.get(i).length <= k);
        for (const s of subsets(ok, k)) {
          const w = new Set(s.flatMap(i => to.get(i))); if (w.size !== k) continue;
          const kill = cells.filter(x => w.has(idx(n, reg, b, x)) && !s.includes(idx(n, reg, a, x)));
          if (kill.length) put(kill, s.reduce((q, i) => q + by[a].get(i).length, 0));
        }
      }
      return found.size && { rank: k === 1 ? 2 : k + 2, moves: [...found.values()] };
    };
    const one = sets(1); if (one) return one;
    for (const u of units) if (u.length <= 6) { const kill = cells.filter(x => !u.includes(x) && u.every(y => attacks(n, reg, x, y))); if (kill.length) put(kill, u.length); }
    return found.size ? { rank: 3, moves: [...found.values()] } : sets(2) || sets(3) || sets(4) || null;
  };
  // How hard the cats are to find. The board is solved in rounds; in each round all deductions of the
  // easiest kind available are made. A round costs more when
  //  - it needs a harder technique (COST),
  //  - few deductions are on offer, so the right spot is hard to find (dependency, after Pelanek's
  //    "Difficulty Rating of Sudoku Puzzles"),
  //  - the easiest of them spans many squares.
  // `top` is the hardest technique the board cannot be solved without; `peak` how many rounds need it.
  // The size of the board itself costs nothing. Returns null if a guess would be needed.
  const COST = [0, .4, 2, 4, 12, 24, 40];
  const effort = (n, reg, given = -1) => {
    const cand = Array(n * n).fill(true), rounds = []; let left = n, sum = 0;
    const cat = k => { left--; for (let i = 0; i < n * n; i++) if (i === k || attacks(n, reg, i, k)) cand[i] = false; };
    if (given >= 0) cat(given);
    while (left) {
      const o = options(n, reg, cand); if (!o) return null;
      const m = o.moves.length, why = Math.min(...o.moves.map(x => x.why));
      sum += COST[o.rank] * (.5 + 1 / m) * (o.rank > 1 ? .7 + .08 * Math.min(why, 12) : 1); rounds.push(o.rank);
      for (const x of o.moves) if (x.kill) x.kill.forEach(i => cand[i] = false); else if (cand[x.place]) cat(x.place);
    }
    const top = Math.max(1, ...rounds);
    return { effort: sum, top, peak: rounds.filter(r => r === top).length, rounds: rounds.filter(r => r > 1).length };
  };
  return { attacks, solve, step, grade, options, effort, turn };
})();
