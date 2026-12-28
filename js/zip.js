/* global ZipBul, HubIA, AudioManager, OyunGorsel */
/* exported Zip */
/* ============================================
   BİLNET OYUN - Ana sayfadaki sincap Zıp: "Ne oynamak istersin?"
   --------------------------------------------
   Çocuk oyun aramakla uğraşmaz: Zıp'a anlatır (yazar ya da resimli seçeneğe dokunur), Zıp uyan oyunları kart olarak
   dizer. Anlama işi js/zip-bul.js'te (tarayıcıda; yazılan hiçbir yere gönderilmez, saklanmaz).

     Zip.kur({ kartlar, yeni, kilitliRaf, seciliRaf(), oynanir(kart), goster(oyunlar | null) })   js/app.js çağırır
     Zip.temizle()   baştan sor: sonuç kalkar, raflar geri gelir

   Akış: sor → (sonuç çok ve yaş bilinmiyorsa "Kaç yaşındasın?") → kartlar. Tür sitede yoksa açıkça söyler, yakınını gösterir;
   anlamazsa hazır seçenek önerir; "Sen seç!" farklı bölümlerden dört oyun seçer. Yaş sayfasında yalnız o yaşın oyunları.
   Çizim: Blender kareleri (tools/blender/oyunlar/ana-sayfa.py → assets/images/oyun/ana-sayfa/). Kareler inene kadar
   duran resim görünür. Azaltılmış harekette ve Zıp ekranda değilken hareket yok. Stiller: css/zip.css
   ============================================ */

