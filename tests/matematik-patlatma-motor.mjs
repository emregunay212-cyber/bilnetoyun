/* Matematik Patlatma motor testi (tarayıcısız): node tests/matematik-patlatma-motor.mjs [oyun sayısı]
   Kural doğruluğu bağımsız yazılmış ölçütlerle, denge robot oyuncularla ölçülür. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const M = require('../games/matematik-patlatma/js/motor.js'), { BOLGELER, BOLUMLER, bul } = require('../games/matematik-patlatma/js/bolumler.js');
const CLI = +process.argv[2] || 0, KUSURSUZ = CLI || 100, ROBOT = CLI || 300;

let gecen = 0;
const test = (ad, f) => { const t = Date.now(); try { f(); gecen++; console.log(`  ok  ${ad} (${Date.now() - t} ms)`); } catch (e) { console.error('  HATA  ' + ad + '\n' + e.message); process.exitCode = 1; } };

/* ── Bağımsız ölçüt: motorun yargi() ve cozumler() işlevlerini kullanmaz ── */
const topla = (L) => { let s = 0; for (const v of L) s += v; return s; }, carp = (L) => { let s = 1; for (const v of L) s *= v; return s; };
const uyar = (H, L) => (H.mod === 't' ? topla(L) === H.sayi && L.length >= H.enAz : H.mod === 'c' ? carp(L) === H.sayi && L.length >= H.enAz : L.length === 2 && Math.max(...L) - Math.min(...L) === H.sayi);
const bitisik = (N, yol) => yol.every((k, i) => !i || Math.abs((k % N) - (yol[i - 1] % N)) + Math.abs(Math.floor(k / N) - Math.floor(yol[i - 1] / N)) === 1) && new Set(yol).size === yol.length;
/** Tahtanın kaba kuvvetle bulunan çözüm kümeleri (4 uzunluğa kadar): iki tane bulunca durur */
function kaba(O) {
    const N = O.N, K = new Set();
    const gez = (yol) => {
        if (K.size >= 2) return;
        if (yol.length >= 2 && uyar(O.hedef, yol.map((i) => O.tahta[i].v))) K.add(yol.slice().sort((a, b) => a - b).join());
        if (yol.length < 5) for (let i = 0; i < N * N; i++) if (!yol.includes(i) && bitisik(N, [yol[yol.length - 1], i])) gez([...yol, i]);
    };
    for (let i = 0; i < N * N && K.size < 2; i++) gez([i]);
    return K.size;
}
const uygula = (O, yol) => { const L = []; for (const i of yol) L.push(...M.ekle(O, i)); return L; };
/** Tahta sağlam mı: dolu, kimlikler benzersiz, en çok bir altın, değerler bölüm tablosundan */
function saglam(O) {
    assert.equal(O.tahta.length, O.N * O.N);
    assert.ok(O.tahta.every((t) => t && O.bolum.tane[t.v] > 0), 'tabloda olmayan tane');
    assert.equal(new Set(O.tahta.map((t) => t.id)).size, O.tahta.length, 'aynı tane iki yerde');
    assert.ok(O.tahta.filter((t) => t.altin).length <= (O.bolum.altin ? 1 : 0), 'altın tane sayısı');
}

/* ── Robotlar ── */
const RAST = (O, a, b) => a + Math.floor(O.r2() * (b - a + 1));
/** dogruluk: çözüm bulma olasılığı; bulamayınca hedefe uymayan bir zincir kurar */
function cocuk(b, tohum, dogruluk, denetle) {
    const O = M.kur(b, tohum); O.r2 = M.rastgele(tohum * 7919 + 13);
    let adim = 0;
    while (!O.bitti && adim++ < 400) {
        if (O.r2() < dogruluk) {
            const L = M.cozumler(O, 40).sort((x, y) => x.length - y.length);
            assert.ok(L.length >= 2, `${b.no}: çözüm kalmadı`);
            const L2 = uygula(O, L[Math.min(L.length - 1, RAST(O, 0, 6))]);
            assert.ok(L2.some((o) => o.tip === 'patladi'), `${b.no}: çözüm patlamadı`);
            if (denetle) denetle(O, L2);
        } else karala(O, 9, true);
    }
    return O;
}
/** Rastgele yürüyen parmak: en çok `uzun` taneden sonra bırakır. illa: yanlış yapana kadar dener */
function karala(O, uzun, illa) {
    for (let d = 0; d < (illa ? 60 : 1); d++) {
        let i = RAST(O, 0, O.N * O.N - 1);
        const once = O.yanlis, dogru = O.dogru;
        if (illa) { if (!M.dene(O, i)) continue; }
        M.ekle(O, i);
        for (let k = 1; k < uzun && !O.bitti; k++) {
            const K = M.komsu(O.N, i).filter((q) => !O.zincir.includes(q) && (!illa || M.dene(O, q) !== 'tam'));
            if (!K.length) break;
            i = K[RAST(O, 0, K.length - 1)];
            M.ekle(O, i);
            if (O.yanlis > once || O.dogru > dogru) break;
        }
        M.birak(O);
        if (O.yanlis > once || O.bitti) return;
    }
}
function karalayan(b, tohum, uzun) {
    const O = M.kur(b, tohum); O.r2 = M.rastgele(tohum * 104729 + 7);
    let adim = 0;
    while (!O.bitti && adim++ < 400) karala(O, uzun);
    return O;
}

