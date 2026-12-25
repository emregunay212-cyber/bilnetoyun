/* İlerleme kaydı (js/progress.js) denetimi, tarayıcısız: node tests/ilerleme-motor.mjs   (KOK=<klasör> → başka sürüm)
   Firebase ardışık sayı anahtarlarını dizi olarak geri verir ve boş nesneyi saklamaz. Google ile giren çocuğun kaydı
   bu biçimde döner; bölüm sonunda yıldız yazılırken oyun kırılmamalı, eski yıldız da yitmemeli. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const KOK = process.env.KOK || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KOD = fs.readFileSync(path.join(KOK, 'js', 'progress.js'), 'utf8'), ANAHTAR = 'oyun_bahcesi_progress';

function ac(ilk) {
    const depo = new Map(ilk ? [[ANAHTAR, typeof ilk === 'string' ? ilk : JSON.stringify(ilk)]] : []), dinle = [];
    const ctx = vm.createContext({
        console: { warn() {}, error() {}, log() {} },
        localStorage: { getItem: (k) => (depo.has(k) ? depo.get(k) : null), setItem: (k, v) => depo.set(k, String(v)), removeItem: (k) => depo.delete(k) },
        window: { addEventListener: (ad, f) => { if (ad === 'storage') dinle.push(f); } },
    });
    vm.runInContext(KOD + '\nglobalThis.P = Progress;', ctx);
    return { P: ctx.P, oku: () => JSON.parse(depo.get(ANAHTAR)), baskaSekme: () => dinle.forEach((f) => f({ key: ANAHTAR })), ctx };
}
/** Firebase'in geri verdiği biçim: sayı anahtarlarının çoğu ardışıksa dizi, boş nesne ve null yok */
function firebase(v) {
    if (!v || typeof v !== 'object') return v;
    const N = Object.entries(v).map(([k, x]) => [k, firebase(x)]).filter(([, x]) => x !== null && x !== undefined);
    if (!N.length) return null;
    const S = N.map(([k]) => k), en = Math.max(...S.map(Number));
    if (S.every((k) => /^\d+$/.test(k)) && en < 2 * S.length) { const D = []; N.forEach(([k, x]) => { D[+k] = x; }); return D; }
    return Object.fromEntries(N);
}
const kayit = (games) => ({ version: 2, games, totalStars: 0, lastPlayed: {}, settings: { soundEnabled: true, teacherUnlocks: {} } });
const L = (...y) => Object.fromEntries(y.map((stars, i) => [i + 1, { stars }]).filter(([, b]) => b.stars));

let dusen = 0;
function dene(ad, is) { try { is(); console.log('  tamam  ' + ad); } catch (e) { dusen++; console.log('  DÜŞTÜ  ' + ad + '\n         ' + String(e.message).split('\n')[0]); } }

dene('taklit doğru: 1-2-3 dizi olur ve başı boştur, 1 ile 40 nesne kalır, boş nesne düşer', () => {
    assert.equal(JSON.stringify(firebase(L(3, 2, 1))), '[null,{"stars":3},{"stars":2},{"stars":1}]');
    assert.deepEqual(firebase({ 1: { stars: 1 }, 40: { stars: 2 } }), { 1: { stars: 1 }, 40: { stars: 2 } });
    assert.deepEqual(firebase({ levels: {}, totalStars: 0 }), { totalStars: 0 });
});
dene('buluttan dizi gelir, başka sekme depoyu tazeler, bölüm biter: yıldız yazılır, toplam doğru', () => {
    const a = ac(); a.ctx.V = JSON.stringify(kayit({ matematik: { levels: L(3, 2), totalStars: 5 } }));
    a.ctx.firebase = firebase; vm.runInContext('P.replaceAll(firebase(JSON.parse(V)))', a.ctx);
    a.baskaSekme(); a.P.setLevelStars('matematik', 3, 3);
    assert.deepEqual([1, 2, 3].map((n) => a.P.getLevelStars('matematik', n)), [3, 2, 3]);
    assert.equal(a.P.getGameTotalStars('matematik'), 8); assert.equal(a.P.getTotalStars(), 8);
    assert.deepEqual(a.oku().games.matematik.levels, L(3, 2, 3), 'depoda da düz nesne');
});
dene('depoda null ile yazılmış eski kayıt: okunur, en iyi yıldız ve yeni yıldız çalışır', () => {
    const a = ac(kayit({ desen: { levels: [null, { stars: 3 }, null, { stars: 1 }], totalStars: 4 } }));
    assert.equal(a.P.getMaxStarsForGame('desen'), 3); a.P.setLevelStars('desen', 2, 2);
    assert.deepEqual(a.oku().games.desen, { levels: L(3, 2, 1), totalStars: 6 });
});
dene('bölümleri buluttan hiç dönmemiş oyun (boş nesne düşer): sorulur, yazılır', () => {
    const a = ac(kayit({ boyama: { totalStars: 0 } }));
    assert.equal(a.P.getLevelStars('boyama', 1), 0); assert.equal(a.P.getMaxStarsForGame('boyama'), 0);
    a.P.setLevelStars('boyama', 1, 2); assert.equal(a.P.getGameTotalStars('boyama'), 2);
});
dene('bozuk oyun kaydı ötekileri düşürmez; sağlam kayıt olduğu gibi kalır', () => {
    const iyi = { levels: { 1: { stars: 3, not: 'a' }, 12: { stars: 2 } }, totalStars: 5 }, a = ac(kayit({ kotu: null, tuhaf: 'x', iyi }));
    a.P.setLevelStars('iyi', 2, 1);
    assert.deepEqual(a.oku().games, { iyi: { levels: { 1: { stars: 3, not: 'a' }, 2: { stars: 1 }, 12: { stars: 2 } }, totalStars: 6 } });
    assert.equal(a.P.getTotalStars(), 6);
});
dene('rastgele 400 kayıt: buluta gidip dönen ilerleme her sorguda gitmeden önceki yanıtı verir', () => {
    let s = 9; const r = (n) => { s = (s * 48271) % 2147483647; return s % n; };
    for (let t = 0; t < 400; t++) {
        const g = {}; for (let o = 0; o < 4; o++) { const lv = {}; for (let b = 1; b <= 12; b++) if (r(3)) lv[b] = { stars: 1 + r(3) }; g['oyun-' + o] = { levels: lv, totalStars: Object.values(lv).reduce((x, y) => x + y.stars, 0) }; }
        const once = ac(kayit(g)), sonra = ac(firebase(kayit(g)));
        const b = 1 + r(12), y = 1 + r(3); for (const a of [once, sonra]) a.P.setLevelStars('oyun-1', b, y);
        for (let o = 0; o < 4; o++) for (let n = 1; n <= 12; n++) assert.equal(sonra.P.getLevelStars('oyun-' + o, n), once.P.getLevelStars('oyun-' + o, n), `tur ${t}`);
        assert.equal(sonra.P.getGameTotalStars('oyun-1'), once.P.getGameTotalStars('oyun-1'));
    }
});
console.log(dusen ? `ilerleme-motor: ${dusen} deneme DÜŞTÜ` : 'ilerleme-motor: tamam'); process.exit(dusen ? 1 : 0);
