/* Kardan Adam Bahçesi — Unity WebGL başlatıcı (satır içi script yok: CSP).
   Özgün derlemenin index.html'indeki betikten uyarlandı; tam ekran düğmesi ve hata ayıklama paneli
   site çerçevesinde gereksiz olduğu için çıkarıldı (hub kendi tam ekranını sağlar). */
/* global createUnityInstance */
"use strict";
(function () {
    const canvas = document.getElementById("unity-canvas");
    const loader = document.getElementById("loader");
    const fill = document.getElementById("progress-fill");
    const ball = document.getElementById("progress-ball");
    const text = document.getElementById("progress-text");
    const errorBox = document.getElementById("error-box");
    const build = "Build/kardan-adam-bahcesi";

    function showError(message) {
        errorBox.hidden = false;
        const line = document.createElement("div");
        line.textContent = message;
        errorBox.appendChild(line);
    }

    window.addEventListener("unhandledrejection", function (e) {
        const reason = String(e.reason && (e.reason.message || e.reason.name || e.reason));
        console.error(reason);
    });

    const isTouchOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
    if (isTouchOnly) {
        document.body.classList.add("touch");
        // Uzun basma menüsü ve çift dokunma yakınlaştırması ekran düğmelerini bozar
        document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        document.addEventListener("dblclick", function (e) { e.preventDefault(); }, { passive: false });
    }

    // Klavye odağı hep oyunda kalsın (iframe içinde WASD için)
    canvas.addEventListener("mousedown", function () { canvas.focus(); });
    document.addEventListener("pointerdown", function () { canvas.focus(); });
    window.addEventListener("keydown", function (e) {
        if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.key) >= 0 && document.activeElement === canvas) {
            e.preventDefault();
        }
    });

    // ── Fare hiç kilitlenmez ──
    // Oyun fareyi tarayıcı kilidiyle (pointer lock) alıyordu: imleç kayboluyor, çocuk Esc'yi bilmeden ev düğmesine gidemiyordu
    // (sahip, 22 Ara 2026: "çocuklar bulamıyor"). Gerçek kilit artık istenmez; oyun kilitli sanır (Build içindeki KardanAdamLock,
    // document.pointerLockElement'e bakar), imleç görünür ve serbest kalır, bakışı biz veririz. Unity derlemesine dokunulmaz.
    let bakis = false;             // oyun etrafa bakma kipinde ("kilitli" sanıyor)
    Object.defineProperty(document, "pointerLockElement", {
        configurable: true,
        get: function () { return bakis ? canvas : null; }
    });
    function bakisAyarla(v) {
        if (bakis === v) return;
        bakis = v;
        document.dispatchEvent(new Event("pointerlockchange"));
    }
    canvas.requestPointerLock = function () { bakisAyarla(true); return Promise.resolve(); };
    document.exitPointerLock = function () { bakisAyarla(false); };
    window.addEventListener("keydown", function (e) {
        if (e.key === "Escape") bakisAyarla(false);     // duraklatır: "Devam etmek için tıkla!"
    });

    // Bakış, imlecin yerinden. Birim: oyunun fare pikseli (tam tur ~3000); ekran yüksekliği her boyda 720 birim sayılır.
    //   Dikey: imleç neredeyse bakış orada (altta yer = kar topu, üstte ufuk). Boş gökyüzüne bakılmaz, imleç dışarı çıkıp
    //   girince kaymaz. Yatay: imleç hareketi kadar döner, sağ / sol kenarda dönmeye devam eder.
    const YUKSEKLIK = 720;
    const EGIM_ALT = 400;          // oyunun başlangıç eğiminden en aşağı bakışa (ölçüldü; oyun daha fazlasına izin vermez)
    const KENAR = 0.12;            // genişliğin bu kadarı kenar şeridi
    const KENAR_HIZ = 700;         // en dış noktada birim / sn (~85 derece)
    let imlec = null;              // çerçeve içindeki son yer; dışarıdayken null
    let donus = 0;                 // oyuna verilmemiş yatay dönüş
    let egim = 0;                  // oyuna şimdiye dek verilen eğim (0: oyunun başlangıcı)
    let hedefEgim = 0;

    window.addEventListener("mousemove", function (e) {
        const k = canvas.getBoundingClientRect();
        if (!k.width || !k.height) return;
        const yeni = { x: (e.clientX - k.left) / k.width, y: Math.min(1, Math.max(0, (e.clientY - k.top) / k.height)) };
        if (bakis) {
            if (imlec) donus += (yeni.x - imlec.x) * k.width * YUKSEKLIK / k.height;
            hedefEgim = EGIM_ALT - (1 - yeni.y) * YUKSEKLIK;
            // Oyun hareketi bir de kendisi eklemesin
            Object.defineProperty(e, "movementX", { value: 0 });
            Object.defineProperty(e, "movementY", { value: 0 });
        }
        imlec = yeni;
    }, true);
    document.documentElement.addEventListener("mouseleave", function () { imlec = null; });

    function kenarHizi() {
        if (!imlec || (imlec.x > 0.8 && imlec.y < 0.3)) return 0;      // sağ üst: oyunun Kamera / Ses düğmeleri
        if (imlec.x < KENAR) return -KENAR_HIZ * (1 - Math.max(0, imlec.x) / KENAR);
        if (imlec.x > 1 - KENAR) return KENAR_HIZ * (1 - Math.max(0, 1 - imlec.x) / KENAR);
        return 0;
    }
    let onceki = 0;
    function bak(t) {
        requestAnimationFrame(bak);
        const sn = Math.min(100, t - onceki) / 1000;
        onceki = t;
        const kilit = window.KardanAdamLock;           // { locked, dx, dy }: oyun her karede okuyup sıfırlar
        if (kilit && !kilit.want) egim = hedefEgim = 0;   // menü / süsleme: oyun yeni turda bakışı başa alır
        if (!bakis || !kilit || !kilit.locked) { donus = 0; return; }
        donus += kenarHizi() * sn;
        const x = Math.trunc(donus);
        donus -= x;
        kilit.dx += x;
        const fark = hedefEgim - egim;
        const y = Math.abs(fark) < 1 ? 0 : Math.sign(fark) * Math.ceil(Math.abs(fark) * Math.min(1, sn * 14));
        egim += y;
        // En altta fazladan it: oyunun sınırına dayanır, sayılan eğim gerçeğiyle eşitlenir (oyun bakışı kendisi değiştirmişse)
        kilit.dy += egim >= EGIM_ALT - 2 ? y + 20 : y;
    }

    if (typeof createUnityInstance !== "function") {
        showError("Oyun dosyaları yüklenemedi. Sayfayı yenileyip tekrar dene.");
        return;
    }

    createUnityInstance(canvas, {
        dataUrl: build + ".data.unityweb",
        frameworkUrl: build + ".framework.js.unityweb",
        codeUrl: build + ".wasm.unityweb",
        streamingAssetsUrl: "StreamingAssets",
        companyName: "DefaultCompany",
        productName: "Kardan Adam Bahçesi",
        productVersion: "0.1.0",
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, isTouchOnly ? 1.25 : 1.5),
        showBanner: function (msg, type) { if (type === "error") showError(msg); else console.warn(msg); }
    }, function (oran) {
        const pct = Math.round(oran * 100);
        fill.style.width = pct + "%";
        ball.style.left = "calc(" + pct + "% - 14px)";
        text.textContent = (pct < 100 ? "Kar yağıyor... %" : "Kardan adamlar hazırlanıyor... %") + pct;
    }).then(function (instance) {
        window.unityInstance = instance;
        if (!isTouchOnly) requestAnimationFrame(bak);
        loader.classList.add("done");
        setTimeout(function () { loader.remove(); }, 700);
        canvas.focus();
    }).catch(function (err) {
        console.error(err);
        showError("Oyun bu tarayıcıda açılamadı (WebGL gerekli).");
    });
})();