test('24 bölüm: tablo tutarlı, tek tane hiçbir zaman hedefin kendisi değil', () => {
    assert.equal(BOLUMLER.length, 24);
    assert.deepEqual(BOLGELER.map((B) => B.bolumler.length), [6, 6, 6, 6]);
    for (const b of BOLUMLER) {
        const enBuyuk = Math.max(...Object.keys(b.tane).map(Number));
        for (const [mod, L] of b.hedef) for (const s of L) if (mod !== 'f') assert.ok(s > enBuyuk, `${b.no}: hedef ${s}, tane ${enBuyuk}`); else assert.ok(s > 0 && s < enBuyuk, `${b.no}: fark ${s}`);
        assert.equal(bul(b.no), b);
    }
});

test('bölüm yazısı bölümün sorduğuyla aynı şeyi söyler', () => {
    const mod = (b) => [...new Set(b.hedef.map((h) => h[0]))], sayilar = (b) => b.hedef.flatMap((h) => h[1]);
    for (const b of BOLUMLER) {
        const y = b.yeni || '', B = BOLGELER[b.bolge - 1];
        if (/altın/i.test(y)) assert.ok(b.altin && !BOLUMLER[BOLUMLER.indexOf(b) - 1].altin, b.no + ' altın');
        if (/büyük tava/.test(y)) assert.ok(b.n > BOLUMLER[BOLUMLER.indexOf(b) - 1].n, b.no + ' tava');
        if (/0 tanesi/.test(y)) assert.ok(b.tane[0] > 0 && !BOLUMLER.slice(0, BOLUMLER.indexOf(b)).some((q) => q.tane[0]), b.no + ' sıfır');
        if (/^1 tanesi/.test(y)) assert.ok(b.tane[1] > 1 && mod(b).join() === 'c', b.no + ' bir');
        assert.equal(/en az 3/i.test(y), b.hedef.length === 1 && b.hedef[0][2] === 3, b.no + ' en az 3');
        if (/hep 10/.test(y)) assert.deepEqual(sayilar(b), [10]);
        const ara = y.match(/(\d+) ile (\d+) arası/);
        if (ara) assert.deepEqual([Math.min(...sayilar(b)), Math.max(...sayilar(b))], ara.slice(1).map(Number), b.no + ' aralık');
        const say = y.match(/(?:büyüyor|farklar): ([\d, ve]+)\.$/i);
        if (say) assert.deepEqual(say[1].match(/\d+/g).map(Number), sayilar(b), b.no + ' sayılar');
        if (/fark/i.test(y)) assert.ok(mod(b).includes('f'), b.no + ' fark');
        if (/toplam[,.]| toplam /i.test(y) && b.bolge > 2) assert.ok(mod(b).includes('t'), b.no + ' toplam');
        if (/çarp/i.test(y)) assert.ok(mod(b).includes('c'), b.no + ' çarpma');
        if (b.sira === 6) assert.ok(/son bölüm/i.test(y), b.no + ' son bölüm');
        const ANA = { Toplama: 't', 'Büyük toplama': 't', Fark: 'f', 'Çarpma': 'c' }[B.konu];
        assert.ok(mod(b).includes(ANA), `${b.no}: bölge konusu ${B.konu}`);
    }
});

