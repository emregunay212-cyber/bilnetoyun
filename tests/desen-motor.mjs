/* Desen Tamamlama kural testi (tarayıcısız): node tests/desen-motor.mjs
   Her bölümden 2000 soru: kuralı ARAYAN bağımsız çözücü (motorun kural adını okumaz) tek yanıt bulur, o yanıt seçeneklerde bir kez vardır;
   renkler karışmaz, doğru yanıt hep aynı yerde değildir. Bütün bölümler biter, kusursuz 3, rastgele basan 1 yıldız alır. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const M = require('../js/games/desen-motor.js');
const { BOLUMLER, RENKLER, SEKILLER, SIKI, YAKIN, esit, anahtar, yakin } = M;

let tohum = 20261224, denetim = 0;
const ok = (k, m) => { denetim++; assert.ok(k, m); };
const esitMi = (a, b, m) => { denetim++; assert.deepEqual(a, b, m); };
const rnd = () => { tohum = (tohum + 0x6D2B79F5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Yıldız eşikleri motordan okunur: js/engine.js değişirse bu test de yeni kuralla ölçer
const [E3, E2] = [...fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8').matchAll(/accuracy >= ([\d.]+)\) return (\d)/g)].map((m) => Number(m[1]));
ok(E3 > E2 && E2 > 0.5, 'yıldız eşikleri okundu');
const yildiz = (d, y) => { const o = d + y ? d / (d + y) : 1; return o >= E3 ? 3 : o >= E2 ? 2 : 1; };

// ---- bağımsız çözücü: görünen değerlerden (boşluk = null) kural arar, boşluklara gelebilecek değerleri döndürür
function periyotlar(v, yerler) {
    const L = [];
    for (let p = 1; p <= Math.floor(v.length / 2); p++) {
        const sinif = Array.from({ length: p }, (_, k) => v.filter((x, i) => i % p === k && x !== null));
        // Kural sayılmak için her sırası en az iki kez görünür ve kendisiyle hep aynıdır
        if (sinif.every((c) => c.length >= 2 && c.every((x) => x === c[0]))) L.push(yerler.map((y) => sinif[y % p][0]));
    }
    return L;
}
function artislar(v, yerler) {                       // eşit adımla büyüyen ya da küçülen sayılar; en az üç terim ister
    const n = v.indexOf(null), g = v.slice(0, n);
    if (yerler.length !== 1 || n !== v.length - 1 || g.length < 3) return [];
    const a = g[1] - g[0];
    return a && g.every((x, i) => !i || x - g[i - 1] === a) ? [[g[g.length - 1] + a]] : [];
}
function coz(s) {                                    // her özelliğin (renk, biçim, sayı, boy) kuralı ayrı aranır; hepsi tek yanıtta birleşmeli
    const yan = s.bosluk.map(() => ({}));
    for (const oz of ['r', 's', 'n', 'b']) {
        const v = s.dizi.map((x, i) => (s.bosluk.includes(i) ? null : x[oz]));
        const L = periyotlar(v, s.bosluk).concat(oz === 'n' || oz === 'b' ? artislar(v, s.bosluk) : []);
        if (!L.length) return null;
        if (new Set(L.map((x) => x.join())).size !== 1) return null;
        L[0].forEach((x, k) => { yan[k][oz] = x; });
    }
    return yan;
}

// ---- tablo
esitMi(BOLUMLER.length, 6);
esitMi(Object.keys(RENKLER).length, 6);
esitMi(Object.keys(SEKILLER).length, 6);
BOLUMLER.forEach((B) => { esitMi(B.tur, 5); ok(B.soz.split(' ').length <= 6, 'yönerge en çok altı sözcük'); });
for (const r of Object.values(RENKLER)) ok(r.ad === r.ad.toLocaleLowerCase('tr') && r.ton.length === 4 && r.ton.every((t) => /^#[0-9A-F]{6}$/.test(t)), r.ad);

const gorunenKural = {};
BOLUMLER.forEach((B, b) => {
    const no = b + 1, yer = {}, secSay = {}, kural = (gorunenKural[no] = new Set());
    let soru = 0;
    while (soru < 2000) {
        const L = M.sorular(no, rnd);
        esitMi(L.length, B.tur + (B.kur ? 1 : 0));
        let onceYer = -1, once = '';
        L.filter((s) => !s.armagan).forEach((s, i) => {
            soru++;
            kural.add(s.kural);
            const imza = s.dizi.map(anahtar).join();
            ok(imza !== once, 'aynı kolye arka arkaya gelmez'); once = imza;
            ok(s.dizi.length >= 4 && s.dizi.length <= 11, 'kolye 4-11 boncuk');
            esitMi(s.nota.length, s.dizi.length); ok(s.nota.every((n) => n >= 0 && n <= 2));
            // seçenekler: hepsi ayrı, sayısı tablodaki gibi, doğru yanıt tam bir kez
            esitMi(s.secenek.length, B.sec[i]);
            esitMi(new Set(s.secenek.map(anahtar)).size, s.secenek.length, 'aynı seçenek iki kez yok');
            esitMi(s.bosluk.length, B.iki ? 2 : 1);
            const y = coz(s);
            ok(y, `${no}. bölüm ${s.kural}: çözücü tek yanıt bulur: ${imza} [${s.bosluk}]`);
            s.bosluk.forEach((p, k) => {
                ok(esit(y[k], s.dizi[p]), `${no}. bölüm ${s.kural}: çözücünün yanıtı motorunki`);
                esitMi(s.secenek.filter((x) => esit(x, y[k])).length, 1, 'doğru yanıt seçeneklerde bir kez');
                ok(esit(s.secenek[s.dogru[k]], y[k]));
            });
            // yalnız rengi farklı iki boncuk varsa renkler hiç karışmaz; kuralın içinde yakın renkler yan yana gelmez
            const gor = [...new Map(s.dizi.map((x) => [anahtar(x), x])).values()], hepsi = [...new Map(s.secenek.concat(s.dizi).map((x) => [anahtar(x), x])).values()];
            hepsi.forEach((a, m) => hepsi.slice(m + 1).forEach((c) => { if (a.s === c.s && a.r !== c.r) ok(!yakin(a.r, c.r, SIKI), `yalnız rengi farklı: ${a.r} / ${c.r}`); }));
            gor.forEach((a, m) => gor.slice(m + 1).forEach((c) => ok(!yakin(a.r, c.r, YAKIN), `aynı kolyede ${a.r} / ${c.r}`)));
            if (B.ikili) {                           // yarı doğrular: rengi tutan ve biçimi tutan yanlışlar vardır
                const d = s.dizi[s.bosluk[0]], Y = s.secenek.filter((x) => !esit(x, d));
                ok(Y.some((x) => x.r === d.r && x.s !== d.s) && Y.some((x) => x.r !== d.r && x.s === d.s), 'yarı doğru seçenekler var');
                ok(!['kure', 'kup'].every((q) => hepsi.some((x) => x.s === q)), 'biçimin ayırdığı bölümde küre ile küp birlikte yok');
            }
            if (B.iki) ok(s.bosluk[1] - s.bosluk[0] >= 2, 'iki boşluk yan yana değil');
            if (B.orta) ok(s.bosluk[0] >= 2 && s.bosluk[0] <= s.dizi.length - 3, 'eksik gerçekten ortada');
            if (B.buyu) ok(s.secenek.every((x) => x.n <= 4 && x.b >= 1 && x.b <= 4));
            ok(s.dogru[0] !== onceYer, 'doğru yanıt önceki yerinde değil'); onceYer = s.dogru[0];
            const S = s.secenek.length;
            secSay[S] = (secSay[S] || 0) + 1; yer[S] = yer[S] || {}; yer[S][s.dogru[0]] = (yer[S][s.dogru[0]] || 0) + 1;
        });
    }
    for (const S of Object.keys(yer)) for (let k = 0; k < S; k++) ok(yer[S][k] > (secSay[S] / S) * 0.6, `${no}. bölüm ${S} seçenek: doğru yanıt ${k}. yerde de çıkar`);
});
esitMi([...gorunenKural[1]], ['AB']);
for (const [no, L] of [[2, ['ABB', 'AAB', 'ABC']], [3, ['AB', 'ABC', 'AABB']], [4, ['AB/ABC']], [5, ['say', 'boy', 'azal', 'merdiven', 'dag']], [6, ['ABCB', 'AABC']]]) L.forEach((k) => ok(gorunenKural[no].has(k), `${no}. bölümde ${k} çıkar`));
{   // ilk soru: kırmızı-mavi-kırmızı-mavi-? ve iki boncuk
    const s = M.sorular(1, rnd)[0];
    esitMi(s.dizi.map((x) => x.r), ['kirmizi', 'mavi', 'kirmizi', 'mavi', 'kirmizi']); esitMi(s.bosluk, [4]); esitMi(s.secenek.length, 2);
}

// ---- robotlar
function oyna(no, seciciFn) {
    const O = M.baslat(no, rnd);
    let adim = 0, puanBitti = 0;
    while (O.soru) {
        ok(++adim < 400, 'takılma yok');
        const s = O.soru, r = O.dene(seciciFn(O, s));
        if (r.puanBitti) puanBitti++;
        if (r.turBitti) O.sonraki();
    }
    ok(O.bitti); esitMi(puanBitti, 1, 'yıldız tam bir kez yazılır');
    return O;
}
const sonuc = [];
BOLUMLER.forEach((B, b) => {
    const no = b + 1, birim = B.iki ? 10 : 5;
    for (let t = 0; t < 40; t++) {
        const O = oyna(no, (o, s) => (s.tip === 'kur' ? [0, 1, 2][s.birim.length] : s.dogru[s.aktif]));
        esitMi([O.dogru, O.yanlis, yildiz(O.dogru, O.yanlis)], [birim, 0, 3], 'kusursuz 3 yıldız');
    }
    const Y = [0, 0, 0, 0];
    for (let t = 0; t < 600; t++) { const O = oyna(no, (o, s) => Math.floor(rnd() * s.secenek.length)); Y[yildiz(O.dogru, O.yanlis)]++; }
    ok(Y[1] >= 600 * 0.88, `${no}. bölüm: rastgele basan 1 yıldız (${Y})`); ok(Y[3] <= 600 * 0.05, `${no}. bölüm: karalamayla 3 yıldız çıkmaz (${Y})`);
    // Bir kez şaşıran çocuk 2 yıldız alır
    { let sasti = false; const O = oyna(no, (o, s) => { if (!sasti && s.dogru.length) { sasti = true; return s.secenek.findIndex((_, i) => !s.dogru.includes(i)); } return s.tip === 'kur' ? [0, 1, 2][s.birim.length] : s.dogru[s.aktif]; }); esitMi(yildiz(O.dogru, O.yanlis), 2); }
    if (B.iki) for (let t = 0; t < 200; t++) {        // yönerge sıra söylemez: hep ikinci boşluğunkinden ya da karışık sırayla başlayan bilen çocuk da kusursuzdur
        const O = oyna(no, (o, s) => { if (s.tip === 'kur') return [0, 1, 2][s.birim.length]; const acik = s.yuva.map((_, i) => i).filter((i) => !s.yuva[i].tamam); return s.dogru[acik[t % 2 ? acik.length - 1 : Math.floor(rnd() * acik.length)]]; });
        esitMi([O.dogru, O.yanlis, yildiz(O.dogru, O.yanlis)], [birim, 0, 3], 'boşlukları istediği sırayla dolduran çocuk 3 yıldız');
    }
    sonuc.push(`${no}: rastgele 1★ %${Math.round(Y[1] / 6)}`);
});

// ---- yanlış, sönme, parlama, yuva seçme
{
    const O = M.baslat(3, rnd), s = O.soru, y = s.secenek.map((_, i) => i).filter((i) => i !== s.dogru[0]);
    esitMi(O.parlayan(), -1); esitMi(O.parlayan(true), s.dogru[0]);
    esitMi(O.dene(y[0]).say, 'yanlis'); esitMi(O.parlayan(), -1, 'ilk yanlışta parlamaz');
    esitMi(O.dene(y[0]).say, null, 'sönen ikinci kez yanlış saydırmaz'); esitMi(O.parlayan(), s.dogru[0], 'aynı yanlışta inat edene de yardım gelir');
    esitMi(O.dene(y[1]).say, 'yanlis'); esitMi([O.yanlis, O.dogru], [2, 0]);
    const r = O.dene(s.dogru[0]); esitMi([r.sonuc, r.say, r.turBitti], ['dogru', null, true]);
    esitMi(O.dene(s.dogru[0]).sonuc, 'yok', 'biten soruya ikinci dokunuş sayılmaz');
}
for (let t = 0; t < 60; t++) {                       // iki boşluk: istenen sırayla dolar, biri dolunca sönenler ötekine karışmaz
    const O = M.baslat(6, rnd), s = O.soru;
    ok(O.sec(1)); esitMi(O.dene(s.dogru[1]).turBitti, false); esitMi(s.aktif, 0); ok(!O.sec(1), 'dolu yuva seçilmez');
    esitMi(O.dene(s.dogru[1], 1).sonuc, 'yok'); esitMi(s.yuva[0].sonuk.length, 0);
    ok(O.dene(s.dogru[0], 0).turBitti);
}
for (let t = 0; t < 60; t++) {                       // iki boşlukta dokunma ve sürükleme: gereken boncuk sönmez, gerekmeyen iki boşlukta da söner
    let O, s;
    do { O = M.baslat(6, rnd); s = O.soru; } while (s.dogru[0] === s.dogru[1]);
    const [a, b] = s.dogru, y = s.secenek.findIndex((_, i) => i !== a && i !== b);
    esitMi([O.dene(y).say, O.sonukMu(y)], ['yanlis', true]);
    esitMi(O.dene(a, 1).say, 'yanlis', 'yanlış boşluğa SÜRÜKLENEN boncuk yanlıştır'); ok(!O.sonukMu(a), 'ama öteki boşluğa gerekir: sönmez');
    const r = O.dene(a); esitMi([r.sonuc, r.yuva, s.aktif], ['dogru', 0, 1], 'dokununca kendi boşluğuna gider');
    ok(O.sonukMu(y) && O.sonukMu(a)); esitMi(O.dene(y).say, null, 'gerekmeyen, ötekinde ikinci kez yanlış saydırmaz'); esitMi(O.yanlis, 2);
    ok(O.dene(b).turBitti);
}
{   // 4. bölümde neyin yanlış olduğu bilinir (sahne ona göre yardım eder)
    const gor = new Set();
    for (let t = 0; t < 200; t++) { const O = M.baslat(4, rnd), s = O.soru, d = s.secenek[s.dogru[0]]; s.secenek.forEach((x, i) => { if (i !== s.dogru[0]) { const f = O.dene(i).fark; gor.add(f); esitMi(f, x.r !== d.r && x.s !== d.s ? 'ikisi' : x.r !== d.r ? 'renk' : 'sekil'); } }); }
    ok(gor.has('renk') && gor.has('sekil'));
}
{   // kendi kuralın: üç aynı boncuk olmaz, kolye kuralı üç kez yineler
    const O = M.baslat(6, rnd);
    while (!O.soru.armagan) { O.dene(O.soru.dogru[O.soru.aktif]); if (O.soru.bitti) O.sonraki(); }
    const s = O.soru; esitMi(s.secenek.length, 6); esitMi(new Set(s.secenek.map((x) => x.r)).size, 6);
    O.dene(2); O.dene(2); ok(O.kurOlmaz(2)); esitMi(O.dene(2).sonuc, 'sonuk'); ok(O.dene(4).turBitti);
    esitMi(s.dizi.length, M.KUR_BOY); esitMi(s.dizi.map((x) => s.secenek.indexOf(x)), [2, 2, 4, 2, 2, 4, 2, 2, 4]); esitMi(s.nota, [0, 0, 1, 0, 0, 1, 0, 0, 1]);
    esitMi(O.sonraki(), null);
}
console.log(`desen-motor: tamam (${denetim} denetim; ${sonuc.join(' · ')})`);
