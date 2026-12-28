/* global HubIA, Dialog */   /* js/hub-ia.js, js/dialog.js — eslint.config.js listesine eklenene kadar (config-protection hook) */
/* exported Ogretmen */
/* ============================================
   BİLNET OYUN - Öğretmen kapısı + öğretmen ayarları
   --------------------------------------------
   İki iş:
     1. Şifre kapısı — "Öğretmen görünümü" anahtarı açılırken şifre sorar. Şifreyi yönetici, yönetim panelinde
        (admin.html) belirler; RTDB `/adminConfig/teacher` = { v, alg, iter, salt, hash, at } olarak durur
        (şifrenin kendisi hiçbir yere yazılmaz: PBKDF2-SHA256 türevi). Kayıt yoksa anahtar eskisi gibi şifresiz açılır.
        Doğru şifre girilen cihazda görünüm açık kalır (`localStorage bo_teacher_k` = türev); anahtar KAPATILINCA
        silinir → yeniden açmak yine şifre ister (ortak cihazda öğrenci açamasın). Şifre değişince eski türev tutmaz.
        Kayıt cihazda da saklanır (`bo_teacher_gate`): açılış anında ve çevrimdışıyken kapı yerinde dursun.
        SINIR: bu bir çocuk kapısıdır, güvenlik sınırı DEĞİL — denetim tarayıcıda yapılır, /adminConfig herkese
        okunur (türev + tuz açıktır). Öğretmen görünümü yalnız kazanım/süre, ders çipleri, arama ve bağlantı
        penceresini açar; gizli veri korumaz. Yönetim panelindeki uyarı: başka yerde kullanılan şifre yazılmaz.
     2. Öğretmen ayarları penceresi — yaş sayfalarının (/anaokulu/ …; tools/build-catalog.js) bağlantıları,
        her biri "Kopyala" düğmesiyle: öğrenciye gönderilen bağlantı yalnız o yaşın oyunlarını açar.
   Yönetim paneli (js/admin.js) yalnız kayitUret / gecerli / EN_AZ kullanır (Dialog ve HubIA orada yüklü değil).
   ============================================ */

