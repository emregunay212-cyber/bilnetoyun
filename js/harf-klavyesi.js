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
   k.olc()            kabın yeni enine HEMEN yerleşir. Boy değişimini klavye kendi de görür ama bir sonraki karede: yerleşimi kendisi
                      değiştiren oyun (ekran dönünce) çağırırsa yavaş aygıtta tuşlar o arada taşmaz
   Kap belgeden çıkarsa klavye kendini kapatır. Ses çalmaz, aygıtın kendi klavyesini açmaz.

   Tuşlarda data-harf ("A", "Sil", "Gir", "Bosluk"), ünlülerde ek data-unlu. Yerleşim kabın enine bakar:
   380'den dar 6 sütun, 540'tan dar 8, geniş 11. 6 sütunda 44 px tuş için kap en az 284 px olmalı.
   Parmak: harf BASINCA yazılır, her parmak ayrı izlenir (tableti tutan başparmak ötekini durdurmaz). Parmak kalkmadan ekran
   değişirse kalkışın click'i yeni ekrana düşmez: basışı işleyen klavye onu bir kez yutar, yoket() edilmiş olsa da.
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
    const CLICK_MS = 400;        // parmak kalktıktan sonra bu süre içinde gelen click o basışındır
    const PARLA_MS = 110;        // gerçek klavyede basılan harfin ekrandaki tuşu bu kadar basılı görünür

    /** Harf, İngilizce düzendeki yerinden mi geldi? false: Türkçe F ya da başka düzen (orada nokta tuşu Ç değildir); null: bu tuştan anlaşılmaz */
    function ingilizceYer(e) {
        const h = String(e.key || '').toUpperCase(), yer = /^Key([A-Z])$/.exec(e.code || '');
        if (yer) return !/^[A-ZÇĞİÖŞÜ]$/.test(h) ? null : yer[1] !== h ? false : /[LP]/.test(h) ? null : true;      // L ve P iki düzende de aynı yerde
        return e.code && /^[A-HJ-Z]$/.test(h) ? false : null;                                                      // I değil: Türkçe Q'da i, kesme işaretinin yerindedir
    }
    let konumdan = true;         // noktalama tuşları yerine göre Türkçe harf sayılsın mı: son yazılan harfin yeri belirler

    /** Gerçek klavye olayı → 'A'…'Z' | 'Sil' | 'Gir' | 'Bosluk' | null */
    function cevir(e, dil, yereBak = true) {
        if (e.key === 'Enter') return 'Gir';
        if (e.key === 'Backspace') return 'Sil';
        if (e.key === ' ') return 'Bosluk';
        const k = String(e.key || '').normalize('NFC');
        if (Array.from(k).length !== 1) return null;
        if (dil === 'en') {
            const h = /[iıİI]/.test(k) ? 'I' : k.toUpperCase();
            return HARFLER.en.includes(h) ? h : null;
        }
        if (NOKTALAMA.includes(k)) return (yereBak && KONUM[e.code]) || null;
        const b = k.toLocaleUpperCase('tr'), h = SAPKA[b] || b;
        return HARFLER.tr.includes(h) ? h : null;
    }

    /** Harflerden sonra gelen tuşların (Sil, Boşluk, Gir) kaplayacağı göz sayısı. enAz: her tuşun yazısının istediği göz ya da yalnız tuş sayısı.
        Son harf sırasına sığmayan tuş yeni sıra açar; sıralar boşluksuz dolar. Döner: { sira, ek: [göz…] } */
    function dagit(harfSay, sutun, enAz) {
        let kalan = (Array.isArray(enAz) ? enAz : Array(enAz || 0).fill(1)).map((g) => Math.min(g, sutun));
        let sira = Math.ceil(harfSay / sutun), bos = sira * sutun - harfSay;
        const ek = [];
        while (kalan.length) {
            const goz = [];
            let dolu = 0;
            while (kalan.length > goz.length && dolu + kalan[goz.length] <= bos) { dolu += kalan[goz.length]; goz.push(kalan[goz.length]); }
            if (goz.length) for (; dolu < bos; dolu++) goz[goz.lastIndexOf(Math.min(...goz))]++;      // artan göz en dar tuşa, eşitse sondakine
            ek.push(...goz);
            kalan = kalan.slice(goz.length);
            if (kalan.length) { sira++; bos = sutun; }
        }
        return { sira, ek };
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

    /* ---- basışın ardından gelen click ----
       Harf basınca yazılır, ekran da basınca değişebilir ("Gönder"). Parmak kalkınca tarayıcı click'i o anda altta ne varsa ona yollar:
       yeni ekranın düğmesine ya da tuşuna basılmış sayılırdı. Klavyede başlayan basışın click'i klavyenin dışına düşerse yutulur. */
    const basislar = new Map();             // pointerId → { yer: [klavyenin öğeleri], tus, kalkti: saat | 0, eski: araya başka basış girdi mi }
    let izleniyor = false;
    const eskiyi = () => basislar.forEach((x, no) => { if (x.kalkti && Date.now() - x.kalkti > CLICK_MS) basislar.delete(no); });
    function basisIzle(no, yer, tus) {
        eskiyi();
        basislar.set(no, { yer, tus, kalkti: 0, eski: false });
        if (izleniyor) return;
        izleniyor = true;
        window.addEventListener('pointerdown', (e) => { basislar.delete(e.pointerId); basislar.forEach((x) => { x.eski = true; }); }, true);
        window.addEventListener('pointerup', (e) => { const x = basislar.get(e.pointerId); if (x) x.kalkti = Date.now(); }, true);
        window.addEventListener('pointercancel', (e) => { basislar.delete(e.pointerId); }, true);       // iptal edilen basıştan click gelmez
        for (const t of ['mousedown', 'mouseup', 'click']) window.addEventListener(t, basisYut, true);
    }
    function basisYut(e) {
        if (!basislar.size) return;
        eskiyi();
        // Fare olaylarında parmak numarası yoktur, WebKit'in dokunuş click'inde başkadır (1): araya başka basış girmemişse son basışındır
        const no = basislar.has(e.pointerId) ? e.pointerId : Array.from(basislar.keys()).find((k) => !basislar.get(k).eski), x = basislar.get(no);
        if (!x) return;
        if (e.type === 'click') {
            // detail 0: ekran okuyucu ya da klavye bastı, geçer. Basış ile click'i bir arada üreten okuyucuda harf basışta yazılmıştır
            if (!e.detail && !(x.kalkti && Date.now() - x.kalkti < 50 && x.tus.contains(e.target))) return;
            basislar.delete(no);
            if (!e.detail) { e.stopImmediatePropagation(); return; }
        }
        if (x.yer.some((y) => y.isConnected && y.contains(e.target))) return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }

    function kur(kap, ayar) {
        const A = ayar || {}, P3 = () => kok.HarfIpucu;
        let dil = A.dil === 'en' ? 'en' : 'tr';
        let durum = {}, okunus = {}, kilitli = new Set(), kapali = false, girAcikMi = true, bitti = false, sutun = 0, yerlesim = '';
        let tuslar = [];                    // ekrandaki sırasıyla düğmeler (girKabi'ndaki dahil değil)
        let durak = null;                   // Tab ile girilince odak alan tuş
        let sekmeyle = false;               // son odak Tab ile mi geldi (öyleyse Enter o düğmenindir)
        let bagliydi = false;               // belgeye takıldı mı: takılıp çıkarılan klavye kendini kapatır
        const inen = new Map();             // pointerId → basılı parmak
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
        const yer = girDugme && A.girKabi ? [izgara, girDugme] : [izgara];       // tuşların durduğu öğeler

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
            yerlesim = '';
            boyla();
            yenile();
        }
        /** Yazı kaç göze sığar: iki yanında 4'er px kalır, tuş komşusuna taşmaz */
        function gozSay(b, s, ara) {
            const goz = (govde.clientWidth - (s - 1) * ara) / s;
            if (!(goz > 0) || !document.createRange) return 1;
            const r = document.createRange();
            r.selectNodeContents(b);
            return Math.max(1, Math.ceil((r.getBoundingClientRect().width + 8 + ara) / (goz + ara)));
        }
        /** Yalnız sütun sayısı ve tuşların kapladığı göz değişir; düğmeler yerinde kalır (basılı parmak düşmesin) */
        function boyla() {
            const s = sutunSay(govde.clientWidth), ara = s === 11 ? 5 : 4, n = HARFLER[dil].length, ekler = tuslar.slice(n);
            const D = dagit(n, s, ekler.map((b) => gozSay(b, s, ara))), yeni = s + ' ' + D.ek;
            if (yeni === yerlesim) return;
            yerlesim = yeni;
            sutun = s;
            izgara.style.setProperty('--hk-sutun', String(s));
            izgara.style.setProperty('--hk-sira', String(D.sira));
            izgara.style.setProperty('--hk-ara', ara + 'px');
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
            basisIzle(e.pointerId, yer, b);
            if (acikMi(b.dataset.harf)) b.classList.add('hk-basili');
            yaz(b.dataset.harf, 'ekran');
        }
        function kalkti(e) {
            const b = inen.get(e.pointerId);
            if (!b) return;
            inen.delete(e.pointerId);
            if (!Array.from(inen.values()).includes(b)) b.classList.remove('hk-basili');
        }
        // Click yazmaz: bu klavyede başlayan basışın harfi basınca yazıldı, başka ekranda başlamış basış ise bu klavyenin değildir.
        // Yalnız basışsız click (detail 0) yazar: ekran okuyucu, odaktaki tuşta Enter ve boşluk
        function tiklandi(e) {
            const b = !e.detail && e.target.closest && e.target.closest('[data-harf]');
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
            const duzen = ingilizceYer(e);
            if (duzen !== null) konumdan = duzen;
            const odak = document.activeElement;
            if (odak && odak.matches && odak.matches(YAZI)) return;
            const ad = cevir(e, dil, konumdan);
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
        for (const el of yer) {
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
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!bitti) boyla(); });      // yazı tipi inince yazıların eni değişir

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
            olc() { if (!bitti && govde.isConnected) boyla(); },
            yoket,
        };
    }

    return { kur, cevir, ingilizceYer, dagit, sutunSay, HARFLER, UNLU };
});
