/* ============================================
   OYUN: Boyama — boya masası
   --------------------------------------------
   Galeriden resim seçilir, kalem seçilir, dokunulan bölgeye boya dokunulan yerden yayılır; bütün bölgeler dolunca resim canlanır.
   20 resim, üç zorluk (4-6, 7-12, 13+ bölge). Doğru-yanlış, süre, kaybetme yok. Serbest çizim Tuval'dedir.
   Kural, bölge bulma, yerleşim, kayıt: boyama-motor.js (DOM'suz) · görünüş: css/boyama.css · resimler: assets/images/oyun/boyama/r/<ad>.json (Blender'dan: tools/blender/oyunlar/boyama*.py)
   Kâğıt üst üste tuvaldir: renk (boya × gölge), çizgi, ön (canlanan kahraman), üst (onun önünde duran), ipucu. Yalnız açılan resmin dosyası iner.
   Boyananlar kendiliğinden saklanır (localStorage 'boyama_resimler'; js/auth.js GAME_SAVE_KEYS'te: Google hesabıyla taşınır, çocuk değişince silinir). Yıldız son bölge dolduğu ANDA yazılır: araç çubuğundaki on nokta
   eski on resmin yeridir, yeni on resim aynı noktaları paylaşır (BoyamaMotor.bolum); motorun seviye penceresi hiç açılmaz.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.BoyamaMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'boyama');
        location.replace(location.pathname + '?oyun=boyama');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global BoyamaMotor, OyunGorsel, OyunOku */

