// js/oyun-oku.js: yalnız cihazın kendi Türkçe sesiyle okur, ses kapalıyken susar. Tarayıcısız.
import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert/strict';
const kod = fs.readFileSync(new URL('../js/oyun-oku.js', import.meta.url), 'utf8');
function kur(sesler, { ses = true, gizli = false, api = true } = {}) {
    const soylenen = [], D = {}, S = { getVoices: () => sesler, speak: (u) => soylenen.push(u), cancel: () => soylenen.push('sus'), addEventListener: (a, f) => { D[a] = f; } };
    const g = { SpeechSynthesisUtterance: function (t) { this.text = t; }, AudioManager: { isEnabled: () => ses },
        document: { hidden: gizli, addEventListener: (a, f) => { D[a] = f; }, removeEventListener: (a) => { delete D[a]; }, createElement: () => { const L = {}; return { L, setAttribute() {}, addEventListener: (a, f) => { L[a] = f; }, isConnected: true }; } } };
    if (api) g.speechSynthesis = S;
    g.window = g; vm.runInNewContext(kod, g);
    return { O: g.OyunOku, soylenen, D, g };
}
const yerel = { lang: 'tr-TR', localService: true, name: 'yerel' }, uzak = { lang: 'tr-TR', localService: false }, en = { lang: 'en-US', localService: true };
let k = kur([en, uzak, yerel]);
assert.equal(k.O.soyle('Üç elma'), true); const u = k.soylenen.at(-1);
assert.deepEqual([u.text, u.voice.name, u.lang], ['Üç elma', 'yerel', 'tr-TR']);
assert.equal(k.O.soyle(''), false);
for (const [ad, ses, sec] of [['yalnız uzak ses', [uzak, en], {}], ['ses kapalı', [yerel], { ses: false }], ['sekme gizli', [yerel], { gizli: true }], ['API yok', [yerel], { api: false }]]) {
    k = kur(ses, sec); assert.equal(k.O.soyle('a'), false, ad); assert.ok(!k.soylenen.some((x) => x.text), ad); k.O.sus();
}
// Ses listesi sonradan gelir → düğme görünür olur, basınca O ANKİ metni okur
const liste = []; k = kur(liste); let metin = 'bir'; const d = k.O.dugme(() => metin);
assert.equal(d.hidden, true); liste.push(yerel); k.D.voiceschanged(); assert.equal(d.hidden, false);
metin = 'iki'; d.L.click(); assert.equal(k.soylenen.at(-1).text, 'iki');
k.g.document.hidden = true; k.D.visibilitychange(); assert.equal(k.soylenen.at(-1), 'sus');
// Sayfaya hiç dokunulmadan (oyun kendi bağlantısıyla açıldı) tarayıcı okumaz → ilk dokunuşta bir kez okunur
k = kur([yerel]); k.O.soyle('Kırmızıyı bul'); k.soylenen.at(-1).onerror({ error: 'interrupted' }); assert.equal(k.D.pointerup, undefined);
k.soylenen.at(-1).onerror({ error: 'not-allowed' }); k.D.pointerup(); assert.equal(k.soylenen.at(-1).text, 'Kırmızıyı bul'); assert.equal(k.D.pointerup, undefined);
k = kur([yerel]); k.O.soyle('eski'); k.soylenen.at(-1).onerror({ error: 'not-allowed' }); k.O.sus(); k.D.pointerup(); assert.equal(k.soylenen.at(-1), 'sus', 'oyun kapandıysa eski söz okunmaz');
console.log('oyun-oku: tamam');
