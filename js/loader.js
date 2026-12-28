/* ============================================
   Tembel varlık yükleyici — oyun JS/CSS'i ilk açılışta indirilir (A9b)
   --------------------------------------------
   AssetLoader.load(['js/games/tetris.js', 'css/tetris.css']) → Promise<void>
   - Aynı URL bir kez yüklenir (önbellek: URL → Promise); ikinci çağrı aynı sözü döndürür.
   - Script'ler `async=false` ile eklenir: DİNAMİK eklenen script'ler bu bayrakla ekleme
     sırasında çalışır → bağımlılık sırası (zipla-topla-levels.js → zipla-topla.js,
     three.min.js → GLTFLoader.js → lego-world.js) indirme hızından bağımsız korunur.
   - CSS, css/responsive.css bağlantısının ÖNÜNE eklenir: eski <head> sırası korunur
     (responsive.css oyun sınıflarını aynı özgüllükle ezer; sonradan gelse ezilirdi).
   - Gerçek yükleme hatası (404/ağ): önbellek silinir, etiket kaldırılır → sonraki tıklama
     yeniden dener. Zaman aşımı: yalnız çağıran reddedilir; etiket ve önbellek KALIR
     (yarım inen script sonradan çalışabilir; ikinci kopya "already declared" hatası üretirdi).
   - Kullanıcı mesajı çağıranındır (js/app.js appToast); burada yalnız console.error.
   - AssetLoader.tazele(arama): sekme eski sürümden kaldıysa (okul bilgisayarında gün boyu açık) sayfayı yenileyip aynı oyunu açar.
     Sunucu `?h=`ye bakmaz: eski sekme oyunun YENİ dosyasını, ama kendi ESKİ listesini kullanır; listeye sonradan giren dosya
     (ör. çizim tablosu) hiç inmez, oyun resimsiz ya da bozuk açılır. Karşılaştırma: sayfadaki js/catalog.js?h=… ↔ /surum.json
     (tools/build.js yazar; katalog bütün oyun dosyalarının hash'ini taşır). Hash'siz (yerel) sayfada denetim yapılmaz.
   - AssetLoader.resim(img, yol): ana sayfanın küçük resimleri (kart görüntüsü, oyun ve bölüm ikonları). Yayında resimler tek tek değil
     iki pakette gelir (tools/lib/hub-paket.js; ~130 istek yerine 2). Paket inmezse, geç kalırsa ya da resim pakette yoksa dosyanın kendisi
     istenir. Hash'siz (yerel) sayfada paket hiç aranmaz. `img.dataset.yol` = resmin asıl yolu (testler ve hata ayıklama).
   - window.AssetLoader olarak yayımlanır (js/errors.js → window.HubToast ile aynı kalıp):
     eslint.config.js global listesi koruma altında; çağıran `window.AssetLoader.load(…)` der.
   ============================================ */
