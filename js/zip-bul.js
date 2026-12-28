/* global module */
/* exported ZipBul */
/* ============================================
   BİLNET OYUN - Zıp'ın oyun bulucusu: çocuğun anlattığı oyunu kataloğda arar
   --------------------------------------------
   Ana sayfadaki sincap Zıp (js/zip.js) çocuğa ne oynamak istediğini sorar; yazdığı cümleyi bu dosya anlar.
   Her şey TARAYICIDA olur: yapay zekâ servisi, sunucu, kayıt yok — çocuğun yazdığı hiçbir yere gönderilmez.

   Nasıl çalışır:
     1. Cümle sözcüklere ayrılır, aksan ve büyük harf atılır (KAVRAM'daki kökler de öyle yazılır: "zipl", "kosu").
     2. Sözcük kökle BAŞLIYORSA o kavram istenmiş demektir (Türkçe ekler sondadır: "zıplamalı", "zıplayan", "zıplasın").
     2b. Tanınmayan sözcük YAZIM YANLIŞI sayılıp düzeltilir ("Yazım yanlışları" bölümü): eksik / fazla / yer değiştirmiş harf,
        yan tuş, duyduğu gibi yazma ("zıbla", "matamatik"), sesli harfsiz ("ftbl"), bitişik ve bölünmüş sözcük ("yap boz").
        Sıradan sözcükler (BILINEN) düzeltilmez: "sıkıldım" şekil olmasın.
     3. Oyunların kavramları data/games.json `anlat` alanındadır: en belirgin özellik başta. Puan = sıraya göre ağırlık.
        `anahtar`: yalnız o oyuna özgü sözcükler (palamut, kaleci, pizza …).
       `gorunus`: adını bilmeyen çocuk oyunu nasıl tarif eder — ekranda görülen, yapılan ("çukur", "yiyen", "kare", "ağaç ev");
       birkaç oyunda birden geçebilir, geçtiği oyun azaldıkça puanı artar. Boşluklu olan yan yana aranır ("tek kart").
     4. "matematik olmasın", "yarışsız" → o kavram elenir. "7 yaşındayım", "3. sınıf" → yaş. "arkadaşımla" → çok kişilik.
     5. Olmayan oyun istenirse (YOK: araba, prenses, savaş …) Zıp bunu söyler ve en yakın kavramı gösterir.
   Yeni oyun: data/games.json `anlat` (en az 2 kavram; tools/build-catalog.js denetler). Yeni kavram: KAVRAM'a satır ekle.
   Testler: tests/zip-bul.mjs (cümle → oyun), tests/zip.spec.js (sayfada).
   ============================================ */

