/* ============================================
   OYUN: Zıpla Topla — sincap kardeşler Zıp ile Top'un 2B platform macerası
   Canvas tabanlı, kamera takipli, 3 tema × 4 seviye = 12 bölüm
   - Coyote time + jump buffer + değişken zıplama
   - AABB swept collision (yan çarpışma dahil)
   - Hareketli platform taşıma
   - Pıtpıt: gezen jöle top (üstüne basınca uyur, yandan değince can gider)
   - Görseller Blender'da modellendi: tools/blender/zipla-topla, tablo zipla-topla-gorsel.js
   - 3 can — bitince game over
   ============================================ */

// Bu dosyayı eski sürümden kalmış bir sekme istediyse çizim tablosu onun listesinde yoktur: sayfa bir kez yenilenir, oyun yeniden açılır
// (22 Ara 2026'dan sonra açılan sekmelerde bunu js/loader.js → tazele() yapar).
try {
    if (!window.ZIPLA_TOPLA_GORSEL && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'zipla-topla');
        location.replace(location.pathname + '?oyun=zipla-topla');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

const ZiplaTopla = (() => {
    const id = 'zipla-topla';

    // ---- Sabitler ----
    const GAME_W = 800, GAME_H = 360;
    const FPS = 60, STEP = 1 / FPS;

    const PLAYER_W = 26, PLAYER_H = 36;
    const COIN_R = 9;

    // Fizik (piksel / saniye)
    const GRAVITY = 1700;
    const MAX_VY_FALL = 720;
    const MAX_VY_JUMP = -680;
    const JUMP_VELOCITY = 640;
    const JUMP_CUT = 0.5;
    const MAX_VX = 280;
    const ACCEL_GROUND = 1800;
    const ACCEL_AIR = 1000;
    const FRIC_GROUND = 2200;
    const FRIC_AIR = 400;
    const COYOTE_TIME = 0.15;
    const JUMP_BUFFER = 0.16;

    const ENEMY_SPEED = 60;
    const ENEMY_W = 28, ENEMY_H = 26;

    const MAX_LIVES = 3;      // tek kişilik can havuzu
    const COOP_LIVES = 5;     // iki kişilik ortak can havuzu (iki oyuncu daha sık ölür)
    const EDGE_MARGIN = 6;    // co-op: oyuncuların görünür ekran kenarına yumuşak yapışma payı

    // Oyuncu kontrolleri — P1: ok tuşları + ↑/Boşluk, P2: A/D + W
    const CONTROLS = {
        p1: { left: 'ArrowLeft', right: 'ArrowRight', jump: ['ArrowUp', ' '] },
        p2: { left: 'a', right: 'd', jump: ['w'] },
    };

    // Oyuncular — P1 Zıp (turuncu sincap, turkuaz atkı), P2 Top (mavi sincap, sarı atkı)
    const PALETTES = {
        zip: { ad: 'Zıp', renkAdi: 'turuncu', renk: '#e8691c', label: '1' },
        top: { ad: 'Top', renkAdi: 'mavi', renk: '#4c66a8', label: '2' },
    };

    // Temalar — gorsel: resim dosyalarının adı; yedek: resim inmezse kullanılan düz renkler [üst, gövde]
    const THEMES = {
        meadow: {
            name: 'Çayır', gorsel: 'cayir', bulut: true,
            gok: ['#6fc3f5', '#dff5ff'], yazi: '#2c5f7c', vurgu: '#6fce45',
            cukur: ['rgba(24, 84, 112, 0)', 'rgba(24, 84, 112, 0.85)'], su: ['#3aa4e2', '#c9f1ff'],
            yedek: ['#6fce45', '#a86a3c'],
        },
        cave: {
            name: 'Yeraltı', gorsel: 'magara', bulut: false,
            gok: ['#1b1440', '#3a2a78'], yazi: '#d9d2ff', vurgu: '#3fdcc4',
            cukur: ['rgba(12, 8, 34, 0)', 'rgba(12, 8, 34, 0.95)'], su: ['#1e7096', '#7df3ff'],
            yedek: ['#3fdcc4', '#8472bd'],
        },
        sky: {
            name: 'Gökyüzü', gorsel: 'gokyuzu', bulut: true,
            gok: ['#7fa9f2', '#ffd9d0'], yazi: '#5b4a86', vurgu: '#ffb52e',
            cukur: ['rgba(110, 66, 150, 0)', 'rgba(110, 66, 150, 0.55)'], su: null,
            yedek: ['#ffb52e', '#ffffff'],
        },
    };

    // ---- Seviye tanımları ----
    // Platform: {x,y,w,h}
    // MovingPlatform: {x,y,w,h,minX,maxX,speed} veya {minY,maxY,vertical:true}
    // Coin: {x,y}
    // Spike: {x,y,w}   — y platformun üst kenarıdır; diken yukarı doğru çıkar
    // Enemy: {x,y,minX,maxX} (Pıtpıt)
    // Door: {x,y}
    // Start: {x,y}
    const LEVELS = window.ZIPLA_TOPLA_LEVELS || [];

    const levels = LEVELS.map(() => ({}));

    // ---- Durum ----
    let container, callbacks, canvas, ctx;
    let players, coinList, spikeList, platformList, movingPlatforms, door, enemyList, lvl, theme;
    let collectedCoins, totalCoins, animFrameId, gameOver, levelWon, gameOverShown;
    let keys, keysPrev, currentLevelIdx, lastTime, accum;
    let cameraX, levelWidth, groundY, groundHoles;
    let lives, deathFlash;
    let mode = 'solo', maxLives = MAX_LIVES;   // 'solo' | 'coop' | 'online' — sayfa oturumu boyunca korunur
    let winTimer = null;                       // "bölüm kazanıldı" 700ms zamanlayıcısı (iptal edilebilir olmalı)
    // --- Online co-op durumu (host-otoriteli, Firebase RTDB) ---
    let netRole = null;                        // 'host' | 'guest'
    let roomRef = null;                        // firebase ref: lobbies/<id>/zt
    let net = null;                            // { lobbyId, opponentName }
    let latestGuestInput = { left: false, right: false, jump: false };
    let lastSentInput = null;                  // guest: son gönderilen girdi (kenar-tetik kıyası)
    let latestHostState = null;
    let snapBuf = [];                          // guest: [{rx, s}] anlık-görüntü tamponu (rx = yerel alınma zamanı)
    let clockOff = Infinity;                   // guest: min(rx - hostZamanı) — MONOTON (yalnız düşer; pencere-min'i periyodik ileri sıçratır)
    let lastBroadcastAt = 0, lastInputAt = 0;
    let onlineStatus = 'play';                 // 'play' | 'over' | 'victory'
    let opponentLeft = false, oppSeen = false, oppGoneTimer = null;
    let netListeners = [];                     // [{ref, cb}] — destroy'da tam olarak kaldırmak için
    let bgTicker = null;                       // online: gizli-sekme döngü sürücüsü (Worker timer)
    let winAdvanceTimer = null;                // online: kazanınca sonraki bölüme geçiş zamanlayıcısı
    let levelBanner;
    let zeminler = [];                         // çukurların arasında kalan zemin parçaları
    let levelStartedAt = 0;
    let canvasFit = null;                      // MobileUtils.attachResponsiveCanvas dönüşü (kaldırılmalı)
    const azHareket = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // ---- Init / Destroy ----
    function init(gameArea, level, cbs) {
        if (mode === 'online') mode = 'solo';   // önceki online oturumdan miras kalmasın (GameEngine yolu hiç online değildir)
        container = gameArea;
        callbacks = cbs;
        currentLevelIdx = level - 1;
        maxLives = (mode === 'coop') ? COOP_LIVES : MAX_LIVES;
        lives = maxLives;
        GameEngine.setTotal(LEVELS[currentLevelIdx].coins.length);
        startLevel();
    }

    // Seviye geometrisini + oyuncuları kur (DOM/döngü YOK). Hem startLevel hem
    // de online guest'in seviye-geçişinde (applyHostState) yeniden kurmak için kullanılır.
    function setupLevelData() {
        lvl = LEVELS[currentLevelIdx];
        theme = THEMES[lvl.theme];
        levelWidth = lvl.width;
        groundY = lvl.ground.y;
        groundHoles = lvl.ground.holes || [];

        players = [makePlayer('zip', CONTROLS.p1, lvl.start.x)];
        if (mode === 'coop' || mode === 'online') {
            players.push(makePlayer('top', CONTROLS.p2, lvl.start.x + 40));
        }
        if (mode === 'online' && netRole === 'host') {
            players[0].localOnline = true;          // Zıp = host yerel girişi
            if (players[1]) players[1].netInput = latestGuestInput;  // Top = guest girişi (canlı obje)
        }

        coinList = lvl.coins.map(c => ({ x: c.x, y: c.y, collected: false, bob: Math.random() * Math.PI * 2 }));
        spikeList = lvl.spikes.map(s => ({ ...s }));
        platformList = lvl.platforms.map(p => ({ ...p }));
        movingPlatforms = lvl.movingPlatforms.map(p => ({
            ...p, prevX: p.x, prevY: p.y, phase: Math.random() * Math.PI * 2,
        }));
        enemyList = (lvl.enemies || []).map(e => ({
            x: e.x, y: e.y, minX: e.minX, maxX: e.maxX,
            w: ENEMY_W, h: ENEMY_H, dir: -1,
            dead: false, squashTimer: 0,
        }));
        door = { ...lvl.door, taban: kapiTabani(lvl.door) };
        zeminler = zeminParcalari();
        parcaciklar = [];
        collectedCoins = 0; totalCoins = lvl.coins.length;
    }

    // Ağaç ev, kapı noktasının altındaki ilk yüzeyde durur (platform ya da zemin)
    function kapiTabani(k) {
        const cx = k.x + 18;
        const ustler = platformList.filter(p => cx > p.x + 8 && cx < p.x + p.w - 8).map(p => p.y);
        if (!groundHoles.some(h => cx > h.x && cx < h.x + h.w)) ustler.push(groundY);
        const alt = ustler.filter(y => y >= k.y + 20);
        return alt.length ? Math.min(...alt) : k.y + 52;
    }

    function startLevel() {
        if (animFrameId) cancelAnimationFrame(animFrameId);
        if (winTimer) { clearTimeout(winTimer); winTimer = null; }
        if (winAdvanceTimer) { clearTimeout(winAdvanceTimer); winAdvanceTimer = null; }
        gameOver = false; levelWon = false; gameOverShown = false; onlineStatus = 'play';
        keys = {}; keysPrev = {};
        lastTime = performance.now(); accum = 0;
        lastBroadcastAt = 0; lastInputAt = 0;   // online: yeni bölüm/retry durumu ilk karede hemen yayılsın
        cameraX = 0;
        deathFlash = 0;

        setupLevelData();
        gorselleriHazirla();
        levelStartedAt = performance.now();

        levelBanner = { show: true, timer: 2.2 };

        buildDOM();
        // Dinleyicileri çift-eklemeye karşı idempotent tut (mod değişimi/retry startLevel'i doğrudan çağırır)
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        document.removeEventListener('visibilitychange', onVisChange);
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('keyup', onKeyUp);
        document.addEventListener('visibilitychange', onVisChange);
        gameLoop();
    }

    function makePlayer(type, controls, startX) {
        return {
            x: startX, y: lvl.start.y - PLAYER_H, dx: 0, dy: 0,
            w: PLAYER_W, h: PLAYER_H, dir: 1,
            onGround: false, jumpHeld: false, invuln: 0,
            coyote: 0, jumpBuf: 0, ridingPlatform: null,
            type, controls, palette: PALETTES[type],
        };
    }

    // Mod değiştir (HUD geçişi) — mevcut bölümü yeni modda yeniden başlatır
    function setMode(m) {
        if (m === mode || levelWon || gameOver) return;  // kazanma/game-over penceresinde geçişi engelle
        mode = m;
        maxLives = (mode === 'coop') ? COOP_LIVES : MAX_LIVES;
        lives = maxLives;
        startLevel();
    }

    function destroy() {
        stopBgTicker();
        if (canvasFit) { canvasFit.disconnect(); canvasFit = null; }
        for (const k of Object.keys(hazirlar)) delete hazirlar[k];      // ekran boyuna hazırlanan büyük resimler belleği bıraksın
        if (animFrameId) cancelAnimationFrame(animFrameId);
        if (winTimer) { clearTimeout(winTimer); winTimer = null; }
        if (winAdvanceTimer) { clearTimeout(winAdvanceTimer); winAdvanceTimer = null; }
        if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
        // Online: kayıtlı RTDB dinleyicilerini TAM ve hedefli kaldır (alt-yollar + .info/connected
        // kendi callback'iyle — başka sistemlerin dinleyicilerine dokunmadan) + presence'ı sil
        netListeners.forEach(l => { try { l.ref.off('value', l.cb); } catch (e) {} });
        netListeners = [];
        if (roomRef) {
            try { roomRef.child('presence/' + netRole).remove(); } catch (e) {}
            roomRef = null;
        }
        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('keyup', onKeyUp);
        document.removeEventListener('visibilitychange', onVisChange);
        keys = {};
        if (container) while (container.firstChild) container.removeChild(container.firstChild);
    }

    // ---- DOM ----
    function buildDOM() {
        while (container.firstChild) container.removeChild(container.firstChild);

        const wrap = document.createElement('div');
        wrap.className = 'zt-wrap';

        const frame = document.createElement('div');
        frame.className = 'zt-frame';

        canvas = document.createElement('canvas');
        canvas.className = 'zt-canvas';
        ctx = canvas.getContext('2d');
        canvas.style.touchAction = 'none';
        frame.appendChild(canvas);

        const hud = document.createElement('div');
        hud.className = 'zt-hud';
        hud.innerHTML =
            '<div class="zt-hud-box zt-hud-lives" id="zt-lives"></div>' +
            '<div class="zt-hud-box zt-hud-coins"><img class="zt-hud-ikon" src="' + gorselYolu('palamut') + '" alt="Palamut"><span id="zt-coins">0/' + totalCoins + '</span></div>' +
            '<div class="zt-hud-box zt-hud-level"><span class="zt-hud-label">Seviye</span><span>' + (currentLevelIdx + 1) + '/12</span></div>';
        frame.appendChild(hud);

        // Mod geçişi (1 KİŞİ / 2 KİŞİ) — güvenli DOM ile, yalnızca klavyeli (dokunmatik olmayan) cihazlarda.
        // 2 kişilik mod klavye gerektirir; mobilde tek kişilik kalır.
        const isTouch = (typeof MobileUtils !== 'undefined' && MobileUtils.isTouchDevice && MobileUtils.isTouchDevice());
        if (!isTouch && mode !== 'online') {
            const modeBox = document.createElement('div');
            modeBox.className = 'zt-hud-box zt-mode-toggle';
            [['solo', '1 KİŞİ'], ['coop', '2 KİŞİ']].forEach(([m, txt]) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'zt-mode-btn' + (mode === m ? ' active' : '');
                b.dataset.mode = m;
                b.textContent = txt;
                modeBox.appendChild(b);
            });
            modeBox.addEventListener('click', (e) => {
                const btn = e.target.closest('.zt-mode-btn');
                if (btn) setMode(btn.dataset.mode);
            });
            hud.insertBefore(modeBox, hud.firstChild);
        }

        wrap.appendChild(frame);

        const controls = document.createElement('div');
        controls.className = 'zt-controls';
        const makeBtn = (cls, ad) => {
            const b = document.createElement('button');
            b.className = 'zt-btn ' + cls;
            b.setAttribute('aria-label', ad);
            const im = document.createElement('img');
            im.src = gorselYolu('ok'); im.alt = ''; im.draggable = false;
            b.appendChild(im);
            b.setAttribute('type', 'button');
            return b;
        };
        const btnL = makeBtn('zt-btn-left', 'Sola git');
        const btnR = makeBtn('zt-btn-right', 'Sağa git');
        const btnJ = makeBtn('zt-btn-jump', 'Zıpla');

        const bind = (btn, key) => {
            if (typeof MobileUtils !== 'undefined' && MobileUtils.bindHoldButton) {
                MobileUtils.bindHoldButton(btn, () => { keys[key] = true; }, () => { keys[key] = false; });
            } else {
                btn.addEventListener('touchstart', e => { e.preventDefault(); keys[key] = true; });
                btn.addEventListener('touchend', e => { e.preventDefault(); keys[key] = false; });
                btn.addEventListener('touchcancel', () => { keys[key] = false; });
                btn.addEventListener('mousedown', () => { keys[key] = true; });
                btn.addEventListener('mouseup', () => { keys[key] = false; });
                btn.addEventListener('mouseleave', () => { keys[key] = false; });
            }
        };
        bind(btnL, 'ArrowLeft'); bind(btnR, 'ArrowRight'); bind(btnJ, ' ');

        const leftSide = document.createElement('div');
        leftSide.className = 'zt-ctrl-side zt-ctrl-left';
        leftSide.appendChild(btnL); leftSide.appendChild(btnR);

        const rightSide = document.createElement('div');
        rightSide.className = 'zt-ctrl-side zt-ctrl-right';
        rightSide.appendChild(btnJ);

        controls.appendChild(leftSide);
        controls.appendChild(rightSide);
        wrap.appendChild(controls);

        container.appendChild(wrap);
        // Tuval ekranda göründüğü boyda çizilir (tam ekranda da net); 3 kattan büyüğü yalnız yük olur
        if (canvasFit) canvasFit.disconnect();
        try { canvasFit = MobileUtils.attachResponsiveCanvas(canvas, ctx, GAME_W, GAME_H, cozunurlukAyari); }
        catch (e) { canvasFit = null; canvas.width = GAME_W; canvas.height = GAME_H; }

        maybeShowOrientationHint(wrap);

        updateHUD();
    }

    function maybeShowOrientationHint(wrap) {
        const isTouch = (typeof MobileUtils !== 'undefined' && MobileUtils.isTouchDevice());
        if (!isTouch) return;
        let dismissed = false;
        try { dismissed = localStorage.getItem('zt-rotate-hint-dismissed') === '1'; } catch (e) {}
        if (dismissed) return;
        const isPortrait = window.matchMedia && window.matchMedia('(orientation: portrait)').matches;
        if (!isPortrait) return;

        const overlay = document.createElement('div');
        overlay.className = 'zt-rotate-hint';
        overlay.innerHTML =
            '<div class="zt-rotate-card">' +
                '<img class="zt-rotate-icon" src="' + gorselYolu('telefon') + '" alt="">' +
                '<div class="zt-rotate-title">Daha iyi deneyim için</div>' +
                '<div class="zt-rotate-text">Telefonunu yan çevir — geniş ekranda oynamak çok daha eğlenceli!</div>' +
                '<button class="zt-rotate-btn" id="zt-rotate-dismiss" type="button">Yine de oyna</button>' +
            '</div>';
        wrap.appendChild(overlay);
        overlay.querySelector('#zt-rotate-dismiss').addEventListener('click', () => {
            try { localStorage.setItem('zt-rotate-hint-dismissed', '1'); } catch (e) {}
            overlay.remove();
        });
    }

    function updateHUD() {
        const coinEl = document.getElementById('zt-coins');
        if (coinEl) coinEl.textContent = collectedCoins + '/' + totalCoins;
        const livesEl = document.getElementById('zt-lives');
        if (livesEl) {
            const durum = lives + '/' + maxLives;
            if (livesEl.dataset.can === durum) return;      // online konuk bunu her karede çağırır
            livesEl.dataset.can = durum;
            let html = '';
            for (let i = 0; i < maxLives; i++) {
                html += '<img class="zt-heart ' + (i < lives ? 'on' : 'off') + '" src="' + gorselYolu('kalp') + '" alt="">';
            }
            livesEl.innerHTML = html;
            livesEl.setAttribute('role', 'img');
            livesEl.setAttribute('aria-label', 'Can: ' + durum);
        }
    }

    // ---- Input ----
    // P1: ok tuşları + ↑/Boşluk · P2: A/D + W
    // Bir tuşu mantıksal token'a çevir. ÖNCE fiziksel tuş kodu (e.code: KeyA/KeyD/KeyW/Arrow*/Space)
    // — klavye DÜZENİNDEN bağımsız, böylece WASD Türkçe-F dahil her düzende çalışır — sonra e.key karakteri.
    function keyToken(e) {
        const code = e.code;
        if (code === 'ArrowLeft' || e.key === 'ArrowLeft') return 'ArrowLeft';
        if (code === 'ArrowRight' || e.key === 'ArrowRight') return 'ArrowRight';
        if (code === 'ArrowUp' || e.key === 'ArrowUp') return 'ArrowUp';
        if (code === 'Space' || e.key === ' ') return ' ';
        if (code === 'KeyA') return 'a';
        if (code === 'KeyD') return 'd';
        if (code === 'KeyW') return 'w';
        const k = (e.key && e.key.length === 1) ? e.key.toLowerCase() : e.key;
        if (k === 'a' || k === 'd' || k === 'w') return k;
        return null;
    }
    function onKeyDown(e) {
        const tok = keyToken(e);
        if (!tok) return;
        if (tok === 'ArrowLeft' || tok === 'ArrowRight' || tok === 'ArrowUp' || tok === ' ') e.preventDefault();
        keys[tok] = true;
    }
    function onKeyUp(e) {
        const tok = keyToken(e);
        if (tok) keys[tok] = false;
    }

    // ---- Loop ----
    // Tek simülasyon/ağ adımı. Görünür sekmede rAF (gameLoop), GİZLİ sekmede Worker
    // zamanlayıcısı (bgTicker) çağırır — tarayıcı gizli sekmede rAF'ı tamamen durdurur,
    // bu yüzden online host/guest döngüsü rAF'a bağlı kalamaz.
    function stepGame() {
        const now = performance.now();
        accum += Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;
        if (gorselBekleniyor(now)) accum = 0;      // resimler inerken oyun başlamaz

        if (mode === 'online' && netRole === 'guest') {
            // Guest: yerel simülasyon yok — gelen host durumunu uygula, kendi girdisini gönder
            applyHostState();
            sendGuestInput(now);
            accum = 0;
            if (levelBanner && levelBanner.show) {
                levelBanner.timer -= 1 / FPS;
                if (levelBanner.timer <= 0) levelBanner.show = false;
            }
        } else {
            while (accum >= STEP) {
                accum -= STEP;
                if (!levelWon && !gameOver && onlineStatus === 'play') fixedUpdate(STEP);
                if (levelBanner && levelBanner.show) {
                    levelBanner.timer -= STEP;
                    if (levelBanner.timer <= 0) levelBanner.show = false;
                }
            }
            if (mode === 'online' && netRole === 'host') broadcastHostState(now);
        }
        if (!document.hidden) draw();   // gizli sekmede çizim israf — simülasyon/ağ yeter
    }

    function gameLoop() {
        // Online'da game-over altında bile döngü sürmeli (retry/durum senkronu için)
        if (gameOver && gameOverShown && mode !== 'online') return;
        stepGame();
        animFrameId = requestAnimationFrame(gameLoop);
    }

    // Online arka-plan sürücüsü: Worker setInterval'i gizli sekmede KISILMAZ (ana-iş
    // parçacığı timer'larının aksine) — host fiziği/yayını ve guest girdi-gönderimi
    // sekme arka plandayken de tam hızda sürer (aynı bilgisayarda iki sekme senaryosu dahil).
    function startBgTicker() {
        if (bgTicker) return;
        try {
            const url = URL.createObjectURL(new Blob(
                ['setInterval(function(){postMessage(1)},33)'],
                { type: 'application/javascript' }
            ));
            const w = new Worker(url);
            URL.revokeObjectURL(url);
            // Koşulsuz adım: accumulator sayesinde rAF ile çakışma zararsız (fizik süresi
            // gerçek zamana bağlı), gizliyken ise tek sürücü budur.
            w.onmessage = () => { if (mode === 'online') stepGame(); };
            bgTicker = { stop: () => w.terminate() };
        } catch (e) {
            // Worker yoksa ana-iş parçacığı interval'i (gizlide ~1Hz'e kısılır ama donmaz)
            const id = setInterval(() => { if (mode === 'online') stepGame(); }, 250);
            bgTicker = { stop: () => clearInterval(id) };
        }
    }
    function stopBgTicker() { if (bgTicker) { bgTicker.stop(); bgTicker = null; } }

    // Sekme gizlenince basılı tuşları bırak — keyup başka sekmeye gittiğinde
    // karakterin sonsuza dek koşması (takılı tuş) önlenir.
    function onVisChange() { if (document.hidden) keys = {}; }

    // ---- Fizik ----
    function fixedUpdate(dt) {
        // Hareketli platformları güncelle (önceki pos kaydet) — kareye bir kez
        for (const mp of movingPlatforms) {
            mp.prevX = mp.x; mp.prevY = mp.y;
            mp.phase += mp.speed * dt;
            if (mp.vertical) {
                mp.y = mp.minY + (Math.sin(mp.phase) * 0.5 + 0.5) * (mp.maxY - mp.minY);
            } else {
                mp.x = mp.minX + (Math.sin(mp.phase) * 0.5 + 0.5) * (mp.maxX - mp.minX);
            }
        }

        // Her oyuncuyu güncelle (ölüm game-over'a yol açarsa erken çık)
        for (const p of players) {
            updatePlayer(p, dt);
            if (gameOver) return;
        }

        // Düşmanlar — kareye bir kez hareket, tüm oyunculara karşı kontrol
        for (const e of enemyList) {
            if (e.dead) {
                e.squashTimer -= dt;
                continue;
            }
            e.x += e.dir * ENEMY_SPEED * dt;
            if (e.x <= e.minX) { e.x = e.minX; e.dir = 1; }
            if (e.x + e.w >= e.maxX) { e.x = e.maxX - e.w; e.dir = -1; }

            for (const p of players) {
                if (!aabb(p, e)) continue;
                // Üstten basma — iki oyuncu da aynı karede basabilir; her ikisi de seker
                if (p.dy > 0 && (p.y + p.h - e.y) < 18) {
                    p.dy = -JUMP_VELOCITY * 0.6;
                    if (!e.dead) {
                        e.dead = true;
                        e.squashTimer = 0.35;
                        try { AudioManager.play('success'); } catch (err) {}
                    }
                } else if (!e.dead && p.invuln <= 0) {
                    // Yalnızca UYANIK Pıtpıt can götürür (uyuyana yandan değmek zararsız)
                    playerDie(p);
                    break;
                }
            }
            if (gameOver) return;
        }

        // Para toplama — herhangi bir oyuncu toplayabilir (ortak sayaç)
        for (const coin of coinList) {
            if (coin.collected) continue;
            coin.bob += dt * 4;
            const cy = coin.y + Math.sin(coin.bob) * 3;
            for (const p of players) {
                const cdx = (p.x + p.w / 2) - coin.x;
                const cdy = (p.y + p.h / 2) - cy;
                if (cdx * cdx + cdy * cdy < (COIN_R + 16) * (COIN_R + 16)) {
                    coin.collected = true;
                    collectedCoins++;
                    // Ses: motor callbacks varsa onCorrect zaten çalar (çift ses olmasın); online'da modül çalar
                    if (callbacks) callbacks.onCorrect();
                    else { try { AudioManager.play('success'); } catch (e) {} }
                    updateHUD();
                    break;
                }
            }
        }

        // Diken — ölümsüzken zarar yok
        for (const s of spikeList) {
            for (const p of players) {
                if (p.invuln > 0) continue;
                if (p.x + p.w > s.x + 4 && p.x < s.x + s.w - 4 &&
                    p.y + p.h > s.y - 14 && p.y + p.h < s.y + 18) {
                    playerDie(p);
                    break;
                }
            }
            if (gameOver) return;
        }

        // Kapı — herhangi bir oyuncu ulaşınca bölüm biter (co-op: birlikte kazanılır)
        for (const p of players) {
            if (p.x + p.w > door.x + 4 && p.x < door.x + 36 &&
                p.y + p.h > door.y + 8 && p.y < Math.max(door.y + 48, door.taban - 4)) {
                if (!levelWon) {
                    levelWon = true;
                    // Kutlama: solo/coop'ta motor onComplete ile çalar+konfeti atar (eskiden iki "ta-da", iki konfeti)
                    if (mode === 'online') {
                        try { AudioManager.play('complete'); } catch (e) {}
                        try { Particles.celebrate(); } catch (e) {}
                    }
                    if (mode === 'online') {
                        handleOnlineWin();   // host: kısa kutlama sonra sonraki bölüme geç / zafer
                    } else {
                        const pct = totalCoins > 0 ? collectedCoins / totalCoins : 1;
                        const stars = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : 1;
                        winTimer = setTimeout(() => { winTimer = null; callbacks.onComplete(stars); }, 700);
                    }
                }
                break;
            }
        }

        updateCamera();
    }

    // Bir oyuncunun girdisini oku: net (host'taki Top = guest girdisi),
    // online-yerel (host'taki Zıp), ya da klavye (solo/coop kendi kontrol seti).
    function readInput(p) {
        if (p.netInput) return p.netInput;
        if (p.localOnline) return readBroadLocalInput();
        const c = p.controls;
        return { left: !!keys[c.left], right: !!keys[c.right], jump: c.jump.some(k => keys[k]) };
    }
    function readBroadLocalInput() {
        // Online yerel oyuncu: ok tuşları + WASD + boşluk hepsini kabul eder
        return {
            left: !!(keys['ArrowLeft'] || keys['a']),
            right: !!(keys['ArrowRight'] || keys['d']),
            jump: !!(keys['ArrowUp'] || keys[' '] || keys['w']),
        };
    }

    function updatePlayer(p, dt) {
        const inp = readInput(p);

        // Jump buffer: zıplama tuşuna yeni basıldı mı?
        const jumpPressed = !!inp.jump;
        const jumpPressedNow = jumpPressed && !p.jumpHeld;
        p.jumpHeld = jumpPressed;
        if (jumpPressedNow) p.jumpBuf = JUMP_BUFFER;
        else p.jumpBuf = Math.max(0, p.jumpBuf - dt);

        // Yatay giriş
        let ax = 0;
        const accel = p.onGround ? ACCEL_GROUND : ACCEL_AIR;
        const fric = p.onGround ? FRIC_GROUND : FRIC_AIR;
        if (inp.left) { ax = -accel; p.dir = -1; }
        else if (inp.right) { ax = accel; p.dir = 1; }
        else {
            // Sürtünme
            if (p.dx > 0) { p.dx = Math.max(0, p.dx - fric * dt); }
            else if (p.dx < 0) { p.dx = Math.min(0, p.dx + fric * dt); }
        }
        p.dx += ax * dt;
        p.dx = Math.max(-MAX_VX, Math.min(MAX_VX, p.dx));

        // Zıplama (buffer + coyote)
        if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
            p.dy = -JUMP_VELOCITY;
            p.onGround = false;
            p.coyote = 0;
            p.jumpBuf = 0;
            try { AudioManager.play('pop'); } catch (e) {}
        }

        // Değişken zıplama: yukarı çıkarken tuş bırakılırsa kes
        if (!jumpPressed && p.dy < 0) p.dy *= JUMP_CUT;

        // Yerçekimi
        p.dy += GRAVITY * dt;
        p.dy = Math.max(MAX_VY_JUMP, Math.min(MAX_VY_FALL, p.dy));

        // Hareket ve çarpışma (X sonra Y)
        const wasOnGround = p.onGround;
        p.onGround = false;

        p.x += p.dx * dt;
        resolveCollisionsX(p);

        p.y += p.dy * dt;
        resolveCollisionsY(p, dt);

        // Hareketli platform üstündeyse taşı
        if (p.ridingPlatform) {
            p.x += p.ridingPlatform.x - p.ridingPlatform.prevX;
            p.y += p.ridingPlatform.y - p.ridingPlatform.prevY;
            if (p.y + p.h > groundY && !isOverHole(p.x, p.w)) {
                p.y = groundY - p.h;
                p.dy = 0;
                p.onGround = true;
            }
        }
        p.ridingPlatform = null;

        // Coyote time
        if (wasOnGround && !p.onGround) p.coyote = COYOTE_TIME;
        else p.coyote = Math.max(0, p.coyote - dt);

        // Seviye sınırları (X)
        if (p.x < 0) { p.x = 0; p.dx = 0; }
        if (p.x > levelWidth - p.w) { p.x = levelWidth - p.w; p.dx = 0; }

        // Düşme ölümü
        if (p.y > GAME_H + 50) { playerDie(p); return; }

        // Ölümsüzlük sayacı
        if (p.invuln > 0) p.invuln -= dt;
    }

    function updateCamera() {
        let targetCam;
        if ((mode === 'coop' || mode === 'online') && players.length > 1) {
            // İki oyuncunun orta noktasını takip et
            let sum = 0;
            for (const p of players) sum += p.x + p.w / 2;
            targetCam = sum / players.length - GAME_W / 2;
        } else {
            const p = players[0];
            targetCam = p.x + p.w / 2 - GAME_W / 2;
        }
        cameraX = Math.max(0, Math.min(levelWidth - GAME_W, targetCam));

        // Co-op: oyuncuları görünür ekranda tut — ekran kenarı yumuşak duvar gibi davranır,
        // böylece kimse ekran dışına kaçamaz.
        if ((mode === 'coop' || mode === 'online') && players.length > 1) {
            for (const p of players) {
                const minX = cameraX + EDGE_MARGIN;
                const maxX = cameraX + GAME_W - p.w - EDGE_MARGIN;
                if (p.x < minX) { p.x = minX; if (p.dx < 0) p.dx = 0; }
                if (p.x > maxX) { p.x = maxX; if (p.dx > 0) p.dx = 0; }
            }
        }
    }

    function isOverHole(x, w) {
        for (const h of groundHoles) {
            if (x + w > h.x + 4 && x < h.x + h.w - 4) return true;
        }
        return false;
    }

    function resolveCollisionsX(p) {
        const all = [...platformList, ...movingPlatforms];
        for (const pl of all) {
            if (aabb(p, pl)) {
                if (p.dx > 0) {
                    p.x = pl.x - p.w - 0.01;
                } else if (p.dx < 0) {
                    p.x = pl.x + pl.w + 0.01;
                }
                p.dx = 0;
            }
        }
    }

    function resolveCollisionsY(p, dt) {
        const all = [...platformList, ...movingPlatforms];
        for (const pl of all) {
            if (aabb(p, pl)) {
                if (p.dy > 0) {
                    // Yere iniş
                    p.y = pl.y - p.h - 0.01;
                    p.dy = 0;
                    p.onGround = true;
                    if (pl.minX !== undefined || pl.minY !== undefined) {
                        p.ridingPlatform = pl;
                    }
                } else if (p.dy < 0) {
                    // Tavana çarpma
                    p.y = pl.y + pl.h + 0.01;
                    p.dy = 0;
                }
            }
        }
        // Zemin (boşluklar hariç)
        if (p.y + p.h > groundY && p.dy >= 0) {
            if (!isOverHole(p.x, p.w)) {
                p.y = groundY - p.h;
                p.dy = 0;
                p.onGround = true;
            }
        }
    }

    function aabb(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x &&
               a.y < b.y + b.h && a.y + a.h > b.y;
    }

    // ---- Ölüm / Game Over ----
    function playerDie(p) {
        if (callbacks && callbacks.onWrong) callbacks.onWrong();   // motor 'error' sesini çalar
        else { try { AudioManager.play('error'); } catch (e) {} }
        lives--;               // ortak can havuzu
        updateHUD();
        deathFlash = 0.3;
        if (lives <= 0) {
            if (mode === 'online') { onlineStatus = 'over'; showOnlineGameOver(); }
            else showGameOver();
        } else {
            respawnPlayer(p);
        }
    }

    function respawnPlayer(p) {
        const partner = players.find(o => o !== p);
        // Eş YALNIZCA güvenli zemindeyse (yerde + delik üzerinde değil) onun yanında doğ.
        // Aksi halde (eş de düşüyor/havada ya da solo) güvenli başlangıca dön —
        // böylece iki oyuncu aynı çukura düşünce zincirleme ölüm/can tükenmesi olmaz.
        const partnerSafe = partner && partner.onGround && !isOverHole(partner.x, partner.w);
        if ((mode === 'coop' || mode === 'online') && partnerSafe) {   // online'da da partnerin yanında doğ (kamera sıçramasın)
            p.x = partner.x;
            p.y = partner.y;
        } else {
            p.x = lvl.start.x;
            p.y = lvl.start.y - PLAYER_H;
            cameraX = 0;
        }
        p.dx = 0; p.dy = 0;
        p.onGround = false;
        p.invuln = 1.0;
        p.coyote = 0; p.jumpBuf = 0;
        p.ridingPlatform = null;
    }

    function showGameOver() {
        gameOver = true;
        gameOverShown = true;
        try { AudioManager.play('error'); } catch (e) {}

        const overlay = document.createElement('div');
        overlay.className = 'zt-modal zt-gameover';
        overlay.innerHTML =
            '<div class="zt-modal-card">' +
                '<img class="zt-modal-resim" src="' + gorselYolu('zip-uzgun') + '" alt="">' +
                '<div class="zt-modal-title">Oyun Bitti</div>' +
                '<div class="zt-modal-sub">Canların bitti. Bir daha dene!</div>' +
                '<div class="zt-modal-stats">Topladığın palamut: <b>' + collectedCoins + '/' + totalCoins + '</b></div>' +
                '<div class="zt-modal-buttons">' +
                    '<button class="zt-mbtn zt-mbtn-primary" id="zt-btn-retry">Tekrar Dene</button>' +
                    '<button class="zt-mbtn zt-mbtn-secondary" id="zt-btn-back">Ana Sayfa</button>' +
                '</div>' +
            '</div>';
        container.appendChild(overlay);
        overlay.querySelector('#zt-btn-retry').addEventListener('click', () => {
            overlay.remove();
            lives = maxLives;
            gameOverShown = false;
            gameOver = false;
            startLevel();
        });
        overlay.querySelector('#zt-btn-back').addEventListener('click', () => {
            const h = document.getElementById('btn-home');
            if (h) h.click();
        });
    }

    // ---- Görseller ----
    // Bütün kareler Blender'da modellendi (tools/blender/zipla-topla); tablo js/games/zipla-topla-gorsel.js.
    // Resim inmezse oyun yine oynanır: her parçanın düz renkli bir yedeği var.
    const GORSEL = window.ZIPLA_TOPLA_GORSEL || { surum: '0', arka: {}, kare: {} };
    const GORSEL_KOK = 'assets/images/oyun/zipla-topla/';
    const COZUNURLUK = [3, 2, 1.5, 1];  // tuvalin en çok kaç kat ince çizileceği; bilgisayar yetişemezse bir alta iner
    const YUKLEME_SINIRI = 8000;      // ms: bu kadar bekledikten sonra yedek çizimle başla
    const ZEMIN_BOYU = 320;           // zemin döşemesinin kendini tekrarladığı boy
    const YAZI = '"Fredoka", "Nunito", system-ui, sans-serif';
    const cozunurlukAyari = { maxScale: COZUNURLUK[0] };
    const resimler = {};
    let cozunurluk = 0, yavas = 0, olculen = 0, gecen = 0, ilkOrtalama = 0;      // çözünürlük ayarı (yavasligiOlc)
    let kam = 0, cizimAni = 0, zaman = 0, parcaciklar = [];

    const gorselYolu = (ad) => `${GORSEL_KOK}${ad}.webp?s=${GORSEL.surum}`;
    function resim(ad) {
        if (!resimler[ad]) {
            const r = new Image();
            r.onerror = () => { r.hata = true; };
            r.src = gorselYolu(ad);
            resimler[ad] = r;
        }
        return resimler[ad];
    }
    const indi = (r) => r.complete && r.naturalWidth > 0;
    const temaResimleri = (t) => ['sincap', t.gorsel, t.gorsel + '-uzak', t.gorsel + '-yakin'].map(resim);
    function gorselleriHazirla() {
        for (const ad of Object.keys(resimler)) if (resimler[ad].hata) delete resimler[ad];   // önceki denemede inmeyenleri yeniden iste
        temaResimleri(theme);
        const sonraki = LEVELS[currentLevelIdx + 1];
        if (sonraki && sonraki.theme !== lvl.theme) temaResimleri(THEMES[sonraki.theme]);     // yeni dünya beklemeden açılsın
    }
    // Online'da beklenmez (host simülasyonu iki oyuncunun ortak saatidir)
    function gorselBekleniyor(now) {
        return mode !== 'online' && now - levelStartedAt < YUKLEME_SINIRI && temaResimleri(theme).some(r => !r.complete);
    }

    // Tablodaki bir kareyi, dayanak noktası (x, y)'ye gelecek şekilde çizer; resim yoksa false
    function kare(ad, x, y, ayna, olcekX = 1, olcekY = 1) {
        const k = GORSEL.kare[ad];
        if (!k) return false;
        const r = resim(k[0]);
        if (!indi(r)) return false;
        if (ayna || olcekX !== 1 || olcekY !== 1) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(ayna ? -olcekX : olcekX, olcekY);
            ctx.drawImage(r, k[1], k[2], k[3], k[4], k[5], k[6], k[7], k[8]);
            ctx.restore();
        } else {
            ctx.drawImage(r, k[1], k[2], k[3], k[4], x + k[5], y + k[6], k[7], k[8]);
        }
        return true;
    }
    function yedek(x, y, w, h, renk) { ctx.fillStyle = renk; ctx.fillRect(x, y, w, h); }
    function golge(x, y, r, alfa = 0.22) {
        ctx.fillStyle = `rgba(20, 20, 50, ${alfa})`;
        ctx.beginPath(); ctx.ellipse(x, y + 1, r, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    }
    function kutuYolu(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    // Kareler gecikiyorsa (90 karenin yarısından çoğu 24 ms'yi aştıysa) tuval daha küçük çizilir; cihazda bir kez öğrenilir
    // Küçültmek hızlandırmıyorsa (pil tasarrufunda ekran zaten 30 kareyle sınırlıdır) eski netliğe dönülür, bir daha denenmez.
    function yavasligiOlc(ms) {
        if (cozunurluk < 0) return;
        if (ms > 250 || document.hidden) { yavas = olculen = gecen = 0; return; }     // sekme değişimi, bölüm kurulumu
        olculen++; gecen += ms;
        if (ms > 24) yavas++;
        if (olculen < 90) return;
        const gecikti = yavas > 45, ortalama = gecen / olculen;
        yavas = olculen = gecen = 0;
        if (!gecikti || !canvasFit) return;
        const simdiki = canvas.width / GAME_W;
        while (cozunurluk < COZUNURLUK.length - 1 && COZUNURLUK[cozunurluk] >= simdiki - 0.01) cozunurluk++;
        if (COZUNURLUK[cozunurluk] < simdiki - 0.01) {
            if (!ilkOrtalama) ilkOrtalama = ortalama;
            cozunurlukAyari.maxScale = COZUNURLUK[cozunurluk];
        } else {                                                              // en küçükte de gecikiyor: işe yaradı mı?
            cozunurluk = -1;
            if (!ilkOrtalama || ortalama < ilkOrtalama * 0.85) return;
            cozunurlukAyari.maxScale = COZUNURLUK[0];
        }
        canvasFit.refit();
    }

    // ---- Çizim ----
    function draw() {
        const now = performance.now();
        yavasligiOlc(now - cizimAni);
        const dt = Math.min(0.05, Math.max(0, (now - cizimAni) / 1000));
        cizimAni = now;
        zaman = now / 1000;
        // Kamera ekran pikseline oturtulur: yan yana döşenen parçalar arasında çizgi görünmez
        const kat = canvas.width / GAME_W;
        kam = Math.round(cameraX * kat) / kat;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';

        drawBackground();
        if (gorselBekleniyor(now)) { drawLoading(); return; }
        drawHoles();
        drawGround();
        if (door.taban === groundY) drawDoor();
        drawPlatforms();
        if (door.taban !== groundY) drawDoor();
        drawSpikes();
        drawCoins();
        drawEnemies();
        for (const p of players) drawPlayer(p, dt);
        drawWater();
        drawParticles(dt);

        if (deathFlash > 0) {
            ctx.fillStyle = `rgba(255, 255, 255, ${deathFlash * 1.6})`;
            ctx.fillRect(0, 0, GAME_W, GAME_H);
            deathFlash = Math.max(0, deathFlash - 0.02);
        }

        if (levelBanner && levelBanner.show && !gameOver) drawLevelBanner();
    }

    function drawLoading() {
        ctx.fillStyle = theme.yazi;
        ctx.font = `700 22px ${YAZI}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('Yükleniyor…', GAME_W / 2, GAME_H / 2);
    }

    // Büyük parçalar (arka plan katmanları, zemin döşemesi) ekrandaki boylarına BİR KEZ küçültülür; her karede
    // yalnız kopyalanır. Ekran kartı olmayan bilgisayarda kare süresini belirleyen, bu resimleri her karede ölçeklemekti.
    const hazirlar = {};
    // sar: yan yana dizilen döşemenin sonuna baştan 2 sütun eklenir (yuvarlama komşu iki döşemenin arasını 1 piksel açmasın)
    function hazirla(ad, r, k, gen, yuk, sar = 0) {
        const kat = canvas.width / GAME_W, w = Math.max(1, Math.round(gen * kat)), h = Math.max(1, Math.round(yuk * kat));
        const o = hazirlar[ad];
        if (o && o.width === w + sar && o.height === h && o.kaynak === r) return o;
        const c = document.createElement('canvas');
        c.width = w + sar; c.height = h; c.kaynak = r; c.asil = w;
        const cc = c.getContext('2d');
        cc.imageSmoothingEnabled = true; cc.imageSmoothingQuality = 'high';
        cc.drawImage(r, k[0], k[1], k[2], k[3], 0, 0, w, h);
        if (sar) cc.drawImage(r, k[0], k[1], k[2], k[3], w, 0, w, h);
        hazirlar[ad] = c;
        return c;
    }
    // Ekran pikseline oturan 1:1 kopya (x, y ekran pikseli); sol..sag kaynaktaki sütun aralığı
    function kopyala(c, x, y, sol = 0, sag = c.width) {
        const a = Math.max(sol, sol - x), b = Math.min(sag, sol + canvas.width - x);
        if (b <= a) return;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(c, a, 0, b - a, c.height, x + a - sol, y, b - a, c.height);
        ctx.restore();
    }

    // Kendini tekrarlayan geniş arka plan katmanı; hiz: kameranın kaçta kaçıyla kayar
    function katman(ad, hiz) {
        const o = (GORSEL.arka[theme.gorsel] || {})[ad];
        const r = resim(`${theme.gorsel}-${ad}`);
        if (!o || !indi(r)) return;
        const kat = canvas.width / GAME_W;
        const c = hazirla('arka-' + ad, r, [0, 0, r.naturalWidth, r.naturalHeight], o[0], o[1]);
        const y = Math.round((groundY - o[2]) * kat);
        for (let x = -Math.round(kam * hiz * kat) % c.width; x < canvas.width; x += c.width) kopyala(c, x, y);
    }

    function drawBackground() {
        const g = ctx.createLinearGradient(0, 0, 0, GAME_H);
        g.addColorStop(0, theme.gok[0]);
        g.addColorStop(1, theme.gok[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, GAME_W, GAME_H);

        katman('uzak', 0.15);
        if (theme.bulut) {
            const tur = GAME_W + 240;
            for (let i = 0; i < 5; i++) {
                const x = i * 218 + 60 - kam * (0.2 + (i % 3) * 0.03) + (azHareket ? 0 : zaman * (3 + i % 3));
                kare(`${theme.gorsel}_bulut_${i % 3}`, ((x % tur) + tur) % tur - 120, 62 + (i * 37) % 74);
            }
        } else {
            // Mağara: havada süzülen ışık tanecikleri
            for (let i = 0; i < 14; i++) {
                const t = azHareket ? i : zaman * 0.35 + i;
                const x = (((i * 131 - kam * 0.3 + Math.sin(t * 1.3) * 18) % 840) + 840) % 840 - 20;
                ctx.fillStyle = `rgba(150, 240, 255, ${0.25 + 0.25 * Math.sin(t * 3 + i)})`;
                ctx.beginPath(); ctx.arc(x, 90 + (i * 53) % 190 + Math.cos(t) * 10, 1.4 + (i % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
            }
        }
        katman('yakin', 0.4);
    }

    // Çukurlar: arkadaki manzara "basılabilir yer" gibi görünmesin diye zemin çizgisinin altı koyulaşır (ötesini zemin örter)
    function drawHoles() {
        const g = ctx.createLinearGradient(0, groundY - 30, 0, GAME_H);
        g.addColorStop(0, theme.cukur[0]);
        g.addColorStop(1, theme.cukur[1]);
        ctx.fillStyle = g;
        ctx.fillRect(0, groundY - 30, GAME_W, GAME_H - groundY + 30);
        // Su kıyıların altına kadar uzanır; önüne zemin çizilir
        for (const h of groundHoles) su(h.x, h.w, 9);
    }

    // Düşen sincap suya girer: suyun çukura denk gelen kısmı oyuncuların önünden bir daha geçer
    function drawWater() {
        if (!players.some(p => p.y + p.h > groundY + 14)) return;
        for (const h of groundHoles) su(h.x, h.w, 0);
    }

    function su(x, w, tasma) {
        const sx = x - tasma - kam, sw = w + 2 * tasma;
        if (!theme.su || sx + sw < 0 || sx > GAME_W) return;
        const ust = (d) => 341 + (azHareket ? 0 : Math.sin(d * 0.09 + zaman * 2.4) * 1.6);
        const dalga = () => {
            for (let i = -tasma; i < w + tasma; i += 6) ctx.lineTo(x + i - kam, ust(x + i));
            ctx.lineTo(sx + sw, ust(x + w + tasma));
        };
        ctx.beginPath();
        ctx.moveTo(sx, GAME_H); dalga(); ctx.lineTo(sx + sw, GAME_H);
        ctx.closePath();
        ctx.fillStyle = theme.su[0]; ctx.fill();
        ctx.beginPath(); dalga();
        ctx.strokeStyle = theme.su[1]; ctx.lineWidth = 2; ctx.stroke();
    }

    // Zemin: çukurlar dışında kalan parçalar (bölüm kurulurken bir kez hesaplanır)
    function zeminParcalari() {
        const cikan = [];
        let x = 0;
        for (const h of [...groundHoles].sort((a, b) => a.x - b.x)) {
            if (h.x > x) cikan.push({ x, w: h.x - x });
            x = Math.max(x, h.x + h.w);
        }
        if (x < levelWidth) cikan.push({ x, w: levelWidth - x });
        return cikan;
    }

    function drawGround() {
        const k = GORSEL.kare[theme.gorsel + '_zemin'];
        const r = k && resim(k[0]);
        for (const s of zeminler) {
            const sx = s.x - kam;
            if (sx + s.w < 0 || sx > GAME_W) continue;
            if (!r || !indi(r)) {
                yedek(sx, groundY, s.w, GAME_H - groundY, theme.yedek[1]);
                yedek(sx, groundY, s.w, 8, theme.yedek[0]);
                continue;
            }
            // Döşeme dünyaya sabittir; çukur kenarlarını yuvarlak uç parçaları örter
            const solUc = s.x > 0, sagUc = s.x + s.w < levelWidth;
            const bas = s.x + (solUc ? 20 : 0), son = s.x + s.w - (sagUc ? 20 : 0);
            const kat = canvas.width / GAME_W;
            const c = hazirla('zemin', r, k.slice(1, 5), ZEMIN_BOYU, k[8], 2);
            const oran = c.asil / ZEMIN_BOYU, ustY = Math.round((groundY + k[6]) * kat);
            for (let x = Math.floor(bas / ZEMIN_BOYU) * ZEMIN_BOYU; x < son; x += ZEMIN_BOYU) {
                const a = Math.max(x, bas), b = Math.min(x + ZEMIN_BOYU, son);
                if (b < kam || a > kam + GAME_W) continue;
                const sol = Math.round((a - x) * oran), sag = Math.min(c.width, Math.round((b - x) * oran) + 2);
                kopyala(c, Math.round((a - kam) * kat), ustY, sol, sag);
            }
            if (solUc) kare(`${theme.gorsel}_zemin_sol`, sx, groundY);
            if (sagUc) kare(`${theme.gorsel}_zemin_sag`, sx + s.w, groundY);
        }
    }

    function drawPlatforms() {
        for (const p of platformList) drawPlatform(p, 'plat');
        for (const mp of movingPlatforms) drawPlatform(mp, 'hareketli');
    }

    function drawPlatform(p, tur) {
        const sx = p.x - kam;
        if (sx + p.w < -30 || sx > GAME_W + 30) return;
        if (kare(`${theme.gorsel}_${tur}_${p.w}`, sx + p.w / 2, p.y)) return;
        yedek(sx, p.y, p.w, p.h, theme.yedek[1]);
        yedek(sx, p.y, p.w, 5, tur === 'plat' ? theme.yedek[0] : '#ffcf3a');
    }

    // Engel: çayırda dikenli çalı, mağarada sivri kristal (40 piksellik parçalar yan yana)
    function drawSpikes() {
        for (const s of spikeList) {
            const n = Math.max(1, Math.round(s.w / 40));
            for (let i = 0; i < n; i++) {
                const x = s.x + s.w * (i + 0.5) / n - kam;
                if (x < -40 || x > GAME_W + 40) continue;
                if (!kare(theme.gorsel + '_engel', x, s.y + 16)) yedek(x - 18, s.y, 36, 16, '#e0405e');
            }
        }
    }

    // Altın palamutların arkasındaki yumuşak ışık (bir kez çizilir, sonra kopyalanır)
    let isikHalesi = null;
    function isik(x, y, r) {
        if (!isikHalesi) {
            isikHalesi = document.createElement('canvas');
            isikHalesi.width = isikHalesi.height = 96;
            const c = isikHalesi.getContext('2d');
            const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
            g.addColorStop(0, 'rgba(255, 246, 190, 0.95)');
            g.addColorStop(0.45, 'rgba(255, 232, 130, 0.45)');
            g.addColorStop(1, 'rgba(255, 226, 110, 0)');
            c.fillStyle = g; c.fillRect(0, 0, 96, 96);
        }
        ctx.drawImage(isikHalesi, x - r, y - r, r * 2, r * 2);
    }

    function drawCoins() {
        for (let i = 0; i < coinList.length; i++) {
            const coin = coinList[i];
            const sx = coin.x - kam;
            const cy = coin.y + Math.sin(coin.bob) * 3;
            if (coin.collected) {
                if (coin.gorundu) { coin.gorundu = false; yildizSac(coin.x, cy); }   // online konukta da çalışır (durum hosttan gelir)
                continue;
            }
            coin.gorundu = true;
            if (sx < -20 || sx > GAME_W + 20) continue;
            isik(sx, cy, 19);
            const f = Math.floor((azHareket ? 0 : zaman * 8) + i * 3) % 8;
            if (kare('palamut_' + f, sx, cy)) continue;
            ctx.fillStyle = '#ffc02e';
            ctx.beginPath(); ctx.arc(sx, cy, COIN_R, 0, Math.PI * 2); ctx.fill();
        }
    }

    // Çıkış: sincapların ağaç evi. Kapısı bölümdeki kapı noktasının ortasında, tabanı altındaki ilk yüzeyde
    function drawDoor() {
        const x = door.x + 18 - kam;
        if (x < -70 || x > GAME_W + 70) return;
        if (!kare(theme.gorsel + '_ev', x, door.taban)) yedek(x - 18, door.taban - 52, 36, 52, '#8a5530');
        ctx.fillStyle = '#6b3b1f';
        ctx.font = `700 10px ${YAZI}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('ÇIKIŞ', x, door.taban - 51.5);
    }

    // Pıtpıt: zıplaya zıplaya gezer; üstüne basılınca yassılıp uyuklar
    function drawEnemies() {
        for (const e of enemyList) {
            const x = e.x + e.w / 2 - kam, y = e.y + e.h;
            if (x < -40 || x > GAME_W + 40) continue;
            golge(x, y, e.dead ? 19 : 14);
            if (e.dead) {
                if (!kare(theme.gorsel + '_canli_uyku', x, y, e.dir < 0)) yedek(x - 16, y - 7, 32, 7, '#c06be0');
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                for (let i = 0; i < 2; i++) {
                    const t = azHareket ? 0.4 + i * 0.3 : (zaman * 0.5 + i * 0.5 + e.minX * 0.01) % 1;
                    ctx.fillStyle = `rgba(255, 255, 255, ${Math.sin(t * Math.PI) * 0.95})`;
                    ctx.font = `700 ${8 + t * 5}px ${YAZI}`;
                    ctx.fillText('z', x + 8 + t * 10, y - 14 - t * 16);
                }
                continue;
            }
            const f = Math.floor((azHareket ? 0 : zaman * 8) + e.minX * 0.13) % 6;
            if (!kare(`${theme.gorsel}_canli_${f}`, x, y, e.dir < 0)) yedek(x - e.w / 2, e.y, e.w, e.h, '#c06be0');
        }
    }

    // Online konuk yalnız konum alır; ayağın yerde olup olmadığı yüzeylere bakılarak bulunur
    function ayakYerde(p) {
        if (!(mode === 'online' && netRole === 'guest')) return p.onGround;
        const y = p.y + p.h, yakin = (ust) => Math.abs(y - ust) <= 4;
        if (yakin(groundY) && !isOverHole(p.x, p.w)) return true;
        return platformList.concat(movingPlatforms).some(q => yakin(q.y) && p.x + p.w > q.x && p.x < q.x + q.w);
    }

    // Oyuncunun o andaki karesi: durma, koşu (alınan yola göre), yükselme, tepe, düşme, sevinme
    function canlandir(p, dt) {
        const konuk = mode === 'online' && netRole === 'guest';
        const a = p.anim || (p.anim = { sure: Math.random() * 2, yol: 0, hava: 0, vy: 0, y: p.y, ez: 1 });
        const tahmin = dt > 0 ? (p.y - a.y) / dt : 0;
        a.y = p.y;
        a.vy = konuk ? a.vy + (Math.max(-900, Math.min(900, tahmin)) - a.vy) * Math.min(1, dt * 20) : p.dy;
        a.sure += dt;
        const yerde = ayakYerde(p);
        if (yerde) {
            if (a.hava > 0.18) { a.ez = 0.80; tozKaldir(p.x + p.w / 2, p.y + p.h); }     // iniş: kısa bir yaylanma
            a.hava = 0;
        } else {
            if (a.hava === 0 && a.vy < -300) a.ez = 1.14;
            a.hava += dt;
        }
        a.ez += (1 - a.ez) * Math.min(1, dt * 13);
        if (levelWon) return 'sevinc_' + (Math.floor(a.sure * 11) % 6);
        if (a.hava > 0.05) return a.vy < -170 ? 'yukari' : a.vy > 170 ? 'asagi' : 'tepe';
        if (Math.abs(p.dx) > (konuk ? 70 : 25)) {
            a.yol += Math.abs(p.dx) * dt;
            return 'kosu_' + (Math.floor(a.yol / 62 * 8) % 8);
        }
        a.yol = 0;
        return 'dur_' + (Math.floor(a.sure * 7) % 8);
    }

    function drawPlayer(p, dt) {
        const ad = canlandir(p, dt);
        const x = p.x + p.w / 2 - kam, y = p.y + p.h;
        const ez = azHareket ? 1 : p.anim.ez;
        if (p.anim.hava === 0) golge(x, y, 14);
        // Ölümsüzken yarı saydam yanıp söner (zaman tabanlı: online konuk invuln'ü azaltmaz)
        if (p.invuln > 0 && Math.floor(performance.now() / 110) % 2 === 0) ctx.globalAlpha = 0.4;
        if (!kare(`${p.type}_${ad}`, x, y, p.dir === -1, 1 / Math.sqrt(ez), ez)) yedek(p.x - kam, p.y, p.w, p.h, p.palette.renk);
        ctx.globalAlpha = 1;

        // Co-op/online: başın üstünde oyuncu rozeti ("1"/"2")
        if (mode === 'coop' || mode === 'online') {
            const ly = p.y - 24;
            ctx.fillStyle = p.palette.renk;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(x, ly, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.font = `700 11px ${YAZI}`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(p.palette.label, x, ly + 0.5);
        }
    }

    // ---- Küçük efektler ----
    function yildizSac(x, y) {
        if (azHareket) return;
        for (let i = 0; i < 6; i++) {
            const a = Math.PI * 2 * i / 6 + 0.4;
            parcaciklar.push({ tur: 'yildiz', x, y, vx: Math.cos(a) * 95, vy: Math.sin(a) * 95 - 40, t: 0, omur: 0.5 });
        }
    }
    function tozKaldir(x, y) {
        if (azHareket) return;
        for (const yon of [-1, 1]) parcaciklar.push({ tur: 'toz', x: x + yon * 7, y: y - 2, vx: yon * 45, vy: -14, t: 0, omur: 0.3 });
    }
    function drawParticles(dt) {
        parcaciklar = parcaciklar.filter(q => (q.t += dt) < q.omur);
        for (const q of parcaciklar) {
            const u = q.t / q.omur;
            q.x += q.vx * dt; q.y += q.vy * dt;
            if (q.tur === 'yildiz') {
                q.vy += 260 * dt;
                const o = 0.95 * (1 - u * u);
                kare('yildiz', q.x - kam, q.y, false, o, o);
            } else {
                ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * (1 - u)})`;
                ctx.beginPath(); ctx.arc(q.x - kam, q.y, 3 + 4 * u, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    function drawLevelBanner() {
        const alpha = Math.min(1, levelBanner.timer / 0.35);
        const w = 470, h = 96, x = (GAME_W - w) / 2, y = GAME_H / 2 - h / 2 - 14;
        ctx.save();
        ctx.globalAlpha = alpha;
        kutuYolu(x, y + 4, w, h, 24); ctx.fillStyle = 'rgba(40, 25, 70, 0.28)'; ctx.fill();
        kutuYolu(x, y, w, h, 24); ctx.fillStyle = 'rgba(255, 253, 246, 0.96)'; ctx.fill();
        ctx.strokeStyle = theme.vurgu; ctx.lineWidth = 4; ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5a3216';
        ctx.font = `700 30px ${YAZI}`;
        ctx.fillText('Seviye ' + (currentLevelIdx + 1) + ' · ' + theme.name, GAME_W / 2, y + 34);
        ctx.fillStyle = '#7a5a40';
        ctx.font = `600 16px ${YAZI}`;
        if (mode === 'online') {
            const ben = PALETTES[netRole === 'host' ? 'zip' : 'top'];
            const opName = (net && net.opponentName) ? net.opponentName : 'Rakip';
            ctx.fillText(`Sen: ${ben.ad} (${ben.renkAdi})  ·  Arkadaşın: ${opName}`, GAME_W / 2, y + 60, w - 30);
            ctx.font = `600 13px ${YAZI}`;
            ctx.fillText('Hareket: ok tuşları ya da A D  ·  Zıpla: yukarı ok, Boşluk ya da W', GAME_W / 2, y + 80, w - 30);
        } else if (mode === 'coop') {
            ctx.fillText('Zıp: ok tuşları  ·  Top: A D ve W', GAME_W / 2, y + 68);
        } else {
            ctx.fillText('Palamutları topla, ağaç eve ulaş!', GAME_W / 2, y + 68);
        }
        ctx.restore();
    }

    // ============================================================
    //  ONLINE CO-OP — host-otoriteli, Firebase RTDB (Ateş-Buz modeli)
    //  Host = Zıp (P1, yerel klavye/dokunmatik). Guest = Top (P2).
    //  Host tüm fiziği işler ve ~30Hz tam durum yayınlar; guest yalnızca
    //  girdisini ~20Hz gönderir ve gelen durumu çizer (snap; interpolasyon yok).
    //  Sync yolu: lobbies/<lobbyId>/zt/{hostState, guestInput, presence, cmd}
    // ============================================================
    const BROADCAST_MS = 33, INPUT_MS = 50, OPP_GRACE_MS = 6000;

    function initOnline(gameArea, data) {
        container = gameArea;
        callbacks = null;
        mode = 'online';
        netRole = (data && data.yourRole === 'guest') ? 'guest' : 'host';
        net = { lobbyId: data && data.lobbyId, opponentName: (data && data.opponentName) || 'Rakip' };
        currentLevelIdx = Math.max(0, (((data && data.level) || 1) - 1));
        maxLives = COOP_LIVES; lives = maxLives;
        onlineStatus = 'play';
        opponentLeft = false; oppSeen = false;
        latestHostState = null; snapBuf = []; clockOff = Infinity;
        latestGuestInput = { left: false, right: false, jump: false };
        lastSentInput = null;
        lastBroadcastAt = 0; lastInputAt = 0;

        try { roomRef = firebase.database().ref('lobbies/' + net.lobbyId + '/zt'); }
        catch (e) { roomRef = null; }

        netSetup();
        startBgTicker();   // sekme arka plana düşse de host fiziği / guest girdisi sürsün
        startLevel();
    }

    // Dinleyiciyi kaydet ve listede tut (destroy'da tam kaldırma için)
    function netOn(ref, cb) { ref.on('value', cb); netListeners.push({ ref, cb }); return cb; }

    function netSetup() {
        if (!roomRef) return;
        const otherRole = netRole === 'host' ? 'guest' : 'host';
        try {
            const myPres = roomRef.child('presence/' + netRole);
            const connRef = firebase.database().ref('.info/connected');
            netOn(connRef, s => {
                if (s.val() === true) { myPres.onDisconnect().remove(); myPres.set(true); }
            });
            // Rakip presence — kısa kesintiler için 6sn grace (false-positive ayrılma engellenir)
            netOn(roomRef.child('presence/' + otherRole), s => {
                if (s.val()) {
                    oppSeen = true;
                    if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
                } else if (oppSeen && !opponentLeft) {
                    if (oppGoneTimer) clearTimeout(oppGoneTimer);
                    oppGoneTimer = setTimeout(handleOpponentLeft, OPP_GRACE_MS);
                }
            });
        } catch (e) {}

        if (netRole === 'host') {
            netOn(roomRef.child('guestInput'), s => {
                const v = s.val() || {};
                latestGuestInput.left = !!v.left;
                latestGuestInput.right = !!v.right;
                latestGuestInput.jump = !!v.jump;
            });
            netOn(roomRef.child('cmd'), s => {
                if (s.val() === 'retry' && onlineStatus === 'over') {
                    roomRef.child('cmd').remove();
                    doOnlineRetry();
                }
            });
        } else {
            netOn(roomRef.child('hostState'), s => {
                const v = s.val();
                latestHostState = v;
                if (v) {
                    const rx = performance.now();
                    snapBuf.push({ rx, s: v });
                    if (snapBuf.length > 20) snapBuf.shift();
                    if (typeof v.t === 'number' && rx - v.t < clockOff) clockOff = rx - v.t;
                }
            });
        }
    }

    function broadcastHostState(now) {
        if (!roomRef || now - lastBroadcastAt < BROADCAST_MS) return;
        lastBroadcastAt = now;
        const p1 = players[0], p2 = players[1];
        roomRef.child('hostState').set({
            t: Math.round(now),   // host saati — guest, segment sürelerini varış yerine bundan alır (jitter eler)
            lv: currentLevelIdx,
            st: onlineStatus,
            lives: lives,
            cc: collectedCoins,
            bn: (levelBanner && levelBanner.show) ? 1 : 0,
            p1: p1 ? { x: Math.round(p1.x), y: Math.round(p1.y), d: p1.dir, iv: p1.invuln > 0 ? 1 : 0 } : null,
            p2: p2 ? { x: Math.round(p2.x), y: Math.round(p2.y), d: p2.dir, iv: p2.invuln > 0 ? 1 : 0 } : null,
            co: coinList.map(c => c.collected ? 1 : 0),
            en: enemyList.map(e => ({ x: Math.round(e.x), d: e.dir, k: e.dead ? 1 : 0 })),
            mp: movingPlatforms.map(m => ({ x: Math.round(m.x), y: Math.round(m.y) })),
        });
    }

    function sendGuestInput(now) {
        if (!roomRef) return;
        const i = readBroadLocalInput();
        // Kenar-tetikli gönderim: durum DEĞİŞTİYSE throttle beklemeden hemen yolla.
        // Yalnız periyodik (50ms) örnekleme, kısa dokunuşları ızgaraya yuvarlayıp Top'un
        // hareket parçalarını uzatıyordu (Zıp'tan "daha seri" his) — değişim anında gönderim
        // tuş süresini birebir korur; 50ms periyodik yazım keepalive olarak kalır.
        const changed = !lastSentInput ||
            i.left !== lastSentInput.left || i.right !== lastSentInput.right || i.jump !== lastSentInput.jump;
        if (!changed && now - lastInputAt < INPUT_MS) return;
        lastInputAt = now;
        lastSentInput = i;
        roomRef.child('guestInput').set({ left: i.left, right: i.right, jump: i.jump });
    }

    // Guest render interpolasyonu (anlık-görüntü tamponu): dünyayı INTERP_DELAY ms GEÇMİŞTE,
    // o anı saran iki anlık-görüntü ARASINDA doğrusal interpolasyonla çiz. "En son hedefe lerp"
    // yaklaşımı, paketlerin düzensiz gelişini hız dalgalanmasına çevirir (ölçüldü: 7↔11px
    // testere dişi); zamana-parametreli interpolasyon gelişten ve render hızından bağımsız
    // SABİT hız üretir. Bedel: uzak görüntüde ~INTERP_DELAY ek gecikme.
    const INTERP_DELAY = 100, NET_SNAP = 120;   // NET_SNAP üstü fark = ışınlanma → kaydırmadan atla

    function applyHostState() {
        if (opponentLeft) return;   // rakip ayrıldıysa donmuş durumu uygulama — "Ayrıldı" overlay'i korunur
        const newest = latestHostState;
        if (!newest) return;
        // Host bölüm değiştirdiyse guest geometriyi yeniden kur; eski bölümün tamponunu at
        if (typeof newest.lv === 'number' && newest.lv !== currentLevelIdx) {
            currentLevelIdx = newest.lv;
            setupLevelData();
            gorselleriHazirla();
            levelBanner = { show: !!newest.bn, timer: 1.6 };
            snapBuf = snapBuf.length ? [snapBuf[snapBuf.length - 1]] : [];
        }
        if (typeof newest.lives === 'number') lives = newest.lives;
        if (typeof newest.cc === 'number') collectedCoins = newest.cc;

        // Render anını saran A→B anlık-görüntü çiftini bul.
        // Tercihen HOST zaman damgalarıyla: damgalar hostta sabit ~33ms aralıklı üretildiğinden
        // segment süreleri kesindir; varış (RTDB) jitter'ı yalnızca yavaş değişen ofsete yansır.
        // offset = min(varış - hostZamanı) ≈ saat farkı + en-iyi-yol gecikmesi.
        let sA = newest, sB = newest, t = 1, segDt = 33;
        const stamped = snapBuf.length >= 2 && clockOff < Infinity && typeof snapBuf[0].s.t === 'number';
        if (stamped) {
            const rht = performance.now() - clockOff - INTERP_DELAY;   // host zaman çizgisindeki render anı
            for (let i = snapBuf.length - 1; i >= 0; i--) {
                if (snapBuf[i].s.t <= rht) {
                    const nb = snapBuf[i + 1];
                    if (nb) {
                        sA = snapBuf[i].s; sB = nb.s;
                        segDt = Math.max(1, nb.s.t - snapBuf[i].s.t);
                        t = Math.min(1, (rht - snapBuf[i].s.t) / segDt);
                    }
                    break;  // nb yoksa: tampon açlığı → en yeni duruma sabit kal
                }
            }
        } else {
            // Damga yoksa varış zamanına göre (yedek yol)
            const rt = performance.now() - INTERP_DELAY;
            for (let i = snapBuf.length - 1; i >= 0; i--) {
                if (snapBuf[i].rx <= rt) {
                    const nb = snapBuf[i + 1];
                    if (nb) {
                        sA = snapBuf[i].s; sB = nb.s;
                        segDt = Math.max(1, nb.rx - snapBuf[i].rx);
                        t = Math.min(1, (rt - snapBuf[i].rx) / segDt);
                    }
                    break;
                }
            }
        }
        const lerp = (a, b) => a + (b - a) * t;

        const p1 = players[0], p2 = players[1];
        const applyP = (p, a, b) => {
            if (!p || !a || !b) return;
            if (Math.abs(b.x - a.x) > NET_SNAP || Math.abs(b.y - a.y) > NET_SNAP) {
                p.x = b.x; p.y = b.y; p.dx = 0;       // ışınlanma (respawn/teleport)
            } else {
                p.x = lerp(a.x, b.x); p.y = lerp(a.y, b.y);
                p.dx = (b.x - a.x) / segDt * 1000;    // px/s — bacak animasyonu |dx|>20'ye bakar
            }
            p.dir = b.d; p.invuln = b.iv ? 0.5 : 0;
        };
        applyP(p1, sA.p1, sB.p1);
        applyP(p2, sA.p2, sB.p2);

        // Ayrık alanlar (toplandı/öldü/yön) interpolasyon değil — en yeni durumdan
        if (Array.isArray(newest.co)) for (let i = 0; i < newest.co.length; i++) { if (coinList[i]) coinList[i].collected = !!newest.co[i]; }
        if (Array.isArray(newest.en)) for (let i = 0; i < newest.en.length; i++) {
            const e = enemyList[i];
            if (!e) continue;
            const a = sA.en && sA.en[i], b = sB.en && sB.en[i];
            if (a && b && Math.abs(b.x - a.x) <= NET_SNAP) e.x = lerp(a.x, b.x);
            else e.x = newest.en[i].x;
            e.dir = newest.en[i].d; e.dead = !!newest.en[i].k;
        }
        if (Array.isArray(newest.mp)) for (let i = 0; i < newest.mp.length; i++) {
            const m = movingPlatforms[i];
            if (!m) continue;
            const a = sA.mp && sA.mp[i], b = sB.mp && sB.mp[i];
            if (a && b) { m.x = lerp(a.x, b.x); m.y = lerp(a.y, b.y); }
            else { m.x = newest.mp[i].x; m.y = newest.mp[i].y; }
        }
        updateHUD();
        updateCamera();
        // Durum geçişleri (overlay senkronu)
        if (newest.st === 'over' && !gameOverShown) { onlineStatus = 'over'; showOnlineGameOver(); }
        else if (newest.st === 'victory' && !gameOverShown) { onlineStatus = 'victory'; showOnlineVictory(); }
        else if (newest.st === 'play' && gameOverShown) { onlineStatus = 'play'; gameOver = false; removeOnlineOverlay(); }
    }

    function handleOnlineWin() {
        // Yalnızca host buraya ulaşır (guest fixedUpdate çalıştırmaz)
        if (winAdvanceTimer) clearTimeout(winAdvanceTimer);
        winAdvanceTimer = setTimeout(() => {
            winAdvanceTimer = null;
            if (currentLevelIdx < LEVELS.length - 1) {
                currentLevelIdx++;
                lives = maxLives;     // her bölümde ortak can havuzu yenilensin (solo ile paralel)
                startLevel();
            } else {
                onlineStatus = 'victory';
                showOnlineVictory();
            }
        }, 1300);
    }

    function doOnlineRetry() {
        // Host mevcut bölümü sıfırdan başlatır; broadcast st='play' guest overlay'ini kapatır
        removeOnlineOverlay();
        lives = maxLives;
        gameOver = false; gameOverShown = false;
        onlineStatus = 'play';
        startLevel();
    }

    function handleOpponentLeft() {
        if (opponentLeft) return;
        opponentLeft = true;
        gameOver = true;
        removeOnlineOverlay();
        makeOnlineOverlay('zip-uzgun', 'Arkadaşın Ayrıldı',
            (net && net.opponentName ? net.opponentName : 'Arkadaşın') + ' oyundan ayrıldı.',
            [{ label: 'Ana Sayfa', primary: true, onClick: leaveOnline }]);
        gameOverShown = true;
    }

    function leaveOnline() {
        const h = document.getElementById('btn-home');
        if (h) h.click();
    }

    function removeOnlineOverlay() {
        if (!container) return;
        const ex = container.querySelector('.zt-modal');
        if (ex) ex.remove();
        gameOverShown = false;
    }

    // Güvenli DOM ile online overlay (innerHTML yok — XSS güvenli; rakip adı textContent ile)
    function makeOnlineOverlay(resimAdi, title, sub, buttons) {
        const overlay = document.createElement('div');
        overlay.className = 'zt-modal zt-gameover';
        const card = document.createElement('div');
        card.className = 'zt-modal-card';
        const im = document.createElement('img'); im.className = 'zt-modal-resim'; im.alt = ''; im.src = gorselYolu(resimAdi);
        const t = document.createElement('div'); t.className = 'zt-modal-title'; t.textContent = title;
        const su = document.createElement('div'); su.className = 'zt-modal-sub'; su.textContent = sub;
        const stats = document.createElement('div'); stats.className = 'zt-modal-stats';
        stats.appendChild(document.createTextNode('Bölüm '));
        const b1 = document.createElement('b'); b1.textContent = (currentLevelIdx + 1) + '/12'; stats.appendChild(b1);
        stats.appendChild(document.createTextNode(' · Palamut '));
        const b2 = document.createElement('b'); b2.textContent = collectedCoins + '/' + totalCoins; stats.appendChild(b2);
        const row = document.createElement('div'); row.className = 'zt-modal-buttons';
        buttons.forEach(b => {
            const btn = document.createElement('button');
            btn.className = 'zt-mbtn ' + (b.primary ? 'zt-mbtn-primary' : 'zt-mbtn-secondary');
            btn.textContent = b.label;
            btn.addEventListener('click', b.onClick);
            row.appendChild(btn);
        });
        card.appendChild(im); card.appendChild(t); card.appendChild(su); card.appendChild(stats); card.appendChild(row);
        overlay.appendChild(card);
        container.appendChild(overlay);
        return overlay;
    }

    function showOnlineGameOver() {
        gameOver = true; gameOverShown = true;
        try { AudioManager.play('error'); } catch (e) {}
        const buttons = [];
        if (netRole === 'host') {
            buttons.push({ label: 'Tekrar Dene', primary: true, onClick: doOnlineRetry });
        } else {
            buttons.push({ label: 'Tekrar İste', primary: true, onClick: () => { if (roomRef) roomRef.child('cmd').set('retry'); } });
        }
        buttons.push({ label: 'Ana Sayfa', primary: false, onClick: leaveOnline });
        makeOnlineOverlay('zip-uzgun', 'Oyun Bitti', 'Ortak canlarınız bitti!', buttons);
    }

    function showOnlineVictory() {
        gameOver = true; gameOverShown = true;
        try { AudioManager.play('complete'); } catch (e) {}
        try { Particles.celebrate(); } catch (e) {}
        makeOnlineOverlay(netRole === 'host' ? 'zip-sevinc' : 'top-sevinc', 'Tebrikler!', 'Tüm bölümleri birlikte bitirdiniz!',
            [{ label: 'Ana Sayfa', primary: true, onClick: leaveOnline }]);
    }

    return { id, levels, init, destroy, initOnline };
})();

// Online co-op girişi (paylaşılan Lobby üzerinden başlar) — aynı motoru host-otoriteli kullanır
const ZiplaToplaCoop = {
    id: 'zipla-topla-coop',
    isMultiplayer: true,
    init(gameArea, data) { ZiplaTopla.initOnline(gameArea, data || {}); },
    destroy() { ZiplaTopla.destroy(); },
};
