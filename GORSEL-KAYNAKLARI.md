# Görsel kaynakları ve lisansları

Sitede kullanılan ikon, illüstrasyon ve arayüz görselleri **hazır kaynaklardan** alınır; elle çizilmez, emoji setleri ikon olarak kullanılmaz.
Yeni bir görsel eklenmeden önce lisansı birincil kaynaktan okunur ve buraya kaydedilir. Depo herkese açık olduğu için lisans,
dosyaların açık depoda durmasına izin vermelidir (tercih: CC0 / MIT / Apache; atıf gerekiyorsa atıf burada ve sitede verilir).

| Görsel | Kaynak | Lisans | Sürüm / tarih | Yükümlülük | Depodaki yer |
|---|---|---|---|---|---|
| Hub oyun ikonları (65) | [with icons](https://github.com/withevergrow/withicons) — "Plush" stili, npm `@withicons/static` | MIT | 0.6.0 · 4 Ara 2026 | Lisans metni depoda durur | `assets/images/hub/<slug>.svg`, lisans `assets/images/hub/LICENSE-withicons.txt`, eşleme `data/icons.json` |
| Üst çubuk ikonları (7) ve bölüm ikonları (7) | Aynı set (with icons Plush) | MIT | 0.6.0 · 4 Ara 2026 | Aynı | `assets/images/ui/*.svg`, `assets/images/categories/*.svg`; eşleme `data/icons.json` "dosyalar" |
| Oyun kartı tasarımı (3B cam kart) | [Uiverse.io](https://uiverse.io) "smart-liger-5", Smit-Prajapati — [kaynak](https://github.com/uiverse-io/galaxy/blob/main/Cards/Smit-Prajapati_smart-liger-5.html) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Telif ve lisans notu korunur (bu tablo + CSS başlığı) | `css/hub.css` "3B cam kart" (ölçek ve renkler uyarlandı), `js/app.js` `.kart-halka` |
| Hub kartındaki oyun görüntüleri (57 daire) | Oyunların kendi ekran görüntüleri (`assets/images/ekran/<slug>.jpg`, `tools/oyun-goruntuleri.js` sitedeki oyundan çeker); dış kaynak yok | Sitenin kendi içeriği (oyun sahneleri yukarıdaki kaynaklarla çizilir, lisansları o satırlarda) | 9 Ara 2026 | Yok | `assets/images/kart/<slug>.webp` (256×256 kare kırpma, `tools/kart-gorselleri.js`); `css/hub.css` "Oyun görüntüsü halkada" |
| Üst çip tasarımı (jöle düğme) | [Uiverse.io](https://uiverse.io) "horrible-husky-70" (Jelly Button), vinodjangid07 — [kaynak](https://github.com/uiverse-io/galaxy/blob/main/Buttons/vinodjangid07_horrible-husky-70.html) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Aynı | `css/hub.css` "Jöle çip" |
| Raf ve çip satırı kaydırma çubuğu, dokunmatik raf göstergesi | Aynı jöle düğmeden türetildi (aynı renkler ve iç gölgeler; ayrı bir hazır çubuk tasarımı kullanılmadı) | MIT (uiverse-io/galaxy) | 4 Ara 2026 | Aynı | `css/hub.css` "Jöle kaydırma çubuğu", `js/hub-hareket.js` `.raf-gosterge` |
| Oyun kartı tür renkleri (17 renk ailesi) | [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) v3 varsayılan paleti — [`src/public/colors.js`](https://github.com/tailwindlabs/tailwindcss/blob/v3.4.17/src/public/colors.js), 300 / 400 / 500 basamakları, değerler değiştirilmeden | MIT (Tailwind Labs, Inc.) | 3.4.17 · 4 Ara 2026 | Telif ve lisans notu korunur (bu tablo + CSS başlığı) | `css/hub.css` "Tür rengi" |
| Yapboz arayüzü: düğme ve grup çipleri (jöle düğme), grup renkleri (6 renk ailesi), ikonlar (11; bitiş panosundaki yıldız üst çubuk setindeki `ui/yildiz.svg`) | Hub'dakiyle aynı üç kaynak: Uiverse "horrible-husky-70" Jelly Button; Tailwind CSS v3 paleti (100 / 300 / 500 / 700 basamakları, değerler değiştirilmeden); with icons Plush | MIT (üçü de) | 7 Ara 2026 | Telif ve lisans notu korunur (bu tablo + CSS başlığı) | `css/yapboz.css`; `assets/images/oyun/yapboz/*.svg` (eşleme `data/icons.json` "dosyalar") |
| Yapboz resimleri (72 fotoğraf ve tablo) | [Wikimedia Commons](https://commons.wikimedia.org) (CC0 ya da kamu malı işaretli dosyalar) ve [The Met Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) | CC0 1.0 / kamu malı (resim başına aşağıdaki tabloda) | 7 Ara 2026 | Yok (atıf zorunlu değil; yine de yapan oyunda ve burada yazılır) | `assets/images/yapboz/*.jpg` (uzun kenar 1200), `assets/images/yapboz/kucuk/*.jpg` (400); kayıt `data/yapboz.json` |
| Donanım Dağı sahnesi (15 PNG): tavşanın 4 duruşu, 4 zemin, 4 para, 3 arka plan katmanı | [Kenney](https://kenney.nl) "Jumper Pack" — [OpenGameArt sayfası](https://opengameart.org/content/jumper-pack) | CC0 1.0 | 8 Ara 2026 | Yok (atıf zorunlu değil; yine de burada ve oyunun JS/CSS başlığında yazılır) | `assets/images/oyun/donanim-dagi/kenney/*.png` (dosya adları ve içerik değiştirilmeden), lisans metni `assets/images/oyun/donanim-dagi/kenney/LICENSE-kenney.txt` |
| Donanım Dağı ikonları (38 SVG): 36 donanım parçası (28'i 8 Ara, 8'i 9 Ara 2026: kamera, televizyon, saat, hesap makinesi, sanal gözlük, kumanda, barkod okuyucu, ağ), bayrak, kupa; ayrıca hub ikonu | Hub'dakiyle aynı set (with icons Plush) | MIT | 0.6.0 · 8-9 Ara 2026 | Lisans metni depoda durur | `assets/images/oyun/donanim-dagi/*.svg`; eşleme `data/icons.json` "dosyalar" (sha256 kayıtlı); hub `assets/images/hub/donanim-dagi.svg` |
| Labirent Dünyası 3B modelleri (97 model + 6 doku + 8 karakter önizlemesi): 8 hayvan karakteri; zemin, duvar, çit, su, köprü, ağaç, çiçek, mısır, kar, kaya, kapı, ışık halkası, bayrak, yıldız, anahtar, meyve ve süsler | [Kenney](https://kenney.nl) — [Platformer Kit](https://kenney.nl/assets/platformer-kit) 4.1, [Cube Pets](https://kenney.nl/assets/cube-pets) 2.0, [Nature Kit](https://kenney.nl/assets/nature-kit) 2.1, [Holiday Kit](https://kenney.nl/assets/holiday-kit) 2.0, [Food Kit](https://kenney.nl/assets/food-kit) 2.0, [Space Kit](https://kenney.nl/assets/space-kit) 2.0, [Castle Kit](https://kenney.nl/assets/castle-kit) 2.0, [Pirate Kit](https://kenney.nl/assets/pirate-kit) 2.1 | CC0 1.0 | 9 Ara 2026 | Yok (atıf zorunlu değil; yine de burada ve oyunun JS başlığında yazılır) | `assets/models/labirent-dunyasi/<paket>/` (GLB dosyaları ve dokular değiştirilmeden; her pakette `LICENSE-kenney.txt`); kayıt ve sha256 `data/labirent-modelleri.json`; klasör `.gitattributes` ile satır sonu çevrilmeden saklanır |
| Labirent Dünyası ikonları (7 SVG): Kuş Bakışı, İpucu, Baştan, Labirentler, anahtar, meyve, Başla; ayrıca hub ikonu (`route`) | Hub'dakiyle aynı set (with icons Plush) | MIT | 0.6.0 · 9 Ara 2026 | Lisans metni depoda durur | `assets/images/oyun/labirent-dunyasi/*.svg`; eşleme `data/icons.json` "dosyalar"; hub `assets/images/hub/labirent-dunyasi.svg` |
| Zindan Okçusu ikonları (65 SVG): beceri, yetenek, birleşim, çark ve düğme ikonları | Hub'dakiyle aynı set (with icons Plush) | MIT | 0.6.0 · 22 Ara 2026 | Lisans metni depoda durur | `assets/images/oyun/zindan-okcusu/ikon/*.svg`; eşleme `data/icons.json` |
| Labirent Dünyası 3B çizim kitaplığı | [three.js](https://github.com/mrdoob/three.js) r128 (`build/three.min.js` + `examples/js/loaders/GLTFLoader.js`) | MIT | r128 · 9 Ara 2026 | Lisans metni depoda durur | `js/lib/three.r128.min.js`, `js/lib/GLTFLoader.r128.js`, lisans `js/lib/LICENSES/three.js-r128-MIT.txt`; kayıt `js/lib/README.md` |
| Zıpla Topla'nın bütün görselleri (17 WebP): sincap kardeşler Zıp ve Top (25'er kare), Pıtpıt, altın palamut, yıldız; çayır / yeraltı / gökyüzü dünyalarının zemini, platformları, engelleri, ağaç evi ve arka planı; kalp, ok, telefon ve pencere resimleri | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/zipla-topla/`: `ortak.py`, `karakter.py`, `cevre.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/zipla-topla/*.webp`, tablo `js/games/zipla-topla-gorsel.js` |
| Cevap Koşusu, Bilgi Çiftliği, Bilgi Savunması ve Bilgi Madencisi'nin bütün görselleri: sincaplar Zıp ve Top, canavarcıklar, hayvanlar, ürünler, yol, tarla, maden, arka planlar; oyun içi ortak ikonlar (yıldız, saat, kupa, ev…) | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/`: `arac.py`, `ortak-ikon.py`, `cevap-kosusu.py`, `bilgi-ciftligi.py`, `bilgi-savunmasi.py`, `bilgi-madencisi.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/{ortak,cevap-kosusu,bilgi-ciftligi,bilgi-savunmasi,bilgi-madencisi}/*.webp`, tablolar `js/gorsel/*.js` |
| Penaltı ve Penaltı Online'ın bütün görselleri (10 WebP): saha, tribün ve seyirciler, kale, ağ, top, eldiven, hedef halkası; kaleci ve vuran olarak sincaplar Zıp ve Top. Bulutlar Cevap Koşusu'ndan | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/penalti.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun ya da takımın karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/penalti/*.webp`, tablo `js/gorsel/penalti.js` |
| Ana sayfadaki sincap Zıp (3 WebP): durma, selam, dinleme, sevinme, bilememe hareketleri. Yanındaki seçenek ikonları depodaki hazır ikonlardır (yukarıdaki kayıtlar) | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/ana-sayfa.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/ana-sayfa/*.webp`, tablo `js/gorsel/ana-sayfa.js` |
| Buz Kulesi'nin bütün görselleri (13 WebP): bereli sincap Zıp (21 kare), dört kuşağın basamakları (karlı ahşap, buz, bulut, gece), buz tuğlası duvar, sıra dağlar, karlı köy, bulut denizi, kuzey ışığı, çam, kardan adam, fener, tabela, kar tanesi. Bulutlar ve ay Cevap Koşusu'ndan | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/buz-kulesi.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/buz-kulesi/*.webp`, tablo `js/gorsel/buz-kulesi.js` |
| LEGO World'ün bütün modelleri ve görselleri: altı bina (okul, hastane, itfaiye, kütüphane, park, köprü), ağaçlar, çiçekler, lamba, çit, iskele, toplanan bloklar, üç hareketli sincap Zıp; çanta, anahtar, blok ve bina resimleri (21 WebP), çimen ve yol dokusu | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/lego-world.py`, `blok3b.py`). Dış model, doku ya da resim kullanılmadı; LEGO figürü, amblemi ya da yazısı taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/models/lego-world/*.glb`, `assets/images/oyun/lego-world/*.webp`, tablo `js/gorsel/lego-world.js` |
| Zindan Okçusu'nun bütün çizimleri (32 WebP, 275 kare): yaylı sincap Zıp (beş yön: durma, yürüme, yay germe, atış), sekiz yaratık, dört büyük yaratık (kral yılan, kar devi, ejderha, büyücü baykuş), dört bölgenin zemini, duvarları, havuzları ve süsleri, sandıklar, ekipman | Bu site için Blender 5.2'de **kodla modellendi** (`tools/blender/oyunlar/zindan-okcusu.py`; `paketle.py` dizip tabloyu yazar). Dış model, doku ya da resim kullanılmadı; bilinen bir oyunun karakteri taklit edilmedi | Sitenin kendi içeriği | 22 Ara 2026 | Yok | `assets/images/oyun/zindan-okcusu/*.webp`, tablo `js/gorsel/zindan-okcusu.js` |

## Yapboz resimleri (7 Ara 2026)
Yapboz oyununun (`js/games/yapboz.js`) resimleri gerçek fotoğraf ve tablolardır. Lisans her resim için kaynağın kendi API'sinden okunur
(Commons `imageinfo.extmetadata.LicenseShortName` = `CC0` ya da `Public domain`; Met `isPublicDomain: true`); başka lisanslı dosyada araç durur.
Resmin içeriği değiştirilmez: yalnız kırpılır (çerçeve payı, en-boy oranı en çok 1,6) ve küçültülür. Yapboz parçaları dosya değil, oyunun
tarayıcıda hesapladığı kesim çizgileridir. Kayıt, özetler ve indirme tarihi `data/yapboz.json`'da; araç `tools/yapboz-resimleri.js`
(`npm run yapboz` indirir, `npm run yapboz:check` CI'da denetler). Aşağıdaki tablo kayıttan üretilir.

<!-- yapboz-resimleri:bas (ÜRETİLEN tablo: node tools/yapboz-resimleri.js --uret; elle düzenlenmez) -->
| Resim | Grup | Yapan / eser | Lisans | Kaynak sayfası | Depodaki yer |
|---|---|---|---|---|---|
| Kızıl Panda | Hayvanlar | Mathias Appel | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Red_Panda_(25193861686).jpg>) | `assets/images/yapboz/kizil-panda.jpg` |
| Deniz Kaplumbağası | Hayvanlar | Bernard Spragg. NZ from Christchurch, New Zealand | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Baby_Green_Sea_Turtle._(11180225963).jpg>) | `assets/images/yapboz/deniz-kaplumbagasi.jpg` |
| Kelebek | Hayvanlar | Jeevan Jose, Kerala, India | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Common_Jezebel_Delias_eucharis_by_kadavoor_3.jpg>) | `assets/images/yapboz/kelebek.jpg` |
| Zebralar | Hayvanlar | George Brits georgebrits_cableandgrain | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Zebra_squared_(Unsplash).jpg>) | `assets/images/yapboz/zebra.jpg` |
| Papağan | Hayvanlar | Christopher Kuszajewski | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Macaw_parrot_sitting_on_a_tree_branch.jpg_.jpg>) | `assets/images/yapboz/papagan.jpg` |
| Flamingo | Hayvanlar | Wilfredo Rodríguez (Wilfredor) | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Phoenicopterus_ruber_in_S%C3%A3o_Paulo_Zoo.jpg>) | `assets/images/yapboz/flamingo.jpg` |
| Koala | Hayvanlar | MapStaringEnthusiast | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Koala_2026.jpg>) | `assets/images/yapboz/koala.jpg` |
| Penguen | Hayvanlar | Stanislav Stelmakhovich | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Portrait_of_an_African_penguin_walking_fast.jpg>) | `assets/images/yapboz/penguen.jpg` |
| Yunuslar | Hayvanlar | Hobbyfotowiki | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Atlantic_spotted_dolphin_(Stenella_frontalis),_La_Palma,_Canary_Islands.jpg>) | `assets/images/yapboz/yunus.jpg` |
| Sincap | Hayvanlar | Wilfredo Rodríguez (Wilfredor) | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Squirrel_in_Jardin_botanique_Roger-Van_den_Hende,_Quebec_city,_Canada.jpg>) | `assets/images/yapboz/sincap.jpg` |
| Kirpi | Hayvanlar | byapryl | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Hedgehog_on_grass_in_the_morning.jpg>) | `assets/images/yapboz/kirpi.jpg` |
| Fil | Hayvanlar | Smitha Surya | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:A_mother_and_calf_elephant.jpg>) | `assets/images/yapboz/fil.jpg` |
| Palyaço Balığı | Hayvanlar | Janderk | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Common_clownfish.jpg>) | `assets/images/yapboz/palyaco-baligi.jpg` |
| Kedi Yavrusu | Hayvanlar | Leo Rodman | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:A_kitten_in_the_hand_(Flickr).jpg>) | `assets/images/yapboz/kedi-yavrusu.jpg` |
| Köpek Yavrusu | Hayvanlar | no name provided | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Puppy_filtered.jpg>) | `assets/images/yapboz/kopek-yavrusu.jpg` |
| Tukan | Hayvanlar | Bernard Gagnon | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Keel-billed_toucan_in_Costa_Rica_03.jpg>) | `assets/images/yapboz/tukan.jpg` |
| Uğur Böceği | Hayvanlar | Pudding4brains | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Anatis_ocellata_(Oogvlek-LHB)_on_leaf_02.jpg>) | `assets/images/yapboz/ugur-bocegi.jpg` |
| Alpakalar | Hayvanlar | Philippe Lavoie | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Alpacas.JPG>) | `assets/images/yapboz/alpaka.jpg` |
| Kapadokya | Türkiye | Netha Hussain | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Aerial_view_of_Cappadocia_from_hot_air_balloon_64.jpg>) | `assets/images/yapboz/kapadokya.jpg` |
| Pamukkale | Türkiye | LoggaWiggler | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Pamukkale_Travertenlerinden_bir_foto%C4%9Fraf.jpg>) | `assets/images/yapboz/pamukkale.jpg` |
| Ayasofya | Türkiye | Mustang Joe | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:The_Hagia_Sophia_Grand_Mosque,_Istanbul,_T%C3%BCrkiye_(53807697806).jpg>) | `assets/images/yapboz/ayasofya.jpg` |
| Kız Kulesi | Türkiye | Hamdigumus | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:G%C3%BCnbat%C4%B1m%C4%B1_ve_K%C4%B1z_Kulesi.jpg>) | `assets/images/yapboz/kiz-kulesi.jpg` |
| Boğaz Köprüsü | Türkiye | Jorge1767 | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Bosphorus_Bridge.jpg>) | `assets/images/yapboz/bogaz-koprusu.jpg` |
| Efes Celsus Kütüphanesi | Türkiye | Kitkatcrazy | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Celsus_library_3.JPG>) | `assets/images/yapboz/celsus-kutuphanesi.jpg` |
| Uzungöl | Türkiye | Aleksasfi | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Uzung%C3%B6l_lake.jpg>) | `assets/images/yapboz/uzungol.jpg` |
| Anıtkabir | Türkiye | Nicoleon | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:An%C4%B1tkabir_2025.jpg>) | `assets/images/yapboz/anitkabir.jpg` |
| Amasra | Türkiye | Rleneromero | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Visit_Amasra_Bart%C4%B1n_Turkey.jpg>) | `assets/images/yapboz/amasra.jpg` |
| Bodrum Kalesi | Türkiye | Hamdigumus | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Bodrum_Kalesi_ve_Yelkenliler_2015.jpg>) | `assets/images/yapboz/bodrum-kalesi.jpg` |
| Lale Tarlası | Doğa | Filio | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Tulip_Field_Tulips_Red_Holland_Nature_Flowers.jpg>) | `assets/images/yapboz/lale-tarlasi.jpg` |
| Ayçiçeği Tarlası | Doğa | Wenchieh Yang | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Sunflower_Fields.jpg>) | `assets/images/yapboz/aycicegi-tarlasi.jpg` |
| Dağ Gölü | Doğa | Gorgo | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Moraine_Lake_17092005.jpg>) | `assets/images/yapboz/dag-golu.jpg` |
| Lavanta Tarlası | Doğa | Robert Brink | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Lavender_field_in_bloom.jpg>) | `assets/images/yapboz/lavanta-tarlasi.jpg` |
| Kuzey Işıkları | Doğa | United States Air Force photo by Senior Airman Joshua Strang | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Aurora_borealis_over_Eielson_Air_Force_Base,_Alaska.jpg>) | `assets/images/yapboz/kuzey-isiklari.jpg` |
| Deniz Feneri | Doğa | Jebulon | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Lighthouse_Chania_evening_sun.jpg>) | `assets/images/yapboz/deniz-feneri.jpg` |
| Mercan Resifi | Doğa | Jim E Maragos, U.S. Fish and Wildlife Service | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Colorful_underwater_landscape_of_a_coral_reef.jpg>) | `assets/images/yapboz/mercan-resifi.jpg` |
| Yel Değirmeni | Doğa | Mangopie23 | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Upminster_Windmill_in_2021.jpg>) | `assets/images/yapboz/yel-degirmeni.jpg` |
| Çilek Sepeti | Doğa | George Chernilevsky | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Strawberries_in_basket_2018_G1.jpg>) | `assets/images/yapboz/cilek-sepeti.jpg` |
| Dünya | Uzay | Harrison Schmitt / Apollo 17 | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:The_Blue_Marble,_AS17-148-22727.jpg>) | `assets/images/yapboz/dunya.jpg` |
| Ay'da Astronot | Uzay | Neil A. Armstrong | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Aldrin_Apollo_11.jpg>) | `assets/images/yapboz/astronot.jpg` |
| Uzay Mekiği | Uzay | NASA | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Space_Shuttle_Columbia_launching.jpg>) | `assets/images/yapboz/uzay-mekigi.jpg` |
| Satürn | Uzay | NASA / JPL-Caltech / SSI / Cornell | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Top_view_of_the_rings_of_Saturn_by_Cassini_-_October_10,_2013.jpg>) | `assets/images/yapboz/saturn.jpg` |
| Mars Gezgini | Uzay | semeion.photo | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Curiosity_rover_selfie_at_Mont_Mercou_Sol_3070_(53677088587).jpg>) | `assets/images/yapboz/mars-gezgini.jpg` |
| Uzay İstasyonu | Uzay | NASA | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:STS-134_International_Space_Station_after_undocking.jpg>) | `assets/images/yapboz/uzay-istasyonu.jpg` |
| Kartal Bulutsusu | Uzay | NASA, ESA, and the Hubble Heritage Team (STScI/AURA) | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Pillars_of_creation_2014_HST_WFC3-UVIS_full-res_denoised.jpg>) | `assets/images/yapboz/kartal-bulutsusu.jpg` |
| Uzay Yürüyüşü | Uzay | NASA | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Bruce_McCandless_II_during_EVA_in_1984.jpg>) | `assets/images/yapboz/uzay-yuruyusu.jpg` |
| Güneş | Uzay | NASA/SDO (AIA) | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:The_Sun_by_the_Atmospheric_Imaging_Assembly_of_NASA%27s_Solar_Dynamics_Observatory_-_20100819.jpg>) | `assets/images/yapboz/gunes.jpg` |
| Ay Arabası | Uzay | NASA / Harrison H. Schmitt | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:NASA_Apollo_17_Lunar_Roving_Vehicle.jpg>) | `assets/images/yapboz/ay-arabasi.jpg` |
| Yengeç Bulutsusu | Uzay | NASA , ESA , J. Hester and A. Loll (Arizona State University) | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Crab_Nebula.jpg>) | `assets/images/yapboz/yengec-bulutsusu.jpg` |
| Buharlı Tren | Taşıtlar | Karora | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:JA1271_crossing_the_Otaki_River.jpg>) | `assets/images/yapboz/buharli-tren.jpg` |
| Yelkenli Gemi | Taşıtlar | Tvabutzku1234 | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Sailing_ship_Zuiderzee_in_Bremerhaven.jpg>) | `assets/images/yapboz/yelkenli.jpg` |
| İtfaiye Aracı | Taşıtlar | The joy of all things | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Fire_engine_at_Aiskew.jpg>) | `assets/images/yapboz/itfaiye.jpg` |
| Traktör | Taşıtlar | PtiBzh | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Tractor_fertilizing_a_field_in_Brittany.jpg>) | `assets/images/yapboz/traktor.jpg` |
| Helikopter | Taşıtlar | Eileen dover019 | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Police_Helicopter_Above_Toronto.jpg>) | `assets/images/yapboz/helikopter.jpg` |
| Okul Otobüsü | Taşıtlar | Uncredited for National Park Service | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Crusaders_School_Bus,_Chalmette,_Louisiana.jpg>) | `assets/images/yapboz/okul-otobusu.jpg` |
| Tramvay | Taşıtlar | Maurits90 | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Istanbul_modern_tram_Sirkeci_2010.jpg>) | `assets/images/yapboz/tramvay.jpg` |
| Vapur | Taşıtlar | Antoloji | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Istanbul_car_ferrie_%C5%9EH-Erguvan.jpg>) | `assets/images/yapboz/vapur.jpg` |
| Eski Otomobil | Taşıtlar | Lkabs | CC0 1.0 | [kaynak](<https://commons.wikimedia.org/wiki/File:Vintage_Sedan.jpg>) | `assets/images/yapboz/eski-otomobil.jpg` |
| Selvili Buğday Tarlası | Ünlü Tablolar | Vincent van Gogh — Wheat Field with Cypresses (1889) | CC0 1.0 (The Met Open Access) | [kaynak](<https://www.metmuseum.org/art/collection/search/436535>) | `assets/images/yapboz/bugday-tarlasi.jpg` |
| Büyük Dalga | Ünlü Tablolar | Katsushika Hokusai — Under the Wave off Kanagawa (Kanagawa oki nami ura), also known as The Great Wave, from th (ca. 1830–32) | CC0 1.0 (The Met Open Access) | [kaynak](<https://www.metmuseum.org/art/collection/search/45434>) | `assets/images/yapboz/buyuk-dalga.jpg` |
| Oyun Oynayan Çocuklar | Ünlü Tablolar | Winslow Homer — Snap the Whip (1872) | CC0 1.0 (The Met Open Access) | [kaynak](<https://www.metmuseum.org/art/collection/search/11140>) | `assets/images/yapboz/oyun-oynayan-cocuklar.jpg` |
| Kaplumbağa Terbiyecisi | Ünlü Tablolar | Osman Hamdi Bey | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Osman_Hamdi_Bey_-_The_Tortoise_Trainer_-_Google_Art_Project.jpg>) | `assets/images/yapboz/kaplumbaga-terbiyecisi.jpg` |
| Yıldızlı Gece | Ünlü Tablolar | Vincent van Gogh | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:VanGogh-starry_night_ballance1.jpg>) | `assets/images/yapboz/yildizli-gece.jpg` |
| Badem Çiçekleri | Ünlü Tablolar | Vincent van Gogh | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Amandelbloesem_-_s0176V1962_-_Van_Gogh_Museum.jpg>) | `assets/images/yapboz/badem-cicekleri.jpg` |
| Van Gogh'un Odası | Ünlü Tablolar | Vincent van Gogh | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Van_Gogh%27s_Bedroom_in_Arles_-_Google_Art_Project.jpg>) | `assets/images/yapboz/van-goghun-odasi.jpg` |
| Küçük Mavi At | Ünlü Tablolar | Franz Marc | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Franz_Marc_-_Il_cavallino_blu_(1912).jpg>) | `assets/images/yapboz/kucuk-mavi-at.jpg` |
| Sarı İnek | Ünlü Tablolar | Franz Marc | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Marc_die-gelbe-kuh.jpg>) | `assets/images/yapboz/sari-inek.jpg` |
| Şato ve Güneş | Ünlü Tablolar | Paul Klee | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Burg_und_Sonne_-_Klee.jpg>) | `assets/images/yapboz/sato-ve-gunes.jpg` |
| Kedi ve Kuş | Ünlü Tablolar | Paul Klee | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:NY_Moma_klee_cat_and_bird.JPG>) | `assets/images/yapboz/kedi-ve-kus.jpg` |
| Gelincik Tarlası | Ünlü Tablolar | Claude Monet | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Claude_Monet_-_Poppy_Field_-_adjusted.jpg>) | `assets/images/yapboz/gelincik-tarlasi.jpg` |
| İki Kız Kardeş | Ünlü Tablolar | Pierre-Auguste Renoir | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Pierre-Auguste_Renoir_-_Two_Sisters_(On_the_Terrace)_-_1933.455_-_Art_Institute_of_Chicago.jpg>) | `assets/images/yapboz/iki-kiz-kardes.jpg` |
| Pazar Öğleden Sonrası | Ünlü Tablolar | Georges Seurat | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Georges_Seurat_-_Un_dimanche_apr%C3%A8s-midi_%C3%A0_l%27%C3%AEle_de_la_Grande_Jatte.jpg>) | `assets/images/yapboz/pazar-ogleden-sonrasi.jpg` |
| İstanbul Manzarası | Ünlü Tablolar | Hoca Ali Rıza | Kamu malı (Wikimedia Commons: Public domain) | [kaynak](<https://commons.wikimedia.org/wiki/File:Hoca_Ali_R%C4%B1za_-_Istanbul,_Istanbul_-_Google_Art_Project.jpg>) | `assets/images/yapboz/istanbul-manzarasi.jpg` |
<!-- yapboz-resimleri:son -->

## Kurallar
- İkon dosyaları kaynaktan **değiştirilmeden** alınır (`npm run icons`); `data/icons.json` her dosyanın sha256 özetini tutar ve
  `npm run icons:check` (CI) dosyanın kaynaktakiyle aynı olduğunu, betik ya da dış bağlantı içermediğini denetler.
- Zemin, renk ve boyut CSS'ten verilir; görsel dosyasının içi düzenlenmez.
- Dış adresten canlı görsel çekilmez (site CSP'si): her görsel depoda barındırılır.
- **İçerik sınırı (7 Ara 2026, proje sahibinin kararı):** çocuk sitesinde vahşi ya da şiddet içeren (av, et yiyen hayvan, kan, silah, savaş,
  korkutucu sahne) ve cinsellik ya da çıplaklık içeren (uzak arka planda küçük olsa bile) hiçbir görsel kullanılmaz. Her aday tam boy görülmeden eklenmez.
- Gerçek resim (fotoğraf, tablo) yalnız CC0 ya da kamu malı ise alınır; lisans kaynağın API'sinden okunup kayda yazılır, kaydı olmayan dosya depoda durmaz.

## Değerlendirilip seçilmeyenler (4 Ara 2026)
- Emoji setleri (Fluent Emoji, Twemoji, OpenMoji, Noto): ikon olarak istenmiyor.
- Icons8: ücretsiz katman 100 px ve değiştirme yasağıyla sınırlı; ücretli lisansta da dosyalar açık depoya konamıyor.
- Freepik / Flaticon / Storyset, Vecteezy, IconScout: ücretsiz katmanda yeniden dağıtım yasağı açık depoyla çatışıyor.
- GCompris etkinlik ikonları (çoğu CC BY-SA 4.0): uygun ama atıf + aynı-lisans koşullu ve her oyunu karşılamıyor.

## Yapboz için değerlendirilip alınmayanlar (7 Ara 2026)
- Aslan ve kaplan fotoğrafları (yırtıcı hayvan; "vahşi" sınırı geniş yorumlandı), Bruegel "Hasatçılar" (uzak arka planda yıkanan figürler).
- Art Institute of Chicago açık erişim API'si: otomatik erişimi bot korumasıyla kesiyor; koruma aşılmadı, kaynak kullanılmadı.
- The Met'te kamu malı işaretli olmayan eserler (ör. Monet tabloları `isPublicDomain: false`; eser no 437127, 437133, 437112, 437135).
- The Met'in arama uç noktası (`/search`) HTTP 410 döndürüyor: eserler bilinen eser numarasıyla (`/objects/<no>`) alınıyor.
- Degas "Bale Dersi" (Met 438817): açık omuzlu bale giysileri; içerik sınırı geniş yorumlandı, alınmadı.
- Commons'ta 100 megapikselden büyük dosyalar (ör. Google Art Project taramaları): küçük resim sunucusu 422 döndürüyor; aynı eserin daha küçük kopyası kullanıldı.
- CC BY / CC BY-SA lisanslı Commons fotoğrafları: atıf ve aynı-lisans koşulu taşıdığı için bu sette yer almıyor.

## Donanım Dağı için değerlendirilip alınmayanlar (8 Ara 2026)
- Kenney "Jumper Pack" içindeki düşman ve diken görselleri (dikenli yaratıklar, diken tuzakları): içerik sınırı geniş yorumlandı,
  depoya kopyalanmadı. Oyunda rakip, tuzak ya da kaybetme yoktur; paketten yalnız tavşan, zemin, para ve arka plan alındı.
- Örnek alınan yazma oyununun (typing.com "Keyboard Jump") adı, karakteri, görseli, sesi ve bölümleri kullanılmadı: yalnız tür ve işleyiş
  ("kelimeyi yaz, karakter bir üst basamağa zıplasın") ortak. Kelime listesi, seviyeler ve arayüz bize ait.

## Labirent Dünyası için değerlendirilip alınmayanlar (9 Ara 2026)
- Kenney paketlerinin silah, taret, top, bomba, testere, diken ve korsan bayrağı modelleri (Space Kit `turret_*` / `weapon_*`, Pirate Kit
  top ve bayrakları, Platformer Kit diken / testere / bomba): içerik sınırı, depoya kopyalanmadı. Oyunda düşman, tuzak ya da kaybetme yoktur.
- Karakter seti: Kenney "Mini Characters" (insan / robot / uzaylı, CC0) ve "Platformer Kit" astronot karakterleri (CC0) gerçek oyunda
  Cube Pets ile yan yana denendi; kullanıcı Cube Pets'i seçti, ötekiler depoya kopyalanmadı. Mini Characters'ın asker, akıncı, şövalye ve
  zombi karakterleri içerik sınırı gereği aday bile yapılmadı.
- Paketlerden yalnız oyunun kullandığı modeller alındı (`data/labirent-modelleri.json`; test, klasörde kullanılmayan ya da kayıt dışı dosya
  olmadığını denetler). Model dosyaları değiştirilmedi: Nature / Space Kit malzemelerindeki metal işareti ve sRGB renk, yükleme anında
  oyunun kendi kodunda düzeltilir (paketin örnek görselindeki renkler).
- Labirent oyunu türü (yukarıdan bakılan 3B labirentte bayrağa yürü) serbest; haritalar, kurallar (buz, ışık halkası, anahtar-kapı, meyve)
  ve arayüz bize ait. Belirli bir oyunun adı, karakteri, görseli ya da bölümü kullanılmadı.

## Henüz hazır kaynağa geçmeyenler
Maskot (`assets/maskot/`), paylaşım görseli (`og-image.png`), ana ekran sahnesi (CSS gökyüzü/güneş/bulut/çim), oyun içi araç çubuğu ikonları
ve oyunların kendi içindeki grafikler hâlâ eski elle çizimdir; sırayla değiştirilecek. `/oyunlar/` liste kartları henüz eski kart düzeninde.
