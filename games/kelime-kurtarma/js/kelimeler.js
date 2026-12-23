/* ============================================
   Kelime Kurtarma — rotalar ve kelime bankası (tarayıcı ve node ortak)
   --------------------------------------------
   Rota: 3 durak. Bankası üç öbeğe bölünür (kısadan uzuna), her durak kendi öbeğinden 4 kelime seçer.
   Satır:  resimli rota  [KELİME, resim, ipucu]
           tanım rotası  [KELİME, tanım]
           İngilizce     [WORD, resim, Türkçesi]
           atasözü       [EKSİK KELİME, 'cümle ___ cümle', anlamı]
   Resimler: assets/images/oyun/kelime-kurtarma/kelime/<resim>.svg (data/icons.json "dosyalar").
   Denetim: tests/kelime-kurtarma-motor.mjs (ipucu yanıtı söylemez, kelime iki kez geçmez, resim dosyası var…).
   tier: eski kayıttaki zorluk basamağı (best 1-4, submitScore).
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const ROTALAR = [
        {
            no: 1, ad: 'Şafak', alt: '3-4 harfli kelimeler', tur: 'resim', dil: 'tr', tier: 1, balon: 6, celdirici: 6,
            duraklar: [
                [
                    ['ARI', 'ari', 'Çiçekten çiçeğe uçar, bal yapar.'],
                    ['TOP', 'top', 'Yuvarlaktır, onunla maç yapılır.'],
                    ['MUZ', 'muz', 'Sarı kabuğu soyulur, maymun sever.'],
                    ['KUŞ', 'kus', 'Kanatları var, dallara yuva yapar.'],
                    ['GÖZ', 'goz', 'Yüzümüzdedir, onunla görürüz.'],
                    ['SÜT', 'sut', 'İnekten gelir, beyaz bir içecektir.'],
                    ['ZAR', 'zar', 'Atarız, üstündeki noktaları sayarız.'],
                    ['PİL', 'pil', 'Kumandaya ve oyuncağa güç verir.'],
                ],
                [
                    ['AYI', 'ayi', 'Balı çok sever, kışın uyur.'],
                    ['ZİL', 'zil', 'Çalınca ders başlar.'],
                    ['TAÇ', 'tac', 'Kralın ve kraliçenin başında durur.'],
                    ['DİŞ', 'dis', 'Ağzımızdadır, her gün fırçalarız.'],
                    ['ÇAM', 'cam', 'İğne yapraklıdır, kışın da yeşil kalır.'],
                    ['ELMA', 'elma', 'Ağaçta yetişen kırmızı bir meyve.'],
                    ['KALP', 'kalp', 'Göğsümüzde güm güm atar.'],
                    ['TREN', 'tren', 'Rayların üstünde gider.'],
                ],
                [
                    ['KEDİ', 'kedi', 'Bıyıkları var, miyav der.'],
                    ['SAAT', 'saat', 'Zamanı gösterir, sabah çalıp uyandırır.'],
                    ['ATEŞ', 'ates', 'Kampta yakar, çevresinde ısınırız.'],
                    ['KAPI', 'kapi', 'Açıp odaya gireriz.'],
                    ['GEMİ', 'gemi', 'Denizde yüzer, yolcu taşır.'],
                    ['KUPA', 'kupa', 'İki kulplu; yarışta birinci olan kaldırır.'],
                    ['UÇAK', 'ucak', 'Gökyüzünde yolcu taşır.'],
                    ['KUTU', 'kutu', 'İçine eşya koyup kapatırız.'],
                    ['OKUL', 'okul', 'Öğretmenimiz ve sınıfımız orada.'],
                ],
            ],
        },
        {
            no: 2, ad: 'Pamuk', alt: '5-6 harfli kelimeler', tur: 'resim', dil: 'tr', tier: 2, balon: 6, celdirici: 7,
            duraklar: [
                [
                    ['BALIK', 'balik', 'Suda yüzer, solungacıyla soluk alır.'],
                    ['KİTAP', 'kitap', 'Sayfaları var, okuruz.'],
                    ['ARABA', 'araba', 'Dört tekerleği var, yolda gider.'],
                    ['ROKET', 'roket', 'Uzaya fırlatılır.'],
                    ['BULUT', 'bulut', 'Gökyüzünde yüzer, yağmur bırakır.'],
                    ['KALEM', 'kalem', 'Onunla yazı yazarız.'],
                    ['LAMBA', 'lamba', 'Masada durur, karanlık odayı aydınlatır.'],
                    ['MAKAS', 'makas', 'Kâğıt kesmeye yarar.'],
                    ['BALON', 'balon', 'Şişirince büyür, bırakınca uçar.'],
                    ['PASTA', 'pasta', 'Doğum gününde mumunu üfleriz.'],
                ],
                [
                    ['KÖPEK', 'kopek', 'Havlar, kuyruğunu sallar.'],
                    ['GÜNEŞ', 'gunes', 'Sabah doğar, dünyamızı ısıtır.'],
                    ['ÇİÇEK', 'cicek', 'Güzel kokar, arılar üstüne konar.'],
                    ['ÇANTA', 'canta', 'Okul eşyalarını içinde taşırız.'],
                    ['KİRAZ', 'kiraz', 'Tatlı, kırmızı bir meyve; kulağa küpe olur.'],
                    ['EKMEK', 'ekmek', 'Fırında pişer, dilimleyip yeriz.'],
                    ['HAVUÇ', 'havuc', 'Toprağın altında yetişir, tavşan sever.'],
                    ['ÇADIR', 'cadir', 'Kampta içinde uyuruz.'],
                    ['ŞEKER', 'seker', 'Çok tatlıdır, renkli kâğıda sarılır.'],
                    ['PİZZA', 'pizza', 'Yuvarlaktır, dilim dilim yenir.'],
                ],
                [
                    ['FIRÇA', 'firca', 'Boyaya batırıp resim yaparız.'],
                    ['SEPET', 'sepet', 'Sapından tutar, içine meyve koyarız.'],
                    ['ÇEKİÇ', 'cekic', 'Çivi çakmaya yarar.'],
                    ['GİTAR', 'gitar', 'Telleri var, müzik çalar.'],
                    ['ELMAS', 'elmas', 'Çok parlak, çok değerli bir taştır.'],
                    ['YILDIZ', 'yildiz', 'Gece gökyüzünde parlar.'],
                    ['KOLTUK', 'koltuk', 'İki yanı kollu; tek kişi oturup dinlenir.'],
                    ['BAYRAK', 'bayrak', 'Direkte dalgalanır.'],
                    ['YAPRAK', 'yaprak', 'Dalda durur, sonbaharda düşer.'],
                    ['KAMERA', 'kamera', 'Düğmesine basınca resim çeker.'],
                ],
            ],
        },
        {
            no: 3, ad: 'Uçurtma', alt: '6-9 harfli kelimeler', tur: 'resim', dil: 'tr', tier: 2, balon: 5, celdirici: 8,
            duraklar: [
                [
                    ['TAVŞAN', 'tavsan', 'Uzun kulakları var, zıplar.'],
                    ['OTOBÜS', 'otobus', 'Durakta bekleriz, çok yolcu alır.'],
                    ['GÖZLÜK', 'gozluk', 'Takınca daha iyi görürüz.'],
                    ['KAKTÜS', 'kaktus', 'Çölde yetişir, dikenleri var.'],
                    ['HEDİYE', 'hediye', 'Doğum gününde paketini açarız.'],
                    ['PUSULA', 'pusula', 'İğnesi hep kuzeyi gösterir.'],
                    ['DÜRBÜN', 'durbun', 'Uzaktaki kuşu yakın gösterir.'],
                    ['ANAHTAR', 'anahtar', 'Kilidi açar.'],
                    ['TELEFON', 'telefon', 'Uzaktaki biriyle konuşuruz.'],
                ],
                [
                    ['KELEBEK', 'kelebek', 'Renkli kanatları var, önce tırtıldı.'],
                    ['ŞEMSİYE', 'semsiye', 'Yağmurda açarız, ıslanmayız.'],
                    ['UÇURTMA', 'ucurtma', 'Rüzgârda havalanır, ipinden tutarız.'],
                    ['YUMURTA', 'yumurta', 'Tavuktan gelir, kabuğu kırılır.'],
                    ['ÖRÜMCEK', 'orumcek', 'Sekiz bacağı var, ağ yapar.'],
                    ['KURBAĞA', 'kurbaga', 'Vrak vrak der, gölde zıplar.'],
                    ['MADALYA', 'madalya', 'Kazanan sporcunun boynuna takılır.'],
                    ['KUMBARA', 'kumbara', 'İçinde para biriktiririz.'],
                ],
                [
                    ['BİSİKLET', 'bisiklet', 'İki tekerleği var, pedalı çevrilir.'],
                    ['MIKNATIS', 'miknatis', 'Demiri kendine çeker.'],
                    ['DONDURMA', 'dondurma', 'Soğuktur, külahta yenir.'],
                    ['TELESKOP', 'teleskop', 'Onunla yıldızlara ve gezegenlere bakarız.'],
                    ['KURABİYE', 'kurabiye', 'Fırında pişer, sütle güzel gider.'],
                    ['KULAKLIK', 'kulaklik', 'Takınca müziği yalnız biz duyarız.'],
                    ['MİKROSKOP', 'mikroskop', 'Çok küçük şeyleri büyük gösterir.'],
                    ['BUZDOLABI', 'buzdolabi', 'Yiyecekleri soğuk tutar.'],
                    ['GÖKKUŞAĞI', 'gokkusagi', 'Yağmurdan sonra çıkar, yedi renklidir.'],
                ],
            ],
        },
        {
            no: 4, ad: 'Gün Batımı', alt: 'Resim yok, tanımdan bul', tur: 'tanim', dil: 'tr', tier: 4, balon: 5, celdirici: 8,
            duraklar: [
                [
                    ['GÖLGE', 'Güneşte yere düşen karaltı, seninle birlikte yürür.'],
                    ['PİLOT', 'Uçağı kullanan kişi.'],
                    ['KOMŞU', 'Yan evde oturan kişi.'],
                    ['SABAH', 'Uyanıp kahvaltı ettiğimiz zaman.'],
                    ['FIRIN', 'Ekmeğin pişirildiği yer.'],
                    ['ÇOBAN', 'Koyunları otlatan kişi.'],
                    ['TERZİ', 'Elbise dikip onaran kişi.'],
                    ['ORMAN', 'Binlerce ağacın bir arada olduğu yer.'],
                    ['KÖPRÜ', 'Irmağın üstünde durur, üzerinden yürüyüp geçeriz.'],
                ],
                [
                    ['BAHÇE', 'Evin yanında; çiçekleri, ağacı, salıncağı var.'],
                    ['MÜZİK', 'Okulda dersi var: şarkı söyler, flüt çalarız.'],
                    ['HARİTA', 'Ülkeleri, şehirleri ve yolları gösteren çizim.'],
                    ['TAKVİM', 'Duvarda asılıdır, günleri ve ayları gösterir.'],
                    ['TERAZİ', 'İki kefesi vardır; ağır olan yanı aşağı iner.'],
                    ['YAĞMUR', 'Bulutlardan damla damla iner, toprağı sular.'],
                    ['OKYANUS', 'Denizden çok daha büyük olan tuzlu su.'],
                    ['HASTANE', 'Doktorların insanları iyileştirdiği yer.'],
                    ['SÜPÜRGE', 'Yerdeki tozları toplamaya yarar.'],
                ],
                [
                    ['PİRAMİT', 'Mısır ülkesindeki üçgen yüzlü, dev taş yapı.'],
                    ['YANARDAĞ', 'İçinden kızgın lav çıkan yüksek tepe.'],
                    ['ASTRONOT', 'Uzay giysisiyle Ay\'da yürüyen kişi.'],
                    ['MERDİVEN', 'Basamaklarına basıp yukarı çıkarız.'],
                    ['TEKERLEK', 'Yuvarlaktır, dönünce arabayı yürütür.'],
                    ['FOTOĞRAF', 'Makineyle çekilen, anıları saklayan resim.'],
                    ['ÖĞRETMEN', 'Okulda ders anlatan kişi.'],
                    ['BATTANİYE', 'Üşüyünce üstümüze örttüğümüz kalın örtü.'],
                    ['KÜTÜPHANE', 'İçinde çok kitap olan, ödünç kitap veren yer.'],
                ],
            ],
        },
        {
            no: 5, ad: 'İngilizce', alt: 'Resmin İngilizcesini yaz', tur: 'ingilizce', dil: 'en', tier: 3, balon: 5, celdirici: 7,
            duraklar: [
                [
                    ['CAT', 'kedi', 'kedi'], ['DOG', 'kopek', 'köpek'], ['SUN', 'gunes', 'güneş'], ['BEE', 'ari', 'arı'],
                    ['KEY', 'anahtar', 'anahtar'], ['EGG', 'yumurta', 'yumurta'], ['FISH', 'balik', 'balık'], ['BIRD', 'kus', 'kuş'],
                ],
                [
                    ['TREE', 'agac', 'ağaç'], ['STAR', 'yildiz', 'yıldız'], ['MOON', 'ay', 'ay'], ['BOOK', 'kitap', 'kitap'],
                    ['MILK', 'sut', 'süt'], ['CAKE', 'pasta', 'pasta'], ['BALL', 'top', 'top'], ['SHIP', 'gemi', 'gemi'], ['FLAG', 'bayrak', 'bayrak'],
                ],
                [
                    ['APPLE', 'elma', 'elma'], ['BREAD', 'ekmek', 'ekmek'], ['TRAIN', 'tren', 'tren'], ['CLOUD', 'bulut', 'bulut'], ['HOUSE', 'ev', 'ev'],
                    ['HEART', 'kalp', 'kalp'], ['FLOWER', 'cicek', 'çiçek'], ['RABBIT', 'tavsan', 'tavşan'], ['SCHOOL', 'okul', 'okul'], ['BUTTERFLY', 'kelebek', 'kelebek'],
                ],
            ],
        },
        {
            no: 6, ad: 'Yıldızlı Gece', alt: 'Atasözünü tamamla', tur: 'atasozu', dil: 'tr', tier: 4, balon: 5, celdirici: 9,
            duraklar: [
                [
                    ['GÖL', 'Damlaya damlaya ___ olur.', 'Az az biriken şey sonunda çok olur.'],
                    ['BAL', '___ tutan parmağını yalar.', 'Bir işi yapan, ondan biraz yararlanır.'],
                    ['DAĞ', 'Bakarsan bağ, bakmazsan ___ olur.', 'İlgilendiğin şey güzelleşir, bıraktığın bozulur.'],
                    ['AĞAÇ', '___ yaşken eğilir.', 'İnsan en kolay küçükken öğrenir.'],
                    ['DOST', '___ kara günde belli olur.', 'Gerçek arkadaş zor zamanda yanında durur.'],
                    ['SESİ', 'Bir elin nesi var, iki elin ___ var.', 'Birlikte çalışınca iş kolaylaşır.'],
                    ['DEMİR', '___ tavında dövülür.', 'Her iş tam zamanında yapılmalı.'],
                    ['SAKLA', '___ samanı, gelir zamanı.', 'Bugün gerekmeyen şey bir gün işe yarar.'],
                    ['KÜREK', 'Mart kapıdan baktırır, kazma ___ yaktırır.', 'Mart ayında hava birden soğuyabilir.'],
                ],
                [
                    ['YOSUN', 'Yuvarlanan taş ___ tutmaz.', 'Durmadan yer değiştiren, bir işte ilerleyemez.'],
                    ['YEMEK', 'Emek olmadan ___ olmaz.', 'Çalışmadan bir şey kazanılmaz.'],
                    ['SİRKE', 'Keskin ___ küpüne zarar.', 'Çok öfkelenen en çok kendini üzer.'],
                    ['YILANI', 'Tatlı dil ___ deliğinden çıkarır.', 'Güzel söz herkesi yumuşatır.'],
                    ['BAŞTAN', 'Balık ___ kokar.', 'İşin başındaki yanlış yaparsa herkes etkilenir.'],
                    ['KUVVET', 'Birlikten ___ doğar.', 'Bir araya gelenler güçlü olur.'],
                    ['YARINA', 'Bugünün işini ___ bırakma.', 'Yapabileceğin işi erteleme.'],
                    ['DİRLİK', 'Nerede birlik, orada ___.', 'Anlaşan insanlar huzur içinde yaşar.'],
                ],
                [
                    ['IŞILDAR', 'İşleyen demir ___.', 'Çalışan insan her gün daha iyi olur.'],
                    ['FIRTINA', 'Rüzgâr eken ___ biçer.', 'Kötülük eden, daha büyüğüyle karşılaşır.'],
                    ['YOĞURDU', 'Sütten ağzı yanan ___ üfleyerek yer.', 'Bir kez zarar gören, sonra çok dikkatli olur.'],
                    ['ZARARLA', 'Öfkeyle kalkan ___ oturur.', 'Kızgınken karar veren pişman olur.'],
                    ['KARARIR', 'Üzüm üzüme baka baka ___.', 'Arkadaşlar zamanla birbirine benzer.'],
                    ['DEĞİRMEN', 'Taşıma su ile ___ dönmez.', 'Hep başkasının yardımıyla iş yürümez.'],
                    ['BAŞTADIR', 'Akıl yaşta değil, ___.', 'Küçükler de akıllıca düşünebilir.'],
                    ['DİKENİNE', 'Gülü seven ___ katlanır.', 'Sevdiğimiz şeyin zorluğuna da dayanırız.'],
                    ['MURADINA', 'Sabreden derviş ___ ermiş.', 'Sabırlı olan istediğine kavuşur.'],
                    ['YORGANINA', 'Ayağını ___ göre uzat.', 'Harcamanı elindeki paraya göre yap.'],
                ],
            ],
        },
    ];

    // Aynı harf sayısında akla gelebilecek öteki yanıt. İpucu onu dışarıda bırakır; harfleri de havuza çeldirici olarak
    // girmez: böyle düşünen çocuk balon kaybetmez, harfi bulamayınca öteki kelimeyi arar.
    const ESLER = {
        'ZİL': 'ÇAN', 'ATEŞ': 'ALEV', 'KUPA': 'ÖDÜL', 'KUTU': 'KOLİ', 'KİRAZ': 'VİŞNE', 'KOLTUK': 'KANEPE', 'LAMBA': 'AMPUL', 'ELMAS': 'YAKUT',
        'SABAH': 'ŞAFAK', 'KÖPRÜ': 'KAYIK', 'BAHÇE': 'TARLA', 'MÜZİK': 'ŞARKI', 'TAKVİM': 'AJANDA', 'TERAZİ': 'KANTAR', 'ASTRONOT': 'KOZMONOT',
        'SHIP': 'BOAT',
        'GÖL': 'SEL', 'DAĞ': 'ÇÖL', 'SESİ': 'GÜCÜ', 'SAKLA': 'TOPLA', 'YILANI': 'FAREYİ', 'KUVVET': 'DİRLİK', 'DİRLİK': 'KUVVET',
        'FIRTINA': 'KASIRGA', 'ZARARLA': 'ZİYANLA', 'KARARIR': 'MORARIR',
    };

    // Satırları tek biçime getir: { w, resim, ipucu, anlam, es }
    for (const r of ROTALAR) {
        r.duraklar = r.duraklar.map((d) => d.map((s) => {
            const es = ESLER[s[0]] || '';
            if (r.tur === 'tanim') return { w: s[0], resim: null, ipucu: s[1], anlam: '', es };
            if (r.tur === 'atasozu') return { w: s[0], resim: null, ipucu: s[1], anlam: s[2], es };
            return { w: s[0], resim: s[1], ipucu: s[2], anlam: '', es };
        }));
    }

    // Kurtarılacak yavrular: durak sırasıyla (6 tür × 3 renk; çizim adı <tur>_<renk>_<0|1>)
    const YAVRULAR = [
        ['civciv', 0, 'Limon', 'civciv'], ['kopek', 0, 'Fındık', 'köpek yavrusu'], ['fil', 0, 'Boncuk', 'fil yavrusu'],
        ['kuzu', 0, 'Pamuk', 'kuzu'], ['tavsan', 1, 'Tarçın', 'tavşan yavrusu'], ['koala', 1, 'Lavanta', 'koala yavrusu'],
        ['civciv', 2, 'Gökçe', 'civciv'], ['fil', 1, 'Şeftali', 'fil yavrusu'], ['kopek', 1, 'Benek', 'köpek yavrusu'],
        ['koala', 2, 'Kestane', 'koala yavrusu'], ['kuzu', 1, 'Pembiş', 'kuzu'], ['tavsan', 2, 'Yağmur', 'tavşan yavrusu'],
        ['fil', 2, 'Nane', 'fil yavrusu'], ['kopek', 2, 'Balkız', 'köpek yavrusu'], ['civciv', 1, 'Mercan', 'civciv'],
        ['tavsan', 0, 'Kartopu', 'tavşan yavrusu'], ['kuzu', 2, 'Menekşe', 'kuzu'], ['koala', 0, 'Duman', 'koala yavrusu'],
    ].map(([tur, renk, ad, cins]) => ({ tur, renk, ad, cins }));

    const API = { ROTALAR, YAVRULAR };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    else kok.KKKelimeler = API;
})(typeof self !== 'undefined' ? self : this);
