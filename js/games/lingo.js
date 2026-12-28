/* OYUN: Lingo — Büyüyen Tırtıl: anlamından ve harflerinden kelimeyi bul, tırtıl bir boğum uzasın (tek kişi / 2 takım)
   Bağımsız HTML oyunu (games/lingo/index.html, EduKit), iframe ile gömülür.
   Kayıt: `lingo_stats` { best, episodes }, `lingo_used` gösterilen kelimeler + yarım seri (localStorage).
   Biten serinin yıldızı window.LingoKopru ile buraya gelir ve ana sayfadaki karta yazılır (onLevelRepeat). */

const Lingo = (() => {
    const id = 'lingo';
    const levels = [{}];
    let iframe = null, container = null;
    function clear(el){ if (el) while (el.firstChild) el.removeChild(el.firstChild); }
    function init(gameArea, level, callbacks) {
        const cb = callbacks || {};
        container = gameArea;
        clear(gameArea);
        window.LingoKopru = {
            /** n: 1-3 yıldız (0: yazılacak bir şey yok, yalnız köprü var mı diye sorulur). Karta yazıldıysa true */
            yildiz(n) {
                if (!cb.onLevelRepeat) return false;
                if (n > 0) cb.onLevelRepeat(n);
                return Progress.getLevelStars(id, 1) >= n;
            },
        };
        iframe = document.createElement('iframe');
        iframe.src = 'games/lingo/index.html';
        iframe.className = 'lingo-iframe';
        iframe.title = 'Lingo';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        gameArea.appendChild(iframe);
        iframe.addEventListener('load', () => { try { iframe.contentWindow.focus(); } catch (e) {} });
        iframe.addEventListener('click', () => { try { iframe.contentWindow.focus(); } catch (e) {} });
    }
    function destroy() {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        delete window.LingoKopru;
        iframe = null; clear(container); container = null;
    }
    return { id, levels, init, destroy };
})();
