/* Kod Macerası çevrim içi kuralları (js/games/kod-macerasi-yaris.js + -shared.js), tarayıcısız: node tests/kod-macerasi-mp-motor.mjs
   Haritalar adil ve çözülür, zorluk azar azar artar, ağ biçimi eskisiyle aynıdır; "birlikte açma" kuralı hiç kilitlenmez. */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const require = createRequire(import.meta.url), KOK = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const M = require('../js/games/kod-macerasi-motor.js'), Y = require('../js/games/kod-macerasi-yaris.js');
let denetim = 0;
const hatalar = [];
const bak = (kosul, yazi) => { denetim++; if (!kosul) { hatalar.push(yazi); if (hatalar.length > 30) bitir(); } };
function bitir() {
    if (hatalar.length) { console.error('HATA\n' + hatalar.slice(0, 30).join('\n')); process.exit(1); }
    console.log(`kod-macerasi-mp-motor: ${denetim} denetim, 0 hata`);
}
/** Tohumlu rastgele: hata çıkarsa aynı harita yeniden üretilir. */
const zar = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const aynisi = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- 1. üretilen haritalar: üç boy x üç sandık x 300
const BEKLENEN = { 5: [[4, 4], [5, 5], [6, 6]], 6: [[5, 5], [6, 7], [7, 8]], 7: [[6, 6], [8, 8], [9, 10]] }, KUTU = { 5: [[5, 4], [6, 4], [7, 5]], 6: [[5, 4], [6, 4], [7, 5]], 7: [[5, 4], [6, 4], [7, 5]] };
const ALAN = ['size', 'grid', 'start', 'target', 'collectibles', 'obstacles', 'optimal'];
for (const boy of [5, 6, 7]) for (const sandik of [1, 2, 3]) {
    const ayri = new Set(), kose = new Set();
    for (let i = 0; i < 300; i++) {
        const P = Y.uret(boy, sandik, zar(boy * 1e6 + sandik * 1e4 + i)), ad = `${boy}/${sandik}#${i}`;
        if (!P) { bak(false, ad + ' üretilemedi'); continue; }
        bak(aynisi(Object.keys(P), ALAN), ad + ' alanları eski biçimle aynı');
        bak(P.size === boy && P.grid.length === boy && P.grid.every((s) => s.length === boy), ad + ' ızgara boyu');
        bak([P.start, P.target].every((k) => k.x >= 0 && k.y >= 0 && k.x < boy && k.y < boy && P.grid[k.y][k.x] === 0), ad + ' başlangıç ve sandık kumda');
        bak(P.obstacles.every((o) => P.grid[o.y][o.x] === 1) && P.obstacles.length === P.grid.flat().filter(Boolean).length, ad + ' engeller ızgarayla aynı');
        const O = Y.oku(JSON.parse(JSON.stringify(P)), sandik), [a, b] = BEKLENEN[boy][sandik - 1], [en, yuk] = KUTU[boy][sandik - 1];
        bak(O.enKisa === P.optimal && O.enKisa >= a && O.enKisa <= b, `${ad} en kısa yol ${O.enKisa}, beklenen ${a}-${b}`);
        bak(O.enUzun === O.enKisa && O.uzak(O.H.sandik.x, O.H.sandik.y) === 0, ad + ' uzaklık tablosu');
        bak(O.H.en <= en && O.H.boy <= yuk, `${ad} harita ${O.H.en}x${O.H.boy}`);
        bak(M.calistir(O.H, M.oku(O.cozum)).basari && M.say(M.oku(O.cozum)) === O.hedef, ad + ' kayıtlı çözüm sandığı açar');
        bak(O.hedef <= O.enKisa && O.yuva === O.enKisa + 2, ad + ' Tekrarla hiç zorunlu değil');
        if (sandik === 1) bak(O.hedef === O.enKisa, ad + ' ilk sandıkta hedef düz oklarla');
        if (sandik === 2) bak(/(.)\1\1/.test(M.enKisa(O.H).program) || O.hedef < O.enKisa || O.enKisa >= 5, ad + ' ikinci sandıkta yinelenen ok');
        if (sandik === 3) bak(O.hedef <= O.enKisa - 2, `${ad} Tekrarla en az 2 blok kazandırır (${O.hedef}/${O.enKisa})`);
        ayri.add(O.iz); kose.add(Math.sign(P.target.x - P.start.x) + ',' + Math.sign(P.target.y - P.start.y));
    }
    bak(ayri.size >= 60, `${boy}/${sandik}: yalnız ${ayri.size} ayrı harita`);
    bak(kose.size >= 3, `${boy}/${sandik}: sandık hep aynı yönde`);
}
bak(Y.uret(undefined, 1, zar(1)).size === 6 && Y.uret('7', 2, zar(2)).size === 7, 'tanınmayan boy: orta zorluk');

