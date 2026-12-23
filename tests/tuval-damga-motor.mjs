/* Tuval damgaları: yaprak, tablo ve ONAY listesi birbirini tutuyor mu? (tarayıcısız) — node tests/tuval-damga-motor.mjs
   Site sahibinin kuralı: "Resimler asla çocukların bakmaması gereken bir resim olmasın." Gözle bakılıp tools/tuval-damga.onay.md'ye yazılmamış
   ya da yazıldıktan sonra tek karesi değişmiş damga burada düşer. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const oku = (y) => fs.readFileSync(path.join(KOK, y), 'utf8');
const T = vm.runInNewContext(`${oku('js/games/tuval-damgalar.js')};TuvalDamgalar`, {});

/** Yalnız bizim yazdığımız PNG'ler: 8 bit, dizinli ya da RGBA, taramasız. */
function png(yol) {
    const b = fs.readFileSync(yol);
    let en = 0, boy = 0, tur = 0, palet = null, say = Buffer.alloc(0);
    const veri = [];
    for (let i = 8; i < b.length;) {
        const n = b.readUInt32BE(i), ad = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n);
        if (ad === 'IHDR') {
            en = d.readUInt32BE(0); boy = d.readUInt32BE(4); tur = d[9];
            assert.ok(d[8] === 8 && d[12] === 0 && (tur === 3 || tur === 6), 'beklenmeyen PNG türü');
        } else if (ad === 'PLTE') palet = d; else if (ad === 'tRNS') say = d; else if (ad === 'IDAT') veri.push(d);
        i += 12 + n;
    }
    const k = tur === 6 ? 4 : 1, s = en * k, ham = zlib.inflateSync(Buffer.concat(veri)), a = Buffer.alloc(s * boy), c = new Uint8Array(en * boy * 4);
    for (let y = 0; y < boy; y += 1) {
        const f = ham[y * (s + 1)];
        for (let x = 0; x < s; x += 1) {
            const sol = x >= k ? a[y * s + x - k] : 0, ust = y ? a[(y - 1) * s + x] : 0, cap = x >= k && y ? a[(y - 1) * s + x - k] : 0;
            const p = sol + ust - cap, q = [Math.abs(p - sol), Math.abs(p - ust), Math.abs(p - cap)];
            const paeth = q[0] <= q[1] && q[0] <= q[2] ? sol : q[1] <= q[2] ? ust : cap;
            a[y * s + x] = ham[y * (s + 1) + 1 + x] + [0, sol, ust, (sol + ust) >> 1, paeth][f];
        }
    }
    for (let i = 0; i < en * boy; i += 1) {
        if (tur === 6) c.set(a.subarray(i * 4, i * 4 + 4), i * 4);
        else { const z = a[i]; c.set([palet[z * 3], palet[z * 3 + 1], palet[z * 3 + 2], z < say.length ? say[z] : 255], i * 4); }
    }
    return { en, boy, c };
}

const hata = [];
const say = (k, m) => { if (!k) hata.push(m); };
const Y = png(path.join(KOK, T.yaprak));
const kes = ([x, y, w, h]) => { const r = new Uint8Array(w * h * 4); for (let j = 0; j < h; j += 1) r.set(Y.c.subarray(((y + j) * Y.en + x) * 4, ((y + j) * Y.en + x + w) * 4), j * w * 4); return r; };
const onay = new Map();
for (const s of oku('tools/tuval-damga.onay.md').split(/\r?\n/)) {
    const p = s.replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (s.startsWith('|') && p.length === 4 && /^[0-9a-f]{12}$/.test(p[2])) onay.set(p[0], { kaynak: p[1], ozet: p[2], not: p[3] });
}

