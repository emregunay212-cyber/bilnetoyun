/* ============================================
   KELİME TAHMİN · "Karşı Balkonlar" (ekran)
   --------------------------------------------
   Yazılan harf saksıya ekilir: çiçek = harf yerinde, tomurcuk = harf var ama yeri başka, boş toprak = bu harf yok.
   İki kullanım, tek sahne:
     çevrim içi    Lobby → init(alan, GAME_START verisi). Kural js/multiplayer.js'te; burası yalnız olayları gösterir.
     Zıp'la oyna   Lobby menüsündeki düğme → init(alan, { yalniz: true, bolum }). Ağ yok; kural kelime-tahmin-motor.js'te.
   LobiEk['kelime-tahmin'] lobinin iki ekranını giydirir: menu (iki balkon, bölümler) ve yazma (kelimeni sakla).
   Yerleşim: kt-genis (iki balkon yan yana), kt-dik (telefon), kt-yatik (yatay telefon); boyla() seçer ve saksı boyunu ölçer.
   Resim inmezse etiketin rengi ve işareti yeter: oyun düz şekillerle oynanır (kökte kt-resimsiz).
   ============================================ */
/* global OyunGorsel */
const KelimeTahmin = (() => {
    'use strict';
    const id = 'kelime-tahmin';
    const K = () => window.KelimeTahminMotor;
    const ADIM = 110;                 // harflerin açılma arası (ms)
    const GEC_MS = 6000;              // sonuç ekranı bu kadar sonra kendiliğinden geçer
    const DUZ = 50;                   // bundan küçük raf saksısı resimsiz çizilir (css .kt-duz)
    const CIFT_MS = 450;              // çift dokunuşun ikincisi en geç bu kadar sonra gelir
    const BEKLE_MS = 45000;           // rakip bu kadar düşünürse çocuğa çıkabileceği söylenir
    const sade = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

    let kap = null;                   // oyun alanı
    let S = null;                     // çizili sahne
    let T = null;                     // Zıp'la oynanan bölüm
    let gorselSeti = null;
    let donusSaati = null;
    let sonBasis = null;              // son dokunuş: { id, t, r (bastığı düğmenin yeri) }
    const saatler = new Set(), birak = [];
    const cikan = [];                 // bu oturumda çıkan kelimeler yinelenmez

    /* ---- küçük yardımcılar ---- */
    function el(tur, sinif, yazi) {
        const e = document.createElement(tur);
        if (sinif) e.className = sinif;
        if (yazi !== undefined) e.textContent = yazi;
        if (tur === 'button') e.type = 'button';
        return e;
    }
    function bekle(ms, f) {
        const s = setTimeout(() => { saatler.delete(s); f(); }, ms);
        saatler.add(s);
        return s;
    }
    function salla(e) { e.classList.remove('kt-salla'); void e.offsetWidth; e.classList.add('kt-salla'); }
    const vazgec = (s) => { clearTimeout(s); saatler.delete(s); };
    const cal = (ses) => { try { AudioManager.play(ses); } catch (e) { /* ses yoksa oyun sürer */ } };
    /** Ekran değişirken: bekleyen saatler, klavye ve gözcü kapanır */
    function temizle() {
        saatler.forEach((s) => clearTimeout(s));
        saatler.clear();
        clearTimeout(donusSaati);
        birak.splice(0).forEach((f) => f());
        S = null;
    }

    /* ---- kayıt ---- */
    const kayit = () => { let ham = null; try { ham = localStorage.getItem(K().ANAHTAR); } catch (e) { /* gizli kip */ } return K().kayitOku(ham); };
    const kaydet = (k) => { try { localStorage.setItem(K().ANAHTAR, JSON.stringify(k)); } catch (e) { /* dolu ya da kapalı depo: oyun sürer */ } };

    /* ---- resimler ---- */
    function gorsel() {
        if (!gorselSeti && window.OyunGorsel && window.OYUN_GORSEL && window.OYUN_GORSEL[id]) {
            gorselSeti = OyunGorsel.ac(id, { once: ['bitki', 'kisi'] });
            gorselSeti.hazir.catch(() => {});
        }
        return gorselSeti;
    }
    function resim(ad, boy, sinif) {
        const G = gorsel();
        if (!G || !G.var(ad)) return el('span', sinif);
        const c = G.oge(ad, boy, sinif);
        c.style.width = c.style.height = '';          // boyu css verir
        return c;
    }
    /** Dayanağı ayağında duran sincap; poz(ad) ile değişir. ters: aynalı (karşısındakine baksın) */
    function kisi(kim, ters) {
        const kok = el('div', 'kt-kisi' + (ters ? ' kt-ters' : ''));
        kok.setAttribute('aria-hidden', 'true');
        let simdi = '', saat = null;
        const poz = (ad, ms) => {
            if (saat) { vazgec(saat); saat = null; }
            if (ad !== simdi) {
                simdi = ad;
                kok.dataset.poz = ad;
                const G = gorsel(), tam = kim + '_' + ad, c = resim(tam, 170), o = G && G.olcu(tam);
                if (o) Object.assign(c.style, { left: (45 + o.x) / 0.9 + '%', top: (92 + o.y) / 0.94 + '%', width: o.w / 0.9 + '%', height: o.h / 0.94 + '%' });
                kok.replaceChildren(c);
            }
            if (ms) saat = bekle(ms, () => poz('dur'));
        };
        poz('dur');
        return { kok, poz };
    }
    const DUZEN = () => Math.floor(Math.random() * 6);

    /* ---- saksı ---- */
    /** Bir harflik saksı; işareti acSaksi koyar. ipucu: yazma saksısı, ağzında yeri bulunan harfin etiketi de durur */
    function saksi(harf, boy, ipucu) {
        const s = el('span', 'kt-saksi');
        s.append(resim('saksi_bos', boy, 'kt-kil'), el('span', 'kt-bitki'), ...(ipucu ? [el('span', 'kt-ipucu')] : []), el('b', 'kt-harf', harf || ''));
        return s;
    }
    function acSaksi(s, durum, cesit, boy, canli) {
        s.dataset.durum = durum;
        s.classList.toggle('kt-canli', !!canli);
        s.firstChild.replaceWith(resim('saksi_' + durum, boy, 'kt-kil'));
        window.HarfIpucu.isle(s.lastChild, durum);
        bitkiKoy(s.children[1], durum, cesit, boy);
    }
    function bitkiKoy(yer, durum, cesit, boy) {
        const ad = durum === 'yerinde' ? 'cicek_' : durum === 'baska' ? 'tomurcuk_' : null;
        yer.dataset.durum = durum || '';
        yer.replaceChildren(...(ad ? [resim(ad + cesit, boy)] : []));
    }

    /* ============================================
       SAHNE: çevrim içinde de Zıp'la oynarken de aynı
       A = { ben: 'top'|'zip', o, ad, harf, hak, kendi: kelimem | null, yalniz, onGonder(kelime) }
       ============================================ */
    function sahne(A) {
        temizle();
        const kok = el('div', 'kt mp-game');
        kok.dataset.ekran = 'oyun';
        kok.classList.toggle('kt-yalniz', !!A.yalniz);
        zemin(kok);

        /* üst sıra */
        const ust = el('div', 'kt-ust'), rozet = el('span', 'mp-turn-badge'), hakKutu = el('span', 'kt-hak'), hakSayi = el('b'), konu = el('span', 'kt-konu');
        const damla = el('img');
        damla.alt = '';
        damla.onerror = () => damla.replaceWith('Hak');
        damla.src = window.OyunGorsel ? OyunGorsel.yol('ortak', 'damla') : 'data:,';
        hakKutu.append(damla, hakSayi);
        konu.hidden = true;
        ust.append(rozet, hakKutu, konu);
        if (A.yalniz) ust.append(menuDugmesi());

        /* onun balkonu: söz balonu ve sincap */
        const o = el('div', 'kt-o'), oKisi = kisi(A.o, A.o === 'top'), soz = el('p', 'kt-soz'), cik = el('button', 'kt-cik', 'Çık');
        soz.setAttribute('role', 'status');
        cik.hidden = true;
        const oAd = el('span', 'kt-ad', A.ad);
        o.append(oKisi.kok, el('div', 'kt-demir'), oAd, soz, cik);

        /* orta: tahmin rafı ve yazma saksıları */
        const orta = el('div', 'kt-orta'), raf = el('div', 'kt-raf'), rafIc = el('div', 'kt-raf-ic'), yaz = el('div', 'kt-yaz'), saksilar = el('div', 'kt-saksilar'), gir = el('div', 'kt-gir');
        rafIc.setAttribute('role', 'list');
        rafIc.setAttribute('aria-label', 'Tahminlerin');
        raf.append(rafIc);
        saksilar.setAttribute('role', 'img');
        // Yazma saksısı boş durur; yerini bulduğu harf saksının ağzında küçük bir etikettir: yazılmış harf sanılmasın
        const kutular = Array.from({ length: A.harf }, () => { const s = saksi('', 80, true); saksilar.append(s); return s; });
        yaz.append(saksilar, gir);
        orta.append(raf, yaz);

        /* benim balkonum: kelimem ve onun son tahmini */
        const ben = el('div', 'kt-ben'), benKisi = kisi(A.ben, A.ben === 'zip'), benSoz = el('span', 'kt-ben-bas', A.kendi ? 'Senin kelimen' : ''), benim = el('div', 'kt-benim'), gecmis = el('div', 'kt-gecmis');
        if (A.kendi) {
            benim.setAttribute('role', 'img');
            benim.setAttribute('aria-label', 'Senin kelimen: ' + A.kendi);
            Array.from(A.kendi).forEach((h) => benim.append(saksi(h, 60)));
        }
        ben.append(benSoz, benim, gecmis, benKisi.kok, el('div', 'kt-demir'));

        /* klavye */
        const tus = el('div', 'kt-tus'), klavyeYeri = el('div', 'kt-klavye');
        window.HarfIpucu.anahtar(tus);
        tus.append(klavyeYeri);
        kok.append(ust, o, orta, ben, tus);
        kelebek(kok);
        kap.replaceChildren(kok);

        const s = S = { kok, A, tahminler: [], isaretler: {}, yazi: '', giden: null, sirada: true, bitti: false, acilis: 0, bosaldi: Date.now(), sonSoz: '', oKisi, benKisi, kutular, iz: Array(A.harf).fill(''), cesit: DUZEN() };
        const klavye = s.klavye = window.HarfKlavyesi.kur(klavyeYeri, {
            gir: 'Gir', girKabi: gir, ad: 'Harf klavyesi',
            onHarf: (h) => {
                if (s.yazi.length >= A.harf || s.bitti) return;
                s.yazi += h;
                cal('tap');
                yazYenile();
                if (soz.classList.contains('kt-uyari')) s.soz(s.sonSoz);      // uyarı okundu: ipucu cümlesi geri gelir
                if (A.onYaz) A.onYaz();
            },
            onSil: () => { if (!s.yazi || s.bitti) return; s.yazi = s.yazi.slice(0, -1); yazYenile(); },
            onGir: () => { if (s.yazi.length === A.harf) A.onGonder(s.yazi); else eksik(); },
        });
        klavye.girDugme.id = 'mp-guess-btn';
        birak.push(() => klavye.yoket());

        /** Eksik harfle "Gir": ilk boş saksı sallanır, nedeni yazar */
        function eksik() {
            if (A.onYaz && A.onYaz()) return;                                  // Zıp'ın örneği sürüyordu: "Gir" onu geçti
            if (!s.yazi && Date.now() - s.bosaldi < 900) return;               // kelimeyi gönderen "Gir"in ikinci dokunuşu ipucu cümlesini silmesin
            s.uyar('Bütün harfleri yaz.', kutular[s.yazi.length]);
        }
        /** Yalnız yazma saksıları değişir; raf yeniden çizilmez */
        function yazYenile() {
            const T1 = Array.from(s.yazi);
            kutular.forEach((k, i) => {
                const h = T1[i] || '', iz = s.iz[i] !== h ? s.iz[i] : '', e = k.children[2];
                k.lastChild.textContent = h;
                k.classList.toggle('kt-dolu', !!h);
                k.classList.toggle('kt-iz', !!iz);
                if (e.textContent !== iz) { e.textContent = iz; window.HarfIpucu.isle(e, iz ? 'yerinde' : null); }
                k.classList.toggle('kt-soluk', !!h && s.isaretler[h] === 'yok');
            });
            const bos = A.harf - T1.length, yerinde = s.iz.map((h, i) => h && `${i + 1}. harf ${h}`).filter(Boolean);
            saksilar.setAttribute('aria-label', [T1.length && 'Yazdığın: ' + s.yazi, bos && bos + ' boş saksı', yerinde.length && 'Yerini bulduğun: ' + yerinde.join(', ')].filter(Boolean).join('. '));
            // Sırası gelen çocuk "Gir"e hep basabilir: eksik harfte soluk durur ama basınca nedenini söyler
            klavye.girAcik(s.sirada && !s.giden && !s.bitti);
            klavye.girDugme.classList.toggle('kt-eksik', bos > 0);
        }

        /** Rafa bir sıra saksı koyar; sonuç gelince ac() ile harf harf açılır */
        function sira(tahmin, ornek) {
            const r = el('div', 'kt-sira' + (ornek ? ' kt-ornek' : '')), H = Array.from(tahmin);
            r.setAttribute('role', 'listitem');
            r.setAttribute('aria-label', tahmin);
            H.forEach((h) => r.append(saksi(h, 60)));
            if (ornek) r.append(el('span', 'kt-etiket', 'Örnek'));
            rafIc.append(r);
            boyla();
            raf.scrollTop = raf.scrollHeight;
            return {
                r,
                sil() { r.remove(); boyla(); },
                /** Döner: açılmanın süreceği ms */
                ac(sonuc, hemen) {
                    const yavas = hemen || sade() ? 0 : ADIM, t = { tahmin, sonuc, ornek: !!ornek };
                    s.tahminler.push(t);
                    r.setAttribute('aria-label', tahmin + ': ' + H.map((h, i) => h + ' ' + window.HarfIpucu.OKUNUS[sonuc[i]]).join(', '));
                    H.forEach((_, i) => {
                        const ac1 = () => acSaksi(r.children[i], sonuc[i], (s.cesit + i) % 6, 60, yavas);
                        if (yavas) bekle(i * yavas, ac1); else ac1();
                        if (sonuc[i] === 'yerinde') s.iz[i] = H[i];
                    });
                    s.isaretler = window.HarfIpucu.klavye(s.tahminler);
                    klavye.durumlar(s.isaretler, window.HarfIpucu.OKUNUS);
                    yazYenile();
                    const sure = H.length * yavas + (yavas ? 260 : 0);
                    s.acilis = Date.now() + sure;
                    return sure;
                },
            };
        }

        /** Rakibin tahmini benim saksılarımda harfsiz açar. sonuc null: eski sürüm, işareti gelmedi */
        function rakipTahmini(sonuc) {
            if (!sonuc || !A.kendi) return;
            sonuc.forEach((d, i) => { if (benim.children[i]) bitkiKoy(benim.children[i].children[1], d, (s.cesit + 3 + i) % 6, 60); });
            const r = el('div', 'kt-gecmis-sira');
            sonuc.forEach((d, i) => { const y = el('span', 'kt-minik'); bitkiKoy(y, d, (s.cesit + 3 + i) % 6, 40); r.append(y); });
            gecmis.append(r);
            while (gecmis.children.length > 3) gecmis.firstChild.remove();
        }

        Object.assign(s, {
            yazYenile, sira, rakipTahmini,
            yaz(k) { s.yazi = k; s.bosaldi = Date.now(); yazYenile(); },
            soz(m, uyari) { soz.textContent = m; soz.classList.toggle('kt-uyari', !!uyari); if (!uyari) s.sonSoz = m; },
            /** sallanan: yoksa bütün yazma sırası */
            uyar(m, sallanan = saksilar) {
                s.soz(m, true);
                cal('error');
                salla(sallanan);
            },
            hak(n) {
                hakSayi.textContent = n >= 999 || n === null ? '∞' : n;
                hakKutu.setAttribute('role', 'img');
                hakKutu.setAttribute('aria-label', n >= 999 || n === null ? 'Hak sınırı yok' : n + ' hakkın var');
                hakKutu.classList.toggle('kt-az', n <= 2);
            },
            konu(ad) { konu.hidden = !ad; konu.replaceChildren(...(ad ? [el('i', '', 'Konu: '), ad] : [])); },
            siraKimde(bende) {
                s.sirada = bende;
                rozet.className = 'mp-turn-badge ' + (bende ? 'your-turn' : 'wait-turn');
                rozet.textContent = bende ? 'Sıra sende' : 'Sıra onda';
                yazYenile();
            },
            cik, rozet, orta, tus,
        });
        s.siraKimde(true);
        s.hak(A.hak);
        ekranKur(kok, boyla);
        boyla();
        return s;
    }

    /** Sokak resmi adresini yazar (css değişkeni: resim adresi sürümüyle gelir). Bitki sayfası inene dek (hiç inmese de) saksılar düz kil renginde durur */
    function zemin(kok) {
        if (!window.OyunGorsel) return;
        const G = gorsel();
        if (G && !G.resim('bitki')) {
            kok.classList.add('kt-resimsiz');
            G.yukle('bitki').then(() => kok.classList.remove('kt-resimsiz'), () => {});
        }
        for (const [d, ad] of [['--kt-genis', 'sokak_genis'], ['--kt-dik', 'sokak_dik'], ['--kt-demir', 'korkuluk'], ['--kt-rafi', 'raf']]) kok.style.setProperty(d, `url("${OyunGorsel.yol(id, ad)}")`);
    }
    function kelebek(kok) {
        const k = resim('kelebek', 60, 'kt-kelebek');
        if (k.tagName === 'CANVAS') kok.prepend(k);
    }
    /** Düğmenin (düğme değilse parmağın) yeri: ikinci dokunuş oraya düşerse eski ekranındır */
    function basisYeri(oge, x, y) {
        const d = oge && oge.closest('button');
        return d ? d.getBoundingClientRect() : { left: x - 40, right: x + 40, top: y - 40, bottom: y + 40 };
    }
    /** Ekranın iki dokunma kuralı:
        1. Yeni ekranı açan düğmeye çift dokunan çocuğun ikinci dokunuşu yeni ekrana geçmez (harf yazmaz, düğmeye basmaz). Çocuk yeni ekranda başka yere
           bastıysa kural biter: hızlı yazanın o yerdeki harfi yitmesin.
        2. Bir parmak ekranda dururken tarayıcı öteki parmağın dokunuşundan "click" üretmez: onu burada biz yaparız. Harf tuşları kendi bakar (HarfKlavyesi). */
    function dokunmaKur(kok) {
        const onceki = sonBasis, oteki = new Map(), dinle = (tur, f) => kok.addEventListener(tur, f, true), yut = (e) => { e.stopPropagation(); e.preventDefault(); };
        let basti = false;
        dinle('pointerdown', (e) => {
            const t = Date.now(), r = onceki && onceki.r;
            if (!basti && r && t - onceki.t < CIFT_MS && e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8) { onceki.t = t; yut(e); return; }
            basti = true;
            sonBasis = { id: e.pointerId, t, r: basisYeri(e.target, e.clientX, e.clientY) };
            if (e.pointerType === 'touch' && !e.isPrimary && !e.target.closest('[data-harf], input')) oteki.set(e.pointerId, { oge: e.target, t, x: e.clientX, y: e.clientY });
        });
        dinle('pointerup', (e) => {
            const o = oteki.get(e.pointerId), t = Date.now();
            oteki.delete(e.pointerId);
            if (sonBasis && sonBasis.id === e.pointerId) sonBasis.t = t;
            if (o && t - o.t < 900 && Math.hypot(e.clientX - o.x, e.clientY - o.y) < 20 && o.oge.isConnected) o.oge.click();
        });
        dinle('pointercancel', (e) => oteki.delete(e.pointerId));
        // Yutulan ya da önceki ekranda başlayan dokunuşun "click"i de geçmez
        dinle('click', (e) => { if (e.isTrusted && e.detail && !basti && onceki && Date.now() - onceki.t < 700) yut(e); });
    }
    /** Her ekranın ortak kurulumu: dokunma kuralları, uzun basma, boy gözcüsü (f: boy değişince) */
    function ekranKur(kok, f) {
        dokunmaKur(kok);
        // uzun basınca menü açılmaz (ad ve oda kodu kutusu dışında: orada yapıştırılır)
        kok.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
        if (typeof ResizeObserver !== 'function') { window.addEventListener('resize', f); birak.push(() => window.removeEventListener('resize', f)); return; }
        let kare = 0;
        const g = new ResizeObserver(() => { cancelAnimationFrame(kare); kare = requestAnimationFrame(() => { if (kok.isConnected) f(); }); });
        g.observe(kok);
        birak.push(() => { g.disconnect(); cancelAnimationFrame(kare); });
    }
    function menuDugmesi() {
        const m = el('button', 'kt-menu', 'Menü');
        m.onclick = () => { cal('tap'); menuyeDon(); };
        return m;
    }
    function yerlesim(kok) {
        const W = kok.clientWidth, H = kok.clientHeight, y = W >= 900 && H >= 430 ? 'kt-genis' : W > H && H < 430 ? 'kt-yatik' : 'kt-dik';
        for (const a of ['kt-genis', 'kt-yatik', 'kt-dik']) kok.classList.toggle(a, a === y);
        kok.classList.toggle('kt-kisa', y === 'kt-dik' ? H < 560 : H < 480);
        kok.classList.toggle('kt-dar', y === 'kt-dik' && H < 470);
        kok.classList.toggle('kt-serit', y === 'kt-yatik' && H < 300);
        const b = y === 'kt-genis' ? Math.min(Math.max(Math.min(H / 537, W / 1366), 0.8), 1.9) : y === 'kt-dik' ? Math.min(Math.max(Math.min(W / 390, H / 608), 0.8), 1.7) : 1;
        kok.style.setProperty('--b', b.toFixed(3));
        return { W, H, y, b };
    }
    /** Saksıların boyu: yazma sırası sığdığı kadar büyük, rafta görünmesi gereken sıra sayısı ekranda kalır */
    function boyla() {
        const s = S;
        if (!s || !s.kok.clientWidth) return;
        const n = s.A.harf, { W, H, y, b } = yerlesim(s.kok), dar = y !== 'kt-genis';
        s.kok.style.setProperty('--m', Math.floor(dar ? (W < 350 ? 17 : n > 6 ? 19 : 23) * (y === 'kt-dik' ? Math.max(b, 1) : 1) : Math.min((s.kok.querySelector('.kt-ben').clientWidth - 14) / n - 3, 54 * b)) + 'px');
        // yazma saksıları: "Gir" yanlarına sığmıyorsa alta iner (dar telefonda uzun kelime)
        const yer = s.orta.clientWidth - 4, gir = (s.klavye.girDugme.offsetWidth || 72) + 10, en = Math.min(dar ? 66 * b : 78 * b, H * (y === 'kt-yatik' ? 0.15 : dar ? (H < 560 ? 0.095 : 0.11) : 0.15));
        const yanda = Math.min((yer - gir) / n - 4, en), altta = Math.min(yer / n - 4, en), alta = yanda < 34 && altta > yanda && H >= 470 && y === 'kt-dik';
        s.kok.classList.toggle('kt-gir-alta', alta);
        const yb = Math.floor(Math.max(alta ? altta : yanda, 26));
        s.kok.style.setProperty('--y', yb + 'px');
        s.kok.classList.toggle('kt-ufak', yb < 40);          // küçük saksıda ipucu etiketi tiksiz ve dardır, komşusuna değmez
        // raf: en az `hedef` sıra görünsün; geniş ekranda iki sütun
        const raf = s.orta.firstChild;
        raf.style.marginTop = '';
        const pay = s.kok.querySelector('.kt-ornek') ? 62 : 0, rw = raf.clientWidth - pay, rh = raf.clientHeight, hak = s.A.hak >= 999 ? 12 : s.A.hak;
        // az tahmin varken büyük dururlar; sıra çoğalınca bir kez küçülürler
        const say = s.kok.querySelectorAll('.kt-sira').length, en1 = dar ? (rh < 60 ? 1 : rh < 95 ? 2 : rh < 130 ? 3 : 4) : 8, hedef = Math.min(hak, say <= (dar ? en1 - 2 : 4) ? (dar ? Math.max(en1 - 1, 1) : 4) : en1);
        const enAz = s.kok.classList.contains('kt-kisa') ? 26 : 30, sira = (w) => (w < DUZ ? w * 1.04 + 7 : w * 1.22 + 12);
        let secilen = { w: enAz, c: 1 };
        for (const c of dar && rw < 700 ? [1] : [1, 2]) for (let w = (dar ? 60 : 76) * b; w >= enAz; w -= 1) {
            if (n * (w + 3) + 14 > rw / c - 10 || Math.floor((rh - 4) / sira(w)) * c < hedef) continue;
            if (w > secilen.w) secilen = { w: Math.floor(w), c };
            break;
        }
        s.kok.style.setProperty('--w', secilen.w + 'px');
        s.kok.style.setProperty('--n', String(n));
        raf.classList.toggle('kt-iki', secilen.c === 2);
        raf.classList.toggle('kt-duz', secilen.w < DUZ);
        // Üstte yarım sıra görünmesin: raf tam sıra boyuna iner
        const boy = s.kok.querySelector('.kt-sira');
        const by = boy && boy.getBoundingClientRect().height;
        if (by && raf.scrollHeight > raf.clientHeight + 1 && by < rh) raf.style.marginTop = Math.ceil((rh - parseFloat(getComputedStyle(raf).paddingTop)) % by) + 1 + 'px';
        raf.scrollTop = raf.scrollHeight;
    }

    /* ============================================
       SONUÇ: klavyenin ve yazma sırasının yerinde
       R = { baslik, tur: 'win'|'lose'|'draw', kelimeler: [{ ad, kelime, alt }], not, yildiz: { b, n } | null, dugmeler: [{ ad, id, f, ana }], gec }
       ============================================ */
    function sonuc(R) {
        const s = S;
        s.bitti = true;
        s.klavye.kapat(true);
        const p = el('div', 'kt-son mp-game-over ' + R.tur), ic = el('div', 'kt-son-ic');
        p.setAttribute('role', 'region');
        p.setAttribute('aria-label', 'Sonuç');
        const bas = el('div', 'kt-son-bas');
        bas.append(el('h2', '', R.baslik));
        if (R.not) bas.append(el('p', '', R.not));
        if (R.yildiz) ic.append(saksilik(R.yildiz.b, R.yildiz.n, true));
        const kartlar = el('div', 'kt-kartlar');
        R.kelimeler.filter((k) => k.kelime).forEach((k) => {
            const satir = window.SozcukBankasi && window.SozcukBankasi.bul(k.kelime), d = el('div', 'kt-kart');
            const ust = el('p', 'kt-kart-ust', k.ad);
            if (k.alt) ust.append(el('span', '', k.alt));
            d.append(ust, el('b', '', satir ? satir.s : k.kelime));
            if (satir && satir.anlam) d.append(el('p', 'kt-anlam', satir.anlam));
            if (satir && satir.cumle) d.append(el('p', 'kt-cumle', satir.cumle));
            kartlar.append(d);
        });
        const D = el('div', 'kt-dugmeler');
        let anaDugme = null;
        R.dugmeler.forEach((d) => {
            const b = el('button', 'kt-dugme' + (d.ana ? ' kt-ana' : ''), d.ad);
            if (d.id) b.id = d.id;
            b.onclick = () => { cal('tap'); d.f(); };
            if (d.ana) anaDugme = b;
            D.append(b);
        });
        ic.append(bas, kartlar, D);
        p.append(ic);
        s.kok.append(p);
        s.kok.classList.add('kt-bitti');
        s.klavye.yoket();
        boyla();
        if (anaDugme) anaDugme.focus({ preventScroll: true });
        if (R.gec && anaDugme) sayac(p, anaDugme, R.gec);
        return p;
    }
    /** Dolan çizgi bitince kendiliğinden geçer. Ekrana dokunan bekletir, yeniden dokunan geçer; sekme gizliyken sayılmaz */
    function sayac(p, dugme, f) {
        const cizgi = el('span', 'kt-cizgi'), not = el('p', 'kt-bekle');
        dugme.append(cizgi);
        p.append(not);
        let gecen = 0, durdu = false, son = Date.now();
        const saat = setInterval(() => {
            const simdi = Date.now(), d = Math.min(simdi - son, 400);
            son = simdi;
            if (durdu || document.hidden) return;
            gecen += d;
            cizgi.style.transform = `scaleX(${Math.min(gecen / GEC_MS, 1)})`;
            if (gecen >= GEC_MS) { clearInterval(saat); sonBasis = { id: null, t: simdi, r: dugme.getBoundingClientRect() }; f(); }      // tam o an basan çocuğun dokunuşu yeni ekrana geçmesin
        }, 100);
        birak.push(() => clearInterval(saat));
        p.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            if (durdu) { f(); return; }
            durdu = true;
            not.textContent = 'Bekliyor. Geçmek için dokun.';
            boyla();
        });
    }
    /** Bölüm saksılığı: yıldız kadar çiçek; her bölümün kendi çiçeği */
    function saksilik(b, n, canli) {
        const k = el('span', 'kt-saksilik' + (canli ? ' kt-canli' : ''));
        for (let i = 0; i < 3; i++) {
            const y = el('span', 'kt-yer');
            if (i < n) y.append(resim('cicek_' + b % 6, 70));
            k.append(y);
        }
        k.prepend(resim('saksilik', 170, 'kt-kasa'));
        return k;
    }

    function menuyeDon() {
        temizle();
        T = null;
        if (typeof Lobby !== 'undefined') Lobby.show(id, kap, { onGameStart: (d) => init(kap, d) });
    }

    /* ============================================
       ZIP'LA OYNA
       ============================================ */
    function bolumBasla(b) {
        T = { b: Math.min(Math.max(Number(b) || 0, 0), K().BOLUMLER.length - 1), no: 0, bulunan: 0, toplam: 0, konu: null };
        kelimeBasla();
    }
    function kelimeBasla() {
        const B = K().BOLUMLER[T.b], ilk = T.b === 0 && T.no === 0 && !kayit().gosterildi;
        T.satir = K().kelimeSec(T.b, { haric: cikan, konu: T.konu, ilk });
        T.konu = T.satir.konu;
        cikan.push(T.satir.duz);
        if (cikan.length > 60) cikan.splice(0, 20);
        Object.assign(T, { say: 0, sakli: null, zip: [], zipBuldu: 0, zipSaati: null, anlat: null, el: null, ilk });
        if (B.sakla) saklaEkrani(B.harf); else oyna();
    }
    function saklaEkrani(harf) {
        temizle();
        T.sakli = null;
        window.SozcukBankasi.hazirla();      // geniş liste lobide inmediyse yeniden denenir
        const yer = el('div', 'word-setup');
        yer.dataset.oyun = id;
        kap.replaceChildren(yer);
        const E = yazma(yer, {
            harf, ad: 'Zıp', yalniz: true,
            gonder(k) {
                if (!K().saklanir(k)) { E.hata(window.SozcukBankasi.olmazSozu(k)); return; }
                T.sakli = k;
                if (k === T.satir.duz) { T.satir = K().kelimeSec(T.b, { haric: cikan, konu: T.konu }); T.konu = T.satir.konu; cikan.push(T.satir.duz); }      // ikisi aynı kelimeyi sakladıysa Zıp değiştirir
                cal('success');
                oyna();
            },
        });
    }
    function oyna() {
        const B = K().BOLUMLER[T.b];
        const s = sahne({ ben: 'top', o: 'zip', ad: 'Zıp', harf: B.harf, hak: K().HAK, kendi: T.sakli, yalniz: true, onGonder: yalnizGonder, onYaz: () => { const a = T.anlat; if (a) a.bitir(); if (T.el) T.el(); return !!a; } });
        s.rozet.replaceChildren(`${T.b + 1}. bölüm`, el('i', '', ` · ${T.no + 1}/2`));
        konuBak();
        s.soz(T.no ? `Yeni kelimem de ${B.harf} harfli. Bul bakalım!` : `${B.harf} harfli bir kelime sakladım. Bul bakalım!`);
        if (T.ilk) ornekAnlat();
    }
    function konuBak() { if (K().konuAcik(T.b, T.say)) S.konu(T.satir.konu); }

    /** İlk kelime: Zıp bir örnek eker, üç işareti sırayla söyler. Dokunan ya da yazmaya başlayan geçer; hak yemez */
    function ornekAnlat() {
        const s = S, w = K().ornekTahmin(T.satir.duz);
        if (!w) return;
        const son = window.HarfIpucu.degerlendir(w, T.satir.duz), H = Array.from(w), bul = (d) => son.indexOf(d);
        const sozler = [
            [bul('yerinde'), (h) => `${h} çiçek açtı: tam yerinde.`],
            [bul('baska'), (h) => `${h} tomurcuk: kelimede var, yeri başka.`],
            [bul('yok'), (h) => `${h} boş kaldı: bu harf yok.`],
        ];
        s.oKisi.poz('ek');
        s.soz('Önce ben bir örnek ekeyim.');
        const r = s.sira(w, true);
        let adim = -1, saat = null;
        const isaretle = (i) => Array.from(r.r.children).forEach((c, j) => c.classList.toggle('kt-goster', j === i));
        const ileri = () => {
            if (saat) vazgec(saat);
            adim += 1;
            if (adim === 0) r.ac(son);
            if (adim >= sozler.length) { bitir(); return; }
            const [i, m] = sozler[adim];
            isaretle(i);
            s.soz(m(H[i]));
            saat = bekle(3200, ileri);
        };
        const dokun = () => ileri();
        function bitir() {
            if (!T || !T.anlat) return;
            if (saat) vazgec(saat);
            T.anlat = null;
            s.kok.removeEventListener('click', tikla);
            if (adim < 0) r.ac(son, true);
            isaretle(-1);
            s.oKisi.poz('dur');
            s.soz(`Şimdi sen ${s.A.harf} harfli bir hayvan yaz.`);
            const k = kayit();
            k.gosterildi = 1;
            kaydet(k);
            elIzle();
        }
        const tikla = (e) => { if (!e.target.closest('.kt-klavye, .kt-gir, .kt-menu')) dokun(); };
        s.kok.addEventListener('click', tikla);
        T.anlat = { bitir };
        saat = bekle(900, ileri);
    }

    /** İlk kelimede duraksayan çocuğa el gösterir: önce klavye, kelime dolunca "Gir". Yazınca gider, ilk tahminden sonra bir daha çıkmaz */
    function elIzle() {
        const s = S;
        let el1 = null, saat = null;
        const gizle = () => { if (el1) { el1.remove(); el1 = null; } };
        const kur = (yeter) => {
            gizle();
            if (saat) vazgec(saat);
            saat = null;
            if (yeter) { T.el = null; return; }
            const dolu = s.yazi.length === s.A.harf;
            if (!dolu && s.yazi) return;
            saat = bekle(dolu ? 2500 : 5000, () => {
                const hedef = dolu ? s.klavye.girDugme : s.tus.querySelector('[data-harf="K"]'), a = hedef.getBoundingClientRect(), k = s.kok.getBoundingClientRect();
                el1 = resim('el', 60, 'kt-el');
                el1.style.left = a.left - k.left + a.width * 0.5 + 'px';
                el1.style.top = a.top - k.top + a.height * 0.55 + 'px';
                s.kok.append(el1);
            });
        };
        T.el = kur;
        kur();
    }

    function yalnizGonder(w) {
        const s = S;
        if (T.anlat) T.anlat.bitir();
        if (T.el) T.el(true);
        if (s.tahminler.some((t) => t.tahmin === w && !t.ornek)) { s.uyar('Bunu yazmıştın, başka bir kelime dene.'); return; }
        if (!K().tahminOlur(w)) { s.uyar('Bunu listemizde bulamadık, başka dene.'); return; }
        zipHemen();
        const son = window.HarfIpucu.degerlendir(w, T.satir.duz), buldu = son.every((d) => d === 'yerinde');
        T.say += 1;
        s.yaz('');
        const sure = s.sira(w).ac(son);
        s.hak(K().HAK - T.say);
        s.soz(K().soz(w, son));
        s.benKisi.poz(buldu ? 'sevin' : 'ek', 900);
        cal(buldu ? 'complete' : 'pop');
        if (buldu || T.say >= K().HAK) { kelimeBitti(buldu, sure); return; }
        konuBak();
        if (son.filter((d) => d === 'yerinde').length * 2 >= son.length) s.oKisi.poz('sasir', 1400);
        if (T.sakli && !T.zipBuldu) T.zipSaati = bekle(sure + 900, zipOyna);
    }
    /** Zıp'ın sırası gelmeden çocuk yeniden yazdıysa Zıp hemen oynar: yazmak hiç beklemez */
    function zipHemen() { if (T.zipSaati) { vazgec(T.zipSaati); zipOyna(); } }
    function zipOyna() {
        T.zipSaati = null;
        const s = S, w = K().zipTahmin(T.zip, T.sakli.length);
        if (!w) return;
        const son = window.HarfIpucu.degerlendir(w, T.sakli);
        T.zip.push({ tahmin: w, sonuc: son });
        s.rakipTahmini(son);
        if (son.every((d) => d === 'yerinde')) {
            T.zipBuldu = T.zip.length;
            s.oKisi.poz('sevin', 1600);
            s.benKisi.poz('sasir', 1600);
            s.soz('Kelimeni buldum! Şimdi sıra sende.');
            cal('success');
        } else s.oKisi.poz('ek', 900);
    }

    function kelimeBitti(buldu, sure) {
        const s = S, t = T;
        s.bitti = true;
        s.yazYenile();
        t.toplam += t.say;
        if (buldu) {
            t.bulunan += 1;
            kaydet(K().kayitIsle(kayit(), t.b, t.bulunan, t.toplam));      // yıldız bulduğu anda yazılır: sekmeyi kapatan yitirmez
            s.oKisi.poz('sevin');
            s.benKisi.poz('sevin');
        } else s.oKisi.poz('dur');
        bekle(sure + (buldu ? 700 : 900), () => {
            const sonBolum = t.b === K().BOLUMLER.length - 1, bitti = t.no === 1, y = K().yildiz(t.b, t.bulunan, t.toplam);
            const kelimeler = [{ ad: 'Zıp’ın kelimesi', kelime: t.satir.duz, alt: buldu ? `${t.say} tahminde buldun` : '' }];
            if (t.sakli) kelimeler.push({ ad: 'Senin kelimen', kelime: t.sakli, alt: t.zipBuldu ? `Zıp ${t.zipBuldu} tahminde buldu` : 'Zıp bulamadı' });
            if (buldu) { try { Particles.celebrate(); } catch (e) { /* kutlama süs */ } }
            if (!bitti) {
                const ileri = () => { t.no = 1; T = t; kelimeBasla(); };
                sonuc({ baslik: buldu ? 'Buldun!' : 'Bu kez olmadı.', tur: buldu ? 'win' : 'draw', kelimeler, dugmeler: [{ ad: 'Sonraki kelime', f: ileri, ana: true }], gec: ileri });
                return;
            }
            const yine = () => bolumBasla(t.b), sonraki = () => bolumBasla(t.b + 1);
            const ana = !y ? { ad: 'Bir daha dene', f: yine } : sonBolum ? { ad: 'Menü', f: menuyeDon } : { ad: 'Sonraki bölüm', f: sonraki };
            const dugmeler = [{ ...ana, ana: true }];
            if (y) dugmeler.push({ ad: 'Bir daha dene', f: yine });
            if (ana.f !== menuyeDon) dugmeler.push({ ad: 'Menü', f: menuyeDon });
            sonuc({
                baslik: y ? `${t.b + 1}. bölüm tamam!` : 'Bu kez olmadı.', tur: y ? 'win' : 'draw', kelimeler, yildiz: { b: t.b, n: y },
                not: y === 3 ? `İki kelimeyi ${t.toplam} tahminde buldun.` : y === 2 ? `${t.toplam} tahminde buldun. ${K().BOLUMLER[t.b].uc} tahminde üç çiçek açar.` : y === 1 ? 'Bir kelime buldun. İkisini de bul, daha çok çiçek açsın.' : 'İki kelime de saklı kaldı.',
                dugmeler, gec: ana.f,
            });
        });
    }

    /* ============================================
       ÇEVRİM İÇİ
       ============================================ */
    function cevrimIci(ham) {
        // wordLength ağdan gelir, kuralda doğrulanmaz: 3-8'e sıkıştır
        const V = { ...ham, wordLength: Math.min(Math.max(parseInt(ham.wordLength, 10) || 5, 3), 8) };
        const kurucu = V.yourRole === 'host', ad = String(V.opponentName || 'Arkadaşın').slice(0, 20), hak = V.maxTurns >= 999 ? 999 : Number(V.maxTurns) || 10;
        const kendi = Array.from(V.yourWord || '').slice(0, 8).join('');
        const s = sahne({ ben: kurucu ? 'zip' : 'top', o: kurucu ? 'top' : 'zip', ad, harf: V.wordLength, hak, kendi, yalniz: false, onGonder: gonder });
        let bekleyen = null, dusunSaati = null, rakipSay = 0;
        const kalan = (d) => { if (d && d.kalan && d.kalan.sen !== undefined) s.hak(d.kalan.sen === null ? 999 : d.kalan.sen); };

        function sira(bende, d) {
            s.siraKimde(bende);
            kalan(d);
            if (dusunSaati) { vazgec(dusunSaati); dusunSaati = null; }
            s.cik.hidden = true;
            s.oKisi.poz(bende ? 'dur' : 'dusun');
            if (!bende) dusunSaati = bekle(BEKLE_MS, () => { s.soz(`${ad} düşünüyor… İstersen çıkabilirsin.`); s.cik.hidden = false; });
        }
        s.cik.onclick = () => { cal('tap'); Multiplayer.send('LEAVE_LOBBY'); Multiplayer.offAll(); App.showHub(); };

        function gonder(w) {
            if (s.tahminler.some((t) => t.tahmin === w)) { s.uyar('Bunu yazmıştın, başka bir kelime dene.'); return; }
            s.giden = w;
            s.yaz('');
            bekleyen = s.sira(w);
            Multiplayer.send('GUESS_WORD', { guess: w });
        }
        const isaret = (d) => (Array.isArray(d.isaret) && d.isaret.length ? Array.from(d.isaret) : d.results.map((r) => (r.status === 'green' ? 'yerinde' : 'yok')));

        Multiplayer.on('GUESS_RESULT', (d) => {
            if (d.guesser === V.yourRole) {
                const son = isaret(d), r = bekleyen || s.sira(d.guess);
                bekleyen = null;
                s.giden = null;
                r.ac(son);
                const buldu = son.every((x) => x === 'yerinde');
                s.soz(K().soz(d.guess, son));
                s.benKisi.poz(buldu ? 'sevin' : 'ek', 1100);
                cal(buldu ? 'complete' : 'pop');
                if (buldu) { const k = kayit(); k.mac = Math.min(k.mac + 1, 9999); kaydet(k); }
                s.sirada = !!d.siraSende;
            } else {
                rakipSay += 1;
                s.rakipTahmini(d.isaret ? Array.from(d.isaret) : null);
                s.oKisi.poz('ek', 1100);
                s.soz(`${ad} ${rakipSay}. tahminini yaptı.`);
            }
            kalan(d);
            s.yazYenile();
        });
        Multiplayer.on('YOUR_TURN', (d) => {
            sira(true, d);
            if (d.sonHak) { s.soz(`${ad} senin kelimeni buldu. Son bir hakkın var!`); s.benKisi.poz('sasir', 1500); }
            cal('tap');
        });
        Multiplayer.on('WAIT_TURN', (d) => {
            sira(false, d);
            if (d.sonHak) s.soz(`Buldun! ${ad} son hakkını kullanıyor.`);
        });
        Multiplayer.on('ERROR', (d) => {
            // Hak gitmedi: yazdığı kelime saksılara döner (o arada yeni harf yazmadıysa)
            if (bekleyen) { bekleyen.sil(); bekleyen = null; }
            const w = s.giden;
            s.giden = null;
            if (w && !s.yazi) s.yazi = w;
            if (d.code === 'INVALID_GUESS' || d.code === 'WORD_NOT_LISTED') s.sirada = true;
            s.yazYenile();
            s.uyar(d.message);
        });
        Multiplayer.on('OPPONENT_LEFT', () => {
            s.bitti = true;
            s.yazYenile();
            uyariKarti(TR.mp.opponentLeft);
            clearTimeout(donusSaati);
            donusSaati = setTimeout(() => App.showHub(), 3000);
        });
        Multiplayer.on('GAME_OVER', (d) => {
            s.bitti = true;
            s.yazYenile();
            if (dusunSaati) vazgec(dusunSaati);
            s.cik.hidden = true;
            bekle(Math.max(s.acilis - Date.now(), 0) + 500, () => macBitti(d));
        });

        function macBitti(d) {
            const ben = d.yourRole === 'host', kazandi = d.winner === d.yourRole, ikisi = d.neden === 'ikisi', berabere = d.winner === 'draw';
            s.rozet.hidden = true;
            s.oKisi.poz(kazandi || berabere ? 'dur' : 'sevin');
            s.benKisi.poz(kazandi || ikisi ? 'sevin' : 'dur');
            if (kazandi || ikisi) { try { Particles.celebrate(); } catch (e) { /* kutlama süs */ } cal('star'); }
            const say = (n) => (n ? `${n} tahmin` : '');
            sonuc({
                baslik: kazandi ? 'Kazandın!' : ikisi ? 'İkiniz de buldunuz!' : 'İyi oyundu!',
                tur: kazandi ? 'win' : berabere ? 'draw' : 'lose',
                not: d.neden === 'ayrildi' ? `${ad} oyundan ayrıldı.` : '',
                kelimeler: [
                    { ad: `${ad} sakladı`, kelime: ben ? d.guestWord : d.hostWord, alt: say(ben ? d.hostGuesses : d.guestGuesses) },
                    { ad: 'Senin kelimen', kelime: ben ? d.hostWord : d.guestWord, alt: say(ben ? d.guestGuesses : d.hostGuesses) },
                ],
                dugmeler: [
                    { ad: TR.mp.playAgain, id: 'mp-play-again', ana: true, f: () => { Multiplayer.offAll(); menuyeDon(); } },
                    { ad: TR.mp.backToHub, id: 'mp-go-hub', f: () => { Multiplayer.offAll(); Multiplayer.disconnect(); App.showHub(); } },
                ],
            });
        }

        const bende = V.siraSende !== undefined ? !!V.siraSende : V.currentTurn === V.yourRole;
        sira(bende, V);
        s.soz(bende ? `${ad} ${V.wordLength} harfli bir kelime sakladı. İlk tahmin senin!` : `${ad} başlıyor. Sen de tahminini yazmaya başla.`);
    }
    function uyariKarti(m) {
        const t = el('div', 'lobby-error-toast', m);
        t.setAttribute('role', 'alert');
        (S ? S.kok : kap).append(t);
        setTimeout(() => t.remove(), 5000);
    }

    /* ============================================
       LOBİ EKİ: menü ve "kelimeni sakla"
       ============================================ */
    /** Lobinin hazır menüsünü iki balkona çevirir. ana: .lobby-main (düğmeleri bağlı), L = { basla(veri), alan } */
    function menu(ana, L) {
        temizle();
        const k = kayit(), sira = K().siradaki(k), Y = (b) => k.yildiz['b' + (b + 1)] || 0;
        const q = (s) => ana.querySelector(s), ad = q('.lobby-name-row'), dugmeler = q('.lobby-buttons'), geri = q('.lobby-back-btn');
        ana.classList.add('kt', 'kt-lobi');
        zemin(ana);

        const tablo = el('div', 'kt-tablo'), baslik = el('div', 'kt-baslik'), z = kisi('zip'), t = kisi('top');
        baslik.append(el('h2', '', TR.games[id]), el('p', '', 'Arkadaşının sakladığı kelimeyi bul.'));
        const balkon = el('div', 'kt-balkon'), cicekler = Math.min(k.mac, K().EN_COK_CICEK);
        if (cicekler) {
            balkon.setAttribute('role', 'img');
            balkon.setAttribute('aria-label', `Balkonunda ${cicekler} çiçek var: arkadaşınla oynarken bulduğun kelimeler`);
            for (let i = 0; i < cicekler; i++) balkon.append(resim('cicek_' + (i * 5 + Math.floor(i / 6)) % 6, 40));
        }
        kelebek(tablo);
        tablo.append(z.kok, t.kok, balkon, el('div', 'kt-demir'), baslik);

        const ziple = el('button', 'kt-ziple');
        ziple.append(el('b', '', 'Zıp’la oyna'), el('span', '', `${sira + 1}. bölüm`));
        const basla = (b) => { cal('tap'); L.basla({ yalniz: true, bolum: b }); };
        ziple.onclick = () => basla(sira);
        const bolumler = el('div', 'kt-bolumler');
        bolumler.setAttribute('role', 'group');
        bolumler.setAttribute('aria-label', 'Bölümler');
        K().BOLUMLER.forEach((B, b) => {
            const d = el('button', 'kt-bolum' + (b === sira ? ' kt-sirada' : '')), az = k.enAz['b' + (b + 1)];
            d.append(el('b', '', String(b + 1)), saksilik(b, Y(b)), el('span', 'kt-az-tahmin', az ? `${az} tahmin` : `${B.harf} harf`));
            d.setAttribute('aria-label', `${b + 1}. bölüm, ${B.harf} harf${Y(b) ? `, ${Y(b)} çiçek` : ''}${az ? `, en az ${az} tahmin` : ''}`);
            d.onclick = () => basla(b);
            bolumler.append(d);
        });
        const ark = el('div', 'kt-arkadas');
        ark.append(el('h3', '', 'Arkadaşınla oyna'), ad, dugmeler);
        ana.replaceChildren(tablo, ziple, bolumler, ark, geri);
        ekranKur(ana, () => yerlesim(ana));
        yerlesim(ana);
        // Enter sıradaki bölümü açar; ad yazan çocuğun imleci elinden alınmaz
        ziple.focus({ preventScroll: true });
    }

    /** "Kelimeni sakla" ekranı. kok: .word-setup; A = { harf, ad, gonder(kelime), yalniz }. Döner: { gitti, hata, kabul, soz, yoket } */
    function yazma(kok, A) {
        temizle();
        if (K()) gorsel();
        kok.classList.add('kt', 'kt-sakla');
        kok.classList.toggle('kt-uzun', A.harf > 6);
        zemin(kok);
        const n = A.harf, bas = el('h2', '', A.yalniz ? 'Kelimeni sakla, Zıp bulsun.' : 'Kelimeni sakla, arkadaşın bulsun.');
        const rakip = el('p', 'word-setup-opponent');
        rakip.append(A.yalniz ? `${n} harfli bir kelime` : `${n} harf · Rakip: `, ...(A.yalniz ? [] : [el('strong', '', A.ad)]));
        const kutular = el('div', 'word-boxes'), oneriler = el('div', 'kt-oneriler'), klv = el('div', 'word-klavye'), gir = el('div', 'word-gir'), durum = el('div', 'word-setup-status');
        durum.setAttribute('role', 'status');
        const K1 = Array.from({ length: n }, () => { const s = saksi('', 80); s.classList.add('word-box'); kutular.append(s); return s; });
        const z = kisi('zip'), t = kisi('top');
        z.kok.classList.add('kt-solda');
        t.kok.classList.add('kt-sagda');
        kok.replaceChildren(bas, rakip, kutular, oneriler, gir, durum, klv, z.kok, t.kok);
        if (A.yalniz) kok.append(menuDugmesi());
        let yazi = '', kapali = false;
        const klavye = window.HarfKlavyesi.kur(klv, {
            gir: 'Sakla', girKabi: gir,
            onHarf: (h) => { if (yazi.length < n) { yazi += h; cal('tap'); yenile(); if (durum.classList.contains('error')) durumYaz('', ''); } },
            onSil: () => { yazi = yazi.slice(0, -1); yenile(); if (durum.classList.contains('error')) durumYaz('', ''); },
            onGir: () => { if (yazi.length === n && !kapali) { kapali = true; A.gonder(yazi); if (kapali) kilit(true); } },
        });
        const kapat = () => klavye.yoket();
        birak.push(kapat);
        klavye.girDugme.className = 'lobby-btn lobby-btn-create lobby-submit-btn';
        // Eksik harfle "Sakla": düğme kapalıdır, dokunana nedeni yazar
        gir.addEventListener('click', () => { if (kapali || yazi.length === n) return; durumYaz('Bütün harfleri yaz.', 'error'); cal('error'); salla(K1[yazi.length]); });
        function yenile() {
            K1.forEach((k, i) => { k.lastChild.textContent = yazi[i] || ''; k.classList.toggle('kt-dolu', !!yazi[i]); k.classList.toggle('filled', !!yazi[i]); });
            klavye.girAcik(yazi.length === n);
        }
        const boy = () => {
            const { H, y, b } = yerlesim(kok), W = kutular.clientWidth - parseFloat(getComputedStyle(kutular).paddingRight);
            kok.style.setProperty('--y', Math.floor(Math.max(Math.min(W / n - 5, (y === 'kt-genis' ? 84 : 62) * Math.max(b, 1), H * (y === 'kt-yatik' ? 0.16 : 0.13)), 26)) + 'px');
        };
        // Öneri: tek dokunuşta saksılara yazılır, çocuk isterse değiştirir
        let verilen = [];
        function oner() {
            const L = window.SozcukBankasi.oner(n, 3, verilen);
            verilen = verilen.concat(L).slice(-60);
            oneriler.replaceChildren(...L.map((r) => {
                const w = typeof r === 'string' ? r : r.duz, b = el('button', 'kt-oneri', typeof r === 'string' ? r : r.s);
                b.onclick = () => { if (kapali) return; cal('tap'); yazi = w; yenile(); durumYaz('', ''); };
                return b;
            }));
            boy();                       // basık pencerede öneriler saksıların yanındadır: onlara kalan yer değişir
        }
        const onerDugme = el('button', 'kt-oner', 'Üç kelime öner');
        onerDugme.onclick = () => { cal('tap'); oner(); };
        if (A.yalniz) oner(); else oneriler.append(onerDugme);
        function kilit(evet) { kapali = evet; klavye.kapat(evet); klavye.girDugme.textContent = evet ? 'Saklandı' : 'Sakla'; oneriler.hidden = evet; }
        function durumYaz(m, sinif) { durum.textContent = m; durum.className = 'word-setup-status' + (sinif ? ' ' + sinif : ''); }
        ekranKur(kok, boy);
        boy();
        yenile();
        return {
            hata(m) { kilit(false); durumYaz(m, 'error'); cal('error'); yenile(); },
            kabul(m) { durumYaz(m, 'accepted'); z.poz('ek', 1200); },
            soz: (m) => durumYaz(m, durum.classList.contains('accepted') ? 'accepted' : ''),
            yoket: temizle,
        };
    }

    function init(alan, veri) {
        kap = alan;
        temizle();
        T = null;
        gorsel();
        if (veri && veri.yalniz) bolumBasla(veri.bolum);
        else cevrimIci(veri);
    }

    function destroy() {
        temizle();                        // çocuk o arada başka oyun açtıysa oradan atılmasın
        T = null;
        Multiplayer.offAll();
        if (kap) kap.innerHTML = '';
    }

    (window.LobiEk = window.LobiEk || {})[id] = { menu, yazma };
    return { id, isMultiplayer: true, init, destroy };
})();
