/* Kardan Adam Bahçesi — Unity WebGL başlatıcı (satır içi script yok: CSP).
   Özgün derlemenin index.html'indeki betikten uyarlandı; tam ekran düğmesi ve hata ayıklama paneli
   site çerçevesinde gereksiz olduğu için çıkarıldı (hub kendi tam ekranını sağlar). */
/* global createUnityInstance, KardanAdamYazilar */
"use strict";
(function () {
    const canvas = document.getElementById("unity-canvas");
    const loader = document.getElementById("loader");
    const fill = document.getElementById("progress-fill");
    const ball = document.getElementById("progress-ball");
    const text = document.getElementById("progress-text");
    const errorBox = document.getElementById("error-box");
    const ipucu = document.getElementById("ipucu");
    const yaklas = document.getElementById("yaklas");
    const nasil = document.getElementById("nasil");
    const soru = document.getElementById("temizle-sor");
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

    // Oyun dokunmatiği yalnız tarayıcı kimliğindeki "Mobile / Android / iPad" sözünden tanır (loader.js: SystemInfo.mobile).
    // iPad'in Safari'si kendini "Macintosh" diye tanıtır: çubuk ve düğmeler gelmiyor, çocuk hiç yürüyemiyordu.
    // Asıl işaretçi parmaksa oyuna "Mobile" deriz. Klavyesi takılı iPad de iPad'dir: Mac'in dokunmatik ekranı yoktur.
    const MOBIL = /Mobile|Android|iP(ad|hone)/;
    const dokunmatik = MOBIL.test(navigator.appVersion) || matchMedia("(pointer: coarse)").matches ||
        (/Macintosh/.test(navigator.appVersion) && navigator.maxTouchPoints > 1);
    function mobilKimlikle(is) {
        if (!dokunmatik || MOBIL.test(navigator.appVersion)) return is();
        Object.defineProperty(navigator, "appVersion", { configurable: true, value: navigator.appVersion + " Mobile" });
        try { return is(); } finally { delete navigator.appVersion; }
    }
    if (dokunmatik) {
        document.body.classList.add("touch");
        // Uzun basma menüsü ve çift dokunma yakınlaştırması ekran düğmelerini bozar
        document.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        document.addEventListener("dblclick", function (e) { e.preventDefault(); }, { passive: false });
    }

    // Klavye odağı hep oyunda kalsın (iframe içinde WASD için)
    canvas.addEventListener("mousedown", function () { canvas.focus(); });
    document.addEventListener("pointerdown", function (e) { if (!soru.contains(e.target)) canvas.focus(); });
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
        if (sanal) return;
        if (basiliyor) {
            e.stopImmediatePropagation();
            return;
        }
        const k = canvas.getBoundingClientRect();
        if (!k.width || !k.height) return;
        const yeni = { x: (e.clientX - k.left) / k.width, y: Math.min(1, Math.max(0, (e.clientY - k.top) / k.height)) };
        ustundeki = bakis ? dugmeBul(e.clientX, e.clientY) : null;
        if (bakis) {
            if (imlec) donus += (yeni.x - imlec.x) * k.width * YUKSEKLIK / k.height;
            hedefEgim = EGIM_ALT - (1 - yeni.y) * YUKSEKLIK;
            // Oyun hareketi bir de kendisi eklemesin
            Object.defineProperty(e, "movementX", { value: 0 });
            Object.defineProperty(e, "movementY", { value: 0 });
        }
        imlec = yeni;
        if (oynuyor() && !hazirDugme) ortayaAl(e, k);
    }, true);
    document.documentElement.addEventListener("mouseleave", function () { imlec = ustundeki = null; });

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
        if (nisan) return;                                // bakışı nişan yardımı çeviriyor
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

    // ── Oyunun kendi düğmeleri ──
    // Oyunun arayüzü bizde değil, yalnız resmi var: düğmelerin yeri ekrandan ölçüldü (1920x1080'lik tasarım birimi; oyun
    // arayüzünü √(en × boy) ile ölçekler, üç boyda aynı çıktı). sag / orta / ust / alt: o dayanağa uzaklık.
    const OYNA = { orta: -223, en: 446, alt: 77, boy: 144 };
    const KAMERA = { sag: 30, en: 280, ust: 138, boy: 64 };
    const SES = { sag: 30, en: 280, ust: 218, boy: 64 };
    const TEMIZLE = { sag: 26, en: 250, alt: 173, boy: 75 };
    const MENU_OKLARI = [{ orta: -807, en: 94, alt: 102, boy: 80 }, { orta: -408, en: 94, alt: 102, boy: 80 }];
    const EKRAN_DUGMELERI = [
        { sag: 86, en: 127, alt: 368, boy: 127, yuvarlak: true },       // KAMERA
        { sag: 271, en: 119, alt: 301, boy: 119, yuvarlak: true },      // ZIPLA
        { sag: 77, en: 227, alt: 87, boy: 227, yuvarlak: true },        // KAR TOPU
        { sag: 340, en: 162, alt: 69, boy: 162, yuvarlak: true }        // AL / KOY
    ];
    function birim(k) { return Math.sqrt(k.width * k.height) / 1440; }
    function yer(d) {
        const k = canvas.getBoundingClientRect(), b = birim(k);
        return {
            x: d.sag !== undefined ? k.right - (d.sag + d.en) * b : k.left + k.width / 2 + d.orta * b,
            y: d.ust !== undefined ? k.top + d.ust * b : k.bottom - (d.alt + d.boy) * b,
            en: d.en * b, boy: d.boy * b
        };
    }
    // Noktanın düğmeye uzaklığı ve düğmenin içindeki en yakın yer (px)
    function yakinlik(d, x, y) {
        const r = yer(d), ic = 2;
        let ix, iy;
        if (d.yuvarlak) {
            const mx = r.x + r.en / 2, my = r.y + r.boy / 2, u = Math.hypot(x - mx, y - my), yc = r.en / 2 - ic;
            if (u <= r.en / 2) return { uzak: 0 };
            ix = mx + (x - mx) * yc / u;
            iy = my + (y - my) * yc / u;
        } else {
            if (x >= r.x && x <= r.x + r.en && y >= r.y && y <= r.y + r.boy) return { uzak: 0 };
            ix = Math.min(r.x + r.en - ic, Math.max(r.x + ic, x));
            iy = Math.min(r.y + r.boy - ic, Math.max(r.y + ic, y));
        }
        return { uzak: Math.max(Math.abs(x - ix), Math.abs(y - iy)) - ic, dx: ix - x, dy: iy - y, kenar: Math.min(r.en, r.boy) };
    }
    function icinde(d, x, y) { return yakinlik(d, x, y).uzak === 0; }

    // Oyunun düğmesine bizim yerimize basan parmak ya da fare. Bakarken fareyi oyun "kar topu" sayar, dokunuşu yalnız
    // "düğme"; süslerken bilgisayarda dokunuş işlemez, fare işler (ikisi de gerçek oyunda denendi).
    let sanal = false;             // şu an gönderilen olay bizim
    let basiliyor = false;         // bizim tıkımız sürüyor: gerçek fare araya girip onu bozmasın
    function fareOlay(tip, x, y) {
        sanal = true;
        canvas.dispatchEvent(new MouseEvent(tip, { bubbles: true, cancelable: true, view: window, button: 0, buttons: tip === "mousedown" ? 1 : 0, clientX: x, clientY: y }));
        sanal = false;
    }
    function dokunus(tip, degisen, ekranda) {
        const e = new Event(tip, { bubbles: true, cancelable: true });
        [["touches", ekranda], ["targetTouches", ekranda], ["changedTouches", degisen]].forEach(function (a) {
            Object.defineProperty(e, a[0], { value: a[1] });
        });
        sanal = true;
        canvas.dispatchEvent(e);
        sanal = false;
    }
    function parmakKopya(no, x, y) {
        return { identifier: no, target: canvas, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y };
    }
    function kareSonra(n, is) { requestAnimationFrame(function () { if (n > 1) kareSonra(n - 1, is); else is(); }); }
    function dugmeyeBas(d) {
        const r = yer(d), x = r.x + r.en / 2, y = r.y + r.boy / 2;
        if (!dokunmatik && !bakis) {
            basiliyor = true;
            fareOlay("mousemove", x, y);
            kareSonra(3, function () { fareOlay("mousedown", x, y); });
            kareSonra(6, function () {
                fareOlay("mouseup", x, y);
                kareSonra(2, function () { basiliyor = false; });
            });
            return;
        }
        const p = parmakKopya(9001, x, y);
        dokunus("touchstart", [p], [p]);
        kareSonra(3, function () { dokunus("touchend", [p], []); });
    }
    // Menüde Enter "OYNA!"ya basar
    window.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" || e.repeat || !menude || basiliyor) return;
        menude = false;                                   // düğme hâlâ duruyorsa birazdan yeniden okunur (asamaOku)
        dugmeyeBas(OYNA);
    });

    // ── Oyunun ekranını okumak ──
    // Oyun hangi aşamada olduğunu söylemez; ama arayüzünün renkleri sabittir ve sahnenin ışığından etkilenmez. Birkaç piksel,
    // oyun kareyi çizdikten hemen sonra (aynı animasyon karesinde) okunur.
    const TURUNCU = [211, 115, 42], KIRMIZI = [196, 61, 77];        // üstteki sıradaki adım, "Temizle" düğmesi
    const SARI = [255, 209, 50], BEYAZ = [255, 255, 255];           // ortadaki nokta: yere bakıyor, boş
    const TOP_VAR = [[64, 199, 102], [255, 140, 38]];               // ortadaki nokta: top alınır / konur, küçültülüp konur
    // yazilar.js'in iki nişan yazısı: lacivert "Yere bırak", mor "Bir topun üstüne bak" (elinde top var ama tıkın işi yok)
    const YAZI = [11, 31, 79], MOR = [75, 20, 112];
    let gl = null;
    let asama = 0;                 // 1 kar topu yap, 2 üst üste koy, 3 süsle; 0 menü, kutlama ya da okunamadı
    let menude = false;            // "OYNA!" düğmesi ekranda
    let susleme = false;           // "Temizle" düğmesi ekranda
    function benzer(p, i, renk) {
        return Math.abs(p[i] - renk[0]) + Math.abs(p[i + 1] - renk[1]) + Math.abs(p[i + 2] - renk[2]) < 36;
    }
    function pikseller(x, y, en, boy) {
        const k = canvas.getBoundingClientRect(), o = canvas.width / k.width;
        const w = Math.max(1, Math.round(en * o)), h = Math.max(1, Math.round(boy * o)), p = new Uint8Array(w * h * 4);
        const cerceve = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), tampon = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.readPixels(Math.round((x - k.left) * o), Math.round((k.bottom - y) * o) - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cerceve);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, tampon);
        return p;
    }
    let bosOkuma = 0;
    function asamaOku() {
        const k = canvas.getBoundingClientRect(), b = birim(k), t = yer(TEMIZLE);
        let yeni = 0;
        [-390, 0, 390].forEach(function (orta, i) {
            const p = pikseller(k.left + k.width / 2 + (orta - 100) * b, k.top + 90 * b, 1, 1);
            if (benzer(p, 0, TURUNCU)) yeni = i + 1;
        });
        susleme = benzer(pikseller(t.x + t.en * 0.1, t.y + t.boy * 0.6, 1, 1), 0, KIRMIZI);
        // Adımlar değişirken düğmeler zıplar, bir iki okuma boş çıkar: ipucu göz kırpmasın
        bosOkuma = yeni ? 0 : bosOkuma + 1;
        if (yeni || bosOkuma > 3) asama = yeni;
        menude = !yeni && [-190, 190].every(function (orta) {
            return benzer(pikseller(k.left + k.width / 2 + orta * b, k.bottom - 110 * b, 1, 1), 0, TURUNCU);
        });
        nasilYaz();
        ipucuYaz();
    }
    // Tıklayınca oyun bir şey yapacak mı (top alacak, koyacak, bırakacak), yoksa tık boşa mı gidecek?
    function oyunaGidecek() {
        if (nokta([SARI])) return false;                    // yere bakıyor: kar topu başlatmak yerine düğmeye basılır
        return !nokta([BEYAZ]) || yaziVar(YAZI);            // yeşil / turuncu: top alınır ya da konur
    }
    function nokta(renkler) {
        const k = canvas.getBoundingClientRect(), p = pikseller(k.left + k.width / 2, k.top + k.height / 2, 1, 1);
        return renkler.some(function (r) { return benzer(p, 0, r); });
    }
    function yaziVar(renk) {                                // noktanın altındaki yazı bu renkte mi
        const k = canvas.getBoundingClientRect(), b = birim(k);
        const p = pikseller(k.left + k.width / 2, k.top + k.height / 2 + 48 * b, 130 * b, 24 * b);
        let n = 0;
        for (let i = 0; i < p.length; i += 4) if (benzer(p, i, renk)) n++;
        return n > 6;
    }
    // Okumak ekran kartını bekletir: saniyede dört kez, bir de imleç bakarken bir düğmenin üstündeyse her karede.
    let sonOkuma = 0;
    function gor(t) {
        const zamani = t - sonOkuma >= 250;
        if (zamani || nisan || (bakis && ustundeki)) {
            const k = canvas.getBoundingClientRect();
            if (!k.width || !pikseller(k.left + k.width / 2, k.top + k.height / 2, 1, 1)[3]) {
                // Saydam piksel: oyun bu karede henüz çizmemiş, bizden sonra çiziyor. Sıranın sonuna geç.
                setTimeout(function () { requestAnimationFrame(gor); }, 0);
                return;
            }
        }
        if (zamani) {
            sonOkuma = t;
            asamaOku();
        }
        dugmeHazirla(t);
        if (nisan) nisanla();
        requestAnimationFrame(gor);
    }

    // ── Bakarken tıklamak ses düğmesine basmasın ──
    // İmleç serbest olduğu için sağ yukarı bakan çocuğun tıkı hem topa hem "Ses" düğmesine gidiyordu. Bakarken oyun imleci hep
    // ortada sanır, tık yalnız oyuna gider. (Menüde değil: oyun bakış kipine daha "OYNA!"ya basılırken geçer, düğme
    // parmağın üstünde kalkmasını bekler.) Düğmeye basmak isteyen: imleç düğmede durur, çocuk yürümüyordur ve tıkın oyunda
    // yapacağı bir şey yoktur. O zaman imleç el olur ve tık yalnız düğmeye gider.
    let ustundeki = null;          // imlecin altındaki oyun düğmesi
    let hazirDugme = null;
    let dugmeZamani = 0;
    let yutulan = false;
    let ortali = false;            // basılı tuş oyuna ortada diye bildirildi
    function oynuyor() { return bakis && (asama === 1 || asama === 2); }
    const yuruyen = new Set();
    window.addEventListener("keydown", function (e) { if (/^(Key[WASD]|Arrow.*)$/.test(e.code)) yuruyen.add(e.code); }, true);
    window.addEventListener("keyup", function (e) { yuruyen.delete(e.code); }, true);
    window.addEventListener("blur", function () { yuruyen.clear(); });
    function dugmeBul(x, y) { return [KAMERA, SES].find(function (d) { return icinde(d, x, y); }) || null; }
    function dugmeHazirla(t) {
        if (!bakis || !ustundeki || nisan || yuruyen.size || oyunaGidecek()) dugmeZamani = t;
        hazirDugme = t - dugmeZamani > 200 ? ustundeki : null;
        const el = hazirDugme ? "pointer" : "";
        if (canvas.style.cursor !== el) canvas.style.cursor = el;
    }
    function ortayaAl(e, k) {
        Object.defineProperty(e, "clientX", { value: k.left + k.width / 2 });
        Object.defineProperty(e, "clientY", { value: k.top + k.height / 2 });
    }

    // ── Nişan yardımı ──
    // Oyun topu yalnız ekranın ortasındaki noktayla alıp koyar; imleç serbest olduğu için çocuk imleçle topu gösterip tıklıyor,
    // top alınmıyor, yerde yeni top başlıyordu. Kurma aşamasında tıklanınca bakış, imlecin gösterdiği topu noktaya getirecek
    // kadar döner; nokta topu bulunca tık orada verilir. Bulamazsa çevresine bakılır, sonra bakış geri döner.
    const GECIKME = 2;             // bakış oyuna verildikten kaç kare sonra nokta yenilenir (ölçüldü)
    let nisan = null;              // { yol, i, x, y, aday, kare, basili }
    // İmlecin altındaki topu noktaya getiren dönüş [yatay, dikey], bakış biriminde. "Uzak" bakışta kamera çocuğun arkasında,
    // onu ortalamadan döner; ölçüler (kameranın çocuğa uzaklığı 1 sayılır) oyunun ekran resimlerinden çıkarıldı.
    const DERECE = 0.12;           // bir birim bakış
    const UFUK = -146;             // bakış ufka dümdüzken egim
    const GOZ = 0.333, SAG = 0.128, TOP = 0.1;      // kameranın döndüğü yerin yüksekliği, sağa kayması; topun ortası
    function nisanDonusu(dx, dy, boy) {
        const der = Math.PI / 180, a = (egim - UFUK) * DERECE * der, c = Math.cos(a), s = Math.sin(a);
        const f = boy * 0.866, ileri = f * c - dy * s, asagi = f * s + dy * c;       // düşey görüş açısı 60 derece
        const birimle = function (yatay, dikey) { return [yatay / der / DERECE, dikey / der / DERECE]; };
        const yakin = birimle(Math.atan2(dx, ileri), Math.atan2(dy, f));
        const t = (GOZ + s - TOP) / asagi, x = SAG + dx * t, z = ileri * t - c, r = Math.hypot(x, z);
        if (asagi <= 0 || r > 4) return { uzak: yakin, yakin: yakin, adim: 9 };     // ufkun üstü: yalnız yön belli
        const on = Math.max(0.12, Math.sqrt(Math.max(0, r * r - SAG * SAG)));
        return { uzak: birimle(Math.atan2(x, z) - Math.asin(Math.min(1, SAG / r)), Math.atan2(GOZ - TOP, on) - a), yakin: yakin, adim: r };
    }
    function nisanAra(e) {
        const k = canvas.getBoundingClientRect(), yol = [];
        const d = nisanDonusu(e.clientX - k.left - k.width / 2, e.clientY - k.top - k.height / 2, k.height);
        const git = function (p, n) { for (let i = 1; i <= n; i++) yol.push([p[0] * i / n, p[1] * i / n]); };
        const cevre = function (p, yaricap, n) {
            for (let i = 0; i < n; i++) yol.push([p[0] + yaricap * Math.cos(i * 2 * Math.PI / n), p[1] + yaricap * Math.sin(i * 2 * Math.PI / n)]);
        };
        git(d.uzak, Math.max(2, Math.min(9, Math.ceil(Math.hypot(d.uzak[0], d.uzak[1]) / 60))));
        cevre(d.uzak, 30, 6);
        cevre(d.uzak, 64, 8);
        yol.push(d.yakin);                                // "Yakın" bakışta kamera olduğu yerde döner
        cevre(d.yakin, 36, 6);
        yol.push([d.yakin[0] / 2, d.yakin[1] / 2]);
        nisan = { yol: yol, i: 0, x: 0, y: 0, aday: null, kare: 0, basili: true, tik: [e.clientX, e.clientY], adim: d.adim, bos: false };
        yaklas.hidden = true;
    }
    // Bakışı aramanın başladığı yere göre (x, y) kadar çevirir
    function nisanCevir(yer) {
        const kilit = window.KardanAdamLock, x = Math.round(yer[0]), bas = egim - nisan.y;
        const y = Math.round(Math.max(EGIM_ALT - YUKSEKLIK, Math.min(EGIM_ALT, bas + yer[1])) - bas);
        kilit.dx += x - nisan.x;
        kilit.dy += y - nisan.y;
        egim += y - nisan.y;
        nisan.x = x;
        nisan.y = y;
    }
    function tikla(tip) {
        const k = canvas.getBoundingClientRect();
        fareOlay(tip, k.left + k.width / 2, k.top + k.height / 2);
    }
    function nisanBitir(birak) {
        nisan = null;
        yaklas.hidden = true;
        tikla("mousedown");
        if (birak) kareSonra(3, function () { tikla("mouseup"); });
    }
    // Oyun topu ancak bir adım öteden alır; daha uzaktaki topa tıklayan çocuk hiçbir şey olmadığını görüyordu. Uzaklık belliyse
    // söz hemen çıkar, arama yine sürer (yavaş bilgisayarda saniyeler alıyor): top bulunursa söz kalkar.
    const ERIM = 1.1;              // gerçek oyunda 0,63'teki top alındı, 1,5'teki alınmadı (kameranın çocuğa uzaklığı 1)
    let yaklasSaat = 0;
    function yaklasSoyle(tik) {
        const k = canvas.getBoundingClientRect();
        yaklas.textContent = "Topa biraz yaklaş, sonra tıkla!";
        yaklas.hidden = false;
        const pay = yaklas.offsetWidth / 2 + 8;
        yaklas.style.left = Math.min(k.right - pay, Math.max(k.left + pay, tik[0])) + "px";
        yaklas.style.top = Math.max(k.top + yaklas.offsetHeight + 30, tik[1]) + "px";
        clearTimeout(yaklasSaat);
        yaklasSaat = setTimeout(function () { yaklas.hidden = true; }, 3000);
    }
    // Her karede bir adım; okunan nokta GECIKME kare önceki bakışındır
    function nisanla() {
        const s = nisan, yesil = nokta(TOP_VAR);
        if (!bakis) { nisan = null; return; }
        if (s.i === 0 && !s.aday) s.bos = !oyunaGidecek() && !yaziVar(MOR);     // elinde top yok
        if (s.bos && !s.basili && s.adim > ERIM) {
            s.adim = 0;
            yaklasSoyle(s.tik);
        }
        if (s.aday) {                                     // nokta topu bir an gördü: oraya dön ve yerleşmesini bekle
            if (yesil && s.kare > 0) return nisanBitir(true);
            if (++s.kare <= GECIKME) return;
            s.kare = 0;
            if (s.aday.length) return nisanCevir(s.aday.shift());
            if (s.basili) nisanBitir(false);              // basılı tutuyor: yeni kar topu
            else if (oyunaGidecek()) nisanBitir(true);    // eldeki topu yere bırakır
            else {                                        // kısa tık: minik bir top daha çıkmasın, top uzaksa çocuk bilsin
                nisan = null;
                yaklasSoyle(s.tik);
            }
            return;
        }
        if (s.i === 0 && yesil) return nisanBitir(true);
        if (s.i >= GECIKME && yesil) {
            const n = s.i - GECIKME;
            s.aday = [s.yol[n - 1], s.yol[n + 1], [0, 0]].filter(Boolean);
            return nisanCevir(s.yol[n]);
        }
        if (s.i < s.yol.length) nisanCevir(s.yol[s.i]);
        else if (s.i === s.yol.length + GECIKME - 1) {    // top yok: geri dön
            s.aday = [];
            nisanCevir([0, 0]);
        }
        s.i++;
    }
    function fareTik(e) {
        if (sanal) return;
        const basma = e.type === "mousedown";
        if (basma && e.target !== canvas) return;
        if (basiliyor) {
            e.stopImmediatePropagation();
            return;
        }
        if (basma) ortali = oynuyor();
        if (nisan && !basma) {                            // arama sürerken bıraktı
            nisan.basili = false;
            e.stopImmediatePropagation();
            return;
        }
        if (basma && e.button === 0) {
            if (nisan) {
                e.stopImmediatePropagation();
                return;
            }
            if (oynuyor() && !hazirDugme && asama === 2 && !yuruyen.size) {
                e.stopImmediatePropagation();
                nisanAra(e);
                return;
            }
            if (bakis && hazirDugme) {
                yutulan = true;
                dugmeyeBas(hazirDugme);
            } else if (!bakis && susleme && icinde(TEMIZLE, e.clientX, e.clientY)) {
                yutulan = true;
                e.preventDefault();                       // odak tuvale kaçmasın, sorunun düğmesinde kalsın
                temizleSor();
            }
        }
        if (yutulan) {
            e.stopImmediatePropagation();
            yutulan = basma;
        } else if (ortali) {
            ortayaAl(e, canvas.getBoundingClientRect());
        }
    }
    window.addEventListener("mousedown", fareTik, true);
    window.addEventListener("mouseup", fareTik, true);

    // ── Dokunmatikte küçük düğmeler ──
    // Telefonda Ses ve Kamera 23 px, karakter okları 29 px yüksek. Görünüşleri değişmez; 44 px'ten küçük düğmenin yakınına
    // değen parmak düğmenin içine sayılır. İki düğmenin arasındaki parmak yakın olana gider.
    const EN_AZ = 44;
    const kayan = new Map();       // parmak no → { dx, dy, sor }
    function kaydir(x, y) {
        if (susleme && yakinlik(TEMIZLE, x, y).uzak < 4) {
            const k = canvas.getBoundingClientRect(), b = birim(k);         // parmak süs panelinin boş köşesine sayılır
            return { dx: k.left + 70 * b - x, dy: k.bottom - 26 * b - y, sor: true };
        }
        const aday = (asama === 0 ? MENU_OKLARI : [KAMERA, SES]).concat(asama === 1 || asama === 2 ? EKRAN_DUGMELERI : [])
            .map(function (d) { return yakinlik(d, x, y); })
            .sort(function (a, c) { return a.uzak - c.uzak; })[0];
        return aday.uzak > 0 && aday.uzak <= EN_AZ - aday.kenar ? aday : null;
    }
    function parmak(e) {
        if (sanal || e.target !== canvas) return;
        const bitti = e.type === "touchend" || e.type === "touchcancel";
        if (e.type === "touchstart") {
            Array.from(e.changedTouches).forEach(function (t) {
                const s = kaydir(t.clientX, t.clientY);
                if (s) kayan.set(t.identifier, s);
            });
        }
        if (!kayan.size) return;
        // Dokunuşun yeri yerinde değiştirilmez (Safari değişikliği saymıyor): olay durur, oyuna düzeltilmiş kopyası gider
        const kopya = function (l) {
            return Array.from(l).map(function (t) {
                const s = kayan.get(t.identifier) || { dx: 0, dy: 0 };
                return parmakKopya(t.identifier, t.clientX + s.dx, t.clientY + s.dy);
            });
        };
        if (e.cancelable) e.preventDefault();             // yoksa tarayıcı ardından bir de fare tıkı gönderir
        e.stopImmediatePropagation();
        dokunus(e.type, kopya(e.changedTouches), kopya(e.targetTouches));
        if (!bitti) return;
        Array.from(e.changedTouches).forEach(function (t) {
            const s = kayan.get(t.identifier);
            kayan.delete(t.identifier);
            if (s && s.sor && e.type === "touchend") temizleSor();
        });
    }
    ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(function (tip) {
        window.addEventListener(tip, parmak, { capture: true, passive: false });
    });

    // Menünün "Nasıl Oynanır?" kartı, yalnız dokunmatikte: telefonda oyununkinin düğme adları 9 px. Bizimki aynı yerde durur;
    // yazısı 14 px'ten küçülmez, sığmazsa kart sola büyür.
    const NASIL = { sag: 50, en: 560, boy: 520, asagi: 40 };        // oyunun kartı; asagi: ortasının tuval ortasına uzaklığı
    const OYNA_YARI = 223;                                          // "OYNA!" ortada, yarı eni
    function nasilYaz() {
        nasil.hidden = !(dokunmatik && menude);
        if (nasil.hidden) return;
        const k = canvas.getBoundingClientRect(), b = birim(k), s = nasil.style;
        s.fontSize = Math.max(14, 38 * b) + "px";
        s.minWidth = NASIL.en * b + 2 + "px";
        s.minHeight = NASIL.boy * b + 2 + "px";
        // Sola büyürken "OYNA!"nın üstüne binmesin: harfleri geniş çizen telefonda sığmayan söz alt satıra iner
        s.maxWidth = k.width / 2 - (NASIL.sag + OYNA_YARI) * b - 3 + "px";
        s.right = innerWidth - k.right + NASIL.sag * b - 1 + "px";
        s.top = k.top + k.height / 2 + NASIL.asagi * b - nasil.offsetHeight / 2 + "px";
    }

    // Sayfanın yazdığı iki şey (oyundaki yerleri yazilar.js'te boş). Menünün alt başlığı: ağaçların ve karın üstünde hiçbir
    // renkte okunmuyordu. Dokunmatikte aşamanın ipucu: oyunun paneli çocuğun, top ölçerin ve düğmelerin üstüne biniyordu.
    const ALT_BASLIK = "Kar topu yuvarla, kardan adamını kur ve süsle!";
    const IPUCU = ["", "KAR TOPU düğmesine basılı tut ve yürü: topun büyüsün!", "Topa yaklaş, AL / KOY düğmesine bas. Topları üst üste koy!"];
    function ipucuYaz() {
        const metin = menude ? ALT_BASLIK : dokunmatik ? IPUCU[asama] || "" : "";
        if (ipucu.textContent !== metin) ipucu.textContent = metin;
        ipucu.hidden = !metin;
        if (!metin) return;
        const k = canvas.getBoundingClientRect(), b = birim(k);
        // Menüde sağda "Nasıl Oynanır?" var; oyunda solda top sayacı, sağda Bakış / Ses
        const ust = k.top + (menude ? 226 : 112) * b;
        let en = k.width - 2 * (menude ? 612 : 384) * b;
        if (!nasil.hidden) {                              // bizim kartımız sola büyümüş olabilir; tablette alt başlık onun üstünde kalır
            const n = nasil.getBoundingClientRect();
            en = n.top < ust + 44 ? 2 * (n.left - 8 - k.left - k.width / 2) : k.width - 2 * 384 * b;
        }
        ipucu.style.top = ust + "px";
        ipucu.style.maxWidth = en + "px";
        ipucu.style.fontSize = menude ? Math.max(14, Math.min(22, (en - 34) / 22.6)) + "px" : "";
        // Küçük telefonda alt başlık tek satıra sığmaz, ikinci satır kahramanın başına biner: yükleme ekranında zaten yazıyordu
        if (menude && ipucu.offsetHeight > 44) ipucu.hidden = true;
    }

    // "Temizle" bütün süsleri siliyor ve "Geri Al" onları getirmiyor: önce sorulur.
    const kalsin = document.getElementById("temizle-kalsin");
    const temizle = document.getElementById("temizle-evet");
    function temizleSor() {
        soru.hidden = false;
        soru.classList.remove("acik");
        setTimeout(function () { soru.classList.add("acik"); }, 350);        // soruyu açan dokunuş düğmelere de basmasın
        kalsin.focus();
    }
    function sorKapat() {
        soru.hidden = true;
        canvas.focus();
    }
    kalsin.addEventListener("click", sorKapat);
    temizle.addEventListener("click", function () {
        sorKapat();
        kareSonra(6, function () { dugmeyeBas(TEMIZLE); });         // odak oyuna yeni döndü: Unity o karelerde girişi saymaz
    });
    // Oyun bütün tuşları alıyor: soru açıkken tuşlar sorunundur
    window.addEventListener("keydown", function (e) {
        if (soru.hidden) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (e.key === "Escape") sorKapat();
        else if (e.key === "Enter" || e.key === " ") { if (!e.repeat) document.activeElement.click(); }
        else if (e.key === "Tab" || /^Arrow/.test(e.key)) (document.activeElement === kalsin ? temizle : kalsin).focus();
    }, true);

    if (typeof createUnityInstance !== "function") {
        showError("Oyun dosyaları yüklenemedi. Sayfayı yenileyip tekrar dene.");
        return;
    }

    // Oyunun içindeki yazılar bellekte düzeltilir (yazilar.js). Bir şey ters giderse oyun kendi yazılarıyla açılır.
    function yazilariDuzelt(veri) {
        try {
            const s = KardanAdamYazilar.duzelt(veri, dokunmatik);
            if (!s.yazildi || s.eksik.length) console.warn("Kardan Adam yazıları düzeltilemedi:", s.eksik.join(" | ") || "tablo tanınmadı");
        } catch (e) {
            console.warn("Kardan Adam yazıları düzeltilemedi:", e);
        }
    }

    mobilKimlikle(function () { return createUnityInstance(canvas, {
        dataUrl: build + ".data.unityweb",
        frameworkUrl: build + ".framework.js.unityweb",
        codeUrl: build + ".wasm.unityweb",
        streamingAssetsUrl: "StreamingAssets",
        companyName: "DefaultCompany",
        productName: "Kardan Adam Bahçesi",
        productVersion: "0.1.0",
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, dokunmatik ? 1.25 : 1.5),
        preRun: [function (modul) {
            const asil = modul.FS_createDataFile;
            modul.FS_createDataFile = function (yol, ad, veri) {
                if (/global-metadata\.dat$/.test(yol)) yazilariDuzelt(veri);
                return asil.apply(this, arguments);
            };
        }],
        showBanner: function (msg, type) { if (type === "error") showError(msg); else console.warn(msg); }
    }, function (oran) {
        const pct = Math.round(oran * 100);
        fill.style.width = pct + "%";
        ball.style.left = "calc(" + pct + "% - 14px)";
        text.textContent = (pct < 100 ? "Kar yağıyor... %" : "Kardan adamlar hazırlanıyor... %") + pct;
    }); }).then(function (instance) {
        window.unityInstance = instance;
        if (!dokunmatik) requestAnimationFrame(bak);
        gl = canvas.getContext("webgl2");
        if (gl) requestAnimationFrame(gor);
        loader.classList.add("done");
        setTimeout(function () { loader.remove(); }, 700);
        canvas.focus();
    }).catch(function (err) {
        console.error(err);
        showError("Oyun bu tarayıcıda açılamadı (WebGL gerekli).");
    });
})();
