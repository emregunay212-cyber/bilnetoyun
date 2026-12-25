/* ============================================
   OYUN: Labirent Dünyası — 3B labirent (three.js r128: js/lib/three.r128.min.js + GLTFLoader.r128.js)
   --------------------------------------------
   10 labirent (js/games/labirent-dunyasi-haritalar.js), kurallar (labirent-dunyasi-kurallar.js: buz, kapı,
   ışınlanma, çözücü, ipucu yolu). Karakter ve tüm sahne modelleri HAZIR: Kenney (CC0) Platformer Kit,
   Cube Pets, Nature Kit, Holiday Kit, Food Kit, Space Kit, Castle Kit, Pirate Kit —
   assets/models/labirent-dunyasi/<paket>/ (kayıt + sha256: data/labirent-modelleri.json; lisans: GORSEL-KAYNAKLARI.md).
   Model dosyaları değiştirilmez; sahnede yalnız ölçeklenir, döndürülür, yerleştirilir.
   Kaybetmek, düşman, süre baskısı yok (içerik sınırı): bayrağa varan bölümü bitirir; yıldız = toplanan yıldız (en az 1).
   Girdi: ok tuşları / WASD, dokunmatikte ya da fareyle sürüklenen kol. Kamera kuzeyi hep yukarıda tutar.
   ============================================ */
