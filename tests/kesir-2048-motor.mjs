/* Kesir 2048 motor testi (tarayıcısız): node tests/kesir-2048-motor.mjs
   Kural doğruluğu bağımsız kesir hesabıyla (pay/payda, en büyük ortak bölen), denge ise robot oyuncularla ölçülür. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const M = require('../games/kesir-2048/js/motor.js'), { DUKKAN, BOLUM, bul, sonraki, gosterim } = require('../games/kesir-2048/js/bolumler.js');

let gecen = 0;
const test = (ad, f) => { try { const n = f(); gecen++; console.log('  ok  ' + ad + (n ? ' — ' + n : '')); } catch (e) { console.error('  HATA  ' + ad + '\n' + e.message); process.exitCode = 1; } };
const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const T = 24, YONLER = ['sol', 'sag', 'yukari', 'asagi'];

/* ── bağımsız kesir hesabı ── */
const obeb = (a, b) => (b ? obeb(b, a % b) : a);
const topla = ([a, b], [c, d]) => { const p = a * d + c * b, q = b * d, o = obeb(p, q); return [p / o, q / o]; };
const esit = ([a, b], [c, d]) => a * d === c * b;
const DEGER = [3, 4, 6, 8, 9, 12, 15, 16, 18, 20, 21];

/* ── robot oyuncular ── */
function degerlendir(Y, w, hedef) {
    let p = 0;
    const bag = (v, o) => (M.birlesir(v, o) ? 2 : -Math.abs(Math.log2(v / o)) * 0.4);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const t = Y[y * w + x];
        if (!t) { p += 3; continue; }
        const s = x + 1 < w && Y[y * w + x + 1], a = y + 1 < w && Y[(y + 1) * w + x];
        if (s) p += bag(t.v, s.v);
        if (a) p += bag(t.v, a.v);
    }
    return p + (hedef < T && Y.some((t) => t && t.v === hedef) ? 9 : 0);
}
function iyiYon(S, R) {
    let en = -1e9, sec = null;
    for (const y of YONLER) {
        const r = M.dene(S.hucre, S.w, S.h, ...M.YON[y]);
        if (!r.oynadi) continue;
        const Y = r.Y.slice(); let tam = 0;
        r.birlesen.forEach((b) => { const v = b.hedef.v + b.giden.v; if (v === T) { Y[b.i] = null; tam++; } else Y[b.i] = { v }; });
        const p = degerlendir(Y, S.w, S.sip[0].v) + tam * 4 + R() * 0.01;
        if (p > en) { en = p; sec = y; }
    }
    return sec;
}
const oynanir = (S) => YONLER.filter((y) => M.dene(S.hucre, S.w, S.h, ...M.YON[y]).oynadi);
const DESEN = ['sol', 'asagi', 'sag', 'yukari'];
function oyna(B, kim, tohum, tavan = 400) {
    const S = M.kur(B, tohum), R = rng(tohum * 31 + 7);
    let n = 0;
    while (S.durum === 'oyun' && n++ < tavan) {
        const h = S.sip[0].v, D = S.hucre.map((t, i) => (t ? i : -1)).filter((i) => i >= 0), ist = D.filter((i) => S.hucre[i].v === h);
        assert.ok(D.length, 'tezgâh boş kaldı');
        if (kim === 'rastgele' && R() < 0.25 && h < T) { M.servis(S, D[Math.floor(R() * D.length)]); continue; }
        if ((kim === 'iyi' || kim === 'cocuk') && ist.length) {
            const yanlis = D.filter((i) => S.hucre[i].v !== h);
            M.servis(S, kim === 'cocuk' && R() < 0.25 && yanlis.length ? yanlis[Math.floor(R() * yanlis.length)] : ist[0]);
            continue;
        }
        const ol = oynanir(S);
        if (!ol.length) { if (kim === 'kaydir' || kim === 'desen' || kim === 'rastgele') { if (kim !== 'rastgele' || h === T) break; M.servis(S, D[Math.floor(R() * D.length)]); continue; } assert.fail(B.ad + ': hamle yok, istenen dilim de yok'); }
        M.kaydir(S, kim === 'rastgele' || kim === 'kaydir' || (kim === 'cocuk' && R() < 0.25) ? ol[Math.floor(R() * ol.length)] : kim === 'desen' ? DESEN.find((y) => ol.includes(y)) : iyiYon(S, R));
    }
    return S;
}
const oran = (B, kim, N, tavan) => Array.from({ length: N }, (_, i) => oyna(B, kim, i * 7919 + 13, tavan));

