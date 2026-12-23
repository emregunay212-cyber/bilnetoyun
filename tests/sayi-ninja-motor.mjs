/* Sayı Ninja motor testi (tarayıcısız): node tests/sayi-ninja-motor.mjs
   Kural doğruluğu bağımsız yazılmış ölçütlerle, denge ise robot oyuncularla ölçülür. */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const M = require('../games/sayi-ninja/js/motor.js'), T = require('../games/sayi-ninja/js/bolumler.js');

let gecen = 0;
const test = (ad, f) => { try { f(); gecen++; console.log('  ok  ' + ad); } catch (e) { console.error('  HATA  ' + ad + '\n' + e.message); process.exitCode = 1; } };
const tohum = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Sahne kutuları: oyundaki yerleşimle aynı oranlar (ust: göstergelerin altı, alt: zemin)
const EKRAN = { pc: [1334, 676], dar: [1248, 628], tel: [390, 724], kucuk: [360, 584], mini: [320, 512], yatay: [844, 344], yatayK: [640, 314], yatayMini: [568, 274] };   // iframe'in gerçek iç ölçüleri (css/sayi-ninja.css)
// js/cizim.js yerlesim() ile aynı hesap
const alan = ([w, h]) => {
    const k = Math.min(w, h), yatik = h <= 430, yer = Math.round(h * (yatik ? 0.92 : 0.90)), zk = Math.max(1.3, Math.min(2.45, k / 285)), durak = yer - 24 * zk;
    return { w, h, ust: yatik ? 60 : 124, alt: yer - (yatik ? 26 : 0.55 * 34 * zk), r: Math.max(yatik ? 30 : 34, Math.min(58, k * 0.085)), engel: { x: w / 2 - 5 * zk, w: 27 * zk, ust: durak - 58 * zk } };
};

/* ── Bağımsız ölçüt: motorun test()'ini kullanmaz ── */
const bolenSay = (n) => { let s = 0; for (let i = 1; i <= n; i++) if (n % i === 0) s++; return s; };
function gercek(kimlik, yazi) {
    const [t, a] = kimlik.split(':');
    let n;
    if (yazi.includes(' ')) { const [x, i, y] = yazi.split(' '); n = i === '+' ? +x + +y : i === '×' ? x * y : x - y; } else if (!yazi.includes('/')) n = +yazi;
    if (t[0] === 'k' && a && a.includes('/')) {
        const [p, q] = yazi.split('/').map(Number), [c, d] = a.split('/').map(Number), sol = p * d, sag = c * q;
        return t === 'kbuyuk' ? sol > sag : t === 'kkucuk' ? sol < sag : sol === sag;
    }
    switch (t) {
    case 'cift': return n % 2 === 0;
    case 'tek': return n % 2 !== 0;
    case 'buyuk': return n > +a;
    case 'kucuk': return n < +a;
    case 'kat': return n % +a === 0;
    case 'sonuc': return n === +a;
    case 'kare': return [1, 4, 9, 16, 25, 36, 49, 64, 81, 100].includes(n);
    case 'asal': return bolenSay(n) === 2;
    case 'bilesik': return bolenSay(n) > 2;
    default: throw new Error(kimlik);
    }
}