const Boyama = (() => {
    const id = 'boyama', M = BoyamaMotor, KAYIT = 'boyama_resimler';
    const levels = Array.from({ length: 10 }, () => ({}));
    const MUREKKEP = '#1B2440', KAGIT = '#FFFEFA', YAYILMA = 420;     // ms: boya dokunulan yerden bölgenin ucuna bu sürede varır
    const BOSTA = 8000;                                               // ms: dokunmayan çocuğa ne yapacağı yeniden gösterilir
    const GOSTERI = 3000, SIRA_BEKLE = 8000;                          // canlanma süresi · kendiliğinden sıradaki resme geçiş
    const PERDE = 500, PERDE_PAY = 40, TAZE = 400;                    // ms, px: çift dokunuş payı (bkz. fazla) · ms: yeni çıkan "sıradaki" düğmesine yanlışlıkla basılmaz

    let kap = null, cb = null, el = {}, gozcu = null, dinle = [], zaman = new Set(), oturum = 0, G = null;
    let kayit = M.kayitCoz(null), ekran = 'galeri', resim = null, R = null, O = null, golge = null, yer = null, kalem = 1, gecis = false, elAnim = [], bostaT = 0, siraT = 0, odak = -1, kare = 0, denendi = false, acilis = 0;
    let tiklanan = null, perde = null, yutuldu = false, siraTaze = 0;  // ekranı değiştiren dokunuşun yeri · değişen ekranın kapısı
    const parmak = new Map(), tasinan = new Map(), yayilan = new Map(), dosya = new Map(); // pointerId → son bölge · pointerId → sürüklenen kalem · bölge → akan boya · resim adı → inen dosya

    // ---------------------------------------------------------------- küçük yardımcılar
    function h(ad, ozellik, ...cocuk) {
        const e = document.createElement(ad);
        for (const k in ozellik || {}) { const v = ozellik[k]; if (v === null || v === undefined || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
        cocuk.flat().forEach((c) => { if (c) e.append(c); });
        return e;
    }
    const sakin = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    function sonra(f, ms) { const o = oturum, t = setTimeout(() => { zaman.delete(t); if (o === oturum && kap) f(); }, ms); zaman.add(t); return t; }
    function vazgec(t) { clearTimeout(t); zaman.delete(t); }
    const dinleyici = (hedef, ad, f, a) => { hedef.addEventListener(ad, f, a); dinle.push(() => hedef.removeEventListener(ad, f, a)); };
    const ikon = (ad, sinif) => { const r = h('img', { class: sinif, alt: '', draggable: 'false' }); r.onerror = () => r.remove(); r.src = OyunGorsel.yol('ortak', ad); return r; };
    const koy = (e, q) => Object.assign(e.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' });
    const kat = () => Math.min(2, window.devicePixelRatio || 1);
    /** Çizgi simgeleri: düğmelerin üstünde, resim inmese de görünür. */
    const SIMGE = {
        galeri: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
        geri: '<path d="M9 6 4 11l5 5"/><path d="M4.5 11H14a5.5 5.5 0 0 1 0 11h-3" transform="translate(0 -2)"/>',
        bastan: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.8V8.5h4.8"/>',
        ileri: '<path d="M4 12h15M13 5.5 19.5 12 13 18.5"/>',
    };
    function simge(ad) { const d = document.createElement('span'); d.className = 'by-simge'; d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + SIMGE[ad] + '</svg>'; return d; }

    // ---------------------------------------------------------------- kayıt
    function oku() { try { return M.kayitCoz(localStorage.getItem(KAYIT)); } catch (e) { return M.kayitCoz(null); } }
    function sakla() {
        if (O && resim) { const c = M.renkler(O); if (Object.keys(c).length) kayit.r[resim.ad] = c; else delete kayit.r[resim.ad]; }
        try { localStorage.setItem(KAYIT, JSON.stringify(kayit)); } catch (e) { /* depolama kapalı ya da dolu: resim bu oturumda durur */ }
    }
    const bitenler = () => M.bitmis(kayit, (b) => { try { return Progress.getLevelStars(id, b); } catch (e) { return 0; } });

    // ---------------------------------------------------------------- dosyalar
    const adres = (ad, uz) => OyunGorsel.yol(id, 'r/' + ad).split('.webp')[0] + uz + '?s=' + (window.BOYAMA_SURUM || '');
    function resimYukle(url) { return new Promise((tamam, hata) => { const r = new Image(); r.onload = () => tamam(r); r.onerror = () => hata(new Error('Resim inmedi: ' + url)); r.src = url; }); }
    /** Resmin bölgeleri ve çizgileri (bir kez iner, sonra bellekten); gölge ayrı ve isteğe bağlıdır. */
    function dosyaAl(ad) {
        if (!dosya.has(ad)) dosya.set(ad, fetch(adres(ad, '.json')).then((c) => { if (!c.ok) throw new Error('Resim dosyası inmedi: ' + ad); return c.json(); }).then((J) => yollar(M.coz(J))).catch((e) => { dosya.delete(ad); throw e; }));
        return dosya.get(ad);
    }
    function yollar(r) {
        const kapali = (H) => { const p = new Path2D(); H.forEach((P) => p.addPath(new Path2D(M.yol(P, true)))); return p; };
        const katman = (L) => { L.bolge.forEach((b) => { b.yol = kapali(b.halka); }); L.cizgi.forEach((c) => { c.yol = new Path2D(M.yol(c.P)); }); };
        katman(r); if (r.arka) katman(r.arka); if (r.on) katman(r.on);
        r.mur = { on: kapali(r.murekkep), arka: kapali(r.murekkep0) }; r.par = { on: kapali(r.parilti), arka: kapali(r.parilti0) };
        return r;
    }
    let galeriSoz = null, galeriResim = null;
    function galeriAl() { if (!galeriSoz) galeriSoz = resimYukle(adres('galeri', '.webp')).then((r) => { galeriResim = r; return r; }, () => { galeriSoz = null; return null; }); return galeriSoz; }
    /** Masa, kalem, silgi… Her açılışta yeniden bağlanır (inen resim bellekten gelir): oyundan çıkıp dönen çocuk düz çizim görmesin. */
    function resimAc() {
        if (!(window.OYUN_GORSEL || {})[id]) return;
        try { G = G || OyunGorsel.ac(id, { once: [] }); } catch (e) { G = null; return; }
        ['kalem', 'silgi', 'raf', 'masa', 'el'].reduce((s, ad) => s.then(() => G.yukle(ad)).then(() => resimGeldi(ad), () => { /* inmedi: düz çizim kalır */ }), Promise.resolve());
    }
    function resimGeldi(ad) { if (kap && el.kok) { el.kok.style.setProperty('--' + ad, `url("${OyunGorsel.yol(id, ad)}")`); el.kok.classList.add(ad + '-var'); if (ad === 'kalem') imlecYap(); } }

    // ---------------------------------------------------------------- çizim. x: tuval bağlamı, birimi çerçeve pikseli
    const birim = (x, y, o) => x.setTransform(y.s * o, 0, 0, y.s * o, y.ox * o, y.oy * o);
    /** Tek bölge: boya, akan boya, gölge. Boyasız bölgede gölge çok hafiftir (beyaz kâğıt). */
    function bolgeCiz(x, r, b, k, akan, gl) {
        x.save(); x.clip(b.yol, 'evenodd');
        const q = b.kutu, kx = Math.max(0, q.x0 - 4), ky = Math.max(0, q.y0 - 4), kw = Math.min(M.CW, q.x1 + 4) - kx, kh = Math.min(M.CH, q.y1 + 4) - ky;   // yalnız bölgenin kutusu boyanır (yavaş tablet)
        const boya = (n, renk) => { x.globalCompositeOperation = 'source-over'; x.fillStyle = renk; n(); };
        const hepsi = () => x.fillRect(kx, ky, kw, kh), renk = (n) => (n ? M.KALEM[n - 1].renk : KAGIT);
        boya(hepsi, renk(akan ? akan.eski : k));
        if (akan) boya(() => {                                        // kenarı dalgalı damla
            x.beginPath();
            for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI, u = akan.u * (1 + 0.055 * Math.sin(5 * a + akan.f) + 0.035 * Math.sin(9 * a - akan.f)); x.lineTo(akan.x + u * Math.cos(a), akan.y + u * Math.sin(a)); }
            x.fill();
        }, renk(k));
        if (gl) { x.globalCompositeOperation = 'multiply'; x.globalAlpha = k || (akan && akan.eski) ? 1 : 0.45; const o = gl.width / M.CW; x.drawImage(gl, kx * o, ky * o, kw * o, kh * o, kx, ky, kw, kh); }
        x.restore();
    }
    /** t: 1 kahramanın dışı, 2 bölge sınırı, 3 iç çizgi, 4 kahramanın iç çizgisi. Küçük ekranda çizgi ekran pikselinden ince olmaz. */
    function cizgiler(x, L, s) {
        const ic = Math.max(1.5 / s, 3.3), kalin = [0, Math.max(2.7 / s, 6.4), Math.max(2.2 / s, 5.2), ic, ic];
        x.strokeStyle = MUREKKEP; x.lineCap = x.lineJoin = 'round';
        L.forEach((c) => { if (c.t) { x.lineWidth = kalin[c.t]; x.stroke(c.yol); } });
    }
    function murekkepCiz(x, r, k) { x.fillStyle = MUREKKEP; x.fill(r.mur[k], 'evenodd'); x.fillStyle = '#FFF'; x.fill(r.par[k], 'evenodd'); }
    function boyut(c) { const o = yer.o; if (c.width !== yer.gw || c.height !== yer.gh) { c.width = yer.gw; c.height = yer.gh; } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); birim(x, yer, o); return x; }
    function renkCiz(yalniz) {
        if (!R || !yer) return;
        const x = el.renk.getContext('2d');
        if (yalniz === undefined) boyut(el.renk); else birim(x, yer, yer.o);
        R.bolge.forEach((b) => { if (yalniz === undefined || yalniz === b.i) bolgeCiz(x, R, b, O.c[b.i], yayilan.get(b.i), golge); });
    }
    function cizgiCiz() { if (!R || !yer) return; const x = boyut(el.cizgi); cizgiler(x, R.cizgi, yer.s); murekkepCiz(x, R, 'arka'); murekkepCiz(x, R, 'on'); }
    function hepsiniCiz() { renkCiz(); cizgiCiz(); }
    /** Akan boya: yalnız akan bölgeler yeniden çizilir. */
    function akit() {
        kare = 0;
        if (!kap || !R) { yayilan.clear(); return; }
        const t = performance.now();
        yayilan.forEach((a, i) => {
            const u = Math.min(1, (t - a.t0) / YAYILMA); a.u = a.R * (1 - Math.pow(1 - u, 2.2)) + 14; a.f = u * 5;
            if (u >= 1) yayilan.delete(i);
            renkCiz(i);
        });
        if (yayilan.size) kare = requestAnimationFrame(akit);
    }
    function yay(i, x, y, eski) {
        const k = R.bolge[i].kutu;
        if (sakin() || document.hidden) { yayilan.delete(i); renkCiz(i); return; }
        yayilan.set(i, { eski, x, y, u: 14, f: 0, t0: performance.now(), R: 1.12 * Math.max(...[[k.x0, k.y0], [k.x1, k.y0], [k.x0, k.y1], [k.x1, k.y1]].map((p) => Math.hypot(p[0] - x, p[1] - y))) });
        if (!kare) kare = requestAnimationFrame(akit);
    }

    // ---------------------------------------------------------------- çift dokunan çocuk: ekran değişirken gelen ikinci basış yeni ekrana sayılmaz
    const yeri = (e, o) => { const k = e.getBoundingClientRect(); return { k, x: o ? o.clientX : k.left + k.width / 2, y: o ? o.clientY : k.top + k.height / 2 }; };
    /** Ekran şimdi değişti (ya da resmi yeni geldi). y: değiştiren dokunuşun yeri; klavyeyle değiştiyse yoktur, yalnız tuşlar beklenir. */
    function perdeKur(y) { const t = performance.now(); perde = { yer: y, son: t + PERDE, en: t + 2.4 * PERDE }; }
    /** Yeni ekranı görmeden gelen basış mı? Yalnız az önceki düğmenin yeri ve parmağın 40 px çevresi kapalıdır: başka yere hızla dokunan çocuk beklemez. Durmadan dokunana süre biraz uzar. */
    function fazla(o) {
        const t = o.timeStamp, x = o.clientX, y = o.clientY, q = perde && perde.yer;                  // olayın kendi saati: yavaş tablette geç işlense de doğru ölçülür
        if (o.repeat || (t < siraTaze && el.sira.contains(o.target))) return true;
        if (!perde || t >= perde.son) return false;
        if (o.type !== 'keydown' && !(q && ((x >= q.k.left && x <= q.k.right && y >= q.k.top && y <= q.k.bottom) || Math.hypot(x - q.x, y - q.y) <= PERDE_PAY))) return false;
        perde.son = Math.min(perde.en, t + PERDE);
        return true;
    }
    const yut = (o) => { o.preventDefault(); o.stopPropagation(); };

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        kap = alan; cb = geriler; kayit = oku(); ekran = 'galeri'; resim = null; denendi = Object.keys(kayit.r).length > 0;
        el = {};
        el.galeri = h('div', { class: 'by-galeri' }); el.boya = h('div', { class: 'by-boya', hidden: '' });
        el.canli = h('p', { class: 'by-gizli', role: 'status', 'aria-live': 'polite' });
        el.el = h('div', { class: 'by-el', 'aria-hidden': 'true', hidden: '' }, h('i'));
        el.ucan = h('div', { class: 'by-ucan', 'aria-hidden': 'true', hidden: '' }, h('i'));
        el.kok = h('div', { class: 'by-kap', tabindex: '-1' }, h('div', { class: 'by-masa', 'aria-hidden': 'true' }), el.galeri, el.boya, el.ucan, el.el, el.canli);
        kap.replaceChildren(el.kok);
        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) { yayilan.clear(); renkCiz(); sayimDur(); parmak.clear(); tasimaBitir(); } else bostaKur(); });
        dinleyici(window, 'pagehide', () => sakla());
        dinleyici(document, 'keydown', (o) => {
            el.kok.dataset.giris = 'tus';
            if ((o.key === 'Enter' || o.key === ' ') && el.kok.contains(o.target) && fazla(o)) { yut(o); return; }
            if (ekran === 'boya' && (o.ctrlKey || o.metaKey) && !o.shiftKey && o.key.toLowerCase() === 'z') { o.preventDefault(); geriAl(); }
        }, true);
        dinleyici(el.kok, 'pointerdown', (o) => { el.kok.dataset.giris = 'parmak'; elGizle(); bostaKur(); yutuldu = fazla(o); if (yutuldu) yut(o); }, true);
        dinleyici(el.kok, 'click', (o) => {                           // bütün düğmeler tıklamayla çalışır: tek kapı burasıdır (detail 0: klavye, ekran okuyucu)
            if (yutuldu && o.detail) { yutuldu = false; yut(o); return; }
            const b = o.target.closest('button'); tiklanan = o.detail && b ? yeri(b, o) : null;
        }, true);
        if (window.ResizeObserver) { gozcu = new ResizeObserver(() => boyutla()); gozcu.observe(el.kok); } else dinleyici(window, 'resize', boyutla);
        tiklanan = yeri(el.kok);                                      // sitedeki oyun kartına çift dokunan çocuk galeriyi görmeden resim açmasın: ilk anda her yer kapalı
        resimAc(); galeriKur(); boyaKur(); galeriAc();
        el.kok.focus({ preventScroll: true });
    }
    function destroy() {
        if (kap && O) sakla();
        oturum++;
        zaman.forEach(clearTimeout); zaman.clear();
        dinle.forEach((f) => f()); dinle = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (kare) { cancelAnimationFrame(kare); kare = 0; }
        elGizle(); parmak.clear(); tasinan.clear(); yayilan.clear();
        if (window.OyunOku) OyunOku.sus();
        if (kap) kap.replaceChildren();
        kap = null; el = {}; R = O = golge = yer = resim = perde = tiklanan = null; gecis = yutuldu = false; siraTaze = 0;
    }
    function boyutla() {
        if (!kap || !el.kok || !el.kok.clientWidth || !el.kok.clientHeight) return;
        if (ekran === 'galeri') galeriYerles(); else boyaYerles();
        elGizle();
    }

    // ---------------------------------------------------------------- galeri
    function galeriKur() {
        el.baslik = h('div', { class: 'by-baslik' }, h('p', { text: 'Boyamak istediğin resmi seç!' }), OyunOku.dugme(() => 'Boyamak istediğin resmi seç!', 'by-oku'));
        el.kartlar = M.RESIM.map((r) => {
            const c = h('canvas', { 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'by-kart', 'data-ad': r.ad }, h('span', { class: 'by-kart-kagit' }, c), h('span', { class: 'by-kart-ad', 'aria-hidden': 'true', text: r.isim }));
            b.addEventListener('click', () => { ses('tap'); resimAcil(r); });
            return { r, b, c };
        });
        el.galeri.append(el.baslik, h('div', { class: 'by-kartlar' }, el.kartlar.map((k) => k.b)));
        el.baslik.querySelector('.by-oku').addEventListener('click', () => ses('tap'));
    }
    function galeriAc() {
        sirayiKapat(); vazgec(bostaT); if (O) sakla();
        ekran = 'galeri'; resim = R = O = golge = null; gecis = false; acilis++; yayilan.clear(); parmak.clear(); tasimaBitir(); canliBitir(); perdeKur(tiklanan);
        el.boya.hidden = true; el.galeri.hidden = false; el.kok.dataset.ekran = 'galeri';
        galeriYerles(true);
        OyunOku.sus(); sonra(() => { if (ekran === 'galeri') OyunOku.soyle('Boyamak istediğin resmi seç!'); }, 500);
        bostaKur();
    }
    let sonGaleri = '';
    function galeriYerles(hepsi) {
        const E = el.kok.clientWidth, Y = el.kok.clientHeight; if (!E || !Y) return;
        const g = M.galeri(E, Y), im = [E, Y, kat()].join(); if (!g || (!hepsi && im === sonGaleri)) return;
        sonGaleri = im;
        const bit = bitenler();
        el.baslik.hidden = !g.baslik; el.baslik.style.height = g.baslik + 'px'; el.kok.style.setProperty('--kart', g.b + 'px'); el.galeri.classList.toggle('adli', !!g.yazi);
        el.kartlar.forEach((k, i) => {
            koy(k.b, { x: g.yer[i].x, y: g.yer[i].y, w: g.b, h: g.b + g.yazi });
            const biten = bit.has(k.r.ad), boyali = !!kayit.r[k.r.ad];
            k.b.classList.toggle('bitti', biten); k.b.style.setProperty('--egim', ((i * 7) % 5 - 2) * 0.55 + 'deg');
            k.b.setAttribute('aria-label', k.r.isim + (biten ? ', boyandı' : boyali ? ', yarım' : ''));
            const y = k.b.querySelector('.by-tamam'); if (biten && !y) k.b.append(ikon('yildiz', 'by-tamam')); else if (!biten && y) y.remove();
            kartCiz(k, g.b);
        });
    }
    /** Küçük resim: boyasızsa hazır sayfadan, boyalıysa resmin kendi dosyasından. */
    function kartCiz(k, b) {
        const ic = Math.round(b * 0.9 * kat()), c = k.c, renkler = kayit.r[k.r.ad], i = M.RESIM.indexOf(k.r), no = k.no = (k.no || 0) + 1;
        c.width = c.height = ic; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        k.b.classList.add('bos'); const geldi = () => k.b.classList.remove('bos');           // resmi inene dek kart nefes alır
        const boya = (r) => {
            const s = ic / M.ASIL.b, q = M.ac(r, renkler).c; x.setTransform(s, 0, 0, s, -M.ASIL.x * s, -M.ASIL.y * s);
            r.bolge.forEach((z) => { x.fillStyle = q[z.i] ? M.KALEM[q[z.i] - 1].renk : KAGIT; x.fill(z.yol, 'evenodd'); });
            const kalin = Math.max(1.3 * kat() / s, 6); x.strokeStyle = MUREKKEP; x.lineCap = x.lineJoin = 'round';
            r.cizgi.forEach((z) => { if (z.t) { x.lineWidth = z.t > 2 ? kalin * 0.6 : kalin; x.stroke(z.yol); } });
            murekkepCiz(x, r, 'arka'); murekkepCiz(x, r, 'on');
        };
        const gecerli = () => kap && k.no === no;
        const dosyadan = () => dosyaAl(k.r.ad).then((r) => { if (gecerli()) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, ic, ic); boya(r); geldi(); } return true; }, () => { geldi(); return false; /* inmedi: adı durur */ });
        const hazirdan = (g) => { const w = g.width / 5; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(g, i % 5 * w, Math.floor(i / 5) * w, w, w, 0, 0, ic, ic); geldi(); };
        if (galeriResim) hazirdan(galeriResim); else galeriAl().then((g) => { if (!gecerli() || k.boyandi === no) return; if (g) hazirdan(g); else if (!renkler) dosyadan(); });
        if (renkler) dosyadan().then((oldu) => { if (oldu) k.boyandi = no; });
    }

    // ---------------------------------------------------------------- masa: kâğıt, kalemler, düğmeler
    function boyaKur() {
        el.renk = h('canvas'); el.cizgi = h('canvas'); el.on = h('canvas', { hidden: '' }); el.ust = h('canvas', { hidden: '' }); el.ipucu = h('canvas', { class: 'by-ipucu' });
        el.kagit = h('div', { class: 'by-kagit', tabindex: '0', role: 'application' }, el.renk, el.cizgi, el.on, el.ust, el.ipucu, h('div', { class: 'by-bekle', 'aria-hidden': 'true' }, h('i')));
        el.kagit.addEventListener('pointerdown', bas); el.kagit.addEventListener('pointermove', kay);
        ['pointerup', 'pointercancel'].forEach((ad) => el.kagit.addEventListener(ad, kalk));
        el.kagit.addEventListener('keydown', tus);
        el.kagit.addEventListener('blur', () => { odak = -1; ipucuCiz(); });
        el.kalemler = M.KALEM.map((q, i) => kalemYap(i + 1, q.ad + ' kalem', q.renk)).concat(kalemYap(M.SILGI, 'Silgi', null));
        el.raflar = h('div', { 'aria-hidden': 'true' });
        el.kutu = h('div', { class: 'by-kutu', role: 'group', 'aria-label': 'Kalemler' }, el.raflar, el.kalemler);
        const dugme = (ad, isim, f) => { const b = h('button', { type: 'button', class: 'by-dugme by-' + (ad === 'galeri' ? 'resimler' : ad), 'aria-label': isim }, simge(ad)); b.addEventListener('click', () => { f(b); }); return b; };
        el.galeriD = dugme('galeri', 'Resimler', () => { ses('tap'); const r = resim; galeriAc(); const k = el.kartlar.find((q) => q.r === r); if (k && el.kok.dataset.giris === 'tus') k.b.focus(); });
        el.geriD = dugme('geri', 'Geri al', geriAl); el.bastanD = dugme('bastan', 'Baştan başla', bastan);
        el.oku = OyunOku.dugme(() => resim && soz(resim), 'by-dugme by-dinle');
        el.arac = h('div', { class: 'by-arac' }, el.galeriD, el.geriD, el.bastanD, el.oku);
        el.sira = h('button', { type: 'button', class: 'by-sira', hidden: '' }); el.sira.addEventListener('click', () => { ses('tap'); siradakineGec(); });
        el.hata = h('button', { type: 'button', class: 'by-hata', hidden: '', 'aria-label': 'Resim gelmedi. Bir daha dene' }, ikon('tekrar', ''), h('span', { text: 'Bir daha dene' }));
        el.hata.addEventListener('click', () => { ses('tap'); if (resim) resimAcil(resim); });
        el.boya.append(el.kutu, el.kagit, el.arac, el.sira, el.hata);
        kalemSec(1, true);
    }
    const soz = (r) => r.isim + '. Kalem seç, resme dokun!';
    function kalemYap(no, isim, renk) {
        const b = h('button', { type: 'button', class: 'by-kalem' + (no ? '' : ' by-silgi'), 'data-kalem': no, 'aria-label': isim, 'aria-pressed': 'false' }, h('i'));
        if (renk) b.style.setProperty('--renk', renk);
        b.addEventListener('pointerdown', (o) => {
            if (o.button) return;
            kalemSec(no); tasinan.set(o.pointerId, { no, x: o.clientX, y: o.clientY, tasi: false });
            try { b.setPointerCapture(o.pointerId); } catch (e) { /* yakalama yoksa dokunarak seçilir */ }
        });
        b.addEventListener('pointermove', (o) => {                    // kalemi tutup resme sürükleyen çocuk: kalem parmağın ucunda gelir
            const t = tasinan.get(o.pointerId); if (!t || !O || gecis || (!t.tasi && Math.hypot(o.clientX - t.x, o.clientY - t.y) < 14)) return;
            t.tasi = true; const k = el.kok.getBoundingClientRect();
            el.ucan.hidden = false; el.ucan.classList.toggle('by-silgi', !no); if (renk) el.ucan.style.setProperty('--renk', renk); el.ucan.style.transform = `translate(${o.clientX - k.left}px, ${o.clientY - k.top}px) rotate(-24deg)`;
        });
        const birak = (o) => {
            const t = tasinan.get(o.pointerId); if (!t) return;
            tasinan.delete(o.pointerId); el.ucan.hidden = true;
            const k = el.kagit.getBoundingClientRect(); if (o.type !== 'pointerup' || !t.tasi || !O || gecis || o.clientX < k.left || o.clientX > k.right || o.clientY < k.top || o.clientY > k.bottom) return;
            if (kalem !== no) kalemSec(no, true);
            const [x, y] = nokta(o); M.vurus(O); surBoya(M.sec(R, x, y, yer.s), x, y); bostaKur();
        };
        b.addEventListener('pointerup', birak); b.addEventListener('pointercancel', birak);
        b.addEventListener('click', (o) => { if (!o.detail) kalemSec(no); });       // klavye ve ekran okuyucu; parmağınki basınca işlendi
        return b;
    }
    function tasimaBitir() { tasinan.clear(); if (el.ucan) el.ucan.hidden = true; }
    function kalemSec(no, sessiz) {
        kalem = no;
        el.kalemler.forEach((b) => { const s = +b.dataset.kalem === no; b.classList.toggle('secili', s); b.setAttribute('aria-pressed', s ? 'true' : 'false'); });
        imlecYap();
        if (sessiz) return;
        sirayiCek(); ses('tap'); OyunOku.soyle(no ? M.KALEM[no - 1].ad : 'Silgi');
    }
    /** Farede imleç eldeki kalemin kendisidir (ucu tıklanan yerdir). */
    function imlecYap() {
        if (!el.kagit) return;
        const ad = kalem ? 'kalem' : 'silgi', r = G && G.resim(ad);
        if (!r || !window.matchMedia('(pointer: fine)').matches) { el.kagit.style.cursor = ''; return; }
        const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64;
        const w = 17, y = w * r.height / r.width, bir = document.createElement('canvas'), z = bir.getContext('2d'); bir.width = w * 2; bir.height = 2 * Math.min(y, 58);
        z.drawImage(r, 0, 0, w * 2, y * 2);
        if (kalem) { z.globalCompositeOperation = 'multiply'; z.fillStyle = M.KALEM[kalem - 1].renk; z.fillRect(0, 0, bir.width, bir.height); z.globalCompositeOperation = 'destination-in'; z.drawImage(r, 0, 0, w * 2, y * 2); }
        x.translate(4, 4); x.rotate(-Math.PI / 4.6); x.shadowColor = 'rgba(20,20,40,.55)'; x.shadowBlur = 2; x.drawImage(bir, -w / 2, 0, w, bir.height / 2);
        try { el.kagit.style.cursor = `url(${c.toDataURL()}) 4 4, crosshair`; } catch (e) { el.kagit.style.cursor = 'crosshair'; }
    }
    function boyaYerles(zorla) {
        const E = el.kok.clientWidth, Y = el.kok.clientHeight;
        if (!E || !Y || (!zorla && yer && yer.E === E && yer.Y === Y && yer.dpr === kat())) return;
        const y = M.yerlesim(E, Y); if (!y) return;
        const q = y.kagit, o = Math.min(kat(), Math.sqrt(3.2e6 / (q.w * q.h)));
        yer = Object.assign(y, { o, dpr: kat(), gw: Math.round(q.w * o), gh: Math.round(q.h * o) });
        el.kok.classList.toggle('dik', y.dik); el.kok.classList.toggle('yan-arac', y.yanArac); el.kok.classList.toggle('dinlesiz', y.yanArac ? y.arac.h < 4 * y.arac.b + 30 : M.ASIL.x * y.s + y.ox < 2 * y.arac.b + 10);
        el.kok.style.setProperty('--kw', y.kalem.w + 'px'); el.kok.style.setProperty('--kh', y.kalem.h + 'px'); el.kok.style.setProperty('--arac', y.arac.b + 'px');
        koy(el.kagit, q); koy(el.kutu, y.kutu); koy(el.arac, y.yanArac ? y.arac : { x: q.x, y: q.y, w: q.w, h: y.arac.b });
        const K = y.kalem;
        el.kalemler.forEach((b, i) => { const r = Math.floor(i / K.sut), son = r === K.sat - 1 ? (K.sat * K.sut - M.N_KALEM) * (K.w + K.g) / 2 : 0; koy(b, { x: K.pay + i % K.sut * (K.w + K.g) + son, y: K.pay + r * (K.h + K.g), w: K.w, h: K.h }); });
        el.raflar.replaceChildren(...Array.from({ length: K.sat }, (_, r) => { const e = h('div', { class: 'by-raf' }); koy(e, { x: 0, y: K.pay + r * (K.h + K.g) + K.h * 0.84, w: y.kutu.w, h: K.h * 0.16 + K.g }); return e; }));
        koy(el.hata, { x: q.x + q.w / 2 - 90, y: q.y + q.h / 2 - 60, w: 180, h: 120 });
        if (gecis) canliBitir();
        yayilan.clear(); hepsiniCiz(); ipucuCiz(); if (!O) bekleyen(); else if (!el.sira.hidden) siraGoster(!el.sira.classList.contains('sayar'));
    }

    // ---------------------------------------------------------------- resim açma
    function resimAcil(r) {
        elGizle(); sirayiKapat(); vazgec(bostaT); if (O) sakla();
        ekran = 'boya'; resim = r; R = O = golge = null; gecis = false; odak = -1; acilis++; parmak.clear(); tasimaBitir(); yayilan.clear(); canliBitir();
        el.galeri.hidden = true; el.boya.hidden = false; el.hata.hidden = true; el.kok.dataset.ekran = 'boya';
        el.kagit.setAttribute('aria-label', r.isim + ' resmi. Ok tuşlarıyla bölge seç, Enter ile boya.');
        el.kagit.classList.remove('gel'); void el.kagit.offsetWidth; el.kagit.classList.add('gel'); perdeKur(tiklanan);
        boyaYerles(true); dugmeler();
        cb.onLevelPick(M.bolum(r));
        const o = oturum, no = acilis, simdiki = () => kap && o === oturum && no === acilis;
        if (!galeriResim) galeriAl().then(() => { if (simdiki() && !O && el.hata.hidden) bekleyen(); });
        dosyaAl(r.ad).then((q) => {
            if (!simdiki()) return;
            R = q; O = M.ac(R, kayit.r[r.ad]); el.kagit.classList.remove('bekliyor'); perdeKur(perde.yer);
            hepsiniCiz(); dugmeler(); sirayiCek(); bostaKur();
            if (el.kok.dataset.giris === 'tus') el.kagit.focus({ preventScroll: true });
            sonra(() => { if (simdiki()) { OyunOku.soyle(soz(r)); if (!denendi) elGoster(); } }, 550);
            resimYukle(adres(r.ad, '.webp')).then((g) => { if (simdiki()) { golge = g; if (!gecis) renkCiz(); } }, () => { /* gölgesiz de boyanır */ });
        }, () => { if (simdiki()) { el.kagit.classList.remove('bekliyor'); el.hata.hidden = false; } });
    }
    /** Dosya inerken: galerideki küçük resim büyütülmüş ve soluk durur, üstünde bir kalem çizgi çeker (.by-bekle); kâğıt boş görünmez. */
    function bekleyen() {
        el.kagit.classList.add('bekliyor'); const x = boyut(el.renk); boyut(el.cizgi); x.fillStyle = KAGIT; x.fillRect(0, 0, M.CW, M.CH);
        if (galeriResim && resim) { const i = M.RESIM.indexOf(resim), w = galeriResim.width / 5; x.globalAlpha = 0.45; x.drawImage(galeriResim, i % 5 * w, Math.floor(i / 5) * w, w, w, M.ASIL.x, M.ASIL.y, M.ASIL.b, M.ASIL.b); x.globalAlpha = 1; }
    }
    function dugmeler() { el.geriD.disabled = !O || !M.geriVar(O); el.bastanD.disabled = !O || !M.dolu(O); }

    // ---------------------------------------------------------------- boyama: parmak, fare, kalem, klavye
    const nokta = (o) => { const r = el.kagit.getBoundingClientRect(); return [(o.clientX - r.left - yer.ox) / yer.s, (o.clientY - r.top - yer.oy) / yer.s]; };
    function bas(o) {
        if (o.button || !O || gecis || parmak.has(o.pointerId)) return;
        o.preventDefault(); el.kagit.focus({ preventScroll: true });
        try { el.kagit.setPointerCapture(o.pointerId); } catch (e) { /* yakalama yoksa kâğıt olayları yeter */ }
        const [x, y] = nokta(o);
        M.vurus(O);
        const i = M.sec(R, x, y, yer.s);
        parmak.set(o.pointerId, { i, x, y });
        surBoya(i, x, y);
    }
    function kay(o) {
        const p = parmak.get(o.pointerId); if (!p || !O || gecis) return;
        const L = o.getCoalescedEvents ? o.getCoalescedEvents() : []; (L.length ? L : [o]).forEach((q) => {
            const [x, y] = nokta(q); if (gecis || Math.hypot(x - p.x, y - p.y) * yer.s < 12) return;
            p.x = x; p.y = y;
            const i = M.icerde(R, x, y, yer.s); if (i < 0 || i === p.i) return;
            p.i = i; surBoya(i, x, y);
        });
    }
    function kalk(o) { if (parmak.delete(o.pointerId)) { sakla(); dugmeler(); } }
    /** Bölgeyi eldeki kalemle boyar; aynı renge dokunuşta yalnız küçük bir ses. */
    function surBoya(i, x, y) {
        denendi = true; ipucuSil();
        const eski = O.c[i], b = R.bolge[i];
        if (!M.boya(O, i, kalem)) { ses('tap'); sirayiCek(); return; }
        const xx = Math.max(b.kutu.x0, Math.min(b.kutu.x1, x)), yy = Math.max(b.kutu.y0, Math.min(b.kutu.y1, y));
        yay(i, xx, yy, eski); ses(kalem ? 'pop' : 'whoosh');
        el.canli.textContent = b.isim + (kalem ? ': ' + M.KALEM[kalem - 1].ad.toLocaleLowerCase('tr') + '.' : ' silindi.');
        dugmeler();
        if (M.bitti(O) && !eski) bitti(); else { sakla(); sirayiCek(); }
    }
    function geriAl() {
        if (!O || gecis) return;
        const L = M.geriAl(O); if (!L.length) return;
        ses('flip'); ipucuSil(); L.forEach((i) => { yayilan.delete(i); renkCiz(i); }); dugmeler(); sakla(); sirayiCek(); bostaKur();
    }
    /** Kâğıt temizlenir; yanlışlıkla basan çocuk "Geri al" ile hepsini geri getirir (düğme kısa süre sallanır). */
    function bastan() {
        if (!O || gecis || !M.bastan(O)) return;
        ses('whoosh'); ipucuSil(); yayilan.clear(); renkCiz(); dugmeler(); sakla(); sirayiCek();
        el.geriD.classList.remove('bak'); void el.geriD.offsetWidth; el.geriD.classList.add('bak');
        el.canli.textContent = 'Kâğıt temizlendi. Geri al düğmesi boyaları geri getirir.'; bostaKur();
    }
    function tus(o) {
        const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[o.key];
        if (!O || gecis || (!yon && o.key !== 'Enter' && o.key !== ' ')) return;
        o.preventDefault(); elGizle(); bostaKur();
        if (odak < 0) { odak = R.bolge.reduce((a, b) => (b.on && b.orta.r > R.bolge[a].orta.r ? b.i : a), R.bolge.find((b) => b.on) ? R.bolge.find((b) => b.on).i : 0); if (yon) { ipucuCiz(); oku_(); return; } }
        if (yon) {                                                    // sağ-sol soldan sağa, yukarı-aşağı üstten alta sıralı gezer: her bölgeye varılır
            const e = yon[0] ? 'x' : 'y', L = R.bolge.slice().sort((p, q) => p.orta[e] - q.orta[e] || p.i - q.i), n = L.length;
            odak = L[(L.findIndex((b) => b.i === odak) + yon[0] + yon[1] + n) % n].i; ses('tap');
            ipucuCiz(); oku_(); return;
        }
        const n = R.bolge[odak].orta; M.vurus(O); surBoya(odak, n.x, n.y); ipucuCiz();
    }
    const oku_ = () => { const b = R.bolge[odak]; el.canli.textContent = b.isim + (O.c[odak] ? ', ' + M.KALEM[O.c[odak] - 1].ad.toLocaleLowerCase('tr') : ', boyasız'); };

    // ---------------------------------------------------------------- resim bitti: yıldız hemen yazılır, sonra kahraman canlanır
    function bitti() {
        gecis = true; elGizle(); vazgec(bostaT); sirayiKapat();
        if (!kayit.b.includes(resim.ad)) {
            // yıldızı başka cihazdan ya da eski sürümden gelen eş resim, bu resmin yıldızıyla karışmasın
            const es = M.RESIM.find((r) => r.no === resim.no - 10); if (es && bitenler().has(es.ad) && !kayit.b.includes(es.ad)) kayit.b.push(es.ad);
            kayit.b.push(resim.ad);
        }
        sakla(); cb.onLevelRepeat(3);
        el.canli.textContent = resim.isim + ' bitti!';
        const r = resim, no = acilis;
        sonra(() => { if (no !== acilis) return; ses('star'); OyunOku.soyle(r.isim + ' çok güzel oldu!'); canlandir(); parilti(); }, sakin() ? 60 : YAYILMA + 60);
        sonra(() => { if (no !== acilis) return; ses('complete'); try { Particles.celebrate(); } catch (e) { /* parçacık yok */ } }, 1100);
        sonra(() => { if (no === acilis) { canliBitir(); gecis = false; siraGoster(); } }, GOSTERI + YAYILMA);
    }
    function parilti() { const q = el.kagit.getBoundingClientRect(); for (let i = 0; i < 5; i++) sonra(() => { try { Particles.sparkle(q.left + q.width * (0.2 + 0.6 * Math.random()), q.top + q.height * (0.2 + 0.6 * Math.random()), 9); } catch (e) { /* parçacık yok */ } }, 170 * i); }
    /** Kahraman kâğıttan ayrılıp oynar: arkada onun boyanmış arka planı, önde (varsa) dalga gibi parçalar durur. */
    function canlandir() {
        if (!R || !R.arka || !R.on || sakin()) return;
        const o = yer.o, gl = golge, maske = document.createElement('canvas'), T = document.createElement('canvas'), renk = (b) => (O.c[b.i] ? M.KALEM[O.c[b.i] - 1].renk : KAGIT);
        maske.width = T.width = yer.gw; maske.height = T.height = yer.gh;
        const m = maske.getContext('2d'), t = T.getContext('2d'), x = boyut(el.on);
        birim(m, yer, o); birim(t, yer, o);
        R.on.bolge.forEach((b) => { m.fill(b.yol, 'evenodd'); x.fillStyle = renk(b); x.fill(b.yol, 'evenodd'); x.strokeStyle = renk(b); x.lineWidth = 1.5; x.stroke(b.yol); });
        if (gl) { x.globalCompositeOperation = 'multiply'; x.drawImage(gl, 0, 0, M.CW, M.CH); }
        const ust = (c, z) => { z.save(); z.setTransform(1, 0, 0, 1, 0, 0); z.drawImage(c, 0, 0); z.restore(); };
        x.globalCompositeOperation = 'destination-in'; ust(maske, x); x.globalCompositeOperation = 'source-over';
        cizgiler(x, R.on.cizgi, yer.s); murekkepCiz(x, R, 'on');
        if (gl) {                                                     // kahramanın gölgesi arkada kalmaz: çevresinden dışa doğru silinir
            t.drawImage(gl, 0, 0, M.CW, M.CH); t.globalCompositeOperation = 'destination-out'; ust(maske, t); t.strokeStyle = 'rgba(0,0,0,.4)'; t.lineJoin = 'round';
            for (let g = 20; g <= 170; g += 25) R.on.bolge.forEach((b) => { t.lineWidth = g; t.stroke(b.yol); });
        }
        const a = boyut(el.renk), u = boyut(el.ust), c = boyut(el.cizgi);
        R.arka.bolge.forEach((b) => { [a].concat(b.ust ? [u] : []).forEach((z) => { z.fillStyle = z.strokeStyle = renk(b); z.lineWidth = 1.5; z.fill(b.yol, 'evenodd'); z.stroke(b.yol); }); });
        if (gl) { a.globalCompositeOperation = 'multiply'; ust(T, a); a.globalCompositeOperation = 'source-over'; }
        cizgiler(c, R.arka.cizgi, yer.s); murekkepCiz(c, R, 'arka'); cizgiler(u, R.arka.cizgi.filter((z) => z.ust), yer.s);
        el.on.hidden = false; el.ust.hidden = false;
        const k = R.on.bolge.reduce((q, b) => { b.halka.forEach((P) => { for (let i = 0; i < P.length; i += 2) { q.x0 = Math.min(q.x0, P[i]); q.x1 = Math.max(q.x1, P[i]); q.y0 = Math.min(q.y0, P[i + 1]); q.y1 = Math.max(q.y1, P[i + 1]); } }); return q; }, { x0: 1e9, y0: 1e9, x1: 0, y1: 0 });
        const px = (v) => (v * yer.s).toFixed(1) + 'px', ortaX = (k.x0 + k.x1) / 2 * yer.s + yer.ox, orta = resim.hareket === 'don' || resim.hareket === 'yuz' || resim.hareket === 'cirp', ortaY = (orta ? (k.y0 + k.y1) / 2 : k.y1) * yer.s + yer.oy;
        el.on.style.transformOrigin = ortaX + 'px ' + ortaY + 'px';
        const git = yer.kagit.w / yer.s;
        const K = {
            zipla: [['translateY(0) scale(1.06,.92)', 0.12], [`translateY(-${px(74)}) scale(.97,1.05)`, 0.3], ['translateY(0) scale(1.07,.92)', 0.46], [`translateY(-${px(74)}) scale(.97,1.05)`, 0.62], ['translateY(0) scale(1.06,.94)', 0.78], [`translateY(-${px(24)})`, 0.88]],
            salla: [['rotate(-7deg)', 0.15], ['rotate(7deg)', 0.36], ['rotate(-6deg)', 0.56], ['rotate(5deg)', 0.74], ['rotate(-2deg)', 0.88]],
            don: [['rotate(-16deg) scale(1.05)', 0.18], ['rotate(16deg) scale(1.08)', 0.44], ['rotate(-12deg) scale(1.05)', 0.68], ['rotate(6deg) scale(1.02)', 0.86]],
            yuz: [[`translate(${px(46)},-${px(16)}) rotate(-5deg)`, 0.2], [`translate(${px(20)},${px(6)}) rotate(4deg)`, 0.38], [`translate(-${px(42)},-${px(14)}) rotate(-4deg)`, 0.62], [`translate(-${px(12)},${px(5)}) rotate(3deg)`, 0.82]],
            dalga: [[`translateY(-${px(12)}) rotate(-6deg)`, 0.2], [`translateY(${px(6)}) rotate(5deg)`, 0.42], [`translateY(-${px(12)}) rotate(-5deg)`, 0.64], [`translateY(${px(3)}) rotate(3deg)`, 0.84]],
            cirp: [['scale(.6,1.03)', 0.1], [`translateY(-${px(26)}) scale(1.02,1)`, 0.2], [`translateY(-${px(34)}) scale(.58,1.03)`, 0.32], [`translateY(-${px(52)}) scale(1.02,1)`, 0.44], [`translateY(-${px(44)}) scale(.58,1.03)`, 0.56], [`translateY(-${px(30)}) scale(1.02,1)`, 0.7], [`translateY(-${px(10)}) scale(.7,1.02)`, 0.84]],
            sur: [[`translateX(-${px(30)}) rotate(-1.5deg)`, 0.14], [`translateX(${px(git)})`, 0.48], [`translateX(${px(git)})`, 0.481, 1], [`translateX(-${px(git)})`, 0.482], [`translateX(${px(16)}) rotate(1.5deg)`, 0.9]],
            uc: [[`translate(${px(5)},${px(6)})`, 0.08], [`translate(-${px(5)},${px(9)})`, 0.16], [`translate(${px(4)},${px(4)})`, 0.23], [`translateY(-${px(1000)})`, 0.54], [`translateY(-${px(1000)})`, 0.541], [`translateY(${px(900)})`, 0.542], [`translateY(-${px(24)})`, 0.88]],
        }[resim.hareket];
        try { el.on.animate([{ transform: 'none' }].concat(K.map(([transform, offset]) => ({ transform, offset })), { transform: 'none' }), { duration: GOSTERI - 200, easing: 'ease-in-out' }); } catch (e) { /* canlandırma yok: resim durur */ }
        gecis = true;
    }
    function canliBitir() { if (!el.on) return; el.on.getAnimations().forEach((a) => a.cancel()); if (!el.on.hidden) { el.on.hidden = el.ust.hidden = true; hepsiniCiz(); } }

    // ---------------------------------------------------------------- sıradaki resim: düğme yalnız resmin bütün yerleri boyalıyken durur
    /** Resim yeni bitince büyük düğme gelir ve geri sayar. cekik: çocuk boyamayı sürdürüyor ya da bitmiş resmi açtı → küçük, kenarda, geri saymaz. */
    function siraGoster(cekik) {
        const s = M.siradaki(resim.ad, bitenler()), k = M.siraYeri(R, yer, cekik), q = yer.kagit;
        if (!k) { sirayiKapat(); return; }
        sayimDur(); el.sira.replaceChildren(); el.sira.classList.toggle('kucuk', !!k.kare); koy(el.sira, { x: q.x + k.x, y: q.y + k.y, w: k.w, h: k.h }); el.sira.hidden = false; siraTaze = performance.now() + TAZE;
        if (s) {
            if (!k.kare) {
                const c = h('canvas', { 'aria-hidden': 'true' }), i = M.RESIM.indexOf(s), ic = Math.round(k.w * 0.62 * kat()); c.width = c.height = ic;
                galeriAl().then((g) => { if (g) { const w = g.width / 5, x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(g, i % 5 * w, Math.floor(i / 5) * w, w, w, 0, 0, ic, ic); } });
                el.sira.append(h('span', { class: 'by-sira-kagit' }, c));
            }
            el.sira.append(simge('ileri')); el.sira.setAttribute('aria-label', 'Sıradaki resim: ' + s.isim);
        } else { el.sira.append(simge('galeri')); el.sira.setAttribute('aria-label', 'Bütün resimler boyandı. Resimlere dön'); }
        el.sira.siradaki = s; if (cekik) return;
        if (el.kok.dataset.giris === 'tus') el.sira.focus({ preventScroll: true });
        void el.sira.offsetWidth; el.sira.classList.add('sayar');
        siraT = sonra(() => { if (!parmak.size && !document.hidden) { tiklanan = yeri(el.sira); siradakineGec(); } }, SIRA_BEKLE);
    }
    function sayimDur() { vazgec(siraT); if (el.sira) el.sira.classList.remove('sayar'); }
    function sirayiKapat() { sayimDur(); if (el.sira) el.sira.hidden = true; }
    /** Çocuk kaleme ya da resme dokundu: kendiliğinden geçiş durur, düğme küçülür; boyasız yer kaldıysa düğme gider (yeni kâğıt, silgi, geri al). */
    function sirayiCek() {
        if (gecis || !O || !M.bitti(O)) sirayiKapat();
        else if (el.sira.hidden || el.sira.classList.contains('sayar') || !el.sira.classList.contains('kucuk')) siraGoster(true);
    }
    function siradakineGec() { const s = el.sira.siradaki; sirayiKapat(); if (s) resimAcil(s); else galeriAc(); }

    // ---------------------------------------------------------------- yardım: gösteren el, parlayan boyasız bölgeler
    function bostaKur() { vazgec(bostaT); bostaT = sonra(() => { if (!document.hidden && !parmak.size && !gecis) yardim(); bostaKur(); }, ekran === 'galeri' ? 4500 : BOSTA); }
    function yardim() {
        if (ekran === 'galeri') { if (!denendi) elGoster(); return; }
        if (!O || M.bitti(O)) return;
        if (M.dolu(O)) ipucuCiz(true); if (!M.dolu(O) || M.kalan(O).length <= 3) elGoster();       // son birkaç küçük yeri el de gösterir
    }
    /** Önce gösterilecek bölgeler: kahraman, sonra büyükten küçüğe. */
    const once = (L) => L.sort((p, q) => (q.on - p.on) || q.orta.r - p.orta.r);
    /** parla: boyasız bölgelerin KENARI üç kez parlar (içi düz sarı olsa boyanmış sanılır; sarı bir kalemdir). Çok bölge kaldıysa yalnız en büyük ikisi. Klavyede seçili bölge mavi çerçevelidir. */
    function ipucuCiz(parla) {
        if (!yer || !el.ipucu) return;
        const x = boyut(el.ipucu); el.ipucu.classList.remove('parla'); if (!R || !O) return;
        if (parla) {
            const L = once(M.kalan(O)); x.lineJoin = 'round';
            (L.length > 3 ? L.slice(0, 2) : L).forEach((b) => {
                const ciz = (renk, en) => { x.strokeStyle = renk; x.lineWidth = en / yer.s; x.stroke(b.yol); };
                x.save(); if (b.orta.r * yer.s >= 20) x.clip(b.yol, 'evenodd'); else ciz('#FFF', 22);        // küçük parçanın çevresi de parlar, boyalı komşudan ak halkayla ayrılır
                for (let en = b.orta.r * yer.s >= 20 ? 36 : 14; en > 5; en -= 3) ciz('rgba(255,166,0,.17)', en);
                ciz('#FFA600', 5); x.restore();
            });
            void el.ipucu.offsetWidth; el.ipucu.classList.add('parla');
        } else if (odak >= 0 && el.kok.dataset.giris === 'tus') {
            const b = R.bolge[odak]; x.lineJoin = 'round'; x.strokeStyle = '#FFF'; x.lineWidth = Math.max(16, 9 / yer.s); x.stroke(b.yol); x.strokeStyle = '#1D5FE0'; x.lineWidth = Math.max(10, 5 / yer.s); x.stroke(b.yol);
        }
    }
    function ipucuSil() { if (el.ipucu && el.ipucu.classList.contains('parla')) ipucuCiz(); }
    function elGizle() { elAnim.forEach((a) => a.cancel()); elAnim = []; if (el.el) el.el.hidden = true; }
    /** Yazısız anlatır: el önce kaleme, sonra resme dokunur (galeride ilk resme). */
    function elGoster() {
        elGizle(); if (!el.el || gecis) return;
        const kok = el.kok.getBoundingClientRect(), orta = (e, oy) => { const r = e.getBoundingClientRect(); return [r.left - kok.left + r.width / 2, r.top - kok.top + r.height * (oy || 0.5)]; };
        let N;
        if (ekran === 'galeri') N = [orta(el.kartlar[0].b, 0.6)];
        else {
            if (!R) return;
            const b = once(M.kalan(O))[0]; if (!b) return;
            N = [orta(el.kalemler[kalem ? kalem - 1 : 0], 0.5), [yer.kagit.x + yer.ox + b.orta.x * yer.s, yer.kagit.y + yer.oy + b.orta.y * yer.s]];
        }
        el.el.hidden = false;
        const T = (p, s) => ({ transform: `translate(${p[0]}px, ${p[1]}px) scale(${s || 1})` }), son = N[N.length - 1];
        el.el.style.transform = T(son).transform;
        if (sakin()) return;
        const K = N.length > 1
            ? [{ ...T(N[0], 1.15), opacity: 0 }, { ...T(N[0], 1.15), opacity: 1, offset: 0.1 }, { ...T(N[0], 0.86), offset: 0.18 }, { ...T(N[0], 1.1), offset: 0.26 }, { ...T(N[1], 1.1), offset: 0.6 }, { ...T(N[1], 0.86), offset: 0.7 }, { ...T(N[1], 1.1), offset: 0.8, opacity: 1 }, { ...T(N[1], 1.15), opacity: 0 }]
            : [{ ...T(son, 1.15), opacity: 0 }, { ...T(son, 1.15), opacity: 1, offset: 0.2 }, { ...T(son, 0.86), offset: 0.45 }, { ...T(son, 1.1), offset: 0.7, opacity: 1 }, { ...T(son, 1.15), opacity: 0 }];
        const a = el.el.animate(K, { duration: N.length > 1 ? 2800 : 1500, iterations: N.length > 1 ? 3 : 4, easing: 'ease-in-out' });
        elAnim = [a]; a.onfinish = () => { if (elAnim[0] === a) elGizle(); };
    }

    /** Yalnız denemeler okur (tests/boyama.spec.js): bölgelerin sayfadaki yeri ve boyası. Oyunu değiştirmez. */
    function durum() {
        if (!kap) return null;
        const r = el.kagit && el.kagit.getBoundingClientRect(), acik = ekran === 'boya' && !!O && !!yer, hazir = acik && !(perde && performance.now() < perde.son);   // hazir: nereye dokunulsa sayılır
        return {
            ekran, resim: resim && resim.ad, hazir, golge: !!golge, gecis, kalem, akan: yayilan.size, sirada: el.sira && !el.sira.hidden ? (el.sira.siradaki ? el.sira.siradaki.ad : 'galeri') : null,
            bolge: acik ? R.bolge.map((b) => ({ ad: b.ad, renk: O.c[b.i], on: b.on, x: r.left + yer.ox + b.orta.x * yer.s, y: r.top + yer.oy + b.orta.y * yer.s, r: b.orta.r * yer.s })) : [],
            geri: acik && M.geriVar(O), oran: yer ? yer.kagit.w * yer.kagit.h / (yer.E * yer.Y) : 0,
        };
    }

    return { id, levels, init, destroy, durum };
})();
