/* ============================================
   OYUN: Sayılarla Boyama — Mozaik Avlusu
   --------------------------------------------
   Usta salyangoz Sarmal numaralı taş kâseleri getirir; çocuk taşları aynı numaralı yuvalara döşer, gizli resim çıkar, avludaki yerine oturur.
   12 resim (1-5 rakam ve zar noktası, 6-10 rakam ve onluk kart, toplama, çıkarma). Süre ve kaybetme yok; numaralar kendiliğinden ilerler.
   Kural, yazılar, yıldız, kayıt biçimi, yerleşim: sayilarla-boyama-motor.js (DOM'suz) · tuval: sayilarla-boyama-cizim.js · görünüş: css/sayilarla-boyama.css
   Yuvalar düğmedir (.sbn-cell, data-num, data-colored), altındaki tuvalde çizilir; üstteki tuvalde düşen taş, el, kutlama oynar.
   Yarım resim ve biten resimler localStorage 'sayilarlaboyama_mozaik'te durur, her parmak kalkışında yazılır. Yıldız son taşta yazılır;
   motorun penceresi yalnız on iki resim ilk kez tamamlanınca açılır.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.SayilarlaBoyamaMotor || !window.SayilarlaBoyamaCizim || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('sbn_eski_sekme')) {
        sessionStorage.setItem('sbn_eski_sekme', '1');
        location.replace(location.pathname + '?oyun=sayilarla-boyama');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SayilarlaBoyamaMotor, SayilarlaBoyamaCizim, OyunGorsel, OyunOku */

