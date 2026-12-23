/* ============================================
   Tuval — "Resmini Bilnet'e göndereyim mi?" (Çizim Kutusu'nun çocuk tarafı)
   --------------------------------------------
   Resim yalnız çocuk "Gönder"e basınca gider. Giden: { v, en, boy, hiz, p, k, t } — kareler, boy, hız ve sunucu saati.
   Ad, sınıf, hesap, cihaz numarası GÖNDERİLMEZ. Bu yüzden istek Firebase kitaplığıyla değil, kimliksiz tek bir POST ile
   gider: giriş yapmış çocuğun hesabı bağlantıya karışmaz, süre dolunca istek gerçekten kesilir (kitaplık, bağlantı
   gelince sonradan yollardı). Kurallar: database.rules.json "cizimler" (herkes ekler, yalnız yönetici okur ve siler).

     TuvalGonder.hazir()        → bool. false ise düğme gösterilmez (özellik kapalı: tuval-veri.js GONDERME_ACIK, Firebase yok, çevrimdışı, sahte veritabanı)
     TuvalGonder.uygun(kayit)   → 'tamam' | 'bos' | 'ayni' | 'sinir' | 'bozuk'. Kendiliğinden sorulacaksa önce buna bakılır
     TuvalGonder.sor({ kap, kayit, yazili }) → Promise<'gonderildi' | 'vazgecti' | 'silecek' | 'sinir' | 'hata'>   hiç reddetmez
        kayit: TuvalMotor.duzYaz(cizim). Önizleme de bu kayıttan çizilir: çocuk tam olarak giden resmi görür
        yazili: resme yazı ya da harf konmuş → önce "Adın yazıyor mu?" sorulur (okumayan çocuk için iki resimle). Bu bilgi GİTMEZ.
        'silecek': "Adım var, sileyim" dendi → oyun o resmi kâğıda açar, silgiyi seçer
   Sistem resme ad eklemez; ama resmin üstüne yazılan ad görünür. Bu yüzden uyarı vardır.
     TuvalGonder.kapat()        → açık pencereyi kapatır (oyunun destroy'u çağırır)

   Cihazda kalan (hiçbir yere gitmez): `tuval_gonderilen` = { g: gün, n: bugün giden, o: [gönderilen resimlerin özeti] }
   Sınırlar (günde 10, aynı resim bir kez) CİHAZDADIR; sunucu sayıyı sınırlayamaz. Stil: css/tuval-gonder.css
   ============================================ */
