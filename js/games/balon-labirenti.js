/* ============================================
   Balon Labirenti — hub-içi canvas modülü (fizik bulmacası)
   --------------------------------------------
   Tek atış: Kıvırcık'ı (yumuşak dikenli top) geri çek ya da ok tuşlarıyla nişan al, bırak; duvarlardan sekerek
   balonları patlatır. Hepsi patlarsa sıradaki labirent, kalan varsa aynı labirent yeniden.
   Hub seviyesi = bölüm (5 labirent): GameEngine.setTotal(5); temiz → onCorrect, ıska → onWrong; 5. labirentten
   sonra onComplete(bölüm yıldızı). Bölüm geçişini ve sonuç penceresini hub yapar.
   Dosyalar (registry files.js sırasıyla): …-fizik.js (deterministik) → …-levels.js → …-kural.js (yıldız, kayıt,
   yardım) → …-cizim.js (sahne) → bu dosya (akış, girdi, arayüz).
   Kayıt: localStorage 'balonlabirenti_ilerleme' (biçimi kural dosyasında).
   Gözlem kancaları (test): .bl-wrap[data-durum=nisan|ucus|temizlendi|kacirdi|bitti] data-bolum data-labirent
   data-kalan data-balon data-atis data-ipucu data-kademe; BalonLabirenti.durum(). ?dev=1: [ ] labirent atla + konsol.
   ============================================ */
/* global OyunGorsel, Progress */

