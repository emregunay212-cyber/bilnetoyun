/* ============================================
   Tuval — çizim motoru testi (Node; tarayıcı gerekmez, birkaç saniye).
   --------------------------------------------
     • her araç: kalem (piksel-kusursuz, boşluksuz), silgi, çizgi, dikdörtgen, daire, kova sınırı, dama, ışık, sprey, geçiş, dış çizgi
     • ayna (yan, dikey, dörtlü) her araçta simetrik; akıllı kat; gizli katmana çizince göz açılır
     • seç-taşı: kesilen parça, vazgeç, bitişik parça; çevirme / döndürme / büyütme
     • geçmiş: rastgele 80 adım geri gidip ileri gelince resim aynı; boş adım sayılmaz
     • kâğıt boyu: büyürken ortalanır, geri küçülünce aynı; kesilen kare sayısı doğru
     • kayıt: gidip gelince aynı (300 renk dâhil), bozuk/eski kayıt null, kota dolunca eski kayıt durur, albüm 24'te dolar, silinen bir kez geri gelir
     • Çizim Kutusu biçimi (duzYaz / duzOku) gidip gelir, bozuk kayıt null · LZW gidip gelir; GIF başlığı, kare sayısı, süre ve çözülen kareler doğru
     • veri: 7 × 12 renk, 60 fikir, Türkçe harfler; damga tablosu (dosya varsa): kaynakta, saydamlık iki değer, ad tek
   Çalıştırma: node tests/tuval-motor.mjs
   ============================================ */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { yaprakOku } from './helpers/tuval-yaprak.mjs';
const gerek = createRequire(import.meta.url);
const M = gerek('../js/games/tuval-motor.js'), V = gerek('../js/games/tuval-veri.js');
const kokten = (y) => new URL('../' + y, import.meta.url);

let hata = 0, gecen = 0;
const bak = (sart, ne) => { if (sart) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const tohumlu = (t) => () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const K = M.renk('#e8332c'), S = M.renk('#1f1f2b'), B = M.renk('#2b7de0');
const ac = (n) => M.ac(M.yeni(n));
const dolu = (T) => T.duz().reduce((t, v) => t + (v ? 1 : 0), 0);
const al = (T, x, y) => T.duz()[y * T.b.n + x];
const esit = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const cek = (T, arac, ayar, ...N) => { const v = T.vurus(arac, { renk: K, boy: 1, ayna: 0, ...ayar }, ...N[0]); N.slice(1).forEach((p) => v.nokta(...p)); return v.bitir(); };
const resim = (T) => { const n = T.b.n, g = T.duz(); return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (g[y * n + x] ? '#' : '.')).join('')); };

/* ── 1) Kalem ── */
let T = ac(16);
cek(T, 'kalem', {}, [0, 0], [15, 5]);
{
    const g = resim(T), kolon = Array.from({ length: 16 }, (_, x) => g.filter((s) => s[x] === '#').length);
    bak(kolon.every((k) => k === 1), 'hızlı sürüklemede boşluk ya da fazlalık: ' + kolon);
}
T = ac(16);
cek(T, 'kalem', {}, [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [5, 5]);
bak(dolu(T) === 4 && [2, 3, 4, 5].every((i) => al(T, i, i) === K), 'piksel-kusursuz: çapraz çizgide basamak kaldı\n' + resim(T).join('\n'));
T = ac(16);
cek(T, 'kalem', {}, [2, 2], [6, 2], [6, 6]);
bak(dolu(T) === 9 && al(T, 6, 2) === K, 'elle çizilen kutunun köşesi yerinde kalır');
T = ac(16);
cek(T, 'kalem', {}, [0, 2], [3, 2], [3, 3], [7, 3], [7, 4], [11, 4]);
bak(dolu(T) === 12 && !al(T, 3, 2) && !al(T, 7, 3), 'yatık çizginin basamağı incelir\n' + resim(T).join('\n'));
T = ac(16);
cek(T, 'kalem', {}, [2, 4], [8, 4], [8, 8], [5, 8], [5, 2]);
bak(al(T, 5, 4) === K, 'kendi üstünden geçen çizgi delinmez');
for (const b of [1, 2, 3, 4]) { T = ac(16); cek(T, 'kalem', { boy: b }, [8, 8]); bak(dolu(T) === b * b, `kalem ${b}: ${dolu(T)} kare`); }
T = ac(16);
cek(T, 'kalem', { boy: 4 }, [0, 0], [-9, -9], [30, 30]);
bak(dolu(T) > 20, 'kâğıdın dışına taşan sürükleme çökmez');
cek(T, 'silgi', { boy: 4 }, [0, 0], [15, 3], [0, 3]);
bak(al(T, 5, 1) === 0, 'silgi boşaltır');

/* ── 2) Şekiller ── */
T = ac(16); cek(T, 'dikdortgen', {}, [2, 2], [9, 9], [6, 5]); bak(dolu(T) === 14, 'boş dikdörtgen 5×4 = 14 kare, ' + dolu(T));
T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [6, 5], [2, 2]); bak(dolu(T) === 20, 'dolu dikdörtgen 5×4');
T = ac(16); cek(T, 'dikdortgen', { esit: true }, [2, 2], [9, 5]); bak(al(T, 9, 9) === K, 'Shift: kare');
T = ac(32); cek(T, 'daire', {}, [4, 4], [20, 20]);
{
    const g = resim(T);
    bak(g.every((s) => s === [...s.slice(0, 25)].reverse().join('') + s.slice(25)), 'daire yana simetrik');
    bak(!al(T, 12, 12) && al(T, 12, 4) === K && al(T, 4, 12) === K, 'boş dairenin içi boş, uçları dolu');
    const once = dolu(T);
    T.kova(12, 12, B);
    bak(dolu(T) > once && !al(T, 0, 0) && !al(T, 4, 4), 'boş daireyi kova doldurur, dışına sızmaz');
}
T = ac(32); cek(T, 'daire', { dolu: true }, [4, 4], [20, 20]); bak(al(T, 12, 12) === K, 'dolu daire');
T = ac(16); cek(T, 'cizgi', {}, [0, 0], [3, 12], [15, 0]); bak(dolu(T) === 16 && resim(T)[0] === '#'.repeat(16), 'çizgi yalnız son hâliyle kalır');

