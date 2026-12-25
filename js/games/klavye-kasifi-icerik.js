/* ============================================
   Klavye Kâşifi — kısım ve bölüm içeriği (modülden ÖNCE yüklenir: data/games.json files.js sırası)
   --------------------------------------------
   Tıkır'ın Gezi Defteri: her kısım haritada bir duraktır, her turun bir fotoğrafı vardır.
   Sıra (sahip kararı, 13 Eki 2026): Harfler → Heceler → Kelimeler → Cümleler → Rakamlar → Noktalama.
   Kısım = motor seviyesi (araç çubuğu noktası, yıldız kaydı); bölüm = kısım içindeki tur dizisi.
   Oyun açılınca başlangıç seçici: durak (kısmın başı) ya da bölüm numarası; oradan sonra bölümler
   arasında düğme yok, oyun çıkılana kadar kendiliğinden ilerler.
   Kısım alanları: id, name, durak (seçicide yazar), manzara (KLAVYE_KASIFI_FOTO'daki m_* resmi), sample, stages.
   Yeni bölüm kısmın SONUNA eklenir: yıldız anahtarı sıra numarasıdır (k3b7), ortaya eklenirse çocuğun yıldızı kayar.
   Bölüm alanları:
     name   ekranda görünen bölüm adı
     kind   'key'      tek tuş (büyük kart)
            'word'     harf kutuları + sonunda Boşluk (hece, kelime, sayı)
            'sentence' akan satır; boşluklar ve noktalama dahil, son karakterle biter
     hint   'always'   hedef tuş hep yanar · 'delayed' 5 sn boşta ya da yanlışta yanar
     order  'fixed'    sırayla (yoksa her girişte karışır)
     tip    (isteğe bağlı) yönerge metni — yoksa türün varsayılanı
     kapak  'iki'      ekran klavyesinde tuş kapağında büyük ve küçük harf birlikte (A a)
     items  'metin' ya da ['metin', 'foto'] ya da ['metin', 'foto', { es, yanik }] — yalnız ekran klavyesindeki karakterler
            foto  KLAVYE_KASIFI_FOTO'daki ad; sözü metinde geçmek zorunda (test denetler). Yoksa durağın manzarasının bir parçası çıkar
            es    küçük harfin yanında gösterilen büyüğü · yanik: tuş baştan yanar
   Bölüm ≤ 12 tur, tur ≤ 102 karakter (en dar telefona sığar). Süre bütçesi: tests/klavye-kasifi.spec.js
   "35 dakikalık ders" testi (orta hız bitiremez, usta bitirir).
   ============================================ */

