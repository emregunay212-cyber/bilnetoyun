/* ============================================
   Sayı Sayma (Sayı Treni) — kural ve soru testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • her bölümden 2000 soru: yanıt aralıkta ve biletlerde bir kez, biletler farklı, 1'in altında değil, yakın sayılar (±1, ±2)
     • aynı sayı arka arkaya gelmez; doğru bilet her yere eşit düşer, hep en büyük ya da en küçük değildir
     • ver: peronda N+2 ya da N+3 yük · topla: iki vagon en çok beşer yolcu · cikar: 1-4 yolcu iner, en az biri kalır
     • ilk soru iki tavşan (gösteren elin sorusu); yönergeler en çok altı sözcük, sayıdan sonra çoğul eki yok
     • birebir eşleme: aynı yolcu iki kez sayılmaz; sönük bilet ve aynı yükle ikinci zil yeni yanlış saymaz
     • kusursuz robot hep 3 yıldız; rastgele basan robot takılmadan biter ve 1 yıldız alır
   Çalıştırma: node tests/sayi-sayma-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const M = createRequire(import.meta.url)('../js/games/sayi-sayma-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else if (++hata <= 25) console.error('  ✗ ' + ne); };
const R = M.rastgele(20261224);
const BEKLENEN = [['say', 1, 3, 3], ['say', 2, 5, 3], ['ver', 2, 6, 0], ['say', 5, 10, 4], ['topla', 3, 10, 4], ['cikar', 1, 9, 4]];

bak(M.BOLUMLER.length === 6 && M.SORU === 5, 'altı bölüm, beşer soru');
for (let b = 1; b <= 6; b++) {
    const [tur, az, cok, secenek] = BEKLENEN[b - 1], yer = [0, 0, 0, 0], sira = [0, 0, 0, 0], gorulen = new Set();
    let onceki = null;
    for (let t = 0; t < 400; t++) {
        const T = M.turKur(b, R);
        bak(T.sorular.length === 5, `B${b}: beş soru`);
        T.sorular.forEach((S, i) => {
            const n = S.yanit, ad = `B${b} "${n}" [${S.secenek}]`;
            gorulen.add(n);
            bak(S.tur === tur && n >= az && n <= cok, `${ad}: tür ve aralık`);
            bak(i === 0 || n !== onceki, `${ad}: aynı sayı arka arkaya`);
            onceki = n;
            bak(S.secenek.length === secenek && new Set(S.secenek).size === secenek, `${ad}: ${secenek} farklı bilet`);
            if (secenek) {
                bak(S.secenek.filter((x) => x === n).length === 1, `${ad}: doğru bilet bir kez`);
                bak(S.secenek.every((x) => Number.isInteger(x) && x >= 1 && x <= 12), `${ad}: 1-12`);
                bak(S.secenek.every((x) => Math.abs(x - n) <= 2 || (n === 1 && x === 4)), `${ad}: yakın sayılar`);
                yer[S.secenek.indexOf(n)]++;
                sira[[...S.secenek].sort((x, y) => x - y).indexOf(n)]++;
            }
            const soz = M.metin(S);
            bak(soz.split(' ').length <= 6 && !/\d+ \S+l[ae]r\b/.test(soz), `${ad}: yönerge "${soz}"`);
            bak(!/undefined|NaN/.test(soz + M.okunus(S)), `${ad}: okunuş "${M.okunus(S)}"`);
            if (tur === 'say') bak(S.yolcu.length === n && n <= S.koltuk, `${ad}: yolcu = yanıt, koltuğa sığar`);
            if (tur === 'ver') bak(S.peron - n >= 2 && S.peron - n <= 3 && S.peron <= S.koltuk, `${ad}: peronda ${S.peron}`);
            if (tur === 'topla') bak(S.a + S.b === n && S.a >= 1 && S.b >= 1 && S.a <= 5 && S.b <= 5 && S.yolcu.length === n, `${ad}: ${S.a} + ${S.b}`);
            if (tur === 'cikar') bak(S.a - S.b === n && S.b >= 1 && S.b <= 4 && S.a >= 3 && S.a <= 10 && S.yolcu.length === S.a && S.a <= S.koltuk, `${ad}: ${S.a} − ${S.b}`);
        });
        if (b === 1) bak(T.sorular[0].yanit === 2 && T.sorular[0].yolcu.every((h) => h === 'tavsan'), 'ilk soru iki tavşan');
    }
    bak(gorulen.size === cok - az + 1, `B${b}: aralığın bütün sayıları sorulur (${[...gorulen].sort((x, y) => x - y)})`);
    if (secenek) {
        for (let k = 0; k < secenek; k++) bak(Math.abs(yer[k] / 2000 - 1 / secenek) < 0.05, `B${b}: doğru bilet ${k + 1}. yerde %${(yer[k] / 20).toFixed(0)}`);
        for (let k = 0; k < secenek; k++) bak(sira[k] / 2000 < 0.6, `B${b}: doğru bilet büyüklükte hep ${k + 1}. (%${(sira[k] / 20).toFixed(0)})`);
    }
}

// birebir eşleme ve tek sayılan yanlış
{
    const T = M.turKur(4, R), S = T.soru, yanlis = S.secenek.filter((n) => n !== S.yanit);
    bak(T.say(0) === 1 && T.say(0) === 0 && T.say(3) === 2 && T.sayilan.length === 2, 'aynı yolcu iki kez sayılmaz');
    bak(T.sec(yanlis[0]) === 'yanlis' && T.sec(yanlis[0]) === 'ayni' && T.yanlis === 1 && !T.ipucuVar(), 'sönük bilet yeniden yanlış saymaz');
    bak(T.sec(yanlis[1]) === 'yanlis' && T.ipucuVar(), 'ikinci yanlışta ipucu');
    bak(T.sec(99) === 'kilitli' && T.ileri() === true && T.no === 0, 'bilinmeden ilerlemez');
    bak(T.sec(S.yanit) === 'dogru' && T.sec(S.yanit) === 'kilitli' && T.dogru === 1 && T.say(1) === 0, 'doğrudan sonra kilitli');
    bak(T.ileri() === true && T.no === 1 && T.denenen.size === 0 && T.sayilan.length === 0, 'sıradaki soru temiz başlar');
}
{
    const T = M.turKur(3, R), n = T.soru.yanit;
    bak(T.zil() === 'bos' && T.yanlis === 0, 'boş vagonda zil yanlış değil');
    for (let i = 0; i < n + 1; i++) bak(T.yukle(i) === i + 1, 'yükleme sırayla sayar');
    bak(T.yukle(0) === 0 && T.yukle(99) === 0, 'aynı yük iki kez yüklenmez');
    bak(T.zil() === 'yanlis' && T.zil() === 'ayni' && T.yanlis === 1, 'aynı yükle ikinci zil yeni yanlış değil');
    bak(T.indir(0) && !T.indir(0) && T.vagonda.length === n && T.zil() === 'dogru', 'fazlası iner, zil doğru');
}

// robotlar
function oyna(b, kusursuz) {
    const T = M.turKur(b, R);
    let adim = 0;
    do {
        while (!T.bilindi && ++adim < 5000) {
            const S = T.soru;
            if (S.tur !== 'ver') { T.sec(kusursuz ? S.yanit : S.secenek[Math.floor(R() * S.secenek.length)]); continue; }
            if (kusursuz) { for (let i = 0; i < S.yanit; i++) T.yukle(i); T.zil(); continue; }
            const i = Math.floor(R() * (S.peron + 1));      // yüklerden biri ya da zil
            if (i === S.peron) T.zil(); else if (!T.yukle(i)) T.indir(i);
        }
    } while (T.ileri() && adim < 5000);
    return { adim, bitti: T.bitti, y: M.yildiz(T.dogru, T.yanlis) };
}
for (let b = 1; b <= 6; b++) {
    const K = Array.from({ length: 200 }, () => oyna(b, true)), Z = Array.from({ length: 1000 }, () => oyna(b, false));
    bak(K.every((o) => o.bitti && o.y === 3), `B${b}: kusursuz robot 3 yıldız`);
    bak(Z.every((o) => o.bitti), `B${b}: rastgele robot takılmadan biter`);
    const bir = Z.filter((o) => o.y === 1).length / 10, uc = Z.filter((o) => o.y === 3).length / 10;
    bak(bir >= 85 && uc < 2, `B${b}: rastgele robot 1 yıldız: %${bir}, 3 yıldız: %${uc}`);
    console.log(`  B${b} rastgele robot: 1 yıldız %${bir.toFixed(1)} · 3 yıldız %${uc.toFixed(1)} · en uzun ${Math.max(...Z.map((o) => o.adim))} dokunuş`);
}
// yıldız hesabı gerçek motorla aynı
{
    const kod = readFileSync(new URL('../js/engine.js', import.meta.url), 'utf8');
    bak(/accuracy >= 0\.95\) return 3/.test(kod) && /accuracy >= 0\.7\) return 2/.test(kod), 'yıldız eşikleri js/engine.js ile aynı');
}
bak(M.sayiSoz(10) === 'on' && M.sayiSoz(4) === 'dört' && M.okunus({ tur: 'cikar', a: 6, b: 2 }) === 'altı yolcu vardı, iki yolcu indi. Kaç yolcu kaldı?', 'sayı okunuşu');

console.log(hata ? `✗ ${hata} hata, ${gecen} geçti` : `✓ ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
