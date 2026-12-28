/* Kelimelik maç kuralları (games/kelimelik/mac.js, engine.js, ai.js); tarayıcısız:
     node tests/kelimelik-mac-motor.mjs
   Joker, pas, bitiş, kopma ve dönüş, odaya katılma, yabancıdan gelen odanın denetimi, iletiler; 200 benzetim maçı.
   Başka bir sürümü sınamak için: KELIMELIK_KOK=<oyunun klasörü>  (eski sürümde mac.js yoktur, kurallar ekran kodunun içindeydi) */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const KOK = (process.env.KELIMELIK_KOK || fileURLToPath(new URL('../games/kelimelik/', import.meta.url))).replace(/[\\/]*$/, '/');
const oku = (f) => (fs.existsSync(KOK + f) ? fs.readFileSync(KOK + f, 'utf8') : '');
const betik = (f) => oku(f).replace(/^if \(typeof module.*$/m, '');
const { E, M, D, AI } = new Function(['dict.js', 'engine.js', 'mac.js', 'ai.js'].map(betik).join('\n')
  + '\n;return { E: KelimelikEngine, M: typeof KelimelikMac === "undefined" ? null : KelimelikMac, D: KelimelikDict, AI: KelimelikAI };')();
D.kur(oku('words.txt'), oku('yaygin.txt'), oku('suzgec.txt'));

/** Veritabanından geçmiş gibi: null, boş dizi ve boş nesne saklanmaz */
const vt = (v) => {
  if (v === null || v === undefined || typeof v !== 'object') return v === null ? undefined : v;
  const g = Object.entries(v).map(([k, d]) => [k, vt(d)]).filter(([, d]) => d !== undefined);
  return g.length ? (Array.isArray(v) ? g.map(([, d]) => d) : Object.fromEntries(g)) : undefined;
};
const kopya = (o) => vt(JSON.parse(JSON.stringify(o)));
const toplam = (o) => M.dizi(o.bag).length + Object.values(o.racks || {}).reduce((t, r) => t + M.dizi(r).length, 0) + M.dizi(o.board).length;
const mac = (ek = {}) => {
  const o = M.misafirOl(kopya(M.bekleme('ABCD', 'a', 'Ada', 1000)), 'b', 'Bora');
  return kopya(Object.assign(o, ek));
};
const yatay = (soz, c = 7, r = 7) => [...soz].map((letter, i) => ({ r, c: c + i, letter }));
const tasla = (soz, c = 7, r = 7) => yatay(soz, c, r).map((p) => ({ r: p.r, c: p.c, l: p.letter }));
/** Eli verilen harflere çevirir, toplam 100 kalır. Harfi rakip çekmişse (iki joker de onda olabilir) torbadan bir taşla değişir */
function elVer(o, kim, harfler) {
  const bag = M.dizi(o.bag).concat(M.eli(o, kim)), oteki = M.rakip(o, kim), rakipte = [...M.eli(o, oteki)];
  for (const l of harfler) {
    const i = bag.indexOf(l), j = rakipte.indexOf(l);
    if (i >= 0) bag.splice(i, 1);
    else { assert.ok(j >= 0, 'torbada ve rakipte yok: ' + l); rakipte[j] = null; }
  }
  o.racks[oteki] = rakipte.map((l) => l ?? bag.pop());
  o.bag = bag; o.racks[kim] = [...harfler];
  return o;
}

/* ── 200 maç: iki robot, oda her adımda veritabanından geçer; arada tahtadayken pas, kopma ve dönüş ── */
const MAC = 200, IS = 4;
function benzet(no) {
  const zor = ['kolay', 'orta', 'zor'][no % 3], s = { jokerli: 0, hata: [], hamle: 0, bitis: '' };
  let o = mac(), saat = 1000, tur = 0;
  const bak = (ne) => { const t = toplam(o); if (t !== 100) s.hata.push(`${ne}: ${t} taş`); };
  bak('dağıtım');
  for (; o.state === 'PLAYING' && tur < 200; tur++) {
    const ben = o.turn, oteki = M.rakip(o, ben), d = M.denetle(o, ben, D.isValid);
    if (!d) { s.hata.push('geçerli oda geri çevrildi'); break; }
    if (Math.random() < 0.1) {                                   // rakip koptu; bazen ikisi birden; döner
      const k = kopya(Object.assign(o, { koptu: { [oteki]: saat, ...(Math.random() < 0.3 ? { [ben]: saat } : {}) }, leftBy: oteki }));
      if (M.rakipDurumu(k, ben, saat + 29000, 0) !== 'koptu') s.hata.push('erken bitti');
      o = kopya(M.dondu(k, oteki)); if ((o.koptu || {})[ben]) o = kopya(M.dondu(o, ben));
      if (o.koptu || o.leftBy) s.hata.push('dönüşten iz kaldı');
      bak('dönüş');
    }
    const h = Math.random() < 0.08 ? null : AI.findBestMove(d.tahta, M.eli(o, ben), zor), once = M.puani(o, ben), torba = M.dizi(o.bag).length;
    if (h) {
      s.hamle++;
      const bekle = h.placed.reduce((t, p) => t + (p.joker ? 1 : 0), 0);
      const harfliPuan = E.evaluateMove(d.tahta, h.placed.map(({ r, c, letter }) => ({ r, c, letter }))).score;
      if (bekle) { s.jokerli++; if (h.score >= harfliPuan) s.hata.push('jokerin puanı 0 değil'); } else if (h.score !== harfliPuan) s.hata.push('puan kaydı');
      const el = M.eli(o, ben); for (const p of h.placed) { const i = el.indexOf(p.joker ? '*' : p.letter); if (i < 0) s.hata.push('elde olmayan taş'); else el.splice(i, 1); }
      for (const w of h.words) if (!D.isYaygin(w.word)) s.hata.push('yaygın olmayan sözcük');
      o = kopya(M.hamle(o, ben, h.placed, 'x', D.gosterilebilir));
      if (M.puani(o, ben) !== once + h.score) s.hata.push('puan işlenmedi');
      if (torba === 0 && !M.eli(o, ben).length && o.state !== 'OVER') s.hata.push('el ve torba bitti, oyun bitmedi');
    } else o = kopya(M.gec(o, ben, 'x', no % 2 ? 7 : 0));
    saat += 5000;
    bak(h ? 'hamle' : 'pas');
  }
  if (o.state !== 'OVER') s.hata.push('takıldı'); else s.bitis = o.bitis;
  return s;
}
if (!isMainThread) parentPort.postMessage(workerData.map(benzet)); else await denetle();

async function denetle() {
let gecen = 0, kalan = 0;
const bas = Date.now();
async function dene(ad, fn) {
  try { const not = await fn(); gecen++; console.log(`  ✓ ${ad}${not ? ' — ' + not : ''}`); }
  catch (e) { kalan++; console.log(`  ✗ ${ad}\n      ${String(e.message).split('\n')[0].slice(0, 300)}`); }
}
const maclar = M ? Promise.all(Array.from({ length: IS }, (_, i) => new Promise((tamam, hata) => {
  new Worker(new URL(import.meta.url), { workerData: Array.from({ length: MAC }, (_, k) => k).filter((k) => k % IS === i) }).once('message', tamam).once('error', hata);
}))).then((L) => L.flat()) : null;

/* ── Joker ── */
await dene('29 harf, alfabe sırasıyla; hepsi taş', () => {
  assert.equal(E.ALFABE, 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'); assert.equal(E.ALFABE.length, 29);
  assert.deepEqual([...E.ALFABE].sort(new Intl.Collator('tr').compare).join(''), E.ALFABE);
  for (const l of E.ALFABE) assert.ok(E.VALUES[l] > 0, l);
});
await dene('joker seçilen harf olarak okunur, puanı 0; sonraki sözcükte de 0', () => {
  const B = E.newBoard(), jk = yatay('KEDİ'); jk[0].joker = true;
  const a = E.evaluateMove(B, jk), b = E.evaluateMove(B, yatay('KEDİ'));
  assert.equal(a.words[0].word, 'KEDİ'); assert.equal(a.score, b.score - 2);              // K=1, ortadaki kare ×2
  jk.forEach((p) => { B[p.r][p.c] = { letter: p.letter, joker: !!p.joker }; });
  const ek = E.evaluateMove(B, yatay('LER', 11)), tam = E.evaluateMove(B.map((s) => s.map((t) => t && { letter: t.letter })), yatay('LER', 11));
  assert.equal(ek.words[0].word, 'KEDİLER'); assert.equal(ek.score, tam.score - 1);
});
await dene('robotun jokeri de 0 puan ve elden joker olarak düşer', () => {
  const o = elVer(mac({ turn: 'b' }), 'b', ['*', 'T']), h = AI.findBestMove(M.tahta(o), M.eli(o, 'b'), 'zor');
  assert.equal(h.placed.filter((p) => p.joker).length, 1);
  assert.equal(h.score, h.placed.reduce((t, p) => t + (p.joker ? 0 : E.letterValue(p.letter)), 0) * 2);
  const y = kopya(M.hamle(o, 'b', h.placed, 'Robot'));
  assert.equal(toplam(y), 100); assert.equal(y.scores.b, h.score);
});
await dene('jokerle iki aynı harf: gerçek taş önce kullanılır, yalnız biri joker sayılır', () => {
  for (let k = 0; k < 40; k++) {
    const el = [...'ANA*LM'], h = AI.findBestMove(E.newBoard(), el, 'zor');
    const kalan_ = el.slice(); for (const p of h.placed) { const i = kalan_.indexOf(p.joker ? '*' : p.letter); assert.ok(i >= 0); kalan_.splice(i, 1); }
  }
});
await dene('çevrim içi tahtaya gerçek harf yazılır, joker ayrı alandır; eski sürüm harfi doğru görür', () => {
  const o = elVer(mac(), 'a', [...'KED*AAA']), konan = yatay('KEDİ'); konan[3].joker = true;
  const y = kopya(M.hamle(o, 'a', konan, 'Ada', D.gosterilebilir));
  assert.deepEqual(y.board, [{ r: 7, c: 7, l: 'K' }, { r: 7, c: 8, l: 'E' }, { r: 7, c: 9, l: 'D' }, { r: 7, c: 10, l: 'İ', j: 1 }]);
  assert.deepEqual(y.last.words, ['KEDİ']); assert.equal(y.turn, 'b'); assert.equal(toplam(y), 100);
  assert.deepEqual(M.tahta(y)[7][10], { letter: 'İ', joker: true });
  assert.ok(M.denetle(y, 'b', D.isValid).sozler.has('KEDİ'));
});

/* ── Hamle ve pas ── */
await dene('hamle: sırası olmayanın, elinde olmayanın, biten oyunun hamlesi yazılmaz', () => {
  const o = () => elVer(mac(), 'a', [...'KEDİAAA']);
  assert.equal(M.hamle(o(), 'b', yatay('KEDİ')), undefined);
  assert.equal(M.hamle(o(), 'a', yatay('KEDİLER')), undefined);
  assert.equal(M.hamle(Object.assign(o(), { state: 'OVER' }), 'a', yatay('KEDİ')), undefined);
  assert.equal(M.hamle(Object.assign(o(), { board: tasla('AT') }), 'a', yatay('KEDİ')), undefined);        // kare bu arada doldu
  assert.equal(M.gec(o(), 'b'), undefined);
});
await dene('pas: bütün taşlar torbaya döner, toplam 100; torba azsa robot oyununda el aynı kalır', () => {
  for (let k = 0; k < 50; k++) { const y = kopya(M.gec(mac(), 'a', 'Ada')); assert.equal(toplam(y), 100); assert.equal(M.eli(y, 'a').length, 7); assert.equal(y.turn, 'b'); }
  const o = Object.assign(M.yeni(['ben', 'robot']), { bag: ['A', 'B'] }), el = M.eli(o, 'ben');
  assert.deepEqual(M.eli(M.gec(o, 'ben', '', 7), 'ben'), el);
});
await dene('bitiş: torba boşken taşını bitiren oyunu bitirir (iki oyuncu ve tek başına); art arda dört pas da bitirir', () => {
  const son = (o) => kopya(M.hamle(Object.assign(o, { bag: [], racks: Object.assign({}, o.racks, { [o.turn]: ['A', 'T'] }) }), o.turn, yatay('AT'), 'x'));
  const iki = son(mac()); assert.deepEqual([iki.state, iki.bitis, iki.winner], ['OVER', 'tas', 'a']);
  const tek = son(M.yeni(['ben'])); assert.deepEqual([tek.state, tek.bitis, tek.winner], ['OVER', 'tas', 'ben']);
  let o = mac(); for (let i = 0; i < 4; i++) { assert.equal(o.state, 'PLAYING'); o = kopya(M.gec(o, o.turn)); }
  assert.deepEqual([o.state, o.bitis, o.winner], ['OVER', 'pas', 'draw']);
});
await dene('tek başına: torba doluyken pas bitirmez; torba boşken ikinci pas bitirir', () => {
  let o = M.yeni(['ben']); for (let i = 0; i < 9; i++) { o = kopya(M.gec(o, 'ben')); assert.equal(o.state, 'PLAYING'); assert.equal(o.turn, 'ben'); }
  o = Object.assign(M.yeni(['ben']), { bag: [] });
  o = kopya(M.gec(o, 'ben')); assert.equal(o.state, 'PLAYING');
  o = kopya(M.gec(o, 'ben')); assert.equal(o.state, 'OVER');
});
await dene('el birleştirme: çocuğun dizdiği sıra ve taş kimlikleri korunur', () => {
  let n = 0; const id = () => 'y' + ++n, eski = [...'ATKAM'].map((letter, i) => ({ id: i, letter }));
  assert.deepEqual(M.elBirlestir(eski, [...'AAKTM'], id), eski); assert.equal(n, 0);
  assert.deepEqual(M.elBirlestir(eski, [...'KAZE'], id).map((t) => t.id + t.letter), ['0A', '2K', 'y1Z', 'y2E']);
});

/* ── Odaya katılma ── */
await dene('katılma: ikinci misafir yazamaz ("oda dolu"); bozuk torbayla gelen oda temiz torbayla başlar', () => {
  const o = kopya(M.bekleme('ABCD', 'a', 'Ada', 1000)), dolu = kopya(M.misafirOl(o, 'b', 'Bora'));
  assert.deepEqual([dolu.state, dolu.pids, dolu.turn, toplam(dolu)], ['PLAYING', ['a', 'b'], 'a', 100]);
  assert.equal(dolu.createdAt, 1000); assert.deepEqual(dolu.names, { a: 'Ada', b: 'Bora' });
  assert.equal(M.misafirOl(kopya(dolu), 'c', 'Can'), undefined); assert.equal(M.nedenKatilamaz(dolu), 'full');
  assert.equal(M.nedenKatilamaz({ state: 'OVER' }), 'over'); assert.equal(M.nedenKatilamaz(null), 'not-found');
  const kotu = kopya(M.misafirOl(Object.assign(kopya(M.bekleme('ABCD', 'a', 'Ada', 1)), { bag: ['<b>', 'A'] }), 'b', 'Bora'));
  assert.equal(toplam(kotu), 100); assert.ok(M.denetle(kotu, 'a', D.isValid));
});
await dene('katılırken vazgeçen: oynanmadıysa oda beklemeye döner; oynandıysa ayrıldı yazılır', () => {
  const y = kopya(M.katilmaktanVazgec(mac(), 'b'));
  assert.deepEqual([y.state, y.pids, y.names, y.bag.length, y.racks], ['WAITING', ['a'], { a: 'Ada' }, 100, undefined]);
  assert.equal(kopya(M.katilmaktanVazgec(mac({ board: tasla('AT') }), 'b')).leftBy, 'b');
  assert.equal(kopya(M.katilmaktanVazgec(mac({ koptu: { a: 5 }, leftBy: 'a' }), 'b')).state, 'PLAYING', 'kurucusu kopuk oda beklemeye dönmez');
  assert.equal(M.katilmaktanVazgec(mac({ leftBy: 'a' }), 'b'), null, 'ikisi de çıktı: oda silinir');
  assert.equal(kopya(M.katilmaktanVazgec(mac({ koptu: { b: 5 }, leftBy: 'b' }), 'b')).state, 'WAITING', 'katılırken kopan, dönünce vazgeçerse kurucu yine bekler');
});
await dene('katılma yazısının yanıtı kaybolduysa yeniden deneme aynı koltuğu bulur; odadaki eski misafirin izi oyuna geçmez', () => {
  const y = kopya(M.misafirOl(mac({ koptu: { b: 5 }, leftBy: 'b' }), 'b', 'Bora'));
  assert.deepEqual([y.state, y.pids, y.koptu, y.leftBy, toplam(y)], ['PLAYING', ['a', 'b'], undefined, undefined, 100]);
  const izli = Object.assign(kopya(M.bekleme('ABCD', 'a', 'Ada', 1)), { koptu: { eski: 5 }, cikti: { eski: 1 }, leftBy: 'eski', hizli: 1 }), z = kopya(M.misafirOl(izli, 'c', 'Can'));
  assert.deepEqual([z.state, z.koptu, z.cikti, z.leftBy, z.hizli], ['PLAYING', undefined, undefined, undefined, undefined]);
  assert.equal(M.rakipDurumu(z, 'a', 99999, 0), 'oynuyor');
});
await dene('bozuk bekleyen oda: kurucunun kimliği alan adı olamayacaksa katılınmaz, hata da fırlamaz', () => {
  const kotu = [['a.b/c'], [{ x: 1 }], [5], [''], ['x'.repeat(60)], ['a', 'b'], [], 'metin', undefined];
  for (const pids of kotu) {
    const o = { state: 'WAITING', createdAt: 1, pids, bag: ['A'] };
    assert.equal(M.katilabilir(o), false, JSON.stringify(pids)); assert.equal(M.misafirOl(o, 'b', 'Bora'), undefined, JSON.stringify(pids));
  }
  assert.equal(M.katilabilir(null), false); assert.equal(M.katilabilir(mac()), false); assert.equal(M.katilabilir(kopya(M.bekleme('ABCD', 'pab12_-', 'Ada', 1))), true);
});

/* ── Kopma ── */
await dene('kopma: 30 saniye beklenir, dönen kaldığı yerden sürer, dönmeyenin oyunu biter', () => {
  const o = mac({ koptu: { b: 50000 }, leftBy: 'b', board: tasla('AT'), scores: { a: 4, b: 9 } });
  assert.equal(M.rakipDurumu(o, 'a', 50000, 0), 'koptu'); assert.equal(M.rakipDurumu(o, 'a', 79999, 0), 'koptu'); assert.equal(M.rakipDurumu(o, 'a', 80000, 0), 'donmedi');
  assert.equal(M.kopmaylaBitir(kopya(o), 'a', 79999, 0), undefined);
  assert.deepEqual(M.rakipDurumu(M.kopmaylaBitir(kopya(o), 'a', 80000, 0), 'a', 80000, 0) && ['OVER', 'koptu', 'a'], (({ state, bitis, winner }) => [state, bitis, winner])(M.kopmaylaBitir(kopya(o), 'a', 80000, 0)));
  const y = kopya(M.dondu(kopya(o), 'b')), { koptu, leftBy, ...kalan_ } = o;
  assert.ok(koptu && leftBy); assert.deepEqual(y, kalan_, 'taşlar, puan, sıra aynı');
  assert.equal(M.rakipDurumu(y, 'a', 999999, 0), 'oynuyor'); assert.equal(M.dondu(y, 'b'), undefined, 'yazacak bir şey yok');
  assert.equal(M.kopmaylaBitir(y, 'a', 999999, 0), undefined, 'dönenin oyunu bitirilmez');
});
await dene('kopma: ikisi birden koptuysa önce dönen, ötekine tam süre tanır; öteki dönerken onun izi silinmez', () => {
  const o = mac({ koptu: { a: 1000, b: 1200 }, leftBy: 'b' }), y = kopya(M.dondu(o, 'a'));
  assert.deepEqual([y.koptu, y.leftBy], [{ b: 1200 }, 'b']);
  assert.equal(M.rakipDurumu(y, 'a', 61000, 60000), 'koptu'); assert.equal(M.rakipDurumu(y, 'a', 90000, 60000), 'donmedi');
});
await dene('bilerek çıkan hemen "ayrıldı"; ikisi de çıkınca ya da bekleyen kurucu çıkınca oda silinir', () => {
  const y = kopya(M.ayril(mac(), 'b')); assert.equal(y.leftBy, 'b'); assert.equal(M.rakipDurumu(y, 'a', 0, 0), 'ayrildi');
  assert.equal(M.ayril(y, 'a'), null);
  const k = kopya(M.ayril(mac({ koptu: { b: 5 }, leftBy: 'b' }), 'a')); assert.deepEqual([k.leftBy, k.koptu], ['a', { b: 5 }], 'dönen, ötekinin çıktığını görür');
  assert.equal(M.rakipDurumu(kopya(M.dondu(k, 'b')), 'b', 0, 0), 'ayrildi');
  assert.equal(M.ayril(M.bekleme('ABCD', 'a', 'Ada', 1), 'a'), null); assert.equal(M.ayril(mac(), 'z'), undefined);
  assert.equal(M.rakipDurumu(mac({ leftBy: 'b' }), 'a', 0, 0), 'ayrildi', 'eski sürüm koparsa yalnız leftBy yazar');
});
await dene('çıkış izi ezilmez: çıkandan sonra kopan (sunucu leftBy\'ı değiştirir) dönünce rakibinin gittiğini görür, oda silinir', () => {
  const cikti = kopya(M.ayril(mac(), 'a')), ezildi = kopya(Object.assign(cikti, { koptu: { b: 5000 }, leftBy: 'b' }));       // b'nin kopma sözü
  const y = kopya(M.dondu(ezildi, 'b'));
  assert.deepEqual([y.koptu, y.leftBy], [undefined, undefined]);
  assert.equal(M.rakipDurumu(y, 'b', 999999, 0), 'ayrildi'); assert.equal(M.ayril(y, 'b'), null);
  assert.equal(M.kopmaylaBitir(kopya(Object.assign(mac(), { cikti: { b: 1 }, koptu: { b: 1 }, leftBy: 'b' })), 'a', 999999, 0), undefined, 'çıkanın kopması beklenmez');
});
await dene('odada oturmayan birinin adı leftBy\'a yazılırsa oyun sürer', () => {
  assert.equal(M.rakipDurumu(mac({ leftBy: 'yabanci', koptu: { yabanci: 5 } }), 'a', 99999, 0), 'oynuyor');
  assert.equal(kopya(M.ayril(mac({ leftBy: 'yabanci' }), 'a')).leftBy, 'a');
});

/* ── Yabancıdan gelen oda ── */
await dene('denetim: kare dışı, harf olmayan, üst üste, kopuk ya da sözlükte olmayan taş geri çevrilir', () => {
  const bak = (ek, ben = 'a') => !!M.denetle(mac(ek), ben, D.isValid);
  assert.ok(bak({}) && bak({ board: tasla('KEDİ') }) && bak({ board: tasla('EVLER') }), 'çekimli sözcük de sürer');
  const kotu = {
    'kare dışı': [{ r: 7, c: 7, l: 'A' }, { r: 7, c: 15, l: 'T' }], 'kesirli': [{ r: 7, c: 7.5, l: 'A' }], 'metin kare': [{ r: '7', c: 7, l: 'A' }],
    'iki harf': [{ r: 7, c: 7, l: 'AT' }], 'küçük harf': tasla('at'), 'yabancı harf': tasla('WQ'), 'işaretleme': [{ r: 7, c: 7, l: '<b>' }], 'boş': [{ r: 7, c: 7 }],
    'üst üste': [...tasla('AT'), { r: 7, c: 7, l: 'B' }], 'ortada değil': tasla('AT', 0, 0), 'aralıklı': [...tasla('AT'), ...tasla('EV', 10)],
    'sözlükte yok': tasla('KTRB'), 'çapraz bozuk': [...tasla('KEDİ'), { r: 8, c: 7, l: 'Ğ' }],
  };
  for (const [ad, board] of Object.entries(kotu)) assert.equal(bak({ board }), false, ad);
  assert.equal(bak({ racks: { a: ['A', 'kötü yazı'], b: [] } }), false, 'el'); assert.equal(bak({ bag: ['A', 'yazı'] }), false, 'torba');
  assert.equal(M.denetle(mac({ board: { 0: { r: 7, c: 7, l: 'A' }, 5: { r: 7, c: 8, l: 'T' } } }), 'a', D.isValid).sozler.has('AT'), true, 'seyrek dizi nesne gelir');
});
await dene('eski sürümün harfi sorulmamış jokeri: bir harfle sözcük oluyorsa oyun sürer, iletide yalnız puan yazılır; ikiden çok joker taşı olmaz', () => {
  const bak = (soz) => M.denetle(mac({ board: tasla(soz) }), 'a', D.isValid, D.gosterilebilir);
  for (const s of ['EV*', 'KED*', '*V', 'K*D*']) assert.ok(bak(s), s);
  for (const s of ['KT*B', 'E*V*L*R', '*'.repeat(8)]) assert.equal(bak(s), null, s);
  assert.equal(M.rakipSozu({ by: 'b', words: ['EV*'], score: 9 }, bak('EV*').sozler, D.gosterilebilir), 'Rakibin 9 puan aldı. ');
});
await dene('harfsiz joker, geçtiği BÜTÜN sözcükleri geçerli yapan harfle çizilir; noktalı yarım sözcük hiç gösterilmez', () => {
  const bak = (board) => M.denetle(mac({ board }), 'a', D.isValid, D.gosterilebilir), okunan = (d, t) => d.tahta[t.r][t.c];
  assert.deepEqual([...bak(tasla('K*Dİ')).sozler], ['KEDİ']); assert.deepEqual(okunan(bak(tasla('KED*')), { r: 7, c: 10 }), { letter: 'İ', joker: true });
  // KED* yatay, *T dikey: tek başına ikisine de uyan harfler ayrı olabilir, seçilen ikisine birden uyar
  const kesen = bak([...tasla('KED*'), { r: 8, c: 10, l: 'T' }]); assert.deepEqual([...kesen.sozler].sort(), ['KEDİ', 'İT'].sort());
  assert.equal(bak([...tasla('KED*'), { r: 8, c: 10, l: 'J' }]), null, 'ikisine birden uyan harf yok');
  // Her uzunlukta sözcüğün her harfi gizlenir: ya geçerli bir sözcük çizilir ya oda geri çevrilir
  const sozler = oku('words.txt').split('\n').map((w) => w.trim()).filter((w) => w.length > 1 && w.length < 7); let n = 0, tercihli = 0;
  for (let k = 0; k < sozler.length; k += 97) for (let i = 0; i < sozler[k].length; i++) {
    const w = sozler[k], d = bak(tasla(w.slice(0, i) + '*' + w.slice(i + 1)));
    if (!d) continue;
    const [s] = d.sozler; n++;
    assert.ok(!s.includes('*') && D.isValid(s), 'çizilen sözcük geçersiz'); assert.ok(d.tahta.flat().every((t) => !t || t.letter !== '*'));
    if (D.gosterilebilir(w)) { tercihli++; assert.ok(D.gosterilebilir(s), 'gösterilebilir seçenek varken gizlisi çizildi'); }
  }
  assert.ok(n > 300 && tercihli > 200, n + ' / ' + tercihli);
  return n + ' gizlenmiş harf';
});
await dene('harfsiz jokere eklenen hamle: çizilen harf odaya da yazılır, sözcük herkeste aynı okunur', () => {
  const o = elVer(mac({ board: tasla('KED*') }), 'a', [...'LERAAAA']), d = M.denetle(o, 'a', D.isValid, D.gosterilebilir), konan = yatay('LER', 11);
  assert.equal(E.evaluateMove(d.tahta, konan).words[0].word, 'KEDİLER');
  const y = kopya(M.hamle(M.harfle(o, d.tahta), 'a', konan, 'Ada', D.gosterilebilir));
  assert.deepEqual(y.board[3], { r: 7, c: 10, l: 'İ', j: 1 }); assert.equal(y.scores.a, E.evaluateMove(d.tahta, konan).score); assert.ok(M.denetle(y, 'b', D.isValid).sozler.has('KEDİLER'));
});
await dene('ileti: gösterilemeyen, tahtada durmayan sözcük yazılmaz, yalnız puan yazılır', () => {
  const T = new Set(['KEDİ', 'EVLER', 'KIRIM']), g = D.gosterilebilir, s = (words, score = 14) => M.rakipSozu({ by: 'b', words, score }, T, g);
  assert.equal(s(['KEDİ']), 'Rakip: KEDİ (+14). '); assert.equal(s(['EVLER']), 'Rakibin 14 puan aldı. ');
  assert.ok(D.isValid('KIRIM')); assert.equal(s(['KIRIM']), 'Rakibin 14 puan aldı. '); assert.equal(s(['KEDİ', 'KIRIM']), 'Rakip: KEDİ (+14). ');
  assert.equal(s(['MASA']), 'Rakibin 14 puan aldı. ', 'tahtada yok'); assert.equal(s('uzun bir cümle'), 'Rakibin 14 puan aldı. '); assert.equal(s([{}], 'çok'), 'Rakibin oynadı. ');
  assert.equal(M.rakipSozu({ pass: true }, T, g), 'Rakip pas geçti. ');
  assert.equal(M.benimSozum(14, ['KEDİ'], g), '+14 puan! (KEDİ)'); assert.equal(M.benimSozum(14, ['KIRIM'], g), '+14 puan!');
  const o = elVer(mac(), 'a', [...'KIRIMAA']);
  assert.deepEqual(M.hamle(o, 'a', yatay('KIRIM'), 'Ada', g).last.words, [], 'eski sürümün ekranına da yollanmaz');
});
await dene('rakibin adı: en çok 16 harf; adı yoksa ya da metin değilse yedek', () => {
  const ad = (n) => M.oyuncuAdi({ names: { b: n } }, 'b', 'RAKİP');
  assert.equal(ad('Muhammed Emir'), 'Muhammed Emir'); assert.equal(ad('A'.repeat(40)).length, 16);
  for (const n of [undefined, '', '  ', 'Oyuncu', { x: 1 }, 5]) assert.equal(ad(n), 'RAKİP');
});

await dene(`${MAC} benzetim maçı: taş hep 100, sözcükler yaygın, joker 0 puan, takılan yok`, async () => {
  const L = await maclar, hata = L.flatMap((m) => m.hata), say = (f) => L.filter(f).length;
  assert.deepEqual([...new Set(hata)], []); assert.equal(L.length, MAC);
  const jokerli = L.reduce((t, m) => t + m.jokerli, 0); assert.ok(jokerli > 50, 'jokerli hamle ' + jokerli);
  return `${L.reduce((t, m) => t + m.hamle, 0)} hamle, ${jokerli} jokerli; ${say((m) => m.bitis === 'tas')} maç taş bitince, ${say((m) => m.bitis === 'pas')} maç pasla bitti`;
});

console.log(`\n${gecen} geçti, ${kalan} kaldı (${((Date.now() - bas) / 1000).toFixed(0)} sn)`);
process.exitCode = kalan ? 1 : 0;
}
