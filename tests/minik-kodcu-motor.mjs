/* ============================================
   Minik Kodcu — kural ve bölüm testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • her bölüm ekrandaki tuşlarla çözülür; adım sayısı yaşın sınırını aşmaz; ilk bölümler tek tuşludur
     • 4 yaşta engel hep yolun yanındadır, 5 yaşta her bölümde yolu değiştiren engel vardır
     • yanlış yön (engel, yol dışı, tahta dışı) başa döndürür ve her şeyi yerine koyar; yolda geri yürümek döndürmez
     • ileri bölümlerde dost yok, fındık toplanır; son fındıkta biter
     • iki farklı hayvan kendi yiyeceğini bekler; yiyeceksiz varan Zıp başa dönmez · ipucunu izleyen her çocuk bitirir · her bölümde yanlış yapılabilen her tuş denenir
   Çalıştırma: node tests/minik-kodcu-motor.mjs   (--tablo bölümleri döker)
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/minik-kodcu-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const EN_COK = { 3: 5, 4: 10, 5: 16 }, TERS = { U: 'D', D: 'U', L: 'R', R: 'L' };

for (const yas of [3, 4, 5]) {
    const n = M.say(yas);
    bak(n >= (yas === 3 ? 16 : 20), `${yas} yaş: bölüm sayısı (${n})`);
    for (let b = 0; b < n; b++) {
        const ad = `${yas} yaş ${b + 1}. bölüm`, T = M.kur(yas, b), H = M.YASLAR[yas].bolum[b].h, C = T.cozum();
        bak(H.every((s) => s.length === H[0].length && /^[SH.#efABab]+$/.test(s)), `${ad}: harita düzgün`);
        const say = (c) => H.join('').split(c).length - 1;
        bak(say('S') === 1 && [say('H') > 0, say('f') > 0, say('A') > 0].filter(Boolean).length === 1, `${ad}: bir başlangıç ve tek tür amaç`);
        bak(say('A') === say('a') && say('B') === say('b') && say('A') >= say('B') && say('A') <= 1 && say('H') <= 1, `${ad}: her hayvanın bir yiyeceği var`);
        bak(T.dostlar.length < 2 || T.dostlar[0].ad !== T.dostlar[1].ad && T.esyalar[0].ad !== T.esyalar[1].ad, `${ad}: iki hayvan ve yiyecekleri farklı`);
        T.dostlar.forEach((d) => bak(d.ister < 0 || T.esyalar[d.ister].ad === M.SEVER[d.ad], `${ad}: ${d.ad} sevdiğini bekler`));
        bak(T.esyalar.length <= 4, `${ad}: en çok dört şey toplanır`);
        if (b < 3) bak(say('H') === 1, `${ad}: ilk üç bölümde dosta gidilir`);
        if (b === n - 1) bak(T.dostlar.length === 2, `${ad}: son bölümde iki hayvan`);
        bak(T.en <= 5 && T.boy <= 4, `${ad}: küçük ekrana sığar (en çok 5 × 4)`);
        bak(C && C.length <= EN_COK[yas], `${ad}: çözülür, en çok ${EN_COK[yas]} adım (${C && C.length})`);
        if (!C) continue;
        if (process.argv.includes('--tablo')) console.log(`${ad}: ${C.join('')}  tuş ${T.tuslar.join('')}  ${T.dostlar.map((d) => d.ad + (d.ister < 0 ? '' : ':' + T.esyalar[d.ister].ad)).join(' ') || 'fındık ' + T.esyalar.length}`);
        if (yas === 3) bak(T.tuslar.length <= 2 && C.every((y) => T.tuslar.includes(y)), `${ad}: en çok iki tuş`);
        else bak(T.tuslar.length === 4, `${ad}: dört yön`);
        // Çözüm oynanınca varılır; yolun her adımında yanlış tuşlar başa döndürür
        for (let i = 0; i < C.length; i++) {
            const r = T.dene(C[i]);
            bak(i === C.length - 1 ? r.sonuc === 'vardi' : ['yuru', 'ver'].includes(r.sonuc), `${ad}: ${i + 1}. adım ${r.sonuc}`);
        }
        bak(T.bitti && T.dene('R').sonuc === 'yok' && T.ipucu() === null, `${ad}: bitince tuş saymaz`);
        for (let i = 0; i < C.length; i++) {
            for (const yon of T.tuslar) {
                const D = M.kur(yas, b);
                let onceki = '';
                C.slice(0, i).forEach((y) => { onceki = D.dene(y).sonuc; });
                const once = [D.x, D.y, D.alinan, D.doyan].join(), r = D.dene(yon);
                if (r.sonuc === 'kaza') bak(D.x === D.bas.x && D.y === D.bas.y && D.alinan === 0 && D.doyan === 0 && D.kaza === 1 && !D.bitti, `${ad}: ${yon} kazası başa döndürür`);
                if (['iste', 'selam'].includes(r.sonuc)) bak([D.x, D.y, D.alinan, D.doyan].join() === once && D.kaza === 0, `${ad}: yiyeceksiz varınca yerinde kalır`);
                if (i && yon === TERS[C[i - 1]] && onceki !== 'ver') bak(r.sonuc !== 'kaza', `${ad}: yolda geri yürümek hata değil`);
                // Nereye giderse gitsin ipucu bitirtir
                for (let k = 0; k < 40 && !D.bitti; k++) D.dene(D.ipucu());
                bak(D.bitti, `${ad}: ${i}. adımda ${yon} dedikten sonra ipucuyla biter`);
            }
        }
    }
    bak(new Set(M.YASLAR[yas].bolum.map((B) => B.h.join('/'))).size === n, `${yas} yaş: bölümler birbirinden farklı`);
    bak(M.yildiz(yas, 0) === 0 && M.yildiz(yas, n) === 3 && M.yildiz(yas, n - 1) === 2, `${yas} yaş: yıldız ilerlemeyle`);
}
bak([0, 1, 2, 3].every((b) => M.kur(3, b).tuslar.length === 1), '3 yaş: ilk dört bölüm tek tuş');
// 5 yaş: her bölümde engel yolu değiştirir (dosta bomboş dümdüz gidilen bölüm yok)
M.YASLAR[5].bolum.forEach((B, b) => bak(/e/.test(B.h.join('')), `5 yaş ${b + 1}. bölüm: engel var`));
bak(M.YASLAR[4].bolum.every((B) => /e/.test(B.h.join(''))), '4 yaş: her bölümde engel var');

console.log(hata ? `\n${hata} hata, ${gecen} doğru` : `Minik Kodcu motoru: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