const Zip = (() => {
    const IK = 'assets/images/';
    // Hazır seçenekler (okuma bilmeyen çocuk resme dokunur). sor: ZipBul'a giden cümle
    const SECENEK = [
        { ad: 'Zıplamalı', sor: 'zıplamalı', ikon: IK + 'hub/zipla-topla-coop.svg' },
        { ad: 'Hayvanlı', sor: 'hayvanlı', ikon: IK + 'oyun/yapboz/grup-hayvan.svg' },
        { ad: 'Boyamalı', sor: 'boyamalı', ikon: IK + 'hub/sayilarla-boyama.svg' },
        { ad: 'Futbol', sor: 'futbol', ikon: IK + 'hub/penalti.svg' },
        { ad: 'Harfler', sor: 'harfler', ikon: IK + 'hub/harf-tanima.svg' },
        { ad: 'Sayılar', sor: 'sayılar', ikon: IK + 'categories/numbers.svg' },
        { ad: 'Bulmaca', sor: 'bulmaca', ikon: IK + 'categories/puzzles.svg' },
        { ad: 'Arkadaşımla', sor: 'arkadaşımla', ikon: IK + 'categories/online.svg' },
        { ad: 'Uzay', sor: 'uzay', ikon: IK + 'hub/yercekimi-yolculugu.svg' },
        { ad: 'Müzik', sor: 'müzik', ikon: IK + 'hub/ritim-kosusu.svg' },
        { ad: 'Sen seç!', sor: 'sen seç', ikon: IK + 'categories/new.svg', sen: true },
    ];
    const YAS_SOR = 4;                 // bundan çok sonuç varsa ve yaş bilinmiyorsa yaşı sorar
    const ORNEK = ['zıplamalı ve hayvanlı', 'arkadaşımla futbol', 'uzayda geçen', 'boyama yapmak istiyorum', 'balon patlatmalı'];

    // Hareketler: kare sayısı, saniyedeki kare, kaç tur sonra "dur"a dönsün (0: sürekli), azaltılmış harekette duran kare
    const HAREKET = {
        dur: { n: 12, hiz: 9, tur: 0, sabit: 0 }, selam: { n: 10, hiz: 11, tur: 2, sabit: 2 }, dinle: { n: 8, hiz: 7, tur: 0, sabit: 2 },
        buldu: { n: 8, hiz: 13, tur: 3, sabit: 3 }, bilemedi: { n: 6, hiz: 7, tur: 3, sabit: 2 },
    };
    const KARE = { en: 62, boy: 66, ax: 35, ay: 62 };      // çizim çerçevesi (tools/blender/oyunlar/ana-sayfa.py BOY / AYAK)
    const SELAM_ARA = 16000;                               // boşta: arada bir el sallar

    let A = null, el = {}, son = null, sonCumle = '', seciliYas = null;
    const $ = (id) => document.getElementById(id);
    const buyuk = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
    const dizi = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' ve ' + L[L.length - 1]);
    const cal = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok */ } };

    // ── Konuşma ──
    function soyle(soz, alt) {
        el.soz.textContent = soz;
        el.alt.textContent = alt || '';
    }
    function karsila() {
        soyle('Merhaba, ben Zıp! Ne oynamak istersin?', 'Bana anlat, sana uyan oyunları bulayım.');
        secenekler();
    }

    function cip(ad, ikon, tikla, alt) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'zip-cip';
        if (ikon) {
            const r = document.createElement('img');
            r.alt = ''; r.width = 28; r.height = 28; r.draggable = false; r.decoding = 'async';
            window.AssetLoader.resim(r, ikon);
            b.appendChild(r);
        }
        const s = document.createElement('span');
        s.textContent = ad;
        b.appendChild(s);
        if (alt) {
            const k = document.createElement('small');
            k.textContent = alt;
            b.appendChild(k);
        }
        b.addEventListener('click', tikla);
        return b;
    }
    function secenekler() {
        el.secenek.textContent = '';
        el.secenek.setAttribute('aria-label', 'Hazır seçenekler');
        for (const s of SECENEK) {
            // Yaş sayfasında o yaşta karşılığı olmayan seçenek çizilmez
            if (!s.sen && !ZipBul.ara(s.sor, A.kartlar, {}).oyunlar.length) continue;
            const b = cip(s.ad, s.ikon, () => { el.yazi.value = s.sen ? '' : s.sor; seciliYas = null; sor(s.sor); });
            if (s.sen) b.classList.add('zip-cip--sen');
            el.secenek.appendChild(b);
        }
        el.secenek.scrollLeft = 0;
    }
    function yasSor() {
        el.secenek.textContent = '';
        el.secenek.setAttribute('aria-label', 'Kaç yaşındasın?');
        for (const r of HubIA.shelves()) {
            if (!ZipBul.ara(sonCumle, A.kartlar, { yas: r.ages, yeni: A.yeni }).oyunlar.length) continue;
            el.secenek.appendChild(cip(r.label, null, () => { seciliYas = r; sor(sonCumle); }, r.yas + ' yaş'));
        }
        el.secenek.scrollLeft = 0;
    }

    // ── Soru ──
    function sor(cumle) {
        sonCumle = cumle;
        const raf = seciliYas || A.kilitliRaf || A.seciliRaf();
        const s = ZipBul.ara(cumle, A.kartlar, { yas: raf ? raf.ages : null, yeni: A.yeni });
        cal('tap');
        if (s.durum === 'bos') {
            soyle('Nasıl bir oyun istersin?', 'Bana yaz ya da aşağıdan birine dokun.');
            hareket('selam');
            el.yazi.focus();
            return;
        }
        if (s.durum === 'sohbet') {
            son = null;
            soyle('Ben sincap Zıp, seninle tanıştığıma sevindim!', 'Nasıl bir oyun istersin? Yaz ya da birine dokun.');
            secenekler();
            hareket('selam');
            A.goster(null);
            return;
        }
        // Kilitli ya da şu an açılamayan oyunlar sona (sıra korunur)
        const L = s.oyunlar.filter(A.oynanir).concat(s.oyunlar.filter((o) => !A.oynanir(o)));
        if (!L.length) {
            son = null;
            soyle('Hımm, bunu bulamadım.', 'Başka bir kelimeyle anlatır mısın? Ya da birine dokun.');
            secenekler();
            hareket('bilemedi');
            A.goster(null);
            return;
        }
        son = L;
        const n = L.length, ad = buyuk(dizi(s.adlar));
        const kilitli = L.some((o) => !A.oynanir(o) && !o.online);
        let soz, alt = kilitli ? 'Resmine dokun, oyun açılsın. Kilitli olanlar yıldız toplayınca açılır.' : 'Resmine dokun, oyun açılsın.';
        if (s.durum === 'sec') { soz = 'Senin için bunları seçtim!'; alt = 'Beğenmezsen "Sen seç!"e bir daha dokun.'; }
        else if (s.durum === 'yakin') soz = s.yokAd + ' oyunum yok ama bunları sevebilirsin!';
        else if (s.belirgin) soz = n === 1 ? 'Buldum! Bunu mu anlattın?' : 'Bunu mu anlattın? Benzerlerini de koydum.';   // "yuvarlak delik"
        else if (!ad) soz = n === 1 ? 'Buldum! İşte oyunun.' : n + ' oyun buldum!';
        else if (n === 1) soz = ad + ' bir oyun buldum!';
        else if (s.tam === n) soz = ad + ' ' + n + ' oyun buldum!';
        else soz = s.tam ? ad + ' oyunlar buldum!' : 'Hepsi bir arada yok ama bunlar yakın!';
        if (s.tahmin && ad) alt = 'Doğru anladım mı? Değilse bir daha yaz ya da birine dokun.';   // yazı çok yanlıştı
        const yasBilinmiyor = !raf && !s.yasSoylendi && n > YAS_SOR && s.durum === 'buldu' && !s.belirgin;
        if (yasBilinmiyor) { if (!s.tahmin) alt = 'Kaç yaşındasın? Söylersen sana göre seçerim.'; yasSor(); } else secenekler();
        soyle(soz, alt);
        hareket(s.durum === 'yakin' ? 'selam' : 'buldu');
        A.goster(L);
        // Telefonda klavye kapansın, sonuçlar görünsün
        if (window.matchMedia('(pointer: coarse)').matches) el.yazi.blur();
        const hub = $('hub');
        if (hub && hub.scrollTop > el.kok.offsetTop) hub.scrollTop = 0;
    }

    function temizle(odak) {
        if (!A) return;
        const vardi = !!son;
        son = null; seciliYas = null; sonCumle = '';
        el.yazi.value = '';
        karsila();
        hareket('dur');
        if (vardi) A.goster(null);
        if (odak) el.yazi.focus({ preventScroll: true });
    }

    // ── Canlandırma ── tek tuval, saat gibi ilerler; Zıp görünmüyorken durur
    let G = null, ctx = null, simdiki = 'dur', kare = 0, saat = 0, gorunur = false, sonSelam = 0, tepkiHazir = false;
    const ILK = { dur: 1, selam: 1 };                      // ilk inen sayfadaki hareketler (paket.json "zip")
    const azalt = window.matchMedia('(prefers-reduced-motion: reduce)');

    function ciz() {
        if (!ctx) return false;
        const t = el.tuval, o = Math.min(2, window.devicePixelRatio || 1), en = el.sahne.clientWidth;
        if (!en) return false;
        const w = Math.round(en * o), h = Math.round(w * KARE.boy / KARE.en), k = w / KARE.en;
        const ad = !tepkiHazir && !(simdiki in ILK) ? 'selam' : simdiki;      // tepki kareleri inmediyse eldekiyle
        const H = HAREKET[ad];
        if (t.width !== w) { t.width = w; t.height = h; } else ctx.clearRect(0, 0, w, h);
        return G.ciz(ctx, ad + '_' + (azalt.matches ? H.sabit : kare % H.n), KARE.ax * k, KARE.ay * k, k);
    }
    function adim() {
        clearTimeout(saat);
        if (!G || !gorunur || document.hidden) return;
        const H = HAREKET[simdiki];
        if (ciz()) { el.sahne.classList.add('canli'); el.sahne.dataset.poz = simdiki; }
        if (azalt.matches) return;
        saat = setTimeout(() => {
            kare += 1;
            if (kare >= H.n * (H.tur || 1)) {
                if (H.tur) hareket(document.activeElement === el.yazi ? 'dinle' : 'dur', true);
                else if (simdiki === 'dur' && Date.now() - sonSelam > SELAM_ARA) hareket('selam', true);
                kare = 0;
            }
            adim();
        }, 1000 / H.hiz);
    }
    function hareket(ad, icten) {
        if (ad === 'selam') sonSelam = Date.now();
        simdiki = ad; kare = 0;
        if (!icten) adim();
    }
    function sahneyiYukle() {
        if (typeof OyunGorsel === 'undefined' || !(window.OYUN_GORSEL || {})['ana-sayfa']) return;
        G = OyunGorsel.ac('ana-sayfa', { once: ['zip'] });
        G.hazir.then(() => {
            ctx = el.tuval.getContext('2d');
            if (simdiki === 'dur' && !son) hareket('selam'); else adim();
            G.yukle('zip_tepki').then(() => { tepkiHazir = true; }, () => {});
        }, () => { G = null; });                              // inmedi: duran resim kalır
    }

    function kur(ayar) {
        A = ayar;
        el = { kok: $('zip'), sahne: $('zip-sahne'), tuval: $('zip-tuval'), soz: $('zip-soz'), alt: $('zip-alt'), form: $('zip-form'), yazi: $('zip-yazi'), secenek: $('zip-secenek') };
        if (!el.kok || !el.form || !el.secenek) { A = null; return; }
        A.kartlar = A.kartlar.filter((k) => !k.comingSoon);
        el.kok.hidden = false;
        el.yazi.placeholder = 'örnek: ' + ORNEK[Math.floor(Math.random() * ORNEK.length)];
        karsila();

        el.form.addEventListener('submit', (e) => { e.preventDefault(); seciliYas = null; sor(el.yazi.value); });
        el.yazi.addEventListener('focus', () => { if (simdiki === 'dur' || simdiki === 'selam') hareket('dinle'); });
        el.yazi.addEventListener('blur', () => { if (simdiki === 'dinle') hareket('dur'); });
        el.sahne.addEventListener('click', () => {
            cal('tap');
            if (!son) soyle('Ben Zıp! Nasıl bir oyun istersin?', 'Bana yaz ya da aşağıdan birine dokun.');
            hareket('buldu');
        });

        // Kareler (436 KB) Zıp ekrana gelince iner: ?oyun= bağlantısıyla açılan oyunun resimlerinin önüne geçmez
        let istendi = false;
        const basla = () => {
            if (!gorunur || istendi) return;
            istendi = true;
            if (window.requestIdleCallback) requestIdleCallback(sahneyiYukle, { timeout: 2500 }); else setTimeout(sahneyiYukle, 600);
        };
        if ('IntersectionObserver' in window) {
            new IntersectionObserver((K) => {
                gorunur = K[K.length - 1].isIntersecting;
                if (document.readyState === 'complete') basla();
                adim();
            }).observe(el.sahne);
        } else gorunur = true;
        document.addEventListener('visibilitychange', adim);
        window.addEventListener('resize', () => { if (ctx) ciz(); });
        if (document.readyState === 'complete') basla(); else window.addEventListener('load', basla, { once: true });
    }

    return { kur, temizle, sonuc: () => son };
})();
document.getElementById("hub-grid").remove();
