/* ============================================
   ALTIN AVI — "Hazine Koyu": 2-30 kişilik toplu bilgi yarışı
   --------------------------------------------
   Herkes KENDİ HIZINDA soru çözer. Doğru cevap → kumdan çıkan 3 sandıktan birini aç
   (altın / ikiye katlama / dalga sandığı). Süre dolunca en çok altını olan kürsünün tepesinde.

   Senkron tur YOK: her oyuncu yalnız kendi verisini yazar → bir oyuncunun kopması/donması
   diğerlerini asla bekletmez. Tek paylaşılan geçiş: state PLAYING→FINISHED (transaction,
   herhangi bir istemci tetikleyebilir).

   Dalga sandığı = oda verisindeki `stealEnabled` (alan adı eski sürümle ortak, değişmez): seçilen
   sandaldaki altının %20'si dalgayla sana gelir. Öğretmen oda kurarken kapatabilir.

   Okumadan basmaya karşı:
   - Şıklar her gösterimde oyuncuya özel KARIŞIR.
   - Soru çizilince kısa OKUMA KİLİDİ: şıklar tıklanamaz (kilitliyken başlayan basış, kilit açıldıktan sonra
     kalksa da sayılmaz: bkz. basislariEskit).
   - Yanlış cevap BEDELSİZ DEĞİL: geçilemeyen bekleme (art arda yanlışla uzar) + küçük altın kaybı.
   Zaman: bitiş SUNUCU saatiyle yazılıp okunur (.info/serverTimeOffset).

   Ekran: kök `.aa-sahne` > `.aa-fon` (koy) + `.aa-icerik` (ekranlar) + `.aa-ust` (bildirim, onay
   penceresi, uçan altın; ekran değişince silinmez). Ölçek `--k` ve yerleşim sınıfı (dik / yatik / genis)
   kökün boyundan hesaplanır. Kaptanlar kimlikten YEREL olarak atanır, veritabanına yazılmaz.
   Kurallar ve sözler: js/games/altin-avi-kural.js. Resimler: tools/blender/oyunlar/altin-avi.py.
   Kendi /rooms/altin-avi/{code} Firebase yolu.
   ============================================ */

