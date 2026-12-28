'use strict';
/* Patidoku — sincap mantık bulmacası: her satıra, sütuna ve renge birbirine değmeyen bir sincap. 4×4'ten 10×10'a 600 bölüm.
   Dosyalar: mantik.js (kural, ipucu, zorluk; DOM'suz), bolumler.js (bölümler), cizim.js (sincaplar, konfeti), game.js (akış, girdi, kayıt).
   Telefon düzeni oyunun ilk hâlidir; geniş ekranda tahta ortaya, bilgiler ve düğmeler yanlara geçer (style.css "Geniş ekran").
   Fare: tık çarpı, sürükle çarpılar, çift tık / sağ tık sincap. Klavye: oklar, Boşluk, Enter, İ F B G. */
/* global Logic, LEVELS, DIFF, RATE, PICS, Art */
{
const $ = i => document.getElementById(i), { pick } = EduKit;
// GENIS: tahta ortada, bilgiler ve düğmeler yanlarda (style.css'teki "Geniş ekran" koşuluyla aynı olmalı). FARE: fare ve klavye var.
const GENIS = matchMedia('(min-width:1000px) and (min-height:440px),(min-width:820px) and (min-height:561px) and (min-aspect-ratio:1/1)');
const FARE = matchMedia('(hover:hover) and (pointer:fine)');
const COL = [['pembe','#fba9c7'],['turkuaz','#4ea49d'],['turuncu','#de9732'],['mavi','#6dc3f3'],['mor','#7c5eb4'],['yeşil','#8ecb71'],['kahverengi','#9d6b4f'],['sarı','#eed171'],['eflatun','#c066a6'],['kırmızı','#e4696b']];
// How far apart two colours look: the worst case of normal, red-blind and green-blind eyes (Oklab distance)
const FAR = (() => { const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
 const eyes = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[.367, .861, -.228], [.28, .673, .047], [-.012, .043, .969]], [[.152, 1.053, -.205], [.115, .786, .099], [-.004, -.048, 1.052]]];
 const lab = (h, m) => { const c = lin(h), [r, g, b] = m.map(w => Math.max(0, w[0] * c[0] + w[1] * c[1] + w[2] * c[2])), x = Math.cbrt(.41222 * r + .53633 * g + .05145 * b), y = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), z = Math.cbrt(.0883 * r + .28172 * g + .62998 * b); return [.21045 * x + .79362 * y - .00407 * z, 1.978 * x - 2.42859 * y + .45059 * z, .0259 * x + .78277 * y - .80868 * z]; };
 const L = eyes.map(m => COL.map(c => lab(c[1], m))); return COL.map((_, a) => COL.map((_, b) => 100 * Math.min(...L.map(l => Math.hypot(l[a][0] - l[b][0], l[a][1] - l[b][1], l[a][2] - l[b][2]))))); })();
// Hands the colours to the regions: start from a different order in each level, swap until neighbours are far apart
const paint = (n, reg, from) => { const p = COL.map((_, i) => (i * 3 + from) % 10), near = [], apart = [];
 for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (reg.some((g, k) => [k % n < n - 1 ? k + 1 : k, k + n].some(q => (g === a && reg[q] === b) || (g === b && reg[q] === a)))) near.push([a, b]); else apart.push([a, b]);
 const cost = () => near.reduce((t, [a, b]) => t + Math.exp(-FAR[p[a]][p[b]] / 3), 0) + .1 * apart.reduce((t, [a, b]) => t + Math.exp(-FAR[p[a]][p[b]] / 3), 0); let v = cost();
 for (let go = true; go;) { go = false; for (let a = 0; a < n; a++) for (let b = a + 1; b < 10; b++) { [p[a], p[b]] = [p[b], p[a]]; const w = cost(); if (w < v - 1e-9) { v = w; go = true; } else [p[a], p[b]] = [p[b], p[a]]; } } return p; };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Cell values: 0 empty, 1 X, 2 cat, 3 orange X left by a mistake
