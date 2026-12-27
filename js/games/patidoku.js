/* OYUN: Patidoku — sincap mantık bulmacası (her satıra, sütuna ve renge birbirine değmeyen bir sincap; 600 bölüm)
   Bağımsız HTML oyunu (games/patidoku/), iframe ile gömülür. Bölümler oyunun içindedir.
   Kayıt: `patidoku_ilerleme` (hesapla gezer, js/auth.js GAME_SAVE_KEYS) + `patidoku_yarim` (yarım tahtalar, yalnız bu cihaz). */

const Patidoku = (() => {
    const id = 'patidoku';
    const levels = [{}];
    let iframe = null, container = null;
    function clear(el) { if (el) while (el.firstChild) el.removeChild(el.firstChild); }
    function init(gameArea) {
        container = gameArea;
        clear(gameArea);
        iframe = document.createElement('iframe');
        iframe.src = 'games/patidoku/index.html';
        iframe.className = 'patidoku-iframe';
        iframe.title = 'Patidoku';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        gameArea.appendChild(iframe);
        iframe.addEventListener('load', () => { try { iframe.contentWindow.focus(); } catch (e) { /* çerçeve kapandı */ } });
    }
    function destroy() {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        iframe = null; clear(container); container = null;
    }
    return { id, levels, init, destroy };
})();
