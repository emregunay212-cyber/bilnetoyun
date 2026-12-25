/* ============================================
   OYUN: Matematik — Bal Peteği
   --------------------------------------------
   Arı Vız'ın peteği işlemi gösterir: 3 + 5 sorusunda 3 sarı, 5 turuncu göz dolar. Doğru sayılı çiçeğe dokununca bal kavanoza akar; altı soruda kavanoz dolar.
   Sekiz bölüm: topla 5 · topla 10 · çıkar 10 · 10'a tamamla · karışık 10 (panjurlu) · eksik sayı · topla 20 (iki kat petek) · karışık 20 (panjurlu).
   Kural ve soru üretimi: matematik-motor.js · görünüş: css/matematik.css · resimler: js/gorsel/matematik.js
   Yıldızı js/engine.js hesaplar; bölümün SON doğrusunda hemen kaydedilir, onComplete kavanoz gösterisinden sonra çağrılır.
   Peteğin o anki hâli `hal` ve `rakam` dizilerindedir: ekran dönünce ciz() her şeyi oradan yeniden kurar. Resim inmezse düz şekiller görünür.
   Klavye: sayıyı yaz ya da oklarla gez, Enter / Boşluk seç; hiçbir şey seçili değilken Boşluk panjuru açar, sıradaki gözü sayar.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.MatematikMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'matematik');
        location.replace(location.pathname + '?oyun=matematik');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global MatematikMotor, OyunGorsel, OyunOku */

