// Ateş & Buz ağ katmanı: üst sayfanın (hub) Firebase bağlantısı üzerinden iki oyuncu.
// Dünya (kapı, asansör, küp, düğme, taş) KURUCUNUN ekranında yürür ve `ab/hostState` ile yayınlanır. Her oyuncu kendi
// karakterini kendi ekranında yürütür (gecikme hissedilmez): misafir konumunu `ab/guestInput` ile yollar, kurucu onu dünyaya
// koyar (düğmeye basar, küp iter, taş toplar). Yazılanın biçimi: oyun.js `durumYaz` / `konumYaz`.
// Başlangıçta kurucu = Ateş, misafir = Buz. Karakter takası (`ab/guestEl` + `ab/swapReq`): bir taraf ister, karşı taraf
// onaylarsa eşleşme değişir.

let myRole = null;       // 'host' | 'guest'
let lobbyId = null;
let abRef = null;        // firebase.database().ref('lobbies/<id>/ab')
let opponentName = 'Rakip';

let onOpponentLeft = null;
let onOpponentReturned = null;
let onHostState = null;
let onGuestInput = null;
let onGuestStars = null;

// Karakter takası: misafirin yönettiği element ('water' varsayılan); host diğerini yönetir.
let guestElement = 'water';
let swapRequest = null;          // { by: 'host'|'guest', st: 'ask'|'no' } | null
let onElementsChanged = null;
let onSwapRequestChanged = null;

let remoteListenerRefs = [];
let presenceRef = null;
let oppGoneTimer = null;
let cleanupBound = false;

// Rakip presence'ı kaybolunca hemen "ayrıldı" deme — bu kadar süre yokluğunu bekle.
// Kısa ağ kesintilerinde (mobil/wifi blip, sekme throttle) Firebase onDisconnect
// presence'ı bir an siler; bu pencerede yanlış "bağlantı koptu" göstermeyi engeller.
const OPPONENT_GRACE_MS = 6000;

function parseURLParams() {
    const params = new URLSearchParams(window.location.search);
    return {
        role: params.get('role'),
        lobbyId: params.get('lobbyId'),
        opponentName: params.get('name') || 'Rakip',
    };
}

