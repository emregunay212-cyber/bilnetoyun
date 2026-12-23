/* ============================================
   Balon Labirenti — tarayıcısız motor testi
   --------------------------------------------
   node tests/balon-labirenti-motor.mjs   (npm paketi gerekmez, ~30 s; TAM=1 ile ezber atış denetimi her açı ve her kuvvette, birkaç dakika)
   1) Fizik dosyası sayısal olarak değişmedi (sabitler + üç bilinen atışın yolu).
   2) 30 labirentin `cozum`u ±1° / ±2 toleransla ilk atışta hepsini patlatıyor.
   3) Zorluk tablosu: tüm açı/kuvvet taramasında başarılı atış oranı; bölümün ilk labirenti en zoru değil.
      Ezber atış yok: bir atış bir bölümde en çok bir labirenti, 30 labirentin en çok 8'ini çözer.
   4) Yıldız, kayıt, açılış, yardım kademesi, önizleme, sahne kırpması ve ekran yerleşimi kuralları.
   ============================================ */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const window = {};
for (const d of ['fizik', 'levels', 'kural', 'cizim']) {
    vm.runInNewContext(fs.readFileSync(path.join(KOK, `js/games/balon-labirenti-${d}.js`), 'utf8'), { window, console }, { filename: d });
}
const F = window.BALON_LABIRENTI_FIZIK, L = window.BALON_LABIRENTI_LEVELS, K = window.BALON_LABIRENTI_KURAL, S = window.BalonSahne;
// Yenileme öncesi fizik dosyasından alındı (23 Ara 2026): değişirse bütün çözümler ve zorluk tablosu geçersizdir
const FIZIK_IZI = ['f92a89c3b85e', '7ea4a0f8cd2b', '7d08a73ac569'];
let gecen = 0;
const dene = (ad, is) => { is(); gecen++; console.log('  ok  ' + ad); };
const duz = (o) => JSON.parse(JSON.stringify(o));          // vm nesneleri başka bağlamdan: düz kopyayla karşılaştır

console.log('Fizik');
dene('sabitler değişmedi', () => {
    const s = F.SABIT;
    assert.deepEqual([s.W, s.H, s.TOP_R, s.BALON_R, s.G, s.HIZ_MAX, s.HIZ_TAVAN, s.ALT_ADIM, s.E, s.SURTUNME, s.CEKME_MAX, s.CEKME_MIN], [800, 500, 12, 16, 900, 900, 1400, 2, 0.75, 0.998, 140, 12]);
    assert.equal(s.ADIM, 1 / 120);
});
dene('bilinen atışların yolu birebir aynı', () => {
    // Labirent verisinden bağımsız sahne: duvar + kapak + hava birlikte
    const m = {
        baslangic: { x: 100, y: 340 }, balonlar: [{ x: 700, y: 60 }],
        duvarlar: [{ x: 0, y: 436, w: 800, h: 24 }, { x: 400, y: 200, w: 24, h: 236 }, { x: 776, y: 60, w: 24, h: 376 }],
        hareketli: [{ x: 500, y: 300, w: 80, h: 20, hedef: { x: 600, y: 300 }, sure: 2 }],
        hava: [{ x: 620, y: 200, w: 100, h: 236, guc: 1.6 }],
    };
    const iz = [[45, 90], [60, 75], [330, 60]].map(([aci, kuvvet]) => {
        const r = F.simulate(m, { aci, kuvvet }, { yol: true });
        return createHash('sha256').update(r.yol.map((p) => p[0].toFixed(6) + ',' + p[1].toFixed(6)).join(';')).digest('hex').slice(0, 12);
    });
    assert.deepEqual(iz, FIZIK_IZI);
});

