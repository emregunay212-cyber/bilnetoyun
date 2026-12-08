/* ============================================
   OYUN: Yapboz
   Gerçek resimler (fotoğraf + tablo) tarayıcıda yapboz parçalarına kesilir; parçalar tepsiden
   sürüklenip tahtadaki yerine bırakılır. Resim listesi js/games/yapboz-resimler.js'ten gelir
   (ÜRETİLEN dosya; kaynak data/yapboz.json, lisanslar GORSEL-KAYNAKLARI.md).
   Görsel kuralı: resim hazır kaynaktan gelir, burada çizilmez — kod yalnız KESİM çizgilerini hesaplar.
   Seviye = YAŞ: resim seçme ekranındaki yaş çipi (sitenin yaş raflarıyla aynı dört grup) parça sayısını belirler; parça sayısı
   o yaşın aralığında kalır, resimden resme sınırsız ARTMAZ.
   Akış KESİNTİSİZ: resim bitince kutlama penceresi AÇILMAZ; yıldız kaydedilir, kısa bir kutlamadan sonra sıradaki resim
   aynı yaş seviyesinde kendiliğinden gelir. Çocuk istediği an "Resimler" ile resim seçmeye, araç çubuğundaki ev ile oyunlara döner.
   ============================================ */
/* global HubIA */   /* js/hub-ia.js — hub'da seçili yaş rafı (eslint.config.js hubCoreGlobals listesinde yok: config-protection hook) */

