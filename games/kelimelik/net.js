/* ============================================
   KELİMELİK — Ağ katmanı (Online 1v1)
   Doğrudan Firebase RTDB: rooms/kelimelik/{kod}. Kural mac.js'te; burası odayı kurar, dinler, işlemle (transaction) yazar.
   Sırası gelen oyuncu yeni durumu yazar, rakip dinleyip çizer. Her yazı işlemdir: bu arada oda değiştiyse yazılmaz ya da
   yeni duruma göre yeniden hesaplanır (aynı anda iki misafir, bitmiş oyuna geç gelen hamle).

   Kopma: bekleyen kurucu koparsa oda silinir. Maç başlayınca bu kalkar; kopanın adına sunucu koptu/{ben} damgası ile leftBy
   yazar. Dönen istemci ikisini siler, oyun kaldığı yerden sürer (süre mac.js KOPMA_MS, sunucu saatiyle).
   ============================================ */
/* global KelimelikMac */
const KelimelikNet = (() => {
  const M = KelimelikMac, YOL = 'rooms/kelimelik/', KOD = /^[A-Z2-9]{4}$/;
  let db = null, myId = null, myName = 'Oyuncu', roomCode = null, roomRef = null, cb = null, roomListener = null, bagliCb = null;
  let bagliMi = false, geldim = 0, kayma = 0, bekleyenler = [];
  let sonOda = null, kurulan = '', donuyor = false;      // kurulan: koparsam ne yazılsın diye sunucuya verilen söz
  let nesil = 0;                                         // vazgeçilen kurma/katılma: geç gelen yanıt odayı bırakır, durumu değiştirmez

  function ready() { db = db || window.KL_DB || null; return !!db; }
  function genId() { return 'p' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
  const zaman = () => window.firebase.database.ServerValue.TIMESTAMP;
  const sessiz = (p) => { if (p && p.catch) p.catch(() => {}); };      // bağlantı yokken düşen yazı: sonraki olay doğrusunu getirir
  const simdi = () => Date.now() + kayma;

  function init() {
    myId = genId();
    try { myName = (localStorage.getItem('mp_name') || 'Oyuncu').slice(0, 16); } catch (e) { myName = 'Oyuncu'; }
    if (!ready()) return;
    db.ref('.info/serverTimeOffset').on('value', s => { kayma = Number(s.val()) || 0; });
    db.ref('.info/connected').on('value', s => {
      bagliMi = s.val() === true;
      kurulan = '';
      if (bagliMi) {
        geldim = simdi();
        if (sonOda) { kopmaKur(sonOda.state); kendimiGeriAl(); }
        bekleyenler.splice(0).forEach(f => f());
      }
      if (bagliCb) bagliCb();
    });
  }
  const baglan = () => (bagliMi ? Promise.resolve() : new Promise(r => { bekleyenler.push(r); }));

  function kopmaKur(durum) {
    const ne = durum === 'WAITING' ? 'oda silinir' : durum === 'PLAYING' ? 'koptum' : '';
    if (!roomRef || !bagliMi || !ne || kurulan === ne) return;
    kurulan = ne;
    const od = roomRef.onDisconnect();
    sessiz(od.cancel());
    sessiz(ne === 'koptum' ? od.update({ ['koptu/' + myId]: zaman(), leftBy: myId }) : od.remove());
  }
  function kendimiGeriAl() {
    if (!bagliMi || donuyor || !sonOda || !(sonOda.koptu || {})[myId]) return;
    const ben = myId;
    donuyor = true;
    islem(oda => M.dondu(oda, ben)).then(() => { donuyor = false; });
  }

  /** Odayı işlemle değiştirir. fn(oda) yeni odayı ya da vazgeçmek için undefined döner. → yazıldı mı.
      Yerel kopya henüz yokken (null) olduğu gibi döner: sunucu gerçek değeri yollar, fn onunla yeniden çalışır. */
  async function islem(fn, ref = roomRef) {
    if (!ref) return false;
    try { const s = await ref.transaction(oda => (oda ? fn(oda) : oda)); return s.committed && !!s.snapshot.val(); } catch (e) { return false; }
  }

  // govde(kod, kimlik, ad, zaman) → bekleyen oda (mac.js bekleme)
  const create = govde => kurOda(govde, ++nesil);
  async function kurOda(govde, n) {
    if (!ready()) throw new Error('no-db');
    await baglan();
    for (let tries = 0; tries < 6; tries++) {
      if (n !== nesil) break;
      const code = genCode(), ref = db.ref(YOL + code);
      sessiz(ref.onDisconnect().remove());                             // odadan ÖNCE: tam o sırada kopan kurucunun odası kalmasın
      let s;
      try { s = await ref.transaction(oda => (oda === null && n === nesil ? govde(code, myId, myName, zaman()) : undefined)); }
      catch (e) { sessiz(ref.onDisconnect().cancel()); throw e; }
      if (s.committed && n === nesil) { roomCode = code; roomRef = ref; kurulan = 'oda silinir'; return code; }
      sessiz(ref.onDisconnect().cancel());
      if (s.committed) sessiz(ref.remove());                           // kurulurken vazgeçildi
    }
    throw new Error(n === nesil ? 'code-fail' : 'vazgecildi');
  }

  const join = code => misafirOl(code, ++nesil);
  async function misafirOl(code, n) {
    if (!ready()) throw new Error('no-db');
    code = String(code || '').toUpperCase();
    if (!KOD.test(code)) throw new Error('not-found');
    await baglan();
    const ref = db.ref(YOL + code), ben = myId;
    let neden = 'not-found';
    const s = await ref.transaction(oda => {
      if (n !== nesil) return undefined;
      if (!oda) return oda;
      const y = M.misafirOl(oda, ben, myName);
      if (!y) neden = M.nedenKatilamaz(oda);
      return y;
    });
    const oldu = s.committed && !!s.snapshot.val();
    if (n !== nesil) { if (oldu) islem(oda => M.katilmaktanVazgec(oda, ben), ref); throw new Error('vazgecildi'); }
    if (!oldu) throw new Error(neden);
    roomCode = code; roomRef = ref;
  }

  /** Bekleyen odaları sırayla dener: biri bu arada dolduysa sonrakine geçer, hiçbiri kalmadıysa yeni oda kurar */
  async function quick(govde) {
    const n = ++nesil, L = [];
    if (!ready()) throw new Error('no-db');
    await baglan();
    try {
      (await db.ref(YOL).orderByChild('state').equalTo('WAITING').once('value')).forEach(ch => { if (M.dizi((ch.val() || {}).pids).length === 1) L.push(ch.key); });
    } catch (e) { /* liste gelmediyse yeni oda */ }
    for (const kod of L.slice(0, 5)) {
      if (n !== nesil) break;
      try { return await misafirOl(kod, n); } catch (e) { if (!['full', 'over', 'not-found'].includes(e.message)) throw e; }
    }
    return kurOda(govde, n);
  }

  /** Sayfası yenilenen çocuk aynı koltuğa döner */
  async function don(code, kimlik) {
    const n = ++nesil;
    if (!ready()) throw new Error('no-db');
    await baglan();
    const ref = db.ref(YOL + code), oda = (await ref.once('value')).val();
    if (n !== nesil) throw new Error('vazgecildi');
    if (!oda || oda.state !== 'PLAYING' || !M.dizi(oda.pids).includes(kimlik)) throw new Error('bitti');
    myId = kimlik; roomCode = code; roomRef = ref;
  }

  /** fn(oda): oda her değiştiğinde (silinince null) · bagliFn(): bağlantım kopunca ve gelince */
  function subscribe(fn, bagliFn) {
    if (!roomRef) return;
    cb = fn; bagliCb = bagliFn;
    // SDK dinleyiciyi bir işlemi geri alırken de çağırır; o sırada başlatılan yeni işlem SDK'yı bozar ("nonexistent writeId").
    // Haber bu yüzden SDK işini bitirince (mikro görev) verilir.
    roomListener = s => {
      const oda = s.val();
      Promise.resolve().then(() => {
        if (cb !== fn) return;
        sonOda = oda;
        if (oda) { kopmaKur(oda.state); kendimiGeriAl(); }
        cb(oda);
      });
    };
    roomRef.on('value', roomListener);
  }

  /** Bilerek çıkış; süren kurma/katılmadan vazgeçmek de budur. Yazı hemen yola çıkar: çerçeve ardından kapanabilir */
  function leave() {
    const ref = roomRef, ben = myId, dinleyen = roomListener;
    nesil++;
    roomRef = null; roomCode = null; cb = null; bagliCb = null; roomListener = null; sonOda = null; kurulan = '';
    if (!ref) return;
    islem(oda => M.ayril(oda, ben), ref);
    if (dinleyen) ref.off('value', dinleyen);
    sessiz(ref.onDisconnect().cancel());
    myId = genId();                                                    // sonraki odada yeni kimlik
  }

  return {
    init, create, join, quick, don, subscribe, islem, leave, simdi,
    myId: () => myId, myName: () => myName, code: () => roomCode, hasDB: () => ready(), bagli: () => bagliMi, geldim: () => geldim
  };
})();
