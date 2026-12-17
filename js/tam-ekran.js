/* exported TamEkran */
/* ============================================
   BİLNET OYUN - Yaş sayfası tam ekranı (15 Ara 2026)
   --------------------------------------------
   Yaş bağlantılarıyla (/anaokulu/, /1-2-sinif/, /3-4-sinif/, /5-6-sinif/; <html data-raf>, tools/build-catalog.js)
   açılan site tam ekrana geçer ve öğrenci tam ekrandan çıkamaz; çıkış yalnız Esc ile (sahibi isteği). Ana sayfada
   (data-raf yok) bu dosya hiçbir şey yapmaz.

   Tarayıcının koyduğu sınırlar (sayfa kodu bunları aşamaz):
     - Tam ekran yalnız kullanıcı hareketiyle açılır: sayfa açılır açılmaz değil, ilk dokunuş / tıklama / tuşta
       (Esc hariç). Kart tıklaması hem tam ekranı açar hem oyunu.
     - Chrome / Edge masaüstünde Keyboard Lock (navigator.keyboard.lock, bağımsız değişkensiz = bütün tuşlar, Esc dahil)
       tuşları sayfaya yönlendirir: F11, F5, Ctrl+R/W/T/N, Alt+Sol, Alt+Tab, Windows tuşu, Alt+F4 tam ekranı bozmaz
       (15 Ara 2026, gerçek işletim sistemi tuş basışıyla Chrome 158 ve Edge 159'da denendi). Tarayıcı girişte "Tam
       ekrandan çıkmak için Esc tuşunu basılı tutun" yazar: Esc BASILI TUTULUNCA çıkılır (ESC_TUT ms sonra bu dosya da
       çıkarır); tek basış oyuna Esc olarak gider, çocuk kazara çıkmaz.
     - Firefox / Safari'de kilit yok: Esc (ve orada F11) tek basışta çıkar; Ctrl+W gibi ayrılmış kısayollar için tarayıcı
       "siteden ayrılsın mı" diye sorar (beforeunload).
     - Dokunmatik cihazda (fare yok) Esc tuşu yok: geri hareketi vb. ile çıkılırsa bir sonraki dokunuşta yeniden
       tam ekran. iPhone Safari öğe tam ekranını desteklemez: orada bu dosya hiçbir şey yapmaz.

   Sitenin kendi kodu tam ekrandan çıkarmaz: oyun çubuğundaki tam ekran düğmesi yalnız CSS büyütmesi yapar, hub'a
   dönüş tam ekrandan çıkmaz (js/app.js → TamEkran.zorunlu()). Oyunun kendi düğmesi (iframe) iç içe tam ekran açıp
   kapatırsa ya da bir tıklamanın hemen ardından tam ekran düşerse hemen geri açılır. Sayfadan ayrılan bağlantılar
   (yeni belge tam ekranı düşürür) engellenir; aynı yaş sayfasının ?oyun= bağlantısı oyunu sayfada açar. Tarayıcının
   geri hareketi sayfada kalır (geçmiş tuzağı), dokunmatik yüzeyle yana kaydırıp geri gitme kapalı.

   Esc ile çıkıldıktan sonra bu açılışta bir daha zorlanmaz (öğretmen sayfayı normal kullanır); bağlantı yeniden
   açılınca kural yine başlar. Testler: tests/hub-ia.spec.js "12) Yaş sayfası tam ekranı".
   ============================================ */