/* ── Oynatıcı: karar(O, dt) her karede çağrılır ── */
function oyna(b, ekran, R, karar, denetle, kalma) {
    const O = M.kur(b, alan(EKRAN[ekran]), R, kalma), dt = 1 / 60;
    let n = 0;
    while (O.faz !== 'bitti') {
        M.adim(O, dt);
        if (denetle) denetle(O);
        karar(O, dt);
        O.olaylar.length = 0;
        if (++n > 60 * 240) throw new Error('bölüm bitmiyor: ' + b.no);
    }
    return { O, sure: n / 60 };
}
// Yalnız dalgalara bakılan testler: kimse dokunmaz, palamut dolu tutulur ki 8 dalganın hepsi gelsin
const seyret = (O) => { O.hak = M.HAK; };
// Okuyup karar veren çocuk: isabet olasılığıyla doğru değerlendirir, fener başına ~0,45 sn harcar
function cocuk(R, isabet, hiz = 0.45) {
    let bekle = 0; const gordu = new Map();
    return (O, dt) => {
        bekle -= dt;
        if (bekle > 0 || O.faz !== 'dalga') return;
        const f = O.fenerler.filter((x) => M.dokunulur(O, x) && x.t > x.ac + 0.35 && !gordu.has(x.id)).sort((a, b) => b.t / b.T - a.t / a.T)[0];
        if (!f) return;
        gordu.set(f.id, 1); bekle = hiz;
        if ((R() < isabet) === f.dogru) { M.dokun(O, f.x, f.y); M.birak(O); }
    };
}
// Yavaş düşünen çocuk (denetçinin robotu): feneri görür, karar verene kadar başka fenere bakmaz, SONRA dokunur
function dusunen(R, isabet, karar, tepki = 0.35) {
    let is = null, t = 0; const gordu = new Set();
    return (O, dt) => {
        if (O.faz !== 'dalga') { is = null; return; }
        if (is) {
            t -= dt;
            if (is.durum !== 'ucus') { is = null; return; }
            if (t <= 0) { const f = is; is = null; if ((R() < isabet) === f.dogru) { M.dokun(O, f.x, f.y); M.birak(O); } }
            return;
        }
        const f = O.fenerler.filter((x) => M.dokunulur(O, x) && x.t > x.ac + tepki && !gordu.has(x.id)).sort((a, b) => b.t / b.T - a.t / a.T)[0];
        if (f) { gordu.add(f.id); is = f; t = karar; }
    };
}
// Bakmadan karalayan: parmağını hiç kaldırmadan ya da kısa aralarla ekranı tarar
function karala(R, hiz, birakma) {
    let t = 0, x = 0, y = 0, acik = false, a = R() * 6;
    return (O, dt) => {
        const A = O.alan;
        t += dt; a += dt * hiz;
        x = A.w * (0.5 + 0.46 * Math.sin(a * 1.7)); y = A.ust + (A.alt - A.ust) * (0.5 + 0.48 * Math.sin(a * 2.63 + 1));
        if (!acik) { M.dokun(O, x, y); acik = true; } else M.kaydir(O, x, y);
        if (t > birakma) { M.birak(O); acik = false; t = 0; }
    };
}

