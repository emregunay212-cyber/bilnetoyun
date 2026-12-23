/* ============================================
   Bilgi Kulesi — soru bankası, kurallar ve kayıt testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • banka: en az 160 soru, basamak başına en az 40; yineleme yok, dört ayrı şık, uzunluklar, hesaplı satırlar doğru, çeldirici eş değer değil
     • şık yeri: her yer %22-28 doğru; aynı yer art arda en çok iki kez
     • seçim: 7 çan art arda oynanınca soru yinelenmez, dilimde üç ayrı ders, basamak tabloyla aynı (500 tohum)
     • kural: yanlışta en yakın alt balkon, Halat, Esinti, Baykuş, balkonda geri gelen yardım, şemsiyeler, yıldız
     • robotlar: karalayan bitiremez, %75 bilen bitirir, hep bilen 3 yıldız alır
     • kayıt: eski kayıt bozulmaz, kaldığı balkondan sürer, puan/jeton
   Çalıştırma: node tests/bilgi-kulesi-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const gerek = createRequire(import.meta.url);
const M = gerek('../games/bilgi-kulesi/js/motor.js'), { SORULAR, DERSLER } = gerek('../games/bilgi-kulesi/js/sorular.js');

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const kucuk = (s) => s.toLocaleLowerCase('tr');
const GUN = '2026-12-23', bilgi = new Map(SORULAR.map((q) => [q.id, q]));

/* ── 1) Banka ── */
bak(SORULAR.length >= 160, `banka ${SORULAR.length} soru, en az 160 olmalı`);
for (const b of [1, 2, 3, 4]) { const n = SORULAR.filter((q) => q.b === b).length; bak(n >= 40, `${b}. basamakta ${n} soru, en az 40 olmalı`); }
for (const alan of ['id', 's']) {
    const say = {};
    for (const q of SORULAR) say[kucuk(q[alan])] = (say[kucuk(q[alan])] || 0) + 1;
    bak(Object.values(say).every((n) => n === 1), `${alan} yineleniyor: ` + Object.keys(say).filter((k) => say[k] > 1));
}
/** Yazılı sayıyı değere çevirir: 5/8, 0,75, −2, 1000, 200 lira değil (yalnız sayı) */
const deger = (m) => {
    const t = m.replace(/−/g, '-').replace(/,/g, '.').trim();
    if (/^-?\d+(\.\d+)?$/.test(t)) return +t;
    const k = /^(\d+)\/(\d+)$/.exec(t);
    return k ? k[1] / k[2] : null;
};
const hesap = (s) => {
    const t = s.replace(/ = \?$/, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/(\d+)²/g, '($1*$1)').replace(/(\d+)\/(\d+)/g, '($1/$2)');
    if (!/^[\d\s+\-*/().]+$/.test(t)) return null;
    return Function(`return (${t})`)();
};
let hesapli = 0;
for (const q of SORULAR) {
    bak(DERSLER[q.d], `${q.id}: ders yok (${q.d})`);
    bak(q.id.startsWith(q.d) && +q.id[q.d.length] === q.b, `${q.id}: kimlik ders ve basamakla uyuşmuyor`);
    bak(q.o.length === 4 && new Set(q.o.map(kucuk)).size === 4, `${q.id}: dört ayrı şık olmalı`);
    bak(q.s.length <= 62 && q.n.length <= 62 && q.o.every((o) => o.length <= 24), `${q.id}: metin uzun (${q.s.length} / ${q.n.length} / ${Math.max(...q.o.map((o) => o.length))})`);
    const hepsi = [q.s, q.n, ...q.o].join(' ');
    bak(!/['"]|\s\s|^\s|\s$/.test(hepsi), `${q.id}: düz tırnak ya da fazla boşluk`);
    bak(!/rüzgar|nüfus|rekor|cumhurbaşkan|şu anki|(^| )en son |milyoner/i.test(hepsi), `${q.id}: yazım ya da eskiyecek bilgi`);
    bak(/[?.!…]$/.test(q.s), `${q.id}: soru noktalama işaretiyle bitmeli`);
    const d = q.o.map(deger);
    if (d.every((v) => v !== null)) bak(d.slice(1).every((v) => Math.abs(v - d[0]) > 1e-9), `${q.id}: çeldirici doğruyla eş değer`);
    if (q.s.endsWith('= ?')) {
        hesapli++;
        const h = hesap(q.s);
        bak(h !== null && Math.abs(h - d[0]) < 1e-9, `${q.id}: ${q.s} → ${h}, tabloda ${q.o[0]}`);
    }
}
bak(hesapli >= 15, `hesaplı soru ${hesapli}`);
const OZEL = { 'mat1-09': 16 / 2, 'mat2-08': 4 * 5, 'mat2-10': 40 - 25, 'mat3-08': 8 * 3, 'mat3-09': 100 / 5, 'mat4-01': 200 * 0.25, 'mat4-10': (19 - 4) / 3, 'mat4-11': 80 * 2.5, 'mat4-12': (12 + 15 + 18) / 3 };
for (const [id, v] of Object.entries(OZEL)) bak(+bilgi.get(id).o[0] === v, `${id}: yanıt ${v} olmalı`);
const obeb = (a, b) => (b ? obeb(b, a % b) : a), asal = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return n > 1; };
bak(+bilgi.get('mat4-06').o[0] === obeb(24, 36), 'mat4-06: en büyük ortak bölen');
bak(bilgi.get('mat4-05').o.map((o) => asal(+o)).join() === 'true,false,false,false', 'mat4-05: tek asal');
bak(bilgi.get('mat3-12').o.map((o) => +o % 3 === 0).join() === 'true,false,false,false', 'mat3-12: tek 3 katı');
bak(bilgi.get('mat1-10').o.map((o) => +o % 2 === 1).join() === 'true,false,false,false', 'mat1-10: tek tek sayı');
bak(+bilgi.get('mat1-08').o[0] === Math.max(...bilgi.get('mat1-08').o), 'mat1-08: en büyük');

/* ── 2) Şık yeri ── */
const yer = [0, 0, 0, 0];
let ard = 0, ardEn = 0, son = -1;
{
    const rnd = tohumlu(5);
    for (let t = 0; yer.reduce((a, b) => a + b) < 4000; t++) {
        const S = M.kayit(null, GUN), T = M.kur(S, 1 + (t % 7), { rnd });
        son = -1;
        while (T.durum !== 'can') {
            const y = T.soru.dogru;
            yer[y]++;
            ard = y === son ? ard + 1 : 1; son = y; ardEn = Math.max(ardEn, ard);
            bak(T.soru.siklar[y] === bilgi.get(T.soru.id).o[0] && new Set(T.soru.siklar).size === 4, `${T.soru.id}: karışan şıklarda doğru yer yanlış`);
            M.yanitla(T, y);
            if (T.durum !== 'can') M.ileri(T);
        }
    }
}
const top = yer.reduce((a, b) => a + b);
bak(yer.every((n) => n / top > 0.22 && n / top < 0.28), 'şık yeri dengesiz: ' + yer.map((n) => Math.round(1000 * n / top) / 10));
bak(ardEn <= 2, `doğru şık ${ardEn} kez art arda aynı yerde`);

/* ── 3) Yedi çan art arda ── */
let dersAsan = 0;
for (let t = 0; t < 500; t++) {
    const rnd = tohumlu(1000 + t), S = M.kayit(null, GUN), gecenler = new Set();
    let yineleme = 0;
    for (let c = 1; c <= 7; c++) {
        const T = M.kur(S, c, { rnd }), sira = [], ders = {};
        while (T.durum !== 'can') {
            const q = T.soru;
            if (gecenler.has(q.id)) yineleme++;
            gecenler.add(q.id); sira.push(q); ders[q.d] = (ders[q.d] || 0) + 1;
            M.yanitla(T, q.dogru);
            if (T.durum !== 'can') M.ileri(T);
        }
        if (sira.some((q, i) => q.b !== M.CANLAR[c - 1].b[Math.floor(i / 3)])) bak(false, `tohum ${t} çan ${c}: basamak tabloya uymuyor`);
        for (let d = 0; d < 4; d++) if (new Set(sira.slice(d * 3, d * 3 + 3).map((q) => q.d)).size !== 3) bak(false, `tohum ${t} çan ${c}: dilim ${d + 1} üç ayrı ders değil`);
        if (Math.max(...Object.values(ders)) > 3) dersAsan++;
        bak(M.yildiz(T) === 3, 'hep bilen 3 yıldız alır');
        M.kazan(S, T, GUN);
    }
    if (yineleme) bak(false, `tohum ${t}: 7 çanda ${yineleme} soru yinelendi`);
    bak(M.bitti(S) && M.acik(S, 8) && M.siradaki(S) === 8 && M.sonraki(S, 7) === 8 && M.sonraki(S, 8) === 8, 'yedi çandan sonra büyük çan açılır ve yinelenir');
    // Büyük çan: her soru 2-4. basamaktan, bir tırmanışta soru yinelenmez
    const B = M.kur(S, 8, { rnd }), bas = new Set(), kim = new Set();
    while (B.durum !== 'can') { bas.add(B.soru.b); kim.add(B.soru.id); M.yanitla(B, B.soru.dogru); if (B.durum !== 'can') M.ileri(B); }
    bak(kim.size === 12 && !bas.has(1) && bas.size >= 2, `tohum ${t}: büyük çan ${kim.size} soru, basamak ${[...bas]}`);
}
bak(dersAsan === 0, `bir tırmanışta bir dersten 3'ten çok: ${dersAsan} kez`);

/* ── 4) Kurallar ── */
const dogru = (T) => { const s = M.yanitla(T, T.soru.dogru); if (T.durum === 'gecis') M.ileri(T); return s; };
const yanlisSik = (T) => [0, 1, 2, 3].find((i) => i !== T.soru.dogru && !T.soru.kapali.includes(i));
const yanlis = (T) => { const s = M.yanitla(T, yanlisSik(T)); if (T.durum === 'gecis') M.ileri(T); return s; };
for (let t = 0; t < 300; t++) {
    const rnd = tohumlu(9000 + t), S = M.kayit(null, GUN), T = M.kur(S, 1 + (t % 7), { rnd });
    for (let i = 0; i < 40 && T.durum === 'soru'; i++) {
        const once = T.kat, s = rnd() < 0.8 ? dogru(T) : yanlis(T);
        if (s.tip === 'yanlis') bak(T.kat === Math.min(9, Math.floor(once / 3) * 3) && once - T.kat <= 2, `yanlışta ${once} → ${T.kat}`);
        else bak(T.kat === once + 1, 'doğruda bir kat');
    }
}
{
    const S = M.kayit(null, GUN), T = M.kur(S, 2, { rnd: tohumlu(3) });
    dogru(T);
    bak(M.halat(T) && !M.halat(T) && T.halatli, 'halat bir kez takılır');
    const s1 = M.yanitla(T, yanlisSik(T));
    bak(s1.tip === 'tutuldu' && T.kat === 1 && T.semsiye === 5 && T.yanlis === 0 && T.soru.kapali.length === 1 && T.durum === 'soru', 'halat: kat, şemsiye, yıldız değişmez, şık kapanır');
    bak(M.yanitla(T, T.soru.kapali[0]).tip === 'yok', 'kapalı şık seçilmez');
    bak(M.yanitla(T, yanlisSik(T)).tip === 'yanlis' && T.semsiye === 4 && T.yanlis === 1 && T.kat === 0, 'halattan sonraki yanlış sayılır');
    bak(T.durum === 'gecis' && M.yanitla(T, 0).tip === 'yok' && !M.esinti(T) && !M.baykus(T), 'kart açıkken giriş yok');
    M.ileri(T);
    const once = T.soru, gor = S.gor.length;
    bak(M.baykus(T) && T.soru.id !== once.id && T.soru.b === once.b && T.soru.d !== once.d, 'baykuş: aynı basamak, başka ders');
    bak(S.gor.length === gor && !S.yan.includes(once.id) && !M.baykus(T), 'bırakılan soru kayda geçmez, baykuş bir kez');
    const k = M.esinti(T);
    bak(k.length === 2 && !k.includes(T.soru.dogru) && T.soru.kapali.length === 2 && !M.esinti(T), 'esinti iki yanlışı kapatır');
    const geri = [dogru(T), dogru(T), dogru(T)].map((s) => s.geri);
    bak(geri.join() === ',,esinti' && T.yardim.esinti === 1 && T.yardim.baykus === 0, 'balkona ilk çıkışta bir yardım geri gelir: ' + geri);
    yanlis(T);
    bak(T.kat === 3 && T.yanlis === 2 && M.yildiz(T) === 2, 'üçüncü kattaki yanlış yerinde konar; iki yanlış 2 yıldız');
    M.yerYaz(S, T);
    const T2 = M.kur(M.kayit(JSON.parse(JSON.stringify(S)), GUN), 2, { yer: S.yerler[2], rnd: tohumlu(4) });
    bak([T2.kat, T2.yanlis, T2.semsiye, T2.yardim.esinti, T2.yardim.baykus, T2.yardim.halat].join() === [3, 2, 3, 1, 0, 0].join(), 'kaldığı balkondan sürer: ' + [T2.kat, T2.yanlis, T2.semsiye]);
    dogru(T2); dogru(T2);
    bak(M.kur(S, 1).yardim.halat === 0, 'ilk çanda halat yok');
    while (T.durum === 'soru') yanlis(T);
    bak(T.durum === 'semsiye' && T.kat === 3 && !M.surdur({ durum: 'soru' }), 'beşinci yanlışta şemsiye biter');
    M.yerYaz(S, T);
    bak(S.yerler[2].s === 5 && S.yerler[2].d === 1 && S.yerler[2].b === 3, 'bitince yer kaydı: yenilenmiş');
    bak(M.surdur(T) && T.semsiye === 5 && T.kat === 3 && T.yardim.halat === 1 && M.yildiz(T) === 1, 'sürdürme: 5 şemsiye, yardımlar tam, 1 yıldız');
    while (T.durum === 'soru') dogru(T);
    bak(T.durum === 'can' && T.kat === 12, 'çan');
}
bak([3, 6, 9, 12].map(M.saateKadar).join(' ') === '3’e 6’ya 9’a 12’ye', 'ekler: ' + [3, 6, 9, 12].map(M.saateKadar));

/* ── 5) Robotlar ── */
function tirman(S, c, rnd, bil, yardimli, yer) {
    const T = M.kur(S, c, { rnd, yer });
    return { T, oyna() {
        while (T.durum === 'soru') {
            let i;
            if (rnd() < bil) i = T.soru.dogru;
            else {
                if (yardimli) {
                    if (!M.halat(T) && !M.esinti(T) && M.baykus(T)) continue;      // bilmediği soruda tek yardım, sonra tahmin
                }
                const acik = [0, 1, 2, 3].filter((x) => !T.soru.kapali.includes(x));
                i = acik[Math.floor(rnd() * acik.length)];
            }
            M.yanitla(T, i);
            if (T.durum === 'gecis') M.ileri(T);
        }
        return T.durum === 'can';
    } };
}
function olc(bil, yardimli, deneme, n = 2000) {
    const say = Array(deneme).fill(0), yildizlar = [0, 0, 0, 0];
    for (let t = 0; t < n; t++) {
        const r = tirman(M.kayit(null, GUN), 1 + (t % 7), tohumlu(50000 + t * 7), bil, yardimli);
        for (let d = 0; d < deneme; d++) { if (r.oyna()) { for (let k = d; k < deneme; k++) say[k]++; yildizlar[M.yildiz(r.T)]++; break; } M.surdur(r.T); }
    }
    return { oran: say.map((x) => x / n), yildizlar };
}
const kari = olc(0, false, 10), kariY = olc(0, true, 10), orta = olc(0.75, true, 3), zayif = olc(0.6, true, 3), hep = olc(1, false, 1, 300);
const y = (x) => (100 * x).toFixed(1) + '%';
console.log(`  robotlar: karalayan ${y(kari.oran[0])} / 10 denemede ${y(kari.oran[9])} (yardımla ${y(kariY.oran[9])}) · %75 bilen ${orta.oran.map(y).join(' / ')} · %60 bilen ${zayif.oran.map(y).join(' / ')}`);
bak(kari.oran[0] < 0.002, `karalayan tek denemede ${y(kari.oran[0])}`);
bak(kari.oran[9] < 0.03, `karalayan on denemede ${y(kari.oran[9])}`);
bak(orta.oran[0] >= 0.65 && orta.oran[1] >= 0.93, `%75 bilen ${orta.oran.map(y)}`);
bak(hep.oran[0] === 1 && hep.yildizlar[3] === 300, 'hep bilen 3 yıldızla bitirir');

/* ── 6) Kayıt, puan, kilit ── */
{
    const ham = { plays: 9, best: 6400, peaks: 1, day: '2026-9-1', triesToday: 3 }, S = M.kayit(ham, GUN);
    bak(S.plays === 9 && S.best === 6400 && S.peaks === 1 && S.triesToday === 0 && S.day === GUN, 'eski kayıt korunur');
    bak(M.acik(S, 3) && !M.acik(S, 4) && M.siradaki(S) === 1, 'eski zirve: ilk üç çan açık');
    const S0 = M.kayit(null, GUN);
    bak(M.acik(S0, 1) && !M.acik(S0, 2) && !M.acik(S0, 8) && !M.acik(S0, 0), 'yeni çocukta yalnız ilk çan açık');
    const bitir = (yanlisSay, c = 1) => { const T = M.kur(S0, c, { rnd: tohumlu(77 + yanlisSay) }); for (let i = 0; i < yanlisSay; i++) yanlis(T); while (T.durum === 'soru') dogru(T); return M.kazan(S0, T, GUN); };
    let r = bitir(4);
    bak(r.puan === 200 && r.yildiz === 1 && r.ilk && S0.can[1] === 1 && S0.peaks === 1 && S0.best === 102400, 'ilk kazanış 1 yıldız: 200');
    r = bitir(0);
    bak(r.puan === 200 && r.yeniYildiz === 2 && S0.can[1] === 3, 'iki yeni yıldız: 200');
    bak([0, 0, 0, 0, 0].map(() => bitir(0).puan).join() === '100,100,100,50,50' && S0.triesToday === 3 + 2, 'yıldızsız tekrar: günde üç kez jeton');
    S0.day = '2026-12-22';
    bak(bitir(4).puan === 100 && S0.can[1] === 3 && S0.triesToday === 1, 'ertesi gün yeniden jeton; yıldız düşmez');
    bak(bitir(0, 2).puan === 300 && M.acik(S0, 3) && M.siradaki(S0) === 3, '3 yıldız: 300, sıradaki çan açılır');
    bak(JSON.stringify(M.kayit(JSON.parse(JSON.stringify(S0)), S0.day)) === JSON.stringify(S0), 'kayıt yazılıp okununca aynı');
    bak(!M.acik(M.kayit({ can: { 1: 2 }, peaks: 5 }, GUN), 3), 'yeni kayıtta zirve sayısı kilit açmaz');
    for (const bozuk of ['x', 5, [], { yer: { c: 6, b: 3 } }, { yer: { c: 1, b: 4 } }, { can: 'a', gor: 7, yan: [1], yer: 'z' }, { yerler: 'q' }, { yerler: [null, 3], sonCan: 'x' }, { yerler: { 5: { b: 6 }, 1: { b: 12 } }, sonCan: 5 }]) { const B = M.kayit(bozuk, GUN); bak(!Object.keys(B.yerler).length && M.siradaki(B) === 1 && M.kur(B, 1).soru, 'bozuk kayıtla açılır: ' + JSON.stringify(bozuk)); }
}
/* Yer çan başına: menüde başka çana dokunmak kaldığı balkonu silmez */
{
    const cik = (S, c, kat, yer) => { const T = M.kur(S, c, { rnd: tohumlu(600 + c), yer }); while (T.kat < kat) { dogru(T); M.yerYaz(S, T); } return T; }, bas = (S) => Object.entries(S.yerler).map(([c, y]) => c + ':' + y.b).join(' ');
    let S = M.kayit({ plays: 9, can: { 1: 3, 2: 2 }, yer: { c: 3, b: 9, y: 2, s: 4, d: 0, k: [0, 1, 1] } }, GUN);
    bak(bas(S) === '3:9' && !('yer' in S) && M.siradaki(S) === 3 && JSON.stringify(S.yerler[3]) === '{"b":9,"y":2,"s":4,"d":0,"k":[0,1,1]}', 'ilk sürümün tek yeri kendi çanına taşınır: ' + JSON.stringify(S.yerler));
    cik(S, 1, 2);
    bak(bas(S) === '3:9' && M.siradaki(S) === 3, 'Do 2. kattayken bırakıldı: Mi hâlâ saat 9, büyük düğme Mi');
    cik(S, 1, 4);
    bak(bas(S) === '1:3 3:9' && M.siradaki(S) === 1, 'Do 3. saatte bırakıldı: ikisi de durur, büyük düğme son oynanan');
    S = M.kayit(JSON.parse(JSON.stringify(S)), GUN);
    bak(bas(S) === '1:3 3:9' && M.siradaki(S) === 1, 'iki yer de kayıttan geri gelir');
    const D = cik(S, 1, 12, S.yerler[1]);
    M.kazan(S, D, GUN);
    bak(bas(S) === '3:9' && M.sonraki(S, 1) === 3 && M.siradaki(S) === 3, 'Do çalınca yalnız onun yeri silinir, sıra yarıda kalan Mi’de');
    const T = M.kur(S, 3, { rnd: tohumlu(8), yer: S.yerler[3] });
    bak([T.kat, T.yanlis, T.semsiye, T.yardim.esinti].join() === '9,2,4,0', 'Mi aynı balkondan, aynı şemsiyeyle sürer');
    // Baştan başlayan: eski yer ilk balkona dek durur, sonra yenisi yazılır
    cik(S, 3, 2); bak(bas(S) === '3:9', 'baştan başlayıp 2. katta bırakan 9’dan sürdürebilir');
    cik(S, 3, 3); bak(bas(S) === '3:3', 'ilk balkonda yeni yer yazılır');
    // İlk üç çanı açık eski kayıt: Re yarıda, Mi'ye başlanıp bırakıldı → düğme yarıda kalana döner
    const E = M.kayit({ peaks: 1, plays: 4 }, GUN);
    cik(E, 2, 7); cik(E, 3, 1);
    bak(bas(E) === '2:6' && M.siradaki(E) === 2, 'büyük düğme yarıda kalan uyuyan çanı gösterir');
}
/* Uzun oynayış: aynı çocuk 60 tırmanış, kilitlenme yok, kayıt sınırlı kalır */
{
    const rnd = tohumlu(42), S = M.kayit(null, GUN);
    for (let i = 0; i < 60; i++) { const r = tirman(S, 1 + (i % 7), rnd, 0.6, true); if (r.oyna()) M.kazan(S, r.T, GUN); else M.yerYaz(S, r.T); }
    bak(S.gor.length <= 160 && S.yan.length <= 12 && new Set(S.gor).size === S.gor.length, 'görülen ve bekleyen listeleri sınırlı');
}

console.log(hata ? `Bilgi Kulesi motoru: ${hata} HATA, ${gecen} geçti` : `Bilgi Kulesi motoru: ${gecen} denetim geçti (${SORULAR.length} soru)`);
process.exit(hata ? 1 : 0);