const ZipBul = (() => {
    // kavram: { ad: cümlede geçen sıfat ("Zıplamalı 4 oyun buldum"), kok: [sözcük başı], tam: [yalnız bu sözcük], ikili: [yan yana iki sözcük başı] }
    const KAVRAM = {
        zipla: { ad: 'zıplamalı', kok: ['zipl', 'zipz', 'hopla', 'hopp', 'sicra', 'platform', 'trambolin', 'mario', 'atlama', 'atlaya'], ikili: [['zip', 'zip']] },
        kos: { ad: 'koşmalı', kok: ['kosu', 'kosm', 'kosa', 'kostu', 'kovala', 'kacma', 'kacis', 'kacar', 'kacan', 'kacip', 'kaciy', 'subway'], tam: ['kos'] },
        yaris: { ad: 'yarışmalı', kok: ['yaris', 'rakip', 'rekabet', 'duello'] },
        hizli: { ad: 'hızlı', kok: ['hizli', 'refleks', 'heyecan', 'aksiyon', 'cabuk'] },
        sakin: { ad: 'sakin', kok: ['sakin', 'rahat', 'dinlen', 'yavas', 'acelesiz', 'uyku'] },
        ucma: { ad: 'uçmalı', kok: ['ucma', 'ucan', 'ucak', 'ucus', 'ucur', 'ucar', 'ucuy', 'havada', 'helikopter'] },
        uzay: { ad: 'uzayda geçen', kok: ['uzay', 'roket', 'gezegen', 'astronot', 'galaksi', 'yercekim', 'mars'], tam: ['aya', 'ayda'], haric: /^uzay(an|inca|ip|or|arak)/, ikili: [['uzay', 'gemi'], ['uzay', 'arac']] },
        hayvan: { ad: 'hayvanlı', kok: ['hayvan', 'sincap', 'tavsan', 'kedi', 'kope', 'kus', 'balik', 'inek', 'koyun', 'tavuk', 'aslan', 'kaplan', 'penguen', 'maymun', 'zurafa', 'kaplumbaga', 'kelebek', 'bocek', 'ordek', 'zebra', 'papagan', 'baykus', 'panda', 'koala', 'timsah', 'balina', 'yunus', 'hamster', 'civciv', 'esek', 'keci', 'horoz', 'kurbaga', 'tilki', 'geyik', 'solucan', 'salyangoz', 'karinca', 'orumcek'],
            tam: ['at', 'atli', 'ati', 'ayi', 'ayili', 'fil', 'filli', 'ari', 'arili', 'fare', 'fareli', 'kurt', 'kurtlu', 'deve'] },
        yilan: { ad: 'yılanlı', kok: ['yilan', 'slither', 'snake'] },
        canavar: { ad: 'canavarlı', kok: ['canavar', 'ejderha', 'yaratik', 'pokemon'] },
        futbol: { ad: 'futbollu', kok: ['futbol', 'penalti', 'kaleci', 'fifa', 'messi', 'ronaldo', 'stadyum'], tam: ['gol', 'gollu', 'goller', 'mac', 'maci', 'sut'] },
        spor: { ad: 'sporlu', kok: ['spor', 'hokey', 'basket', 'voleybol', 'tenis', 'bilardo'] },
        top: { ad: 'toplu', tam: ['top', 'topu', 'toplu', 'toplar', 'topla', 'topun'] },
        nisan: { ad: 'nişan almalı', kok: ['nisan', 'firla', 'firli', 'sapan', 'okcu', 'hedef', 'vurma', 'vuru', 'vurca', 'atis'], tam: ['ok', 'vur', 'oklu'] },
        patlat: { ad: 'patlatmalı', kok: ['patlat', 'patlam', 'patlay', 'patliy', 'candy'] },
        balon: { ad: 'balonlu', kok: ['balon'] },
        topla: { ad: 'toplamalı', kok: ['toplama', 'toplay', 'toplas', 'palamut', 'yildiz', 'topluyo'], tam: ['topla', 'toplar'] },
        altin: { ad: 'altınlı', kok: ['altin', 'hazine', 'maden', 'define', 'mucevher', 'elmas', 'kazma', 'kazmali'], tam: ['kazi'] },
        buyu: { ad: 'büyümeli', kok: ['yutma', 'yutan', 'yutmali', 'obur', 'buyume', 'buyut', 'buyuy', 'buyur', 'buyud', 'delik'], tam: ['yut', 'buyu'], haric: /^obur[uk]/ },
        kis: { ad: 'karlı', kok: ['kardan', 'kartop', 'buzlu', 'buzul', 'kislik', 'soguk', 'noel', 'yilbasi', 'kayak'], tam: ['kar', 'karli', 'karda', 'kis', 'kisin', 'buz', 'buzda'], ikili: [['kar', 'top'], ['kardan', 'adam']] },
        macera: { ad: 'maceralı', kok: ['macera', 'kesfet', 'kesfed', 'kesif', 'zindan', 'gorev', 'sovalye', 'seruven', 'savasci'] },
        labirent: { ad: 'labirentli', kok: ['labirent', 'kaybol', 'cikis'], ikili: [['yol', 'bul'], ['yolu', 'bul'], ['yolumu', 'bul'], ['yolunu', 'bul']] },
        bulmaca: { ad: 'bulmacalı', kok: ['bulmaca', 'bilmece', 'sudoku', 'zeka', 'mantik', 'cozme', 'cozmeli', 'beyin', 'akil', 'dusun'] },
        yapboz: { ad: 'yapbozlu', kok: ['yapboz', 'puzzle', 'pazil', 'pazl', 'pazel', 'jigsaw', 'parca'] },
        hafiza: { ad: 'hafızalı', kok: ['hafiza', 'hatirla', 'ezber', 'eslestir', 'eslesti'], ikili: [['akil', 'tut']] },
        kart: { ad: 'kartlı', kok: ['kartl', 'kartt', 'karti', 'iskambil'], tam: ['kart', 'uno'] },
        dedektif: { ad: 'dedektifli', kok: ['dedektif', 'gizli', 'ipucu', 'kayip', 'arama', 'bulmali', 'sakli', 'gizem'] },
        strateji: { ad: 'stratejili', kok: ['strateji', 'taktik', 'plan', 'fethet', 'fetih', 'savun', 'ordu', 'imparator'], ikili: [['kale', 'savun'], ['kale', 'koru']] },
        satranc: { ad: 'satranç', kok: ['satranc', 'chess', 'piyon'], tam: ['sah', 'sahi', 'sahini', 'sahmat', 'dama'], ikili: [['mat', 'et'], ['mat', 'ed']] },
        harita: { ad: 'haritalı', kok: ['harita', 'ulke', 'cografya', 'bayrak', 'baskent'], tam: ['dunya', 'dunyayi'] },
        boya: { ad: 'boyamalı', kok: ['boya', 'boyu', 'boym', 'firca'] },
        resim: { ad: 'resim yapmalı', kok: ['resim', 'resm', 'cizim', 'cizme', 'ciziy', 'cizio', 'cizer', 'cizdi', 'cizip', 'cizec', 'cizic', 'piksel', 'sanat', 'ressam', 'tablo'], tam: ['ciz'] },
        renk: { ad: 'renkli', kok: ['renk', 'reng', 'gokkusag'] },
        tasarla: { ad: 'tasarlamalı', kok: ['tasar', 'yarat', 'susle', 'emoji', 'avatar'], tam: ['hayal', 'hayali'], ikili: [['kendi', 'yap'], ['kendim', 'yap']] },
        insa: { ad: 'yapı kurmalı', kok: ['insa', 'lego', 'tugla', 'blok', 'minecraft', 'bina', 'yapim', 'mimar', 'sehir', 'sehri', 'roblox', 'robloks', 'maynkraf', 'maynk'], tam: ['yapi', 'kurmali', 'kurma'], ikili: [['ev', 'yap'], ['yapi', 'kur'], ['ev', 'kur']] },
        ucboyut: { ad: 'üç boyutlu', tam: ['3d', '3b'], ikili: [['uc', 'boyut'], ['3', 'boyut']] },
        muzik: { ad: 'müzikli', kok: ['muzik', 'ritim', 'ritm', 'sarki', 'piyano', 'melodi', 'dans', 'davul', 'nota'] },
        kod: { ad: 'kodlamalı', kok: ['kodla', 'robot', 'program', 'algoritma', 'yazilim', 'komut', 'scratch'], tam: ['kod', 'kodlu', 'kodu'], ikili: [['kod', 'yaz']] },
        bilgisayar: { ad: 'bilgisayarla ilgili', kok: ['bilgisayar', 'klavye', 'donanim', 'teknoloji', 'bilisim', 'parmak', 'tablet'], ikili: [['bilgisayar', 'parca']] },
        harf: { ad: 'harfli', kok: ['harf', 'alfabe', 'hece', 'okuma', 'sesli'], tam: ['abc'] },
        kelime: { ad: 'kelimeli', kok: ['kelime', 'sozcu', 'yazma', 'yazi', 'deyim', 'atasoz', 'turkce', 'wordle', 'scrabble', 'imla'], ikili: [['adam', 'asma'], ['isim', 'sehir']] },
        ingilizce: { ad: 'İngilizce', kok: ['ingiliz', 'english', 'yabanci'] },
        sayi: { ad: 'sayılı', kok: ['sayi', 'sayma', 'rakam'], tam: ['say'] },
        matematik: { ad: 'matematikli', kok: ['matemat', 'islem', 'hesap', 'hesab', 'cikarma', 'cikariy', 'carpim', 'carpma', 'bolme', 'dortislem', 'problem'], tam: ['mat', 'arti', 'eksi', 'toplam', 'toplami'], haric: /^carpma(d|y|s)/, ikili: [['topla', 'cikar'], ['dort', 'islem'], ['carpim', 'tablo']] },
        kesir: { ad: 'kesirli', kok: ['kesir', 'yarim', 'ceyrek', 'pizza'], tam: ['pasta'] },
        alisveris: { ad: 'alışverişli', kok: ['alisveris', 'market', 'dukkan', 'kasiyer', 'satici', 'restoran', 'lokanta', 'yemek', 'garson', 'musteri', 'mutfak', 'pisir', 'asci', 'hamburger', 'dondurmaci', 'bakkal'], tam: ['para', 'parali', 'kasa', 'kafe'] },
        fen: { ad: 'bilimle ilgili', kok: ['bilim', 'deney', 'fizik', 'laboratuvar', 'doga', 'elektrik'], tam: ['fen', 'fenli'] },
        ciftlik: { ad: 'çiftlikli', kok: ['ciftlik', 'ciftci', 'bahce', 'cicek', 'bitki', 'tarla', 'sebze', 'meyve', 'tohum', 'traktor', 'hasat', 'hasad'] },
        sekil: { ad: 'şekilli', kok: ['sekil', 'sekl', 'ucgen', 'geometri', 'yuvarlak', 'desen', 'oruntu', 'dikdortgen'], tam: ['kare', 'kareler', 'kareyi', 'daire'] },
        soru: { ad: 'sorulu', kok: ['soru', 'quiz', 'bilgi', 'genelkultur', 'milyoner', 'sinav', 'test'], tam: ['ders', 'dersli', 'derslerle'], ikili: [['genel', 'kultur'], ['soru', 'cevap']] },
        arkadas: { ad: 'arkadaşınla oynanan', kok: ['arkadas', 'kardes', 'birlikte', 'beraber', 'online', 'takim', 'karsilikli', 'ikimiz', 'kuzen', 'abim', 'ablam', 'annem', 'babam', 'sinifca'],
            ikili: [['iki', 'kisi'], ['2', 'kisi'], ['cok', 'kisi'], ['cok', 'oyuncu'], ['uc', 'kisi'], ['3', 'kisi'], ['4', 'kisi'], ['dort', 'kisi'], ['iki', 'oyuncu'], ['2', 'oyuncu'], ['butun', 'sinif'], ['tum', 'sinif']] },
        yeni: { ad: 'yeni', kok: ['yenil'], tam: ['yeni', 'yenisi'], ikili: [['son', 'eklenen'], ['yeni', 'gelen']] },
    };

    // Sitede olmayan türler: Zıp açıkça söyler, en yakınını gösterir (oyun = önce bunlar; yakin = yetmezse bu kavramlar)
    const YOK = [
        { ad: 'Arabalı', kok: ['araba', 'otomobil', 'motor', 'kamyon', 'formula', 'drift', 'taksi', 'otobus', 'minibus', 'metro'], oyun: ['cevap-kosusu', 'egim', 'obur-delik'], yakin: ['kos', 'hizli'] },
        { ad: 'Prensesli', kok: ['prenses', 'barbi', 'elsa', 'makyaj', 'giydir', 'elbise', 'moda', 'kuafor'], oyun: ['boyama', 'emoji-yapici', 'kardan-adam-bahcesi', 'tuval'], yakin: ['tasarla', 'boya'] },
        { ad: 'Dinozorlu', kok: ['dinozor', 'dino', 'trex'], oyun: ['kelime-canavarlari', 'zipla-topla', 'bilgi-yilani'], yakin: ['canavar', 'hayvan'] },
        { ad: 'Korkulu', kok: ['korku', 'zombi', 'hayalet', 'vampir'], oyun: ['labirent-dunyasi', 'bilgi-savunmasi', 'kelime-canavarlari'], yakin: ['macera', 'canavar'] },
        { ad: 'Savaşlı', kok: ['savas', 'silah', 'tufek', 'tabanca', 'dovus', 'kavga', 'asker', 'kilic', 'oldur', 'bomba', 'pubg', 'fortnite', 'tank', 'brawl'], oyun: ['satranc', 'bil-ve-fethet', 'bilgi-savunmasi', 'zipla-topla'], yakin: ['strateji'] },
        { ad: 'Denizde geçen', kok: ['gemi', 'korsan', 'deniz', 'okyanus', 'yuzme'], oyun: ['bilgi-madencisi', 'altin-avi', 'labirent-dunyasi'], yakin: ['macera', 'altin'] },
        { ad: 'Kahramanlı', kok: ['spider', 'batman', 'superman', 'marvel', 'ironman', 'kahraman'], oyun: ['zipla-topla', 'donanim-dagi', 'kod-macerasi', 'bilgi-savunmasi'], yakin: ['macera'] },
        { ad: 'Meslek', kok: ['polis', 'itfaiye', 'doktor', 'hemsire', 'hastane'], oyun: ['matematik-kafe', 'bilim-dedektifi', 'lego-world', 'bilgi-ciftligi'], yakin: ['alisveris'] },
        { ad: 'Trenli', kok: ['tren'], oyun: ['yapboz', 'cevap-kosusu'], yakin: ['kos', 'yapboz'] },
    ];

    // Oyunu seçtirmeyen istekler: "sen seç", "fark etmez", "eğlenceli bir şey" → Zıp seçer
    const SEN_SEC = ['surpriz', 'farketmez', 'rastgele', 'bilmi', 'bilmem', 'herhangi', 'eglence', 'komik', 'guzel', 'populer', 'super', 'oner', 'onerir', 'sec', 'secsene', 'secer', 'iyi', 'iyisi', 'herseyi', 'hersey', 'hepsi', 'sikil', 'karar'];
    // Oyun istemeden laf atan çocuğa Zıp karşılık verir (js/zip.js)
    const SOHBET = ['merhaba', 'selam', 'gunaydin', 'nasilsin', 'naber', 'tesekkur', 'sagol', 'slm', 'nbr', 'mrb', 'tsk', 'kimsin', 'adin', 'ismin', 'gorusuruz', 'seni', 'sen', 'senin'];

    const YAS_SOZ = { dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, onbir: 11, oniki: 12 };
    const SINIF_SOZ = { bir: 1, birinci: 1, iki: 2, ikinci: 2, uc: 3, ucuncu: 3, dort: 4, dorduncu: 4, bes: 5, besinci: 5, alti: 6, altinci: 6 };
    const RED = /^(olmasin|olmayan|olmadan|istemi|istemem|sevmi|sevmem|haric|disinda|degil|yok$)/;
    const EK_RED = /[^o]m[ae](sin|sinlar|yan|yanlar|yalim|mali)$/;                                // zıplaMAsın, koşMAyan
    // "Bir de", "istiyorum", "oyun" gibi sözcükler oyun aramaz; yanlış harf eşlemesine de girmez
    const BOS = new Set(('bi bisey war warmi oyun oyunu oyunlar oyunlari oyna oynamak oynayalim oynayacagim oynamali istiyorum isterim istedim ister istiyom bana ben benim bir biraz tane sey seyler olsun olan olur olsa gibi icin ile ve veya ya da de '
        + 'cok az en daha hem ama var varmi mi mu lazim lutfen hadi zip nasil hangi ne neler kac kim su bu o onu simdi sonra icinde icinden kisilik kisi oyuncu yas yasinda yasindayim sinif sinifa sinifta '
        + 'gidiyorum tek basima basina birsey seviyorum sevdigim severim bul bulur musun bulsana goster acaba kolay zor yapmak yapma yapmali yapalim yapayim yapan yapilan ogren ogrenmek ogretici egitici cocuk cocuklar kiz erkek kizlar erkekler icine beni bizi bize dunyasi dunyasinda seyi seyleri seye bulma bulmak bulan bulup bulmaya buluyoruz buluyorsun hani vardi varya olani olanlar olanlari olanda cift ciftler oburu gore arada anda biri birinin sana altta ustte ustten ustu usta basta bastan yari yariya basit hale orta ortaya calma isler modu dash arkada arkadan arkasi ustunde dersem tani adi seri varsa acik asli').split(' '));

    function katla(s) {
        return String(s == null ? '' : s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    }
    // "2+2", "1/2", "a b c": işaret ve tek harf sözcük ayrılınca kaybolmasın
    function isaretler(s) {
        return String(s == null ? '' : s).replace(/\d\s*[+x×*÷=]\s*\d/gi, '$& matematik ').replace(/\b\d\s*\/\s*\d+(?!\s*s[ıi]n)/g, '$& kesir ').replace(/(^|\s)a[\s,]*b[\s,]*c(?=\s|$)/gi, '$1abc');
    }
    function sozcukler(s) { return katla(s).split(/[^a-z0-9]+/).filter(Boolean).slice(0, 40); }

    // ── Yazım yanlışları ──
    // Sık yazılan bütün sözcükler: uzun sözcükte daha çok yanlış bağışlanır, kökten çok burası eşleşir
    const YAZILIS = ('ziplama ziplamali ziplayan ziplayarak ziplamak kosma kosmali kosan kosmak yarisma yarismali hizlica ucmali ucmak hayvanli hayvanlar yilanli canavarli futbol futbollu '
        + 'basketbol patlatma patlatmali balonlu toplama toplamali toplamak cikarma yildizli altinli buyumeli kardanadam kartopu maceraci labirentli bulmacali yapbozlu hafiza kartli satranc haritali '
        + 'boyama boyamali boyamak boyali resimli cizmek renkli renkler tasarlama tasarlamali legolu muzikli sarkili kodlama kodlamali robotlu bilgisayarda bilgisayarli harfler harfli harfleri kelimeler kelimeli '
        + 'ingilizce sayilar sayilari matematik matematikli carpma kesirler alisveris bilimsel ciftlikli sekiller sekilli sorular sorulu eslestirme arkadas arkadaslar arkadasim arkadasimla arkadaslarimla kardesim kardesimle '
        + 'kardesler ikikisilik prensesli arabali araba savasli dinozorlu dinozor korkulu korkunc').split(' ');
    const SOZ = ('bana selam yapmak yapma cocuklar sikildim komik guzel oynasam asmaca oyunu oyunlar oynamak oynayalim oynamali istiyorum isterim istedim yasindayim yasinda sinif sinifa sinifta gidiyorum seviyorum olsun kisilik ogrenmek ogretici eglenceli '
        + 'istemiyorum sevmiyorum olmasin olmayan bilmiyorum farketmez surpriz anaokulu birinci ikinci ucuncu dorduncu besinci altinci kolay kisa merhaba tesekkurler nasilsin').split(' ');
    const KISA = ['oyun', 'top', 'gol', 'kar', 'buz', 'kod', 'para', 'kart', 'yedi', 'sekiz', 'dokuz', 'oniki', 'onbir'];       // yalnız bütün sözcük olarak
    // Oyun tarifinde geçebilen ama aranmayan sıradan sözcükler: düzeltilip bir kavrama çevrilmesin (sözcük başı)
    const BILINEN = ('canim cani sikil sikici sevin sevgi sevdi seven aile akraba yapc yapic yapac oren oyni oyna zil anne baba dedem nine teyze amca hala okul ogren ogret sinav odev defter kitap kalem silgi canta masa sandalye pencere kapi araya '
        + 'sabah aksam gece ogle hafta bugun yarin dun zaman saat dakika saniye pazar sali carsamba persembe cuma ocak subat mayis haziran temmuz agustos eylul ekim kasim aralik gunes yagmur '
        + 'kucuk buyuk uzun genis dar ince kalin sicak ilik islak kuru temiz kirli mutlu uzgun kizgin yorgun aciktim susadim uyudu ekmek peynir cikolata dondurma seker elma armut muz cilek limon portakal corba tavuklu makarna '
        + 'geldi gitti geliyor gitmek gelmek yapti yapiyor bakti bakmak gordum gormek dedi demek diyor soyle konus anlat anladi biliyor biliyo baslat basla bitti bitir devam dursun durdu kaldi kalan '
        + 'telefon televizyon internet video film dizi cizgi izle izlemek dinle sarj ekran tusla fare tikla indir yukle acil kapat kazan kaybet puan bolum seviye baska digeri ayni farkli tamam olur peki belki '
        + 'gercek sahte dogru yanlis iyi kotu guclu zayif erken gec simdi hemen cabucak burada orada nerede neden niye nicin cunku kadar sadece yalniz bence sence bizim sizin onun bunun sunun herkes kimse hicbir '
        + 'elbet deneme dene ornek mesela turk turkiye istanbul ankara izmir bayram dogum gunu hediye parti misafir komsu mahalle park salincak kaydirak bisiklet kaykay saklambac ip atla deli salak aptal pantolon atki salon balkon asansor merdiven sokak teneffus servis oksur ates kulak burun ayak bacak ilac eczane boyun boynu karin karni asla sayin bakal baksa sayfa hasta iste zaten yine galiba hayir evet oldu tabii haydi yarin karar '
        + 'gitme giden gidiy gider cikma cikan cikti cikiy cikip acma acip acan takma takip takan koyma koyup koyan atma atan atip atiyo yurum yuruy tutma tutan birak cekip cekme ceken kirma kiran donen donme dondur '
        + 'giren girme inen inme binme binen alma alan alip verme veren verip yerde yerin yerden yukari asagi saga sola ileri geri disari uzerin ortada kenar kosede tane kare buyug kucug art yazan yaziyor koyuy koydu hakk hakt hak isaret yere buluy bulac bulup bulay buldu cocug adami basiy dokun gorun duruy kere '
        + 'taniy tanid tanit tanis hazir okur okun okuy gecis gecil gecir gecm destek ucret cocuk bulun gelir gelis gelin gelen gelec kisim secil secim secip ilerl arasi dugme dugum baski ustal kullan akici basac basin ardin vadi goster kalir kalin kalma kalsa boyle alisk '
        + 'adlari adini bekle hopar oteki karsi yamac doruk kablo terim makin dikkat becer klasik yanin kategor demet korkm yumus iner egik eglen sevil format hayat tasi paylas mesaj olmak olmus oluyo olust ayri anlam serisi rozet oyunu oyuna oyunl oyund oyunc surum derke bitin '
        + 'biter modun bilem bilin bagl dagarc yapm yapil yapab yapay yapip artan artir artar artik arttik kavram birebir temel kayna alisti algi agir katla kurar kural duser dusuk dusur dustu hizi hissi hisse panod girer girin giris girip karis donus doner bulus yerse bogum '
        + 'olum akar akis basis basar basil hatas hatal turla denk denge birim degis sure hareket cogal uygun uzams coz cozu coze olcu cikin yenid yerler kuzey vapur tasit osman otur aralig soluk sinir sabir dikey derin konu gozle madde enerj ilisk kapan kontrol kapsul dunyad '
        + 'dunyan calil kilit kaybed bakis bakar gorur goren gorus gorsel yonlen yonet diled istedi istey taban olustu gerek bilnet koordin tarz cekil ceker cekti aktif pasif kadem kultur sozlu bilge katil duzen guven solma stres uyar kiyme risk ayrim cayir panel kestan doyan gulum '
        + 'sans koca verim acin yanil bilinc kovay kovad kapak firtin yansi sonuc yillar cevre itis harca cisim tarayi sezdi kutle mesafe tavan kanat cirp pist oncek onceden once saydam merkez imlec sesi sesler koyar yurur ortam taraf cevrim ortak havuz zorla iletis onemli '
        + 'yoksa demey bota takib elini elind hep dev kap kes kal kur kas gor ten tan can yaz duran durur deyin bilere sora sorm sordu siliy silm bulca birbir takil ekil bildik kacir bembey yuzun yuzen yakal bitm calis acar canla sokc soku geci boyut yuru gezil gezin etraf gidi gidec uzaga uzakt bakip yaniyo yanma varma tak dusuy katliy kismi donuy asil '
        + 'sesle yanit yazar yazarak yazarsan yazarken tikir renklen aradaki uzar kopuk kopug sabun yarida rakib yardim varinca sayarak parmag ciksin olanlar sekizde altida alabil bilmeyen zarf posta tanir yazili giremez kalinca begenil saskin yapars parlar aceleci cakisin dersi bilir birden sakliy saklay saklars adli yedek birlig kisiye uzakta '
        + 'tabak tabag bambu kavano malzem uyuy gelsin gumus bronz patika dere ver yap arda uza album aranan desteg gezgi arkasi kanit soluyan aciklar aciklam muze saklan dizer model modda asan kisinin bonus yuzdey kivri').split(' ')
        .filter((w) => w.length > 2);
    const AYRI = ['oyun', 'boya', 'kosu', 'lego', 'uzay', 'harf'];                    // bitişik yazılınca ayrılan kısa kökler ("imla" değil: "arkadaşımlan")
    const bilinen = (w) => BILINEN.some((r) => (r.length < 4 ? w === r : w.startsWith(r)));

    // `gorunus` sözcüğü w'ye uyuyor mu? Uzun kök: başı aynı. Kısa kök (kup, tas, ev): arkasında yalnız ek olabilir ("evleri" evet, "tasarla" hayır)
    const EKLER = /^(?:s[iu]z|c[iu]|l[iu]k?|l[ae]r?|[dt][ae]n?|k[iu]|n?[iu]n|n?[iu]|[ae]|y[iuae]|s[iu]|m[ae]k?|[iu]p|[ae][nr]|[iu]yo\w*|[dt][iu]\w?)*$/;
    const uyar = (w, a) => w.startsWith(a) && (a.length > 3 || EKLER.test(w.slice(a.length)));

    // Q klavyede yan yana tuşlar + duyduğu gibi yazınca karışan harfler → düşük ceza
    const YAKIN = (() => {
        const S = {}, ekle = (a, b, c) => { if (a !== b) for (const k of [a + b, b + a]) S[k] = Math.min(S[k] || 9, c); };
        const sira = [['qwertyuiopgu', 0], ['asdfghjklsi', 0.25], ['zxcvbnmoc', 0.75]];       // ı ğ ü / ş i / ö ç: aksansız yazılmış yerleri
        const N = sira.flatMap(([s, k], y) => [...s].map((h, x) => ({ h, x: x + k, y })));
        for (const p of N) for (const q of N) if (Math.hypot(p.x - q.x, p.y - q.y) < 1.3) ekle(p.h, q.h, 0.7);
        for (const a of 'aeiou') for (const b of 'aeiou') ekle(a, b, 0.5);
        for (const k of ['bp', 'dt', 'gk', 'sz', 'vf', 'mn', 'cs', 'jc', 'gy', 'lr', 'zj']) ekle(k[0], k[1], 0.4);
        for (const k of ['wv', 'qk', 'iy']) ekle(k[0], k[1], 0.2);
        return S;
    })();
    const SESLI = /[aeiou]/, DUSEN = /[ghynrl]/;
    /* w'nin (yazılan) k'ye (doğrusu) uzaklığı: her yanlışın bir cezası var. on: k'nin tamamı w'nin BAŞINA uysun yeter (gerisi ek).
       Döner: [ceza, w'de kaç harf tüketildi] */
    function uzaklik(w, k, on) {
        const n = k.length, m = Math.min(w.length, on ? n + 3 : w.length);
        let ust2 = null, ust = [0];
        for (let j = 1; j <= m; j += 1) ust[j] = ust[j - 1] + (j === 1 ? 1.2 : 1);
        for (let i = 1; i <= n; i += 1) {
            const h = k[i - 1], bas = i === 1 ? 0.25 : 0, bas2 = i === 1 ? 0.6 : 0;   // ilk harf çoğunlukla doğrudur
            const eksik = h === k[i - 2] ? 0.2 : SESLI.test(h) ? 0.55 : DUSEN.test(h) ? 0.7 : 0.9;
            const sat = [ust[0] + eksik + bas2];
            for (let j = 1; j <= m; j += 1) {
                const y = w[j - 1];
                const fazla = y === w[j - 2] ? 0.2 : SESLI.test(y) ? 0.65 : YAKIN[y + h] || YAKIN[y + (w[j - 2] || '')] ? 0.7 : 1;
                let en = Math.min(ust[j] + eksik + bas2, sat[j - 1] + fazla, ust[j - 1] + (y === h ? 0 : YAKIN[y + h] ? YAKIN[y + h] + bas : 1 + bas2));
                if (ust2 && j > 1 && y === k[i - 2] && w[j - 2] === h) en = Math.min(en, ust2[j - 2] + 0.65);   // yer değiştirme
                sat[j] = en;
            }
            ust2 = ust; ust = sat;
        }
        if (!on) return [ust[m], m];
        let en = 0;
        for (let j = 1; j <= m; j += 1) if (ust[j] <= ust[en]) en = j;
        return [ust[en], en];
    }
    const pay = (u) => (u < 3 ? 0 : [0.5, 0.95, 1.15, 1.45, 1.8, 2.1][u - 3] || 2.4);     // bu uzunlukta en çok bu kadar ceza

    let sozluk = null;
    function sozlukKur() {
        const S = new Map(), ekle = (w, on) => { if (w && (w.length > 3 || !on) && !S.has(w)) S.set(w, on); };
        for (const w of YAZILIS) ekle(w, true);
        for (const w of SOZ.concat(KISA)) ekle(w, false);
        for (const k of Object.values(KAVRAM)) { for (const w of k.kok || []) ekle(w, true); for (const w of k.tam || []) if (w.length > 2) ekle(w, false); }
        for (const y of YOK) for (const w of y.kok) ekle(w, true);
        return [...S];
    }
    const taninir = (w) => BOS.has(w) || RED.test(w) || /^\d/.test(w) || w in YAS_SOZ || w in SINIF_SOZ || /^(yas|sinif|anaokul|anasinif|kres|ortaokul|bebek|kucuk|kolay|zorlu|kisa)/.test(w) || w === 'zor' || w === 'fark'
        || SOHBET.some((r) => w === r || (r.length > 4 && w.startsWith(r))) || SEN_SEC.some((r) => w === r || (r.length > 4 && w.startsWith(r)))
        || YOK.some((k) => k.kok.some((r) => w.startsWith(r))) || Object.values(KAVRAM).some((k) => (k.tam && k.tam.includes(w)) || (k.kok && k.kok.some((r) => w.startsWith(r))) || (k.ikili && k.ikili.some(([a]) => w === a)));

    // Tanınmayan sözcüğün en yakın doğrusu: { w: düzeltilmiş (eki korunur), ceza } ya da null. ek: oyun adları ve anahtarlar
    const ani = new WeakMap();                                                       // aynı sözcük yeniden düzeltilmesin (oyun listesi başına)
    function duzelt(w, ek, enAz) {
        if (!ek || enAz) return duzeltAra(w, ek, enAz);
        let H = ani.get(ek);
        if (!H || H.size > 500) ani.set(ek, H = new Map());
        if (!H.has(w)) H.set(w, duzeltAra(w, ek));
        return H.get(w);
    }
    function duzeltAra(w, ek, enAz) {
        if (w.length < 3 || (bilinen(w) && w.length < 7)) return null;
        const siki = !!enAz || bilinen(w);                                           // tanıdık sözcük: ancak çok benziyorsa ("saatranç")
        sozluk = sozluk || sozlukKur();
        let en = null;
        if (!SESLI.test(w)) {                                                        // "ftbl", "mtmtk": yalnız sessizler yazılmış
            const isk = (k) => k.replace(/[aeiou]/g, '');
            const k = sozluk.filter(([a]) => isk(a) === w).sort((a, b) => a[0].length - b[0].length)[0]
                || sozluk.filter(([a]) => isk(a).length > 2 && w.startsWith(isk(a))).sort((a, b) => isk(b[0]).length - isk(a[0]).length)[0];
            return k ? { w: k[0], ceza: 1 } : null;
        }
        for (const bicim of new Set([w, w.replace(/x/g, 'ks').replace(/ph/g, 'f').replace(/ch/g, 'c').replace(/sh/g, 's').replace(/(.)\1/g, '$1')])) {
            for (const [k, on, dar] of ek ? sozluk.concat(ek) : sozluk) {
                if (siki && k.length < (enAz || 7)) continue;
                if (Math.abs(bicim.length - k.length) > (on ? 99 : 4) || bicim.length < k.length - 4) continue;
                const sinir = siki ? (enAz ? 1 : 0.7) : pay(Math.min(k.length, bicim.length + 1)) * (dar ? 0.65 : 1);   // tarif sözcüğüne ancak çok benziyorsa
                const [d, j] = uzaklik(bicim, k, on);
                if (d > sinir) continue;
                const puan = d / sinir - k.length * 0.035 + (bicim.length - j) * 0.03;     // uzun ve bütününe uyan öne
                if (!en || puan < en.puan) en = { puan, ceza: d, w: k + bicim.slice(j) };
            }
        }
        return en;
    }

    const ekte = (w, ek) => (ek || []).some(([a]) => w.startsWith(a)) || !!(ek && ek.kisa) && ek.kisa.some((a) => uyar(w, a));   // oyunların kendi sözcüğü mü

    // Bitişik ("hayvanlıboyama", "5yaşındayım"), bölünmüş ("yap boz") ve yanlış yazılmış sözcükler → tanınan sözcükler
    function toparla(T, ek) {
        const adlar = ek || [], bilinir = (w) => taninir(w) || ekte(w, adlar);
        const kokler = Object.values(KAVRAM).flatMap((k) => k.kok || []).concat(YOK.flatMap((y) => y.kok), 'oyun', 'istiyorum', 'anaokul');
        const A = [];
        for (const t of T) {
            const w = t.replace(/(.)\1{2,}/g, '$1');                                     // "oyuuuun"
            const r = /^(\d{1,2})([a-z]{3,})$/.exec(w);
            if (r) { A.push(r[1], r[2]); continue; }
            let kes = 0;
            if (w.length > 8 && !BILINEN.some((b) => b.length > 3 && w.startsWith(b))) {
                for (let i = 3; i < w.length - 3 && !kes; i += 1) {
                    const bas = w.slice(0, i);
                    if (kokler.some((k) => (k.length > 4 || AYRI.includes(k)) && w.startsWith(k, i)) && (taninir(bas) || /^(ve|ile)$/.test(bas)) && !kokler.some((k) => k.length > i && w.startsWith(k))) kes = i;
                }
            }
            if (kes) A.push(w.slice(0, kes).replace(/(l[iu])ve$/, '$1'), w.slice(kes)); else A.push(w);
        }
        const B = [];
        for (let i = 0; i < A.length; i += 1) {
            const a = A[i], b = A[i + 1];
            if (b && (!bilinir(a) || !bilinir(b)) && !/^\d/.test(a) && kokler.some((k) => k.length > 3 && k.length > a.length && (a + b).startsWith(k))) { B.push({ w: a + b, ceza: 0 }); i += 1; continue; }
            if (bilinir(a)) {
                // "bilgiayar" bilgi ile başlar ama bilgisayardır: tanınan kısa kökten çok daha uzun bir sözcüğe benziyorsa o
                const kok = Math.max(0, ...kokler.filter((k) => a.startsWith(k)).map((k) => k.length));
                const uzun = kok && a.length > kok + 3 && !YAZILIS.includes(a) ? duzelt(a, adlar.filter(([k]) => k.length > kok + 2), kok + 3) : null;
                B.push(uzun ? { w: uzun.w, ceza: uzun.ceza } : { w: a, ceza: 0 });
                continue;
            }
            // Yumuşayan son harf: "parmağın", "ağacı", "kitabı" → kökü bulunsun
            const yum = kokler.concat(adlar.map(([k]) => k)).filter((k) => k.length > 3 && /[kpt]$/.test(k) && a.length > k.length && a.startsWith(k.slice(0, -1) + { k: 'g', p: 'b', t: 'd' }[k.slice(-1)]) && SESLI.test(a[k.length])).sort((x, y) => y.length - x.length)[0];
            if (yum) { B.push({ w: yum + a.slice(yum.length), ceza: 0 }); continue; }
            const d = duzelt(a, adlar);
            B.push(d ? { w: d.w, ceza: d.ceza } : { w: a, ceza: 0 });
        }
        return B;
    }

    // Sözcüğün istediği kavramlar (birden çok olabilir: "toplama" = toplamak ve toplama işlemi)
    function kavramlari(T, i) {
        const w = T[i], L = [];
        for (const [id, k] of Object.entries(KAVRAM)) {
            if (k.haric && k.haric.test(w)) continue;                                // "uzayan" uzay değil, "çarpmadan" çarpma işlemi değil
            if (k.ikili && i + 1 < T.length && k.ikili.some(([a, b]) => w === a && T[i + 1].startsWith(b))) { L.push(id); L.cift = (L.cift || 0) + 1; }
            else if ((k.tam && k.tam.includes(w)) || (k.kok && k.kok.some((r) => w.startsWith(r)))) L.push(id);
        }
        // "bilgisayar" soru (bilgi) değildir: kısa kökün kavramı, onu içeren çok daha uzun kök de uyuyorsa düşer
        const boy = (id) => Math.max(0, ...(KAVRAM[id].kok || []).filter((r) => w.startsWith(r)).map((r) => r.length), (KAVRAM[id].tam || []).includes(w) ? w.length : 0);
        const en = Math.max(...L.map(boy));
        for (let k = L.length - 1; k >= 0; k -= 1) if (boy(L[k]) && boy(L[k]) < en - 3) L.splice(k, 1);
        return L;
    }
    function yasBul(T) {
        for (let i = 0; i < T.length; i += 1) {
            const sonra = T[i + 1] || '', w = T[i];
            const m = /^(\d{1,2})(yas\w*)?$/.exec(w);
            const n = m ? +m[1] : YAS_SOZ[w];
            if (n >= 3 && n <= 15 && (/^y(as|s$)/.test(sonra) || (m && m[2]))) return { yas: [n, n], i };
            const s = m && !m[2] ? +m[1] : SINIF_SOZ[w];
            if (s >= 1 && s <= 8 && /^sinif/.test(sonra)) return { yas: [s + 5, s + 6], i };
            if (/^(anaokul|anasinif|kres|bebek)/.test(w)) return { yas: [4, 5], i };
            if (/^kucuk/.test(w) && /^(kardes|cocuk|kuzen)/.test(sonra) && /^icin/.test(T[i + 2] || '')) return { yas: [4, 5], i, son: i + 2 };
            if (/^ortaokul/.test(w)) return { yas: [10, 12], i };
        }
        return { yas: null, i: -1 };
    }

    /* Cümleyi çözer →
       gruplar [{ L: [kavram…], w: sözcük }] : her grup istenir, grubun içindekilerden biri yeter
       ret [kavram…] · sozler [{ w, yanlis? }] : kavram olmayan sözcükler (oyun adı / anahtar) · yas · yok · senSec · zorluk (-1 kolay, 1 zor) · kisa */
    let sonD = null;                                                                 // aynı cümle yaş yaş yeniden sorulur: bir kez düzeltilir
    function coz(metin, ek) {
        if (!sonD || sonD.metin !== metin || sonD.ek !== ek) sonD = { metin, ek, D: toparla(sozcukler(isaretler(metin)), ek) };
        const D = sonD.D, T = D.map((d) => d.w), Y = yasBul(T);
        const c = { T, gruplar: [], ret: [], sozler: [], yas: Y.yas, yok: null, yokSoz: '', senSec: false, sohbet: false, zorluk: 0, kisa: false, kisi: 0, tahmin: false, bos: !T.length };
        // Hemen ardından "olmasın / istemiyorum" gelen ya da "-sız" ile biten sözcük istenmiyor
        const redMi = (i) => {
            if (T[i].length > 6 && /s[iu]z$/.test(T[i]) && !/^(sessiz|acelesiz)/.test(T[i])) return true;
            if (EK_RED.test(T[i])) return true;
            if (RED.test(T[i + 1] || '')) return true;
            return RED.test(T[i + 2] || '') && !/^(ve|ama|fakat)$/.test(T[i + 1]) && !kavramlari(T, i + 1).length;
        };
        for (let i = 0; i < T.length; i += 1) {
            const w = T[i];
            if (i === Y.i) { if (Y.son) i = Y.son; continue; }
            if (/^(tek|internetsiz|yalniz)$/.test(w) && (w !== 'tek' || /^(kisi|bas)/.test(T[i + 1] || ''))) { c.kisi = 1; continue; }
            if (/^\d$/.test(w) && /^(kisi|oyuncu)/.test(T[i + 1] || '')) c.kisi = +w;
            if (/^kolay/.test(w)) { c.zorluk = -1; continue; }
            if (w === 'zor' || /^zorlu/.test(w)) { c.zorluk = 1; continue; }
            if (/^kisa/.test(w)) { c.kisa = true; continue; }
            const y = YOK.find((k) => k.kok.some((r) => w.startsWith(r)));
            if (y) { if (!redMi(i) && !c.yok) { c.yok = y; c.yokSoz = w; } continue; }
            const L = kavramlari(T, i);
            if (L.length) {
                const cift = L.cift && L.cift === L.length;
                if (redMi(i + (cift ? 1 : 0))) c.ret.push(...L);
                else {
                    c.gruplar.push({ L: L.slice(), w: cift ? w + T[i + 1] : w, W: cift ? [w, T[i + 1]] : [w], ilk: cift ? w.length : 0 });
                    if (D[i].ceza >= 1) c.tahmin = true;                             // çok yanlış yazılmış: Zıp "sanırım" der
                }
                if (cift) i += 1;                                                   // "çarpım tablosu": ikinci sözcük ayrıca aranmaz
                continue;
            }
            if (SEN_SEC.some((r) => w === r || (r.length > 4 && w.startsWith(r))) || (w === 'fark' && /^et/.test(T[i + 1] || '')) || (w === 'sen' && /^s\w{1,3}$/.test(T[i + 1] || ''))) { c.senSec = true; continue; }
            if (SOHBET.some((r) => w === r || (r.length > 4 && w.startsWith(r)))) { c.sohbet = true; continue; }
            if (BOS.has(w) || /^oyn/.test(w) || w in YAS_SOZ || w in SINIF_SOZ || RED.test(w) || /^\d{1,2}$/.test(w) || /^(yas|sinif)/.test(w)) continue;
            if (!ekte(w, ek) && (w.length < 3 || bilinen(w))) { c.konusuz = true; continue; }
            c.sozler.push({ w, ret: !EK_RED.test(w) && redMi(i), ceza: D[i].ceza });    // "top düşmesin" oyunun kendisidir, istememek değil
        }
        // Yalnız "oyun oynamak istiyorum" dedi: Zıp seçer
        if (T.length && !c.gruplar.length && !c.sozler.length && !c.yok && !c.ret.length && !c.sohbet && !c.konusuz) c.senSec = true;
        return c;
    }

    const adDizini = new WeakMap();
    function dizin(o) {
        let d = adDizini.get(o);
        if (!d) {
            const ad = sozcukler(o.name || o.title).filter((w) => !BOS.has(w)), G = (o.gorunus || []).map(katla);
            d = { ad: ad.filter((w) => w !== 'adam'), tamAd: ad.join(' '), anahtar: (o.anahtar || []).map(katla), anlat: o.anlat || [],      // "ok atan adam" Kardan Adam değil
                gorunus: G.filter((w) => !w.includes(' ')), kalip: G.filter((w) => w.includes(' ')) };
            adDizini.set(o, d);
        }
        return d;
    }
    const cokKisilik = (o) => !!o.online || !!(o.players_range && (o.players_range[1] === null || o.players_range[1] > 1));
    const kimlik = (o) => o.id || o.slug;

    function kavramPuani(o, id, yeni) {
        if (id === 'arkadas') return cokKisilik(o) ? (o.online ? 5 : 4) : 0;
        if (id === 'yeni') { const i = yeni.indexOf(kimlik(o)); return i < 0 ? 0 : 5 - i / 100; }   // en yeni en başta
        const k = dizin(o).anlat.indexOf(id);                                        // en belirgin özellik başta
        return k < 0 ? 0 : Math.max(4, 10 - k);
    }
    // Yazdığı bir oyunun adı mı? ("tetris", "zıpla topla", "satrançlı")
    function adPuani(o, cumle) {
        const ad = dizin(o).tamAd;
        if (cumle.length < 3 || !ad) return 0;
        if (cumle === ad) return 40;
        if (cumle.length > 3 && (ad.startsWith(cumle + ' ') || cumle.startsWith(ad + ' '))) return 30;
        return !ad.includes(' ') && cumle.startsWith(ad) ? 28 : 0;
    }
    // Oyuna özgü sözcük ("palamut", "kaleci") ya da adındaki bir sözcük
    function sozPuani(o, w) {
        const d = dizin(o);
        if (d.anahtar.some((a) => w.startsWith(a))) return 12;
        return w.length > 3 && d.ad.some((a) => a.length > 3 && (a.startsWith(w) || (w.startsWith(a) && w.length < a.length + 5))) ? 14 : 0;
    }

    const gorunusu = (o, w) => dizin(o).gorunus.some((a) => uyar(w, a));

    const tarifte = (o, t) => (t.kalip ? dizin(o).kalip.includes(t.kalip) : gorunusu(o, t.w));

    const ekler = new WeakMap();                                                     // oyun listesi → [oyun adı / anahtar sözcüğü, ön ek mi]
    function ekSozler(oyunlar) {
        let E = ekler.get(oyunlar);
        if (!E) {
            const S = new Set();
            const K = new Set();
            for (const o of oyunlar) { const d = dizin(o); for (const w of d.ad.concat(d.anahtar)) (w.length < 4 ? K : S).add(w); }
            const G = new Set();
            for (const o of oyunlar) for (const w of dizin(o).gorunus) if (w.length < 4) K.add(w); else if (!S.has(w)) G.add(w);
            E = [...S].map((w) => [w, true, false]).concat([...G].map((w) => [w, true, true]));
            E.kisa = [...K];
            ekler.set(oyunlar, E);
        }
        return E;
    }

    /* oyunlar: katalog kayıtları (id|slug, name|title, age, minutes, section, anlat, anahtar, online, players_range)
       ayar: { yas: [min, max] (seçili yaş rafı), yeni: [yeni oyunların kimliği] }
       → { durum: 'buldu' | 'yakin' (o tür yok, yakını var) | 'sec' (Zıp seçti) | 'sohbet' | 'yok' (anlaşılmadı) | 'bos', oyunlar, adlar: ['zıplamalı', …], yokAd, yas,
             tam: hepsine uyan sayısı, tahmin: yazı çok yanlıştı, Zıp tahmin etti,
             belirgin: ilk oyun tarifiyle öne çıktı ("yuvarlak delik") → Zıp "Bunu mu anlattın?" der } */
    function ara(metin, oyunlar, ayar) {
        const A = ayar || {}, c = coz(metin, ekSozler(oyunlar)), yeni = A.yeni || [];
        const yas = c.yas || A.yas || null;
        const sonuc = (durum, L, adlar) => ({ durum, oyunlar: L, adlar: adlar || [], yokAd: c.yok ? c.yok.ad : '', yas, yasSoylendi: !!c.yas, tahmin: c.tahmin });
        if (c.bos) return sonuc('bos', []);

        // İstenmeyen kavram oyunun belirgin özelliğiyse (ilk beş) oyun hiç gelmez
        const uygun = oyunlar.filter((o) => (!yas || (o.age[0] <= yas[1] && o.age[1] >= yas[0])) && (!c.kisa || o.minutes <= 3) &&
            (!c.kisi || (c.kisi === 1 ? !o.online : o.players_range && (o.players_range[1] === null || o.players_range[1] >= c.kisi))) &&
            !c.ret.some((id) => (id === 'arkadas' ? cokKisilik(o) : dizin(o).anlat.slice(0, 5).includes(id))));

        // "toplama çıkarma" işlemdir; yalnız "toplama" palamut toplamak da olabilir, toplama işlemi de
        const islem = c.gruplar.some((g) => g.L.includes('matematik') || g.L.includes('sayi'));
        const istek = [];                                                            // [{ L: kavramlar (biri yeter), W: bunu söyleyen sözcükler }]
        for (const g of c.gruplar) {
            const L = g.L.includes('topla') && /^toplama/.test(g.w) ? (islem ? ['matematik'] : ['topla', 'matematik']) : g.L, e = istek.find((x) => x.L.join() === L.join());
            if (e) e.W.push(...g.W); else istek.push({ L, W: g.W.slice() });
        }

        const ozel = [], tarif = [];                                                 // ozel: oyuna özgü sözcük / ad · tarif: görünüş ({ w } ya da { kalip })
        for (const g of c.gruplar) if (g.w.length > 3 && oyunlar.some((o) => dizin(o).anahtar.some((a) => a.length > g.ilk && g.w.startsWith(a)))) ozel.push(g.w);   // "sincap" hem hayvan hem anahtar
        for (const s of c.sozler) {
            if (s.ret) continue;
            if (oyunlar.some((o) => sozPuani(o, s.w))) ozel.push(s.w);
            else if (oyunlar.some((o) => gorunusu(o, s.w))) tarif.push({ w: s.w }); else continue;
            if (s.ceza >= 1) c.tahmin = true;
        }
        const duz = ' ' + c.T.join(' ');
        for (const k of new Set(oyunlar.flatMap((o) => dizin(o).kalip))) if (duz.includes(' ' + k)) tarif.push({ kalip: k });
        // "arabaları yutan": araba oyunu yok ama tarif edilen oyunda araba var → yok deme, onu getir
        if (c.yok && istek.length + ozel.length + tarif.length && oyunlar.some((o) => gorunusu(o, c.yokSoz) && (istek.some((r) => r.L.some((id) => kavramPuani(o, id, yeni))) || tarif.some((t) => tarifte(o, t))))) { tarif.push({ w: c.yokSoz }); c.yok = null; }
        const seyrek = new Map(tarif.map((t) => [t, Math.max(4, 10 - oyunlar.filter((o) => tarifte(o, t)).length) + (t.kalip ? 5 : 0)]));
        const cumle = c.T.filter((w) => !BOS.has(w)).join(' ');
        const adlar = [...new Set(istek.map((r) => KAVRAM[r.L[0]].ad))].slice(0, 3);
        const asil = istek.length + ozel.length, toplam = asil + tarif.length;

        if (!toplam) {
            if (c.yok) return sonuc('yakin', yakinlar(c.yok, uygun, yeni));
            const kisit = c.yas || c.zorluk || c.kisa || c.kisi || c.ret.length;
            if (c.sohbet && !c.senSec && !kisit) return sonuc('sohbet', []);
            return c.senSec || (kisit && !c.sozler.length) ? sonuc('sec', karistir(uygun, c.zorluk)) : sonuc('yok', []);
        }

        const P = [];
        for (const o of uygun) {
            const ad = adPuani(o, cumle);
            let p = 0, tutan = 0, konu = ad > 0;
            for (const { L, W } of istek) {
                const k = Math.max(...L.map((id) => kavramPuani(o, id, yeni))), g = W.filter((w) => gorunusu(o, w)).length;
                if (k || g) { tutan += 1; p += k ? k + Math.min(g, 2) * 2 : 5 + Math.min(g, 3) * 2; if (g || (L[0] !== 'arkadas' && L[0] !== 'yeni')) konu = true; }
            }
            const kavram = tutan;
            for (const w of ozel) { const s = sozPuani(o, w) || (gorunusu(o, w) ? 7 : 0); if (s) { tutan += 1; p += s; konu = true; } }
            const asilTutan = tutan;
            for (const t of tarif) if (tarifte(o, t)) { tutan += 1; p += seyrek.get(t); konu = true; }
            for (const g of c.gruplar) if (g.w.length > 3 && dizin(o).ad.some((a) => a.length > 3 && g.w.startsWith(a))) p += 4;   // adında da geçiyor ("okçu")
            if (p && c.zorluk) p += (c.zorluk < 0 ? 12 - o.age[0] : o.age[0]) * 0.3;
            if (p || ad) P.push({ o, p, s: p + ad, tutan, kavram, asilTutan, konu });
        }
        P.sort((a, b) => b.tutan - a.tutan || b.s - a.s);
        // Söylenenlerin hepsine uyanlar; üçten azsa bir eksiğiyle uyanlardan (konusu tutanlar önce) tamamlanır
        // Uzun tarifte hiçbiri hepsini tutmayabilir: o zaman en çok tutanlar
        let S = P.filter((r) => r.tutan === toplam);
        const taban = Math.max(1, Math.min(toplam - 1, P.length ? P[0].tutan : 0));
        if (S.length < 3) S = S.concat(P.filter((r) => r.tutan < toplam && r.tutan >= taban && r.konu).sort((a, b) => b.s - a.s).slice(0, 6 - S.length));
        if (!S.length) return c.yok ? sonuc('yakin', yakinlar(c.yok, uygun, yeni)) : sonuc('yok', []);
        // Kavram yalnız yan özelliği olan oyunlar, güçlü uyanlar varken listeyi uzatmasın
        // Aynı oyunun iki kartı varsa (tek kişilik + online) biri yeter: arkadaş istendiyse online olan üstte zaten
        const esik = Math.max(...S.map((r) => r.p)) * 0.55, gorulen = new Set();
        S = S.filter((r) => !gorulen.has(kimlik(r.o)) && gorulen.add(kimlik(r.o))).filter((r, i) => i < 4 || r.p >= esik).slice(0, 12);
        const cevap = sonuc(c.yok ? 'yakin' : 'buldu', S.map((r) => r.o), adlar);
        cevap.tam = S.filter((r) => r.asilTutan === asil).length;                    // tarifin her sözcüğü tutmasa da istenen kavramlar tutuyorsa tamdır
        cevap.belirgin = S[0].tutan > S[0].kavram && (S.length === 1 || S[0].tutan > S[1].tutan);
        return cevap;
    }

    // Sitede olmayan tür: önce elle seçilenler, sonra yakın kavramlar; en çok 4
    function yakinlar(y, L, yeni) {
        const S = y.oyun.map((s) => L.find((o) => kimlik(o) === s && !o.online) || L.find((o) => kimlik(o) === s)).filter(Boolean);
        for (const id of y.yakin) {
            for (const o of L.filter((x) => kavramPuani(x, id, yeni) > 6)) if (S.length < 4 && !S.includes(o)) S.push(o);
        }
        return S.slice(0, 4);
    }

    // "Sen seç": farklı bölümlerden birer oyun (rastgele); 4 öneri yeter
    function karistir(L, zorluk, rast) {
        const r = rast || Math.random;
        const K = L.map((o) => ({ o, s: r() + (zorluk ? zorluk * o.age[0] * 0.2 : 0) })).sort((a, b) => b.s - a.s).map((x) => x.o);
        const gorulen = new Set(), S = [];
        for (const o of K) { const b = o.section || o.subject; if (!gorulen.has(b)) { gorulen.add(b); S.push(o); } }
        for (const o of K) if (S.length < 4 && !S.some((x) => kimlik(x) === kimlik(o))) S.push(o);
        return S.slice(0, 4);
    }

    return { ara, coz, ekSozler, KAVRAM, YOK };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ZipBul;
