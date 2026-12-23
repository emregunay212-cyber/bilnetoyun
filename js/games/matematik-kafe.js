/* ============================================
   OYUN: Matematik Kafe — Zıp'ın kafesinde kasa: 5 bölüm, 20 gün (fiyat, para üstü, tarif, indirim, KDV)
   Oyunun kendisi games/matematik-kafe/ klasöründe, siteye iframe ile gömülür.
   Kayıt: matkafe_stats (localStorage; Google girişte gameSaves ile bulut).
   ============================================ */

const MatematikKafe = (() => {
    const id = 'matematik-kafe';
    const levels = [{}];

    let iframe = null;
    let container = null;

    function clear(el) {
        if (el) while (el.firstChild) el.removeChild(el.firstChild);
    }

    // GameEngine.startGame(game, level) -> game.init(gameArea, level, callbacks)
    function init(gameArea, level, callbacks) {
        container = gameArea;
        clear(gameArea);

        iframe = document.createElement('iframe');
        iframe.src = 'games/matematik-kafe/index.html?v=2';
        iframe.className = 'mk-iframe';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        gameArea.appendChild(iframe);

        iframe.addEventListener('load', () => { try { iframe.contentWindow.focus(); } catch (e) {} });
        iframe.addEventListener('click', () => { try { iframe.contentWindow.focus(); } catch (e) {} });
    }

    function destroy() {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        iframe = null;
        clear(container);
        container = null;
    }

    return { id, levels, init, destroy };
})();
