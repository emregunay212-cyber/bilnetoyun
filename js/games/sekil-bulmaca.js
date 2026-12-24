/* ============================================
   OYUN: Şekil Bulmaca — tahta oyuncakçı
   --------------------------------------------
   Oyuncakçı Top'un tezgâhında oyuk tahtaya doğru tahta parça oturtulur; tahta tamamlanınca parçalar canlanır.
   Bölümler: 1 temel şekiller · 2 daha çok şekil · 3 oyuncak yap · 4 büyük, orta, küçük · 5 döndür · 6 parçaları birleştir (her biri 3 tahta).
   Kural, şekiller, tahtalar, yıldız: sekil-bulmaca-motor.js (DOM'suz) · görünüş: css/sekil-bulmaca.css · resimler: js/gorsel/sekil-bulmaca.js
   Üç giriş yolu: sürükle (her parmak kendi parçasını taşır), dokun-dokun (parça, sonra oyuk), klavye (Tab + Enter).
   Süre ve kaybetme yok. Yanlışta parça sallanıp yerine döner; aynı parçada ikinci yanlış denemeden sonra (aynısı da olsa) doğru yer parlar, yönü tersse el döndürmeyi gösterir.
   Yıldız son parça oturduğu ANDA yazılır; canlanma gösterisi bitince motorun kendi akışı (onComplete) sıradaki bölümü açar.
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if ((!window.SekilMotor || !window.OyunGorsel || !window.OyunOku) && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'sekil-bulmaca');
        location.replace(location.pathname + '?oyun=sekil-bulmaca');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global SekilMotor, OyunGorsel, OyunOku */

