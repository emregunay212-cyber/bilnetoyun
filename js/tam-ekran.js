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
     - Chrome / Edge masaüstünde Keyboard Lock (navigator.keyboard.lock) tuşları sayfaya yönlendirir: F11, F5,
       Ctrl+R/W/T/N, Alt+Sol, Alt+Tab, Windows tuşu, Alt+F4 tam ekranı bozmaz. Esc BİLEREK kilitlenmez (KILIT_TUSLARI):
       TEK BASIŞ yeter ve çıkarmayı tarayıcının kendisi yapar — oyun yüklenirken, donmuşken, odak çerçevedeyken de.
       (22 Ara 2026: eskiden Esc de kilitliydi; tek basış hiç çıkarmıyor, basılı tutma sayacı da odak değişince bozulup
       bazen çalışmıyordu. Asıl Chrome 159 ve Edge 159'da gerçek pencere tuşlarıyla denendi.)
     - Tarayıcı Esc'yi kendisi işlediği için oyun o basışı görmez; Esc ile duraklatan oyunlar P ile ya da düğmeyle durur.
     - Firefox / Safari'de kilit yok: Esc (ve orada F11) çıkarır; Ctrl+W gibi ayrılmış kısayollar için tarayıcı "siteden
       ayrılsın mı" diye sorar (beforeunload).
     - Sayfadan ÖNCE F11 ile tam ekran yapılmış pencereyi sayfa kodu küçültemez (Esc de küçültmez): Esc'den sonra pencere hâlâ
       tam ekransa "F11'e bas" yazısı çıkar.
     - Telefon / tablette (fare ve klavye kilidi yok) Esc tuşu yok: geri hareketi vb. ile çıkılırsa bir sonraki dokunuşta
       yeniden tam ekran. iPhone Safari öğe tam ekranını desteklemez: orada bu dosya hiçbir şey yapmaz.

   Tam ekrandayken yalnız oyun tuşları çalışır (sahibi isteği, 22 Ara 2026; OYUN_TUSU / EK_TUS): harf, rakam, noktalama,
   ok, boşluk, Enter, silme, Shift ve Esc. Kalan her tuş (F1-F24, Tab, Ctrl, Alt, Windows, Delete, Home, Page Up...) ve her
   Ctrl / Alt / Windows birleşimi yutulur; oyun da görmez. Yeni oyun başka tuş kullanıyorsa EK_TUS'a ekle. İşletim
   sisteminin tuşları (Ctrl+Alt+Del, Windows+L, ses) sayfaya hiç gelmez, engellenemez; Alt+Tab ile Windows tuşu yalnız
   Keyboard Lock olan tarayıcıda (Chrome / Edge) tutulur.

   Sağ tık menüsü (ve uzun basma / Menü tuşu) zorlama sürerken açılmaz (sahibi isteği, 22 Ara 2026). Yalnız tarayıcının
   menüsü engellenir: sağ düğmeyi kullanan oyun basışı ve contextmenu olayını yine alır.

   Sitenin kendi kodu tam ekrandan çıkarmaz: oyun çubuğundaki tam ekran düğmesi yalnız CSS büyütmesi yapar, hub'a
   dönüş tam ekrandan çıkmaz (js/app.js → TamEkran.zorunlu()). Oyunun kendi düğmesi (iframe) iç içe tam ekran açıp
   kapatırsa ya da sayfa kodu tam ekranı düşürürse (exitFullscreen, confirm / alert, açılır pencere) hemen geri açılır.
   Sayfadan ayrılan bağlantılar (yeni belge tam ekranı düşürür) engellenir; aynı yaş sayfasının ?oyun= bağlantısı oyunu
   sayfada açar. Tarayıcının geri hareketi sayfada kalır (geçmiş tuzağı), dokunmatik yüzeyle yana kaydırıp geri gitme kapalı.

   Esc ile çıkıldıktan sonra bu açılışta bir daha zorlanmaz (öğretmen sayfayı normal kullanır); bağlantı yeniden
   açılınca kural yine başlar. Testler: tests/hub-ia.spec.js "12) Yaş sayfası tam ekranı".
   ============================================ */

const TamEkran = (() => {
    const d = document;
    const kok = d.documentElement;
    const yasSayfasi = !!(kok.dataset && kok.dataset.raf);
    const istek = kok.requestFullscreen || kok.webkitRequestFullscreen;
    const destek = !!((d.fullscreenEnabled || d.webkitFullscreenEnabled) && istek);
    const KOD_SURESI = 1000;      // sayfa kodunun çağrısından bu kadar ms içinde düşen tam ekran o kodun işidir → geri aç
    const TUZAK = 'bilnetTamEkran';

    let birakildi = false;        // Esc ile çıkıldı: bu açılışta zorlama bitti
    let escIle = false;           // sayfa Esc'yi gördü ve çıkışı istedi
    let sonKod = -Infinity;       // sayfa kodu tam ekranı düşürebilecek bir şey çağırdı (kodIzle)
    let kilitIstendi = false;
    let istekte = false;          // tam ekran isteği yolda: Safari'de aynı dokunuşun ikinci isteği ilkini düşürür

    const simdi = () => (window.performance && performance.now ? performance.now() : Date.now());
    const tamEkranda = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
    const klavyeKilidi = () => !!(navigator.keyboard && typeof navigator.keyboard.lock === 'function');
    // Telefon / tablet: fare yok, klavye kilidi de yok → Esc tuşu yok sayılır, her çıkış geri alınır. Klavye kilidi olan
    // faresiz cihaz (dokunmatik tahta + klavye, Chrome / Edge) buraya GİRMEZ: orada Esc vardır ve çıkarmalıdır.
    const dokunmatik = () => { try { return !window.matchMedia('(any-pointer: fine)').matches && !klavyeKilidi(); } catch (e) { return false; } };

    // Kilitlenen tuşlar: Escape DIŞINDA hepsi (KeyboardEvent.code). Bağımsız değişkensiz lock() Esc'yi de kilitler: o zaman
    // tarayıcı yalnız uzun basışta çıkarır. Listeye Escape EKLEME.
    const KILIT_TUSLARI = [
        ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((h) => 'Key' + h),
        ...'0123456789'.split('').flatMap((n) => ['Digit' + n, 'Numpad' + n]),
        ...Array.from({ length: 24 }, (_, i) => 'F' + (i + 1)),
        'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight', 'MetaLeft', 'MetaRight', 'ContextMenu',
        'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete',
        'Tab', 'CapsLock', 'Space', 'Enter', 'Backspace', 'PrintScreen',
        'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Backquote', 'Comma', 'Period', 'Slash', 'IntlBackslash',
        'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'NumpadEnter',
        'BrowserBack', 'BrowserForward', 'BrowserRefresh', 'BrowserHome', 'BrowserSearch', 'BrowserFavorites', 'BrowserStop',
    ];

    function zorunlu() { return yasSayfasi && destek && !birakildi; }

    function gir() {
        if (istekte || !zorunlu() || tamEkranda()) return;
        // Tek dokunuş pointerup + mouseup + click olaylarının üçünü de tetikler. İlk istek kullanıcı hareketini
        // harcar; sonrakiler reddedilip konsola uyarı basardı. Hareket kalmadıysa hiç denenmez.
        const ua = navigator.userActivation;
        if (ua && !ua.isActive) return;
        try {
            const p = istek.call(kok, { navigationUI: 'hide' });
            if (p && typeof p.then === 'function') {
                istekte = true;
                p.then(() => { istekte = false; kilitle(); }, () => { istekte = false; /* hareket yok: sonraki dokunuşta yine denenir */ });
            } else kilitle();
        } catch (e) { /* tarayıcı reddetti: sonraki dokunuşta yine denenir */ }
    }

    // Esc dışındaki tuşlar sayfaya (Chrome / Edge masaüstü). Kilit tam ekran sürdükçe geçerlidir; çıkıp girince yeniden işler.
    function kilitle() {
        if (kilitIstendi) return;
        try {
            if (!klavyeKilidi()) return;
            kilitIstendi = true;
            const p = navigator.keyboard.lock(KILIT_TUSLARI);
            if (p && typeof p.catch === 'function') p.catch(() => { kilitIstendi = false; });
        } catch (e) { kilitIstendi = false; }
    }

    function cik() {
        const f = d.exitFullscreen || d.webkitExitFullscreen;
        try { const p = f.call(d); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) { /* zaten değil */ }
    }

    // Tek Esc basışı çıkarır. Çoğu tarayıcıda çıkışı tarayıcı yapar ve bu basış sayfaya hiç gelmez (degisti() anlar);
    // sayfaya gelirse burada çıkılır.
    function escBasildi() {
        if (!tamEkranda()) return;
        escIle = true;
        cik();
    }

    // Pencere sayfa açılmadan F11 ile büyütülmüşse Esc onu küçültmez (sayfa kodu da yapamaz): ne yapılacağını söyle
    function f11Uyar() {
        setTimeout(() => {
            let pencereTam = false;
            try { pencereTam = !tamEkranda() && window.matchMedia('(display-mode: fullscreen)').matches; } catch (e) { /* yok */ }
            if (pencereTam && window.HubToast) window.HubToast.show('Pencere hâlâ tam ekran. Çıkmak için F11 tuşuna bas.');
        }, 600);
    }

    function birak() {
        birakildi = true;
        try { if (kilitIstendi && navigator.keyboard) navigator.keyboard.unlock(); } catch (e) { /* yok */ }
        kilitIstendi = false;
        kok.classList.remove('tam-ekran-kipi');
        kok.style.overscrollBehaviorX = '';
        f11Uyar();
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

    // Oyunların kullandığı tuşlar (KeyboardEvent.code). Harf / noktalama kodları Türkçe Q ve F klavyenin bütün harflerini kapsar.
    const OYUN_TUSU = /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Left|Right|Up|Down)|Space|Enter|Backspace|Shift(Left|Right)|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash|Intl\w+)$/;
    // code boş gelebilir (ekran klavyesi, uzak masaüstü): key'e bakılır. Unidentified / Process: tablet klavyesinin harfleri.
    const OYUN_TUSU_KEY = /^(.|Arrow(Left|Right|Up|Down)|Enter|Backspace|Shift|Dead|Process|Unidentified|)$/u;
    // Yalnız o oyunda açık tuşlar: Tetris Ctrl ile ters döndürür, Zindan Okçusu Tab ile beceri panelini açar
    const EK_TUS = { tetris: ['Control'], 'zindan-okcusu': ['Tab'] };

    // Olayın geldiği oyun: çerçevede /games/<slug>/, sayfada açık modülün kimliği
    function oyunKimligi(e) {
        try {
            const m = /^\/games\/([^/]+)\//.exec((e.view || window).location.pathname);
            if (m) return m[1];
            const g = typeof GameEngine !== 'undefined' && GameEngine.getCurrentGame();
            return (g && g.id) || '';
        } catch (err) { return ''; }
    }

    function oyunTusu(e) {
        const ek = EK_TUS[oyunKimligi(e)] || [];
        if (e.altKey || e.metaKey || /^(Home|End|PageUp|PageDown|Insert|Delete|Clear)$/.test(e.key)) return false;   // sayı takımından (Num Lock kapalı) da
        if (ek.includes(e.key)) return !e.ctrlKey || e.key === 'Control';
        if (e.ctrlKey && !(ek.includes('Control') && /^(Arrow|Space)/.test(e.code))) return false;   // Ctrl basılıyken ok / boşluk
        return e.code ? OYUN_TUSU.test(e.code) : OYUN_TUSU_KEY.test(e.key || '');
    }

    // Ctrl + tekerlek sayfayı büyütür; Ctrl +/- kilitli olduğundan çocuk geri alamaz. Yalnız Ctrl basılıyken dinlenir
    // (sürekli dinleyici kaydırmayı yavaşlatır; dokunmatik yüzeyde iki parmakla büyütme açık kalır).
    const tekerlek = (e) => { if (e.ctrlKey && zorunlu() && tamEkranda()) e.preventDefault(); };
    function ctrlTekerlek(e) {
        if (e.key !== 'Control' || !e.view) return;
        const ayar = { capture: true, passive: false };
        if (e.type === 'keydown') e.view.addEventListener('wheel', tekerlek, ayar);
        else e.view.removeEventListener('wheel', tekerlek, ayar);
    }

    function etkilesim(e) {
        if (!zorunlu()) return;
        if (e.type === 'keydown' || e.type === 'keyup') {
            if (!e.isTrusted) return;      // hub'ın çerçeveye ilettiği ya da ekran düğmesinin ürettiği tuş: kullanıcı basışı değil
            ctrlTekerlek(e);
            const esc = e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape';
            const kilitli = tamEkranda() && !esc && !oyunTusu(e);
            if (kilitli) e.preventDefault();
            // Bırakma olayı oyuna ulaşır: basılı ok tuşu, araya Ctrl girince oyunda takılı kalmasın
            if (e.type === 'keyup') return;
            if (kilitli) { e.stopImmediatePropagation(); return; }
            if (esc) { escBasildi(); return; }
        }
        if ((e.type === 'pointerup' || e.type === 'mouseup') && (e.button === 3 || e.button === 4)) {
            e.preventDefault();            // farenin geri / ileri düğmesi
            return;
        }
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
        const esc = escIle;
        escIle = false;
        if (esc) { birak(); return; }
        // Sayfanın kendi kodu düşürdü: hemen geri. Açılır pencere (Google girişi) odaktaysa pencere kapanınca, sonraki dokunuşta.
        if (simdi() - sonKod < KOD_SURESI) { if (d.hasFocus()) gir(); return; }
        if (dokunmatik()) return;                                         // Esc tuşu yok: sonraki dokunuşta geri
        birak();   // tarayıcı çıkardı: Esc (tarayıcı işlediği için sayfa tuşu görmez)
    }

    // Tam ekranı düşürebilen çağrılar (sayfanın ve oyun çerçevesinin penceresinde) işaretlenir ki Esc ile karışmasın.
    // Yalnız zamanı yazar, davranışı değiştirmez. (Eskiden "tıklamadan 1 sn sonra düştüyse sayfa kodudur" sayılıyordu:
    // tıklayıp hemen Esc'ye basan tam ekrana geri dönüyordu.)
    function kodIzle(w) {
        const isle = (nesne, ad) => {
            try {
                const asil = nesne[ad];
                if (typeof asil !== 'function') return;
                nesne[ad] = function (...a) {
                    sonKod = simdi();
                    try { return asil.apply(this, a); } finally { sonKod = simdi(); }   // confirm / alert bekletir: dönüş anı
                };
            } catch (e) { /* değiştirilemiyor */ }
        };
        for (const ad of ['confirm', 'alert', 'prompt', 'open', 'print']) isle(w, ad);
        for (const ad of ['exitFullscreen', 'webkitExitFullscreen']) isle(w.Document.prototype, ad);
    }

    // Sağ tık / uzun basma / Menü tuşu menüsü. Yayılma durdurulmaz: sağ düğmeyi kullanan oyunun dinleyicisi de çalışır.
    function menuyuEngelle(e) { if (zorunlu()) e.preventDefault(); }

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

    function pencereyeBagla(w) {
        for (const t of OLAYLAR) w.addEventListener(t, etkilesim, true);
        w.addEventListener('contextmenu', menuyuEngelle, true);
        kodIzle(w);
    }

    // Oyun çerçeveleri (aynı köken iframe): içindeki tuş / tıklama da sayılır. Yükleme olayı kabarmaz; yakalama aşaması tutar.
    function cerceveBagla(f) {
        try {
            const w = f.contentWindow;
            if (!w || w.__bilnetTamEkran) return;
            w.__bilnetTamEkran = true;
            pencereyeBagla(w);
        } catch (e) { /* başka köken: bağlanamaz */ }
    }

    if (yasSayfasi && destek) {
        pencereyeBagla(window);
        d.addEventListener('fullscreenchange', degisti);
        d.addEventListener('webkitfullscreenchange', degisti);
        d.addEventListener('click', baglanti, true);
        d.addEventListener('auxclick', baglanti, true);
        d.addEventListener('load', (e) => { const t = e.target; if (t && t.tagName === 'IFRAME') cerceveBagla(t); }, true);
        // Kilitsiz tarayıcıda engellenemeyen kapatma / yenileme (Ctrl+W, Ctrl+R): tam ekrandayken "siteden ayrılsın mı" sorusu
        window.addEventListener('beforeunload', (e) => {
            if (!zorunlu() || !tamEkranda()) return;
            e.preventDefault();
            e.returnValue = '';
        });
    }

    return { zorunlu, tamEkranda };
})();
