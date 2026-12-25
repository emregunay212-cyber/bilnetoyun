// Matematik (Bal Peteği) motoru: sekiz bölümün soruları, seçenekleri, petek hâlleri, anlatım adımları; bilen ve rastgele basan robot.
// node tests/matematik-motor.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const M = createRequire(import.meta.url)('../js/games/matematik-motor.js');
let say = 0, hata = 0;
const ol = (k, m) => { say++; if (!k) { hata++; if (hata < 25) console.error('HATA', m); } };
const TUR = 500;                                                   // bölüm başına 500 tur = 3000 soru

ol(M.BOLUMLER.length === 8 && M.SORU === 6, 'sekiz bölüm, altışar soru');
['sıfır', 'bir', 'dokuz', 'on', 'on bir', 'on dokuz', 'yirmi', 'yirmi iki'].forEach((s, i) => ol(M.sayiSoz([0, 1, 9, 10, 11, 19, 20, 22][i]) === s, 'okunuş ' + s));

ol([1, 10].every((n) => M.sozSure(n) >= 650) && [11, 20].every((n) => M.sozSure(n) >= 830), 'söylenen sayıya yetecek süre (ölçülen 0,55 ve 0,73 sn + pay)');

const sekil = { 1: ['a+b=?'], 2: ['a+b=?'], 3: ['a-b=?'], 4: ['a+?=c'], 5: ['a+b=?', 'a-b=?'], 6: ['?+b=c', 'a-?=c', 'a+?=c'], 7: ['a+b=?'], 8: ['a+b=?', 'a-b=?'] };
for (let b = 1; b <= 8; b++) {
    const B = M.BOLUMLER[b - 1], yer = Array(B.secenek).fill(0), rutbe = Array(B.secenek).fill(0), gorulen = new Set();
    let sifir = 0, soru = 0, yakinsiz = 0;
    for (let t = 0; t < TUR; t++) {
        const T = M.turKur(b, M.rastgele(b * 100000 + t));
        ol(T.sorular.length === 6, 'altı soru');
        ol(new Set(T.sorular.map((S) => [S.a, S.op, S.b, S.bos].join())).size === 6, `b${b} t${t}: soru yinelendi`);
        if (T.sorular.filter((S) => !S.a || !S.b || !S.c).length > 1) ol(false, `b${b}: bir bölümde iki sıfırlı işlem`);
        if (b === 1) ol(T.soru.a === 2 && T.soru.b === 1 && [...T.soru.secenek].sort().join() === '2,3,4', 'ilk soru 2 + 1, çiçekler 2 3 4');
        T.sorular.forEach((S, i) => {
            const ad = `b${b} t${t} s${i}: ${S.a}${S.op}${S.b}=${S.c} (${S.bos}) [${S.secenek}]`;
            soru++; if (!S.a || !S.b || !S.c) sifir++;
            ol(S.op === '+' ? S.a + S.b === S.c : S.a - S.b === S.c, ad + ' işlem yanlış');
            ol(Math.min(S.a, S.b, S.c) >= 0 && Math.max(S.a, S.b, S.c) <= B.cok, ad + ' sınır dışı');
            ol(S.yanit === S[S.bos], ad + ' yanıt');
            const bicim = ['a', S.op, 'b', '=', 'c'].map((k) => (k === S.bos ? '?' : k)).join('');
            gorulen.add(bicim); ol(sekil[b].includes(bicim), ad + ' bu bölümün biçimi değil');
            if (b === 4) ol(S.c === 10, ad + ' 10 değil');
            // seçenekler: ayrı, eksi yok, tek doğru, gerçek yanılgı
            ol(S.secenek.length === B.secenek && new Set(S.secenek).size === B.secenek, ad + ' seçenek sayısı');
            ol(S.secenek.every((n) => Number.isInteger(n) && n >= 0 && n <= B.tepe), ad + ' seçenek sınırı');
            ol(S.secenek.filter((n) => n === S.yanit).length === 1, ad + ' tek doğru');
            if (!S.secenek.some((n) => Math.abs(n - S.yanit) === 1)) yakinsiz++;
            yer[S.secenek.indexOf(S.yanit)]++; rutbe[[...S.secenek].sort((x, y) => x - y).indexOf(S.yanit)]++;
            if (i) ol(S.yanit !== T.sorular[i - 1].yanit, ad + ' aynı yanıt art arda');
            // petek: gözler işlemi gösterir, sayılacak gözler yanıtı verir
            const G = M.gozler(S), n = (h) => G.filter((g) => g === h).length;
            ol(G.length === B.goz, ad + ' göz sayısı');
            ol(M.sayilacak(S).length === S.yanit, ad + ' sayılan göz yanıtı vermiyor');
            if (S.op === '-') ol(n('a') === S.c && n('x') === S.b, ad + ' çıkarma petekte yanlış');
            else ol(n('a') + n('b') + n('o') === S.c, ad + ' toplama petekte yanlış');
            // anlatım: adımlar bitince petek doğru hâldedir, yazılan son sayı yanıttır
            const A = M.anlat(S), H = A.bas.slice();
            A.adim.forEach((x) => { H[x.i] = x.hal; });
            ol(H.filter((h) => h === 'a' || h === 'b').length === (S.op === '-' ? S.c : S.c), ad + ' anlatım sonunda göz sayısı');
            const son = A.adim.filter((x) => x.sayi).pop() || (A.etiket && { sayi: A.etiket[1] });
            ol(S.yanit === 0 || (son && son.sayi === S.yanit), ad + ' anlatımın son sayısı yanıt değil');
            if (A.ara) { ol(A.ara.sonra > 0 && A.ara.sonra < A.adim.length, ad + ' onluk adımı'); const k = A.bas.slice(); A.adim.slice(0, A.ara.sonra).forEach((x) => { k[x.i] = x.hal; }); ol(k.filter((h) => h === 'a' || h === 'b').length === 10, ad + ' ara adımda 10 göz dolu değil'); }
            const kes = S.a < 10 && S.c > 10 || S.op === '-' && S.a > 10 && S.c < 10;
            ol(!!A.ara === (kes && S.bos === 'c'), ad + ' onluğu geçen işlem iki adımda anlatılmalı');
            // sesli sayma: yazısız adım susar, son sayı hep söylenir; 10'luk petekte hepsi, 20'likte en çok beşi
            const Y = A.adim.filter((x) => x.sayi), Z = Y.filter((x) => x.soz);
            ol(A.adim.every((x) => x.sayi || !x.soz) && (!Y.length || Y[Y.length - 1].soz), ad + ' son sayı söylenmiyor');
            ol(S.goz <= 10 ? Z.length === Y.length : Z.length <= 5 && Y.every((x) => x.sayi !== 10 || x.soz), ad + ' söylenen sayılar ' + Z.map((x) => x.sayi));
            // 20'lik petekte dokununca karttaki küçük işlem aynı sonucu verir; yalnız tam on kalınca yazı değişmez
            if (S.goz === 20) {
                const O = M.onlukla(S), p = O && O.metin.match(/^10 ([+−]) (\d+) = \?$/);
                ol(O ? p && (p[1] === '+' ? 10 + +p[2] : 10 - p[2]) === S.c && O.soz.includes(M.sayiSoz(+p[2])) : S.c === 10, ad + ' onluk yardımı ' + (O && O.metin));
            }
            // yazılar
            ol(M.metin(S).split(' ').length <= 6 && !/undefined|NaN/.test(M.metin(S) + M.okunus(S)), ad + ' yazı');
            ol(/^[A-ZÇĞİÖŞÜ]/.test(M.okunus(S)) && M.okunus(S).split(/kaç/i).length === 2, ad + ' okunuş: ' + M.okunus(S));
            ol(M.islem(S).filter((p) => p.sor).length === 1, ad + ' tek soru işareti');
        });
        if (b === 5 || b === 8) ol(T.sorular.filter((S) => S.op === '+').length === 3, `b${b}: üç toplama üç çıkarma`);
        if (b === 7) ol(T.sorular.filter((S) => S.a < 10 && S.c > 10).length >= 4, 'b7: çoğu onluğu geçer');
    }
    ol(gorulen.size === sekil[b].length, `b${b}: bütün biçimler gelmeli (${[...gorulen]})`);
    ol(sifir / soru <= 1 / 8, `b${b}: sıfırlı işlem çok (${sifir}/${soru})`);
    ol(yakinsiz === 0, `b${b}: ${yakinsiz} soruda ±1 seçenek yok`);
    const oran = (d) => d.map((x) => (100 * x / soru).toFixed(0)).join(' ');
    ol(yer.every((x) => x / soru > 0.7 / B.secenek && x / soru < 1.3 / B.secenek), `b${b}: yanıtın yeri dengesiz: ${oran(yer)}`);
    ol(rutbe.every((x) => x / soru < 0.55), `b${b}: doğru sayı hep aynı büyüklükte: ${oran(rutbe)}`);
    console.log(`bölüm ${b}: ${soru} soru · yer % ${oran(yer)} · büyüklük sırası % ${oran(rutbe)} · sıfırlı % ${(100 * sifir / soru).toFixed(1)}`);
}

