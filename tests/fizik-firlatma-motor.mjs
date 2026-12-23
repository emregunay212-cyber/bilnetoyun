/* ============================================
   Fizik Fırlatma — motor ve bölüm testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
   Eski oyunda kutular düşmüyor, köprüler havada duruyordu. Burada her bölüm için:
     • atıştan önce hiçbir şey kıpırdamaz (yığınlar kendiliğinden devrilmez)
     • kayıtlı çözüm bölümün `atis` hakkı içinde bütün yıldızları toplar (3 yıldız gerçekten alınabilir)
     • rastgele sayılmayacak bir pay: kaba bir açı/kuvvet taramasında atışların en az %10'u yıldız getirir
     • her atış biter, konumlar sonlu kalır, hiçbir kutu zemine batmaz
   Ayrıca: aynı atış aynı sonuç, nişan çizgisi = gerçek uçuş, Ay'da daha uzağa gider.
   Çalıştırma: node tests/fizik-firlatma-motor.mjs   (npm run test:fizik içinde)
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/fizik-firlatma/js/motor.js'), BOLUMLER = gerek('../games/fizik-firlatma/js/bolumler.js');

// bölüm → atışlar [açı, kuvvet]
const COZUM = [[[5, 65]], [[11, 100]], [[5, 65]], [[29, 70], [5, 55]], [[14, 95]], [[5, 55]], [[23, 75]], [[5, 90]], [[29, 95]], [[5, 65]], [[17, 100], [11, 95]], [[74, 100], [11, 60]]];
let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const sonlu = (D) => D.kutular.every((k) => Number.isFinite(k.x + k.y + k.a)) && D.yildizlar.every((s) => Number.isFinite(s.x + s.y));
const toplanan = (D) => D.yildizlar.filter((s) => s.alindi).length;
/** Atar ve her şey durana kadar ilerletir; süreyi (sn) döndürür */
function at(D, [aci, kuvvet]) {
    M.at(D, aci, kuvvet);
    let n = 0;
    while (n < 1800 && (n < 10 || !M.durgun(D))) { M.adim(D); n++; }
    return n * M.DT;
}

bak(BOLUMLER.length === 12 && COZUM.length === 12, '12 bölüm ve 12 çözüm olmalı');
BOLUMLER.forEach((b, i) => {
    const ad = `${i + 1}. ${b.ad}`;
    const D = M.kur(b), once = D.kutular.map((k) => [k.x, k.y, k.a]);
    D.kutular.forEach((k) => { k.uyur = false; });          // uykudan uyandır: gerçekten dengede mi
    for (let n = 0; n < 240; n++) M.adim(D);
    const kayma = Math.max(...D.kutular.map((k, j) => Math.hypot(k.x - once[j][0], k.y - once[j][1]) + Math.abs(k.a - once[j][2])));
    bak(kayma < 0.05 && toplanan(D) === 0, `${ad}: atış yokken kıpırdadı (${kayma.toFixed(3)})`);

    // kayıtlı çözüm; kayan nokta farkına karşı bir derece / bir kuvvet yanı da denenir
    const coz = [0, 1, -1].flatMap((da) => [0, 1, -1].map((dp) => COZUM[i].map(([a, p]) => [a + da, Math.min(100, p + dp)])));
    bak(COZUM[i].length <= b.atis, `${ad}: çözüm ${COZUM[i].length} atış, hak ${b.atis}`);
    bak(coz.some((A) => { const E = M.kur(b); A.forEach((v) => at(E, v)); return toplanan(E) === b.yildizlar.length; }), `${ad}: kayıtlı çözüm bütün yıldızları toplamıyor`);

    let yildizli = 0, hepsi = 0, uzun = 0, bozuk = 0;
    for (let a = 10; a <= 70; a += 6) for (let p = 40; p <= 100; p += 10) {
        const E = M.kur(b), sn = at(E, [a, p]);
        hepsi++; if (toplanan(E)) yildizli++;
        uzun = Math.max(uzun, sn);
        if (!sonlu(E) || E.palamut || E.kutular.some((k) => Math.min(...M.kose(k).map((q) => q[1])) < -0.12)) bozuk++;
    }
    bak(yildizli / hepsi >= 0.1, `${ad}: atışların yalnız %${Math.round(yildizli / hepsi * 100)}'i yıldız getiriyor`);
    bak(bozuk === 0, `${ad}: ${bozuk} atışta palamut bitmedi, kutu battı ya da konum bozuldu`);
    bak(uzun < 15, `${ad}: en uzun atış ${uzun.toFixed(1)} sn`);
});

const iki = [0, 1].map(() => { const D = M.kur(BOLUMLER[6]); at(D, [23, 75]); return JSON.stringify(D.kutular.map((k) => [k.x, k.y, k.a])); });
bak(iki[0] === iki[1], 'aynı atış iki kez aynı sonucu vermedi');

const bos = { g: 1, kutular: [], yildizlar: [] };
for (const [b, a, p] of [[bos, 45, 70], [bos, 20, 100], [{ ...bos, g: 0.38 }, 60, 55]]) {
    const cizgi = M.yol(b, a, p, 9, 7), D = M.kur(b);
    M.at(D, a, p);
    const fark = Math.max(...cizgi.map(([x, y]) => { for (let n = 0; n < 7; n++) M.adim(D); return Math.hypot(D.palamut.x - x, D.palamut.y - y); }));
    bak(fark < 0.02, `nişan çizgisi uçuştan ${fark.toFixed(3)} birim sapıyor (${a}°, ${p})`);
}
const menzil = (g) => M.yol({ ...bos, g }, 45, 60, 3000, 1).at(-1)[0];
bak(menzil(0.38) > menzil(1) * 1.8, "Ay'da palamut belirgin biçimde uzağa gitmeli");

console.log(hata ? `✗ ${hata} hata, ${gecen} geçti` : `✓ ${gecen} denetim geçti (${BOLUMLER.length} bölüm, bölüm başına 77 atış)`);
process.exit(hata ? 1 : 0);