// Kayıt iki parça: ILERLEME hesapla birlikte gezer (js/auth.js GAME_SAVE_KEYS), YARIM yalnız bu cihazda durur (yarım tahtalar her hamlede değişir, buluta gitmez)
const ILERLEME = 'patidoku_ilerleme', YARIM = 'patidoku_yarim', DEF = { cur: 0, done: {}, snd: true, vib: true, all: true, streak: 0, turn: {}, game: null, games: [], seen: {}, ask: false, told: 0, fast: 0, own: 0, note: 0, price: 0, signs: false };
let seq = 0, S = { ...DEF }, pal = [], opened = 0, G, n, reg, sol, els = [], hint = null, over = true, focus = 0;
const yazili = {}, yaz = (k, v) => { const t = JSON.stringify(v); if (yazili[k] === t) return; try { localStorage.setItem(k, t); yazili[k] = t; } catch { /* depolama kapalı ya da dolu */ } };
const oku = k => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const save = () => { if (S) return; const { game, games, ...iler } = S; yaz(ILERLEME, iler); yaz(YARIM, { cur: S.cur, turn: S.turn, game, games }); };
const next = () => { let i = 0; while (S.done[i] && i < LEVELS.length - 1) i++; return i; };
// The first unsolved level from here on; from the start again when there is none
const upcoming = from => { for (let j = 0; j < LEVELS.length; j++) { const i = (from + j) % LEVELS.length; if (!S.done[i]) return i; } return from % LEVELS.length; };
const used = g => !!g?.h && (g.u.length > 0 || g.s > 0 || g.h < 3 || g.help || g.c.includes(1));
const fmt = s => `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
// "Zıp bul": two on boards up to 7x7, where five would nearly solve them, five on larger ones
const finds = n => n < 8 ? 2 : 5;
// One shape per colour, for those who cannot tell the colours apart (a setting, off at first); same order as COL
const SHAPES = ['M5 8.8C-2 4 2 .2 5 3 8-.2 12 4 5 8.8z', 'M0 5h10M5 0v10', 'M5 .6L9.6 9H.4z', 'M5 .4C7 3.4 8.4 5 8.4 6.5a3.4 3.4 0 01-6.8 0C1.600 5 3 3.400 5 .4z', 'M5 0l5 5-5 5-5-5z', 'M1 1h8v8H1z', 'M0 3h10M0 7h10', 'M5 0l1.500 3.400 3.500.4-2.600 2.400.7 3.600L5 8 1.900 9.800l.7-3.600L0 3.800l3.500-.4z', 'M5 5m-3.200 0a3.200 3.200 0 106.400 0a3.200 3.200 0 10-6.400 0', 'M7 .3A4.900 4.900 0 107 9.700 5.800 5.800 0 017 .3z'];
const SHAPE = ['kalp', 'artı', 'üçgen', 'damla', 'baklava', 'kare', 'çizgi', 'yıldız', 'halka', 'ay'];
const glyph = (p, c) => `<path d="${SHAPES[p]}" ${[1, 6, 8].includes(p) ? `fill="none" stroke="${c}" stroke-width="${p === 8 ? 2.2 : 2.4}"` : `fill="${c}"`}/>`;
const shape = p => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.3 -.3 10.6 10.6">${glyph(p, '#000')}</svg>`)}")`;
// The little cats above the board: the shape on a missing one's face, on a white badge beside a found one
const face = (r, on) => { const h = Art.head(col(r)[1], on); return S.signs ? h.replace(/<\/svg>$/, on ? `<circle cx="15.500" cy="13.500" r="8.300" fill="#fff"/><g transform="translate(10 8) scale(1.1)">${glyph(pal[r], '#24100c')}</g></svg>` : `<g transform="translate(6.500 7) scale(1.1)">${glyph(pal[r], '#24100c')}</g></svg>`) : h; };
const signs = () => { const b = $('board'); b.classList.toggle('signs', S.signs); b.style.setProperty('--z', Math.round((els[0]?.offsetWidth || 36) * .42) + 'px'); };
addEventListener('resize', () => { signs(); if (G) $('how').hidden = S.cur > 4 && !GENIS.matches; if (!$('say').hidden) sayYeri(); if (hint) applyYeri(); });
const col = r => COL[pal[r]];
const hit = (a, b) => Logic.attacks(n, reg, a, b), nCats = () => G.c.filter(v => v === 2).length;
// ---- sound, vibration
const beep = (a, b, d = .12, type = 'sine', at = 0, v = .12) => { if (!S.snd) return; try { EduKit.audio.init(); const ac = EduKit.audio.context(); if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch { /* ses yoksa oyun sessiz sürer */ } };
const buzz = p => { if (S.vib) try { navigator.vibrate?.(p); } catch { /* titreşim yok */ } };
const snd = { x: () => beep(640, 420, .06, 'triangle'), rub: () => beep(380, 520, .05, 'triangle'), cik: k => { const f = 1 + k * .06; for (const at of [.02, .13, .22]) beep(1150 * f, 1750 * f, .07, 'triangle', at, .1); }, no: () => { beep(300, 150, .22, 'square', 0, .05); beep(200, 80, .35, 'sawtooth', .2, .06); }, win: () => [[523, 0], [523, .14], [523, .24], [698, .36], [880, .52], [784, .7], [1047, .86]].forEach(([f, t]) => { beep(f, f, .24, 'sawtooth', t, .05); beep(f * 1.5, f * 1.5, .2, 'triangle', t, .05); }) };
// ---- cats
const cats = () => [...$('board').querySelectorAll('.cat:not(.ghost)')];
const act = (c, k, ms = 900) => { if (!c || calm) return; c.classList.remove(k); void c.getBoundingClientRect(); c.classList.add(k); setTimeout(() => c.classList.remove(k), ms); };
// ---- screen
const mini = (cat, xs, c) => `<svg viewBox="0 0 34 34" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => { const x = i % 3 * 11.500, y = (i / 3 | 0) * 11.500; return `<rect x="${x}" y="${y}" width="10.500" height="10.500" rx="1.500" fill="${xs.includes(i) || i === cat ? c : '#dfc3ab'}"/>${xs.includes(i) ? `<path d="M${x + 3} ${y + 3}l4.500 4.500m0-4.500l-4.500 4.500" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>` : ''}`; }).join('')}<svg x="${cat % 3 * 11.500 - .5}" y="${(cat / 3 | 0) * 11.500 - 1}" width="11.500" height="11.500" viewBox="0 0 24 22" style="width:11.5px;height:11.5px">${Art.yuz}</svg></svg>`;
$('rules').innerHTML = [['Her renkte 1 sincap', 4, [0, 1, 3, 7]], ['Satır ve sütunda 1 sincap', 1, [0, 2, 4, 7]], ['Sincaplar değemez', 4, [0, 1, 2, 3, 5, 6, 7, 8]]].map(([t, c, x]) => `<li>${mini(c, x, '#a8693d')}<span>${t}</span></li>`).join('');
// One short line under the buttons
// After help is used, a yes, or an opening hint, a slow second touch IN THE SAME PLACE must not press the button again
// or whatever has just appeared there. Touches elsewhere, and the board, never wait.
let quiet = 0, qx = 0, qy = 0, tx = -99, ty = -99, held = false; const hush = () => { quiet = performance.now() + 1400; qx = tx; qy = ty; };
document.addEventListener('pointerdown', e => { tx = e.clientX; ty = e.clientY; }, true);
for (const t of ['pointerdown', 'click']) document.addEventListener(t, e => { if (!e.isTrusted || !e.target.closest?.('.tools,#shade,#tip,#apply,#say') || (t === 'click' && !e.detail)) return; if (t === 'pointerdown') held = performance.now() < quiet && Math.hypot(tx - qx, ty - qy) < 45; if (held) { e.stopPropagation(); e.preventDefault(); } }, true);
// Geniş ekranda not düğmelerin altında, onların genişliğinde durur; tahtanın üstünü örtmez
const sayYeri = () => { const e = $('say'), a = document.querySelector('.tools').getBoundingClientRect(), g = GENIS.matches; e.style.left = g ? a.left + a.width / 2 + 'px' : ''; e.style.maxWidth = g ? a.width + 'px' : ''; const h = e.offsetHeight; e.style.top = !g && e.querySelector('.go') && innerHeight < 610 && innerWidth < innerHeight ? Math.max(8, $('rules').getBoundingClientRect().top) + 'px' : Math.max(8, Math.min(a.bottom + (g ? 14 : 28), innerHeight - h - 6)) + 'px'; };
const say = (t, ms = 5000, yes, act2) => { const e = $('say'); say.at = Date.now(); say.for = ''; e.textContent = t; if (yes) { const b = document.createElement('button'); b.className = 'go'; b.textContent = yes; b.onclick = e => { e.stopPropagation(); hush(); act2(); if (FARE.matches && !hint && !$('play').inert) foc(focus); }; e.append(b); } e.onclick = yes ? null : () => { e.hidden = true; }; e.hidden = false; sayYeri(); clearTimeout(say.t); say.t = setTimeout(() => e.hidden = true, ms); };
const chip = i => { const l = $('rules').children[i]; if (!l) return; l.classList.add('on'); chip.t = Date.now(); };
const unchip = () => { if (Date.now() - (chip.t || 0) > 1500) document.querySelectorAll('#rules .on,.c.clash').forEach(e => e.classList.remove('on', 'clash')); if (ask < 0 && Date.now() - (say.at || 0) > 1500) $('say').hidden = true; };
const drawLives = lost => { $('lives').innerHTML = [1, 2, 3].map(i => i <= G.h ? Art.palamut : Art.palamut.replace('<svg', `<svg class="${lost && i === G.h + 1 ? 'drop' : 'lost'}"`)).map((x, i) => i === 2 && G.h === 3 && G.help ? x.replace('<svg', '<svg class="help"') : x).join(''); $('lives').setAttribute('aria-label', `${G.h} palamut kaldı`); };
const got = r => G.c.some((v, k) => v === 2 && reg[k] === r);
// Found cats first, then the colours still missing; `late` is a colour whose comet is still in the air
const drawFound = (late = new Set()) => { $('found').innerHTML = Array.from({ length: n }, (_, r) => r).map(r => [r, got(r) && !late.has(r)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([r, on]) => face(r, on).replace('<svg', `<svg data-r="${r}"`)).join(''); };
const name = k => els[k].setAttribute('aria-label', `${(k / n | 0) + 1}. satır, ${k % n + 1}. sütun, ${col(reg[k])[0]}, ${['boş', 'çarpı', 'sincap', 'yanlış'][G.c[k]]}`);
const draw = (step = 0) => { let w = 0;
 els.forEach((e, k) => { const v = G.c[k];
  if (e._v !== v) { const old = e.querySelector('.m:not(.bad)'), first = e._v === undefined;
   if (!v && old && !calm) { old.classList.add('gone'); setTimeout(() => old.remove(), 220); } else e.innerHTML = v === 2 ? Art.live(-(k * 1.7 % 5)) : v ? Art.mark(v === 3, first ? -900 : step * w++) : '';
   e._v = v; }
  name(k); });
 $('num').textContent = S.cur + 1; $('undo').disabled = !(G.u.length || G.miss) || over;
 $('mouse').innerHTML = Art.mouse + `<span>${G.m}</span>`; $('mouse').disabled = !G.m || over;
 $('find').innerHTML = Art.cat(4) + `<span>${G.f}</span>`; $('find').disabled = over; $('find').classList.toggle('none', !G.f);
};
let shown = 0; const score = jump => { const a = shown, b = G.s, t0 = performance.now(); shown = b; if (jump || calm) return $('score').textContent = b; const f = t => { if (shown !== b) return; const q = Math.min(1, (t - t0) / 600); $('score').textContent = Math.round(a + (b - a) * q); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
// The level on the big button: the one being played, else the last unfinished one if this was only looked at
const target = () => S.game ? (used(S.game) ? S.cur : S.games.at(-1)?.[0] ?? S.cur) : upcoming(S.cur);
const home = () => { unhint(); unask(); pending = null; $('say').hidden = true; seq++; Art.clear(); $('streak').hidden = $('end').hidden = true; $('play').inert = false; $('play').hidden = true; $('home').hidden = false; document.body.classList.remove('playing'); const i = target(); $('start').textContent = `Bölüm ${i + 1}`; $('start').dataset.tier = TIER[DIFF[i]]; $('start').classList.toggle('hard', DIFF[i] >= 3); };
const board = (i, v) => { const l = [...LEVELS[i]].map(Number), m = Math.sqrt(l.length); return Logic.turn(m, l, v); };
// After a failed try the level comes back with its cats elsewhere: the view that keeps the fewest in place
const reshuffle = i => { const now = S.turn[i] || 0, m = Math.sqrt(LEVELS[i].length), cats = v => Logic.solve(m, board(i, v), 1)[0], a = cats(now);
 const l = [0, 1, 2, 3, 4, 5, 6, 7].filter(v => v !== now).map(v => [cats(v).filter((c, r) => c === a[r]).length + ((S.seen[i] || 0) >> v & 1) / 2 + Math.random() / 3, v]).sort((p, q) => p[0] - q[0]); S.seen[i] = (S.seen[i] || 0) | 1 << now; if (S.seen[i] === 255) S.seen[i] = 0; S.turn[i] = l[0][1]; };
// Up to 20 unfinished boards wait until their level is opened again
const stash = () => { const g = S.game; S.games = S.games.filter(x => x[0] !== S.cur); if (used(g)) S.games = [...S.games, [S.cur, { ...g, u: g.u.slice(-10) }]].slice(-20); S.game = null; };
// keep: go on where this level was left; otherwise it starts afresh
const load = (i, keep) => { let moved = false; unask(); pending = null; late.clear(); clearTimeout(celebrate.t); $('rules').querySelectorAll('.on').forEach(e => e.classList.remove('on'));
 if (S.game && (!S.game.h || ((S.game.h < 3 || S.game.help) && !keep && i === S.cur))) { reshuffle(S.cur); moved = i === S.cur; S.game = null; }
 if (i !== S.cur) stash();
 if (keep) S.game ??= S.games.find(x => x[0] === i)?.[1] || null; else S.game = null; S.games = S.games.filter(x => x[0] !== i);
 if (!S.game && !moved && S.done[i]) { reshuffle(i); moved = true; } // played before: the same puzzle with its cats elsewhere
 S.cur = i; reg = board(i, S.turn[i] || 0); n = Math.sqrt(reg.length); sol = Logic.solve(n, reg, 1)[0]; pal = paint(n, reg, i + (S.turn[i] || 0) * 3); opened = performance.now(); over = false; hint = null; focus = 0; seq++; Art.clear();
 keep = !!S.game && S.game.c.length === n * n; if (keep) S.game.f = Math.min(S.game.f, finds(n)); if (!keep) { S.game = { c: Array(n * n).fill(0), h: 3, t: 0, s: 0, combo: 0, best: 0, f: finds(n), m: 2, last: 0, help: false, u: [] }; if (i < 10) { const own = board(i, 0), r = i * 2 % n, at = r * n + Logic.solve(n, own, 1)[0][r]; S.game.c[Logic.turn(n, own.map((_, k) => k === at), S.turn[i] || 0).indexOf(true)] = 2; } }
 G = S.game; $('home').hidden = $('end').hidden = true; $('play').hidden = false; $('play').inert = false; document.body.classList.add('playing');
 const b = $('board'); b.className = ''; b.style.gridTemplate = `repeat(${n},minmax(0,1fr))/repeat(${n},minmax(0,1fr))`;
 b.innerHTML = reg.map((g, k) => `<div class="c" role="gridcell" tabindex="${k ? -1 : 0}" style="--k:${col(g)[1]};--n:${n - 1 - (k / n | 0) + k % n}"></div>`).join(''); [...b.children].forEach((e, k) => e.style.setProperty('--s', shape(pal[reg[k]])));
 els = [...b.children]; signs(); $('how').hidden = i > 4 && !GENIS.matches; if (FARE.matches) foc(0); G.m ??= 2; draw(); score(true); drawLives(); drawFound(); document.querySelectorAll('#thumb,#half,#banner').forEach(e => e.remove()); $('wrap').className = ''; $('cheer').className = $('cheer').textContent = ''; clearTimeout(cheer.t); clearTimeout(praise.t); $('say').hidden = true; if (moved) say('Sincaplar yer değiştirdi!'); $('hardTag').hidden = false; $('hardTag').innerHTML = `Zorluk ${RATE[i]}<b>${TIER[DIFF[i]]}</b>`; save(); intro(keep);
};
const later = (f, ms) => { const q = seq; setTimeout(() => { if (q === seq) f(); }, ms); };
// Opening: tiles roll in, a picture board lights its number, then the streak badge and the hard banner
const TIER = ['Başlangıç', 'Kolay', 'Orta', 'Zor', 'Uzman'];
// What each stage asks of the player for the first time
const NEED = ['', 'Artık bir sincabın hangi kareleri kapatacağını da düşün.', 'İki renk yalnızca aynı iki satıra sığıyorsa o satırlar onlarındır. Artık ikilileri ara.', 'İkili düşünmeyi art arda yapman gerekecek.', 'Şimdi aynı şeyi üç renk ve üç satır ya da sütunla dene.'];
const intro = keep => { let t = 300 + n * 92 + 420; $('rules').classList.add('intro'); later(() => $('rules').classList.remove('intro'), t + 500);
 els.forEach(e => later(() => e.style.animation = 'none', t)); if (keep && G.c.some(v => v === 1)) return;
 if (PICS.has(S.cur) && !S.turn[S.cur]) { later(() => { const d = String(S.cur < 99 ? S.cur + 1 : (S.cur + 1) / 10).length; els.forEach((e, k) => { if (reg[k] < d) { e.style.animation = ''; e.classList.add('digit'); later(() => { e.classList.remove('digit'); e.style.animation = 'none'; }, 1500); } }); }, t); t += 1600; }
 if (S.streak > 1 && (S.streak % 5 === 0 || S.streak === 3) && S.told !== S.streak) { S.told = S.streak; save(); later(() => { $('streak').innerHTML = Art.paw(S.streak) + `<div><b>${S.streak}</b> bölüm üst üste kazandın!</div>`; $('streak').hidden = false; beep(660, 990, .2, 'triangle'); later(() => $('streak').hidden = true, 1700); }, t); t += 1900; }
 if (S.cur && DIFF[S.cur] !== DIFF[S.cur - 1]) later(() => { const b = document.createElement('div'); b.id = 'banner'; b.innerHTML = `<b>${Art.flame}${TIER[DIFF[S.cur]]}</b>${NEED[DIFF[S.cur]]}`; $('wrap').append(b); later(() => b.remove(), 2700); }, t); };
$('streak').onclick = () => $('streak').hidden = true;
// ---- play
// Undo changes X marks only: found cats and orange X's stay
const back = () => { const p = G.u.pop(); if (p) G.c = G.c.map((v, k) => v > 1 ? v : +p[k] > 1 ? 0 : +p[k]); };
const push = () => { G.u.push(G.c.join('')); if (G.u.length > 80) G.u.shift(); };
const tapFx = k => { const e = els[k]; e.classList.remove('tap'); void e.offsetWidth; e.classList.add('tap'); };
const mid = k => { const r = els[k].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; };
const cheer = (t, c0) => { const c = $('cheer'), w = $('wrap'); w.style.setProperty('--gc', c0); w.classList.add('lit'); clearTimeout(cheer.t); cheer.t = setTimeout(() => w.classList.remove('lit'), 1150); c.textContent = t; c.classList.remove('go2'); void c.offsetWidth; c.classList.add('go2'); };
// Rows, columns and colours that have their cat and no empty square left
const full = () => { const f = new Set(); for (let i = 0; i < n; i++) { const t = { r: 0, c: 0, g: 0 }; for (let k = 0; k < n * n; k++) if (G.c[k] === 2) { if ((k / n | 0) === i) t.r = 1; if (k % n === i) t.c = 1; if (reg[k] === i) t.g = 1; } for (let k = 0; k < n * n; k++) if (!G.c[k]) { if ((k / n | 0) === i) t.r = 0; if (k % n === i) t.c = 0; if (reg[k] === i) t.g = 0; } for (const u in t) if (t[u]) f.add(u + i); } return f; };
const inU = (u, k) => +u.slice(1) === (u[0] === 'r' ? k / n | 0 : u[0] === 'c' ? k % n : reg[k]);
const label = (k, t, cls) => { const e = els[k], d = document.createElement('div'); d.className = cls; d.textContent = t; $('board').append(d); const w = d.offsetWidth / 2, B = $('board').offsetWidth; d.style.left = Math.max(w - 8, Math.min(B - w + 8, e.offsetLeft + e.offsetWidth / 2)) + 'px'; d.style.top = e.offsetTop + (cls === 'clear' ? e.offsetHeight * .92 : 0) + 'px'; setTimeout(() => d.remove(), 1150); };
const swell = (e, delay = 0) => e.animate([{}, { offset: .35, transform: 'scale(1.1)', filter: 'brightness(1.12)', boxShadow: '0 0 5px 1px #fff38a' }, {}], { duration: 550, delay, easing: 'ease-out' });
// Freshly completed lines swell outwards from the square that completed them
const celebrate = (before, k, extra = [], text) => { const fresh = [...full()].filter(u => !before.has(u)); if (fresh.length || text) label(k, text || 'Temiz!', 'clear'); if (fresh.length) [784, 988, 1175].forEach((f, i) => beep(f, f, .09, 'triangle', i * .06, .06));
 if (!calm) els.forEach((e, j) => { if (j === k || ![...fresh, ...extra].some(u => inU(u, j))) return; swell(e, Math.max(Math.abs((j / n | 0) - (k / n | 0)), Math.abs(j % n - k % n)) * 55); }); };
// Your X's squeezed a colour into one line: its last squares swell. It looks only at the marks, never at the solution.
const praise = () => { G.th ??= []; if (over) return; for (let r = 0; r < n; r++) { if (G.th.includes(r) || got(r)) continue; const l = []; let all = 0; reg.forEach((g, k) => { if (g === r) { all++; if (!G.c[k]) l.push(k); } }); if (l.length < 2 || l.length === all) continue; if (l.every(k => k % n === l[0] % n) || l.every(k => (k / n | 0) === (l[0] / n | 0))) { G.th.push(r); beep(620, 820, .1, 'sine', 0, .06); if (!calm) l.forEach(k => swell(els[k])); return; } } };
// A thumbs up when you had crossed out every other square of the colour, row or column before placing the cat
const thumbs = k => { const e = els[k], d = document.createElement('div'); $('thumb')?.remove(); d.id = 'thumb'; d.innerHTML = `<span>${Art.thumb}</span>`; d.style.left = e.offsetLeft + e.offsetWidth * (k % n < n - 1 ? 1.1 : -.1) + 'px'; d.style.top = e.offsetTop + e.offsetHeight * .9 + 'px'; $('wrap').append(d); setTimeout(() => d.remove(), 1150); };
const WORDS = [['Güzel!', '#5f9fb8'], ['Mükemmel!', '#1f9fc4'], ['Harika!', '#4a72e0'], ['Müthiş!', '#c79a00'], ['İnanılmaz!', '#e0701c']];
const late = new Set();
const put = (k, own) => {
 if (over || G.c[k] > 1) return; clearTimeout(praise.t); clearTimeout(celebrate.t); pending = null; $('say').hidden = true; $('thumb')?.remove(); G.miss = false; const e = els[k], [x, y, w] = mid(k), before = full();
 e.style.animation = 'none';
 if (sol[k / n | 0] !== k % n) {
  // The square turns red, its X becomes a heart, the heart breaks, an orange X stays
  const o = G.c.findIndex((v, j) => v === 2 && hit(j, k)); G.h--; G.combo = 0; G.c[k] = 3; name(k); e._v = 3; e.classList.add('red'); e.innerHTML = Art.mark(false) + Art.heart; snd.no(); buzz([40, 60, 40]);
  G.miss = true; $('undo').disabled = false; later(() => drawLives(true), 850); later(drawLives, 1800); if (o >= 0) chip(reg[o] === reg[k] ? 0 : (o / n | 0) === (k / n | 0) || o % n === k % n ? 1 : 2);
  if (o >= 0) { els[o].classList.add('clash'); act(els[o].querySelector('.cat'), 'hop', 550); }
  missAt = performance.now(); why = o < 0 ? 'Kural bozulmadı ama sincap burada değil.' : reg[o] === reg[k] ? 'Bu renkte zaten sincap var.' : (o / n | 0) === (k / n | 0) ? 'Bu satırda zaten sincap var.' : o % n === k % n ? 'Bu sütunda zaten sincap var.' : 'Sincaplar birbirine değemez.'; say(why + (G.help && G.h === 2 ? ' Soluk palamut gitti.' : ' Bir palamut gitti.'), 7000);
  later(() => e.querySelector('.heart')?.classList.add('bye'), 1400); later(() => { e.classList.remove('red'); e.innerHTML = Art.mark(true); }, 1600); if (!G.h) { over = true; S.streak = 0; later(lose, 2500); }
 } else {
  const allMarked = G.c.every((v, j) => v || j === k); const cornered = own && ['r' + (k / n | 0), 'c' + k % n, 'g' + reg[k]].some(u => { const l = G.c.filter((_, j) => j !== k && inU(u, j)); return l.length && l.every(v => v); }); G.c[k] = 2; if (own) G.combo++; if (own) S.own++; if (cornered && !calm) later(() => thumbs(k), 500); G.best = Math.max(G.best, G.combo);
  const quick = Math.max(0, 300 - (G.t - G.last) * 12), p = own ? 480 + G.combo * 130 + quick : 100; G.last = G.t; G.s += p; late.add(reg[k]); draw(); score();
  const c = e.querySelector('.cat'); act(c, 'born', 950); e.classList.add('glow'); later(() => e.classList.remove('glow'), 1250); label(k, '+' + p, 'plus');
  if (!calm) { Art.shards(x, y, w, col(reg[k])[1]); Art.burst(x, y, 'spark', 10, ['#ffe94d', '#fff', '#ffb93d'], w * 3.4, w * .14); }
  snd.cik(G.combo); buzz(25); const left = n - nCats(); celebrate(before, k, ['g' + reg[k]], !left && allMarked ? 'Kusursuz işaret!' : '');
  if (own && G.combo > 2) { cheer(...WORDS[Math.min(4, G.combo - 3)]); if (!calm && G.combo % 2) Art.paws(); }
  else if (left === n >> 1 && !calm) { const h = document.createElement('div'); h.id = 'half'; h.innerHTML = Art.cat(4) + '%50 tamamlandı!'; $('wrap').append(h); setTimeout(() => h.remove(), 1800); }
  const r = reg[k], g = G, q = seq, land = () => { late.delete(r); if (g !== G || q !== seq) return; const s = $('found').querySelector(`[data-r="${r}"]`), b = s?.getBoundingClientRect(); if (s) { s.outerHTML = face(r, true).replace('<svg', `<svg class="new" data-r="${r}"`); if (!calm) Art.burst(b.x + b.width / 2, b.y + 6, 'spark', 7, ['#ffe100', '#ffd34d'], 110, 7); } beep(1200, 1600, .08, 'sine', 0, .06); later(() => drawFound(late), 520); };
  later(() => { const s = $('found').querySelector(`[data-r="${r}"]`)?.getBoundingClientRect(); if (calm || !s) return land(); act(c, 'gold', 130); Art.comet(x, y, s.x + s.width / 2, s.y + s.height / 2, w, land); }, 1050);
  if (!left) win();
 }
 save();
};
const endCard = (cls, title, art, body) => { const e = $('end'); e.className = cls; e.innerHTML = `<h2 id="eT">${title}</h2><div class="stage">${art}</div>${body}`; e.hidden = false; e._t = performance.now(); $('say').hidden = true; $('play').inert = true; e.scrollTop = 0; e.querySelector('.go').focus({ preventScroll: true }); };
const lose = () => endCard('lose', 'Palamutlar bitti', Art.cat('sad'), `<p>Son yanlış: ${why}</p><p>Yeniden deneyince sincaplar başka yerlerde olacak!</p><button class="go" data-do="again">Yeniden dene</button><button class="alt" data-do="map">Bölümler</button>`);
// Sitenin kuralı: ara bölümde düğme beklenmez. Kutlama ekranı durur, sıradaki bölüm geri sayımla kendiliğinden açılır; ekrana dokunan ya da tuşa basan saymayı durdurur.
let sayim = 0; const saymaDur = () => { sayim = 0; $('end').querySelector('.go i')?.remove(); };
const kendiliginden = () => { if (Object.keys(S.done).length >= LEVELS.length) return; const d = $('end').querySelector('[data-do="next"]'), i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); d.append(i); sayim = 7; const say1 = () => { if (!sayim) return; if (!document.hidden && --sayim === 0) return d.click(); i.textContent = sayim; later(say1, 1000); }; say1(); };
for (const t of ['pointerdown', 'keydown']) $('end').addEventListener(t, saymaDur, true);
const win = () => {
 over = true; const i = S.cur, g = G, o = S.done[i]; S.streak++; S.done[i] = [Math.max(g.help ? Math.min(2, g.h) : g.h, o?.[0] || 0), Math.min(g.t, o?.[1] || 1e9)]; S.game = null; save(); const fish = Math.max(1, g.help ? Math.min(2, g.h) : g.h), q0 = seq; let shownEnd = false;
 cats().forEach(c => { if (!c.classList.contains('born')) act(c, 'big', 1700); }); // everyone puffs up, then every colour ripples in turn
 if (!calm) for (let r = 0; r < n; r++) later(() => els.forEach((e, k) => { if (reg[k] === r) { swell(e); } }), 1200 + r * 70);
 const card = () => { if (shownEnd || q0 !== seq) return; shownEnd = true; removeEventListener('pointerdown', skip, true); snd.win(); buzz([30, 40, 30, 40, 80]); const hard = DIFF[i] >= 3;
  endCard('', g.h === 3 && !g.help ? pick(['Kusursuz!', 'Yüce!', 'Mükemmel!']) : pick(['Harika!', 'Aferin!', 'Şahane!', 'Akıllıca!']), Art.band, `<p>${g.h === 3 && !g.help ? hard ? 'Bu zorlu bulmacada kusursuz gezindin!' : pick(['Hiç hata yok! Mantığın jilet gibi.', 'Tek palamut bile düşmedi!', 'Sincaplar senden saklanamıyor.', 'Tertemiz bir çözüm.', 'Gözünden hiçbir şey kaçmıyor.', 'Bu sefer hiç yanılmadın!']) : g.help ? 'Biraz yardımla bütün sincapları buldun.' : 'Bütün sincapları buldun!'}</p><div class="got" role="img" aria-label="${fish} palamut kazandın">${[1, 2, 3].map(x => x <= fish ? Art.palamut : Art.palamut.replace('<svg', '<svg class="lost"')).join('')}</div>${g.help && g.h === 3 ? '<small>Yardımsız bitirirsen 3 palamut!</small>' : ''}<dl><div><dt>Süre</dt><dd>${fmt(g.t)}</dd></div><div><dt>Skor</dt><dd>${g.s}</dd></div><div><dt>Sincap serisi</dt><dd>${g.best}</dd></div></dl><button class="go" data-do="next">Bölüm ${upcoming(i + 1) + 1}</button><div class="row"><button class="alt" data-do="again">Tekrar oyna</button><button class="alt" data-do="map">Bölümler</button></div>`); kendiliginden();
  if (!calm) later(() => { const b = $('end').querySelector('.stage').getBoundingClientRect(); Art.pop(b.x + b.width * .84, b.y + b.height * .12); Art.party(); beep(180, 60, .18, 'square', 0, .08); }, 700); };
 // The party runs 2.5 s; a tap after the first moment goes straight on
 const t0 = performance.now(), skip = e => { if (q0 !== seq) return removeEventListener('pointerdown', skip, true); if (performance.now() - t0 > 900 && !e.target.closest('.bar')) card(); }; addEventListener('pointerdown', skip, true); later(card, 2500);
};
$('end').onclick = e => { const d = e.target.closest('[data-do]')?.dataset.do; if (!d || performance.now() - $('end')._t < 600) return; Art.clear(); if (d === 'map') { home(); showMap(); } else load(d === 'next' ? upcoming(S.cur + 1) : S.cur, d === 'next'); };
// ---- hints: dim the board, light the squares, explain
const U = ([t, a], loc) => { const l = t === 'region' ? a.map(r => col(r)[0] + (S.signs ? ` (${SHAPE[pal[r]]})` : '')) : [...a].sort((x, y) => x - y).map(i => i + 1 + '.'), s = l.length > 1 ? l.slice(0, -1).join(', ') + ' ve ' + l.at(-1) : l[0]; return s + ' ' + { region: ['renk', 'renkte'], row: ['satır', 'satırda'], col: ['sütun', 'sütunda'] }[t][+!!loc]; };
const cap = s => s[0].toLocaleUpperCase('tr') + s.slice(1);
const unhint = () => { if (!hint) return; for (const e of els) { e.classList.remove('lit', 'why', 'kill', 'area'); e.querySelectorAll('.ghost').forEach(x => x.remove()); } hint = null; document.body.classList.remove('hinting'); $('shade').hidden = $('tip').hidden = $('apply').hidden = true; };
// Geniş ekranda ipucu tahtanın yanında açılır, "Uygula" yazının hemen altında durur
const applyYeri = () => { $('apply').style.top = GENIS.matches ? $('tip').offsetHeight + 14 + 'px' : ''; };
const showHint = (h, t) => { unhint(); $('say').hidden = true; hint = h; hush(); document.body.classList.add('hinting'); $('shade').hidden = $('tip').hidden = $('apply').hidden = false; $('tip').textContent = t; applyYeri(); if (h.unit?.[0] === 'region' && h.place !== undefined) reg.forEach((g, k) => { if (h.unit[1].includes(g)) els[k].classList.add('area'); });
 h.why?.forEach(k => els[k].classList.add('lit', 'why')); h.kill?.forEach(k => { els[k].classList.add('lit', 'kill'); els[k].insertAdjacentHTML('beforeend', Art.x().replace('class="x"', 'class="x ghost"')); });
 if (h.place !== undefined) { els[h.place].classList.add('lit'); els[h.place].insertAdjacentHTML('beforeend', Art.cat(0, 'ghost')); } $('apply').focus({ preventScroll: true }); };
// Help costs the third fish. The first three times the price is named before it is paid; the row of fish shows it.
const helped = () => { const first = !G.help; G.help = true; if (first) drawLives(); };
let paid = false; const price = b => { if (G.help || G.h < 3 || S.price > 2) return false; if (paid) { paid = false; S.price++; return false; }
 if (say.for === b && !$('say').hidden) { if (Date.now() - say.at > 1000) $('say').hidden = true; return true; } // only the button buys; the same tool again means no
 say({ hint: 'İpucu alırsan', mouse: '2 çarpı alırsan', find: 'Zıp buldurursan' }[b] + ' en çok 2 palamut kazanırsın.', 6e5, 'Evet, al', () => { $('say').hidden = true; paid = true; $(b).click(); paid = false; }); say.for = b; return true; };
const early = () => performance.now() - opened < 900;
$('hint').onclick = () => {
 if (over || early()) return; unask(); if (price('hint')) return; clearTimeout(celebrate.t); pending = null; helped(); save();
 const bad = G.c.findIndex((v, k) => v === 1 && sol[k / n | 0] === k % n); if (bad >= 0) return showHint({ fix: bad, why: [bad] }, 'Bu çarpı yanlış yerde: sincap tam burada. Çarpıyı kaldıralım.');
 const cat = G.c.map((v, j) => j).filter(j => G.c[j] === 2), seen = G.c.map((v, k) => k).filter(k => !G.c[k] && cat.some(j => hit(j, k)));
 if (seen.length) { const why = cat.filter(j => seen.some(k => hit(j, k))); return showHint({ why, kill: seen }, `${why.length > 1 ? 'Bu sincaplarla' : 'Bu sincapla'} aynı satırda, sütunda ya da renkte olan ve ${why.length > 1 ? 'onlara' : 'ona'} değen karelerde başka sincap olamaz. Hepsini ele.`); }
 const h = Logic.step(n, reg, G.c.map(v => !v), true); if (!h) { const r = sol.findIndex((c, r) => G.c[r * n + c] !== 2); return showHint({ place: r * n + sol[r] }, 'Burada bir sincap var.'); }
 const m = h.unit[1].length; showHint(h, h.place !== undefined ? `${cap(U(h.unit, 1))} tek boş yer kaldı. Sincap burada!` : h.rank === 3 ? `${h.kill.length > 1 ? 'Parlayan çarpılardan birine' : 'Parlayan çarpının yerine'} sincap koyarsan ${U(h.unit, 1)} hiç yer kalmaz: çerçeveli karelerin hepsi kapanır. ${h.kill.length > 1 ? 'Çarpılı kareleri' : 'Çarpılı kareyi'} ele.` : h.unit[0] !== 'region' ? (m === 1 ? `${cap(U(h.unit, 1))} boş kalan yerlerin hepsi ${U(h.in, 1)}, yani o rengin sincabı burada olacak. Rengin öteki karelerini ele.` : `${cap(U(h.unit, 1))} boş kalan kareler yalnızca ${U(h.in).replace(/ renk$/, '')}. Buradaki ${m} sincap bu ${m} rengin sincabı olacak: renklerin öteki karelerini ele.`) : m === 1 ? `${cap(U(h.unit, 1))} kalan yerlerin hepsi ${U(h.in, 1)}, yani sincabı mutlaka orada. Oradaki öteki kareleri ele.` : `${cap(U(h.unit)).replace(/ renk$/, '')} sincaplar yalnızca ${U(h.in, 1)} durabilir. ${m} sincap oradaki ${m} yeri doldurur, başkasına yer kalmaz. Oradaki öteki kareleri ele.`);
};
$('apply').onclick = () => { const h = hint; if (!h) return; unhint(); hush(); if (FARE.matches) foc(focus); const before = full(); if (h.place !== undefined) return put(h.place); push(); if (h.fix !== undefined) G.c[h.fix] = 0; else h.kill.forEach((k, i) => { G.c[k] = 1; }); snd.x(); draw(35); if (h.kill) later(() => celebrate(before, h.kill.at(-1)), h.kill.length * 35 + 200); save(); };
$('shade').onclick = $('tip').onclick = unhint;
// Mouse: scurries over the board and crosses out two random squares that cannot hold a cat
$('mouse').onclick = () => { if (over || !G.m || hint || early()) return; unask(); const l = G.c.map((v, k) => k).filter(k => !G.c[k] && sol[k / n | 0] !== k % n); if (!l.length) return say('Elenecek boş kare kalmadı.'); if (price('mouse')) return; hush(); G.m--; helped(); G.miss = 'mouse'; $('say').hidden = true; const before = full(), t = []; while (t.length < 2 && l.length) t.push(l.splice(Math.random() * l.length | 0, 1)[0]); t.sort((a, b) => a - b); t.forEach(k => G.c[k] = 1); G.u = G.u.map(u => [...u].map((v, k) => t.includes(k) ? 1 : v).join('')); draw(130); t.forEach((k, i) => later(() => { snd.x(); if (!calm) { const [x, y, w] = mid(k); Art.burst(x, y, 'puff', 5, ['#fff', '#d5d8dc'], w * 1.4, w * .16); } }, i * 130)); later(() => celebrate(before, t.at(-1)), 900); save(); };
$('find').onclick = () => { if (over || hint || early()) return; unask(); if (!G.f) return say('Zıp bul hakkın bitti. İpucu hâlâ var.'); if (price('find')) return; const l = sol.map((c, r) => r * n + c).filter(k => G.c[k] !== 2), wide = l.filter(k => reg.some((g, j) => g === reg[k] && j !== k && !G.c[j])); unask(); G.f--; helped(); put(pick(wide.length ? wide : l)); draw(); hush(); };
$('undo').onclick = () => { if (over || !(G.u.length || G.miss || ask >= 0)) return; if (unask() >= 0) return draw(); if (G.miss) { const m = G.miss === 'mouse'; G.miss = false; draw(); return say((m ? 'Farenin çarpıları kalır.' : 'Kaybolan palamut geri gelmez.') + (G.u.length ? ' Bir daha basarsan son işaretini geri alırım.' : '')); } const was = G.c.join(''); while (G.u.length && G.c.join('') === was) back(); draw(); snd.rub(); save(); };
// ---- pointer: tap = X on/off, drag = paint, double tap = cat
let drag = null, lastK = -1, lastT = 0, lastV = 0, ask = -1;
const unask = () => { if (ask < 0) return -1; const k = ask; ask = -1; els[k]?.querySelectorAll('.ghost').forEach(e => e.remove()); $('say').hidden = true; return k; };
// A quick double tap is a cat at once. Up to MID it is asked first, for everyone; up to SLOW it is asked until three
// quick ones have been seen, later when it is tried twice on the same square. Only the
// button says yes; every touch on the board keeps its usual meaning. So correcting an X never costs a fish.
const FAST = 320, MID = 500, SLOW = 1500; let slowK = -1, missAt = 0, askAt = 0, why = '', pending = null;
const question = (k, geri = true) => { if (geri) back(); draw(); ask = k; $('undo').disabled = false; els[k].insertAdjacentHTML('beforeend', Art.cat(0, 'ghost')); askAt = performance.now(); say('Buraya sincap koyayım mı?', 6e5, 'Evet, koy', () => { const k = unask(); if (k >= 0) put(k, true); }); save(); };
const at = (x, y) => { const f = els[0].getBoundingClientRect(), l = els.at(-1).getBoundingClientRect(), s = (l.right - f.left) / n, c = Math.floor((x - f.left) / s), r = Math.floor((y - f.top) / s); return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c; };
const foc = k => { els[focus].tabIndex = -1; focus = k; els[k].tabIndex = 0; els[k].focus({ preventScroll: true }); };
const mark = (k, v) => { if (k < 0 || G.c[k] > 1 || G.c[k] === v) return; G.c[k] = v; tapFx(k); v ? snd.x() : snd.rub(); buzz(8); draw(); };
// Tek hamlede sincap: sağ tık ya da Enter. "Önce sor" ayarı açıksa sorar.
const sincap = k => { if (over || G.c[k] > 1) return; if (S.ask) return question(k, false); put(k, true); };
$('board').addEventListener('contextmenu', e => e.preventDefault());
$('board').addEventListener('pointerdown', e => {
 if (drag && e.pointerType === 'mouse') drag = null; // düğme pencerenin dışında bırakılmış
 if (e.button === 2 && !hint) { const k = at(e.clientX, e.clientY); if (over || drag || k < 0 || performance.now() - opened < 420 + n * 92) return; e.preventDefault(); $('banner')?.remove(); $('streak').hidden = true; lastK = -1; if (pending) { clearTimeout(celebrate.t); const f = pending; pending = null; f(); } unchip(); foc(k); if (unask() >= 0) draw(); return sincap(k); }
 if (hint) { lastK = -1; return unhint(); } if (over || e.button > 0 || drag) return; const k = at(e.clientX, e.clientY); if (k < 0) return; e.preventDefault(); $('banner')?.remove(); $('streak').hidden = true;
 if (performance.now() - opened < 420 + (n - 1 - (k / n | 0) + k % n) * 46) return; // this tile is not on the table yet
 if (say.for) $('say').hidden = true; unchip(); if (G.miss) { G.miss = false; $('undo').disabled = !G.u.length; } foc(k); if (ask === k && performance.now() - askAt > 1200) return act($('say').querySelector('.go'), 'hop', 550); if (unask() >= 0) draw();
 const gap = e.timeStamp - lastT, same = k === lastK, dbl = same && gap < FAST, slow = same && !dbl && gap < SLOW && G.c[k] < 2 && lastV !== G.c[k]; lastT = e.timeStamp; lastV = G.c[k]; lastK = k;
 if (pending) { clearTimeout(celebrate.t); const f = pending; pending = null; if (!same) f(); }
 if (dbl) { lastK = -1; if (G.c[k] < 2) { if (performance.now() - missAt < 500 && sol[k / n | 0] !== k % n) { back(); draw(); act(els[k], 'nope', 320); return save(); } S.fast++; if (S.ask) return question(k); back(); put(k, true); } return; }
 if (slow) { if (gap < MID || S.fast < 3 || slowK === k) { if (gap >= MID) S.fast = 0; lastK = slowK = -1; return question(k); } slowK = k; }
 if (G.c[k] > 1) { const c = els[k].querySelector('.cat'); act(c, 'hop', 550); if (c) snd.cik(3); return; }
 push(); drag = { full: full(), v: G.c[k] ? 0 : 1, id: e.pointerId, x: e.clientX, y: e.clientY, k }; mark(k, drag.v); });
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y), m = Math.ceil(d / 8);
 for (let i = 1; i <= m; i++) { const k = at(drag.x + (e.clientX - drag.x) * i / m, drag.y + (e.clientY - drag.y) * i / m); if (k >= 0 && k !== drag.k) { drag.k = k; drag.moved = true; lastK = -1; mark(k, drag.v); } } drag.x = e.clientX; drag.y = e.clientY; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (drag?.id === e.pointerId) { const d = drag; drag = null; save(); if (d.v) { clearTimeout(celebrate.t); const g = G; pending = () => { pending = null; if (g !== G || over || $('play').hidden) return; celebrate(d.full, d.k); if (!S.note && !S.own && G.c[d.k] === 1 && $('say').hidden) { S.note = 1; say('Bu senin notun: “burada sincap yok”. Sincap koymak için ' + (FARE.matches ? 'çift tıkla ya da sağ tıkla.' : 'çift dokun.'), 5000); } }; celebrate.t = setTimeout(() => pending?.(), d.moved ? 0 : MID + 20); clearTimeout(praise.t); praise.t = setTimeout(() => { if (!$('play').hidden) praise(); }, 420); } } });