test('yönelme eki 0-100: sayının okunuşuna uyar', () => {
    const OK = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'], ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
    for (let n = 0; n <= 100; n++) {
        const soz = n === 100 ? 'yüz' : n % 10 || !n ? OK[n % 10] : ONLAR[n / 10], unlu = soz.match(/[aeıioöuü]/g).pop(), son = /[aeıioöuü]$/.test(soz);
        assert.equal(M.yonelme(n), `${n}'${son ? 'y' : ''}${'aıou'.includes(unlu) ? 'a' : 'e'}`);
    }
    assert.deepEqual([10, 6, 2, 40, 12, 9].map(M.yonelme), ["10'a", "6'ya", "2'ye", "40'a", "12'ye", "9'a"]);
});

const tahtaKur = (no, V, H) => { const O = M.kur(bul(no), 5); V.forEach((v, i) => { O.tahta[i].v = v; O.tahta[i].altin = false; }); O.hedef = H; return O; };
test('zincir: komşu olmayan eklenmez, geri gidince son tane çıkar, bırakınca cezasız temizlenir', () => {
    const O = tahtaKur('1-1', [1, 1, 1, 1, 1], { mod: 't', sayi: 6, enAz: 2 });
    M.ekle(O, 0);
    assert.deepEqual(M.ekle(O, 6), [], 'çapraz');
    assert.deepEqual(M.ekle(O, 2), [], 'uzak');
    M.ekle(O, 1); M.ekle(O, 2);
    assert.deepEqual(M.ekle(O, 0), [], 'zincirdeki eski tane');
    assert.equal(M.ekle(O, 1)[0].tip, 'geri');
    assert.deepEqual(O.zincir, [0, 1]);
    assert.equal(M.birak(O)[0].tip, 'birakildi');
    assert.deepEqual([O.alev, O.yanlis, O.zincir.length], [5, 0, 0]);
});

test('yanlış: toplamda aşmak, çarpımda bölünmemek, farkta tutmamak; nedeni yazar', () => {
    let O = tahtaKur('2-3', [5, 4, 6], { mod: 't', sayi: 12, enAz: 2 });
    let L = uygula(O, [0, 1, 2]);
    assert.equal(L.at(-1).neden, '5 + 4 + 6 = 15, hedef 12');
    assert.deepEqual([O.alev, O.seri, O.zincir.length, O.yanlis], [4, 0, 0, 1]);
    O = tahtaKur('4-1', [2, 5, 2], { mod: 'c', sayi: 12, enAz: 2 });
    L = uygula(O, [0, 1]);
    assert.equal(L.at(-1).neden, "12, 10'a tam bölünmez");
    O = tahtaKur('4-1', [4, 5, 2], { mod: 'c', sayi: 12, enAz: 2 });
    assert.equal(uygula(O, [0, 1]).at(-1).neden, '4 × 5 = 20, hedef 12');
    O = tahtaKur('3-3', [4, 9, 2], { mod: 'f', sayi: 3, enAz: 2 });
    assert.equal(uygula(O, [0, 1]).at(-1).neden, '9 − 4 = 5, hedef 3');
});

test('dar tabela biçimleri: kısaltılan işlem ve neden de aynı sonucu ve aynı hedefi yazar', () => {
    assert.deepEqual(M.islemler('t', [6, 1, 1, 6]), ['6 + 1 + 1 + 6 = 14', '… + 1 + 1 + 6 = 14', '… + 1 + 6 = 14', '… + 6 = 14']);
    assert.deepEqual(M.islemler('c', [2, 3]), ['2 × 3 = 6', '… × 3 = 6']);
    assert.deepEqual(M.islemler('f', [4, 9]), ['9 − 4 = 5']);
    assert.deepEqual(M.islemler('t', [7]), ['7']);
    assert.deepEqual(M.nedenler({ mod: 't', sayi: 16 }, [6, 1, 1, 6, 8]), ['6 + 1 + 1 + 6 + 8 = 22, hedef 16', '6 + 1 + 1 + 6 + 8 = 22,\nhedef 16', '22 oldu, hedef 16', '22 oldu,\nhedef 16']);
    assert.deepEqual(M.nedenler({ mod: 'c', sayi: 16 }, [4, 3]), ["16, 12'ye tam bölünmez", "16, 12'ye\ntam bölünmez"]);
    for (const b of BOLUMLER) for (let t = 1; t <= 40; t++) {                 // gerçek yanlışlar
        const O = M.kur(b, t); O.r2 = M.rastgele(t * 17 + 3);
        const L = M.ekle; let y = null;
        for (let d = 0; d < 200 && !y; d++) { let i = RAST(O, 0, O.N * O.N - 1); L(O, i); for (let k = 0; k < 8 && !y && O.zincir.length; k++) { const K = M.komsu(O.N, i).filter((q) => !O.zincir.includes(q)); if (!K.length) break; i = K[RAST(O, 0, K.length - 1)]; const D = M.degerler(O).concat(O.tahta[i].v), H = O.hedef; y = L(O, i).filter((o) => o.tip === 'yanlis').map((o) => ({ o, D, H }))[0] || null; } M.birak(O); }
        if (!y) continue;
        const s = y.H.mod === 't' ? topla(y.D) : y.H.mod === 'c' ? carp(y.D) : Math.abs(y.D[0] - y.D[1]);
        assert.equal(y.o.neden, y.o.bicim[0]);
        for (const m of y.o.bicim) { const R = m.match(/\d+/g).map(Number); if (/bölünmez/.test(m)) assert.deepEqual(R, [y.H.sayi, s], m); else assert.deepEqual(R.slice(-2), [s, y.H.sayi], m); }
    }
});

