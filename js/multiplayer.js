/* ── Multiplayer Connection Manager (Firebase RTDB) ── */
const Multiplayer = (() => {
  let playerId = null;
  let playerName = 'Oyuncu';
  let currentLobbyId = null;
  let currentRole = null; // 'host' | 'guest'
  let connected = false;
  const handlers = new Map();
  let lobbyRef = null;
  let lobbyListener = null;
  let messagesRef = null;
  let messagesListener = null;
  // Lobi-içi presence: rakibin GRACEFUL ayrılışı değil, ÇÖKME/sekme-kapama tespiti için.
  let connectedRef = null;
  let connectedListener = null;
  let myPresenceRef = null;
  let oppEverSeen = false;
  const STALE_LOBBY_MS = 60 * 60 * 1000;   // listede gösterilecek en eski WAITING oda
  const HOST_ABSENT_MS = 20000;          // misafir katıldıktan sonra host presence bekleme süresi
  let oppGoneTimer = null;
  const LOBBY_GRACE_MS = 10000; // rakip presence'ı bu kadar süre yoksa "ayrıldı" (kısa blip'leri tolere et)
  const YANIT_MS = 12000;       // sunucu bu sürede yanıt vermezse iş bırakılır: SDK çevrimdışıyken yazıyı süresiz bekletir
  const KOLLA_MS = 4000;        // Hızlı Oyun'da bekleyen çocuk başka odalara bu aralıkla bakar
  // İş sırası: her oda işi (kur, katıl, hızlı oyun, çık) bunu artırır. Yavaş ağda geç dönen eski iş kendi numarasını
  // tutmadığını görür ve arkasını toplar; çocuk çoktan başka ekrandayken onu maça sokmaz, geride oda bırakmaz
  let islem = 0;
  let odaDurumu = null;         // dinlenen odanın son durumu
  let tasiniyor = false;        // Hızlı Oyun: kendi odamı ben kapatıyorum, "oda silindi" sayılmaz
  let agAcik = false;           // .info/connected
  let birKezBaglandi = false;
  let saatFarki = 0;            // sunucu saati − cihaz saati (ms): tabletin saati yanlışsa bütün odalar "eski" görünüyordu
  let agRef = null;
  let durumIzleyen = null;

  // Benzersiz oyuncu ID oluştur
  function generatePlayerId() {
    return 'P' + Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
  }

  // ── Bağlantı ──

  /** Bağlantı ya da oda değişince haber verir: { acik, odada }. offAll() bunu silmez. */
  function durumIzle(fn) { durumIzleyen = fn; }
  function durumBildir() {
    if (durumIzleyen) durumIzleyen({ acik: agAcik && navigator.onLine !== false, odada: !!currentLobbyId });
  }

  function agIzle() {
    if (agRef) return;
    agRef = db.ref('.info/connected');
    agRef.on('value', (snap) => {
      agAcik = snap.val() === true;
      if (agAcik) birKezBaglandi = true;
      durumBildir();
    });
    db.ref('.info/serverTimeOffset').on('value', (snap) => { saatFarki = Number(snap.val()) || 0; });
    window.addEventListener('online', durumBildir);
    window.addEventListener('offline', durumBildir);
  }

  function sureli(soz) {
    let saat;
    const dolu = new Promise((_, red) => { saat = setTimeout(() => red(new Error('Sunucu yanıt vermedi')), YANIT_MS); });
    return Promise.race([soz, dolu]).finally(() => clearTimeout(saat));
  }

  function agBekle() {
    let ref, dinleyici;
    const acildi = new Promise((coz) => {
      ref = db.ref('.info/connected');
      dinleyici = ref.on('value', (snap) => { if (snap.val() === true) coz(); });
    });
    return sureli(acildi).finally(() => ref.off('value', dinleyici));
  }

  // Sunucuya gerçekten bağlanınca çözülür. Bağlantı yoksa reddeder ('baglanti'); beklerken çocuk çıktıysa 'iptal'
  async function connect() {
    if (!db) throw new Error('baglanti');
    const no = ++islem;
    agIzle();
    if (!agAcik) {
      // Kopmuş bağlantıda SDK'nın bir sonraki denemesi dakikalar sonra olabilir: çocuk dokununca hemen denensin
      if (birKezBaglandi && db.goOffline) { db.goOffline(); db.goOnline(); }
      let oldu = true;
      try { await agBekle(); } catch (e) { oldu = false; }
      if (no !== islem) throw new Error('iptal');
      if (!oldu) throw new Error('baglanti');
    }
    if (!playerId) playerId = generatePlayerId();
    connected = true;
    // Presence sistemi
    const presenceRef = db.ref('players/' + playerId);
    presenceRef.set({ name: playerName, online: true, lastSeen: firebase.database.ServerValue.TIMESTAMP });
    presenceRef.onDisconnect().remove();
    emit('WELCOME', { playerId });
  }

  function disconnect() {
    leaveLobby();
    if (playerId) {
      db.ref('players/' + playerId).remove();
    }
    connected = false;
    playerId = null;
  }

  // Mesaj gönderme (RTDB üzerinden)
  function send(type, payload = {}) {
    const action = { type, ...payload };
    switch (type) {
      case 'SET_NAME': return setName(payload.name);
      case 'CREATE_LOBBY': return createLobby(payload);
      case 'LIST_LOBBIES': return listLobbies(payload.gameType);
      case 'JOIN_LOBBY': return joinLobby(payload.lobbyId);
      case 'QUICK_PLAY': return quickPlay(payload.gameType);
      case 'SET_WORD': return setWord(payload.word);
      case 'GUESS_WORD': return guessWord(payload.guess);
      case 'GUESS_LETTER': return guessLetter(payload.letter);
      case 'SUBMIT_SEQUENCE': return submitSequence(payload.sequence);
      case 'SUBMIT_MOVE': return submitMove(payload.move);
      case 'CHESS_MOVE': return chessMove(payload);
      case 'PENALTY_SHOOT': return penaltyShoot(payload.zone);
      case 'PENALTY_KEEPER': return penaltyKeeper(payload.zone);
      case 'AB_UPDATE': return abUpdate(payload);
      case 'LEAVE_LOBBY': return leaveLobby();
      default: console.warn('Unknown message type:', type);
    }
  }

  // Event handlers
  function on(type, callback) {
    if (!handlers.has(type)) handlers.set(type, []);
    handlers.get(type).push(callback);
  }

  function off(type, callback) {
    if (!handlers.has(type)) return;
    if (callback) {
      const cbs = handlers.get(type);
      const i = cbs.indexOf(callback);
      if (i >= 0) cbs.splice(i, 1);
    } else {
      handlers.delete(type);
    }
  }

  function offAll() {
    handlers.clear();
  }

  function emit(type, data = {}) {
    const cbs = handlers.get(type);
    if (cbs) cbs.forEach(cb => cb(data));
  }

  function isConnected() { return connected; }
  function getPlayerId() { return playerId; }

  // ── İşlem Fonksiyonları ──

  function setName(name) {
    if (name && typeof name === 'string') {
      playerName = name.trim().slice(0, 20);
      if (playerId) db.ref('players/' + playerId + '/name').set(playerName);
    }
    emit('NAME_SET', { name: playerName });
  }

  function trUpper(s) { return s.toLocaleUpperCase('tr-TR'); }

  function genLobbyCode() {
    const chars = 'ABCDEFGHJKLMNPRSTUVYZ';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  // ── Lobi İşlemleri ──

  /** Oda kurar. Döner: kuruldu mu. ek: LOBBY_CREATED ile gidecek ek bilgi */
  async function createLobby(opts, no = ++islem, ek = {}) {
    const lobbyId = genLobbyCode();
    const { gameType } = opts;

    let lobbyData;
    if (gameType === 'kod-macerasi') {
      const gridSize = [5,6,7].includes(parseInt(opts.gridSize)) ? parseInt(opts.gridSize) : 6;
      const totalRounds = 3;
      // 3 tur icin 6 puzzle uret (her tur host+guest icin ayri)
      const genPuzzle = (typeof KodMacerasiCore !== 'undefined')
        ? (s) => KodMacerasiCore.generateComplexPuzzle(s)
        : (s) => generateKodPuzzle(s, 2);
      const rounds = {};
      for (let r = 1; r <= totalRounds; r++) {
        const hp = genPuzzle(gridSize);
        const gp = genPuzzle(gridSize);
        rounds[r] = {
          hostPuzzle: hp, guestPuzzle: gp,
          hostRobotPos: { x: hp.start.x, y: hp.start.y },
          guestRobotPos: { x: gp.start.x, y: gp.start.y },
          hostFinished: false, guestFinished: false, winner: null
        };
      }
      lobbyData = {
        id: lobbyId, gameType, gridSize, totalRounds,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING', currentRound: 1,
        hostScore: 0, guestScore: 0,
        rounds,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else if (gameType === 'penalti-mp') {
      lobbyData = {
        id: lobbyId, gameType,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING',
        currentRound: 1, currentShooter: 'host',
        hostScore: 0, guestScore: 0,
        hostShots: [], guestShots: [],
        pendingShot: null, pendingKeeper: null,
        isSuddenDeath: false,
        winner: null,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else if (gameType === 'ates-buz') {
      lobbyData = {
        id: lobbyId, gameType,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING', level: 1,
        positions: { host: {x:0,y:0}, guest: {x:0,y:0} },
        buttons: {},
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else if (gameType === 'hava-hokeyi') {
      lobbyData = {
        id: lobbyId, gameType,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING',
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else if (gameType === 'zipla-topla-coop') {
      lobbyData = {
        id: lobbyId, gameType,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING', level: 1,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else if (gameType === 'satranc') {
      const hostColor = opts.hostColor || (Math.random() < 0.5 ? 'white' : 'black');
      lobbyData = {
        id: lobbyId, gameType,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING', hostColor,
        fen: ChessEngine.START_FEN,
        currentTurn: 'white',
        moves: [], lastMove: null,
        winner: null, winReason: null,
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    } else {
      const wordLength = Math.min(Math.max(parseInt(opts.wordLength) || 5, 3), 8);
      const maxTurns = [5,10,15,999].includes(parseInt(opts.maxTurns)) ? parseInt(opts.maxTurns) : 10;
      lobbyData = {
        id: lobbyId, gameType, wordLength, maxTurns,
        hostId: playerId, hostName: playerName, guestId: null, guestName: null,
        state: 'WAITING',
        hostWord: null, guestWord: null,
        currentTurn: 'host', turnNumber: 0,
        hostGuesses: [], guestGuesses: [],
        hostRevealed: [], guestRevealed: [],
        hostGuessedWord: false, guestGuessedWord: false,
        ...(gameType === 'harf-tahmin' ? { hostKural: HARF_KURALI } : {}),
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
    }

    const ref = db.ref('lobbies/' + lobbyId);
    try {
      await sureli(ref.set(lobbyData));
    } catch (err) {
      ref.remove().catch(() => {});      // geç giden yazı geride oda bırakmasın
      if (no !== islem) return false;
      console.error('[Multiplayer] createLobby failed:', err);
      emit('ERROR', { code: 'CREATE_FAILED', message: 'Oda oluşturulamadı. Bağlantıyı kontrol edip tekrar deneyin.' });
      return false;
    }
    if (no !== islem) { ref.remove().catch(() => {}); return false; }      // oda kurulurken çocuk çıktı
    currentLobbyId = lobbyId;
    currentRole = 'host';
    listenToLobby(lobbyId);
    emit('LOBBY_CREATED', { lobbyId, lobby: lobbyData, ...ek });
    return true;
  }

  // Bekleyen oda canlı mı: host presence'ı var (Firebase boş düğümü siler → presence yoksa host gitmiş) ve 1 saatten yeni
  function isLobbyAlive(lobby, now) {
    if (typeof lobby.createdAt === 'number' && now - lobby.createdAt > STALE_LOBBY_MS) return false;
    if (!lobby.presence || !lobby.presence.host) return false;
    return true;
  }

  /** Bu oyunun katılınabilir odaları, eskiden yeniye. Kurucusu gitmiş (sekmeyi kapatmış) ve 1 saatten eski oda girmez. */
  async function bekleyenOdalar(gameType) {
    const snapshot = await sureli(db.ref('lobbies').orderByChild('state').equalTo('WAITING').once('value'));
    const list = [];
    const now = Date.now() + saatFarki;
    snapshot.forEach(child => {
      const lobby = child.val();
      if ((!gameType || lobby.gameType === gameType) && isLobbyAlive(lobby, now)) list.push(lobby);
    });
    return list.sort((a, b) => (eskidir(a, b) ? -1 : 1));
  }
  const eskidir = (a, b) => (a.createdAt || 0) - (b.createdAt || 0) < 0 || (a.createdAt === b.createdAt && a.id < b.id);

  async function listLobbies(gameType) {
    let odalar;
    try {
      odalar = await bekleyenOdalar(gameType);
    } catch (e) {
      return emit('LOBBY_LIST', { lobbies: [], hata: true });
    }
    emit('LOBBY_LIST', {
      lobbies: odalar.map((lobby) => {
        const item = { id: lobby.id, gameType: lobby.gameType, hostName: lobby.hostName || 'Bilinmiyor' };
        if (lobby.gameType === 'kod-macerasi') {
          item.gridSize = lobby.gridSize;
          item.totalRounds = lobby.totalRounds;
        } else {
          item.wordLength = lobby.wordLength;
          item.maxTurns = lobby.maxTurns;
        }
        return item;
      })
    });
  }

  // Oda dolunca kelime yazma ekranına geçen oyunlar; ötekilerde maç hemen başlar
  const KELIME_OYUNU = ['kelime-tahmin', 'harf-tahmin'];

  /** GAME_START ile oyuna giden bilgi (kurucu ve katılan için aynı yerden) */
  function macVerisi(lobby, rol, lobbyId) {
    const kurucu = rol === 'host';
    const veri = { yourRole: rol, opponentName: kurucu ? lobby.guestName : lobby.hostName, gameType: lobby.gameType };
    if (['ates-buz', 'hava-hokeyi', 'zipla-topla-coop'].includes(lobby.gameType)) veri.lobbyId = lobbyId;
    if (['ates-buz', 'zipla-topla-coop'].includes(lobby.gameType)) veri.level = lobby.level || 1;
    if (lobby.gameType === 'satranc') { veri.fen = lobby.fen; veri.hostColor = lobby.hostColor; }
    if (lobby.gameType === 'kod-macerasi') {
      const round = lobby.rounds[lobby.currentRound];
      Object.assign(veri, {
        gridSize: lobby.gridSize, totalRounds: lobby.totalRounds, currentRound: lobby.currentRound,
        myPuzzle: kurucu ? round.hostPuzzle : round.guestPuzzle, myRobotPos: kurucu ? round.hostRobotPos : round.guestRobotPos,
        opPuzzle: kurucu ? round.guestPuzzle : round.hostPuzzle, opRobotPos: kurucu ? round.guestRobotPos : round.hostRobotPos,
        hostScore: lobby.hostScore, guestScore: lobby.guestScore
      });
    }
    return veri;
  }

  function macaBaslat(lobby, rol, lobbyId) {
    emit('PLAYER_JOINED', { opponentName: rol === 'host' ? lobby.guestName : lobby.hostName, role: rol });
    if (KELIME_OYUNU.includes(lobby.gameType)) emit('WORD_SETUP', { wordLength: lobby.wordLength });
    else emit('GAME_START', macVerisi(lobby, rol, lobbyId));
  }

  const KATILMA_HATASI = {
    LOBBY_NOT_FOUND: 'Bu oda kapanmış. Başka bir oda seç.',
    LOBBY_FULL: 'Bu odaya senden önce biri katıldı',
    JOIN_FAILED: 'Odaya katılınamadı, tekrar dene'
  };

  /**
   * Odaya katılır. Koltuk ve durum TEK işlemde (bütün oda üstünde transaction) alınır: iki çocuk aynı anda dokunursa biri
   * alır, kapanmış oda yarım kayıtla yeniden doğmaz, kurucusu gitmiş odada boş maç başlamaz. Alanlar eskisiyle aynıdır.
   * Döner: null (katıldı ya da iş iptal oldu) | hata kodu
   */
  async function odayaKatil(lobbyId, no) {
    const ref = db.ref('lobbies/' + lobbyId);
    const ben = playerId;
    let neden = 'LOBBY_NOT_FOUND';
    const soz = ref.transaction((oda) => {
      if (no !== islem) { neden = 'JOIN_FAILED'; return undefined; }
      neden = 'LOBBY_NOT_FOUND';
      if (!oda) return null;      // ilk deneme boş önbellekle gelir; null dönmezse SDK sunucuya hiç sormaz
      if (oda.state !== 'WAITING' || !oda.presence || !oda.presence.host) return undefined;
      if (oda.guestId && oda.guestId !== ben) { neden = 'LOBBY_FULL'; return undefined; }
      neden = null;
      return Object.assign({}, oda, { guestId: ben, guestName: playerName, state: KELIME_OYUNU.includes(oda.gameType) ? 'WORD_SETUP' : 'PLAYING' },
        oda.gameType === 'harf-tahmin' ? { guestKural: HARF_KURALI } : {});
    }, undefined, false);
    // Koltuk alındı ama çocuk o arada çıktı: oda kapanır, kurucu boş maçta beklemez
    soz.then((s) => {
      if (s.committed && !neden && no !== islem) ref.transaction((oda) => (!oda || oda.guestId === ben ? null : undefined), undefined, false).catch(() => {});
    }, () => {});

    let sonuc;
    try {
      sonuc = await sureli(soz);
    } catch (e) {
      if (no !== islem) return null;
      islem++;                    // geç onaylanırsa yukarıdaki geri alma çalışsın
      return 'JOIN_FAILED';
    }
    if (no !== islem) return null;
    if (neden || !sonuc.committed) return neden || 'JOIN_FAILED';

    currentLobbyId = lobbyId;
    currentRole = 'guest';
    // Host presence'ı hiç görünmezse (sekmeyi katılımdan önce kapatmış) misafir sonsuza dek
    // beklemesin: 20 sn içinde presence gelmezse "rakip ayrıldı"
    setTimeout(() => {
      // lobbyRef: dinleme sürüyorsa. "Rakip ayrıldı" zaten dendiyse ya da maç bittiyse ikinci kez denmez
      if (lobbyRef && currentLobbyId === lobbyId && currentRole === 'guest' && !oppEverSeen) {
        emit('OPPONENT_LEFT', { reason: 'host_absent' });
        stopListening();
      }
    }, HOST_ABSENT_MS);
    listenToLobby(lobbyId);
    macaBaslat(sonuc.snapshot.val(), 'guest', lobbyId);
    return null;
  }

  async function joinLobby(lobbyId) {
    const code = await odayaKatil(lobbyId, ++islem);
    if (code) emit('ERROR', { code, message: KATILMA_HATASI[code] });
  }

  async function quickPlay(gameType, no = ++islem) {
    let odalar;
    try {
      odalar = await bekleyenOdalar(gameType);
    } catch (e) {
      if (no === islem) emit('ERROR', { code: 'JOIN_FAILED', message: KATILMA_HATASI.JOIN_FAILED });
      return;
    }
    for (const oda of odalar) {
      if (no !== islem) return;
      const code = await odayaKatil(oda.id, no);
      if (!code) return;
      if (code === 'JOIN_FAILED') return emit('ERROR', { code, message: KATILMA_HATASI[code] });
      // dolmuş ya da kapanmış: sıradakine bak
    }
    if (no !== islem) return;
    // Boş oda yok: kendi odamı açarım
    const ayar = { gameType };
    if (gameType === 'kod-macerasi') ayar.gridSize = 6;
    else if (gameType === 'satranc') ayar.hostColor = Math.random() < 0.5 ? 'white' : 'black';
    // Harf Tahmin'de 15: 10 hakta küçük çocukların maçlarının çoğu kelime açılmadan bitiyordu
    else if (KELIME_OYUNU.includes(gameType)) { ayar.wordLength = 5; ayar.maxTurns = gameType === 'harf-tahmin' ? 15 : 10; }
    if (await createLobby(ayar, no, { quickPlay: true })) odalariKolla(gameType, no, currentLobbyId);
  }

  // İki çocuk aynı anda "Hızlı Oyun"a basınca ikisi de "boş oda yok" yanıtını alıp birer oda açıyor, ikisi de öyle kalıyordu.
  // Bekleyen çocuk ara ara bakar: kendisininkinden ESKİ bir oda varsa kendi odasını kapatıp ona katılır. Kural tek yönlüdür,
  // ikisi birden taşınmaz. Daha YENİ oda üç bakışta da duruyorsa kurucusu taşınmıyor demektir ("Oda Oluştur"dan açılmış): ona da gidilir.
  function odalariKolla(gameType, no, benim) {
    const goruldu = {};
    const bak = async () => {
      if (no !== islem || currentLobbyId !== benim || odaDurumu !== 'WAITING') return;
      let odalar = [];
      try { odalar = await bekleyenOdalar(gameType); } catch (e) { /* ağ yavaş: sonra yine bakılır */ }
      if (no !== islem || currentLobbyId !== benim || odaDurumu !== 'WAITING') return;
      const ben = odalar.find((o) => o.id === benim);
      const hedef = ben && odalar.find((o) => o.id !== benim && (eskidir(o, ben) || (goruldu[o.id] = (goruldu[o.id] || 0) + 1) >= 3));
      if (hedef && await kendiOdamiKapat(benim)) {
        if (no === islem) quickPlay(gameType, no);
        return;
      }
      setTimeout(bak, KOLLA_MS);
    };
    setTimeout(bak, 1000);
  }

  /** Bekleyen kendi odamı kapatır; tam o anda biri katıldıysa kapatmaz (false) */
  async function kendiOdamiKapat(lobbyId) {
    tasiniyor = true;
    let kapandi = false;
    try {
      const s = await sureli(db.ref('lobbies/' + lobbyId).transaction((oda) => (!oda || (oda.state === 'WAITING' && !oda.guestId) ? null : undefined), undefined, false));
      kapandi = s.committed;
    } catch (e) { /* kapanmadı: odada kalınır */ }
    tasiniyor = false;
    if (kapandi && currentLobbyId === lobbyId) {
      stopListening();
      currentLobbyId = null;
      currentRole = null;
    }
    return kapandi;
  }

  // ── Kelime/Harf Tahmin ──
  // Olay ve alan sözleşmesi, eski sürümle uyum: tests/tahmin-ag-motor.mjs başlığı.

  // Harf Tahmin'in yeni kuralı: yalnız YANLIŞ harf hak yer; kurucu önce bitirirse katılan son sırasını oynar. Yalnız iki taraf da
  // odaya bu numarayı yazdıysa geçerlidir: eski sürümü açık kalmış çocukla eski kural oynanır, iki ekran aynı şeyi görür
  const HARF_KURALI = 2;
  const yeniHarfKurali = (lobby) => lobby.gameType === 'harf-tahmin' && Number(lobby.hostKural) >= 2 && Number(lobby.guestKural) >= 2;

  const dizi = (v) => Object.values(v || {});      // Firebase boş diziyi saklamaz
  const oteki = (rol) => (rol === 'host' ? 'guest' : 'host');
  /** Harf Tahmin: kelimenin neresinde ünlü var (yuvarlak ampul). Olaya kelime değil yalnız bu yazılır */
  const unluYeri = (kelime) => Array.from(String(kelime || '')).slice(0, 8).map((h) => 'AEIİOÖUÜ'.includes(h));
  const temizle = (s) => trUpper(String(s || '').trim());

  // ── Süzgeç: tanımadığı çocuğun ekranına yalnız temiz listedeki sözcük çıkar (js/sozcuk-bankasi.js) ──
  const banka = () => window.SozcukBankasi || null;
  /** Banka "evet" demiyorsa (ya da hiç inmediyse) hayır */
  const gosterilir = (kelime) => !!(kelime && banka() && banka().gosterilebilir(kelime) === true);
  const ortu = (kelime) => '•'.repeat(Math.min(String(kelime || '').length, 8));
  const olmazSozu = (kelime) => (banka() && banka().olmazSozu ? banka().olmazSozu(kelime) : 'Bunu listemizde bulamadık, başka dene.');

  /** Geniş liste hâlâ iniyorsa kısa süre beklenir; inmezse yalnız bankadaki sözcükler geçer */
  function bankaBekle() {
    if (!banka() || !banka().hazirla) return Promise.resolve();
    return Promise.race([Promise.resolve(banka().hazirla()).catch(() => {}), new Promise((coz) => { setTimeout(coz, 4000); })]);
  }

  /** Listede olmayan tahmin hak yemez. Liste inmediyse ya da saklanan sözcük listede yoksa (eski sürüm) denetim kalkar: yoksa hiç bulunamazdı */
  function tahminOlur(tahmin, gizli) {
    const b = banka();
    if (!b || tahmin === gizli || b.gecerliMi(gizli) === false) return true;
    const gecerli = b.gecerliMi(tahmin);
    return gecerli === null || (gecerli === true && gosterilir(tahmin));
  }

  async function setWord(word) {
    const oda = currentLobbyId, ben = currentRole;
    if (!oda) return;
    const kelime = temizle(word);
    if (!gosterilir(kelime)) await bankaBekle();
    if (oda !== currentLobbyId) return;      // beklerken çocuk çıktı
    if (!gosterilir(kelime)) return emit('ERROR', { code: 'WORD_NOT_LISTED', message: olmazSozu(kelime) });

    const ref = db.ref('lobbies/' + oda);
    await ref.child(ben + 'Word').set(kelime);
    emit('WORD_ACCEPTED', {});

    // İki kelime de girildiyse maç başlar. İkisi aynı anda yazınca iki taraf da başlatır: geç gelen yazı, o arada oynanmış
    // hamlenin sırasını geri almasın diye currentTurn yazılmaz (oda zaten 'host' ile kurulur)
    const lobby = (await ref.once('value')).val();
    if (lobby && lobby.state === 'WORD_SETUP' && lobby.hostWord && lobby.guestWord) {
      await ref.update({ state: 'PLAYING', turnNumber: 1 });
    }
  }

  /** Sıra bu çocuktaysa odanın o anki hâli; değilse null (sıra ötekindeyse söylenir) */
  async function siradaki() {
    const oda = currentLobbyId, ben = currentRole;
    if (!oda) return null;
    const ref = db.ref('lobbies/' + oda);
    const lobby = (await ref.once('value')).val();
    if (!lobby || lobby.state !== 'PLAYING' || oda !== currentLobbyId) return null;      // rakip çıktı, oda silindi ya da maç bitti
    if (lobby.currentTurn !== ben) {
      emit('ERROR', { code: 'NOT_YOUR_TURN', message: 'Senin sıran değil' });
      return null;
    }
    const o = oteki(ben);
    return { ref, lobby, ben, o, gizli: String(lobby[o + 'Word'] || ''), benim: dizi(lobby[ben + 'Guesses']), onun: dizi(lobby[o + 'Guesses']) };
  }

  /** Sırayı karşıya geçirir */
  function siraVer(updates, lobby, kime) {
    updates.currentTurn = kime;
    if (kime === 'host') updates.turnNumber = (lobby.turnNumber || 0) + 1;
  }
  const bitir = (updates, kazanan) => Object.assign(updates, { state: 'FINISHED', winner: kazanan });

  async function guessWord(guess) {
    const s = await siradaki();
    if (!s) return;
    const { ref, lobby, ben, o, gizli, benim, onun } = s;
    const tahmin = temizle(guess);
    if (!tahminOlur(tahmin, gizli)) return emit('ERROR', { code: 'INVALID_GUESS', message: olmazSozu(tahmin) });

    const bildi = tahmin === gizli, oBildi = !!lobby[o + 'GuessedWord'];
    benim.push({ guess: tahmin, results: harfDurumu(tahmin, gizli) });
    const updates = { [ben + 'Guesses']: benim };
    if (bildi) updates[ben + 'GuessedWord'] = true;

    if (bildi && oBildi) bitir(updates, 'draw');
    // Hep kurucu başlar: önce o bulursa katılan son hakkını oynar. Eski sürüm de bu odayı doğru bitirir (öteki bulmuşsa ilk tahminde biter)
    else if (bildi && ben === 'host' && onun.length < benim.length) siraVer(updates, lobby, o);
    else if (bildi) bitir(updates, ben);
    else if (oBildi) bitir(updates, o);
    else if (benim.length >= lobby.maxTurns && onun.length >= lobby.maxTurns) bitir(updates, 'draw');
    else siraVer(updates, lobby, o);

    await ref.update(updates);
  }

  async function guessLetter(letter) {
    const s = await siradaki();
    if (!s) return;
    const { ref, lobby, ben, o, gizli, benim, onun } = s;
    const harf = temizle(letter);
    if (harf.length !== 1) return;
    if (benim.some((g) => g.letter === harf)) {
      return emit('ERROR', { code: 'ALREADY_GUESSED', message: 'Bu harfi zaten tahmin ettin' });
    }

    const yeni = yeniHarfKurali(lobby), positions = yerler(harf, gizli), hit = positions.length > 0;
    benim.push({ letter: harf, hit, positions });
    const acilan = acikYerler(benim, gizli);
    const updates = { [ben + 'Guesses']: benim, [ben + 'Revealed']: acilan };

    const hepsi = acilan.length >= gizli.length, oHepsi = !!lobby[o + 'GuessedWord'];
    const hakkiBitti = harcanan(benim, yeni) >= lobby.maxTurns, onunHakkiBitti = harcanan(onun, yeni) >= lobby.maxTurns;
    if (hepsi) updates[ben + 'GuessedWord'] = true;

    if (hepsi && oHepsi) bitir(updates, 'draw');
    else if (hepsi && yeni && ben === 'host' && !onunHakkiBitti) siraVer(updates, lobby, o);      // katılan son sırasını oynar
    else if (hepsi) bitir(updates, ben);
    else if (oHepsi) { if (!yeni || !hit) bitir(updates, o); }      // son sıra: doğru bildikçe sürer
    else if (hakkiBitti && onunHakkiBitti) {
      // Çok harf açan kazanır. Kendi harflerim ŞİMDİ sayılır: odadaki kayıt bu tahminden öncekidir (yanlış kazanan buradan çıkıyordu)
      const fark = acilan.length - acikYerler(onun, String(lobby[ben + 'Word'] || '')).length;
      bitir(updates, fark > 0 ? ben : fark < 0 ? o : 'draw');
    } else if (!hit && !(yeni && onunHakkiBitti)) siraVer(updates, lobby, o);      // doğru harfte sıra sürer; hakkı biten bekler

    await ref.update(updates);
  }

  // ── Tahminlerden okunanlar (iki tarafta aynı hesap) ──
  const yerler = (harf, kelime) => [...kelime].flatMap((h, i) => (h === harf ? [i] : []));
  const acikYerler = (tahminler, kelime) => [...kelime].flatMap((h, i) => (tahminler.some((g) => g.letter === h) ? [i] : []));
  const harfDurumu = (tahmin, gizli) => [...tahmin].map((letter, i) => ({ letter, status: letter === gizli[i] ? 'green' : 'red' }));
  const harcanan = (tahminler, yeni) => (yeni ? tahminler.filter((g) => !g.hit) : tahminler).length;

  /** Her kelime oyunu olayına eklenen: sıra kimde, son hak mı, kaç hak kaldı (sınırsız odada null) */
  function durumBilgisi(lobby) {
    const kalan = (rol) => (lobby.maxTurns >= 999 ? null : Math.max(0, lobby.maxTurns - harcanan(dizi(lobby[rol + 'Guesses']), yeniHarfKurali(lobby))));
    const suruyor = lobby.state === 'PLAYING';
    return {
      siraSende: suruyor && lobby.currentTurn === currentRole,
      sonHak: suruyor && !!lobby.hostGuessedWord,
      kalan: { sen: kalan(currentRole), rakip: kalan(oteki(currentRole)) }
    };
  }

  /**
   * Yeni gelen HER tahmini sırasıyla bir kez bildirir (kısa kopmadan sonra ikisi birden gelir). Döner: görülen tahmin sayısı.
   * Listede olmayan yabancı sözcük olaya hiç girmez, yerine '•' gider: oyun onu yanlışlıkla ekrana yazamaz.
   */
  function tahminleriBildir(lobby, kim, gorulen) {
    const L = dizi(lobby[kim + 'Guesses']), benim = kim === currentRole;
    const gizli = String(lobby[oteki(kim) + 'Word'] || ''), gizliAcik = !benim || gosterilir(gizli);      // benim olmayan tahmin benim kelimeme yapılır
    for (let i = gorulen; i < L.length; i++) {
      const ortak = { guesser: kim, turnNumber: lobby.turnNumber, ...durumBilgisi(lobby) };
      if (lobby.gameType === 'harf-tahmin') {
        const letter = String(L[i].letter || '').slice(0, 1), positions = yerler(letter, gizli), acik = acikYerler(L.slice(0, i + 1), gizli);
        emit('LETTER_RESULT', { letter, hit: positions.length > 0, positions, revealed: [...gizli].map((h, j) => (acik.includes(j) ? (gizliAcik ? h : '•') : null)), ...ortak });
      } else {
        const ham = String(L[i].guess || '').slice(0, 8), guess = benim || gosterilir(ham) ? ham : ortu(ham), sonuc = harfDurumu(ham, gizli);
        emit('GUESS_RESULT', {
          guess, results: sonuc.map((r, j) => ({ letter: guess[j], status: r.status })),
          isaret: window.HarfIpucu ? window.HarfIpucu.degerlendir(ham, gizli) : null,
          gizli: gizliAcik ? gizli : ortu(gizli), ...ortak
        });
      }
    }
    return L.length;
  }

  // ── Penaltı MP ──

  async function penaltyShoot(zone) {
    if (!currentLobbyId) return;
    const ref = db.ref('lobbies/' + currentLobbyId);
    const snap = await ref.once('value');
    const lobby = snap.val();
    if (!lobby || lobby.state !== 'PLAYING') return;
    if (lobby.currentShooter !== currentRole) {
      return emit('ERROR', { code: 'NOT_SHOOTER', message: 'Bu turda atan sen değilsin' });
    }
    await ref.update({ pendingShot: { zone, player: currentRole } });
    // Eğer kaleci de seçtiyse sonuç hesapla
    await resolvePenalty(ref);
  }

  // Ateş & Buz - pozisyon güncelleme (oyun kendi Firebase'ini yönetir)
  async function abUpdate(payload) {
    // Boş - AtesBuz oyunu doğrudan Firebase'e yazıyor
  }

  async function penaltyKeeper(zone) {
    if (!currentLobbyId) return;
    const ref = db.ref('lobbies/' + currentLobbyId);
    const snap = await ref.once('value');
    const lobby = snap.val();
    if (!lobby || lobby.state !== 'PLAYING') return;
    if (lobby.currentShooter === currentRole) {
      return emit('ERROR', { code: 'NOT_KEEPER', message: 'Bu turda kaleci sen değilsin' });
    }
    await ref.update({ pendingKeeper: { zone, player: currentRole } });
    // Eğer atan da seçtiyse sonuç hesapla
    await resolvePenalty(ref);
  }

  async function resolvePenalty(ref) {
    // Transaction: sadece bir istemci sonucu yazar; aynı anda iki çağrı olsa bile ikincisi
    // pendingShot/pendingKeeper null olduğunu görüp işlemi iptal eder.
    await ref.transaction(lobby => {
      if (!lobby || !lobby.pendingShot || !lobby.pendingKeeper) return; // iptal

      const shotZone = lobby.pendingShot.zone;
      const keeperZone = lobby.pendingKeeper.zone;
      const isGoal = shotZone !== keeperZone;
      const shooter = lobby.currentShooter;

      const hostShots = (lobby.hostShots || []).slice();
      const guestShots = (lobby.guestShots || []).slice();
      let hostScore = lobby.hostScore || 0;
      let guestScore = lobby.guestScore || 0;

      const shotRecord = { zone: shotZone, keeperZone, goal: isGoal };

      if (shooter === 'host') {
        hostShots.push(shotRecord);
        if (isGoal) hostScore++;
      } else {
        guestShots.push(shotRecord);
        if (isGoal) guestScore++;
      }

      const nextShooter = shooter === 'host' ? 'guest' : 'host';
      const nextRound = shooter === 'guest' ? (lobby.currentRound || 1) + 1 : (lobby.currentRound || 1);
      const isSuddenDeath = lobby.isSuddenDeath || false;

      const result = Object.assign({}, lobby, {
        hostShots, guestShots, hostScore, guestScore,
        pendingShot: null, pendingKeeper: null,
        currentShooter: nextShooter,
        currentRound: nextRound,
        lastResult: { shotZone, keeperZone, goal: isGoal, shooter, round: lobby.currentRound, isSuddenDeath }
      });

      const totalNormal = 5;
      const hostDone = hostShots.length;
      const guestDone = guestShots.length;

      if (!isSuddenDeath) {
        if (hostDone >= totalNormal && guestDone >= totalNormal) {
          if (hostScore !== guestScore) {
            result.state = 'FINISHED';
            result.winner = hostScore > guestScore ? 'host' : 'guest';
          } else {
            result.isSuddenDeath = true;
          }
        } else {
          const hostRemaining = totalNormal - hostDone;
          const guestRemaining = totalNormal - guestDone;
          if (hostDone >= 1 && guestDone >= 1) {
            if (hostScore + hostRemaining < guestScore && guestRemaining === 0) {
              result.state = 'FINISHED';
              result.winner = 'guest';
            } else if (guestScore + guestRemaining < hostScore && hostRemaining === 0) {
              result.state = 'FINISHED';
              result.winner = 'host';
            }
          }
        }
      } else {
        if (hostDone === guestDone && hostDone > totalNormal) {
          const lastHost = hostShots[hostShots.length - 1];
          const lastGuest = guestShots[guestShots.length - 1];
          if (lastHost.goal !== lastGuest.goal) {
            result.state = 'FINISHED';
            result.winner = lastHost.goal ? 'host' : 'guest';
          }
        }
      }

      return result;
    });
  }

  // ── Kod Macerası ──

  async function submitSequence(sequence) {
    if (!currentLobbyId) return;
    const ref = db.ref('lobbies/' + currentLobbyId);
    const field = currentRole === 'host' ? 'hostSequence' : 'guestSequence';
    await ref.child(field).set(sequence);
  }

  // Esanli yaris: kendi puzzle'imda bir hamle yap
  async function submitMove(move) {
    if (!currentLobbyId) return;
    const ref = db.ref('lobbies/' + currentLobbyId);
    const snap = await ref.once('value');
    const lobby = snap.val();
    if (!lobby || lobby.state !== 'PLAYING') return;

    const r = lobby.currentRound;
    const round = lobby.rounds[r];
    if (!round) return;

    const myPuzzle = currentRole === 'host' ? round.hostPuzzle : round.guestPuzzle;
    const posField = currentRole === 'host' ? 'hostRobotPos' : 'guestRobotPos';
    const finField = currentRole === 'host' ? 'hostFinished' : 'guestFinished';

    if (round[finField]) return; // zaten bitirdim

    // RESET: engele çarpma sonrası başa dönüş
    if (move === 'RESET') {
      const updates = {};
      updates[`rounds/${r}/${posField}`] = { x: myPuzzle.start.x, y: myPuzzle.start.y };
      await ref.update(updates);
      return;
    }

    const MOVES_MAP = { UP: {dx:0,dy:-1}, DOWN: {dx:0,dy:1}, LEFT: {dx:-1,dy:0}, RIGHT: {dx:1,dy:0} };
    const m = MOVES_MAP[move];
    if (!m) return;

    const pos = round[posField] || myPuzzle.start;
    const nx = pos.x + m.dx;
    const ny = pos.y + m.dy;

    // Sınır kontrolü
    if (nx < 0 || nx >= myPuzzle.size || ny < 0 || ny >= myPuzzle.size) return;

    // Engel kontrolü - client tarafında ceza uygulanıyor, server sadece pozisyonu günceller
    const obstacles = myPuzzle.obstacles || [];
    if (obstacles.some(o => o.x === nx && o.y === ny)) return;

    const updates = {};
    updates[`rounds/${r}/${posField}`] = { x: nx, y: ny };

    // Hedefe ulaştı mı?
    if (nx === myPuzzle.target.x && ny === myPuzzle.target.y) {
      // Biri bitirince tur HEMEN biter. Kazanan transaction ile belirlenir: iki oyuncu aynı anda
      // bitirirse yalnız ilk yazan kazanır (eskiden ikisi de kendi skorunu +1 yazabiliyordu)
      await ref.update(updates);
      // applyLocally=false: kaybeden istemci iyimser "winner=ben" olayı almasın (yanlış "Kazandın" ekranı)
      const won = await ref.child(`rounds/${r}/winner`).transaction((cur) => (cur === null || cur === undefined) ? currentRole : undefined, undefined, false)
        .then((res) => res.committed).catch(() => false);
      const fin = {};
      fin[`rounds/${r}/hostFinished`] = true;
      fin[`rounds/${r}/guestFinished`] = true;
      if (won) {
        const scoreField = currentRole === 'host' ? 'hostScore' : 'guestScore';
        fin[scoreField] = (lobby[scoreField] || 0) + 1;
      }
      await ref.update(fin);
      return;
    }

    await ref.update(updates);
  }

  // ── Satranç ──
  async function chessMove(moveData) {
    if (!currentLobbyId) return;
    const ref = db.ref('lobbies/' + currentLobbyId);
    const snap = await ref.once('value');
    const lobby = snap.val();
    if (!lobby || lobby.state !== 'PLAYING' || lobby.gameType !== 'satranc') return;

    // chess.js ile hamleyi uygula
    const game = ChessEngine.createGame(lobby.fen);
    // Sıra sahipliği: gönderenin rengi o an sırası gelen renk olmalı (konsoldan rakip adına hamle engeli)
    const hostIsWhite = (lobby.hostColor || 'white') === 'white';   // hostColor: 'white' | 'black'
    const myColor = (currentRole === 'host') === hostIsWhite ? 'w' : 'b';
    if (game.turn && game.turn() !== myColor) return;
    const from = ChessEngine.rcToSquare(moveData.from[0], moveData.from[1]);
    const to = ChessEngine.rcToSquare(moveData.to[0], moveData.to[1]);
    const result = game.move({ from, to, promotion: moveData.promotion || 'q' });
    if (!result) return;

    const newFen = game.fen();
    const moves = lobby.moves || [];
    moves.push({ from, to, mover: currentRole });

    const updates = {
      fen: newFen,
      currentTurn: game.turn() === 'w' ? 'white' : 'black',
      moves,
      lastMove: { from, to, mover: currentRole, captured: moveData.captured || null },
    };

    if (game.in_checkmate()) {
      updates.state = 'FINISHED';
      updates.winner = currentRole;
      updates.winReason = 'checkmate';
    } else if (game.in_stalemate() || game.in_draw() || game.in_threefold_repetition()) {
      updates.state = 'FINISHED';
      updates.winner = 'draw';
      updates.winReason = 'stalemate';
    }

    await ref.update(updates);
  }

  // ── Lobi Dinleyici ──

  // Kendi presence'ımı lobiye yaz + HER (re)connect'te yeniden kur. onDisconnect ile
  // çökünce/sekme kapanınca Firebase otomatik siler → rakip bunu görüp grace sonrası ayrılır.
  // Tek-sefer set() yetmez: kısa kopmada Firebase siler, reconnect'te geri yazmazsak
  // rakip bizi kalıcı "ayrıldı" görür (ates-buz'da yaşanan sahte-kopma sınıfı).
  function attachLobbyPresence(role) {
    if (!currentLobbyId || !role) return;
    myPresenceRef = db.ref('lobbies/' + currentLobbyId + '/presence/' + role);
    connectedRef = db.ref('.info/connected');
    connectedListener = connectedRef.on('value', (snap) => {
      if (snap.val() === true && myPresenceRef) {
        myPresenceRef.onDisconnect().remove();
        myPresenceRef.set(true);
      }
    });
  }

  function listenToLobby(lobbyId) {
    stopListening();
    lobbyRef = db.ref('lobbies/' + lobbyId);
    odaDurumu = 'WAITING';
    durumBildir();
    attachLobbyPresence(currentRole);
    let prevState = null;
    let prevHostWord = null;
    let prevGuestWord = null;
    let prevTurn = null;
    const gorulen = { host: 0, guest: 0 };      // kelime oyunları: bildirilen tahmin sayısı
    let sonOda = null;
    let prevLastMove = null;
    // Maç bittiyse ayrılan olmaz: biten odayı iki taraf da siler (5 sn sonra ya da çıkınca), öteki çocuğun
    // sonuç kartı "Rakip ayrıldı, sen kazandın"a dönmesin
    const rakipAyrildi = (reason) => {
      if (prevState === 'FINISHED') return;
      // Kurucu kelimeyi bulmuştu, katılan son hakkını oynamadan çıktı: maç boşa gitmez, kurucu kazanır
      if (sonOda && KELIME_OYUNU.includes(sonOda.gameType) && currentRole === 'host' && sonOda.hostGuessedWord) return macBitti({ ...sonOda, winner: 'host' }, 'ayrildi');
      emit('OPPONENT_LEFT', { reason });
    };
    const macBitti = (lobby, neden) => {
      const kelimeli = KELIME_OYUNU.includes(lobby.gameType);
      const kelime = (rol) => (kelimeli && rol !== currentRole && !gosterilir(lobby[rol + 'Word']) ? ortu(lobby[rol + 'Word']) : lobby[rol + 'Word']);
      const payload = {
        winner: lobby.winner,
        winReason: lobby.winReason || null,   // yalnız satranç yazar: 'checkmate' | 'stalemate' (her beraberlik)
        hostWord: kelime('host'),
        guestWord: kelime('guest'),
        hostGuesses: dizi(lobby.hostGuesses).length,
        guestGuesses: dizi(lobby.guestGuesses).length,
        hostScore: lobby.hostScore || 0,
        guestScore: lobby.guestScore || 0,
        gameType: lobby.gameType,
        yourRole: currentRole
      };
      if (kelimeli) {
        // 'ikisi' ikisi de buldu · 'buldu' yalnız kazanan · 'hak' tahmin hakları bitti · 'ayrildi' katılan son hakkını oynamadan çıktı
        payload.neden = neden || (lobby.hostGuessedWord && lobby.guestGuessedWord ? 'ikisi' : lobby.hostGuessedWord || lobby.guestGuessedWord ? 'buldu' : 'hak');
        payload.hostRevealed = dizi(lobby.hostRevealed).length;
        payload.guestRevealed = dizi(lobby.guestRevealed).length;
      }
      emit('GAME_OVER', payload);

      // Oyun bitti - lobiyi 5 sn sonra sil (iki taraf da GAME_OVER alsın).
      // Biten lobinin id'si YAKALANIR: 5 sn dolmadan "Tekrar Oyna" ile yeni lobiye girilirse
      // eski zamanlayıcı yeni lobiyi silip dinleyiciyi kapatıyordu (iki oyuncu da kopuyordu).
      const finishedId = currentLobbyId;
      setTimeout(() => {
        if (finishedId) db.ref('lobbies/' + finishedId).remove().catch(() => {});
        if (currentLobbyId === finishedId) {
          stopListening();
          currentLobbyId = null;
          currentRole = null;
          durumBildir();
        }
      }, 5000);
    };

    lobbyListener = lobbyRef.on('value', (snapshot) => {
      const lobby = snapshot.val();
      // state'i olmayan kayıt da silinmiş odadır: ağı kopan çocuk dönünce presence'ını silinen odaya yazmış olabilir
      if (!lobby || !lobby.state) {
        if (tasiniyor) return;
        rakipAyrildi('lobby_deleted');
        stopListening();
        return;
      }
      odaDurumu = lobby.state;

      // Rakip-kopma tespiti (graceful leave DEĞİL; çökme/sekme-kapama). Rakip presence'ı
      // bir kez görülüp sonra kaybolursa LOBBY_GRACE_MS bekle; bu sürede geri gelirse iptal
      // (kısa blip'te yanlış "ayrıldı" deme). presence yazmayan eski istemcilerde oppEverSeen
      // hiç true olmaz → asla yanlış-pozitif (geriye dönük uyumlu).
      const oppRole = currentRole === 'host' ? 'guest' : 'host';
      if (lobby.presence && lobby.presence[oppRole]) {
        oppEverSeen = true;
        if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
      } else if (oppEverSeen && !oppGoneTimer) {
        oppGoneTimer = setTimeout(() => {
          oppGoneTimer = null;
          rakipAyrildi('presence_lost');
          stopListening();
        }, LOBBY_GRACE_MS);
      }

      // Misafir katıldı (host için)
      if (currentRole === 'host' && lobby.guestId && prevState === 'WAITING' && lobby.state !== 'WAITING') {
        macaBaslat(lobby, 'host', currentLobbyId);
      }

      // Rakip kelimesini girdi
      if (lobby.gameType !== 'kod-macerasi') {
        const opWordField = currentRole === 'host' ? 'guestWord' : 'hostWord';
        const prevOpWord = currentRole === 'host' ? prevGuestWord : prevHostWord;
        if (lobby[opWordField] && !prevOpWord) {
          emit('OPPONENT_READY', {});
        }

        // Oyun başladı (iki kelime girilince)
        // Yalnız kelime oyunları: ötekilerde macaBaslat verdi, buradaki eksik (lobbyId'siz) bilgi oyunu yanlış kurmasın
        if (KELIME_OYUNU.includes(lobby.gameType) && (prevState === 'WORD_SETUP' || prevState === null) && lobby.state === 'PLAYING') {
          const opName = currentRole === 'host' ? lobby.guestName : lobby.hostName;
          emit('GAME_START', {
            yourRole: currentRole,
            opponentName: opName,
            wordLength: lobby.wordLength,
            maxTurns: lobby.maxTurns,
            currentTurn: lobby.currentTurn,
            gameType: lobby.gameType,
            yourWord: lobby[currentRole + 'Word'],
            yeniKural: yeniHarfKurali(lobby),
            ...(lobby.gameType === 'harf-tahmin' ? { kalip: unluYeri(lobby[opWordField]) } : {}),
            ...durumBilgisi(lobby)
          });
          emit(lobby.currentTurn === currentRole ? 'YOUR_TURN' : 'WAIT_TURN', durumBilgisi(lobby));
        }

        if (KELIME_OYUNU.includes(lobby.gameType)) {
          for (const kim of ['host', 'guest']) gorulen[kim] = tahminleriBildir(lobby, kim, gorulen[kim]);
        }

        // Sıra değişti
        if (lobby.currentTurn && lobby.currentTurn !== prevTurn && lobby.state === 'PLAYING') {
          const bilgi = { turnNumber: lobby.turnNumber, ...(KELIME_OYUNU.includes(lobby.gameType) ? durumBilgisi(lobby) : {}) };
          if (lobby.currentTurn === currentRole) emit('YOUR_TURN', bilgi);
          else emit('WAIT_TURN', bilgi);
        }
      }

      // Satranç: hamle dinleme. Maçı bitiren hamle FINISHED ile birlikte gelir: yenilen çocuk onu da görsün
      if (lobby.gameType === 'satranc' && (lobby.state === 'PLAYING' || lobby.state === 'FINISHED')) {
        const lm = lobby.lastMove;
        if (lm && lm.mover !== currentRole && JSON.stringify(lm) !== JSON.stringify(prevLastMove)) {
          emit('CHESS_UPDATE', {
            fen: lobby.fen,
            lastMove: lm,
            captured: lm.captured,
            mover: lm.mover,
            checkmate: lobby.winReason === 'checkmate',
            stalemate: lobby.winReason === 'stalemate',
          });
        }
        if (lm) prevLastMove = { ...lm };
      }

      // Kod macerası: eşanlı yarış dinleme
      if (lobby.gameType === 'kod-macerasi' && lobby.state === 'PLAYING' && lobby.rounds) {
        const r = lobby.currentRound;
        const round = lobby.rounds[r];
        if (round) {
          // Rakibin robot pozisyonu değişti mi?
          const opPosField = currentRole === 'host' ? 'guestRobotPos' : 'hostRobotPos';
          const opFinField = currentRole === 'host' ? 'guestFinished' : 'hostFinished';
          const myFinField = currentRole === 'host' ? 'hostFinished' : 'guestFinished';

          emit('ROUND_UPDATE', {
            round: r,
            opRobotPos: round[opPosField],
            opFinished: round[opFinField] || false,
            myFinished: round[myFinField] || false,
            roundWinner: round.winner,
            hostScore: lobby.hostScore || 0,
            guestScore: lobby.guestScore || 0,
          });

          // Biri bitirince tur hemen biter - sonraki tura geç
          if (round.hostFinished && round.guestFinished && currentRole === 'host') {
            const oda = currentLobbyId;      // o arada yeni maça girilirse eski saat yeni odanın turunu değiştirmesin
            if (r < lobby.totalRounds) {
              setTimeout(() => {
                if (oda && currentLobbyId === oda) {
                  db.ref('lobbies/' + oda + '/currentRound').set(r + 1);
                }
              }, 3500); // galip ekranı gösterme süresi
            } else {
              setTimeout(() => {
                if (oda && currentLobbyId === oda) {
                  const winner = (lobby.hostScore || 0) > (lobby.guestScore || 0) ? 'host'
                    : (lobby.guestScore || 0) > (lobby.hostScore || 0) ? 'guest' : 'draw';
                  db.ref('lobbies/' + oda).update({ state: 'FINISHED', winner });
                }
              }, 3500);
            }
          }

          // Tur değişti mi?
          if (r !== prevLastMove) {
            const newRound = lobby.rounds[r];
            if (newRound && prevLastMove && prevLastMove !== r) {
              emit('NEW_ROUND', {
                round: r, totalRounds: lobby.totalRounds,
                myPuzzle: currentRole === 'host' ? newRound.hostPuzzle : newRound.guestPuzzle,
                myRobotPos: currentRole === 'host' ? newRound.hostRobotPos : newRound.guestRobotPos,
                opPuzzle: currentRole === 'host' ? newRound.guestPuzzle : newRound.hostPuzzle,
                opRobotPos: currentRole === 'host' ? newRound.guestRobotPos : newRound.hostRobotPos,
                hostScore: lobby.hostScore || 0, guestScore: lobby.guestScore || 0,
              });
            }
            prevLastMove = r;
          }
        }
      }

      // Penaltı MP: atış sonucu
      if (lobby.gameType === 'penalti-mp' && lobby.lastResult) {
        const lr = lobby.lastResult;
        const prevLR = prevLastMove; // reuse prevLastMove for penalty tracking
        const lrKey = `${lr.shooter}-${lr.round}-${lr.shotZone}-${lr.keeperZone}`;
        if (lrKey !== prevLR) {
          emit('PENALTY_RESULT', {
            round: lr.round,
            shooter: lr.shooter,
            shotZone: lr.shotZone,
            keeperZone: lr.keeperZone,
            goal: lr.goal,
            hostScore: lobby.hostScore || 0,
            guestScore: lobby.guestScore || 0,
            hostShots: lobby.hostShots || [],
            guestShots: lobby.guestShots || [],
            currentShooter: lobby.currentShooter,
            currentRound: lobby.currentRound,
            isSuddenDeath: lobby.isSuddenDeath || false,
          });
          prevLastMove = lrKey;
        }
      }

      // Oyun bitti
      if (lobby.state === 'FINISHED' && prevState !== 'FINISHED') macBitti(lobby);

      sonOda = lobby;
      prevState = lobby.state;
      prevHostWord = lobby.hostWord;
      prevGuestWord = lobby.guestWord;
      prevTurn = lobby.currentTurn;
    });
  }

  // Kod macerası tur sonucu hesapla
  async function processKodRound(lobby) {
    // Sadece host hesaplar (çift hesaplama önlenir)
    if (currentRole !== 'host') return;

    const puzzle = lobby.puzzles[(lobby.currentRound || 1) - 1];
    const hostResult = executeKodSeq(puzzle, lobby.hostSequence);
    const guestResult = executeKodSeq(puzzle, lobby.guestSequence);

    let roundWinner = 'draw';
    if (hostResult.success && !guestResult.success) roundWinner = 'host';
    else if (!hostResult.success && guestResult.success) roundWinner = 'guest';
    else if (hostResult.success && guestResult.success) {
      if (lobby.hostSequence.length < lobby.guestSequence.length) roundWinner = 'host';
      else if (lobby.guestSequence.length < lobby.hostSequence.length) roundWinner = 'guest';
    }

    const hostScore = (lobby.hostScore || 0) + (roundWinner === 'host' ? 1 : 0);
    const guestScore = (lobby.guestScore || 0) + (roundWinner === 'guest' ? 1 : 0);
    const hasNext = (lobby.currentRound || 1) < lobby.totalRounds;

    const roundResult = {
      round: lobby.currentRound || 1,
      totalRounds: lobby.totalRounds,
      winner: roundWinner,
      hostResult: { success: hostResult.success, blocks: lobby.hostSequence.length },
      guestResult: { success: guestResult.success, blocks: lobby.guestSequence.length },
      hostScore, guestScore,
      nextPuzzle: hasNext ? lobby.puzzles[lobby.currentRound] : null
    };

    // Sonuçları RTDB'ye yaz
    const ref = db.ref('lobbies/' + currentLobbyId);
    const updates = {
      hostScore, guestScore,
      lastRoundResult: roundResult,
      hostSequence: null,
      guestSequence: null,
    };

    if (hasNext) {
      updates.currentRound = (lobby.currentRound || 1) + 1;
    } else {
      updates.state = 'FINISHED';
      updates.winner = hostScore > guestScore ? 'host' : guestScore > hostScore ? 'guest' : 'draw';
    }

    await ref.update(updates);
  }

  // Basit kod sekans çalıştırıcı (client-side)
  function executeKodSeq(puzzle, sequence) {
    const MOVES = { UP: {dx:0,dy:-1}, DOWN: {dx:0,dy:1}, LEFT: {dx:-1,dy:0}, RIGHT: {dx:1,dy:0} };
    let x = puzzle.start.x, y = puzzle.start.y;

    const expanded = [];
    for (let i = 0; i < sequence.length; i++) {
      if (sequence[i] === 'REPEAT' && expanded.length > 0) expanded.push(expanded[expanded.length - 1]);
      else expanded.push(sequence[i]);
    }

    for (const cmd of expanded) {
      const m = MOVES[cmd];
      if (!m) continue;
      x += m.dx; y += m.dy;
      if (x < 0 || x >= puzzle.size || y < 0 || y >= puzzle.size) return { success: false };
      if (puzzle.obstacles?.some(o => o.x === x && o.y === y)) return { success: false };
    }
    return { success: x === puzzle.target.x && y === puzzle.target.y };
  }

  function stopListening() {
    if (lobbyRef && lobbyListener) {
      lobbyRef.off('value', lobbyListener);
    }
    if (connectedRef && connectedListener) {
      connectedRef.off('value', connectedListener);
    }
    if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
    if (myPresenceRef) {
      // Graceful çıkış: onDisconnect'i iptal et + presence'ı sil (rakip doğru görsün).
      try { myPresenceRef.onDisconnect().cancel(); myPresenceRef.remove(); } catch (e) {}
      myPresenceRef = null;
    }
    lobbyRef = null;
    lobbyListener = null;
    connectedRef = null;
    connectedListener = null;
    oppEverSeen = false;
    odaDurumu = null;
  }

  // Durum HEMEN bırakılır, silme arkadan gider: ağ yokken silmenin onayı beklenirdi, onay geldiğinde
  // çocuk çoktan yeni odadaysa o odanın dinleyicisi kapanıyordu
  function leaveLobby() {
    islem++;                      // süren kurma/katılma da bırakılır
    const lobbyId = currentLobbyId;
    stopListening();
    currentLobbyId = null;
    currentRole = null;
    durumBildir();
    emit('LOBBY_LEFT', {});
    return lobbyId ? db.ref('lobbies/' + lobbyId).remove().catch(() => {}) : Promise.resolve();
  }

  // ── Kod Macerası Bulmaca Üretici ──
  function generateKodPuzzles(gridSize, count) {
    const puzzles = [];
    for (let i = 0; i < count; i++) {
      puzzles.push(generateKodPuzzle(gridSize, i + 1));
    }
    return puzzles;
  }

  function generateKodPuzzle(size, difficulty) {
    const grid = Array.from({ length: size }, () => Array(size).fill(0));
    const start = { x: 0, y: size - 1 };
    const target = { x: size - 1, y: 0 };

    const obstacles = [];
    const numObs = Math.min(difficulty, Math.floor(size * size * 0.15));
    let attempts = 0;
    while (obstacles.length < numObs && attempts < 50) {
      const ox = Math.floor(Math.random() * size);
      const oy = Math.floor(Math.random() * size);
      if ((ox === start.x && oy === start.y) || (ox === target.x && oy === target.y)) { attempts++; continue; }
      if (obstacles.some(o => o.x === ox && o.y === oy)) { attempts++; continue; }
      obstacles.push({ x: ox, y: oy });
      grid[oy][ox] = 1;
      attempts++;
    }

    const optimal = Math.abs(target.x - start.x) + Math.abs(target.y - start.y);
    return { size, grid, start, target, collectibles: [], obstacles, optimal };
  }

  return { connect, disconnect, send, on, off, offAll, isConnected, getPlayerId, durumIzle };
})();