const TamEkran = (() => {
    const d = document;
    const kok = d.documentElement;
    const yasSayfasi = !!(kok.dataset && kok.dataset.raf);
    const istek = kok.requestFullscreen || kok.webkitRequestFullscreen;
    const destek = !!((d.fullscreenEnabled || d.webkitFullscreenEnabled) && istek);
    const ESC_TUT = 1500;         // Esc bu kadar ms basılı tutulunca çıkılır (Chrome'un kendi uyarısı "basılı tutun" der)
    const ESC_SURESI = 4000;      // Esc basışından bu kadar ms içinde düşen tam ekran Esc'nin işidir
    const TIK_SURESI = 1000;      // tıklamanın hemen ardından düşen tam ekran sayfa kodunundur → hemen geri aç
    const TUZAK = 'bilnetTamEkran';

    let birakildi = false;        // Esc ile çıkıldı: bu açılışta zorlama bitti
    let sonEsc = -Infinity;
    let sonTik = -Infinity;
    let kilitIstendi = false;
    let escSayaci = 0;

    const simdi = () => (window.performance && performance.now ? performance.now() : Date.now());
    const tamEkranda = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
    // Fare / dokunmatik yüzey yok → klavye de yok sayılır (telefon, tablet): Esc ile çıkış olamaz, her çıkış geri alınır
    const dokunmatik = () => { try { return !window.matchMedia('(any-pointer: fine)').matches; } catch (e) { return false; } };

    function zorunlu() { return yasSayfasi && destek && !birakildi; }

    function gir() {
        if (!zorunlu() || tamEkranda()) return;
        // Tek dokunuş pointerup + mouseup + click olaylarının üçünü de tetikler. İlk istek kullanıcı hareketini
        // harcar; sonrakiler reddedilip konsola uyarı basardı. Hareket kalmadıysa hiç denenmez.
        const ua = navigator.userActivation;
        if (ua && !ua.isActive) return;
        try {
            const p = istek.call(kok, { navigationUI: 'hide' });
            if (p && typeof p.then === 'function') p.then(kilitle, () => { /* hareket yok: sonraki dokunuşta yine denenir */ });
            else kilitle();
        } catch (e) { /* tarayıcı reddetti: sonraki dokunuşta yine denenir */ }
    }

    // Bütün tuşlar sayfaya (Chrome / Edge masaüstü). Kilit tam ekran sürdükçe geçerlidir; çıkıp girince yeniden işler.
    function kilitle() {
        if (kilitIstendi) return;
        try {
            const k = navigator.keyboard;
            if (!k || typeof k.lock !== 'function') return;
            kilitIstendi = true;
            const p = k.lock();
            if (p && typeof p.catch === 'function') p.catch(() => { kilitIstendi = false; });
        } catch (e) { kilitIstendi = false; }
    }

    function cik() {
        const f = d.exitFullscreen || d.webkitExitFullscreen;
        try { const p = f.call(d); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) { /* zaten değil */ }
    }

    // Esc basılı tutma: ilk basışta sayaç kurulur, bırakınca (keyup) ya da odak gidince bozulur
    function escBasildi() {
        sonEsc = simdi();
        if (escSayaci || !tamEkranda()) return;
        escSayaci = setTimeout(() => { escSayaci = 0; sonEsc = simdi(); if (tamEkranda()) cik(); }, ESC_TUT);
    }
    function escBirakildi() {
        if (escSayaci) clearTimeout(escSayaci);
        escSayaci = 0;
    }

    function birak() {
        birakildi = true;
        escBirakildi();
        try { if (kilitIstendi && navigator.keyboard) navigator.keyboard.unlock(); } catch (e) { /* yok */ }
        kilitIstendi = false;
        kok.classList.remove('tam-ekran-kipi');
        kok.style.overscrollBehaviorX = '';
    }

    // Geçmiş tuzağı: geri tuşu / hareketi aynı belgede kalsın. Kullanıcı hareketiyle eklenir (Chrome, hareketsiz eklenen
    // kaydı geri tuşunda atlar); geri gidilince bir sonraki harekette yeniden kurulur.
    function tuzakKur() {
        try {
            if (history.state && history.state[TUZAK]) return;
            const durum = Object.assign({}, history.state || {});
            durum[TUZAK] = 1;
            history.pushState(durum, '', location.href);
        } catch (e) { /* geçmiş yok */ }
    }

    // Tam ekranda tarayıcıya giden kaçış tuşları (kilitsiz tarayıcılarda engellenebilenler): yenile, geri / ileri, F11
    // code boş gelebilir (uzak masaüstü, ekran klavyesi, tarama kodsuz sanal tuş): key'e de bak
    const TEK = ['F5', 'F11', 'BrowserBack', 'BrowserForward', 'BrowserRefresh', 'BrowserHome'];
    const CTRL = ['KeyR', 'KeyW', 'KeyT', 'KeyN', 'r', 'w', 't', 'n'];
    const ALT = ['ArrowLeft', 'ArrowRight', 'Home'];
    function kacisTusu(e) {
        const c = e.code || '';
        const k = (e.key || '').length === 1 ? e.key.toLowerCase() : (e.key || '');
        if (TEK.includes(c) || TEK.includes(k)) return true;
        if ((e.ctrlKey || e.metaKey) && (CTRL.includes(c) || CTRL.includes(k))) return true;
        if (e.altKey && (ALT.includes(c) || ALT.includes(k))) return true;
        return false;
    }

    function etkilesim(e) {
        if (!zorunlu()) return;
        const esc = e.key === 'Escape' || e.key === 'Esc';
        if (e.type === 'keyup') { if (esc) escBirakildi(); return; }
        if (e.type === 'keydown') {
            if (esc) { escBasildi(); return; }
            if (tamEkranda() && kacisTusu(e)) { e.preventDefault(); return; }
        }
        if ((e.type === 'pointerup' || e.type === 'mouseup') && (e.button === 3 || e.button === 4)) {
            e.preventDefault();            // farenin geri / ileri düğmesi
            return;
        }
        sonTik = simdi();
        tuzakKur();
        gir();
    }

    function degisti() {
        if (tamEkranda()) {
            if (zorunlu()) { kok.classList.add('tam-ekran-kipi'); kok.style.overscrollBehaviorX = 'none'; }
            return;
        }
        kok.classList.remove('tam-ekran-kipi');
        if (!zorunlu()) return;
        const t = simdi();
        escBirakildi();
        if (t - sonEsc < ESC_SURESI) { birak(); return; }                 // Esc: öğretmen / kullanıcı çıktı
        // Sayfanın kendi kodu düşürdü (tıklamanın hemen ardından): hemen geri; açılır pencere (Google girişi) odaktaysa
        // pencere kapanınca, sonraki dokunuşta
        if (t - sonTik < TIK_SURESI) { if (d.hasFocus()) gir(); return; }
        if (dokunmatik()) return;                                         // Esc tuşu yok: sonraki dokunuşta geri
        birak();   // masaüstü, nedeni görünmeyen çıkış: kilitsiz tarayıcıda Esc tuşu sayfaya hiç gelmez → Esc say
    }

    // Sayfadan ayrılan bağlantı tam ekranı düşürür: engelle. Aynı yaş sayfasının oyun bağlantısı (altbilgi:
    // /<yol>/?oyun=<slug>) oyunu sayfada açar.
    function baglanti(e) {
        if (!zorunlu() || e.defaultPrevented) return;
        if (e.type === 'auxclick' && e.button !== 1) return;
        const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        let u;
        try { u = new URL(a.href, location.href); } catch (err) { return; }
        const ayniYol = u.origin === location.origin && u.pathname === location.pathname;
        const yeniSekme = e.type === 'auxclick' || e.ctrlKey || e.metaKey || e.shiftKey || (a.target && a.target !== '_self');
        if (ayniYol && u.search === location.search && !yeniSekme) return;   // yalnız #çapa: belge değişmez
        e.preventDefault();
        if (!ayniYol || e.type !== 'click') return;
        const slug = u.searchParams.get('oyun');
        if (!slug) return;
        const kart = d.querySelector('.game-card[data-game="' + (window.CSS && CSS.escape ? CSS.escape(slug) : slug) + '"]');
        if (kart) kart.click();
    }

    const OLAYLAR = ['keydown', 'keyup', 'pointerup', 'mouseup', 'click'];

    // Oyun çerçeveleri (aynı köken iframe): içindeki tuş / tıklama da sayılır. Yükleme olayı kabarmaz; yakalama aşaması tutar.
    function cerceveBagla(f) {
        try {
            const w = f.contentWindow;
            if (!w || w.__bilnetTamEkran) return;
            w.__bilnetTamEkran = true;
            for (const t of OLAYLAR) w.addEventListener(t, etkilesim, true);
        } catch (e) { /* başka köken: bağlanamaz */ }
    }

    if (yasSayfasi && destek) {
        for (const t of OLAYLAR) window.addEventListener(t, etkilesim, true);
        d.addEventListener('fullscreenchange', degisti);
        d.addEventListener('webkitfullscreenchange', degisti);
        d.addEventListener('click', baglanti, true);
        d.addEventListener('auxclick', baglanti, true);
        d.addEventListener('load', (e) => { const t = e.target; if (t && t.tagName === 'IFRAME') cerceveBagla(t); }, true);
        window.addEventListener('blur', escBirakildi);
        // Kilitsiz tarayıcıda engellenemeyen kapatma / yenileme (Ctrl+W, Ctrl+R): tam ekrandayken "siteden ayrılsın mı" sorusu
        window.addEventListener('beforeunload', (e) => {
            if (!zorunlu() || !tamEkranda()) return;
            e.preventDefault();
            e.returnValue = '';
        });
    }

    return { zorunlu, tamEkranda };
})();
