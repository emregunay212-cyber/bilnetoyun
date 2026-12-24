// Ritim Soruları kural testi (tarayıcısız, birkaç saniye): node tests/ritim-sorulari-motor.mjs
// 16 şarkı × 300 tohum soru denetimi, ek listesi, zaman ve yargı, robotlar (şarkı başına 1000 koşu), kayıt.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/ritim-sorulari/js/motor.js'), E = gerek('../games/ritim-sorulari/js/ezgiler.js');
const { SARKI, SIRA } = M;
let sayac = 0;
const bak = (ad, f) => { f(); sayac++; console.log('  tamam', ad); };

bak('ekler: yazılı listeyle birebir', () => {
    const U = { 2: "2'şer", 3: "3'er", 4: "4'er", 5: "5'er", 6: "6'şar", 7: "7'şer", 8: "8'er", 9: "9'ar", 10: "10'ar", 20: "20'şer", 25: "25'er", 50: "50'şer", 100: "100'er" };
    for (const n in U) assert.equal(M.ulestirme(+n), U[n]);
    const Y = { 10: "%10'u", 20: "%20'si", 25: "%25'i", 50: "%50'si", 75: "%75'i", 100: "%100'ü" };
    for (const n in Y) assert.equal(M.yuzde(+n), Y[n]);
    const K = [[1, 2, "1/2'si"], [1, 3, "1/3'ü"], [2, 3, "2/3'ü"], [1, 4, "1/4'ü"], [3, 4, "3/4'ü"], [1, 5, "1/5'i"], [1, 8, "1/8'i"], [1, 10, "1/10'u"], [3, 10, "3/10'u"]];
    for (const [p, q, s] of K) assert.equal(M.kesir(p, q), s);
});