console.log('Kurallar');
const KIMLIK = [...new Set(T.BOLUMLER.flatMap((b) => b.kurallar))];
test('25 bölüm × 2000 fener: motorun yargısı bağımsız ölçütle aynı', () => {
    let n = 0;
    for (const [i, b] of T.BOLUMLER.entries()) {
        const R = tohum(100 + i);
        for (let k = 0; k < 2000; k++) {
            const K = M.kural(b.kurallar[k % b.kurallar.length]), dogru = R() < 0.5, f = M.uret(K, dogru, R, []);
            assert.equal(K.test(f), gercek(K.kimlik, f.yazi), `${b.no} ${K.kimlik} ${f.yazi}`);
            assert.equal(dogru, gercek(K.kimlik, f.yazi), `${b.no} üretilen: ${f.yazi}`);
            n++;
        }
    }
    assert.equal(n, 50000);
});
test('Kural kartındaki örnekler doğru: ilk küme yanar, ikincisi yanmaz', () => {
    for (const k of KIMLIK) { const K = M.kural(k); for (const f of K.ornek[0]) assert.ok(gercek(k, f.yazi), k + ' ' + f.yazi); for (const f of K.ornek[1]) assert.ok(!gercek(k, f.yazi), k + ' ' + f.yazi); }
});
test('Her yanlış için kısa ve doğru bir neden var', () => {
    for (const k of KIMLIK) {
        const K = M.kural(k);
        assert.ok(K.dogru.length >= 4 && K.yanlis.length >= 6, k + ' havuz ' + K.dogru.length + '/' + K.yanlis.length);
        for (const f of K.yanlis) { const s = K.neden(f); assert.ok(s && s.length <= 34 && !/undefined|NaN/.test(s), `${k} ${f.yazi}: "${s}"`); }
    }
    assert.equal(M.kural('asal:40').neden(M.coz('21')), '21 = 3 × 7, asal değil');
    assert.equal(M.kural('asal:40').neden(M.coz('1')), '1 asal değildir');
    assert.equal(M.kural('kbuyuk:1/2').neden(M.coz('3/6')), '3/6 = 1/2, eşit');
    assert.equal(M.kural('kbuyuk:1/2').neden(M.coz('1/2')), "1/2'ye eşit, büyük değil");
    assert.equal(M.kural('kkucuk:1/2').neden(M.coz('1/2')), "1/2'ye eşit, küçük değil");
    assert.equal(M.kural('buyuk:10:30').neden(M.coz('10')), "10, 10'dan büyük değil");
    assert.equal(M.kural('sonuc:12').neden(M.coz('3 × 5')), '3 × 5 = 15');
    assert.equal(M.kural('kat:5:50').neden(M.coz('13')), "13, 5'in katı değil");
});
test('Hiçbir metinde kesme, silah ya da başka oyun adı yok; emoji yok', () => {
    const YASAK = /(?<!\p{L})(kes(?!ir)|kılıç|bıçak|bomba|patla|meyve|vur|öl(?!ç))/iu;
    const metin = T.BAHCELER.flatMap((b) => [b.ad, b.konu, ...b.bolumler.flatMap((x) => [x.ad, x.ipucu || ''])]).join(' ') + ' ' + KIMLIK.map((k) => { const K = M.kural(k); return K.metin + K.bilgi; }).join(' ');
    assert.ok(!YASAK.test(metin), metin.match(YASAK)?.[0]);
    assert.ok(!/\p{Extended_Pictographic}/u.test(metin));
});

console.log('Bölümler');
test('5 bahçe × 5 bölüm × 8 dalga; her dalgada en az 2 doğru ve 2 çeldirici, 4-9 fener', () => {
    assert.equal(T.BOLUMLER.length, 25);
    for (const b of T.BOLUMLER) {
        assert.equal(b.dalgalar.length, 8, b.no);
        if (b.sira) assert.equal(b.sira.length, 8, b.no);
        for (const d of b.dalgalar) { const [diz, s] = d.split(' '); assert.ok(M.DIZI[diz], d); assert.ok(s.length >= 4 && s.length <= 9, d); assert.ok(s.split('o').length > 2 && s.split('x').length > 2, b.no + ' ' + d); }
    }
});
test('Oyunda doğan dalgalar da öyle; aynı dalgada aynı yazı iki kez çıkmaz', () => {
    for (const [i, b] of T.BOLUMLER.entries()) for (const e of ['pc', 'mini']) {
        const dalga = {};
        oyna(b, e, tohum(500 + i), (O) => {
            seyret(O); for (const o of O.olaylar) if (o.tip === 'dogdu') (dalga[O.dalgaNo] ||= []).push(o.f); });
        assert.equal(Object.keys(dalga).length, 8);
        for (const [n, F] of Object.entries(dalga)) {
            assert.equal(F.length, b.dalgalar[n].split(' ')[1].length, `${b.no} dalga ${n} ${e}`);
            assert.ok(F.filter((f) => f.dogru).length >= 2 && F.filter((f) => !f.dogru).length >= 2);
            assert.equal(new Set(F.map((f) => f.yazi)).size, F.length, `${b.no} dalga ${n}: ${F.map((f) => f.yazi)}`);
            for (const f of F) assert.equal(f.dogru, gercek(f.kural.kimlik, f.yazi));
        }
    }
});
test('Kural değişirken havada fener kalmaz ve her fener doğduğu kuralla yargılanır', () => {
    let degisim = 0;
    for (const [i, b] of T.BOLUMLER.entries()) oyna(b, 'tel', tohum(900 + i), (O) => {
        seyret(O);
        if (O.faz === 'kural') { assert.ok(!O.fenerler.some((f) => f.durum === 'ucus'), b.no); if (O.olaylar.some((o) => o.tip === 'kural' && !o.ilk)) degisim++; }
        for (const f of O.fenerler) if (f.durum === 'ucus') assert.equal(f.kural, O.kural);
    });
    assert.ok(degisim >= 5 * 1 + 6, 'değişim ' + degisim);
});

