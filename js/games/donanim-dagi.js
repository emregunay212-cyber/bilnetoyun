/* ============================================
   Donanım Dağı — bilgisayar parçalarının adını yaz, tavşan dağa tırmansın
   --------------------------------------------
   Akış: her basamakta bir donanım parçası durur. Alttaki yazı panosu parçanın ikonunu, yazılacak adı (Türkçe ya da
   İngilizce) ve öteki dildeki karşılığını gösterir. Kelime yazılınca tavşan bir üst basamağa zıplar, parçayı toplar.
   Son basamakta bitiş panosu toplanan parçaları iki dilde listeler → "Devam" → motorun seviye sonu katmanı.

   Kaybetme yok: yanlış tuş kelimeyi bozmaz, yalnız doğruluğu düşürür. Hız, para ile ödüllendirilir
   (altın 3 · gümüş 2 · bronz 1 puan; kelime etkinleşince süre işler, sekme gizliyken durur).
   Yıldız: 3 = doğruluk ≥ %90 ve puan ≥ %70 · 2 = doğruluk ≥ %75 · yoksa 1. Son harfte HEMEN kaydedilir ("Devam"ı
   beklemez); "Devam"da motora aynı değer gider (onComplete(yıldız)).
   Kaldığı yer: oyun 1. bölümle açılırsa (kart, derin bağlantı) ilk yıldızsız bölümden sürer; hepsi yıldızlıysa 1.

   Giriş:
     · Fiziksel klavye: document keydown. Karakter adayları = KlavyeDizilim.karakterOf(e) (tuşun Türkçe Q KONUMU) ve
       e.key (işletim sisteminin dizilimi). Adaylardan biri beklenen harfse doğru sayılır → okul klavyesi (TR Q) ve
       evdeki İngilizce dizilimli bilgisayar ikisi de çalışır. Karakter üretmeyen tuş (Shift, Tab, ok…) sayılmaz.
     · Dokunmatik: oyun içi Türkçe klavye (harf sıraları KlavyeDizilim.SATIRLAR'dan türer). (pointer: coarse) ise açık
       gelir; üst şeritteki düğme her cihazda açıp kapatır.
     · Zıplama sırasında yazmaya devam edilebilir: zıplamalar kuyruğa girer (giriş hiç kilitlenmez).

   Sahne: dünya koordinatı yukarı doğru artar (y = basamağın üst yüzeyi). Basamaklar sağa sola dizilir; kamera,
   tavşanın durduğu basamağı yazı panosunun hemen üstünde tutar. Zıplama zamanla parametrelenir (kare hızından bağımsız):
   y(u) = y0 + Δy·u + 4·(0,6·Δy)·u·(1−u) → tepe noktası yolun ~%70'inde, iniş kısa ve hızlı.
   Hareket azaltma (prefers-reduced-motion): yay yok, kısa düz geçiş; kamera anında; süs animasyonları CSS'te kapalı.

   Görseller hazır setlerden (elle çizim yok): tavşan, zeminler, paralar, arka plan → Kenney "Jumper Pack" (CC0);
   parça ikonları → with icons "Plush" (MIT). Kayıt: GORSEL-KAYNAKLARI.md, data/icons.json "dosyalar".
   Bağımlılık: js/games/klavye-dizilim.js, js/games/donanim-dagi-icerik.js (data/games.json files.js sırası).
   Güvenlik: DOM createElement + textContent ile kurulur; innerHTML yok.
   ============================================ */