const SekilBulmaca = (() => {
    const id = 'sekil-bulmaca', M = SekilMotor;
    const levels = Array.from({ length: 6 }, () => ({}));
    const KENAR = M.KENAR, TW = M.W + 2 * KENAR, TH = M.H + 2 * KENAR;     // tahta resmi: 120 × 100 oyun yüzü + 4 birim çerçeve
    const KIPIR = 8;                                                  // px: bundan az kayan parmak dokunuştur
    const CIFT = 350;                                                 // ms: hızlı çift dokunuşun ikincisi seçimi geri almaz
    const BOSTA = 9000;                                               // ms: dokunmayan çocuğa el yeniden gösterir
    const GOSTERI = { ev: 2600, tekne: 2600, kedi: 2600, roket: 2900, yok: 1700, balik: 2600, robot: 2600 };

    let kap = null, cb = null, G = null, el = {}, gozcu = null, dinle = [], zaman = new Set(), oturum = 0;
    let seviye = 1, tahtalar = [], T = null, no = 0, V = [], secili = null, yer = null, gecis = false, yazildi = false, ilkHamle = false, okunacak = false, bostaT = 0, elAnim = [], sonYil = 0, adT = 0;
    const parmak = new Map();                                         // pointerId → taşıdığı parça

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
    const yolD = (P) => 'M' + P.map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z';
    function svg(P, sinif, w, ht) {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), y = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        s.setAttribute('viewBox', `0 0 ${w} ${ht}`); s.setAttribute('class', sinif); s.setAttribute('aria-hidden', 'true'); y.setAttribute('d', yolD(P)); s.append(y); return s;
    }

    // ---------------------------------------------------------------- resimler (inmezse her şey düz şekille çizilir, oyun aynen oynanır)
    const ILK = ['tahta', 'tepsi', 'parca'], SONRA = ['top', 'ek'];
    function resimAc() {
        if (G || !window.OyunGorsel || !(window.OYUN_GORSEL || {})[id]) return;
        try { G = OyunGorsel.ac(id, { once: [] }); } catch (e) { G = null; return; }
        const iste = (L) => Promise.all(L.map((ad) => G.yukle(ad).then(() => resimGeldi(ad), () => { /* inmedi: düz çizim kalır */ })));
        iste(ILK).then(() => iste(SONRA));                          // önce tahta ile parçalar, sonra Top ve süsler
    }
    const resimVar = (ad) => !!(G && G.resim(ad));
    const arka = (e, ad) => { if (e && resimVar(ad)) { e.style.setProperty('--resim', `url("${OyunGorsel.yol(id, ad)}")`); e.classList.add('resimli'); } };
    function resimGeldi(ad) {
        if (!kap || !el.kok) return;
        if (ad === 'tahta') arka(el.tahta, 'tahta');
        if (ad === 'tepsi') arka(el.tepsi, 'tepsi');
        if (ad === 'parca') { V.forEach(parcaCiz); }
        if (ad === 'top') topCiz();
        if (ad === 'ek') elCiz();
    }
    function odaSec(dik) {
        const ad = dik ? 'dukkan_dik' : 'dukkan_yatay';
        if (!G || el.odaAd === ad) return;
        el.odaAd = ad;
        G.yukle(ad).then(() => { if (kap && el.odaAd === ad) arka(el.oda, ad); }, () => { if (el.odaAd === ad) el.odaAd = ''; });
    }
    /** Resim sayfasındaki parçayı kendi tuvaline çizer; w: css pikseli. Sayfa inmediyse null. */
    function oge(ad, w, sinif, sayfa) {
        if (!resimVar(sayfa || 'ek') || !G.var(ad)) return null;
        const q = G.olcu(ad), k = w / q.w, o = Math.min(2, window.devicePixelRatio || 1), c = h('canvas', { class: sinif || '', 'aria-hidden': 'true' });
        c.width = Math.max(1, Math.round(w * o)); c.height = Math.max(1, Math.round(q.h * k * o));
        c.style.width = w + 'px'; c.style.height = q.h * k + 'px'; c.style.marginLeft = q.x * k + 'px'; c.style.marginTop = q.y * k + 'px';
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        G.ciz(x, ad, -q.x * k * o, -q.y * k * o, k * o);
        return c;
    }

    // ---------------------------------------------------------------- boyalı tahta parça: beyaz çekim × renk; kenarı boyasız kalır (eskimiş tahta oyuncak)
    function yolCiz(x, P, k, ox, oy) { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(ox + p[0] * k, oy + p[1] * k) : x.moveTo(ox + p[0] * k, oy + p[1] * k))); x.closePath(); }
    const tuval = (b) => { const c = document.createElement('canvas'); c.width = c.height = b; return c; };
    function parcaTuvali(p, u, tuvalOge) {
        const o = Math.min(2, window.devicePixelRatio || 1), k = p.boy * u * o, R = Math.ceil(M.SEKIL[p.sekil].R * k + 3 * o), b = 2 * R, P = M.cevre(p.sekil), kenar = Math.max(1.6 * o, Math.min(1.5 * u * o, k * 0.05));
        const renk = tuval(b), y = renk.getContext('2d'), c = tuvalOge || document.createElement('canvas'), x = c.getContext('2d');
        c.width = c.height = b; c.style.width = c.style.height = b / o + 'px'; c.style.margin = -b / o / 2 + 'px'; c.setAttribute('aria-hidden', 'true');
        yolCiz(y, P, k, R, R); y.fillStyle = p.renk; y.fill();
        y.globalCompositeOperation = 'destination-out'; y.lineWidth = 2 * kenar; y.lineJoin = 'round'; y.stroke();
        y.globalCompositeOperation = 'source-atop'; y.strokeStyle = 'rgba(40,16,0,.16)'; y.lineWidth = 2 * kenar + 2.4 * o; y.stroke();      // boyanın kenarı hafif koyulaşır
        y.globalCompositeOperation = 'destination-over'; y.fillStyle = '#EBC58E'; y.fillRect(0, 0, b, b);
        x.imageSmoothingQuality = 'high';
        if (resimVar('parca')) {
            const s = tuval(b), z = s.getContext('2d'); z.imageSmoothingQuality = 'high';
            G.ciz(z, 's_' + p.sekil, R, R, k / 90);
            x.drawImage(s, 0, 0); x.globalCompositeOperation = 'multiply'; x.drawImage(renk, 0, 0);
            x.globalCompositeOperation = 'destination-in'; x.drawImage(s, 0, 0);
            x.globalCompositeOperation = 'source-over';
        } else {
            yolCiz(x, P, k, R, R); x.save(); x.clip(); x.drawImage(renk, 0, 0);
            const g = x.createRadialGradient(R, R, k * 0.1, R, R, R); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(60,30,10,.14)'); x.fillStyle = g; x.fillRect(0, 0, b, b); x.restore();
        }
        return c;
    }
    /** Oyuklar: koyu, nötr ahşap; üstte iç gölge, altta ışık alan dudak. Rengi parçayı ele vermez. */
    function oyukCiz() {
        const c = el.yuz, o = Math.min(2, window.devicePixelRatio || 1), k = Math.min(yer.u * o, 1150 / TW), x = c.getContext('2d');      // çok geniş ekranda da çizim kısa sürsün
        c.width = Math.round(TW * k); c.height = Math.round(TH * k);
        const w = c.width, y_ = c.height, maske = document.createElement('canvas'), m = maske.getContext('2d'); maske.width = w; maske.height = y_;
        m.lineJoin = 'round'; m.lineWidth = 1.5 * k; m.fillStyle = m.strokeStyle = '#000';
        T.oyuklar.forEach((q) => { yolCiz(m, M.cevir(M.cevre(q.sekil), q.boy, q.don, q.x + KENAR, q.y + KENAR), k, 0, 0); m.fill(); m.stroke(); });
        const boya = (renk) => { const t = document.createElement('canvas'), z = t.getContext('2d'); t.width = w; t.height = y_; z.drawImage(maske, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = renk; z.fillRect(0, 0, w, y_); return [t, z]; };
        x.drawImage(boya('rgba(255,250,235,.85)')[0], 0, 0.55 * k); x.drawImage(boya('rgba(94,58,28,.45)')[0], 0, -0.3 * k);
        const [ic, z] = boya('#8A6240'); z.globalCompositeOperation = 'source-atop';
        const ters = document.createElement('canvas'), t = ters.getContext('2d'); ters.width = w; ters.height = y_; t.fillStyle = '#000'; t.fillRect(0, 0, w, y_); t.globalCompositeOperation = 'destination-out'; t.drawImage(maske, 0, 0);
        z.shadowColor = 'rgba(38,18,4,.8)'; z.shadowBlur = 2.6 * k; z.shadowOffsetY = 1.7 * k; z.drawImage(ters, 0, 0);
        z.shadowColor = 'rgba(38,18,4,.55)'; z.shadowBlur = 0.8 * k; z.shadowOffsetY = 0.5 * k; z.drawImage(ters, 0, 0);
        x.drawImage(ic, 0, 0);
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, sv, geriler) {
        destroy();
        kap = alan; cb = geriler; seviye = Math.max(1, Math.min(6, sv | 0 || 1)); no = 0; yazildi = false; ilkHamle = false; sonYil = 0;
        tahtalar = M.bolum(seviye);
        GameEngine.setTotal(tahtalar.reduce((s, t) => s + t.parcalar.length, 0));
        el = {};
        el.oda = h('div', { class: 'sb-oda', 'aria-hidden': 'true' });
        el.yazi = h('p', { class: 'sb-yazi' });
        el.tur = h('span', { class: 'sb-tur', role: 'img' }, tahtalar.map(() => h('i')));
        el.oku = OyunOku.dugme(() => T && T.soz, 'sb-oku');
        el.balon = h('div', { class: 'sb-balon' }, h('div', { class: 'sb-balon-ic' }, el.yazi, el.tur), el.oku);
        el.top = h('div', { class: 'sb-top', 'aria-hidden': 'true' });
        el.tahta = h('div', { class: 'sb-tahta' }); el.tepsi = h('div', { class: 'sb-tepsi', 'aria-hidden': 'true' });
        el.parcalar = h('div', { class: 'sb-parcalar' });
        el.el = h('div', { class: 'sb-el', 'aria-hidden': 'true', hidden: '' });
        el.ad = h('div', { class: 'sb-ad', 'aria-hidden': 'true' });
        el.canli = h('p', { class: 'sb-gizli', role: 'status', 'aria-live': 'polite' });
        el.kok = h('div', { class: 'sb-kap', tabindex: '-1' }, el.oda, el.tepsi, el.balon, el.top, el.tahta, el.parcalar, el.ad, el.el, el.canli);
        kap.replaceChildren(el.kok);
        el.kok.addEventListener('contextmenu', (o) => o.preventDefault());
        el.kok.addEventListener('pointerdown', bas);
        el.kok.addEventListener('pointermove', kay);
        el.kok.addEventListener('pointerup', (o) => kalk(o, false));
        el.kok.addEventListener('pointercancel', (o) => kalk(o, true));
        el.kok.addEventListener('click', tusla);
        dinleyici(document, 'visibilitychange', () => { if (document.hidden) hepsiEve(); else bostaKur(); });
        dinleyici(document, 'keydown', (o) => { if (o.key === 'Tab' && el.kok) el.kok.dataset.giris = 'tus'; }, true);
        // balon ve düğmesi de izlenir: ses listesi geç gelen tarayıcıda düğme sonradan belirir, balon uzar
        if (window.ResizeObserver) { gozcu = new ResizeObserver(() => { boyutla(); ustKoy(); gecOku(); }); [el.kok, el.balon, el.oku].forEach((e) => gozcu.observe(e)); } else dinleyici(window, 'resize', boyutla);
        resimAc();
        arka(el.tahta, 'tahta'); arka(el.tepsi, 'tepsi');
        topDur();
        tahtaAc(0);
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
        kap = null; el = {}; T = null; V = []; secili = null; yer = null; gecis = false;
    }

    // ---------------------------------------------------------------- bir tahta
    function tahtaAc(i) {
        no = i; T = tahtalar[i]; gecis = okunacak = false; secili = null; parmak.clear(); adSil();
        el.yazi.textContent = T.soz;
        el.tur.setAttribute('aria-label', `3 tahtadan ${i + 1}.`);
        [...el.tur.children].forEach((e, k) => { e.className = k < i ? 'bitti' : k === i ? 'simdi' : ''; });
        el.yuz = h('canvas', { class: 'sb-yuz', 'aria-hidden': 'true' });
        el.oyuncak = h('div', { class: 'sb-oyuncak', 'aria-hidden': 'true' });
        el.ipucu = h('div', { class: 'sb-ipucu', 'aria-hidden': 'true' });
        el.tahta.className = 'sb-tahta' + (resimVar('tahta') ? ' resimli' : '') + (T.oyuncak ? ' o-' + T.oyuncak : '');
        el.oyuklar = T.oyuklar.map((q) => { const b = h('button', { type: 'button', class: 'sb-oyuk', 'data-oyuk': q.id, 'data-sekil': q.sekil, 'aria-label': 'Boş yer: ' + q.ad }); return b; });
        el.tahta.replaceChildren(el.yuz, el.oyuklar.reduce((d, b) => { d.append(b); return d; }, h('div', { class: 'sb-oyuklar' })), el.oyuncak, el.ipucu);
        V = T.parcalar.map((p) => {
            const v = { p, s: 1, ax: 0, ay: 0, don: p.don };
            v.tuval = document.createElement('canvas'); v.don_ = h('span', { class: 'sb-don' }, v.tuval); v.govde = h('span', { class: 'sb-govde' }, v.don_);
            v.el = h('button', { type: 'button', class: 'sb-parca' + (p.adim ? ' doner' : ''), 'data-parca': p.id, 'data-sekil': p.sekil, 'aria-label': p.ad + (p.adim ? ', dokununca döner' : ''), 'aria-pressed': 'false' }, v.govde, p.adim ? donusSimgesi() : null);
            return v;
        });
        el.parcalar.replaceChildren(...V.map((v) => v.el));
        yer = null; boyutla();
        el.tahta.classList.add('gel');
        sonra(() => el.tahta && el.tahta.classList.remove('gel'), 520);
        V.forEach((v, k) => { v.el.style.setProperty('--sira', k); v.el.classList.add('gel'); });
        sonra(() => V.forEach((v) => v.el.classList.remove('gel')), 900);
        sonra(() => { okunacak = !OyunOku.soyle(T.soz); if (!ilkHamle) elGoster(); }, 650);
        bostaKur();
    }
    /** Ses tahta açıldıktan sonra geldiyse yönerge o zaman bir kez okunur (oyuna başlamış çocuğun sözü kesilmez). */
    function gecOku() { if (okunacak && !el.oku.hidden) { okunacak = false; if (!ilkHamle) OyunOku.soyle(T.soz); } }
    function donusSimgesi() { const r = h('img', { class: 'sb-donus', alt: '', draggable: 'false' }); r.onerror = () => r.remove(); r.src = OyunGorsel.yol('ortak', 'tekrar'); return r; }

    // ---------------------------------------------------------------- yerleşim (hesabı motorda: M.yerlesim)
    const koy = (e, q) => Object.assign(e.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' });
    function boyutla() {
        if (!kap || !el.kok || !T) return;
        const E = el.kok.clientWidth, Y = el.kok.clientHeight;
        if (!E || !Y || (yer && yer.E === E && yer.Yk === Y)) return;
        const y = M.yerlesim(T, E, Y); if (!y) return;
        yer = Object.assign(y, { E, Yk: Y }); adSil();
        parmak.forEach((v) => { v.tut = null; v.el.classList.remove('havada'); }); parmak.clear();
        el.kok.classList.toggle('dik', y.dik); el.kok.classList.toggle('yan', !y.dik); el.kok.classList.toggle('basik', !y.dik && Y < 420); el.kok.classList.toggle('dar', E < 350 || Y < 300);
        el.kok.style.setProperty('--u', y.u + 'px'); el.kok.style.setProperty('--k', y.k + 'px');
        koy(el.tahta, { ...y.tahta, w: TW * y.u, h: TH * y.u }); koy(el.tepsi, y.tepsi);
        ustKoy();
        odaSec(y.dik);
        oyukCiz();
        T.oyuklar.forEach((q, i) => {
            const e = el.oyuklar[i], k = M.kutu(q.sekil, q.boy, q.don), w = Math.max((k.x1 - k.x0) * y.u, 60), t = Math.max((k.y1 - k.y0) * y.u, 60), cx = (q.x + (k.x0 + k.x1) / 2 + KENAR) * y.u, cy = (q.y + (k.y0 + k.y1) / 2 + KENAR) * y.u;
            koy(e, { x: cx - w / 2, y: cy - t / 2, w, h: t });
            e.replaceChildren(svg(M.cevir(M.cevre(q.sekil), q.boy * y.u, q.don, w / 2 + (q.x + KENAR) * y.u - cx, t / 2 + (q.y + KENAR) * y.u - cy), 'sb-cizgi', w, t));
        });
        V.forEach((v, i) => {
            const k = M.parcaKutusu(v.p); v.k = k; v.ev = [y.Y[i][0], y.Y[i][1]]; v.w = Math.max(yer.enAz, k.w * y.u * y.s); v.h = Math.max(yer.enAz, k.h * y.u * y.s);
            Object.assign(v.el.style, { width: v.w + 'px', height: v.h + 'px' });
            parcaCiz(v); if (!v.p.yer) eve(v, true);
        });
        el.oyuncak.replaceChildren(); V.filter((v) => v.p.yer).forEach((v) => konanKoy(v, false)); if (M.bitti(T)) canlandir();
        ipucuCiz();
        if (!el.el.hidden) elGoster();
    }
    /** Sol sütun (yatay): balon üstte, Top altta · üst şerit (dik): Top solda, balon yanında. Balonun boyu sonradan değişince de çağrılır. */
    function ustKoy() {
        if (!yer) return;
        const b = yer.ust, B = el.balon.style; let tb = yer.dik ? Math.min(b.h, b.w * 0.27) : Math.min(b.w * 1.12, b.h * 0.6);
        Object.assign(B, yer.dik ? { left: b.x + tb + 6 + 'px', top: b.y + 'px', width: b.w - tb - 6 + 'px', height: b.h - 4 + 'px' } : { left: b.x + 'px', width: b.w + 'px', height: 'auto' });
        if (!yer.dik) { const bh = el.balon.offsetHeight; tb = Math.max(0, Math.min(tb, b.h - bh - 10)); B.top = Math.max(b.y, b.y + b.h - tb - bh - 12) + 'px'; }      // basık ekranda Top küçülür, balonu örtmez
        koy(el.top, { x: yer.dik ? b.x : b.x + (b.w - tb) / 2, y: b.y + b.h - tb, w: tb, h: tb });
        topCiz();
    }
    function parcaCiz(v) { if (!yer) return; parcaTuvali(v.p, yer.u, v.tuval); if (v.konan) { const c = v.konan.querySelector('canvas'); if (c) parcaTuvali(v.p, yer.u, c); } }

    /** Parçanın görünen ORTASINI (cx, cy)'ye koyar (kap pikseli). s: ölçek; tepside küçük, elde gerçek boyda. */
    function tasi(v, cx, cy, s) {
        v.cx = cx; v.cy = cy; v.s = s;
        v.el.style.transform = `translate(${(cx - v.w / 2).toFixed(1)}px, ${(cy - v.h / 2).toFixed(1)}px)`;
        v.govde.style.transform = `translate(${(v.w / 2 - v.k.x * yer.u * s).toFixed(1)}px, ${(v.h / 2 - v.k.y * yer.u * s).toFixed(1)}px) scale(${s.toFixed(3)})`;
        v.don_.style.transform = `rotate(${v.don}deg)`;
    }
    function eve(v, hemen) {
        if (v.p.yer) return;
        v.el.classList.toggle('aninda', !!hemen); v.el.classList.remove('havada', 'sigmaz');
        tasi(v, v.ev[0], v.ev[1], yer.s * (v === secili ? 1.06 : 1));
        if (hemen) { void v.el.offsetWidth; v.el.classList.remove('aninda'); }
    }
    function hepsiEve() { parmak.forEach((v) => { v.tut = null; eve(v); }); parmak.clear(); yakinSil(); elGizle(); }

    // ---------------------------------------------------------------- giriş: parmak, fare, klavye
    const vOf = (e) => { const b = e.closest && e.closest('.sb-parca'); return b ? V.find((v) => v.el === b) : null; };
    const nokta = (o) => { const r = el.kok.getBoundingClientRect(); return [o.clientX - r.left, o.clientY - r.top]; };
    const birim = (x, y) => [(x - yer.tahta.x) / yer.u - KENAR, (y - yer.tahta.y) / yer.u - KENAR];
    const pay = () => Math.max(24, yer.u * 7) / yer.u;
    function bas(o) {
        if (o.button) return;
        el.kok.dataset.giris = 'parmak';
        if (gecis || !T || !yer) return;
        const v = vOf(o.target), [x, y] = nokta(o);
        if (v) {
            o.preventDefault();
            if (v.p.yer || v.tut || v.mesgul || parmak.has(o.pointerId)) return;
            hamle();
            v.tut = { x0: x, y0: y, dx: v.cx - x, dy: v.cy - y - (o.pointerType === 'touch' ? Math.min(26, yer.u * 5) : 0), oynadi: false };
            parmak.set(o.pointerId, v);
            try { v.el.setPointerCapture(o.pointerId); } catch (e) { /* yakalama yoksa kap olayları yeter */ }
            v.el.classList.add('havada'); tasi(v, v.cx, v.cy, Math.max(v.s, yer.s * 1.08));
            ses('tap');
            return;
        }
        if (secili && o.target.closest('.sb-tahta')) {
            o.preventDefault(); hamle();
            const [bx, by] = birim(x, y), v2 = secili, q = T.oyuklar.find((k) => !k.dolu && M.icinde(M.cevir(M.cevre(k.sekil), k.boy, k.don, k.x, k.y), bx, by));
            const s = q ? M.deneOyuk(T, v2.p, q.id, bx, by, pay()) : M.dene(T, v2.p, bx, by, pay());
            if (s.s !== 'bos') sonucla(v2, s);
        } else if (!secili && o.target.closest('.sb-oyuk')) { hamle(); el.parcalar.classList.remove('bak'); void el.parcalar.offsetWidth; el.parcalar.classList.add('bak'); ses('tap'); }
    }
    function kay(o) {
        const v = parmak.get(o.pointerId); if (!v || !v.tut) return;
        const [x, y] = nokta(o), t = v.tut;
        if (!t.oynadi) { if (Math.hypot(x - t.x0, y - t.y0) < KIPIR) return; t.oynadi = true; secimSil(); }
        tasi(v, Math.max(8, Math.min(yer.E - 8, x + t.dx)), Math.max(8, Math.min(yer.Yk - 8, y + t.dy)), 1);
        const [bx, by] = birim(v.cx, v.cy), q = M.hedefBul(T, v.p, bx, by, pay());
        if (v.yakin !== (q ? q.id : -1)) { v.yakin = q ? q.id : -1; yakinSil(); if (q) el.oyuklar[q.id].classList.add('yakin'); }
    }
    function kalk(o, iptal) {
        const v = parmak.get(o.pointerId); if (!v) return;
        parmak.delete(o.pointerId);
        const t = v.tut; v.tut = null; v.yakin = -1; yakinSil();
        if (!t || gecis) return;
        if (iptal) { eve(v); return; }
        if (!t.oynadi) { v.el.classList.remove('havada'); dokun(v, false); return; }
        const [bx, by] = birim(v.cx, v.cy), s = M.dene(T, v.p, bx, by, pay());
        if (s.s === 'bos') { eve(v); ses('whoosh'); bostaKur(); } else sonucla(v, s);
    }
    const yakinSil = () => (el.oyuklar || []).forEach((e) => e.classList.remove('yakin'));
    /** Klavye ve ekran okuyucu tıklaması (detail 0); parmağınki pointerdown/up ile işlendi. */
    function tusla(o) {
        if (o.detail || gecis || !T) return;
        const v = vOf(o.target), b = o.target.closest('.sb-oyuk');
        if (v && !v.p.yer && !v.mesgul) { hamle(); ses('tap'); dokun(v, true); } else if (b && secili) { hamle(); const v2 = secili, s = M.deneOyuk(T, v2.p, +b.dataset.oyuk); if (s.s !== 'bos') sonucla(v2, s, true); } else if (b) { const ilk = V.find((q) => !q.p.yer); if (ilk) ilk.el.focus(); }
    }
    function secimSil() { if (!secili) return; const v = secili; secili = null; v.el.classList.remove('secili'); v.el.setAttribute('aria-pressed', 'false'); el.kok.classList.remove('secimli'); if (!v.p.yer && !v.tut) eve(v); el.oyuklar.forEach((e) => e.classList.remove('sonuk')); ipucuCiz(); }
    function dokun(v, tus) {
        if (v.p.adim) {                                               // 5. bölüm: her dokunuş bir adım çevirir, parça seçili kalır
            M.dondur(v.p); v.don += v.p.adim; ses('flip');
            if (secili !== v) sec(v); else { eve(v); ipucuCiz(); }
            const tamam = M.yerler(T, v.p).some((q) => M.esAci(v.p.sekil, v.p.don, q.don)), ogret = () => !ilkHamle || (secili === v && !!M.yardim(T, v.p));
            v.el.classList.toggle('tamam', tamam); el.canli.textContent = v.p.ad + (tamam ? ' döndü, yönü doğru.' : ' döndü.');
            if (ogret()) sonra(() => { if (ogret() && !parmak.size) elGoster(); }, tamam ? 500 : 1500);      // ilk hamlede ve takılan parçada el sıradaki işi gösterir
            return;
        }
        const simdi = performance.now(), hizli = simdi - (v.dokunma || -CIFT) < CIFT; v.dokunma = simdi;
        if (secili === v) { if (!hizli) secimSil(); eve(v); return; }
        sec(v);
        if (tus) { const b = el.oyuklar.find((e, i) => !T.oyuklar[i].dolu); if (b) b.focus(); }
    }
    function sec(v) {
        secimSil(); secili = v; v.el.classList.add('secili'); v.el.setAttribute('aria-pressed', 'true'); el.kok.classList.add('secimli'); eve(v);
        T.oyuklar.forEach((q, i) => el.oyuklar[i].classList.toggle('sonuk', !!v.p.deneme['o' + q.id]));      // bu parçanın denendiği yanlış oyuk söner
        ipucuCiz();
    }

    // ---------------------------------------------------------------- oturdu / sığmadı
    function sonucla(v, s, tus) {
        bostaKur();
        if (s.s === 'oturdu') oturdu(v, s, tus); else sigmadi(v, s, tus);
    }
    function oturdu(v, s, tus) {
        const y = s.yer; secimSil(); elGizle(); ilkHamle = true;
        const [mx, my] = M.orta({ ...v.p, don: v.p.adim ? y.don : v.p.don, x: y.x, y: y.y }), px = yer.tahta.x + (mx + KENAR) * yer.u, py = yer.tahta.y + (my + KENAR) * yer.u;
        const oncekiKutu = v.k; v.k = M.parcaKutusu({ ...v.p, adim: 0 });
        v.el.classList.add('oturuyor'); v.el.classList.remove('havada', 'secili', 'tamam'); v.el.disabled = true; v.mesgul = true;
        tasi(v, px, py, 1); v.k = oncekiKutu;
        if (tus) { const ilk = V.find((q) => !q.p.yer); if (ilk) ilk.el.focus(); else el.kok.focus({ preventScroll: true }); }
        const son = s.bitti;
        if (son) gecis = true;                                        // bundan sonraki dokunuş sayılmaz
        cb.onCorrect();
        if (son && no === tahtalar.length - 1) yildizYaz();
        const ad = T.tur === 'birlesim' ? (s.tamam ? s.oyuk.ad : '') : v.p.ad;
        el.canli.textContent = T.tur === 'birlesim' ? (s.tamam ? s.oyuk.ad + ' tamamlandı.' : v.p.ad + ' yerine oturdu.') : ad + ' yerine oturdu.';
        if (son && T.oyuncak) OyunOku.soyle(ad + '! ' + T.ad + ' hazır!'); else if (ad) OyunOku.soyle(ad + '!');
        ipucuCiz();
        sonra(() => {
            ses('pop'); v.mesgul = false; v.el.classList.add('gitti');
            konanKoy(v, true);
            if (s.tamam || T.tur !== 'birlesim') el.oyuklar[s.oyuk.id].classList.add('dolu'), el.oyuklar[s.oyuk.id].disabled = true;
            if (ad) adYaz(ad + '!', T.tur === 'birlesim' ? s.oyuk : y);
            parilti(px, py, 7);
            if (T.tur === 'birlesim' && s.tamam) yuzKoy(M.orta(s.oyuk), s.oyuk, 'mutlu');
            topOyna(son ? 'sevin' : 'goster');
            if (son) sonra(tahtaBitti, 420);
        }, sakin() ? 20 : 170);
    }
    function parilti(x, y, n) { try { const r = el.kok.getBoundingClientRect(); Particles.sparkle(r.left + x, r.top + y, n); } catch (e) { /* parçacık yok */ } }
    function sigmadi(v, s, tus) {
        if (s.yeni) cb.onWrong(); else ses('whoosh');
        const [mx, my] = M.orta(s.oyuk), px = yer.tahta.x + (mx + KENAR) * yer.u, py = yer.tahta.y + (my + KENAR) * yer.u, birlik = T.tur === 'birlesim' && s.s === 'yer';
        secimSil(); v.mesgul = true; v.el.classList.remove('havada', 'tamam');
        if (!birlik) tasi(v, px, py, 1);
        v.el.classList.add('sigmaz');
        el.canli.textContent = s.s === 'boy' ? 'Bu boy sığmadı.' : s.s === 'yon' ? 'Biraz daha döndür.' : 'Buraya sığmadı.';
        topOyna('dusun');
        sonra(() => { v.mesgul = false; v.el.classList.remove('sigmaz'); eve(v); ipucuCiz(); if (tus) v.el.focus(); if (s.s !== 'yon') return; if (M.yardim(T, v.p) === 'cevir' && !parmak.size) elGoster(v); else { v.el.classList.add('cevir'); sonra(() => v.el.classList.remove('cevir'), 1600); } }, sakin() ? 250 : 620);
    }
    /** Takılan parça parlar; doğru yeri de parlar (birleştirmede parçanın gölgesi hedefin içinde belirir). Kural: M.yardim. */
    function ipucuCiz() {
        if (!T || !el.ipucu || !yer) return;
        el.ipucu.replaceChildren(); el.oyuklar.forEach((e) => e.classList.remove('parla'));
        V.forEach((v) => {
            const ne = M.yardim(T, v.p);
            v.el.classList.toggle('yardimli', !!ne);
            if (ne !== 'yer') return;
            const y = M.yerler(T, v.p)[0]; if (!y) return;
            if (T.tur !== 'birlesim') el.oyuklar[y.id].classList.add('parla');
            else { const s = svg(M.cevir(M.cevre(y.sekil), y.boy, y.don, y.x + KENAR, y.y + KENAR), 'sb-golge', TW, TH); el.ipucu.append(s); }
        });
    }
    /** Şeklin adı üstünde, yer yoksa altında belirir: şekli örtmez. */
    function adYaz(ad, q) {
        adSil();
        const e = el.ad, k = M.kutu(q.sekil, q.boy, q.don), x = yer.tahta.x + (q.x + (k.x0 + k.x1) / 2 + KENAR) * yer.u, ust = yer.tahta.y + (q.y + k.y0 + KENAR) * yer.u, alt = yer.tahta.y + (q.y + k.y1 + KENAR) * yer.u;
        e.textContent = ad; void e.offsetWidth;
        const w = e.offsetWidth / 2 + 8, t = e.offsetHeight / 2 + 4, y = ust - t * 1.1 > yer.tahta.y ? ust - t * 0.8 : alt + t * 1.5;
        e.style.left = Math.max(w, Math.min(yer.E - w, x)) + 'px'; e.style.top = Math.max(t, Math.min(yer.Yk - t, y)) + 'px';
        e.classList.add('acik'); adT = sonra(adSil, 1350);
    }
    /** Ad kutusunu zamanlayıcı kapatır: "hareketi azalt" açıkken CSS canlandırması yoktur, kutu ekranda kalırdı. */
    function adSil() { vazgec(adT); if (el.ad) el.ad.classList.remove('acik'); }

    // ---------------------------------------------------------------- tahtaya oturmuş parçalar ve canlanma
    const nerede = (e, x, y) => { e.style.left = (x + KENAR) * yer.u + 'px'; e.style.top = (y + KENAR) * yer.u + 'px'; return e; };
    function konanKoy(v, taze) {
        const y = v.p.yer, c = parcaTuvali(v.p, yer.u); c.style.rotate = y.don + 'deg';
        const e = h('div', { class: 'sb-konan' + (taze ? ' taze' : ''), 'data-i': v.p.id }, h('div', { class: 'sb-ic' }, c));
        v.konan = nerede(e, y.x, y.y); el.oyuncak.append(e);
    }
    /** Yüz: şeklin içine sığan boyda, hep dik durur. */
    function yuzKoy(m, y, tur, kapsayan, oran) {
        const k = M.kutu(y.sekil, y.boy, y.don), w = Math.min((k.x1 - k.x0) * 0.6, (k.y1 - k.y0) * 0.82, 40) * (oran || 1) * yer.u, c = oge('yuz_' + tur, w, 'sb-surat'); if (!c) return null;
        const e = h('div', { class: 'sb-yuzu' }, c);
        if (kapsayan) { e.style.left = (m[0] - y.x) * yer.u + 'px'; e.style.top = (m[1] - y.y) * yer.u + 'px'; kapsayan.append(e); } else el.oyuncak.append(nerede(e, m[0], m[1]));
        return e;
    }
    function ek(ad, w, x, y, sinif) { const c = oge(ad, w * yer.u, ''); if (!c) return null; const e = nerede(h('div', { class: 'sb-ek ' + (sinif || '') }, h('div', { class: 'sb-ic' }, c)), x, y); el.oyuncak.append(e); return e; }
    function canlandir() {
        const o = T.oyuncak, konan = V.filter((v) => v.konan), yuzlu = (i, tur, oran) => { const v = konan.find((q) => q.p.id === i); if (v) yuzKoy(ortaYuz(v.p), v.p.yer, tur || 'mutlu', v.konan.firstChild, oran); };
        el.tahta.classList.add('canli');
        if (T.tur === 'birlesim') { T.oyuklar.forEach((q) => { if (!el.oyuncak.querySelector('.sb-yuzu')) yuzKoy(M.orta(q), q, 'mutlu'); }); return; }
        if (o === 'ev') { ek('baca', 11, 62.5, 33, 'baca'); ek('ev_ek', 46, 43, 70.5, 'ev'); yuzlu(3); for (let i = 0; i < 3; i++) ek('duman', 13, 62.5, 11, 'duman d' + i); }
        else if (o === 'tekne') { yuzlu(3); yuzlu(0, 'mutlu', 0.8); ek('dalga', 118, 60, 91, 'dalga'); }
        else if (o === 'kedi') { ek('kedi_yuz', 36, 36.5, 46, 'kedi'); }
        else if (o === 'roket') { ek('alev_0', 17, 60, 88, 'alev'); ek('roket_ek', 17, 60, 51, 'roket'); yuzlu(4, 'mutlu', 0.8); yuzlu(5); }
        else if (o === 'balik' || o === 'robot') { yuzlu(0, 'mutlu', o === 'balik' ? 0.8 : 1); yuzlu(o === 'balik' ? 3 : 4); }
        else konan.forEach((v) => yuzKoy(ortaYuz(v.p), v.p.yer, 'mutlu', v.konan.firstChild));
        konan.forEach((v, i) => { v.konan.style.setProperty('--sira', i); v.konan.style.transformOrigin = (60 - v.p.yer.x) * yer.u + 'px ' + (82 - v.p.yer.y) * yer.u + 'px'; });      // oyuncak tek parça gibi sallansın
    }
    /** Yüzün yeri: ağırlık merkezi (üçgende kutunun ortası tepede kalırdı). */
    const ortaYuz = (p) => { const y = p.yer, m = M.orta(y); return ['ucgen', 'dikucgen', 'kalp', 'yildiz', 'ceyrek'].includes(p.sekil) ? [y.x, y.y] : m; };
    function yildizYaz() {
        if (yazildi) return; yazildi = true;
        sonYil = M.sonuc(tahtalar).yildiz;
        try { Progress.setLevelStars(id, seviye, sonYil); App.updateStarCounter(); } catch (e) { console.warn('Yıldız şimdi yazılamadı, bölüm sonunda yeniden denenecek', e); }
    }
    function tahtaBitti() {
        el.tur.children[no].className = 'bitti';
        ses('star'); canlandir(); topOyna('sevin');
        for (let i = 0; i < 4; i++) sonra(() => parilti(yer.tahta.x + TW * yer.u * (0.2 + 0.6 * Math.random()), yer.tahta.y + TH * yer.u * (0.2 + 0.5 * Math.random()), 9), 160 * i);
        sonra(() => {
            if (no === tahtalar.length - 1) { cb.onComplete(sonYil); return; }
            el.tahta.classList.add('git');
            sonra(() => { el.tahta.classList.remove('git'); tahtaAc(no + 1); }, sakin() ? 60 : 320);
        }, GOSTERI[T.oyuncak] || GOSTERI.yok);
    }

    // ---------------------------------------------------------------- Oyuncakçı Top
    let topT = 0, topHal = 'top_dur_0';
    function topCiz() {
        const w = el.top && yer ? parseFloat(el.top.style.width) || 0 : 0;
        if (el.top) el.top.classList.toggle('bos', !resimVar('top'));
        if (!w || !resimVar('top')) return;
        const d = G.olcu('top_dur_0'), q = G.olcu(topHal), k = w * 0.98 / Math.max(d.w, d.h), c = oge(topHal, q.w * k, '', 'top');      // bütün duruşlar aynı ölçekte, ayaklar aynı yerde
        if (!c) return;
        Object.assign(c.style, { position: 'absolute', left: w / 2 - (d.x + d.w / 2) * k + 'px', top: w * 0.985 - (d.y + d.h) * k + 'px' }); el.top.replaceChildren(c);
    }
    const topAyarla = (ad) => { if (topHal !== ad) { topHal = ad; topCiz(); } };
    function topDur() { topAyarla('top_dur_0'); vazgec(topT); topT = sonra(() => { topAyarla('top_dur_1'); topT = sonra(topDur, 170); }, 2600 + Math.random() * 1800); }
    function topOyna(ne) {
        vazgec(topT);
        if (ne === 'sevin') { let i = 0; const kare = () => { topAyarla(i % 2 && !sakin() ? 'top_sevinc_1' : 'top_sevinc_0'); topT = ++i < 9 ? sonra(kare, 230) : sonra(topDur, 200); }; kare(); return; }
        topAyarla(ne === 'dusun' ? 'top_dusun' : 'top_goster'); topT = sonra(topDur, 1100);
    }

    // ---------------------------------------------------------------- gösteren el: ne yapılacağını yazısız anlatır
    function bostaKur() { vazgec(bostaT); bostaT = sonra(() => { if (!gecis && !document.hidden && !parmak.size && T && !M.bitti(T)) elGoster(); bostaKur(); }, BOSTA); }
    function hamle() { elGizle(); bostaKur(); }
    function elGizle() { elAnim.forEach((a) => { try { a.cancel(); } catch (e) { /* bitti */ } }); elAnim = []; if (el.el) el.el.hidden = true; if (el.oyuklar) el.oyuklar.forEach((e) => e.classList.remove('goster')); }
    function elCiz() {
        if (!el.elResim) return;
        const w = Math.max(54, Math.min(96, yer ? yer.u * 17 : 60)), c = oge('el', w, 'sb-el-resim'); el.elResim.replaceChildren(c || h('span', { class: 'sb-el-duz' }));
    }
    function elGoster(takilan) {
        elGizle();
        if (gecis || !T || !yer || !el.el) return;
        const v = takilan || secili || V.find((q) => M.yardim(T, q.p)) || V.find((q) => !q.p.yer && q.p.sekil === 'daire') || V.find((q) => !q.p.yer); if (!v || v.tut || v.mesgul) return;
        const y = M.yerler(T, v.p)[0]; if (!y) return;
        el.elResim = h('span', { class: 'sb-el-ic' }); elCiz();
        const cevir = v.p.adim && !M.esAci(v.p.sekil, v.p.don, y.don);
        if (cevir) {                                                  // iki kez dokunan el: parça dönecek
            el.el.replaceChildren(el.elResim); el.el.hidden = false; el.el.style.transform = `translate(${v.cx}px, ${v.cy}px)`;
            v.el.classList.add('cevir'); sonra(() => v.el.classList.remove('cevir'), 1600);
            if (!sakin()) elAnim.push(el.elResim.animate([{ transform: 'translate(10px,14px)' }, { transform: 'translate(0,0) scale(.88)', offset: 0.25 }, { transform: 'translate(10px,14px)', offset: 0.5 }, { transform: 'translate(10px,14px)' }], { duration: 1300, iterations: 4, easing: 'ease-in-out' }));
        } else {                                                      // parçanın soluk eşini alıp yerine götüren el
            const c = parcaTuvali(v.p, yer.u), m = M.orta(y), hx = yer.tahta.x + (m[0] + KENAR) * yer.u, hy = yer.tahta.y + (m[1] + KENAR) * yer.u, k = v.k; c.style.rotate = v.p.don + 'deg';
            const g = h('span', { class: 'sb-hayalet' }, c); g.style.transform = `translate(${-k.x * yer.u}px, ${-k.y * yer.u}px)`;
            const sar = h('span', { class: 'sb-el-yuk' }, g);
            el.el.replaceChildren(sar, el.elResim); el.el.hidden = false;
            if (T.tur !== 'birlesim') el.oyuklar[y.id].classList.add('goster');
            const A = `translate(${v.cx}px, ${v.cy}px)`, Z = `translate(${hx}px, ${hy}px)`;
            el.el.style.transform = A;
            if (sakin()) return;
            const ayar = { duration: 2500, iterations: 4, easing: 'ease-in-out' };
            elAnim.push(el.el.animate([{ transform: A, opacity: 0 }, { transform: A, opacity: 1, offset: 0.12 }, { transform: A, opacity: 1, offset: 0.24 }, { transform: Z, opacity: 1, offset: 0.7 }, { transform: Z, opacity: 1, offset: 0.86 }, { transform: Z, opacity: 0 }], ayar));
            elAnim.push(sar.animate([{ transform: `scale(${yer.s})` }, { transform: `scale(${yer.s})`, offset: 0.2 }, { transform: 'scale(1.03)', offset: 0.3 }, { transform: 'scale(1)' }], ayar));
        }
        const a = elAnim[0]; if (a) a.onfinish = () => { if (elAnim[0] === a) elGizle(); };
    }

    /** Yalnız denemeler okur (tests/sekil-bulmaca.spec.js): eldeki tahta ve sıradaki doğru hamlenin sayfadaki yeri. Oyunu değiştirmez. */
    function durum() {
        if (!T || !yer) return null;
        const r = el.kok.getBoundingClientRect(), hamleOf = (v, n) => {
            const L = v ? M.yerler(T, v.p) : [], q = L[(n || 0) % (L.length || 1)]; if (!q) return null;
            let cevir = 0; const k = { ...v.p }; while (k.adim && !M.esAci(k.sekil, k.don, q.don) && cevir < 12) { M.dondur(k); cevir++; }
            const m = M.orta(q);
            return { parca: v.p.id, oyuk: q.oyuk === undefined ? q.id : q.oyuk, sekil: v.p.sekil, cevir, x: r.left + v.cx, y: r.top + v.cy, hx: r.left + yer.tahta.x + (m[0] + KENAR) * yer.u, hy: r.top + yer.tahta.y + (m[1] + KENAR) * yer.u };
        };
        return {
            seviye, no, gecis, tur: T.tur, oyuncak: T.oyuncak || null, u: yer.u, s: yer.s, secili: secili ? secili.p.id : null, kalan: M.kalan(T),
            parcalar: V.map((v) => ({ id: v.p.id, sekil: v.p.sekil, boy: v.p.boy, don: v.p.don, yanlis: v.p.yanlis, yardim: M.yardim(T, v.p), yerde: !!v.p.yer, evde: !v.tut && !v.mesgul, en: M.capi(v.p) * yer.u * yer.s })),
            hamle: (pid, n) => hamleOf(V.find((v) => v.p.id === pid), n), siradaki: () => hamleOf(V.find((v) => !v.p.yer)),
        };
    }

    return { id, levels, init, destroy, durum };
})();
