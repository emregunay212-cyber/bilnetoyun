/* ============================================
   OYUN: Penaltı MP - Online 2 Kişilik
   Gerçek futbol penaltı atışı kuralları
   Saha, kaleci, top ve ağ ortak sahnede (js/games/penalti-sahne.js): ben hep Zıp'ım (turuncu), rakip Top (mavi).
   ============================================ */

// Bu dosyayı eski sürümden kalmış bir sekme istediyse çizim tablosu onun listesinde yoktur: sayfa bir kez yenilenir, oyun yeniden açılır
// (22 Ara 2026'dan sonra açılan sekmelerde bunu js/loader.js → tazele() yapar).
try {
    if (!(window.OYUN_GORSEL || {}).penalti && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'penalti-mp');
        location.replace(location.pathname + '?oyun=penalti-mp');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global PenaltiSahne, OyunGorsel */
const PenaltiMP = (() => {
  const id = 'penalti-mp';
  const isMultiplayer = true;

  const TOTAL_ROUNDS = 5;

  let container = null;
  let gameData = null;
  let gameOver = false;
  let myRole = null;       // 'host' | 'guest'
  let amShooter = false;   // Bu turda atan mıyım?
  let selectedZone = null; // Seçtiğim bölge
  let waitingOpponent = false;
  let hostScore = 0;
  let guestScore = 0;
  let hostShots = [];      // [{zone, keeperZone, goal}]
  let guestShots = [];
  let currentRound = 1;
  let currentShooter = 'host';
  let isAnimating = false;
  let isSuddenDeath = false;
  let sahne = null;
  let timers = [];

  function later(fn, ms) { const t = setTimeout(() => { timers = timers.filter(x => x !== t); fn(); }, ms); timers.push(t); return t; }

  const ikon = (oyun, ad) => `<img src="${OyunGorsel.yol(oyun, ad)}" alt="" draggable="false">`;
  const roller = () => amShooter ? { atan: 'zip', kaleci: 'top' } : { atan: 'top', kaleci: 'zip' };

  // Güvenlik (XSS): rakip adı Firebase'den gelir; innerHTML'e basmadan önce kaçışla
  function escapeHTML(s){
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function init(gameArea, data) {
    timers.forEach(clearTimeout); timers = [];
    if (sahne) { sahne.kapat(); sahne = null; }
    container = gameArea;
    gameData = data;
    myRole = data.yourRole;
    gameOver = false;
    selectedZone = null;
    waitingOpponent = false;
    hostScore = 0;
    guestScore = 0;
    hostShots = [];
    guestShots = [];
    currentRound = 1;
    currentShooter = 'host';
    isAnimating = false;
    isSuddenDeath = false;
    amShooter = (myRole === 'host'); // Host ilk atan
    build();
    render();
    setupListeners();
  }

  // ── Skor Tablosu ──
  function buildScoreboard() {
    const hostName = myRole === 'host' ? 'Sen' : escapeHTML(gameData.opponentName || 'Rakip');
    const guestName = myRole === 'guest' ? 'Sen' : escapeHTML(gameData.opponentName || 'Rakip');

    // Seri atışlarda bütün atışlar sığmaz: son sütun bu tur, öncekiler son dört tur
    const first = isSuddenDeath ? Math.max(0, currentRound - TOTAL_ROUNDS) : 0;

    function shotDots(shots) {
      let html = '';
      for (let i = first; i < first + TOTAL_ROUNDS; i++) {
        if (i < shots.length) {
          html += `<span class="pen-dot ${shots[i].goal ? 'goal' : 'miss'}">${shots[i].goal ? ikon('penalti', 'top') : ikon('penalti', 'eldiven')}</span>`;
        } else {
          html += `<span class="pen-dot ${i === shots.length ? 'current' : ''}"></span>`;
        }
      }
      return html;
    }

    const takim = (rol, ad, skor, shots) => `
      <div class="pen-mp-team ${myRole === rol ? 'pen-mp-me' : ''} ${currentShooter === rol ? 'pen-mp-atan' : ''}">
        <span class="pen-mp-name">${ad}</span>
        <span class="pen-mp-score">${skor}</span>
        <div class="pen-mp-dots" aria-hidden="true">${shotDots(shots)}</div>
      </div>`;
    return `${takim('host', hostName, hostScore, hostShots)}
      <span class="pen-mp-round">${isSuddenDeath ? ikon('ortak', 'simsek') + 'Seri' : 'Atış ' + Math.min(currentRound, TOTAL_ROUNDS) + '/' + TOTAL_ROUNDS}</span>
      ${takim('guest', guestName, guestScore, guestShots)}`;
  }

  // ── Kuruluş: sahne bir kez kurulur, turdan tura yalnız göstergeler değişir ──
  function build() {
    container.innerHTML = `
      <div class="pen-oyun pen-mp-game">
        <div class="pen-kap"></div>
        <div class="pen-ust">
          <button type="button" class="pen-ev" id="mp-leave" aria-label="Oyunlara dön">${ikon('ortak', 'ev')}</button>
          <div class="pen-mp-scoreboard"></div>
        </div>
        <div class="pen-alt">
          <div class="pen-mp-role-badge"></div>
          <div class="pen-mp-status" id="pen-mp-status" role="status"></div>
        </div>
      </div>`;
    const ust = container.querySelector('.pen-ust');
    const alt = container.querySelector('.pen-alt');
    sahne = PenaltiSahne.kur(container.querySelector('.pen-kap'), {
      ...roller(),
      yedek: true,       // roller her atışta değişir: öteki iki karakter de hemen insin
      pay: () => ({ ust: ust.offsetTop + ust.offsetHeight, alt: alt.offsetHeight + 8 }),
      sec: (zoneIdx) => {
        if (waitingOpponent || isAnimating || gameOver) return;
        selectZone(zoneIdx);
      },
    });

    // Leave button
    container.querySelector('#mp-leave').onclick = () => {
      Multiplayer.send('LEAVE_LOBBY');
      Multiplayer.offAll();
      App.showHub();
    };
  }

  // ── Render ──
  function render() {
    container.querySelector('.pen-mp-scoreboard').innerHTML = buildScoreboard();
    const rozet = container.querySelector('.pen-mp-role-badge');
    rozet.className = 'pen-mp-role-badge ' + (amShooter ? 'shooter' : 'keeper');
    rozet.innerHTML = amShooter ? ikon('penalti', 'top') + 'Nereye Vuruyorsun?' : ikon('penalti', 'eldiven') + 'Nereye Atlıyorsun?';
    renderStatus();
    container.querySelector('.pen-alt').classList.remove('gizli');
    sahne.sifirla(roller());
    if (waitingOpponent || gameOver) sahne.kilitle(true, waitingOpponent ? selectedZone : -1);
    sahne.yerles();
  }

  function renderStatus() {
    container.querySelector('#pen-mp-status').innerHTML = waitingOpponent
      ? '<span class="pen-mp-waiting"><span class="pen-bekle"><i></i><i></i><i></i></span>Rakip seçiyor...</span>'
      : `<span class="pen-mp-hint">${amShooter ? 'Topu göndermek istediğin köşeye tıkla!' : 'Kaleci olarak atlamak istediğin yöne tıkla!'}</span>`;
  }

  function selectZone(zoneIdx) {
    selectedZone = zoneIdx;
    waitingOpponent = true;
    renderStatus();
    sahne.kilitle(true, zoneIdx);      // seçtiğim halka görünür kalır, başka yere dokunulmaz

    if (amShooter) {
      Multiplayer.send('PENALTY_SHOOT', { zone: zoneIdx });
    } else {
      Multiplayer.send('PENALTY_KEEPER', { zone: zoneIdx });
    }

    AudioManager.play('tap');
  }

  // ── Animasyon ──
  function playResultAnimation(shotZone, keeperZone, isGoal, callback) {
    container.querySelector('.pen-alt').classList.add('gizli');   // seçim bitti: sonuç gösterilirken ipucu durmasın
    if (!sahne || !PenaltiSahne.ZONES[shotZone] || !PenaltiSahne.ZONES[keeperZone]) { if (callback) callback(); return; }
    isAnimating = true;

    // Top hedefe uçar, kaleci atlar
    sahne.oyna(shotZone, keeperZone, isGoal);

    // Sonuç mesajı
    later(() => {
      if (isGoal) {
        sahne.yaz('GOL!', 'gol');
        AudioManager.play('success');
        const yer = sahne.ekran(shotZone);
        Particles.sparkle(yer.x, yer.y, 8);
      } else {
        sahne.yaz('KURTARDI!', 'kurtaris');
        AudioManager.play('error');
      }

      // Reset sonrası callback
      later(() => {
        isAnimating = false;
        if (callback) callback();
      }, 1500);
    }, 700);
  }

  // ── Listeners ──
  function setupListeners() {
    Multiplayer.on('PENALTY_RESULT', (data) => {
      // data: { round, shooter, shotZone, keeperZone, goal, hostScore, guestScore, hostShots, guestShots, currentShooter, currentRound, isSuddenDeath }
      // Sayısal lobi alanları kuralda doğrulanmıyor → sayıya zorla (innerHTML'e giriyorlar)
      hostScore = Number(data.hostScore) || 0;
      guestScore = Number(data.guestScore) || 0;
      hostShots = data.hostShots || [];
      guestShots = data.guestShots || [];
      currentRound = Number(data.currentRound) || 1;
      currentShooter = data.currentShooter;
      isSuddenDeath = data.isSuddenDeath || false;

      // Animasyonu oynat
      playResultAnimation(data.shotZone, data.keeperZone, data.goal, () => {
        // Sonraki atışa hazırlan
        waitingOpponent = false;
        selectedZone = null;
        amShooter = (currentShooter === myRole);
        render();
      });
    });

    Multiplayer.on('GAME_OVER', (data) => {
      gameOver = true;

      // Son atışın animasyonunu bekle
      const showResult = () => {
        if (isAnimating) later(showResult, 200);
        else renderGameOver(data);
      };
      showResult();
    });

    Multiplayer.on('OPPONENT_LEFT', () => {
      gameOver = true;
      showToast('Rakip oyundan ayrıldı!');
      setTimeout(() => App.showHub(), 3000);
    });

    Multiplayer.on('ERROR', (data) => {
      showToast(data.message);
      waitingOpponent = false;
      if (!isAnimating) render();
    });
  }

  // ── Game Over ──
  function renderGameOver(data) {
    let resultText, resultClass;
    if (data.winner === 'draw') {
      resultText = 'Berabere!';
      resultClass = 'draw';
    } else if (data.winner === myRole) {
      resultText = 'Kazandın!';
      resultClass = 'win';
      Particles.celebrate();
    } else {
      resultText = 'Kaybettin!';
      resultClass = 'lose';
    }

    const overlay = document.createElement('div');
    overlay.className = 'pen-son pen-mp-son';
    overlay.innerHTML = `
      <div class="pen-son-kart ${resultClass}">
        <div class="pen-son-resim"></div>
        <h2>${resultClass === 'win' ? ikon('ortak', 'kupa') : ''}${resultText}</h2>
        <div class="pen-mp-final-score">
          <div class="pen-mp-final-team">
            <span class="pen-mp-final-name">${myRole === 'host' ? 'Sen' : escapeHTML(gameData.opponentName || 'Rakip')}</span>
            <span class="pen-mp-final-num">${Number(data.hostScore) || hostScore}</span>
          </div>
          <span class="pen-mp-final-dash">-</span>
          <div class="pen-mp-final-team">
            <span class="pen-mp-final-name">${myRole === 'guest' ? 'Sen' : escapeHTML(gameData.opponentName || 'Rakip')}</span>
            <span class="pen-mp-final-num">${Number(data.guestScore) || guestScore}</span>
          </div>
        </div>
        <button type="button" class="pen-dugme" id="mp-play-again">${ikon('ortak', 'tekrar')}${TR.mp.playAgain}</button>
        <button type="button" class="pen-sessiz" id="mp-go-hub">${ikon('ortak', 'ev')}${TR.mp.backToHub}</button>
      </div>`;
    overlay.querySelector('.pen-son-resim').append(sahne.gorsel.oge(resultClass === 'win' ? 'v_zip_sevinc_1' : resultClass === 'draw' ? 'v_zip_dur_0' : 'v_zip_uzgun', 132));
    container.querySelector('.pen-oyun').appendChild(overlay);

    overlay.querySelector('#mp-play-again').onclick = () => {
      Multiplayer.offAll();
      overlay.remove();
      sahne.kapat();
      sahne = null;
      Lobby.show(id, container, { onGameStart: (d) => init(container, d) });
    };
    overlay.querySelector('#mp-go-hub').onclick = () => {
      Multiplayer.offAll();
      Multiplayer.disconnect();
      App.showHub();
    };
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'lobby-error-toast';
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  function destroy() {
    Multiplayer.offAll();
    timers.forEach(clearTimeout); timers = [];   // vuruş ortasında çıkılırsa sonuç yazısı kopuk düğüme yazılmasın
    if (sahne) { sahne.kapat(); sahne = null; }
    if (container) container.innerHTML = '';
  }

  return { id, isMultiplayer, init, destroy };
})();
