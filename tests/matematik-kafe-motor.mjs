/* Matematik Kafe kural testi (tarayıcısız): node tests/matematik-kafe-motor.mjs
   20 günün her siparişi 200 tohumla üretilir: tek tam sayı yanıt, fişin adımları yanıta çıkar, para üstü verilebilir, aynı soru bir günde iki kez gelmez. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../games/matematik-kafe/js/motor.js');
const { GUN, PARA } = M, TOHUM = 200;
let sayi = 0;
const test = (ad, f) => { f(); sayi++; console.log('  ✓ ' + ad); };
const hesap = (x) => { const [a, i, b] = x.split(' '); return { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[i]; };
const hepsi = (f) => { for (let g = 0; g < GUN.length; g++) for (let t = 1; t <= TOHUM; t++) f(M.kur(g, t * 31337), g, t); };

/** Siparişin yanıtını motorun adımlarına bakmadan, yalnız ekranda görünenden yeniden hesaplar. */
function bagimsiz(G, s) {
  const tutar = s.kalem.reduce((t, k) => { const p = G.pano.find((x) => x.u === k.u); return t + (p ? k.n * p.f * (100 - (k.ind || 0)) / 100 : 0); }, 0);
  if (s.tur === 'tarif') { const T = G.tarif[s.kalem[0].u]; return T.olcu[s.ek.malzeme] * s.ek.hedef / T.kisi; }
  if (s.tur === 'ust') return s.ek.para - tutar;
  if (s.tur === 'paket') return tutar - s.ek.paket;
  if (s.tur === 'kdv') return tutar * 11 / 10;
  return tutar;
}

