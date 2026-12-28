/* ============================================
   KELİMELİK — UI + Akış: Menü + Robota karşı + Tek başına alıştırma + Online 1v1
   Çekirdek: engine.js (yerleşim ve puan) + mac.js (maç kuralları) + dict.js (sözlük) + ai.js (robot) + net.js (RTDB oda).
   Üç yol da aynı `room` nesnesini kullanır; yerel oyunda kimlikler BEN ve ROBOT'tur. Kurala bu dosyada karar verilmez.
   ============================================ */
/* global KelimelikMac */
const KelimelikGame = (() => {
  const E = KelimelikEngine, M = KelimelikMac, D = KelimelikDict, NET = (typeof KelimelikNet !== 'undefined' ? KelimelikNet : null);
  const BEN = 'ben', ROBOT = 'robot', AG_SURE = 10000, SOZLUK_SURE = 25000, ODA_KEY = 'kl_oda';
  const CIFT_DOKUNUS = 450;                              // ms: bu süre içindeki ikinci dokunuş, çift dokunuşun ikincisidir
  const KAYMA = 10, GOLGE = 48, KALDIR = 42, YUKSEL = 75;   // px: bundan çok kayan parmak taşı sürükler · sürüklenen taşın eni (style.css .kl-golge) · parmağın bu kadar üstünde durur · tahtaya doğru bu kadar yolda oraya çıkar
  const BAGLANAMADI = 'Bağlanılamadı. İnternetini denetle, sonra yeniden dene.', SOZLUK_YOK = 'Sözlük inmedi. İnternetini denetle, sonra yeniden dene.';
  const HATA = { 'not-found': 'Oda bulunamadı.', full: 'Oda dolu.', over: 'Bu oyun bitmiş.', bitti: 'Önceki oyunun bitti.', sozluk: SOZLUK_YOK };
  // tahta, sozler: odanın çizilen hâli ve tahtada duran sözcükler. placed: henüz oynanmamış taşlar { r, c, id, letter, joker }
  let root, mode = null, room = null, tahta, sozler, myRack = [], placed = [], selId = null, cellEls, ui, uidC = 0;
  let aiDifficulty = 'orta', robotT = 0, kopmaT = 0;
  let yollaniyor = false;                                // çevrim içi hamle sunucuda: onaylanana kadar yenisi yapılamaz
  let isNo = 0;                                          // ekran değişince artar: yarıda kalan iş (oda kurma, sözlük) sonradan ekrana dokunmaz

  const $ = id => document.getElementById(id);
  const clear = el => { while (el && el.firstChild) el.removeChild(el.firstChild); };
  const uid = () => 'k' + (++uidC);
  const myId = () => (mode === 'online' ? NET.myId() : BEN);
  const robotlu = () => mode === 'solo' && !!M.rakip(room, BEN);

  function init(r) {
    root = r;
    D.load();
    try { if (NET) NET.init(); } catch (e) { console.warn('[Kelimelik] bağlantı kurulamadı:', e); }
    kalkan = document.createElement('div'); kalkan.className = 'kl-kalkan'; document.body.appendChild(kalkan);
    document.addEventListener('pointerdown', e => {
      const ayniYer = parmak && Math.hypot(e.clientX - parmak.clientX, e.clientY - parmak.clientY) < 40;
      parmak = e;
      if (e.isPrimary && suruyor) suruyor();                               // önceki parmağın kalktığı bildirilmemiş
      if (ayniYer) document.querySelectorAll('.yeni').forEach(beklet);      // aynı yere basmayı sürdürüyor: parmağı durana dek
    });
    document.addEventListener('click', () => { tikAn = performance.now(); }, true);
    window.addEventListener('kelimelik-cik', birak);     // ana sayfa oyunu kapatıyor (js/games/kelimelik.js): bilerek çıkıştır
    const oda = odaOku();
    if (!oda) showMenu();
    else if (NET && NET.hasDB()) donusEkrani(oda);
    else hataEkrani(BAGLANAMADI, () => location.reload(), 'Vazgeç');       // SDK inmedi: koltuk kaydı silinmez
  }
  /** Sürmekte olan her şeyi bırakır: oda, robotun sayacı, harf penceresi, yarıda kalan iş */
  function birak() {
    isNo++;
    clearTimeout(robotT); clearTimeout(kopmaT);
    pencereKapat();
    odaSil();
    if (NET) NET.leave();
    mode = null; room = null; yollaniyor = false;
  }

  // Maç sürerken sayfası yenilenen çocuk aynı koltuğa döner; kayıt yalnız bu sekmededir
  const odaOku = () => { try { const o = JSON.parse(sessionStorage.getItem(ODA_KEY)); return o && o.kod && o.ben ? o : null; } catch (e) { return null; } };
  const odaYaz = () => { try { sessionStorage.setItem(ODA_KEY, JSON.stringify({ kod: NET.code(), ben: NET.myId() })); } catch (e) { /* depo kapalı */ } };
  const odaSil = () => { try { sessionStorage.removeItem(ODA_KEY); } catch (e) { /* depo kapalı */ } };

  /** Yeni çıkan ekran ya da pencere kısa süre dokunuş almaz (klavye çalışır): çift dokunuşun ikincisi, altta beliren düğmeye basmasın */
  function beklet(el) {
    el.classList.add('yeni');
    clearTimeout(el.yeniT);
    el.yeniT = setTimeout(() => el.classList.remove('yeni'), CIFT_DOKUNUS);
  }
  let kalkan, parmak, tikAn = -1000;
  /** Yalnız son dokunulan yer kapanır, ekranın kalanı hemen çalışır */
  function parmagiKapat() {
    if (!parmak) return;
    kalkan.style.left = parmak.clientX + 'px'; kalkan.style.top = parmak.clientY + 'px';
    beklet(kalkan);
  }
  let sonYer = null, sonAn = 0;
  /** Aynı taşa ya da kareye çift dokunuşun ikincisi mi: ilkini geri almasın (seçileni bırakmasın, konanı rafa yollamasın) */
  function ikinciMi(yer) {
    const an = performance.now(), evet = yer === sonYer && an - sonAn < CIFT_DOKUNUS;
    sonYer = yer; sonAn = an;
    return evet;
  }
  /** Ekranı boşaltır. oyunda: tahta ekranı mı (style.css yerleşimi bu sınıfa bakar). Çocuğun dokunuşuyla değişen ekranda yalnız o yer
      kapanır; kendiliğinden değişende (rakip çıktı, robot bitirdi) çocuk o an başka yere basıyor olabilir, tümü kapanır */
  function ekranAc(oyunda) {
    if (suruyor) suruyor();
    clear(root); document.body.classList.toggle('kl-oyunda', oyunda);
    if (performance.now() - tikAn < 50) parmagiKapat(); else beklet(root);
  }

  function tileEl(letter, opts) {
    const t = document.createElement('div');
    t.className = 'kl-tile' + (opts && opts.neu ? ' neu' : '') + (opts && opts.sel ? ' sel' : '') + (letter === '*' || (opts && opts.joker) ? ' joker' : '');
    const s = document.createElement('span'); s.textContent = letter === '*' ? '·' : letter; t.appendChild(s);
    const v = document.createElement('span'); v.className = 'v'; v.textContent = opts && opts.joker ? 0 : E.letterValue(letter); t.appendChild(v);
    return t;
  }

  /* ---------------- MENÜ ---------------- */
  /** Boş menü ekranı: başlık ve altındaki satırlar */
  function menuEkrani(baslik, ...satirlar) {
    ekranAc(false);
    const w = document.createElement('div'); w.className = 'kl-menu';
    const h = document.createElement('h1'); h.className = 'kl-title'; h.textContent = baslik; w.appendChild(h);
    for (const s of satirlar) if (s) { const p = document.createElement('p'); p.className = 'kl-sub'; p.textContent = s; w.appendChild(p); }
    root.appendChild(w);
    return w;
  }
  const mk = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'kl-mbtn' + (cls ? ' ' + cls : ''); b.textContent = label; b.addEventListener('click', fn); return b; };
  function showMenu(ileti) {
    birak();
    const w = menuEkrani('KELİMELİK', 'Türkçe Kelime Oyunu');
    // Durum ve hata cümlesi başlığın altında, tanıtım satırının yerinde durur: alçak ekranda da görünür, düğmeleri kaydırmaz
    const bilgi = document.createElement('div'); bilgi.className = 'kl-bilgi'; bilgi.appendChild(w.lastChild); w.appendChild(bilgi);
    const er = document.createElement('p'); er.className = 'kl-menuerr'; er.id = 'kl-menuerr'; er.setAttribute('role', 'status'); er.textContent = ileti || ''; bilgi.prepend(er);
    if (NET && NET.hasDB()) {
      const cevrimIci = [mk('⚡ Hızlı Eşleş', 'primary', onQuick), mk('🏠 Oda Kur', null, onCreate)];
      cevrimIci.forEach(b => w.appendChild(b));
      const row = document.createElement('div'); row.className = 'kl-joinrow';
      const inp = document.createElement('input'); inp.className = 'kl-code'; inp.id = 'kl-joincode'; inp.placeholder = 'ODA KODU'; inp.maxLength = 4; inp.autocapitalize = 'characters';
      inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
      const kat = mk('Katıl', null, () => onJoin(inp.value)); row.appendChild(inp); row.appendChild(kat); w.appendChild(row);
      cevrimIci.push(inp, kat); cevrimIci.forEach(b => b.setAttribute('data-ag', ''));
    } else {
      const wn = document.createElement('p'); wn.className = 'kl-warn'; wn.textContent = 'Online bağlantı kurulamadı — yalnız alıştırma modu.'; w.appendChild(wn);
    }
    const or = document.createElement('div'); or.className = 'kl-or'; or.textContent = '— veya —'; w.appendChild(or);
    w.appendChild(mk('🤖 Yapay Zekaya Karşı', 'ai', showAIDiff));
    w.appendChild(mk('🎯 Tek Başına Alıştır', null, () => sozlukle(startSolo)));
  }
  function menuErr(t) {
    const e = $('kl-menuerr');
    if (!e) return;
    e.textContent = t || '';
    const k = e.getBoundingClientRect(), sayfa = document.scrollingElement;
    if (t && (k.top < 0 || k.bottom > window.innerHeight)) sayfa.scrollTop += k.top - 8;      // menüyü aşağı kaydırmış çocuk da görsün
  }
  /** Olmadı: neden, "Yeniden dene" ve çıkış */
  function hataEkrani(ileti, tekrar, cikis) {
    const w = menuEkrani('KELİMELİK', ileti);
    w.lastChild.setAttribute('role', 'status');
    w.appendChild(mk('Yeniden dene', 'primary', tekrar));
    w.appendChild(cikisDugmesi(cikis));
  }

  /** Sözlük inmeden oyun başlamaz: yoksa doğru sözcük "yok" denip geri çevrilir, robot da hep pas geçerdi */
  function sozlukle(basla) {
    if (D.isLoaded()) { basla(); return; }
    birak();
    const n = isNo;
    menuEkrani('KELİMELİK', 'Sözlük iniyor...').appendChild(cikisDugmesi('← Menü'));
    sureli(D.load(), SOZLUK_SURE).catch(() => false).then(oldu => {
      if (n !== isNo) return;
      if (oldu) basla(); else hataEkrani(SOZLUK_YOK, () => sozlukle(basla), '← Menü');
    });
  }
  function sureli(is, ms) {
    let t;
    return Promise.race([is, new Promise((_, hata) => { t = setTimeout(() => hata(new Error('sure')), ms); })]).finally(() => clearTimeout(t));
  }
  function cikisDugmesi(yazi) { const b = document.createElement('button'); b.className = 'kl-exit'; b.textContent = yazi; b.addEventListener('click', () => showMenu()); return b; }

  /* ---------------- ORTAK OYUN EKRANI ---------------- */
  function buildGameUI() {
    ekranAc(true);
    ui = {}; placed = []; selId = null; myRack = [];
    const hud = document.createElement('div'); hud.className = 'kl-hud';
    const chip = (id, label) => { const d = document.createElement('div'); d.className = 'kl-stat'; const b = document.createElement('b'); b.id = id; b.textContent = '0'; const s = document.createElement('span'); s.id = id + '-l'; s.textContent = label; d.appendChild(b); d.appendChild(s); return d; };
    hud.appendChild(chip('kl-me', 'SEN'));
    hud.appendChild(chip('kl-bag', 'TORBA'));
    hud.appendChild(chip('kl-opp', 'RAKİP'));
    root.appendChild(hud);
    const msg = document.createElement('div'); msg.className = 'kl-msg info'; msg.id = 'kl-msg'; msg.setAttribute('role', 'status'); root.appendChild(msg);
    const boardEl = document.createElement('div'); boardEl.className = 'kl-board'; boardEl.tabIndex = -1;
    cellEls = [];
    for (let r = 0; r < E.SIZE; r++) {
      cellEls[r] = [];
      for (let c = 0; c < E.SIZE; c++) {
        const cell = document.createElement('div'); cell.className = 'kl-cell';
        const sp = E.SPECIALS[r][c];
        if (r === E.CENTER && c === E.CENTER) cell.classList.add('center');
        else if (sp) cell.classList.add(sp.toLowerCase());
        cell.addEventListener('click', () => onCell(r, c));
        cell.addEventListener('dragover', e => { if (canDrop(r, c)) { e.preventDefault(); cell.classList.add('drop-ok'); } });
        cell.addEventListener('dragleave', () => cell.classList.remove('drop-ok'));
        cell.addEventListener('drop', e => { e.preventDefault(); cell.classList.remove('drop-ok'); if (canDrop(r, c)) placeSel(r, c); });
        cellEls[r][c] = cell; boardEl.appendChild(cell);
      }
    }
    root.appendChild(boardEl);
    const rackEl = document.createElement('div'); rackEl.className = 'kl-rack'; rackEl.id = 'kl-rack'; root.appendChild(rackEl);
    for (const el of [boardEl, rackEl]) el.addEventListener('contextmenu', e => e.preventDefault());      // uzun basınca tarayıcı menüsü açılmasın
    const btns = document.createElement('div'); btns.className = 'kl-buttons';
    const dugme = (ico, label, cls, fn) => { const b = document.createElement('button'); b.className = 'kl-btn' + (cls ? ' ' + cls : ''); const i = document.createElement('span'); i.className = 'ico'; i.textContent = ico; const t = document.createElement('span'); t.textContent = label; b.appendChild(i); b.appendChild(t); b.addEventListener('click', fn); return b; };
    ui.undo = dugme('↩', 'Geri Al', '', undoAll);
    ui.shuf = dugme('🔀', 'Karıştır', '', () => { E.shuffle(myRack); renderRack(); });
    ui.pass = dugme('⏭', 'Geç', '', onPass);
    ui.play = dugme('✓', 'Oyna', 'play', onPlay);
    [ui.undo, ui.shuf, ui.pass, ui.play].forEach(b => btns.appendChild(b));
    root.appendChild(btns);
    root.appendChild(cikisDugmesi('← Menü'));
    ui.msg = msg;
  }
  const setMsg = (t, k) => { if (ui && ui.msg) { ui.msg.textContent = t; ui.msg.className = 'kl-msg ' + (k || 'info'); } };

  /** Odayı ekrana döker; elin sırası ve tahtada bekleyen taşlar korunur */
  function ciz() {
    myRack = M.elBirlestir(myRack, M.eli(room, myId()), uid);
    placed = placed.filter(p => myRack.some(t => t.id === p.id) && !tahta[p.r][p.c]);
    if (!myRack.some(t => t.id === selId)) selId = null;
    renderBoard(); renderRack(); renderHud();
  }
  function provAt(r, c) { return placed.find(p => p.r === r && p.c === c); }
  const isPlaced = id => placed.some(p => p.id === id);

  function renderBoard() {
    for (let r = 0; r < E.SIZE; r++) for (let c = 0; c < E.SIZE; c++) {
      const cell = cellEls[r][c], t = tahta[r][c], prov = provAt(r, c); clear(cell); cell.classList.remove('has-tile', 'hatali');
      if (t || prov) { cell.classList.add('has-tile'); cell.appendChild(tileEl((t || prov).letter, { neu: !t, joker: (t || prov).joker })); }
    }
  }
  function renderRack() {
    const rackEl = $('kl-rack'); if (!rackEl) return; clear(rackEl);
    for (let i = 0; i < 7; i++) {
      const slot = document.createElement('div'); slot.className = 'kl-slot';
      const t = myRack[i];
      if (t && !isPlaced(t.id)) {
        const secili = selId === t.id, el = tileEl(t.letter, { sel: secili && !suruyor });
        if (secili && suruyor) el.classList.add('suruluyor');
        el.setAttribute('draggable', 'true');
        el.addEventListener('click', e => { e.stopPropagation(); if (!canPlay() || ikinciMi(t.id)) return; selId = (selId === t.id ? null : t.id); renderRack(); });
        el.addEventListener('dragstart', () => { if (canPlay()) selId = t.id; });
        el.addEventListener('pointerdown', e => surukle(e, t, el));
        el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });      // hızlı bırakışı tarayıcı "kaydırma savurması" sayıp sonraki dokunuşu yutmasın
        slot.appendChild(el);
      }
      rackEl.appendChild(slot);
    }
  }

  /* ---------------- GİRDİ ---------------- */
  function canPlay() { return !!room && room.state === 'PLAYING' && room.turn === myId() && (mode === 'solo' || (NET.bagli() && !yollaniyor)); }
  function canDrop(r, c) { return canPlay() && !tahta[r][c] && !provAt(r, c) && selId; }
  function placeSel(r, c) {
    const t = myRack.find(x => x.id === selId); if (!t) return;
    const koy = (letter, joker) => {
      if (canDrop(r, c) && selId === t.id) { placed.push({ r, c, id: t.id, letter, joker }); selId = null; }
      ciz();
    };
    if (t.letter !== '*') { koy(t.letter, false); return; }
    harfSor(harf => { if (harf) koy(harf, true); else { selId = null; ciz(); } });
  }
  function onCell(r, c) {
    if (!canPlay() || tahta[r][c] || ikinciMi(r + ',' + c)) return;
    const prov = provAt(r, c);
    if (prov) { placed = placed.filter(p => p !== prov); ciz(); return; }
    if (selId) placeSel(r, c);
  }
  function undoAll() { placed = []; selId = null; ciz(); }

  /* Parmakla sürükleme (farenin sürüklemesi tarayıcınındır, dokunmatikte çalışmaz). Taş parmağın üstünde görünür, parmağın
     kalktığında görüldüğü kareye konur: hedef, parmağın değil taşın ortasıdır. Uygun karenin üstündeyken taş kareye oturmuş çizilir.
     Her parmak kendi numarasıyla izlenir: bir taşın üstünde duran parmak, ötekinin sürüklemesine karışmaz */
  let suruyor = null;                                    // süren sürüklemeyi bırakan işlev
  function surukle(bas, t, el) {
    el.draggable = bas.pointerType === 'mouse';
    if (bas.pointerType === 'mouse' || !canPlay()) return;
    let golge = null, hedef = null;
    const ortasi = k => ({ x: k.left + k.width / 2, y: k.top + k.height / 2 }), kutu = kare => kare.getBoundingClientRect();
    const tas = ortasi(kutu(el)), dik = kutu(document.querySelector('.kl-board')).bottom < tas.y;      // dik ekranda tahta ıstakanın üstünde, yatıkta solundadır
    /** Sürüklenen taşın ortası. Tutulduğu yerden gider, tahtaya yaklaştıkça parmağın üstüne çıkar: ıstakada yana ya da azıcık kayan
        parmak taşı alt sıraya götürmez. Tahtanın altında yer yoksa (yatık telefon) sona doğru alçalır: parmak ekranın dibine varınca
        taş son sıradadır */
    const orta = e => {
      const gx = e.clientX - bas.clientX, gy = e.clientY - bas.clientY, o = Math.max(0, Math.min(1, -(dik ? gy : gx) / YUKSEL)), x = tas.x + gx, y = tas.y + gy;
      const dip = window.innerHeight - 8, kalk = Math.max(0, Math.min(KALDIR, dip - ortasi(kutu(cellEls[E.SIZE - 1][0])).y + (dip - e.clientY) / 3));
      return { x: x + (e.clientX - x) * o, y: y + (e.clientY - kalk - y) * o };
    };
    /** Taşın ortasının üstünde durduğu boş kare. Kareler arasındaki çizgi en yakın karenindir */
    const altinda = e => {
      if (!canPlay()) return null;                         // maç sürüklerken bitti: tahta ekranda olmayabilir
      const a = ortasi(kutu(cellEls[0][0])), adim = ortasi(kutu(cellEls[1][1])).x - a.x, p = orta(e), r = Math.round((p.y - a.y) / adim), c = Math.round((p.x - a.x) / adim);
      return cellEls[r] && cellEls[r][c] && canDrop(r, c) ? { r, c, el: cellEls[r][c] } : null;
    };
    const birakildi = h => { if (hedef) hedef.el.classList.remove('drop-ok'); hedef = h; if (hedef) hedef.el.classList.add('drop-ok'); };
    const kay = e => {
      if (e.pointerId !== bas.pointerId) return;
      if (!golge) {
        if (suruyor || Math.hypot(e.clientX - bas.clientX, e.clientY - bas.clientY) < KAYMA || !canPlay()) return;
        suruyor = () => bitti(bas); selId = t.id; el.classList.add('suruluyor');
        golge = tileEl(t.letter); golge.classList.add('kl-golge'); document.body.appendChild(golge);
        // Istaka sürüklerken yeniden çizilebilir (rakip koptu, oynadı); dokunulan öğe sayfadan çıkınca tarayıcı o parmağı artık bildirmez
        try { root.setPointerCapture(bas.pointerId); } catch (x) { /* parmak bu arada kalktı */ }
      }
      birakildi(altinda(e));
      const p = orta(e), h = hedef && kutu(hedef.el);
      golge.classList.toggle('hedefte', !!h);
      golge.style.transform = h ? `translate(${h.left}px, ${h.top}px) scale(${h.width / GOLGE})` : `translate(${p.x - GOLGE / 2}px, ${p.y - GOLGE / 2}px)`;
    };
    const bitti = e => {
      if (e.pointerId !== bas.pointerId) return;
      const h = e.type === 'pointerup' && canPlay() ? hedef : null;
      birakildi(null);
      for (const [ad, f] of [['pointermove', kay], ['pointerup', bitti], ['pointercancel', bitti]]) document.removeEventListener(ad, f);
      if (!golge) return;                                  // kaymadı: dokunuştur, click gelir
      suruyor = null; golge.remove();
      if (h) { selId = t.id; placeSel(h.r, h.c); return; }
      selId = null;                                        // yeniden çizilmez: o an ıstakaya değen parmağın taşı sayfadan çıkmasın
      document.querySelectorAll('.kl-rack .kl-tile').forEach(k => k.classList.remove('sel', 'suruluyor'));
    };
    for (const [ad, f] of [['pointermove', kay], ['pointerup', bitti], ['pointercancel', bitti]]) document.addEventListener(ad, f);
  }

  /* Joker: hangi harf olsun? 29 harf, alfabe sırasıyla. sec(harf), vazgeçince sec(null) */
  let pencere = null;
  function pencereKapat() {
    if (!pencere) return;
    pencere.perde.remove(); root.inert = false;
    document.removeEventListener('keydown', pencere.tus, true);
    pencere = null; parmagiKapat();
  }
  function harfSor(sec) {
    pencereKapat();
    const perde = document.createElement('div'); perde.className = 'kl-perde';
    const kutu = document.createElement('div'); kutu.className = 'kl-pencere';
    kutu.setAttribute('role', 'dialog'); kutu.setAttribute('aria-modal', 'true'); kutu.setAttribute('aria-labelledby', 'kl-joker-baslik');
    const h = document.createElement('h2'); h.id = 'kl-joker-baslik'; h.textContent = 'Joker hangi harf olsun?'; kutu.appendChild(h);
    const harfler = document.createElement('div'); harfler.className = 'kl-harfler'; kutu.appendChild(harfler);
    beklet(kutu);                                        // kareye çift dokunanın ikinci dokunuşu harf seçmesin
    const bitir = harf => { pencereKapat(); sec(harf); document.querySelector('.kl-board').focus({ preventScroll: true }); };
    const dugmeler = [...E.ALFABE].map(l => { const b = document.createElement('button'); b.type = 'button'; b.className = 'kl-harf'; b.textContent = l; b.addEventListener('click', () => bitir(l)); harfler.appendChild(b); return b; });
    const vaz = mk('Vazgeç', 'kl-vazgec', () => bitir(null)); vaz.type = 'button'; kutu.appendChild(vaz); dugmeler.push(vaz);
    const tus = e => {
      const i = Math.max(0, dugmeler.indexOf(document.activeElement)), son = dugmeler.length - 1, sutun = dugmeler.findIndex(b => b.offsetTop > dugmeler[0].offsetTop);
      const git = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: Math.min(i + sutun, son), ArrowUp: Math.max(i - sutun, 0), Tab: i + (e.shiftKey ? -1 : 1) }[e.key];
      const harf = e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey ? e.key.toLocaleUpperCase('tr') : '';
      if (e.key === 'Escape') bitir(null);
      else if (git !== undefined) dugmeler[(git + son + 1) % (son + 1)].focus();     // odak pencereden çıkmaz
      else if (harf && E.ALFABE.includes(harf)) bitir(harf);
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    perde.appendChild(kutu); document.body.appendChild(perde);
    pencere = { perde, tus };
    root.inert = true;
    document.addEventListener('keydown', tus, true);     // pencerenin boş yerine dokunulup odak düşse de tuşlar çalışır
    dugmeler[0].focus();
  }

  function renderHud() {
    const me = myId(), opp = M.rakip(room, me), mine = canPlay();
    $('kl-me').textContent = M.puani(room, me); $('kl-bag').textContent = M.dizi(room.bag).length;
    $('kl-me-l').textContent = mode === 'solo' ? 'PUAN' : M.oyuncuAdi(room, me, 'SEN');
    if (opp) { $('kl-opp').textContent = M.puani(room, opp); $('kl-opp-l').textContent = mode === 'solo' ? 'BOT' : M.oyuncuAdi(room, opp, 'RAKİP'); }
    else { const s = placed.length ? E.evaluateMove(tahta, placed) : {}; $('kl-opp').textContent = s.ok ? s.score : 0; $('kl-opp-l').textContent = 'HAMLE'; }
    [ui.undo, ui.shuf, ui.pass, ui.play].forEach(b => { b.disabled = !mine; });
    if (!placed.length) ui.play.disabled = true;
    document.querySelector('.kl-board').classList.toggle('locked', !mine);
  }

  /* ---------------- YEREL OYUN: TEK BAŞINA VE ROBOTA KARŞI ---------------- */
  function yerelBasla(pids) {
    birak();
    mode = 'solo'; room = M.yeni(pids);
    buildGameUI(); yerelCiz(); setMsg('İlk kelimeyi ortadaki ★ kareye koy.', 'info');
  }
  function yerelCiz() { tahta = M.tahta(room); ciz(); }
  const startSolo = () => yerelBasla([BEN]);
  function startAI(diff) { aiDifficulty = diff || 'orta'; yerelBasla([BEN, ROBOT]); }

  function showAIDiff() {
    birak();
    const w = menuEkrani('KELİMELİK', 'Zorluk seç');
    for (const [label, cls, diff] of [['Kolay', 'primary', 'kolay'], ['Orta', 'ai', 'orta'], ['Zor', 'hard', 'zor']]) w.appendChild(mk(label, cls, () => sozlukle(() => startAI(diff))));
    w.appendChild(cikisDugmesi('← Geri'));
  }

  /* ---------------- ORTAK: Oyna / Geç ---------------- */
  function onPlay() {
    if (!canPlay() || !placed.length) return;
    const res = E.evaluateMove(tahta, placed);
    if (!res.ok) { setMsg(res.reason, 'err'); return; }
    // Geri çevrilen sözcük yazıyla yinelenmez: tahtada işaretlenir
    const bad = res.words.find(w => !D.isValid(w.word));
    if (bad) { renderBoard(); bad.cells.forEach(c => cellEls[c.r][c.c].classList.add('hatali')); setMsg('İşaretli sözcük sözlükte yok.', 'err'); return; }
    const konan = placed;
    placed = []; selId = null;
    if (mode === 'online') { onlineYaz(oda => M.hamle(M.harfle(oda, tahta), NET.myId(), konan, NET.myName(), D.gosterilebilir)); return; }
    room = M.hamle(room, BEN, konan);
    if (yerelBitti()) return;
    yerelCiz(); setMsg(M.benimSozum(res.score, res.words.map(w => w.word), D.gosterilebilir), 'ok');
    if (robotlu()) triggerAI();
  }
  function onPass() {
    if (!canPlay()) return;
    placed = []; selId = null;
    if (mode === 'online') { onlineYaz(oda => M.gec(M.harfle(oda, tahta), NET.myId(), NET.myName())); return; }
    const torba = room.bag.length;
    room = M.gec(room, BEN, '', robotlu() ? 7 : 0);
    if (yerelBitti()) return;
    yerelCiz(); parmagiKapat();                          // çift dokunuş iki pas sayılmasın: torba boşken ikincisi oyunu bitirirdi
    setMsg(robotlu() ? 'Pas geçildi.' : torba ? 'Harfler değiştirildi.' : 'Torba boş. Bitirmek için bir kez daha Geç düğmesine bas.', 'info');
    if (robotlu()) triggerAI();
  }

  /* ---------------- YAPAY ZEKA ---------------- */
  function triggerAI() {
    setMsg('Yapay zeka düşünüyor...', 'info');
    clearTimeout(robotT);
    robotT = setTimeout(doAIMove, 900 + Math.random() * 600);
  }
  function doAIMove() {
    const move = KelimelikAI.findBestMove(tahta, M.eli(room, ROBOT), aiDifficulty);
    room = move ? M.hamle(room, ROBOT, move.placed) : M.gec(room, ROBOT, '', 7);
    if (yerelBitti()) return;
    yerelCiz();
    setMsg(move ? 'Yapay Zeka +' + move.score + ' puan (' + move.words.map(w => w.word).join(', ') + '). Sıra sende.' : 'Yapay Zeka pas geçti. Sıra sende.', 'info');
  }
  function yerelBitti() {
    if (room.state !== 'OVER') return false;
    const ben = M.puani(room, BEN);
    if (!robotlu()) sonuc(M.bitisSozu(room, BEN), 'Puanın: ' + ben);
    else sonuc(room.winner === BEN ? '🏆 Kazandın!' : room.winner === ROBOT ? '🤖 Yapay Zeka kazandı.' : '🤝 Berabere!', M.bitisSozu(room, BEN, 'Yapay Zeka'), 'Sen: ' + ben + '  •  Yapay Zeka: ' + M.puani(room, ROBOT));
    return true;
  }
  /** Oyun bitti: her şey bırakılır, sonuç yazılır */
  function sonuc(...satirlar) {
    birak();
    const w = menuEkrani('OYUN BİTTİ', ...satirlar);
    w.children[1].setAttribute('role', 'status');
    w.appendChild(mk('Yeni Oyun', 'primary', () => showMenu()));
  }

  /* ---------------- ONLINE ---------------- */
  /** Ağ işi (kurma, eşleşme, katılma, dönüş): ilk dokunuştan sonra düğmeler kapanır; 10 sn'de bitmezse ya da çocuk başka yere
      geçerse vazgeçilir, geç gelen yanıt ekrana dokunmaz ve arkada oda bırakmaz (net.js nesil) */
  function agIsi(is, dustu) {
    const n = ++isNo;
    sureli(D.load().then(oldu => { if (!oldu) throw new Error('sozluk'); return n === isNo ? is() : null; }), AG_SURE)
      .then(() => { if (n === isNo) { mode = 'online'; NET.subscribe(onRoom, () => { if (room) onRoom(room); }); } })
      .catch(e => { if (n === isNo) { isNo++; NET.uyandir(); dustu(HATA[e && e.message] || BAGLANAMADI, e && e.message); } });
  }
  function menudenAg(soz, is) {
    const kapat = k => document.querySelectorAll('[data-ag]').forEach(b => { b.disabled = k; });
    kapat(true); menuErr(soz);
    agIsi(is, ileti => { NET.leave(); kapat(false); menuErr(ileti); });
  }
  const onCreate = () => menudenAg('Oda kuruluyor...', () => NET.create(M.bekleme));
  const onQuick = () => menudenAg('Eşleşiliyor...', () => NET.quick(M.bekleme));
  function onJoin(code) {
    if (!code || code.length < 4) { menuErr('4 haneli oda kodu gir.'); return; }
    menudenAg('Katılınıyor...', () => NET.join(code));
  }
  /** Koltuk kaydı yalnız oyun bitmişse ya da çocuk vazgeçince silinir: ağ yokken yenileyen, ağ gelince kendiliğinden döner */
  function donusEkrani(oda) {
    menuEkrani('KELİMELİK', 'Oyununa dönülüyor...').appendChild(cikisDugmesi('Vazgeç'));
    agIsi(() => NET.don(oda.kod, oda.ben), (ileti, neden) => {
      if (neden === 'bitti') { showMenu(ileti); return; }
      const n = isNo, yine = () => { if (n === isNo) donusEkrani(oda); };
      NET.leave();
      hataEkrani(ileti, yine, 'Vazgeç');
      if (!NET.bagli()) NET.baglan().then(yine);
    });
  }

  function onRoom(oda) {
    if (!oda || !oda.state) { showMenu(NET.bagli() ? 'Oda kapandı.' : 'Bağlantın koptu, oda kapandı.'); return; }
    room = oda;
    const me = myId();
    if (!M.dizi(oda.pids).includes(me)) { showMenu('Oda dolu.'); return; }        // eski sürümden biri aynı anda koltuğa yazdı
    if (oda.state === 'WAITING') { renderWaiting(); return; }
    const d = M.denetle(oda, me, D.isValid, D.gosterilebilir);
    if (!d) { sonuc('Oyun burada bitti.', 'Arkadaşının sayfası eski kalmış olabilir. İkiniz de sayfayı yenileyip yeni oyun açın.'); return; }
    tahta = d.tahta; sozler = d.sozler;
    if (oda.state === 'OVER') { onlineBitti(oda, me); return; }
    if (!document.querySelector('.kl-board')) { buildGameUI(); odaYaz(); }
    if (kopmaBak()) { ciz(); turnMsg(); }
  }
  let bitiriliyor = false;
  /** Rakip duruyor mu. Koptuysa saniyede bir yeniden bakılır; süre dolunca ya da bilerek çıktıysa oyun biter → false */
  function kopmaBak() {
    clearTimeout(kopmaT);
    const me = myId(), durum = M.rakipDurumu(room, me, NET.simdi(), NET.geldim());
    if (durum === 'ayrildi') { skorlu('🏆 Rakip ayrıldı — kazandın!', ''); return false; }
    if (durum === 'oynuyor') return true;
    kopmaT = setTimeout(kopmaBak, 1000);
    if (durum === 'koptu' || !NET.bagli() || bitiriliyor) return true;
    bitiriliyor = true;                                    // sonuç sunucu onaylayınca onRoom'dan gelir; rakip o an dönmüşse oyun sürer
    NET.islem(oda => M.kopmaylaBitir(oda, me, NET.simdi(), NET.geldim())).then(() => { bitiriliyor = false; });
    return true;
  }
  function onlineBitti(oda, me) {
    if (oda.bitis === 'koptu') skorlu(oda.winner === me ? 'Arkadaşın geri dönmedi. Kazandın!' : 'Bağlantın uzun süre koptu, oyun sensiz bitti.', '');
    else skorlu(oda.winner === me ? '🏆 Kazandın!' : oda.winner === 'draw' ? '🤝 Berabere!' : '😢 Kaybettin', M.bitisSozu(oda, me, 'Rakibin'));
  }
  function skorlu(baslik, neden) { const me = myId(); sonuc(baslik, neden, 'Sen: ' + M.puani(room, me) + '  •  Rakip: ' + M.puani(room, M.rakip(room, me))); }

  async function onlineYaz(fn) {
    const oda = room, n = isNo;
    yollaniyor = true;
    const giden = NET.islem(fn);
    if (room === oda) { renderHud(); setMsg('Gönderiliyor...', 'info'); }          // çoğu hamle ekrana hemen işler (net.js islem)
    const oldu = await giden;
    if (n !== isNo) return;
    yollaniyor = false;
    if (mode === 'online' && room) { if (!oldu && room === oda) onRoom(room); else if (document.querySelector('.kl-board')) renderHud(); }      // yazılamadıysa taşlar elde, sıra yine bende
  }
  function turnMsg() {
    const me = myId();
    if (!NET.bagli()) { setMsg('Bağlantın koptu, yeniden bağlanılıyor...', 'err'); return; }
    if (yollaniyor && room.turn === me) { setMsg('Gönderiliyor...', 'info'); return; }
    const sira = canPlay() ? 'Sıra sende.' : '';
    if (M.rakipDurumu(room, me, NET.simdi(), NET.geldim()) !== 'oynuyor') setMsg('Arkadaşının bağlantısı koptu, bekleniyor. ' + sira, 'info');
    else if (sira) setMsg((room.last && room.last.by !== me ? M.rakipSozu(room.last, sozler, D.gosterilebilir) : '') + sira, 'ok');
    else setMsg('Rakip oynuyor...', 'info');
  }

  function renderWaiting() {
    odaSil(); pencereKapat(); clearTimeout(kopmaT);        // katılan vazgeçtiyse oyundan buraya dönülür
    const w = menuEkrani('ODA HAZIR', 'Arkadaşına bu kodu ver:');
    const code = document.createElement('div'); code.className = 'kl-bigcode'; code.textContent = NET.code() || '----'; w.appendChild(code);
    const dots = document.createElement('p'); dots.className = 'kl-warn'; dots.textContent = 'Rakip bekleniyor...'; w.appendChild(dots);
    w.appendChild(mk('İptal', null, () => showMenu()));
  }

  return { init, showMenu };
})();

document.addEventListener('DOMContentLoaded', () => { const root = document.getElementById('kl-root'); if (root) KelimelikGame.init(root); });