$('board').addEventListener('keydown', e => { const r = focus / n | 0, c = focus % n, m = { ArrowUp: r && -n, ArrowDown: r < n - 1 && n, ArrowLeft: c && -1, ArrowRight: c < n - 1 && 1 }[e.key];
 if (m !== undefined) { e.preventDefault(); if (m && !hint) foc(focus + m); } else if (over || hint || e.ctrlKey || e.metaKey) return;
 else if (e.key === 'Enter') { e.preventDefault(); if (unask() >= 0) draw(); if (!e.repeat) sincap(focus); } else if ((e.key === ' ' || e.key.toLowerCase() === 'x') && G.c[focus] < 2) { e.preventDefault(); unask(); push(); const b = full(); mark(focus, G.c[focus] ? 0 : 1); celebrate(b, focus); save(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && hint) { unhint(); foc(focus); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !hint && !$('play').hidden) { e.preventDefault(); $('undo').click(); } });
// Tuşlar: İ ipucu, F fare, B Zıp bul, G (ya da Z) geri al; ok tuşu tahtaya döner. Soru çıkarsa odak "Evet"e geçer: Enter onaylar.
const TUS = { i: 'hint', ı: 'hint', f: 'mouse', b: 'find', g: 'undo', z: 'undo' };
addEventListener('keydown', e => {
 if ($('play').hidden || $('play').inert || hint || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
 if (e.key.startsWith('Arrow')) { if (!$('board').contains(document.activeElement)) { e.preventDefault(); foc(focus); } return; }
 const b = TUS[e.key.toLocaleLowerCase('tr')]; if (!b || e.repeat || $(b).disabled) return; e.preventDefault(); $(b).click();
 if (!$('say').hidden) $('say').querySelector('.go')?.focus({ preventScroll: true }); });
const nasil = () => { $('how').innerHTML = FARE.matches ? '<span><b>Tıkla:</b> çarpı. <b>Sürükle:</b> çarpılar. <b>Çift tıkla</b> ya da <b>sağ tıkla:</b> sincap.</span> <span class="klavye"><b>Klavye:</b> ok tuşlarıyla gez, <kbd>Boşluk</kbd> çarpı, <kbd>Enter</kbd> sincap.</span>' : 'Dokun: çarpı. Sürükle: çarpılar. Çift dokun: sincap.'; };
nasil(); FARE.addEventListener('change', nasil);
// ---- map, settings, home
const showMap = () => { const nx = next(), open = new Set(S.games.map(x => x[0])); if (used(S.game)) open.add(S.cur); $('map').querySelector('h2').textContent = `Bölümler: ${Object.keys(S.done).length} / ${LEVELS.length}`;
 $('lv').innerHTML = LEVELS.map((l, i) => { const d = S.done[i], o = S.all || d || i <= nx, h = DIFF[i] >= 3, q = Math.sqrt(l.length); return (i && DIFF[i] === DIFF[i - 1] ? '' : `<h3>${TIER[DIFF[i]]}<span>${i + 1}–${DIFF.lastIndexOf(DIFF[i]) + 1}</span></h3>`) + `<button data-l="${i}" class="${i === S.cur ? 'now' : h ? 'hard' : ''}${i === nx ? ' next' : ''}" ${o ? '' : 'disabled'} aria-label="Bölüm ${i + 1}${', ' + TIER[DIFF[i]].toLowerCase()}${o ? '' : ', kilitli'}">${i + 1}${d ? `<span>${Art.palamut.repeat(d[0])}</span>` : `<small>${open.has(i) ? '<mark>yarım</mark>' : q + '×' + q}</small>`}</button>`; }).join('');
 $('map').showModal(); $('lv').querySelector('.now')?.scrollIntoView({ block: 'center' }); };
$('lv').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; $('map').close(); const i = +b.dataset.l; load(i, true); };
$('hMap').onclick = showMap; $('back').onclick = home; $('start').onclick = () => { EduKit.audio.init(); load(target(), true); };
$('gear').onclick = $('hGear').onclick = () => { $('again').hidden = $('play').hidden; $('sSnd').checked = S.snd; $('sVib').checked = S.vib; $('sAll').checked = S.all; $('sAsk').checked = S.ask; $('sSign').checked = S.signs; $('again')._sure = false; $('again').textContent = 'Bölümü baştan başlat'; $('set').showModal(); };
for (const [i, k] of [['sSnd', 'snd'], ['sVib', 'vib'], ['sAll', 'all'], ['sAsk', 'ask'], ['sSign', 'signs']]) $(i).onchange = e => { S[k] = e.target.checked; if (k === 'signs' && G) { signs(); drawFound(); } save(); };
$('again').onclick = () => { const b = $('again'); if (used(G) && !over && !b._sure) { b._sure = true; return b.textContent = 'Emin misin? Evet, baştan başlat'; } $('set').close(); load(S.cur); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { const b = d.getBoundingClientRect(); if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('hero').innerHTML = Art.live(0, true); $('hero').onclick = e => { act($('hero').firstChild, 'hop', 550); snd.cik(2); if (!calm) Art.burst(e.clientX || innerWidth / 2, e.clientY || 200, 'spark', 10, ['#ffe94d', '#ffb93d'], 260, 12); };
$('pat').style.background = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><g fill="none" stroke="#f3e4d8" stroke-width="3">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(i => `<rect x="${i % 4 * 60 + 3}" y="${(i / 4 | 0) * 60 + 3}" width="54" height="54" rx="9"/>`).join('')}</g><g fill="#f5e7dc"><path id="a" d="M14 32Q12 14 17 12L25 18H35L43 12Q48 14 46 32Q46 47 30 47T14 32Z"/><path transform="translate(120 120)" d="M14 32Q12 14 17 12L25 18H35L43 12Q48 14 46 32Q46 47 30 47T14 32Z"/></g><path d="M140 80l20 20m0-20l-20 20M20 200l20 20m0-20l-20 20" stroke="#f5e7dc" stroke-width="8" stroke-linecap="round"/></svg>`)}") 0 0/120px 120px`;
// Twenty quiet seconds and the bulb starts to glow
let idle = 0; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { idle = 0; $('hint').classList.remove('call'); }, true);
setInterval(() => { if (over || hint || document.hidden || $('play').hidden || document.querySelector('dialog[open]')) return; G.t++; if (++idle === 20) $('hint').classList.add('call'); if (G.t % 5 === 0) save(); }, 1000);
// ---- start
const o = oku(ILERLEME), y = oku(YARIM);
S = { ...DEF, ...o }; for (const k of ['done', 'turn', 'seen']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
if (!(S.cur >= 0 && S.cur < LEVELS.length)) S.cur = 0;
// Yarım tahta yalnız bölümün yönü aynıysa açılır (başka cihazda oynanan bölümün sincapları yer değiştirmiş olabilir)
const uyar = i => (y.turn?.[i] || 0) === (S.turn[i] || 0);
S.game = y?.game && y.cur === S.cur && uyar(S.cur) ? y.game : null; S.games = Array.isArray(y?.games) ? y.games.filter(x => x[0] !== S.cur && uyar(x[0])) : [];
EduKit.onHidden(() => { if (G) save(); });
home(); save();
}