// ---------------------------------------------------------------- 2. oda kuruluşu: altı çağrı = üç çift, ikinci odada sayaç baştan
{
    const b = vm.createContext({ KmYaris: Y, queueMicrotask, JSON, Math });
    vm.runInContext(fs.readFileSync(path.join(KOK, 'js/games/kod-macerasi-shared.js'), 'utf8') + '\nthis.C = KodMacerasiCore;', b);
    for (const [tur, boy] of [[1, 5], [2, 7], [3, 6]]) {
        const L = Array.from({ length: 6 }, () => b.C.generateComplexPuzzle(boy));
        for (let s = 0; s < 3; s++) {
            const [k, m] = [L[2 * s], L[2 * s + 1]], [a, c] = BEKLENEN[boy][s];
            bak(aynisi(k, m) && k !== m && k.start !== m.start, `oda ${tur}, ${s + 1}. tur: iki çocukta aynı harita (ayrı kopya)`);
            bak(k.optimal >= a && k.optimal <= c, `oda ${tur}, ${s + 1}. tur zorluğu ${k.optimal}`);
            bak(Y.ayni(Y.oku(k, s + 1), Y.oku(m, s + 1)), 'ayni() iki kopyayı tanır');
        }
        bak(!Y.ayni(Y.oku(L[0], 1), Y.oku(L[2], 2)), 'turların haritası ayrı');
        await new Promise((r) => setTimeout(r));
    }
}

// ---------------------------------------------------------------- 3. eski kurucunun haritaları (sol alttan sağ üste, rastgele engel)
function eskiHarita(z) {
    const size = 5 + Math.floor(z() * 3), engel = [], start = { x: 0, y: size - 1 }, target = { x: size - 1, y: 0 };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (z() < 0.36 && !(x === start.x && y === start.y) && !(x === target.x && y === target.y)) engel.push({ x, y });
    return { size, start, target, obstacles: engel };
}
let eskiUret = null;
try {      // gerçek eski üreteç (git geçmişi varsa)
    const b = vm.createContext({ TR: { kodMacerasi: {} }, Math, console });
    vm.runInContext(execFileSync('git', ['show', '66caf25:js/games/kod-macerasi-shared.js'], { cwd: KOK, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }) + '\nthis.C = KodMacerasiCore;', b);
    eskiUret = (i) => JSON.parse(JSON.stringify(b.C.generateComplexPuzzle(5 + i % 3)));
} catch (e) { console.log('(eski üreteç git geçmişinde yok: yalnız benzeri denendi)'); }
let cozulen = 0, sure = 0;
for (let i = 0; i < 1200; i++) {
    const P = i < 200 && eskiUret ? eskiUret(i) : i === 200 ? { size: 5, start: { x: 0, y: 4 }, target: { x: 4, y: 0 } } : eskiHarita(zar(i)), t0 = performance.now(), O = Y.oku(P, 1 + i % 3);
    sure = Math.max(sure, performance.now() - t0);
    if (!O) { bak(i > 200, `eski harita ${i} açılmadı`); continue; }
    cozulen++;
    bak(M.calistir(O.H, M.oku(O.cozum)).basari, `eski harita ${i} çözülür`);
    const b = O.H.bas, L = Y.yol(O, b, O.H.sandik);
    bak(b.x + O.x0 === P.start.x && b.y + O.y0 === P.start.y && O.H.sandik.x + O.x0 === P.target.x && O.H.sandik.y + O.y0 === P.target.y, `eski harita ${i}: ağ karesi ↔ harita karesi`);
    bak(L.length === O.enUzun && L.every((k, n) => { const o = n ? L[n - 1] : b; return Math.abs(k.x - o.x) + Math.abs(k.y - o.y) === 1; }), `eski harita ${i}: yol() kareden kareye`);
}
bak(cozulen > 400, `yalnız ${cozulen} eski harita çözüldü`);
bak(sure < 200, `eski haritanın hesabı ${sure.toFixed(0)} ms`);
for (const kotu of [null, undefined, {}, { size: 6 }, { size: 6, start: { x: 0, y: 0 }, target: { x: 9, y: 0 } }, { size: 1e9, start: { x: 0, y: 0 }, target: { x: 1, y: 0 } }, { size: 5, start: { x: '<b>', y: 0 }, target: { x: 1, y: 0 } }, { size: 5, start: { x: 0, y: 0 }, target: { x: 4, y: 4 }, obstacles: [{ x: 1, y: 0 }, { x: 0, y: 1 }] }]) bak(Y.oku(kotu, 1) === null, 'bozuk bulmaca: ' + JSON.stringify(kotu));

