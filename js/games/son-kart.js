/* ============================================
   OYUN: Son Kart — ağaç evde mevsim kartları (tek kişilik 10 masa + serbest masa + online 2-4)
   Bağımsız iframe oyunu (games/son-kart/index.html). Çevrim içi odayı kendisi yönetir (rooms/son-kart), Lobby/multiplayer.js KULLANMAZ:
   app.js startMultiplayerGame'de Kelimelik gibi doğrudan init edilir. Kayıt window.storage → sonkart_stats.
   ============================================ */
const SonKart = (() => {
  const id = 'son-kart';
  const levels = [{}];
  let iframe = null, container = null;

  function clear(el) { if (el) while (el.firstChild) el.removeChild(el.firstChild); }

  function init(gameArea) {
    container = gameArea;
    clear(gameArea);
    iframe = document.createElement('iframe');
    iframe.src = 'games/son-kart/index.html?v=3';
    iframe.className = 'sk-iframe';
    iframe.title = 'Son Kart';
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