const Yapboz = (() => {
    const id = 'yapboz';

    // Seviye = YAŞ GRUBU (8 Ara 2026, kullanıcı isteği: parça sayısı her resimde artıp 30'a çıkıyor, küçükler yapamıyordu).
    // raf / ad / yas: sitenin yaş rafı (data/games.json "shelves" — test eşitliği denetler). basamak: o yaşın iki parça sayısı,
    // [uzun, kisa] = resmin uzun ve kısa kenarındaki parça adedi (dik resimde yer değiştirir). Çocuk İLK basamakta başlar;
    // resmi 3 yıldızla bitirince üst basamağa çıkar, 1 yıldızda ilk basamağa iner — yaşın üst basamağı AŞILMAZ.
    // hayal: tahtada resmin soluk görüntüsü baştan açık mı (küçükler için yol gösterir; üst köşedeki örnek resim her seviyede açıp kapatır).
    const levels = [
        { raf: 'anaokulu', ad: 'Anaokulu', yas: '4-6', basamak: [[2, 2], [3, 2]], hayal: true },         //  4 →  6 parça
        { raf: 'sinif-1-2', ad: '1-2. Sınıf', yas: '6-8', basamak: [[3, 3], [4, 3]], hayal: false },     //  9 → 12 parça
        { raf: 'sinif-3-4', ad: '3-4. Sınıf', yas: '8-10', basamak: [[4, 4], [5, 4]], hayal: false },    // 16 → 20 parça
        { raf: 'sinif-5-6', ad: '5-6. Sınıf', yas: '10-12', basamak: [[6, 4], [6, 5]], hayal: false },   // 24 → 30 parça
    ];
    const AYAR = 'yapbozYas';   // Progress ayarı: çocuğun en son seçtiği yaş seviyesi (1..levels.length)

    const KULAK = 0.1;          // kulak boyu katsayısı: çıkıntı ≈ 3 × KULAK × hücre
    const OYNAMA = 0.035;       // kesim çizgisindeki rastgele oynama (her kenar biraz farklı)
    const PAY = 0.36;           // parça tuvalinde kulak için kenar payı (hücrenin oranı; 3×KULAK + OYNAMA'dan büyük)
    const SURUKLEME_ESIGI = 8;  // px: bundan az oynayan dokunuş "seçme" sayılır (sürüklemeyi beceremeyen için dokun-dokun yolu)
    const TAHTA_EN_COK = 900;   // px: çok geniş ekranda tahta bundan büyümez
    const YUVA = 1.3;           // tepsi yuvası / hücre: parçalar arasında kulak payı kadar boşluk
    const TEPSI_HEDEF = 48;     // px: tepsideki parçanın kısa kenarı bundan küçük kalacaksa hepsi birden dizilmez, fazlası sırada bekler
    const CERCEVE = 8;          // px: tahtanın renkli çerçevesi (css .yb-tahta gölgesi) için sahne kenarında bırakılan pay
    const BITIS_MS = 350;       // son parça oturduktan bu kadar sonra resim bütünleşir, adı / yıldızı / sıradaki resim görünür
    const BEKLE_MS = 4000;      // biten resim bu kadar ekranda kalır, sonra sıradaki resim kendiliğinden gelir (düğmeye basan beklemez)
    const SOLMA_MS = 170;       // resimden resme geçişte sahnenin solma süresi (css .yb-gidiyor)
    // Bitiş panosu tepsinin yerine sığmalı (css sınıfları): alçaldıkça süs ikonu çıkar → ölçüler küçülür → yapan satırı çıkar
    const ALTYAZI_KISA = 236;   // px: bundan alçaksa süs ikonu gizlenir
    const ALTYAZI_SIKI = 176;   // px: bundan alçaksa ad, yıldız ve düğme küçülür (düğme 44 px'in altına inmez)
    const ALTYAZI_MINIK = 132;  // px: bundan alçaksa "yapan" satırı da gizlenir
    const ALTYAZI_DAR = 250;    // px: pano bundan darsa "Sıradaki resim" düğmesinde yazı gizlenir (resim + ok kalır)
    // Arayüz ikonları hazır setten (Plush, MIT — data/icons.json "dosyalar", npm run icons): grup-<id>, hepsi, geri, ileri, goz, kutlama
    const IKON_KOK = 'assets/images/oyun/yapboz/';
    const PARCA_IKON = 'assets/images/categories/puzzles.svg';
    const YILDIZ_IKON = 'assets/images/ui/yildiz.svg';

    let container, callbacks, seviye;   // seviye: açılacak yapbozun { uzun, kisa, hayal } değerleri (seviyeAyarla)
    let seviyeNo = 1;           // 1..levels.length: seçili YAŞ seviyesi; motorun seviyesiyle aynı tutulur (onLevelPick)
    let basamak = 0;            // 0 | 1: seçili yaşın hangi parça sayısı (oturum boyunca; oyun açılınca ve yaş değişince 0)
    let bekleMs = BEKLE_MS;     // test kancası __bekle ile değişir (ölçüm için uzatılır, hız için kısaltılır)
    let timers = [];
    let durum = null;           // açık yapbozun durumu (galeride null)
    let seciliGrup = 'hepsi';   // resim seçme ekranındaki grup çipi (yapbozdan dönünce aynı grup açık kalır)
    let gozcu = null;           // ResizeObserver
    let yenidenTimer = null;

    function later(fn, ms) {
        const t = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
        timers.push(t);
        return t;
    }

    function el(etiket, sinif, metin) {
        const e = document.createElement(etiket);
        if (sinif) e.className = sinif;
        if (metin !== undefined) e.textContent = metin;
        return e;
    }

    function ikon(yol, sinif) {
        const i = el('img', sinif || 'yb-ikon');
        i.src = yol;
        i.alt = '';                                // süs: adı yanındaki metin söylüyor
        i.draggable = false;
        i.decoding = 'async';
        return i;
    }

    const veri = () => window.YAPBOZ_VERI || { gruplar: [], resimler: [] };

    /* Tohumlu rastgele: aynı resim + seviye her zaman aynı kesilir (yeniden boyutlanınca parçalar değişmez). */
    function tohum(metin) {
        let h = 2166136261;
        for (let i = 0; i < metin.length; i++) { h ^= metin.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function rastgeleUret(t) {
        let a = t;
        return () => {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let x = Math.imul(a ^ (a >>> 15), 1 | a);
            x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
            return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        };
    }

    function izgara(resim) {
        const yatay = resim.en >= resim.boy;
        return { sut: yatay ? seviye.uzun : seviye.kisa, sat: yatay ? seviye.kisa : seviye.uzun };
    }

    const parcaSayisi = () => seviye.uzun * seviye.kisa;

    /* Seçili yaş + basamaktan açılacak yapbozun ölçülerini kur. */
    function seviyeAyarla() {
        const s = levels[seviyeNo - 1];
        const [uzun, kisa] = s.basamak[basamak];
        seviye = { uzun, kisa, hayal: s.hayal };
        GameEngine.setTotal(uzun * kisa);
    }

    /* Yaş sayfasında (/anaokulu/ …, js/hub-ia.js lockedShelf) yaş kilitlidir: o rafın seviyesi (1..levels.length),
       kilit yoksa 0. Kilitliyken yaş çipleri çizilmez, kayıtlı seçim okunmaz ve yazılmaz. */
    function kilitliSeviye() {
        try {
            const raf = HubIA.lockedShelf();
            return raf ? levels.findIndex((s) => s.raf === raf.id) + 1 : 0;
        } catch (_) { return 0; }
    }

    /* Açılış seviyesi: yaş sayfasında o yaş → çocuğun Yapboz'da en son seçtiği yaş → yoksa hub'da seçili yaş rafı → yoksa motorun verdiği
       (hub oyunu hep 1'den açar: en küçükler; okuma bilmeyen çocuk zor seviyeye düşmesin). */
    function ilkSeviye(level) {
        const kilit = kilitliSeviye();
        if (kilit) return kilit;
        try {
            const kayitli = Number(Progress.getSettings()[AYAR]);
            if (Number.isInteger(kayitli) && kayitli >= 1 && kayitli <= levels.length) return kayitli;
        } catch (_) { /* kayıt okunamadı: sıradaki kaynağa bak */ }
        try {
            const raf = levels.findIndex((s) => s.raf === HubIA.readShelf());
            if (raf >= 0) return raf + 1;
        } catch (_) { /* hub yardımcıları yok: motorun seviyesi */ }
        return Math.max(1, Math.min(levels.length, Math.floor(level) || 1));
    }

    function init(gameArea, level, cbs) {
        temizle();
        container = gameArea;
        callbacks = cbs;
        seviyeNo = ilkSeviye(level);
        basamak = 0;
        if (seviyeNo !== level) callbacks.onLevelPick(seviyeNo);   // araç çubuğu ve yıldız kaydı seçili yaşı izlesin
        seviyeAyarla();                                            // motor seviye değişince puanı sıfırlar: toplam ondan SONRA yazılır
        container.classList.add('yb-acik');        // renkli zemin (css); destroy'da kalkar
        galeriCiz();
    }

    /* ───────────────────────────── resim seçme ───────────────────────────── */

    function galeriCiz() {
        yapbozuBirak();
        container.textContent = '';
        container.classList.remove('yb-kilitli');
        const kok = el('div', 'yb-galeri');
        const baslik = el('h2', 'yb-galeri-baslik');
        baslik.appendChild(ikon(PARCA_IKON, 'yb-baslik-ikon'));
        baslik.appendChild(el('span', '', 'Hangi resmi yapalım?'));
        kok.appendChild(baslik);

        // Yaş çipleri: parça sayısını yaş belirler (sitenin dört yaş rafı). Altındaki etiket seçili yaşın adını ve o an kaç parça
        // açılacağını söyler (aynı yaşta iki basamak var: bkz. levels).
        const yaslar = el('div', 'yb-yaslar');
        yaslar.setAttribute('role', 'group');
        yaslar.setAttribute('aria-label', 'Yaş seviyesi');
        const alt = el('p', 'yb-galeri-alt');
        alt.setAttribute('aria-live', 'polite');
        const yasYaz = () => {
            for (const c of yaslar.children) c.setAttribute('aria-pressed', Number(c.dataset.seviye) === seviyeNo ? 'true' : 'false');
            alt.textContent = `${levels[seviyeNo - 1].ad} · ${parcaSayisi()} parça`;
        };
        const kilit = kilitliSeviye();             // yaş sayfası: yaş seçilmez, çip satırı yok (alt yazı kalır)
        if (!kilit) levels.forEach((s, i) => {
            const cip = el('button', 'yb-yas');
            cip.type = 'button';
            cip.dataset.seviye = String(i + 1);
            cip.setAttribute('aria-label', `${s.yas} yaş, ${s.ad}`);
            cip.appendChild(el('span', 'yb-yas-sayi', s.yas));
            cip.appendChild(el('span', 'yb-yas-ek', 'yaş'));
            cip.addEventListener('click', () => { AudioManager.play('tap'); seviyeSec(i + 1); yasYaz(); });
            yaslar.appendChild(cip);
        });
        yasYaz();
        if (!kilit) kok.appendChild(yaslar);
        kok.appendChild(alt);
        const v = veri();
        const dolu = v.gruplar.filter((g) => v.resimler.some((r) => r.grup === g.id));
        if (!dolu.some((g) => g.id === seciliGrup)) seciliGrup = 'hepsi';

        // Grup çipleri: okumayı bilmeyen çocuk ikonundan seçer; "Hepsi" bütün grupları alt alta gösterir
        const cipler = el('div', 'yb-cipler');
        cipler.setAttribute('role', 'group');
        cipler.setAttribute('aria-label', 'Resim grubu');
        const bolumler = [];
        const grupSec = (gid) => {
            seciliGrup = gid;
            for (const c of cipler.children) c.setAttribute('aria-pressed', c.dataset.grup === gid ? 'true' : 'false');
            for (const b of bolumler) b.hidden = gid !== 'hepsi' && b.dataset.grup !== gid;
        };
        const cipEkle = (gid, ad) => {
            const cip = el('button', 'yb-cip');
            cip.type = 'button';
            cip.dataset.grup = gid;
            cip.appendChild(ikon(`${IKON_KOK}${gid === 'hepsi' ? 'hepsi' : `grup-${gid}`}.svg`, 'yb-cip-ikon'));
            cip.appendChild(el('span', 'yb-cip-ad', ad));
            cip.addEventListener('click', () => { AudioManager.play('tap'); grupSec(gid); container.scrollTop = 0; });
            cipler.appendChild(cip);
        };
        cipEkle('hepsi', 'Hepsi');
        for (const g of dolu) cipEkle(g.id, g.ad);
        kok.appendChild(cipler);

        for (const g of dolu) {
            const resimler = v.resimler.filter((r) => r.grup === g.id);
            const bolum = el('section', 'yb-grup');
            bolum.dataset.grup = g.id;
            bolumler.push(bolum);
            const grupAd = el('h3', 'yb-grup-ad');
            grupAd.appendChild(ikon(`${IKON_KOK}grup-${g.id}.svg`, 'yb-grup-ikon'));
            grupAd.appendChild(el('span', '', g.ad));
            bolum.appendChild(grupAd);
            const liste = el('div', 'yb-izgara');
            let sira = 0;
            for (const r of resimler) {
                const kart = el('button', 'yb-kart');
                kart.type = 'button';
                kart.dataset.id = r.id;
                kart.style.setProperty('--i', String(Math.min(sira++, 9)));   // kademeli giriş (en çok 10 basamak)
                const yuz = el('span', 'yb-kart-yuz');
                const cerceve = el('span', 'yb-kart-cerceve');
                const img = el('img', 'yb-kart-resim');
                img.src = r.kucuk;
                img.alt = '';                      // ad hemen altında yazıyor; aynı şeyi iki kez okutma
                img.loading = 'lazy';
                img.decoding = 'async';
                img.draggable = false;
                img.width = 400;
                img.height = Math.round(400 * r.boy / r.en);
                cerceve.appendChild(img);
                yuz.appendChild(cerceve);
                yuz.appendChild(el('span', 'yb-kart-ad', r.ad));
                kart.appendChild(yuz);
                kart.addEventListener('click', () => { AudioManager.play('tap'); yapbozBaslat(r); });
                liste.appendChild(kart);
            }
            bolum.appendChild(liste);
            kok.appendChild(bolum);
        }
        grupSec(seciliGrup);
        container.appendChild(kok);
        container.scrollTop = 0;
    }

    /* Çocuk yaş çipine bastı: parça sayısı o yaşın ilk basamağına döner, motor o seviyeye geçer (yıldız oraya yazılır),
       seçim kaydedilir — bir dahaki açılışta aynı yaş gelir. */
    function seviyeSec(no) {
        if (no === seviyeNo) return;
        seviyeNo = no;
        basamak = 0;
        callbacks.onLevelPick(no);
        seviyeAyarla();
        try { Progress.saveSetting(AYAR, no); } catch (_) { /* kayıt isteğe bağlı: seçim bu oturumda yaşar */ }
    }

    /* Resim seçme ekranındaki sıra: gruplar sırayla, her grubun resimleri kayıttaki sırayla. */
    function resimSirasi() {
        const v = veri();
        return v.gruplar.flatMap((g) => v.resimler.filter((r) => r.grup === g.id));
    }
    /* Biten resimden sonra gelecek resim: ekrandaki sıranın bir sonraki kartı. Bir grup çipi seçiliyse o grubun içinde
       kalır; sonuncudan sonra başa döner. */
    function sonrakiResim(resim) {
        const hepsi = resimSirasi();
        const grup = seciliGrup === 'hepsi' ? hepsi : hepsi.filter((r) => r.grup === seciliGrup);
        const liste = grup.some((r) => r.id === resim.id) ? grup : hepsi;
        const i = liste.findIndex((r) => r.id === resim.id);
        return liste[(i + 1) % liste.length] || resim;
    }

    /* ───────────────────────────── yapboz ───────────────────────────── */

    function yapbozBaslat(resim) {
        yapbozuBirak();
        container.textContent = '';
        container.classList.add('yb-kilitli');     // yapbozda sayfa kaymaz: parçanın saydam kenar payı kaydırma çubuğu çıkarmasın
        const { sut, sat } = izgara(resim);
        const n = sut * sat;

        const kok = el('div', 'yb-oyun');
        kok.dataset.grup = resim.grup;             // grubun rengi: tahta çerçevesi ve tepsi (css)
        const ust = el('div', 'yb-ust');
        const geriDugme = el('button', 'yb-dugme yb-geri');
        geriDugme.type = 'button';
        geriDugme.appendChild(ikon(`${IKON_KOK}geri.svg`));
        geriDugme.appendChild(el('span', '', 'Resimler'));
        geriDugme.setAttribute('aria-label', 'Resimlere dön');   // en dar telefonda yazı gizlenir (css), ad kalır
        geriDugme.addEventListener('click', () => { AudioManager.play('tap'); galeriCiz(); });
        const sayac = el('div', 'yb-sayac');
        sayac.appendChild(ikon(PARCA_IKON));
        const sayacMetin = el('span', 'yb-sayac-metin', `0 / ${n}`);
        sayacMetin.setAttribute('aria-live', 'polite');
        sayac.appendChild(sayacMetin);
        // Örnek resim = "resmi göster" düğmesi: okumayı bilmeyen çocuk da ne işe yaradığını görür
        const ornek = el('button', 'yb-ornek');
        ornek.type = 'button';
        ornek.setAttribute('aria-label', 'Resmi tahtada göster');
        const ornekImg = el('img');
        ornekImg.src = resim.kucuk;
        ornekImg.alt = '';
        ornekImg.draggable = false;
        ornek.appendChild(ornekImg);
        ornek.appendChild(ikon(`${IKON_KOK}goz.svg`, 'yb-ornek-goz'));
        ust.appendChild(geriDugme); ust.appendChild(sayac); ust.appendChild(ornek);

        const sahne = el('div', 'yb-sahne');
        sahne.setAttribute('role', 'group');
        sahne.setAttribute('aria-label', `${resim.ad} yapbozu: parçaları sürükleyip tahtadaki yerine bırak`);
        const tahta = el('div', 'yb-tahta');
        const cizgi = el('canvas', 'yb-cizgi');
        const tahtaResim = el('img', 'yb-tahta-resim');
        tahtaResim.alt = resim.alt;
        tahtaResim.draggable = false;
        tahta.appendChild(cizgi); tahta.appendChild(tahtaResim);
        const tepsi = el('div', 'yb-tepsi');
        const siradaSayi = el('div', 'yb-sirada-sayi');     // "+12": tepsiye sığmayıp sırada bekleyen parça sayısı
        siradaSayi.hidden = true;
        tepsi.appendChild(siradaSayi);
        const yukleniyor = el('div', 'yb-yukleniyor', 'Resim yükleniyor…');
        const altyazi = el('div', 'yb-altyazi');
        altyazi.appendChild(ikon(`${IKON_KOK}kutlama.svg`, 'yb-altyazi-ikon'));
        altyazi.appendChild(el('strong', 'yb-altyazi-ad', resim.ad));
        altyazi.appendChild(el('span', 'yb-altyazi-kim', resim.altyazi));
        sahne.appendChild(tahta); sahne.appendChild(tepsi); sahne.appendChild(yukleniyor); sahne.appendChild(altyazi);
        kok.appendChild(ust); kok.appendChild(sahne);
        container.appendChild(kok);
        container.scrollTop = 0;

        const d = {
            resim, sut, sat, n, kok, sahne, tahta, cizgi, tahtaResim, tepsi, siradaSayi, sayac, sayacMetin, ornek, altyazi,
            img: null, kenar: kenarlariUret(resim, sut, sat), parcalar: [], geo: null,
            yerlesen: 0, iska: 0, secili: null, surukle: null, bitti: false, hazir: false,
            sonraki: null, onYukleme: null, geciyor: false,
        };
        durum = d;
        hayalAyarla(seviye.hayal);
        ornek.addEventListener('click', () => { if (!d.bitti) { AudioManager.play('tap'); hayalAyarla(!sahne.classList.contains('yb-hayal-acik')); } });

        // Parçalar: her birinin tepsideki yuvası karışık sırada
        const sira = [];
        for (let i = 0; i < n; i++) sira.push(i);
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [sira[i], sira[j]] = [sira[j], sira[i]]; }
        for (let r = 0; r < sat; r++) {
            for (let c = 0; c < sut; c++) {
                const kap = el('div', 'yb-parca');
                const tuval = el('canvas');
                kap.appendChild(tuval);
                sahne.appendChild(kap);
                // sira: karışık diziliş sırası (değişmez); yuva: tepsideki yeri (-1 = sırada bekliyor ya da yerinde)
                d.parcalar.push({ sat: r, sut: c, kap, tuval, sira: sira[r * sut + c], yuva: -1, yerinde: false });
            }
        }

        sahne.addEventListener('pointerdown', bas);
        sahne.addEventListener('pointermove', tasi);
        sahne.addEventListener('pointerup', birak);
        sahne.addEventListener('pointercancel', vazgec);

        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
            if (durum !== d) return;              // çocuk bu arada başka resme / hub'a gitti
            d.img = img;
            d.hazir = true;
            tahtaResim.src = resim.dosya;
            yukleniyor.remove();
            sahne.classList.add('yb-hazir');
            yerlestir();
            if (window.ResizeObserver) {
                gozcu = new ResizeObserver(() => {
                    clearTimeout(yenidenTimer);
                    yenidenTimer = setTimeout(() => { if (durum === d) yerlestir(); }, 120);
                });
                gozcu.observe(sahne);
            }
        };
        img.onerror = () => {
            if (durum !== d) return;
            yukleniyor.textContent = 'Resim yüklenemedi. Başka bir resim seç.';
            yukleniyor.classList.add('yb-hata');
        };
        img.src = resim.dosya;
    }

    function hayalAyarla(acik) {
        if (!durum) return;
        durum.sahne.classList.toggle('yb-hayal-acik', acik);
        durum.ornek.setAttribute('aria-pressed', acik ? 'true' : 'false');
    }

    /* Kesim çizgileri: her iç kenar için yön (kulak hangi parçada) + küçük oynamalar. */
    function kenarlariUret(resim, sut, sat) {
        const rnd = rastgeleUret(tohum(`${resim.id}:${sut}x${sat}`));
        const oyna = () => (rnd() * 2 - 1) * OYNAMA;
        const yeni = () => ({ yon: rnd() < 0.5 ? -1 : 1, a: oyna(), b: oyna(), c: oyna(), d: oyna(), e: oyna() });
        const yatay = [];   // yatay[r][c]: r. satırın ÜST kenarı (r ≥ 1), soldan sağa
        const dikey = [];   // dikey[r][c]: c. sütunun SOL kenarı (c ≥ 1), yukarıdan aşağı
        for (let r = 0; r <= sat; r++) { yatay.push([]); for (let c = 0; c < sut; c++) yatay[r].push(r > 0 && r < sat ? yeni() : null); }
        for (let r = 0; r < sat; r++) { dikey.push([]); for (let c = 0; c <= sut; c++) dikey[r].push(c > 0 && c < sut ? yeni() : null); }
        return { yatay, dikey };
    }

    /* Bir kenarın on denetim noktası (üç kübik Bézier): düz çizgi → boyun → yuvarlak kulak → boyun → düz çizgi. */
    function kenarNoktalari(k, x0, y0, uzunluk, genislik, yatayMi) {
        const t = KULAK;
        const nokta = (boyunca, dik) => (yatayMi
            ? [x0 + uzunluk * boyunca, y0 + genislik * dik * k.yon]
            : [x0 + genislik * dik * k.yon, y0 + uzunluk * boyunca]);
        return [
            nokta(0, 0),
            nokta(0.2, k.a), nokta(0.5 + k.b + k.d, -t + k.c), nokta(0.5 - t + k.b, t + k.c),
            nokta(0.5 - 2 * t + k.b - k.d, 3 * t + k.c), nokta(0.5 + 2 * t + k.b - k.d, 3 * t + k.c), nokta(0.5 + t + k.b, t + k.c),
            nokta(0.5 + k.b + k.d, -t + k.c), nokta(0.8, k.e), nokta(1, 0),
        ];
    }
    function ileri(yol, p) {
        yol.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]);
        yol.bezierCurveTo(p[4][0], p[4][1], p[5][0], p[5][1], p[6][0], p[6][1]);
        yol.bezierCurveTo(p[7][0], p[7][1], p[8][0], p[8][1], p[9][0], p[9][1]);
    }
    function geri(yol, p) {
        yol.bezierCurveTo(p[8][0], p[8][1], p[7][0], p[7][1], p[6][0], p[6][1]);
        yol.bezierCurveTo(p[5][0], p[5][1], p[4][0], p[4][1], p[3][0], p[3][1]);
        yol.bezierCurveTo(p[2][0], p[2][1], p[1][0], p[1][1], p[0][0], p[0][1]);
    }

    /* Parçanın çevresi, tahta koordinatında (saat yönünde). Komşu parçalar aynı kenarı paylaşır → tam oturur. */
    function parcaYolu(d, r, c) {
        const { hw, hh } = d.geo;
        const { yatay, dikey } = d.kenar;
        const x = c * hw; const y = r * hh;
        const yol = new Path2D();
        yol.moveTo(x, y);
        if (yatay[r][c]) ileri(yol, kenarNoktalari(yatay[r][c], x, y, hw, hh, true)); else yol.lineTo(x + hw, y);
        if (dikey[r][c + 1]) ileri(yol, kenarNoktalari(dikey[r][c + 1], x + hw, y, hh, hw, false)); else yol.lineTo(x + hw, y + hh);
        if (yatay[r + 1][c]) geri(yol, kenarNoktalari(yatay[r + 1][c], x, y + hh, hw, hh, true)); else yol.lineTo(x, y + hh);
        if (dikey[r][c]) geri(yol, kenarNoktalari(dikey[r][c], x, y, hh, hw, false)); else yol.lineTo(x, y);
        yol.closePath();
        return yol;
    }

    /* Sahneyi ölç: tahta ve tepsi nereye, parçalar ne büyüklükte. Geniş ekranda tepsi yanda, dik ekranda altta. */
    function olc(d) {
        const W = d.sahne.clientWidth; const H = d.sahne.clientHeight;
        if (W < 120 || H < 120) return null;
        const oran = d.resim.en / d.resim.boy;
        const yan = W > H * 1.2;
        const bosluk = 10;
        let ta; let te;
        const C = CERCEVE;                            // tahtanın çevresinde renkli çerçeve için pay
        if (yan) {
            const tw = Math.round(W * 0.36);
            ta = { x: C, y: C, w: W - tw - bosluk - 2 * C, h: H - 2 * C };
            te = { x: W - tw, y: 0, w: tw, h: H };
        } else {
            const th = Math.round(H * (oran < 1 ? 0.36 : 0.42));
            ta = { x: C, y: C, w: W - 2 * C, h: H - th - bosluk - 2 * C };
            te = { x: 0, y: H - th, w: W, h: th };
        }
        let bw = Math.min(ta.w, TAHTA_EN_COK); let bh = bw / oran;
        if (bh > ta.h) { bh = ta.h; bw = bh * oran; }
        bw = Math.floor(bw); bh = Math.floor(bh);
        const bx = Math.round(ta.x + (ta.w - bw) / 2);
        const by = yan ? Math.round(ta.y + (ta.h - bh) / 2) : ta.y;
        if (!yan) {                                   // dik ekran: tahtadan artan yükseklik tepsiye
            const ust = by + bh + C + bosluk;
            te = { x: 0, y: ust, w: W, h: H - ust };
        }
        const hw = bw / d.sut; const hh = bh / d.sat;
        // Tepsi ızgarası: yuva = YUVA × hücre (kulaklar komşu parçaya değmesin); parçalar en büyük kalacak sütun sayısı seçilir.
        const sMin = Math.min(1, TEPSI_HEDEF / Math.min(hw, hh));
        const izgara = (k) => {
            let iz = null;
            for (let c = 1; c <= d.n; c++) {
                const r = Math.ceil(d.n / c);
                const sw = k.w / c; const sh = k.h / r;
                const s = Math.min(sw / (hw * YUVA), sh / (hh * YUVA));
                if (!iz || s > iz.s) iz = { c, r, sw, sh, s };
            }
            // Hepsi birden dizilince parça parmakla tutulamayacak kadar küçülüyorsa: tepsiye sığdığı kadarı dizilir,
            // kalanı sırada bekler; bir parça yerine oturunca boşalan yuvaya sıradaki gelir.
            let kapasite = d.n;
            if (iz.s < sMin) {
                const c = Math.max(1, Math.floor(k.w / (hw * YUVA * sMin) + 1e-6));
                const r = Math.max(1, Math.floor(k.h / (hh * YUVA * sMin) + 1e-6));
                const sw = k.w / c; const sh = k.h / r;
                iz = { c, r, sw, sh, s: Math.min(sw / (hw * YUVA), sh / (hh * YUVA)) };
                kapasite = Math.min(d.n, c * r);
            }
            iz.s = Math.min(iz.s, 1);
            return { iz, kapasite };
        };
        // Kulak yuvasından taşar (3·KULAK + OYNAMA − yuva payı, hücre cinsinden). Kenardaki parçanın kulağı tepsinin kesikli
        // çerçevesine binmesin diye yuvalar çerçeveden o kadar içeride dizilir: tg = görünen tepsi, te = yuvaların alanı.
        const tg = te;
        const tasma = (3 * KULAK + OYNAMA - (YUVA - 1) / 2) * izgara(tg).iz.s;
        const ix = Math.min(Math.ceil(hw * tasma), Math.floor(tg.w * 0.12));
        const iy = Math.min(Math.ceil(hh * tasma), Math.floor(tg.h * 0.12));
        te = { x: tg.x + ix, y: tg.y + iy, w: tg.w - 2 * ix, h: tg.h - 2 * iy };
        const { iz, kapasite } = izgara(te);
        return { W, H, yan, bx, by, bw, bh, hw, hh, px: Math.ceil(hw * PAY), py: Math.ceil(hh * PAY), te, tg, iz, kapasite };
    }

    function yuvaMerkezi(d, yuva) {
        const { te, iz } = d.geo;
        return { x: te.x + ((yuva % iz.c) + 0.5) * iz.sw, y: te.y + (Math.floor(yuva / iz.c) + 0.5) * iz.sh };
    }
    function evMerkezi(d, p) {
        const g = d.geo;
        return { x: g.bx + (p.sut + 0.5) * g.hw, y: g.by + (p.sat + 0.5) * g.hh };
    }

    /* Parçayı merkezinden konumla (dış kap taşır, iç tuval ölçekler: sürüklerken geçiş gecikmesi olmasın). */
    function konumla(d, p, mx, my, olcek) {
        const g = d.geo;
        p.mx = mx; p.my = my;
        p.kap.style.transform = `translate3d(${(mx - g.hw / 2 - g.px).toFixed(1)}px, ${(my - g.hh / 2 - g.py).toFixed(1)}px, 0)`;
        p.tuval.style.transform = `scale(${olcek.toFixed(3)})`;
    }
    function tepsiyeKoy(d, p) {
        const m = yuvaMerkezi(d, p.yuva);
        konumla(d, p, m.x, m.y, d.geo.iz.s * (d.secili === p ? 1.14 : 1));
    }
    function eveKoy(d, p) {
        const m = evMerkezi(d, p);
        konumla(d, p, m.x, m.y, 1);
    }

    function parcaCiz(d, p) {
        const g = d.geo;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const w = g.hw + 2 * g.px; const h = g.hh + 2 * g.py;
        p.tuval.width = Math.round(w * dpr);
        p.tuval.height = Math.round(h * dpr);
        p.tuval.style.width = `${w}px`;
        p.tuval.style.height = `${h}px`;
        const x = p.tuval.getContext('2d');
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.translate(g.px - p.sut * g.hw, g.py - p.sat * g.hh);
        const yol = parcaYolu(d, p.sat, p.sut);
        x.save();                                   // parçanın altındaki ince gölge (tuvale gömülü: çalışırken bedeli yok)
        x.shadowColor = 'rgba(15, 35, 50, 0.45)';
        x.shadowBlur = 3 * dpr;
        x.shadowOffsetY = 1 * dpr;
        x.fillStyle = '#fff';
        x.fill(yol);
        x.restore();
        x.save();
        x.clip(yol);
        x.imageSmoothingQuality = 'high';
        x.drawImage(d.img, 0, 0, g.bw, g.bh);
        x.restore();
        x.lineWidth = 1;
        x.strokeStyle = 'rgba(15, 35, 50, 0.5)';
        x.stroke(yol);
    }

    function cizgileriCiz(d) {
        const g = d.geo;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        d.cizgi.width = Math.round(g.bw * dpr);
        d.cizgi.height = Math.round(g.bh * dpr);
        const x = d.cizgi.getContext('2d');
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.lineWidth = 1.5;
        x.strokeStyle = 'rgba(31, 58, 77, 0.28)';
        for (let r = 0; r < d.sat; r++) for (let c = 0; c < d.sut; c++) x.stroke(parcaYolu(d, r, c));
    }

    /* İlk kurulum ve her yeniden boyutlanma: ölç, tahtayı/tepsiyi yerleştir, parçaları yeniden çiz ve konumla. */
    function yerlestir() {
        const d = durum;
        if (!d || !d.hazir) return;
        const g = olc(d);
        if (!g) return;
        if (d.geo && d.geo.W === g.W && d.geo.H === g.H) return;   // boyut değişmedi (ResizeObserver ilk gözlemde de haber verir): süren sürüklemeyi bozma
        if (d.surukle) surukleBitir(d, false);
        d.geo = g;
        Object.assign(d.tahta.style, { left: `${g.bx}px`, top: `${g.by}px`, width: `${g.bw}px`, height: `${g.bh}px` });
        Object.assign(d.tepsi.style, { left: `${g.tg.x}px`, top: `${g.tg.y}px`, width: `${g.tg.w}px`, height: `${g.tg.h}px` });
        Object.assign(d.altyazi.style, { left: `${g.tg.x}px`, top: `${g.tg.y}px`, width: `${g.tg.w}px`, height: `${g.tg.h}px` });
        // Bitiş panosu tepsinin yerine oturur: tepsi alçaldıkça sıkışır, darsa düğmede yalnız resim + ok kalır (css)
        d.altyazi.classList.toggle('yb-kisa', g.tg.h < ALTYAZI_KISA);
        d.altyazi.classList.toggle('yb-siki', g.tg.h < ALTYAZI_SIKI);
        d.altyazi.classList.toggle('yb-minik', g.tg.h < ALTYAZI_MINIK);
        d.altyazi.classList.toggle('yb-dar', g.tg.w < ALTYAZI_DAR);
        cizgileriCiz(d);
        tepsiyiDagit(d);
        for (const p of d.parcalar) {
            parcaCiz(d, p);
            p.kap.classList.remove('yb-uc');
            p.kap.classList.toggle('yb-sirada', !p.yerinde && p.yuva < 0);
            if (p.yerinde) eveKoy(d, p);
            else if (p.yuva >= 0) tepsiyeKoy(d, p);
            else siradaBeklet(d, p);
        }
        siradaYaz(d);
    }

    /* Tepsi yuvalarını dağıt: tepsidekiler yerini korur (aradaki boşluklar kapanır), boş yuvalara sıradakiler gelir. */
    function tepsiyiDagit(d) {
        const acik = d.parcalar.filter((p) => !p.yerinde);
        acik.sort((a, b) => ((a.yuva < 0) - (b.yuva < 0)) || (a.yuva < 0 ? a.sira - b.sira : a.yuva - b.yuva));
        acik.forEach((p, i) => { p.yuva = i < d.geo.kapasite ? i : -1; });
    }
    function siradakiler(d) {
        return d.parcalar.filter((p) => !p.yerinde && p.yuva < 0).sort((a, b) => a.sira - b.sira);
    }
    function siradaBeklet(d, p) {                      // görünmez; tepsinin ortasında durur
        const { te, iz } = d.geo;
        konumla(d, p, te.x + te.w / 2, te.y + te.h / 2, iz.s);
    }
    function siradaYaz(d) {
        const n = siradakiler(d).length;
        d.siradaSayi.hidden = n === 0;
        d.siradaSayi.textContent = n ? `+${n}` : '';
        if (n) d.siradaSayi.setAttribute('aria-label', `Sırada ${n} parça daha var`);
    }
    /* Boşalan yuvaya sıradaki parça gelir. */
    function yuvayiDoldur(d, yuva) {
        const p = siradakiler(d)[0];
        if (!p || yuva < 0) return;
        p.yuva = yuva;
        p.kap.classList.remove('yb-sirada', 'yb-uc');
        tepsiyeKoy(d, p);
        p.kap.classList.add('yb-gelen');
        later(() => p.kap.classList.remove('yb-gelen'), 320);
        siradaYaz(d);
    }

    /* ───────────────────────────── girdi ───────────────────────────── */

    function sahneNoktasi(d, e) {
        const k = d.sahne.getBoundingClientRect();
        return { x: e.clientX - k.left, y: e.clientY - k.top };
    }
    function tepsidekiParca(d, x, y) {
        const { te, tg, iz } = d.geo;
        if (x < tg.x || y < tg.y || x >= tg.x + tg.w || y >= tg.y + tg.h) return null;
        // Kenar payına (kulağın uzandığı yer) basan parmak en yakın kenar yuvasını tutar.
        const sut = Math.min(iz.c - 1, Math.max(0, Math.floor((x - te.x) / iz.sw)));
        const sat = Math.max(0, Math.floor((y - te.y) / iz.sh));
        const yuva = sat * iz.c + sut;
        return d.parcalar.find((p) => !p.yerinde && p.yuva === yuva)
            || (y >= te.y + te.h ? d.parcalar.find((p) => !p.yerinde && p.yuva === yuva - iz.c) : null) || null;
    }
    function tahtaHucresi(d, x, y) {
        const g = d.geo;
        if (x < g.bx || y < g.by || x >= g.bx + g.bw || y >= g.by + g.bh) return null;
        return { sut: Math.floor((x - g.bx) / g.hw), sat: Math.floor((y - g.by) / g.hh) };
    }

    function bas(e) {
        const d = durum;
        if (!d || !d.geo || d.bitti || d.surukle || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const n = sahneNoktasi(d, e);
        const p = tepsidekiParca(d, n.x, n.y);
        if (p) {
            e.preventDefault();
            d.surukle = { p, pid: e.pointerId, x0: n.x, y0: n.y, tasindi: false, dokunma: e.pointerType === 'touch' };
            try { d.sahne.setPointerCapture(e.pointerId); } catch (_) { /* eski tarayıcı: yakalama olmadan da çalışır */ }
            return;
        }
        // Dokun-dokun yolu: önce parçaya, sonra tahtadaki yerine dokun
        const h = tahtaHucresi(d, n.x, n.y);
        if (h && d.secili) {
            e.preventDefault();
            const sec = d.secili;
            if (h.sat === sec.sat && h.sut === sec.sut) oturt(d, sec);
            else iska(d, sec);
        }
    }

    function tasi(e) {
        const d = durum;
        const s = d && d.surukle;
        if (!s || s.pid !== e.pointerId) return;
        const n = sahneNoktasi(d, e);
        if (!s.tasindi) {
            if (Math.hypot(n.x - s.x0, n.y - s.y0) < SURUKLEME_ESIGI) return;
            s.tasindi = true;
            secimiBirak(d);
            s.p.kap.classList.remove('yb-uc');
            s.p.kap.classList.add('yb-havada');
            AudioManager.play('pop');
        }
        e.preventDefault();
        // Parmak parçayı kapatmasın: dokunmatikte parça parmağın biraz üstünde taşınır
        const g = d.geo;
        const mx = Math.max(0, Math.min(g.W, n.x));
        const my = Math.max(0, Math.min(g.H, n.y - (s.dokunma ? g.hh * 0.55 : 0)));
        konumla(d, s.p, mx, my, 1.04);
    }

    function birak(e) {
        const d = durum;
        const s = d && d.surukle;
        if (!s || s.pid !== e.pointerId) return;
        surukleBitir(d, true);
    }
    function vazgec(e) {
        const d = durum;
        const s = d && d.surukle;
        if (!s || s.pid !== e.pointerId) return;
        surukleBitir(d, false);
    }

    function surukleBitir(d, birakildi) {
        const s = d.surukle;
        d.surukle = null;
        try { d.sahne.releasePointerCapture(s.pid); } catch (_) { /* yakalama yoktu */ }
        const p = s.p;
        p.kap.classList.remove('yb-havada');
        if (!s.tasindi) {                              // oynatmadan bıraktı: seç / seçimi kaldır
            if (birakildi) sec(d, d.secili === p ? null : p);
            return;
        }
        if (!birakildi) { tepsiyeDon(d, p); return; }
        const g = d.geo;
        const ev = evMerkezi(d, p);
        const h = tahtaHucresi(d, p.mx, p.my);
        const evde = (h && h.sat === p.sat && h.sut === p.sut) || Math.hypot(p.mx - ev.x, p.my - ev.y) < Math.min(g.hw, g.hh) * 0.6;
        if (evde) oturt(d, p);
        else if (h) iska(d, p);                        // tahtada ama yanlış yerde
        else tepsiyeDon(d, p);                         // tahtanın dışına bıraktı: vazgeçti, hata değil
    }

    function sec(d, p) {
        const eski = d.secili;
        d.secili = p;
        if (eski && eski !== p) { eski.kap.classList.remove('yb-secili'); tepsiyeKoy(d, eski); }
        if (p) { p.kap.classList.add('yb-secili'); tepsiyeKoy(d, p); AudioManager.play('tap'); }
        else if (eski) { eski.kap.classList.remove('yb-secili'); tepsiyeKoy(d, eski); }
    }
    function secimiBirak(d) {
        if (d.secili) sec(d, null);
    }

    function ucur(p) {                                 // sonraki konum değişikliği kısa bir geçişle olsun
        p.kap.classList.add('yb-uc');
        later(() => p.kap.classList.remove('yb-uc'), 320);
    }

    function tepsiyeDon(d, p) {
        ucur(p);
        tepsiyeKoy(d, p);
    }

    function iska(d, p) {
        d.iska++;
        AudioManager.play('whoosh');
        ucur(p);
        tepsiyeKoy(d, p);
        p.kap.classList.remove('yb-sallan');
        void p.kap.offsetWidth;                        // aynı animasyonu art arda yeniden başlat
        p.kap.classList.add('yb-sallan');
        later(() => p.kap.classList.remove('yb-sallan'), 420);
    }

    function oturt(d, p) {
        if (d.secili === p) { p.kap.classList.remove('yb-secili'); d.secili = null; }
        const bosalan = p.yuva;
        p.yerinde = true;
        p.yuva = -1;
        ucur(p);
        p.kap.classList.add('yb-yerinde');
        eveKoy(d, p);
        d.yerlesen++;
        d.sayacMetin.textContent = `${d.yerlesen} / ${d.n}`;
        d.sayac.style.setProperty('--oran', (d.yerlesen / d.n).toFixed(3));   // sayaç hapının dolgusu
        p.kap.classList.add('yb-oturdu');              // yerine oturan parça küçük bir "hop" yapar
        later(() => p.kap.classList.remove('yb-oturdu'), 320);
        callbacks.onCorrect();                         // sesi motor çalar
        const k = d.sahne.getBoundingClientRect();
        Particles.sparkle(k.left + p.mx, k.top + p.my, 6);
        yuvayiDoldur(d, bosalan);
        if (d.yerlesen >= d.n) bitir(d);
    }

    /* Resim bitti. Kutlama PENCERESİ açılmaz (çocuk "Sonraki Seviye"ye basıp resim seçmeye dönmek zorunda kalmasın):
       yıldız hemen kaydedilir, resim bütünleşir, adı + yıldızları + sıradaki resim görünür; BEKLE_MS sonra sıradaki resim
       kendiliğinden gelir. Yaş seviyesi DEĞİŞMEZ; yalnız o yaşın basamağı oynar (3 yıldız → üst basamak, 1 yıldız → ilk basamak). */
    function bitir(d) {
        d.bitti = true;
        hayalAyarla(false);
        // Yanlış yere bırakma sayısına göre yıldız: parça sayısının dörtte birine kadar hata 3 yıldızı bozmaz
        const yildiz = d.iska <= Math.ceil(d.n * 0.25) ? 3 : (d.iska <= d.n ? 2 : 1);
        // Yıldız HEMEN motora gider (seçili yaş seviyesine yazılır): çocuk kutlamayı beklemeden çıksa da kaybolmaz
        callbacks.onLevelRepeat(yildiz);
        if (yildiz === 3) basamak = 1;
        else if (yildiz === 1) basamak = 0;
        seviyeAyarla();
        d.sonraki = sonrakiResim(d.resim);
        d.onYukleme = new Image();                     // sıradaki resim beklerken insin: geçişte "yükleniyor" görünmesin
        d.onYukleme.src = d.sonraki.dosya;
        bitisPanosu(d, yildiz);
        later(() => { if (durum === d) d.sahne.classList.add('yb-bitti'); }, BITIS_MS);   // kesim çizgileri kaybolur, resim bütünleşir
        later(() => { if (durum === d) { AudioManager.play('complete'); Particles.celebrate(); } }, BITIS_MS + 350);
        later(() => sonrakineGec(d), BITIS_MS + bekleMs);
    }

    /* Tepsinin yerinde çıkan bitiş panosuna yıldızları ve "sıradaki resim" düğmesini ekler (ad + yapan zaten orada). */
    function bitisPanosu(d, yildiz) {
        const yildizlar = el('div', 'yb-yildizlar');
        yildizlar.setAttribute('role', 'img');
        yildizlar.setAttribute('aria-label', `3 üzerinden ${yildiz} yıldız`);
        for (let i = 0; i < 3; i++) {
            const y = ikon(YILDIZ_IKON, i < yildiz ? 'yb-yildiz' : 'yb-yildiz yb-yildiz-bos');
            y.style.setProperty('--i', String(i));
            yildizlar.appendChild(y);
        }
        // Düğme hem haber verir (sırada ne var, ne kadar kaldı: dolan şerit) hem beklemek istemeyene kestirme olur
        const dugme = el('button', 'yb-dugme yb-sonraki');
        dugme.type = 'button';
        dugme.dataset.id = d.sonraki.id;
        dugme.setAttribute('aria-label', `Sıradaki resim: ${d.sonraki.ad}`);
        dugme.style.setProperty('--bekle', `${bekleMs}ms`);
        dugme.appendChild(el('span', 'yb-sonraki-dolgu'));
        const kucuk = el('img', 'yb-sonraki-resim');
        kucuk.src = d.sonraki.kucuk;
        kucuk.alt = '';
        kucuk.draggable = false;
        dugme.appendChild(kucuk);
        dugme.appendChild(el('span', 'yb-sonraki-yazi', 'Sıradaki resim'));
        dugme.appendChild(ikon(`${IKON_KOK}ileri.svg`));
        // Düğme `click`e ek olarak pointerup'la da çalışır. Ölçüldü (dokunmatik Chromium benzetimi): parça SAVRULARAK bırakılırsa
        // (parmak hareket ederken kalkarsa) ardından gelen ilk dokunuş `click` üretmiyor, yalnız pointerdown/pointerup geliyor —
        // çocuk son parçayı öyle bırakıp düğmeye basınca düğme tepkisiz kalmasın. İkisi de gelirse ikincisi yok sayılır.
        const git = () => { if (d.geciyor) return; AudioManager.play('tap'); sonrakineGec(d); };
        let basili = false;
        dugme.addEventListener('pointerdown', (e) => { basili = e.isPrimary && (e.pointerType !== 'mouse' || e.button === 0); });
        dugme.addEventListener('pointerleave', () => { basili = false; });
        dugme.addEventListener('pointercancel', () => { basili = false; });
        dugme.addEventListener('pointerup', (e) => {
            if (!basili) return;
            basili = false;
            const k = dugme.getBoundingClientRect();     // parmak düğmenin dışına kayıp kalktıysa: vazgeçti
            if (e.clientX >= k.left && e.clientX <= k.right && e.clientY >= k.top && e.clientY <= k.bottom) git();
        });
        dugme.addEventListener('click', git);            // klavye (Enter / boşluk) ve yardımcı teknolojiler
        d.altyazi.appendChild(yildizlar);
        d.altyazi.appendChild(dugme);
    }

    /* Sıradaki resme geç: sahne kısa bir an solar, yeni yapboz kurulur. Süre dolunca ya da düğmeye basılınca çağrılır;
       çocuk bu arada resim seçmeye / oyunlara döndüyse (durum değişti) hiçbir şey yapmaz. */
    function sonrakineGec(d) {
        if (durum !== d || !d.bitti || d.geciyor) return;
        d.geciyor = true;
        d.kok.classList.add('yb-gidiyor');
        later(() => { if (durum === d) yapbozBaslat(d.sonraki); }, SOLMA_MS);
    }

    /* ───────────────────────────── temizlik ───────────────────────────── */

    function yapbozuBirak() {
        if (gozcu) { gozcu.disconnect(); gozcu = null; }
        clearTimeout(yenidenTimer); yenidenTimer = null;
        if (durum && durum.img) { durum.img.onload = null; durum.img.onerror = null; }
        durum = null;
    }
    function temizle() {
        timers.forEach(clearTimeout); timers = [];
        yapbozuBirak();
    }

    function destroy() {
        temizle();
        if (container) { container.textContent = ''; container.classList.remove('yb-kilitli', 'yb-acik'); }
    }

    /* Test kancası (yalnız geliştirme/otomatik test): durum özeti ve parça/hedef konumları, ekran koordinatında. */
    function __durum() {
        const d = durum;
        if (!d || !d.geo) return null;
        const k = d.sahne.getBoundingClientRect();
        return {
            resim: d.resim.id, sut: d.sut, sat: d.sat, n: d.n, yerlesen: d.yerlesen, iska: d.iska, bitti: d.bitti,
            // seviye: seçili yaş (1..4) · basamak / sonrakiParca: SIRADAKİ yapbozun basamağı ve parça sayısı (bitişte değişebilir)
            seviye: seviyeNo, basamak, sonrakiParca: parcaSayisi(), sonraki: d.sonraki ? d.sonraki.id : null, bekle: bekleMs,
            yan: d.geo.yan, olcek: d.geo.iz.s, hucre: [d.geo.hw, d.geo.hh], kapasite: d.geo.kapasite, sirada: siradakiler(d).length,
            tahta: { x: k.left + d.geo.bx, y: k.top + d.geo.by, w: d.geo.bw, h: d.geo.bh },
            tepsi: { x: k.left + d.geo.te.x, y: k.top + d.geo.te.y, w: d.geo.te.w, h: d.geo.te.h },               // yuvaların alanı
            tepsiKutu: { x: k.left + d.geo.tg.x, y: k.top + d.geo.tg.y, w: d.geo.tg.w, h: d.geo.tg.h },           // görünen kesikli çerçeve
            parcalar: d.parcalar.map((p) => {
                const ev = evMerkezi(d, p);
                return { sat: p.sat, sut: p.sut, yerinde: p.yerinde, sirada: !p.yerinde && p.yuva < 0, x: k.left + p.mx, y: k.top + p.my, evX: k.left + ev.x, evY: k.top + ev.y };
            }),
        };
    }

    /* Test kancası: biten resmin ekranda kalma süresi (ms). Değer verilmezse varsayılana (BEKLE_MS) döner. */
    function __bekle(ms) { bekleMs = ms > 0 ? ms : BEKLE_MS; }

    /* Test kancası: seçili yaşın basamağını (0 | 1) doğrudan kurar — üst basamak (ör. 30 parça) önce bir resim çözmeden denenebilsin.
       Resim seçme ekranı açıksa etiketi tazelemek için yeniden çizilir; açık yapboz etkilenmez (sıradaki resim yeni basamakla gelir). */
    function __basamak(b) {
        basamak = b ? 1 : 0;
        seviyeAyarla();
        if (container && !durum && container.querySelector('.yb-galeri')) galeriCiz();
    }

    return { id, levels, init, destroy, __durum, __bekle, __basamak };
})();