/* ── 3) Kova ── */
T = ac(16); cek(T, 'dikdortgen', { renk: S }, [3, 3], [10, 10]); T.kova(5, 5, K);
bak(al(T, 4, 4) === K && al(T, 9, 9) === K && al(T, 3, 3) === S && !al(T, 2, 2) && !al(T, 11, 11), 'kova sınırda durur');
T.kova(0, 0, B); bak(al(T, 15, 15) === B && al(T, 5, 5) === K, 'kova dışarıyı boyar');
bak(T.kova(0, 0, B) === false, 'aynı renge kova: adım sayılmaz');
{   // Kolay görünümde katman yok: kova her kareyi üstte göründüğü katta boyar, seçili kat yerinde kalır
    T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [2, 2], [9, 5]); T.katSec(1); cek(T, 'dikdortgen', { dolu: true }, [2, 6], [9, 9]); T.katSec(0);
    T.kova(3, 3, B, { akilli: true }); bak(al(T, 3, 3) === B && al(T, 3, 8) === B && dolu(T) === 64 && T.kat === 0, 'akıllı kova: iki kattaki aynı renk birden boyanır, kat değişmez');
}

/* ── 3b) Boyama: GERÇEK resimlerin hepsi. Yapay resimle sınanınca iç alanın opak beyazı gözden kaçmıştı ── */
{
    const { D, parca } = yaprakOku(fileURLToPath(new URL('..', import.meta.url))), BEYAZ = M.renk('#ffffff');
    bak(D.cizgiler.length >= 27, 'boyama resmi sayısı ' + D.cizgiler.length);
    for (const q of D.cizgiler) {
        const p = parca(q.b[32] || q.b[16]), C = M.ac(M.boyamadan(p)), n = C.b.n, x0 = (n - p.en) >> 1, y0 = (n - p.boy) >> 1, ad = 'boyama ' + q.id + ': ';
        const tur = new Uint8Array(n * n);                 // 0 dışarısı, 1 içi, 2 çizgi
        p.px.forEach((v, i) => { tur[(Math.floor(i / p.en) + y0) * n + i % p.en + x0] = !v ? 0 : v === BEYAZ ? 1 : 2; });
        const ic = [...tur.keys()].filter((i) => tur[i] === 1), cizgi = [...tur.keys()].filter((i) => tur[i] === 2), ilk = C.duz();
        const saglam = () => { const g = C.duz(); return cizgi.every((i) => g[i] === ilk[i]); };
        bak(ic.length > 100 && cizgi.length > 60, ad + `iç ${ic.length}, çizgi ${cizgi.length}`);
        bak(ilk.every((v, i) => (tur[i] === 2) === !!v), ad + 'yalnız çizgiler görünür, içi boştur');

        const [ox, oy] = [ic[ic.length >> 1] % n, Math.floor(ic[ic.length >> 1] / n)];
        cek(C, 'kalem', {}, [0, oy], [n - 1, oy]);
        bak(C.duz().every((v, i) => (Math.floor(i / n) === oy && tur[i] !== 2 ? v === K : v === ilk[i])), ad + 'kalem çizginin altından görünür');
        cek(C, 'silgi', { boy: 4 }, [0, oy], [n - 1, oy]); bak(esit(C.duz(), ilk), ad + 'silgi yalnız boyayı siler');
        C.yapistir([{ p: M.parca(9, 9, new Uint32Array(81).fill(B)), x: ox - 4, y: oy - 4 }]);
        bak(al(C, ox, oy) === B && saglam(), ad + 'damga çizginin altında görünür'); C.geri();

        let sizan = 0, kat = 0, bozuk = 0;                 // her bölge ayrı ayrı: kova dışarı sızmaz
        const gorulen = new Uint8Array(n * n);
        for (const i of ic) {
            if (gorulen[i]) continue;
            C.kova(i % n, Math.floor(i / n), K, { akilli: true });
            C.duz().forEach((v, j) => { if (v === K) { gorulen[j] = 1; if (tur[j] !== 1) sizan++; } });
            if (C.kat) kat++;
            if (!saglam()) bozuk++;
        }
        bak(!sizan, ad + `kova ${sizan} kare dışarı sızdı`); bak(!kat, ad + 'kovadan sonra seçili kat boya katıdır'); bak(!bozuk, ad + 'kova çizgiyi bozmaz');
        C.kova(0, 0, B, { akilli: true }); bak(ic.every((i) => C.duz()[i] === K) && al(C, 0, 0) === B && saglam(), ad + 'dışarısı boyanınca içi değişmez');
        cek(C, 'kalem', { boy: 4 }, [0, oy], [n - 1, oy]); bak(saglam(), ad + 'kovadan sonra kalem çizgiyi boyamaz');
        const kc = cizgi[cizgi.length >> 1], once = C.duz();
        C.kova(kc % n, Math.floor(kc / n), S, { akilli: true }); bak(saglam() && !esit(C.duz(), once), ad + 'çizgiye denk gelen dokunuş yanındaki yeri boyar');
        const boyali = C.duz();
        bak(C.temizle() && esit(C.duz(), ilk), ad + '"Hepsini sil" resmi ilk hâline getirir'); C.geri(); bak(esit(C.duz(), boyali), ad + '"Hepsini sil" geri alınır');
        const o = JSON.parse(JSON.stringify(M.paketle(C.b))), g = M.ac(M.coz(o)); bak(g.b.cizgi && esit(g.duz(), boyali), ad + 'kayıt gidip gelince aynı');
        g.katSec(2); g.temizle(); bak(esit(g.duz(), ilk), ad + 'çizgi katı seçilemez'); cek(g, 'kalem', { boy: 4 }, [0, oy], [n - 1, oy]); bak(cizgi.every((i) => g.duz()[i] === ilk[i]), ad + 'yeniden açılınca da çizgi bozulmaz');

        // Eski biçimli kayıt (c: 1): beyaz da çizgiyle birlikte üst kattaydı. Çocuk aynı resmi görür, artık içine de çizebilir
        const e = M.yeni(n), ust = e.kareler[0][2]; e.kareler[0][0].fill(B); p.px.forEach((v, i) => { ust[(Math.floor(i / p.en) + y0) * n + i % p.en + x0] = v; }); ust[ic[0]] = K;
        const E = M.ac(M.coz(Object.assign(JSON.parse(JSON.stringify(M.paketle(e))), { c: 1 })));
        bak(E.b.cizgi && E.duz().every((v, i) => v === (tur[i] === 2 ? ilk[i] : i === ic[0] ? K : tur[i] === 1 ? 0 : B)), ad + 'eski kayıt aynı görünür');
        cek(E, 'kalem', { boy: 4 }, [0, oy], [n - 1, oy]); bak(al(E, ox, oy) === K && cizgi.every((i) => E.duz()[i] === ilk[i]), ad + 'eski kayda çizilir');
        E.temizle(); bak(esit(E.duz(), ilk), ad + 'eski kayıt da ilk hâline döner');
    }
    // Katlar ve kareler: çizgi katı kilitli, boş kare de çizgilerle gelir
    const C = M.ac(M.boyamadan(parca(D.cizgiler[0].b[32]))), ilk = C.duz();
    cek(C, 'kalem', {}, [0, 0]); C.katTasi(1); bak(C.kat === 1 && C.katTasi(1) === false && C.b.cizgi && al(C, 0, 0) === K, 'boyama: boya katı çizgi katının üstüne çıkmaz'); C.temizle();
    C.kareEkle(); bak(C.b.kareler.length === 2 && esit(C.duz(), ilk), 'boyama: boş kare çizgilerle gelir');
    C.boyutla(48); C.boyutla(32); C.temizle(); bak(esit(C.duz(), ilk), 'boyama: kâğıt boyu değişince de çizgiler durur');
    bak(C.parcaBagli(ilk.findIndex((v) => v) % 32, Math.floor(ilk.findIndex((v) => v) / 32)) === null, 'boyama: Taşı çizgiyi koparmaz');
}

