// Patidoku bölümleri (tarayıcısız): 600 tahtanın hepsi kare, her renk bitişik tek parça, tek çözümlü ve tahminsiz çözülür; zorluk sırası geri gitmez.
// Çalıştırma: node tests/patidoku-motor.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const oku = (ad) => readFileSync(new URL(`../games/patidoku/${ad}`, import.meta.url), 'utf8');
vm.runInThisContext(oku('mantik.js')); vm.runInThisContext(oku('bolumler.js'));
const { Logic, LEVELS, DIFF, RATE, PICS } = globalThis;
const hata = [];
const say = (kosul, yazi) => { if (!kosul) hata.push(yazi); };

say(LEVELS.length === 600, `600 bölüm bekleniyordu, ${LEVELS.length} var`);
say(DIFF.length === LEVELS.length && RATE.length === LEVELS.length, 'her bölümün zorluğu yazılı');
say(new Set(LEVELS).size === LEVELS.length, 'aynı tahta iki kez var');
for (const i of PICS) say(LEVELS[i], `resimli bölüm ${i + 1} yok`);

const boylar = {};
LEVELS.forEach((t, i) => {
    const ad = `bölüm ${i + 1}`, b = [...t].map(Number), n = Math.sqrt(b.length);
    say(Number.isInteger(n) && n >= 4 && n <= 10, `${ad}: ${b.length} kare`);
    boylar[n] = (boylar[n] || 0) + 1;
    say(new Set(b).size === n && Math.max(...b) === n - 1, `${ad}: ${n} renk olmalı`);
    for (let r = 0; r < n; r++) {                                  // renk bölgesi tek parça mı
        const kare = b.flatMap((g, k) => (g === r ? [k] : [])), gor = new Set([kare[0]]), sira = [kare[0]];
        while (sira.length) { const k = sira.pop(); for (const q of [k % n ? k - 1 : -1, k % n < n - 1 ? k + 1 : -1, k - n, k + n]) if (b[q] === r && !gor.has(q)) { gor.add(q); sira.push(q); } }
        say(gor.size === kare.length, `${ad}: ${r}. renk kopuk`);
    }
    const coz = Logic.solve(n, b, 2);
    say(coz.length === 1, `${ad}: ${coz.length} çözüm`);
    let verilen = -1;                                              // ilk on bölüm bir sincapla açılır (game.js load)
    if (i < 10) { const s = i * 2 % n; verilen = s * n + coz[0][s]; }
    say(Logic.grade(n, b, verilen), `${ad}: tahmin gerekiyor`);
    if (i) say(DIFF[i] >= DIFF[i - 1], `${ad}: zorluk basamağı geri gidiyor`);
    for (let v = 1; v < 8; v += 3) say(Logic.solve(n, Logic.turn(n, b, v), 2).length === 1, `${ad}: ${v}. dönüşte çözüm bozuluyor`);
});

if (hata.length) { console.error(hata.slice(0, 20).join('\n')); console.error(`✗ ${hata.length} hata`); process.exit(1); }
console.log(`Tamam: ${LEVELS.length} bölüm, tek çözümlü ve tahminsiz; boylar ${Object.entries(boylar).map(([n, a]) => `${n}×${n}: ${a}`).join(', ')}`);
