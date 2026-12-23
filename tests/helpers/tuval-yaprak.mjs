/* ============================================
   Tuval testleri için: hazır resim yaprağını (damga.png) Node'da çözer — tarayıcı gerekmez.
     const { D, parca } = yaprakOku(kok)      D: TuvalDamgalar tablosu      parca([x, y, en, boy]) → { en, boy, px } (motorun renk biçimi)
   Yalnız bizim yazdığımız PNG'ler: 8 bit, dizinli ya da RGBA, taramasız.
   ============================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

export function yaprakOku(kok) {
    const D = vm.runInNewContext(`${fs.readFileSync(path.join(kok, 'js/games/tuval-damgalar.js'), 'utf8')};TuvalDamgalar`, {});
    const b = fs.readFileSync(path.join(kok, D.yaprak)), veri = [];
    let en = 0, boy = 0, tur = 0, palet = null, saydam = Buffer.alloc(0);
    for (let i = 8; i < b.length;) {
        const n = b.readUInt32BE(i), ad = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n);
        if (ad === 'IHDR') { en = d.readUInt32BE(0); boy = d.readUInt32BE(4); tur = d[9]; if (d[8] !== 8 || d[12] || (tur !== 3 && tur !== 6)) throw new Error('beklenmeyen PNG türü'); }
        if (ad === 'PLTE') palet = d;
        if (ad === 'tRNS') saydam = d;
        if (ad === 'IDAT') veri.push(d);
        i += 12 + n;
    }
    const k = tur === 6 ? 4 : 1, s = en * k, ham = zlib.inflateSync(Buffer.concat(veri)), a = Buffer.alloc(s * boy);
    for (let y = 0; y < boy; y++) {
        const f = ham[y * (s + 1)];
        for (let x = 0; x < s; x++) {
            const sol = x >= k ? a[y * s + x - k] : 0, ust = y ? a[(y - 1) * s + x] : 0, cap = x >= k && y ? a[(y - 1) * s + x - k] : 0;
            const p = sol + ust - cap, pa = Math.abs(p - sol), pb = Math.abs(p - ust), pc = Math.abs(p - cap);
            a[y * s + x] = ham[y * (s + 1) + 1 + x] + [0, sol, ust, (sol + ust) >> 1, pa <= pb && pa <= pc ? sol : pb <= pc ? ust : cap][f];
        }
    }
    const kare = (x, y) => {
        const i = (y * en + x) * k, c = a[i];
        if (tur === 6) return a[i + 3] > 127 ? (0x1000000 | (a[i] << 16) | (a[i + 1] << 8) | a[i + 2]) >>> 0 : 0;
        return (c < saydam.length ? saydam[c] : 255) > 127 ? (0x1000000 | (palet[c * 3] << 16) | (palet[c * 3 + 1] << 8) | palet[c * 3 + 2]) >>> 0 : 0;
    };
    return { D, parca: ([x, y, w, h]) => ({ en: w, boy: h, px: Uint32Array.from({ length: w * h }, (_, i) => kare(x + i % w, y + Math.floor(i / w))) }) };
}
