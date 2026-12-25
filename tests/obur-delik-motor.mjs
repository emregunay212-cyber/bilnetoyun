// Obur Delik kuralları (tarayıcısız): yıldız geri düşmez, biber bedelsiz ve hedefsiz atılmaz, kayıt kazanıldığı anda işlenir,
// dokunmatik kolda iki parmak birbirini bozmaz, 1. yıldız dalgın küçük çocuğa göre ayarlı ama karalayan alamaz. Bölümlerin tavanı: obur-delik-bot.mjs
import { createRequire } from 'node:module';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const C = createRequire(import.meta.url)('../games/obur-delik/core.js');

const DT = 1 / 60;
let hata = 0, sayi = 0;
const bekle = (kosul, mesaj) => { sayi++; if (!kosul) { hata++; console.error('  HATA: ' + mesaj); } };
const olay = (s, tur) => s.olaylar.filter((e) => e.tur === tur);

if (isMainThread) kurallar(); else parentPort.postMessage(bolumDene(workerData));

function kurallar() {
// ── Yıldız: ulaşılan en yüksek orana bakar, kazanıldığı anda bir kez duyurulur, geri alınmaz ──
{
    const s = C.oyunKur(2), ben = s.delikler[0], h = s.bolum.hedef, dur = { dx: 0, dy: 0 };
    const yap = (oran, rakip) => { ben.puan = Math.ceil(oran * s.toplam); s.delikler[1].puan = rakip || 0; C.adim(s, dur, DT); return olay(s, 'yildiz').map((e) => e.yildiz); };
    bekle(yap(h[0] - 0.02).length === 0 && s.yildiz === 0, 'eşiğin altında yıldız verildi');
    bekle(yap(h[0]).join() === '1', '1. yıldız eşikte verilmedi');
    bekle(yap(h[0]).length === 0, '1. yıldız iki kez duyuruldu');
    yap(h[0] * 0.5);
    bekle(s.yildiz === 1 && C.sonuc(s).yildiz === 1, 'küçülünce kazanılan yıldız geri düştü');
    bekle(C.sonuc(s).oran >= h[0], 'gösterilen oran yıldızın eşiğinin altına düştü');
    bekle(yap(h[2] + 0.01, s.toplam).join() === '2', 'birinci olmadan 3. yıldız verildi');
    bekle(yap(h[2] * 0.9).join() === '3', 'birinci olunca 3. yıldız verilmedi');
}

// ── Acı biber: bedeli yok; önünde rakip yoksa atılmaz; bekleme süresi var ──
{
    const s = C.oyunKur(1), ben = s.delikler[0], rk = s.delikler[1];
    ben.puan = 400; ben.r = C.delikR(400); ben.yon = 0;
    rk.x = ben.x - 200; rk.y = ben.y;
    bekle(C.biberDurum(s, ben) === 'hedefsiz' && !C.biberAt(s, ben), 'arkadaki rakibe biber atıldı');
    rk.x = ben.x + 2000;
    bekle(C.biberDurum(s, ben) === 'hedefsiz', 'ekranın çok dışındaki rakip hedef sayıldı');
    bekle(C.onunde(ben, rk), 'uzaktaki rakip önde sayılmadı ("Rakip uzakta" yazısı buna bakar)');
    rk.x = ben.x - 2000;
    bekle(!C.onunde(ben, rk), 'arkadaki rakip önde sayıldı');
    rk.x = ben.x + 250;
    bekle(C.biberDurum(s, ben) === 'hazir' && C.biberAt(s, ben), 'öndeki rakibe biber atılamadı');
    bekle(ben.puan === 400, 'biber puan sildi');
    bekle(C.biberDurum(s, ben) === 'bekle' && !C.biberAt(s, ben), 'bekleme süresi işlemedi');
    ben.biberBekle = 0;
    bekle(C.biberDurum(s, ben) === 'hazir', 'bekleme bitince hazır olmadı');
    bekle(C.biberDurum(C.oyunKur(0), C.oyunKur(0).delikler[0]) === 'yok', 'rakipsiz bölümde biber var');
}

// ── Dokunmatik kol: iki parmak (gerçek dokunuşla: obur-delik.spec.js) ──
{
    const YON = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
    /** kaydir: parmağı bulunduğu yerden (dx, dy) kadar, `adim` px'lik hamlelerle; yon: deliğe giden itiş "x,y" */
    const kur = () => {
        const { kol, bas, kay, kalk } = C.kolKur(), yer = {};
        return { kol, kalk, bas(id, x, y) { yer[id] = [x, y]; bas(id, x, y); }, git(id, x, y) { yer[id] = [x, y]; kay(id, x, y); }, yon: () => [kol.dx, kol.dy].map((v) => (Math.round(v * 100) / 100 || 0).toFixed(2)).join(),
            kaydir(id, dx, dy, adim = 6) { const [x, y] = yer[id], n = Math.ceil(Math.hypot(dx, dy) / adim); for (let i = 1; i <= n; i++) this.git(id, x + dx * i / n, y + dy * i / n); },
            titre(id) { const [x, y] = yer[id]; for (const [a, b] of YON) kay(id, x + a * 3, y + b * 3); kay(id, x, y); } };
    };
    for (const itis of [18, 25, 40, 60, 90]) for (const [a, b] of YON) for (const kayma of [0, 12, 25, 35]) {
        const k = kur(), ad = `${itis} px iten çocuk, ${kayma} px ıskalama`;
        k.bas(1, 100, 300); k.kaydir(1, itis, 0); k.titre(1);
        const once = k.yon();
        bekle(k.kol.id === 1 && +once.split(',')[0] > 0.2, ad + ': tek parmak kolu tutmadı');
        k.bas(2, 280, 260); k.kaydir(2, a * kayma, b * kayma);
        if (kayma < 30) { k.titre(1); bekle(k.kol.id === 1 && k.yon() === once, ad + ': ıskalayan parmak kolu aldı'); }
        k.kalk(2);
        bekle(k.kol.id === 1 && k.yon() === once, ad + ': öteki kalkınca itiş kaldığı yerden sürmedi (' + k.yon() + ')');
    }
    for (const adim of [1, 2, 3, 5, 8, 9, 12, 16, 20]) for (const hiz of [0.8, 1, 1.25]) {
        const k = kur();
        k.bas(1, 80, 300); k.bas(2, 130, 292);
        for (let x = adim; x < 72 + adim; x += adim) { k.git(1, 80 + x, 300); k.git(2, 130 + x * hiz, 292); }
        bekle(k.yon() === '1.00,0.00', `iki parmak birlikte, adım ${adim} px, hız oranı ${hiz}: itiş ${k.yon()}`);
    }
    for (const kaymis of [0, 12, 18, 30, 60]) {
        const k = kur(), ad = `${kaymis} px kaymış başparmak`;
        k.bas(1, 40, 300); k.kaydir(1, kaymis, 0); k.titre(1);
        for (let i = 0; i < 3; i++) {
            k.bas(2, 220, 200); k.kaydir(2, 0, 60); k.titre(1);
            bekle(k.kol.id === 2 && k.yon() === '0.00,1.00', ad + ': öteki parmak sürmedi (' + k.yon() + ')');
            k.kalk(2); k.titre(1);
            bekle(k.yon() === '0.00,0.00', ad + ': süren parmak kalkınca delik durmadı');
        }
    }
    {
        const k = kur(); let son = 0;      // hızla parmak değiştiren: yenisi kayar, eskisi sonra kalkar
        for (const [a, b] of YON) { const id = ++son; k.bas(id, 200, 300); k.kaydir(id, a * 60, b * 60, 12); bekle(k.kol.id === id, `${id}. parmak kolu almadı`); if (id > 1) k.kalk(id - 1); bekle(Math.hypot(k.kol.dx - a, k.kol.dy - b) < 0.01, `${id}. parmağın yönü`); }
        k.kalk(son);
        bekle(k.kol.id === null && k.yon() === '0.00,0.00', 'son parmak kalkınca kol kalkmadı');
        k.bas(1, 100, 300); k.kaydir(1, 50, 0); k.bas(2, 280, 300); k.kaydir(2, 20, 0); k.kalk(1);
        bekle(k.kol.id === 2 && k.yon() === '0.00,0.00', 'süren parmak kalkınca, konup kaymış parmak deliği sürükledi');
    }
}

// ── Kayıt ──
{
    const eski = C.kayitCoz({ yildiz: [3, 2, 0, 0, 0, 0], enIyi: [0.8, 0.5, 0, 0, 0, 0] });
    bekle(eski.yildiz.join() === '3,2,0,0,0,0' && eski.enIyi[0] === 0.8 && eski.ses === true, 'eski kayıt bozuldu');
    bekle([0, 1, 2, 3].map((i) => C.acikMi(eski, i)).join() === 'true,true,true,false', 'eski kaydın açtığı bölümler değişti');
    bekle(C.siradaki(eski) === 2, 'sıradaki bölüm: yıldızsız ilk açık bölüm değil');
    bekle(C.siradaki(C.kayitCoz(null)) === 0 && C.siradaki(C.kayitCoz({ yildiz: [3, 3, 1, 3, 3, 3] })) === 2, 'sıradaki bölüm yanlış');
    bekle(JSON.stringify(C.kayitCoz({ yildiz: 'x', enIyi: [9, null, NaN], acik: 99 })) === JSON.stringify({ yildiz: [0, 0, 0, 0, 0, 0], enIyi: [1, 0, 0, 0, 0, 0], acik: 5, ses: true }), 'bozuk kayıt temizlenmedi');

    // tur sürerken yıldız: bitmesi beklenmeden işlenir, sıradaki açılır
    const k = C.kayitCoz(null), s = C.oyunKur(0);
    s.yildiz = 3; s.enOran = 0.79;
    bekle(C.kayitIsle(k, s) && k.yildiz[0] === 3 && k.enIyi[0] === 0.79 && C.acikMi(k, 1), 'tur bitmeden yıldız işlenmedi');
    bekle(!C.kayitIsle(k, s), 'aynı kazanç ikinci kez yazıldı');
    const kotu = C.oyunKur(0); kotu.yildiz = 1; kotu.enOran = 0.31; C.kayitIsle(k, kotu);
    bekle(k.yildiz[0] === 3 && k.enIyi[0] === 0.79, 'kötü tur iyi kaydı ezdi');

    // yıldızsız biten tur: oynayan çocuğa sıradaki açılır, kıpırdamayana açılmaz
    const y = C.kayitCoz(null), t = C.oyunKur(0);
    t.delikler[0].yutulan = C.LOKMA; C.kayitIsle(y, t);
    bekle(!C.acikMi(y, 1), 'tur bitmeden (yıldızsız) sıradaki açıldı');
    t.bitti = true; C.kayitIsle(y, t);
    bekle(C.acikMi(y, 1) && !C.acikMi(y, 2) && y.yildiz[0] === 0, 'yıldızsız biten tur sıradakini açmadı');
    const z = C.kayitCoz(null), bos = C.oyunKur(0); bos.bitti = true; C.kayitIsle(z, bos);
    bekle(!C.acikMi(z, 1), 'hiç oynamayana sıradaki açıldı');
}

// ── Kademe ve sığmayan nesne: her büyük türün adı var ──
for (const [tip, t] of Object.entries(C.TIPLER)) if (!C.yutabilir(C.delikR(0), t.r)) bekle(!!C.ADLAR[tip], 'adı yok: ' + tip);
}

