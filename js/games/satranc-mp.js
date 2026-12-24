/* ============================================
   OYUN: Satranç MP - Online 2 Kişilik
   chess.js entegrasyonu
   Görünüş tek kişilik sürümle ortak (css/satranc.css .st-mp, ChessEngine.tasOgesi). Ağ biçimi (CHESS_MOVE,
   CHESS_UPDATE, GAME_OVER) ve .chess-cell sırası DEĞİŞMEZ: karşıda eski sürüm açık olabilir.
   ============================================ */

/* global OyunGorsel */

const SatrancMP = (() => {
    const id = 'satranc';
    const isMultiplayer = true;
    const SON_BEKLE_MS = 1800;      // sonuç kartından önce tahta bu kadar durur: bitiren hamle görülsün

    let container = null;
    let gameData = null;
    let game = null; // chess.js instance
    let selectedSquare = null;
    let validMoves = [];
    let lastMove = null;
    let myColor = 'w';
    let capturedByMe = [];
    let capturedByOp = [];
    let gameOver = false;
    let tahtaYolu = '';   // tahta resmi inince dolar; inmezse CSS'teki düz renkli kareler kalır

    // Güvenlik (XSS): rakip adı ve hamlesi Firebase'den gelir; hepsi textContent / createTextNode ile yazılır, innerHTML'e girmez

    function init(gameArea, data) {
        container = gameArea;
        gameData = data;
        game = ChessEngine.createGame(data.fen || ChessEngine.START_FEN);
        myColor = data.hostColor === 'white' ? (data.yourRole === 'host' ? 'w' : 'b') : (data.yourRole === 'host' ? 'b' : 'w');
        selectedSquare = null;
        validMoves = [];
        lastMove = null;
        capturedByMe = [];
        capturedByOp = [];
        gameOver = false;

        setupListeners();
        render();
        resimleriAl();
    }

    /** Yeni takım tek kişilikle aynı dosyalardan gelir. */
    function resimleriAl() {
        if (tahtaYolu || !window.OyunGorsel) return;
        const r = new Image();
        r.onload = () => { tahtaYolu = r.src; const b = container && container.querySelector('.chess-board'); if (b) b.style.backgroundImage = `url("${tahtaYolu}")`; };
        r.src = OyunGorsel.yol('satranc', 'tahta');
    }
    const ikon = (ad, sinif) => (window.OyunGorsel ? `<img src="${OyunGorsel.yol('ortak', ad)}" alt="" class="${sinif || ''}" draggable="false">` : '');

    function setupListeners() {
        Multiplayer.on('CHESS_UPDATE', (data) => {
            if (data.fen) game = ChessEngine.createGame(data.fen);
            if (data.lastMove) lastMove = data.lastMove;
            if (data.captured && data.mover !== gameData.yourRole) {
                capturedByOp.push(data.captured);
            }
            selectedSquare = null;
            validMoves = [];
            render();
        });

        Multiplayer.on('GAME_OVER', (data) => {
            gameOver = true;
            showGameOver(data);
        });

        Multiplayer.on('OPPONENT_LEFT', () => {
            if (gameOver) return;      // maç bitti: kazanan hemen çıksa da yenilen kendi sonucunu görür
            gameOver = true;
            sonKarti('ev', 'Rakip ayrıldı', 'Sen kazandın!', 'linear-gradient(135deg, #dfe6e9, #b2bec3)');
        });
    }

    /** Oyun sonu ve "rakip ayrıldı" kartı aynı kalıp; metinler bizim, rakip adı buraya girmez. */
    function sonKarti(resim, baslik, alt, zemin) {
        container.innerHTML = `
            <div class="st-mp-bitis">
                <div class="st-mp-kart" role="status" style="background:${zemin};">
                    ${ikon(resim, 'st-mp-simge')}
                    <h2 class="st-mp-baslik">${baslik}</h2>
                    <p class="st-mp-neden">${alt}</p>
                    <button type="button" class="st-mp-dugme">${TR.mp.backToHub}</button>
                </div>
            </div>`;
        container.querySelector('.st-mp-dugme').onclick = () => {
            Multiplayer.send('LEAVE_LOBBY');
            Multiplayer.offAll();
            App.showHub();
        };
    }

    /** Alınan taşlar ağdan yalnız tür olarak gelir ('p'); rengi alınan tarafınkidir. */
    function renderCapturedMP(kutu, pieces, renk) {
        pieces.filter(p => /^[pnbrqk]$/i.test(p)).forEach(p => {
            kutu.appendChild(ChessEngine.tasOgesi(renk === 'w' ? p.toUpperCase() : p.toLowerCase(), 'chess-captured-piece'));
        });
    }

    function oyuncuSatiri(sinif, ad, renk, alinan) {
        const satir = document.createElement('div');
        satir.className = 'chess-player-info ' + sinif;
        const isim = document.createElement('span');
        isim.className = 'st-mp-ad';
        isim.appendChild(ChessEngine.tasOgesi(renk === 'w' ? 'P' : 'p', 'chess-piece-text'));
        isim.appendChild(document.createTextNode(String(ad == null ? '' : ad)));
        const kutu = document.createElement('span');
        kutu.className = 'chess-captured';
        renderCapturedMP(kutu, alinan, renk === 'w' ? 'b' : 'w');
        satir.append(isim, kutu);
        return satir;
    }

    /** Maç bittiyse nedeni, sürüyorsa ''. Bitiren hamle iki tarafın tahtasında da var: ağdan ayrıca sorulmaz. */
    function bitisNedeni() {
        if (game.in_checkmate()) return 'Şah mat!';
        if (game.in_stalemate()) return 'Pat: oynanacak hamle kalmadı.';
        if (game.insufficient_material()) return 'Mat edecek taş kalmadı.';
        if (game.in_draw()) return '50 hamledir taş alınmadı.';
        return '';
    }

    function render() {
        container.innerHTML = '';
        const kap = document.createElement('div');
        kap.className = 'st-mp';
        const karsiRenk = myColor === 'w' ? 'b' : 'w';
        const isMyTurn = game.turn() === myColor;
        const mat = game.in_checkmate(), bitti = !!bitisNedeni();

        const turnDiv = document.createElement('div');
        turnDiv.className = `chess-mp-turn ${(bitti ? mat && !isMyTurn : isMyTurn) ? 'my-turn' : 'op-turn'}`;
        turnDiv.textContent = bitti ? (mat ? 'Şah mat!' : 'Berabere!')
            : isMyTurn ? (game.in_check() ? 'Şah! Şahını koru.' : 'Senin sıran')
            : `${gameData.opponentName} düşünüyor...`;

        const boardEl = document.createElement('div');
        boardEl.className = 'chess-board';
        if (tahtaYolu) boardEl.style.backgroundImage = `url("${tahtaYolu}")`;
        renderBoard(boardEl);

        kap.append(turnDiv, oyuncuSatiri('opponent', gameData.opponentName, karsiRenk, capturedByOp), boardEl, oyuncuSatiri('player', 'Sen', myColor, capturedByMe));
        container.appendChild(kap);
    }

    function renderBoard(boardEl) {
        const board = ChessEngine.gameToBoard(game);
        const flipped = myColor === 'b';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const br = flipped ? 7 - r : r;
                const bc = flipped ? 7 - c : c;
                const cell = document.createElement('div');
                const isDark = (br + bc) % 2 === 1;
                cell.className = `chess-cell ${isDark ? 'dark' : 'light'}`;

                if (lastMove) {
                    const [fr, fc] = ChessEngine.squareToRC(lastMove.from);
                    const [tr, tc] = ChessEngine.squareToRC(lastMove.to);
                    if ((br === fr && bc === fc) || (br === tr && bc === tc))
                        cell.classList.add('last-move');
                }

                if (game.in_check()) {
                    const king = game.turn() === 'w' ? 'K' : 'k';
                    if (board[br][bc] === king) cell.classList.add('in-check');
                }

                if (selectedSquare && selectedSquare[0] === br && selectedSquare[1] === bc)
                    cell.classList.add('selected');

                if (validMoves.some(m => {
                    const [tr, tc] = ChessEngine.squareToRC(m.to);
                    return tr === br && tc === bc;
                })) {
                    cell.classList.add('valid-move');
                    if (board[br][bc]) cell.classList.add('valid-capture');
                }

                const piece = board[br][bc];
                if (piece) cell.appendChild(ChessEngine.tasOgesi(piece, 'chess-piece'));

                if (c === 0) { const s = document.createElement('span'); s.className = 'chess-coord rank'; s.textContent = 8-br; cell.appendChild(s); }
                if (r === 7) { const s = document.createElement('span'); s.className = 'chess-coord file'; s.textContent = String.fromCharCode(97+bc); cell.appendChild(s); }

                cell.addEventListener('click', () => onCellClick(br, bc));
                boardEl.appendChild(cell);
            }
        }
    }

    function onCellClick(r, c) {
        if (gameOver || game.turn() !== myColor) return;

        const sq = ChessEngine.rcToSquare(r, c);
        const targetMove = validMoves.find(m => m.to === sq);
        if (targetMove) {
            executeMove(targetMove);
            return;
        }

        const board = ChessEngine.gameToBoard(game);
        const piece = board[r][c];
        if (piece && ChessEngine.isOwnPiece(piece, myColor)) {
            selectedSquare = [r, c];
            validMoves = ChessEngine.getMovesForSquare(game, r, c);
            AudioManager.play('tap');
            render();
            return;
        }

        selectedSquare = null;
        validMoves = [];
        render();
    }

    function executeMove(moveObj) {
        const moveData = { from: moveObj.from, to: moveObj.to };
        if (moveObj.flags && moveObj.flags.includes('p')) {
            moveData.promotion = 'q';
        }

        const result = game.move(moveData);
        if (!result) return;

        if (result.captured) capturedByMe.push(result.captured);

        lastMove = { from: result.from, to: result.to };
        selectedSquare = null;
        validMoves = [];

        AudioManager.play(result.captured ? 'success' : 'tap');

        Multiplayer.send('CHESS_MOVE', {
            from: [8 - parseInt(result.from[1]), result.from.charCodeAt(0) - 97],
            to: [8 - parseInt(result.to[1]), result.to.charCodeAt(0) - 97],
            promotion: result.promotion || null,
            captured: result.captured || null
        });

        render();
    }

    function showGameOver(data) {
        const isWinner = data.winner === gameData.yourRole;
        const isDraw = data.winner === 'draw';
        const zemin = isWinner ? 'linear-gradient(135deg, #bdf3d0, #8fe3c4)'
            : isDraw ? 'linear-gradient(135deg, #e3dcf6, #f6dcec)'
            : 'linear-gradient(135deg, #ffe6c9, #ffd2b8)';
        const title = isWinner ? 'Tebrikler!' : isDraw ? 'Berabere!' : 'İyi oyundu!';
        const reason = bitisNedeni() || (data.winReason === 'checkmate' ? 'Şah mat!' : '');

        if (isWinner) { AudioManager.play('complete'); Particles.celebrate(); }

        setTimeout(() => {
            if (container && gameOver) sonKarti(isWinner ? 'kupa' : 'yildiz', title, reason, zemin);
        }, SON_BEKLE_MS);
    }

    function destroy() {
        Multiplayer.offAll();
        if (container) container.innerHTML = '';
        gameOver = false;
    }

    return { id, isMultiplayer, init, destroy };
})();
