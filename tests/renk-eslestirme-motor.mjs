/* Renk Eşleştirme kural testi (tarayıcısız): node tests/renk-eslestirme-motor.mjs
   Her bölümden 2000 soru: doğru sayısı tablodaki gibi, yanlışta istenen renk yok, karışım tek yanıtlı; bütün bölümler biter,
   kusursuz çocuk 3 yıldız, rastgele basan 1 yıldız alır ve takılmaz. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const M = require('../js/games/renk-eslestirme-motor.js');
const { BOLUMLER, NESNELER, RENKLER, TONLAR, KARISIM } = M;

let tohum = 20261224;
const rnd = () => { tohum = (tohum + 0x6D2B79F5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sec = (d) => d[Math.floor(rnd() * d.length)];

// Yıldız eşikleri motordan okunur: js/engine.js değişirse bu test de yeni kuralla ölçer
const motorJs = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
const [E3, E2] = [...motorJs.matchAll(/accuracy >= ([\d.]+)\) return (\d)/g)].map((m) => Number(m[1]));
assert.ok(E3 > E2 && E2 > 0.5, 'yıldız eşikleri okundu');
const yildiz = (d, y) => { const o = d + y ? d / (d + y) : 1; return o >= E3 ? 3 : o >= E2 ? 2 : 1; };

// ---- renk ölçüsü (CIE Lab, ΔE 1976)
function lab(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const fark = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

// ---- 1. tablo: bölümler ve renkler
assert.equal(BOLUMLER.length, 6);
assert.deepEqual(Object.keys(NESNELER).sort(), M.SEKIZ.slice().sort());
const tumu = Object.values(NESNELER).flat();
assert.equal(new Set(tumu).size, 24, '24 ayrı nesne');
tumu.forEach((n) => assert.ok(M.NESNE_ADI[n], n + ' adı var'));
for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const f = fark(RENKLER[M.SEKIZ[i]].hex, RENKLER[M.SEKIZ[j]].hex);
    assert.ok(f >= 25, `${M.SEKIZ[i]} / ${M.SEKIZ[j]} ayrı (ΔE ${f.toFixed(0)})`);
}
assert.ok(lab(RENKLER.yesil.hex)[0] - lab(RENKLER.kirmizi.hex)[0] >= 15, 'yeşil kırmızıdan belirgin açık (renk körü çocuk)');
for (const [r, T] of Object.entries(TONLAR)) {
    assert.equal(T.length, 4);
    for (let i = 1; i < 4; i++) {
        assert.ok(lab(T[i - 1])[0] - lab(T[i])[0] >= 13, `${r}: ${i}. ton bir öncekinden belirgin koyu`);
        assert.ok(fark(T[i - 1], T[i]) >= 25, `${r}: tonlar ayrı`);
    }
}
// karışım tablosu: aynı ikili tek renk verir, istenen her renge tek yol vardır
const cikan = Object.values(KARISIM);
assert.equal(new Set(cikan).size, cikan.length);
assert.equal(Object.keys(KARISIM).length, 6, '4 kovadan 6 ikili');
assert.deepEqual(['turuncu', 'yesil', 'mor', 'pembe'].map((r) => M.tarif(r).join('+')), ['kirmizi+sari', 'mavi+sari', 'kirmizi+mavi', 'beyaz+kirmizi']);
for (const k of ['kirmizi', 'sari', 'mavi', 'beyaz']) for (const l of ['kirmizi', 'sari', 'mavi', 'beyaz']) {
    assert.equal(M.karistir(k, l), M.karistir(l, k));
    assert.equal(M.karistir(k, l) === null, k === l);
}

// ---- 2. her bölümden en az 2000 soru
const sayac = {};
BOLUMLER.forEach((B, b) => {
    const no = b + 1, yerler = {}, gorulen = new Set();
    let soru = 0;
    while (soru < 2000) {
        const L = M.sorular(no, rnd);
        assert.equal(L.length, B.tur);
        soru += L.length;
        let onceki = null, oncekiYer = -1;
        L.forEach((s, i) => {
            assert.equal(s.tip, B.tip);
            if (s.hedef) { assert.notEqual(s.hedef, onceki, `${no}. bölüm: aynı renk arka arkaya`); onceki = s.hedef; gorulen.add(s.hedef); }
            if (s.nesneler) {
                assert.equal(new Set(s.nesneler.map((n) => n.ad)).size, s.nesneler.length, 'aynı resim iki kez yok');
                s.nesneler.forEach((n) => assert.ok(NESNELER[n.renk].includes(n.ad)));
            }
            if (B.dogru) {
                assert.equal(s.nesneler.length, B.nesne);
                assert.equal(s.nesneler.filter((n) => NESNELER[s.hedef].includes(n.ad)).length, B.dogru, 'doğru sayısı');
                const y = s.nesneler.findIndex((n) => n.renk === s.hedef);
                if (B.dogru === 1) { assert.notEqual(y, oncekiYer, 'doğru yanıt önceki yerinde değil'); oncekiYer = y; }
                yerler[y] = (yerler[y] || 0) + 1;
            } else if (B.tip === 'ayir') {
                assert.equal(s.sepetler.length, B.sepet[i]);
                assert.equal(s.nesneler.length, B.sayi[i]);
                assert.equal(new Set(s.sepetler).size, s.sepetler.length);
                s.nesneler.forEach((n) => assert.equal(s.sepetler.filter((r) => r === n.renk).length, 1, 'her nesnenin tek sepeti var'));
                s.sepetler.forEach((r) => { gorulen.add(r); assert.ok(s.nesneler.filter((n) => n.renk === r).length >= 2, 'boş kalan sepet yok'); });
            } else if (B.tip === 'ton') {
                assert.equal(s.tonlar.length, B.ton[i]);
                assert.deepEqual(s.sira.slice().sort(), s.tonlar.map((_, k) => k));
                assert.ok(s.sira.some((v, k) => v !== k), 'hazır sıralı gelmez');
                for (let k = 1; k < s.tonlar.length; k++) assert.ok(lab(s.tonlar[k - 1])[0] > lab(s.tonlar[k])[0], 'açıktan koyuya');
            } else {
                assert.equal(s.kovalar.length, i < 3 ? 3 : 4);
                assert.equal(s.tarif, i < 4);
                const yol = [];
                s.kovalar.forEach((x, k) => s.kovalar.slice(k + 1).forEach((y) => { if (M.karistir(x, y) === s.hedef) yol.push(x + y); }));
                assert.equal(yol.length, 1, 'tek doğru karışım');
            }
        });
    }
    assert.equal(gorulen.size, B.renkler.length, `${no}. bölümde bütün renkler çıkar`);
    // Doğru yanıt hep aynı yerde değil: her yer beklenenin en az %60'ı kadar çıkar
    if (B.dogru === 1) for (let y = 0; y < B.nesne; y++) assert.ok(yerler[y] > (soru / B.nesne) * 0.6, `${no}. bölüm: doğru yanıt ${y}. yerde de çıkar`);
    sayac[no] = soru;
});

// ---- 3. robotlar
function hamleler(O) {
    const s = O.soru, L = [];
    if (s.tip === 'ayir') s.nesneler.forEach((_, n) => { if (!s.tamam.includes(n)) s.sepetler.forEach((_k, k) => { if (!(s.sepetSonuk[n] || []).includes(k)) L.push({ n, s: k }); }); });
    else if (s.tip === 'ton') s.sira.forEach((_, n) => { if (!s.tamam.includes(n) && !s.sonuk.includes(n)) L.push({ n }); });
    else if (s.tip === 'karistir') s.kovalar.forEach((_, a) => s.kovalar.forEach((_k, c) => { if (a < c) L.push({ a, b: c }); }));
    else s.nesneler.forEach((_, n) => { if (!s.tamam.includes(n) && !s.sonuk.includes(n)) L.push({ n }); });
    return L;
}
function dogruHamle(O) {
    const s = O.soru;
    if (s.tip === 'ayir') { const n = s.nesneler.findIndex((_, i) => !s.tamam.includes(i)); return { n, s: O.dogrular(n, true)[0] }; }
    if (s.tip === 'karistir') { const [a, b] = O.dogrular(null, true); return { a, b }; }
    return { n: O.dogrular(null, true)[0] };
}
function oyna(no, bilme) {
    const O = M.baslat(no, rnd);
    let d = 0, y = 0, adim = 0;
    while (!O.bitti) {
        assert.ok(++adim < 3000, `${no}. bölüm kilitlenmedi`);
        const h = rnd() < bilme ? dogruHamle(O) : sec(hamleler(O));
        const r = O.dene(h);
        if (r.say === 'dogru') d++; else if (r.say === 'yanlis') y++;
        if (r.sonuc === 'yanlis') {
            assert.ok(hamleler(O).length > 0, 'yanlıştan sonra basacak yer kalır');
            r.parla.forEach((p) => assert.ok(p >= 0));
        }
        if (r.turBitti) { assert.deepEqual(O.dene(h), { sonuc: 'yok', say: null, turBitti: false, parla: [] }, 'biten turda dokunuş sayılmaz'); O.sonraki(); }
    }
    assert.deepEqual([d, y], [O.dogru, O.yanlis]);
    return { d, y, yildiz: yildiz(d, y) };
}
const ozet = [];
for (let no = 1; no <= 6; no++) {
    for (let i = 0; i < 200; i++) assert.equal(oyna(no, 1).yildiz, 3, 'kusursuz çocuk 3 yıldız');
    const R = Array.from({ length: 2000 }, () => oyna(no, 0).yildiz);
    const cok = R.filter((s) => s > 1).length / R.length;
    assert.ok(cok < 0.01, `${no}. bölüm: rastgele basan 1 yıldız alır (${(cok * 100).toFixed(1)}% fazlası)`);
    const C = Array.from({ length: 500 }, () => oyna(no, 0.85));
    ozet.push(`${no}: ${sayac[no]} soru, rastgele >1 yıldız %${(cok * 100).toFixed(2)}, az hatalı çocuk ort. ${(C.reduce((t, c) => t + c.yildiz, 0) / C.length).toFixed(1)} yıldız`);
}

// ---- 4. sönen seçenek bir daha yanlış saydırmaz; ikinci yanlışta doğrusu parlar
{
    const O = M.baslat(1, rnd), [a, b] = O.soru.nesneler.map((n, i) => i).filter((i) => O.soru.nesneler[i].renk !== O.soru.hedef);
    assert.equal(O.dene({ n: a }).parla.length, 0);
    assert.equal(O.dene({ n: a }).sonuc, 'yok');
    assert.deepEqual(O.dene({ n: b }).parla.map((i) => O.soru.nesneler[i].renk), [O.soru.hedef]);
    assert.equal(O.yanlis, 2);
    assert.equal(O.sonraki(), O.soru, 'bitmeyen tur atlanmaz');
    const K = M.baslat(5, rnd), [x, y] = [0, 1, 2].filter((i) => !K.dogrular(null, true).includes(i)).concat(K.dogrular(null, true));
    assert.equal(K.dene({ a: x, b: x }).sonuc, 'yok', 'aynı kova iki kez karışmaz');
    assert.equal(K.dene({ a: x, b: y }).say, 'yanlis');
    assert.equal(K.dene({ a: y, b: x }).say, null, 'aynı yanlış karışım bir kez sayılır');
}
console.log('TAMAM renk-eslestirme motoru\n' + ozet.join('\n'));
