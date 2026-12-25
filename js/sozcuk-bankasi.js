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
HAVUÇ|Y|Tavşanın sevdiği turuncu sebze|Kökü yenen, göze iyi gelen vitaminli sebze|Kardan adama burun diye havuç taktık.
ÇAMUR|D|Toprakla yağmur karışınca olur|Sulu, yumuşak ve yapışkan toprak|Çizmelerim diz boyu çamur oldu.
ROBOT|E|Metalden, komutla çalışan yardımcı|İnsanın yaptığı işleri yapabilen programlı makine|Kutulardan kocaman bir robot yaptık.
BÖCEK|H|Altı bacaklı minik canlıların genel adı|Gövdesi üç bölümlü, çoğu kanatlı küçük hayvan|Yaprağın altında yeşil bir böcek var.
TERZİ|İ|İğne iplikle elbise diker|Kumaş kesip giysi hazırlayan kimse|Terzi pantolonumun paçasını kısalttı.
TAKSİ|T|Sarı; ücreti ödeyince götürür|İçindeki sayaca göre para ödenen yolcu arabası|Yağmurda boş taksi bulmak zordur.
BALON|S|Şişirilir, iğne değince patlar|İçi havayla dolan, ince lastikten oyuncak|Elimdeki balon göğe kaçtı.
REÇEL|Y|Meyve ve şekerle pişer, kavanozda durur|Şekerle kaynatılıp koyulaştırılan, kahvaltıda yenen tatlı|Ekmeğime kayısılı reçel sürdüm.
PİLOT|İ|Uçağı kullanan kişi|Hava taşıtlarını uçurmak için eğitim almış kimse|Pilot yolculara iyi uçuşlar diledi.
SINAV|O|Sorular sorulur, not alınır|Bilgiyi ölçmek için yapılan yoklama|Yarın matematikten sınav olacağız.
TARLA|D|Çiftçi burada buğday eker|Ekin ekilen geniş, düz toprak parçası|Tarla baştan başa ayçiçeği dolu.
LAMBA|E|Düğmesine basınca oda aydınlanır|Elektrikle ya da gazla ışık veren araç|Gece okumak için küçük bir lamba yaktım.
BİLYE|S|Minik cam yuvarlak, parmakla atılır|Çocukların yerde yuvarlayarak oynadığı küçük cam top|Cebimden rengârenk bir bilye çıktı.
ŞEKER|Y|Bayramda çocuklara verilir, tatlıdır|Pancardan ya da kamıştan elde edilen tatlı madde|Dedem bayramda bize şeker dağıttı.
ÖRDEK|H|Vak vak der, gölde yüzer|Ayakları perdeli, yassı gagalı su kuşu|Ördek yavrularıyla suya atladı.
ŞEHİR|T|Köyden çok büyük, kalabalık yer|Çok insanın yaşadığı, büyük binalı yerleşim yeri|Gece şehir ışıl ışıl görünür.
TARİH|O|Geçmişte olanları anlatan ders|Eski olayları ve insanları inceleyen bilgi dalı|Müzede tarih dersi işledik.
DAMLA|D|Musluktan şıp diye düşen su|Çok az miktardaki sıvının yuvarlak hâli|Burnuma soğuk bir damla düştü.
SERÇE|H|Cik cik öten minik, boz kuş|Şehirde de yaşayan, kahverengi tüylü küçük kuş|Pencereme minik bir serçe kondu.
BEYİN|İ|Kafatasının içinde, düşünmeyi sağlar|Bedenimizi yöneten, öğrenen ve hatırlayan organ|Uyurken beyin çalışmaya devam eder.
ÇADIR|E|Kampta içinde uyunan bez ev|Direklere gerilen bezle kurulan taşınabilir barınak|Göl kıyısına mavi bir çadır kurduk.
ROMAN|S|Hikâyeden uzun, kalın kitap|İnsanların başından geçenleri uzun uzun anlatan yazı türü|Ablam iki günde bir roman bitirdi.
KAVUN|Y|Karpuzun sarı, mis kokulu arkadaşı|Yerde büyüyen, çekirdekleri ortasında duran yaz meyvesi|Annem soğuk bir kavun kesti.
SALON|T|Evin misafir oturtulan geniş odası|Toplantı, gösteri ya da oturma için kullanılan geniş yer|Tören için salon balonlarla süslendi.
GÖLGE|D|Güneşte peşinden gelen karaltı|Işığın önünü kesen şeyin arkasında oluşan karanlık|Ağacın altında serin bir gölge bulduk.
DENEY|O|Fende tahmini sınamak için yapılır|Bir düşüncenin doğruluğunu görmek için yapılan çalışma|Sirke ve karbonatla deney yaptık.
KAŞIK|E|Çorba bununla içilir|Sulu yemekleri yemeye yarayan, ucu çukur araç|Yoğurdu yemek için bana bir kaşık ver.
HİNDİ|H|Glu glu eder, kuyruğunu kabartır|Tavuktan büyük, boynu çıplak ve kırmızı kümes hayvanı|Hindi kuyruğunu yelpaze gibi açtı.
BAHÇE|T|Evin önünde, çiçek ekilen yer|Bir yapının çevresinde ağaç ve çiçek dikilen toprak|Okulda küçük bir bahçe kurduk.
KÖFTE|Y|Kıymadan yoğrulur, ızgarada pişer|Kıyma, ekmek içi ve baharatla yapılan yuvarlak ya da yassı yemek|Babam mangalda köfte pişirdi.
TARAK|E|Dişleri var, saçı düzeltir|Saçı düzeltmeye yarayan ince dişli araç|Çantamda küçük bir tarak taşırım.
MÜZİK|S|Seslerle yapılan sanat|Seslerin uyumla sıralanmasıyla oluşan sanat|Odamda müzik dinleyerek dans ettim.
CEVAP|O|Sorunun karşılığı|Sorulan şeye verilen söz ya da yazı|Bilmeceye ilk doğru cevap benden geldi.
KARGA|H|Kapkara, gak gak diye öter|Siyah tüylü, çok zeki ve parlak şeylere meraklı kuş|Karga cevizi yola bırakıp kırdı.
TÜNEL|T|Dağın içinden geçen yol|Yer altında ya da kayaların içinde açılan geçit|Tren karanlık bir tünel boyunca ilerledi.
GELİN|İ|Düğünde beyaz duvaklı kişi|Evlenmek üzere olan ya da yeni evlenmiş kadın|Gelin arabası korna çalarak geçti.
FİDAN|D|Yeni dikilen küçük ağaç|Başka yere dikilmek için yetiştirilen körpe ağaç|Okulun bahçesine elli fidan diktik.
GİTAR|S|Altı telli, tıngır tıngır çalınır|Gövdesi oyuk, sapı uzun, telli çalgı|Kamp ateşinde ağabeyim gitar çaldı.
SEPET|E|Hasır örgülü; pikniğe götürülür|Dallardan ya da sazdan örülen saplı kap|Bir sepet dolusu elma topladık.
EKMEK|Y|Fırından somun somun çıkar|Un, su ve mayayla yoğrulup pişirilen temel yiyecek|Fırından iki sıcak ekmek aldık.
BULUT|D|Gökte pamuk gibi, yağmur taşır|Havadaki su damlacıklarının toplanmış hâli|Gökte tavşana benzeyen bir bulut gördüm.
TAHTA|O|Öğretmen üstüne tebeşirle yazar|Üstüne yazı yazılan geniş, düz levha|Nöbetçi silince tahta tertemiz oldu.
SOKAK|T|Evlerin arasındaki dar yol|Mahallede evler boyunca uzanan yol|Bizim sokak akşamları çok sessizdir.
KEMİK|İ|İskeletin sert beyaz parçası|Bedeni ayakta tutan sert yapı|Köpeğimiz bahçeye bir kemik gömdü.
KİRPİ|H|Dikenli; korkunca top gibi olur|Sırtı iğnelerle kaplı, gece gezen küçük hayvan|Kirpi tehlikeyi görünce kıvrıldı.
İNCİR|Y|Yumuşak, bol çekirdekli; kurusu da yenir|Geniş yapraklı ağaçta yetişen, içi minik taneli tatlı meyve|Aydın'da incir güneşte kurutulur.
KAYAK|S|Karlı yamaçta iki sopayla inilen spor|Ayağa takılan uzun, dar araç; onunla yapılan kış sporu|Kışın Uludağ'da kayak öğrendim.
KÖPEK|H|Havlar, kuyruk sallar, kemik sever|İnsanın dostu olan, koku alma gücü yüksek evcil hayvan|Köpek topu yakalayıp geri getirdi.
AYRAN|Y|Yoğurt ve sudan yapılan içecek|Yoğurdu sulandırıp tuz katarak yapılan soğuk içecek|Köftenin yanında buz gibi ayran içtik.
ÇOBAN|İ|Kaval çalıp sürüyü otlatır|Koyun ve keçileri güdüp koruyan kimse|Çoban köpeğiyle dağa çıktı.
DAİRE|O|Köşesi olmayan yuvarlak şekil|Çemberin içinde kalan düz alan|Yere tebeşirle büyük bir daire çizdik.
FIRÇA|E|Diş için de boya için de olanı var|Kıllı ucuyla süpüren, temizleyen ya da boyayan araç|Resimdeki gözleri ince bir fırça ile çizdim.
TEKNE|T|Motorlu ya da yelkenli küçük gemi|Balıkçıların ya da gezginlerin kullandığı deniz taşıtı|Beyaz bir tekne koya demir attı.
ÇINAR|D|Yüzlerce yıl yaşayan geniş gölgeli ağaç|Geniş yapraklı, gövdesi kalın, çok uzun ömürlü ağaç|Meydandaki çınar üç yüz yaşında.
HAVLU|E|Banyodan çıkınca kurulanırız|Suyu çeken, kurulanmaya yarayan tüylü bez|Havuza giderken yanına havlu al.
TENİS|S|Raketle fileden top aşırılır|Ortası ağla bölünmüş alanda küçük topla oynanan spor|Pazar günleri babamla tenis oynarız.
ÇOCUK|İ|Henüz büyümemiş insan, oyun sever|Bebeklikle gençlik arasındaki yaşta olan kişi|Parkta on çocuk birlikte oynadı.
GORİL|H|En iri maymun, göğsüne vurur|Afrika ormanlarında yaşayan, kollarıyla da yürüyen iri hayvan|Goril yavrusunu sırtında taşıyor.
MAKAS|E|İki kollu; kâğıt ve kumaş keser|Ortadan birleşik iki ağzıyla kesen araç|Kâğıttan yıldız için makas gerekiyor.
BİBER|Y|Dolması olur, kimisi ağzı yakar|Yeşil ya da kırmızı, tatlısı ve acısı olan sebze|Annem altı tane biber doldurdu.
PAZAR|T|Tezgâhlarda sebze satılan yer, bir de gün|Satıcıların belli günlerde tezgâh açtığı yer|Mahallemizde salı günleri pazar kurulur.
TABAK|E|Yemek içine konur, sofraya dizilir|Yemek koymaya yarayan yayvan sofra eşyası|Bir tabak makarna daha istedim.
YONCA|D|Dört yapraklısı şans getirir|Yaprakları üçlü olan, çayırda biten bitki|Çayırda dört yapraklı bir yonca buldum.
ASLAN|H|Yeleli; ormanların kralı denir|Kedi ailesinden, sürü hâlinde yaşayan iri yabani hayvan|Aslan gölgede yavrularıyla uyuyor.
KUKLA|S|İple ya da elle oynatılan oyuncak|Tiyatroda parmakla ya da iplerle yönetilen bebek|Eski çoraptan komik bir kukla yaptım.
ATLAS|O|İçi harita dolu büyük kitap|Ülkeleri ve denizleri gösteren çizimlerin toplandığı kitap|Kütüphanedeki atlas kucağıma sığmadı.
KOMŞU|İ|Yandaki evde oturan kişi|Yakınımızda, bitişiğimizde yaşayan kimse|Üst kattaki komşu bize kurabiye getirdi.
YOSUN|D|Islak taşın üstündeki kaygan yeşil|Nemli yerlerde ve suda yetişen köksüz bitki|Derenin taşlarını yosun kaplamış.
PASTA|Y|Mumlar üstüne dikilir, kremalı|Katları arasında krema ya da meyve olan yumuşak tatlı|Doğum günümde çikolatalı pasta kestik.
SAYFA|O|Kitabın çevrilen yaprağının bir yüzü|Bir yaprağın yazı ya da resim bulunan yüzü|Bugün tam yirmi sayfa okudum.
ROKET|T|Uzaya fırlatılır, ateş püskürtür|Uzay araçlarını göğe taşıyan güçlü motorlu taşıt|Üç, iki, bir diye sayıldı ve roket havalandı.
BURUN|İ|Yüzün ortasında, koku alır|Soluk almaya ve koklamaya yarayan organ|Palyaço kırmızı bir burun takmış.
KALEM|O|Yazı yazar, ucu açılır|Yazmaya ve çizmeye yarayan ince uzun araç|Silgim var ama kalem getirmemişim.
DÜĞME|E|Gömleği kapatır, iliğe girer|Giysinin iki yanını birleştiren küçük, yuvarlak parça|Ceketimden mavi bir düğme koptu.
SOĞAN|Y|Doğrayanın gözünü yaşartır|Kat kat kabuklu, toprak altında büyüyen keskin kokulu sebze|Yemeğe önce soğan doğranır.
MARTI|H|Vapurun peşinden uçar, simit kapar|Deniz kıyısında yaşayan, beyaz ve gri tüylü kuş|Martı attığım simidi havada kaptı.
SABAH|D|Kahvaltı bu vakitte edilir|Günün, güneşin doğmasıyla başlayan ilk saatleri|Bu sabah erkenden kalktım.
MASAL|S|"Bir varmış bir yokmuş" diye başlar|Olağanüstü olayları anlatan, çoğu sözlü öykü|Ninem her gece bir masal anlatır.
GEYİK|H|Başında dal dal boynuzları var|Erkeğinin başında dallı boynuz olan, hızlı koşan orman hayvanı|Geyik ağaçların arasından bize baktı.
KABAK|Y|Turuncusundan tatlı yapılan sebze|Yeşili yemeğe, turuncusu tatlıya giren iri sebze|Bahçede kocaman bir kabak büyüdü.
SINIF|O|Öğrencilerin ders gördüğü oda|Aynı yaştaki öğrencilerin birlikte okuduğu topluluk, oda|Bütün sınıf geziye gitti.
ZURNA|S|Davulun yanında üflenir|Ağzı geniş, tiz sesli, üflemeli halk çalgısı|Halay başlayınca zurna sesi yükseldi.
PALTO|E|Kışın en üste giyilen kalın giysi|Soğukta giysilerin üstüne giyilen uzun üstlük|Kar yağınca kalın bir palto giydim.
VAGON|T|Lokomotifin arkasına dizilir|Trende yolcu ya da yük taşıyan bölüm|Treni saydım, tam dokuz vagon vardı.
KUZEN|İ|Amcanın, halanın ya da dayının çocuğu|Annenin ya da babanın kardeşinin çocuğu|Yazın on kuzen köyde buluşuruz.
GÜNEŞ|D|Dünyayı ısıtan ve aydınlatan yıldız|Gezegenlerin çevresinde döndüğü, bize en yakın yıldız|Yağmur dindi, güneş çıktı.
MARUL|Y|Salatanın uzun yeşil yaprakları|Yaprakları çiğ yenen, serinletici yeşil sebze|Buzdolabında bir tane marul kalmış.
DUDAK|İ|Ağzın çevresinde; ıslık çalarken büzülür|Dişlerin önünü örten, konuşmaya yarayan iki yumuşak kenar|Soğukta dudak çabuk çatlar.
YILAN|H|Ayaksız, sürünür, tıss der|Pullu derisini yılda birkaç kez değiştiren uzun sürüngen|Yılan güneşte ısınıp taşın altına girdi.
DURAK|T|Otobüs burada beklenir|Yolcuların indiği ve bindiği belirli yer|Bir sonraki durak bizim okulun önü.
YATAK|E|Gece üstünde uyuruz|Üzerinde dinlenilen, yumuşak döşekli eşya|Yorgun olunca yatak bana bulut gibi gelir.
GÜREŞ|S|Yağlısı Kırkpınar'da yapılır|Sporcuların minderde birbirinin sırtını yere getirmeye çalıştığı spor|Ata sporumuz güreş minderde yapılır.
ÇİMEN|D|Futbol sahasını kaplayan yeşil bitki|Bahçe ve parklarda biten kısa, ince yapraklı ot|Yağmurdan sonra çimen mis gibi koktu.
LİMAN|T|Gemilerin yanaştığı yer|Deniz taşıtlarının yük alıp boşalttığı korunaklı yer|Akşam liman gemilerle doldu.
HOROZ|H|Sabahları ü-ürü-üü diye öter|Tepesinde kırmızı ibiği olan erkek kümes hayvanı|Horoz ötünce bütün köy uyandı.
RADYO|E|Görüntüsü yok, sesinden haber dinleriz|Uzaktan gelen ses yayınlarını dinleten araç|Dedem her sabah radyo dinler.
HAKEM|S|Düdük çalar, kart gösterir|Karşılaşmayı kurallara göre yöneten kişi|Hakem düdüğü çaldı ve maç bitti.
MISIR|Y|Taneleri sarı, patlayınca beyaz olur|Koçanında sıra sıra sarı taneler olan uzun boylu bitki|Kumsalda közde mısır yedik.
BANYO|T|Duş alınan, fayanslı oda|Yıkanmaya ayrılmış oda|Çamurlu maçtan sonra banyo şart oldu.
NEHİR|D|Denize kadar akan büyük su|Birçok kolun birleşmesiyle oluşan geniş akarsu|Bu nehir üç şehirden geçiyor.
TİLKİ|H|Kızıl, gür kuyruklu; masalda kurnaz|Köpeğe benzeyen, sivri burunlu, uzun tüylü yabani hayvan|Tilki karda sessizce yürüdü.
KAZAK|E|Yünden örülen kışlık giysi|Baştan geçirilen, uzun kollu örgü üst giysisi|Ninem bana çizgili bir kazak ördü.
SİLGİ|O|Yanlış yazıyı yok eder|Kurşun kalemin izini çıkaran lastik parçası|Kalem kutumda çilek kokulu silgi var.
ÇORBA|Y|Kaşıkla içilen sıcak ilk yemek|Et, sebze ya da tahılla pişirilen sulu yemek|Üşüyünce sıcak bir çorba içtim.
PERDE|E|Pencereye asılır, ışığı keser|Pencereyi ya da sahneyi kapatan kumaş|Işıklar söndü ve perde açıldı.
SAHNE|S|Oyuncular burada alkışlanır|Tiyatroda oyunun oynandığı yüksekçe yer|Işıklar yanınca sahne pırıl pırıl oldu.
DALGA|D|Denizde kabarıp kıyıya vurur|Rüzgârın suda oluşturduğu inişli çıkışlı hareket|Büyük bir dalga kumdan kalemizi yıktı.
YAZAR|İ|Roman ve öykü onun elinden çıkar|Kitap ya da öykü ortaya koyan sanatçı|Okulumuza ünlü bir yazar geldi.
KUMRU|H|Güvercinden küçük, guguk diye öter|Boynunda siyah halka olan, kül rengi küçük kuş|Balkona iki kumru yuva yaptı.
KÂĞIT|O|Üstüne yazılır, katlanıp uçak olur|Ağaç liflerinden yapılan, yazı yazılan ince yaprak|Bir kâğıt katlayıp gemi yaptım.
VAPUR|T|Boğaz'da yolcu taşır, düdüğü öter|İskeleler arasında insan taşıyan büyük deniz taşıtı|Üsküdar'a giden vapur düdüğünü çaldı.
KULAK|İ|Başın iki yanında, sesi duyar|İşitmeye ve dengede durmaya yarayan organ|Tavşan uzun kulak sayesinde iyi duyar.
MANTI|Y|Minik hamur bohçası, yoğurtla yenir|İçine kıyma konup kapatılan küçük hamurların haşlanmışı|Bütün aile oturup mantı kapattı.
PATEN|S|Tekerlekli ayakkabı|Ayağa takılıp kaymaya yarayan tekerlekli araç|Parkta kaskımı takıp paten kaydım.
ÜÇGEN|O|Kenarı kareden bir eksik şekil|En az kenarı ve köşesi olan düz şekil|Peyniri küçük bir üçgen gibi kestim.
ÇANTA|E|Kitaplar içinde, sırtta taşınır|Eşya taşımaya yarayan, saplı ya da askılı kap|Okul için yeni bir çanta aldık.
ARMUT|Y|Altı geniş, sapı ince, sulu meyve|Dalda yetişen, yumuşak ve bol sulu güz meyvesi|Sepetten en olgun armut bana düştü.
TAVUK|H|Gıdaklar ve yumurta verir|Yumurtası ve eti için yetiştirilen kümes hayvanı|Tavuk civcivlerini kanadının altına aldı.
KEMER|E|Tokalıdır, pantolonun düşmesini önler|Bele takılan, deriden ya da kumaştan uzun şerit|Pantolonum bol geldi, bir kemer taktım.
PİLAV|Y|Pirinçten yapılır, tane tane olur|Tencerede suyunu çekene kadar pişen taneli yemek|Kuru fasulyenin yanına pilav yaptık.
DENİZ|D|Suyu tuzludur, kıyıda dalgalanır|Yeryüzünün büyük bölümünü kaplayan tuzlu su|Bugün deniz çarşaf gibi durgun.
BEŞİK|E|Bebek içinde sallanarak uyur|Bebekleri uyutmak için sallanan küçük yatak|Tahta beşik gıcır gıcır sallandı.
YUNUS|H|Denizde zıplar, ıslıkla haberleşir|Havayı solumak için su yüzüne çıkan akıllı deniz memelisi|Yunus teknenin yanında zıpladı.
KÖPÜK|D|Dalga kırılınca beyaz beyaz kabarır|Sıvının üstünde toplanan hava kabarcıkları|Banyoda çeneme köpük sürüp sakal yaptım.
BADEM|Y|Çağlası yeşil yenen kuruyemiş|İlkbaharda ilk çiçek açan ağaçlardan birinin yemişi|Kahvaltıda bal ve badem yedik.
MASKE|S|Yüze takılır, seni gizler|Tanınmamak ya da korunmak için yüzü örten şey|Partide aslan biçiminde maske taktım.
KAYIK|T|Kürekle giden küçük deniz taşıtı|Bir iki kişinin bindiği, motorsuz küçük tekne|Balıkçı küçük bir kayık ile açıldı.
BİLEK|İ|Kol saati buraya takılır|El ile kolun birleştiği oynak yer|Topu atarken bilek hafifçe bükülür.
TOPAÇ|S|İp sarılıp atılır, fırıl fırıl döner|Sivri ucunun üstünde dönen tahta oyuncak|Tahta topaç yerde vızıldayarak döndü.
HAVUZ|T|Fayanslı, içinde yüzülen su dolu yer|Yüzmek ya da süs için yapılmış, su doldurulan çukur|Yazın havuz çocuklarla dolup taşar.
SİMİT|Y|Halka biçiminde, üstü susamlı|Pekmeze batırılıp susama bulanan, fırında pişen çörek|Okula giderken sıcak bir simit aldım.
TOHUM|D|Toprağa ekilir, filiz verir|İçinden yeni bitki çıkan tane|Saksıya bir tohum ektim, üç günde filizlendi.
KİTAP|O|Sayfaları çevrilir, kütüphanede durur|Bir araya getirilip ciltlenmiş basılı kâğıtlar|Yatmadan önce bir kitap okuruz.
BIYIK|İ|Burnun altında; kedide de var|Üst dudağın üstünde çıkan kıllar|Dedem beyaz bir bıyık bıraktı.
ELMAS|D|Yüzüklerde parlayan en sert taş|Cam bile kesebilen, saydam ve değerli taş|Müzede ceviz kadar bir elmas gördük.
NOKTA|O|Cümlenin sonuna konan benek|Bitmiş bir anlatımın sonundaki küçük işaret|Yazının sonuna nokta koymayı unuttun.
DOLAP|E|Kapaklı, içinde giysiler asılı|Eşya saklamaya yarayan, raflı ve kapaklı mobilya|Kışlıklar için odama yeni bir dolap aldık.
PANDA|H|Siyah beyaz, bambu yer|Çin'in dağlarında yaşayan, gözlerinin çevresi siyah iri ayı|Panda oturup bambu kemirdi.
VİŞNE|Y|Kiraza benzer ama ekşidir|Suyu ve reçeli yapılan, küçük, koyu kırmızı ekşi meyve|Ekşi vişne yüzümü buruşturdu.
TOPUK|İ|Ayağın yere basan arka ucu|Ayak tabanının yuvarlak arka bölümü|Yeni ayakkabıda topuk hemen acır.
ORMAN|D|Yüzlerce ağaç bir arada|Ağaçların sık yetiştiği, hayvanların yaşadığı geniş alan|Sonbaharda orman sarıya boyanır.
DAVUL|S|Tokmakla vurulur, güm güm öter|İki yanı deri kaplı, vurularak ses çıkaran çalgı|Düğünde davul sesi köyü sardı.
KOALA|H|Okaliptüs yer, ağaçta uyur|Avustralya'da yaşayan, yavrusunu kesesinde büyüten hayvan|Koala günün çoğunu uyuyarak geçirir.
ŞAPKA|E|Başa giyilir, güneşten korur|Başı güneşten ve soğuktan koruyan giyecek|Rüzgâr esince şapka başımdan uçtu.
YANAK|İ|Utanınca pembeleşir, gülünce çukurlaşır|Yüzün iki yanında, gözle çene arasındaki yumuşak bölüm|Soğukta iki yanak da al al oldu.
ARABA|T|Dört tekerli, direksiyonlu taşıt|Motorla giden, dört tekerlekli kara taşıtı|Kırmızı ışıkta araba durdu.
BALIK|H|Solungacı ve yüzgeci var, suda yaşar|Suda yaşayan, solungacıyla soluk alan pullu hayvan|Akvaryumda turuncu bir balık yüzüyor.
KUTUP|D|Dünyanın en soğuk iki ucundan biri|Buzullarla kaplı, yazın güneşin batmadığı bölge|Penguenler güney kutup bölgesinde yaşar.
METRO|T|Yer altında giden şehir treni|Büyük kentlerde tünellerde işleyen hızlı tren|Trafik yoktu, çünkü metro ile geldik.
LİMON|Y|Sarı ve çok ekşi, çorbaya sıkılır|C vitamini bol, suyu ekşi, sarı kabuklu meyve|Çaya ince bir dilim limon attım.
KEMAN|S|Çenenin altına konur, yayla çalınır|Omuza yaslanan, dört telli çalgı|Ablam üç yıldır keman çalıyor.
KARNE|O|Dönem sonunda notları gösterir|Öğrencinin ders ve davranış notlarını gösteren belge|Bu dönem karne günü çok sevindim.
ÇATAL|E|Dişleri var ama ısırmaz, yemeğe batar|Yemeği tutup ağza götürmeye yarayan sivri uçlu araç|Masada bir çatal eksik kalmış.
BEBEK|İ|Emekler, mama yer, ağlar|Yeni doğmuş ya da birkaç aylık küçük insan|Bebek ilk adımını bugün attı.
BÖREK|Y|Kat kat yufkadan, peynirli olur|İnce açılmış hamurun arasına iç konup pişirilen yiyecek|Ninem ıspanaklı börek açtı.
CÜMLE|O|Büyük harfle başlar, noktayla biter|Bir düşünceyi tam olarak anlatan sözcük dizisi|Tahtaya uzun bir cümle yazdım.
KÖPRÜ|T|İki yakayı birleştirir, altından su akar|Akarsu ya da yol üstünden geçmeyi sağlayan yapı|Derenin üstünde tahta bir köprü var.
KOYUN|H|Yünü kırkılır, mee der|Yünü, sütü ve eti için beslenen çiftlik hayvanı|Koyun sürüyle birlikte çayıra çıktı.
KİLİT|E|Kapıda durur, anahtarla açılır|Kapı ya da çekmeceyi kapalı tutan düzenek|Bisikletim için sağlam bir kilit aldım.
TEYZE|İ|Annenin kız kardeşi|Annemizin ablası ya da küçük kız kardeşi|Bizi kapıda güler yüzlü bir teyze karşıladı.
RESİM|S|Boyayla yapılır, çerçevelenip asılır|Kalem ya da boyayla yapılan görüntü|Annem için kalpli bir resim çizdim.
ÇİÇEK|D|Arılar konar, renk renk açar|Bitkinin renkli, çoğu kokulu, tohum veren bölümü|Anneme bir demet çiçek topladım.
CEVİZ|Y|Sert kabuklu, içi beyne benzer|Büyük bir ağacın sert kabuk içinde yetişen yağlı yemişi|Sincap toprağa bir ceviz gömdü.
ŞARKI|S|Sözü ve ezgisi var, söylenir|Bir ezgiyle okunan sözlü beste|Otobüste hep birlikte şarkı söyledik.
DÜNYA|D|Üstünde yaşadığımız mavi gezegen|İnsanların yaşadığı gezegen; Güneş'e yakınlıkta üçüncü|Dünya kendi çevresinde bir günde döner.
SİNEK|H|Vızıldar, yemeğin üstüne konar|İki kanatlı, küçük, uçan böcek|Camı açınca sinek dışarı uçtu.
DERGİ|O|Her ay çıkar, bol resimlidir|Belli aralıklarla çıkan, yazı ve resimli yayın|Bu ay dergi uzayı anlatıyor.
KİRAZ|Y|Saplı, çift çift; kulağa küpe olur|Yaz başında ağaçta yetişen, tek çekirdekli kırmızı meyve|Kardeşim kulağına iki kiraz taktı.
SABUN|E|Suyla köpürür, eli temizler|Kiri çıkarmaya yarayan, suyla köpüren madde|Yerde ıslak bir sabun vardı, az kalsın kayıyordum.
SARAY|T|Kral ve kraliçenin büyük evi|Padişah ve kralların yaşadığı gösterişli yapı|Gezide eski bir saray gördük.
YARIŞ|S|Bitiş çizgisini ilk geçen kazanır|En hızlıyı ya da en iyiyi belirleyen karşılaşma|Bahçede çuval içinde yarış yaptık.
HAMSİ|H|Karadeniz'in minik gümüş balığı|Sürü hâlinde gezen, en çok Karadeniz'de tutulan küçük balık|Babam akşam yemeğine hamsi kızarttı.
KIZAK|T|Karda kayarak giden tekersiz taşıt|Kar ve buz üstünde kaymak için yapılmış taşıt|Yokuştan kızak ile indik.
KÜREK|E|Kar temizler, sandalı da yürütür|Toprağı ya da karı atmaya yarayan uzun saplı araç|Yolu açmak için kürek getirdik.
ÇİLEK|Y|Kırmızı, üstü minik çekirdekli meyve|Yere yakın yetişen, baharda olgunlaşan kokulu meyve|Bahçeden bir kâse çilek topladık.
RAKAM|O|Sıfırdan dokuza on tanedir|Sayıları yazmaya yarayan işaretlerden her biri|Kapımıza en sevdiğim rakam olan yediyi yazdım.
ZEBRA|H|Ata benzer, siyah beyaz çizgili|Afrika'da sürüyle yaşayan, derisi çizgili hayvan|Zebra çizgileriyle sürüde saklanır.
ÇAKIL|D|Kumsaldaki küçük yuvarlak taş|Suyun yuvarlaklaştırdığı küçük taş parçası|Dereden cebime beyaz bir çakıl koydum.
ÇORAP|E|Ayakkabıdan önce giyilir, çifttir|Ayağı ve bacağın altını saran örgü giysi|Çekmecede tek kalmış bir çorap var.
TORUN|İ|Dedenin çocuğunun çocuğu|Bir kimsenin çocuğunun dünyaya getirdiği çocuk|Bu bahçeyi dede ile torun birlikte ekti.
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
HILL|D|Dağdan alçak, çıkınca manzara güzel|tepe|Their house is on the hill.|Evleri tepenin üstünde.
WING|H|Kuşun uçmasını sağlar|kanat|The butterfly has got a blue wing.|Kelebeğin mavi bir kanadı var.
JUMP|S|İp üstünden sıçramak|zıplamak|Rabbits can jump very high.|Tavşanlar çok yükseğe zıplayabilir.
BIKE|T|İki tekerli, pedallı|bisiklet|My new bike is green.|Yeni bisikletim yeşil.
NOSE|İ|Çiçeği onunla koklarız|burun|The clown has got a red nose.|Palyaçonun kırmızı bir burnu var.
GIFT|E|Paketli, doğum gününde verilir|hediye|This gift is for my mother.|Bu hediye annem için.
BEAN|Y|Kurusu pilavla pek sevilir|fasulye|She plants a bean in a pot.|Bir saksıya fasulye ekiyor.
PARK|T|Salıncak ve kaydırak burada|park|We fly kites in the park.|Parkta uçurtma uçururuz.
GOAT|H|Sakallı, inatçı çiftlik hayvanı|keçi|The goat climbs the rocks.|Keçi kayalara tırmanıyor.
LAKE|D|Çevresi kara ile kaplı su|göl|There is a boat on the lake.|Gölde bir tekne var.
READ|O|Kitapla yaptığımız iş|okumak|I can read in English.|İngilizce okuyabilirim.
TEAM|S|Maça birlikte çıkan oyuncular|takım|Our team has got a new shirt.|Takımımızın yeni bir forması var.
SOFA|E|Salonda yan yana oturulur|kanepe|The cat sleeps on the sofa.|Kedi kanepede uyuyor.
PEAR|Y|Altı geniş, sapı ince meyve|armut|This pear is sweet and soft.|Bu armut tatlı ve yumuşak.
WEEK|O|Yedi günden oluşur|hafta|There are seven days in a week.|Bir haftada yedi gün vardır.
WALK|İ|Adım adım gitmek|yürümek|I walk to school every day.|Her gün okula yürürüm.
CRAB|H|Yan yan yürür, kıskaçları var|yengeç|The crab walks on the sand.|Yengeç kumda yürüyor.
DOOR|E|Odaya girerken açarız|kapı|Please close the door.|Lütfen kapıyı kapat.
HEAD|İ|Şapkayı buna takarız|baş|I have got a hat on my head.|Başımda bir şapka var.
YEAR|O|On iki ay sürer|yıl|There are twelve months in a year.|Bir yılda on iki ay vardır.
SNOW|D|Kışın yağar, bembeyazdır|kar|The snow is cold and white.|Kar soğuk ve beyazdır.
ROOF|T|Evin en üstü, kiremitli|çatı|The cat is on the roof.|Kedi çatıda.
DRAW|S|Kalemle ev, ağaç, kuş yapmak|çizmek|I can draw a house.|Bir ev çizebilirim.
BOOT|E|Yağmurda, çamurda giyilir|çizme|My left boot is wet.|Sol çizmem ıslak.
KIWI|Y|Dışı kahverengi, içi yeşil meyve|kivi|A kiwi is green inside.|Kivinin içi yeşildir.
PINK|S|Kırmızıya beyaz katınca olur|pembe|I have got a pink umbrella.|Pembe bir şemsiyem var.
COOK|İ|Lokantada yemek pişirir|aşçı|The cook makes great soup.|Aşçı harika çorba yapar.
SHOP|T|Vitrini olan, eşya satılan yer|dükkân|This shop sells toys.|Bu dükkân oyuncak satıyor.
COLD|D|Kışın hava böyledir|soğuk|It is cold in winter.|Kışın hava soğuktur.
GAME|S|Saklambaç da satranç da bir tanesi|oyun|Let's play a new game.|Yeni bir oyun oynayalım.
PAGE|O|Kitapta her birinin numarası var|sayfa|Open your books at page ten.|Kitaplarınızın onuncu sayfasını açın.
BOWL|E|Çorba bunun içine konur|kâse|My bowl is full of soup.|Kâsem çorba dolu.
TREE|D|Kökü, gövdesi ve dalları var|ağaç|We sit under the big tree.|Büyük ağacın altında otururuz.
FARM|T|İnek, tavuk ve traktör burada|çiftlik|There are cows on the farm.|Çiftlikte inekler var.
FOOT|İ|Çorabın içine girer|ayak|He is standing on one foot.|Tek ayak üstünde duruyor.
BIRD|H|Gagası ve kanatları var, öter|kuş|A little bird sings in the tree.|Ağaçta küçük bir kuş ötüyor.
MILK|Y|İneklerden gelen beyaz içecek|süt|I drink milk every morning.|Her sabah süt içerim.
SHOE|E|Bağcıklıdır, dışarıda giyilir|ayakkabı|Where is my other shoe?|Öteki ayakkabım nerede?
ROCK|D|Büyük ve çok sert taş|kaya|The cat sits on a big rock.|Kedi büyük bir kayanın üstünde oturuyor.
KNEE|İ|Bacağın bükülen yeri|diz|My knee hurts a little.|Dizim biraz ağrıyor.
FROG|H|Yeşil, zıplar, vrak vrak der|kurbağa|The green frog jumps into the water.|Yeşil kurbağa suya atlıyor.
ZERO|O|Hiç yok demek olan sayı|sıfır|Ten minus ten is zero.|Ondan on çıkarsa sıfır kalır.
RACE|S|En hızlı olan kazanır|yarış|The turtle wins the race.|Yarışı kaplumbağa kazanıyor.
BOAT|T|Gemiden küçük deniz taşıtı|tekne|We go fishing by boat.|Tekneyle balığa çıkarız.
DUCK|H|Vak vak der, gölde yüzer|ördek|The duck swims with her babies.|Ördek yavrularıyla yüzüyor.
HAND|İ|Beş parmağı var|el|Hold my hand, please.|Elimi tut, lütfen.
SALT|Y|Denizin suyunda da, yemekte de var|tuz|Can you pass the salt, please?|Tuzu uzatır mısın, lütfen?
DESK|O|Ödev yaparken başına otururuz|çalışma masası|My pencils are on the desk.|Kalemlerim çalışma masasında.
SWAN|H|Uzun boyunlu, zarif, beyaz kuş|kuğu|A white swan is on the lake.|Gölde beyaz bir kuğu var.
VASE|E|Çiçekler içinde durur|vazo|The flowers are in the vase.|Çiçekler vazoda.
BALL|S|Oyunda atılır, tutulur, zıplar|top|Throw the ball to me.|Topu bana at.
CITY|T|Kalabalık, yüksek binalı yer|şehir|Istanbul is a very big city.|İstanbul çok büyük bir şehir.
RAIN|D|Şemsiye açtırır, gökten damlar|yağmur|I can hear the rain.|Yağmuru duyabiliyorum.
BABY|İ|Mama yer, emekler|bebek|The baby is laughing.|Bebek gülüyor.
LINE|O|Cetvelle düz çekilir|çizgi|Draw a straight line.|Düz bir çizgi çiz.
BELL|E|Okulda teneffüste çalar|zil|The school bell is ringing.|Okul zili çalıyor.
SEAL|H|Buzda yatar, bıyıklı, iyi yüzer|fok|The seal swims in cold water.|Fok soğuk suda yüzer.
MEAT|Y|Kasapta satılır, köftesi olur|et|Lions eat meat.|Aslanlar et yer.
SEED|D|Toprağa ekilir, bitki olur|tohum|I put the seed in the soil.|Tohumu toprağa koyuyorum.
DOLL|S|Evcilikte saçı taranır, giydirilir|oyuncak bebek|The doll has got a pink dress.|Oyuncak bebeğin pembe bir elbisesi var.
FOUR|O|Bir arabanın teker sayısı|dört|A cat has got four legs.|Kedinin dört bacağı vardır.
WAVE|D|Denizde kabarır, kıyıya vurur|dalga|A big wave is coming.|Büyük bir dalga geliyor.
TAXI|T|Sarıdır, el kaldırınca durur|taksi|Let's go to the airport by taxi.|Havaalanına taksiyle gidelim.
PLAY|S|Parkta arkadaşlarla yaptığımız şey|oynamak|We play in the garden.|Bahçede oynarız.
COAT|E|Kışın en üste giyilir|palto|Put on your coat, it is cold.|Paltonu giy, hava soğuk.
LOVE|İ|Kalp işaretinin anlamı|sevgi|This card is full of love.|Bu kart sevgi dolu.
LION|H|Yeleli, ormanların kralı|aslan|The lion has got long yellow hair.|Aslanın uzun sarı tüyleri var.
ROOM|T|Evin kapısı olan her bölümü|oda|My room is small but tidy.|Odam küçük ama derli toplu.
PLUM|Y|Moru ve yeşili olan küçük meyve|erik|I have got a purple plum.|Mor bir eriğim var.
LAMP|E|Masada durur, ışık verir|lamba|The lamp is on my desk.|Lamba masamın üstünde.
WIND|D|Görünmez ama uçurtmayı uçurur|rüzgâr|The wind is strong today.|Rüzgâr bugün kuvvetli.
SONG|S|Sözü ve ezgisi olan müzik|şarkı|This is my favourite song.|Bu en sevdiğim şarkı.
BELT|E|Tokalı, pantolonun belini tutar|kemer|He is wearing a brown belt.|Kahverengi bir kemer takıyor.
GIRL|İ|Oğlanın karşıtı|kız|The girl is riding a bike.|Kız bisiklete biniyor.
SHIP|T|Denizde giden büyük taşıt|gemi|A big ship is in the harbour.|Limanda büyük bir gemi var.
BOOK|O|Sayfalarını çevirip okuruz|kitap|I read a book before bed.|Yatmadan önce kitap okurum.
SWIM|S|Havuzda kulaç atmak|yüzmek|I can swim like a fish.|Balık gibi yüzebilirim.
BEAR|H|Kışın uyur, balı çok sever|ayı|The bear sleeps all winter.|Ayı bütün kış uyur.
CORN|Y|Patlatılır, sinemada yenir|mısır|I like sweet corn.|Tatlı mısırı severim.
SAND|D|Plajda kale yapılır|kum|We play in the sand.|Kumda oynarız.
FACE|İ|Göz, burun ve ağız burada|yüz|She has got a happy face.|Mutlu bir yüzü var.
RING|E|Parmağa takılır|yüzük|She has got a silver ring.|Onun gümüş bir yüzüğü var.
HOME|T|Okuldan sonra döndüğümüz yer|ev|I go home at three o'clock.|Saat üçte eve giderim.
AUNT|İ|Annenin ya da babanın kız kardeşi|teyze, hala|My aunt lives in Ankara.|Teyzem Ankara'da yaşıyor.
NINE|O|Sekizden bir fazla|dokuz|My sister is nine years old.|Ablam dokuz yaşında.
DEER|H|Dal dal boynuzlu orman hayvanı|geyik|I can see a deer in the forest.|Ormanda bir geyik görüyorum.
DRUM|S|Vurunca güm güm eder|davul|He plays the drum very well.|Çok iyi davul çalar.
SOUP|Y|Kaşıkla içilen sıcak yemek|çorba|The soup is very hot.|Çorba çok sıcak.
TOWN|T|Köyden büyük, kentten küçük|kasaba|My grandma lives in a small town.|Ninem küçük bir kasabada yaşıyor.
WORD|O|Harflerden oluşur, sözlükte bulunur|kelime|Can you read this word?|Bu kelimeyi okuyabilir misin?
ROSE|D|Dikenli ve güzel kokulu çiçek|gül|This rose smells nice.|Bu gül güzel kokuyor.
FORK|E|Dişleri var, makarnaya batar|çatal|I eat pasta with a fork.|Makarnayı çatalla yerim.
BLUE|S|Göğün rengi|mavi|The sky is blue today.|Bugün gök mavi.
WOLF|H|Ormanda aya doğru ulur|kurt|The wolf looks like a big dog.|Kurt büyük bir köpeğe benzer.
STAR|D|Gece gökte göz kırpar|yıldız|I can see a bright star.|Parlak bir yıldız görüyorum.
KING|İ|Taç takar, sarayda yaşar|kral|The king has got a gold crown.|Kralın altın bir tacı var.
ROAD|T|Arabalar üstünde gider|yol|Look left and right on the road.|Yolda sola ve sağa bak.
SOAP|E|Elleri köpük köpük yıkar|sabun|Wash your hands with soap.|Ellerini sabunla yıka.
FISH|H|Suda yaşar, yüzgeçleri var|balık|My fish is orange and white.|Balığım turuncu ve beyaz.
RICE|Y|Pilavın beyaz taneleri|pirinç|We eat rice with chicken.|Tavukla birlikte pilav yeriz.
MATH|O|Sayılar ve işlemler dersi|matematik|My favourite lesson is math.|En sevdiğim ders matematik.
WARM|D|Ne sıcak ne de soğuk|ılık|The water is nice and warm.|Su güzel ve ılık.
OVEN|E|Kekler içinde kabarır|fırın|The cookies are in the oven.|Kurabiyeler fırında.
SING|S|Koroda hep birlikte yaparız|şarkı söylemek|They sing in the school choir.|Okul korosunda şarkı söylerler.
HAIR|İ|Tarakla taranır|saç|My hair is short and black.|Saçım kısa ve siyah.
FIVE|O|Bir eldeki parmak sayısı|beş|I have got five fingers on my hand.|Elimde beş parmağım var.
SOCK|E|Ayağa giyilir, hep çift olur|çorap|There is a sock under the bed.|Yatağın altında bir çorap var.
MOON|D|Geceleyin gökte, bazen hilal olur|ay|The moon is round tonight.|Ay bu gece yuvarlak.
POOL|T|İçinde yüzülür ama deniz değil|havuz|The children are in the pool.|Çocuklar havuzda.
NEST|H|Kuşların dalda yaptığı ev|yuva|There are three eggs in the nest.|Yuvada üç yumurta var.
NAME|İ|Tanışınca ilk bunu söyleriz|ad|What is your name?|Adın ne?
BANK|T|Paraların saklandığı yer|banka|The bank is next to the school.|Banka okulun yanında.
GLUE|O|Kâğıtları birbirine tutturur|yapıştırıcı|We need paper and glue.|Kâğıt ve yapıştırıcı gerekiyor.
GOAL|S|Top kaleye girince olur|gol|She scored a great goal.|Harika bir gol attı.
CAKE|Y|Doğum gününde mumlar üstüne dikilir|pasta|This birthday cake is for you.|Bu doğum günü pastası senin için.
LAMB|H|Koyunun yavrusu|kuzu|The lamb runs to its mother.|Kuzu annesine koşuyor.
LEAF|D|Dalda yeşil, sonbaharda sararır|yaprak|A red leaf falls from the tree.|Ağaçtan kırmızı bir yaprak düşüyor.
TALL|İ|Basketbolcular çoğunlukla böyledir|uzun boylu|My father is very tall.|Babam çok uzun boylu.
KITE|S|Rüzgârda ipiyle yükselir|uçurtma|My kite is flying high.|Uçurtmam yüksekte uçuyor.
COIN|E|Kumbaraya şıngır diye düşer|madeni para|I found a coin on the street.|Sokakta bir madeni para buldum.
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
