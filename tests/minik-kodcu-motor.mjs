/* ============================================
   Minik Kodcu — kural ve bölüm testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • her bölüm ekrandaki tuşlarla çözülür; adım sayısı yaşın sınırını aşmaz; ilk bölümler tek tuşludur
     • 4 yaşta engel hep yolun yanındadır, 5 yaşta her bölümde yolu değiştiren engel ya da hediye vardır
     • yanlış yön (engel, yol dışı, tahta dışı) başa döndürür ve hediyeleri yerine koyar; yolda geri yürümek döndürmez
     • ileri bölümlerde dost yok, fındık toplanır; son fındıkta biter
     • hediyesiz varan Zıp başa dönmez, dost bekler · ipucunu izleyen her çocuk bitirir · her bölümde yanlış yapılabilen her tuş denenir
   Çalıştırma: node tests/minik-kodcu-motor.mjs   (--tablo bölümleri döker)
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/minik-kodcu-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const EN_COK = { 3: 3, 4: 9, 5: 14 }, TERS = { U: 'D', D: 'U', L: 'R', R: 'L' };

for (const yas of [3, 4, 5]) {
    const n = M.say(yas);
    bak(n >= 8, `${yas} yaş: en az sekiz bölüm`);
    for (let b = 0; b < n; b++) {
        const ad = `${yas} yaş ${b + 1}. bölüm`, T = M.kur(yas, b), H = M.YASLAR[yas].bolum[b].h, C = T.cozum();
        bak(H.every((s) => s.length === H[0].length && /^[SH.#egf]+$/.test(s)), `${ad}: harita düzgün`);
        bak(H.join('').split('S').length === 2 && (H.join('').split('H').length === 2) !== T.findik && T.findik === /f/.test(H.join('')), `${ad}: bir başlangıç; ya bir dost ya fındık`);
        bak(T.hediyeler.length <= 4, `${ad}: en çok dört şey toplanır`);
        if (b < 5) bak(!T.findik, `${ad}: ilk beş bölümde dosta gidilir`);
        if (b === n - 1) bak(T.findik, `${ad}: son bölümde fındık toplanır`);
        bak(T.en <= 5 && T.boy <= 4, `${ad}: küçük ekrana sığar (en çok 5 × 4)`);
        bak(C && C.length <= EN_COK[yas], `${ad}: çözülür, en çok ${EN_COK[yas]} adım (${C && C.length})`);
        if (!C) continue;
        if (process.argv.includes('--tablo')) console.log(`${ad}: ${C.join('')}  tuş ${T.tuslar.join('')}  dost ${T.dostAdi}`);
        if (yas === 3) bak(T.tuslar.length <= 2 && C.every((y) => T.tuslar.includes(y)), `${ad}: en çok iki tuş`);
        else bak(T.tuslar.length === 4, `${ad}: dört yön`);
        // Çözüm oynanınca varılır; yolun her adımında yanlış tuşlar başa döndürür
        for (let i = 0; i < C.length; i++) {
            const r = T.dene(C[i]);
            bak(r.sonuc === (i === C.length - 1 ? 'vardi' : 'yuru'), `${ad}: ${i + 1}. adım ${r.sonuc}`);
        }
        bak(T.bitti && T.dene('R').sonuc === 'yok' && T.ipucu() === null, `${ad}: bitince tuş saymaz`);
        for (let i = 0; i < C.length; i++) {
            for (const yon of T.tuslar) {
                const D = M.kur(yas, b);
                C.slice(0, i).forEach((y) => D.dene(y));
                const once = [D.x, D.y, D.alinan].join(), r = D.dene(yon);
                if (r.sonuc === 'kaza') bak(D.x === D.bas.x && D.y === D.bas.y && D.alinan === 0 && D.kaza === 1 && !D.bitti, `${ad}: ${yon} kazası başa döndürür`);
                if (r.sonuc === 'iste') bak([D.x, D.y, D.alinan].join() === once && D.kaza === 0, `${ad}: hediyesiz varınca yerinde kalır`);
                if (i && yon === TERS[C[i - 1]]) bak(['yuru', 'vardi'].includes(r.sonuc), `${ad}: yolda geri yürümek hata değil`);
                // Nereye giderse gitsin ipucu bitirtir
                for (let k = 0; k < 30 && !D.bitti; k++) D.dene(D.ipucu());
                bak(D.bitti, `${ad}: ${i}. adımda ${yon} dedikten sonra ipucuyla biter`);
            }
        }
    }
    bak(new Set(M.YASLAR[yas].bolum.map((B) => B.h.join('/'))).size === n, `${yas} yaş: bölümler birbirinden farklı`);
    bak(M.yildiz(yas, 0) === 0 && M.yildiz(yas, n) === 3 && M.yildiz(yas, n - 1) === 2, `${yas} yaş: yıldız ilerlemeyle`);
}
bak([0, 1, 2, 3].every((b) => M.kur(3, b).tuslar.length === 1), '3 yaş: ilk dört bölüm tek tuş');
// 5 yaş: her bölümde engel ya da hediye yolu değiştirir (dosta bomboş dümdüz gidilen bölüm yok)
M.YASLAR[5].bolum.forEach((B, b) => bak(/[eg]/.test(B.h.join('')), `5 yaş ${b + 1}. bölüm: engel ya da hediye var`));
bak(M.YASLAR[4].bolum.every((B) => /e/.test(B.h.join(''))), '4 yaş: her bölümde engel var');

console.log(hata ? `\n${hata} hata, ${gecen} doğru` : `Minik Kodcu motoru: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
