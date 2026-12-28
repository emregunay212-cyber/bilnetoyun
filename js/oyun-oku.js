/* ============================================
   OyunOku — yönergeyi sesli okur (okuma bilmeyen 4-6 yaş için)
   --------------------------------------------
   Klasik <script>, tek global; hub modülleri kullanır (games.json "files" listesine eklenir).

     OyunOku.soyle('Üç tane elma ver.');      // okuyabildiyse true
     alan.appendChild(OyunOku.dugme(() => yonergeMetni));   // hoparlör düğmesi; ses yoksa kendiliğinden gizli
     OyunOku.sus();                           // destroy() ve sekme gizlenince

   Tarayıcı, sayfaya hiç dokunulmadan okumaz (oyun kendi bağlantısıyla açılınca böyledir): o söz ilk dokunuşta okunur.

   Yalnız CİHAZIN KENDİ Türkçe sesiyle okur: uzak sesler metni tarayıcı üzerinden sunucuya yollar.
   Birçok bilgisayarda Türkçe ses yoktur: oyun okumadan da resimle anlaşılmalı, bu yalnız ektir.
   ============================================ */
'use strict';

window.OyunOku = (function () {
    var S = window.speechSynthesis || null, dugmeler = [], bekleyen = '';

    function sesBul() {
        try { return S ? S.getVoices().find(function (v) { return /^tr/i.test(v.lang) && v.localService; }) || null : null; } catch (e) { return null; }
    }
    function acik() { return typeof AudioManager === 'undefined' || !AudioManager.isEnabled || AudioManager.isEnabled(); }

    // İlk dokunuş / tuş: engellenen son söz (bu arada başkası söylendiyse ya da oyun kapandıysa yoktur)
    function ilkDokunus() {
        ['pointerup', 'keyup'].forEach(function (t) { document.removeEventListener(t, ilkDokunus, true); });
        if (bekleyen) soyle(bekleyen);
    }
    function soyle(metin) {
        bekleyen = '';
        var v = metin && acik() && !document.hidden && sesBul();
        if (!v) return false;
        try {
            S.cancel();
            var u = new SpeechSynthesisUtterance(String(metin));
            u.lang = 'tr-TR'; u.voice = v; u.rate = 0.9;
            u.onerror = function (e) {
                if (!e || e.error !== 'not-allowed') return;
                bekleyen = metin;
                ['pointerup', 'keyup'].forEach(function (t) { document.addEventListener(t, ilkDokunus, true); });
            };
            S.speak(u);
            return true;
        } catch (e) { return false; }
    }
    function sus() { bekleyen = ''; try { if (S) S.cancel(); } catch (e) { /* ses yok */ } }

    // Ses listesi bazı tarayıcılarda sonradan gelir: düğmeler o zaman görünür
    function tazele() {
        var yok = !sesBul();
        dugmeler = dugmeler.filter(function (d) { return d.isConnected || !d.eklendi; });
        dugmeler.forEach(function (d) { if (d.isConnected) d.eklendi = true; d.hidden = yok; });
    }
    if (S) {
        sesBul();
        try { S.addEventListener('voiceschanged', tazele); } catch (e) { S.onvoiceschanged = tazele; }
        document.addEventListener('visibilitychange', function () { if (document.hidden) sus(); });
    }

    function dugme(metinAl, sinif) {
        var d = document.createElement('button');
        d.type = 'button';
        d.className = sinif || 'oyun-oku';
        d.setAttribute('aria-label', 'Yönergeyi dinle');
        d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
            + '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12"/></svg>';
        d.addEventListener('click', function () { soyle(metinAl()); });
        dugmeler.push(d);
        d.hidden = !sesBul();
        return d;
    }

    return { soyle: soyle, sus: sus, dugme: dugme, var: function () { return !!sesBul(); } };
})();
