/* Yerçekimi Yolculuğu — Unity WebGL başlatıcı + sayfa katmanı (satır içi script yok: CSP).
   Uçuş Unity'dedir (Build/, elle düzenlenmez). Burada: yön girişi, mola, gezegen kartı, seviye düğmeleri, kayıt ve ses ayarı.
   Oyunun ne yaptığı konsol satırlarından okunur ("[Yerçekimi] …", kural.js olayCoz); oyuna yalnız ok tuşu, M ve StartLevel gider. */
/* global createUnityInstance, YYKural, YYKopru */
"use strict";
(function () {
    const K = YYKural, $ = (id) => document.getElementById(id);
    const canvas = $("unity-canvas"), mesaj = $("yy-mesaj"), secim = $("yy-secim"), kart = $("yy-kart"), molaPerde = $("yy-mola");
    const build = "Build/yercekimi-yolculugu", YONETICI = "Oyun Yöneticisi";
    const KART_BEKLE = 600;        // kart açılırken gelen basışlar kartı kapatmasın
    const DPR = Math.min(window.devicePixelRatio || 1, 2);

    let oyun = null;               // Unity örneği
    const RESIM = "../../assets/images/oyun/yercekimi-yolculugu/";
    for (const [olay, gor] of [["error", "hidden"], ["load", ""]]) {   // inmeyen resim kırık çerçeve göstermesin, yeri boş kalsın
        document.addEventListener(olay, (e) => { if (e.target instanceof HTMLImageElement) e.target.style.visibility = gor; }, true);
    }
    const onden = {};              // resimler baştan iner: ad değişince eski gezegenin resmi görünüp durmasın
    K.GEZEGENLER.forEach((g) => { (onden[g.resim] = new Image()).src = RESIM + g.resim + ".webp"; });
    let kopru = null;              // eski derlemede gelen gezegeni okuyan köprü (kopru.js)
    let yapi = 1;                  // 2: çarpmada roket seker, ekran dönünce yerleri oyun kendisi uyarlar
    let durum = "yukleniyor";      // hazir · oyun · say · mola · kart · kazandi · bitti
    let durumT = 0, seviye = 1, gezegenSayi = 0, carpilan = null, oran = 0, boy = [0, 0], sayac = 0, kartSaat = 0;
    const gecilen = [];

    // ── Zaman: molada oyunun saati durur (yoksa dönüşte gezegen bir anda aşağı atlar) ──
    const saat = performance.now.bind(performance);
    let kayma = 0, donuk = null;
    const gun = Date.now.bind(Date), fark = gun() - saat();
    const oyunSaati = () => (donuk === null ? saat() - kayma : donuk);
    try { performance.now = oyunSaati; Date.now = () => Math.round(fark + oyunSaati()); } catch (e) { /* oyun yine çalışır, dönüşte küçük atlama olur */ }
    function zamanDur() { if (donuk === null) donuk = saat() - kayma; }
    function zamanSur() { if (donuk !== null) { kayma = saat() - donuk; donuk = null; } }
    let donuyor = true;
    function donguDur() { if (oyun && donuyor) { donuyor = false; oyun.Module.pauseMainLoop(); } }
    function donguSur() { if (oyun && !donuyor) { donuyor = true; oyun.Module.resumeMainLoop(); } }

    // ── Kayıt ve ses ──
    const oku = (a) => { try { return localStorage.getItem(a); } catch (e) { return null; } };
    let kayit = K.kayitOku(oku(K.KAYIT));
    function yaz() { try { localStorage.setItem(K.KAYIT, JSON.stringify(kayit)); } catch (e) { /* depolama kapalı */ } }
    function siteSessiz() {
        try { const p = JSON.parse(oku("oyun_bahcesi_progress") || "null"); return !!p && !!p.settings && p.settings.soundEnabled === false; } catch (e) { return false; }
    }
    let sonSite = siteSessiz(), sessiz = sonSite || kayit.sessiz, oyunSessiz = false;
    const baglamlar = [];
    let sesBekler = sessiz;        // sessiz açılışta oyun kapanana kadar tek ses çıkmasın
    const AsilSes = window.AudioContext || window.webkitAudioContext;
    if (AsilSes) {
        window.AudioContext = window.webkitAudioContext = class extends AsilSes {
            constructor(a) { super(a); baglamlar.push(this); if (sesBekler) super.suspend(); }
            resume() { return sesBekler ? Promise.resolve() : super.resume(); }      // Unity kendi kendine açamasın
        };
    }
    function sesBeklet(b) {
        sesBekler = b;
        baglamlar.forEach((x) => { const s = b ? x.suspend() : x.resume(); if (s && s.catch) s.catch(() => {}); });
    }
    // Safari sesi ve okumayı yalnız dokunuşun ya da tuşun İÇİNDE açtırır (Unity'nin kendi dinleyicisi aşağıda kesilir). Hangi olayın sayıldığı
    // sürüme göre değişir: hepsinde denenir, okuma için boş söz her olay türünde bir kez söylenir.
    const agiz = new Set();
    ["pointerdown", "pointerup", "mousedown", "touchstart", "touchend", "click", "keydown"].forEach((t) => window.addEventListener(t, () => {
        if (sesBekler || gonderiyor) return;
        sesBeklet(false);
        if (sessiz || agiz.has(t) || !okunur()) return;
        agiz.add(t);
        try { ses.speak(new SpeechSynthesisUtterance("")); } catch (e) { /* isteğe bağlı */ }
    }, true));
    function sesUygula() {
        if (oyun && oyunSessiz !== sessiz) { oyunSessiz = sessiz; tus("keydown", "m"); tus("keyup", "m"); }
        $("yy-ses").setAttribute("aria-label", sessiz ? "Sesi aç" : "Sesi kapat");
        $("yy-oku").querySelector("img").src = RESIM + (sessiz ? "ses-kapali" : "ses-acik") + ".webp";
        if (sessiz) sus();
    }
    function sesAyarla(kapali) { sessiz = kayit.sessiz = kapali; yaz(); sesUygula(); }
    window.addEventListener("storage", (e) => {              // sitenin ses düğmesi oyun açıkken değişti
        if (e.key !== "oyun_bahcesi_progress" || siteSessiz() === sonSite) return;
        sonSite = !sonSite;
        sessiz = sonSite || kayit.sessiz;
        sesUygula();
    });

    // ── Sesli okuma (tarayıcının Türkçe sesi) ──
    const ses = window.speechSynthesis;
    function turkce() { const v = ses ? ses.getVoices() : []; return v.find((x) => /^tr/i.test(x.lang)) || null; }
    const okunur = () => !!ses && typeof SpeechSynthesisUtterance === "function" && (!!turkce() || !ses.getVoices().length);   // yalnız yabancı ses varsa okumaz
    function sus() { if (ses) try { ses.cancel(); } catch (e) { /* isteğe bağlı */ } }
    function soyle(metin) {
        if (sessiz || !okunur()) return;
        sus();
        const s = new SpeechSynthesisUtterance(metin);
        s.lang = "tr-TR"; s.rate = 0.9; s.pitch = 1.1;
        if (turkce()) s.voice = turkce();
        try { ses.speak(s); } catch (e) { /* isteğe bağlı */ }
    }

    // ── Yön: oyuna yalnız "sol basılı / sağ basılı" gider ──
    const yon = K.Yon();
    let giden = 0, gonderiyor = false;
    const TUS = { "-1": ["ArrowLeft", "ArrowLeft", 37], 1: ["ArrowRight", "ArrowRight", 39], m: ["m", "KeyM", 77] };
    function tus(tur, t) {
        const e = new KeyboardEvent(tur, { key: TUS[t][0], code: TUS[t][1], keyCode: TUS[t][2], which: TUS[t][2], bubbles: true, cancelable: true });
        gonderiyor = true;
        canvas.dispatchEvent(e);
        gonderiyor = false;
    }
    function yolla() {
        const y = durum === "hazir" || durum === "oyun" ? yon.simdi(saat()) : 0;
        if (y === giden) return;
        if (giden) tus("keyup", giden);
        giden = y;
        if (y) tus("keydown", y);
        if (y && durum === "hazir") durumYap("oyun");
    }

    // ── Durum ──
    const gecti = (ms) => saat() - durumT > ms;
    function durumYap(d) {
        durum = d;
        durumT = saat();
        document.body.dataset.durum = d;
        document.body.dataset.seviye = seviye;
        kart.hidden = d !== "kart";
        molaPerde.hidden = d !== "mola";
        $("yy-say").hidden = d !== "say";
        $("yy-duraklat").hidden = d !== "oyun";
        $("yy-ses").hidden = d === "yukleniyor" || d === "kart" || d === "mola";
        $("yy-ozet").hidden = d !== "kazandi" && d !== "bitti";
        $("yy-gelen").hidden = d !== "oyun" || !gelenVar;
        (d === "mola" ? $("yy-mola-secim") : $("yy-kap")).appendChild(secim);
        secim.hidden = !(d === "hazir" || d === "mola" || d === "bitti");
        if (!secim.hidden) secimYaz();
        yerlestir();
        yolla();
    }

    function olay(o) {
        if (o.tur === "yapi") yapi = o.no;
        else if (o.tur === "hazir" && siliniyor) bekleyen = o;
        else if (o.tur === "hazir") { hazirla(o.seviye, o.sayi); if (!sahne) { sahne = true; acilis(); } }
        else if (o.tur === "gecti") { const g = K.gezegen(o.gezegen); if (g && gecilen.indexOf(g) < 0) gecilen.push(g); }
        else if (o.tur === "geldi") { soyle(o.gezegen + "!"); if (o.yan) gelenYaz(K.gezegen(o.gezegen), o.yan); }
        else if (o.tur === "carpma") carpti(o.gezegen);
        else if (o.tur === "kazandi") kazandi(o.seviye);
    }

    // ── Eski derleme: gelen gezegenin adı ve yanı; oyunun ters dönen oku o an gizlenir ──
    let gorulen = -1;              // en son bildirilen gezegenin sırası (0, 1, 2…)
    function gelenYaz(g, yan) {
        $("yy-gelen").className = yan < 0 ? "sol" : "sag";
        $("yy-gelen-resim").src = onden[g.resim].src;
        $("yy-gelen-ad").textContent = g.ad;
        gelenVar = true;
        $("yy-gelen").hidden = durum !== "oyun";
        yerlestir();
    }
    let gelenVar = false, sonGelen = "";
    function izle() {
        requestAnimationFrame(izle);
        if (durum !== "oyun") return;
        const gecen = kopru.gecen(), g = kopru.gezegen();
        if (gorulen >= 0 && gecen > gorulen && sonGelen) { olay({ tur: "gecti", gezegen: sonGelen }); sonGelen = ""; }
        if (g && gecen !== gorulen) { gorulen = gecen; sonGelen = K.GEZEGENLER[g.no].ad; olay({ tur: "geldi", gezegen: sonGelen, yan: g.yan }); }
        if (!g && gelenVar) { gelenVar = false; $("yy-gelen").hidden = true; }
        kopru.okGoster(!g || kopru.okDogru(g));
    }

    // Unity sahnesi açılış logosundan SONRA başlar ve her zaman 1. seviyeyi kurar: kaldığı seviye ondan önce istenirse ezilir
    let sahne = false;
    function acilis() {
        if (!sahne || !oyun) return;
        if (yapi < 2) try { kopru = YYKopru.kur(oyun.Module); } catch (e) { /* köprüsüz de oynanır */ }
        if (kopru) izle();
        if (kayit.son > 1) seviyeBaslat(kayit.son);
        sesUygula();
        if (sessiz) sesBeklet(true);
        setTimeout(() => sesBeklet(document.hidden || durum === "mola"), 300);     // sessiz açılışta oyun önce susturulur, sonra ses bağlamı açılır
    }

    function hazirla(n, sayi) {
        seviye = n;
        gezegenSayi = sayi;
        gecilen.length = 0;
        gorulen = -1;
        sonGelen = "";
        gelenVar = false;
        yon.hazir(saat());
        clearTimeout(sayac);
        sayac = setTimeout(yolla, K.TUTMA + 20);       // yön zaten basılıysa
        boy = [innerWidth, innerHeight];
        durumYap("hazir");
        $("yy-duyuru").textContent = "Seviye " + n + ". Uçmak için sağa ya da sola bas.";
    }

    // Eski derlemede çarpmanın ateşi ve dumanı yeni uçuşta da sürüyor: yeni bölüm kartın arkasında kurulur, oyunun saati birkaç karede
    // ileri sarılır, kalanlar görünmeden söner; sonra kart kalkar ("hazır" satırı o zamana kadar bekletilir)
    let siliniyor = 0, bekleyen = null;
    function dumaniSil() {
        siliniyor = 8;
        requestAnimationFrame(function kare() {
            kayma -= 340;                              // Unity bir karede en çok 1/3 sn işler, duman en çok 1,5 sn yaşar
            if (--siliniyor) { requestAnimationFrame(kare); return; }
            const o = bekleyen;
            bekleyen = null;
            if (o) olay(o);
        });
    }

    function seviyeBaslat(n) {
        if (!oyun || !sahne || siliniyor) return;
        if (durum === "kart" && yapi < 2) dumaniSil();
        clearTimeout(sayac);
        clearTimeout(kartSaat);
        sus();
        zamanSur();
        sesBeklet(false);
        kayit.son = Math.min(n, kayit.acik);
        yaz();
        oyun.SendMessage(YONETICI, "StartLevel", n - 1);
        donguSur();
        canvas.focus({ preventScroll: true });
    }

    function ucusaBasla() {                            // Enter, boşluk, yukarı ok: roket olduğu yerden kalkar
        const y = Math.random() < 0.5 ? -1 : 1;
        tus("keydown", y);
        tus("keyup", y);
        durumYap("oyun");
    }

    function carpti(ad) {
        clearTimeout(sayac);
        carpilan = K.gezegen(ad) || K.GEZEGENLER[2];
        yon.birakilsin();
        const ac = () => {
            donguDur();
            zamanDur();
            $("yy-kart-ad").textContent = carpilan.ad;
            $("yy-kart-resim").src = onden[carpilan.resim].src;
            kart.dataset.gezegen = carpilan.resim;
            $("yy-kart-bilgi").replaceChildren(...carpilan.bilgi.map((b) => { const l = document.createElement("li"); l.textContent = b; return l; }));
            $("yy-oku").hidden = !okunur();
            durumYap("kart");
            $("yy-tekrar").focus({ preventScroll: true });
            kartSaat = setTimeout(() => { sesBeklet(true); soyle(K.soz(carpilan)); }, 750);
        };
        if (yapi < 2) { ac(); return; }
        durumYap("carpti");                            // roket önce oyunda seker
        kartSaat = setTimeout(ac, 900);
    }

    function kazandi(n) {                              // geçildiği anda yazılır, kutlama beklenmez
        clearTimeout(sayac);
        kayit = K.kazandi(kayit, n);
        yaz();
        // Eski derleme geçen gezegeni söylemez: üst göstergedeki simgelerin adları gösterilir
        const bildirdi = gecilen.length > 0;
        $("yy-ozet").setAttribute("aria-label", bildirdi ? "Geçtiğin gezegenler" : "Gezegenler, Güneş'e yakından uzağa");
        $("yy-ozet").replaceChildren(...(bildirdi ? gecilen : K.siradakiler(gezegenSayi)).map((g) => {
            const l = document.createElement("li"), r = document.createElement("img"), a = document.createElement("span");
            r.src = onden[g.resim].src; r.alt = ""; a.textContent = g.ad;
            l.append(r, a);
            return l;
        }));
        durumYap(n >= K.SEVIYE ? "bitti" : "kazandi");
        $("yy-duyuru").textContent = n >= K.SEVIYE ? "Süpersin! Bütün seviyeleri geçtin." : "Harika! " + n + ". seviye bitti.";
    }

    function mola() {
        if (durum !== "oyun" && durum !== "say") return;
        clearTimeout(sayac);
        yon.birakilsin();
        durumYap("mola");
        zamanDur();
        donguDur();
        sesBeklet(true);
        sus();
        $("yy-devam").focus({ preventScroll: true });
    }
    function devam() {                                 // 3-2-1: son kare ekranda kalır, döngü sayım bitince döner; parmaklar bu arada yerini alır
        if (durum !== "mola") return;
        boy = [innerWidth, innerHeight];
        let n = 3;
        const say = () => {
            if (n) { $("yy-say").textContent = n--; sayac = setTimeout(say, 600); return; }
            zamanSur();
            donguSur();
            sesBeklet(false);
            durumYap("oyun");
        };
        durumYap("say");
        canvas.focus({ preventScroll: true });
        say();
    }

    function ileri() {
        if (durum === "hazir") ucusaBasla();
        else if (durum === "mola") devam();
        else if (durum === "kart") { if (gecti(KART_BEKLE)) seviyeBaslat(seviye); }
        else if (durum === "kazandi") { if (gecti(900)) seviyeBaslat(seviye + 1); }
        else if (durum === "bitti") { if (gecti(900)) seviyeBaslat(1); }
    }

    // ── Seviye düğmeleri ──
    for (let i = 1; i <= K.SEVIYE; i++) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = i;
        b.addEventListener("click", () => seviyeBaslat(i));
        secim.appendChild(b);
    }
    function secimYaz() {
        Array.from(secim.children).forEach((b, i) => {
            const kilitli = i + 1 > kayit.acik;
            b.disabled = kilitli;
            b.className = i + 1 === seviye && durum !== "bitti" ? "simdi" : i + 1 < kayit.acik || kayit.bitti ? "gecti" : "";
            b.setAttribute("aria-label", "Seviye " + (i + 1) + (kilitli ? ", kilitli" : ""));
        });
    }

    // ── Yerleşim: üstteki düğmeler oyunun göstergesine göre durur; ekran dönerse uçuş kendi oranında sürer ──
    function yerlestir() {
        const w = innerWidth, h = innerHeight;
        if (durum === "hazir" || durum === "yukleniyor" || yapi > 1) {
            oran = w / h;
            canvas.style.width = canvas.style.height = "100%";
        } else {
            const t = Math.abs(w / h - oran) > 0.015 ? K.sigdir(w, h, oran) : { w, h };
            canvas.style.width = t.w + "px";
            canvas.style.height = t.h + "px";
        }
        const k = canvas.getBoundingClientRect();
        if (!k.width) return;
        const s = K.hoparlor(k.width, k.height, yapi > 1 ? 1 : DPR), koy = (el, x, y) => { el.style.left = Math.min(k.left + x, w - 24) + "px"; el.style.top = Math.max(24, k.top + y) + "px"; };
        koy($("yy-ses"), s.x, s.y);
        koy($("yy-duraklat"), s.x, Math.max(s.alt + 32, Math.max(24, s.y) + 50));          // basık ekranda hoparlörle üst üste binmesin
        const dik = k.width < k.height * 1.1, gelen = $("yy-gelen"), yari = gelen.offsetWidth / 2;
        gelen.style.top = k.top + (dik ? s.alt + 8 : Math.max(6, s.y - 23)) + "px";
        gelen.style.left = Math.max(yari + 4, dik ? Math.min(k.left + k.width / 2, k.left + s.x - 30 - yari) : k.left + k.width / 2) + "px";   // dikte duraklat düğmesinin solunda biter
        const u = s.ui, serit = k.top >= 56, bitti = durum === "bitti", yan = bitti && !dik && !serit, liste = $("yy-ozet");
        // Seviye düğmeleri göstergenin altındadır. Oyun bitince gezegen listesine yer açar: dikte "baştan" düğmesinin altına (yön düğmeleri o an
        // yoktur), yatayda sol göstergenin altına geçer. Ekran döndüyse tuvalin üstü ve altı boştur: düğmeler üstte, liste altta durur.
        let y = k.top + s.alt + 8;
        if (yan) y = k.top + 112 * u + 8;
        else if (bitti && serit) y = k.top - 50;
        else if (bitti) y = k.top + Math.max(k.height * 0.71 + 110 * u - 22, k.height - 177 * u);
        secim.className = liste.className = yan ? "yan" : "";
        secim.style.top = durum === "mola" ? "" : y + "px";
        secim.style.left = yan ? k.left + 14 * u + "px" : "";
        // Liste: dikte göstergenin altında, yatayda iki göstergenin arasında (oyun bitince sağdakinin altında)
        const ust = serit ? k.bottom + 8 : k.top + (dik || yan ? s.alt + 3 : 6);
        const alt = serit ? h : k.top + k.height * 0.42 - (yan ? 0 : 45 * u);        // altında kutlama yazısı ya da istasyon var
        const gosterge = yapi > 1 ? Math.max(330, 36 + gezegenSayi * 34) : 330;
        liste.style.top = ust + "px";
        liste.style.right = yan ? w - k.right + 14 * u + "px" : "";
        listeSigdir(liste, dik || serit ? w - 8 : yan ? k.width / 2 - 212 * u - 6 : k.width - 2 * (gosterge + 24) * u, alt - ust);
    }
    /** Yere göre en büyük yazı ve resim (yazı en az 14 px); sonra satırlar dengelensin diye kutu daraltılır */
    function listeSigdir(l, en, boyu) {
        if (l.hidden) return;
        l.style.maxWidth = en + "px";
        for (const [yazi, resim] of [[24, 2], [21, 2], [19, 1.9], [17, 1.8], [16, 1.6], [15, 1.4], [14, 1.2]]) {
            l.style.fontSize = yazi + "px";
            l.style.setProperty("--resim", resim + "em");
            if (l.offsetHeight <= boyu * 0.8) break;
        }
        const yuk = l.offsetHeight;
        let g = Math.min(en, l.offsetWidth + 1);   // offsetWidth aşağı yuvarlar: 1 px pay olmazsa tek satıra sığan listenin son adı alta düşer
        do { g -= 8; l.style.maxWidth = g + "px"; } while (g > 80 && l.offsetHeight === yuk);
        l.style.maxWidth = g + 8 + "px";
    }
    window.addEventListener("resize", () => {
        yerlestir();
        if (Math.abs(innerWidth - boy[0]) > boy[0] * 0.03 || Math.abs(innerHeight - boy[1]) > boy[1] * 0.25) mola();   // adres çubuğunun açılıp kapanması mola değildir
    });

    // ── Giriş ──
    const bizim = (e) => e.target instanceof Element && !!e.target.closest("button, .yy-perde");
    function dokunusYon(e) { const k = canvas.getBoundingClientRect(); return K.yerYon(e.clientX, e.clientY - k.top, innerWidth, k.height); }
    window.addEventListener("pointerdown", (e) => {
        document.body.classList.remove("klavye");
        if (bizim(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
        canvas.focus({ preventScroll: true });
        if (durum === "kazandi" || durum === "bitti") { ileri(); return; }
        try { canvas.setPointerCapture(e.pointerId); } catch (h) { /* eski tarayıcı */ }
        yon.bas("p" + e.pointerId, dokunusYon(e), saat(), e.clientX);
        yolla();
    }, true);
    window.addEventListener("pointermove", (e) => { yon.tasi("p" + e.pointerId, dokunusYon(e), e.clientX); yolla(); }, true);
    ["pointerup", "pointercancel"].forEach((t) => window.addEventListener(t, (e) => { yon.birak("p" + e.pointerId); yolla(); }, true));
    // Oyun dokunuşu doğrudan görmez: tek parmak izliyor, kart ve mola düğmelerini de "yön" sayıyordu
    ["mousedown", "mouseup", "mousemove", "wheel", "touchstart", "touchmove", "touchend", "touchcancel"].forEach((t) => window.addEventListener(t, (e) => {
        e.stopImmediatePropagation();
        if (t === "touchstart" && e.cancelable && !bizim(e)) e.preventDefault();
    }, { capture: true, passive: false }));
    document.addEventListener("contextmenu", (e) => e.preventDefault());

    const YON_TUS = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 };
    const BASLAT = ["Enter", " ", "ArrowUp"];
    function tuslar(e) {
        if (!gonderiyor) document.body.classList.add("klavye");
        if (gonderiyor || !oyun || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.key, y = YON_TUS[t], kucuk = String(t).toLowerCase(), basla = BASLAT.indexOf(t) >= 0;
        if (!y && !basla && !/^[pmr1-6]$/.test(kucuk)) return;
        e.stopImmediatePropagation();
        if (basla && t !== "ArrowUp" && e.target instanceof Element && e.target.closest("button")) {          // düğmenin kendi basışı
            if (e.repeat) e.preventDefault();          // basılı unutulan tuş, odağın geçtiği düğmeye basmasın (kart okunmadan kapanıyordu)
            return;
        }
        e.preventDefault();
        if (e.type === "keyup") { if (y) { yon.birak(e.code); yolla(); } return; }
        if (e.type !== "keydown" || e.repeat) return;
        if (y) { yon.bas(e.code, y, saat()); yolla(); }
        else if (basla) ileri();
        else if (kucuk === "p") { if (durum === "mola") devam(); else mola(); }
        else if (kucuk === "m") sesAyarla(!sessiz);
        else if (kucuk === "r") seviyeBaslat(seviye);
        else seviyeBaslat(+kucuk);                     // 1-6: öğretmen kısayolu, kilide bakmaz
    }
    ["keydown", "keypress", "keyup"].forEach((t) => window.addEventListener(t, tuslar, true));

    $("yy-duraklat").addEventListener("click", mola);
    $("yy-devam").addEventListener("click", devam);
    $("yy-bastan").addEventListener("click", () => seviyeBaslat(seviye));
    $("yy-tekrar").addEventListener("click", ileri);
    $("yy-ses").addEventListener("click", () => { sesAyarla(!sessiz); canvas.focus({ preventScroll: true }); });
    $("yy-oku").addEventListener("click", () => { if (sessiz) sesAyarla(false); soyle(K.soz(carpilan)); });

    // Sekme gizlenince ya da odak sayfaya geçince (ev / tam ekran düğmesi) uçuş kendiliğinden durur
    // (Unity odağın değiştiğini görmez: kart düğmesine geçince de kendini donduruyordu)
    window.addEventListener("blur", (e) => {
        e.stopImmediatePropagation();
        if (e.target !== window) return;
        yon.bosalt();
        yolla();
        mola();
    }, true);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) { mola(); sus(); sesBeklet(true); }
        else if (durum !== "mola" && durum !== "kart" && durum !== "yukleniyor") sesBeklet(false);
    });

    // ── Oyunun satırları: Unity'nin Debug.Log'u createUnityInstance'a verilen print'ten geçmez, doğrudan console.log'a yazar ──
    const asilLog = console.log.bind(console);
    console.log = function (...a) {
        asilLog(...a);
        const o = K.olayCoz(a[0]);
        if (o) queueMicrotask(() => olay(o));          // Unity karesini bitirsin; resim ekrana çizilmeden önce çalışır
    };

    // ── Başlat ──
    if (typeof createUnityInstance !== "function") {
        mesaj.textContent = "Oyun yüklenemedi. Sayfayı yenileyip tekrar dene.";
        return;
    }
    // Unity uzun sesi (müziği) yalnız Chrome'da belleğe açar, öbür tarayıcılarda <audio> ile çalar; Safari onu dokunuşun dışında başlatmaz ve
    // Unity bir daha denemez. Her tarayıcıda belleğe açılsın (18 MB): müzik de öbür sesler gibi ilk dokunuşta başlar.
    if (!window.chrome) window.chrome = {};
    createUnityInstance(canvas, {
        dataUrl: build + ".data.unityweb",
        frameworkUrl: build + ".framework.js.unityweb",
        codeUrl: build + ".wasm.unityweb",
        streamingAssetsUrl: "StreamingAssets",
        companyName: "ChildsPlayLogic",
        productName: "Yerçekimi Yolculuğu",
        productVersion: "1.0",
        devicePixelRatio: DPR,                          // 3 kat ekranda gösterge küçülüyor, telefon boşuna yoruluyordu
        // Masaüstü tarayıcı uyarı şeridini gösterme; hataları konsola yaz.
        showBanner: function (msg, type) { if (type === "error") console.error(msg); else console.warn(msg); }
    }, function (o) {
        $("yy-dolu").style.width = Math.round(o * 100) + "%";
    }).then(function (u) {
        oyun = u;
        $("yy-yukleme").classList.add("gizli");
        canvas.focus({ preventScroll: true });
        acilis();
    }).catch(function (err) {
        console.error(err);
        mesaj.textContent = "Oyun bu tarayıcıda açılamadı (WebGL gerekli).";
    });
})();