// ---------------------------------------------------------------- 4. birlikte açma: gecikmeli, sıra bozmayan iki yönlü hat + sunucuda tek kazanan; iki taraf da gerçek varis() ile
const ADIM = 340;
function mac({ on, eskiB = false, gec = { A: 80, B: 80 }, uyuyan = null }) {       // on: sandığın önündeki kareye basılan an (ms); son hamle ondan bir adım sonra
    const olay = [], son = { kazanan: null, t: null }, ek = (t, f) => olay.push({ t, f, n: olay.length }), oteki = { A: 'B', B: 'A' }, V = { A: Y.varis(), B: Y.varis() }, gitti = { A: false, B: false };
    let an = 0;
    const gonder = (k) => { if (gitti[k] || son.kazanan) return; gitti[k] = true; ek(an + gec[k], () => { if (!son.kazanan) Object.assign(son, { kazanan: k, t: an }); }); };
    const uygula = (k, ms) => { if (ms === 0) gonder(k); else if (ms) ek(an + ms, () => gonder(k)); };
    for (const k of ['A', 'B']) {
        if (on[k] === null) continue;
        ek(on[k], () => {
            V[k].adim(1, an);
            ek(an + gec[k] + gec[oteki[k]], () => { if (oteki[k] !== uyuyan && !(oteki[k] === 'B' && eskiB)) uygula(oteki[k], V[oteki[k]].rakip(1, an)); });
            ek(an + ADIM, () => { if (k === uyuyan) return; if (k === 'B' && eskiB) gonder(k); else uygula(k, V[k].vardim(an)); });
        });
    }
    while (olay.length) { olay.sort((a, b) => a.t - b.t || a.n - b.n); const o = olay.shift(); an = o.t; o.f(); }
    const ilk = on.B === null || (on.A !== null && on.A < on.B) ? 'A' : 'B';
    return { ...son, ilk, fark: Math.abs((on.A ?? 1e9) - (on.B ?? 1e9)), ikisi: son.t !== null && son.t + 400 >= Math.max(on.A ?? 0, on.B ?? 0) };
}
const z = zar(20261224), ara = (a, b) => a + z() * (b - a);
const say = (N, f) => { const r = { kilit: 0, haksiz: 0, fark: 0, ayri: 0, enGec: 0 }; for (let i = 0; i < N; i++) { const o = f(), s = mac(o); if (!s.kazanan) { r.kilit++; continue; } if (s.kazanan !== s.ilk) { r.haksiz++; r.fark = Math.max(r.fark, s.fark); } if (!s.ikisi && s.fark < 14500) r.ayri++; r.enGec = Math.max(r.enGec, s.t - Math.min(o.on.A ?? 1e9, o.on.B ?? 1e9)); } return r; };
{
    let r = say(20000, () => ({ on: { A: ara(1e4, 5e4), B: ara(1e4, 5e4) } }));
    bak(r.kilit === 0 && r.ayri === 0, `kilitlenen ${r.kilit}, ayrı açılan ${r.ayri}`);
    bak(r.haksiz === 0 || r.fark < 200, `0,08 sn: önce varan ${r.haksiz} kez kazanamadı, en büyük fark ${r.fark.toFixed(0)} ms`);
    bak(r.enGec <= 15000 + ADIM + 200, `en geç açılış ${r.enGec.toFixed(0)} ms`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, gec: { A: 600, B: 600 } }));
    bak(r.kilit === 0 && r.fark <= 1250, `0,6 sn: kilit ${r.kilit}, fark ${r.fark.toFixed(0)}`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, gec: { A: ara(50, 1500), B: ara(50, 1500) } }));
    bak(r.kilit === 0, `değişken gecikme: kilit ${r.kilit}`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, eskiB: true }));
    bak(r.kilit === 0, `eski misafir: kilit ${r.kilit}`);
    r = say(2000, () => ({ on: { A: ara(1e4, 4e4), B: null } }));
    bak(r.kilit === 0 && r.enGec <= 15000 + ADIM + 200, 'öteki hiç gelmezse tur 15 sn sonra kapanır');
    // arkadaşı önce geldi ama sekmesi uyudu: 2,5 sn sonra ben açarım
    r = say(2000, () => { const A = ara(1e4, 4e4); return { on: { A: A + ara(500, 9000), B: A }, uyuyan: 'B' }; });
    bak(r.kilit === 0 && r.enGec <= 9000 + 2500 + ADIM + 200, `uyuyan arkadaş: kilit ${r.kilit}, en geç ${r.enGec.toFixed(0)}`);
    // arkadaşı sandığın önünden başa döndü: birak süresi yerine yeniden beklenir
    const v = Y.varis(); v.rakip(1, 0); v.adim(2, 50); v.adim(1, 100);
    bak(v.vardim(400) === 2500 && v.tutan === 'birak', 'önce gelen açar');
    bak(v.rakip(4, 1000) === 14400 && v.tutan === 'arkadas', 'başa dönen arkadaş yeniden beklenir');
    bak(v.rakip(2, 1500) === null && v.rakip(1, 2000) === 0 && v.tutan === null, 'sandığın önüne gelince açılır');
    const e = Y.varis({ sinir: 2 }); e.adim(1, 0);
    bak(e.vardim(300) === 15000 && e.rakip(3, 400) === null && e.rakip(2, 500) === 0, 'eski kurucuda sınır iki kare');
}
for (const [a, b] of Object.entries(Y.AD)) bak(Y.YON[b] === a, 'hamle adları karşılıklı');
bitir();
