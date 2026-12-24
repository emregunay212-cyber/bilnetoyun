/* ============================================
   Satranç — kural, okul, rakip ve motor sırası testi (Node; tarayıcı gerekmez)
   --------------------------------------------
     • Taş Okulu: 24 taş bulmacasının en kısa çözümü bağımsız aramayla yazılan sayıya eşit; şah tehlikeli kareye giremez;
       çıkmaza giren her durum kendini yeniler; 6 mat bulmacasında tek hamlede mat eden taş(lar) belli
     • rastgele basan robot okulda ortalama 1,6 yıldızı geçemez
     • rakipler sıralı: her biri bir öncekini yener; rastgele oynayan çocuk Panda'dan yıldız alamaz (berabere bitirerek de);
       motor yokken yedek de oynar
     • süresi dolan motor isteğinin geç yanıtı yeni isteğe karışmaz; motor susarsa söz yine çözülür
     • yıldız, sıradaki durak, kayıt (bozuk kayıt, eski hub yıldızı), beraberlik nedeni, sözlerin ekleri
     • gidilemeyen kareye basınca söylenen neden (kendi taşın, kapalı yol, taşın kuralı) her durumda doğru
   Çalıştırma: node tests/satranc-motor.mjs
   Zorluk ayarı değişince: MAC=12 node tests/satranc-motor.mjs   (yaklaşık çeyrek saat: robot çocuklar altı rakiple, rakipler
   birbiriyle oynar; Penguen ve Baykuş gerçek Stockfish ile. Bu tablo yalnız yazdırılır: az maçta şans payı ±15 puandır)
*/
import { createRequire } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
import { Worker as Isci } from 'node:worker_threads';
const gerek = createRequire(import.meta.url), dosya = (y) => fs.readFileSync(new URL('../' + y, import.meta.url), 'utf8');
const K = gerek('../js/games/satranc-kural.js');
const cm = { exports: {} };
new Function('module', 'exports', dosya('js/lib/chess.0.10.3.min.js'))(cm, cm.exports);
const Chess = cm.exports.Chess;

