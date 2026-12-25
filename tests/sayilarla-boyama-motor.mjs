/* Sayılarla Boyama kural testi (tarayıcısız): node tests/sayilarla-boyama-motor.mjs
   Bir numaranın son kutusu boyanınca sıradaki boyanmamış numara kendiliğinden seçilir: eskiden seçim biten numarada kalıyor,
   2'lere dokunan çocuk hepsinden "yanlış" alıyordu. Bakmadan karalayana kolaylık olmaz: çizgi numara bitince durur, yeni
   numarada ancak o numaranın bir kutusundan başlar. */
import assert from 'node:assert/strict';
import { sahteHub, tohumlu } from './helpers/sahte-hub.mjs';

const kur = (rnd) => sahteHub('sayilarla-boyama', 'SayilarlaBoyama', { rnd });
const kutular = (h, ek = '') => h.alan().querySelectorAll('.sbn-cell:not(.sbn-empty)' + ek);
const bos = (h) => kutular(h).filter((k) => k.dataset.colored === 'false');
const secili = (h) => { const s = h.alan().querySelectorAll('.sbn-swatch').filter((x) => x.classList.contains('active')); assert.equal(s.length, 1, 'tek numara seçili'); return s[0].dataset.num; };
const palet = (h, n) => h.alan().querySelector(`.sbn-swatch[data-num="${n}"]`);
const bas = (h, k) => h.olay(k, 'pointerdown', { pointerId: 1 });
const kay = (h, k) => { h.ustunde(k); h.olay(h.alan().querySelector('.sbn-grid'), 'pointermove', { pointerId: 1, clientX: 0, clientY: 0 }); };
const kalk = (h) => h.olay(h.alan(), 'pointerup', { pointerId: 1 });
const dokun = (h, k) => { bas(h, k); kalk(h); };
const boyali = (k) => k.dataset.colored === 'true';
const RESIM = kur().oyun.levels.length;
assert.equal(RESIM, 6);

for (let b = 1; b <= RESIM; b++) {   // Palete hiç dokunmadan, hep seçili numaranın kutularına basan çocuk resmi kusursuz bitirir
    const h = kur().oyna(b), sira = [secili(h)];
    while (h.durum() === 'PLAYING') {
        const n = secili(h), kalan = bos(h).filter((k) => k.dataset.num === n);
        assert.ok(kalan.length, `${b}. resim: seçili ${n} numarada boyanacak kutu kaldı`);
        assert.deepEqual(kutular(h).filter((k) => k.classList.contains('sbn-hint')), kalan, `${b}. resim: parlayan kutular seçili numaranın`);
        if (sira.at(-1) !== n) sira.push(n);
        dokun(h, kalan[0]);
    }
    assert.deepEqual(sira, h.alan().querySelectorAll('.sbn-swatch').map((s) => s.dataset.num), `${b}. resim: numaralar palet sırasıyla geldi`);
    assert.equal(h.GameEngine.getScore().wrong, 0);
    assert.deepEqual(h.say.yazilan, [[b, 3]], `${b}. resim: yıldız bir kez`);
}

{   // Sırayı çocuk bozarsa: en büyükten sonra başa sarar, biten numara seçilmez
    const h = kur().oyna(4);                                             // Balık: 1, 2, 3
    h.tikla(palet(h, 3));
    bos(h).filter((k) => k.dataset.num === '3').forEach((k) => dokun(h, k));
    assert.equal(secili(h), '1', '3 bitti → başa, 1');
    bos(h).filter((k) => k.dataset.num === '1').forEach((k) => dokun(h, k));
    assert.equal(secili(h), '2', '1 bitti → 2');
    h.tikla(palet(h, 2));
    bos(h).forEach((k) => dokun(h, k));
    assert.deepEqual(h.say.yazilan, [[4, 3]]);
}

for (let b = 1; b <= RESIM; b++) {   // Tek çizgi iki numarayı boyamaz; numaralara bakmadan bütün kâğıdı karalayan resmi bitiremez
    const h = kur().oyna(b), hepsi = kutular(h), ilk = hepsi.find((k) => k.dataset.num === '1');
    const karala = () => { bas(h, ilk); hepsi.forEach((k) => kay(h, k)); hepsi.forEach((k) => kay(h, k)); kalk(h); };
    karala();
    assert.ok(hepsi.every((k) => boyali(k) === (k.dataset.num === '1')), `${b}. resim: çizgi 1'ler bitince durdu`);
    assert.equal(secili(h), '2');
    for (let i = 0; i < 5; i++) karala();
    assert.ok(hepsi.every((k) => boyali(k) === (k.dataset.num === '1')) && h.durum() === 'PLAYING', `${b}. resim: karalamak 2'leri boyamaz`);
    // Yeni numaranın kutusundan başlayan çizgi eskisi gibi boyar
    const iki = hepsi.filter((k) => k.dataset.num === '2');
    bas(h, iki[0]); kay(h, iki[1]); kay(h, hepsi[0]); kay(h, iki[2]); kalk(h);
    assert.ok(iki.slice(0, 3).every(boyali), `${b}. resim: 2'den başlayan çizgi boyuyor`);
}

{   // Rastgele dokunan 3 yıldız alamaz
    const rnd = tohumlu(5), h = kur(rnd), N = 20, yildiz = { 1: 0, 2: 0, 3: 0 };
    for (let b = 1; b <= RESIM; b++) for (let i = 0; i < N; i++) {
        h.oyna(b); h.say.yazilan.length = 0;
        const hedef = [...kutular(h), ...h.alan().querySelectorAll('.sbn-swatch')];
        while (h.durum() === 'PLAYING') { const k = hedef[Math.floor(rnd() * hedef.length)]; if (k.dataset.r) dokun(h, k); else h.tikla(k); }
        yildiz[h.say.yazilan[0][1]]++;
        h.cik();
    }
    assert.equal(yildiz[3], 0, 'rastgele dokunan 3 yıldız: ' + JSON.stringify(yildiz));
    console.log(`Tamam: ${RESIM} resimde sıradaki numara kendi geliyor; rastgele dokunan ${RESIM * N} oyunda yıldız ${JSON.stringify(yildiz)}`);
}