function initNetwork() {
    const params = parseURLParams();
    if (!params.role || !params.lobbyId) {
        return false;
    }

    myRole = params.role;
    lobbyId = params.lobbyId;
    opponentName = params.opponentName;

    // Parent'ın Firebase instance'ına eriş
    const parentWin = window.parent;
    if (!parentWin || !parentWin.firebase) {
        console.warn('[AB Network] Parent Firebase bulunamadı — offline mod');
        return false;
    }

    try {
        // db script-scope const, window'a attach değil. Doğrudan firebase.database() kullan.
        const parentDb = parentWin.firebase.database();
        abRef = parentDb.ref('lobbies/' + lobbyId + '/ab');
    } catch (err) {
        console.error('[AB Network] Firebase ref hatası:', err);
        return false;
    }

    // Başlangıç state'i (sadece host yazar)
    if (myRole === 'host') {
        // Yeni oyun: önceki oturumdan kalmış yanıtsız takas isteği soru olarak açılmasın.
        abRef.child('swapReq').remove();
    }

    // Karakter takası: kim hangi karakteri yönetiyor + bekleyen istek. Tek doğruluk kaynağı
    // veritabanıdır; iki taraf da buradan okur (yeniden bağlanan taraf güncel eşleşmeyi alır).
    const guestElListener = abRef.child('guestEl').on('value', snap => {
        const v = snap.val() === 'fire' ? 'fire' : 'water';
        if (v === guestElement) return;
        guestElement = v;
        if (onElementsChanged) onElementsChanged(getMyElement());
    });
    remoteListenerRefs.push({ ref: abRef.child('guestEl'), listener: guestElListener });

    const swapReqListener = abRef.child('swapReq').on('value', snap => {
        const v = snap.val();
        const valid = v && (v.by === 'host' || v.by === 'guest') && (v.st === 'ask' || v.st === 'no');
        swapRequest = valid ? { by: v.by, st: v.st } : null;
        if (onSwapRequestChanged) onSwapRequestChanged(swapRequest);
    });
    remoteListenerRefs.push({ ref: abRef.child('swapReq'), listener: swapReqListener });

    // Kurucu dünyayı yazar, misafir okur
    if (myRole === 'guest') {
        const hostStateListener = abRef.child('hostState').on('value', snap => {
            const v = snap.val();
            if (v && onHostState) onHostState(v);
        });
        remoteListenerRefs.push({ ref: abRef.child('hostState'), listener: hostStateListener });
    }

    // Misafirin karakteri ve kayıtlı yıldızları (bölüm seçme ekranında ikisinin açtığı bölümler birleşir)
    if (myRole === 'host') {
        const guestInputListener = abRef.child('guestInput').on('value', snap => {
            const v = snap.val();
            if (v && onGuestInput) onGuestInput(v);
        });
        remoteListenerRefs.push({ ref: abRef.child('guestInput'), listener: guestInputListener });
        const guestStarsListener = abRef.child('guestStars').on('value', snap => {
            if (typeof snap.val() === 'string' && onGuestStars) onGuestStars(snap.val());
        });
        remoteListenerRefs.push({ ref: abRef.child('guestStars'), listener: guestStarsListener });
    }

    // Presence: bağlantı her kurulduğunda (ilk açılış + HER yeniden bağlanma) kendi
    // varlığını yaz ve onDisconnect'i yeniden kur. Tek-sefer set() yetmiyordu: kısa bir
    // ağ kesintisinde Firebase onDisconnect'i tetikleyip presence'ı siliyor, istemci
    // yeniden bağlanıyor ama presence bir daha yazılmadığından rakip bizi kalıcı olarak
    // "ayrıldı" görüyordu. .info/connected ile her reconnect'te yeniden arm ediyoruz.
    presenceRef = abRef.child('presence/' + myRole);
    try {
        const connectedRef = parentWin.firebase.database().ref('.info/connected');
        const connectedListener = connectedRef.on('value', snap => {
            if (snap.val() === true && presenceRef) {
                presenceRef.onDisconnect().remove();
                presenceRef.set(true);
            }
        });
        remoteListenerRefs.push({ ref: connectedRef, listener: connectedListener });
    } catch (e) {
        // .info/connected erişilemezse en azından bir kez yaz
        presenceRef.set(true);
        presenceRef.onDisconnect().remove();
    }

    // Rakibin presence'ını dinle; kaybolursa onOpponentLeft'i çağır.
    // opponentEverSeen: ilk null'u (rakip henüz bağlanmadı) gerçek ayrılıştan ayırır.
    // GRACE: presence kısa kesintilerde de bir an silinebildiğinden hemen "ayrıldı" deme —
    // OPPONENT_GRACE_MS bekle; bu sürede geri gelirse timer'ı iptal et (yanlış-pozitif fix).
    const opponentRole = myRole === 'host' ? 'guest' : 'host';
    let opponentEverSeen = false;
    let oppDeclaredLeft = false;
    const oppPresenceListener = abRef.child('presence/' + opponentRole).on('value', snap => {
        if (snap.val()) {
            opponentEverSeen = true;
            if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
            if (oppDeclaredLeft) {
                // Rakip grace sonrası "ayrıldı" denmişti ama geri geldi → ekranı kaldır, devam et.
                oppDeclaredLeft = false;
                if (onOpponentReturned) onOpponentReturned();
            }
        } else if (opponentEverSeen && !oppGoneTimer) {
            oppGoneTimer = setTimeout(() => {
                oppGoneTimer = null;
                oppDeclaredLeft = true;
                if (onOpponentLeft) onOpponentLeft();
            }, OPPONENT_GRACE_MS);
        }
    });
    remoteListenerRefs.push({ ref: abRef.child('presence/' + opponentRole), listener: oppPresenceListener });

    // İframe DOM'dan kaldırıldığında (oyundan çıkış) kendini temizle: presence'ı sil,
    // grace timer'ı durdur ve TÜM Firebase dinleyicilerini kapat. disconnectNetwork
    // başka yerden çağrılmıyordu (parent→iframe köprüsü yok), bu yüzden parent'ın
    // Firebase'ine kayıtlı dinleyiciler her oyun sonrası sızıyordu. pagehide iframe
    // kaldırılırken senkron tetiklenir; disconnectNetwork idempotent (çift çağrı güvenli).
    if (!cleanupBound) {
        cleanupBound = true;
        window.addEventListener('pagehide', disconnectNetwork);
    }

    return true;
}

