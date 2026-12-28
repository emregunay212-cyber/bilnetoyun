/* ============================================
   KELİMELİK — Sözlük
   Üç dosya birlikte yüklenir (biri bile inmezse sözlük "yüklenmedi" sayılır):
     words.txt   geçerli sözcükler, satır başına bir BÜYÜK harfli sözcük (kök: TDK imla kılavuzu,
                 CanNuhlar/Turkce-Kelime-Listesi; elden geçirildi, şapkalı harfler düzeltildi)
     yaygin.txt  8-10 yaşın bildiği yaygın sözcükler: robot ve öneri YALNIZ bunlardan oynar
     suzgec.txt  çocuğa uygun olmayan sözcüklerin 30 bitlik özetleri. Sözcüklerin kendisi depoda
                 düz yazı olarak DURMAZ; ekleme ve çıkarma da özet üzerinden yapılır.
   Çekimli sözcük (evler, kitabı, geldim) listede yoktur: kök bulunur, kalan kısım ek dizilişine,
   ünlü uyumuna ve ünsüz değişimine göre denetlenir (KEDİLAR, KİTAB, MASADEN reddedilir).

   Kullanım (oyunda da ana sayfada da aynı):
     await KelimelikDict.load()              → true: üç dosya da indi
     KelimelikDict.isValid('kitabı')         → çocuk yazarsa geçerli mi (çekimli biçim de geçer)
     KelimelikDict.gosterilebilir('kedi')    → yabancı bir çocuğa gösterilebilir mi: İZİNLİ LİSTE. Yalnız
                                               words.txt'de yalın duran ve süzgeçte olmayan sözcük geçer;
                                               çekimli biçim (KEDİLER, GELDİM) masum da olsa geçmez
   ============================================ */
