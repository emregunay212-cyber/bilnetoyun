/* global module */
/* Bilim Dedektifi — salonlar, nesneler, 16 görev ve vaka sınavı soruları.
   Her nesnenin iki görevdeki cümlesi elle yazılıdır: hedefse bilgi, değilse NEDEN olmadığı.
   Tartışmalı durum bırakılmaz: bir görevde ikircikli olan nesne o görevde gösterilmez (`gizle`). */
(function (kok, uret) {
  if (typeof module === 'object' && module.exports) module.exports = uret();
  else kok.BD_VAKALAR = uret();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Sahne 1440 × 900 çizim pikselidir. Yer noktaları üç sıranın üstündedir (y = 380, 600, 820). */
  const SIRA = (y, X) => X.map((x) => [x, y]);
  const YER = {
    genis: [...SIRA(380, [250, 485, 720, 955, 1190]), ...SIRA(600, [224, 462, 706, 950, 1214]), ...SIRA(820, [255, 500, 745, 990, 1215])],
    dar: [...SIRA(380, [448, 629, 811, 992]), ...SIRA(600, [448, 629, 811, 992]), ...SIRA(820, [448, 629, 811, 992])],
  };
  const HAVA = {
    genis: [[215, 168], [470, 180], [725, 164], [980, 182], [1230, 170]],
    dar: [[446, 168], [632, 180], [816, 164], [996, 178]],
  };

  const SALONLAR = {
    orman: { ad: 'Orman salonu', renk: '#DCE8C0', yer: YER, hava: HAVA },
    mutfak: {
      ad: 'Mutfak salonu', renk: '#FFE6C7', hava: { genis: [], dar: [] },
      gok: { genis: [[720, 178]], dar: [[720, 178]] },
      yer: {
        genis: [...SIRA(380, [226, 432, 1008, 1212]), ...SIRA(600, [224, 462, 706, 950, 1214]), ...SIRA(820, [230, 470, 720, 970, 1210])],
        dar: YER.dar,
      },
    },
    geridonusum: {
      ad: 'Geri dönüşüm salonu', renk: '#D8ECE4', hava: { genis: [], dar: [] },
      yer: {
        genis: [...SIRA(380, [325, 520, 720, 920, 1120]), ...SIRA(600, [224, 462, 706, 950, 1214]), ...SIRA(820, [255, 500, 745, 990, 1215])],
        dar: YER.dar,
      },
    },
    uzay: {
      ad: 'Uzay salonu', renk: '#4A4F8C',
      yer: {
        genis: [...SIRA(640, [224, 462, 706, 950, 1214]), ...SIRA(830, [265, 505, 760, 1015, 1222])],
        dar: [...SIRA(640, [448, 629, 811, 992]), ...SIRA(830, [448, 629, 811, 992])],
      },
      hava: {
        genis: [[205, 160], [470, 232], [735, 158], [1000, 230], [1230, 160], [330, 410], [610, 430], [880, 405], [1155, 420]],
        dar: [[446, 160], [636, 230], [826, 158], [1000, 232], [440, 370], [630, 430], [815, 370], [1000, 440]],
      },
    },
    vucut: { ad: 'Vücut salonu', renk: '#FBE3E6', yer: YER, hava: { genis: [], dar: [] } },
    deniz: { ad: 'Deniz salonu', renk: '#BFE7F0', yer: YER, hava: HAVA },
    hava: { ad: 'Hava salonu', renk: '#DCEBFA', yer: YER, hava: HAVA },
    elektrik: { ad: 'Elektrik salonu', renk: '#F6EBC2', yer: YER, hava: { genis: [], dar: [] } },
  };

  /* yer: 'yer' (bir şeyin üstünde durur) · 'hava' (yalnız yukarıda) · 'her' (ikisi de) · 'gok' (mutfak penceresi) */
  const NESNELER = {
    tilki: ['Tilki', 'yer'], baykus: ['Baykuş', 'yer'], kurbaga: ['Kurbağa', 'yer'], kirpi: ['Kirpi', 'yer'], kaplumbaga: ['Kaplumbağa', 'yer'],
    kelebek: ['Kelebek', 'her'], karinca: ['Karınca', 'yer'], salyangoz: ['Salyangoz', 'yer'], orumcek: ['Örümcek', 'yer'], ugurbocegi: ['Uğur böceği', 'yer'],
    mantar: ['Mantar', 'yer'], papatya: ['Papatya', 'yer'],
    ocak: ['Ocak alevi', 'yer'], mum: ['Yanan mum', 'yer'], gunes: ['Güneş', 'her'], kizartma: ['Ekmek kızartma makinesi', 'yer'],
    su: ['Su', 'yer'], sut: ['Süt', 'yer'], zeytinyagi: ['Zeytinyağı', 'yer'], portakalsuyu: ['Portakal suyu', 'yer'],
    buz: ['Buz', 'yer'], kasik: ['Metal kaşık', 'yer'], elma: ['Elma', 'yer'], ekmek: ['Ekmek', 'yer'],
    gazete: ['Gazete', 'yer'], kavanoz: ['Cam kavanoz', 'yer'], karton: ['Karton kutu', 'yer'], sise: ['Plastik şişe', 'yer'], teneke: ['Teneke kutu', 'yer'],
    muz: ['Muz kabuğu', 'yer'], elmakocani: ['Elma koçanı', 'yer'], yaprak: ['Kuru yaprak', 'yer'], yumurta: ['Yumurta kabuğu', 'yer'], havuc: ['Havuç sapı', 'yer'],
    fincan: ['Kırık fincan', 'yer'],
    ay: ['Ay', 'her'], dunya: ['Dünya', 'her'], saturn: ['Satürn', 'her'], kuyruklu: ['Kuyruklu yıldız', 'her'],
    roket: ['Roket', 'yer'], uydu: ['Yapay uydu', 'her'], gezici: ['Gezici araç', 'yer'], teleskop: ['Teleskop', 'yer'], istasyon: ['Uzay istasyonu', 'her'],
    beyin: ['Beyin', 'yer'], kalp: ['Kalp', 'yer'], akciger: ['Akciğer', 'yer'], mide: ['Mide', 'yer'], bobrek: ['Böbrek', 'yer'],
    goz: ['Göz', 'yer'], kulak: ['Kulak', 'yer'], burun: ['Burun', 'yer'], dil: ['Dil', 'yer'], kemik: ['Kemik', 'yer'], dis: ['Diş', 'yer'], stetoskop: ['Stetoskop', 'yer'],
    palamut: ['Palamut', 'her'], kopekbaligi: ['Köpek balığı', 'her'], ahtapot: ['Ahtapot', 'yer'], yengec: ['Yengeç', 'yer'], denizati: ['Denizatı', 'her'],
    yunus: ['Yunus', 'her'], balina: ['Balina', 'her'], fok: ['Fok', 'her'], denizkaplumbagasi: ['Deniz kaplumbağası', 'her'], penguen: ['Penguen', 'yer'],
    capa: ['Çapa', 'yer'], kabuk: ['Boş deniz kabuğu', 'yer'],
    bulut: ['Bulut', 'hava'], yagmur: ['Yağmur', 'hava'], kar: ['Kar tanesi', 'her'], dere: ['Dere', 'yer'], buhar: ['Buharlaşan su', 'yer'],
    termometre: ['Termometre', 'yer'], ruzgarolcer: ['Rüzgârölçer', 'yer'], yagmurolcer: ['Yağmurölçer', 'yer'], barometre: ['Barometre', 'yer'],
    ucurtma: ['Uçurtma', 'hava'], semsiye: ['Şemsiye', 'yer'],
    lamba: ['Masa lambası', 'yer'], televizyon: ['Televizyon', 'yer'], bilgisayar: ['Bilgisayar', 'yer'], vantilator: ['Vantilatör', 'yer'], buzdolabi: ['Buzdolabı', 'yer'],
    bakirtel: ['Bakır tel', 'yer'], anahtar: ['Anahtar', 'yer'], para: ['Madenî para', 'yer'],
    silgi: ['Silgi', 'yer'], tahtakasik: ['Tahta kaşık', 'yer'], tarak: ['Plastik tarak', 'yer'],
  };

  /* Görev: hedef = {nesne: bilgi}, oteki = {nesne: neden değil}, gizle = o görevde sahneye konmayanlar.
     Soru: [soru, doğru, [üç yanlış], açıklama] */
  const VAKALAR = [
    {
      id: 'orman', salon: 'orman', tier: 1, ad: 'Omurga izi', gorev: '{n} omurgalı hayvan bul',
      hedef: {
        tilki: 'Tilki bir memelidir. Sırtı boyunca uzanan bir omurgası vardır.',
        baykus: 'Baykuş bir kuştur. Bütün kuşlar omurgalıdır.',
        kurbaga: 'Kurbağa iki yaşamlıdır. Kısa ama sağlam bir omurgası vardır.',
        kirpi: 'Kirpi bir memelidir. Dikenlerinin altında omurgası vardır.',
        kaplumbaga: 'Kaplumbağa bir sürüngendir. Omurgası kabuğuna kaynaşmıştır.',
      },
      oteki: {
        kelebek: 'Kelebek böcektir. Omurgası yoktur.',
        karinca: 'Karınca böcektir. Vücudunu omurga değil, sert dış kabuğu tutar.',
        salyangoz: 'Salyangozun kabuğu vardır ama omurgası yoktur.',
        orumcek: 'Örümceğin sekiz bacağı vardır ama omurgası yoktur.',
        ugurbocegi: 'Uğur böceği böcektir. Omurgası yoktur.',
        mantar: 'Mantar hayvan değildir. Ayrı bir canlı grubundandır.',
        papatya: 'Papatya bir bitkidir, hayvan değildir.',
      },
      sorular: [
        ['Omurga vücudun neresindedir?', 'Sırt boyunca', ['Dizlerde', 'Parmak uçlarında', 'Dirseklerde'], 'Omurga, sırt boyunca dizilen omurlardan oluşur.'],
        ['Hangisi bir sürüngendir?', 'Kaplumbağa', ['Baykuş', 'Tilki', 'Kurbağa'], 'Kaplumbağa, yılan ve kertenkele sürüngendir.'],
        ['Kurbağa hangi hayvan grubundandır?', 'İki yaşamlılar', ['Memeliler', 'Kuşlar', 'Balıklar'], 'Kurbağa yavruyken suda yaşar, büyüyünce karaya da çıkar.'],
        ['Kirpi tehlike sezince ne yapar?', 'Top gibi yuvarlanır', ['Renk değiştirir', 'Uçup gider', 'Suyun dibine dalar'], 'Yuvarlanınca dikenleri her yanını korur.'],
        ['Hangisi yavrusunu sütle besler?', 'Tilki', ['Baykuş', 'Kaplumbağa', 'Kurbağa'], 'Tilki memelidir. Memeliler yavrularını sütle besler.'],
        ['Baykuşun hangi özelliği bütün kuşlarda vardır?', 'Tüylerle kaplı olması', ['Gece uyanık olması', 'Gözlerinin öne bakması', 'Başını çok geriye çevirebilmesi'], 'Bütün kuşların vücudu tüylerle kaplıdır.'],
      ],
    },
    {
      id: 'mutfak', salon: 'mutfak', tier: 1, ad: 'Sıcak ipuçları', gorev: '{n} ısı kaynağı bul',
      hedef: {
        ocak: 'Ocağın alevi çevresine ısı verir. Yemek bu ısıyla pişer.',
        mum: 'Yanan mum hem ısı hem ışık verir.',
        gunes: 'Güneş, Dünya’mızın en büyük ısı ve ışık kaynağıdır.',
        kizartma: 'Kızartma makinesi elektrik enerjisini ısıya çevirir.',
      },
      oteki: {
        su: 'Su kendiliğinden ısı üretmez. Isıtılırsa ısınır.',
        sut: 'Süt ısı üretmez. Onu ocak ısıtır.',
        zeytinyagi: 'Şişedeki zeytinyağı ısı üretmez. Tavada ocağın ısısıyla ısınır.',
        portakalsuyu: 'Portakal suyu ısı üretmez.',
        buz: 'Buz ısı vermez. Çevresinden ısı alarak erir.',
        kasik: 'Kaşık ısıyı iletir ama kendisi ısı üretmez.',
        elma: 'Elma ısı kaynağı değildir, bir meyvedir.',
        ekmek: 'Ekmek ısı üretmez. Fırının ısısıyla pişmiştir.',
      },
      sorular: [
        ['Ekmek kızartma makinesi ısıyı hangi enerjiden elde eder?', 'Elektrik enerjisinden', ['Ses enerjisinden', 'Rüzgâr enerjisinden', 'Güneş ışığından'], 'Makinenin içindeki teller elektrikle ısınır.'],
        ['Buz ısı alınca ne olur?', 'Eriyip suya dönüşür', ['Daha da sertleşir', 'Hiç değişmez', 'Taşa dönüşür'], 'Isı alan buz erir ve sıvı su olur.'],
        ['Dünya’mızı en çok ne ısıtır?', 'Güneş', ['Ay', 'Yıldırımlar', 'Mumlar'], 'Güneş, Dünya’ya hem ısı hem ışık gönderir.'],
        ['Sıcak çorbada duran metal kaşığın sapı neden ısınır?', 'Metal ısıyı iyi iletir', ['Metal ısı üretir', 'Kaşık çorbayı emer', 'Çorba kaşığı boyar'], 'Isı, kaşığın bir ucundan öbür ucuna metalin içinden yayılır.'],
        ['Birçok tencerenin sapı neden plastik ya da tahtadır?', 'Isıyı yavaş ilettiği için', ['Isıyı metalden hızlı ilettiği için', 'Yemeği tatlandırdığı için', 'Tencereyi ısıttığı için'], 'Isıyı yavaş ileten sap elimizi yakmaz.'],
        ['Suyun sıcaklığını hangi araçla ölçeriz?', 'Termometre', ['Cetvel', 'Terazi', 'Kronometre'], 'Termometre sıcaklığı derece olarak gösterir.'],
      ],
    },
    {
      id: 'geridonusum', salon: 'geridonusum', tier: 2, ad: 'Doğru kutu', gorev: 'Geri dönüşüm kutusuna atılacak {n} atık bul',
      hedef: {
        gazete: 'Gazete kâğıt kutusuna atılır. Ondan yeni kâğıt yapılır.',
        kavanoz: 'Cam kavanoz cam kutusuna atılır. Cam eritilip yeniden kullanılır.',
        karton: 'Karton kutu katlanıp kâğıt kutusuna atılır.',
        sise: 'Plastik şişe boşaltılıp plastik kutusuna atılır.',
        teneke: 'Teneke kutu metal kutusuna atılır. Metal eritilip yeniden kullanılır.',
      },
      oteki: {
        muz: 'Muz kabuğu yiyecek atığıdır. Yeri kompost kabıdır.',
        elmakocani: 'Elma koçanı yiyecek atığıdır. Yeri kompost kabıdır.',
        yaprak: 'Kuru yaprak bahçe atığıdır. Çürüyüp toprağa karışır.',
        yumurta: 'Yumurta kabuğu yiyecek atığıdır. Yeri kompost kabıdır.',
        havuc: 'Havucun yeşil sapı yiyecek atığıdır. Yeri kompost kabıdır.',
        fincan: 'Porselen, camla birlikte eritilemez. Bu yüzden cam kutusuna atılmaz.',
      },
      sorular: [
        ['Kâğıt en çok neyden yapılır?', 'Ağaçtan elde edilen liflerden', ['Kumdan', 'Petrolden', 'Demirden'], 'Kâğıdı geri dönüştürmek ağaçları korur.'],
        ['Cam yapmak için en çok ne kullanılır?', 'Kum', ['Ağaç', 'Pamuk', 'Petrol'], 'Kum çok yüksek sıcaklıkta eritilince cam olur.'],
        ['Boş plastik şişe hangi kutuya atılır?', 'Plastik kutusuna', ['Cam kutusuna', 'Kâğıt kutusuna', 'Kompost kabına'], 'Atıkları türüne göre ayırmak geri dönüşümü kolaylaştırır.'],
        ['Kavanozu geri dönüşüme vermeden önce ne yapmalıyız?', 'Boşaltıp çalkalamalıyız', ['Kırmalıyız', 'Boyamalıyız', 'İçine çöp doldurmalıyız'], 'Temiz atık daha kolay geri dönüştürülür.'],
        ['Geri dönüşüm neden yararlıdır?', 'Doğal kaynakları korur', ['Çöpleri artırır', 'Suyu kirletir', 'Daha çok ağaç kesilmesini sağlar'], 'Eski maddeler yeniden kullanılınca doğadan daha az şey alırız.'],
        ['Hangisi yeniden kullanmaya örnektir?', 'Kavanozu kalemlik yapmak', ['Kavanozu yere atmak', 'Kavanozu toprağa gömmek', 'Her gün yeni kavanoz almak'], 'Bir eşyayı başka işte kullanmak atığı azaltır.'],
      ],
    },
    {
      id: 'uzay', salon: 'uzay', tier: 2, ad: 'Gökteki komşular', gorev: '{n} doğal gök cismi bul',
      hedef: {
        ay: 'Ay, Dünya’nın doğal uydusudur.',
        dunya: 'Dünya, üzerinde yaşadığımız gezegendir.',
        saturn: 'Satürn, halkalarıyla ünlü bir gezegendir.',
        gunes: 'Güneş bir yıldızdır. Kendi ışığını üretir.',
        kuyruklu: 'Kuyruklu yıldız, buz ve tozdan oluşan bir gök cismidir.',
      },
      oteki: {
        roket: 'Roketi insanlar yapar. Doğal bir gök cismi değildir.',
        uydu: 'Yapay uyduyu insanlar yapar ve uzaya gönderir.',
        gezici: 'Gezici araç insan yapımı bir robottur.',
        teleskop: 'Teleskop, gökyüzünü incelediğimiz bir araçtır.',
        istasyon: 'Uzay istasyonunu insanlar kurdu. Doğal değildir.',
      },
      sorular: [
        ['Dünya hangi gök cisminin çevresinde dolanır?', 'Güneş', ['Ay', 'Satürn', 'Kuyruklu yıldız'], 'Dünya, Güneş’in çevresini yaklaşık bir yılda dolanır.'],
        ['Dünya’nın doğal uydusu hangisidir?', 'Ay', ['Güneş', 'Satürn', 'Mars'], 'Ay, Dünya’nın çevresinde dolanır.'],
        ['Güneş ne tür bir gök cismidir?', 'Yıldız', ['Gezegen', 'Uydu', 'Kuyruklu yıldız'], 'Güneş, Dünya’ya en yakın yıldızdır.'],
        ['Satürn’ün halkaları nelerden oluşur?', 'Buz ve kaya parçalarından', ['Demir çemberlerden', 'Bulutlardan', 'Alevlerden'], 'Halkalar sayısız buz ve kaya parçasından oluşur.'],
        ['Ay geceleri neden parlak görünür?', 'Güneş ışığını yansıtır', ['Kendi ışığını üretir', 'İçinde ateş yanar', 'Yıldızlarla kaplıdır'], 'Ay ışık üretmez, Güneş’ten gelen ışığı yansıtır.'],
        ['Kuyruklu yıldızın kuyruğu ne zaman belirir?', 'Güneş’e yaklaşınca', ['Güneş’ten uzaklaşınca', 'Ay’a çarpınca', 'Hava bulutlu olunca'], 'Güneş’in ısısı buzunu gaza çevirir, kuyruk oluşur.'],
      ],
    },
    {
      id: 'vucut', salon: 'vucut', tier: 3, ad: 'İçimizdeki makine', gorev: '{n} iç organ bul',
      hedef: {
        beyin: 'Beyin kafatasımızın içindedir. Vücudumuzu yönetir.',
        kalp: 'Kalp göğsümüzün içindedir. Kanı bütün vücuda pompalar.',
        akciger: 'Akciğerler göğsümüzün içindedir. Soluk alıp vermemizi sağlar.',
        mide: 'Mide karnımızın içindedir. Besinlerin sindirilmesine yardım eder.',
        bobrek: 'Böbrekler belimizin iki yanındadır. Kanı süzer, idrarı oluşturur.',
      },
      oteki: {
        goz: 'Göz bir duyu organıdır. Yüzümüzde, dışarıdan görülür.',
        kulak: 'Kulak bir duyu organıdır. Başımızın yanında, dışarıdan görülür.',
        burun: 'Burun bir duyu organıdır. Yüzümüzde, dışarıdan görülür.',
        dil: 'Dil bir duyu organıdır. Ağzımızı açınca görülür.',
        kemik: 'Kemik içimizdedir ama iç organ sayılmaz. İskeletimizin parçasıdır.',
        dis: 'Diş ağzımızdadır. Besinleri koparır ve çiğner.',
        stetoskop: 'Stetoskop doktorun dinleme aracıdır, vücudumuzun parçası değildir.',
      },
      sorular: [
        ['Kanı vücudumuza hangi organ pompalar?', 'Kalp', ['Mide', 'Böbrek', 'Beyin'], 'Kalp hiç durmadan kasılıp gevşer ve kanı pompalar.'],
        ['Soluk alınca hava hangi organımıza dolar?', 'Akciğerlere', ['Mideye', 'Kalbe', 'Böbreklere'], 'Akciğerler havadaki oksijeni kana verir.'],
        ['Böbreklerin görevi nedir?', 'Kanı süzmek', ['Besinleri çiğnemek', 'Kanı pompalamak', 'Sesleri duymak'], 'Böbrekler kandaki atık maddeleri süzer ve idrarı oluşturur.'],
        ['Beynimizi hangi kemik yapı korur?', 'Kafatası', ['Göğüs kafesi', 'Omurga', 'Kol kemikleri'], 'Kafatası, beyni bir kask gibi sarar.'],
        ['Midemiz ne iş yapar?', 'Besinleri sindirir', ['Kanı süzer', 'Kanı pompalar', 'Oksijeni kana verir'], 'Mide besinleri karıştırır ve küçük parçalara ayırır.'],
        ['Koşunca kalbimiz neden hızlanır?', 'Kaslara daha çok oksijen taşımak için', ['Uykumuz geldiği için', 'Midemiz dolduğu için', 'Kemiklerimiz uzadığı için'], 'Çalışan kasların daha çok oksijene ihtiyacı vardır.'],
      ],
    },
    {
      id: 'deniz', salon: 'deniz', tier: 3, ad: 'Suda soluyanlar', gorev: 'Solungaçla soluyan {n} hayvan bul',
      hedef: {
        palamut: 'Palamut bir balıktır. Sudaki oksijeni solungaçlarıyla alır.',
        kopekbaligi: 'Köpek balığı da balıktır. Yanlarındaki yarıklar solungaçlarıdır.',
        ahtapot: 'Ahtapot bir yumuşakçadır. Solungaçlarıyla soluyur.',
        yengec: 'Yengeç bir kabukludur. Solungaçları kabuğunun altındadır.',
        denizati: 'Denizatı da bir balıktır. Solungaçlarıyla soluyur.',
      },
      oteki: {
        yunus: 'Yunus memelidir. Akciğerleriyle soluyur, yüzeye çıkıp nefes alır.',
        balina: 'Balina memelidir. Akciğerleriyle soluyur, balık değildir.',
        fok: 'Fok memelidir. Akciğerleriyle soluyur.',
        denizkaplumbagasi: 'Deniz kaplumbağası sürüngendir. Akciğerleriyle soluyur.',
        penguen: 'Penguen bir kuştur. Akciğerleriyle soluyur.',
        capa: 'Çapa canlı değildir. Gemiyi yerinde tutar.',
        kabuk: 'Bu kabuk boştur. İçinde soluyan bir hayvan yoktur.',
      },
      sorular: [
        ['Balıklar sudaki oksijeni hangi organla alır?', 'Solungaç', ['Akciğer', 'Yüzgeç', 'Pul'], 'Su solungaçlardan geçerken oksijen kana karışır.'],
        ['Ahtapotun kaç kolu vardır?', '8', ['5', '6', '10'], 'Ahtapotun vantuzlu sekiz kolu vardır.'],
        ['Denizatı hangi hayvan grubundandır?', 'Balıklar', ['Memeliler', 'Sürüngenler', 'Böcekler'], 'Şekli farklı olsa da denizatı bir balıktır.'],
        ['Yengecin vücudunu ne korur?', 'Sert kabuğu', ['Tüyleri', 'Pulları', 'Yünü'], 'Yengeç büyüdükçe kabuğunu değiştirir.'],
        ['Denizatında yavruları kim taşır?', 'Baba, karnındaki kesede', ['Anne, sırtında', 'Yengeç, kıskacında', 'Kimse, yumurtalar kumda durur'], 'Anne yumurtaları babanın kesesine bırakır.'],
        ['Köpek balığının iskeleti neyden oluşur?', 'Kıkırdaktan', ['Kemikten', 'Taştan', 'Kabuktan'], 'Kulağımız ve burnumuzun ucu da esnek kıkırdaktandır.'],
      ],
    },
    {
      id: 'hava', salon: 'hava', tier: 4, ad: 'Suyun yolculuğu', gorev: 'Su döngüsünün {n} durağını bul', gizle: ['yagmurolcer'],
      hedef: {
        bulut: 'Bulut, minik su damlacıklarından ve buz kristallerinden oluşur.',
        yagmur: 'Bulutta büyüyen damlalar yağmur olup yere düşer.',
        kar: 'Kar tanesi donmuş sudur. Eriyince yine suya karışır.',
        dere: 'Dere, yağmur ve kar sularını göllere ve denizlere taşır.',
        buhar: 'Isınan su buharlaşıp havaya karışır. Su buharı gözle görülmez.',
      },
      oteki: {
        gunes: 'Güneş döngüye enerji verir ama kendisi su değildir.',
        termometre: 'Termometre sıcaklığı ölçen bir araçtır, su değildir.',
        ruzgarolcer: 'Rüzgârölçer rüzgârın hızını ölçer, su değildir.',
        yagmurolcer: 'Yağmurölçer yağan suyu ölçen bir araçtır.',
        barometre: 'Barometre hava basıncını ölçer, su değildir.',
        ucurtma: 'Uçurtma bir oyuncaktır. Rüzgârla havalanır.',
        semsiye: 'Şemsiye bizi yağmurdan korur, döngüdeki su değildir.',
      },
      sorular: [
        ['Suyun ısınıp gaz hâline geçmesine ne denir?', 'Buharlaşma', ['Yoğuşma', 'Donma', 'Erime'], 'Çamaşırlar da suyu buharlaştığı için kurur.'],
        ['Su buharının soğuyup damlacığa dönüşmesine ne denir?', 'Yoğuşma', ['Buharlaşma', 'Erime', 'Donma'], 'Soğuk bardağın dışındaki damlalar yoğuşmayla oluşur.'],
        ['Su döngüsünü çalıştıran enerji nereden gelir?', 'Güneş’ten', ['Ay’dan', 'Bulutlardan', 'Yıldırımdan'], 'Güneş suyu ısıtır ve buharlaşmasını sağlar.'],
        ['Bulutlar nelerden oluşur?', 'Su damlacıkları ve buz kristallerinden', ['Pamuktan', 'Dumandan', 'Köpükten'], 'Damlacıklar o kadar hafiftir ki havada asılı kalır.'],
        ['Kar kristallerinin çoğunun kaç kolu vardır?', '6', ['3', '5', '8'], 'Su donarken altıgen biçimde dizilir.'],
        ['Dereler sularını sonunda en çok nereye taşır?', 'Göllere ve denizlere', ['Dağların tepesine', 'Bulutların içine', 'Ay’a'], 'Su yüksekten alçağa doğru akar.'],
      ],
    },
    {
      id: 'elektrik', salon: 'elektrik', tier: 4, ad: 'Fişe takılanlar', gorev: 'Elektrikle çalışan {n} alet bul', gizle: ['kasik'],
      hedef: {
        lamba: 'Masa lambası elektriği ışığa çevirir.',
        televizyon: 'Televizyon elektrikle görüntü ve ses verir.',
        bilgisayar: 'Bilgisayar elektrikle çalışır. Pili de elektrikle dolar.',
        vantilator: 'Vantilatör elektriği harekete çevirir, kanatları döner.',
        buzdolabi: 'Buzdolabı elektrikle çalışır, yiyecekleri soğuk tutar.',
      },
      oteki: {
        bakirtel: 'Bakır tel elektriği iletir ama elektrikle çalışan bir alet değildir.',
        kasik: 'Metal kaşığın çalışması için elektrik gerekmez.',
        anahtar: 'Kapı anahtarı elektrikle çalışmaz, elle çevrilir.',
        para: 'Madenî para elektrikle çalışmaz.',
        silgi: 'Silgi elektrikle çalışmaz, elle kullanılır.',
        tahtakasik: 'Tahta kaşık elektrikle çalışmaz.',
        tarak: 'Bu tarak elle kullanılır, elektrikle çalışmaz.',
        mum: 'Mum yanarak ışık verir. Elektrik kullanmaz.',
      },
      sorular: [
        ['Vantilatör elektrik enerjisini en çok neye çevirir?', 'Harekete', ['Besine', 'Suya', 'Kokuya'], 'Motoru kanatlarını döndürür, hava hareket eder.'],
        ['Masa lambası elektriği neye çevirir?', 'Işığa', ['Suya', 'Rüzgâra', 'Yağmura'], 'Lamba yanınca biraz da ısı yayar.'],
        ['Elektrikli alete ıslak elle dokunmak neden tehlikelidir?', 'Islak elden elektrik daha kolay geçer', ['Elimiz çabuk kurur', 'Alet renk değiştirir', 'Alet ağırlaşır'], 'Ellerimizi kurulamadan fişe ve elektrikli alete dokunmayız.'],
        ['Odadan çıkarken lambayı kapatmak ne sağlar?', 'Elektrik tasarrufu', ['Odanın büyümesini', 'Lambanın bozulmasını', 'Daha çok elektrik harcanmasını'], 'Kullanmadığımız aletleri kapatırsak enerji boşa gitmez.'],
        ['Fiş prizden nasıl çekilir?', 'Fişin gövdesinden tutarak', ['Kablosundan asılarak', 'Islak elle', 'Ayakla iterek'], 'Kablodan çekmek kabloya zarar verir. Bir büyüğünden yardım iste.'],
        ['Hangisi elektrik üretir?', 'Rüzgâr türbini', ['Buzdolabı', 'Televizyon', 'Vantilatör'], 'Rüzgâr türbini rüzgârın hareketinden elektrik üretir.'],
      ],
    },
    {
      id: 'orman2', salon: 'orman', tier: 1, ad: 'Küçük kahramanlar', gorev: '{n} omurgasız hayvan bul',
      hedef: {
        kelebek: 'Kelebek omurgasız bir hayvandır. Kanatları minik pullarla kaplıdır.',
        karinca: 'Karınca omurgasızdır. Bütün böcekler gibi altı bacağı vardır.',
        salyangoz: 'Salyangoz omurgasızdır. Yumuşak vücudunu kabuğu korur.',
        orumcek: 'Örümcek omurgasızdır. Sekiz bacağı vardır, böcek değildir.',
        ugurbocegi: 'Uğur böceği omurgasızdır. Kanatlarını sert, kırmızı kapaklar örter.',
      },
      oteki: {
        tilki: 'Tilki memelidir. Memelilerin omurgası vardır.',
        baykus: 'Baykuş kuştur. Kuşların omurgası vardır.',
        kurbaga: 'Kurbağanın omurgası vardır. İki yaşamlılar omurgalıdır.',
        kirpi: 'Kirpinin dikenleri kadar omurgası da vardır.',
        kaplumbaga: 'Kaplumbağanın omurgası kabuğuna kaynaşmıştır.',
        mantar: 'Mantarın omurgası yoktur ama o bir hayvan da değildir.',
        papatya: 'Papatyanın omurgası yoktur ama o bir bitkidir.',
      },
      sorular: [
        ['Örümceğin kaç bacağı vardır?', '8', ['4', '6', '10'], 'Sekiz bacaklı olması onu böceklerden ayırır.'],
        ['Karıncanın kaç bacağı vardır?', '6', ['4', '8', '10'], 'Bütün böceklerin altı bacağı vardır.'],
        ['Hangisi böcek değildir?', 'Örümcek', ['Karınca', 'Kelebek', 'Uğur böceği'], 'Böceklerin altı, örümceklerin sekiz bacağı vardır.'],
        ['Kelebek yumurtadan ilk çıktığında nasıldır?', 'Bir tırtıldır', ['Kanatlı küçük bir kelebektir', 'Bir karıncadır', 'Bir kozadır'], 'Tırtıl büyür, değişim geçirir ve kelebek olur.'],
        ['Salyangoz kabuğunu ne için kullanır?', 'İçine çekilip korunmak için', ['Uçmak için', 'Yüksek ses çıkarmak için', 'Koşmak için'], 'Salyangoz kuru havada da kabuğuna çekilir.'],
        ['Omurgasız hayvan ne demektir?', 'Omurgası olmayan hayvan', ['Bacağı olmayan hayvan', 'Suda yaşayan hayvan', 'Kanadı olan hayvan'], 'Dünyadaki hayvan türlerinin çoğu omurgasızdır.'],
      ],
    },
    {
      id: 'mutfak2', salon: 'mutfak', tier: 1, ad: 'Akıp giden kanıt', gorev: '{n} sıvı bul', gizle: ['mum'],
      hedef: {
        su: 'Su sıvıdır. Konulduğu bardağın şeklini alır.',
        sut: 'Süt sıvıdır. Şişeden bardağa akar.',
        zeytinyagi: 'Zeytinyağı sıvıdır. Suyun üstünde yüzer.',
        portakalsuyu: 'Portakal suyu sıvıdır. Sıkılan meyveden akar.',
      },
      oteki: {
        ocak: 'Ocak katı bir eşyadır. Alevi de sıvı değil, sıcak gazdır.',
        mum: 'Mumun gövdesi katıdır.',
        gunes: 'Güneş çok sıcak gazlardan oluşur, sıvı değildir.',
        kizartma: 'Kızartma makinesi katı bir eşyadır.',
        buz: 'Buz, suyun katı hâlidir. Eriyince sıvı olur.',
        kasik: 'Kaşık katıdır. Şekli kendiliğinden değişmez.',
        elma: 'Elma katıdır. Tabağın şeklini almaz.',
        ekmek: 'Ekmek katıdır. Akmaz.',
      },
      sorular: [
        ['Sürahideki suyu bardağa boşaltınca neyi değişir?', 'Şekli', ['Tadı', 'Rengi', 'Kokusu'], 'Sıvılar konuldukları kabın şeklini alır.'],
        ['Su donunca hangi hâle geçer?', 'Katı hâle', ['Gaz hâline', 'Buhar hâline', 'Hâli değişmez'], 'Donan su buz olur. Buz katıdır.'],
        ['Zeytinyağı suya dökülüp beklenirse ne olur?', 'Yağ suyun üstünde kalır', ['Yağ dibe çöker', 'Yağ donar', 'Yağ suya dönüşür'], 'Zeytinyağının yoğunluğu sudan azdır, bu yüzden yüzer.'],
        ['Su kaynarken hangi hâle geçer?', 'Gaz hâline', ['Katı hâle', 'Buz hâline', 'Hâli değişmez'], 'Kaynayan su, su buharına dönüşür.'],
        ['Hangisi katıdır?', 'Elma', ['Süt', 'Su', 'Zeytinyağı'], 'Katıların belirli bir şekli vardır.'],
        ['Sıvılar için hangisi doğrudur?', 'Konuldukları kabın şeklini alırlar', ['Hepsi aynı renktedir', 'Hiç akmazlar', 'Şekilleri hiç değişmez'], 'Aynı su bardakta uzun, tabakta yayvan durur.'],
      ],
    },
    {
      id: 'geridonusum2', salon: 'geridonusum', tier: 2, ad: 'Toprağın yemeği', gorev: 'Komposta atılacak {n} yiyecek ya da bahçe atığı bul',
      hedef: {
        muz: 'Muz kabuğu kompostta çürür ve toprağı besler.',
        elmakocani: 'Elma koçanı kompostta çürür, gübreye dönüşür.',
        yaprak: 'Kuru yaprak çürüyünce toprağı besler.',
        yumurta: 'Yumurta kabuğu ufalanıp komposta katılır, toprağa kalsiyum verir.',
        havuc: 'Havucun yeşil sapı kompostta çürür, gübreye dönüşür.',
      },
      oteki: {
        gazete: 'Gazete yiyecek ya da bahçe atığı değildir. Yeri kâğıt kutusudur.',
        kavanoz: 'Cam çürümez. Yeri cam kutusudur.',
        karton: 'Karton yiyecek ya da bahçe atığı değildir. Yeri kâğıt kutusudur.',
        sise: 'Plastik çürümez. Yeri plastik kutusudur.',
        teneke: 'Metal kutu kompostta gübreye dönüşmez. Yeri metal kutusudur.',
        fincan: 'Porselen çürümez, toprağı beslemez.',
      },
      sorular: [
        ['Kompost nedir?', 'Çürümüş atıklardan oluşan doğal gübre', ['Eritilmiş plastik', 'Kırılmış cam', 'Islatılmış kâğıt'], 'Kompost toprağı besler.'],
        ['Komposttaki atıkları neler parçalar?', 'Bakteri, mantar ve solucanlar', ['Mıknatıslar', 'Boyalar', 'Plastik parçaları'], 'Bu minik canlılar atıkları besin olarak kullanır.'],
        ['Hangisi komposta atılmaz?', 'Plastik şişe', ['Elma koçanı', 'Kuru yaprak', 'Muz kabuğu'], 'Plastik kompostta çürümez.'],
        ['Kompost ne işe yarar?', 'Toprağı besler', ['Camı parlatır', 'Pili doldurur', 'Kâğıdı beyazlatır'], 'Beslenen toprakta bitkiler daha iyi büyür.'],
        ['Doğaya atılan plastik şişeye ne olur?', 'Çok uzun yıllar kalır', ['Bir haftada toprağa karışır', 'Ertesi gün erir', 'Çiçeğe dönüşür'], 'Bu yüzden plastiği doğaya bırakmayız.'],
        ['Ormanda yere dökülen yapraklara zamanla ne olur?', 'Çürüyüp toprağa karışır', ['Cama dönüşür', 'Hiç değişmez', 'Plastiğe dönüşür'], 'Orman kendi gübresini böyle yapar.'],
      ],
    },
    {
      id: 'uzay2', salon: 'uzay', tier: 2, ad: 'İnsanın izleri', gorev: 'İnsan yapımı {n} araç bul',
      hedef: {
        roket: 'Roket, uyduları ve astronotları uzaya taşır.',
        uydu: 'Yapay uydu, Dünya’nın çevresinde dolanıp bize bilgi gönderir.',
        gezici: 'Gezici araç, başka bir gezegenin ya da Ay’ın yüzeyinde dolaşan robottur.',
        teleskop: 'Teleskop, uzaktaki gök cisimlerini daha büyük ve net gösterir.',
        istasyon: 'Uzay istasyonunda astronotlar yaşar ve deney yapar.',
      },
      oteki: {
        ay: 'Ay doğal bir gök cismidir. Onu insanlar yapmadı.',
        dunya: 'Dünya doğal bir gök cismidir, bir gezegendir.',
        saturn: 'Satürn doğal bir gök cismidir, bir gezegendir.',
        gunes: 'Güneş doğal bir gök cismidir, bir yıldızdır.',
        kuyruklu: 'Kuyruklu yıldız doğaldır. Buz ve tozdan oluşur.',
      },
      sorular: [
        ['Teleskop ne işe yarar?', 'Uzaktaki cisimleri büyük gösterir', ['Sıcaklığı ölçer', 'Uzaya yük taşır', 'Sesi kaydeder'], 'Teleskopla Ay’ın kraterleri bile görülür.'],
        ['Roketin görevi nedir?', 'Araçları uzaya taşımak', ['Yıldızları aydınlatmak', 'Ay’ı döndürmek', 'Denizin dibini gezmek'], 'Roket çok hızlanarak Dünya’dan ayrılır.'],
        ['Uzay istasyonunda kimler yaşar ve çalışır?', 'Astronotlar', ['Dalgıçlar', 'Çiftçiler', 'İtfaiyeciler'], 'Astronotlar orada aylarca kalıp deneyler yapar.'],
        ['Yapay uydular bize hangi konuda yardım eder?', 'Hava tahmini ve iletişim', ['Güneş’i soğutmak', 'Ay’ı büyütmek', 'Yağmuru durdurmak'], 'Haritalar ve televizyon yayınları için de uydular kullanılır.'],
        ['Uydulardaki güneş panelleri ne üretir?', 'Elektrik', ['Su', 'Yiyecek', 'Hava'], 'Paneller güneş ışığını elektriğe çevirir.'],
        ['Mars’taki gezici araçlar ne yapar?', 'Yüzeyi inceler, fotoğraf çeker', ['Gezegeni iter', 'Yemek pişirir', 'Yıldızlara uçar'], 'Bu robotlara komutlar Dünya’dan gönderilir.'],
      ],
    },
    {
      id: 'vucut2', salon: 'vucut', tier: 3, ad: 'Duyu dedektifleri', gorev: '{n} duyu organı bul',
      hedef: {
        goz: 'Gözümüzle görürüz. Işık göz bebeğinden içeri girer.',
        kulak: 'Kulağımızla duyarız. Dengemize de yardım eder.',
        burun: 'Burnumuzla koku alırız.',
        dil: 'Dilimizle tat alırız. Konuşmamıza da yardım eder.',
      },
      oteki: {
        beyin: 'Beyin duyu organı değildir. Duyulardan gelen bilgiyi değerlendirir.',
        kalp: 'Kalp duyu organı değildir. Kanı pompalar.',
        akciger: 'Akciğer duyu organı değildir. Solunumu sağlar.',
        mide: 'Mide duyu organı değildir. Besinleri sindirir.',
        bobrek: 'Böbrek duyu organı değildir. Kanı süzer.',
        kemik: 'Kemik duyu organı değildir. Vücudumuza destek olur.',
        dis: 'Diş duyu organı değildir. Besinleri çiğner.',
        stetoskop: 'Stetoskop bir araçtır, organ değildir.',
      },
      sorular: [
        ['Beş duyu organımızdan hangisi bu salonda yok?', 'Deri', ['Göz', 'Kulak', 'Burun'], 'Derimizle dokunduğumuz şeyi, sıcağı ve soğuğu hissederiz.'],
        ['Gözümüzün ortasındaki siyah açıklığa ne denir?', 'Göz bebeği', ['Kirpik', 'Kaş', 'Göz kapağı'], 'Karanlıkta büyür, aydınlıkta küçülür.'],
        ['Kokuları hangi organımızla alırız?', 'Burun', ['Kulak', 'Göz', 'Deri'], 'Burnun üst bölümünde kokuyu algılayan hücreler vardır.'],
        ['Dil hangi duyuyla ilgilidir?', 'Tat alma', ['Görme', 'İşitme', 'Koku alma'], 'Dil tatlı, tuzlu, ekşi ve acı gibi tatları algılar.'],
        ['Nezle olunca yemeğin tadını neden az alırız?', 'Burnumuz tıkalıdır', ['Dilimiz küçülür', 'Dişlerimiz yumuşar', 'Kulağımız duymaz'], 'Yemeğin lezzetini tatla birlikte kokusundan da anlarız.'],
        ['Kulaklarımızı korumak için ne yapmalıyız?', 'Çok yüksek sesten uzak durmalıyız', ['Sivri bir şeyle temizlemeliyiz', 'Hoparlöre yaklaşmalıyız', 'Kulaklığı sonuna kadar açmalıyız'], 'Uzun süren çok yüksek ses işitmemize zarar verir.'],
      ],
    },
    {
      id: 'deniz2', salon: 'deniz', tier: 3, ad: 'Yüzeye çıkanlar', gorev: 'Akciğeriyle soluyan {n} hayvan bul',
      hedef: {
        yunus: 'Yunus memelidir. Başının üstündeki delikten nefes alır.',
        balina: 'Balina memelidir. Nefes almak için yüzeye çıkar.',
        fok: 'Fok memelidir. Suyun altında nefesini uzun süre tutabilir.',
        denizkaplumbagasi: 'Deniz kaplumbağası sürüngendir. Nefes almak için yüzeye çıkar.',
        penguen: 'Penguen bir kuştur. Uçamaz ama çok iyi yüzer, akciğeriyle soluyur.',
      },
      oteki: {
        palamut: 'Palamut balıktır. Solungaçlarıyla soluyur.',
        kopekbaligi: 'Köpek balığı balıktır. Solungaçlarıyla soluyur.',
        ahtapot: 'Ahtapotun akciğeri yoktur. Solungaçlarıyla soluyur.',
        yengec: 'Yengecin akciğeri yoktur. Solungaçlarıyla soluyur.',
        denizati: 'Denizatı balıktır. Solungaçlarıyla soluyur.',
        capa: 'Çapa canlı değildir, solumaz.',
        kabuk: 'Bu kabuk boştur. İçinde soluyan bir hayvan yoktur.',
      },
      sorular: [
        ['Yunus soluk almak için ne yapar?', 'Su yüzüne çıkar', ['Dibe dalar', 'Solungacını açar', 'Kuma gömülür'], 'Yunusun akciğerleri havadaki oksijeni alır.'],
        ['Yunusun soluk deliği nerededir?', 'Başının üstünde', ['Kuyruğunda', 'Karnında', 'Yüzgecinde'], 'Böylece yalnız başının üstünü çıkarıp soluk alır.'],
        ['Deniz kaplumbağası yumurtalarını nereye bırakır?', 'Kumsala', ['Deniz dibine', 'Yosunların üstüne', 'Ağaç dalına'], 'Yavrular kumdan çıkıp denize yürür.'],
        ['Penguen hangi hayvan grubundandır?', 'Kuşlar', ['Balıklar', 'Memeliler', 'Sürüngenler'], 'Penguenin tüyleri ve gagası vardır, yumurtlar.'],
        ['Dünyanın en büyük hayvanı hangisidir?', 'Mavi balina', ['Fil', 'Zürafa', 'Köpek balığı'], 'Mavi balina 30 metreye kadar uzayabilir.'],
        ['Fokun derisinin altındaki kalın yağ ne işe yarar?', 'Vücudunu sıcak tutar', ['Suyun altında soluk aldırır', 'Rengini değiştirir', 'Yumurtalarını saklar'], 'Yağ tabakası soğuk suda ısının kaçmasını önler.'],
      ],
    },
    {
      id: 'hava2', salon: 'hava', tier: 4, ad: 'Ölçen araçlar', gorev: 'Hava durumunu ölçen {n} araç bul',
      hedef: {
        termometre: 'Termometre havanın sıcaklığını ölçer.',
        ruzgarolcer: 'Rüzgârölçerin kepçeleri döner, rüzgârın hızı ölçülür.',
        yagmurolcer: 'Yağmurölçer, yağan yağmurun miktarını ölçer.',
        barometre: 'Barometre hava basıncını ölçer.',
      },
      oteki: {
        bulut: 'Bulut gökyüzündeki sudur, ölçüm aracı değildir.',
        yagmur: 'Yağmur bir hava olayıdır, araç değildir.',
        kar: 'Kar tanesi donmuş sudur, araç değildir.',
        dere: 'Dere akan sudur, araç değildir.',
        buhar: 'Buharlaşma bir doğa olayıdır, araç değildir.',
        gunes: 'Güneş bir yıldızdır, araç değildir.',
        ucurtma: 'Uçurtma rüzgârla uçar ama ölçüm yapmaz.',
        semsiye: 'Şemsiye bizi yağmurdan korur ama ölçüm yapmaz.',
      },
      sorular: [
        ['Havanın sıcaklığını hangi araç ölçer?', 'Termometre', ['Barometre', 'Yağmurölçer', 'Rüzgârölçer'], 'Sıcaklık arttıkça termometredeki sıvı yükselir.'],
        ['Rüzgârölçerin kepçeleri hızlı dönüyorsa ne anlarız?', 'Rüzgâr kuvvetlidir', ['Hava çok soğuktur', 'Yağmur yağıyordur', 'Güneş batıyordur'], 'Kepçeler ne kadar hızlı dönerse rüzgâr o kadar kuvvetlidir.'],
        ['Barometre neyi ölçer?', 'Hava basıncını', ['Yağmur miktarını', 'Sıcaklığı', 'Rüzgârın hızını'], 'Basınç hızla düşerse hava bozabilir.'],
        ['Hava sıcaklığını hangi birimle söyleriz?', 'Derece', ['Metre', 'Kilogram', 'Litre'], 'Örneğin “Bugün hava 20 derece” deriz.'],
        ['Hava olaylarını inceleyen bilim dalı hangisidir?', 'Meteoroloji', ['Arkeoloji', 'Botanik', 'Zooloji'], 'Hava tahminlerini meteoroloji uzmanları yapar.'],
        ['Yağmurölçer nereye konmalıdır?', 'Üstü açık bir yere', ['Ağacın altına', 'Evin içine', 'Şemsiyenin altına'], 'Yağmurun kaba engelsiz düşmesi gerekir.'],
      ],
    },
    {
      id: 'elektrik2', salon: 'elektrik', tier: 4, ad: 'Elektriğin yolu', gorev: 'Elektriği ileten {n} nesne bul',
      gizle: ['lamba', 'televizyon', 'bilgisayar', 'vantilator', 'buzdolabi', 'mum'],   // metal parçası olan ikircikli kalır (mumun şamdanı pirinç)
      hedef: {
        bakirtel: 'Bakır elektriği çok iyi iletir. Kabloların içinde kullanılır.',
        kasik: 'Bu kaşık metaldir. Metaller elektriği iletir.',
        anahtar: 'Anahtar metaldir. Metaller elektriği iletir.',
        para: 'Madenî para metaldir. Metaller elektriği iletir.',
      },
      oteki: {
        lamba: 'Elektrikle çalışan bir alettir. Dış yüzeyinin çoğu yalıtkandır.',
        televizyon: 'Televizyon elektrikle çalışır. Dış kasası yalıtkandır.',
        bilgisayar: 'Bilgisayar elektrikle çalışan bir alettir.',
        vantilator: 'Vantilatör elektrikle çalışan bir alettir.',
        buzdolabi: 'Buzdolabı elektrikle çalışan bir alettir.',
        silgi: 'Silgi elektriği iletmez. Yalıtkandır.',
        tahtakasik: 'Kuru tahta elektriği iletmez. Yalıtkandır.',
        tarak: 'Plastik elektriği iletmez. Yalıtkandır.',
        mum: 'Mum elektriği iletmez. Yalıtkandır.',
        kavanoz: 'Cam elektriği iletmez. Yalıtkandır.',
        karton: 'Kuru karton elektriği iletmez. Yalıtkandır.',
      },
      sorular: [
        ['Elektriği iyi ileten maddelere ne denir?', 'İletken', ['Yalıtkan', 'Saydam', 'Esnek'], 'Bakır, demir ve alüminyum iletkendir.'],
        ['Kabloların dışı neden plastikle kaplanır?', 'Plastik yalıtkandır, bizi korur', ['Plastik elektriği hızlandırır', 'Plastik ışık verir', 'Plastik elektrik üretir'], 'Plastik kaplama elektriğin bize geçmesini önler.'],
        ['Evdeki kabloların içinde en çok hangi metal bulunur?', 'Bakır', ['Altın', 'Gümüş', 'Kurşun'], 'Bakır elektriği iyi iletir ve kolay bükülür.'],
        ['Hangisi yalıtkandır?', 'Cam kavanoz', ['Bakır tel', 'Anahtar', 'Metal kaşık'], 'Cam elektriği iletmez.'],
        ['Ampulün yanması için devre nasıl olmalıdır?', 'Kapalı ve kesintisiz', ['Bir yeri kopuk', 'Silgiyle bağlanmış', 'Tahtayla bağlanmış'], 'Elektrik ancak kesintisiz bir yolda dolaşır.'],
        ['Devrede telin yerine silgi konursa ampule ne olur?', 'Söner', ['Daha parlak yanar', 'Rengi değişir', 'Dönmeye başlar'], 'Silgi elektriği iletmez, devre kesilir.'],
      ],
    },
  ];

  /* Kanıt defteri: hedef olan her nesne bir kez, ilk geçtiği görevin bilgisiyle. */
  const DEFTER = [];
  const gorulen = {};
  for (const s of Object.keys(SALONLAR)) {
    for (const v of VAKALAR) {
      if (v.salon !== s) continue;
      for (const id of Object.keys(v.hedef)) {
        if (gorulen[id]) continue;
        gorulen[id] = 1;
        DEFTER.push({ id, salon: s, ad: NESNELER[id][0], bilgi: v.hedef[id] });
      }
    }
  }

  return { SALONLAR, NESNELER, VAKALAR, DEFTER };
});
