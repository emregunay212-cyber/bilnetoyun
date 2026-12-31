/* ============================================
   SON KART — Ağ katmanı (çevrim içi 2-4 kişi)
   Firebase RTDB: rooms/son-kart/{kod}. Alan adları ve anlamları DEĞİŞMEZ: eski sürümü açık çocukla aynı odada oynanır.
     state WAITING/PLAYING/OVER, hostId, pids, names, presence, createdAt, hands, deck, discard, curColor, dir, turn, active, saidUno, winner, last, lastDrawn
   Sırası gelen oyuncu yeni durumu yazar (update). Başkası adına yazılan her şey işlemdir (islem): bu arada değiştiyse vazgeçilir.
   Firebase yalnız hazirla() çağrılınca yüklenir; window.firebase zaten varsa (sınama) betik eklenmez.
   ============================================ */
const SonKartNet = (() => {
  const ROOT = 'rooms/son-kart/', CDN = 'https://www.gstatic.com/firebasejs/10.14.1/';
  // Özetler kök index.html'dekilerle aynıdır.
  const BETIK = [
    [CDN + 'firebase-app-compat.js', 'sha384-ZaR6mWzmJtrRibZ1Vm7SoHFr8OXjyAuGAXalGDKqbxFT18oi/z+oZLIRFkpeNor1'],
    [CDN + 'firebase-database-compat.js', 'sha384-g5H2aNdtgRBYOBLsuOAuHvUXWnw4bswmU+tYjmGc1G3JfKxl79uWwV4sQarJsLwu'],
    ['../../js/firebase-config.js', '']
  ];
  let db = null, myId = null, myName = 'Oyuncu';
  let roomCode = null, roomRef = null, cb = null, roomListener = null;
  let connRef = null, bagliMi = false, baglantiCb = null;
  let nesil = 0;                           // vazgeçilen kurma/katılma: geç gelen yanıt odayı bırakır, durumu değiştirmez

  function ready() { db = db || window.SK_DB || null; return !!db; }
  function genId() { return 'p' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
  function norm(c) { return (c || '').toLocaleUpperCase('en').replace(/[^A-Z0-9]/g, ''); }

  let govde = null, hizli = false, tasiniyor = false, sonDurum = '', tutSay = 0;     // govde(kimlik, ad): boş bekleme odası
  function init(g) {
    ready(); govde = g || null;
    myId = genId();
    try { myName = (localStorage.getItem('mp_name') || 'Oyuncu').slice(0, 16); } catch (e) { myName = 'Oyuncu'; }
  }

  // ── Firebase'i isteyince yükle ──
  const betikEkle = ([src, ozet]) => new Promise((tamam, hata) => {
    const s = document.createElement('script');
    s.src = src;
    if (ozet) { s.integrity = ozet; s.crossOrigin = 'anonymous'; }
    s.onload = tamam;
    s.onerror = () => { s.remove(); hata(new Error('no-db')); };
    document.head.appendChild(s);
  });
  let yukleme = null;
  function hazirla(sure) {
    if (ready()) return Promise.resolve();
    if (!yukleme) {
      yukleme = (async () => {
        const var_ = [() => window.firebase, () => window.firebase.database, () => window.firebase.apps === undefined || window.firebase.apps.length];
        for (let i = 0; i < 3; i++) if (!var_[i]()) await betikEkle(BETIK[i]);
        db = window.firebase.database();
      })();
      yukleme.catch(() => { yukleme = null; });
    }
    return Promise.race([yukleme, new Promise((_, hata) => { setTimeout(() => hata(new Error('no-db')), sure || 10000); })]);
  }

  // ── Varlık ── presence/{ben}=true + koparsa false; bağlantı her geldiğinde yeniden kurulur.
  // Bekleyen kurucu yalnız odayı siler: varlık kaydı da kurulursa sunucu silinen odaya "presence" yazar, hayalet oda kalır.
  function varim() {
    if (!roomRef || !myId) return;
    try { const p = roomRef.child('presence/' + myId); if (!bekleyenOda) p.onDisconnect().set(false); p.set(true); } catch (e) { /* bağlantı yok */ }
  }
  function kurucuKopunca() { try { roomRef.onDisconnect().remove(); } catch (e) { /* sahte */ } }
  let bekleyenOda = false;                 // bekleme odasının kurucusuyum: koparsam oda silinsin
  /** Bekleyen kurucu kısa süre kopunca sunucu odayı siler: aynı kodla yeniden kurulur */
  function odayiTut() {
    const ref = roomRef, ben = myId, ad = myName;
    if (!ref || !bekleyenOda || !govde || tutSay >= 3) return false;
    tutSay++;
    ref.transaction(r => {
      const y = r && r.state ? r : govde(ben, ad);
      if (y.hostId === ben) { y.presence = y.presence || {}; y.presence[ben] = true; }
      return y;
    }).then(() => { tutSay = 0; if (roomRef === ref && bekleyenOda) { kurucuKopunca(); varim(); } }).catch(() => {});
    return true;
  }
  /** Bekleyen misafir: oda bu arada silindiyse üstüne yazmaz (yerel kopya eski olabilir, o yüzden işlem).
      Sondaki false: işlemin ara değeri ekrana yansımaz. Yerel kopya boşken ara değer null'dur; yansırsa oda silinmiş sanılır, misafir menüye döner. */
  function koltugaDon() {
    const ref = roomRef, ben = myId;
    ref.transaction(r => { if (r && r.state && (r.pids || []).indexOf(ben) >= 0) { r.presence = r.presence || {}; r.presence[ben] = true; } return r; }, undefined, false)
      .then(res => { const r = res.snapshot.val(); if (roomRef === ref && r && r.state) varim(); }).catch(() => {});
  }
  function armPresence() {
    varim();
    if (connRef || !db) return;
    connRef = db.ref('.info/connected');
    let geldi = true;                      // varlığım az önce kuruldu: yalnız kopup dönünce yenilenir, odaya girerken değil
    connRef.on('value', s => {
      const dondu = !geldi;
      bagliMi = geldi = s.val() === true;
      if (bagliMi && dondu && roomRef) { if (bekleyenOda) odayiTut(); else if (sonDurum === 'WAITING') koltugaDon(); else varim(); }
      if (baglantiCb) baglantiCb(bagliMi);
    });
  }

  // kurucu: yeni bekleme odası. buildInitial(kimlik, ad) → başlangıç gövdesi.
  const create = buildInitial => { hizli = false; return kurOda(buildInitial, ++nesil); };
  async function kurOda(buildInitial, n) {
    if (!ready()) throw new Error('no-db');
    const ben = myId;
    govde = buildInitial;
    for (let tries = 0; tries < 6; tries++) {
      const code = genCode();
      const ref = db.ref(ROOT + code);
      const snap = await ref.once('value');
      if (n !== nesil) throw new Error('vazgecildi');
      if (snap.exists()) continue;
      await ref.set(buildInitial(ben, myName));
      if (n !== nesil) { ref.remove(); throw new Error('vazgecildi'); }
      roomCode = code; roomRef = ref; bekleyenOda = true; sonDurum = 'WAITING';
      kurucuKopunca();
      armPresence();
      return code;
    }
    throw new Error('code-fail');
  }

  // Bekleme odasındaki koltuğumu boşaltır
  function koltukBirak(ref, ben) {
    return ref.transaction(room => {
      if (!room || room.state !== 'WAITING') return room;
      room.pids = (room.pids || []).filter(p => p !== ben);
      if (room.names) delete room.names[ben];
      if (room.presence) delete room.presence[ben];
      return room;
    });
  }
  const koptu = (room, p) => !!room.presence && room.presence[p] === false;

  // misafir: bekleme odasına işlemle koltuk ekler. Yerel önbellek boşken işlem önce null görür; sonucu ayrıca denetlenir.
  const join = code => { hizli = false; return katil(code, ++nesil); };
  async function katil(code, n) {
    if (!ready()) throw new Error('no-db');
    const ben = myId;
    code = norm(code);
    if (code.length !== 4) throw new Error('not-found');
    const ref = db.ref(ROOT + code);
    let neden = null;
    const res = await ref.transaction(room => {
      neden = null;
      if (!room) return room;
      if (room.state !== 'WAITING' || !room.hostId) { neden = room.state ? 'started' : 'not-found'; return undefined; }
      room.pids = room.pids || [];
      if (room.pids.indexOf(ben) >= 0) return room;
      room.names = room.names || {};
      room.pids = room.pids.filter(p => {                              // sekmesi kapanmış misafirin koltuğu boşalır
        if (p === room.hostId || !koptu(room, p)) return true;
        delete room.names[p]; delete room.presence[p];
        return false;
      });
      if (room.pids.length >= 4) { neden = 'full'; return undefined; }
      room.pids.push(ben);
      room.names[ben] = myName;
      return room;
    });
    const r = res.snapshot.val();
    if (!res.committed) throw new Error(!r ? 'not-found' : neden || 'started');
    if (!r || (r.pids || []).indexOf(ben) < 0) throw new Error('not-found');
    if (n !== nesil) { koltukBirak(ref, ben); throw new Error('vazgecildi'); }
    roomCode = code; roomRef = ref; bekleyenOda = false; sonDurum = r.state;
    armPresence();
    return r;
  }

  const BIR_SAAT = 3600000;
  /** Bekleme odaları: kurucusu bağlı, yer var, bir saatten yeni. En eskisi başta: herkes aynı odada toplanır. */
  async function bekleyenler() {
    const L = [];
    let list = null, kayma = 0;
    try {
      kayma = Number((await db.ref('.info/serverTimeOffset').once('value')).val()) || 0;      // tabletin saati yanlış olabilir
      list = await db.ref('rooms/son-kart').orderByChild('state').equalTo('WAITING').once('value');
    } catch (e) { /* liste yoksa yeni oda */ }
    if (list) list.forEach(ch => {
      const r = ch.val();
      if (!r || r.state !== 'WAITING' || koptu(r, r.hostId)) return;
      const t = typeof r.createdAt === 'number' ? r.createdAt : 0, kisi = (r.pids || []).filter(p => !koptu(r, p)).length;
      if (t && Date.now() + kayma - t > BIR_SAAT) return;
      if (r.hostId === myId || (kisi >= 1 && kisi < 4)) L.push({ kod: ch.key, t, benim: r.hostId === myId, yalniz: (r.pids || []).length === 1 });
    });
    return L.sort((a, b) => a.t - b.t || (a.kod < b.kod ? -1 : 1));
  }
  async function quick(buildInitial) {
    if (!ready()) throw new Error('no-db');
    const n = ++nesil, uygun = (await bekleyenler()).filter(x => !x.benim).map(x => x.kod);
    if (n !== nesil) throw new Error('vazgecildi');
    hizli = true;
    for (const code of uygun.slice(0, 3)) { try { const room = await katil(code, n); return { joined: true, code, room }; } catch (e) { if (n !== nesil) throw e; /* dolmuş: sıradaki */ } }
    const code = await kurOda(buildInitial, n);
    return { joined: false, code };
  }

  /** İki çocuk aynı anda "Hızlı eşleş"e basınca ikisi de oda kurar. Tek başına bekleyen kurucu birkaç saniyede bir bakar:
      kendininkinden ESKİ oda varsa kendi odasını kapatıp ona geçer. → geçildi mi */
  async function eskiyeGec() {
    const eski = roomRef, n = nesil;
    if (!hizli || !bekleyenOda || tasiniyor || !eski || !bagliMi) return false;
    tasiniyor = true;
    try {
      const L = await bekleyenler(), i = L.findIndex(x => x.benim);
      if (n !== nesil || roomRef !== eski || i < 1 || !L[i].yalniz || !L[0].t) return false;
      if (roomListener) eski.off('value', roomListener);
      bekleyenOda = false;
      const kapandi = await eski.transaction(o => (!o || !o.state ? null : o.state === 'WAITING' && (o.pids || []).length === 1 ? null : undefined));
      if (n !== nesil) return false;
      if (!kapandi.committed) { bekleyenOda = true; roomListener = null; subscribe(cb); return false; }      // tam o sırada biri geldi: burada kal
      try { eski.onDisconnect().cancel(); } catch (e) { /* sahte */ }
      roomRef = null; roomListener = null;
      try { await katil(L[0].kod, n); } catch (e) { if (n !== nesil) return false; await kurOda(govde, n); }
      return true;
    } catch (e) {
      if (n === nesil && !roomRef && cb) cb(null);
      return false;
    } finally { tasiniyor = false; }
  }

  // Sayfayı yenileyen çocuk aynı koltuğa döner.
  async function don(code, pid) {
    if (!ready()) throw new Error('no-db');
    const n = ++nesil, ref = db.ref(ROOT + norm(code)), r = (await ref.once('value')).val();
    if (n !== nesil) throw new Error('vazgecildi');
    if (!r || (r.pids || []).indexOf(pid) < 0 || (r.state !== 'PLAYING' && r.state !== 'WAITING')) throw new Error('not-found');
    myId = pid; roomCode = norm(code); roomRef = ref; sonDurum = r.state; hizli = false; bekleyenOda = r.state === 'WAITING' && r.hostId === pid;
    if (bekleyenOda) kurucuKopunca();
    armPresence();
    return r;
  }

  // Oyun başlayınca "koparsam oda silinsin" iptal edilir. İptal ALT düğümlerdekini de siler: kendi varlık kaydı hemen yeniden kurulur.
  function cancelRoomDisconnect() {
    bekleyenOda = false;
    if (!roomRef) return;
    try { roomRef.onDisconnect().cancel(); } catch (e) { /* sahte */ }
    varim();
  }
  // Yeniden bekleme odası (Bir daha oyna): kurucu artık benim.
  function kurucuOl() {
    if (!roomRef) return;
    bekleyenOda = true; hizli = false;
    try { roomRef.child('presence/' + myId).onDisconnect().cancel(); } catch (e) { /* sahte */ }
    kurucuKopunca(); varim();
  }

  function subscribe(fn) {
    cb = fn;
    if (!roomRef) return;
    if (roomListener) roomRef.off('value', roomListener);
    roomListener = s => {
      let r = s.val();
      if (r && !r.state) r = null;                                     // durumu olmayan oda silinmiş odadır (kopan istemcinin artığı)
      if (!r && odayiTut()) return;
      if (r) sonDurum = r.state;
      try { cb(r); } catch (e) { console.error(e); }
    };
    roomRef.on('value', roomListener);
  }

  function update(patch) { return roomRef ? roomRef.update(patch) : Promise.resolve(); }
  /** Odayı işlemle değiştirir. fn(oda) yeni odayı ya da vazgeçmek için undefined döner. → yazıldı mı */
  async function islem(fn) {
    if (!roomRef) return false;
    try { const r = await roomRef.transaction(room => (room ? fn(room) : room)); return !!r.committed && !!r.snapshot.val(); } catch (e) { return false; }
  }

  function leave() {
    const ref = roomRef, ben = myId;
    nesil++; hizli = false; tutSay = 0; sonDurum = '';
    if (connRef) { try { connRef.off(); } catch (e) { /* sahte */ } connRef = null; }
    if (ref) {
      try { if (roomListener) ref.off('value', roomListener); ref.off(); } catch (e) { /* sahte */ }
      try { ref.child('presence/' + ben).onDisconnect().cancel(); } catch (e) { /* sahte */ }
      try { ref.onDisconnect().cancel(); } catch (e) { /* sahte */ }
      ref.once('value').then(s => {
        const r = s.val();
        if (!r) return null;
        if (!r.state) return ref.child('presence/' + ben).remove();
        if (r.state === 'WAITING' && r.hostId === ben) return ref.remove();
        if (r.state === 'WAITING') return koltukBirak(ref, ben);
        return ref.child('presence/' + ben).set(false);               // PLAYING: koltuğu yetkili istemci ya da kendi çıkışı kapatır (main.js)
      }).catch(() => {});
    }
    roomRef = null; roomCode = null; cb = null; roomListener = null; bekleyenOda = false; baglantiCb = null;
    myId = genId();                                                    // sonraki odada yeni kimlik
  }

  return {
    init, hazirla, vazgec: () => { nesil++; }, create, join, quick, eskiyeGec, don, subscribe, update, islem, leave, cancelRoomDisconnect, kurucuOl, varim, norm,
    baglanti: fn => { baglantiCb = fn; }, bagli: () => bagliMi,
    myId: () => myId, myName: () => myName, code: () => roomCode, hasDB: () => ready()
  };
})();
