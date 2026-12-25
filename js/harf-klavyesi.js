/* ============================================
   HARF KLAVYESİ (P1) — kelime oyunlarının ortak ekran klavyesi; aynı parça gerçek klavyeyi de dinler
   --------------------------------------------
   k = HarfKlavyesi.kur(kap, ayar)
     dil      'tr' (29 harf, alfabe sırası) | 'en' (26 harf)
     onHarf   (h, kaynak) → h büyük harf ('İ', 'I' ayrı); kaynak 'ekran' | 'klavye'
     onSil    verilirse "Sil" tuşu ve Backspace
     onGir    verilirse Enter; ekranda tuşu yalnız `gir` yazısı da verilince çıkar
     gir      giriş tuşunun yazısı ('Gir', 'Bas'…) | null
     girKabi  giriş tuşunun konacağı öğe (k.girDugme onu verir); yoksa klavyenin son gözlerine yerleşir
     bosluk   true → "Boşluk" tuşu ve boşluk çubuğu; onHarf(' ') gelir
     ad       ekran okuyucunun söyleyeceği ad
   k.durumlar({ A: 'yerinde' }, { yerinde: 'var' })  bütün işaretleri yeniler; ikincisi okunuşu değiştirir (P3 işaretleri)
   k.kilitle('ABC')   yalnız bu harfler kilitli (öncekiler açılır)      k.girAcik(evet)   giriş tuşu ve Enter
   k.kapat(evet)      klavye kapalı: YALNIZ rakibin sırasında ve oyun bitince. Kutular dönerken kapatma: hızlı yazanın harfi yiter
   k.dil('en')        harfleri değiştirir, işaret ve kilitleri siler     k.yoket()         her şeyi kaldırır
   Kap belgeden çıkarsa klavye kendini kapatır. Ses çalmaz, aygıtın kendi klavyesini açmaz.

   Tuşlarda data-harf ("A", "Sil", "Gir", "Bosluk"), ünlülerde ek data-unlu. Yerleşim kabın enine bakar:
   380'den dar 6 sütun, 540'tan dar 8, geniş 11. 6 sütunda 44 px tuş için kap en az 284 px olmalı.
   Parmak: harf BASINCA yazılır, her parmak ayrı izlenir (tableti tutan başparmak ötekini durdurmaz).
   Renkler: css/harf-klavyesi.css başındaki not.
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur(kok);
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.HarfKlavyesi = M;
})(typeof self !== 'undefined' ? self : this, function (kok) {
    'use strict';

    const HARFLER = { tr: Array.from('ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'), en: Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ') };
    const UNLU = { tr: 'AEIİOÖUÜ', en: 'AEIOU' };
    const SAPKA = { Â: 'A', Î: 'İ', Û: 'U' };
    // İngilizce düzendeki noktalama tuşlarının yerinde Türkçe Q klavyede bu harfler durur
    const KONUM = { Semicolon: 'Ş', Quote: 'İ', BracketLeft: 'Ğ', BracketRight: 'Ü', Comma: 'Ö', Period: 'Ç' };
    const NOKTALAMA = ';\'[],.:"{}<>';
    const CLICK_MS = 700;        // parmak kalktıktan sonra bu süre içinde gelen click o basışındır
    const PARLA_MS = 110;        // gerçek klavyede basılan harfin ekrandaki tuşu bu kadar basılı görünür

    /** Gerçek klavye olayı → 'A'…'Z' | 'Sil' | 'Gir' | 'Bosluk' | null */
    function cevir(e, dil) {
        if (e.key === 'Enter') return 'Gir';
        if (e.key === 'Backspace') return 'Sil';
        if (e.key === ' ') return 'Bosluk';
        const k = String(e.key || '').normalize('NFC');
        if (Array.from(k).length !== 1) return null;
        if (dil === 'en') {
            const h = /[iıİI]/.test(k) ? 'I' : k.toUpperCase();
            return HARFLER.en.includes(h) ? h : null;
        }
        if (NOKTALAMA.includes(k)) return KONUM[e.code] || null;
        const b = k.toLocaleUpperCase('tr'), h = SAPKA[b] || b;
        return HARFLER.tr.includes(h) ? h : null;
    }

    /** Harflerden sonra gelen tuşların (Sil, Boşluk, Gir) kaplayacağı göz sayısı. Döner: { sira, ek: [göz…] } */
    function dagit(harfSay, sutun, ekSay) {
        const tam = Math.ceil(harfSay / sutun), bos = tam * sutun - harfSay;
        const pay = (goz, n) => Array.from({ length: n }, (_, i) => Math.floor(goz / n) + (i >= n - goz % n ? 1 : 0));
        if (!ekSay) return { sira: tam, ek: [] };
        if (bos >= ekSay) return { sira: tam, ek: pay(bos, ekSay) };
        return { sira: tam + 1, ek: [...Array(bos).fill(1), ...pay(sutun, ekSay - bos)] };
    }
    const sutunSay = (en) => (en >= 540 ? 11 : en >= 380 ? 8 : 6);

    const YAZI = 'input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable=""], [contenteditable=true]';
    const PENCERE = 'dialog[open], [role=dialog], [role=alertdialog], [aria-modal=true]';
    const DUGME = 'button, a[href], summary, input, [role=button], [role=tab], [role=menuitem]';
    function gorunur(el) {
        if (el.closest('[inert], [aria-hidden=true]') || !el.getClientRects().length) return false;
        const s = getComputedStyle(el);
        return s.visibility !== 'hidden' && s.opacity !== '0' && s.pointerEvents !== 'none';
    }
    const pencereAcik = (govde) => Array.from(document.querySelectorAll(PENCERE)).some((el) => !el.contains(govde) && gorunur(el));

    function kur(kap, ayar) {
        const A = ayar || {}, P3 = () => kok.HarfIpucu;
        let dil = A.dil === 'en' ? 'en' : 'tr';
        let durum = {}, okunus = {}, kilitli = new Set(), kapali = false, girAcikMi = true, bitti = false, sutun = 0;
        let tuslar = [];                    // ekrandaki sırasıyla düğmeler (girKabi'ndaki dahil değil)
        let durak = null;                   // Tab ile girilince odak alan tuş
        let sekmeyle = false;               // son odak Tab ile mi geldi (öyleyse Enter o düğmenindir)
        let bagliydi = false;               // belgeye takıldı mı: takılıp çıkarılan klavye kendini kapatır
        const inen = new Map();             // pointerId → basılı parmak
        let biten = [];                     // kalkan parmaklar: ardından gelecek click yazmasın
        const parlayan = new Map();         // düğme → saat

        const govde = document.createElement('div'), izgara = document.createElement('div');
        govde.className = 'hk';
        govde.setAttribute('role', 'group');
        govde.setAttribute('aria-label', A.ad || 'Harf klavyesi');
        izgara.className = 'hk-izgara';
        govde.append(izgara);
        kap.append(govde);

        function dugme(ad, yazi) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'hk-tus';
            b.dataset.harf = ad;
            b.textContent = yazi;
            return b;
        }
        const girDugme = A.gir && A.onGir ? dugme('Gir', A.gir) : null;
        if (girDugme) girDugme.classList.add('hk-gir');

        /* ---- görünüş ---- */
        function acikMi(ad) {
            if (kapali) return false;
            return ad === 'Gir' ? girAcikMi : !kilitli.has(ad);
        }
        function yenile() {
            for (const b of girDugme ? [...tuslar, girDugme] : tuslar) {
                const ad = b.dataset.harf, d = durum[ad] || null;
                if (acikMi(ad)) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
                if (ad.length > 1) continue;
                b.classList.toggle('hk-kilitli', kilitli.has(ad));
                if ((b.dataset.durum || null) !== d) { if (P3()) P3().isle(b, d); else if (d) b.dataset.durum = d; else delete b.dataset.durum; }
                const soz = d && (okunus[d] || (P3() && P3().OKUNUS[d]) || d);
                b.setAttribute('aria-label', soz ? `${ad}, ${soz}` : ad);
            }
            govde.classList.toggle('hk-kapali', kapali);
        }
        function harfleriKur() {
            izgara.textContent = '';
            tuslar = HARFLER[dil].map((h) => { const b = dugme(h, h); if (UNLU[dil].includes(h)) b.dataset.unlu = ''; return b; });
            if (A.onSil) { const b = dugme('Sil', 'Sil'); b.classList.add('hk-genis'); b.setAttribute('aria-label', 'Sil, son harfi siler'); tuslar.push(b); }
            if (A.bosluk) { const b = dugme('Bosluk', 'Boşluk'); b.classList.add('hk-genis'); tuslar.push(b); }
            if (girDugme && !A.girKabi) tuslar.push(girDugme);
            tuslar.forEach((b) => { b.tabIndex = -1; });
            durak = tuslar[0];
            durak.tabIndex = 0;
            izgara.append(...tuslar);
            sutun = 0;
            boyla();
            yenile();
        }
        /** Yalnız sütun sayısı ve tuşların kapladığı göz değişir; düğmeler yerinde kalır (basılı parmak düşmesin) */
        function boyla() {
            const s = sutunSay(govde.clientWidth);
            if (s === sutun) return;
            sutun = s;
            const n = HARFLER[dil].length, ekler = tuslar.slice(n), D = dagit(n, s, ekler.length);
            izgara.style.setProperty('--hk-sutun', String(s));
            izgara.style.setProperty('--hk-sira', String(D.sira));
            izgara.style.setProperty('--hk-ara', s === 11 ? '5px' : '4px');
            ekler.forEach((b, i) => { b.style.gridColumn = 'span ' + D.ek[i]; });
        }

        /* ---- yazma ---- */
        function yaz(ad, kaynak) {
            if (bitti || !acikMi(ad)) return;
            if (ad === 'Sil') { if (A.onSil) A.onSil(kaynak); }
            else if (ad === 'Gir') { if (A.onGir) A.onGir(kaynak); }
            else if (ad === 'Bosluk') { if (A.bosluk && A.onHarf) A.onHarf(' ', kaynak); }
            else if (A.onHarf) A.onHarf(ad, kaynak);
        }
        /** Araya basılınca en yakın tuş; tuşların dışına basılınca null */
        function hedef(e) {
            const b = e.target.closest && e.target.closest('[data-harf]');
            if (b) return b;
            let en = null, uzak = 12;
            for (const t of tuslar) {
                const r = t.getBoundingClientRect();
                const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
                if (d < uzak) { uzak = d; en = t; }
            }
            return en;
        }
        function indi(e) {
            if (bitti || (e.pointerType === 'mouse' && e.button !== 0)) return;
            sekmeyle = false;
            const b = hedef(e);
            if (!b) return;
            // Çerçevedeki oyunda ilk dokunuş: sonraki tuş vuruşları da oyuna gelsin
            if (document.hasFocus && !document.hasFocus()) try { window.focus(); } catch (x) { /* çerçeve odak alamıyorsa ekran klavyesi yine yazar */ }
            kalkti(e);                       // aynı numaralı parmağın "kalktı" bilgisi yitmişse
            inen.set(e.pointerId, b);
            if (acikMi(b.dataset.harf)) b.classList.add('hk-basili');
            yaz(b.dataset.harf, 'ekran');
        }
        function kalkti(e) {
            const b = inen.get(e.pointerId);
            if (!b) return;
            inen.delete(e.pointerId);
            if (!Array.from(inen.values()).includes(b)) b.classList.remove('hk-basili');
            if (e.type === 'pointerup') biten.push({ b, t: Date.now() });
        }
        // Parmağın click'i zaten yazıldı. Ekran okuyucunun ve klavyenin click'i basışsız gelir (detail 0): o yazar
        function tiklandi(e) {
            const b = e.target.closest && e.target.closest('[data-harf]'), simdi = Date.now();
            biten = biten.filter((x) => simdi - x.t < CLICK_MS);
            if (e.detail !== 0) {
                const i = biten.findIndex((x) => !b || x.b === b);
                if (i >= 0) { biten.splice(i, 1); return; }
                if (Array.from(inen.values()).includes(b)) return;
            }
            if (b) yaz(b.dataset.harf, 'ekran');
        }
        function parla(ad) {
            const b = ad === 'Gir' ? girDugme : tuslar.find((t) => t.dataset.harf === ad);
            if (!b || !acikMi(ad)) return;
            clearTimeout(parlayan.get(b));
            b.classList.add('hk-basili');
            parlayan.set(b, setTimeout(() => { parlayan.delete(b); b.classList.remove('hk-basili'); }, PARLA_MS));
        }

        /* ---- gerçek klavye ---- */
        function gez(e) {
            const i = tuslar.indexOf(document.activeElement);
            const adim = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -sutun, ArrowDown: sutun }[e.key];
            if (i < 0 || !adim) return false;
            const j = Math.min(Math.max(i + adim, 0), tuslar.length - 1);
            durak.tabIndex = -1;
            durak = tuslar[j];
            durak.tabIndex = 0;
            durak.focus();
            return true;
        }
        function tusaBasildi(e) {
            if (bitti) return;
            if (govde.isConnected) bagliydi = true;
            else { if (bagliydi) yoket(); return; }
            if (e.key === 'Tab') { sekmeyle = true; return; }
            if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
            const odak = document.activeElement;
            if (odak && odak.matches && odak.matches(YAZI)) return;
            const ad = cevir(e, dil);
            if (!ad && !/^Arrow/.test(e.key)) return;
            if (pencereAcik(govde)) return;
            if (kapali) { if (ad === 'Sil') e.preventDefault(); return; }      // sıra rakipteyken de Backspace sayfayı geri götürmesin
            if (!ad) { if (gez(e)) e.preventDefault(); return; }
            const dugmede = sekmeyle && odak && odak.matches && odak.matches(DUGME);
            if (ad === 'Gir' ? !A.onGir || dugmede : ad === 'Sil' ? !A.onSil : ad === 'Bosluk' && (!A.bosluk || dugmede)) return;
            e.preventDefault();              // Enter odaktaki düğmeye, Backspace tarayıcıya gitmesin
            if (e.repeat && ad !== 'Sil') return;
            sekmeyle = false;                // yazmaya başlayan çocuğun Enter'ı kelimeyi gönderir
            parla(ad);
            yaz(ad, 'klavye');
        }
        const sekmeBitti = () => { sekmeyle = false; };
        const engelle = (e) => e.preventDefault();

        /* ---- dinleyiciler ---- */
        const D = [];
        const dinle = (el, tur, f, sec) => { el.addEventListener(tur, f, sec); D.push(() => el.removeEventListener(tur, f, sec)); };
        for (const el of girDugme && A.girKabi ? [izgara, girDugme] : [izgara]) {
            dinle(el, 'pointerdown', indi);
            dinle(el, 'click', tiklandi);
            dinle(el, 'mousedown', engelle);         // odak oyunda kalsın
            dinle(el, 'contextmenu', engelle);
        }
        for (const t of ['pointerup', 'pointercancel']) dinle(window, t, kalkti, true);
        dinle(document, 'pointerdown', sekmeBitti, true);
        dinle(document, 'keydown', tusaBasildi);
        // Sütun değişince klavyenin boyu da değişir: gözcünün içinde yapılırsa WebKit "ResizeObserver loop" hatası yazar, bir sonraki kareye kalır.
        let gozcu = null, kare = 0;
        if (typeof ResizeObserver === 'function') {
            gozcu = new ResizeObserver(() => { cancelAnimationFrame(kare); kare = requestAnimationFrame(() => { if (govde.isConnected) boyla(); }); });
            gozcu.observe(govde);
        }
        else dinle(window, 'resize', boyla);

        function yoket() {
            if (bitti) return;
            bitti = true;
            D.forEach((f) => f());
            if (gozcu) { gozcu.disconnect(); cancelAnimationFrame(kare); }
            parlayan.forEach((s) => clearTimeout(s));
            inen.clear();
            govde.remove();
            if (girDugme) girDugme.remove();
        }

        if (girDugme && A.girKabi) A.girKabi.append(girDugme);
        harfleriKur();

        return {
            girDugme,
            durumlar(yeni, sozler) { durum = { ...(yeni || {}) }; if (sozler !== undefined) okunus = { ...(sozler || {}) }; yenile(); },
            kilitle(harfler) { kilitli = new Set(harfler || ''); yenile(); },
            kapat(evet) { kapali = evet !== false; yenile(); },
            girAcik(evet) { girAcikMi = evet !== false; yenile(); },
            dil(yeni) {
                const y = yeni === 'en' ? 'en' : 'tr';
                if (y === dil || bitti) return;
                dil = y; durum = {}; kilitli = new Set();
                harfleriKur();
            },
            yoket,
        };
    }

    return { kur, cevir, dagit, sutunSay, HARFLER, UNLU };
});
