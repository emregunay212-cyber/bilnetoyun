/* ============================================
   OYUN: Sayı Sayma — Sayı Treni
   --------------------------------------------
   Her soru bir vagon: yolculara dokunarak say, doğru sayılı bileti seç; vagon trene takılır. Beş vagon olunca tren yola çıkar.
   Altı bölüm: say 1-3 · say 2-5 · istenen kadar yük ver · iki katlı vagonda 5-10 · iki vagon topla · inenlerden sonra kalan.
   Kural ve soru üretimi: sayi-sayma-motor.js · görünüş: css/sayi-sayma.css · resimler: js/gorsel/sayi-sayma.js
   Yıldızı js/engine.js hesaplar; bölümün SON doğrusunda hemen kaydedilir, onComplete tren geçişinden sonra çağrılır.
   Resim inmezse vagon, yolcu ve biletler düz şekille çizilir (kök öğede .r-<sayfa> yoksa css'teki yedek görünür).
   Klavye: rakam = bilet · ok tuşları = gez · Enter/Boşluk = seç; hiçbir şey seçili değilken Boşluk sıradaki yolcuyu sayar (yükler).
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.SayiSaymaMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'sayi-sayma');
        location.replace(location.pathname + '?oyun=sayi-sayma');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SayiSaymaMotor, OyunGorsel, OyunOku */

