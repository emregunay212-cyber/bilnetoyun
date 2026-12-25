/* ============================================
   Hafıza Kartları kuralları (tarayıcısız): node tests/hafiza-kartlari-motor.mjs
   --------------------------------------------
   1) On bölümün hepsi çift; resimler bölümün anlattığına uyar; gölge ile resim, benzerler doğru sayıda.
   2) Üç robot (kusursuz, unutkan %50, hiç hatırlamayan) sırasıyla 3, 2, 1 yıldız eğiliminde; hepsi her bölümü bitirir.
   3) Rastgele dokunuş kilitlemez; üçüncü kapı ikiyi kapatıp açılır; yardım yalnız görülmüş ikizi gösterir.
   4) Yerleşim: 26 ekranda kapılar ekranda, birbirine ve baykuşa binmez, dokunma yeri yeterli.
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/hafiza-kartlari-motor.js');

let n = 0, kusur = 0;
const ok = (k, ad) => { n++; if (!k) { kusur++; if (kusur < 30) console.error('KUSUR: ' + ad); } };
let tohum = 12345;
const r = () => { tohum = (tohum * 1103515245 + 12345) & 0x7fffffff; return tohum / 0x7fffffff; };

// ---------------------------------------------------------------- 1) bölümler
ok(M.BOLUMLER.length === 10, 'on bölüm');
M.BOLUMLER.forEach((B, i) => { if (i) ok(B.cift >= M.BOLUMLER[i - 1].cift, `${i + 1}. bölüm öncekinden az kapılı değil`); });
const KIM = new Set();
for (let b = 1; b <= 10; b++) {
    const B = M.BOLUMLER[b - 1], yer = new Set();
    for (let t = 0; t < 400; t++) {
        const O = M.baslat(b, r), say = {};
        ok(O.kapilar.length === B.cift * 2, `${b}. bölüm kapı sayısı`);
        O.kapilar.forEach((k, i) => {
            (say[k.kim] = say[k.kim] || []).push(k.golge);
            KIM.add(k.kim);
            const e = O.ikiz(i);
            ok(e >= 0 && e !== i && O.ikiz(e) === i && O.kapilar[e].kim === k.kim, `${b}. bölüm ikizi tek`);
            ok(M.ad(k.kim).length > 1 && !/undefined/.test(M.ad(k.kim)), 'ad: ' + k.kim);
            yer.add(i < O.kapilar.length / 2 ? 'bas' : 'son');
        });
        ok(Object.values(say).every((s) => s.length === 2 && !s[0] | !s[1]), `${b}. bölüm: her resim iki kapıda, en çok biri gölge`);
        const K = Object.keys(say), g = K.filter((k) => say[k].includes(true)), benzer = K.filter((k) => M.SOYLAR.includes(k.split('_')[0]) && K.some((q) => q !== k && q.split('_')[0] === k.split('_')[0]));
        ok(K.length === B.cift, `${b}. bölüm farklı resim sayısı`);
        ok(g.length === (B.golge || 0) && g.every((k) => M.GOLGELI.includes(k)), `${b}. bölüm gölge sayısı`);
        ok(benzer.length === (B.benzer || 0), `${b}. bölüm benzer sayısı ${benzer.length}`);
        ok(K.filter((k) => M.ESYA[k] && !say[k].includes(true)).length === (B.esya || 0), `${b}. bölüm eşya sayısı`);
        if (b <= 3) ok(!(K.includes('rakun') && K.includes('koala')), 'karışan çift bir arada değil');
    }
}
ok(KIM.size >= 24, `en az 24 farklı resim (${KIM.size})`);
ok(M.ad('ayi_bere') === 'Bereli ayı' && M.ad('kopek_atki') === 'Atkılı köpek', 'benzerlerin adı');

// ---------------------------------------------------------------- 2) robotlar. hatirla: daha önce görülen bir kapıyı o anda anımsama olasılığı
function robot(b, hatirla) {
    const O = M.baslat(b, r), gor = new Map();
    let hamle = 0;
    while (!O.bitti() && hamle < 4000) {
        const kapali = O.kapilar.map((_, i) => i).filter((i) => !O.bulunduMu(i)), bil = new Map([...gor].filter(([i]) => !O.bulunduMu(i) && r() < hatirla));
        const cift = [...bil].flatMap(([i, c]) => [...bil].filter(([j, d]) => j > i && d === c).map(([j]) => [i, j]))[0];
        const bilinmez = kapali.filter((i) => !bil.has(i)), sec = (L) => L[Math.floor(r() * L.length)];
        const a = cift ? cift[0] : sec(bilinmez.length ? bilinmez : kapali);
        O.ac(a); hamle++;
        gor.set(a, O.kapilar[a].cift);
        const es = [...bil].find(([i, c]) => i !== a && c === O.kapilar[a].cift), kalan = kapali.filter((i) => i !== a), yeni = kalan.filter((i) => !bil.has(i));
        const c = es ? es[0] : sec(yeni.length ? yeni : kalan);
        O.ac(c); hamle++;
        gor.set(c, O.kapilar[c].cift);
        O.kapat();
    }
    return { yildiz: O.yildiz(), hata: O.hata, hamle, bitti: O.bitti() };
}
const ort = (L) => L.reduce((t, x) => t + x, 0) / L.length;
const tablo = [];
for (let b = 1; b <= 10; b++) {
    const [K, U, Y] = [1, 0.5, 0].map((h) => Array.from({ length: 300 }, () => robot(b, h)));
    [K, U, Y].forEach((R, i) => ok(R.every((x) => x.bitti), `${b}. bölüm: ${['kusursuz', 'unutkan', 'hatırlamayan'][i]} robot bitirir`));
    ok(K.every((x) => x.yildiz === 3 && x.hata === 0), `${b}. bölüm: kusursuz robot hep 3 yıldız, 0 hata`);
    const [u, y] = [U, Y].map((R) => ort(R.map((x) => x.yildiz)));
    tablo.push(`${b}: ${M.BOLUMLER[b - 1].cift} çift | unutkan ${u.toFixed(2)} yıldız, ${ort(U.map((x) => x.hata)).toFixed(1)} hata | hatırlamayan ${y.toFixed(2)}, ${ort(Y.map((x) => x.hata)).toFixed(1)} hata`);
    ok(y <= u, `${b}. bölüm: hatırlamayan, unutkandan iyi değil`);
    if (b >= 4) { ok(u >= 1.6 && u <= 2.6, `${b}. bölüm: unutkan 2 yıldız dolayında (${u.toFixed(2)})`); ok(y <= 1.35, `${b}. bölüm: hiç hatırlamayan 1 yıldız dolayında (${y.toFixed(2)})`); }
}
if (process.argv.includes('--tablo')) console.log(tablo.join('\n'));

// ---------------------------------------------------------------- 3) kurallar
for (let t = 0; t < 3000; t++) {
    const b = 1 + Math.floor(r() * 10), O = M.baslat(b, r);
    let i = 0;
    for (; i < 6000 && !O.bitti(); i++) {
        const oncekiAcik = O.acik, k = Math.floor(r() * (O.kapilar.length + 1)), s = O.ac(k);
        if (oncekiAcik.length === 2 && s.sonuc !== 'yok') ok(s.sonuc === 'acildi' && s.kapanan.length === 2 && O.acik.length === 1, 'üçüncü kapı ikiyi kapatıp açılır');
        if (s.yardim >= 0) ok(s.yardim === O.ikiz(k) && (s.ogret || O.goruldu(s.yardim)), 'yardım görülmüş ikizi gösterir');
        if (r() < 0.3) O.kapat();
        ok(O.acik.length <= 2, 'en çok iki kapı açık');
        if (t > 60 && i > 40) break;
    }
    if (t <= 60) ok(O.bitti(), 'rastgele dokunan bitirir');
}
{
    const O = M.baslat(3, r), a = 0, e = O.ikiz(0), b = [1, 2, 3].find((i) => i !== e), c = [1, 2, 3, 4].find((i) => i !== e && i !== b && i !== O.ikiz(b));
    ok(O.ac(a).sonuc === 'acildi' && O.ac(a).sonuc === 'yok', 'açık kapıya yeniden dokunmak bir şey yapmaz');
    let s = O.ac(b); ok(s.sonuc === 'farkli' && s.hata === false, 'ilk kez açılan kapı hata değil');
    s = O.ac(c); ok(s.sonuc === 'acildi' && s.kapanan.length === 2, 'üçüncü kapı');
    s = O.ac(b); ok(s.sonuc === 'farkli' && s.hata === true && O.hata === 1, 'görülmüş kapıyı yanlış açmak hata');
    O.kapat(); s = O.ac(a); ok(s.yardim === -1, 'tek hatada yardım yok');
    s = O.ac(e); ok(s.sonuc === 'es' && O.bulunan === 1, 'ikizler');
    ok(O.ac(a).sonuc === 'yok', 'bulunan kapı kapanmaz');
}
{   // ikizi görülmüşken başka (yeni) kapıya gitmek de unutmaktır; üst üste iki unutmadan sonra yardım gelir
    const O = M.baslat(9, r), a = 0, e = O.ikiz(0), dis = O.kapilar.map((_, i) => i).filter((i) => i !== a && i !== e);
    O.ac(a); O.ac(dis[0]); O.kapat(); O.ac(e); const s = O.ac(dis.find((i) => i > dis[0] && i !== O.ikiz(dis[0])));
    ok(s.hata === true, 'ikizi görülmüşken başka kapı: hata');
    O.kapat(); O.ac(a); O.ac(dis[0]); O.kapat();
    ok(O.ac(e).yardim === a, 'iki unutmadan sonra ikizi parlar');
}

// ---------------------------------------------------------------- 4) yerleşim
const EKRAN = [[1366, 712], [1366, 569], [1280, 664], [1920, 889], [1920, 1024], [2560, 1244], [1024, 712], [1180, 764], [810, 1024], [768, 968], [820, 1124], [390, 608], [390, 724], [412, 859], [360, 584], [360, 640], [320, 512], [320, 398], [844, 344], [812, 329], [667, 329], [740, 314], [568, 274], [568, 228], [900, 560], [600, 600]];
let enKucuk = [999, ''];
for (const [W, H] of EKRAN) for (const B of M.BOLUMLER) {
    const c = B.cift * 2, Y = M.yerlesim(W, H, c), et = `${W}x${H} ${c} kapı`, { b, h } = Y.kapi;
    ok(Y.kapilar.length === c, et + ' sayı');
    if (b < enKucuk[0]) enKucuk = [b, et];
    ok(b >= (W <= 330 || H < 300 ? 56 : 62), et + ` kapı küçük: ${b}`);
    Y.kapilar.forEach((p, i) => {
        ok(p.x >= 0 && p.y >= 0 && p.x + b <= W + 0.5 && p.y + h <= H + 0.5, et + ` ekranda (${p.x.toFixed(0)},${p.y.toFixed(0)})`);
        for (let j = 0; j < i; j++) { const q = Y.kapilar[j]; ok(Math.abs(p.x - q.x) >= b + 2 || Math.abs(p.y - q.y) >= h + 2, et + ' kapılar binmez'); }
        for (const [ad, k] of [['baykuş', Y.baykus], ['söz', Y.soz], ['fener', Y.fener]]) if (k) ok(p.x >= k.x + k.w - 6 || p.x + b <= k.x + 6 || p.y >= k.y + k.h - 6 || p.y + h <= k.y + 6, et + ' kapı ile ' + ad + ' biner');
    });
    for (const k of [Y.baykus, Y.soz, Y.fener]) if (k) ok(k.x >= -1 && k.y >= -7 && k.x + k.w <= W + 1 && k.y + k.h <= H + 1 && k.w > 40, et + ' kutu ekranda ' + JSON.stringify(k));
    ok(Y.baykus.w >= 44 && Y.baykus.h >= 44, et + ' baykuş dokunulur');
}
if (process.argv.includes('--tablo')) { console.log('en küçük kapı', enKucuk); for (const [W, H] of EKRAN) console.log(`${W}x${H}`, M.BOLUMLER.map((B) => { const Y = M.yerlesim(W, H, B.cift * 2); return `${Y.kapi.satir.join('+')}@${Y.kapi.b}`; }).join('  ')); }

console.log(kusur ? `${kusur} kusur / ${n} denetim` : `Hafıza Kartları motoru: ${n} denetim geçti, ${KIM.size} farklı resim`);
process.exit(kusur ? 1 : 0);