test('en az 3 tane isteyen hedefe 2 taneyle varmak yanlış sayılmaz; 0 ve 1 tanesi zinciri uzatır', () => {
    const O = tahtaKur('2-4', [6, 5, 1], { mod: 't', sayi: 11, enAz: 3 });
    const L = uygula(O, [0, 1]);
    assert.equal(L.at(-1).tip, 'kisa'); assert.equal(O.alev, 5); assert.deepEqual(O.zincir, [0, 1]);
    const P = tahtaKur('2-2', [4, 0, 6], { mod: 't', sayi: 10, enAz: 2 });
    assert.equal(uygula(P, [0, 1, 2]).find((o) => o.tip === 'patladi').misir, 3, 'sıfır kovayı doldurur');
    const X = tahtaKur('4-3', [4, 1, 3], { mod: 'c', sayi: 12, enAz: 2 });
    assert.equal(uygula(X, [0, 1, 2]).find((o) => o.tip === 'patladi').misir, 3, 'bir çarpımı değiştirmez');
});

test('alev: art arda ikinci doğru bir alevi yakar, beşi geçmez; altın tane 3 mısır ve +10 puan', () => {
    const O = M.kur(bul('1-4'), 9);
    O.alev = 3; O.tahta.forEach((t) => { t.altin = false; });
    const bir = () => { const y = M.ipucu(O); return uygula(O, y); };
    bir(); assert.equal(O.alev, 3);
    assert.ok(bir().some((o) => o.tip === 'alevYandi')); assert.equal(O.alev, 4);
    bir(); bir(); assert.equal(O.alev, 5);
    const once = [O.kova, O.puan], y = M.ipucu(O); O.tahta.forEach((t) => { t.altin = false; }); O.tahta[y[0]].altin = true;
    uygula(O, y);
    assert.deepEqual([O.kova - once[0], O.puan - once[1]], [y.length + 2, y.length ** 2 * 4 + 10]);
});

test('hedef 3 patlatmada bir değişir, patlamayla aynı anda; zincir sürerken asla (200 deneme)', () => {
    let degisen = 0;
    for (let t = 1; t <= 200; t++) {
        const b = BOLUMLER[t % 24], O = M.kur(b, t), say = b.hedef.reduce((s, h) => s + h[1].length, 0);
        for (let k = 1; k <= 3 && !O.bitti; k++) {
            const once = JSON.stringify(O.hedef), L = uygula(O, M.ipucu(O)), o = L.find((x) => x.tip === 'patladi');
            if (O.bitti) break;
            assert.equal(o.hedefDegisti, once !== JSON.stringify(O.hedef));
            if (k === 3 && say > 1) { assert.ok(o.hedefDegisti || L.some((x) => x.tip === 'sallandi'), `${b.no}: 3. patlamada hedef aynı kaldı`); degisen++; }
            // patlamadan hemen sonra (0 ms) başlayan zincir
            const simdi = JSON.stringify(O.hedef), y = M.ipucu(O);
            M.ekle(O, y[0]); assert.equal(JSON.stringify(O.hedef), simdi); M.birak(O);
        }
    }
    assert.ok(degisen > 100);
});