const KelimelikDict = (() => {
  // Liste inene kadar geçerli olan birkaç sözcük (yalnız birebir; ek denetimi liste inince başlar)
  const YEDEK = ['AT','EV','EL','SU','AY','UN','OT','GÜL','GÖZ','KOL','KAR','KUM','TAŞ','DAĞ','GÖL',
    'SÜT','BAL','YAĞ','TUZ','BUZ','YOL','TOP','NAR','KEDİ','OKUL','MASA','KAPI','ELMA','ÇİÇEK','AĞAÇ',
    'ORMAN','DENİZ','GÜNEŞ','KALEM','KİTAP','OYUN','ARABA','EKMEK','ŞEKER','KUŞ','BALIK','ANNE','BABA',
    'ÇOCUK','MAVİ','SARI','YEŞİL','BÜYÜK','KÜÇÜK','GÜZEL','YENİ','ESKİ','MUTLU','DİL'];
  const SURUM = '6';
  const kume = (yazi) => new Set(yazi.trim().split(/\s+/));

  let SET = new Set(YEDEK), YAYGIN = new Set(YEDEK), FIIL = new Set();
  let YASAK_AD = new Set(), YASAK_FIIL = new Set(), GIZLI = new Set();
  let loaded = false, loading = null;

  // ── Kök bilgisi ────────────────────────────────────────────
  // Son ünlüsü kalın olduğu hâlde ince ek alanlar: SAATLER, GOLLER, KALBİM
  const INCE = kume(`AHVAL AKTÜERYAL ALELUSUL ALKOL ALVEOL AMİRAL ANORMAL ANTİVİRAL ASOSYAL ASTROPİKAL ATONAL AZOL
    BANAL BANDROL BARKAROL BAŞROL BEMOL BENZOL BERKEMAL BİYOMEDİKAL CELAL CEMAL CEVVAL CİDAL CİHANŞÜMUL
    DESİMAL DİALKOL DİJİTAL DİYAGONAL DİYASTOL EFDAL EKVATORAL EMSAL EMVAL ETANOL ETFAL FAAL FAUL FEDERAL
    FELDMAREŞAL FENOL FENOMENAL FEODAL FORMOL FİNAL FİSKAL GAYRİMAKUL GAYRİMENKUL GENERAL GLOBAL GLİKOL GOL
    GRAMATİKAL HAL HAYAL HELAL HOL HORMONAL HÜSNÜKABUL HİDROTERMAL HİLAL JEOTERMAL JUL JURNAL KABUL KAPİTAL
    KARDİNAL KEMAL KOLESTEROL KONTROL KORAMİRAL KORGENERAL KRİSTAL KİLOJUL LEGAL LOKAL LİBERAL MAHAL MAHLUL
    MAHSUL MAKBUL MAKSİMAL MAKTUL MAKUL MALUL MAMUL MAREŞAL MARJİNAL MEAL MECAL MEBZUL MEDLUL MEDİKAL MEFUL
    MEGAPOL MELAL MELUL MENKUL MENTOL MESUL METAL METHAL MEYYAL MEÇHUL MEŞGUL MONOPOL MORAL MUHAL MÜZİKAL
    MÜZİKHOL MİNERAL MİNİMAL MİSAL MİSKAL NAZAL NOMİNAL NORMAL NÜZUL OPTİMAL ORAMİRAL ORGENERAL ORYANTAL
    ORİJİNAL OTOKONTROL OVAL PASTORAL PETROL PROFİTEROL PROTOKOL RADİKAL RESMİKABUL RESUL ROL RİCAL SANTRAL
    SEMBOL SENDİKAL SEYYAL SOSYAL SPESİYAL STEROL SUAL SUKUTUHAYAL SUİSTİMAL SİNYAL SİSTOL TERGAL TERMAL
    TERMİNAL TOTAL TROL TROPİKAL TUĞAMİRAL TUĞGENERAL TÜMAMİRAL TÜMGENERAL TİMSAL USUL VEBAL VOKAL VUSUL
    VİRAL VİSAL VİSAMİRAL ZEVAL ZÜHAL ZÜLAL ÜNİVERSAL İCMAL İDEAL İDOL İHLAL İHMAL İHTİLAL İHTİMAL İKBAL
    İKMAL İLLEGAL İLMİHAL İMAL İNFİAL İNTİKAL İPTAL İRTİHAL İSHAL İSTİHSAL İSTİKBAL İSTİKLAL İSTİMAL İTHAL
    İTİDAL İŞGAL ŞAKUL ŞEVVAL ŞÜMUL ŞİMAL ARZUHAL HASBİHAL
    BELAGAT BERAAT CEMAAT CERAHAT DEFAAT DİKKAT FERAGAT FESAHAT HAKİKAT HAMAKAT HAZAKAT İSTİRAHAT İTAAT
    KABAHAT KANAAT KIRAAT LÜGAT LİYAKAT MENFAAT MEŞAKKAT MUVAFAKAT MUVAKKAT MÜLAKAT MÜRACAAT NASİHAT REFAKAT
    RİKKAT SAAT SADAKAT SARAHAT SEFAHAT SEMAHAT SEYAHAT SIHHAT SÜRAT TAAT TABAAT TABİAT TAKAT VAAT ZİRAAT
    ŞECAAT ŞEFAAT ŞEFKAT ŞENAAT HARF HARP KALP HAD İDRAK İŞTİRAK HELAK`);
  // İki söyleyişi de yaygın olanlar: ikisi de geçer
  const IKILI = kume(`FUTBOL BASKETBOL VOLEYBOL HENTBOL BEYZBOL KONSOL PARABOL HİPERBOL FESTİVAL SPİRAL MATERYAL
    KATEDRAL KARNAVAL PEDAL PORTAL SKANDAL RESİTAL ORAL KORAL İNTEGRAL ŞARAMPOL ETOL EKOL KARTPOSTAL AKROPOL
    METROPOL KOLONYAL DARP GARP SARF GOLF EMLAK TARİKAT ŞERİAT ZANAAT MASLAHAT MUTABAKAT BİAT SEBAT FITRAT BİDAT`);
  // Ünlüyle başlayan ek gelince orta ünlüsü düşenler: BURNU, ŞEHRİ, KAYBI
  const DUSEN = kume(`AĞIZ AHİT AKIL AKİS AKİT ALIN ASIL ASIR AZİM BAĞIR BAHİS BATIN BEYİN BOYUN BÖĞÜR BURUN CEBİR
    CEZİR CİSİM DEVİR ECİR EMİR FASIL FECİR FESİH FETİH FİKİR GENİZ GÖĞÜS GÖNÜL HACİM HAPİS HASIM HAYIR HAZIM
    HIŞIM HÜKÜM HÜZÜN İLİM İSİM İZİN KABİR KADİR KAHIR KARIN KASIR KASIT KAVİM KAYIP KAYIT KESİR KEŞİF
    KEYİF KISIM KİBİR KOYUN KUTUP KÜFÜR LÜTUF METİN MİSİL MÜHÜR NABIZ NAKİL NAKİT NAKIŞ NAZIM NEFİS NEHİR NESİL
    NESİR NEŞİR NUTUK OĞUL OMUZ ÖMÜR ÖZÜR RAHİM RESİM RİTİM SABIR SATIH SEYİR SİHİR ŞAHIS ŞEHİR ŞEKİL ŞÜKÜR
    TAVIR UFUK VAHİY VAKİT VASIF VEHİM VEZİN ZEHİR ZİHİN ZULÜM KERPETEN`);
  // ... bunların düşmemiş hâli de olur (KOYUNU / KOYNU)
  const DUSEBILIR = kume('KOYUN KARIN NAZIM RAHİM METİN ALIN ASIL NAKİL BATIN KADİR RİTİM BAĞIR HAYIR SEYİR DEVİR');
  // Ünlüyle başlayan ek gelince son ünsüzü ikileşenler: HAKKI, SIRRI, TIBBI
  const IKIZ = { HAK: 'HAKK', HİS: 'HİSS', SIR: 'SIRR', HAT: 'HATT', ZAM: 'ZAMM', AF: 'AFF', TIP: 'TIBB', ZIT: 'ZIDD',
    ŞIK: 'ŞIKK', ÜS: 'ÜSS', HAD: 'HADD', RET: 'REDD', CET: 'CEDD', FEN: 'FENN', ZAN: 'ZANN', HAC: 'HACC', HAZ: 'HAZZ',
    MAHAL: 'MAHALL', ŞER: 'ŞERR', HAS: 'HASS', RAB: 'RABB', MED: 'MEDD', SET: 'SEDD', MÜSTAHAK: 'MÜSTAHAKK' };
  const IKIZ_OLABILIR = kume('SIR SET HAS ŞER');
  // Tek heceli olup yumuşayanlar (KAP → KABI) ve sonu T olup yumuşayanlar (KANAT → KANADI)
  const TEK_YUMUSAR = kume(`KAP DİP KALP CEP HARP GARP DARP CELP GASP GRUP UÇ TAÇ GÜÇ BORÇ GENÇ HARÇ BURÇ TUNÇ HINÇ
    FELÇ ÖÇ VİNÇ DİNÇ GÖK ÇOK YOK RENK DENK CENK DÖRT KURT YURT DERT TAT CİLT FERT MERT KÜRT BUT FENT BENT LORT`);
  const T_YUMUSAR = kume(`KANAT ARMUT BULUT UMUT YOĞURT YİĞİT ÖĞÜT SÖĞÜT KİLİT SENET KAĞIT ÜMİT ŞERİT GEÇİT ŞAHİT MESCİT
    METOT AKORT BERBAT CELLAT CİHAT CÖMERT DAMAT EVLAT FESAT FERYAT HAYDUT HUDUT HASAT İCAT İMDAT İNAT İKTİSAT İTİMAT
    LACİVERT MEVCUT MABET MAKSAT MABUT MESUT MEVLİT MÜRİT MÜCAHİT MURAT MUCİT NOHUT PALAMUT POLAT SERHAT ŞEHİT TAAHHÜT
    TAKLİT TECRİT TEHDİT TEREDDÜT TENKİT TEYİT ÜSTAT VÜCUT ZÜMRÜT ZÜĞÜRT AĞIT BOZKURT ÇEŞİT ÇİVİT CİRİT AVURT HAMUT
    KİREMİT LAHİT NAMERT SİMİT SEYİT VAAT KÖŞEBENT LEVENT KEMENT DERBENT TÜLBENT İRŞAT İTİKAT İSTİDAT İSNAT İTTİHAT
    İSTİBDAT İÇTİHAT EBAT ECDAT MİLAT MİAT TEZAT BAĞDAT TOKAT HASET CESET EBET VELET MÜNKİT DÖRT KURT YURT DERT
    TAT CİLT FERT MERT KÜRT BUT FENT BENT LORT SERT ADET IRGAT NALBANT TABUT ÇİĞİT KARAKURT AKSÖĞÜT KARADUT`);
  // Yumuşasa da yumuşamasa da olanlar
  const YUMUSAYABILIR = kume(`ADET IRGAT NALBANT TABUT SERT KULP GRİP SUPAP İLGİNÇ SANDVİÇ AŞIK LİRİK GOTİK TUNÇ TAT GASP
    MERT KARADUT DİNÇ BULUT TOKAT KİREMİT ZÜMRÜT PALAMUT AKORT POLAT CÖMERT HASET`);
  // Çok heceli olduğu hâlde yumuşamayanlar: HUKUKU, MERAKI
  const YUMUSAMAZ = kume(`HUKUK AHLAK MERAK EVRAK İDRAK İŞTİRAK İTTİFAK İNFİLAK EMLAK HELAK TASDİK TETKİK TAHKİK TEŞVİK TEBRİK
    TEDARİK TAHRİK TAFRİK TATBİK TEVFİK İSTİMLAK İRTİFAK İLHAK İMSAK İSTİHKAK İŞTİYAK İNTİBAK NİFAK MİSAK MUTLAK AFAK
    ERZAK ŞERİK REFİK MUVAFFAK SADIK SABIK MÜNAFIK LAYIK ANTİK KETÇAP OTOSTOP GALOÇ TİRYAK MÜŞTAK ŞEFİK TAHAKKUK
    MÜSTAHAK`);
  // Yalnız fiil listesinde görünen (…MAK/…MEK) ama aynı zamanda ad ya da sıfat olanlar: ad eki de alır
  const HEM_AD = kume(`ACI ADA AH AK AKIŞ AKTAR AL ALIN AN ARA ARDIL ART AS ASIL AT ATA AY AYIK AZ AÇ AĞ AĞRI AŞ BAĞDA BAKIŞ BAN
    BARIŞ BAY BAŞ BEZ BEZE BİLET BİLİŞ BİN BİT BOYA BOZ BUN BÜK BÜKÜN BÜYÜ DAL DAMLA DENET DEVİR DİK DİL DİN DİZ DOKU DON
    DUY DÖNEN DÖNÜŞ DÖVÜŞ DÜZ DÜŞ EK EKŞİ EL ER ERGİ ERİN ES ESER ESKİ ESİR ET ETKİ EŞ FIKRA GELİN GENEL GEREK GEÇ GEÇİŞ GÖNDER
    GÖRÜŞ GÖZE GÖÇ GÖÇER GÜL GÜREŞ GÜVEN GİDER GİRİŞ HAMLA HASRET HAYRET KALIN KAN KANAT KANIK KAP KAPAN KAR KARA KARAR KARGI KARI
    KARIK KARIN KARIŞ KARTAL KAS KAT KAYIT KAYNAŞ KAZ KAZAN KAZI KAÇ KEP KESİN KIL KINA KIR KIRK KIZ KIZIL KOCA KOK KONUŞ KORU KOÇ
    KOŞUL KUR KURU KÖHNE KÜRE KÜS KÜTLE ON ONAR OTA OY OYDAŞ PAR PUS PUSULA SAL SAN SANCI SAP SAV SAVAŞ SAY SAÇ SAĞ SER SIK SIVA
    SIĞ SİN SOL SORU SOY SU SÜRÜ SÜS TAK TANI TANIŞ TAT TAVLA TAŞ TAŞIT TEPKİ TIK TOK TOZ TÜY TÜN ULU UT UÇ UÇUŞ VAR YABANSI YAKIN
    YALAN YAMA YAMAN YAN YAR YARA YARIŞ YAS YASA YAT YAY YAYLA YAZ YAĞ YAŞ YAŞAR YEL YEN YER YIL YOL YON YOĞURT YÜZ ÇAKIL ÇALAR
    ÇAP ÇAT ÇAĞ ÇEK ÇEKİŞ ÇIKAR ÇIKIŞ ÇİLE ÇİM ÇİSE ÇİT ÖLÇER ÖYKÜN ÖZE ÖZEN ÖĞÜR ÖĞÜT ÜSTEN ÜVEY İL İN İT İÇ ŞİŞ PARMAK
    KAYNA ÖKSE KANIK KAKIŞ SALKI AKIT TAVLA TABAN YABAN BELİT GÜLÜŞ OTURUŞ VURUŞ GELİŞ GİDİŞ BİTİŞ`);
  // …MAK/…MEK listede başka sözcük olduğu için fiil sanılanlar (PAR-MAK, IR-MAK, DA-MAK)
  const FIIL_DEGIL = kume(`DA PAR IR SU ÇO TOK YA HA RA SO PO TE MA SI SÜ Çİ TO TA ALTIPAR BEŞPAR BAŞPAR BAŞYE MO KEP KOK
    KAÇA MERCİ YAŞ BAŞ EL`);
  // Mastar gibi görünen ama ad olarak her eki alanlar (öbür mastarlar yalnız GELMEKTE, GELMEKLE gibi çekilir)
  const AD_MASTAR = kume('EKMEK YEMEK ÇAKMAK KAYMAK İLMEK OYMAK');
  // -LA fiilinin geniş zaman çoğulu, adın iki kez çoğul yapılmış hâliyle aynı yazılanlar: ÇOCUKLARLAR yanlış sayılır
  const COGUL_SANILAN = kume(`ÇOCUKLA KÖPEKLE BİZLE ARILA YOLCULA YABANCILA KONUKLA YILDIZLA YILLA AYLA KABAKLA BURUNLA OĞLAKLA
    BUZAĞILA TÜRKÜLE EVETLE FISTIKLA PALAMUTLA LİMONLA AHARLA`);
  // Ek alınca T'si yumuşayan fiiller (GİDİYOR, EDER) ve tek heceli olup -IR alanlar (GELİR)
  const FIIL_YUMUSAR = kume(`GİT ET GÜT TAT DİT AFFET ADDET AHDET AHZET AKDET AKSET ATFET AZLET AZMET BAHSET BAHŞET BUĞZET CEBRET CEHDET CELBET
    CEMET CEVRET CEZBET DAHLET DARBET DEFET DEFNET DEHLET DERCET DERKET DEVRET EMRET FARKET FASLET FEHMET FESHET FETHET
    GADRET GASBET GASLET GUSLET HACCET HACZET HAKKET HALLET HAMDET HAMLET HAPSET HAPTET HARCET HASRET HATMET HAYRET
    HAZFET HAZMET HAZZET HIFZET HÜKMET HİCVET HİSSET KAHRET KASTET KATET KAVLET KAYBET KAYDET KESBET KEYFET KEŞFET
    KÜFRET LAĞVET LEFFET LÜTFET MAHVET MASSET MENET METHET MEYLET MEZCET NAKLET NAKZET NAKŞET NASBET NAZMET NEFYET
    NEZRET NEŞRET RAPTET REDDET REFET REKZET RESMET SABRET SARFET SELBET SERDET SETRET SEYRET SIRRET TABET TARDET TAYYET
    TERKET VADET VAKFET VAZET VEHMET ZAMMET ZANNET ZEHRET ZEMMET ZULMET ZİKRET ŞAKKET ŞÜKRET`);
  const GENIS_IR = kume('AL BİL BUL DUR GEL GÖR KAL OL ÖL VAR VER VUR SAN');
  // Kurala uymayan zamir ve belirteç biçimleri
  const KURALSIZ = kume(`O ONU ONA ONDA ONDAN ONUN ONLAR ONLARI ONLARA ONLARDA ONLARDAN ONLARIN ONUNLA ONLARLA ONCA ONSUZ ONLARSIZ BUNLARSIZ
    BU BUNU BUNA BUNDA BUNDAN BUNUN BUNLAR BUNLARI BUNLARA BUNLARDA BUNLARDAN BUNLARIN BUNUNLA BUNLARLA BUNCA
    ŞU ŞUNU ŞUNA ŞUNDA ŞUNDAN ŞUNUN ŞUNLAR ŞUNLARI ŞUNLARA ŞUNLARDA ŞUNLARDAN ŞUNLARIN ŞUNUNLA ŞUNCA
    BEN BENİ BANA BENDE BENDEN BENİM BENİMLE BENİMKİ BENCE BENSİZ SEN SENİ SANA SENDE SENDEN SENİN SENİNLE SENİNKİ SENCE SENSİZ
    BİZ BİZİ BİZE BİZDE BİZDEN BİZİM BİZİMLE BİZİMKİ BİZCE BİZSİZ BİZLER SİZ SİZİ SİZE SİZDE SİZDEN SİZİN SİZİNLE SİZİNKİ SİZCE
    SİZSİZ SİZLER ONUNKİ ONLARINKİ KENDİM KENDİN KENDİSİ KENDİMİZ KENDİNİZ KENDİLERİ KENDİME KENDİNE KENDİNİ KENDİNDE
    KENDİNDEN KENDİSİNE KENDİSİNİ KENDİMİ KENDİMDEN KENDİMDE KENDİMİZE KENDİNİZE KENDİNCE KENDİLİĞİNDEN
    HEPSİ HEPSİNİ HEPSİNE HEPSİNDE HEPSİNDEN HEPSİNİN HEPİMİZ HEPİNİZ BİRİ BİRİNİ BİRİNE BİRİNDE BİRİNDEN BİRİNİN BİRİSİ
    HANGİSİ HANGİMİZ ÖTEKİ ÖBÜRÜ BAŞKASI KİMSE BURASI BURADA BURAYA BURADAN BURALAR BURALI ŞURASI ŞURADA ŞURAYA ŞURADAN
    ORASI ORADA ORAYA ORADAN ORALAR ORALI NEREDE NEREYE NEREDEN NERESİ NERELİ NERELER NEREYİ BURAYI ORAYI ŞURAYI
    DÜNKÜ BUGÜNKÜ YARINKİ SABAHKİ AKŞAMKİ ŞİMDİKİ SONRAKİ ÖNCEKİ GECEKİ DEMİNKİ İÇERİDE İÇERİYE DIŞARIDA DIŞARIYA
    YUKARIDA YUKARIYA AŞAĞIDA AŞAĞIYA İLERİDE İLERİYE GERİDE GERİYE`);
  // Kökü süzgeçte olan bir sözcüğün çekimine de benzeyen, ama günlük ve masum olan çekimler
  const MASUM = kume('BOĞAZLAR BOĞAZLARIM BOĞAZLARSA DÜDÜKLER DÜDÜKLERİM DÜDÜKLERSE ABLACIM ABLACIMA ABLACIMI ABLACIMIN ABLACIMLA');

  // ── Yazım ──────────────────────────────────────────────────
  const UNLU = /[AEIİOÖUÜ]/;
  const SAPKA = { 'Â': 'A', 'Ê': 'E', 'Î': 'İ', 'Ô': 'O', 'Û': 'U' };
  const INCELT = { A: 'E', I: 'İ', O: 'Ö', U: 'Ü' };
  const DAR = { A: 'I', I: 'I', O: 'U', U: 'U', E: 'İ', İ: 'İ', Ö: 'Ü', Ü: 'Ü' };
  const YUMUSAK = { P: 'B', Ç: 'C', T: 'D', K: 'Ğ', G: 'Ğ' };
  const SERT = { B: 'P', C: 'Ç', D: 'T', Ğ: 'KG', G: 'K' };

  function normalize(w) {
    return String(w || '').normalize('NFC').replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase()
      .replace(/[ÂÊÎÔÛ]/g, h => SAPKA[h]).replace(/[^A-ZÇĞİÖŞÜ]/g, '');
  }
  const unluMu = (h) => !!h && UNLU.test(h);
  function sonUnlu(s) {
    for (let i = s.length - 1; i >= 0; i--) if (unluMu(s[i])) return s[i];
    return 'E';
  }
  const tekHece = (s) => (s.match(/[AEIİOÖUÜ]/g) || []).length === 1;

  // 30 bitlik özet, 5 harf: FNV-1a + son karıştırma. Geri çevrilmez; yalnız "bu o mu" sorusuna yarar.
  const HARFLER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function ozet(sozcuk) {
    const s = 'bilnet:' + sozcuk;
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    h >>>= 2;
    let c = '';
    for (let i = 0; i < 5; i++) { c += HARFLER[h & 63]; h >>>= 6; }
    return c;
  }

  // ── Ek dizilişi ────────────────────────────────────────────
  // Küçük harfler: a = A/E, i = I/İ/U/Ü, d = D/T, c = C/Ç; baştaki y, s, n yalnız ünlüden sonra gelir,
  // baştaki ~ ise ardındaki i'yi ünlüden sonra düşürür. '>' ekten sonraki durum; ':V' yalnız ünlüyle,
  // ':C' yalnız ünsüzle başlayan ek alır. '!' durumunda sözcük bitemez.
  const KISI = 'M>SON N>SON K>SON NiZ>SON LaR>SON';
  const BILDIRME = 'ydi>GEC yMiŞ>MIS ySa>GEC diR>DIR yiM>SON SiN>SON yiZ>SON SiNiZ>SON yKEN>SON';
  const KISISIZ = 'ydi>GEC yMiŞ>MIS ySa>GEC diR>DIR yKEN>SON'; // yönelmeden sonra kişi eki yok: DAĞA-SIN denmez
  const HAL = 'yi>SON ya>YONA da>DA daN>YON niN>KI_ yLa>YON';
  const IYELIK = '~iM>IYE ~iN>IYE si>IYE3 ~iMiZ>IYE ~iNiZ>IYE';
  const AD = `LaR>COG ca>YON ${IYELIK} ${HAL} ${BILDIRME}`;
  const ORTAK = `di>GEC MiŞ>MIS_O yaCaK>ORT:C yaCaĞ>ORT:V yaN>ORT diK>ORT:C diĞ>ORT:V MaK>MST yiŞ>ORT yici>ORT SiN>SON SiNLaR>SON
    yiN>SON yiNiZ>SON ya>IST Sa>GEC MaLi>GER yiP>SON yaRaK>SON yiNCa>SON yiNCaYa>SON yaLi>SON MadaN>SON MaKSiZiN>SON`;
  const GENIS = 'iM>SON SiN>SON iZ>SON SiNiZ>SON LaR>COGF di>GEC MiŞ>MIS Sa>GEC KEN>SON diR>SON';
  const FIILE = `Ma>OLZ MiYOR>YOR yaMa>OLZ yaMiYOR>YOR yaBİL>FI ${ORTAK}`;
  const KUCUK = 'ciK>TURS:C ciĞ>TURS:V';
  const DURUM = {
    SON: '',
    // Yalın addan başlangıç. ADG: genel. -LİK burada yok; -LİK'li sözcükler listededir (KİTAPLIK), RENKLİK ise sözcük değil
    ADG: `Li>TUR SiZ>TUR ci>TUR ${KUCUK} ${AD}`,
    ADCI: `Li>TUR SiZ>TUR ${KUCUK} ${AD}`, // kök zaten -ci'li (YAZICI): ikinci -ci yok
    ADLI: `${KUCUK} ${AD}`,               // kök zaten -li/-siz'li (RENKLİ): ikinci -li, -siz, -ci yok
    MST: 'da>DA daN>YON yLa>YON ydi>SON yMiŞ>SON ySa>SON diR>SON', // mastar: GELMEKTE, GELMEKLE, GELMEKTİR
    ADK: `Li>TUR SiZ>TUR ci>TUR LiK>TURS:C LiĞ>TURS:V ${KUCUK} ${AD}`, // en geniş hâl: yalnız süzgeç araması kullanır
    TUR: `LiK>TURS:C LiĞ>TURS:V ${AD}`, TURS: AD, ORT: AD,
    COG: `iM>IYE iN>IYE i>IYE3 iMiZ>IYE iNiZ>IYE ca>YON ${HAL} ${BILDIRME}`,
    IYE: `${HAL} ca>YON ${BILDIRME}`, IYE3: `Ni>SON Na>YONA Nda>DA NdaN>YON NiN>KI_ Nca>YON yLa>YON ${BILDIRME}`,
    YON: BILDIRME, YONA: KISISIZ, DA: `Kİ>KI LaR>SON ${BILDIRME}`, KI_: `Kİ>KI ${BILDIRME}`,
    KI: `LaR>COG Ni>SON Na>YONA Nda>DA NdaN>YON NiN>YON yLa>YON ${BILDIRME}`,
    GEC: `${KISI} Ydi>GECK YSa>GECK`, GECK: KISI, DIR: 'LaR>SON',
    MIS: 'iM>SON SiN>SON iZ>SON SiNiZ>SON LaR>COGF Sa>GEC di>GEC', MIS_O: `${AD} iM>SON iZ>SON`,
    FA: `iYOR>YOR aR>GEN ${FIILE}`, FI: `iYOR>YOR iR>GEN ${FIILE}`, FU: `YOR>YOR R>GEN ${FIILE}`, FAE: `R>GEN ${FIILE}`,
    DARALAN: 'iYOR>YOR', DAR2: 'YOR>YOR',
    FY: 'aCaK>ORT:C aCaĞ>ORT:V aN>ORT iŞ>ORT ici>ORT a>IST aRaK>SON iNCa>SON iP>SON iN>SON iNiZ>SON aBİL>FI aMa>OLZ aMiYOR>YOR aLi>SON',
    YOR: GENIS, GEN: GENIS, COGF: 'di>GEC MiŞ>SON Sa>GEC KEN>SON diR>SON',
    OLZ: `Z>OLZG M>SON YiZ>SON ${ORTAK} ${AD}`, OLZG: 'SiN>SON SiNiZ>SON LaR>COGF di>GEC MiŞ>MIS Sa>GEC KEN>SON',
    IST: 'YiM>SON SiN>SON LiM>SON SiNiZ>SON LaR>SON Ydi>GEC', GER: `YiM>SON SiN>SON YiZ>SON SiNiZ>SON LaR>COGF ${BILDIRME}`,
  };
  for (const ad of Object.keys(DURUM)) {
    DURUM[ad] = DURUM[ad].trim() ? DURUM[ad].trim().split(/\s+/).map(t => {
      const [ek, git] = t.split('>'), [hedef, kosul] = git.split(':');
      return { ek, hedef, kosul: kosul || '' };
    }) : [];
  }

  // Şablondaki eki, önündeki parçanın son harfine ve son ünlüsüne göre yazar. Döner: [ek, yeni son ünlü]
  function ekYaz(onceki, unlu, sablon) {
    let c = '', v = unlu;
    const unluyle = unluMu(onceki);
    for (let i = 0; i < sablon.length; i++) {
      const h = sablon[i];
      if (i === 0 && (h === 'y' || h === 's' || h === 'n')) { if (unluyle) c += h.toUpperCase(); continue; }
      if (h === '~') { if (unluyle) i++; continue; }
      let y = h;
      if (h === 'a') y = 'AIOU'.includes(v) ? 'A' : 'E';
      else if (h === 'i') y = DAR[v];
      else if (h === 'd' || h === 'c') {
        const s = c ? c[c.length - 1] : onceki, sert = 'FSTKÇŞHP'.includes(s);
        y = h === 'd' ? (sert ? 'T' : 'D') : (sert ? 'Ç' : 'C');
      }
      if (unluMu(y)) v = y;
      c += y;
    }
    return [c, v];
  }
  function yuru(W, p, durum, kosul, v) {
    if (p === W.length) return kosul !== 'V';
    for (const g of DURUM[durum]) {
      const [ek, yeni] = ekYaz(W[p - 1], v, g.ek);
      if (!W.startsWith(ek, p)) continue;
      if (kosul && unluMu(ek[0]) !== (kosul === 'V')) continue;
      if (yuru(W, p + ek.length, g.hedef, g.kosul, yeni)) return true;
    }
    return false;
  }

  // ── Kök arama ──────────────────────────────────────────────
  const fiilMi = (k) => FIIL.has(k);
  const adMi = (k) => SET.has(k) && (!FIIL.has(k) || HEM_AD.has(k));
  // Kök hangi durumdan başlar: bir eki zaten almış kök aynı eki ikinci kez almaz
  const EKSIZ = kume('AVLU HAVLU AHALİ HAVALİ ELLİ TATLI İNCİ KEÇİ FIÇI'); // ekli gibi görünen yalın adlar: HAVLUSUZ, İNCİCİ olur
  function baslangic(kok) {
    if (EKSIZ.has(kok)) return 'ADG';
    // ÇALI, DELİ, KİLER ekli değil (ÇA, DE, Kİ kök sayılmaz); ünlüyle biten iki harfli tek kök SU: SULU, SULAR
    const govde = (n) => SET.has(kok.slice(0, -n)) && (kok.length > n + 2 || !unluMu(kok[1]) || kok.startsWith('SU'));
    if (/..S[IİUÜ]Z$/.test(kok) && SET.has(kok.slice(0, -3))) return 'ADLI'; // RENKSİZ
    if (/M[AE]K$/.test(kok)) return FIIL.has(kok.slice(0, -3)) && !AD_MASTAR.has(kok) ? 'MST' : 'ADG';
    if (/L[AE]R$/.test(kok) && govde(3)) return 'COG';                       // BÖCEKLER
    if (/L[IİUÜ]$/.test(kok) && govde(2)) return 'ADLI';                     // RENKLİ
    return /..[CÇ][IİUÜ]$/.test(kok) ? 'ADCI' : 'ADG';                       // YAZICI
  }
  function unluler(kok) { // kökün ek uyumunda kullanılacak son ünlüsü (iki söyleyişli köklerde iki tane)
    const v = sonUnlu(kok), ince = INCELT[v] || v;
    return INCE.has(kok) ? [ince] : IKILI.has(kok) ? [v, ince] : [v];
  }
  // Kök ünlüyle başlayan ek alınca değişmek zorunda mı (KİTAP → KİTABI)
  function degisir(kok) {
    if (DUSEN.has(kok)) return !DUSEBILIR.has(kok);
    if (IKIZ[kok]) return !IKIZ_OLABILIR.has(kok);
    if (kok === 'SU' || kok === 'NE' || YUMUSAYABILIR.has(kok)) return false;
    return yumusar(kok);
  }
  function yumusar(kok) {
    const son = kok[kok.length - 1], once = kok[kok.length - 2];
    if (!YUMUSAK[son]) return false;
    if (YUMUSAYABILIR.has(kok)) return true;
    if (son === 'T') return T_YUMUSAR.has(kok);
    if (son === 'G') return once === 'O' && !tekHece(kok);
    if (tekHece(kok)) return TEK_YUMUSAR.has(kok);
    if (YUMUSAMAZ.has(kok)) return false;
    return son !== 'K' || unluMu(once) || once === 'N';
  }
  const dusmus = {}; // BURN → BURUN
  for (const k of DUSEN) {
    const son = k[k.length - 1], d = k.slice(0, -2);
    for (const s of [son, YUMUSAK[son]]) if (s) (dusmus[d + s] = dusmus[d + s] || []).push(k);
  }
  const ikizler = {};
  for (const k of Object.keys(IKIZ)) ikizler[IKIZ[k]] = k;

  function yumusakKokler(S) { // S yumuşamış biçimse sözlükteki kökler
    const son = S[S.length - 1], c = [];
    if (son === 'G' && S[S.length - 2] !== 'N') return c;
    for (const h of SERT[son] || '') c.push(S.slice(0, -1) + h);
    return c;
  }

  // W'nin bütün çözümlemeleri için bak(kok, fiilMi) çağrılır; bak true dönerse arama biter.
  // ad(k)/fiil(k): k kökü aranan kümede mi. gevsek: süzgeç araması; ünsüz değişimi kuralına bakmaz,
  // ad kökünü köke göre değil hep en geniş hâlden (ADK) başlatır
  function cozumle(W, ad, fiil, gevsek, bak) {
    for (let p = 2; p < W.length; p++) {
      const S = W.slice(0, p);
      const dene = (kok, kosul, uu) => uu.some(v => yuru(W, p, gevsek ? 'ADK' : baslangic(kok), kosul, v)) && bak(kok, false);
      if (ad(S) && dene(S, !gevsek && degisir(S) ? 'C' : '', gevsek ? iki(S) : unluler(S))) return true;
      for (const k of yumusakKokler(S)) if (ad(k) && (yumusar(k) || gevsek && !/[^İ]T$/.test(k)) && dene(k, 'V', gevsek ? iki(k) : unluler(k))) return true;
      if (!gevsek) {
        for (const k of dusmus[S] || []) if (ad(k) && dene(k, 'V', unluler(k))) return true;
        if (ikizler[S] && ad(ikizler[S]) && dene(ikizler[S], 'V', unluler(ikizler[S]))) return true;
        if (/^SUY$|[A-ZÇĞİÖŞÜ]{3}SUY$/.test(S) && ad(S.slice(0, -1)) && dene(S.slice(0, -1), 'V', ['U'])) return true;
        if (S === 'NEY' && dene('NE', 'V', ['E'])) return true;
      }
      // Fiiller
      const fdene = (kok, durum, kosul) => yuru(W, p, durum, kosul, sonUnlu(S)) && bak(kok, true);
      if (fiil(S) && !(!gevsek && COGUL_SANILAN.has(S) && /^RL[AE]R$/.test(W.slice(p)))) {
        const son = S[S.length - 1];
        const durum = !unluMu(son) ? (tekHece(S) && !GENIS_IR.has(S) || FIIL_YUMUSAR.has(S) || /GEÇ$/.test(S) ? 'FA' : 'FI')
          : 'AE'.includes(son) ? 'FAE' : 'FU';
        if (fdene(S, durum, FIIL_YUMUSAR.has(S) ? 'C' : '')) return true;
      }
      if (S.endsWith('D') && FIIL_YUMUSAR.has(S.slice(0, -1) + 'T') && fiil(S.slice(0, -1) + 'T') && fdene(S.slice(0, -1) + 'T', 'FA', 'V')) return true;
      for (const u of 'AE') if (!unluMu(W[p - 1]) && fiil(S + u) && fdene(S + u, 'DARALAN', '')) return true;
      if (p === 2 && (S === 'Dİ' || S === 'Yİ') && fiil(S[0] + 'E') && fdene(S[0] + 'E', 'DAR2', '')) return true;
      if (p === 3 && (S === 'DİY' || S === 'YİY') && fiil(S[0] + 'E') && fdene(S[0] + 'E', 'FY', 'V')) return true;
    }
    return false;
  }
  function iki(kok) { const v = sonUnlu(kok); return INCELT[v] ? [v, INCELT[v]] : [v]; }

  // ── Süzgeç ─────────────────────────────────────────────────
  const yasakAd = (k) => YASAK_AD.has(ozet(k));
  const yasakFiil = (k) => YASAK_FIIL.has(ozet(k));
  const gizliMi = (k) => GIZLI.has(ozet(k));
  /** W kendisi ya da kökü süzgeçte mi (çekimli biçimler dahil) */
  function yasakMi(W) {
    if (yasakAd(W) || yasakFiil(W)) return true;
    if (SET.has(W) || KURALSIZ.has(W) || MASUM.has(W)) return false;
    let boy = 0;
    cozumle(W, yasakAd, yasakFiil, true, kok => { boy = Math.max(boy, kok.length); return false; });
    // Daha uzun, temiz bir kökün çekimiyse suçsuzdur (kısa kök içinde rastlantıyla geçiyor)
    return boy > 0 && !cozumle(W, adMi, fiilMi, false, kok => kok.length > boy);
  }

  // ── Dışarıya açılanlar ─────────────────────────────────────
  function isValid(word) {
    const W = normalize(word);
    if (W.length < 2) return false; // tek harf hamle değildir
    if (SET.has(W)) return !yasakMi(W);
    if (!loaded) return false;
    if (KURALSIZ.has(W)) return true;
    return cozumle(W, adMi, fiilMi, false, () => true) && !yasakMi(W);
  }
  /** Birebir listede mi (ek denetimi yok) */
  function isExact(word) {
    const W = normalize(word);
    return W.length >= 2 && SET.has(W);
  }
  /** Robotun oynayabileceği yaygın sözcük mü */
  function isYaygin(word) { return YAYGIN.has(normalize(word)); }

  const YAZI = /^[A-Za-zÇĞİÖŞÜçğıöşüÂÊÎÔÛâêîôû]{2,}$/; // rakam, emoji, noktalı ve başka alfabeli yazım geçmez
  /**
   * Yabancı bir çocuğun ekranına yazılabilir mi. İzinli liste: yalnız words.txt'de YALIN duran, süzgeçte (uygunsuz
   * ya da yetişkin konusu) olmayan sözcük geçer. Ekle türetilmiş biçim hiç geçmez: temiz kök + ek, rastlantıyla
   * uygunsuz bir sözcük verebilir. Birden çok sözcük boşlukla verilirse her biri izinli olmalı, bitişik okunuşları
   * da kapalı bir sözcük ya da çekimli bir biçim olmamalı. Liste inmediyse yalnız yedek sözcükler geçer.
   */
  function gosterilebilir(metin) {
    const parcalar = String(metin || '').normalize('NFC').trim().split(/\s+/), W = parcalar.map(normalize);
    if (!parcalar.every((p, i) => YAZI.test(p) && SET.has(W[i]) && !yasakMi(W[i]) && !gizliMi(W[i]))) return false;
    for (let i = 0; i < W.length; i++) {
      for (let j = i + 1, s = W[i]; j < W.length && s.length < 24; j++) if (bitisikKotu(s += W[j], W[i].length)) return false;
    }
    return true;
  }
  // Bölünerek yazılmış sözcük: KARA KOL olur; süzgeçteki sözcük, onun ekli hâli ve herhangi bir çekimli biçim olmaz.
  // Ekli hâl: süzgeçteki kök bölünme yerini (ilk) aşıyor, gerisi ek. Yanlış yazılmışı da okunduğu için ek sırasına ve
  // ünlü uyumuna bakmayan ikinci bir arama var; yasakMi'deki "daha uzun temiz kök" bağışı burada yok
  const EK_DIZISI = /^(?:[YS]?[AEIİUÜ]|[IİUÜ][LRŞPT]|[AE][RK]|L[AE]R?|L[IİUÜ][KĞ]?|[MNZ]|[DT][IİUÜ][KRĞ]?|[DT][AE]|[CÇ][AEIİUÜ][KĞ]?|YOR|K[Iİ]|KEN)+$/;
  const yasakKok = (k) => yasakAd(k) || yasakFiil(k);
  function bitisikKotu(s, ilk) {
    if (yasakKok(s) || gizliMi(s)) return true;
    if (SET.has(s)) return false;
    if (isValid(s) || cozumle(s, yasakAd, yasakFiil, true, kok => kok.length > ilk)) return true;
    for (let p = Math.max(ilk + 1, s.length - 16); p < s.length; p++) {
      const k = s.slice(0, p);
      if (EK_DIZISI.test(s.slice(p)) && (yasakKok(k) || yumusakKokler(k).some(yasakKok))) return true;
    }
    return false;
  }

  // Üç dosyanın metninden sözlüğü kurar (test de bunu kullanır)
  function kur(sozcukler, yaygin, suzgec) {
    const satirlar = (t) => new Set(String(t).split('\n').map(s => s.trim()).filter(Boolean));
    const s = satirlar(sozcukler), y = satirlar(yaygin), z = {};
    for (const ln of satirlar(suzgec)) { const [ad, deger] = ln.split(' '); z[ad] = new Set((deger || '').match(/.{5}/g) || []); }
    if (s.size < 1000 || y.size < 500 || !z.A || !z.F || !z.B || z.A.size < 100) return false;
    SET = s; YAYGIN = y; YASAK_AD = z.A; YASAK_FIIL = z.F; GIZLI = z.B;
    FIIL = new Set();
    for (const w of s) {
      if (!/M[AE]K$/.test(w)) continue;
      const k = w.slice(0, -3);
      if (s.has(k) && !FIIL_DEGIL.has(k) && w[w.length - 2] === ('AIOU'.includes(sonUnlu(k)) ? 'A' : 'E')) FIIL.add(k);
    }
    loaded = true;
    return true;
  }

  // Dosyalar bu betiğin yanında durur; ana sayfadan çağrılınca da oradan iner
  const betik = typeof document !== 'undefined' && document.currentScript && document.currentScript.src;
  const TABAN = betik ? betik.replace(/[^/]*$/, '') : '';

  const SESSIZLIK = 15000; // ms: bu kadar süre tek bayt gelmeyen istek asılı kalmıştır. Yavaş ama ilerleyen indirme kesilmez
  async function indir(ad, kes) {
    let t;
    const uzat = () => { clearTimeout(t); t = setTimeout(() => kes.abort(), SESSIZLIK); };
    try {
      uzat();
      const r = await fetch(`${TABAN}${ad}?v=${SURUM}`, { signal: kes.signal });
      if (!r.ok) throw new Error(ad);
      if (!r.body) return await r.text();
      const oku = r.body.getReader(), coz = new TextDecoder();
      let s = '';
      for (;;) {
        uzat();
        const { done, value } = await oku.read();
        if (done) return s + coz.decode();
        s += coz.decode(value, { stream: true });
      }
    } finally { clearTimeout(t); }
  }
  function load() {
    if (loaded) return Promise.resolve(true);
    if (loading) return loading;
    const kes = new AbortController();
    loading = Promise.all(['words.txt', 'yaygin.txt', 'suzgec.txt'].map(ad => indir(ad, kes)))
      .then(([s, y, z]) => kur(s, y, z))
      .catch(() => { kes.abort(); return false; })
      .then(oldu => { if (!oldu) loading = null; return oldu; }); // inmediyse sonraki çağrı yeniden dener
    return loading;
  }

  return {
    isValid, isExact, isYaygin, gosterilebilir, uygunsuz: (w) => yasakMi(normalize(w)), normalize, load, kur, ozet,
    isLoaded: () => loaded, size: () => SET.size, words: () => SET, yaygin: () => YAYGIN,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = KelimelikDict;
