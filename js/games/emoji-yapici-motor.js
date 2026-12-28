/* ============================================
   EMOJİ YAPICI MOTORU — Keçe Yüzler; DOM'suz (tests/emoji-yapici-motor.mjs Node'da dener)
   --------------------------------------------
   Yüz = { shape, color, brow, eyes, mouth, accessory [, bas] }: kayıttaki sıra numaraları, DEĞİŞMEZ (eski kayıtlar bunlarla durur).
     oku(yuz)              → { d, ad, metin }: yüz hangi duygu; hiçbirine uymuyorsa "Karışık: ağzı gülüyor, kaşları çatık."
     bolumKur(no, tohum)   → 1-6. bölümün beş siparişi; aynı tohum aynı siparişleri verir (yarım kalan bölüm böyle sürer)
     tezgah(siparis)       → dikilen yüz; sec(T, tur, i) · eksik(T) · dik(T) → { dogru, puan, uymayan, … }
     panoOku / panoYaz     → Duygu Panosu'nun kaydı: cep başına bir metin (dizi buluttan bozuk dönüyor)
     serbestKur(dizi)      → Serbest'in kuralı: 4 farklı yeni yüz, 24 yüz sınırı, emek
   Tabloda yalnız mutlu ile heyecanlı örtüşür; ikisine birden uyan yüz heyecanlı okunur.
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.EmojiYapiciMotor = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const COLORS = ['#FFD93D', '#FFB04D', '#FF8FAB', '#B5E48C', '#A0C4FF', '#BDB2FF', '#FF6B6B', '#7BDFF2', '#FF9F1C', '#06D6A0', '#EF476F', '#C77DFF', '#FFADAD', '#48CAE4', '#F15BB5', '#9EE493'];
    const RENK_AD = ['Sarı', 'Kayısı', 'Pembe', 'Fıstık yeşili', 'Bebe mavisi', 'Lila', 'Mercan', 'Buz mavisi', 'Turuncu', 'Zümrüt yeşili', 'Ahududu', 'Mor', 'Somon', 'Deniz mavisi', 'Fuşya', 'Açık yeşil'];
    // Parça adları kayıttaki sırayla; yeni parça yalnız sona eklenir
    const ADLAR = {
        shape: ['Yuvarlak', 'Oval', 'Geniş', 'Kare', 'Yumurta', 'Kalp'],
        color: RENK_AD,
        brow: ['Kaş yok', 'Düz kaş', 'Havada kaş', 'Çatık kaş', 'Kalın kaş', 'Ortası kalkık kaş', 'İnce, iyice havada kaş'],
        eyes: ['Küçük göz', 'İri göz', 'Gülerek kapanmış göz', 'Kalp göz', 'Yıldız göz', 'Kocaman açılmış göz', 'Göz kırpma', 'Uykulu göz', 'Gülerken yumulmuş göz', 'Yaşlı göz', 'Kocaman göz'],
        mouth: ['Gülümseyen ağız', 'Kahkaha', 'Üzgün ağız', 'Kocaman açık ağız', 'Dil çıkaran ağız', 'Düz ağız', 'Dişli gülüş', 'Öpücük', 'Büyük gülüş', 'Titreyen ağız', 'Küçük yuvarlak ağız'],
        accessory: ['Aksesuar yok', 'Gözlük', 'Güneş gözlüğü', 'Şapka', 'Taç', 'Pembe yanak', 'Fiyonk', 'Gözyaşı', 'Ter damlası', 'Kalp yanak', 'Maske'],
    };
    const RANGES = Object.fromEntries(Object.entries(ADLAR).map(([k, v]) => [k, v.length]));
    const TURLER = Object.keys(RANGES);
    const YANAK = 5;                                                  // accessory: pembe yanak
    const BAS = [3, 4, 6];                                            // başa takılanlar (şapka, taç, fiyonk): yüz takısıyla birlikte durabilir

    // ---------------------------------------------------------------- duygular
    // hazir: 1-3. bölümde yüzde dikili gelen parça bunlardan biridir (yoksa örnekteki)
    // brow/eyes/mouth: o duyguya uyan parçalar · ornek: [kaş, göz, ağız], yalnız o duyguya uyar · isaret: "neden" cümlesinde sayılan parçalar
    const D = (ad, ben, brow, eyes, mouth, ornek, isaret, ek) => ({ ad, ben, brow, eyes, mouth, ornek, isaret, ...ek });
    const DUYGU = {
        mutlu: D('Mutlu', 'mutluyum', [0, 1, 2, 4, 6], [0, 1, 2, 3, 4, 6, 10], [0, 1, 4, 6, 8], [2, 1, 0], ['mouth', 'brow'], { hazir: { brow: [1, 2], eyes: [1, 2, 3], mouth: [0, 8] } }),
        uzgun: D('Üzgün', 'üzgünüm', [0, 1, 5], [0, 1, 9], [2], [5, 1, 2], ['brow', 'mouth'], { hazir: { eyes: [0, 1] } }),
        kizgin: D('Kızgın', 'kızgınım', [3], [0, 1, 5, 10], [2, 5], [3, 1, 2], ['brow', 'mouth'], { hazir: { eyes: [0, 1], mouth: [2, 2, 5] } }),
        saskin: D('Şaşkın', 'şaşırdım', [0, 2, 6], [1, 5, 10], [3, 10], [6, 5, 3], ['brow', 'mouth'], { hazir: { brow: [2, 6], eyes: [5, 10], mouth: [3, 10] } }),
        korkmus: D('Korkmuş', 'korktum', [5], [5, 10], [2, 3, 9], [5, 5, 9], ['eyes', 'brow']),
        uykulu: D('Uykulu', 'uykum geldi', [0, 1, 4, 5], [7], [3, 5, 10], [1, 7, 10], ['eyes', 'mouth']),
        utangac: D('Utangaç', 'utandım', [5], [0, 1, 2], [0, 9], [5, 2, 0], ['accessory', 'brow'], { yanak: true }),
        heyecanli: D('Heyecanlı', 'heyecanlıyım', [2, 6], [4, 5, 10], [1, 6, 8], [2, 5, 8], ['eyes', 'mouth']),
        // iki duygu birden (6. bölüm). icinde: olay bu iki duyguyu da kabul ediyorsa ikisi bir arada olan yüz de doğrudur
        sevincten: D('Sevinçten ağlıyor', 'sevinçten ağlıyorum', [0, 1, 2, 5, 6], [9], [0, 1, 6, 8], [2, 9, 1], ['eyes', 'mouth'], { iki: true, durur: 'sevinçten ağlıyor' }),
        kizginuzgun: D('Kızgın ve üzgün', 'kızgın ve üzgünüm', [3], [9], [2, 5], [3, 9, 2], ['brow', 'eyes'], { iki: true, icinde: ['kizgin', 'uzgun'] }),
        eglenceli: D('Korkuyor ama eğleniyor', 'korkuyorum ama eğleniyorum', [5], [5, 10], [1, 6, 8], [5, 5, 1], ['brow', 'mouth'], { iki: true, durur: 'korkuyor ama eğleniyor', icinde: ['korkmus', 'heyecanli'] }),
        uykumutlu: D('Uykulu ama mutlu', 'uykuluyum ama mutluyum', [0, 1, 2, 4, 5, 6], [7], [0], [1, 7, 0], ['eyes', 'mouth'], { iki: true, icinde: ['uykulu', 'mutlu'] }),
        saskinuzgun: D('Şaşkın ve üzgün', 'şaşkın ve üzgünüm', [2, 6], [1, 5, 10], [2], [6, 5, 2], ['brow', 'mouth'], { iki: true, icinde: ['saskin', 'uzgun'] }),
    };
    const DUYGULAR = Object.keys(DUYGU);
    const TEK = DUYGULAR.filter((d) => !DUYGU[d].iki);
    const KARISIK = DUYGULAR.filter((d) => DUYGU[d].iki);

    // Parçanın yüzde nasıl okunduğu ("ağzı gülüyor")
    const OKU = {
        brow: ['kaşı yok', 'kaşları düz', 'kaşları havada', 'kaşları çatık', 'kaşları kalın ve düz', 'kaşının ortası kalkık', 'kaşları iyice havada'],
        eyes: ['gözleri küçücük', 'gözleri açık', 'gözleri gülerek kapanmış', 'gözleri kalp kalp', 'gözleri yıldız yıldız', 'gözleri kocaman açılmış', 'göz kırpıyor', 'göz kapakları düşmüş', 'gözleri gülmekten yumulmuş', 'gözünden yaş geliyor', 'gözleri kocaman'],
        mouth: ['ağzı gülümsüyor', 'ağzı gülüyor', 'ağzı aşağı bakıyor', 'ağzı kocaman açık', 'dilini çıkarmış', 'ağzı dümdüz', 'dişlerini göstererek gülüyor', 'ağzı öpücük veriyor', 'ağzı kocaman gülüyor', 'ağzı titriyor', 'ağzı yuvarlak açık'],
    };
    const BAK = { brow: 'kaşlarına', eyes: 'gözlerine', mouth: 'ağzına', accessory: 'yanaklarına' };
    const SEC = { brow: 'Kaş seç', eyes: 'Göz seç', mouth: 'Ağız seç', accessory: 'Yanak seç' };
    const SEKME_AD = { shape: 'Yüz', color: 'Renk', brow: 'Kaş', eyes: 'Göz', mouth: 'Ağız', accessory: 'Yanak' };

    /** Yüzün o duyguya uymayan parçaları; boş liste = uyuyor. Fazla yanak hiçbir duyguyu bozmaz. */
    function uymayan(y, d) {
        const s = DUYGU[d], L = ['brow', 'eyes', 'mouth'].filter((k) => !s[k].includes(y[k]));
        if (s.yanak && y.accessory !== YANAK) L.push('accessory');
        return L;
    }
    const uyar = (y, d) => uymayan(y, d).length === 0;

    function oku(y) {
        const L = DUYGULAR.filter((d) => uyar(y, d)), d = L.includes('heyecanli') ? 'heyecanli' : L[0] || null;
        if (d) return { d, ad: DUYGU[d].ad, metin: DUYGU[d].ad };
        return { d: null, ad: 'Karışık', metin: `Karışık: ${OKU.mouth[y.mouth]}, ${y.brow ? OKU.brow[y.brow] : OKU.eyes[y.eyes]}.` };
    }
    const buyut = (s) => s.replace(/^./, (c) => c.toLocaleUpperCase('tr'));
    /** "Üzgün: kaşının ortası kalkık, ağzı aşağı bakıyor." — yüzün kendi parçalarıyla.
        kisa (bölümün son siparişi, ekranda 2 sn durur): yalnız çocuğun diktiği parça, "Üzgün: ağzı aşağı bakıyor."; iki duyguda iki işaret, adsız */
    function neden(y, d, dikilen) {
        const s = DUYGU[d], soz = (k) => (k === 'accessory' ? 'yanakları pembe' : k === 'brow' && !y.brow ? OKU.eyes[y.eyes] : OKU[k][y[k]]);
        if (dikilen && s.iki) return buyut(s.isaret.map(soz).join(', ')) + '.';
        return `${s.ad}: ${(dikilen ? [s.isaret.find((k) => dikilen.includes(k)) || s.isaret[0]] : s.isaret).map(soz).join(', ')}.`;
    }

    // ---------------------------------------------------------------- olaylar: [resim, cümle, duygu, bu olaya uyan öteki duygular, adsız da sorulur mu]
    // Resimler harf-tanima/k_<resim>. Cümle + ", üzgünüm." en çok 45 harf. Kayıp, yaralanma, kavga, ceza yok.
    // Adsız olayda akla yatan her duygu kabul edilir (parçaları da seçeneklerdedir, bkz. ADSIZ); duygusu olaydan çıkmayan olay adsız sorulmaz.
    const OLAYLAR = [
        ['balon', 'Balonum uçtu', 'uzgun', ['kizgin', 'saskin'], 1],
        ['semsiye', 'Yağmur yüzünden parka gidemedik', 'uzgun', ['kizgin'], 1],
        ['cicek', 'Çiçeğim soldu', 'uzgun', [], 1],
        ['dondurma', 'Dondurmam yere düştü', 'uzgun', ['kizgin', 'saskin'], 0],
        ['ucurtma', 'Uçurtmam ağaca takıldı', 'uzgun', ['kizgin', 'saskin'], 0],
        ['tren', 'Kuzenim evine döndü', 'uzgun', [], 1],
        ['robot', 'Robotum artık çalışmıyor', 'uzgun', ['kizgin'], 0],
        ['gunes', 'Güneşli havada parka gidiyoruz', 'mutlu', ['heyecanli'], 0],
        ['vazo', 'Ektiğim çiçekler açtı', 'mutlu', ['heyecanli'], 1],
        ['dondurma', 'Dondurma yiyorum', 'mutlu', ['heyecanli'], 1],
        ['simit', 'Sıcacık simit aldık', 'mutlu', [], 1],
        ['top', 'Arkadaşım topunu paylaştı', 'mutlu', ['heyecanli'], 1],
        ['kedi', 'Kedi yanımda mırlıyor', 'mutlu', ['uykumutlu'], 1],
        ['nota', 'En sevdiğim şarkı çalıyor', 'mutlu', ['heyecanli'], 1],
        ['elma', 'Hep birlikte elma topladık', 'mutlu', ['heyecanli'], 1],
        ['tavsan', 'Şapkadan tavşan çıktı', 'saskin', ['heyecanli'], 0],
        ['havuc', 'Havucum boyumdan uzun çıktı', 'saskin', ['heyecanli', 'mutlu'], 1],
        ['penguen', 'Kapımızı penguen çaldı', 'saskin', ['heyecanli', 'mutlu'], 1],
        ['fil', 'Fil hortumuyla resim yaptı', 'saskin', ['heyecanli', 'mutlu'], 1],
        ['civciv', 'Yumurtadan civciv çıktı', 'saskin', ['heyecanli', 'mutlu'], 0],
        ['robot', 'Robotum kendi kendine dans etti', 'saskin', ['heyecanli', 'mutlu'], 1],
        ['balkabagi', 'Balkabağı ev kadar büyümüş', 'saskin', ['heyecanli', 'mutlu'], 1],
        ['muz', 'Muz kabuğunu yere atmışlar', 'kizgin', ['uzgun'], 1],
        ['vazo', 'Çiçekleri koparmışlar', 'kizgin', ['uzgun'], 1],
        ['pizza', 'Pizzamı sormadan yediler', 'kizgin', ['uzgun'], 1],
        ['cetvel', 'Cetvelimi sormadan aldılar', 'kizgin', ['uzgun'], 1],
        ['ip', 'Atlama ipim yine dolaştı', 'kizgin', [], 0],
        ['sise', 'Şişeyi çimene atmışlar', 'kizgin', ['uzgun'], 1],
        ['bulut', 'Gök çok yüksek gürledi', 'korkmus', ['saskin'], 1],
        ['fener', 'Karanlıkta bir tıkırtı duydum', 'korkmus', ['saskin'], 1],
        ['lamba', 'Işıklar birden söndü', 'korkmus', ['saskin'], 1],
        ['orumcek', 'Yastığımda örümcek gördüm', 'korkmus', ['saskin'], 1],
        ['kopek', 'Arkamda bir köpek havladı', 'korkmus', ['saskin'], 1],
        ['ucak', 'Uçak çok sallandı', 'korkmus', ['saskin', 'heyecanli'], 0],
        ['yildiz', 'Dün gece çok geç yattım', 'uykulu', [], 1],
        ['gunes', 'Sabah çok erken kalktık', 'uykulu', [], 1],
        ['sut', 'Sütümü içerken esnedim', 'uykulu', [], 1],
        ['otobus', 'Otobüs yolu çok uzadı', 'uykulu', ['uzgun', 'kizgin'], 0],
        ['yunus', 'Bütün gün denizde yüzdüm', 'uykulu', ['mutlu'], 0],
        ['zil', 'Öğretmenime anne dedim', 'utangac', [], 1],
        ['nota', 'Herkes şarkımı alkışladı', 'utangac', ['mutlu', 'heyecanli'], 0],
        ['cetvel', 'Yeni sınıfta adımı sordular', 'utangac', ['mutlu', 'heyecanli', 'korkmus'], 0],
        ['gazete', 'Fotoğrafım gazeteye çıkmış', 'utangac', ['mutlu', 'heyecanli', 'saskin'], 0],
        ['cicek', 'Çiçeği verirken yüzüm kızardı', 'utangac', ['mutlu'], 1],
        ['zarf', 'Mektupta beni çok övmüşler', 'utangac', ['mutlu'], 1],
        ['mum', 'Yarın doğum günüm', 'heyecanli', ['mutlu'], 1],
        ['ucak', 'Yarın tatile uçuyoruz', 'heyecanli', ['mutlu'], 1],
        ['roket', 'Roketim kalkmak üzere', 'heyecanli', ['mutlu'], 1],
        ['hediye', 'Hediyemi açıyorum', 'heyecanli', ['mutlu', 'saskin'], 1],
        ['tren', 'İlk kez trene biniyorum', 'heyecanli', ['mutlu', 'korkmus'], 0],
        ['top', 'Az sonra maçım başlıyor', 'heyecanli', ['mutlu'], 1],
        ['araba', 'Dedem sürpriz geldi', 'sevincten', [], 0],
        ['yildiz', 'Birinci oldum', 'sevincten', [], 0],
        ['kopek', 'Köpeğim bana koştu', 'sevincten', [], 0],
        ['gazete', 'Resmimi buruşturdular', 'kizginuzgun', [], 0],
        ['otobus', 'Beni beklemeden gittiler', 'kizginuzgun', [], 0],
        ['uzum', 'Üzümümü bitirmişler', 'kizginuzgun', [], 0],
        ['tren', 'Tünel karanlık', 'eglenceli', [], 0],
        ['ucak', 'Uçak havalandı', 'eglenceli', [], 0],
        ['roket', 'Roket sallanıyor', 'eglenceli', [], 0],
        ['cadir', 'Çadırda yatıyoruz', 'uykumutlu', [], 0],
        ['sepet', 'Piknikten döndük', 'uykumutlu', [], 0],
        ['kedi', 'Kedim yanımda uyudu', 'uykumutlu', [], 0],
        ['balon', 'Balonum birden patladı', 'saskinuzgun', [], 0],
        ['hediye', 'Hediye kutum boş çıktı', 'saskinuzgun', [], 0],
        ['dondurma', 'Dondurmam hemen eridi', 'saskinuzgun', [], 0],
    ].map(([resim, metin, duygu, oteki, adsiz], i) => {
        const kabul = [duygu, ...oteki];
        return { i, resim, metin, duygu, anahtar: kabul.join('+'), kabul: [...kabul, ...KARISIK.filter((d) => DUYGU[d].icinde && DUYGU[d].icinde.every((k) => kabul.includes(k)))], adsiz: !!adsiz };
    });

    // Sekmedeki dört seçenek: her öbekten biri. İlk öbek örnek yüzün parçasıdır; gerisi yanlış ya da bile bile konmuş ikinci doğru.
    // Yüzü duyguya YAKIN gösteren ama tabloda olmayan parça (üzgüne kalın kaş, mutluya şaşkın göz) hiç konmaz: çocuk haksız yere yanılmasın.
    // Çizilmiş yüzlere bakılarak ayıklandı (motor testinde YAKIN): üzgün, kızgın ve korkmuş yüze yarı kapalı ya da yumulmuş göz, üzgün ve kızgına
    // kocaman açık ağız (ağlıyor, bağırıyor), uykuluya havada kaş, utangaca yarı kapalı göz ve düz ağız.
    const SECENEK = {
        mutlu: { brow: [[2], [1, 4], [3], [5]], eyes: [[1], [2, 3, 4], [7], [9]], mouth: [[0], [2], [3, 10], [5, 9]] },
        uzgun: { brow: [[5], [2], [3], [6]], eyes: [[1], [9], [3, 4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
        kizgin: { brow: [[3], [5], [2, 6], [1]], eyes: [[1], [3], [4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
        saskin: { brow: [[6], [3], [5], [1, 4]], eyes: [[5], [2], [7], [9]], mouth: [[3], [0, 4], [2], [5]] },
        korkmus: { brow: [[5], [3], [2, 6], [1, 4]], eyes: [[5], [3], [4], [6]], mouth: [[9], [0, 4], [1, 8], [6, 7]] },
        uykulu: { brow: [[1], [4], [5], [3]], eyes: [[7], [5], [1], [3, 4]], mouth: [[10], [5], [1, 8], [4, 6]] },
        utangac: { brow: [[5], [3], [2, 6], [1, 4]], eyes: [[2], [1], [0], [4]], mouth: [[0], [9], [2], [3, 10]] },
        heyecanli: { brow: [[2], [6], [3], [5]], eyes: [[5], [4], [7], [2, 9]], mouth: [[8], [2], [5], [9]] },
        sevincten: { brow: [[2], [1, 5], [6], [3]], eyes: [[9], [3, 4], [5], [7]], mouth: [[1], [2], [3, 10], [5, 9]] },
        kizginuzgun: { brow: [[3], [5], [2, 6], [1]], eyes: [[9], [3], [4], [5]], mouth: [[2], [5], [0, 1], [4, 8]] },
        eglenceli: { brow: [[5], [3], [2, 6], [1, 4]], eyes: [[5], [2], [7], [9]], mouth: [[1], [2], [3, 10], [5, 9]] },
        uykumutlu: { brow: [[1], [3], [5], [6]], eyes: [[7], [5], [1], [4]], mouth: [[0], [2], [3, 10], [5]] },
        saskinuzgun: { brow: [[6], [2], [3], [1, 4]], eyes: [[5], [1], [3, 4], [6]], mouth: [[2], [3, 10], [0], [1, 8]] },
    };

    // ADSIZ olayın seçenekleri (anahtar: olayın duygusu + kabul edilen ötekiler). Parçalar duyguya değil kabul listesine göre seçilir: çocuk bir
    // duygunun kaşını, ötekinin gözünü alınca da yüz kabul edilsin.
    // Kabul edilen her duygu bu parçalarla dikilebilir. Satırı olmayan olay SECENEK'i kullanır; motor testi hepsini olay olay dener.
    const ADSIZ = {
        'mutlu+heyecanli': { brow: [[2], [1, 4], [3], [5]], eyes: [[1], [4], [7], [9]], mouth: [[0], [1, 6, 8], [2], [5, 9]] },
        'mutlu+uykumutlu': { brow: [[2], [1], [4, 6], [3]], eyes: [[1], [2, 3, 4], [7], [9]], mouth: [[0], [2], [3, 10], [5, 9]] },
        'utangac+mutlu': { brow: [[5], [2], [3], [1, 4]], eyes: [[2], [1], [0], [9]], mouth: [[0], [2], [3], [10]] },
        'saskin+heyecanli+mutlu': { brow: [[6], [2], [3], [5]], eyes: [[5], [1], [7], [9]], mouth: [[3], [1, 6, 8], [2], [5]] },
        'heyecanli+mutlu+saskin': { brow: [[2], [6], [3], [5]], eyes: [[5], [1], [7], [9]], mouth: [[8], [3, 10], [2], [5]] },
        'korkmus+saskin': { brow: [[5], [2, 6], [3], [1, 4]], eyes: [[5], [3], [4], [6]], mouth: [[9], [3], [0, 4], [1, 8]] },
        uzgun: { brow: [[5], [1], [3], [2, 6]], eyes: [[1], [9], [3, 4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
        'uzgun+kizgin': { brow: [[5], [1], [3], [2, 6]], eyes: [[1], [9], [3, 4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
        'kizgin+uzgun': { brow: [[3], [5], [2, 6], [1]], eyes: [[1], [9], [3, 4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
        'uzgun+kizgin+saskin': { brow: [[5], [2], [3], [6]], eyes: [[1], [3], [4], [6]], mouth: [[2], [0, 1], [10], [4, 6, 8]] },
    };

    // ---------------------------------------------------------------- bölümler
    const SIPARIS = 5;
    // duygular(rnd): beş siparişin duyguları · ornek(s, no): örnek yüz baştan durur mu · adli: duygunun adı yazar mı
    const BOLUMLER = [
        { sekmeler: ['mouth'], duygular: (r) => uzat(r, ['uzgun', 'mutlu', 'saskin'], ['uzgun', 'mutlu', 'saskin'], 5), ornek: () => false, adli: () => true },
        { sekmeler: ['brow'], duygular: (r) => uzat(r, ['kizgin', 'uzgun', 'saskin'], ['kizgin', 'uzgun', 'saskin'], 5), ornek: (d) => d === 'kizgin', adli: () => true },
        { sekmeler: ['brow', 'mouth'], duygular: (r) => { const L = karistir(['mutlu', 'uzgun', 'kizgin', 'saskin'], r); return uzat(r, L, L, 5); }, ornek: () => true, adli: () => true },
        { sekmeler: ['brow', 'eyes', 'mouth'], duygular: (r) => ayir(['uykulu', 'korkmus', ...karistir([...karistir(['mutlu', 'uzgun', 'kizgin', 'saskin'], r).slice(0, 2), sec1(['uykulu', 'korkmus'], r)], r)]), ornek: () => true, adli: () => true },
        { sekmeler: ['brow', 'eyes', 'mouth'], duygular: (r) => ayir(['utangac', 'heyecanli', ...karistir([sec1(['utangac', 'heyecanli'], r), ...karistir(['mutlu', 'uzgun', 'kizgin', 'saskin', 'uykulu', 'korkmus'], r).slice(0, 2)], r)]), ornek: (d, i) => i < 2, adli: (d, i) => i < 2 },
        { sekmeler: ['brow', 'eyes', 'mouth'], duygular: (r) => karistir(KARISIK, r), ornek: () => false, adli: () => true },
        { serbest: true },
    ];
    const SERBEST = BOLUMLER.length;

    // ---------------------------------------------------------------- rastgelelik
    function tohumlu(s) {
        return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const sec1 = (L, r) => L[Math.floor(r() * L.length)];
    function karistir(L, r) { const a = [...L]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    /** Baştaki liste sürer: aynı duygu arka arkaya gelmez, hiçbiri üç kez sorulmaz */
    function uzat(r, bas, havuz, n) {
        const L = [...bas];
        while (L.length < n) L.push(sec1(havuz.filter((d) => d !== L[L.length - 1] && L.filter((x) => x === d).length < 2), r));
        return L;
    }
    /** Aynı duygu arka arkaya düştüyse bir sonrakiyle yer değiştirir */
    function ayir(L) { for (let i = 1; i < L.length - 1; i++) if (L[i] === L[i - 1]) [L[i], L[i + 1]] = [L[i + 1], L[i]]; return L; }

    /** 1-6. bölümün beş siparişi */
    function bolumKur(no, tohum) {
        const B = BOLUMLER[no - 1], r = tohumlu(tohum), kullanilan = new Set(), renkler = karistir(COLORS.map((_, i) => i), r), yuzler = karistir([0, 1, 2, 3, 4, 5], r);
        return B.duygular(r).map((d, i) => {
            const adli = B.adli(d, i), s = DUYGU[d], havuz = OLAYLAR.filter((o) => o.duygu === d && (adli || o.adsiz) && !kullanilan.has(o.i) && ![...kullanilan].some((k) => OLAYLAR[k].resim === o.resim));
            const olay = no === 1 && i === 0 ? OLAYLAR[0] : sec1(havuz.length ? havuz : OLAYLAR.filter((o) => o.duygu === d && (adli || o.adsiz)), r);
            kullanilan.add(olay.i);
            const sekmeler = [...B.sekmeler], secenek = {}, S = (!adli && ADSIZ[olay.anahtar]) || SECENEK[d];
            for (const k of sekmeler) secenek[k] = karistir(S[k].map((L) => sec1(L, r)), r);
            if (!adli) { sekmeler.push('accessory'); secenek.accessory = [0, YANAK]; }
            const shape = yuzler[i];                                  // sarı yuvarlak yüz sipariş edilmez: hazır gülen yüzlere benziyor
            let color = renkler[i]; if (color === 0 && (shape === 0 || (secenek.eyes || []).includes(4))) color = renkler[i + 1 + SIPARIS];   // yıldız göz sarı keçede kayboluyor
            const sabit = { accessory: 0 };
            ['brow', 'eyes', 'mouth'].forEach((k, j) => { sabit[k] = sekmeler.includes(k) ? null : sec1((s.hazir && s.hazir[k]) || [s.ornek[j]], r); });
            if (s.yanak && adli) sabit.accessory = YANAK;
            if (!adli) sabit.accessory = null;                        // yanak da ötekiler gibi seçilir ("yok" da bir seçim): bakılmayan sekme yanlış sayılmasın
            return { bolum: no, no: i, olay, duygu: d, kabul: adli ? [d] : olay.kabul, adli, ornek: B.ornek(d, i), sekmeler, secenek, sabit, shape, color };
        });
    }
    /** Siparişin cümlesi; adlı ise sonunda duygunun adı ("Balonum uçtu, üzgünüm.") */
    const cumle = (s, adli) => [s.olay.metin, adli ? DUYGU[s.duygu].ben : ''];
    /** Örnek yüz: hazır gelen parçalar siparişteki gibi, dikilecekler duygunun örneğinden */
    function ornekYuz(s) {
        const o = DUYGU[s.duygu], y = { shape: s.shape, color: s.color, accessory: o.yanak ? YANAK : 0 };
        ['brow', 'eyes', 'mouth'].forEach((k, j) => { y[k] = s.sabit[k] === null ? o.ornek[j] : s.sabit[k]; });
        return y;
    }

    // ---------------------------------------------------------------- tezgâh: bir siparişin dikilmesi
    const PUAN = [2, 1, 0];
    function tezgah(s) {
        return { s, yuz: { shape: s.shape, color: s.color, ...s.sabit }, adli: s.adli, ornek: s.ornek, yanlis: 0, sonuk: Object.fromEntries(s.sekmeler.map((k) => [k, new Set()])), parlak: {}, bitti: false };
    }
    /** Parça seçilir; sönmüş ya da sekmede olmayan parça seçilmez */
    function sec(T, tur, i) {
        if (T.bitti || !T.s.secenek[tur] || !T.s.secenek[tur].includes(i) || T.sonuk[tur].has(i)) return false;
        T.yuz[tur] = i;
        return true;
    }
    const eksik = (T) => T.s.sekmeler.find((k) => T.yuz[k] === null) || null;
    function dik(T) {
        if (T.bitti || eksik(T)) return null;
        const d = T.s.kabul.find((k) => uyar(T.yuz, k));
        if (d) {
            T.bitti = true;
            const o = d === T.s.duygu ? d : oku(T.yuz).d;             // olaya uyan öteki duygu da kabul: adı yüzün kendi duygusudur
            const ad = T.s.kabul.includes(o) ? o : d;
            return { dogru: true, duygu: ad, puan: PUAN[Math.min(T.yanlis, 2)], metin: neden(T.yuz, ad), kisa: neden(T.yuz, ad, T.s.sekmeler), yuz: { ...T.yuz } };
        }
        const L = uymayan(T.yuz, T.s.duygu).filter((k) => T.s.sekmeler.includes(k)), okunan = oku(T.yuz);
        T.yanlis++;
        T.adli = T.ornek = true;                                      // ilk yanlışta duygunun adı ve örnek yüzü çıkar
        for (const k of L) { T.sonuk[k].add(T.yuz[k]); T.yuz[k] = null; }   // yanak da: unutulan yanak seçilmeden yeniden dikilmez, aynı yanlış iki sayılmaz
        if (T.yanlis >= 2) for (const k of T.s.sekmeler) if (!parcaUyar(T.s.duygu, k, T.yuz[k])) T.parlak[k] = ornekYuz(T.s)[k];
        const B = L.slice(0, 2).map((k) => BAK[k]), bak = buyut(B.join(' ve '));
        return { dogru: false, uymayan: L, okunan, metin: okunan.d ? `Bu yüz ${DUYGU[okunan.d].durur || okunan.ad.toLocaleLowerCase('tr') + ' duruyor'}. ${bak} bak.` : `${okunan.metin} ${bak} bak.` };
    }
    function parcaUyar(d, k, i) { return k === 'accessory' ? !DUYGU[d].yanak || i === YANAK : DUYGU[d][k].includes(i); }
    const yildiz = (puanlar) => { const t = puanlar.reduce((a, b) => a + b, 0); return t >= 9 ? 3 : t >= 6 ? 2 : 1; };

    // ---------------------------------------------------------------- Duygu Panosu kaydı: b1…b6 = "<biten 5 yüz>/<tohum>/<puanlar>/<yarım yüzler>"
    const ALTI = ['shape', 'color', 'brow', 'eyes', 'mouth', 'accessory'];
    const yuzKod = (y) => ALTI.map((k) => y[k].toString(16)).join('');
    function kodYuz(k) { const y = Object.fromEntries(ALTI.map((a, i) => [a, parseInt(k[i], 16)])); return gecerli(y) ? y : null; }
    function yuzler(m) {
        if (!/^([0-9a-f]{6}){0,5}$/.test(m)) return null;
        const L = (m.match(/.{6}/g) || []).map(kodYuz);
        return L.every(Boolean) ? L : null;
    }
    const bosPano = () => Object.fromEntries(BOLUMLER.slice(0, 6).map((_, i) => [i + 1, { biten: [], suren: null }]));
    function panoOku(kayit) {
        const P = bosPano();
        if (!kayit || typeof kayit !== 'object') return P;
        for (const no in P) {
            const L = typeof kayit['b' + no] === 'string' ? kayit['b' + no].split('/') : [];
            const biten = yuzler(L[0] || ''), yarim = yuzler(L[3] || '');
            if (biten && biten.length === SIPARIS) P[no].biten = biten;
            if (/^[0-9a-z]{1,7}$/.test(L[1] || '') && /^[012]{0,4}$/.test(L[2] || '') && yarim && yarim.length === L[2].length) P[no].suren = { tohum: parseInt(L[1], 36), puan: [...L[2]].map(Number), yuz: yarim };
        }
        return P;
    }
    function panoYaz(P) {
        return Object.fromEntries(Object.entries(P).map(([no, c]) => ['b' + no, [c.biten.map(yuzKod).join(''), ...(c.suren ? [c.suren.tohum.toString(36), c.suren.puan.join(''), c.suren.yuz.map(yuzKod).join('')] : ['', '', ''])].join('/')]));
    }
    const dolu = (P, no) => P[no].biten.length === SIPARIS;
    const panoDolu = (P) => Object.keys(P).every((no) => dolu(P, no));
    /** Başlangıç: ilk dolmamış cep; hepsi doluysa Serbest */
    const ilkBolum = (P) => { for (let no = 1; no < SERBEST; no++) if (!dolu(P, no)) return no; return SERBEST; };
    /** Dikilen yüz panoya işlenir. Beşinciyse cep dolar ve { yildiz } döner. */
    function panoIsle(P, no, tohum, yuz, puan) {
        const c = P[no];
        if (!c.suren || c.suren.tohum !== tohum) c.suren = { tohum, puan: [], yuz: [] };
        c.suren.yuz.push(yuz); c.suren.puan.push(puan);
        if (c.suren.yuz.length < SIPARIS) return { yildiz: 0 };
        const y = yildiz(c.suren.puan);
        c.biten = c.suren.yuz; c.suren = null;
        return { yildiz: y };
    }

    // ---------------------------------------------------------------- Serbest
    const HEDEF = 4;                                                  // bu girişte yapılacak FARKLI yeni yüz; kayıttaki yüzler sayılmaz
    const EMEK = 3;                                                   // 3 yıldız: her yüzde en az bu kadar parçayı çocuk kendi seçer (Sürpriz sayılmaz)
    const EN_COK = 24, CIFT_DOKUNUS_MS = 600;
    const BASLANGIC = { shape: 0, color: 0, brow: 2, eyes: 1, mouth: 0, accessory: 0 };
    function gecerli(o) {
        return !!o && typeof o === 'object' && TURLER.every((k) => Number.isInteger(o[k]) && o[k] >= 0 && o[k] < RANGES[k]) && (o.bas === undefined || BAS.includes(o.bas));
    }
    /** Eski sürüm yalnız altı alanı bilir; `bas` bozuksa yüz atılmaz, yalnız o alan düşer */
    function yuzAl(o) {
        if (gecerli(o)) return o;
        if (o && typeof o === 'object' && 'bas' in o) { const k = { ...o }; delete k.bas; return gecerli(k) ? k : null; }
        return null;
    }
    const kimlik = (y) => TURLER.map((k) => y[k]).join('-') + (y.bas === undefined ? '' : '-' + y.bas);
    /** Takı seçilir: baş takısı ile yüz takısı birlikte durur; aynı takıya yeniden basınca çıkar. Tek takı hep `accessory`'dedir (eski sürüm onu görür). */
    function tak(y, i) {
        const v = [y.accessory, y.bas].filter((k) => k), yuz = v.find((k) => !BAS.includes(k)), bas = v.find((k) => BAS.includes(k));
        const Y = BAS.includes(i) ? yuz : i === yuz ? 0 : i, B = !BAS.includes(i) ? bas : i === bas ? 0 : i, s = { ...y };
        delete s.bas;
        if (!i) { s.accessory = 0; return s; }
        s.accessory = Y || B || 0;
        if (Y && B) s.bas = B;
        return s;
    }
    const takili = (y, i) => (i ? y.accessory === i || y.bas === i : !y.accessory && !y.bas);
    /** Yüz, renk, kaş, göz, ağız rastgele; takı da eskisi gibi tek */
    const surpriz = (r) => Object.fromEntries(TURLER.map((k) => [k, Math.floor(r() * RANGES[k])]));

    function serbestKur(dizi) {
        const S = { koleksiyon: (Array.isArray(dizi) ? dizi.map(yuzAl).filter(Boolean) : []).slice(-EN_COK), yuz: { ...BASLANGIC }, secilen: new Set(), yeni: 0, emekli: 0, geri: [], duzelt: -1 };
        S.bilinen = new Set(S.koleksiyon.map(kimlik));
        let son = { kimlik: '', an: 0 };
        const anlik = (tur, ek) => { S.geri.push({ tur, yuz: { ...S.yuz }, secilen: [...S.secilen], duzelt: S.duzelt, ...ek }); if (S.geri.length > 60) S.geri.shift(); };
        S.sec = (tur, i) => {
            const y = tur === 'accessory' ? tak(S.yuz, i) : { ...S.yuz, [tur]: i };
            if (kimlik(y) !== kimlik(S.yuz)) anlik('yuz');
            S.yuz = y; S.secilen.add(tur);
        };
        S.surpriz = (r) => { anlik('yuz'); S.yuz = surpriz(r); S.secilen.clear(); };
        S.sifirla = () => { anlik('yuz'); S.yuz = { ...BASLANGIC }; S.secilen.clear(); };
        S.sil = (i) => { if (!S.koleksiyon[i]) return false; anlik('sil', { silinen: S.koleksiyon[i], i }); S.koleksiyon.splice(i, 1); if (S.duzelt === i) S.duzelt = -1; else if (S.duzelt > i) S.duzelt--; return true; };
        /** Son işi geri getirir: 'yuz' (parça, Sürpriz, Sıfırla, Düzelt) · 'sil' (silinen yüz yerine döner) · 'dolu' · '' */
        S.geriAl = () => {
            const g = S.geri[S.geri.length - 1];
            if (!g) return '';
            if (g.tur === 'sil') {
                if (S.koleksiyon.length >= EN_COK) return 'dolu';
                S.koleksiyon.splice(Math.min(g.i, S.koleksiyon.length), 0, g.silinen);
                if (S.duzelt >= g.i) S.duzelt++;
            } else { S.yuz = g.yuz; S.secilen = new Set(g.secilen); S.duzelt = g.duzelt < S.koleksiyon.length ? g.duzelt : -1; }
            S.geri.pop();
            return g.tur;
        };
        /** Kutudaki yüz tezgâha gelir; "Ekle" onu aynı yerde değiştirir, sayıya girmez */
        S.duzeltAc = (i) => { if (!S.koleksiyon[i]) return false; anlik('yuz'); S.yuz = { ...S.koleksiyon[i] }; S.secilen.clear(); S.duzelt = i; return true; };
        S.ekle = (an) => {
            const k = kimlik(S.yuz), yer = S.koleksiyon.findIndex((y) => kimlik(y) === k);
            // Hızlı çift dokunuş: yüz az önce eklendi, "koleksiyonunda var" demek çocuğa eklenmemiş gibi görünüyordu
            if (yer >= 0 && k === son.kimlik && an - son.an < CIFT_DOKUNUS_MS) return { tur: 'cift' };
            if (S.duzelt >= 0 && yer === S.duzelt) { S.duzelt = -1; return { tur: 'duzeldi', soz: 'Bir şey değişmedi, yüzün kutuda.', yer }; }
            if (yer >= 0) return { tur: 'engel', soz: 'Bu yüz koleksiyonunda var. Bir parçasını değiştir!' };
            if (S.duzelt >= 0) {
                const i = S.duzelt;
                S.koleksiyon[i] = { ...S.yuz }; S.duzelt = -1; S.bilinen.add(k); S.geri = []; son = { kimlik: k, an };
                return { tur: 'duzeldi', soz: 'Yüzün düzeltildi.', yer: i };
            }
            if (S.koleksiyon.length >= EN_COK) return { tur: 'engel', soz: `Koleksiyonun doldu: ${EN_COK} yüz. Yenisi için birini sil!` };
            S.koleksiyon.push({ ...S.yuz });
            son = { kimlik: k, an };
            S.geri = S.geri.filter((g) => g.tur === 'yuz');           // eklenen yüzden sonra eski silme geri gelmez: sıra karışırdı
            if (S.yeni >= HEDEF) return { tur: 'eklendi' };
            if (S.bilinen.has(k)) return { tur: 'eklendi', soz: 'Bu yüzü daha önce yapmıştın, sayı artmadı. Yeni bir yüz yap!' };
            S.bilinen.add(k);
            S.yeni++;
            const emekli = S.secilen.size >= EMEK;
            if (emekli) S.emekli++;
            // Sayı burada da yazar: dar ekranda düğmeye inen çocuk yönergeyi görmüyor
            if (S.yeni < HEDEF) return { tur: 'eklendi', yeni: true, soz: `Yüzün eklendi (${S.yeni}/${HEDEF}).` + (emekli ? '' : ` Her yüzde en az ${EMEK} parçayı sen seç!`) };
            return { tur: 'bitti', yeni: true, yildiz: S.emekli === HEDEF ? 3 : S.emekli >= HEDEF / 2 ? 2 : 1 };
        };
        /** "Tekrar" (pencere açılmadan yeni tur): sayaç baştan, kutu ve tezgâh durur */
        S.yeniTur = () => { S.yeni = S.emekli = 0; };
        S.yonerge = () => `${HEDEF} yeni yüz yap (${S.yeni}/${HEDEF}). Her yüzde ${EMEK} parça seç!`;
        return S;
    }

    return {
        COLORS, ADLAR, RANGES, TURLER, YANAK, BAS, DUYGU, DUYGULAR, TEK, KARISIK, OLAYLAR, SECENEK, ADSIZ, BOLUMLER, SERBEST, SIPARIS, SEC, SEKME_AD, BASLANGIC, HEDEF, EMEK, EN_COK,
        tohumlu, uyar, uymayan, oku, neden, bolumKur, cumle, ornekYuz, tezgah, sec, eksik, dik, yildiz,
        yuzKod, kodYuz, panoOku, panoYaz, panoIsle, dolu, panoDolu, ilkBolum, gecerli, yuzAl, kimlik, tak, takili, serbestKur,
    };
});
