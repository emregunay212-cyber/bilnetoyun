/* ============================================================
   SORU BANKASI v3 — PROSEDÜREL ÜRETİCİLER + ZORLUĞA GÖRE DİLİMLİ HAVUZLAR
   Amaç: (1) aynı soru, ders havuzu bitmeden tekrar gelmesin; (2) zorluk (d: 1 Etek … 4 Zirve)
   matematik dışındaki derslerde de işe yarasın.
   - Veri havuzları KOLAYDAN ZORA sıralıdır; _kat(havuz, d) d'ye düşen dilimi verir.
     Komşu zorluklar örtüşür (geçiş yumuşak), Etek ile Zirve dilimleri hiç örtüşmez.
   - Soru türleri de [en az d, en çok d] bandıyla seçilir (_tur).
   - İki doğru cevap çıkmasın: eş anlam zincirleri (_ES_GRUP), zıt anlamın eş anlamlıları,
     iki kıtaya yayılan ülkeler ve görevi örtüşen organlar çeldirici olarak sunulmaz.
   ============================================================ */

const SUBJECTS = {
  ana:  [['mat','🔢 Sayılar'],['sek','🔷 Şekil & Renk']],
  ilk:  [['mat','🔢 Matematik'],['fen','🔬 Fen'],['tur','📖 Türkçe'],['sos','🏛️ Hayat Bilgisi'],['ing','🔤 İngilizce']],
  orta: [['mat','🔢 Matematik'],['fen','🔬 Fen'],['tur','📖 Türkçe'],['sos','🏛️ Sosyal'],['cog','🗺️ Coğrafya'],['ing','🔤 İngilizce'],['din','🕌 Din Kültürü']],
  lise: [['mat','🔢 Matematik'],['fen','🔬 Fen'],['tur','📖 Edebiyat'],['sos','🏛️ Tarih'],['cog','🗺️ Coğrafya'],['ing','🔤 İngilizce'],['din','🕌 Din Kültürü']],
};