let hata = 0, gecen = 0;
const bak = (s, ne) => { if (s) gecen++; else { hata++; console.error('  ✗ ' + ne); } };
const esit = (a, b, ne) => bak(JSON.stringify(a) === JSON.stringify(b), `${ne}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
let tohum = 20261223;
const R = () => { tohum = (tohum + 0x6D2B79F5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32

// ---------------------------------------------------------------- 1) Taş Okulu
const EN = { 'kale-1': 1, 'kale-2': 2, 'kale-3': 3, 'kale-4': 3, 'fil-1': 1, 'fil-2': 2, 'fil-3': 3, 'fil-4': 3, 'vezir-1': 1, 'vezir-2': 2, 'vezir-3': 3, 'vezir-4': 4, 'at-1': 1, 'at-2': 2, 'at-3': 2, 'at-4': 3, 'piyon-1': 1, 'piyon-2': 1, 'piyon-3': 2, 'piyon-4': 2, 'sah-1': 2, 'sah-2': 3, 'sah-3': 3, 'sah-4': 1 };
esit(K.BULMACALAR.length, 30, 'bulmaca sayısı');
esit(K.TAS_DERSI.length, 24, 'taş bulmacası');
/** Bağımsız yol bulucu: beyaz taşın hamlelerini chess.js'e sordurur (iki şah köşelere, hedefe değmeyecek yere konur). */
function chessHamleleri(D) {
    if (D.tas === 'K') return null;                    // şah için chess.js'e ikinci bir beyaz şah konamaz
    for (const [bs, ss] of [['h1', 'h8'], ['a8', 'h8'], ['h1', 'a8'], ['g1', 'a7'], ['a3', 'h3'], ['h4', 'a5'], ['c5', 'h1'], ['g2', 'c8'], ['f1', 'b8'], ['a2', 'g8'], ['h3', 'f8'], ['b4', 'g7']]) {
        const g = new Chess(); g.clear();
        if ([bs, ss].some((q) => D.T[q] || D.y.includes(q) || K.dersHamleler(D).hedef.includes(q))) continue;
        for (const q in D.T) { const t = D.T[q]; g.put({ type: t === 'D' ? 'p' : t.toLowerCase(), color: t === 'D' || t === t.toUpperCase() ? 'w' : 'b' }, q); }
        if (!g.put({ type: 'k', color: 'w' }, bs) || !g.put({ type: 'k', color: 'b' }, ss)) continue;
        if (!g.load(g.fen().split(' ')[0] + ' w - - 0 1')) continue;
        if (g.in_check()) continue;
        return [...new Set(g.moves({ square: D.k, verbose: true }).map((m) => m.to))].sort();
    }
    return null;
}
let karsilastirilan = 0;
for (const b of K.TAS_DERSI) {
    const D = K.dersKur(b), yol = K.dersCoz(D);
    bak(yol, b.id + ' çözülür');
    esit(yol && yol.length, EN[b.id], b.id + ' en kısa çözüm');
    esit(b.en, EN[b.id], b.id + ' tablodaki sayı');
    bak(!K.dersBitti(D), b.id + ' başlarken bitmiş değil');
    bak(b.soz.length <= 45, b.id + ' söz 45 harfi geçmez');
    const c = chessHamleleri(D);
    if (c) { karsilastirilan++; esit(K.dersHamleler(D).hedef.slice().sort(), c, b.id + ' ilk hamleler chess.js ile aynı'); }
    let X = D;
    for (const h of yol) X = K.dersOyna(X, h);
    bak(K.dersBitti(X) && X.n === b.en, b.id + ' çözüm oynanınca biter');
    esit(K.dersOyna(D, D.k), null, b.id + ' yerinde durmak hamle değil');
}
bak(karsilastirilan >= 18, `chess.js ile karşılaştırılan ders ${karsilastirilan} (en az 18)`);
for (const id of ['sah-2', 'sah-3', 'sah-4']) {
    let Q = [K.dersKur(K.bulmaca(id))];
    for (let d = 0; d < 3; d++) Q = Q.flatMap((D) => { const m = K.dersHamleler(D); m.hedef.forEach((h) => { const T = { ...D.T }; delete T[D.k]; T[h] = 'K'; bak(!K.dersVurur(T, h), `${id}: ${h} güvenli`); }); return m.hedef.map((h) => K.dersOyna(D, h)); }).slice(0, 60);
}
bak(K.dersHamleler(K.dersKur(K.bulmaca('sah-2'))).kirmizi.length + K.dersHamleler(K.dersOyna(K.dersKur(K.bulmaca('sah-2')), 'e3')).kirmizi.length > 0, 'sah-2: kırmızı kare görünür');
bak(K.dersHamleler(K.dersKur(K.bulmaca('sah-4'))).kirmizi.includes('e2'), 'sah-4: kalenin yolundaki kare kırmızı');
bak(K.dersBittiHak(K.dersOyna(K.dersKur(K.bulmaca('piyon-3')), 'b6')), 'piyon-3: b6 çıkmazdır, dizilim yenilenir');
bak(K.dersBittiHak(K.dersOyna(K.dersKur(K.bulmaca('piyon-2')), 'd5')), 'piyon-2: d5 çıkmazdır');
const MATLAR = { 'mat-1': ['a1a8'], 'mat-2': ['b1b8'], 'mat-3': ['g2g7'], 'mat-4': ['h5h7'], 'mat-5': ['g5f7'], 'mat-6': ['d7d8q', 'd7d8r'] };
for (const b of K.MAT_DERSI) {
    const g = new Chess(b.fen);
    bak(!g.in_check() && !g.game_over(), b.id + ' oynanabilir dizilim');
    esit(g.moves({ verbose: true }).filter((m) => /#/.test(m.san)).map((m) => m.from + m.to + (m.promotion || '')).sort(), MATLAR[b.id], b.id + ' mat hamleleri');
}

// Rastgele basan robot: gösterilen karelerden birine basar
{
    let top = 0, n = 0, yarim = 0;
    for (let t = 0; t < 60; t++) for (const b of K.BULMACALAR) {
        let yanlis = 0, adim = 0, fazla = 0;
        if (b.fen) {
            for (;;) { const g = new Chess(b.fen), M = g.moves({ verbose: true }); g.move(M[Math.floor(R() * M.length)]); if (g.in_checkmate()) break; yanlis++; adim++; }
        } else for (let D = K.dersKur(b); ;) {
            const H = K.dersHamleler(D).hedef;
            D = K.dersOyna(D, H[Math.floor(R() * H.length)]); adim++;
            if (K.dersBitti(D)) { fazla = D.n - b.en; break; }
            if (K.dersBittiHak(D)) { yanlis++; D = K.dersKur(b); }
            if (adim > 300) { yarim++; break; }          // dört yıldızlı vezir dersi rastgele basarak pratikte bitmiyor
        }
        top += adim > 300 ? 0 : K.dersYildiz(fazla, yanlis); n++;
    }
    console.log(`rastgele robot: ${(top / n).toFixed(2)} yıldız ortalama, 300 hamlede bitmeyen %${Math.round(100 * yarim / n)}`);
    bak(top / n <= 1.6, 'karalama yıldız kazandırmaz');
}

// ---------------------------------------------------------------- 2) rakipler
function mac(a, b, sinir = 110) {
    const g = new Chess();
    let n = 0;
    while (!g.game_over() && n < sinir) {
        const m = K.sec(g, n % 2 ? b : a, R);
        if (!m || !g.move(m)) { bak(false, 'kural dışı hamle'); break; }
        n++;
    }
    if (g.in_checkmate()) return g.turn() === 'b' ? 1 : 0;
    let f = 0;
    for (const s of g.board()) for (const t of s) if (t) f += (t.color === 'w' ? 1 : -1) * K.DEGER[t.type];
    return f >= 3 ? 1 : f <= -3 ? 0 : 0.5;
}
// tehlike ışığı: korumasız, ucuza gidecek ve korunan taş
for (const [fen, L, ne] of [
    ['4k3/8/8/3r4/8/8/3N4/4K2R w - - 0 1', '', 'şah atı koruyor, vuran kale daha değerli'],
    ['4k3/8/8/3r4/8/3N4/8/6K1 w - - 0 1', 'd3', 'korumasız at'],
    ['4k3/8/8/2p5/3Q4/4P3/8/6K1 w - - 0 1', 'd4', 'korunan vezire piyon vuruyor'],
    ['4k3/8/8/2p5/3P4/4P3/8/6K1 w - - 0 1', '', 'korunan piyon'],
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', '', 'başlangıç'],
]) esit(K.acikta(new Chess(fen).board()).join(' '), L, 'tehlike ışığı: ' + ne);

const N = +process.env.MAC || 4;
for (let i = 1; i < 4; i++) {
    let p = 0;
    for (let k = 0; k < N; k++) p += k % 2 ? 1 - mac(K.RAKIPLER[i - 1].h, K.RAKIPLER[i].h) : mac(K.RAKIPLER[i].h, K.RAKIPLER[i - 1].h);
    console.log(`${K.RAKIPLER[i].ad} > ${K.RAKIPLER[i - 1].ad}: %${Math.round(100 * p / N)} (${N} maç)`);
    bak(p / N >= 0.65, `${K.RAKIPLER[i].ad} bir öncekini en az %65 yener`);
}
{
    const rast = { rast: 1, dik: 0, mat: 0, g: 0 };
    let yendi = 0;
    const PM = process.env.MAC ? 40 : 10;
    let berabere = 0, yildizli = 0;
    for (let k = 0; k < PM; k++) {                     // maç sonuna kadar: berabere bitiren de rakibi geçebilir
        const g = new Chess();
        for (let n = 0; n < 600 && !g.game_over(); n++) g.move(K.sec(g, n % 2 ? K.RAKIPLER[0].h : rast, R));
        if (g.in_checkmate()) { if (g.turn() === 'b') yendi++; } else if (g.game_over()) { berabere++; yildizli += K.berabereYildizi(g.board()); }
    }
    console.log(`rastgele oynayan: Panda'yla ${PM} maçta ${yendi} mat, ${berabere} berabere; yıldız aldığı ${yendi + yildizli}`);
    bak(yendi + yildizli <= PM / 10, 'rastgele oynayan çocuk Panda\'dan yıldız alamaz');
}
for (const [fen, y, ne] of [
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 1, 'kazanırken pat eden'],
    ['7k/8/6K1/8/8/8/8/8 b - - 0 1', 0, 'yalnız iki şah'],
    ['7k/8/6K1/8/8/8/8/5B2 b - - 0 1', 1, 'fili kalan'],
    ['8/8/8/8/8/1q6/8/K1k5 w - - 0 1', 0, 'taşları bitip pat olan'],
    ['7k/8/6K1/8/8/8/p7/P7 b - - 0 1', 1, 'birer piyon'],
    ['7k/n7/6K1/8/8/8/P7/8 b - - 0 1', 0, 'piyona karşı at'],
]) esit(K.berabereYildizi(new Chess(fen).board()), y, 'berabere yıldızı: ' + ne);
for (let i = 0; i < 6; i++) {       // yedek (ipucunu da verir): tek hamlede matı hep görür, bedava taşı alır
    esit(K.sec(new Chess(K.MAT_DERSI[0].fen), K.YEDEK, R).to, 'a8', 'yedek matı görür');
    esit(K.sec(new Chess('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1'), K.YEDEK, R).to, 'd5', 'yedek bedava veziri alır');
}
esit(K.RAKIPLER.filter((r) => !!r.h === !!r.sf || (r.sf && !(r.dalgin > 0))).map((r) => r.ad), [], 'her rakibin tek motoru var, Stockfish\'liler arada dalar');
if (process.env.MAC) {
    // Robot çocuk: bir hamle ileri bakar, taşını bedavaya kaptırmaz, bedava taşı alır; `bilen` olasılıkla böyle, yoksa rastgele oynar
    const cocuk = (bilen) => (g) => {
        const M = g.moves({ verbose: true });
        if (R() >= bilen) return M[Math.floor(R() * M.length)];
        let en = -1e9, s = null;
        const T = g.board().flat().filter(Boolean), kalan = T.filter((t) => t.color !== g.turn()).length;
        for (const q of M) {
            let p = R() * 0.4 + (q.captured ? K.DEGER[q.captured] : 0) + (q.promotion ? (q.promotion === 'q' ? 8 : -2) : 0) + (q.piece === 'p' ? 0.05 * (g.turn() === 'w' ? +q.to[1] : 9 - +q.to[1]) : 0) + (/[nb]/.test(q.piece) && /[18]/.test(q.from[1]) ? 0.3 : 0);
            g.move(q);
            if (g.in_checkmate()) { g.undo(); return q; }
            if (g.in_stalemate() || g.in_threefold_repetition()) p -= 15;
            const Y = g.moves({ verbose: true }), B = g.board();
            p -= Y.reduce((k, y) => Math.max(k, /#/.test(y.san) ? 99 : y.captured ? K.DEGER[y.captured] - (K.vurulur(B, y.to, y.color === 'w' ? 'b' : 'w') ? K.DEGER[y.piece] : 0) : 0), 0);
            if (kalan <= 4) p -= 0.05 * Y.length;       // az taşla: rakip şahı sıkıştır
            g.undo();
            if (p > en) { en = p; s = q; }
        }
        return s;
    };
    const yol = new URL('../js/lib/stockfish.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
    const isci = new Isci(`(() => { const { parentPort } = require('worker_threads'), fs = require('fs'), yol = ${JSON.stringify(yol)};
        global.postMessage = (m) => parentPort.postMessage(m); global.require = require; global.__filename = yol; global.__dirname = require('path').dirname(yol);
        (0, eval)(fs.readFileSync(yol, 'utf8')); parentPort.on('message', (d) => global.onmessage({ data: d })); })();`, { eval: true });
    let bekle = null;
    isci.on('message', (m) => { if (bekle && String(m).startsWith(bekle[0])) { const b = bekle; bekle = null; b[1](String(m)); } });
    const sor = (ne, ...k) => new Promise((r) => { bekle = [ne, r]; k.forEach((q) => isci.postMessage(q)); });
    await sor('uciok', 'uci');
    const rakip = (r) => async (g) => {
        if (r.h) return K.sec(g, r.h, R);
        if (R() < r.dalgin) return K.sec(g, K.DALGIN, R);
        const u = (await sor('bestmove', 'setoption name Skill Level value ' + r.sf.beceri, 'position fen ' + g.fen(), `go depth ${r.sf.derinlik} movetime ${r.sf.ms}`)).split(' ')[1];
        return { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] };
    };
    const karsilas = async (a, b, n) => {      // a hep beyaz (çocuk gibi)
        let p = 0;
        for (let k = 0; k < n; k++) {
            const g = new Chess();
            while (!g.game_over() && g.history().length < 240) g.move(await (g.turn() === 'w' ? a : b)(g));
            p += g.in_checkmate() ? (g.turn() === 'b' ? 1 : 0) : 0.5;
        }
        return Math.round(100 * p / n);
    };
    const tablo = [];
    for (const [i, r] of K.RAKIPLER.entries()) {
        const s = { rakip: r.ad, 'dikkatli çocuk %': await karsilas(cocuk(1), rakip(r), N), '%75 çocuk %': await karsilas(cocuk(0.75), rakip(r), N), 'bir önceki rakibe karşı %': i ? await karsilas(rakip(r), rakip(K.RAKIPLER[i - 1]), N) : '' };
        console.log(JSON.stringify(s)); tablo.push(s);
    }
    isci.terminate();
    // 23 Ara 2026, çift başına 17-60 maç, puan %: dikkatli çocuk Penguen 76, Baykuş 50 · %75 çocuk Kedi 70, Kaplumbağa 41, Penguen 39, Baykuş 2
    // bir öncekine karşı: Kedi 87, Kaplumbağa 80, Penguen 61, Baykuş 74
}

// ---------------------------------------------------------------- 3) Stockfish isteklerinin sırası (sahte işçi)
{
    let saat = 0;
    const isler = [], gelen = [];
    const zaman = (f, ms) => { const o = { f, t: saat + ms }; isler.push(o); return o; };
    const ilerle = async (ms) => {
        const son = saat + ms;
        for (;;) { const o = isler.filter((x) => !x.iptal && x.t <= son).sort((a, b) => a.t - b.t)[0]; if (!o) break; saat = o.t; isler.splice(isler.indexOf(o), 1); o.f(); await null; await null; }
        saat = son; for (let i = 0; i < 6; i++) await null;
    };
    let isci = null, acilan = 0;
    class Worker { constructor() { isci = this; acilan++; this.kapali = false; } postMessage(m) { gelen.push(m); if (m === 'uci') zaman(() => this.onmessage({ data: 'uciok' }), 5); } terminate() { this.kapali = true; } }
    const cevre = { Worker, Blob: class {}, URL: Object.assign(class { constructor() { this.href = 'x'; } }, { createObjectURL: () => 'b', revokeObjectURL() {} }), document: { baseURI: 'http://x/' }, setTimeout: zaman, clearTimeout: (o) => { if (o) o.iptal = true; }, console: { warn() {} }, Promise, Chess, Set };
    cevre.window = cevre;
    vm.createContext(cevre);
    const E = vm.runInContext(dosya('js/games/satranc-engine.js') + '\nChessEngine;', cevre);
    const ad = ['START_FEN', 'PIECES', 'PIECE_SVGS', 'createGame', 'gameToBoard', 'getSymbol', 'getPieceSVG', 'isWhite', 'isBlack', 'isOwnPiece', 'rcToSquare', 'squareToRC', 'getMovesForSquare', 'sfMoveToChessMove', 'initStockfish', 'getStockfishMove', 'destroyStockfish', 'isStockfishReady', 'getFallbackMove'];
    esit(ad.filter((a) => !(a in E)), [], 'çevrim içi sürümün kullandığı adlar duruyor');
    esit(await E.getStockfishMove('f', 1, 1, 100), null, 'motor açılmadan istek: null');
    E.initStockfish(); E.initStockfish();
    await ilerle(10);
    bak(E.isStockfishReady() && acilan === 1, 'iki kez çağrılınca tek işçi');
    const S = {};
    const iste = (n, fen) => E.getStockfishMove(fen, 3, 5, 400).then((h) => { S[n] = h; });
    iste('a', 'A'); await ilerle(0);
    esit(gelen.slice(-1)[0], 'go depth 5 movetime 400', 'süre motora yazılır');
    isci.onmessage({ data: 'bestmove e2e4 ponder e7e5' }); await ilerle(0);
    esit(S.a, 'e2e4', 'olağan yanıt');
    iste('b', 'B'); await ilerle(1800);
    bak(!('b' in S), 'süre dolmadan söz çözülmez'); await ilerle(200);
    esit(S.b, null, 'süresi dolan istek null'); esit(gelen.slice(-1)[0], 'stop', 'süre dolunca stop gider');
    iste('c', 'C'); await ilerle(0);
    esit(gelen.slice(-1)[0], 'stop', 'eskisinin yanıtı gelmeden yenisi gönderilmez');
    isci.onmessage({ data: 'bestmove a2a3' }); await ilerle(0);
    bak(!('c' in S), 'geç gelen eski hamle yeni isteğe yazılmaz');
    esit(gelen.slice(-1)[0], 'go depth 5 movetime 400', 'yeni istek ancak şimdi gider');
    isci.onmessage({ data: 'bestmove g1f3' }); await ilerle(0);
    esit(S.c, 'g1f3', 'yeni isteğin kendi yanıtı');
    iste('d', 'D'); await ilerle(0); iste('e', 'E'); await ilerle(0);
    esit(S.d, null, 'üstüne yeni istek gelen eski istek hemen bırakılır');
    await ilerle(5000);
    bak(isci.kapali && !E.isStockfishReady() && S.e === null, 'motor susarsa işçi kapanır, bekleyen istek de çözülür');
    isci.onmessage({ data: 'bestmove h2h4' });
    E.initStockfish(); await ilerle(10);
    bak(E.isStockfishReady() && acilan === 2, 'sonra yeniden açılır');
    iste('f', 'F'); await ilerle(0); E.destroyStockfish(); await ilerle(0);
    esit(S.f, null, 'oyun kapanınca bekleyen söz asılı kalmaz');
}

// ---------------------------------------------------------------- 4) yıldız, sıra, kayıt, sözler
esit([0, 2, 3, 6, 7, 40].map(K.macYildizi), [3, 3, 2, 2, 1, 1], 'maç yıldızı yardım sayısına göre');
esit([[0, 0], [1, 0], [2, 0], [0, 1], [3, 0], [1, 1], [0, 2]].map((a) => K.dersYildiz(...a)), [3, 2, 2, 2, 1, 1, 1], 'bulmaca yıldızı');
{
    const bos = K.kayitOku(null), okul = (n) => ({ ...K.kayitOku(null), okul: Object.fromEntries(K.BULMACALAR.slice(0, n).map((b) => [b.id, 3])) });
    esit(K.siradaki(bos), { tur: 'okul', id: 'kale-1' }, 'yeni çocuk');
    esit(K.siradaki(okul(24)), { tur: 'rakip', id: 'panda' }, '24 bulmacadan sonra Panda');
    esit(K.siradaki({ ...okul(24), rakip: { panda: 2 } }), { tur: 'okul', id: 'mat-1' }, 'Panda\'dan sonra mat bulmacaları');
    esit(K.siradaki({ ...okul(30), rakip: { panda: 2 } }), { tur: 'rakip', id: 'tavsan' }, 'sonra Tavşan');
    esit(K.siradaki({ ...bos, rakip: { panda: 1 } }), { tur: 'rakip', id: 'tavsan' }, 'okulsuz Panda\'yı yenen');
    esit(K.siradaki({ ...bos, yarim: { kedi: { h: 'e2e4', y: 0 } }, son: 'kedi' }), { tur: 'mac', id: 'kedi' }, 'yarım maç');
    esit(K.siradaki({ ...okul(30), rakip: { panda: 3, tavsan: 3, kedi: 2, kaplumbaga: 3, penguen: 1, baykus: 1 } }), { tur: 'rakip', id: 'kedi' }, 'hepsi yenilince yıldızı eksik olan');
    esit([0, 9, 10, 20, 29, 30].map((n) => K.okulYildizi(okul(n))), [0, 0, 1, 2, 2, 3], 'okulun hub yıldızı');
    esit(K.kayitOku(null, 3).rakip, { panda: 3 }, 'eski hub yıldızı Panda\'ya');
    esit(K.kayitOku('{"rakip":{"panda":1}}', 3).rakip, { panda: 1 }, 'yeni kayıt varsa eskisi karışmaz');
    for (const k of ['{', '[]', '"x"', '5', '{"rakip":5,"okul":"a","mac":{"r":"kedi","h":"zz"}}', '{"mac":{"r":"yok","h":"e2e4"}}']) esit(K.kayitOku(k), bos, 'bozuk kayıt: ' + k);
    esit(K.kayitOku('{"okul":{"kale-1":9,"yok-1":3},"mac":{"r":"kedi","h":"e2e4 e7e5","y":2}}'), { v: 1, rakip: {}, okul: { 'kale-1': 3 }, yarim: { kedi: { h: 'e2e4 e7e5', y: 2 } }, son: 'kedi' }, 'kayıt okunur, fazlası atılır');
    const Y = K.kayitOku('{"yarim":{"kedi":{"h":"e2e4","y":1},"panda":{"h":"d2d4 d7d5"},"yok":{"h":"e2e4"},"tavsan":{"h":"zz"}},"son":"tavsan"}');
    esit([Y.yarim, Y.son], [{ panda: { h: 'd2d4 d7d5', y: 0 }, kedi: { h: 'e2e4', y: 1 } }, null], 'yarım maçlar rakip başına okunur, bozuk olan atılır');
    K.yarimYaz(Y, 'tavsan', 'e2e4', 0); K.yarimYaz(Y, 'panda', '', 0);
    esit([Object.keys(Y.yarim).sort(), Y.son], [['kedi', 'tavsan'], 'tavsan'], 'bir rakibin maçı bitince ötekiler durur');
    K.yarimYaz(Y, 'tavsan', '', 0);
    esit(K.siradaki({ ...Y, rakip: { panda: 1 } }), { tur: 'rakip', id: 'tavsan' }, 'son oynanan bitince eski yarım maça zorla dönülmez');
}
{
    const son = (fen, m) => { const g = new Chess(fen); return K.hamleSozu(g.move(m)); };
    esit(son(undefined, 'Nf3'), 'Atımı oynadım.', 'söz');
    esit(son('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1', 'Nxd5'), 'Vezirini aldım.', 'alma sözü');
    esit(son('7k/3P4/8/8/8/8/8/4K3 w - - 0 1', 'd8=R'), 'Piyonum kale oldu!', 'piyon sözü');
    esit(son('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'O-O'), 'Rok yaptım, şahım güvende.', 'rok sözü');
    esit(K.berabere(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')), 'Pat: oynanacak hamle kalmadı.', 'pat');
    esit(K.berabere(new Chess('7k/8/6K1/8/8/8/8/8 b - - 0 1')), 'Mat edecek taş kalmadı.', 'yetersiz taş');
    esit(K.berabere(new Chess('7k/8/6K1/8/8/8/8/R7 b - - 100 90')), '50 hamledir taş alınmadı.', '50 hamle');
    const g = new Chess();
    for (let i = 0; i < 2; i++) for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) g.move(m);
    esit(K.berabere(g), 'Aynı durum üç kez oldu.', 'üç tekrar');
    esit(K.berabere(new Chess()), '', 'süren oyun');
}
// ---------------------------------------------------------------- 7) gidilemeyen karenin nedeni
// Bağımsız ölçü: taş boş tahtada oraya gidebiliyorsa neden "kapalı", gidemiyorsa taşın kuralıdır; hedefte kendi taşı varsa o söylenir
{
    const KAPALI = { p: 'Piyonun önü kapalı.', r: 'Yol kapalı. Taşın üstünden atlayamaz.' }, sozler = new Set(), kapali = {}, KARELER = [...'abcdefgh'].flatMap((c) => [...'12345678'].map((r) => c + r));
    const pseudo = (g, k) => g.moves({ square: k, verbose: true, legal: false }).map((m) => m.to), bosta = {};
    const bosTahta = (t, k) => { if (!bosta[t + k]) { const g = new Chess(); g.clear(); g.put({ type: t, color: 'w' }, k); g.load(g.fen().split(' ')[0] + ' w - - 0 1'); bosta[t + k] = pseudo(g, k); } return bosta[t + k]; };
    for (let o = 0; o < 12; o++) {
        const g = new Chess();
        for (let n = 0; n < 60 && !g.game_over(); n++) {
            if (g.turn() === 'w' && n % 6 === 0) for (const a of KARELER) {
                const t = g.get(a); if (!t || t.color !== 'w') continue;
                const gider = pseudo(g, a);
                for (const b of KARELER) {
                    if (b === a || gider.includes(b)) continue;
                    const s = K.yasakSozu(g, a, b), h = g.get(b), ne = `${t.type} ${a}-${b} ${g.fen()}: ${s}`;
                    sozler.add(s);
                    if (h && h.color === 'w') { if (s !== 'Orada kendi taşın var.') bak(false, 'kendi taşı ' + ne); continue; }
                    const acik = bosTahta(t.type, a).includes(b), k = s === (t.type === 'p' ? KAPALI.p : KAPALI.r);
                    kapali[t.type] = (kapali[t.type] || 0) + k;
                    if (!s || acik !== k) bak(false, 'neden ' + ne);
                }
            }
            const L = g.moves(); g.move(L[Math.floor(R() * L.length)]);
        }
    }
    bak(kapali.p > 20 && kapali.r > 20 && kapali.b > 20 && kapali.q > 20 && !kapali.n && !kapali.k, 'kapalı yol dört taşta da görüldü: ' + JSON.stringify(kapali));
    esit(sozler.size, 11, 'neden sözleri');
    for (const s of sozler) bak(s.length <= 45, 'söz 45 harfi geçmez: ' + s);
    const g = new Chess();
    esit([K.yasakSozu(g, 'e2', 'e6'), K.yasakSozu(g, 'e2', 'd3'), K.yasakSozu(g, 'a1', 'a5'), K.yasakSozu(g, 'b1', 'b4')], ['Piyon bir kare gider, ilk hamlede iki.', 'Piyon düz gider, çapraz yer.', KAPALI.r, 'At "L" çizer: iki kare, bir yana.'], 'neden örnekleri');
}
console.log(hata ? `HATA: ${hata} (${gecen} geçti)` : `satranç motoru: ${gecen} denetim geçti`);
process.exit(hata ? 1 : 0);