console.log('Yerleşim');
test('8 ekranda tepedeki fenerler ekranda kalır, üst üste binmez', () => {
    let en = 0, ad = '', zip = 0, zipAd = '';
    for (const [i, b] of T.BOLUMLER.entries()) for (const e of Object.keys(EKRAN)) oyna(b, e, tohum(1300 + i), seyret, (O) => {
        const A = O.alan, U = O.fenerler.filter((f) => f.durum === 'ucus' && f.t / f.T > 0.30 && f.t / f.T < 0.70);
        for (const f of U) {
            const B = M.BICIM[f.b];
            assert.ok(f.x - B.w * A.r >= -1 && f.x + B.w * A.r <= A.w + 1, `${b.no} ${e} x=${f.x}`);
            assert.ok(f.y - B.h * A.r >= A.ust - 6, `${b.no} ${e} üst y=${f.y}`);
            const E = A.engel, zx = B.w * A.r + E.w - Math.abs(f.x - E.x), zy = f.y + B.h * A.r - E.ust;
            if (Math.min(zx, zy) > zip) { zip = Math.min(zx, zy); zipAd = `${b.no} ${e} dalga ${O.dalgaNo}`; }
        }
        for (let p = 0; p < U.length; p++) for (let q = p + 1; q < U.length; q++) {
            const a = M.BICIM[U[p].b], c = M.BICIM[U[q].b], ox = (a.w + c.w) * A.r - Math.abs(U[p].x - U[q].x), oy = (a.h + c.h) * A.r - Math.abs(U[p].y - U[q].y), g = Math.min(ox, oy);
            if (g > en) { en = g; ad = `${b.no} ${e} dalga ${O.dalgaNo} r=${A.r.toFixed(0)}`; }
        }
    });
    console.log(`       en çok binme ${en.toFixed(1)} px (${ad}), Zıp'ın önü ${zip.toFixed(1)} px (${zipAd})`);
    assert.ok(en <= 9, `en çok binme ${en.toFixed(1)} px (${ad})`);
    assert.ok(zip <= 20, `Zıp sayıyı kapatıyor: ${zip.toFixed(1)} px (${zipAd})`);
});
// Dalganın ortasında ekran döner: havadakiler de henüz doğmamış olanlar da yeni ekrana göre ayrılmalı
test('Ekran dönünce o dalganın fenerleri üst üste binmez', () => {
    for (const [x, y] of [['tel', 'yatay'], ['yatay', 'tel'], ['mini', 'yatayMini'], ['yatayMini', 'mini']]) {
        let n = 0, binen = 0, en = 0, ad = '';
        for (const [i, b] of T.BOLUMLER.entries()) for (let k = 0; k < 24; k++) {
            const R = tohum(i * 97 + k * 7 + 5), O = M.kur(b, alan(EKRAN[x]), R), d = k % 8, bekle = 0.2 + R() * 1.6;
            while (!(O.dalgaNo === d && O.faz === 'dalga' && O.fazT > bekle)) { seyret(O); M.adim(O, 1 / 60); }
            M.alanDegis(O, alan(EKRAN[y])); n++;
            let m = 0;
            while (O.faz === 'dalga' && O.dalgaNo === d) {
                M.adim(O, 1 / 60);
                const U = O.fenerler.filter((f) => f.durum === 'ucus' && f.t / f.T > 0.30 && f.t / f.T < 0.70), r = O.alan.r;
                for (let p = 0; p < U.length; p++) for (let q = p + 1; q < U.length; q++) { const a = M.BICIM[U[p].b], c = M.BICIM[U[q].b]; m = Math.max(m, Math.min((a.w + c.w) * r - Math.abs(U[p].x - U[q].x), (a.h + c.h) * r - Math.abs(U[p].y - U[q].y)) / r); }
            }
            if (m > 0.35) binen++;
            if (m > en) { en = m; ad = `${b.no} dalga ${d}`; }
        }
        console.log(`       ${x} → ${y}: ${n} dönüşte ${binen} binme, en çok ${en.toFixed(2)} yarıçap (${ad})`);
        assert.equal(binen, 0, `${x} → ${y} ${ad}`);
    }
});