console.log('Matematik Kafe — motor');
test('20 gün, 5 bölüm; müşteri sayıları plandaki gibi', () => {
  assert.equal(GUN.length, 20);
  assert.deepEqual(GUN.map((g) => g.sip.length), [5, 5, 6, 6, 5, 6, 6, 6, 6, 6, 6, 7, 6, 6, 7, 7, 6, 7, 7, 8]);
});
test('bir günde en çok bir yeni konu (yeni sipariş türü) var', () => {
  const gorulen = new Set();
  GUN.forEach((g, i) => { const yeni = new Set(g.sip.map((x) => x[0]).filter((t) => !gorulen.has(t))); assert.ok(yeni.size <= 1, `${i}: ${[...yeni]}`); yeni.forEach((t) => gorulen.add(t)); });
});
test(`her sipariş ${TOHUM} tohumda: tam sayı, 0'dan büyük, görünenden bağımsız hesapla aynı`, () => hepsi((G, g, t) => {
  for (const s of G.siparis) { assert.ok(Number.isInteger(s.a) && s.a > 0 && s.a < 1000, `${g}/${t} ${s.yazi} ${s.a}`); assert.equal(s.a, bagimsiz(G, s), `${g}/${t} ${s.yazi}`); }
}));
test('fişteki her adım doğru, son adım yanıtın kendisi', () => hepsi((G) => {
  for (const s of G.siparis) { for (const x of s.adim) if (x.islem) assert.equal(hesap(x.islem), x.sonuc, x.islem); assert.equal(s.adim.at(-1).sonuc, s.a); }
}));
test('ilk ipucu yanıtı söylemez, çözüm söyler', () => hepsi((G) => {
  for (const s of G.siparis) {
    const ip = M.ipucu(s), son = ip.at(-1);
    assert.ok(ip.length >= 1 && ip.length <= 2);
    if (s.tur !== 'tek') assert.ok(son.endsWith('= ?'), son); else assert.ok(!/\d/.test(son));
    assert.ok(new RegExp(`= ${s.a}( TL)?$`).test(M.cozum(s).at(-1)));
  }
}));
test('para üstü hep bozuk paralarla verilebilir ve tabağa en çok 6 çeşit düşer', () => hepsi((G) => {
  for (const s of G.siparis) if (s.giris === 'para') assert.equal(M.toplam(M.enAz(s.a)), s.a);
}));
test('malzeme sayısı 1-12 arasında; tarifte sayılar birbirinden farklı', () => hepsi((G) => {
  for (const s of G.siparis) if (s.giris === 'say') assert.ok(s.a >= 1 && s.a <= M.SAY_SINIRI);
  for (const T of Object.values(G.tarif)) assert.equal(new Set(Object.values(T.olcu)).size, 3);
}));
test('aynı soru bir günde iki kez gelmez (ek siparişler dahil)', () => hepsi((G, g, t) => {
  for (const s of G.siparis.slice(-2)) M.ekle(G, s);
  const I = G.siparis.map((s) => s.kalem.map((k) => `${k.n}${k.u}`).sort().join() + s.yazi + JSON.stringify(s.ek));
  assert.equal(new Set(I).size, I.length, `${g}/${t}: ${I.join(' | ')}`);
}));
test('ek sipariş aynı türden, günde en çok 2', () => {
  for (let g = 0; g < 20; g++) for (let t = 1; t <= 40; t++) {
    const G = M.kur(g, t), n = G.siparis.length, s = G.siparis[1], y = M.ekle(G, s);
    if (g > 0) assert.ok(y, `${g}/${t}`);
    if (y) assert.equal(y.tur, s.tur);
    M.ekle(G, s); assert.equal(M.ekle(G, s), null); assert.ok(G.siparis.length <= n + 2);
  }
});
test('pano: ürün sayısı doğru, fiyatlar 5-60 TL ve birbirinden farklı, siparişteki her ürün panoda', () => hepsi((G, g) => {
  assert.equal(G.pano.length, GUN[g].pano.n);
  assert.equal(new Set(G.pano.map((p) => p.u)).size, G.pano.length);
  assert.equal(new Set(G.pano.map((p) => p.f)).size, G.pano.length, JSON.stringify(G.pano));
  for (const p of G.pano) { assert.ok(p.f >= 5 && p.f <= 60); if (p.ind) assert.ok(Number.isInteger(p.f * p.ind / 100), JSON.stringify(p)); }
  for (const s of G.siparis) if (s.tur !== 'tarif') for (const k of s.kalem) { const p = G.pano.find((x) => x.u === k.u); assert.ok(p); assert.equal(k.ind || 0, p.ind); }
}));
test('yeni konunun ilk siparişi kolay sayılarla gelir', () => { let kolay = 0, top = 0; hepsi((G) => { top++; if (G.siparis[0].kolay) kolay++; }); assert.ok(kolay / top > 0.98, `${kolay}/${top}`); });
test('ilk gün ilk sipariş bir simit, 10 TL', () => { for (let t = 1; t < 300; t++) { const s = M.kur(0, t).siparis[0]; assert.deepEqual([s.kalem[0].u, s.kalem[0].n, s.a], ['simit', 1, 10]); } });
test('aynı tohum aynı günü, başka tohum başka panoyu verir', () => {
  const oz = (g, t) => JSON.stringify([M.kur(g, t).pano, M.kur(g, t).siparis]);
  assert.equal(oz(7, 5), oz(7, 5));
  assert.ok(new Set(Array.from({ length: 30 }, (_, t) => oz(7, t))).size > 28);
});
test('yıldız, kalp, puan ve bahşiş', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(M.yildiz), [3, 3, 2, 2, 1, 1]);
  assert.deepEqual([0, 12, 13, 24, 25, 999].map((g) => M.kalp(g, { sure: 12 })), [3, 3, 2, 2, 1, 1]);
  assert.deepEqual([M.puan(0, 3), M.puan(1, 1), M.puan(2, 3)], [80, 35, 0]);
  assert.deepEqual([M.bahsis(0, 3), M.bahsis(1, 2), M.bahsis(2, 3)], [30, 20, 0]);
  assert.equal(M.toplam({ 1: 2, 5: 1, 20: 2 }), 47);
  assert.deepEqual(PARA, [1, 5, 10, 20, 50, 100]);
});
test('kayıt: yeni oyuncu yalnız ilk günü görür, gün bitince sıradaki açılır', () => {
  const S = M.kayitOku(null);
  assert.deepEqual([0, 1, 4].map((g) => M.acik(S, g)), [true, false, false]);
  S.gun['1-1'] = 2; assert.ok(M.acik(S, 1)); assert.ok(!M.acik(S, 2)); assert.equal(M.siradaki(S), 1);
});
test('kayıt: eski oyuncunun rekoru, sayıları korunur ve o zorluğun bölümleri açık gelir', () => {
  const S = M.kayitOku({ plays: 7, served: 40, lost: 3, bestTip: 90, best: { 1: 300, 2: 200, 3: 0, 4: 0 } });
  assert.deepEqual([S.plays, S.served, S.lost, S.bestTip, S.best[1]], [7, 40, 3, 90, 300]);
  assert.deepEqual([0, 7, 8].map((g) => M.acik(S, g)), [true, true, false]);
  assert.ok(M.acik(M.kayitOku({ best: { 3: 10 } }), 15)); assert.ok(!M.acik(M.kayitOku({ best: { 3: 10 } }), 16));
  assert.ok(M.acik(M.kayitOku({ best: { 4: 10 } }), 19));
  assert.equal(M.kayitOku(JSON.parse(JSON.stringify(S))).eski, S.eski, 'ikinci açılışta da aynı');
});
test('süsler: bölümün dört günü bitince kafeye kalıcı süs gelir', () => { const S = M.kayitOku(null); for (let i = 1; i <= 4; i++) S.gun[`2-${i}`] = 1; assert.deepEqual(M.susler(S), [false, true, false, false, false]); });
console.log(`\n${sayi} test geçti.`);
