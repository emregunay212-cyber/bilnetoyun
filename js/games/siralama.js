/* ============================================
   OYUN: Sıralama — Geçit Töreni
   --------------------------------------------
   Parkta bayram alayı var; bando şefi Zıp'ın alayı doğru sıraya dizilince yürüyüşe geçer. Altı bölüm, dörder tur:
   1 küçükten büyüğe · 2 hayvanların gerçek boyu · 3 uzundan kısaya · 4 sayılar · 5 önce ne oldu · 6 karışık ve ters yönde.
   Sorular, kural, yıldız, yerleşim: siralama-motor.js (DOM'suz) · görünüş: css/siralama.css · resimler: js/gorsel/siralama.js
   Üç giriş yolu: sürükle (her parmak kendi öğesini taşır), dokun-dokun (öğe, sonra yer), klavye (Tab ya da ok tuşları + Enter).
   Süre ve kaybetme yok. Yanlışta öğe sallanıp yerine döner; aynı öğede ikinci takılmadan sonra doğru yer parlar.
   Yıldız son öğe oturduğu ANDA yazılır; büyük geçit bitince motorun kendi akışı (onComplete) sıradaki bölümü açar.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.SiralamaMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'siralama');
        location.replace(location.pathname + '?oyun=siralama');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SiralamaMotor, OyunGorsel, OyunOku */

