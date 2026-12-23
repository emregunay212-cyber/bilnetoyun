/* ============================================
   OYUN: Buz Kulesi (Ice Tower) — Icy Tower tarzı dikey platform zıplama
   Tek kişilik, endless arcade
   - Prosedürel platform spawn (kuleyi yukarı doğru üretir)
   - Kamera dünya-uzayında aşağı kayar
   - Wall-jump (yan kenarlardan zıpla)
   - Kombo: ardışık platform atlayışları puan çarpanı + süper zıplama
   - Çizim: js/games/buz-kulesi-sahne.js (Blender resimleri); bu dosyada yalnız kurallar ve arayüz parçaları var
   ============================================ */

// Bu dosyayı eski sürümden kalmış bir sekme istediyse çizim dosyaları onun listesinde yoktur: sayfa bir kez yenilenir, oyun yeniden açılır
// (22 Ara 2026'dan sonra açılan sekmelerde bunu js/loader.js → tazele() yapar).
try {
    if (!window.BuzSahne && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'buz-kulesi');
        location.replace(location.pathname + '?oyun=buz-kulesi');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global BuzSahne, OyunGorsel */

const BuzKulesi = (() => {
    const id = 'buz-kulesi';

    const levels = [{}];

    // ---- Sabitler ----
    const GAME_W = 400, GAME_H = 640;
    const FPS = 60, STEP = 1 / FPS;

    const PLAYER_W = 28, PLAYER_H = 32;

    // Fizik (px/s) — çocuklar için sakin, kontrol edilebilir
    const GRAVITY = 1700;
    const MAX_VY_FALL = 820;
    const JUMP_VELOCITY = 600;        // ilk zıplama: ~106px yükseklik (70px gap'i rahat aşar)
    const MAX_VX = 240;
    const ACCEL_GROUND = 1600;
    const ACCEL_AIR = 900;
    const FRIC_GROUND = 2000;
    const FRIC_AIR = 200;
    const COYOTE_TIME = 0.12;
    const JUMP_BUFFER = 0.16;

    // Wall-jump
    const WALL_JUMP_VX = 240;
    const WALL_JUMP_VY = 560;
    const WALL_SLIDE_VY_MAX = 160;
    const WALL_JUMP_LOCK = 0.15;

    // Kombo / skor
    const COMBO_WINDOW = 1.6;
    const COMBO_JUMP_BOOST = 0.025;   // her kombo +%2.5
    const COMBO_JUMP_MAX = 0.30;      // maks +%30 süper zıplama

    // Kamera scroll — sakin, başlangıçta neredeyse yok
    const SCROLL_TRIGGER_RATIO = 0.45;     // trigger orta-üst — oyuncuya alan ver
    const SCROLL_CATCHUP_RATE = 600;       // anlık snap yerine maks px/s
    const SCROLL_BASE = 22;                 // baştan itibaren sabit aşağı kayma (platformlar düşüyor hissi)
    const SCROLL_RAMP_PER_PLATFORM = 0.18;  // her platformda +0.18 px/s ek ivme
    const SCROLL_MAX = 100;                  // tavanı koy — fazla zorlaşmasın

    // ---- Durum ----
    let container, canvas, sahne;
    let wrap, hudHeightEl, hudComboEl, hudComboValEl, comboFlashEl, modalEl, odakTimer;
    let animFrameId = null;
    let lastTime = 0, accum = 0;
    let keys;
    let onKeyDownRef, onKeyUpRef;

    // Oyun state
    let player;
    let platforms;
    let cameraY;
    let zipladi;              // ilk zıplamaya dek kule kaymaz: başlangıçta sincap ekrandan batmasın
    let idxCount;
    let combo;
    let lastLandedIdx;
    let lastLandTime;
    let maxCombo;
    let score;
    let heightM;
    let gameOver, gameOverShown;
    let wallJumpLockTimer = 0;
    let highScore = 0;
    let startPlayerY = 0;
    let bestPlayerY = 0;

    // ---- DOM helper (createElement bazlı, innerHTML kullanmaz) ----
    function h(tag, props, ...children) {
        const el = document.createElement(tag);
        if (props) {
            for (const key in props) {
                if (key === 'class') el.className = props[key];
                else if (key === 'style' && typeof props[key] === 'object') Object.assign(el.style, props[key]);
                else if (key === 'text') el.textContent = props[key];
                else if (key.startsWith('on') && typeof props[key] === 'function') {
                    el.addEventListener(key.substring(2).toLowerCase(), props[key]);
                }
                else if (props[key] !== null && props[key] !== undefined && props[key] !== false) {
                    el.setAttribute(key, props[key]);
                }
            }
        }
        for (const c of children) {
            if (c === null || c === undefined || c === false) continue;
            if (Array.isArray(c)) c.forEach(cc => cc && el.appendChild(cc));
            else if (typeof c === 'string' || typeof c === 'number') el.appendChild(document.createTextNode(String(c)));
            else el.appendChild(c);
        }
        return el;
    }

    /** Süs resmi: yanındaki yazı anlamı taşır. */
    const resim = (oyun, ad) => h('img', { src: OyunGorsel.yol(oyun, ad), alt: '', draggable: 'false' });

    // ---- Init / Destroy ----
    function init(gameArea) {
        container = gameArea;
        keys = {};                                  // düğmelere resimler inmeden de basılabilir
        try {
            highScore = parseInt(localStorage.getItem('bk-highscore') || '0', 10) || 0;
        } catch (e) { highScore = 0; }
        buildDOM();
        sahne = BuzSahne.kur(canvas, { G_EN: GAME_W, G_BOY: GAME_H });
        const benim = sahne;
        benim.hazir.then(() => {                    // resimler inmeden kule kaymaya başlamasın
            if (sahne !== benim) return;
            wrap.classList.add('hazir');
            startRun();
        });
    }

    function destroy() {
        clearTimeout(odakTimer);
        if (sahne) { sahne.kapat(); sahne = null; }
        if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
        if (onKeyDownRef) document.removeEventListener('keydown', onKeyDownRef);
        if (onKeyUpRef) document.removeEventListener('keyup', onKeyUpRef);
        onKeyDownRef = null; onKeyUpRef = null;
        keys = {};
        if (container) while (container.firstChild) container.removeChild(container.firstChild);
        wrap = hudHeightEl = hudComboEl = hudComboValEl = comboFlashEl = modalEl = null;
        canvas = null;
    }

    function startRun() {
        gameOver = false; gameOverShown = false;
        keys = {};
        cameraY = 0;
        zipladi = false;
        idxCount = 0;
        combo = 1;
        lastLandedIdx = 0;
        lastLandTime = -999;
        maxCombo = 1;
        score = 0;
        heightM = 0;
        wallJumpLockTimer = 0;

        platforms = [];
        // Zemin platformu ekranın altında, oyuncu görünür şekilde üstüne yerleşir
        const groundY = GAME_H - 80;
        platforms.push({ x: 0, y: groundY, w: GAME_W, h: 24, index: 0, isGround: true });

        for (let i = 0; i < 12; i++) spawnNextPlatform();

        player = {
            x: GAME_W / 2 - PLAYER_W / 2,
            y: groundY - PLAYER_H,
            dx: 0, dy: 0,
            w: PLAYER_W, h: PLAYER_H,
            dir: 1,
            onGround: true,
            jumpHeld: false,
            wallSide: 0,
            takla: 0,           // havada geçen süre (kombo taklası bununla döner)
            coyote: 0,
            jumpBuffer: 0,
        };
        startPlayerY = player.y;
        bestPlayerY = player.y;

        sahne.sifirla();
        hudHeightEl.textContent = '0 m';
        updateComboHUD();

        onKeyDownRef = onKeyDown;
        onKeyUpRef = onKeyUp;
        document.addEventListener('keydown', onKeyDownRef);
        document.addEventListener('keyup', onKeyUpRef);

        lastTime = performance.now();
        accum = 0;
        animFrameId = requestAnimationFrame(gameLoop);
    }

    // ---- DOM ----
    function buildDOM() {
        while (container.firstChild) container.removeChild(container.firstChild);

        canvas = h('canvas', { class: 'bk-canvas', 'aria-label': 'Buz Kulesi oyun alanı' });

        // Göstergeler
        hudHeightEl = h('b', { text: '0 m' });
        const hudHeightBox = h('div', { class: 'bk-cip', 'aria-label': 'Yükseklik' }, resim('buz-kulesi', 'i_kule'), hudHeightEl);
        hudComboValEl = h('b', { text: 'x1' });
        hudComboEl = h('div', { class: 'bk-cip bk-cip-kombo', 'aria-label': 'Kombo' }, resim('ortak', 'simsek'), hudComboValEl);
        hudComboEl.hidden = true;
        const hud = h('div', { class: 'bk-ust' }, hudHeightBox, hudComboEl);

        comboFlashEl = h('div', { class: 'bk-combo-flash', 'aria-hidden': 'true' });

        const frame = h('div', { class: 'bk-frame' }, canvas, hud, comboFlashEl);

        // Mobil kontrolleri
        const makeBtn = (cls, ad, key) => {
            const b = h('button', { class: 'bk-btn ' + cls, type: 'button', 'aria-label': ad }, resim('buz-kulesi', 'i_ok'));
            if (typeof MobileUtils !== 'undefined' && MobileUtils.bindHoldButton) {
                MobileUtils.bindHoldButton(b, () => { keys[key] = true; }, () => { keys[key] = false; });
            } else {
                b.addEventListener('touchstart', e => { e.preventDefault(); keys[key] = true; }, { passive: false });
                b.addEventListener('touchend', e => { e.preventDefault(); keys[key] = false; }, { passive: false });
                b.addEventListener('touchcancel', () => { keys[key] = false; });
                b.addEventListener('mousedown', () => { keys[key] = true; });
                b.addEventListener('mouseup', () => { keys[key] = false; });
                b.addEventListener('mouseleave', () => { keys[key] = false; });
            }
            return b;
        };
        const btnL = makeBtn('bk-btn-left', 'Sola yürü', 'ArrowLeft');
        const btnR = makeBtn('bk-btn-right', 'Sağa yürü', 'ArrowRight');
        const btnJ = makeBtn('bk-btn-jump', 'Zıpla', ' ');

        const controls = h('div', { class: 'bk-controls' },
            h('div', { class: 'bk-ctrl-side' }, btnL, btnR),
            h('div', { class: 'bk-ctrl-side' }, btnJ)
        );

        wrap = h('div', { class: 'bk-wrap' }, frame, controls);
        container.appendChild(wrap);
    }

    // ---- Input ----
    function onKeyDown(e) {
        const k = normalizeKey(e.key);
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === ' ') {
            e.preventDefault();
            keys[k] = true;
        }
    }
    function onKeyUp(e) {
        const k = normalizeKey(e.key);
        if (keys[k] !== undefined) keys[k] = false;
    }
    function normalizeKey(k) {
        if (k === 'a' || k === 'A') return 'ArrowLeft';
        if (k === 'd' || k === 'D') return 'ArrowRight';
        if (k === 'w' || k === 'W' || k === 'ArrowUp') return ' ';
        return k;
    }

    // ---- Platform spawn ----
    // FİZİK SINIRI: peak jump height = JUMP_VELOCITY²/(2·GRAVITY) = 600²/3400 ≈ 106 px
    // İmkansız atlayışın olmaması için aralığı 85'le sınırlıyoruz (~21 px güvenlik marjı).
    // Yatay erişim (MAX_VX × kalış süresi): kid-friendly için 90 px güvenli sınır.
    const MAX_PLATFORM_GAP = 85;
    const MAX_HORIZ_REACH = 90;

    function spawnNextPlatform() {
        const lastPlat = platforms[platforms.length - 1];
        const lvl = idxCount;
        // Aralık: 65'ten başla, her 8 platformda +3 → max 85 (fizikçe garanti ulaşılır)
        const gap = Math.min(MAX_PLATFORM_GAP, 65 + Math.floor(lvl / 8) * 3);
        // Genişlik: 130'dan başla, her 10 platformda -5 → min 55
        const minW = Math.max(55, 130 - Math.floor(lvl / 10) * 5);
        const w = minW + Math.random() * 26;

        // Yatay konum: önceki platforma göre MAX_HORIZ_REACH içinde olmalı
        // (en kötü ihtimalle bile yan kenardan kenara zıplanabilsin)
        const prevX = lastPlat.x;
        const prevW = lastPlat.w;
        const minX = Math.max(0, prevX - w - MAX_HORIZ_REACH);
        const maxX = Math.min(GAME_W - w, prevX + prevW + MAX_HORIZ_REACH);
        const x = (maxX > minX)
            ? minX + Math.random() * (maxX - minX)
            : Math.max(0, Math.min(GAME_W - w, prevX));

        idxCount++;
        platforms.push({ x, y: lastPlat.y - gap, w, h: 12, index: idxCount });
    }

    // ---- Loop ----
    function gameLoop() {
        if (gameOver && gameOverShown) return;
        const now = performance.now();
        const gecen = (now - lastTime) / 1000;
        accum += Math.min(0.08, gecen);
        lastTime = now;

        while (accum >= STEP) {
            accum -= STEP;
            if (!gameOver) fixedUpdate(STEP);
        }
        sahne.ciz({ oyuncu: player, basamaklar: platforms, kameraY: cameraY, kombo: combo, zeminY: GAME_H - 80, bitti: gameOver }, gecen);
        animFrameId = requestAnimationFrame(gameLoop);
    }

    // ---- Fizik ----
    function fixedUpdate(dt) {
        const p = player;

        const jumpKey = keys[' '];
        const jumpPressedNow = jumpKey && !p.jumpHeld;
        p.jumpHeld = jumpKey;
        if (jumpPressedNow) p.jumpBuffer = JUMP_BUFFER;
        else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

        wallJumpLockTimer = Math.max(0, wallJumpLockTimer - dt);
        let ax = 0;
        const accel = p.onGround ? ACCEL_GROUND : ACCEL_AIR;
        const fric = p.onGround ? FRIC_GROUND : FRIC_AIR;
        if (wallJumpLockTimer <= 0) {
            if (keys['ArrowLeft']) { ax = -accel; p.dir = -1; }
            else if (keys['ArrowRight']) { ax = accel; p.dir = 1; }
            else {
                if (p.dx > 0) p.dx = Math.max(0, p.dx - fric * dt);
                else if (p.dx < 0) p.dx = Math.min(0, p.dx + fric * dt);
            }
        }
        p.dx += ax * dt;
        p.dx = Math.max(-MAX_VX, Math.min(MAX_VX, p.dx));

        p.dy += GRAVITY * dt;

        const touchingLeftWall = (p.x <= 0);
        const touchingRightWall = (p.x + p.w >= GAME_W);
        if ((touchingLeftWall || touchingRightWall) && p.dy > 0 && !p.onGround) {
            p.wallSide = touchingLeftWall ? -1 : 1;
            p.dy = Math.min(p.dy, WALL_SLIDE_VY_MAX);
        } else {
            p.wallSide = 0;
        }

        if (p.jumpBuffer > 0) {
            if (p.onGround || p.coyote > 0) {
                const boost = 1 + Math.min(combo * COMBO_JUMP_BOOST, COMBO_JUMP_MAX);
                p.dy = -JUMP_VELOCITY * boost;
                zipladi = true;
                p.onGround = false;
                p.coyote = 0;
                p.jumpBuffer = 0;
                try { AudioManager.play('pop'); } catch (e) {}
            } else if (p.wallSide !== 0) {
                p.dx = -p.wallSide * WALL_JUMP_VX;
                p.dy = -WALL_JUMP_VY;
                p.dir = -p.wallSide;
                p.jumpBuffer = 0;
                p.wallSide = 0;
                wallJumpLockTimer = WALL_JUMP_LOCK;
                try { AudioManager.play('pop'); } catch (e) {}
            }
        }

        p.dy = Math.min(p.dy, MAX_VY_FALL);

        p.x += p.dx * dt;
        if (p.x < 0) { p.x = 0; if (p.dx < 0) p.dx = 0; }
        if (p.x + p.w > GAME_W) { p.x = GAME_W - p.w; if (p.dx > 0) p.dx = 0; }

        const prevY = p.y;
        p.y += p.dy * dt;

        if (p.onGround) p.coyote = COYOTE_TIME;
        p.onGround = false;

        if (p.dy > 0) {
            for (const pl of platforms) {
                const overlapX = (p.x + p.w > pl.x) && (p.x < pl.x + pl.w);
                if (!overlapX) continue;
                const prevBottom = prevY + p.h;
                const curBottom = p.y + p.h;
                if (prevBottom <= pl.y && curBottom >= pl.y) {
                    p.y = pl.y - p.h;
                    if (p.dy > 150) sahne.indi(pl, p.x + p.w / 2);
                    p.dy = 0;
                    p.onGround = true;
                    p.coyote = COYOTE_TIME;
                    onLand(pl);
                    break;
                }
            }
        }

        if (!p.onGround) p.coyote = Math.max(0, p.coyote - dt);
        p.takla = p.onGround || p.wallSide ? 0 : p.takla + dt;

        // Kamera takibi: hedef = oyuncuyu üst %X'te tut. Anlık snap yerine yumuşak yetişme.
        const cameraTargetY = p.y - SCROLL_TRIGGER_RATIO * GAME_H;
        if (cameraTargetY < cameraY) {
            const maxDelta = SCROLL_CATCHUP_RATE * dt;
            cameraY = Math.max(cameraTargetY, cameraY - maxDelta);
        }
        // Auto-scroll: ilk zıplamadan sonra sabit kayma + platform sayısıyla kademeli ivme (tavanlı)
        const forceSpeed = Math.min(SCROLL_MAX, SCROLL_BASE + idxCount * SCROLL_RAMP_PER_PLATFORM);
        if (zipladi) cameraY -= forceSpeed * dt;

        // Yukarıda yeterli platform var mı? (her döngüde güncel topPlat'i oku — sonsuz döngü kapısı kapanır)
        let spawnSafety = 0;
        while (platforms[platforms.length - 1].y > cameraY - 200 - sahne.ustPay() && spawnSafety < 20) {
            spawnNextPlatform();
            spawnSafety++;
        }

        const screenBottomWorldY = cameraY + GAME_H + 60;
        for (let i = platforms.length - 1; i >= 0; i--) {
            if (platforms[i].y > screenBottomWorldY) platforms.splice(i, 1);
        }

        const screenY = p.y - cameraY;
        if (screenY > GAME_H + 40) triggerGameOver();

        if (p.y < bestPlayerY) bestPlayerY = p.y;
        const newHeightM = Math.max(0, Math.floor((startPlayerY - bestPlayerY) / 16));
        if (newHeightM !== heightM) {
            heightM = newHeightM;
            if (hudHeightEl) hudHeightEl.textContent = heightM + ' m';
        }

        if (combo > 1) {
            const t = performance.now() / 1000;
            if (t - lastLandTime > COMBO_WINDOW * 1.7) {
                combo = 1;
                updateComboHUD();
            }
        }

    }

    function onLand(platform) {
        if (platform.isGround) return;
        const t = performance.now() / 1000;
        if (platform.index > lastLandedIdx && (t - lastLandTime) < COMBO_WINDOW) {
            combo++;
            const jumped = platform.index - lastLandedIdx;
            score += 10 * jumped * combo;
            if (combo > maxCombo) maxCombo = combo;
            if (combo >= 3) showComboFlash(combo);
        } else if (platform.index > lastLandedIdx) {
            combo = 1;
            score += 10;
        } else {
            combo = 1;
        }
        lastLandedIdx = platform.index;
        lastLandTime = t;
        updateComboHUD();
    }

    function updateComboHUD() {
        if (!hudComboEl) return;
        hudComboEl.hidden = combo < 2;
        if (combo < 2) return;
        hudComboValEl.textContent = 'x' + combo;
        hudComboEl.classList.remove('pulse');
        void hudComboEl.offsetWidth;
        hudComboEl.classList.add('pulse');
    }

    function showComboFlash(c) {
        if (!comboFlashEl) return;
        comboFlashEl.textContent = 'x' + c + ' KOMBO!';
        comboFlashEl.classList.remove('show');
        void comboFlashEl.offsetWidth;
        comboFlashEl.classList.add('show');
    }

    // ---- Game Over ----
    function triggerGameOver() {
        if (gameOver) return;
        gameOver = true;
        let isNewRecord = false;
        if (score > highScore) {
            highScore = score;
            isNewRecord = true;
            try { localStorage.setItem('bk-highscore', String(highScore)); } catch (e) {}
        }
        try { AudioManager.play('wrong'); } catch (e) {}
        showGameOverModal(isNewRecord);
        gameOverShown = true;
    }

    function showGameOverModal(isNewRecord) {
        if (!wrap) return;
        if (modalEl) modalEl.remove();

        const retryBtn = h('button', {
            class: 'bk-dugme', type: 'button',
            onClick: () => {
                if (modalEl) { modalEl.remove(); modalEl = null; }
                if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
                if (onKeyDownRef) document.removeEventListener('keydown', onKeyDownRef);
                if (onKeyUpRef) document.removeEventListener('keyup', onKeyUpRef);
                onKeyDownRef = null; onKeyUpRef = null;
                startRun();
            }
        }, resim('ortak', 'tekrar'), 'Tekrar Dene');
        const exitBtn = h('button', {
            class: 'bk-sessiz', type: 'button',
            onClick: () => { if (typeof App !== 'undefined' && App.showHub) App.showHub(); }
        }, resim('ortak', 'ev'), 'Oyunlara dön');

        const satir = (ad, deger, ek) => h('div', { class: 'bk-satir' }, h('span', { text: ad }), h('b', null, ek || null, String(deger)));
        const stats = h('div', { class: 'bk-ozet' },
            satir('Yükseklik', heightM + ' m'),
            satir('En yüksek kombo', 'x' + maxCombo),
            satir('Puan', score),
            satir('Rekor', highScore, isNewRecord ? h('span', { class: 'bk-rekor' }, resim('ortak', 'kupa'), 'Yeni rekor') : null)
        );

        const card = h('div', { class: 'bk-kart', role: 'dialog', 'aria-label': 'Oyun bitti' },
            h('div', { class: 'bk-kart-resim' }, resim('buz-kulesi', isNewRecord ? 'zip_sevinc' : 'zip_kar')),
            h('div', { class: 'bk-kart-govde' },
                h('h2', { text: isNewRecord ? 'Yeni rekor!' : 'Yumuşak iniş!' }),
                h('p', { text: isNewRecord ? 'Bu kadar yükseğe hiç çıkmamıştın.' : 'Bir sonraki zıplamada daha yükseğe!' }),
                stats,
                h('div', { class: 'bk-dugmeler' }, retryBtn, exitBtn)
            )
        );

        modalEl = h('div', { class: 'bk-son' }, card);
        wrap.appendChild(modalEl);
        clearTimeout(odakTimer);
        odakTimer = setTimeout(() => { if (modalEl) retryBtn.focus({ preventScroll: true }); }, 700);   // zıplama tuşu kartı kapatmasın diye biraz sonra
    }

    return { id, levels, init, destroy };
})();