// İkinci çit: adı ya da kaynağı bu sözcüklerden birini taşıyan damga, onaylı görünse bile giremez
const YASAK = /(^|[^a-z])(gun|pistol|knife|dagger|sword|bomb|axe|weapon|blood|skull|bones|coffin|tombstone|headstone|ghost|zombie|vampire|angry|devil|horns|bikini|swimsuit|briefs|kiss\w*|lips?|mouth|tongue|middle-finger|eggplant|peach|poo|beer|wine|sake|cocktail|champagne|martini|cigarette|smoking|pill|syringe|dice|die|joker|slot-machine|mahjong|church|mosque|synagogue|temple|cross|menorah|flag|money|banknote|dollar|coin|kilic|bicak|silah|tabanca|bomba|kan|kuru-?kafa|mezar|hayalet|seytan|ofkeli|sigara|bira|sarap|ilac|zar|cami|kilise|bayra[kg]\w*|para)([^a-z]|$)/;
// Tek tek bakılıp izin verilenler (kimlik + kaynak birebir): sahibinin istediği Türk bayrağı, "gün" ve posta kutusunun kolu
const IZIN = new Set(['turk-bayragi el:turk-bayragi', 'gun-dogumu fluent:sunrise', 'posta-kutusu fluent:closed-mailbox-with-raised-flag']);

const kimlik = new Set(), adlar = new Set(), dolu = [];
const gruplar = new Map(T.gruplar.map((g) => [g.id, 0]));
function bak(d, boylar, k) {
    say(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.id), `${k}: kimlik biçimi`);
    say(!kimlik.has(k), `${k}: kimlik iki kez`); kimlik.add(k);
    say(d.ad && d.ad.length <= 26 && d.ad === d.ad.trim() && /^[\p{Lu}\d]/u.test(d.ad) && !/\p{Extended_Pictographic}/u.test(d.ad.replace(/\d/g, '')), `${k}: ad "${d.ad}"`);
    const b = Object.keys(d.b).map(Number);
    say(b.length > 0 && b.every((n) => boylar.includes(n)), `${k}: ızgara boyları ${b}`);
    const h = crypto.createHash('sha256'), o = onay.get(k), elde = /^(el|cocuk):/.test(o?.kaynak || '');
    for (const n of b.sort((x, y) => x - y)) {
        const [x, y, w, g] = d.b[n];
        if (!(w > 0 && g > 0 && w <= n && g <= n && x >= 0 && y >= 0 && x + w <= Y.en && y + g <= Y.boy)) { say(false, `${k}/${n}: yaprak dışında ya da ızgaraya sığmıyor`); continue; }
        say(Math.max(w, g) >= n * (d.grup === 'harf' ? 0.4 : 0.6), `${k}/${n}: çok küçük (${w}×${g})`);
        if (d.grup === 'parca') say(w === n && g === n, `${k}/${n}: yüz parçası kırpılmış, boyları birbirini tutmaz`);
        dolu.push([x, y, w, g, `${k}/${n}`]);
        const r = kes(d.b[n]), renk = new Set();
        let yari = 0, kenar = 0, koyu = 0;
        const var_ = (i, j) => i >= 0 && j >= 0 && i < w && j < g && r[(j * w + i) * 4 + 3] > 0;
        const satir = new Array(g).fill(false), sutun = new Array(w).fill(false);
        for (let j = 0; j < g; j += 1) for (let i = 0; i < w; i += 1) {
            const p = (j * w + i) * 4;
            if (r[p + 3] !== 0 && r[p + 3] !== 255) yari += 1;
            if (!r[p + 3]) continue;
            satir[j] = true; sutun[i] = true;
            renk.add((r[p] << 16) | (r[p + 1] << 8) | r[p + 2]);
            if (!var_(i - 1, j) || !var_(i + 1, j) || !var_(i, j - 1) || !var_(i, j + 1)) { kenar += 1; if (0.3 * r[p] + 0.59 * r[p + 1] + 0.11 * r[p + 2] < 120) koyu += 1; }
        }
        say(!yari, `${k}/${n}: ${yari} yarı saydam kare`);
        say(renk.size >= (d.grup === 'parca' ? 1 : 2) && renk.size <= (elde ? 20 : 12), `${k}/${n}: ${renk.size} renk`);   // elde çizilende renk indirilmez
        if (d.grup !== 'parca') say(satir[0] && satir[g - 1] && sutun[0] && sutun[w - 1], `${k}/${n}: çevresinde boş sıra var`);
        if (d.grup !== 'karo' && d.grup !== 'parca') say(koyu >= kenar * 0.6, `${k}/${n}: koyu kenar eksik (${koyu}/${kenar})`);
        h.update(`${n}:${w}x${g}:`).update(r);
    }
    say(o, `${k}: ONAY LİSTESİNDE YOK (tools/tuval-damga.onay.md)`);
    if (o) {
        say(o.ozet === h.digest('hex').slice(0, 12), `${k}: onaydan sonra kareleri değişmiş, yeniden bakılmalı`);
        say(o.not.startsWith('baktım'), `${k}: "baktım" yazılmamış`);
        say(IZIN.has(`${k} ${o.kaynak}`) || !YASAK.test(` ${k} ${o.kaynak} `), `${k}: yasak konu (${o.kaynak})`);
    }
}

