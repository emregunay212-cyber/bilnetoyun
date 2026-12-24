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
let cozulen = 0;
const sureler = [], olc = (P, s) => { const t = performance.now(), O = Y.oku(P, s); return [performance.now() - t, O]; };
for (let i = 0; i < 1200; i++) {
    const P = i < 200 && eskiUret ? eskiUret(i) : i === 200 ? { size: 5, start: { x: 0, y: 4 }, target: { x: 4, y: 0 } } : eskiHarita(zar(i)), s = 1 + i % 3, [ms, O] = olc(P, s);
    sureler.push({ i, P, s, ms });
    if (!O) { bak(i > 200, `eski harita ${i} açılmadı`); continue; }
    cozulen++;
    bak(M.calistir(O.H, M.oku(O.cozum)).basari, `eski harita ${i} çözülür`);
    const b = O.H.bas, L = Y.yol(O, b, O.H.sandik);
    bak(b.x + O.x0 === P.start.x && b.y + O.y0 === P.start.y && O.H.sandik.x + O.x0 === P.target.x && O.H.sandik.y + O.y0 === P.target.y, `eski harita ${i}: ağ karesi ↔ harita karesi`);
    bak(L.length === O.enUzun && L.every((k, n) => { const o = n ? L[n - 1] : b; return Math.abs(k.x - o.x) + Math.abs(k.y - o.y) === 1; }), `eski harita ${i}: yol() kareden kareye`);
}
bak(cozulen > 400, `yalnız ${cozulen} eski harita çözüldü`);
// En yavaş beş harita: dolu makinede tek ölçüm 5 ms yerine 500 ms çıkabilir, bu yüzden her birinin EN İYİ süresine bakılır (gerçekten yavaş harita on denemede de yavaştır)
for (const q of sureler.sort((a, b) => b.ms - a.ms).slice(0, 5)) {
    let ms = q.ms;
    for (let n = 0; n < 10 && ms >= 60; n++) ms = Math.min(ms, olc(q.P, q.s)[0]);
    bak(ms < 60, `eski harita ${q.i}: hesabı ${ms.toFixed(0)} ms`);
}
for (const kotu of [null, undefined, {}, { size: 6 }, { size: 6, start: { x: 0, y: 0 }, target: { x: 9, y: 0 } }, { size: 1e9, start: { x: 0, y: 0 }, target: { x: 1, y: 0 } }, { size: 5, start: { x: '<b>', y: 0 }, target: { x: 1, y: 0 } }, { size: 5, start: { x: 0, y: 0 }, target: { x: 4, y: 4 }, obstacles: [{ x: 1, y: 0 }, { x: 0, y: 1 }] }]) bak(Y.oku(kotu, 1) === null, 'bozuk bulmaca: ' + JSON.stringify(kotu));

// ---------------------------------------------------------------- 4. birlikte açma: gecikmeli, sıra bozmayan iki yönlü hat + sunucuda tek kazanan; iki taraf da gerçek varis() ile
const ADIM = 340;
/* on: sandığın önündeki kareye basılan an (ms); son hamle ondan bir adım sonra. gec: bir yön. kopuk: { k, bas, son } o çocuğun bağı bu arada kesik, iletiler bağ gelince geçer.
   Son hamle ağda üç yol gider: yer, onayı, kazanan (js/multiplayer.js submitMove). ilk: sandığın önüne SUNUCUYA göre önce gelen. */