console.log('Labirentler');
const temiz = (m, aci, kuvvet) => F.simulate(m, { aci: (aci + 360) % 360, kuvvet }).hepsi;
dene('30 çözüm ±1° / ±2 toleransla temizliyor, 10 saniyeyi geçmiyor', () => {
    assert.equal(L.length, 30);
    for (const m of L) {
        for (const a of [-1, 0, 1]) for (const k of [-2, 0, 2]) assert.ok(temiz(m, m.cozum.aci + a, m.cozum.kuvvet + k), `${m.id} ${m.ad}: ${a}° / ${k}`);
        assert.ok(F.simulate(m, m.cozum).sure <= 10, m.id + ' çok uzun');
    }
});
dene('klavyenin başlangıç nişanı kendi labirentini çözmüyor, hedefin olduğu yana bakıyor', () => {
    for (const m of L) {
        const n = K.basNisan(m), orta = m.balonlar.reduce((t, b) => t + b.x, 0) / m.balonlar.length;
        assert.ok(!temiz(m, n.aci, n.kuvvet), `${m.id}: ${n.aci}° / ${n.kuvvet} nişan almadan çözüyor`);
        assert.equal(n.aci < 90, orta > m.baslangic.x, m.id + ' hedefin tersine bakıyor');
    }
});
dene('iki labirentin kayıtlı çözümü aynı atış değil (biri ötekinin tekrarı değil)', () => {
    const gorulen = new Map();
    for (const m of L) {
        const a = m.cozum.aci + '/' + m.cozum.kuvvet;
        assert.ok(!gorulen.has(a), `${m.id} ile ${gorulen.get(a)} aynı çözüm: ${a}`);
        gorulen.set(a, m.id);
    }
});
// Tarama ızgarası: 4° × 4 (TAM=1 ise 1° × 1). Atışlar tam sayı olduğu için TAM taraması bütün atışlardır.
const ADIM = process.env.TAM ? 1 : 4, COZEN = new Map(), oran = [];
for (const m of L) {
    let n = 0, t = 0;
    for (let a = 0; a < 360; a += ADIM) for (let k = process.env.TAM ? 12 : 16; k <= 100; k += ADIM) {
        const c = temiz(m, a, k), h = a + '° / ' + k;
        if (a % 8 === 0 && k % 4 === 0 && k >= 16) { t++; if (c) n++; }
        if (c) COZEN.set(h, (COZEN.get(h) || []).concat(m.id));
    }
    oran.push(n / t * 100);
}
dene('ezber atış yok: bir atış aynı bölümde en çok 1, 30 labirentte en çok 8 labirent çözer', () => {
    const en = [...COZEN].sort((x, y) => y[1].length - x[1].length)[0], ortak = {};
    for (const l of COZEN.values()) for (const x of l) for (const y of l) if (x < y && x[1] === y[1]) ortak[x + ' ile ' + y] = (ortak[x + ' ile ' + y] || 0) + 1;
    console.log(`      ${COZEN.size} çözen atış, en çok çözen ${en[0]}: ${en[1].length} labirent (${en[1].join(' ')})`);
    assert.ok(en[1].length <= 8, `${en[0]} atışı ${en[1].length} labirenti birden çözüyor`);
    assert.deepEqual(ortak, {}, 'aynı bölümde ortak atış sayısı');
});
dene('başarılı atış oranı: 1. bölüm ≥ %6 · 2-3 ≥ %3 · 4-6 ≥ %1,5; ilk labirent en zor değil', () => {
    const HEDEF = [6, 3, 3, 1.5, 1.5, 1.5];
    for (let b = 0; b < 6; b++) {
        const o = oran.slice(b * 5, b * 5 + 5);
        console.log(`      bölüm ${b + 1}: ` + o.map((x, i) => `${L[b * 5 + i].ad} %${x.toFixed(1)}`).join(' · '));
        o.forEach((x, i) => assert.ok(x >= HEDEF[b], `b${b + 1}-${i + 1} %${x.toFixed(1)} < %${HEDEF[b]}`));
        assert.ok(o[0] > Math.min(...o), `bölüm ${b + 1}: ilk labirent en zoru`);
    }
});
dene('yabancı ad yok, her labirentin ipucu var', () => {
    for (const m of L) { assert.ok(m.ipucu && m.ipucu.length <= 70, m.id); assert.ok(!/plinko|langırt|lob/i.test(m.ad + m.ipucu), m.id + ' ' + m.ad); }
    assert.equal(new Set(L.map((m) => m.ad)).size, 30, 'aynı ad iki kez');
});

