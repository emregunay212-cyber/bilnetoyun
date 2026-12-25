/* Harf Tanıma (Kum Harfler) kural testi (tarayıcısız): node tests/harf-tanima-motor.mjs
   Sözcükler harfleriyle, seçenekler, büyük-küçük eşleri (I ı, İ i), harf yollarının çizilen harfle örtüşmesi;
   titrek parmak (±20 px) her harfi bitirir, karalayan bitiremez ama takılmaz; kusursuz 3, rastgele basan 1 yıldız alır. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const M = require('../js/games/harf-tanima-motor.js');
const { HARFLER, AD, SOZCUK, SOZCUKLERI, ILK, YAKIN, YOL, KALIN, BOLUMLER, buyuk, kucuk } = M;

let tohum = 20261224;
const rnd = () => { tohum = (tohum + 0x6D2B79F5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sec = (d) => d[Math.floor(rnd() * d.length)];

// Yıldız eşikleri motordan okunur: js/engine.js değişirse bu test de yeni kuralla ölçer
const motorJs = fs.readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
const [E3, E2] = [...motorJs.matchAll(/accuracy >= ([\d.]+)\) return (\d)/g)].map((m) => Number(m[1]));
assert.ok(E3 > E2 && E2 > 0.4, 'yıldız eşikleri okundu');
const yildiz = (d, y) => { const o = d + y ? d / (d + y) : 1; return o >= E3 ? 3 : o >= E2 ? 2 : 1; };

// ---- 1) harfler ve sözcükler
assert.equal(HARFLER.length, 29);
assert.equal(new Set(HARFLER).size, 29);
HARFLER.forEach((h) => { assert.equal(buyuk(kucuk(h)), h, h + ' küçülüp büyüyünce kendisi'); assert.ok(AD[h], h + ' söylenişi'); });
assert.equal(kucuk('I'), 'ı'); assert.equal(kucuk('İ'), 'i'); assert.equal(buyuk('i'), 'İ'); assert.equal(buyuk('ı'), 'I');
Object.entries(SOZCUK).forEach(([k, [ad]]) => {
    assert.equal(ILK[k], buyuk(ad[0]), k);
    assert.equal(ad[0], buyuk(ad[0]), ad + ' büyük harfle başlar');
    assert.ok(fs.existsSync(new URL(`../assets/images/oyun/harf-tanima/k_${k}.webp`, import.meta.url)), `${ad}: resmi var`);
});
const adlar = Object.values(SOZCUK).map((s) => s[0]);
assert.equal(new Set(adlar).size, adlar.length, 'her sözcük bir kez');
const sorulan = new Set(BOLUMLER.flatMap((b) => (b.harfler ? [...b.harfler] : [])));
sorulan.forEach((h) => assert.ok(SOZCUKLERI[h] && SOZCUKLERI[h].length >= 3, `${h}: en az üç resim (${(SOZCUKLERI[h] || []).length})`));
HARFLER.filter((h) => !sorulan.has(h)).forEach((h) => assert.ok('ĞJ'.includes(h), h + ' ya sorulur ya Ğ/J'));
['Ğ', 'J'].forEach((h) => assert.ok(!SOZCUKLERI[h], h + ' ile resim yok'));

// ---- 2) harf yolları: 29 büyük + 29 küçük; her örnek harfin kutusunda, çizgiler birbirine bağlı, aralık düzgün
HARFLER.flatMap((h) => [h, kucuk(h)]).forEach((h) => {
    assert.ok(YOL[h], h + ' yolu');
    const { cizgiler, kutu } = M.harfYolu(h), b = h === buyuk(h);
    cizgiler.forEach((c, i) => {
        c.n.forEach((p, j) => {
            assert.ok(p.x - KALIN / 2 >= kutu.x - 0.01 && p.x + KALIN / 2 <= kutu.x + kutu.w + 0.01 && p.y - KALIN / 2 >= kutu.y - 0.01 && p.y + KALIN / 2 <= kutu.y + kutu.h + 0.01, `${h} ${i}. çizgi harfin içinde`);
            if (j) assert.ok(Math.hypot(p.x - c.n[j - 1].x, p.y - c.n[j - 1].y) <= 2.05, `${h} ${i}. çizgi aralığı`);
        });
        if (c.nokta) assert.equal(c.n.length, 1); else assert.ok(c.n.length >= 6, `${h} ${i}. çizgi uzunluğu`);
    });
    // Gövde 0-100 (büyük) ya da kuyruklu/noktalı küçük harf sınırları içinde
    assert.ok(kutu.y >= (b ? -45 : -8.6) && kutu.y + kutu.h <= (b ? 137 : 143), `${h} boyu ${kutu.y} ${kutu.y + kutu.h}`);
    assert.ok(kutu.w <= 112, h + ' eni');
    // Harf tek parça: her çizgi öbür çizgilerden birine değer (Ç, Ş, Ğ çengeli ve kaşığı dışında)
    cizgiler.forEach((c, i) => {
        if (cizgiler.length < 2 || c.nokta || cizgiler.every((o, k) => k === i || o.nokta) || (/[ÇŞĞçşğ]/.test(h) && i === cizgiler.length - 1)) return;
        const deger = cizgiler.some((o, k) => k !== i && o.n.some((p) => c.n.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < KALIN)));
        assert.ok(deger, `${h}: ${i}. çizgi harfe bağlı`);
    });
});
// İşaretli harfler: nokta ve çengel sayısı
[['İ', 1], ['i', 1], ['I', 0], ['ı', 0], ['Ö', 2], ['ö', 2], ['Ü', 2], ['ü', 2], ['j', 1], ['J', 0]].forEach(([h, n]) => assert.equal(M.harfYolu(h).cizgiler.filter((c) => c.nokta).length, n, h + ' noktaları'));
[['Ç', 'C'], ['Ş', 'S'], ['Ğ', 'G'], ['ç', 'c'], ['ş', 's'], ['ğ', 'g']].forEach(([a, b]) => assert.equal(YOL[a].length, YOL[b].length + 1, `${a} = ${b} + işaret`));

// ---- 3) çizen robotlar. Ekran ölçeği: telefonda harf ~2,1, geniş ekranda ~4 px/birim
const PAY = 32;
function ciz(h, olcek, titreme, adim = 6) {
    const c = M.cizim(h), pay = PAY / olcek;
    let q = 0, tur = 0;
    while (!c.bitti && tur++ < 60) {
        const z = c.yol.cizgiler[c.i], bas = c.i;
        const t = () => (rnd() * 2 - 1) * titreme / olcek;
        c.dokun(z.n[c.s].x + t() * 0.7, z.n[c.s].y + t() * 0.7, pay);
        for (let k = c.s; k < z.n.length + adim && !c.bitti && c.i === bas; k += adim) {
            const p = z.n[Math.min(z.n.length - 1, k)];
            const r = c.kay(p.x + t() * 0.7, p.y + t() * 0.7, pay);
            if (r === 'goster' || r === 'yardim') q++;
        }
        c.birak();
    }
    return { bitti: c.bitti, tur, q };
}
let titrekHata = 0;
HARFLER.flatMap((h) => [h, kucuk(h)]).forEach((h) => [1.4, 2.1, 4].forEach((o) => {
    for (let d = 0; d < 6; d++) {
        const r = ciz(h, o, d ? 20 : 0);
        assert.ok(r.bitti, `${h} (ölçek ${o}): ${d ? 'titrek' : 'düzgün'} parmak bitirir`);
        if (d) titrekHata += r.q; else assert.equal(r.q, 0, `${h} düzgün çizilince hata yok`);
    }
}));
assert.equal(titrekHata, 0, 'titrek parmak hata almaz');

// Nokta: üstüne basmak da olur, kayarak gelmek de. Çizgi ya da harf bittiyse o çağrı bunu MUTLAKA söyler (sahne öğrenmezse oyun kilitlenir)
[...HARFLER, ...HARFLER.map(kucuk)].filter((h) => M.harfYolu(h).cizgiler.some((z) => z.nokta)).forEach((h) => [1.1, 1.4, 2.1, 4].forEach((o) => {
    for (const yol of ['uzaktan', 'gövdeden', 'savurarak']) {
        const c = M.cizim(h), pay = PAY / o, G = c.yol.cizgiler.filter((z) => !z.nokta), N = c.yol.cizgiler.filter((z) => z.nokta).map((z) => z.n[0]);
        G.forEach((z, i) => {
            c.dokun(z.n[0].x, z.n[0].y, pay);
            for (let k = 0; k < z.n.length && c.i === i; k += 4) c.kay(z.n[k].x, z.n[k].y, pay);
            if (c.i === i) c.kay(z.n[z.n.length - 1].x, z.n[z.n.length - 1].y, pay);
            if (yol !== 'gövdeden' || i < G.length - 1) c.birak();
        });
        assert.equal(c.i, G.length, h + ' gövdesi biter, nokta kendiliğinden konmaz');
        if (yol === 'uzaktan') assert.equal(c.dokun(N[0].x + pay * 3, N[0].y, pay), 'uzak');
        if (yol === 'savurarak') { c.dokun(N[0].x - 60, N[0].y, pay); if (c.i === G.length) c.kay(N[0].x + 5, N[0].y, pay); }
        for (let d = 0; d < N.length; d++) if (c.i === G.length + d) assert.equal(c.kay(N[d].x + 3, N[d].y - 2, pay), d === N.length - 1 ? 'harf' : 'cizgi', `${h} ${yol} noktaya kayan parmak (ölçek ${o})`);
        assert.ok(c.bitti, `${h} ${yol} biter (ölçek ${o})`);
    }
}));
for (let d = 0; d < 3000; d++) {
    const c = M.cizim('İÖÜiöüjÇ'[d % 8]), pay = 8 + rnd() * 20, { kutu } = c.yol;
    for (let k = 0; k < 60 && !c.bitti; k++) {
        const u = c.uc(), i = c.i, yakin = rnd() < 0.7, x = yakin ? u.x + (rnd() - 0.5) * 40 : kutu.x + rnd() * kutu.w, y = yakin ? u.y + (rnd() - 0.5) * 40 : kutu.y + rnd() * kutu.h;
        const r = rnd() < 0.35 ? c.dokun(x, y, pay) : rnd() < 0.1 ? (c.birak(), '') : c.kay(x, y, pay);
        assert.equal(r === 'cizgi' || r === 'harf', c.i !== i, 'biten çizgi söylenir');
        assert.equal(r === 'harf', c.bitti);
    }
}
// Kaydırmadan ilerletme (klavye ve yalnız dokunan çocuk): adım adım, hatasız biter
[...HARFLER, ...HARFLER.map(kucuk)].forEach((h) => {
    const c = M.cizim(h);
    let n = 0, r = '';
    while (!c.bitti && n++ < 60) { const s = c.s, i = c.i; r = c.ilerlet(10); assert.ok(c.i > i || c.s === s + 10); }
    assert.ok(r === 'harf' && !c.hata && n <= 26, `${h}: ${n} dokunuş`);
    assert.equal(c.ilerlet(10), '');
});

// Çizgiyi yarıda bırakıp kaldığı yerden sürdüren çocuk
HARFLER.forEach((h) => {
    const c = M.cizim(h), pay = 12;
    let n = 0;
    while (!c.bitti && n++ < 400) {
        const z = c.yol.cizgiler[c.i], i = c.i, u = Math.min(z.n.length - 1, c.s + 9), p = z.n[c.s], q = z.n[u];
        c.dokun(p.x, p.y, pay); if (c.i === i && !c.bitti) c.kay(q.x, q.y, pay); c.birak();
    }
    assert.ok(c.bitti && !c.hata, h + ' kaldırıp sürdürerek biter');
});

// Karalayan: rastgele yerlere hızla sürer. Yol kendiliğinden bitmez; yeterince sürerse Top yardım eder, takılmaz
let kendi = 0, yardimli = 0, enUzun = 0;
HARFLER.forEach((h) => {
    const o = M.baslat(3, rnd), c = M.cizim(h), pay = PAY / 2.4, { kutu } = c.yol;
    let n = 0, yanlis = 0;
    while (!c.bitti && n++ < 6000) {
        const z = c.yol.cizgiler[c.i], p = z.n[c.s];
        const yer = () => [kutu.x + (rnd() * 1.6 - 0.3) * kutu.w, kutu.y + (rnd() * 1.6 - 0.3) * kutu.h];
        c.dokun(...(rnd() < 0.3 ? [p.x, p.y] : yer()), pay);
        for (let k = 0; k < 6 && !c.bitti; k++) {
            const r = c.kay(...yer(), pay);
            if (r === 'goster') yanlis++;
            if (r === 'yardim') { yanlis++; c.tamamla(); c.birak(); break; }
        }
        c.birak();
    }
    assert.ok(c.bitti, h + ': karalayan takılmaz');
    enUzun = Math.max(enUzun, n);
    if (c.yardim) yardimli++; else kendi++;
    assert.ok(o);
});
// Tek uzun düz çizgi (Z dışında) ya da daire harfi bitirmez
HARFLER.filter((h) => !'Iİ'.includes(h)).forEach((h) => {
    const c = M.cizim(h), { kutu } = c.yol, p = c.uc();
    c.dokun(p.x, p.y, 13);
    c.kay(kutu.x + kutu.w * (p.x < kutu.x + kutu.w / 2 ? 1.2 : -0.2), kutu.y + kutu.h * 0.35, 13);
    c.kay(kutu.x + kutu.w * 1.3, kutu.y - 40, 13);
    assert.ok(!c.bitti, h + ' tek savurmayla bitmez');
});

// Çok kullanılan öteki adlar: o harfin sorusunda yanlış seçenek olmaz
[['nal', 'A'], ['roket', 'F'], ['lamba', 'M'], ['top', 'D'], ['sise', 'P'], ['sepet', 'P'], ['ekmek', 'T'], ['onluk', 'M']].forEach(([s, h]) => assert.ok(M.harfleri(s).includes(h), `${s}: başka adı ${h} ile başlar`));

// ---- 4) sorular
const uret = {};
let ucKez = 0;
for (let no = 1; no <= 6; no++) for (let d = 0; d < 2000; d++) {
    const L = M.uret(no, rnd), B = BOLUMLER[no - 1];
    let onceki = null;
    const yer = [];
    L.forEach((s, i) => {
        const iz = JSON.stringify([s.tip, s.harf, s.dogru, s.cizilen, s.ust]);
        assert.notEqual(iz, onceki, 'aynı soru art arda gelmez'); onceki = iz;
        if (s.tip === 'bul') {
            assert.ok(B.harfler.includes(s.harf));
            assert.equal(s.secenek.length, B.secenek[i]);
            assert.equal(new Set(s.secenek).size, s.secenek.length, 'seçenekler ayrı');
            assert.equal(ILK[s.dogru], s.harf);
            s.secenek.filter((x) => x !== s.dogru).forEach((x) => {
                assert.ok(!M.harfleri(x).includes(s.harf), `${s.harf} sorusunda ${SOZCUK[x]} yanlış seçenek olamaz`);
                assert.notEqual(ILK[x], YAKIN[s.harf], `${s.harf} sorusunda yakın harf ${x}`);
            });
            assert.equal(new Set(s.secenek.map((x) => ILK[x])).size, s.secenek.length, 'ilk harfler ayrı');
            yer.push(s.secenek.indexOf(s.dogru));
            uret[s.harf] = 1;
        }
        if (s.tip === 'harf') {
            assert.equal(s.dogru, ILK[s.sozcuk]);
            assert.equal(new Set(s.secenek).size, s.secenek.length);
            s.secenek.filter((x) => x !== s.dogru).forEach((x) => assert.ok(!M.harfleri(s.sozcuk).includes(x), `${SOZCUK[s.sozcuk]}: ${x} de doğru olurdu`));
            yer.push(s.secenek.indexOf(s.dogru));
        }
        if (s.tip === 'ciz') {
            assert.ok(YOL[s.cizilen]); assert.equal(ILK[s.sozcuk], s.harf);
            assert.equal(s.cizilen, no === 6 ? kucuk(s.harf) : s.harf);
        }
        if (s.tip === 'es') {
            assert.equal(s.ust.length, 3);
            assert.deepEqual([...s.ust].sort(), [...s.alt].sort());
            for (const a of s.ust) for (const b of s.ust) if (a !== b && !(i === 3 && 'Iİ'.includes(a) && 'Iİ'.includes(b))) assert.ok(!M.karisir(a, b), `${a} ile ${b} aynı turda`);
            if (i === 3) assert.ok(s.ust.includes('I') && s.ust.includes('İ'), 'son turda I ile İ yan yana');
            else assert.ok(!(s.ust.includes('I') || s.ust.includes('İ')), 'I ve İ yalnız son turda');
        }
    });
    if (no === 1) { assert.equal(L[0].harf, 'A'); assert.equal(L[0].secenek.length, 2); }
    for (let i = 2; i < yer.length; i++) if (yer[i] === yer[i - 1] && yer[i] === yer[i - 2]) ucKez++;
}
assert.ok(ucKez < 5, `doğru yanıt üç kez üst üste aynı yerde: ${ucKez}`);
sorulan.forEach((h) => assert.ok(uret[h], h + ' soruluyor'));

// ---- 5) oyuncular: kusursuz 3 yıldız; rastgele basan takılmaz ve 1 yıldız (ortalama)
function oyna(no, kusursuz) {
    const O = M.baslat(no, rnd);
    let dogru = 0, yanlis = 0, n = 0;
    for (;;) {
        const s = O.soru;
        while (!s.bitti) {
            assert.ok(n++ < 400, `${no}. bölüm takılmaz`);
            let r;
            if (s.tip === 'ciz') {
                if (!kusursuz) while (!s.cizim.bitti) { yanlis += 2; s.cizim.tamamla(); }
                else while (!s.cizim.bitti) { const z = s.cizim.yol.cizgiler[s.cizim.i], i = s.cizim.i; s.cizim.dokun(z.n[0].x, z.n[0].y, 12); for (const p of z.n) if (s.cizim.i === i && !s.cizim.bitti) s.cizim.kay(p.x, p.y, 12); s.cizim.birak(); }
                assert.ok(O.cizildi()); dogru++; break;
            }
            if (s.tip === 'es') r = kusursuz ? O.esle(s.secili, s.secili) : O.esle(sec(s.ust), sec(s.alt));
            else r = O.dene(kusursuz ? s.dogru : sec(s.secenek));
            if (r.sonuc === 'dogru') dogru++; else if (r.sonuc === 'yanlis') { yanlis++; if (s.hata >= 2) assert.deepEqual(r.parla, [s.dogru]); }
        }
        assert.equal(O.dene('x').sonuc, 'yok');
        if (!O.sonraki()) break;
    }
    return yildiz(dogru, yanlis);
}
for (let no = 1; no <= 6; no++) {
    const S = [0, 0, 0, 0];
    for (let d = 0; d < 300; d++) { assert.equal(oyna(no, true), 3, no + '. bölüm kusursuz'); S[oyna(no, false)]++; }
    console.log(`  ${no}. bölüm rastgele basan: 1 yıldız %${Math.round(S[1] / 3)}, 2 yıldız %${Math.round(S[2] / 3)}, 3 yıldız %${Math.round(S[3] / 3)}`);
    assert.ok(S[3] <= 9, `${no}. bölüm: rastgele basan 3 yıldız alamaz (${S[3]}/300)`);
}
console.log(`harf-tanima motor: TAMAM (${Object.keys(SOZCUK).length} sözcük, 58 harf yolu; karalayan ${kendi} harfi kendi bitirdi, ${yardimli} harfte Top yardım etti)`);