/* global Dialog, TuvalMotor */
(function () {
    'use strict';

    const GUNLUK = 10, SURE = 10000, BOS_PAY = 0.03, OZET_SAYISI = 200, ANAHTAR = 'tuval_gonderilen';
    const RESIM = '/assets/images/oyun/';
    const IKON = { gonder: 'kelime-kurtarma/kelime/ucak.svg', kalsin: 'kelime-kurtarma/kelime/ev.svg', cicek: 'kelime-kurtarma/kelime/cicek.svg', carpi: 'tuval/kapat.svg', tik: 'tuval/tamam.svg' };

    // ── Nereye ──
    /** Gönderme adresi ya da null. Adres SDK'nın kendi bağlantısından okunur: sahte veritabanında adres yoktur, istek çıkmaz. */
    function adres() {
        if (window.FIREBASE_OK !== true || navigator.onLine === false || !db) return null;
        let a = '';
        try { a = String(db.ref('cizimler').toString()); } catch (e) { return null; }
        return /^https:\/\/[a-z0-9.-]+\.(firebasedatabase\.app|firebaseio\.com)\/cizimler$/.test(a) ? a + '.json' : null;
    }
    const acikMi = () => !!(window.TuvalVeri && window.TuvalVeri.GONDERME_ACIK) || window.__tuvalGonderDene === true;     // ikincisi yalnız testler içindir
    const hazir = () => !!(acikMi() && window.TuvalMotor && window.fetch && window.AbortController && adres());

    // ── Cihazdaki defter ──
    let bellek = null;                                     // depo kapalıysa bu sayfa boyunca
    function bugun() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
    function defter() {
        let o = bellek;
        try { o = JSON.parse(localStorage.getItem(ANAHTAR)) || o; } catch (e) { /* depo kapalı ya da bozuk kayıt */ }
        const g = bugun(), ayni = o && o.g === g;
        return { g, n: ayni && o.n > 0 ? Math.floor(o.n) : 0, o: o && Array.isArray(o.o) ? o.o.filter((s) => typeof s === 'string') : [] };
    }
    function deftereYaz(kayit) {
        const d = defter();
        d.n++;
        d.o = d.o.concat(ozet(kayit)).slice(-OZET_SAYISI);
        bellek = d;
        try { localStorage.setItem(ANAHTAR, JSON.stringify(d)); } catch (e) { /* depo kapalı ya da dolu: bellekte durur */ }
    }
    /** Resmin kısa özeti (yalnız "bunu gönderdin mi" için; resme geri çevrilemez) */
    function ozet(k) {
        const s = k.en + 'x' + k.boy + '|' + k.p + '|' + k.k;
        let a = 0xdeadbeef, b = 0x41c6ce57;
        for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
        return (a >>> 0).toString(36) + (b >>> 0).toString(36);
    }
    /** Karelerin hepsinde tek renk (ya da boşluk) %97'den çoksa resim boş sayılır: boş kâğıt da, kovayla boyanmış düz kâğıt da */
    function bosMu(c) {
        return c.kareler.every((kare) => {
            const say = new Map();
            for (const r of kare) say.set(r, (say.get(r) || 0) + 1);
            return Math.max(...say.values()) > kare.length * (1 - BOS_PAY);
        });
    }
    function uygun(kayit) {
        const c = window.TuvalMotor ? TuvalMotor.duzOku(kayit) : null;
        if (!c) return 'bozuk';
        if (bosMu(c)) return 'bos';
        const d = defter();
        return d.o.includes(ozet(kayit)) ? 'ayni' : d.n >= GUNLUK ? 'sinir' : 'tamam';
    }

    // ── Gönderme ──
    async function yolla(kayit, kesici) {
        const a = adres();
        if (!a) return false;
        const saat = setTimeout(() => kesici.abort(), SURE);
        try {
            // Alanlar tek tek yazılır: kayıtta başka bir şey olsa da gitmez
            const govde = JSON.stringify({ v: 1, en: kayit.en, boy: kayit.boy, hiz: kayit.hiz, p: kayit.p, k: kayit.k, t: { '.sv': 'timestamp' } });
            const y = await fetch(a, { method: 'POST', body: govde, signal: kesici.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
            const s = y.ok ? await y.json() : null;        // okul süzgeci 200 ile kendi sayfasını döndürebilir: anahtar gelmediyse gitmemiştir
            if (s && typeof s.name === 'string') return true;
            console.warn('[Çizim Kutusu] resim alınmadı:', y.status);
        } catch (e) { console.warn('[Çizim Kutusu] gönderilemedi:', e && e.name); } finally { clearTimeout(saat); }
        return false;
    }

    // ── Pencere ──
    const METIN = {
        ad: { b: 'Resminde adın yazıyor mu?', y: 'Adını gönderme! Yazdıysan önce sil.' },
        soru: { b: 'Resmini Bilnet\'e göndereyim mi?', y: 'Bilnet\'teki görevliler bakacak. Beğenilen parçalar buradaki hazır resimlere eklenebilir.', u: 'Resme adını yazma. Yazdıysan önce sil.' },
        gidiyor: { b: 'Gönderiyorum…', y: 'Birazdan bitecek.' },
        gitti: { b: 'Resmin gitti!', y: 'Teşekkür ederim. Resmin sende de duruyor.' },
        hata: { b: 'Şu an gönderemedim', y: 'İnternet yavaş ya da kapalı olabilir. Resmin sende duruyor.' },
        bos: { b: 'Bu sayfa neredeyse boş', y: 'Biraz daha çiz, sonra gönderelim.' },
        ayni: { b: 'Bu resmi zaten gönderdin', y: 'Başka bir resim çizince onu da gönderebilirsin.' },
        sinir: { b: 'Bugünlük bu kadar', y: 'Bir günde en çok ' + GUNLUK + ' resim gönderebilirsin. Resmin sende duruyor.' },
    };
    let acik = null;                                       // { d, soz, kapan }

    function yap(etiket, sinif, metin) {
        const n = document.createElement(etiket);
        if (sinif) n.className = sinif;
        if (metin != null) n.textContent = metin;
        return n;
    }
    function resimle(yol, sinif) {
        const r = yap('img', sinif);
        r.alt = '';
        r.draggable = false;
        r.src = RESIM + yol;
        return r;
    }
    /** Kaydı kendi tuvaline çizer; canlandırmaysa oynatır. Dönen işlev durdurur. */
    function onizle(tuval, c) {
        const ctx = tuval.getContext('2d');
        tuval.width = c.en;
        tuval.height = c.boy;
        let no = 0;
        const ciz = () => {
            ctx.clearRect(0, 0, c.en, c.boy);
            c.kareler[no].forEach((r, i) => { if (r) { ctx.fillStyle = r; ctx.fillRect(i % c.en, Math.floor(i / c.en), 1, 1); } });
        };
        ciz();
        if (c.kareler.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
        const s = setInterval(() => { no = (no + 1) % c.kareler.length; ciz(); }, TuvalMotor.HIZLAR[c.hiz]);
        return () => clearInterval(s);
    }

    function sor(ayar) {
        if (acik) return acik.soz;
        const kayit = (ayar && ayar.kayit) || null;
        const c = window.TuvalMotor ? TuvalMotor.duzOku(kayit) : null;
        let sonuc = 'vazgecti', kesici = null, dur = () => {};

        const d = yap('dialog', 'dialog tg-pencere');
        d.setAttribute('aria-labelledby', 'tg-baslik');
        d.setAttribute('aria-describedby', 'tg-yazi');
        const kart = yap('div', 'tg-kart'), ust = yap('div', 'tg-ust'), alt = yap('div', 'tg-alt');
        ust.append(yap('span', 'tg-zip'));                 // Zıp: resmi css/tuval-gonder.css'te, süstür
        if (c) {
            const tuval = yap('canvas', 'tg-resim');
            tuval.setAttribute('role', 'img');
            tuval.setAttribute('aria-label', 'Çizdiğin resim');
            tuval.style.aspectRatio = c.en + ' / ' + c.boy;
            ust.append(tuval);
            dur = onizle(tuval, c);
        }
        const baslik = yap('h2', 'tg-baslik');
        baslik.id = 'tg-baslik';
        baslik.tabIndex = -1;                              // odak başlıkta başlar: Enter'a basan yanlışlıkla göndermez, okuyucu soruyu okur
        const yazi = yap('div', 'tg-yazi');
        yazi.id = 'tg-yazi';
        const dugmeler = yap('div', 'tg-dugmeler');
        alt.append(baslik, yazi, dugmeler);
        kart.append(ust, alt);
        d.append(kart);

        const dugme = (metin, ikon, is) => {
            const b = yap('button', 'tg-dugme');
            b.type = 'button';
            if (ikon) b.append(resimle(ikon, 'tg-ikon'));
            b.append(yap('span', '', metin));
            b.addEventListener('click', is);
            return b;
        };
        const kapan = () => Dialog.close(d);
        /** Büyük resimli düğme: birinin üstünde "ADIM" yazar ve çarpı vardır, ötekinde yalnız resim ve tik */
        const adKarti = (metin, yazili, is) => {
            const b = dugme(metin, null, is), s = yap('span', 'tg-ornek' + (yazili ? ' yazili' : ''));
            if (yazili) {
                const p = TuvalMotor.yazi('ADIM', TuvalMotor.renk('#1f1f2b'), 99), t = yap('canvas'), x = t.getContext('2d');
                t.width = p.en; t.height = p.boy;
                p.px.forEach((v, i) => { if (v) x.fillRect(i % p.en, Math.floor(i / p.en), 1, 1); });
                s.append(t);
            }
            s.append(resimle(IKON.cicek, 'tg-cicek'), resimle(yazili ? IKON.carpi : IKON.tik, 'tg-isaret'));
            b.prepend(s);
            return b;
        };
        function ekran(ad) {
            const m = METIN[ad];
            d.dataset.ekran = ad;
            baslik.textContent = m.b;
            yazi.textContent = '';
            yazi.append(yap('p', '', m.y));
            if (m.u) yazi.append(yap('p', 'tg-uyari', m.u));
            dugmeler.textContent = '';
            dugmeler.classList.toggle('tg-kartlar', ad === 'ad');
            if (ad === 'ad') dugmeler.append(adKarti('Adım var, sileyim', true, () => { sonuc = 'silecek'; kapan(); }), adKarti('Adım yok', false, () => ekran('soru')));
            else if (ad === 'soru') dugmeler.append(dugme('Bende kalsın', IKON.kalsin, kapan), dugme('Gönder', IKON.gonder, gonder));
            else if (ad === 'hata' && c) dugmeler.append(dugme('Bende kalsın', IKON.kalsin, kapan), dugme('Tekrar dene', IKON.gonder, gonder));
            else dugmeler.append(dugme(ad === 'gidiyor' ? 'Vazgeç' : 'Tamam', null, kapan));
            if (Dialog.isOpen(d)) baslik.focus({ preventScroll: true });
        }
        async function gonder() {
            if (kesici) return;                            // çift dokunma
            const buIstek = kesici = new AbortController();
            sonuc = 'vazgecti';
            ekran('gidiyor');
            const gitti = await yolla(kayit, buIstek);
            if (gitti) deftereYaz(kayit);                  // pencere bu arada kapandıysa da resim gitmiştir
            if (kesici !== buIstek) return;
            kesici = null;
            sonuc = gitti ? 'gonderildi' : 'hata';
            ekran(gitti ? 'gitti' : 'hata');
        }

        // Oyunun kısayol ve çizim dinleyicileri pencerenin arkasında çalışmasın
        for (const t of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart', 'touchmove']) d.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
        // Tam ekranda Tab kapalıdır (js/tam-ekran.js): düğmeler arasında oklarla da gezilir
        d.addEventListener('keydown', (e) => {
            const yon = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!yon) return;
            const L = [...dugmeler.children], i = L.indexOf(document.activeElement);
            L[i < 0 ? (yon > 0 ? 0 : L.length - 1) : (i + yon + L.length) % L.length].focus();
        });

        const durum = c ? uygun(kayit) : 'bozuk';
        const ilk = !c || !hazir() ? 'hata' : durum === 'tamam' ? 'soru' : durum;
        if (ilk === 'hata') sonuc = 'hata';
        else if (ilk === 'ayni' || ilk === 'sinir') sonuc = 'sinir';
        ekran(ilk === 'soru' && ayar.yazili ? 'ad' : ilk);

        const soz = new Promise((tamam) => {
            document.body.append(d);
            const gerigit = () => kapan();
            window.addEventListener('popstate', gerigit);
            const bitir = () => {
                if (kesici) { const k = kesici; kesici = null; k.abort(); }
                dur();
                window.removeEventListener('popstate', gerigit);
                acik = null;
                d.remove();
                tamam(sonuc);
            };
            acik = { d, kapan };
            Dialog.open(d, { initialFocus: baslik, onClose: bitir });
        });
        if (acik) acik.soz = soz;
        return soz;
    }

    window.TuvalGonder = { hazir, uygun, sor, kapat: () => { if (acik) acik.kapan(); } };
})();
