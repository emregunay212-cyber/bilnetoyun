/* ============================================
   OYUN: Penaltı - Kaleye Şut Çek!
   Kural ve puan burada; saha, kaleci, top ve ağ ortak sahnede (js/games/penalti-sahne.js).
   ============================================ */

// Bu dosyayı eski sürümden kalmış bir sekme istediyse çizim tablosu onun listesinde yoktur: sayfa bir kez yenilenir, oyun yeniden açılır
// (22 Ara 2026'dan sonra açılan sekmelerde bunu js/loader.js → tazele() yapar).
try {
    if (!(window.OYUN_GORSEL || {}).penalti && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'penalti');
        location.replace(location.pathname + '?oyun=penalti');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global PenaltiSahne, OyunGorsel */
const Penalti = (() => {
    const id = 'penalti';
    const levels = [
        { saveChance: 0.10 }, { saveChance: 0.15 }, { saveChance: 0.20 },
        { saveChance: 0.30 }, { saveChance: 0.40 }, { saveChance: 0.50 },
        { saveChance: 0.60 }, { saveChance: 0.70 }, { saveChance: 0.80 },
    ];

    const TOTAL_SHOTS = 5;

    let container, callbacks, saveChance, shotsTaken, goals, isAnimating, currentLevel;
    let shotResults = []; // [{goal: true/false}]
    let sahne = null;

    let timers = [];

    function later(fn, ms) { const t = setTimeout(() => { timers = timers.filter(x => x !== t); fn(); }, ms); timers.push(t); return t; }

    const ikon = (oyun, ad) => `<img src="${OyunGorsel.yol(oyun, ad)}" alt="" draggable="false">`;

    function init(gameArea, level, cbs) {
        timers.forEach(clearTimeout); timers = [];
        if (sahne) { sahne.kapat(); sahne = null; }
        container = gameArea;
        callbacks = cbs;
        currentLevel = level;
        saveChance = levels[level - 1].saveChance;
        shotsTaken = 0;
        goals = 0;
        isAnimating = false;
        shotResults = [];
        GameEngine.setTotal(TOTAL_SHOTS);
        build();
        render();
    }

    // Sahne bir kez kurulur; atıştan atışa yalnız göstergeler ve sahnenin durumu değişir
    function build() {
        container.innerHTML = `
            <div class="pen-oyun">
                <div class="pen-kap"></div>
                <div class="pen-ust">
                    <span class="pen-cip pen-shot-info"></span>
                    <span class="pen-history" aria-hidden="true"></span>
                    <span class="pen-cip pen-score-info"></span>
                </div>
            </div>`;
        const ust = container.querySelector('.pen-ust');
        sahne = PenaltiSahne.kur(container.querySelector('.pen-kap'), {
            atan: 'zip',
            kaleci: 'top',
            pay: () => ({ ust: ust.offsetTop + ust.offsetHeight, alt: 6 }),
            sec: (zoneIdx) => { if (!isAnimating) takeShot(zoneIdx); },
        });
    }

    function render() {
        container.querySelector('.pen-shot-info').textContent = `Atış ${Math.min(shotsTaken + 1, TOTAL_SHOTS)}/${TOTAL_SHOTS}`;
        renderScore();
    }

    function renderScore() {
        container.querySelector('.pen-score-info').innerHTML = `${ikon('penalti', 'top')}<b>${goals}</b> Gol`;
        let html = '';
        for (let i = 0; i < TOTAL_SHOTS; i++) {
            if (i < shotResults.length) html += `<span class="pen-dot ${shotResults[i].goal ? 'goal' : 'miss'}">${shotResults[i].goal ? ikon('penalti', 'top') : ikon('penalti', 'eldiven')}</span>`;
            else html += `<span class="pen-dot ${i === shotsTaken ? 'current' : ''}"></span>`;
        }
        container.querySelector('.pen-history').innerHTML = html;
    }

    function takeShot(zoneIdx) {
        isAnimating = true;
        const saved = Math.random() < saveChance;
        const keeperZoneIdx = saved ? zoneIdx : getRandomZoneExcluding(zoneIdx);

        // 1) Top uçar, 2) kaleci atlar (zamanlar sahnede), 3) sonuç
        sahne.oyna(zoneIdx, keeperZoneIdx, !saved);
        later(() => {
            shotsTaken++;

            if (saved) {
                shotResults.push({ goal: false });
                sahne.yaz('KURTARDI!', 'kurtaris');
                AudioManager.play('error');
            } else {
                goals++;
                shotResults.push({ goal: true });
                callbacks.onCorrect();
                sahne.yaz('GOL!', 'gol');
                AudioManager.play('success');
                const yer = sahne.ekran(zoneIdx);
                Particles.sparkle(yer.x, yer.y, 8);
            }
            renderScore();

            // 4) Reset ve sonraki atış
            later(() => {
                isAnimating = false;
                if (shotsTaken >= TOTAL_SHOTS) {
                    render();
                    const stars = goals >= 5 ? 3 : goals >= 4 ? 2 : goals >= 3 ? 1 : 0;
                    if (stars > 0) {
                        AudioManager.play('levelComplete');
                        Particles.celebrate();
                        later(() => callbacks.onComplete(stars), 500);
                    } else {
                        showLose();
                    }
                } else {
                    render();
                    sahne.sifirla();
                }
            }, 1200);
        }, 700);
    }

    function getRandomZoneExcluding(exclude) {
        let idx;
        do { idx = Math.floor(Math.random() * 9); } while (idx === exclude);
        return idx;
    }

    function showLose() {
        sahne.yaz('');
        const son = document.createElement('div');
        son.className = 'pen-son';
        son.innerHTML = `
            <div class="pen-son-kart">
                <div class="pen-son-resim"></div>
                <h2>Yeterli Gol Yok!</h2>
                <p>${goals}/${TOTAL_SHOTS} gol attın. En az 3 gol gerekli!</p>
                <button type="button" class="pen-dugme" id="pen-retry">${ikon('ortak', 'tekrar')}Tekrar Dene</button>
            </div>`;
        son.querySelector('.pen-son-resim').append(sahne.gorsel.oge('v_zip_uzgun', 132));
        container.querySelector('.pen-oyun').append(son);
        son.querySelector('#pen-retry').onclick = () => init(container, currentLevel, callbacks);
    }

    function destroy() {
        timers.forEach(clearTimeout); timers = [];   // atış animasyon zinciri hub'da ses/konfeti sızdırıyordu
        if (sahne) { sahne.kapat(); sahne = null; }
        if (container) container.innerHTML = '';
        isAnimating = false;
    }

    return { id, levels, init, destroy };
})();