const _rnd = (a,b) => a + Math.floor(Math.random() * (b - a + 1));
const _pick = arr => arr[Math.floor(Math.random() * arr.length)];
const _shuf = a => { a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
// Cevap normalizasyonu: küçük harf (TR), tırnak/noktalama SİL (bitişik kalsın),
// fazla boşlukları sadeleştir. DİKKAT: '-' ve '/' AYRAÇ SAYILMAZ — yoksa "-100" ile
// "100", "1/2" ile "12" yanlışlıkla aynı sayılırdı (işaret/kesir korunur).
const _normAns = s => String(s).toLocaleLowerCase('tr')
  .replace(/['’`"().,;:!?]/g, '').replace(/\s+/g, ' ').trim();
// İki seçenek AYNI cevabı mı gösteriyor? normalize-eşit VEYA biri diğerini TAM KELİMELERLE
// kapsıyorsa (ör. "Mustafa Kemal" ⊂ "Mustafa Kemal Atatürk", "İnönü" ⊂ "İsmet İnönü") → evet.
// Kelime sınırı şart: "12" sayısı "120" içinde, "O" elementi "OH" içinde sayılmaz.
function _sameAns(a, b){
  const x = _normAns(a), y = _normAns(b);
  // Yalnız noktalama/sembol cevaplar ("?", "!", "@") boşa normalize olur — bunları
  // birleştirme; ham eşitliğe düş (farklı semboller AYNI sayılmasın).
  if (!x || !y) return String(a) === String(b);
  if (x === y) return true;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  return (' ' + l + ' ').includes(' ' + s + ' ');
}
// Doğru cevap + en fazla 3 çeldirici. Hiçbir seçenek bir diğeriyle "aynı cevap" olmaz —
// "Mustafa Kemal" ile "Mustafa Kemal Atatürk" gibi ikilemler aynı soruda çıkmaz.
function _opts(correct, pool){
  const chosen = [correct];
  for (const v of _shuf(pool)){
    if (chosen.length >= 4) break;
    if (chosen.some(c => _sameAns(c, v))) continue;
    chosen.push(v);
  }
  return _shuf(chosen);
}
function _q(text, correct, pool){
  const opts = _opts(correct, pool);
  return { q: text, opts, ans: opts.indexOf(correct) };
}
// Çeldirici havuzundan "bu da doğru olurdu" denecek değerleri çıkararak soru kur
function _qx(text, correct, pool, haric){
  const h = new Set(haric || []);
  return _q(text, correct, pool.filter(v => v === correct || !h.has(v)));
}

/* ---------- Zorluk yardımcıları ---------- */
// d her yerden güvenle gelsin: sayı değilse Etek (1), 4'ü geçmesin
const _dz = d => { const n = Math.round(Number(d)); return n >= 1 ? Math.min(4, n) : 1; };
// Kolaydan zora sıralı havuzun d'ye düşen dilimi. 4+ ögeli havuzda Etek ile Zirve kesişmez.
const _BANT = [null, [0, .45], [.2, .7], [.4, .9], [.6, 1]];
function _kat(arr, d){
  const [a, b] = _BANT[_dz(d)];
  const s = Math.floor(arr.length * a);
  return arr.slice(s, Math.max(s + 1, Math.ceil(arr.length * b)));
}
// Soru türü: bantlar[i] = [en az d, en çok d]; d'ye uyan türlerden biri
function _tur(d, bantlar){
  const dd = _dz(d), uy = [];
  bantlar.forEach(([a, b], i) => { if (dd >= a && dd <= b) uy.push(i); });
  return uy.length ? _pick(uy) : 0;
}
// Eş anlam grupları: "a–b" ve "b–c" çiftleri aynı gruba düşer (zincir eş anlam)
function _gruplar(ciftler){
  const ana = {};
  const bul = x => (ana[x] === undefined || ana[x] === x) ? (ana[x] = x) : (ana[x] = bul(ana[x]));
  ciftler.forEach(([a, b]) => { ana[bul(a)] = bul(b); });
  const g = {};
  Object.keys(ana).forEach(x => { const k = bul(x); (g[k] = g[k] || []).push(x); });
  const sonuc = {};
  Object.values(g).forEach(liste => liste.forEach(x => { sonuc[x] = liste; }));
  return sonuc;
}
// Eş anlamlı sorusu: anahtarın grubundaki başka sözcük (ör. "neşeli" için "mutlu") çeldirici olmaz
function _esQ(text, cift, havuz, grup){
  return _qx(text, cift[1], havuz.flat(), [cift[0], ...(grup[cift[0]] || [])]);
}
// Zıt anlamlı sorusu: anahtarın tüm zıtları + onların eş anlamlıları + anahtarın kendisi çeldirici olmaz
function _zitQ(text, cift, havuz, grup){
  const k = cift[0], dogrular = new Set();
  havuz.forEach(([a, b]) => { if (a === k) dogrular.add(b); if (b === k) dogrular.add(a); });
  const haric = [k, ...(grup[k] || [])];
  dogrular.forEach(w => { haric.push(w, ...(grup[w] || [])); });
  return _qx(text, cift[1], havuz.flat(), haric);
}

/* ===================== VERİ HAVUZLARI (kolaydan zora) ===================== */
// Konu sırası: meyve, hayvan, renk, okul, aile, ev, yiyecek, beden, doğa, sıfat, fiil
const EN_WORDS = [
  ['apple','elma'],['banana','muz'],['orange','portakal'],['grape','üzüm'],['strawberry','çilek'],
  ['cherry','kiraz'],['lemon','limon'],['peach','şeftali'],['watermelon','karpuz'],['pear','armut'],
  ['cat','kedi'],['dog','köpek'],['bird','kuş'],['fish','balık'],['horse','at'],['cow','inek'],
  ['sheep','koyun'],['lion','aslan'],['elephant','fil'],['monkey','maymun'],['rabbit','tavşan'],
  ['bear','ayı'],['wolf','kurt'],['fox','tilki'],['snake','yılan'],['frog','kurbağa'],
  ['red','kırmızı'],['blue','mavi'],['green','yeşil'],['yellow','sarı'],['black','siyah'],
  ['white','beyaz'],['purple','mor'],['brown','kahverengi'],['pink','pembe'],['gray','gri'],
  ['book','kitap'],['pen','kalem'],['desk','sıra'],['teacher','öğretmen'],['student','öğrenci'],
  ['school','okul'],['bag','çanta'],['ruler','cetvel'],['notebook','defter'],['board','tahta'],
  ['mother','anne'],['father','baba'],['sister','kız kardeş'],['brother','erkek kardeş'],['baby','bebek'],
  ['family','aile'],['grandmother','büyükanne'],['grandfather','büyükbaba'],['uncle','amca'],['aunt','teyze'],
  ['house','ev'],['door','kapı'],['window','pencere'],['table','masa'],['chair','sandalye'],
  ['bed','yatak'],['kitchen','mutfak'],['room','oda'],['garden','bahçe'],['wall','duvar'],
  ['water','su'],['milk','süt'],['bread','ekmek'],['egg','yumurta'],['cheese','peynir'],
  ['meat','et'],['rice','pirinç'],['soup','çorba'],['honey','bal'],['salt','tuz'],
  ['head','baş'],['hand','el'],['foot','ayak'],['eye','göz'],['ear','kulak'],
  ['nose','burun'],['mouth','ağız'],['hair','saç'],['arm','kol'],['leg','bacak'],
  ['sun','güneş'],['moon','ay'],['star','yıldız'],['tree','ağaç'],['flower','çiçek'],
  ['sea','deniz'],['mountain','dağ'],['river','nehir'],['sky','gökyüzü'],['cloud','bulut'],
  ['rain','yağmur'],['snow','kar'],['wind','rüzgar'],['fire','ateş'],['ice','buz'],
  ['big','büyük'],['small','küçük'],['hot','sıcak'],['cold','soğuk'],['fast','hızlı'],
  ['slow','yavaş'],['happy','mutlu'],['sad','üzgün'],['good','iyi'],['bad','kötü'],
  ['new','yeni'],['old','eski'],['tall','uzun'],['short','kısa'],['easy','kolay'],
  ['difficult','zor'],['beautiful','güzel'],['ugly','çirkin'],['strong','güçlü'],['weak','zayıf'],
  ['clean','temiz'],['dirty','kirli'],['rich','zengin'],['poor','fakir'],['young','genç'],
  ['run','koşmak'],['walk','yürümek'],['eat','yemek'],['drink','içmek'],['sleep','uyumak'],
  ['read','okumak'],['write','yazmak'],['play','oynamak'],['go','gitmek'],['come','gelmek'],
  ['see','görmek'],['look','bakmak'],['open','açmak'],['close','kapatmak'],['sit','oturmak'],
  ['jump','zıplamak'],['swim','yüzmek'],['fly','uçmak'],['sing','şarkı söylemek'],['dance','dans etmek'],
];
const EN_DAYS = [['Monday','Pazartesi'],['Tuesday','Salı'],['Wednesday','Çarşamba'],['Thursday','Perşembe'],
  ['Friday','Cuma'],['Saturday','Cumartesi'],['Sunday','Pazar']];
const EN_NUM = [['one','1'],['two','2'],['three','3'],['four','4'],['five','5'],['six','6'],
  ['seven','7'],['eight','8'],['nine','9'],['ten','10'],['eleven','11'],['twelve','12']];
const EN_ANT = [['big','small'],['hot','cold'],['happy','sad'],['good','bad'],['up','down'],
  ['day','night'],['open','close'],['fast','slow'],['new','old'],['tall','short'],
  ['long','short'],['clean','dirty'],['full','empty'],['young','old'],['rich','poor'],
  ['easy','difficult'],['strong','weak'],['right','wrong'],['near','far'],['beautiful','ugly']];
const EN_PAST = [['go','went'],['come','came'],['see','saw'],['eat','ate'],['run','ran'],
  ['sit','sat'],['sing','sang'],['swim','swam'],['drink','drank'],['give','gave'],
  ['make','made'],['take','took'],['write','wrote'],['get','got'],['buy','bought'],
  ['bring','brought'],['fly','flew'],['speak','spoke'],['break','broke'],['begin','began']];
const EN_V3 = [['go','gone'],['see','seen'],['eat','eaten'],['do','done'],['give','given'],
  ['take','taken'],['write','written'],['drink','drunk'],['speak','spoken'],['break','broken'],
  ['know','known'],['fall','fallen'],['drive','driven'],['choose','chosen'],['forget','forgotten']];
const EN_COMP = [['big','bigger'],['small','smaller'],['tall','taller'],['old','older'],['long','longer'],
  ['fast','faster'],['cold','colder'],['young','younger'],['strong','stronger'],['hot','hotter']];
// "to be": çoğul öznede cümle de çoğul (They ___ students.)
const EN_BE = [['I','am','a student'],['He','is','a teacher'],['She','is','a doctor'],['It','is','a cat'],
  ['You','are','a student'],['We','are','friends'],['They','are','students']];

// [ülke, başkent, kıta] — başkenti bilinirlik sırasıyla: önce çok bilinenler, sonra daha az bilinenler
const GEO = [
  // çok bilinen
  ['Türkiye','Ankara','Asya'],['Almanya','Berlin','Avrupa'],['Fransa','Paris','Avrupa'],['İtalya','Roma','Avrupa'],
  ['İspanya','Madrid','Avrupa'],['İngiltere','Londra','Avrupa'],['Rusya','Moskova','Avrupa'],['Yunanistan','Atina','Avrupa'],
  ['Japonya','Tokyo','Asya'],['Çin','Pekin','Asya'],['Mısır','Kahire','Afrika'],['Azerbaycan','Bakü','Asya'],
  ['Hollanda','Amsterdam','Avrupa'],['Güney Kore','Seul','Asya'],['Portekiz','Lizbon','Avrupa'],['Avusturya','Viyana','Avrupa'],
  ['Macaristan','Budapeşte','Avrupa'],['Irak','Bağdat','Asya'],['İran','Tahran','Asya'],['Suriye','Şam','Asya'],
  // bilinen
  ['ABD','Washington','Kuzey Amerika'],['Kanada','Ottawa','Kuzey Amerika'],['Brezilya','Brasilia','Güney Amerika'],
  ['Avustralya','Kanberra','Okyanusya'],['Hindistan','Yeni Delhi','Asya'],['Suudi Arabistan','Riyad','Asya'],
  ['Belçika','Brüksel','Avrupa'],['İsviçre','Bern','Avrupa'],['Polonya','Varşova','Avrupa'],['Ukrayna','Kiev','Avrupa'],
  ['İsveç','Stockholm','Avrupa'],['Norveç','Oslo','Avrupa'],['Finlandiya','Helsinki','Avrupa'],['Danimarka','Kopenhag','Avrupa'],
  ['İrlanda','Dublin','Avrupa'],['Çekya','Prag','Avrupa'],['Romanya','Bükreş','Avrupa'],['Bulgaristan','Sofya','Avrupa'],
  ['Gürcistan','Tiflis','Asya'],['Kazakistan','Astana','Asya'],['Özbekistan','Taşkent','Asya'],['Pakistan','İslamabad','Asya'],
  ['Afganistan','Kabil','Asya'],['Libya','Trablus','Afrika'],['Tunus','Tunus','Afrika'],['Cezayir','Cezayir','Afrika'],
  ['Fas','Rabat','Afrika'],['Arjantin','Buenos Aires','Güney Amerika'],['Meksika','Meksiko','Kuzey Amerika'],['Küba','Havana','Kuzey Amerika'],
  // daha az bilinen
  ['Sırbistan','Belgrad','Avrupa'],['Hırvatistan','Zagreb','Avrupa'],['İzlanda','Reykjavik','Avrupa'],['Kuzey Kore','Pyongyang','Asya'],
  ['Tayland','Bangkok','Asya'],['Vietnam','Hanoi','Asya'],['Endonezya','Cakarta','Asya'],['Malezya','Kuala Lumpur','Asya'],
  ['Filipinler','Manila','Asya'],['Ermenistan','Erivan','Asya'],['Moğolistan','Ulanbator','Asya'],['Bangladeş','Dakka','Asya'],
  ['Nijerya','Abuja','Afrika'],['Etiyopya','Addis Ababa','Afrika'],['Kenya','Nairobi','Afrika'],['Güney Afrika','Pretoria','Afrika'],
  ['Gana','Akra','Afrika'],['Sudan','Hartum','Afrika'],['Somali','Mogadişu','Afrika'],['Şili','Santiago','Güney Amerika'],
  ['Peru','Lima','Güney Amerika'],['Kolombiya','Bogota','Güney Amerika'],['Venezuela','Karakas','Güney Amerika'],
  ['Uruguay','Montevideo','Güney Amerika'],['Yeni Zelanda','Wellington','Okyanusya'],
];
const CONTINENTS = ['Asya','Avrupa','Afrika','Kuzey Amerika','Güney Amerika','Okyanusya'];
// Toprakları iki kıtaya yayılan ülkeler: "hangi kıtada?" diye SORULMAZ (iki doğru cevap olurdu)
const IKI_KITA = new Set(['Türkiye','Rusya','Kazakistan','Azerbaycan','Gürcistan','Ermenistan','Mısır','Endonezya']);
// Başkenti kıta sınırı tartışmalı bölgede (Kafkasya): "başkent hangi kıtada?" diye sorulmaz
const KITA_SINIRI = new Set(['Azerbaycan','Gürcistan','Ermenistan']);

// Eş anlamlılar (kolaydan zora). "mutlu–sevinçli" çıkarıldı: "neşeli" sorusunda "mutlu" da doğru olurdu.
const TR_SYN = [['kelime','sözcük'],['yıl','sene'],['kent','şehir'],['cevap','yanıt'],['konuk','misafir'],
  ['hekim','doktor'],['ak','beyaz'],['kara','siyah'],['beyaz','ak'],['siyah','kara'],
  ['okul','mektep'],['sınav','imtihan'],['armağan','hediye'],['anı','hatıra'],['ırmak','nehir'],
  ['fakir','yoksul'],['neşeli','sevinçli'],['ihtiyar','yaşlı'],['vatan','yurt'],['kalp','yürek'],
  ['ulus','millet'],['özgür','hür'],['soru','sual'],['öğretmen','muallim'],['zor','güç'],['acele','ivedi']];
const TR_ANT = [['büyük','küçük'],['uzun','kısa'],['sıcak','soğuk'],['açık','kapalı'],['iyi','kötü'],
  ['gece','gündüz'],['yaz','kış'],['dolu','boş'],['hızlı','yavaş'],['doğru','yanlış'],
  ['güzel','çirkin'],['temiz','kirli'],['kolay','zor'],['önce','sonra'],['ileri','geri'],
  ['genç','yaşlı'],['zengin','fakir'],['yüksek','alçak'],['kalın','ince'],['gülmek','ağlamak'],
  ['almak','vermek'],['girmek','çıkmak'],['aydınlık','karanlık'],['sevinç','üzüntü'],['kalabalık','tenha']];
const _ES_GRUP = _gruplar(TR_SYN);
const TR_NOUNS = ['kalem','masa','deniz','kuş','çiçek','okul','kitap','ev','araba','ağaç','güneş','bulut','yıldız','köprü','bahçe','pencere','kapı','duvar','sokak','şehir'];
const TR_ADJ = ['mavi','güzel','büyük','hızlı','sıcak','yeşil','küçük','yeni','eski','parlak','geniş','dar'];
const TR_VERB = ['koştu','geldi','yazdı','okudu','baktı','gitti','güldü','uçtu','yürüdü','konuştu','düşündü','bekledi'];
// Hece sayısına göre sıralı (az heceliden çok heceliye)
const TR_SYLL = ['su','el','kuş','göz','okul','kitap','deniz','ağaç','elma','bilgi','sevgi',
  'kelebek','şemsiye','telefon','pencere','arkadaş','portakal','merhaba','gökyüzü','öğretmen','mutluluk',
  'bilgisayar','kütüphane','televizyon','çikolata','buzdolabı','kütüphaneci','ayakkabılar'];

const FEN_UNITS = [['Uzunluk','Metre'],['Kütle','Kilogram'],['Zaman','Saniye'],['Sıcaklık','Santigrat derece'],
  ['Kuvvet','Newton'],['Enerji','Joule'],['Elektrik akımı','Amper'],['Gerilim','Volt'],['Güç','Watt'],['Direnç','Ohm']];
// Lise "SI birimi": sıcaklığın SI birimi Kelvin (santigrat derece SI birimi değildir)
const FEN_SI = [['Uzunluk','Metre'],['Kütle','Kilogram'],['Zaman','Saniye'],['Kuvvet','Newton'],
  ['Enerji','Joule'],['Elektrik akımı','Amper'],['Sıcaklık','Kelvin'],['Gerilim','Volt'],['Güç','Watt'],['Direnç','Ohm']];
// [organ, görev, bu organ sorulurken çeldirici OLMAYACAK organlar (görevleri örtüşür)]
const FEN_ORGAN = [['Kalp','kanı vücuda pompalar'],['Göz','görmemizi sağlar'],['Kulak','duymamızı sağlar'],
  ['Akciğer','soluk alıp vermemizi sağlar'],['Beyin','vücudumuzu yönetir'],['Mide','besinleri sindirir',['Bağırsak']],
  ['Deri','vücudumuzu dış etkilerden korur'],['Bağırsak','sindirilen besinlerin kana geçmesini sağlar',['Mide']],
  ['Böbrek','kanı süzüp idrar oluşturur'],['Karaciğer','safra salgılar']];
const PLANETS = ['Merkür','Venüs','Dünya','Mars','Jüpiter','Satürn','Uranüs','Neptün'];
// Gezegen sırası soruları kolaydan zora (Dünya'nın sırası en kolayı)
const PLANET_SIRA = [3, 4, 1, 5, 2, 6, 8, 7];
const FEN_STATE = [['Erime','katıdan sıvıya'],['Donma','sıvıdan katıya'],['Buharlaşma','sıvıdan gaza'],
  ['Yoğuşma','gazdan sıvıya'],['Süblimleşme','katıdan gaza']];
// Sembolü Türkçe adının baş harfi olanlar önce, Latince kökenliler sonra
const FEN_ELEM = [['Oksijen','O'],['Hidrojen','H'],['Helyum','He'],['Karbon','C'],['Demir','Fe'],
  ['Altın','Au'],['Gümüş','Ag'],['Azot','N'],['Neon','Ne'],['Lityum','Li'],['Magnezyum','Mg'],
  ['Alüminyum','Al'],['Bakır','Cu'],['Çinko','Zn'],['Kalsiyum','Ca'],['Sodyum','Na'],['Potasyum','K'],
  ['Kükürt','S'],['Fosfor','P'],['Klor','Cl'],['Silisyum','Si'],['Kurşun','Pb']];
// Duyular (ilkokul)
const DUYU = [['Görme','Göz'],['İşitme','Kulak'],['Koku alma','Burun'],['Tat alma','Dil'],['Dokunma','Deri']];
// Maddenin hâlleri: üç seçenekli soru (katı / sıvı / gaz)
const MADDE_HAL = [['Buz','Katı'],['Su','Sıvı'],['Hava','Gaz'],['Taş','Katı'],['Süt','Sıvı'],['Su buharı','Gaz'],
  ['Tahta','Katı'],['Zeytinyağı','Sıvı'],['Oksijen','Gaz'],['Demir','Katı'],['Meyve suyu','Sıvı'],['Karbondioksit','Gaz']];
// [soru, doğru cevap, aynı türden çeldiriciler] — kolaydan zora
const FEN_BILGI_ILK = [
  ['Dünya\'nın uydusu hangisidir?','Ay',['Güneş','Mars','Venüs']],
  ['Suyun donmasıyla ne oluşur?','Buz',['Buhar','Bulut','Yağmur']],
  ['Mıknatıs hangisini çeker?','Demir çivi',['Tahta kaşık','Plastik oyuncak','Cam bardak']],
  ['Hangisi doğal ışık kaynağıdır?','Güneş',['Ampul','El feneri','Mum']],
  ['Hangisi yapay ışık kaynağıdır?','Ampul',['Güneş','Yıldız','Ateş böceği']],
  ['Dünya\'nın şekli neye benzer?','Küre',['Küp','Üçgen','Silindir']],
  ['Dünya\'ya en yakın yıldız hangisidir?','Güneş',['Ay','Kutup Yıldızı','Mars']],
  ['Bitkiler besinlerini hangi olayla üretir?','Fotosentez',['Solunum','Sindirim','Boşaltım']],
  ['Gece ile gündüz neden oluşur?','Dünya kendi etrafında döndüğü için',['Ay Dünya\'nın etrafında döndüğü için','Bulutlar Güneş\'i kapattığı için','Güneş söndüğü için']]];
const FEN_BILGI_ORTA = [
  ['Saf su deniz seviyesinde kaç °C\'de donar?','0',['10','-10','100']],
  ['Su deniz seviyesinde kaç °C\'de kaynar?','100',['0','50','90']],
  ['Mıknatısın çektiği madde hangisidir?','Demir',['Tahta','Plastik','Cam']],
  ['Elektrik akımını iyi ileten madde hangisidir?','Bakır',['Plastik','Tahta','Cam']],
  ['Bitkiler besinlerini hangi olayla üretir?','Fotosentez',['Solunum','Sindirim','Terleme']],
  ['Soluk alırken vücudumuza aldığımız gaz hangisidir?','Oksijen',['Karbondioksit','Hidrojen','Helyum']],
  ['Gece ve gündüzün oluşmasının nedeni nedir?','Dünya\'nın kendi etrafında dönmesi',['Dünya\'nın Güneş etrafında dolanması','Ay\'ın Dünya etrafında dolanması','Bulutların hareketi']],
  ['Dünya, Güneş etrafındaki bir dolanımını yaklaşık ne kadar sürede tamamlar?','1 yıl',['1 gün','1 hafta','1 ay']],
  ['Sesin yayılamadığı ortam hangisidir?','Boşluk',['Su','Hava','Demir']],
  ['Hangisi yenilenebilir bir enerji kaynağıdır?','Güneş enerjisi',['Kömür','Petrol','Doğal gaz']],
  ['Bitkilerin fotosentez için havadan aldığı gaz hangisidir?','Karbondioksit',['Oksijen','Azot','Helyum']],
  ['Canlıların temel yapı birimi nedir?','Hücre',['Doku','Organ','Sistem']],
  ['Mevsimlerin oluşmasının temel nedeni nedir?','Dünya\'nın eksen eğikliği',['Dünya\'nın Güneş\'e uzaklığının değişmesi','Ay\'ın hareketi','Rüzgârlar']],
  ['Ses en hızlı hangi ortamda yayılır?','Katılarda',['Sıvılarda','Gazlarda','Boşlukta']],
  ['Kalıtsal bilgiyi taşıyan yapı hangisidir?','DNA',['Ribozom','Koful','Hücre zarı']],
  ['Işığın en hızlı yayıldığı ortam hangisidir?','Boşluk',['Su','Cam','Hava']]];
const FEN_BILGI_LISE = [
  ['Suyun kimyasal formülü nedir?','H₂O',['CO₂','O₂','NaCl']],
  ['Sofra tuzunun kimyasal formülü nedir?','NaCl',['H₂O','CO₂','KCl']],
  ['Bir cismin hareketinden dolayı sahip olduğu enerjiye ne denir?','Kinetik enerji',['Potansiyel enerji','Isı enerjisi','Nükleer enerji']],
  ['Yerden yüksekteki bir cismin yüksekliğinden dolayı sahip olduğu enerjiye ne denir?','Potansiyel enerji',['Kinetik enerji','Isı enerjisi','Ses enerjisi']],
  ['pH değeri 7 olan çözelti nasıldır?','Nötr',['Asidik','Bazik','Kuvvetli asit']],
  ['Atomun çekirdeğindeki pozitif yüklü tanecik hangisidir?','Proton',['Nötron','Elektron','Foton']],
  ['Atomun çekirdeğindeki yüksüz tanecik hangisidir?','Nötron',['Proton','Elektron','Foton']],
  ['Hücrede enerji (ATP) üretiminin büyük kısmını sağlayan organel hangisidir?','Mitokondri',['Kloroplast','Ribozom','Lizozom']],
  ['Fotosentez bitki hücresinin hangi organelinde gerçekleşir?','Kloroplast',['Mitokondri','Ribozom','Çekirdek']],
  ['Protein sentezinin gerçekleştiği organel hangisidir?','Ribozom',['Mitokondri','Kloroplast','Golgi cisimciği']],
  ['Newton\'un ikinci hareket yasası hangi bağıntıyla ifade edilir?','F = m·a',['E = m·c²','V = I·R','P = W/t']],
  ['Ohm yasası hangi bağıntıyla ifade edilir?','V = I·R',['F = m·a','E = m·c²','P = W/t']],
  ['Işık yılı neyin birimidir?','Uzaklık',['Zaman','Hız','Işık şiddeti']],
  ['Periyodik tabloda soy gazlar hangi gruptadır?','8A',['1A','2A','7A']],
  ['Atom numarası atomdaki hangi taneciğin sayısına eşittir?','Proton',['Nötron','Elektron katmanı','Molekül']],
  ['Ses dalgaları hangi ortamda yayılamaz?','Boşluk',['Su','Hava','Çelik']]];

// [olay, yıl, fiil] — fiil yoksa "gerçekleşmiştir" (kanun "kabul edilmiştir", antlaşma "imzalanmıştır")
const HIST = [
  ['Türkiye Cumhuriyeti\'nin ilanı','1923'],['İstanbul\'un fethi','1453'],['TBMM\'nin açılışı','1920'],
  ['Mustafa Kemal\'in Samsun\'a çıkışı','1919'],['Çanakkale Zaferi','1915','kazanılmıştır'],['Malazgirt Savaşı','1071'],
  ['Osmanlı Devleti\'nin kuruluşu','1299'],['Büyük Taarruz','1922'],['Sakarya Meydan Muharebesi','1921'],
  ['Ankara\'nın başkent olması','1923'],['Harf İnkılabı','1928','yapılmıştır'],['Soyadı Kanunu','1934','kabul edilmiştir'],
  ['Erzurum Kongresi','1919','toplanmıştır'],['Sivas Kongresi','1919','toplanmıştır'],['Amasya Genelgesi','1919','yayımlanmıştır'],
  ['Lozan Antlaşması','1923','imzalanmıştır'],['Saltanatın kaldırılması','1922'],['Halifeliğin kaldırılması','1924'],
  ['Tevhid-i Tedrisat Kanunu\'nun kabulü','1924'],['Şapka Kanunu\'nun kabulü','1925'],['Türk Medeni Kanunu\'nun kabulü','1926'],
  ['Kadınlara milletvekili seçme ve seçilme hakkının verilmesi','1934'],['Mondros Ateşkes Antlaşması','1918','imzalanmıştır'],
  ['Sevr Antlaşması','1920','imzalanmıştır'],['Mudanya Ateşkes Antlaşması','1922','imzalanmıştır'],['I. İnönü Muharebesi','1921'],
  ['I. Dünya Savaşı\'nın başlaması','1914'],['II. Dünya Savaşı\'nın başlaması','1939'],['Fransız İhtilali','1789'],
  ['Çaldıran Savaşı','1514'],['Mercidabık Savaşı','1516'],['Ridaniye Savaşı','1517'],['Mohaç Meydan Muharebesi','1526'],
  ['Preveze Deniz Savaşı','1538'],['I. Kosova Savaşı','1389'],['Niğbolu Savaşı','1396'],['Ankara Savaşı','1402'],
  ['II. Viyana Kuşatması','1683'],['Karlofça Antlaşması','1699','imzalanmıştır'],['Tanzimat Fermanı\'nın ilanı','1839'],['I. Meşrutiyet\'in ilanı','1876']];
const HIST_WHO = [
  ['Türkiye Cumhuriyeti\'nin kurucusu','Mustafa Kemal Atatürk'],['İstanbul\'u fetheden padişah','Fatih Sultan Mehmet'],
  ['Osmanlı Devleti\'ni kuran kişi','Osman Bey'],['İlk TBMM Başkanı','Mustafa Kemal'],
  ['İstiklal Marşı\'nın şairi','Mehmet Akif Ersoy'],['Türkiye\'nin 2. cumhurbaşkanı','İsmet İnönü'],
  ['Malazgirt Savaşı\'nı kazanan Selçuklu sultanı','Alparslan'],['Türk tarihinin ilk kadın savaş pilotu','Sabiha Gökçen'],
  ['Kanuni lakaplı padişah','Sultan Süleyman'],['Yavuz lakaplı padişah','Sultan Selim'],
  ['Preveze Deniz Savaşı\'nı kazanan Osmanlı kaptan-ı deryası','Barbaros Hayreddin Paşa'],
  ['Büyük Selçuklu Devleti\'nin kurucusu','Tuğrul Bey'],['Anadolu Selçuklu Devleti\'nin kurucusu','Süleyman Şah']];

// Hayat Bilgisi (ilkokul)
const GUNLER = ['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
const GUN_DAN = ['Pazartesiden','Salıdan','Çarşambadan','Perşembeden','Cumadan','Cumartesiden','Pazardan'];
const AYLAR = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const AY_DAN = ['Ocaktan','Şubattan','Marttan','Nisandan','Mayıstan','Hazirandan','Temmuzdan','Ağustostan','Eylülden','Ekimden','Kasımdan','Aralıktan'];
const MEVSIM = ['Kış','Kış','İlkbahar','İlkbahar','İlkbahar','Yaz','Yaz','Yaz','Sonbahar','Sonbahar','Sonbahar','Kış'];   // AYLAR sırasıyla
const BAYRAMLAR = [['29 Ekim','Cumhuriyet Bayramı'],['23 Nisan','Ulusal Egemenlik ve Çocuk Bayramı'],
  ['19 Mayıs','Atatürk\'ü Anma, Gençlik ve Spor Bayramı'],['30 Ağustos','Zafer Bayramı']];
const TRAFIK = [['kırmızı','Dur'],['sarı','Hazırlan'],['yeşil','Geç']];   // taşıt ışığı: kırmızı dur, sarı hazırlan, yeşil geç

// [soru, doğru cevap, aynı türden çeldiriciler] — kolaydan zora
const DIN = [
  ['İslam dininin kutsal kitabı hangisidir?','Kur\'an-ı Kerim',['Tevrat','Zebur','İncil']],
  ['Müslümanlar günde kaç vakit namaz kılar?','5',['3','4','6']],
  ['Ramazan ayında tutulan ibadet hangisidir?','Oruç',['Hac','Zekât','Kurban']],
  ['Müslümanların haftada bir toplu kıldığı namaz hangi gün kılınır?','Cuma',['Pazartesi','Cumartesi','Pazar']],
  ['Namaz vaktini duyurmak için okunan çağrıya ne denir?','Ezan',['Kamet','Dua','Tesbih']],
  ['Namazdan önce alınan temizliğe ne denir?','Abdest',['Ezan','Kamet','Secde']],
  ['Camide ezan okuyan görevliye ne denir?','Müezzin',['İmam','Hafız','Hatip']],
  ['Kur\'an-ı Kerim\'i ezbere bilen kişiye ne denir?','Hafız',['İmam','Müezzin','Hatip']],
  ['Kâbe hangi şehirdedir?','Mekke',['Medine','Kudüs','Şam']],
  ['Hz. Muhammed hangi şehirde doğmuştur?','Mekke',['Medine','Kudüs','Taif']],
  ['İslam\'ın şartları kaç tanedir?','5',['4','6','7']],
  ['İmanın şartları kaç tanedir?','6',['4','5','7']],
  ['Ramazan ayının sonunda kutlanan bayram hangisidir?','Ramazan Bayramı',['Kurban Bayramı','Cumhuriyet Bayramı','Zafer Bayramı']],
  ['Hac ibadeti sırasında kutlanan bayram hangisidir?','Kurban Bayramı',['Ramazan Bayramı','Cumhuriyet Bayramı','Zafer Bayramı']],
  ['İslam\'ın ilk halifesi kimdir?','Hz. Ebubekir',['Hz. Ömer','Hz. Osman','Hz. Ali']],
  ['Müslümanlar hac ibadetini hangi şehirde yapar?','Mekke',['Medine','Kudüs','Bağdat']],
  ['Hz. Muhammed\'e ilk vahiy nerede gelmiştir?','Hira Mağarası',['Sevr Mağarası','Uhud Dağı','Arafat Dağı']],
  ['Hz. Muhammed 622 yılında Mekke\'den hangi şehre hicret etmiştir?','Medine',['Kudüs','Taif','Şam']],
  ['İmanın şartlarından biri hangisidir?','Meleklere inanmak',['Namaz kılmak','Oruç tutmak','Zekât vermek']],
  ['İslam\'ın şartlarından biri hangisidir?','Zekât vermek',['Meleklere inanmak','Ahirete inanmak','Kadere inanmak']],
  ['Hz. Muhammed\'in annesinin adı nedir?','Hz. Âmine',['Hz. Hatice','Hz. Fatıma','Hz. Ayşe']],
  ['Hz. Muhammed\'in ilk eşi kimdir?','Hz. Hatice',['Hz. Âmine','Hz. Fatıma','Hz. Ayşe']],
  ['Hz. Muhammed\'in dedesinin adı nedir?','Abdülmuttalip',['Ebu Talib','Ebu Leheb','Hz. Hamza']],
  ['Dedesinin vefatından sonra Hz. Muhammed\'i yanına alan amcası kimdir?','Ebu Talib',['Ebu Leheb','Hz. Hamza','Abdülmuttalip']],
  ['Hz. Muhammed\'in sütannesi kimdir?','Halime',['Hz. Âmine','Hz. Hatice','Hz. Fatıma']],
  ['Kur\'an-ı Kerim\'in ilk suresi hangisidir?','Fatiha',['Bakara','İhlas','Yasin']],
  ['Kur\'an-ı Kerim\'de kaç sure vardır?','114',['99','110','120']],
  ['Kur\'an-ı Kerim\'in en uzun suresi hangisidir?','Bakara',['Fatiha','Yasin','Kevser']],
  ['Kur\'an-ı Kerim\'in en kısa suresi hangisidir?','Kevser',['Bakara','Yasin','Fatiha']],
  ['Hac ibadeti hangi ayda yapılır?','Zilhicce',['Ramazan','Muharrem','Recep']],
  ['İslam\'ın ikinci halifesi kimdir?','Hz. Ömer',['Hz. Ebubekir','Hz. Osman','Hz. Ali']],
  ['İslam\'ın üçüncü halifesi kimdir?','Hz. Osman',['Hz. Ebubekir','Hz. Ömer','Hz. Ali']],
  ['İslam\'ın dördüncü halifesi kimdir?','Hz. Ali',['Hz. Ebubekir','Hz. Ömer','Hz. Osman']]];

/* ===================== PROSEDÜREL ÜRETİCİLER ===================== */
// Coğrafya ortak soru türleri
const _baskent = d => { const g=_pick(_kat(GEO,d)); return _q(`${g[0]} ülkesinin başkenti neresidir?`, g[1], GEO.map(x=>x[1])); };
const _baskentUlke = d => { const g=_pick(_kat(GEO,d)); return _q(`${g[1]} hangi ülkenin başkentidir?`, g[0], GEO.map(x=>x[0])); };
const _ulkeKita = d => { const g=_pick(_kat(GEO,d).filter(x=>!IKI_KITA.has(x[0]))); return _q(`${g[0]} hangi kıtada yer alır?`, g[2], CONTINENTS); };
const _baskentKita = d => { const g=_pick(_kat(GEO,d).filter(x=>!KITA_SINIRI.has(x[0]))); return _q(`${g[1]} hangi kıtadaki bir başkenttir?`, g[2], CONTINENTS); };
// Fen: F = m·a (dört farklı seçenek; m = a olsa da tekrar yok)
function _kuvvet(d){
  const m = _dz(d) >= 3 ? _rnd(5,12) : _rnd(2,6), a = _dz(d) >= 3 ? _rnd(3,9) : _rnd(2,5), F = m*a;
  const s = new Set([F]);
  [m+a, F+m, F-m].forEach(v => { if (v > 0 && s.size < 4) s.add(v); });
  for (let k = 1; s.size < 4; k++) s.add(F + k*a);
  const opts = _shuf([...s]).map(String);
  return { q:`F = m·a: kütle ${m} kg, ivme ${a} m/s² ise kuvvet kaç N?`, opts, ans: opts.indexOf(String(F)) };
}
const _gezegen = (d, lise) => { const i = _pick(_kat(PLANET_SIRA, d));
  return _q(`${lise ? 'Güneş sisteminde ' : ''}Güneş'e en yakın ${i === 1 ? '' : i + '. '}gezegen hangisidir?`, PLANETS[i-1], PLANETS); };
const _organ = (d, gorev) => { const o=_pick(_kat(FEN_ORGAN,d));
  return gorev ? _q(`${o[0]} adlı organımızın görevi nedir?`, o[1], FEN_ORGAN.map(x=>x[1]))
               : _qx(`Hangi organımız ${o[1]}?`, o[0], FEN_ORGAN.map(x=>x[0]), o[2]); };
// Tarih ortak soru türleri
const _yil = (d, ne) => { const h=_pick(_kat(HIST,d)); return _q(`${h[0]} ${ne} ${h[2] || 'gerçekleşmiştir'}?`, h[1], HIST.map(x=>x[1])); };
const _kim = (d, onEk) => { const w=_pick(_kat(HIST_WHO,d)); return _q(`${onEk}${w[0]} kimdir?`, w[1], HIST_WHO.map(x=>x[1])); };
const _bilgi = (havuz, d) => { const f=_pick(_kat(havuz,d)); return _q(f[0], f[1], f[2]); };
const _din = d => _bilgi(DIN, d);

const SUBJGEN = {
 ing: {
  ilk: d => {
    const t = _tur(d, [[1,2],[1,4],[2,4],[2,3]]);
    if (t===0){ const n=_pick(_kat(EN_NUM,d)); return _q(`"${n[0]}" sayısı kaçtır?`, n[1], EN_NUM.map(x=>x[1])); }
    if (t===1){ const w=_pick(_kat(EN_WORDS,d)); return _q(`"${w[0]}" kelimesinin Türkçesi nedir?`, w[1], EN_WORDS.map(x=>x[1])); }
    if (t===2){ const w=_pick(_kat(EN_WORDS,d)); return _q(`"${w[1]}" kelimesinin İngilizcesi nedir?`, w[0], EN_WORDS.map(x=>x[0])); }
    const day=_pick(EN_DAYS); return _q(`"${day[0]}" hangi gündür?`, day[1], EN_DAYS.map(x=>x[1]));
  },
  orta: d => {
    const t = _tur(d, [[1,2],[1,4],[2,4],[3,4]]);
    if (t===0){ const s=_pick(EN_BE); return _q(`"${s[0]} ___ ${s[2]}." boşluğa ne gelir?`, s[1], ['am','is','are','be']); }
    if (t===1){ const w=_pick(_kat(EN_WORDS,d)); return _q(`"${w[1]}" kelimesinin İngilizcesi nedir?`, w[0], EN_WORDS.map(x=>x[0])); }
    if (t===2){ const p=_pick(_kat(EN_ANT,d)); return _zitQ(`"${p[0]}" kelimesinin zıt anlamlısı (opposite) nedir?`, p, EN_ANT, {}); }
    const p=_pick(_kat(EN_PAST,d)); return _q(`"${p[0]}" fiilinin ikinci hali (Past) nedir?`, p[1], EN_PAST.map(x=>x[1]).concat(['goed','eated','runned']));
  },
  lise: d => {
    const t = _tur(d, [[1,2],[1,3],[2,4],[3,4],[1,4]]);
    if (t===0){ const c=_pick(_kat(EN_COMP,d)); return _q(`Karşılaştırma (comparative): "${c[0]}" → ?`, c[1], EN_COMP.map(x=>x[1]).concat(['more big','gooder'])); }
    if (t===1){ const p=_pick(_kat(EN_ANT,d)); return _zitQ(`"${p[0]}" kelimesinin zıt anlamlısı nedir?`, p, EN_ANT, {}); }
    if (t===2){ const p=_pick(_kat(EN_PAST,d)); return _q(`Past Simple: "${p[0]}" fiilinin geçmiş hali nedir?`, p[1], EN_PAST.map(x=>x[1]).concat(['goed','seed','taked'])); }
    if (t===3){ const v=_pick(_kat(EN_V3,d)); return _q(`Present Perfect: "I have ___" → "${v[0]}" fiilinin 3. hali?`, v[1], EN_V3.map(x=>x[1])); }
    const w=_pick(_kat(EN_WORDS,d)); return _q(`"${w[1]}" sözcüğünün İngilizce karşılığı nedir?`, w[0], EN_WORDS.map(x=>x[0]));
  },
 },
 cog: {
  orta: d => {
    const t = _tur(d, [[1,4],[1,3],[2,4]]);
    if (t===0) return _baskent(d);
    if (t===1) return _ulkeKita(d);
    return _baskentUlke(d);
  },
  lise: d => {
    const t = _tur(d, [[1,4],[1,2],[2,4],[3,4]]);
    if (t===0) return _baskent(d);
    if (t===1) return _ulkeKita(d);
    if (t===2) return _baskentKita(d);
    return _baskentUlke(d);
  },
 },
 tur: {
  ilk: d => {
    const t = _tur(d, [[1,3],[1,4],[2,4]]);
    if (t===0){ const w=_pick(_kat(TR_SYLL,d));
      const syl = (w.match(/[aeıioöuüâî]/gi)||[]).length;
      return _q(`"${w}" kelimesi kaç hecelidir?`, String(syl), ['1','2','3','4','5','6']); }
    if (t===1){ const p=_pick(_kat(TR_ANT,d)); return _zitQ(`"${p[0]}" kelimesinin zıt anlamlısı nedir?`, p, TR_ANT, _ES_GRUP); }
    const p=_pick(_kat(TR_SYN,d)); return _esQ(`"${p[0]}" kelimesinin eş anlamlısı nedir?`, p, TR_SYN, _ES_GRUP);
  },
  orta: d => {
    const t = _tur(d, [[1,2],[1,4],[2,3],[3,4]]);
    if (t===0){ const n=_pick(TR_NOUNS); return _q(`"${n}" sözcüğünün türü nedir?`, 'İsim', ['İsim','Sıfat','Fiil','Zarf','Edat']); }
    if (t===1){ const p=_pick(_kat(TR_ANT,d)); return _zitQ(`"${p[0]}" sözcüğünün karşıt (zıt) anlamlısı hangisidir?`, p, TR_ANT, _ES_GRUP); }
    if (t===2){ const n=_pick(TR_NOUNS), a=_pick(TR_ADJ); return _q(`"${a} ${n}" tamlamasında "${a}" sözcüğünün türü nedir?`, 'Sıfat', ['İsim','Sıfat','Fiil','Zarf','Zamir']); }
    const p=_pick(_kat(TR_SYN,d)); return _esQ(`"${p[0]}" sözcüğünün eş anlamlısı hangisidir?`, p, TR_SYN, _ES_GRUP);
  },
  lise: d => {
    const t = _tur(d, [[1,2],[1,4],[2,4]]);
    if (t===0){ const v=_pick(TR_VERB); return _q(`"${v}" sözcüğü hangi tür sözcüktür?`, 'Fiil', ['İsim','Sıfat','Fiil','Zarf','Bağlaç']); }
    if (t===1){ const p=_pick(_kat(TR_ANT,d)); return _zitQ(`"${p[0]}" sözcüğünün karşıt anlamlısı nedir?`, p, TR_ANT, _ES_GRUP); }
    const p=_pick(_kat(TR_SYN,d)); return _esQ(`"${p[0]}" sözcüğünün eş anlamlısı nedir?`, p, TR_SYN, _ES_GRUP);
  },
 },
 fen: {
  ilk: d => {
    const t = _tur(d, [[1,4],[2,4],[2,4],[1,2],[1,2],[1,4]]);   // madde hâli sorusu (4) kolay konu: Etek–Yamaç
    if (t===0) return _organ(d, false);
    if (t===1) return _organ(d, true);
    if (t===2){ const s=_pick(FEN_STATE.slice(0,4)); return _q(`Maddenin ${s[1]} geçmesine ne denir?`, s[0], FEN_STATE.map(x=>x[0])); }
    if (t===3){ const u=_pick(DUYU); return _q(`${u[0]} duyusu hangi organımızla ilgilidir?`, u[1], DUYU.map(x=>x[1])); }
    if (t===4){ const h=_pick(_kat(MADDE_HAL,d));   // "Hangisi sıvıdır?" — aynı hâldeki diğer maddeler çeldirici olmaz
      return _qx(`Hangisi ${{Katı:'katı',Sıvı:'sıvı',Gaz:'gaz'}[h[1]]} hâldedir?`, h[0], MADDE_HAL.map(x=>x[0]),
                 MADDE_HAL.filter(x=>x[1]===h[1]).map(x=>x[0])); }
    return _bilgi(FEN_BILGI_ILK, d);
  },
  orta: d => {
    const t = _tur(d, [[1,2],[1,3],[2,4],[1,4],[1,4]]);
    if (t===0) return _gezegen(d, false);
    if (t===1){ const s=_pick(_kat(FEN_STATE,d)); return _q(`"${s[0]}" olayında madde nasıl hâl değiştirir?`, s[1], FEN_STATE.map(x=>x[1])); }
    if (t===2){ const u=_pick(_kat(FEN_UNITS,d)); return _q(`${u[0]} büyüklüğünün birimi nedir?`, u[1], FEN_UNITS.map(x=>x[1])); }
    if (t===3){ const e=_pick(_kat(FEN_ELEM,d)); return _q(`${e[0]} elementinin sembolü nedir?`, e[1], FEN_ELEM.map(x=>x[1])); }
    return _bilgi(FEN_BILGI_ORTA, d);
  },
  lise: d => {
    const t = _tur(d, [[1,2],[1,3],[2,4],[1,4],[1,4]]);
    if (t===0) return _gezegen(d, true);
    if (t===1) return _kuvvet(d);
    if (t===2){ const u=_pick(_kat(FEN_SI,d)); return _q(`${u[0]} büyüklüğünün SI birimi nedir?`, u[1], FEN_SI.map(x=>x[1])); }
    if (t===3){ const e=_pick(_kat(FEN_ELEM,d)); return _q(`"${e[1]}" sembolü hangi elementi gösterir?`, e[0], FEN_ELEM.map(x=>x[0])); }
    return _bilgi(FEN_BILGI_LISE, d);
  },
 },
 sos: {
  ilk: d => {
    const t = _tur(d, [[1,2],[1,3],[1,1],[2,3],[2,4],[3,4],[3,4],[4,4]]);
    if (t===0){ const i=_rnd(0,6); return _q(`Haftanın ${i+1}. günü hangisidir?`, GUNLER[i], GUNLER); }
    if (t===1){ const i=_rnd(0,6);
      return _rnd(0,1) ? _q(`${GUN_DAN[i]} sonra hangi gün gelir?`, GUNLER[(i+1)%7], GUNLER)
                       : _q(`${GUN_DAN[i]} önce hangi gün gelir?`, GUNLER[(i+6)%7], GUNLER); }
    if (t===2){ const r=_pick(TRAFIK); return _q(`Trafik ışığında ${r[0]} ışık ne demektir?`, r[1], ['Dur','Hazırlan','Geç','Koş']); }
    if (t===3){ const i=_rnd(0,11); return _q(`Yılın ${i+1}. ayı hangisidir?`, AYLAR[i], AYLAR); }
    if (t===4){ const i=_rnd(0,11); return _q(`${AY_DAN[i]} sonra hangi ay gelir?`, AYLAR[(i+1)%12], AYLAR); }
    if (t===5){ const i=_rnd(0,11); return _q(`${AYLAR[i]} ayı hangi mevsimdedir?`, MEVSIM[i], ['İlkbahar','Yaz','Sonbahar','Kış']); }
    if (t===6){ const b=_pick(BAYRAMLAR);
      return _rnd(0,1) ? _q(`${b[0]} hangi bayramdır?`, b[1], BAYRAMLAR.map(x=>x[1]))
                       : _q(`${b[1]} hangi tarihte kutlanır?`, b[0], BAYRAMLAR.map(x=>x[0])); }
    const w=_pick(HIST_WHO.slice(0,4)); return _q(`${w[0]} kimdir?`, w[1], HIST_WHO.map(x=>x[1]));
  },
  orta: d => (_rnd(0,1) ? _yil(d, 'hangi yıl') : _kim(d, '')),
  lise: d => (_rnd(0,1) ? _yil(d, 'hangi yılda') : _kim(d, 'Tarihte ')),
 },
 din: {
  orta: d => _din(d),
  lise: d => _din(d),
 },
};