/* ── 3c) Kolay görünümün katı ── */
{
    T = ac(16); T.katSec(1); cek(T, 'dikdortgen', { dolu: true }, [2, 2], [9, 9]); T.katSec(0);
    T.kolayKat(); bak(T.kat === 1, 'Kolay: üstteki dolu kata çizilir'); cek(T, 'kalem', { renk: B }, [4, 4]); bak(al(T, 4, 4) === B, 'Kolay: çizilen görünür');
    T.katSec(0); cek(T, 'dikdortgen', { dolu: true, renk: S }, [2, 2], [9, 9]); T.kolayKat(); cek(T, 'silgi', { boy: 4, tum: true }, [5, 5]); bak(!al(T, 5, 5), 'Kolay: silgi altta kalanı da siler');
    T.geri(); bak(al(T, 5, 5) === K, 'Kolay silgi tek adımda geri alınır'); T.katGoz(1); T.kolayKat(); bak(T.kat === 0, 'gizli kat seçilmez');
    T = ac(16); T.katSec(2); T.kolayKat(); bak(T.kat === 0, 'boş resimde alt kat');
}

/* ── 4) Öteki fırçalar ── */
T = ac(16); cek(T, 'dama', { boy: 4 }, [4, 4], [10, 4]);
{ const g = T.duz(); let iyi = dolu(T) > 8; g.forEach((v, i) => { if (v && ((i % 16) + Math.floor(i / 16)) & 1) iyi = false; }); bak(iyi, 'dama: iki komşu kare birden dolmaz'); }
T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [0, 0], [7, 7]); cek(T, 'isik', { boy: 2 }, [2, 2], [5, 2], [2, 2]);
bak(al(T, 3, 2) === M.aydinlat(K) && al(T, 7, 7) === K && !al(T, 9, 9), 'aydınlat: tek vuruşta bir kez, yalnız dolu kare');
cek(T, 'isik', { koyu: true }, [7, 7]); bak(al(T, 7, 7) === M.koyult(K), 'koyult');
T = ac(32); cek(T, 'sprey', { boy: 3, rastgele: tohumlu(5) }, [16, 16], [16, 16], [16, 16], [16, 16]);
{ const g = T.duz(); let uzak = 0; g.forEach((v, i) => { if (v) uzak = Math.max(uzak, Math.hypot(i % 32 - 16, Math.floor(i / 32) - 16)); }); bak(dolu(T) > 6 && uzak <= 5, `sprey: ${dolu(T)} kare, en uzak ${uzak}`); }
T = ac(16); cek(T, 'dikdortgen', { renk: S }, [2, 2], [13, 13]); cek(T, 'gecis', { renk2: B }, [7, 3], [7, 12]);
{ const g = T.duz(), say = (y, r) => { let t = 0; for (let x = 3; x < 13; x++) if (g[y * 16 + x] === r) t++; return t; }; bak(say(3, K) >= 9 && say(12, B) >= 9 && say(7, K) > 1 && say(7, B) > 1 && !g[0] && g[2 * 16 + 2] === S, 'geçiş: üstte ilk renk, altta ikinci, ortada karışık, dışarı taşmaz'); bak(new Set(g).size === 4, 'geçiş yeni renk üretmez'); }
T = ac(16); cek(T, 'gecis', { renk2: B }, [3, 3]); bak(al(T, 0, 0) === K && al(T, 15, 15) === B, 'geçiş: yalnız dokununca yukarıdan aşağı');
T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [3, 3], [5, 5]); cek(T, 'kalem', {}, [12, 12]);
T.kenar(4, 4, S); bak(al(T, 2, 3) === S && !al(T, 11, 12) && !al(T, 2, 2), 'dış çizgi: dokunulan parça');
T.kenar(9, 9, B); bak(al(T, 11, 12) === B && al(T, 1, 3) === B, 'dış çizgi: boşa dokununca bütün çizim');