test(`kusursuz oyuncu ${KUSURSUZ} tohumda 24 bölümün hepsini bitirir; her patlamadan sonra en az 2 farklı çözüm`, () => {
    let salla = 0, patlama = 0, kabaSay = 0;
    for (const b of BOLUMLER) for (let t = 1; t <= KUSURSUZ; t++) {
        const O = cocuk(b, t, 1, (Q, L) => {
            patlama++;
            if (L.some((o) => o.tip === 'sallandi')) salla++;
            if (Q.bitti) return;
            assert.ok(M.cozumler(Q, 2).length >= 2, `${b.no}/${t}: çözüm < 2`);
            for (const y of M.cozumler(Q, 3)) assert.ok(bitisik(Q.N, y) && uyar(Q.hedef, y.map((i) => Q.tahta[i].v)), `${b.no}: çözüm yanlış`);
            if (t <= 4) { saglam(Q); kabaSay++; assert.ok(kaba(Q) >= 1, `${b.no}: kaba kuvvet çözüm bulamadı`); }
        });
        assert.equal(O.bitti, 'gecti', `${b.no}/${t} bitmedi`);
        assert.ok(O.kova >= b.kova);
    }
    console.log(`        ${patlama} patlama, tava ${salla} kez sallandı, ${kabaSay} tahta kaba kuvvetle denetlendi`);
});

test('tava sallama ve elle yerleştirme de çözüm bırakır', () => {
    for (const b of BOLUMLER) for (let t = 1; t <= 6; t++) {
        const O = M.kur(b, t), v = Math.max(...Object.keys(b.tane).map(Number));
        O.tahta.forEach((x) => { x.v = v; });                      // hep aynı tane: çözüm yok ya da çok az
        O.bolum = { ...b, tane: { [v]: 1 } }; O.topAgirlik = 1;
        const D = M.saglamla(O, [0], false);
        if (M.cozumler(O, 2).length < 2) { O.bolum = b; assert.ok(M.yerlestir(O), b.no + ' yerleştirilemedi'); }
        assert.ok(M.cozumler(O, 2).length >= 2, b.no);
        if (D.nereden) assert.deepEqual([...D.nereden].sort((p, q) => p - q), O.tahta.map((_, i) => i), 'karıştırma kimseyi kaybetmez');
    }
});

test(`denge: karalayan robot geçemez, %75 doğru yapan çocuk geçer (${ROBOT} oyun)`, () => {
    const S = [];
    for (const b of BOLUMLER) {
        const oran = (f, n) => { let g = 0, p = 0; for (let t = 1; t <= n; t++) { const O = f(t); if (O.bitti === 'gecti') { g++; p += O.puan - O.yildizPuan; } } return [100 * g / n, g ? p / g : 0]; };
        const K = [2, 3, 7].map((u) => oran((t) => karalayan(b, t, u), ROBOT)[0]), [c, puan] = oran((t) => cocuk(b, t, 0.75), Math.ceil(ROBOT / 2.5)), siz = oran((t) => cocuk(b, t, 0.9), Math.ceil(ROBOT / 5))[0];
        S.push(`${b.no}  karalama ${K.map((v) => v.toFixed(1).padStart(4)).join(' ')}  %75 → ${c.toFixed(0)}  %90 → ${siz.toFixed(0)}  puan ${puan.toFixed(0)}`);
        for (const v of K) assert.ok(v <= (b.bolge === 1 ? 6 : 3), `${b.no}: karalama %${v}\n${S.join('\n')}`);
        assert.ok(c >= 80, `${b.no}: %75 çocuk %${c}`);
        assert.ok(puan >= 100 && puan <= 520, `${b.no}: puan ${puan}`);
    }
    console.log('        ' + S.join('\n        '));
});

test('jeton: hep en kısa zinciri seçen yanlışsız çocuk da her bölümde ortalama 2 jeton alır; karalayana ve kaybedene yıldız puanı yok', () => {
    const J = (b, dogruluk) => { let j = 0, n = 0; for (let t = 1; t <= 60; t++) { const O = M.kur(b, t * 13); O.r2 = M.rastgele(t * 7 + 1); while (!O.bitti) if (O.r2() < dogruluk) uygula(O, M.ipucu(O)); else karala(O, 9, true); if (O.bitti === 'gecti') { assert.equal(O.yildizPuan, M.yildiz(O) * M.YILDIZ_PUAN); n++; j += Math.floor(O.puan / 100); } else assert.equal(O.yildizPuan, 0); } return j / n; };
    const S = BOLUMLER.map((b) => [b.no, J(b, 1), J(b, 0.75)]), ort = (k) => S.reduce((a, s) => a + s[k], 0) / S.length;
    for (const [no, v] of S) assert.ok(v >= 1.95 && v <= 5, `${no}: ${v} jeton`);
    assert.ok(ort(1) >= 2 && ort(1) <= 3 && ort(2) >= 2 && ort(2) <= 3, `ortalama ${ort(1)} / ${ort(2)}`);
    console.log(`        en kısa zincirle ortalama ${ort(1).toFixed(2)} jeton, %75 doğruyla ${ort(2).toFixed(2)}`);
});

