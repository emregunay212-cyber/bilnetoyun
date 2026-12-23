/* ============================================
   OYUN: Kod Macerası (tek kişilik) — dalgıç robot Köpük
   --------------------------------------------
   Çocuk blokları dizer, "Başlat"a basar; Köpük kumda adım adım yürür, incileri alır, sandığı açar.
   6 dünya x 5 bölüm: oklar → inci → Tekrarla → akıntı → istiridye kapısı → Paket. Hub seviyesi = dünya.
   Kurallar: kod-macerasi-motor.js · bölümler: kod-macerasi-bolumler.js · sahne: kod-macerasi-cizim.js
   Kayıt: kodmacerasi_ilerleme = { v:1, bolum:{ '1-1':3, … }, hub:{ 1:1 } } (0: "sonra yaparım"; hub: yıldızı yazılan dünya) + hub yıldızı (dünya ortalaması)
   Klavye: oklar · T Tekrarla · 2-5 kaç kez · K Paket · Boşluk ya da Escape kutudan/paketten çık · Sil · Enter Başlat · S Adım · P Dur
   Zaman: her şey tek rAF döngüsünde, dt ile akar; sekme gizlenince durur. Online sürüm ayrı dosyalardadır (kod-macerasi-mp.js).
   ============================================ */

// Eski sürümden kalmış sekme bu dosyayı kendi eski listesiyle istediyse yeni parçalar inmemiştir: sayfa bir kez yenilenir (bkz. buz-kulesi.js)
try {
    if (!window.KmCizim && !sessionStorage.getItem('bo_eski_sekme')) {
        sessionStorage.setItem('bo_eski_sekme', 'kod-macerasi');
        location.replace(location.pathname + '?oyun=kod-macerasi');
    }
} catch (e) { /* depolama kapalı: yenilemeden devam */ }

/* global KmMotor, KmBolumler, KmCizim, OyunGorsel */