// ── Zorluk: robotlar tohumlu, sonuç her koşuda aynı ──
// karala: 0,4-1,4 sn'de bir rastgele yön. kucuk: gördüğü yakın eşyaya %75 hızla gider, dalar, arada büyüğü de dener.
// buyuk: değerlisini seçer, az dalar; biberli hâli biberi hazır oldukça atar.
function robot(tur, r) {
    const P = { kucuk: { hata: 0.35, guc: 0.75, dalgin: 0.45, karar: 1.4 }, buyuk: { hata: 0.15, guc: 0.95, dalgin: 0.15, karar: 0.9 } }[tur];
    let hedef = null, t = 0, dur = 0, bos = 0, yon = r() * 6.28;
    return (s, b) => {
        t -= DT; dur -= DT; bos -= DT;
        if (!P) { if (t <= 0) { t = 0.4 + r(); yon = r() * 6.28; } return { dx: Math.cos(yon), dy: Math.sin(yon) }; }
        if (dur > 0) return { dx: 0, dy: 0 };
        if (!hedef || hedef.dusen || t <= 0) {
            t = P.karar * (1 + 2 * r());
            if (hedef && r() < 0.5) dur = P.dalgin * (0.5 + r());
            let enIyi = 0; hedef = null;
            for (const o of s.nesneler) {
                const m = o.dusen ? Infinity : Math.hypot(o.x - b.x, o.y - b.y);
                if (m > b.r * 4 + 170 || (!C.yutabilir(b.r, o.r) && (o.r > b.r * 1.35 || r() > P.hata))) continue;
                const deger = (0.5 + r()) * (tur === 'buyuk' ? (o.p + 1) / (m + 60) : 1 / (m + 40));
                if (deger > enIyi) { enIyi = deger; hedef = o; }
            }
            if (!hedef && bos <= 0) { bos = 2; yon = b.x < b.r || b.x > s.W - b.r || b.y < b.r || b.y > s.H - b.r ? Math.atan2(s.H / 2 - b.y, s.W / 2 - b.x) : r() * 6.28; }
        }
        const a = hedef ? Math.atan2(hedef.y - b.y, hedef.x - b.x) + (r() - 0.5) * 0.5 : yon;
        const g = P.guc * (hedef ? Math.min(1, Math.hypot(hedef.x - b.x, hedef.y - b.y) / 20) : 1);
        return { dx: Math.cos(a) * g, dy: Math.sin(a) * g };
    };
}
function oyna(no, tur, k, biber) {
    const s = C.oyunKur(no), f = robot(tur, C.rng(k * 9973 + 5));
    s.rng = C.rng(500 + k * 31);
    let once = 0;
    while (!s.bitti) {
        C.adim(s, Object.assign(f(s, s.delikler[0]), { biber }), DT);
        if (s.yildiz < once) bekle(false, `b${no + 1}: yıldız geri düştü`);
        once = s.yildiz;
    }
    return C.sonuc(s);
}
// Bir bölümün bütün robotları (her bölüm kendi iş parçacığında)
function bolumDene(no) {
    const say = (tur, N) => { let n = 0; for (let k = 0; k < N; k++) if (oyna(no, tur, k).yildiz > 0) n++; return n; };
    const kucuk = say('kucuk', 10), karala = say('karala', 10), satir = { bolum: no + 1, esik: '%' + Math.round(C.BOLUMLER[no].hedef[0] * 100), kucuk: kucuk + '/10', karala: karala + '/10' };
    bekle(kucuk >= 4, `b${no + 1}: küçük çocuk robotu 10 oyunda ${kucuk} kez yıldız aldı (en az 4)`);
    bekle(karala <= 2, `b${no + 1}: karalayan robot 10 oyunda ${karala} kez yıldız aldı (en çok 2)`);
    if (no) {      // biberi hazır oldukça atmak yıldız götürmez
        let sade = 0, biberli = 0;
        for (let k = 0; k < 2; k++) { sade += oyna(no, 'buyuk', k, false).yildiz; biberli += oyna(no, 'buyuk', k, true).yildiz; }
        Object.assign(satir, { biberiz: sade, biberli });
        bekle(biberli >= sade - 1, `b${no + 1}: biber atmak yıldız götürdü (2 oyunda ${sade} → ${biberli})`);
    }
    return { satir, hata, sayi };
}
if (isMainThread) {
    const sonuclar = await Promise.all(C.BOLUMLER.map((b, no) => new Promise((tamam, red) => {
        new Worker(new URL(import.meta.url), { workerData: no }).once('message', tamam).once('error', red);
    })));
    for (const x of sonuclar) { hata += x.hata; sayi += x.sayi; }
    console.table(sonuclar.map((x) => x.satir));
    if (hata) { console.error(`Obur Delik kuralları: ${hata} hata (${sayi} denetim)`); process.exit(1); }
    console.log(`Obur Delik kuralları: ${sayi} denetim geçti`);
}