function getMyRole() { return myRole; }
function getOpponentName() { return opponentName; }
function isOnline() { return abRef !== null; }

// ── Karakter takası ──────────────────────────────────────────
function otherElement(el) { return el === 'fire' ? 'water' : 'fire'; }
function getGuestElement() { return guestElement; }
function getMyElement() { return myRole === 'guest' ? guestElement : otherElement(guestElement); }

// Takas iste. Bekleyen bir soru varken (kimin olursa olsun) yenisi gönderilmez.
function requestSwap() {
    if (!abRef) return false;
    if (swapRequest && swapRequest.st === 'ask') return false;
    abRef.child('swapReq').set({ by: myRole, st: 'ask', t: Date.now() });
    return true;
}

// Karşı tarafın isteğini yanıtla. Onay: eşleşme ve isteğin silinmesi TEK yazımda (yarım durum kalmaz).
function answerSwap(accept) {
    if (!abRef || !swapRequest || swapRequest.st !== 'ask' || swapRequest.by === myRole) return false;
    if (accept) {
        abRef.update({ guestEl: otherElement(guestElement), swapReq: null });
    } else {
        abRef.child('swapReq').set({ by: swapRequest.by, st: 'no', t: Date.now() });
    }
    return true;
}

function clearSwapRequest() {
    if (abRef) abRef.child('swapReq').remove();
}

// Yayın: saniyede en çok 30; değişen bir şey yoksa yarım saniyede bir (karşı taraf bağlantının sürdüğünü görsün)
const YAYIN_MS = 33, SESSIZ_MS = 500;
const sonYayin = {};

function yayinla(alan, deger, damga) {      // damga: değişti mi karşılaştırması (kare sayacı hariç)
    const once = sonYayin[alan], simdi = performance.now();      // cihaz saati geri alınsa da akar
    if (once && simdi - once.t < (once.damga === damga ? SESSIZ_MS : YAYIN_MS)) return;
    sonYayin[alan] = { t: simdi, damga };
    abRef.child(alan).set(deger);
}

function broadcastHostState(deger, damga) { if (abRef && myRole === 'host') yayinla('hostState', deger, damga); }
function broadcastGuestInput(deger, damga) { if (abRef && myRole === 'guest') yayinla('guestInput', deger, damga); }
function sendGuestStars(yazi) { if (abRef && myRole === 'guest') abRef.child('guestStars').set(yazi); }

function disconnectNetwork() {
    if (oppGoneTimer) { clearTimeout(oppGoneTimer); oppGoneTimer = null; }
    if (presenceRef) { try { presenceRef.onDisconnect().cancel(); presenceRef.remove(); } catch (e) {} presenceRef = null; }
    for (const { ref, listener } of remoteListenerRefs) {
        try { ref.off('value', listener); } catch (e) {}
    }
    remoteListenerRefs = [];
    abRef = null;
}

// Callback setters
function setOnHostState(fn) { onHostState = fn; }
function setOnGuestInput(fn) { onGuestInput = fn; }
function setOnGuestStars(fn) { onGuestStars = fn; }
function setOnOpponentLeft(fn) { onOpponentLeft = fn; }
function setOnOpponentReturned(fn) { onOpponentReturned = fn; }
function setOnElementsChanged(fn) { onElementsChanged = fn; }
function setOnSwapRequestChanged(fn) { onSwapRequestChanged = fn; }

export {
    initNetwork,
    getMyRole,
    getOpponentName,
    isOnline,
    broadcastHostState,
    broadcastGuestInput,
    sendGuestStars,
    disconnectNetwork,
    setOnHostState,
    setOnGuestInput,
    setOnGuestStars,
    setOnOpponentLeft,
    setOnOpponentReturned,
    getGuestElement,
    getMyElement,
    requestSwap,
    answerSwap,
    clearSwapRequest,
    setOnElementsChanged,
    setOnSwapRequestChanged,
};
