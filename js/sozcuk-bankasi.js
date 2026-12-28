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
     hazirla()                  geniş listeyi (Kelimelik'in temiz sözlüğü, games/kelimelik/dict.js) indirir → Promise<bool>, hiç hata atmaz.
                                Sayfa açılınca değil, sözcük oyunu açılınca çağrılır (sıkıştırılmış ~245 KB). Aynı anda kaç kez çağrılırsa
                                çağrılsın bir kez iner; inmezse false, sonraki çağrı yeniden dener. Sayfadaki sözlük eskiyse (gosterilebilir'i yok) false
     gecerliMi(w)               çocuk bunu yazarsa sayılır mı, yalnız Türkçe: true (bankada ya da listede; EVLER gibi çekimli biçim de) |
                                false (listede yok) | null (liste inmedi, bilmiyoruz: tek kişilik oyun kabul eder)
     gosterilebilir(w)          bu Türkçe sözcük yabancı bir çocuğa gösterilebilir mi: bankadakiler, liste indiyse listedeki temiz ve YALIN
                                sözcükler (çekimli biçim geçmez)
     olmazSozu(w)               saklanamayan sözcüğün uyarı cümlesi: listede yok | I ile İ karışmış | ekli | liste inmedi
   Satır eklemek: yeni sözcük kendi harf sayısının EN SONUNA yazılır; çıkarılan sözcüğün yenisi ONUN YERİNE yazılır (sıra kayarsa
   geçmiş günlerin sözcüğü değişir). Özel ad, ekli sözcük, ayrı yazılan bileşik girmez. Denetim: tests/sozcuk-bankasi-motor.mjs
   ============================================ */
/* global module, KelimelikDict */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.SozcukBankasi = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const KONU = { H: 'Hayvan', Y: 'Yiyecek', D: 'Doğa', E: 'Eşya', O: 'Okul', İ: 'İnsan', T: 'Taşıt ve yer', S: 'Oyun ve sanat' };

    // sözcük | konu | ipucu | anlam | cümle
    const TR = `
AD|İ|Herkesin vardır, seslenirken söylenir|Bir kimseyi ya da şeyi çağırmaya yarayan söz|Yavru kediye güzel bir ad bulduk.
AĞ|E|Örümcek örer, balıkçı denize atar|İplerin düğümlenmesiyle yapılan delikli örgü|Balıkçılar denize ağ attı.
AT|H|Dörtnala koşar, kişner|Binmeye ve yük çekmeye yarayan yeleli hayvan|Çiftlikte beyaz bir at sevdim.
ET|Y|Köfte ve kebap bundan yapılır|Kasapta satılan, pişirilip yenen hayvansal besin|Kasaptan yarım kilo et aldık.
OK|E|Yön gösteren sivri işaret|Hangi yana gidileceğini bildiren, ucu sivri çizgi|Duvardaki ok çıkışı gösteriyor.
UÇ|O|Kalemin yazan sivri yeri|Bir şeyin en ileri, sivrilen noktası|Kalemime yeni bir uç taktım.
AY|D|Gece gökte parlar, bazen yarım görünür|Dünya'nın çevresinde dönen, Güneş ışığını yansıtan gök cismi|Bu gece ay yusyuvarlak.
İŞ|İ|Büyükler para kazanmak için yapar|Emek vererek yapılan çalışma|Oyuncakları toplamak kolay bir iş değil.
EV|T|İçinde ailemizle otururuz|İnsanların barındığı yapı|Kartondan küçük bir ev yaptım.
SU|D|Musluktan akar, rengi yoktur|Bütün canlıların yaşamak için ihtiyaç duyduğu saydam sıvı|Koşudan sonra bol bol su içtim.
ÜÇ|O|İki ile dördün arasındaki sayı|İkiden sonra gelen sayı|Dondurmam tam üç top.
İP|E|Düğüm atılır, üstünden atlanır|Bir şeyi bağlamaya yarayan bükülmüş uzun lif|Teneffüste ip atladık.
OY|İ|Seçimde sandığa atılır|Seçimde kullanılan, kimi istediğimizi gösteren karar|Sınıf başkanı için oy verdik.
İZ|D|Karda yürüyünce arkamızda kalır|Bir şeyin geçtiği yerde bıraktığı belirti|Karda minik bir iz gördük.
UN|Y|Ekmek hamurunun beyaz tozu|Buğdayın öğütülmesiyle elde edilen toz|Kek için iki bardak un gerekiyor.
ÖN|T|Arkanın tam karşıtı|Bir şeyin yüzümüze bakan, ileride kalan yanı|Sinemada ön sırada oturduk.
ON|O|İki elin parmak sayısı|Dokuzdan sonra gelen sayı|Saklambaçta on saniye saydım.
OT|D|Keçi ve inek çayırda bunu yer|Yerde biten, gövdesi odunsuz küçük yeşil bitki|Tavşan sabahtan beri ot yiyor.
EL|İ|Beş parmağı vardır, eşyayı onunla tutarız|Kolun ucunda, tutmaya ve dokunmaya yarayan bölüm|Soruyu bilen el kaldırdı.
İÇ|T|Dışın karşıtı|Bir şeyin sınırları arasında kalan bölüm|Ceketimin bir de iç cebi var.
ŞAL|E|Omza örtülen geniş, yumuşak örtü|Omuzlara atılan ya da boyna dolanan geniş dokuma|Ninem omzuna mor bir şal aldı.
NOT|O|Öğretmen sınav kâğıdına yazar|Sınavda ya da ödevde alınan puan|Matematik sınavından yüksek bir not aldım.
BUZ|D|Suyun donmuş hâli|Sıfır derecede katılaşan su|Bardağıma iki parça buz attım.
KUŞ|H|Kanatlı ve tüylü, yuvada yaşar|Yumurtlayan, gagalı ve iki ayaklı uçan hayvan|Dalda sarı bir kuş ötüyor.
KÖY|T|Şehirden küçük, çevresi tarla|Az evli, halkı çoğunlukla çiftçi olan yerleşim yeri|Dağın eteğinde küçük bir köy var.
SÜT|Y|İnekten sağılan beyaz içecek|Memeli hayvanların yavrularını beslediği sıvı|Yatmadan önce ılık süt içtim.
TOP|S|Yuvarlaktır, oyunda peşinden koşulur|İçi hava dolu, spor yaparken kullanılan yuvarlak araç|Bahçeye bir top daha kaçtı.
DİZ|İ|Bacağın ortasındaki bükülen yer|Bacağın üst ve alt bölümünü birleştiren eklem|Kardeşim diz çöküp karıncaları izledi.
KUM|D|Sahilde bununla kale yaparız|Kayaların ufalanmasıyla oluşan ince taneler|Ayakkabımın içine kum doldu.
CAM|E|Pencereye takılır, silinince parlar|Işığı geçiren, kolay kırılan saydam madde|Topum çarptı ama cam kırılmadı.
KOL|İ|Omuzdan ele kadar uzanır|Bedenin iki yanında, omuzla bilek arasındaki bölüm|Robotumun bir kol parçası eksik.
ARI|H|Vızıldar, kovanda bal yapar|Çiçeklerin tatlı suyunu toplayan, iğneli küçük böcek|Çiçeğin üstünde bir arı dolaşıyor.
YAĞ|Y|Ekmeğe sürülür, tavada erir|Bitkilerden ya da sütten elde edilen kaygan besin|Tavaya bir kaşık yağ koyduk.
TAŞ|D|Kayanın elde tutulan küçük parçası|Doğada bulunan sert ve katı madde|Göle yassı bir taş attım, üç kez sekti.
KAŞ|İ|Gözün üstündedir, kızınca çatılır|Alnın altındaki kısa kıllardan oluşan çizgi|Palyaço iki kaş çizdi, biri havada!
ZİL|E|Kapıya gelen buna basar|Haber vermek için ses çıkaran küçük araç|Ders bitti, zil çaldı.
BAL|Y|Arıların yaptığı tatlı yiyecek|Çiçek özünden yapılan koyu, sarı, tatlı madde|Ekmeğime bal sürdüm.
YAZ|D|En sıcak mevsim|Haziranda başlayan, okulların kapalı olduğu mevsim|Bu yaz yüzmeyi öğrendim.
KAZ|H|Ördekten iri, bahçede tıslar|Perdeli ayaklı, uzun boyunlu iri kümes kuşu|Bahçede gezen kaz bize tısladı.
MUZ|Y|Sarı, uzun, kabuğu soyulan meyve|Sıcak yerlerde salkım hâlinde yetişen, yumuşak içi yenen meyve|Beslenme çantama bir muz koydum.
DİŞ|İ|Ağızdadır, her gün fırçalanır|Yiyecekleri ısırıp çiğnemeye yarayan sert, beyaz parça|Kardeşimin ağzında yeni bir diş çıktı.
DAĞ|D|Tepeden yüksek, doruğu karlı|Çevresinden çok yüksek olan yeryüzü parçası|Karşıda karlı bir dağ görünüyor.
MUM|E|Doğum günü pastasında üflenir|Ortasındaki fitili yakılınca ışık veren çubuk|Pastama sekiz mum diktiler.
AYI|H|Kış boyu uyur, balı çok sever|Kalın postlu, iri yapılı, iyi tırmanan yabani hayvan|Hayvanat bahçesinde boz bir ayı gördüm.
SAZ|S|Türkü söylerken çalınan telli çalgı|Halk ozanlarının çaldığı uzun saplı, telli çalgı|Dedem akşamları saz çalar.
ÇAM|D|Kozalaklı, iğne yapraklı ağaç|Kışın da yeşil kalan, reçineli ağaç|Bahçedeki çam karla kaplandı.
NAR|Y|İçi kırmızı tane dolu meyve|Güzün olgunlaşan, kalın kabuklu, suyu da sıkılan meyve|Bir nar ayıkladım, taneleri saçıldı.
YOL|T|Arabalar üstünde gider|Bir yerden başka yere gitmek için kullanılan şerit|Okula giden en kısa yol bu.
SAÇ|İ|Başta uzar, taranır|Kafamızın üstünü kaplayan kıllar|Bebeğin başında bir tutam saç var.
BEŞ|O|Bir eldeki parmak sayısı|Dörtten sonra gelen sayı|Tam beş dakika erken geldik.
PİL|E|Oyuncağa takılır, bitince değişir|Küçük araçlara elektrik sağlayan parça|Kumandaya iki yeni pil taktım.
KIŞ|D|En soğuk mevsim|Aralıkta başlayan, günlerin en kısa olduğu mevsim|Bu kış iki kardan adam yaptık.
ÇAY|Y|Demlenir, ince belli bardakta içilir|Kurutulmuş yapraklarından sıcak içecek yapılan bitki|Babam sabahları iki bardak çay içer.
YÜZ|İ|Sabah yıkarız, aynada bakarız|Başın ön yanı; alın, yanak ve çene burada|Kâğıda gülen bir yüz çizdim.
ÇAN|E|Kulede sallanıp dan dan diye çalar|İçindeki tokmak vurunca ses veren metal araç|Kuledeki çan saat başı çalar.
FİL|H|Uzun hortumlu, koca kulaklı|Karada yaşayan hayvanların en büyüğü|Yavru fil annesinin kuyruğunu tuttu.
KAR|D|Kışın gökten lapa lapa iner|Havadaki suyun donup beyaz taneler hâlinde yağması|Uyandık ki her yere kar yağmış!
GÖZ|İ|Yüzde iki tanedir, görmeye yarar|Işığı ve renkleri algılayan organ|Kardan adama iki düğme göz taktık.
TUZ|Y|Beyazdır, yemeğe bir tutam atılır|Denizden ya da kayadan çıkarılan, yemeğe tat veren madde|Haşlanmış yumurtaya biraz tuz ektim.
GÖL|D|Dört yanı kara olan durgun su|Karaların ortasında toplanmış büyük su|Kışın göl bile dondu.
DİL|İ|Ağızdadır, tadı onunla alırız|Konuşmaya ve tat almaya yarayan organ|Aynaya bakıp dil çıkardım.
KOÇ|H|Koyunun kıvrık boynuzlu erkeği|Kuzuların babası olan boynuzlu hayvan|Sürünün önünde iri bir koç yürüyordu.
RAF|E|Duvarda durur, üstüne eşya dizilir|Eşya koymak için duvara ya da dolaba takılan düz tahta|Bilyelerim için küçük bir raf yaptık.
KEK|Y|Fırında kabarır, yumuşacık dilimlenir|Un, yumurta ve şekerle yapılıp pişirilen yumuşak tatlı|Ninemle havuçlu bir kek yaptık.
GÜL|D|Dikenli, mis kokulu çiçek|Bahçelerde yetişen, katmerli yapraklı süs bitkisi|Vazoda kırmızı bir gül var.
GECE|D|Güneş batınca başlar, uyuruz|Günün, gökte yıldızların göründüğü karanlık bölümü|Dün gece çok güzel bir düş gördüm.
KULE|T|İnce ve çok yüksek yapı|Çevreyi yüksekten görmeye yarayan dar ve uzun yapı|Küplerden boyum kadar bir kule yaptım.
HARF|O|Alfabede yirmi dokuz tane var|Seslerin yazıdaki karşılığı olan işaret|Adımın başındaki harf büyük yazılır.
KURT|H|Ormanda uluyan gri hayvan|Köpeğe benzeyen, sürüyle gezen yabani hayvan|Masaldaki kurt sonunda iyi biri oldu.
AYAK|İ|Çorabın içine girer, adım atar|Bacağın yere basan ucu|Islak kumda beş ayak izi saydım.
VAZO|E|Çiçekler içinde suda durur|Camdan ya da seramikten yapılan süslü çiçek kabı|Masada mavi bir vazo duruyor.
ŞİİR|S|Dizeleri kafiyeli, duygulu yazı|Duyguları ve düşleri az ama güzel sözle anlatan yazı türü|Törende bahar üstüne bir şiir okudum.
TOST|Y|İki dilim ekmek arası sıcak peynir|Arasına peynir konup iki yanı kızartılan ekmek|Teneffüste kaşarlı tost yedim.
KAPI|E|Odaya girerken açılır, kolu vardır|Bir yere girip çıkmaya yarayan açılır kapanır bölüm|Rüzgâr esince kapı küt diye kapandı.
DANS|S|Müzikle yapılan adımlar ve dönüşler|Müziğe uyarak bedeni oynatma sanatı|Yıl sonu için bir dans hazırladık.
UÇAK|T|Kanatlı taşıt, bulutların üstünde gider|Motorla havalanan, gökte yolculuk yaptıran taşıt|Pencereden küçük bir uçak gördüm.
KEDİ|H|Miyavlar, sevilince mırıldar|Bıyıklı, tırnaklarını saklayabilen, fare yakalayan evcil hayvan|Kucağımda bir kedi uyuyor.
KAYA|D|Çok büyük ve çok sert taş|Yerinden oynatılamayan iri, sert kütle|Derenin ortasında kocaman bir kaya var.
ELMA|Y|Kırmızı, sert meyve; Amasya'nınki ünlüdür|Dalda yetişen, çekirdekli, sert ve sulu meyve|Ağaçtan kıpkırmızı bir elma kopardım.
AMCA|İ|Babanın erkek kardeşi|Baba tarafımızdan akraba; yaşça büyük erkeklere de böyle seslenilir|Düğünde üç amca yan yana halay çekti.
İNEK|H|Çiftlikte süt verir, möö der|Sütünden peynir ve yoğurt yapılan büyükbaş hayvan|Ahırda benekli bir inek var.
DERS|O|Zil çalınca başlar, teneffüste biter|Öğretmenin belli sürede işlediği konu|İlk ders resim, ne güzel!
ATEŞ|D|Kampta yakılır, çevresinde ısınılır|Yanan şeylerin çıkardığı ısı ve ışık|Kampta büyükler ateş yaktı.
BOYA|S|Fırçayla sürülür, renk verir|Bir yüzeyi renklendiren madde|Parmağıma yeşil boya bulaştı.
KOVA|E|Kulplu, su taşınan derin kap|Üstü açık, sapı olan, sıvı taşımaya yarayan kap|Kumsala bir kova ile kürek götürdüm.
ÜZÜM|Y|Salkım salkım yetişen meyve|Asmada yetişen, kurutulunca da yenen taneli meyve|Bağdan bir salkım üzüm kestik.
OKUL|O|Sabah çantayla gidilen yer|Eğitim ve öğretim yapılan yer|Eylülde okul yeniden açıldı.
DEDE|İ|Annenin ya da babanın babası|Torunu olan erkek|Parkta bir dede kuşlara yem veriyor.
OTEL|T|Tatilde anahtarlı odasında kalınır|Yolcuların para verip gecelediği yer|Deniz kıyısında küçük bir otel bulduk.
MASA|E|Dört ayaklıdır, üstünde yemek yeriz|Üzerinde yazı yazılan, yemek yenen ayaklı eşya|Balkona yuvarlak bir masa koyduk.
ÇALI|D|Ağaçtan kısa, bol dallı bitki|Dalları dibinden ayrılan, bodur ve sık bitki|Yolun kenarında küçük bir çalı vardı.
FARE|H|Peyniri sever, kediden kaçar|Uzun kuyruklu, kemirgen küçük hayvan|Minik fare peyniri kapıp kaçtı.
KALP|İ|Göğsün solunda küt küt atar|Kanı bütün bedene pompalayan organ|Koşunca kalp daha hızlı çarpar.
AYVA|Y|Sarı, tüylü ve sert güz meyvesi|Reçeli ve tatlısı yapılan, çiğ yenince ağzı buran meyve|Isırdığım ayva dişlerimi kamaştırdı.
KEÇİ|H|Sakallı, inatçı, kayaya tırmanır|Kıvrak, boynuzlu, dik yamaçlara çıkabilen hayvan|Kayanın tepesine bir keçi çıkmış.
KORO|S|Hep birlikte şarkı söyleyen topluluk|Bir şefin yönetiminde topluca şarkı okuyan grup|Törende koro iki türkü söyledi.
ABLA|İ|Senden büyük kız kardeş|Kardeşler arasında yaşça büyük olan kız|Kardeşim doğunca ben de abla oldum!
PİDE|Y|Ramazanda fırından sıcak alınır|İnce ve yassı pişirilen, mayalı hamur yiyeceği|Akşam yemeğinde kıymalı pide yedik.
HECE|O|Kelimenin bir solukta okunan parçası|Ağzımızdan bir çırpıda çıkan ses ya da ses topluluğu|Bu şiirde her dize yedi hece.
AĞAÇ|D|Gövdesi, dalları ve yaprakları var|Uzun yıllar yaşayan, gövdesi odunlu büyük bitki|Bahçemizde yaşlı bir ağaç var.
SAAT|E|Akrebi ve yelkovanı vardır|Zamanı gösteren araç|Duvardaki saat tik tak ediyor.
PARK|T|Salıncak ve kaydırak burada|Çocukların oynadığı, ağaçlı açık alan|Evimizin yanına yeni bir park açıldı.
NOTA|S|Do, re, mi: müziğin yazısı|Müzikte bir sesi gösteren işaret|Defterime sekiz nota yazdım.
DEVE|H|Çölde yürür, sırtında hörgücü var|Uzun süre susuz kalabilen, çölde yük taşıyan hayvan|Masaldaki deve çölü geçti.
TURP|Y|Toprak altında büyüyen acı kök sebze|Kırmızı, beyaz ya da siyah olan, salataya giren kök|Salataya rendelenmiş turp ekledik.
ANNE|İ|Dayının ve teyzenin kız kardeşi|Çocuğu olan kadın|Yavru ördekler anne ördeği izledi.
AYNA|E|Bakınca kendini görürsün|Karşısındakinin görüntüsünü yansıtan cam|Kedim ayna karşısında şaşırdı.
SORU|O|Cevap bekleyen cümle|Bir şeyi öğrenmek için söylenen söz|Parmak kaldırıp bir soru sordum.
TREN|T|Raylar üstünde vagon vagon gider|Lokomotif ve arkasındaki bölümlerden oluşan taşıt|İstasyona uzun bir tren girdi.
LALE|D|Baharda soğandan çıkan zarif çiçek|İstanbul'da baharda parkları süsleyen soğanlı bitki|Parkta sarı bir lale açmış.
FİLM|S|Sinemada patlamış mısırla izlenir|Art arda gösterilen hareketli görüntülerden oluşan yapıt|Dün komik bir film izledik.
DANA|H|Buzağıdan büyük, inekten küçük|Süt emmeyi bırakmış genç sığır|Çayırda benekli bir dana otluyor.
HALI|E|Yere serilen dokunmuş, desenli örtü|Yünden dokunup zemine yayılan kalın yaygı|Salona mavi desenli bir halı serdik.
ERİK|Y|Yeşil ve ekşi, tuza batırılan meyve|Baharda ham, yazın olgun yenen tek çekirdekli meyve|Yeşil erik yerken yüzüm ekşidi.
DERE|D|Irmaktan küçük, şırıl şırıl akar|Yazın suyu azalan küçük akarsu|Köyümüzün içinden küçük bir dere akıyor.
BABA|İ|Amcanın ve halanın erkek kardeşi|Çocuğu olan erkek|İmparator penguenlerde yumurtayı baba ısıtır.
KUZU|H|Koyunun yavrusu|Henüz bir yaşını doldurmamış, meleyen yünlü yavru|Minik kuzu annesinin yanından ayrılmadı.
FLÜT|S|Üflenir, delikleri parmakla kapanır|İnce uzun, üflemeli çalgı|Müzik dersinde flüt çaldık.
KİVİ|Y|Dışı kahverengi tüylü, içi yeşil meyve|C vitamini bol, minik siyah çekirdekli yeşil meyve|Ortadan kesilen kivi güneşe benziyor.
ÖDEV|O|Öğretmen verir, evde yapılır|Öğrencinin sınıf dışında yapması gereken çalışma|Bugün yalnız bir ödev kaldı.
KUĞU|H|Gölde süzülen uzun boyunlu beyaz kuş|Boynu S harfine benzeyen, zarif su kuşu|Gölde bembeyaz bir kuğu süzülüyor.
ÇENE|İ|Ağzın altında, konuşurken oynar|Yüzün alt ucundaki, dişleri taşıyan kemikli bölüm|Çok gülmekten çene kaslarım yoruldu.
KUTU|E|Karton, kapaklı; içine hediye konur|İçine eşya konan, tahta ya da kartondan kap|Kapıda kocaman bir kutu bizi bekliyordu.
GEMİ|T|Denizde giden büyük taşıt|Yolcu ve yük taşıyan, çok büyük su taşıtı|Ufukta beyaz bir gemi göründü.
KIYI|D|Denizle karanın buluştuğu yer|Denizin, gölün ya da ırmağın yanındaki kara parçası|Yürüdüğümüz kıyı midye doluydu.
HAVUÇ|Y|Tavşanın sevdiği turuncu sebze|Kökü yenen, göze iyi gelen vitaminli sebze|Kardan adama burun diye havuç taktık.
ÇAMUR|D|Toprakla yağmur karışınca olur|Sulu, yumuşak ve yapışkan toprak|Çizmelerim diz boyu çamur oldu.
ROBOT|E|Metalden, komutla çalışan yardımcı|İnsanın yaptığı işleri yapabilen programlı makine|Kutulardan kocaman bir robot yaptık.
BÖCEK|H|Altı bacaklı minik canlıların genel adı|Gövdesi üç bölümlü, çoğu kanatlı küçük hayvan|Yaprağın altında yeşil bir böcek var.
TERZİ|İ|İğne iplikle elbise diker|Kumaş kesip giysi hazırlayan kimse|Terzi pantolonumun paçasını kısalttı.
TAKSİ|T|Sarı araba; el kaldırınca durur, götürür|İçindeki sayaca göre para ödenen yolcu arabası|Yağmurda boş taksi bulmak zordur.
BALON|S|Şişirilir, iğne değince patlar|İçi havayla dolan, ince lastikten oyuncak|Elimdeki balon göğe kaçtı.
REÇEL|Y|Meyve ve şekerle pişer, kavanozda durur|Şekerle kaynatılıp koyulaştırılan, kahvaltıda yenen tatlı|Ninem her yaz kavanoz kavanoz reçel yapar.
PİLOT|İ|Uçağı kullanan kişi|Hava taşıtlarını uçurmak için eğitim almış kimse|Pilot yolculara iyi uçuşlar diledi.
SINAV|O|Sorular sorulur, not alınır|Bilgiyi ölçmek için yapılan yoklama|Yarın matematikten sınav olacağız.
TARLA|D|Çiftçi burada buğday eker|Ekin ekilen geniş, düz toprak parçası|Tarla baştan başa ayçiçeği dolu.
LAMBA|E|Başucunda durur, uyumadan önce söndürülür|Elektrikle ya da gazla ışık veren araç|Gece okumak için küçük bir lamba yaktım.
BİLYE|S|Minik cam yuvarlak, parmakla atılır|Çocukların yerde yuvarlayarak oynadığı küçük cam top|Cebimden rengârenk bir bilye çıktı.
ŞEKER|Y|Küpü çaya atılır, tozu keke konur|Pancardan ya da kamıştan elde edilen tatlı madde|Dedem bayramda bize şeker dağıttı.
ÖRDEK|H|Vak vak der, gölde yüzer|Ayakları perdeli, yassı gagalı su kuşu|Ördek, yavrularıyla suya atladı.
ŞEHİR|T|Köyden çok büyük, kalabalık yer|Çok insanın yaşadığı, büyük binalı yerleşim yeri|Gece şehir ışıl ışıl görünür.
TARİH|O|Geçmişte olanları anlatan ders|Eski olayları ve insanları inceleyen bilgi dalı|Müzede tarih dersi işledik.
DAMLA|D|Musluktan şıp diye düşen su|Çok az miktardaki sıvının yuvarlak hâli|Burnuma soğuk bir damla düştü.
SERÇE|H|Cik cik öten minik, boz kuş|Şehirde de yaşayan, kahverengi tüylü küçük kuş|Pencereme minik bir serçe kondu.
BEYİN|İ|Kafatasının içinde, düşünmeyi sağlar|Bedenimizi yöneten, öğrenen ve hatırlayan organ|Uyurken beyin çalışmaya devam eder.
ÇADIR|E|Kampta içinde uyunan bez ev|Direklere gerilen bezle kurulan taşınabilir barınak|Göl kıyısına mavi bir çadır kurduk.
ROMAN|S|Hikâyeden uzun, kalın kitap|İnsanların başından geçenleri uzun uzun anlatan yazı türü|Ablam tatilde koca bir roman bitirdi.
KAVUN|Y|Karpuzun sarı, mis kokulu arkadaşı|Yerde büyüyen, çekirdekleri ortasında duran yaz meyvesi|Annem soğuk bir kavun kesti.
SALON|T|Evin misafir oturtulan geniş odası|Toplantı, gösteri ya da oturma için kullanılan geniş yer|Tören için salon balonlarla süslendi.
GÖLGE|D|Güneşte peşinden gelen karaltı|Işığın önünü kesen şeyin arkasında oluşan karanlık|Ağacın altında serin bir gölge bulduk.
DENEY|O|Fende tahmini sınamak için yapılır|Bir düşüncenin doğruluğunu görmek için yapılan çalışma|Sirke ve karbonatla deney yaptık.
KAŞIK|E|Çorba bununla içilir|Sulu yemekleri yemeye yarayan, ucu çukur araç|Yoğurdu yemek için bana bir kaşık ver.
HİNDİ|H|Glu glu eder, kuyruğunu kabartır|Tavuktan büyük, boynu tüysüz ve kırmızı kümes hayvanı|Hindi, kuyruğunu yelpaze gibi açtı.
BAHÇE|T|Evin önünde, çiçek ekilen yer|Bir yapının çevresinde ağaç ve çiçek dikilen toprak|Okulda küçük bir bahçe kurduk.
KÖFTE|Y|Kıymadan yoğrulur, ızgarada pişer|Kıyma, ekmek içi ve baharatla yapılan yuvarlak ya da yassı yemek|Babam mangalda köfte pişirdi.
TARAK|E|Dişleri var ama ısırmaz, saçta gezer|Saçı düzeltmeye yarayan ince dişli araç|Çantamda küçük bir tarak taşırım.
MÜZİK|S|Şarkı ve çalgıyla yapılan, dinlenen sanat|Seslerin uyumla sıralanmasıyla oluşan sanat|Odamda müzik dinleyerek dans ettim.
CEVAP|O|Sorunun karşılığı, yanıt da denir|Sorulan şeye verilen söz ya da yazı|Bilmeceye ilk doğru cevap benden geldi.
KARGA|H|Kapkara, gak gak diye öter|Siyah tüylü, çok zeki ve parlak şeylere meraklı kuş|Karga cevizi yola atıp arabalara kırdırdı.
TÜNEL|T|Dağın içinden geçen yol|Yer altında ya da kayaların içinde açılan geçit|Tren karanlık bir tünel boyunca ilerledi.
GELİN|İ|Düğünde beyaz duvaklı kişi|Evlenmek üzere olan ya da yeni evlenmiş kadın|Gelin arabası korna çalarak geçti.
FİDAN|D|Yeni dikilen küçük ağaç|Başka yere dikilmek için yetiştirilen körpe ağaç|Okulun bahçesine elli fidan diktik.
GİTAR|S|Altı telli, tıngır tıngır çalınır|Gövdesi oyuk, sapı uzun, telli çalgı|Kamp ateşinin başında ağabeyim gitar çaldı.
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
AYRAN|Y|Köpüklü, beyaz; kebabın yanında içilir|Yoğurdu sulandırıp tuz katarak yapılan soğuk içecek|Köftenin yanında buz gibi ayran içtik.
ÇOBAN|İ|Kaval çalıp sürüyü otlatır|Koyun ve keçileri güdüp koruyan kimse|Çoban, koyunlarını yaylaya çıkardı.
DAİRE|O|Köşesi olmayan yuvarlak şekil|Çemberin içinde kalan düz alan|Yere tebeşirle büyük bir daire çizdik.
FIRÇA|E|Diş için de boya için de olanı var|Kıllı ucuyla süpüren, temizleyen ya da boyayan araç|Resimdeki gözleri ince bir fırça ile çizdim.
TEKNE|T|Motorlu ya da yelkenli küçük gemi|Balıkçıların ya da gezginlerin kullandığı deniz taşıtı|Beyaz bir tekne koya demir attı.
ÇINAR|D|Yüzlerce yıl yaşayan geniş gölgeli ağaç|Geniş yapraklı, gövdesi kalın, çok uzun ömürlü ağaç|Meydandaki çınar üç yüz yaşında.
HAVLU|E|Banyodan çıkınca bununla kurulanırız|Suyu çeken, kurulanmaya yarayan tüylü bez|Havuza giderken yanına havlu al.
TENİS|S|Raketle top filenin üstünden atılır|Ortası ağla bölünmüş alanda küçük topla oynanan spor|Pazar günleri babamla tenis oynarız.
ÇOCUK|İ|Henüz büyümemiş insan, oyun sever|Bebeklikle gençlik arasındaki yaşta olan kişi|Parkta on çocuk birlikte oynadı.
GORİL|H|En iri maymun, göğsüne vurur|Afrika ormanlarında yaşayan, kollarıyla da yürüyen iri hayvan|Goril, yavrusunu sırtında taşıyor.
MAKAS|E|İki kollu; kâğıt ve kumaş keser|Ortadan birleşik iki ağzıyla kesen araç|Kâğıttan yıldız için makas gerekiyor.
BİBER|Y|Dolması olur, kimisi ağzı yakar|Yeşil ya da kırmızı, tatlısı ve acısı olan sebze|Annem altı tane biber doldurdu.
PAZAR|T|Tezgâhlarda sebze satılan yer, bir de gün|Satıcıların belli günlerde tezgâh açtığı yer|Mahallemizde salı günleri pazar kurulur.
TABAK|E|Yemek içine konur, sofraya dizilir|Yemek koymaya yarayan yayvan sofra eşyası|Bir tabak makarna daha istedim.
YONCA|D|Dört yapraklısı şans getirir|Yaprakları üçlü olan, çayırda biten bitki|Çayırda dört yapraklı bir yonca buldum.
ASLAN|H|Yeleli; ormanların kralı denir|Kedi ailesinden, sürü hâlinde yaşayan iri yabani hayvan|Aslan gölgede yavrularıyla uyuyor.
KUKLA|S|İple ya da elle oynatılan oyuncak|Tiyatroda parmakla ya da iplerle yönetilen bebek|Eski çoraptan komik bir kukla yaptım.
ATLAS|O|İçi harita dolu büyük kitap|Ülkeleri ve denizleri gösteren çizimlerin toplandığı kitap|Kütüphanedeki atlas kucağıma sığmadı.
KOMŞU|İ|Yandaki evde oturan kişi|Yakınımızda, bitişiğimizde yaşayan kimse|Üst kattaki komşu bize kurabiye getirdi.
YOSUN|D|Islak taşın üstündeki kaygan, yeşil örtü|Nemli yerlerde ve suda yetişen köksüz bitki|Derenin taşlarını yosun kaplamış.
PASTA|Y|Mumlar üstüne dikilir, kremalı|Katları arasında krema ya da meyve olan yumuşak tatlı|Doğum günümde çikolatalı pasta kestik.
SAYFA|O|Numarası vardır, okudukça çevrilir|Bir yaprağın yazı ya da resim bulunan yüzü|Bugün tam yirmi sayfa okudum.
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
SINIF|O|Öğrencilerin ders gördüğü oda|Birlikte ders gören öğrencilerin oluşturduğu topluluk|Bütün sınıf geziye gitti.
ZURNA|S|Davulun yanında üflenir|Ağzı geniş, tiz sesli, üflemeli halk çalgısı|Halay başlayınca zurna sesi yükseldi.
PALTO|E|Kabandan uzun, dedem kışın bunu giyer|Soğukta giysilerin üstüne giyilen uzun üstlük|Kar yağınca kalın bir palto giydim.
VAGON|T|Lokomotifin arkasına dizilir|Trende yolcu ya da yük taşıyan bölüm|Önümüzden geçen trende dokuz vagon saydım.
KUZEN|İ|Amcanın, halanın ya da dayının çocuğu|Annenin ya da babanın kardeşinin çocuğu|Yazın on kuzen köyde buluşuruz.
GÜNEŞ|D|Dünya'yı ısıtan ve aydınlatan yıldız|Gezegenlerin çevresinde döndüğü, bize en yakın yıldız|Yağmur dindi, güneş çıktı.
MARUL|Y|Salatanın uzun yeşil yaprakları|Yaprakları çiğ yenen, serinletici yeşil sebze|Buzdolabında bir tane marul kalmış.
DUDAK|İ|Ağzın çevresinde; ıslık çalarken büzülür|Dişlerin önünü örten, konuşmaya yarayan iki yumuşak kenar|Soğukta dudak çabuk çatlar.
YILAN|H|Ayaksız, sürünür, tıss der|Pullu derisini yılda birkaç kez değiştiren uzun sürüngen|Yılan güneşte ısınıp taşın altına girdi.
DURAK|T|Otobüs burada beklenir|Yolcuların indiği ve bindiği belirli yer|Bir sonraki durak bizim okulun önü.
YATAK|E|Gece üstünde uyuruz|Üzerinde dinlenilen, yumuşak döşekli eşya|Yorgun olunca yatak bana bulut gibi gelir.
GÜREŞ|S|Yağlısı Kırkpınar'da yapılır|İki sporcunun birbirinin sırtını yere getirmeye çalıştığı spor|Şenlikte iki pehlivan çayırda güreş tuttu.
ÇİMEN|D|Futbol sahasını kaplayan yeşil bitki|Bahçe ve parklarda biten kısa, ince yapraklı ot|Yağmurdan sonra çimen mis gibi koktu.
LİMAN|T|Gemilerin yanaştığı yer|Deniz taşıtlarının yük alıp boşalttığı korunaklı yer|Akşam liman gemilerle doldu.
HOROZ|H|Sabahları ü-ürü-üü diye öter|Tepesinde kırmızı ibiği olan erkek kümes hayvanı|Horoz ötünce bütün köy uyandı.
RADYO|E|Görüntüsü yok; haber ve şarkı dinletir|Uzaktan gelen ses yayınlarını dinleten araç|Dedem her sabah radyo dinler.
HAKEM|S|Düdük çalar, kart gösterir|Karşılaşmayı kurallara göre yöneten kişi|Hakem düdük çalınca maç bitti.
MISIR|Y|Taneleri sarı, patlayınca beyaz olur|Koçanında sıra sıra sarı taneler olan uzun boylu bitki|Kumsalda közde mısır yedik.
BANYO|T|Duş alınan, fayanslı oda|Yıkanmaya ayrılmış oda|Evde tek banyo var, sabahları sıraya giriyoruz.
NEHİR|D|Büyük akarsu, ırmağın öbür adı|Birçok kolun birleşmesiyle oluşan geniş akarsu|Bu nehir üç şehirden geçiyor.
TİLKİ|H|Kızıl, gür kuyruklu; masalda kurnaz|Köpeğe benzeyen, sivri burunlu, uzun tüylü yabani hayvan|Tilki karda sessizce yürüdü.
KAZAK|E|Kollu örgü; baştan geçirilip giyilir|Yün iplikten örülen, üst bedeni sıcak tutan kışlık giysi|Ninem bana çizgili bir kazak ördü.
SİLGİ|O|Yanlış yazıyı yok eder|Kurşun kalemin izini çıkaran lastik parçası|Kalem kutumda çilek kokulu silgi var.
ÇORBA|Y|Kaşıkla içilen sıcak ilk yemek|Et, sebze ya da tahılla pişirilen sulu yemek|Üşüyünce sıcak bir çorba içtim.
PERDE|E|Pencereye asılır, ışığı keser|Pencereyi ya da sahneyi kapatan kumaş|Işıklar söndü ve perde açıldı.
SAHNE|S|Oyuncular burada alkışlanır|Tiyatroda oyunun oynandığı yüksekçe yer|Işıklar yanınca sahne pırıl pırıl oldu.
DALGA|D|Denizde kabarıp kıyıya vurur|Rüzgârın suda oluşturduğu inişli çıkışlı hareket|Büyük bir dalga kumdan kalemizi yıktı.
YAZAR|İ|Roman ve öykü onun elinden çıkar|Kitap ya da öykü ortaya koyan sanatçı|Okulumuza ünlü bir yazar geldi.
KUMRU|H|Güvercine benzer ama daha küçük ve ince|Boynunda siyah halka olan, kül rengi küçük kuş|Balkona iki kumru yuva yaptı.
KÂĞIT|O|Üstüne yazılır, katlanıp uçak olur|Ağaç liflerinden yapılan, yazı yazılan ince yaprak|Bir kâğıt katlayıp gemi yaptım.
VAPUR|T|Boğaz'da yolcu taşır, düdüğü öter|İskeleler arasında insan taşıyan büyük deniz taşıtı|Üsküdar'a giden vapur düdük çaldı.
KULAK|İ|Başın iki yanında, sesi duyar|İşitmeye ve dengede durmaya yarayan organ|Tavşan maskeme iki uzun kulak yapıştırdım.
MANTI|Y|Minik hamur bohçası, yoğurtla yenir|İçine kıyma konup kapatılan küçük hamurların haşlanmışı|Bütün aile oturup mantı kapattı.
PATEN|S|Tekerlekli ayakkabı|Ayağa takılıp kaymaya yarayan tekerlekli araç|Parkta kaskımı takıp paten kaydım.
ÜÇGEN|O|Kenar sayısı kareden bir eksik olan şekil|Köşeli şekiller içinde kenarı en az olanı|Peyniri üçgen biçiminde kestim.
ÇANTA|E|Kitaplar içinde, sırtta taşınır|Eşya taşımaya yarayan, saplı ya da askılı kap|Okul için yeni bir çanta aldık.
ARMUT|Y|Altı geniş, sapı ince, sulu meyve|Dalda yetişen, yumuşak ve bol sulu güz meyvesi|Sepetten en olgun armut bana düştü.
TAVUK|H|Gıdaklar ve yumurta verir|Kümeste yaşayan, neredeyse her gün yumurtlayan kuş|Tavuk, civcivlerini kanadının altına aldı.
KEMER|E|Tokalıdır, pantolonun düşmesini önler|Bele takılan, deriden ya da kumaştan uzun şerit|Pantolonum bol geldi, bir kemer taktım.
PİLAV|Y|Pirinçten yapılır, tane tane olur|Tencerede suyunu çekene kadar pişen taneli yemek|Kuru fasulyenin yanına pilav yaptık.
DENİZ|D|Suyu tuzludur, kıyıda dalgalanır|Yeryüzünün büyük bölümünü kaplayan tuzlu su|Bugün deniz çarşaf gibi durgun.
BEŞİK|E|Bebek içinde sallanarak uyur|Bebekleri uyutmak için sallanan küçük yatak|Tahta beşik gıcır gıcır sallandı.
YUNUS|H|Denizde zıplar, ıslıkla haberleşir|Havayı solumak için su yüzüne çıkan akıllı deniz memelisi|Teknenin yanında bir yunus zıpladı.
KÖPÜK|D|Dalga kırılınca beyaz beyaz kabarır|Sıvının üstünde toplanan hava kabarcıkları|Banyoda çeneme köpük sürüp sakal yaptım.
BADEM|Y|Çağlası yeşil yenen kuruyemiş|İlkbaharda ilk çiçek açan ağaçlardan birinin yemişi|Kahvaltıda bal ve badem yedik.
MASKE|S|Yüze takılır, seni gizler|Tanınmamak ya da korunmak için yüzü örten şey|Partide aslan biçiminde maske taktım.
KAYIK|T|Kürekle giden küçük deniz taşıtı|Bir iki kişinin bindiği, motorsuz küçük tekne|Kıyıda mavi boyalı bir kayık duruyordu.
BİLEK|İ|Kol saati buraya takılır|El ile kolun birleştiği oynak yer|Topu atarken bilek hafifçe bükülür.
TOPAÇ|S|İp sarılıp atılır, fırıl fırıl döner|Sivri ucunun üstünde dönen tahta oyuncak|Tahta topaç yerde vızıldayarak döndü.
HAVUZ|T|Fayanslı, içinde yüzülen su dolu yer|Yüzmek ya da süs için yapılmış, su doldurulan çukur|Yazın havuz çocuklarla dolup taşar.
SİMİT|Y|Halka biçiminde, üstü susamlı|Pekmeze batırılıp susama bulanan, fırında pişen çörek|Okula giderken sıcak bir simit aldım.
TOHUM|D|Toprağa ekilir, filiz verir|İçinden yeni bitki çıkan tane|Saksıya bir tohum ektim, üç günde filizlendi.
KİTAP|O|Masallar ve romanlar onun sayfalarındadır|Bir araya getirilip ciltlenmiş basılı kâğıtlar|Yatmadan önce bir kitap okuruz.
BIYIK|İ|Burnun altında; kedide de var|Üst dudağın üstünde çıkan kıllar|Dedem beyaz bir bıyık bıraktı.
ELMAS|D|Yüzüklerde parlayan en sert taş|Camı bile kesebilen, saydam ve değerli taş|Müzede ceviz kadar bir elmas gördük.
NOKTA|O|Cümlenin sonuna konan benek|Bitmiş bir anlatımın sonundaki küçük işaret|Yazının sonuna nokta koymayı unuttun.
DOLAP|E|Kapaklı, içinde giysiler asılı|Eşya saklamaya yarayan, raflı ve kapaklı mobilya|Kışlıklar için odama yeni bir dolap aldık.
PANDA|H|Siyah beyaz, bambu yer|Çin'in dağlarında yaşayan, gözlerinin çevresi siyah iri ayı|Panda oturup bambu kemirdi.
VİŞNE|Y|Kiraza benzer ama ekşidir|Suyu ve reçeli yapılan, küçük, koyu kırmızı ekşi meyve|Ekşi vişne yüzümü buruşturdu.
TOPUK|İ|Ayağın yere basan arka ucu|Ayağın arka bölümü; ayakkabının altındaki yüksek parçaya da denir|Çorabımın topuk kısmı delinmiş.
ORMAN|D|Yüzlerce ağaç bir arada|Ağaçların sık yetiştiği, hayvanların yaşadığı geniş alan|Sonbaharda orman sarıya boyanır.
DAVUL|S|Tokmakla vurulur, güm güm öter|İki yanı deri kaplı, vurularak ses çıkaran çalgı|Düğünde davul sesi köyü sardı.
KOALA|H|Okaliptüs yer, ağaçta uyur|Avustralya'da yaşayan, yavrusunu kesesinde büyüten hayvan|Koala günün çoğunu uyuyarak geçirir.
ŞAPKA|E|Başa giyilir, güneşten korur|Başı güneşten ve soğuktan koruyan giyecek|Rüzgâr esince şapka başımdan uçtu.
YANAK|İ|Utanınca pembeleşir, gülünce çukurlaşır|Yüzde, gözlerin altındaki yumuşak ve dolgun bölüm|Çizdiğim yüze iki pembe yanak ekledim.
ARABA|T|Garajda durur, binince kemer takılır|Motorla giden, dört tekerlekli kara taşıtı|Kırmızı ışıkta araba durdu.
BALIK|H|Yüzgeci var, uyurken gözü açık kalır|Suda yaşayan, solungacıyla soluk alan pullu hayvan|Akvaryumda turuncu bir balık yüzüyor.
KUTUP|D|Dünya'nın en soğuk iki ucundan biri|Buzullarla kaplı, yazın güneşin batmadığı bölge|Beyaz ayılar kuzey kutup bölgesinde yaşar.
METRO|T|Yer altında giden şehir treni|Büyük kentlerde tünellerde işleyen hızlı tren|Trafiğe takılmadık, çünkü metro ile geldik.
LİMON|Y|Sarı ve çok ekşi, çorbaya sıkılır|C vitamini bol, suyu ekşi, sarı kabuklu meyve|Çaya ince bir dilim limon attım.
KEMAN|S|Çenenin altına konur, yayla çalınır|Omuza yaslanan, dört telli çalgı|Ablam üç yıldır keman çalıyor.
KARNE|O|Dönem sonunda notları gösterir|Öğrencinin ders ve davranış notlarını gösteren belge|Bu dönem karne günü çok sevindim.
ÇATAL|E|Dişleri var ama ısırmaz, yemeğe batar|Yemeği tutup ağza götürmeye yarayan sivri uçlu araç|Masada bir çatal eksik kalmış.
BEBEK|İ|Emekler, mama yer, ağlar|Yeni doğmuş ya da birkaç aylık küçük insan|Bebek ilk adımını bugün attı.
BÖREK|Y|Kat kat yufkadan, peynirli olur|İnce açılmış hamurun arasına iç konup pişirilen yiyecek|Ninem ıspanaklı börek açtı.
CÜMLE|O|Büyük harfle başlar, noktayla biter|Bir düşünceyi tam olarak anlatan sözcük dizisi|Tahtaya uzun bir cümle yazdım.
KÖPRÜ|T|İki yakayı birleştirir, altından su akar|Akarsu ya da yol üstünden geçmeyi sağlayan yapı|Derenin üstünde tahta bir köprü var.
KOYUN|H|Yünü kırkılır, mee der|Yünü ve sütü için beslenen, sürüyle otlayan hayvan|Koyun sürüyle birlikte çayıra çıktı.
KİLİT|E|Kapıda durur, anahtarla açılır|Kapı ya da çekmeceyi kapalı tutan düzenek|Bisikletim için sağlam bir kilit aldım.
TEYZE|İ|Annenin kız kardeşi|Anne tarafımızdan akraba; yaşça büyük kadınlara da böyle seslenilir|Alt katta oturan teyze bana el salladı.
RESİM|S|Boya kalemiyle defterimize yaparız|Kâğıda, beze ya da duvara çizgi ve renkle yapılan görüntü|Annem için kalpli bir resim çizdim.
ÇİÇEK|D|Arılar konar, renk renk açar|Bitkinin renkli, çoğu kokulu, tohum veren bölümü|Anneme bir demet çiçek topladım.
CEVİZ|Y|Sert kabuklu, içi beyne benzer|Büyük bir ağacın sert kabuk içinde yetişen yağlı yemişi|Sincap toprağa bir ceviz gömdü.
ŞARKI|S|Radyoda çalar, nakaratı dilimize takılır|Bir ezgiyle okunan sözlü beste|Otobüste hep birlikte şarkı söyledik.
DÜNYA|D|Üstünde yaşadığımız mavi gezegen|İnsanların yaşadığı gezegen; Güneş'e yakınlıkta üçüncü|Dünya kendi çevresinde bir günde döner.
SİNEK|H|Vızıldar, yemeğin üstüne konar|İki kanatlı, küçük, uçan böcek|Camı açınca sinek dışarı uçtu.
DERGİ|O|Her ay çıkar, bol resimlidir|Belli aralıklarla çıkan, yazılı ve resimli yayın|Bu ay dergi uzayı anlatıyor.
KİRAZ|Y|Saplı, çift çift; kulağa küpe olur|Yaz başında ağaçta yetişen, tek çekirdekli kırmızı meyve|Kardeşim kulağına iki kiraz taktı.
SABUN|E|Suyla köpürür, eli temizler|Kiri çıkarmaya yarayan, suyla köpüren madde|Yerde ıslak bir sabun vardı, az kalsın kayıyordum.
SARAY|T|Kral ve kraliçenin büyük evi|Padişah ve kralların yaşadığı gösterişli yapı|Gezide eski bir saray gördük.
YARIŞ|S|Bitiş çizgisini ilk geçen kazanır|En hızlıyı ya da en iyiyi belirleyen karşılaşma|Bahçede çuval içinde yarış yaptık.
HAMSİ|H|Gümüş renkli, minicik; pilavı bile yapılır|Sürü hâlinde gezen, en çok Karadeniz'de tutulan küçük balık|Babam akşam yemeğine hamsi kızarttı.
KIZAK|T|Üstüne oturulur, karlı yokuştan inilir|Kar ve buz üstünde kaymak için yapılmış taşıt|Dedem bize tahtadan bir kızak yaptı.
KÜREK|E|Kar temizler, sandalı da yürütür|Toprağı ya da karı atmaya yarayan uzun saplı araç|Yolu açmak için kürek getirdik.
ÇİLEK|Y|Kırmızı, üstü minik çekirdekli meyve|Yere yakın yetişen, baharda olgunlaşan kokulu meyve|Bahçeden bir kâse çilek topladık.
RAKAM|O|Sıfırdan dokuza on tanedir|Sayıları yazmaya yarayan işaretlerden her biri|Kapımıza en sevdiğim rakam olan yediyi yazdım.
ZEBRA|H|Ata benzer, siyah beyaz çizgili|Afrika'da sürüyle yaşayan, tüyleri çizgili hayvan|Belgeselde koşan bir zebra gördük.
ÇAKIL|D|Kumsaldaki küçük yuvarlak taş|Suyun yıllarca aşındırıp pürüzsüz hâle getirdiği taş parçası|Dereden cebime beyaz bir çakıl koydum.
ÇORAP|E|Ayakkabıdan önce giyilir, çifttir|Ayağı ve bacağın altını saran örgü giysi|Çekmecede tek kalmış bir çorap var.
TORUN|İ|Sen dedenin ve ninenin nesi olursun?|Bir kimsenin çocuğunun dünyaya getirdiği çocuk|Bu bahçeyi dede ile torun birlikte ekti.
DİRSEK|İ|Kolun ortasından büküldüğü yer|Üst kolla ön kolu birleştiren eklem|Masaya dirsek dayamadan otur.
MAYMUN|H|Daldan dala atlar, muz sever|El ve ayaklarıyla tutunabilen, çok akıllı hayvan|Küçük maymun bize el salladı.
KASABA|T|Köyden büyük, şehirden küçük|Birkaç bin insanın yaşadığı küçük yerleşim yeri|Bu kasaba kirazıyla ünlü.
YILDIZ|D|Gece gökte göz kırpar|Uzayda ısı ve ışık saçan gök cismi|Kayan bir yıldız gördük, dilek tuttum.
PİYANO|S|Siyah beyaz tuşlu büyük çalgı|Tuşlarına basınca içindeki tellere vurulan çalgı|Okulun salonunda eski bir piyano var.
KARPUZ|Y|Dışı yeşil, içi kırmızı yaz meyvesi|Yerde yetişen, çok sulu, çekirdekli iri meyve|Yazın soğuk karpuz gibisi yok.
CETVEL|O|Düz çizgi çizer, santimi gösterir|Uzunluk ölçmeye yarayan, kenarı düz araç|Masamı otuz santimlik cetvel ile ölçtüm.
GÖZLÜK|E|İki camlı, burna oturur, kulağa takılır|İyi göremeyenlerin taktığı çerçeveli camlar|Kitap okurken mavi bir gözlük takarım.
BALİNA|H|Dünyanın en büyük hayvanı|Denizde yaşayan, başının üstündeki delikten soluk alan dev memeli|Kocaman balina suyun üstüne çıktı.
ZEYTİN|Y|Kahvaltıda yenir; siyahı, yeşili olur|Yağı da çıkarılan, Ege'de çok yetişen küçük meyve|Kahvaltıda beş zeytin yedim.
BARDAK|E|Su içmek için elimize alırız|Bir şey içmeye yarayan cam ya da plastik kap|Bir bardak soğuk süt istedim.
TOPRAK|D|Bitkilerin köklendiği kahverengi yer|Yeryüzünün, içinde bitki yetişen üst bölümü|Yağmurdan sonra toprak mis gibi kokar.
DOKTOR|İ|Beyaz önlük giyer, sırtımızı dinler|Hastalıkları bulup tedavi eden kimse|Güler yüzlü doktor bana çıkartma verdi.
SİNEMA|S|Karanlıkta dev perdede film izlenir|Büyük perdeye görüntü yansıtılan salon|Cumartesi günü sinema için bilet aldık.
KAMYON|T|Ev taşınırken koltuklar buna yüklenir|Eşya ve yük götüren büyük kara taşıtı|Koca kamyon kum taşıyor.
SÖZLÜK|O|Kelimelerin anlamı burada yazar|Kelimeleri alfabe sırasıyla açıklayan kitap|Bilmediğim kelime için sözlük açtım.
KOLTUK|E|Salonun tek kişilik, yumuşak oturma yeri|Arkalığı ve yanları dolgulu, içine gömülüp dinlenilen eşya|Dedemin oturduğu koltuk pencerenin yanında.
ZÜRAFA|H|Boynu en uzun hayvan|Afrika'da yaşayan, uzun bacaklı, benekli hayvan|Benekli zürafa en üstteki yaprağı yedi.
KAKTÜS|D|Çölde yetişen dikenli bitki|Gövdesinde su biriktiren, susuzluğa dayanıklı bitki|Penceremdeki kaktüs pembe çiçek açtı.
FINDIK|Y|Giresun'un kabuklu ünlü yemişi|Karadeniz kıyısında yetişen, çikolataya konan yemiş|Kurabiyenin üstüne bir fındık koyduk.
BALKON|T|Evin açık havaya çıkan korkuluklu yeri|Yapının dışına taşan, çevresi parmaklıklı bölüm|Yazın balkon bizim yemek odamız olur.
KARDEŞ|İ|Aynı anne babanın öteki çocuğu|Anne ve babası bir olan çocuklardan her biri|İki kardeş bir çikolatayı bölüştü.
LEYLEK|H|Bacada yuva yapar, uzun gagalı|Baharda gelip güzün göçen, uzun bacaklı beyaz kuş|Bacaya bir leylek yuva yaptı.
HİKÂYE|O|Kısa anlatı; başı, ortası, sonu var|Yaşanmış ya da uydurulmuş bir olayı anlatan yazı|Öğretmenimiz bize komik bir hikâye okudu.
HEYKEL|S|Taştan yontulur, meydanlara dikilir|Taş, tunç ya da kilden yapılan üç boyutlu sanat yapıtı|Kilden küçük bir heykel yaptım.
YAĞMUR|D|Şemsiye açtıran damlalar|Buluttan yere düşen su damlaları|Birden yağmur başladı, koşa koşa eve girdik.
YOĞURT|Y|Sütten mayalanır, kâsede yenir|Sütün mayalanmasıyla oluşan koyu besin|Mantının üstüne yoğurt döktük.
TERLİK|E|Evde ayakkabı yerine giyilir, arkası açık|Kolayca giyilip çıkarılan, topuğu örtmeyen hafif ayakkabı|Kapının önünde iki çift terlik var.
SEKSEK|S|Yere çizilir, tek ayakla zıplanır|Çizilmiş karelere taş atılarak oynanan çocuk oyunu|Kaldırıma tebeşirle seksek çizdik.
MUTFAK|T|Yemeklerin piştiği oda|Ocağın, lavabonun ve tencerelerin bulunduğu bölüm|Bütün mutfak kek koktu.
PARMAK|İ|Yüzük buna takılır|Elin ya da ayağın ucundaki uzantılardan her biri|Bir şey sormak için parmak kaldırdım.
SALATA|Y|Marul ve domates doğranarak yapılır|Çiğ sebzelere yağ ve limon katılarak yapılan yiyecek|Akşam yemeğine renkli bir salata yaptım.
DEFTER|O|Çizgili ya da kareli yapraklarına yazılır|Yazı yazmak için birbirine tutturulmuş boş sayfalar|Matematik için kareli defter aldık.
SİNCAP|H|Gür kuyruklu, fındık saklar|Ağaçta yaşayan, kuyruğu kabarık kemirgen|Parkta bir sincap elimden ceviz aldı.
RÜZGÂR|D|Uçurtmayı havalandırır, görünmez|Havanın yer değiştirmesiyle oluşan esinti|Sert rüzgâr şemsiyemi ters çevirdi.
GÖMLEK|E|Yakalı, önü düğmeli giysi|Üst bedene giyilen, ince kumaştan giysi|Bayramda beyaz bir gömlek giydim.
BAYKUŞ|H|Gece uyumaz, kocaman yuvarlak gözlü|Karanlıkta iyi gören, sessiz uçan gece hayvanı|Yaşlı ağaçta bir baykuş yaşıyor.
KAPTAN|İ|Geminin dümenindeki kişi|Gemiyi yöneten ya da takıma başkanlık eden kimse|Yaşlı kaptan bize dümeni gösterdi.
YASTIK|E|Uyurken başın altına konur|İçi pamuk ya da yün dolu, başı destekleyen eşya|Kanepeye kedi biçiminde bir yastık koyduk.
OTOBÜS|T|Durağa gelen, çok koltuklu taşıt|Şehirde çok sayıda yolcu taşıyan uzun kara taşıtı|Gezi için sarı bir otobüs geldi.
HARİTA|O|Ülkeleri ve yolları kuş bakışı gösterir|Yeryüzünün küçültülerek kâğıda çizilmiş hâli|Hazineyi bulmak için eski bir harita açtık.
FUTBOL|S|On bir kişiyle oynanır, gol atılır|İki takımın ayakla oynadığı top oyunu|Okuldan sonra futbol oynadık.
PEYNİR|Y|Kahvaltının beyaz, tuzlu dilimi|Mayalanan sütün suyu süzülerek yapılan besin|Sandviçime bir dilim peynir koydum.
YAPRAK|D|Dalda yeşil, sonbaharda sararır|Bitkilerin ışıktan besin yapan ince, yeşil bölümü|Defterimin arasında kuru bir yaprak var.
TAVŞAN|H|Uzun kulaklı, zıplar, havuç kemirir|Arka bacakları güçlü, uzun kulaklı, hızlı hayvan|Şapkadan beyaz bir tavşan çıktı.
MENEKŞE|D|Kadife yapraklı, mor açan saksı çiçeği|Beş yapraklı, güzel kokulu küçük süs çiçeği|Ninemin penceresinde mor bir menekşe var.
KURBAĞA|H|Göl kıyısında vrak vrak der|Hem suda hem karada yaşayan, zıplayan küçük hayvan|Nilüfer yaprağında bir kurbağa oturuyor.
ISPANAK|Y|Koyu yeşil yapraklı, demir dolu sebze|Kışın yenen, vitamin deposu yapraklı sebze|Ninem yoğurtlu ıspanak yaptı.
TRAMVAY|T|Cadde ortasında, rayda gider|Şehir içinde elektrikle ve demir yolunda giden taşıt|Kırmızı tramvay çan çalarak geçti.
MİSAFİR|İ|Evimize gelir, ona çay ikram ederiz|Bir yere kısa süre için gelen konuk|Bu akşam bize misafir gelecek.
ÖĞRENCİ|O|Sırada oturur, ders dinler|Bilgi edinmek için okula giden kimse|Sınıfa yeni bir öğrenci geldi.
ELDİVEN|E|Kışın parmakları sıcak tutar|Soğuktan ya da kirden korunmak için parmaklara geçirilen giysi|Kartopu oynamadan önce eldiven giydim.
TİYATRO|S|Sahnede canlı oynanan oyun|Oyuncuların seyirci önünde bir öyküyü canlandırması|Okulda küçük bir tiyatro kurduk.
BAKLAVA|Y|Fıstıklı, şerbetli, ince yufkalı tatlı|Bayramlarda yapılan, cevizli ya da fıstıklı hamur tatlısı|Bayramda ninem tepsi tepsi baklava açtı.
AHTAPOT|H|Denizin sekiz kollu hayvanı|Kollarında vantuzları olan, mürekkep püskürten deniz canlısı|Sekiz kollu ahtapot kayanın altına saklandı.
ANAHTAR|E|Kilidi açar, cepte taşınır|Kilitleri açıp kapamaya yarayan metal araç|Paspasın altında bir anahtar bulduk.
GEZEGEN|D|Mars ve Jüpiter bunlardan ikisi|Bir yıldızın çevresinde dönen büyük gök cismi|Halkalı gezegen hangisi, bilir misin?
UÇURTMA|S|Kuyruklu, ipiyle rüzgârda yükselir|Çıta ve kâğıttan yapılan, ipe bağlı rüzgâr oyuncağı|Tepeden kırmızı bir uçurtma saldık.
HASTANE|T|Doktorların çalıştığı bina|İnsanların iyileşmek için gittiği sağlık kurumu|Yeni hastane evimize çok yakın.
KARINCA|H|Yazın yiyecek taşıyan minik çalışkan|Yer altında kalabalık yuvalar kuran çok küçük böcek|Karınca kendinden büyük bir kırıntı taşıyor.
MAKARNA|Y|Haşlanır; burgu ya da çubuk olur|Buğday unundan yapılan, kurutulmuş hamur yiyeceği|Bugün öğle yemeğinde makarna var.
TENCERE|E|İki kulplu, kapaklı pişirme kabı|Yemek pişirmeye yarayan derin metal kap|Ocakta kocaman bir tencere çorba kaynıyor.
ARKADAŞ|İ|Birlikte oynadığın, sırrını bilen kişi|Birbirini seven, birlikte vakit geçiren kişilerden her biri|Yeni okulumda hemen bir arkadaş buldum.
OKYANUS|D|Denizden de büyük su|Kıtaları birbirinden ayıran çok geniş su kütlesi|Gemi kocaman bir okyanus aştı.
ŞEFTALİ|Y|Kabuğu tüylü, sulu yaz meyvesi|Pembe yanaklı, çekirdeği iri ve pürüzlü meyve|Bursa'dan bir kasa şeftali geldi.
TEBEŞİR|O|Kara tahtaya yazan beyaz çubuk|Silinince toz bırakan, kireçli ve yumuşak yazı aracı|Öğretmen kutudan mavi bir tebeşir aldı.
SATRANÇ|S|Şah, vezir ve at ile oynanır|Altmış dört karede, on altışar taşla oynanan zekâ oyunu|Dedemle satranç oynadım, berabere kaldık.
PAPAĞAN|H|Renkli kuş, duyduğunu tekrarlar|Eğri gagalı, sesleri taklit edebilen tüylü hayvan|Yeşil papağan bana günaydın dedi.
TELEFON|E|Çalınca "Alo" deriz|Uzaktaki kişilerle konuşmayı sağlayan araç|Ninem aradı, telefon uzun uzun çaldı.
FIRTINA|D|Gök gürler, rüzgâr sertleşir, camlar titrer|Yağmur ya da karla gelen çok güçlü rüzgâr|Gece çıkan fırtına sabaha dindi.
LOKANTA|T|Menüden seçip yemek yenen yer|Pişmiş yemek satılan ve yenen iş yeri|Köşedeki lokanta mercimek çorbasıyla ünlü.
DOMATES|Y|Kırmızı; salçası yapılır|Çiğ de pişmiş de yenen, sulu yaz sebzesi|Tarladan kopardığımız domates çok lezzetliydi.
KELEBEK|H|Kozadan renkli kanatlarla çıkar|Dört kanadı pul pul renkli, çiçekten çiçeğe konan böcek|Elime sarı bir kelebek kondu.
HEMŞİRE|İ|Hastanede doktora yardım eder|Hastalara bakan, ilaçlarını veren sağlık görevlisi|Tatlı dilli hemşire elimi tuttu.
BULMACA|S|Kutulara harf yazarak çözülür|Soruların yanıtı boş karelere yazılan zekâ oyunu|Dergideki bulmaca çok zordu ama çözdüm.
SÜPÜRGE|E|Saplı; yerdeki tozu toplar|Yerleri temizlemeye yarayan araç|Dökülen kırıntılar için süpürge getirdim.
PATATES|Y|Toprakta büyür, kızartması çok sevilir|Yumruları yenen, nişastalı bitki|Közde patates pişirdik.
PAPATYA|D|Ortası sarı, yaprakları beyaz çiçek|Kırlarda baharda açan, çayı da yapılan çiçek|Kırdan topladığım papatya bardakta duruyor.
ŞEMSİYE|E|Yağmurda açılır, ıslanmayı önler|Yağmurdan ya da güneşten koruyan, açılıp kapanan eşya|Ninem bana puantiyeli bir şemsiye aldı.
PENGUEN|H|Buzda paytak yürür, uçamayan kuş|Güney yarım kürede yaşayan, çok iyi yüzen deniz kuşu|Tombul penguen buzda kaydı.
FOTOĞRAF|S|"Gülümse" denir, sonra çekilir|Makineyle elde edilen durağan görüntü|Bütün sınıf bir fotoğraf çektirdik.
ASTRONOT|İ|Uzaya giden, özel giysili kişi|Uzay aracında görev yapan yolcu|Büyüyünce astronot olmak istiyorum.
ÇİKOLATA|Y|Kakaodan yapılır, ağızda erir|Süt, şeker ve kakaodan yapılan tatlı yiyecek|Son parça çikolata kardeşimin oldu.
ANAOKULU|O|Birinci sınıftan önce gidilir|Üç-altı yaş arası çocukların oynayarak öğrendiği yer|Kardeşimin gittiği anaokulu bahçeli.
DENİZATI|H|Suda dik yüzer, kuyruğu kıvrıktır|Başı satrançtaki bir taşa benzeyen küçük balık|Akvaryumda minik bir denizatı vardı.
YANARDAĞ|D|Tepesinden lav çıkar|Yerin altındaki erimiş kayaları püskürten yükselti|Karton ve sirkeyle bir yanardağ yaptık.
MERDİVEN|E|Basamak basamak çıkılır|Yukarı çıkıp aşağı inmeye yarayan basamaklar|Asansör yerine merdiven kullandık.
İSTASYON|T|Trenler burada durur|Yolcuların trene binip indiği yer|Eski istasyon şimdi müze oldu.
KURABİYE|Y|Fırından çıkan, çayın yanındaki lokma|Un, yağ ve şekerle yapılan küçük, kuru tatlı|Yıldız biçiminde kurabiye yaptık.
SALINCAK|S|Zincirle asılı, ileri geri gider|Parkta ya da bahçede iki ipe bağlanan, üstüne oturulan oyun aracı|Ağacın dalına bir salıncak kurduk.
SANDALYE|E|Arkalıklı, masanın yanında durur|Bir kişinin oturduğu, sırt dayanan hafif eşya|Misafir için bir sandalye daha getirdim.
LAHMACUN|Y|İnce hamur, üstü kıymalı; dürülür|Harç sürülüp fırında pişirilen ince hamur yemeği|Bol limonlu lahmacun yedik.
LABİRENT|S|Yolları karışık, çıkışı zor bulunur|Çıkmaz geçitlerle dolu, insanı şaşırtan yer|Mısır tarlasında kocaman bir labirent vardı.
FLAMİNGO|H|Tek ayak üstünde duran pembe kuş|Uzun bacaklı, eğri gagalı su kuşu|Tuz Gölü'nde binlerce flamingo gördük.
ÖĞRETMEN|İ|Sınıfta dersi anlatan kişi|Bir bilgiyi ya da beceriyi başkasına kazandıran kimse|Yeni öğretmen bize bir oyun anlattı.
SONBAHAR|D|Okullar açılır, yapraklar dökülür|Yaz ile kış arasındaki mevsim; öteki adı güz|En sevdiğim mevsim sonbahar, her yer turuncu.
PATLICAN|Y|Mor; karnıyarığı yapılır|Yazın yetişen, parlak kabuklu uzun sebze|Mangalda patlıcan közledik.
BİSİKLET|T|İki tekerli, pedal çevrilir|Ayak gücüyle giden, motorsuz ve hafif taşıt|Kaskımı takıp bisiklet sürdüm.
KAYDIRAK|S|Parkta basamakla çıkılır, hızla inilir|Üstünden aşağı süzülerek inilen eğik oyun aracı|Parktaki yeni kaydırak çok uzun.
PORTAKAL|Y|Dilimli, suyu sıkılan kış meyvesi|C vitamini bol, turuncu, kalın kabuklu meyve|Kahvaltı için üç portakal sıktık.
KÖSTEBEK|H|Toprak altında tünel kazar|Gözleri az gören, yer altında yaşayan küçük hayvan|Bahçeyi gece bir köstebek kazmış.
KİTAPLIK|E|Romanlar raflarında dizilidir|Okunacak eserlerin sıralandığı raflı mobilya|Sınıfımıza küçük bir kitaplık kurduk.
MERCİMEK|Y|Kırmızısından sarı bir çorba olur|Yeşili, sarısı ve kırmızısı olan küçük taneli baklagil|Annem çorba için mercimek ayıkladı.
VOLEYBOL|S|Top elle filenin üstünden atılır|Altışar kişilik iki takımın ağ üstünden oynadığı oyun|Bugün beden dersinde voleybol oynadık.
DONDURMA|Y|Külahta, yalanarak yenir|Süt ya da meyveyle yapılıp soğutularak katılaştırılan tatlı|Sıcakta dondurma çabucak eridi.
MATEMATİK|O|Toplama, çıkarma, çarpma dersi|Sayıları, şekilleri ve ölçüleri inceleyen bilim|En eğlenceli ders bence matematik!
HAMBURGER|Y|Yuvarlak ekmek arasında köfte|Arasına ızgara et, marul ve domates konan yuvarlak sandviç|Evde kendi elimizle hamburger yaptık.
KARİKATÜR|S|Güldüren abartılı çizim|Bir olayı ya da kişiyi gülünç gösteren resim|Dergideki karikatür beni çok güldürdü.
BUZDOLABI|E|Mutfakta durur, yiyecekleri soğuk tutar|Besinlerin bozulmasını önleyen elektrikli eşya|Yeni buzdolabı kapıdan zor geçti.
VETERİNER|İ|Hayvanların doktoru|Kedi, köpek, kuş gibi canlıları iyileştiren hekim|Köpeğimize veteriner baktı, artık çok iyi.
KIRLANGIÇ|H|Baharda gelen, çatal kuyruklu kuş|Çamurdan yuva yapan, çok hızlı uçan göçmen hayvan|Saçağın altına bir kırlangıç yuva yaptı.
DENİZALTI|T|Suyun derininde giden taşıt|Suyun dibine inip yol alabilen kapalı gemi|Sarı bir denizaltı balıkların arasından geçti.
GÖKKUŞAĞI|D|Yağmurdan sonra çıkan yedi renkli yay|Güneş ışığının su damlalarında kırılmasıyla oluşan renkler|Tarlanın üstünde bir gökkuşağı belirdi.
KÜTÜPHANE|O|Sessizce okunan, kitap ödünç veren yer|Okurların yararlanması için eserlerin toplandığı yer|Mahallemizdeki kütüphane cumartesi de açık.
BASKETBOL|S|Top potaya atılır|Beşer kişiyle, topu çembere sokarak oynanan spor|Boyum uzadı, artık basketbol oynuyorum.
HAVAALANI|T|Uçaklar buraya iner|Yolcuların kanatlı taşıtlara bindiği, pisti olan yer|Yeni havaalanı şehrin dışında.
BATTANİYE|E|Üşüyünce sarınılan yumuşak örtü|Yünden ya da pamuktan, kalın yatak örtüsü|Kanepede uyuyunca annem üstüme battaniye örttü.
BÖĞÜRTLEN|Y|Dikenli çalıda yetişen mor meyve|Yol kenarlarında kendiliğinden yetişen, koyu renkli yemiş|Yolda böğürtlen toplayıp dilimizi boyadık.
İTFAİYECİ|İ|Kırmızı araçla gelir, yangını söndürür|Yangına ve kazalara koşup insanları kurtaran görevli|Cesur itfaiyeci yavru kediyi ağaçtan indirdi.
SALYANGOZ|H|Evini sırtında taşır, çok yavaştır|Sırtı sarmal kabuklu, yumuşak gövdeli küçük hayvan|Yağmurdan sonra bir salyangoz bulduk.
ÇAYDANLIK|E|İki katlı; üstünde demlik durur|Su kaynatmaya yarayan, kulplu ve uzun ağızlı kap|Ocakta çaydanlık fokur fokur kaynıyor.
JİMNASTİK|S|Takla atılan, köprü kurulan spor|Bedeni güçlendiren ve esneten hareketler|Her sabah on dakika jimnastik yaparım.
LOKOMOTİF|T|Trenin en öndeki çeken parçası|Vagonları peşinden götüren motorlu araç|Kara lokomotif buharlar saçarak geldi.
MANDALİNA|Y|Portakaldan küçük, elle kolay soyulur|Kabuğu ince, dilimleri kolay ayrılan turuncu meyve|Çantama iki mandalina koydum.
MİKROSKOP|O|Gözle görülmeyeni büyütür|Çok küçük şeyleri mercekle inceleme aracı|Soğan zarına mikroskop altında baktık.
KAHVERENGİ|S|Kırmızı, sarı ve mavi karışınca olur|Toprakta, fındıkta ve ağaç gövdesinde görülen koyu ton|Oyuncak ayımın tüyleri kahverengi ve yumuşacık.
MOTOSİKLET|T|İki tekerli, kask takılarak binilir|Benzinle ya da elektrikle giden, iki tekerlekli taşıt|Kırmızı motosiklet kapının önünde duruyor.
DİKDÖRTGEN|O|Kapı ve defter bu şekildedir|Karşılıklı kenarları eşit, köşeleri kare gibi olan şekil|Defterimin kapağı dikdörtgen biçiminde.
SİVRİSİNEK|H|Yaz gecesi vızıldar, ısırır, kaşındırır|İnce uzun hortumlu, küçük uçan böcek|Bütün gece bir sivrisinek vızıldadı.
TERMOMETRE|E|Ateşimiz çıkınca koltuk altına konur|Havanın ya da bedenin ne kadar sıcak olduğunu gösteren araç|Bu sabah termometre sıfırı gösterdi.
ELEKTRİKÇİ|İ|Kabloyu ve prizi onarır|Lamba, priz ve kabloları takan usta|Lambamız yanmayınca elektrikçi çağırdık.
KARNABAHAR|Y|Beyaz çiçeğe benzeyen kış sebzesi|Lahanaya benzeyen, yenen bölümü beyaz ve kıvırcık sebze|Annem fırında karnabahar pişirdi.
BİLGİSAYAR|E|Ekranı, klavyesi ve faresi var|Yazı, resim ve oyun için kullanılan elektronik araç|Ödevimi hazırlarken bilgisayar kullandım.
DONDURMACI|İ|Külaha top top koyan satıcı|Yazın serinleten tatlıyı yapan ya da satan kimse|Köşedeki dondurmacı külahı ters çevirdi.
KOLEKSİYON|S|Pul ya da taş biriktirince olur|Merakla toplanıp saklanan benzer şeylerin tümü|Deniz kabuklarından bir koleksiyon yaptım.
KALEMTIRAŞ|O|Körelen ucu döndürerek sivriltir|İçindeki keskin parçayla uç açan okul aracı|Ucu kırıldı, bana bir kalemtıraş verir misin?
HELİKOPTER|T|Tepesindeki pervaneyle havalanır|Olduğu yerde havalanıp inebilen hava taşıtı|Bir helikopter tarlaya indi.
VOLEYBOLCU|İ|Smaç ve manşetle oynayan sporcu|Altı kişilik takımda topu elle filenin üstünden geçiren oyuncu|Uzun boylu voleybolcu topu yere çaktı.
ZEYTİNYAĞI|Y|Salataya dökülen altın sarısı sıvı|Ege'de yetişen bir meyvenin sıkılmasıyla elde edilen besin|Salataya limon ve zeytinyağı ekledim.
ÜNİVERSİTE|O|Liseden sonra gidilir|Bir meslek için en ileri eğitimin verildiği okul|Ablam bu yıl üniversite için şehir değiştirdi.
KAPLUMBAĞA|H|Kabuklu, yavaş; masalda tavşanı geçer|Sert kabuğunun içine çekilebilen, uzun ömürlü sürüngen|Yolu geçen kaplumbağa için durduk.
TELEVİZYON|E|Kumandayla kanalı değişir|Uzaktan yayımlanan görüntü ve sesi evimize getiren araç|Akşam televizyon yerine kitap seçtik.
ÇARKIFELEK|S|Çevrilir, hangi dilimde duracak?|Dilimlere ayrılmış, döndürülerek oynanan yuvarlak tahta|Şenlikte çarkıfelek çevirip balon kazandım.
FOTOĞRAFÇI|İ|"Gülümseyin" der, düğmeye basar|Makinesiyle insanların ve yerlerin resmini çeken kimse|Düğünde fotoğrafçı herkesi güldürdü.
KARTPOSTAL|E|Tatilden pulla yollanır, önü resimli|Arkasına selam yazılıp uzaktaki sevdiklerimize yollanan resim|Ninemden deniz resimli bir kartpostal geldi.
`;

    // sözcük | konu | ipucu | Türkçesi | İngilizce cümle | cümlenin Türkçesi
    const EN = `
HILL|D|Dağdan alçak, çıkınca manzara güzel|tepe|Their house is on the hill.|Evleri tepenin üstünde.
WING|H|Kuşun uçmasını sağlar|kanat|The little bird opens one wing.|Küçük kuş bir kanadını açıyor.
JUMP|S|Kanguru ve tavşan yol alırken böyle yapar|zıplamak|Rabbits can jump very high.|Tavşanlar çok yükseğe zıplayabilir.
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
COOK|İ|Yemek pişiren kişi; pişirmek de bu sözcük|aşçı|The cook makes great soup.|Aşçı harika çorba yapar.
SHOP|T|Vitrini olan, eşya satılan yer|dükkân|This shop sells toys.|Bu dükkân oyuncak satıyor.
COLD|D|Kışın hava böyledir|soğuk|It is cold in winter.|Kışın hava soğuktur.
GAME|S|Saklambaç da satranç da bunlardan biri|oyun|Let's play a new game.|Yeni bir oyun oynayalım.
PAGE|O|Kitapta her birinin numarası var|sayfa|Open your books at page ten.|Kitaplarınızın onuncu sayfasını açın.
BOWL|E|Çorba bunun içine konur|kâse|My bowl is full of soup.|Kâsem çorba dolu.
TREE|D|Kökü, gövdesi ve dalları var|ağaç|We sit under the big tree.|Büyük ağacın altında otururuz.
FARM|T|İnek, tavuk ve traktör burada|çiftlik|There are cows on the farm.|Çiftlikte inekler var.
FOOT|İ|Çorabın içine girer|ayak|He is standing on one foot.|Tek ayak üstünde duruyor.
BIRD|H|Gagası ve kanatları var, öter|kuş|A little bird sings in the tree.|Ağaçta küçük bir kuş ötüyor.
MILK|Y|İneklerden gelen beyaz içecek|süt|I drink milk every morning.|Her sabah süt içerim.
SHOE|E|Külkedisi merdivende bunun tekini düşürdü|ayakkabı|Where is my other shoe?|Öteki ayakkabım nerede?
ROCK|D|Büyük ve çok sert taş|kaya|The cat sits on a big rock.|Kedi büyük bir kayanın üstünde oturuyor.
KNEE|İ|Bacağın bükülen yeri|diz|My knee hurts a little.|Dizim biraz ağrıyor.
FROG|H|Yeşil, zıplar, vrak vrak der|kurbağa|The green frog jumps into the water.|Yeşil kurbağa suya atlıyor.
ZERO|O|Hiç yok demek olan sayı|sıfır|Ten minus ten is zero.|Ondan on çıkarsa sıfır kalır.
RACE|S|En hızlı olan kazanır|yarış|The turtle wins the race.|Yarışı kaplumbağa kazanıyor.
BOAT|T|Gemiden küçük deniz taşıtı|tekne|We go fishing by boat.|Tekneyle balığa çıkarız.
DUCK|H|Vak vak der, gölde yüzer|ördek|The duck swims with her babies.|Ördek, yavrularıyla yüzüyor.
HAND|İ|Beş parmağı var|el|Hold my hand, please.|Elimi tut, lütfen.
SALT|Y|Denizin suyunda da, yemekte de var|tuz|Can you pass the salt, please?|Tuzu uzatır mısın, lütfen?
DESK|O|Ödev yaparken başına otururuz|çalışma masası|My pencils are on the desk.|Kalemlerim çalışma masasında.
SWAN|H|Uzun boyunlu, zarif, beyaz kuş|kuğu|A white swan is on the lake.|Gölde beyaz bir kuğu var.
VASE|E|Çiçekler içinde durur|vazo|The flowers are in the vase.|Çiçekler vazoda.
BALL|S|Oyunda atılır, tutulur, zıplar|top|Throw the ball to me.|Topu bana at.
CITY|T|Kalabalık, yüksek binalı yer|şehir|Istanbul is a very big city.|İstanbul çok büyük bir şehir.
RAIN|D|Şemsiye açtırır, gökten damlar|yağmur|I can hear the rain.|Yağmurun sesini duyuyorum.
BABY|İ|Mama yer, emekler|bebek|The baby is laughing.|Bebek gülüyor.
LINE|O|Cetvelle düz çekilir|çizgi|Draw a straight line.|Düz bir çizgi çiz.
BELL|E|Okulda teneffüste çalar|zil|The school bell is ringing.|Okul zili çalıyor.
SEAL|H|Buzda yatar, bıyıklı, iyi yüzer|fok|The seal swims in cold water.|Fok soğuk suda yüzer.
MEAT|Y|Kasapta satılır, köftesi olur|et|There is meat in my soup.|Çorbamda et var.
SEED|D|Toprağa ekilir, bitki olur|tohum|I put the seed in the soil.|Tohumu toprağa koyuyorum.
DOLL|S|Evcilikte saçı taranır, giydirilir|oyuncak bebek|The doll has got a pink dress.|Oyuncak bebeğin pembe bir elbisesi var.
FOUR|O|Bir arabanın teker sayısı|dört|A cat has got four legs.|Kedinin dört bacağı vardır.
WAVE|D|Denizde kabarır, kıyıya vurur|dalga|A big wave is coming.|Büyük bir dalga geliyor.
TAXI|T|Sarıdır, el kaldırınca durur|taksi|Let's go to the airport by taxi.|Havaalanına taksiyle gidelim.
PLAY|S|Topla, bebekle, arkadaşla yaptığımız şey|oynamak|We play in the garden.|Bahçede oynarız.
COAT|E|Kışın en üste giyilir|palto|Put on your coat, it is cold.|Paltonu giy, hava soğuk.
LOVE|İ|Kalp işaretinin anlamı|sevgi|This card is full of love.|Bu kart sevgi dolu.
LION|H|Yeleli, ormanların kralı|aslan|The lion has got long yellow hair.|Aslanın uzun sarı tüyleri var.
ROOM|T|Evin kapısı olan her bölümü|oda|My room is small but tidy.|Odam küçük ama derli toplu.
PLUM|Y|Moru ve yeşili olan küçük meyve|erik|I have got a purple plum.|Mor bir eriğim var.
LAMP|E|Masada durur, ışık verir|lamba|The lamp is on my desk.|Lamba masamın üstünde.
WIND|D|Görünmez ama uçurtmayı uçurur|rüzgâr|The wind is strong today.|Rüzgâr bugün kuvvetli.
SONG|S|Sözü ve ezgisi olan müzik|şarkı|This is my favourite song.|Bu en sevdiğim şarkı.
BELT|E|Tokalı, pantolonun belini tutar|kemer|He is wearing a brown belt.|Kahverengi bir kemer takıyor.
GIRL|İ|BOY (erkek çocuk) sözcüğünün eşi|kız|The girl is riding a bike.|Kız bisiklete biniyor.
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
NINE|O|Sekizden bir fazla|dokuz|My sister is nine years old.|Kız kardeşim dokuz yaşında.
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
ROAD|T|Arabalar üstünde gider|yol|Stop and look before you cross the road.|Karşıya geçmeden önce dur ve yola bak.
SOAP|E|Elleri köpük köpük yıkar|sabun|Wash your hands with soap.|Ellerini sabunla yıka.
FISH|H|Suda yaşar, yüzgeçleri var|balık|My fish is orange and white.|Balığım turuncu ve beyaz.
RICE|Y|Pilavın beyaz taneleri|pirinç|There is some rice in the bag.|Torbada biraz pirinç var.
MATH|O|Sayılar ve işlemler dersi|matematik|I like math and music.|Matematiği ve müziği severim.
WARM|D|Bebeğin banyo suyu tam böyle olmalı|ılık|The water is nice and warm.|Su güzel ve ılık.
OVEN|E|Kekler içinde kabarır|fırın|The cookies are in the oven.|Kurabiyeler fırında.
SING|S|Koroda hep birlikte yaparız|şarkı söylemek|They sing in the school choir.|Okul korosunda şarkı söylerler.
HAIR|İ|Tarakla taranır|saç|My hair is short and black.|Saçım kısa ve siyah.
FIVE|O|Bir eldeki parmak sayısı|beş|I have got five fingers on my hand.|Elimde beş parmağım var.
SOCK|E|Ayakkabının içinde, ayağı sıcak tutar|çorap|There is a sock under the bed.|Yatağın altında bir çorap var.
MOON|D|Geceleyin gökte, bazen hilal olur|ay|The moon is round tonight.|Ay bu gece yuvarlak.
POOL|T|Dibi mavi fayanslı, içinde yüzülür|havuz|The children are in the pool.|Çocuklar havuzda.
NEST|H|Kuşların dalda yaptığı ev|yuva|There are three eggs in the nest.|Yuvada üç yumurta var.
NAME|İ|Tanışınca ilk bunu söyleriz|ad|What is your name?|Adın ne?
BANK|T|Paraların saklandığı yer|banka|The bank is next to the school.|Banka okulun yanında.
GLUE|O|Sürülür, kuruyunca kâğıtları birleştirir|yapıştırıcı|We need paper and glue.|Kâğıt ve yapıştırıcı gerekiyor.
GOAL|S|Top kaleye girince olur|gol|She scored a great goal.|Harika bir gol attı.
CAKE|Y|Doğum gününde mumlar üstüne dikilir|pasta|This birthday cake is for you.|Bu doğum günü pastası senin için.
LAMB|H|Koyunun yavrusu|kuzu|The lamb runs to its mother.|Kuzu annesine koşuyor.
LEAF|D|Dalda yeşil, sonbaharda sararır|yaprak|A red leaf falls from the tree.|Ağaçtan kırmızı bir yaprak düşüyor.
TALL|İ|Basketbolcular çoğunlukla böyledir|uzun boylu|My father is very tall.|Babam çok uzun boylu.
KITE|S|Rüzgârda ipiyle yükselir|uçurtma|My kite is flying high.|Uçurtmam yüksekte uçuyor.
COIN|E|Kumbaraya şıngır diye düşer|madenî para|I found a coin on the street.|Sokakta bir madenî para buldum.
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

    // ── Geniş liste ──
    // Kök, bu betiğin kendi adresinden bulunur: ana sayfa da oyun çerçevesi de (games/<oyun>/) aynı dosyayı alır
    const betik = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
    const ASILI = 15000;                // ms: bu sürede inmeyen betik asılı kalmıştır (sözlük kendi dosyalarını da böyle bekler)
    const sayfadaki = () => (typeof KelimelikDict === 'undefined' ? null : KelimelikDict);
    let genis = null, iniyor = null;    // genis: listesi inmiş sözlük

    /** Sayfa inerken eklenen betik "load" olayını bekletir; site çerçevedeki oyunun sesini ve tam ekranını o olayda bağlar: önce sayfa insin */
    const sayfaIndi = () => new Promise((coz) => {
        if (document.readyState === 'complete') { coz(); return; }
        window.addEventListener('load', () => coz(), { once: true });
        setTimeout(coz, 5000);
    });
    async function sozlukBetigi() {
        if (!sayfadaki() && betik) await sayfaIndi();
        if (sayfadaki() || !betik) return sayfadaki();
        return new Promise((coz) => {
            const e = document.createElement('script');
            const saat = setTimeout(() => {
                // Başka belgeye taşınan betik geç inse de çalışmaz: yeniden denenince sözlük ikinci kez tanımlanıp hata vermesin
                document.implementation.createHTMLDocument('').adoptNode(e);
                coz(null);
            }, ASILI);
            e.onload = e.onerror = () => { clearTimeout(saat); e.remove(); coz(sayfadaki()); };
            e.src = new URL('games/kelimelik/dict.js', new URL('..', betik)).href;      // düz yol dizgesi: tools/build.js ?h= ekler
            document.head.appendChild(e);
        });
    }
    function hazirla() {
        if (genis) return Promise.resolve(true);
        if (!iniyor) {
            iniyor = sozlukBetigi()
                .then((D) => (D && typeof D.gosterilebilir === 'function' ? Promise.resolve(D.load()).then((indi) => { if (indi === true) genis = D; }) : null))
                .catch(() => null)
                .then(() => { iniyor = null; return !!genis; });
        }
        return iniyor;
    }
    const gecerliMi = (w) => bankada(w) || (genis ? genis.isValid(duz(w)) : null);
    const gosterilebilir = (w) => bankada(w) || (!!genis && genis.gosterilebilir(duz(w)));

    /** I ile İ'yi karıştıran çocuğa (KITAP) doğrusu sorulur. Yalnız gösterilebilir tek bir karşılık varsa; yoksa boş. Uygunsuz yazılana öneri yapılmaz */
    function demekIstedi(w) {
        const H = [...duz(w)], yer = H.flatMap((h, i) => (h === 'I' || h === 'İ' ? [i] : [])), L = [];
        if (H.length > 8 || !genis || !genis.uygunsuz || genis.uygunsuz(H.join(''))) return '';
        for (let n = 1; n < 1 << yer.length; n++) { const D = H.slice(); yer.forEach((i, b) => { if (n >> b & 1) D[i] = H[i] === 'I' ? 'İ' : 'I'; }); if (gosterilebilir(D.join(''))) L.push(D.join('')); }
        if (L.length !== 1) return '';
        const son = L[0].match(/[AEIİOÖUÜ](?=[^AEIİOÖUÜ]*$)/)[0];
        return `${L[0]} ${'AI'.includes(son) ? 'mı' : 'Eİ'.includes(son) ? 'mi' : 'OU'.includes(son) ? 'mu' : 'mü'} demek istedin?`;
    }
    function olmazSozu(w) {
        const gecerli = gecerliMi(w);
        if (gecerli === null) return 'Kelime listesi inmedi, önerilerden seç.';
        if (!gecerli) return demekIstedi(w) || 'Bunu listemizde bulamadık, başka dene.';
        // Çocuk EVLER'i doğru yazmıştır: "listede yok" denmez, nedeni söylenir. Yalın olup da gösterilmeyende neden söylenmez
        return genis && !genis.isExact(duz(w)) ? 'Ekli kelime olmaz. Eksiz bir kelime dene.' : 'Bu kelime olmaz, başka dene.';
    }

    return { KONULAR: Object.values(KONU), liste, bul, duz, oner, hazirla, gecerliMi, gosterilebilir, olmazSozu };
});