const Siralama = (() => {
    const id = 'siralama', M = SiralamaMotor;
    const levels = M.BOLUMLER.map(() => ({}));
    const KIPIR = 10;                                                 // px: bundan az kayan parmak öğeyi sürüklemeye başlamaz
    const DOKUN = 24;                                                 // px: kalkana dek bundan az oynayan parmak yine dokunuştur (en dar telefonda bile yer öğeden 30 px ötede)
    const KAYMA = 32;                                                 // px: tableti tutan başparmak durduğu yerde bu kadar kayabilir
    const CIFT = 450;                                                 // ms: hızlı çift dokunuşun ikincisi seçimi geri almaz
    const PAY = 28;                                                   // px: yerin bu kadar dışına bırakılan öğe de o yere gider
    const SAYFA = { 1: ['boy'], 2: ['hayvan'], 3: ['uzun'], 4: ['sayi'], 5: ['olay', 'hayvan'], 6: ['boy', 'hayvan', 'uzun', 'sayi'] };
    const ZEMIN = ['yol', 'cimen', 'park', 'flama'];
    const DILIM = { kalem: [0.21, 0.14], bayrak: [0.33, 0.07], kurdele: [0.23, 0.09], aycicegi: [0.32, 0.12] };      // uzayan resmin değişmeyen başı ve dibi
    const BOYA = ['#EF5A49', '#2FA58F', '#8B63D6', '#3B8FE0'];        // beyaz çekilen kalem, bayrak, kurdele bu renklere boyanır (renk boyu ele vermez)
    const BANT = { kalem: [0.199, 0.875, 0.221], bayrak: [0.0715, 0.94, 0], kurdele: [0, 1, 0] };      // boyanan satırlar (karenin payı): altın top, kaide, bilezik, ahşap uç dışında kalır
    const SAYIRENK = ['#E8563A', '#2F9F8D', '#8B63D6', '#3B80D6', '#E0559A'];

    let kap = null, cb = null, G = null, el = {}, gozcu = null, dinle = [], zaman = new Set(), oturum = 0;
    let seviye = 1, turlar = [], T = null, no = 0, V = [], secili = null, L = null, gecis = false, yazildi = false, ilkHamle = false, sonYil = 0;
    let bostaT = 0, adT = 0, zipT = 0, zipHal = 'zip_dur_0', elAnim = [], alaySon = null;
    const parmak = new Map(), boyalar = new Map();                    // pointerId → taşıdığı öğe · öğe + renk → boyanmış kare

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
    const koy = (e, q) => Object.assign(e.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' });
    const oran = () => Math.min(2, window.devicePixelRatio || 1);
    function ok(sinif) {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), y = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', sinif); s.setAttribute('aria-hidden', 'true'); y.setAttribute('d', 'M5 12h13M12 5l7 7-7 7'); s.append(y); return s;
    }

    // ---------------------------------------------------------------- resimler (inmezse her şey düz şekille çizilir, oyun aynen oynanır)
    const resimVar = (ad) => !!(G && G.resim(ad));
    function resimAc() {
        if (!G) {
            if (!window.OyunGorsel || !(window.OYUN_GORSEL || {})[id]) return;
            try { G = OyunGorsel.ac(id, { once: [] }); } catch (e) { G = null; return; }
        }
        const iste = (A) => Promise.all(A.filter((ad) => !resimVar(ad)).map((ad) => G.yukle(ad).then(() => resimGeldi(ad), () => { /* inmedi: düz çizim kalır */ })));
        iste([...SAYFA[seviye], 'ek', 'yol', 'cimen', 'park']).then(() => iste(['zip', 'flama'])).then(() => iste(['boy', 'hayvan', 'uzun', 'sayi', 'olay']));      // önce bu bölümün gördüğü, en son sıradaki bölümler
    }
    const arka = (e, ad) => { if (e && resimVar(ad)) { e.style.setProperty('--resim', `url("${OyunGorsel.yol(id, ad)}")`); e.classList.add('resimli'); } };
    function resimGeldi(ad) {
        if (!kap || !el.kok) return;
        if (ZEMIN.includes(ad)) { arka(el[ad], ad); return; }
        if (ad === 'zip') { zipCiz(); return; }
        if (ad === 'ek') { yerleriCiz(); if (el.el && !el.el.hidden) elGoster(); return; }
        if (T && SAYFA[seviye].includes(ad)) { V.forEach(ogeCiz); yerleriCiz(); ipucuKart(); }
    }
    /** Parçanın durduğu sayfa inmişse ölçüsü, yoksa null. */
    const hazirOlcu = (ad) => { const q = G && G.var(ad) && window.OYUN_GORSEL[id].kare[ad]; return q && resimVar(q[0]) ? G.olcu(ad) : null; };
    const adOf = (T_, i) => (T_.tur === 'sayi' ? 'sayi_' + i % 5 : T_.ogeler[i].resim);

    /** Beyaz çekilmiş kareyi boyar (BANT: boyanan satırlar) → tuval; her renk bir kez boyanır, olmazsa null (beyaz kalır).
        Boyanacak yer renginden değil YÜKSEKLİĞİNDEN bulunur: gölgeli yüz ile sıkıştırma kiri yüzünden doygunluk ayırmaz, leke bırakır. */
    function boyali(ad, renk) {
        const no_ = ad + renk; if (boyalar.has(no_)) return boyalar.get(no_);
        const [, sx, sy, w, y] = window.OYUN_GORSEL[id].kare[ad], [bas, son, kivrim] = BANT[ad], n = parseInt(renk.slice(1), 16), r = [n >> 16, (n >> 8) & 255, n & 255];
        let c = h('canvas'); c.width = w; c.height = y;
        try {
            const x = c.getContext('2d'); x.drawImage(G.resim('uzun'), sx, sy, w, y, 0, 0, w, y);
            const ilk = Math.ceil(bas * y), d = x.getImageData(0, ilk, w, Math.floor(son * y) - ilk), a = d.data;
            for (let i = 0; i < a.length; i += 4) {
                const k = ilk + i / 4 / w < kivrim * y ? Math.max(0, Math.min(1, (34 - a[i] + a[i + 2]) / 12)) : 1, isik = (a[i] + a[i + 1] + a[i + 2]) / 3;      // kalemin ucu gövdeye kıvrımla biner: orada sarı olan ahşaptır
                for (let j = 0; j < 3; j++) a[i + j] = a[i + j] * (1 - k) + k * isik * Math.min(1, r[j] / 255 * 1.04);
            }
            x.putImageData(d, 0, ilk);
        } catch (e) { c = null; }
        boyalar.set(no_, c); return c;
    }
    /** Öğeyi w × y (css px) kutuya, tabanı alta gelecek biçimde çizer; resim yoksa düz şekil. Çizilen eni (css px) döndürür: gölge ona uyar. */
    function resimCiz(c, T_, i, w, y, q) {
        const o = oran() * (q || 1), W = Math.max(1, Math.round(w * o)), H = Math.max(1, Math.round(y * o)), x = c.getContext('2d'), ad = adOf(T_, i);
        c.width = W; c.height = H; c.style.width = w + 'px'; c.style.height = y + 'px'; x.imageSmoothingQuality = 'high';
        const p = hazirOlcu(ad);
        c.classList.toggle('duz', !p);
        if (!p) { duzCiz(x, T_, i, W, H); return w; }
        if (T_.tur === 'uzun') {
            const b = BANT[ad] ? boyali(ad, BOYA[i % 4]) : null, s = b || G.resim('uzun'), q0 = window.OYUN_GORSEL[id].kare[ad], t = b ? [0, 0, 0, q0[3], q0[4]] : q0, [bas, dip] = DILIM[ad], k = W / t[3], hb = Math.min(H * 0.6, t[4] * bas * k), hd = Math.min(H * 0.3, t[4] * dip * k), sb = t[4] * bas, sd = t[4] * dip;
            x.drawImage(s, t[1], t[2] + sb, t[3], t[4] - sb - sd, 0, hb - 0.6, W, H - hb - hd + 1.2);
            x.drawImage(s, t[1], t[2], t[3], sb, 0, 0, W, hb);
            x.drawImage(s, t[1], t[2] + t[4] - sd, t[3], sd, 0, H - hd, W, hd);
            return w * 0.8;
        }
        const k = T_.tur === 'olay' ? W / 100 * ({ civciv: 0.76, dondurma_2: 0.72, cicek_1: 0.72, cicek_2: 0.76, cicek_3: 0.92 }[ad] || 1) : Math.min(W / p.w, H / p.h);      // olay resimleri aynı ölçekte: büyüyen büyür (civciv tavuktan küçük), yenen küçülür, saksı aynı kalır
        G.ciz(x, ad, W / 2 - (p.x + p.w / 2) * k, H - (p.y + p.h) * k, k);
        return p.w * k / o;
    }
    function duzCiz(x, T_, i, W, H) {
        const o = T_.ogeler[i], renk = T_.tur === 'uzun' ? BOYA[i % 4] : SAYIRENK[(T_.tur === 'boy' ? 2 : i) % 5], r = Math.min(W, H) * 0.22, m = Math.max(1, Math.min(W, H) * 0.03);
        x.fillStyle = T_.tur === 'olay' || T_.tur === 'hayvan' ? '#FFFDF6' : renk; x.strokeStyle = renk; x.lineWidth = 2 * m;
        x.beginPath(); if (x.roundRect) x.roundRect(m, m, W - 2 * m, H - 2 * m, r); else x.rect(m, m, W - 2 * m, H - 2 * m); x.fill(); x.stroke();
        if (T_.tur !== 'olay' && T_.tur !== 'hayvan') return;
        const S = o.ad.split(' '), b = Math.min(H * 0.2, W * 1.5 / Math.max(...S.map((s) => s.length)));
        x.fillStyle = '#3E2A73'; x.font = `700 ${b}px Nunito, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
        S.forEach((s, k) => x.fillText(s, W / 2, H / 2 + (k - (S.length - 1) / 2) * b * 1.1));
    }
    /** Resim sayfasındaki tek parça; boy: css yüksekliği. */
    function parca(ad, boy, sinif) {
        const p = hazirOlcu(ad); if (!p) return null;
        const k = boy / p.h, o = oran(), c = h('canvas', { class: sinif || '', 'aria-hidden': 'true' });
        c.width = Math.max(1, Math.round(p.w * k * o)); c.height = Math.max(1, Math.round(boy * o)); c.style.width = p.w * k + 'px'; c.style.height = boy + 'px';
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; G.ciz(x, ad, -p.x * k * o, -p.y * k * o, k * o);
        return c;
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, sv, geriler) {
        destroy();
        seviye = Math.max(1, Math.min(levels.length, sv | 0 || 1));
        // Çıkıp giren çocuk ilk yıldızsız bölümden sürdürür; hepsi yıldızlıysa baştan
        if (seviye === 1 && !geriler.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { geriler.onLevelPick(n); seviye = n; }
        }
        kap = alan; cb = geriler; no = 0; yazildi = false; ilkHamle = false; sonYil = 0;
        turlar = M.bolum(seviye);
        GameEngine.setTotal(turlar.reduce((t, q) => t + M.bosYer(q), 0));
        el = {};
        const kat = (ad) => (el[ad] = h('div', { class: 'si-' + ad }));
        el.arka = h('div', { class: 'si-arka', 'aria-hidden': 'true' }, h('div', { class: 'si-bulut b1' }), h('div', { class: 'si-bulut b2' }), h('div', { class: 'si-bulut b3' }), kat('park'), kat('flama'), kat('cimen'), kat('yol'));
        el.ornek = h('div', { class: 'si-ornek', 'aria-hidden': 'true' });
        el.yazi = h('p', { class: 'si-yazi' });
        el.tur = h('span', { class: 'si-tur', role: 'img' }, turlar.map(() => h('i')));
        el.oku = OyunOku.dugme(() => T && T.oku, 'si-oku');
        el.kart = h('div', { class: 'si-kart' }, el.ornek, el.yazi, el.tur, h('span', { class: 'si-okuyer' }, el.oku));
        el.sef = h('div', { class: 'si-sef', 'aria-hidden': 'true' });
        el.yerler = h('div', { class: 'si-yerler' });
        el.ogeler = h('div', { class: 'si-ogeler' });
        el.ad = h('div', { class: 'si-ad', 'aria-hidden': 'true' });
        el.el = h('div', { class: 'si-el', 'aria-hidden': 'true', hidden: '' });
        el.canli = h('p', { class: 'si-gizli', role: 'status', 'aria-live': 'polite' });
        el.kok = h('div', { class: 'si-kap', tabindex: '-1' }, el.arka, el.sef, el.kart, el.yerler, el.ogeler, el.ad, el.el, el.canli);
        kap.replaceChildren(el.kok);
        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        el.kok.addEventListener('pointerdown', bas);
        el.kok.addEventListener('pointermove', kay);
        el.kok.addEventListener('pointerup', (o) => kalk(o, false));
        el.kok.addEventListener('pointercancel', (o) => kalk(o, true));
        el.kok.addEventListener('click', tusla);
        el.kok.addEventListener('keydown', okTusu);
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) hepsiEve(); else bostaKur(); });
        dinleyici(document, 'keydown', (o) => { if ((o.key === 'Tab' || o.key.startsWith('Arrow')) && el.kok) el.kok.dataset.giris = 'tus'; }, true);
        if (document.fonts && document.fonts.addEventListener) dinleyici(document.fonts, 'loadingdone', ipucuKart);      // yazı tipi geç inerse kart yeniden ölçülür
        if (window.ResizeObserver) { gozcu = new ResizeObserver(() => boyutla()); gozcu.observe(el.kok); } else dinleyici(window, 'resize', boyutla);
        resimAc();
        ZEMIN.forEach((ad) => arka(el[ad], ad));
        zipDur();
        turAc(0);
        el.kok.focus({ preventScroll: true });
    }
    function destroy() {
        oturum++;
        zaman.forEach(clearTimeout); zaman.clear();
        dinle.forEach((f) => f()); dinle = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        elGizle(); parmak.clear();
        if (window.OyunOku) OyunOku.sus();
        if (kap) kap.replaceChildren();
        kap = null; el = {}; T = null; V = []; secili = null; L = null; gecis = false; alaySon = null;
    }

    // ---------------------------------------------------------------- bir tur
    function turAc(i) {
        no = i; T = turlar[i]; gecis = false; secili = null; parmak.clear(); adSil();
        el.yazi.textContent = T.soz;
        el.kok.dataset.tur = T.tur;
        el.kok.classList.remove('gecit', 'secimli');
        el.tur.setAttribute('aria-label', `${turlar.length} turdan ${i + 1}.`);
        turlar.forEach((_, k) => { el.tur.children[k].className = k < i ? 'bitti' : k === i ? 'simdi' : ''; });
        el.yer = T.yuva.map((_, y) => h('button', { type: 'button', class: 'si-yer', 'data-yer': y, 'aria-label': `${y + 1}. yer, boş` },
            h('span', { class: 'si-isik' }), h('span', { class: 'si-minder' }), h('span', { class: 'si-hayalet' }), h('span', { class: 'si-levha' }, isaret(y))));
        el.yerler.replaceChildren(...el.yer, ...T.yuva.slice(1).map(() => ok('si-ara')));
        V = T.ogeler.map((o, k) => {
            const v = { o, i: k, x: 0, y: 0, k: 1, tut: null, mesgul: false };
            v.cv = h('canvas', { 'aria-hidden': 'true' });
            v.ic = h('span', { class: 'si-ic' }, v.cv, o.metin ? h('b', { class: 'si-rakam' + (o.metin.length > 1 ? ' iki' : ''), text: o.metin }) : null);
            v.golge = h('span', { class: 'si-golge' });
            v.govde = h('span', { class: 'si-govde' }, v.ic);
            v.el = h('button', { type: 'button', class: 'si-oge', 'data-oge': k, 'aria-label': o.ad, 'aria-pressed': 'false' }, v.golge, v.govde);
            v.el.style.setProperty('--sira', k);
            return v;
        });
        el.ogeler.replaceChildren(...V.map((v) => v.el));
        L = null; boyutla();
        V.forEach((v) => v.el.classList.add('gel'));
        sonra(() => V.forEach((v) => v.el.classList.remove('gel')), 1000);
        sonra(() => { yonergeOku(); if (!ilkHamle) elGoster(); }, 700);
        bostaKur();
    }
    /** Yönergeyi okur. İlk açılışta tarayıcının ses listesi geç gelebilir: ilk öğe yerine oturana dek yeniden denenir. */
    function yonergeOku() { if (!OyunOku.soyle(T.oku) && !ilkHamle) sonra(yonergeOku, 500); }
    /** Yerin önündeki levha: sıranın yönünü yazısız anlatır (büyüyen yuvarlak, kısalan çubuk, 1-2-3). */
    function isaret(y) {
        if (T.tur === 'olay') return h('b', { text: String(y + 1) });
        const k = T.yon > 0 ? y : T.n - 1 - y, e = h('i', { class: T.tur === 'uzun' ? 'cubuk' : 'nokta' });
        e.style.setProperty('--b', (0.34 + 0.66 * k / (T.n - 1)).toFixed(3));
        return e;
    }
    /** Yazı karta sığmazsa (yedek yazı tipi, açılmış harf aralığı) küçülür: örneğe ve düğmeye yer kalır. */
    function yaziSig() {
        const s = el.yazi.style; s.fontSize = '';
        const t = parseFloat(getComputedStyle(el.yazi).fontSize);
        for (let k = 0.94; t * k >= 14 && (el.ornek.clientHeight < L.kart.h * 0.15 || el.yazi.scrollWidth > el.yazi.clientWidth + 1); k -= 0.06) s.fontSize = t * k + 'px';
    }
    /** Karttaki örnek: baştaki → sondaki. */
    function ipucuKart() {
        if (!T || !L) return;
        yaziSig();
        const b = el.ornek.clientHeight || 30, dar = (el.ornek.clientWidth - (L.dar ? 50 : L.basik || L.dik ? 66 : 94)) / 1.9, ters = T.yon < 0, kucuk = 0.5;
        let P;
        if (T.tur === 'sayi' || T.tur === 'olay') {
            P = [1, 2, 3].map((n) => { const e = h('b', { text: String(n) }); e.style.fontSize = Math.min(b, dar) * (T.tur === 'olay' ? 0.8 : 0.5 + 0.18 * n) + 'px'; return e; });
            if (ters) P.reverse();
        } else {
            const mini = (T_, i, boy, en) => { const c = h('canvas', { 'aria-hidden': 'true' }); resimCiz(c, T_, i, boy * en / 100, boy); return c; };
            if (T.tur === 'hayvan') { const U = { tur: 'hayvan', ogeler: [{ resim: 'karinca', ad: 'Karınca' }, { resim: 'zurafa', ad: 'Zürafa' }] }; P = [mini(U, 0, b * 0.4, 130), mini(U, 1, b, 60)]; }
            else { const en = (T.tur === 'boy' ? M.NESNE : M.UZUN)[T.alt].en, U = { tur: T.tur, ogeler: [T.ogeler[0], T.ogeler[0]] }; P = [mini(U, 0, b * kucuk, T.tur === 'boy' ? en : en * 1.3 / kucuk), mini(U, 0, b, T.tur === 'boy' ? en : en * 1.3)]; }
            if (ters) P.reverse();
        }
        el.ornek.style.alignItems = T.tur === 'olay' ? 'center' : '';
        el.ornek.replaceChildren(...P.flatMap((e, i) => (i ? [ok('si-okcuk'), e] : [e])));
    }

    // ---------------------------------------------------------------- yerleşim (hesabı motorda: M.yerlesim)
    function boyutla() {
        if (!kap || !el.kok || !T) return;
        const E = el.kok.clientWidth, Y = el.kok.clientHeight;
        if (!E || !Y || (L && L.E === E && L.Y === Y)) return;
        L = Object.assign(M.yerlesim(T, E, Y), { E, Y }); adSil();
        parmak.forEach((v) => { v.tut = null; v.el.classList.remove('havada'); }); parmak.clear();
        const s = el.kok.classList; s.toggle('dik', L.dik); s.toggle('yan', !L.dik); s.toggle('basik', L.basik); s.toggle('dar', L.dar);
        el.kok.style.setProperty('--E', E + 'px'); el.kok.style.setProperty('--levha', L.levha + 'px');
        zeminKoy(E, Y);
        el.kok.style.setProperty('--kart', L.kart.h + 'px'); el.kok.style.setProperty('--karten', L.kart.w + 'px'); koy(el.kart, L.kart); koy(el.sef, L.sef);
        yerleriCiz();
        V.forEach((v) => {
            const q = L.tepsi[v.i], y = L.yuvalar[v.o.sira];
            v.bw = q.bw; v.bh = q.bh; v.w = Math.max(q.w, L.enAz); v.h = Math.max(q.bh, L.enAz); v.ky = y.bh / q.bh;      // ky: yerine oturunca aldığı ölçek
            Object.assign(v.el.style, { width: v.w + 'px', height: v.h + 'px' });
            v.el.style.setProperty('--bw', q.bw + 'px'); v.el.style.setProperty('--bh', q.bh + 'px');
            ogeCiz(v); dur(v, true);
        });
        ipucuKart(); zipCiz(); alayKoy();
        if (!el.el.hidden) elGoster();
    }
    function zeminKoy(E, Y) {
        const { ust, alt } = L.yol, yb = alt - ust, k = Math.max(E / 1680, ust * 0.8 / 560, 0.42), f = Math.max(0.55, Math.min(1.35, E / 1300));
        koy(el.park, { x: 0, y: ust - 560 * k + 6, w: E, h: 560 * k }); el.park.style.backgroundSize = `${1680 * k}px ${560 * k}px`;
        koy(el.yol, { x: 0, y: ust, w: E, h: yb }); el.yol.style.backgroundSize = `auto ${yb}px`;
        koy(el.cimen, { x: 0, y: alt - 2, w: E, h: Y - alt + 2 }); const c = Math.max(1, (Y - alt) / 300); el.cimen.style.backgroundSize = `${480 * c}px ${300 * c}px`;
        koy(el.flama, { x: 0, y: L.basik ? -8 * f : 0, w: E, h: 84 * f }); el.flama.style.backgroundSize = `${420 * f}px ${84 * f}px`;
    }
    function ogeCiz(v) { if (L) v.el.style.setProperty('--gw', (resimCiz(v.cv, T, v.i, v.bw, v.bh, Math.max(1, v.ky)) * 0.94).toFixed(1) + 'px'); }
    function yerleriCiz() {
        if (!L || !el.yer) return;
        const O = [...el.yerler.querySelectorAll('.si-ara')];
        L.yuvalar.forEach((q, y) => {
            const e = el.yer[y], sag = L.yuvalar[y + 1], w = Math.max(q.w, L.enAz);
            koy(e, { x: q.x - w / 2, y: q.y - L.Hs, w, h: L.Hs + L.levha }); e.style.setProperty('--Hs', L.Hs + 'px');
            const mw = w * 0.98, mh = Math.min(mw * 0.42, L.levha * 2.2), m = e.querySelector('.si-minder'), c = parca('iz', mw * 0.42);
            m.style.width = mw + 'px'; m.style.height = mh + 'px'; if (c) { c.style.width = mw + 'px'; c.style.height = mh + 'px'; } m.classList.toggle('resimli', !!c); m.replaceChildren(...(c ? [c] : []));
            const g = e.querySelector('.si-hayalet'), i = T.ogeler.findIndex((o) => o.sira === y);
            if (T.hayalet && T.yuva[y] === null) {                    // ilk turlarda yerin gölgesi: doğru boyun biçimi
                const t = h('canvas', { 'aria-hidden': 'true' }); resimCiz(t, T, i, q.bw, q.bh); const x = t.getContext('2d');
                x.globalCompositeOperation = 'source-in'; x.fillStyle = '#5B3A9E'; x.fillRect(0, 0, t.width, t.height); g.replaceChildren(t);
            } else g.replaceChildren();
            if (sag && O[y]) { const a = L.levha * 0.62; koy(O[y], { x: (q.x + sag.x) / 2 - a / 2, y: q.y + L.levha * 0.5 - a / 2, w: a, h: a }); O[y].style.opacity = (sag.x - sag.w / 2) - (q.x + q.w / 2) > a * 0.5 || L.levha > 26 ? '' : '0'; }
        });
    }

    /** Öğenin taban ortasını (x, y)'ye koyar (kap pikseli). k: tepsi boyuna göre ölçek. */
    function tasi(v, x, y, k) {
        v.x = x; v.y = y; v.k = k;
        v.el.style.transform = `translate(${(x - v.w / 2).toFixed(1)}px, ${(y - v.h).toFixed(1)}px)`;
        v.govde.style.transform = `scale(${k.toFixed(4)})`; v.golge.style.scale = k.toFixed(4);
    }
    /** Öğe durması gereken yere: oturduysa yerine, değilse tepsiye. */
    function dur(v, hemen) {
        v.el.classList.toggle('aninda', !!hemen); v.el.classList.remove('havada', 'olmaz');
        if (v.o.yer !== null) { const q = L.yuvalar[v.o.yer]; v.el.classList.add('oturdu'); v.el.tabIndex = -1; tasi(v, q.x, q.y, v.ky); el.yer[v.o.yer].classList.add('dolu'); el.yer[v.o.yer].disabled = true; } else { const q = L.tepsi[v.i]; tasi(v, q.x, q.y - (v === secili ? 6 : 0), v === secili ? 1.06 : 1); }
        if (hemen) { void v.el.offsetWidth; v.el.classList.remove('aninda'); }
    }
    function hepsiEve() { parmak.forEach((v) => { v.tut = null; dur(v); }); parmak.clear(); yakinSil(); elGizle(); }

    // ---------------------------------------------------------------- giriş: parmak, fare, klavye
    const vOf = (e) => { const b = e.closest && e.closest('.si-oge'); return b ? V.find((v) => v.el === b) : null; };
    const nokta = (o) => { const r = el.kok.getBoundingClientRect(); return [o.clientX - r.left, o.clientY - r.top]; };
    /** Tableti tutan başparmak: öğenin üstünde durur, en çok biraz kayar. Taşımıyordur; ötekiler oynarken kalkması da dokunuş ya da bırakış sayılmaz. */
    const durgun = (t) => performance.now() - t.an > CIFT && t.uzak < KAYMA;
    const tasiyan = () => [...parmak.values()].some((v) => v.tut && !durgun(v.tut));
    function bas(o) {
        if (o.button) return;
        el.kok.dataset.giris = 'parmak';
        if (alaySon) { alaySon(); return; }
        if (gecis || !T || !L) return;
        const v = vOf(o.target), [x, y] = nokta(o);
        parmak.forEach((q) => { if (q.tut) q.tut.arada = true; });
        if (v) {
            o.preventDefault();
            if (v.tut && durgun(v.tut)) { parmak.forEach((q, n) => { if (q === v) parmak.delete(n); }); v.tut = null; }      // başparmağın durduğu öğeyi öteki parmak alır
            if (v.o.yer !== null || v.tut || v.mesgul || parmak.has(o.pointerId)) return;
            hamle();
            v.tut = { x0: x, y0: y, dx: v.x - x, dy: v.y - y - (o.pointerType === 'touch' ? 14 : 0), uzak: 0, an: performance.now(), arada: false };
            parmak.set(o.pointerId, v);
            try { v.el.setPointerCapture(o.pointerId); } catch (e) { /* yakalama yoksa kap olayları yeter */ }
            v.el.classList.add('havada'); tasi(v, v.x, v.y, 1.06);
            ses('tap');
            return;
        }
        if (o.target.closest('.si-sef')) { hamle(); ses('pop'); zipOyna('sevin'); return; }
        const b = M.hedefBul(T, L, x, y, secili ? PAY : 0);
        if (b < 0) return;
        o.preventDefault(); hamle();
        if (secili) dene(secili, b); else { ses('tap'); el.ogeler.classList.remove('bak'); void el.ogeler.offsetWidth; el.ogeler.classList.add('bak'); }      // önce yere dokunan çocuğa öğeler zıplar
    }
    function kay(o) {
        const v = parmak.get(o.pointerId); if (!v || !v.tut) return;
        const [x, y] = nokta(o), t = v.tut; t.uzak = Math.max(t.uzak, Math.hypot(x - t.x0, y - t.y0));
        if (t.uzak < KIPIR) return;
        if (secili !== v && !t.arada && t.uzak >= KAYMA) secimSil();      // başka öğeyi taşımaya başlayan çocuk seçimden vazgeçmiştir; kayan başparmak ya da öteki elin seçtiği değil
        tasi(v, Math.max(8, Math.min(L.E - 8, x + t.dx)), Math.max(v.bh * 0.5, Math.min(L.Y - 2, y + t.dy)), 1.06);
        const b = hedef(v); if (v.yakin !== b) { v.yakin = b; yakinSil(); if (b >= 0) el.yer[b].classList.add('yakin'); }
    }
    /** Öğenin hangi yerin üstünde olduğu: tabanı yolun altında kalsa da gövdesi yere değiyorsa sayılır. */
    function hedef(v) { const b = M.hedefBul(T, L, v.x, v.y, PAY); return b >= 0 ? b : M.hedefBul(T, L, v.x, v.y - v.bh * 0.5, PAY * 0.5); }
    function kalk(o, iptal) {
        const v = parmak.get(o.pointerId); if (!v) return;
        parmak.delete(o.pointerId);
        const t = v.tut; v.tut = null; v.yakin = -1; yakinSil();
        if (!t || gecis) return;
        if (iptal || (t.arada && durgun(t))) { dur(v); return; }
        if (t.uzak < DOKUN) { v.el.classList.remove('havada'); dokun(v, false); return; }
        const b = hedef(v);
        if (b >= 0) { dene(v, b); return; }
        if (secili === v) secimSil(); dur(v); ses('whoosh'); bostaKur();
    }
    const yakinSil = () => (el.yer || []).forEach((e) => e.classList.remove('yakin'));
    /** Klavye ve ekran okuyucu tıklaması (detail 0); parmağınki pointerdown/up ile işlendi. */
    function tusla(o) {
        if (o.detail || !T) return;
        if (alaySon) { alaySon(); return; }
        if (gecis) return;
        const v = vOf(o.target), b = o.target.closest('.si-yer');
        if (v && v.o.yer === null && !v.mesgul) { hamle(); ses('tap'); dokun(v, true); } else if (b && secili) { hamle(); dene(secili, +b.dataset.yer, true); } else if (b) odakOge();
    }
    function okTusu(o) {
        if (o.key === 'Escape' || !o.key.startsWith('Arrow') || !T || gecis) return;
        const yer = o.target.closest('.si-yer') || o.key === 'ArrowUp', K = (yer && secili) || o.target.closest('.si-yer') ? el.yer.filter((e) => !e.disabled) : V.filter((v) => v.o.yer === null).map((v) => v.el);
        if (!K.length) return;
        o.preventDefault();
        if (o.key === 'ArrowDown') { odakOge(); return; }
        const i = K.indexOf(o.target); K[i < 0 ? 0 : (i + (o.key === 'ArrowLeft' ? K.length - 1 : o.key === 'ArrowRight' ? 1 : 0)) % K.length].focus();
    }
    const odakOge = () => { const v = V.find((q) => q.o.yer === null); (v ? v.el : el.kok).focus({ preventScroll: true }); };
    function secimSil() {
        if (!secili) return;
        const v = secili; secili = null; v.el.classList.remove('secili'); v.el.setAttribute('aria-pressed', 'false'); el.kok.classList.remove('secimli');
        if (v.o.yer === null && !v.tut) dur(v);
        el.yer.forEach((e) => e.classList.remove('sonuk')); ipucuCiz();
    }
    function dokun(v, tus) {
        const simdi = performance.now(), hizli = simdi - (v.dokunma || -CIFT) < CIFT; v.dokunma = simdi;
        if (secili === v) { if (!hizli) secimSil(); dur(v); return; }
        secimSil(); secili = v; v.el.classList.add('secili'); v.el.setAttribute('aria-pressed', 'true'); el.kok.classList.add('secimli'); dur(v);
        el.yer.forEach((e, y) => e.classList.toggle('sonuk', !!v.o.deneme[y]));                  // bu öğenin denendiği yanlış yer söner
        el.canli.textContent = v.o.ad + ' seçildi.';
        ipucuCiz();
        if (tus) { const b = el.yer.find((e) => !e.disabled); if (b) b.focus(); }
    }

    // ---------------------------------------------------------------- oturdu / olmadı
    function dene(v, y, tus) {
        const s = M.dene(T, v.i, y); bostaKur();
        if (s.s === 'dolu') { dur(v); return; }
        if (s.s === 'oturdu') oturdu(v, y, s, tus); else olmadi(v, y, s, tus);
    }
    function oturdu(v, y, s, tus) {
        secimSil(); elGizle(); ilkHamle = true;
        v.mesgul = true; v.el.classList.remove('havada', 'secili'); v.el.classList.add('iniyor'); dur(v);
        el.yer[y].setAttribute('aria-label', `${y + 1}. yer: ${v.o.ad}`);
        if (tus) odakOge();
        if (s.bitti) gecis = true;                                    // bundan sonraki dokunuş sayılmaz
        cb.onCorrect();
        if (s.bitti && no === turlar.length - 1) yildizYaz();
        el.canli.textContent = v.o.ad + ' yerine geçti.';
        if (T.tur !== 'olay' || !s.bitti) OyunOku.soyle(v.o.ad + '!');
        ipucuCiz();
        sonra(() => {
            ses('pop'); v.mesgul = false; v.el.classList.remove('iniyor'); v.el.classList.add('taze'); el.yer[y].querySelector('.si-hayalet').replaceChildren();
            sonra(() => v.el.classList.remove('taze'), 420);
            adYaz(v.o.ad, L.yuvalar[y]);
            parilti(L.yuvalar[y].x, L.yuvalar[y].y - L.yuvalar[y].bh * 0.4, 7);
            if (s.bitti) sonra(turBitti, 480); else zipOyna('goster');
        }, sakin() ? 20 : 200);
    }
    function parilti(x, y, n) { try { const r = el.kok.getBoundingClientRect(); Particles.sparkle(r.left + x, r.top + y, n); } catch (e) { /* parçacık yok */ } }
    /** Yanlış yer: öğe oraya konur, komşularının yanında yanlış durduğu görünür, sallanıp geri döner. */
    function olmadi(v, y, s, tus) {
        if (s.yeni) cb.onWrong(); else ses('whoosh');
        secimSil(); v.mesgul = true; v.el.classList.remove('havada');
        const q = L.yuvalar[y], k = T.tur === 'hayvan' ? q.bh / v.bh : v.ky, y2 = v.bw * k / 2 + 4; tasi(v, Math.max(y2, Math.min(q.x, L.E - y2)), q.y, k);      // büyük öğe kenardaki küçük yerde ekrandan taşmaz
        v.el.classList.add('olmaz'); el.yer[y].classList.add('hayir');
        el.canli.textContent = T.tur === 'olay' ? 'Burası onun sırası değil.' : s.yon === 'buyuk' ? 'Buraya büyük geldi.' : 'Buraya küçük geldi.';
        zipOyna('dusun');
        sonra(() => { v.mesgul = false; el.yer[y].classList.remove('hayir'); dur(v); ipucuCiz(); if (tus) v.el.focus(); if (M.yardim(T, v.i) >= 0 && !tasiyan()) sonra(() => { if (!tasiyan() && !secili && !gecis) elGoster(v); }, 700); }, sakin() ? 350 : 720);
    }
    /** Takılan öğe ile doğru yeri birlikte parlar. Kural: M.yardim. */
    function ipucuCiz() {
        if (!T || !el.yer) return;
        el.yer.forEach((e) => e.classList.remove('parla'));
        V.forEach((v) => { const y = M.yardim(T, v.i); v.el.classList.toggle('yardimli', y >= 0); if (y >= 0) el.yer[y].classList.add('parla'); });
    }
    function adYaz(ad, q) {
        adSil();
        const e = el.ad; e.textContent = ad; void e.offsetWidth;
        const w = e.offsetWidth / 2 + 8, t = e.offsetHeight / 2 + 4;
        e.style.left = Math.max(w, Math.min(L.E - w, q.x)) + 'px'; e.style.top = Math.max(L.dik ? L.kart.y + L.kart.h + t : t, q.y - q.bh - t * 0.4) + 'px';      // dik ve kısa ekranda yönergeyi örtmez
        e.classList.add('acik'); adT = sonra(adSil, 1250);
    }
    /** Ad kutusunu zamanlayıcı kapatır: "hareketi azalt" açıkken CSS canlandırması yoktur, kutu ekranda kalırdı. */
    function adSil() { vazgec(adT); if (el.ad) el.ad.classList.remove('acik'); }
    function yildizYaz() {
        if (yazildi) return; yazildi = true;
        sonYil = M.sonuc(turlar).yildiz;
        try { Progress.setLevelStars(id, seviye, sonYil); App.updateStarCounter(); } catch (e) { console.warn('Yıldız şimdi yazılamadı, bölüm sonunda yeniden denenecek', e); }
    }

    // ---------------------------------------------------------------- tur bitti: sırayla zıplar, yürür gider
    const sirali = (T_) => T_.yuva.map((i) => T_.ogeler[i]);
    function turBitti() {
        el.tur.children[no].className = 'bitti'; adSil(); ses('star'); zipOyna('sevin');
        const D = sirali(T).map((o) => V.find((v) => v.o === o)), adim = T.tur === 'olay' ? 620 : 210, s = sakin();
        if (T.hikaye) OyunOku.soyle(T.hikaye);
        D.forEach((v, i) => sonra(() => { v.el.classList.add('hop'); parilti(v.x, v.y - v.bh * v.ky * 0.6, 5); if (i) ses('tap'); }, s ? 0 : i * adim));
        const bekle = s ? (T.hikaye ? 2600 : 900) : D.length * adim + (T.hikaye ? (OyunOku.var() ? 1500 : 700) : 420);
        sonra(() => {
            if (no === turlar.length - 1) { buyukGecit(); return; }
            el.kok.classList.add('gecit'); ses('whoosh');
            if (!s) D.forEach((v, i) => { v.el.style.setProperty('--gec', (D.length - 1 - i) * 90 + 'ms'); v.el.classList.remove('hop'); v.el.classList.add('yuru'); });
            zipOyna('yuru');
            sonra(() => turAc(no + 1), s ? 120 : 1450);
        }, bekle);
    }
    /** Bölüm sonu: bütün alay, önde Zıp, yoldan geçer. Dokunan beklemeden geçer. */
    function buyukGecit() {
        const son = () => { if (!alaySon) return; alaySon = null; vazgec(t); cb.onComplete(sonYil); };
        el.kok.classList.add('gecit', 'buyuk'); V.forEach((v) => { v.el.style.visibility = 'hidden'; }); el.sef.style.visibility = 'hidden';
        el.alay = h('div', { class: 'si-alay', 'aria-hidden': 'true' });
        el.kok.insertBefore(el.alay, el.ad);
        for (let i = 0; i < 26; i++) { const k = h('i', { class: 'si-konfeti' }); k.style.cssText = `left:${Math.random() * 100}%;background:${['#FFD21F', '#8B63D6', '#FF7DB2', '#5CC9B4', '#FFFFFF'][i % 5]};animation-delay:${Math.random() * 2400}ms;animation-duration:${2200 + Math.random() * 1800}ms`; el.kok.insertBefore(k, el.ad); }
        const sure = alayKoy(), s = sakin(); let t = 0;
        el.canli.textContent = 'Geçit töreni başladı.';
        ses('star');
        if (!s) for (let i = 1; i < 9; i++) sonra(() => { if (alaySon) ses(i % 4 ? 'tap' : 'pop'); }, i * 460);
        t = sonra(son, s ? 2200 : sure);
        sonra(() => { alaySon = son; }, s ? 600 : 1500);
        if (s) return;
        const adim = (n) => { if (!el.alayZip) return; zipKare(el.alayZip, n % 2 ? 'zip_yuru_1' : 'zip_yuru_0', el.alayBoy * 1.5); sonra(() => adim(n + 1), 230); }; adim(1);
    }
    /** Geçit sırasını kurar ya da ekran dönünce yeniden boylar → süresi (ms). */
    function alayKoy() {
        if (!el.alay || !L) return 0;
        const yak = Math.max(1, Math.min(1.75, L.Y * 0.76 / L.yol.alt)), boy = yak * Math.max(58, Math.min(L.Hs * 0.8, L.E < 620 ? 92 : 150)), O = turlar.flatMap((q) => sirali(q).map((o, y) => [q, q.ogeler.indexOf(o), y]).reverse());      // alay sağa yürür, ilk çizilen en sağdadır: her tur ters eklenir ki soldan sağa çocuğun dizdiği sıra okunsun
        el.arka.style.transform = `scale(${yak.toFixed(3)})`;          // boşalan çimen kadraja girmesin: geçide yaklaşılır
        el.alayBoy = boy; el.alayZip = h('span', { class: 'si-al-zip' }); zipKare(el.alayZip, 'zip_yuru_0', boy * 1.5);
        el.alay.replaceChildren(el.alayZip, ...O.map(([q, i, y], n) => {
            const k = M.kutu(q, q.ogeler[i], true), s = boy / 100, c = h('canvas', { 'aria-hidden': 'true' }), o = q.ogeler[i]; resimCiz(c, q, i, k.w * s, k.h * s);
            const e = h('span', { class: 'si-al' + (y ? '' : ' bas') }, c, o.metin ? h('b', { class: 'si-rakam' + (o.metin.length > 1 ? ' iki' : ''), text: o.metin }) : null);
            e.style.cssText = `width:${k.w * s}px;height:${k.h * s}px;--bh:${k.h * s}px;animation-delay:${-(n % 4) * 130}ms`; return e;
        }));
        el.alay.style.top = (L.yuvalar[0].y + L.levha * 0.6) * yak + 'px';
        const w = el.alay.offsetWidth, sure = Math.max(4200, Math.min(7400, (w + L.E) / (L.E < 620 ? 260 : 480) * 1000));
        el.alay.style.setProperty('--w', w + 'px'); if (!el.alay.style.animationDuration) el.alay.style.animationDuration = sure + 'ms';
        return sure;
    }

    // ---------------------------------------------------------------- bando şefi Zıp
    /** Bütün duruşlar aynı ölçekte, ayaklar aynı yerde: boy, ayakta duruşun boyudur. */
    function zipKare(e, ad, boy) {
        if (!e) return; const d = hazirOlcu('zip_dur_0'); if (!d) { e.replaceChildren(); return; }
        if (!G.var(ad)) ad = 'zip_dur_0';
        const q = G.olcu(ad), k = boy / d.h, c = parca(ad, q.h * k); if (!c) return;
        Object.assign(c.style, { position: 'absolute', left: '50%', marginLeft: (q.x - d.x - d.w / 2) * k + 'px', bottom: (d.y + d.h - q.y - q.h) * k + 'px' }); e.replaceChildren(c);
        e.style.setProperty('--zw', d.w * k + 'px');
    }
    function zipCiz() { if (!L || !el.sef) return; const d = hazirOlcu('zip_dur_0'); el.sef.classList.toggle('bos', !d); if (d) zipKare(el.sef, zipHal, Math.min(L.sef.h * 0.94, L.sef.w * 1.02 * d.h / d.w)); }
    const zipAyarla = (ad) => { if (zipHal !== ad) { zipHal = ad; zipCiz(); } };
    function zipDur() { zipAyarla('zip_dur_0'); vazgec(zipT); zipT = sonra(() => { zipAyarla('zip_dur_1'); zipT = sonra(zipDur, 480); }, 2400 + Math.random() * 1600); }
    function zipOyna(ne) {
        vazgec(zipT);
        if (ne === 'sevin' || ne === 'yuru') { const A = ne === 'sevin' ? ['zip_sevinc_0', 'zip_sevinc_1'] : ['zip_yuru_0', 'zip_yuru_1']; let i = 0; const kare = () => { zipAyarla(A[sakin() ? 0 : i % 2]); zipT = ++i < 6 ? sonra(kare, 230) : sonra(zipDur, 200); }; kare(); return; }
        zipAyarla(ne === 'dusun' ? 'zip_dusun' : 'zip_goster'); zipT = sonra(zipDur, 1100);
    }

    // ---------------------------------------------------------------- gösteren el: ne yapılacağını yazısız anlatır
    const BOSTA = () => (seviye === 6 ? 6500 : 9000);                 // karışık bölümde yön değişir: el daha erken gelir
    function bostaKur() { vazgec(bostaT); bostaT = sonra(() => { if (!gecis && !document.hidden && !tasiyan() && T && !M.bitti(T)) elGoster(); bostaKur(); }, BOSTA()); }
    function hamle() { elGizle(); bostaKur(); }
    function elGizle() { elAnim.forEach((a) => { try { a.cancel(); } catch (e) { /* bitti */ } }); elAnim = []; if (el.el) el.el.hidden = true; if (el.yer) el.yer.forEach((e) => e.classList.remove('goster')); }
    function elGoster(takilan) {
        elGizle();
        if (gecis || !T || !L || !el.el) return;
        const bos = V.filter((q) => q.o.yer === null && !q.tut && !q.mesgul), v = takilan || secili || bos.find((q) => M.yardim(T, q.i) >= 0) || bos.sort((a, b) => a.o.sira - b.o.sira)[0]; if (!v || v.o.yer !== null) return;
        const q = L.yuvalar[v.o.sira], w = Math.max(48, Math.min(84, L.Hs * 0.42)), r = parca('el', w), p = r && G.olcu('el'), k = p ? w / p.h : 1;
        if (r) { r.style.position = 'absolute'; r.style.left = p.x * k + 'px'; r.style.top = p.y * k + 'px'; }
        const im = h('span', { class: 'si-el-ic' }, r || h('span', { class: 'si-el-duz' }));
        const c = h('canvas', { 'aria-hidden': 'true' }); resimCiz(c, T, v.i, v.bw, v.bh); Object.assign(c.style, { position: 'absolute', left: -v.bw / 2 + 'px', top: -v.bh * 0.55 + 'px', transformOrigin: '50% 55%' });
        const yuk = h('span', { class: 'si-el-yuk' }, c); if (v.o.metin) { const b = h('b', { class: 'si-rakam' + (v.o.metin.length > 1 ? ' iki' : ''), text: v.o.metin }), g = h('span', { class: 'si-el-kutu' }, b); g.style.cssText = `left:${-v.bw / 2}px;top:${-v.bh * 0.55}px;width:${v.bw}px;height:${v.bh}px;--bh:${v.bh}px`; yuk.append(g); }
        el.el.replaceChildren(yuk, im); el.el.hidden = false; el.yer[v.o.sira].classList.add('goster');
        const A = `translate(${v.x}px, ${v.y - v.bh * 0.45}px)`, Z = `translate(${q.x}px, ${q.y - v.bh * v.ky * 0.45}px)`;
        el.el.style.transform = A;
        if (sakin()) return;
        const ayar = { duration: 2600, iterations: 3, easing: 'ease-in-out' };
        elAnim.push(el.el.animate([{ transform: A, opacity: 0 }, { transform: A, opacity: 1, offset: 0.12 }, { transform: A, opacity: 1, offset: 0.26 }, { transform: Z, opacity: 1, offset: 0.7 }, { transform: Z, opacity: 1, offset: 0.88 }, { transform: Z, opacity: 0 }], ayar));
        elAnim.push(yuk.animate([{ transform: 'scale(1)' }, { transform: 'scale(1)', offset: 0.26 }, { transform: `scale(${v.ky})`, offset: 0.7 }, { transform: `scale(${v.ky})` }], ayar));
        elAnim.push(im.animate([{ transform: 'translate(10px,16px)' }, { transform: 'translate(10px,16px)', offset: 0.12 }, { transform: 'scale(.9)', offset: 0.22 }, { transform: 'scale(.9)', offset: 0.74 }, { transform: 'translate(8px,12px)', offset: 0.86 }, { transform: 'translate(8px,12px)' }], ayar));
        const a = elAnim[0]; a.onfinish = () => { if (elAnim[0] === a) elGizle(); };
    }

    /** Yalnız denemeler okur (tests/siralama.spec.js): eldeki tur ve öğelerle yerlerin sayfadaki yeri. Oyunu değiştirmez. */
    function durum() {
        if (!T || !L) return null;
        const r = el.kok.getBoundingClientRect();
        return {
            seviye, no, tur: T.tur, yon: T.yon, alt: T.alt, n: T.n, gecis, alay: !!el.alay, secili: secili ? secili.i : null, bos: M.bosYer(T), el: !el.el.hidden, resim: resimVar(SAYFA[seviye][0]),
            ogeler: V.map((v) => ({ i: v.i, ad: v.o.ad, sira: v.o.sira, deger: v.o.deger, yer: v.o.yer, yanlis: v.o.yanlis, yardim: M.yardim(T, v.i), evde: !v.tut && !v.mesgul, x: r.left + v.x, y: r.top + v.y - Math.min(v.bh * v.k * 0.5, v.h * 0.5), w: v.w, h: v.h, bh: v.bh })),
            yerler: L.yuvalar.map((q, y) => ({ y, dolu: T.yuva[y], x: r.left + q.x, cy: r.top + q.y - Math.min(L.Hs * 0.45, 60), taban: r.top + q.y, w: q.w })),
        };
    }

    return { id, levels, init, destroy, durum };
})();
