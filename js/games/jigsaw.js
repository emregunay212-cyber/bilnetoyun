/* ============================================
   OYUN: Jigsaw Bulmaca
   Emoji grid tabanlı parça birleştirme
   ============================================ */

const Jigsaw = (() => {
  const id = 'jigsaw';

  const PICTURES = [
    { name: 'Çiftlik', grid: ['🐔','🐷','🐮','🐑','🐴','🐶','🐱','🐰','🦆','🌻','🌾','🏠','🚜','🌳','🌈','🦋'] },
    { name: 'Deniz', grid: ['🐟','🐠','🐙','🦀','🐚','🌊','🐬','⛵','🐢','🦑','🪸','⚓','🚢','🏖️','🐋','🦞'] },
    { name: 'Uzay', grid: ['🚀','🌍','🌙','⭐','🪐','☀️','🌟','💫','🛸','🌕','✨','🔭','👨‍🚀','🌌','💥','🛰️'] },
    { name: 'Orman', grid: ['🌳','🌲','🍄','🦊','🐻','🦌','🐿️','🦉','🌿','🍃','🌸','🐝','🦋','🐛','🌺','🍀'] },
    { name: 'Meyve', grid: ['🍎','🍊','🍋','🍇','🍓','🍌','🍑','🍒','🥝','🍍','🥭','🫐','🍈','🍉','🥥','🫒'] },
  ];

  const levels = [
    { gridSize: 2, totalPieces: 4 },  // 2x2
    { gridSize: 3, totalPieces: 9 },  // 3x3
    { gridSize: 4, totalPieces: 16 }, // 4x4
  ];

  // Ölçü sınırları (px). Tahta oyun alanına SIĞAN en büyük boyda çizilir (olc); eskiden hücre 70 px'te sabitti:
  // büyük ekranda oyun ortada küçücük kalıyor, en küçük telefonda ise sığmayıp kayıyordu.
  const TAHTA_EN_COK = 680;   // tahtanın kenarı bundan büyümez (çok geniş ekranda dağılmasın)
  const HUCRE_EN_AZ = 40;     // sığdırmak için bundan küçülmez (altında sayfa kayar)
  const PARCA_EN_AZ = 44;     // seçilecek parça: parmakla basılacak en küçük boy
  const ORNEK_EN_AZ = 18;     // örnek resmin hücresi
  const ARALIK = 4;           // tahta hücreleri arası (css .jig-board gap)
  const TAHTA_PAYI = 16;      // tahtanın iç boşluğu, iki kenar (css .jig-board padding)
  const YAN_EN_AZ = 230;      // geniş ekranda yan sütun (örnek + yazılar + parçalar) en az / en çok
  const YAN_EN_COK = 460;
  const YAN_ARA = 24;         // tahta ile yan sütun arası (css .jig-yan column-gap: --ara-5)

  let container, callbacks, currentLevel, placedCount, pictureData, pieces;
  let gozcu = null;           // ResizeObserver: pencere / yön değişince yeniden ölç
  let timers = [];
  function later(fn, ms) { const t = setTimeout(() => { timers = timers.filter(x => x !== t); fn(); }, ms); timers.push(t); return t; }

  function init(gameArea, level, cbs) {
    container = gameArea;
    callbacks = cbs;
    timers.forEach(clearTimeout); timers = [];
    currentLevel = levels[level - 1];
    placedCount = 0;
    const pic = PICTURES[Math.floor(Math.random() * PICTURES.length)];
    const size = currentLevel.gridSize;
    // Use first size*size emojis from the picture
    pictureData = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        pictureData.push({ emoji: pic.grid[r * 4 + c] || '❓', row: r, col: c });
      }
    }
    pieces = [...pictureData].sort(() => Math.random() - 0.5);
    GameEngine.setTotal(currentLevel.totalPieces);
    render();
  }

  const sinirla = (v, enAz, enCok) => Math.max(enAz, Math.min(enCok, v));

  /* Ölç: oyun alanına sığan en büyük tahta. Geniş ekranda (bilgisayar, yatay tablet / telefon) tahta solda, örnek + yazılar +
     parçalar sağdaki sütunda (.jig-yan; alçak ekranda örnek ile yazılar yan yana: .jig-basik); dik ekranda alt alta (üstte örnek
     ile yazılar yan yana). Boylar .jig-game üstünde CSS değişkeni olarak durur (--jig-hucre / --jig-ornek / --jig-parca /
     --jig-yan-en); içerik yeniden çizilmez. Sığdırma GERÇEK yerleşimle denenir:
       dik ekran  → taşıyorsa hepsi birlikte, orantılı küçülür (tahta dev, parçalar minik kalmasın);
       geniş ekran → tahta yüksekliğe göre büyür, artan genişlik yan sütunundur. Taşan yan sütundur: örnek ile parçalar
                     birlikte küçülür; yetmezse tahta küçülüp sütuna yer açar; en son ikisi de en küçük boya iner. */
  function olc() {
    const kok = container && container.querySelector('.jig-game');
    if (!kok) return;
    const cs = getComputedStyle(container);
    const W = container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = container.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (!(W > 120 && H > 120)) return;
    const n = currentLevel.gridSize;
    const sabit = TAHTA_PAYI + (n - 1) * ARALIK;          // tahtanın hücre dışı payı
    const hucreEnCok = (TAHTA_EN_COK - sabit) / n;
    const yan = W >= 620 && W >= H * 1.15;
    const basik = yan && H < 480;
    let hucre = Math.floor(sinirla(
      yan ? Math.min((H - sabit) / n, (W - YAN_EN_AZ - YAN_ARA - sabit) / n) : (W - sabit) / n, HUCRE_EN_AZ, hucreEnCok));
    const yanHesap = () => (yan ? Math.round(sinirla(W - (hucre * n + sabit) - YAN_ARA, YAN_EN_AZ, YAN_EN_COK)) : 0);
    let yanEn = yanHesap();
    const ornekSinir = () => Math.max(ORNEK_EN_AZ, Math.floor(((basik ? yanEn * 0.45 : yanEn) - 12 - (n - 1) * 2) / n));
    let ornek; let parca;
    const turet = () => {                                 // örnek ve parça boyu hücreyle orantılı
      ornek = yan ? sinirla(Math.round(hucre * 0.5), ORNEK_EN_AZ, ornekSinir()) : sinirla(Math.round(hucre * 0.36), ORNEK_EN_AZ, 56);
      parca = sinirla(Math.round(hucre * (yan ? 0.5 : 0.72)), PARCA_EN_AZ, 104);
    };
    turet();
    kok.classList.toggle('jig-yan', yan);
    kok.classList.toggle('jig-basik', basik);
    const uygula = () => {
      kok.style.setProperty('--jig-n', String(n));
      kok.style.setProperty('--jig-hucre', `${hucre}px`);
      kok.style.setProperty('--jig-ornek', `${ornek}px`);
      kok.style.setProperty('--jig-parca', `${parca}px`);
      kok.style.setProperty('--jig-yan-en', `${Math.round(yanEn)}px`);
    };
    const tasiyor = () => kok.getBoundingClientRect().height > H + 0.5;
    uygula();
    for (let i = 0; i < 90 && tasiyor(); i++) {
      if (!yan) {
        if (hucre <= HUCRE_EN_AZ) break;                  // en küçük boyda da sığmıyor: sayfa kayar
        hucre = Math.max(HUCRE_EN_AZ, Math.floor(hucre * 0.95));
        turet();
      } else if (parca > Math.max(PARCA_EN_AZ, hucre * 0.3) || ornek > Math.max(ORNEK_EN_AZ, hucre * 0.3)) {
        parca = Math.min(parca, Math.max(PARCA_EN_AZ, Math.floor(hucre * 0.3), parca - 3));
        ornek = Math.min(ornek, Math.max(ORNEK_EN_AZ, Math.floor(hucre * 0.3), ornek - 3));
      } else if (hucre > HUCRE_EN_AZ && yanEn < YAN_EN_COK) {
        hucre = Math.max(HUCRE_EN_AZ, Math.floor(hucre * 0.95));   // tahta küçülür, açılan yer yan sütuna geçer
        yanEn = yanHesap();
      } else if (parca > PARCA_EN_AZ || ornek > ORNEK_EN_AZ) {
        parca = Math.max(PARCA_EN_AZ, parca - 6);
        ornek = Math.max(ORNEK_EN_AZ, ornek - 3);
      } else break;
      uygula();
    }
  }

  function render() {
    // Örnek resim: parçaların NEREYE gideceği başka türlü bilinemez (emoji ızgarası rastgele
    // bir "resim"; ipucu olmadan oyun tamamen tahmindi). Boylar olc()'tan gelir (CSS değişkenleri).
    container.innerHTML = `
      <div class="jig-game">
        <div class="jig-ust">
          <div class="jig-ornek">
            <div class="jig-ref-label">Örnek</div>
            <div class="jig-ref" role="img" aria-label="Örnek resim">
              ${pictureData.map(p => `<div class="jig-ref-cell">${p.emoji}</div>`).join('')}
            </div>
          </div>
          <div class="jig-yazi">
            <div class="jig-progress">Yerleştirilen: ${placedCount}/${currentLevel.totalPieces}</div>
            <div class="jig-hint">Örneğin aynısını yap: parçayı seç, sonra yerine tıkla!</div>
          </div>
        </div>
        <div class="jig-board" id="jig-board">
          ${pictureData.map((p, i) => `
            <div class="jig-cell ${p.placed ? 'jig-placed' : ''}" data-idx="${i}">
              ${p.placed ? p.emoji : ''}
            </div>
          `).join('')}
        </div>
        <div class="jig-pieces" id="jig-pieces">
          ${pieces.filter(p => !p.placed).map((p) => `
            <button type="button" class="jig-piece" data-row="${p.row}" data-col="${p.col}">
              ${p.emoji}
            </button>
          `).join('')}
        </div>
      </div>`;
    olc();
    if (gozcu) gozcu.disconnect();
    if (window.ResizeObserver) {
      gozcu = new ResizeObserver(() => olc());
      gozcu.observe(container);
    }

    let selectedPiece = null;

    // Piece selection
    container.querySelectorAll('.jig-piece').forEach(btn => {
      btn.onclick = () => {
        container.querySelectorAll('.jig-piece').forEach(b => b.classList.remove('jig-selected'));
        btn.classList.add('jig-selected');
        selectedPiece = { row: parseInt(btn.dataset.row), col: parseInt(btn.dataset.col), el: btn };
        AudioManager.play('tap');
      };
    });

    // Cell placement
    container.querySelectorAll('.jig-cell:not(.jig-placed)').forEach(cell => {
      cell.onclick = () => {
        if (!selectedPiece) return;
        const idx = parseInt(cell.dataset.idx);
        const target = pictureData[idx];
        if (target.placed) return;   // dolu hücreye dokunmak hata sayılmasın (yıldızı haksız düşürüyordu)

        if (selectedPiece.row === target.row && selectedPiece.col === target.col) {
          // Correct placement
          target.placed = true;
          placedCount++;
          cell.textContent = target.emoji;
          cell.classList.add('jig-placed', 'jig-pop');
          selectedPiece.el.remove();
          selectedPiece = null;
          callbacks.onCorrect();   // sesi motor çalar
          Particles.sparkle(cell.getBoundingClientRect().left + cell.offsetWidth / 2, cell.getBoundingClientRect().top, 5);

          // Update progress
          const prog = container.querySelector('.jig-progress');
          if (prog) prog.textContent = `Yerleştirilen: ${placedCount}/${currentLevel.totalPieces}`;

          // Yıldız hemen yazılır: 600 ms beklerken "Ana Sayfa"ya basan çocuk yıldızını yitiriyordu (kutlamayı motor geciktirir)
          if (placedCount >= currentLevel.totalPieces) callbacks.onComplete();
        } else {
          // Wrong placement
          cell.classList.add('jig-wrong');
          callbacks.onWrong();
          later(() => cell.classList.remove('jig-wrong'), 500);
        }
      };
    });
  }

  function destroy() {
    timers.forEach(clearTimeout); timers = [];
    if (gozcu) { gozcu.disconnect(); gozcu = null; }
    if (container) container.innerHTML = '';
  }

  return { id, levels, init, destroy };
})();
