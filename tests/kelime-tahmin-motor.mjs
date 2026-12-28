/* Kelime Tahmin kural denetimi, tarayıcısız: node tests/kelime-tahmin-motor.mjs   (~20 sn)
   Gerçek sözcük bankasıyla: bölüm başına 1000 oyunda kusursuz, şaşan, rastgele kelime ve rastgele harf robotları; örnek tahmin, konu, sözler, kayıt. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const M = require('../js/games/kelime-tahmin-motor.js'), B = require('../js/sozcuk-bankasi.js'), P = require('../js/harf-ipucu.js');
const zar = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const rast = zar(20261225), sec = (L) => L[Math.floor(rast() * L.length)];
const OYUN = Number(process.env.OYUN || 1000);
let n = 0, dusen = 0;
const denet = (ad, f) => { n++; try { const y = f(); console.log('  tamam  ' + ad + (y ? '  ' + y : '')); } catch (e) { dusen++; console.log('  DÜŞTÜ  ' + ad + '\n         ' + String(e.message).split('\n').slice(0, 3).join(' ')); } };

// Aynı çift binlerce kez sorulur
const bellek = new Map();
const isaret = (t, g) => { const a = t + g; let v = bellek.get(a); if (!v) { v = P.degerlendir(t, g).join(); bellek.set(a, v); } return v; };
const uyar = (r, G) => G.every((g) => isaret(g.tahmin, r.duz) === g.sonuc.join());
/** En iyi ayıran aday: sekiz adaydan en küçük beklenen kalanı bırakan */
function enIyi(L) {
    if (L.length <= 2) return L[0];
    const D = L.length > 8 ? Array.from({ length: 8 }, () => sec(L)) : L;
    let en = null, e = Infinity;
    for (const r of D) {
        const S = {};
        for (const q of L) { const k = isaret(r.duz, q.duz); S[k] = (S[k] || 0) + 1; }
        const v = Object.values(S).reduce((a, b) => a + b * b, 0);
        if (v < e) { e = v; en = r; }
    }
    return en;
}
// Çocuğun aklındaki kelimeler bankadan çoktur: sözlükten rastgele bir pay eklenir
const COK = {};
for (const h of [4, 5, 6]) COK[h] = [...new Set([...B.liste({ harf: h }).map((r) => r.duz), ...fs.readFileSync(new URL('../games/kelimelik/words.txt', import.meta.url), 'utf8').split(/\s+/).map((w) => w.toLocaleUpperCase('tr')).filter((w) => [...w].length === h && M.olasi(w) && rast() < 0.15)])];
const ROBOT = {
    /** İşarete ve yazan konuya uyan en iyi kelime */
    kusursuz: (harf, konu, G) => { const L = B.liste({ harf }).filter((r) => uyar(r, G) && (!konu || r.konu === konu)); return (L.length ? enIyi(L) : sec(B.liste({ harf }))).duz; },
    /** Her üç tahminde birini (%35) işarete bakmadan yazar; konu yazınca o konudan düşünür */
    sasan: (harf, konu, G) => {
        if (rast() < 0.35) return sec(COK[harf]);
        const L = (konu ? B.liste({ harf, konu }).map((r) => r.duz) : COK[harf]).filter((duz) => uyar({ duz }, G));
        return sec(L.length ? L : COK[harf]);
    },
    rastgele: (harf) => sec(B.liste({ harf })).duz,
    harf: (harf) => Array.from({ length: harf }, () => sec([...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'])).join(''),
};
/** Bir bölümü oynar. Döner: { yildiz, takildi } */
function oyna(b, robot) {
    let bulunan = 0, toplam = 0, konu = null; const cikan = [];
    for (let k = 0; k < 2; k++) {
        const gizli = M.kelimeSec(b, { haric: cikan, konu, rast });
        assert.equal([...gizli.duz].length, M.BOLUMLER[b].harf);
        cikan.push(gizli.duz); konu = gizli.konu;
        const G = []; let red = 0, buldu = false;
        while (G.length < M.HAK && !buldu) {
            const t = ROBOT[robot](M.BOLUMLER[b].harf, M.konuAcik(b, G.length) ? gizli.konu : null, G);
            if (!M.tahminOlur(t)) { if (++red > 5000) return { yildiz: M.yildiz(b, bulunan, toplam), takildi: true }; continue; }
            G.push({ tahmin: t, sonuc: P.degerlendir(t, gizli.duz) });
            buldu = t === gizli.duz;
        }
        toplam += G.length; if (buldu) bulunan++;
    }
    return { yildiz: M.yildiz(b, bulunan, toplam), takildi: false };
}
const oran = (x) => (100 * x / OYUN).toFixed(1).replace('.0', '');
const olcum = {};
for (const robot of ['kusursuz', 'sasan', 'rastgele', 'harf']) olcum[robot] = M.BOLUMLER.map((_, b) => { const D = Array.from({ length: OYUN }, () => oyna(b, robot)); return { uc: D.filter((d) => d.yildiz === 3).length, sifir: D.filter((d) => d.yildiz === 0).length, takilan: D.filter((d) => d.takildi).length, D }; });

denet('kusursuz robot her bölümde en az %97 üç yıldız', () => { for (const o of olcum.kusursuz) assert.ok(o.uc >= OYUN * 0.97, oran(o.uc)); return olcum.kusursuz.map((o) => oran(o.uc)).join(' '); });
denet('şaşan çocuk (%35): ilk üç bölümde en az %90 üç yıldız, 4-6 her biri öncekinden zor; hiçbirinde yıldızsız kalmaz', () => {
    const L = olcum.sasan.map((o) => 100 * o.uc / OYUN);
    assert.ok(Math.min(L[0], L[1], L[2]) >= 90, L.join(' '));
    for (const b of [3, 4, 5]) assert.ok(L[b] <= Math.min(...L.slice(0, b)) - 5 && L[b] >= 30, L.join(' '));      // zorluk sonda düşmez
    assert.ok(olcum.sasan.every((o) => o.sifir <= OYUN * 0.03), 'yıldızsız kalan çok');
    return olcum.sasan.map((o) => oran(o.uc)).join(' ');
});
denet('rastgele kelime en çok %4 üç yıldız, altı bölümde birden 0', () => {
    for (const o of olcum.rastgele) assert.ok(o.uc <= OYUN * 0.04, oran(o.uc));
    assert.equal(olcum.rastgele[0].D.filter((_, i) => olcum.rastgele.every((o) => o.D[i].yildiz === 3)).length, 0);
    return olcum.rastgele.map((o) => oran(o.uc)).join(' ');
});
denet('rastgele harf: 0 üç yıldız; hiçbir robot takılmaz', () => { assert.equal(olcum.harf.reduce((a, o) => a + o.uc, 0), 0); for (const L of Object.values(olcum)) for (const o of L) assert.equal(o.takilan, 0); });

denet('ilk kelime hayvandır; 1000 örnek tahminin hepsinde üç işaret de çıkar, örnek kelimeyi bulmaz', () => {
    for (let i = 0; i < 1000; i++) {
        const g = M.kelimeSec(0, { ilk: true, rast }), t = M.ornekTahmin(g.duz, rast);
        assert.equal(g.konu, 'Hayvan'); assert.notEqual(t, g.duz); assert.equal(new Set(t).size, 4, 'örnekte yinelenen harf: ' + t);
        assert.equal(new Set(P.degerlendir(t, g.duz)).size, 3, g.duz + ' / ' + t);
        assert.ok(P.degerlendir(t, g.duz).filter((d) => d === 'yerinde').length <= 2);
    }
});
denet('bölümün iki kelimesi ayrı ve ayrı konudan; çıkmış kelime yinelenmez', () => {
    M.BOLUMLER.forEach((_, b) => { for (let i = 0; i < 200; i++) { const x = M.kelimeSec(b, { rast }), y = M.kelimeSec(b, { rast, haric: [x.duz], konu: x.konu }); assert.notEqual(x.duz, y.duz); assert.notEqual(x.konu, y.konu); } });
    const hep = B.liste({ harf: 4 }).map((r) => r.duz);
    assert.ok(M.kelimeSec(0, { haric: hep, rast }), 'kelime kalmazsa baştan');
});
denet('her konuda en az 5 kelime (4, 5, 6 harf); sonuçta anlam ve cümle var', () => { for (const harf of [4, 5, 6]) for (const konu of B.KONULAR) assert.ok(B.liste({ harf, konu }).length >= 5, harf + ' ' + konu); for (const harf of [4, 5, 6]) for (const r of B.liste({ harf })) assert.ok(r.anlam && r.cumle, r.s); });

denet('Zıp işarete uyan kelimeyi arar, saklanan her kelimeyi bulur', () => {
    let en = 0;
    for (const { harf } of M.BOLUMLER) for (const g of B.liste({ harf })) {
        const G = []; let t = null;
        while (t !== g.duz) { t = M.zipTahmin(G, harf, rast); assert.ok(t && G.length < 60, g.duz); G.push({ tahmin: t, sonuc: P.degerlendir(t, g.duz) }); }
        en = Math.max(en, G.length);
    }
    return 'en çok ' + en + ' tahmin';
});
denet('saklanamaz, hak yemez: AAAAA ĞĞĞĞĞ ZXQWV; YANLIZ saklanamaz', () => {
    for (const w of ['AAAAA', 'ĞĞĞĞĞ', 'ZXQWV', 'BCDFG', 'ĞELİN']) { assert.equal(M.saklanir(w), false, w); assert.equal(M.tahminOlur(w), false, w); }
    assert.equal(M.saklanir('YANLIZ'), false);
    for (const dil of [4, 5, 6, 7, 8]) for (const r of B.liste({ harf: dil })) { assert.ok(M.olasi(r.duz), r.duz); assert.ok(M.saklanir(r.duz) && M.tahminOlur(r.duz)); }
});
denet('KALEM/MELAK: başka, başka, yerinde, başka, başka; sözler çocuğun harfiyle', () => {
    const S = P.degerlendir('MELAK', 'KALEM');
    assert.deepEqual(S, ['baska', 'baska', 'yerinde', 'baska', 'baska']);
    assert.equal(M.soz('MELAK', S), 'L yerinde. M, E, A ve K var, yeri başka.');
    assert.equal(M.soz('KEDİ', P.degerlendir('KEDİ', 'KAZA')), 'K yerinde.');
    assert.equal(M.soz('AYNA', P.degerlendir('AYNA', 'KUZU')), 'Bu harflerin hiçbiri yok.');
    assert.equal(M.soz('KUZU', P.degerlendir('KUZU', 'KUZU')), 'Buldun!');
    assert.equal(M.soz('KAKAO', P.degerlendir('KAKAO', 'KALEM')), 'K ve A yerinde.');
});
denet('yıldız ve kayıt: ilk kelimede 1, düşmez, bozuk kayıt ve bilinmeyen alan sorun olmaz', () => {
    assert.deepEqual([[2, 10], [2, 11], [2, 16], [1, 9], [0, 16]].map(([b, t]) => M.yildiz(0, b, t)), [3, 2, 2, 1, 0]);
    M.BOLUMLER.forEach((B, b) => assert.deepEqual([M.yildiz(b, 2, B.uc), M.yildiz(b, 2, B.uc + 1)], [3, 2], `${b + 1}. bölümün üç yıldız sınırı`));
    let k = M.kayitIsle(null, 0, 1, 4);
    assert.deepEqual([k.yildiz, k.enAz], [{ b1: 1 }, {}]);
    k = M.kayitIsle(k, 0, 2, 7); assert.deepEqual([k.yildiz.b1, k.enAz.b1], [3, 7]);
    k = M.kayitIsle(k, 0, 2, 14); assert.deepEqual([k.yildiz.b1, k.enAz.b1], [3, 7]);
    k = M.kayitIsle(JSON.stringify(k), 0, 0, 16); assert.equal(k.yildiz.b1, 3);
    for (const x of [null, '', '{', '[]', '7', 'null', { yildiz: 5, enAz: 'x', mac: -3 }, { yildiz: { b1: 99, b2: 'a' } }]) { const r = M.kayitOku(x); assert.ok(Object.values(r.yildiz).every((y) => y >= 1 && y <= 3)); assert.ok(r.mac >= 0); }
    assert.equal(M.kayitOku({ yeni: 4 }).yeni, 4, 'ileride eklenen alan silinmez');
    assert.equal(M.siradaki(null), 0); assert.equal(M.siradaki({ yildiz: { b1: 1, b2: 2 } }), 2);
    assert.equal(M.siradaki({ yildiz: { b1: 3, b2: 2, b3: 1, b4: 3, b5: 3, b6: 3 } }), 1);
});
console.log(`${n - dusen}/${n} denetim yeşil`);
process.exit(dusen ? 1 : 0);
