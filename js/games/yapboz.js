/* ============================================
   OYUN: Yapboz
   Gerçek resimler (fotoğraf + tablo) tarayıcıda yapboz parçalarına kesilir; parçalar tepsiden
   sürüklenip tahtadaki yerine bırakılır. Resim listesi js/games/yapboz-resimler.js'ten gelir
   (ÜRETİLEN dosya; kaynak data/yapboz.json, lisanslar GORSEL-KAYNAKLARI.md).
   Görsel kuralı: resim hazır kaynaktan gelir, burada çizilmez — kod yalnız KESİM çizgilerini hesaplar.
   Seviye = YAŞ: resim seçme ekranındaki yaş çipi (sitenin yaş raflarıyla aynı dört grup) parça sayısını belirler; parça sayısı
   o yaşın aralığında kalır, resimden resme sınırsız ARTMAZ.
   Akış KESİNTİSİZ: resim bitince kutlama penceresi AÇILMAZ; yıldız kaydedilir, kısa bir kutlamadan sonra sıradaki resim
   aynı yaş seviyesinde kendiliğinden gelir. Çocuk istediği an "Resimler" ile resim seçmeye, araç çubuğundaki ev ile oyunlara döner:
   YARIM KALAN YAPBOZ SAKLANIR (sormadan) ve aynı resim aynı yaşla açılınca kaldığı yerden sürer.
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
    // Progress ayarları (ilerleme kaydının içinde: misafirde silinir, hesapta buluta gider). Değerler kısa METİN: bulut boş liste saklamaz.
    const AYAR = 'yapbozYas';       // çocuğun en son seçtiği yaş seviyesi (1..levels.length)
    const BITEN = 'yapbozBiten';    // { <resim id>: '0300' } → her yaş seviyesinde o resmin en iyi yıldızı (0 = bitmedi)
    const YARIM = 'yapbozYarim';    // { '<resim id>_<yaş seviyesi>': '<basamak>.<hata>.<yerleşen parça no,…>' }

    const KULAK = 0.1;          // kulak boyu katsayısı: çıkıntı ≈ 3 × KULAK × hücre
    const OYNAMA = 0.035;       // kesim çizgisindeki rastgele oynama (her kenar biraz farklı)
    const PAY = 0.36;           // parça tuvalinde kulak için kenar payı (hücrenin oranı; 3×KULAK + OYNAMA'dan büyük)
    const SURUKLEME_ESIGI = 8;  // px: bundan az oynayan dokunuş "seçme" sayılır (sürüklemeyi beceremeyen için dokun-dokun yolu)
    const PARMAK_PAYI = 44;     // px: dokunmatikte parça parmağın en çok bu kadar üstünde taşınır (görünsün ama parmaktan kopmasın)
    const TAHTA_EN_COK = 900;   // px: çok geniş ekranda tahta bundan büyümez
    const YUVA = 1.3;           // tepsi yuvası / hücre: parçalar arasında kulak payı kadar boşluk
    const TEPSI_HEDEF = 48;     // px: tepsideki parçanın kısa kenarı bundan küçük kalacaksa hepsi birden dizilmez, fazlası sırada bekler
    const ETIKET_SARKMA = 14;   // px: "+N" etiketinin tepsinin altından sarkan kısmı (css .yb-sirada-sayi bottom + gölge)
    const CERCEVE = 8;          // px: tahtanın renkli çerçevesi (css .yb-tahta gölgesi) için sahne kenarında bırakılan pay
    const BITIS_MS = 350;       // son parça oturduktan bu kadar sonra resim bütünleşir, adı / yıldızı / sıradaki resim görünür
    const BEKLE_MS = 4000;      // biten resim bu kadar ekranda kalır, sonra sıradaki resim kendiliğinden gelir (düğmeye basan beklemez)
    const SOLMA_MS = 170;       // resimden resme geçişte sahnenin solma süresi (css .yb-gidiyor)
    const KUCUK_MS = 300;       // küçük resim indikten sonra büyüğü bu kadar beklenir; gelmezse oyun küçükle başlar, büyüğü sonra yerine geçer
    const TEKRAR_MS = [3000, 8000, 20000];   // inmeyen resim bu aralıklarla yeniden istenir (sonra yalnız ağ dönünce ya da düğmeyle)
    // Bitiş panosu tepsinin yerine sığmalı (css sınıfları): alçaldıkça süs ikonu çıkar → ölçüler küçülür → yapan satırı çıkar
    const ALTYAZI_KISA = 236;   // px: bundan alçaksa süs ikonu gizlenir
    const ALTYAZI_SIKI = 176;   // px: bundan alçaksa ad, yıldız ve düğme küçülür (düğme 44 px'in altına inmez)
    const ALTYAZI_MINIK = 132;  // px: bundan alçaksa "yapan" satırı da gizlenir
    const ALTYAZI_DAR = 250;    // px: pano bundan darsa "Sıradaki resim" düğmesinde yazı gizlenir (resim + ok kalır)
    // Arayüz ikonları hazır setten (Plush, MIT — data/icons.json "dosyalar", npm run icons): grup-<id>, hepsi, geri, ileri, goz, kutlama
    const IKON_KOK = 'assets/images/oyun/yapboz/';
    const PARCA_IKON = 'assets/images/categories/puzzles.svg';
    const YILDIZ_IKON = 'assets/images/ui/yildiz.svg';
    const GERI_IKON = `${IKON_KOK}geri.svg`;
    const GOZ_IKON = `${IKON_KOK}goz.svg`;
    const ILERI_IKON = `${IKON_KOK}ileri.svg`;
    const TEKRAR_IKON = 'assets/images/oyun/ortak/tekrar.webp';
    const hazirIkon = new Map();   // yol → inmiş <img>: düğme ikonları menü açılınca iner, ağ kopsa da düğmede görünür (dugmeIkonu)

    let container, callbacks, seviye;   // seviye: açılacak yapbozun { uzun, kisa, hayal } değerleri (seviyeAyarla)
    let seviyeNo = 1;           // 1..levels.length: seçili YAŞ seviyesi; motorun seviyesiyle aynı tutulur (onLevelPick)
    let basamak = 0;            // 0 | 1: seçili yaşın hangi parça sayısı (oturum boyunca; oyun açılınca ve yaş değişince 0)
    let bekleMs = BEKLE_MS;     // test kancası __bekle ile değişir (ölçüm için uzatılır, hız için kısaltılır)
    let timers = [];
    let durum = null;           // açık yapbozun durumu (galeride null)
    let seciliGrup = 'hepsi';   // resim seçme ekranındaki grup çipi (yapbozdan dönünce aynı grup açık kalır)
    let gozcu = null;           // ResizeObserver
    let yenidenTimer = null;
    let klavyede = false;       // son girdi klavyeden mi: imleç yalnız klavyeyle oynayana görünür (sahneye odak betikle verilince `:focus-visible` klavyesiz de doğru çıkabiliyor)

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
        i.alt = '';                                // süs: adı yanındaki metin söylüyor
        i.draggable = false;
        i.decoding = 'async';
        resimTak(i, yol);
        return i;
    }

    /* Okuyamayan çocuk düğmeyi ikonundan anlar: ikon tam ağ kopunca gerekir ("Bir daha dene"). Bu yüzden inmiş öğenin KENDİSİ saklanıp
       düğmeye takılır, dosya yeniden istenmez. Aynı ikon ekranda bir kez bulunur (öğe eski yerinden taşınır). */
    function dugmeIkonu(yol, sinif) {
        let i = hazirIkon.get(yol);
        if (!i || i.style.visibility) { i = ikon(yol); hazirIkon.set(yol, i); }   // ilk istek ya da geçen sefer inmemişti: yeni öğeyle iste
        i.className = sinif || 'yb-ikon';
        return i;
    }

    /* İnmeyen resmin yerinde tarayıcının kırık resim simgesi görünmesin; ağ dönünce yeniden istenir. */
    function resimTak(img, yol) {
        img.addEventListener('load', () => { img.style.visibility = ''; });
        img.addEventListener('error', () => {
            img.style.visibility = 'hidden';
            window.addEventListener('online', () => {
                if (!img.isConnected && hazirIkon.get(yol) !== img) return;
                img.removeAttribute('src');        // WebKit aynı adres yeniden yazılınca istek atmaz, eski hatayı yineler
                img.src = yol;
            }, { once: true });
        });
        img.src = yol;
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

    /* ───────────────────────────── kayıt ───────────────────────────── */

    function kayitOku(anahtar) {
        try { const v = Progress.getSettings()[anahtar]; return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; }
    }
    function kayitYaz(anahtar, alan, deger) {           // deger null: kaydı sil
        const v = { ...kayitOku(anahtar) };
        if (deger === null) { if (!(alan in v)) return; delete v[alan]; } else v[alan] = deger;
        try { Progress.saveSetting(anahtar, v); } catch (_) { /* kayıt isteğe bağlı: oyun yine oynanır */ }
    }

    /* Resmin bu yaştaki en iyi yıldızı (0 = henüz bitmedi). */
    function resimYildizi(rid, no) {
        const s = Number(String(kayitOku(BITEN)[rid] || '').charAt(no - 1));
        return s >= 1 && s <= 3 ? s : 0;
    }
    function yildizYaz(rid, no, yildiz) {
        if (yildiz <= resimYildizi(rid, no)) return;
        kayitYaz(BITEN, rid, levels.map((_, i) => (i === no - 1 ? yildiz : resimYildizi(rid, i + 1))).join(''));
    }

    /* Yarım yapboz ↔ metin. Kesim tohumlu olduğu için parça numarası (satır × sütun sayısı + sütun) yeter.
       Bozuk ya da o yaşa uymayan kayıt yok sayılır (null): yapboz baştan başlar. */
    const yarimMetni = (b, hata, parcalar) => `${b}.${hata}.${parcalar.join(',')}`;
    function yarimCoz(metin, no) {
        const m = /^([01])\.(\d{1,4})\.(\d{1,2}(?:,\d{1,2})*)$/.exec(metin);
        if (!m) return null;
        const [uzun, kisa] = levels[no - 1].basamak[m[1]];
        const parcalar = m[3].split(',').map(Number);
        const n = uzun * kisa;
        if (parcalar.length >= n || new Set(parcalar).size !== parcalar.length || parcalar.some((p) => p >= n)) return null;
        return { basamak: Number(m[1]), hata: Number(m[2]), parcalar, n };
    }
    const yarimOku = (rid, no) => yarimCoz(kayitOku(YARIM)[`${rid}_${no}`], no);
    function yarimKaydet(d) {
        const yerinde = [];
        d.parcalar.forEach((p, i) => { if (p.yerinde) yerinde.push(i); });
        kayitYaz(YARIM, `${d.resim.id}_${seviyeNo}`, !d.bitti && yerinde.length ? yarimMetni(d.basamak, d.iska, yerinde) : null);
    }

    /* Üst çubuk oyunla aynı şeyi söylesin. Ortak motor (js/engine.js) seçili yaştan küçük bütün yaşları "bitti" yeşili yapar ve
       resim biter bitmez yıldızları boşaltır: Yapboz'da yaşlar sıra değil seçimdir, yıldızlar da biten resim ekrandayken dolu kalır. */
    function ustCubuk(yildiz) {
        document.querySelectorAll('#toolbar-level .level-dot').forEach((n, i) => {
            n.classList.toggle('done', i + 1 !== seviyeNo && Progress.getLevelStars(id, i + 1) > 0);
        });
        document.querySelectorAll('#toolbar-stars .toolbar-star').forEach((y, i) => y.classList.toggle('earned', i < yildiz));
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
        klavyede = false;
        document.addEventListener('keydown', girdiTuru, true);
        document.addEventListener('pointerdown', girdiTuru, true);
        document.addEventListener('keydown', galeriTus);
        [GERI_IKON, GOZ_IKON, ILERI_IKON, TEKRAR_IKON].forEach((yol) => dugmeIkonu(yol));   // küçük resimlerden önce insin
        galeriCiz();
    }

    /* ───────────────────────────── resim seçme ───────────────────────────── */

    /* donus: az önce bırakılan resmin kimliği (varsa) → liste o karttan açılır: çocuk kaldığı yeri ve kartındaki işareti görür. */
    function galeriCiz(donus) {
        yapbozuBirak();
        container.textContent = '';
        container.classList.remove('yb-kilitli');
        ustCubuk(0);
        const kok = el('div', 'yb-galeri');
        kok.addEventListener('contextmenu', menuyuEngelle);
        ikinciParmak(kok);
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
        const kartlar = [];                        // { r, kart, cerceve }: işaretleri seçili yaşa göre yazılır
        const sayilar = [];                        // { resimler, sayi }: grup başlığındaki "5 / 18"
        const isaretle = () => {
            for (const k of kartlar) kartIsaretle(k);
            for (const g of sayilar) {
                const biten = g.resimler.filter((r) => resimYildizi(r.id, seviyeNo)).length;
                g.metin.textContent = `${biten} / ${g.resimler.length}`;
                g.kutu.setAttribute('aria-label', `${g.resimler.length} resimden ${biten} tanesi bitti`);
            }
        };
        const kilit = kilitliSeviye();             // yaş sayfası: yaş seçilmez, çip satırı yok (alt yazı kalır)
        if (!kilit) levels.forEach((s, i) => {
            const cip = el('button', 'yb-yas');
            cip.type = 'button';
            cip.dataset.seviye = String(i + 1);
            cip.setAttribute('aria-label', `${s.yas} yaş, ${s.ad}`);
            cip.appendChild(el('span', 'yb-yas-sayi', s.yas));
            cip.appendChild(el('span', 'yb-yas-ek', 'yaş'));
            cip.addEventListener('click', () => { AudioManager.play('tap'); seviyeSec(i + 1); yasYaz(); isaretle(); });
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
            grupAd.appendChild(el('span', 'yb-grup-metin', g.ad));
            bolum.appendChild(grupAd);
            const kutu = el('span', 'yb-grup-sayi');
            kutu.setAttribute('role', 'img');
            const metin = el('span');
            kutu.appendChild(metin);
            kutu.appendChild(ikon(YILDIZ_IKON, 'yb-isaret-ikon'));
            grupAd.appendChild(kutu);
            sayilar.push({ resimler, kutu, metin });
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
                img.alt = '';                      // ad hemen altında yazıyor; aynı şeyi iki kez okutma
                img.loading = 'lazy';
                img.decoding = 'async';
                img.draggable = false;
                img.width = 400;
                img.height = Math.round(400 * r.boy / r.en);
                resimTak(img, r.kucuk);            // loading="lazy" yazıldıktan SONRA: yoksa hepsi birden iner
                cerceve.appendChild(img);
                yuz.appendChild(cerceve);
                yuz.appendChild(el('span', 'yb-kart-ad', r.ad));
                kart.appendChild(yuz);
                kartlar.push({ r, kart, cerceve });
                kart.addEventListener('click', () => { AudioManager.play('tap'); yapbozBaslat(r); });
                liste.appendChild(kart);
            }
            bolum.appendChild(liste);
            kok.appendChild(bolum);
        }
        isaretle();
        grupSec(seciliGrup);
        container.appendChild(kok);
        container.scrollTop = 0;
        const son = donus && kartlar.find((k) => k.r.id === donus);
        if (son) {
            const k = son.kart.getBoundingClientRect(); const c = container.getBoundingClientRect();
            container.scrollTop = Math.max(0, k.top - c.top - (c.height - k.height) / 2);
            son.kart.focus({ preventScroll: true });      // klavyeyle oynayan listenin başına dönmesin (halka yalnız klavyede görünür)
        }
    }

    /* Kartın işaretleri (seçili yaşa göre): bitmiş resimde yıldızlar, yarım kalanda dolan hap ("12 / 30"). */
    function kartIsaretle({ r, kart, cerceve }) {
        for (const e of cerceve.querySelectorAll('.yb-isaret')) e.remove();
        const yildiz = resimYildizi(r.id, seviyeNo);
        const yarim = yarimOku(r.id, seviyeNo);
        let ad = r.ad;
        if (yildiz) {
            const y = el('span', 'yb-isaret yb-kart-bitti');
            for (let i = 0; i < 3; i++) y.appendChild(ikon(YILDIZ_IKON, i < yildiz ? 'yb-isaret-ikon' : 'yb-isaret-ikon yb-yildiz-bos'));
            cerceve.appendChild(y);
            ad += `, bitti, 3 üzerinden ${yildiz} yıldız`;
        }
        if (yarim) {
            const y = el('span', 'yb-isaret yb-kart-yarim');
            y.style.setProperty('--oran', (yarim.parcalar.length / yarim.n).toFixed(3));
            y.appendChild(ikon(PARCA_IKON, 'yb-isaret-ikon'));
            y.appendChild(el('span', '', `${yarim.parcalar.length} / ${yarim.n}`));
            cerceve.appendChild(y);
            ad += `, yarım, ${yarim.n} parçadan ${yarim.parcalar.length} tanesi yerinde`;
        }
        kart.setAttribute('aria-label', ad);
    }

    /* Sağ tık ve uzun basma tarayıcının menüsünü açmasın (resmi kaydet, yeni sekme…). */
    function menuyuEngelle(e) { e.preventDefault(); }

    function girdiTuru(e) { klavyede = e.type === 'keydown'; }

    /* Galeride klavye: oyun açılınca odak sayfadadır → Enter sıradaki resmi açar (önce yarım kalan, sonra yapılmamış ilk resim),
       ok tuşu o karta iner; kartlar arasında oklarla gezilir. Tab ile çiplere ve kartlara ulaşmak da sürer. */
    function galeriTus(e) {
        if (durum || !container || e.ctrlKey || e.altKey || e.metaKey) return;
        const kartlar = [...container.querySelectorAll('.yb-grup:not([hidden]) .yb-kart')];
        const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        const odak = document.activeElement;
        const bosta = !odak || odak === document.body;
        if (!kartlar.length || !(yon ? bosta || kartlar.includes(odak) : bosta && e.key === 'Enter' && !e.repeat)) return;
        e.preventDefault();
        if (bosta) {
            const sirada = kartlar.find((k) => yarimOku(k.dataset.id, seviyeNo)) || kartlar.find((k) => !resimYildizi(k.dataset.id, seviyeNo)) || kartlar[0];
            if (yon) sirada.focus(); else sirada.click();
            return;
        }
        if (yon[0]) { const k = kartlar[kartlar.indexOf(odak) + yon[0]]; if (k) k.focus(); return; }
        const orta = (k) => { const b = k.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
        const [x, y] = orta(odak);
        const uzak = (k) => { const [a, b] = orta(k); const boy = (b - y) * yon[1]; return boy > 20 ? boy * 2 + Math.abs(a - x) : Infinity; };
        const k = kartlar.reduce((iyi, a) => (uzak(a) < uzak(iyi) ? a : iyi));
        if (uzak(k) < Infinity) k.focus();
    }

    /* Tarayıcı `click`i yalnız ekrandaki İLK parmağa üretir: tableti tutan başparmak dururken öteki parmağın düğmeye, karta, çipe
       dokunuşu boşa gitmesin diye onu biz tıklamaya çeviririz. */
    function ikinciParmak(kok) {
        const basan = new Map();                       // pointerId → { dugme, x, y }
        kok.addEventListener('pointerdown', (e) => {
            const dugme = !e.isPrimary && e.pointerType === 'touch' && e.target.closest('button');
            if (dugme) basan.set(e.pointerId, { dugme, x: e.clientX, y: e.clientY });
        });
        kok.addEventListener('pointercancel', (e) => basan.delete(e.pointerId));
        kok.addEventListener('pointerup', (e) => {
            const b = basan.get(e.pointerId);
            basan.delete(e.pointerId);
            if (!b || Math.hypot(e.clientX - b.x, e.clientY - b.y) > SURUKLEME_ESIGI * 2) return;     // kaydırdı: vazgeçti
            tiklamaYut();
            b.dugme.click();
        });
    }
    /* Dokunuş işlendi: tarayıcı arkasından bir de gerçek `click` yollarsa (400 ms içinde) yutulur, ekran değiştiği için parmağın altına
       gelen karta gitmesin. */
    function tiklamaYut() {
        const yut = (c) => { if (c.isTrusted) { c.preventDefault(); c.stopPropagation(); } };
        document.addEventListener('click', yut, true);
        setTimeout(() => document.removeEventListener('click', yut, true), 400);
    }

    /* Düğme `click`e ek olarak parmak kalkınca da çalışır. Ölçüldü (dokunmatik Chromium benzetimi): parça SAVRULARAK bırakılırsa
       (parmak hareket ederken kalkarsa) ardından gelen ilk dokunuş `click` üretmiyor, yalnız pointerdown/pointerup geliyor — düğme
       tepkisiz kalmasın. `click` pointerup'ın hemen ardından gelir, önce o beklenir; daha da geç gelirse yutulur (tiklamaYut). */
    function dugmeBagla(dugme, is) {
        let basili = false; let bekleyen = null;
        const vazgecti = () => { basili = false; };
        dugme.addEventListener('pointerdown', (e) => { basili = e.isPrimary && e.pointerType !== 'mouse'; });
        dugme.addEventListener('pointerleave', vazgecti);
        dugme.addEventListener('pointercancel', vazgecti);
        dugme.addEventListener('pointerup', (e) => {
            if (!basili) return;
            basili = false;
            const k = dugme.getBoundingClientRect();     // parmak düğmenin dışına kayıp kalktıysa: vazgeçti
            if (e.clientX < k.left || e.clientX > k.right || e.clientY < k.top || e.clientY > k.bottom) return;
            clearTimeout(bekleyen);
            bekleyen = later(() => {
                bekleyen = null;
                if (!dugme.isConnected) return;
                tiklamaYut();
                is();
            }, 80);
        });
        dugme.addEventListener('click', () => { clearTimeout(bekleyen); bekleyen = null; is(); });   // klavye ve yardımcı teknolojiler de
    }

    /* Çocuk yaş çipine bastı: parça sayısı o yaşın ilk basamağına döner, motor o seviyeye geçer (yıldız oraya yazılır),
       seçim kaydedilir — bir dahaki açılışta aynı yaş gelir. */
    function seviyeSec(no) {
        if (no === seviyeNo) return;
        seviyeNo = no;
        basamak = 0;
        callbacks.onLevelPick(no);
        ustCubuk(0);
        seviyeAyarla();
        try { Progress.saveSetting(AYAR, no); } catch (_) { /* kayıt isteğe bağlı: seçim bu oturumda yaşar */ }
    }

    /* Resim seçme ekranındaki sıra: gruplar sırayla, her grubun resimleri kayıttaki sırayla. */
    function resimSirasi() {
        const v = veri();
        return v.gruplar.flatMap((g) => v.resimler.filter((r) => r.grup === g.id));
    }
    /* Biten resimden sonra gelecek resim: ekrandaki sıranın bu yaşta HENÜZ BİTMEMİŞ bir sonraki kartı (hepsi bittiyse bir sonraki
       kart). Bir grup çipi seçiliyse o grubun içinde kalır; sonuncudan sonra başa döner. */
    function sonrakiResim(resim) {
        const hepsi = resimSirasi();
        const grup = seciliGrup === 'hepsi' ? hepsi : hepsi.filter((r) => r.grup === seciliGrup);
        const liste = grup.some((r) => r.id === resim.id) ? grup : hepsi;
        const i = liste.findIndex((r) => r.id === resim.id);
        const sira = [...liste.slice(i + 1), ...liste.slice(0, i)];
        return sira.find((r) => !resimYildizi(r.id, seviyeNo)) || sira[0] || resim;
    }

    /* ───────────────────────────── yapboz ───────────────────────────── */

    function yapbozBaslat(resim) {
        yapbozuBirak();
        const yarim = yarimOku(resim.id, seviyeNo);              // kaldığı yer: parça sayısı da o günkü (basamak)
        if (yarim) { basamak = yarim.basamak; seviyeAyarla(); }
        ustCubuk(0);
        // Yavaş ağda galerinin inmekte olan küçük resimleri bu resmin yolunu tıkamasın
        for (const i of container.querySelectorAll('.yb-kart-resim')) if (!i.complete && i.getAttribute('src') !== resim.kucuk) i.removeAttribute('src');
        const odakBizde = !document.activeElement || document.activeElement === document.body || container.contains(document.activeElement);
        container.textContent = '';
        container.classList.add('yb-kilitli');     // yapbozda sayfa kaymaz: parçanın saydam kenar payı kaydırma çubuğu çıkarmasın
        const { sut, sat } = izgara(resim);
        const n = sut * sat;

        const kok = el('div', 'yb-oyun');
        kok.addEventListener('contextmenu', menuyuEngelle);
        ikinciParmak(kok);
        kok.dataset.grup = resim.grup;             // grubun rengi: tahta çerçevesi ve tepsi (css)
        const ust = el('div', 'yb-ust');
        const geriDugme = el('button', 'yb-dugme yb-geri');
        geriDugme.type = 'button';
        geriDugme.appendChild(dugmeIkonu(GERI_IKON));
        geriDugme.appendChild(el('span', '', 'Resimler'));
        geriDugme.setAttribute('aria-label', 'Resimlere dön');   // en dar telefonda yazı gizlenir (css), ad kalır
        dugmeBagla(geriDugme, () => { AudioManager.play('tap'); galeriCiz(resim.id); });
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
        resimTak(ornekImg, resim.kucuk);
        ornekImg.alt = '';
        ornekImg.draggable = false;
        ornek.appendChild(ornekImg);
        ornek.appendChild(dugmeIkonu(GOZ_IKON, 'yb-ornek-goz'));
        ust.appendChild(geriDugme); ust.appendChild(sayac); ust.appendChild(ornek);

        const sahne = el('div', 'yb-sahne');
        sahne.setAttribute('role', 'application');               // ok tuşları ekran okuyucuya değil oyuna gelsin
        sahne.setAttribute('aria-label', `${resim.ad} yapbozu: parçaları sürükleyip tahtadaki yerine bırak. Klavyede ok tuşlarıyla gez, Enter ile parçayı al ve yerine koy`);
        sahne.tabIndex = 0;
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
        const yukleniyor = el('div', 'yb-yukleniyor');
        const imlecEl = el('div', 'yb-imlec');              // klavyeyle gezilen yer (tepside parça, tahtada boş göz)
        imlecEl.hidden = true;
        const canli = el('div', 'sr-only');
        canli.setAttribute('aria-live', 'polite');
        const altyazi = el('div', 'yb-altyazi');
        altyazi.appendChild(ikon(`${IKON_KOK}kutlama.svg`, 'yb-altyazi-ikon'));
        altyazi.appendChild(el('strong', 'yb-altyazi-ad', resim.ad));
        altyazi.appendChild(el('span', 'yb-altyazi-kim', resim.altyazi));
        sahne.appendChild(tahta); sahne.appendChild(tepsi); sahne.appendChild(yukleniyor); sahne.appendChild(altyazi);
        sahne.appendChild(imlecEl); sahne.appendChild(canli);
        kok.appendChild(ust); kok.appendChild(sahne);
        container.appendChild(kok);
        container.scrollTop = 0;

        const d = {
            resim, sut, sat, n, basamak, kok, sahne, tahta, cizgi, tahtaResim, tepsi, siradaSayi, sayac, sayacMetin, ornek, ornekImg, altyazi, yukleniyor,
            img: null, kenar: kenarlariUret(resim, sut, sat), parcalar: [], geo: null,
            yerlesen: 0, iska: yarim ? yarim.hata : 0, secili: null, bitti: false, hazir: false,
            tutan: new Map(),                                // pointerId → sürüklenen / basılan parça: her parmak ayrı izlenir
            imlec: { acik: false, tahtada: false, yuva: 0, sat: Math.floor((sat - 1) / 2), sut: Math.floor((sut - 1) / 2), el: imlecEl, canli },
            yukleme: { buyuk: false, inen: 0, deneme: 0, timer: null, agGeldi: null },
            sonraki: null, onYukleme: null, geciyor: false,
        };
        durum = d;
        hayalAyarla(seviye.hayal);
        dugmeBagla(ornek, () => { if (!d.bitti) { AudioManager.play('tap'); hayalAyarla(!sahne.classList.contains('yb-hayal-acik')); } });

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
        if (yarim) for (const i of yarim.parcalar) { d.parcalar[i].yerinde = true; d.parcalar[i].kap.classList.add('yb-yerinde'); d.yerlesen++; }
        sayacYaz(d);

        sahne.addEventListener('pointerdown', bas);
        sahne.addEventListener('pointermove', tasi);
        sahne.addEventListener('pointerup', birak);
        sahne.addEventListener('pointercancel', vazgec);
        sahne.addEventListener('lostpointercapture', vazgec);    // parmağın kalktığı haber gelmediyse parça havada asılı kalmasın
        kok.addEventListener('keydown', tus);
        sahne.addEventListener('focus', () => { if (klavyede) imlecAyarla(d, true); });
        sahne.addEventListener('blur', () => imlecAyarla(d, false));
        if (odakBizde) sahne.focus({ preventScroll: true });

        d.yukleme.agGeldi = () => { d.yukleme.deneme = 0; if (!d.hazir) yukleniyorYaz(d); if (!d.yukleme.inen) resmiYukle(d); };
        window.addEventListener('online', d.yukleme.agGeldi);
        yukleniyorYaz(d);
        resmiYukle(d);
    }

    /* Resmi indir: önce küçüğü (400 px, çoğu zaman galeriden hazır), sonra büyüğü. Yavaş ağda oyun küçükle başlar, büyüğü inince parçalar
       yeniden çizilir; büyüğü hiç inmezse küçükle oynanır. İkisi de inmezse "Bir daha dene" düğmesi çıkar; ağ dönünce kendiliğinden de denenir. */
    function resmiYukle(d) {
        const y = d.yukleme;
        clearTimeout(y.timer);
        const indir = (yol, oldu, sonra) => {
            const img = new Image();
            img.decoding = 'async';
            const bitti = (tamam) => {
                if (durum !== d) return;                       // çocuk bu arada başka resme / hub'a gitti
                y.inen--;
                if (tamam) oldu(img);
                if (sonra) sonra();
                if (!y.inen && !y.buyuk) tekrarKur(d);
            };
            img.onload = () => bitti(true);
            img.onerror = () => bitti(false);
            y.inen++;
            img.src = yol;
        };
        const buyuk = () => indir(d.resim.dosya, (img) => { y.buyuk = true; resimKoy(d, img); });
        if (d.hazir) buyuk();
        else indir(d.resim.kucuk, (img) => later(() => { if (durum === d && !d.hazir) resimKoy(d, img); }, KUCUK_MS), buyuk);
    }
    function tekrarKur(d) {                                    // iki istek de bitti, büyüğü yok
        const y = d.yukleme;
        const bekle = TEKRAR_MS[y.deneme++];
        if (bekle) y.timer = later(() => { if (durum === d && !y.inen) resmiYukle(d); }, bekle);
        later(() => { if (durum === d && !d.hazir && !y.inen) yuklenemediYaz(d); }, KUCUK_MS + 20);   // kendiliğinden denerken düğme yerinde durur
    }
    function yukleniyorYaz(d) {
        d.yukleniyor.textContent = '';
        d.yukleniyor.appendChild(ikon(PARCA_IKON, 'yb-baslik-ikon'));
        d.yukleniyor.appendChild(el('span', '', 'Resim geliyor…'));
    }
    function yuklenemediYaz(d) {
        if (d.yukleniyor.querySelector('.yb-tekrar')) return;
        d.yukleniyor.textContent = '';
        d.yukleniyor.appendChild(el('span', '', 'Resim gelmedi. İnternet kopmuş olabilir.'));
        const dugme = el('button', 'yb-dugme yb-tekrar');      // okuyamayan çocuk ikonundan anlar
        dugme.type = 'button';
        dugme.appendChild(dugmeIkonu(TEKRAR_IKON));
        dugme.appendChild(el('span', '', 'Bir daha dene'));
        dugmeBagla(dugme, () => { AudioManager.play('tap'); d.yukleme.agGeldi(); });
        d.yukleniyor.appendChild(dugme);
    }
    /* İnen resmi oyuna koy: ilkinde sahne açılır, sonrakinde (büyüğü gelince) parçalar yerleri bozulmadan yeniden çizilir. */
    function resimKoy(d, img) {
        d.img = img;
        d.tahtaResim.src = img.src;
        if (d.ornekImg.style.visibility) d.ornekImg.src = img.src;          // örneğin kendi isteği düşmüştü
        if (d.hazir) { if (d.geo) for (const p of d.parcalar) parcaCiz(d, p); return; }
        d.hazir = true;
        d.yukleniyor.remove();
        d.sahne.classList.add('yb-hazir');
        yerlestir();
        if (window.ResizeObserver) {
            gozcu = new ResizeObserver(() => {
                clearTimeout(yenidenTimer);
                yenidenTimer = setTimeout(() => { if (durum === d) yerlestir(); }, 120);
            });
            gozcu.observe(d.sahne);
        }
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

    /* "+N" etiketi tepsinin alt kenarından sarkar; altında o kadar yer yoksa (alçak telefon, tam ekran) tepsi eksiği kadar kısalır. */
    function etiketPayi(d) {
        const yer = container.getBoundingClientRect().bottom - d.sahne.getBoundingClientRect().bottom;
        return Math.max(0, Math.ceil(ETIKET_SARKMA - yer));
    }

    /* Sahneyi ölç: tahta ve tepsi nereye, parçalar ne büyüklükte. Geniş ekranda tepsi yanda, dik ekranda altta.
       altPay: tepsinin altında boş bırakılacak yükseklik. */
    function olc(d, altPay = 0) {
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
            te = { x: W - tw, y: 0, w: tw, h: H - altPay };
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
            te = { x: 0, y: ust, w: W, h: H - ust - altPay };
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
        let g = olc(d);
        if (g && g.kapasite < d.n) g = olc(d, etiketPayi(d));
        if (!g) return;
        if (d.geo && d.geo.W === g.W && d.geo.H === g.H) return;   // boyut değişmedi (ResizeObserver ilk gözlemde de haber verir): süren sürüklemeyi bozma
        for (const t of [...d.tutan.values()]) surukleBitir(d, t, false);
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
        if (d.secili && d.secili.yuva < 0) {          // tepsi küçüldü, seçili parça sıraya girdi: görünmeyen parça seçili kalmasın
            d.secili.kap.classList.remove('yb-secili');
            d.secili = null;
            d.imlec.tahtada = false;
        }
        for (const p of d.parcalar) {
            parcaCiz(d, p);
            p.kap.classList.remove('yb-uc');
            p.kap.classList.toggle('yb-sirada', !p.yerinde && p.yuva < 0);
            if (p.yerinde) eveKoy(d, p);
            else if (p.yuva >= 0) tepsiyeKoy(d, p);
            else siradaBeklet(d, p);
        }
        siradaYaz(d);
        imlecCiz(d);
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
    function sayacYaz(d) {
        d.sayacMetin.textContent = `${d.yerlesen} / ${d.n}`;
        d.sayac.style.setProperty('--oran', (d.yerlesen / d.n).toFixed(3));   // sayaç hapının dolgusu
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
    function tahtaHucresi(g, x, y) {
        if (x < g.bx || y < g.by || x >= g.bx + g.bw || y >= g.by + g.bh) return null;
        return { sut: Math.floor((x - g.bx) / g.hw), sat: Math.floor((y - g.by) / g.hh) };
    }

    function bas(e) {
        const d = durum;
        if (!d || !d.geo || d.bitti || (e.pointerType === 'mouse' && e.button !== 0)) return;
        d.sahne.focus({ preventScroll: true });
        imlecAyarla(d, false);
        // Tepside duran parmak (tableti tutan başparmak) ötekini bekletmez; artık kalkması da "seçme" sayılmaz
        for (const t of d.tutan.values()) t.duran = true;
        const n = sahneNoktasi(d, e);
        const p = tepsidekiParca(d, n.x, n.y);
        if (p) {
            e.preventDefault();
            const eski = [...d.tutan.values()].find((t) => t.p === p);
            if (eski && eski.tasindi) return;              // parça şu an başka parmakta
            if (eski) d.tutan.delete(eski.pid);            // duran parmağın altındaki parçayı yeni gelen alır
            d.tutan.set(e.pointerId, { p, pid: e.pointerId, x0: n.x, y0: n.y, x: n.x, y: n.y, tasindi: false, duran: false, dokunma: e.pointerType === 'touch' });
            try { d.sahne.setPointerCapture(e.pointerId); } catch (_) { /* eski tarayıcı: yakalama olmadan da çalışır */ }
            return;
        }
        // Dokun-dokun yolu: önce parçaya, sonra tahtadaki yerine dokun
        const h = tahtaHucresi(d.geo, n.x, n.y);
        if (h && d.secili) { e.preventDefault(); seciliyiKoy(d, h); }
    }
    function seciliyiKoy(d, h) {
        const p = d.secili;
        if (h.sat === p.sat && h.sut === p.sut) oturt(d, p);
        else iska(d, p);
    }

    /* Dokunmatikte parça parmağın bu kadar üstünde taşınır (parmak parçayı kapatmasın). */
    const parmakPayi = (g) => Math.min(g.hh * 0.55, PARMAK_PAYI);

    function tasi(e) {
        const d = durum;
        const t = d && d.tutan.get(e.pointerId);
        if (!t) return;
        const n = sahneNoktasi(d, e);
        if (!t.tasindi) {
            if (Math.hypot(n.x - t.x0, n.y - t.y0) < SURUKLEME_ESIGI) return;
            t.tasindi = true;
            secimiBirak(d);
            t.p.kap.classList.remove('yb-uc');
            t.p.kap.classList.add('yb-havada');
            AudioManager.play('pop');
        }
        e.preventDefault();
        const g = d.geo;
        t.x = n.x; t.y = n.y;
        const mx = Math.max(0, Math.min(g.W, n.x));
        const my = Math.max(0, Math.min(g.H, n.y - (t.dokunma ? parmakPayi(g) : 0)));
        konumla(d, t.p, mx, my, 1.04);
    }

    function birak(e) {
        const t = durum && durum.tutan.get(e.pointerId);
        if (t) surukleBitir(durum, t, true);
    }
    function vazgec(e) {
        const t = durum && durum.tutan.get(e.pointerId);
        if (t) surukleBitir(durum, t, false);
    }

    /* Bırakılan parça ne olur? Çocuk kimi zaman parçaya, kimi zaman parmağının altına bakar: ikisinden biri doğru gözdeyse (ya da parça
       yuvasına iyice yakınsa) oturur. Hata yalnız ikisi de tahtada ve ikisi de yanlış gözdeyken; dışarı bırakan vazgeçmiştir. */
    function birakmaKarari(g, p, parca, parmak) {
        const a = tahtaHucresi(g, parca.x, parca.y);
        const b = tahtaHucresi(g, parmak.x, parmak.y);
        const dogru = (h) => !!h && h.sat === p.sat && h.sut === p.sut;
        const uzak = Math.hypot(parca.x - (g.bx + (p.sut + 0.5) * g.hw), parca.y - (g.by + (p.sat + 0.5) * g.hh));
        if (dogru(a) || dogru(b) || uzak < Math.min(g.hw, g.hh) * 0.6) return 'otur';
        return a && b ? 'iska' : 'don';
    }

    function surukleBitir(d, t, birakildi) {
        d.tutan.delete(t.pid);
        try { d.sahne.releasePointerCapture(t.pid); } catch (_) { /* yakalama yoktu */ }
        const p = t.p;
        p.kap.classList.remove('yb-havada');
        if (!t.tasindi) {                              // oynatmadan bıraktı: seç / seçimi kaldır (duran parmak kalkınca değil)
            if (birakildi && !t.duran) sec(d, d.secili === p ? null : p);
            return;
        }
        const karar = birakildi ? birakmaKarari(d.geo, p, { x: p.mx, y: p.my }, t) : 'don';
        if (karar === 'otur') oturt(d, p);
        else if (karar === 'iska') iska(d, p);
        else tepsiyeDon(d, p);
    }

    /* ── Klavye: tepside oklarla gez, Enter / boşluk ile parçayı al (imleç tahtaya geçer), oklarla gözüne götür, Enter ile koy.
       Tahtanın tepsiye bakan kenarından çıkınca tepsiye dönülür: başka parça alınabilir. ── */

    /* Tepsideki parçalar arasında gez: sağ / sol sıradaki parça (satır sonunda alt satıra geçer: her parçaya ulaşılır),
       yukarı / aşağı o yöndeki en yakın parça. yuvalar: dolu yuva numaraları (küçükten büyüğe) · c: sütun sayısı. */
    function tepsideGez(yuvalar, c, yuva, dx, dy) {
        if (dx) return yuvalar[Math.max(0, Math.min(yuvalar.length - 1, yuvalar.indexOf(yuva) + dx))];
        const uzaklik = (y) => {
            const boyuna = (Math.floor(y / c) - Math.floor(yuva / c)) * dy;
            return boyuna > 0 ? boyuna + Math.abs((y % c) - (yuva % c)) * 3 : Infinity;
        };
        return yuvalar.reduce((iyi, y) => (uzaklik(y) < uzaklik(iyi) ? y : iyi), yuva);
    }
    const doluYuvalar = (d) => d.parcalar.filter((p) => !p.yerinde && p.yuva >= 0).map((p) => p.yuva).sort((a, b) => a - b);

    function imlecAyarla(d, acik) {
        const m = d.imlec;
        if (m.acik === acik) return;
        m.acik = acik;
        if (!acik && m.tahtada && d.secili) { m.tahtada = false; ucur(d.secili); tepsiyeKoy(d, d.secili); }
        imlecCiz(d);
    }

    function tus(e) {
        const d = durum;
        const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        const koy = (e.key === 'Enter' || e.key === ' ') && e.target === (d && d.sahne);   // düğmedeki Enter düğmenindir
        if (!d || !d.geo || d.bitti || (!yon && !koy) || e.ctrlKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        const m = d.imlec;
        if (e.target !== d.sahne) d.sahne.focus({ preventScroll: true });
        if (!m.acik) { imlecAyarla(d, true); if (yon) return; }                 // ilk tuş yalnız imleci gösterir
        if (koy) { if (!e.repeat) imlecBas(d); return; }
        if (m.tahtada) {
            m.sut += yon[0]; m.sat += yon[1];
            if (d.geo.yan ? m.sut >= d.sut : m.sat >= d.sat) {                  // tepsiye bakan kenardan çıktı
                m.tahtada = false;
                if (d.secili) { ucur(d.secili); tepsiyeKoy(d, d.secili); }
            }
            m.sut = Math.max(0, Math.min(d.sut - 1, m.sut)); m.sat = Math.max(0, Math.min(d.sat - 1, m.sat));
        } else m.yuva = tepsideGez(doluYuvalar(d), d.geo.iz.c, m.yuva, yon[0], yon[1]);
        imlecCiz(d);
    }
    function imlecBas(d) {
        const m = d.imlec;
        if (m.tahtada && d.secili) {
            if (d.parcalar[m.sat * d.sut + m.sut].yerinde) { imlecCiz(d, 'Burası dolu.'); return; }
            seciliyiKoy(d, m);
            if (!d.secili) m.tahtada = false;                                   // oturdu: sıradaki parçayı seçmeye dön
            imlecCiz(d, d.secili ? 'Orası değil, başka yere dene.' : '', !!d.secili);
            return;
        }
        const p = d.parcalar.find((x) => !x.yerinde && x.yuva === m.yuva);
        if (!p || [...d.tutan.values()].some((t) => t.p === p)) return;
        sec(d, d.secili === p ? null : p);
        m.tahtada = d.secili === p;
        if (m.tahtada) {                                                        // en yakın boş gözden başla
            const uzak = (q) => Math.hypot(q.sut - m.sut, q.sat - m.sat);
            const q = d.parcalar.filter((x) => !x.yerinde).reduce((iyi, x) => (uzak(x) < uzak(iyi) ? x : iyi));
            m.sut = q.sut; m.sat = q.sat;
        }
        imlecCiz(d);
    }
    /* İmleci (ve tahtadaysa seçili parçayı) yerine koy. parcaTepside: yanlış denemeden sonra parça tepside kalır, sonraki okta yine gelir. */
    function imlecCiz(d, soz, parcaTepside) {
        const m = d.imlec;
        m.el.hidden = !m.acik || !d.geo || d.bitti;
        if (m.el.hidden) return;
        const g = d.geo;
        let x; let y; let w; let h; let yer;
        if (m.tahtada) {
            [w, h] = [g.hw, g.hh];
            x = g.bx + (m.sut + 0.5) * g.hw; y = g.by + (m.sat + 0.5) * g.hh;
            if (d.secili && !parcaTepside) { ucur(d.secili); konumla(d, d.secili, x, y, 1); }
            yer = `Tahta, ${m.sat + 1}. satır, ${m.sut + 1}. sütun`;
        } else {
            const dolu = doluYuvalar(d);                                        // yuvası boşaldıysa en yakın parçaya geç
            m.yuva = dolu.reduce((iyi, a) => (Math.abs(a - m.yuva) < Math.abs(iyi - m.yuva) ? a : iyi), dolu[0]);
            const c = yuvaMerkezi(d, m.yuva);
            [x, y, w, h] = [c.x, c.y, g.iz.sw * 0.96, g.iz.sh * 0.96];
            yer = `Tepsi, ${m.yuva + 1}. parça${d.secili && d.secili.yuva === m.yuva ? ', seçili' : ''}`;
        }
        Object.assign(m.el.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)` });
        m.canli.textContent = soz ? `${soz} ${yer}` : yer;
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
        if (d.yerlesen) yarimKaydet(d);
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
        sayacYaz(d);
        p.kap.classList.add('yb-oturdu');              // yerine oturan parça küçük bir "hop" yapar
        later(() => p.kap.classList.remove('yb-oturdu'), 320);
        callbacks.onCorrect();                         // sesi motor çalar
        const k = d.sahne.getBoundingClientRect();
        Particles.sparkle(k.left + p.mx, k.top + p.my, 6);
        yuvayiDoldur(d, bosalan);
        if (d.yerlesen >= d.n) bitir(d);
        else yarimKaydet(d);                           // her parça anında saklanır: çocuk hangi yoldan çıkarsa çıksın emeği durur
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
        yildizYaz(d.resim.id, seviyeNo, yildiz);
        yarimKaydet(d);                                // bitti: yarım kaydı silinir
        ustCubuk(yildiz);
        if (yildiz === 3) basamak = 1;
        else if (yildiz === 1) basamak = 0;
        seviyeAyarla();
        d.sonraki = sonrakiResim(d.resim);
        d.onYukleme = new Image();                     // sıradaki resim beklerken insin (küçüğü panodaki düğmede): geçişte "yükleniyor" görünmesin
        d.onYukleme.src = d.sonraki.dosya;
        const dugme = bitisPanosu(d, yildiz);
        const klavyede = d.imlec.acik;
        imlecCiz(d);                                   // imleç gizlenir
        later(() => { if (durum === d) { d.sahne.classList.add('yb-bitti'); if (klavyede) dugme.focus({ preventScroll: true }); } }, BITIS_MS);   // kesim çizgileri kaybolur, resim bütünleşir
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
        resimTak(kucuk, d.sonraki.kucuk);
        kucuk.alt = '';
        kucuk.draggable = false;
        dugme.appendChild(kucuk);
        dugme.appendChild(el('span', 'yb-sonraki-yazi', 'Sıradaki resim'));
        dugme.appendChild(dugmeIkonu(ILERI_IKON));
        dugmeBagla(dugme, () => { if (d.geciyor) return; AudioManager.play('tap'); sonrakineGec(d); });
        d.altyazi.appendChild(yildizlar);
        d.altyazi.appendChild(dugme);
        return dugme;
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
        if (durum) window.removeEventListener('online', durum.yukleme.agGeldi);
        durum = null;
    }
    function temizle() {
        timers.forEach(clearTimeout); timers = [];
        yapbozuBirak();
    }

    function destroy() {
        temizle();
        document.removeEventListener('keydown', girdiTuru, true);
        document.removeEventListener('pointerdown', girdiTuru, true);
        document.removeEventListener('keydown', galeriTus);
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
            parmakPayi: parmakPayi(d.geo), buyukResim: d.yukleme.buyuk,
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

    return { id, levels, init, destroy, __durum, __bekle, __basamak, __kural: { yarimMetni, yarimCoz, birakmaKarari, tepsideGez } };   // __kural: tests/yapboz-motor.mjs
})();