/* ── 5) Ayna ── */
for (const [arac, N] of [['kalem', [[1, 2], [5, 9]]], ['silgi', [[1, 2], [5, 9]]], ['cizgi', [[1, 1], [6, 4]]], ['dikdortgen', [[1, 1], [6, 4]]], ['daire', [[1, 1], [6, 5]]], ['isik', [[1, 2], [5, 9]]], ['sprey', [[4, 4], [5, 5]]]]) {
    for (const ayna of [1, 2, 3]) {
        T = ac(16);
        if (arac === 'silgi' || arac === 'isik') T.kova(0, 0, B);
        const taban = T.duz();
        cek(T, arac, { ayna, boy: 2, rastgele: tohumlu(3) }, ...N);
        const g = T.duz();
        let iyi = !esit(g, taban);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if ((ayna & 1) && g[y * 16 + x] !== g[y * 16 + 15 - x]) iyi = false; if ((ayna & 2) && g[y * 16 + x] !== g[(15 - y) * 16 + x]) iyi = false; }
        bak(iyi, `ayna ${ayna}: ${arac} simetrik değil`);
    }
}
T = ac(16); cek(T, 'dikdortgen', { renk: S, ayna: 1 }, [1, 1], [5, 5]); T.kova(3, 3, K, { ayna: 1 }); bak(al(T, 12, 3) === K && !al(T, 8, 8), 'ayna: kova iki yanı da boyar');
{ const p = M.parca(2, 1, Uint32Array.of(K, B)); T = ac(16); T.yapistir(M.izler(p, 1, 2, 3, 16)); bak(al(T, 1, 2) === K && al(T, 14, 2) === K && al(T, 13, 2) === B && al(T, 1, 13) === K && al(T, 14, 13) === K, 'ayna: damga dört köşede, yüzü ters'); }

/* ── 6) Katlar, kareler ── */
T = ac(16); cek(T, 'kalem', {}, [3, 3]); T.katSec(1); cek(T, 'kalem', { renk: B }, [3, 3]);
bak(al(T, 3, 3) === B, 'üst kat üstte'); T.katGoz(1); bak(al(T, 3, 3) === K, 'göz kapanınca alttaki görünür');
cek(T, 'kalem', { renk: S }, [4, 4]); bak(T.b.goz[1] === 1 && al(T, 4, 4) === S, 'gizli kata çizince göz açılır');
T.katSec(0); T.katTasi(1); bak(al(T, 3, 3) === K && T.kat === 1, 'kat sırası değişir');
T.kareEkle(); bak(T.b.kareler.length === 2 && T.kare === 1 && dolu(T) === 0, 'boş kare eklendi');
T.kareSec(0); T.kareKopyala(); bak(T.b.kareler.length === 3 && T.kare === 1 && al(T, 3, 3) === K, 'kare kopyalandı');
cek(T, 'kalem', { renk: S }, [9, 9]); T.kareSec(0); bak(!al(T, 9, 9), 'kopya özgün kareyi değiştirmez');
T.kareSec(1); T.kareTasi(1); bak(T.kare === 2 && al(T, 9, 9) === S, 'kare sağa taşındı');
while (T.kareEkle()); bak(T.b.kareler.length === M.EN_COK_KARE, 'en çok 12 kare');
while (T.kareSil()); bak(T.b.kareler.length === 1, 'son kare silinmez');

/* ── 7) Seç-taşı ve parça ── */
T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [2, 2], [4, 3]); cek(T, 'kalem', { renk: B }, [5, 4]); cek(T, 'kalem', { renk: S }, [12, 12]);
{
    const once = T.duz(), P = T.parcaKes(0, 0, 8, 8);
    bak(P.x === 2 && P.y === 2 && P.parca.en === 4 && P.parca.boy === 3 && dolu(T) === 1, 'kesilen parça boş kenarsız');
    T.vazgec(); bak(esit(T.duz(), once), 'vazgeç: parça yerine döner');
    const Q = T.parcaBagli(3, 3); bak(Q.parca.px.filter(Boolean).length === 7, 'dokununca bitişik parça (çapraz dâhil)');
    T.birak(M.izler(Q.parca, 8, 8, 0, 16)); bak(al(T, 8, 8) === K && !al(T, 2, 2) && dolu(T) === 8, 'parça taşındı');
    T.geri(); bak(esit(T.duz(), once), 'taşıma tek adım');
    bak(T.parcaKes(7, 7, 9, 9) === null && T.parcaBagli(0, 15) === null && !T.acikMi(), 'boş yer seçilmez');
}
{
    const p = M.parca(2, 3, Uint32Array.of(1, 2, 3, 4, 5, 6)), px = (q) => [...q.px].join('');
    bak(px(M.yanCevir(p)) === '214365' && px(M.dikeyCevir(p)) === '563412', 'çevirme');
    bak(px(M.dondur(p)) === '531642' && M.dondur(p).en === 3 && px(M.dondur(M.dondur(M.dondur(M.dondur(p))))) === '123456', '90° döndürme');
    const b = M.buyut(p, 2); bak(b.en === 4 && b.boy === 6 && px(b).startsWith('11221122'), 'tam kat büyütme');
}

/* ── 8) Geçmiş ── */
{
    const r = tohumlu(11), n = (k) => Math.floor(r() * k);
    T = ac(32);
    const H = [], renk = () => [K, S, B][n(3)];
    let bosa = 0;
    while (H.length < 80 && bosa < 4000) {
        const once = M.paketle(T.b), i = n(12), p = () => [n(T.b.n), n(T.b.n)];
        const oldu = i < 6 ? cek(T, ['kalem', 'silgi', 'cizgi', 'dikdortgen', 'daire', 'dama'][i], { renk: renk(), boy: 1 + n(4), ayna: n(4), dolu: r() > 0.5 }, p(), p(), p())
            : i === 6 ? T.kova(...p(), renk()) : i === 7 ? T.kareEkle() : i === 8 ? T.kareTasi(n(2) ? 1 : -1) : i === 9 ? T.temizle() : i === 10 ? (T.katSec(n(3)), T.katTasi(1)) : T.boyutla(M.BOYLAR[n(5)]);
        if (oldu) H.push([JSON.stringify(once), JSON.stringify(M.paketle(T.b))]); else bosa++;
    }
    const son = JSON.stringify(M.paketle(T.b)), govde = (s) => { const o = JSON.parse(s); return [o.n, o.k, o.p, o.d].join(); };
    let iyi = H.length === 80;
    for (let i = H.length - 1; i >= 0; i--) { iyi = T.geri() && iyi; if (govde(JSON.stringify(M.paketle(T.b))) !== govde(H[i][0])) { iyi = false; console.error('geri', i); break; } }
    bak(iyi && !T.geriVar(), '80 adım geri: her adım öncekiyle aynı');
    while (T.ileri()); bak(JSON.stringify(M.paketle(T.b)) === son && !T.ileriVar(), '80 adım ileri: resim aynı');
    T.geri(); cek(T, 'kalem', { renk: M.renk('#123456') }, [1, 1]); bak(!T.ileriVar(), 'geri aldıktan sonra çizince ileri biter');
}
T = ac(16); bak(cek(T, 'silgi', {}, [3, 3]) === false && !T.geriVar(), 'boş kâğıtta silgi adım değildir');
{ const v = T.vurus('kalem', { renk: K, boy: 1 }, 2, 2); v.nokta(9, 9); v.iptal(); bak(dolu(T) === 0 && !T.geriVar(), 'iptal edilen vuruş iz bırakmaz'); }