// yıldız hesabı js/engine.js ile aynı mı
{
    const kod = readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8'), govde = kod.slice(kod.indexOf('function calculateStars()'), kod.indexOf('function onComplete('));
    for (let d = 0; d <= 8; d++) for (let y = 0; y <= 20; y++) if (d + y) {
        const g = vm.runInNewContext(`let score={correct:${d},wrong:${y}};${govde};calculateStars()`);
        ol(g === M.yildiz(d, y), `yıldız ${d}/${y}: motor ${g}, oyun ${M.yildiz(d, y)}`);
    }
}
// robotlar: bilen hep 3 yıldız; rastgele basan takılmaz ve çoğunlukla 1 yıldız; her soruda en çok bir kez yanılan çocuk da bitirir
for (let b = 1; b <= 8; b++) {
    const say3 = [0, 0, 0, 0], N = 2000;
    for (let t = 0; t < N; t++) {
        const R = M.rastgele(7000 * b + t), T = M.turKur(b, R), U = M.turKur(b, R);
        do { ol(T.sec(T.soru.yanit) === 'dogru', 'bilen'); ol(T.sec(T.soru.yanit) === 'kilitli', 'ikinci dokunuş sayılmaz'); } while (T.ileri());
        ol(T.dogru === 6 && T.yanlis === 0 && M.yildiz(T.dogru, T.yanlis) === 3 && T.bitti, 'bilen 3 yıldız');
        let adim = 0;
        for (;;) {
            if (++adim > 400) { ol(false, 'rastgele robot takıldı'); break; }
            const r = U.sec(U.soru.secenek[Math.floor(R() * U.soru.secenek.length)]);
            if (r === 'yanlis') ol(U.denenen.size === new Set(U.denenen).size, 'yanlış');
            if (r === 'dogru' && !U.ileri()) break;
        }
        ol(U.yanlis <= 6 * (M.BOLUMLER[b - 1].secenek - 1), 'aynı yanlış yeniden sayılmaz');
        say3[M.yildiz(U.dogru, U.yanlis)]++;
    }
    console.log(`rastgele robot b${b}: 1 yıldız % ${(100 * say3[1] / N).toFixed(1)} · 2 yıldız % ${(100 * say3[2] / N).toFixed(1)} · 3 yıldız % ${(100 * say3[3] / N).toFixed(1)}`);
    ol(say3[1] / N > 0.85 && say3[3] / N < 0.01, `b${b}: karalama kazandırıyor`);
}
// göz saymak
{
    const T = M.turKur(3, M.rastgele(5)), L = M.sayilacak(T.soru);
    L.forEach((i, k) => ol(T.say(i) === k + 1, 'sırayla sayar'));
    ol(!L.length || T.say(L[0]) === 0, 'sayılan göz yeniden sayılmaz'); ol(T.say(M.gozler(T.soru).indexOf('x')) === 0, 'boşalan göz sayılmaz');
    const K = M.turKur(5, M.rastgele(5)); ol(!K.acik && K.kapakAc() && !K.kapakAc() && K.acik && K.yanlis === 0, 'panjur açmak yanlış sayılmaz');
}
console.log(hata ? `${hata} HATA / ${say} denetim` : `TAMAM: ${say} denetim`);
process.exit(hata ? 1 : 0);