const DonanimDagi = (() => {
    'use strict';

    const id = 'donanim-dagi';
    const ICERIK = window.DonanimDagiIcerik;
    const levels = ICERIK.SEVIYELER;

    const KOK = 'assets/images/oyun/donanim-dagi/';
    const KENNEY = KOK + 'kenney/';
    const PARA_GORSEL = { 3: 'gold_1', 2: 'silver_1', 1: 'bronze_1' };
    const PARA_ADI = { 3: 'altın', 2: 'gümüş', 1: 'bronz' };
    // Dağın zeminleri alttan üste; bölümler bu dört kuşağa eşit paylaştırılır (her bölümün alt ve üst yarısı ayrı sayılır):
    // 10 bölümde 1-2 çimen, 3 çimenden kuma, 4-5 kum, 6-7 taş, 8 taştan kara, 9-10 kar
    const ZEMIN = ['ground_grass', 'ground_sand', 'ground_stone', 'ground_snow'];
    function zeminOf(seviye, ustYari) {
        const adim = (seviye - 1) * 2 + (ustYari ? 1 : 0);
        return ZEMIN[Math.min(ZEMIN.length - 1, Math.floor((adim * ZEMIN.length) / (levels.length * 2)))];
    }
    const TAVSAN = { dur: 'bunny1_stand', hazir: 'bunny1_ready', zipla: 'bunny1_jump', saskin: 'bunny1_hurt' };

    // Ölçüler: olcek = 1 iken px (CSS aynı değerleri --dd-o ile çarpar)
    const PLATFORM_GEN = 190;
    const PLATFORM_ORAN = 94 / 380;       // zemin görselinin yüksekliği / genişliği
    const YUZEY = 0.12;                   // zemin görselinde ayak basılan çizginin üstten payı
    const ADIM = 170;                     // basamaklar arası yükseklik
    const TAVSAN_YUK = 201 * 0.46;        // duran tavşan görselinin yüksekliği (css --dd-t = 0,46 × ölçek)
    const ZIPLAMA_MS = 520;
    const HAZIRLIK_MS = 90;
    const SASKIN_MS = 260;
    const OZET_GECIKME_MS = 650;
    const OZET_OKUMA_MS = 8000;   // ara seviyede özet bu kadar durur, sonra kendiliğinden sıradaki seviye ("Devam" beklemez)
    // Para eşikleri: altın süresi = (TABAN_SN + harf sayısı × seviye.harfSn); gümüş ve bronz bunun katı
    const TABAN_SN = 1.5;
    const GUMUS_KAT = 1.6;

    let cb = null;
    let els = {};
    let seviyeNo = 1;
    let ayar = null;
    let kelimeler = [];
    let harfEls = [];
    let platformlar = [];      // { x, y, el, parca } — 0 = başlangıç, 1…N = kelimeler
    let olcu = null;           // { W, H, olcek, pg, ph, adim, yan, durus }
    let yazilan = 0;           // tamamlanan kelime sayısı = etkin kelimenin indisi
    let imlec = 0;
    let dogruTus = 0;
    let yanlisTus = 0;
    let puan = 0;
    let konum = 0;             // tavşanın durduğu (ya da ayrıldığı) basamak
    let kuyruk = 0;            // bekleyen zıplama
    let ziplama = null;        // { from, to, t0, sure, havada }
    let kamera = 0;
    let kameraHedef = 0;
    let rafNo = 0;
    let sonKare = 0;
    let basladi = false;
    let bitti = false;
    let kelimeBasi = 0;        // performance.now() — etkin kelimenin süresi buradan sayılır
    let duraklama = 0;         // sekme gizlenince: o ana dek geçen süre (ms); 0 = duraklamadı
    let paraZaman = 0;
    let saskinZaman = 0;
    let zamanlar = [];
    let gozlemci = null;
    let tusDinleyici = null;
    let gorunurlukDinleyici = null;
    let azHareket = false;
    let klavyeAcik = false;

    function el(etiket, sinif, metin) {
        const d = document.createElement(etiket);
        if (sinif) d.className = sinif;
        if (metin !== undefined) d.textContent = metin;
        return d;
    }

    function resim(src, sinif) {
        const g = el('img', sinif);
        g.src = src;
        g.alt = '';
        g.decoding = 'async';
        g.draggable = false;
        return g;
    }

    function sonra(fn, ms) {
        const z = setTimeout(() => { zamanlar = zamanlar.filter((x) => x !== z); fn(); }, ms);
        zamanlar.push(z);
        return z;
    }

    function ortam(sorgu) {
        try { return window.matchMedia(sorgu).matches; } catch (e) { return false; }
    }

    function ses(ad) {
        if (typeof AudioManager !== 'undefined' && AudioManager.play) AudioManager.play(ad);
    }

    // ── Kurulum ──
    function init(gameArea, level, callbacks) {
        destroy();
        cb = callbacks || {};
        seviyeNo = Math.max(1, Math.min(levels.length, level || 1));
        if (seviyeNo === 1 && !cb.otomatik) {
            const n = levels.findIndex((_, i) => !Progress.getLevelStars(id, i + 1)) + 1;
            if (n > 1) { cb.onLevelPick(n); seviyeNo = n; }
        }
        ayar = levels[seviyeNo - 1];
        kelimeler = ICERIK.sec(seviyeNo);
        yazilan = 0; imlec = 0; dogruTus = 0; yanlisTus = 0; puan = 0;
        konum = 0; kuyruk = 0; ziplama = null; kamera = 0; kameraHedef = 0;
        basladi = false; bitti = false; duraklama = 0;
        azHareket = ortam('(prefers-reduced-motion: reduce)');
        klavyeAcik = ortam('(pointer: coarse)');

        kur(gameArea);
        kelimeGoster();
        yerlestir(true);

        tusDinleyici = tusBasildi;
        document.addEventListener('keydown', tusDinleyici);
        gorunurlukDinleyici = gorunurlukDegisti;
        document.addEventListener('visibilitychange', gorunurlukDinleyici);
        if (typeof ResizeObserver === 'function') {
            gozlemci = new ResizeObserver(() => yerlestir(true));
            gozlemci.observe(els.sahne);
        }
    }

    function kur(gameArea) {
        const kok = el('div', 'dd');
        kok.dataset.seviye = String(seviyeNo);
        const sahne = el('div', 'dd-sahne');
        sahne.append(el('div', 'dd-gok'));
        const katlar = [2, 3, 4].map((n) => {
            const k = el('div', 'dd-kat dd-kat--' + n);
            k.style.backgroundImage = `url("${KENNEY}bg_layer${n}.png")`;
            sahne.append(k);
            return k;
        });

        // Dünya: basamaklar + tavşan
        const dunya = el('div', 'dd-dunya');
        const N = kelimeler.length;
        platformlar = [];
        for (let i = 0; i <= N; i += 1) {
            const p = el('div', 'dd-platform');
            p.dataset.no = String(i);
            p.append(resim(`${KENNEY}${zeminOf(seviyeNo, i > N * 0.55)}.png`, 'dd-platform__zemin'));
            let parca = null;
            if (i > 0) {
                parca = resim(`${KOK}${kelimeler[i - 1].ikon}.svg`, 'dd-parca');
                p.append(parca);
            }
            // Bayrak hep sahnenin İÇİNE bakar: tek sayılı basamak sağda durur (yerlestir), direk orada sol uca geçer
            if (i === N) p.append(resim(`${KOK}flag.svg`, 'dd-bayrak' + (N % 2 ? ' dd-bayrak--sol' : '')));
            dunya.append(p);
            platformlar.push({ x: 0, y: 0, el: p, parca });
        }
        const tavsan = el('div', 'dd-tavsan');
        tavsan.dataset.hal = 'dur';
        const govde = el('div', 'dd-tavsan__govde');
        Object.keys(TAVSAN).forEach((hal) => govde.append(resim(`${KENNEY}${TAVSAN[hal]}.png`, 'dd-t dd-t--' + hal)));
        tavsan.append(govde);
        dunya.append(tavsan);
        sahne.append(dunya);

        // Üst şerit: seviye + ilerleme · puan + ekran klavyesi düğmesi
        const hud = el('div', 'dd-hud');
        const sol = el('div', 'dd-hud__grup');
        const ilerleme = el('div', 'dd-ilerleme');
        ilerleme.setAttribute('role', 'progressbar');
        ilerleme.setAttribute('aria-label', 'Tırmanış');
        ilerleme.setAttribute('aria-valuemin', '0');
        ilerleme.setAttribute('aria-valuemax', String(N));
        const dolu = el('span', 'dd-ilerleme__dolu');
        ilerleme.append(dolu);
        const sayac = el('span', 'dd-sayac');
        sol.append(el('span', 'dd-seviye', ayar.ad), ilerleme, sayac);
        const sag = el('div', 'dd-hud__grup');
        const puanKutu = el('div', 'dd-puan');
        const puanSayi = el('span', 'dd-puan__sayi', '0');
        puanKutu.append(resim(`${KENNEY}coin_gold.png`, 'dd-puan__ikon'), puanSayi);
        puanKutu.setAttribute('aria-label', 'Puan');
        const klavyeDugme = el('button', 'dd-klavye-dugme');
        klavyeDugme.type = 'button';
        klavyeDugme.setAttribute('aria-label', 'Ekran klavyesi');
        klavyeDugme.append(resim(`${KOK}keyboard.svg`, 'dd-klavye-dugme__ikon'));
        klavyeDugme.addEventListener('click', () => klavyeGoster(!klavyeAcik));
        klavyeDugme.addEventListener('mousedown', (e) => e.preventDefault());   // fareyle odak almasın: Boşluk düğmeye gitmesin
        sag.append(puanKutu, klavyeDugme);
        hud.append(sol, sag);
        sahne.append(hud);

        // Yazı panosu
        const panel = el('div', 'dd-panel');
        const panelIkon = resim('', 'dd-panel__ikon');
        const orta = el('div', 'dd-panel__orta');
        const kelime = el('div', 'dd-kelime');
        kelime.setAttribute('role', 'img');
        const karsilik = el('div', 'dd-karsilik');
        const dil = el('span', 'dd-dil');
        const karsilikEtiket = el('span', 'dd-karsilik__etiket');
        const karsilikMetin = el('strong', 'dd-karsilik__metin');
        karsilik.append(dil, karsilikEtiket, karsilikMetin);
        orta.append(kelime, karsilik);
        const para = el('div', 'dd-para');
        const paraGorsel = resim(`${KENNEY}${PARA_GORSEL[3]}.png`, 'dd-para__gorsel');
        para.append(paraGorsel);
        panel.append(panelIkon, orta, para);
        const ipucu = el('p', 'dd-ipucu', 'Kelimeyi yaz, zıplayayım!');      // tavşanın konuşma balonu; ilk tuşta kaybolur
        const duyuru = el('p', 'sr-only');
        duyuru.setAttribute('aria-live', 'polite');
        sahne.append(ipucu, panel, duyuru);

        const klavye = klavyeKur();
        kok.append(sahne, klavye);
        gameArea.append(kok);
        els = {
            kok, sahne, katlar, dunya, tavsan, govde, hud, dolu, ilerleme, sayac, puanKutu, puanSayi, klavyeDugme,
            panel, panelIkon, kelime, dil, karsilikEtiket, karsilikMetin, para, paraGorsel, ipucu, duyuru, klavye,
        };
        klavyeGoster(klavyeAcik);
        hudYaz();
    }

    // Oyun içi klavye: Türkçe Q harf sıraları (ortak dizilimden) + boşluk
    function klavyeKur() {
        const klavye = el('div', 'dd-klavye');
        klavye.setAttribute('aria-label', 'Ekran klavyesi');
        const D = window.KlavyeDizilim;
        const harfMi = (t) => !t.pasif && t.alt !== t.ust && t.alt.toLocaleUpperCase('tr-TR') === t.ust;
        const satirlar = D ? D.SATIRLAR.map((s) => s.filter(harfMi).map((t) => t.alt)).filter((s) => s.length) : [];
        satirlar.forEach((satir) => {
            const s = el('div', 'dd-klavye__satir');
            satir.forEach((ch) => {
                const b = el('button', 'dd-tus', ch);
                b.type = 'button';
                b.dataset.ch = ch;
                s.append(b);
            });
            klavye.append(s);
        });
        const alt = el('div', 'dd-klavye__satir');
        const bosluk = el('button', 'dd-tus dd-tus--bosluk', 'boşluk');
        bosluk.type = 'button';
        bosluk.dataset.ch = ' ';
        alt.append(bosluk);
        klavye.append(alt);
        klavye.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;               // ikinci parmak da sayılır (iki elle yazan çocuk)
            const b = e.target && e.target.closest ? e.target.closest('.dd-tus') : null;
            if (!b) return;
            e.preventDefault();                       // odak ve metin seçimi oluşmasın
            b.classList.add('is-basili');
            sonra(() => b.classList.remove('is-basili'), 120);
            bas([b.dataset.ch]);
        });
        return klavye;
    }

    function klavyeGoster(acik) {
        klavyeAcik = !!acik;
        if (!els.klavye) return;
        els.klavye.hidden = !klavyeAcik;
        els.klavyeDugme.setAttribute('aria-pressed', klavyeAcik ? 'true' : 'false');
    }

    // ── Yerleşim ──
    function yerlestir(anlik) {
        if (!els.sahne) return;
        const W = els.sahne.clientWidth;
        const H = els.sahne.clientHeight;
        if (W < 40 || H < 40) return;
        // Dar ekranda (telefon) iki basamak yan yana sığacak kadar; geniş ekranda yükseklik belirler
        const olcek = Math.max(0.55, Math.min(1.6, Math.min(W / 440, H / 520)));
        const pg = PLATFORM_GEN * olcek;
        const ph = pg * PLATFORM_ORAN;
        els.kok.style.setProperty('--dd-o', olcek.toFixed(3));
        const panelUst = H - els.panel.offsetTop;                   // panelin üst kenarının sahne altına uzaklığı
        const durus = panelUst + ph + 10 * olcek;                    // durulan basamağın yüzeyi (sahne altından)
        // İki basamak (durulan + hedef) ve hedefin ikonu her ekranda görünsün
        const adim = Math.max(70, Math.min(ADIM * olcek, (H - durus - 64 * olcek) * 0.72));
        const yan = Math.max(0, Math.min(W / 2 - pg / 2 - 6, 150 * olcek));
        olcu = { W, H, olcek, pg, ph, adim, yan, durus };
        platformlar.forEach((p, i) => {
            // Sağa sola dizilim; küçük, belirleyici sapma (her açılışta aynı basamak aynı yerde)
            const sapma = 0.78 + 0.22 * Math.abs(Math.sin(i * 12.9898));
            p.x = W / 2 + (i % 2 === 0 ? -1 : 1) * yan * sapma;
            p.y = i * adim;
            // Öğe dünyanın altına oturur (bottom: 0, yükseklik ph); yüzey çizgisi y'ye gelsin diye ph·(1 − YUZEY) kadar aşağıda başlar
            p.el.style.transform = `translate3d(${(p.x - pg / 2).toFixed(1)}px, ${(-(p.y - ph * (1 - YUZEY))).toFixed(1)}px, 0)`;
        });
        kameraHedef = hedefKamera();
        if (anlik || azHareket) kamera = kameraHedef;
        if (!ziplama) tavsanKoy(platformlar[konum].x, platformlar[konum].y);
        kameraUygula();
        sigdir();
        ipucuYerlestir();
        dongu();
    }

    // Konuşma balonu: tavşanın başının üstünde, sahne kenarlarından taşmadan; kuyruğu tavşanı gösterir
    function ipucuYerlestir() {
        const b = els.ipucu;
        if (!b || basladi) return;
        const p = platformlar[konum];
        const gen = b.offsetWidth;
        const tavsanYuk = TAVSAN_YUK * olcu.olcek;
        const x = Math.max(8, Math.min(olcu.W - gen - 8, p.x - gen / 2));
        const y = olcu.H - (p.y - kamera) - tavsanYuk - b.offsetHeight - 14 * olcu.olcek;
        b.style.transform = `translate3d(${x.toFixed(1)}px, ${Math.max(4, y).toFixed(1)}px, 0)`;
        b.style.setProperty('--dd-kuyruk', `${(p.x - x).toFixed(1)}px`);
    }

    function hedefKamera() {
        const durulan = platformlar[Math.min(yazilan, platformlar.length - 1)];
        return durulan.y - olcu.durus;
    }

    function kameraUygula() {
        els.dunya.style.transform = `translate3d(0, ${kamera.toFixed(1)}px, 0)`;
        const yol = kamera + olcu.durus;                              // tırmanılan yükseklik (px)
        els.katlar.forEach((k, i) => { k.style.transform = `translate3d(0, ${(yol * (0.1 + i * 0.12)).toFixed(1)}px, 0)`; });
    }

    function tavsanKoy(x, y) {
        els.tavsan.style.transform = `translate3d(${x.toFixed(1)}px, ${(-y).toFixed(1)}px, 0)`;
    }

    function halYap(hal) {
        if (els.tavsan) els.tavsan.dataset.hal = hal;
    }

    // ── Kelime ──
    function kelimeGoster() {
        const k = kelimeler[yazilan];
        if (!k) return;
        imlec = 0;
        els.kelime.textContent = '';
        harfEls = Array.from(k.kelime).map((ch) => {
            const h = el('span', 'dd-harf' + (ch === ' ' ? ' dd-harf--bosluk' : ''), ch === ' ' ? ' ' : ch);
            h.setAttribute('aria-hidden', 'true');
            els.kelime.append(h);
            return h;
        });
        els.kelime.dataset.kelime = k.kelime;
        els.kelime.dataset.imlec = '0';
        els.kelime.setAttribute('aria-label', k.kelime);
        els.panelIkon.src = `${KOK}${k.ikon}.svg`;
        els.dil.textContent = k.dil === 'tr' ? 'Türkçe' : 'İngilizce';
        els.panel.dataset.dil = k.dil;
        els.karsilikEtiket.textContent = k.dil === 'tr' ? 'İngilizcesi:' : 'Türkçesi:';
        els.karsilikMetin.textContent = k.karsilik;
        els.karsilikMetin.lang = k.dil === 'tr' ? 'en' : 'tr';
        els.kelime.lang = k.dil;
        harfEls[0].classList.add('is-sirada');
        platformlar.forEach((p, i) => { if (p.parca) p.parca.classList.toggle('is-hedef', i === yazilan + 1); });
        els.duyuru.textContent = `Yaz: ${k.kelime}. ${k.dil === 'tr' ? 'İngilizcesi' : 'Türkçesi'}: ${k.karsilik}.`;
        sigdir();
        paraKur(basladi);
    }

    // Uzun kelime dar panoya sığsın: yazı boyu CSS varsayılanından başlar, taşarsa oranla küçülür
    function sigdir() {
        const k = els.kelime;
        if (!k) return;
        k.style.fontSize = '';
        const sigan = k.clientWidth;
        const gereken = k.scrollWidth;
        if (sigan > 0 && gereken > sigan + 1) {
            const boy = parseFloat(getComputedStyle(k).fontSize) || 32;
            k.style.fontSize = Math.max(15, Math.floor(boy * (sigan / gereken) * 0.98)) + 'px';
        }
    }

    // ── Para (hız ödülü) ──
    function altinMs() {
        const k = kelimeler[yazilan];
        return (TABAN_SN + (k ? k.kelime.length : 0) * ayar.harfSn) * 1000;
    }

    function paraGoster(deger) {
        els.paraGorsel.src = `${KENNEY}${PARA_GORSEL[deger]}.png`;
        els.para.dataset.deger = String(deger);
        els.para.setAttribute('aria-label', `Hız ödülü: ${PARA_ADI[deger]} para`);
    }

    // Etkin kelimenin parası: altın → gümüş → bronz. islesin=false → süre işlemez (ilk tuşa kadar altın bekler).
    function paraKur(islesin, gecen) {
        clearTimeout(paraZaman);
        paraZaman = 0;
        const g = gecen || 0;
        kelimeBasi = performance.now() - g;
        const altin = altinMs();
        const gumus = altin * GUMUS_KAT;
        paraGoster(g <= altin ? 3 : g <= gumus ? 2 : 1);
        if (!islesin || bitti) return;
        const kur = () => {
            const simdi = performance.now() - kelimeBasi;
            if (simdi > gumus) { paraGoster(1); return; }
            if (simdi > altin) { paraGoster(2); paraZaman = setTimeout(kur, gumus - simdi + 20); return; }
            paraZaman = setTimeout(kur, altin - simdi + 20);
        };
        kur();
    }

    function gorunurlukDegisti() {
        if (!basladi || bitti) return;
        if (document.hidden) {
            duraklama = Math.max(1, performance.now() - kelimeBasi);
            clearTimeout(paraZaman);
            paraZaman = 0;
        } else if (duraklama) {
            const g = duraklama;
            duraklama = 0;
            paraKur(true, g);
        }
    }

    // ── Giriş ──
    function esit(aday, beklenen) {
        return aday === beklenen || aday.toLocaleLowerCase('tr-TR') === beklenen || aday.toLowerCase() === beklenen;
    }

    function tusBasildi(e) {
        if (bitti || !els.kok) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (document.querySelector('dialog[open]')) return;            // açık bir pencere varsa tuşlar ona aittir
        const hedef = e.target;
        if (hedef && hedef.closest && hedef.closest('input, textarea, select, [contenteditable="true"]')) return;
        const bosluk = e.key === ' ' || e.code === 'Space';
        if (bosluk) e.preventDefault();                                // sayfa kaymasın, odaktaki düğme tetiklenmesin
        if (e.key === 'Backspace') { e.preventDefault(); return; }     // geri silme yok; sayılmaz
        if (e.repeat) return;
        const adaylar = [];
        const konumdan = window.KlavyeDizilim ? window.KlavyeDizilim.karakterOf(e) : null;
        if (konumdan) adaylar.push(konumdan);
        if (typeof e.key === 'string' && e.key.length === 1) adaylar.push(e.key);
        if (!adaylar.length) return;                                   // Shift, Tab, ok tuşları…: basış sayılmaz
        e.preventDefault();
        bas(adaylar);
    }

    function bas(adaylar) {
        if (bitti) return;
        const k = kelimeler[yazilan];
        if (!k) return;
        if (!basladi) {
            basladi = true;
            els.ipucu.classList.add('is-gizli');
            paraKur(true);
        }
        const beklenen = k.kelime[imlec];
        if (adaylar.some((a) => esit(a, beklenen))) {
            dogruTus += 1;
            const h = harfEls[imlec];
            h.classList.remove('is-sirada', 'is-yanlis');
            h.classList.add('is-yazildi');
            imlec += 1;
            els.kelime.dataset.imlec = String(imlec);
            if (imlec >= k.kelime.length) kelimeTamam();
            else {
                harfEls[imlec].classList.add('is-sirada');
                ses('tap');
            }
        } else {
            yanlisTus += 1;
            if (cb.onWrong) cb.onWrong();
            const h = harfEls[imlec];
            h.classList.remove('is-yanlis');
            void h.offsetWidth;                                         // sallanma yeniden başlasın
            h.classList.add('is-yanlis');
            if (!ziplama) {
                halYap('saskin');
                clearTimeout(saskinZaman);
                saskinZaman = setTimeout(() => { if (!ziplama && els.tavsan) halYap('dur'); }, SASKIN_MS);
            }
        }
    }

    function kelimeTamam() {
        clearTimeout(paraZaman);
        paraZaman = 0;
        const gecen = performance.now() - kelimeBasi;
        const altin = altinMs();
        const deger = gecen <= altin ? 3 : gecen <= altin * GUMUS_KAT ? 2 : 1;
        puan += deger;
        artiGoster(deger);
        if (cb.onCorrect) cb.onCorrect();
        yazilan += 1;
        hudYaz();
        kuyruk += 1;
        kameraHedef = hedefKamera();
        if (yazilan >= kelimeler.length) {
            bitti = true;
            yildizYaz();
            els.panel.classList.add('is-bitti');
            platformlar.forEach((p) => { if (p.parca) p.parca.classList.remove('is-hedef'); });
        } else {
            kelimeGoster();
        }
        if (!ziplama) ziplamaBaslat();
        dongu();
    }

    function artiGoster(deger) {
        const arti = el('span', 'dd-arti', '+' + deger);
        arti.setAttribute('aria-hidden', 'true');
        els.puanKutu.append(arti);
        sonra(() => arti.remove(), 900);
    }

    function hudYaz() {
        const N = kelimeler.length;
        els.sayac.textContent = `${yazilan} / ${N}`;
        els.dolu.style.transform = `scaleX(${N ? yazilan / N : 0})`;
        els.ilerleme.setAttribute('aria-valuenow', String(yazilan));
        els.puanSayi.textContent = String(puan);
        els.kok.dataset.yazilan = String(yazilan);
        els.kok.style.setProperty('--dd-y', (N ? yazilan / N : 0).toFixed(3));
    }

    // ── Zıplama + kamera döngüsü (yalnız hareket varken çalışır) ──
    function ziplamaBaslat() {
        if (kuyruk <= 0 || konum >= platformlar.length - 1) { kuyruk = 0; return; }
        kuyruk -= 1;
        clearTimeout(saskinZaman);
        const acele = kuyruk > 0;                                       // geride kalan tavşan hızlanır
        const hazirlik = azHareket || acele ? 0 : HAZIRLIK_MS;
        const sure = azHareket ? 200 : acele ? ZIPLAMA_MS * 0.68 : ZIPLAMA_MS;
        ziplama = { from: konum, to: konum + 1, t0: performance.now() + hazirlik, sure, havada: false };
        halYap(hazirlik ? 'hazir' : 'zipla');
        if (!hazirlik) ziplama.havada = true;
        els.govde.classList.remove('is-inis');
    }

    function indi() {
        const z = ziplama;
        ziplama = null;
        konum = z.to;
        els.kok.dataset.konum = String(konum);
        const p = platformlar[konum];
        tavsanKoy(p.x, p.y);
        halYap('dur');
        if (!azHareket) {
            els.govde.classList.remove('is-inis');
            void els.govde.offsetWidth;
            els.govde.classList.add('is-inis');
        }
        if (p.parca) p.parca.classList.add('is-toplandi');
        platformlar[z.from].el.classList.add('is-gecildi');           // geride kalan basamak solar (kısa sahnede pano altından görünmesin)
        ses('pop');
        if (kuyruk > 0) ziplamaBaslat();
        else if (bitti && konum >= platformlar.length - 1) sonra(ozetGoster, OZET_GECIKME_MS);
    }

    function kare(simdi) {
        rafNo = 0;
        if (!els.kok || !olcu) return;
        const dt = Math.min(0.05, Math.max(0, (simdi - sonKare) / 1000));
        sonKare = simdi;
        let surer = false;
        if (ziplama) {
            const u = (simdi - ziplama.t0) / ziplama.sure;
            if (u >= 1) indi();
            else if (u >= 0) {
                if (!ziplama.havada) { ziplama.havada = true; halYap('zipla'); }
                const a = platformlar[ziplama.from];
                const b = platformlar[ziplama.to];
                const dy = b.y - a.y;
                const yay = azHareket ? 0 : 4 * (0.6 * dy) * u * (1 - u);
                tavsanKoy(a.x + (b.x - a.x) * u, a.y + dy * u + yay);
            }
            surer = true;                                               // indi() yeni zıplama başlatmış olabilir
        }
        const fark = kameraHedef - kamera;
        if (Math.abs(fark) > 0.4 && !azHareket) {
            kamera += fark * (1 - Math.exp(-dt * 7));
            surer = true;
        } else kamera = kameraHedef;
        kameraUygula();
        if (surer || ziplama) dongu();
    }

    function dongu() {
        if (rafNo || !els.kok) return;
        sonKare = performance.now();
        rafNo = requestAnimationFrame(kare);
    }

    // ── Bitiş panosu ──
    function yildizHesapla() {
        const toplam = dogruTus + yanlisTus;
        const dogruluk = toplam ? dogruTus / toplam : 1;
        const paraOrani = kelimeler.length ? puan / (3 * kelimeler.length) : 1;
        if (dogruluk >= 0.9 && paraOrani >= 0.7) return 3;
        if (dogruluk >= 0.75) return 2;
        return 1;
    }

    function yildizYaz() {
        try {
            Progress.setLevelStars(id, seviyeNo, yildizHesapla());
            App.updateStarCounter();
        } catch (e) { console.warn('[DonanimDagi] yıldız şimdi yazılamadı, "Devam"da yeniden denenecek', e); }
    }

    function ozetGoster() {
        if (!els.kok || els.ozet) return;
        const N = kelimeler.length;
        const toplam = dogruTus + yanlisTus;
        const yuzde = toplam ? Math.round((dogruTus / toplam) * 100) : 100;
        const yildiz = yildizHesapla();

        const ozet = el('div', 'dd-ozet');
        ozet.setAttribute('role', 'group');
        ozet.setAttribute('aria-label', 'Seviye özeti');
        const kart = el('div', 'dd-ozet__kart');
        const baslik = el('h2', 'dd-ozet__baslik', seviyeNo >= levels.length ? 'Zirvedesin!' : `${ayar.ad} tamam!`);
        const alt = el('p', 'dd-ozet__alt', `${N} parça topladın. Adlarını iki dilde hatırla:`);
        const liste = el('ul', 'dd-ozet__liste');
        kelimeler.forEach((k) => {
            const li = el('li', 'dd-ozet__satir');
            const tr = el('span', 'dd-ozet__tr', k.dil === 'tr' ? k.kelime : k.karsilik);
            tr.lang = 'tr';
            const en = el('span', 'dd-ozet__en', k.dil === 'en' ? k.kelime : k.karsilik);
            en.lang = 'en';
            li.append(resim(`${KOK}${k.ikon}.svg`, 'dd-ozet__ikon'), tr, en);
            liste.append(li);
        });
        const sonuc = el('div', 'dd-ozet__sonuc');
        const dogruluk = el('span', 'dd-ozet__rozet', `Doğruluk %${yuzde}`);
        const para = el('span', 'dd-ozet__rozet');
        para.append(resim(`${KENNEY}coin_gold.png`, 'dd-ozet__para'), document.createTextNode(`${puan} / ${3 * N} puan`));
        sonuc.append(dogruluk, para);
        const devam = el('button', 'dd-ozet__devam', 'Devam');
        devam.type = 'button';
        let gecildi = false;
        const gec = () => {
            if (gecildi) return;
            gecildi = true;
            devam.disabled = true;
            if (cb.onComplete) cb.onComplete(yildiz);
        };
        devam.addEventListener('click', gec);
        if (seviyeNo < levels.length) sonra(gec, OZET_OKUMA_MS);
        const ust = el('div', 'dd-ozet__ust');
        ust.append(resim(`${KOK}trophy.svg`, 'dd-ozet__kupa'), baslik);
        kart.append(ust, alt, liste, sonuc, devam);
        ozet.append(kart);
        els.kok.append(ozet);
        els.ozet = ozet;
        els.kok.dataset.bitti = '1';
        els.duyuru.textContent = `${baslik.textContent} Doğruluk yüzde ${yuzde}, ${puan} puan.`;
        // Hızlı yazan çocuğun son tuşları düğmeyi kazara tetiklemesin: odak kısa bir aradan sonra verilir
        devam.disabled = true;
        sonra(() => { devam.disabled = false; devam.focus({ preventScroll: true }); }, 500);
    }

    function destroy() {
        if (rafNo) cancelAnimationFrame(rafNo);
        rafNo = 0;
        zamanlar.forEach((z) => clearTimeout(z));
        zamanlar = [];
        clearTimeout(paraZaman);
        clearTimeout(saskinZaman);
        paraZaman = 0;
        saskinZaman = 0;
        if (tusDinleyici) document.removeEventListener('keydown', tusDinleyici);
        if (gorunurlukDinleyici) document.removeEventListener('visibilitychange', gorunurlukDinleyici);
        tusDinleyici = null;
        gorunurlukDinleyici = null;
        if (gozlemci) gozlemci.disconnect();
        gozlemci = null;
        if (els.kok) els.kok.remove();
        els = {};
        platformlar = [];
        harfEls = [];
        kelimeler = [];
        ziplama = null;
        olcu = null;
        cb = null;
    }

    return { id, levels, init, destroy };
})();