window.KLAVYE_KASIFI_ICERIK = [
    // ===== 1. HARFLER: klavyedeki 32 harf (29 Türkçe + Q W X) =====
    {
        id: 'harf',
        durak: 'Irmak',
        manzara: 'm_irmak',
        name: 'Harfler',
        sample: 'A S D F',
        stages: [
            { name: 'Orta sıra', kind: 'key', hint: 'always', items: ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'] },
            { name: 'Üst sıra', kind: 'key', hint: 'always', items: ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'] },
            { name: 'Alt sıra', kind: 'key', hint: 'always', items: ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç'] },
            { name: 'Sesli harfler', kind: 'key', hint: 'delayed', items: ['A', 'E', 'I', 'İ', 'O', 'Ö', 'U', 'Ü'] },
            { name: 'Sessiz harfler 1', kind: 'key', hint: 'delayed', items: ['B', 'C', 'Ç', 'D', 'F', 'G', 'Ğ', 'H', 'J', 'K', 'L', 'M'] },
            { name: 'Sessiz harfler 2', kind: 'key', hint: 'delayed', items: ['N', 'P', 'R', 'S', 'Ş', 'T', 'V', 'Y', 'Z'] },
        ],
    },
    // ===== 2. HECELER =====
    {
        id: 'hece',
        durak: 'Orman',
        manzara: 'm_orman',
        name: 'Heceler',
        sample: 'BA · KE · TOP',
        stages: [
            { name: 'Açık heceler 1', kind: 'word', hint: 'delayed', tip: 'Heceyi yaz, sonra Boşluk!', items: ['BA', 'BE', 'DA', 'Dİ', 'KA', 'KO', 'LA', 'LE', 'MA', 'Mİ', 'NE', 'NU'] },
            { name: 'Açık heceler 2', kind: 'word', hint: 'delayed', tip: 'Heceyi yaz, sonra Boşluk!', items: ['SA', 'SU', 'TA', 'Tİ', 'YA', 'YE', 'RA', 'RO', 'ÇA', 'ÇO', 'ŞU', 'ŞE'] },
            { name: 'Kapalı heceler', kind: 'word', hint: 'delayed', tip: 'Heceyi yaz, sonra Boşluk!', items: ['AL', 'AT', 'EL', 'EV', 'İN', 'İŞ', 'OK', 'ON', 'UÇ', 'UN', 'ÖN', 'ÜÇ'] },
            { name: 'Üç harfli heceler 1', kind: 'word', hint: 'delayed', tip: 'Heceyi yaz, sonra Boşluk!', items: ['BAL', 'KAL', 'MAS', 'SAR', 'TOP', 'KOL', 'GEL', 'SEN', 'BİR', 'KIŞ', 'YOL', 'DUR'] },
            { name: 'Üç harfli heceler 2', kind: 'word', hint: 'delayed', tip: 'Heceyi yaz, sonra Boşluk!', items: ['ÇAY', 'ŞEN', 'GÖZ', 'KÜL', 'YÜZ', 'DİŞ', 'KAŞ', 'SÜT', 'ÇOK', 'TAŞ', 'PİL', 'GÜN'] },
        ],
    },
    // ===== 3. KELİMELER =====
    {
        id: 'kelime',
        durak: 'Kasaba',
        manzara: 'm_kasaba',
        name: 'Kelimeler',
        sample: 'ELMA · KUŞ',
        stages: [
            { name: 'Kısa kelimeler', kind: 'word', hint: 'delayed', items: [['EV', 'ev'], ['AT', 'at'], ['SU', 'su'], ['OK', 'ok'], ['AY', 'ay'], ['KUŞ', 'kus'], ['FİL', 'fil'], ['GÜL', 'gul'], ['BAL', 'bal'], ['DAĞ', 'dag'], ['ZİL', 'zil'], ['TOP', 'top']] },
            { name: 'Dört harfli kelimeler', kind: 'word', hint: 'delayed', items: [['ELMA', 'elma'], ['KEDİ', 'kedi'], ['KAPI', 'kapi'], ['GEMİ', 'gemi'], ['KUZU', 'kuzu'], ['FARE', 'fare'], ['ÜZÜM', 'uzum'], ['KALE', 'kale'], ['KUTU', 'kutu'], ['OKUL', 'okul'], ['BOYA', 'boya'], ['SAAT', 'saat']] },
            { name: 'Beş harfli kelimeler', kind: 'word', hint: 'delayed', items: [['ARMUT', 'armut'], ['BALIK', 'balik'], ['ÇİÇEK', 'cicek'], ['ÇİLEK', 'cilek'], ['ÇANTA', 'canta'], ['DENİZ', 'deniz'], ['KÖPEK', 'kopek'], ['BULUT', 'bulut'], ['ŞEKER', 'seker'], ['KAŞIK', 'kasik'], ['LİMON', 'limon'], ['KALEM', 'kalem']] },
            { name: 'Türkçe harfler', kind: 'word', hint: 'delayed', items: [['AĞAÇ', 'agac'], ['IŞIK', 'isik'], ['GÖZLÜK', 'gozluk'], ['ŞEMSİYE', 'semsiye'], ['KÖPRÜ', 'kopru'], ['GÜNEŞ', 'gunes'], ['ÜÇGEN', 'ucgen'], ['YAĞMUR', 'yagmur'], ['ŞAPKA', 'sapka'], ['ÇORAP', 'corap'], ['ÖRDEK', 'ordek'], ['BÖCEK', 'bocek']] },
            { name: 'Uzun kelimeler', kind: 'word', hint: 'delayed', items: [['TAVŞAN', 'tavsan'], ['KELEBEK', 'kelebek'], ['MAYMUN', 'maymun'], ['ZÜRAFA', 'zurafa'], ['KARPUZ', 'karpuz'], ['DOMATES', 'domates'], ['TELEFON', 'telefon'], ['SİNCAP', 'sincap'], ['PENGUEN', 'penguen'], ['KAMYON', 'kamyon'], ['TRAKTÖR', 'traktor'], ['PATATES', 'patates']] },
            { name: 'Çok uzun kelimeler', kind: 'word', hint: 'delayed', items: [['BİLGİSAYAR', 'bilgisayar'], ['PORTAKAL', 'portakal'], ['BİSİKLET', 'bisiklet'], ['HELİKOPTER', 'helikopter'], ['DONDURMA', 'dondurma'], ['ÇİKOLATA', 'cikolata'], ['KAPLUMBAĞA', 'kaplumbaga'], ['SALYANGOZ', 'salyangoz'], ['AYAKKABI', 'ayakkabi'], ['GÖKKUŞAĞI', 'gokkusagi']] },
            // Küçük harfi tanıtır (kapaklarda büyük harf yazar): önce noktalı/noktasız çiftler yanık tuşla, sonra tuşu çocuk bulur;
            // en sonda büyüğü gösterilmeden yalnız ı ve i sorulur. Sıra bu yüzden sabit.
            { name: 'Büyük ve küçük', kind: 'key', hint: 'delayed', order: 'fixed', kapak: 'iki', items: [
                ['ı', 'isik', { es: 'I', yanik: true }], ['i', 'inek', { es: 'İ', yanik: true }], ['g', 'gunes', { es: 'G', yanik: true }], ['ğ', 'agac', { es: 'Ğ', yanik: true }],
                ['a', 'araba', { es: 'A' }], ['b', 'balik', { es: 'B' }], ['d', 'dondurma', { es: 'D' }], ['e', 'elma', { es: 'E' }], ['r', 'robot', { es: 'R' }], ['l', 'limon', { es: 'L' }],
                ['i', 'incir'], ['ı', 'ispanak'],
            ] },
        ],
    },
    // ===== 4. CÜMLELER (noktalamasız: noktalama 6. kısımda) =====
    {
        id: 'cumle',
        durak: 'Dağ',
        manzara: 'm_dag',
        name: 'Cümleler',
        sample: 'Kedi süt içti',
        stages: [
            { name: 'İki kelimelik cümleler', kind: 'sentence', hint: 'delayed', kapak: 'iki', items: [['Kedi uyudu', 'kedi'], 'Ali koştu', ['Kuş uçtu', 'kus'], 'Bebek güldü', ['Su aktı', 'su'], ['Top düştü', 'top'], ['Güneş doğdu', 'gunes'], 'Ayşe okudu'] },
            { name: 'Üç kelimelik cümleler', kind: 'sentence', hint: 'delayed', kapak: 'iki', items: [['Ali topu attı', 'top'], ['Kedi süt içti', 'sut'], ['Ben elma yedim', 'elma'], ['Kuşlar ağaçta öter', 'agac'], ['Annem kek yaptı', 'kek'], ['Babam çay içti', 'cay'], ['Balık suda yüzer', 'balik'], ['Arı bal yapar', 'bal']] },
            { name: 'Kısa cümleler', kind: 'sentence', hint: 'delayed', kapak: 'iki', items: ['Bugün hava güzel', ['Okula erken geldim', 'okul'], ['Köpek kemik buldu', 'kopek'], ['Dışarıda kar yağıyor', 'kar'], 'Elif resim yaptı', ['Tren çok hızlı', 'tren'], ['Bahçede çiçekler açtı', 'cicek'], ['Ayşe ip atladı', 'ip']] },
            { name: 'Dört kelimelik cümleler', kind: 'sentence', hint: 'delayed', items: [['Her sabah kitap okurum', 'kitap'], ['Elif lunaparkta atlıkarıncaya bindi', 'atlikarinca'], ['Kırmızı balon gökyüzüne uçtu', 'balon'], ['Dedem bahçede domates yetiştirir', 'domates'], ['Kedimiz yumuşak minderde uyur', 'kedi'], ['Okulda yeni arkadaşlar edindim', 'okul'], ['Anneannem bize kurabiye yaptı', 'kurabiye'], ['Sincap ağaçtan fındık topladı', 'sincap']] },
            { name: 'Beş kelimelik cümleler', kind: 'sentence', hint: 'delayed', items: [['Yaz tatilinde ailemle denize gittim', 'deniz'], 'Öğretmenimiz bize güzel bir masal okudu', ['Küçük kedi yumağı odada kovaladı', 'yumak'], 'Babam akşam yemeğinde makarna pişirdi', ['Bahçedeki ağaçlar sonbaharda yaprak döker', 'yaprak'], 'Kardeşimle birlikte oyuncak kule yaptık', 'Futbol maçında iki gol attım', ['Ormanda yürürken bir tavşan gördük', 'tavsan']] },
            { name: 'Uzun cümleler', kind: 'sentence', hint: 'delayed', items: [['Hafta sonu dedemlerin köyüne gidip inekleri besledik', 'inek'], ['Kütüphaneden aldığım kitabı iki günde bitirdim', 'kitap'], ['Yağmur durunca gökyüzünde kocaman bir gökkuşağı belirdi', 'gokkusagi'], ['Annem pazardan taze çilek ve kiraz aldı', 'cilek'], ['Sınıfımızdaki akvaryumda rengarenk balıklar yüzüyor', 'balik'], 'Teneffüste arkadaşlarımla bahçede saklambaç oynadık', ['Kış gelince dağların tepesi bembeyaz karla kaplanır', 'dag'], ['Bilgisayar dersinde klavyede hızlı yazmayı öğreniyoruz', 'bilgisayar']] },
            { name: 'Atasözleri', kind: 'sentence', hint: 'delayed', items: ['Damlaya damlaya göl olur', ['Ağaç yaşken eğilir', 'agac'], 'Bilmemek ayıp değil öğrenmemek ayıp', 'Sakla samanı gelir zamanı', 'Birlikten kuvvet doğar', 'Az olsun öz olsun', 'İşleyen demir pas tutmaz', 'Bugünün işini yarına bırakma'] },
            { name: 'Tekerlemeler', kind: 'sentence', hint: 'delayed', items: [['Şu köşe yaz köşesi şu köşe kış köşesi ortada su şişesi', 'sise'], 'Kartal kalkar dal sarkar dal sarkar kartal kalkar', 'Al bu takatukaları takatukacıya götür', 'Bu yoğurdu sarımsaklasak da mı saklasak sarımsaklamasak da mı saklasak', 'Kırk küp kırkının da kulpu kırık küp', 'Şemsi Paşa pasajında sesi büzüşesiceler', 'Bir berber bir berbere bre berber beri gel diye bar bar bağırmış', ['Sizin damda var beş boz başlı beş boz ördek bizim damda var beş boz başlı beş boz ördek', 'ordek']] },
            { name: 'Usta cümleleri', kind: 'sentence', hint: 'delayed', items: ['Uzay mekiği büyük bir gürültüyle havalandı ve kısa sürede gözden kayboldu', ['Karıncalar kış gelmeden önce yuvalarına bol bol yiyecek taşır', 'karinca'], ['Denizin dibinde renkli mercanların arasında küçük balıklar saklanıyordu', 'balik'], 'Bilim insanları dinozorların milyonlarca yıl önce yaşadığını söylüyor', ['Ormanda kamp kurduk ve gece ateşin başında yıldızları seyrettik', 'yildiz'], 'Klavyede on parmak yazan biri bakmadan çok hızlı yazabilir', ['Dedem her akşam balkonda çayını içerken bize çocukluğundan güzel anılar anlatır', 'cay'], ['Penguenler soğuk havada birbirine sokulup ısınır ve sırayla ortaya geçer', 'penguen']] },
        ],
    },
    // ===== 5. RAKAMLAR =====
    {
        id: 'rakam',
        durak: 'İstasyon',
        manzara: 'm_istasyon',
        name: 'Rakamlar',
        sample: '1 2 3 · 2026',
        stages: [
            { name: 'Rakamlar sırayla', kind: 'key', hint: 'always', order: 'fixed', items: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] },
            { name: 'Rakam avı', kind: 'key', hint: 'delayed', items: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] },
            { name: 'İki basamaklı sayılar', kind: 'word', hint: 'delayed', tip: 'Sayıyı yaz, sonra Boşluk!', items: ['12', '25', '30', '47', '58', '61', '76', '83', '90', '99'] },
            { name: 'Büyük sayılar', kind: 'word', hint: 'delayed', tip: 'Sayıyı yaz, sonra Boşluk!', items: ['100', '205', '318', '450', '777', '1000', '1923', '2026', '3600', '12345'] },
        ],
    },
    // ===== 6. NOKTALAMA (? ve ! Türkçe Q'da Shift ister) =====
    {
        id: 'noktalama',
        durak: 'Liman',
        manzara: 'm_liman',
        name: 'Noktalama',
        sample: '. , ? !',
        stages: [
            { name: 'Nokta ve virgül', kind: 'key', hint: 'always', items: ['.', ',', '.', ',', '.', ',', '.', ','] },
            { name: 'Soru ve ünlem', kind: 'key', hint: 'always', tip: 'Shift tuşunu basılı tut, yanan tuşa bas!', items: ['?', '!', '?', '!', '?', '!', '?', '!'] },
            { name: 'Noktalı cümleler', kind: 'sentence', hint: 'delayed', tip: 'Cümleyi yaz, sonuna nokta koy!', items: [['Kedim çok sevimli.', 'kedi'], 'Bugün parka gittik.', 'Ben resim yapmayı severim.', ['Kuşlar sabah erkenden öter.', 'kus'], 'Annem bana masal okudu.', ['Okulumuzun bahçesi çok büyük.', 'okul'], 'Kardeşim yeni yürümeye başladı.', ['Kışın kardan adam yaparız.', 'kardanadam']] },
            { name: 'Soru cümleleri', kind: 'sentence', hint: 'delayed', tip: 'Soru işareti için Shift tuşunu basılı tut!', items: ['Bu ne?', 'Adın ne?', 'Kaç yaşındasın?', 'Nereye gidiyorsun?', 'Bugün hava nasıl?', ['Elma mı armut mu?', 'armut'], ['Kitabın nerede?', 'kitap'], 'Bizimle oynar mısın?'] },
            { name: 'Ünlem cümleleri', kind: 'sentence', hint: 'delayed', tip: 'Ünlem için Shift tuşunu basılı tut!', items: ['Haydi koş!', 'Aferin sana!', 'Dikkat et!', 'Ne güzel bir gün!', 'Yaşasın tatil!', 'Hemen gel!', 'Gol oldu!', 'Çok teşekkürler!'] },
            { name: 'Virgüllü cümleler', kind: 'sentence', hint: 'delayed', items: [['Elma, armut ve muz aldım.', 'muz'], ['Kırmızı, sarı ve yeşil balonlar uçtu.', 'balon'], 'Ali, Ayşe ve Can parka gitti.', ['Kalem, silgi ve defter çantamda.', 'kalem'], 'Sabah kalktım, yüzümü yıkadım.', ['Kediler, köpekler ve kuşlar hayvandır.', 'kopek'], 'Annem, babam ve ben sinemaya gittik.', 'Pazartesi, salı ve çarşamba okul var.'] },
            { name: 'Sayılı cümleler', kind: 'sentence', hint: 'delayed', items: [['Sepette 5 elma var.', 'sepet'], 'Sınıfımızda 24 öğrenci var.', 'Bir yılda 12 ay vardır.', 'Bir haftada 7 gün vardır.', ['Bir günde 24 saat vardır.', 'saat'], 'Ben 9 yaşındayım.', ['Kitabım 120 sayfa.', 'kitap'], ['Okulumuz 1990 yılında açıldı.', 'okul']] },
            { name: 'Karışık noktalama', kind: 'sentence', hint: 'delayed', items: ['Merhaba, benim adım Ali.', 'Ne zaman geleceksin?', 'Dikkat, yol kaygan!', ['Bugün 3 kitap okudum, çok yoruldum.', 'kitap'], 'Sen de gelir misin, Ayşe?', ['Eyvah, otobüs kaçtı!', 'otobus'], 'Hangi renk daha güzel, mavi mi yeşil mi?', ['Yaşasın, kar yağıyor!', 'kar']] },
            { name: 'Usta paragrafları', kind: 'sentence', hint: 'delayed', items: [['Bugün okulda resim yaptık. Ben bir ev ve 3 ağaç çizdim. Öğretmenim çok beğendi!', 'ev'], ['Kediler çok uyur mu? Evet, günde 15 saat uyuyabilirler. Ne tembel hayvanlar!', 'kedi'], ['Ay, Dünya etrafında dönen bir uydudur. Gece gökyüzünde parlar. Sen hiç dolunay gördün mü?', 'ay'], 'Hafta sonu pikniğe gittik. Annem sandviç, babam meyve getirdi. Ne kadar eğlenceli bir gündü!', ['Arılar çiçeklerden nektar toplar. Bir kavanoz bal için pek çok çiçeğe konarlar. Ne çalışkan böcekler!', 'bal'], 'Klavyede hızlı yazmak için çok çalıştım. Artık 10 parmakla yazabiliyorum. Sen de dener misin?', ['Dişlerimi günde iki kez fırçalarım. Sabah ve akşam, hiç unutmam. Sen de öyle yapıyor musun?', 'dis'], 'Tohumu toprağa ektik, her gün suladık. 10 gün sonra minik bir filiz çıktı. Ne güzel sürpriz!'] },
        ],
    },
];

/* Fotoğraflar: ad → metinde geçen sözü (kökleri; test bununla denetler). Resmi js/gorsel/klavye-kasifi.js'te f_<ad> parçasıdır;
   manzara verilirse durak manzarasından kırpılır. ad: fotoğrafın altına yazılan söz (yoksa ilk kök). */
window.KLAVYE_KASIFI_FOTO = {
    ev: { kok: ['ev'] }, at: { kok: ['at'] }, su: { kok: ['su'] }, ok: { kok: ['ok'] }, ay: { kok: ['ay'] }, kus: { kok: ['kuş'] }, fil: { kok: ['fil'] },
    gul: { kok: ['gül'] }, bal: { kok: ['bal'] }, dag: { kok: ['dağ'] }, zil: { kok: ['zil'] }, top: { kok: ['top'] }, elma: { kok: ['elma'] }, kedi: { kok: ['kedi'] },
    kapi: { kok: ['kapı'] }, gemi: { kok: ['gemi'] }, kuzu: { kok: ['kuzu'] }, fare: { kok: ['fare'] }, uzum: { kok: ['üzüm'] }, kale: { kok: ['kale'] },
    kutu: { kok: ['kutu'] }, okul: { kok: ['okul'] }, boya: { kok: ['boya'] }, saat: { kok: ['saat'] }, armut: { kok: ['armut'] }, balik: { kok: ['balık'] },
    cicek: { kok: ['çiçek', 'çiçeğ'] }, cilek: { kok: ['çilek'] }, canta: { kok: ['çanta'] }, deniz: { kok: ['deniz'], manzara: 'm_liman' },
    kopek: { kok: ['köpek', 'köpeğ'] }, bulut: { kok: ['bulut'] }, seker: { kok: ['şeker'] }, kasik: { kok: ['kaşık'] }, limon: { kok: ['limon'] },
    kalem: { kok: ['kalem'] }, agac: { kok: ['ağaç', 'ağac'] }, isik: { kok: ['ışık'] }, gozluk: { kok: ['gözlük'] }, semsiye: { kok: ['şemsiye'] },
    kopru: { kok: ['köprü'] }, gunes: { kok: ['güneş'] }, ucgen: { kok: ['üçgen'] }, yagmur: { kok: ['yağmur'] }, sapka: { kok: ['şapka'] }, corap: { kok: ['çorap'] },
    ordek: { kok: ['ördek'] }, bocek: { kok: ['böcek'] }, tavsan: { kok: ['tavşan'] }, kelebek: { kok: ['kelebek'] }, maymun: { kok: ['maymun'] },
    zurafa: { kok: ['zürafa'] }, karpuz: { kok: ['karpuz'] }, domates: { kok: ['domates'] }, telefon: { kok: ['telefon'] }, sincap: { kok: ['sincap'] },
    penguen: { kok: ['penguen'] }, kamyon: { kok: ['kamyon'] }, traktor: { kok: ['traktör'] }, patates: { kok: ['patates'] }, bilgisayar: { kok: ['bilgisayar'] },
    portakal: { kok: ['portakal'] }, bisiklet: { kok: ['bisiklet'] }, helikopter: { kok: ['helikopter'] }, dondurma: { kok: ['dondurma'] }, cikolata: { kok: ['çikolata'] },
    kaplumbaga: { kok: ['kaplumbağa'] }, salyangoz: { kok: ['salyangoz'] }, ayakkabi: { kok: ['ayakkabı'] }, gokkusagi: { kok: ['gökkuşağı'] }, inek: { kok: ['inek'] },
    araba: { kok: ['araba'] }, robot: { kok: ['robot'] }, incir: { kok: ['incir'] }, ispanak: { kok: ['ıspanak'] }, sut: { kok: ['süt'] }, kek: { kok: ['kek'] },
    cay: { kok: ['çay'] }, kar: { kok: ['kar'] }, tren: { kok: ['tren'] }, ip: { kok: ['ip'] }, kitap: { kok: ['kitap', 'kitab'] }, atlikarinca: { kok: ['atlıkarınca'] },
    balon: { kok: ['balon'] }, kurabiye: { kok: ['kurabiye'] }, yumak: { kok: ['yumak', 'yumağ'] }, yaprak: { kok: ['yaprak'] }, sise: { kok: ['şişe'] },
    karinca: { kok: ['karınca'] }, yildiz: { kok: ['yıldız'] }, kardanadam: { kok: ['kardan adam'] }, muz: { kok: ['muz'] }, sepet: { kok: ['sepet'] },
    otobus: { kok: ['otobüs'] }, dis: { kok: ['diş'] }, cetvel: { kok: ['cetvel'] }, hediye: { kok: ['hediye'] }, lolipop: { kok: ['lolipop'] }, nota: { kok: ['nota'] },
    roket: { kok: ['roket'] }, simit: { kok: ['simit'] }, ucurtma: { kok: ['uçurtma'] }, vazo: { kok: ['vazo'] }, yunus: { kok: ['yunus'] }, ceviz: { kok: ['ceviz'] },
    havuc: { kok: ['havuç'] }, nar: { kok: ['nar'] }, ucak: { kok: ['uçak'] }, utu: { kok: ['ütü'] }, vagon: { kok: ['vagon'] }, zarf: { kok: ['zarf'] },
};

/* Harf → o harfle başlayan sözler (Ğ sözcük içinde). J, Q, W, X'in fotoğrafı yok: durağın manzarası çıkar. */
window.KLAVYE_KASIFI_HARF = {
    A: ['araba', 'armut', 'ayakkabi'], B: ['balon', 'balik', 'bisiklet'], C: ['ceviz', 'cetvel'], Ç: ['cilek', 'cicek', 'canta'], D: ['domates', 'dondurma', 'dis'],
    E: ['elma', 'ev'], F: ['fil', 'fare'], G: ['gunes', 'gemi', 'gozluk'], Ğ: ['agac', 'dag'], H: ['havuc', 'hediye', 'helikopter'],
    I: ['isik', 'ispanak'], İ: ['inek', 'incir', 'ip'], K: ['kedi', 'kopek', 'kelebek'], L: ['limon', 'lolipop'], M: ['muz', 'maymun'], N: ['nar', 'nota'],
    O: ['otobus', 'okul'], Ö: ['ordek'], P: ['portakal', 'penguen'], R: ['robot', 'roket'], S: ['salyangoz', 'simit', 'saat'], Ş: ['semsiye', 'sapka'],
    T: ['top', 'tavsan', 'tren'], U: ['ucak', 'ucurtma'], Ü: ['uzum', 'ucgen', 'utu'], V: ['vagon', 'vazo'], Y: ['yildiz', 'yunus', 'yumak'], Z: ['zil', 'zurafa', 'zarf'],
};
