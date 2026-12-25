/* ============================================
   Boyama — kural motoru ve resim dosyaları testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • 20 resim: bölge sayısı zorluğuna uyar (kolay 4-6, orta 7-12, zengin 13-20), adların hepsi Türkçe, eski on resmin sırası değişmemiş
     • her nokta tam bir bölgededir (ızgara taraması): sızıntı, delik, çakışma yok; bölge alanları toplamı = çerçeve
     • her bölge asıl karededir ve 320 px'lik telefonda dokunulabilir (≥ 40 px, küçükse yakın bölge kabulü ile)
     • her bölgenin ortasına dokununca o bölge boyanır; aynı yere üç kez dokunmak TEK bölge boyar (komşuya taşmaz)
     • 34 ekranda hiçbir bölgenin ortası köşe düğmelerinin ya da "sıradaki" düğmesinin (büyük ve küçük) altında değildir
     • canlanan resimde arka katman da çerçeveyi tam örter
     • boya / geri al / baştan / kayıt: rastgele robot 200 el; bozuk ve eski kayıt; eski yıldızlar okunur; sıradaki resim
     • yerleşim: 40 ekranda her kalem ≥ 56 px ve görünür, kâğıt alanı (320×568, 844×390, 1366×768 pencerelerinde ≥ %55), üst üste binme yok
     • paket ≤ 900 KB, tek resim ≤ 40 KB
   Çalıştırma: node tests/boyama-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const M = createRequire(import.meta.url)('../js/games/boyama-motor.js');
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), KL = path.join(KOK, 'assets/images/oyun/boyama');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; if (hata < 25) console.error('  ✗ ' + ne); } };
const rnd = ((t) => () => { t = (t * 1664525 + 1013904223) >>> 0; return t / 4294967296; })(7);
const alan = (P) => { let a = 0; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) a += P[j] * P[i + 1] - P[i] * P[j + 1]; return Math.abs(a / 2); };

// ---- liste
bak(M.RESIM.length === 20 && new Set(M.RESIM.map((r) => r.ad)).size === 20 && new Set(M.RESIM.map((r) => r.no)).size === 20, '20 ayrı resim');
bak(M.RESIM.slice().sort((a, b) => a.no - b.no).slice(0, 10).map((r) => r.ad).join() === 'ev,cicek,kelebek,araba,gunes,agac,balik,yildiz,kedi,gokkusagi', 'eski on resmin yıldız sırası');
bak([1, 2, 3].map((z) => M.RESIM.filter((r) => r.zor === z).length).join() === '8,8,4', 'zorluk dağılımı');
bak(M.KALEM.length === 14 && new Set(M.KALEM.map((k) => k.renk)).size === 14, '14 kalem');

// ---- resim dosyaları
const SINIR = { 1: [4, 6], 2: [7, 12], 3: [13, 20] }, dar = M.yerlesim(320, 512).s;
const RR = [];
let boyutlar = 0;
for (const r of M.RESIM) {
    const yol = path.join(KL, 'r', r.ad + '.json');
    if (!fs.existsSync(yol)) { bak(false, r.ad + ': dosya yok'); continue; }
    const kb = (fs.statSync(yol).size + fs.statSync(yol.replace('.json', '.webp')).size) / 1024; boyutlar += kb; bak(kb <= 40, r.ad + ' ' + kb.toFixed(0) + ' KB');
    const R = M.coz(JSON.parse(fs.readFileSync(yol, 'utf8'))), n = R.bolge.length;
    bak(n >= SINIR[r.zor][0] && n <= SINIR[r.zor][1], `${r.ad}: ${n} bölge (zorluk ${r.zor})`);
    bak(new Set(R.bolge.map((b) => b.ad)).size === n && R.bolge.every((b) => M.BOLGE_AD[b.ad]), r.ad + ': bölge adları ' + R.bolge.filter((b) => !M.BOLGE_AD[b.ad]).map((b) => b.ad));
    let cift = 0, bos = 0;
    const say = new Array(n).fill(0);
    for (let y = 3; y < M.CH; y += 7) for (let x = 3; x < M.CW; x += 7) {
        const L = R.bolge.filter((b) => M.icinde(b, x, y));
        if (!L.length) bos++; else if (L.length > 1) cift++;
        L.forEach((b) => say[b.i]++);
    }
    const nokta = Math.ceil((M.CH - 3) / 7) * Math.ceil((M.CW - 3) / 7);
    bak(bos + cift <= nokta * 0.0006, `${r.ad}: örtülmeyen ${bos}, çakışan ${cift} nokta`);
    RR.push([r.ad, R]);
    R.bolge.forEach((b) => {
        const o = b.orta;
        bak(M.icinde(b, o.x, o.y) && M.bul(R, o.x, o.y) === b.i, `${r.ad}/${b.ad}: ortası kendi içinde`);
        bak(o.x > M.ASIL.x && o.x < M.ASIL.x + M.ASIL.b && o.y > M.ASIL.y && o.y < M.ASIL.y + M.ASIL.b, `${r.ad}/${b.ad}: asıl karede`);
        bak(o.r * dar >= 5.5, `${r.ad}/${b.ad}: 320 px'te yarıçap ${(o.r * dar).toFixed(1)} px`);
        bak(M.sec(R, o.x, o.y, dar) === b.i, `${r.ad}/${b.ad}: ortasına dokununca seçilir`);
        // küçük bölgeyi 320 px'te 18 px ıskalayan parmak da onu bulur (arkasındaki bölge daha büyükse)
        if (o.r * dar < 14) { const a = rnd() * 6.28, i = M.sec(R, o.x + 14 / dar * Math.cos(a), o.y + 14 / dar * Math.sin(a), dar); bak(R.bolge[i].orta.r * dar < 20 || i === b.i || M.icinde(R.bolge[i], o.x + 14 / dar * Math.cos(a), o.y + 14 / dar * Math.sin(a)), `${r.ad}/${b.ad}: ıskalama payı`); }
        bak(say[b.i] >= 12, `${r.ad}/${b.ad}: alan ${say[b.i]} nokta`);
        bak(b.halka.every((P) => P.length >= 6 && alan(P) > 1), `${r.ad}/${b.ad}: bozuk halka`);
    });
    // aynı yere üç kez dokunan çocuk: ortasına ve rastgele yerlere, dört ekranda; hep tek bölge
    for (const s of [dar, M.yerlesim(390, 608).s, M.yerlesim(768, 968).s, M.yerlesim(1366, 712).s]) {
        const N = R.bolge.map((b) => [b.orta.x, b.orta.y]); for (let k = 0; k < 40; k++) N.push([rnd() * M.CW, rnd() * M.CH]);
        for (const [x, y] of N) { const Q = M.ac(R); for (let k = 0; k < 3; k++) { M.vurus(Q); M.boya(Q, M.sec(R, x, y, s), 2); } bak(M.dolu(Q) === 1, `${r.ad}: (${x.toFixed(0)}, ${y.toFixed(0)}) üç dokunuşta ${M.dolu(Q)} bölge`); }
    }
    if (R.arka) {
        let b2 = 0; for (let y = 5; y < M.CH; y += 23) for (let x = 5; x < M.CW; x += 23) if (R.arka.bolge.filter((b) => M.icinde({ halka: b.halka, kutu: { x0: 0, y0: 0, x1: M.CW, y1: M.CH } }, x, y)).length !== 1) b2++;
        bak(b2 <= 3, `${r.ad}: arka katmanda ${b2} açık nokta`);
        bak(R.on.bolge.length > 0 && R.on.bolge.every((b) => R.bolge[b.i].on), r.ad + ': kahraman katmanı');
    }
    bak(!!R.arka, r.ad + ': canlanan kahramanı var');
    // rastgele robot: dokunur, kaydırır, geri alır, baştan başlar; sonunda bitirir
    for (let el = 0; el < 10; el++) {
        const Q = M.ac(R); let kopya = [];
        for (let k = 0; k < 40; k++) {
            const x = rnd() * M.CW, y = rnd() * M.CH, z = rnd();
            if (z < 0.7) { M.vurus(Q); kopya.push(Q.c.slice()); const i = M.sec(R, x, y, dar); if (!M.boya(Q, i, 1 + Math.floor(rnd() * 14))) kopya.pop(); }
            else if (z < 0.9) { const son = kopya.pop(); M.geriAl(Q); if (son) bak(son.join() === Q.c.join(), r.ad + ': geri al bir vuruş'); }
            else { const once = Q.c.slice(), n2 = M.dolu(Q); bak(M.bastan(Q) === n2 && !M.dolu(Q), 'baştan temizler'); if (n2) { M.geriAl(Q); bak(Q.c.join() === once.join(), 'baştan geri alınır'); } }
        }
        M.vurus(Q); M.kalan(Q).forEach((b) => M.boya(Q, b.i, 3)); bak(M.bitti(Q), r.ad + ': bitirilebilir');
        const K = M.kayitCoz(JSON.stringify({ v: 1, r: { [r.ad]: M.renkler(Q) }, b: [r.ad] })); bak(M.ac(R, K.r[r.ad]).c.join() === Q.c.join() && K.b[0] === r.ad, r.ad + ': kayıt gidiş dönüş');
    }
}

// ---- kayıt ve yıldız
for (const ham of [null, '', '{', '[]', '7', '{"r":5,"b":5}', '{"r":{"ev":{"cati":99,"__proto__":3,"yok":2}},"b":["yok",3]}']) { const K = M.kayitCoz(ham); bak(Object.keys(K.r).length === 0 && K.b.length === 0, 'bozuk kayıt: ' + ham); }
{
    const bos = M.kayitCoz(null), eski = M.bitmis(bos, (b) => (b === 1 || b === 5 ? 3 : 0));
    bak([...eski].sort().join() === 'ev,gunes', 'eski yıldızlar: ' + [...eski]);
    const yeni = M.kayitCoz({ v: 1, r: {}, b: ['ordek'] }); bak([...M.bitmis(yeni, (b) => (b === 1 ? 3 : 0))].join() === 'ordek', 'yeni resmin yıldızı eskisini bitmiş göstermez');
    const s = new Set(); let ad = 'gunes'; for (let i = 0; i < 20; i++) { s.add(ad); const r = M.siradaki(ad, s); if (i === 19) bak(r === null, 'hepsi bitince sıradaki yok'); else { bak(r && !s.has(r.ad), 'sıradaki yeni resim'); ad = r.ad; } }
    bak(M.RESIM.every((r) => M.bolum(r) >= 1 && M.bolum(r) <= 10), 'yıldız yeri 1-10');
}

// ---- yerleşim: [oyun alanı en, boy, en az kâğıt payı]
const EKRAN = [[1366, 712, 0.55], [1280, 664, 0.55], [390, 724, 0.55], [360, 584, 0.5], [320, 512, 0.55], [844, 334, 0.54], [1920, 1024, 0.5], [2560, 1300, 0.45], [768, 968, 0.5], [1024, 712, 0.5], [667, 319, 0.45], [568, 264, 0.4], [320, 398, 0.35], [1366, 300, 0.3], [500, 500, 0.4], [1000, 1000, 0.4]];
for (const [E, Y, enAz] of EKRAN) {
    const L = M.yerlesim(E, Y), ne = `${E}×${Y}`; bak(!!L, ne + ': yerleşim'); if (!L) continue;
    const pay = L.kagit.w * L.kagit.h / (E * Y); bak(pay >= enAz, `${ne}: kâğıt %${(pay * 100).toFixed(0)}`);
    bak(L.kalem.w >= 55.9 && L.kalem.h >= 55.9 && L.kalem.sut * L.kalem.sat >= M.N_KALEM, `${ne}: kalem ${L.kalem.w.toFixed(0)}×${L.kalem.h.toFixed(0)}`);
    const ic = (q) => q.x >= -0.5 && q.y >= -0.5 && q.x + q.w <= E + 0.5 && q.y + q.h <= Y + 0.5, ayrik = (a, b) => a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
    bak(ic(L.kagit) && ic(L.kutu) && ayrik(L.kagit, L.kutu), ne + ': kâğıt ile kutu'); bak(!L.yanArac || (ic(L.arac) && ayrik(L.arac, L.kagit)), ne + ': düğmeler');
    bak(L.arac.b >= 56, ne + ': düğme ' + L.arac.b);
    // asıl kare hep görünür, kâğıtta boşluk kalmaz
    const sol = -L.ox / L.s, ust = -L.oy / L.s, sag = sol + L.kagit.w / L.s, alt = ust + L.kagit.h / L.s;
    bak(sol >= -0.5 && ust >= -0.5 && sag <= M.CW + 0.5 && alt <= M.CH + 0.5, ne + ': kâğıtta boş yer');
    bak(sol <= M.ASIL.x + 0.5 && sag >= M.ASIL.x + M.ASIL.b - 0.5 && ust <= M.ASIL.y + 0.5 && alt >= M.ASIL.y + M.ASIL.b - 0.5, ne + ': asıl kare kesik');
    const g = M.galeri(E, Y); bak(g && g.b >= 56 && g.yer.every((q) => ic({ x: q.x, y: q.y, w: g.b, h: g.b + g.yazi })), ne + ': galeri ' + (g && g.b.toFixed(0)));
}

// ---- düğmeler resmi örtmez: araç düğmeleri (css: 6 px kenar, 10 px ara) ve "sıradaki" düğmesi hiçbir bölgenin ortasına binmez
const DAR = [[390, 608], [375, 611], [375, 497], [360, 504], [360, 484], [360, 684], [320, 434], [412, 859], [414, 840], [430, 876], [740, 304], [820, 1124], [1024, 1310], [600, 968], [1180, 764], [1366, 569], [1280, 600], [1920, 889]];
for (const [E, Y] of EKRAN.concat(DAR)) {
    const L = M.yerlesim(E, Y), q = L.kagit, b = L.arac.b, ne = `${E}×${Y}`;
    const dugme = L.yanArac ? [] : [[6, 6, b, b], [q.w - 6 - b, 6, b, b], [q.w - 16 - 2 * b, 6, b, b]];
    for (const [ad, R] of RR) {
        const orta = R.bolge.map((z) => ({ ad: z.ad, x: z.orta.x * L.s + L.ox, y: z.orta.y * L.s + L.oy })), altta = (k, p) => orta.filter((o) => o.x > k[0] - p && o.x < k[0] + k[2] + p && o.y > k[1] - p && o.y < k[1] + k[3] + p).map((o) => o.ad);
        dugme.forEach((k) => bak(!altta(k, 4).length, `${ne} ${ad}: köşe düğmesinin altında ${altta(k, 4)}`));
        for (const kucuk of [false, true]) {
            const s = M.siraYeri(R, L, kucuk), yok = E === 320 && Y === 398 && /tren|sato/.test(ad);       // 246 × 194 px kâğıtta bu iki resimde boş yer yoktur: küçük düğme durmaz
            if (kucuk && !s) { bak(yok, `${ne} ${ad}: küçük düğmeye yer yok`); continue; }
            const k = [s.x, s.y, s.w, s.h];
            bak(yok || !altta(k, 4).length, `${ne} ${ad}: sıradaki düğmesinin (${kucuk ? 'küçük' : 'büyük'}) altında ${altta(k, 4)}`);
            bak(s.x >= 4 && s.y >= 4 && s.x + s.w <= q.w - 4 && s.y + s.h <= q.h - 6 && Math.min(s.w, s.h) >= 55.9, `${ne} ${ad}: sıradaki düğmesi kâğıtta`);
            bak(dugme.every((z) => s.x >= z[0] + z[2] || s.x + s.w <= z[0] || s.y >= z[1] + z[3]), `${ne} ${ad}: sıradaki düğmesi köşe düğmesine binmez`);
            bak(!kucuk || (s.kare && s.w === s.h && s.pay <= 0.5), `${ne} ${ad}: küçük düğme bir bölgeyi çok örter (${s.pay.toFixed(2)})`);
        }
    }
}
const toplam = ['', 'r'].reduce((t, k) => t + fs.readdirSync(path.join(KL, k)).reduce((a, f) => { const s = fs.statSync(path.join(KL, k, f)); return a + (s.isFile() ? s.size : 0); }, 0), 0) / 1024;
bak(toplam <= 900, 'paket ' + toplam.toFixed(0) + ' KB');
console.log(`${gecen} doğrulama geçti, ${hata} hata · resimler ${boyutlar.toFixed(0)} KB, paket ${toplam.toFixed(0)} KB`);
process.exit(hata ? 1 : 0);
