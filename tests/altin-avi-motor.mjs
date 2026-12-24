/* Altın Avı kuralları, tarayıcısız (birkaç saniye): node tests/altin-avi-motor.mjs
   Sayılar oda verisini etkilediği için burada kilitlidir; soru sırası, kaptan ataması ve sözler de burada sınanır. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const iste = createRequire(import.meta.url);
const K = iste('../js/games/altin-avi-kural.js');
const oku = (y) => fs.readFileSync(new URL('../' + y, import.meta.url), 'utf8');
const BANKA = new Function('window', oku('js/games/altin-avi-questions.js') + '; return ALTIN_AVI_QUESTIONS;')({});
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let a = Math.imul(t ^ (t >>> 15), 1 | t); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
let n = 0;
const dene = (ad, is) => { is(); n++; console.log('  ✓ ' + ad); };

dene('oda verisini etkileyen sayılar değişmedi', () => {
  assert.deepEqual(K.WRONG_LOCK_MS, [3000, 5000, 8000]);
  assert.equal(K.WRONG_GOLD_PENALTY, 10); assert.equal(K.STEAL_RATE, 0.2); assert.equal(K.GOLD_CAP, 999999); assert.equal(K.CORRECT_SPLASH_MS, 900);
  assert.deepEqual(K.CHEST_POOL.map((c) => [c.type, c.amount || 0, c.w]), [['gold', 10, 25], ['gold', 25, 30], ['gold', 50, 20], ['gold', 75, 10], ['double', 0, 5], ['steal', 0, 10]]);
  assert.equal(K.okumaSuresi(''), 900); assert.equal(K.okumaSuresi('x'.repeat(40)), 1900); assert.equal(K.okumaSuresi('x'.repeat(400)), 3000);
});

dene('soru sırası kolaydan zora: ilk 6 zorluk 1, 7-18 arasında 1 ve 2; her soru bir kez', () => {
  const zor = K.zorluklar(BANKA.map((q) => ({ q: q.q })), BANKA);
  for (let t = 1; t <= 300; t++) {
    const s = K.soruSirasi(zor, tohumlu(t));
    assert.equal(s.length, BANKA.length); assert.equal(new Set(s).size, BANKA.length);
    s.slice(0, 6).forEach((i) => assert.equal(BANKA[i].difficulty, 1));
    const orta = s.slice(6, 18).map((i) => BANKA[i].difficulty);
    assert.ok(orta.every((d) => d < 3)); assert.equal(orta.filter((d) => d === 1).length, 6);
  }
  const ilk = new Set(Array.from({ length: 60 }, (_, t) => K.soruSirasi(zor, tohumlu(t + 1))[0]));
  assert.ok(ilk.size > 15, 'ilk soru herkeste aynı olmasın');
});

dene('eski sürümün odası: tanınmayan soru orta sayılır, küçük bankada da kilitlenmez', () => {
  assert.deepEqual(K.zorluklar([{ q: 'yok' }], BANKA), [2]);
  for (const zor of [[], [3], [2, 2, 2, 2], [3, 3, 1, 2, 3], Array(30).fill(2), Array(30).fill(1), Array(30).fill(3)]) {
    const s = K.soruSirasi(zor, tohumlu(7));
    assert.deepEqual(s.slice().sort((a, b) => a - b), zor.map((_, i) => i));
  }
});

dene('yanlış bilinen soru tam 5 soru sonra, yalnız bir kez döner', () => {
  const s = Array.from({ length: 40 }, (_, i) => i), donen = new Set();
  assert.equal(K.yanlisiDondur(s, 3, donen), true);
  assert.equal(s[8], 3); assert.equal(s.length, 41); assert.equal(s.filter((x) => x === 3).length, 2);
  assert.equal(K.yanlisiDondur(s, 8, donen), false); assert.equal(s.length, 41);
  const k = [0, 1]; K.yanlisiDondur(k, 1, new Set()); assert.deepEqual(k, [0, 1, 1]);
});

dene('ödül çekilişi ağırlıklara uyar (100 000 çekiliş, ± %1); dalga kapalıyken dalga hiç çıkmaz', () => {
  const r = tohumlu(99), say = {}, N = 100000;
  for (let i = 0; i < N; i++) { const o = K.odulCek(r, true), a = o.type + (o.amount || ''); say[a] = (say[a] || 0) + 1; }
  for (const c of K.CHEST_POOL) assert.ok(Math.abs(say[c.type + (c.amount || '')] / N - c.w / 100) < 0.01, c.type + (c.amount || ''));
  for (let i = 0; i < N; i++) assert.notEqual(K.odulCek(r, false).type, 'steal');
  assert.equal(K.odulCek(() => 0.95, true).type, 'steal'); assert.equal(K.odulCek(() => 0.95, false).type, 'double');
  let cagri = 0; K.odulCek(() => { cagri++; return 0.4; }, true); assert.equal(cagri, 1);
});

dene('kaptan kimlikten gelir: aynı kimlik hep aynı, 3000 kimlikte her hayvan %10-19, her renk %11-23', () => {
  const h = {}, c = {}, r = tohumlu(5);
  for (let i = 0; i < 3000; i++) {
    const id = 'P' + (1767000000000 + i * 137).toString(36) + Math.floor(r() * 2e9).toString(36), a = K.kaptan(id);
    assert.deepEqual(a, K.kaptan(id)); h[a.hayvan] = (h[a.hayvan] || 0) + 1; c[a.renk] = (c[a.renk] || 0) + 1;
  }
  assert.equal(Object.keys(h).length, 7); assert.equal(Object.keys(c).length, 6);
  for (const v of Object.values(h)) assert.ok(v > 300 && v < 570, JSON.stringify(h));
  for (const v of Object.values(c)) assert.ok(v > 330 && v < 690, JSON.stringify(c));
});

dene('sıralama: çok altın önde, eşitlikte bütün cihazlarda aynı sıra', () => {
  const p = [{ id: 'b', gold: 5 }, { id: 'a', gold: 5 }, { id: 'c', gold: 9 }, { id: 'd' }];
  assert.deepEqual(K.sirala(p).map((x) => x.id), ['c', 'a', 'b', 'd']);
  assert.deepEqual(K.sirala(p.slice().reverse()).map((x) => x.id), ['c', 'a', 'b', 'd']);
});

const S = K.SOZ;
const HEP = [];
for (const s of [0, 1, 2, 7, 10, 40, 100, 999999]) {
  HEP.push(S.altin(s), S.kayip(s), S.ikiKat(s), S.dalgaGetirdi('Ege', s), S.dalgaGoturdu(s), S.yukseldin(s), S.dogrusu('1024'), S.dogruSayisi(s, s), S.odaOzeti(s, true), S.odaOzeti(s, false),
    S.basariBasligi(s), S.sonSozu(s, s, s, s), S.lobiSozu(true, s), S.lobiSozu(false, s), S.konum([{ id: 'a', gold: s, name: 'Ege' }, { id: 'b', gold: 0, name: 'Ali' }], 'b').soz, S.konum([{ id: 'a', gold: s, name: 'Ege' }, { id: 'b', gold: 0, name: 'Ali' }], 'a').soz);
}
HEP.push(S.ikiKatYolda, S.dalgaYolda, S.konum([{ id: 'a' }], 'a').soz, S.konum([], 'a').soz);

dene('sözler: sayıya ve ada ek yok, İngilizce ve çalma sözü yok, emoji yok', () => {
  for (const s of HEP) {
    assert.ok(!/\d['’]/.test(s), s); assert.ok(!/(Ege|Ali)['’]/.test(s), s);
    assert.ok(!/undefined|NaN|\$|çal|hırsız|soy|hack|host|lobby|rank|winner/i.test(s), s);
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), s);
  }
  assert.equal(S.konum(K.sirala([{ id: 'a', gold: 90, name: 'Ege' }, { id: 'b', gold: 50, name: 'Ali' }]), 'b').soz, 'önünde Ege, 40 altın fark');
  assert.equal(S.sonSozu(7, 160, 12, 9), '7. oldun · 160 altın · 12 soruda 9 doğru');
});

dene('ekrana giden kaynak metninde İngilizce, çalma sözü, emoji ve $ kalmadı', () => {
  for (const y of ['js/games/altin-avi.js', 'js/games/altin-avi-kural.js']) {
    const kod = oku(y).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    const metin = [...kod.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] || m[2] || m[3] || '');
    for (const s of metin) {
      assert.ok(!/HOST|LOBBY|RANK|WINNER|GAME OVER|HACK|HUB|RESTART|\[you\]|ÇAL|Çalma|çaldı|hırsız/.test(s), y + ': ' + s);
      assert.ok(!/\p{Extended_Pictographic}/u.test(s), y + ' emoji: ' + s);
    }
  }
});

dene('soru bankası: 4 tekil şık, tek doğru, zorluk 1-3, uzunluk ele vermez, yazım', () => {
  assert.ok(BANKA.length >= 85); assert.equal(new Set(BANKA.map((q) => q.q)).size, BANKA.length);
  let tek = 0, ortak = 0;
  for (const q of BANKA) {
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options.map((o) => o.toLocaleLowerCase('tr'))).size, 4, q.q);
    assert.ok(q.correctIdx >= 0 && q.correctIdx < 4); assert.ok([1, 2, 3].includes(q.difficulty)); assert.ok(q.q.length <= 70, q.q);
    const b = q.options.map((o) => o.length), m = Math.max(...b); assert.ok(m <= 45);
    if (b[q.correctIdx] === m) { ortak++; if (b.filter((x) => x === m).length === 1) tek++; }
    const m2 = q.q + ' ' + q.options.join(' ');
    assert.ok(!/Kağı|zeka\b|WiFi|Mouse/.test(m2), m2);
  }
  assert.ok(tek / BANKA.length <= 0.27); assert.ok(ortak / BANKA.length <= 0.40);
});

dene('soru bankası: ayraç ya da eğik çizgi yalnız doğru şıkta değil (biçim ele vermesin)', () => {
  for (const q of BANKA) for (const [ad, im] of [['ayraç', /\(/], ['eğik çizgi', /\p{L}\/\p{L}/u]]) {
    const olan = q.options.filter((o) => im.test(o));
    assert.ok(!(olan.length === 1 && olan[0] === q.options[q.correctIdx] && !/HDD\/SSD/.test(olan[0])), ad + ' yalnız doğruda: ' + q.q + ' → ' + olan[0]);
  }
});

dene('ana sayfa kartı doğru söyler: 2-30 oyuncu', () => {
  const g = JSON.parse(oku('data/games.json')), k = (Array.isArray(g) ? g : g.games).find((x) => x.slug === 'altin-avi');
  assert.equal(k.online.badge, '2-30 Oyuncu'); assert.deepEqual(k.players_range, [2, 30]); assert.match(k.players, /2-30/);
});

// Benzetim: rastgele basan çocuk, %75 bilen çocuğu en çok %4 oranında geçer (5 dakika)
dene('karalama kazandırmaz (600 yarış)', () => {
  const r = tohumlu(2026);
  const yaris = (bilgi, okuma) => {
    let t = 0, altin = 0, seri = 0;
    while (t < 300) {
      t += okuma + 2.3;
      if (r() < bilgi) { seri = 0; t += 3.4; const o = K.odulCek(r, true); altin += o.type === 'gold' ? o.amount : o.type === 'double' ? altin : 20; } else { altin -= Math.min(altin, 10); t += K.WRONG_LOCK_MS[Math.min(seri++, 2)] / 1000; }
    }
    return altin;
  };
  let gecti = 0;
  for (let i = 0; i < 600; i++) if (yaris(0.25, 0.4) > yaris(0.75, 3.5)) gecti++;
  assert.ok(gecti / 600 < 0.04, 'karalayan geçti: ' + gecti);
});

console.log('altin-avi motor: ' + n + ' bölüm geçti');