const LabirentDunyasi = (() => {
    'use strict';
    const id = 'labirent-dunyasi';
    const H = window.LabirentDunyasiHaritalar;
    const K = window.LabirentDunyasiKurallar;
    const levels = H.LABIRENTLER.map((l) => ({ ad: l.ad, tema: l.tema }));
    const KOK = 'assets/models/labirent-dunyasi/';
    const IKON = 'assets/images/oyun/labirent-dunyasi/';
    const AYAR_KARAKTER = 'labirentKarakter', AYAR_SON = 'labirentSon', AYAR_SIRA = 'labirentSira';
    const SIRA_SURUM = 2;     // labirent sırasının sürümü (haritalar.js SIRA_DEGISIM): eski kaydın yıldızları bir kez taşınır

    const HIZ = 3.1;          // yürüme (kare/sn)
    const KAYMA_HIZ = 6.5;    // buzda kayma (kare/sn)
    const YARI = 0.26;        // karakterin çarpışma kutusunun yarı genişliği (kare)
    const TOPLA_R = 0.42;     // eşya toplama uzaklığı
    const PAY = 4;            // labirentin çevresindeki süslü şerit (kare)

    const KARAKTERLER = [
        { id: 'animal-bunny', ad: 'Tavşan' }, { id: 'animal-panda', ad: 'Panda' }, { id: 'animal-fox', ad: 'Tilki' },
        { id: 'animal-penguin', ad: 'Penguen' }, { id: 'animal-chick', ad: 'Civciv' }, { id: 'animal-dog', ad: 'Köpek' },
        { id: 'animal-cat', ad: 'Kedi' }, { id: 'animal-koala', ad: 'Koala' },
    ];

    /* Tema tablosu. Model yerleşimi (kare = 1 birim):
       en + der (+ boy) → kareyi doldurmak için eksen eksen ölçekle; yalnız en → orantılı küçült (taban en büyük kenarı = en).
       ust: true → modelin ÜSTÜ y'de (zemin karesi), değilse tabanı. y: yükseklik kayması. adet: 4 → karede 2×2 dizilir.
       renk: modelin tek düz rengi (dokusu varsa atılır) · renkler: { malzeme adı: renk } · carp: [k, y, m] dokulu modelin rengini çarpar (doğrusal, 1'den büyük
       olabilir). Dosya değişmez, malzemenin kopyası boyanır; güneşteki renk yazılandan açık görünür (ışık toplamı yaklaşık 1,6).
       kontur: koyu kenar çizgisinin kalınlığı (kare) · kay: kare ortasından x kayması · bak: true → eşya kameraya dönük yatar (dik duran yıldız yukarıdan baklava görünüyordu).
       harita: true → varılacak bayrak: Kuş Bakışı'nda büyür ve kameraya yatar (bayrakYatir), sise karışmaz. kumas: true → tek katlı yüzeyi var, kenarı da çizilir.
       don: true → 90°'lik rastgele dönüş. zemin: labirent karelerinin zemini; disZemin: çevre şeridinin zemini (yoksa zemin).
       cit: duvar kareleri arasına çit. ada: labirentin altına tek büyük kum adası + çevrede deniz. kusEgim: Kuş Bakışı açısı (°). */
    const SU = { m: 'nature/ground_riverOpen', en: 1, der: 1, boy: 0.05, ust: true, renk: 0x58a2bf };
    const KOPRU = { m: 'nature/bridge_wood', en: 1, der: 1, boy: 0.32, renkler: { stone: 0x8a5c39, wood: 0x6b4226, woodBark: 0x583418 } };   // stone: köprünün döşemesi (koyu: karakter üstünde seçilir)
    const KUM = [0.65, 1.24, 1.96];   // açık krem kum: paketin turuncu kumunda turuncu karakterler ve sarı yıldız kayboluyordu
    const AY_KAYA = { rock: 0x5d6280, rockTrack: 0x777c9b, rockDark: 0x474b66 };   // ay taşı: gri-mor (paketin turuncusu Mars'a benziyordu)
    const TEMALAR = {
        cim: {
            gok: 0x9fdcff, gunes: 1.0, ortam: 0.75, oyunEgim: 70,
            zemin: [{ m: 'platformer/block-grass-low', en: 1.04, der: 1.04, boy: 0.3, ust: true }],
            ada: { m: 'pirate/patch-sand', boy: 0.12, ust: true, kat: 1.45, y: 0.004, carp: KUM },        // yol: kum (çit yeşil)
            duvar: [{ m: 'platformer/hedge', en: 1, der: 1, boy: 1.2 }],
            dis: [{ m: 'platformer/tree', en: 1.2 }, { m: 'platformer/tree-pine', en: 1.0 }, { m: 'platformer/flowers-tall', en: 0.6 }, { m: 'platformer/rocks', en: 0.6 }],
            ic: { oran: 0.16, liste: [{ m: 'platformer/flowers', en: 0.42 }, { m: 'platformer/grass', en: 0.36 }, { m: 'platformer/mushrooms', en: 0.32 }] },
        },
        bahce: {
            gok: 0xbfe8ff, gunes: 1.0, ortam: 0.8,
            zemin: [{ m: 'castle/ground', en: 1, der: 1, ust: true }],
            duvar: [{ m: 'nature/ground_pathOpen', en: 1, der: 1, ust: true, y: 0.012 }],          // çiçek tarhı (toprak)
            cit: { m: 'platformer/fence-low-straight', en: 1.02, der: 0.2, boy: 0.42 },
            duvarUst: { oran: 1, adet: 4, y: 0.012, liste: [{ m: 'nature/flower_redA', en: 0.3 }, { m: 'nature/flower_yellowA', en: 0.3 }, { m: 'nature/flower_purpleA', en: 0.3 }, { m: 'nature/flower_redB', en: 0.3 }, { m: 'nature/flower_yellowB', en: 0.3 }, { m: 'platformer/flowers', en: 0.4 }] },
            dis: [{ m: 'nature/tree_default', en: 1.0 }, { m: 'nature/tree_oak', en: 1.0 }, { m: 'nature/plant_bushLarge', en: 0.6 }, { m: 'platformer/flowers-tall', en: 0.5 }],
            ic: { oran: 0.06, liste: [{ m: 'platformer/grass', en: 0.3 }] },
        },
        misir: {
            gok: 0xffe2a8, gunes: 1.05, ortam: 0.72, kusEgim: 86, oyunEgim: 72,
            zemin: [{ m: 'nature/ground_pathOpen', en: 1, der: 1, ust: true, renk: 0xc3bdb8 }],        // açık bej toprak (turuncu karakter kaybolmasın)
            duvar: [{ m: 'nature/crops_cornStageD', en: 0.5, boy: 1.4, adet: 4 }],
            dis: [{ m: 'nature/crops_cornStageD', en: 0.5, boy: 1.45, adet: 4 }, { m: 'nature/crops_cornStageC', en: 0.5, adet: 4 }],
            disOran: 0.7,
            ic: { oran: 0.05, liste: [{ m: 'nature/grass', en: 0.3 }] },
        },
        kumsal: {
            gok: 0x8fd8f5, gunes: 1.1, ortam: 0.8, pay: 8, oyunEgim: 66,
            zemin: [],
            ada: { m: 'pirate/patch-sand', boy: 0.12, ust: true, kat: 1.75, deniz: true, carp: KUM },
            duvar: [{ m: 'platformer/rocks', en: 1.05 }],      // gri kaya (karlı kaya kumsala uymuyor, açık kumda da seçilmiyordu)
            su: SU, kopru: KOPRU,
            dis: [{ m: 'pirate/palm-straight', en: 1.1 }, { m: 'pirate/palm-bend', en: 1.2 }, { m: 'pirate/palm-detailed-straight', en: 1.1 }, { m: 'pirate/barrel', en: 0.4 }, { m: 'pirate/crate', en: 0.45 }, { m: 'pirate/rocks-sand-b', en: 0.8 }],
            ic: { oran: 0.06, liste: [{ m: 'pirate/grass-plant', en: 0.3 }] },
        },
        kar: {
            gok: 0xd5ecff, gunes: 0.95, ortam: 0.85, oyunEgim: 70,
            zemin: [{ m: 'holiday/floor-stone', en: 1, der: 1, ust: true }],
            disZemin: [{ m: 'platformer/block-snow-low', en: 1.04, der: 1.04, boy: 0.3, ust: true }],
            duvar: [{ m: 'platformer/block-snow', en: 1, der: 1, boy: 1.05 }],
            dis: [{ m: 'holiday/tree-snow-a', en: 1.0 }, { m: 'holiday/tree-snow-b', en: 1.0 }, { m: 'platformer/tree-pine-snow', en: 0.9 }, { m: 'holiday/snowman', en: 0.7 }],
            ic: { oran: 0.06, liste: [{ m: 'holiday/snow-pile', en: 0.4 }] },
        },
        meyve: {
            gok: 0xb3e5ff, gunes: 1.0, ortam: 0.78, oyunEgim: 68,
            zemin: [{ m: 'nature/ground_pathOpen', en: 1, der: 1, ust: true, renk: 0xc6beba }],        // açık krem toprak
            disZemin: [{ m: 'castle/ground', en: 1, der: 1, ust: true }],
            duvar: [{ m: 'nature/tree_fat', en: 1.0, don: true }, { m: 'nature/tree_default', en: 1.0, don: true }],
            dis: [{ m: 'nature/tree_fat', en: 1.0 }, { m: 'nature/plant_bushLarge', en: 0.6 }, { m: 'nature/flower_redA', en: 0.35 }],
            ic: { oran: 0.08, liste: [{ m: 'platformer/grass', en: 0.3 }, { m: 'nature/flower_redA', en: 0.28 }] },
        },
        buz: {
            gok: 0xc9e9ff, gunes: 0.95, ortam: 0.9, oyunEgim: 70,
            zemin: [{ m: 'holiday/floor-wood-snow', en: 1, der: 1, ust: true, carp: [0.15, 0.6, 1.7] }],   // kırağılı koyu gri-mavi tahta (açık mavi buz seçilsin)
            disZemin: [{ m: 'platformer/block-snow-low', en: 1.04, der: 1.04, boy: 0.3, ust: true }],
            duvar: [{ m: 'platformer/block-snow', en: 1, der: 1, boy: 1.0 }],
            buz: [0x62a1bc, 0x6ea8c0].map((renk) => ({ m: 'platformer/block-moving-blue', en: 1, der: 1, boy: 0.05, ust: true, renk })),   // iki açık mavi, dama dizilir
            kaya: [{ m: 'holiday/rocks-medium', en: 0.85 }],
            dis: [{ m: 'holiday/tree-snow-c', en: 1.0 }, { m: 'platformer/tree-pine-snow-small', en: 0.7 }, { m: 'holiday/snowman-hat', en: 0.7 }, { m: 'holiday/lantern', en: 0.3 }],
            ic: { oran: 0.04, liste: [{ m: 'holiday/snow-pile', en: 0.35 }] },
        },
        ay: {
            gok: 0x1d2350, gunes: 0.9, ortam: 0.95, gece: true, oyunEgim: 68,
            zemin: [{ m: 'space/platform_center', en: 1, der: 1, ust: true, renk: 0xa9afc0 }],
            disZemin: [{ m: 'space/terrain', en: 1, der: 1, ust: true, renk: 0x71768c }],
            duvar: [{ m: 'space/rock_largeA', en: 1.1, boy: 0.95, don: true, renkler: AY_KAYA }, { m: 'space/rock_largeB', en: 1.1, boy: 0.95, don: true, renkler: AY_KAYA }, { m: 'space/rock_crystalsLargeA', en: 1.05, don: true, renkler: AY_KAYA }],
            isik: { 1: { m: 'space/gate_complex', en: 1, der: 0.5 }, 2: { m: 'space/gate_simple', en: 1, der: 0.5 } },
            dis: [{ m: 'space/craterLarge', en: 1.4, renkler: AY_KAYA }, { m: 'space/crater', en: 0.9, renkler: AY_KAYA }, { m: 'space/rock_crystalsLargeB', en: 0.9, renkler: AY_KAYA }, { m: 'space/satelliteDish', en: 1.0 }, { m: 'space/rover', en: 0.8 }],
            ic: { oran: 0.05, liste: [{ m: 'space/rocks_smallA', en: 0.35, renkler: AY_KAYA }] },
        },
        orman: {
            gok: 0xa9e2c4, gunes: 0.95, ortam: 0.8, kusEgim: 84, oyunEgim: 70,
            zemin: [{ m: 'holiday/floor-wood', en: 1, der: 1, ust: true, carp: [0.5, 1.6, 2.1] }],        // açık yosun rengi tahta
            disZemin: [{ m: 'nature/ground_grass', en: 1, der: 1, ust: true }],
            duvar: [{ m: 'nature/tree_default', en: 1.05, don: true }, { m: 'nature/tree_oak', en: 1.05, don: true }, { m: 'nature/tree_detailed', en: 1.05, don: true }, { m: 'nature/tree_tall', en: 1.0, don: true }],
            dis: [{ m: 'nature/tree_pineRoundA', en: 1.0 }, { m: 'nature/tree_simple', en: 1.0 }, { m: 'nature/log', en: 0.7 }, { m: 'nature/stump_round', en: 0.5 }, { m: 'nature/mushroom_red', en: 0.4 }],
            ic: { oran: 0.1, liste: [{ m: 'nature/mushroom_red', en: 0.3 }, { m: 'nature/mushroom_tan', en: 0.3 }, { m: 'nature/grass_large', en: 0.35 }] },
        },
        kale: {
            gok: 0xb4d8f0, gunes: 1.0, ortam: 0.8, oyunEgim: 70,
            zemin: [{ m: 'castle/ground', en: 1, der: 1, ust: true, carp: [0.55, 0.62, 0.55] }],          // koyu çim (açık duvarlardan ayrılsın)
            duvar: [{ m: 'castle/wall', en: 1, der: 1, boy: 1.15 }],
            su: SU, kopru: KOPRU,
            kapi: { m: 'castle/metal-gate', en: 1, der: 0.2, boy: 1.0, kalk: true },
            isik: { 1: { m: 'space/gate_complex', en: 1, der: 0.5 } },
            dis: [{ m: 'castle/tree-large', en: 1.1 }, { m: 'castle/tree-small', en: 0.8 }, { m: 'castle/rocks-small', en: 0.6 }, { m: 'castle/flag-banner-long', en: 0.5 }],
            ic: { oran: 0.05, liste: [{ m: 'castle/rocks-small', en: 0.3 }] },
        },
    };
    const MEYVELER = ['food/apple', 'food/pear', 'food/strawberry', 'food/orange'];
    // Bütün temalarda ortak eşyalar
    const ORTAK = {
        yildiz: { m: 'platformer/star', en: 0.74, bak: true, kontur: 0.05, parilti: 0.47 },
        bayrak: { m: 'platformer/flag', boy: 1.35, kay: -0.12, kontur: 0.055, parilti: 0.47, harita: true, kumas: true },
        anahtar: { m: 'platformer/key', en: 0.8, bak: true, kontur: 0.05, parilti: 0.47 },
        kilit: { m: 'platformer/lock', en: 0.5, bak: true, kontur: 0.045 },
        kapi: { m: 'platformer/door-rotate', en: 1, der: 0.2, boy: 1.15, don: true },
        ok: { m: 'platformer/arrow', en: 0.72, renk: 0x6a2bea, kontur: 0.075 },   // yön tabelasının yalnız oku, yere yatık (okHazirla)
        kaya: [{ m: 'platformer/rocks', en: 0.85 }],
    };

    let kok = null, cb = null, seviye = 1, nesil = 0;
    let THREE_ = null, renderer = null, sahne = null, kamera = null, saat = 0, rafNo = 0, gozlemci = null;
    let lab = null;           // { k (kurallar.oku), harita, sat, sut, tema }
    let oy = null;            // oyuncu durumu
    let esyalar = [];         // { tur, i, nesne, alindi }
    let kapiNesne = null, kapiKarisim = null, bayrakKilit = null, ipucuNesneler = [], ipucuBitis = 0;
    let karakter = null, karakterId = null, karisim = null, eylemler = {}, suankiEylem = null;
    let kamKip = 'tanitim', kamHedef = null, kamUzak = 12, kamEgim = 1.0;
    let tuslar = new Set(), kol = null, kolNesne = null, bosDokunus = 0;
    const parmaklar = new Map();   // pointerId → { x0, y0, x, y, uzak, t }: her parmak ayrı izlenir
    let kamAlan = null, kamKay = { x: 0, y: 0 };   // kuş bakışında düğmelerin dışında kalan alan; görüntünün kayması (px)
    let halka = null, okParca = null, bilgiSayac = 0, bastanSoru = 0, bastanSayac = 0;
    let elleSaat = false;   // test: zaman __adim ile ilerler, döngü yalnız çizer
    let hizCarpani = 1, azHareket = false, gorunurlukDinleyici = null, tusDinleyici = null, tusBirakDinleyici = null;
    let bitti = false, durum = 'yukleniyor', bilgiZaman = 0, sonBilgi = '';
    const gltfOnbellek = new Map();   // yol → Promise<gltf> (oturum boyunca; sahne değişince yeniden indirilmez)
    /* Duvar arkasındaki karakter silüeti: çizim sırası (renderOrder, opak liste) 0 duvar / süs / eşya → 1 silüet → 1,5 zemin, su, köprü,
       buz → 2 karakter. Silüet yalnız ÖNÜNDE zaten çizilmiş bir şey olan piksellerde boyanır (GreaterDepth, derinlik yazmaz); zemin sonra
       çizildiği için yere / köprüye gömülen ayak silüet vermez, karakter kendi üstüne silüet düşürmez. */
    /* 1,6 yerdeki parıltı ve halka → 1,7 / 1,8 ipucu oku (derinliğe bakmaz: duvarın arkasında kalan ok da görünür) → 2 karakter ve toplananlar */
    const SIRA_DUVAR = 0, SIRA_SILUET = 1, SIRA_TABAN = 1.5, SIRA_PARILTI = 1.6, SIRA_OK = 1.7, SIRA_KARAKTER = 2;
    let siluetMalzeme = null;

    /* ───────── Yardımcılar ───────── */
    function el(etiket, sinif, metin) {
        const e = document.createElement(etiket);
        if (sinif) e.className = sinif;
        if (metin != null) e.textContent = metin;
        return e;
    }
    function ikon(ad, alt) {
        const img = el('img', 'ld-ikon');
        img.src = IKON + ad + '.svg'; img.alt = alt || ''; img.draggable = false;
        if (!alt) img.setAttribute('aria-hidden', 'true');
        return img;
    }
    function rastgele(tohum) {
        let a = tohum >>> 0;
        return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function kar(r, c) {
        if (r < 0 || c < 0 || r >= lab.sat || c >= lab.sut) return '#';
        return lab.harita[r][c];
    }
    const kx = (c) => c - (lab.sut - 1) / 2;
    const kz = (r) => r - (lab.sat - 1) / 2;
    const sutOf = (x) => Math.round(x + (lab.sut - 1) / 2);
    const satOf = (z) => Math.round(z + (lab.sat - 1) / 2);
    function engel(r, c) {
        const ch = kar(r, c);
        if (K.GECILMEZ.has(ch)) return true;
        if (ch === 'A') return !oy.kapiAcik;
        return false;
    }

    /* ───────── Model yükleme ───────── */
    function yukle(yol) {
        if (!gltfOnbellek.has(yol)) {
            const p = new Promise((res, rej) => {
                const y = new THREE_.GLTFLoader();
                y.load(KOK + yol + '.glb', (gltf) => {
                    // Kenney Nature / Space kitlerinin dışa aktarımında malzemeler metal (metallicFactor 1) işaretli ve düz renkleri
                    // sRGB değeriyle yazılmış. Ortam haritası olmayan sahnede metal yüzey koyu, sRGB renk doğrusal sayılınca soluk görünür.
                    // Paketin kendi örnek görselindeki renkler için: metal kapatılır, dokusuz rengin sRGB → doğrusal çevrilir
                    // (dosya değişmez, yalnız yüklenen malzemenin ayarı; dokulu malzemelere dokunulmaz).
                    gltf.scene.traverse((o) => {
                        if (!o.isMesh) return;
                        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
                            if (!m || m.userData.ldRenk) return;
                            m.userData.ldRenk = true;
                            if ('metalness' in m) m.metalness = 0;
                            if (!m.map && m.color) m.color.convertSRGBToLinear();
                        });
                    });
                    res(gltf);
                }, undefined, rej);
            });
            p.catch(() => gltfOnbellek.delete(yol));
            gltfOnbellek.set(yol, p);
        }
        return gltfOnbellek.get(yol);
    }
    /* Boyalı malzeme kopyaları ve kenar çizgisi geometrileri: oturum boyunca bir kez üretilir (model önbelleği gibi) */
    const boyaOnbellek = new Map(), sisOnbellek = new Map();
    function boyaAdi(spec) { return spec.renk == null && !spec.renkler && !spec.carp ? '' : JSON.stringify([spec.renk, spec.renkler, spec.carp]); }
    function boyali(spec, mat) {
        const b = boyaAdi(spec);
        if (!b) return mat;
        const ad = mat.uuid + b;
        if (!boyaOnbellek.has(ad)) {
            const m = mat.clone();
            const r = spec.renkler ? spec.renkler[mat.name] : spec.renk;
            if (r != null) { m.map = null; m.color.setHex(r).convertSRGBToLinear(); }   // düz renk: paketin dokusu (sarı çerçeve vb.) atılır
            if (spec.carp) { m.color.r *= spec.carp[0]; m.color.g *= spec.carp[1]; m.color.b *= spec.carp[2]; }
            boyaOnbellek.set(ad, m);
        }
        return boyaOnbellek.get(ad);
    }
    function duzRenk(hex, ek) {   // ışıktan etkilenmeyen düz renk (kontur, parıltı, ok)
        return new THREE_.MeshBasicMaterial(Object.assign({ color: new THREE_.Color(hex).convertSRGBToLinear(), fog: false }, ek));
    }
    const ortakMalzeme = {};
    function ortak(ad, kur) { return ortakMalzeme[ad] || (ortakMalzeme[ad] = kur()); }
    /** Biçimin `pay` kadar şişmişi. Aynı noktadaki köşelerin normalleri birleşir: keskin kenarda çizgi yarılmaz.
        kumas: tek katlı yüzeyin açık kenarları kendi düzleminde de dışa itilir (normaller hep yüze dik, yoksa kenarda çizgi çıkmaz). */
    function sisir(g, pay, kumas) {
        const ad = g.uuid + '|' + pay.toFixed(4);
        if (sisOnbellek.has(ad)) return sisOnbellek.get(ad);
        const P = g.attributes.position, N = g.attributes.normal, yonler = new Map();
        const kose = (i) => Math.round(P.getX(i) * 2000) + ',' + Math.round(P.getY(i) * 2000) + ',' + Math.round(P.getZ(i) * 2000);
        for (let i = 0; i < P.count; i++) {
            const k = kose(i), n = new THREE_.Vector3(N.getX(i), N.getY(i), N.getZ(i)).normalize();
            if (!yonler.has(k)) yonler.set(k, []);
            if (!yonler.get(k).some((m) => m.dot(n) > 0.99)) yonler.get(k).push(n);
        }
        if (kumas) {
            const kenarlar = new Map(), I = g.index, V = (i) => new THREE_.Vector3().fromBufferAttribute(P, i);
            for (let i = 0; i < I.count; i++) {
                const u = i - i % 3, a = I.getX(i), b = I.getX(u + (i + 1) % 3), ad2 = [kose(a), kose(b)].sort().join('|');
                kenarlar.set(ad2, kenarlar.has(ad2) ? null : [a, b, I.getX(u + (i + 2) % 3)]);   // iki üçgenin paylaştığı kenar açık değil
            }
            kenarlar.forEach((k) => {
                if (!k) return;
                const A = V(k[0]), e = V(k[1]).sub(A).normalize(), dis = A.sub(V(k[2]));
                dis.addScaledVector(e, -dis.dot(e)).normalize();
                [k[0], k[1]].forEach((i) => { const l = yonler.get(kose(i)); if (!l.some((m) => m.dot(dis) > 0.99)) l.push(dis); });
            });
        }
        const itme = new Map();
        yonler.forEach((l, k) => {
            const t = l.reduce((a, n) => a.add(n), new THREE_.Vector3());
            if (t.lengthSq() < 1e-6) t.copy(l[0]);
            t.normalize();
            itme.set(k, t.multiplyScalar(pay / Math.max(0.55, Math.min(...l.map((n) => n.dot(t))))));
        });
        const y = new Float32Array(P.count * 3);
        for (let i = 0; i < P.count; i++) { const v = itme.get(kose(i)); y[i * 3] = P.getX(i) + v.x; y[i * 3 + 1] = P.getY(i) + v.y; y[i * 3 + 2] = P.getZ(i) + v.z; }
        const s = new THREE_.BufferGeometry();
        s.setAttribute('position', new THREE_.BufferAttribute(y, 3));
        s.setIndex(g.index);
        sisOnbellek.set(ad, s);
        return s;
    }
    /** Koyu kenar çizgisi: şişmiş biçim nesnenin kendisinden hemen önce, derinlik yazmadan çizilir → yalnız dış kenarda kalır.
        Karakter ve toplananlar her zeminde ayrılsın diye. */
    function konturEkle(m, pay, kumas) {
        const k = new THREE_.Mesh(sisir(m.geometry, pay, kumas), ortak('kontur', () => duzRenk(0x2b1c46, { depthWrite: false })));
        k.renderOrder = SIRA_KARAKTER - 0.1;
        k.userData.ldSiluet = true;    // silüet gibi ek parça: gölge, ikinci kontur almaz
        m.add(k);
    }
    /** Yerdeki daire (y = 0,02'de): eşyanın ışıltısı ya da karakterin halkası. */
    function daire(ic, dis, hex, ad) {
        const m = new THREE_.Mesh(new THREE_.RingGeometry(ic, dis, 36), ortak(ad, () => duzRenk(hex)));
        m.rotation.x = -Math.PI / 2;
        m.renderOrder = SIRA_PARILTI;
        return m;
    }

    /** Modelin örneklenebilir parçaları (dünya dönüşümü işlenmiş geometri + malzeme) ve sınır kutusu. */
    function parcalar(gltf) {
        if (gltf.userData.ldParca) return gltf.userData.ldParca;
        gltf.scene.updateMatrixWorld(true);
        const liste = [];
        gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            const g = o.geometry.clone();
            g.applyMatrix4(o.matrixWorld);
            g.computeBoundingBox();
            liste.push({ g, mat: o.material });
        });
        const kutu = new THREE_.Box3();
        liste.forEach((p) => kutu.union(p.g.boundingBox));
        gltf.userData.ldParca = { liste, kutu };
        return gltf.userData.ldParca;
    }
    /** Yerleşim kuralına göre (en/der/boy/ust) yerel ölçek + kaydırma. */
    function olcu(spec, kutu, oynat) {
        const b = new THREE_.Vector3(); kutu.getSize(b);
        let sx, sy, sz;
        if (spec.en && spec.der) {
            sx = spec.en / Math.max(b.x, 1e-3); sz = spec.der / Math.max(b.z, 1e-3);
            sy = spec.boy ? spec.boy / Math.max(b.y, 1e-3) : (sx + sz) / 2;
        } else if (spec.en) {
            sx = sz = spec.en / Math.max(b.x, b.z, 1e-3);
            sy = spec.boy ? spec.boy / Math.max(b.y, 1e-3) : sx;
        } else {
            sy = (spec.boy || 1) / Math.max(b.y, 1e-3); sx = sz = sy;
        }
        const o = oynat || 1;
        return { sx: sx * o, sy: sy * o, sz: sz * o, cx: (kutu.min.x + kutu.max.x) / 2, cz: (kutu.min.z + kutu.max.z) / 2, y0: spec.ust ? kutu.max.y : kutu.min.y };
    }
    function matris(o, x, y, z, aci) {
        const m = new THREE_.Matrix4().makeTranslation(-o.cx, -o.y0, -o.cz);
        m.premultiply(new THREE_.Matrix4().makeScale(o.sx, o.sy, o.sz));
        if (aci) m.premultiply(new THREE_.Matrix4().makeRotationY(aci));
        m.premultiply(new THREE_.Matrix4().makeTranslation(x, y, z));
        return m;
    }

    /* Örnekli çizim toplayıcı: spec → [matris] ; sahneye her parça için bir InstancedMesh */
    function toplayici() {
        const kayit = new Map();   // model + boya → { yol, spec, liste, golge }
        return {
            ekle(spec, x, y, z, aci, oynat, golge) {
                const a = spec.m + boyaAdi(spec);
                if (!kayit.has(a)) kayit.set(a, { yol: spec.m, spec, liste: [], golge });
                kayit.get(a).liste.push({ x, y, z, aci, oynat, spec });
            },
            /** Bu modelin sahnedeki yerleri (test: köprünün yönü, çitin labirent içinde kalması) */
            yerler(m) { return [...kayit.values()].filter((k) => k.yol === m).flatMap((k) => k.liste.map((q) => ({ x: q.x, z: q.z, aci: q.aci || 0 }))); },
            async kur(hedef, tabanlar) {
                for (const k of kayit.values()) {
                    const yol = k.yol;
                    const gltf = await yukle(yol);
                    const P = parcalar(gltf);
                    const n = k.liste.length;
                    P.liste.forEach((p) => {
                        const im = new THREE_.InstancedMesh(p.g, boyali(k.spec, p.mat), n);
                        k.liste.forEach((y, j) => im.setMatrixAt(j, matris(olcu(y.spec, P.kutu, y.oynat), y.x, y.y, y.z, y.aci)));
                        im.instanceMatrix.needsUpdate = true;
                        im.castShadow = k.golge !== false;
                        im.receiveShadow = true;
                        im.frustumCulled = false;
                        im.renderOrder = tabanlar && tabanlar.has(yol) ? SIRA_TABAN : SIRA_DUVAR;
                        hedef.add(im);
                    });
                }
            },
        };
    }
    /** Tek nesne (eşya): modelin kopyası, yerleşim kuralına göre ölçekli bir grup içinde. */
    async function tekNesne(spec, x, y, z, aci) {
        const gltf = await yukle(spec.m);
        const P = parcalar(gltf);
        const o = olcu(spec, P.kutu);
        const ic = gltf.scene.clone(true);
        ic.position.set(-o.cx * o.sx + (spec.kay || 0), -o.y0 * o.sy, -o.cz * o.sz);
        ic.scale.set(o.sx, o.sy, o.sz);
        const etler = [];
        ic.traverse((m) => { if (m.isMesh) etler.push(m); });
        etler.forEach((m) => {
            m.castShadow = true; m.receiveShadow = !spec.kontur;
            if (spec.harita) m.material = ortak('harita-' + spec.m, () => Object.assign(m.material.clone(), { fog: false }));   // uzaktan bakınca sise karışmasın
            if (spec.kontur) { m.renderOrder = SIRA_KARAKTER; konturEkle(m, spec.kontur / o.sx, spec.kumas); }
        });
        const g = new THREE_.Group();
        if (spec.bak || spec.harita) {   // kameraya dönük yatar; salınımı `yatik` grubu yapar. harita: bayrakYatir döndürür
            const yatik = new THREE_.Group();
            const yari = (P.kutu.max.y - P.kutu.min.y) / 2 * o.sy;
            ic.position.y -= yari;
            yatik.position.y = yari;
            if (spec.bak) yatik.rotation.x = 0.12 - THREE_.MathUtils.degToRad(lab.tema.oyunEgim || 60);
            yatik.add(ic);
            g.add(yatik);
            g.userData.yatik = yatik;
            g.userData.yari = yari;
        } else g.add(ic);
        if (spec.parilti) { const p = daire(0, spec.parilti, 0xfff8e1, 'parilti'); p.position.y = 0.02 - y; g.add(p); }
        g.position.set(x, y, z);
        g.rotation.y = aci || 0;
        g.userData.gltf = gltf;
        g.userData.ic = ic;
        return g;
    }

    /** Buzun parlak çizikleri: her karede iki eğik beyaz şerit (yeri kareye göre değişir). */
    function buzIsiltisi(kareler) {
        const g = new THREE_.BufferGeometry();
        const serit = (x, z, u, k) => [x, 0, z, x + k, 0, z, x + k + u, 0, z - u, x, 0, z, x + k + u, 0, z - u, x + u, 0, z - u];
        g.setAttribute('position', new THREE_.BufferAttribute(new Float32Array([...serit(-0.3, 0.16, 0.34, 0.09), ...serit(-0.08, 0.2, 0.2, 0.045)]), 3));
        const im = new THREE_.InstancedMesh(g, ortak('buz', () => duzRenk(0xf4fcff, { side: THREE_.DoubleSide })), kareler.length);
        kareler.forEach((k, j) => im.setMatrixAt(j, new THREE_.Matrix4().makeTranslation(k.x + ((j * 7) % 5 - 2) * 0.05, 0.012, k.z + ((j * 11) % 5 - 2) * 0.06)));
        im.frustumCulled = false;
        im.renderOrder = SIRA_PARILTI;
        return im;
    }
    /* ───────── Sahne kurulumu ───────── */
    function acikKomsu(r, c) {
        // Geçilebilir komşuların yönleri (dönüş için): 'ns' kuzey-güney, 'ew' doğu-batı
        const ns = !engelSabit(r - 1, c) || !engelSabit(r + 1, c);
        const ew = !engelSabit(r, c - 1) || !engelSabit(r, c + 1);
        return { ns, ew };
    }
    function engelSabit(r, c) { const ch = kar(r, c); return K.GECILMEZ.has(ch); }

    function sahneBirak() {
        // Geometri ve malzemeler model önbelleğine ait (yeniden kullanılır); yalnız örnek tamponları bırakılır
        if (sahne) sahne.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
        kapiKarisim = null;
    }
    async function sahneKur(n, benim) {
        const canli = () => benim === nesil;
        const L = H.LABIRENTLER[n - 1];
        const tema = TEMALAR[L.tema];
        const k = K.oku(L.harita);
        lab = { k, harita: L.harita, sat: k.sat, sut: k.sut, tema, L };
        const R = rastgele(n * 7331 + 17);
        const T = THREE_;
        sahneBirak();
        sahne = new T.Scene();
        sahne.background = new T.Color(tema.gok);
        const uzak = Math.max(lab.sat, lab.sut);
        sahne.fog = new T.Fog(tema.gok, 18 + uzak * 0.6, 40 + uzak * 1.4);
        const hemi = new T.HemisphereLight(tema.gece ? 0xb9c4ff : 0xffffff, tema.gece ? 0x2a2440 : 0x8a7a5a, tema.ortam);
        sahne.add(hemi);
        const gunes = new T.DirectionalLight(tema.gece ? 0xdfe6ff : 0xfff2d6, tema.gunes);
        gunes.position.set(-6, 14, 8);
        gunes.castShadow = true;
        gunes.shadow.mapSize.set(1024, 1024);
        const gk = gunes.shadow.camera;
        gk.left = -10; gk.right = 10; gk.top = 10; gk.bottom = -10; gk.near = 1; gk.far = 40;
        gunes.shadow.bias = -0.0008;
        gunes.shadow.normalBias = 0.02;
        sahne.add(gunes); sahne.add(gunes.target);
        lab.gunes = gunes;

        const top = toplayici();
        const secR = (liste) => liste[Math.floor(R() * liste.length)];
        const zeminKoy = (x, z, dis) => {
            const liste = (dis && tema.disZemin) || tema.zemin;
            if (liste.length) top.ekle(secR(liste), x, 0, z, 0, 1, false);
        };
        const yerlestir = (spec, x, z, golge) => {
            const adet = spec.adet || 1;
            const y = spec.y || 0;
            if (adet === 4) {
                [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(([ox, oz]) => {
                    top.ekle(spec, x + ox + (R() - 0.5) * 0.08, y, z + oz + (R() - 0.5) * 0.08, R() * Math.PI * 2, 0.9 + R() * 0.2, golge);
                });
            } else {
                const aci = spec.don ? Math.floor(R() * 4) * Math.PI / 2 : (spec.der ? 0 : R() * Math.PI * 2);
                top.ekle(spec, x, y, z, aci, spec.der ? 1 : 0.9 + R() * 0.2, golge);
            }
        };
        // Ada: labirentin altına tek büyük kum adası (kenarları dalgalı); dışı deniz
        const pay = tema.pay || PAY;
        let adaIci = null;
        if (tema.ada) {
            const aW = lab.sut * tema.ada.kat, aD = lab.sat * tema.ada.kat;
            top.ekle(Object.assign({}, tema.ada, { en: aW, der: aD }), 0, tema.ada.y || 0, 0, 0, 1, false);
            if (tema.ada.deniz) adaIci = (x, z) => (x / (aW * 0.38)) ** 2 + (z / (aD * 0.38)) ** 2 < 1;
        }
        // Dış şerit: zemin (ya da deniz) + seyrek süs
        for (let r = -pay; r < lab.sat + pay; r++) {
            for (let c = -pay; c < lab.sut + pay; c++) {
                const dis = r < 0 || c < 0 || r >= lab.sat || c >= lab.sut;
                if (!dis) continue;
                const x = kx(c), z = kz(r);
                if (adaIci) {
                    if (!adaIci(x, z)) { top.ekle(tema.su, x, -0.03, z, 0, 1, false); continue; }
                } else zeminKoy(x, z, true);
                if (R() < (tema.disOran || 0.32)) yerlestir(secR(tema.dis), x, z);
            }
        }
        // Labirent kareleri
        const buzlar = [];
        for (let r = 0; r < lab.sat; r++) {
            for (let c = 0; c < lab.sut; c++) {
                const ch = lab.harita[r][c];
                const x = kx(c), z = kz(r);
                if (ch === '~' || ch === '=') {
                    top.ekle(tema.su || SU, x, adaIci ? 0.004 : -0.02, z, 0, 1, false);
                    if (ch === '=') {
                        const a = acikKomsu(r, c);
                        // Modelin korkulukları doğu-batı uzanır: doğu-batı geçişte dönmez, kuzey-güney geçişte çeyrek döner (korkuluk yolu kesmez)
                        top.ekle(tema.kopru, x, -0.04, z, a.ew && !a.ns ? 0 : Math.PI / 2, 1);
                    }
                    continue;
                }
                if (ch === '_') { buzlar.push({ x, z }); top.ekle(tema.buz[(r + c) & 1], x, 0, z, 0, 1, false); continue; }
                zeminKoy(x, z, false);
                if (ch === '#') {
                    yerlestir(secR(tema.duvar), x, z);
                    if (tema.duvarUst && R() < tema.duvarUst.oran) {
                        const du = tema.duvarUst;
                        for (let j = 0; j < du.adet; j++) {
                            const ox = du.adet === 4 ? ((j & 1) ? 0.22 : -0.22) : (R() - 0.5) * 0.6;
                            const oz = du.adet === 4 ? ((j & 2) ? 0.22 : -0.22) : (R() - 0.5) * 0.6;
                            top.ekle(secR(du.liste), x + ox + (R() - 0.5) * 0.1, du.y, z + oz + (R() - 0.5) * 0.1, R() * 6.28, 0.85 + R() * 0.3);
                        }
                    }
                    if (tema.cit) {   // komşu duvara doğru çit (doğu ve güney: her bağlantı bir kez)
                        // (labirentin dışı da '#' sayılır: son satır ve sütundan dışarı çit çıkmaz)
                        if (c + 1 < lab.sut && kar(r, c + 1) === '#') top.ekle(tema.cit, x + 0.5, 0, z, 0, 1);
                        if (r + 1 < lab.sat && kar(r + 1, c) === '#') top.ekle(tema.cit, x, 0, z + 0.5, Math.PI / 2, 1);
                    }
                } else if (ch === 'o') {
                    if (tema.buz) buzlar.push({ x, z });
                    top.ekle(tema.buz ? tema.buz[(r + c) & 1] : tema.zemin[0], x, 0, z, 0, 1, false);
                    yerlestir(secR(tema.kaya || ORTAK.kaya), x, z);
                } else if (ch === '.' && tema.ic && R() < tema.ic.oran) {
                    const s = secR(tema.ic.liste);
                    top.ekle(s, x + (R() - 0.5) * 0.5, 0, z + (R() - 0.5) * 0.5, R() * 6.28, 0.85 + R() * 0.3, false);
                }
            }
        }
        const dunya = new T.Group();
        sahne.add(dunya);
        // Üstünde yürünen yüzeyler (silüet vermez): zemin, dış şerit, ada, su, köprü, buz
        const tabanlar = new Set([...tema.zemin, ...(tema.disZemin || []), tema.ada, tema.su || SU, tema.kopru, ...(tema.buz || [])]
            .filter(Boolean).map((sp) => sp.m));
        lab.yerler = top.yerler;
        await top.kur(dunya, tabanlar);
        if (buzlar.length) dunya.add(buzIsiltisi(buzlar));
        if (!canli()) return;

        // Eşyalar
        esyalar = [];
        kapiNesne = null; bayrakKilit = null;
        const meyveler = MEYVELER;
        const isler = [];
        for (let r = 0; r < lab.sat; r++) {
            for (let c = 0; c < lab.sut; c++) {
                const ch = lab.harita[r][c];
                const x = kx(c), z = kz(r), i = r * lab.sut + c;
                if (ch === '*') isler.push(tekNesne(ORTAK.yildiz, x, 0.28, z).then((g) => { if (!canli()) return; sahne.add(g); esyalar.push({ tur: 'yildiz', i, nesne: g, x, z }); }));
                else if (ch === 'a') isler.push(tekNesne(ORTAK.anahtar, x, 0.3, z, Math.PI / 4).then((g) => { if (!canli()) return; sahne.add(g); esyalar.push({ tur: 'anahtar', i, nesne: g, x, z }); }));
                else if (ch === 'm') {
                    const j = lab.k.meyveler.indexOf(i);
                    isler.push(tekNesne({ m: meyveler[j % meyveler.length], en: 0.56, kontur: 0.04, parilti: 0.44 }, x, 0.22, z).then((g) => { if (!canli()) return; sahne.add(g); esyalar.push({ tur: 'meyve', i, nesne: g, x, z, bit: 1 << j }); }));
                } else if (ch === 'F') {
                    isler.push(tekNesne(ORTAK.bayrak, x, 0, z).then((g) => { if (!canli()) return; sahne.add(g); lab.bayrak = g; }));
                    if (lab.k.meyveler.length) isler.push(tekNesne(ORTAK.kilit, x, 1.5, z).then((g) => { if (!canli()) return; sahne.add(g); bayrakKilit = g; }));
                } else if (ch === 'A') {
                    const a = acikKomsu(r, c);
                    const spec = tema.kapi || ORTAK.kapi;
                    const aci = a.ew && !a.ns ? Math.PI / 2 : 0;
                    isler.push(tekNesne(spec, x, 0, z, aci).then((g) => { if (!canli()) return;
                        sahne.add(g); kapiNesne = g; g.userData.spec = spec;
                        const ac = (g.userData.gltf.animations || []).find((a) => a.name === 'open');
                        if (ac && !spec.kalk) {
                            kapiKarisim = new T.AnimationMixer(g.userData.ic);
                            g.userData.acEylem = kapiKarisim.clipAction(ac);
                            g.userData.acEylem.setLoop(T.LoopOnce, 1);
                            g.userData.acEylem.clampWhenFinished = true;
                        }
                    }));
                    isler.push(tekNesne(ORTAK.kilit, x, 1.35, z).then((g) => { if (!canli()) return; sahne.add(g); lab.kapiKilit = g; }));
                } else if (ch === '1' || ch === '2') {
                    const spec = (tema.isik && tema.isik[ch]) || { m: 'space/gate_complex', en: 1, der: 0.5 };
                    const a = acikKomsu(r, c);
                    isler.push(tekNesne(spec, x, 0, z, a.ew && !a.ns ? Math.PI / 2 : 0).then((g) => { if (!canli()) return; sahne.add(g); esyalar.push({ tur: 'isik', i, nesne: g, x, z }); }));
                }
            }
        }
        await Promise.all(isler);
    }

    async function karakterKur(kid, benim) {
        const gltf = await yukle('cube-pets/' + kid);
        if (benim !== nesil || !sahne) return;
        if (karakter) sahne.remove(karakter);
        const T = THREE_;
        const ic = gltf.scene;              // tek oyuncu: modelin kendisi (klonlanmaz; animasyon düğümleri ona bağlı)
        ic.position.set(0, 0, 0); ic.rotation.set(0, 0, 0); ic.scale.set(1, 1, 1);
        ic.updateMatrixWorld(true);
        const kutu = gltf.userData.ldKutu || (gltf.userData.ldKutu = new T.Box3().setFromObject(ic));   // kontur eklenmeden ölçülür
        const b = new T.Vector3(); kutu.getSize(b);
        // Ölçek: gövde (tabanın KISA kenarı) 0,8 kare, boy en çok 0,95. Uzun kenar kuyruk / yüzgeç / kol içerir: ona göre
        // ölçeklenince tilki ve penguen tavşanın yarısı boyunda kalıyordu (kutu: tilki z 2,3 · penguen x 2,2 · tavşan 1,25 × 1,33).
        const s = Math.min(0.8 / Math.min(b.x, b.z), 0.95 / b.y);
        ic.scale.setScalar(s);
        ic.position.y = -kutu.min.y * s;
        if (!siluetMalzeme) {
            // Çıkış sRGB: renk doğrusal uzaya çevrilir (yoksa soluk lila çıkar ve karakterin kendi rengine karışır).
            // deri: iskeletli (skinned) modeller için ayrı malzeme (r128'de skinning malzeme bayrağıdır).
            const ayar = { color: new T.Color(0x6a4cff).convertSRGBToLinear(), depthWrite: false, depthFunc: T.GreaterDepth, fog: false };
            siluetMalzeme = { duz: new T.MeshBasicMaterial(ayar), deri: new T.MeshBasicMaterial(Object.assign({ skinning: true }, ayar)) };
        }
        const parcalar_ = [];
        ic.traverse((m) => { if (m.isMesh && !m.userData.ldSiluet) parcalar_.push(m); });
        parcalar_.forEach((m) => {
            m.castShadow = true; m.receiveShadow = false;
            m.renderOrder = SIRA_KARAKTER;
            if (m.userData.ldSiluetVar) return;
            let sil;
            if (m.isSkinnedMesh) {   // aynı iskelete bağlanır: canlandırmayla birlikte bükülür
                sil = new T.SkinnedMesh(m.geometry, siluetMalzeme.deri);
                sil.bind(m.skeleton, m.bindMatrix);
                sil.frustumCulled = m.frustumCulled;
            } else {
                sil = new T.Mesh(m.geometry, siluetMalzeme.duz);
            }
            sil.userData.ldSiluet = true;
            sil.renderOrder = SIRA_SILUET;
            sil.castShadow = false; sil.receiveShadow = false;
            m.add(sil);
            konturEkle(m, 0.045 / s);
            m.userData.ldSiluetVar = true;
        });
        karakter = new T.Group();
        karakter.add(ic);
        halka = new T.Group();       // karakterin yeri: beyaz daire + mor halka (kuş bakışında büyür)
        halka.position.y = 0.022;
        halka.add(daire(0, 0.47, 0xffffff, 'halkaIc'), daire(0.47, 0.54, 0x6a2bea, 'halkaDis'));
        karakter.add(halka);
        sahne.add(karakter);
        karisim = new T.AnimationMixer(ic);
        eylemler = {};
        gltf.animations.forEach((a) => { eylemler[a.name] = karisim.clipAction(a); });
        suankiEylem = null;
        eylem('idle');
        karakterId = kid;
        if (oy) karakter.position.set(oy.x, 0, oy.z);
    }
    function eylem(ad, tekSefer) {
        const e = eylemler[ad];
        if (!e || suankiEylem === e) return;
        e.reset();
        if (tekSefer) { e.setLoop(THREE_.LoopOnce, 1); e.clampWhenFinished = true; }
        e.play();
        if (suankiEylem) suankiEylem.crossFadeTo(e, 0.18, false);
        suankiEylem = e;
    }

    /* ───────── Oyun durumu ───────── */
    function oyuncuKur() {
        const S = lab.k.S;
        const r = (S / lab.sut) | 0, c = S % lab.sut;
        oy = {
            x: kx(c), z: kz(r), yon: 0, kare: S, oncekiKare: S,   // yon 0: kameraya dönük başlar (çocuk karakterinin yüzünü görür); yürüyünce yöne döner
            anahtar: false, kapiAcik: false, meyve: 0, yildiz: 0,
            kayma: null, isikKilit: -1, hareketli: false, adim: 0,
        };
        bitti = false;
        if (karakter) { karakter.position.set(oy.x, 0, oy.z); karakter.rotation.y = oy.yon; }
    }
    function tumMeyve() { return oy.meyve === (1 << lab.k.meyveler.length) - 1; }

    /* ───────── Hareket ───────── */
    function eksen(eks, d) {
        if (!d) return false;
        const T = eks === 'x';
        const yeni = (T ? oy.x : oy.z) + d;
        const on = yeni + (d > 0 ? YARI : -YARI);
        const ileri = T ? sutOf(on) : satOf(on);
        const yan0 = T ? satOf(oy.z - YARI + 1e-3) : sutOf(oy.x - YARI + 1e-3);
        const yan1 = T ? satOf(oy.z + YARI - 1e-3) : sutOf(oy.x + YARI - 1e-3);
        for (let s = yan0; s <= yan1; s++) {
            const r = T ? s : ileri, c = T ? ileri : s;
            if (engel(r, c)) {
                kapiDene(r, c);
                const sinir = (T ? kx(c) : kz(r)) + (d > 0 ? -0.5 - YARI - 1e-4 : 0.5 + YARI + 1e-4);
                if (T) oy.x = d > 0 ? Math.min(oy.x, sinir) : Math.max(oy.x, sinir);
                else oy.z = d > 0 ? Math.min(oy.z, sinir) : Math.max(oy.z, sinir);
                return true;
            }
        }
        if (T) oy.x = yeni; else oy.z = yeni;
        return false;
    }
    /** Köşe yardımı: asıl eksende takılınca, öndeki kare açıksa yan eksende o şeridin ortasına çek. */
    function koseYardim(eks, isaret, adim) {
        const T = eks === 'x';
        const yanKoord = T ? oy.z : oy.x;
        const serit = T ? satOf(yanKoord) : sutOf(yanKoord);
        const merkez = T ? kz(serit) : kx(serit);
        const fark = merkez - yanKoord;
        if (Math.abs(fark) < 1e-3) return;
        const simdi = T ? sutOf(oy.x) : satOf(oy.z);
        const r = T ? serit : simdi + isaret, c = T ? simdi + isaret : serit;
        if (engel(r, c)) return;
        const kay = Math.sign(fark) * Math.min(Math.abs(fark), adim);
        if (T) eksen('z', kay); else eksen('x', kay);
    }
    function kapiDene(r, c) {
        if (kar(r, c) !== 'A' || oy.kapiAcik) return;
        if (!oy.anahtar) {
            if (bilgi('Kapı kilitli. Önce altın anahtarı bul!')) { AudioManager.play('tap'); if (lab.kapiKilit) lab.kapiKilit.userData.salla = 0.6; }
            return;
        }
        oy.kapiAcik = true;
        AudioManager.play('success');
        if (lab.kapiKilit) { sahne.remove(lab.kapiKilit); lab.kapiKilit = null; }
        if (kapiNesne && kapiNesne.userData.acEylem) kapiNesne.userData.acEylem.reset().play();
        else if (kapiNesne) kapiNesne.userData.acilis = 0.0001;
        bilgi('Kapı açıldı!');
    }
    function girdiYonu() {
        let dx = 0, dz = 0;
        if (tuslar.has('sol')) dx -= 1;
        if (tuslar.has('sag')) dx += 1;
        if (tuslar.has('yukari')) dz -= 1;
        if (tuslar.has('asagi')) dz += 1;
        if (kol && kol.aktif) { dx += kol.dx; dz += kol.dz; }
        const u = Math.hypot(dx, dz);
        if (u < 0.18) return null;
        return { dx: dx / Math.max(u, 1), dz: dz / Math.max(u, 1), u: Math.min(u, 1) };
    }
    function kareMerkezi(i) { return { x: kx(i % lab.sut), z: kz((i / lab.sut) | 0) }; }
    function kaymaBaslat(dr, dc) {
        const r = satOf(oy.z), c = sutOf(oy.x);
        const nr = r + dr, nc = c + dc;
        kapiDene(nr, nc);
        if (engel(nr, nc)) return false;
        oy.kayma = { dr, dc, hedef: nr * lab.sut + nc };
        return true;
    }
    function kaymaAdim(dt) {
        const s = oy.kayma;
        let kalan = KAYMA_HIZ * dt;
        while (kalan > 0 && oy.kayma) {
            const h = kareMerkezi(s.hedef);
            const fx = h.x - oy.x, fz = h.z - oy.z;
            const d = Math.hypot(fx, fz);
            if (d > kalan) { oy.x += fx / d * kalan; oy.z += fz / d * kalan; kalan = 0; break; }
            oy.x = h.x; oy.z = h.z; kalan -= d;
            esyaDenetle();
            kareGirdi(s.hedef);
            if (!oy.kayma) break;
            const r = (s.hedef / lab.sut) | 0, c = s.hedef % lab.sut;
            const nr = r + s.dr, nc = c + s.dc;
            if (kar(r, c) !== '_' || engel(nr, nc)) { oy.kayma = null; break; }
            s.hedef = nr * lab.sut + nc;
        }
    }
    function guncelle(dt) {
        if (bitti || durum !== 'oyun') { oy.hareketli = false; return; }
        const onceX = oy.x, onceZ = oy.z;
        if (oy.kayma) {
            kaymaAdim(dt);
        } else {
            const g = girdiYonu();
            const kareSimdi = satOf(oy.z) * lab.sut + sutOf(oy.x);
            if (g && kar(satOf(oy.z), sutOf(oy.x)) === '_') {
                // Buzda dururken: baskın yönde kaymaya başla
                if (Math.abs(g.dx) > Math.abs(g.dz)) kaymaBaslat(0, Math.sign(g.dx));
                else kaymaBaslat(Math.sign(g.dz), 0);
            } else if (g) {
                const adim = HIZ * g.u * dt;
                const bx = eksen('x', g.dx * adim);
                const bz = eksen('z', g.dz * adim);
                const yardim = HIZ * dt;
                if (Math.abs(g.dx) >= Math.abs(g.dz) * 1.3 && Math.abs(g.dx) > 0.3) {
                    if (bx || Math.abs(g.dz) < 0.4) koseYardim('x', Math.sign(g.dx), bx ? yardim : yardim * 0.5);
                } else if (Math.abs(g.dz) >= Math.abs(g.dx) * 1.3 && Math.abs(g.dz) > 0.3) {
                    if (bz || Math.abs(g.dx) < 0.4) koseYardim('z', Math.sign(g.dz), bz ? yardim : yardim * 0.5);
                }
            }
            const kareYeni = satOf(oy.z) * lab.sut + sutOf(oy.x);
            if (kareYeni !== kareSimdi) {
                oy.oncekiKare = kareSimdi;
                kareGirdi(kareYeni, true);
            }
        }
        const hx = oy.x - onceX, hz = oy.z - onceZ;
        const v = Math.hypot(hx, hz) / Math.max(dt, 1e-4);
        oy.hareketli = v > 0.4;
        if (v > 0.4) oy.yon = Math.atan2(hx, hz);
        esyaDenetle();
    }
    /** Oyuncunun merkezi yeni bir kareye girdi (yürüyerek ya da kayarak). */
    function kareGirdi(i, yuruyerek) {
        oy.kare = i;
        oy.adim++;
        const r = (i / lab.sut) | 0, c = i % lab.sut;
        const ch = lab.harita[r][c];
        if (oy.isikKilit >= 0 && i !== oy.isikKilit) oy.isikKilit = -1;
        if (yuruyerek && ch === '_' && !oy.kayma) {
            const or_ = (oy.oncekiKare / lab.sut) | 0, oc = oy.oncekiKare % lab.sut;
            let dr = r - or_, dc = c - oc;
            if (dr && dc) { if (Math.abs(oy.x - kx(c)) > Math.abs(oy.z - kz(r))) dr = 0; else dc = 0; }
            if (dr || dc) {
                // şeridin ortasına otur, girdiğin yönde kaymaya başla
                if (dr) oy.x = kx(c); else oy.z = kz(r);
                oy.kayma = { dr: Math.sign(dr), dc: Math.sign(dc), hedef: i };
            }
        }
        if (lab.k.esler.has(i) && oy.isikKilit !== i) {
            const es = lab.k.esler.get(i);
            const m = kareMerkezi(es);
            oy.x = m.x; oy.z = m.z; oy.kayma = null;
            oy.kare = es; oy.isikKilit = es;
            AudioManager.play('whoosh');
            if (karakter) karakter.position.set(oy.x, 0, oy.z);
            kamAni();
        }
        if (i === lab.k.F || oy.kare === lab.k.F) bayrakDenetle();
    }
    function bayrakDenetle() {
        if (bitti) return;
        if (!tumMeyve()) {
            const kalan = lab.k.meyveler.length - meyveSay();
            bilgi('Önce bütün meyveleri topla! (' + kalan + ' kaldı)');
            return;
        }
        bitir();
    }
    function meyveSay() { let n = 0, m = oy.meyve; while (m) { n += m & 1; m >>= 1; } return n; }
    function esyaDenetle() {
        for (const e of esyalar) {
            if (e.alindi || e.tur === 'isik') continue;
            if (Math.hypot(e.x - oy.x, e.z - oy.z) > TOPLA_R) continue;
            e.alindi = true;
            e.cikis = 0.0001;
            ekrandaKutla(e);
            if (e.tur === 'yildiz') { oy.yildiz++; AudioManager.play('star'); }
            else if (e.tur === 'anahtar') { oy.anahtar = true; AudioManager.play('success'); bilgi('Anahtarı buldun! Şimdi kapıya git.'); }
            else if (e.tur === 'meyve') {
                oy.meyve |= e.bit; AudioManager.play('pop');
                if (tumMeyve()) { bilgi('Bütün meyveler tamam! Bayrağa koş!'); if (bayrakKilit) bayrakKilit.userData.cikis = 0.0001; }
            }
            hudYaz();
        }
    }
    function ekrandaKutla(e) {
        if (typeof Particles === 'undefined' || !renderer) return;
        const v = new THREE_.Vector3(e.x, 0.5, e.z).project(kamera);
        const kutu = renderer.domElement.getBoundingClientRect();
        const x = kutu.left + (v.x + 1) / 2 * kutu.width, y = kutu.top + (1 - v.y) / 2 * kutu.height;
        try { if (e.tur === 'yildiz') Particles.stars(x, y, 10); else Particles.sparkle(x, y, 12); } catch (_) { /* süs */ }
    }
    function bitir() {
        bitti = true;
        durum = 'bitti';
        kok.dataset.durum = 'bitti';
        kok.dataset.bitti = '1';
        const yildiz = Math.max(1, oy.yildiz);
        // Yıldız bayrak ânında yazılır (kutlama sürerken eve dönen çocuk kaybetmesin); motorun onComplete kaydı aynı sayıyı yeniden yazmaz
        try { siraTasi(); Progress.setLevelStars(id, seviye, yildiz); } catch (e) { console.warn('[LabirentDunyasi] kayıt', e); }
        eylem('dance');
        try { if (typeof Particles !== 'undefined') Particles.celebrate(); } catch (_) { /* süs */ }
        const benim = nesil;
        setTimeout(() => { if (benim === nesil && cb && cb.onComplete) cb.onComplete(yildiz); }, azHareket ? 600 : 1800);
    }

    /* ───────── İpucu ───────── */
    /** Yere yatık ok: hazır yön tabelasının direği atılır, kalan ok yukarı döner; altında aynı biçimin şişmişi (beyaz kenar). */
    async function okHazirla() {
        if (okParca) return okParca;
        const g = parcalar(await yukle(ORTAK.ok.m)).liste[0].g.toNonIndexed(), P = g.attributes.position.array, tut = [];
        for (let i = 0; i < P.length; i += 9) if (Math.max(Math.abs(P[i]), Math.abs(P[i + 3]), Math.abs(P[i + 6])) > 0.07) for (let j = 0; j < 9; j++) tut.push(P[i + j]);
        const d = new THREE_.BufferGeometry();
        d.setAttribute('position', new THREE_.BufferAttribute(new Float32Array(tut), 3));
        d.rotateX(-Math.PI / 2);
        d.center();
        d.computeBoundingBox();
        const k = ORTAK.ok.en / (d.boundingBox.max.x - d.boundingBox.min.x);
        d.scale(k, k * 0.15, k);
        d.computeVertexNormals();
        const ust = { depthTest: false, depthWrite: false };
        okParca = { ic: d, dis: sisir(d, ORTAK.ok.kontur), mor: duzRenk(ORTAK.ok.renk, ust), beyaz: duzRenk(0xffffff, ust) };
        return okParca;
    }
    function okKur(o, x, z, aci) {
        const g = new THREE_.Group();
        [[o.dis, o.beyaz, SIRA_OK], [o.ic, o.mor, SIRA_OK + 0.1]].forEach(([geo, mat, sira]) => { const m = new THREE_.Mesh(geo, mat); m.renderOrder = sira; g.add(m); });
        g.position.set(x, 0.05, z);
        g.rotation.y = aci;
        return g;
    }
    async function ipucu() {
        if (durum !== 'oyun' || bitti) return;
        ipucuTemizle();
        const yol = K.yolBul(lab.k, { i: oy.kare, an: oy.anahtar, ka: oy.kapiAcik, me: oy.meyve });
        if (!yol.length) return;
        AudioManager.play('tap');
        let onceki = oy.kare;
        const benim = nesil, nesneler = [], o = await okHazirla();
        if (benim !== nesil || !sahne || !oy) return;
        for (let j = 0; j < Math.min(yol.length, 8); j++) {
            const i = yol[j];
            const pr = (onceki / lab.sut) | 0, pc = onceki % lab.sut, r = (i / lab.sut) | 0, c = i % lab.sut;
            if (Math.abs(pr - r) + Math.abs(pc - c) !== 1) break;   // ışınlanma sıçraması: oklar burada biter
            const aci = Math.atan2(c - pc, r - pr) - Math.PI / 2;   // ok modeli +x'e bakar
            nesneler.push(okKur(o, kx(c), kz(r), aci));
            onceki = i;
        }
        ipucuTemizle();
        ipucuNesneler = nesneler;
        ipucuNesneler.forEach((g, j) => { g.userData.gecikme = j * 0.08; g.scale.setScalar(0.001); sahne.add(g); });
        ipucuBitis = saat + 4.5;
    }
    function ipucuTemizle() { ipucuNesneler.forEach((g) => sahne && sahne.remove(g)); ipucuNesneler = []; }

    /* ───────── Kamera ───────── */
    /** Kuş bakışında labirentin sığacağı boş alan: üst göstergenin ve düğmelerin dışında kalan, haritayı en büyük gösteren dikdörtgen (px). */
    function alanOlc() {
        kamAlan = null;
        if (!kok || !lab || kamKip !== 'kus') return;
        const w = kok.clientWidth, h = kok.clientHeight, K0 = kok.getBoundingClientRect();
        const kutu = (sec) => {
            const l = [...kok.querySelectorAll(sec)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
            return l.length ? { sol: Math.min(...l.map((r) => r.left)) - K0.left, ust: Math.min(...l.map((r) => r.top)) - K0.top, sag: Math.max(...l.map((r) => r.right)) - K0.left, alt: Math.max(...l.map((r) => r.bottom)) - K0.top } : null;
        };
        const g = kutu('.ld-ust > span'), d = kutu('.ld-dugmeler button');
        let en = 0;
        for (const ustten of [true, false]) for (const alttan of [true, false]) {
            const a = { x0: 0, y0: 0, x1: w, y1: h };
            if (g) { if (ustten) a.y0 = g.alt + 4; else a.x0 = g.sag + 4; }
            if (d) { if (alttan) a.y1 = d.ust - 4; else a.x1 = d.sol - 4; }
            const olcek = Math.min((a.x1 - a.x0) / lab.sut, (a.y1 - a.y0) / lab.sat);
            if (olcek > en) { en = olcek; kamAlan = a; }
        }
    }
    function kamOlc() {
        const w = kok.clientWidth || 1, h = kok.clientHeight || 1;
        const asp = w / h;
        const t = Math.tan(THREE_.MathUtils.degToRad(kamera.fov / 2)) * 2;
        if (kamKip === 'oyun') {
            kamEgim = THREE_.MathUtils.degToRad(lab.tema.oyunEgim || 60);
            kamUzak = THREE_.MathUtils.clamp(Math.max(9.5 / (t * asp), 7.5 / t), 7, 20);
        } else {
            kamEgim = THREE_.MathUtils.degToRad((lab.tema.kusEgim) || 76);
            const genis = lab.sut + 0.8, derin = lab.sat + 1.5;
            const a = kamAlan || { x0: 0, y0: 0, x1: w, y1: h };
            kamUzak = Math.max(genis / (t * asp * (a.x1 - a.x0) / w) + lab.sat / 2 * Math.cos(kamEgim), derin / (t * (a.y1 - a.y0) / h) * 1.02);   // yakın (alt) kenar daha geniş görünür
        }
    }
    /** Görüntünün ortası boş alanın ortasına kayar (kamera açısı değişmeden). */
    function kamKaydir(oran) {
        const w = kok.clientWidth || 1, h = kok.clientHeight || 1;
        const hx = kamAlan ? (w - kamAlan.x0 - kamAlan.x1) / 2 : 0, hy = kamAlan ? (h - kamAlan.y0 - kamAlan.y1) / 2 : 0;
        kamKay.x += (hx - kamKay.x) * oran;
        kamKay.y += (hy - kamKay.y) * oran;
        if (Math.abs(kamKay.x) + Math.abs(kamKay.y) > 0.5) kamera.setViewOffset(w, h, kamKay.x, kamKay.y, w, h);
        else if (kamera.view && kamera.view.enabled) kamera.clearViewOffset();
    }
    function kamHedefi() {
        if (kamKip === 'oyun' && oy) return new THREE_.Vector3(oy.x, 0, oy.z - 0.6);
        return new THREE_.Vector3(0, 0, 0.4);
    }
    function kamAni() { kamYerlestir(1); }
    function kamYerlestir(oran) {
        if (kamKip !== 'kus') kamAlan = null;
        kamOlc();
        kamKaydir(oran);
        const h = kamHedefi();
        if (!kamHedef) kamHedef = h.clone();
        kamHedef.lerp(h, oran);
        const hedefKonum = new THREE_.Vector3(kamHedef.x, Math.sin(kamEgim) * kamUzak, kamHedef.z + Math.cos(kamEgim) * kamUzak);
        if (oran >= 1) kamera.position.copy(hedefKonum); else kamera.position.lerp(hedefKonum, oran);
        kamera.lookAt(kamHedef);
        // Gölge kamerası oyuncuyu izler
        if (lab && lab.gunes) {
            lab.gunes.position.set(kamHedef.x - 6, 14, kamHedef.z + 8);
            lab.gunes.target.position.copy(kamHedef);
            const g = lab.gunes.shadow.camera;
            const yar = kamKip === 'oyun' ? 11 : Math.max(lab.sat, lab.sut) * 0.75;
            if (g.right !== yar) { g.left = -yar; g.right = yar; g.top = yar; g.bottom = -yar; g.updateProjectionMatrix(); }
        }
    }

    /* ───────── Döngü ───────── */
    let sonZaman = 0;
    function dongu(simdi) {
        rafNo = requestAnimationFrame(dongu);
        const dt = Math.min(0.05, sonZaman ? (simdi - sonZaman) / 1000 : 0.016) * hizCarpani;
        sonZaman = simdi;
        if (!elleSaat) adimla(dt);
        if (sahne && kamera) renderer.render(sahne, kamera);
    }
    function adimla(dt) {
        saat += dt;
        if (oy && lab) {
            const adim = Math.max(1, Math.ceil(dt / 0.02));
            for (let j = 0; j < adim; j++) guncelle(dt / adim);
        }
        if (karakter && oy) {
            karakter.position.set(oy.x, 0, oy.z);
            let fark = oy.yon - karakter.rotation.y;
            fark = Math.atan2(Math.sin(fark), Math.cos(fark));
            karakter.rotation.y += fark * Math.min(1, dt * 14);
            if (!bitti) eylem(oy.kayma ? 'idle' : oy.hareketli ? 'walk' : 'idle');
        }
        if (karisim) karisim.update(dt);
        if (kapiKarisim) kapiKarisim.update(dt);
        // Eşya canlandırma
        for (const e of esyalar) {
            const g = e.nesne;
            if (e.tur === 'isik') continue;
            if (g.userData.yatik) {   // yüzü hep çocuğa dönük: tam dönmez, sağa sola salınır
                if (!azHareket) { g.userData.yatik.rotation.y = Math.sin(saat * 2.2 + e.i) * 0.42; g.userData.yatik.rotation.z = Math.sin(saat * 1.7 + e.i) * 0.1; }
            } else if (!azHareket) { g.rotation.y += dt * 1.6; g.userData.ic.position.y = g.userData.y0 == null ? (g.userData.y0 = g.userData.ic.position.y) : g.userData.y0 + Math.sin(saat * 3 + e.i) * 0.05; }
            if (e.cikis) {
                e.cikis += dt * 3;
                const s = Math.max(0, 1 - e.cikis);
                g.scale.setScalar(s); g.position.y += dt * 1.5;
                if (s <= 0) { sahne.remove(g); e.cikis = null; }
            }
        }
        if (bayrakKilit) {
            if (!azHareket) bayrakKilit.userData.yatik.rotation.y = Math.sin(saat * 2) * 0.35;
            if (bayrakKilit.userData.cikis) {
                bayrakKilit.userData.cikis += dt * 2.5;
                bayrakKilit.scale.setScalar(Math.max(0, 1 - bayrakKilit.userData.cikis));
                if (bayrakKilit.userData.cikis >= 1) { sahne.remove(bayrakKilit); bayrakKilit = null; }
            }
        }
        if (lab && lab.kapiKilit) {
            const kl = lab.kapiKilit.userData;
            if (kl.salla > 0) { kl.salla -= dt; kl.yatik.rotation.z = kl.salla > 0 ? Math.sin(kl.salla * 40) * 0.35 * kl.salla : 0; }   // kapalı kapıya dayanınca kilit sallanır
            else if (!azHareket) kl.yatik.rotation.y = Math.sin(saat * 2) * 0.35;
        }
        if (lab && lab.bayrak) bayrakYatir(azHareket ? 1 : Math.min(1, dt * 8));
        if (halka) {
            const b = kamKip === 'kus' ? 1.5 + (azHareket ? 0 : Math.sin(saat * 4) * 0.2) : 1;
            halka.scale.setScalar(halka.scale.x + (b - halka.scale.x) * Math.min(1, dt * 8));
            if (oy) halka.position.y = kar(satOf(oy.z), sutOf(oy.x)) === '=' ? 0.17 : 0.022;   // köprüde döşemenin üstünde
        }
        if (kapiNesne && kapiNesne.userData.acilis) {
            const u = Math.min(1, kapiNesne.userData.acilis += dt * 1.8);
            const spec = kapiNesne.userData.spec;
            if (kapiNesne.userData.icY0 == null) kapiNesne.userData.icY0 = kapiNesne.userData.ic.position.y;
            if (spec.kalk) kapiNesne.userData.ic.position.y = kapiNesne.userData.icY0 + u * 1.1;   // kale ızgarası yukarı kalkar
            else kapiNesne.userData.ic.position.y = kapiNesne.userData.icY0 - u * 1.2;            // animasyonsuz kapı yere iner
            if (u >= 1) kapiNesne.userData.acilis = 0;
        }
        if (ipucuNesneler.length) {
            ipucuNesneler.forEach((g) => {
                const t = saat - (ipucuBitis - 4.5) - g.userData.gecikme;
                const s = saat > ipucuBitis - 0.4 ? Math.max(0, (ipucuBitis - saat) / 0.4) : Math.min(1, Math.max(0, t * 4));
                g.scale.setScalar(Math.max(0.001, s * (azHareket ? 1 : 1 + Math.sin(saat * 6 - g.userData.gecikme * 12) * 0.08)));   // dalga yol boyunca ilerler
            });
            if (saat > ipucuBitis) ipucuTemizle();
        }
        if (kamera && lab) kamYerlestir(azHareket ? 1 : 1 - Math.exp(-dt * 5));
    }

    /** Bayrak biraz geriye yatık durur (kumaşı kameraya döner); Kuş Bakışı'nda ayrıca büyür, duvarların üstüne kalkar ve tam yatar:
        tepeden bakınca ince bir çubuk kalıyordu (telefonda bir kare 12 px). */
    function bayrakYatir(oran) {
        const u = lab.bayrak.userData;
        u.harita = (u.harita || 0) + ((kamKip === 'kus' ? 1 : 0) - (u.harita || 0)) * oran;
        lab.bayrak.scale.setScalar(1 + 0.5 * u.harita);
        u.yatik.position.set(0.22 * u.harita, u.yari + 0.5 * u.harita, 0);
        u.yatik.rotation.x = -0.5 - 0.5 * u.harita;
        if (bayrakKilit) { bayrakKilit.position.y = 1.5 + 0.6 * u.harita; bayrakKilit.position.z = lab.bayrak.position.z + 0.5 * u.harita; }   // kilit kumaşı örtmesin
    }

    /* ───────── Arayüz ───────── */
    const BASTAN = 'Baştan başla';
    let hud = null, pano = null, bilgiKutu = null;
    function arayuzKur() {
        kok.innerHTML = '';
        const sahneKutu = el('div', 'ld-sahne');
        kok.appendChild(sahneKutu);
        hud = el('div', 'ld-ust');
        kok.appendChild(hud);
        const dugmeler = el('div', 'ld-dugmeler');
        const dugme = (sinif, ad, ikonAd, fn) => {
            const b = el('button', 'ld-dugme ' + sinif);
            b.type = 'button';
            b.appendChild(ikon(ikonAd));
            b.appendChild(el('span', 'ld-dugme-ad', ad));
            b.addEventListener('click', fn);
            dugmeler.appendChild(b);
            return b;
        };
        dugme('ld-kus', 'Kuş Bakışı', 'kus', kusBakisi).setAttribute('aria-pressed', 'false');
        dugme('ld-ipucu', 'İpucu', 'ipucu', ipucu);
        dugme('ld-bastan', BASTAN, 'bastan', bastanIste);
        dugme('ld-menu', 'Menü', 'menu', () => panoTanitim());
        kok.appendChild(dugmeler);
        kolNesne = el('div', 'ld-kol');
        kolNesne.appendChild(el('div', 'ld-kol-top'));
        kolNesne.setAttribute('aria-hidden', 'true');
        kok.appendChild(kolNesne);
        bilgiKutu = el('div', 'ld-bilgi');
        bilgiKutu.setAttribute('role', 'status');
        bilgiKutu.setAttribute('aria-live', 'polite');
        kok.appendChild(bilgiKutu);
        pano = el('div', 'ld-pano');
        kok.appendChild(pano);
    }
    function hudYaz() {
        if (!hud || !lab) return;
        hud.innerHTML = '';
        hud.appendChild(el('span', 'ld-ad', seviye + '. ' + lab.L.ad));
        const ys = el('span', 'ld-yildizlar');
        ys.setAttribute('aria-label', 'Yıldız: ' + oy.yildiz + ' / 3');
        for (let j = 0; j < 3; j++) {
            const img = el('img', 'ld-yildiz' + (j < oy.yildiz ? ' alindi' : ''));
            img.src = 'assets/images/ui/yildiz.svg'; img.alt = ''; img.setAttribute('aria-hidden', 'true');
            ys.appendChild(img);
        }
        hud.appendChild(ys);
        if (lab.k.anahtar != null) {
            const a = el('span', 'ld-anahtar' + (oy.anahtar ? ' alindi' : ''));
            a.appendChild(ikon('anahtar'));
            a.setAttribute('aria-label', oy.anahtar ? 'Anahtar sende' : 'Anahtar bulunmadı');
            hud.appendChild(a);
        }
        if (lab.k.meyveler.length) {
            const m = el('span', 'ld-meyve');
            m.appendChild(ikon('meyve'));
            m.appendChild(el('span', '', meyveSay() + ' / ' + lab.k.meyveler.length));
            m.setAttribute('aria-label', 'Meyve: ' + meyveSay() + ' / ' + lab.k.meyveler.length);
            hud.appendChild(m);
        }
        kok.dataset.yildiz = String(oy.yildiz);
    }
    /** Kısa söz. Aynı söz üst üste gösterilmez; gösterildiyse true döner. */
    function bilgi(metin, sure) {
        if (!bilgiKutu) return false;
        if (metin === sonBilgi && saat - bilgiZaman < 3) return false;
        sonBilgi = metin; bilgiZaman = saat;
        bilgiKutu.textContent = metin;
        bilgiKutu.classList.add('acik');
        clearTimeout(bilgiSayac);
        bilgiSayac = setTimeout(() => { if (bilgiKutu) bilgiKutu.classList.remove('acik'); }, sure || 2800);
        return true;
    }
    /* Baştan başla: turda ilerleme varsa önce sorar (İpucu'nun hemen yanında; yanlış dokunuş yıldızları siliyordu) */
    function bastanIste() {
        if (durum !== 'oyun' || bitti) return;
        const ilerledi = oy.yildiz || oy.anahtar || oy.meyve || oy.kapiAcik || oy.adim > 3;
        if (ilerledi && !bastanSoru) {
            AudioManager.play('tap');
            bastanSor(true);
            bilgi('Başa dönersin, topladıkların sıfırlanır. Eminsen bir daha bas!', 4000);
            return;
        }
        if (bastanSoru && performance.now() - bastanSoru < 450) return;   // çift dokunuş onay sayılmaz
        bastanSor(false);
        yenidenBaslat();
    }
    function bastanSor(sor) {
        clearTimeout(bastanSayac);
        bastanSoru = sor ? performance.now() : 0;
        const b = kok && kok.querySelector('.ld-bastan');
        if (!b) return;
        b.classList.toggle('ld-soru', sor);
        b.querySelector('.ld-dugme-ad').textContent = sor ? 'Emin misin?' : BASTAN;
        if (sor) bastanSayac = setTimeout(() => bastanSor(false), 4000);
    }
    function kusBakisi() {
        if (durum !== 'oyun') return;
        kamKip = kamKip === 'oyun' ? 'kus' : 'oyun';
        alanOlc();
        const b = kok.querySelector('.ld-kus');
        if (b) b.setAttribute('aria-pressed', kamKip === 'kus' ? 'true' : 'false');
        AudioManager.play('tap');
    }

    function panoTemizle() { pano.innerHTML = ''; pano.classList.remove('acik'); }
    function panoYukleniyor(metin) {
        pano.innerHTML = '';
        pano.classList.add('acik');
        const k = el('div', 'ld-kart ld-yukleniyor');
        k.appendChild(el('div', 'ld-donen'));
        k.appendChild(el('p', '', metin || 'Labirent hazırlanıyor…'));
        pano.appendChild(k);
    }
    function panoHata(metin) {
        pano.innerHTML = '';
        pano.classList.add('acik');
        const k = el('div', 'ld-kart');
        k.appendChild(el('h2', 'ld-baslik', 'Bir sorun oldu'));
        k.appendChild(el('p', 'ld-yonerge', metin));
        const b = el('button', 'ld-jole ld-basla', 'Tekrar dene');
        b.type = 'button';
        b.addEventListener('click', () => seviyeAc(seviye));
        k.appendChild(b);
        pano.appendChild(k);
    }
    const TANITIM_MS = 6000;      // önceki labirent bitince gelen seviyede yönerge bu kadar durur, sonra kendi başlar
    function panoTanitim() {
        if (durum === 'yukleniyor') return;
        durum = 'tanitim';
        kok.dataset.durum = 'tanitim';
        kamKip = 'tanitim';
        tuslar.clear();
        bastanSor(false);
        pano.innerHTML = '';
        pano.classList.add('acik');
        const k = el('div', 'ld-kart ld-tanitim');
        k.setAttribute('role', 'dialog');
        k.setAttribute('aria-labelledby', 'ld-baslik');
        const ust = el('div', 'ld-kart-ust');
        const kb = el('button', 'ld-karakter-dugme ld-jole');
        kb.type = 'button';
        const kimg = el('img');
        kimg.src = KOK + 'cube-pets/Previews/' + karakterId + '.png'; kimg.alt = '';
        kb.appendChild(kimg);
        kb.appendChild(el('span', '', (KARAKTERLER.find((x) => x.id === karakterId) || KARAKTERLER[0]).ad));
        kb.setAttribute('aria-label', 'Karakterini değiştir');
        kb.addEventListener('click', panoKarakter);
        const bas = el('h2', 'ld-baslik', seviye + '. ' + lab.L.ad);
        bas.id = 'ld-baslik';
        ust.appendChild(bas);
        ust.appendChild(kb);
        k.appendChild(ust);
        k.appendChild(el('p', 'ld-yonerge', lab.L.yonerge));
        const cipler = el('div', 'ld-cipler');
        cipler.setAttribute('role', 'group');
        cipler.setAttribute('aria-label', 'Labirent seç');
        levels.forEach((lv, j) => {
            const n = j + 1;
            const c = el('button', 'ld-cip ld-jole');
            c.type = 'button';
            c.dataset.seviye = String(n);
            c.setAttribute('aria-pressed', n === seviye ? 'true' : 'false');
            c.setAttribute('aria-label', n + '. ' + lv.ad);
            c.title = lv.ad;
            c.appendChild(el('span', 'ld-cip-no', String(n)));
            const y = (typeof Progress !== 'undefined' && Progress.getLevelStars) ? Progress.getLevelStars(id, n) : 0;
            const yy = el('span', 'ld-cip-yildiz');
            for (let s = 0; s < 3; s++) yy.appendChild(el('i', s < y ? 'dolu' : ''));
            c.appendChild(yy);
            c.addEventListener('click', () => {
                if (n === seviye) return;
                AudioManager.play('tap');
                if (cb && cb.onLevelPick) cb.onLevelPick(n);
                seviyeAc(n);
            });
            cipler.appendChild(c);
        });
        k.appendChild(cipler);
        const b = el('button', 'ld-jole ld-basla');
        b.type = 'button';
        b.appendChild(ikon('oyna'));
        b.appendChild(el('span', '', 'Başla'));
        b.addEventListener('click', basla);
        k.appendChild(b);
        pano.appendChild(k);
        setTimeout(() => { if (b.isConnected) b.focus({ preventScroll: true }); }, 50);
        // Bir kez: çocuk karakter ya da başka labirent seçmeye girerse (pano yeniden kurulur) artık beklenir
        if (cb && cb.otomatik) {
            cb.otomatik = false;
            setTimeout(() => { if (b.isConnected) basla(); }, TANITIM_MS);
        }
    }
    function panoKarakter() {
        pano.innerHTML = '';
        pano.classList.add('acik');
        const k = el('div', 'ld-kart');
        k.setAttribute('role', 'dialog');
        k.setAttribute('aria-labelledby', 'ld-kb');
        const bas = el('h2', 'ld-baslik', 'Karakterini seç');
        bas.id = 'ld-kb';
        k.appendChild(bas);
        const izgara = el('div', 'ld-karakterler');
        KARAKTERLER.forEach((ka) => {
            const b = el('button', 'ld-karakter ld-jole');
            b.type = 'button';
            b.dataset.karakter = ka.id;
            b.setAttribute('aria-pressed', ka.id === karakterId ? 'true' : 'false');
            const img = el('img');
            img.src = KOK + 'cube-pets/Previews/' + ka.id + '.png'; img.alt = '';
            b.appendChild(img);
            b.appendChild(el('span', '', ka.ad));
            b.addEventListener('click', async () => {
                AudioManager.play('tap');
                try { Progress.saveSetting(AYAR_KARAKTER, ka.id); } catch (_) { /* kayıt isteğe bağlı */ }
                const benim = nesil;
                panoYukleniyor('Karakter geliyor…');
                try { await karakterKur(ka.id, benim); } catch (e) { if (benim === nesil) console.error('[LabirentDunyasi]', e); }
                if (benim === nesil) { durum = 'tanitim'; panoTanitim(); }
            });
            izgara.appendChild(b);
        });
        k.appendChild(izgara);
        pano.appendChild(k);
        const secili = izgara.querySelector('[aria-pressed="true"]');
        if (secili) secili.focus({ preventScroll: true });
    }
    function basla() {
        if (durum !== 'tanitim') return;
        AudioManager.play('tap');
        panoTemizle();
        durum = 'oyun';
        kok.dataset.durum = 'oyun';
        kamKip = 'oyun';
        const b = kok.querySelector('.ld-kus');
        if (b) b.setAttribute('aria-pressed', 'false');
        sahneOdak();
    }
    function sahneOdak() { if (renderer) renderer.domElement.focus({ preventScroll: true }); }

    /* ───────── Girdi ───────── */
    const TUS = { ArrowLeft: 'sol', ArrowRight: 'sag', ArrowUp: 'yukari', ArrowDown: 'asagi', KeyA: 'sol', KeyD: 'sag', KeyW: 'yukari', KeyS: 'asagi' };
    function tusAl(e) {
        return TUS[e.key] || TUS[e.code] || null;
    }
    function girdiDinle() {
        tusDinleyici = (e) => {
            if (document.querySelector('dialog[open]')) return;
            const h = e.target;
            if (h && (h.tagName === 'INPUT' || h.tagName === 'TEXTAREA' || h.isContentEditable)) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const t = tusAl(e);
            if (t) {
                e.preventDefault();
                if (durum === 'tanitim' && !e.repeat && !(h && h.closest && h.closest('.ld-cipler, .ld-karakterler'))) basla();
                tuslar.add(t);
            } else if ((e.key === 'Enter' || e.key === ' ') && durum === 'tanitim' && !(h && h.closest && h.closest('button'))) {
                e.preventDefault(); basla();
            } else if (durum === 'oyun' && !e.repeat) {
                if (e.key === 'h' || e.key === 'H' || e.key === 'i' || e.key === 'İ') ipucu();
                else if (e.key === 'm' || e.key === 'M' || e.key === 'k' || e.key === 'K') kusBakisi();
            }
        };
        tusBirakDinleyici = (e) => { const t = tusAl(e); if (t) tuslar.delete(t); };
        document.addEventListener('keydown', tusDinleyici);
        document.addEventListener('keyup', tusBirakDinleyici);
        window.addEventListener('blur', tuslariBirak);
        const alan = renderer.domElement;
        alan.addEventListener('pointerdown', kolBasla);
        alan.addEventListener('pointermove', kolSurukle);
        alan.addEventListener('pointerup', kolBitir);
        alan.addEventListener('pointercancel', kolBitir);
        alan.addEventListener('lostpointercapture', kolBitir);
        kok.addEventListener('contextmenu', (e) => e.preventDefault());   // uzun basınca menü açılıp yürüyüşü kesmesin
        dugmeDinle('addEventListener');
    }
    function dugmeDinle(is) {
        for (const tur of ['pointerdown', 'pointerup', 'pointercancel']) document[is](tur, dugmeParmak, true);
        document[is]('click', ikizTik, true);
    }
    /* Düğmeye dokunuş. Tarayıcı "click"i yalnız ekranda tek parmak varken yollar; bir parmak dururken ya da yürütürken öteki elle basılan
       düğmenin tıkını oyun üretir. Tek parmak, fare ve klavye tarayıcının kendi tıkıyla çalışır. */
    const DINLENEN = 3000;    // ms: düğmenin üstünde bundan uzun kalan parmak basmıyor, orada dinleniyor (tableti tutan başparmak)
    const basanlar = new Map();   // pointerId → { d: üstüne bastığı oyun düğmesi, t, cok: o sırada ekranda başka parmak da var }
    let uretilen = null;      // oyunun ürettiği son tıkın yeri ve ânı
    function dugmeParmak(e) {
        if (e.pointerType === 'mouse') return;
        if (e.type === 'pointerdown') {
            const d = kok.contains(e.target) ? e.target.closest('button') : null;
            if (d) d.classList.add('ld-basili');
            basanlar.forEach((q) => { q.cok = true; });
            basanlar.set(e.pointerId, { d, t: e.timeStamp, cok: basanlar.size > 0 || !e.isPrimary });
            return;
        }
        const q = basanlar.get(e.pointerId);
        basanlar.delete(e.pointerId);
        if (!q || !q.d) return;
        q.d.classList.remove('ld-basili');
        if (e.type !== 'pointerup' || !q.cok || e.timeStamp - q.t > DINLENEN || !q.d.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
        basanlar.forEach((o) => { if (o.d === q.d) o.d = null; });   // iki parmakla aynı düğme: tek basış
        uretilen = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        q.d.click();
    }
    /** Tarayıcı aynı dokunuş için kendi tıkını da yollarsa iki kez sayılmaz. */
    function ikizTik(e) {
        if (e.isTrusted && uretilen && e.timeStamp - uretilen.t < 400 && Math.hypot(e.clientX - uretilen.x, e.clientY - uretilen.y) < 24) { e.stopImmediatePropagation(); e.preventDefault(); }
    }
    function tuslariBirak() { tuslar.clear(); parmaklar.clear(); if (kol) kolBirak(); }
    /* Sürükleme kolu. Her parmak kendi kimliğiyle izlenir; kolu tek parmak tutar. Duran parmak (tableti tutan başparmak) kolu
       tutuyorsa yeni basan ya da sürüklenen parmak devralır; kolu tutan kalkınca kalan parmak sürdürür. */
    const KOL_R = 46, DURAN = 16;   // px: kolun yarıçapı; bundan az kıpırdamış parmak "duruyor" sayılır
    const kayma_ = (p) => Math.hypot(p.x - p.x0, p.y - p.y0);
    function kolBos() { return !kol || !kol.aktif || !parmaklar.has(kol.id) || kayma_(parmaklar.get(kol.id)) < DURAN; }
    function kolAl(no) {
        const p = parmaklar.get(no), kutu = kok.getBoundingClientRect();
        kol = { aktif: true, id: no, dx: 0, dz: 0 };
        kolNesne.style.setProperty('--kx', (p.x0 - kutu.left) + 'px');
        kolNesne.style.setProperty('--ky', (p.y0 - kutu.top) + 'px');
        kolNesne.classList.add('acik');
        kolYaz(p);
    }
    function kolYaz(p) {
        let dx = p.x - p.x0, dy = p.y - p.y0;
        const u = Math.hypot(dx, dy);
        if (u > KOL_R) { dx = dx / u * KOL_R; dy = dy / u * KOL_R; }
        kol.dx = dx / KOL_R; kol.dz = dy / KOL_R;
        kolNesne.style.setProperty('--tx', dx + 'px');
        kolNesne.style.setProperty('--ty', dy + 'px');
    }
    function kolBirak() {
        kol.aktif = false; kol.dx = 0; kol.dz = 0;
        kolNesne.classList.remove('acik');
    }
    function kolBasla(e) {
        if (durum !== 'oyun' || bitti || e.button > 0) return;
        parmaklar.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, uzak: 0, t: performance.now() });
        try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* eski tarayıcı */ }
        if (kolBos()) kolAl(e.pointerId);
        e.preventDefault();
    }
    function kolSurukle(e) {
        const p = parmaklar.get(e.pointerId);
        if (!p) return;
        p.x = e.clientX; p.y = e.clientY;
        p.uzak = Math.max(p.uzak, kayma_(p));
        if (kol && kol.aktif && kol.id === e.pointerId) kolYaz(p);
        else if (p.uzak >= DURAN && kolBos()) kolAl(e.pointerId);
        if (p.uzak >= DURAN) bosDokunus = 0;
    }
    function kolBitir(e) {
        const p = parmaklar.get(e.pointerId);
        if (!p) return;
        parmaklar.delete(e.pointerId);
        // Kısa dokunuş yürütmez: gidilecek yere dokunan çocuğa nasıl yürüneceği söylenir (uzun duran parmağın kalkması sayılmaz)
        if (e.type === 'pointerup' && p.uzak < 8 && performance.now() - p.t < 350 && durum === 'oyun' && !bitti && (++bosDokunus > 1 || oy.adim === 0)) {
            bilgi('Yürümek için parmağını ekranda sürükle!');
        }
        if (!kol || kol.id !== e.pointerId) return;
        const kalan = [...parmaklar.keys()].pop();
        if (kalan === undefined) { kolBirak(); return; }
        const q = parmaklar.get(kalan);
        if (kayma_(q) < DURAN) { q.x0 = q.x; q.y0 = q.y; }   // duran parmağın küçük kayması yürütmesin
        kolAl(kalan);
    }

    /* ───────── Yaşam döngüsü ───────── */
    async function seviyeAc(n) {
        const benim = ++nesil;
        seviye = n;
        try { if (Progress.getSettings()[AYAR_SON] !== n) Progress.saveSetting(AYAR_SON, n); } catch (_) { /* kayıt isteğe bağlı */ }
        durum = 'yukleniyor';
        kok.dataset.durum = 'yukleniyor';
        kok.dataset.seviye = String(n);
        delete kok.dataset.bitti;
        panoYukleniyor();
        ipucuTemizle();
        if (!renderer && !(await cizerAc(benim))) return;
        try {
            if (typeof GameEngine !== 'undefined' && GameEngine.setTotal) GameEngine.setTotal(3);
            await sahneKur(n, benim);
            if (benim !== nesil) return;
            oyuncuKur();
            await karakterKur(karakterId, benim);
            if (benim !== nesil) return;
            hudYaz();
            kamKip = 'tanitim';
            kamHedef = null;
            kamYerlestir(1);
            durum = 'tanitim';
            panoTanitim();
        } catch (e) {
            if (benim !== nesil) return;   // yarıda bırakılan eski yükleme: sessizce biter
            console.error('[LabirentDunyasi]', e);
            panoHata('Labirent yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.');
        }
    }
    function yenidenBaslat() {
        AudioManager.play('whoosh');
        seviyeAc(seviye).then(() => { if (durum === 'tanitim') basla(); });
    }
    function boyutla() {
        if (!renderer || !kok) return;
        const w = kok.clientWidth, h = kok.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        kamera.aspect = w / h;
        kamera.updateProjectionMatrix();
        alanOlc();
        if (lab) kamYerlestir(1);
    }
    /** Sıra değişmeden önceki kaydın yıldızlarını labirentleriyle birlikte yeni yerlerine taşır (profil başına bir kez; sürüm aynı kayıtta durur). */
    function siraTasi() {
        if (Progress.getSettings()[AYAR_SIRA] === SIRA_SURUM) return;
        const kayit = Progress.getGameProgress(id);
        kayit.levels = H.yildizTasi(kayit.levels);
        Progress.saveSetting(AYAR_SIRA, SIRA_SURUM);
    }
    /** Karttan girince (seviye 1 istenir) kaldığı labirent: son açılan; o bitmişse ondan sonraki ilk yıldızsız. Hepsi bitmişse 1.
        Son açılanı bilinmeyen (eski) kayıtta 1'den aranır: "en son yıldızlı"dan aramak, sıra değişince ortadaki labirentleri atlatıp Kale'ye götürüyordu. */
    function kaldigiYer(istenen) {
        if (istenen !== 1 || cb.otomatik) return istenen;
        const yildiz = levels.map((_, j) => Progress.getLevelStars(id, j + 1));
        const son = Math.min(levels.length, Progress.getSettings()[AYAR_SON] || 1);
        for (let j = 0; j < levels.length; j++) { const n = (son - 1 + j) % levels.length + 1; if (!yildiz[n - 1]) return n; }
        return 1;
    }

    function init(gameArea, level, callbacks) {
        destroy();
        THREE_ = window.THREE;
        cb = callbacks || {};
        seviye = Math.min(Math.max(1, level || 1), levels.length);
        try {
            siraTasi();
            const n = kaldigiYer(seviye);
            if (n !== seviye && cb.onLevelPick) { cb.onLevelPick(n); seviye = n; }
        } catch (e) { console.warn('[LabirentDunyasi] kayıt', e); }
        azHareket = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        kok = el('div', 'ld');
        gameArea.appendChild(kok);
        arayuzKur();
        let kayitli = null;
        try { kayitli = Progress.getSettings()[AYAR_KARAKTER]; } catch (_) { /* yok */ }
        karakterId = KARAKTERLER.some((x) => x.id === kayitli) ? kayitli : KARAKTERLER[0].id;
        seviyeAc(seviye);
    }

    /* 3B çizim o an açılamayabilir (belleği dolu telefon, arka arkaya açılan sekmeler). İlk denemeden sonra iki kez daha,
       biraz bekleyip daha hafif istekle denenir; "Tekrar dene" de aynı yoldan geçer: seviyeAc çizer yoksa önce onu açar. */
    const CIZER_DENEME = [
        [0, { antialias: true, powerPreference: 'high-performance' }],
        [400, { antialias: false }],
        [1200, { antialias: false }],
    ];
    async function cizerAc(benim) {
        let hata = null;
        for (const [bekle, ayar] of CIZER_DENEME) {
            if (bekle) await new Promise((r) => setTimeout(r, bekle));
            if (benim !== nesil) return false;            // bu arada çıkıldı ya da başka labirent seçildi
            try { renderer = new THREE_.WebGLRenderer(ayar); break; } catch (e) { hata = e; }
        }
        if (!renderer) {
            console.error('[LabirentDunyasi] WebGL', hata);
            panoHata('3B çizim şu an açılamadı. Açık başka oyun ya da sekme varsa kapatıp yeniden dene.');
            return false;
        }
        const sahneKutu = kok.querySelector('.ld-sahne');
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.outputEncoding = THREE_.sRGBEncoding;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE_.PCFSoftShadowMap;
        renderer.domElement.className = 'ld-tuval';
        renderer.domElement.tabIndex = 0;
        renderer.domElement.setAttribute('aria-label', 'Labirent sahnesi: ok tuşlarıyla ya da sürükleyerek yürü');
        sahneKutu.appendChild(renderer.domElement);
        kamera = new THREE_.PerspectiveCamera(45, 1, 0.1, 200);
        boyutla();
        if (typeof ResizeObserver === 'function') {
            gozlemci = new ResizeObserver(() => boyutla());
            gozlemci.observe(kok);
        }
        girdiDinle();
        gorunurlukDinleyici = () => {
            if (document.hidden) { cancelAnimationFrame(rafNo); rafNo = 0; tuslariBirak(); }
            else if (!rafNo && renderer) { sonZaman = 0; rafNo = requestAnimationFrame(dongu); }
        };
        document.addEventListener('visibilitychange', gorunurlukDinleyici);
        sonZaman = 0;
        rafNo = requestAnimationFrame(dongu);
        return true;
    }

    function destroy() {
        nesil++;
        elleSaat = false;
        if (rafNo) cancelAnimationFrame(rafNo);
        rafNo = 0;
        if (tusDinleyici) document.removeEventListener('keydown', tusDinleyici);
        if (tusBirakDinleyici) document.removeEventListener('keyup', tusBirakDinleyici);
        window.removeEventListener('blur', tuslariBirak);
        dugmeDinle('removeEventListener');
        if (gorunurlukDinleyici) document.removeEventListener('visibilitychange', gorunurlukDinleyici);
        tusDinleyici = tusBirakDinleyici = gorunurlukDinleyici = null;
        if (gozlemci) { gozlemci.disconnect(); gozlemci = null; }
        if (karisim) { karisim.stopAllAction(); karisim = null; }
        if (karakter && karakter.children[0]) karakter.remove(karakter.children[0]);   // önbellekteki model sahneden ayrılsın
        karakter = null; suankiEylem = null; eylemler = {};
        sahneBirak();
        sahne = null;
        if (renderer) {
            renderer.dispose();
            try { renderer.forceContextLoss(); } catch (_) { /* yok */ }
            if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
            renderer = null;
        }
        clearTimeout(bilgiSayac); clearTimeout(bastanSayac);
        tuslar.clear(); parmaklar.clear(); basanlar.clear(); uretilen = null; kol = null; bosDokunus = 0; bastanSoru = 0;
        halka = null; kamAlan = null; kamKay = { x: 0, y: 0 };
        esyalar = []; ipucuNesneler = []; kapiNesne = null; bayrakKilit = null;
        lab = null; oy = null; hud = null; pano = null; bilgiKutu = null; kamHedef = null;
        if (kok && kok.parentNode) kok.parentNode.removeChild(kok);
        kok = null;
        durum = 'yukleniyor';
    }

    /* Yalnız geliştirme / test için: anlık durum ve hızlandırma */
    function __durum() {
        if (!oy || !lab) return { durum, seviye };
        return {
            durum, seviye, x: oy.x, z: oy.z, kare: oy.kare, satir: (oy.kare / lab.sut) | 0, sutun: oy.kare % lab.sut,
            yildiz: oy.yildiz, anahtar: oy.anahtar, kapiAcik: oy.kapiAcik, meyve: meyveSay(), meyveMaske: oy.meyve, kayiyor: !!oy.kayma,
            ipucu: ipucuNesneler.length,
            bitti, kamKip, karakter: karakterId, sut: lab.sut, sat: lab.sat, adim: oy.adim,
        };
    }
    function __hizlandir(k) { hizCarpani = k > 0 ? k : 1; }
    /* Test: oyun saatini elle ilerletir (yazılım WebGL'de kare hızından bağımsız, belirlenimci); döngü yalnız çizer.
       Girdi yine gerçek tuş olaylarından gelir. __adim(0) ile saat yeniden döngüye bırakılır. */
    function __adim(dt, n) {
        if (!dt) { elleSaat = false; return __durum(); }
        elleSaat = true;
        for (let j = 0; j < (n || 1); j++) adimla(dt);
        return __durum();
    }

    /** Test ve ölçüm: labirent karesinin (satır, sütun, yükseklik) sayfadaki yeri (px) ve bir karenin orada kaç piksel olduğu */
    function __ekran(r, c, y) {
        kamera.updateMatrixWorld();
        const kutu = renderer.domElement.getBoundingClientRect();
        const yer = (x) => { const v = new THREE_.Vector3(x, y || 0, kz(r)).project(kamera); return { x: kutu.left + (v.x + 1) / 2 * kutu.width, y: kutu.top + (1 - v.y) / 2 * kutu.height }; };
        const p = yer(kx(c));
        return { x: p.x, y: p.y, kare: yer(kx(c) + 0.5).x - yer(kx(c) - 0.5).x };
    }
    function __yerler(m) { return lab && lab.yerler ? lab.yerler(m) : []; }

    try { siraTasi(); } catch (_) { /* kayıt yoksa oyun açılırken denenir */ }   // araç çubuğu noktaları oyundan önce çizilir

    return { id, levels, init, destroy, __durum, __hizlandir, __adim, __ekran, __yerler, TEMALAR, ORTAK, KARAKTERLER, MEYVELER, SU, KOPRU };
})();
