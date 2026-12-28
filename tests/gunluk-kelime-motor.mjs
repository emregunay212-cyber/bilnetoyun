/* Günlük Kelime — kural, kayıt ve gün denetimi (tarayıcısız): node tests/gunluk-kelime-motor.mjs
   Gerçek motor (games/gunluk-kelime/js/motor.js) sahte saat ve kayıtla koşar. Banka ortak dosyadan (js/sozcuk-bankasi.js) gelir. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const al = createRequire(import.meta.url);
const M = al('../games/gunluk-kelime/js/motor.js'), P3 = al('../js/harf-ipucu.js'), BANKA = al('../js/sozcuk-bankasi.js');
const D = (ad) => { const [y, a, g] = ad.split('-').map(Number); return new Date(y, a - 1, g, 12).getTime(); };
const BUGUN = '2026-12-25', TR = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'], EN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
/** Sabit tohumlu rastgele: robot her koşuda aynı harfleri basar, test şansa düşmez */
const tohumlu = (t) => () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; };
const kopya = (o) => JSON.parse(JSON.stringify(o));
// Bankanın bütün alanları dolu biçimi: ipucu sırası, anlam ve cümle gelmeden de ölçülür
let gecen = 0, kalan = 0;
function dene(ad, is) { const t = Date.now(); try { const not = is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}  ${Date.now() - t} ms`); } catch (e) { kalan++; console.log(`  DÜŞTÜ  ${ad}\n         ${e.message.split('\n').slice(0, 8).join('\n         ')}`); } }

/** Bir açılış: aynı `store` ile yeniden çağrılırsa sayfa yenilenmiş olur */
function ac({ store = {}, saat = { t: D(BUGUN) }, gecerliMi = () => null, banka = BANKA } = {}) {
  const kuyruk = store.kuyruk = store.kuyruk || [];
  const o = M.kur({ banka, isaretle: P3.degerlendir, gecerliMi, simdi: () => saat.t, yaz: (k, m) => { store[k] = m; }, gonder: (p) => kuyruk.push(p) });
  o.yukle(store[M.SAVE], store[M.STATS]);
  const oku = (k) => (store[k] ? JSON.parse(store[k]) : null);
  return Object.assign(o, { store, saat, kuyruk, save: () => oku(M.SAVE), ist: () => oku(M.STATS), hedef: (d) => o.tahta(d).hedef, yanlis: (d, n = 1) => { const L = YANLIS(o, d); let r; for (let i = 0; i < n; i++) r = o.bas(d, L.shift()); return r; } });
}
/** Hedefle hiç yerinde harfi olmayan, daha önce basılmamış, ünlülü denemeler */
function YANLIS(o, d) {
  const t = o.tahta(d), H = [...t.hedef], A = d === 'tr' ? TR : EN, U = [...M.UNLU[d]], bos = A.filter((h) => !H.includes(h)), u = U.filter((h) => !H.includes(h)), c = [];
  for (const x of bos) for (const y of u) c.push(H.map((_, i) => (i % 2 ? y : x)).join(''));
  return c.filter((w) => !t.rows.some((r) => r.guess === w));
}

/* ================= günün sözcüğü ve banka ================= */
dene('Banka: Türkçe 180, İngilizce 120 gün yinelenmez; herkese aynı; sözcükler tam boyda', () => {
  const o = ac(), g = o.bugun();
  for (const [d, n] of [['tr', 180], ['en', 120]]) {
    assert.equal(o.bankaDil(d).liste.length, n);
    for (const bas of [0, g, g + 77]) assert.equal(new Set(Array.from({ length: n }, (_, i) => o.gununSozcugu(d, bas + i).s)).size, n, `${d} ${bas}`);
    for (const s of o.bankaDil(d).liste) assert.equal([...(s.duz || s.s)].length, M.BOY[d], s.s);
    assert.equal(ac().gununSozcugu(d, g).s, o.gununSozcugu(d, g).s);
  }
});
dene('Banka: ipucu, anlam ve boşluklu cümle cevabı yazmaz; cümlede sözcük bir kez ve yalın geçer', () => {
  const o = ac(), kusur = [];
  const harf = (m, d) => ' ' + M.buyut(m, d).replace(/[^\p{L}]+/gu, ' ') + ' ';
  for (const d of ['tr', 'en']) for (const s of o.bankaDil(d).liste) {
    const w = M.buyut(s.duz || s.s, d);
    if (!s.konu || !s.ipucu) kusur.push(`${s.s}: konu ya da ipucu yok`);
    if (harf(s.ipucu, d).includes(d === 'tr' ? w : ` ${w} `)) kusur.push(`${s.s}: ipucu sözcüğü yazıyor`);
    if (d === 'tr' && s.anlam && harf(s.anlam, d).includes(' ' + w + ' ')) kusur.push(`${s.s}: anlam sözcüğü yazıyor`);
    if (d === 'en' && s.tr) for (const p of s.tr.split(/[,;/]/)) if (harf(s.ipucu, 'tr').includes(harf(p, 'tr'))) kusur.push(`${s.s}: ipucu karşılığını yazıyor`);
    if (!s.cumle || !(d === 'tr' ? s.anlam : s.tr && s.cumleTr)) { kusur.push(`${s.s}: alanı eksik`); continue; }
    const b = M.bol(s.cumle, s.s, d);
    if (!b) kusur.push(`${s.s}: cümlede yalın geçmiyor`); else if (M.bol(b.join('·'), s.s, d)) kusur.push(`${s.s}: cümlede iki kez`);
  }
  assert.deepEqual(kusur, []);
});

/* ================= kâğıtlar ve ipuçları ================= */
dene('Altı kâğıt: her yanlış tarifteki ipucunu açar (tr: ipucu, ilk harf, anlam, harf, harf; en: 5. kâğıttan sonra yok)', () => {
  const o = ac();
  assert.deepEqual([o.ipuclari('tr').ipucu, o.ipuclari('tr').anlam, o.ipuclari('tr').harfler.join('')], ['', '', '']);
  assert.ok(o.ipuclari('tr').konu && o.ipuclari('tr').cumle);
  const r = Array.from({ length: 5 }, () => o.yanlis('tr'));
  assert.deepEqual(r.map((x) => x.acilan), ['ipucu', 0, 'anlam', 1, 2]); assert.deepEqual(r.map((x) => x.kalan), [5, 4, 3, 2, 1]);
  assert.equal(o.ipuclari('tr').harfler.join(''), o.hedef('tr').slice(0, 3));
  const e = Array.from({ length: 5 }, () => o.yanlis('en')); assert.deepEqual(e.map((x) => x.acilan), ['ipucu', 0, 'anlam', 1, null]);
  assert.ok(o.ipuclari('en').anlam && o.ipuclari('en').cumleTr);
});
dene('Bulunan harf iz olur ve ipucu onu yeniden vermez; ilk harf bulunduysa sıradaki harf açılır', () => {
  const o = ac(), w = o.hedef('tr'), x = TR.find((h) => !w.includes(h)), u = [...'AEIİOÖUÜ'].find((h) => !w.includes(h));
  o.bas('tr', w[0] + x + u + x + x); assert.equal(o.ipuclari('tr').harfler[0], w[0]);
  assert.equal(o.yanlis('tr').acilan, 1); assert.equal(o.ipuclari('tr').harfler.join(''), w.slice(0, 2));
});
dene('İpucu kolu bir kâğıda sıradakini açar, son kâğıtta kapalıdır; puan ona göre iner', () => {
  const o = ac();
  assert.deepEqual(kopya(o.ipucuAc('tr')), { tur: 'acildi', acilan: 'ipucu', kalan: 5 });
  assert.deepEqual(o.save().tr.rows, [{ guess: '', marks: [], ip: 1 }]);
  const b = o.bas('tr', o.hedef('tr')); assert.deepEqual([b.tur, b.baski, b.puan, b.muhur], ['dogru', 2, 250, 3]);
  const s = ac(); for (let i = 0; i < 5; i++) assert.equal(s.ipucuAc('tr').tur, 'acildi');
  assert.equal(s.ipucuAc('tr').tur, 'kapali'); assert.equal(s.kagit('tr'), 1); assert.deepEqual(s.kuyruk, []);
  const e = ac(); for (let i = 0; i < 4; i++) e.ipucuAc('en'); assert.equal(e.ipucuAc('en').tur, 'kapali', 'İngilizcede 5. kâğıtta açılacak ipucu yok: kâğıt yakmaz');
});
dene('Puan (7 − baskı) x 50, mühür 3 3 3 2 2 1', () => {
  const p = [1, 2, 3, 4, 5, 6].map((n) => { const o = ac(); if (n > 1) o.yanlis('tr', n - 1); const r = o.bas('tr', o.hedef('tr')); return [r.puan, r.muhur, o.kuyruk[0].score, o.kuyruk[0].stats.tries]; });
  assert.deepEqual(p, [[300, 3, 300, 1], [250, 3, 250, 2], [200, 3, 200, 3], [150, 2, 150, 4], [100, 2, 100, 5], [50, 1, 50, 6]]);
});

/* ================= haksız kayıp yok ================= */
dene('Yanlış yazım kâğıt yakmaz: eksik harf, ünlüsüz (sözlük inmese de), sözlükte olmayan Türkçe, aynısı ikinci kez', () => {
  const o = ac({ gecerliMi: (w) => (w === 'KAREK' ? false : null) });
  for (const [d, w, t] of [['tr', 'KAL', 'kisa'], ['tr', 'ZZZZZ', 'unlusuz'], ['en', 'ZZZZ', 'unlusuz'], ['tr', 'KAREK', 'bilinmiyor']]) assert.equal(o.bas(d, w).tur, t, w);
  assert.equal(o.kagit('tr'), 6); const w = YANLIS(o, 'tr')[0]; o.bas('tr', w); assert.equal(o.bas('tr', w).tur, 'ayni'); assert.equal(o.kagit('tr'), 5);
  const b = ac({ gecerliMi: () => false }); assert.equal(b.bas('tr', b.hedef('tr')).tur, 'dogru', 'günün sözcüğü sözlükte yoksa da geçer');
  const c = ac({ gecerliMi: () => false }), bankadan = c.bankaDil('tr').hepsi.map((s) => s.duz).find((x) => x !== c.hedef('tr')); assert.equal(c.bas('tr', bankadan).tur, 'yanlis');
});
dene('İngilizcede Türkçe sözlük sorulmaz: bankadaki ve banka dışı yirmi sözcüğün hepsi kâğıda basılır', () => {
  const L = ['FISH', 'BIRD', 'DOOR', 'MILK', 'TREE', 'MOON', 'BOOK', 'CAKE', 'RAIN', 'LION', 'LYNX', 'GYMS', 'QUIZ', 'JUMP', 'SOFT', 'WISH', 'VERY', 'ZERO', 'BUSY', 'THEY'];
  for (const w of L) { const o = ac({ gecerliMi: () => false }); assert.match(o.bas('en', w).tur, /^(yanlis|dogru)$/, w); assert.equal(o.kagit('en'), 5, w); }
});
dene('Bilemeyen: sözcük iz olur, üstünden dizip basınca sayfa çıkar, 0 puan; yarıda çıkan izi yine bulur', () => {
  const o = ac(), r = o.yanlis('tr', 6), w = o.hedef('tr'); assert.deepEqual([r.tur, r.puan, r.muhur], ['bilemedi', 0, 0]);
  assert.equal(o.ipuclari('tr').harfler.join(''), w); assert.deepEqual(o.ist().arsiv.tr[BUGUN], [w, 0, 0]); assert.deepEqual([o.ist().plays, o.ist().wins], [1, 0]);
  const b = ac({ store: o.store }); assert.equal(b.tahta('tr').iz, true); assert.equal(b.bas('tr', 'KKKKK').tur, 'izYanlis'); assert.equal(b.bas('tr', w).tur, 'izBasildi');
  assert.equal(b.bas('tr', w).tur, 'kilitli'); assert.deepEqual(b.kuyruk, []); assert.equal(b.ist().plays, 1); assert.equal(ac({ store: b.store }).tahta('tr').iz, false);
});
dene('Dolu, boş ve kilitli tahtada her düğme zararsızdır', () => {
  const o = ac(); o.bas('tr', o.hedef('tr')); for (let i = 0; i < 5; i++) { assert.equal(o.bas('tr', o.hedef('tr')).tur, 'kilitli'); assert.equal(o.ipucuAc('tr').tur, 'kapali'); assert.equal(o.bas('en', '').tur, 'kisa'); }
  assert.equal(o.kuyruk.length, 1);
});

/* ================= kayıt: bir kez, anında ================= */
for (const [ilk, son, adi] of [['tr', 'en', 'Türkçe'], ['en', 'tr', 'İngilizce']]) {
  dene(`${adi} sözcüğü bil: sonuç o basışta yazılır, öteki bulmaca açılmamış durur; yenileyince, çift basınca ikinci kez yazılmaz`, () => {
    const a = ac(), w = a.hedef(ilk); a.bas(ilk, w); a.bas(ilk, w); a.bas(son, ''); a.gunBak();
    assert.deepEqual(kopya(a.kuyruk), [{ gameId: 'gunluk-kelime', score: 300, tier: 1, stats: { tries: 1, mode: ilk, word: w } }]);
    assert.deepEqual(a.ist(), { plays: 1, wins: 1, streak: 1, lastWinDay: BUGUN, best: 300, dist: [1, 0, 0, 0, 0, 0], arsiv: { tr: {}, en: {}, [ilk]: { [BUGUN]: [w, 1, 0] } } });
    assert.ok(!JSON.stringify([a.ist(), a.kuyruk]).includes(a.hedef(son)), 'öteki sözcük hiçbir yere yazılmaz'); assert.equal(a.tahta(son).rows.length, 0);
    const b = ac({ store: a.store }); assert.equal(b.bas(ilk, w).tur, 'kilitli'); assert.equal(b.kuyruk.length, 1); assert.equal(b.ist().plays, 1);
  });
}
dene('İki dil iki ayrı kayıt; seri günde bir artar', () => {
  const a = ac(); a.bas('tr', a.hedef('tr')); a.yanlis('en'); a.bas('en', a.hedef('en'));
  assert.deepEqual(a.kuyruk.map((k) => [k.score, k.stats.mode]), [[300, 'tr'], [250, 'en']]);
  const i = a.ist(); assert.deepEqual([i.plays, i.wins, i.streak, i.best, i.dist], [2, 2, 1, 300, [1, 1, 0, 0, 0, 0]]);
});
dene('Tahta kaydı silinse de raftaki gün yeniden oynanmaz; öteki sekmede ilerleyen tahta alınır', () => {
  const a = ac(); a.bas('tr', a.hedef('tr')); delete a.store[M.SAVE];
  const b = ac({ store: a.store }); assert.equal(b.bas('tr', b.hedef('tr')).tur, 'kilitli'); assert.equal(b.kuyruk.length, 1);
  const s = {}, x = ac({ store: s }), y = ac({ store: s }); x.bas('tr', x.hedef('tr')); assert.ok(y.tazele(s[M.SAVE], s[M.STATS])); assert.equal(y.bas('tr', y.hedef('tr')).tur, 'kilitli'); assert.equal(s.kuyruk.length, 1); assert.ok(!y.tazele(s[M.SAVE], s[M.STATS]));
});

/* ================= eski kayıt ================= */
dene('Eski kayıt bozulmaz: dünkü seri 7 → 8, öteki alanlar durur', () => {
  const eski = { plays: 9, wins: 7, streak: 7, lastWinDay: '2026-12-24', best: 350, dist: [0, 7, 0, 0, 0, 0] };
  const a = ac({ store: { [M.STATS]: JSON.stringify(eski) } }); assert.equal(a.seri(), 7); a.bas('tr', a.hedef('tr'));
  const { arsiv, ...i } = a.ist(); assert.deepEqual(i, { plays: 10, wins: 8, streak: 8, lastWinDay: BUGUN, best: 350, dist: [1, 7, 0, 0, 0, 0] }); assert.equal(arsiv.tr[BUGUN][1], 1);
});
dene('Bugünün sözcüksüz eski kaydı: kazanılmışsa kilitli ve rafta, yarım ya da kaybedilmişse temiz tahta', () => {
  const r = (g, m) => ({ guess: g, marks: [...m] }), S = (tr) => ({ [M.SAVE]: JSON.stringify({ day: BUGUN, tr, en: { rows: [], done: false, win: false } }) });
  const a = ac({ store: S({ rows: [r('KALEM', 'xxxyx'), r('ŞEHİR', 'ggggg')], done: true, win: true }) });
  assert.deepEqual([a.tahta('tr').hedef, a.tahta('tr').bitti, a.bas('tr', 'ŞEHİR').tur, a.kuyruk.length, a.ist().plays], ['ŞEHİR', true, 'kilitli', 0, 0]); assert.deepEqual(a.ist().arsiv.tr[BUGUN], ['ŞEHİR', 2, 0]);
  for (const t of [{ rows: [r('KALEM', 'xxxyx')], done: false, win: false }, { rows: Array(6).fill(r('KALEM', 'xxxyx')), done: true, win: false }]) { const b = ac({ store: S(t) }); assert.equal(b.kagit('tr'), 6); assert.equal(b.bas('tr', b.hedef('tr')).puan, 300); }
});
dene('Bozuk kayıt oyunu açar', () => {
  for (const x of ['', 'null', '[]', '{', '7', '{"day":"2026-12-25","tr":{"rows":7},"en":null}', '{"day":"2026-12-25","tr":{"rows":[null,{"guess":1},{"guess":"KALEM","marks":[]}],"w":"KALEM"}}']) for (const y of ['', 'null', '{"dist":3,"arsiv":4}', '{"arsiv":{"tr":{"dün":[1]}}}']) { const o = ac({ store: { [M.SAVE]: x, [M.STATS]: y } }); assert.equal(o.bas('en', o.hedef('en')).tur, 'dogru'); assert.ok(Array.isArray(o.raf())); }
});
dene('Eski game.js yeni kaydı okuyabilir: satır biçimi, renkler ve ek alanlar', () => {
  const o = ac(); o.ipucuAc('tr'); o.yanlis('tr'); const S = o.save().tr;
  for (const r of S.rows) { assert.equal(typeof r.guess, 'string'); assert.ok(r.guess.split('').every((_, i) => /^[gyx]$/.test(r.marks[i]))); }
  assert.deepEqual([S.rows.length, S.done, S.win], [2, false, false]);
  o.bas('tr', o.hedef('tr')); const eski = Object.assign({ plays: 0, dist: [] }, o.ist()); eski.plays++;       // eski sürümün okuyup yazması arşivi korur
  const b = ac({ store: { [M.STATS]: JSON.stringify(eski) } }); assert.equal(b.raf().length, 1);
});

/* ================= gün dönümü, seri ================= */
dene('Gece yarısı: yarım tahta kendi gününe sayılır, sonra yeni gazete gelir; boş tahta hemen yenilenir', () => {
  const saat = { t: new Date(2026, 11, 25, 23, 59, 59).getTime() }, o = ac({ saat }), w = o.hedef('tr'), en = o.hedef('en'); o.yanlis('tr');
  saat.t += 5000; assert.deepEqual(o.gunBak(), ['en']); assert.equal(o.hedef('tr'), w); assert.notEqual(o.hedef('en'), en);
  assert.equal(o.bas('tr', w).puan, 250); assert.equal(o.ist().lastWinDay, BUGUN); assert.deepEqual(o.ist().arsiv.tr, { [BUGUN]: [w, 2, 0, '2026-12-26'] });
  assert.ok(o.yeniGunVar('tr')); assert.equal(o.hedef('tr'), w, 'okuyan çocuğun önünden sayfa kaçmaz'); assert.deepEqual(o.gunBak(), ['tr']); assert.notEqual(o.hedef('tr'), w); assert.equal(o.save().day, '2026-12-26');
  o.bas('tr', o.hedef('tr')); assert.equal(o.ist().streak, 2); assert.equal(o.kuyruk.length, 2);
  const c = ac({ store: o.store, saat }); assert.equal(c.tahta('tr').bitti, true); assert.equal(c.kagit('en'), 6);
});
dene('Gün dönerken bilinen sözcük o günündür; dünkü yarım tahta yeniden açılınca yeni gazete gelir', () => {
  const saat = { t: new Date(2026, 11, 25, 23, 59, 59, 500).getTime() }, o = ac({ saat }), w = o.hedef('tr'); o.bas('tr', w); saat.t += 5000; assert.equal(o.hedef('tr'), w); assert.equal(o.kuyruk[0].stats.word, w);
  const s = { t: D(BUGUN) }, a = ac({ saat: s }); a.yanlis('tr', 3); s.t = D('2026-12-26'); const b = ac({ store: a.store, saat: s }); assert.equal(b.kagit('tr'), 6); assert.ok(b.eksikler('tr').includes(b.bugun() - 1));
});
dene('Seri çipi son kazanma bugün ya da dünse görünür; ara veren çocuk 1\'den başlar, ay ve yıl dönümünde kopmaz', () => {
  for (const [son, seri] of [['2026-12-25', 7], ['2026-12-24', 7], ['2026-12-23', 0], ['2026-11-1', 0]]) assert.equal(ac({ store: { [M.STATS]: JSON.stringify({ streak: 7, lastWinDay: son }) } }).seri(), seri, son);
  const a = ac({ store: { [M.STATS]: JSON.stringify({ streak: 7, lastWinDay: '2026-11-1' }) } }); a.bas('en', a.hedef('en')); assert.equal(a.ist().streak, 1);
  const s = { t: D('2026-12-29') }, o = ac({ saat: s }); for (const g of ['2026-12-29', '2026-12-30', '2026-12-31', '2027-1-1', '2027-1-2']) { s.t = D(g); o.gunBak(); o.bas('tr', o.hedef('tr')); } assert.equal(o.ist().streak, 5);
});

/* ================= raf, eski sayılar, Hatırla ================= */
dene('Son 14 günün eksiği oynanır: puan, seri, istatistik değişmez; raf "sonradan" der', () => {
  const o = ac(), g = o.bugun(), e = o.eksikler('tr'); assert.deepEqual([e.length, e[0], e[13]], [14, g - 1, g - 14]);
  const t = o.eskiTahta('tr', g - 3), save = o.store[M.SAVE]; o.bas(t, YANLIS({ tahta: () => t }, 'tr')[0]); const r = o.bas(t, t.hedef);
  assert.deepEqual([r.tur, r.puan], ['dogru', 0]); assert.equal(o.store[M.SAVE], save, 'bugünün tahtası değişmez'); assert.deepEqual(o.kuyruk, []); assert.deepEqual([o.ist().plays, o.ist().streak, o.ist().dist.join('')], [0, 0, '000000']);
  const s = o.sayfa('tr', g - 3); assert.deepEqual([s.sozcuk, s.baski, s.sonradan, s.muhur], [t.hedef, 2, true, 0]); assert.equal(o.eskiTahta('tr', g - 3), null); assert.equal(o.eskiTahta('tr', g - 15), null); assert.equal(o.eskiTahta('tr', g), null);
});
dene('Hatırla köşesi: günde bir, en az iki gün öncesi, üç ayrı anlam, tek doğru; puansız', () => {
  const s = { t: D('2026-12-1') }, o = ac({ saat: s }), yer = [0, 0, 0]; let soru = 0;
  for (let i = 0; i < 60; i++) {
    s.t = D('2026-12-1') + i * 864e5; o.gunBak(); const h = o.hatirla();
    if (i < 2) assert.equal(h, null); else {
      assert.ok(o.bugun() - h.gun >= 2); assert.equal(new Set(h.secenek).size, 3); assert.equal(h.secenek.filter((x) => x === h.secenek[h.dogru]).length, 1); assert.deepEqual(o.hatirla(), h, 'yenileyince aynı soru'); yer[h.dogru]++; soru++;
      const y = o.hatirYanit(i % 2 ? h.dogru : (h.dogru + 1) % 3); assert.equal(y.dogru, !!(i % 2)); assert.equal(o.hatirYanit(h.dogru), null); assert.equal(o.hatirla().yapildi, true);
    }
    o.bas(i % 3 ? 'tr' : 'en', o.hedef(i % 3 ? 'tr' : 'en'));
  }
  assert.ok(yer.every((n) => n > 8), yer.join()); assert.equal(o.kuyruk.length, 60); assert.equal(o.ist().hatir.sorulan, soru);
});

dene('Hatırla köşesi basıldığı güne bakar: bugün basılan eski sayı sorulmaz, iki gün sonra sorulur; yıl dönümünde de', () => {
  const s = { t: D('2026-12-31') }, o = ac({ saat: s }), g = o.bugun(), t = o.eskiTahta('tr', g - 4); o.bas(t, t.hedef);
  assert.equal(o.hatirla(), null, 'ekrandaki sayfa sorulmaz'); assert.deepEqual(o.ist().arsiv.tr['2026-12-27'], [t.hedef, 1, 1, '2026-12-31']);
  s.t += 864e5; assert.equal(o.hatirla(), null); s.t += 864e5; assert.equal(M.buyut(o.hatirla().sozcuk, 'tr'), M.buyut(t.satir.s, 'tr'));
  o.gunBak(); o.bas('en', o.hedef('en')); assert.equal(o.ist().arsiv.en['2027-1-2'].length, 3, 'günü gününe basılana tarih eklenmez');
  const e = ac({ store: { [M.STATS]: JSON.stringify({ plays: 1, arsiv: { tr: { '2026-12-20': ['HAVUÇ', 1, 1] }, en: {} } }) } }); assert.equal(e.hatirla().sozcuk, 'HAVUÇ', 'tarihsiz eski kayıt da okunur');
});

/* ================= işaretlerin anlatılması ================= */
dene('Her işaret ilk çıktığında bir kez söylenir; "yok" sona kalır ve sözcükte geçmeyen harfle; yenileyince yinelenmez', () => {
  const store = { [M.SAVE]: JSON.stringify({ day: BUGUN, tr: { rows: [], done: false, win: false, w: 'BALIK' }, en: {} }) }, o = ac({ store });
  assert.deepEqual(o.bas('tr', 'SERÇE').ilk, [['yok', 'S']]);
  assert.deepEqual(o.bas('tr', 'KAKAO').ilk, [['yerinde', 'A'], ['baska', 'K']]);
  assert.deepEqual(ac({ store }).bas('tr', 'KALEM').ilk, []);
  const q = ac({ store: { [M.SAVE]: JSON.stringify({ day: BUGUN, tr: { rows: [], done: false, win: false, w: 'BALIK' }, en: {} }), [M.STATS]: JSON.stringify({ plays: 3, isaret: ['yerinde', 'baska'] }) } });
  assert.deepEqual(q.bas('tr', 'KALAK').ilk, [], 'fazladan yazılan K için "sözcükte yok" denmez'); assert.deepEqual(q.bas('tr', 'KALEM').ilk, [['yok', 'E']]);
});

/* ================= dizgi çubuğu ================= */
/** Bankanın her günlük sözcüğü, olabilecek her açık harf düzeni: is(w, H, açık, bankadaki sözcük mü, başka bir sözcük) */
function herDuzen(is) {
  const o = ac(); let n = 0;
  for (const d of ['tr', 'en']) {
    const L = o.bankaDil(d).liste.map((s) => M.buyut(s.duz || s.s, d)), V = new Set(o.bankaDil(d).hepsi.map((s) => M.buyut(s.duz || s.s, d)));
    for (const [i, w] of L.entries()) for (let m = 0; m < (1 << w.length) - 1; m++, n++) is(w, [...w], [...w].map((h, k) => (m >> k & 1 ? h : '')), (x) => V.has(x), [...L[(i * 7 + m * 13 + 1) % L.length]]);
  }
  return n;
}
dene('Harf açıkken sözcüğü nasıl yazarsa yazsın doğru yuvaya oturur: baştan, yalnız eksikler, ilk boştan sona, ilk harf + eksikler; başka sözcük de bozulmaz', () => {
  const say = {};
  const n = herDuzen((w, H, G, V, baska) => {
    const eksik = H.filter((_, k) => !G[k]), B = { 'baştan sona': [H, w], 'yalnız eksikler': [eksik, w], 'ilk boştan sona': [H.slice(G.indexOf('')), w], 'başka sözcük': [baska, baska.join('')], ...(G[0] ? { 'ilk harf + eksikler': [[H[0], ...eksik], w] } : {}), ...(G[0] && G[1] ? { 'ikinci açık harften sona': [H.slice(1), w] } : {}) };
    for (const [ad, [T, sonuc]] of Object.entries(B)) {
      const z = M.dizgi(() => G, V); T.forEach((h, i) => assert.ok(z.harf(h) || (h === T[i - 1] && z.tam()), `${ad} ${G}: ${h} alınmadı`)); say[ad] = (say[ad] || 0) + 1;
      assert.equal(z.oku(), sonuc, `${ad}: açık ${G.map((h) => h || '_').join('')}, yazılan ${T.join('')}`); assert.ok(z.tam());
      for (let i = T.length; i && z.dolu(); i--) z.sil(); assert.deepEqual([z.dolu(), z.oku()], [false, G.join('')], 'hepsi silinince açık harfler kalır');
    }
  });
  return `${n} düzen; ${Object.entries(say).map(([a, b]) => `${a} ${b}`).join(', ')}`;
});
dene('Yanlış harflerini yuvaya dokunarak çıkaran çocuk hangi sırayla çıkarırsa çıkarsın soldan sağa yeniden yazar: her harf yerine gider', () => {
  const r = tohumlu(3), ne = {};
  /** Y dizili; C sırasıyla dokunur, X yuvalarının harfini soldan sağa yeniden yazar */
  const onar = (ad, G, V, yazilan, Y, H, C, X) => {
    const z = M.dizgi(() => G, V); yazilan.forEach((h) => z.harf(h)); if (z.oku() !== Y.join('')) return;      // harfi yinelenen yanlış sözcük başka dizildi
    C.forEach((k) => assert.equal(z.sec(k), 'cikti')); X.forEach((k, i) => assert.ok(z.harf(H[k]) || (H[k] === H[X[i - 1]] && z.tam()), `${ad}: ${H[k]} alınmadı, açık ${G.map((h) => h || '_').join('')}, dizilen ${Y.join('')}, yazılan ${X.map((n) => H[n]).join('')}, yuvalarda ${z.oku()}`)); ne[ad] = (ne[ad] || 0) + 1;
    assert.equal(z.oku(), H.join(''), `${ad}: açık ${G.map((h) => h || '_').join('')}, dizilen ${Y.join('')}, çıkan yuvalar ${C.map((k) => k + 1)}, yazılan ${X.map((k) => H[k]).join('')}`);
  };
  herDuzen((w, H, G, V, baska) => {
    const kapali = H.map((_, k) => k).filter((k) => !G[k]), yok = () => false;
    for (const i of kapali) for (const j of kapali) if (i < j && H[i] !== H[j]) {                              // iki harfi yer değiştirmiş
      const Y = H.map((h, k) => (k === i ? H[j] : k === j ? H[i] : h));
      for (const yazilan of [Y, kapali.map((k) => Y[k])]) for (const C of [[i, j], [j, i]]) onar('iki harf ters', G, r() < 0.5 ? V : yok, yazilan, Y, H, C, [i, j]);      // yok: tahmin bankada değilmiş gibi
    }
    const fark = H.map((_, k) => k).filter((k) => baska[k] !== H[k]), C = fark.map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);      // başka sözcüğü düzeltiyor: açık harfi ezmişse çıkarınca açık harf görünür
    onar('başka sözcük, çıkardıklarını yazar', G, V, baska, baska, H, C, fark); onar('başka sözcük, yalnız boşları yazar', G, V, baska, baska, H, C, fark.filter((k) => !G[k]));
  });
  assert.ok(ne['iki harf ters'] > 60000 && Object.keys(ne).length === 3); return Object.entries(ne).map(([a, b]) => `${a} ${b}`).join(', ');
});
dene('Sözcük tamamken son harfe bir kez daha basmak harfleri kaydırmaz (açık harfle, bankada olmayan tahminle de); Sil yine bir harf çıkarır', () => {
  const r = tohumlu(9); let n = 0;
  herDuzen((w, H, G, V) => {
    const A = w.length === 5 ? TR : EN, eksik = H.filter((_, k) => !G[k]), T = [H, eksik, H.slice(G.indexOf('')), ...(G[0] ? [[H[0], ...eksik]] : []), eksik.map(() => A[Math.floor(r() * A.length)])];
    for (const X of T) {
      const z = M.dizgi(() => G, V); X.forEach((h) => z.harf(h)); if (!z.tam()) continue;
      const once = z.oku(), son = X[X.length - 1]; if (X === T[T.length - 1] && V([...X, son].join(''))) continue;
      const yuva = z.yuvalar().filter(Boolean).length; for (let i = 0; i < 2; i++) { assert.ok(!z.harf(son)); assert.equal(z.oku(), once, `açık ${G.map((h) => h || '_').join('')}, yazılan ${X.join('')}${son}`); } n++;
      z.sil(); assert.ok(z.yuvalar().filter(Boolean).length < yuva, `${once}: Sil sonrası ${z.oku()}`);
    }
  });
  return `${n} yazış`;
});
dene('Yuvalarda görünen ile BAS aynı: eksik sayısı ekrandaki boş yuva kadar; bankada olmayan sözcük de açık harfi ezmeden dizilir', () => {
  const o = ac({ store: { [M.SAVE]: JSON.stringify({ day: BUGUN, tr: { rows: [], done: false, win: false, w: 'DÜNYA' }, en: {} }) } }), z = M.dizgi(() => o.acikHarfler('tr'), (w) => o.sozcukMu('tr', w)), yaz = (w) => [...w].forEach((h) => z.harf(h));
  const bos = () => z.yuvalar().filter((h, k) => !h && !o.acikHarfler('tr')[k]).length;
  yaz('KALEM'); o.bas('tr', z.oku()); z.temizle(); yaz('SABUN'); o.bas('tr', z.oku()); z.temizle();
  assert.deepEqual(o.acikHarfler('tr'), ['D', '', '', '', '']);
  assert.equal(z.siradaki(), 1, 'sıradaki yuva boş olandır'); yaz('ÜN'); assert.deepEqual(z.yuvalar(), ['', 'Ü', 'N', '', '']); assert.deepEqual(o.bas('tr', z.oku()), { tur: 'kisa', eksik: 2 }); assert.equal(bos(), 2);
  yaz('YA'); assert.equal(z.oku(), 'DÜNYA'); z.temizle();
  yaz('ALGA'); assert.equal(z.oku(), 'DALGA'); assert.ok(z.harf('X'), 'başka sözcüğü baştan yazan sürdürür'); assert.equal(z.oku(), 'ALGAX'); assert.ok(!z.harf('X')); z.sil(); assert.equal(z.oku(), 'DALGA');
  z.temizle(); yaz('ÜNYA'); assert.ok(!z.harf('A')); assert.equal(z.oku(), 'DÜNYA'); assert.equal(o.bas('tr', z.oku()).puan, 200);
});
dene('Yuvaya dokunmak: dizilmiş harf çıkar, sıradaki harf oraya oturur, sona gelince baştaki boşa döner; açık harfe dokunmak bir şey yapmaz', () => {
  let G = ['', '', '', '', '']; const z = M.dizgi(() => G), yaz = (w) => [...w].forEach((h) => z.harf(h)), Y = () => z.yuvalar().map((h) => h || '_').join('');
  yaz('KALEM'); assert.equal(z.sec(1), 'cikti'); assert.equal(Y(), 'K_LEM'); assert.equal(z.siradaki(), 1); yaz('O'); assert.equal(Y(), 'KOLEM'); assert.ok(!z.harf('X'), 'dolu yuvalara harf sığmaz'); z.sil(); assert.equal(Y(), 'K_LEM', 'Sil son yazılanı çıkarır'); z.sil(); assert.equal(Y(), 'K_LE_'); yaz('AM'); assert.equal(Y(), 'KALEM', 'Sil de boşaltır: yazı en soldaki boştan sürer'); z.temizle();
  assert.equal(z.sec(3), 'secildi'); yaz('ABC'); assert.equal(Y(), 'C__AB'); for (let i = 0; i < 5; i++) z.sil(); assert.equal(z.siradaki(), 0, 'hepsi silinince baştan'); assert.equal(z.sec(0), '', 'zaten sıradaki');
  yaz('DÜYNA'); z.sec(2); assert.equal(z.siradaki(), 2); z.sec(3); assert.equal(z.siradaki(), 2, 'çıkanların en soldaki'); yaz('N'); assert.equal(z.siradaki(), 3); yaz('Y'); assert.equal(Y(), 'DÜNYA');
  z.temizle(); yaz('KALEM'); z.sec(1); z.sec(3); yaz('O'); z.sec(4); yaz('AY'); assert.equal(Y(), 'KOLAY', 'yarıda bir harf daha çıkaran da soldan sürdürür'); z.temizle();
  yaz('DÜYNA'); z.sec(2); z.sec(3); assert.equal(z.sec(3), 'secildi', 'boş yuvayı seçmek yine sırayı değiştirir'); yaz('YN'); assert.equal(Y(), 'DÜNYA'); z.temizle();
  yaz('DÜYNA'); z.sec(2); z.sil(); assert.equal(Y(), 'DÜ_N_'); assert.equal(z.siradaki(), 2, 'Sil dokunulan yuvayı unutturmaz'); z.sil(); yaz('NYA'); assert.equal(Y(), 'DÜNYA'); z.temizle();
  z.sec(4); yaz('N'); assert.equal(z.sec(4), 'cikti'); assert.equal(z.siradaki(), 4, 'seçtiği yuvadaki harfi değiştiren baştaki boşa atılmaz'); yaz('MKALE'); assert.equal(Y(), 'KALEM');
  G = ['D', '', '', '', '']; z.temizle(); assert.equal(z.sec(0), ''); assert.equal(z.sec(2), 'secildi'); yaz('NYAÜ'); assert.equal(z.oku(), 'DÜNYA');
  z.temizle(); yaz('SALGI'); assert.equal(z.sec(0), 'cikti'); assert.equal(z.oku(), 'DALGI', 'altındaki açık harf görünür'); assert.equal(z.siradaki(), 0); yaz('Ç'); assert.equal(z.oku(), 'ÇALGI');
  for (const C of [[0, 1], [1, 0]]) { z.temizle(); yaz('SOLGI'); C.forEach(z.sec); yaz('ÇA'); assert.equal(z.oku(), 'ÇALGI'); }
});
dene('Yazarken harf açılırsa açılan görünür: akış yeniden dizilir, tam sözcükte yalnız uymayan harf çekilir', () => {
  let G = ['', '', '', '', '']; const z = M.dizgi(() => G), yaz = (w) => [...w].forEach((h) => z.harf(h)), acil = (k, h) => { const once = z.yuvalar(); G = G.map((x, i) => (i === k ? h : x)); z.ac(k, once); };
  yaz('ÜN'); acil(0, 'D'); assert.equal(z.oku(), 'DÜN'); assert.equal(z.siradaki(), 3);
  G = G.map(() => ''); z.temizle(); yaz('KALEM'); acil(0, 'D'); assert.equal(z.oku(), 'DALEM'); assert.deepEqual(z.yuvalar(), ['', 'A', 'L', 'E', 'M']);
  G = G.map(() => ''); z.temizle(); z.sec(2); yaz('NYAKÜ'); assert.equal(z.oku(), 'KÜNYA'); acil(0, 'D'); assert.equal(z.oku(), 'DÜNYA');
  G = G.map(() => ''); z.temizle(); yaz('DÜYNA'); z.sec(2); acil(0, 'D'); z.sec(3); yaz('NY'); assert.equal(z.oku(), 'DÜNYA', 'araya İpucu giren de soldan sürdürür');
});
dene('Bütün harfler açılınca iz üstünden dizilir: boş yuvayla BAS kazandırmaz, yarım yazı kâğıt yakmaz', () => {
  const o = ac({ store: { [M.SAVE]: JSON.stringify({ day: BUGUN, tr: { rows: [{ guess: 'DÜNKÜ', marks: ['g', 'g', 'g', 'x', 'x'] }, { guess: 'KAYYA', marks: ['x', 'y', 'x', 'g', 'g'] }], done: false, win: false, w: 'DÜNYA' }, en: {} }) } }), z = M.dizgi(() => o.acikHarfler('tr'), (w) => o.sozcukMu('tr', w));
  assert.equal(o.ipuclari('tr').harfler.join(''), 'DÜNYA'); assert.deepEqual([z.tam(), z.oku()], [false, '']);
  assert.equal(o.bas('tr', z.oku()).tur, 'kisa'); z.harf('D'); assert.equal(o.bas('tr', z.oku()).tur, 'kisa'); assert.equal(o.tahta('tr').rows.length, 2);
  for (const h of 'ÜNYA') z.harf(h); assert.equal(o.bas('tr', z.oku()).tur, 'dogru');
});

/* ================= robotlar ================= */
dene('Ekranda rastgele basan robot (harf, Sil, yuva, İpucu, BAS): açık harflerle de yüz sayfadan en çok beşini bilir, üç mühür binde beşi geçmez, hiç takılmaz', () => {
  const s = { t: D('2027-1-1') }, o = ac({ saat: s }), r = tohumlu(11); let uc = 0, muhur = 0, basis = 0;
  for (let i = 0; i < 1000; i++) {
    s.t = D('2027-1-1') + i * 864e5; o.gunBak();
    for (const [d, A] of [['tr', TR], ['en', EN]]) {
      const z = M.dizgi(() => o.acikHarfler(d), (w) => o.sozcukMu(d, w));
      while (!o.tahta(d).bitti) {
        assert.ok(++basis < 400000, 'takıldı'); const x = r();
        if (x < 0.8 && !z.tam()) z.harf(A[Math.floor(r() * A.length)]); else if (x < 0.04) z.sil(); else if (x < 0.06) z.sec(Math.floor(r() * M.BOY[d])); else if (x < 0.065) { const y = z.yuvalar(), h = o.ipucuAc(d); if (typeof h.acilan === 'number') z.ac(h.acilan, y); }
        else { const c = o.bas(d, z.oku()); if (c.tur === 'yanlis' || c.tur === 'dogru' || c.tur === 'bilemedi') z.temizle(); else if (c.tur !== 'kisa') while (z.dolu()) z.sil(); if (c.muhur) { muhur++; if (c.muhur === 3) uc++; } }
      }
    }
  }
  assert.ok(uc <= 10, `2000 sayfada ${uc} kez üç mühür`); assert.ok(muhur <= 100, `2000 sayfada ${muhur} kez bildi`);
  return `2000 sayfa, ${basis} dokunuş, ${muhur} bilindi, ${uc} üç mühür`;
});
dene('Rastgele harf robotu: 1000 günde mühür yok, hiç takılmaz; kusursuz çocuk hep 300 ve 3 mühür', () => {
  const s = { t: D('2027-1-1') }, o = ac({ saat: s }), k = ac({ saat: s }), rastgele = tohumlu(7); let muhur = 0, basis = 0;
  for (let i = 0; i < 1000; i++) {
    s.t = D('2027-1-1') + i * 864e5; o.gunBak(); k.gunBak();
    for (const [d, A] of [['tr', TR], ['en', EN]]) {
      while (!o.tahta(d).bitti) { assert.ok(++basis < 40000, 'takıldı'); if (rastgele() < 0.1) o.ipucuAc(d); const r = o.bas(d, Array.from({ length: M.BOY[d] }, () => A[Math.floor(rastgele() * A.length)]).join('')); muhur += r.muhur || 0; }
      const r = k.bas(d, k.hedef(d)); assert.deepEqual([r.puan, r.muhur], [300, 3]);
    }
  }
  assert.equal(muhur, 0, `${muhur} mühür`); assert.equal(k.ist().streak, 1000);
  return `${basis} basış, arşiv ${Math.round(k.store[M.STATS].length / 1024)} KB`;
});

console.log(`Günlük Kelime: ${gecen} geçti, ${kalan} düştü`);
process.exit(kalan ? 1 : 0);