console.log('Kurallar');
dene('yıldız: 1-2 atış 3 · 3-5 atış 2 · sonrası 1', () => assert.deepEqual([1, 2, 3, 5, 6, 40].map(K.yildiz), [3, 3, 2, 2, 1, 1]));
dene('bölüm yıldızı beş labirentin ortalaması, yukarı yuvarlanır', () => {
    const il = K.bos();
    [3, 3, 3, 3, 3].forEach((y, i) => K.isaretle(il, 'b1-' + (i + 1), y));
    [3, 2, 2, 2, 1].forEach((y, i) => K.isaretle(il, 'b2-' + (i + 1), y));
    [1, 1, 1, 2, 1].forEach((y, i) => K.isaretle(il, 'b3-' + (i + 1), y));
    [0, 0, 0, 0, 0].forEach((y, i) => K.isaretle(il, 'b4-' + (i + 1), y));
    assert.deepEqual([1, 2, 3, 4].map((b) => K.bolumYildizi(il, b)), [3, 2, 2, 1]);
});
dene('kayıt: en iyi yıldız kalır, kalınan yer geri gitmez, bozuk kayıt oyunu düşürmez', () => {
    const il = K.bos();
    K.isaretle(il, 'b1-1', 3); K.isaretle(il, 'b1-1', 1);
    assert.equal(il.lab['b1-1'], 3);
    K.ilerlet(il, 'b2-3'); K.ilerlet(il, 'b1-4');
    assert.equal(il.son, 'b2-3');
    assert.deepEqual(duz(K.oku(JSON.stringify(il))), duz(il));
    for (const kotu of [null, '', '{', '7', '"x"', '{"lab":5,"son":9}']) assert.deepEqual(duz(K.oku(kotu)), { v: 1, lab: {}, son: null });
    assert.deepEqual(duz(K.oku('{"lab":{"b1-1":9,"b9-9":2,"b1-2":2,"__proto__":3},"son":"b7-1"}')), { v: 1, lab: { 'b1-2': 2 }, son: null });
});
dene('açılış: kayıtsız baştan · 1. bölüm sessizce sürer · ilerisi kart açar', () => {
    const son = (s) => duz(K.acilis({ v: 1, lab: {}, son: s }));
    assert.deepEqual(son(null), { tur: 'bas', sira: 0 });
    assert.deepEqual(son('b1-1'), { tur: 'bas', sira: 0 });
    assert.deepEqual(son('b1-4'), { tur: 'surdur', sira: 3 });
    assert.deepEqual(son('b3-2'), { tur: 'kart', bolum: 3, sira: 1 });
});
dene('harita: ulaşılan labirente kadar açık; hepsi bitip başa dönünce hepsi açık kalır', () => {
    assert.equal(K.ulasilan(K.bos()), 0);
    assert.equal(K.ulasilan({ lab: { 'b1-1': 3, 'b1-2': 0 }, son: 'b1-3' }), 2);
    assert.equal(K.ulasilan({ lab: { 'b6-5': 1 }, son: 'b1-1' }), 29);
    for (let i = 0; i < 30; i++) assert.equal(K.no(K.kimlik(i)), i);
});
dene('yardım kademesi: 2, 4 ve 6 ıska', () => assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 9].map(K.kademe), [0, 0, 1, 1, 2, 2, 3, 3]));
dene('önizleme duvarın içinden geçmez, bölüm ilerledikçe kısalır; ikinci kademe ipucu daha uzun', () => {
    const boy = (y) => y.reduce((t, p, i) => t + (i ? Math.hypot(p[0] - y[i - 1][0], p[1] - y[i - 1][1]) : 0), 0);
    for (const m of L) {
        for (const a of [10, 45, 80, m.cozum.aci]) {
            for (const [x, y] of K.onizleme(F, m, { aci: a, kuvvet: 80 })) for (const d of m.duvarlar) assert.ok(!(x > d.x && x < d.x + d.w && y > d.y && y < d.y + d.h), m.id + ' önizleme duvarda');
        }
        assert.ok(boy(K.ipucuYolu(F, m, 2)) > boy(K.ipucuYolu(F, m, 1)) - 1, m.id);
    }
    const bosluk = (bolum) => boy(K.onizleme(F, { bolum, baslangic: { x: 100, y: 340 }, duvarlar: [], balonlar: [{ x: 700, y: 60 }] }, { aci: 60, kuvvet: 60 }));
    for (let b = 2; b <= 6; b++) assert.ok(bosluk(b) < bosluk(b - 1), 'bölüm ' + b);
});
dene('dik telefon kırpması: başlangıç, bütün balonlar ve duvarlar görünür kalır', () => {
    for (const m of L) {
        const k = K.kameraKutusu(m);
        assert.ok(k.x0 >= 0 && k.x1 <= 800 && k.x1 - k.x0 >= 420, m.id);
        for (const p of [m.baslangic, ...m.balonlar]) assert.ok(p.x - 16 >= k.x0 && p.x + 16 <= k.x1, m.id);
        for (const d of m.duvarlar) assert.ok(d.x >= k.x0 && d.x + d.w <= k.x1, m.id);
    }
});
dene('yerleşim: altı ekranda sahne taşmaz; masaüstünde en az 1000 px', () => {
    // [oyun alanı genişliği, yüksekliği, beklenen düzen] — araç çubuğu düşülmüş ölçüler
    for (const [w, h, d] of [[1366, 712, 'yan'], [1280, 664, 'yan'], [844, 344, 'yan'], [667, 329, 'yan'], [1024, 712, 'ust'], [390, 724, 'dik'], [360, 584, 'dik'], [320, 512, 'dik'], [768, 968, 'dik']]) {
        for (const m of L) {
            const y = S.yerlesim(w, h, K.kameraKutusu(m));
            assert.equal(y.duzen, d, `${w}×${h}`);
            assert.ok(y.sahne.x >= -0.5 && y.sahne.x + y.sahne.w <= w + 0.5 && y.sahne.y >= 0 && y.sahne.y + y.sahne.h <= h, `${w}×${h} ${m.id} taşıyor`);
            if (d === 'dik') assert.ok(y.yastik.h >= 180 && y.yastik.y + y.yastik.h <= h + 0.5, `${w}×${h} ${m.id} nişan yastığı ${y.yastik.h}`);
            if (d === 'dik') assert.ok(y.sahne.y - y.ustY >= 34, `${w}×${h} ${m.id} sahnenin üstünde ipucuna yer yok`);
        }
    }
    assert.ok(S.yerlesim(1366, 712, { x0: 0, x1: 800 }).sahne.w >= 1000);
});
dene('açı/kuvvet kutusu hiçbir ekranda balonun üstüne gelmez', () => {
    for (const [w, h] of [[1366, 712], [1280, 664], [1024, 712], [844, 344], [667, 329], [768, 968], [390, 724], [360, 584], [320, 512]]) {
        for (const m of L) {
            const g = S.yerlesim(w, h, K.kameraKutusu(m)), { yari, alt } = K.okumaBoyu(g);
            const cx = (g.duzen === 'dik' ? w / 2 : g.sahne.x + g.sahne.w / 2) + K.okumaYeri(m, g);
            assert.ok(cx - yari >= 0 && cx + yari <= w, `${w}×${h} ${m.id} kutu ekrandan taşıyor`);
            for (const b of m.balonlar) {
                const x = g.ox + (b.x - g.x0) * g.s, y = g.oy + b.y * g.s;
                assert.ok(y - 20 * g.s >= alt || Math.abs(x - cx) >= yari + 20 * g.s, `${w}×${h} ${m.id} kutu balonu örtüyor`);
            }
        }
    }
});
dene('açının dili: üstte "açı 1°", altta "aşağı 1°"; yay hep kısa yoldan, sıçramadan', () => {
    assert.deepEqual([0, 1, 53, 180, 181, 270, 359].map(K.aciYaz), ['açı 0°', 'açı 1°', 'açı 53°', 'açı 180°', 'aşağı 179°', 'aşağı 90°', 'aşağı 1°']);
    for (let a = 0; a < 360; a++) {
        const y = K.yaySupurme(a), sonraki = K.yaySupurme((a + 1) % 360), sayi = (x) => Number(/(\d+)°/.exec(K.aciYaz(x % 360))[1]);
        assert.ok(Math.abs(y) <= 180, a + '° yay uzun yoldan: ' + y);
        assert.equal(Math.abs(y), sayi(a), a + '°: yazı ile yay ayrı söylüyor');
        assert.ok(Math.abs(sayi(a) - sayi(a + 1)) <= 1, `yazı ${a}° ile ${a + 1}° arasında sıçrıyor`);
        if (a !== 180) assert.ok(Math.abs(sonraki - y) <= 1, `yay ${a}° ile ${a + 1}° arasında sıçrıyor`);
        assert.ok(a === 0 || a >= 180 || y < 0, a + '° yukarı atış, yay aşağıda');
        assert.ok(a <= 180 || y > 0, a + '° aşağı atış, yay yukarıda');
    }
});
dene('yastıktaki yazılar çentiklere değmez ve kutudaki yazıyla aynı sayıyı söyler', () => {
    for (const r of [100, 110, 128, 150, 190]) {
        const boy = r > 110 ? 14 : 12, y = S.yastikYazilari(r, (t) => t.length * boy * 0.6);
        assert.deepEqual(duz(y.map((e) => e.aci)).sort((a, b) => a - b), [0, 45, 90, 135, 180, 225, 270, 315]);
        for (const e of y) {
            assert.ok(K.aciYaz(e.aci).endsWith(e.yazi) || K.aciYaz(e.aci) === e.yazi, `${e.aci}°: yastık "${e.yazi}", kutu "${K.aciYaz(e.aci)}"`);
            // yazının kutusu, o yöndeki uzun çentiğin iç ucunu (r - 16) geçmesin
            const kos = Math.cos(e.aci * Math.PI / 180), sin = Math.sin(e.aci * Math.PI / 180), dis = Math.min(Math.abs(e.g / 2 / (kos || 1e-9)), Math.abs(boy / 2 / (sin || 1e-9)));
            assert.ok(Math.hypot(e.x, e.y) + dis <= r - 17, `r=${r} "${e.yazi}" çentiğe değiyor`);
        }
        assert.ok(y.some((e) => e.aci > 180 && e.yazi.startsWith('aşağı')), 'alt yarıda "aşağı" yazmıyor');
    }
});
dene('eski oyuncu: hub yıldızları haritayı ve kalınan yeri açar, var olan kayda dokunmaz', () => {
    const son = (b) => { const il = K.bos(); K.hubdan(il, b); return il.son; };
    assert.deepEqual([0, 1, 4, 5, 6].map(son), [null, 'b2-1', 'b5-1', 'b6-1', 'b1-1']);
    assert.deepEqual([0, 1, 4, 6].map((b) => K.ulasilan(K.bos(), b)), [0, 5, 20, 29]);
    assert.equal(K.ulasilan({ lab: {}, son: 'b3-2' }, 1), 11);
    const il = { v: 1, lab: { 'b1-1': 2 }, son: 'b1-2' };
    K.hubdan(il, 4);
    assert.deepEqual(il, { v: 1, lab: { 'b1-1': 2 }, son: 'b1-2' });
});

console.log(`\n${gecen} denetim geçti`);
