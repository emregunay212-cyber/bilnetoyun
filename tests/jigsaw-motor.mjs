/* Jigsaw kural testi (tarayıcısız): node tests/jigsaw-motor.mjs
   Yıldız SON PARÇA konduğu anda yazılır: eskiden 600 ms sonra yazılıyordu, o arada ana sayfaya dönen çocuk yıldızını yitiriyordu.
   Bir kez yazılır, eski yıldızı düşürmez, konfeti bir kez atılır, sıradaki bölüm kendiliğinden gelir. */
import assert from 'node:assert/strict';
import { sahteHub, tohumlu } from './helpers/sahte-hub.mjs';

const kur = (rnd) => sahteHub('jigsaw', 'Jigsaw', { rnd });
const parcalar = (h) => h.alan().querySelectorAll('.jig-piece');
const kutular = (h) => h.alan().querySelectorAll('.jig-cell');
function koy(h, p) { const n = Math.sqrt(kutular(h).length); h.tikla(p); h.tikla(kutular(h)[+p.dataset.row * n + +p.dataset.col]); }
function yanlisKoy(h) { const p = parcalar(h)[0], n = Math.sqrt(kutular(h).length), dogru = +p.dataset.row * n + +p.dataset.col; h.tikla(p); h.tikla(kutular(h)[(dogru + 1) % (n * n)]); }
const bitir = (h) => { while (parcalar(h).length) koy(h, parcalar(h)[0]); };

for (const b of [1, 2, 3]) {
    const h = kur(tohumlu(b)).oyna(b);
    while (parcalar(h).length > 1) koy(h, parcalar(h)[0]);
    assert.equal(h.yildiz(b), 0, `${b}. bölüm: son parçadan önce yıldız yok`);
    koy(h, parcalar(h)[0]);
    assert.equal(h.yildiz(b), 3, `${b}. bölüm: yıldız son parçada, beklemeden yazıldı`);
    h.cik();                                                     // çocuk hemen ana sayfaya döndü
    h.ilerle(5000);
    assert.equal(h.yildiz(b), 3);
    assert.deepEqual(h.say.yazilan, [[b, 3]], `${b}. bölüm: yıldız bir kez yazıldı`);
}

{   // Beklenirse: konfeti bir kez, sıradaki bölüm kendi gelir
    const h = kur(tohumlu(9)).oyna(1);
    bitir(h);
    h.ilerle(1000);
    assert.equal(h.say.konfeti, 1, 'konfeti bir kez');
    h.ilerle(2000);
    assert.equal(h.GameEngine.getCurrentLevel(), 2);
    assert.equal(kutular(h).length, 9);
    assert.deepEqual(h.say.yazilan, [[1, 3]]);
}

{   // Eski yıldız düşmez
    const h = kur(tohumlu(4)).oyna(1);
    bitir(h); h.cik();
    h.oyna(1); for (let i = 0; i < 6; i++) yanlisKoy(h); bitir(h);
    assert.equal(h.yildiz(1), 3, '6 yanlışla yeniden oynamak kayıtlı 3 yıldızı düşürmez');
}

{   // Rastgele basan: 3 yıldız pratikte yok (yalnız 4 parçalı ilk bölümde şansla, en çok %6)
    const rnd = tohumlu(77), uc = { 1: 0, 2: 0, 3: 0 }, N = { 1: 400, 2: 60, 3: 40 }, h = kur(rnd);
    for (const b of [1, 2, 3]) for (let i = 0; i < N[b]; i++) {
        h.oyna(b); h.say.yazilan.length = 0;
        for (let g = 0; g < 5000 && parcalar(h).length; g++) { const p = parcalar(h), k = kutular(h); h.tikla(p[Math.floor(rnd() * p.length)]); h.tikla(k[Math.floor(rnd() * k.length)]); }
        if (h.say.yazilan[0][1] === 3) uc[b]++;
        h.cik();
    }
    assert.ok(uc[1] <= N[1] * 0.06 && uc[2] === 0 && uc[3] === 0, 'rastgele basan 3 yıldız: ' + JSON.stringify(uc));
    console.log(`Tamam: 3 bölümde yıldız son parçada; rastgele basan ${JSON.stringify(N)} oyunda 3 yıldız ${JSON.stringify(uc)}`);
}