const SayiSayma = (() => {
    const id = 'sayi-sayma', M = SayiSaymaMotor;
    const levels = M.BOLUMLER.map((b) => ({ min: b.az, max: b.cok, rounds: M.SORU }));

    // Çizim ölçüleri (tools/blender/oyunlar/sayi-sayma.py ile aynı; 1 birim = 1 çizim pikseli, y = ray üstünden yukarı)
    const KOLTUK = 100, ALT_KAT = 64, KAT = 142, PAY = 28;
    const VAGON = {
        3: { n: 3, kat: 1, en: 340, boy: 218, ad: 'v3' },
        5: { n: 5, kat: 1, en: 540, boy: 218, ad: 'v5' },
        10: { n: 5, kat: 2, en: 540, boy: 360, ad: 'v10' },
        yuk: { n: 5, kat: 0, en: 540, boy: 222, ad: 'yuk' },
    };
    const LOKO = { en: 380, boy: 272, zip: [103, 66], teker: [[105, 34], [20, 34], [-62, 24], [-122, 24]], baca: [-90, 228] };
    const HAYVAN_ADI = { tavsan: 'tavşan', rakun: 'rakun', panda: 'panda', kedi: 'kedi', penguen: 'penguen', kaplumbaga: 'kaplumbağa', baykus: 'baykuş' };
    const GOSTERI = 2600, TREN_GECIS = 5000;      // ms: gösteri bitince onComplete; tren motorun geçiş süresinde de ilerler
    const YAKALAMA = 28;                          // px: yük vagonun bu kadar dışına bırakılsa da yerine oturur

    let kap = null, cb = null, seviye = 1, T = null, el = {}, L = null, G = null, gozcu = null, kareNo = 0;
    let zamanlar = [], dinle = [], oturum = 0, kilit = true, sakin = false, asama = 'yok', islendi = false;
    let vagonlar = [], indi = false, gonderim = 0, bostaT = 0, elAcik = false, parmaklar = new Map(), tampon = '', tamponT = 0, oncekiLoko = null, hazirla = false, ogretiyor = false;
    let inmis = 0, trenGecis = null;               // vagondan inmiş yolcu sayısı (6. bölüm) · bölüm sonu treninin süren hareketi

    // ---------------------------------------------------------------- küçük yardımcılar
    const sinirla = (x, a, b) => Math.max(a, Math.min(b, x));
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    const soyle = (metin) => { try { return OyunOku.soyle(metin); } catch (e) { return false; } };
    /** Oturuma bağlı zamanlayıcı: oyundan çıkılınca ya da bölüm değişince çalışmaz. */
    function sonra(f, ms) {
        const o = oturum, t = setTimeout(() => { zamanlar = zamanlar.filter((x) => x !== t); if (o === oturum) f(); }, ms);
        zamanlar.push(t);
        return t;
    }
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
        if (!e || !e.animate) return null;
        try { return e.animate(kareler, { duration: sakin ? 1 : ms, easing: 'cubic-bezier(.3,.7,.3,1)', ...ayar, ...(sakin ? { delay: 0, iterations: 1 } : null) }); } catch (x) { return null; }
    }
    /** Parmak değer değmez çalışır (başka parmak ekranda dursa da); klavye ve ekran okuyucu tıklaması detail 0 ile gelir. */
    function basinca(e, f) {
        e.addEventListener('pointerdown', (o) => { if (o.button || e.disabled) return; o.preventDefault(); islendi = true; f(o); });
        e.addEventListener('click', (o) => { if (!e.disabled && (!o.detail || !islendi)) f(o); });
    }
    const orta = (e) => { const r = e.getBoundingClientRect(), k = el.kok.getBoundingClientRect(); return { x: r.left + r.width / 2 - k.left, y: r.top + r.height / 2 - k.top, w: r.width, h: r.height }; };
    const dinleyici = (hedef, ad, f, a) => { hedef.addEventListener(ad, f, a); dinle.push(() => hedef.removeEventListener(ad, f, a)); };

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
        const c = h('canvas', 'ss-p ' + (sinif || ''), { 'aria-hidden': 'true' }), q = kareBilgi(ad);
        if (!q) return c;
        const [sayfa, sx, sy, sw, sh, ox, oy, w, b] = q, o = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.max(1, Math.round(w * k * o)); c.height = Math.max(1, Math.round(b * k * o));
        yer(c, { left: ox * k, top: oy * k, width: w * k, height: b * k });
        const boya = (r) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r, sx, sy, sw, sh, 0, 0, c.width, c.height); };
        const r = G && G.resim(sayfa);
        if (r) { boya(r); el.kok.classList.add('r-' + sayfa); } else sayfaIste(sayfa).then(boya, () => {});
        return c;
    }
    /** Yolcunun yalnız yüzü (soru kartı): yuvarlak çerçeve içinde. */
    function yuz(hayvan, boy) {
        const c = h('span', 'ss-yuz ss-h-' + hayvan, { 'aria-hidden': 'true' });
        c.append(kucuk(hayvan + '_bekle', 82, 41, 94, boy));
        return c;
    }
    /** Yazı boyuyla ölçeklenen küçük resim: parçanın (boy × boy) penceresi, kabını doldurur. */
    function kucuk(ad, boy, dx, dy, en) {
        const c = h('canvas', 'ss-kucuk', { 'aria-hidden': 'true' }), q = kareBilgi(ad), px = Math.round(Math.max(48, en * Math.min(2, window.devicePixelRatio || 1))), k = px / boy;
        c.width = c.height = px;
        if (q) { const boya = (r) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r, q[1], q[2], q[3], q[4], (q[5] + dx) * k, (q[6] + dy) * k, q[7] * k, q[8] * k); }; const r = G && G.resim(q[0]); if (r) boya(r); else sayfaIste(q[0]).then(boya, () => {}); }
        return c;
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, hangi, geriler) {
        destroy();
        kap = alan; cb = geriler; seviye = hangi;
        sakin = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        GameEngine.setTotal(M.SORU);
        T = M.turKur(seviye);
        el.kok = h('div', 'ss-kok ss-bekle', { tabindex: '-1', 'data-giris': 'parmak' });
        el.gok = h('div', 'ss-gok', { 'aria-hidden': 'true' });
        el.katar = h('div', 'ss-katar');
        el.peron = h('div', 'ss-peron', { 'aria-hidden': 'true' });
        el.inen = h('div', 'ss-inenler', { 'aria-hidden': 'true' });
        el.ust = h('div', 'ss-ust');
        el.alt = h('div', 'ss-alt');
        el.ucan = h('div', 'ss-ucan', { 'aria-hidden': 'true' });
        el.el = h('div', 'ss-el', { 'aria-hidden': 'true', hidden: '' });
        el.duyuru = h('div', 'ss-duyuru', { 'aria-live': 'polite' });
        el.kok.append(el.gok, el.katar, el.peron, el.inen, el.alt, el.ust, el.ucan, el.el, el.duyuru);
        kap.replaceChildren(el.kok);
        G = window.OYUN_GORSEL && window.OYUN_GORSEL[id] ? OyunGorsel.ac(id, { once: ['tren1'] }) : null;
        if (G) G.hazir.catch(() => {});
        dinleyici(el.kok, 'contextmenu', (o) => o.preventDefault());
        dinleyici(el.kok, 'pointerdown', () => { klavyeMi(false); }, true);
        dinleyici(document, 'keydown', tus);
        dinleyici(window, 'resize', yenidenYerles);
        if (window.ResizeObserver) { gozcu = new ResizeObserver(yenidenYerles); gozcu.observe(el.kok); }
        // İlk resimler inene kadar düz şekil gösterme; en çok 1,2 sn (yavaş ağda oyun düz şekille başlar)
        const ac = () => { if (el.kok && el.kok.classList.contains('ss-bekle')) { el.kok.classList.remove('ss-bekle'); soruBasla(); } };
        ciz();
        Promise.all(['tren1', 'yolcu', 'esya'].map(sayfaIste)).then(() => { if (o === oturum) ac(); }, () => { if (o === oturum) ac(); });
        const o = oturum;
        sonra(ac, 1200);
        el.kok.focus({ preventScroll: true });
    }
    function destroy() {
        oturum++;
        zamanlar.forEach(clearTimeout); zamanlar = [];
        dinle.forEach((f) => f()); dinle = [];
        cancelAnimationFrame(kareNo);
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        try { OyunOku.sus(); } catch (e) { /* ses yok */ }
        if (kap) kap.replaceChildren();
        kap = null; el = {}; T = null; L = null; vagonlar = []; kilit = true; asama = 'yok'; indi = false; inmis = 0; elAcik = false; oncekiLoko = null; ogretiyor = false;
        parmaklar.clear(); tampon = ''; bostaT = 0;
    }
    function klavyeMi(k) { if (el.kok) el.kok.dataset.giris = k ? 'tus' : 'parmak'; }
    let sonBoy = '';
    function yenidenYerles() {
        cancelAnimationFrame(kareNo);
        kareNo = requestAnimationFrame(() => {
            if (!el.kok || !el.kok.isConnected) return;
            const b = el.kok.clientWidth + 'x' + el.kok.clientHeight;
            if (b === sonBoy || !el.kok.clientWidth) return;
            sonBoy = b;
            if (asama === 'gosteri') { yerlestir(); arkaCiz(); yolCiz(); gosteriKur(); } else { oncekiLoko = null; ciz(); }
        });
    }

    // ---------------------------------------------------------------- yerleşim: bütün ölçüler burada
    /** Sorunun vagonları: [{tip, renk, ilk, say}] */
    function vagonListe(S) {
        if (S.tur === 'ver') return [{ tip: 'yuk', renk: '', ilk: 0, say: 0 }];
        if (S.tur === 'topla') { const t = (n) => (n <= 3 ? 3 : 5); return [{ tip: t(S.a), renk: 'a', ilk: 0, say: S.a }, { tip: t(S.b), renk: 'b', ilk: S.a, say: S.b }]; }
        return [{ tip: S.koltuk, renk: 'a', ilk: 0, say: S.yolcu.length }];
    }
    /** İnenlerin boyu: şeridi doldurur; şerit darsa başları tekerleklerin ve vagon duvarının önüne gelir (yolcuların yüzünü örtmez). ust: ayaklardan ray üstüne kadar olan yer */
    function inenOlc(x, y, serit, ust, s, u, en) {
        const k = sinirla(serit / 124, Math.min(0.62 * Math.max(1, u), (ust - 6 + 80 * s) / 105), 1.2);
        return { x, y, k, ara: Math.min(en / 4.3, 112 * k) };
    }
    function yerlesim() {
        const E0 = el.kok.clientWidth, H = el.kok.clientHeight, cs = getComputedStyle(el.kok);
        const sol = parseFloat(cs.paddingLeft) || 0, sag = parseFloat(cs.paddingRight) || 0, E = E0 - sol - sag, S = T.soru;
        const dik = E / H < 0.95, basik = !dik && H < 470, duz = dik ? 'dik' : basik ? 'basik' : 'genis';
        const liste = vagonListe(S), ver = S.tur === 'ver', n = S.secenek.length;
        const enler = liste.map((v) => VAGON[v.tip].en + PAY), boy = Math.max(...liste.map((v) => VAGON[v.tip].boy)), topEn = enler.reduce((a, b) => a + b, 0);
        const R = { E, E0, H, sol, duz, dik, basik, liste, ust: false };
        let s, rp, peronH, y0;
        if (duz === 'genis') {
            const u = R.u = sinirla(Math.min(H / 712, E / 1200), 0.72, 1.7);
            rp = 26 * u; peronH = sinirla(H * 0.25, 140, 300);
            const yolH = 52 * u, kartH = 104 * u, ry = H - peronH - rp;
            const loko = S.tur === 'topla' ? 235 : LOKO.en;
            s = Math.min((ry - 22 - yolH) / boy, (ry - kartH - 26) / LOKO.boy, (E * 0.975) / (loko + topEn), 2.5);
            const gx = (E - (loko + topEn) * s) / 2, lx = gx + (loko - LOKO.en / 2) * s;
            R.loko = { x: lx, k: s };
            let x = lx + (LOKO.en / 2 - 4) * s;
            R.vagon = enler.map((e) => { const c = x + (e / 2) * s; x += e * s; return { x: c, y: ry, k: s }; });
            const lokoSag = lx + (LOKO.en / 2) * s, kw = sinirla(lokoSag - 16, (liste[0].tip === 10 ? 280 : 350) * u, 520 * u), kh = sinirla(ry - LOKO.boy * s - 24, kartH, 190 * u);
            const kx = Math.max(12, lokoSag - kw);
            R.kart = { x: kx, y: ry - LOKO.boy * s - 14 - kh, w: kw, h: kh, kuyruk: 'alt', ok: lx + LOKO.zip[0] * s - kx };
            const yx = kx + kw + 14, yw = Math.min(E - yx - 12, 470 * u);
            R.yol = { x: yx + (E - yx - 12 - yw) / 2, y: 10, w: yw, h: yolH };
            const by = H - peronH, tepe = by + 10 * u;
            if (ver) {
                const g = Math.min((E - 40) / (S.peron + 1.5), peronH - 34 * u, 160 * u), w = g * (S.peron + 1.35), x0 = (E - w) / 2, cy = tepe + (H - tepe) / 2;
                R.yuk = Array.from({ length: S.peron }, (_, i) => ({ x: x0 + g * (i + 0.5), y: cy, b: g }));
                const z = Math.min(g * 1.25, peronH - 20 * u);
                R.zil = { x: x0 + w - g * 0.62, y: cy, b: z };
            } else {
                // çıkarmada inenlerin yeri (en çok dört kişi) baştan ayrılır: dar ekranda biletler sola kayar, gerekirse küçülür
                const ara = 22 * u, inenW = S.tur === 'cikar' ? 4 * 69 * u : 0, th = Math.min(peronH - 32 * u, 190 * u, (E - 36 - inenW - (n - 1) * ara) / n / 1.1), tw = th * 1.1, w = n * tw + (n - 1) * ara, cy = tepe + (H - tepe) / 2;
                const x0 = inenW ? Math.min((E - w) / 2, E - w - 24 - inenW) : (E - w) / 2;
                R.bilet = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (tw + ara), y: cy - th / 2, w: tw, h: th }));
                if (inenW) { const bos = E - (x0 + w) - 24, ik = Math.min((peronH - 22 * u) / 118, 1.3 * u, bos / (S.b * 96)); R.inen = { x: x0 + w + 12 + bos / 2, y: cy + 46 * ik, k: ik, ara: 96 * ik }; }
            }
            y0 = ry;
        } else if (dik) {
            const u = R.u = sinirla(Math.min(E / 390, H / 700), 0.8, 1.9);
            rp = 20 * u;
            const kisa = H < 460, yolH = sinirla(H * 0.066, kisa ? 26 : 34, 74), hucre = Math.min((E - 12) / 5, 128 * u);
            const tek = Math.min((E - 20 - (n - 1) * 8) / Math.max(1, n), 138 * u);
            let kartH = kisa ? 58 : 62, sira = 1, tw = tek;
            const kat = S.tur === 'topla' ? 2 : 1; let dar = Math.min((E - 4) / Math.max(...enler), 2.4);
            const vagonH = (k) => (kat === 2 ? 2 * 218 * k + 26 * u : boy * k);
            peronH = ver ? hucre * 2 + 26 : tek / 1.1 + (kisa ? 18 : 30);
            // İki kısa vagon ekranı doldurup kartı ezmesin: beş koltuklunun boyu alt sınırdır
            if (kat === 2) dar = Math.min(dar, Math.max(Math.min((E - 4) / (VAGON[5].en + PAY), 1.1), (H - peronH - rp - yolH - 14 - 108 * u - 18 - 26 * u) / (2 * 218)));
            const bosluk = () => H - peronH - rp - yolH - 14 - kartH - 18 - vagonH(dar);
            // Çıkarmada önce inenlerin yeri ayrılır (işlemi onlar anlatır): yer yoksa vagon küçülür ama koltuk 56 px'in altına inmez
            let inenH = 0;
            const inenAyir = (cok) => { const ek = sinirla(bosluk(), 0, cok - inenH); inenH += ek; peronH += ek; };
            if (S.tur === 'cikar') { dar = Math.min(dar, Math.max(0.56, dar - Math.max(0, 118 * u - bosluk()) / boy)); inenAyir(62 * u); }
            // Kalan boş yer sırayla dağılır: kart büyür, inenler irileşir, dört bilet 2×2 iri dizilir
            kartH += sinirla(bosluk(), 0, 62 * u);
            if (S.tur === 'cikar') inenAyir(112 * u);
            if (n === 4 && bosluk() > tek * 0.95) { sira = 2; tw = Math.min((E - 32) / 2, 150 * u, tek * 1.7); const ek = (2 * tw) / 1.1 + 12 - tek / 1.1; if (ek > bosluk()) { sira = 1; tw = tek; } else peronH += ek; }
            peronH += sinirla(bosluk() * 0.35, 0, 60 * u);
            const ry = H - peronH - rp;
            s = Math.min(dar, (ry - yolH - 14 - kartH - 16 - (kat === 2 ? 26 * u : 0)) / (kat === 2 ? 2 * 218 : boy));
            R.vagon = kat === 2 ? [{ x: E / 2, y: ry - 218 * s - 26 * u, k: s }, { x: E / 2, y: ry, k: s }] : [{ x: E / 2, y: ry, k: s }];
            if (kat === 2) R.ray2 = ry - 218 * s - 26 * u;
            R.loko = { x: E / 2 - (enler[0] / 2 + LOKO.en / 2 - 4) * s, k: s };
            R.yol = { x: 8, y: 7, w: E - 16, h: yolH };
            const zk = kartH / 150, zw = Math.min(150 * zk, E * 0.3);
            R.zip = { x: 4 + zw * 0.55, y: yolH + 14 + kartH, k: zk };
            R.kart = { x: zw + 8, y: yolH + 12, w: Math.min(E - zw - 16, 460 * u), h: kartH, kuyruk: 'sol' };
            const by = H - peronH + inenH + 8, cy = by + (H - by - 6) / 2;
            if (S.tur === 'cikar') R.inen = inenOlc(E / 2, H - peronH + inenH - 6, inenH, inenH + rp, s, u, E);
            if (ver) {
                const sut = 5, g = hucre, x0 = (E - sut * g) / 2, k = [...Array(S.peron + 1)].map((_, i) => ({ x: x0 + g * ((i % sut) + 0.5), y: cy + (Math.floor(i / sut) - 0.5) * g, b: g }));
                R.yuk = k.slice(0, S.peron);
                // zil ikinci sırada kalan yeri doldurur
                const kalan = 10 - S.peron, zx = x0 + g * (10 - S.peron > 5 ? 2.5 : 5 - kalan / 2);
                R.zil = { x: zx, y: cy + (kalan > 1 ? 0.555 : 0.5) * g, b: g * (kalan > 1 ? 1.1 : 0.98) };
            } else {
                const th = tw / 1.1, sut = sira === 2 ? 2 : n, ara = sira === 2 ? 12 : 8, w = sut * tw + (sut - 1) * ara, x0 = (E - w) / 2, top = sira * th + (sira - 1) * ara;
                R.bilet = Array.from({ length: n }, (_, i) => ({ x: x0 + (i % sut) * (tw + ara), y: cy - top / 2 + Math.floor(i / sut) * (th + ara), w: tw, h: th }));
            }
            y0 = ry;
        } else {
            const u = R.u = sinirla(H / 344, 0.66, 1.3), cw = sinirla(E * 0.27, 204, 320), cx = E - cw - 6;
            rp = 10 * u;
            R.yol = { x: cx, y: 5, w: cw, h: H < 280 ? 24 : 28 + 8 * u };
            const kartH = sinirla(H * 0.21, 58, 84), ky = R.yol.y + R.yol.h + 5;
            if (ver) {
                const g = Math.min((E - 12) / (S.peron + 1.15), 88 * u, H * 0.3), ry = H - g - 10 - rp;
                peronH = g + 10;
                s = Math.min((ry - 5) / boy, (cx - 8) / topEn);
                R.vagon = [{ x: cx - 4 - (topEn / 2) * s, y: ry, k: s }];
                const x0 = (E - g * (S.peron + 1.15)) / 2;
                R.yuk = Array.from({ length: S.peron }, (_, i) => ({ x: x0 + g * (i + 0.5), y: H - g / 2 - 3, b: g }));
                R.zil = { x: x0 + g * (S.peron + 0.58), y: H - g / 2 - 3, b: g * 1.05 };
                R.kart = { x: cx, y: ky, w: cw, h: sinirla(ry - ky - 6, 50, 120 * u) };
                y0 = ry;
            } else {
                // çıkarmada vagonun altında inenlere şerit ayrılır; vagon genişliğe sığdığı kadar iri kalır, koltuk 56 px'in altına inmez
                const bosH = H - rp - 8 * u - 5, inenH = S.tur === 'cikar' ? sinirla(Math.max(bosH - boy * ((cx - 6) / topEn), Math.min(46 * u, bosH - boy * 0.56)), 0, 84 * u) : 0;
                peronH = 8 * u + inenH;
                const ry = H - peronH - rp, yan = Math.min((ry - 5) / boy, (cx - 6) / topEn), ust = S.tur === 'topla' ? Math.min((ry - 5 - 12 * u) / (2 * 218), (cx - 6) / Math.max(...enler)) : 0;
                R.kart = { x: cx, y: ky, w: cw, h: kartH };
                if (ust > yan) {
                    s = ust; R.ray2 = ry - 218 * s - 12 * u;
                    R.vagon = [{ x: cx - 4 - (enler[0] / 2) * s, y: R.ray2, k: s }, { x: cx - 4 - (enler[1] / 2) * s, y: ry, k: s }];
                } else {
                    s = yan;
                    let x = cx - 4 - topEn * s;
                    R.vagon = enler.map((e) => { const c = x + (e / 2) * s; x += e * s; return { x: c, y: ry, k: s }; });
                }
                if (S.tur === 'cikar') { const q = R.vagon[0]; R.inen = inenOlc(q.x, H, inenH, peronH + rp, s, u, enler[0] * s); R.inen.y -= 14 * R.inen.k + 2; }
                const ty = ky + kartH + 7, th0 = H - ty - 6, sut = n === 4 ? 2 : 3, sat = Math.ceil(n / sut), ara = 7;
                const tw = (cw - (sut - 1) * ara) / sut, th = Math.min((th0 - (sat - 1) * ara) / sat, tw * 1.25);
                R.bilet = Array.from({ length: n }, (_, i) => ({ x: cx + (i % sut) * (tw + ara), y: ty + (th0 - sat * th - (sat - 1) * ara) / 2 + Math.floor(i / sut) * (th + ara), w: tw, h: th }));
                y0 = ry;
            }
            R.loko = { x: R.vagon[0].x - (enler[0] / 2 + LOKO.en / 2 - 4) * s, k: s };
        }
        Object.assign(R, { s, ry: y0, rp, peronH, boy });
        return R;
    }

    // ---------------------------------------------------------------- arka plan
    function arkaCiz() {
        const { E0, H, ry, rp, peronH, s, boy, duz } = L, g = el.gok, u = L.u;
        el.kok.dataset.duzen = duz; el.kok.dataset.bolum = seviye;
        g.replaceChildren();
        [['bulut_0', 0.16, 0.10, 1.0, 74], ['bulut_2', 0.55, 0.05, 1.1, 92], ['bulut_0', 0.86, 0.17, 0.8, 110]].forEach(([ad, x, y, k, sure], i) => {
            const b = yer(h('div', 'ss-bulut'), { left: E0 * x, top: ry * y + 40 * u });
            b.style.animationDuration = sure + 's'; b.style.animationDelay = -sure * (0.2 + 0.3 * i) + 's';
            b.append(parca(ad, k * u * 1.15)); g.append(b);
        });
        const hk = Math.max(E0 / 1600, (ry * 0.62) / 330), t = h('div', 'ss-tepe');
        yer(t, { left: (E0 - 1600 * hk) / 2, top: ry - 306 * hk, width: 1600 * hk, height: 330 * hk });
        if (G) resimArka(t, 'tepeler');
        g.append(t);
        // İstasyon yalnız saati görünecekse durur: vagonun ardından çıkan tek çatı ucu anlaşılmıyor
        const son = L.vagon[L.vagon.length - 1], vagonSag = son.x + (VAGON[L.liste[L.liste.length - 1].tip].en / 2) * s + L.sol;
        const ik = Math.min((boy * s) / 145, 1.5 * u, L.duz === 'dik' ? (ry - L.kart.y - L.kart.h - 8) / 296 : 9), ix = duz === 'genis' ? E0 - 165 * Math.min(ik, 1.25 * u) : E0 * 0.72;
        if (duz !== 'basik' && L.ray2 === undefined && (150 * ik >= boy * s || vagonSag < E0 - 190 * u)) {
            const ist = yer(h('div', 'ss-istasyon'), { left: ix, top: ry - 6 * u });
            ist.append(parca('istasyon', 150 * ik >= boy * s ? ik : Math.min(ik, 1.25 * u))); g.append(ist);
        }
        const rs = rp / 22, rayYap = (y) => { const r = yer(h('div', 'ss-ray'), { top: y - 16 * rs, height: 46 * rs }); r.style.backgroundSize = Math.round(160 * rs * 1.6) + 'px ' + 46 * rs + 'px'; if (G) resimArka(r, 'ray'); return r; };
        if (L.ray2 !== undefined) g.append(yer(h('div', 'ss-cimen'), { top: L.ray2 - 4, height: ry - L.ray2 }), rayYap(L.ray2));
        g.append(rayYap(ry));
        const ps = Math.max(0.7, u);
        yer(el.peron, { top: H - peronH - 10 * ps, height: peronH + 10 * ps });
        el.peron.style.backgroundSize = Math.round(160 * ps) + 'px ' + 130 * ps + 'px';
        if (G) resimArka(el.peron, 'peron');
    }
    /** Döşenen resim css arka planı olur; inmezse altındaki düz renk kalır. */
    function resimArka(e, ad) {
        sayfaIste(ad).then(() => { e.style.backgroundImage = 'url("' + OyunGorsel.yol(id, ad) + '")'; }, () => {});
    }

    // ---------------------------------------------------------------- tren
    function tekerler(kok, liste, k) {
        liste.forEach(([x, r]) => {
            const t = yer(h('div', 'ss-teker'), { left: x * k, top: -r * k });
            t.append(yer(h('span', 'ss-duz-teker'), { width: 2 * r * k, height: 2 * r * k, left: -r * k, top: -r * k }), parca('teker', (r / 30) * k));
            kok.append(t);
        });
    }
    function lokoYap(k, poz) {
        const e = h('div', 'ss-loko', { 'aria-hidden': 'true' });
        const z = yer(h('div', 'ss-makinist'), { left: LOKO.zip[0] * k, top: -LOKO.zip[1] * k });
        z.append(...zipYap(k, poz));
        e.append(yer(h('span', 'ss-duz ss-duz-loko'), { left: -170 * k, top: -200 * k, width: 345 * k, height: 180 * k }), parca('loko_arka', k), z, parca('loko_on', k));
        tekerler(e, LOKO.teker, k);
        return e;
    }
    /** Zıp'ın pozları üst üste durur; hangisinin göründüğünü kök öğenin data-zip değeri söyler (bekle, el, sevinc). */
    const zipYap = (k, poz) => (poz ? ['zip_el_0', 'zip_el_1'] : ['zip_bekle', 'zip_el_0', 'zip_el_1', 'zip_sevinc']).map((ad) => parca(ad, k, 'ss-' + ad));
    const tekerYeri = (en) => [-1, 1].flatMap((d) => [-1, 1].map((q) => [d * (en / 2 - 72) + q * 25.6, 19]));
    const koltukYeri = (V, i) => ({ x: ((i % V.n) - (V.n - 1) / 2) * KOLTUK, y: ALT_KAT + (V.kat === 2 && i < V.n ? KAT : 0) });
    const yukYeri = (i) => (i < 5 ? { x: (i - 2) * KOLTUK, y: 106 } : { x: (i - 5 - 1.5) * KOLTUK, y: 177 });

    /** Vagon: arka katman · yolcular ya da yükler (.ic) · ön katman · tekerlekler · sayı rozetleri. Dayanak: ray üstü, vagonun ortası. */
    function vagonYap(tip, renk, k) {
        const V = VAGON[tip], e = h('div', 'ss-vagon ss-v-' + (renk || 'y')), ic = h('div', 'ss-ic'), rozet = h('div', 'ss-rozetler', { 'aria-hidden': 'true' });
        const duz = [yer(h('span', 'ss-duz ss-duz-ic'), { left: (-V.en / 2) * k, top: -(V.boy - 14) * k, width: V.en * k, height: (V.boy - 34) * k })];
        const on = Array.from({ length: Math.max(1, V.kat) }, (_, i) => yer(h('span', 'ss-duz ss-duz-on'), { left: (-V.en / 2) * k, top: -(86 + i * KAT) * k, width: V.en * k, height: 58 * k }));
        e.append(...duz, parca(V.ad + '_arka', k), ic, ...on, parca(V.ad + renk + '_on', k));
        tekerler(e, tekerYeri(V.en), k);
        e.append(rozet);
        // düz şekiller bu vagonun KENDİ sayfaları inince kalkar (iki katlı ve yük vagonu ayrı sayfada)
        const sayfalar = [V.ad + '_arka', V.ad + renk + '_on'].map((ad) => (kareBilgi(ad) || [])[0]), giydir = () => e.classList.add('resimli');
        if (G && sayfalar.every((s) => s && G.resim(s))) giydir(); else if (sayfalar.every(Boolean)) Promise.all(sayfalar.map(sayfaIste)).then(giydir, () => {});
        return { kok: e, ic, rozet, V, k };
    }
    function yolcuGovde(ad, k, poz) {
        const g = h('span', 'ss-govde ss-h-' + ad), pozlar = poz ? [poz] : ['bekle', 'mutlu'];
        g.append(yer(h('span', 'ss-duz-yolcu'), { width: 74 * k, height: 92 * k, left: -37 * k, top: -80 * k }), ...pozlar.map((p) => parca(ad + '_' + p, k, 'ss-' + p)));
        return g;
    }
    function yolcuDugme(W, ad, i, sira) {
        const y = koltukYeri(W.V, sira), k = W.k;
        const b = yer(h('button', 'ss-yolcu', { type: 'button', 'aria-label': HAYVAN_ADI[ad], 'data-yolcu': i }), { left: (y.x - KOLTUK / 2) * k, top: -(y.y + 118) * k, width: KOLTUK * k, height: (W.V === VAGON[10] ? 137 : 178) * k });
        const g = yolcuGovde(ad, k);
        yer(g, { left: (KOLTUK / 2) * k, top: 118 * k });
        g.style.animationDelay = -(i * 0.37) + 's';
        b.append(g);
        basinca(b, () => yolcuDokun(i));
        W.ic.append(b);
        return { dugme: b, govde: g, x: y.x, y: y.y, W, i };
    }

    // ---------------------------------------------------------------- soruyu çizer (boyut değişince de çağrılır: hâl T'den gelir)
    let yolcuListe = [], yukListe = [], biletler = [];
    function yerlestir() {
        L = yerlesim();
        sonBoy = el.kok.clientWidth + 'x' + el.kok.clientHeight;
        yer(el.katar, { left: L.sol }); yer(el.ust, { left: L.sol, width: L.E }); yer(el.alt, { left: L.sol }); yer(el.inen, { left: L.sol });
    }
    function ciz() {
        if (!T || !el.kok || !el.kok.clientWidth) return;
        const S = T.soru;
        yerlestir();
        el.ucan.replaceChildren(); el.katar.replaceChildren(); el.alt.replaceChildren(); el.inen.replaceChildren();
        parmaklar.clear();
        arkaCiz();
        // tren
        el.loko = yer(lokoYap(L.loko.k), { left: L.loko.x, top: L.ry });
        el.katar.append(el.loko);
        yolcuListe = []; yukListe = []; biletler = [];
        vagonlar = L.liste.map((v, j) => {
            const q = L.vagon[j], W = vagonYap(v.tip, v.renk, q.k);
            yer(W.kok, { left: q.x, top: q.y });
            el.katar.append(W.kok);
            for (let i = 0; i < v.say; i++) if (v.ilk + i < S.yolcu.length - inmis) yolcuListe[v.ilk + i] = yolcuDugme(W, S.yolcu[v.ilk + i], v.ilk + i, i);
            return W;
        });
        for (let i = inmis; i > 0; i--) inenYap(S.a - i);
        yolCiz(); kartCiz();
        if (S.tur === 'ver') yukCiz(); else biletCiz();
        rozetCiz();
        if (T.bilindi) hepsiSevinsin(false);
        if (elAcik) elGizle();
        bosta();
    }
    /** Yukarıdaki yol: küçük tren, her doğru yanıtta bir vagon uzar. */
    function yolCiz() {
        const q = L.yol, k = Math.min(q.h / 58, q.w / (76 + 5 * 66)), lk = (52 * k) / LOKO.boy;
        if (!el.yol) { el.yol = h('div', 'ss-yol', { role: 'img' }); el.ust.append(el.yol); }
        el.yol.replaceChildren();
        const w = (76 + 5 * 66) * k;
        yer(el.yol, { left: q.x + (q.w - w) / 2, top: q.y, width: w, height: q.h });
        const loko = yer(h('div', 'ss-sifir'), { left: 36 * k, top: q.h - 3 });
        loko.append(parca('loko_arka', lk), parca('loko_on', lk));
        LOKO.teker.forEach(([x, r]) => { const t = yer(h('div', 'ss-sifir'), { left: x * lk, top: -r * lk }); t.append(parca('teker', (r / 30) * lk)); loko.append(t); });
        el.yol.append(loko);
        el.yuva = Array.from({ length: M.SORU }, (_, i) => {
            const b = yer(h('div', 'ss-yuva'), { left: (76 + 66 * i) * k, top: q.h - 54 * k, width: 62 * k, height: 54 * k });
            b.style.fontSize = Math.max(15, 22 * k) + 'px';
            el.yol.append(b);
            return b;
        });
        T.sorular.forEach((S, i) => { if (i < T.no || (i === T.no && T.bilindi && asama !== 'dogru')) yuvaDoldur(i, false); });
        el.yol.setAttribute('aria-label', 'Trende ' + T.dogru + ' vagon var, ' + M.SORU + ' vagon olunca tren kalkacak');
    }
    function yuvaDoldur(i, canli) {
        const b = el.yuva[i]; if (!b || b.classList.contains('dolu')) return;
        const k = b.clientWidth / 62;
        b.classList.add('dolu');
        const p = yer(h('span', 'ss-sifir'), { left: 31 * k, top: 53 * k });
        p.append(parca('mini_vagon', k * 0.98));
        b.append(p, h('b', '', { text: T.sorular[i].yanit }));
        if (canli) oynat(b, [{ transform: 'scale(1.7)' }, { transform: 'scale(.9)' }, { transform: 'none' }], 420);
        el.yol.setAttribute('aria-label', 'Trende ' + T.dogru + ' vagon var, ' + M.SORU + ' vagon olunca tren kalkacak');
    }
    /** Soru kartı: Makinist Zıp'ın konuşma balonu. Resimle anlatır (yüz = ?, 3 + 2 = ?, 4 nokta), yazı yalnız ektir. */
    function kartCiz() {
        const S = T.soru, q = L.kart, sayi = (x, c) => h('b', 'ss-sayi ' + (c || ''), { text: x });
        if (el.kart) el.kart.remove();
        if (el.zip) { el.zip.remove(); el.zip = null; }
        el.kart = yer(h('div', 'ss-kart ss-kuyruk-' + (q.kuyruk || 'yok') + ''), { left: q.x, top: q.y, width: q.w, height: q.h });
        if (q.ok) el.kart.style.setProperty('--ok', q.ok + 'px');
        const gor = h('div', 'ss-gor'), f = Math.min(q.h * 0.5, 132);
        el.yuvaSoru = h('b', 'ss-soru', { text: T.bilindi ? S.yanit : '?' });
        if (T.bilindi) el.yuvaSoru.classList.add('dolu');
        if (S.tur === 'say') {
            gor.append(h('span', 'ss-yuzler', {}, [...new Set(S.yolcu)].slice(0, 3).map((a) => yuz(a, f * 1.12))), sayi('=', 'im'), el.yuvaSoru);
        } else if (S.tur === 'topla') gor.append(sayi(S.a, 'sa'), sayi('+', 'im'), sayi(S.b, 'sb'), sayi('=', 'im'), el.yuvaSoru);
        else if (S.tur === 'cikar') gor.append(sayi(S.a, 'sa'), sayi('−', 'im'), sayi(S.b, 'sc'), sayi('=', 'im'), el.yuvaSoru);
        else {
            const y = h('span', 'ss-yuk-simge', { 'aria-hidden': 'true' }, kucuk('y_' + S.yuk.ad, 84, 42, 46, f * 1.1));
            el.nokta = Array.from({ length: S.yanit }, () => h('i', ''));
            gor.append(sayi(S.yanit, 'istek'), h('span', 'ss-noktalar', { 'aria-hidden': 'true' }, el.nokta), y);
            el.yuvaSoru = gor.firstChild;
        }
        const alt = h('div', 'ss-soz'), oku = OyunOku.dugme(() => M.okunus(T.soru), 'ss-oku');
        alt.append(h('p', '', { text: M.metin(S) }));
        el.kart.append(gor, alt, oku);
        el.ust.append(el.kart);
        el.kart.style.setProperty('--f', f + 'px');
        // yazı kutuya sığana kadar küçülür; ölçü %5 geniş harfle alınır (aynı yazıyı Android ve Linux daha geniş çizer)
        el.kart.classList.add('ss-olcum');
        const tasiyor = () => gor.lastChild.getBoundingClientRect().right - gor.firstChild.getBoundingClientRect().left > gor.clientWidth + 1 || gor.offsetHeight + alt.offsetHeight + (q.h < 66 ? 11 : 20) > q.h || alt.scrollWidth > alt.clientWidth + 1;
        for (let k = 0.95; k > 0.3 && tasiyor(); k -= 0.05) el.kart.style.setProperty('--f', Math.max(18, f * k) + 'px');
        el.kart.classList.remove('ss-olcum');
        if (L.zip) { el.zip = yer(h('div', 'ss-zip', { 'aria-hidden': 'true' }), { left: L.zip.x, top: L.zip.y }); el.zip.append(...zipYap(L.zip.k * 0.82)); el.ust.append(el.zip); }
    }
    function biletCiz() {
        const S = T.soru;
        biletler = S.secenek.map((n, i) => {
            const q = L.bilet[i], b = yer(h('button', 'ss-bilet ss-b' + (i % 4), { type: 'button', 'aria-label': n + ' numaralı bilet', 'data-sayi': n }), { left: q.x, top: q.y, width: q.w, height: q.h });
            const k = q.h / 100, z = yer(h('span', 'ss-sifir'), { left: q.w / 2, top: q.h / 2 }), p = parca('bilet_' + (i % 4), k);
            p.style.transform = 'scaleX(' + (q.w / (112 * k)).toFixed(3) + ')';
            z.append(p);
            b.style.fontSize = Math.min(q.h * 0.62, q.w * 0.56) + 'px';
            b.append(z, h('b', '', { text: n }));
            if (T.denenen.has(n)) b.disabled = true;
            if (T.bilindi) { b.disabled = true; if (n === S.yanit) b.classList.add('dogru'); }
            if (!T.bilindi && T.ipucuVar() && n === S.yanit) b.classList.add('parla');
            basinca(b, () => biletSec(n));
            el.alt.append(b);
            return b;
        });
        biletGoster();
    }
    /** İnenler bitmeden biletler çıkmaz: önce olay, sonra soru. */
    function biletGoster() { const gizle = T.soru.tur === 'cikar' && !indi; el.alt.classList.toggle('gizli', gizle); biletler.forEach((b) => { b.tabIndex = gizle ? -1 : 0; }); }
    const biletBul = (n) => biletler.find((b) => +b.dataset.sayi === n);

    // ---------------------------------------------------------------- akış
    function soruBasla() {
        const S = T.soru, o = ++gonderim;
        asama = 'gel'; kilit = true; indi = false; inmis = 0; hazirla = true;
        ciz();
        hazirla = false;
        // lokomotif yeni ölçüsüne kayar, vagon sağdan gelip takılır
        if (oncekiLoko && !sakin) oynat(el.loko, [{ transform: 'translate(' + (oncekiLoko.x - L.loko.x) + 'px,0) scale(' + oncekiLoko.k / L.loko.k + ')' }, { transform: 'none' }], 420);
        else if (T.no === 0) { oynat(el.loko, [{ transform: 'translateX(' + (-L.loko.x - LOKO.en * L.loko.k) + 'px)' }, { transform: 'none' }], 700); }
        oncekiLoko = { x: L.loko.x, k: L.loko.k };
        ses('whoosh');
        let sure = 0;
        vagonlar.forEach((W, i) => {
            const uzak = L.E0 - L.vagon[i].x + (W.V.en / 2 + 40) * W.k, bekle = i * 260, ms = 620;
            oynat(W.kok, [{ transform: 'translateX(' + uzak + 'px)' }, { transform: 'translateX(' + -10 * W.k + 'px)', offset: 0.86 }, { transform: 'none' }], ms, { delay: bekle, fill: 'backwards' });
            don(W.kok, uzak, 19 * W.k, ms, bekle);
            sure = Math.max(sure, bekle + (sakin ? 60 : ms));
        });
        const cikan = S.tur === 'ver' ? [...yukListe.map((y) => y.dugme), el.zil] : biletler;
        if (S.tur !== 'cikar') cikan.forEach((b, i) => oynat(b, [{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: 180 + i * 55, fill: 'backwards', easing: 'cubic-bezier(.3,1.5,.5,1)' }));
        sonra(() => { if (o !== gonderim) return; ses('tap'); if (S.tur === 'cikar') yolcuInsin(o); else sor(); }, sure);
        duman(o);
    }
    /** Tekerlekler gidilen yol kadar döner. */
    function don(kok, yol, r, ms, bekle, yumusak) {
        if (sakin) return;
        kok.querySelectorAll('.ss-teker').forEach((t) => oynat(t, [{ transform: 'rotate(' + yol / r + 'rad)' }, { transform: 'none' }], ms, { delay: bekle || 0, fill: 'backwards', ...(yumusak ? { easing: yumusak } : null) }));
    }
    function sor() {
        asama = 'soru'; kilit = false;
        const S = T.soru;
        el.duyuru.textContent = M.metin(S);
        soyle(M.okunus(S));
        // ilk soruda (iki tavşan) el, saymayı kendisi gösterir: ilkine dokunur, üstünde "1" çıkar
        if (seviye === 1 && T.no === 0 && !T.sayilan.length) {
            ogretiyor = true;
            sonra(() => { if (!ogretiyor || T.sayilan.length) return; elGoster(yolcuListe[0].dugme); }, 500);
            sonra(() => { if (!ogretiyor || T.sayilan.length) return; yolcuDokun(0, true); }, 1500);
        }
        bosta(T.no === 0 ? (S.tur === 'ver' ? 1300 : 3200) : 0);
    }
    function yolcuInsin(o) {
        const S = T.soru;
        let t = 350;
        for (let i = S.a - 1; i >= S.yanit; i--, t += 440) {
            sonra(() => {
                if (o !== gonderim || indi) return;
                const y = yolcuListe[i]; if (!y) return;
                ses('pop');
                const q = orta(y.dugme);
                inmis = S.a - i;
                inenYap(i, { x: q.x, y: q.y - q.h / 2 + 118 * y.W.k, k: y.W.k });
                y.dugme.remove(); yolcuListe.length = i;
            }, t);
        }
        sonra(() => {
            if (o !== gonderim) return;
            indi = true;
            biletGoster();
            biletler.forEach((b, i) => oynat(b, [{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: i * 55, fill: 'backwards', easing: 'cubic-bezier(.3,1.5,.5,1)' }));
            sor();
        }, t + 250);
    }
    /** İnen yolcu peronda bavuluyla el sallar. koltuk: indiği yer, oradan perona atlar. */
    function inenYap(i, koltuk) {
        const S = T.soru, q = L.inen, n = i - S.yanit, x = q.x + (n - (S.b - 1) / 2) * q.ara, e = yer(h('div', 'ss-inen'), { left: x, top: q.y });
        const g = yolcuGovde(S.yolcu[i], q.k, 'mutlu'), b = yer(h('span', 'ss-sifir'), { left: 20 * q.k, top: 12 * q.k });
        b.append(parca('bavul', q.k * 0.62));
        g.style.animationDelay = -(i * 0.31) + 's';
        e.append(yer(h('span', 'ss-golge'), { width: 84 * q.k, height: 14 * q.k, left: -42 * q.k, top: 6 * q.k }), g, b);
        el.inen.append(e);
        if (!koltuk) return;
        const dx = koltuk.x - L.sol - x, dy = koltuk.y - q.y, b0 = koltuk.k / q.k, git = (a, y, b) => 'translate(' + dx * a + 'px,' + y + 'px) scale(' + b + ')';
        oynat(e, [{ transform: git(1, dy, b0) }, { transform: git(0.8, dy - 34 * koltuk.k, b0), offset: 0.35, easing: 'ease-in' }, { transform: git(0, 0, 1), offset: 0.86 }, { transform: 'scale(1.06,.92)', offset: 0.92 }, { transform: 'none' }], 620, { easing: 'ease-out' });
    }

    // ---------------------------------------------------------------- saymak
    const sayilacak = () => yolcuListe.length;
    function rozet(W, x, y, n, sinif) {
        const boy = sinirla(42 * W.k, 28, 66), r = yer(h('span', 'ss-rozet ' + (sinif || ''), { text: n }), { left: x * W.k - boy / 2, top: -y * W.k - boy * 0.62, width: boy, height: boy });
        r.style.fontSize = boy * 0.62 + 'px';
        W.rozet.append(r);
        return r;
    }
    function rozetCiz() {
        vagonlar.forEach((W) => W.rozet.replaceChildren());
        if (T.soru.tur === 'ver') return;
        T.sayilan.forEach((i, k) => { const y = yolcuListe[i]; if (y) rozet(y.W, y.x, y.y + 116, k + 1); });
    }
    function zipla(govde, k, yuksek) { oynat(govde, [{ transform: 'none' }, { transform: 'translateY(' + -(yuksek || 20) * k + 'px) scale(.96,1.06)', offset: 0.4 }, { transform: 'scale(1.05,.95)', offset: 0.78 }, { transform: 'none' }], 380); }
    function yolcuDokun(i, ogreten) {
        const y = yolcuListe[i];
        if (!y || asama === 'gel' || asama === 'gosteri') return;
        if (!ogreten) ogretiyor = false;
        zipla(y.govde, y.W.k);
        y.dugme.classList.add('mutlu'); sonra(() => { if (!T.bilindi) y.dugme.classList.remove('mutlu'); }, 700);
        if (kilit) return;                                  // vagon kendini sayarken ya da soru bittiyse yalnız sevinir
        const n = T.say(i);
        if (!n) { ses('flip'); bosta(); return; }
        ses('pop');
        soyle(M.sayiSoz(n));
        y.dugme.setAttribute('aria-label', HAYVAN_ADI[T.soru.yolcu[i]] + ', ' + n);
        const r = rozet(y.W, y.x, y.y + 116, n);
        oynat(r, [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }], 300);
        const tamam = n === sayilacak();
        if (tamam) { r.classList.add('son'); biletler.forEach((b, k) => { if (!b.disabled) oynat(b, [{ transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }], 360, { delay: 260 + k * 70 }); }); }
        elGizle();
        const ders = seviye === 1 && T.no === 0;
        bosta(ders ? (ogreten ? 250 : 500) : 0);
    }
    /** Yanlışta: sayı rozetleri silinir, yolcular sırayla kendileri sayılır; sonunda soru yeniden açılır. */
    function kendiSay(bitince) {
        const n = T.soru.tur === 'ver' ? T.vagonda.length : sayilacak(), adim = n > 5 ? 380 : 500, o = gonderim;
        T.sayimiSil(); rozetCiz(); elGizle();
        for (let i = 0; i < n; i++) {
            sonra(() => {
                if (o !== gonderim) return;
                ses('pop'); soyle(M.sayiSoz(i + 1));
                let r;
                if (T.soru.tur === 'ver') {
                    const y = yukYeri(i), W = vagonlar[0], g = yukListe[T.vagonda[i]];
                    r = rozet(W, y.x, y.y + 14, i + 1, i >= T.soru.yanit ? 'fazla' : '');
                    if (g) zipla(g.dugme.firstChild, W.k, 12);
                    if (el.nokta[i]) el.nokta[i].classList.add('dolu');
                } else { const y = yolcuListe[i]; if (!y) return; r = rozet(y.W, y.x, y.y + 116, i + 1); zipla(y.govde, y.W.k, 16); }
                if (i === n - 1 && T.soru.tur !== 'ver') r.classList.add('son');          // yeşil = doğru sayı; yük bölümünde yanlış yükün sonu yeşil olmaz
                oynat(r, [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'none' }], 260);
            }, 420 + i * adim);
        }
        sonra(() => { if (o === gonderim) bitince(); }, 420 + n * adim + 350);
    }

    // ---------------------------------------------------------------- yanıt
    function biletSec(n) {
        if (kilit || T.soru.tur === 'ver') return;
        const b = biletBul(n), r = T.sec(n);
        ogretiyor = false; elGizle();
        if (r === 'dogru') { dogru(b); return; }
        if (r !== 'yanlis') return;
        kilit = true; asama = 'say';
        cb.onWrong();
        b.classList.add('sallan'); b.disabled = true;
        el.kok.classList.add('sayiyor');
        soyle('Birlikte sayalım.');
        kendiSay(() => {
            el.kok.classList.remove('sayiyor');
            asama = 'soru'; kilit = false;
            T.sayilan = yolcuListe.map((_, i) => i);
            if (T.ipucuVar()) { const d = biletBul(T.soru.yanit); if (d) d.classList.add('parla'); }
            soyle(M.metin(T.soru));
            bosta();
        });
    }
    function dogru(dugme) {
        const S = T.soru, o = gonderim, son = T.no + 1 >= M.SORU;
        kilit = true; asama = 'dogru';
        biletler.forEach((b) => { b.disabled = true; });
        cb.onCorrect();
        // Bölümün son vagonu: yıldız HEMEN yazılır; çocuk tren giderken çıksa da yitmez (motor sonunda aynı değeri yazar, yeniden sayılmaz)
        if (son) { try { Progress.setLevelStars(id, seviye, GameEngine.calculateStars()); } catch (e) { console.warn('Yıldız erken yazılamadı:', e); } }
        soyle('Evet, ' + M.sayiSoz(S.yanit) + '!');
        el.duyuru.textContent = 'Doğru: ' + S.yanit;
        const q = orta(dugme);
        try { const r = dugme.getBoundingClientRect(); Particles.sparkle(r.left + r.width / 2, r.top + r.height / 2, 8); } catch (e) { /* süs */ }
        dugme.classList.add('dogru');
        // sayı biletten soru kartındaki yerine uçar
        const y = orta(el.yuvaSoru), u = yer(h('b', 'ss-ucan-sayi', { text: S.yanit }), { left: q.x, top: q.y });
        const yaz = () => { if (o !== gonderim) return; el.yuvaSoru.textContent = S.yanit; el.yuvaSoru.classList.add('dolu'); oynat(el.yuvaSoru, [{ transform: 'scale(1.5)' }, { transform: 'none' }], 260); };
        if (S.tur !== 'ver') { el.ucan.append(u); oynat(u, [{ transform: 'translate(-50%,-50%) scale(1.3)' }, { transform: 'translate(-50%,-50%) translate(' + (y.x - q.x) + 'px,' + (y.y - q.y) + 'px) scale(1)' }], 420, { fill: 'forwards' }); sonra(() => { u.remove(); yaz(); }, sakin ? 30 : 420); } else yaz();
        if (S.tur === 'topla' && L.vagon[0].y === L.vagon[1].y) { const d = 14 * L.s; vagonlar[1].kok.animate && oynat(vagonlar[1].kok, [{ transform: 'none' }, { transform: 'translateX(' + -d + 'px)', offset: 0.5 }, { transform: 'none' }], 500); }
        hepsiSevinsin(true);
        sonra(() => { if (o === gonderim) trenUzar(son); }, 1250);
    }
    function hepsiSevinsin(canli) {
        el.kok.dataset.zip = 'sevinc';
        yolcuListe.forEach((y, i) => { if (!y) return; y.dugme.classList.add('mutlu'); if (canli) sonra(() => zipla(y.govde, y.W.k, 24), 90 * (i % 5)); });
        if (canli && T.soru.tur === 'ver') T.vagonda.forEach((i, k) => { const g = yukListe[i]; if (g) sonra(() => zipla(g.dugme.firstChild, L.s, 14), 70 * k); });
    }
    /** Vagon küçülüp yukarıdaki trene takılır; sonra sıradaki soru ya da tren geçişi. */
    function trenUzar(son) {
        const o = gonderim, hedef = orta(el.yuva[T.no]);
        ses('whoosh');
        vagonlar.forEach((W, i) => {
            const q = L.vagon[i], k = hedef.w / (W.V.en * W.k);
            oynat(W.kok, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (hedef.x - L.sol - q.x) + 'px,' + (hedef.y + hedef.h * 0.4 - q.y) + 'px) scale(' + k + ')', opacity: 0.6 }], 480, { easing: 'cubic-bezier(.5,0,.7,.6)', fill: 'forwards' });
        });
        el.inen.classList.add('git'); el.alt.classList.add('git');
        sonra(() => {
            if (o !== gonderim) return;
            vagonlar.forEach((W) => { W.kok.style.visibility = 'hidden'; });
            ses('tap');
            yuvaDoldur(T.no, true);
            sonra(() => {
                if (o !== gonderim) return;
                el.inen.classList.remove('git'); el.alt.classList.remove('git');
                delete el.kok.dataset.zip;
                if (T.ileri()) soruBasla(); else gosteri();
            }, son ? 420 : 260);
        }, sakin ? 30 : 480);
    }

    // ---------------------------------------------------------------- bölüm sonu: çocuğun kurduğu tren geçer
    function gosteri() {
        asama = 'gosteri'; gonderim++; kilit = true;
        elGizle();
        el.kok.classList.add('ss-gosteri');
        trenGecis = null;
        soyle('Tren kalkıyor!');
        el.duyuru.textContent = 'Tren kalkıyor!';
        gosteriKur();
        ses('star');
        sonra(() => cb.onComplete(), GOSTERI);
    }
    function gosteriKur() {
        el.katar.replaceChildren(); el.alt.replaceChildren(); el.inen.replaceChildren(); el.ucan.replaceChildren();
        const enler = T.sorular.map((S) => vagonListe(S)).flat(), boy = Math.max(LOKO.boy, ...enler.map((v) => VAGON[v.tip].boy));
        const toplam = LOKO.en + enler.reduce((a, v) => a + VAGON[v.tip].en + PAY, 0);
        const k = sinirla(Math.min((L.ry - 20) / boy, Math.max((L.E0 * 2.4) / toplam, (L.ry * 0.42) / boy)), 0.3, 1.5), t = h('div', 'ss-uzun-tren');
        yer(t, { left: 0, top: L.ry });
        const loko = yer(lokoYap(k, 'el'), { left: (LOKO.en / 2) * k, top: 0 });
        t.append(loko);
        let x = (LOKO.en - 4) * k;
        T.sorular.forEach((S) => vagonListe(S).forEach((v, j) => {
            const V = VAGON[v.tip], W = vagonYap(v.tip, S.tur === 'topla' ? v.renk : v.renk && (T.sorular.indexOf(S) % 2 && v.tip !== 10 ? 'b' : 'a'), k), n = S.tur === 'ver' ? S.yanit : S.tur === 'topla' ? v.say : S.yanit;
            yer(W.kok, { left: x + ((V.en + PAY) / 2) * k, top: 0 }); x += (V.en + PAY) * k;
            for (let i = 0; i < n; i++) {
                const q = S.tur === 'ver' ? yukYeri(i) : koltukYeri(V, i), e = yer(h('div', 'ss-sifir'), { left: q.x * k, top: -q.y * k });
                if (S.tur === 'ver') e.append(yukGovde(S.yuk.ad, k)); else { const g = yolcuGovde(S.yolcu[(j ? S.a : 0) + i], k, (i + T.sorular.indexOf(S)) % 3 ? 'mutlu' : 'bekle'); g.style.animationDelay = -(i * 0.23) + 's'; e.append(g); }
                W.ic.append(e);
            }
            t.append(W.kok);
        }));
        el.katar.append(t);
        if (sakin) { yer(t, { left: Math.max(8, (L.E0 - x) / 2) }); return; }
        const yol = L.E0 + x + 40 * k, egri = 'cubic-bezier(.25,.35,.6,.75)';
        const gecen = trenGecis ? trenGecis.currentTime : 0;          // geçerken ekran dönerse tren baştan başlamaz, kaldığı yerden sürer
        trenGecis = oynat(t, [{ transform: 'translateX(' + L.E0 + 'px)' }, { transform: 'translateX(' + (L.E0 - yol) + 'px)' }], TREN_GECIS, { easing: egri, fill: 'both' });
        if (trenGecis && gecen) trenGecis.currentTime = gecen;
        t.querySelectorAll('.ss-teker').forEach((w) => oynat(w, [{ transform: 'none' }, { transform: 'rotate(' + -yol / (24 * k) + 'rad)' }], TREN_GECIS, { easing: egri }));
        const o = gonderim, puf = () => { if (o !== gonderim || !t.isConnected) return; pufla(loko, k, 1.3); sonra(puf, 210); };
        puf();
    }
    function duman(o) {
        if (sakin) return;
        const puf = () => { if (o !== gonderim || !el.loko || !el.loko.isConnected) return; if (L.loko.x > -60 * L.loko.k) pufla(el.loko, L.loko.k, 0.8); sonra(puf, 1500); };
        sonra(puf, 200);
    }
    function pufla(loko, k, boy) {
        const p = yer(h('div', 'ss-sifir ss-puf'), { left: LOKO.baca[0] * k, top: -LOKO.baca[1] * k });
        p.append(parca('duman', k * boy));
        loko.prepend(p);
        const a = oynat(p, [{ transform: 'scale(.3)', opacity: 0.95 }, { transform: 'translate(' + 46 * k + 'px,' + -70 * k + 'px) scale(1.2)', opacity: 0.75, offset: 0.6 }, { transform: 'translate(' + 90 * k + 'px,' + -104 * k + 'px) scale(1.5)', opacity: 0 }], 1500, { easing: 'ease-out', fill: 'forwards' });
        if (a) a.onfinish = () => p.remove(); else p.remove();
    }

    // ---------------------------------------------------------------- "bana N tane ver"
    function yukGovde(ad, k) { const g = h('span', 'ss-yuk-govde'); g.append(yer(h('span', 'ss-duz-yuk ss-y-' + ad), { width: 66 * k, height: 66 * k, left: -33 * k, top: -33 * k }), parca('y_' + ad, k)); return g; }
    function yukCiz() {
        const S = T.soru;
        yukListe = L.yuk.map((q, i) => {
            const b = h('button', 'ss-yuk', { type: 'button', 'aria-label': S.yuk.soz, 'data-yuk': i }), y = { dugme: b, i };
            yukTut(b, i);
            return y;
        });
        yukListe.forEach((y) => yukKoy(y.i, false));
        const z = L.zil, b = yer(h('button', 'ss-zil', { type: 'button', 'aria-label': 'Zili çal' }), { left: z.x - z.b / 2, top: z.y - z.b / 2, width: z.b, height: z.b });
        const zk = z.b / 150, s = yer(h('span', 'ss-sifir ss-zil-can'), { left: z.b / 2, top: z.b * 0.34 });
        s.append(parca('zil', zk));
        b.append(s);
        b.disabled = T.bilindi;
        basinca(b, zilCal);
        el.zil = b; el.alt.append(b);
        yukGoster(false);
    }
    /** Karttaki noktalar vagondaki yük kadar dolar; zilin "bana bas" halkası yalnız istenen sayıda yanar. */
    function yukGoster(canli) {
        const n = T.bilindi ? T.soru.yanit : T.vagonda.length;
        el.nokta.forEach((d, i) => {
            if (canli && i < n && !d.classList.contains('dolu')) oynat(d, [{ transform: 'scale(1.9)' }, { transform: 'none' }], 320, { delay: 160, fill: 'backwards' });
            d.classList.toggle('dolu', i < n);
        });
        el.zil.classList.toggle('hazir', !kilit && !T.bilindi && n === T.soru.yanit);
    }
    /** Yük düğmesini olması gereken yere koyar: peronda kendi yeri ya da vagonda sırası. canli: kopyası uçar, düğme yerinde belirir. */
    function yukKoy(i, canli, nereden) {
        const y = yukListe[i], b = y.dugme, sira = T.vagonda.indexOf(i), W = vagonlar[0], odak = document.activeElement === b;
        const ilk = canli && (nereden || orta(b));
        let k, boy;
        if (sira >= 0) {
            const q = yukYeri(sira); k = W.k; boy = KOLTUK * k;
            yer(b, { left: (q.x - KOLTUK / 2) * k, top: -(q.y + (sira < 5 ? 36 : 74)) * k, width: boy, height: 110 * k });
            if (b.parentNode !== W.ic) W.ic.append(b);
            y.ox = boy / 2; y.oy = (sira < 5 ? 36 : 74) * k;
        } else {
            const q = L.yuk[i]; boy = q.b; k = Math.min(q.b / 90, W.k * 1.5);
            yer(b, { left: q.x - boy / 2, top: q.y - boy / 2, width: boy, height: boy });
            if (b.parentNode !== el.alt) el.alt.insertBefore(b, el.zil && el.zil.parentNode === el.alt ? el.zil : null);
            y.ox = boy / 2; y.oy = boy / 2;
        }
        const g = yukGovde(T.soru.yuk.ad, k); yer(g, { left: y.ox, top: y.oy });
        b.replaceChildren(g);
        b.classList.toggle('vagonda', sira >= 0);
        b.disabled = T.bilindi;
        b.setAttribute('aria-label', T.soru.yuk.soz + (sira >= 0 ? ', vagonda' : ''));
        if (odak) b.focus({ preventScroll: true });
        if (!canli || sakin) return;
        const son = orta(b), sx = son.x - son.w / 2 + y.ox, sy = son.y - son.h / 2 + y.oy, u = yer(h('div', 'ss-sifir'), { left: sx, top: sy }), tut = (y.tut = (y.tut || 0) + 1);
        u.append(yukGovde(T.soru.yuk.ad, k)); el.ucan.append(u);
        g.style.opacity = 0;
        const dx = ilk.x - sx, dy = ilk.y - sy, tepe = Math.min(dy, 0) - 34 * W.k;
        oynat(u, [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(' + dx * 0.4 + 'px,' + tepe + 'px)', offset: 0.55 }, { transform: 'none' }], 330, { easing: 'ease-in-out', fill: 'both' });
        sonra(() => { u.remove(); if (y.tut === tut) g.style.opacity = ''; }, 330);
    }
    function yukTut(b, i) {
        const birak = (o, yut) => {
            const p = parmaklar.get(o.pointerId); if (!p || p.i !== i) return;
            parmaklar.delete(o.pointerId); b.classList.remove('tutulu');
            if (p.kopya) p.kopya.remove();
            const g = b.firstChild; if (g) g.style.opacity = '';
            if (yut || kilit) return;
            const konum = { x: o.clientX - p.kx, y: o.clientY - p.ky };
            if (!p.surukle) { if (Date.now() - p.t < 1500) yukDegis(i); return; }
            const V = vagonlar[0], w = L.vagon[0], ic = Math.abs(konum.x - L.sol - w.x) < (V.V.en / 2) * V.k + YAKALAMA && konum.y > w.y - V.V.boy * V.k - YAKALAMA && konum.y < w.y + YAKALAMA;
            if (ic !== T.vagonda.includes(i)) yukDegis(i, konum); else yukKoy(i, true, konum);
        };
        b.addEventListener('pointerdown', (o) => {
            if (o.button || kilit || b.disabled) return;
            o.preventDefault(); islendi = true;
            for (const p of parmaklar.values()) if (p.i === i) return;
            const kr = el.kok.getBoundingClientRect();
            parmaklar.set(o.pointerId, { i, x: o.clientX, y: o.clientY, kx: kr.left, ky: kr.top, t: Date.now(), surukle: false, kopya: null });
            b.classList.add('tutulu'); elGizle(); bosta();
            try { b.setPointerCapture(o.pointerId); } catch (e) { /* eski tarayıcı */ }
        });
        b.addEventListener('pointermove', (o) => {
            const p = parmaklar.get(o.pointerId); if (!p || p.i !== i) return;
            if (!p.surukle && Math.hypot(o.clientX - p.x, o.clientY - p.y) > 10) {
                p.surukle = true;
                p.kopya = h('div', 'ss-sifir ss-suruklenen'); p.kopya.append(yukGovde(T.soru.yuk.ad, Math.min(L.yuk[i].b / 90, L.s * 1.5) * 1.12));
                el.ucan.append(p.kopya); if (b.firstChild) b.firstChild.style.opacity = 0;
            }
            if (p.kopya) yer(p.kopya, { left: o.clientX - p.kx, top: o.clientY - p.ky });
        });
        b.addEventListener('pointerup', (o) => birak(o, false));
        b.addEventListener('pointercancel', (o) => birak(o, true));
        b.addEventListener('click', (o) => { if (!o.detail && !kilit) yukDegis(i); });
    }
    function yukDegis(i, nereden) {
        if (kilit) return;
        const W = vagonlar[0];
        W.rozet.replaceChildren(); yukListe.forEach((y) => y.dugme.classList.remove('parla'));
        elGizle();
        if (T.vagonda.includes(i)) { T.indir(i); ses('flip'); yukKoy(i, true, nereden); T.vagonda.forEach((j) => yukKoy(j, false)); } else {
            const n = T.yukle(i); ses('pop'); soyle(M.sayiSoz(n)); yukKoy(i, true, nereden);
            const q = yukYeri(n - 1), r = rozet(W, q.x, q.y + 14, n, n > T.soru.yanit ? 'fazla' : '');
            oynat(r, [{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.3 }, { transform: 'none', offset: 0.45 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'scale(.8)', opacity: 0 }], 1100, { delay: 220, fill: 'backwards' });
            sonra(() => r.remove(), 1320);
        }
        yukGoster(true);
        bosta();
    }
    function zilCal() {
        if (kilit || T.soru.tur !== 'ver') return;
        const r = T.zil(), S = T.soru, W = vagonlar[0], g = el.zil.firstChild;
        elGizle();
        ses('star');
        oynat(g, [{ transform: 'rotate(0)' }, { transform: 'rotate(22deg)' }, { transform: 'rotate(-18deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'none' }], 620);
        if (r === 'bos') { bosta(500); return; }
        if (r === 'dogru') {
            yukListe.forEach((y) => { y.dugme.disabled = true; }); el.zil.disabled = true;
            yukGoster(false);
            W.rozet.replaceChildren();
            T.vagonda.forEach((_, i) => { const q = yukYeri(i); rozet(W, q.x, q.y + 14, i + 1, i + 1 === S.yanit ? 'son' : ''); });
            dogru(el.zil);
            return;
        }
        if (r === 'yanlis') cb.onWrong();
        kilit = true; asama = 'say';
        el.kok.classList.add('sayiyor');
        el.zil.classList.remove('hazir');
        el.nokta.forEach((n) => n.classList.remove('dolu'));
        kendiSay(() => {
            el.kok.classList.remove('sayiyor');
            asama = 'soru'; kilit = false;
            yukGoster(false);
            const fark = S.yanit - T.vagonda.length;
            soyle(fark > 0 ? 'Biraz daha yükle. ' + M.sayiSoz(S.yanit) + ' tane olsun.' : 'Fazla oldu. ' + M.sayiSoz(S.yanit) + ' tane olsun.');
            if (T.ipucuVar()) {
                if (fark > 0) yukListe.filter((y) => !T.vagonda.includes(y.i)).slice(0, fark).forEach((y) => y.dugme.classList.add('parla'));
                else T.vagonda.slice(S.yanit).forEach((i) => yukListe[i].dugme.classList.add('parla'));
            }
            bosta(900);
        });
    }

    // ---------------------------------------------------------------- gösteren el: çocuk durunca sıradaki işi gösterir
    function bosta(ms) {
        if (bostaT) iptal(bostaT);
        bostaT = 0;
        if (asama !== 'soru' || kilit || hazirla) return;
        bostaT = sonra(() => { bostaT = 0; const e = sirada(); if (e) elGoster(e); }, ms || 7500);
    }
    function sirada() {
        const S = T.soru;
        if (kilit) return null;
        if (S.tur === 'ver') {
            const k = T.vagonda.length;
            if (k === S.yanit) return el.zil;
            const y = k < S.yanit ? yukListe.find((q) => !T.vagonda.includes(q.i)) : yukListe[T.vagonda[k - 1]];
            return y && y.dugme;
        }
        const i = yolcuListe.findIndex((y, j) => y && !T.sayilan.includes(j));
        return i >= 0 ? yolcuListe[i].dugme : biletBul(S.yanit);
    }
    function elGoster(hedef) {
        const q = orta(hedef), k = sinirla(L.u * 1.05, 0.85, 1.7);
        el.el.replaceChildren(); el.el.append(h('span', 'ss-halka'), parca('el', k)); el.el.hidden = false;
        // yolcu düğmesi vagon duvarını da kaplar: el hayvanın gövdesine değsin (koltuk 100 birim, yüz tepeden 50-80, duvar 96)
        yer(el.el, { left: q.x, top: hedef.classList.contains('ss-yolcu') ? q.y - q.h / 2 + q.w * 0.78 : q.y + q.h * 0.12 });
        elAcik = true;
    }
    function elGizle() { if (el.el) el.el.hidden = true; elAcik = false; }

    // ---------------------------------------------------------------- klavye
    function odaklar() { return [...el.kok.querySelectorAll('.ss-kok button:not(:disabled):not([hidden])')].filter((b) => b.tabIndex >= 0 && b.offsetParent); }
    function tus(o) {
        if (!el.kok || o.ctrlKey || o.altKey || o.metaKey || document.querySelector('dialog[open]')) return;
        const hedef = o.target;
        if (hedef && hedef !== document.body && !el.kok.contains(hedef)) return;
        const dugmede = hedef && hedef.tagName === 'BUTTON';
        if (/^\d$/.test(o.key)) {
            if (T.soru.tur === 'ver' || kilit || o.repeat) return;
            klavyeMi(true); o.preventDefault();
            clearTimeout(tamponT); tampon += o.key;
            const uyan = T.soru.secenek.map(String), tam = tampon === '0' ? '10' : tampon;
            const uzun = uyan.some((x) => x !== tam && x.startsWith(tam));
            if (uyan.includes(tam) && !uzun) { tampon = ''; biletSec(+tam); return; }
            if (!uzun) { tampon = ''; return; }
            tamponT = sonra(() => { const x = tampon; tampon = ''; if (uyan.includes(x)) biletSec(+x); }, 900);
            return;
        }
        if (o.key.startsWith('Arrow')) {
            const D = odaklar(); if (!D.length) return;
            klavyeMi(true); o.preventDefault();
            const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[o.key];
            const b = D.includes(document.activeElement) ? document.activeElement : null;
            if (!b) { (biletler.find((x) => !x.disabled) || D[0]).focus({ preventScroll: true }); return; }
            const a = orta(b);
            let en = null, puan = 1e9;
            D.forEach((e) => { if (e === b) return; const q = orta(e), dx = q.x - a.x, dy = q.y - a.y, ileri = dx * yon[0] + dy * yon[1], yan = Math.abs(dx * yon[1]) + Math.abs(dy * yon[0]); if (ileri > 6 && ileri + yan * 2.4 < puan) { puan = ileri + yan * 2.4; en = e; } });
            if (en) en.focus({ preventScroll: true });
            return;
        }
        if (o.key === 'Tab') { klavyeMi(true); return; }
        if ((o.key === ' ' || o.key === 'Enter') && !dugmede && !o.repeat) {
            klavyeMi(true); o.preventDefault();
            if (kilit) return;
            const S = T.soru;
            if (S.tur === 'ver') { if (o.key === 'Enter') zilCal(); else { const y = yukListe.find((q) => !T.vagonda.includes(q.i)); if (y) yukDegis(y.i); } return; }
            const i = yolcuListe.findIndex((y, j) => y && !T.sayilan.includes(j));
            if (i >= 0) yolcuDokun(i); else if (biletler.length) (biletler.find((x) => !x.disabled) || biletler[0]).focus({ preventScroll: true });
        }
    }

    return { id, levels, init, destroy };
})();