for (const d of T.damgalar) {
    bak(d, [16, 32, 48, 64], d.id);
    say(!adlar.has(d.ad), `${d.id}: "${d.ad}" adı iki kez`); adlar.add(d.ad);
    say(gruplar.has(d.grup), `${d.id}: grup ${d.grup} yok`);
    gruplar.set(d.grup, (gruplar.get(d.grup) || 0) + 1);
}
for (const g of T.gruplar) say(T.damgalar.some((d) => d.id === g.ornek && d.grup === g.id), `${g.id}: örnek ${g.ornek} bu grupta yok`);
for (const [g, n] of gruplar) say(n > 0, `${g}: boş grup`);

// Boyama çizgileri: yalnız koyu çizgi + beyaz alan; kova dışarı sızmaz, her alan parmakla bulunacak kadar büyük
for (const d of T.cizgiler) {
    const k = `cizgi:${d.id}`;
    bak(d, [32], k);
    const [, , w, h] = d.b[32], r = kes(d.b[32]);
    const tur = (i, j) => { const p = (j * w + i) * 4; return r[p + 3] === 0 ? 0 : r[p] > 200 ? 2 : 1; };
    const gor = new Uint8Array(w * h);
    let alan = 0;
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
        if (gor[j * w + i] || tur(i, j) !== 2) continue;
        const yig = [[i, j]]; gor[j * w + i] = 1;
        let n = 0, sizdi = false;
        while (yig.length) {
            const [a, b] = yig.pop(); n += 1;
            for (const [u, v] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]]) {
                if (u < 0 || v < 0 || u >= w || v >= h || tur(u, v) === 0) { sizdi = true; continue; }
                if (tur(u, v) === 2 && !gor[v * w + u]) { gor[v * w + u] = 1; yig.push([u, v]); }
            }
        }
        alan += 1;
        say(!sizdi, `${k}: (${i},${j}) alanı açık, kova dışarı sızar`);
        say(n >= 4, `${k}: (${i},${j}) alanı ${n} kare, dokunulmaz`);
    }
    say(alan >= 2, `${k}: boyanacak ${alan} alan`);
}

// Siparişin alt sınırları ve dosya ağırlığı
say(T.damgalar.length >= 250, `yalnız ${T.damgalar.length} damga var (en az 250)`);
say((gruplar.get('yuz') || 0) >= 20, 'en az 20 yüz emojisi olmalı');
say(T.cizgiler.length >= 24, `yalnız ${T.cizgiler.length} boyama çizgisi var (en az 24)`);
const kb = fs.statSync(path.join(KOK, T.yaprak)).size / 1024;
say(kb <= 400, `yaprak ${kb.toFixed(0)} KB (en çok 400)`);
say(oku('assets/images/oyun/tuval/LISANS-fluent-emoji.txt').includes('Copyright (c) Microsoft Corporation'), 'Fluent Emoji lisans yazısı eksik');

// Yaprakta iki resim aynı kareyi kullanmaz
const kare = new Uint8Array(Y.en * Y.boy);
for (const [x, y, w, h, k] of dolu) for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) { if (kare[j * Y.en + i]) { say(false, `${k}: yaprakta başka resmin üstünde`); j = y + h; break; } kare[j * Y.en + i] = 1; }

if (hata.length) { console.error(hata.join('\n')); process.exit(1); }
console.log(`tuval-damga: ${T.damgalar.length} damga (${[...gruplar].map(([g, n]) => `${g} ${n}`).join(', ')}), ${T.cizgiler.length} çizgi resim, onay listesiyle birebir; yaprak ${Y.en}×${Y.boy}, ${kb.toFixed(0)} KB`);