function mac({ on, eskiB = false, gec = { A: 80, B: 80 }, uyuyan = null, kopuk = null }) {
    const olay = [], son = { kazanan: null, t: null }, ek = (t, f) => olay.push({ t, f, n: olay.length }), oteki = { A: 'B', B: 'A' }, V = { A: Y.varis(), B: Y.varis() }, gitti = { A: false, B: false }, saat = { A: 0, B: 0 }, vardi = { A: false, B: false };
    let an = 0, ilk = null;
    const hat = (k, t) => (kopuk && kopuk.k === k && t >= kopuk.bas && t < kopuk.son ? kopuk.son : t) + gec[k];
    const gonder = (k) => { if (gitti[k] || son.kazanan) return; gitti[k] = true; ek(hat(k, hat(k, hat(k, an))), () => { if (!son.kazanan) Object.assign(son, { kazanan: k, t: an }); }); };
    const doldu = (k) => { const ms = V[k].doldu(an); if (ms > 0) uygula(k, ms); else gonder(k); };
    const uygula = (k, ms) => { if (ms === null || !vardi[k]) return; const n = ++saat[k]; if (ms === 0) doldu(k); else ek(an + ms, () => { if (n === saat[k]) doldu(k); }); };
    for (const k of ['A', 'B']) {
        if (on[k] === null) continue;
        const o = oteki[k], uyanik = (q) => q !== uyuyan && !(q === 'B' && eskiB);
        ek(on[k], () => {
            ek(hat(k, an), () => {                          // sunucu yazdı: haberi arkadaşa, onayı bana
                ilk = ilk || k;
                ek(hat(o, an), () => { if (uyanik(o)) uygula(o, V[o].rakip(1, an)); });
                ek(hat(k, an), () => { if (uyanik(k)) uygula(k, V[k].adim(1, an)); });
            });
            ek(an + ADIM, () => { if (k === uyuyan) return; vardi[k] = true; if (uyanik(k)) uygula(k, V[k].vardim(an)); else gonder(k); });
        });
    }
    while (olay.length) { olay.sort((a, b) => a.t - b.t || a.n - b.n); const o = olay.shift(); an = o.t; o.f(); }
    return { ...son, ilk, fark: Math.abs((on.A ?? 1e9) - (on.B ?? 1e9)), ikisi: son.t !== null && son.t + 400 >= Math.max(on.A ?? 0, on.B ?? 0) };
}
const z = zar(20261224), ara = (a, b) => a + z() * (b - a);
const say = (N, f) => { const r = { kilit: 0, haksiz: 0, kopukIlk: 0, ayri: 0, enGec: 0 }; for (let i = 0; i < N; i++) { const o = f(), s = mac(o); if (!s.kazanan) { r.kilit++; continue; } if (s.kazanan !== s.ilk) { r.haksiz++; if (o.kopuk && s.kazanan === o.kopuk.k) r.kopukIlk++; } if (!s.ikisi && s.fark < 14500) r.ayri++; r.enGec = Math.max(r.enGec, s.t - Math.min(o.on.A ?? 1e9, o.on.B ?? 1e9)); } return r; };
{
    let r = say(20000, () => ({ on: { A: ara(1e4, 5e4), B: ara(1e4, 5e4) } }));
    bak(r.kilit === 0 && r.ayri === 0, `kilitlenen ${r.kilit}, ayrı açılan ${r.ayri}`);
    bak(r.haksiz === 0, `0,08 sn: önce varan ${r.haksiz} kez kazanamadı`);
    bak(r.enGec <= 15000 + ADIM + 300, `en geç açılış ${r.enGec.toFixed(0)} ms`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, gec: { A: 600, B: 600 } }));
    bak(r.kilit === 0 && r.haksiz === 0, `0,6 sn: kilit ${r.kilit}, önce varan ${r.haksiz} kez kazanamadı`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, gec: { A: ara(50, 1500), B: ara(50, 1500) } }));
    bak(r.kilit === 0, `değişken gecikme: kilit ${r.kilit}`);
    r = say(20000, () => ({ on: { A: ara(1e4, 4e4), B: ara(1e4, 4e4) }, eskiB: true }));
    bak(r.kilit === 0, `eski misafir: kilit ${r.kilit}`);
    r = say(2000, () => ({ on: { A: ara(1e4, 4e4), B: null } }));
    bak(r.kilit === 0 && r.enGec <= 15000 + ADIM + 300, 'öteki hiç gelmezse tur 15 sn sonra kapanır');
    // arkadaşı önce geldi ama sekmesi uyudu: 2,5 sn sonra ben açarım
    r = say(2000, () => { const A = ara(1e4, 4e4); return { on: { A: A + ara(500, 9000), B: A }, uyuyan: 'B' }; });
    bak(r.kilit === 0 && r.enGec <= 9000 + 2500 + ADIM + 300, `uyuyan arkadaş: kilit ${r.kilit}, en geç ${r.enGec.toFixed(0)}`);
    // bağı kopan çocuk (en çok 10 sn: sonrası "Rakip Ayrıldı"): programı kopukken bitse de bağ gelince arkadaşının önüne geçmez, tur kilitlenmez
    r = say(20000, () => { const A = ara(1e4, 4e4), bas = A + ara(-9000, 5000); return { on: { A, B: A + ara(-4000, 9000) }, kopuk: { k: 'B', bas, son: bas + ara(500, 1e4) } }; });
    bak(r.kilit === 0 && r.kopukIlk === 0, `kopuk çocuk: kilit ${r.kilit}, sonradan gelip ${r.kopukIlk} kez "önce varan" oldu`);
    // arkadaşı sandığın önünden başa döndü: birak süresi yerine yeniden beklenir
    const v = Y.varis(); v.rakip(1, 0); v.adim(2, 50); bak(v.adim(1, 100) === null, 'sandığa daha varmadım');
    bak(v.vardim(400) === 2500 && v.tutan === 'birak', 'önce gelen açar');
    bak(v.rakip(4, 1000) === 14400 && v.tutan === 'arkadas', 'başa dönen arkadaş yeniden beklenir');
    bak(v.rakip(2, 1500) === null && v.rakip(1, 2000) === 0 && v.tutan === null, 'sandığın önüne gelince açılır');
    // bağım kopukken vardım: hamle onaya kadar gitmez, onaydan sonra arkadaşa 2,5 sn kalır, 15 sn'de her durumda gider
    const k = Y.varis(); k.rakip(1, 0);
    bak(k.vardim(400) === 2500 && k.doldu(2900) === 12500 && k.adim(1, 6000) === 2500 && k.doldu(8500) === 0, 'onay gelince süre baştan');
    const m = Y.varis();
    bak(m.vardim(400) === 15000 && m.rakip(1, 6000) === 2500 && m.tutan === 'birak' && m.doldu(15400) === 0, 'yeri benim onayımdan önce gelen arkadaş önce varmıştır');
    const e = Y.varis({ sinir: 2 }); e.adim(1, 0);
    bak(e.vardim(300) === 15000 && e.rakip(3, 400) === null && e.rakip(2, 500) === 0, 'eski kurucuda sınır iki kare');
}
for (const [a, b] of Object.entries(Y.AD)) bak(Y.YON[b] === a, 'hamle adları karşılıklı');
bitir();
