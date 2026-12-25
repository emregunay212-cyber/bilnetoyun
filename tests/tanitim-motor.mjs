/* Tanıtım metni oyunu doğru anlatıyor mu (data/games.json, tarayıcısız): node tests/tanitim-motor.mjs
   Her satır ölçülmüş bir yanlıştır; metin yeniden yazılırken geri gelmesin. Oyun değişip söz doğru olursa satırı silinir. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = process.env.KOK || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { games } = JSON.parse(fs.readFileSync(path.join(KOK, 'data/games.json'), 'utf8'));
const YANLIS = {
    'ritim-kosusu': [[/ritmin|vuruş|ritim duygu|ritim ve zamanlama/i, 'engeller müziğin vuruşuna oturmuyor (869 engelde uyum 0,014)']],
    'harf-tahmin': [[/asmaca/i, 'çocuk sitesi: ürkütücü çağrışım']],
    'kelime-tahmin': [[/aynı anda|yarış/i, 'tahminler sırayla, herkesin kelimesi ayrı'], [/wordle/i, 'başka ürünün adı']],
    egim: [[/eğimli|yokuş/i, 'yol düz, hızı yalnız geçen süre artırır'], [/slope/i, 'başka ürünün adı']],
};
const hata = [];
for (const [slug, L] of Object.entries(YANLIS)) {
    const g = games.find((x) => x.slug === slug);
    for (const alan of ['name', 'short', 'about', 'teaches']) for (const [kalip, neden] of L) if (kalip.test(g[alan])) hata.push(`${slug}.${alan}: "${g[alan].match(kalip)[0]}" (${neden})`);
}
const anahtar = (slug) => games.find((x) => x.slug === slug).anahtar || [];
if (anahtar('ritim-kosusu').includes('geometry')) hata.push('ritim-kosusu.anahtar: "geometry" başka ürünün adı');
assert.deepEqual(hata, []);
assert.ok(anahtar('kelime-tahmin').includes('wordle'), 'çocuk "wordle" yazınca Kelime Tahmin bulunur (görünmeyen arama sözcüğü)');
console.log(`Tamam: ${Object.keys(YANLIS).length} oyunun tanıtımı kuralına uyuyor`);
