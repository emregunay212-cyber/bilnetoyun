/* Eğim: ad kutusu ve oyun tuşları (tarayıcısız): node tests/egim-motor.mjs
   Sonuç kartında yazılan ad eksiksiz çıkar: eskiden sayfadaki tuş dinleyicisi A, D ve boşluğu oyuna alıyor,
   "Ada Aydın Demir" yazan çocuğun kutusunda "yınemir" kalıyordu. Oyun sürerken aynı tuşlar topu yönetmeye devam eder. */
import assert from 'node:assert/strict';
import { sahteHub, tohumlu } from './helpers/sahte-hub.mjs';

const ADIM = 1000 / 60;
const tus = (h, el, key, tur = 'keydown') => h.olay(el, tur, { key, code: key === ' ' ? 'Space' : 'Key' + key.toUpperCase() });
const kart = (h) => h.alan().querySelector('.eg-modal');
function yanana(h) { for (let i = 0; i < 60 * 120 && !kart(h); i++) h.ilerle(ADIM); assert.ok(kart(h), 'sonuç kartı açıldı'); }

const h = sahteHub('egim', 'Egim', { rnd: tohumlu(5) }).oyna();
h.ilerle(3100);
for (const k of ['a', 'D', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp']) {
    assert.ok(tus(h, h.belge, k), `oyunda "${k}" oyunun tuşu (sayfa kaymaz)`);
    tus(h, h.belge, k, 'keyup');
}
yanana(h);
assert.ok(Number(h.depo['egim-best']) > 0, 'rekor yazıldı');

h.tikla(kart(h).querySelector('#eg-btn-save'));
const kutu = kart(h).querySelector('#eg-name-input');
assert.ok(kutu, 'ad kutusu açıldı');
for (const ad of ['Ada Aydın Demir', 'DADA dada', 'Çağrı Şahin']) {
    const kalan = [...ad].filter((c) => { const yutuldu = tus(h, kutu, c); tus(h, kutu, c, 'keyup'); return !yutuldu; }).join('');
    assert.equal(kalan, ad, 'kutuda kalan yazı');
}
assert.ok(!tus(h, kart(h).querySelector('#eg-btn-restart'), ' '), 'kartın düğmesine Boşluk ile basılabilir');

// Kutuya yazıldıktan sonra yeni koşu: tuşlar yine topu yönetir
h.tikla(kart(h).querySelector('#eg-btn-restart'));
assert.equal(kart(h), null);
h.ilerle(3100);
assert.ok(tus(h, h.belge, 'a') && tus(h, h.belge, ' '));
h.cik();

// Kumanda gerçekten işliyor: sağa yaslanan top, hiç dokunulmayandan başka yerde biter (aynı yol)
const mesafe = (tuslar) => {
    const o = sahteHub('egim', 'Egim', { rnd: tohumlu(12) }).oyna();
    o.ilerle(3100); tuslar.forEach((k) => tus(o, o.belge, k)); yanana(o);
    return Number(o.depo['egim-best']);
};
assert.notEqual(mesafe(['d', ' ']), mesafe([]));
console.log('Tamam: ad kutusunda A, D ve boşluk yazılıyor; oyunda aynı tuşlar topu yönetiyor');