const BalonLabirenti = (() => {
    const id = 'balon-labirenti';
    const K = window.BALON_LABIRENTI_KURAL, F = window.BALON_LABIRENTI_FIZIK, LEVELS = window.BALON_LABIRENTI_LEVELS || [];
    const levels = (K ? K.BOLUMLER : ['Kova', 'Sekme', 'Baca', 'Kapı', 'Rüzgâr', 'Fırtına']).map((ad) => ({ ad }));
    const S = F ? F.SABIT : null;

    const TEMIZ_S = 1.25;         // temiz → sıradaki labirent (konfeti görülsün)
    const ISKA_S = 0.75;          // ıska → aynı labirent
    const GORSEL_DEVAM_TIK = 96;  // temizlendikten sonra top 0,8 s daha yuvarlanır
    const IPUCU_S = 6;            // labirentin kısa ipucu bu kadar saniye durur (ilk labirentte hep)
    const EL_BEKLE = 5;           // kaç saniye dokunulmazsa çekme hareketi yeniden gösterilir (ilk labirent)

    let container = null, callbacks = null, dom = null, sahne = null, il = null;
    let acilacak = null;          // haritadan / "Devam et"ten gelindi: { bolum, sira } (kart yeniden sorulmaz)
    let bolum = 1, labirentler = [], idx = 0, labirent = null;
    let state = 'destroyed';      // hazir | ucus | temizlendi | iska | bitti | destroyed
    let shot = null, onceki = null, gorselKalan = 0, iska = 0, atis = 0;
    let aim = null, klavye = null, sonYon = 45, sonAtis = null;
    let onizleme = null, onizlemeAnahtar = '', ipucu = null;
    let saat = 0, bekle = null;   // saat: duraklayınca duran oyun saati (s) · bekle: { t, is }
    let yayT = 1, yayGuc = 0, gelis = 0, yuz = { ad: 'bak', son: 0 }, bosta = 0, atisYapildi = false;
    let azHareket = false, mq = null, dev = false;
    let rafId = 0, rafAktif = false, lastTime = 0, accum = 0, panel = null;
    let ipucuSon = 0, hub = 0;    // kısa ipucunun kalkacağı an (bosta) · hub'da yıldızı olan en ileri bölüm
    let sonTapMs = 0, sonPopMs = 0, tostT = 0;
    const dinle = [];             // [hedef, olay, işlev]
    const parmaklar = new Map();  // nişan sırasında sahneye konan parmaklar: pointerId → { x0, y0, x, y, olcek }; biri `aim`dir
    let ikinci = null, sonTik = { t: -1e4 };        // düğmeye konan ikinci parmak · son düğme basışı (yer, an, düğme)
    const ikonInmedi = {};        // ortak ikon → inemediği an

    const kis = (v, a, b) => (v < a ? a : v > b ? b : v);
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok */ } };

    // ---- Küçük DOM yardımcısı ----
    function h(etiket, ozellik, ...cocuk) {
        const el = document.createElement(etiket);
        for (const [k, v] of Object.entries(ozellik || {})) {
            if (v === false || v === null || v === undefined) continue;
            if (k === 'on') el.addEventListener('click', v); else if (k === 'sinif') el.className = v; else el.setAttribute(k, v === true ? '' : v);
        }
        for (const c of cocuk.flat()) if (c || c === 0) el.append(c);
        return el;
    }
    // Ortak ikon; inmezse kırık resim kutusu yerine aynı işi gören yazı işareti
    const YEDEK = { bayrak: '☰', tekrar: '↻', duraklat: 'II', oynat: '›', carpi: '×', yildiz: '★', kilit: '' };
    function ikon(ad, sinif) {
        const yedek = () => h('i', { class: 'bl-yedek bl-yedek--' + ad + (sinif ? ' ' + sinif : ''), 'aria-hidden': 'true' }, YEDEK[ad]);
        if (Date.now() - ikonInmedi[ad] < 4000) return yedek();       // az önce inmedi: harita her açılışta yeniden istemesin
        const r = h('img', { src: OyunGorsel.yol('ortak', ad), alt: '', draggable: 'false', class: sinif });
        r.addEventListener('error', () => { ikonInmedi[ad] = Date.now(); r.replaceWith(yedek()); }, { once: true });
        return r;
    }
    const dugme = (sinif, ik, yazi, ad, on) => h('button', { type: 'button', class: sinif, 'aria-label': ad || yazi, on }, ik && ikon(ik), yazi && h('span', null, yazi));

    // ---- Kayıt ----
    function kayitOku() { try { return K.oku(localStorage.getItem(K.ANAHTAR)); } catch (e) { return K.bos(); } }
    function kayitYaz() { try { localStorage.setItem(K.ANAHTAR, JSON.stringify(il)); } catch (e) { /* gizli pencere: kayıtsız oynanır */ } }

    function hubBolumu() {        // eski sürümde kazanılmış bölüm yıldızları (js/progress.js)
        let b = 0;
        try { levels.forEach((x, i) => { if (Progress.getLevelStars(id, i + 1) > 0) b = i + 1; }); } catch (e) { /* ilerleme yok */ }
        return b;
    }
    // Bölüm yıldızı hub'a beklemeden yazılır (hub yalnız artırır): onComplete kutlamadan sonra gelir, çocuk o arada çıkabilir
    function hubaYaz(b) { try { Progress.setLevelStars(id, b, K.bolumYildizi(il, b)); } catch (e) { /* ilerleme yok */ } }
    // Son labirent geçildi: kalınan yer sıradaki bölümün başı; otuzu da bittiyse yeniden baştan (yıldızlar kalır)
    function bolumBitti() {
        if (bolum < levels.length) K.ilerlet(il, K.kimlik(bolum * K.SIRA)); else il.son = K.kimlik(0);
        kayitYaz();
        hubaYaz(bolum);
    }

    // ---- Init / Destroy ----
    function init(gameArea, level, cbs) {
        container = gameArea;
        callbacks = cbs || {};
        if (!F || !K || !window.BalonSahne || !LEVELS.length) {
            console.error('[BalonLabirenti] dosya eksik (registry files.js sırası: fizik → levels → kural → çizim → modül)');
            return;
        }
        dev = (() => {            // ?dev=1 yalnız yerelde ya da cihazda bo_dev=1 ile: canlıda adres çubuğundan labirent atlanmasın
            try {
                if (new URLSearchParams(location.search).get('dev') !== '1') return false;
                return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || localStorage.getItem('bo_dev') === '1';
            } catch (e) { return false; }
        })();
        bolum = kis(parseInt(level, 10) || 1, 1, levels.length);
        labirentler = LEVELS.filter((m) => m.bolum === bolum);
        GameEngine.setTotal(labirentler.length);
        il = kayitOku();
        levels.forEach((x, i) => { if (K.bolumBittiMi(il, i + 1)) hubaYaz(i + 1); });       // kutlamada çıkılmış eski kayıtlar tamamlanır
        hub = hubBolumu();
        K.hubdan(il, hub);

        // Nereden başlanacak: harita/"Devam et" seçimi > 1. bölümde kalınan yer > bölümün başı; ilerideyse kart sorulur
        let basla = 0, kart = null;
        if (acilacak && acilacak.bolum === bolum) basla = acilacak.sira;
        else if (bolum === 1 && !callbacks.otomatik) {
            const a = K.acilis(il);
            if (a.tur === 'surdur') basla = a.sira;
            if (a.tur === 'kart') kart = a;
        }
        acilacak = null;

        mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
        azHareket = !!(mq && mq.matches);
        saat = 0; bekle = null; atisYapildi = false; sonAtis = null; panel = null;
        domKur();
        sahne = window.BalonSahne.ac({ kok: dom.sahne, wrap: dom.wrap, arka: dom.arka, duvar: dom.duvar, hareket: dom.hareket, yastik: dom.yastik }, F, K);
        girdiBagla();
        labirentYukle(basla).then(() => { if (dom) dom.sahne.classList.add('is-hazir'); });
        // Resimler gecikirse düz çizimle başla; inince sahne kendini yeniler
        setTimeout(() => { if (dom) dom.sahne.classList.add('is-hazir'); }, 1500);
        lastTime = performance.now(); accum = 0;
        rafAktif = true;
        rafId = requestAnimationFrame(dongu);
        if (dev) window.__blDebug = { labirent: () => labirent, dene: (aci, kuvvet) => F.simulate(labirent, { aci, kuvvet }), coz: () => atesle(labirent.cozum) };
        if (kart) devamKarti(kart); else odakla();
    }

    function destroy() {
        state = 'destroyed';
        rafAktif = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        for (const [hedef, olay, is] of dinle) hedef.removeEventListener(olay, is);
        dinle.length = 0;
        parmaklar.clear(); ikinci = null;
        if (sahne) sahne.kapat();
        if (dev && window.__blDebug) delete window.__blDebug;
        if (container) container.innerHTML = '';
        sahne = dom = aim = shot = ipucu = onizleme = bekle = panel = klavye = null;
    }

    // ---- DOM ----
    function domKur() {
        container.innerHTML = '';
        const d = dom = {};
        const tuval = (sinif, ek) => h('canvas', Object.assign({ class: sinif, 'aria-hidden': 'true' }, ek));
        d.arka = tuval('bl-arka');
        d.duvar = h('canvas', { class: 'bl-canvas', tabindex: '0', role: 'application', 'aria-label': 'Balon Labirenti oyun alanı. Ok tuşlarıyla açı ve kuvvet, Enter ile fırlat, R ile yeniden, P ile duraklat.' });
        d.wrap = h('div', { class: 'bl-wrap bl-duz', 'data-durum': 'hazirlaniyor' }, d.duvar);
        d.hareket = tuval('bl-hareket');
        d.yastik = tuval('bl-yastik', { hidden: true });

        d.bolumNo = h('b'); d.bolumAd = h('span'); d.labAd = h('span', { class: 'bl-ad' });
        d.noktalar = h('span', { class: 'bl-noktalar', role: 'img' });
        d.kalan = h('b');
        const balonIkon = h('span', { class: 'bl-balon-ikon', 'aria-hidden': 'true' });
        d.sol = h('div', { class: 'bl-sol' },
            h('div', { class: 'bl-etiket' }, h('div', { class: 'bl-etiket__bas' }, d.bolumNo, d.bolumAd), d.labAd, d.noktalar),
            d.kalanKutu = h('div', { class: 'bl-kalan' }, balonIkon, d.kalan, h('span', null, 'balon')));
        d.yeniden = dugme('bl-dugme bl-yeniden', 'tekrar', 'Yeniden', 'Labirenti yeniden başlat', () => { yeniden(); odakla(); });
        d.sag = h('div', { class: 'bl-sag' },
            dugme('bl-dugme bl-harita-ac', 'bayrak', 'Bölümler', 'Bölümler ve yıldızlar', haritaAc),
            dugme('bl-dugme bl-dur', 'duraklat', 'Duraklat', 'Duraklat', () => duraklat()), d.yeniden);
        d.okumaYazi = h('span'); d.guc = h('i');
        d.okuma = h('div', { class: 'bl-okuma', 'aria-hidden': 'true' }, d.okumaYazi, h('span', { class: 'bl-guc' }, d.guc));
        d.toast = h('div', { class: 'bl-toast', 'aria-hidden': 'true' });
        d.sonra = dugme('bl-dugme bl-sonra', null, 'Bunu sonra çözeyim', 'Bu labirenti sonra çözeyim', sonraya);
        d.sonra.hidden = true;
        d.duyuru = h('div', { class: 'bl-duyuru', role: 'status', 'aria-live': 'polite' });
        d.ui = h('div', { class: 'bl-ui' }, d.sol, d.sag, d.okuma, d.toast, d.sonra, d.duyuru);
        d.sahne = h('div', { class: 'bl-sahne' }, d.arka, d.wrap, d.hareket, d.yastik, d.ui);
        d.sahne.style.setProperty('--bl-renk', window.BalonSahne.BOLUM[bolum - 1].duvar);
        d.sahne.style.setProperty('--bl-koyu', window.BalonSahne.BOLUM[bolum - 1].koyu);
        container.append(d.sahne);
        d.balonIkon = balonIkon;
    }

    const odakla = () => { if (dom && !panel) try { dom.duvar.focus({ preventScroll: true }); } catch (e) { /* eski tarayıcı */ } };

    function gosterge() {
        const kalan = shot ? shot.kalan : labirent.balonlar.length, d = dom;
        d.bolumNo.textContent = bolum + '. bölüm';
        d.bolumAd.textContent = levels[bolum - 1].ad;
        d.labAd.textContent = labirent.ad;
        d.noktalar.textContent = '';
        d.noktalar.setAttribute('aria-label', (idx + 1) + '. labirent, toplam ' + labirentler.length);
        labirentler.forEach((m, i) => d.noktalar.append(h('i', { class: (i === idx ? 'is-simdi' : '') + (il.lab[m.id] > 0 ? ' is-bitti' : '') })));
        d.kalan.textContent = kalan;
        d.kalanKutu.classList.toggle('is-son', kalan === 1);
        Object.assign(d.wrap.dataset, { bolum: String(bolum), labirent: (idx + 1) + '/' + labirentler.length, kalan: String(kalan), balon: String(kalan) });
    }

    function duyur(metin) {
        const el = dom.duyuru;
        el.textContent = '';
        requestAnimationFrame(() => { el.textContent = metin; });
    }
    function tost(tur, sure, ...icerik) {
        dom.toast.replaceChildren(...icerik);
        dom.toast.className = 'bl-toast is-acik is-' + tur;
        tostT = sure;
    }
    function tostKapat() { tostT = 0; if (dom) dom.toast.classList.remove('is-acik'); }

    // Üst ortada aynı anda TEK yazı durur: nişan kutusu > tost > "sonra çözeyim" > labirentin ipucu
    function okumaGuncelle(a) {
        const d = dom, yerVar = state === 'hazir' && !a && tostT <= 0, sonra = yerVar && iska >= K.SONRA_ISKA;
        if (!a) {
            const ilk = yerVar && !sonra && iska === 0 && !aim && !klavye && labirent.ipucu && (K.no(labirent.id) === 0 || bosta < ipucuSon);
            d.okuma.classList.toggle('is-ipucu', !!ilk);
            d.okuma.classList.toggle('is-acik', !!ilk);
            if (ilk) { d.okumaYazi.textContent = labirent.ipucu; d.okuma.style.marginLeft = ''; }
        } else {
            d.okuma.classList.remove('is-ipucu');
            d.okuma.classList.add('is-acik');
            d.okumaYazi.replaceChildren(K.aciYaz(a.aci), h('span', { class: 'bl-okuma__ayrac' }, '·'), 'kuvvet ' + a.kuvvet);
            d.okuma.style.marginLeft = K.okumaYeri(labirent, sahne.yer()) + 'px';
            d.guc.style.transform = 'scaleX(' + a.kuvvet / 100 + ')';
            d.guc.dataset.bant = a.kuvvet > 75 ? 'cok' : a.kuvvet > 40 ? 'orta' : 'az';
        }
        d.sonra.hidden = !sonra;
        if (sonra) d.sonra.style.marginLeft = K.okumaYeri(labirent, sahne.yer()) + 'px';
        // "Yeniden" yalnız yapacak işi varken: uçuşu keser ya da atış sayısını sıfırlar
        d.yeniden.classList.toggle('is-bos', atis === 0 || state === 'temizlendi' || state === 'bitti');
    }

    // ---- Labirent akışı ----
    function labirentYukle(i) {
        idx = kis(i, 0, labirentler.length - 1);
        labirent = labirentler[idx];
        iska = 0; atis = 0; sonYon = K.sagda(labirent) ? 135 : 45; sonAtis = null; ipucuSon = IPUCU_S;
        K.ilerlet(il, labirent.id);
        kayitYaz();
        const soz = sahne.kur(labirent, saat);
        dom.balonIkon.replaceChildren(sahne.oge('balon_' + (idx % 5), 30) || h('i', { class: 'bl-balon-duz' }));
        hazirla();
        duyur('Bölüm ' + bolum + ', labirent ' + (idx + 1) + ': ' + labirent.ad + '. ' + labirent.balonlar.length + ' balon. ' + (labirent.ipucu || ''));
        soz.then(() => { if (dom && sahne && !sahne.resimli()) dom.balonIkon.replaceChildren(h('i', { class: 'bl-balon-duz' })); });
        if (document.activeElement === document.body) odakla();
        return soz;
    }

    // Aynı labirentte nişana dön
    function hazirla() {
        shot = onceki = null; gorselKalan = 0; klavye = onizleme = null; onizlemeAnahtar = '';
        nisanBirak();
        state = 'hazir'; bosta = 0; gelis = 0;
        dom.wrap.dataset.durum = 'nisan';
        const k = K.kademe(iska);
        if (k) {
            ipucu = { yol: K.ipucuYolu(F, labirent, k), kademe: k, alfa: 0 };
            dom.wrap.dataset.ipucu = '1';
            dom.wrap.dataset.kademe = String(k);
        } else { ipucu = null; delete dom.wrap.dataset.ipucu; delete dom.wrap.dataset.kademe; }
        gosterge();
        okumaGuncelle(null);
    }

    function atesle(a) {
        if (state !== 'hazir' || !a || panel) return;
        const uz = aim ? Math.hypot(cekis().dx, cekis().dy) : 30;
        sonAtis = a; sonYon = a.aci; atis++; atisYapildi = true;
        dom.wrap.dataset.atis = a.aci + ',' + a.kuvvet;
        shot = F.createShot(labirent, a);
        onceki = { x: shot.x, y: shot.y, spin: 0 };
        state = 'ucus';
        dom.wrap.dataset.durum = 'ucus';
        klavye = onizleme = ipucu = null;
        nisanBirak();
        delete dom.wrap.dataset.ipucu; delete dom.wrap.dataset.kademe;
        yayT = 0; yayGuc = kis(uz * 0.35, 8, 34);
        sahne.izKapat(false);
        tostKapat();
        okumaGuncelle(null);
        ses('whoosh');
        yuzYap('heyecan', 99);
        if (dev) console.info('[BL] atış', a);
    }

    function atisBitti(sonuc) {
        if (state !== 'ucus') return;
        if (dev) console.info('[BL] sonuç', sonuc, shot.t.toFixed(2) + ' s', shot.patlayan.length + '/' + labirent.balonlar.length);
        if (sonuc === 'temiz') {
            const y = K.yildiz(atis);
            state = 'temizlendi';
            dom.wrap.dataset.durum = 'temizlendi';
            gorselKalan = GORSEL_DEVAM_TIK;
            K.isaretle(il, labirent.id, y);
            if (idx < labirentler.length - 1) { K.ilerlet(il, K.kimlik(K.no(labirent.id) + 1)); kayitYaz(); } else bolumBitti();
            gosterge();
            if (callbacks.onCorrect) callbacks.onCorrect();        // motor başarı sesini çalar
            sahne.kutla(azHareket);
            yuzYap('sevinc', 99);
            tost('basari', 99, h('span', null, y === 3 ? 'Harika atış!' : 'Hepsi patladı!'), yildizlar(y));
            duyur('Labirent temizlendi. ' + y + ' yıldız.');
            okumaGuncelle(null);                                   // kutlamada "Yeniden" gizlenir
            bekle = { t: TEMIZ_S, is: sonraki };
        } else {
            const kalan = shot.kalan, patlayan = shot.patlayan.length;
            state = 'iska';
            dom.wrap.dataset.durum = 'kacirdi';
            iska++;
            if (callbacks.onWrong) callbacks.onWrong();            // motor hata sesini çalar
            yuzYap('saskin', ISKA_S);
            tost('iska', 1.7, kalan <= 2 && patlayan ? 'Az kaldı! ' + kalan + ' balon kaldı.' : patlayan ? patlayan + ' balon patladı, ' + kalan + ' kaldı.' : 'Olmadı, bir daha!');
            duyur('Iskaladın, tekrar dene. ' + kalan + ' balon kaldı.');
            sahne.izKapat(true);
            bekle = { t: ISKA_S, is: () => { hazirla(); gelis = azHareket ? 1 : 0; } };
        }
    }

    const yildizlar = (n) => h('span', { class: 'bl-yildizlar', role: 'img', 'aria-label': n + ' yıldız' }, [1, 2, 3].map((i) => ikon('yildiz', i <= n ? '' : 'is-bos')));

    function sonraki() {
        tostKapat();
        sahne.izKapat(false);
        if (idx < labirentler.length - 1) { labirentYukle(idx + 1); return; }
        state = 'bitti';
        dom.wrap.dataset.durum = 'bitti';
        bolumBitti();
        duyur('Bölüm ' + bolum + ' tamamlandı.');
        if (callbacks.onComplete) callbacks.onComplete(K.bolumYildizi(il, bolum));
    }

    // 6 ıskadan sonra: labirent 0 yıldızla geçilir, haritadan dönülür
    function sonraya() {
        if (state !== 'hazir') return;
        K.isaretle(il, labirent.id, 0);
        kayitYaz();
        sonraki();
        if (state === 'hazir') bilgi('Bölümler\'den geri dönebilirsin.');
        odakla();
    }
    function bilgi(yazi) {                                      // yazı kalkınca labirentin ipucu kendi süresini tam kullanır
        tost('bilgi', 2, yazi);
        ipucuSon = IPUCU_S + 2;
        okumaGuncelle(null);
    }

    function yeniden() {
        if (panel) return;
        if (state === 'ucus') { shot.sonuc = 'iptal'; atisBitti('iptal'); }        // uçuşu kes: ıska sayılır
        else if ((state === 'hazir' || state === 'iska') && atis > 0) {           // baştan: atış sayısı ve iz silinir, yardım kalır
            bekle = null; atis = 0; sonAtis = null; sonYon = K.sagda(labirent) ? 135 : 45;
            tostKapat();
            sahne.kur(labirent, saat);
            hazirla();
            bilgi('Baştan! Yine 3 yıldız alabilirsin.');
        } else if (state === 'hazir') { klavye = onizleme = null; nisanBirak(); okumaGuncelle(null); }
    }

    // ---- Paneller: duraklat, harita, devam kartı (açıkken oyun saati durur) ----
    function panelAc(tur, baslik, ...icerik) {
        panelKapat(true);
        nisanBirak(); onizleme = null;
        if (state === 'hazir' && !klavye) okumaGuncelle(null);
        const bas = h('h2', { class: 'bl-panel__baslik', id: 'bl-panel-baslik' }, baslik);
        panel = { tur, el: h('div', { class: 'bl-perde bl-perde--' + tur }, h('div', { class: 'bl-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bl-panel-baslik' }, bas, ...icerik)) };
        dom.sahne.append(panel.el);
        const ilk = panel.el.querySelector('[data-odak]') || panel.el.querySelector('button');
        if (ilk) ilk.focus({ preventScroll: true });
    }
    function panelKapat(sessiz) {
        if (!panel) return;
        panel.el.remove();
        panel = null;
        if (sessiz) return;
        lastTime = performance.now(); accum = 0;
        odakla();
    }
    const anaDugme = (yazi, ik, on) => { const b = dugme('bl-dugme bl-dugme--ana', ik, yazi, null, on); b.dataset.odak = ''; return b; };

    function duraklat() {
        if (state === 'destroyed' || state === 'bitti') return;
        if (panel) { if (panel.tur !== 'kart') panelKapat(); return; }
        panelAc('dur', 'Mola',
            h('div', { class: 'bl-panel__dugmeler' }, anaDugme('Devam et', 'oynat', () => panelKapat()), dugme('bl-dugme', 'bayrak', 'Bölümler', null, haritaAc)));
    }

    function devamKarti(a) {
        panelAc('kart', 'Kaldığın yer hazır',
            h('p', { class: 'bl-panel__yazi' }, levels[a.bolum - 1].ad + ' bölümü, ' + (a.sira + 1) + '. labirent'),
            h('div', { class: 'bl-panel__dugmeler' },
                anaDugme('Devam et: ' + a.bolum + '. bölüm', 'oynat', () => git(a.bolum, a.sira)),
                dugme('bl-dugme', 'tekrar', 'Baştan', null, () => panelKapat())));
    }

    function haritaAc() {
        if (state === 'destroyed' || state === 'bitti') return;
        if (panel && panel.tur === 'harita') { panelKapat(); return; }
        const acik = K.ulasilan(il, hub), simdi = K.no(labirent.id);
        const kap = dugme('bl-dugme bl-kapat', 'carpi', null, 'Haritayı kapat', () => panelKapat());
        const izgara = h('div', { class: 'bl-harita' }, levels.map((b, i) => {
            const r = window.BalonSahne.BOLUM[i];
            return h('section', { class: 'bl-harita__bolum', style: `--bl-renk:${r.duvar};--bl-koyu:${r.koyu}`, 'aria-label': (i + 1) + '. bölüm: ' + b.ad },
                h('h3', null, h('b', null, i + 1), b.ad),
                h('div', { class: 'bl-harita__sira' }, [0, 1, 2, 3, 4].map((s) => {
                    const n = i * K.SIRA + s, m = LEVELS[n], y = il.lab[m.id], kilitli = n > acik;
                    const el = h('button', {
                        type: 'button', class: 'bl-kare' + (kilitli ? ' is-kilitli' : '') + (n === simdi ? ' is-simdi' : ''), disabled: kilitli, 'data-lab': m.id,
                        'aria-label': (s + 1) + '. labirent, ' + (kilitli ? 'kilitli' : m.ad + (y > 0 ? ', ' + y + ' yıldız' : ', çözülmedi')),
                        on: () => git(i + 1, s),
                    }, h('b', null, s + 1), kilitli ? ikon('kilit', 'bl-kare__kilit') : h('span', { class: 'bl-kare__yildiz' }, [1, 2, 3].map((k) => ikon('yildiz', k <= (y || 0) ? '' : 'is-bos'))));
                    if (n === simdi) el.dataset.odak = '';
                    return el;
                })));
        }));
        panelAc('harita', 'Bölümler', kap, izgara);
    }

    function git(b, sira) {
        ses('tap');
        panelKapat(true);
        if (b === bolum) {
            bekle = null;
            tostKapat();
            sahne.izKapat(false);
            labirentYukle(sira);
            lastTime = performance.now(); accum = 0;
            odakla();
            return;
        }
        acilacak = { bolum: b, sira };
        GameEngine.startGame(GameEngine.getCurrentGame(), b);
    }

    // ---- Nişan ----
    // Çekiş vektörü (dünya birimi, en çok CEKME_MAX)
    function cekis() {
        let dx = (aim.x - aim.x0) / aim.olcek, dy = (aim.y - aim.y0) / aim.olcek;
        const uz = Math.hypot(dx, dy);
        if (uz > S.CEKME_MAX) { dx *= S.CEKME_MAX / uz; dy *= S.CEKME_MAX / uz; }
        return { dx, dy };
    }
    // Tuvalde duran parmak (tableti tutan başparmak, avuç) nişanı tutmasın: çekilmiyorsa sıra yeni parmağın; o da çekilmezse
    // nişan daha çok çekilenindir (topta bekleyen parmağın yanına avuç konunca çekiş boşa gitmesin)
    const uzak = (p) => Math.hypot(p.x - p.x0, p.y - p.y0);
    const duruyor = () => uzak(aim) < 24;
    const nisanBirak = () => { aim = null; parmaklar.clear(); };
    const nisan = () => { if (!aim) return klavye; const c = cekis(); return F.pullToShot(c.dx, c.dy); };
    // Çizimde top görünen alanın dışına çekilmez (yön aynı kalır; kuvveti sayı ve halka gösterir)
    function cekisCizim(c) {
        const b = labirent.baslangic, s = sahne.sinir();
        let k = 1;
        if (c.dx < 0) k = Math.min(k, (b.x - s.x0) / -c.dx);
        if (c.dx > 0) k = Math.min(k, (s.x1 - b.x) / c.dx);
        if (c.dy < 0) k = Math.min(k, (b.y - s.y0) / -c.dy);
        if (c.dy > 0) k = Math.min(k, (s.y1 - b.y) / c.dy);
        k = kis(k, 0, 1);
        return { dx: c.dx * k, dy: c.dy * k };
    }

    function girdiBagla() {
        const bag = (hedef, olay, is, sec) => { hedef.addEventListener(olay, is, sec); dinle.push([hedef, olay, is]); };
        const yer = (e) => { const r = dom.sahne.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        bag(dom.sahne, 'pointerdown', (e) => {
            if (panel || state !== 'hazir' || (e.button !== undefined && e.button > 0) || e.target.closest('button, .bl-panel')) return;
            const [x, y] = yer(e), p = { x0: x, y0: y, x, y, olcek: sahne.cekisOlcegi(y) };
            parmaklar.set(e.pointerId, p);
            e.preventDefault();
            if (aim && !duruyor()) return;                      // süren çekiş ikinci parmakla bozulmaz
            aim = p;
            klavye = null; bosta = 0;
            tostKapat();
            dom.sahne.classList.remove('is-klavye');
            try { dom.sahne.setPointerCapture(e.pointerId); } catch (err) { /* desteklenmiyor */ }
            odakla();
        });
        bag(dom.sahne, 'pointermove', (e) => {
            const p = parmaklar.get(e.pointerId);
            if (!p) return;
            [p.x, p.y] = yer(e);
            if (p !== aim) {
                if (aim && !(duruyor() && uzak(p) > uzak(aim))) return;
                aim = p; bosta = 0;
            }
            okumaGuncelle(nisan());
            e.preventDefault();
        });
        bag(dom.sahne, 'pointerup', (e) => {
            const p = parmaklar.get(e.pointerId);
            parmaklar.delete(e.pointerId);
            if (!p || p !== aim) return;
            [p.x, p.y] = yer(e);
            const a = nisan();
            if (a) atesle(a); else { aim = null; okumaGuncelle(null); }
            e.preventDefault();
        });
        const birak = (e) => { const p = parmaklar.get(e.pointerId); parmaklar.delete(e.pointerId); if (p && p === aim) { aim = null; if (state === 'hazir') okumaGuncelle(null); } };
        bag(dom.sahne, 'pointercancel', birak);
        bag(dom.sahne, 'lostpointercapture', birak);
        bag(dom.sahne, 'contextmenu', (e) => e.preventDefault());
        // Bir parmak ekranda dururken (tableti tutan el) tarayıcı öbür parmağın dokunuşundan "click" üretmez: düğmeler yine çalışsın.
        // Düğmenin üstünde uzun duran parmak (yine tutan el) kalkınca basmış sayılmaz
        const dugmesi = (e) => { const d = document.elementFromPoint(e.clientX, e.clientY); return d && dom.sahne.contains(d) && d.closest('button:not(:disabled)'); };
        bag(dom.sahne, 'pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) ikinci = { id: e.pointerId, d: dugmesi(e), t: e.timeStamp }; });
        bag(dom.sahne, 'pointerup', (e) => {
            const q = ikinci;
            if (!q || e.pointerId !== q.id) return;
            ikinci = null;
            if (q.d && q.d === dugmesi(e) && e.timeStamp - q.t < 900) q.d.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
        });
        // Aynı yere hızlı ikinci dokunuş, ilkinin açtığı pencerede altına denk gelen düğmeye basmış sayılmaz (Mola › Bölümler çift
        // dokununca haritadan başka labirente gidiyordu). Klavye basışında detail 0'dır
        bag(dom.sahne, 'click', (e) => {
            if (!e.detail) return;
            const d = e.target.closest('button'), t = performance.now(), s = sonTik;
            if (t - s.t < 350 && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 24 && (d !== s.d || (s.kod && e.isTrusted))) { e.stopPropagation(); e.preventDefault(); return; }
            if (d) sonTik = { t, x: e.clientX, y: e.clientY, d, kod: !e.isTrusted };
        }, true);
        bag(document, 'keydown', tus);
        bag(document, 'visibilitychange', () => {
            if (!document.hidden) { lastTime = performance.now(); accum = 0; return; }
            if (state === 'ucus' && !panel) duraklat();
            if (aim) { nisanBirak(); okumaGuncelle(null); }         // yarım kalan çekişin "açı · kuvvet" kutusu dönünce ekranda kalmasın
        });
        if (mq && mq.addEventListener) bag(mq, 'change', (e) => { azHareket = e.matches; });
    }

    function tus(e) {
        if (state === 'destroyed' || e.ctrlKey || e.metaKey || e.altKey) return;
        const hedef = e.target instanceof Element ? e.target : null;
        if (hedef && !dom.sahne.contains(hedef) && hedef !== document.body) return;    // araç çubuğu, pencere, giriş alanı
        const k = e.key, dugmede = !!(hedef && hedef.closest('button'));
        dom.sahne.classList.add('is-klavye');                   // odak halkası yalnız klavye kullanılırken
        if (k === 'p' || k === 'P') { e.preventDefault(); if (!e.repeat) duraklat(); return; }
        if (panel) { if (k === 'Tab') panelTab(e); return; }
        if (dev && (k === ']' || k === '[')) { e.preventDefault(); bekle = null; sahne.izKapat(false); labirentYukle(idx + (k === ']' ? 1 : -1)); return; }
        if (k === 'r' || k === 'R') { e.preventDefault(); if (!e.repeat) yeniden(); return; }
        if (state !== 'hazir') { if (k.startsWith('Arrow') || (k === ' ' && !dugmede)) e.preventDefault(); return; }
        if (k.startsWith('Arrow')) {
            e.preventDefault();
            nisanBirak(); bosta = 0;
            tostKapat();
            const n = klavye || sonAtis || K.basNisan(labirent), da = e.shiftKey ? 15 : 3, dk = e.shiftKey ? 20 : 5;
            klavye = {
                aci: (n.aci + (k === 'ArrowLeft' ? da : k === 'ArrowRight' ? -da : 0) + 360) % 360,       // sol ok: yukarı/sola döner
                kuvvet: kis(n.kuvvet + (k === 'ArrowUp' ? dk : k === 'ArrowDown' ? -dk : 0), 10, 100),
            };
            okumaGuncelle(klavye);
        } else if ((k === 'Enter' || k === ' ') && !dugmede) {
            e.preventDefault();
            if (e.repeat) return;                               // basılı kalan tuş hem nişanı açıp hem atmasın
            if (klavye) atesle({ aci: klavye.aci, kuvvet: klavye.kuvvet });
            else { const n = sonAtis || K.basNisan(labirent); klavye = { aci: n.aci, kuvvet: n.kuvvet }; tostKapat(); okumaGuncelle(klavye); }
        }
    }
    function panelTab(e) {                                      // odak panelde kalsın
        const l = [...panel.el.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement);
        if (!l.length) return;
        e.preventDefault();
        l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
    }

    // ---- Döngü: sabit adım (fizik ADIM); çizim iki adım arasını doldurur ----
    function dongu(now) {
        if (state === 'destroyed') { rafAktif = false; return; }
        const dt = kis((now - lastTime) / 1000, 0, 0.1);
        lastTime = now;
        if (!panel) {
            accum += dt;
            while (accum >= S.ADIM) {
                accum -= S.ADIM;
                const p = shot && { x: shot.x, y: shot.y, spin: shot.spin }, s = shot;
                for (let n = hizli(); n > 0; n--) adim();
                if (p && s === shot) onceki = p;             // ara doldurma bütün adımı kapsasın
            }
            zaman(dt);
        }
        if (!document.hidden && dom) ciz();
        if (state !== 'destroyed') rafId = requestAnimationFrame(dongu);
    }

    // Top yavaş yavaş yuvarlanırken beklenmesin: aynı adımlar daha sık atılır (yol ve sonuç değişmez)
    function hizli() {
        if (state !== 'ucus' || shot.t < 3 || (labirent.hareketli || []).length) return 1;       // kayan kapak varsa hız değişmez
        const v = Math.hypot(shot.vx, shot.vy);
        return v < 60 ? 3 : v < 160 ? 2 : 1;
    }

    function adim() {
        if (!shot || !(state === 'ucus' || (state === 'temizlendi' && gorselKalan > 0))) return;
        const sonuc = F.tick(shot, labirent, state === 'temizlendi');
        const now = performance.now();
        for (const o of shot.olaylar) {
            if (o.tip === 'pop') {
                if (now - sonPopMs > 16) { ses('pop'); sonPopMs = now; }
                const b = labirent.balonlar[o.i];
                sahne.patla(b.x, b.y, o.i, azHareket);
                yuzYap('sevinc', 0.45);
                gosterge();
            } else {
                if (o.siddet > 260 && now - sonTapMs > 110) { ses('tap'); sonTapMs = now; }
                if (state === 'ucus') sahne.carp(shot.x, shot.y, o.nx, o.ny, o.siddet, azHareket);
                if (o.siddet > 420 && yuz.ad !== 'sevinc') yuzYap('saskin', 0.28);
            }
        }
        if (state === 'temizlendi') { gorselKalan--; return; }
        sahne.izEkle(shot.x, shot.y);
        if (sonuc) atisBitti(sonuc);
    }

    function yuzYap(ad, sure) { yuz = { ad, son: saat + sure }; }

    function zaman(dt) {
        saat += dt; bosta += dt; yayT += dt;
        gelis = Math.min(1, gelis + dt / 0.28);
        sahne.ilerlet(dt);
        if (bosta >= ipucuSon && bosta - dt < ipucuSon && state === 'hazir' && !aim && !klavye) okumaGuncelle(null);
        if (ipucu) ipucu.alfa = Math.min(1, ipucu.alfa + dt / 0.25);
        if (tostT > 0 && tostT < 90) { tostT -= dt; if (tostT <= 0) { tostKapat(); if (state === 'hazir') okumaGuncelle(nisan()); } }
        if (saat > yuz.son) yuz = { ad: state === 'ucus' ? 'heyecan' : 'bak', son: Infinity };
        if (bekle) { bekle.t -= dt; if (bekle.t <= 0) { const is = bekle.is; bekle = null; is(); } }
    }

    // İlk labirentte çekme hareketini gösteren el: çanağı da yanında çeker, bırakınca çanak geri döner
    function gosteri() {
        if (azHareket || panel || state !== 'hazir' || aim || klavye || idx !== 0 || bolum !== 1 || (atisYapildi && bosta < EL_BEKLE) || iska >= 2) return null;
        const u = ((bosta - (atisYapildi ? EL_BEKLE : 0.5)) % 3.2) / 3.2;
        if (u < 0) return null;
        const a = labirent.cozum.aci * Math.PI / 180, uz = labirent.cozum.kuvvet * 0.95, yum = (x) => { const v = kis(x, 0, 1); return v * v * (3 - 2 * v); };
        const c = yum((u - 0.16) / 0.34) * uz, dx = -Math.cos(a), dy = Math.sin(a), birakti = u > 0.62;
        return {
            cekis: birakti ? null : { dx: dx * c, dy: dy * c }, aci: labirent.cozum.aci,
            yay: birakti ? Math.exp(-(u - 0.62) * 22) * Math.cos((u - 0.62) * 70) * 20 : 0,
            el: { dx: dx * c + 2, dy: dy * c + 4, alfa: kis(Math.min(u / 0.1, (0.82 - u) / 0.12), 0, 1), bas: u > 0.12 && !birakti },
        };
    }

    function ciz() {
        const nis = state === 'hazir', b = labirent.baslangic, gos = gosteri();
        const a = nis ? nisan() : null, ham = nis && aim ? cekis() : null;
        let c = ham ? cekisCizim(ham) : null, yay = 0;
        if (a) {
            sonYon = a.aci;
            const ah = a.aci + ':' + a.kuvvet;
            if (ah !== onizlemeAnahtar || !onizleme) { onizleme = K.onizleme(F, labirent, a); onizlemeAnahtar = ah; }
            if (!aim) { const r = a.aci * Math.PI / 180; c = cekisCizim({ dx: -Math.cos(r) * a.kuvvet * 0.6, dy: Math.sin(r) * a.kuvvet * 0.6 }); }
        } else onizleme = null;
        if (!nis && yayT < 0.7) yay = Math.exp(-yayT * 7) * Math.cos(yayT * 34) * yayGuc;
        if (gos) { c = gos.cekis; yay = gos.yay; }

        const alfa = accum / S.ADIM;
        let top;
        if (nis) {
            // Beklerken çanakta hafifçe zıplar; gözü en yakın balonda
            const zip = c || azHareket ? 0 : Math.abs(Math.sin(saat * 3.4)) * 3.2;
            const u = gelis - 1, buyu = azHareket ? 1 : 1 + 2.7 * u * u * u + 1.7 * u * u;
            top = { x: b.x + (c ? c.dx : 0), y: b.y + (c ? c.dy : 0) - zip, ziplama: zip, don: 0, k: Math.max(0.01, buyu), yuz: a || (gos && gos.cekis) ? 'heyecan' : yuz.ad, bakX: K.sagda(labirent) ? -1.4 : 1.4, egim: c || azHareket ? 0 : Math.sin(saat * 1.7) * 0.07 };
        } else if (shot) {
            const p = onceki || shot, x = p.x + (shot.x - p.x) * alfa, y = p.y + (shot.y - p.y) * alfa;
            top = { x, y, don: p.spin + (shot.spin - p.spin) * alfa, yuz: yuz.ad, egim: kis(shot.vx / 2600, -0.25, 0.25), bakX: kis(shot.vx / 300, -1.6, 1.6), bakY: kis(shot.vy / 500, -1, 1) };
            if (state === 'iska') top.k = kis(bekle ? bekle.t / 0.25 : 0, 0.01, 1);
        }
        sahne.kareCiz({
            durum: dom.wrap.dataset.durum, t: saat, az: azHareket, zaman: shot ? Math.max(0, shot.t - (state === 'ucus' ? (1 - alfa) * S.ADIM : 0)) : 0,
            top, patladi: shot && shot.patladi, cekis: nis ? c : null, cekisHam: ham, yon: gos ? gos.aci : sonYon, yay, atis: a, onizleme, ipucu, el: gos && gos.el, gosteri: !!gos,
        });
    }

    function durum() { return { rafAktif, state, labirentIdx: idx, bolum, iska, atis, sonAtis, panel: panel && panel.tur, yer: sahne && sahne.yer() }; }

    return { id, levels, init, destroy, durum };
})();
