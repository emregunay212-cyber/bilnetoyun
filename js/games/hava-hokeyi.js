/* ============================================
   OYUN: Hava Hokeyi — tek kişilik (Sektirme Okulu + üç kupa, bilgisayara karşı) ve çevrim içi 2 kişilik
   --------------------------------------------
   İki kip de aynı sayfayı açar: games/hava-hokeyi/index.html (iframe.hh-iframe).
     init(alan, seviye, callbacks)  tek kişilik (9 maç = 9 bölüm)
     init(alan, { lobbyId, yourRole, opponentName })  çevrim içi (js/multiplayer.js çağırır); ağ işi oyunun sayfasındadır
   Yıldızlar iki kipte de window.HavaHokeyiKopru ile buraya gelir: çevrim içi çerçeve "Tek başıma oyna" ile tek kişiliğe dönebilir.
   ============================================ */
const HavaHokeyi = (() => {
    const id = 'hava-hokeyi', SAYFA = 'games/hava-hokeyi/index.html';
    const levels = Array.from({ length: 9 }, () => ({}));
    let iframe = null, container = null, lobbyRef = null;

    const bosalt = (el) => { while (el && el.firstChild) el.removeChild(el.firstChild); };

    function init(gameArea, ikinci, callbacks) {
        const mac = ikinci && typeof ikinci === 'object' && ikinci.lobbyId ? ikinci : null;
        container = gameArea;
        bosalt(gameArea);
        delete window.HavaHokeyiKopru;
        iframe = document.createElement('iframe');
        if (mac) {
            // Yayın derlemesi SAYFA'nın sonuna ?h=… ekler: ikinci bir "?" rolü okunmaz kılar, çevrim içi maç yerine menü açılır
            iframe.src = SAYFA + (SAYFA.includes('?') ? '&' : '?') + 'role=' + (mac.yourRole === 'guest' ? 'guest' : 'host') + '&lobbyId=' + encodeURIComponent(mac.lobbyId) + '&name=' + encodeURIComponent(mac.opponentName || 'Rakip');
            // Çıkışta hh/ dalını temizlemek için
            if (typeof db !== 'undefined' && db) lobbyRef = db.ref('lobbies/' + mac.lobbyId);
        } else {
            iframe.src = SAYFA;
        }
        const cb = callbacks || {}, lobi = typeof App !== 'undefined' && typeof App.cevrimIciAc === 'function';
        window.HavaHokeyiKopru = {
            /** Kazanılan maçın yıldızı, kazanıldığı anda (no 1-9). Çevrim içi açılışta oyun motoru yoktur: yıldız doğrudan yazılır. */
            yildiz(no, yildiz) {
                if (mac) { Progress.setLevelStars(id, no, yildiz); App.updateStarCounter(); return; }
                if (cb.onLevelPick) cb.onLevelPick(no);
                if (cb.onLevelRepeat) cb.onLevelRepeat(yildiz);
            },
            cevrimIci: lobi && !mac ? () => App.cevrimIciAc(id) : null,      // odadayken ikinci oda açılmaz
        };
        iframe.className = 'hh-iframe';
        iframe.title = 'Hava Hokeyi';
        iframe.setAttribute('allow', 'fullscreen; autoplay');
        iframe.setAttribute('tabindex', '0');
        const odak = () => { try { iframe.contentWindow.focus(); } catch (e) { /* çerçeve kapandı */ } };
        iframe.addEventListener('load', odak);
        iframe.addEventListener('click', odak);
        gameArea.appendChild(iframe);
    }

    function destroy() {
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        iframe = null;
        delete window.HavaHokeyiKopru;
        if (lobbyRef) {
            try { lobbyRef.child('hh').remove(); } catch (e) { /* bağlantı yok */ }
            lobbyRef = null;
        }
        bosalt(container);
        container = null;
    }

    return { id, levels, init, destroy };
})();
