/* ── Lobby UI Module ── */
const Lobby = (() => {
  let currentGameType = null;
  let container = null;
  let onGameStart = null;

  // Güvenlik (XSS): kullanıcı-kontrollü metni (oyuncu/oda adı) innerHTML'e basmadan önce escape et
  function escapeHTML(s){
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  // Kelime girişi olmayan oyunlar: oda dolunca GAME_START gelir, maç hemen başlar
  const HEMEN_BASLAR = ['kod-macerasi', 'satranc', 'penalti-mp', 'ates-buz', 'zipla-topla-coop', 'hava-hokeyi'];

  // Kod Macerası: çocuk "7x7" değil zorluk seçer; odaya yine kenar uzunluğu (gridSize) yazılır
  const ZORLUK = { 5: 'Kolay', 6: 'Orta', 7: 'Zor' };
  // Oda ayarı ekranındaki tek satırlık açıklama ve oda listesindeki kısa özet
  const ACIKLAMA = {
    'hava-hokeyi': 'Tokmağı kaydır · ilk 7 golü atan kazanır',
    'zipla-topla-coop': 'Kuran: Zıp (turuncu sincap) · Katılan: Top (mavi sincap) · birlikte 12 bölüm',
    'ates-buz': 'Sen Ateş, arkadaşın Buz olur · 4 dünya, 20 bölüm',
    'penalti-mp': '5\'er penaltı atışı + seri penaltı'
  };
  const OZET = { 'penalti-mp': '5 atış', 'ates-buz': '20 bölüm', 'hava-hokeyi': 'İlk 7 gol', 'zipla-topla-coop': '12 bölüm, birlikte', satranc: 'Satranç' };
  // Harf Tahmin'in lobiye eklediği parçalar (js/games/harf-tahmin.js `lobi`): ana(yer, api) menüye, yaz(ekran, api) "Kelimeni yaz" ekranına
  const harfLobisi = () => (currentGameType === 'harf-tahmin' ? HarfTahmin.lobi : null);
  const BAGLANTI_YOK = 'Bağlanılamadı. İnternetini kontrol edip tekrar dene.';
  // Oyunun kendi menüsü ve "kelimeni yaz" ekranı (isteğe bağlı): oyun dosyası window.LobiEk[slug] = { menu, yazma } yazar
  const ek = () => (window.LobiEk || {})[currentGameType] || {};
  const LISTE_MS = 4000;          // oda listesi bu aralıkla kendiliğinden yenilenir

  // Her ekran bir numara alır: bekleyen iş (bağlantı, liste yenileme, gecikmeli dönüş) bittiğinde çocuk
  // başka ekrandaysa hiçbir şey çizmez
  let ekranNo = 0;
  function ekran(html) {
    container.innerHTML = html;
    if (harfLobisi() && container.firstElementChild) container.firstElementChild.dataset.oyun = 'harf-tahmin';      // css/harf-tahmin.css
    // Alçak ekranda aşağı kaydırıp basan çocuk yeni ekranı başından görsün
    for (let e = container; e; e = e.parentElement) e.scrollTop = 0;
    return ++ekranNo;
  }

  const oyunSimgesi = (tur) => `<img src="assets/images/hub/${escapeHTML(tur)}.svg" alt="" width="40" height="40" style="display:block;width:1em;height:1em">`;

  const TURKISH_KEYBOARD = [
    ['A','B','C','Ç','D','E','F','G','Ğ','H'],
    ['I','İ','J','K','L','M','N','O','Ö','P'],
    ['R','S','Ş','T','U','Ü','V','Y','Z','⌫']
  ];

  function show(gameType, gameArea, callbacks) {
    currentGameType = gameType;
    container = gameArea;
    onGameStart = callbacks?.onGameStart;
    Multiplayer.durumIzle(baglantiSeridi);
    // Kelime oyunları: temiz sözcük listesi çocuk kelimesini yazmadan insin
    if (!HEMEN_BASLAR.includes(gameType) && window.SozcukBankasi && window.SozcukBankasi.hazirla) Promise.resolve(window.SozcukBankasi.hazirla()).catch(() => {});
    renderMainMenu();
  }

  function hide() {
    Multiplayer.offAll();
    Multiplayer.disconnect();
    if (container) ekran('');
  }

  // ── Bağlantı şeridi ──
  // Odadayken ya da maçta ağ koparsa çocuk nedenini görür: donmuş oyunla baş başa kalmaz. Kısacık kopmada çıkmaz.
  // Oyun ekranının (#game-container) içinde durur: tam ekranda da görünür, oyunun kendi çizimi onu silmez
  let serit = null, seritSaati = null;
  function baglantiSeridi({ acik, odada }) {
    clearTimeout(seritSaati);
    if (acik || !odada) {
      if (serit) { serit.remove(); serit = null; }
      return;
    }
    if (serit) return;
    seritSaati = setTimeout(() => {
      serit = document.createElement('div');
      serit.className = 'lobby-baglanti';
      serit.setAttribute('role', 'status');
      serit.textContent = 'İnternet koptu, yeniden bağlanıyor…';
      serit.style.cssText = 'position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2000;max-width:min(60vw,420px);padding:10px 20px;border-radius:var(--r-kart);background:var(--murekkep);color:var(--beyaz);font:700 1rem/1.3 var(--font-display);text-align:center;box-shadow:var(--golge-3);pointer-events:none';
      (document.getElementById('game-container') || document.body).appendChild(serit);
    }, 1500);
  }

  // ── Main Menu ──
  function renderMainMenu() {
    Multiplayer.offAll();         // önceki ekranın geç gelen olayı menüyü bozmasın
    const gameName = TR.games[currentGameType] || currentGameType;
    ekran(`
      <div class="lobby-main">
        <div class="lobby-header">
          <span class="lobby-icon" style="display:flex;justify-content:center">${oyunSimgesi(currentGameType)}</span>
          <h2>${gameName}</h2>
          <span class="lobby-badge" style="font-size:14px">2 Oyuncu</span>
        </div>${harfLobisi() ? '<div class="lobby-ek"></div>' : ''}
        <div class="lobby-name-row">
          <label for="lobby-ad">${TR.mp.yourName}</label>
          <input type="text" id="lobby-ad" class="lobby-name-input" maxlength="20" placeholder="Adını yaz..." value="${escapeHTML(localStorage.getItem('mp_name') || '')}">
        </div>
        <div class="lobby-buttons">
          <button class="lobby-btn lobby-btn-create" data-action="create">${TR.mp.createRoom}</button>
          <button class="lobby-btn lobby-btn-join" data-action="join">${TR.mp.joinRoom}</button>
          <button class="lobby-btn lobby-btn-quick" data-action="quick">${TR.mp.quickPlay}</button>
        </div>
        <button class="lobby-back-btn" data-action="back">← ${TR.mp.back}</button>
      </div>`);

    // Ağsız oyun da GAME_START ile aynı yoldan açılır: App oyunu bilir, çıkınca temizler
    if (harfLobisi()) harfLobisi().ana(container.querySelector('.lobby-ek'), { oyna: (veri) => { saveName(); if (onGameStart) onGameStart(veri); } });

    container.querySelector('[data-action="create"]').onclick = () => connectAndDo(renderCreateForm);
    container.querySelector('[data-action="join"]').onclick = () => connectAndDo(renderLobbyList);
    container.querySelector('[data-action="quick"]').onclick = () => connectAndDo(doQuickPlay);
    container.querySelector('[data-action="back"]').onclick = () => { hide(); App.showHub(); };
    // Oyun, hazır menüyü (düğmeleri bağlı) kendi sahnesine yerleştirir; basla() ağsız bir oyun açar
    if (ek().menu) ek().menu(container.querySelector('.lobby-main'), { basla: (veri) => { ekranNo++; if (onGameStart) onGameStart(veri); } });
  }

  /** Süren her işi ve odayı bırakıp menüye döner; neden varsa söyler. Çocuk hiçbir bekleme ekranında takılı kalmaz */
  function menuyeDon(neden) {
    Multiplayer.send('LEAVE_LOBBY');
    renderMainMenu();
    if (neden) showError(neden);
  }

  async function connectAndDo(fn) {
    saveName();
    const no = showLoading(TR.mp.connecting);
    try {
      await Multiplayer.connect();
    } catch (e) {
      // 'iptal': çocuk beklerken çıktı, ekran artık başkasının
      if (no === ekranNo && e.message !== 'iptal') menuyeDon(BAGLANTI_YOK);
      return;
    }
    if (no !== ekranNo) return;
    Multiplayer.send('SET_NAME', { name: localStorage.getItem('mp_name') || 'Oyuncu' });
    fn();
  }

  function saveName() {
    const input = container.querySelector('.lobby-name-input');
    if (input && input.value.trim()) {
      localStorage.setItem('mp_name', input.value.trim());
    }
  }

  // ── Create Lobby ──
  function renderCreateForm() {
    // Önce eski listener'ları temizle — aksi halde stale LOBBY_CREATED handler'ları tetiklenebilir
    Multiplayer.offAll();

    const pill = (deger, ad, secili) => `<button class="pill ${secili ? 'active' : ''}" data-value="${deger}">${ad}</button>`;
    const settingsHTML = ACIKLAMA[currentGameType] ? `
        <div class="lobby-setting">
          <p style="text-align:center;color:var(--murekkep-orta);font-size:1rem;">${ACIKLAMA[currentGameType]}</p>
        </div>
    ` : currentGameType === 'satranc' ? `
        <div class="lobby-setting">
          <label>Renk Seçimi:</label>
          <div class="pill-selector" data-name="hostColor">
            ${pill('white', 'Beyaz', true)}${pill('black', 'Siyah')}${pill('random', 'Rastgele')}
          </div>
        </div>
    ` : currentGameType === 'kod-macerasi' ? `
        <div class="lobby-setting">
          <label>Zorluk:</label>
          <div class="pill-selector" data-name="gridSize">
            ${[5,6,7].map(n => pill(n, ZORLUK[n], n === 5)).join('')}
          </div>
        </div>
    ` : `
        <div class="lobby-setting">
          <label>${TR.mp.letterCount}</label>
          <div class="pill-selector" data-name="wordLength">
            ${[3,4,5,6,7,8].map(n => `<button class="pill ${n===5?'active':''}" data-value="${n}">${n}</button>`).join('')}
          </div>
        </div>
        <div class="lobby-setting">
          <label>${TR.mp.turnCount}</label>
          <div class="pill-selector" data-name="maxTurns">
            ${[5,10,15,999].map(n => `<button class="pill ${n===10?'active':''}" data-value="${n}">${n===999?'∞':n}</button>`).join('')}
          </div>
        </div>
    `;

    ekran(`
      <div class="lobby-create">
        <h2>${TR.mp.roomSettings}</h2>
        ${settingsHTML}
        <button class="lobby-btn lobby-btn-create lobby-submit-btn">${TR.mp.create}</button>
        <button class="lobby-back-btn" data-action="back">← ${TR.mp.back}</button>
      </div>`);

    container.querySelectorAll('.pill-selector').forEach(sel => {
      sel.querySelectorAll('.pill').forEach(pill => {
        pill.onclick = () => {
          sel.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
        };
      });
    });

    container.querySelector('.lobby-submit-btn').onclick = () => {
      const secili = (ad) => container.querySelector(`[data-name="${ad}"] .active`)?.dataset.value;
      const ayar = { gameType: currentGameType };
      if (currentGameType === 'satranc') {
        ayar.hostColor = secili('hostColor') || 'white';
        if (ayar.hostColor === 'random') ayar.hostColor = Math.random() < 0.5 ? 'white' : 'black';
      } else if (currentGameType === 'kod-macerasi') {
        ayar.gridSize = parseInt(secili('gridSize'), 10);
      } else if (!ACIKLAMA[currentGameType]) {
        ayar.wordLength = parseInt(secili('wordLength'), 10);
        ayar.maxTurns = parseInt(secili('maxTurns'), 10);
      }
      // Düğme hemen kalkar: ikinci dokunuş ikinci oda açmaz
      showLoading('Oda açılıyor...');
      Multiplayer.on('LOBBY_CREATED', (data) => renderWaitingRoom(data.lobbyId));
      Multiplayer.on('ERROR', (data) => menuyeDon(data.message));
      Multiplayer.send('CREATE_LOBBY', ayar);
    };

    container.querySelector('[data-action="back"]').onclick = renderMainMenu;
  }

  // ── Waiting Room ──
  function renderWaitingRoom(lobbyId) {
    Multiplayer.offAll();
    const ad = localStorage.getItem('mp_name') || 'Oyuncu';
    ekran(`
      <div class="lobby-waiting">
        <h2>${TR.mp.waitingRoom}</h2>
        <div class="lobby-code-box">
          <span class="lobby-code-label" style="font-size:14px">${TR.mp.roomCode}</span>
          <span class="lobby-code">${escapeHTML(lobbyId)}</span>
        </div>
        <div class="lobby-waiting-anim">
          <div class="waiting-dots"><span>.</span><span>.</span><span>.</span></div>
          <p>${TR.mp.waitingForOpponent}</p>
        </div>
        <p class="lobby-nasil" style="margin:0;text-align:center;font-size:1rem;line-height:1.4;color:var(--murekkep-orta);overflow-wrap:anywhere">Arkadaşın <b>${TR.mp.joinRoom}</b> düğmesine bassın. Listede senin adını (<b>${escapeHTML(ad)}</b>) ve bu kodu görecek.</p>
        <button class="lobby-back-btn" data-action="cancel">${TR.mp.cancel}</button>
      </div>`);

    // GAME_START yalnız BURADA dinlenir. PLAYER_JOINED içinde ikinci kez dinlenince oyun kurucuda iki kez
    // kuruluyordu (satrançta rakibin aldığı her taş iki görünüyordu)
    if (HEMEN_BASLAR.includes(currentGameType)) {
      Multiplayer.on('GAME_START', (gameData) => {
        Multiplayer.offAll();
        if (onGameStart) onGameStart(gameData);
      });
    } else {
      Multiplayer.on('PLAYER_JOINED', renderWordSetup);
    }
    // Hızlı Oyun'da bekleyen çocuk başka odaya geçerken yer kapılırsa yeni oda açılır: ekrandaki kod da yenilenir
    Multiplayer.on('LOBBY_CREATED', (data) => renderWaitingRoom(data.lobbyId));
    Multiplayer.on('ERROR', (data) => menuyeDon(data.message));
    Multiplayer.on('OPPONENT_LEFT', () => menuyeDon('Oda kapandı. Yeniden oda açabilirsin.'));

    container.querySelector('[data-action="cancel"]').onclick = () => menuyeDon();
  }

  // ── Lobby List ──
  function renderLobbyList() {
    Multiplayer.offAll();
    const no = ekran(`
      <div class="lobby-list-screen">
        <h2>${TR.mp.availableRooms}</h2>
        <div class="lobby-list-container">
          <div class="lobby-loading">${TR.mp.loading}</div>
        </div>
        <button class="lobby-refresh-btn">${TR.mp.refresh}</button>
        <button class="lobby-back-btn" data-action="back">← ${TR.mp.back}</button>
      </div>`);

    // Dinleyiciler ekran başına BİR kez kurulur: her "Katıl" dokunuşunda eklenince çift dokunan ya da dolu odadan
    // sonra başka oda seçen çocukta oyun iki kez kuruluyordu
    let joinedData = null;
    Multiplayer.on('PLAYER_JOINED', (data) => {
      joinedData = data;
    });
    if (HEMEN_BASLAR.includes(currentGameType)) {
      Multiplayer.on('GAME_START', (gameData) => {
        Multiplayer.offAll();
        if (onGameStart) onGameStart(gameData);
      });
    } else {
      Multiplayer.on('WORD_SETUP', (data) => {
        Multiplayer.offAll();
        doRenderWordSetup(data.wordLength, joinedData?.opponentName || '?');
      });
    }
    let katiliyor = false, sonListe = null;
    const katilKilit = (kapali) => { katiliyor = kapali; container.querySelectorAll('.lobby-join-btn').forEach(b => { b.disabled = kapali; }); };
    const listele = () => Multiplayer.send('LIST_LOBBIES', { gameType: currentGameType });
    Multiplayer.on('ERROR', (data) => { katilKilit(false); showError(data.message); listele(); });

    Multiplayer.on('LOBBY_LIST', (data) => {
      const listContainer = container.querySelector('.lobby-list-container');
      if (!listContainer) return;
      // Liste değişmediyse kartlara dokunulmaz: tam o anda basılan "Katıl" düğmesi parmağın altından kaymaz
      const liste = JSON.stringify([data.lobbies, !!data.hata]);
      if (katiliyor || liste === sonListe) return;
      sonListe = liste;
      if (data.hata || !data.lobbies || data.lobbies.length === 0) {
        listContainer.innerHTML = `<div class="lobby-empty">${data.hata ? 'Odalar gelmedi. İnternetini kontrol et; bağlanınca liste burada açılır.' : TR.mp.noRooms}</div>`;
        return;
      }
      listContainer.innerHTML = data.lobbies.map(l => {
        // Güvenlik (XSS): sayısal lobi alanları Firebase'den gelir ve kuralda doğrulanmıyor → sayıya zorla
        const wordLength = Number(l.wordLength) || 5;
        const maxTurns = Number(l.maxTurns) || 10;
        const ozet = OZET[l.gameType] || (l.gameType === 'kod-macerasi' ? ZORLUK[Number(l.gridSize)] || ZORLUK[6] : wordLength + ' harf · ' + (maxTurns >= 999 ? '∞' : maxTurns) + ' tur');
        // transform:none → üstüne gelince sağa kayan kart, listeyi yana kaydırıyordu; uzun ad da taşmasın
        return `
        <div class="lobby-list-card" style="gap:12px;transform:none">
          <div class="lobby-list-info" style="min-width:0">
            <span class="lobby-list-icon" style="flex:none">${oyunSimgesi(l.gameType)}</span>
            <div style="min-width:0;overflow-wrap:anywhere">
              <strong>${escapeHTML(l.hostName)}</strong>
              <span class="lobby-list-detail" style="font-size:14px">${ozet} · ${escapeHTML(l.id)}</span>
            </div>
          </div>
          <button class="lobby-join-btn" style="flex:none" data-id="${escapeHTML(l.id)}">${TR.mp.join}</button>
        </div>`;
      }).join('');

      listContainer.querySelectorAll('.lobby-join-btn').forEach(btn => {
        btn.onclick = () => {
          katilKilit(true);
          Multiplayer.send('JOIN_LOBBY', { lobbyId: btn.dataset.id });
        };
      });
    });

    listele();
    // Arkadaşının odası, çocuk "Yenile"ye basmadan listeye düşer. Ekran değişince ya da çocuk çıkınca durur
    const yenile = () => setTimeout(() => {
      if (no !== ekranNo || !Multiplayer.isConnected()) return;
      if (!document.hidden && !katiliyor) listele();
      yenile();
    }, LISTE_MS);
    yenile();
    container.querySelector('.lobby-refresh-btn').onclick = () => { sonListe = null; listele(); };
    container.querySelector('[data-action="back"]').onclick = () => menuyeDon();
  }

  // ── Quick Play ──
  function doQuickPlay() {
    Multiplayer.offAll();
    showLoading(TR.mp.searching);

    let joinedData = null;
    Multiplayer.on('LOBBY_CREATED', (data) => {
      if (data.quickPlay) renderWaitingRoom(data.lobbyId);
    });
    Multiplayer.on('PLAYER_JOINED', (data) => {
      joinedData = data;
    });
    if (HEMEN_BASLAR.includes(currentGameType)) {
      Multiplayer.on('GAME_START', (gameData) => {
        Multiplayer.offAll();
        if (onGameStart) onGameStart(gameData);
      });
    } else {
      Multiplayer.on('WORD_SETUP', (data) => {
        Multiplayer.offAll();
        doRenderWordSetup(data.wordLength, joinedData?.opponentName || '?');
      });
    }
    // Dolu ya da kapanmış odayı Multiplayer kendisi geçer; buraya düşen hata ağ hatasıdır: durmadan yeniden denemek yerine söylenir
    Multiplayer.on('ERROR', (data) => menuyeDon(data.message));
    Multiplayer.send('QUICK_PLAY', { gameType: currentGameType });
  }

  // ── Word Setup ──
  // Called when PLAYER_JOINED is received. WORD_SETUP arrives immediately after.
  function renderWordSetup(joinData) {
    Multiplayer.offAll();

    Multiplayer.on('WORD_SETUP', (data) => {
      doRenderWordSetup(data.wordLength, joinData.opponentName);
    });

    // Also listen for the case where we ARE the joiner and WORD_SETUP came bundled
    // Show a loading state while waiting
    showLoading(TR.mp.loading);
  }

  function doRenderWordSetup(rawWordLength, opponentName) {
    Multiplayer.offAll();
    // Güvenlik (XSS): wordLength Firebase'deki lobiden gelir, kuralda doğrulanmıyor → tam sayıya zorla
    // ve lobi seçeneği aralığına (3-8 harf) sıkıştır: Array(1e9) / negatif uzunluk DOM'u kilitlemesin
    const wordLength = Math.min(Math.max(parseInt(rawWordLength, 10) || 5, 3), 8);
    const no = ekran(`<div class="word-setup" data-oyun="${escapeHTML(currentGameType)}"></div>`);
    // Ekranı çizen: oyunun kendisi (LobiEk) ya da aşağıdaki sade ekran. Döner: { hata, kabul, soz, yoket }
    const yazma = (ek().yazma || sadeYazma)(container.querySelector('.word-setup'), {
      harf: wordLength,
      ad: opponentName || '?',
      gonder: (word) => Multiplayer.send('SET_WORD', { word })
    });

    Multiplayer.on('WORD_ACCEPTED', () => yazma.kabul(TR.mp.wordAccepted));

    Multiplayer.on('OPPONENT_READY', () => yazma.soz(TR.mp.opponentReady));

    Multiplayer.on('GAME_START', (data) => {
      Multiplayer.offAll();
      yazma.yoket();
      if (onGameStart) onGameStart(data);
    });

    Multiplayer.on('ERROR', (data) => yazma.hata(data.message));

    Multiplayer.on('OPPONENT_LEFT', () => {
      showError(TR.mp.opponentLeft);
      // Bu iki saniyede ana sayfaya dönüp başka oyun açan çocuğun ekranına menü çizilmesin
      setTimeout(() => { if (no === ekranNo && container.querySelector('.word-setup')) menuyeDon(); }, 2000);
    });
  }

  /** Oyunun kendi ekranı yoksa: kutular, klavye, "Gönder". kok: .word-setup */
  function sadeYazma(kok, { harf: wordLength, ad, gonder: yolla }) {
    let currentWord = '';
    kok.innerHTML = `
        <h2>${TR.mp.writeWord}</h2>
        <p class="word-setup-info">${TR.mp.writeWordDesc.replace('{n}', wordLength)}</p>
        <p class="word-setup-opponent">${TR.mp.opponent}: <strong>${escapeHTML(ad)}</strong></p>
        <div class="word-boxes">${Array(wordLength).fill('<div class="word-box"></div>').join('')}</div>
        <div class="word-klavye"></div>
        <div class="word-gir"></div>
        <div class="word-setup-status" role="status"></div>`;

    const boxes = kok.querySelectorAll('.word-box');
    const statusEl = kok.querySelector('.word-setup-status');

    // Harf klavyesi (js/harf-klavyesi.js, games.json `files`): ekran değişince kendini kapatır
    const klavye = window.HarfKlavyesi.kur(kok.querySelector('.word-klavye'), {
      gir: TR.mp.send,
      girKabi: kok.querySelector('.word-gir'),
      onHarf: (h) => { if (currentWord.length < wordLength) { currentWord += h; updateBoxes(); } },
      onSil: () => { currentWord = currentWord.slice(0, -1); updateBoxes(); },
      onGir: gonder
    });
    const submitBtn = klavye.girDugme;
    submitBtn.className = 'lobby-btn lobby-btn-create lobby-submit-btn';

    function updateBoxes() {
      boxes.forEach((b, i) => {
        b.textContent = currentWord[i] || '';
        b.classList.toggle('filled', !!currentWord[i]);
      });
      klavye.girAcik(currentWord.length === wordLength);
      if (statusEl.classList.contains('error')) durum('');      // uyarı eski kelimeyi anlatıyordu
    }
    updateBoxes();

    // Öneri yalnız kelime gönderilmemişken konur (düğme hâlâ "Gönder" derken)
    if (harfLobisi()) harfLobisi().yaz(container.querySelector('.word-setup'), { uzunluk: wordLength, koy: (k) => { if (submitBtn.textContent === TR.mp.send) { currentWord = k; updateBoxes(); } } });

    // Kelime gidince klavye kapanır: kutudaki yazı rakibin aradığı kelimeyle aynı kalır
    function gonder() {
      if (currentWord.length !== wordLength) return;
      klavye.kapat(true);
      submitBtn.textContent = TR.mp.waiting;
      yolla(currentWord);
    }
    function durum(metin, sinif) { statusEl.textContent = metin; statusEl.className = 'word-setup-status' + (sinif ? ' ' + sinif : ''); }
    return {
      kabul: (metin) => durum(metin, 'accepted'),
      soz: (metin) => durum(metin, statusEl.classList.contains('accepted') ? 'accepted' : ''),
      hata: (metin) => { durum(metin, 'error'); klavye.kapat(false); submitBtn.textContent = TR.mp.send; },
      yoket: () => klavye.yoket()
    };
  }

  // ── Helpers ──
  /** Bekleme ekranı; "Vazgeç" her zaman vardır. Döner: ekran numarası */
  function showLoading(msg) {
    const no = ekran(`
      <div class="lobby-loading-screen">
        <div class="waiting-dots"><span>.</span><span>.</span><span>.</span></div>
        <p>${msg}</p>
        <button class="lobby-back-btn">Vazgeç</button>
      </div>`);
    container.querySelector('.lobby-back-btn').onclick = () => menuyeDon();
    return no;
  }

  function showError(msg) {
    const existing = container.querySelector('.lobby-error-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'lobby-error-toast';
    toast.setAttribute('role', 'alert');
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 5000);      // okumayı yeni öğrenen çocuk da bitirsin
  }

  function getTurkishKeyboard() { return TURKISH_KEYBOARD; }

  return { show, hide, getTurkishKeyboard };
})();