(function () {
    const TIMEOUT_MS = 20000;   // yavaş 3G'de three.min.js (~120 KB gzip) için pay bırakır
    const SURUM_MS = 1500;      // sürüm dosyası bu sürede gelmezse oyun beklemeden açılır
    const SURUM_KEY = 'bo_yenilenen_surum';   // sessionStorage: bu sürüm için sekme bir kez yenilendi (döngü olmaz)
    const cache = new Map();    // url → Promise<void>

    function isStylesheet(url) { return /\.css(?:[?#]|$)/i.test(url); }

    function insertStylesheet(link) {
        const before = document.querySelector('link[rel="stylesheet"][href*="css/responsive.css"]');
        if (before && before.parentNode) before.parentNode.insertBefore(link, before);
        else document.head.appendChild(link);
    }

    function loadOnce(url) {
        if (cache.has(url)) return cache.get(url);
        const p = new Promise((resolve, reject) => {
            const el = isStylesheet(url) ? document.createElement('link') : document.createElement('script');
            const fail = () => {
                cache.delete(url);
                if (el.parentNode) el.parentNode.removeChild(el);
                const err = new Error('Kaynak yüklenemedi: ' + url);
                console.error('[AssetLoader]', err.message);
                reject(err);
            };
            el.addEventListener('load', () => resolve(), { once: true });
            el.addEventListener('error', fail, { once: true });
            if (isStylesheet(url)) {
                el.rel = 'stylesheet';
                el.href = url;
                insertStylesheet(el);
            } else {
                el.async = false;      // ekleme sırasında çalıştır (bkz. üst not)
                el.src = url;
                document.head.appendChild(el);
            }
        });
        cache.set(url, p);
        return p;
    }

    function withTimeout(promise, url) {
        let timer = null;
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Kaynak zaman aşımı (' + TIMEOUT_MS + ' ms): ' + url)), TIMEOUT_MS);
        });
        return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
    }

    /** Listedeki tüm varlıkları (paralel indirme, sıralı çalıştırma) yükler. */
    function load(files) {
        const list = Array.isArray(files) ? files : [];
        return Promise.all(list.map((url) => withTimeout(loadOnce(url), url))).then(() => undefined);
    }

    function sayfaSurumu() {
        const s = document.querySelector('script[src*="js/catalog.js"]');
        const m = s && /[?&]h=([0-9a-f]+)/.exec(s.src);
        return m ? m[1] : null;
    }

    /** Sekme eskiyse sayfayı oyunun adresiyle (`?oyun=slug`, çevrim içi sürümde `&mod=online`) yeniler. Promise<boolean>: true = sayfa gidiyor, oyunu başlatma. Hiç reddetmez. */
    function tazele(arama) {
        const benim = sayfaSurumu();
        if (!benim) return Promise.resolve(false);
        const sor = fetch('surum.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.surum) || benim);
        const bekle = new Promise((tamam) => { setTimeout(() => tamam(benim), SURUM_MS); });
        return Promise.race([sor, bekle]).then((yeni) => {
            if (yeni === benim || sessionStorage.getItem(SURUM_KEY) === yeni) return false;
            sessionStorage.setItem(SURUM_KEY, yeni);
            location.replace(location.pathname + arama);
            return true;
        }).catch(() => false);
    }

    const PAKET_MS = 8000;      // paket bu sürede inmezse resimler tek tek istenir
    const PAKETLER = { svg: 'js/gorsel/hub-ikon-paket.js', webp: 'js/gorsel/hub-kart-paket.js' };
    const paketSozu = {};       // uzantı → Promise<void> (hiç reddetmez)

    // load() değil: oradaki betikler sırayla çalışır, büyük paket oyunun betiklerini bekletirdi (async = true)
    function paketIndir(uzanti) {
        if (!paketSozu[uzanti]) {
            paketSozu[uzanti] = new Promise((tamam) => {
                const el = document.createElement('script');
                el.async = true;
                el.addEventListener('load', tamam, { once: true });
                el.addEventListener('error', tamam, { once: true });
                setTimeout(tamam, PAKET_MS);
                el.src = PAKETLER[uzanti];
                document.head.appendChild(el);
            }).then(() => undefined);
        }
        return paketSozu[uzanti];
    }

    /** Küçük resmi paketten, olmazsa dosyasından koyar. */
    function resim(img, yol) {
        const uzanti = yol.slice(yol.lastIndexOf('.') + 1);
        img.dataset.yol = yol;
        if (!sayfaSurumu() || !PAKETLER[uzanti]) { img.src = yol; return; }
        const koy = () => { if (img.dataset.yol === yol) img.src = (window.HUB_PAKET && window.HUB_PAKET[yol]) || yol; };
        if (window.HUB_PAKET && window.HUB_PAKET[yol]) koy();
        else paketIndir(uzanti).then(koy);
    }

    window.AssetLoader = { load, tazele, resim };
})();
