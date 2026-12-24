/* ============================================
   OYUN: Kelime Balonu — çamaşır günü avlusu
   Sıradaki harfin sabun köpüğüne dokun: Zıp üfler, köpük patlar, harf
   ipteki çamaşıra konar, İngilizce kelime kurulur. 4 ip, 24 bölüm.
   Bağımsız HTML oyunu (games/kelime-balonu/), siteye iframe ile gömülür.
   Kayıt: kelimebalonu_stats (words ve best[1-4] rozetlerde okunur),
   bölüm sonunda puan bilnet_score_queue kuyruğuna. Yıldız vermez (kilitsiz).
   ============================================ */

const KelimeBalonu = (() => {
    const id = 'kelime-balonu';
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
        iframe.src = 'games/kelime-balonu/index.html?v=3';
        iframe.className = 'kb-iframe';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        gameArea.appendChild(iframe);

        // iframe yüklenince ve tıklanınca içeriğine odaklan: harf tuşları
        // tıklamadan da çalışsın.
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