/* ── 9) Kâğıt boyu ── */
T = ac(16); cek(T, 'dikdortgen', { dolu: true }, [0, 0], [15, 15]);
{ const once = T.duz(); T.boyutla(32); bak(T.b.n === 32 && al(T, 8, 8) === K && !al(T, 7, 7) && al(T, 23, 23) === K, 'büyürken ortalanır'); bak(T.kesilen(16) === 0 && T.boyutla(16) && esit(T.duz(), once), 'geri küçülünce aynı'); }
T.boyutla(24); cek(T, 'kalem', {}, [0, 0]); bak(T.kesilen(16) === 1, 'kesilecek kare sayısı'); bak(T.boyutla(20) === false, 'tanınmayan boy');

/* ── 10) Yazı ── */
for (const h of 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyz0123456789!?') bak(V.HARF[h] && M.yazi(h, K, 32), 'harf yok: ' + h);
{ const S_ = new Set([...'IİıiOÖUÜGĞSŞCÇoöuügğsşcç'].map((h) => { const p = M.yazi(h, K, 32); return p.en + 'x' + p.boy + [...p.px].map((v) => (v ? 1 : 0)).join(''); })); bak(S_.size === 24, 'Türkçe harfler birbirinden ayrılır: ' + S_.size); }
{ const p = M.yazi('MERHABA ZIP', K, 32); bak(p.en <= 32 && p.boy > 12, 'uzun yazı alt satıra geçer'); bak(M.yazi('☃ ', K, 32) === null && M.yazi('â', K, 32).en === 4, 'bilinmeyen harf atlanır, şapkalı â → a'); }

/* ── 11) LZW ve kayıt ── */
for (const [ad, n, f, m] of [['boş', 0, () => 0, 8], ['tek renk', 50000, () => 0, 2], ['rastgele', 40000, tohumlu(1), 8], ['rastgele 4', 60000, tohumlu(2), 2], ['desen', 30000, (i) => (i % 7) / 8, 3]]) {
    const v = Uint8Array.from({ length: n }, (_, i) => Math.floor(f(i) * (1 << m))), g = M.lzwCoz(M.lzw(v, m), m, n);
    bak(g && esit(g, v), 'LZW: ' + ad);
}
{
    const r = tohumlu(9);
    T = ac(64); T.kareEkle(); T.katSec(2);
    const d = new Uint32Array(4096).map((_, i) => (i % 3 ? 0x1000000 | Math.floor(r() * 300) * 777 : 0));
    T.yapistir([{ p: M.parca(64, 64, d), x: 0, y: 0 }]); T.hizSec(2); T.katGoz(1);
    const o = JSON.parse(JSON.stringify(M.paketle(T.b))), b = M.coz(o);
    bak(b && b.n === 64 && b.hiz === 2 && b.goz.join('') === '101' && b.kareler.every((k, i) => k.every((q, j) => esit(q, T.b.kareler[i][j]))), 'kayıt gidip gelince aynı (300 renk, 2 kare)');
    for (const [ad, k] of [['null', null], ['metin', 'x'], ['boy', { ...o, n: 30 }], ['kare', { ...o, k: 13 }], ['kesik', { ...o, d: o.d.slice(0, 400) }], ['renksiz', { ...o, p: 'ff0000' }], ['kötü renk', { ...o, p: '<img>!' }], ['veri', { ...o, d: '***' }], ['yarım kare', { ...o, k: 1 }], ['eski biçim', [['#FFFFFF']]]]) bak(M.coz(k) === null, 'bozuk kayıt açıldı: ' + ad);
    let t = 7; const q = tohumlu(4);
    for (let i = 0; i < 400; i++) { const s = [...o.d]; s[Math.floor(q() * s.length)] = 'A'; const c = M.coz({ ...o, d: s.join('') }); if (c && c.kareler.length !== 2) t = 0; }
    bak(t === 7, 'rastgele bozulan kayıt çökmez');
}
{
    let kota = Infinity;
    const kutu = {}, depo = { getItem: (k) => (k in kutu ? kutu[k] : null), setItem: (k, v) => { if (v.length > kota) throw new Error('QuotaExceededError'); kutu[k] = v; } };
    const A = M.album(depo);
    bak(A.liste().length === 0 && A.aktif() === null, 'boş albüm');
    T = ac(16); cek(T, 'kalem', {}, [1, 1]);
    const r = A.kaydet(null, T.b); bak(r.id && A.aktif().id === r.id && esit(M.coz(A.aktif()).kareler[0][0], T.b.kareler[0][0]), 'çizim saklandı');
    cek(T, 'kalem', {}, [2, 2]); A.kaydet(r.id, T.b); bak(A.liste().length === 1, 'aynı çizim üstüne yazılır');
    bak(A.kaydet(null, ac(16).b).id === null && A.liste().length === 1, 'boş resim albüme girmez');
    { const y = A.kaydet(null, T.b).id; bak(y && A.kaydet(y, ac(16).b).id === null && A.liste().length === 1 && A.aktif() === null && !A.silinenVar(), 'boşalan resmin kaydı kalkar, "silindi" şeridi çıkmaz'); A.sec(r.id); }
    const c = A.cogalt(r.id); bak(c.id && c.id !== r.id && A.liste().length === 2, 'çoğaltıldı');
    bak(A.sil(c.id) && A.liste().length === 1 && A.silinenVar() && A.geriKoy() && A.liste().length === 2 && !A.geriKoy(), 'silinen bir kez geri gelir');
    kota = kutu[M.ANAHTAR].length + 5; const eski = kutu[M.ANAHTAR];
    bak(A.kaydet(null, T.b).hata === 'yer' && kutu[M.ANAHTAR] === eski, 'kota dolunca eski kayıt bozulmaz'); kota = Infinity;
    while (!A.dolu()) A.kaydet(null, T.b);
    bak(A.liste().length === 24 && A.kaydet(null, T.b).hata === 'dolu' && A.cogalt(r.id).hata === 'dolu' && A.kaydet(r.id, T.b).id === r.id, '24 çizimde dolar, var olan yine saklanır');
    kutu[M.ANAHTAR] = '{"v":1,"liste":[{"id":5},null,{"id":"a","n":16,"k":1,"p":"","d":"!"}]'; bak(A.liste().length === 0, 'yarım JSON: boş albüm, çökme yok');
    kutu[M.ANAHTAR] = '{"v":1,"liste":[{"id":5},null,{"id":"a","n":16,"k":1,"p":"","d":"!"}]}'; bak(A.liste().length === 1 && M.coz(A.liste()[0]) === null, 'bozuk tek kayıt ötekileri düşürmez');
    bak(M.album({ getItem() { throw new Error('kapalı'); }, setItem() { throw new Error('kapalı'); } }).kaydet(null, T.b).hata === 'kapali', 'depo kapalıyken çökmez, "yer kalmadı" demez');
    const L = M.album(depo); delete kutu[M.ANAHTAR];
    const [a1, b1, c1] = [1, 2, 3].map(() => L.kaydet(null, T.b).id); L.sil(a1); L.sil(c1); L.sil(b1);
    bak(L.geriKoy() && L.liste()[0].id === b1 && L.geriKoy() && L.geriKoy() && !L.geriKoy() && !L.silinenVar() && L.liste().length === 3, 'art arda silinenlerin hepsi sondan başa geri gelir');
}
{   // tipik bir çizim ne kadar yer tutar: 24 tanesi 5 MB kotaya rahat sığmalı
    T = ac(64); for (let i = 0; i < 11; i++) { cek(T, 'daire', { dolu: true, renk: [K, S, B][i % 3] }, [4 + i, 4], [40 + i, 40]); cek(T, 'gecis', { renk2: B }, [60, 60]); T.kareKopyala(); }
    const kb = JSON.stringify(M.paketle(T.b)).length / 1024; bak(kb * 24 < 2500, `12 kareli 64'lük çizim ${kb.toFixed(1)} KB`);
}

/* ── 11) Yazı kelimeden bölünür ── */
{
    const sat = (m, n) => M.yazi(m, K, n), W = (m) => sat(m, 999).en;
    for (const [a, b, n] of [['Ayşe', 'Yılmaz', 32], ['ağaç', 'ev', 24], ['kar', 'tanesi', 32]]) {
        const p = sat(a + ' ' + b, n);
        bak(p.en <= n && p.boy > 12 && p.en === Math.max(W(a), W(b)), `"${a} ${b}" ${n} karede iki satır, kelime bölünmez (${p.en}×${p.boy})`);
    }
    bak(sat('Kardanadamlar', 24).en <= 24, 'sığmayan tek kelime harften bölünür'); bak(sat('a b', 99).boy < 12 && sat('  a  ', 99).en === W('a'), 'boşluklar'); bak(sat('...', 9) === null || sat('...', 9).en > 0, 'noktalama çökmez');
}

/* ── 11a) Yazı işareti, elde tutulan parça ── */
{
    T = ac(32); const p = M.yazi('Kuş', K, 32);
    T.yapistir([{ p, x: 2, y: 2 }], true); bak(T.b.yazi && M.coz(M.paketle(T.b)).yazi, 'yazı işareti kayıtta durur'); bak(!('y' in M.duzYaz(T)) && !('yazi' in M.duzYaz(T)), 'işaret gönderilen kayda girmez');
    T.geri(); bak(!T.b.yazi, 'yazı geri alınınca işaret kalkar'); T.ileri(); bak(T.b.yazi, 'ileri alınınca döner'); T.temizle(); bak(!T.b.yazi, 'her şey silinince işaret kalkar');
    cek(T, 'kalem', {}, [0, 0], [5, 0]); const g = T.kutulu([{ p, x: 2, y: 9 }], true);
    bak(g.yazi && !T.b.yazi && dolu(T) === 6 && M.ac(g).duz().filter(Boolean).length === 6 + p.px.filter(Boolean).length, 'kutulu(): elde tutulan parça yalnız saklanan kopyaya girer');
    const q = T.parcaBagli(2, 0); bak(T.acikMi() && M.ac(T.kutulu([{ p: q.parca, x: 10, y: 10 }])).duz().filter(Boolean).length === 6, 'kutulu(): kesilen parça yeni yeriyle saklanır');
    bak(T.birak(null) && !dolu(T) && T.birak(null) === false && !T.acikMi(), 'birak(null): elde parça yokken hiçbir şey yapmaz');
}

/* ── 11b) Çizim Kutusu biçimi ── */
{
    T = ac(16); cek(T, 'kalem', {}, [3, 0], [7, 0]); T.katSec(2); cek(T, 'kalem', { renk: B }, [7, 0]); T.hizSec(0);
    const o = M.duzYaz(T);
    bak(JSON.stringify(o) === JSON.stringify({ v: 1, en: 16, boy: 16, hiz: 0, p: 'e8332c,2b7de0', k: '3.0,4.1,1.2,6w.0' }), 'düz biçim: ' + JSON.stringify(o));
    bak(JSON.stringify(M.duzYaz(T.b)) === JSON.stringify(o), 'belge ya da oturum verilebilir');
    const g = M.duzOku({ ...o, t: 5 }); bak(g && g.en === 16 && g.kareler.length === 1 && g.kareler[0].length === 256 && g.kareler[0][0] === null && g.kareler[0][3] === '#e8332c' && g.kareler[0][7] === '#2b7de0', 'düz biçim okunur, katlar birleşik');
    T.katGoz(2); bak(M.duzYaz(T).p === 'e8332c', 'gizli kat gitmez'); T.katGoz(2);
    const r = tohumlu(6), gurultu = (n) => M.parca(64, 64, new Uint32Array(4096).map(() => 0x1000000 | Math.floor(r() * n)));
    T = ac(64); T.yapistir([{ p: gurultu(16777216), x: 0, y: 0 }]); T.kareKopyala(); T.kareKopyala();
    const c = M.duzYaz(T), c2 = M.duzOku(c); bak(c.k.length <= 24000 && c.p.split(',').length <= 255 && c2 && c2.kareler.length === 1, `gürültülü 3 kare: ${c.k.length} harf, tek kare`);
    T = ac(64); for (let i = 0; i < 11; i++) { cek(T, 'daire', { dolu: true, renk: i % 2 ? K : B }, [i, i], [40 + i, 40]); T.kareKopyala(); }
    const y = M.duzYaz(T), y2 = M.duzOku(y); bak(y2 && y2.kareler.length === 12 && y2.kareler.every((d, i) => d.every((v, j) => (v || '') === (T.duz(i)[j] ? M.hex(T.duz(i)[j]) : ''))), '12 kare gidip gelince aynı');
    for (const [ad, k] of [['yok', null], ['sayı', 5], ['sürüm', { ...o, v: 2 }], ['küçük', { ...o, en: 8 }], ['büyük', { ...o, boy: 65 }], ['kesirli', { ...o, en: 16.5 }], ['hız', { ...o, hiz: 3 }], ['renk', { ...o, p: 'E8332C,2b7de0' }], ['renk no', { ...o, p: 'e8332c' }], ['eksik', { ...o, k: '3.0' }], ['fazla', { ...o, k: '3.0,4.1,1.2,6x.0' }], ['harf', { ...o, k: '<b>' }], ['sıfır', { ...o, k: '0.0,74.0' }], ['boş', { ...o, k: '' }], ['13 kare', { ...o, k: Array(13).fill('74.0').join('|') }], ['uzun', { ...o, k: '1.1,'.repeat(7000) }], ['nesne', { ...o, k: {} }]]) bak(M.duzOku(k) === null, 'bozuk düz kayıt okundu: ' + ad);
    bak(M.duzOku({ v: 1, en: 3, boy: 2, hiz: 1, p: 'ff0000', k: '6.1' }, 1).kareler[0].length === 6, 'küçük parça da okunur (enAz)');
}

/* ── 11c) Yarı boy damga ── */
{
    const p = M.parca(5, 4, Uint32Array.of(K, K, B, K, K, K, K, K, B, K, 0, 0, 0, K, 0, 0, 0, 0, B, 0)), y = M.yarila(p);
    bak(y.en === 3 && y.boy === 2 && y.px[0] === K && y.px[3] === 0 && y.px[5] === 0, 'yarı boy: çoğunluk rengi, boş yer boş kalır: ' + [...y.px].map(M.hex));
    bak(M.yarila(M.parca(48, 32)).en === 24, 'en-boy oranı korunur');
    for (const [id, q] of Object.entries(V.KUCUK)) bak(q.satir.every((s) => s.length === q.satir[0].length && [...s].every((c) => q.renk[c])), `elle küçültülen damga düzgün: ${id}`);
}

/* ── 12) GIF ── */
{
    T = ac(16); cek(T, 'kalem', {}, [0, 0]); T.kareEkle(); cek(T, 'kalem', { renk: B }, [15, 15]); T.kareEkle();
    const kareler = [0, 1, 2].map((i) => T.duz(i)), beyaz = M.renk('#ffffff'), g = M.gif(kareler, 16, 4, 250, beyaz);
    const oku = (G) => {
        const R = { bas: String.fromCharCode(...G.subarray(0, 6)), en: G[6] | (G[7] << 8), boy: G[8] | (G[9] << 8), kare: [], sure: [], dongu: false };
        const m = (G[10] & 7) + 1, palet = Array.from({ length: 1 << m }, (_, i) => (G[13 + i * 3] << 16) | (G[14 + i * 3] << 8) | G[15 + i * 3]);
        let o = 13 + 3 * (1 << m);
        for (;;) {
            if (G[o] === 0x3b) { R.bitti = o === G.length - 1; return R; }
            if (G[o] === 0x21) { if (G[o + 1] === 0xf9) R.sure.push(G[o + 4] | (G[o + 5] << 8)); if (G[o + 1] === 0xff) R.dongu = true; o += 2; while (G[o]) o += G[o] + 1; o++; continue; }
            if (G[o] !== 0x2c) return R;
            const w = G[o + 5] | (G[o + 6] << 8), kod = G[o + 10], p = []; o += 11;
            while (G[o]) { p.push(...G.subarray(o + 1, o + 1 + G[o])); o += G[o] + 1; }
            o++;
            R.kare.push({ w, px: [...M.lzwCoz(Uint8Array.from(p), kod, 1e7)].map((i) => palet[i]) });
        }
    };
    const R = oku(g);
    bak(R.bas === 'GIF89a' && R.en === 64 && R.boy === 64 && R.dongu && R.bitti, 'GIF başlığı, boyu, döngüsü');
    bak(R.kare.length === 3 && R.sure.join() === '25,25,25', `GIF ${R.kare.length} kare, süre ${R.sure}`);
    bak(R.kare[0].px[0] === (K & 0xffffff) && R.kare[0].px[3 * 64 + 3] === (K & 0xffffff) && R.kare[0].px[4] === 0xffffff && R.kare[1].px[4095] === (B & 0xffffff) && R.kare[2].px.every((v) => v === 0xffffff), 'GIF kareleri çizimle aynı');
    const r = tohumlu(8), cok = new Uint32Array(4096).map(() => 0x1000000 | Math.floor(r() * 16777216)), R2 = oku(M.gif([cok], 64, 2, 120, 0));
    bak(R2.kare.length === 1 && R2.kare[0].px.length === 16384, '4096 renkli resim de GIF olur');
    const R3 = oku(M.gif([T.duz(2)], 16, 1, 120, 0)); bak(R3.kare[0].px.length === 256, 'boş saydam kare GIF olur');
}

/* ── 13) Veri ── */
bak(V.PALETLER.length === 7 && V.PALETLER.every((p) => p.renk.length === 12 && new Set(p.renk).size === 12 && p.renk.every((r) => /^#[0-9a-f]{6}$/.test(r))), '7 takım × 12 ayrı renk');
bak(V.FIKIRLER.length === 60 && new Set(V.FIKIRLER).size === 60 && V.FIKIRLER.every((f) => f.length <= 48), '60 ayrı fikir');
bak(!/silah|kılıç|bıçak|savaş|kan |hayalet|canavar|cadı|korkunç/i.test(V.FIKIRLER.join(' ')), 'fikirlerde korkutucu sözcük yok');

/* ── 14) Damga tablosu (tuval-damga dalı birleşince dolar) ── */
const tablo = kokten('js/games/tuval-damgalar.js');
if (fs.existsSync(tablo)) {
    const D = new Function(fs.readFileSync(tablo, 'utf8') + '\n;return TuvalDamgalar;')();
    const png = fs.readFileSync(kokten(D.yaprak)), W = png.readUInt32BE(16), H = png.readUInt32BE(20), tip = png[25];
    const parcalar = []; let o = 8, palet = null, saydam = null;
    while (o < png.length) { const u = png.readUInt32BE(o), ad = png.toString('latin1', o + 4, o + 8), v = png.subarray(o + 8, o + 8 + u); if (ad === 'IDAT') parcalar.push(v); if (ad === 'PLTE') palet = v; if (ad === 'tRNS') saydam = v; o += 12 + u; }
    const kanal = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tip], bit = png[24], ham = zlib.inflateSync(Buffer.concat(parcalar)), bpp = Math.max(1, kanal * bit / 8), en = Math.ceil(W * kanal * bit / 8), px = Buffer.alloc(en * H);
    for (let y = 0; y < H; y++) {
        const f = ham[y * (en + 1)];
        for (let x = 0; x < en; x++) {
            const a = x >= bpp ? px[y * en + x - bpp] : 0, b = y ? px[(y - 1) * en + x] : 0, c = x >= bpp && y ? px[(y - 1) * en + x - bpp] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
            px[y * en + x] = (ham[y * (en + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255;
        }
    }
    const alfa = (x, y) => {
        if (tip === 6) return px[y * en + x * 4 + 3];
        if (tip === 3) { const i = (px[y * en + (x * bit >> 3)] >> (8 - bit - (x * bit & 7))) & ((1 << bit) - 1); return saydam && i < saydam.length ? saydam[i] : 255; }
        return tip === 4 ? px[y * en + x * 2 + 1] : 255;
    };
    bak(!palet || palet.length % 3 === 0, 'yaprak renk tablosu');
    const hepsi = [...D.damgalar, ...D.cizgiler], grup = new Set(D.gruplar.map((g) => g.id));
    bak(new Set(hepsi.map((d) => d.id)).size >= D.damgalar.length, 'damga kimlikleri tek');
    for (const L of [D.damgalar, D.cizgiler]) { bak(new Set(L.map((d) => d.id)).size === L.length, 'aynı kimlik iki kez'); bak(new Set(L.map((d) => d.ad)).size === L.length, 'aynı ad iki kez: ' + L.map((d) => d.ad).filter((a, i, T_) => T_.indexOf(a) !== i)); }
    bak(D.gruplar.every((g) => D.damgalar.some((d) => d.id === g.ornek && d.grup === g.id)), 'grubun örnek damgası kendi grubunda');
    for (const d of hepsi) {
        bak(/^[\p{L}\d][\p{L}\d .,?!'+-]*$/u.test(d.ad), 'ad: ' + d.ad);
        if (d.grup) bak(grup.has(d.grup), `${d.id}: grup yok (${d.grup})`);
        bak(d.b && Object.keys(d.b).length > 0, d.id + ': boy yok');
        for (const [boy, [x, y, w, h]] of Object.entries(d.b)) {
            let ara = 0, var_ = 0;
            const icinde = x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= W && y + h <= H && w <= +boy && h <= +boy;
            bak(icinde, `${d.id} ${boy}: yaprağın dışında ya da boyundan büyük`);
            if (icinde) for (let q = y; q < y + h; q++) for (let p = x; p < x + w; p++) { const a = alfa(p, q); if (a === 255) var_++; else if (a) ara++; }
            bak(!ara && var_ > 8, `${d.id} ${boy}: yarı saydam ${ara}, dolu ${var_}`);
        }
    }
    console.log(`  damga: ${D.damgalar.length}, çizgi resim: ${D.cizgiler.length}`);
} else console.log('  damga tablosu henüz yok (tuval-damga dalı)');

// Serbest boy: her kare boyu var, sıra artar, asıl çizim değişmeden durur; renk uydurulmaz
{
    const p = M.parca(16, 12); for (let i = 0; i < p.px.length; i++) p.px[i] = (i * 7) % 3 ? K : B; p.px[0] = 0;
    const q = M.parca(30, 22); q.px.fill(K);
    const L = M.serbestBoylar([{ p, k: 1 }, { p: q, k: 1 }], 6, 64), enb = (a) => Math.max(...M.parcaBoyu(a));
    bak(L.length === 59 && L.every((a, i) => enb(a) === 6 + i), 'her boy sırayla');
    bak(L[10].p === p && L[10].asil && M.parcaYap(L[10]) === p && L[24].p === q, 'asıl boy olduğu gibi');
    for (const a of L) { const r = M.parcaYap(a), [en, boy] = M.parcaBoyu(a); bak(r.en === en && r.boy === boy && r.px.length === en * boy && r.px.every((v) => v === 0 || v === K || v === B), 'ölçü ve renk ' + en); }
    const Y = [10]; for (let y = 1, i = 10; (i = M.boyAdimi(L, i, y)) !== Y[Y.length - 1];) Y.push(i);
    bak(Y[Y.length - 1] === 58 && Y.includes(24), 'büyüt sona kadar gider, asıl boyda durur');
    let i = 58, say = 0; while (M.boyAdimi(L, i, -1) !== i && say < 99) { i = M.boyAdimi(L, i, -1); say++; }
    bak(i === 0 && say < 30, 'küçült başa kadar gider');
    bak(M.serbestBoylar([{ p: q, k: 1 }], 6, 16).length === 25, 'kâğıttan büyük tek boy da küçülür');
}

console.log(hata ? `\n✗ ${hata} hata, ${gecen} geçti` : `✓ Tuval motoru: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