const Matematik = (() => {
    const id = 'matematik', M = MatematikMotor;
    const levels = M.BOLUMLER.map((b) => ({ maxNum: b.cok, rounds: M.SORU }));

    // Kovanın çizim ölçüleri (tools/blender/oyunlar/matematik.py ile aynı; 1 birim = 1 çizim pikseli, y = katın tabanından yukarı)
    const GOZ = 100, KAT = 247, CATI = 112, AYAK = 62;
    const KOVAN = { 5: { en: 380, cati: 432, ic: 312 }, 10: { en: 622, cati: 674, ic: 554 } };
    const gozYeri = (n, i) => (n === 5 ? (i < 3 ? { x: (i - 1) * GOZ, y: 166.7 } : { x: (i - 3.5) * GOZ, y: 81 }) : i % 10 < 5 ? { x: (i % 10 - 2.25) * GOZ, y: 166.7 } : { x: (i % 10 - 6.75) * GOZ, y: 81 });
    const KAVANOZ = { en: 128, boy: 150, dip: 6, tepe: 112 };       // balın kavanozdaki en alt ve en üst yüzeyi
    const VIZ = { en: 150, boy: 190 };
    const CICEK_ADI = ['pembe', 'mavi', 'kırmızı', 'yeşil'];
    const GOSTERI = 2700;                                           // ms: kavanoz gösterisi; bitince onComplete

    let kap = null, cb = null, seviye = 1, T = null, el = {}, L = null, G = null, gozcu = null, kareNo = 0;
    let zamanlar = [], dinle = [], oturum = 0, gonderim = 0, kilit = true, sakin = false, asama = 'yok', islendi = false;
    let gozler = [], cicekler = [], hal = [], rakam = [], bostaT = 0, elAcik = false, ogretiyor = false, tampon = '', tamponT = 0, sonBoy = '', kartYazi = '', bosSayi = 0;

    // ---------------------------------------------------------------- küçük yardımcılar
    /** Aşama: yok → gel (petek doluyor) → soru → say (petek anlatıyor) ↺ → dogru → … → gosteri. Kök öğeye de yazılır (css ve testler okur). */
    function asamaYap(x) { asama = x; if (el.kok) { el.kok.dataset.asama = x; el.kok.dataset.soru = T.no + 1; } }
    const sinirla = (x, a, b) => Math.max(a, Math.min(b, x));
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    const soyle = (metin) => { try { return OyunOku.soyle(metin); } catch (e) { return false; } };
    /** Oturuma bağlı zamanlayıcı: oyundan çıkılınca ya da bölüm değişince çalışmaz. */
    function sonra(f, ms) {
        const o = oturum, t = setTimeout(() => { zamanlar = zamanlar.filter((x) => x !== t); if (o === oturum) f(); }, ms);
        zamanlar.push(t);
        return t;
    }
    /** Soruya bağlı zamanlayıcı: soru ya da aşama değişince de çalışmaz. */
    function soruda(f, ms) { const g = gonderim; return sonra(() => { if (g === gonderim) f(); }, ms); }
    function iptal(t) { clearTimeout(t); zamanlar = zamanlar.filter((x) => x !== t); }
    function h(ad, sinif, ozellik, ...cocuk) {
        const e = document.createElement(ad);
        if (sinif) e.className = sinif;
        for (const k in ozellik || {}) { if (k === 'text') e.textContent = ozellik[k]; else e.setAttribute(k, ozellik[k]); }
        cocuk.flat().forEach((c) => { if (c) e.append(c); });
        return e;
    }
    const yer = (e, o) => { for (const k in o) e.style[k] = typeof o[k] === 'number' ? o[k] + 'px' : o[k]; return e; };
    /** Hareket: azaltılmış hareket isteyen çocukta yalnız son hâl görünür. */
    function oynat(e, kareler, ms, ayar) {
        if (!e || !e.animate || (sakin && !(ayar && ayar.fill === 'forwards'))) return null;
        try { return e.animate(kareler, { duration: sakin ? 1 : ms, easing: 'cubic-bezier(.3,.7,.3,1)', ...ayar, ...(sakin ? { delay: 0, iterations: 1 } : null) }); } catch (x) { return null; }
    }
    /** Parmak değer değmez çalışır (başka parmak ekranda dursa da); klavye ve ekran okuyucu tıklaması detail 0 ile gelir. */
    function basinca(e, f) {
        e.addEventListener('pointerdown', (o) => { if (o.button || e.disabled) return; o.preventDefault(); islendi = true; f(o); });
        e.addEventListener('click', (o) => { if (!e.disabled && (!o.detail || !islendi)) f(o); });
    }
    const orta = (e) => { const r = e.getBoundingClientRect(), k = el.kok.getBoundingClientRect(); return { x: r.left + r.width / 2 - k.left, y: r.top + r.height / 2 - k.top, w: r.width, h: r.height }; };
    const dinleyici = (hedef, ad, f, a) => { hedef.addEventListener(ad, f, a); dinle.push(() => hedef.removeEventListener(ad, f, a)); };
    /** Köşesi yukarıda altıgen çizgi (kesikli boş göz, soru işaretinin çerçevesi). */
    function altigen(sinif) {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        s.setAttribute('viewBox', '0 0 100 114'); s.setAttribute('class', sinif); s.setAttribute('aria-hidden', 'true');
        p.setAttribute('d', 'M50 8 Q53 8 56 10 L88 28 Q93 31 93 36 V78 Q93 83 88 86 L56 104 Q50 107 44 104 L12 86 Q7 83 7 78 V36 Q7 31 12 28 L44 10 Q47 8 50 8Z');
        s.append(p); return s;
    }

    // ---------------------------------------------------------------- resimler
    const kareBilgi = (ad) => { const t = (window.OYUN_GORSEL || {})[id]; return t && t.kare[ad]; };
    const deneme = {}, beklet = {};
    /** Resim sayfasını ister; inince kök öğeye .r-<sayfa> eklenir (düz şekiller kalkar). İnemezse 5 sn arayla en çok 4 kez daha dener; arada istenirse ağa çıkmaz. */
    function sayfaIste(sayfa) {
        if (!G || Date.now() < beklet[sayfa]) return Promise.reject(new Error('resim yok'));
        return G.yukle(sayfa).then((r) => { if (el.kok) el.kok.classList.add('r-' + sayfa); return r; }, (hata) => {
            deneme[sayfa] = (deneme[sayfa] || 0) + 1; beklet[sayfa] = Date.now() + (deneme[sayfa] > 4 ? 60000 : 4500);
            if (deneme[sayfa] <= 4 && kap) sonra(() => { sayfaIste(sayfa).then(() => ciz(), () => {}); }, 5000);
            throw hata;
        });
    }
    /** Resim parçası: dayanak noktası (0, 0) olan kendi <canvas>'ı. Sayfa daha inmediyse inince boyanır. */
    function parca(ad, k, sinif) {
        const c = h('canvas', 'mt-p ' + (sinif || ''), { 'aria-hidden': 'true' }), q = kareBilgi(ad);
        if (!q) return c;
        const [sayfa, sx, sy, sw, sh, ox, oy, w, b] = q, o = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.max(1, Math.round(w * k * o)); c.height = Math.max(1, Math.round(b * k * o));
        yer(c, { left: ox * k, top: oy * k, width: w * k, height: b * k });
        const boya = (r) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r, sx, sy, sw, sh, 0, 0, c.width, c.height); };
        const r = G && G.resim(sayfa);
        if (r) { boya(r); el.kok.classList.add('r-' + sayfa); } else sayfaIste(sayfa).then(boya, () => {});
        return c;
    }
    const nokta = (x, y, sinif) => yer(h('div', 'mt-sifir ' + (sinif || '')), { left: x, top: y });
    /** Döşenen resim css arka planı olur; inmezse altındaki düz renk kalır. */
    function resimArka(e, ad) { if (G) sayfaIste(ad).then(() => { e.style.backgroundImage = 'url("' + OyunGorsel.yol(id, ad) + '")'; }, () => {}); }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, hangi, geriler) {
        destroy();
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (hangi === 1 && !geriler.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geriler.onLevelPick(n); hangi = n; }
        }
        kap = alan; cb = geriler; seviye = hangi;
        sakin = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        GameEngine.setTotal(M.SORU);
        T = M.turKur(seviye);
        el.kok = h('div', 'mt-kok mt-bekle', { tabindex: '-1', 'data-giris': 'parmak', 'data-bolum': seviye });
        el.gok = h('div', 'mt-gok', { 'aria-hidden': 'true' });
        el.kovan = h('div', 'mt-kat0 mt-kovan');
        el.kavanoz = h('div', 'mt-kat0 mt-kavanoz', { role: 'img' });
        el.cim = h('div', 'mt-cim', { 'aria-hidden': 'true' });
        el.alt = h('div', 'mt-kat0 mt-alt');
        el.ust = h('div', 'mt-kat0 mt-ust');
        el.viz = h('div', 'mt-kat0 mt-viz', { 'aria-hidden': 'true' });
        el.ucan = h('div', 'mt-ucan', { 'aria-hidden': 'true' });
        el.el = h('div', 'mt-el', { 'aria-hidden': 'true', hidden: '' });
        el.duyuru = h('div', 'mt-duyuru', { 'aria-live': 'polite' });
        el.kok.append(el.gok, el.kovan, el.cim, el.kavanoz, el.alt, el.ust, el.viz, el.ucan, el.el, el.duyuru);
        kap.replaceChildren(el.kok);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: ['kovan'] }) : null;
        if (G) G.hazir.catch(() => {});
        dinleyici(el.kok, 'contextmenu', (o) => o.preventDefault());
        dinleyici(el.kok, 'pointerdown', () => klavyeMi(false), true);
        dinleyici(el.kok, 'scroll', (o) => { o.target.scrollTop = 0; o.target.scrollLeft = 0; }, true);      // overflow: clip bilmeyen eski tarayıcıda sahne kaymış kalmasın
        dinleyici(document, 'keydown', tus);
        dinleyici(window, 'resize', yenidenYerles);
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yenidenYerles); gozcu.observe(el.kok); }
        hazirla();
        ciz();
        // İlk resimler inene kadar düz şekil gösterme; en çok 1,2 sn (yavaş ağda oyun düz şekille başlar)
        const o = oturum, ac = () => { if (o === oturum && el.kok.classList.contains('mt-bekle')) { el.kok.classList.remove('mt-bekle'); soruBasla(); } };
        Promise.all(['kovan', 'canli', 'cicek'].map(sayfaIste)).then(ac, ac);
        sonra(ac, 1200);
        el.kok.focus({ preventScroll: true });
    }
    function destroy() {
        oturum++; gonderim++;
        zamanlar.forEach(clearTimeout); zamanlar = [];
        dinle.forEach((f) => f()); dinle = [];
        cancelAnimationFrame(kareNo);
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        try { OyunOku.sus(); } catch (e) { /* ses yok */ }
        if (kap) kap.replaceChildren();
        kap = null; el = {}; T = null; L = null; gozler = []; cicekler = []; hal = []; rakam = [];
        kilit = true; asama = 'yok'; elAcik = false; ogretiyor = false; tampon = ''; bostaT = 0; sonBoy = ''; bosSayi = 0;
    }
    function klavyeMi(k) { if (el.kok) el.kok.dataset.giris = k ? 'tus' : 'parmak'; }
    function yenidenYerles() {
        cancelAnimationFrame(kareNo);
        kareNo = requestAnimationFrame(() => {
            if (!el.kok || !el.kok.isConnected || !el.kok.clientWidth) return;
            if (el.kok.clientWidth + 'x' + el.kok.clientHeight === sonBoy) return;
            ciz();
        });
    }

    // ---------------------------------------------------------------- yerleşim: bütün ölçüler burada
    function yerlesim() {
        const E0 = el.kok.clientWidth, H = el.kok.clientHeight, cs = getComputedStyle(el.kok), S = T.soru;
        const sol = parseFloat(cs.paddingLeft) || 0, sag = parseFloat(cs.paddingRight) || 0, E = E0 - sol - sag;
        const dik = E / H < (S.goz === 10 && H > 520 ? 1.5 : 1.3), basik = !dik && H < 470, duz = dik ? 'dik' : basik ? 'basik' : 'genis';
        const tip = S.goz === 5 ? 5 : 10, kat = S.goz === 20 ? 2 : 1, K = KOVAN[tip], n = S.secenek.length;
        const R = { E, E0, H, sol, duz, tip, kat, K };
        const kovanBoy = kat * KAT + CATI + AYAK;
        if (duz === 'genis') {
            const u = R.u = sinirla(Math.min(H / 712, E / 1300), 0.68, 1.75);
            const D = Math.min(176 * u, (E * 0.94 - (n - 1) * 26 * u) / n), yerY = H - D * 0.98 - 14 * u;
            const solEn = Math.min(430 * u, E * 0.31), sagEn = 190 * u;
            const k = R.k = Math.min((yerY - 10 * u) / kovanBoy, (E - solEn - sagEn) / K.cati, 1.9);
            const bos = E - K.cati * k, sagW = Math.max(sagEn, Math.min(bos * 0.38, 300 * u)), solW = bos - sagW;
            R.cx = solW + (K.cati * k) / 2; R.yerY = yerY;
            R.kart = { x: 18 * u, y: 20 * u, w: Math.min(solW - 26 * u, 500 * u), h: 168 * u, kuyruk: 'alt' };
            const vk = Math.min(1.55 * u, (solW - 20) / 165, (yerY + 30 * u - R.kart.y - R.kart.h - 24 * u) / VIZ.boy);
            R.viz = { x: Math.min(solW * 0.5, R.kart.x + R.kart.w * 0.5), y: Math.min(R.kart.y + R.kart.h + 26 * u + vk * 100, yerY - 60 * u), k: vk };
            const jk = Math.min(1.7 * u, (sagW - 24 * u) / 122);
            R.kavanoz = { x: E - sagW / 2 - 4 * u, y: yerY + 16 * u, k: jk };
            const ara = Math.min(34 * u, (E * 0.94 - n * D) / Math.max(1, n - 1)), w = n * D + (n - 1) * ara, x0 = sinirla(R.cx - w / 2, 14, E - w - 14);
            R.cicek = Array.from({ length: n }, (_, i) => ({ x: x0 + D / 2 + i * (D + ara), y: H - D / 2 - (i % 2 ? 6 : 16) * u, d: D }));
            R.ufuk = H * 0.44; R.cimY = H - D * 0.80;
        } else if (dik) {
            const u = R.u = sinirla(Math.min(E / 390, H / 700), 0.76, 1.9);
            const ustB = H < 430 ? 92 : 112 * u, tavan = 8, jk = (ustB - 4) / KAVANOZ.boy;
            R.kavanoz = { x: E - 6 - 58 * jk, y: tavan + ustB, k: jk };
            R.kart = { x: 8, y: tavan, w: Math.min(E - 122 * jk - 20, 560 * u), h: ustB, kuyruk: 'alt' };
            if (R.kart.w < E - 122 * jk - 20) R.kart.x = (E - 122 * jk - R.kart.w) / 2;
            const sira1 = Math.min((E - 12 - (n - 1) * 6) / n, 170 * u), yer1 = H - tavan - ustB - 10, enaz = Math.min(sira1, Math.max(76, yer1 * 0.27)) + 16;
            // önce kovan genişliğe göre; çiçeklere en az bir sıra yer kalır
            const k = R.k = Math.min(E / (tip === 5 ? 440 : E < 360 ? 570 : E < 520 ? 594 : 690), (yer1 - enaz) / (kat * KAT + CATI + 10), 1.75);
            const kovanB = (kat * KAT + CATI) * k, kalan = yer1 - kovanB - 18 * k;
            const sira2 = n === 4 ? Math.min((E - 40) / 2, (kalan - 18) / 2, 210 * u) : 0, iki = sira2 > sira1 * 1.02, D = iki ? sira2 : Math.min(sira1, kalan - 10);
            const pay = Math.max(0, kalan - (iki ? 2 * D + 10 : D) - 14);
            R.cx = E / 2; R.yerY = tavan + ustB + 10 + pay * 0.3 + kovanB + AYAK * k;
            const cy0 = R.yerY - AYAK * k + 14 * k, cyB = H - cy0;
            if (iki) {
                const ax = Math.min(E / 4, D * 0.62 + 14), ay = Math.min(cyB / 4, D * 0.56 + 6);
                R.cicek = Array.from({ length: n }, (_, i) => ({ x: E / 2 + (i % 2 ? 1 : -1) * ax, y: cy0 + cyB / 2 + (i < 2 ? -1 : 1) * ay + 2, d: D }));
            } else {
                const ara = Math.min(18 * u, (E - 10 - n * D) / Math.max(1, n - 1)), w = n * D + (n - 1) * ara;
                R.cicek = Array.from({ length: n }, (_, i) => ({ x: (E - w) / 2 + D / 2 + i * (D + ara), y: Math.min(H - D / 2 - 5, cy0 + cyB / 2 + 4) + (pay > 24 ? (i % 2 ? 7 : -7) * u : 0), d: D }));
            }
            const vk = sinirla((CATI * k + 26 * u) / VIZ.boy, 0.42, 1.1);
            R.viz = { x: Math.max(66 * vk, R.cx - K.cati * k * 0.34), y: tavan + ustB + 10 + pay * 0.3 + CATI * k * 0.45, k: vk };
            R.viz.y = Math.max(R.viz.y, tavan + ustB + 112 * vk);                                   // duyargası karttaki yazıya değmez
            R.ufuk = H * 0.34; R.cimY = cy0 + 6;
        } else {
            const u = R.u = sinirla(H / 344, 0.7, 1.35), genis = E * 0.64 - 96 * u > 418;          // kavanoz kovanın yanına sığıyor, gözler yine 64 px
            const dar = E < 660 && S.goz === 10;                                       // küçük telefonda gözler parmağa yetsin: kart biraz daralır, kovanın yan çıtaları (petek değil) kenarda kalır
            const cw = sinirla(E * 0.36, dar ? 226 : 236, 380), orta_ = genis ? 96 * u : 0, kh = sinirla(H * 0.29, 74, 118);
            const solW = E - cw - 10 - orta_, gor = kat * KAT + CATI + 14;            // ayaklar ekranın altında kalabilir
            const k = R.k = Math.min((H - 6) / gor, (solW - 4) / (dar ? 584 : K.en + 8), 1.5);
            R.cx = Math.max((K.cati * k) / 2 + 2, Math.min(solW / 2, (K.en * k) / 2 + 40)); if (K.cati * k > solW) R.cx = solW / 2 - (dar ? 6 : 0);
            R.yerY = Math.min(H - 6 * u + (AYAK - 14) * k, H - (H - gor * k) / 2 + (AYAK - 14) * k);
            const x0 = E - cw - 6;
            if (!genis && x0 - K.cati * k - 8 >= 58) R.cx = (K.cati * k) / 2 + 2;
            const n4 = n === 4, cyT = kh + 9, cyB = H - cyT - 3, bosluk = x0 - R.cx - (K.cati * k) / 2 - 6;
            R.kart = { x: x0, y: 5, w: cw, h: kh, kuyruk: 'yok' };
            // kavanoz kovanla çiçeklerin arasında; dar ekranda orada yer yoksa çiçeklerin solunda
            const arada = genis || bosluk >= 58, jk = arada ? sinirla(Math.min(1.1 * u, bosluk / 118), 0.48, 1.5) : 0.47, jw = arada ? 0 : 60;
            R.kavanoz = { x: arada ? x0 - 62 * jk - 4 : x0 + 28, y: H - 10 * u, k: jk };
            const cg = cw - jw, sut = n4 || (cg - 12) / 3 < 72 ? 2 : 3, sat = Math.ceil(n / sut);           // üç çiçek yan yana küçük kalıyorsa 2 + 1
            const D = Math.min((cg - (sut - 1) * 6) / sut, (cyB - (sat - 1) * 4) / sat, 170 * u), ax = Math.min(cg / sut, D * 1.16), ay = Math.min(cyB / sat, D * 1.06);
            R.cicek = Array.from({ length: n }, (_, i) => ({ x: x0 + jw + cg / 2 + ((i % sut) - (Math.min(sut, n - (i - (i % sut))) - 1) / 2) * ax, y: cyT + cyB / 2 + (Math.floor(i / sut) - (sat - 1) / 2) * ay, d: D }));
            const vk = sinirla((CATI * k + 8) / VIZ.boy, 0.36, 0.8);
            R.viz = { x: Math.max(62 * vk, R.cx - K.cati * k * 0.33), y: R.yerY - (AYAK + kat * KAT + CATI * 0.42) * k, k: vk };
            R.viz.y = Math.max(R.viz.y, 92 * vk);
            R.ufuk = H * 0.42; R.cimY = H * 0.78;
        }
        R.katY = Array.from({ length: kat }, (_, i) => R.yerY - (AYAK + (kat - 1 - i) * KAT) * R.k);      // katların tabanı; ilk onluk üst katta
        return R;
    }
    /** Göz i'nin ekrandaki ortası. */
    const gozNokta = (i) => { const q = gozYeri(L.tip, i), y = L.katY[L.kat === 2 && i >= 10 ? 1 : 0]; return { x: L.cx + q.x * L.k, y: y - q.y * L.k }; };

    // ---------------------------------------------------------------- çizim (boyut değişince de çağrılır: hâl T, hal, rakam'dan gelir)
    function hazirla() { const S = T.soru; hal = Array.from({ length: S.goz }, () => ''); rakam = hal.slice(); kartYazi = ''; }
    function ciz() {
        if (!T || !el.kok || !el.kok.clientWidth) return;
        L = yerlesim();
        sonBoy = el.kok.clientWidth + 'x' + el.kok.clientHeight;
        [el.kovan, el.kavanoz, el.alt, el.ust, el.viz].forEach((e) => yer(e, { left: L.sol }));
        el.kok.dataset.duzen = L.duz;
        el.ucan.replaceChildren();
        arkaCiz(); kavanozCiz(); vizCiz();
        if (asama === 'gosteri') { gosteriKur(); return; }
        kovanCiz(); kartCiz(); cicekCiz();
        if (elAcik) elGizle();
        bosta();
    }
    function arkaCiz() {
        const { E0, H, u, duz } = L, g = el.gok;
        g.replaceChildren();
        [['bulut_0', 0.14, 0.13, 1.0, 88], ['bulut_2', 0.52, 0.07, 1.1, 110], ['bulut_0', 0.84, 0.2, 0.85, 130]].forEach(([ad, x, y, k, sure], i) => {
            const b = nokta(E0 * x, L.ufuk * y + 40 * u, 'mt-bulut');
            b.style.animationDuration = sure + 's'; b.style.animationDelay = -sure * (0.25 + 0.3 * i) + 's';
            b.append(parca(ad, k * u * 1.1)); g.append(b);
        });
        // tarla: resmin ufku 150. pikselde
        const tk = Math.max(E0 / 1600, (H - L.ufuk) / 470), t = yer(h('div', 'mt-tarla'), { left: (E0 - 1600 * tk) / 2, top: L.ufuk - 150 * tk, width: 1600 * tk, height: 620 * tk });
        resimArka(t, 'tarla'); g.append(yer(h('div', 'mt-duz-tarla'), { top: L.ufuk }), t);
        if (!sakin) { const a = nokta(0, L.ufuk * 0.55, 'mt-uzakari'), ic = h('div', 'mt-sifir mt-suzul'); ic.append(...vizGovde(0.2 * u + 0.06, ['uc'])); a.append(ic); g.append(a); }
        const ck = Math.max(E0 / 1600, 0.72 * u);
        yer(el.cim, { left: (E0 - 1600 * ck) / 2, top: L.cimY - 78 * ck, width: 1600 * ck, height: Math.max(300 * ck, H - L.cimY + 78 * ck) });
        el.cim.replaceChildren(yer(h('div', 'mt-cimresim'), { height: 300 * ck }), yer(h('div', 'mt-cimalti'), { top: 300 * ck - 2 }));
        resimArka(el.cim.firstChild, 'on');
        // köşelerde sallanan lavanta kümeleri
        const lk = (duz === 'genis' ? 1.25 : duz === 'dik' ? 0.72 : 0.7) * u, sx = -(E0 - 1600 * ck) / 2, sy = H - L.cimY + 78 * ck;
        (duz === 'basik' ? [[0.02, 0, 0]] : [[0.03, 0, 0], [0.105, 1, 0.06], [0.975, 0, 0], [0.905, 1, 0.05]]).forEach(([x, tur, yk], i) => {
            const p = nokta(sx + E0 * x, sy + 8 * u - yk * 300 * lk * 0.4, 'mt-lavanta'); p.style.animationDelay = -i * 0.9 + 's'; p.append(parca('lavanta_' + tur, lk)); el.cim.append(p);
        });
    }

    // ---------------------------------------------------------------- kovan ve petek
    function kovanCiz() {
        const S = T.soru, { k, K, tip } = L, e = el.kovan;
        e.replaceChildren(); gozler = [];
        const boy = (L.kat * KAT + CATI) * k;
        const golge = yer(h('span', 'mt-golge'), { left: L.cx - K.cati * k * 0.52, top: L.yerY - 14 * k, width: K.cati * k * 1.04, height: 30 * k }); e.append(golge);
        const govde = nokta(L.cx, L.yerY - AYAK * k, 'mt-govde');
        govde.append(yer(h('span', 'mt-duz mt-duz-cati'), { left: (-K.cati / 2) * k, top: -boy, width: K.cati * k, height: CATI * k }), parca('ayak' + tip, k));
        for (let j = 0; j < L.kat; j++) {
            const kt = nokta(0, L.katY[j] - (L.yerY - AYAK * k), 'mt-kat'), ic = yer(h('div', 'mt-petek'), { left: (-K.ic / 2) * k, top: -226 * k, width: K.ic * k, height: 203 * k });
            kt.append(yer(h('span', 'mt-duz mt-duz-kat'), { left: (-K.en / 2) * k, top: -KAT * k, width: K.en * k, height: KAT * k }), parca('kat' + tip, k));
            const say = S.goz === 5 ? 5 : 10;
            for (let i = 0; i < say; i++) gozCiz(j * 10 + i, kt);
            kt.append(ic);
            if (S.goz === 20) {                                                                             // panjurun altında bekler, panjur açılınca basılır
                const p = yer(h('button', 'mt-anlat', { type: 'button', 'aria-label': 'Petekte göster' }), { left: 0, top: 0, width: K.ic * k, height: 203 * k });
                p.disabled = !T.acik; basinca(p, peteginGoster); ic.append(p);
            }
            if (S.kapali) {
                const p = yer(h('button', 'mt-panjur', { type: 'button', 'aria-label': 'Peteği aç' }), { left: 0, top: 0, width: K.ic * k, height: 203 * k }), a = nokta((K.ic / 2) * k, 206 * k);
                a.append(yer(h('span', 'mt-duz mt-duz-panjur'), { left: (-K.ic / 2) * k, top: -206 * k, width: K.ic * k, height: 203 * k }), parca('kapak', k));
                const am = yer(h('img', 'mt-ampul', { src: OyunGorsel.yol('ortak', 'ampul'), alt: '', draggable: 'false' }), { width: 76 * k, height: 76 * k, left: (K.ic / 2 - 38) * k, top: (101 - 38) * k });
                p.append(a, am); ic.append(p);
                if (T.acik) p.classList.add('acik'), (p.disabled = true); else basinca(p, panjurAc);
            }
            govde.append(kt);
        }
        const c = nokta(0, -(L.kat * KAT - 6) * k, 'mt-cati'); c.append(parca('cati' + tip, k)); govde.append(c);
        e.append(govde); el.govde = govde;
        onlukGoster();
    }
    /** Peteğin bir gözü. 20'lik petekte göz düğme değildir: petek bir bütün olarak anlatır. */
    function gozCiz(i, kt) {
        const S = T.soru, k = L.k, q = gozYeri(L.tip, i), dugme = S.goz <= 10;
        const b = yer(h(dugme ? 'button' : 'div', 'mt-goz', dugme ? { type: 'button', 'data-goz': i } : { 'data-goz': i }), { left: (q.x - GOZ / 2) * k, top: -(q.y + 57) * k, width: GOZ * k, height: 114 * k });
        const ic = nokta((GOZ / 2) * k, 57 * k, 'mt-bal');
        b.append(h('span', 'mt-duz-goz'), altigen('mt-cizgi'), ic, h('b', 'mt-rakam'));
        b.lastChild.style.fontSize = Math.max(15, 50 * k) + 'px';
        kt.append(b);
        gozler[i] = { kok: b, ic, rakam: b.lastChild, dolu: '' };
        if (dugme) basinca(b, () => gozDokun(i));
        gozBoya(i);
    }
    /** Gözü `hal[i]` ve `rakam[i]`e göre gösterir. */
    function gozBoya(i) {
        const g = gozler[i], x = hal[i]; if (!g) return;
        g.kok.dataset.hal = x || 'yok';
        if ((x === 'a' || x === 'b') && g.dolu !== x) { g.dolu = x; g.ic.replaceChildren(yer(h('span', 'mt-duz-bal'), { left: -44 * L.k, top: -51 * L.k, width: 88 * L.k, height: 102 * L.k }), parca('bal_' + x, L.k)); }
        g.rakam.textContent = rakam[i];
        g.kok.classList.toggle('yanit', T.soru.goz <= 10 && rakam[i] !== '' && rakam[i] === T.soru.yanit && x !== '');
        if (g.kok.tagName === 'BUTTON') {
            const s = M.sayilacak(T.soru).includes(i);
            g.kok.tabIndex = -1;
            g.kok.setAttribute('aria-label', (x === 'a' || x === 'b' ? 'Dolu göz' : 'Boş göz') + (rakam[i] !== '' ? ', ' + rakam[i] : ''));
            g.kok.disabled = !T.acik || (!s && x !== 'a' && x !== 'b');                                     // kapalı panjurun ardındaki göze klavyeyle de ulaşılmaz
        }
    }
    function gozYap(i, x, sayi, canli) {
        const g = gozler[i], once = hal[i];
        hal[i] = x; rakam[i] = sayi || '';
        if (!g) return;
        const dolar = x === 'a' || x === 'b';
        if (canli && once && !dolar && (once === 'a' || once === 'b')) {                                  // bal gözden çekilir
            const c = g.ic.cloneNode(false); c.className = 'mt-sifir mt-giden'; c.append(...[...g.ic.childNodes].map((n) => { const y = n.cloneNode(); if (n.tagName === 'CANVAS') y.getContext('2d').drawImage(n, 0, 0); return y; }));
            g.kok.append(c); oynat(c, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.25 }, { transform: 'scale(.1)', opacity: 0.4 }], 300, { fill: 'forwards' }); sonra(() => c.remove(), 310);
        }
        gozBoya(i);
        if (canli && dolar) oynat(g.ic, [{ transform: 'scale(.15)' }, { transform: 'scale(1.16)', offset: 0.6 }, { transform: 'none' }], 300);
        else if (canli && x === 'o') oynat(g.kok.children[1], [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none' }], 280);
        if (canli && sayi) oynat(g.rakam, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.35)', offset: 0.6 }, { transform: 'translate(-50%,-50%)' }], 280);
    }
    function hepsi(H, sayilar) { H.forEach((x, i) => { hal[i] = x; if (sayilar) rakam[i] = sayilar[i] || ''; gozBoya(i); }); onlukGoster(); }
    /** İki katlı kovanda üst kat dolunca "10" rozeti yanar. */
    function onlukGoster(canli) {
        if (!L || L.kat !== 2 || !el.govde) return;
        const dolu = hal.slice(0, 10).every((x) => x === 'a' || x === 'b') && (T.acik || T.bilindi), kt = el.govde.querySelector('.mt-kat');
        let r = kt.querySelector('.mt-onluk');
        if (dolu && !r) {
            const f = Math.max(18, 44 * L.k);
            r = yer(h('b', 'mt-onluk', { text: '10' }), { left: Math.min((L.K.en / 2 - 24) * L.k, L.E - L.cx - 0.85 * f - 3), top: -188 * L.k, fontSize: f + 'px' }); kt.append(r);
            if (canli) oynat(r, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.4)', offset: 0.6 }, { transform: 'translate(-50%,-50%)' }], 380);
        } else if (!dolu && r) r.remove();
    }

    // ---------------------------------------------------------------- kavanoz: altı soruda dolar
    const balBoyu = (n) => KAVANOZ.dip + ((KAVANOZ.tepe - KAVANOZ.dip) * n) / M.SORU;
    function kavanozYap(k, n) {
        const d = nokta(0, 0), bal = yer(h('div', 'mt-balic'), { left: -64 * k, bottom: 0, width: 128 * k, height: balBoyu(n) * k }), t = nokta(64 * k, 0); t.style.top = 'auto'; t.style.bottom = 0;
        t.append(parca('kavanoz_dolu', k));
        bal.append(yer(h('span', 'mt-duz-balic'), { left: 14 * k, bottom: 4 * k, width: 100 * k, height: 112 * k }), t);
        const cizgi = Array.from({ length: M.SORU - 1 }, (_, i) => yer(h('i', 'mt-centik'), { left: 30 * k, bottom: (balBoyu(i + 1) - 1) * k, width: 15 * k, height: Math.max(2, 2.6 * k) }));
        d.append(yer(h('span', 'mt-golge'), { left: -60 * k, top: -10 * k, width: 120 * k, height: 20 * k }), yer(h('span', 'mt-duz mt-duz-kavanoz'), { left: -52 * k, top: -128 * k, width: 104 * k, height: 128 * k }), parca('kavanoz_bos', k), bal, ...cizgi);
        return { kok: d, bal, k };
    }
    function kavanozCiz() {
        const q = L.kavanoz;
        el.kavanoz.replaceChildren();
        const J = (el.jar = kavanozYap(q.k, T.dogru - (T.bilindi && asama === 'dogru' && !el.akti ? 1 : 0)));
        yer(J.kok, { left: q.x, top: q.y });
        el.kavanoz.append(J.kok);
        el.kavanoz.setAttribute('aria-label', 'Kavanozda ' + T.dogru + ' doğru var, ' + M.SORU + ' doğruda dolacak');
    }
    function kavanozDoldur() {
        el.akti = true;
        el.jar.bal.style.height = balBoyu(T.dogru) * el.jar.k + 'px';
        el.kavanoz.setAttribute('aria-label', 'Kavanozda ' + T.dogru + ' doğru var, ' + M.SORU + ' doğruda dolacak');
        oynat(el.jar.kok, [{ transform: 'none' }, { transform: 'scale(1.09,.95)', offset: 0.3 }, { transform: 'scale(.97,1.05)', offset: 0.6 }, { transform: 'none' }], 520);
    }

    // ---------------------------------------------------------------- Arı Vız
    /** Kanatlar arkada çırpar; pozlar üst üste durur, hangisinin göründüğünü kök öğenin data-poz değeri söyler. */
    function vizGovde(k, pozlar) {
        const kn = [1, -1].map((s) => { const w = nokta(s * 14 * k, -8 * k, 'mt-kanat'), c = h('div', 'mt-sifir'), y = h('div', 'mt-sifir mt-cirp'); c.style.transform = 'scaleX(' + s + ')'; y.append(parca('kanat', k * 1.05)); c.append(y); w.append(c); return w; });
        return [...kn, yer(h('span', 'mt-duz-viz'), { left: -40 * k, top: -66 * k, width: 80 * k, height: 126 * k }), ...pozlar.map((p) => parca('viz_' + p, k, 'mt-poz-' + p))];
    }
    function vizCiz() {
        const q = L.viz, g = h('div', 'mt-sifir mt-suzul');
        g.append(...vizGovde(q.k, ['bekle', 'sevin', 'dusun', 'uc']));
        el.vizic = nokta(q.x, q.y); el.vizic.append(g);
        el.viz.replaceChildren(el.vizic);
        if (asama === 'soru' || asama === 'yok') poz('bekle');
    }
    const poz = (p) => { if (el.kok) el.kok.dataset.poz = p; };
    /** Vız verilen noktalardan geçip evine döner. */
    function vizUc(N, ms, bekle) {
        if (sakin || !N.length) return;
        const q = L.viz, dn = (x, y, r) => 'translate(' + (x - q.x) + 'px,' + (y - q.y) + 'px) rotate(' + (r || 0) + 'deg)', uz = 34 * L.k + 40 * q.k;
        const P = [dn(q.x, q.y), ...N.map((n) => dn(n.x, Math.max(n.y - uz, 102 * q.k), n.x > q.x ? 8 : -8)), dn(q.x, q.y)];
        oynat(el.vizic, P.map((t) => ({ transform: t })), ms, { delay: bekle || 0, easing: 'ease-in-out' });
    }

    // ---------------------------------------------------------------- soru kartı: Vız'ın konuşma balonu
    function kartCiz() {
        const S = T.soru, q = L.kart, yanda = q.h < 130, f = Math.min(q.h * (yanda ? 0.46 : 0.42), 130);          // yanda: dinle düğmesi yazının değil kartın yanında
        el.kart = yer(h('div', 'mt-kart mt-kuyruk-' + q.kuyruk), { left: q.x, top: q.y, width: q.w, height: q.h });
        if (!yanda) el.kart.style.setProperty('--oku', sinirla(q.h * 0.29, 48, 92) + 'px');
        el.kart.style.setProperty('--ok', sinirla(L.viz.x - q.x, 36, q.w - 36) + 'px');
        const gor = h('div', 'mt-islem', { role: 'img', 'aria-label': M.okunus(S) });
        M.islem(S).forEach((p) => {
            if (p.r === 'im') { gor.append(h('span', 'mt-im', { text: p.y })); return; }
            const tur = p.sor ? 'sor' : p.r === 'c' ? 'son' : p.r === 'b' && S.op === '-' ? 'eksi' : p.r, c = h('span', 'mt-sayi mt-s-' + tur);
            c.append(altigen('mt-altigen'), h('b', '', { text: p.sor ? (T.bilindi ? p.y : '?') : p.y }));
            if (p.sor) { el.sor = c; if (T.bilindi) c.classList.add('dolu'); }
            gor.append(c);
        });
        el.yazi = h('p', kartYazi ? 'vurgu' : '', { text: kartYazi || M.metin(S) });
        const oku = OyunOku.dugme(() => M.okunus(T.soru), 'mt-oku');
        el.islem = gor; el.oku = oku;
        el.kart.append(...(yanda ? [h('div', 'mt-ic', {}, gor, el.yazi), oku] : [h('div', 'mt-ic', {}, gor, h('div', 'mt-soz', {}, el.yazi, oku))]));
        el.ust.replaceChildren(el.kart);
        kartSigdir();
        // Türkçe ses listesi geç gelir: düğme belirince yazı yeniden sığdırılır
        if (el.okuGoz) el.okuGoz.disconnect();
        if (window.MutationObserver) { el.okuGoz = new MutationObserver(kartSigdir); el.okuGoz.observe(oku, { attributes: true, attributeFilter: ['hidden'] }); }
        function kartSigdir() {
            if (!el.kart || !el.kart.isConnected) return;
            // yazı kutuya sığana kadar küçülür; ölçü %5 geniş harfle alınır (aynı yazıyı Android ve Linux daha geniş çizer)
            el.kart.classList.add('mt-olcum');
            const tasiyor = () => gor.lastChild.getBoundingClientRect().right - gor.firstChild.getBoundingClientRect().left > gor.clientWidth + 1 || gor.offsetHeight + gor.nextSibling.offsetHeight + 10 > q.h;
            for (let k = 1; k > 0.4; k -= 0.04) { el.kart.style.setProperty('--f', Math.max(22, f * k) + 'px'); if (!tasiyor()) break; }
            for (let y = sinirla(f * 0.42, 15, 58); y >= 14; y -= 0.5) { el.yazi.style.fontSize = y + 'px'; if (el.yazi.scrollWidth <= el.yazi.clientWidth + 1 && el.yazi.offsetHeight < y * 2.6) break; }
            el.kart.classList.remove('mt-olcum');
        }
    }
    function yaziDegis(metin) { kartYazi = metin; if (el.yazi) { el.yazi.classList.toggle('vurgu', !!metin); el.yazi.textContent = metin || M.metin(T.soru); if (metin) oynat(el.yazi, [{ transform: 'scale(1.18)' }, { transform: 'none' }], 320); } }

    // ---------------------------------------------------------------- çiçekler: yanıtlar
    function cicekCiz() {
        const S = T.soru;
        el.alt.replaceChildren();
        const kayma = S.a + S.b + T.no;                                                                    // renk yanıtla ilgili ipucu vermesin
        cicekler = S.secenek.map((n, i) => {
            const q = L.cicek[i], renk = (i + kayma) % 4, k = q.d / 160;
            const b = yer(h('button', 'mt-cicek mt-c' + renk, { type: 'button', 'aria-label': n + ' yazan ' + CICEK_ADI[renk] + ' çiçek', 'data-sayi': n }), { left: q.x - q.d / 2, top: q.y - q.d / 2, width: q.d, height: q.d });
            const sap = nokta(q.d / 2, q.d / 2, 'mt-sap'), bas = nokta(q.d / 2, q.d / 2, 'mt-bas');
            sap.append(parca('sap', k));
            bas.style.animationDelay = -(i * 0.7) + 's';
            const t = h('b', 'mt-no', { text: n }); t.style.fontSize = q.d * (n > 9 ? 0.4 : 0.46) + 'px';
            bas.append(yer(h('span', 'mt-duz mt-duz-cicek'), { left: -q.d * 0.48, top: -q.d * 0.48, width: q.d * 0.96, height: q.d * 0.96 }), parca('cicek_' + renk, k), t);
            b.append(sap, bas);
            if (T.denenen.has(n)) { b.disabled = true; b.classList.add('soluk'); }
            if (T.bilindi) { b.disabled = true; if (n === S.yanit) b.classList.add('dogru'); }
            if (!T.bilindi && T.ipucuVar() && n === S.yanit && asama === 'soru') b.classList.add('parla');
            basinca(b, () => cicekSec(n));
            el.alt.append(b);
            return b;
        });
        el.alt.classList.toggle('gizli', asama === 'gel' || asama === 'yok');
    }
    const cicekBul = (n) => cicekler.find((b) => +b.dataset.sayi === n);

    // ---------------------------------------------------------------- akış
    function soruBasla() {
        const S = T.soru;
        gonderim++;
        asamaYap('gel'); kilit = true; el.akti = false; bosSayi = 0;
        hazirla(); poz('uc');
        ciz();
        ses('whoosh');
        const H = M.gozler(S);
        let t = 160;
        if (!T.acik) {                                                                                     // panjur kapalı: petek arkada hazır, soru hemen gelir
            hepsi(H);
            oynat(el.govde, [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'none' }], 320);
            t = 260;
        } else {
            // petek işlemi canlandırır: ilk sayı dolar, sonra ikincisi (çıkarmada boşalır, eksik sayıda kesikli kalır)
            const adim = S.goz === 20 ? 48 : S.goz === 5 ? 170 : 85, ilk = S.op === '-' ? H.map((x) => (x ? 'a' : '')) : H.map((x) => (x === 'a' ? 'a' : ''));
            const yol = [];
            ilk.forEach((x, i) => { if (x) { soruda(() => { gozYap(i, 'a', 0, true); if (i % 2 === 0 || S.goz === 5) ses('pop'); onlukGoster(true); }, t); yol.push(gozNokta(i)); t += adim; } });
            t += 200;
            const ikinci = H.map((x, i) => [x, i]).filter(([x]) => x && x !== 'a'); if (S.op === '-') ikinci.reverse();
            ikinci.forEach(([x, i], j) => { soruda(() => { gozYap(i, x, 0, true); if (j % 2 === 0 || S.goz === 5) ses(x === 'x' ? 'flip' : 'pop'); onlukGoster(true); }, t); yol.push(gozNokta(i)); t += adim * 1.15; });
            const uclar = [yol[0], yol[Math.floor(yol.length / 2)], yol[yol.length - 1]].filter(Boolean);
            vizUc(uclar, t + 260, 60);
            t += 180;
        }
        soruda(() => {
            el.alt.classList.remove('gizli');
            cicekler.forEach((b, i) => oynat(b, [{ transform: 'translateY(46px) scale(.3)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 380, { delay: i * 60, fill: 'backwards' }));
        }, Math.max(60, t - 160));
        soruda(sor, t + 120);
    }
    function sor() {
        asamaYap('soru'); kilit = false;
        const S = T.soru;
        poz('bekle');
        el.duyuru.textContent = M.okunus(S);
        const okunuyor = soyle(M.okunus(S));
        if (seviye === 1 && T.no === 0 && !T.sayilan.length) ogret(okunuyor ? 1900 : 0);              // soru okunurken sayma sesi araya girmesin
        else bosta(T.no === 0 ? 3600 : 0);
    }
    /** İlk soruda el, gözleri kendisi sayar, sonra doğru sayılı çiçeği gösterir. */
    function ogret(bekle) {
        ogretiyor = true;
        const L_ = M.sayilacak(T.soru);
        L_.forEach((i, j) => {
            soruda(() => { if (ogretiyor) elGoster(gozler[i].kok); }, bekle + 650 + j * 950);
            soruda(() => { if (ogretiyor) gozSay(i); }, bekle + 1150 + j * 950);
        });
        soruda(() => { if (ogretiyor) elGoster(cicekBul(T.soru.yanit)); }, bekle + 800 + L_.length * 950);
    }
    function ogretBitir() { if (ogretiyor) { ogretiyor = false; elGizle(); } }

    // ---------------------------------------------------------------- petekte saymak
    function gozSay(i) {
        const n = T.say(i);
        if (!n) return 0;
        rakam[i] = n; ses('pop'); soyle(M.sayiSoz(n));
        gozBoya(i);
        const g = gozler[i];
        oynat(g.rakam, [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.35)', offset: 0.6 }, { transform: 'translate(-50%,-50%)' }], 280);
        oynat(g.ic, [{ transform: 'none' }, { transform: 'scale(1.13)' }, { transform: 'none' }], 280);
        if (n === M.sayilacak(T.soru).length) cicekler.forEach((b, k) => { if (!b.disabled) oynat(b, [{ transform: 'none' }, { transform: 'translateY(-10px)' }, { transform: 'none' }], 360, { delay: 260 + k * 70 }); });
        return n;
    }
    function gozDokun(i) {
        if (asama !== 'soru' && asama !== 'say') return;
        ogretBitir();
        if (!kilit && gozSay(i)) { elGizle(); bosta(); return; }
        oynat(gozler[i].ic, [{ transform: 'none' }, { transform: 'scale(.9)' }, { transform: 'scale(1.06)' }, { transform: 'none' }], 300);
        if (!kilit) { ses('flip'); bosta(); }
    }
    function panjurAc() {
        if (T.acik || (kilit && asama !== 'dogru' && asama !== 'say')) return;
        T.kapakAc(); ses('whoosh'); elGizle();
        el.kovan.querySelectorAll('.mt-panjur').forEach((p) => { p.classList.add('acik', 'kayar'); p.disabled = true; });
        el.kovan.querySelectorAll('.mt-anlat').forEach((p) => { p.disabled = false; });
        gozler.forEach((_, i) => gozBoya(i));
        if (document.activeElement && document.activeElement.classList.contains('mt-panjur')) el.kok.focus({ preventScroll: true });
        soruda(() => onlukGoster(true), sakin ? 0 : 380);
        bosta();
    }
    /** 20'lik petekte dokununca (panjur açıksa): kalanlar 1'den sayılır, kart işlemi küçültür (8 + 5 → 10 + 3). Yanlış sayılmaz. */
    function peteginGoster() {
        if (kilit || asama !== 'soru') return;
        ogretBitir(); elGizle();
        const S = T.soru, O = M.onlukla(S), H = M.gozler(S), dolu = H.filter((x) => x === 'a' || x === 'b').length;
        ses('pop');
        if (O) { yaziDegis(O.metin); soyle(O.soz); }
        H.forEach((x, i) => { if ((x === 'a' || x === 'b') && i >= (dolu > 10 ? 10 : 0)) soruda(() => { if (kilit) return; rakam[i] = i % 10 + 1; gozBoya(i); oynat(gozler[i].ic, [{ transform: 'none' }, { transform: 'scale(1.14)' }, { transform: 'none' }], 260); }, 120 + (i % 10) * 110); });
        bosta();
    }

    // ---------------------------------------------------------------- yanıt
    function cicekSec(n) {
        if (kilit) return;
        const b = cicekBul(n), r = T.sec(n);
        ogretBitir(); elGizle();
        if (r === 'dogru') { dogru(b); return; }
        if (r !== 'yanlis') return;
        kilit = true; asamaYap('say');
        cb.onWrong();
        b.disabled = true; b.classList.add('soluk', 'sallan');
        el.kok.classList.add('anlatiyor');
        poz('dusun');
        const kapaliydi = !T.acik;
        if (kapaliydi) panjurAc();
        sonra(() => anlat(), kapaliydi ? 650 : 480);
    }
    /** Yanlışta petek işlemi adım adım yapar, sonra soru yeniden açılır. */
    function anlat() {
        const S = T.soru, A = M.anlat(S), H = M.gozler(S), adim = S.goz === 5 ? 520 : A.adim.length > 7 ? 330 : 420;
        T.sayimiSil();
        hepsi(A.bas, A.bas.map((_, i) => (A.etiket && A.etiket[0] === i ? A.etiket[1] : '')));
        yaziDegis('');
        const bitir = () => {
            el.kok.classList.remove('anlatiyor');
            asamaYap('soru'); kilit = false;
            hepsi(H);                                                                                      // sayılar kalır, sorulan gözler yine kesikli olur
            T.sayilan = M.sayilacak(S);
            poz('bekle');
            if (T.ipucuVar()) { const d = cicekBul(S.yanit); if (d) d.classList.add('parla'); }
            soyle(M.okunus(S));
            bosta();
        };
        const yap = (j) => {
            const a = A.adim[j];
            if (!a) { soruda(bitir, 500); return; }
            gozYap(a.i, a.hal, a.sayi, true);
            ses(a.hal === 'x' ? 'flip' : 'pop');
            onlukGoster(true);
            let ms = a.hal === 'a' && S.op === '-' ? adim * 0.75 : adim;
            if (a.soz && soyle(M.sayiSoz(a.sayi))) ms = Math.max(ms, M.sozSure(a.sayi));                   // Türkçe ses yoksa hızlı geçer
            if (A.ara && j + 1 === A.ara.sonra) { soruda(() => { yaziDegis(A.ara.metin); ses('star'); }, ms * 0.6); ms += 750; }
            soruda(() => yap(j + 1), ms);
        };
        soruda(() => yap(0), A.etiket || S.op === '-' ? 620 : 260);
    }
    function dogru(cicek) {
        const S = T.soru, son = T.no + 1 >= M.SORU;
        kilit = true; asamaYap('dogru'); el.akti = false;
        cicekler.forEach((b) => { b.disabled = true; b.classList.remove('parla'); });
        cb.onCorrect();
        // Bölümün son sorusu: yıldız HEMEN yazılır; çocuk gösteri sırasında çıksa da yitmez (motor sonunda aynı değeri yazar, yeniden sayılmaz)
        if (son) { try { Progress.setLevelStars(id, seviye, GameEngine.calculateStars()); } catch (e) { console.warn('Yıldız erken yazılamadı:', e); } }
        soyle('Evet, ' + M.sayiSoz(S.yanit) + '!');
        el.duyuru.textContent = 'Doğru: ' + S.yanit;
        cicek.classList.add('dogru'); poz('sevin');
        const q = orta(cicek);
        try { const r = cicek.getBoundingClientRect(); Particles.sparkle(r.left + r.width / 2, r.top + r.height / 2, 8); } catch (e) { /* süs */ }
        // sayı çiçekten soru işaretinin yerine uçar
        const y = orta(el.sor), u = yer(h('b', 'mt-ucan-sayi', { text: S.yanit }), { left: q.x, top: q.y });
        el.ucan.append(u);
        oynat(u, [{ transform: 'translate(-50%,-50%) scale(1.3)' }, { transform: 'translate(-50%,-50%) translate(' + (y.x - q.x) + 'px,' + (y.y - q.y) + 'px) scale(1)' }], 380, { fill: 'forwards' });
        soruda(() => { u.remove(); el.sor.querySelector('b').textContent = S.yanit; el.sor.classList.add('dolu'); oynat(el.sor, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 260); }, sakin ? 30 : 380);
        // panjur açılır, eksik gözler dolar, bal kavanoza akar
        const kapaliydi = !T.acik;
        if (kapaliydi) panjurAc();
        rakam = rakam.map(() => ''); hal.forEach((_, i) => gozBoya(i));
        let t = kapaliydi ? 620 : 260;
        const eksik = hal.map((x, i) => (x === 'o' ? i : -1)).filter((i) => i >= 0);
        eksik.forEach((i, j) => soruda(() => { gozYap(i, S.bos === 'a' ? 'a' : 'b', 0, true); ses('pop'); }, t + j * 70));
        if (eksik.length) t += eksik.length * 70 + 260;
        soruda(() => { onlukGoster(true); balAk(); }, t);
        soruda(kavanozDoldur, t + 620);
        soruda(() => { if (T.ileri()) soruBasla(); else gosteri(); }, t + (son ? 1300 : 1500));
    }
    /** Bütün dolu gözlerden birer damla kavanoza uçar. */
    function balAk() {
        const bul = (h) => hal.map((x, i) => (x && h.includes(x) ? i : -1)).filter((i) => i >= 0), kalan = bul('ab'), dolu = kalan.length ? kalan : bul('x');   // 5 − 5: petek boş, bal çekilen gözlerden akar
        const q = L.kavanoz, kx = L.sol + q.x, ky = q.y - 128 * q.k, ara = Math.min(45, 420 / Math.max(1, dolu.length));
        ses('whoosh');
        vizUc([{ x: q.x, y: q.y - 60 * q.k }], 1200);
        dolu.forEach((i, j) => {
            const p = gozNokta(i), x = p.x + L.sol, d = nokta(x, p.y), a = (p.y + ky) / 2 - Math.abs(kx - x) * 0.22 - 40 * L.u;
            soruda(() => {
                gozYap(i, '', 0, true);
                if (sakin) return;
                d.append(parca('damla', Math.max(0.42, L.k * 0.8))); el.ucan.append(d);
                oynat(d, [{ transform: 'translate(0,0) scale(.5)' }, { transform: 'translate(' + (kx - x) * 0.5 + 'px,' + (Math.max(20, a) - p.y) + 'px) scale(1)', offset: 0.5, easing: 'ease-in' }, { transform: 'translate(' + (kx - x) + 'px,' + (ky - p.y) + 'px) scale(.7)', opacity: 1, offset: 0.94 }, { transform: 'translate(' + (kx - x) + 'px,' + (ky + 20 * q.k - p.y) + 'px) scale(.5)', opacity: 0 }], 560, { easing: 'ease-out', fill: 'forwards' });
                sonra(() => d.remove(), 580);
            }, j * ara);
        });
        if (L.kat === 2) soruda(() => onlukGoster(), 60);
    }

    // ---------------------------------------------------------------- bölüm sonu: kavanoz kapanır, rafa girer
    function gosteri() {
        gonderim++; asamaYap('gosteri'); kilit = true;
        elGizle();
        poz('sevin');
        soyle('Kavanoz doldu!'); el.duyuru.textContent = 'Kavanoz doldu!';
        gosteriKur(true);
        ses('star');
        sonra(() => cb.onComplete(), GOSTERI);
    }
    function gosteriKur(canli) {
        const { E, H, u, duz, sol } = L, basik = duz === 'basik', n = M.BOLUMLER.length;
        el.kok.classList.add('mt-gosteride');
        el.kart = null; [el.kovan, el.alt, el.ust, el.ucan, el.kavanoz].forEach((e) => e.replaceChildren());
        const rafEn = Math.min(E - 24, 900 * u, basik ? 640 * u : 1e4), ge = rafEn / n, rk = Math.min((ge * 0.86) / 118, 0.9 * u), rafY = H - (basik ? Math.max(42, 45 * u) : 58 * u), jy = rafY - 150 * rk - (basik ? 8 : 24) * u;
        // büyük kavanoz ile çevresinde dönen Vız ekranda kalır, yazıya binmez; basık ekranda yazı yanda durur
        const yaziF = sinirla((basik ? E * 0.4 : E) * 0.085 * (basik ? 1.2 : 1), 24, 52 * u), ustu = basik ? 4 : yaziF * 1.25 + 14, buyuk = Math.min((jy - ustu) / 196, (E * 0.62) / 128, 2.8 * u), jx = basik ? E * 0.3 : E / 2;
        const x0 = (E - rafEn) / 2;
        el.ust.append(yer(h('b', 'mt-doldu', { text: 'Kavanoz doldu!' }), { left: basik ? E * 0.68 : E / 2, top: basik ? jy * 0.45 : Math.max(8, (jy - 196 * buyuk - yaziF * 1.25) * 0.6), fontSize: yaziF + 'px' }));
        // raf: her bölüm bir kavanoz
        const raf = yer(h('div', 'mt-raf'), { left: x0 - 10, top: rafY, width: rafEn + 20, height: 18 * u }); el.kavanoz.append(raf);
        for (let i = 1; i <= n; i++) {
            const dolu = i === seviye || Progress.getLevelStars(id, i) > 0, d = nokta(x0 + ge * (i - 0.5), rafY + 4 * u, 'mt-rafta' + (dolu ? '' : ' bos'));
            d.append(parca(dolu ? 'kavanoz_dolu' : 'kavanoz_bos', rk)); if (dolu) d.append(parca('kapak_bez', rk));
            d.append(yer(h('span', 'mt-duz mt-duz-rafta'), { left: -40 * rk, top: -118 * rk, width: 80 * rk, height: 118 * rk }));
            el.kavanoz.append(d, yer(h('span', 'mt-rafno', { text: i }), { left: x0 + ge * (i - 0.5), top: rafY + 19 * u + 2, fontSize: Math.max(14, 20 * u) + 'px' }));
            if (canli && i === seviye) oynat(d, [{ transform: 'translateY(' + -40 * u + 'px) scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }], 460, { delay: 1150, fill: 'backwards' });
        }
        const J = kavanozYap(buyuk, M.SORU), kp = nokta(0, 0, 'mt-kapak');
        J.kok.querySelectorAll('.mt-centik').forEach((c) => c.remove());
        yer(J.kok, { left: jx, top: jy }); J.kok.classList.add('mt-buyuk');
        kp.append(parca('kapak_bez', buyuk)); J.kok.append(kp); el.kavanoz.append(J.kok);
        if (canli) {
            const q = L.kavanoz;
            oynat(J.kok, [{ transform: 'translate(' + (q.x - jx) + 'px,' + (q.y - jy) + 'px) scale(' + q.k / buyuk + ')' }, { transform: 'scale(1.06)', offset: 0.7 }, { transform: 'none' }], 620);
            oynat(kp, [{ transform: 'translateY(' + -170 * buyuk + 'px) rotate(-14deg)', opacity: 0 }, { transform: 'translateY(' + -170 * buyuk + 'px) rotate(-14deg)', opacity: 1, offset: 0.55 }, { transform: 'translateY(6px)', offset: 0.88 }, { transform: 'none', opacity: 1 }], 1050, { fill: 'backwards', easing: 'ease-in' });
            sonra(() => { ses('tap'); try { const r = el.kok.getBoundingClientRect(); Particles.sparkle(r.left + sol + jx, r.top + jy - 120 * buyuk, 12); } catch (e) { /* süs */ } }, 980);
        }
        // Vız kavanozun çevresinde döner
        const vk = buyuk * 0.66, q = (L.viz = { x: Math.max(70 * vk, jx - 112 * buyuk), y: jy - 86 * buyuk, k: vk }), dx = Math.min(E - 70 * vk, jx + 112 * buyuk) - q.x;
        vizCiz();
        if (!sakin) oynat(el.vizic, [{ transform: 'none' }, { transform: 'translate(' + dx * 0.5 + 'px,' + -34 * buyuk + 'px)' }, { transform: 'translate(' + dx + 'px,0)' }, { transform: 'translate(' + dx * 0.5 + 'px,' + -34 * buyuk + 'px)' }, { transform: 'none' }], 2600, { iterations: Infinity, easing: 'linear' });
    }

    // ---------------------------------------------------------------- gösteren el: çocuk durunca sıradaki işi gösterir
    function bosta(ms) {
        if (bostaT) iptal(bostaT);
        bostaT = 0;
        if (asama !== 'soru' || kilit || ogretiyor) return;
        bostaT = soruda(() => { bostaT = 0; yolGoster(); }, ms || (seviye < 5 ? 8000 : 12000));
    }
    function yolGoster() {
        const S = T.soru;
        if (!T.acik) { elGoster(el.kovan.querySelector('.mt-panjur')); return; }
        if (S.goz === 20) { if (!bosSayi++) { peteginGoster(); return; } elGoster(cicekBul(S.yanit)); return; }
        const i = M.sayilacak(S).find((x) => !T.sayilan.includes(x));
        elGoster(i !== undefined ? gozler[i].kok : cicekBul(S.yanit));
    }
    function elGoster(hedef) {
        if (!hedef) return;
        const q = orta(hedef), k = sinirla(L.u * 1.05, 0.8, 1.7);
        el.el.replaceChildren(h('span', 'mt-halka'), parca('el', k)); el.el.hidden = false;
        yer(el.el, { left: q.x, top: q.y + q.h * 0.12 });
        elAcik = true;
    }
    function elGizle() { if (el.el) el.el.hidden = true; elAcik = false; }

    // ---------------------------------------------------------------- klavye
    const odaklar = () => [...el.kok.querySelectorAll('button:not(:disabled):not([hidden])')].filter((b) => b.offsetParent && !b.classList.contains('acik') && getComputedStyle(b).visibility !== 'hidden');
    function tus(o) {
        if (!el.kok || o.ctrlKey || o.altKey || o.metaKey || document.querySelector('dialog[open]')) return;
        const hedef = o.target;
        if (hedef && hedef !== document.body && !el.kok.contains(hedef)) return;
        const dugmede = hedef && hedef.tagName === 'BUTTON';
        if (/^\d$/.test(o.key)) {
            if (kilit || o.repeat) return;
            klavyeMi(true); o.preventDefault();
            if (tamponT) iptal(tamponT);
            tampon += o.key;
            const uyan = T.soru.secenek.map(String), t = tampon, uzun = uyan.some((x) => x !== t && x.startsWith(t));
            if (uyan.includes(t) && !uzun) { tampon = ''; cicekSec(+t); return; }
            if (!uzun) { tampon = ''; return; }
            tamponT = soruda(() => { const x = tampon; tampon = ''; if (uyan.includes(x)) cicekSec(+x); }, 900);
            return;
        }
        if (o.key.startsWith('Arrow')) {
            const D = odaklar(); if (!D.length) return;
            klavyeMi(true); o.preventDefault();
            const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[o.key];
            const b = D.includes(document.activeElement) ? document.activeElement : null;
            if (!b) { (cicekler.find((x) => !x.disabled) || D[0]).focus({ preventScroll: true }); return; }
            const a = orta(b);
            let en = null, puan = 1e9;
            D.forEach((e) => { if (e === b) return; const q = orta(e), dx = q.x - a.x, dy = q.y - a.y, ileri = dx * yon[0] + dy * yon[1], yan = Math.abs(dx * yon[1]) + Math.abs(dy * yon[0]); if (ileri > 6 && yan < ileri * 1.6 && ileri + yan * 2.4 < puan) { puan = ileri + yan * 2.4; en = e; } });
            if (en) en.focus({ preventScroll: true });
            return;
        }
        if (o.key === 'Tab') { klavyeMi(true); return; }
        if ((o.key === ' ' || o.key === 'Enter') && !dugmede && !o.repeat) {
            klavyeMi(true); o.preventDefault();
            if (kilit) return;
            if (!T.acik) { panjurAc(); return; }
            const i = T.soru.goz <= 10 ? M.sayilacak(T.soru).find((x) => !T.sayilan.includes(x)) : undefined;
            if (i !== undefined) gozDokun(i); else (cicekler.find((x) => !x.disabled) || el.kok).focus({ preventScroll: true });
        }
    }

    return { id, levels, init, destroy };
})();
