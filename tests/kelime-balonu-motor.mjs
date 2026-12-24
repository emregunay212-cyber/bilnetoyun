/* Kelime Balonu — kural denetimi (tarayıcısız): node tests/kelime-balonu-motor.mjs   (TOHUM=50 → uzun koşu)
   Tahta her kelimede kurulur ve hep bitirilebilir mi, gösterilen köpük vurulan köpük mü, karalayan geçemez mi, kelime bankası doğru mu. */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const gerek = createRequire(import.meta.url), M = gerek('../games/kelime-balonu/js/motor.js'), B = gerek('../games/kelime-balonu/js/kelimeler.js');
const TOHUM = +process.env.TOHUM || 6, OYUN = +process.env.OYUN || 60;
const ALAN = [[7, 5.2], [7, 5.9], [7, 8.3], [11, 4.2], [11, 5.4], [7, 9]];      // [sütun, tavandan halkaya köpük boyu]: en basığı adres çubuğu açık küçük telefon
let gecen = 0, kalan = 0;
function dene(ad, is) { const t = Date.now(); try { const not = is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}  ${Date.now() - t} ms`); } catch (e) { kalan++; console.log(`  DÜŞTÜ  ${ad}\n         ${e.message.split('\n').slice(0, 6).join('\n         ')}`); } }
const yuva = (en) => [...en].map((h, i) => ({ i, h }));

dene('Kelime bankası: 64 kelime benzersiz, uzunluğu ipine uygun, resmi var, Türkçesi tek', () => {
  const E = Object.keys(B.TR), T = Object.values(B.TR);
  assert.equal(E.length, 64); assert.equal(new Set(T).size, 64);
  const icon = JSON.parse(readFileSync(new URL('../data/icons.json', import.meta.url), 'utf8')).dosyalar;
  for (const p of B.IPLER) for (const o of B.OBEK[p.no]) { assert.equal(o.length, 4); for (const en of o) { assert.match(en, /^[a-z]+$/); assert.ok(p.no < 4 ? en.length === p.no + 2 : en.length >= 6 && en.length <= 8, en); } }
  for (const en of E) { const y = `assets/images/oyun/kelime-balonu/kelime/${en}.svg`; assert.ok(existsSync(new URL('../' + y, import.meta.url)), y); assert.ok(icon[y] && icon[y].sha256, y); }
  for (const tr of T) assert.equal(tr, tr.toLocaleLowerCase('tr'));
});
dene('24 bölüm: köpük sayısı artar, biçim yazısına uyar, "kendin kur" ve "eksik harf" yalnız tanıtılmış kelime sorar', () => {
  assert.equal(B.BOLUMLER.length, 24);
  for (const b of B.BOLUMLER) {
    const once = new Set(B.BOLUMLER.filter((x) => x.ip === b.ip && x.sira < b.sira && x.yeni !== null).flatMap((x) => B.OBEK[x.ip][x.yeni]));
    if (b.sira > 1) assert.ok(b.adet >= B.bul(`${b.ip}-${b.sira - 1}`).adet, b.no);
    for (let s = 1; s <= 30; s++) {
      const L = M.kelimeler(b, M.rastgele(s));
      assert.equal(new Set(L.map((x) => x.en)).size, L.length, b.no + ' yinelenen kelime');
      assert.equal(L.length, b.yeni === null ? b.eski[1] : 4 + (b.eski ? 1 : 0));
      for (const x of L) if (x.bicim !== 'tanis') assert.ok(once.has(x.en), `${b.no}: ${x.en} önceden tanıtılmadı`);
    }
  }
  assert.match(B.bul('2-2').serit, /aynı harf/); assert.ok(B.OBEK[2][1].some((en) => /(.)\1/.test(en)));     // ikiz şeridi, içinde ikiz harf olan bölümde
  assert.ok(B.BOLUMLER.filter((b) => b.resimsiz).map((b) => b.no).join() === '4-6');
});
dene(`Her tahta kurulur; her adımda sıradaki harfe düz ve en az ${M.EN}° yol var; çeldirici kelimenin harfi değil`, () => {
  let n = 0, adim = 0, takas = 0;
  for (const b of B.BOLUMLER.filter((x) => x.yeni !== null || x.sira === 6)) for (const [w, boy] of ALAN) for (let s = 1; s <= TOHUM; s++) for (const en of (b.yeni !== null ? B.OBEK[b.ip][b.yeni] : B.OBEK[b.ip].flat().slice(s % 4, s % 4 + 3))) {
    const R = M.rastgele(s * 977 + n), T = M.kurTahta(en, yuva(en), b.adet, w, boy, R); n++;
    assert.ok(T, `${b.no} ${en} ${w}×${boy} kurulamadı`); assert.equal(T.b.length, b.adet);
    for (const h of new Set(en)) assert.equal(T.b.filter((x) => x.h === h).length, [...en].filter((x) => x === h).length, `${en}: ${h} sayısı`);
    const O = { T, R, w, boy, kalan: yuva(en), takas: 0 };
    while (O.kalan.length) {
      const E = M.erisim(T), k = [...E].filter(([q, d]) => q.h === O.kalan[0].h && d >= M.EN).map((x) => x[0]);
      assert.ok(k.length, `${b.no} ${en} ${w}×${boy} tohum ${s}: ${O.kalan[0].h} için yol yok`);
      O.kalan = M.patlat(T, k[Math.floor(R() * k.length)], O.kalan).kalan; adim++;
      const t = O.takas; M.denetle(O); takas += O.takas - t;
    }
  }
  assert.ok(takas / adim <= 0.04, `takas oranı ${(100 * takas / adim).toFixed(2)}`);
  return `${n} tahta, takas %${(100 * takas / adim).toFixed(2)}`;
});
dene('Gösterilen köpük = vurulan köpük; yolu olmayan köpüğe yol gösterilmez', () => {
  let n = 0, kapali = 0, sekmeli = 0;
  for (let s = 1; n < 5000; s++) {
    const b = B.BOLUMLER[s % 24], [w, boy] = ALAN[s % ALAN.length], en = B.OBEK[b.ip][s % 4][s % 3], T = M.kurTahta(en, yuva(en), b.adet, w, boy, M.rastgele(s));
    for (const q of T.b) { const y = M.yol(T, q); n++; if (!y) { kapali++; continue; } if (y.sekme) sekmeli++; assert.equal(y.hedef, q); assert.equal(M.atis(T, y.aci).hedef, q); assert.deepEqual(M.atis(T, y.aci).noktalar, y.noktalar); }
    for (let a = 10; a < 171; a += 23) { const r = M.atis(T, a * Math.PI / 180); if (r.hedef) assert.ok(M.yol(T, r.hedef), 'vurulabilen köpüğün yolu bulunmalı'); }
  }
  assert.ok(sekmeli > 50 && kapali > 50);
  return `${n} köpük, ${sekmeli} sekerek, ${kapali} kapalı`;
});
dene('İkiz harf: yan yana iki köpük birlikte patlar, iki yuva dolar; sırayı bozan harf yanlıştır', () => {
  let ikiz = 0;
  for (let s = 1; s <= 60; s++) {
    const O = M.basla('2-2', { sutun: 7, boy: 8.3 }, s);
    while (O.durum !== 'gecti') {
      const c = M.vur(O, M.dogruKopuk(O));
      for (const o of c) if (o.tip === 'ikiz') { ikiz++; assert.ok({ tree: '2,3', door: '1,2', star: '' }[O.kel.en] === o.yuvalar.join() || O.kel.en === 'book', O.kel.en + o.yuvalar); assert.equal(o.kopukler[0].h, o.kopukler[1].h); }
      if (O.durum === 'ara') M.sonraki(O);
    }
  }
  assert.ok(ikiz >= 50, 'ikiz ' + ikiz);
  const O = M.basla('1-1', { sutun: 7, boy: 8.3 }, 5), son = O.T.b.find((b) => b.h === O.kel.en[2]), d = O.damla, o = M.vur(O, son)[0];
  assert.equal(o.tip, 'yanlis'); assert.equal(o.dogru, O.kel.en[0]); assert.equal(O.damla, d - 1); assert.ok(O.T.b.includes(son), 'yanlışta köpük patlamaz');
  return `${ikiz} ikiz`;
});
dene('Yanıt baştan belli edilmez: ipucu yalnız yanlıştan ya da 10 sn hareketsizlikten sonra', () => {
  const O = M.basla('1-2', { sutun: 7, boy: 8.3 }, 3);
  assert.equal(O.ipucu, false); assert.equal(M.zaman(O, 9.9), false); assert.equal(O.ipucu, false); assert.equal(M.zaman(O, 0.2), true); assert.equal(O.ipucu, true);
  M.vur(O, M.dogruKopuk(O)); assert.equal(O.ipucu, false); assert.equal(O.bekleme, 0);
  M.vur(O, O.T.b.find((b) => b.h !== O.kalan[0].h)); assert.equal(O.ipucu, true);
});

/* Robotlar: karalama = rastgele açı; öbürleri görünen (erişilen) köpüklerden yüzde p ile doğrusunu seçer, yanlıştan sonra ipucuna uyar */
function oyna(no, alan, tohum, p) {
  const O = M.basla(no, alan, tohum), R = M.rastgele(tohum * 31 + 7); let d = 0;
  while (O.durum !== 'gecti' && O.durum !== 'bitti' && d++ < 4000) {
    if (O.durum === 'ara') { M.sonraki(O); continue; }
    let b;
    if (p === null) b = M.atis(O.T, (8 + R() * 164) * Math.PI / 180).hedef;
    else { const E = [...M.erisim(O.T).keys()], iyi = E.filter((x) => x.h === M.siradaki(O)), kotu = E.filter((x) => x.h !== M.siradaki(O)); b = (R() < (O.ipucu ? 0.97 : p) || !kotu.length) && iyi.length ? iyi[0] : kotu[Math.floor(R() * kotu.length)]; }
    if (b) M.vur(O, b);
  }
  assert.ok(d < 4000, no + ' bitmedi');
  return O;
}
dene('Karalayan hiçbir bölümü geçemez; %75 bilen geçer; hep doğru bilen 3 yıldız alır; puan 2-4 jetonluk', () => {
  const T = [];
  for (const b of B.BOLUMLER) for (const [w, boy] of [[7, 5.2], [11, 4.2]]) {
    let kar = 0, orta = 0, puan = 0;
    for (let s = 1; s <= OYUN; s++) {
      if (oyna(b.no, { sutun: w, boy }, s, null).durum === 'gecti') kar++;
      if (oyna(b.no, { sutun: w, boy }, s, 0.75).durum === 'gecti') orta++;
      if (s <= 10) { const O = oyna(b.no, { sutun: w, boy }, s, 1); assert.equal(O.durum, 'gecti'); assert.equal(M.yildiz(O), 3); assert.equal(O.kelime, O.L.length); puan += O.puan / 10; }
    }
    assert.ok(kar / OYUN <= 0.01, `${b.no} ${w} sütun: karalama %${(100 * kar / OYUN).toFixed(1)}`);
    assert.ok(orta / OYUN >= 0.8, `${b.no} ${w} sütun: %75 bilen yalnız %${(100 * orta / OYUN).toFixed(0)} geçti`);
    assert.ok(puan >= 160 && puan <= 360, `${b.no} puan ${puan}`);
    T.push([b.no, orta / OYUN, puan]);
  }
  return `en düşük geçme %${(100 * Math.min(...T.map((x) => x[1]))).toFixed(0)}, puan ${Math.min(...T.map((x) => x[2])).toFixed(0)}-${Math.max(...T.map((x) => x[2])).toFixed(0)}`;
});
dene('Ekran dönünce harfler aynı kalır, sıradaki harfe yol vardır, bölüm yine biter', () => {
  for (const no of ['1-1', '2-2', '3-6', '4-6']) for (let s = 1; s <= 25; s++) {
    const O = M.basla(no, { sutun: 7, boy: 8.3 }, s), R = M.rastgele(s); let d = 0;
    while (O.durum !== 'gecti' && d++ < 300) {
      if (O.durum === 'ara') { M.sonraki(O); continue; }
      if (R() < 0.4) { const once = O.T.b.map((b) => b.h).sort().join(''), g = O.w === 7; M.yenidenDiz(O, g ? 11 : 7, g ? 5.2 : 8.3); assert.equal(O.T.b.map((b) => b.h).sort().join(''), once); assert.equal(new Set(O.T.b.map((b) => b.r + ',' + b.c)).size, O.T.b.length); }
      const E = M.erisim(O.T), k = M.dogruKopuk(O); assert.ok((E.get(k) || 0) >= 1, `${no} tohum ${s}: ${M.siradaki(O)}`); M.vur(O, k);
    }
    assert.equal(O.durum, 'gecti');
  }
});
dene('Kayıt: eski alanlar korunur, bozuk kayıt açılır, sıradaki bölüm doğru', () => {
  const S = M.kayit('{"plays":7,"words":31,"bubbles":240,"best":{"1":900,"4":2400}}');
  assert.deepEqual([S.plays, S.words, S.bubbles, S.best], [7, 31, 240, { 1: 900, 2: 0, 3: 0, 4: 2400 }]);
  for (const x of [null, '', '{', '[]', '{"best":5,"bolum":[1],"son":"9-9"}', { bolum: { '1-1': 9, 'x': 2 } }]) assert.equal(M.siradakiBolum(M.kayit(x)), typeof x === 'object' && x ? '1-2' : '1-1');
  assert.ok(M.acik(S, '3-1') && !M.acik(S, '3-2'));
  const D = M.kayit({ bolum: Object.fromEntries(B.BOLUMLER.map((b) => [b.no, b.no === '2-4' ? 1 : 3])), son: '4-6' }); assert.equal(M.siradakiBolum(D), '2-4');
  assert.equal(M.siradakiBolum(M.kayit({ bolum: { '3-1': 2 }, son: '3-1' })), '3-2');
  assert.deepEqual(M.kayit({ ogrenilen: ['cat', 'cat', 'yok', 5, 'toString', 'umbrella'] }).ogrenilen, ['cat', 'umbrella']); assert.deepEqual(S.ogrenilen, []);
});
console.log(`${gecen} geçti, ${kalan} düştü`);
process.exit(kalan ? 1 : 0);