const Ogretmen = (() => {
    const GATE_KEY = 'bo_teacher_gate';
    const UNLOCK_KEY = 'bo_teacher_k';
    const ALG = 'PBKDF2-SHA256';
    const ITER = 150000;        // yeni kayıtlar; okunan kayıt kendi iter değerini taşır
    const ITER_MIN = 10000;
    const ITER_MAX = 2000000;   // bozuk/kötü kayıt tarayıcıyı kilitlemesin
    const EN_AZ = 6;            // şifre en az kaç karakter (yönetim paneli)
    const EN_COK = 64;
    const B64 = /^[A-Za-z0-9+/]{16,128}={0,2}$/;
    const YANLIS_SINIR = 3;     // bu kadar yanlıştan sonra her yanlış denemenin ardından bekleme
    const BEKLE_MS = 5000;

    function oku(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
    function yaz(key, value) {
        try {
            if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
        } catch (e) { /* depolama kapalı: kapı yalnız bu oturumda */ }
    }

    // ── Türev (PBKDF2-SHA256, WebCrypto) ──
    function kriptoVar() {
        return typeof crypto !== 'undefined' && !!crypto.subtle && typeof TextEncoder !== 'undefined';
    }
    function b64(bytes) {
        let s = '';
        for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
        return btoa(s);
    }
    function unb64(str) {
        const s = atob(str);
        const out = new Uint8Array(s.length);
        for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
        return out;
    }
    // NFC: aynı harf farklı klavyede ayrık (ş = s + U+0327) gelse de aynı türev
    async function turet(sifre, tuz, iter) {
        const ham = new TextEncoder().encode(String(sifre).normalize('NFC'));
        const anahtar = await crypto.subtle.importKey('raw', ham, 'PBKDF2', false, ['deriveBits']);
        const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: iter }, anahtar, 256);
        return b64(new Uint8Array(bit));
    }
    // Yeni kayıt (yönetim paneli): rastgele 16 baytlık tuz
    async function kayitUret(sifre) {
        const tuz = crypto.getRandomValues(new Uint8Array(16));
        return { v: 1, alg: ALG, iter: ITER, salt: b64(tuz), hash: await turet(sifre, tuz, ITER) };
    }
    // Kayıt biçimi: dışarıdan (RTDB / localStorage) gelen veri — tanımadığımız biçim kapı sayılmaz
    function gecerli(g) {
        return !!g && typeof g === 'object' && g.v === 1 && g.alg === ALG &&
            Number.isInteger(g.iter) && g.iter >= ITER_MIN && g.iter <= ITER_MAX &&
            typeof g.salt === 'string' && B64.test(g.salt) && typeof g.hash === 'string' && B64.test(g.hash);
    }
    function sade(g) { return { v: g.v, alg: g.alg, iter: g.iter, salt: g.salt, hash: g.hash }; }

    // ── Kapı durumu ──
    let kapi = (() => {
        try { const g = JSON.parse(oku(GATE_KEY)); return gecerli(g) ? sade(g) : null; } catch (e) { return null; }
    })();

    // /adminConfig geldi: teacher alanı (yoksa kapı kalkar). Çevrimdışıyken çağrılmaz → cihazdaki kopya geçerli kalır.
    function kapiYaz(ham) {
        kapi = gecerli(ham) ? sade(ham) : null;
        yaz(GATE_KEY, kapi ? JSON.stringify(kapi) : null);
        if (!kapi) yaz(UNLOCK_KEY, null);
    }
    function kapiVar() { return !!kapi; }
    // Bu cihazda görünüm açık kalabilir mi? (kapı yoksa evet; varsa girilmiş doğru şifrenin türevi tutmalı)
    function acik() { return !kapi || oku(UNLOCK_KEY) === kapi.hash; }
    function kilitle() { yaz(UNLOCK_KEY, null); }
    async function dene(sifre) {
        if (!kapi) return true;
        const h = await turet(sifre, unb64(kapi.salt), kapi.iter);
        if (h !== kapi.hash) return false;
        yaz(UNLOCK_KEY, h);
        return true;
    }

    // ── Küçük DOM yardımcısı (innerHTML yok) ──
    function yap(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
    }

    // ── Şifre penceresi ──
    let sifreEl = null;
    let yanlis = 0;
    let bekleBitis = 0;         // bu ana kadar yeni deneme alınmaz (pencere kapatılıp açılsa da)
    function sifrePenceresi() {
        if (sifreEl) return sifreEl;
        const d = yap('dialog', 'dialog ogr-pencere');
        d.setAttribute('aria-labelledby', 'ogr-sifre-baslik');
        const kart = yap('form', 'ogr-kart');
        kart.noValidate = true;
        const baslik = yap('h2', 'ogr-baslik', 'Öğretmen girişi');
        baslik.id = 'ogr-sifre-baslik';
        const yazi = yap('p', 'ogr-yazi', 'Öğretmen görünümünü açmak için şifreyi yaz.');
        const etiket = yap('label', 'ogr-etiket', 'Şifre');
        etiket.htmlFor = 'ogr-sifre';
        const giris = yap('input', 'ogr-giris');
        giris.id = 'ogr-sifre';
        giris.type = 'password';
        giris.maxLength = EN_COK;
        giris.autocomplete = 'off';
        giris.setAttribute('autocapitalize', 'none');
        giris.setAttribute('autocorrect', 'off');
        giris.spellcheck = false;
        giris.setAttribute('enterkeyhint', 'go');
        giris.setAttribute('aria-describedby', 'ogr-sifre-hata');
        const hata = yap('p', 'ogr-hata');
        hata.id = 'ogr-sifre-hata';
        hata.setAttribute('role', 'alert');
        const dugmeler = yap('div', 'ogr-dugmeler');
        const vazgec = yap('button', 'ogr-btn ogr-btn--ikincil', 'Vazgeç');
        vazgec.type = 'button';
        const gir = yap('button', 'ogr-btn', 'Giriş');
        gir.type = 'submit';
        dugmeler.append(vazgec, gir);
        kart.append(baslik, yazi, etiket, giris, hata, dugmeler);
        d.appendChild(kart);
        document.body.appendChild(d);
        d._kart = kart; d._giris = giris; d._hata = hata; d._gir = gir; d._vazgec = vazgec;
        sifreEl = d;
        return d;
    }

    // Şifre sor: doğruysa true. Kapı yoksa sormadan true. evt: anahtarı etkinleştiren olay (klavyeyse animasyonsuz).
    function sor(evt) {
        if (!kapi) return Promise.resolve(true);
        return new Promise((resolve) => {
            const d = sifrePenceresi();
            let sonuc = false;
            let mesgul = false;
            d._giris.value = '';
            d._hata.textContent = kriptoVar() ? '' : 'Bu tarayıcı şifreyi denetleyemiyor. Güncel bir tarayıcıyla dene.';
            d._gir.disabled = !kriptoVar();
            d._giris.removeAttribute('aria-invalid');
            const hataYaz = (metin) => {
                d._hata.textContent = metin;
                d._giris.setAttribute('aria-invalid', 'true');
                d._giris.focus({ preventScroll: true });
                d._giris.select();
            };
            d._kart.onsubmit = async (e) => {
                e.preventDefault();
                if (mesgul || d._gir.disabled) return;
                const sifre = d._giris.value;
                if (!sifre) { hataYaz('Şifreyi yaz.'); return; }
                if (Date.now() < bekleBitis) { hataYaz('Çok deneme oldu. Biraz bekleyip tekrar dene.'); return; }
                mesgul = true;
                d._gir.disabled = true;
                let tamam = false;
                try { tamam = await dene(sifre); } catch (err) {
                    console.error('Öğretmen şifresi denetlenemedi:', err);
                    mesgul = false; d._gir.disabled = false;
                    hataYaz('Şifre denetlenemedi. Sayfayı yenileyip tekrar dene.');
                    return;
                }
                mesgul = false;
                d._gir.disabled = false;
                if (tamam) { yanlis = 0; sonuc = true; Dialog.close(d); return; }
                yanlis++;
                if (yanlis >= YANLIS_SINIR) {
                    bekleBitis = Date.now() + BEKLE_MS;
                    hataYaz('Şifre yanlış. Biraz bekleyip tekrar dene.');
                } else {
                    hataYaz('Şifre yanlış. Tekrar dene.');
                }
            };
            d._vazgec.onclick = () => Dialog.close(d);
            Dialog.open(d, {
                initialFocus: d._giris, returnFocus: evt?.currentTarget || undefined,
                animate: !Dialog.fromKeyboard(evt),
                onClose: () => { d._giris.value = ''; resolve(sonuc); },
            });
        });
    }

    // ── Öğretmen ayarları: yaş sayfası bağlantıları ──
    // kap: yedek yolun geçici alanı buraya eklenir (açık pencere varsa onun içi; yoksa document.body)
    async function kopyala(metin, kap) {
        try {
            if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(metin); return true; }
        } catch (e) { /* izin yok / odak yok → eski yol */ }
        try {
            const ta = yap('textarea', 'sr-only');
            ta.value = metin;
            ta.setAttribute('readonly', '');
            ta.setAttribute('aria-hidden', 'true');
            ta.tabIndex = -1;
            kap.appendChild(ta);          // pencerenin içinde: dışarısı inert, seçilemez
            ta.select();
            const tamam = document.execCommand('copy');
            ta.remove();
            return tamam;
        } catch (e) { return false; }
    }

    let ayarEl = null;
    function ayarPenceresi() {
        if (ayarEl) return ayarEl;
        const d = yap('dialog', 'dialog ogr-pencere');
        d.setAttribute('aria-labelledby', 'ogr-ayar-baslik');
        const kart = yap('div', 'ogr-kart ogr-kart--genis');
        const ust = yap('div', 'ogr-ust');
        const baslik = yap('h2', 'ogr-baslik', 'Öğretmen ayarları');
        baslik.id = 'ogr-ayar-baslik';
        const kapat = yap('button', 'ogr-btn ogr-btn--ikincil ogr-btn--kucuk', 'Kapat');
        kapat.type = 'button';
        kapat.addEventListener('click', () => Dialog.close(d));
        ust.append(baslik, kapat);
        const alt = yap('h3', 'ogr-alt-baslik', 'Öğrenci bağlantıları');
        const yazi = yap('p', 'ogr-yazi', 'Bağlantıyı açan öğrenci yalnız o yaşın oyunlarını görür. Kopyala, sınıf grubuna yapıştır.');
        const liste = yap('ul', 'ogr-liste');
        const durum = yap('p', 'sr-only');
        durum.setAttribute('role', 'status');
        HubIA.shelves().forEach((raf) => {
            const adres = HubIA.shelfLink(raf);
            const satir = yap('li', 'ogr-satir');
            satir.dataset.raf = raf.id;
            const ad = yap('span', 'ogr-satir-ad', raf.label);
            ad.appendChild(yap('span', 'ogr-satir-yas', raf.yas + ' yaş'));
            const url = yap('a', 'ogr-satir-url', adres.replace(/^https?:\/\//, ''));
            url.href = adres;
            url.target = '_blank';
            url.rel = 'noopener';
            const btn = yap('button', 'ogr-btn ogr-btn--kucuk ogr-kopyala', 'Kopyala');
            btn.type = 'button';
            btn.setAttribute('aria-label', raf.label + ' bağlantısını kopyala');
            let geri = 0;
            btn.addEventListener('click', async () => {
                const tamam = await kopyala(adres, kart);
                clearTimeout(geri);
                btn.textContent = tamam ? 'Kopyalandı' : 'Kopyalanamadı';
                btn.classList.toggle('ogr-kopyala--tamam', tamam);
                durum.textContent = tamam
                    ? raf.label + ' bağlantısı kopyalandı.'
                    : 'Bağlantı kopyalanamadı. Adresi seçip elle kopyala.';
                if (!tamam) {                       // elle kopyalama: adresi seçili bırak
                    try { const r = document.createRange(); r.selectNodeContents(url); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* seçim yok */ }
                }
                geri = setTimeout(() => { btn.textContent = 'Kopyala'; btn.classList.remove('ogr-kopyala--tamam'); }, 2000);
            });
            satir.append(ad, url, btn);
            liste.appendChild(satir);
        });
        kart.append(ust, alt, yazi, liste, durum);
        d.appendChild(kart);
        document.body.appendChild(d);
        d._kapat = kapat;
        ayarEl = d;
        return d;
    }
    function ayarlar(evt) {
        const d = ayarPenceresi();
        Dialog.open(d, { initialFocus: d._kapat, returnFocus: evt?.currentTarget || undefined, animate: !Dialog.fromKeyboard(evt) });
    }

    return { EN_AZ, EN_COK, GATE_KEY, UNLOCK_KEY, kriptoVar, kayitUret, gecerli, kapiYaz, kapiVar, acik, kilitle, sor, ayarlar, kopyala };
})();