/* ── kurallar ── */
test('birlesir: bütün değer çiftlerinde bağımsız kesir hesabıyla aynı', () => {
    for (const a of DEGER) for (const b of DEGER) {
        const x = [a / obeb(a, T), T / obeb(a, T)], y = [b / obeb(b, T), T / obeb(b, T)], t = topla(x, y);
        assert.equal(M.birlesir(a, b), (esit(x, y) && t[0] <= t[1]) || t[0] === t[1], `${x} + ${y}`);
        assert.deepEqual(M.sade(a), x);
    }
});
test('okunuşlar', () => {
    for (const [p, q, s] of [[1, 2, 'yarım'], [1, 4, 'dörtte bir'], [3, 4, 'dörtte üç'], [2, 4, 'dörtte iki'], [1, 8, 'sekizde bir'], [7, 8, 'sekizde yedi'], [2, 3, 'üçte iki'], [5, 6, 'altıda beş'], [3, 6, 'altıda üç'], [4, 4, 'dörtte dört'], [8, 8, 'sekizde sekiz'], [1, 1, 'bir tam']]) assert.equal(M.okunus(p, q), s);
    assert.equal(M.soz(12), 'yarım'); assert.equal(M.soz(6), 'çeyrek'); assert.equal(M.soz(18), 'dörtte üç'); assert.equal(M.soz(24), 'bütün pizza'); assert.equal(M.soz(3), 'sekizde bir');
});
const kurulu = (ad, v, ek) => { const S = M.kur(bul(ad), 1); S.hucre = v.map((x, i) => (x ? { id: 100 + i, v: x[0] || x, payda: x[1] || M.sadePayda(x[0] || x), tur: 'domates' } : null)); return Object.assign(S, ek); };
const degerler = (S, disari) => S.hucre.map((t, i) => (t && i !== disari ? t.v : 0));
test('kaydırma: taş bir hamlede bir kez birleşir, sıra gidilen kenardan başlar', () => {
    let S = kurulu('1-2', [6, 6, 12, 6, 6, 6, 0, 0, 6]), O = M.kaydir(S, 'sol');
    assert.deepEqual(degerler(S, O.dogan.i), [12, 12, 0, 12, 6, 0, 6, 0, 0]);
    assert.equal(O.birlesen.length, 2);
    S = kurulu('1-2', [6, 6, 6, 0, 0, 0, 0, 0, 0]); O = M.kaydir(S, 'sag');
    assert.deepEqual(degerler(S, O.dogan.i), [0, 6, 12, 0, 0, 0, 0, 0, 0]);
    S = kurulu('1-2', [6, 0, 0, 6, 0, 0, 12, 0, 0]); O = M.kaydir(S, 'yukari');
    assert.deepEqual(degerler(S, O.dogan.i), [12, 0, 0, 12, 0, 0, 0, 0, 0]);
    S = kurulu('1-2', [6, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(M.kaydir(S, 'sol').oynadi, false); assert.equal(S.hamle, 0);
});
test('tam: 3/4 + 1/4 vitrine çıkar, tam isteyene kendiliğinden gider; 2/3 + 2/3 birleşmez', () => {
    let S = kurulu('1-3', [18, 6, 0, 0, 0, 0, 0, 0, 0]), O = M.kaydir(S, 'sol');
    assert.deepEqual(O.tamlar, [0]); assert.equal(O.servisler.length, 1); assert.equal(S.vitrin, 0); assert.equal(S.sip[0].v, 18);
    S = kurulu('1-4', [12, 12, 0, 0, 0, 0, 0, 0, 0]); O = M.kaydir(S, 'sol');                      // sırada yarım isteyen var: tam vitrinde bekler
    assert.equal(S.vitrin, 1); assert.equal(O.servisler.length, 0);
    S.hucre[8] = { id: 900, v: 12, payda: 2, tur: 'domates' };
    const r = M.servis(S, 8);
    assert.equal(r.tur, 'dogru'); assert.equal(r.servisler.length, 1, 'arkadaki tam isteyen vitrinden alır'); assert.equal(S.vitrin, 0);
    S = kurulu('3-1', [16, 16, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(M.dene(S.hucre, 3, 3, -1, 0).oynadi, false);
});
test('servis: değer ölçülür (1/2 isteyene 2/4 doğru), yanlışta zeytin gider, ilk yanlışta aynı siparişten bir tane daha gelir', () => {
    let S = kurulu('4-1', [[12, 4], 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), n = S.sip.length;
    let r = M.servis(S, 1);
    assert.equal(r.tur, 'yanlis'); assert.equal(S.zeytin, 3); assert.equal(S.sip.length, n + 1); assert.ok(S.hucre[1]); assert.ok(S.acik[0]);
    r = M.servis(S, 1); assert.equal(S.sip.length, n + 1, 'en çok bir ek müşteri');
    r = M.servis(S, 0); assert.equal(r.tur, 'dogru'); assert.deepEqual(r.denk, [[2, 4], '=', [1, 2]]);
    assert.equal(M.servis(S, 0).tur, 'bos');
    S = kurulu('1-2', [6, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(M.servis(S, 0).tur, 'tamister', 'tam isteyen varken dokunmak yanlış sayılmaz'); assert.equal(S.yanlis, 0);
    S = kurulu('1-4', [6, 0, 0, 0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < 4; i++) M.servis(S, 0);
    assert.equal(S.durum, 'kaybetti'); assert.equal(M.yildiz(S), 0); assert.equal(M.puan(S), 0); assert.equal(S.hatalar.length, 4);
});
test('tezgâh dolunca kayıp yok: en küçük iki dilim kalkar; istenen dilim tezgâhtaysa dokunması beklenir', () => {
    for (let k = 0; k < 40; k++) {                                                                // sola kayınca satranç deseni tamamlanır; tek boşluğa gelen 3/4 hiçbir komşuyla birleşmez
        const S = kurulu('1-2', [0, 6, 12, 12, 6, 12, 6, 12, 6], { tohum: k }); S.B = { ...S.B, dog: [[18, 1]] };
        const O = M.kaydir(S, 'sol');
        assert.deepEqual(O.kurtarilan.map((x) => x.tas.v), [6, 6]); assert.equal(S.kurtarma, 1); assert.ok(M.hamleVar(S)); assert.equal(S.durum, 'oyun');
    }
    const S = kurulu('1-4', [6, 12, 6, 12, 6, 12, 6, 12, 6]);
    assert.equal(M.hamleVar(S), false);
    M.servis(S, 1); assert.ok(M.hamleVar(S));
});
test('Geri al: 3 hak, aynı taş yine gelir, giden zeytin geri gelmez', () => {
    const S = M.kur(bul('1-6'), 77), ilk = JSON.stringify(S.hucre);
    const O = M.kaydir(S, oynanir(S)[0]), sonra = JSON.stringify(S.hucre);
    assert.ok(O.dogan); assert.ok(M.geriAl(S)); assert.equal(JSON.stringify(S.hucre), ilk); assert.equal(S.hamle, 0);
    M.kaydir(S, oynanir(S)[0]); assert.equal(JSON.stringify(S.hucre), sonra, 'aynı hamle aynı sonucu verir');
    S.sip[0] = { no: 0, v: 20, payda: 6 };
    M.servis(S, S.hucre.findIndex(Boolean)); assert.equal(S.zeytin, 3);
    assert.ok(M.geriAl(S)); assert.equal(S.zeytin, 3); assert.equal(S.geri, 1);
    M.kaydir(S, oynanir(S)[0]); M.geriAl(S); M.kaydir(S, oynanir(S)[0]); assert.equal(M.geriAl(S), false, 'hak bitti');
});
test('hızlı basınca kural değişmez: 40 geçerli hamle = 40 yeni dilim', () => {
    const S = M.kur(bul('4-6'), 5); S.sip = [{ no: 0, v: T, payda: 1 }, ...Array(99).fill(0).map((_, i) => ({ no: i + 1, v: T, payda: 1 }))];
    let dogan = 0, hamle = 0;
    while (hamle < 40) { const O = M.kaydir(S, oynanir(S)[0]); assert.ok(O.oynadi); hamle++; if (O.dogan) dogan++; }
    assert.equal(dogan, 40); assert.equal(S.hamle, 40);
});

/* ── bölümler ── */
test('24 bölüm: dört dükkân × altı; her bölümde kesir ve en az bir dilim siparişi; istenen değer kurulabilir', () => {
    assert.equal(BOLUM.length, 24); assert.equal(DUKKAN.length, 4);
    BOLUM.forEach((B, i) => {
        assert.equal(B.ad, `${Math.floor(i / 6) + 1}-${i % 6 + 1}`); assert.equal(sonraki(B.ad), BOLUM[i + 1] || null);
        assert.ok(B.sip.some((s) => s[0] < T), B.ad + ': dilim siparişi yok'); assert.ok(B.dog.every((d) => d[0] < T), B.ad);
        const K = new Set(B.dog.map((d) => d[0]));
        for (let n = 0; n < 4; n++) for (const a of [...K]) for (const c of [...K]) if (M.birlesir(a, c)) K.add(a + c);
        B.sip.forEach((s) => { assert.ok(K.has(s[0]), `${B.ad}: ${s[0]} kurulamaz`); assert.ok(M.yaz(s[0], s[1] || M.sadePayda(s[0])), B.ad); });
        Object.entries(B.etiket || {}).forEach(([v, P]) => P.forEach((p) => assert.ok(M.yaz(+v, p), `${B.ad}: ${v} paydası ${p} olamaz`)));
        B.sip.forEach((s, k) => assert.ok(['resim', 'yazi', 'sayi'].includes(gosterim(B, k))));
    });
});
test('bölüm sözü o bölümü anlatır: sözdeki her kesir tezgâhta ya da siparişte var, eşitlikler doğru', () => {
    for (const B of BOLUM) {
        const K = new Set([...B.dog.map((d) => d[0]), ...B.sip.map((s) => s[0]), T]);
        for (let n = 0; n < 4; n++) for (const a of [...K]) for (const c of [...K]) if (M.birlesir(a, c)) K.add(a + c);
        const E = [...B.yeni.matchAll(/\{(\d)(?:\/(\d))?\}/g)].map((m) => [+m[1], +(m[2] || 1)]);
        E.forEach(([p, q]) => assert.ok(K.has(p * T / q), `${B.ad}: ${p}/${q} bu bölümde yok`));
        const m = B.yeni.match(/\{[^}]+\}( [+=] \{[^}]+\})+/);
        if (m) {
            const [sol, sag] = m[0].split(' = '), say = (t) => [...t.matchAll(/\{(\d)(?:\/(\d))?\}/g)].map((x) => [+x[1], +(x[2] || 1)]).reduce(topla, [0, 1]);
            assert.ok(esit(say(sol), say(sag)), B.ad + ': ' + m[0]);
        }
        if (B.goster === 'yazi') assert.match(B.yeni, /yazıyla/i); else assert.doesNotMatch(B.yeni, /yazıyla/);
        if (B.goster === 'sayi' && !B.denk && B.dukkan < 4) assert.match(B.yeni, /yalnız sayı/);
    }
});
test('işlem şeridindeki her eşitlik doğru; denk dükkânında zincir tamdır', () => {
    let n = 0, zincir = 0;
    for (const B of BOLUM) for (let k = 0; k < 12; k++) {
        const S = M.kur(B, k * 97 + 5), R = rng(k);
        for (let i = 0; i < 60 && S.durum === 'oyun'; i++) {
            const h = S.sip[0].v, yer = S.hucre.findIndex((t) => t && t.v === h);
            if (yer >= 0) {
                const t = S.hucre[yer], r = M.servis(S, yer);
                if (r.denk) { assert.ok(esit(r.denk[0], r.denk[2])); assert.notDeepEqual(r.denk[0], r.denk[2]); }
                assert.equal(t.v, h);
                continue;
            }
            const O = M.kaydir(S, iyiYon(S, R));
            for (const b of O.birlesen) {
                const D = b.islem, bolum = [[]];
                D.forEach((x) => (x === '=' ? bolum.push([]) : Array.isArray(x) && bolum.at(-1).push(x)));
                const deger = bolum.map((x) => x.reduce(topla, [0, 1]));
                deger.forEach((d) => assert.ok(esit(d, deger[0]), JSON.stringify(D)));
                const son = deger.at(-1); assert.deepEqual(bolum.at(-1)[0], son, 'zincir sade biçimde biter');
                assert.ok(D.filter(Array.isArray).every(([p, q]) => q <= 8)); n++; if (bolum.length > 2) { zincir++; assert.ok(B.denk); }
            }
            S.hucre.forEach((t) => { if (t) { assert.ok(M.yaz(t.v, t.payda)); if (!B.denk) assert.equal(t.payda, M.sadePayda(t.v)); } });
        }
    }
    assert.ok(n > 1000 && zincir > 50, n + ' ' + zincir);
    return `${n} işlem, ${zincir} zincir`;
});
test('puan: bölüm başına 170-310, yıldız sınırları', () => {
    for (const B of BOLUM) {
        const S = M.kur(B, 3); S.tamServis = B.sip.filter((s) => s[0] === T).length; S.dilimServis = B.sip.length - S.tamServis; S.durum = 'kazandi';
        S.hamle = B.sinir; assert.equal(M.yildiz(S), 3); const p = M.puan(S); assert.ok(p >= 170 && p <= 320, B.ad + ' ' + p);
        S.hamle++; assert.equal(M.yildiz(S), 2); S.yanlis = 1; assert.equal(M.yildiz(S), 2); S.yanlis = 2; assert.equal(M.yildiz(S), 1); S.yanlis = 0; S.hamle = 1; S.kurtarma = 1; assert.equal(M.yildiz(S), 2);
    }
});

/* ── denge ── */
test('kusursuz oyuncu: 24 bölümün her biri 300 tohumda biter, çoğunda 3 yıldız', () => {
    for (const B of BOLUM) {
        const L = oran(B, 'iyi', 300);
        assert.ok(L.every((S) => S.durum === 'kazandi'), B.ad);
        const uc = L.filter((S) => M.yildiz(S) === 3).length / 300;
        assert.ok(uc >= 0.75, `${B.ad}: 3 yıldız ${uc}`);
    }
});
test('dörtte üçünü doğru yapan çocuk her bölümü en az %80 geçer', () => {
    let az = 1, ad = '';
    for (const B of BOLUM) { const g = oran(B, 'cocuk', 300).filter((S) => S.durum === 'kazandi').length / 300; if (g < az) { az = g; ad = B.ad; } assert.ok(g >= 0.8, `${B.ad}: ${g}`); }
    return `en düşük ${ad} %${Math.round(az * 100)}`;
});
test('karalama kazandırmaz: rastgele kaydırıp dokunan robot (1-1 öğretici hariç)', () => {
    let cok = 0, ad = '';
    for (const B of BOLUM.slice(1)) { const g = oran(B, 'rastgele', 400).filter((S) => S.durum === 'kazandi').length / 400; if (g > cok) { cok = g; ad = B.ad; } assert.ok(g <= (B.ad === '1-2' ? 0.25 : 0.15), `${B.ad}: ${g}`); }
    return `en yüksek ${ad} %${Math.round(cok * 100)}`;
});
test('yalnız kaydıran robot hiçbir bölümü bitiremez', () => {
    for (const B of BOLUM) for (const kim of ['kaydir', 'desen']) assert.equal(oran(B, kim, 25, 150).filter((S) => S.durum === 'kazandi').length, 0, B.ad + ' ' + kim);
});

/* ── metin ── */
test('oyun metinlerinde ekli sayı ve emoji yok', () => {
    for (const d of ['index.html', 'game.js', 'js/bolumler.js', 'js/cizim.js', 'js/motor.js']) {
        const s = readFileSync(new URL('../games/kesir-2048/' + d, import.meta.url), 'utf8');
        const govde = s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
        assert.doesNotMatch(govde, /\d['’](?:[aeıiuüdtny])/i, d); assert.doesNotMatch(govde, /[}\]]['’](?:e|a|i|ı|u|ü|ye|ya|si|sı|de|da|te|ta|den|dan)\b/, d);
        assert.doesNotMatch(s, /\p{Extended_Pictographic}/u, d);
    }
});
console.log(process.exitCode ? 'HATA VAR' : `kesir-2048 motor: ${gecen} test geçti`);
