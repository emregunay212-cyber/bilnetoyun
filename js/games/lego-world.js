/* ============================================
   LEGO World — 3B açık dünya: blokları topla, kasabayı tamir et
   --------------------------------------------
   Burada kural, yerleşim, tuşlar ve göstergeler var; 3B sahne js/games/lego-world-sahne.js'de (LegoSahne).
   Ok tuşları / WASD ya da ekrandaki yön düğmeleriyle yürünür; tamir E, boşluk, tıklama ya da anahtar düğmesiyle.
   ============================================ */

/* global LegoSahne, OyunGorsel */
// Bu dosyayı eski sürümden kalmış bir sekme istediyse sahne dosyası onun listesinde yoktur: sayfa bir kez yenilenir, oyun yeniden açılır
// (yeni sekmelerde bunu js/loader.js → tazele() yapar).
try {
    if (!window.LegoSahne && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'lego-world');
        location.replace(location.pathname + '?oyun=lego-world');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

const LegoWorld = (() => {
  const id = 'lego-world';

  const levels = [
    { worldSize: 18, buildings: 1, pieceCount: 10, capacity: 12 },
    { worldSize: 20, buildings: 2, pieceCount: 18, capacity: 20 },
    { worldSize: 24, buildings: 2, pieceCount: 22, capacity: 25 },
    { worldSize: 28, buildings: 3, pieceCount: 26, capacity: 30 },
    { worldSize: 32, buildings: 3, pieceCount: 30, capacity: 35 },
    { worldSize: 36, buildings: 4, pieceCount: 35, capacity: 40 },
    { worldSize: 40, buildings: 4, pieceCount: 40, capacity: 45 },
    { worldSize: 44, buildings: 5, pieceCount: 45, capacity: 50 },
    { worldSize: 50, buildings: 6, pieceCount: 55, capacity: 60 },
  ];

  // w, d: tabanın yarı eni ve yarı derinliği; h: arkasındakini kapatan yükseklik (modeller: tools/blender/oyunlar/lego-world.py)
  const BUILDING_DEFS = [
    { ad: 'okul', name: 'Okul', w: 2.25, d: 1.95, h: 3.6, required: { red: 3, blue: 2 } },
    { ad: 'hastane', name: 'Hastane', w: 2.25, d: 1.95, h: 3.1, required: { white: 3, red: 2 } },
    { ad: 'itfaiye', name: 'İtfaiye', w: 2.45, d: 2.05, h: 3.4, required: { red: 4, yellow: 2 } },
    { ad: 'kutuphane', name: 'Kütüphane', w: 2.3, d: 2.05, h: 3.4, required: { brown: 3, orange: 3 } },
    { ad: 'park', name: 'Park', w: 2.4, d: 2.1, h: 3.2, required: { green: 3, yellow: 2, blue: 1 } },
    { ad: 'kopru', name: 'Köprü', w: 2.62, d: 2.62, h: 2.2, required: { gray: 4, black: 2 } },
  ];

  // Renkler lego-world.py RENK ile aynı: yerdeki blok, çantadaki resmi ve bina aynı renkte görünür
  const PIECE_TYPES = {
    red:    { color: 0xe8483a, label: 'Kırmızı' },
    blue:   { color: 0x2f8fe0, label: 'Mavi' },
    yellow: { color: 0xfbc62a, label: 'Sarı' },
    green:  { color: 0x36b85c, label: 'Yeşil' },
    orange: { color: 0xff8f2b, label: 'Turuncu' },
    white:  { color: 0xfbf7ee, label: 'Beyaz' },
    brown:  { color: 0x9a6440, label: 'Kahverengi' },
    gray:   { color: 0x9fabb6, label: 'Gri' },
    black:  { color: 0x3b4656, label: 'Siyah' },
  };

  const HIZ = 8;                 // birim / sn
  const BOY = 0.35;              // oyuncunun yarıçapı (çarpışma)
  const TOPLA = 1.2;             // parça bu kadar yaklaşınca alınır
  const ERIS = 4;                // bina merkezine bu kadar yaklaşınca tamir edilebilir
  const YOL = 1.7;               // yolun yarı eni (kaldırımıyla)

  let container, callbacks, currentLevel, sahne = null;
  let oyuncu, keys, padYon, inventory, pieces, buildings, engeller;
  let buildingsRepaired = 0, overlay = null, bitti = false, hazir = false;
  let sevinSon = 0;               // bu ana kadar Zıp yüzünü bize döner
  let animFrameId = null, sonAn = 0, yavas = 0, sayac = 0, isinma = 0, ipucuSon = 0;
  let session = 0;               // init/destroy ilerletir: geç gelen model ya da zamanlayıcı eski örnek adına iş yapmasın
  let hudEl = null, hintEl = null, padEl = null, tamirEl = null;

  const resim = (ad, sinif) => `<img class="${sinif || ''}" src="${OyunGorsel.yol('lego-world', ad)}" alt="" draggable="false">`;
  const ortak = (ad, sinif) => `<img class="${sinif || ''}" src="${OyunGorsel.yol('ortak', ad)}" alt="" draggable="false">`;
  const dokunmatik = () => 'ontouchstart' in window;
  const cantada = () => Object.values(inventory).reduce((a, b) => a + b, 0);

  // ── YERLEŞİM (saf: yalnız Math.random) ──
  function kasabaPlani(L) {
    const Y = L.worldSize / 2, r = Math.random;
    const karistir = (d) => { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };

    // Arsalar: iki yolun ayırdığı dört köşede sıra sıra; hepsinin önü ve çevresi yürünebilir
    const arsa = [];
    for (let x = 4.8; x + 2.7 <= Y - 0.8; x += 6.6) {
      for (const s of [-1, 1]) {
        for (let z = 5; z + 2.62 <= Y - 0.8; z += 8.2) arsa.push({ x: s * x, z: -z, yakin: x < 5 && z < 6 });
        for (let z = 6.6; z + 3.6 <= Y - 0.6; z += 8.2) arsa.push({ x: s * x, z });
      }
    }
    karistir(arsa).sort((a, b) => (b.yakin ? 1 : 0) - (a.yakin ? 1 : 0));
    const secilen = [arsa.shift()];                       // ilk bina girişe yakın, ötekiler dağınık
    karistir(arsa);
    while (secilen.length < L.buildings) {
      const uzak = (a) => Math.min(...secilen.map(s => Math.hypot(a.x - s.x, a.z - s.z)));
      const i = arsa.findIndex(a => uzak(a) > 9);
      secilen.push(arsa.splice(i < 0 ? 0 : i, 1)[0]);
    }
    const B = secilen.map((a, i) => ({ def: BUILDING_DEFS[i % BUILDING_DEFS.length], x: a.x, z: a.z, repaired: false }));

    const yolda = (x, z, pay) => Math.abs(x) < YOL + pay || Math.abs(z) < YOL + pay;
    const binada = (x, z, yan, on, arka) => B.some(b => Math.abs(x - b.x) < b.def.w + yan && z < b.z + b.def.d + on && z > b.z - b.def.d - arka);

    // Süsler. agac: gövdesine çarpılır
    const sus = [], agac = [];
    const uzakMi = (x, z, d, ara) => d.every(a => Math.hypot(a.x - x, a.z - z) > ara);
    const rast = (pay) => (r() - 0.5) * 2 * (Y - pay);
    for (let i = 0; i < L.worldSize * 1.6; i++) {
      const x = rast(1.4), z = rast(1.4), s = r();
      if (yolda(x, z, 1.1) || binada(x, z, 1.0, 3.4, 1.0) || !uzakMi(x, z, agac, 2.1)) continue;
      agac.push({ ad: s < 0.42 ? 'agac_a' : s < 0.72 ? 'agac_b' : 'agac_c', x, z, don: r() * 6.3, k: 0.85 + r() * 0.3 });
    }
    for (let i = 0; i < L.worldSize * 1.5; i++) {
      const x = rast(1.2), z = rast(1.2), s = r();
      if (yolda(x, z, 0.5) || binada(x, z, 0.5, 1.2, 0.4) || !uzakMi(x, z, agac, 1.0) || !uzakMi(x, z, sus, 1.1)) continue;
      sus.push({ ad: s < 0.26 ? 'cali' : s < 0.5 ? 'cicek_a' : s < 0.72 ? 'cicek_b' : s < 0.92 ? 'cicek_c' : 'tas', x, z, don: r() * 6.3, k: 0.85 + r() * 0.35 });
    }
    for (let u = 4.5; u < Y - 1; u += 3.5) {                                                         // yol kenarı lambaları: binanın önünü kapatmayan yere
      for (const s of [-1, 1]) {
        for (const [x, z] of [[s * u, -YOL - 0.35], [YOL + 0.35, s * u]]) {
          if (!binada(x, z, 0.5, 3.6, 0.6) && uzakMi(x, z, sus.filter(a => a.ad === 'lamba'), 5.5)) sus.push({ ad: 'lamba', x, z });
        }
      }
    }

    // Parçalar: gereken her türden bir fazlası, kalanı rastgele
    const tur = [], hepsi = Object.keys(PIECE_TYPES), gerek = {};
    B.forEach(b => Object.entries(b.def.required).forEach(([t, c]) => { gerek[t] = (gerek[t] || 0) + c; }));
    Object.entries(gerek).forEach(([t, c]) => { for (let i = 0; i <= c; i++) tur.push(t); });
    while (tur.length < L.pieceCount) tur.push(hepsi[Math.floor(r() * hepsi.length)]);
    const P = [];
    karistir(tur).forEach(type => {
      for (let a = 0; a < 400; a++) {
        const x = rast(2), z = rast(2);
        if (Math.abs(x) < 2 && Math.abs(z) < 2) continue;                                            // tam doğduğu yerde değil
        if (binada(x, z, 0.8, 1.3, a < 300 ? 3.3 : 0.8)) continue;                                   // binanın içinde ya da arkasında (görünmez) değil
        if (agac.some(t => Math.hypot(t.x - x, t.z - z) < 0.9 || (Math.abs(t.x - x) < 0.7 && z < t.z && z > t.z - 2))) continue;
        if (!uzakMi(x, z, P, a < 150 ? 1.6 : 0.9)) continue;
        P.push({ type, x, z, collected: false });
        return;
      }
      P.push({ type, x: rast(2), z: (r() - 0.5) * 2, collected: false });                            // yer kalmadıysa yolun üstü: oraya her zaman gidilir
    });

    return { boy: L.worldSize, B, P, agac, sus };
  }

  // ── INIT ──
  function init(gameArea, level, cbs) {
    const tok = ++session;
    container = gameArea;
    callbacks = cbs;
    currentLevel = levels[level - 1];
    const plan = kasabaPlani(currentLevel);
    buildings = plan.B;
    pieces = plan.P;
    engeller = plan.agac.map(a => ({ x: a.x, z: a.z, r: 0.26 * a.k + BOY }))
      .concat(plan.sus.filter(s => s.ad === 'lamba' || s.ad === 'tas').map(s => ({ x: s.x, z: s.z, r: (s.ad === 'tas' ? 0.34 : 0.1) + BOY })));
    oyuncu = { x: 0, z: 0, yon: 0, yuru: false };
    inventory = {};
    Object.keys(PIECE_TYPES).forEach(k => { inventory[k] = 0; });
    buildingsRepaired = 0;
    keys = {};
    padYon = null;
    overlay = null;
    bitti = hazir = false;
    yavas = sayac = ipucuSon = 0;
    isinma = 6;

    container.innerHTML = '';
    container.style.padding = '0';
    container.style.overflow = 'hidden';
    GameEngine.setTotal(currentLevel.buildings);

    try {
      sahne = LegoSahne.kur(container, {
        boy: plan.boy,
        binalar: buildings.map(b => ({ ad: b.def.ad, x: b.x, z: b.z })),
        parcalar: pieces.map(p => ({ x: p.x, z: p.z, renk: PIECE_TYPES[p.type].color })),
        sus: plan.agac.concat(plan.sus),
        kapatan: buildings.map(b => ({ x: b.x, z: b.z, w: b.def.w, d: b.def.d, h: b.def.h })).concat(plan.agac.map(a => ({ x: a.x, z: a.z, w: 0.6, d: 0.5, h: 2.1 * a.k }))),
      });
    } catch (e) {
      yuklenemedi(level, 'Bu cihaz 3B görüntüyü açamadı.');
      return;
    }

    createHUD();
    createMobileControls();
    setupControls();
    const bekle = document.createElement('div');
    bekle.className = 'lw-bekle';
    bekle.innerHTML = `${resim('evcik')}<span>Kasaba kuruluyor</span>`;
    container.appendChild(bekle);
    sahne.hazir.then(() => {
      if (tok !== session) return;
      bekle.remove();
      hazir = true;
      onYukle();
    }, () => {
      if (tok !== session) return;
      bekle.remove();
      yuklenemedi(level, 'Kasaba yüklenemedi. İnternet bağlantını kontrol et.');
    });

    sonAn = performance.now();
    animate(sonAn);
  }

  // Kart açılınca resimleri hazır olsun
  function onYukle() {
    const ad = new Set(buildings.flatMap(b => ['b_' + b.def.ad, ...Object.keys(b.def.required).map(t => 'p_' + t)]));
    ad.forEach(a => { new Image().src = OyunGorsel.yol('lego-world', a); });
  }

  function yuklenemedi(level, yazi) {
    const k = document.createElement('div');
    k.className = 'lw-overlay';
    k.innerHTML = `<div class="lw-repair-card" role="alert">${resim('evcik', 'lw-resim lw-resim-kucuk')}<h2>${yazi}</h2>
      <div class="lw-repair-btns"><button class="lw-btn lw-btn-repair">${ortak('tekrar')}Tekrar dene</button></div></div>`;
    container.appendChild(k);
    k.querySelector('button').onclick = () => { const a = container, c = callbacks; destroy(); init(a, level, c); };
  }

  // ── KONTROLLER ──
  function setupControls() {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseKeys);
    document.addEventListener('visibilitychange', releaseKeys);
    window.addEventListener('resize', onResize);
    sahne.tuval.addEventListener('click', tryInteract);
  }
  function onResize() { if (sahne) sahne.boyut(); }

  const NAV_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];
  function onKeyDown(e) {
    const k = (e.key || '').toLowerCase();
    keys[k] = true;
    if (NAV_KEYS.includes(k)) e.preventDefault();   // ok/boşluk sayfayı kaydırmasın
    if ((k === 'e' || k === ' ') && !e.repeat) {
      if (overlay) overlay.onay(); else tryInteract();
    }
  }
  function onKeyUp(e) { keys[(e.key || '').toLowerCase()] = false; }
  // Sekme/pencere odağı gidince basılı tuşlar bırakılır (keyup gelmeyince karakter kendi kendine yürüyordu)
  function releaseKeys() { if (document.hidden || !document.hasFocus()) { keys = {}; padYon = null; } }

  function yakinBina() {
    let en = null, uz = ERIS;
    buildings.forEach((b, i) => {
      const u = Math.hypot(oyuncu.x - b.x, oyuncu.z - b.z);
      if (!b.repaired && u < uz) { en = i; uz = u; }
    });
    return en;
  }

  function tryInteract() {
    if (overlay || !hazir) return;
    const i = yakinBina();
    if (i !== null) showRepairUI(i);
  }

  // ── DOKUNMATİK: solda yön düğmeleri (parmak kaydırınca çapraz da gider), sağda tamir ──
  function createMobileControls() {
    padEl = tamirEl = null;
    if (!dokunmatik()) return;
    padEl = document.createElement('div');
    padEl.className = 'lw-joystick';
    padEl.innerHTML = [['up', 'Yukarı'], ['left', 'Sola'], ['right', 'Sağa'], ['down', 'Aşağı']]
      .map(([d, ad]) => `<button class="lw-joy-btn" data-dir="${d}" aria-label="${ad}"><i></i></button>`).join('');
    container.appendChild(padEl);
    tamirEl = document.createElement('button');
    tamirEl.className = 'lw-joy-btn lw-joy-action';
    tamirEl.dataset.dir = 'action';
    tamirEl.setAttribute('aria-label', 'Tamir et');
    tamirEl.innerHTML = resim('anahtar');
    container.appendChild(tamirEl);

    let parmak = null;
    const yonVer = (t) => {
      const r = padEl.getBoundingClientRect();
      const x = t.clientX - r.left - r.width / 2, z = t.clientY - r.top - r.height / 2;
      if (Math.hypot(x, z) < r.width * 0.1) { padYon = null; }
      else {
        const a = Math.round(Math.atan2(z, x) / (Math.PI / 4)) * Math.PI / 4;
        padYon = { x: Math.round(Math.cos(a)), z: Math.round(Math.sin(a)) };
      }
      padEl.querySelectorAll('.lw-joy-btn').forEach(b => {
        const d = b.dataset.dir;
        b.classList.toggle('lw-basili', !!padYon && ((d === 'left' && padYon.x < 0) || (d === 'right' && padYon.x > 0) || (d === 'up' && padYon.z < 0) || (d === 'down' && padYon.z > 0)));
      });
    };
    padEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (parmak !== null) return;
      parmak = e.changedTouches[0].identifier;
      yonVer(e.changedTouches[0]);
    }, { passive: false });
    padEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === parmak) yonVer(t);
    }, { passive: false });
    const birak = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== parmak) continue;
        parmak = null;
        padYon = null;
        padEl.querySelectorAll('.lw-basili').forEach(b => b.classList.remove('lw-basili'));
      }
    };
    padEl.addEventListener('touchend', birak);
    padEl.addEventListener('touchcancel', birak);
    tamirEl.addEventListener('touchstart', (e) => { e.preventDefault(); tryInteract(); }, { passive: false });
    tamirEl.addEventListener('click', tryInteract);
  }

  // ── GÖSTERGELER ──
  function createHUD() {
    hudEl = document.createElement('div');
    hudEl.className = 'lw-hud';
    hintEl = document.createElement('div');
    hintEl.className = 'lw-hud-hint';
    hintEl.id = 'lw-hint';
    hintEl.setAttribute('role', 'status');
    updateHUD();
    container.append(hudEl, hintEl);
  }

  function updateHUD(yeni) {
    if (!hudEl) return;
    const parca = Object.entries(inventory).filter(([, v]) => v > 0)
      .map(([k, v]) => `<span class="lw-hud-piece${k === yeni ? ' lw-yeni' : ''}" aria-label="${PIECE_TYPES[k].label}: ${v}">${resim('p_' + k)}${v}</span>`).join('');
    hudEl.innerHTML = `
      <div class="lw-hud-left">
        <div class="lw-hud-bag" aria-label="Çanta: ${cantada()} / ${currentLevel.capacity}">${resim('canta')}<span><b>${cantada()}</b>/${currentLevel.capacity}</span></div>
        ${parca ? `<div class="lw-hud-pieces">${parca}</div>` : ''}
      </div>
      <div class="lw-hud-buildings" aria-label="Tamir edilen bina: ${buildingsRepaired} / ${currentLevel.buildings}">${resim('evcik')}<span><b>${buildingsRepaired}</b>/${currentLevel.buildings}</span></div>`;
  }

  let ipucuYazi = '';
  function ipucu(html) {
    if (!hintEl || html === ipucuYazi) return;
    ipucuYazi = html;
    if (html) hintEl.innerHTML = html;
    hintEl.classList.toggle('lw-hint-show', !!html);
  }

  // ── TAMİR ──
  function showRepairUI(i) {
    const b = buildings[i];
    keys = {};
    padYon = null;
    const eksik = Object.entries(b.def.required).some(([t, c]) => inventory[t] < c);
    const satir = Object.entries(b.def.required).map(([t, c]) => {
      const var_ = Math.min(inventory[t], c), tamam = var_ >= c;
      return `<div class="lw-req-row ${tamam ? 'lw-req-ok' : 'lw-req-need'}">${resim('p_' + t)}<span>${PIECE_TYPES[t].label}</span>
        <b>${var_}/${c}</b>${tamam ? ortak('tik', 'lw-tik') : `<em>${c - var_} eksik</em>`}</div>`;
    }).join('');

    overlay = document.createElement('div');
    overlay.className = 'lw-overlay';
    overlay.innerHTML = `
      <div class="lw-repair-card" role="dialog" aria-modal="true" aria-label="${b.def.name} tamiri">
        ${resim('b_' + b.def.ad, 'lw-resim')}
        <div class="lw-kart-sag">
          <h2>${b.def.name}</h2>
          <div class="lw-req-list">${satir}</div>
          <div class="lw-repair-btns">
            <button class="lw-btn lw-btn-repair" ${eksik ? 'disabled' : ''}>${eksik ? 'Parça eksik' : resim('anahtar') + 'Tamir et'}</button>
            <button class="lw-btn lw-btn-close">Geri</button>
          </div>
        </div>
      </div>`;
    container.appendChild(overlay);
    const kapat = () => { overlay.remove(); overlay = null; };
    const yap = () => { kapat(); repairBuilding(i); };
    overlay.onay = eksik ? kapat : yap;                   // E / boşluk: parçalar tamamsa tamir, değilse kartı kapat
    const [tamir, geri] = overlay.querySelectorAll('.lw-btn');
    tamir.onclick = yap;
    geri.onclick = kapat;
    (eksik ? geri : tamir).focus({ preventScroll: true });
  }

  function repairBuilding(i) {
    const b = buildings[i], gerek = Object.entries(b.def.required);
    if (b.repaired || gerek.some(([t, c]) => inventory[t] < c)) return;
    gerek.forEach(([t, c]) => { inventory[t] -= c; });
    b.repaired = true;
    buildingsRepaired++;
    sahne.tamirEt(i);
    sahne.sevin();
    sevinSon = performance.now() + 900;
    updateHUD();
    const y = sahne.ekran(b.x, 1.6, b.z);
    Particles.sparkle(y.x, y.y, 14);
    callbacks.onCorrect();                                // sesi motor çalar

    if (buildingsRepaired >= currentLevel.buildings) {
      bitti = true;
      const tok = session;
      setTimeout(() => {
        if (tok !== session) return;                      // bu sırada oyundan çıkıldıysa sonuç gönderme
        Particles.celebrate();
        callbacks.onComplete(calcStars());
      }, 1000);
    }
  }

  function calcStars() {
    // Çantada artan parça ne kadar azsa o kadar verimli
    const efficiency = (currentLevel.pieceCount - cantada()) / currentLevel.pieceCount;
    if (efficiency > 0.4) return 3;
    if (efficiency > 0.2) return 2;
    return 1;
  }

  // ── DÖNGÜ ──
  function animate(an) {
    animFrameId = requestAnimationFrame(animate);
    const gecen = (an - sonAn) / 1000, dt = Math.min(0.05, Math.max(0, gecen));   // uzun duraklamadan sonra ışınlanmasın
    sonAn = an;
    if (hazir && !overlay) yuru(dt); else oyuncu.yuru = false;
    if (hazir) {
      if (!overlay) checkPieceCollection();
      ipucuYaz(an);
      hizaBak(gecen);
    }
    sahne.kare(dt, oyuncu);
  }

  function yuru(dt) {
    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
    let dz = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (padYon) { dx = padYon.x; dz = padYon.z; }
    oyuncu.yuru = !!(dx || dz);
    if (!oyuncu.yuru) { if (performance.now() < sevinSon) don(0, dt); return; }
    const u = Math.hypot(dx, dz), s = currentLevel.worldSize / 2 - 1;
    const sinir = (n) => Math.max(-s, Math.min(s, n));
    let x = sinir(oyuncu.x + dx / u * HIZ * dt), z = sinir(oyuncu.z + dz / u * HIZ * dt);

    // Binalar kutu, ağaç / lamba / kaya yuvarlak: içine girilmez, kenarından kayılır
    buildings.forEach(b => {
      const px = b.def.w + BOY - Math.abs(x - b.x), pz = b.def.d + BOY - Math.abs(z - b.z);
      if (px <= 0 || pz <= 0) return;
      if (px < pz) x += x < b.x ? -px : px; else z += z < b.z ? -pz : pz;
    });
    engeller.forEach(e => {
      const ex = x - e.x, ez = z - e.z, d = Math.hypot(ex, ez);
      if (d >= e.r || d < 1e-6) return;
      x = e.x + ex / d * e.r;
      z = e.z + ez / d * e.r;
    });
    oyuncu.x = sinir(x);
    oyuncu.z = sinir(z);

    don(Math.atan2(dx, dz), dt);
  }

  function don(yon, dt) {
    const fark = yon - oyuncu.yon;
    oyuncu.yon += Math.atan2(Math.sin(fark), Math.cos(fark)) * Math.min(1, 12 * dt);
  }

  function checkPieceCollection() {
    pieces.forEach((p, i) => {
      if (p.collected || Math.hypot(oyuncu.x - p.x, oyuncu.z - p.z) >= TOPLA) return;
      if (cantada() >= currentLevel.capacity) { ipucuSon = performance.now() + 1600; return; }
      p.collected = true;
      sahne.parcaAl(i);
      inventory[p.type]++;
      updateHUD(p.type);
      AudioManager.play('success');
      const y = sahne.ekran(p.x, 0.6, p.z);
      Particles.sparkle(y.x, y.y, 4);
    });
  }

  function ipucuYaz() {
    const i = bitti || overlay ? null : yakinBina();
    if (tamirEl) tamirEl.classList.toggle('lw-cagir', i !== null);
    if (performance.now() < ipucuSon) ipucu(`${resim('canta')}<span>Çanta dolu</span>`);
    else ipucu(i === null ? '' : `<span>${buildings[i].def.name} tamir bekliyor</span>${dokunmatik() ? resim('anahtar') : '<kbd>E</kbd>'}`);
  }

  // Kareler sürekli ağır geliyorsa sahneyi hafiflet (okul bilgisayarları, eski telefonlar)
  function hizaBak(gecen) {
    if (gecen > 2 || document.hidden) return;             // sekme arkadaydı
    if (isinma > 0) { isinma--; return; }                 // ilk kareler malzemeleri derler: güçlü bilgisayarda da ağırdır, sayılmaz
    yavas += gecen;
    if (++sayac < 45 && yavas < 2) return;
    if (yavas / sayac > 0.034) sahne.hafiflet();
    yavas = sayac = 0;
  }

  // ── TEMİZLİK ──
  function destroy() {
    session++;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    animFrameId = null;
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', releaseKeys);
    document.removeEventListener('visibilitychange', releaseKeys);
    window.removeEventListener('resize', onResize);
    if (sahne) { sahne.kapat(); sahne = null; }
    hudEl = hintEl = padEl = tamirEl = overlay = null;
    ipucuYazi = '';
    if (container) {
      container.innerHTML = '';
      container.style.padding = '';
      container.style.overflow = '';
    }
  }

  return { id, levels, init, destroy, plan: kasabaPlani, durum: () => ({ oyuncu, buildings, pieces, engeller, inventory, hazir, sahne }) };
})();