const KodMacerasi = (() => {
    const id = 'kod-macerasi';
    const levels = window.KmBolumler ? KmBolumler.map((d) => ({ ad: d.ad })) : [{}, {}, {}, {}, {}, {}];   // hub seviyesi = dünya
    const BOLUM = 5, KAYIT = 'kodmacerasi_ilerleme';
    const YURU = 0.44, SURUKLE = 0.26, ARA = 0.10, CARP = 0.42, DONUS = 0.7;      // saniye (hız x1)
    const YON_ADI = { U: 'Yukarı', R: 'Sağa', D: 'Aşağı', L: 'Sola' };
    const TUS = { ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L' };
    const OK_ACI = { U: 0, R: 90, D: 180, L: 270 };
    const CIKIS = 'Kutudan çıkmak için Boşluk tuşuna bas.';
    const BEKLE = 3000;          // ms: resimler bu kadar gecikirse oyun düz şekillerle başlar (inince yerlerine gelirler)
    const CIFT = 500;            // ms: Başlat/Dur düğmesine bundan hızlı ikinci dokunuş çift dokunmadır, tersini yapmaz
    const KISA = '(orientation: portrait) and (max-width: 599px), (orientation: landscape) and (max-height: 520px)';      // telefon: yardım düğmeleri Program satırına geçer

    let kap = null, cb = null, el = {}, sahne = null, raf = 0, sonAn = 0, bekleyen = [];
    let dunya = 1, no = 0, B = null, H = null, hedef = 0, hazirMi = false;
    let program = [], paket = [], imlec = { yer: 'ana', i: 0 }, delik = 0;
    let durum = 'bos';           // bos | kart | bekle | calis | adim (bloklar arasında bekler) | hata | donus | kutla
    let kos = null, hiz = 1, deneme = 0, vurgu = null, hatali = null, silTekrar = 0, silParmak = 0, kalkti = -1000, hazirSaati = 0;
    const basili = new Map();    // parmak kalkınca iş görecek basışlar: pointerId → { e, f }
    let gecisAn = -CIFT, odakKutu = -1, boslukSoylendi = false;
    let fareDugme = null;        // son basılan düğme (fare, parmak): üst çubuktaki düğme basınca odakta kalır ama Enter ve Boşluk oyunundur
    let kayit = { v: 1, bolum: {} };

    // ---------------------------------------------------------------- küçük yardımcılar
    function h(ad, ozellik, ...cocuk) {
        const e = document.createElement(ad);
        for (const k in ozellik || {}) {
            const v = ozellik[k];
            if (v === null || v === undefined || v === false) continue;
            if (k === 'class') e.className = v;
            else if (k === 'text') e.textContent = v;
            else if (k === 'bas') basinca(e, v);
            else if (k === 'birak') birakinca(e, v);
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
            else e.setAttribute(k, v);
        }
        cocuk.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) e.append(c); });
        return e;
    }
    /* Parmakla basış işaretçi olaylarıyla görülür: ekranda duran başka bir parmak varken tarayıcı tıklama üretmez. Tıklama yalnız klavye ve
       ekran okuyucu içindir; parmağın ardından gelen tıklama kapta yutulur (tiklamaYut), böylece hiçbir basış iki kez sayılmaz. */
    /** Parmak değer değmez çalışır. */
    function basinca(e, f) {
        e.addEventListener('pointerdown', (o) => { if (o.button) return; o.preventDefault(); f(o); });
        e.addEventListener('click', f);
    }
    /** Parmak aynı ögenin üstünde kalkınca çalışır (şeritteki blok, kart, harita): kaydırmak ya da sürüklemek isterken seçilmesin. */
    function birakinca(e, f, uygun) {
        e.addEventListener('pointerdown', (o) => { if (!o.button && (!uygun || uygun(o))) basili.set(o.pointerId, { e, f }); });
        e.addEventListener('click', (o) => { if (!uygun || uygun(o)) f(o); });
    }
    function parmakKalkti(o) {
        const b = basili.get(o.pointerId);
        kalkti = performance.now();
        parmakGitti(o);
        if (!b || b.e.disabled || !b.e.isConnected || b.e.closest('[inert]')) return;       // işaretçi olayları kapalı düğmeye de gelir: kilitli bölüm açılmasın
        const k = b.e.getBoundingClientRect();
        if (o.clientX >= k.left && o.clientX <= k.right && o.clientY >= k.top && o.clientY <= k.bottom) b.f(o);
    }
    function parmakGitti(o) { basili.delete(o.pointerId); if (o.pointerId === silParmak) silTekrar = 0; }
    function tiklamaYut(o) { if (o.detail && performance.now() - kalkti < 700) o.stopPropagation(); }
    const kirik = (e) => e.target.classList.add('kms-kirik');      // inmeyen resmin yerinde kırık resim simgesi durmasın
    const ikon = (ad, sinif) => h('img', { onerror: kirik, src: OyunGorsel.yol('ortak', ad), alt: '', class: sinif, draggable: 'false' });
    const resim = (ad, sinif) => h('img', { onerror: kirik, src: OyunGorsel.yol('kod-macerasi', ad), alt: '', class: sinif, draggable: 'false' });
    function okSimge(yon) {
        const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path');
        s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'kms-ok');
        s.style.transform = `rotate(${OK_ACI[yon]}deg)`;
        p.setAttribute('d', 'M24 8 L40 25 H30 V39 H18 V25 H8 Z');
        s.append(p);
        return s;
    }
    const ses = (ad) => { try { AudioManager.play(ad); } catch (e) { /* ses yok: oyun sürer */ } };
    const sonra = (f, sn) => bekleyen.push({ f, t: sn });          // oyun zamanıyla: sekme gizliyken işlemez, destroy'da silinir
    const bolumAdi = (d, n) => d + '-' + (n + 1);
    const blokSay = () => KmMotor.say(program, paket);
    const bloklar = () => B.bloklar || KmBolumler[dunya - 1].bloklar;
    const tekrarVar = () => bloklar() === 'tekrar' || bloklar() === 'hepsi';
    const paketVar = () => bloklar() === 'paket' || bloklar() === 'hepsi';
    const duzenlenir = () => durum === 'bekle' || durum === 'hata' || durum === 'donus' || durum === 'adim';

    // ---------------------------------------------------------------- kayıt
    function oku() {
        kayit = { v: 1, bolum: {} };
        try {
            const v = JSON.parse(localStorage.getItem(KAYIT) || 'null');
            if (v && typeof v === 'object' && v.bolum && typeof v.bolum === 'object') {
                for (const k in v.bolum) if (/^[1-6]-[1-5]$/.test(k)) kayit.bolum[k] = Math.max(0, Math.min(3, Math.floor(v.bolum[k]) || 0));
                if (v.hub && typeof v.hub === 'object') kayit.hub = v.hub;
            }
        } catch (e) { /* bozuk kayıt: baştan */ }
    }
    function yazKayit() { try { localStorage.setItem(KAYIT, JSON.stringify(kayit)); } catch (e) { /* depolama kapalı */ } }
    /** Son bölümü geçilmiş dünyanın hub yıldızı: beş bölümün ortalaması. */
    const dunyaYildizi = (d) => Math.max(1, Math.min(3, Math.round([0, 1, 2, 3, 4].reduce((a, i) => a + (kayit.bolum[bolumAdi(d, i)] || 0), 0) / BOLUM)));
    /** Biten dünyanın yıldızı hemen yazılır: kutlama sürerken çıkan çocuk onu kaybetmesin. Açılışta yıldızı yazılmamış eski kayıt bir kez
        tamamlanır; yazılan dünya kayit.hub'da durur, yoksa yöneticinin sıfırladığı yıldız her açılışta geri gelirdi. */
    function yildizYaz(L) {
        L = L.filter((d) => kayit.bolum[bolumAdi(d, BOLUM - 1)] !== undefined);
        if (!L.length) return;
        try {
            L.forEach((d) => { Progress.setLevelStars(id, d, dunyaYildizi(d)); kayit.hub = { ...kayit.hub, [d]: 1 }; });
            App.updateStarCounter();
        } catch (e) { return; }
        yazKayit();
    }
    const sira = (ad) => (ad[0] - 1) * BOLUM + (ad[2] - 1);
    const siradan = (n) => bolumAdi(Math.floor(n / BOLUM) + 1, n % BOLUM);
    /** Açık olan en ileri bölüm (geçilen ya da "sonra yaparım" denenin bir sonrası). */
    function enIleri() { return Math.min(29, Math.max(0, ...Object.keys(kayit.bolum).map((k) => sira(k) + 1))); }
    const hazineSay = () => Object.values(kayit.bolum).filter((v) => v > 0).length;
    function devamYeri() {
        const n = enIleri();
        if (!kayit.bolum[siradan(n)]) return siradan(n);
        for (let i = 0; i < 30; i++) if (!kayit.bolum[siradan(i)]) return siradan(i);
        for (let i = 0; i < 30; i++) if (kayit.bolum[siradan(i)] < 3) return siradan(i);
        return '1-1';
    }

    // ---------------------------------------------------------------- kuruluş
    function init(alan, seviye, geriler) {
        destroy();
        kap = alan; cb = geriler;
        dunya = seviye; no = 0; gecisAn = -CIFT;
        if (!geriler.otomatik) hiz = 1;                             // kendiliğinden gelen dünyada seçilen hız sürer
        oku();
        yildizYaz([1, 2, 3, 4, 5, 6].filter((d) => !(kayit.hub && kayit.hub[d])));
        document.addEventListener('keydown', tusla);
        document.addEventListener('pointerdown', dugmeyeBasildi, true);
        document.addEventListener('pointerup', parmakKalkti);
        document.addEventListener('pointercancel', parmakGitti);
        kur();
        sahne = KmCizim.kur(el.tuval);
        GameEngine.setTotal(BOLUM);
        ac(dunya, 0);
        const benim = sahne;
        const basla = () => { if (sahne === benim) { hazirMi = true; el.kok.classList.add('hazir'); } };
        benim.hazir.then(basla);
        hazirSaati = setTimeout(basla, BEKLE);
        if (seviye === 1 && !geriler.otomatik && Object.keys(kayit.bolum).length) kartAc();
        sonAn = performance.now();
        raf = requestAnimationFrame(dongu);
    }

    function destroy() {
        cancelAnimationFrame(raf);
        clearTimeout(hazirSaati);
        basili.clear();
        raf = 0; bekleyen = []; kos = null; durum = 'bos'; hazirMi = false; silTekrar = 0;
        document.removeEventListener('keydown', tusla);
        document.removeEventListener('pointerdown', dugmeyeBasildi, true);
        document.removeEventListener('pointerup', parmakKalkti);
        document.removeEventListener('pointercancel', parmakGitti);
        if (sahne) { sahne.kapat(); sahne = null; }
        if (el.gozcu) el.gozcu.disconnect();
        if (kap) kap.replaceChildren();
        el = {}; kap = null;
    }

    function kur() {
        el.tuval = h('canvas', { class: 'kms-tuval', role: 'img' });
        el.dunyaAd = h('span', { class: 'kms-dunya-ad' });
        el.noktalar = h('span', { class: 'kms-noktalar' });
        el.inci = h('span', { class: 'kms-cip kms-inci' });
        el.soz = h('p', { class: 'kms-soz', 'aria-live': 'polite' });
        el.ust = h('div', { class: 'kms-ust' },
            h('div', { class: 'kms-cip kms-dunya' }, el.dunyaAd, el.noktalar),
            el.konus = h('div', { class: 'kms-konus' }, h('span', { class: 'kms-yuz' }, resim('kopuk_portre')), el.soz),
            h('div', { class: 'kms-ust-sag' }, el.inci, h('button', { type: 'button', class: 'kms-yuvarlak kms-harita-dugme', 'aria-label': 'Haritayı aç', bas: haritaAc }, resim('i_harita'))));
        el.kutlama = h('div', { class: 'kms-kutlama', hidden: '' });
        el.ampul = h('button', { type: 'button', class: 'kms-yardim kms-ampul', hidden: '', 'aria-label': 'İpucu', bas: ipucuVer }, ikon('ampul'), h('span', { text: 'İpucu' }));
        el.atla = h('button', { type: 'button', class: 'kms-yardim kms-atla', hidden: '', bas: atla }, h('span', { text: 'Sonra yaparım' }));
        el.sahne = h('div', { class: 'kms-sahne' }, el.tuval, el.ust, el.kutlama, el.yardim = h('div', { class: 'kms-yardimlar' }, el.ampul, el.atla));

        el.sayac = h('div', { class: 'kms-sayac' });
        el.serit = h('div', { class: 'kms-serit', role: 'list', 'aria-label': 'Program' });
        el.serit.addEventListener('scroll', () => el.serit.classList.toggle('kaymis', el.serit.scrollTop > 1));        // kayan bloklar başlık yazısının altına girmesin
        el.program = h('div', { class: 'kms-kutu kms-program' }, el.baslik = h('div', { class: 'kms-baslik' }, h('span', { class: 'kms-baslik-ad', text: 'Program' }), el.sayac), el.serit);
        birakinca(el.program, disari, (e) => [el.program, el.serit, el.baslik].includes(e.target));        // panonun boş yerine dokunmak kutudan çıkarır: küçük ekranda dıştaki yuva altta kalabiliyor
        el.paketSerit = h('div', { class: 'kms-serit', role: 'list', 'aria-label': 'Paketin içi' });
        el.paketKutu = h('div', { class: 'kms-kutu kms-paket', hidden: '' }, h('div', { class: 'kms-baslik' }, resim('i_paket'), h('span', { text: 'Paketin içi' })), el.paketSerit);
        el.palet = h('div', { class: 'kms-palet', role: 'group', 'aria-label': 'Bloklar' });
        el.dugme = {};
        for (const y of ['L', 'U', 'D', 'R']) el.palet.append(el.dugme[y] = h('button', { type: 'button', class: 'kms-blok kms-' + y, 'aria-label': YON_ADI[y] + ' bloğu ekle', bas: () => ekle(y) }, okSimge(y)));
        el.palet.append(el.dugme.T = h('button', { type: 'button', class: 'kms-blok kms-T kms-genis', 'aria-label': 'Tekrarla kutusu ekle', bas: () => ekle('T') }, ikon('tekrar'), h('span', { text: 'Tekrarla' })));
        el.palet.append(el.dugme.P = h('button', { type: 'button', class: 'kms-blok kms-P kms-genis', 'aria-label': 'Paketi çağır', bas: () => ekle('P') }, resim('i_paket'), h('span', { text: 'Paket' })));
        el.sil = h('button', { type: 'button', class: 'kms-dugme kms-sil', 'aria-label': 'Son bloğu sil', bas: silBas }, silSimge());
        el.adim = h('button', { type: 'button', class: 'kms-dugme kms-adim', bas: () => baslat(true) }, 'Adım');
        el.basla = h('button', { type: 'button', class: 'kms-dugme kms-basla', bas: baslaBas });
        el.hiz = h('button', { type: 'button', class: 'kms-dugme kms-hiz', bas: () => { hiz = hiz === 1 ? 2 : 1; ses('tap'); dugmeler(); } });
        el.raf = h('div', { class: 'kms-gozler' });
        el.rafKutu = h('div', { class: 'kms-kutu kms-hazinelik' }, el.rafAd = h('div', { class: 'kms-baslik' }), el.raf);
        el.panel = h('div', { class: 'kms-panel' }, el.rafKutu, el.paketKutu, el.program, el.palet, h('div', { class: 'kms-islem' }, el.sil, el.adim, el.basla, el.hiz));
        el.kok = h('div', { class: 'kms-wrap' }, el.sahne, el.panel);
        el.kok.addEventListener('click', tiklamaYut, true);
        el.kok.addEventListener('contextmenu', (e) => e.preventDefault());      // uzun basınca tarayıcı menüsü açılmasın
        kap.append(el.kok);
        // Sahnenin üstündeki yazılar haritayı örtmesin: kapladıkları yer sahneye bildirilir
        el.gozcu = window.ResizeObserver ? new ResizeObserver(payla) : null;
        if (el.gozcu) { el.gozcu.observe(el.ust); el.gozcu.observe(el.sahne); }
    }
    function silSimge() {
        const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path');
        s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'kms-silsimge');
        p.setAttribute('d', 'M16 11 H40 V37 H16 L6 24 Z M22 19 L32 29 M32 19 L22 29');
        s.append(p);
        return s;
    }
    function payla() {
        if (!sahne) return;
        const telefon = window.matchMedia(KISA).matches, yer = telefon ? el.baslik : el.sahne;
        el.kok.classList.toggle('kms-kisa', telefon);
        if (el.yardim.parentNode !== yer) yer.insertBefore(el.yardim, telefon ? el.sayac : null);
        const kisa = el.sahne.clientHeight < 330, yan = el.sahne.clientWidth < 460 ? 4 : 10;     // dar telefonda her piksel kareye
        sahne.pay({ ust: el.ust.offsetHeight + (kisa ? 6 : 12), alt: (kisa ? 6 : 14) + (telefon ? 0 : el.yardim.offsetHeight), sol: yan, sag: yan });
    }

    function yardimKoy(ampul, atlama) {
        el.ampul.hidden = !ampul; el.atla.hidden = !atlama;
        el.program.dataset.yardim = ampul + atlama;                 // 0 | 1 | 2 düğme
    }

    // ---------------------------------------------------------------- bölüm
    function ac(d, n) {
        dunya = d; no = n;
        B = KmBolumler[d - 1].bolumler[n];
        H = KmMotor.kur(B);
        hedef = KmMotor.say(KmMotor.oku(B.cozum), (B.paket || '').split(''));
        program = []; paket = (B.hazir || '').split('').filter(Boolean);
        imlec = paketVar() && !paket.length ? { yer: 'paket', i: 0 } : { yer: 'ana', i: 0 };
        delik = 0; deneme = 0; kos = null; vurgu = hatali = null; bekleyen = []; odakKutu = -1; boslukSoylendi = !!B.rehber;
        sahne.bolum(H, d, d * 10 + n);
        sahne.ipucu(null); sahne.uyari(null);
        el.kutlama.hidden = true;
        yardimKoy(0, 0);
        el.dunyaAd.textContent = KmBolumler[d - 1].ad;
        el.noktalar.replaceChildren(...KmBolumler[d - 1].bolumler.map((_, i) => h('i', { class: i === n ? 'simdi' : kayit.bolum[bolumAdi(d, i)] ? 'bitti' : '' })));
        el.noktalar.setAttribute('aria-label', `${n + 1}. bölüm, 5 bölümden`);
        el.noktalar.setAttribute('role', 'img');
        el.tuval.setAttribute('aria-label', `${KmBolumler[d - 1].ad}, ${n + 1}. bölüm: ${H.en} sütun, ${H.boy} satır kumluk. Köpük'ü sandığa götür.`);
        el.paketKutu.hidden = !paketVar();
        el.rafKutu.hidden = paketVar();
        rafCiz();
        el.dugme.T.hidden = !tekrarVar();
        el.dugme.P.hidden = !paketVar();
        el.palet.dataset.sayi = 4 + (tekrarVar() ? 1 : 0) + (paketVar() ? 1 : 0);
        el.kok.dataset.bolum = bolumAdi(d, n);
        el.kok.style.setProperty('--yuva', B.yuva);
        el.serit.scrollTop = 0;                                     // önceki bölümün kaydırması kalmasın
        soyle(B.ilk);
        inciGoster(0);
        durumKoy('bekle');
        ciz();
        payla();
    }
    /** Geniş ekranda bu dünyanın hazine rafı: bulunan parlar, bulunmayan gölge olarak bekler. */
    function rafCiz(yeni) {
        const D = KmBolumler[dunya - 1], bulunan = D.bolumler.filter((_, n) => kayit.bolum[bolumAdi(dunya, n)] > 0).length;
        el.rafAd.replaceChildren(h('span', { text: 'Hazinelerim' }), h('span', { class: 'kms-sayac', text: `${bulunan}/${BOLUM}` }));
        el.raf.replaceChildren(...D.bolumler.map((_, n) => {
            const var_ = kayit.bolum[bolumAdi(dunya, n)] > 0;
            return h('span', { class: (var_ ? 'var' : 'yok') + (n === yeni ? ' yeni' : '') }, sahne.hazineResmi(`${dunya - 1}${n}`, 56));
        }));
    }
    function durumKoy(d) { durum = d; el.kok.dataset.durum = d; dugmeler(); }
    function soyle(yazi, tur) {
        el.konus.className = 'kms-konus' + (tur ? ' ' + tur : '') + (yazi ? '' : ' bos') + (yazi === B.ilk ? ' ilk' : '');     // boşken de yer tutar: harita oynamaz
        el.kok.classList.toggle('sozlu', !!yazi);                   // küçük telefonda söz, dünya adının yerine geçer (haritayı örtmez)
        el.kok.classList.toggle('ilk-soz', yazi === B.ilk);
        if (yazi) el.soz.textContent = yazi;
    }
    function inciGoster(alinan) {
        el.inci.hidden = !H.inciler.length;
        if (H.inciler.length) el.inci.replaceChildren(h('b', { class: 'kms-inci-top' }), `${alinan}/${H.inciler.length}`);
        el.inci.setAttribute('aria-label', `${alinan} inci alındı, ${H.inciler.length} inci var`);
    }

    // ---------------------------------------------------------------- program düzenleme
    /** Çalıştırma izleri (çerçeve, yarım yol) silinir: robot başa döner, çocuk düzenlemeye devam eder. */
    function duzenle() {
        if (!duzenlenir()) return false;
        if (durum !== 'bekle') { kos = null; bekleyen = []; basaAl(); durumKoy('bekle'); soyle(B.ilk); } else if (el.konus.classList.contains('uyari')) soyle(B.ilk);
        hatali = null; vurgu = null;
        sahne.uyari(null);
        return true;
    }
    function basaAl() { sahne.geri(false); sahne.robot.balon = 0; sahne.izSil(); inciGoster(0); }

    function ekle(ne) {
        if (!duzenle()) return;
        if (blokSay() >= B.yuva) { ses('error'); titre(el.serit); soyle(`Yer kalmadı. En çok ${B.yuva} blok koyabilirsin.`, 'uyari'); return; }
        if (imlec.yer === 'paket' && ne !== 'P' && ne !== 'T') {
            if (paket.length >= KmMotor.PAKET_EN_COK) { titre(el.paketSerit); ses('error'); soyle('Paket doldu. Şimdi Paket bloğuna bas!', 'uyari'); return; }
            paket.splice(imlec.i, 0, ne);
            imlec.i++;
            if (paket.length >= KmMotor.PAKET_EN_COK) imlec = { yer: 'ana', i: program.length };
        } else if (imlec.yer === 'tekrar' && ne !== 'T') {
            const T = program[imlec.i];
            T.ic.splice(imlec.j, 0, ne);
            imlec.j++;
            if (T.ic.length >= KmMotor.IC_EN_COK) { odakKutu = imlec.i; imlec = { yer: 'ana', i: imlec.i + 1 }; cikildi(); }
        } else {
            if (imlec.yer === 'paket') imlec = { yer: 'ana', i: program.length };
            if (imlec.yer === 'tekrar') imlec = { yer: 'ana', i: imlec.i + 1 };
            const i = Math.min(imlec.i, program.length);
            if (ne === 'T') {
                if (blokSay() + 2 > B.yuva) { ses('error'); titre(el.serit); soyle('Tekrarla kutusu için iki boş yer gerekir.', 'uyari'); return; }
                program.splice(i, 0, { t: 'T', n: 2, ic: [] });
                imlec = { yer: 'tekrar', i, j: 0 };
                delik = 0;
            } else {
                program.splice(i, 0, ne);
                if (delik > 0) delik--;
                imlec = { yer: 'ana', i: delik > 0 ? i + 1 : program.length };
            }
        }
        ses('tap');
        ciz(true);
    }

    /** Programdaki bloğa dokununca çıkar; yeni blok aynı yere girer (hatalı bloğu değiştirmek tek dokunuş + tek dokunuş). */
    function cikar(yer, i, j) {
        if (!duzenle()) return;
        if (yer === 'paket') { paket.splice(i, 1); imlec = { yer: 'paket', i }; }
        else if (yer === 'tekrar') { program[i].ic.splice(j, 1); imlec = { yer: 'tekrar', i, j }; }
        else {
            program.splice(i, 1);
            delik = imlec.yer === 'ana' && imlec.i === i && delik > 0 ? delik + 1 : 1;
            if (i >= program.length) delik = 0;
            imlec = { yer: 'ana', i };
        }
        ses('pop');
        ciz();
    }
    function sayiCevir(i, n) {
        if (!duzenle()) return;
        const T = program[i];
        T.n = n || (T.n >= KmMotor.TEKRAR_EN_COK ? KmMotor.TEKRAR_EN_AZ : T.n + 1);
        if (T.ic.length < KmMotor.IC_EN_COK && imlec.yer !== 'tekrar') imlec = { yer: 'tekrar', i, j: T.ic.length };
        odakKutu = i;
        ses('flip');
        ciz();
    }
    /** Kutudan nasıl çıkılırsa çıkılsın "Boşluk tuşuna bas" sözü kalkar. */
    function cikildi() { if (imlec.yer !== 'tekrar' && el.soz.textContent === CIKIS) soyle(B.ilk); }
    function sec(yer, i, j) {
        if (!duzenle()) return;
        delik = 0;
        imlec = yer === 'tekrar' ? { yer, i, j } : { yer, i };
        cikildi();
        ses('tap');
        ciz();
    }
    /** Kutudan ya da paketten dışarı: Boşluk, Escape ya da panonun boş yerine dokunmak. Dıştaki boş yuvaya dokunmak da aynı işi görür. */
    function disari() {
        if (imlec.yer === 'ana') return;
        sec('ana', imlec.yer === 'tekrar' ? imlec.i + 1 : program.length);
    }
    /** Sil tuşu: imlecin solundaki blok, solda blok yoksa sondaki; kutu boşsa kutunun kendisi. Program doluyken hiç sessiz kalmaz. */
    function sil() {
        if (!duzenle()) return;
        if (imlec.yer === 'paket') { if (!paket.length) return; imlec.i = (imlec.i || paket.length) - 1; paket.splice(imlec.i, 1); }
        else if (imlec.yer === 'tekrar') {
            const T = program[imlec.i];
            if (T.ic.length) { imlec.j = (imlec.j || T.ic.length) - 1; T.ic.splice(imlec.j, 1); }
            else { program.splice(imlec.i, 1); imlec = { yer: 'ana', i: program.length }; }
        } else {
            if (!program.length) return;
            const i = (Math.min(imlec.i, program.length) || program.length) - 1;
            if (typeof program[i] !== 'string' && program[i].ic.length) { program[i].ic.pop(); imlec = { yer: 'tekrar', i, j: program[i].ic.length }; }
            else { program.splice(i, 1); imlec = { yer: 'ana', i: program.length }; }
        }
        delik = 0;
        ses('pop');
        ciz();
    }
    function silBas(o) { if (el.sil.disabled) return; sil(); if (o.type === 'pointerdown') { silTekrar = 0.45; silParmak = o.pointerId; } }       // klavyeyle basış bir blok siler: kalkışı yoktur
    function titre(e) { e.classList.remove('kms-titre'); void e.offsetWidth; e.classList.add('kms-titre'); }

    // ---------------------------------------------------------------- program çizimi (DOM)
    function blokOge(b, sinif, etiket, bas, sayi) {
        return h('button', { type: 'button', role: 'listitem', class: `kms-blok kms-${b} ${sinif || ''}`, 'aria-label': etiket, birak: bas },
            b === 'P' ? resim('i_paket') : okSimge(b), sayi ? h('small', { text: sayi }) : null);
    }
    const bosYuva = (etkin, bas, etiket) => h('button', { type: 'button', role: 'listitem', class: 'kms-yuva' + (etkin ? ' etkin' : ''), 'aria-label': etiket || 'Boş yuva', tabindex: etkin ? null : '-1', birak: bas });
    const ayni = (v, i, j, p) => !!v && v.i === i && v.j === j && (p === undefined || v.p === p);

    function ciz(yeni) {
        const L = [], kalan = B.yuva - blokSay(), adi = (b) => (b === 'P' ? 'Paket' : YON_ADI[b]);
        program.forEach((b, i) => {
            if (imlec.yer === 'ana' && imlec.i === i && kalan > 0) L.push(bosYuva(true, () => {}, 'Yeni blok buraya gelir'));
            if (typeof b === 'string') {
                L.push(blokOge(b, (ayni(vurgu, i, -1) ? 'yanan ' : '') + (ayni(hatali, i, -1) ? 'hatali' : ''), `${i + 1}. blok: ${adi(b)}. Çıkarmak için bas`, () => cikar('ana', i), i + 1));
                return;
            }
            const icte = imlec.yer === 'tekrar' && imlec.i === i, ic = [];
            b.ic.forEach((c, j) => {
                if (icte && imlec.j === j && kalan > 0 && b.ic.length < KmMotor.IC_EN_COK) ic.push(bosYuva(true, () => {}, 'Yeni blok buraya gelir'));
                ic.push(blokOge(c, (ayni(vurgu, i, j) ? 'yanan ' : '') + (ayni(hatali, i, j) ? 'hatali' : ''), `Tekrarla kutusunda ${adi(c)}. Çıkarmak için bas`, () => cikar('tekrar', i, j)));
            });
            if (b.ic.length < KmMotor.IC_EN_COK && (kalan > 0 || !b.ic.length) && (!icte || imlec.j === b.ic.length)) ic.push(bosYuva(icte, () => sec('tekrar', i, b.ic.length), 'Kutunun içine blok koy'));
            const don = vurgu && vurgu.i === i && vurgu.j >= 0;
            L.push(h('div', { class: 'kms-tekrar' + (icte ? ' icte' : '') + (don ? ' donuyor' : ''), role: 'listitem' },
                h('button', { type: 'button', class: 'kms-sayi', 'aria-label': `${b.n} kez tekrarla. Sayıyı değiştirmek için bas`, birak: () => sayiCevir(i) }, ikon('tekrar'), h('b', { text: don ? `${vurgu.tur + 1}/${b.n}` : b.n + '×' })), ...ic));
        });
        for (let n = 0; n < kalan; n++) L.push(bosYuva(n === 0 && imlec.yer === 'ana' && imlec.i >= program.length, () => sec('ana', program.length)));
        el.serit.replaceChildren(...L);
        if (yeni) { const son = [...el.kok.querySelectorAll('.kms-serit .kms-blok')].find((_, n, t) => n === t.length - 1); if (son) son.classList.add('yeni'); }

        if (paketVar()) {
            const P = [], icte = imlec.yer === 'paket';
            for (let i = 0; i < KmMotor.PAKET_EN_COK; i++) {
                if (i < paket.length) P.push(blokOge(paket[i], (vurgu && vurgu.p === i ? 'yanan ' : '') + (hatali && hatali.p === i ? 'hatali' : ''), `Pakette ${YON_ADI[paket[i]]}. Çıkarmak için bas`, () => cikar('paket', i)));
                else P.push(bosYuva(icte && i === paket.length, () => sec('paket', paket.length), 'Paketin içine blok koy'));
            }
            el.paketSerit.replaceChildren(...P);
            el.paketKutu.classList.toggle('icte', icte);
        }
        // iki satıra sığmayan programda imleç ya da çalışan blok görünür kalır
        // yeni dolan ya da sayısı çevrilen kutunun sayı düğmesi elin altından kaçmaz: sıradaki iş odur
        const kutu = odakKutu >= 0 && el.serit.querySelectorAll('.kms-sayi')[program.slice(0, odakKutu).filter((b) => typeof b !== 'string').length];
        const g = el.serit.querySelector('.yanan, .hatali') || kutu || el.serit.querySelector('.etkin');
        odakKutu = -1;
        if (g && el.serit.scrollHeight > el.serit.clientHeight + 2) {
            const a = g.getBoundingClientRect(), s = el.serit.getBoundingClientRect();
            if (a.bottom > s.bottom) el.serit.scrollTop += a.bottom - s.bottom + 8; else if (a.top < s.top + 6) el.serit.scrollTop -= s.top - a.top + 8;
        }
        const n = blokSay(), y = KmMotor.yildiz(n, hedef);
        el.kok.classList.toggle('yazdi', program.length > 0 || (paket.length > 0 && !B.hazir));
        el.sayac.replaceChildren(h('span', { text: `${n} blok` }), h('span', { class: 'kms-hedef', text: `Hedef ${hedef}` }), h('span', { class: 'kms-yildizlar', role: 'img', 'aria-label': `Bu programla ${y} yıldız` }, [1, 2, 3].map((i) => ikon('yildiz', i <= y ? '' : 'sonuk'))));
        dugmeler();
    }

    function dugmeler() {
        if (!B) return;
        const c = durum === 'calis', dolu = blokSay() >= B.yuva, kilit = !duzenlenir(), bosProgram = !program.length;
        el.basla.classList.toggle('duruyor', c);
        const simge = c ? 'dur' : 'basla';
        if (el.basla.dataset.simge !== simge) {
            el.basla.dataset.simge = simge;
            el.basla.replaceChildren(c ? h('i', { class: 'kms-kare' }) : ikon('oynat'), h('span', { text: c ? 'Dur' : 'Başlat' }));
        }
        el.basla.disabled = durum === 'kutla' || (!c && bosProgram);
        el.adim.disabled = c || durum === 'kutla' || bosProgram;
        el.sil.disabled = kilit || (bosProgram && !paket.length);
        el.hiz.textContent = 'Hız ' + hiz + '×';
        el.hiz.classList.toggle('acik', hiz === 2);
        el.hiz.setAttribute('aria-label', hiz === 2 ? 'Hızlı yürüyüş açık' : 'Hızlı yürüyüş kapalı');
        for (const k in el.dugme) { el.dugme[k].disabled = kilit; el.dugme[k].classList.toggle('dolu', dolu); el.dugme[k].classList.remove('isaret'); }
        el.basla.classList.remove('isaret');
        el.kok.querySelectorAll('.kms-sayi.isaret').forEach((e) => e.classList.remove('isaret'));
        const b = durum === 'bekle' && B.rehber ? beklenen() : null;
        if (b) b.classList.add('isaret');
    }

    /** Yeni öğenin ilk bölümünde sıradaki doğru düğme parlar; çocuk başka yol denerse susar. */
    function beklenen() {
        const C = KmMotor.oku(B.cozum);
        for (let i = 0; i < C.length; i++) {
            const a = program[i], c = C[i];
            if (a === undefined) return el.dugme[typeof c === 'string' ? c : 'T'];
            if (typeof c === 'string') { if (a !== c) return null; continue; }
            if (typeof a === 'string') return null;
            for (let j = 0; j < c.ic.length; j++) { if (a.ic[j] === undefined) return el.dugme[c.ic[j]]; if (a.ic[j] !== c.ic[j]) return null; }
            if (a.ic.length > c.ic.length) return null;
            if (a.n !== c.n) return el.serit.querySelectorAll('.kms-sayi')[program.slice(0, i).filter((q) => typeof q !== 'string').length];
        }
        return program.length === C.length ? el.basla : null;
    }

    // ---------------------------------------------------------------- çalıştırma
    function baslat(tek) {
        if (durum === 'kutla' || durum === 'calis' || durum === 'kart' || durum === 'bos') return;
        if (!program.length) { ses('error'); soyle('Önce blok koy!', 'uyari'); titre(el.palet); return; }
        if (paketVar() && !paket.length && JSON.stringify(program).includes('P')) { ses('error'); soyle('Paket boş. Önce içini doldur!', 'uyari'); titre(el.paketKutu); imlec = { yer: 'paket', i: 0 }; ciz(); return; }
        if (durum !== 'adim') {
            basaAl();
            sahne.uyari(null); sahne.ipucu(null);
            hatali = null; bekleyen = [];
            kos = { L: KmMotor.derle(program, paket), n: 0, d: KmMotor.basla(H), isler: [], t: 0 };
            if (!kos.L.length) { kos = null; durumKoy('bekle'); ses('error'); soyle('Tekrarla kutusu boş. İçine blok koy!', 'uyari'); ciz(); return; }
            soyle('');
        }
        kos.tek = tek;
        ses('tap');
        durumKoy('calis');
        sonrakiBlok();
    }
    function baslaBas() {
        const an = performance.now();
        if (an - gecisAn < CIFT) return;
        gecisAn = an;
        if (durum === 'calis') dur(); else baslat(false);
    }
    function dur() {
        if (durum !== 'calis' && durum !== 'adim') return;
        kos = null; vurgu = null; bekleyen = [];
        ses('pop');
        basaAl();
        durumKoy('bekle');
        soyle('Durdum. Programın yerinde duruyor.');
        ciz();
    }

    /** Sıradaki oku yürütür: motorun olaylarını zamanlı hareketlere çevirir. */
    function sonrakiBlok() {
        const op = kos.L[kos.n], r = KmMotor.adim(H, kos.d, op.yon), v = KmMotor.YON[op.yon], isler = [];
        const bitti = r.durum.bitti, R = sahne.robot;
        vurgu = op;
        let x = kos.d.x, y = kos.d.y, sonYuru = -1;
        r.olaylar.forEach((o, i) => { if (o.tip === 'yuru' || o.tip === 'surukle') sonYuru = i; });
        r.olaylar.forEach((o, i) => {
            if (o.tip === 'yuru' || o.tip === 'surukle') {
                const son = bitti && i === sonYuru, yy = KmMotor.YON[o.yon], sandikta = o.x === H.sandik.x && o.y === H.sandik.y && !son;
                let bx = o.x, by = o.y;
                if (son) {                                          // sandığın önünü kapatmasın: yanında durur
                    if (yy.dx) { bx = o.x - yy.dx * 0.60; by = o.y + 0.10; }
                    else { const sagda = KmMotor.kareAl(H, o.x + 1, o.y) !== '#' && KmMotor.kareAl(H, o.x + 1, o.y) !== ' '; bx = o.x + (sagda ? 0.62 : -0.62); by = o.y + 0.12; }
                }
                isler.push({ tip: o.tip, yon: o.yon, ax: x, ay: y, bx, by, ady: null, bdy: sandikta ? 13 : 0, sure: o.tip === 'yuru' ? YURU : SURUKLE });
                x = o.x; y = o.y;
            } else if (o.tip === 'carp') isler.push({ tip: 'carp', yon: op.yon, ax: x, ay: y, v, sure: CARP, o });
            else isler.push({ tip: 'olay', o, sure: 0 });
        });
        kos.d = r.durum; kos.isler = isler; kos.t = 0; kos.carpti = r.olaylar[0].tip === 'carp' ? r.olaylar[0] : null;
        R.yon = op.yon;
        ciz();
    }

    function isIlerle(g) {
        const R = sahne.robot;
        while (kos && kos.isler.length) {
            const i = kos.isler[0], sure = i.sure / hiz;
            if (i.tip === 'olay') { kos.isler.shift(); olay(i.o); if (!kos) return; continue; }
            if (!i.basladi) { i.basladi = true; i.ady = R.dy; if (i.tip === 'surukle') ses('whoosh'); }
            kos.t += g;
            const u = Math.min(1, kos.t / sure);
            if (i.tip === 'carp') {
                const k = u < 0.4 ? u / 0.4 : Math.max(0, 1 - (u - 0.4) / 0.35);
                R.x = i.ax + i.v.dx * 0.30 * k; R.y = i.ay + i.v.dy * 0.30 * k;
                if (u >= 0.4 && R.hal !== 'bip') { R.hal = 'bip'; R.t = 0; sahne.kopur(6); kos.duyuruldu = true; cb.onWrong(); }          // hata sesi tam çarpınca, bir kez
                else if (u < 0.4) { R.hal = 'yuru'; R.yol += g * 1.6; }
            } else {
                const e = i.tip === 'surukle' ? u : u, onceX = R.x, onceY = R.y;
                R.yon = i.tip === 'yuru' ? i.yon : R.yon;
                R.x = i.ax + (i.bx - i.ax) * e; R.y = i.ay + (i.by - i.ay) * e;
                R.dy = i.ady + (i.bdy - i.ady) * e;
                R.hal = i.tip === 'yuru' ? 'yuru' : 'dur';
                const yol = Math.abs(R.x - onceX) + Math.abs(R.y - onceY) * 0.8;
                if (i.tip === 'yuru') {
                    if (Math.floor((R.yol + yol) * 5) !== Math.floor(R.yol * 5) && !KmMotor.AKINTI[KmMotor.kareAl(H, Math.round(R.x), Math.round(R.y))]) {
                        const s = Math.floor(R.yol * 5) % 2 ? 1 : -1, d = KmMotor.YON[i.yon];
                        sahne.iz(R.x + (d.dy ? s * 0.10 : 0), R.y + (d.dx ? s * 0.09 : 0), !!d.dx);
                    }
                    R.yol += yol;
                }
            }
            if (u < 1) return;
            g = Math.max(0, kos.t - sure); kos.t = 0;
            kos.isler.shift();
        }
        if (!kos) return;
        // blok bitti
        if (kos.carpti) { takildi(kos.L[kos.n], kos.carpti); return; }
        R.hal = 'dur';
        kos.t += g;
        if (kos.t < ARA / hiz) return;
        kos.n++; kos.t = 0;
        if (kos.n >= kos.L.length) { yarimKaldi(); return; }
        if (kos.tek) { durumKoy('adim'); ciz(); soyle('Sıradaki adım için Adım düğmesine bas.'); return; }
        sonrakiBlok();
    }

    function olay(o) {
        if (o.tip === 'inci') { sahne.inciAl(o.no); ses('star'); inciGoster(sayBit(kos.d.inci)); }
        else if (o.tip === 'dugme') { sahne.dugmeBas(o.renk); ses('flip'); }
        else if (o.tip === 'eksik') { sahne.sandikSalla(); ses('pop'); soyle(`Sandık açılmadı: ${o.n} inci daha!`, 'uyari'); }
        else if (o.tip === 'sandik') kazandi();
    }
    function sayBit(m) { let n = 0; for (; m; m &= m - 1) n++; return n; }

    // ---------------------------------------------------------------- sonuçlar
    function takildi(op, c) {
        hatali = op;
        const yer = op.p >= 0 ? 'Paketin içinde' : op.j >= 0 ? (op.tur > 0 ? `Kutunun ${op.tur + 1}. turunda` : 'Tekrarla kutusunda') : `${op.i + 1}. blokta`;
        const ne = c.neden === 'kenar' ? 'kumun kenarına geldim' : c.neden === 'kapi' ? 'uyuyan istiridyeye çarptım. Önce düğmesine bas' : `${sahne.engelAdi(c.x, c.y)} çarptım`;
        olmadi(`Bip! ${yer} ${ne}.`);
        if (c.neden !== 'kenar') sahne.uyari({ x: c.x, y: c.y });
    }
    function yarimKaldi() {
        const eksik = H.inciler.length - sayBit(kos.d.inci), sandikta = kos.d.x === H.sandik.x && kos.d.y === H.sandik.y;
        sahne.robot.hal = 'dur'; sahne.robot.yon = 'D';
        olmadi(eksigi(eksik, sandikta));
    }
    /** Yarım kalan programda en işe yarar öğüt; yer kalmadıysa "blok ekle" denmez. */
    function eksigi(inci, sandikta) {
        if (program.some((b) => typeof b !== 'string' && !b.ic.length)) return inci ? `Tekrarla kutusu boş. Sandık da ${inci} inci istiyor!` : 'Tekrarla kutusu boş. İçine blok koy!';
        if (sandikta && inci) return `Sandık açılmadı: ${inci} inci daha lazım!`;
        if (blokSay() < B.yuva) return inci ? `Sandık ${inci} inci daha istiyor. Önce ${inci > 1 ? 'incileri' : 'inciyi'} al!` : 'Program bitti ama sandığa varamadım. Blok ekle!';
        const yol = tekrarVar() ? (paketVar() ? 'Aynı adımları kutuya ya da pakete koy!' : 'Aynı adımları Tekrarla kutusuna koy!') : paketVar() ? 'Aynı adımları pakete koy!' : 'Daha kısa bir yol bul!';
        return `Bloklar bitti, ${inci ? inci + ' inci kaldı' : 'sandığa varamadım'}. ${yol}`;
    }
    function olmadi(yazi) {
        if (!kos.duyuruldu) cb.onWrong();
        kos = null; vurgu = null; deneme++;
        durumKoy('hata');
        soyle(yazi, 'uyari');
        ciz();
        // robot baloncukla başa döner; program yerinde kalır
        sonra(() => { donus = { t: 0, ax: sahne.robot.x, ay: sahne.robot.y, dy: sahne.robot.dy }; durumKoy('donus'); ses('whoosh'); }, 1.15);
    }
    let donus = null;
    function donusIlerle(g) {
        const R = sahne.robot;
        donus.t += g;
        const u = Math.min(1, donus.t / DONUS), e = u * u * (3 - 2 * u);
        R.hal = 'dur'; R.yon = 'D';
        R.balon = Math.min(1, u * 5) * (u > 0.94 ? (1 - u) / 0.06 : 1);
        R.x = donus.ax + (H.bas.x - donus.ax) * e; R.y = donus.ay + (H.bas.y - donus.ay) * e; R.dy = donus.dy * (1 - e);
        R.kalk = Math.sin(u * Math.PI) * 46;
        if (u < 1) return;
        donus = null;
        basaAl();
        sahne.kopur(5);
        ses('pop');
        yardimKoy(deneme >= 3, deneme >= 6);                        // haritayı örtmez: geniş ekranda harita biraz yukarı kayar, telefonda Program satırındadır
        payla();
        durumKoy('bekle');
        ciz();
    }

    function kazandi() {
        const n = blokSay(), y = KmMotor.yildiz(n, hedef), ad = bolumAdi(dunya, no), R = sahne.robot;
        kos = null;
        kayit.bolum[ad] = Math.max(kayit.bolum[ad] || 0, y);
        yazKayit();
        yildizYaz([dunya]);
        vurgu = null;
        durumKoy('kutla');
        ciz();
        R.hal = 'sevinc'; R.t = 0; R.yon = 'D';
        sahne.sandikAc(`${dunya - 1}${no}`);
        cb.onCorrect();
        soyle(y === 3 ? 'Süper! En kısa program bu.' : `Sandık açıldı! ${hedef} blokla da olur.`, 'iyi');
        el.kutlama.replaceChildren(...[1, 2, 3].map((i) => h('img', { onerror: kirik, src: OyunGorsel.yol('ortak', 'yildiz'), alt: '', class: i <= y ? 'dolu' : 'sonuk', style: `--g:${i}` })));
        el.kutlama.hidden = false;
        yardimKoy(0, 0);
        el.noktalar.children[no].className = 'simdi bitti';
        rafCiz(no);
        if (no < BOLUM - 1) sonra(() => ac(dunya, no + 1), 2.3);
        else sonra(dunyaBitti, 1.2);                                // geçişi hub yapar (yazı + sıradaki dünya)
    }
    function dunyaBitti() { cb.onComplete(dunyaYildizi(dunya)); }

    // ---------------------------------------------------------------- yardım
    function ipucuVer() {
        const r = KmMotor.calistir(H, KmMotor.oku(B.cozum), (B.paket || '').split('')), K = [];
        for (const a of r.adimlar) for (const o of a.olaylar) if ((o.tip === 'yuru' || o.tip === 'surukle') && K.length < 3) K.push({ x: o.x, y: o.y });
        if (!duzenle()) return;
        sahne.ipucu(K);
        ses('star');
        soyle('Parlayan karelerden başla!');
        ciz();
    }
    function atla() {
        if (!duzenlenir()) return;
        const ad = bolumAdi(dunya, no);
        if (kayit.bolum[ad] === undefined) kayit.bolum[ad] = 0;
        yazKayit();
        yildizYaz([dunya]);
        ses('tap');
        if (no < BOLUM - 1) ac(dunya, no + 1);
        else { durumKoy('kutla'); dunyaBitti(); }
    }

    // ---------------------------------------------------------------- kart ve harita
    /** Üstte kart ya da harita varken alttaki düğmeler ne parmakla ne Tab ile seçilir. */
    function perde(acik) { el.sahne.inert = el.panel.inert = acik; }
    function kartAc() {
        const y = devamYeri(), bitti = hazineSay();
        durumKoy('kart');
        el.kart = h('div', { class: 'kms-perde' }, h('div', { class: 'kms-kart', role: 'dialog', 'aria-label': 'Kod Macerası' },
            h('div', { class: 'kms-kart-kopuk' }, resim('kopuk_portre')),
            h('h2', { text: 'Köpük seni bekliyor!' }),
            h('p', { text: bitti ? `30 deniz hazinesinin ${bitti} tanesi sende.` : 'Deniz dibinde 30 sandık var.' }),
            h('button', { type: 'button', class: 'kms-dugme kms-basla kms-devam', birak: () => git(y) }, ikon('oynat'), h('span', { text: `Devam et: ${y[0]}. dünya, ${y[2]}. bölüm` })),
            h('button', { type: 'button', class: 'kms-dugme kms-ikinci', birak: () => { kartKapat(); haritaAc(); } }, resim('i_harita'), h('span', { text: 'Harita' }))));
        el.kok.append(el.kart);
        perde(true);
        el.kart.querySelector('.kms-devam').focus({ preventScroll: true });
    }
    function kartKapat() { if (el.kart) { el.kart.remove(); el.kart = null; perde(false); } if (durum === 'kart') durumKoy('bekle'); }

    function haritaAc() {
        if (durum === 'kutla' || el.harita) return;
        if (durum === 'calis' || durum === 'adim') dur();
        ses('tap');
        const ileri = enIleri(), simdi = bolumAdi(dunya, no);
        el.harita = h('div', { class: 'kms-perde kms-harita', role: 'dialog', 'aria-label': 'Deniz haritası' },
            h('div', { class: 'kms-harita-ust' }, h('h2', { text: 'Deniz Haritası' }), h('span', { class: 'kms-cip', text: `${hazineSay()}/30 hazine` }),
                h('button', { type: 'button', class: 'kms-yuvarlak', 'aria-label': 'Haritayı kapat', birak: haritaKapat }, ikon('carpi'))),
            h('div', { class: 'kms-dunyalar' }, KmBolumler.map((D, d) => h('section', { class: 'kms-ada kms-ada-' + (d + 1) }, h('h3', { text: `${d + 1}. ${D.ad}` }), h('div', { class: 'kms-raf' }, D.bolumler.map((_, n) => {
                const ad = bolumAdi(d + 1, n), y = kayit.bolum[ad], acik = sira(ad) <= ileri;
                return h('button', { type: 'button', class: 'kms-goz' + (y ? ' var' : '') + (ad === simdi ? ' simdi' : ''), disabled: acik ? null : '', 'aria-label': `${d + 1}. dünya ${n + 1}. bölüm` + (y ? `, ${y} yıldız` : acik ? '' : ', kilitli'), birak: () => git(ad) },
                    y ? sahne.hazineResmi(`${d}${n}`, 84) : acik ? h('b', { text: n + 1 }) : ikon('kilit'),
                    y ? h('span', { class: 'kms-goz-yildiz' }, [1, 2, 3].map((i) => ikon('yildiz', i <= y ? '' : 'sonuk'))) : null);
            }))))));
        el.kok.append(el.harita);
        perde(true);
        const s = el.harita.querySelector('.simdi') || el.harita.querySelector('.kms-goz');
        s.focus({ preventScroll: true });
        s.scrollIntoView({ block: 'nearest' });
    }
    function haritaKapat() { if (el.harita) { el.harita.remove(); el.harita = null; perde(false); ses('pop'); } }

    function git(ad) {
        kartKapat(); haritaKapat();
        const d = +ad[0], n = ad[2] - 1;
        if (d !== dunya) cb.onLevelPick(d);
        GameEngine.setTotal(BOLUM);
        ac(d, n);
    }

    // ---------------------------------------------------------------- klavye
    function dugmeyeBasildi(e) { fareDugme = e.target.closest ? e.target.closest('button') : null; }
    function tusla(e) {
        if (e.key === 'Tab') fareDugme = null;
        if (!el.kok || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
        // Enter ve Boşluk, klavyeyle seçilmiş düğmenindir (oyunun düğmeleri, üst çubuktaki Ana sayfa ve Tam ekran); düğme yoksa oyunun
        const hedefDugme = e.target.closest && e.target.closest('button'), dugmenin = hedefDugme && (el.kok.contains(hedefDugme) || hedefDugme !== fareDugme);
        if (el.harita || el.kart) {
            if ((e.key === 'Backspace' || e.key === 'Escape') && el.harita) { e.preventDefault(); haritaKapat(); }
            else if (e.key === 'Enter' && !dugmenin) { e.preventDefault(); if (!e.repeat) (el.harita || el.kart).querySelector('.simdi, .kms-devam').click(); }       // boşa dokununca odak düğmeden kalkıyor
            return;
        }
        if (e.target.matches && e.target.matches('input, textarea, select')) return;
        const k = e.key.length === 1 ? e.key.toLocaleLowerCase('tr') : e.key;
        if (hedefDugme && !el.kok.contains(hedefDugme) && (TUS[e.key] || /^[tk2-5]$/.test(k))) hedefDugme.blur();       // blok dizmeye dönen çocuğun Enter'ı yine Başlat'tır
        if (TUS[e.key]) { e.preventDefault(); if (!e.repeat) ekle(TUS[e.key]); }
        else if (k === 't' && tekrarVar()) {
            ekle('T');
            if (!boslukSoylendi && imlec.yer === 'tekrar' && !program[imlec.i].ic.length) { boslukSoylendi = true; soyle(CIKIS); }
        } else if ((e.key === ' ' && !dugmenin) || e.key === 'Escape') { e.preventDefault(); disari(); }
        else if (k === 'k' && paketVar()) ekle('P');
        else if (/^[2-5]$/.test(k) && tekrarVar()) {
            const i = imlec.yer === 'tekrar' ? imlec.i : program.map((b) => typeof b !== 'string').lastIndexOf(true);
            if (i >= 0) sayiCevir(i, +k);
        } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); sil(); }
        else if (e.key === 'Enter' && !dugmenin) { e.preventDefault(); if (!e.repeat) baslat(false); }
        else if (k === 's' && !e.repeat) baslat(true);
        else if (k === 'p' && !e.repeat) dur();
    }

    // ---------------------------------------------------------------- döngü
    function dongu(an) {
        raf = requestAnimationFrame(dongu);
        const g = Math.max(0, (an - sonAn) / 1000), dt = Math.min(0.1, g);
        sonAn = an;
        if (hazirMi) {
            if (silTekrar > 0 && (silTekrar -= dt) <= 0) { sil(); silTekrar = 0.14; }
            if (bekleyen.length) {
                const L = bekleyen;
                bekleyen = [];
                const olan = L.filter((b) => (b.t -= dt) <= 0);
                bekleyen = L.filter((b) => b.t > 0);
                olan.forEach((b) => b.f());
                if (!sahne) return;
            }
            if (durum === 'calis' && kos) isIlerle(dt);
            else if (durum === 'donus' && donus) donusIlerle(dt);
            else if (durum === 'kutla' && sahne.robot.hal === 'sevinc') sahne.robot.kalk = Math.abs(Math.sin(sahne.robot.t * 7.5)) * 15;
            if (!sahne) return;
        }
        sahne.ciz(g);
    }

    /** Testler için: anlık görünüm (yalnız okur). */
    function bak() {
        const R = sahne && sahne.robot;
        return sahne && { dunya, bolum: no + 1, durum, program: KmMotor.yaz(program), paket: paket.join(''), hedef, yuva: B.yuva, deneme, hiz, imlec: { ...imlec }, vurgu: vurgu && { ...vurgu }, robot: { x: R.x, y: R.y, hal: R.hal, yon: R.yon }, kare: sahne.kareBoyu(), tahtaAlt: sahne.yer(0, H.boy - 1).y + sahne.kareBoyu() * 0.6, hazir: hazirMi };
    }

    return { id, levels, init, destroy, bak };
})();
