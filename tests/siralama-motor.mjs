/* ============================================
   Sıralama (Geçit Töreni) — kural, soru ve yerleşim testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • her bölümden 2000 tur: tek doğru sıra, eşit değer yok, yön doğru, tepside sıralı durmaz, yönerge en çok altı sözcük
     • boy ve uzunluk: komşu ikisi arasında belirgin fark · hayvan: komşu oran ≥ 2 · sayı: 1-10, ilk iki tur ardışık, sonrası atlamalı
     • olaylar: en az 10, her biri 3-4 farklı resim, tek sıra (yumurta-tavuk olayında yumurta yerinde gelir); liste aşağıda satır satır yazılıdır (değişirse yeniden düşünülsün)
     • kusursuz robot 3 yıldız · rastgele robot takılmadan biter, 1 yıldız · sekizde bir yanılan 3, dörtte bir yanılan en az 2
     • yerleşim: 19 boyda hiçbir şey taşmaz, binmez; dokunma yeri ≥ 64 px (dar ekranda ≥ 56); boy soran turlarda tepsi ile yer aynı ölçekte
   Çalıştırma: node tests/siralama-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/siralama-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else if (++hata <= 25) console.error('  ✗ ' + ne); };
const R = M.rastgele(20261224), KAR = (n) => (n < 2 ? 1 : n * KAR(n - 1));

// ---------------------------------------------------------------- olay listesi: elle doğrulandı, her biri tek yönlüdür
const OLAY = {
    civciv: 'yumurta > yumurta_catlak > civciv > tavuk', cicek: 'cicek_1 > cicek_2 > cicek_3 > cicek_4', kardan: 'kar_1 > kar_2 > kar_3 > kar_4', pasta: 'pasta_1 > pasta_2 > pasta_3 > pasta_4',
    elma: 'elma > elma_isirik > elma_kocan', dis: 'dis_1 > dis_2 > dis_3', kelebek: 'tirtil > koza > kelebek', dondurma: 'dondurma_1 > dondurma_2 > dondurma_3',
    portakal: 'portakal > portakal_kesik > portakal_suyu', agac: 'agac_1 > agac_2 > agac_3',
};
bak(Object.keys(M.OLAY).length >= 10 && Object.keys(M.OLAY).sort().join() === Object.keys(OLAY).sort().join(), 'olay listesi test ile aynı ve en az 10');
for (const a in OLAY) { bak(M.OLAY[a].adim.map((x) => x[0]).join(' > ') === OLAY[a], `olay ${a}: ${M.OLAY[a].adim.map((x) => x[0])}`); bak(new Set(M.OLAY[a].adim.map((x) => x[1])).size === M.OLAY[a].adim.length && /\.$/.test(M.OLAY[a].soz), `olay ${a}: adlar ve cümle`); }
bak(Object.values(M.HAYVAN).every((h) => h.cm > 0) && Object.keys(M.HAYVAN).length >= 8, 'hayvan listesi');

// ---------------------------------------------------------------- sorular
const TURLER = [['boy', 1, 3], ['hayvan', 1, 4], ['uzun', -1, 4], ['sayi', 1, 5], ['olay', 1, 0], null];
for (let b = 1; b <= 6; b++) {
    const ilkYer = {}, gorulen = new Set();
    for (let t = 0; t < 500; t++) {
        const L = M.bolum(b, R);
        bak(L.length === 4, `B${b}: dört tur`);
        L.forEach((T, no) => {
            const ad = `B${b}.${no + 1} ${T.tur}/${T.alt} [${T.ogeler.map((o) => o.deger)}]`, D = [...T.ogeler].sort((x, y) => x.sira - y.sira).map((o) => o.deger);
            gorulen.add(T.tur + ':' + T.alt); bak(T.ogeler.length === T.n && T.n >= 3 && T.n <= 5, ad + ': öğe sayısı');
            if (TURLER[b - 1]) { const [tur, yon, n] = TURLER[b - 1]; bak(T.tur === tur && T.yon === yon && (!n || T.n === n), ad + ': tür, yön, sayı'); } else bak(T.tur !== 'olay' && (T.tur === 'uzun' ? T.yon === 1 : T.yon === -1), ad + ': karışıkta yön terstir');
            bak(T.ogeler.map((o) => o.sira).sort().join() === D.map((_, i) => i).join(), ad + ': her yere bir öğe');
            bak(D.every((x, i) => !i || (T.yon > 0 ? x > D[i - 1] : x < D[i - 1])), ad + ': kesin sıra, eşit yok');
            bak(!T.ogeler.every((o, i) => o.sira === i), ad + ': tepside sıralı durmasın');
            bak(T.soz.split(' ').length <= 6 && !/undefined|NaN/.test(T.soz + T.oku + T.ogeler.map((o) => o.ad)), ad + ': yönerge ' + T.soz);
            bak(new Set(T.ogeler.map((o) => o.ad)).size === T.n, ad + ': adlar farklı');
            const artan = /küçükten büyüğe|en küçük|kısadan uzuna/iu, azalan = /büyükten küçüğe|en büyük|uzundan kısaya|geriye/iu, dogru = D[1] > D[0] ? artan : azalan, ters = D[1] > D[0] ? azalan : artan;
            if (T.tur !== 'olay') for (const x of [T.soz, T.oku]) bak(dogru.test(x) && !ters.test(x), ad + ': yazılan ve okunan yön sorulanla aynı: ' + x);
            const U = [...D].sort((x, y) => x - y), oran = Math.min(...U.slice(1).map((x, i) => x / U[i]));
            if (T.tur === 'boy') bak(oran >= 1.3, ad + ': boy farkı en az %30, ' + oran);
            if (T.tur === 'uzun') bak(oran >= 1.2, ad + ': uzunluk farkı, ' + oran);
            if (T.tur === 'hayvan') bak(oran >= 2, ad + ': komşu oran ≥ 2, ' + oran);
            if (T.tur === 'sayi') { const ard = U.every((x, i) => !i || x === U[i - 1] + 1); bak(U[0] >= 1 && U[4] <= 10, ad + ': 1-10'); if (b === 4) bak(no < 2 ? ard : !ard, ad + ': önce ardışık, sonra atlamalı'); }
            if (T.tur === 'olay') {
                bak(no < 2 ? T.n === 3 : T.n === 4, ad + ': önce üç, sonra dört resim');
                const hazir = T.ogeler.filter((o) => o.hazir), bekle = !no || T.alt === 'civciv';      // yumurta mı tavuk mu: başı tartışılan olayda ilk resim yerinde gelir
                bak(bekle ? hazir.length === 1 && hazir[0].sira === 0 && T.yuva[0] === T.ogeler.indexOf(hazir[0]) && M.bosYer(T) === T.n - 1 : !hazir.length && M.bosYer(T) === T.n, ad + ': ilk resim ' + (bekle ? 'yerinde' : 'tepside'));
                if (T.n === 4) bak(!T.ogeler.filter((o) => !o.hazir).every((o, i, K) => !i || o.sira > K[i - 1].sira), ad + ': tepsidekiler sıralı durmasın');
            }
            if (no) bak(T.alt + D !== L[no - 1].alt + [...L[no - 1].ogeler].sort((x, y) => x.sira - y.sira).map((o) => o.deger), ad + ': aynı soru arka arkaya');
            const i0 = T.ogeler.findIndex((o) => o.sira === 0); (ilkYer[T.n] = ilkYer[T.n] || Array(T.n).fill(0))[i0]++;
        });
        if (b !== 4) bak(b === 2 || b === 6 || new Set(L.map((T) => T.alt)).size === 4, `B${b}: dört turda dört ayrı nesne`);
    }
    // yalnız "zaten sıralı" diziliş yasak: ilk sıradaki öğenin 1. yerdeki payı ((n-1)! - 1) / (n! - 1), ötekilerde (n-1)! / (n! - 1)
    for (const n in ilkYer) { const top = ilkYer[n].reduce((a, x) => a + x, 0); ilkYer[n].forEach((x, i) => bak(Math.abs(x / top - (KAR(n - 1) - (i ? 0 : 1)) / (KAR(n) - 1)) < 0.035, `B${b}: ilk sıradaki öğe tepsinin ${i + 1}. yerinde %${(100 * x / top).toFixed(0)}`)); }
    if (b === 1) bak(gorulen.size === Object.keys(M.NESNE).length, 'B1: bütün nesneler sorulur');
    if (b === 5) bak(gorulen.size === Object.keys(M.OLAY).length, 'B5: bütün olaylar sorulur');
}

// ---------------------------------------------------------------- hamle, yardım
{
    const T = M.bolum(1, R)[0], i = T.ogeler.findIndex((o) => o.sira === 0), j = T.ogeler.findIndex((o) => o.sira === 2);
    let s = M.dene(T, i, 1); bak(s.s === 'yanlis' && s.yeni && s.yon === 'kucuk' && M.yardim(T, i) === -1, 'küçük öğe orta yere: küçük kaldı, ilk yanlışta yardım yok');
    s = M.dene(T, i, 1); bak(s.s === 'yanlis' && !s.yeni && T.ogeler[i].yanlis === 1 && M.yardim(T, i) === 0, 'aynı yanlış yeni sayılmaz ama yardım gelir');
    bak(M.dene(T, j, 0).yon === 'buyuk', 'büyük öğe küçük yere: büyük geldi');
    bak(M.dene(T, i, 0).s === 'oturdu' && M.dene(T, i, 0).s === 'dolu' && M.dene(T, j, 0).s === 'dolu' && T.yuva[0] === i, 'oturan kilitlenir, dolu yere konmaz');
    bak(M.dene(T, j, 2).bitti === false && M.dene(T, T.ogeler.findIndex((o) => o.sira === 1), 1).bitti === true, 'son öğeyle biter');
    const s2 = M.sonuc([T]); bak(s2.karar === 2 && s2.ilk === 0, 'tek yer kalınca seçim sayılmaz ' + JSON.stringify(s2));
    const G = M.bolum(3, R)[0], a = G.ogeler.findIndex((o) => o.sira === 0), c = G.ogeler.findIndex((o) => o.sira === 3);
    bak(M.dene(G, a, 3).yon === 'buyuk' && M.dene(G, c, 0).yon === 'kucuk', 'uzundan kısaya: uzun olan kısa yere büyük gelir');
}

// ---------------------------------------------------------------- robotlar
function robot(b, yanil) {                                            // yanil: 'rastgele' ya da ilk denemede yanılma olasılığı
    const L = M.bolum(b, R);
    for (const T of L) {
        for (let k = 0; !M.bitti(T); k++) {
            if (k > 200) { bak(false, `B${b}: robot takıldı`); break; }
            const kalan = T.ogeler.map((o, i) => i).filter((i) => T.ogeler[i].yer === null), i = kalan[Math.floor(R() * kalan.length)], o = T.ogeler[i], bos = T.yuva.map((y, q) => q).filter((q) => T.yuva[q] === null && !o.deneme[q]);
            const yanlis = bos.filter((q) => q !== o.sira);
            M.dene(T, i, yanil === 'rastgele' ? bos[Math.floor(R() * bos.length)] : yanlis.length && !o.yanlis && R() < yanil ? yanlis[0] : o.sira);
        }
    }
    return M.sonuc(L).yildiz;
}
const dagil = [];
for (let b = 1; b <= 6; b++) {
    const pay = (y, k, n = 400) => { let s = 0; for (let i = 0; i < n; i++) if (k(robot(b, y))) s++; return s / n; };
    bak(pay(0, (y) => y === 3) === 1, `B${b}: kusursuz robot 3 yıldız`);
    const r = pay('rastgele', (y) => y === 1); dagil.push(`B${b} %${(100 * r).toFixed(0)}`); bak(r >= 0.9, `B${b}: rastgele robot 1 yıldız: %${100 * r}`);
    bak(pay(0.06, (y) => y >= 2) > 0.97, `B${b}: az yanılan çocuk 2-3 yıldız`);
}
bak(M.yildiz(7, 8) === 3 && M.yildiz(6, 8) === 2 && M.yildiz(5, 8) === 1 && M.yildiz(0, 0) === 3, 'yıldız sınırları');

// ---------------------------------------------------------------- yerleşim: oyun alanının (üst çubuğun altı) boyları
const ALAN = [[1366, 712], [1366, 569], [1280, 664], [1920, 889], [2560, 1244], [1024, 712], [1180, 764], [768, 968], [810, 1024], [390, 724], [390, 608], [412, 859], [360, 584], [320, 512], [320, 408], [844, 344], [740, 314], [667, 329], [568, 274]];
let enKucuk = 999;
for (const [E, Y] of ALAN) for (let b = 1; b <= 6; b++) for (let k = 0; k < 6; k++) for (const T of M.bolum(b, R)) {
    const L = M.yerlesim(T, E, Y), ad = `${E}x${Y} B${b} ${T.tur}/${T.alt}`, enAz = L.dar ? 56 : 64;
    const kare = (q, h) => ({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, y0: q.y - h, y1: q.y }), biner = (p, q) => p.x0 < q.x1 - 0.5 && q.x0 < p.x1 - 0.5 && p.y0 < q.y1 - 0.5 && q.y0 < p.y1 - 0.5;
    const Yu = L.yuvalar.map((q) => { const r = kare(q, q.bh); r.y1 += L.levha; return r; }), tep = L.tepsi.filter((q) => !q.hazir), Te = tep.map((q) => kare(q, Math.max(q.bh, enAz)));
    bak([...Yu, ...Te].every((r) => r.x0 >= L.x0 - 1 && r.x1 <= E - 4 && r.y1 <= Y - 3 && r.y0 >= -1), `${ad}: ekranda`);
    bak(Te.every((r, i) => Te.every((q, j) => i >= j || !biner(r, q)) && Yu.every((q) => !biner(r, q))), `${ad}: tepsi binmez`);
    bak(Yu.every((r, i) => Yu.every((q, j) => i >= j || !biner(r, q))), `${ad}: yerler binmez`);
    bak([...L.yuvalar, ...tep].every((q) => q.w >= enAz - 0.01), `${ad}: dokunma yeri ${Math.min(...[...L.yuvalar, ...tep].map((q) => q.w)).toFixed(0)}`);
    if (T.tur === 'boy' || T.tur === 'uzun') bak(L.s === L.t, `${ad}: ölçek aynı`);
    const Ka = { x0: L.kart.x, x1: L.kart.x + L.kart.w, y0: L.kart.y, y1: L.kart.y + L.kart.h }, Se = { x0: L.sef.x, x1: L.sef.x + L.sef.w, y0: L.sef.y, y1: L.sef.y + L.sef.h };
    bak(Ka.x1 <= E && Se.y1 <= Y && L.sef.h >= 70 && !biner(Ka, Se) && [...Yu, ...Te].every((r) => !biner(r, Ka) && !biner(r, Se)), `${ad}: kart ve şef (${L.sef.h.toFixed(0)})`);
    enKucuk = Math.min(enKucuk, ...tep.map((q) => q.bh));
    for (const [i, q] of L.yuvalar.entries()) { const h = M.hedefBul(T, L, q.x, q.y, 24); bak(h === i || T.yuva[i] !== null, `${ad}: ${i}. yerin ortası`); }
}
// en dar durum: aynı nesnenin dört boyu yan yana (en genişi davul); en küçüğü telefonda da görünür kalır
for (const [E, Y] of ALAN.filter((a) => a[0] >= 350 && a[1] >= 300)) for (let k = 0; k < 60; k++) { const T = M.bolum(6, R)[0], b = Math.min(...M.yerlesim(T, E, Y).tepsi.map((q) => q.bh)); bak(b >= 44, `${E}x${Y} ${T.alt}: en küçük boy ${b.toFixed(1)} px`); }

console.log(`Rastgele robot 1 yıldız: ${dagil.join(' · ')} · tepside en kısa öğe ${enKucuk.toFixed(0)} px`);
if (hata) { console.error(`✗ ${hata} hata, ${gecen} geçti`); process.exit(1); }
console.log(`✓ Sıralama motoru: ${gecen} denetim geçti`);