const SayilarlaBoyama = (() => {
    const id = 'sayilarla-boyama', M = SayilarlaBoyamaMotor, Z = SayilarlaBoyamaCizim, KAYIT = 'sayilarlaboyama_mozaik';
    const levels = M.RESIM.map(() => ({}));
    const DUSME = 160, ISILTI = 420, DONUS = 420, KAYMA = 340;        // ms: taşın yuvaya oturması · bölge parlaması · yanlış taşın kâseye dönmesi · parçanın kayması
    const SUZUL = [200, 1500], KUTLA = 3000, OTUR = 760, AVLUDA = 1500; // ms: Sarmal'ın süzülmesi · adın durduğu sürenin sonu · resmin avluya uçması · avluda duruş
    const PERDE = 450, PERDE_PAY = 48;                                // ms, px: ekran değişince aynı yere gelen ikinci dokunuş sayılmaz
    // Resim bitince çocuk sevinçle ekrana vurur. Art arda gelen vuruş istek değildir: kutlamayı atlatmaz, parıltı çıkarır, yeni resme basmış sayılmaz.
    // ms: bu kadar sessizlikten sonra gelen dokunuş istektir · ad en az bu kadar durur · avluda son vuruştan sonra bu kadar beklenir, en çok şu kadar uzar · vurmakta olanın önüne açılan resmin perdesi en çok bu kadar uzar · vurmayı sürdürenin yanlışı ilk taşa kadar yazılmaz
    const SESSIZ = 600, AD_EN_AZ = 1000, DINSIN = 900, SABIR = 4000, PERDE_UST = 2000, ISINMA = 1500;

    let kap = null, cb = null, el = {}, gozcu = null, dinle = [], zaman = new Set(), oturum = 0;
    let K = M.kayitCoz(null), no = 0, O = null, q = null, ekran = '', boy = { E: 0, Y: 0, o: 1 }, kirli = false;
    let odak = -1, temel = null, sozT = 0, yuzT = 0, kirpT = 0, bostaT = 0, parlaT = 0, tikZaman = 0, perde = null, sonBas = -1e9, seri = 0, yutuldu = false;
    let kare = 0, kart = null, el1 = null, kayma = null, kutla = null, ucus = null, asamaT = 0;
    const parmak = new Map(), dusen = new Map(), isilti = new Map(), donen = [], parilti = [];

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
    function vazgec(t) { clearTimeout(t); zaman.delete(t); return 0; }
    const dinleyici = (hedef, ad, f, a) => { hedef.addEventListener(ad, f, a); dinle.push(() => hedef.removeEventListener(ad, f, a)); };
    const koy = (e, k) => { if (k) Object.assign(e.style, { left: k.x + 'px', top: k.y + 'px', width: k.w + 'px', height: k.h + 'px' }); e.hidden = !k; };
    const yumusak = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), dis = (u) => 1 - Math.pow(1 - u, 3), sik = (u) => Math.max(0, Math.min(1, u));
    const yildizAl = (s) => { try { return Progress.getLevelStars(id, s); } catch (e) { return 0; } };
    const bitenler = () => M.bitmis(K, yildizAl);
    const SIMGE = {
        avlu: '<rect x="3" y="3" width="8" height="8" rx="1.6" fill="#2F5DA8"/><rect x="13" y="3" width="8" height="8" rx="1.6" fill="#C2413B"/><rect x="3" y="13" width="8" height="8" rx="1.6" fill="#E8A92E"/><rect x="13" y="13" width="8" height="8" rx="1.6" fill="#7E8F45"/>',
        tekrar: '<path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v4.6h-4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
        geri: '<path d="M10 5l-6 7 6 7M4.6 12H20" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
        yildiz: '<path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" fill="currentColor"/>',
    };
    function simge(ad, sinif) { const d = h('span', { class: 'sbn-simge ' + (sinif || ''), 'aria-hidden': 'true' }); d.innerHTML = '<svg viewBox="0 0 24 24">' + SIMGE[ad] + '</svg>'; return d; }
    /** Üç yıldız: kazanılan altın, kalan soluk. Resim inmezse çizgi yıldız kalır. */
    function yildizlar(n, sinif) {
        const d = h('span', { class: 'sbn-yildizlar ' + (sinif || ''), role: 'img', 'aria-label': n + ' yıldız' });
        for (let i = 0; i < 3; i++) { const s = simge('yildiz', i < n ? 'var' : 'yok'), r = h('img', { alt: '', draggable: 'false' }); r.onload = () => s.replaceChildren(r); r.src = OyunGorsel.yol('ortak', 'yildiz'); d.append(s); }
        return d;
    }

    // ---------------------------------------------------------------- kayıt
    function oku() { try { return M.kayitCoz(localStorage.getItem(KAYIT)); } catch (e) { return M.kayitCoz(null); } }
    function yaz() { try { localStorage.setItem(KAYIT, JSON.stringify(K)); } catch (e) { /* depolama kapalı ya da dolu: resim bu oturumda durur */ } }
    function sakla() {
        if (!kirli || !O || !M.kalan(O)) return;
        kirli = false;
        const ad = O.C.R.ad;
        if (O.konan.some(Boolean)) { K.r[ad] = M.kayit(O); K.son = ad; } else delete K.r[ad];
        yaz();
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        kap = alan; cb = geriler || {}; K = oku(); el = {};
        el.arka = h('canvas', { class: 'sbn-tuval', 'aria-hidden': 'true' }); el.on = h('canvas', { class: 'sbn-tuval sbn-on', 'aria-hidden': 'true' });
        el.sarmal = h('button', { type: 'button', class: 'sbn-sarmal', 'aria-label': 'Sarmal: ne yapacağımı söyle' }, h('canvas'));
        el.balon = h('div', { class: 'sbn-balon', role: 'status', 'aria-live': 'polite' }, h('span'));
        el.mini = h('canvas', { class: 'sbn-mini', 'aria-hidden': 'true' });
        el.dugme = h('button', { type: 'button', class: 'sbn-dugme', 'aria-label': 'Avluya dön' }, simge('avlu'));
        el.grid = h('div', { class: 'sbn-grid', role: 'group', 'aria-label': 'Mozaik panosu' });
        el.kaseler = h('div', { class: 'sbn-palette', role: 'group', 'aria-label': 'Taş kâseleri' });
        el.oyun = h('div', { class: 'sbn-oyun', hidden: '' }, el.balon, el.sarmal, el.mini, el.kaseler, el.grid, el.dugme);
        el.avlu = h('div', { class: 'sbn-avlu', role: 'group', 'aria-label': 'Avlu: bir mozaik seç', hidden: '' });
        el.ad = h('div', { class: 'sbn-ad', role: 'status', 'aria-live': 'polite', hidden: '' });
        el.buyuk = h('div', { class: 'sbn-buyuk', role: 'dialog', 'aria-modal': 'true', hidden: '' });
        el.kok = h('div', { class: 'sbn-kap', tabindex: '-1' }, el.arka, el.avlu, el.oyun, el.on, el.ad, el.buyuk);
        kap.replaceChildren(el.kok);

        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        dinleyici(el.kok, 'pointerdown', kapiBas, true);
        dinleyici(el.kok, 'click', (o) => { if (yutuldu && o.detail) { yutuldu = false; o.preventDefault(); o.stopPropagation(); } }, true);
        el.grid.addEventListener('pointerdown', indi);
        el.grid.addEventListener('click', (o) => { if (o.detail === 0) { const c = o.target.closest('.sbn-cell'); if (c) tusla(+c.dataset.i); } });  // ekran okuyucu tıklaması
        dinleyici(document, 'pointermove', gitti);
        dinleyici(document, 'pointerup', (o) => kalkti(o, false));
        dinleyici(document, 'pointercancel', (o) => kalkti(o, true));
        dinleyici(document, 'keydown', tus);
        el.dugme.addEventListener('click', () => { ses('tap'); sakla(); avluAc(); });
        el.sarmal.addEventListener('click', sarmalSoyle);
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) { birak(); sakla(); OyunOku.sus(); animBitir(); } else bostaKur(); });
        dinleyici(window, 'pagehide', () => { birak(); sakla(); });
        if (window.ResizeObserver) { gozcu = new ResizeObserver(() => boyutla()); gozcu.observe(el.kok); } else dinleyici(window, 'resize', boyutla);
        Z.yukle(gorselGeldi);
        olc(); perdeTam();
        const ilk = M.acilis(K, bitenler(), seviye, cb.otomatik);
        if (ilk) { resimAc(ilk); el.kok.focus({ preventScroll: true }); } else avluAc();   // avluda odak sıradaki yerdedir
    }
    function destroy() {
        if (kap) { birak(); sakla(); }
        oturum++;
        zaman.forEach(clearTimeout); zaman.clear();
        dinle.forEach((f) => f()); dinle = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        if (kare) { cancelAnimationFrame(kare); kare = 0; }
        parmak.clear(); animSil();
        if (window.OyunOku) OyunOku.sus();
        if (kap) kap.replaceChildren();
        kap = null; el = {}; O = q = temel = perde = null; sonBas = -1e9; seri = no = 0; ekran = ''; odak = -1; kirli = yutuldu = false; sozT = yuzT = kirpT = bostaT = parlaT = asamaT = 0;
    }
    function animSil() { dusen.clear(); isilti.clear(); donen.length = 0; parilti.length = 0; kart = el1 = kayma = kutla = ucus = null; }
    /** Sekme gizlenince kare çizilmez: yarım kalan küçük hareketler son hâline getirilir. */
    function animBitir() { dusen.clear(); isilti.clear(); donen.length = 0; parilti.length = 0; kart = null; if (kayma) { kayma = null; el.grid.classList.remove('kayiyor'); } if (O && ekran === 'oyun') arkaCiz(); }

    // ---------------------------------------------------------------- ölçü
    function olc() {
        const E = el.kok.clientWidth, Y = el.kok.clientHeight;
        if (E < 40 || Y < 40) return false;
        const o = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(5e6 / (E * Y)));
        if (E === boy.E && Y === boy.Y && o === boy.o && el.arka.width === Math.round(E * o)) return false;
        boy = { E, Y, o };
        [el.arka, el.on].forEach((c) => { c.width = Math.round(E * o); c.height = Math.round(Y * o); });
        return true;
    }
    function boyutla() {
        if (!kap || !olc()) return;
        birak(); dusen.clear(); isilti.clear(); donen.length = 0; parilti.length = 0; kart = kayma = null;
        if (ekran === 'oyun') yerles(); else if (ekran === 'kutla') { kutlaYerles(); arkaCiz(); } else if (ekran === 'avlu') { avluYerles(); if (ucus) ucusBitir(); }
        if (!el.buyuk.hidden) buyukCiz();
        cizdir();
    }
    const baglam = (c) => { const x = c.getContext('2d'); x.setTransform(boy.o, 0, 0, boy.o, 0, 0); return x; };
    function gorselGeldi(ad) {
        if (!kap || !el.kok) return;
        if (ad === 'zemin') { el.kok.style.setProperty('--zemin', `url("${Z.adres('zemin')}")`); el.kok.classList.add('zeminli'); }
        if (ekran === 'oyun') { arkaCiz(); if (ad === 'kaseler' || ad === 'taslar') kaseleriCiz(true); if (ad === 'sarmal') yuz(); if (ad === 'taslar') miniCiz(); } else if (ekran === 'avlu') avluCiz(); else arkaCiz();
        cizdir();
    }

    // ---------------------------------------------------------------- resim açılışı
    /** vuran: resim, ekrana vurmayı sürdüren çocuğun önüne kendiliğinden açılıyor. Avluda yer seçen, yarım resmine dönen vurmuyordur: hemen döşer. */
    function resimAc(n, vuran) {
        asamaT = vazgec(asamaT); animSil();
        no = n; ekran = 'oyun'; kirli = false;
        const ad = M.RESIM[n - 1].ad;
        O = M.ac(n, K.r[ad], Math.floor(Math.random() * 0x7fffffff)); O.isinma = performance.now() - sonBas < ISINMA;
        perdeTam(vuran);                                              // oyun kartına ya da avludaki yere çift dokunan, kutlamada vurmayı sürdüren ilk yuvaya basmış sayılmasın
        if (cb.onLevelPick) cb.onLevelPick(n);
        el.oyun.hidden = false; el.avlu.hidden = true; el.ad.hidden = true; el.buyuk.hidden = true; el.avlu.replaceChildren();
        el.kok.dataset.ekran = 'oyun'; el.kok.dataset.resim = ad;
        el.cell = O.C.n.map((num, i) => {
            if (!num) return null;
            const Y = O.yazi[O.C.b[i]], c = h('button', { type: 'button', class: 'sbn-cell' + (Y.a ? ' islem' : '') + (Y.ogret ? ' ogret' : ''), 'data-num': num, 'data-i': i, tabindex: '-1' }, h('span', { text: Y.metin }));
            return c;
        });
        el.grid.replaceChildren(...el.cell.filter(Boolean));
        el.cell.forEach((c, i) => { if (c) hucre(i); });
        el.kase = O.C.numara.map((num) => {
            const c = h('canvas', { class: 'sbn-kase', 'aria-hidden': 'true' }), nk = h('canvas', { class: 'sbn-nokta', 'aria-hidden': 'true' });
            const b = h('button', { type: 'button', class: 'sbn-swatch', 'data-num': num, 'aria-label': num + ' numaralı taşlar' }, c, h('span', { class: 'sbn-etiket' + (num > 9 ? ' genis' : '') }, h('b', { text: num }), nk));
            b.addEventListener('pointerdown', () => kaseSec(num, true));
            b.addEventListener('click', (o) => { if (o.detail === 0) kaseSec(num, true); });
            return { n: num, b, c, nk, dolu: -1 };
        });
        el.kaseler.replaceChildren(...el.kase.map((k) => k.b));
        odak = -1;
        yerles();
        const bastan = !O.konan.some(Boolean), Y = O.C.R.yazi;
        temel = M.soz.dose(O.secili);
        if (bastan && M.soz.yeni[Y]) soyle(M.soz.yeni[Y], 2600, true); else soyle(temel);
        yuz('goster', 1600);
        if (n === 1 && bastan && !K.b.includes(ad)) gosteriBasla();
        bostaKur(); kirpKur(); cizdir();
    }
    /** Yuvaların, kâselerin ve sol sütunun yeri; ekran dönünce de çağrılır. */
    function yerles() {
        const n = M.yerlesim(no, boy.E, boy.Y), kes = (v) => Math.round(v * boy.o) / boy.o, bolundu = !q || !O.parca.length || O.sut !== n.sut || O.sat !== n.sat;
        q = n; q.tas = Math.floor(q.tas * boy.o * 2) / (boy.o * 2);
        if (bolundu) { M.bol(O, q.sut, q.sat); O.sut = q.sut; O.sat = q.sat; }
        const C = O.C, w = Math.ceil(C.en / q.sut), s = Math.ceil(C.boy / q.sat);
        q.w = w; q.s = s; q.x0 = kes(q.pano.x + (q.pano.w - w * q.tas) / 2); q.y0 = kes(q.pano.y + (q.pano.h - s * q.tas) / 2);
        koy(el.sarmal, q.sarmal); koy(el.balon, q.balon); koy(el.mini, q.mini); koy(el.dugme, q.dugme);
        el.sarmal.classList.toggle('bas', !!q.sarmal.bas); el.kok.classList.toggle('dik', q.dik);
        koy(el.grid, { x: q.x0, y: q.y0, w: w * q.tas, h: s * q.tas });
        el.grid.style.setProperty('--b', q.tas + 'px');
        el.kase.forEach((k, i) => { koy(k.b, q.kase[i]); k.b.style.setProperty('--kb', q.kb + 'px'); k.dolu = -1; });
        parcaYerles(); balonBoy(); kaseleriCiz(); miniCiz(); yuz(); arkaCiz();
    }
    const kon = (i) => { const p = O.parca[O.p]; return { x: q.x0 + (i % O.C.en - p.k0) * q.tas, y: q.y0 + (Math.floor(i / O.C.en) - p.s0) * q.tas }; };
    function parcaYerles() {
        el.cell.forEach((c, i) => {
            if (!c) return;
            const g = M.icinde(O, i), k = kon(i); c.hidden = !g;
            if (g) { c.style.left = k.x - q.x0 + 'px'; c.style.top = k.y - q.y0 + 'px'; }
        });
        if (odak < 0 || !M.icinde(O, odak)) odakla(ilkBos(), false);
    }
    const ilkBos = () => O.C.n.findIndex((n, i) => n === O.secili && !O.konan[i] && M.icinde(O, i));
    function hucre(i) {
        const c = el.cell[i], Y = O.yazi[O.C.b[i]], dolu = !!O.konan[i];
        c.dataset.colored = dolu ? 'true' : 'false';
        c.setAttribute('aria-label', dolu ? O.C.n[i] + ', döşendi' : Y.metin ? Y.metin.replace('−', 'eksi').replace('+', 'artı') : O.C.n[i] + ' nokta');
    }

    // ---------------------------------------------------------------- arka tuval
    function arkaCiz() {
        if (!kap) return;
        if (ekran === 'avlu') { avluCiz(); return; }
        const x = baglam(el.arka); x.clearRect(0, 0, boy.E, boy.Y);
        if (ekran === 'kutla') { kutlaArka(x); return; }
        if (!O || !q) return;
        susle(x);
        if (q.seki) sekiCiz(x);
        Z.cerceve(x, q.x0 - q.cer, q.y0 - q.cer, q.w * q.tas + 2 * q.cer, q.s * q.tas + 2 * q.cer, q.cer);
        const p = O.parca[O.p];
        for (let s = 0; s < q.s; s++) for (let k = 0; k < q.w; k++) {
            const ks = p.s0 + s, kk = p.k0 + k;
            if (ks < O.C.boy && kk < O.C.en) yuvaCiz(ks * O.C.en + kk, x); else Z.krem(x, s * 31 + k, q.x0 + k * q.tas, q.y0 + s * q.tas, q.tas, boy.o);
        }
    }
    /** Avlunun havası: yere düşen yaprak gölgesi, geniş ekranda iki yandan sarkan nar dalı ve sarmaşık. Kâsenin ve düğmenin arkasındadır. */
    function susle(x) {
        const w = Math.max(boy.E, boy.Y) * 0.62;
        Z.golge(x, boy.E - w * 0.92, -w * 0.05, w, 0.10, false, boy.o); Z.golge(x, -w * 0.25, boy.Y * 0.42, w * 0.8, 0.08, true, boy.o);
        if (q.dik || boy.Y < 420) return;
        const sag = boy.E - (q.pano.x + q.pano.w), sol = q.pano.x, kn = Math.min(sag * 0.72, q.kase[0].y * 1.9, 300) / 200, ks = Math.min((sol - q.dugme.w - q.dugme.x) * 0.92, 300) / 190;
        if (kn > 0.68) Z.sus(x, 'nar', boy.E - 100 * kn + 6, 86 * kn - 12, kn);
        if (ks > 0.35) Z.sus(x, 'sarmasik', sol - 24 * ks, 102 * ks - 10, ks, { aynala: true });
    }
    function sekiCiz(x) {
        const s = q.seki, G = Z.G(), R = Z.hazir('seki') && G.resim('seki');
        if (!R) { x.fillStyle = '#D9C294'; Z.yuvarlak(x, s.x, s.y, s.w, s.h, 8); x.fill(); x.fillStyle = 'rgba(120,86,40,.25)'; x.fillRect(s.x + 4, s.y + s.h * 0.62, s.w - 8, s.h * 0.38); return; }
        const u = R.naturalWidth * 0.12, k = s.h / R.naturalHeight, d = Math.min(u * k, s.w / 3);
        x.drawImage(R, 0, 0, u, R.naturalHeight, s.x, s.y, d, s.h); x.drawImage(R, u, 0, R.naturalWidth - 2 * u, R.naturalHeight, s.x + d, s.y, s.w - 2 * d, s.h); x.drawImage(R, R.naturalWidth - u, 0, u, R.naturalHeight, s.x + s.w - d, s.y, d, s.h);
    }
    function yuvaCiz(i, x) {
        const n = O.C.n[i], k = kon(i), b = q.tas;
        x = x || baglam(el.arka);
        x.fillStyle = Z.DERZ; x.fillRect(k.x, k.y, b, b);
        if (!n) Z.krem(x, i, k.x, k.y, b, boy.o);
        else if (O.konan[i] && !dusen.has(i)) Z.tas(x, M.renk(no, n), i, k.x, k.y, b, boy.o);
        else { Z.kum(x, i, k.x, k.y, b, boy.o); if (!O.konan[i]) Z.yuvaYazi(x, O.yazi[O.C.b[i]], n, k.x, k.y, b); }
    }
    function miniCiz() {
        if (!q || !q.mini) return;
        const w = q.mini.w, hh = q.mini.h, C = O.C, b = Math.min((w - 6) / C.en, (hh - 6) / C.boy), c = el.mini, x = (c.width = Math.round(w * boy.o), c.height = Math.round(hh * boy.o), c.getContext('2d')), ox = (w - b * C.en) / 2, oy = (hh - b * C.boy) / 2, p = O.parca[O.p];
        x.setTransform(boy.o, 0, 0, boy.o, 0, 0);
        x.fillStyle = '#B99A62'; Z.yuvarlak(x, ox - 3, oy - 3, b * C.en + 6, b * C.boy + 6, 5); x.fill();
        C.n.forEach((n, i) => { x.fillStyle = !n ? '#EAD9B5' : O.konan[i] ? M.renk(no, n) : '#C9AC74'; x.fillRect(ox + (i % C.en) * b, oy + Math.floor(i / C.en) * b, b * 0.94, b * 0.94); });
        x.lineWidth = 3; x.strokeStyle = '#4A3018'; x.strokeRect(ox + p.k0 * b - 0.5, oy + p.s0 * b - 0.5, (p.k1 - p.k0) * b + 1, (p.s1 - p.s0) * b + 1);
    }

    // ---------------------------------------------------------------- Sarmal ve sözleri
    let yuzAd = 'dur';
    function yuz(ad, ms) {
        if (ad) { yuzAd = ad; yuzT = vazgec(yuzT); if (ms) yuzT = sonra(() => yuz('dur'), ms); }
        const k = q && q.sarmal, c = el.sarmal && el.sarmal.firstChild;
        if (!k || !c || ekran !== 'oyun') return;
        c.width = Math.round(k.w * boy.o); c.height = Math.round(k.h * boy.o);
        const x = c.getContext('2d'); x.scale(boy.o, boy.o);
        if (k.bas) { const u = Math.min(k.w, k.h) / 46; Z.sarmal(x, yuzAd, k.w / 2 - 25.5 * u, k.h + 6 * u, u); } else { const u = Math.min(k.w / 74, k.h / 60); Z.sarmal(x, yuzAd, k.w / 2 - 4 * u, k.h - 3 * u, u); }
    }
    function kirpKur() { kirpT = vazgec(kirpT); kirpT = sonra(() => { if (ekran === 'oyun' && yuzAd === 'dur' && !sakin()) yuz('kirp', 150); kirpKur(); }, 2600 + Math.random() * 2600); }
    /** ms verilirse geçicidir: sonra asıl yönerge geri gelir (sesli: okunarak). Araya giren söz bunu iptal eder. */
    function soyle(s, ms, sesli) {
        if (!s) return;
        sozT = vazgec(sozT);
        balonYaz(s.yaz); OyunOku.soyle(s.oku);
        if (ms) sozT = sonra(() => (sesli ? soyle(temel) : balonYaz(temel.yaz)), ms);
    }
    function balonYaz(m) { const e = el.balon.firstChild; if (e.textContent !== m) e.textContent = m; balonBoy(); }
    function balonBoy() {
        if (!q || !q.balon) return;
        const e = el.balon.firstChild, en = Math.min(30, Math.max(14, Math.min(q.balon.h * 0.42, q.balon.w * 0.125)));
        let f = en; e.style.fontSize = f + 'px';
        while (f > 14 && (e.scrollHeight > q.balon.h - 10 || e.scrollWidth > q.balon.w - 14)) { f = Math.max(14, f - 1); e.style.fontSize = f + 'px'; }
    }

    // ---------------------------------------------------------------- kâseler
    function kaseleriCiz(zorla) {
        const w = q.kb, o = boy.o;
        el.kase.forEach((k) => {
            const b = M.bos(O, k.n), dolu = !b ? 0 : b <= 3 ? 1 : 2, sec = k.n === O.secili;
            k.b.classList.toggle('active', sec); k.b.classList.toggle('completed', !b); k.b.setAttribute('aria-pressed', sec ? 'true' : 'false');
            if (b) k.b.removeAttribute('aria-disabled'); else k.b.setAttribute('aria-disabled', 'true');
            if (k.dolu === dolu && !zorla) return;
            k.dolu = dolu;
            k.c.width = Math.round(w * o); k.c.height = Math.round(w * 0.84 * o);
            const x = k.c.getContext('2d'); x.scale(o, o); Z.kase(x, M.renk(no, k.n), 0, 0, w, dolu, o);
            const nw = Math.max(26, w * 0.44), nh = nw * 0.46; k.nk.width = Math.round(nw * o); k.nk.height = Math.round(nh * o); k.nk.style.width = nw + 'px'; k.nk.style.height = nh + 'px';
        });
        el.kase.forEach((k) => { const x = k.nk.getContext('2d'), nw = k.nk.width / o, nh = k.nk.height / o; x.setTransform(o, 0, 0, o, 0, 0); x.clearRect(0, 0, nw, nh); etiketNokta(x, k.n, nw, nh, k.n === O.secili ? '#FFF6E0' : Z.KAHVE); });
    }
    /** Kâse etiketindeki miktar: onluk kart düzeninde (beşerli iki sıra) */
    function etiketNokta(x, n, w, hh, renk) { const g = w / 5; for (let k = 0; k < n; k++) { const p = Z.onluk(k); Z.benek(x, w / 2 + p[0] * g, hh / 2 + p[1] * hh * 0.5, Math.min(g, hh / 2) * 0.4, renk); } }
    function kaseSec(n, elle) {
        if (ekran !== 'oyun') return;
        gosteriBitir(); bostaKur();
        const once = O.secili;
        if (!M.sec(O, n)) return;
        if (elle) ses('tap');
        kart = null; parlaBitir(); el.kase.forEach((k) => k.b.classList.remove('sbn-parla'));
        temel = M.soz.dose(n);
        if (n !== once) { soyle(temel); kaseleriCiz(); yuz('goster', 900); }
        cizdir();
    }
    const kaseNo = (n) => el.kase.find((k) => k.n === n);
    /** Kâsenin geçici hâli: ms sonra kalkar. Yeniden istenince süre baştan başlar, önceki basışın sayacı yenisini yarıda kesmez. */
    function gecici(b, sinif, ms) { const s = b.sayac || (b.sayac = {}); vazgec(s[sinif]); b.classList.add(sinif); s[sinif] = sonra(() => b.classList.remove(sinif), ms); }
    function salla(n) { const b = kaseNo(n).b; b.classList.remove('sbn-salla'); void b.offsetWidth; gecici(b, 'sbn-salla', 700); }   // arada ölçüm: hareket de baştan oynar

    /** Sarmal'a dokunmak yönergeyi yineler, eldeki kâseyi gösterir. Yuvaları göstermez: yazıyı okumak öğretilen şeydir (Kalp'te parlar). */
    function sarmalSoyle() { ses('tap'); soyle(temel); yuz('goster', 1600); salla(O.secili); if (O.C.R.parla) parlat(1500); }

    // ---------------------------------------------------------------- ipucu: yalnız Kalp'te yeni numarada, ötekilerde sekiz saniye dokunmayana
    function parlat(ms) {
        parlaBitir();
        O.C.n.forEach((n, i) => { if (n === O.secili && !O.konan[i] && M.icinde(O, i)) el.cell[i].classList.add('sbn-hint'); });
        parlaT = sonra(parlaBitir, ms);
    }
    function parlaBitir() { parlaT = vazgec(parlaT); if (el.grid) el.grid.querySelectorAll('.sbn-hint').forEach((c) => c.classList.remove('sbn-hint')); }
    function bostaKur() {
        bostaT = vazgec(bostaT);
        if (ekran === 'oyun') bostaT = sonra(() => { if (ekran === 'oyun' && !el1 && !document.hidden && !parmak.size) { parlat(2000); yuz('goster', 2000); } bostaKur(); }, M.DURMA);
    }
    /** İlk açılış: el bir 1'e basar, yanındaki 1'lere kayar. Yalnız gösteridir, taş konmaz; ilk dokunuşta biter. */
    function gosteriBasla() {
        const b = O.C.bolge.filter((r) => r.n === O.secili && r.yuva.every((i) => M.icinde(O, i))).sort((a, c) => c.yuva.length - a.yuva.length)[0];
        if (!b) return;
        const yol = [b.yuva[0]], en = O.C.en;
        while (yol.length < 4) { const s = yol[yol.length - 1], k = [s + 1, s + en, s - 1, s - en].find((i) => b.yuva.includes(i) && !yol.includes(i) && (Math.abs(i - s) === en || Math.floor(i / en) === Math.floor(s / en))); if (k === undefined) break; yol.push(k); }
        el1 = { yol, t0: performance.now() + 500 };
    }
    function gosteriBitir() { if (el1) { el1 = null; cizdir(); } }

    // ---------------------------------------------------------------- dokunma
    /** Ekranı değiştiren dokunuşun ikincisi (çift dokunuş) yeni ekranda bir şeye basmasın; kutlamada sessizlikten sonra gelen dokunuş ileri geçirir. */
    function kapiBas(o) {
        const t = performance.now(), ara = t - sonBas;
        sonBas = t; yutuldu = false; seri = ara < ISINMA ? seri + 1 : 1;
        if (O && ara >= ISINMA) O.isinma = false;
        if (perde && t < perde.son && (perde.her || Math.hypot(o.clientX - perde.x, o.clientY - perde.y) < PERDE_PAY)) {
            if (perde.her) { perde.son = Math.max(perde.son, Math.min(t + SESSIZ, perde.ust)); kivilcim(o); }
            yutuldu = true; o.stopPropagation(); o.preventDefault(); return;
        }
        perde = { x: o.clientX, y: o.clientY, son: 0 };
        if (ekran === 'kutla' || ucus) { yutuldu = true; o.stopPropagation(); kivilcim(o); vuruldu(ara >= SESSIZ); }
    }
    /** Yutulan dokunuş da karşılıksız kalmaz: parmağın çevresinde parıltı açılır. */
    function kivilcim(o) {
        if (sakin()) return;
        const k = el.kok.getBoundingClientRect(), t0 = performance.now(), d = Math.random() * 6;
        for (let i = 0; i < 5; i++) { const a = d + i * 1.257, u = Math.cos(a), v = Math.sin(a); parilti.push({ x: o.clientX - k.left + u * 14, y: o.clientY - k.top + v * 14, vx: u * 44, vy: v * 44, b: 26 + Math.random() * 14, tur: i % 3, don: a, t0, ms: 480 }); }
        cizdir();
    }
    /** Yeni açılan resmin perdesi PERDE kadardır. Yalnız vurmakta olan çocuğun önünde dokundukça uzar, vuruşlar dinince (en çok PERDE_UST sonra) kalkar. */
    function perdeTam(vuran) { const t = performance.now(); perde = { x: 0, y: 0, her: true, son: t + PERDE, ust: t + (vuran ? PERDE_UST : PERDE) }; }
    function perdeKur() { const t = performance.now(); if (perde && !(perde.her && t < perde.son)) perde = { x: perde.x, y: perde.y, son: t + PERDE }; }
    let kutu = null;
    function yuvaBul(cx, cy) {
        const b = q.tas, x = (cx - kutu.left - q.x0) / b, y = (cy - kutu.top - q.y0) / b, p = O.parca[O.p], k = Math.floor(x), s = Math.floor(y);
        if (k < 0 || s < 0 || k >= p.k1 - p.k0 || s >= p.s1 - p.s0) return { i: -1, orta: false };
        return { i: (p.s0 + s) * O.C.en + p.k0 + k, orta: Math.hypot(x - k - 0.5, y - s - 0.5) < 0.34 };
    }
    function indi(o) {
        if (ekran !== 'oyun' || kayma || (o.pointerType === 'mouse' && o.button !== 0)) return;
        o.preventDefault();                                           // odak ve sürükleme tarayıcıya kalmasın
        kutu = el.kok.getBoundingClientRect();
        gosteriBitir(); bostaKur(); parlaBitir(); kart = null;
        const y = yuvaBul(o.clientX, o.clientY);
        parmak.set(o.pointerId, { x: o.clientX, y: o.clientY });
        if (y.i >= 0 && O.C.n[y.i]) odakla(y.i, false);
        olaylar(M.bas(O, o.pointerId, y.i, performance.now()));
    }
    function gitti(o) {
        const p = parmak.get(o.pointerId);
        if (!p || ekran !== 'oyun') return;
        const L = o.getCoalescedEvents ? o.getCoalescedEvents() : [];
        (L.length ? L : [o]).forEach((e) => {
            const dx = e.clientX - p.x, dy = e.clientY - p.y, k = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (q.tas * 0.25)));   // hızlı parmak taş atlamasın
            for (let j = 1; j <= k && parmak.has(o.pointerId) && ekran === 'oyun'; j++) { const y = yuvaBul(p.x + dx * j / k, p.y + dy * j / k); if (y.i >= 0) olaylar(M.kay(O, o.pointerId, y.i, y.orta, performance.now())); }
            p.x = e.clientX; p.y = e.clientY;
        });
        bostaKur();
    }
    function kalkti(o, iptal) {
        if (!parmak.delete(o.pointerId) || ekran !== 'oyun') return;
        olaylar(M.kalk(O, o.pointerId, performance.now(), iptal));
        sakla();
    }
    /** Bütün parmaklar bırakılmış sayılır (sekme gizlendi, ekran döndü, oyundan çıkıldı). */
    function birak() { if (O) parmak.forEach((_, k) => M.kalk(O, k, 0, true)); parmak.clear(); }

    // ---------------------------------------------------------------- klavye
    function odakla(i, gercek) {
        if (i < 0 || !el.cell[i]) return;
        if (el.cell[odak]) el.cell[odak].tabIndex = -1;
        odak = i; el.cell[i].tabIndex = 0;
        if (gercek) el.cell[i].focus({ preventScroll: true });
    }
    function tusla(i) {
        if (ekran !== 'oyun' || i < 0 || kayma) return;
        gosteriBitir(); bostaKur(); parlaBitir(); kart = null;
        const t = performance.now(); olaylar(M.bas(O, 'tus', i, t)); olaylar(ekran === 'oyun' ? M.kalk(O, 'tus', t) : []); sakla();
    }
    const YON = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function tus(o) {
        if (!kap || o.ctrlKey || o.metaKey || o.altKey) return;
        const a = document.activeElement, disarida = a && a !== document.body && !el.kok.contains(a), bas = o.key === 'Enter' || o.key === ' ' || o.key === 'Spacebar';
        if (disarida) return;
        if (ekran === 'kutla' || ucus) { if ((bas || o.key === 'Escape') && !o.repeat) { o.preventDefault(); ilerlet(); } return; }
        if (!el.buyuk.hidden) { if (o.key === 'Escape') { o.preventDefault(); o.stopPropagation(); buyukKapat(); } else if (o.key === 'Tab' || YON[o.key]) { const B = [...el.buyuk.querySelectorAll('button')]; o.preventDefault(); B[(B.indexOf(a) + 1) % B.length].focus(); } return; }
        if (ekran === 'avlu') {
            if (!YON[o.key]) return;
            const B = el.yer.map((y) => ({ x: y.k.x, y: y.k.y, b: y.b })), s = B.find((y) => y.b === a);
            o.preventDefault(); const h1 = s ? M.yakin(B, s, YON[o.key]) : B[0]; if (h1) h1.b.focus();
            return;
        }
        if (ekran !== 'oyun') return;
        if (/^[0-9]$/.test(o.key)) { o.preventDefault(); kaseSec(Number(o.key) || 10, true); return; }
        const hucrede = a && a.classList.contains('sbn-cell');
        if (YON[o.key]) {
            o.preventDefault(); gosteriBitir(); bostaKur();
            if (!hucrede) { odakla(odak >= 0 && !O.konan[odak] ? odak : ilkBos(), true); return; }
            const en = O.C.en, y = M.yakin(M.gorunen(O), { x: odak % en, y: Math.floor(odak / en) }, YON[o.key]);
            if (y) odakla(y.i, true);
            return;
        }
        if (bas && (hucrede || a === el.kok || a === document.body)) { o.preventDefault(); if (o.repeat) return; if (hucrede) tusla(Number(a.dataset.i)); else odakla(ilkBos(), true); }
    }

    // ---------------------------------------------------------------- motorun olayları
    function olaylar(L) {
        if (!L.length) return;
        const t = performance.now(), hizli = sakin() || document.hidden;
        let kaseDegis = false;
        L.forEach((o) => {
            if (o.ad === 'tas') {
                kirli = kaseDegis = true; hucre(o.i); el.cell[o.i].classList.remove('sbn-hint');
                if (!hizli) dusen.set(o.i, t);
                yuvaCiz(o.i);
                if (t - tikZaman > 45) { tikZaman = t; ses('tap'); }
            } else if (o.ad === 'bolge') {
                if (!hizli) O.C.bolge[o.b].yuva.forEach((i, k) => { if (M.icinde(O, i)) isilti.set(i, t + DUSME + k * 22); });
                if (cb.onCorrect) cb.onCorrect();
            } else if (o.ad === 'numara') {
                temel = M.soz.dose(o.secili); soyle(M.soz.simdi(o.secili), 2200); yuz('mutlu', 1100);
                if (O.C.R.parla) parlat(1500);
            } else if (o.ad === 'parca') parcaKay(o);
            else if (o.ad === 'resim') bitir(o.yildiz);
            else if (o.ad === 'yanlis') yanlis(o, t);
        });
        if (kaseDegis && ekran === 'oyun') { kaseleriCiz(); miniCiz(); }
        cizdir();
    }
    function yanlis(o, t) {
        kirli = true;
        const s = M.soz.yanlis(o.yazi, o.n, o.elde);
        if (cb.onWrong && !o.bagis) cb.onWrong(); else ses('error');
        temel = M.soz.dose(O.secili); soyle(s, 3600); yuz('sasir', 700); sonra(() => { if (ekran === 'oyun' && yuzAd === 'dur') yuz('dusun', 1800); }, 750);
        if (!sakin() && !document.hidden) donen.push({ i: o.i, n: o.elde, t0: t });
        kart = { i: o.i, n: o.n, Y: o.yazi, t0: t + 260 };
        salla(o.n);
        if (o.ikinci) gecici(kaseNo(o.n).b, 'sbn-parla', 5000);
    }
    function parcaKay(o) {
        temel = M.soz.dose(o.secili); soyle(M.soz.parca(), 1800); yuz('mutlu', 1100); ses('whoosh');
        const ic = { x: q.x0, y: q.y0, w: q.w * q.tas, h: q.s * q.tas };
        if (!sakin() && !document.hidden) {
            const e = document.createElement('canvas'), k = boy.o; e.width = Math.round(ic.w * k); e.height = Math.round(ic.h * k);
            const pe = O.p; O.p = o.eski; dusen.clear(); arkaCiz(); e.getContext('2d').drawImage(el.arka, Math.round(ic.x * k), Math.round(ic.y * k), e.width, e.height, 0, 0, e.width, e.height); O.p = pe;
            const a = O.parca[o.eski], y = O.parca[o.p];
            kayma = { eski: e, ic, t0: performance.now() + 260, dx: Math.sign(y.k0 - a.k0), dy: y.k0 === a.k0 ? Math.sign(y.s0 - a.s0) : 0 };
            el.grid.classList.add('kayiyor'); sonra(() => { if (kayma) { kayma = null; el.grid.classList.remove('kayiyor'); cizdir(); } }, 260 + KAYMA + 40);
        }
        const hucredeydi = document.activeElement && document.activeElement.classList.contains('sbn-cell');
        isilti.clear(); dusen.clear(); odak = -1; parcaYerles(); arkaCiz();
        if (hucredeydi) odakla(ilkBos(), true);
    }

    // ---------------------------------------------------------------- üst tuval: düşen taş, dönen taş, büyüyen yuva, el
    function cizdir() { if (!kare && kap && !document.hidden) kare = requestAnimationFrame(ustCiz); }
    function ustCiz() {
        kare = 0;
        if (!kap) return;
        const x = baglam(el.on), t = performance.now(); x.clearRect(0, 0, boy.E, boy.Y);
        let surer = false;
        if (ekran === 'oyun' && O && q) surer = oyunUst(x, t);
        else if (ekran === 'kutla' && kutla) { kutlaUst(x, t); surer = !sakin(); } else if (ekran === 'avlu' && ucus) surer = ucusCiz(x, t);
        for (let i = parilti.length - 1; i >= 0; i--) {
            const p = parilti[i], u = (t - p.t0) / p.ms;
            if (u >= 1) { parilti.splice(i, 1); continue; }
            surer = true; if (u < 0) continue;
            const s = p.b * Math.sin(Math.PI * u), px = p.x + p.vx * u, py = p.y + p.vy * u;
            if (!Z.parca(x, 'taslar', 'parilti_' + p.tur, px, py, s / 32, { don: p.don + u })) Z.benek(x, px, py, s * 0.2, '#FFF3C4');
        }
        if (surer) cizdir();
    }
    function oyunUst(x, t) {
        let surer = false;
        const b = q.tas, o = boy.o;
        if (kayma) {
            const u = sik((t - kayma.t0) / KAYMA), g = yumusak(u), c = kayma.ic; surer = true;
            x.save(); x.beginPath(); x.rect(c.x, c.y, c.w, c.h); x.clip();
            x.drawImage(el.arka, c.x * o, c.y * o, c.w * o, c.h * o, c.x + kayma.dx * c.w * (1 - g), c.y + kayma.dy * c.h * (1 - g), c.w, c.h);
            x.drawImage(kayma.eski, c.x - kayma.dx * c.w * g, c.y - kayma.dy * c.h * g, c.w, c.h);
            x.restore();
        }
        dusen.forEach((t0, i) => {
            const u = (t - t0) / DUSME;
            if (u >= 1) { dusen.delete(i); yuvaCiz(i); return; }
            surer = true;
            const k = kon(i), g = 1 - dis(sik(u)), s = b * (1 + 0.30 * g);
            x.globalAlpha = Math.min(1, 0.35 + u * 2); x.fillStyle = 'rgba(74,48,24,.28)'; x.fillRect(k.x + b * 0.08 + b * 0.10 * g, k.y + b * 0.08 + b * 0.16 * g, b * 0.86, b * 0.86);
            Z.tas(x, M.renk(no, O.C.n[i]), i, k.x + (b - s) / 2, k.y + (b - s) / 2 - b * 0.22 * g, s, o); x.globalAlpha = 1;
        });
        isilti.forEach((t0, i) => {
            const u = (t - t0) / ISILTI;
            if (u >= 1 || !M.icinde(O, i)) { isilti.delete(i); return; }
            surer = true; if (u < 0) return;
            const k = kon(i); x.fillStyle = 'rgba(255,250,225,' + 0.62 * Math.sin(Math.PI * u) + ')'; Z.yuvarlak(x, k.x + b * 0.05, k.y + b * 0.05, b * 0.9, b * 0.9, b * 0.1); x.fill();
        });
        for (let i = donen.length - 1; i >= 0; i--) {
            const d = donen[i], u = (t - d.t0) / DONUS;
            if (u >= 1) { donen.splice(i, 1); continue; }
            surer = true;
            const k = kon(d.i), h2 = q.kase[O.C.numara.indexOf(d.n)], g = yumusak(sik((u - 0.28) / 0.72)), s = b * (1 - 0.45 * g), hx = h2.x + h2.w / 2, hy = h2.y + h2.h * 0.3;
            Z.tas(x, M.renk(no, d.n), d.i, k.x + (hx - k.x) * g + (b - s) / 2 - b / 2 * g + (u < 0.28 ? Math.sin(u * 45) * 2 : 0), k.y + (hy - k.y) * g - Math.sin(Math.PI * g) * b * 0.8 - b / 2 * g + (b - s) / 2, s, o);
        }
        if (kart) surer = kartCiz(x, t) || surer;
        if (el1) { surer = true; gosteriCiz(x, sakin() ? 1500 : (t - el1.t0) % 3400, t < el1.t0 && !sakin()); if (sakin()) surer = false; }
        return surer;
    }
    /** Yanlışta basılan yuva büyür, noktaları tek tek sayılır. */
    function kartCiz(x, t) {
        const s = (t - kart.t0) / 1000, y = kart.Y, islem = y.tur === 'topla' || y.tur === 'cikar', adet = y.tur === 'topla' ? kart.n : y.tur === 'cikar' ? y.a : kart.n, sure = 0.35 + adet * 0.13;
        if (s < 0) return true;
        if (s > sure + 2.4 || !M.icinde(O, kart.i)) { kart = null; return false; }
        const k = kon(kart.i), w = Math.max(132, Math.min(210, q.tas * 2.9)), hh = w * 0.80, g = sakin() ? 1 : dis(sik(s / 0.2)) * (s > sure + 2.2 ? 1 - (s - sure - 2.2) / 0.2 : 1);
        const mx = Math.max(w / 2 + 4, Math.min(boy.E - w / 2 - 4, k.x + q.tas / 2)), my = Math.max(hh / 2 + 4, Math.min(boy.Y - hh / 2 - 4, k.y - hh / 2 > 4 ? k.y - hh / 2 + 2 : k.y + q.tas + hh / 2 - 2));
        x.save(); x.globalAlpha = sik(g * 1.4); x.translate(mx, my); x.scale(0.86 + 0.14 * g, 0.86 + 0.14 * g);
        x.save(); x.shadowColor = 'rgba(60,38,10,.45)'; x.shadowBlur = 16; x.shadowOffsetY = 5; x.fillStyle = '#FFF8E6'; Z.yuvarlak(x, -w / 2, -hh / 2, w, hh, 14); x.fill(); x.restore();
        x.lineWidth = 3; x.strokeStyle = '#2F5DA8'; Z.yuvarlak(x, -w / 2 + 1.5, -hh / 2 + 1.5, w - 3, hh - 3, 13); x.stroke();
        x.fillStyle = Z.KAHVE; x.textAlign = 'center'; x.textBaseline = 'middle'; 
        const son = Math.floor(sik((s - 0.3) / (adet * 0.13)) * adet + 0.001), bitti = son >= adet;
        const m = islem ? y.metin + (bitti ? ' = ' + kart.n : '') : String(kart.n), yazi = (f) => { x.font = '900 ' + Math.round(f) + 'px Nunito, sans-serif'; return x.measureText(islem ? y.metin + ' = ' + kart.n : m).width; };
        yazi(Math.min(hh * 0.34, hh * 0.34 * (w - 22) / yazi(hh * 0.34)));
        x.fillText(m, 0, -hh * 0.22);
        const a = { gorunen: son, bos: false }; if (y.tur === 'topla') a.ikinci = y.a; if (y.tur === 'cikar' && bitti) a.cizik = y.b;
        Z.kart(x, adet, 0, hh * 0.2, w * 0.78, a);
        x.restore();
        return true;
    }
    function gosteriCiz(x, t, bekle) {
        if (bekle) return;
        const Y = el1.yol, b = q.tas, u = sik((t - 550) / 1100) * (Y.length - 1), alfa = sik(t / 250) * sik((2900 - t) / 350), i = Math.min(Y.length - 2, Math.floor(u)), a = kon(Y[i]), z = kon(Y[i + 1]), g = u - i;
        x.save();
        Y.forEach((yv, k) => { if (t > 520 && u >= k - 0.35) { const p = kon(yv); x.globalAlpha = 0.8 * alfa; Z.tas(x, M.renk(no, O.C.n[yv]), yv, p.x, p.y, b, boy.o); } });
        const bas = t > 420 && t < 1900 ? 1 : 0, hx = a.x + (z.x - a.x) * g + b * 0.5, hy = a.y + (z.y - a.y) * g + b * 0.52 - (bas ? 0 : 10);
        x.globalAlpha = alfa;
        if (bas) { x.beginPath(); x.arc(hx, hy, b * 0.42, 0, 7); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke(); }
        if (!Z.parca(x, 'taslar', 'el', hx, hy, Math.max(0.9, b / 58))) { x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx + 9, hy + 30); x.lineTo(hx + 26, hy + 24); x.closePath(); x.fillStyle = '#FFF'; x.strokeStyle = Z.KAHVE; x.lineWidth = 2.5; x.fill(); x.stroke(); }
        x.restore();
    }
    function parla(x, y, w, hh, adet, ms) { if (sakin()) return; const t = performance.now(); for (let i = 0; i < adet; i++) parilti.push({ x: x + Math.random() * w, y: y + Math.random() * hh, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, b: 16 + Math.random() * 26, tur: Math.floor(Math.random() * 3), don: Math.random() * 3, t0: t + Math.random() * ms, ms: 620 }); cizdir(); }

    // ---------------------------------------------------------------- bitiş: yıldız hemen yazılır, sonra kutlama
    function bitir(y) {
        const ad = O.C.R.ad;
        if (cb.onLevelRepeat) cb.onLevelRepeat(y);
        if (!K.b.includes(ad)) K.b.push(ad);
        delete K.r[ad]; if (K.son === ad) K.son = '';
        const biten = bitenler(), hepsi = biten.length === M.RESIM.length && !K.p;
        if (hepsi) K.p = 1;
        yaz(); kirli = false;
        parmak.clear(); bostaT = vazgec(bostaT); sozT = vazgec(sozT); parlaBitir();
        kutla = { y, hepsi, t0: performance.now(), biten };
        ekran = 'kutla'; el.kok.dataset.ekran = 'kutla'; kart = el1 = kayma = null; dusen.clear(); isilti.clear(); donen.length = 0; parilti.length = 0;
        el.oyun.hidden = true;
        perde = null; sonBas = performance.now();                     // son taşı koyan parmağın ardı da vuruş sayılır: kutlamayı atlatmasın
        kutlaYerles(); arkaCiz(); cizdir();
        asamaT = sonra(adYaz, sakin() ? 0 : SUZUL[1]);
        el.kok.focus({ preventScroll: true });
    }
    function adYaz() {
        const s = M.soz.resim(no); kutla.adli = true; kutla.adT = performance.now();
        el.ad.replaceChildren(h('strong', { text: s.yaz }), yildizlar(kutla.y)); el.ad.hidden = false; kutlaYerles(); arkaCiz();
        OyunOku.soyle(s.oku); ses('complete');
        parla(kutla.k.x, kutla.k.y, kutla.k.w, kutla.k.h, 14, 900);
        asamaT = sonra(avluyaUc, KUTLA - SUZUL[1] + (sakin() ? SUZUL[1] : 0));
    }
    function kutlaYerles() {
        const C = O.C, adH = Math.max(54, Math.min(104, boy.Y * 0.17)), cp = 0.32, f = Math.max(22, Math.min(52, adH * 0.46, (boy.E - 30) * 0.105)), b = Math.min((boy.E - 24) / (C.en + 2 * cp), (boy.Y - adH - 20) / (C.boy + 2 * cp)), cer = b * cp, w = b * C.en, hh = b * C.boy;
        const k = { b, w, h: hh, x: (boy.E - w) / 2, y: (boy.Y - adH - hh) / 2, cer };
        kutla.k = k;
        kutla.ham = Z.resimTuval(no, null, Math.max(w, hh), boy.o); kutla.tam = Z.resimTuval(no, null, Math.max(w, hh), boy.o, '#FFF6DE');
        koy(el.ad, { x: 8, y: k.y + hh + cer + 4, w: boy.E - 16, h: Math.min(adH, boy.Y - (k.y + hh + cer + 4)) }); el.ad.hidden = !kutla.adli; el.ad.style.setProperty('--f', f + 'px');
        // Sarmal süzülünce resmin yanında (geniş) ya da adın altında (dik) sevinir; sığmıyorsa çizilmez
        const yan = k.x - cer, alt = boy.Y - (k.y + hh + cer + 4 + adH);
        k.sarmal = yan > 170 ? { x: yan * 0.5, y: Math.min(boy.Y - 16, k.y + hh + cer), k: Math.min(yan * 0.8, 380, boy.Y * 0.55) / 74 } : alt > 56 ? { x: boy.E / 2, y: boy.Y - 8, k: Math.min(alt - 10, 170) / 60 } : null;
    }
    function kutlaArka(x) {
        const k = kutla.k, w = Math.max(boy.E, boy.Y) * 0.62, yan = k.x - k.cer;
        Z.golge(x, boy.E - w * 0.92, -w * 0.05, w, 0.10, false, boy.o); Z.golge(x, -w * 0.25, boy.Y * 0.42, w * 0.8, 0.08, true, boy.o);
        if (yan > 170) { const u = Math.min(yan * 0.86, 380); Z.sus(x, 'nar', boy.E - u / 2 + 6, u * 0.43 - 12, u / 200); Z.sus(x, 'sarmasik', u * 0.16 - 8, u * 0.537 - 10, u / 190); }
        Z.cerceve(x, k.x - k.cer, k.y - k.cer, k.w + 2 * k.cer, k.h + 2 * k.cer, k.cer);
        if (kutla.adli && !sakin()) Z.resim(x, no, null, k.x, k.y, k.b, boy.o, { derz: '#FFF6DE', yalniz: 'arka' });
        else x.drawImage(sakin() ? kutla.tam : kutla.ham, k.x, k.y, k.w, k.h);
    }
    /** Sarmal resmin üstünden üç sırada süzülür, izi derzi doldurur; sonra resim canlanır. */
    function kutlaUst(x, t) {
        const k = kutla.k, s = t - kutla.t0;
        if (sakin()) return;
        if (kutla.adli) { const c = (t - kutla.t0 - SUZUL[1]) / 1000, son = (KUTLA - SUZUL[1]) / 1000; Z.canlan(x, no, k.x, k.y, k.b, boy.o, c, sik(c / 0.25) * sik((son - c) / 0.25)); if (k.sarmal) Z.sarmal(x, 'mutlu', k.sarmal.x, k.sarmal.y - Math.abs(Math.sin(c * 6)) * 12 * k.sarmal.k * 0.8, k.sarmal.k); return; }
        const u = sik((s - SUZUL[0]) / (SUZUL[1] - SUZUL[0])), L = [], r = k.h / 3, N = 60;
        for (let i = 0; i <= N * u; i++) { const v = i / N * 3, d = Math.min(2, Math.floor(v)), e = v - d; L.push([k.x + (d % 2 ? 1 - e : e) * k.w, k.y + r * (d + 0.5)]); }
        if (!L.length) return;
        if (!kutla.maske) { kutla.maske = document.createElement('canvas'); kutla.maske.width = kutla.tam.width; kutla.maske.height = kutla.tam.height; }
        const m = kutla.maske.getContext('2d'), o = kutla.maske.width / k.w;
        m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, kutla.maske.width, kutla.maske.height); m.setTransform(o, 0, 0, o, -k.x * o, -k.y * o);
        m.lineWidth = r * 1.06; m.lineCap = 'round'; m.lineJoin = 'round'; m.strokeStyle = '#000'; m.beginPath(); L.forEach((p, i) => (i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1]))); m.lineTo(L[L.length - 1][0] + 0.1, L[L.length - 1][1]); m.stroke();
        m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-in'; m.drawImage(kutla.tam, 0, 0);
        x.drawImage(kutla.maske, k.x, k.y, k.w, k.h);
        const uc = L[L.length - 1], kuyruk = L.slice(-16);
        x.save(); x.beginPath(); x.rect(k.x, k.y, k.w, k.h); x.clip(); kuyruk.forEach((p, i) => { const g = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 0.5); g.addColorStop(0, 'rgba(255,255,244,' + 0.20 * (i + 1) / kuyruk.length + ')'); g.addColorStop(1, 'rgba(255,255,244,0)'); x.fillStyle = g; x.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); }); x.restore();
        const sol = Math.min(2, Math.floor(u * 3)) % 2 === 1, bk = Math.max(0.7, Math.min(k.h * 0.46, 210) / 60);
        Z.sarmal(x, 'kay_' + Math.floor(t / 110) % 4, uc[0], uc[1] + bk * 22, bk, { aynala: sol });
    }
    /** Kutlamada dokunuş. istek: sessizlikten sonra geldi, sıradaki aşamaya geçirir. Avluda ise yeni resim, vuruşlar dinince açılır. */
    function vuruldu(istek) {
        if (ekran === 'kutla') { if (istek) ilerlet(); return; }
        const kalan = ucus.son - performance.now();
        asamaT = vazgec(asamaT); asamaT = sonra(siradaki, Math.max(0, Math.min(Math.max(kalan, DINSIN), kalan + SABIR)));
    }
    /** Bir sonraki aşama: süzülme → ad (en az AD_EN_AZ durur) → avlu → (yalnız klavye) sıradaki resim. */
    function ilerlet() {
        const t = performance.now(); asamaT = vazgec(asamaT);
        if (ekran !== 'kutla') siradaki(); else if (kutla.adli) asamaT = sonra(avluyaUc, Math.max(0, kutla.adT + AD_EN_AZ - t)); else { kutla.t0 = t - SUZUL[1]; adYaz(); }
    }
    function avluyaUc() {
        const k = kutla.k, tam = kutla.tam, { y, hepsi, biten } = kutla;
        kutla = null; parilti.length = 0;
        ucus = { no, tam, k, y, hepsi, biten, t0: performance.now(), indi: false }; ucus.son = ucus.t0 + AVLUDA + (hepsi ? 900 : 0);
        avluAc(true);
        if (sakin() || document.hidden) ucusBitir(); else { ses('whoosh'); sonra(ucusBitir, OTUR); }
        asamaT = sonra(siradaki, ucus.son - ucus.t0);
    }
    function ucusCiz(x, t) {
        if (ucus.indi) return false;
        const u = yumusak(sik((t - ucus.t0) / OTUR)), k = ucus.k, h1 = icKutu(ucus.no), g = Math.sin(Math.PI * u) * 0.12;
        const w = k.w + (h1.w - k.w) * u, hh = k.h + (h1.h - k.h) * u, mx = k.x + k.w / 2 + (h1.x + h1.w / 2 - k.x - k.w / 2) * u, my = k.y + k.h / 2 + (h1.y + h1.h / 2 - k.y - k.h / 2) * u;
        x.save(); x.shadowColor = 'rgba(60,38,10,.5)'; x.shadowBlur = 18 * (1 - u) + 4; x.shadowOffsetY = 10 * (1 - u) + 2; x.translate(mx, my); x.rotate(-0.05 * Math.sin(Math.PI * u)); x.drawImage(ucus.tam, -w * (1 + g) / 2, -hh * (1 + g) / 2, w * (1 + g), hh * (1 + g)); x.restore();
        return true;
    }
    function ucusBitir() {
        if (!ucus || ucus.indi) return;
        ucus.indi = true;
        const y = el.yer[ucus.no - 1]; if (y) { yerDoldur(y); y.b.classList.add('oturdu'); }
        ses('star'); avluCiz();
        const h1 = icKutu(ucus.no); parla(h1.x, h1.y, h1.w, h1.h, 9, 260);
        if (ucus.hepsi) OyunOku.soyle(M.soz.hepsi().oku);
        cizdir();
    }
    function siradaki() {
        const u = ucus; asamaT = 0;
        if (!u) return;
        if (!u.indi) ucusBitir();
        ucus = null;
        if (u.hepsi) { if (cb.onLevelPick) cb.onLevelPick(M.RESIM.length); if (cb.onComplete) cb.onComplete(yildizAl(M.RESIM.length) || u.y); return; }
        const s = M.sonraki(u.biten, u.no);
        if (s) resimAc(s, seri > 1 && performance.now() - sonBas < ISINMA); else avluIsaretle();
    }

    // ---------------------------------------------------------------- avlu
    let av = null;
    function avluAc(ucarken) {
        birak(); asamaT = vazgec(asamaT); bostaT = vazgec(bostaT); sozT = vazgec(sozT);
        if (!ucarken) { animSil(); ucus = null; perdeKur(); }
        ekran = 'avlu'; el.kok.dataset.ekran = 'avlu'; el.oyun.hidden = true; el.ad.hidden = true; el.buyuk.hidden = true; el.avlu.hidden = false;
        if (!ucarken) O = null;
        el.yer = M.RESIM.map((R) => {
            const b = h('button', { type: 'button', class: 'sbn-yer', 'data-ad': R.ad, 'data-no': R.no }, h('span', { class: 'sbn-bant' })), y = { R, b, k: null };
            b.addEventListener('click', () => yerSec(y));
            yerDoldur(y);
            return y;
        });
        el.avlu.replaceChildren(...el.yer.map((y) => y.b));
        avluYerles();
        if (!ucarken) { avluIsaretle(); OyunOku.soyle(M.soz.avlu().oku); }
        cizdir();
    }
    const ucan = (n) => ucus && !ucus.indi && ucus.no === n;
    function yerDoldur(y) {
        const n = y.R.no, bit = bitenler().includes(n) && !ucan(n), yar = !!K.r[y.R.ad], bant = y.b.firstChild;
        y.b.classList.toggle('biten', bit); y.b.classList.toggle('yarim', yar && !bit);
        bant.replaceChildren(bit ? yildizlar(yildizAl(n)) : h('b', { text: y.R.bant }));
        y.b.setAttribute('aria-label', bit ? y.R.isim + ', bitti, ' + yildizAl(n) + ' yıldız' : n + '. mozaik, ' + (y.R.bant.startsWith('+') ? 'işlemli' : 'sayılar ' + y.R.bant) + (yar ? ', yarım' : ''));
    }
    /** Sıradaki yer (az önce bırakılan resim bitmediyse o) parlar ve odaktadır: Enter açar. */
    function avluIsaretle() {
        const s = M.isaretli(K, bitenler(), no);
        el.yer.forEach((y) => y.b.classList.toggle('sirada', y.R.no === s));
        (s ? el.yer[s - 1].b : el.yer[0].b).focus({ preventScroll: true });
        avluCiz();
    }
    function avluYerles() {
        av = M.avlu(boy.E, boy.Y);
        el.avlu.style.setProperty('--bant', av.bant + 'px'); el.avlu.style.setProperty('--b', av.b + 'px');
        el.yer.forEach((y, i) => { y.k = av.yer[i]; koy(y.b, y.k); });
        avluCiz();
    }
    /** Resmin avludaki çerçevesinin içindeki yeri */
    function icKutu(n) {
        const y = av.yer[n - 1], C = M.coz(n), ic = y.b * Z.IC, b = ic / Math.max(C.en, C.boy), w = b * C.en, hh = b * C.boy;
        return { x: y.x + (y.w - w) / 2, y: y.y + (y.b - hh) / 2, w, h: hh, b };
    }
    function avluCiz() {
        if (!av || ekran !== 'avlu') return;
        const x = baglam(el.arka), bit = bitenler(); x.clearRect(0, 0, boy.E, boy.Y);
        av.bolum.forEach((k, z) => Z.bolum(x, z, k.x, k.y, k.w, k.h));
        el.yer.forEach((y, i) => {
            const n = y.R.no, k = icKutu(n), yb = av.yer[i], r = K.r[y.R.ad], C = M.coz(n);
            Z.yer(x, Math.floor(i / 3), yb.x + (yb.w - yb.b) / 2, yb.y, yb.b);
            if (bit.includes(n) && !ucan(n)) Z.resim(x, n, null, k.x, k.y, k.b, boy.o, { derz: '#FFF6DE' });
            else Z.resim(x, n, r ? M.tasCoz(r.t, C) : C.n.map(() => 0), k.x, k.y, k.b, boy.o, { derz: Z.DERZ, kum: '#CDAE74' });
        });
        avluOn(x);
    }
    /** Dört bölümün birleştiği yerde çeşme; sıradaki yerin yanında Sarmal bekler. */
    function avluOn(x) {
        const a = av.yer[2], b = av.yer[3];
        if (av.genis) { const w = Math.max(56, Math.min(210, (b.x + (b.w - b.b) / 2 - a.x - (a.w + a.b) / 2) * 1.12, a.b * 0.62), a.b * 0.42), k = w / 118; Z.sus(x, 'cesme', boy.E / 2, boy.Y / 2 + 38 * k, k); }
        const s = el.yer.findIndex((y) => y.b.classList.contains('sirada'));
        if (s < 0 || ucus) return;
        const y = av.yer[s], k = y.b * 0.62 / 74;
        Z.sarmal(x, 'goster', y.x + (y.w - y.b) / 2 + 20 * k, y.y + y.b + Math.min(av.bant * 0.55, 14 * k), k);
    }
    function yerSec(y) {
        if (ucus) return;
        ses('tap');
        if (y.b.classList.contains('biten')) buyukAc(y.R.no); else resimAc(y.R.no);
    }
    let buyukNo = 0;
    function buyukAc(n) {
        buyukNo = n; perdeKur();
        const R = M.RESIM[n - 1], c = h('canvas', { 'aria-hidden': 'true' }), geri = h('button', { type: 'button', class: 'sbn-tus ikinci', 'aria-label': 'Avluya dön' }, simge('geri')), yeni = h('button', { type: 'button', class: 'sbn-tus' }, simge('tekrar'), h('span', { text: K.r[R.ad] ? 'Devam et' : 'Yeniden döşe' }));
        geri.addEventListener('click', () => { ses('tap'); buyukKapat(); }); yeni.addEventListener('click', () => { ses('tap'); resimAc(n); });
        el.buyuk.setAttribute('aria-label', R.isim);
        el.buyuk.onclick = (o) => { if (o.target === el.buyuk) buyukKapat(); };
        el.buyuk.replaceChildren(c, h('div', { class: 'sbn-buyuk-alt' }, h('div', { class: 'sbn-buyuk-ad' }, h('strong', { text: R.isim }), yildizlar(yildizAl(n))), h('div', { class: 'sbn-buyuk-tus' }, geri, yeni)));
        el.buyuk.hidden = false; buyukCiz(); yeni.focus({ preventScroll: true });
        OyunOku.soyle(R.isim);
    }
    function buyukCiz() {
        const C = M.coz(buyukNo), yatik = boy.E > boy.Y * 1.15, c = el.buyuk.firstChild, w = yatik ? Math.min(boy.E * 0.58, boy.E - 250) : boy.E - 24, hh = yatik ? boy.Y - 20 : boy.Y - 190, cp = 0.32, b = Math.min(w / (C.en + 2 * cp), hh / (C.boy + 2 * cp), 76), W = b * (C.en + 2 * cp), H = b * (C.boy + 2 * cp);
        el.buyuk.classList.toggle('yatik', yatik);
        c.width = Math.round((W + 24) * boy.o); c.height = Math.round((H + 24) * boy.o); c.style.width = W + 24 + 'px'; c.style.height = H + 24 + 'px';
        const x = c.getContext('2d'); x.scale(boy.o, boy.o); Z.cerceve(x, 12, 12, W, H, b * cp); Z.resim(x, buyukNo, null, 12 + b * cp, 12 + b * cp, b, boy.o, { derz: '#FFF6DE' });
    }
    function buyukKapat() { el.buyuk.hidden = true; const y = el.yer && el.yer[buyukNo - 1]; if (y) y.b.focus({ preventScroll: true }); }

    return { id, levels, init, destroy };
})();
