/* ============================================
   KELİMELİK — Ağ katmanı (Online 1v1)
   Doğrudan Firebase RTDB: rooms/kelimelik/{kod}. Kural mac.js'te; burası odayı kurar, dinler, işlemle (transaction) yazar.
   Sırası gelen oyuncu yeni durumu yazar, rakip dinleyip çizer. Her yazı işlemdir: bu arada oda değiştiyse yazılmaz ya da
   yeni duruma göre yeniden hesaplanır (aynı anda iki misafir, bitmiş oyuna geç gelen hamle).

   Söz (onDisconnect): bağlantım düşünce sunucunun benim yerime yazacağı. Odada görünmeden ÖNCE verilir, çıkış yazısından SONRA geri
   alınır; arada kopan ya da çerçevesi kapanan çocuk böylece hiç iz bırakmadan yok olmaz, rakibi süresiz beklemez.
     sil     bekleyen kurucu: oda silinir
     koptu   maçtaki çocuk: koptu/{ben} damgası ve leftBy. Dönen ikisini siler, oyun sürer (süre mac.js KOPMA_MS, sunucu saatiyle)
     cikti   katılırken vazgeçen çocuk: cikti/{ben} ve leftBy
   ============================================ */
/* global KelimelikMac */
const KelimelikNet = (() => {
  const M = KelimelikMac, YOL = 'rooms/kelimelik/', KOD = /^[A-Z2-9]{4}$/;
  let db = null, myId = null, myName = 'Oyuncu', roomCode = null, roomRef = null, cb = null, roomListener = null, bagliCb = null;
  let bagliMi = false, geldim = 0, kayma = 0, bekleyenler = [];
  let sonOda = null, soz = '';                           // soz: bu oda için sunucuda duran söz
  let donuyor = '', uyanT = 0;                           // donuyor: "döndüm" yazısı sunucuda onaylanmamış kimlik
  let katilan = null;                                    // sürmekte olan katılma: { ref, ben }
  let nesil = 0;                                         // vazgeçilen kurma/katılma: geç gelen yanıt odayı bırakır, durumu değiştirmez
  const sozSahibi = {};                                  // oda kodu → son sözü veren kimlik: eski denemenin iptali yenisinin sözünü bozmasın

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
      soz = '';                                                        // sunucu sözü kopunca tuttu; yeniden verilir
      clearTimeout(uyanT);
      if (bagliMi) {
        geldim = simdi();
        if (sonOda) { sozuGuncelle(sonOda.state); kendimiGeriAl(); }
        bekleyenler.splice(0).forEach(f => f());
      } else if (roomRef) uyanikTut(3000);
      if (bagliCb) bagliCb();
    });
  }
  const baglan = () => (bagliMi ? Promise.resolve() : new Promise(r => { bekleyenler.push(r); }));
  /** SDK bağlanamadıkça giderek seyrek dener; bu, beklemeden yeniden denetir */
  function uyandir() { if (db && !bagliMi) { db.goOffline(); db.goOnline(); } }
  /** Maçta kopuk kalan 30 sn'de yenilir, üst üste kopmada ise SDK'nın bekleyişi 20 sn'yi aşar: ara ara baştan başlatılır. Uyandırmak süren
      denemeyi de keser; aralık bu yüzden en az 10 sn'dir ve uzar, yoksa çok yavaş ağda hiç bağlanılamazdı */
  function uyanikTut(ms) { uyanT = setTimeout(() => { if (!roomRef) return; uyandir(); uyanikTut(Math.max(10000, ms * 1.5)); }, ms); }

  function sozVer(ref, kim, ne) {
    const od = ref.onDisconnect();
    sozSahibi[ref.key] = kim;
    sessiz(od.cancel());
    sessiz(ne === 'sil' ? od.remove() : od.update({ [ne + '/' + kim]: ne === 'koptu' ? zaman() : 1, leftBy: kim }));
  }
  function sozuGeriAl(ref, kim) {
    if (sozSahibi[ref.key] !== kim) return;
    delete sozSahibi[ref.key];
    sessiz(ref.onDisconnect().cancel());
  }
  function sozuGuncelle(durum) {
    const ne = durum === 'WAITING' ? 'sil' : durum === 'PLAYING' ? 'koptu' : '';
    if (!roomRef || !bagliMi || soz === ne) return;
    soz = ne;
    if (ne) sozVer(roomRef, myId, ne); else sozuGeriAl(roomRef, myId);
  }
  /** Onaylanana kadar bağlı sayılmaz (bagli), oynanamaz: ekrandaki tahta eskidir, üstüne yazılan hamle de ağ yine koparsa SDK'nın oda
      kopyasını bozar. Kimliği tutar: arada Menü'ye basan çocuğun sonraki odasına taşınmaz */
  function kendimiGeriAl() {
    if (!bagliMi || donuyor === myId || !sonOda || !(sonOda.koptu || {})[myId]) return;
    const ben = myId;
    donuyor = ben;
    islem(oda => M.dondu(oda, ben)).then(() => { if (donuyor !== ben) return; donuyor = ''; if (bagliCb) bagliCb(); });
  }

  /** Odayı işlemle değiştirir. fn(oda) yeni odayı ya da vazgeçmek için undefined döner. → yazıldı mı.
      Yerel kopya henüz yokken (null) olduğu gibi döner: sunucu gerçek değeri yollar, fn onunla yeniden çalışır.
      Oyunu bitiren yazı ekrana ancak sunucu onaylayınca gelir: yolda kaybolursa ya da rakip o an dönerse iki kazanan çıkmaz. */
  async function islem(fn) {
    if (!roomRef) return false;
    const deneme = sonOda && fn(JSON.parse(JSON.stringify(sonOda))), hemenGoster = !(deneme && deneme.state === 'OVER');
    try { const s = await roomRef.transaction(oda => (oda ? fn(oda) : oda), undefined, hemenGoster); return s.committed && !!s.snapshot.val(); } catch (e) { return false; }
  }
  /** Yanıt gelmeden ağ koparsa SDK işlemi düşürür, sunucuya varıp varmadığı bilinmez: ağ gelince yeniden denenir.
      Yalnız iki kez çalışması zararsız yazılar içindir (katılma, çıkma, silme). once(): her denemeden önce. → yazılan oda, vazgeçildiyse undefined */
  async function sonunaDek(ref, fn, once) {
    for (;;) {
      let y;
      if (once) once();
      try {
        // Vazgeçince de oda olduğu gibi geri yazılır: ağ yeni geldiyse eldeki kopya eskidir, "eskidi" yanıtı doğrusunu getirir ve fn yeniden çalışır
        const s = await ref.transaction(oda => { if (!oda) return oda; y = fn(JSON.parse(JSON.stringify(oda))); return y === undefined ? oda : y; });
        return y === undefined ? undefined : s.snapshot.val();
      } catch (e) { if (bagliMi) throw e; await baglan(); }
    }
  }

  // govde(kod, kimlik, ad, zaman) → bekleyen oda (mac.js bekleme)
  const create = govde => kurOda(govde, ++nesil);
  async function kurOda(govde, n, ek) {
    if (!ready()) throw new Error('no-db');
    await baglan();
    for (let tries = 0; tries < 6; tries++) {
      if (n !== nesil) break;
      const code = genCode(), ref = db.ref(YOL + code), ben = myId;
      sozVer(ref, ben, 'sil');
      let s;
      try { s = await ref.transaction(oda => (oda === null && n === nesil ? Object.assign(govde(code, ben, myName, zaman()), ek) : undefined)); }
      catch (e) { sozuGeriAl(ref, ben); throw e; }
      if (s.committed && n === nesil) { roomCode = code; roomRef = ref; soz = 'sil'; return code; }
      if (s.committed) await ref.remove().catch(() => {});             // kurulurken vazgeçildi
      sozuGeriAl(ref, ben);
    }
    throw new Error(n === nesil ? 'code-fail' : 'vazgecildi');
  }

  const join = code => misafirOl(code, ++nesil);
  async function misafirOl(code, n) {
    if (!ready()) throw new Error('no-db');
    code = String(code || '').toUpperCase();
    if (!KOD.test(code)) throw new Error('not-found');
    await baglan();
    const ref = db.ref(YOL + code), ben = myId, vazgecti = () => n !== nesil;
    let dinleyen, neden = 'not-found';
    try {
      // Önce bakılır (dolu ya da olmayan odaya söz verilmez); dinleyici sürer ki işlem sunucudaki odayla başlasın
      const oda = await new Promise((r, hata) => { dinleyen = ref.on('value', s => r(s.val()), hata); });
      if (!vazgecti() && !M.katilabilir(oda)) throw new Error(M.nedenKatilamaz(oda));
      if (!vazgecti()) {
        katilan = { ref, ben };
        const son = await sonunaDek(ref, o => {
          if (vazgecti()) return M.katilmaktanVazgec(o, ben);
          const y = M.misafirOl(o, ben, myName);
          if (!y) neden = M.nedenKatilamaz(o);
          return y;
        }, () => sozVer(ref, ben, vazgecti() ? 'cikti' : 'koptu'));
        if (vazgecti()) await sonunaDek(ref, o => M.katilmaktanVazgec(o, ben));
        else if (!son) throw new Error(neden);
      }
      if (vazgecti()) throw new Error('vazgecildi');
      roomCode = code; roomRef = ref; soz = 'koptu';
    } catch (e) {
      sozuGeriAl(ref, ben);
      throw e;
    } finally {
      if (katilan && katilan.ref === ref) katilan = null;
      ref.off('value', dinleyen);
    }
  }

  const bekle = ms => new Promise(r => { setTimeout(r, ms); });
  /** Katılınabilecek odaların kodu, kod sırasıyla. hizli: yalnız Hızlı Eşleş'in açtıkları */
  async function bekleyenOdalar(hizli) {
    const L = [];
    try { (await db.ref(YOL).orderByChild('state').equalTo('WAITING').once('value')).forEach(ch => { const o = ch.val(); if (M.katilabilir(o) && (!hizli || o.hizli)) L.push(ch.key); }); } catch (e) { /* liste gelmedi */ }
    return L;
  }
  /** Bekleyen odaları sırayla dener: biri bu arada dolduysa ya da bozuksa sonrakine geçer, hiçbiri kalmadıysa yeni oda kurar */
  async function quick(govde) {
    const n = ++nesil;
    if (!ready()) throw new Error('no-db');
    await baglan();
    for (const kod of (await bekleyenOdalar()).slice(0, 5)) {
      if (n !== nesil) break;
      try { return await misafirOl(kod, n); } catch (e) { if (e.message === 'vazgecildi') throw e; }
    }
    await kurOda(govde, n, { hizli: 1 });
    komsuyaBak(govde, n, 3);
  }
  /** Sınıfta "şimdi basın" denince herkes listeyi boş görüp kendi odasını kurar. Kısa süre sonra yeniden bakılır: kod sırasında tek
      sırada duran, odasını kapatıp bir önündekine katılır; çift sırada duran bekler. Böylece herkes aynı anda eşleşir */
  async function komsuyaBak(govde, n, kez) {
    await bekle(1000 + Math.random() * 1000);
    const bekliyor = () => n === nesil && !!roomRef && !!sonOda && sonOda.state === 'WAITING';
    if (!bekliyor()) return;
    const L = await bekleyenOdalar(true), i = L.indexOf(roomCode);
    if (!bekliyor()) return;
    if (i > 0 && i % 2) await tasin(L[i - 1], govde, n).catch(() => { if (n === nesil && cb) cb(null); });
    else if (kez > 1) komsuyaBak(govde, n, kez - 1);
  }
  async function tasin(hedef, govde, n) {
    const ref = roomRef, ben = myId, dinleyen = roomListener;
    ref.off('value', dinleyen);                                        // kendi silmem "oda kapandı" sanılmasın
    const silindi = await sonunaDek(ref, oda => (oda.state === 'WAITING' ? null : undefined)) === null;
    if (n !== nesil) return;
    if (!silindi) { ref.on('value', dinleyen); return; }               // bu arada biri katıldı
    sozuGeriAl(ref, ben);
    roomRef = null; roomCode = null; sonOda = null;
    try { await misafirOl(hedef, n); }
    catch (e) { if (n !== nesil) return; await kurOda(govde, n, { hizli: 1 }); komsuyaBak(govde, n, 3); }
    if (n === nesil) roomRef.on('value', dinleyen);
  }

  /** Sayfası yenilenen çocuk aynı koltuğa döner. 'bitti': dönülecek oyun kalmamış */
  async function don(code, kimlik) {
    const n = ++nesil;
    if (!ready()) throw new Error('no-db');
    await baglan();
    const ref = db.ref(YOL + code), oda = (await ref.once('value')).val(), benim = !!oda && M.dizi(oda.pids).includes(kimlik);
    if (n !== nesil) throw new Error('vazgecildi');
    if (!benim || oda.state !== 'PLAYING') {
      if (benim) sonunaDek(ref, o => M.ayril(o, kimlik)).catch(() => {});      // rakip çoktan çıktıysa biten oda silinir
      throw new Error('bitti');
    }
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
        if (oda) { sozuGuncelle(oda.state); kendimiGeriAl(); }
        cb(oda);
      });
    };
    roomRef.on('value', roomListener);
  }

  /** Bilerek çıkış; süren kurma/katılmadan vazgeçmek de budur. Çerçeve hemen ardından kapanabilir, o zaman yanıtı "eskidi" gelen
      işlem yinelenemez: maçtan çıkan önce koşulsuz "çıktım" yazar. Ağ yokken yazılmaz: SDK onu sonradan, silinmiş odaya da yollardı */
  function leave() {
    const ref = roomRef, ben = myId, dinleyen = roomListener, oynaniyor = !!sonOda && sonOda.state === 'PLAYING';
    nesil++;
    myId = genId();                                                    // sonraki odada yeni kimlik
    roomRef = null; roomCode = null; cb = null; bagliCb = null; roomListener = null; sonOda = null; soz = '';
    if (katilan) sozVer(katilan.ref, katilan.ben, 'cikti');
    katilan = null;
    if (!ref) return;
    if (oynaniyor && bagliMi) { sessiz(ref.update({ ['cikti/' + ben]: 1, leftBy: ben })); sozuGeriAl(ref, ben); }
    sonunaDek(ref, oda => M.ayril(oda, ben)).catch(() => {}).then(() => sozuGeriAl(ref, ben));
    if (dinleyen) ref.off('value', dinleyen);
  }

  return {
    init, create, join, quick, don, subscribe, islem, leave, simdi, baglan, uyandir,
    myId: () => myId, myName: () => myName, code: () => roomCode, hasDB: () => ready(), bagli: () => bagliMi && donuyor !== myId, geldim: () => geldim
  };
})();