bak('ezgiler: 16 şarkı × 12 ölçü, toplamlar vuruşa eşit, her nota ksilofonda', () => {
    assert.equal(SIRA.length, 16);
    const CUBUK = ['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'C5'];
    for (const id of SIRA) {
        assert.equal(E[id].olcu.length, 12);
        for (const o of SARKI[id].nota) {
            assert.ok(Math.abs(o.reduce((t, n) => t + n.sure, 0) - SARKI[id].olcuSn) < 1e-6, id);
            for (const n of o) assert.ok(CUBUK.includes(n.nota), n.nota);
        }
    }
});

// Konu yazısı ↔ soru: her şarkının sorusu bu kuraldan geçmek zorunda. s: metindeki sayılar
const KONU = {
    '1-1': (q, s) => q.konu === 'topla' && q.cevap >= 3 && q.cevap <= 10,
    '1-2': (q, s) => q.konu === 'cikar' && s[0] <= 10 && q.cevap >= 1 && q.cevap <= 9,
    '1-3': (q, s) => q.konu === 'topla' && q.cevap >= 11 && q.cevap <= 20,
    '1-4': (q, s) => ['topla', 'cikar'].includes(q.konu) && Math.max(s[0], q.cevap) <= 20,
    '2-1': (q, s) => q.konu === 'carp' && [2, 5].some((x) => s.slice(0, 2).includes(x)),
    '2-2': (q, s) => q.konu === 'carp' && [3, 4].some((x) => s.slice(0, 2).includes(x)),
    '2-3': (q, s, k) => q.konu === 'topla' && s[0] > 9 && s[1] > 9 && q.cevap <= 98 && (s[0] % 10 + s[1] % 10 >= 10) === (k >= 6),
    '2-4': (q, s, k) => q.konu === 'cikar' && s[0] > 9 && s[1] > 9 && (s[0] % 10 < s[1] % 10) === (k >= 6),
    '3-1': (q, s) => q.konu === 'carp' && [6, 7].some((x) => s.slice(0, 2).includes(x)),
    '3-2': (q, s) => q.konu === 'carp' && [8, 9].some((x) => s.slice(0, 2).includes(x)),
    '3-3': (q, s) => q.konu === 'bol' && s[1] >= 2 && s[1] <= 9 && q.cevap >= 2 && q.cevap <= 10,
    '3-4': (q) => ['carp', 'bol', 'eksik'].includes(q.konu),
    '4-1': (q, s) => q.konu === 'kesir' && s[1] === 1 && [2, 4].includes(s[2]) && s[0] <= 80,
    '4-2': (q, s) => q.konu === 'kesir' && [3, 4, 5, 8, 10].includes(s[2]) && s[0] <= 60,
    '4-3': (q, s) => q.konu === 'yuzde' && [10, 20, 25, 50].includes(s[1]),
    '4-4': (q) => ['kesir', 'yuzde', 'carp'].includes(q.konu),
};
const YAZI = { '1-1': /^Toplama/, '1-2': /^Çıkarma/, '1-3': /^Toplama/, '1-4': /^Toplama ve çıkarma/, '2-1': /2'ler ve 5'ler/, '2-2': /3'ler ve 4'ler/, '2-3': /^Toplama: iki/, '2-4': /^Çıkarma: iki/,
    '3-1': /6'lar ve 7'ler/, '3-2': /8'ler ve 9'lar/, '3-3': /^Bölme$/, '3-4': /eksik çarpan/, '4-1': /^Yarım ve çeyrek$/, '4-2': /kesri$/, '4-3': /^Yüzdeler$/, '4-4': /^Kesir, yüzde, çarpma$/ };
const cozer = (q) => {                                   // metinden bağımsız hesap: tek doğru yanıt gerçekten doğru mu
    const s = q.metin.match(/\d+/g).map(Number);
    if (q.konu === 'topla') return s[0] + s[1];
    if (q.konu === 'cikar') return s[0] - s[1];
    if (q.konu === 'carp') return s[0] * s[1];
    if (q.konu === 'bol') return s[0] / s[1];
    if (q.konu === 'eksik') return s[1] / s[0];
    if (q.konu === 'kesir') return s[0] * s[1] / s[2];
    return s[0] * s[1] / 100;
};
bak('sorular: 16 şarkı × 300 tohum', () => {
    for (const id of SIRA) {
        assert.match(SARKI[id].konu, YAZI[id]);
        const sira = [0, 0, 0, 0];
        let n = 0;
        for (let t = 1; t <= 300; t++) {
            const o = M.sarkiKur(id, M.rastgele(t * 7919)), yer = [0, 0, 0, 0], an = new Set();
            assert.equal(o.length, 12);
            let once = null, k = 0, ust = [];
            for (const q of o) {
                assert.equal(q.sayilar.length, 4);
                assert.equal(new Set(q.sayilar).size, 4, id + ' ' + q.metin + ' ' + q.sayilar);
                if (q.tur === 'solo') {
                    const d = q.sira.map((x) => M.degeri(q.sayilar[x]));
                    for (let i = 1; i < 4; i++) assert.ok(q.geri ? d[i] < d[i - 1] : d[i] > d[i - 1], id + ' solo tek sıra: ' + d);
                    assert.ok(d.every((x) => x > 0));
                    if (/say!/.test(q.metin)) { const a = parseInt(q.metin, 10); for (let i = 1; i < 4; i++) assert.equal(Math.abs(d[i] - d[i - 1]), a); assert.equal(q.metin.includes('geriye'), q.geri); assert.ok(q.metin.startsWith(M.ulestirme(a))); }
                    once = null;
                    continue;
                }
                const s = q.metin.match(/\d+/g).map(Number), v = q.sayilar.map(Number);
                assert.ok(KONU[id](q, s, k), `${id} (${SARKI[id].konu}): ${q.metin}`);
                assert.equal(cozer(q), q.cevap, q.metin);
                assert.ok(Number.isInteger(q.cevap) && q.cevap > 0);
                assert.ok(v.every((x) => Number.isInteger(x) && x > 0), q.metin + ' ' + v);
                assert.equal(v[q.dogru], q.cevap);
                assert.equal(v.filter((x) => x === q.cevap).length, 1);
                assert.ok(q.cozum.includes(String(q.cevap)));
                assert.ok(!an.has(q.anahtar), id + ' yinelenen işlem ' + q.metin);
                an.add(q.anahtar);
                assert.notEqual(q.cevap, once, id + ' arka arkaya aynı yanıt');
                once = q.cevap;
                yer[q.dogru]++;
                ust.push(q.dogru);
                assert.ok(!(ust.length > 2 && ust.slice(-3).every((x) => x === q.dogru)), 'üst üste üç kez aynı davul');
                sira[v.filter((x) => x < q.cevap).length]++;
                n++; k++;
            }
            assert.ok(Math.min(...yer) >= 2 && Math.max(...yer) <= 4, id + ' yer ' + yer);
        }
        for (const x of sira) assert.ok(x / n >= 0.15 && x / n <= 0.35, `${id} yanıtın sırası: ${sira.map((y) => (100 * y / n).toFixed(0))}`);
    }
});

// ---------------------------------------------------------------- robotlar
const KARE = 1 / 15;
function cal(id, tohum, robot, enUzun = 400) {
    const o = new M.Oyun(id, { tohum }), r = M.rastgele(tohum * 31 + 5), sayim = { sonuc: 0, bitti: 0, yargi: 0, uyusmaz: 0 };
    let t = 0;
    while (o.hal !== 'bitti' && t < enUzun) {
        o.ilerle(KARE); t += KARE;
        robot(o, r, t);
        for (const x of o.olaylar()) {
            if (x.tip === 'sonuc') { sayim.sonuc++; assert.equal(o.isaret.length, 12); }
            if (x.tip === 'bitti') sayim.bitti++;
            if (x.tip === 'yargi') sayim.yargi++;
        }
    }
    return { o, t, sayim, z: o.sonuc };
}
// bilme olasılığı b; soruyu bir düşünme süresinden sonra yanıtlar
const bilen = (b, bas = 1.6, son = 4) => { let i = -1, ad = -1, an = 0, bilir = true; return (o, r) => {
    const h = o.hedefDavul();
    if (o.hal !== 'soru' && o.hal !== 'goster') { ad = -1; return; }
    if (o.i !== i) { i = o.i; ad = -1; bilir = r() < b; }
    if (ad !== o.adim || o.hal === 'goster') { if (o.hal === 'goster') { if (o.t - o.acik > 0.4) o.vur(h); return; } ad = o.adim; an = o.t + (o.adim ? 0.7 + r() : bas + r() * (son - bas)); }
    if (o.t >= an) { an = Infinity; o.vur(bilir ? h : (h + 1 + Math.floor(r() * 3)) % 4); if (!bilir) bilir = true; }
}; };
const KOS = +(process.env.KOS || 1000);
bak(`robotlar: şarkı başına ${KOS} koşu`, () => {
    const oran = (id, robot, n = KOS) => { let g = 0, p = 0; for (let k = 1; k <= n; k++) { const x = cal(id, k, robot()); assert.equal(x.o.hal, 'bitti', id + ' bitmedi'); assert.deepEqual(x.sayim, { sonuc: 1, bitti: 1, yargi: 12, uyusmaz: 0 }); if (x.z.gecti) { g++; p += x.z.puan; assert.ok(x.z.puan >= 155 && x.z.puan <= 401, x.z.puan); } } return [g / n, g ? p / g : 0]; };
    for (const id of SIRA) {
        const kusursuz = cal(id, 11, bilen(1));
        assert.equal(kusursuz.z.yildiz, 3); assert.equal(kusursuz.z.dogru, 12); assert.equal(kusursuz.z.enSeri, 12);
        assert.ok(kusursuz.t > 30 && kusursuz.t < 110, id + ' süre ' + kusursuz.t);
        const [b75, p75] = oran(id, () => bilen(0.75));
        const [kara] = oran(id, () => (o, r) => { if (r() < 0.12) o.vur(Math.floor(r() * 4)); });
        const [dortlu] = oran(id, () => (o) => { for (let d = 0; d < 4; d++) o.vur(d); }, Math.min(300, KOS));
        console.log(`    ${id}  kusursuz ${kusursuz.t.toFixed(0)} sn ${kusursuz.z.puan} p · %75 bilen geçer %${(b75 * 100).toFixed(1)} (${p75.toFixed(0)} p) · rastgele %${(kara * 100).toFixed(1)} · dördüne birden %${(dortlu * 100).toFixed(1)}`);
        if (KOS >= 1000) { assert.ok(b75 >= 0.90, id); assert.ok(kara <= 0.02, id); assert.ok(dortlu <= 0.02, id); }
        assert.ok(p75 >= 190 && p75 <= 330, id + ' ortalama 2-3 jeton: ' + p75);
    }
});
// Müziğe davulla eşlik eden çocuk: ölçü çalarken her vuruşa (±40 ms) rastgele bir davulla vurur, yeni soruyu gördükten "tepki" sn sonra eşliği bırakıp yanıtlar
function eslikEden(id, tohum, { b = 1, tepki = 0.6, birakmaz = false }) {
    const o = new M.Oyun(id, { tohum }), r = M.rastgele(tohum * 977 + 3), plan = [];
    let t = 0, i = -1, ad = -1, an = 0, bilir = true, haksiz = 0, kilitte = 0;
    while (o.hal !== 'bitti' && t < 400) {
        const once = o.t;
        o.ilerle(1 / 60); t += 1 / 60;
        for (const v of o.vuruslar(once + 0.1, o.t + 0.1)) plan.push(v.t + (r() - 0.5) * 0.08);
        const vurusta = plan.length > 0 && plan[0] <= o.t, h = o.hedefDavul();
        if (vurusta) plan.shift();
        if (birakmaz) { if (vurusta) o.vur(Math.floor(r() * 4)); } else if (o.hal === 'soru') {
            if (o.i !== i) { i = o.i; ad = -1; bilir = r() < b; }
            if (o.adim === 0 && o.t - o.soruT < tepki) { if (vurusta) { kilitte++; if (o.vur(Math.floor(r() * 4)) === 'yanlis') haksiz++; } } else {
                if (ad !== o.adim) { ad = o.adim; an = o.t + (ad ? 0.7 + r() : 0.6 + r() * 2.5); }
                if (o.t >= an) { an = Infinity; o.vur(bilir ? h : (h + 1 + Math.floor(r() * 3)) % 4); bilir = true; }
            }
        } else if (o.hal === 'goster') { ad = -1; if (o.t - o.acik > 0.4) o.vur(h); } else if (vurusta) o.vur(Math.floor(r() * 4));
        o.olaylar();
    }
    return { z: o.sonuc, haksiz, kilitte };
}
bak('eşlik eden çocuk: önceki ölçüye eşlik eden vuruş yanlış sayılmaz; yanıt bilmeden ritme vurmak kazandırmaz', () => {
    const N = Math.min(150, KOS), oran = (id, a) => { let g = 0, h = 0, k = 0; for (let n = 1; n <= N; n++) { const x = eslikEden(id, n, a); assert.ok(x.z, id + ' bitmedi'); g += x.z.gecti; h += x.haksiz; k += x.kilitte; } return [g / N, h, k / N]; };
    const L = [];
    for (const id of SIRA) {
        for (const tepki of [0.6, 0.9]) {
            const [g, h, k] = oran(id, { tepki });
            assert.ok(k > 3, id + ' yeni sorunun başında da vurdu: ' + k);
            assert.equal(h, 0, `${id} ${tepki} sn'de bırakan: haksız yanlış`);
            assert.ok(g >= 0.95, `${id} hepsini bilen eşlikçi geçer: ${g}`);
        }
        const [y] = oran(id, { b: 0.75, tepki: 0.7 }), [kara] = oran(id, { birakmaz: true });
        assert.ok(y >= 0.80, `${id} %75 bilen eşlikçi: ${y}`);
        assert.ok(kara <= 0.05, `${id} bilmeden ritme vuran: ${kara}`);
        L.push(`${id} %${(y * 100).toFixed(0)}/%${(kara * 100).toFixed(0)}`);
    }
    console.log('    %75 bilen eşlikçi / bilmeden ritme vuran: ' + L.join(' · '));
});
bak('hiç vurmayan: süresi olan şarkı kendi biter, geçemez; süresiz şarkı bekler ve sonra oynanır', () => {
    for (const id of SIRA) {
        const x = cal(id, 3, () => {}, 900);
        if (SARKI[id].sure) { assert.equal(x.o.hal, 'bitti', id); assert.equal(x.z.gecti, false); assert.equal(x.z.dogru, 0); assert.equal(x.z.eksik.length, 12); }
        else { assert.equal(x.o.hal, 'soru'); assert.equal(x.o.vur(x.o.hedefDavul()), 'dogru'); }
    }
});

bak('ağır hata: her vuruş ekrandaki sayıyla yargılanır; yeni sorunun ilk 350 ms\'inde yanlış sayılmaz', () => {
    for (const id of SIRA) for (let t = 1; t <= 40; t++) {
        const o = new M.Oyun(id, { tohum: t }), r = M.rastgele(t + 99);
        let ekran = null, g = 0, vurus = 0;
        const oku = () => { for (const x of o.olaylar()) if (x.tip === 'soru') ekran = { metin: o.q.metin, sayilar: o.q.sayilar.slice(), q: o.q, t: o.soruT }; };
        while (o.hal !== 'bitti' && g++ < 20000) {
            o.ilerle(0.004 + r() * 0.03); oku();
            const yakin = ekran && Math.abs(o.t - ekran.t) < 0.4 || o.hal === 'olcu' && o.sonraki - o.t < 0.4;       // soru değişiminin ±400 ms'i: bilerek vur
            if (r() < (yakin ? 0.35 : 0.03)) {
                const d = Math.floor(r() * 4), erken = o.hal === 'soru' && o.t < o.soruT + 0.35 - 1e-6, h = o.hedefDavul(), hal = o.hal, s = o.vur(d);
                vurus++;
                if (erken) assert.equal(s, 'serbest', 'erken vuruş yargılandı');
                if (s === 'dogru' || s === 'yanlis') {
                    assert.equal(hal, 'soru');
                    const dogrusu = ekran.q.tur === 'solo' ? d === h : +ekran.sayilar[d] === cozer({ metin: ekran.metin, konu: ekran.q.konu });
                    assert.equal(s === 'dogru', dogrusu, `${id} ${ekran.metin} ekranda ${ekran.sayilar[d]} → ${s}`);
                }
                oku();
            }
        }
        assert.ok(vurus > 20);
    }
});
bak('müziğin zamanı: ölçüler vuruş ızgarasında, kaynaşmaz; vuruşlar kaymaz', () => {
    for (const id of SIRA) {
        const s = SARKI[id], o = new M.Oyun(id, { tohum: 5 }), rob = bilen(1), r = M.rastgele(8), olcu = [], vur = [];
        let once = 0;
        while (o.hal !== 'bitti') {
            o.ilerle(1 / 60);
            for (const v of o.vuruslar(once, o.t)) vur.push(v.t);
            once = o.t;
            rob(o, r);
            for (const x of o.olaylar()) if (x.tip === 'nota' && !x.solo) olcu.push(x);
        }
        assert.equal(olcu.length, 12 - Object.keys(s.solo).length);
        olcu.forEach((x, i) => {
            if (i) assert.ok(x.bas >= olcu[i - 1].bas + s.olcuSn - 0.01, id + ' ölçüler üst üste bindi');
            assert.ok(x.notalar.every((n) => n.t >= x.t - 0.061), 'geçmişe nota yazıldı');
            assert.ok(x.bas - x.t < Math.max(s.vurusSn * 1.4, 0.31), id + ' gecikme ' + (x.bas - x.t));
        });
        for (const v of vur) assert.ok(Math.abs(v / s.adim - Math.round(v / s.adim)) * s.adim < 0.002, `${id} vuruş kaydı: ${v}`);
        assert.ok(vur.length > 40);
    }
});
bak('süre: 1-1 ve 1-2 süresiz; ötekiler tam ölçüye yuvarlanır; mola zamanı durdurur, iki vuruş sayar', () => {
    assert.equal(SARKI['1-1'].sure, 0); assert.equal(SARKI['1-2'].sure, 0);
    for (const id of SIRA.slice(2)) { const s = SARKI[id]; assert.ok(Math.abs(s.sure / s.olcuSn - Math.round(s.sure / s.olcuSn)) < 1e-6); assert.ok(s.sure >= 10 && s.sure < 17, id + s.sure); }
    const o = new M.Oyun('2-1', { tohum: 4 });
    for (let i = 0; i < 90; i++) o.ilerle(1 / 30);
    const t = o.t, k = o.kalanSure();
    o.mola(); o.ilerle(5); assert.equal(o.t, t); assert.equal(o.vur(0), null);
    o.devam(); o.ilerle(0.2); assert.equal(o.t, t); assert.equal(o.vur(o.hedefDavul()), null);
    o.ilerle(2 * SARKI['2-1'].vurusSn); assert.ok(o.t > t && o.t < t + 0.21); assert.ok(o.kalanSure() < k);
    assert.equal(o.vur(o.hedefDavul()), 'dogru');
});
bak('bilen vurur vurmaz tepki; aynı karede ikinci davul serbest; yanlışta doğrusu görünür ve parlayan davulla sürer', () => {
    const o = new M.Oyun('1-1', { tohum: 9 });
    while (o.hal !== 'soru') o.ilerle(0.02);
    o.ilerle(1);
    const h = o.hedefDavul();
    assert.equal(o.vur(h), 'dogru'); assert.equal(o.vur((h + 1) % 4), 'serbest'); assert.equal(o.isaret.length, 1);
    o.olaylar();
    while (o.hal !== 'soru') o.ilerle(0.02);
    o.ilerle(1); o.olaylar();
    const h2 = o.hedefDavul();
    assert.equal(o.vur((h2 + 2) % 4), 'yanlis'); assert.equal(o.hal, 'goster'); assert.equal(o.seri, 0);
    assert.equal(o.vur(h2), 'serbest');                         // doğrusunu okumadan geçilmez
    o.ilerle(0.4); assert.equal(o.vur((h2 + 1) % 4), 'serbest'); assert.equal(o.vur(h2), 'devam'); assert.equal(o.hal, 'olcu');
    assert.ok(o.olaylar().some((x) => x.tip === 'nota' && x.kisik));
});

bak('dinleti: şarkı baştan sona, ölçüler uç uca, soru ve kayıt yok; davullar serbest', () => {
    for (const id of SIRA) {
        const O = new M.Oyun(id, { dinle: true }), s = SARKI[id], N = [];
        let bitti = null, n = 0;
        while (!bitti && n++ < 6000) {
            O.ilerle(1 / 30);
            if (n % 50 === 0) assert.equal(O.vur(n % 4), 'serbest');
            for (const o of O.olaylar()) { assert.ok(!['soru', 'yargi', 'sonuc', 'goster'].includes(o.tip), o.tip); if (o.tip === 'nota') { assert.ok(o.bas > O.t - 1e-6, 'nota zamanında kuyruğa girer'); N.push(o); } if (o.tip === 'bitti') bitti = o; }
        }
        assert.deepEqual(bitti && [bitti.id, bitti.dinle], [id, true]); assert.equal(N.length, 12);
        N.forEach((o, i) => { assert.deepEqual(o.notalar.map((x) => x.nota), s.nota[i].map((x) => x.nota)); if (i) assert.ok(Math.abs(o.bas - N[i - 1].bas - s.olcuSn) < 1e-9); });
        assert.equal(O.puan, 0); assert.equal(O.sonuc, null);
    }
});

bak('kayıt: eski kayıt bozulmaz, bozuk JSON düşürmez, açılma kuralı', () => {
    const eski = M.kayitOku(JSON.stringify({ plays: 7, correct: 40, best: { 1: 900, 2: 0, 3: 60, 4: 0 }, bestCombo: 9, baska: 1 }));
    assert.deepEqual([eski.plays, eski.correct, eski.best, eski.bestCombo, eski.baska], [7, 40, { 1: 900, 2: 0, 3: 60, 4: 0 }, 9, 1]);
    assert.deepEqual(SIRA.filter((id) => M.acikMi(eski, id)), ['1-1', '1-2', '2-1', '3-1', '3-2', '4-1']);
    for (const x of [null, undefined, '', '{bozuk', '[]', '5', '{"best":null,"bolum":"a","son":"9-9"}']) assert.deepEqual(SIRA.filter((id) => M.acikMi(M.kayitOku(x), id)), ['1-1', '2-1', '3-1', '4-1']);
    const k = M.kayitOku(null);
    assert.equal(M.devamSarkisi(k), '1-1');
    M.kayitIsle(k, { id: '1-1', gecti: true, yildiz: 2, dogru: 9, yanlis: 3, puan: 240, enSeri: 5, tam: 3 });
    assert.deepEqual([k.plays, k.correct, k.best[1], k.bestCombo, k.bolum, k.son, k.tam], [1, 9, 240, 5, { '1-1': 2 }, '1-2', 3]);
    M.kayitIsle(k, { id: '1-1', gecti: true, yildiz: 1, dogru: 7, yanlis: 5, puan: 160, enSeri: 3, tam: 0 });
    assert.equal(k.bolum['1-1'], 2); assert.equal(k.best[1], 240);
    M.kayitIsle(k, { id: '1-2', gecti: false, yildiz: 0, dogru: 4, yanlis: 8, puan: 60, enSeri: 2, tam: 0 });
    assert.equal(k.son, '1-2'); assert.ok(!k.bolum['1-2']); assert.equal(k.plays, 3); assert.equal(k.best[1], 240);
    assert.equal(M.yildizToplam(k), 2); assert.equal(M.gecilen(k), 1);
});
console.log(`Ritim Soruları kuralları: ${sayac} başlık yeşil`);