const kurDalga = (no = '1-1') => { const O = M.kur(T.BOLUMLER.find((b) => b.no === no), alan(EKRAN.pc), tohum(5)); while (!(O.faz === 'dalga' && O.fenerler.filter((f) => f.durum === 'ucus' && f.t > 1.2).length >= 4)) M.adim(O, 1 / 60); O.olaylar.length = 0; return O; };
console.log('Denge');
const dene = (b, e, i, kur) => { const R = tohum(i * 7919 + 13); return M.sonuc(oyna(b, e, R, kur(R)).O); };
test('Kusursuz oyuncu her bölümde 3 yıldız alır (telefon ve bilgisayar)', () => {
    for (const [i, b] of T.BOLUMLER.entries()) for (const e of ['tel', 'mini', 'pc', 'yatay']) { const s = dene(b, e, i, (R) => cocuk(R, 1, 0.3)); assert.equal(s.yildiz, 3, `${b.no} ${e} ${s.yakilan}/${s.toplam} yanlış ${s.yanlis}`); }
});
// Palamut hep ekrandadır; bölümü başka hiçbir şey bırakmaz. (Denetim: hedefi doldurup gizli yanlış sınırından kalma.)
test('Palamutu biten kalır, bitmeyen kesin geçer; yanlışlar yıldızı düşürür', () => {
    let kalan = 0, gecen2 = 0;
    for (const [i, b] of T.BOLUMLER.entries()) for (const isabet of [0.55, 0.7, 0.85]) {
        const { O } = oyna(b, 'tel', tohum(i + 41), cocuk(tohum(i * 3 + 1), isabet, 0.5)), s = M.sonuc(O);
        assert.equal(s.gecti, O.hak > 0, b.no); assert.ok(s.gecti ? s.yildiz >= 1 && O.dalgaNo === 7 : s.yildiz === 0, b.no);
        if (s.gecti) gecen2++; else kalan++;
    }
    assert.ok(kalan > 5 && gecen2 > 20, `${kalan} ${gecen2}`);
    // Bütün doğruları yakıp her dalgada bir yanlış yapan çocuk da ancak palamutu bitince kalır, o anda biter
    const { O } = oyna(T.BOLUMLER[0], 'tel', tohum(8), (o) => { const f = o.fenerler.find((x) => M.dokunulur(o, x) && x.dogru === o.dalgaYanlis > 0); if (f) { M.dokun(o, f.x, f.y); M.birak(o); } });
    assert.equal(O.yanlis, 5); assert.equal(O.dalgaNo, 4); assert.equal(O.hak, 0);
});
test('Palamut: 5 ile başlanır, yanlış 1 götürür, yanlışsız dalga 1 getirir (en çok 7), boş dalga 1 götürür', () => {
    const O = kurDalga(), bas = (o, dogru) => { const f = o.fenerler.find((x) => x.dogru === dogru && M.dokunulur(o, x)); if (f && o.sonuk <= 0) { M.dokun(o, f.x, f.y); M.birak(o); } };
    const temiz = (o) => { const d = o.dalgaNo; o.olaylar.length = 0; while (o.dalgaNo === d) { M.adim(o, 1 / 60); bas(o, true); } return o.olaylar.filter((x) => x.tip === 'hak').map((x) => x.k + x.neden); };
    assert.equal(O.hak, 5);
    bas(O, false); assert.equal(O.hak, 4);
    assert.deepEqual(temiz(O), []); assert.equal(O.hak, 4, 'yanlış olan dalga palamut getirmez');
    for (const n of [5, 6, 7]) { assert.deepEqual(temiz(O), ['1temiz']); assert.equal(O.hak, n); }
    assert.deepEqual(temiz(O), []); assert.equal(O.hak, 7, 'en çok 7');
    const B = kurDalga(); while (B.dalgaNo === 0) M.adim(B, 1 / 60); assert.equal(B.hak, 4);
});
test('Hiç dokunmayan geçemez', () => { for (const [i, b] of T.BOLUMLER.entries()) assert.equal(dene(b, 'tel', i, () => () => {}).yildiz, 0); });
test('Karalayan robot: hızlı ve yavaş tarama 7200 denemede en çok %1 geçer, 3 yıldız hiç alamaz', () => {
    // Şans payı sıfır değildir: 4 fenerli dalgada rastgele tarama bazen önce doğrulara denk gelir. Eski oyunda karalamak hep kazandırıyordu.
    let n = 0, gecti = 0; const L = [];
    for (const [i, b] of T.BOLUMLER.entries()) for (const t of [500, 9001, 31337, 77, 4242, 60606, 7, 1903]) for (const e of ['tel', 'pc', 'yatay']) for (const h of [1.5, 4, 9, 20]) for (const bir of [0.12, 0.5, 99]) {
        const R = tohum(i * 7919 + t), s = M.sonuc(oyna(b, e, R, karala(R, h, bir)).O); n++;
        if (s.gecti) { gecti++; L.push(`${b.no} ${e} hız ${h}`); assert.ok(s.yildiz < 3, L.at(-1)); }
    }
    console.log(`       karalama ${gecti}/${n} (%${(100 * gecti / n).toFixed(2)}) ${L.join(', ')}`);
    assert.ok(gecti / n <= 0.01, `${gecti}/${n}`);
});
test('%75 isabetli çocuk ilk 10 bölümü çoğunlukla geçer; %90 isabetli hepsini', () => {
    const oran = (b, i, isabet) => { let g = 0; for (let k = 0; k < 40; k++) if (dene(b, 'tel', i * 50 + k, (R) => cocuk(R, isabet, 0.5)).gecti) g++; return g / 40; };
    const L = T.BOLUMLER.map((b, i) => [b.no, oran(b, i, 0.75), oran(b, i, 0.9)]);
    console.log('       ' + L.map(([n, a, c]) => `${n} ${Math.round(a * 100)}/${Math.round(c * 100)}`).join('  '));
    for (const [n, a, c] of L) { if (n[0] <= '2') assert.ok(a >= 0.7, `${n} %75: ${a}`); assert.ok(c >= 0.85, `${n} %90: ${c}`); }
});
test('1 sn düşünen, %85 isabetli çocuk: 4. bahçe dahil her bölümü en az %75 geçer', () => {
    const L = T.BOLUMLER.map((b, i) => { let g = 0; for (let k = 0; k < 60; k++) if (dene(b, 'tel', i * 90 + k, (R) => dusunen(R, 0.85, 1.0)).gecti) g++; return [b.no, g / 60]; });
    console.log('       ' + L.map(([n, a]) => `${n} ${Math.round(a * 100)}`).join('  '));
    for (const [n, a] of L) assert.ok(a >= 0.75, `${n}: ${a}`);
});
// Kolaylıkta karalama ölçülen değer %1,5 (olağan başlangıçta %0,8): yalnız iki kez kalmış oyuncuda, hep 1 yıldızla
test('Kolaylık: iki kez kalınan bölüm 6 palamutla başlar, hız değişmez; karalama en çok %2 geçer, 2 yıldız alamaz', () => {
    const basla = (kolay) => { const O = M.kur(T.BOLUMLER.find((b) => b.no === '4-3'), alan(EKRAN.tel), tohum(5), kolay); const hak = O.hak; while (O.faz !== 'dalga') M.adim(O, 1 / 60); return [hak, O.kuyruk[0][0].T]; };
    const [, T0] = basla();
    assert.deepEqual([undefined, 0, 1, 2, 3, 9].map((k) => basla(k)), [[5, T0], [5, T0], [5, T0], [6, T0], [6, T0], [6, T0]]);
    let gecen = 0, n = 0;
    for (const [i, b] of T.BOLUMLER.entries()) for (const t of [1, 2, 3, 4]) for (const e of ['tel', 'pc', 'yatay']) for (const hiz of [1.5, 4, 9, 20]) for (const birakma of [0.12, 0.5, 99]) { const R = tohum(i * 8191 + t * 131071 + hiz * 17), s = M.sonuc(oyna(b, e, R, karala(R, hiz, birakma), null, 2).O); n++; if (s.gecti) gecen++; assert.ok(s.yildiz < 2, b.no); }
    console.log(`       kolaylıkta karalama ${gecen}/${n}`);
    assert.ok(gecen / n <= 0.02, `karalama kolaylıkta ${gecen}/${n}`);
});
test('Bölüm süresi: okuyarak oynayan çocukta 35-90 sn', () => {
    const S = [];
    for (const [i, b] of T.BOLUMLER.entries()) for (const e of ['pc', 'mini']) { const { sure } = oyna(b, e, tohum(i + 1), cocuk(tohum(i), 0.9, 0.9)); S.push(sure); assert.ok(sure >= 35 && sure <= 90, `${b.no} ${e} ${sure.toFixed(0)} sn`); }
    console.log(`       en kısa ${Math.min(...S).toFixed(0)}, ortalama ${(S.reduce((a, x) => a + x, 0) / S.length).toFixed(0)}, en uzun ${Math.max(...S).toFixed(0)} sn`);
});
test('Bir dalgada ikinci yanlışta fenerler dağılır, kalan doğrular kaçan sayılır, oyun sürer', () => {
    const O = kurDalga(), [a, b] = O.fenerler.filter((f) => !f.dogru);
    M.dokun(O, a.x, a.y); M.birak(O);
    assert.equal(M.dokun(O, b.x, b.y), null, 'ışık sönükken dokunuş sayılmaz'); M.birak(O);
    for (let i = 0; i < 34; i++) M.adim(O, 1 / 60);
    assert.equal(M.dokun(O, b.x, b.y), false);
    const D = O.olaylar.find((o) => o.tip === 'dagildi'); assert.ok(D); assert.equal(O.kacanlar.length, 2);
    assert.deepEqual(D.kalan.slice().sort(), O.kacanlar.slice().sort(), 'yanacak olanların sayısı olayda gelir'); assert.equal(D.yanlis, 2);
    assert.equal(O.fenerler.filter((f) => f.durum === 'dagildi').length, 2, 'dağılan doğru fenerin ayrı durumu var'); assert.ok(!O.fenerler.some((f) => f.durum === 'kacti'));
    assert.ok(!O.fenerler.some((f) => f.durum === 'ucus'));
    for (let i = 0; i < 60 * 6 && O.dalgaNo < 1; i++) M.adim(O, 1 / 60);
    assert.equal(O.dalgaNo, 1);
});

