/* Sayılarla Boyama kural testi (tarayıcısız): node tests/sayilarla-boyama-motor.mjs   (ROBOT=500: resim başına 500 robot oyunu, yarım dakika)
   Eski onarımın kuralları burada da sınanır: kâseye hiç dokunmadan kusursuz biter, seçim en büyükten sonra başa sarar, çizgi numara
   bitince durur, tek çizgi iki numarayı döşemez, numaraya bakmadan karalayan kazanmaz. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../js/games/sayilarla-boyama-motor.js');
const N = M.RESIM.length, ROBOT = Number(process.env.ROBOT || 80);
const olan = (L, ad) => L.filter((o) => o.ad === ad);
const yuvalar = (O, n) => O.C.n.map((m, i) => (m === n && !O.konan[i] && M.icinde(O, i) ? i : -1)).filter((i) => i >= 0);
const dokun = (O, i, t = 0, sure = 90) => [...M.bas(O, 1, i, t), ...M.kalk(O, 1, t + sure)];
const cizgi = (O, L, t = 0, p = 1) => { const c = M.bas(O, p, L[0], t); L.slice(1).forEach((i) => c.push(...M.kay(O, p, i))); return [...c, ...M.kalk(O, p, t + 300)]; };
let say = 0; const bolum = (ad, f) => { f(); say++; if (process.env.UZUN) console.log('  ' + ad); };

// ---------------------------------------------------------------- resimler
function lab(h) {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const X = f((0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047), Y = f(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]), Z = f((0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
function ciede(p, q) {
    const [L1, x1, b1] = lab(p), [L2, x2, b2] = lab(q), R = Math.PI / 180, u = (c) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
    const G = 0.5 * (1 - u((Math.hypot(x1, b1) + Math.hypot(x2, b2)) / 2)), a1 = x1 * (1 + G), a2 = x2 * (1 + G), C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
    const h1 = (Math.atan2(b1, a1) / R + 360) % 360, h2 = (Math.atan2(b2, a2) / R + 360) % 360, dh = ((h2 - h1 + 540) % 360) - 180, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * R);
    const L = (L1 + L2) / 2, C = (C1 + C2) / 2, h = Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
    const T = 1 - 0.17 * Math.cos((h - 30) * R) + 0.24 * Math.cos(2 * h * R) + 0.32 * Math.cos((3 * h + 6) * R) - 0.2 * Math.cos((4 * h - 63) * R);
    const SL = 1 + 0.015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), SC = 1 + 0.045 * C, SH = 1 + 0.015 * C * T, RT = -Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * R) * 2 * u(C);
    return Math.sqrt(((L2 - L1) / SL) ** 2 + ((C2 - C1) / SC) ** 2 + (dH / SH) ** 2 + RT * ((C2 - C1) / SC) * (dH / SH));
}
bolum('resim ölçüleri', () => {
    assert.equal(N, 12);
    assert.deepEqual(M.RESIM.slice(0, 6).map((r) => r.isim), ['Kalp', 'Yıldız', 'Elma', 'Balık', 'Çiçek', 'Kelebek'], 'eski altı yıldız doğru resimde durur');
    const BOY = ['7x7', '9x9', '9x9', '10x8', '10x10', '11x10', '11x11', '12x11', '12x11', '12x11', '12x11', '12x11'], ILK = [[1, 3], [1, 3], [1, 3], [1, 5], [1, 5], [1, 5], [6, 10], [6, 10], [6, 10], [3, 7], [6, 10], [4, 8]];
    M.RESIM.forEach((R, k) => {
        const C = M.coz(k + 1);
        assert.ok(R.harita.every((s) => s.length === C.en), R.ad + ': satırlar eşit');
        assert.equal(`${C.en}x${C.boy}`, BOY[k], R.ad);
        assert.deepEqual([C.numara[0], C.numara[C.numara.length - 1]], ILK[k], R.ad + ': numara aralığı');
        assert.ok(C.bolge.length >= 8, `${R.ad}: ${C.bolge.length} bölge`);
        C.bolge.forEach((b) => assert.ok(b.yuva.length <= 12, `${R.ad}: ${b.yuva.length} taşlık bölge`));
        C.numara.forEach((n) => { const s = C.n.filter((x) => x === n).length; assert.ok(s >= 4 && s <= 0.45 * C.tas, `${R.ad}: ${n} numara ${s}/${C.tas}`); });
        R.renk.forEach((x, i) => R.renk.slice(0, i).forEach((y) => assert.ok(ciede(x, y) >= 25, `${R.ad}: ${x} ile ${y} ayrılmıyor (${ciede(x, y).toFixed(1)})`)));
    });
});

// ---------------------------------------------------------------- yuvada yazan
bolum('yazılar: 2000 tohum', () => {
    for (let no = 1; no <= N; no++) {
        const C = M.coz(no), R = C.R, tekrar = new Set();
        for (let s = 1; s <= 2000; s++) {
            const Y = M.yazilar(no, s * 7919);
            assert.equal(Y.length, C.bolge.length);
            Y.forEach((y, i) => {
                const n = C.bolge[i].n;
                assert.equal(M.deger(y, n), n, `${R.ad}: ${y.metin} ≠ ${n}`);
                if (y.tur === 'topla' || y.tur === 'cikar') { for (const q of [y.a, y.b, n]) assert.ok(Number.isInteger(q) && q >= 1 && q <= 10, `${R.ad}: ${y.metin}`); assert.equal(y.metin, y.a + (y.tur === 'topla' ? ' + ' : ' − ') + y.b); }
                if (y.tur === 'nokta') assert.ok(n <= 5); if (y.tur === 'kart') assert.ok(n >= 6 && n <= 10);
            });
            const tur = (t) => Y.filter((y) => y.tur === t).length, yarim = (k) => assert.ok(Math.abs(k - Y.length / 2) <= 1, `${R.ad}: yarısı (${k}/${Y.length})`);
            if (R.yazi === 'rakam') assert.equal(tur('rakam'), Y.length);
            if (R.yazi === 'nokta') yarim(tur('nokta')); if (R.yazi === 'kart') yarim(tur('kart'));
            if (R.yazi === 'topla') assert.equal(tur('topla'), Y.length); if (R.yazi === 'karisik') { yarim(tur('cikar')); assert.equal(tur('cikar') + tur('topla'), Y.length); }
            const og = Y.filter((y) => y.ogret);
            assert.deepEqual(og.map((y) => y.tur), no === 10 ? ['topla', 'topla'] : no === 12 ? ['cikar'] : [], `${R.ad}: öğreten bölgeler`);
            if (no >= 10) tekrar.add(Y.map((y) => y.metin).join());
        }
        if (no >= 10) assert.ok(tekrar.size > 1000, R.ad + ': her oyunda başka işlemler');
        assert.deepEqual(M.yazilar(no, 42), M.yazilar(no, 42));
    }
    // öğreten bölge ilk seçilen numaradadır: çocuk işlemi önce noktalarıyla görür
    for (const no of [10, 12]) { const O = M.ac(no, null, 5); O.yazi.forEach((y, i) => { if (y.ogret) assert.equal(O.C.bolge[i].n, O.secili); }); }
});

// ---------------------------------------------------------------- döşeme kuralları
for (const [sut, sat] of [[1, 1], [2, 2]]) bolum(`kâseye dokunmadan kusursuz biter (${sut}x${sat} parça)`, () => {
    for (let no = 1; no <= N; no++) {
        const O = M.ac(no, null, no), sira = [O.secili]; M.bol(O, sut, sat); let son = [], tas = 0, bolge = 0, t = 0;
        while (M.kalan(O)) { son = dokun(O, yuvalar(O, O.secili)[0], t += 200); tas += olan(son, 'tas').length; bolge += olan(son, 'bolge').length; if (O.secili !== sira[sira.length - 1]) sira.push(O.secili); }
        assert.deepEqual(olan(son, 'resim'), [{ ad: 'resim', yildiz: 3 }]);
        assert.equal(tas, O.C.tas); assert.equal(O.yanlis, 0); assert.ok(bolge >= O.C.bolge.length);
        if (sut === 1) assert.deepEqual(sira, O.C.numara, 'numaralar küçükten büyüğe geldi');
    }
});
bolum('seçim başa sarar, biten numara seçilmez', () => {
    const O = M.ac(4, null, 1), bitir = (n) => { assert.ok(M.sec(O, n)); yuvalar(O, n).forEach((i) => dokun(O, i)); };
    bitir(5); assert.equal(O.secili, 1, '5 bitti → başa');
    bitir(1); assert.equal(O.secili, 2); assert.equal(M.sec(O, 5), false); assert.equal(M.sec(O, 9), false); assert.equal(O.secili, 2);
    bitir(3); assert.equal(O.secili, 4, '3 bitti → 4'); bitir(4); assert.equal(O.secili, 2, '4\'ten sonra 5 dolu → başa, 2'); assert.equal(O.yanlis, 0);
});
bolum('çizgi yalnız kendi bölgesini döşer, numara bitince durur', () => {
    for (let no = 1; no <= N; no++) {
        const O = M.ac(no, null, 3), ilk = O.C.bolge.filter((b) => b.n === O.secili)[0];
        const L = cizgi(O, [...ilk.yuva, ...O.C.n.map((_, i) => i).filter((i) => O.C.n[i] && !ilk.yuva.includes(i))]);
        assert.equal(olan(L, 'tas').length, ilk.yuva.length, `${no}. resim: yalnız bir bölge`); assert.equal(olan(L, 'yanlis').length, 0, 'dolan bölgeden taşan parmak yanlış saydırmaz');
        O.C.bolge.filter((b) => b.n === O.C.numara[0] && b !== ilk).forEach((b) => cizgi(O, b.yuva));
        assert.equal(O.secili, O.C.numara[1]); assert.ok(O.C.n.every((n, i) => !!O.konan[i] === (n === O.C.numara[0])));
        const iki = O.C.bolge.find((b) => b.n === O.secili && b.yuva.length > 1);
        cizgi(O, iki.yuva); assert.ok(iki.yuva.every((i) => O.konan[i]), 'yeni numaradan başlayan çizgi döşer');
    }
});
bolum('taşma: iki yuva bağışlanır, üçüncüde çizgi durur ve bir yanlış', () => {
    const O = M.ac(8, null, 1), b = O.C.bolge.find((x) => x.n === 6), dis = O.C.n.map((n, i) => (n && n !== 6 ? i : -1)).filter((i) => i >= 0);
    let L = cizgi(O, [b.yuva[0], dis[0], b.yuva[1], dis[0], dis[1], dis[1], b.yuva[2]]);
    assert.equal(olan(L, 'tas').length, 3); assert.equal(O.yanlis, 0);
    M.bas(O, 1, b.yuva[3], 0); assert.deepEqual(M.kay(O, 1, dis[2], false), [], 'kenarına değmek taşma değil');
    L = [...M.kay(O, 1, dis[0]), ...M.kay(O, 1, dis[1]), ...M.kay(O, 1, dis[2]), ...M.kay(O, 1, b.yuva[4]), ...M.kalk(O, 1, 200)];
    assert.equal(olan(L, 'yanlis').length, 1); assert.equal(O.yanlis, 1); assert.ok(!O.konan[b.yuva[4]], 'çizgi durdu');
    // döşenmiş taştan süren çizgi
    L = cizgi(O, [b.yuva[0], b.yuva[1], b.yuva[2], b.yuva[3], b.yuva[4]]); assert.ok(O.konan[b.yuva[4]]);
    // krem taştan başlayan çizgi ilk doğru bölgeyi alır
    const O2 = M.ac(1, null, 1), k = O2.C.bolge[0]; L = cizgi(O2, [0, ...k.yuva]); assert.equal(olan(L, 'tas').length, k.yuva.length);
});
bolum('kâse değişince süren çizgi biter: öteki elin seçimi yanlış saydırmaz', () => {
    const O = M.ac(1, null, 1), bir = O.C.bolge.find((b) => b.n === 1 && b.yuva.length >= 4), iki = O.C.bolge.filter((b) => b.n === 2).flatMap((b) => b.yuva);
    M.bas(O, 1, bir.yuva[0], 0); assert.equal(M.sec(O, 2), true);
    bir.yuva.slice(1).concat(iki).forEach((i) => assert.deepEqual(M.kay(O, 1, i), []));
    assert.equal(O.yanlis, 0); assert.equal(O.konan.filter(Boolean).length, 1);
});

bolum('oklar: görünen her yuvaya her yuvadan varılır (bütün resimler, bütün parçalar)', () => {
    M.RESIM.forEach((R) => [[1, 1], [2, 2], [1, 2]].forEach(([sut, sat]) => {
        const O = M.ac(R.no, null, 5); M.bol(O, sut, sat);
        O.parca.forEach((_, p) => {
            O.p = p; const L = M.gorunen(O), gelen = new Map(L.map((k) => [k.i, []])), YON = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            L.forEach((k) => YON.forEach((d) => { const g = M.yakin(L, k, d); if (g) gelen.get(g.i).push(k.i); }));
            const dolas = (kom) => { const gor = new Set([L[0].i]), s = [L[0].i]; while (s.length) kom(s.pop()).forEach((i) => { if (!gor.has(i)) { gor.add(i); s.push(i); } }); return gor.size; };
            const kom = new Map(L.map((k) => [k.i, YON.map((d) => M.yakin(L, k, d)).filter(Boolean).map((g) => g.i)]));
            assert.equal(dolas((i) => kom.get(i)), L.length, `${R.ad} ${sut}x${sat} parça ${p}: ileri`); assert.equal(dolas((i) => gelen.get(i)), L.length, `${R.ad} ${sut}x${sat} parça ${p}: geri`);
        });
    }));
});

bolum('yanlış: taş konmaz, kısa basışta bir kez, art arda ikincide yardım', () => {
    const O = M.ac(1, null, 1), iki = yuvalar(O, 2), bir = yuvalar(O, 1);
    assert.deepEqual(M.bas(O, 1, iki[0], 0), [], 'basınca değil');
    const L = M.kalk(O, 1, 100); assert.equal(L.length, 1); assert.deepEqual([L[0].ad, L[0].n, L[0].elde, L[0].ikinci], ['yanlis', 2, 1, false]);
    assert.ok(!O.konan[iki[0]]); assert.equal(O.secili, 1, 'kâseyi çocuk seçer');
    assert.equal(dokun(O, iki[1])[0].ikinci, true); assert.equal(O.yanlis, 2);
    dokun(O, bir[0]); assert.equal(dokun(O, iki[1])[0].ikinci, false, 'doğru taş sayacı sıfırlar');
    // yanlış yuvadan başlayan çizgi döşemez
    const once = O.konan.filter(Boolean).length; cizgi(O, [iki[0], ...yuvalar(O, 1)]); assert.equal(O.konan.filter(Boolean).length, once);
    // ilk uzun basışlar yıldızdan düşmez ama karşılıksız kalmaz; kesilen dokunuş, krem taş, dolu yuva: yanlış yazmaz
    const y = O.yanlis; M.bas(O, 1, iki[0], 0); const U = M.kalk(O, 1, 900); assert.deepEqual([U.length, U[0].ad, U[0].n, U[0].bagis, O.yanlis], [1, 'yanlis', 2, true, y], 'uzun basana da söylenir');
    M.bas(O, 1, iki[0], 0); yuvalar(O, 1).slice(0, 3).forEach((i) => M.kay(O, 1, i, true, 500)); assert.equal(olan(M.kalk(O, 1, 1000), 'yanlis').length, 1, 'yanlış komşudan başlayan yavaş çizgi sessiz kalmaz'); assert.equal(O.yanlis, y); M.bas(O, 1, iki[0], 0); assert.deepEqual(M.kalk(O, 1, 50, true), []);
    dokun(O, 0); dokun(O, -1); M.sec(O, 2); dokun(O, bir[0]); assert.equal(O.yanlis, y);
});
bolum('uzun basışın bağışı resim başına iki kezdir; vuran ve avucunu dayayan çocuk bundan harcamaz', () => {
    const O = M.ac(2, null, 1), iki = yuvalar(O, 2), bir = yuvalar(O, 1), uzun = (i, t = 0) => dokun(O, i, t, 900);
    O.isinma = true; for (let k = 0; k < 6; k++) assert.equal(uzun(iki[k])[0].bagis, true, 'vururken basılı tutan'); assert.equal(O.uzun, 0); dokun(O, bir[0]);
    for (let k = 0; k < 6; k++) { M.bas(O, 2, iki[0], 0); M.bas(O, 1, bir[k + 1], 100); assert.deepEqual(M.kalk(O, 2, 5000), [], 'dayanan avuç sessizdir'); M.kalk(O, 1, 5100); }
    assert.deepEqual([O.uzun, O.yanlis], [0, 0]);
    assert.deepEqual([0, 1, 2, 3].map((k) => { const L = uzun(iki[k]); return [L.length, L[0].bagis, O.yanlis]; }), [[1, true, 0], [1, true, 0], [1, false, 1], [1, false, 2]], 'her seferinde söylenir, üçüncüden sonra yazılır');
    const O2 = M.ac(2, M.kayitCoz(JSON.stringify({ r: { yildiz: M.kayit(O) } })).r.yildiz, 1); assert.deepEqual([O2.uzun, O2.yanlis], [2, 2]); assert.equal(dokun(O2, iki[4], 0, 900)[0].bagis, false, 'çıkıp dönmek bağışı yenilemez');
    const eski = M.kayit(O); delete eski.u; assert.equal(M.ac(2, M.kayitCoz(JSON.stringify({ r: { yildiz: eski } })).r.yildiz, 1).uzun, 0, 'bağışı yazmayan kayıt da okunur');
});
bolum('iki parmak birbirini bozmaz', () => {
    const O = M.ac(1, null, 1), [a, b] = O.C.bolge.filter((x) => x.n === 1), iki = yuvalar(O, 2);
    M.bas(O, 1, a.yuva[0], 0); M.bas(O, 2, b.yuva[0], 10); M.bas(O, 3, iki[0], 20);
    M.kay(O, 1, a.yuva[1]); M.kalk(O, 2, 60); M.kay(O, 1, a.yuva[2]); assert.ok(a.yuva.slice(0, 3).every((i) => O.konan[i]), 'ötekinin kalkması çizgiyi kesmez');
    assert.deepEqual(M.kalk(O, 3, 1500), [], 'dayanan avuç'); M.kay(O, 1, a.yuva[3]); assert.ok(O.konan[a.yuva[3]]); assert.equal(O.yanlis, 0);
    assert.deepEqual(M.kay(O, 9, a.yuva[4]), [], 'basmadan gezen fare döşemez');
});
bolum('öteki parmak çizerken değen avuç yanlış yazılmaz; yalnız duran parmak bunu sağlamaz', () => {
    const yeni = () => { const O = M.ac(1, null, 1); return [O, O.C.bolge.filter((x) => x.n === 1).sort((a, b) => b.yuva.length - a.yuva.length)[0].yuva, yuvalar(O, 2)[0], yuvalar(O, 3)[0]]; };
    let [O, a, iki, uc] = yeni(); M.bas(O, 1, a[0], 0); M.kay(O, 1, a[1], true, 200); M.bas(O, 2, iki, 300); assert.deepEqual(M.kalk(O, 2, 600), [], 'çizgi sürerken kısa değme'); assert.equal(O.yanlis, 0);
    M.bas(O, 2, uc, 3000); assert.equal(M.kalk(O, 2, 3200).length, 1, 'birinci parmak üç saniyedir duruyor: öteki elin yanlışı yazılır'); assert.equal(O.yanlis, 1);
    [O, a, iki, uc] = yeni(); M.bas(O, 2, iki, 0); M.bas(O, 1, a[0], 100); M.kay(O, 1, a[1], true, 200); assert.deepEqual(M.kalk(O, 2, 400), [], 'önce avuç değdi, sonra çizgi başladı');
    [O, a, iki, uc] = yeni(); M.bas(O, 1, a[0], 0); for (let k = 1; k < a.length; k++) M.kay(O, 1, a[k], true, 100 * k); M.bas(O, 2, uc, 100 * a.length); assert.deepEqual(M.kalk(O, 2, 100 * a.length + 200), [], 'bölge yeni dolduysa da'); assert.equal(O.yanlis, 0);
    [O, a, iki, uc] = yeni(); M.bas(O, 1, a[0], 0); for (let k = 0; k < 20; k++) M.kay(O, 1, a[0], true, 100 * k); M.bas(O, 2, uc, 2000); M.kalk(O, 2, 2100); assert.equal(O.yanlis, 1, 'yerinde titreyen parmak çizmiyor');
});
bolum('ısınma: vurmakta olan parmağın altına açılan resimde ilk taşa kadar yanlış yazılmaz', () => {
    const O = M.ac(2, null, 1), iki = yuvalar(O, 2); assert.equal(O.isinma, false, 'olağan açılışta yok'); O.isinma = true;
    const L = dokun(O, iki[0]); assert.equal(L[0].bagis, true); dokun(O, iki[1]); assert.equal(O.yanlis, 0);
    dokun(O, yuvalar(O, 1)[0]); dokun(O, iki[0]); assert.equal(O.yanlis, 1, 'ilk taştan sonra yazılır');
});
bolum('öğreten bölge: yanlışı yıldızdan düşmez', () => {
    for (const no of [10, 12]) {
        const O = M.ac(no, null, 9), i = O.yazi.findIndex((y) => y.ogret); M.sec(O, O.C.numara[1]);
        const L = dokun(O, O.C.bolge[i].yuva[0]); assert.equal(L[0].bagis, true); assert.equal(O.yanlis, 0);
        const j = O.yazi.findIndex((y, k) => !y.ogret && O.C.bolge[k].n !== O.secili); dokun(O, O.C.bolge[j].yuva[0]); assert.equal(O.yanlis, 1);
    }
});
bolum('parça: biten parçadan sonrakine geçer, ekran dönünce taşlar durur', () => {
    const O = M.ac(12, null, 4); M.bol(O, 2, 2); assert.equal(O.parca.length, 4); let gecis = 0;
    for (let k = 0; k < 60; k++) { const L = dokun(O, yuvalar(O, O.secili)[0]); gecis += olan(L, 'parca').length; }
    assert.ok(gecis >= 1); const konan = O.konan.slice(); M.bol(O, 1, 2); assert.deepEqual(O.konan, konan); assert.ok(M.bos(O, O.secili) > 0); M.bol(O, 1, 1); assert.ok(M.bos(O, O.secili) > 0);
    // görünmeyen yuvaya basılamaz
    M.bol(O, 2, 2); const dis = O.C.n.findIndex((n, i) => n && !M.icinde(O, i)); assert.deepEqual(dokun(O, dis), []);
});
bolum('yıldız sınırı taş sayısından gelir', () => {
    assert.deepEqual(M.sinir(34), [2, 5]); assert.deepEqual(M.sinir(108), [5, 16]);
    const O = M.ac(1, null, 1); assert.deepEqual([0, 2, 3, 5, 6, 40].map((y) => { O.yanlis = y; return M.yildiz(O); }), [3, 3, 2, 2, 1, 1]);
});

// ---------------------------------------------------------------- kayıt
bolum('kayıt: yarım resim aynen döner, bozuk kayıt oyunu düşürmez', () => {
    for (let no = 1; no <= N; no++) {
        const O = M.ac(no, null, 1234 + no); for (let k = 0; k < 10; k++) dokun(O, yuvalar(O, O.secili)[0]); O.yanlis = 3;
        const ad = M.RESIM[no - 1].ad, K = M.kayitCoz(JSON.stringify({ v: 1, r: { [ad]: M.kayit(O) }, b: ['kalp', 'yok'], son: ad, p: 0 }));
        const O2 = M.ac(no, K.r[ad], 77); assert.deepEqual(O2.konan, O.konan); assert.equal(O2.yanlis, 3); assert.deepEqual(O2.yazi, O.yazi); assert.equal(O2.secili, O.secili);
        assert.deepEqual(K.b, ['kalp']); assert.equal(M.acilis(K, [1], 1, false), no); assert.equal(M.acilis(K, [1], 3, false), 3); assert.equal(M.acilis(K, [1], 1, true), 1);
    }
    const bos = { v: 1, r: {}, b: [], son: '', p: 0 };
    for (const k of [null, '', '{', '5', '[]', '{"r":5,"b":7}', '{"r":{"kalp":{"t":"zz"}}}', '{"r":{"kalp":{"t":5}},"son":"kalp"}', '{"r":{"kalp":{"t":"0000000000000","y":-3}}}']) assert.deepEqual(M.kayitCoz(k), bos, String(k));
    const dolu = M.tasYaz(M.coz(1).n.map(() => 1)); assert.deepEqual(M.kayitCoz(JSON.stringify({ r: { kalp: { t: dolu, y: 0, s: 1 } } })).r, {}, 'dolu resim yarım sayılmaz');
    assert.equal(M.acilis(bos, [], 1, false), 1, 'ilk kez: Kalp'); assert.equal(M.acilis(bos, [1], 1, false), 0, 'yarım yok: avlu'); assert.equal(M.acilis(bos, [], 1, true), 1);
    assert.deepEqual(M.bitmis(bos, (n) => (n === 2 || n === 5 ? 1 : 0)), [2, 5], 'eski yıldız avluda dolu görünür');
    // avluda parlayan yer: az önce bırakılan bitmemiş resim atlanmaz
    const yar = M.kayitCoz(JSON.stringify({ r: { elma: M.kayit(Object.assign(M.ac(3, null, 1), { konan: M.coz(3).n.map((n, i) => (n && i < 20 ? 1 : 0)) })) }, son: 'elma' })); assert.equal(yar.son, 'elma');
    assert.deepEqual([M.isaretli(bos, [], 0), M.isaretli(bos, [], 1), M.isaretli(bos, [1], 2), M.isaretli(bos, [1], 1), M.isaretli(bos, [1, 2, 3], 0), M.isaretli(yar, [1], 0), M.isaretli(yar, [1], 1), M.isaretli(yar, [1], 7), M.isaretli(bos, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 5)], [1, 1, 2, 2, 4, 3, 3, 7, 0]);
    assert.equal(M.sonraki([1], 1), 2); assert.equal(M.sonraki([1, 12], 12), 2); assert.equal(M.sonraki([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 4), 0);
});

// ---------------------------------------------------------------- sözler
bolum('sözler: ekler doğru, en çok altı sözcük', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(M.eki), ['1’leri', '2’leri', '3’leri', '4’leri', '5’leri', '6’ları', '7’leri', '8’leri', '9’ları', '10’ları']);
    const H = []; for (let n = 1; n <= 10; n++) H.push(M.soz.dose(n), M.soz.simdi(n), M.soz.bitti(n), M.soz.yanlis({ tur: 'rakam' }, n, 3));
    H.push(M.soz.avlu(), M.soz.hepsi(), M.soz.parca(), ...Object.values(M.soz.yeni)); for (let no = 1; no <= N; no++) H.push(M.soz.resim(no));
    H.forEach((s) => { assert.ok(s.yaz.split(' ').length <= 6, s.yaz); assert.ok(!/undefined|\d/.test(s.oku), s.oku); });
    assert.equal(M.soz.yanlis({ tur: 'topla', a: 2, b: 2, metin: '2 + 2' }, 4, 3).yaz, '2 + 2 = 4. Elindeki 3.'); assert.equal(M.soz.yanlis({ tur: 'cikar', a: 7, b: 3, metin: '7 − 3' }, 4, 5).oku, 'yedi eksi üç, dört. Elindeki beş.');
});

// ---------------------------------------------------------------- yerleşim: [ekran], sahne (üst çubuk ve kenar boşluğu çıkmış)
const SAHNE = { '1366x768': [1334, 676], '1366x625': [1334, 533], '1920x945': [1888, 853], '2560x1300': [2528, 1208], '768x1024': [768, 968], '1024x768': [992, 676], '390x780': [390, 724], '390x664': [390, 608], '375x553': [375, 497], '360x640': [360, 584], '360x540': [360, 484], '320x568': [320, 512], '320x490': [320, 434], '320x454': [320, 398], '844x390': [844, 344], '780x314': [780, 268], '667x375': [667, 329], '568x274': [568, 228] };
const kesisir = (a, b, pay = 0.5) => a.x + a.w > b.x + pay && b.x + b.w > a.x + pay && a.y + a.h > b.y + pay && b.y + b.h > a.y + pay;
bolum('yerleşim: her boyda pano, kâseler, avlu düğmesi görünür ve binmez', () => {
    const EN_AZ = { '1366x625': 47, '1366x768': 47, '390x664': 47, '390x780': 47, '844x390': 48 };
    for (const [ad, [E, Y]] of Object.entries(SAHNE)) for (let no = 1; no <= N; no++) {
        const q = M.yerlesim(no, E, Y), C = M.coz(no), yer = `${ad} ${C.R.ad}`, K = { pano: q.pano, dugme: q.dugme, balon: q.balon, sarmal: q.sarmal, ...(q.mini ? { mini: q.mini } : {}) };
        q.kase.forEach((k, i) => { K['kase' + i] = k; });
        for (const [a, k] of Object.entries(K)) assert.ok(k.x >= -0.5 && k.y >= -0.5 && k.x + k.w <= E + 0.5 && k.y + k.h <= Y + 0.5, `${yer}: ${a} ekran dışında ${JSON.stringify(k)}`);
        const L = Object.entries(K); L.forEach(([a, k], i) => L.slice(0, i).forEach(([b, m]) => assert.ok(!kesisir(k, m), `${yer}: ${a} ile ${b} biniyor ${JSON.stringify([k, m])}`)));
        assert.ok(q.tas >= (EN_AZ[ad] || 44) - 0.01 && q.tas <= 84, `${yer}: taş ${q.tas.toFixed(1)}`); assert.ok(q.kb >= 56, `${yer}: kâse ${q.kb}`); assert.ok(q.dugme.w >= 44 && q.dugme.h >= 44);
        if (['1366x768', '1366x625', '1920x945', '2560x1300'].includes(ad)) { assert.equal(q.sut * q.sat, 1, yer + ': tek parça'); assert.ok(q.pano.h >= 0.85 * Y || q.tas >= 83.9, `${yer}: pano ${(q.pano.h / Y).toFixed(2)}`); }
        if (ad === '390x664') assert.ok(q.sut * q.sat <= 4); if (ad === '844x390') assert.ok(q.sut * q.sat <= 2, `${yer}: ${q.sut}x${q.sat}`);
        const O = M.ac(no, null, 1); M.bol(O, q.sut, q.sat); O.parca.forEach((p) => assert.ok(p.s1 - p.s0 <= Math.round((q.pano.h - 2 * q.cer) / q.tas) && p.k1 - p.k0 <= Math.round((q.pano.w - 2 * q.cer) / q.tas), yer + ': parça panoya sığar'));
    }
    for (const [ad, [E, Y]] of Object.entries(SAHNE)) { const A = M.avlu(E, Y); assert.equal(A.yer.length, 12); assert.ok(A.b >= 44, `${ad}: avlu yeri ${A.b}`); A.yer.forEach((k, i) => { assert.ok(k.x >= 0 && k.y >= 0 && k.x + k.w <= E && k.y + k.h <= Y + 0.5, ad); A.yer.slice(0, i).forEach((m) => assert.ok(!kesisir(k, m), `${ad}: yerler biniyor`)); }); }
});

// ---------------------------------------------------------------- robotlar: numaraya bakmayan kazanmaz, hiçbiri takılmaz
const rnd = M.tohumlu(20261225), sayi = (n) => Math.floor(rnd() * n);
const gez = (O, adim) => { let i = sayi(O.C.n.length); const L = [i]; for (let k = 0; k < adim; k++) { const s = Math.floor(i / O.C.en), q = i % O.C.en, a = [[0, 1], [0, -1], [1, 0], [-1, 0]][sayi(4)], s2 = s + a[0], q2 = q + a[1]; if (s2 >= 0 && s2 < O.C.boy && q2 >= 0 && q2 < O.C.en) { i = s2 * O.C.en + q2; L.push(i); } } return L; };
const ROBOTLAR = {
    dokunan(O, t) { if (rnd() < 0.15) M.sec(O, O.C.numara[sayi(O.C.numara.length)]); dokun(O, sayi(O.C.n.length), t); },
    karalayan(O, t, D) {                                              // satır satır, bir o yana bir bu yana; arada kâse değiştirir
        const s = D.s = ((D.s ?? -1) + 1) % O.C.boy; if (!s) M.sec(O, O.C.numara[sayi(O.C.numara.length)]);
        const bas = sayi(O.C.en), ters = rnd() < 0.5, L = Array.from({ length: O.C.en - bas }, (_, k) => s * O.C.en + (ters ? O.C.en - 1 - bas - k : bas + k)); cizgi(O, L, t);
    },
    gezinen(O, t) {                                                   // parmağını kaldırmadan dolaşır
        if (rnd() < 0.3) M.sec(O, O.C.numara[sayi(O.C.numara.length)]);
        cizgi(O, gez(O, 12), t);
    },
    ikiEl(O, t) {                                                     // iki elle birden karalar: avuç bağışı bunu kazandırmaz
        if (rnd() < 0.2) M.sec(O, O.C.numara[sayi(O.C.numara.length)]);
        const A = gez(O, sayi(6)), B = gez(O, sayi(6)); M.bas(O, 1, A[0], t); M.bas(O, 2, B[0], t + 20);
        for (let k = 1; k < 7; k++) { if (A[k] >= 0) M.kay(O, 1, A[k], true, t + 60 * k); if (B[k] >= 0) M.kay(O, 2, B[k], true, t + 60 * k + 20); }
        M.kalk(O, 1, t + 420); M.kalk(O, 2, t + 440);
    },
};
bolum('robotlar', () => {
    const T = {};
    for (const [ad, adim] of Object.entries(ROBOTLAR)) {
        T[ad] = { 1: 0, 2: 0, 3: 0 };
        for (let no = 1; no <= N; no++) for (let k = 0; k < ROBOT; k++) {
            const O = M.ac(no, null, sayi(1e9)), D = {}; if (k % 2) { const q = M.yerlesim(no, ...SAHNE[k % 4 === 1 ? '390x664' : '320x568']); M.bol(O, q.sut, q.sat); } let t = 0, n = 0;
            while (M.kalan(O)) { adim(O, t += 200, D); assert.ok(++n < 60000, `${ad}: ${no}. resim takıldı`); }
            T[ad][M.yildiz(O)]++;
        }
        assert.equal(T[ad][3], 0, `${ad} robot üç yıldız aldı: ${JSON.stringify(T[ad])}`);
    }
    // Yazıyı hiç okumayıp yanlışta sallanan kâseyi seçen: uzun basmak ona yol açmaz (bağış sınırsızken bütün oyunlarda üç yıldız alıyordu)
    for (const [ad, sure, enCok] of [['kısa', 120, 0.08], ['uzun', 900, 0.3]]) {
        let uc = 0;
        for (let no = 1; no <= N; no++) for (let k = 0; k < ROBOT; k++) {
            const O = M.ac(no, null, sayi(1e9)); let t = 0;
            while (M.kalan(O)) { const B = O.C.n.map((n, i) => (n && !O.konan[i] ? i : -1)).filter((i) => i >= 0), i = B[sayi(B.length)], y = olan(dokun(O, i, t += 3000, sure), 'yanlis')[0]; if (y) M.sec(O, y.n); cizgi(O, O.C.bolge[O.C.b[i]].yuva, t + 1500); }
            if (M.yildiz(O) === 3) uc++;
        }
        assert.ok(uc / (N * ROBOT) <= enCok, `sallanan kâseyi seçen, hep ${ad} basan: üç yıldız %${(uc / (N * ROBOT) * 100).toFixed(1)}`); T['okumayan ' + ad] = uc;
    }
    // Eski kusur: her kâseyle bütün kâğıdın üstünden bir kez geçmek altı resmi de bitiriyordu
    for (let no = 1; no <= N; no++) { const O = M.ac(no, null, no); O.C.numara.forEach((n) => { M.sec(O, n); cizgi(O, O.C.n.map((_, i) => i)); }); assert.ok(M.kalan(O) > O.C.tas * 0.4, `${no}. resim bir geçişte bitmez`); }
    console.log(`Tamam: ${say + 1} bölüm; ${ROBOT}x${N} oyun, yıldızlar ${JSON.stringify(T)}`);
});