test('60 saniye yarışı: kova dolmaz, alev sönmez; karalayan parmak bilen çocuğun yarısını toplayamaz', () => {
    // zaman: her tane 0,25 sn, çocuk her zincirde 3 sn düşünür, yanlış zincir 5 sn götürür (game.js YARIS_CEZA)
    const S = [];
    for (let b = 1; b <= 4; b++) {
        const oyna = (f) => { let p = 0; for (let t = 1; t <= 60; t++) { const O = M.kur(bul(b + '-6'), t, true); O.r2 = M.rastgele(t * 31 + 5); let sn = 60; while (sn > 0) { const y = O.yanlis; f(O); sn -= (O.yanlis - y) * 5 + O.gecen; } assert.equal(O.bitti, ''); assert.equal(O.alev, M.ALEV); p += O.puan; } return p / 60; };
        const cocukP = oyna((O) => { O.gecen = 4; if (O.r2() < 0.75) { const L = M.cozumler(O, 40).sort((x, y) => x.length - y.length); uygula(O, L[Math.min(L.length - 1, RAST(O, 0, 6))]); } else karala(O, 9, true); });
        const kara = [2, 3, 7].map((u) => oyna((O) => { O.gecen = 0.25 * u + 0.3; karala(O, u); }));
        S.push(`bölge ${b}: çocuk ${cocukP.toFixed(0)}, karalama ${kara.map((v) => v.toFixed(0)).join(' ')}`);
        for (const v of kara) assert.ok(v < cocukP / 2, S.join('\n'));
    }
    const O = M.kur(bul('1-6'), 3, true); M.ekle(O, 0); M.bitir(O); assert.deepEqual([O.zincir.length, O.bitti, M.ekle(O, 1).length], [0, 'gecti', 0]);
    console.log('        ' + S.join('\n        '));
});

test('kayıt: eski kayıt bozulmadan okunur, bozuk kayıt baştan başlar, açılma sırası doğru', () => {
    const S = M.kayitOku(JSON.stringify({ plays: 7, chains: 40, tiles: 120, longest: 6, best: { 1: 1200, 2: 300, 3: 0, 4: 90 } }));
    assert.deepEqual([S.plays, S.chains, S.tiles, S.longest, S.best[1], S.best[4], S.bolum], [7, 40, 120, 6, 1200, 90, {}]);
    for (const k of [null, '', '{', '[]', '5', '{"best":null,"bolum":[1]}', '{"bolum":{"9-9":3,"1-1":"x"},"son":"7-7"}']) { const Q = M.kayitOku(k); assert.deepEqual([Q.plays, Q.best[4], Object.keys(Q.bolum).length, Q.son], [0, 0, 0, '']); }
    assert.deepEqual(S.yaris, { 1: 0, 2: 0, 3: 0, 4: 0 }, 'eski bölge rekoru yarış rekoru sayılmaz');
    assert.deepEqual(M.kayitOku('{"yaris":{"1":240,"2":"x","3":-5,"9":7}}').yaris, { 1: 240, 2: 0, 3: 0, 4: 0 });
    assert.deepEqual([1, 2, 3, 4].map((b) => M.acikMi(S, b, 1)), [true, true, true, true]);
    assert.equal(M.acikMi(S, 1, 2), false); assert.equal(M.siradaki(S), '1-1');
    S.bolum = { '1-1': 2 }; S.son = '1-1'; assert.equal(M.acikMi(S, 1, 2), true); assert.equal(M.siradaki(S), '1-2');
    S.bolum = { '2-1': 3 }; S.son = '2-1'; assert.equal(M.siradaki(S), '2-2');
    S.son = '2-2'; assert.equal(M.siradaki(S), '2-2', 'geçilemeyen bölüm yeniden');
    for (const b of BOLUMLER) S.bolum[b.no] = 1; S.son = '4-6'; assert.equal(M.siradaki(S), '4-6');
});

console.log(`${gecen} test geçti`);