const AltinAvi = (() => {
  const id = 'altin-avi';
  const isMultiplayer = true;

  const K = window.AltinAviKural;
  const S = K.SOZ;
  const { CORRECT_SPLASH_MS, STEAL_RATE, GOLD_CAP, WRONG_LOCK_MS, WRONG_GOLD_PENALTY } = K;
  const MAX_PLAYERS = 30;
  const GAME_DURATION_DEFAULT_MS = 5 * 60000;
  const CODE_CHARS = 'ABCDEFGHJKLMNPRSTUVYZ';
  const ACILIS_MS = 450;          // sandığın açılışı (hareket azaltılmışsa beklenmez)

  // ── Oda kuranın seçimleri (createRoom öncesi doldurulur) ──
  let pendingSettings = {
    maxPlayers: 30,
    durationMin: 5,
    steal: true,                // dalga sandığı açık mı (öğretmen kapatabilir)
  };

  // ── State ──
  let kok = null;               // .aa-sahne
  let ust = null;               // bildirim ve pencere katmanı: ekran değişince silinmez
  let container = null;         // .aa-icerik: ekranlar buraya kurulur
  let myId = null;
  let myName = '';
  let myRoomCode = null;
  let roomRef = null;
  let roomListener = null;
  let isHost = false;
  let roomData = null;
  let lastRenderedPhase = null;
  let timerRafId = null;
  let coalesceRaf = null;
  let pendingCoalesced = null;
  let lastKnownMe = null;       // son sağlam oyuncu node'um (kopma sonrası self-heal için)
  let healInFlight = false;
  let connectedRef = null;      // .info/connected presence dinleyicisi (onDisconnect re-arm)
  let connectedListener = null;
  let offsetRef = null;         // .info/serverTimeOffset (sunucu − istemci saati)
  let offsetListener = null;
  let serverOffset = 0;
  let timers = [];              // bekleyen zamanlayıcılar (destroy/final/yeni oyunda temizlenir)
  let finalRoster = {};         // final ekranında id → SON BİLİNEN oyuncu kaydı (çıkanların düğümü silinse de kürsü bozulmasın)

  // Kendi-hızında oyun durumu (tamamen yerel — oda event'leri buna dokunmaz)
  let myOrder = [];             // soru indekslerinin bana özel sırası (kolaydan zora)
  let myPos = 0;
  let donenler = new Set();     // yanlış bilinip bir kez geri konan sorular
  let myAnswered = 0;
  let myCorrect = 0;
  let wrongStreak = 0;          // art arda yanlış sayısı → bekleme süresi basamağı
  let prevMyGold = 0;           // düşüş tespiti → "dalga … taşıdı" bildirimi
  let stageLocked = false;      // cevap girişi kilidi (okuma kilidi + çift tıklama koruması)
  let lastFinishTry = 0;
  let sonSira = 0;              // sıra yükselince küçük bildirim
  let sonSiraZamani = 0;
  let son30 = false;
  let tusHedefi = null;         // klavye: 1-4 / A-D hangi düğmelere gider
  let hizliArama = false;       // "Hemen oyna" ile mi katılınıyor (hata nereye yazılsın)

  // Sunucu saati: bitiş her istemcide AYNI saatle hesaplanır (kayık saatli cihaz oyunu erken bitiremez)
  function serverNow() { return Date.now() + serverOffset; }
  function watchServerOffset() {
    unwatchServerOffset();
    try {
      offsetRef = db.ref('.info/serverTimeOffset');
      offsetListener = offsetRef.on('value', (snap) => {
        const v = snap.val();
        serverOffset = typeof v === 'number' ? v : 0;
      });
    } catch (e) { offsetRef = null; offsetListener = null; }
  }
  function unwatchServerOffset() {
    if (offsetRef && offsetListener) { try { offsetRef.off('value', offsetListener); } catch (e) {} }
    offsetRef = null;
    offsetListener = null;
  }

  // Zamanlayıcılar İZLENİR: hub'a dönüşte / final ekranında / yeni oyunda kopuk DOM'a yazmasın
  function later(fn, ms) {
    const t = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
    timers.push(t);
    return t;
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  // Dalga sandığı bu odada açık mı? (eski odalarda alan yok → açık)
  function stealOn() { return !roomData || roomData.stealEnabled !== false; }
  // Altın yalnız oyun sürerken yazılır (final sonrası yolda kalan tıklamalar kürsüyü bozmasın)
  function canWriteGold() { return !!(myRoomCode && myId && roomData && roomData.state === 'PLAYING'); }

  // 30 kişilik odada her oyuncunun yazımı herkeste bir 'value' event tetikler. O(N) maliyetli
  // yeniden-çizimleri (lobi ızgarası / liderlik tablosu) kare başına TEK çizime indir.
  function scheduleCoalesced(fn) {
    pendingCoalesced = fn;
    if (coalesceRaf) return;
    coalesceRaf = requestAnimationFrame(() => {
      coalesceRaf = null;
      const f = pendingCoalesced; pendingCoalesced = null;
      if (f) f();
    });
  }

  // ── DOM helper (XSS-güvenli, sadece textContent kullanır). onBas: her parmağı ayrı izleyen basma (bkz. bas) ──
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) {
      for (const key in props) {
        if (key === 'class') el.className = props[key];
        else if (key === 'text') el.textContent = props[key];
        else if (key === 'onBas') bas(el, props[key]);
        else if (key.startsWith('on') && typeof props[key] === 'function') {
          el.addEventListener(key.substring(2).toLowerCase(), props[key]);
        }
        else if (key === 'data' && typeof props[key] === 'object') {
          for (const dk in props[key]) el.dataset[dk] = props[key][dk];
        }
        else if (props[key] !== null && props[key] !== undefined && props[key] !== false) {
          el.setAttribute(key, props[key]);
        }
      }
    }
    for (const c of children) {
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) { c.forEach(cc => cc && el.appendChild(cc)); }
      else if (typeof c === 'string' || typeof c === 'number') {
        el.appendChild(document.createTextNode(String(c)));
      } else {
        el.appendChild(c);
      }
    }
    return el;
  }

  // Basma: her pointerId ayrı izlenir → tableti tutan parmak dururken öteki parmak çalışır. Basış AYNI öğede başlayıp
  // bitmeli. `click` klavye, ekran okuyucu ve element.click() için kalır; parmak zaten işlediyse ikinci kez sayılmaz.
  let sonBasma = -1e9;
  // Ekran değişirken (kilit açılırken, sandıklar gelirken) basılı duran parmak ESKİ ekrana aittir. Altındaki öğe
  // gidince tarayıcı onun `click`ini yeni ekranda parmağın altına düşen düğmeye yollar: o tıklama yok sayılır.
  // Öteki parmak pointerup yolundan, klavye ile element.click() de detail=0 olduğu için etkilenmez.
  const basili = new Set();
  let eskiBasis = new Set(), eskiKalkis = -1e9;
  function parmakIndi(e) { if (e.isPrimary && e.pointerType !== 'mouse') basili.clear(); basili.add(e.pointerId); }
  function parmakKalkti(e) {
    basili.delete(e.pointerId);
    if (eskiBasis.delete(e.pointerId)) eskiKalkis = e.timeStamp;
  }
  function basislariEskit() { eskiBasis = new Set(basili); }
  function bas(el, fn) {
    const inen = new Set();
    const birak = (e) => { inen.delete(e.pointerId); if (!inen.size) el.classList.remove('basili'); };
    el.addEventListener('pointerdown', (e) => {
      if (el.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      inen.add(e.pointerId);
      el.classList.add('basili');
    });
    el.addEventListener('pointerup', (e) => {
      const vardi = inen.has(e.pointerId);
      birak(e);
      if (!vardi || el.disabled) return;
      const r = el.getBoundingClientRect();
      if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8) return;
      sonBasma = e.timeStamp;
      fn(e);
    });
    el.addEventListener('pointercancel', birak);
    el.addEventListener('pointerleave', birak);
    el.addEventListener('click', (e) => {
      if (e.isTrusted && e.detail > 0 && (eskiBasis.size || e.timeStamp - Math.max(sonBasma, eskiKalkis) < 700)) return;
      fn(e);
    });
  }

  // Form düğmesi (type submit) bas()'tan geçmez: önceki ekranın düğmesinden kalkan parmağın ardından gelen tık ona düşmesin
  const golgesiz = (el) => { el.addEventListener('click', (e) => { if (e.isTrusted && e.detail > 0 && e.timeStamp - sonBasma < 700) e.preventDefault(); }); return el; };

  // ── Resimler ──
  const hareket = () => !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const yol = (ad, oyun) => (window.OyunGorsel ? window.OyunGorsel.yol(oyun || id, ad) : '');
  // <img>; inmezse en çok 3 kez yeniden istenir. O sürede ve sonrasında `yok` sınıfıyla durur: CSS yedeği görünür
  // (kutu, harfli daire, altın pulu), üst çubukta ikonun yeri korunur, düğmede kısa söz çıkar.
  const inmeyen = new Set();    // 3 denemede inmeyen resim bu açılışta bir daha istenmez
  function resim(ad, sinif, oyun) {
    const r = h('img', { class: sinif || '', alt: '', draggable: 'false' });
    if (inmeyen.has(ad)) return yedek(r, ad);
    let deneme = 0;
    r.addEventListener('load', () => { r.classList.remove('yok'); if (r.parentNode && r.parentNode.classList) r.parentNode.classList.add('indi'); });
    r.addEventListener('error', () => {
      r.classList.add('yok');               // tarayıcının kırık resim simgesi görünmesin
      if (++deneme < 3) setTimeout(() => { if (r.isConnected) r.src = yol(ad, oyun) + '&t=' + deneme; }, 1500 * deneme);
      else { inmeyen.add(ad); if (r.parentNode) r.replaceWith(yedek(r, ad)); }
    });
    r.src = yol(ad, oyun);
    return r;
  }
  function yedek(r, ad) { r.classList.add('yok'); return h('i', { class: r.className, 'data-ad': ad, 'aria-hidden': 'true' }); }
  const ikon = (ad) => resim(ad, 'aa-ikon', 'ortak');
  function onYukle(adlar) { adlar.forEach((ad) => { const r = new Image(); r.src = yol(ad); }); }

  // Baş portresi: flama renginde halka; resim inene dek (ya da inmezse) adın ilk harfi görünür
  function yuz(p, sinif) {
    const k = K.kaptan(p.id);
    const e = h('span', { class: 'aa-yuz ' + (sinif || ''), 'aria-hidden': 'true' },
      h('i', { text: (p.name || '?').trim().charAt(0).toLocaleUpperCase('tr') || '?' }), resim(k.hayvan + '_yuz'));
    e.style.setProperty('--f', k.renk);
    return e;
  }
  // Boydan kaptan; poz: bekle | mutlu | dusun (yeni pozun resmi inene dek eskisi durur)
  function kaptanKur(kimlik, sinif, poz) {
    const k = K.kaptan(kimlik);
    const e = h('span', { class: 'aa-kaptan ' + (sinif || ''), 'aria-hidden': 'true' });
    e.style.setProperty('--f', k.renk);
    e.poz = (p) => {
      if (e.dataset.poz === p) return;
      e.dataset.poz = p;
      let r = e.querySelector('[data-p="' + p + '"]');
      const goster = () => { if (e.dataset.poz === p) e.querySelectorAll('img').forEach((x) => x.classList.toggle('acik', x === r)); };
      if (!r) {
        r = resim(k.hayvan + '_' + p);
        r.dataset.p = p;
        r.addEventListener('load', goster);
        e.appendChild(r);
      } else goster();
    };
    e.poz(poz || 'bekle');
    return e;
  }

  // ── Adlar kutusuna sığar ── (.aa-ad: tek satır, .aa-ad2: en çok iki satır)
  // Ad sözcük ortasından bölünmez, üç noktayla kesilmez: önce tek satırda biraz küçülür, sonra iki satıra iner,
  // gerekirse 14 px'e kadar küçülür. 14 px'te de sığmayan boşluksuz ad (16 harf) harften bölünür (aa-bol).
  function adlariSigdir(kapsam) {
    const aralik = document.createRange();
    let is = [...kapsam.querySelectorAll('.aa-ad, .aa-ad2')].filter((e) => e.getClientRects().length).map((e) => ({ e }));
    is.forEach((x) => { x.e.style.fontSize = ''; x.e.classList.remove('aa-iki', 'aa-bol'); });
    is.forEach((x) => {
      x.boy = x.taban = parseFloat(getComputedStyle(x.e).fontSize);
      x.tek = !x.e.classList.contains('aa-ad2') || !/\s/.test(x.e.textContent.trim());
    });
    // Her turda önce hepsi okunur, sonra hepsi yazılır: 30 kaptanlı listede de birkaç yerleşim hesabı yeter
    while (is.length) {
      is = is.filter((x) => {
        aralik.selectNodeContents(x.e);
        return aralik.getBoundingClientRect().width > x.e.getBoundingClientRect().width + 0.2 || (x.iki && aralik.getClientRects().length > 2);
      });
      is.forEach((x) => {
        const alt = x.tek || x.iki ? 14 : Math.max(14, x.taban * 0.8);
        if (x.boy > alt) x.boy = Math.max(alt, x.boy - Math.max(0.5, x.taban * 0.04));
        else if (!x.tek && !x.iki) { x.iki = true; x.boy = x.taban; x.e.classList.add('aa-iki'); }
        else { x.bitti = true; x.e.classList.add('aa-bol'); }
        x.e.style.fontSize = x.boy.toFixed(2) + 'px';
      });
      is = is.filter((x) => !x.bitti);
    }
  }

  // ── Lifecycle ──
  let gozlemci = null;
  function init(gameArea) {
    kokuKur(gameArea);
    document.addEventListener('click', evSor, true);
    myId = generatePlayerId();
    myName = (localStorage.getItem('mp_name') || '').trim();
    myRoomCode = null;
    isHost = false;
    roomData = null;
    lastRenderedPhase = null;
    lastKnownMe = null;
    healInFlight = false;
    odayiKurdum = false;
    donus = null;
    resetMyGameState();
    watchServerOffset();
    const kayit = donusOku();
    if (kayit) renderDonus(kayit); else renderEntryMenu();
  }

  function kokuKur(gameArea) {
    if (kok) kokuSok();
    container = h('div', { class: 'aa-icerik' });
    ust = h('div', { class: 'aa-ust' },
      h('div', { class: 'aa-toastlar' }),
      h('div', { id: 'aa-live', class: 'aa-sr-only', role: 'status', 'aria-live': 'polite' }));
    kok = h('div', { class: 'aa-sahne' },
      h('div', { class: 'aa-fon', 'aria-hidden': 'true' }), container, ust);
    kok.style.setProperty('--pano', 'url("' + yol('pano') + '")');
    // Uzun basınca tarayıcı menüsü açılmasın (yazı kutusunda yapıştırma kalsın)
    kok.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
    gameArea.appendChild(kok);
    olc();
    if (window.ResizeObserver) { gozlemci = new ResizeObserver(olc); gozlemci.observe(kok); }
    window.addEventListener('resize', olc);
    window.addEventListener('keydown', tus);
    window.addEventListener('pointerdown', parmakIndi, true);
    window.addEventListener('pointerup', parmakKalkti, true);
    window.addEventListener('pointercancel', parmakKalkti, true);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', olc);     // yazı tipi geç inerse adlar yeniden sığar
  }

  function kokuSok() {
    if (gozlemci) { gozlemci.disconnect(); gozlemci = null; }
    window.removeEventListener('resize', olc);
    window.removeEventListener('keydown', tus);
    if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', olc);
    window.removeEventListener('pointerdown', parmakIndi, true);
    window.removeEventListener('pointerup', parmakKalkti, true);
    window.removeEventListener('pointercancel', parmakKalkti, true);
    if (kok) kok.remove();
  }

  // Ölçek ve yerleşim ailesi kökün boyundan: ekran boyu değil, çünkü tam ekran ve araç çubuğu alanı değiştirir
  const REF = { dik: [390, 724, 0.8, 1.7], yatik: [844, 344, 0.75, 1.35], genis: [1334, 676, 0.76, 1.75] };
  function olc() {
    if (!kok) return;
    const w = kok.clientWidth, b = kok.clientHeight;
    if (!w || !b) return;
    const bic = b < 480 && w > b ? 'yatik' : (w < 900 || w / b < 0.95) ? 'dik' : 'genis';
    const r = REF[bic], k = Math.max(r[2], Math.min(r[3], Math.min(w / r[0], b / r[1])));
    kok.style.setProperty('--k', k.toFixed(3));
    kok.style.setProperty('--en', w + 'px');
    kok.style.setProperty('--boy', b + 'px');
    ['dik', 'yatik', 'genis'].forEach((x) => kok.classList.toggle('aa-' + x, x === bic));
    kok.classList.toggle('aa-enli', bic === 'genis' && w / k > 1420);
    kok.classList.toggle('aa-ikili', bic === 'dik' && w / k > 600);
    kok.classList.toggle('aa-basik', bic === 'genis' && b / k < 620);
    kok.classList.toggle('aa-kisa', bic === 'dik' && b / k < 690);
    kok.classList.toggle('aa-ince', w < 350);
    // Küçük telefonda tarayıcı çubukları açıkken (320x398, 568x210): dört şık birden sığsın diye üst çubuk sıkışır
    kok.classList.toggle('aa-alcak', bic === 'dik' ? b < (w < 350 ? 500 : 450) : bic === 'yatik' && b < 270);
    // Bekleme listesinde ada en az 82 px kalmıyorsa bir sütun eksilir ("Muhammed" 14 px'te 78 px)
    kok.classList.toggle('aa-dar', bic === 'genis' ? (Math.min(w - 24 * k, 1500 * k) - 538 * k) / 5 - 76 * k < 82 : bic === 'yatik' && w < 640);
    fonKur(bic === 'dik' ? 'koy_dik' : 'koy_yatay');
    if (lastRenderedPhase === 'WAITING') updateWaitingPlayers();       // sandal mı liste mi, boya göre
    adlariSigdir(kok);
  }

  function fonKur(ad) {
    const fon = kok.firstChild;
    if (fon.dataset.ad === ad) return;
    fon.dataset.ad = ad;
    clearEl(fon);
    fon.appendChild(resim(ad, 'aa-koy'));
    if (ad === 'koy_yatay') { fon.appendChild(resim('palmiye', 'aa-palmiye')); fon.appendChild(resim('palmiye', 'aa-palmiye sag')); }
  }

  function destroy() { document.removeEventListener('click', evSor, true); cleanup(); unwatchServerOffset(); kokuSok(); kok = null; }

  function cleanup() {
    clearTimers();
    if (connectedRef && connectedListener) {
      try { connectedRef.off('value', connectedListener); } catch (e) {}
    }
    connectedRef = null;
    connectedListener = null;
    lastKnownMe = null;
    healInFlight = false;
    if (roomListener && roomRef) {
      try { roomRef.off('value', roomListener); } catch (e) {}
    }
    if (timerRafId) { cancelAnimationFrame(timerRafId); timerRafId = null; }
    if (coalesceRaf) { cancelAnimationFrame(coalesceRaf); coalesceRaf = null; }
    pendingCoalesced = null;
    if (myRoomCode && myId) {
      try { db.ref('rooms/altin-avi/' + myRoomCode + '/players/' + myId).remove(); } catch (e) {}
    }
    myRoomCode = null;
    isHost = false;
    roomData = null;
    roomRef = null;
    roomListener = null;
    onayKapat();
    resetMyGameState();
  }

  function resetMyGameState() {
    myOrder = [];
    myPos = 0;
    donenler = new Set();
    myAnswered = 0;
    myCorrect = 0;
    wrongStreak = 0;
    prevMyGold = 0;
    stageLocked = false;
    lastFinishTry = 0;
    sonSira = 0;
    sonSiraZamani = 0;
    son30 = false;
    tusHedefi = null;
    finalRoster = {};
  }

  // ── Helpers ──
  function generatePlayerId() {
    return 'P' + Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
  }
  function genCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }
  function makePlayer(name) {
    return {
      id: myId,
      name: (name || 'Oyuncu').slice(0, 16),
      gold: 0,
      answered: 0,
      correct: 0,
      online: true,
      joinedAt: firebase.database.ServerValue.TIMESTAMP
    };
  }
  function playerRef(pid) {
    return db.ref('rooms/altin-avi/' + myRoomCode + '/players/' + pid);
  }
  function pickShuffledQuestions() {
    const all = (window.ALTIN_AVI_QUESTIONS || []).slice();
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all.map(q => ({ q: q.q, options: q.options.slice(), correctIdx: q.correctIdx }));
  }
  function shuffleIndices(n) {
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(i);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function playersArray() {
    if (!roomData || !roomData.players) return [];
    return Object.values(roomData.players);
  }
  function clearContainer() {
    tusHedefi = null;
    kok.classList.remove('aa-yarista');
    clearEl(container);
  }
  function clearEl(el) {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  }
  function yaz(el, metin) { if (el && el.textContent !== metin) el.textContent = metin; }

  // Ekran okuyucu duyurusu: kalıcı bir canlı bölgeye yazılır (yeni eklenen düğümdeki metin çoğu okuyucuda
  // okunmaz; boşaltıp kısa gecikmeyle doldurmak güvenilir). Görsel arayüze dokunmaz.
  function announce(msg) {
    const el = ust && ust.querySelector('#aa-live');
    if (!el) return;
    el.textContent = '';
    later(() => { el.textContent = msg; }, 60);
  }
  function toast(msg, ms, sinif) {
    if (!ust) return;
    const yer = ust.querySelector('.aa-toastlar');
    while (yer.childElementCount > 1) yer.firstChild.remove();   // üst üste yığılmasın
    const el = h('div', { class: 'aa-toast ' + (sinif || ''), role: 'status', text: msg });
    yer.appendChild(el);
    setTimeout(() => { el.remove(); }, ms || 2800);
  }
  function sfx(name) {
    if (typeof AudioManager !== 'undefined' && AudioManager.play) {
      try { AudioManager.play(name); } catch (e) {}
    }
  }
  // Üst çubuktaki ev düğmesi de yarışın ortasında sormadan atmasın: oyundan çıkan geri giremez
  function evSor(e) {
    if (!e.target.closest || !e.target.closest('#game-home') || !roomData || roomData.state !== 'PLAYING' || !ust || !ust.isConnected) return;
    e.stopImmediatePropagation();
    onay('Yarıştan ayrılıyor musun? Bu yarışa geri dönemezsin.', 'Ayrıl', leaveAndExit);
  }
  function leaveAndExit() {
    donusUnut();
    // Düğme parmak kalkarken çalışır; tarayıcının ardından yolladığı tık ana sayfada parmağın altındaki kartı açmasın
    const yut = (e) => { if (e.isTrusted && e.detail > 0) { e.stopPropagation(); e.preventDefault(); } };
    if (performance.now() - sonBasma < 700) { window.addEventListener('click', yut, true); setTimeout(() => window.removeEventListener('click', yut, true), 400); }
    cleanup();
    if (typeof App !== 'undefined' && App.showHub) App.showHub();
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtClock(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }

  // ── Klavye: şıklar 1-4 ya da A-D, sandıklar ve sandallar 1-3; Enter/Boşluk odaktaki düğme ──
  function tus(e) {
    if (!tusHedefi || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (ust && ust.querySelector('.aa-onay')) || container.querySelector('.aa-tahta')) return;
    if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const c = String(e.key).toLowerCase();
    let i = '1234'.indexOf(c);
    if (i < 0 && tusHedefi.harf) i = 'abcd'.indexOf(c);
    const b = c.length === 1 && i >= 0 ? tusHedefi.dugmeler[i] : null;
    if (!b || !b.isConnected || b.disabled) return;
    e.preventDefault();
    b.click();
  }

  // ── Onay penceresi (tarayıcının kendi penceresi tam ekrandan çıkarıyordu) ──
  let onayOdak = null;
  function onayKapat() {
    const p = ust && ust.querySelector('.aa-onay');
    if (!p) return;
    p.remove();
    if (onayOdak && onayOdak.isConnected) onayOdak.focus({ preventScroll: true });
    onayOdak = null;
  }
  function onay(baslik, evet, tamam) {
    onayKapat();
    onayOdak = document.activeElement;
    const kal = h('button', { class: 'aa-btn aa-btn-secondary aa-onay-kal', type: 'button', onBas: onayKapat }, 'Devam et');
    const git = h('button', { class: 'aa-btn aa-btn-tertiary aa-onay-evet', type: 'button', onBas: () => { onayKapat(); tamam(); } }, evet);
    const perde = h('div', { class: 'aa-onay' },
      h('div', { class: 'aa-pano aa-onay-kart', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': baslik },
        h('p', { class: 'aa-onay-soz', text: baslik }), h('div', { class: 'aa-onay-dugmeler' }, kal, git)));
    perde.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onayKapat(); }
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === kal ? git : kal).focus(); }
    });
    ust.appendChild(perde);
    kal.focus({ preventScroll: true });
  }

  // Oda sahibi: yarışı erken bitir → state FINISHED → herkeste kürsü gösterilir.
  function endGameEarly() {
    if (!isHost || !roomRef) return;
    onay('Yarış bitsin mi? Sıralama herkese gösterilir.', 'Bitir', async () => {
      if (!isHost || !roomRef) return;
      try {
        await roomRef.update({ state: 'FINISHED' });
      } catch (e) {
        console.error('endGameEarly error', e);
        toast('Yarış bitirilemedi. Bir daha dene.');
      }
    });
  }

  function topBarEndButtons() {
    return h('div', { class: 'aa-top-actions' },
      isHost ? h('button', { class: 'aa-tahta-btn', type: 'button', 'aria-pressed': 'false', onBas: tahtaDegistir }, ikon('kupa'), h('span', { text: 'Sıralamayı büyüt' })) : null,
      isHost ? h('button', { class: 'aa-end-btn', type: 'button', 'aria-label': 'Yarışı bitir', title: 'Yarışı bitir ve sıralamayı göster', onBas: endGameEarly },
        ikon('bayrak'), h('span', { text: 'Yarışı bitir' }), h('b', { class: 'aa-kisa-soz', text: 'Bitir' })) : null,
      h('button', { class: 'aa-leave-btn', type: 'button', 'aria-label': 'Ayrıl', title: 'Ayrıl',
        onBas: () => onay('Yarıştan ayrılıyor musun? Bu yarışa geri dönemezsin.', 'Ayrıl', leaveAndExit) },
        ikon('ev'), h('span', { text: 'Ayrıl' }), h('b', { class: 'aa-kisa-soz', text: 'Ayrıl' })));
  }

  // ── GİRİŞ ──
  const farePar = () => !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);

  // Koyda sandalında bekleyen kaptan (giriş, kod, bekleme ekranı)
  function sandalda(kimlik, poz, sinif) {
    return h('div', { class: 'aa-sandal ' + (sinif || ''), 'aria-hidden': 'true' }, kaptanKur(kimlik, '', poz), resim('sandal', 'aa-tekne'));
  }

  function renderEntryMenu() {
    lastRenderedPhase = 'ENTRY';
    clearContainer();

    const nameInput = h('input', { id: 'aa-name-input', type: 'text', maxlength: '16', placeholder: 'Adını yaz', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    nameInput.value = myName;
    nameInput.addEventListener('input', () => { myName = nameInput.value.trim(); });

    const adla = (sonra) => () => {
      const n = nameInput.value.trim();
      if (!n) { sfx('error'); toast('Önce adını yaz.'); nameInput.focus(); return; }
      myName = n;
      localStorage.setItem('mp_name', n);
      sfx('tap');
      sonra();
    };
    const katil = adla(() => renderJoinCode());
    const adim = (gorsel, soz) => h('li', {}, gorsel, h('span', { text: soz }));
    const kodla = golgesiz(h('button', { class: 'aa-btn aa-btn-primary', type: 'submit' }, 'Kodla katıl'));

    container.appendChild(h('div', { class: 'aa-entry' },
      h('div', { class: 'aa-giris-sahne' },
        sandalda(myId, 'mutlu'),
        h('p', { class: 'aa-etiket', text: 'Senin kaptanın: ' + K.kaptan(myId).ad })),
      h('div', { class: 'aa-pano aa-entry-card' },
        h('h2', { class: 'aa-entry-title', text: 'Altın Avı' }),
        h('p', { class: 'aa-entry-sub', text: 'Soruyu bil, sandığı aç, en çok altını sen topla!' }),
        h('ol', { class: 'aa-adimlar', 'aria-label': 'Nasıl oynanır: soruyu bil, sandığı aç, altını topla' },
          adim(h('b', { class: 'aa-soru-im', text: '?' }), 'Bil'), adim(resim('sandik_0'), 'Aç'), adim(resim('odul_3'), 'Topla')),
        h('form', { class: 'aa-entry-form', novalidate: '', onSubmit: (e) => { e.preventDefault(); katil(); } },
          h('div', { class: 'aa-entry-name' }, h('label', { for: 'aa-name-input', text: 'Kaptan adın' }), nameInput),
          h('div', { class: 'aa-entry-buttons' }, kodla,
            h('button', { class: 'aa-btn aa-btn-secondary', type: 'button', onBas: adla(() => quickPlay()) }, 'Hemen oyna'),
            h('button', { class: 'aa-btn aa-btn-tertiary', type: 'button', onBas: adla(() => renderRoomSettings()) }, 'Oda aç'))),
        h('button', { class: 'aa-back-btn', type: 'button', onBas: leaveAndExit }, 'Oyunlara dön'))));
    // Klavyeli bilgisayarda Enter hemen çalışsın; dokunmatikte ekran klavyesi kendiliğinden açılmasın
    if (myName) kodla.focus({ preventScroll: true });
    else if (farePar()) nameInput.focus({ preventScroll: true });
  }

  // ── YARIŞA DÖNÜŞ ── (sayfa yenilenince; kayıt yalnız bu sekmede, yarış bitene kadar geçerli)
  // Odaya yazılan tek şey, kısa kopmadaki onarımın da yazdığı kendi oyuncu düğümümdür: yeni yol ya da alan yok,
  // eski sürümle aynı odada çalışır. Kendi isteğiyle ayrılanın kaydı silinir (leaveAndExit).
  const DONUS_KAYDI = 'aa_yaris';
  const DONUS_BEKLE_MS = 12000;
  let odayiKurdum = false;      // odayı ilk kuran döndüğünde sahipliği geri alır (öğretmenin "Yarışı bitir" düğmesi)
  let donus = null;             // dönülen yarışın kaydı: startMyGame soru sırasını buradan sürdürür
  let donusYer = 0;             // yenilenirse sürecek soru: cevaplanan soru geri gelmez (doğrusu görülmüştür)
  let donusImza = '';
  function donusUnut() { donusImza = ''; try { sessionStorage.removeItem(DONUS_KAYDI); } catch (e) { /* depolama kapalı */ } }
  function donusSakla() {
    if (!roomData || roomData.state !== 'PLAYING' || !roomData.endsAt || !lastKnownMe || !myOrder.length) return;
    const b = lastKnownMe, imza = [myRoomCode, myId, b.gold, b.answered, b.correct, donusYer, myOrder.length, Math.round(serverOffset / 1000)].join();
    if (imza === donusImza) return;
    donusImza = imza;
    try {
      sessionStorage.setItem(DONUS_KAYDI, JSON.stringify({ kod: myRoomCode, id: myId, ben: b, kurdum: odayiKurdum, sira: myOrder, yer: donusYer,
        bitis: roomData.endsAt - serverOffset }));        // bu cihazın saatiyle: açılışta sunucu saati henüz bilinmez
    } catch (e) { /* depolama kapalı: dönüş önerilmez, yarış sürer */ }
  }
  function donusOku() {
    try {
      const d = JSON.parse(sessionStorage.getItem(DONUS_KAYDI));
      if (d && /^[A-Z]{5}$/.test(d.kod) && typeof d.id === 'string' && d.ben && d.ben.name && Array.isArray(d.sira) && d.bitis > Date.now()) return d;
    } catch (e) { /* depolama kapalı ya da kayıt bozuk */ }
    donusUnut();
    return null;
  }

  function renderDonus(d) {
    lastRenderedPhase = 'DONUS';
    clearContainer();
    const don = h('button', { class: 'aa-btn aa-btn-primary', type: 'button', onBas: () => { sfx('tap'); yarisaDon(d); } }, 'Yarışa dön');
    container.appendChild(h('div', { class: 'aa-entry aa-donus' },
      h('div', { class: 'aa-giris-sahne' }, sandalda(d.id, 'mutlu')),
      h('div', { class: 'aa-pano aa-entry-card' },
        h('h2', { class: 'aa-entry-title', text: 'Yarışın sürüyor!' }),
        h('p', { class: 'aa-entry-sub' }, h('b', { text: S.kaptanAdi(d.ben.name) + ' kaptan' }), d.ben.gold > 0 ? ', ' + d.ben.gold + ' altının seni bekliyor.' : ', sandalın seni bekliyor.'),
        h('div', { class: 'aa-entry-buttons aa-yan-yana' },
          h('button', { class: 'aa-btn aa-btn-tertiary aa-back-btn2', type: 'button', onBas: renderEntryMenu }, 'Vazgeç'), don))));
    don.focus({ preventScroll: true });
  }

  async function yarisaDon(d) {
    showLoading('Yarışına dönüyorsun');
    const benimKok = kok, yol_ = 'rooms/altin-avi/' + d.kod;
    const sureli = (soz) => Promise.race([soz, new Promise((_, ret) => setTimeout(() => ret(new Error('yanıt yok')), DONUS_BEKLE_MS))]);
    try {
      const room = (await sureli(db.ref(yol_).once('value'))).val();
      if (kok !== benimKok) return;                       // beklerken oyundan çıktı
      if (!room || room.state !== 'PLAYING' || (room.endsAt || 0) <= serverNow()) {
        donusUnut();
        renderEntryMenu();
        toast('O yarış bitti. Yeni yarışa katılabilirsin.', 4000);
        return;
      }
      // Önce silme emri: yazım sırasında ağ giderse arkada sahipsiz sandal kalmaz.
      // Eski bağlantı henüz düşmediyse düğümüm yerindedir: üzerine yazılmaz
      const dugum = db.ref(yol_ + '/players/' + d.id);
      dugum.onDisconnect().remove().catch(() => {});
      await sureli(dugum.transaction((cur) => (cur && cur.name ? undefined : Object.assign({}, d.ben, cur || {}))));
      if (d.kurdum) await sureli(db.ref(yol_ + '/hostId').transaction(() => d.id));
      if (kok !== benimKok) { dugum.remove().catch(() => {}); return; }
      myId = d.id;
      myName = d.ben.name;
      myRoomCode = d.kod;
      odayiKurdum = !!d.kurdum;
      lastKnownMe = d.ben;
      donus = d;
      attachOnDisconnect();
      listenToRoom(d.kod);
    } catch (e) {
      if (kok !== benimKok) return;
      renderDonus(d);
      toast('İnternet bağlantısı yok. Biraz sonra yine dene.', 4000);
    }
  }

  // ── ODA AYARLARI ──
  function renderSettingRow(label, options, getValue, onSelect, not) {
    const btnGroup = h('div', { class: 'aa-setting-options', role: 'group', 'aria-label': label });
    btnGroup.style.setProperty('--n', options.length);
    btnGroup.style.setProperty('--m', options.length > 4 ? 3 : options.length);   // dik ekranda satır başına
    options.forEach(opt => {
      const btn = h('button', {
        class: 'aa-setting-btn', type: 'button', 'aria-pressed': String(getValue() === opt.value),
        onBas: () => {
          onSelect(opt.value);
          sfx('tap');
          btnGroup.querySelectorAll('.aa-setting-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        }
      }, opt.label);
      btnGroup.appendChild(btn);
    });
    return h('div', { class: 'aa-setting-row' }, h('span', { class: 'aa-setting-label', text: label }), btnGroup,
      not ? h('p', { class: 'aa-setting-not', text: not }) : null);
  }

  function renderRoomSettings() {
    lastRenderedPhase = 'SETTINGS';
    clearContainer();
    const kur = h('button', { class: 'aa-btn aa-btn-primary', type: 'button', onBas: () => { sfx('tap'); createRoom(); } }, 'Odayı kur');
    container.appendChild(h('div', { class: 'aa-entry aa-ayar' },
      h('div', { class: 'aa-pano aa-entry-card' },
        h('h2', { class: 'aa-entry-title', text: 'Oda ayarları' }),
        h('div', { class: 'aa-settings-form' },
          renderSettingRow('En çok kaç kişi?', [2, 5, 10, 15, 20, 30].map(v => ({ value: v, label: String(v) })),
            () => pendingSettings.maxPlayers, v => { pendingSettings.maxPlayers = v; }),
          renderSettingRow('Kaç dakika?', [3, 5, 7, 10].map(v => ({ value: v, label: String(v) })),
            () => pendingSettings.durationMin, v => { pendingSettings.durationMin = v; }),
          renderSettingRow('Dalga sandığı', [{ value: true, label: 'Açık' }, { value: false, label: 'Kapalı' }],
            () => pendingSettings.steal, v => { pendingSettings.steal = v; },
            'Dalga, bir kaptanın altınından birazını başka sandala taşır.')),
        h('div', { class: 'aa-entry-buttons aa-yan-yana' },
          h('button', { class: 'aa-btn aa-btn-tertiary aa-back-btn2', type: 'button', onBas: renderEntryMenu }, 'Geri'), kur))));
    kur.focus({ preventScroll: true });
  }

  // ── KOD EKRANI ── (yanlış kodda çocuk burada kalır: kod yerinde durur, neden kutunun altında yazar)
  function renderJoinCode(eskiKod, ileti) {
    lastRenderedPhase = 'JOIN';
    hizliArama = false;
    clearContainer();

    // Canlı value yeniden yazımı YAPMA: input olayında .value'yu değiştirmek
    // mobil/Türkçe klavyelerin IME birleştirmesini bozup harf düşürüyordu
    // (bazen hiç yazılamıyordu). Büyük harf gösterimi CSS text-transform ile,
    // filtre/normalize Katıl'da yapılıyor. maxlength=5 uzunluğu doğal sınırlar.
    const codeInput = h('input', {
      id: 'aa-code-input', class: 'aa-code-input', maxlength: '5', 'aria-label': 'Oda kodu', 'aria-describedby': 'aa-kod-ileti',
      placeholder: 'ABCDE', autocomplete: 'off', enterkeyhint: 'go',
      autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false'
    });
    codeInput.value = eskiKod || '';
    const iletiEl = h('p', { class: 'aa-kod-ileti', id: 'aa-kod-ileti', role: 'alert', text: ileti || '' });
    codeInput.addEventListener('input', () => { iletiEl.textContent = ''; });

    const gonder = async (e) => {
      if (e) e.preventDefault();
      const code = codeInput.value.toUpperCase()
        .split('').filter(c => CODE_CHARS.includes(c)).join('');
      if (code.length !== 5) {
        // Beş harf yazdı ama biri kodlarda hiç bulunmayan bir harf (0, O, I…): "5 harfli olmalı" demek şaşırtır
        sfx('error');
        iletiEl.textContent = codeInput.value.trim().length < 5 ? 'Kod 5 harfli olmalı.' : 'Bu kodla oda yok. Kodu bir daha oku.';
        codeInput.focus();
        return;
      }
      sfx('tap');
      await joinRoom(code);
    };

    container.appendChild(h('div', { class: 'aa-entry aa-kod' },
      h('div', { class: 'aa-giris-sahne' }, sandalda(myId, ileti ? 'dusun' : 'bekle')),
      h('form', { class: 'aa-pano aa-entry-card', novalidate: '', onSubmit: gonder },
        h('h2', { class: 'aa-entry-title', text: 'Oda kodunu yaz' }),
        h('p', { class: 'aa-entry-sub', text: 'Kod, odayı kuran kişinin ekranında yazar.' }),
        h('div', { class: 'aa-code-input-wrap' }, codeInput),
        iletiEl,
        h('div', { class: 'aa-entry-buttons aa-yan-yana' },
          h('button', { class: 'aa-btn aa-btn-tertiary aa-back-btn2', type: 'button', onBas: renderEntryMenu }, 'Geri'),
          golgesiz(h('button', { class: 'aa-btn aa-btn-primary', type: 'submit' }, 'Katıl'))))));
    if (ileti) sfx('error');
    codeInput.focus({ preventScroll: true });     // hemen: gecikince çabuk basılan Enter boşa gidiyordu
  }

  // Katılamadı: kodla gelen kod ekranında kalır, "Hemen oyna" ile gelen girişe döner; ikisi de nedenini okur
  function katilamadi(code, neden) {
    if (hizliArama) { renderEntryMenu(); toast(neden, 4000); } else renderJoinCode(code, neden);
  }

  // ── ROOM OPERATIONS ──
  async function createRoom() {
    showLoading('Oda kuruluyor');
    try {
      let code, exists = true, attempts = 0;
      while (exists && attempts < 5) {
        code = genCode();
        const snap = await db.ref('rooms/altin-avi/' + code).once('value');
        exists = snap.exists();
        attempts++;
      }
      if (exists) { toast('Oda kodu üretilemedi, tekrar dene.'); renderEntryMenu(); return; }

      const questions = pickShuffledQuestions();
      if (questions.length < 4) {
        toast('Soru bankası eksik!'); renderEntryMenu(); return;
      }

      const initialData = {
        code,
        state: 'WAITING',
        hostId: myId,
        maxPlayers: pendingSettings.maxPlayers,
        durationMs: pendingSettings.durationMin * 60000,
        stealEnabled: pendingSettings.steal !== false,
        endsAt: null,
        questions,
        players: { [myId]: makePlayer(myName) },
        createdAt: firebase.database.ServerValue.TIMESTAMP
      };
      await db.ref('rooms/altin-avi/' + code).set(initialData);

      myRoomCode = code;
      odayiKurdum = true;
      isHost = true;
      attachOnDisconnect();
      listenToRoom(code);
    } catch (e) {
      console.error('[AltinAvi] createRoom error', e);
      toast('Oda kurulamadı. İnterneti kontrol edip bir daha dene.', 4000);
      renderEntryMenu();
    }
  }

  async function joinRoom(code) {
    showLoading('Koya giriliyor');
    try {
      const snap = await db.ref('rooms/altin-avi/' + code).once('value');
      const room = snap.val();
      if (!room) { katilamadi(code, 'Bu kodla oda yok. Kodu bir daha oku.'); return; }
      if (room.state !== 'WAITING') { katilamadi(code, 'Bu yarış başlamış. Yeni oda açılmasını bekle.'); return; }
      const pcount = room.players ? Object.keys(room.players).length : 0;
      if (pcount >= (room.maxPlayers ?? MAX_PLAYERS)) { katilamadi(code, 'Oda dolu.'); return; }

      await db.ref('rooms/altin-avi/' + code + '/players/' + myId).set(makePlayer(myName));
      myRoomCode = code;
      odayiKurdum = false;
      isHost = false;
      attachOnDisconnect();
      listenToRoom(code);
    } catch (e) {
      console.error('[AltinAvi] joinRoom error', e);
      katilamadi(code, 'Odaya girilemedi. İnterneti kontrol edip bir daha dene.');
    }
  }

  async function quickPlay() {
    showLoading('Açık oda aranıyor');
    hizliArama = true;
    try {
      const snap = await db.ref('rooms/altin-avi').orderByChild('state').equalTo('WAITING').once('value');
      let targetCode = null;
      snap.forEach(child => {
        const r = child.val();
        const pcount = r && r.players ? Object.keys(r.players).length : 0;
        if (!targetCode && pcount < (r.maxPlayers ?? MAX_PLAYERS)) targetCode = r.code;
      });
      if (targetCode) await joinRoom(targetCode);
      else await createRoom();
    } catch (e) {
      console.error('[AltinAvi] quickPlay error', e);
      await createRoom();
    }
  }

  // onDisconnect TEK SEFERLİKTİR: sunucu ilk kopuşta çalıştırır ve handler silinir.
  // Mobilde kısa kopma (ekran kilidi, wifi→4G) node'umuzu siler; tek-sefer kurulum
  // reconnect sonrası yenilenmez. Her bağlantıda yeniden kur (multiplayer.js deseni).
  function attachOnDisconnect() {
    if (!myRoomCode || !myId) return;
    if (connectedRef && connectedListener) {
      try { connectedRef.off('value', connectedListener); } catch (e) {}
    }
    connectedRef = db.ref('.info/connected');
    connectedListener = connectedRef.on('value', (snap) => {
      if (snap.val() !== true || !myRoomCode || !myId) return;
      try {
        db.ref('rooms/altin-avi/' + myRoomCode + '/players/' + myId).onDisconnect().remove();
      } catch (e) { console.warn('onDisconnect attach failed', e); }
    });
  }

  function listenToRoom(code) {
    roomRef = db.ref('rooms/altin-avi/' + code);
    roomListener = roomRef.on('value', (snap) => {
      const data = snap.val();
      if (!data) {
        // Final ekranındayken oda silindi (host 60 sn sonra temizler, temizlikçi 24 sa sonra):
        // podyuma bakan çocuğu "Oda kapatıldı" ile hub'a atma — ekran kalır, dinleyici bırakılır.
        if (lastRenderedPhase === 'FINISHED') {
          try { roomRef.off('value', roomListener); } catch (e) {}
          roomListener = null;
          return;
        }
        toast('Oda kapatıldı.');
        donusUnut();
        cleanup();
        if (typeof App !== 'undefined' && App.showHub) setTimeout(() => App.showHub(), 1200);
        return;
      }
      roomData = data;
      handleRoomUpdate();
    });
  }

  function handleRoomUpdate() {
    if (!roomData) return;
    const players = roomData.players || {};

    // Self-heal: kısa kopmada onDisconnect node'umu sildiyse (ya da kendi yazımlarım
    // isimsiz kısmi bir node bıraktıysa) son sağlam kopyayı geri yaz — oyuncu oyundan
    // düşmesin. Transaction ile: sağlam node'un üzerine asla yazmaz (yarış güvenli).
    const meNode = players[myId];
    if (meNode && meNode.name) {
      lastKnownMe = meNode;
      healInFlight = false;
    } else if (lastKnownMe && roomData.state !== 'FINISHED' && !healInFlight && myRoomCode) {
      healInFlight = true;
      const restored = lastKnownMe;
      playerRef(myId)
        .transaction(cur => {
          if (cur && cur.name) return; // bu arada sağlam geldi — dokunma
          // kısmi node'daki taze alanlar (gold/answered) restored'ı ezsin
          return Object.assign({}, restored, cur || {});
        })
        .catch(() => {})
        .then(() => { healInFlight = false; });
    }

    // Host migration
    if (!players[roomData.hostId]) {
      const arr = Object.values(players).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      if (arr.length > 0 && arr[0].id === myId) {
        db.ref('rooms/altin-avi/' + myRoomCode + '/hostId').transaction((cur) => {
          if (!players[cur] || cur === roomData.hostId) return myId;
          return;
        }).catch(() => {});
      }
    }
    isHost = (roomData.hostId === myId);

    if (Object.keys(players).length === 0 && !healInFlight) {
      if (roomRef) roomRef.remove().catch(() => {});
      return;
    }

    const state = roomData.state;
    if (state !== lastRenderedPhase) {
      lastRenderedPhase = state;
      if (state === 'WAITING') renderWaitingRoom();
      else if (state === 'PLAYING') startMyGame();
      else if (state === 'FINISHED') renderFinalScreen();
    } else {
      donusSakla();
      // Aynı ekran içinde sadece hafif HUD güncellemeleri (kare başına tek çizim)
      if (state === 'WAITING') scheduleCoalesced(updateWaitingPlayers);
      else if (state === 'PLAYING') scheduleCoalesced(updateGameHud);
      else if (state === 'FINISHED') scheduleCoalesced(updateFinalStandings);   // bitişte yolda kalan yazımlar podyuma yansısın
    }
  }

  // ── BEKLEME ODASI ──
  let cipler = new Map();       // id → oyuncu kartı: yerinde güncellenir (30 kişide resimler titremesin)
  function renderWaitingRoom() {
    clearContainer();
    cipler = new Map();
    container.appendChild(h('div', { class: 'aa-waiting' },
      h('div', { class: 'aa-pano aa-lobi-sol' },
        h('div', { class: 'aa-code-box' },
          h('span', { class: 'aa-code-label', text: 'Oda kodu' }),
          h('span', { class: 'aa-code-value', id: 'aa-code-value', text: myRoomCode || '?????' })),
        h('p', { class: 'aa-lobi-yol' }, 'bilnetoyun.com', h('i', { text: '›' }), 'Altın Avı', h('i', { text: '›' }), 'Kodla katıl'),
        h('p', { class: 'aa-room-settings-info', id: 'aa-room-settings-info' }),
        h('div', { class: 'aa-waiting-actions' },
          h('button', { class: 'aa-btn aa-btn-primary', type: 'button', id: 'aa-start-btn', onBas: () => { sfx('tap'); startGame(); } }, 'Yarışı başlat'),
          h('button', { class: 'aa-btn aa-btn-tertiary aa-ayril', type: 'button', onBas: leaveAndExit }, 'Ayrıl')),
        h('p', { class: 'aa-waiting-hint', id: 'aa-waiting-hint' })),
      h('div', { class: 'aa-pano aa-lobi-sag' },
        h('div', { class: 'aa-players-header' },
          h('h2', { class: 'aa-waiting-title', text: 'Kaptanlar toplanıyor' }),
          h('span', { class: 'aa-lobi-say' }, h('b', { id: 'aa-pcount', text: '0' }), h('span', { id: 'aa-maxplayers-display' }), ' kaptan')),
        h('div', { class: 'aa-players-grid', id: 'aa-players-grid' }))));
    updateWaitingPlayers();
    // Yarışta gereken resimler çocuklar beklerken insin
    onYukle(['sandik_0', 'sandik_1', 'sandik_2', 'odul_1', 'odul_2', 'odul_3', 'odul_4', 'odul_kese', 'odul_dalga', 'sandal', 'ortu'].concat(['bekle', 'mutlu', 'dusun'].map((p) => K.kaptan(myId).hayvan + '_' + p)));
  }

  function updateWaitingPlayers() {
    const grid = container.querySelector('#aa-players-grid');
    const startBtn = container.querySelector('#aa-start-btn');
    if (!grid || !roomData) return;

    const players = playersArray().sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    yaz(container.querySelector('#aa-pcount'), String(players.length));
    yaz(container.querySelector('#aa-maxplayers-display'), ' / ' + (roomData.maxPlayers ?? MAX_PLAYERS));
    yaz(container.querySelector('#aa-room-settings-info'), S.odaOzeti(Math.round((roomData.durationMs ?? GAME_DURATION_DEFAULT_MS) / 60000), stealOn()));

    // 8 kaptana kadar herkes sandalıyla koyda yüzer; kalabalıkta liste
    const boy = kok.classList;
    const yuzen = players.length <= 8 && !boy.contains('aa-alcak') && !(boy.contains('aa-yatik') && boy.contains('aa-dar'));     // çok dar yatık telefonda dört sandal yan yana, alçakta dört sıra üst üste sığmaz
    let adDegisti = grid.parentNode.classList.contains('aa-yuzen') !== yuzen;
    grid.parentNode.classList.toggle('aa-yuzen', yuzen);
    const kalan = new Set();
    players.forEach((p, i) => {
      if (!p.id) return;
      kalan.add(p.id);
      let c = cipler.get(p.id);
      if (!c || c.ad !== p.name) {
        if (c) c.el.remove();
        const adEl = h('span', { class: 'aa-chip-name aa-ad2', text: p.name || '?' });
        adDegisti = true;
        c = { ad: p.name, el: h('div', { class: 'aa-player-chip' + (p.id === myId ? ' is-me' : '') }, yuz(p), h('span', { class: 'aa-chip-yazi' }, adEl, p.id === myId ? h('span', { class: 'aa-chip-alt', text: 'sen' }) : null)) };
        cipler.set(p.id, c);
      }
      if (yuzen && !c.sandal) { c.sandal = sandalda(p.id, 'bekle'); c.el.insertBefore(c.sandal, c.el.firstChild); }
      const kurucu = p.id === roomData.hostId;          // odayı kuranın kartında bayrak
      if (kurucu !== c.el.classList.contains('is-host')) {
        c.el.classList.toggle('is-host', kurucu);
        if (kurucu) { const b = ikon('bayrak'); b.alt = 'odayı kuran'; c.el.appendChild(b); }
        else c.el.querySelector(':scope > .aa-ikon').remove();
      }
      if (grid.children[i] !== c.el) grid.insertBefore(c.el, grid.children[i] || null);
    });
    cipler.forEach((c, k) => { if (!kalan.has(k)) { c.el.remove(); cipler.delete(k); } });
    grid.style.setProperty('--satir', Math.max(3, Math.ceil(players.length / 5)));
    grid.style.setProperty('--satir4', Math.max(3, Math.ceil(players.length / 4)));
    if (adDegisti) adlariSigdir(grid);

    if (startBtn.hidden === isHost || !startBtn.dataset.kuruldu) {
      startBtn.dataset.kuruldu = '1';
      startBtn.hidden = !isHost;
      if (isHost) startBtn.focus({ preventScroll: true });
    }
    yaz(container.querySelector('#aa-waiting-hint'), S.lobiSozu(isHost, players.length));
  }

  async function startGame() {
    if (!isHost || !roomRef || !roomData) return;
    try {
      const dur = roomData.durationMs ?? GAME_DURATION_DEFAULT_MS;
      const now = serverNow();   // istemci saati DEĞİL: herkes bitişi aynı saatle hesaplar
      await roomRef.update({
        state: 'PLAYING',
        startedAt: now,
        endsAt: now + dur
      });
    } catch (e) {
      console.error('startGame error', e);
      toast('Başlatılamadı.');
    }
  }

  // ── KENDİ HIZINDA OYUN ──
  function yeniSira() {
    const qs = (roomData && roomData.questions) || [];
    myOrder = K.soruSirasi(K.zorluklar(qs, window.ALTIN_AVI_QUESTIONS), Math.random);
    myPos = 0;
    donenler = new Set();
  }

  function startMyGame() {
    takilan = new Map();
    yeniSira();
    if (donus && donus.sira.length && donus.sira.every((i) => Number.isInteger(i) && i >= 0 && i < roomData.questions.length)) {
      myOrder = donus.sira;
      myPos = Math.max(0, donus.yer | 0);
    }
    donus = null;
    const me = roomData.players && roomData.players[myId];
    myAnswered = (me && me.answered) || 0;
    myCorrect = (me && me.correct) || 0;
    prevMyGold = (me && me.gold) || 0;
    stageLocked = false;
    wrongStreak = 0;
    lastFinishTry = 0;
    sonSira = 0;
    sonSiraZamani = Date.now();
    son30 = false;
    clearTimers();
    renderGameShell();
    showQuestion();
  }

  let takilan = new Map();      // soru metni → { q, dogru, kez }: son ekranda "en çok takıldığın soru" (yalnız bu cihazda)
  let satirlar = new Map();     // id → sıralama satırı
  function renderGameShell() {
    clearContainer();
    satirlar = new Map();
    kok.classList.add('aa-yarista');

    container.appendChild(h('div', { class: 'aa-game' },
      h('div', { class: 'aa-game-top' },
        h('div', { class: 'aa-kese', 'aria-label': 'Altının' }, ikon('jeton'), h('span', { id: 'aa-my-gold', text: '0' })),
        h('div', { class: 'aa-dogru', 'aria-label': 'Doğru sayın' }, ikon('tik'), h('span', { id: 'aa-my-stats', text: S.dogruSayisi(0, 0) })),
        h('div', { class: 'aa-yatik-sira', 'aria-hidden': 'true' }, h('span', {}), h('i', { text: ' sıra' })),
        h('div', { class: 'aa-timer-wrap' }, ikon('saat'),
          h('div', { class: 'aa-timer-bar' }, h('div', { class: 'aa-timer-fill', id: 'aa-timer-fill' })),
          h('span', { class: 'aa-timer-num', id: 'aa-timer-num', text: '--:--' })),
        topBarEndButtons()),
      // Dar telefonda yalnız ad kısalır; sayı ve "altın fark" hep görünür
      h('div', { class: 'aa-konum' }, h('b', {}, h('span', {}), ' sıra', h('i', { text: 'dasın' })), h('span', {}, h('span', {}), h('span', { class: 'aa-konum-ad' }), h('span', {}))),
      h('div', { class: 'aa-yan' },
        h('div', { class: 'aa-leaderboard', id: 'aa-leaderboard' },
          h('h3', { class: 'aa-lb-title', text: 'Sıralama' }), h('div', { class: 'aa-lb-liste' })),
        kaptanKur(myId, 'aa-benim', 'bekle')),
      h('div', { class: 'aa-game-main' }, h('div', { class: 'aa-stage', id: 'aa-stage' })),
      h('div', { class: 'aa-alt-kaptan' }, kaptanKur(myId, 'aa-benim', 'bekle'))));

    renderLeaderboard();
    updateGameHud();
    startGameClock();
  }
  function sandikta(v) { const g = container.querySelector('.aa-game'); if (g) g.classList.toggle('aa-sandikta', v); }
  function poz(p) { container.querySelectorAll('.aa-benim').forEach((k) => k.poz(p)); }

  // Kesedeki sayı sayarak değişir (hareket azaltılmışsa hemen)
  let altinSayaci = null;
  function altinYaz(g) {
    const el = container.querySelector('#aa-my-gold');
    if (!el) return;
    if (altinSayaci) { cancelAnimationFrame(altinSayaci); altinSayaci = null; }
    const bas0 = Number(el.textContent) || 0, t0 = performance.now();
    if (!hareket() || bas0 === g) { yaz(el, String(g)); return; }
    const adim = () => {
      const t = Math.min(1, (performance.now() - t0) / 450);
      el.textContent = String(Math.round(bas0 + (g - bas0) * (1 - (1 - t) * (1 - t))));
      altinSayaci = t < 1 && el.isConnected ? requestAnimationFrame(adim) : null;
    };
    altinSayaci = requestAnimationFrame(adim);
  }

  // Kendi kazancımı transaction sonucundan ANINDA yaz (oda event'i + rAF beklemeden):
  // ödül tıklamasında altın gecikmesiz görünür; arka plan sekmesinde de doğru kalır.
  function setMyGoldHud(g) {
    if (typeof g !== 'number') return;
    prevMyGold = g;
    altinYaz(g);
  }

  // Oda event'i geldikçe: altınım + doğru sayım + sıralama.
  // Soru/sandık sahnesi TAMAMEN yerel — buradan asla yeniden çizilmez.
  function updateGameHud() {
    if (!roomData) return;
    const me = roomData.players && roomData.players[myId];
    if (me) {
      const g = me.gold || 0;
      if (g < prevMyGold) {
        toast(S.dalgaGoturdu(prevMyGold - g), 2600, 'aa-toast-dalga');
        sfx('error');
      }
      prevMyGold = g;
      altinYaz(g);
    }
    yaz(container.querySelector('#aa-my-stats'), S.dogruSayisi(myCorrect, myAnswered));
    renderLeaderboard();
    tahtaCiz();
  }

  function startGameClock() {
    if (timerRafId) cancelAnimationFrame(timerRafId);
    function tick() {
      if (!roomData || roomData.state !== 'PLAYING') return;
      const endsAt = roomData.endsAt || 0;
      const total = roomData.durationMs ?? GAME_DURATION_DEFAULT_MS;
      const fill = container.querySelector('#aa-timer-fill');
      const num = container.querySelector('#aa-timer-num');
      if (endsAt) {
        const remaining = Math.max(0, endsAt - serverNow());
        if (fill) fill.style.transform = 'scaleX(' + Math.min(1, remaining / total).toFixed(4) + ')';
        yaz(num, fmtClock(remaining));
        if (remaining <= 30000 && !son30) {
          son30 = true;
          const s = container.querySelector('.aa-game');
          if (s) s.classList.add('aa-son30');
          if (remaining > 3000) { toast('Son 30 saniye!', 2200); sfx('tap'); }
        }
        // Süre doldu: HERHANGİ bir istemci bitişi tetikleyebilir (host'a bağımlılık yok).
        // Transaction idempotent — ilk başaran kazanır, gerisi no-op.
        if (remaining <= 0 && roomRef && Date.now() - lastFinishTry > 2000) {
          lastFinishTry = Date.now();
          roomRef.child('state')
            .transaction(cur => (cur === 'PLAYING' ? 'FINISHED' : undefined))
            .catch(() => {});
        }
      }
      timerRafId = requestAnimationFrame(tick);
    }
    tick();
  }

  // ── SORU AKIŞI ──
  function showQuestion() {
    const stage = container.querySelector('#aa-stage');
    const qs = (roomData && roomData.questions) || [];
    if (!stage || !qs.length) return;
    if (myPos >= myOrder.length) yeniSira();        // banka bitti → yeniden karıştır, devam
    donusYer = myPos;
    donusSakla();
    const q = qs[myOrder[myPos]];

    // Şıkları BU gösterim için karıştır: doğru cevabın ekrandaki yeri her seferinde rastgele →
    // "hep aynı yere bas" (soru bankasında doğru cevap %64 B idi) işe yaramaz.
    const shown = shuffleIndices(q.options.length);
    const readMs = K.okumaSuresi(q.q);
    // Okuma kilidi: bitene dek cevap yok — önceki ekrandan devreden tıklama yeni soruyu cevaplamasın
    stageLocked = true;
    sandikta(false);
    poz('bekle');

    clearEl(stage);
    const optsRoot = h('div', { class: 'aa-options' });
    const buttons = shown.map((origIdx, pos) => {
      const btn = h('button', {
        class: 'aa-option-btn locked',
        type: 'button',
        disabled: 'disabled',
        data: { idx: String(pos) },
        onBas: () => onAnswer(origIdx === q.correctIdx, q, btn)
      },
        h('span', { class: 'aa-opt-letter', text: String.fromCharCode(65 + pos) }),
        h('span', { class: 'aa-opt-text', text: q.options[origIdx] })
      );
      if (origIdx === q.correctIdx) btn.dogruMu = true;
      optsRoot.appendChild(btn);
      return btn;
    });

    // Okuma göstergesi SORUNUN HEMEN ALTINDA, şıkların üstünde. Bitince yer değiştirmez: "Şimdi seç!" olur.
    const readFill = h('div', { class: 'aa-read-fill' });
    const readHint = h('span', { class: 'aa-read-hint', text: 'Soruyu oku' });
    const readWrap = h('div', { class: 'aa-read-wrap', 'aria-hidden': 'true' },
      readHint,
      h('div', { class: 'aa-read-bar' }, readFill)
    );
    // Kilitliyken şıklara dokunma sessiz kalmasın: kalkan tıklamayı yutar ve ipucunu vurgular
    // (devre dışı düğme olay üretmez → çocuk "bozuk" sanıp daha çok basıyordu).
    const shield = h('div', {
      class: 'aa-read-shield',
      onBas: () => {
        yaz(readHint, 'Önce oku');
        readWrap.classList.add('nudge');
        later(() => readWrap.classList.remove('nudge'), 450);
      }
    });
    optsRoot.appendChild(shield);
    stage.appendChild(h('div', { class: 'aa-pano aa-question-card' },
      h('div', { class: 'aa-question-text', text: q.q }),
      h('div', { class: 'aa-serit' }, readWrap),
      optsRoot
    ));

    readFill.style.transitionDuration = readMs + 'ms';
    void readFill.offsetWidth;            // başlangıç genişliği (0) işlensin, sonra geçiş başlasın
    readFill.style.transform = 'scaleX(1)';
    later(() => {
      basislariEskit();
      stageLocked = false;
      buttons.forEach((b) => { b.disabled = false; b.classList.remove('locked'); });
      shield.remove();
      readHint.textContent = 'Şimdi seç!';
      readWrap.classList.add('done');
      tusHedefi = { dugmeler: buttons, harf: true };
    }, readMs);
  }

  function onAnswer(correct, q, btn) {
    if (stageLocked) return;
    stageLocked = true;
    tusHedefi = null;
    myAnswered++;
    if (correct) myCorrect++;
    writeMyStats();
    yaz(container.querySelector('#aa-my-stats'), S.dogruSayisi(myCorrect, myAnswered));
    // Soru ve şıklar yerinde kalır: doğrusu yeşil, ötekiler silik (doğrusunu soruyla birlikte okusun)
    container.querySelectorAll('.aa-option-btn').forEach((b) => {
      b.disabled = true;
      b.classList.add(b.dogruMu ? 'dogru' : 'silik');
      if (b === btn && !correct) b.classList.add('yanlis');
      if (b.dogruMu) b.appendChild(ikon('tik'));
    });

    donusYer = myPos + 1;
    if (correct) {
      donusSakla();
      wrongStreak = 0;
      sfx('success');
      poz('mutlu');
      showCorrectSplash(() => renderChests());
    } else {
      // Yanlış bedelsiz DEĞİL: geçilemeyen bekleme (art arda yanlışla uzar) + küçük altın kaybı
      const lockMs = WRONG_LOCK_MS[Math.min(wrongStreak, WRONG_LOCK_MS.length - 1)];
      wrongStreak++;
      K.yanlisiDondur(myOrder, myPos, donenler);
      donusSakla();
      const t = takilan.get(q.q) || { q: q.q, dogru: q.options[q.correctIdx], kez: 0 };
      t.kez++;
      takilan.delete(q.q);
      takilan.set(q.q, t);          // sona geçer: eşitlikte en son takıldığı
      sfx('error');
      poz('dusun');
      const lossEl = showWrongSplash(q.options[q.correctIdx], lockMs);
      applyGoldPenalty(WRONG_GOLD_PENALTY).then((res) => {
        if (res.lost > 0) {
          setMyGoldHud(res.total);
          if (lossEl && lossEl.parentNode) lossEl.textContent = S.kayip(res.lost);
        }
        announce('Bu kez olmadı. Doğrusu: ' + q.options[q.correctIdx] + '.' +
          (res.lost > 0 ? ' ' + res.lost + ' altın gitti.' : '') +
          ' ' + Math.round(lockMs / 1000) + ' saniye bekle.');
      });
    }
  }

  function nextQuestion() {
    myPos++;
    showQuestion();
  }

  // answered/correct'i yalnız BEN yazarım → düz update yeterli (yarış yok).
  // gold ise ASLA düz yazılmaz: çalmalar eşzamanlı geldiği için hep transaction.
  function writeMyStats() {
    if (!myRoomCode || !myId) return;
    playerRef(myId).update({ answered: myAnswered, correct: myCorrect }).catch(() => {});
  }

  // Sorunun altındaki şerit (okuma ipinin yeri): doğru / yanlış sözü burada, soru ve şıklar yerinden oynamaz
  function seritYaz(el) {
    const s = container.querySelector('.aa-serit');
    if (!s) return false;
    clearEl(s);
    s.appendChild(el);
    return true;
  }

  // Doğru: kısa kutlama; ödül olduğu için dokununca hemen sandıklara geçilebilir.
  function showCorrectSplash(onDone) {
    let fired = false;
    const proceed = () => {
      if (fired) return;
      fired = true;
      onDone();
    };
    if (!seritYaz(h('div', { class: 'aa-splash correct' }, ikon('tik'),
      h('div', { class: 'aa-splash-title', text: 'Doğru!' }),
      h('div', { class: 'aa-splash-hint', text: 'Sandıklar geliyor' })))) return;
    // Hemen bağlanmaz: cevabı veren tıklama karta da ulaşıp sevinci hiç göstermeden geçiyordu
    const kart = container.querySelector('.aa-question-card');
    later(() => bas(kart, proceed), 250);
    announce('Doğru! Sandıklar geliyor.');
    later(proceed, CORRECT_SPLASH_MS);
  }

  // Yanlış: GEÇİLEMEZ bekleme. Hız kazandıran şey okumak; doğru cevap gösterilir, geri sayım bitince
  // kendiliğinden sonraki soruya geçilir. Döndürdüğü öğe: altın kaybı satırı (yazım bitince dolar).
  function showWrongSplash(correctText, lockMs) {
    const lossEl = h('span', { class: 'aa-splash-loss' });
    const sayi = h('b', {});
    const halka = h('div', { class: 'aa-halka', 'aria-hidden': 'true' }, sayi);
    if (!seritYaz(h('div', { class: 'aa-splash wrong locked' }, halka,
      h('div', { class: 'aa-splash-yazi' },
        h('div', { class: 'aa-splash-ust' }, h('span', { class: 'aa-splash-title', text: 'Bu kez olmadı' }), lossEl),
        h('div', { class: 'aa-splash-answer', text: S.dogrusu(correctText) }),
        h('div', { class: 'aa-splash-hint', text: 'Doğrusunu oku' }))))) return null;
    const endAt = Date.now() + lockMs;
    const step = () => {
      const left = endAt - Date.now();
      if (left <= 0) { nextQuestion(); return; }
      yaz(sayi, String(Math.ceil(left / 1000)));
      halka.style.setProperty('--oran', (left / lockMs).toFixed(3));
      later(step, Math.min(100, left));
    };
    step();
    return lossEl;
  }

  // ── SANDIKLAR ──
  // Söz verilen süreden önce çözülürse sonucu, çözülmezse null: ağ yavaşken ekran beklemez, yazım arkada sürer
  function enCok(soz, ms) {
    return new Promise((tamam) => {
      soz.then(tamam);
      later(() => tamam(null), ms);
    });
  }
  const bekle = (ms) => new Promise((r) => { if (ms > 0) later(r, ms); else r(); });

  function renderChests() {
    const stage = container.querySelector('#aa-stage');
    if (!stage) return;
    basislariEskit();
    clearEl(stage);
    sandikta(true);
    poz('bekle');
    let picked = false;

    const boxes = [0, 1, 2].map((i) => {
      // <button>: klavyeyle (Tab/Enter, 1-3) ve ekran okuyucuyla da açılabilsin
      const odul = h('span', { class: 'aa-odul', 'aria-hidden': 'true' });
      const box = h('button', { class: 'aa-chest-box', type: 'button', 'aria-label': 'Sandık ' + (i + 1), onBas: () => sec(box, odul) },
        h('span', { class: 'aa-sandik', 'aria-hidden': 'true' }, resim('sandik_0', 'k0'), resim('sandik_1', 'k1'), resim('sandik_2', 'k2')),
        odul,
        h('span', { class: 'aa-no', 'aria-hidden': 'true', text: String(i + 1) }));
      return box;
    });

    // Altının yazımı HEMEN başlar; açılış canlandırması ve ağ onayı birbirini beklemez
    const sec = async (box, odul) => {
      if (picked) return;
      picked = true;
      tusHedefi = null;
      sfx('flip');
      const reward = K.odulCek(Math.random, stealOn());
      // Seçilmeyenler kuma gömülür + DEVRE DIŞI: Tab onlara girmesin, klavye odağı Devam'a gitsin
      boxes.forEach(b => { b.disabled = true; if (b !== box) b.classList.add('dimmed'); });
      box.classList.add('opened');
      const acilis = hareket() ? ACILIS_MS : 0;
      const others = playersArray().filter(p => p.id !== myId);

      if (reward.type === 'steal' && others.length > 0) {
        odul.appendChild(resim('odul_dalga'));
        await bekle(acilis ? acilis + 500 : 0);
        renderStealTargets();
        return;
      }
      if (reward.type === 'double') {
        odul.appendChild(resim('odul_kese'));
        const yazim = applyDouble();
        const [res] = await Promise.all([enCok(yazim, K.DOUBLE_WAIT_MS), bekle(acilis)]);
        const sozEl = showChestResult(res ? S.ikiKat(res.gained) : S.ikiKatYolda, box, res ? res.gained : 1);
        if (res) setMyGoldHud(res.total);
        else yazim.then((r) => { setMyGoldHud(r.total); if (sozEl && sozEl.isConnected) yaz(sozEl, S.ikiKat(r.gained)); });
      } else {
        const amount = (reward.type === 'gold') ? reward.amount : 30;
        odul.appendChild(resim('odul_' + (amount >= 75 ? 4 : amount >= 30 ? 3 : amount >= 25 ? 2 : 1)));
        applyGoldDelta(amount).then((total) => { if (total) setMyGoldHud(total); });
        if (acilis) await bekle(acilis);
        showChestResult(S.altin(amount), box, amount);
      }
    };

    stage.appendChild(h('div', { class: 'aa-chest-wrap' },
      h('div', { class: 'aa-pano aa-chest-title' }, h('p', { class: 'aa-baslik', text: 'Bir sandık seç!' })),
      h('div', { class: 'aa-chest-grid' }, boxes)));
    tusHedefi = { dugmeler: boxes };
  }

  // Sonuç, başlığın yerine yazılır (yerleşim oynamaz); altınlar açılan yerden keseye uçar
  function showChestResult(text, kaynak, miktar) {
    const baslik = container.querySelector('.aa-chest-title');
    if (!baslik) return null;
    sfx('star');
    if (miktar > 0) { poz('mutlu'); altinUcur(kaynak, miktar); }
    clearEl(baslik);
    const soz = h('p', { class: 'aa-chest-result', text: text });
    const btn = h('button', {
      class: 'aa-btn aa-btn-primary aa-continue-btn', type: 'button',
      onBas: () => { sfx('tap'); nextQuestion(); }
    }, 'Devam');
    baslik.classList.add('aa-sonuc');
    baslik.appendChild(soz);
    baslik.appendChild(btn);
    announce(text);
    // Odak tıklanan sandıkta kaldıysa (ya da devre dışı kalıp gövdeye düştüyse) Devam'a taşı
    const a = document.activeElement, stage = container.querySelector('#aa-stage');
    if (!a || a === document.body || stage.contains(a)) btn.focus({ preventScroll: true });
    return soz;
  }

  function altinUcur(kaynak, miktar) {
    const hedef = container.querySelector('.aa-kese');
    if (!hareket() || !hedef || !kaynak || !kaynak.isConnected || !Element.prototype.animate) return;
    const k = kok.getBoundingClientRect(), a = kaynak.getBoundingClientRect(), b = hedef.getBoundingClientRect();
    const x0 = a.left + a.width / 2 - k.left, y0 = a.top + a.height * 0.35 - k.top;
    const x1 = b.left + b.height / 2 - k.left, y1 = b.top + b.height / 2 - k.top;
    const n = Math.min(10, 5 + Math.floor(miktar / 15));
    for (let i = 0; i < n; i++) {
      const p = resim('jeton', 'aa-ucan', 'ortak');
      const sx = (Math.random() - 0.5) * a.width * 0.9, sy = -a.height * (0.15 + Math.random() * 0.35);
      ust.appendChild(p);
      const t = (x, y, o) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%) scale(' + o + ')';
      const c = p.animate([
        { transform: t(x0, y0, 0.4), opacity: 0, easing: 'cubic-bezier(.2,.8,.4,1)' },
        { transform: t(x0 + sx, y0 + sy, 1), opacity: 1, offset: 0.38, easing: 'cubic-bezier(.6,0,.7,.4)' },
        { transform: t(x1, y1, 0.7), opacity: 1 },
      ], { duration: 720, delay: i * 45, fill: 'both' });
      c.onfinish = c.oncancel = () => p.remove();
    }
    hedef.classList.remove('hop');
    void hedef.offsetWidth;
    hedef.classList.add('hop');
  }

  // Dalga, seçilen sandaldan kendi kaptanıma (telefonda keseye) yuvarlanır
  function dalgaGecir(kaynak) {
    if (!hareket() || !Element.prototype.animate) return;
    const hedef = [...container.querySelectorAll('.aa-benim')].find((e) => e.offsetParent) || container.querySelector('.aa-kese');
    const k = kok.getBoundingClientRect(), a = kaynak.getBoundingClientRect(), b = hedef.getBoundingClientRect();
    const g = resim('odul_dalga', 'aa-gecen-dalga');
    ust.appendChild(g);
    const x0 = a.left + a.width / 2 - k.left, y0 = a.top + a.height * 0.6 - k.top, x1 = b.left + b.width / 2 - k.left, y1 = b.top + b.height * 0.7 - k.top;
    const t = (x, y, o) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%) scale(' + (x1 > x0 ? -o : o) + ',' + o + ')';
    const c = g.animate([
      { transform: t(x0, y0, 0.5), opacity: 0 },
      { transform: t(x0 + (x1 - x0) * 0.3, y0 - a.height * 0.18, 1.1), opacity: 1, offset: 0.35 },
      { transform: t(x0 + (x1 - x0) * 0.8, y1 + (y0 - y1) * 0.1, 1), opacity: 1, offset: 0.8 },
      { transform: t(x1, y1, 0.7), opacity: 0 },
    ], { duration: 950, easing: 'ease-in-out' });
    c.onfinish = c.oncancel = () => g.remove();
  }

  // DALGA SANDIĞI: 3 gizli sandal — kaptan ve adı seçimden sonra görünür (sürpriz korunur)
  function renderStealTargets() {
    const stage = container.querySelector('#aa-stage');
    if (!stage) return;
    basislariEskit();
    clearEl(stage);
    let picked = false;

    const others = playersArray().filter(p => p.id !== myId);
    if (others.length === 0) { renderChests(); return; }
    // Altını olanlar öncelikli (boş sandal hayal kırıklığı); hiç yoksa herkes
    const withGold = others.filter(p => (p.gold || 0) > 0);
    const pool = (withGold.length > 0 ? withGold : others)
      .slice().sort(() => Math.random() - 0.5).slice(0, 3);

    const grid = h('div', { class: 'aa-target-grid' });
    const boxes = pool.map((p, i) => {
      const nameEl = h('span', { class: 'aa-target-name aa-ad2', text: 'Gizli kaptan' });
      const statEl = h('span', { class: 'aa-target-stats' });
      const tekne = h('span', { class: 'aa-sandal', 'aria-hidden': 'true' }, h('span', { class: 'aa-ortu' }, resim('ortu')), resim('sandal', 'aa-tekne'));
      const sec = async () => {
        if (picked) return;
        picked = true;
        tusHedefi = null;
        sfx('flip');
        boxes.forEach(b => { b.disabled = true; if (b !== box) b.classList.add('silik'); });
        box.classList.add('selected');
        box.classList.remove('aa-target-hidden');
        nameEl.textContent = p.name || 'Kaptan';
        adlariSigdir(box);
        tekne.insertBefore(kaptanKur(p.id, '', 'bekle'), tekne.firstChild);
        const ad = S.kaptanAdi(p.name);
        const yazim = stealFrom(p.id);
        const [stolen] = await Promise.all([enCok(yazim, K.WAVE_WAIT_MS), bekle(hareket() ? 420 : 0)]);
        const goster = (n) => { statEl.textContent = n > 0 ? '+' + n : ''; adlariSigdir(box); };
        if (stolen !== 0) dalgaGecir(box);
        const sozEl = showChestResult(stolen === null ? S.dalgaYolda : S.dalgaGetirdi(ad, stolen), box, stolen || 0);
        if (stolen !== null) goster(stolen);
        else yazim.then((n) => { if (sozEl && sozEl.isConnected) { yaz(sozEl, S.dalgaGetirdi(ad, n)); goster(n); } });
      };
      const box = h('button', { class: 'aa-target-box aa-target-hidden', type: 'button', 'aria-label': 'Gizli kaptan ' + (i + 1), onBas: sec },
        tekne, h('span', { class: 'aa-target-yazi' }, nameEl, statEl), h('span', { class: 'aa-no', 'aria-hidden': 'true', text: String(i + 1) }));
      grid.appendChild(box);
      return box;
    });

    stage.appendChild(h('div', { class: 'aa-chest-wrap aa-dalga' },
      h('div', { class: 'aa-pano aa-chest-title' }, resim('odul_dalga', 'aa-baslik-resim'),
        h('p', { class: 'aa-baslik' }, h('b', { text: 'Dalga sandığı!' }), ' Hangi sandaldan altın gelsin?')),
      grid));
    adlariSigdir(grid);
    tusHedefi = { dugmeler: boxes };
  }

  // ── ALTIN İŞLEMLERİ (hepsi transaction — eşzamanlı çalmalarla yarış güvenli) ──
  // Oyun bittiyse (FINISHED) altın YAZILMAZ: yolda kalan kasa/çalma tıklaması podyumu bozmasın.
  // Dönen null → çağıran setMyGoldHud(null) ile hiçbir şey göstermez.
  // force: çalmanın İKİNCİ aşaması (kazanç) bitiş kapısından muaf — kurbandan düşen altın zaten yazıldı;
  // kapı arada kapanırsa altın yok olurdu (toplam korunmalı).
  function applyGoldDelta(delta, force) {
    if (force ? !(myRoomCode && myId) : !canWriteGold()) return Promise.resolve(null);
    return playerRef(myId).child('gold')
      .transaction(g => Math.max(0, Math.min(GOLD_CAP, (g || 0) + delta)))
      .then(tx => (tx && tx.snapshot ? tx.snapshot.val() : 0))
      .catch(() => 0);
  }

  // Yanlış cevap cezası: elindekinden fazlası düşmez (0'ın altına inmez). prevMyGold transaction
  // İÇİNDE (eşzamanlı) güncellenir: yerel oda olayı HUD'a ulaştığında düşüş "ÇALINDI!" sanılmasın.
  function applyGoldPenalty(amount) {
    if (!canWriteGold()) return Promise.resolve({ lost: 0, total: null });
    let lost = 0;
    return playerRef(myId).child('gold')
      .transaction(g => {
        // Düğüm silinmişse (kısa kopma → onDisconnect) YAZMA: kısmi {gold:0} düğümü self-heal'de
        // geri yüklenen altını 0'la ezerdi (yanlış cevap yüzünden tüm altını kaybetmek).
        if (g === null) return;
        const cur = g || 0;
        lost = Math.min(cur, amount);
        prevMyGold = cur - lost;
        return cur - lost;
      })
      .then(tx => (tx && tx.committed
        ? { lost, total: tx.snapshot.val() || 0 }
        : { lost: 0, total: null }))
      .catch(() => ({ lost: 0, total: null }));
  }

  function applyDouble() {
    if (!canWriteGold()) return Promise.resolve({ gained: 0, total: null });
    let gained = 0;
    return playerRef(myId).child('gold')
      .transaction(g => {
        const cur = g || 0;
        gained = Math.min(GOLD_CAP, cur * 2) - cur;
        return cur + gained;
      })
      .then(tx => (tx && tx.committed
        ? { gained, total: tx.snapshot.val() || 0 }
        : { gained: 0, total: 0 }))
      .catch(() => ({ gained: 0, total: 0 }));
  }

  async function stealFrom(targetId) {
    if (!canWriteGold() || !targetId) return 0;
    let stolen = 0;
    try {
      const tx = await playerRef(targetId).child('gold').transaction(g => {
        if (g === null) return;           // hedef silinmiş — vazgeç
        const cur = g || 0;
        stolen = Math.floor(cur * STEAL_RATE);
        return cur - stolen;
      });
      if (!tx.committed) return 0;
      if (stolen > 0) {
        const total = await applyGoldDelta(stolen, true);   // kurban zaten kaybetti → kazanç bitiş kapısından muaf
        setMyGoldHud(total);
      }
      return stolen;
    } catch (e) {
      console.error('stealFrom error', e);
      return 0;
    }
  }

  // ── SIRALAMA ── (satırlar kimliğe göre yerinde güncellenir; sıra değişince kayar)
  function renderLeaderboard() {
    const liste = container.querySelector('.aa-lb-liste');
    if (!liste) return;
    const players = K.sirala(playersArray().filter((p) => p.id));
    const myRank = players.findIndex(p => p.id === myId) + 1;
    const top = players.slice(0, 5).map((p, i) => ({ p, sira: i + 1 }));
    if (myRank > 5) top.push({ p: players[myRank - 1], sira: myRank });

    const kalan = new Set();
    let sigdir = false;
    top.forEach(({ p, sira }, i) => {
      kalan.add(p.id);
      let s = satirlar.get(p.id);
      if (!s || s.ad !== p.name) {
        if (s) s.el.remove();
        s = { ad: p.name, el: h('div', { class: 'aa-lb-row' + (p.id === myId ? ' is-me' : '') },
          h('span', { class: 'aa-lb-rank' }), yuz(p),
          h('span', { class: 'aa-lb-name aa-ad' }, h('span', { text: p.name || '?' }), p.id === myId ? h('small', { text: ' (sen)' }) : null),
          h('span', { class: 'aa-lb-gold' })) };
        s.sira = s.el.firstChild;
        s.altin = s.el.lastChild;
        satirlar.set(p.id, s);
        liste.appendChild(s.el);
      }
      s.el.style.setProperty('--i', i);
      s.el.classList.toggle('ayri', i === 5);
      yaz(s.sira, sira + '.');
      yaz(s.altin, String(p.gold || 0));
      const yer = (sira + '.' + (p.gold || 0)).length;      // altın basamak atlayınca ada kalan yer değişir
      if (s.yer !== yer) { s.yer = yer; sigdir = true; }
    });
    satirlar.forEach((s, k) => { if (!kalan.has(k)) { s.el.remove(); satirlar.delete(k); } });
    liste.style.setProperty('--n', top.length);
    if (sigdir) adlariSigdir(liste);

    const k = S.konum(players, myId), el = container.querySelector('.aa-konum');
    if (el) {
      yaz(el.firstChild.firstChild, k.sira);
      el.firstChild.hidden = !k.sira;
      k.parca.forEach((s, i) => yaz(el.lastChild.children[i], s));
    }
    const ys = container.querySelector('.aa-yatik-sira');
    if (ys) { yaz(ys.firstChild, k.sira); ys.hidden = !k.sira; }

    // Yükselince küçük bildirim (düşünce yok); art arda yağmasın
    if (myRank && sonSira && myRank < sonSira && players.length > 2 && Date.now() - sonSiraZamani > 6000) {
      sonSiraZamani = Date.now();
      toast(S.yukseldin(myRank), 1800);
      sfx('tap');
    }
    if (myRank) sonSira = myRank;
  }

  // ── TAHTA GÖRÜNÜMÜ ── (yalnız odayı kuranın ekranında, yerel): öğretmen ilk on kaptanı akıllı tahtada dev gösterir.
  // Soru altta durduğu gibi bekler; hiçbir şey yazılmaz.
  let tahtadakiler = new Map();
  function tahtaDegistir() {
    const oyun = container.querySelector('.aa-game'), dugme = container.querySelector('.aa-tahta-btn');
    if (!oyun || !dugme) return;
    const eski = oyun.querySelector('.aa-tahta');
    sfx('tap');
    if (eski) eski.remove();
    else { tahtadakiler = new Map(); oyun.appendChild(h('div', { class: 'aa-tahta' })); }
    oyun.classList.toggle('aa-tahtali', !eski);
    dugme.setAttribute('aria-pressed', String(!eski));
    yaz(dugme.querySelector('span'), eski ? 'Sıralamayı büyüt' : 'Soruya dön');
    tahtaCiz();
  }
  function tahtaCiz() {
    const yer = container.querySelector('.aa-tahta');
    if (!yer) return;
    const ilk = K.sirala(playersArray().filter((p) => p.id)).slice(0, 10), kalan = new Set();
    let sigdir = false;
    yer.classList.toggle('aa-tek-sira', ilk.length <= 5);
    ilk.forEach((p, i) => {
      kalan.add(p.id);
      let t = tahtadakiler.get(p.id);
      if (!t || t.ad !== p.name) {
        if (t) t.el.remove();
        t = { ad: p.name, sira: h('b', { class: 'aa-tahta-sira' }), altin: h('span', {}) };
        t.el = h('div', { class: 'aa-tahta-kaptan' }, sandalda(p.id, 'bekle'),
          h('div', { class: 'aa-tahta-yazi' }, t.sira, h('span', { class: 'aa-tahta-ad aa-ad', text: p.name || '?' }), h('span', { class: 'aa-tahta-altin' }, ikon('jeton'), t.altin)));
        tahtadakiler.set(p.id, t);
        yer.appendChild(t.el);
      }
      const satirda = i < 5 ? Math.min(5, ilk.length) : ilk.length - 5;
      t.el.style.setProperty('--x', (i % 5) + (5 - satirda) / 2);
      t.el.style.setProperty('--y', Math.floor(i / 5));
      yaz(t.sira, String(i + 1));
      yaz(t.altin, String(p.gold || 0));
      const hane = String(p.gold || 0).length;
      if (t.hane !== hane) { t.hane = hane; sigdir = true; }
    });
    tahtadakiler.forEach((t, k) => { if (!kalan.has(k)) { t.el.remove(); tahtadakiler.delete(k); } });
    if (sigdir) adlariSigdir(yer);
  }

  // ── SON EKRAN ──
  // Sıralama görünümü: kürsü + benim satırım + başlık. renderFinalScreen VE bitişten sonra
  // gelen yazımlar (updateFinalStandings) aynı yerden çizer → cihazlar aynı sonucu gösterir.
  // Kaynak canlı oyuncu listesi DEĞİL, finalRoster: kürsüye bakan biri çıkınca (ya da sekmesi kapanınca)
  // düğümü silinir; canlı listeden çizersek herkesin sıralaması kayar. Roster yalnız günceller, asla silmez.
  function mergeFinalRoster() {
    const ps = (roomData && roomData.players) || {};
    Object.keys(ps).forEach((k) => {
      const p = ps[k];
      if (!p || !p.name) return;          // isimsiz kısmi düğüm (self-heal öncesi) kürsüye girmesin
      finalRoster[k] = Object.assign({ id: k }, finalRoster[k], p);
    });
  }

  function standingsView() {
    mergeFinalRoster();
    const players = K.sirala(Object.keys(finalRoster).map((k) => finalRoster[k]));
    const myRank = players.findIndex(p => p.id === myId) + 1;
    const me = players[myRank - 1];
    return {
      ilkUc: players.slice(0, 3),
      myRank,
      rankText: me ? S.sonSozu(myRank, me.gold || 0, me.answered || 0, me.correct || 0).replace(/ · /g, '\u00A0· ') : '',     // satır noktayla başlamasın
      titleText: S.basariBasligi(myRank)
    };
  }

  // Kürsü yalnız sıralama değişince yeniden kurulur; yalnız altın değişince sayı güncellenir
  function kursuKur(podium, ilkUc) {
    const imza = ilkUc.map((p) => p.id + p.name).join('|');
    if (podium.dataset.imza !== imza) {
      podium.dataset.imza = imza;
      clearEl(podium);
      [1, 0, 2].forEach((r) => {
        const p = ilkUc[r];
        if (!p) return;
        podium.appendChild(h('div', { class: 'aa-podium-slot rank-' + (r + 1) + (p.id === myId ? ' is-me' : '') },
          kaptanKur(p.id, '', 'mutlu'),
          h('div', { class: 'aa-basamak' }, resim('kursu_' + (r + 1)),
            h('div', { class: 'aa-basamak-yazi' }, h('b', { class: 'aa-podium-sira', text: String(r + 1) }),
              h('span', { class: 'aa-podium-name aa-ad2', text: p.name || '?' }),
              h('span', { class: 'aa-podium-gold' }, ikon('jeton'), h('span', {}))))));
      });
      if (podium.isConnected) adlariSigdir(podium);
    }
    ilkUc.forEach((p, r) => yaz(podium.querySelector('.rank-' + (r + 1) + ' .aa-podium-gold span'), String(p.gold || 0)));
  }

  // Bitiş anında yolda olan yazımlar (son sandık, son cevap) sonradan gelir; kürsü bir kez çizilip
  // kalırsa iki cihaz farklı kazanan gösterebilir → sonraki oda olaylarında sıralamayı tazele.
  function updateFinalStandings() {
    const podium = container.querySelector('#aa-podium');
    if (!podium || !roomData) return;
    const v = standingsView();
    kursuKur(podium, v.ilkUc);
    yaz(container.querySelector('#aa-my-rank'), v.rankText);
    yaz(container.querySelector('#aa-final-title'), v.titleText);
  }

  // Çocuk yarıştan bir şey öğrenmiş çıksın: en çok yanlış yaptığı soru ve doğrusu
  function enTakilan() {
    let t = null;
    takilan.forEach((x) => { if (!t || x.kez >= t.kez) t = x; });
    return t && h('p', { class: 'aa-takilan' }, h('span', { text: 'En çok takıldığın soru: ' + t.q + ' ' }), h('b', { text: S.dogrusu(t.dogru) }));
  }

  function renderFinalScreen() {
    if (timerRafId) { cancelAnimationFrame(timerRafId); timerRafId = null; }
    clearTimers();          // bekleyen okuma kilidi / geri sayım son ekrana yazmasın
    onayKapat();
    donusUnut();
    stageLocked = true;
    clearContainer();

    const v = standingsView();
    const podium = h('div', { class: 'aa-podium', id: 'aa-podium' });
    kursuKur(podium, v.ilkUc);
    const yeni = h('button', {
      class: 'aa-btn aa-btn-primary', type: 'button',
      onBas: () => {
        cleanup();
        myId = generatePlayerId();
        renderEntryMenu();
      }
    }, 'Yeni yarış');

    container.appendChild(h('div', { class: 'aa-final' }, podium,
      h('div', { class: 'aa-pano aa-final-card' },
        h('h2', { class: 'aa-final-title', id: 'aa-final-title', text: v.titleText }),
        h('div', { class: 'aa-my-rank' }, yuz({ id: myId, name: myName }), h('span', { id: 'aa-my-rank', text: v.rankText })),
        enTakilan(),
        h('div', { class: 'aa-final-buttons' },
          h('button', { class: 'aa-btn aa-btn-tertiary', type: 'button', onBas: leaveAndExit }, 'Oyunlara dön'), yeni))));
    adlariSigdir(podium);
    yeni.focus({ preventScroll: true });
    announce(v.titleText + ' ' + v.rankText);

    sfx('complete');
    if (typeof Particles !== 'undefined' && Particles.celebrate && v.myRank > 0 && v.myRank <= 3) {
      try { Particles.celebrate(); } catch (e) {}
    }

    if (isHost) {
      later(() => {
        if (roomRef && roomData && roomData.state === 'FINISHED') {
          roomRef.remove().catch(() => {});
        }
      }, 60000);
    }
  }

  // ── BEKLEME ──
  function showLoading(msg) {
    clearContainer();
    container.appendChild(
      h('div', { class: 'aa-loading' }, sandalda(myId, 'bekle'),
        h('p', { class: 'aa-pano aa-loading-text', role: 'status', text: msg })));
  }

  // ── PUBLIC ──
  return { id, isMultiplayer, init, destroy };
})();
