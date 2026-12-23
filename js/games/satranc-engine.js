/* ============================================
   SATRANÇ MOTORU - chess.js + Stockfish.js
   chess.js: Kural motoru (hamle üretimi, validasyon)
   Stockfish.js: AI motor (WASM, Web Worker)
   Çevrim içi sürüm (satranc-mp.js) ve js/multiplayer.js de kullanır: dışa açılan adlar değişmez.
   ============================================ */

/* global OyunGorsel */

const ChessEngine = (() => {

    // Taş SVG'leri (Wikimedia Commons "Cburnett" seti, CC BY-SA 3.0 — assets/images/chess/, kendi sunucumuzdan;
    // dış istek yok, çevrimdışı çalışır; atıf /hakkinda/ sayfasında)
    const PIECE_SVGS = {
        K: 'assets/images/chess/Chess_klt45.svg',
        Q: 'assets/images/chess/Chess_qlt45.svg',
        R: 'assets/images/chess/Chess_rlt45.svg',
        B: 'assets/images/chess/Chess_blt45.svg',
        N: 'assets/images/chess/Chess_nlt45.svg',
        P: 'assets/images/chess/Chess_plt45.svg',
        k: 'assets/images/chess/Chess_kdt45.svg',
        q: 'assets/images/chess/Chess_qdt45.svg',
        r: 'assets/images/chess/Chess_rdt45.svg',
        b: 'assets/images/chess/Chess_bdt45.svg',
        n: 'assets/images/chess/Chess_ndt45.svg',
        p: 'assets/images/chess/Chess_pdt45.svg',
    };

    const PIECES = {
        K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
        k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'
    };

    const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    // ── Stockfish Web Worker ──
    // İstekler SIRAYLA gider ve numaralıdır: süresi dolan ya da yerine yenisi gelen isteğe `stop` gönderilir, onun geç
    // gelen `bestmove`'u atılır, yeni istek ancak ondan sonra yollanır. Böylece eski yanıt yeni isteğe karışmaz.
    let sfWorker = null;
    let sfReady = false;
    let sfKurulus = null;      // açılış sözü (iki kez çağrılırsa tek işçi)
    let aktif = null;          // motorun şu an hesapladığı istek: { coz, bitti, sayac }
    let bekleyen = null;       // motor boşalınca gidecek istek (en çok bir tane)
    const PAY = 1500;          // ms: movetime'ın üstüne tanınan süre; sonra çağıran yedeğe geçer
    const SABIR = 4000;        // ms: `stop`tan sonra yanıt gelmezse işçi kapatılır

    // Stockfish'i başlat (lazy load - 1,58 MB, sadece gerektiğinde)
    function initStockfish() {
        if (sfReady) return Promise.resolve();
        if (sfKurulus) return sfKurulus;
        sfKurulus = new Promise((resolve) => {
            let uciTimeout = 0;
            const son = () => { clearTimeout(uciTimeout); if (!sfReady) sfKurulus = null; resolve(); };
            try {
                // Stockfish.js lokal dosyadan Blob Worker oluştur
                // document.baseURI: yaş sayfaları (/3-4-sinif/ …) <base href="/"> taşır; location.href'e göre çözülürse 404
                const sfUrl = new URL('js/lib/stockfish.js', document.baseURI).href;
                const blob = new Blob([`importScripts("${sfUrl}");`], { type: 'application/javascript' });
                const adres = URL.createObjectURL(blob);
                const isci = sfWorker = new Worker(adres);
                uciTimeout = setTimeout(() => {
                    if (!sfReady) { console.warn('Stockfish UCI timeout, fallback AI'); if (sfWorker === isci) isciyiKapat(); son(); }
                }, 8000);

                isci.onmessage = (e) => {
                    if (sfWorker !== isci) return;
                    const line = typeof e.data === 'string' ? e.data : e.data?.data || '';
                    if (line === 'uciok') { sfReady = true; URL.revokeObjectURL(adres); son(); }
                    if (line.startsWith('bestmove')) yanit(line.split(' ')[1]);
                };
                isci.onerror = (err) => {
                    console.warn('Stockfish Worker hatası:', err && err.message);
                    if (err && err.preventDefault) err.preventDefault();
                    if (sfWorker === isci) isciyiKapat();
                    son();
                };
                isci.postMessage('uci');
            } catch (err) {
                console.warn('Worker oluşturulamadı:', err);
                isciyiKapat();
                son();
            }
        });
        return sfKurulus;
    }

    function isciyiKapat() {
        if (sfWorker) { try { sfWorker.terminate(); } catch (e) { /* zaten kapalı */ } }
        sfWorker = null; sfReady = false; sfKurulus = null;
        const a = aktif, b = bekleyen;
        aktif = bekleyen = null;
        [a, b].forEach((i) => { if (i) { clearTimeout(i.sayac); if (!i.bitti) i.coz(null); } });
    }

    function yolla(istek) {
        aktif = istek;
        sfWorker.postMessage(`setoption name Skill Level value ${istek.beceri}`);
        sfWorker.postMessage(`position fen ${istek.fen}`);
        sfWorker.postMessage(`go depth ${istek.derinlik} movetime ${istek.ms}`);
        istek.sayac = setTimeout(() => birak(istek), istek.ms + PAY);
    }
    // İstekten vazgeç: çağıran hemen null alır, motor durdurulur; `bestmove`'u gelince atılır
    function birak(istek) {
        if (istek.bitti) return;
        istek.bitti = true;
        clearTimeout(istek.sayac);
        istek.coz(null);
        sfWorker.postMessage('stop');
        istek.sayac = setTimeout(() => { if (aktif === istek) isciyiKapat(); }, SABIR);
    }
    function yanit(hamle) {
        const i = aktif;
        if (!i) return;
        aktif = null;
        clearTimeout(i.sayac);
        if (!i.bitti) { i.bitti = true; i.coz(hamle && hamle !== '(none)' ? hamle : null); }
        if (bekleyen) { const b = bekleyen; bekleyen = null; yolla(b); }
    }

    // Stockfish'ten hamle al: en çok movetime (varsayılan 1000 ms) düşünür; motor yoksa ya da yanıt gecikirse null
    function getStockfishMove(fen, skillLevel, depth, movetime) {
        return new Promise((resolve) => {
            if (!sfWorker || !sfReady) return resolve(null);
            const istek = { fen, beceri: skillLevel, derinlik: depth || 12, ms: movetime || 1000, coz: resolve, bitti: false, sayac: 0 };
            if (!aktif) return yolla(istek);
            if (bekleyen) bekleyen.coz(null);
            bekleyen = istek;
            birak(aktif);
        });
    }

    // Stockfish kapanışı
    function destroyStockfish() { isciyiKapat(); }

    function isStockfishReady() { return sfReady; }

    // ── chess.js Wrapper (uyumluluk) ──

    function createGame(fen) {
        return new Chess(fen || START_FEN);
    }

    function getSymbol(piece) { return PIECES[piece] || ''; }
    // Taş resmi: Blender takımı (js/gorsel/satranc.js tablosu yüklüyse), yoksa ya da indirilemediyse eski SVG takımı
    const HARF = { p: 'p', r: 'k', n: 'a', b: 'f', q: 'v', k: 's' };
    const bozuk = new Set();
    function getPieceSVG(piece) {
        const T = window.OYUN_GORSEL && window.OYUN_GORSEL.satranc;
        const ad = piece && 'tas_' + (isWhite(piece) ? 'b' : 's') + HARF[piece.toLowerCase()];
        if (T && window.OyunGorsel && T.tek && T.tek[ad] && !bozuk.has(ad)) return OyunGorsel.yol('satranc', ad);
        return PIECE_SVGS[piece] || null;
    }
    /** Taş <img>'i: yeni takım inmezse eski SVG'ye, o da inmezse Unicode taşa düşer; aynı adrese ikinci kez istek gitmez. */
    function tasOgesi(piece, sinif) {
        const img = document.createElement('img');
        img.className = sinif || 'chess-piece';
        img.alt = ''; img.draggable = false; img.dataset.tas = piece; img.fetchPriority = 'high';
        img.onerror = () => {
            const m = /tas_[bs][pkafvs]/.exec(img.src);
            if (m) { bozuk.add(m[0]); img.src = PIECE_SVGS[piece]; return; }
            const sp = document.createElement('span');
            sp.className = img.className + ' chess-piece-text'; sp.style.cssText = img.style.cssText; sp.dataset.tas = piece;
            sp.textContent = getSymbol(piece);
            img.replaceWith(sp);
        };
        img.src = getPieceSVG(piece);
        return img;
    }
    function isWhite(piece) { return piece && piece === piece.toUpperCase(); }
    function isBlack(piece) { return piece && piece === piece.toLowerCase(); }
    function isOwnPiece(piece, turn) { return turn === 'w' ? isWhite(piece) : isBlack(piece); }

    // chess.js oyun objesinden 8x8 board dizisi çıkar
    function gameToBoard(game) {
        const board = [];
        for (let r = 0; r < 8; r++) {
            const row = [];
            for (let c = 0; c < 8; c++) {
                const sq = String.fromCharCode(97 + c) + (8 - r);
                const piece = game.get(sq);
                if (piece) {
                    row.push(piece.color === 'w' ? piece.type.toUpperCase() : piece.type);
                } else {
                    row.push(null);
                }
            }
            board.push(row);
        }
        return board;
    }

    // Koordinat dönüşümleri
    function rcToSquare(r, c) {
        return String.fromCharCode(97 + c) + (8 - r);
    }

    function squareToRC(sq) {
        return [8 - parseInt(sq[1]), sq.charCodeAt(0) - 97];
    }

    // Bir kare için geçerli hamleleri al
    function getMovesForSquare(game, r, c) {
        const sq = rcToSquare(r, c);
        return game.moves({ square: sq, verbose: true });
    }

    // Stockfish hamle formatını (e2e4) chess.js move objesine çevir
    function sfMoveToChessMove(sfMove) {
        if (!sfMove || sfMove.length < 4) return null;
        const from = sfMove.substring(0, 2);
        const to = sfMove.substring(2, 4);
        const promotion = sfMove.length > 4 ? sfMove[4] : undefined;
        return { from, to, promotion };
    }

    // ── Fallback AI (Stockfish yoksa) ──
    function getFallbackMove(game, errorRate) {
        const moves = game.moves({ verbose: true });
        if (moves.length === 0) return null;

        // Hata oranına göre rastgele hamle
        if (Math.random() < errorRate) {
            return moves[Math.floor(Math.random() * moves.length)];
        }

        // Basit değerlendirme: yeme hamlelerini tercih et
        const vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
        moves.sort((a, b) => {
            const aVal = a.captured ? (vals[a.captured] || 0) : 0;
            const bVal = b.captured ? (vals[b.captured] || 0) : 0;
            return bVal - aVal;
        });

        // En iyi 3 hamleden rastgele seç
        const top = moves.slice(0, Math.min(3, moves.length));
        return top[Math.floor(Math.random() * top.length)];
    }

    return {
        START_FEN, PIECES, PIECE_SVGS,
        createGame, gameToBoard,
        getSymbol, getPieceSVG, tasOgesi,
        isWhite, isBlack, isOwnPiece,
        rcToSquare, squareToRC,
        getMovesForSquare, sfMoveToChessMove,
        initStockfish, getStockfishMove, destroyStockfish, isStockfishReady,
        getFallbackMove,
    };
})();