console.log('Şerit');
test('Tek dokunuş feneri yakar; yanlış dokunuş nedenini söyler, puan eksilmez', () => {
    const O = kurDalga(), d = O.fenerler.find((f) => f.dogru), y = O.fenerler.find((f) => !f.dogru);
    assert.equal(M.dokun(O, d.x, d.y), true); M.birak(O);
    assert.equal(O.yakilan, 1); assert.equal(O.puan, 25);
    assert.equal(M.dokun(O, y.x, y.y), false); M.birak(O);
    assert.equal(O.yanlis, 1); assert.equal(O.puan, 25);
    assert.match(O.olaylar.find((o) => o.tip === 'yanlis').neden, /tek sayı/);
});
test('Hızlı kaydırma aradaki feneri atlamaz; yanlışa değen şerit kopar, gerisi sayılmaz', () => {
    const O = kurDalga(), F = O.fenerler, [a, b2] = F.filter((f) => f.dogru), y = F.find((f) => !f.dogru);
    [a.x, a.y, b2.x, b2.y, y.x, y.y] = [300, 300, 900, 300, 600, 300];
    for (const f of F) if (![a, b2, y].includes(f)) f.y = 9999;
    M.dokun(O, 100, 300); M.kaydir(O, 1200, 300);
    assert.equal(O.yakilan, 1); assert.equal(O.yanlis, 1); assert.equal(b2.durum, 'ucus'); assert.ok(O.serit.kopuk);
    M.birak(O);
    for (let i = 0; i < 34; i++) M.adim(O, 1 / 60);                // ışık yeniden yanana kadar
    for (const f of O.fenerler) if (f !== b2) f.y = 9999;
    [b2.x, b2.y] = [900, 300];
    M.dokun(O, 1200, 300); M.kaydir(O, 700, 300);
    assert.equal(O.yakilan, 2);
});
test('Sayısı açılmamış fener dokunmaya kapalıdır', () => {
    const O = M.kur(T.BOLUMLER.find((b) => b.no === '4-2'), alan(EKRAN.pc), tohum(3));
    while (!O.fenerler.some((f) => f.durum === 'ucus' && f.t > 0.3)) M.adim(O, 1 / 60);
    const f = O.fenerler.find((x) => x.t > 0.3);
    assert.ok(!M.acikMi(f)); assert.equal(M.dokun(O, f.x, f.y), null); assert.equal(O.yakilan + O.yanlis, 0);
});

