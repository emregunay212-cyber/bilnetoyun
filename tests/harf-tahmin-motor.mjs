/* Harf Tahmin (Işıklı Tabela) kuralları, tarayıcısız: dükkân havuzları, tek kişilik maç, robotlar, sözler, kayıt.
   Çevrim içi maçın kuralları tests/tahmin-ag-motor.mjs'te. Çalıştırma: node tests/harf-tahmin-motor.mjs (birkaç sn) */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const gerek = createRequire(import.meta.url);
globalThis.SozcukBankasi = gerek('../js/sozcuk-bankasi.js');
const M = gerek('../js/games/harf-tahmin-motor.js'), B = globalThis.SozcukBankasi;
const N = Number(process.env.N || 1000);
const zar = (t) => () => { t |= 0; t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

/* ---- havuzlar ---- */
const say = (w) => new Set(w).size, sinir = [[73, 5, 5], [20, 4, 4], [40, 5, 5], [40, 4, 5], [25, 6, 6], [40, 7, 8]];
M.DUKKANLAR.forEach((D, i) => {
    const H = M.havuz(i), [en, az, cok] = sinir[i];
    assert.ok(H.length >= en, `${D.ad}: ${H.length} sözcük, en az ${en}`);
    for (const w of H) {
        assert.ok(w.length >= az && w.length <= cok, `${D.ad}: ${w} boyu`);
        assert.ok(say(w) >= 3 && B.gosterilebilir(w) && B.bul(w).anlam, `${D.ad}: ${w} bankada, anlamlı, en az üç ayrı harfli`);
        assert.ok([...w].every((h) => M.HARFLER.includes(h)), `${w}: ekran klavyesiyle yazılabilir`);
    }
});
assert.ok(M.havuz(0).includes('ARABA') && M.havuz(0).every((w) => say(w) < 5), 'Fırın: harfi yinelenen sözcükler, ARABA içinde');
assert.ok(M.havuz(3).every((w) => /[ÇĞIÖŞÜ]/.test(w)) && M.havuz(2).every((w) => !/[ÇĞIÖŞÜ]/.test(w)), 'özel harfler Kitapçı\'da yok, Çiçekçi\'de var');
assert.deepEqual(M.kalip('ÇİÇEK'), [false, true, false, true, false]);
assert.deepEqual([...M.UNLULER].filter(M.unlu).length, 8);
// Dükkân sözleri bankadan sayılana uyar: en sık iki ünlü A ve E, en sık dört ünsüz K R N T
assert.deepEqual(M.sik().filter(M.unlu).slice(0, 2), ['A', 'E']);
assert.deepEqual(M.sik().filter((h) => !M.unlu(h)).slice(0, 4).sort(), ['K', 'N', 'R', 'T']);
assert.match(M.DUKKANLAR[2].soz, /A ve E/);
assert.match(M.DUKKANLAR[4].soz, /K, R, N, T/);

/* ---- kurallar ---- */
{
    const m = M.kur(0, { ilkMi: true, rnd: zar(1) });
    assert.equal(m.sen.kelime, 'ARABA');
    assert.notEqual(m.zip.kelime, 'ARABA');
    assert.deepEqual(M.soyle(m, 'sen', 'A'), { kim: 'sen', harf: 'A', var: true, yerler: [0, 2, 4], tamam: false, bitti: false }, 'bir harf bütün yerlerini yakar');
    assert.equal(m.sira, 'sen', 'doğruda sıra sürer');
    assert.equal(M.soyle(m, 'sen', 'A'), null, 'aynı harf ikinci kez işlenmez');
    assert.equal(M.soyle(m, 'zip', 'K'), null, 'sırası olmayan söyleyemez');
    for (const h of ['W', '', 'AB', 'a', undefined]) assert.equal(M.soyle(m, 'sen', h), null, `geçersiz harf: ${h}`);
    M.soyle(m, 'sen', 'Z');
    assert.equal(m.sira, 'zip', 'yanlışta sıra geçer');
    assert.equal(M.kalan(m.sen), 9, 'yalnız yanlış ampul harcar');
    for (const h of new Set(m.zip.kelime)) M.soyle(m, 'zip', h);
    assert.ok(m.zip.tamam && !m.bitti && m.sira === 'sen', 'Zıp önce bitirse de çocuk sürdürür');
    M.soyle(m, 'sen', 'Ş');
    assert.equal(m.sira, 'sen', 'bitiren Zıp\'a sıra gitmez');
    M.soyle(m, 'sen', 'R'); M.soyle(m, 'sen', 'B');
    assert.ok(m.bitti && m.neden === 'ikisi' && M.yildiz(m) === 3, 'iki yanlışla üç yıldız');
    assert.equal(M.soyle(m, 'sen', 'C'), null, 'biten maçta harf işlenmez');
}
{
    const m = M.kur(2, { rnd: zar(3) }), yok = M.HARFLER.filter((h) => !m.sen.kelime.includes(h));
    while (!m.bitti) { if (m.sira === 'sen') M.soyle(m, 'sen', yok.shift()); else M.soyle(m, 'zip', M.zipHarfi(m, zar(7))); }
    assert.ok(m.neden === 'hak' && m.sen.yanlis === M.HAK && M.yildiz(m) === 1, 'on yanlışta maç biter, bir yıldız');
}

/* ---- robotlar: her dükkânda N oyun ---- */
const sikRobot = (m) => { const kal = M.kalip(m.sen.kelime).some((u, i) => u && !m.sen.acik[i]); const L = M.sik().filter((h) => !m.sen.harfler.includes(h)); return L.find((h) => M.unlu(h) === kal) || L[0]; };
const ROBOT = {
    kusursuz: (m) => [...m.sen.kelime].find((h) => !m.sen.harfler.includes(h)),
    rastgele: (m, r) => { const L = M.HARFLER.filter((h) => !m.sen.harfler.includes(h)); return L[Math.floor(r() * L.length)]; },
    sikHarf: sikRobot,
    // Sözcük bilen çocuğa yakın: kalıba ve yanan harflere uyan bankadaki sözcüklerden birini düşünür
    bilen: (m, r) => {
        const t = m.sen, K = M.kalip(t.kelime), H = [...t.kelime];
        const uyan = M.havuz(m.dukkan).filter((w) => w.length === H.length && [...w].every((h, i) => (t.acik[i] ? h === H[i] : !t.harfler.includes(h) && M.unlu(h) === K[i])));
        const w = uyan[Math.floor(r() * uyan.length)] || t.kelime;
        return [...w].find((h) => !t.harfler.includes(h));
    },
};
const TABLO = {};
for (const [ad, robot] of Object.entries(ROBOT)) {
    const rnd = zar(ad.length * 7919), uc = [], hep = Array(N).fill(true);
    TABLO[ad] = M.DUKKANLAR.map((D, d) => {
        let y3 = 0, yandi = 0, zipOnce = 0, enUzun = 0;
        for (let i = 0; i < N; i++) {
            const m = M.kur(d, { rnd });
            let adim = 0;
            while (!m.bitti) {
                assert.ok(++adim < 80, `${ad}/${D.ad}: takıldı`);
                const kim = m.sira, r = M.soyle(m, kim, kim === 'sen' ? robot(m, rnd) : M.zipHarfi(m, rnd));
                assert.ok(r, `${ad}/${D.ad}: geçersiz hamle`);
            }
            enUzun = Math.max(enUzun, adim);
            const y = M.yildiz(m);
            if (y === 3) y3++; else hep[i] = false;
            if (m.sen.tamam) { yandi++; if (m.neden === 'ikisi') zipOnce++; }
        }
        uc.push(y3 / N);
        return { uc: +(100 * y3 / N).toFixed(1), yandi: +(100 * yandi / N).toFixed(1), zipOnce: +(100 * zipOnce / N).toFixed(1), enUzun };
    });
    if (ad === 'kusursuz') assert.ok(uc.every((x) => x === 1), 'kusursuz oynayan hep üç yıldız');
    if (ad === 'rastgele') {
        assert.ok(uc.every((x) => x <= 0.015), `rastgele basan üç yıldızı en çok %1,5 alır: ${uc}`);
        assert.equal(hep.filter(Boolean).length, 0, 'altısında birden üç yıldız yok');
    }
    if (ad === 'bilen') assert.ok(TABLO[ad].every((t) => t.yandi >= 95), 'sözcük bilen çocuk tabelayı yakar');
}

/* ---- sözler ---- */
assert.equal(M.yokSozu('Z'), 'Z bu tabelada yok.');
assert.equal(M.ipucu(1, true, ['Z']), '', 'ilk yanlışta yalnız ne olduğu söylenir');
assert.equal(M.ipucu(0, true, []), '');
const duzBosluk = (y) => y.replace(/\u00A0/g, ' ');
assert.equal(duzBosluk(M.ipucu(2, true, ['Z', 'V'])), 'Yuvarlaklar ünlü: A E I İ O Ö U Ü');
assert.equal(duzBosluk(M.ipucu(2, false, ['K', 'V'])), 'Sık geçen ünsüzler: R N T L M');
assert.equal(M.dogruSozu('A', 3), '3 tane A yandı! Yine sen seç.');
const olay = (o) => ({ yourRole: 'host', winner: 'host', neden: 'buldu', hostRevealed: 0, guestRevealed: 0, ...o });
assert.equal(M.sonucYazisi(olay({}), 'Bora').baslik, 'Kazandın!');
assert.deepEqual(M.sonucYazisi(olay({ winner: 'guest' }), 'Bora'), { sinif: 'lose', baslik: 'Bora önce yaktı!', neden: 'Senin tabelan ışıl ışıl.' });
assert.equal(M.sonucYazisi(olay({ winner: 'draw', neden: 'ikisi' }), 'Bora').baslik, 'İkiniz de yaktınız!');
assert.equal(M.sonucYazisi(olay({ yourRole: 'guest', winner: 'guest', neden: 'hak', hostRevealed: 0, guestRevealed: 2 }), 'Ada').neden, 'Ampuller bitti. Sen 2 harf yaktın, Ada 0.');
assert.equal(M.sonucYazisi(olay({ winner: 'draw', neden: 'hak', hostRevealed: 2, guestRevealed: 2 }), 'Bora').neden, 'Ampuller bitti. İkiniz de 2 harf yaktınız.');
assert.match(M.sonucYazisi(olay({ neden: 'ayrildi' }), 'Bora').neden, /erken çıktı/);

/* ---- kayıt ---- */
for (const bozuk of [null, '', '{', '[]', '7', '{"dukkan":[3,2]}', '{"dukkan":{"d1":"x","d9":3},"mac":-4}']) {
    const K = M.kayitCoz(bozuk);
    assert.deepEqual([K.dukkan, K.mac, K.gosterildi], [{}, 0, false], `bozuk kayıt: ${bozuk}`);
}
{
    const K = M.kayitCoz('{"dukkan":{"d1":3,"d2":2},"mac":30,"gosterildi":true,"ileride":5}');
    assert.equal(K.ileride, 5, 'bilinmeyen alan korunur');
    assert.equal(M.yildizYaz(K, 0, 2), false, 'yıldız düşmez');
    assert.equal(M.yildizYaz(K, 2, 1), true);
    assert.deepEqual([M.yandi(K, 1), M.yandi(K, 2), M.siradaki(K), M.ipAmpulu(K)], [true, false, 2, 24]);
    assert.deepEqual(M.kayitCoz(JSON.stringify(K)), K);
    for (let i = 0; i < 6; i++) M.yildizYaz(K, i, 3);
    assert.equal(M.siradaki(K), 0);
}
console.log('harf-tahmin-motor: tamam');
console.log(`(${N}'er oyun; % üç yıldız / tabela yandı / Zıp önce)`);
for (const [ad, L] of Object.entries(TABLO)) console.log(ad.padEnd(9), L.map((t, i) => `${M.DUKKANLAR[i].ad} ${t.uc}/${t.yandi}/${t.zipOnce}`).join('  '));
