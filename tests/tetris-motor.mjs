/* ============================================
   Dokuma Atölyesi (Tetris) — motor, sipariş, soru ve kayıt testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • çevirme: 7 parça × 4 yön × 2 yöne, boş yerde ve her yuva tek tek (engelle zorlanarak) SRS çizelgesiyle aynı
     • 7'li torba, sıradaki 3, sepet, kilit payı (600 ms, en çok 12 yenileme), DAS / ARR, yumuşak düşüş, çift bırakma koruması
     • sıra dolunca: aynı anda sayılır, 480 ms sonra çöker, kopan yamaların bağı silinir, arada basılan tuş sonraki parçaya geçer
     • taşınca düğüm çözülür (en çok 2), üçüncüde sipariş durur; Serbest Dokuma'nın puanı ve hızı eski oyunla aynı
     • rastgele 120 000 komutta çakışan / taşan hücre ve kilitlenme yok
     • 20 sipariş gerçek motorda robotlarla: rastgele basan geçemez (< %3), %75 doğru koyan çocuk geçer (> %65)
     • desenler, kilim soruları (tek doğru, şık yeri eşit dağılır, boşluğu yalnız bir yama doldurur; örüntüde "baştakini seç" kestirmesi
       işe yaramaz, ayna sorusunda motifi sağ-sol eş olmayan yama yok, "dönünce" sözü yalnız gerçekten dönene), kayıt biçimi
   Çalıştırma: node tests/tetris-motor.mjs            (ayrıntılı zorluk çizelgesi: OYUN=400 node tests/tetris-motor.mjs)
   ============================================ */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../js/games/tetris-motor.js');

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const esit = (a, b, ne) => bak(JSON.stringify(a) === JSON.stringify(b), `${ne}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const R = M.rastgele(20261224), G2 = M.GIZLI;
const ilerlet = (D, ms) => { for (let t = 0; t < ms - 1e-6; t += M.ADIM) D.adim(M.ADIM); };
const olay = (D, t) => D.olaylar.filter((o) => o.t === t);
const bosluk = (D) => D.G.every((r) => r.every((c) => c === null));
/** Tahtayı yazıyla kurar: son satır en alttadır. */
function kur(satirlar, ek) {
    const D = M.yeni({ W: satirlar[0].length, N: 99, ms: 1000, tohum: 3, ...ek });
    satirlar.forEach((s, i) => [...s].forEach((c, x) => { D.G[D.H - satirlar.length + i][x] = c === '.' ? null : { h: c, m: 0 }; }));
    D.asama = 'in';
    return D;
}
const koy = (D, h, yon, x, y) => { D.parca = { h, yon, x, y }; };

// ---------------------------------------------------------------- 1) çevirme
const YONLU = { '01': 1, '12': 1, '23': 1, '30': 1, '10': -1, '21': -1, '32': -1, '03': -1 };
for (const h of M.HARF) for (const g in YONLU) {
    const D = M.yeni({ W: 12, N: 9, tohum: 1 });
    koy(D, h, +g[0], 4, 8);
    D.yap(YONLU[g] > 0 ? 'cevir' : 'ters');
    esit([D.parca.x, D.parca.y, D.parca.yon], h === 'O' ? [4, 8, +g[0]] : [4, 8, +g[1]], `${h} ${g} boş yerde yerinde döner`);
}
// Bilinen çizelge (SRS) burada ayrıca yazılı: motorun çizelgesi değişirse test düşer
const J = '0>1 -1,0 -1,1 0,-2 -1,-2|1>0 1,0 1,-1 0,2 1,2|1>2 1,0 1,-1 0,2 1,2|2>1 -1,0 -1,1 0,-2 -1,-2|2>3 1,0 1,1 0,-2 1,-2|3>2 -1,0 -1,-1 0,2 -1,2|3>0 -1,0 -1,-1 0,2 -1,2|0>3 1,0 1,1 0,-2 1,-2';
const U = '0>1 -2,0 1,0 -2,-1 1,2|1>0 2,0 -1,0 2,1 -1,-2|1>2 -1,0 2,0 -1,2 2,-1|2>1 1,0 -2,0 1,-2 -2,1|2>3 2,0 -1,0 2,1 -1,-2|3>2 -2,0 1,0 -2,-1 1,2|3>0 1,0 -2,0 1,-2 -2,1|0>3 -1,0 2,0 -1,2 2,-1';
for (const [ad, yazi, harfler] of [['ortak', J, ['J', 'L', 'S', 'T', 'Z']], ['uzun', U, ['I']]]) for (const satir of yazi.split('|')) {
    const [g, ...t] = satir.split(' '), a = +g[0], b = +g[2], L = t.map((v) => v.split(',').map(Number)), T = ad === 'ortak' ? M.ORTAK : M.UZUN;
    esit(T['' + a + b], [[0, 0], ...L], `${ad} ${g}`);
    // her yuva gerçekten kullanılır: önceki adaylar tek bir engelle kapatılır
    for (const h of harfler) for (let i = 0; i < L.length; i++) {
        const D = M.yeni({ W: 14, H: 20, N: 9, tohum: 1 }), X = 5, Y = 9, yer = (dx, dy, yon) => M.HUCRE[h][yon].map((c) => (X + dx + c.x) + ',' + (Y - dy + c.y));
        const hedef = new Set([...yer(...L[i], b), ...yer(0, 0, a)]);
        let kapandi = true;
        for (const k of [[0, 0], ...L.slice(0, i)]) { const e = yer(...k, b).find((p) => !hedef.has(p)); if (!e) kapandi = false; else { const [x, y] = e.split(',').map(Number); D.G[y][x] = { h: '#', m: 0 }; } }
        if (!kapandi) continue;                        // o aday kapatılamıyorsa bu yuvaya sıra gelmez
        koy(D, h, a, X, Y);
        D.yap((b - a + 4) % 4 === 1 ? 'cevir' : 'ters');
        esit([D.parca.x - X, Y - D.parca.y, D.parca.yon], [...L[i], b], `${h} ${g} ${i + 1}. yuva`);
    }
}
{   // duvarda ve dar kuyuda
    let D = M.yeni({ W: 6, N: 9, tohum: 1 }); koy(D, 'I', 1, -2, 6); bak(D.yap('cevir'), 'I sol duvarda döner'); bak(D.parca.x >= 0, 'I tahtada kalır');
    D = kur(['##.###', '##.###', '##.###', '##.###']); koy(D, 'I', 0, 1, D.H - 6); D.yap('cevir'); esit(D.parca.yon, 1, 'I dar kuyunun üstünde dikilir');
    D = kur(['#...##', '##.###']); koy(D, 'T', 1, 0, D.H - 3); D.yap('cevir'); D.yap('birak'); esit(olay(D, 'sira').length ? olay(D, 'sira')[0].satir.length : 0, 2, 'T dönerek girip iki sırayı doldurur');
}

// ---------------------------------------------------------------- 2) torba, sıradaki, sepet
{
    const D = M.yeni({ W: 10, H: 20, serbest: true, tohum: 5 }), say = {};
    for (let i = 0; i < 14; i++) { say[D.parca.h] = (say[D.parca.h] || 0) + 1; const s = D.siradaki[0]; D.G = D.G.map((r) => r.map(() => null)); D.yap('birak'); ilerlet(D, 200); esit(D.parca.h, s, 'sıradaki gelir'); }
    bak(M.HARF.every((h) => say[h] === 2), '14 parçada her harf 2 kez ' + JSON.stringify(say));
    esit(D.siradaki.length, 3, 'sıradaki 3');
    const a = D.parca.h, b = D.siradaki[0]; D.yap('cevir'); D.yap('sepet');
    esit([D.sepet, D.parca.h, D.parca.yon, D.parca.y], [a, b, 0, 1], 'sepete girer, sıradaki en üstten 0 yönüyle gelir');
    bak(!D.yap('sepet'), 'parça başına bir kez');
    D.yap('birak'); ilerlet(D, 200); const c = D.parca.h; D.yap('sepet'); esit([D.sepet, D.parca.h], [c, a], 'sepettekiyle değişir');
    const K = M.yeni({ ...M.siparis('1-1'), tohum: 1, sepet: false }); bak(!K.yap('sepet') && K.sepet === null, '1-1 sırasında sepet kapalı');
}

// ---------------------------------------------------------------- 3) süreler
{
    const D = kur(['......'], { ms: 1e9 }); koy(D, 'O', 0, 2, D.H - 2);
    let t = 0; while (!olay(D, 'kilit').length && t < 5000) { D.adim(M.ADIM); t += M.ADIM; }
    bak(Math.abs(t - 600) <= 10, 'kilit payı 600 ms: ' + t.toFixed(0));
    const E = kur(['......'], { ms: 1e9 }); koy(E, 'O', 0, 2, E.H - 2);
    let n = 0, s = 0; while (!olay(E, 'kilit').length && s < 60000) { ilerlet(E, 500); s += 500; if (!olay(E, 'kilit').length) { E.yap(n % 2 ? 'sola' : 'saga'); n++; } }
    bak(n >= 12 && n <= 14, 'pay en çok 12 kez tazelenir: ' + n);
    const F = kur(['......'], { ms: 1e9 }); koy(F, 'T', 0, 1, F.H - 3);
    s = 0; while (!olay(F, 'kilit').length && s < 60000) { F.yap('cevir'); ilerlet(F, 100); s += 100; }
    bak(s < 9000, 'sürekli çevirerek sonsuza dek oyalanamaz: ' + s + ' ms');
    const Y = kur(['##....', '##....', '##....'], { ms: 1e9 }); koy(Y, 'O', 0, 0, Y.H - 5); ilerlet(Y, 400); Y.yap('saga'); Y.yap('saga'); while (Y.yap('indir'));
    ilerlet(Y, 500); esit(olay(Y, 'kilit').length, 0, 'alt sıraya inince pay baştan');
}
{
    const D = M.yeni({ W: 10, H: 20, serbest: true, ms: 1e9, tohum: 2 }); koy(D, 'O', 0, 0, 5);
    D.bas('sag'); esit(D.parca.x, 1, 'basınca hemen bir kare'); ilerlet(D, 170); esit(D.parca.x, 1, 'DAS dolmadan durur'); ilerlet(D, 20); esit(D.parca.x, 2, 'DAS 180'); ilerlet(D, 100); esit(D.parca.x, 4, 'ARR 50');
    D.bas('sol'); esit(D.parca.x, 3, 'son basılan geçerli'); D.birak('sol'); ilerlet(D, 200); esit(D.parca.x, 4, 'o kalkınca öteki yöne döner'); ilerlet(D, 1000); esit(D.parca.x, 8, 'duvarda durur');
    D.hepsiniBirak(); D.yap('sola'); ilerlet(D, 1000); esit(D.parca.x, 7, 'bırakılınca kaymaz');
    const y = D.parca.y; D.bas('asagi'); ilerlet(D, 400); bak(D.parca.y - y >= 10, 'yumuşak düşüş 40 ms / sıra: ' + (D.parca.y - y)); esit(D.puan, D.parca.y - y, 'yumuşak düşüş puanı sıra başına 1');
    while (!olay(D, 'kilit').length) D.adim(M.ADIM);
    const y2 = D.parca.y; ilerlet(D, 400); esit(D.parca.y, y2, 'basılı ▼ sonraki parçaya geçmez');
    bak(D.yap('birak'), 'Bırak'); bak(!D.yap('birak'), 'hemen ikinci Bırak yok sayılır'); ilerlet(D, 160); bak(D.yap('birak'), '150 ms sonra yine çalışır');
}
{
    const D = M.yeni({ ...M.siparis('1-3'), tohum: 4 }), y = D.parca.y;
    ilerlet(D, 2400); esit([D.asama, D.parca.y], ['bekle', y], 'ilk parça girdiyi bekler'); ilerlet(D, 1400); bak(D.parca.y > y, '2,5 sn sonra kendisi iner');
    const E = M.yeni({ ...M.siparis('1-3'), tohum: 4 }); E.yap('sola'); esit(E.asama, 'in', 'ilk girdiyle başlar');
}

// ---------------------------------------------------------------- 4) sıra, çökme, düğüm
{
    const D = kur(['T.....', 'OO..OO', 'OO..OO', 'JJJ..J'], { ms: 1e9 }); D.G[D.H - 4][0].m = 4; D.G[D.H - 3][0].m = 1 | 4; D.G[D.H - 1][0].m = 1; koy(D, 'O', 0, 2, D.H - 5); D.yap('birak');
    esit([D.sira, D.asama, olay(D, 'sira')[0].satir], [2, 'sil', [D.H - 3, D.H - 2]], 'iki sıra aynı anda sayılır');
    D.yap('sola'); D.yap('cevir'); bak(!!D.G[D.H - 3][0], 'çökene dek tahta durur'); ilerlet(D, 470); esit(D.asama, 'sil', '480 ms bekler'); ilerlet(D, 20); esit(D.asama, 'in', 'çöktü');
    esit([D.G[D.H - 2][0].h, D.G[D.H - 2][0].m, D.G[D.H - 1][0].m], ['T', 0, 0], 'üsttekiler indi, kopan bağlar silindi');
    esit([D.parca.x, D.parca.yon], [D.parca.h === 'O' ? 1 : D.parca.h === 'I' ? 0 : 0, D.parca.h === 'O' ? 0 : 1], 'arada basılanlar sonraki parçaya geçti');
}
{
    const D = M.yeni({ ...M.siparis('1-1'), tohum: 9 }); let n = 0, once = 0;
    while (!D.bitti && n++ < 400) { once = D.sira; D.yap('birak'); ilerlet(D, 1200); if (D.asama !== 'son') bak(D.sira >= once, 'dokunan sıra geri gitmez'); }
    esit([D.dugum, D.gecti, D.asama], [2, false, 'son'], 'hep ortaya bırakan: iki düğüm çözülür, üçüncüde durur');
    const Y = M.yeni({ ...M.siparis('1-1'), tohum: 9, hak: 3 }); n = 0; while (!Y.bitti && n++ < 400) { Y.yap('birak'); ilerlet(Y, 1200); } esit(Y.dugum, 3, 'yardımlı turda üç çözme');
    const S = M.yeni({ ...M.SERBEST, tohum: 9 }); n = 0; while (!S.bitti && n++ < 400) { S.yap('birak'); ilerlet(S, 200); } esit([S.dugum, S.gecti], [0, false], 'Serbest Dokuma taşınca biter');
}
{   // ilk iki sipariş elle seçilmiş parçalarla, anlatıldığı gibi çözülür
    const D = M.yeni({ ...M.siparis('1-1'), tohum: 1 }); for (const n of [-2, 0, 2]) { for (let i = 0; i < Math.abs(n); i++) D.yap(n < 0 ? 'sola' : 'saga'); D.yap('birak'); ilerlet(D, 200); }
    esit(D.sira, 2, '1-1: üç kırmızı kare iki sıra doldurur');
    const E = M.yeni({ ...M.siparis('1-2'), tohum: 1 }); E.yap('cevir'); for (let i = 0; i < 6; i++) E.yap('saga'); E.yap('birak'); esit(E.sira, 3, '1-2: dikilen mavi yama yarığa girer, üç sıra dolar');
}
{   // Serbest puanı ve hızı eski oyunun çizelgesi
    for (const [n, p] of [[1, 100], [2, 300], [3, 500], [4, 800]]) {
        const D = kur(Array.from({ length: n }, () => '.OOOOOOOOO'), { serbest: true, H: 20 }); D.puan = 0; koy(D, 'I', 1, -2, D.H - 4); D.yap('birak'); esit([D.puan, D.sira], [p, n], n + ' sıra puanı');
    }
    esit([0, 10, 20, 95, 150].map((s) => Math.round(M.serbestMs(s))), [1000, 820, 672, 168, 120], 'hız çizelgesi');
}

// ---------------------------------------------------------------- 5) rastgele komutlar: bozulma ve kilitlenme yok
{
    const K = ['cevir', 'ters', 'birak', 'sepet', 'sola', 'saga', 'indir']; let komut = 0, enUzun = 0;
    while (komut < 120000) {
        const s = M.SIPARIS[Math.floor(R() * 20)], D = M.yeni(R() < 0.3 ? { ...M.SERBEST, tohum: komut } : { ...s, tohum: komut }); let bos = 0, once = 0;
        while (!D.bitti && komut < 120000) {
            komut++;
            const z = R(); if (z < 0.7) D.yap(K[Math.floor(R() * 7)]); else if (z < 0.8) D.bas(['sol', 'sag', 'asagi'][Math.floor(R() * 3)]); else D.birak(['sol', 'sag', 'asagi'][Math.floor(R() * 3)]);
            D.adim(R() * 60);
            if (D.parca && !D.olur(D.parca.h, D.parca.yon, D.parca.x, D.parca.y)) { bak(false, 'çakışan parça'); break; }
            if (D.G.length !== D.H || D.G.some((r) => r.length !== D.W)) { bak(false, 'tahta bozuldu'); break; }
            if (D.parcaSayisi === once) enUzun = Math.max(enUzun, ++bos); else { once = D.parcaSayisi; bos = 0; }
            D.olaylar.length = 0;
        }
    }
    bak(enUzun < 1200, 'hiçbir parça sonsuza dek havada kalmaz: ' + enUzun);
    bak(true, 'komut');
}

// ---------------------------------------------------------------- 6) siparişler: desen ve zorluk (gerçek motorda robotlar)
esit(M.SIPARIS.map((s) => s.no).join(' '), [1, 2, 3, 4, 5].flatMap((r) => [1, 2, 3, 4].map((i) => r + '-' + i)).join(' '), 'yirmi sipariş');
for (const s of M.SIPARIS) {
    bak(s.desen.length === s.N && s.desen.every((r) => r.length === s.W && /^[IOTSZJL.]+$/.test(r)), s.no + ' desen boyu ve harfleri');
    bak(s.desen.every((r) => r === [...r].reverse().join('')), s.no + ' desen sağ-sol eş');
    bak(new Set(s.desen.join('').replace(/\./g, '')).size >= 1 && s.desen.join('').includes('.') | new Set(s.desen.join('')).size > 1, s.no + ' en az iki renk');
    bak(!s.bas || s.bas.every((r) => r.length === s.W && r.includes('.') && r.includes('#')), s.no + ' eski sıralarda boşluk var');
    if (M.sirasi(s.no)) { const o = M.SIPARIS[M.sirasi(s.no) - 1]; bak(s.W >= o.W && s.ms <= o.ms, s.no + ' öncekinden kolay değil'); }
}
function enIyi(D) {                                     // en iyi yer: sıra, delik, boy, pürüz ağırlıkları
    const h = D.parca.h; let en = null, enP = -1e9;
    for (let yon = 0; yon < (h === 'O' ? 1 : 4); yon++) for (let x = -2; x < D.W; x++) {
        let y = D.parca.y; if (!D.olur(h, yon, x, y)) continue;
        while (D.olur(h, yon, x, y + 1)) y++;
        const dolu = new Set(M.HUCRE[h][yon].map((c) => (y + c.y) * 99 + x + c.x)), var_ = (r, c) => D.G[r][c] || dolu.has(r * 99 + c), S = [];
        for (let r = 0; r < D.H; r++) { let t = true; for (let c = 0; c < D.W; c++) if (!var_(r, c)) { t = false; break; } if (!t) S.push(r); }
        const sira = D.H - S.length; let delik = 0, boy = 0, egri = 0, on = null;
        for (let c = 0; c < D.W; c++) { let ust = -1; for (let i = 0; i < S.length; i++) { const v = var_(S[i], c); if (v && ust < 0) ust = i; if (!v && ust >= 0) delik++; } const b = ust < 0 ? 0 : S.length - ust; boy += b; if (on !== null) egri += Math.abs(on - b); on = b; }
        const p = sira * 0.76 - delik * 0.72 - boy * 0.51 - egri * 0.18;
        if (p > enP) { enP = p; en = { yon, x }; }
    }
    return en;
}
/** Parçayı girdiyle istenen yere götürür (çevir, kaydır, bırak): yol kapalıysa olduğu yere bırakır. */
function gotur(D, h) {
    for (let i = 0; i < h.yon; i++) D.yap('cevir');
    for (let i = 0; i < 12 && D.parca.x !== h.x; i++) if (!D.yap(D.parca.x > h.x ? 'sola' : 'saga')) break;
    D.yap('birak');
}
/** Olası bütün yerlerden biri, eşit olasılıkla (yalnız duvara yapışan robot kareleri kendiliğinden yan yana dizer). */
function rasgele(D) { const yon = D.parca.h === 'O' ? 0 : Math.floor(R() * 4), L = []; for (let x = -2; x < D.W; x++) if (D.olur(D.parca.h, yon, x, D.parca.y)) L.push(x); return { yon, x: L.length ? L[Math.floor(R() * L.length)] : D.parca.x }; }
function robot(s, P, ek) {
    const D = M.yeni({ ...s, tohum: Math.floor(R() * 1e9), ...ek });
    while (!D.bitti && D.parcaSayisi < 600) {
        if (D.asama === 'sil') { D.adim(100); continue; }
        if (D.asama === 'dugum') { D.adim(100); continue; }
        D.adim(100); D.adim(60);
        if (!D.parca) continue;
        const e = R() < P ? enIyi(D) : rasgele(D);
        if (e) gotur(D, e); else D.yap('birak');
        D.olaylar.length = 0;
    }
    return D;
}
{
    const n = +(process.env.OYUN || 60), sat = [];
    for (const s of M.SIPARIS) {
        const olc = (P, k, ek) => { let g = 0, uc = 0, par = 0; for (let i = 0; i < k; i++) { const D = robot(s, P, ek); if (D.gecti) { g++; par += D.parcaSayisi; if (!D.dugum) uc++; } } return { g: 100 * g / k, uc: 100 * uc / k, par: Math.round(par / Math.max(1, g)) }; };
        const r = olc(0, n * 3), c = olc(0.75, n), i = olc(0.95, Math.ceil(n / 3));
        sat.push([s.no, r, c, i]);
        bak(r.g < 3 + (process.env.OYUN ? 0 : 1.5), `${s.no} rastgele basan geçemez: %${r.g.toFixed(1)}`);
        bak(c.g > (process.env.OYUN ? 65 : 52), `${s.no} %75 doğru koyan çocuk geçer: %${c.g.toFixed(0)}`);
        bak(i.g >= 95, `${s.no} iyi oyuncu geçer: %${i.g.toFixed(0)}`);
    }
    if (process.env.OYUN) sat.forEach(([no, r, c, i]) => console.log(`${no}  rastgele %${r.g.toFixed(1).padStart(4)}  çocuk %${c.g.toFixed(0).padStart(3)} (3 yıldız %${c.uc.toFixed(0)}, ${c.par} parça)  iyi %${i.g.toFixed(0)} (3 yıldız %${i.uc.toFixed(0)}, ${i.par} parça)`));
}

// ---------------------------------------------------------------- 7) kilim soruları
{
    const yer = {}, turler = {}, kestirme = {}, bicimi = (L) => { const a = Math.min(...L.map((c) => c.x)), b = Math.min(...L.map((c) => c.y)); return L.map((c) => (c.x - a) + ',' + (c.y - b)).sort().join(' '); };
    for (const s of M.SIPARIS) for (let i = 0; i < 400; i++) {
        const q = M.soru(s.no, R), d = q.sik.indexOf(q.dogru);
        turler[q.tur] = (turler[q.tur] || 0) + 1; yer[q.tur] = yer[q.tur] || [0, 0, 0]; yer[q.tur][d]++;
        let ok = q.sik.length === 3 && new Set(q.sik).size === 3 && d >= 0 && q.neden && q.metin;
        if (q.tur === 'oruntu') {
            const p = q.kalip.length, b = q.bos, son = q.dizi.length - 1, sonda = b === son;
            // yedi yamadan yalnız biri şeridi (kalıp boyunda ya da daha kısa) bir tekrara tamamlar: başka bir kural başka yanıt vermesin
            const uyan = M.HARF.filter((h) => { const T = q.dizi.map((x, j) => (j === b ? h : x)); for (let u = 1; u <= p; u++) if (T.every((x, j) => j < u || x === T[j - u])) return true; return false; });
            ok = ok && q.dizi.length <= 9 && q.dizi.every((h, j) => (h === null) === (j === b)) && b >= (p < 4 ? 2 * p : p) && sonda === (p < 4) && uyan.join('') === q.dogru;
            ok = ok && (sonda ? /^Sırada /.test(q.metin) && q.neden.includes('Sırada ' + M.RENK_AD[q.dogru] + ' var') : /^Boş yere /.test(q.metin) && q.neden.includes('Boş yere ' + M.RENK_AD[q.dogru] + ' gelir'));
            const K = kestirme[s.no] = kestirme[s.no] || { ilk: 0, komsu: 0, n: 0 }; K.n++; if (q.dizi[0] === q.dogru) K.ilk++; if (q.dizi[b - 1] === q.dogru) K.komsu++;
        } else if (q.tur === 'ayna') {
            const n = q.kilim[0].length; ok = ok && q.kilim.every((r) => r.every((h, x) => h === r[n - 1 - x])) && q.bos.x >= n / 2 && q.kilim[q.bos.y][q.bos.x] === q.dogru && q.kilim[q.es.y][q.es.x] === q.dogru && q.es.x < n / 2 && q.kilim.flat().every((h) => M.ESMOTIF.includes(h));
        } else if (q.tur === 'yarim') {
            const ters = (g) => g.map((r) => r.slice().reverse()).join('|'), Y = q.sik.map((s) => q.yarilar[s].join('|'));
            ok = ok && new Set(Y).size === 3 && Y.filter((y) => y === ters(q.sol)).length === 1 && q.yarilar[q.dogru].join('|') === ters(q.sol) && [q.sol, ...Object.values(q.yarilar)].flat(2).every((h) => M.ESMOTIF.includes(h));
        } else {
            const B = q.bos.map((c) => c.x + ',' + c.y).sort().join(' '), kose = q.bos.every((c) => c.x > 0 && c.x < q.W - 1 && c.y >= 0 && c.y < q.H);
            const sigan = q.sik.filter((h) => [0, 1, 2, 3].some((y) => { for (let dx = -3; dx < q.W; dx++) for (let dy = -3; dy < q.H; dy++) if (M.HUCRE[h][y].map((c) => (c.x + dx) + ',' + (c.y + dy)).sort().join(' ') === B) return true; return false; }));
            ok = ok && kose && sigan.length === 1 && sigan[0] === q.dogru;
            ok = ok && q.neden.includes('dönünce') === (bicimi(q.bos) !== bicimi(M.HUCRE[q.dogru][0]));
            if ('SZ'.includes(q.dogru)) ok = ok && q.sik.includes('S') && q.sik.includes('Z');
            if ('JL'.includes(q.dogru)) ok = ok && q.sik.includes('J') && q.sik.includes('L');
        }
        if (!ok) { bak(false, s.no + ' bozuk soru ' + JSON.stringify(q)); break; }
    }
    for (const t in yer) { const n = turler[t]; bak(n >= 1200 && yer[t].every((v) => v / n > 0.28 && v / n < 0.39), `${t}: doğru yanıtın yeri dağılıyor ${yer[t].map((v) => Math.round(100 * v / n))}`); }
    esit(Object.keys(turler).sort(), ['ayna', 'bosluk', 'oruntu', 'yarim'], 'dört tür de sorulur');
    esit(Object.keys(kestirme).length, 7, 'yedi siparişte örüntü sorusu');
    for (const no in kestirme) { const K = kestirme[no]; bak(K.ilk / K.n <= 0.6 && K.komsu / K.n <= 0.6, `${no} örüntü: kestirmeyle bilinmez (hep baştaki yama %${Math.round(100 * K.ilk / K.n)}, hep yanındaki %${Math.round(100 * K.komsu / K.n)})`); }
    for (const h of M.HARF) bak(M.RENK_AD[h], h + ' renk adı');
}

// ---------------------------------------------------------------- 8) yıldız ve kayıt
esit([0, 1, 2].map((d) => M.yildiz(d)), [3, 2, 1], 'yıldız'); esit([0, 1, 2, 3].map((d) => M.yildiz(d, true)), [2, 2, 1, 1], 'yardımlı yıldız');
esit([0, 2, 3, 9, 10, 19, 20, 99].map(M.serbestYildiz), [0, 0, 1, 1, 2, 2, 3, 3], 'Serbest: eski ölçü');
for (const m of [null, '', 'x{', '[]', '7', '"a"', '{"s":5,"p":[1],"ogr":"a"}', '{"s":{"9-9":3,"1-1":"a"},"son":"9-9"}']) esit(M.kayitOku(m), { v: 1, s: {}, p: {}, d: {}, ogr: {}, son: null }, 'bozuk kayıt ' + m);
{
    const K = M.kayitOku('{"v":1,"s":{"1-1":3,"1-2":9},"p":{"1-1":1},"d":{"1-3":2},"ogr":{"cevir":1},"son":"1-2"}');
    esit(K.s, { '1-1': 3, '1-2': 3 }, 'yıldız sınırı'); esit(M.siradakiNo(K), '1-3', 'sıradaki'); esit(['1-1', '1-3', '1-4', '5-4'].map((n) => M.acik(K, n)), [true, true, false, false], 'açık olanlar'); bak(M.yardimli(K, '1-3') && !M.yardimli(K, '1-1'), 'iki kez düşene yardım');
    esit([[1], [3], [3, 3, 1], [3, 3, 3, 2]].map((y) => M.rafYildizi({ s: Object.fromEntries(y.map((v, i) => ['2-' + (i + 1), v])) }, 2)), [0, 1, 2, 3], 'raf yıldızı 3 / 7 / 11');
    const T = { s: Object.fromEntries(M.SIPARIS.map((s) => [s.no, 1])), d: {} }; esit([M.siradakiNo(T), M.acik(T, '5-4')], [null, true], 'hepsi bitince');
}

console.log(`${gecen} denetim geçti, ${hata} hata`);
process.exit(hata ? 1 : 0);