console.log('Kayıt');
test('Eski kayıt okunur, ulaşılan basamağın bahçeleri açılır, eski alanlar korunur', () => {
    const K = M.kayitOku('{"plays":7,"cuts":120,"best":{"1":900,"2":450,"3":0,"4":0}}');
    assert.deepEqual([K.plays, K.cuts, K.best[1], K.best[2]], [7, 120, 900, 450]);
    assert.deepEqual(K.acik, [1, 2]); assert.deepEqual(M.siradaki(K), [2, 1]);
    assert.deepEqual(M.kayitOku('{"best":{"4":10}}').acik, [1, 2, 3, 4, 5]);
    for (const ham of [null, '', '{bozuk', '[]', '5', '{"best":null,"bolum":"x"}']) { const Y = M.kayitOku(ham); assert.deepEqual(M.siradaki(Y), [1, 1]); assert.ok(!M.bahceAcik(Y, 2)); }
});
test('Bölüm geçilince sıradaki açılır; yeni kayıtta eski basamak kuralı bir daha işlemez', () => {
    const K = M.kayitOku('{"plays":1,"best":{"1":300},"bolum":{"1-1":3,"1-2":1},"acik":[]}');
    assert.ok(M.bolumAcik(K, 1, 3)); assert.ok(!M.bolumAcik(K, 1, 4)); assert.ok(!M.bahceAcik(K, 2)); assert.deepEqual(M.siradaki(K), [1, 3]);
    K.bolum['1-5'] = 1; assert.ok(M.bahceAcik(K, 2));
});
console.log(`\n${gecen} test geçti${process.exitCode ? ', HATA var' : ''}`);
