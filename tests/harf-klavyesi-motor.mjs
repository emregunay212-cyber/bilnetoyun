/* Harf klavyesi (P1) ve harf ipucu (P3) — tarayıcısız denetim: node tests/harf-klavyesi-motor.mjs
   Tuş → harf çevirisi iki dilde, tuşların gözlere dağılımı, tahmin değerlendirme; klavye küçük sahte belgede de kurulur. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const gerek = createRequire(import.meta.url);
const HK = gerek('../js/harf-klavyesi.js'), HI = gerek('../js/harf-ipucu.js'), { ac } = gerek('./helpers/kucuk-belge.js');
let gecen = 0, kalan = 0;
async function dene(ad, is) { try { const not = await is(); gecen++; console.log(`  tamam  ${ad}${not ? '  (' + not + ')' : ''}`); } catch (e) { kalan++; console.log(`  DÜŞTÜ  ${ad}\n         ${e.message.split('\n').slice(0, 8).join('\n         ')}`); } }

const c = (dil, key, code = '') => HK.cevir({ key, code }, dil);

await dene('Türkçe klavye: 29 harfin küçüğü de büyüğü de kendi harfini yazar', () => {
  assert.equal(HK.HARFLER.tr.length, 29); assert.equal(HK.HARFLER.tr.join(''), 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ');
  for (const h of HK.HARFLER.tr) { assert.equal(c('tr', h), h); assert.equal(c('tr', h.toLocaleLowerCase('tr')), h); }
  assert.deepEqual(['i', 'ı', 'I', 'İ'].map((k) => c('tr', k)), ['İ', 'I', 'I', 'İ']);
  assert.deepEqual(['q', 'w', 'x', 'Q', 'W', 'X', '1', '-', 'é', 'Shift', 'Process', 'Unidentified', 'Dead', ''].map((k) => c('tr', k)), Array(14).fill(null));
  assert.deepEqual(['â', 'î', 'û', 'Â', 's\u0327'].map((k) => c('tr', k)), ['A', 'İ', 'U', 'A', 'Ş'], 'şapkalı ve ayrık gelen harf');
});
await dene('İngilizce düzende yazan çocuk: ; \' [ ] , . tuşları Ş İ Ğ Ü Ö Ç; Türkçe klavyede nokta harf olmaz', () => {
  const T = { ';': ['Semicolon', 'Ş'], "'": ['Quote', 'İ'], '[': ['BracketLeft', 'Ğ'], ']': ['BracketRight', 'Ü'], ',': ['Comma', 'Ö'], '.': ['Period', 'Ç'] };
  for (const [k, [code, h]] of Object.entries(T)) { assert.equal(c('tr', k, code), h); assert.equal(c('en', k, code), null); }
  assert.equal(c('tr', '.', 'Slash'), null); assert.equal(c('tr', ',', 'Backslash'), null); assert.equal(c('tr', ',', ''), null);
  assert.equal(c('tr', 'ş', 'Semicolon'), 'Ş'); assert.equal(c('tr', 'i', 'Quote'), 'İ');
});
await dene('Türkçe F klavye: harfin yeri düzeni söyler; F düzeninde nokta tuşu Ç yazmaz, Q ve İngilizce düzende konum çevirisi sürer', () => {
  const SIRA = ['KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight', 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backslash', 'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash'].flatMap((s) => s.split(' '));
  const DUZEN = { F: ['fgğıodrnhpqw', 'uieaütkmlyşx', 'jövcçzsb.,'], Q: ['qwertyuıopğü', 'asdfghjklşi,', 'zxcvbnmöç.'], EN: ["qwertyuiop[]", "asdfghjkl;'\\", 'zxcvbnm,./'] };
  for (const [ad, S] of Object.entries(DUZEN)) for (const buyuk of [false, true]) [...S.join('')].forEach((k, i) => {
    const y = HK.ingilizceYer({ key: !buyuk ? k : ad === 'EN' ? k.toUpperCase() : k.toLocaleUpperCase('tr'), code: SIRA[i] });
    assert.ok(ad === 'F' ? y !== true : y !== false, `${ad}: ${k} (${SIRA[i]}) → ${y}`);
    if (ad === 'F' && /[fgıodrnhuieatkmjvczsbyqwx]/.test(k)) assert.equal(y, false, `F: ${k}`);
    if (ad !== 'F' && /[qwertyuoasdfghjkzxcvbnm]/.test(k)) assert.equal(y, true, `${ad}: ${k}`);
  });
  assert.deepEqual([{ key: 'a', code: '' }, { key: 'Shift', code: 'ShiftLeft' }, { key: '5', code: 'Digit5' }, {}].map(HK.ingilizceYer), [null, null, null, null], 'telefon klavyesi ve harf olmayan tuş');
  assert.equal(HK.cevir({ key: '.', code: 'Period' }, 'tr', false), null); assert.equal(HK.cevir({ key: 'ç', code: 'KeyB' }, 'tr', false), 'Ç');
});
await dene('İngilizce: 26 harf; i, ı, I, İ dördü de I', () => {
  assert.equal(HK.HARFLER.en.length, 26);
  for (const h of HK.HARFLER.en) { assert.equal(c('en', h), h); assert.equal(c('en', h.toLowerCase()), h); }
  assert.deepEqual(['i', 'ı', 'I', 'İ'].map((k) => c('en', k)), ['I', 'I', 'I', 'I']);
  assert.deepEqual(['ş', 'ğ', 'ü', 'ö', 'ç', '3'].map((k) => c('en', k)), Array(6).fill(null));
  assert.deepEqual(['Enter', 'Backspace', ' '].map((k) => c('en', k)), ['Gir', 'Sil', 'Bosluk']);
});
await dene('Yerleşim: 6, 8, 11 sütun; tuşlar gözleri boşluksuz doldurur, hiçbiri sıra atlamaz', () => {
  assert.deepEqual([284, 379, 380, 539, 540, 1334, undefined].map(HK.sutunSay), [6, 6, 8, 8, 11, 11, 6]);
  assert.deepEqual(HK.dagit(29, 6, 1), { sira: 5, ek: [1] }); assert.deepEqual(HK.dagit(29, 6, 2), { sira: 6, ek: [1, 6] });
  assert.deepEqual(HK.dagit(29, 8, 2), { sira: 4, ek: [1, 2] }); assert.deepEqual(HK.dagit(29, 11, 2), { sira: 3, ek: [2, 2] });
  for (const n of [26, 29]) for (const s of [6, 8, 11]) for (const e of [1, 2, 3]) {
    const D = HK.dagit(n, s, e); let goz = n;
    assert.equal(D.ek.length, e); D.ek.forEach((g) => { assert.ok(g >= 1 && g <= s); assert.ok((goz % s) + g <= s, `${n}/${s}/${e} sıra atladı`); goz += g; });
    assert.equal(goz, D.sira * s, `${n}/${s}/${e} boş göz`);
  }
  // Yazısı bir göze sığmayan tuş (en az göz sayısı verilir): sıkışmaz, yeni sıra açar
  assert.deepEqual(HK.dagit(29, 8, [1, 2, 2]), { sira: 5, ek: [1, 2, 8] }); assert.deepEqual(HK.dagit(29, 6, [2]), { sira: 6, ek: [6] }); assert.deepEqual(HK.dagit(29, 11, [1, 1, 2]), { sira: 3, ek: [1, 1, 2] }); assert.deepEqual(HK.dagit(29, 11, []), { sira: 3, ek: [] });
  for (const n of [26, 29]) for (const s of [6, 8, 11]) for (let m = 0; m < 125; m++) {
    const enAz = [1 + m % 5, 1 + Math.floor(m / 5) % 5, 1 + Math.floor(m / 25)], D = HK.dagit(n, s, enAz); let yer = n;
    D.ek.forEach((g, i) => { assert.ok(g >= enAz[i], `${n}/${s}/${enAz} dar`); if ((yer % s) + g > s) { assert.ok(yer <= n, 'boş göz yalnız harflerden sonra'); yer = Math.ceil(yer / s) * s; } yer += g; });
    assert.equal(yer, D.sira * s, `${n}/${s}/${enAz} sıra dolmadı`);
  }
});

const kisa = (d) => d.map((x) => ({ yerinde: 'Y', baska: 'B', yok: '-' })[x]).join('');
await dene('Çift harf: önce yerindekiler düşülür, kalan her gizli harf bir kez "başka yerde" verir', () => {
  for (const [gizli, tahmin, s] of [['KALEM', 'MELAK', 'BBYBB'], ['BALIK', 'KAKAO', 'BY---'], ['ARABA', 'BAHAR', 'BB-BB'], ['ELMA', 'ELMA', 'YYYY'], ['ANNE', 'NANE', 'BBYY'], ['KEDİ', 'KUŞÇ', 'Y---'], ['SARI', 'SIRA', 'YBYB'], ['BOOK', 'OOOO', '-YY-']]) assert.equal(kisa(HI.degerlendir(tahmin, gizli)), s, `${gizli} / ${tahmin}`);
});
await dene('2000 rastgele çift: her harften en çok gizlideki kadar işaret, "başka yerde" soldan başlar', () => {
  let r = 11; const say = (n) => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return (r >> 8) % n; };
  for (let i = 0; i < 2000; i++) {
    const n = 2 + say(9), harf = 'AEKLİM'.slice(0, 2 + say(5)), k = () => Array.from({ length: n }, () => harf[say(harf.length)]).join(''), G = k(), T = k(), S = HI.degerlendir(T, G);
    for (const h of new Set(T)) {
      const yer = [...T].flatMap((x, j) => (x === h ? [j] : [])), gz = [...G].filter((x) => x === h).length;
      yer.forEach((j) => assert.equal(S[j] === 'yerinde', G[j] === h));
      assert.equal(yer.filter((j) => S[j] !== 'yok').length, Math.min(yer.length, gz), `${G} / ${T}`);
      const obur = yer.filter((j) => S[j] !== 'yerinde').map((j) => S[j]);
      assert.ok(obur.lastIndexOf('baska') < (obur.indexOf('yok') + 1 || 99), `${G} / ${T}: soldan sağa`);
    }
  }
});
await dene('Tuş işareti harfin en iyi sonucudur; "başka yerde" çıkan harf sonra "yok"a düşmez', () => {
  const s = (tahmin) => ({ tahmin, sonuc: HI.degerlendir(tahmin, 'BALIK') });
  assert.deepEqual(HI.klavye([s('KAKAO'), s('BANKA')]), { K: 'baska', A: 'yerinde', O: 'yok', B: 'yerinde', N: 'yok' }); assert.deepEqual(HI.klavye([]), {});
});

await dene('Klavye küçük sahte belgede kurulur: parmak ve gerçek klavye yazar, Enter gönderir, işaret ve kilit tuşa gider', async () => {
  const a = ac(null);
  for (const p of ['js/harf-ipucu.js', 'js/harf-klavyesi.js']) a.ev(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
  a.ev(`var Y = '', G = 0, kap = document.createElement('div'); document.body.appendChild(kap);
        var k = HarfKlavyesi.kur(kap, { gir: 'Gir', onHarf: (h, n) => { Y += h; }, onSil: () => { Y = Y.slice(0, -1); }, onGir: () => { G++; } });`);
  const kap = a.ev('kap'), T = (h) => kap.children[0].children[0].children.find((x) => x.dataset.harf === h), Y = () => a.ev('Y');
  assert.equal(kap.children[0].children[0].children.length, 31); assert.equal(kap.children[0].children[0].children.filter((x) => 'unlu' in x.dataset).length, 8);
  a.yaz('elma'); assert.equal(Y(), 'ELMA'); a.tus('Backspace'); a.tus('Backspace', { repeat: true }); assert.equal(Y(), 'EL');
  a.tus('a', { repeat: true }); a.tus('a', { ctrlKey: true }); a.tus('a', { isComposing: true }); assert.equal(Y(), 'EL', 'tekrar, Ctrl ve birleşen harf yazmaz');
  for (const h of 'MA') a.bas(T(h)); assert.equal(Y(), 'ELMA', 'parmak: click ikinci kez yazmaz'); T('Ğ').click(); assert.equal(Y(), 'ELMAĞ', 'ekran okuyucunun click\'i yazar');
  a.tus('Enter'); a.tus('Enter', { repeat: true }); assert.equal(a.ev('G'), 1); a.bas(T('Gir')); assert.equal(a.ev('G'), 2);
  a.ev("k.girAcik(false)"); a.tus('Enter'); a.bas(T('Gir')); assert.equal(a.ev('G'), 2);
  a.ev("k.durumlar({ A: 'yerinde', B: 'yok' }); k.kilitle('CÇ')");
  assert.equal(T('A').getAttribute('aria-label'), 'A, yerinde'); assert.equal(T('A').dataset.durum, 'yerinde'); assert.equal(T('Ç').getAttribute('aria-disabled'), 'true');
  a.ev("Y = ''; k.durumlar({ A: 'yok' }, { yok: 'bu tabelada yok' })"); assert.equal(T('A').getAttribute('aria-label'), 'A, bu tabelada yok'); assert.equal(T('B').getAttribute('aria-label'), 'B'); assert.equal(T('B').dataset.durum, undefined);
  a.yaz('çca'); a.bas(T('C')); assert.equal(Y(), 'A', 'kilitli harf yazmaz, "yok" harfi yazar');
  a.ev('k.kapat(true)'); a.yaz('a'); a.bas(T('A')); assert.equal(Y(), 'A'); a.ev('k.kapat(false)'); a.yaz('b'); assert.equal(Y(), 'AB');
  a.ev("Y = ''; k.kilitle('')"); a.tus('.', { code: 'Period' }); a.tus('f', { code: 'KeyQ' }); a.tus('.', { code: 'Period' }); assert.equal(Y(), 'ÇF', 'F klavyede yazılan ilk harften sonra nokta Ç değildir');
  a.tus('f', { code: 'KeyF' }); a.tus('.', { code: 'Period' }); assert.equal(Y(), 'ÇFFÇ', 'düzen değişince çeviri geri gelir');
  a.ev("Y = ''; k.dil('en')"); assert.equal(kap.children[0].children[0].children.length, 28); a.yaz('iIıİxqş'); assert.equal(Y(), 'IIIIXQ');
  a.ev("k.yoket()"); a.yaz('a'); assert.equal(Y(), 'IIIIXQ'); assert.equal(kap.children.length, 0); assert.equal((a.belge.dinle.keydown || []).length, 0, 'dinleyici kalmadı');
  assert.deepEqual(a.hatalar, []);
});

console.log(`Harf klavyesi: ${gecen} geçti, ${kalan} düştü`);
process.exit(kalan ? 1 : 0);
