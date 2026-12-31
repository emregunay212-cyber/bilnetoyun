# bilnetoyun — proje haritası (Claude Code her oturumda otomatik yükler)

Bu dosya keşif yerine geçer: yapı sorusu burada/README'de yanıtlanıyorsa başka dosya AÇILMAZ.
Yalnız görevin dokunduğu dosyalar açılır. Yapıyı değiştiren iş bitince bu dosya güncellenir.

@README.md

## Görsel kuralı (4 Ara 2026 — proje sahibinin kararı)
- İkon, illüstrasyon, arka plan, tema ve şablon **elle çizilmez** (SVG/CSS/canvas ile yeni çizim yok). Webdeki hazır kaynaklardan alınır.
- **Emoji setleri ikon olarak kullanılmaz** (Fluent Emoji, Twemoji, OpenMoji, Noto reddedildi).
- Lisans birincil kaynaktan okunur ve `GORSEL-KAYNAKLARI.md`'ye kaydedilir; depo herkese açık → dosyanın açık depoda durmasına izin veren lisans (CC0/MIT/Apache; atıf gerekiyorsa verilir).
- Görsel kararlarda önce adaylar gerçek oyunlar üzerinde yan yana gösterilir, seçim alınır, sonra uygulanır.
- Hub ikonları: `data/icons.json` + `tools/build-icons.js` (`npm run icons` / `icons:check`, CI'da). "ikonlar" = oyun ikonları (slug), "dosyalar" = üst çubuk
  (`assets/images/ui/`) ve bölüm ikonları (`assets/images/categories/`). Maskot, og-image ve ana ekran sahnesi sıradaki işler (liste `GORSEL-KAYNAKLARI.md` sonunda).
- **İçerik sınırı (7 Ara 2026):** vahşi/şiddet (av, kan, silah, savaş, korkutucu sahne) ve cinsellik/çıplaklık içeren görsel KULLANILMAZ; aday tam boy görülmeden eklenmez.
- Gerçek resimler (Yapboz): `data/yapboz.json` + `tools/yapboz-resimleri.js` (`npm run yapboz` kaynaktan indirir ve lisansı API'den doğrular — yalnız CC0 / kamu malı;
  `npm run yapboz:check` CI'da). `assets/images/yapboz/` altına kaydı olmayan dosya konmaz; `js/games/yapboz-resimler.js` ve `GORSEL-KAYNAKLARI.md`'deki resim tablosu ÜRETİLİR.
- **Hub görünümü (4 Ara 2026, sahibinin seçtiği hazır tasarımlar; `css/hub.css` sonundaki üç blok):**
  - *3B cam kart* (Uiverse "smart-liger-5"): gradyan zemin (`--ka` → `--kb`, bölüm başına) · cam panel `::before` · `.kart-halka` (createGameCard ekler) · ikon sağ üst dairede ·
    yuvarlak yıldızlar + yaş. Derinlik/eğilme yalnız `(hover: hover) and (pointer: fine)` içinde; dururken kart düz (kalıcı 3B katman açma). `backdrop-filter` YOK.
    `--kat-strateji` kahverengiden yeşile çekildi (kart tamamen kategori renginde; kahverengi 25 kartta sönüktü).
  - *Oyun görüntüsü halkada* (9 Ara 2026; "öğrenciler hangi oyunun ne olduğunu anlayamıyor" → sahibi üç aday arasından halkayı seçti):
    oyunun KENDİ ekranı sağ üstteki halkaların içinde daire (`.kart-gorsel`, `assets/images/kart/<slug>.webp`), hazır ikon dairenin sol alt kenarında
    beyaz rozet; ad dairenin altından başlar (binmez — `tests/hub-ia.spec.js` masaüstü + 320/360/390 px ölçer). Görsel = ekran görüntüsünden kare kırpma
    (`npm run kart-gorselleri`, `tools/kart-gorselleri.js`; oyun ortada değilse `ODAK`'a x/y/olcek). `js/catalog.js` `kart: true` dosyadan türer
    (`npm run catalog`). Görseli olmayan oyun (yalnız-online) ve Devam et karosu ikonlu kalır.
  - *Jöle çip* (Uiverse "horrible-husky-70"): `.hub-nav-chip` seçili = dolu mor jöle, değilse açık jöle; jello yalnız imleçte.
  - *Tür rengi*: kart rengi bölümden değil oyunun türünden gelir (`data/games.json` `cat` → `js/catalog.js` → `createGameCard` `data-k1`/`data-k2` → `css/hub.css` "Tür rengi").
    Tek tür = aynı rengin açığı→koyusu; iki tür ("Fen / Fizik") = birinci türün rengi → ikinci türün rengi. Palet hazır (Tailwind v3, MIT; değerler değiştirilmez).
    **Yeni tür (cat) eklenirse "Tür rengi" bloğuna da eklenir**; eklenmezse kart bölüm rengine düşer. Aynı bölümde yan yana gelen türler ayrı renk ailesinde tutulur.
  - *Jöle kaydırma çubuğu*: raflar + çip satırı. İmleçte tarayıcının çubuğu `::-webkit-scrollbar` ile boyanır — bu kaplarda `scrollbar-width/color` `auto` kalmalı
    (`#hub-screen`'den miras gelen `scrollbar-color` Chromium'da özel stili iptal eder); Firefox'ta `@supports not selector(::-webkit-scrollbar)` içinde iki renk.
    Dokunmatikte (`pointer: coarse`) yerel çubuk gizli, rafın altında `.raf-gosterge` (js/hub-hareket.js ikinci bölüm; `#hub-continue` + `#hub-grid`).
  - *Canlı hub* (`js/hub-hareket.js`): raf ilk görünüşte kademeli giriş (`.goruldu`, bir kez), yalnız ekrandaki kartta ikon süzülmesi (`.game-card.ekranda`; kart başına gözcü — raf düzeyine geri alınmaz, yatay rafın ekran dışı kartları da canlanır), yeniden çizimde `.aninda` (animasyon yok),
    sayaç artınca pop. IntersectionObserver yoksa sınıf eklenmez; kaydırma yedeği kartların gizli kalmasını önler. Azaltılmış harekette hepsi kapalı.

## README'nin söylemediği sözleşmeler

### Hub-içi oyun modülü (iframe olmayan oyunlar — `js/games/<slug>.js`)

```js
const ModulAdi = (() => {
    const id = 'slug';                       // = data/games.json slug'ı, TR.games anahtarı, hub ikonu adı
    const levels = [ { …seviye ayarı… } ];   // uzunluğu = data/games.json `levels` değeri (uyuşmazsa console.error)
    let container, callbacks, timers = [];
    function init(gameArea, level, cbs) {   // cbs = { onCorrect, onWrong, onComplete }
        container = gameArea; callbacks = cbs;
        GameEngine.setTotal(turSayisi);      // yıldız hesabı için toplam
        // … DOM'u container'a kur …
    }
    function destroy() {                     // hub'a dönüşte / yeniden başlatmada çağrılır
        timers.forEach(clearTimeout); timers = [];  // geciken zamanlayıcı kopuk DOM'a yazmasın
        // dinleyicileri (document keydown vb.) MUTLAKA kaldır
        if (container) container.innerHTML = '';
    }
    return { id, levels, init, destroy };
})();
```

- `GameEngine` (`js/engine.js`): `startGame(game, level)` her seferinde `#game-area` düğümünü
  TAZELER (klon + replaceWith; eski oyunun geciken zamanlayıcıları kopuk düğüme yazar) ve `init` eder;
  callback'ler nesil sayacına bağlıdır (eski nesil → yok sayılır). `onCorrect()`/`onWrong()` sayar +
  ses çalar (modül aynı sesi tekrar ÇALMAZ); `onComplete(customStars?)` yıldızı hesaplar
  (deneme doğruluğu = doğru/(doğru+yanlış): ≥%95 → 3, ≥%70 → 2, altı → 1; deneme 0 ise 3),
  `Progress`'e yazar. Modül `GameEngine.getCurrentLevel()` ile aktif seviyeyi okuyabilir.
  **Bölüm arası ekran YOK (sahip isteği, 22 Ara 2026: "otomatik kendi geçsin … sadece tamamen bitince"):** ara seviyede `onComplete` → kutlama + `HubToast` → 1,8 sn sonra `startGame(oyun, seviye + 1)`;
  "Tekrar Oyna / Oyunlar" penceresi (`#level-complete`) yalnız SON seviyede açılır, "Tekrar Oyna" 1. seviyeden başlatır. Kendiliğinden açılan seviyede `cbs.otomatik === true`: modül başlangıç panosunda düğme bekletmez
  (Labirent Dünyası yönergeyi 6 sn gösterip başlar). Iframe oyunları da aynı kurala uyar: bölüm bitince `EduKit.toast` + kendiliğinden sıradaki; sonuç ekranı yalnız son bölümde ya da bölüm GEÇİLEMEYİNCE ("Bir Daha Dene").
  Yeni oyun: `tests/otomatik-gecis.spec.js`'e ekle (`npm run test:gecis`).
  `cbs.onLevelUp(stars)` (kesintisiz akış: Klavye Kâşifi, On Parmak): seviyeyi overlay AÇMADAN bitirir — yıldız `Progress`'e,
  araç çubuğu sonraki seviyeye geçer, modül yeniden init EDİLMEZ (akışı kendi sürdürür); son seviyede hiçbir şey yapmaz —
  orada modül ya `onComplete` (overlay) ya da `cbs.onLevelRepeat(stars)` çağırır (overlay yok, seviye AYNI kalır: yıldız yazılır,
  puan sıfırlanır; Yapboz her resmin sonunda bunu çağırır). `cbs.onLevelPick(level)` (Yapboz'un yaş seçimi): oyun sürerken motorun aktif
  seviyesini değiştirir — araç çubuğu noktaları güncellenir, puan sıfırlanır, yıldız YAZILMAZ, modül yeniden init EDİLMEZ. Puanı sıfırladığı için
  modül `GameEngine.setTotal`'ı bundan SONRA çağırır.
- Paylaşılan yardımcılar (hepsi global, `index.html` yükler):
  `AudioManager.play('tap'|'success'|'error'|'star'|'complete'|'pop'|'whoosh'|'flip')` (Web Audio, dosya yok);
  `Particles.sparkle(x,y,n)` / `.confetti(x,y,n)` / `.stars(x,y,n)` / `.celebrate()`;
  `MobileUtils.bindActivate(el, fn)` (tap+click tekilleştirir), `.isTouchDevice()`;
  `TR` (`js/i18n.js`): `TR.games[id]` ad, `TR.instructions[id]` yönerge, `TR.letterImages[HARF]` → `[{word, emoji}]`, `TR.alphabet`, `TR.colors`;
  `Progress.getLevelStars(id, level)`;
  **`Dialog`** (`js/dialog.js`, B3 — tek modal/katman API'si, `js/errors.js`'ten hemen sonra yüklenir):
  `Dialog.open(el, { initialFocus, returnFocus, dismissible = true, modal = true, animate = true, onClose })` /
  `Dialog.close(el)` / `Dialog.isOpen(el)` / `Dialog.fromKeyboard(e)`. `el` bir `<dialog class="dialog">`
  (+ `aria-labelledby`): `showModal()` varsa üst katman, yoksa yedek yol (`open` özniteliği, `role=dialog`,
  elle Tab döngüsü); Escape/Tab sarma/perdeye tık/odak dönüşü/kardeşleri `inert` (ya da `aria-hidden`) hep
  modülde — **katmanda özel Escape/Tab kodu yazılmaz**. `dismissible:false` → Escape ve perde kapatmaz
  (seviye tamamlama). `modal:false` → menü/popover (`show()`, perde/inert yok, dışarı tık + odak kaçışı kapatır).
  Klavyeyle açılan katman `animate: !Dialog.fromKeyboard(e)` ile animasyonsuz. Kap stili `css/hub.css .dialog`
  (giriş `--sure-gecis`, çıkış `--sure-bas`, reduced-motion anında); kart stili katmanın kendi bloğunda.
  Konfeti kanvası `data-dialog-ustu` ile modal açıkken üst katmana (popover) alınır. Test: `npm run test:dialog`.
- Paylaşılan CSS (`css/games.css`): `.game-instruction`, `.game-option-btn` (+`.correct`/`.wrong`
  animasyonlu), `.letter-display`, `.number-btn`, `.level-selector`/`.level-btn`. Token'lar
  **`css/tokens.css`** (B1; tek kaynak `docs/tasarim-sozlesmesi.md` §1, her sayfada ilk stylesheet):
  renk `--mavi-500/700/800/050 --gok-ust/alt --cim(-koyu) --gunes --murekkep(-orta) --beyaz --cizgi
  --kat-harf/sayi/bulmaca/yaratici/strateji/online --dogru(-zemin) --yanlis --yildiz(-bos)` (24 hex; hub
  kabuğunda başka hex yazılmaz), yazı `--font-display/--font-body` + `--yazi-<rol>-{aile,kalinlik,boy,satir}`,
  aralık `--ara-1…8`, yarıçap `--r-kart/--r-giris/--r-hap`, `--kontur`, gölge `--golge-1..3`, `--hedef-min`,
  süre/eğri `--sure-bas/gecis/kutlama --egri-out/--egri-yay`; semantik `--metin --yuzey --dugme-dolgu …`.
  Eski adlar (`--<slug>-color`, `--touch-min`, `--radius-*`, `--ease-*`, `--dur-*`, `--success/--error`,
  `--text-warm/--text-muted`, `--font-heading`) tokens.css "köprü" katmanında takma ad olarak yaşar — yalnız
  oyun CSS/JS'leri için, B4'te kaldırılır; yeni kod bunları kullanmaz. Oyuna özel stil `css/<slug>.css`'e,
  registry `files`'a eklenir.
- **Yazı tipi:** başlıklar Fredoka, metin Nunito (`css/fonts.css`). Google'ın Fredoka'sında ğ Ğ ş Ş İ yoktu, kelimenin içinde ince görünüyorlardı;
  beşi yazı tipinin kendi parçalarından eklendi: `python -X utf8 tools/font/fredoka-turkce.py` → `assets/fonts/fredoka-v17-latin-tr.woff2`
  (elle düzenlenmez; dosyanın adı değişirse `index.html` ve `games/lingo/index.html` de değişir). Test: `npm run test:yazi`.
- Kayıt defteri **`data/games.json`** (TEK kaynak, B2a): kayıt `{ slug, name, module: 'ModulAdi', section, cat, subject, age, minutes, levels, …, files: { js: ['js/games/<slug>.js'], css: ['css/<slug>.css'] } }`;
  `npm run catalog` → `js/catalog.js` (`GAME_SHELVES` + `GAME_SECTIONS` + `GAME_CATALOG` + `GAME_MODULES` thunk tablosu) + `index.html` altbilgisi, altbilgi giriş cümlesi (`catalog:lead`) ve SEO bloğu (`catalog:seo`; sayılar + oyun adları). `js/app.js`, `js/hub-ia.js`, `js/lock-catalog.js`, `js/i18n.js TR.games` buradan türer; elle girdi yazılmaz.
  **`index.html`'e etiket eklenmez** — dosyalar `files` ile tembel yüklenir (A9b); `?v=` yazılmaz (üretici reddeder; deploy hash'ler).
  **Açık kalmış eski sekme:** sunucu `?h=`ye bakmaz; eski sekme oyunun yeni dosyasını kendi eski `files` listesiyle açar, listeye yeni giren dosya inmez
  (22 Ara 2026: Zıpla Topla renkli kutularla açıldı). Oyun açılırken `js/loader.js` → `tazele(arama)` sayfadaki katalog hash'ini `surum.json` (tools/build.js) ile
  karşılaştırır, farklıysa sayfayı `?oyun=<slug>` ile bir kez yeniler. Test: `npm run test:eski-sekme`.
- **Ana sayfadaki sincap Zıp (`js/zip.js` sahne + konuşma, `js/zip-bul.js` anlama, `css/zip.css`):** çocuk ne oynamak istediğini anlatır (yazar ya da resimli çipe dokunur),
  uyan oyunlar `.raf--zip` olarak dizilir. **Yapay zekâ servisi, sunucu, kayıt YOK:** her şey tarayıcıda; yazılan hiçbir yere gönderilmez / saklanmaz (mikrofon da yok).
  Eşleme `data/games.json` **`anlat`** (sıralı kavram listesi, en belirgin başta; kavramlar `zip-bul.js KAVRAM`) + isteğe bağlı **`anahtar`** (yalnız o oyuna özgü sözcük, aksansız) alanlarından;
  **`gorunus`** = adını bilmeyen çocuğun tarifi: ekranda görülen, yapılan ("çukur", "yiyen", "ağaç ev"; aksansız kök, boşluklusu yan yana aranır) — "yuvarlak delik olan oyun" → Obur Delik.
  `tools/build-catalog.js` üçünü de denetler; tarifler `tests/zip-tarif.txt` (oyun başına çocuk ağzından tarifler; yeni oyuna satır ekle). **Yazım yanlışı** `zip-bul.js` "Yazım yanlışları" bölümünde düzeltilir (eksik/fazla/yan tuş/sesli harfsiz/bitişik/bölünmüş); sıradan sözcük yanlışlıkla kavrama dönüyorsa
  `BILINEN`'e, anlaşılmayan istek `KAVRAM`/`YAZILIS`'a eklenir. Çok bozuk yazıda (`tahmin`) Zıp "Doğru anladım mı?" der. Sitede olmayan tür `YOK`'ta: açıkça söyler, yakınını gösterir.
  Çizim kareleri `tools/blender/oyunlar/ana-sayfa.py`. Zıp'ın yazıları Nunito. Test: `npm run test:zip-bul` (tarayıcısız, cümleler + üretilmiş yanlışlar) + `npm run test:zip`.
- **Hub çizimi (B2b, `js/app.js showHub` → `renderHubControls` / `renderContinue` / `renderHubGrid`; yardımcılar `js/hub-ia.js`):**
  birinci eksen **yaş rafı** (`data/games.json shelves`, `ages` kapalı tam yaş aralığı; oyun `age` kesişirse o rafa girer, birden çok raf olabilir;
  `localStorage bo_shelf` = `'hepsi'` | raf id, ilk ziyaret Hepsi = raflar alt alta + raf başına yatay ray `.raf-ray`; tek raf = `.raf-izgara`),
  ikinci eksen kategori çipi (`data-cat`/`data-value` = bölüm id, `'all'`; online oyunlar ayrı bölüm DEĞİL, raflara dağılır + `data-online` kart + "2 Oyuncu" rozeti).
  **"Yeni Oyunlar"** (5 Kas 2026, sahip kararı): bölüm DEĞİL, `data/games.json` `added` (YYYY-AA-GG) tarihine göre en yeni 5 aktif oyun
  (`tools/build-catalog.js newestOf` → `js/catalog.js GAME_NEW`; aynı kural `seo/games_data.py newest_of` ve `tests/hub-ia.spec.js newestOf`, üçü birlikte değişir).
  Hepsi × Tümü görünümünde en üstte `section.raf.raf--yeni[data-yeni]` rayı (başlık `.raf-baslik--yeni`, `--gunes` zemin); çip `data-value="yeni"` Tümü'den hemen sonra →
  tek ızgara (yaş rafları çizilmez, raf çipi süzer); yeni kartlarda `data-yeni`. Oyun kendi `section`'ında da kalır; 5 yeni oyun gelince yalnız bu raftan düşer.
  Statik `/oyunlar/`: `#kat-yeni` çipi + `.g[data-yeni]` (`css/landing.css`). Yeni oyun eklerken `added` yazılır; alanı olmayan oyun yeni sayılmaz.
  "Devam et" ilk satır: `Progress` v2 `lastPlayed { <kilit anahtarı>: ts }` (`touchLastPlayed` `startGame`/`startMultiplayerGame`'de; oynanmış oyun yoksa bölüm gizli, karşılamayı Zıp yapar).
  Öğretmen görünümü `localStorage bo_teacher` = `'1'` (`#btn-teacher role=switch`, `#hub.ogretmen`): kartlarda kazanım + süre, ders çipleri (`#hub-subject-nav`), arama (`#hub-search`, ad/kazanım/ders/bölüm, aksan + İ/ı duyarsız sözcük başlangıcı; sonuç `.raf--arama`). Çip grupları `role=radiogroup` (ok tuşları seçer), kartlarda roving tabindex (`HubIA.bindRoving`).
  Kart tek yol `createGameCard(entry, { wide, shelf })` (DOM API, innerHTML yok): `data-section` → kategori şeridi (`css/hub.css`, yeni oyun için CSS satırı GEREKMEZ), yıldız satırı oyun düzeyi 3 yuva (`cardStarCount`), yaş rozeti; `applyLockedState`/`applyOfflineState`/yakında aynen.
  Statik `oyunlar/index.html` aynı raf ve kategori verisiyle (`seo/build_seo.py build_hub`: JS'siz radio + `:has()` süzgeci, `css/landing.css`).
- **Yaş sayfaları (8 Ara 2026, sahip isteği: "o sayfayı öğrencilere attığımızda sadece o yaşın içeriğini görsünler"):** her rafın kendi adresi var —
  `data/games.json shelves[].yol` → `/anaokulu/`, `/1-2-sinif/`, `/3-4-sinif/`, `/5-6-sinif/`. Sayfalar **ÜRETİLİR** (`npm run catalog` → `<yol>/index.html`;
  `tools/build-catalog.js buildAgePage` `index.html`'den türetir, elle düzenlenmez, `catalog:check` tazeliği denetler): `<html lang="tr" data-raf="<raf id>">`,
  `<base href="/">` (JS'in göreli yolları kökten çözülsün; HTML'deki `src`/`href` kök-mutlak yazılır), kendi title/description/canonical/JSON-LD (CollectionPage + ItemList),
  altbilgide yalnız o rafın oyunları (`/<yol>/?oyun=<slug>`), "Tüm Oyunlar" bağlantısı yok. Ana sayfa altbilgisi dört sayfaya bağlanır (`catalog:yas`); `sitemap.xml` ve `llms.txt`'e `seo/build_seo.py age_pages` ekler.
  **Kilit** (`js/hub-ia.js lockedShelf()` = `data-raf`'tan raf; `js/app.js inScope`): raf çipleri çizilmez (`#hub-shelf-nav hidden`), `allCards` o rafa süzülür (kartlar, arama, "Yeni Oyunlar", o rafta oyunu olmayan bölüm/ders çipi yok),
  "Devam et" ve `?oyun=` derin bağlantısı raf dışı oyunu göstermez/açmaz, `readShelf()` hep o rafı verir, `saveShelf()` yazmaz. Yapboz o yaşa kilitlenir (`kilitliSeviye`, yaş çipleri yok).
  **Tuzak:** yaş sayfasında `location.href`'e göre adres kurulmaz (`/anaokulu/js/…` 404 olur) — `document.baseURI` kullanılır (bkz. `js/games/satranc-engine.js` Stockfish); `history.pushState`'e göreli adres verilmez; HTML'e `href="#…"` eklenmez (`<base>` yüzünden köke gider).
  Yeni raf: `shelves`'e `yol` ile eklenir → `npm run catalog && python seo/build_seo.py`. `yol` bir klasör adıdır: var olan klasörle (`oyunlar`, `js`, statik sayfa slug'ı) çakışamaz (üretici ve `validate_static_pages` reddeder).
  **Tam ekran (`js/tam-ekran.js`, 15 Ara 2026, sahip isteği: "site tam ekran olsun ve çıkış için sadece esc tuşu çalışsın"):** yalnız `data-raf` sayfalarında. Tarayıcı sayfa açılır açılmaz tam ekrana izin vermez →
  ilk tıklama / dokunuş / tuşta (Esc hariç) `documentElement` tam ekrana geçer + `navigator.keyboard.lock(KILIT_TUSLARI)`. **Listede Escape YOK, ekleme:** Esc kilitlenirse Chrome/Edge tek basışta çıkarmaz
  (22 Ara 2026'da düzeltilen hata: "Esc'ye bassak da çıkmıyor"). Şimdi TEK Esc çıkarır, işi tarayıcı yapar (oyun yüklenirken / donmuşken de) ve oyun o basışı görmez → duraklatma tuşu **P** olmalı (Esc yanında).
  Düşen tam ekran Esc sayılır; yalnız sayfa kodu düşürdüyse (`kodIzle`: `exitFullscreen`, `confirm/alert/prompt/open`, hub + aynı köken çerçeve) geri açılır. Telefon/tablette (fare ve klavye kilidi yok) sonraki dokunuşta geri gelir; iPhone'da öğe tam ekranı yok.
  **Tuş kilidi (sahip isteği, 22 Ara 2026: "oyunları oynamak için gerekli olan tuş ve esc haricindeki tüm tuşlar kilitlensin"):** tam ekrandayken yalnız `OYUN_TUSU` (harf, rakam, noktalama, ok, boşluk, Enter, silme, Shift) geçer;
  kalan her tuş ve her Ctrl/Alt/Windows birleşimi yutulur, oyunun dinleyicisine de ulaşmaz (hub + çerçeve). **Oyun başka tuş istiyorsa `EK_TUS`'a eklenir** (Tetris → Control, Zindan Okçusu → Tab). İşletim sistemi tuşları (Ctrl+Alt+Del, Windows+L, ses) engellenemez.
  **Sağ tık** menüsü aynı sürede kapalı; yayılma durdurulmaz, sağ düğmeyi kullanan oyun olayı alır. Gerçek pencere tuşlarıyla Chrome 159 / Edge 159'da denendi (başsız tarayıcıda Esc/F11'in tarayıcı işlevi yok).
  Esc'den sonra o açılışta zorlama biter. Sitenin kendi kodu tam ekrandan çıkarmaz: `js/app.js toggleFullscreen` (yalnız CSS) ve `navigateToHub` `TamEkran.zorunlu()`'ya bakar — **yeni kodda `document.exitFullscreen()` çağırmadan önce `TamEkran.zorunlu()`'ya bak.**
  Sayfadan ayrılan bağlantılar engellenir (aynı yaş sayfasının `?oyun=` bağlantısı oyunu sayfada açar), geri tuşu geçmiş tuzağıyla sayfada kalır. Test: `tests/hub-ia.spec.js` "12) Yaş sayfası tam ekranı".
- **Öğretmen şifresi + öğretmen ayarları (`js/ogretmen.js`, 8 Ara 2026):** yönetici, yönetim panelinde (admin.html "Öğretmen Görünümü Şifresi") şifre koyarsa `#btn-teacher` AÇILIRKEN şifre sorar
  (`Ogretmen.sor` → `<dialog>`, `Dialog.open`); şifre yoksa eskisi gibi hemen açılır. Kayıt RTDB `/adminConfig/teacher = { v, alg: 'PBKDF2-SHA256', iter, salt, hash, at }` — şifrenin kendisi hiçbir yere yazılmaz
  (türev WebCrypto ile tarayıcıda; `database.rules.json` değişmedi: `adminConfig` yazması zaten yalnız yönetici). Doğru şifre girilen cihazda `localStorage bo_teacher_k` = türev (yenilemede açık kalır);
  anahtar KAPATILINCA silinir (ortak cihazda öğrenci yeniden açamasın), şifre değişince tutmaz → görünüm kapanır. Kayıt cihazda da durur (`bo_teacher_gate`: açılış anı + çevrimdışı).
  **Bu bir çocuk kapısıdır, güvenlik sınırı değil:** denetim tarayıcıda, `/adminConfig` herkese okunur. Öğretmen görünümünün arkasına gizli/kişisel veri KONMAZ; gerçek yetki gerektiren iş RTDB kuralı + Auth ister.
  Öğretmen görünümünde `#hub-ogretmen` satırı → "Öğretmen ayarları" (`Ogretmen.ayarlar`): dört yaş sayfasının bağlantısı + "Kopyala" (`navigator.clipboard`, yedek `execCommand`; adres `HubIA.shelfLink`).
- **Oyunun kendi bağlantısı (28 Ara 2026, sahip isteği: "sitenin anasayfasına girmeden öğrencilere direkt bu oyunu paylaşmak"):** `/?oyun=<slug>`, yaş sayfasında `/<yol>/?oyun=<slug>`;
  aynı slug'ın çevrim içi sürümü `&mod=online` (`js/app.js` `oyunAramasi` / `adrestekiOyun`). Bu adresle ilk açılışta giriş ekranı SORULMAZ: açık Google hesabı yoksa `Auth` yeni misafir açar
  (`applyGuest`, yani önceki çocuğun kaydı silinir); çıkış yapan ya da oturumu düşen yine giriş ekranını görür. Oyun açıkken adres çubuğu da bu adresi gösterir (`adresiYaz`, yalnız `replaceState`), yenileyince aynı oyun gelir.
  Yıldız eşiği bağlantıyla geleni engellemez, sonradan inen yönetici ayarı da atmaz (`oyunKapandi`); yöneticinin "Kilit"i kapatır. Öğretmen görünümünde her kartta "Bağlantıyı kopyala" (`.card-baglanti`). Test: `npm run test:baglanti`.
- Duman testi (`tests/smoke.spec.js`) slug'ları `data/games.json`'dan türetir (`active:false` atlanır) → yeni oyun JSON'a
  girince otomatik kapsanır (`/?oyun=<slug>` 3 sn hatasız).

### Eğitsel iframe oyunu (`games/<slug>/index.html` + `game.js` + `games/_shared/edu-kit.js`, B5)

- `index.html` gövde sonu: `<script src="../_shared/edu-kit.js"></script><script src="game.js"></script>`; head: `<link rel="stylesheet" href="../_shared/edu-kit.css">` oyunun `<style>`'ından önce. **Satır içi `<script>` ve `on*=` yazılmaz** (CSP provası `npm run test:edu-kit` kırılır); `?v=` yazılmaz (build hash'ler).
- `game.js` klasik script (`"use strict"`), hub modüllerine BAŞVURMAZ (iframe ayrı pencere; `MobileUtils`/`AudioManager` yok). Global `EduKit` (eslint `games/**`):
  `EduKit.audio.init()` (bağlamı kur + resume — "Oyna" tıklamasında çağır) · `EduKit.tone(f, durSaniye, type='triangle', vol=0.06, whenSaniye=0)` (init öncesi sessiz; kit ilk jestte askıdaki bağlamı kendisi uyandırır) ·
  `pick(arr)` · `shuffle(arr)` (yeni dizi) / `shuffleInPlace(arr)` · `randInt(a,b)` (kapalı aralık) · `rand/clamp/dist` · `storage` (= `window.storage`: `get(key)→{value}|null`, `set`, `remove`; anahtar `js/auth.js GAME_SAVE_KEYS`'e) ·
  `onHidden(pauseFn, resumeFn?)` (visibilitychange gizli + pagehide → pauseFn; görünür/pageshow → resumeFn; oyun kendiliğinden sürmez, Devam düğmesi) · `toast(msg, ms=2800)` (`#toast` varsa oyunun stili).
  Oyun deseni: `const Audio2 = (() => { const { init, tone } = EduKit.audio; return { init, ok: () => tone(660, 0.1, 'triangle', 0.07), … }; })();` — ses adları/frekanslar oyunda kalır, zarf kit'te.
- Kit CSS token'ları `css/tokens.css`'in KOPYASIdır (iframe'e tokens.css ulaşmaz); yeni token gerekirse tokens.css'ten kopyalanır, test (`edu-kit.spec.js`) ad+değer eşitliğini denetler. Kit sürümü `EduKit.version` (semver; API kırılırsa majör).

### Kardan Adam Bahçesi (Unity WebGL iframe oyunu — `games/kardan-adam-bahcesi/`, 30 Kas 2026)
- Dış depodan alınmış ikinci Unity oyunu: github.com/Halilibrahimeris/kardan-adam-bahcesi (Halil İbrahim Eriş). Kaynak/lisans: `games/kardan-adam-bahcesi/KAYNAK.md`
  (Kenney CC0 modeller/sesler, Fredoka OFL). Unity kaynak projesi bu depoda YOK; `Build/` derleme çıktısıdır, elle düzenlenmez (eslint `ignores`'ta).
- Yerçekimi Yolculuğu düzeni: `index.html` + `boot.js` (özgün satır içi betikten taşındı — CSP) + `style.css` (özgün TemplateData + yükleme kartı,
  ipucu kutusu, Temizle sorusu) + `yazilar.js`;
  dosya adları sabit `kardan-adam-bahcesi.*`. **Brotli** + loader içi `decompress.js` (Content-Encoding başlığı gerekmez).
- **Fare hiç kilitlenmez** (sahip, 22 Ara 2026: "fare bırakma konusunda çocuklar bulamıyor"): `boot.js` tarayıcı kilidini istemez, oyun kilitli sanır (`document.pointerLockElement` sarılır);
  imleç hep görünür, çocuk tuş bilmeden ev düğmesine gider. Bakış imlecin yerinden `window.KardanAdamLock.dx/dy`'ye yazılır: altta yer, üstte ufuk, sağ / sol kenarda dönmeye devam.
  Esc duraklatır; "Süsle!" aşamasında fare zaten serbesttir. Yeni `Build/*` gelince `npm run test:kardan-adam` ilk testi fare katmanının değişmediğini denetler.
- Güncelleme: dış depodan yeni `Build/*` gelince hash'li adları `kardan-adam-bahcesi.*` olarak kopyala; `boot.js` adları sabit kullanır.
- Hub: `section: yaratici`, `stars: 0`; dikey telefonda iframe 70dvh, oyun içi "telefonu yan çevir" notu çıkar.
- **`yazilar.js`** oyunun içindeki yazıları açılışta yalnız BELLEKTE düzeltir (`global-metadata.dat` dizin tablosu; `Build/` değişmez). Yeni derlemede bulunamayan metin olduğu gibi kalır;
  `tests/kardan-adam-bahcesi-motor.mjs` her metnin derlemede olduğunu denetler. Buradaki lacivert ve mor nişan yazıları `boot.js`'teki `YAZI` / `MOR` ile aynı renk kalmalı: elde top var mı, tıkın oyunda işi var mı oradan okunur.
- **`boot.js` aşamayı ve nişan noktasını oyunun çizdiği pikselden okur;** düğme yerleri (`KAMERA`, `SES`, `TEMIZLE`, `OYNA`, `NASIL` …) ve topa uzanma payı (`ERIM`) ekrandan ölçülmüş sabitlerdir.
  Yeni `Build/*` gelince bu sabitler ve renkler gerçek oyunda yeniden ölçülür.
- **Nişan yardımı:** kurarken imlecin gösterdiği topa bakış kendisi döner, tık orada verilir; top uzaktaysa "Topa biraz yaklaş, sonra tıkla!" çıkar. iPad oyuna "Mobile" diye bildirilir.
  Temizle önce sorar; "Evet" tıkı odak döndükten 6 kare sonra verilir (Unity o karelerde girişi saymaz). Dokunuşun konumu yerinde değiştirilmez (Safari saymaz): olay durdurulur, oyuna düzeltilmiş kopyası gönderilir.

### Yerçekimi Yolculuğu (Unity WebGL iframe oyunu — `games/yercekimi-yolculugu/`, 5 Kas 2026)

- Sitedeki tek Unity oyunu. `index.html` + `boot.js` (satır içi script yok) + `style.css` elle yazıldı; `Build/` **Unity derleme çıktısıdır**, elle düzenlenmez (eslint `ignores`'ta).
  Gzip + `decompressionFallback` (`*.unityweb`): Vercel'de `Content-Encoding` başlığı gerekmez. Ücretsiz Unity lisansında "Made with Unity" açılışı zorunlu.
- Kaynak Unity projesi AYRI özel depoda: `emregunay212-cyber/yercekimi-yolculugu` (yerelde `Documents/YercekimiYolculugu`, Unity 6000.6.0f1, Web Build Support modülü).
  Güncelleme: Unity'de **Yerçekimi Yolculuğu → WebGL Derle (childsplaylogic)** → `Builds/WebGL/yercekimi-yolculugu/Build/*` buraya kopyalanır (dosya adları sabit: `yercekimi-yolculugu.*`).
- Oynanış (GCompris "Gravity" etkinliğinin yapısı + enerji): roket ortada yalnız sağa-sola (← → ya da ekranın sol/sağ yarısına dokunma),
  gezegenler sol/sağ kenardan iner; her gezegenin görünür **çekim halkası** (yarıçap 3.4r) var, yalnız halka içinde yatay çeker (G·r²/(d²+(0.6r)²), kenarda yumuşak sönüm);
  roketin üstündeki kırmızı uyarı oku sıradaki gezegenin hangi yanda olduğunu gösterir (gezegen gelmeden çıkar; yakınlaştıkça uzar, çok uzakta kaybolur); itiş enerji harcar, orta şeritten enerji şimşeği iner; tüm gezegenler geçince istasyon iner.
  6 seviye oyunun İÇİNDE (1-6 tuşları, M ses); hub'a `levels: 1` (modülün `levels` uzunluğu). Seviye değerleri basit oto-pilot simülasyonuyla dengelendi.
- Görünüm (6 Kas 2026, sahibin isteği "çocuk oyunu ama gerçekçi"): gezegenler gerçek dokulu ve ışıklandırılmış Güneş Sistemi cisimleri
  (Solar System Scope dokuları, CC BY 4.0 — oyunun kaynak satırında yazılı; Unity projesi `Tools/make_real_planets.py`), roket ve ISS benzeri üs
  Blender'da modellenip Cycles ile render edildi (`Tools/uzay_araclari.blend`), gerçekçi yıldız alanı + soluk bulutsu (`Tools/make_real_space.py`).
  **Çarpmada kimse incinmez** (24 Ara 2026): ateş topu yok; roket seker, yıldızlar döner, toz kalkar.
  Arka plan müziği "Yıldız Ninnisi": kodla bestelenmiş sakin pentatonik müzik kutusu + pad döngüsü (50 sn, `Tools/make_music.py`); hoparlör düğmesi müziği de kapatır, bilgi kartı okunurken müzik kısılır.
  Arayüz kokpit göstergesi tarzında (sahibin isteği: "çok çocuksu" bulundu): koyu cam paneller, ince camgöbeği çerçeve, rütbe şeridi seviye
  simgeleri, dilimli enerji çubuğu, cam daire yön düğmeleri (`Tools/make_hud.py` → `HUD_*.png`); yazısız düzen ve büyük düğmeler korunur. Gezegene çarpınca bilgi kartı (resim, ad, iki kısa bilgi) açılır ve
  tarayıcının Web Speech API'si ile Türkçe okunur (`Plugins/WebGL/Speech.jslib`, ses kapalıysa okumaz); gezegen boyutu gerçek sıraya göre (Jüpiter en büyük, en güçlü çeker).
- Anaokulu düzeni (yaş 4-7): okuma gerektirmeyen arayüz — seviye = yıldız sırası, ilerleme = gezegen simgeleri, enerji = şimşek + çubuk,
  ses = hoparlör simgesi; altta büyük sol/sağ ok düğmeleri (ekranın alt %80'inde sol/sağ yarıya dokunmak da yönlendirir); mesajlar tek-iki kelime.
- Çekim her uzaklıkta çalışır (halka yalnız güçlü bölgeyi gösterir) ve sıradaki gezegen roketin bulunduğu yandan gelir: hiç yönlendirmeyen oyuncu kesin çarpar
  (simülasyon 60/60; Unity'de 2-3 sn içinde), yönlendiren geçer. Çekim 6 Kas'ta ~2,5 kat güçlendi (seviye 1: çekim 43.8, itki 11.7; roket hız sınırı 7) — çekim belirgin hissedilmeli. Oyun alanı ekran oranına uyar: yatay 11 x 6.2, dikey (telefon/tablet) dar ve uzun; yatay boyutlar `GameManager.WorldScale` ile ölçeklenir.
  Site çerçevesi (`css/yercekimi-yolculugu.css`) dikey ekranda iframe'i 78dvh yapar.
  Mobil yerleşim (6 Kas): dikeyde gezegenler %18 (`WorldScale` ×1.18), roket görselde dikeyde %30 / yatayda %10, istasyon dikeyde %15 büyük (`VisualBoost`/`StationBoost`, çarpışma yarıçapı aynı); başlangıçta "SEVİYE n" rozeti;
  dikeyde üst gösterge tek tam genişlik şerit (solda seviye + gezegen ilerlemesi, sağda enerji + ses; `TopBarHeight`); yatayda iki ayrı panel;
  roket alt düğme bandının üstünde durur (`UiScale`/`ButtonSize` OnGUI ile ortak), kaynak satırı en altta tam genişlik, bilgi kartı açıkken yön düğmeleri gizli.
  Doğrulama: Unity'de oto-pilot testi (`Tools/test/pilot.cs`, Unity projesinde) — dokunmayan 0/8, pilot 8/8 (seviye 1, 3, 6; oran 0.56 ve 0.46).
  Liste: Unity projesinde `Assets/Game/CREDITS.md`.
- **Sayfa katmanı** (24 Ara 2026): kart, mola, seviye seçme, kayıt (`yercekimi_ilerleme`), ses ve bütün yön girişi Unity'de değil sayfadadır. `kural.js` DOM'suz kurallar, `boot.js` bağlar.
  Dokunuş ve fare tuvale gitmez; hakem (son basan parmak kazanır) oyuna yalnız ok tuşu yollar. Üstteki kırmızı ok gezegenin GELDİĞİ yanı gösterir.
  **Olaylar** Unity'nin "[Yerçekimi] …" konsol satırlarından okunur (`console.log` sarılır; `ayar.print`'e DÜŞMEZLER): satır metni değişirse `kural.js` `olayCoz` ve motor testi birlikte değişir.
  **`kopru.js` geçicidir:** eski derlemede (Yapı 1) gelen gezegeni wasm belleğinden okur, ters dönen oku gizler; tanıyamazsa kurulmaz. Yeni derleme "[Yerçekimi] Yapı 2" yazar, köprü o zaman
  çalışmaz; `kopru.js` ile `boot.js`'teki `yapi < 2` dalları birlikte silinir. (Yeni derleme için Unity Hub oturumu gerekir; sahibi 25 Ara 2026'da "şimdilik kalsın" dedi.)
  Mola boyunca `performance.now` ve `Date.now` donar (yalnız bu iframe'de): yoksa dönüşte Unity geçen süreyi tek karede ekler. Tuvalin kabı grid'dir, satırı AÇIKÇA %100'dür: `auto` kalırsa
  tuval kendi çizim oranından büyür, geniş pencerede roket ekranın altında kalır. Safari: ses bağlamı ve okuma yalnız giriş olayının içinde açılır (`agiz`); `window.chrome` boş nesnesi
  silinmez, yoksa müzik Safari'de hiç çalmaz.
  Test: `npm run test:yercekimi-yolculugu`; yeni `Build/` gelince ayrıca `GERCEK=1 npx playwright test tests/yercekimi-yolculugu.spec.js -g "gerçek derleme"`.

### Ritim Koşusu (tek tuşlu müzikli engel koşusu — `games/ritim-kosusu/`, 12 Kas 2026)

- Plan: kullanıcının `RITIM-KOSUSU-PLAN.md` belgesi (depoda değil). Plan §5'in tamamı: 4 dünya × 6 = 24 bölüm (`d1-01` … `d4-24`) + 4 yarış pisti, pratik modu, oyun içi 2 kişilik yarış.
  Mekanikler: modlar küp/gemi/top/UFO/dalga/robot, mini (`portal_boyut`), ayna (`portal_ayna`; yalnız çizim yönü, fizik aynı), hareket tetikleyicisi (`tetik_hareket` → `grup` alanlı nesneler
  YALNIZ dikey kayar, yumuşak giriş-çıkış; platform oyuncuyu taşır), renk tetikleyicisi (`tetik_renk`; yalnız çizim, konuma bağlı). Yeşil halka = yerçekimini çevir + yeni yöne hızlı fırlat.
  Ölçüler: robot kısa basış 1,1 / tutma 2,75 blok; mini küp 1,47 / 2,9; 1x'te üçlü diken bot sınırında → yalnız 2x+ hızda.
  Mekanik tür olarak serbest; ad, görsel, müzik, bölüm dizilimleri ÖZGÜN. Başka bir oyunun adı/logosu/müziği/bölümü (sayfa başlığı, meta, SEO dahil) KULLANILMAZ.
- Dosyalar: `core.js` (RKCore — SAF fizik: DOM/zaman/rastgelelik yok, 240 Hz sabit adım; Node'da `require` edilir), `levels.js` (RKLevels — `yap()` kurucusu → plan §4 JSON biçimi),
  `game.js` (Canvas çizim, Web Audio ile kodla bestelenen müzik — bölüm id'sinden tohumlu, menü, kayıt `rk_ilerleme`, online), `index.html`/`style.css`. Hub sarmalayıcı `js/games/ritim-kosusu.js`: `RitimKosusu` (tek modül; 2 kişilik mod oyunun içinde).
  Mobil: görünür genişlik en az 13 blok (dik telefonda ölçek küçülür, oyun dikeyde ortalanır), dokunmatikte gölge yok + DPR ≤ 1,5, çoklu parmak izlenir, tam ekran düğmesi (yatay kilit denenir).
- **Bölüm değişince `npm run test:ritim`** (CI adımı): her bölüm baştan + her checkpoint'ten + her coin alınarak botla (`RKCore.solve`, 8 adımda bir bas/bırak kararı, derinlik öncelikli + durum belleği) geçilebilir,
  girdi kaydı tekrar oynatılınca biter, hiç basmayan bitiremez. Tek bölüm: `RK_BOLUM=d1-04 npm run test:ritim`. Fizik sabitleri (core.js üstü) değişince TÜM bölümler yeniden doğrulanır.
  Ölçüler: küp zıplaması 2,04 blok yükseklik / 3,43 blok uzunluk, sarı ped 4,95 / 5,4, halka zinciri aralığı ≈ 3,5 blok (aynı yükseklik). 1x'te üçlü diken bot sınırında — çocuk bölümlerinde kullanılmaz.
- 2 kişilik yarış OYUNUN İÇİNDEN (sahip kararı 12 Kas 2026: ayrı online kart YOK, `data/games.json`'da `online` alanı yok, `js/lobby.js`/`js/multiplayer.js`'e dokunulmaz):
  menü "2 Kişilik" → takma ad (harf/rakam, ≤ 12) → **Oda Kur** (5 harfli kod, hub alfabesi `ABCDEFGHJKLMNPRSTUVYZ`) ya da **koda katıl**. Kayıt `lobbies/<KOD>`
  `{ id, gameType: 'ritim-kosusu', state, hostName, guestName, createdAt }` (mevcut `lobbies` kuralları + Janitor 24 sa temizliği; kural değişikliği gerekmez), iframe `window.parent.firebase` kullanır
  (oyun bağımsız açılırsa 2 kişilik mod "bilnetoyun.com içinden aç" der). Alt dal `rk/`: `var/<rol>` varlık, `yaris {pist, t0 (sunucu saati + 3,8 sn), tur}` (yalnız kurucu yazar),
  `oyuncu/<rol> {tur,x,y,m,g,o,d,b}` 10 Hz. Çıkış (`Odadan çık`, menüye dönüş, sayfa kapanışı, hub sarmalayıcısı `__rkLeave`): kurucu odayı SİLER, misafir `guestName`'i boşaltır;
  kurucu odayı silince misafir menüye döner ve HİÇBİR ŞEY yazmaz (yarım kayıt geri doğmasın). Herkes kendi ekranında oynar, rakip 120 ms gecikmeli
  interpolasyonlu hayalet; yarışta ölüm → son checkpoint. Süre = oyun zamanı (fizik adımı + ölüm beklemesi). Sunucuda girdi tekrar oynatma (hile koruması) YOK — plan §7.7, sonraki aşama.
- Test kancası `window.__rk` (`play(id, pratik)`, `bot(true)` = botun girdi kaydını oynat) yalnız geliştirme/duman içindir.

### Obur Delik (büyüyen delik arcade — `games/obur-delik/`, 26 Kas 2026)

- Tür mekaniği (kendinden küçüğü yutup büyüyen delik) serbest; ad, karakter (gözlü mor girdaplı delik), görseller, bölümler ve sesler ÖZGÜN. Başka bir oyunun adı/görseli (sayfa başlığı, meta, SEO dahil) KULLANILMAZ.
  Savaş yok: delikler birbirini YUTMAZ (yalnız yumuşak itişme), canlı yutulmaz (yalnız eşya, araç, bina).
- Dosyalar: `core.js` (ObCore — SAF: DOM/zaman/`Math.random` yok, tohumlu harita, 60 Hz sabit adım; Node'da `require`), `game.js` (three.js r128 3D — oyun klasöründe yerel `three.min.js` (kelime-madeni-3d ile aynı dosya; cdnjs DEĞİL: CI CSP provası `script-src 'self'` dış betiği engeller); girdi: fare deliğin ekran konumuna göre / dokunmatik kol / ok-WASD,
  menü, ses, kayıt `obur_ilerleme` → `js/auth.js GAME_SAVE_KEYS`), `index.html`/`style.css`. Hub sarmalayıcı `js/games/obur-delik.js` (`OburDelik`, iframe, `levels: 1`; 6 bölüm oyunun içinde; bir önceki bölümden 1 yıldız YA DA bölümü oynayıp bitirmek (en az 10 lokma, `C.LOKMA`) sonrakini açar; kayıt kuralları core'da saftır: `kayitCoz` / `kayitIsle` / `acikMi` / `siradaki`; kayıtta `acik` = yıldızsız açılan en ileri bölüm).
- 3D çizim: delik gerçek kesik — delik diski (`MASKE_MAT`, renderOrder −10) stencil'e 1 yazar, tüm zemin malzemeleri `stencilli()` ile stencil ≠ 1'e çizilir; iç duvar (BackSide silindir) + dip + girdap zeminin altında, yalnız delikten görünür.
  Nesneler (tür, değişke) başına `InstancedMesh` (opak + cam; parçalar köşe renkli tek geometride, zemine yakın köşeler koyu = sahte AO); düşen nesneye `dusmeBasla` kenardan devrilme + yer çekimi uygular (core'un kaldırmasından bağımsız).
  Işık: sıcak güneş + PMREM gökyüzü ortamı, ACES, yumuşak gölge (gölge kamerası oyuncuyu izler). Bütçe: bölüm 6 ≈ 470 bin üçgen / ~100 çizim çağrısı (`__ob.olc(n)` GPU dahil kare ms ölçer; RTX'te 2,4 ms). Küçük küre/silindirlerde az bölüm — model eklerken koru.
- Kurallar: hız büyüdükçe AZALIR (`hiz(r) = 225·(16/r)^0,15`: r=16 → 225, r=168 → 157; kamera da uzaklaştığından ekranda belirgin ağırlaşır — bu türün beklentisi). Delik r = 16 + 2,6·√puan; nesne.r < delik.r · 0,88 ise ve büyük kısmı deliğin içindeyse düşer (puan hemen). Yıldız = haritadaki toplam puanın yüzdesi (`hedef` üçlüsü); rakipli bölümde 3. yıldız ayrıca birincilik ister. Turda ulaşılan EN YÜKSEK paya bakılır (`s.enOran`): eşik geçildiği anda `yildiz` olayıyla kaydedilir, geri düşmez.
- **Bölüm/sabit değişince `npm run test:obur`**: her bölümde kıpırdamayan oyuncu 0★, otomatik pilot (rakiplerle aynı beyin, tam hız) ≥ 2★, "çocuk pilotu" (%75 güç, zamanın üçte biri boşta) ≥ 1★; puan tutarlılığı ve büyük nesne yutulmaması denetlenir.
  Kural ve kayıt testi `tests/obur-delik-motor.mjs` (küçük çocuk robotları: dalgın çocuk 10 oyunda en az 4 kez 1. yıldızı alır, karalayan en çok 2; 1. yıldız eşikleri 30/18/11/11/5/5); tarayıcı testi `tests/obur-delik.spec.js`. `__ob.tur()` süren turun durumunu verir.
  Eşikler bu ölçümlerle ayarlandı (rakip hızı 0,48 / 0,47 / 0,50 / 0,44 / 0,42 (bölüm 2–6; küçük rakip yeni hız eğrisinde görece hızlı kaldığı için ileri bölümlerde düşük); botlar 45 tıkta bir karar verir, yeni hedef 1,4× iyi değilse fikrini değiştirmez — sık yön değiştirme rakibi "hızlı" gösteriyordu; harita ızgarası 4 → 9 blok). Test kancası `window.__ob` (`oyna(n)` **0 tabanlı**, `oto(true)`, `hizlandir(sn)`, `olc(n)`, `durum()` kamera dahil) yalnız geliştirme içindir.
- Görsel/his kuralları (ajan testleriyle bulundu): kamera harita sınırına kenetlenir (dış zemini gösterme); cam malzemesi pürüzlü (0,32) — düşük pürüzde tepeden beyaz parlar, çatılar opak; delik malzemeleri renk başına önbellekte (her bölümde yeniden derleme takılma yapar); küçük eşyalar gölge düşürmez; HUD yalnız değişince yazar; fare deliğin ekran konumuna göre sürer (imleç delikteyse durur); dokunmatik kolun kuralı core'da saftır (`kolKur`, eşikler `KOL`): her parmağın kendi kolu var, delik tek parmağı dinler; kolu tutan parmak dururken kayan öteki parmak boştaki koldan (16 px'ten az itilmiş) 8 px, itilmiş koldan 30 px kayınca devralır; süre sayacı yok; kolunu iterken kaptıran parmak öteki kalkınca kaldığı itişle sürer (öteki 47 px'ten uzun kaydıysa yeniden kaydırmak gerekir); delik binanın ardındaysa `iz` halkası (`GreaterDepth`) binanın üstünden görünür; sıradaki lokma ve biber resmi `kucukResim()` ile oyunun kendi modellerinden bir kez çekilir.
- Tür araştırmasından (yalnız ortak mekanikler, başka oyunun içeriği değil): sığmayan nesneye ilk temasta `carp` olayı → "tonk" sesi + belirgin sallanma; 3+ zincirde görünür "Kombo ×n" (puan bonusu YOK — yıldız dengesi bozulmasın); yutma sesi delik büyüdükçe kalınlaşır; harita tamamen yutulursa tur erken biter (`s.temiz`, "Şehir tertemiz!" kutlaması). `__ob.dongu(n, dt)` kare döngüsünü elle ilerletir (gizli panelde rAF durur).
- Yetenekler (yalnız oyuncu; botlar kullanmaz — kimse oyuncuyu cezalandırmasın): **Atıl** (Boşluk/⚡) 1,2 sn ×1,6 hız, 5 sn bekleme. **Acı biber** (E/🌶️; rakipsiz bölümde gizli) bedeli yok, 8 sn bekleme; menzilde ve önünde (±35°) rakip yoksa ATILMAZ (`biberDurum`: hazir / bekle / hedefsiz / yok); rakip önde ve ekranda ama uzaksa "Rakip uzakta, yaklaş!" denir (`uzakRakip`). İleri fırlatılır, 14 sn yerde durur; değen rakip "Hapşu!": 0,9 sn neredeyse durur, puanının %25'i en çok 14 eşya olarak etrafa püskürür (`C.SACILAN` türleri; game.js her tür için 30 yedek örnek yuvası ayırır, düşünce yuva geri döner). Botlar biberi %50 fark eder: fark ederse kaçmaya çalışır, etmezse yoluna devam eder — **bot asla bibere yönelmez** (kullanıcı hata saydı). Nişan: biber nişan çizgisine, hedefin uzaklığına düşer; yardım sapmanın yalnız yarısını düzeltir → **tam ortadan nişan alan kesin vurur**, kenardan vurulan kaçabilir. Rakipler de seyrek atar (ilk en erken 12 sn, sonra 14–24 sn'de bir, yalnız önünde biri varken, eli titreyerek); oyuncu hapşırırsa %18 kaybeder (bot %25). Havadaki biberin iniş noktası parlar (kaçma şansı). Ölçüm (`node` 8 tohum, çocuk pilotu hiç kaçmaz): oyun başına ~0,6 rakip atışı, her bölümde ≥1★. Şiddet yok: patlama değil hapşırık.

### Fizik Fırlatma (`games/fizik-firlatma/`, 23 Ara 2026 baştan yazıldı: 12 bölüm)

- **Saf motor** `js/motor.js` (DOM yok; Node'da da çalışır): birim = kasa kenarı, y YUKARI, sabit 120 adım/sn; kutular devrilir, durunca uyur. Bölümler `js/bolumler.js`; sahne ve akış `game.js`.
- **Bölüm değişince:** `node tests/fizik-firlatma-motor.mjs` (yığın dengede mi, `atis` hakkında çözülüyor mu); çözüm `COZUM` listesinde.
- Palamut soruyla kazanılır; bitince oyun BİTMEZ, bir soru daha gelir. Kayıt anahtarı `fizikfirlatma_stats` değişmez.

### Labirent Avcısı (`games/labirent-avcisi/`, 23 Ara 2026 baştan yazıldı: 5 dünya × 4 = 20 bölüm)

- **DOM'suz dosyalar** (Node'da da çalışır): `js/labirent.js` (tohumlu labirent, yol arama, adil yerleşim), `js/bolumler.js` (dünyalar, bölümler, kelimeler), `js/motor.js` (kural, 120 adım/sn). Sahne `js/cizim.js`, akış ve denetim `game.js`.
- **Bölüm ya da kelime değişince:** `node tests/labirent-avcisi-motor.mjs` (bot iki yönde bitirir, yerleşim adil mi). Harf her zaman `yerBul` ile konur; elle yer verme.
- Yeni kelime = `havuz` + `data/icons.json` "dosyalar" (`kelime/<ad>.svg`) + `npm run icons`. Resim tek kelimeyi anlatmalı; toplam resim 900 KB sınırında, eskisini çıkar.
- Bulut yalnız son harfi uçurur, oyun kaybedilmez. Kayıt anahtarı `labirent_stats` değişmez.

### Kelime Kurtarma (`games/kelime-kurtarma/`, 23 Ara 2026 baştan yazıldı: 6 rota × 3 durak, 162 kelime)
- `js/kelimeler.js` banka (ROTALAR, YAVRULAR) · `js/motor.js` kural ve kayıt (DOM'suz) · `js/cizim.js` sahne · `game.js` akış ve yerleşim.
- Yerleşim `yerlesim()` ile hesaplanır (dik / yatay / geniş); taş, kutu ve resim boyu CSS'e elle yazılmaz. İstenen ekranlarda taş ≥44 px.
- Kelime eklerken: ipucu cevabı içermez, aynı harf sayısında ikinci bir doğru cevabı olmaz (olursa `ESLER` + testte `AYIRT`), resimli rotada ikonu `data/icons.json` "dosyalar"da olur, atasözü gerçek olmalı → `node tests/kelime-kurtarma-motor.mjs`.
- Kayıt: `plays/saved/best` eskiden kalma, silinmez; `durak, yavru, gorulen, yarim, eskiAcik` yanına eklendi.
- Çizim: `tools/blender/oyunlar/kelime-kurtarma.py` → `paketle.py`. **Test:** `npm run test:kelime-kurtarma`.

### Sayı Ninja (`games/sayi-ninja/`, 23 Ara 2026 baştan yazıldı: 5 bahçe × 5 bölüm)
- **Saf motor** `js/motor.js` (DOM yok): kural kimliği yazıdır (`kat:5:50`, `kbuyuk:1/2`); her fener doğduğu kuralı taşır. Bölümler `js/bolumler.js` (dalga = 'diziliş desen', o doğru / x çeldirici), çizim `js/cizim.js`, akış `game.js`.
- **Kural, bölüm ya da sınır değişince:** `node tests/sayi-ninja-motor.mjs` (bağımsız doğruluk ölçütü, binme, robot dengesi). Bölüm, palamut (`HAK` 5, en çok `HAK_EN` 7) bitmeden 8 dalga tamamlanınca geçilir; iki kez kalan 6 ile başlar (`KOLAY_KALMA`). `HAK`, `DAGILMA`, `SURE.sonuk` robotlarla ölçüldü; gözle değiştirme.
- Ekran yerleşimi `cizim.js` `yerlesim()`'de; aynı hesap motor testindeki `alan()`'da da var, birlikte değişir.
- İçerik: kesme, bıçak, kılıç, patlama, dinî yapı yok. Kayıt anahtarı `sayininja_stats` değişmez.

### Bilgi Yılanı (`games/bilgi-yilani/`, 23 Ara 2026 baştan yazıldı: 5 bahçe × 5 = 25 bölüm)
- Kural `js/motor.js` (DOM'suz, hep 13 × 9), bölüm + soru `js/bolumler.js`, çizim `js/cizim.js`, akış `game.js`. Dik ekranda yalnız çizim ve girdi satır-sütun değiştirir (`Motor.cevir`): kural haritasını ekrana göre kurma.
- Baş `p` (0..1) ile akar: p = 0,5'te hücreye girer (yer / çarpar), p = 1'de yerleşir. Süre olay olay bölünür; 30/60/144 Hz aynı sonucu verir. Geç dönüşün farkı `D.kay`da erir.
- Gövde `govde` parçasının ortasındaki 64 pikselden ince dilimlerle çizilir (benek aralığı = 1 hücre): parçayı değiştirirsen aralığı koru.
- Kayıt `bilgiyilani_stats` = {plays, correct, wrong, longest, best{1..4}, bolum{'1-1': yıldız}}; `bolum` değeri 0 = açık ama bitmedi.
- Komut beklenen hiçbir anda dört yön birden reddedilmemeli; bu tuşta, kaydırmada, kısa dokunuşta ve farede (`game.js` `dokun`) ayrı ayrı sınanır.
- `oku` (okurken çarpma yaprak götürmez: çitte durur, gövdesinden geri kayar) ile `koruma` (çarpmadan sonra 1,5 sn) ayrı sayaçtır.
- Bölüm ya da soru değişince `node tests/bilgi-yilani-motor.mjs` (~15 sn; bot 25 bölümü iki yönde bitirir; kilit, yanıt sırası, öndeki meyve ve zorluk basamağı da orada). Test kancası `window.Oyun` (`basla(n)`, `O.D`).

### LEGO Macerası = "Vinç Ustası Zıp" (hub modülü, 23 Ara 2026 baştan yazıldı: 6 proje × 4 iş)
- Dosya sırası: `-motor.js` (saf kurallar, `VincMotor`) → `-isler.js` (24 iş, `VincIsler`) → `-cizim.js` (`VincSahne`: tuval) → modül. CSS kendi dosyasında; Kod Macerası ile ortak kod yok.
- İş değişince `node tests/lego-macerasi-motor.mjs`: kayıtlı `cozum` çalıştırılır, tam aramayla en kısa mı bakılır.
- Hata cümlesi, ipucu ya da parça adı değişince de aynı test çalışır: cümledeki her söz plandan hesaplanıp karşılaştırılır; ipucu `[yön, yaklaştırma]`, çözümü söyleyemez.
- Ampulün 3. basamağı (`ipucuVer`) sıradaki blokları gösterir ve imleci oraya taşır; söz tek satır kalmalı, yoksa telefonda sahne küçülür (spec bakar).
- Kayıt `legomacerasi_ilerleme` = `{v:1, is:{'1-1':3,…}, son:'2-3'}`; hub seviyesi = proje.
- Gök ve yer iki tuvalde önbellekli (`katmanHazirla`): arkada kımıldayan bir şey eklenecekse `arkaCiz`e yazılır, `yerCiz`e değil.
- Resim inmezse düz şekillerle oynanır. Çizim: `tools/blender/oyunlar/lego-macerasi.py`, paket tanımı `paket/lego-macerasi.json`.

### Bilim Dedektifi (`games/bilim-dedektifi/`, 23 Ara 2026 baştan yazıldı: 8 salon × 2 = 16 vaka)

- **Saf motor** `js/motor.js` (DOM yok; Node'da da çalışır): yerleşim, örtü, büyüteç, sınav. Bütün bekleyişler `Vaka.ilerle(dt)` ile akar. Çizim `js/cizim.js`, akış `game.js`.
- **Okuma ve dokunma süreleri** `motor.js` `AYAR`'da (`OKU_*`, `ORTU_KILIT`, `SORU_KILIT`): motor testi her yazının sözcük başına en az 0,3 sn kaldığını denetler.
- **İçerik** `js/vakalar.js`: her nesnenin iki vakada da gerekçe cümlesi var; tartışmalı nesne `gizle` ile o vakada hiç çıkmaz.
- **İçerik ya da resim değişince:** `node tests/bilim-dedektifi-motor.mjs` (16 bin yerleşim: hedef görünür mü, çakışma, taşma, tek doğru şık). Resmin boyu yerleşimi değiştirir.
- Salon kapısı iki vakada da görünür: simgesi ikisinde de tarafsız olmalı. Kayıt anahtarı `bilimdedektifi_stats` değişmez.

### Matematik Kafe (`games/matematik-kafe/`, 23 Ara 2026 baştan yazıldı: 5 bölüm, 20 gün)

- **Saf kurallar** `js/gunler.js` (ürün, tarif, 20 gün) ve `js/motor.js` (tohumlu pano, sipariş, fiş adımları, yıldız, kayıt; DOM yok). Sahne `js/cizim.js` (`KafeSahne`), akış `game.js`.
- **Gün ya da sipariş türü değişince:** `node tests/matematik-kafe-motor.mjs`; sonra spec'in "ekranda yirmi günün" testleri (uzun ad ve yeni etiket küçük ekranda taşar).
- Örnekte satılan ürün adı geçmez (elma, muz) ve her günün `ornek` ile `yedek`i ayrı sonuç verir; motor testi ikisini de denetler.
- Sahne yalnız değişen parçaları boyar: `cizim.js`'te yeni bir şey çizilecekse `listeKur` içinde `parca`/`koy` ile listeye girer, `ciz()`'e doğrudan yazılmaz.
- Süre müşteriyi göndermez, yalnız bahşişi azaltır; iki yanlışta çözüm fişte yazar. Gün arasında pencere YOK, yalnız 20. günden sonra.
- Kayıt anahtarı `matkafe_stats` ve `best[1..4]` değişmez (rozetler okur); günler `gun` altında `"bölüm-gün"`.

### Kelime Canavarları (`games/kelime-canavarlari/`, 23 Ara 2026 baştan yazıldı)

- Kurallar `js/motor.js` (DOM'suz), kelimeler `js/kelimeler.js`, çizim `js/cizim.js`, akış `game.js`. Süre yoktur; bütün beklemeler oyun saatindeki `sonra()` ile yapılır (`setTimeout` değil), yoksa gizli sekmede ilerler.
- Büyüme eşikleri `Motor.ESIK` = 5/15/35; kayıt `kelimecanavar_save` = `{counts, hybrids, solved, wrong, bilgi, profesor}`; parti kimlikleri (`animals+food` …) değişmez.
- Yeni kelime: `BANKA`'ya satır + `kelime/<en>.svg` (`data/icons.json` "dosyalar"); birbirine karışan çiftler `KARISIR`'a, resmi başka kelimeye de uyuyorsa motor testindeki `GORUNEN`'e. Yanlış renkli ikon `BOYA` ile düzelir, dosyaya dokunulmaz.
- Yeni soru 0,4 sn kilitli açılır (çift dokunma yanıt sayılmasın); sığma testi hub'dan açar, oyunu doğrudan açıp ölçme.
- Canavar yeniden çizilince omuz/ağız yeri `capa.json`'dan `cizim.js` CAPA tablosuna taşınır. Test: `npm run test:canavar`.

### Minik Kodcu (`js/games/minik-kodcu*.js`, 28 Ara 2026: okuma bilmeyen 3, 4 ve 5 yaş, 56 bölüm)

- Sahibin tarifi: yön tuşuna basınca Zıp HEMEN yürür, engele ya da yol dışına giderse başa döner; önce blok dizip çalıştırma yoktur. Ekranda yazı yoktur. **Ses yalnız sevinçtedir** (övgü sözü + melodi); yönerge okunmaz, adımda ve hatada ses eklenmez.
- `-motor.js` DOM'suz kural ve bölümler (`MinikMotor`); bölüm değişince `node tests/minik-kodcu-motor.mjs` (`--tablo` çözümleri döker). İleri bölümlerde dost yoktur, yerdeki fındıklar toplanır (haritada `f`); sonra iki farklı hayvana sevdiği yiyecek götürülür (`A`/`a`, `B`/`b`; eşleşme motorda `SEVER`). Yaş = hub seviyesi. Kayıt `minikkodcu_ilerleme`.
- Zıp, dostlar, el ve balon sitedeki öteki oyunlardan toplanır; tahtalar (`kare_*`), su arka planları (`dis_*`), engeller, fındık ve yiyecekler `tools/blender/oyunlar/minik-kodcu.py` çizimidir. İkisini de `tools/minik-kodcu-paket.py <çizim klasörü>` dizer. Hangi ad ne: `docs/minik-kodcu-gorsel-2026-12-28.md`. Zemin ayrı tuvalde bir kez çizilir; kımıldayan şey `ciz()`'e yazılır.
- **Hangi karakter yürüyor?** (sahibin isteği): Zıp hep en büyük olandır, tepesinde yıldız ve ayağında halka onunla gezer, bölüm başında sahne kararıp o el sallar, aynı renkli resmi tuşların yanında durur. Bu işaretler başka hiçbir şeye konmaz; tepedeki işaret ok olmaz (yön tuşu sanılır).
- Şimdilik masaüstü için denendi; telefon ve tablet yerleşimi (`dik`, `basik`) var ama elden geçmedi.

### Kod Macerası (tek kişilik, 23 Ara 2026 baştan yazıldı: 6 dünya, 30 bölüm)

- Kod Macerası tek kişilik (hub modülü) beş dosyadır: `-motor.js` (`KmMotor`, saf kural ve çözücü) → `-bolumler.js` (`KmBolumler`, 6×5 bölüm) → `-cizim.js` (`KmCizim.kur(tuval, secenek)`; `secenek.dost` ikinci robotu açar) → `-tezgah.js` (`KmTezgah.kur(kap, ayar, kanca)`: blok dizme, çalıştırma, sözler, klavye) → `kod-macerasi.js`. CSS `css/kod-macerasi-solo.css` (`kms-`).
- Çevrim içi sürüm motoru, çizimi ve TEZGÂHI tek kişilikle paylaşır: tezgâha dokunan iki spec'i de koşar. Kendine ait olanlar: `-yaris.js` (`KmYaris`: harita üreteci, birlikte açma kuralı; saf), `-shared.js` (yalnız `KodMacerasiCore`), `-mp.js`, `css/kod-macerasi.css` (`kmy-`).
- Ağda yalnız UP/DOWN/LEFT/RIGHT/RESET gider. Sandığa giden SON hamle elde tutulur (`KmYaris.varis`): arkadaş sandığın önüne gelince ya da 15 sn dolunca gönderilir, turu o hamle bitirir.
- `kod-gameover-*`, `kod-round-card`, `kod-mp-row`, `kod-mp-round` sınıfları ve "Tur 2/3", "Rakip Ayrıldı", "Tebrikler!", "İyi Oyundu!" sözleri `tests/cevrim-ici-oda.spec.js`'te aranıyor.
- Harita üreteci ya da kural değişirse `node tests/kod-macerasi-mp-motor.mjs`; bölüm değişirse `node tests/kod-macerasi-motor.mjs`. Kayıt `kodmacerasi_ilerleme` = `{v:1, bolum:{'1-1':3,…}}`; çevrim içi sürüm buna yazmaz.

### Tuval (çizim aracı, 23 Ara 2026) ve Çizim Kutusu

- **Tuval (hub modülü):** motor `js/games/tuval-motor.js` (DOM'suz), kâğıt ve parmak `tuval-kagit.js`, arayüz `tuval.js`, renk ve fikirler `tuval-veri.js`; damgalar üretilir (`tools/tuval-damga.py`), elle düzenlenmez. Kayıt `tuval_cizimler` (en çok 24), ayar `tuval_ayar`; ikisi de `Auth`'un `cizimleriDevral`'ı ile girişte silinir (misafirde her girişte, Google'da başka hesap girince; yenileme sayılmaz). Boyamada çizgi en üst kattır ve kilitlidir (`T.boyaKati()`), boya hep altına gider; kayıtta `c: 2` (eski `c: 1` açılırken çevrilir), `y` = resimde yazı var (gönderirken ad sorusu bundan çıkar). Dışarıdan resim yükleme, arama ve paylaşma bilerek YOK.
- Değişince `npm run test:tuval` (motor + `tests/tuval.spec.js` + `tests/tuval-saglam.spec.js`). Node'da `require` yolları uzantısız yazılır (build:check yerel başvuru sanır).
- **Çizim Kutusu:** Tuval'de çocuk isterse resmini gönderir (`js/games/tuval-gonder.js`), yönetici `admin.html`'de bakar, beğenir, parça ayırır (`js/admin-cizimler.js`, `js/cizim-parca.js`). RTDB: `cizimler`, `cizimParcalari`.
- **Açma/kapama:** `js/games/tuval-veri.js` `GONDERME_ACIK` (şimdi `false`: düğme yok, istek yok). Gizlilik sayfasının "Çizim Kutusu" metni bu satıra bağlıdır (`seo/games_data.py`), ikisi birlikte açılır. Açmadan önce okul yönetiminin metin onayı ve `firebase deploy --only database` gerekir; sonra `true` + `python -X utf8 seo/build_seo.py`. Testler özelliği `window.__tuvalGonderDene` ile açar.
- Gönderme kimliksiz REST POST'tur, SDK değildir: giriş yapmış çocuğun hesabı isteğe karışmasın. Kayda ad, uid, cihaz bilgisi EKLENMEZ; kural `$other: false` ile reddeder.
- Kayıtlar yabancı veridir: panelde `innerHTML` yok, her kayıt `TuvalMotor.duzOku` ile çözülür.
- Kural değişirse `node tests/tuval-kutu-motor.mjs` (kural metnini dosyadan okuyup çalıştırır). Sayı sınırı yalnız cihazdadır.
- Kutudaki resim (damga, yazı, parça) her boya gelir: `butunBoylar` tek kareden kâğıdın iki katına birer kare arayla bütün boyları verir (sahibi "istediğim ölçüde" istedi: ara adım ya da alt sınır koyma); elle çizilmiş boylar (`asil`) olduğu gibi kalır. Sürgü, Büyüt/Küçült (basılı tutunca akar), köşe, iki parmak ve tekerlek aynı listeyi kullanır (`boyaGetir` / `boyAdimla`).
- Kâğıt ekranı doldurur: bilgisayarda site çubuğu yer tutmaz (`.game-container:has(.tv)`), `yan-ust` düzeni üst düğmeleri kâğıdın iki yanına indirir; hangisi büyük kâğıt veriyorsa `yerlestir()` onu seçer.

### Balon Labirenti (23 Ara 2026 yeniden çizildi)

- Balon Labirenti beş dosyadır, sıra: `-fizik.js` (deterministik, DOKUNMA: parmak izi motor testinde) → `-levels.js` (30 labirent) → `-kural.js` (saf: yıldız, kayıt, yardım, önizleme) → `-cizim.js` (`BalonSahne`: yerleşim + çizim) → modül.
- Labirent değişirse: `node tools/balon-labirenti-coz.js <id> --yaz`, sonra `node tests/balon-labirenti-motor.mjs` (zorluk tablosunu basar; bölüm 1 ≥ %6, 2-3 ≥ %3, 4-6 ≥ %1,5) ve `TAM=1 node tests/balon-labirenti-motor.mjs` (birkaç dakika: aynı bölümde ortak atış kalmasın).
- Kayıt `balonlabirenti_ilerleme` = `{v:1, lab:{'b1-1':3,…}, son:'b3-2'}`; `son` geri gitmez, 30 labirent bitince `b1-1` olur.
- Üç düzen var (`data-duzen`): `yan` (geniş), `ust` (tablet), `dik` (telefon: nişan yastığı). Hub'ın dik telefonda döndürme kuralı bu oyunda geçerli değildir.
- Çizimler inmezse düz çizimle oynanır; `.bl-wrap` içinde TEK kanvas kalmalı (testler ona bakar).

### Ritim Soruları (`games/ritim-sorulari/`, 23 Ara 2026 baştan yazıldı: 4 basamak × 4 şarkı)
- **Saf motor** `js/motor.js` (DOM yok): `new RitimMotor.Oyun('2-2', { tohum, dinle })`; `ilerle(dt)`, `vur(0-3)`, `olaylar()`. Müziğin saati motordadır, `game.js` notaları en çok 0,2 sn önceden Web Audio'ya yazar. Ezgiler `js/ezgiler.js`, sahne ve yerleşim `js/cizim.js`, akış ve ses `game.js`.
- **Tabela ile davullar yalnız `soruBas()`'ta, tek soru nesnesinden basılır**; ikisini ayrı ayrı güncelleme (eski oyunun ağır hatası buydu). Yeni sorunun ilk 350 ms'inde (`KILIT`) vuruş yargılanmaz; müziğe davulla eşlik eden çocukta kilit sıradaki vuruşu da kapsar (`ESLIK`, en çok 1,2 sn). Bunu kısaltma: ritmi tutturan çocuk haksız yanlış alır.
- **Şarkı, soru türü, süre ya da sınır değişince:** `node tests/ritim-sorulari-motor.mjs` (yaklaşık 20 sn; konu = soru, ekler, robot dengesi). `GECER` 7, `TAM` 0,12 robotlarla denendi.
- Kayıt 12. ölçüde bir kez (`ritim_stats`: eski alanlar + `bolum`, `son`, `tam`). Yazılar DOM'da, resimler tuvalde: resim inmezse düz şekille oynanır.

### Satranç (`js/games/satranc*.js`, 23 Ara 2026: altı huyda rakip, Taş Okulu)
- **Satranç** (`js/games/satranc*.js`): `satranc-kural.js` DOM'suz (rakip huyları, 30 ders, yıldız, kayıt; testi `tests/satranc-motor.mjs`), `satranc-tahta.js` tahta ve girdi, `satranc-engine.js` Stockfish kuyruğu ve taş resmi, `satranc.js` ekranlar.
- `satranc-engine.js` ve `css/satranc.css` çevrim içi sürümle (`satranc-mp.js`) ORTAK: dışa açılan adlar ve `.chess-cell` sırası değişmez.
- Stockfish (1,58 MB) yalnız Penguen, Baykuş ve ipucunda iner; gelmezse yedek motor oynar, sıra takılmaz.
- Geri al, oyunu FEN'den değil hamle listesinden kurar (üç tekrar sayacı bozulmasın). Taş derslerinde şah yok: `chess.js` değil `dersHamleler` kullanılır.
- Kayıt `satranc_ilerleme` (`yarim`: rakip başına hamle listesi, `son`: en son oynanan; eski `mac` alanı okunur); hub seviyesi 1-6 rakipler, 7 Taş Okulu; `onComplete` çağrılmaz.

### Eşleştirme Ustası (`games/eslestirme-ustasi/`, 23 Ara 2026 baştan yazıldı: 3 yol × 8 durak)
- `js/desteler.js` çiftler ve cümleler · `js/motor.js` kural, masa kurucu, kayıt (ikisi de DOM'suz) · `game.js` akış ve yerleşim · `stil.css`. Tuval yok: her zarf gerçek bir `<button>`.
- Eşleşme `deger` ile denetlenir, sıra numarasıyla değil. Deste değişince `node tests/eslestirme-ustasi-motor.mjs`; bir masada iki anlama gelebilecek iki çift `CAKISMA`'ya yazılır. Uzun sözcüğe hece yeri `\u00AD` konur, sonra spec'in ekran testleri koşulur.
- Pul kuralı: keşif bedava, görülmüş eşi unutmak ya da eski zarfı boşuna açmak bir pul (`ac()` → `neden`, sözü `PUL_SOZ`). Kısa bakış "görülmüş" saydırmaz.
- Ekran testleri hub'daki çerçeve boyunda koşar (`EKRANLAR`); hub çubuğu değişirse o tablo da değişir. Balona ya da desteye yazı ekleyince testi koş.
- Sütun, zarf ve yazı boyu `yerlesim()`'den gelir; CSS'e elle ölçü yazılmaz. Zaman `bekle()` ile akar (molada durur), `setTimeout` kullanma.
- Kayıt anahtarı `eslestirme_stats`: `plays/pairs/best` eskiden kalma, silinmez; duraklar `yol` altında. **Test:** `npm run test:eslestirme`.

### Matematik Patlatma (`games/matematik-patlatma/`, 23 Ara 2026 baştan yazıldı: 4 bölge × 6 = 24 bölüm + 60 sn yarışı)
- `js/motor.js` saf kural (ekransız, tohumlu), `js/bolumler.js` tablo, `js/cizim.js` tek tuval sahne, `game.js` akış ve giriş. Tablo ya da kural değişirse `node tests/matematik-patlatma-motor.mjs 300`.
- Hedef yalnız patlama anında değişir; her patlamadan sonra en az 2 çözüm kalır. Toplam ve çarpımda hedef en büyük taneden büyüktür, bu korunmalı.
- Kayıt `matpatlatma_stats`: eski alanlar + `bolum` (yıldızlar), `yaris` (60 sn rekorları), `son`. Bölge no = eski `tier`. Skor bölüm başına bir kez (zincir n²×4 + yıldız başına 30), yarışta en çok 300.
- Tabela yazısı `islemYaz()` ile yazılır: motor aynı bilginin uzundan kısaya biçimlerini verir (`islemler`, `nedenler`), ilk sığan seçilir.
- Küçük resimler `bas()` ile önceden boyanır; kaldırılırsa WebKit yavaşlar.

### Bilgi Kulesi (`games/bilgi-kulesi/`, 23 Ara 2026 baştan yazıldı: 12 kat, 7 çan + karışık Büyük çan, 201 soru)
- `js/sorular.js` banka · `js/motor.js` kural ve kayıt (DOM'suz) · `js/cizim.js` sahne · `game.js` akış ve yerleşim.
- Soru eklerken: basamak 1-4, İLK şık doğru, neden zorunlu; soru ≤62, şık ≤24, neden ≤62 karakter → `node tests/bilgi-kulesi-motor.mjs`; sonra spec (her soru on boyda taşma için ölçülür).
- Yerleşim `yerlesim()` ile hesaplanır (dik / yatay / geniş; `--o` ölçek, `--u` üst çubuk), yazı `sigdir()` ile sığar; CSS'e elle boy yazma.
- Kayıt: `plays/best/peaks/triesToday/day` eskiden kalma, silinmez; `can, gor, yan, acik, yerler, sonCan` yanına eklendi (yer çan başına: başka çana geçmek silmez). Puan 12. katta ANINDA, bir kez yazılır.
- Çizim: `tools/blender/oyunlar/bilgi-kulesi.py` → `paketle.py`. **Test:** `npm run test:bilgi-kulesi`.

### Hava Hokeyi (`games/hava-hokeyi/`, 24 Ara 2026 baştan yazıldı: Sektirme Okulu 6 görev, 3 kupa 9 maç, çevrim içi 7 gol)
- `js/motor.js` fizik (sabit adım, DOM'suz) · `js/rakip.js` 9 rakip · `js/kural.js` yıldız, soru, kayıt · `js/ag.js` çevrim içi · `js/ongoru.js` çevrim içi misafirin öngörüsü (DOM'suz) · `js/sahne.js` çizim · `game.js` akış ve yerleşim.
- Çevrim içi misafir diski haberden değil `ongoru.js`'ten çizer: aynı motorla kendi şimdisine oynatır, haberin yaşını kendi tokmağının yankısından (gx, gy) ölçer. Haberdeki yeri doğrudan çizersen disk tokmağın içinden geçer ve takılır.
- Hızlı ileri vuruşta tokmak diski önünde taşır (`motor.js tasi`); geri çekilen el taşımaz (kendi kalesine gol olurdu).
- Masa 480×800 birimdir ve her ekranda bütün görünür; yatayda çocuk solda. Yerleşim `yerles()` ile hesaplanır, CSS'e elle boy yazma.
- Ağ alanlarının adı ve sırası DEĞİŞMEZ: önbellekteki eski sürümle aynı maçı oynar. Fizik iki tarafta aynı motordan geçer.
- Zorluğu değiştirirsen `node tests/hava-hokeyi-motor.mjs --dok` (rakip başına 200 maç) ile kazanma oranlarına bak.
- Kayıt `havahokeyi_ilerleme`; yıldız ve puan son golde bir kez yazılır. **Test:** `npm run test:hava-hokeyi`.

### Son Kart (`games/son-kart/`, 24 Ara 2026 baştan yazıldı: ağaç evde mevsim kartları; 10 masa, serbest masa, çevrim içi 2-4 kişi)
- `js/deck.js` + `engine.js` kural · `bot.js` rakip huyları · `masalar.js` masalar, öğretici dizilişi, kayıt, bütün sözler, el düzeni (DOM'suz) · `kart.js` kart yüzü · `ui.js` ekran · `net.js` oda · `main.js` akış.
- `rooms/son-kart/{kod}` alan adları DEĞİŞMEZ (eski sürümü açık çocukla aynı odada oynanır; spec eski dosyaları `66caf25`'ten alıp iki yönde maç oynatır). Başkası adına yazılan her şey `net.islem` (transaction).
- **İşlem ve boş yerel kopya:** SDK, dinlenmeyen bir yolda işlemi önce `null` ile çalıştırır ve ara değeri ekrana yansıtır; ekran bunu "oda silindi" sayar. Oda dinlenmeden önce başlayan işleme `undefined, false` verilir.
  Sahte veritabanı (`fake-rtdb.js`) bunu göstermez: oda akışı değişince spec'in "gerçek SDK" testleri de koşar (31 Ara 2026: kodu giren çocuk menüye dönüyordu).
- Bekleyen kurucu yalnız `oda.onDisconnect().remove()` kurar, `presence` kurmaz: ikisi birden olursa silinen odadan hayalet kayıt kalır. Dönünce `odayiTut` odayı aynı kodla kurar.
- Resimler `K.iste` ile ilk kareden sonra istenir; `index.html`'de `data-ikon` değil `data-resim` yazılır (yoksa WebKit yavaş ağda boş ekran gösterir).
- Mevsim harfleri g/y/r/b kodda kalır. Söz eklemek gerekirse `masalar.js`'e hazır kalıp yazılır, ek üretilmez. Marka benzerliği yasak: eğik oval, siyah kart, dört renkli +4, ters köşe sayısı yok.
- Masanın kartı ya da rakibi değişince `tests/son-kart-motor.mjs` kazanma oranlarını yeniden ölçer. **Test:** `npm run test:son-kart`.

### Kelime oyunlarının ortak parçaları (25 Ara 2026): harf klavyesi, ipucu işareti, sözcük bankası
- `js/harf-klavyesi.js` (`HarfKlavyesi.kur(kap, ayar)`), `js/harf-ipucu.js` (`HarfIpucu`), `js/sozcuk-bankasi.js` (`SozcukBankasi`), stil `css/harf-klavyesi.css`. Yükleniş: ipucu, klavye, banka, oyun (hub'da games.json `files`, iframe'de `<script src>`). Yeni harf klavyesi YAZMA, bunu giydir (`--hk-*`, `--hi-*`; liste CSS'in başında).
- Klavye kabın enine bakar (6, 8, 11 sütun); 44 px tuş için kap en az 284 px. Harf BASINCA yazılır, gerçek klavyeyi de o dinler: oyun ayrıca `keydown` dinlemez. `kapat(true)` yalnız rakibin sırasında ve oyun bitince; ekran kapanırken `yoket()`. Basılı tutulan tuşun click'ini klavye kendisi yutar (yeni ekrana düşmez). "Kelimeni yaz" sade ekranının dar yerleşimi yalnız `[class="word-setup"]` içindir; köke sınıf ekleyen oyun kendi yerleşimini yazar.
- Banka: 450 Türkçe + 120 İngilizce, SIRASI SABİT (günün sözcüğü ona bağlı): yeni sözcük kendi boyunun sonuna, çıkarılanın yenisi onun yerine. `duz` ile karşılaştır, `s` göster. Denetim `node tests/sozcuk-bankasi-motor.mjs`.
- `hazirla()` geniş listeyi (Kelimelik'in temiz sözlüğü: `games/kelimelik/dict.js` + üç metin dosyası) ilk gerektiğinde indirir; inmezse false döner, sonraki çağrı yeniden dener. Liste yokken `gecerliMi` bilmediğine null der. Rakibe her zaman yalnız `gosterilebilir` sözcük gider. `olmazSozu` I ile İ'yi karıştırana doğrusunu sorar ("KİTAP mı demek istedin?"); uygunsuz yazılana (`KelimelikDict.uygunsuz`) öneri yapmaz.
- `games/kelimelik/*` adresleri yönlendirilir ya da kapatılırsa dört sözcük oyunu da geniş listesiz (yalnız bankayla) kalır.
- Test: `npm run test:harf-klavyesi`, `npm run test:sozcuk`; `tests/helpers/kucuk-belge.js` betikleri oyunun index.html'inden okur.

### Günlük Kelime (`games/gunluk-kelime/`, 25 Ara 2026 baştan yazıldı: Dere Kenarı Gazetesi)
- **Saf motor** `js/motor.js` (DOM yok; banka, işaretleme ve sözlük dışarıdan verilir), akış ve çizim `game.js`, düzen `stil.css`. Klavye, işaretler ve sözcükler ortak: `js/harf-klavyesi.js`, `js/harf-ipucu.js`, `js/sozcuk-bankasi.js`.
- **Kural, puan ya da banka değişince:** `node tests/gunluk-kelime-motor.mjs` (300 gün yineleme, ipucu sızması, 1000 günlük robot, puan tek kez).
- Kayıt anahtarları `gunlukkelime_save` ve `gunlukkelime_stats` değişmez; eski sürüm yeni kaydı açabilmeli. İpucu satırı `{guess:'', marks:[], ip:1}`; `arsiv` kaydının 4. alanı basıldığı gün, `isaret` anlatılmış işaretler.
- Gazete yazısı kutusuna göre büyür (`sigdir()`); boşluktaki harfin eni sabittir (`.bosluk i`), yoksa harf dizilince cümle taşar; sığmazsa cümle ile ipuçları sırayla görünür (`.cift`). Yeni öge ekleyince test 300 sözcüğü yedi boyda yeniden dener.
- Düğmeler `dokun()` ile bağlanır: parmak kalkınca iş yapılır, ardından yeni açılan ekrana düşen click yutulur. Düğmeye doğrudan `click` bağlama, telefonda çift iş yapar.
- `border-image` kullanan kutuda resmin orta rengi zemin olarak da verilir; yoksa %125 ve %150 ölçekte ek yeri çizgi olur.

### Lingo (`games/lingo/`, 25 Ara 2026 baştan yazıldı: Büyüyen Tırtıl)
- `games/lingo/js/motor.js` kural ve kayıt (DOM'suz, `node tests/lingo-motor.mjs`), `js/sahne.js` tuval, `game.js` akış. Kelimeler `js/sozcuk-bankasi.js`ten; oyuna ayrı liste eklenmez.
- 9 kelime, 2-10 harf, 5 hak; puan (6 − deneme) x harf x 2; anlam panosu 700 ms kilitli. Yıldız `LingoKopru.yildiz` ile özet açılmadan karta yazılır.
- Harfler HTML, boğumlar tuval: sahnenin yeri değişirse `olc()` yeniden çalışmalı (ResizeObserver yapıyor, testi var).
- Çift dokunuş tek dokunuştur: `dugme()` iş görünce `yut()` aynı yere 500 ms içinde gelen ikinci dokunuşu durdurur. 46 px'ten küçük boğumda (`.ufak`) tik çizilmez, S altındaki tikle Ş gibi okunurdu.
- Yerleşim body sınıflarıyla: dik, genis, yatay, mini, enli, basik, dar. Kutu ölçüsü değişince `araclar/sigma` ya da spec'in "bütün boylarda" maddesi koşulur.

### Kelime Tahmin ve Harf Tahmin (çevrim içi 2 kişi + tek başına, 25 Ara 2026: Karşı Balkonlar, Işıklı Tabela)
- **Kelime Tahmin** (Karşı Balkonlar): kural `kelime-tahmin-motor.js` (DOM'suz, `node tests/kelime-tahmin-motor.mjs`), ekran `kelime-tahmin.js`. Tek kişilik ve çevrim içi aynı `sahne()`yi kullanır.
- Lobi giydirme: `window.LobiEk[slug] = { menu, yazma }` varsa `lobby.js` menüyü ve "Kelimeni yaz" ekranını oyuna bırakır; yoksa eski lobi aynen çizilir (testle kilitli).
- Yerleşim sınıfları kap boyuna göre: `kt-genis / kt-dik / kt-yatik` + `kt-kisa`, çok basıkta `kt-dar` (dik) ve `kt-serit` (yatık). Saksı boyunu `boyla()` hesaplar; raf hep tam sıra gösterir.
- İşaret yalnız `HarfIpucu`'dan, kelime yalnız `SozcukBankasi`'ndan gelir; rakibin listesiz kelimesi ekrana yazılmaz ("•••••").
- Oyun odası alanları değişmedi: açık kalmış eski sekmeyle yeni sekme aynı maçı bitirir (testle kilitli).
- Üç çiçek eşiği bölümün kendi satırında (`BOLUMLER[].uc`); değiştirince motor testi 4-6'nın sırayla zorlaştığını ölçer. Her ekran `ekranKur()` ile kurulur: çift dokunuşu yutar, duran parmağın yanında ikinci parmağa "click" verir.
- **Harf Tahmin** (Işıklı Tabela): `harf-tahmin-motor.js` kural, dükkân, Zıp (DOM'suz, `node tests/harf-tahmin-motor.mjs`); `harf-tahmin-sahne.js` yalnız ekran (`HarfTahminSahne.kur`); `harf-tahmin.js` akış ve lobi parçaları (`HarfTahmin.lobi`). Çevrim içi kurallar `js/multiplayer.js`'te.
- `#my-reveal` arkadaşın tabelası, `#op-reveal` kendi tabelan (harfler sönükken de okunur). Testte yanan ampul `.it-ampul.yanik`, sonradan açılan `.sonradan`.
- Yerleşim `yerles()` ile ölçülür: `data-duzen` genis | dik | yatay, `data-sikisik`, `data-mini`. Boyut değişince 16 boyda `araclar/sigma` koşulur.
- Dükkân kelimeleri `js/sozcuk-bankasi.js`ten süzülür; ayrı liste eklenmez. Dükkân sözü bankanın sayımına uymalı (testi var: en sık ünlüler A, E; ünsüzler K, R, N, T).
- Kalıp bilinmeyen maçta ampul `belirsiz` çizilir; "hepsi ünsüz" gibi gösterilmez.

### Sayılarla Boyama (`js/games/sayilarla-boyama*.js`, 25 Ara 2026: Mozaik Avlusu, 12 resim)
- `-motor.js` DOM'suz: resimler (sayı dizisi), bölgeler, yazılar (rakam / zar / onluk kart / işlem), çizgi, yanlış ve yıldız, kayıt biçimi, yerleşim, ok yolu. `-cizim.js` tuval parçaları ve düz renk yedeği. Testi `tests/sayilarla-boyama-motor.mjs` (robotlar `ROBOT=500`).
- Çizgi yalnız başladığı bölgeyi döşer; parmaklar `pointerId` ile ayrı izlenir, kâse değişince süren çizgiler biter. Yanlış basış yıldızı düşürür: karalayan robot 3 yıldız alamaz, bu kural gevşetilmez.
- Yuva parlaması Kalp'te numara değişince ve Sarmal'a basınca, ötekilerde yalnız 8 sn dokunulmayınca: yazıyı okumak öğretilen şeydir.
- Kutlamada art arda gelen vuruş (araları < 0,6 sn) sevinçtir, aşama atlatmaz; yeni resim vuruşlar dinince açılır (`vuruldu`, `perdeTam`). Sarmal'a basış yalnız sözü yineler, yuva göstermez.
- Yıldız son taşta, kutlamadan ÖNCE yazılır (`onLevelRepeat`); `onComplete` yalnız on iki resim ilk kez bitince. Taşlar `sayilarlaboyama_mozaik` anahtarında, resim adıyla.
- Dar ekranda resim parçalara bölünür (`bol`): yuva 44 px'in altına inmez, taş küçültülmez.

### Emoji Yapıcı (hub modülü, 25 Ara 2026: Keçe Yüzler)
- Kurallar `js/games/emoji-yapici-motor.js` (DOM'suz), yüz çizimi `emoji-yapici-cizim.js` (`YER`: her yüzün göz, kaş, ağız, baş yeri), arayüz `emoji-yapici.js`. 1-6 sipariş, 7 Serbest.
- `emojiyapici_save` biçimi, parça sırası ve sayısı DEĞİŞMEZ (eski yüzler sıra numarasıyla saklı); baş takısı isteğe bağlı `bas`. Pano `Progress` ayarı `emojiPano`, `b1`-`b6` METİN (dizi buluttan bozuk döner).
- Oyun yıldıza değil panoya bakarak başlar. Sürekli dönen css hareketi ekleme: duran ekran her karede baştan boyanıyordu.
- Olay eklerken: adsız sorulan olayda akla yatan her duygu kabul listesine girer; seçenekleri `ADSIZ`'da kabul listesine göre elle seçilir (iki duygunun parçası karışınca yüz ret olmasın, motor testi dener). Duygusu olaydan çıkmıyorsa adsız sorulmaz. Neden cümlesi okuma bitmeden geçmez (`okununca`), bölümün son sözü `kisa`.
- Yüz ya da parça çizimi değişince `YER` elle ayarlanır, spec'teki "yüzün içinde" ölçümü denetler. Değişince `npm run test:emoji-yapici`.

### Kelimelik (`games/kelimelik/`, çevrim içi 2 kişi + robot + tek başına; 25 Ara 2026 onarıldı)
- `dict.js` sözlük · `engine.js` yerleşim ve puan · `mac.js` maç kuralları (DOM ve ağ yok) · `ai.js` robot · `net.js` oda · `game.js` ekran. Üç kip aynı `oda` nesnesini ve `mac.js` işlevlerini kullanır; yeni kural `mac.js`'e yazılır.
- `words.txt yaygin.txt suzgec.txt` birlikte üretilir, elle düzeltilmez; değişince `dict.js` `SURUM` artar.
- `isValid` yalnız çocuğun kendi yazdığını denetler. Ekrana, iletiye, odaya sözcük yazmadan önce `gosterilebilir` sorulur; geçmezse yalnız puan yazılır. Geri çevrilen sözcük yazıyla yinelenmez, tahtada işaretlenir. Robot yalnız yaygın listeden oynar.
- `rooms/kelimelik/{kod}` alan adları DEĞİŞMEZ (spec eski dosyaları `88afcfc`'den alıp iki yönde maç oynatır). Sonradan eklenen isteğe bağlı alanlar: `board[].j` (joker, puanı 0), `koptu/{pid}` (sunucu saati), `cikti/{pid}` (bilerek çıktı), `bitis`, `hizli` (Hızlı Eşleş'in odası). Hamle `net.islem` (transaction) ile yazılır; oyunu bitiren yazı ekrana ancak sunucu onaylayınca gelir (iki kazanan çıkmasın).
- Kopma: bekleyen kurucunun odası silinir; maçta `koptu/{pid}` ile `leftBy` birlikte yazılır (eski sürüm "ayrıldı" görür), 30 sn içinde dönen siler ve sürer. `leftBy` tek alandır, ezilir: "çıktı mı" yalnız `cikti`'den okunur. onDisconnect sözü odada görünmeden ÖNCE verilir, çıkış yazısından SONRA geri alınır (`net.js` `sozVer`).
- Dönen çocuk, `koptu` izi sunucuda silinene kadar bağlı sayılmaz (`NET.bagli()`), düğmeleri kapalı kalır: ekranındaki tahta eskidir, bu sırada yazılan hamle ağ yine giderse SDK'nın oda kopyasını bozar. Odaya bağlı durum (`donuyor`) `true` değil oyuncu kimliği tutar, sonraki maça taşınmaz. Maçta kopukken `uyanikTut` SDK'yı yeniden başlatır; aralığını 10 sn'nin altına indirme, yavaş ağda bağlanma yarıda kesilir.
- Ağ yeni geldiyse SDK'nın eldeki kopyası eskidir: işlemde `undefined` dönmek sunucuya sormadan vazgeçer. Kopmayı aşması gereken yazı `sonunaDek` ile yapılır. Ana sayfa oyunu kapatırken `kelimelik-cik` olayını yollar: bilerek çıkıştır, beklenmez.
- Çift dokunuş: yeni ekran `ekranAc` ile açılır, son dokunulan yer 450 ms kapanır (`parmagiKapat`; ekran kendiliğinden değiştiyse tümü); aynı taşa ya da kareye ikinci basış sayılmaz (`ikinciMi`). Ham dokunuş yollayan test önce `hazir(s)` bekler; `l.tap()` kendisi bekler.
- Parmakla sürüklenen taş, parmağın değil GÖRÜNDÜĞÜ yerin karesine düşer (`surukle` içinde `orta`); çizilen yer ile hedef aynı hesaptan gelir, ayrı yazma. Sürükleme başlayınca parmak `#kl-root`'a yakalanır (`setPointerCapture`): dokunulan taş yeniden çizilip sayfadan çıkarsa tarayıcı o parmağı bildirmez. Ekran değişince sürükleme bırakılır (`suruyor()`). `style.css`'te `:has` yok: eski tabletler kuralı tümden atar, yerleşim `body.kl-oyunda` sınıfına bakar.
- Odadan gelen oyun her değişimde `mac.denetle`'den geçer; geçmezse çizilmez, maç biter. Eski sürümün harfsiz jokeri (`*`) burada, sözcüğü tamamlayan harfle doldurulur. **Test:** `npm run test:kelimelik`.

### Okuma bilmeyen çocuk: `js/oyun-oku.js` (`OyunOku`, 24 Ara 2026)
- `OyunOku.soyle(metin)` yönergeyi cihazın kendi (yerel) Türkçe sesiyle okur; ses yoksa ya da site sesi kapalıysa susar. `OyunOku.dugme(() => metin, sinif)` dinleme düğmesi verir, Türkçe ses yoksa gizli kalır. Ses listesi sonradan gelebilir: düğme sonradan belirir. Yeni anaokulu oyunu bunu kullanır.

### Sayı Sayma (`js/games/sayi-sayma.js`, 24 Ara 2026 baştan yazıldı: Sayı Treni, 6 bölüm x 5 vagon)
- `sayi-sayma-motor.js` kural (DOM'suz; soru, seçenek, ipucu) · `sayi-sayma.js` sahne · `css/sayi-sayma.css` yalnız görünüş.
- Bütün yer ve boylar `yerlesim()` içinde (genis / dik / basik); CSS'e elle boy yazma. Boyut değişince `ciz()` hâli motordan yeniden kurar.
- Yıldız son doğru yanıtta yazılır (`dogru()`), tren geçişinden sonra motor aynı değeri yazar.
- 6. bölümde inenlerin yeri (`R.inen`) her düzende ayrılır; test 12 boyda "görünen inen = b" ister.
- Resim inmezse `.ss-duz*` şekilleri görünür; yeni resimli parçaya düz karşılığını da ekle.
- Değişince: `node tests/sayi-sayma-motor.mjs`, sonra `tests/sayi-sayma.spec.js` (dialog ve otomatik-gecis testleri de bu oyunu kullanır).

### Renk Eşleştirme (`js/games/renk-eslestirme.js`, 24 Ara 2026 baştan yazıldı: "Gökkuşağı Tepesi", 6 bölüm)
- Kural, sorular, renk ve karışım tablosu DOM'suz `renk-eslestirme-motor.js`'te (`RenkMotor`); sahne yalnız `O.dene()` sonucunu gösterir. Bütün yerler `yerlestir()` içinde hesaplanır, CSS'te sabit konum yok.
- Adı `_n` ile biten kareler gridir, `boya()` çalışırken renklendirir. Yeni nesne `NESNELER`'e eklenirse spec paketteki rengini ölçer (≥ %80 kendi rengi, başka renkle ΔE ≥ 25).
- Yıldız son doğruda, gösteriden ÖNCE yazılır (`bildir`). Sepet ve ton bölümünde yalnız ilk denemede bilinen doğru sayılır (`tekSefer`), yoksa karalayan da yıldız alır.
- Seviye 1 ile açılınca (`geri.otomatik` değilse) ilk yıldızsız bölüme geçer (`onLevelPick`). Testte belli bir bölüm için `GameEngine.startGame(oyun, n, true)` kullan.
- 3. bölümde seçim ancak nesne yerine konunca ya da başka nesneye dokununca değişir; 24 px'ten az kayan parmak dokunuştur.
- Değişince: `node tests/renk-eslestirme-motor.mjs` ve `playwright test tests/renk-eslestirme.spec.js`.

### Şekil Bulmaca (`js/games/sekil-bulmaca*.js`, 24 Ara 2026: Tahta Oyuncakçı)
- `sekil-bulmaca-motor.js` DOM'suz: 13 şekil, altı bölüm, diziliş çözücü, yıldız ve YERLEŞİM (`yerlesim(T, E, Y)`); testi `tests/sekil-bulmaca-motor.mjs`. Blender betiği şekilleri bu motordan okur: şekil değişirse `s_*` yeniden çekilir.
- Yeni oyuncak: motorda `OYUNCAK`, `sekil-bulmaca.js`'te `GOSTERI` süresi ve `canlandir`, css'te `.o-<ad>.canli`.
- Parçalar beyaz tahta çekimidir, renk tuvalde çarpılır; resim inmezse düz şekil çizilir.
- Takılan çocuk: `M.yardim(T, p)` ('' · 'yer' · 'cevir') ikinci yanlış denemede yardım verir; `yanlis` yıldız içindir, `takilma` yardım için, karıştırma. `boylu` bölümde (4) tepsi parçaları küçültülmez: soru boydur.
- Yıldız son parça oturduğu anda yazılır (`yildizYaz`), gösteri sonra gelir. Testte sürüklemeden ve dokunmadan önce `altinda()` bekle: parça eve gerçek zamanda döner.
- Sol sütun (`ustKoy`) balonun BOYUNA bağlıdır; ses listesi geç gelince balon uzar. Balonun içine sonradan beliren bir şey eklersen gözcü (`ResizeObserver`) onu da görmeli.

### Tetris (`js/games/tetris*.js`, 24 Ara 2026: Dokuma Atölyesi, 20 sipariş)
- `tetris-motor.js` DOM'suz (kural, 20 sipariş, dört soru türü, yıldız, kayıt; testi `tests/tetris-motor.mjs`, sıkı ölçü `OYUN=300`; ayna ve yarım soruları yalnız `ESMOTIF`'ten), `tetris-cizim.js` tezgâh ve kilim tuvali, `tetris.js` ekranlar ve girdi.
- Kayıt `tetris_ilerleme` + eski `tetris-best`. Hub seviyesi 1 Serbest Dokuma, 2-6 raflar; `onComplete` çağrılmaz, yıldız son sıra dolduğu anda yazılır.
- Taşma oyunu bitirmez: düğüm çözülür (bir yıldız), üçüncüde "Bir daha dene". Siparişleri değiştirince `OYUN=300` koş: 5-4 çocuk robotunda %65 sınırına yakın (%68).
- Pencere açılınca 600 ms basış alınmaz (`SAKIN`): testte basmadan önce en az 650 ms ilerlet.
- Simge resmi inene dek düğmede `.tt-soz` yazar; yeni simgeli düğmeye söz ver. `anahtar`'a "yama" ekleme: "yan yana" aramasını bozar.

### Kesir 2048 (`games/kesir-2048/`, 23 Ara 2026 baştan yazıldı: Pizzacı Zıp, 4 dükkân × 6 bölüm)
- **Saf motor** `js/motor.js` (DOM yok). Değerler 1/24 birimidir (1/8 = 3, 1/3 = 8, tam = 24), `payda` yalnız yazıdır: 2/4 ile 1/2 aynı değerdir, serviste değer karşılaştırılır. Bölümler `js/bolumler.js`, çizim ve yerleşim `js/cizim.js` (`yerlesim()`), akış `game.js`.
- **Kural, bölüm ya da hak değişince:** `node tests/kesir-2048-motor.mjs` (bağımsız kesir hesabı, 300 tohumda bitirilebilirlik, çocuk ve karalama robotları). Çocuk robotu en düşük bölümde %81, sınır %80: 4-6'yı zorlaştırma.
- Dilim resmi tek pizzadan kesilir; açı = değer × 15°. Alan testi ±%1,5. Pizza resmi değişirse merkezde ve yuvarlak kalmalı.
- Şeritte 4/4 kesir olarak yazılır, yalnız paydası 1 olan "1" görünür (`game.js` `kesir()`). Dik ekranda banko masanın arkasında kırpılır (`bankoCiz`).
- Kayıp penceresi (`pencere()`) dilimleri kart sığana kadar küçültür, boy sınırı yazılmaz; `.sik` = kesir dilimin yanında. Karta yeni öge eklersen ölçüm kendiliğinden uyar, son çare `#ciftler` kayar.
- Yatık telefonda dar düzen (`V.ince`) tezgâhın yanında kalan yere bakar, 262 px'ten alçakta `V.alcak`. Pencere değişirse testteki `karttaMi()` her şeyi kartla karşılaştırır.
- Kesir metinleri `{1/4}` diye yazılır, ekranda alt alta çizilir; kesre ek yazma, cümleyi eksiz kur.
- Kayıt anahtarı `kesir2048_stats` değişmez. İçerik: bilinen 2048'in kare taşlı görünüşüne dönme.

### Bilgi Takımı (`games/bilgi-takimi/`, 24 Ara 2026 baştan yazıldı: İzci Kampı, 10 yapı, 10 arkadaş, 113 soru + 74 sözcük + üretilen işlemler)
- `js/sorular.js` banka ve sözlük · `js/bolumler.js` yapılar ve arkadaşlar · `js/motor.js` kural ve kayıt (DOM'suz) · `js/cizim.js` sahne · `game.js` akış ve yerleşim.
- Yapının `parca` sayısı `cizim.js` YAPI'daki parça listesiyle AYNI olmalı (spec denetler). Parça ya da ip değişince motor testindeki geçme oranları yeniden ölçülür.
- Soru eklerken İLK şık doğru, neden zorunlu → `node tests/bilgi-takimi-motor.mjs`; sonra spec (her soru on boyda, üst sıra ve takım on üç boyda taşma için ölçülür).
- Kayıt `bilgitakimi_save`: `energy/daily/season*` eskiden kalma, silinmez; yenisi `kamp` içinde (`kamp.secti`: çocuk arkadaş seçmeyi öğrendi, söz bir daha çıkmaz). `bilgitakimi_stats.seasonsCompleted` rozeti besler. Puan yapı bittiği ANDA bir kez yazılır.
- Çizim: `tools/blender/oyunlar/bilgi-takimi.py` → `paketle.py`. **Test:** `npm run test:bilgi-takimi`.

### Space Waves / Işık Rotası (`js/games/space-waves*.js`, 24 Ara 2026 baştan yazıldı: 10 rota + Sonsuz Uçuş)
- **Saf motor** `space-waves-motor.js` (DOM yok, dünya yüksekliği 420, sabit adım): uçuş, engel, kapı, yakıt, kalkan, puan. Sonsuz Uçuş'ta iki doğru bir kalkan doldurur, kalkanlar tamsa doğru +5 ışıktır; kaçırılan soru iki kapı sonra yine gelir. Sorular `space-waves-questions.js` (10 konu × 11; doğru şık bankada hep ilk, oyunda karıştırılır). Sahne `space-waves-cizim.js` (`SwSahne`), akış `space-waves.js`.
- Duraklara topluca "gezegen" denmez (Ay uydu, Ceres ve Plüton cüce gezegen): "durak" ya da "rota".
- **Kural, soru ya da hız değişince:** `node tests/space-waves-motor.mjs` (`DENEME=1000` plan ölçüsü): rastgele basan inemez, %75 bilen çocuk iner, Sonsuz Uçuş'ta bilen bilmeyenin en az 1,4 katı skor yapar.
- Kayıt `spacewaves_ilerleme` iniş anında bir kez yazılır; eski yıldızı olan çocukta ilk üç rota açık gelir.
- **İsim listesi** `leaderboards/space-waves`: `firebase.database()` yalnız "Kaydet"te çağrılır. Test, sayfa açılmadan Firebase adreslerini kapatır ve sahte veritabanı kullanır; canlıya yazma.
- Ekran sınıfları: `.dikey`, `.basik` (yan telefon), `.dar`, `.alcak` (tarayıcı çubukları açık küçük pencere).

### Kelime Balonu (`games/kelime-balonu/`, 24 Ara 2026 baştan yazıldı: 4 ip × 6 = 24 bölüm)
- Kural `js/motor.js` (DOM'suz, tohumlu), kelimeler ve bölümler `js/kelimeler.js`, yerleşim + çizim `js/cizim.js`, akış `game.js`. Atışın sonucu dokunulduğu anda bellidir; uçuş, patlama ve harf yalnız görüntüdür.
- **Kelime, bölüm ya da tahta değişince:** `node tests/kelime-balonu-motor.mjs`. Karalayan robotun geçmediğini, %75 bilenin geçtiğini, sıradaki harfe hep yol olduğunu ölçer. Yeni kelimenin resmi `data/icons.json` "dosyalar"a yazılır, sonra `npm run icons`.
- Köpüğün yeri ikidir: `yeri(b)` varacağı yer, `konum(b)` göründüğü yer (yükselme, 3. ipte rüzgâr). Dokunuş ve testler `konum`a bakar.
- Üç yerleşim var: dik (7 sütun), geniş (11), yatık (yükseklik en çok 430). Ekran dönünce harfler aynı kalır (`yenidenDiz`).
- 2-4. ipte yeni kelime ilk harf vurulana kadar açık durur (`ortSay` / `ortDene`), en az `gorun(kelime)` saniye; örtüdeki göz (`bBak`) cezasız yeniden gösterir. Göz "hatırla", "eksik harf" ve "kendin kur"a konmaz.
- İnmeyen ikonun yerine düz biçim gelir (`inmedi` → `oyun.css` `.duz-*`): yeni ortak ikon kullanılırsa oraya karşılığı yazılır.
- Kayıt `kelimebalonu_stats`: `best[1..4]` rozetlerce okunur, silinmez.

### Desen Tamamlama (`js/games/desen*.js`, 25 Ara 2026: Boncuk Atölyesi)
- `desen-motor.js` DOM'suz: renkler, biçimler, altı bölüm, soru üretimi, yıldız ve yardım kuralları; testi `tests/desen-motor.mjs` (bağımsız çözücü her soruda tek yanıt bulur). Yeni kural `BOLUMLER[…].kural`'a yazılır; dizide kural en az iki kez tam görünmelidir.
- 6. bölümde iki boşluk sırasız dolar: `dene(n)` boncuğu onu bekleyen boşluğa yollar, `dene(n, k)` (sürükleme) yalnız k'ye bakar. 5. bölümde "?"nin çizgisi yoktur: delik çizilirse sayı ya da boy söyler.
- Boncuklar gri çekilir (`boncuk_*_n`), `boyali()` açıklığına göre altı renge boyar: yeni renk = `RENKLER`'e dört ton, yeni çekim gerekmez. Yan yana gelemeyen renkler `YAKIN` / `SIKI`'da.
- Kolyenin eğrisi tek yerdedir (`duzen`): tepsi, askı ve Panda'nın boynu aynı hesabı kullanır. Bütün yerler `yerlestir()`'den gelir; ekran dönünce, balon uzayınca ve gösteride de o çalışır.
- Yıldız son boncuk takıldığı anda yazılır (`puanBitti`), gösteri ve 6. bölümün armağan turu (`tip: 'kur'`, puansız) sonra gelir.
- Tepsi dokuz parçadan tek tuvale çizilir (`tepsiCiz`); `border-image` kullanma: 1,25 ve 1,5 yoğunlukta parçaların arasında ince çizgi kalıyordu.

### Matematik (`js/games/matematik*.js`, 25 Ara 2026: Bal Peteği)
- `matematik-motor.js` DOM'suz: sekiz bölüm, işlem havuzları, yanılgılı seçenekler, petek gözlerinin hâli (`gozler`, `sayilacak`, `anlat`), kart yazısı ve okunuşu; testi `tests/matematik-motor.mjs`. Yeni bölüm: `BOLUMLER` + `tarif()`.
- `matematik.js` bütün yerleri `yerlesim()`de hesaplar (genis / dik / basik). Peteğin o anki hâli `hal` ve `rakam` dizilerindedir; ekran dönünce `ciz()` oradan kurar, DOM'dan okunmaz. Göz aralığı 100 px, Blender'daki `GOZ` ile aynı olmalı.
- Zamanlayıcılar `sonra` (oturuma bağlı) ve `soruda` (soruya bağlı) ile kurulur, düz `setTimeout` yok. Yıldız son doğruda yazılır, `onComplete` kavanoz gösterisinden sonra.
- Sesli sayma: `anlat()` adımları zincirdir, söylenen sayının süresi motordaki `sozSure` (10'a kadar 0,7 sn, sonrası 0,9 sn; ölçülmüş söz süresi + pay). Kısaltma: her yeni söz öncekini keser. 20'lik petekte yardım düğmesi `.mt-anlat` hep panjurun altındadır, panjur açılınca basılır.
- Kökte `overflow: clip` kalmalı: `hidden` olursa odak ya da ekran okuyucu sahneyi kaydırır.

### Hafıza Kartları (`js/games/hafiza-kartlari*.js`, 24 Ara 2026: Ağaç Apartmanı)
- `hafiza-kartlari-motor.js` DOM'suz: 28 komşu, on bölüm, kurallar, yıldız ve YERLEŞİM (`yerlesim(W, H, n)`: yan / dik / basik); testi `tests/hafiza-kartlari-motor.mjs` (`--tablo` robot ve kapı boylarını döker).
- Hata = daha önce görülmüş kapıyı unutmak; şansla açılan kapı hata değildir. Bölüm ya da pay (`PAY3`, `PAY2`) değişirse üç robotun yıldızlarına bak.
- Yeni komşu: motorda `HAYVAN`/`ESYA` (gölgesi tanınıyorsa `GOLGELI`, küçükken karışıyorsa `KARISAN`), Blender'da `<ad>_bekle` ve `<ad>_mutlu` (eşya tek resim), paket tarifinde sayfası. Testte en benzer iki resim 0,14'ten uzak olmalı.
- Kapı üst üste resimlerdir: oda → komşu → çerçeve → kanat (88 × 100 çizim pikseli, boşluk 68 × 76). Tuvaller `boyala()` ile ekranda durduğu boyda çizilir; sabit büyük boyda çizersen telefonda kenarlar tırtıklı olur.
- Yıldız son ikiz açıldığı anda yazılır, gösteri (`gosteri`) sonra gelir.
- Açılış gösterisi `#app-toast` kalkınca başlar (`hazir`): bildirim alttaki komşuları örtüyordu. Açık kapı varken el yalnız ikizi gösterir (`ipucu`).

### Hece Birleştirme (`js/games/hece-birlestirme.js`, 24 Ara 2026 baştan yazıldı: "Hece Köprüsü", 6 bölüm)
- Sözcükler, heceler, şaşırtmacalar ve yıldız DOM'suz `hece-birlestirme-motor.js`'te (`HeceMotor.BANKA`: `ad: ['he-ce', 'şaşırtmaca …']`); sahne yalnız `O.dene()` sonucunu gösterir. Bütün yerler `yerlestir()` içinde hesaplanır, CSS'te sabit konum yok.
- Yeni sözcük: BANKA'ya yaz, torbasına ekle, `s_<ad>` resmini pakete koy, `node tests/hece-birlestirme-motor.mjs` koş. Test şaşırtmacayla kurulan her dizilişi Kelimelik sözlüğünde arar; gerçek sözcük çıkarsa düşer.
- Bir sözcükte aynı hece iki kez geçmez (hangi tahtanın doğru olduğu belirsizleşir).
- Bir kerelik hareket `ziplat(öğe, sınıf)` ile başlar; yeni sınıf eklersen `ANLIK` listesine de yaz (kalan sınıf sonrakini görünmez yapar). Playwright ayarı hareketi kapatır: hareketi ölçen test `test.use({ reducedMotion: 'no-preference' })` ister.
- Yıldız son hamlede, gösteriden ÖNCE yazılır (`bildir`). Seviye 1 ile açılınca (`geri.otomatik` değilse) ilk yıldızsız bölüme geçer; testte belli bölüm için `GameEngine.startGame(oyun, n, true)`.
- 24 px'ten az kayan parmak dokunuştur; her parmak kendi tahtasını taşır (`suruk` pointerId ile).
- Değişince: `node tests/hece-birlestirme-motor.mjs` ve `playwright test tests/hece-birlestirme.spec.js`.

### Sıralama (`js/games/siralama*.js`, 24 Ara 2026: Geçit Töreni)
- `siralama-motor.js` DOM'suz: altı bölüm, turlar, olaylar, yardım, yıldız ve YERLEŞİM (`yerlesim(T, E, Y)`); testi `tests/siralama-motor.mjs`. Boy ve uzunluk sorularında tepsi ile yolun ölçeği aynıdır (`AYNI`): soru boydur, küçültme.
- Yeni nesne/olay: motorda `NESNE`/`UZUN`/`OLAY` (en, ad ekleri, söz), Blender betiğinde aynı adlı parça, `paket/siralama.json`'da yaprağı. Uzun şeyler üç dilimle uzatılır (`DILIM`), renkleri tuvalde boyanır (`BOYA`): gövde boyunca düz ve beyaz çekilir. Boyanan yer `BANT`'taki satırlardır (karenin payı): resim yeniden çekilirse bu sayılar yeniden ölçülür. Renk doygunluğuyla ayırma, leke bırakır.
- Bir öğenin üstünde 450 ms'den uzun duran, en çok 32 px (`KAYMA`) kayan parmak "duran parmak"tır (`durgun`): o sırada başka parmak bastıysa kalkması dokunuş ya da bırakış sayılmaz, üstündeki öğeyi öteki parmak alabilir, gösteren eli durdurmaz. Seçimi yalnız tek başına 32 px'ten çok taşınan öğe siler (`kay`).
- "Hareketi azalt"ta geçiş süresi kısaltılmaz, `transition: none` olur: süre sıfıra yakınken `clientHeight` eski değeri okur, kart yanlış ölçülür.
- Yıldız son öğe oturduğu anda yazılır (`yildizYaz`), geçit sonra gelir. Testte sürüklemeden önce `altinda()` bekle: öğe eve gerçek zamanda döner.

### Harf Tanıma (`js/games/harf-tanima.js`, 24 Ara 2026 baştan yazıldı: "Kum Harfler", 6 bölüm)
- Kural, 88 sözcük, 58 harfin yazılış yolu ve parmakla çizme DOM'suz `harf-tanima-motor.js`'te (`HarfMotor`). Harfler resim değildir: gördüğü, çizdiği ve kabuktaki harf aynı `YOL`'dan oyulur; harfi değiştirmek için yalnız `YOL` düzenlenir.
- `SOZCUK`: `[yazılışı, başka adları…]`. Çocuğun resme verebileceği başka adları yaz: o harfin sorusunda yanlış seçenek olmaz. Yeni sözcüğün resmi `k_<anahtar>.webp`; her sorulan harfe en az üç resim (motor testi denetler).
- Bütün yerler `yerlestir()` içinde hesaplanır (yan / dik / basık); CSS'te sabit konum yok. Çizimde sapma payı 32 px, dört sapmada çizgi yeniden gösterilir, üçüncü gösterimden sonra Top kendisi çizer. Kaydırmadan dokunmak çizgiyi bir adım (`BASIS`) ilerletir; motorun `dokun`/`kay`/`ilerlet` sonucu ('cizgi', 'harf') HER yolda `cizSonuc`'a verilir, yoksa oyun kilitlenir. Kımıldamayan parmak (tableti tutan) ne çizimi tutar ne kalkınca dokunuş sayılır; ama yeni basmış parmak (`DURAN`, 400 ms) dokunuyordur: avucu kuma değen çocuğun dokunuşu yutulmamalı.
- Yıldız son doğruda, kale gösterisinden ÖNCE yazılır (`sonTur`). Seviye 1 ile açılınca ilk yıldızsız bölüme geçer; testte `GameEngine.startGame(oyun, n, true)` kullan.
- Dalga geçerken (`.gecis`) dokunuş sayılmaz; testler `.gecis` ve `.oldu` kalkana dek bekler.
- Değişince: `node tests/harf-tanima-motor.mjs` ve `playwright test tests/harf-tanima.spec.js`.

### Boyama (`js/games/boyama*.js`, 24 Ara 2026: Boya Masası, 20 resim)
- `boyama-motor.js` DOM'suz: resim listesi, bölge bulma ve küçük parça payı (`sec`), geri al, kayıt, yerleşim (`yerlesim`, `pencere`), galeri. Testi `tests/boyama-motor.mjs` (bölgeler kapalı mı, en küçük bölge, paket boyu).
- Resimler vektördür: `tools/blender/oyunlar/boyama.py` çeker, `boyama-harita.py` `r/<ad>.json` + gölge webp + galeri + `js/gorsel/boyama-resim.js` (sürüm) üretir. JSON elle düzeltilmez. Yeni resim: `s_<ad>` sahnesi, `RESIM` satırı, yeni bölge adı varsa `BOLGE_AD`.
- `levels` 10 kalır: `BoyamaMotor.bolum(resim)` yirmi resmi on yıldız yerine eşler; eski on resmin sırası değişmez.
- Ekran değişince ikinci dokunuş sayılmaz: `resimAcil`, `galeriAc` ve init `perdeKur(yer)` çağırır, `fazla(o)` kök öğede süzer. Yeni ekran değiştiren düğme `click` ile çalışmalı (yer oradan okunur).
- Yıldız son bölge dolunca, gösteriden ÖNCE yazılır (`onLevelRepeat`). Boyalar `boyama_resimler` anahtarında, bölge ADIYLA saklanır: bölge adı değişirse eski boya düşer.

### Ateş & Buz (`games/ates-buz/`, 23 Ara 2026 baştan yazıldı: 4 dünya × 5 = 20 bölüm)

- **Saf motor** `js/motor.js` (DOM yok; Node'da da çalışır): alan 34×20 hücre, hücre 36 px, sabit 60 adım/sn. Sıra: oyuncular → küpler → makineler → düğmeler.
  Yazı haritası `js/bolumler.js` (**üretilen/ölçülü veri**; işaretler dosyanın başında) → `js/bolum-kur.js` → motor. Çizim `js/cizim.js`, akış + çevrim içi `js/oyun.js`.
  `js/package.json` (`"type": "module"`) Node testleri içindir, silinmez.
- **Bölüm değişince:** `node tools/ates-buz-cozucu.mjs --bolum N --yaz` (gerçek motorla iki karakteri oynatır: çözüm, toplanamayan taş, geri dönülmez kilit,
  tek başına biter mi) → `tests/ates-buz-cozumler.json`. Harita özeti tutmazsa test kırmızı olur; JSON elle düzenlenmez.
  20. bölümün tam taraması çok uzun sürer: kilit denetimi taşlar ve (bir kez itilince yerinden çıkamayan) küp çıkarılmış haritada yapıldı (23 Ara: 389 durum, kilit 0).
- Bölüm kuralları: tam zıplama 122 px → basamak en çok 3 hücre; alçak tavan altında havuz en çok 2–3 hücre; ilk bölüm dışında **tek başına bitmez**; taş, düğme ya da kapı
  bir şeyin arkasında kalmaz; düşen karakter güvenli yerde belirir, bölüm baştan başlamaz, taş kaybolmaz.
- Yıldız: bitir 1 + bütün kırmızı/mavi taşlar 1 + yıldız taşı 1; kayıt `atesbuz_ilerleme` (`{y:[20], ses}`, `js/auth.js` GAME_SAVE_KEYS). Bölüm bitince sıradaki
  kendiliğinden başlar, düğmeli ekran yalnız 20. bölümden sonra. Esc tam ekrandan çıkarır, duraklatma **P**.
- **Çevrim içi model:** her oyuncu KENDİ karakterinin sahibidir (gecikme hissedilmez), dünyayı (makine, küp, düğme, taş, bölüm) kurucu yürütür.
  `lobbies/<KOD>/ab/hostState = {b: bölüm (0 menü, −1 bitti), r: tur, t, fire, water, w: dünya}`, `ab/guestInput = {r, el, t, x, y, vx, vy, f, k?: "no,x,y"}`;
  misafir ittiği küpün yerini `k` ile bildirir (yoksa iki ekranda küp ayrışır). Karşı taraf ~6 kare gecikmeli ara değerle çizilir (`Akis`). Kural değişikliği gerekmez.
- Test kancası `window.__ab` (`basla(n)`, `oynat(kareler)`, `ilerlet(n, ciz)`, `d`, `mod`, `no`). **Test:** `npm run test:ates-buz` (motor + akış/iki oyuncu + takas).

#### Onaylı karakter takası (`js/takas.js` + `js/network.js`, 4 Ara 2026)

- Başlangıç: kurucu = Ateş, misafir = Buz. Bir taraf "Karakter değiştir" der → karşı tarafa soru gider → **Evet** derse
  karakterler yer değiştirir; Hayır / 20 sn yanıtsızlık → değişmez (ret sonrası 5 sn yeniden istenemez). Tek taraflı takas YOK.
- Tek doğruluk kaynağı RTDB: `lobbies/<KOD>/ab/guestEl` (`'water'` varsayılan | `'fire'` = misafirin yönettiği karakter; kurucu diğerini
  yönetir) ve `ab/swapReq { by: 'host'|'guest', st: 'ask'|'no', t }`. Onay `update({ guestEl, swapReq: null })` TEK yazımdır.
- Takas anında iki tarafta tüm basılı tuşlar sıfırlanır (yoksa eski karakter kendi kendine yürür). Arayüz DOM'dur, oyunu durdurmaz.

### Klavye Kâşifi (kesintisiz akış — `js/games/klavye-kasifi.js` + `-motor.js` + `-icerik.js`, 13 Eki 2026)

- Sıra sahip kararı: Harfler → Heceler → Kelimeler → Cümleler (noktalamasız) → Rakamlar → Noktalama. **Kısım = motor seviyesi**
  (`data/games.json levels` = kısım sayısı, 6); kısım içindeki bölümler (40) şeritle kendiliğinden geçer — "Sonraki Seviye" düğmesi
  yok; kısım sonu `onLevelUp`, yalnız son kısım `onComplete` (katman). Açılışta (hub kartı, derin bağlantı, "Tekrar Oyna")
  **başlangıç seçici**: kısım kartı ya da bölüm numarası → modül `pendingStart` bırakıp `GameEngine.startGame(oyun, kısım)` çağırır
  (araç çubuğu + yıldız kaydı doğru seviyeye), yeni init seçilen bölümden başlar; oyun tuş dinleyicisi seçimden SONRA kurulur.
  Kaldığı yerden devam yok (misafir kaydı yok, laboratuvarda bilgisayar ortak).
- **Yıldız bölümün SON HARFİNDE yazılır** (25 Ara 2026; hemen çıkan çocuk yitirmez): ilk basışta doğru tuş oranı ≥ %90 → 3, ≥ %75 → 2, yoksa 1. Bölüm başına en iyisi `settings.kkBolumYildiz`'de (`k5b1`);
  kısım yıldızı = toplam / kısımdaki bölüm sayısı, en az 1. Pay girişler ve günler arasında birikir, ekranda kaldığı yer gösterilmez. Kısmın bölüm sırası değişirse ayarın adı da değişir (yoksa yıldız başka bölüme sayılır).
- İçerik yalnız ekran klavyesindeki karakterler (TR Q + rakam satırı + `, .` + Shift karakterleri); bölüm ≤ 12 tur. Fiziksel tuş:
  `e.key` ve `e.code`'un TR Q kapağı aday, beklenenle uyuşan seçilir (İngilizce dizilimli PC'de TR kapak çalışır).
- **Dizilim verisi `js/games/klavye-dizilim.js`'ten türer** (On Parmak'la ortak, `files.js` ilk sırası): `ROWS` ve `CODE_MAP` artık modülde
  elle yazılmaz, `KlavyeDizilim.kasifi.satirlar()` / `.kodHaritasi()` verir (eski sabitlerin birebir türevi; `tests/klavye-kasifi.spec.js`
  derin-eşitlik testi korur). `SHIFT_OF` / `TYPEABLE` / `resolveKey` kalıbı ve davranış DEĞİŞMEDİ — fiziksel tuş kuralını (e.key + kod adayı)
  On Parmak'a taşıma, o `karakterOf` ile konumdan çalışır.
- **Süre bütçesi** ("35 dk'lık derste usta olmayan bitiremez"): içerik değişince `npm run test:klavye`; hatasız alt sınırla 30 kelime/dk
  bitirmemeli, 48 kelime/dk bitirmeli. İçerik kısaltılırsa test kırılır.
- **Tıkır'ın gezi defteri (25 Ara 2026):** `-icerik.js` 6 kısım 40 bölüm + FOTO tablosu (fotoğrafın sözü metinde geçmeli) · `-motor.js` DOM'suz kural
  (hedef, vuruş, yanlış sözü, zor tuş, dar tuş alanı, yıldız) · `klavye-kasifi.js` ekran. Resimler `assets/images/oyun/klavye-kasifi/`, tablo `js/gorsel/klavye-kasifi.js`.
- Yerleşim `yerlestir()` ile hesaplanır (`data-bicim` genis / yan / dik); tuş, kart ve defter boyu CSS'e elle yazılmaz. Dar yükseklikte önce manzara, sonra defter küçülür.
- Tuş `pointerdown`da yazar, her parmak ayrı izlenir; tur arasında basılan tuş `pending` kuyruğuna girer; doğru tuşun 400 ms içindeki tekrarı yanlış sayılmaz (`ciftBasis`). Fotoğraf eklerken: sözü metinde, resmi pakette → `npm run test:klavye`.

### On Parmak (on parmak klavye, Türkçe Q — `js/games/on-parmak*.js` + `klavye-dizilim.js`, **açık**, 15 Eki 2026; sakin görünüm ve gerçek klavye düzeni 31 Ara 2026)

- **Göz yormama kuralı (sahip, 31 Ara 2026: "çok göz yorucu olmuş"):** tiyatro perdesi, saçak ve tahta zemin kalktı; zemin düz, renkler hazır palet (Tailwind v3 stone + açık tonlar). Bir anda yalnız SIRADAKİ tuş
  dolu renklidir; öteki öğrenilmiş tuşlarda parmağın rengi alttaki ince çizgidir (`.op-p--<parmak>`: `--p`). Sürekli hareket, parıltı, büyüme yok. Tuş yazıları ellerin ÜSTÜNDE çizilir (`.op-tus__kapak > span` z 5, `.op-eller` z 4):
  bunun için `.op-tus` ve `.op-tus__kapak`'a `z-index`, `transform`, `opacity`, `filter` verilmez (test denetler). Yazı satırı klavyenin hemen üstünde durur.
- **Kuklalar:** altı keçe kukla (serçe · kurbağa · zürafa · mavi tavşan · mor tavşan · fil) yalnız seçicide, sonuç şeridinde ve gösterilerde durur.
- **Eller:** ekran klavyesinin üstünde yarı saydam iki gerçekçi çocuk eli (sahibinin seçimi, 29 Ara 2026: kukla elleri istemedi, harf okunsun diye saydam). Tuş başına bir kare `assets/images/oyun/on-parmak-el/<sol|sag>_<code|ev>.webp`, tablo `js/gorsel/on-parmak-el.js`; kaynak `tools/blender/oyunlar/on-parmak-el/` (MPFB/MakeHuman, CC0). Saydamlık `--op-el-saydam`.
  Çizimler Blender (`tools/blender/oyunlar/on-parmak*.py`, paket `paketle.py on-parmak`), tablo `js/gorsel/on-parmak.js`, `OnParmakOyunOrtak.resim(ad, ebeveyn, {…})` ile konur.
- **7 kısım × 102 bölüm:** Orta sıra 18 (hedefHiz 8) · Üst sıra 19 (10) · Alt sıra 17 (12) · Büyük harf 12 (12) · Rakamlar 12 (10) · Noktalama 10 (10) · Akıcı yazma 14 (kısım 15; satır
  bölümleri kendi `hedefHiz`'iyle 16 → 25). 18 oyun bölümü: `balon` = Ponpon Yolu ×5, `canavar` = Dev Yumak ×5, `baloncuk` = Fener Gecesi ×4, `elma` = Peynir Nöbeti ×4 (ilk kez Kısım 2'de; dosya ve
  oyun anahtarları eski adla kaldı: kayıt ve testler onlara bağlı). Büyük harf Kısım 4'ün iki Shift kutusuyla (`yeniShift: 'sol'` → sağ el harfleri, sonra `'sag'`); tanıtımda ÖNCE tek Shift ekranı
  (örnek büyük harf `vurgula` edilir → Shift tuşu + karşı serçe yanar), sonra yeni büyük harfler. Q/W/X yalnız kendi tanıtım/tekrar bölümünde. K7'de "Sol el kelimeleri" / "Sağ el kelimeleri" tek el
  bölümleri (boşluk istisna) ve kısa bilgi paragrafları (kendi yazımımız, olgu denetimli). Spec `docs/on-parmak-tasarim-2026-10-15.md` (yalnız Türkçe Q; F klavye kapsam dışı). TypingClub metni/görseli/sesi/adı kullanılmaz.
- **Öğretim kuralı:** her karakter BİR kez sayılır (ilk basışı doğru mu; aynı harfte ikinci yanlış ayrıca eksiltmez). Yanlışta imleç BEKLER; doğru tuşun çerçevesi kalınlaşır (`is-yardim`), el o tuşu gösterir, `.op-yonerge` parmağı söyler
  ("F harfi burada: sol işaret parmağın."). Satırda çocuk yanlışı görmeden sürdürürse (sıradaki karakter gelirse) harf atlanır: fazla/eksik tek basış satırın kalanını kaydırmaz. %80 altı → aynı bölüm; ikinci tekrardan
  sonra metin kısalır (`KISALT`, en çok 2 yıldız), mini oyun yavaşlar (`hizKat`). Tanıtımda I ve İ kardeş tuş olarak yan yana gösterilir ("Noktasız I" / "Noktalı İ"). Ses: yanlışta yumuşak `pop`.
- **Klavye = gerçek 105 tuşlu Türkçe Q** (sahip, 31 Ara 2026): 15 birim × 5 sıra; Backspace 2, Tab 1,5, iki sıralı Enter, Caps Lock 1,75, sol Shift 1,25 + `<` tuşu, sağ Shift 2,75, alt sıra Ctrl/Win/Alt/Boşluk 6,25/Alt Gr/Win/Menü/Ctrl
  (`on-parmak-ekran.js` `ISLEV`; bunlar basılmaz ve `data-code` taşımaz). Karakterler ve ölçüler xkb-data ile doğrulandı (`symbols/tr` "basic", `geometry/pc` "pc105"). Harf tuşunda gerçekteki gibi yalnız BÜYÜK harf; Alt Gr karakteri sağ altta küçük (`ALTGR`).
  Öğrenilmemiş tuş soluk (`is-solgun`). Sayı sırası her kısımda görünür; yalnız telefonda gereken kısımlarda.
- **Aygıt:** ölçü sınıfın Windows bilgisayarı + gerçek klavye. Fiziksel klavyesi olmayan aygıtta (`(hover: none) and (pointer: coarse)`, henüz gerçek tuş basılmadı) ve 600 px'ten dar kapta `.op-oyun--dar`: tuşlar ekranı
  doldurur, eller yoktur. Tablet ve akıllı tahtada (`.op-oyun--tam`) düzen yine gerçek klavyedir; telefonda (`.op-ekran--sikisik`) 12 sütun, tuş tek karakterlidir (Shift açıkken büyüğü). İlk gerçek tuşta masaüstü düzenine döner. Dokunmatikte El/Klavye düğmesi yok (ekran klavyesi tek girdidir).
- **Dosya sırası** (`data/games.json files.js` = yükleme sırası): `klavye-dizilim.js` → `js/oyun-gorsel.js` → `js/gorsel/on-parmak.js` → `js/gorsel/on-parmak-el.js` → `on-parmak-olcum.js` → `on-parmak-icerik.js` →
  `on-parmak-ekran.js` → `on-parmak-oyun-ortak.js` → oyunlar (`on-parmak-balon.js`, `on-parmak-canavar.js`, `on-parmak-baloncuk.js`, `on-parmak-elma.js`) → `on-parmak.js`; css `css/on-parmak.css` (kabuk, klavye, seçici, `.op-mini*`) + `css/on-parmak-oyun1.css` (Ponpon Yolu, Dev Yumak) + `css/on-parmak-oyun2.css` (Fener Gecesi, Peynir Nöbeti). Yardımcılar `window.X` yayımlar, modül `window.X` ile okur
  (modül yalnız `{ id, levels, init, destroy }`; `levels = window.ON_PARMAK_ICERIK`, uzunluk = JSON `levels`).
- **`KlavyeDizilim`** (`klavye-dizilim.js`, saf, `window.KlavyeDizilim`): `SATIRLAR` (4 satır; tuş `{ code, alt, ust, parmak }`, okul klavyesinin `< >` =
  `IntlBackslash` **pasif**), `PARMAKLAR`, `BOSLUK`, `SHIFT`; `tusOf(ch) → {code, shift}|null`, `parmaklarOf(ch)` (Shift'liyse ÖNCE karşı serçe),
  `shiftTusuOf(ch)`, `elOf(ch)`, `yazilabilir(ch)` (dizilimde var ve pasif değil — içerik yalnız bunları kullanır), `kasifi` görünümü (Kâşifi bölümü).
  Türkçe büyük/küçük HER ZAMAN `toLocaleUpperCase/LowerCase('tr-TR')` (`'i'.toUpperCase()` yanlış). **`karakterOf(e)` = fiziksel tuş KONUMU:** `e.code`
  dizilimde (ya da Space) varsa karakter YALNIZ koddan türer, `e.key`'e bakılmaz (İngilizce dizilimde KeyI → `ı`, Quote → `i`, Comma → `ö`; yanlış
  fiziksel tuş doğru sayılmaz; Windows TR Q ölü tuş `^` koddan doğru çıkar). Harfte büyük/küçük = `shiftKey XOR CapsLock`; rakam/noktalamada `shiftKey ? ust : alt`.
  `e.code` boşsa (sanal klavye) tek karakterlik `e.key` dizilimdeyse o. `e.code` dolu ama haritada yoksa (Numpad, F tuşları, Shift, Enter) ya da pasif `< >` → `null`:
  basış yok sayılır ve SAYILMAZ. Ctrl/Meta/Alt süzmesi çağıranın işidir.
- **Modül kuralları (`on-parmak.js`):** Kısım = motor seviyesi; kısım sonu `cbs.onLevelUp`, yalnız son kısım `cbs.onComplete` (modül çağırır, motor son kısımda
  `onLevelUp`'ta hiçbir şey yapmaz). Açılışta başlangıç seçici: 7 afiş (`.op-picker__kart[data-kisim]`, `aria-pressed`) + seçili kısmın biletleri (102'si de DOM'da, yalnız seçili kısmınki görünür) + "Başla" (ilk odak) (`pendingStart = { bolum }` + `GameEngine.startGame`, tuş dinleyicisi seçimden SONRA; Kâşifi kalıbı),
  kaldığı yerden devam yok, yeni `localStorage` anahtarı yok. `onCorrect/onWrong` tuş başına ÇAĞRILMAZ (ses tekrarı + sayaç şişer); yıldızı modül hesaplar.
  **Enter Boşluk değildir:** yazmada Enter/Backspace yok sayılır ve sayılmaz; Enter yalnız seçicide (düğme) ve sonuç şeridini geçmekte işler — şerit açıldıktan
  sonraki `ENTER_KILIT_MS = 400` içinde yok sayılır. **Caps Lock açıkken** (`getModifierState('CapsLock')`) belirgin uyarı, basışlar yok sayılır ve sayılmaz; Caps Lock
  tuşunun kendi basışı uyarıyı günceller; hoşgörü yok (Shift kuralı öğretilir). Uyarı sahnenin üstüne BİNER; klavye altta sabit, sahne kalan yeri alır → bölüm türü/uyarı
  klavyeyi dikeyde oynatmaz. Açık sonuç/kısım şeridinde Caps duyurusu şerit duyurusunun ardına eklenir (ezmez). **Odak kaçışı:** fareyle odak almış düğmede
  (araç çubuğu ya da El/Klavye; `pointerdown`→`focusin` ile izlenir — Chrome tuşta `:focus-visible`'ı keydown'dan önce açar) yazılabilir tuş (`karakterOf` ≠ null,
  Boşluk dahil) gelirse odak bırakılır ve basış işlenir; klavyeyle odaklanmış düğmede Enter/Boşluk/Tab tarayıcının. Zamanlayıcılar `later()` ile izlenir, `destroy()` dinleyiciyi + ekranı kaldırır.
- **Ölçüm (`on-parmak-olcum.js`, saf):** `dogruluk(dogruIlk, toplam)` = ilk basışta doğru / toplam basış (%); **toplam 0 → 0**. `hiz(karakter, ms)` = (karakter/5)/dakika;
  **ms < 1000 → 0** (sahte saatte sonsuz hız yok). `bolumYildizi({dogruluk, hiz, hedefHiz, canliBitti = true})`: doğruluk < 80 → **0 = bölüm baştan (tekrar)**;
  `canliBitti:false` → en çok 1; ≥ 95 ve hız ≥ hedefHiz (hedefHiz yoksa yalnız ≥ 95) → 3; ≥ 90 → 2; değilse 1. `kisimYildizi(dizi, bolumSayisi)` = oynanmayan bölüm 0 sayılan ortalama, en az 1, boş → 0; her bölüm geçilince yazılır, dizi saklanan en iyi bölüm yıldızlarıdır (`settings.opBolumYildiz`, girişler arasında birikir).
  Kutu bölümünde hız şartı yok (`hedefHiz` verilmez). **Oyunlarda öncelik (sapma 9):** önce %80 kuralı (hiç basmadan canları/elmaları bitirmek de tekrar), sonra can kuralı (`canliBitti:false` → en çok 1, akış sürer). Ham değerle karar, ekranda `Math.floor` — doğruluk VE hız, canlı ve sonuçta (%79,6 asla "%80" görünmez). Tekrar şeridinde (yıldız 0) hız gösterilmez (yalnız doğruluk + hedef).
- **İçerik (`on-parmak-icerik.js`, `window.ON_PARMAK_ICERIK`):** kısım `{ ad, ornek, hedefHiz, el, bolumler: [ { tur: 'kutu'|'satir'|'oyun', ad, yeni?: [...], yeniShift?: 'sol'|'sag', oyun?, hedefHiz?, metin } ] }`;
  bölümün `hedefHiz`'i kısmınkini geçersiz kılar (yalnız Kısım 7; 3. yıldız ve uzunluk tavanı buna göre). Sıkı kurallar (Adım 3): 7 kısım (ad/hedefHiz/el sabit), 90–110 bölüm,
  dört oyun ≥ 2'şer, K7 satırları ≥ 150 karakter ve hedefHiz azalmaz (son 25), Q/W/X yalnız adı o harfi anan bölümde, ilk Shift bölümünden önce büyük harf yok,
  tek el bölümlerinde harfler yalnız o elde.
  Kurallar (spec §5, `tests/on-parmak.spec.js` denetler): bölüm yalnız o ana kadar **öğrenilmiş** tuşları kullanır (kutu `yeni`'leri sırayla BİRİKİR; boşluk kendi kutu bölümüyle gelir; `yeniShift`
  verilen bölümden sonra, küçüğü öğrenilmiş ve karşı elde olan harflerin büyükleri öğrenilmiş sayılır); her karakter `yazilabilir`; kutu 21–35 karakter, satır ≥ 50 ve **≤ hedefHiz × 10**
  (hedef hızda ≤ 2 dk; kutuda hedef 8); `yeni` tuşları kendi metninde geçer; baştaki/sondaki/çift boşluk yok; boşluk öğrenildikten sonra her satırda birden çok sözcük;
  **yasak sözcük listesi** testi (metindeki her sözcük). Genel bölüm numarası dizi sırasından türer, elle yazılmaz.
- **Ekran (`on-parmak-ekran.js`, `window.OnParmakEkran`):** tuşlar HTML (`span.op-tus[data-code]`, konum tuş birimiyle `--x --y --w`), eller iki `<img class="op-el" data-kare>`. `olustur(kap, { el, klavye, dokunmatik, basinca, shiftte })` →
  `{ vurgula(ch, ogret), bas(ch, dogruMu), yardim(acik), ayarla({ sayi, ogrenilen, dokunmatik }), goster({el, klavye}), shiftBirak(kesin), yokEt() }`. `vurgula` tuşu + eli + gerekiyorsa karşı Shift'i (öteki el) `is-hedef` yapar
  (null/'' temizler); `ogret: true` → tuş `is-ogret`. Dinleyiciler `.op-klavye`'de; el katmanı `pointer-events: none`; **fareyle basılmaz** (`pointerType: 'mouse'` yok sayılır, sahibinin kararı 29 Ara 2026), parmak ve kalemle basılır; pasif `< >` ve süs tuşları tepkisiz; her parmak sayılır.
  Shift: dokun-bırak tek tuş için, basılı tut sürekli (`is-tutulu`); gerçek klavyenin ilk tuşunda söner (`shiftBirak(true)`).
- **Test:** `npm run test:on-parmak` (CI `ci.yml` adımı, hash'li çıktıda `SITE_ROOT=.build-check PORT=8766 npm run test:on-parmak`): tarayıcısız (`vm`) dizilim + `karakterOf` + ölçüm + içerik kuralları,
  tarayıcıda ekran ve oyun akışı. Dosyalar: `tests/on-parmak.spec.js` (çekirdek), `-oyun-1` (Ponpon Yolu, Dev Yumak), `-oyun-2` (Fener Gecesi, Peynir Nöbeti), `-yerlesim`, ortak `tests/helpers/on-parmak.js`, tarayıcısız `tests/on-parmak-motor.mjs`. Oyun açık → katalog yaması YOK; duman testi `/?oyun=on-parmak`'ı `data/games.json`'dan kapsar. **Her kısım tek akış** (kısım başına bir test, paralel; Shift tanıtımı dahil),
  **kısım geçişi gerçek veriyle** (K1 son bölüm → K2, seçicide K7 kartı → seviye 7), **satır taşması** (K4/K6/K7'nin en uzun satırı, masaüstü + 375 px: satır kabından taşmaz, sözcük bölünmez).
  **Fikstürler** (`opTestElma`, `opTestBilinmez`): içerik yanıtı Kısım 1'e kısaltılır (`ON_PARMAK_ICERIK.length = 1`) + test kısmı eklenir, katalogda `"levels":7` → `2` (desen `/\/js\/catalog\.js(\?|$)/`, hash'li çıktıda `?h=`);
  böylece fikstür bölümü genel no 19'da kalır → Elma tohumu sabit (`OP_ELMA_METIN` kelime sırası ve doğuş planı testleri buna göre). Dört oyunu birlikte sınayan yerleşim testleri de Elma fikstüründe. Üretim kodu değişmez.
- **Satır motoru:** satır genişliği ÖLÇÜLÜR — metindeki her farklı karakter gerçek yazı tipinde bir kez ölçülür, satır = ölçülü genişlik toplamı ≤ kap − 24 px (boşluk satır sonunda kalır,
  sözcük bölünmez; tek sözcük satırdan uzunsa harften bölünür). Pencere değişince yeniden dizilir (yazılan harfler korunur); sahneye sığan satır sayısı ölçülür (1-3). Ortalama harf tahmini kullanılmaz (büyük harf/rakam/noktalama satırı taşırırdı).
- **Oyun bölümü (`tur: 'oyun'`, Adım 2):** `window.OnParmakOyunlari[ad] = { baslat(alan, { metin, el, tohum }, { tus(dogruMu), bitti({ canliBitti }), hedef(ch|null), duyuru(metin) }), durdur() }`
  (ad `Object.prototype.hasOwnProperty` ile aranır: `constructor` gibi miras ad oyun sayılmaz); `duyuru` = can/peynir kaybı (oyun sürüyorsa) ve "Oyun durdu" → modülün kalıcı `aria-live` bölgesi (yalnız mod `oyun` iken; sonuç duyurusunu ezmez);
  `baslat` → tutamaç `{ bas(ch), devamTusu(), duraklat(acik) }` (Caps Lock açıkken modül oyunu durdurur — ponpon alçalmaz, can gitmez; kapanınca hemen sürer; açıkken devam tuşu sürdürmez; `dongu.duraklat/surdur(neden)`). Oyun keydown dinleyicisi KURMAZ: modül her tuşta önce `devamTusu()` (true = yutuldu, sayılmaz — sekme dönüşü
  "Devam etmek için bir tuşa bas"), sonra `karakterOf` karakterini `bas(ch)`'a verir. `tus()` sayılan her basışta bir kez (eşzamanlı), `hedef()` klavye vurgusu +
  `data-beklenen`, son doğru harfte `bitti` eşzamanlı (sahte saatte akış döngüsüz ilerler). `tohum` = genel bölüm numarası (`OnParmakOyunOrtak.rng` = mulberry32, belirleyici: aynı bölüm = aynı sahne; tekrar da aynı).
  Yıldız: `bolumYildizi({ …, hedefHiz: yok, canliBitti })` — önce %80 (hiç basmadan canları bitirmek de tekrar), sonra can (en çok 1, akış sürer; şerit "Bölüm N bitti").
  Modül oyunu bölüm değişiminde, kısım sonunda ve `destroy()`'da `durdur()` eder; bilinmeyen oyun adı → `console.error` + bölüm atlanır. Oyunda ekran klavyesi
  küçük (`.op-oyun[data-tur="oyun"]`: sahne klavyeden yüksek kalır). Zaman yalnız döngünün `dt`'si (oyunda `setTimeout` yok). **Ortak kabuk (yeni oyun bunu kullanır, kopya yazmaz):** `OnParmakOyunOrtak` çekirdek `dongu`, `azaltilmisHareket()` (prefers-reduced-motion TEK kaynak; dört oyun + `uyarlanirHiz` okur), `uyarlanirHiz`, `hedefSec`, `rng`; çok hedef yardımcıları `secilebilir(hedefler)` (yalnız `gorunur !== false`), `enAcil(hedefler)` (tehlikesi en yüksek), `beklenenHarf(hedefler, kilit)` (kilit varsa sıradaki harf, yoksa en acilin ilk harfi — klavye vurgusu; o harf basılınca `hedefSec` aynı hedefi seçer; ikisi de harfi `[...kelime][i]` ile okur, içerik NFC — test denetler), `hedefBildirici(kok, cb)` (yalnız değişince `data-hedef` + `cb`; dört oyun kullanır); sahne yardımcıları `svgEl/htmlEl/easeOut`, `tepeYolu(rnd, { x0, son, adim, taban, genlik, alt })`, `canlarHud(n, { ad = 'Can', yol, sinif })` → `{ el, guncelle(can) }` (`.op-mini__canlar/__can`, aria-label "<ad>: c / n"), `devamKatmani()` (`.op-mini__devam`, canlı bölge değil), `tikCiz(parent, attrs)` (`.op-mini__tik`: renk dışı isabet onayı) ve `oyunKabugu({ kok, svg, H, devam, adim, olcu, duyur })`: ölçü (viewBox, `kabuk.W`, `olcu(W)` — yalnız W değişince; RO'nun ilk bildirimi ilk çizimi ikilemez) + ResizeObserver + `dongu` + `kok.dataset.durum`/devam katmanı (+ `duyur('Oyun durdu. …')`) + tutamaç (`kabuk.baslat(basFn)` → `{ bas, devamTusu, duraklat }`) + `kabuk.bitir(neden)` (`data-bitti`; sonrasında devam kartı HİÇ görünmez, sekme dönüşünde döngü tuşsuz sürer, `devamTusu` false) + `kabuk.durdur()` (sonra her geri çağrı etkisiz). Oyun dosyası kalıbı: `s = {…}; s.kabuk = O.oyunKabugu({ …, olcu: (W) => { s.W = W; }, duyur: cbs.duyuru });` ilk çizim; `return s.kabuk.baslat(bas)`; bitişte `s.kabuk.bitir(neden)` + `cbs.bitti`; `durdur() { const e = s; s = null; e.kabuk.durdur(); }` (dört oyunda aynı; modül tek örnek durumunu kendisi tuttuğu için kabuğa taşınmadı). **Ortak sahne CSS:** kök `.op-mini` + `.op-<oyun>`, `.op-mini__svg`, `.op-mini__hud`, `.op-mini__sayac` (dört kopya blok yok). **Yerleşim (kabul geçidi, test kilitli):** oyunda yönerge TEK satır sabit yükseklik → dört oyunda sahne üstü aynı (±2 px, masaüstü + 375); telefonda bölüm adı hap + düğmelerin altında kendi satırında, kesilmez; Caps bandı oyunda sahnenin ALT kenarında (canlar/sayaç/yönerge görünür); "Oyun durdu" sahnenin alt kenarında geniş şerit (hedefi örtmez, telefonda ≤ 2 satır; Caps bandı açıkken gizli); sonuç şeridi parçaları bölünmez (`.op-serit__parca`) ve dengeli satır (yetim "sn" yok). **İsabet işareti (renk dışı, her oyunda):** Ponpon doğru yazılan ponponda onay (`is-tamam`), Yumak yazılan kutuda onay rozeti, Fener/Peynir kelime bitince onay; harf düzeyi klavye eylemi animasyonsuz. **Sayaç:** Ponpon/Fener/Peynir ilerleme = ele alınan / toplam (bitişte toplam/toplam); Yumak "Yün" etiketli kalan yün. **Dört gösteri** (iç adlar, `op-<iç ad>` sınıfları, `data-*` ve kayıtlar eski oyunla aynı; kuralın ayrıntısı her dosyanın başlığında):
  **Ponpon Yolu** (`on-parmak-balon.js`, harf): doğru harf → Tavşan oklu ponpona zıplar; tutunduğu ponpon alçalır, yastığa oturunca 1 can gider ve sıradaki ponpona geçer (o harf atlanır, basış sayılmaz). **Dev Yumak** (`on-parmak-canavar.js`, kelime, tek hedef): kelime harf kutularında, **Boşluk da yazılır** (ipi çeker; son kelimede son harf) → yumak geri yuvarlanır ve küçülür; `m` ∈ [0,1] (`data-m`), `m ≤ 0` → Kurbağa hoplar, 1 can; kelime ve ilerleme korunur. **Fener Gecesi** (`on-parmak-baloncuk.js`, kelime, çok hedef, **Boşluk YAZILMAZ**): 2-4 fener yükselir, ilk harf feneri seçer, kelime bitince Zürafa'nın değneğiyle yanar ve ışık dizisine katılır; yazılmadan giden fener 1 can. **Peynir Nöbeti** (`on-parmak-elma.js`, kelime, çok hedef, **Boşluk YAZILMAZ**): kurmalı fareler iki yandan Fil'in masasına yürür, kelime bitince evine döner; masaya varan bir dilim peynir götürür (5 dilim = can; bitince `data-bitti="elmalar"`). Hepsinde yanlış basış ilerletmez, kırmızı yok: doğru harf büyür. `hizKat` (0,45-1,2) hızı çocuğun kendi yazma hızına uydurur. Alçak sahnede (yatık telefon, < 132 px) Fener ve Peynir ayrı düzene geçer; sahnedeki kelime en az 14 css pikseli.
  **Çok hedefli oyun kuralları (Fener ve Peynir uyar, yeni çok hedefli oyun da uyar):** (1) yalnız sahnede GÖRÜNEN hedef seçilir/kilitlenir ve vurgulanır (`hedefSec`/`beklenenHarf`'e `O.secilebilir(hedefler)` verilir; hedef `gorunur` alanını oyun döngüsü günceller, `data-gorunur`); (2) doğuş konumu (taraf/şerit) kare zamanlamasına bağlı OLMAZ — kelime başına sabit sayıda `rnd()` ile önceden kurulan plandan gelir (doluluk yalnız doğuş ANINI geciktirir); ikisi de testle kilitli (görünmeyen ilk harf testi + Node plan eşitliği); (3) kilitliyken yanlış harf, başka hedefin ilk harfi de olsa, hatadır ve kilit sürer. İçerik kuralı: `oyun` ∈ balon|canavar|baloncuk|elma; harf oyununda boşluksuz ≥ 20 harf, kelime oyununda ≥ 8 kelime; ≤ hedefHiz × 10.
- Yeni kısım/bölüm eklerken: içerik kuralları testi koşar (`npm run test:on-parmak`); `levels` = `ON_PARMAK_ICERIK.length` (JSON'u + `npm run catalog` güncelle); bu bölümü o PR'ın eklediği sözleşmeyle güncelle.

### Oyun açıkken jeton bildirimi üstte (`#meta-toast`, 9 Ara 2026)

- **Hesap kaydı** (`js/auth.js` + `js/bilnet-meta.js`, testler `tests/auth-kayit.spec.js`, `tests/jeton-sekmeler.spec.js`, `tests/jeton-birlesim-motor.mjs`): jeton, seri ve rozet hiçbir yolda ezilmez, **birleştirilir** (iki sekme, iki cihaz, eski sürüm); buluta transaction ile yazılır. Sekme yalnız oturum açtığı hesabın kaydına yazar, sahip değişince öteki sekmeler bırakır. Ağ kesikken çıkılırsa yetişmeyen jeton `bo_jeton_kasasi`nda bekler. Buluta yalnız hesabın kaydı inmişse ve yereldeki kayıt o hesabınsa yazılır (`localStorage bo_kayit_sahip`). Bu iki koşulu kaldıran değişiklik, yeni cihazda giren çocuğun buluttaki jetonunu siler.
- **Ses düğmesi** çerçevedeki oyunu ses çıkışından kısar (`js/app.js`); oyun kendi ses ayarını hub'a bağlamaz. **İnemeyen resim** `js/oyun-gorsel.js`'te 4 saniyede bir yeniden istenir: çizim döngüsüne kendi `Image` isteğini yazma.
- `js/bilnet-meta.js` bildirimi ("Günlük giriş +5", "+N jeton kazandın", rozet) hub'da ekranın altında, **oyun görünümünde üstte** (oyun araç
  çubuğunun üstünde) belirir: altta oyunların kendi parçaları durur (Donanım Dağı / On Parmak kelime panosu ve ekran klavyesi). Günün ilk girişinde
  `?oyun=` bağlantısıyla açılan oyunda bildirim 3 sn kelimeyi ve klavyenin alt sırasını örtüyordu.
- Konum DURUMDAN türetilir, bildirimin tetiklendiği andan değil: `css/hub.css` `.meta-toast:has(~ #game-container:not(.hidden))` (solo ve online
  oyunların ikisi de `#game-container`'ı açar). `:has()` desteklemeyen tarayıcıda eskisi gibi altta kalır. `#meta-toast` HTML'de `#game-container`'dan
  ÖNCE gelmeli (kardeş seçici). `#app-toast` (hata / uyarı bildirimi, `css/main.css`) bu kuralın dışında, altta kalır.
- Test: `tests/hub-ia.spec.js` "11) Jeton bildirimi" (hub → oyun → hub; telefonda doğrudan bağlantı: panoyu ve klavyeyi örtmez). Bildirim 3,2 sn'lik
  zamanlayıcıyla gizlendiği için kutu tek eşzamanlı adımda ölçülür (`bildirimKutusu`).

### Donanım Dağı (yazarak tırmanma, donanım terimleri TR + EN — `js/games/donanim-dagi.js` + `donanim-dagi-icerik.js`, 8 Ara 2026)

- **Ne:** her basamakta bir bilgisayar parçası durur; alttaki pano parçanın ikonunu, yazılacak adı (Türkçe **ya da** İngilizce) ve öteki dildeki
  karşılığını gösterir. Kelime yazılınca tavşan bir üst basamağa zıplar, parçayı toplar. 10 bölüm (Etek → Patika → Orman → Dere → Yamaç → Kayalar →
  Bulutlar → Buzul → Doruk → Zirve; bölüm başına 5-12 kelime; `levels: 10`; 9 Ara 2026'da 3'ten 10'a çıktı).
  Tür ve işleyiş typing.com "Keyboard Jump" örneğinden; **adı, karakteri, görseli, sesi, bölümleri alınmadı** (kelime listesi, seviyeler, arayüz bize ait).
  Kaybetme, rakip, tuzak yok (içerik sınırı): yanlış tuş kelimeyi bozmaz, yalnız doğruluğu düşürür.
- **Dosya sırası** (`data/games.json files.js`): `klavye-dizilim.js` → `donanim-dagi-icerik.js` (`window.DonanimDagiIcerik`, saf veri) → `donanim-dagi.js`
  (`DonanimDagi`); css `css/donanim-dagi.css` (`.dd-*`; kök `.dd` kendi `position:absolute; inset:0` kutusu — `#game-area` klonlandığı için sınıfına güvenilmez).
- **İçerik:** `TERIMLER: { ikon, tr, en }` (36 terim; küçük harf, en az 2 harf, yalnız Türkçe Q'daki harfler + boşluk; iki dilde aynı yazılan terim
  alınmaz), `SEVIYELER: { ad, adet, enAz, enCok, ikili, harfSn }` (`ikili`: 0 = iki kelimelik terim gelmez, n = en az n tanesi gelir; bölüm adı
  tek kelime), `sec(seviyeNo, rastgele)` → `[{ ikon, kelime, dil, karsilik }]`: terim tekrar etmez, kısadan uzuna sıralanır ve **iki söz verir**: en az
  `ikili` iki kelimelik terim + her dilden en az `min(3, adet / 2)` kelime. Sözler şansa bırakılmaz: önce "hangi dil seçilirse seçilsin iki kelimelik"
  adaylardan `ikili` tanesi alınır, kalan basamaklar dolarken dil dengesini kuramayacak aday atlanır (2000 tohumda ihlal yok). Yeni terim = tabloya
  satır + `data/icons.json "dosyalar"`a `assets/images/oyun/donanim-dagi/<ikon>.svg` → `npm run icons` (test klasörü ve kaydı birebir karşılaştırır).
- **Bölüm temposu testere dişidir, düz rampa değil** (test bölüm tablosundan `yük = adet × ortalama uzunluk / harfSn` hesaplayıp denetler): 1-4 tek
  kelimeler kısadan uzuna; **5 (Yamaç) soluklanma + boşluk tuşunun tanıtımı** (az basamak, bol süre, söz 2); 6-8 yük artar, iki kelimelik söz 3 → 4;
  **9 (Doruk) zirveden önce soluklanma** (kısa kelimeler, hızlı tempo); 10 (Zirve) en uzun terimler, yarısı iki kelimelik. Kurallar: ilk bölüm en
  hafif, son en ağır; en çok 3 bölüm üst üste ağırlaşır; yeni iş (boşluk) hafif bölümde tanıtılır; her terimin iki yazılışı da en az bir bölüme girer.
  Bölüm eklerken / değiştirirken her bölümde `adet + 3` aday, `ikili + 2` "hep iki kelimelik" aday kalmalı.
- **Giriş:** `document keydown`; adaylar = `KlavyeDizilim.karakterOf(e)` (tuşun Türkçe Q KONUMU) **ve** `e.key` (işletim sistemi dizilimi) — biri beklenen
  harfse doğru (okuldaki TR Q ve evdeki İngilizce dizilim ikisi de çalışır; Caps Lock için `tr-TR` + düz küçültme). Karakter üretmeyen tuş, Ctrl/⌘/Alt'lı
  basış, `e.repeat`, geri silme **sayılmaz**; Boşluk ve geri silme `preventDefault` (sayfa kaymasın, odaktaki düğme tetiklenmesin). `dialog[open]` ya da yazı
  kutusu varken tuşlar oyuna gitmez. Dokunmatik: oyun içi Türkçe klavye (`.dd-klavye`, sıralar `KlavyeDizilim.SATIRLAR`'dan; `pointerdown`), `(pointer: coarse)`
  ise açık gelir, üst şeritteki düğme her cihazda açıp kapatır. **Giriş hiç kilitlenmez:** zıplamalar kuyruğa girer (geride kalan tavşan hazırlıksız, %68 sürede zıplar).
- **Hız ödülü / yıldız:** kelime başına para: altın 3 (≤ `1,5 + harf × harfSn` sn) · gümüş 2 (≤ 1,6 katı) · bronz 1. Süre İLK tuşla başlar, sonraki kelimede
  kelime görününce; sekme gizliyken durur (`visibilitychange`). Yıldız: 3 = doğruluk ≥ %90 **ve** puan ≥ %70 · 2 = doğruluk ≥ %75 · yoksa 1.
  Bitiş panosu (`.dd-ozet`: toplanan parçalar iki dilde, doğruluk, puan; ara seviyede 8 sn sonra kendiliğinden geçer) → "Devam" → `cbs.onComplete(yıldız)` (yıldız son harfte kaydedilir; oyun ilk yıldızsız bölümden sürer;
  düğme 500 ms sonra etkinleşip odaklanır — hızlı yazanın son tuşu kazara basmasın).
- **Sahne:** dünya koordinatı yukarı artar (`y` = basamağın üst yüzeyi; zemin görselinde yüzey çizgisi üstten %12 = `YUZEY`). `.dd-tavsan` sıfır boyutlu
  çapa = ayak noktası. Ölçek `--dd-o = clamp(min(W/440, H/520), 0,55, 1,6)`; kamera durulan basamağı panonun hemen üstünde tutar
  (`1 − exp(−dt·7)` yaklaşma). Zıplama zamanla parametreli: 90 ms hazırlık + 520 ms, `y(u) = y0 + Δy·u + 4·(0,6·Δy)·u·(1−u)` (tepe hedefin üstünde);
  rAF döngüsü yalnız hareket varken çalışır. `prefers-reduced-motion`: yay ve hazırlık yok, 200 ms düz geçiş, kamera anında.
  Zemin kuşakları (çimen → kum → taş → kar) bölümlere eşit paylaştırılır (`zeminOf`: her bölümün alt ve üst yarısı ayrı adım; bölüm sayısı değişince
  kendiliğinden uyar). Basamaklar sağa sola dizilir → **basamak sayısı tek olan bölümde zirve basamağı sağda kalır**, bayrak orada sol uca geçip
  aynalanır (`.dd-bayrak--sol`); sahne `overflow: clip` ile kırpılır (taşan parça sahneyi yana kaydıramasın).
  Durum DOM'dan okunur (test kancası yok): `.dd[data-seviye|data-yazilan|data-konum|data-bitti]`, `.dd-kelime[data-kelime|data-imlec]`,
  `.dd-para[data-deger]`, `.dd-tavsan[data-hal=dur|hazir|zipla|saskin]`.
- **Yazı tipi:** yazılan kelime ve ekran tuşları Nunito (`--font-body`), başlıklar Fredoka.
- **Görseller (hazır, elle çizim yok):** tavşan / zemin / para / arka plan = Kenney "Jumper Pack" (CC0) `assets/images/oyun/donanim-dagi/kenney/` (15 PNG,
  adlar ve içerik değiştirilmeden + `LICENSE-kenney.txt`); parça ikonları, bayrak, kupa = with icons Plush (MIT). Paketin düşman / diken görselleri alınmadı.
  Kayıt: `GORSEL-KAYNAKLARI.md`.
- **Test:** `npm run test:donanim-dagi` (30 test + `donanim-dagi-motor.mjs`): tarayıcısız içerik / ikon / lisans / bölüm tablosu ve tempo / `sec` sözleri (500 tohum × 10
  bölüm); her bölümde sahnede yana taşan parça yok (bayrak); açılış, yazınca zıplama, yanlış tuş, tam tur +
  yıldız eşikleri, hız ödülü ve sekme gizleme (`page.clock`), kuyruk, hareket açık / azaltılmış zıplama, başka dizilim + Caps Lock, masaüstünde ve telefonda
  ekran klavyesi, 320 px son seviye, yatay telefon, 1920 px, pencere boyutu, çıkışta dinleyici / zamanlayıcı temizliği. Yapılandırma hareket azaltmayı AÇIK
  koşar; hareketli yol `test.use({ reducedMotion: 'no-preference' })` bloğunda. Zamana bağlı her denetim sahte saatle yapılır (260 ms'lik duruş gerçek saatte kaçar).

### Patidoku (sincap mantık bulmacası — `games/patidoku/`, 28 Ara 2026)
- Kural: her satır, sütun ve renkte bir sincap; sincaplar köşeden de değmez. 600 bölüm (`bolumler.js`, satır başına bir tahta), hepsi tek çözümlü ve tahminsiz (`tests/patidoku-motor.mjs`; tahta değişince koştur).
  Dosyalar: `mantik.js` (kural, ipucu, zorluk; DOM'suz) → `bolumler.js` → `cizim.js` (Zıp, parçacıklar) → `game.js` (akış, girdi, kayıt) + `style.css`.
- İki düzen: telefon (tek sütun, oyunun ilk hâli) ve geniş ekran (`style.css` "Geniş ekran": tahta ortada, bilgiler solda, düğmeler sağda; 1080 px altında iki sütun). Koşul `game.js` `GENIS` ile `style.css`'te **aynı** yazılır.
- Fare: tık çarpı, sürükle çarpılar, çift tık / sağ tık sincap. Klavye: oklar, Boşluk, Enter; İ ipucu, F fare, B Zıp bul, G geri al. "Önce sor" ayarı hepsinde geçerli (`sincap`).
- Zıp'ın yüzleri ve sevinen hâli `assets/images/oyun/patidoku/` (`tools/blender/oyunlar/patidoku.py` → `patidoku-paketle.py`; sıra ve oranlar `cizim.js` `YUZ` / `kare` ile aynı). Karelerdeki yüzün krem kenarı silinmez: Zıp turuncu ve kırmızı karede kayboluyordu. Haklar palamut (`zipla-topla/palamut.webp`).
- Kayıt: `patidoku_ilerleme` (hesapla gezer) + `patidoku_yarim` (yarım tahtalar; her hamlede değiştiği için buluta GİTMEZ, girişte / çıkışta `js/auth.js clearGameSaves` siler).
- Bölüm bitince kutlama ekranı 6 saniye sayar, sıradaki kendiliğinden açılır; dokunmak / tuş sayımı durdurur. Başka bir oyunun adı, görseli, bölümü (sayfa başlığı, meta, SEO dahil) KULLANILMAZ.

### Labirent Dünyası (3B labirent — `js/games/labirent-dunyasi.js` + `-kurallar.js` + `-haritalar.js` + `css/labirent-dunyasi.css`, 9 Ara 2026)

- **Ne:** yukarıdan eğik bakılan 3B labirentte karakteri yürütüp bayrağa ulaşmak; 10 labirent = 10 dünya (Çim, Çiçek Bahçesi, Mısır Tarlası,
  Kumsal Adası, Kar, Orman, Buz Gölü, Ay Üssü, Meyve Bahçesi, Kale). Her labirentte 3 yıldız; yıldız puanı = toplanan yıldız (en az 1).
  Kaybetme, süre, düşman yok (içerik sınırı). Karakter 8 hazır hayvan (Kenney Cube Pets), seçim `Progress` ayarı `labirentKarakter`.
  **Karakter seti kullanıcı seçimi (9 Ara 2026):** Cube Pets, gerçek oyunda Kenney Mini Characters (insan) ve Platformer Kit astronotlarıyla
  yan yana karşılaştırıldı; yukarıdan bakan kamerada en okunaklı olan hayvanlar kaldı. Set değiştirmeden önce yine oyunda karşılaştırılıp sorulur.
  **Harita karmaşıklığı (2. tasarım, kullanıcı isteği "biraz daha karmaşık"):** taban "büyüyen ağaç" labirenti (rastgele hücreden
  dallanır → daha çok kavşak); boyutlar 13×13 (Çim) … 25×25 (Kale). Ölçü = çözücünün kurallarıyla bayrağa giden en kısa yoldaki kavşak
  (3+ açık komşu: oyuncu yön seçer): eski haritaların çoğunda 3-4 (en çok 12), yenilerde 7-28 (çoğunda 12-18); en kısa yol 28-116 hamle. Test bunu taban olarak tutar
  (her labirentte ≥ 7 kavşak, ≥ 5 çıkmaz, bayrak çıkmaz sokakta: bayrağın ardındaki yıldıza bayraktan geçilerek gidilemez).
- **Dosya sırası** (`data/games.json files.js`): `js/lib/three.r128.min.js` → `js/lib/GLTFLoader.r128.js` → `labirent-dunyasi-kurallar.js`
  (`window.LabirentDunyasiKurallar`, SAF: DOM / zaman / rastgele yok) → `labirent-dunyasi-haritalar.js` (`window.LabirentDunyasiHaritalar`, saf veri)
  → `labirent-dunyasi.js` (`LabirentDunyasi`); css `.ld-*`, kök `.ld` kendi `position:absolute; inset:0` kutusu. Node'da iki saf dosya `require`
  edilince `globalThis`'e yazar (`module.exports` yok: eslint `no-undef`).
- **Harita karakterleri** (kurallar dosyasının başında): `#` duvar `.` yol `S` başlangıç `F` bayrak `*` yıldız `~` su `=` köprü `_` buz `o` kaya
  `a` anahtar `A` kapı `m` meyve `1 2` ışık halkası çifti. **Kurallar kare düzeyinde tek yerde** (`hamle`): buzda engele dek kayılır (kayarken kapı
  açılmaz), halkaya giren eşinden çıkar (eşin karesinden çıkana dek yeniden ışınlanmaz), kapı anahtarla açılır ve açık kalır, meyveler bitmeden bayrak
  açılmaz (uyarı), **meyveler tamken bayrağa basılınca oyun biter ve hamle orada durur** → bayrağın ardındaki yıldız alınamaz sayılır. Oyun sürekli
  hareketle oynanır (3,1 kare/sn, eksen eksen AABB çarpışma, yarı genişlik 0,26, köşe yardımı; adım ≤ 20 ms'ye bölünür) ama buz / halka / kapı aynı
  kurallarla işler. `coz` (tüm durumlar: çözülür mü, kilitlenme, en kısa yol, yıldızlar) ve `yolBul` (İpucu okları) aynı `hamle`yi kullanır.
- **Harita kuralları (test denetler):** kapalı çerçeve, tek S / F, 3 yıldız, halkalar çift, anahtar ile kapı birlikte; çözülür, **hiçbir durumda
  kilitlenme yok**, üç yıldız alınır (bayrak bitiştir), ilk labirent yalnız yürüyüş; tempo testere dişi (`tur`: ogret / dinlen / sina / zirve,
  `yogunluk`): en çok iki ağır bölüm üst üste, ortada soluklanma (Orman, 6.), sonra Kale'ye dek basamak basamak, mekanikle ilk tanışma ağır olmayan bölümde.
  `yogunluk` elle verilmez: haritayı görmeyen robotun ortanca süresinin logaritması (test ölçer; her bölüm öncekinin en çok 2,2 katı). Harita değişince
  `npm run test:labirent-dunyasi`. **Sıra değişirse** `labirent-dunyasi-haritalar.js` `SIRA_DEGISIM` + `labirent-dunyasi.js` `SIRA_SURUM`: yıldızlar seviye
  numarasıyla saklanır, eski kayıt profil başına bir kez taşınır (`Progress` ayarı `labirentSira`). `labirentSon` = son açılan labirent, karttan girince orası
  açılır; kayıtta yoksa 1'den başlayarak ilk yıldızsız ("en son yıldızlı"dan ARANMAZ: eski çocuğu en zor labirente atıyordu). (9 Ara 2026: 5 haritada bayrak iki yollu köşedeydi, yıldızın biri ancak bayrağın üstünden geçilerek alınıyordu;
  bayrak çıkmaz sokağa alındı, en kısa yollar aynı kaldı.)
- **Temalar** (`TEMALAR`): `zemin` / `disZemin` / `duvar` / `dis` (çevre süsü) / `ic` (yol süsü) / `cit` / `duvarUst` / `ada` (tek büyük kum adası,
  `deniz` ile çevresi su) / `su` / `kopru` / `buz` / `kaya` / `kapi` / `isik`; model yerleşimi `{ m: 'paket/ad', en, der, boy, ust, y, adet, don }` + görünüş
  alanları `renk` (düz renk, dokusu atılır) / `renkler` (malzeme adına göre) / `carp` (doğrusal çarpan) / `kontur` / `bak` / `parilti` (başlıktaki açıklama). `oyunEgim` / `kusEgim` kamera açıları (yüksek duvarlı dünyada dik). **Duvar ve yol rengi her dünyada belirgin farklı
  olmalı** (kullanıcı isteği 9 Ara 2026: ör. Çim'de yeşil çit + kum yol, Meyve'de yeşil ağaç + toprak yol); tema değişince 10 labirent kuş bakışı
  ve oyun kamerasından çizilip bakılır. Karakter, ok, yıldız, su ve buz da zeminden ayrılır (parlaklık oranı ≥ 1,6 ya da CIEDE2000 ≥ 20); her "baştan sona"
  testi bunu ekrandan ölçer. **Bayrak:** `harita` (Kuş Bakışı'nda büyür ve kameraya yatar, `bayrakYatir`), `kumas` (tek katlı yüzeyin açık kenarı da çizilir),
  `kay` (kare ortasından kayma); kumaşı, kenarı ve kırmızısı on dünyada ekrandan ölçülür.
- **Modeller:** Kenney 8 paket (Platformer, Cube Pets, Nature, Holiday, Food, Space, Castle, Pirate; CC0) `assets/models/labirent-dunyasi/<paket>/`
  — yalnız kullanılan 97 GLB + dokular + önizlemeler + `LICENSE-kenney.txt`, **değiştirilmeden**; kayıt `data/labirent-modelleri.json` (sha256, ham bayt;
  `.gitattributes` `assets/models/** -text` satır sonunu çevirmez). Nature / Space malzemeleri metal işaretli ve sRGB renkli: yüklemede bir kez
  (`userData.ldRenk`) `metalness = 0` + dokusuz renk `convertSRGBToLinear()` (paketin örnek görselindeki renkler). Silah / taret / top / diken / bomba /
  korsan bayrağı modeli alınmaz (test dosya adlarını tarar). Model eklemek = tema tablosuna yaz → modelleri kaynaktan kopyalayıp kaydı yeniden üret →
  test "kullanılmayan dosya yok" ve sha256'yı denetler.
- **Çizim:** model parçası başına bir `InstancedMesh` (düğüm dönüşümü geometriye işlenir), eşyalar tek kopya; Hemisphere + Directional (gölge
  oyuncuyu izler), sis, `pixelRatio ≤ 1,75`. Kamera kipleri: `tanitim` / `oyun` (oyuncuyu izler) / `kus` (bütün labirent).
  **Duvar arkasındaki karakter mor silüetle görünür** (yüksek çitin arkasında yalnız kulaklar kalıyordu): her karakter parçasına aynı geometriyle
  `MeshBasicMaterial` (`depthFunc: GreaterDepth`, derinlik yazmaz) kopya; opak çizim sırası `renderOrder` 0 duvar / süs → 1 silüet →
  1,5 üstünde yürünen yüzeyler (zemin, dış şerit, ada, su, köprü, buz: `top.kur(dunya, tabanlar)`) → 1,6 yer halkası ve parıltı → 1,7-1,8 ipucu oku
  (derinliğe bakmaz) → 1,9 kenar çizgisi → 2 karakter ve toplananlar. Zemin silüetten sonra
  çizildiği için yere / köprüye gömülen ayak silüet vermez; karakter kendi üstüne silüet düşürmez. Saydam malzeme kullanılmaz (saydamlar opaklardan
  sonra çizilir, sıra bozulur). Model önbellekte kaldığı için silüet bir kez eklenir (`userData.ldSiluetVar`); iskeletli (skinned) modelde
  silüet aynı iskelete bağlı `SkinnedMesh` olur (r128: `skinning: true` ayrı malzeme).
  **Karakter ölçeği:** gövde (taban kutusunun KISA kenarı) 0,8 kare, boy en çok 0,95 (`min(0,8 / min(x, z), 0,95 / y)`); uzun kenar kuyruk /
  yüzgeç / kol içerdiği için ona göre ölçeklemek tilki ve pengueni tavşanın yarısı boyunda bırakıyordu. Başlangıçta kameraya dönük (`yon: 0`),
  yürüyünce yöne döner. **Oyun kamerası açısı** (`oyunEgim`): yüksek duvarlı temalarda 66-72° (Çim / Kar / Buz / Kale / Orman 70, Ay 68,
  Kumsal 66, Mısır 72, Meyve 68); 62°'de Çim'in başlangıcında karakterin yarısı çitin arkasında kalıyordu. Alçak çitli Çiçek Bahçesi 60°.
- **Giriş:** ok tuşları / WASD (tanıtımda ok tuşu oyunu başlatır), H / İ ipucu, M / K kuş bakışı; tuval üstünde sürükleme = sanal kol (`.ld-kol`,
  `touch-action: none`). Her parmak kendi kimliğiyle izlenir: duran parmak kolu tutuyorsa sürüklenen devralır; kısa dokunuş "sürükle" der; `contextmenu` engelli.
  **Düğmeler:** tarayıcı ikinci parmaktan `click` üretmez; `dugmeParmak` ekranda başka parmak varken basılan `.ld` düğmesinin tıkını kendisi üretir, `ikizTik`
  tarayıcınınkini eler. Yeni düğme yine yalnız `click` dinler. Düğmenin üstünde 3 sn'den (`DINLENEN`) uzun kalan parmak basış sayılmaz; basılı görünüm `.ld-basili`.
  "Baştan başla" ilerleme varsa "Emin misin?" diye sorar. Kuş Bakışı düğme ve göstergenin dışındaki boş alana sığar (`alanOlc`, `setViewOffset`). `dialog[open]` ya da yazı kutusu varken tuşlar oyuna gitmez; pencere odağı gidince basılı tuşlar bırakılır.
- **Yaşam döngüsü:** `nesil` sayacı: `seviyeAc` / `destroy` artırır; `sahneKur` ve `karakterKur` her beklemeden sonra denetler (eski yüklemenin
  eşyası yeni sahneye karışmaz — test bunu 6 yıldız sayarak yakaladı). `destroy`: dinleyiciler, `ResizeObserver`, rAF, `renderer.dispose()` +
  `forceContextLoss()`. Durum: `.ld[data-durum=yukleniyor|tanitim|oyun|bitti][data-seviye][data-bitti][data-yildiz]`; test kancaları
  `__durum()`, `__hizlandir(k)`, `__adim(dt, n)` (oyun saatini elle ilerletir, döngü yalnız çizer; `__adim(0)` bırakır), `__ekran(satır, sütun, yükseklik)`, `__yerler(model)`.
- **Test:** `npm run test:labirent-dunyasi` (37 test, 1 işçi — iki yazılım WebGL tarayıcısı aynı anda yavaşlayıp zaman aşımına düşüyordu; CI'da ayrı iş `labirent-3b`, 3 makineye bölünür): tarayıcısız harita / çözücü / karmaşıklık / tempo /
  model kaydı (sha256, CC0, kullanılmayan ya da kayıt dışı dosya yok, yasak model adı yok) / ikon / three.js kaydı; tarayıcıda açılış (sahne
  çizildi), klavye ve duvar, **10 labirent çözücünün rotasıyla baştan sona** (gerçek tuş olayları + `__adim`; buz, ışınlanma, kapı, meyve; seviye sonu
  penceresi + 3 yıldız kaydı), meyvesiz bayrak uyarısı, ipucu / kuş bakışı / baştan, çip ve karakter seçimi, dokunmatik kol (CDP dokunuş), 320 px,
  çıkışta dinleyici + WebGL bağlamı. Yazılım WebGL'de sahne yüklemesi 10-40 sn sürebilir (`YUKLEME` 45 sn).

### Yapboz (gerçek resimli yapboz — `js/games/yapboz.js` + `yapboz-resimler.js` + `css/yapboz.css`, 7 Ara 2026)
- Tür mekaniği (parçaları tepsiden tahtaya sürükle) serbest; ad, görünüm ve resimler bize ait. Eski "Jigsaw Bulmaca" (`jigsaw`, emoji ızgarası) ayrı oyun:
  onun boyları `js/games/jigsaw.js` `olc()` ile oyun alanına göre ölçülür (CSS değişkenleri `--jig-hucre/-ornek/-parca/-yan-en`; geniş ekranda tahta solda,
  örnek + parçalar yan sütunda: `.jig-yan`, alçak ekranda `.jig-basik`; `ResizeObserver` yön / pencere değişiminde yeniden ölçer). Ölçü testi `tests/smoke.spec.js`.
- Akış: `init` → resim seçme (`.yb-galeri`, gruplar `data/yapboz.json` "gruplar") → `yapbozBaslat(resim)`.
- **Seviye = YAŞ grubu (8 Ara 2026, kullanıcı isteği: parça sayısı her resimde artıyor, küçüklere sonraki resimler çok zor geliyordu):** 4 seviye = sitenin dört
  yaş rafı (`levels[].raf` = `GAME_SHELVES` kimliği), her birinde iki basamak (`basamak: [[uzun, kisa], …]`; dik resimde ızgara yer değiştirir):
  Anaokulu 4 → 6, 1-2. Sınıf 9 → 12, 3-4. Sınıf 16 → 20, 5-6. Sınıf 24 → 30 parça. Parça sayısı yaşın sınırını AŞMAZ: 3 yıldız → ikinci basamak,
  1 yıldız → ilk basamak, 2 yıldız → aynı. Yaş, resim seçme ekranındaki çiplerden seçilir (`.yb-yas`; `seviyeSec` → `cbs.onLevelPick` +
  `Progress.saveSetting('yapbozYas')`). İlk açılışta `ilkSeviye`: kayıtlı yaş → hub'da seçili raf (`HubIA.readShelf()`) → 1. Motor seviye noktaları = yaş;
  yıldız o yaşın seviyesine yazılır. `hayal: true` seviyelerde (yalnız Anaokulu) resmin soluk hali tahtada açık başlar; sağ üstteki örnek resim her seviyede açıp kapatır.
- **Bitiş KESİNTİSİZ (8 Ara 2026, kullanıcı isteği: "Sonraki Seviye" resim seçmeye atıyordu):** kutlama overlay'i AÇILMAZ, `onComplete` çağrılmaz. `bitir(d)`:
  yıldız HEMEN motora gider (`cbs.onLevelRepeat`: yaş seviyesi aynı kalır) — çocuk beklemeden çıksa da kaybolmaz; sıradaki resmin
  parça sayısı yaş bandının içinde ayarlanır (yukarıdaki basamak kuralı). `BITIS_MS` (350) sonra resim bütünleşir ve tepsinin yerinde **bitiş panosu** çıkar (`.yb-altyazi`: ad + yapan +
  `.yb-yildizlar` + `.yb-sonraki` düğmesi); konfeti + `complete` sesini modül çalar. `BEKLE_MS` (4 sn) sonra `sonrakineGec` → sahne `SOLMA_MS` solar →
  `yapbozBaslat(d.sonraki)`. **Sıradaki resim** (`sonrakiResim`) = resim seçme ekranındaki sıranın bir sonraki BİTMEMİŞ kartı (hepsi bittiyse bir sonraki); grup çipi seçiliyse o grubun içinde kalır,
  sonuncudan başa döner. Düğme hem haber verir (sıradaki resmin küçüğü + `--bekle` süresince dolan şerit) hem kestirme (basan beklemez). Çocuk "Resimler"e /
  hub'a dönerse `durum` değişir, bekleyen zamanlayıcılar hiçbir şey yapmaz. Pano tepsiye SIĞMALI: `yerlestir` tepsinin boyuna göre sınıf verir
  (`yb-kisa` < 236 px: süs ikonu yok · `yb-siki` < 176: küçük ölçüler · `yb-minik` < 132: yapan satırı yok · `yb-dar` < 250 px en: düğmede yazı yok) — testte ölçülür.
  `.yb-sonraki` `click`e ek olarak `pointerup`la da çalışır: dokunmatik Chromium'da parça SAVRULARAK bırakılınca (parmak hareket ederken kalkınca) ardından gelen
  ilk dokunuş `click` üretmiyor (benzetimde ölçüldü; parmak durup kalkınca üretiyor). Üç düğme de (`.yb-sonraki`, `.yb-geri`, `.yb-ornek`)
  `dugmeBagla` ile bağlıdır: click + pointerup, geç gelen click yutulur.
- Kesim: parçalar DOSYA DEĞİL. Tek JPG'den çalışma anında `Path2D` + `clip()` ile kesilir; her iç kenar üç kübik Bézier (boyun + yuvarlak kulak), tohumlu rastgele
  (`<resim id>:<sut>x<sat>` → aynı resim + seviye hep aynı kesilir). Komşular aynı kenarı ileri/geri dolaşır → boşluksuz oturur (test alanla ölçer). `KULAK`/`OYNAMA` değişirse `PAY` ≥ 3·KULAK + OYNAMA kalmalı.
- Girdi: Pointer Events sahnede (`.yb-sahne`, `touch-action: none`), parçalar `pointer-events: none` (saydam kenar payı komşuyu kapatmasın) — tepside isabet YUVAYA göre hesaplanır.
  Sürükle-bırak + dokun-seç/dokun-yerleştir. Doğru hücre ya da yuvanın 0,6 hücre yakını = oturur; tahtada yanlış hücre = hata (parça tepsiye döner); tahta dışına bırakmak hata değil.
  Dokunmatikte parça parmağın en çok `PARMAK_PAYI` (44 px) üstünde taşınır; bırakınca parmağın YA DA parçanın gözü doğruysa oturur, hata yalnız ikisi de tahtada ve yanlış gözdeyken sayılır (`birakmaKarari`). Her parmak ayrı izlenir (`d.tutan`: pointerId → parça); duran parmağın kalkması seçim sayılmaz; ikinci parmağın düğme/kart dokunuşunu `ikinciParmak` tıklamaya çevirir. Yıldız: hata ≤ ⌈n/4⌉ → 3, ≤ n → 2, yoksa 1 (`onComplete(yildiz)`).
- Yerleşim (`olc`): geniş ekranda tepsi sağda (%36), dik ekranda altta. Tepsideki parçanın kısa kenarı `TEPSI_HEDEF` (48 px) altına düşecekse hepsi dizilmez:
  sığdığı kadarı görünür, kalanı SIRADA bekler (`.yb-sirada`, "+N" etiketi); parça oturunca boşalan yuvaya sıradaki gelir. Sıra oyunu kilitlemez (her parça her an konabilir).
  Tepside iki dikdörtgen var: `geo.tg` = görünen kesikli çerçeve, `geo.te` = yuvaların dizildiği alan (çerçeveden kulak payı kadar içeride: kenardaki parçanın kulağı
  çerçeveye binmez; `KULAK`/`YUVA` değişirse pay `olc`'ta kendiliğinden hesaplanır). Parmak kenar payına basarsa en yakın kenar yuvası tutulur (`tepsidekiParca`).
  Test kancasında `tepsi` = yuva alanı, `tepsiKutu` = görünen çerçeve; `kulaklarTepside(d)` kulakların çerçevede kaldığını denetler.
  Üst şerit 340 px'in altında (320 px telefon) geri düğmesini yalnız ok ikonuyla gösterir (adı `aria-label`'da), sayaç tek satır kalır.
  Yapboz açıkken `#game-area.yb-kilitli` (kaydırma kapalı); `destroy`/resim listesi sınıfı kaldırır (motor `#game-area`yı `cloneNode` ile kopyalar — sınıf taşınmasın).
- Resim seçme ekranı (çocuksu arayüz, 7 Ara 2026): üstte **grup çipleri** (`.yb-cip[data-grup]`, "Hepsi" + dolu her grup; `aria-pressed`) — seçilen grubun bölümü kalır
  (`section.yb-grup[hidden]`), seçim modül değişkeninde (`seciliGrup`) durur: yapbozdan / seviyeden dönünce aynı grup açık. Kart = oyuncak blok
  (`.yb-kart` > `.yb-kart-yuz` > eğik beyaz fotoğraf çerçevesi `.yb-kart-cerceve` + ad hapı). Her grubun rengi var (`css/yapboz.css` başı: `--ya/--yb/--yc/--yk`,
  `.yb-grup[data-grup]` ve `.yb-oyun[data-grup]`): yapboz ekranında tahta çerçevesi, tepsi ve altyazı resmin grubunun rengini alır. Tahtanın çerçevesi
  `box-shadow` ile çizilir; sahnede ona `CERCEVE` (8 px) pay bırakılır (`olc`) — çerçeve kalınlaşırsa sabit de büyür. Sayaç hapı `--oran` ile dolar.
- Arayüzde ELLE ÇİZİM YOK: düğme/çip = Uiverse Jelly Button (hub'daki jöle çiple aynı kaynak), renkler Tailwind v3 paleti (değerler değiştirilmeden),
  ikonlar Plush (`assets/images/oyun/yapboz/*.svg`: `grup-<id>`, `hepsi`, `geri`, `ileri`, `goz`, `kutlama` + paylaşılan `assets/images/ui/yildiz.svg`;
  `data/icons.json` "dosyalar", `npm run icons`). Kazanılmayan yıldız aynı ikonun soluk gri hali (css `filter`), ayrı çizim yok. Hareket yalnız
  `transform`/`opacity`, hover `(hover: hover) and (pointer: fine)` içinde, `prefers-reduced-motion`'da kapalı.
- Yeni resim: `data/yapboz.json` "resimler"e `id, grup, ad, alt, altyazi, kaynak` yaz → `npm run yapboz` (indirir, lisansı doğrular, 1200/400 px üretir, künyeyi yazar) → resme TAM BOY bak
  (içerik sınırı) → `npm run yapboz:check`. Geniş tek renk alanı olan resim (gece göğü, düz duvar) üst seviyelerde ayırt edilemeyen parça üretir; seçerken dikkat.
  Kaynakta çerçeve/boş köşe varsa `kirp`. **Yeni grup** = "gruplar"a kayıt + `data/icons.json` "dosyalar"a `assets/images/oyun/yapboz/grup-<id>.svg` (Plush adıyla) + `npm run icons`
  + `css/yapboz.css`'te grubun dört rengi (yoksa varsayılan mavi kalır); ikon eksikse `yapboz:check` durur. Commons art arda çok istekte 429 döner: araç bekleyip sürdürür.
- **Kayıt (`Progress` ayarları):** `yapbozYas` (son yaş) · `yapbozBiten` `{ <resim id>: '0300' }` = her yaş seviyesinde o resmin en iyi yıldızı · `yapbozYarim` `{ '<resim id>_<yaş>': '<basamak>.<hata>.<yerleşen parça no,…>' }`.
  Kesim tohumlu olduğu için parça numarası (satır × sütun sayısı + sütun) yeter; her yerleşmede anında yazılır, bitince silinir, bozuk kayıt yok sayılır (`yarimCoz`). Kesim ya da `levels[].basamak` değişirse eski yarım kayıtlar
  başka parçayı gösterir: anahtarın adını değiştir. Kartta bitince yıldızlar (`.yb-kart-bitti`), yarımken "12 / 30" hapı (`.yb-kart-yarim`), grup başlığında "5 / 18" (`.yb-grup-sayi`); hepsi seçili yaşa göre (`isaretle`).
- **Klavye:** sahne odaklanır; oklar tepside gezer, Enter / boşluk alır, oklar göze götürür, Enter koyar; tahtanın tepsiye bakan kenarından çıkınca tepsiye döner (`tus`, `imlecCiz`, `.yb-imlec`). Galeride Enter sıradaki resmi açar (`galeriTus`).
- **Ağ:** önce 400 px'lik küçük resimle başlar, büyüğü inince parçalar yeniden çizilir; ikisi de inmezse "Bir daha dene" düğmesi + `TEKRAR_MS` aralıkla ve ağ dönünce kendiliğinden. Düğme simgeleri menü açılınca iner ve bellekte tutulur; inmeyenin yerinde kırık resim çıkmaz. WebKit aynı `src` yeniden yazılınca istek ATMAZ: önce `removeAttribute('src')`.
- **Üst çubuk:** `js/engine.js` küçük yaşları "bitti" yeşili yapıp bitişte yıldızı boşaltıyor; `ustCubuk(yildiz)` bunu yalnız Yapboz ekranında düzeltir.
- Test: `npm run test:yapboz` (24 test; `Yapboz.__durum()` test kancası parça/hedef konumlarını ekran koordinatında verir, ayrıca `seviye` = yaş seviyesi,
  `basamak`, `sonrakiParca` = SIRADAKİ yapbozun parça sayısı, `sonraki` = bitince gelecek resmin kimliği, `bekle`). `Yapboz.__basamak(b)` yaş bandının basamağını
  doğrudan kurar (30 parçayı iki resim çözmeden denemek için). `Yapboz.__bekle(ms)` biten resmin ekranda kalma süresini değiştirir: pano / kesim ölçen test
  süreyi UZATIR (denetimler yavaş makinede geçişle yarışmasın), yalnız geçişi deneyen kısaltır. Kural testi: `node tests/yapboz-motor.mjs`.
  Test fikstürü (`tests/helpers/guest-seed.js`) her sayfa yüklemesinde ilerlemeyi yeniden yazar → kalıcılık sayfa yenileyerek DEĞİL, `GameEngine.startGame(Yapboz, 1)` ile denenir.

### Altın Avı (online, kendi lobisi — `js/games/altin-avi.js`, `rooms/altin-avi/<KOD>`)

- Blooket tarzı kendi hızında yarış: oyuncu kendi node'unu yazar (çalma hedefin `gold`'una da yazar), altın HEP transaction. Test: `npm run test:altin-avi` (sahte RTDB `tests/helpers/fake-rtdb.js` + `page.clock`; canlı DB'ye dokunmaz; `window.firebase` yazılamaz, canlı Firebase isteği/websocket'i testi düşürür).
- **Kurallar İSTEMCİ tarafı caydırıcıdır, sunucuda zorlanmaz:** `database.rules.json` `rooms/altin-avi/$code` altında kimliksiz yazıma izin verir (konsoldan altın/durum yazılabilir). Ceza/kilit çocukların okumadan basmasını önler, hileyi değil. Gerçek çözüm Firebase Anonymous Auth + kural sıkılaştırma (ayrı iş; KVKK/çocuk verisi değerlendirmesi ister).
- **"Tıklayarak geç" istismarına karşı** (30 Eyl 2026 sınıf gözlemi: yanlışın bedeli yoktu, doğru cevap %64 B'ydi): şıklar HER gösterimde oyuncuya özel karışır (`shown`; `correctIdx` veridir, ekran konumu değil) · soru çizilince okuma kilidi (`READ_LOCK_*`, şıklar `disabled`, devreden tıklama sayılmaz) · yanlış = **tıklanamayan** bekleme `WRONG_LOCK_MS` 3/5/8 sn (art arda; doğruda sıfırlanır) + `WRONG_GOLD_PENALTY` altın. Testler bu sayıları kilitler (bekleme sınırları ±100 ms, okuma kilidi alt sınırı, ikinci koruma katmanı; mutasyonla doğrulandı). **Yanlış ekranını tıklayınca geçilir yapma.** Okuma göstergesi sorunun ALTINDA, şıkların üstünde (küçük ekranda şıklar taşar); `prefers-reduced-motion`'da çubuk gizlenir (dolu görünüp "hazır" sanılmasın).
- Çalma kuralı KALIR ama ekranda **dalga sandığı** diye anlatılır (çalma/soyma sözü yok, motor testi kaynak metni tarar). Alan adı aynı: `room.stealEnabled` (yoksa açık). Sayılar ve yazılan yollar testle kilitli: açık kalan eski sekmeyle yeni sekme aynı odada oynar.
- `altin-avi-kural.js` DOM'suz kural ve bütün sözler (soru sırası, yanlış sorunun 5 soru sonra dönmesi, ödül çekilişi, kaptan seçimi) → `node tests/altin-avi-motor.mjs`. Kaptan hayvanı oyuncu kimliğinden hesaplanır, veritabanına yazılmaz.
- Sandık sunucu onayını beklemez (dalga en çok 2,5 sn bekler); altın yine transaction.
- "Sıralamayı büyüt" (öğretmen tahtası) ve "En çok takıldığın soru" yalnız o ekranda yaşar, veri yazmaz.
- Yerleşim sahne boyuna göre `aa-genis / aa-dik / aa-yatik / aa-kisa` sınıfları ve `--s` ölçeğiyle; sekiz boyun testi bütün ekranları %2 geniş yazıyla ölçer.
- Ad yazan her öğe `.aa-ad` (tek satır) ya da `.aa-ad2` (iki satır) taşır, içerik ya da boy değişince `adlariSigdir()` çağrılır. Ekran değiştiren her yerde (kilit açılışı, sandıklar, sandallar) `basislariEskit()`: o an basılı parmak yeni ekranda düğme seçmez.
- Bitiş SUNUCU saatiyle: `serverNow()` = `Date.now()` + `.info/serverTimeOffset`; istemci saatiyle `endsAt` yazılmaz/okunmaz (kayık saatli tek cihaz oyunu erken bitirirdi). Altın yalnız `state === 'PLAYING'` iken yazılır (`canWriteGold`; çalmanın kazanç aşaması muaf — toplam korunur). Final podyumu `finalRoster`'dan (son bilinen oyuncular; çıkanların düğümü silinse de sıralama kaymaz) çizilir ve bitişten sonra gelen yazımlarla tazelenir. Zamanlayıcılar `later()` ile izlenir, `cleanup()` temizler. Ekran okuyucu: kalıcı `#aa-live` bölgesine `announce()`.
- Soru bankasına soru eklerken: doğru cevabın konumu önemsiz (karışıyor) ama doğru şık hep en uzun olmasın (bankada %79 böyleydi → "en uzun şıkkı seç" okumadan dürüst oyuncudan çok kazandırıyordu, simülasyonla ölçüldü). Test (`tests/altin-avi.spec.js` "soru bankası") en uzun-şık payını sınırlar.

- `aa-alcak`: küçük telefon sınıfı (dik < 450, 350 px'ten darsa < 500; yatık < 270). Alt eşikler iki "aradaki boylar" testiyle taranır.
- `aa_yaris` (sessionStorage): sayfası yenilenen çocuğun yarışa dönüş kaydı. Çıkışta, yarış bitince, oda kapanınca ve hesaptan çıkışta silinir; kendi isteğiyle ayrılana dönüş önerilmez.

### Çevrim içi testler ve lobi (24 Ara 2026) → `npm run test:cevrim-ici`
- Testler canlı Firebase'e bağlanamaz: `playwright.config.js` → `tests/global-setup.js` her tarayıcıyı `tests/helpers/canli-kapali.js` ile kilitler (HTTP + WebSocket). Çevrim içi test `sahte-sunucu.js` (gerçek SDK, kurallı sahte sunucu) + `iki-cihaz.js` kullanır; ağ `hat.kes()` / `hat.ac()` ile koparılır.
- `Lobby` / `Multiplayer`: her bekleyişin süre sınırı ve "Vazgeç"i vardır; yeni ekran eklerken bunu koru. Oda yolları ve alan adları değişmez: açık kalan eski sekme yeni sekmeyle oynar.
- `App.cevrimIciAc(slug)`: oyun içinden çevrim içi sürüme geçiş; kilitli, kapalı ya da kapsam dışı oyunda false döner.
- WebKit'te basılan düğme odak almaz: `Dialog.open`'a `returnFocus` ver. Testte düğmeler arası geçiş `Alt+Tab`.

### Zıpla Topla (`js/games/zipla-topla.js`, `-levels.js`, `-gorsel.js`; online: `ZiplaToplaCoop`)
- Karakterler özgün: turuncu sincap **Zıp** (P1 / kuran), mavi sincap **Top** (P2 / katılan); **Pıtpıt** üstüne basınca ölmez, uyur. Başka oyunun karakter adı/görünümü yazılmaz (test denetler).
- Görseller Blender'da kodla modellenir, elle düzenlenmez: `blender -b --factory-startup --python-exit-code 1 -P tools/blender/zipla-topla/karakter.py|cevre.py -- --cikis <klasör> …`
  (`cevre.py --tema cayir|magara|gokyuzu|ortak`; pencere resimleri `karakter.py --kare uzgun,sevinc_1 --kat 6` → `<klasör>/modal`), sonra `python -X utf8 tools/blender/zipla-topla/paketle.py <klasör>` → WebP sayfaları + `zipla-topla-gorsel.js`
  (**üretilen dosya**; `surum` = resimlerin sha256'sı, adres `?s=<surum>` ile önbelleği kırar). 1 Blender birimi = 10 oyun pikseli; basılan yüzey her zaman z = 0.
- Bölüme yeni platform genişliği konursa `cevre.py PLATFORM` / `HAREKETLI` listesine eklenip yeniden çizilir (yoksa düz renkli yedek çizilir; test düşer).
- Tuval ekranda göründüğü boyda çizilir (`MobileUtils.attachResponsiveCanvas`, üst sınır 3 kat). Fizik, çarpışma kutuları ve online durum biçimi görsellerden bağımsızdır (kutu 26×36, Pıtpıt 28×26).
- Ağaç ev `door`'un altındaki ilk yüzeyde durur (`kapiTabani`); eve yürüyerek girilir. **Test:** `npm run test:zipla-topla`.

### Blender çizimli oyunlar (Cevap Koşusu, Bilgi Çiftliği, Bilgi Savunması, Bilgi Madencisi, Penaltı, LEGO World, Zindan Okçusu, Buz Kulesi, Ateş & Buz)
- Aynı dünya: Zıpla Topla'nın sincabı **Zıp** (turuncu) ve **Top** (mavi), sıcak ahşap, aynı ışık. Çizimler elle düzenlenmez: `tools/blender/oyunlar/<oyun>.py` (`-- --cikis <klasör> --parca a,b* --ornek 36 --is 4`; ortak parçalar `arac.py`, arayüz ikonları `ortak-ikon.py`) → `python -X utf8 tools/blender/oyunlar/paketle.py <oyun> <klasör> …` → `assets/images/oyun/<oyun>/*.webp` + `js/gorsel/<oyun>.js` (**üretilen dosya**; hangi parça hangi sayfaya, `paket.json`). 1 Blender birimi = 10 çizim pikseli.
- Çizici `js/oyun-gorsel.js` (`OyunGorsel.ac('<oyun>')` → `ciz(ctx, ad, x, y, ölçek)`; HTML'de `<img data-ikon="yildiz">` ortak ikon, `<img data-gorsel="bilgi-ciftligi/zip">` oyun resmi). Kart, düğme, çip, seçenek stilleri `games/_shared/oyun-yuz.css` (`.oy-*`). Bu oyunlarda emoji ikon yok.
- Bilgi Savunması'nda kimse vurulmaz: canavarcıklar acıkmıştır, doyunca gülümseyip gider. Bilgi Madencisi'nde patlayıcı yok, yanlış taşı **kazma** kırar (kodda alan adı `dynamite` kaldı). Taşların hepsi aynı görünür (ipucu olmasın); doğru taş yerleşimde hep açıktadır (`dogruAcik`).
- Oyun kuralları (hız, süre, puan, kayıt anahtarları) görünümden bağımsızdır; alan ölçüsü değiştiyse hız oranla düzeltilir (`G.hiz`). Cevap Koşusu yavaş cihazda tuval çözünürlüğünü kendisi düşürür (`kaliteOlc`). **Test:** `npm run test:blender-oyunlar`.
- Cevap Koşusu'nda hareket parmak **kayar kaymaz** olur (`pointermove`; parmağın kalkması beklenmez) ve hiçbir hareket ötekini beklemez: havada ↓ dalıp yuvarlanır, kayarken ↑ zıplar, inmeden az önce basılan ↑ hatırlanır. Zıplayış `HAREKET` sayılarından hesaplanır (`UCUS`); yoldaki yeşil/mavi/kırmızı şeritler (`isaretYeri`), iniş halkası ve altın yayı aynı hesabı kullanır, sayı değişince hepsi birlikte değişir. Kütük = yalnız zıpla, çalı kapısı = yalnız kay, kaya = yalnız yana kaç; engelin boyu ve rengi bunu söyler.
- Zindan Okçusu'nda zemin soluk ve düz, süsler yalnız kenar şeridinde; yaratık, Zıp, engel ve fıçılar koyu kenar çizgilidir (`paket.json` `kontur`). Zemine canlı renk ya da iri desen eklenmez: karakterler zemine karışıyordu.
- Penaltı (hub modülü, iframe değil): tek kişilik ve online oyun **aynı sahneyi** kullanır: `js/games/penalti-sahne.js` (`PenaltiSahne.kur(kap, { atan, kaleci, sec, pay })` → `oyna(şut, kaleci, gol)`, `sifirla`, `kilitle`, `yaz`). Kural/puan `penalti.js` ve `penalti-mp.js`'te; sahnenin zamanları (`Z`) sonuç yazısının 700 ms'sine göre ayarlı, biri değişirse öteki de değişir. Online'da oyuncu hep Zıp, rakip hep Top. Yazı tipi Nunito.
- Buz Kulesi (hub modülü): kural, fizik ve kayıt `js/games/buz-kulesi.js`, çizim `js/games/buz-kulesi-sahne.js` (`BuzSahne.kur(tuval, { G_EN, G_BOY })` → `ciz(durum, geçen)`, `indi`, `sifirla`, `ustPay`). Kule 400 birim geniş ve ortada, geniş ekranda iki yanı manzara. Basamağın görünüşü sırasına bağlı (`KUSAK`: 0 karlı ahşap, 20 buz, 45 bulut, 75 gece), gökyüzü yüksekliğe (`GOK`); süs ve tabela `zar(sıra)` ile hep aynı yerde. Basamak genişliği en yakın çizimden (`GENLER`) esnetilir. Resimler inmezse düz şekillerle oynanır.
- LEGO World (3B, three.js r128 `js/lib/`): kural ve rastgele yerleşim `js/games/lego-world.js` (`kasabaPlani`, saf: yalnız `Math.random`), sahne `js/games/lego-world-sahne.js` (`LegoSahne.kur(kap, plan)`). Modeller `tools/blender/oyunlar/lego-world.py` (+ `blok3b.py`): `--parca model,zip` → `kasaba.glb` + `zip.glb`, elle `assets/models/lego-world/`'e kopyalanır ve `lego-world-sahne.js`'deki `SURUM` artırılır; arayüz resimleri öteki oyunlar gibi `paketle.py` ile. Bina katmanları `<ad>_0…` tamirde sırayla iner. Malzeme r128'de tekil / çoğaltılmış / boyanmış çoğaltılmış modeller arasında **paylaşılmaz** (renkler kaybolur). Ekran kartı yoksa yalın malzemeyle açılır, kare hızı düşerse kademe kademe hafifler (`KADEME`). Bina ölçüleri (`BUILDING_DEFS` w/d/h) modelle birlikte değişir. **Test:** `npm run test:lego-world`.

### Yeni oyun ekleme (README "Yeni oyun ekleme" + düzeltme)

README "Yeni oyun ekleme" (B2a sonrası) güncel; kısa sıra:
1. `js/games/<slug>.js` (+ `css/<slug>.css`) — yukarıdaki sözleşme; modül adı `eslint.config.js gameModuleGlobals`'a. Modül birden çok dosyaysa (örn. Balon Labirenti: `balon-labirenti-fizik.js` → `-levels.js` → `-kural.js` → `-cizim.js` → `balon-labirenti.js`) yardımcı dosyalar `window.X` yayımlar (eslint globali gerekmez) ve `files.js` sırası yükleme sırasıdır.
2. `data/games.json` kaydı (hub sırasında; `stars` 0 = kilitsiz; `online` varsa `order`; **`added`** = eklendiği gün, "Yeni Oyunlar" rafı buna bakar; **`anlat`** = ana sayfadaki Zıp oyunu bununla bulur, en az 2 kavram; **`gorunus`** = adını bilmeyen çocuk nasıl tarif eder, `tests/zip-tarif.txt`'ye de 3-4 tarif) → `npm run catalog`.
3. Kategori şeridi otomatik (`data-section` → `var(--kat-<bölüm>)`, B2b; `css/hub.css`'e satır eklenmez, yeni renk adı AÇILMAZ) · `js/i18n.js` `TR.instructions` (yönerge varsa). Yaş rafı `age`'den türer (raf listesi `data/games.json shelves`).
4. Hub ikonu **hazır ikon setinden** (elle çizim YOK, emoji seti YOK): `data/icons.json` "ikonlar"a `{ "<slug>": { "ad": "<ikon adı>" } }` → `npm run icons`
   (with icons Plush, MIT, `@withicons/static` sabit sürüm; dosya kaynaktan değiştirilmeden `assets/images/hub/<slug>.svg` olur, sha256 kayda yazılır).
   Zemin karosu CSS'ten: `.card-icon` / `.g-ikon` kategori tonu (`--kat`). İkon adları: kaynak paketin `dist/svg/plush/` klasörü. Kaynak/lisans kaydı: `GORSEL-KAYNAKLARI.md`.
5. `npm run goruntuler` → `assets/images/ekran/<slug>.jpg` (1200×630; oyunun KENDİ ekranı, elle çizim değil). Solo sürümü olan her aktif oyunun
   görüntüsü olmalı (`seo/test_build_seo.py` denetler); yalnız-online oyunlarda üretilmez. Görüntü menüde kalıyorsa `tools/oyun-goruntuleri.js ADIMLAR`'a
   tıklanacak seçici yazılır. Oyunun görselleri değişince: `npm run goruntuler -- --only <slug>` (hepsi: `-- --all`).
   Ardından `npm run kart-gorselleri` → `assets/images/kart/<slug>.webp` (hub kartındaki daire; kırpma kötüyse `tools/kart-gorselleri.js ODAK`,
   sonra `-- --only <slug>`) ve `npm run catalog` (kart bayrağı). Ekran görüntüsü olup kart görseli olmayan oyunda `test:hub-ia` düşer.
6. `python seo/build_seo.py` (üretilenler elle düzenlenmez). Oyun sayfası (`/oyunlar/<slug>/`) içeriği veriden gelir: ekran görüntüsü (dosya varsa; aynı dosya
   `og:image` ve `VideoGame.screenshot`), "ne öğretir" (`teaches`), künye (`age`, raflar, `subject`, `cat`, `minutes`, `levels` > 1, `players`), "benzer oyunlar"
   (`similar_games`: önce yaş uyumu, sonra ders/bölüm/tür; 6 iç bağlantı). Verisi olmayan satır basılmaz; sayfaya şablon dolgusu / uydurma metin eklenmez.
7. `npm run lint && npm run catalog:check && npm run icons:check && npm run test:smoke && python seo/test_build_seo.py`.
8. Kayıt anahtarı (localStorage) kullanıyorsa `js/auth.js GAME_SAVE_KEYS`.

## Çalışma kuralları
- Tüm `*.md` `.vercelignore` ile yayın dışı; `oyunlar/**`, `sitemap.xml`, `llms.txt`, `js/catalog.js`, yaş sayfaları (`anaokulu/`, `1-2-sinif/`, `3-4-sinif/`, `5-6-sinif/`) ve `index.html` altbilgi grupları üretilir, elle dokunulmaz (CI `catalog:check` + SEO tazelik kontrolüyle kırmızıya döner).
- **Vercel ücretsiz plan sınırları (28 Ara 2026):** ayda 1.000.000 istek (dolunca bütün projeler DURUR, kendiliğinden açılmaz) ve 10 GB dağıtım deposu (her dağıtım ~98 MB).
  - Küçük resim ızgarası tek tek istek olmaz: ana sayfanın kart/ikon resimleri yayında iki pakette gelir (`tools/lib/hub-paket.js` → `AssetLoader.resim(img, yol)`; `img.src = 'assets/images/hub|kart|categories/…'` YAZILMAZ).
    Paketler deploy anında üretilir, depoya girmez. Bütçe testi: `npm run test:istek` (`tests/istek-butcesi.spec.js`; ana sayfanın ilk açılışı).
  - Önizleme dağıtımı KAPALI (`vercel.json git.deploymentEnabled`): yalnız `master` yayınlanır. Bir dalın Vercel önizlemesi gerekiyorsa dal adı `onizleme/…` olur. Denetim CI'da hash'li çıktı üzerinde koşar.
- Dal → PR → kabul geçidi (Adım 3) → CI yeşil → **Claude merge eder** (sahip kararı,
  16 Eyl 2026: "merge dahil GitHub işlemlerini sen yap"). `master`'a doğrudan push yok; birleştirme yalnız PR üzerinden.
- Aynı depoda iki oturum paralel çalışmaz (`EGITSEL-FAZ-DURUM.md` dersi); çalışma ağacı kirliyse
  yeni iş ayrı worktree'de dallanır.
- Süren işler: `plans/` (düzeltme, Faz 2, oyun denetimi blueprint'leri) — kaldığı yer orada yazar.
