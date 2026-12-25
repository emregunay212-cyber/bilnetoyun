/* Günlük Kelime — kayıt, kip ve kutu boyu denetimi (tarayıcısız): node tests/gunluk-kelime-motor.mjs   (KOK=<klasör> → başka sürüm)
   Oyunun gerçek game.js dosyası sahte belge ve saatle koşar (tests/helpers/kucuk-belge.js). */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { ac } = createRequire(import.meta.url)('./helpers/kucuk-belge.js');
const YANLIS = { tr: 'ZZZZZ', en: 'ZZZZ' }, SONUC_MS = 5000, BUGUN = '2026-12-25';
let gecen = 0, kalan = 0;
async function dene(ad, is) { const t = Date.now(); try { const not = await is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}  ${Date.now() - t} ms`); } catch (e) { kalan++; console.log(`  DÜŞTÜ  ${ad}\n         ${e.message.split('\n').slice(0, 6).join('\n         ')}`); } }

async function yeni(o) {
  const a = ac('gunluk-kelime', o); await a.bekle();
  return Object.assign(a, {
    kelime: (kip) => a.ev(`todaysWord('${kip}')[0]`),
    gonder: (s) => { a.yaz(s); a.tus('Enter'); },
    kip: (i) => a.belge.querySelectorAll('.modeBtn')[i].click(),
    kuyruk: () => a.oku('bilnet_score_queue') || [],
    ist: () => a.oku('gunlukkelime_stats'),
    pencere: () => a.$('endTitle').textContent + ' | ' + a.$('endSub').textContent + ' | ' + a.$('meaningBox').innerHTML,
    acik: () => a.$('endVeil').classList.contains('show'),
    cs: () => parseInt(a.$('grid').style['--cs'], 10),
  });
}

for (const [ilk, son, adi] of [['tr', 'en', 'Türkçe'], ['en', 'tr', 'İngilizce']]) {
  await dene(`${adi} kelimeyi bil, hemen öteki dile geç: kendi sonucun görünür, öteki bulmacanın cevabı görünmez`, async () => {
    for (const ms of [0, 100, 500, 900]) {
      const a = await yeni(); if (ilk === 'en') a.kip(1);
      const w = a.kelime(ilk), oteki = a.kelime(son);
      a.gonder(w); a.saat.ilerle(ms); a.kip(son === 'en' ? 1 : 0); a.saat.ilerle(SONUC_MS); await a.bekle();
      assert.ok(a.acik()); assert.match(a.pencere(), /^1\. denemede buldun! \| \+300 puan/);
      assert.ok(a.pencere().includes(w)); assert.ok(!a.pencere().includes(oteki), `${ms} ms: ${a.pencere()}`);
      assert.deepEqual(a.kuyruk().map((k) => [k.gameId, k.score, k.stats]), [['gunluk-kelime', 300, { tries: 1, mode: ilk, word: w }]]);
      assert.deepEqual(a.ist().dist, [1, 0, 0, 0, 0, 0]);
      assert.equal(a.ev('locked'), false, 'öteki bulmaca oynanabilir'); assert.equal(a.ev(`S.${son}.rows.length`), 0);
      assert.deepEqual(a.hatalar, []);
    }
  });
}
await dene('Bilemeyen çocuk da hemen öteki dile geçince yalnız kendi kelimesini görür', async () => {
  const a = await yeni(), w = a.kelime('tr');
  for (let i = 0; i < 6; i++) { a.gonder(YANLIS.tr); if (i < 5) a.saat.ilerle(1500); }
  a.kip(1); a.saat.ilerle(SONUC_MS); await a.bekle();
  assert.match(a.pencere(), /Bugünlük bu kadar!/); assert.ok(a.pencere().includes(w)); assert.ok(!a.pencere().includes(a.kelime('en')), a.pencere());
  assert.deepEqual(a.kuyruk(), []); assert.equal(a.ist().plays, 1); assert.equal(a.ist().wins, 0);
});
await dene('Bilince ANINDA kaydedilir: hemen çıkan çocuk puanını, serisini yitirmez; yeniden açınca ikinci kez yazılmaz', async () => {
  for (const ms of [0, 300, 900]) {
    const a = await yeni(); a.gonder(a.kelime('tr')); a.saat.ilerle(ms); await a.bekle();
    assert.equal(a.kuyruk().length, 1, `${ms} ms sonra çıkış: puan kuyrukta`); assert.equal(a.kuyruk()[0].score, 300);
    assert.deepEqual(a.ist(), { plays: 1, wins: 1, streak: 1, lastWinDay: BUGUN, best: 300, dist: [1, 0, 0, 0, 0, 0] });
    a.gizle(true); await a.bekle();
    const b = await yeni({ store: a.store }); b.gonder(b.kelime('tr')); b.saat.ilerle(SONUC_MS); b.gizle(true); b.gizle(false); await b.bekle();
    assert.equal(b.kuyruk().length, 1); assert.equal(b.ist().plays, 1); assert.match(b.$('streakChip').textContent, /1$/);
  }
});
await dene('Pencere açılınca, kapanınca, sekme gidip gelince sonuç ikinci kez yazılmaz; iki dil iki ayrı kayıt', async () => {
  const a = await yeni(); a.gonder(a.kelime('tr')); a.saat.ilerle(SONUC_MS); a.$('endOk').click(); a.tus('Enter'); a.gizle(true); a.gizle(false); a.saat.ilerle(SONUC_MS); await a.bekle();
  a.kip(1); a.gonder(YANLIS.en); a.saat.ilerle(1500); a.gonder(a.kelime('en')); a.saat.ilerle(SONUC_MS); await a.bekle();
  assert.deepEqual(a.kuyruk().map((k) => [k.score, k.stats.mode]), [[300, 'tr'], [250, 'en']]);
  assert.deepEqual(a.ist(), { plays: 2, wins: 2, streak: 1, lastWinDay: BUGUN, best: 300, dist: [1, 1, 0, 0, 0, 0] });
});
await dene('Gece yarısından hemen önce bilen çocuk o günün kelimesini görür, yarının cevabını değil', async () => {
  const a = await yeni({ now: new Date(2026, 11, 25, 23, 59, 59, 500).getTime() }), w = a.kelime('tr');
  a.gonder(w); a.saat.ilerle(SONUC_MS); await a.bekle();
  const yarin = a.kelime('tr'); assert.notEqual(yarin, w); assert.ok(a.pencere().includes(w), a.pencere()); assert.ok(!a.pencere().includes(yarin));
});
await dene('Eski kayıt bozulmaz: dünkü seri 7 → 8, öteki alanlar durur; bugünü çözülmüş tahta yeniden puan vermez', async () => {
  const eski = { plays: 9, wins: 7, streak: 7, lastWinDay: '2026-12-24', best: 350, dist: [0, 7, 0, 0, 0, 0] };
  const a = await yeni({ store: { gunlukkelime_stats: JSON.stringify(eski) } }); a.gonder(a.kelime('tr')); a.saat.ilerle(SONUC_MS); await a.bekle();
  assert.deepEqual(a.ist(), { plays: 10, wins: 8, streak: 8, lastWinDay: BUGUN, best: 350, dist: [1, 7, 0, 0, 0, 0] });
  const g = a.oku('gunlukkelime_save'), b = await yeni({ store: { gunlukkelime_save: JSON.stringify(g), gunlukkelime_stats: JSON.stringify(eski) } });
  b.gonder(b.kelime('tr')); b.saat.ilerle(SONUC_MS); await b.bekle(); assert.deepEqual(b.ist(), eski); assert.deepEqual(b.kuyruk(), []);
});
await dene('Kutu boyu ene VE boya bakar: 6 satır kalan boya sığar; telefon dönünce ve dil değişince yenilenir', async () => {
  // [çerçeve eni, tahtaya kalan boy]: 1366x768, 1280x720, 1366x625, 390x780, 390x664, 360x640, 320x568, 844x390
  for (const [en, boy] of [[1334, 396], [1248, 354], [1334, 270], [358, 344], [358, 251], [328, 232], [288, 174], [828, 240]]) {
    const a = await yeni({ en, yukseklik: boy });
    for (const [i, L] of [[0, 5], [1, 4]]) {
      a.kip(i); const cs = a.cs();
      assert.ok(cs >= 24 && cs <= 58, `${en}x${boy}: ${cs}`); assert.ok(6 * cs + 30 <= boy, `${en}x${boy} ${L} harf: tahta ${6 * cs + 30} px, yer ${boy}`); assert.ok(L * cs + (L - 1) * 6 <= en - 16);
      assert.equal(a.$('grid').style.gridTemplateColumns, `repeat(${L}, ${cs}px)`);
    }
  }
  const a = await yeni({ en: 390, yukseklik: 1000 }), dik = a.cs(); a.g.innerWidth = 780; a.$('gridWrap').clientHeight = 200; a.olay('resize');
  assert.ok(6 * a.cs() + 30 <= 200, `döndükten sonra ${a.cs()} px`); a.g.innerWidth = 390; a.$('gridWrap').clientHeight = 1000; a.olay('resize'); assert.equal(a.cs(), dik);
  a.$('gridWrap').clientHeight = 10; a.olay('resize'); assert.equal(a.cs(), 24, 'yer yoksa en küçük kutu; sayfa kayar');
  assert.equal((await yeni({ en: 1334, yukseklik: 500 })).cs(), 58, 'geniş ekranda eskisi gibi');
});
await dene('Rastgele basan çocuk puan alamaz; bilenin puanı deneme arttıkça azalır', async () => {
  const H = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ']; let puan = 0;
  for (let i = 0; i < 150; i++) {
    const a = await yeni({ now: new Date(2026, 11, 1 + (i % 30), 12).getTime() });
    for (let t = 0; t < 6 && !a.ev('locked'); t++) { a.gonder(Array.from({ length: 5 }, () => H[Math.floor(Math.random() * H.length)]).join('')); a.saat.ilerle(1500); }
    await a.bekle(); puan += a.kuyruk().length;
  }
  assert.ok(puan <= 1, `150 oyunda ${puan} puan kaydı`);
  const p = []; for (let n = 1; n <= 6; n++) { const a = await yeni(); for (let i = 1; i < n; i++) { a.gonder(YANLIS.tr); a.saat.ilerle(1500); } a.gonder(a.kelime('tr')); a.saat.ilerle(SONUC_MS); await a.bekle(); p.push(a.kuyruk()[0].score); }
  assert.deepEqual(p, [300, 250, 200, 150, 100, 50]);
});

console.log(`Günlük Kelime: ${gecen} geçti, ${kalan} düştü`);
process.exit(kalan ? 1 : 0);
