/* ============================================
   SÖZCÜK BANKASI (P2) — kelime oyunlarının ortak sözcükleri: 450 Türkçe (2-10 harf), 120 İngilizce (4 harf)
   --------------------------------------------
   Satır: { s:'HİKÂYE', duz:'HİKAYE', dil:'tr', konu:'Okul', ipucu, anlam, cumle }
     s       gösterilecek yazım; duz = tuşla yazılacak hâli (Â=A Î=İ Û=U). Oyun hep duz ile karşılaştırır.
     ipucu   Türkçe, sözcüğün kökü geçmez (≤ 45 harf); anlam ≤ 80; cumle ≤ 60, sözcük içinde eksiz ve bir kez geçer.
     İngilizcede ek olarak tr (karşılığı) ve cumleTr; cumle İngilizcedir, anlam boştur. ipucu karşılığını söylemez.
     Henüz yazılmamış alan '' gelir: oyun boş alanı göstermez.
   SozcukBankasi
     KONULAR                    sekiz konu adı
     liste({ dil, harf, konu }) satırlar, HEP AYNI SIRADA (dil verilmezse 'tr'). Günün sözcüğü bu sıraya bağlıdır.
     bul(w)                     yazılış (şapkalı ya da düz, büyük ya da küçük) → satır | null
     duz(w)                     'hikâye' → 'HİKAYE'
     oner(harf, adet, haric)    rastgele Türkçe satırlar; konuları elden geldiğince ayrı. haric (duz listesi ya da küme) önce atlanır,
                                başka sözcük kalmayınca onlardan da verir
     hazirla()                  geniş sözlük indi mi → Promise<bool>. ŞİMDİLİK HEP false: temiz liste (Kelimelik) yayına girince bağlanacak
     gecerliMi(w)               yalnız Türkçe: true (bankada) | null (bilmiyoruz; tek kişilik oyun kabul eder). Geniş sözlük bağlanınca false da gelir
     gosterilebilir(w)          bu Türkçe sözcük yabancı bir çocuğa gösterilebilir mi: yalnız bankadakiler
   Satır eklemek: yeni sözcük kendi harf sayısının EN SONUNA yazılır; çıkarılan sözcüğün yenisi ONUN YERİNE yazılır (sıra kayarsa
   geçmiş günlerin sözcüğü değişir). Özel ad, ekli sözcük, ayrı yazılan bileşik girmez. Denetim: tests/sozcuk-bankasi-motor.mjs
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.SozcukBankasi = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const KONU = { H: 'Hayvan', Y: 'Yiyecek', D: 'Doğa', E: 'Eşya', O: 'Okul', İ: 'İnsan', T: 'Taşıt ve yer', S: 'Oyun ve sanat' };

    // sözcük | konu | ipucu | anlam | cümle
    const TR = `
AD|İ|Herkesin vardır, seslenirken söylenir
AĞ|E|Örümcek örer, balıkçı denize atar
AT|H|Dört nala koşar, kişner
ET|Y|Köfte ve kebap bundan yapılır
OK|T|Yön gösteren sivri işaret
UÇ|O|Kalemin yazan sivri yeri
AY|D|Gece gökte parlar, bazen yarım görünür
İŞ|İ|Büyükler para kazanmak için yapar
EV|T|İçinde ailemizle otururuz
SU|D|Musluktan akar, rengi yoktur
ÜÇ|O|İki ile dördün arasındaki sayı
İP|E|Düğüm atılır, üstünden atlanır
OY|İ|Seçimde sandığa atılır
İZ|D|Karda yürüyünce arkamızda kalır
UN|Y|Ekmek hamurunun beyaz tozu
ÖN|T|Arkanın tam karşıtı
ON|O|İki elin parmak sayısı
OT|D|Keçi ve inek çayırda bunu yer
EL|İ|Beş parmağı vardır, eşyayı onunla tutarız
İÇ|T|Dışın karşıtı
ŞAL|E|Omza örtülen geniş, yumuşak örtü
NOT|O|Öğretmen sınav kâğıdına yazar
BUZ|D|Suyun donmuş hâli
KUŞ|H|Kanatlı ve tüylü, yuvada yaşar
KÖY|T|Şehirden küçük, çevresi tarla
SÜT|Y|İnekten sağılan beyaz içecek
TOP|S|Yuvarlaktır, oyunda peşinden koşulur
DİZ|İ|Bacağın ortasından bükülen yer
KUM|D|Sahilde bununla kale yaparız
CAM|E|Pencerede durur, arkası görünür
KOL|İ|Omuzdan ele kadar uzanır
ARI|H|Vızıldar, kovanda bal yapar
YAĞ|Y|Ekmeğe sürülür, tavada erir
TAŞ|D|Kayanın elde tutulan küçük parçası
KAŞ|İ|Gözün üstündedir, kızınca çatılır
ZİL|E|Kapıya gelen buna basar
BAL|Y|Arıların yaptığı tatlı yiyecek
YAZ|D|En sıcak mevsim
KAZ|H|Ördekten iri, bahçede tıslar
MUZ|Y|Sarı, uzun, kabuğu soyulan meyve
DİŞ|İ|Ağızdadır, her gün fırçalanır
DAĞ|D|Tepeden yüksek, doruğu karlı
MUM|E|Doğum günü pastasında üflenir
AYI|H|Kış boyu uyur, balı çok sever
SAZ|S|Türkü söylerken çalınan telli çalgı
ÇAM|D|Kozalaklı, iğne yapraklı ağaç
NAR|Y|İçi kırmızı tane dolu meyve
YOL|T|Arabalar üstünde gider
SAÇ|İ|Başta uzar, taranır
BEŞ|O|Bir eldeki parmak sayısı
PİL|E|Oyuncağa takılır, bitince değişir
KIŞ|D|En soğuk mevsim
ÇAY|Y|Demlenir, ince belli bardakta içilir
YÜZ|İ|Sabah yıkarız, aynada bakarız
ÇAN|E|Kulede sallanıp dan dan diye çalar
FİL|H|Uzun hortumlu, koca kulaklı
KAR|D|Kışın gökten lapa lapa iner
GÖZ|İ|Yüzde iki tanedir, görmeye yarar
TUZ|Y|Beyazdır, yemeğe bir tutam atılır
GÖL|D|Dört yanı kara olan durgun su
DİL|İ|Ağızdadır, tadı onunla alırız
KOÇ|H|Koyunun kıvrık boynuzlu erkeği
RAF|E|Duvarda durur, üstüne eşya dizilir
KEK|Y|Fırında kabarır, yumuşacık dilimlenir
GÜL|D|Dikenli, mis kokulu çiçek
GECE|D|Güneş batınca başlar, uyuruz
KULE|T|İnce ve çok yüksek yapı
HARF|O|Alfabede yirmi dokuz tane var
KURT|H|Ormanda uluyan gri hayvan
AYAK|İ|Çorabın içine girer, adım atar
VAZO|E|Çiçekler içinde suda durur
ŞİİR|S|Dizeleri kafiyeli, duygulu yazı
TOST|Y|İki dilim ekmek arası sıcak peynir
KAPI|E|Odaya girerken açılır, kolu vardır
DANS|S|Müzikle yapılan adımlar ve dönüşler
UÇAK|T|Kanatlı taşıt, bulutların üstünde gider
KEDİ|H|Miyavlar, sevilince mırıldar
KAYA|D|Çok büyük ve çok sert taş
ELMA|Y|Kırmızı ya da yeşil, kütür kütür meyve
AMCA|İ|Babanın erkek kardeşi
İNEK|H|Çiftlikte süt verir, möö der
DERS|O|Zil çalınca başlar, teneffüste biter
ATEŞ|D|Kampta yakılır, çevresinde ısınılır
BOYA|S|Fırçayla sürülür, renk verir
KOVA|E|Kulplu, su taşınan derin kap
ÜZÜM|Y|Salkım salkım yetişen meyve
OKUL|O|Sabah çantayla gidilen yer
DEDE|İ|Annenin ya da babanın babası
OTEL|T|Tatilde anahtarlı odasında kalınır
MASA|E|Dört ayaklıdır, üstünde yemek yeriz
ÇALI|D|Ağaçtan kısa, bol dallı bitki
FARE|H|Peyniri sever, kediden kaçar
KALP|İ|Göğsün solunda küt küt atar
AYVA|Y|Sarı, tüylü ve sert kış meyvesi
KEÇİ|H|Sakallı, inatçı, kayaya tırmanır
KORO|S|Hep birlikte şarkı söyleyen topluluk
ABLA|İ|Senden büyük kız kardeş
PİDE|Y|Ramazanda fırından sıcak alınır
HECE|O|Kelimenin bir solukta okunan parçası
AĞAÇ|D|Gövdesi, dalları ve yaprakları var
SAAT|E|Akrebi ve yelkovanı vardır
PARK|T|Salıncak ve kaydırak burada
NOTA|S|Do, re, mi: müziğin yazısı
DEVE|H|Çölde yürür, sırtında hörgücü var
TURP|Y|Toprak altında büyüyen acı kök sebze
ANNE|İ|Dayının ve teyzenin kız kardeşi
AYNA|E|Bakınca kendini görürsün
SORU|O|Cevap bekleyen cümle
TREN|T|Raylar üstünde vagon vagon gider
LALE|D|Baharda soğandan çıkan zarif çiçek
FİLM|S|Sinemada patlamış mısırla izlenir
DANA|H|Buzağıdan büyük, inekten küçük
HALI|E|Yere serilen dokunmuş, desenli örtü
ERİK|Y|Yeşil ve ekşi, tuza batırılan meyve
DERE|D|Irmaktan küçük, şırıl şırıl akar
BABA|İ|Amcanın ve halanın erkek kardeşi
KUZU|H|Koyunun yavrusu
FLÜT|S|Üflenir, delikleri parmakla kapanır
KİVİ|Y|Dışı kahverengi tüylü, içi yeşil meyve
ÖDEV|O|Öğretmen verir, evde yapılır
KUĞU|H|Gölde süzülen uzun boyunlu beyaz kuş
ÇENE|İ|Ağzın altında, konuşurken oynar
KUTU|E|Karton ve kapaklı, hediye konur
GEMİ|T|Denizde giden büyük taşıt
KIYI|D|Denizle karanın buluştuğu yer
HAVUÇ|Y|Tavşanın sevdiği turuncu sebze
ÇAMUR|D|Toprakla yağmur karışınca olur
ROBOT|E|Metalden, komutla çalışan yardımcı
BÖCEK|H|Altı bacaklı minik canlıların genel adı
TERZİ|İ|İğne iplikle elbise diker
TAKSİ|T|Sarı; ücreti ödeyince götürür
BALON|S|Şişirilir, iğne değince patlar
REÇEL|Y|Meyve ve şekerle pişer, kavanozda durur
PİLOT|İ|Uçağı kullanan kişi
SINAV|O|Sorular sorulur, not alınır
TARLA|D|Çiftçi burada buğday eker
LAMBA|E|Düğmesine basınca oda aydınlanır
BİLYE|S|Minik cam yuvarlak, parmakla atılır
ŞEKER|Y|Bayramda çocuklara verilir, tatlıdır
ÖRDEK|H|Vak vak der, gölde yüzer
ŞEHİR|T|Köyden çok büyük, kalabalık yer
TARİH|O|Geçmişte olanları anlatan ders
DAMLA|D|Musluktan şıp diye düşen su
SERÇE|H|Cik cik öten minik, boz kuş
BEYİN|İ|Kafatasının içinde, düşünmeyi sağlar
ÇADIR|E|Kampta içinde uyunan bez ev
ROMAN|S|Hikâyeden uzun, kalın kitap
KAVUN|Y|Karpuzun sarı, mis kokulu arkadaşı
SALON|T|Evin misafir oturtulan geniş odası
GÖLGE|D|Güneşte peşinden gelen karaltı
DENEY|O|Fende tahmini sınamak için yapılır
KAŞIK|E|Çorba bununla içilir
HİNDİ|H|Glu glu eder, kuyruğunu kabartır
BAHÇE|T|Evin önünde, çiçek ekilen yer
KÖFTE|Y|Kıymadan yoğrulur, ızgarada pişer
TARAK|E|Dişleri var, saçı düzeltir
MÜZİK|S|Seslerle yapılan sanat
CEVAP|O|Sorunun karşılığı
KARGA|H|Kapkara, gak gak diye öter
TÜNEL|T|Dağın içinden geçen yol
GELİN|İ|Düğünde beyaz duvaklı kişi
FİDAN|D|Yeni dikilen küçük ağaç
GİTAR|S|Altı telli, tıngır tıngır çalınır
SEPET|E|Hasır örgülü; pikniğe götürülür
EKMEK|Y|Fırından somun somun çıkar
BULUT|D|Gökte pamuk gibi, yağmur taşır
TAHTA|O|Öğretmen üstüne tebeşirle yazar
SOKAK|T|Evlerin arasındaki dar yol
KEMİK|İ|İskeletin sert beyaz parçası
KİRPİ|H|Dikenli; korkunca top gibi olur
İNCİR|Y|Yumuşak, bol çekirdekli; kurusu da yenir
KAYAK|S|Karlı yamaçta iki sopayla inilen spor
KÖPEK|H|Havlar, kuyruk sallar, kemik sever
AYRAN|Y|Yoğurt ve sudan yapılan içecek
ÇOBAN|İ|Kaval çalıp sürüyü otlatır
DAİRE|O|Köşesi olmayan yuvarlak şekil
FIRÇA|E|Diş için de boya için de olanı var
TEKNE|T|Motorlu ya da yelkenli küçük gemi
ÇINAR|D|Yüzlerce yıl yaşayan geniş gölgeli ağaç
HAVLU|E|Banyodan çıkınca kurulanırız
TENİS|S|Raketle fileden top aşırılır
ÇOCUK|İ|Henüz büyümemiş insan, oyun sever
GORİL|H|En iri maymun, göğsüne vurur
MAKAS|E|İki kollu; kâğıt ve kumaş keser
BİBER|Y|Dolması olur, kimisi ağzı yakar
PAZAR|T|Tezgâhlarda sebze satılan yer, bir de gün
TABAK|E|Yemek içine konur, sofraya dizilir
YONCA|D|Dört yapraklısı şans getirir
ASLAN|H|Yeleli; ormanların kralı denir
KUKLA|S|İple ya da elle oynatılan oyuncak
ATLAS|O|İçi harita dolu büyük kitap
KOMŞU|İ|Yandaki evde oturan kişi
YOSUN|D|Islak taşın üstündeki kaygan yeşil
PASTA|Y|Mumlar üstüne dikilir, kremalı
SAYFA|O|Kitabın çevrilen yaprağının bir yüzü
ROKET|T|Uzaya fırlatılır, ateş püskürtür
BURUN|İ|Yüzün ortasında, koku alır
KALEM|O|Yazı yazar, ucu açılır
DÜĞME|E|Gömleği kapatır, iliğe girer
SOĞAN|Y|Doğrayanın gözünü yaşartır
MARTI|H|Vapurun peşinden uçar, simit kapar
SABAH|D|Kahvaltı bu vakitte edilir
MASAL|S|"Bir varmış bir yokmuş" diye başlar
GEYİK|H|Başında dal dal boynuzları var
KABAK|Y|Turuncusundan tatlı yapılan sebze
SINIF|O|Öğrencilerin ders gördüğü oda
ZURNA|S|Davulun yanında üflenir
PALTO|E|Kışın en üste giyilen kalın giysi
VAGON|T|Lokomotifin arkasına dizilir
KUZEN|İ|Amcanın, halanın ya da dayının çocuğu
GÜNEŞ|D|Dünyayı ısıtan ve aydınlatan yıldız
MARUL|Y|Salatanın uzun yeşil yaprakları
DUDAK|İ|Ağzın çevresinde; ıslık çalarken büzülür
YILAN|H|Ayaksız, sürünür, tıss der
DURAK|T|Otobüs burada beklenir
YATAK|E|Gece üstünde uyuruz
GÜREŞ|S|Yağlısı Kırkpınar'da yapılır
ÇİMEN|D|Futbol sahasını kaplayan yeşil bitki
LİMAN|T|Gemilerin yanaştığı yer
HOROZ|H|Sabahları ü-ürü-üü diye öter
RADYO|E|Görüntüsü yok, sesinden haber dinleriz
HAKEM|S|Düdük çalar, kart gösterir
MISIR|Y|Taneleri sarı, patlayınca beyaz olur
BANYO|T|Duş alınan, fayanslı oda
NEHİR|D|Denize kadar akan büyük su
TİLKİ|H|Kızıl, gür kuyruklu; masalda kurnaz
KAZAK|E|Yünden örülen kışlık giysi
SİLGİ|O|Yanlış yazıyı yok eder
ÇORBA|Y|Kaşıkla içilen sıcak ilk yemek
PERDE|E|Pencereye asılır, ışığı keser
SAHNE|S|Oyuncular burada alkışlanır
DALGA|D|Denizde kabarıp kıyıya vurur
YAZAR|İ|Roman ve öykü onun elinden çıkar
KUMRU|H|Güvercinden küçük, guguk diye öter
KÂĞIT|O|Üstüne yazılır, katlanıp uçak olur
VAPUR|T|Boğaz'da yolcu taşır, düdüğü öter
KULAK|İ|Başın iki yanında, sesi duyar
MANTI|Y|Minik hamur bohçası, yoğurtla yenir
PATEN|S|Tekerlekli ayakkabı
ÜÇGEN|O|Kenarı kareden bir eksik şekil
ÇANTA|E|Kitaplar içinde, sırtta taşınır
ARMUT|Y|Altı geniş, sapı ince, sulu meyve
TAVUK|H|Gıdaklar ve yumurta verir
KEMER|E|Tokalıdır, pantolonun düşmesini önler
PİLAV|Y|Pirinçten yapılır, tane tane olur
DENİZ|D|Suyu tuzludur, kıyıda dalgalanır
BEŞİK|E|Bebek içinde sallanarak uyur
YUNUS|H|Denizde zıplar, ıslıkla haberleşir
KÖPÜK|D|Dalga kırılınca beyaz beyaz kabarır
BADEM|Y|Çağlası yeşil yenen kuruyemiş
MASKE|S|Yüze takılır, seni gizler
KAYIK|T|Kürekle giden küçük deniz taşıtı
BİLEK|İ|Kol saati buraya takılır
TOPAÇ|S|İp sarılıp atılır, fırıl fırıl döner
HAVUZ|T|Fayanslı, içinde yüzülen su dolu yer
SİMİT|Y|Halka biçiminde, üstü susamlı
TOHUM|D|Toprağa ekilir, filiz verir
KİTAP|O|Sayfaları çevrilir, kütüphanede durur
BIYIK|İ|Burnun altında; kedide de var
ELMAS|D|Yüzüklerde parlayan en sert taş
NOKTA|O|Cümlenin sonuna konan benek
DOLAP|E|Kapaklı, içinde giysiler asılı
PANDA|H|Siyah beyaz, bambu yer
VİŞNE|Y|Kiraza benzer ama ekşidir
TOPUK|İ|Ayağın yere basan arka ucu
ORMAN|D|Yüzlerce ağaç bir arada
DAVUL|S|Tokmakla vurulur, güm güm öter
KOALA|H|Okaliptüs yer, ağaçta uyur
ŞAPKA|E|Başa giyilir, güneşten korur
YANAK|İ|Utanınca pembeleşir, gülünce çukurlaşır
ARABA|T|Dört tekerli, direksiyonlu taşıt
BALIK|H|Solungacı ve yüzgeci var, suda yaşar
KUTUP|D|Dünyanın en soğuk iki ucundan biri
METRO|T|Yer altında giden şehir treni
LİMON|Y|Sarı ve çok ekşi, çorbaya sıkılır
KEMAN|S|Çenenin altına konur, yayla çalınır
KARNE|O|Dönem sonunda notları gösterir
ÇATAL|E|Dişleri var ama ısırmaz, yemeğe batar
BEBEK|İ|Emekler, mama yer, ağlar
BÖREK|Y|Kat kat yufkadan, peynirli olur
CÜMLE|O|Büyük harfle başlar, noktayla biter
KÖPRÜ|T|İki yakayı birleştirir, altından su akar
KOYUN|H|Yünü kırkılır, mee der
KİLİT|E|Kapıda durur, anahtarla açılır
TEYZE|İ|Annenin kız kardeşi
RESİM|S|Boyayla yapılır, çerçevelenip asılır
ÇİÇEK|D|Arılar konar, renk renk açar
CEVİZ|Y|Sert kabuklu, içi beyne benzer
ŞARKI|S|Sözü ve ezgisi var, söylenir
DÜNYA|D|Üstünde yaşadığımız mavi gezegen
SİNEK|H|Vızıldar, yemeğin üstüne konar
DERGİ|O|Her ay çıkar, bol resimlidir
KİRAZ|Y|Saplı, çift çift; kulağa küpe olur
SABUN|E|Suyla köpürür, eli temizler
SARAY|T|Kral ve kraliçenin büyük evi
YARIŞ|S|Bitiş çizgisini ilk geçen kazanır
HAMSİ|H|Karadeniz'in minik gümüş balığı
KIZAK|T|Karda kayarak giden tekersiz taşıt
KÜREK|E|Kar temizler, sandalı da yürütür
ÇİLEK|Y|Kırmızı, üstü minik çekirdekli meyve
RAKAM|O|Sıfırdan dokuza on tanedir
ZEBRA|H|Ata benzer, siyah beyaz çizgili
ÇAKIL|D|Kumsaldaki küçük yuvarlak taş
ÇORAP|E|Ayakkabıdan önce giyilir, çifttir
TORUN|İ|Dedenin çocuğunun çocuğu
DİRSEK|İ|Kolun ortasından büküldüğü yer
MAYMUN|H|Daldan dala atlar, muz sever
KASABA|T|Köyden büyük, şehirden küçük
YILDIZ|D|Gece gökte göz kırpar
PİYANO|S|Siyah beyaz tuşlu büyük çalgı
KARPUZ|Y|Dışı yeşil, içi kırmızı yaz meyvesi
CETVEL|O|Düz çizgi çizer, santimi gösterir
GÖZLÜK|E|İki camlı, burna oturur, kulağa takılır
BALİNA|H|Dünyanın en büyük hayvanı
ZEYTİN|Y|Kahvaltıda yenir; siyahı, yeşili olur
BARDAK|E|Su içmek için elimize alırız
TOPRAK|D|Bitkilerin köklendiği kahverengi yer
DOKTOR|İ|Hastaları iyileştiren kişi
SİNEMA|S|Karanlıkta dev perdede film izlenir
KAMYON|T|Kasasında ağır yük taşır
SÖZLÜK|O|Kelimelerin anlamı burada yazar
KOLTUK|E|Salonda, içine gömülüp televizyon izlenir
ZÜRAFA|H|Boynu en uzun hayvan
KAKTÜS|D|Çölde yetişen dikenli bitki
FINDIK|Y|Giresun'un kabuklu ünlü yemişi
BALKON|T|Evin açık havaya çıkan korkuluklu yeri
KARDEŞ|İ|Aynı anne babanın öteki çocuğu
LEYLEK|H|Bacada yuva yapar, uzun gagalı
HİKÂYE|O|Kısa anlatı; başı, ortası, sonu var
HEYKEL|S|Taştan yontulan, meydana dikilen sanat
YAĞMUR|D|Şemsiye açtıran damlalar
YOĞURT|Y|Sütten mayalanır, kâsede yenir
TERLİK|E|Evde ayağa giyilir
SEKSEK|S|Yere çizilir, tek ayakla zıplanır
MUTFAK|T|Yemeklerin piştiği oda
PARMAK|İ|Yüzük buna takılır
SALATA|Y|Marul ve domates doğranarak yapılır
DEFTER|O|Çizgili ya da kareli yapraklarına yazılır
SİNCAP|H|Gür kuyruklu, fındık saklar
RÜZGÂR|D|Uçurtmayı havalandırır, görünmez
GÖMLEK|E|Yakalı, önü düğmeli giysi
BAYKUŞ|H|Gece uyumaz, kocaman yuvarlak gözlü
KAPTAN|İ|Geminin dümenindeki kişi
YASTIK|E|Uyurken başın altına konur
OTOBÜS|T|Durağa gelen, çok koltuklu taşıt
HARİTA|O|Ülkeleri ve yolları kuş bakışı gösterir
FUTBOL|S|On bir kişiyle oynanır, gol atılır
PEYNİR|Y|Kahvaltının beyaz, tuzlu dilimi
YAPRAK|D|Dalda yeşil, sonbaharda sararır
TAVŞAN|H|Uzun kulaklı, zıplar, havuç kemirir
MENEKŞE|D|Saksıda durur, mor çiçekleriyle ünlü
KURBAĞA|H|Göl kıyısında vrak vrak der
ISPANAK|Y|Koyu yeşil yapraklı, demir dolu sebze
TRAMVAY|T|Cadde ortasında, rayda gider
MİSAFİR|İ|Evimize gelir, ona ikram ederiz
ÖĞRENCİ|O|Sırada oturur, ders dinler
ELDİVEN|E|Kışın parmakları sıcak tutar
TİYATRO|S|Sahnede canlı oynanan oyun
BAKLAVA|Y|Fıstıklı, şerbetli, ince yufkalı tatlı
AHTAPOT|H|Denizin sekiz kollu hayvanı
ANAHTAR|E|Kilidi açar, cepte taşınır
GEZEGEN|D|Mars ve Jüpiter bunlardan ikisi
UÇURTMA|S|Kuyruklu, ipiyle rüzgârda yükselir
HASTANE|T|Doktorların çalıştığı bina
KARINCA|H|Yazın yiyecek taşıyan minik çalışkan
MAKARNA|Y|Haşlanır; burgu ya da çubuk olur
TENCERE|E|İki kulplu, kapaklı pişirme kabı
ARKADAŞ|İ|Birlikte oynadığın, sırrını bilen kişi
OKYANUS|D|Denizden de büyük su
ŞEFTALİ|Y|Kabuğu tüylü, sulu yaz meyvesi
TEBEŞİR|O|Kara tahtaya yazan beyaz çubuk
SATRANÇ|S|Şah, vezir ve at ile oynanır
PAPAĞAN|H|Renkli kuş, duyduğunu tekrarlar
TELEFON|E|Çalınca "Alo" deriz
FIRTINA|D|Çok sert eser, ağaçları sallar
LOKANTA|T|Menüden seçip yemek yenen yer
DOMATES|Y|Kırmızı; salçası yapılır
KELEBEK|H|Kozadan renkli kanatlarla çıkar
HEMŞİRE|İ|Hastanede doktora yardım eder
BULMACA|S|Kutulara harf yazarak çözülür
SÜPÜRGE|E|Saplı; yerdeki tozu toplar
PATATES|Y|Toprakta büyür, kızartması çok sevilir
PAPATYA|D|Ortası sarı, yaprakları beyaz çiçek
ŞEMSİYE|E|Yağmurda açılır, ıslanmayı önler
PENGUEN|H|Buzda paytak yürür, uçamayan kuş
FOTOĞRAF|S|"Gülümse" denir, sonra çekilir
ASTRONOT|İ|Uzaya giden, özel giysili kişi
ÇİKOLATA|Y|Kakaodan yapılır, ağızda erir
ANAOKULU|O|Birinci sınıftan önce gidilir
DENİZATI|H|Suda dik yüzer, kuyruğu kıvrıktır
YANARDAĞ|D|Tepesinden lav çıkar
MERDİVEN|E|Basamak basamak çıkılır
İSTASYON|T|Trenler burada durur
KURABİYE|Y|Fırından çıkan, çayın yanındaki lokma
SALINCAK|S|Zincirle asılı, ileri geri gider
SANDALYE|E|Arkalıklı, masanın yanında durur
LAHMACUN|Y|İnce hamur, üstü kıymalı; dürülür
LABİRENT|S|Yolları karışık, çıkışı zor bulunur
FLAMİNGO|H|Tek ayak üstünde duran pembe kuş
ÖĞRETMEN|İ|Sınıfta dersi anlatan kişi
SONBAHAR|D|Okullar açılır, yapraklar dökülür
PATLICAN|Y|Mor; karnıyarığı yapılır
BİSİKLET|T|İki tekerli, pedal çevrilir
KAYDIRAK|S|Parkta basamakla çıkılır, hızla inilir
PORTAKAL|Y|Dilimli, suyu sıkılan kış meyvesi
KÖSTEBEK|H|Toprak altında tünel kazar
KİTAPLIK|E|Romanlar raflarında dizilidir
MERCİMEK|Y|Kırmızısından sarı bir çorba olur
VOLEYBOL|S|Top elle filenin üstünden atılır
DONDURMA|Y|Külahta, yalanarak yenir
MATEMATİK|O|Toplama, çıkarma, çarpma dersi
HAMBURGER|Y|Yuvarlak ekmek arasında köfte
KARİKATÜR|S|Güldüren abartılı çizim
BUZDOLABI|E|Mutfakta durur, yiyecekleri soğuk tutar
VETERİNER|İ|Hayvanların doktoru
KIRLANGIÇ|H|Baharda gelen, çatal kuyruklu kuş
DENİZALTI|T|Suyun derininde giden taşıt
GÖKKUŞAĞI|D|Yağmurdan sonra çıkan yedi renkli yay
KÜTÜPHANE|O|Sessizce okunan, kitap ödünç veren yer
BASKETBOL|S|Top potaya atılır
HAVAALANI|T|Uçaklar buraya iner
BATTANİYE|E|Üşüyünce sarınılan yumuşak örtü
BÖĞÜRTLEN|Y|Dikenli çalıda yetişen mor meyve
İTFAİYECİ|İ|Kırmızı araçla gelir, yangını söndürür
SALYANGOZ|H|Evini sırtında taşır, çok yavaştır
ÇAYDANLIK|E|İki katlı; üstünde demlik durur
JİMNASTİK|S|Takla, köprü ve denge yapılan spor
LOKOMOTİF|T|Trenin en öndeki çeken parçası
MANDALİNA|Y|Portakaldan küçük, elle kolay soyulur
MİKROSKOP|O|Gözle görülmeyeni büyütür
KAHVERENGİ|S|Kırmızı, sarı ve mavi karışınca olur
MOTOSİKLET|T|İki tekerli, kask takılarak binilir
DİKDÖRTGEN|O|Kapı ve defter bu şekildedir
SİVRİSİNEK|H|Yaz gecesi vızıldar, ısırır, kaşındırır
TERMOMETRE|E|Sıcaklığı ölçer, derece gösterir
ELEKTRİKÇİ|İ|Kabloyu ve prizi onarır
KARNABAHAR|Y|Beyaz çiçeğe benzeyen kış sebzesi
BİLGİSAYAR|E|Ekranı, klavyesi ve faresi var
DONDURMACI|İ|Külaha top top koyan satıcı
KOLEKSİYON|S|Pul ya da taş biriktirince olur
KALEMTIRAŞ|E|Körelen ucu döndürerek sivriltir
HELİKOPTER|T|Tepesindeki pervaneyle havalanır
VOLEYBOLCU|İ|Smaç ve manşetle oynayan sporcu
ZEYTİNYAĞI|Y|Salataya dökülen altın sarısı sıvı
ÜNİVERSİTE|O|Liseden sonra gidilir
KAPLUMBAĞA|H|Kabuklu, yavaş; masalda tavşanı geçer
TELEVİZYON|E|Kumandayla kanalı değişir
ÇARKIFELEK|S|Çevrilir, hangi dilimde duracak?
FOTOĞRAFÇI|İ|"Gülümseyin" der, düğmeye basar
KARTPOSTAL|E|Tatilden pulla yollanır, önü resimli
`;

    // sözcük | konu | ipucu | Türkçesi | İngilizce cümle | cümlenin Türkçesi
    const EN = `
HILL|D|Dağdan alçak, çıkınca manzara güzel|tepe
WING|H|Kuşun uçmasını sağlar|kanat
JUMP|S|İp üstünden sıçramak|zıplamak
BIKE|T|İki tekerli, pedallı|bisiklet
NOSE|İ|Çiçeği onunla koklarız|burun
GIFT|E|Paketli, doğum gününde verilir|hediye
BEAN|Y|Kurusu pilavla pek sevilir|fasulye
PARK|T|Salıncak ve kaydırak burada|park
GOAT|H|Sakallı, inatçı çiftlik hayvanı|keçi
LAKE|D|Çevresi kara ile kaplı su|göl
READ|O|Kitapla yaptığımız iş|okumak
TEAM|S|Maça birlikte çıkan oyuncular|takım
SOFA|E|Salonda yan yana oturulur|kanepe
PEAR|Y|Altı geniş, sapı ince meyve|armut
WEEK|O|Yedi günden oluşur|hafta
WALK|İ|Adım adım gitmek|yürümek
CRAB|H|Yan yan yürür, kıskaçları var|yengeç
DOOR|E|Odaya girerken açarız|kapı
HEAD|İ|Şapkayı buna takarız|baş
YEAR|O|On iki ay sürer|yıl
SNOW|D|Kışın yağar, bembeyazdır|kar
ROOF|T|Evin en üstü, kiremitli|çatı
DRAW|S|Kalemle ev, ağaç, kuş yapmak|çizmek
BOOT|E|Yağmurda, çamurda giyilir|çizme
KIWI|Y|Dışı kahverengi, içi yeşil meyve|kivi
PINK|S|Kırmızıya beyaz katınca olur|pembe
COOK|İ|Lokantada yemek pişirir|aşçı
SHOP|T|Vitrini olan, eşya satılan yer|dükkân
COLD|D|Kışın hava böyledir|soğuk
GAME|S|Saklambaç da satranç da bir tanesi|oyun
PAGE|O|Kitapta her birinin numarası var|sayfa
BOWL|E|Çorba bunun içine konur|kâse
TREE|D|Kökü, gövdesi ve dalları var|ağaç
FARM|T|İnek, tavuk ve traktör burada|çiftlik
FOOT|İ|Çorabın içine girer|ayak
BIRD|H|Gagası ve kanatları var, öter|kuş
MILK|Y|İneklerden gelen beyaz içecek|süt
SHOE|E|Bağcıklıdır, dışarıda giyilir|ayakkabı
ROCK|D|Büyük ve çok sert taş|kaya
KNEE|İ|Bacağın bükülen yeri|diz
FROG|H|Yeşil, zıplar, vrak vrak der|kurbağa
ZERO|O|Hiç yok demek olan sayı|sıfır
RACE|S|En hızlı olan kazanır|yarış
BOAT|T|Gemiden küçük deniz taşıtı|tekne
DUCK|H|Vak vak der, gölde yüzer|ördek
HAND|İ|Beş parmağı var|el
SALT|Y|Denizin suyunda da, yemekte de var|tuz
DESK|O|Ödev yaparken başına otururuz|çalışma masası
SWAN|H|Uzun boyunlu, zarif, beyaz kuş|kuğu
VASE|E|Çiçekler içinde durur|vazo
BALL|S|Oyunda atılır, tutulur, zıplar|top
CITY|T|Kalabalık, yüksek binalı yer|şehir
RAIN|D|Şemsiye açtırır, gökten damlar|yağmur
BABY|İ|Mama yer, emekler|bebek
LINE|O|Cetvelle düz çekilir|çizgi
BELL|E|Okulda teneffüste çalar|zil
SEAL|H|Buzda yatar, bıyıklı, iyi yüzer|fok
MEAT|Y|Kasapta satılır, köftesi olur|et
SEED|D|Toprağa ekilir, bitki olur|tohum
DOLL|S|Evcilikte saçı taranır, giydirilir|oyuncak bebek
FOUR|O|Bir arabanın teker sayısı|dört
WAVE|D|Denizde kabarır, kıyıya vurur|dalga
TAXI|T|Sarıdır, el kaldırınca durur|taksi
PLAY|S|Parkta arkadaşlarla yaptığımız şey|oynamak
COAT|E|Kışın en üste giyilir|palto
LOVE|İ|Kalp işaretinin anlamı|sevgi
LION|H|Yeleli, ormanların kralı|aslan
ROOM|T|Evin kapısı olan her bölümü|oda
PLUM|Y|Moru ve yeşili olan küçük meyve|erik
LAMP|E|Masada durur, ışık verir|lamba
WIND|D|Görünmez ama uçurtmayı uçurur|rüzgâr
SONG|S|Sözü ve ezgisi olan müzik|şarkı
BELT|E|Tokalı, pantolonun belini tutar|kemer
GIRL|İ|Oğlanın karşıtı|kız
SHIP|T|Denizde giden büyük taşıt|gemi
BOOK|O|Sayfalarını çevirip okuruz|kitap
SWIM|S|Havuzda kulaç atmak|yüzmek
BEAR|H|Kışın uyur, balı çok sever|ayı
CORN|Y|Patlatılır, sinemada yenir|mısır
SAND|D|Plajda kale yapılır|kum
FACE|İ|Göz, burun ve ağız burada|yüz
RING|E|Parmağa takılır|yüzük
HOME|T|Okuldan sonra döndüğümüz yer|ev
AUNT|İ|Annenin ya da babanın kız kardeşi|teyze, hala
NINE|O|Sekizden bir fazla|dokuz
DEER|H|Dal dal boynuzlu orman hayvanı|geyik
DRUM|S|Vurunca güm güm eder|davul
SOUP|Y|Kaşıkla içilen sıcak yemek|çorba
TOWN|T|Köyden büyük, kentten küçük|kasaba
WORD|O|Harflerden oluşur, sözlükte bulunur|kelime
ROSE|D|Dikenli ve güzel kokulu çiçek|gül
FORK|E|Dişleri var, makarnaya batar|çatal
BLUE|S|Göğün rengi|mavi
WOLF|H|Ormanda aya doğru ulur|kurt
STAR|D|Gece gökte göz kırpar|yıldız
KING|İ|Taç takar, sarayda yaşar|kral
ROAD|T|Arabalar üstünde gider|yol
SOAP|E|Elleri köpük köpük yıkar|sabun
FISH|H|Suda yaşar, yüzgeçleri var|balık
RICE|Y|Pilavın beyaz taneleri|pirinç
MATH|O|Sayılar ve işlemler dersi|matematik
WARM|D|Ne sıcak ne de soğuk|ılık
OVEN|E|Kekler içinde kabarır|fırın
SING|S|Koroda hep birlikte yaparız|şarkı söylemek
HAIR|İ|Tarakla taranır|saç
FIVE|O|Bir eldeki parmak sayısı|beş
SOCK|E|Ayağa giyilir, hep çift olur|çorap
MOON|D|Geceleyin gökte, bazen hilal olur|ay
POOL|T|İçinde yüzülür ama deniz değil|havuz
NEST|H|Kuşların dalda yaptığı ev|yuva
NAME|İ|Tanışınca ilk bunu söyleriz|ad
BANK|T|Paraların saklandığı yer|banka
GLUE|O|Kâğıtları birbirine tutturur|yapıştırıcı
GOAL|S|Top kaleye girince olur|gol
CAKE|Y|Doğum gününde mumlar üstüne dikilir|pasta
LAMB|H|Koyunun yavrusu|kuzu
LEAF|D|Dalda yeşil, sonbaharda sararır|yaprak
TALL|İ|Basketbolcular çoğunlukla böyledir|uzun boylu
KITE|S|Rüzgârda ipiyle yükselir|uçurtma
COIN|E|Kumbaraya şıngır diye düşer|madeni para
`;

    const SAPKA = { 'Â': 'A', 'Î': 'İ', 'Û': 'U' };
    const duz = (w) => String(w == null ? '' : w).normalize('NFC').trim().toLocaleUpperCase('tr').replace(/[ÂÎÛ]/g, (h) => SAPKA[h]);

    let B = null;          // satırlar ilk istenince çözülür
    function banka() {
        if (B) return B;
        const satir = (yazi) => yazi.trim().split('\n').map((s) => s.split('|'));
        const tr = satir(TR).map(([s, k, ipucu, anlam = '', cumle = '']) => ({ s, duz: duz(s), dil: 'tr', konu: KONU[k], ipucu, anlam, cumle }));
        const en = satir(EN).map(([s, k, ipucu, tur = '', cumle = '', cumleTr = '']) => ({ s, duz: s, dil: 'en', konu: KONU[k], ipucu, anlam: '', cumle, tr: tur, cumleTr }));
        B = { tr, en, trAd: new Map(tr.map((r) => [r.duz, r])), enAd: new Map(en.map((r) => [r.duz, r])) };
        return B;
    }

    const liste = ({ dil = 'tr', harf, konu } = {}) => banka()[dil === 'en' ? 'en' : 'tr'].filter((r) => (!harf || r.duz.length === Number(harf)) && (!konu || r.konu === konu));
    const bul = (w) => banka().trAd.get(duz(w)) || banka().enAd.get(String(w == null ? '' : w).trim().toUpperCase()) || null;

    function karistir(L) {
        const D = L.slice();
        for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; }
        return D;
    }
    function oner(harf, adet = 3, haric = []) {
        const atla = new Set([...haric].map(duz)), D = karistir(liste({ harf })), S = [], yeni = (r) => !atla.has(r.duz);
        const al = (uyar) => { for (const r of D) if (S.length < adet && !S.includes(r) && uyar(r)) S.push(r); };
        al((r) => yeni(r) && !S.some((x) => x.konu === r.konu)); al(yeni); al(() => true);
        return S;
    }

    const bankada = (w) => banka().trAd.has(duz(w));

    return {
        KONULAR: Object.values(KONU), liste, bul, duz, oner,
        hazirla: () => Promise.resolve(false),
        gecerliMi: (w) => (bankada(w) ? true : null),
        gosterilebilir: bankada,
    };
});
