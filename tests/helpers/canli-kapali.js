/* ============================================
   CANLI VERİTABANI KİLİDİ: testlerin açtığı HER tarayıcı bağlamı (context fixture'ı da, browser.newContext da) Firebase'e kapalı doğar.
   --------------------------------------------
   Eskiden 28 test dosyası sayfayı canlı veritabanına bağlı açıyordu (yalnız okuyor sanılıyordu; presence, skor, oda yazabilirdi).
   - Realtime Database (HTTP + WebSocket): her bağlam kendi BOŞ sahte sunucusuna bağlanır (sahte-sunucu.js). SDK gerçektir ve
     "bağlı" olur; yazıları database.rules.json'a göre kabul görür. Ölçüm zayıflamaz: SDK çağrıları ve kurallar da sınanır.
   - Google girişi ve öteki googleapis adresleri kapalıdır; girişin telefondaki ön yüklemesi (getProjectConfig) yerel yanıt alır. fonts.googleapis.com boş stil döner (test dış ağın hızına bağlı olmasın).
   - Kendi sahte `firebase`ini kuran ya da kendi yolunu (route) yazan test değişmeden çalışır: sonradan yazılan yol önce bakılır.
   Nasıl yüklenir: tests/global-setup.js, işçi süreçleri başlamadan NODE_OPTIONS'a ekler; test dosyasının bir şey çağırması gerekmez.
   Bekçisi: tests/canli-kapali.spec.js (kilit yüklenmezse düşer).
   ============================================ */
'use strict';

const { SahteSunucu } = require('./sahte-sunucu');

const GOOGLE = /^https?:\/\/([^/:]+\.)?googleapis\.com(:\d+)?\//;

const ACIK = { 'access-control-allow-origin': '*' };
async function kapat(baglam) {
    await baglam.route((u) => GOOGLE.test(u.href), (r) => {
        const u = r.request().url();
        if (/^https?:\/\/fonts\./.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', headers: ACIK, body: '' });
        // Dokunmatik ekranda giriş SDK'sı yardımcı sayfasını önden yükler, o da izinli alan adlarını okur: yanıt buradan verilir
        if (/\/relyingparty\/getProjectConfig\b/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', headers: ACIK, body: JSON.stringify({ projectId: 'sahte', authorizedDomains: ['localhost', '127.0.0.1'] }) });
        return r.abort();
    });
    await new SahteSunucu().kur(baglam);
    return baglam;
}

/** Tarayıcı türlerinin ortak sınıfını sarar: launch → newContext (newPage de buradan geçer) */
function kilitle(tur) {
    const P = Object.getPrototypeOf(tur);
    if (P.__canliKapali) return;
    P.__canliKapali = true;
    const { launch, launchPersistentContext } = P;
    P.launch = async function (...a) {
        const t = await launch.apply(this, a), yeni = t.newContext.bind(t);
        t.newContext = async (...x) => kapat(await yeni(...x));
        return t;
    };
    P.launchPersistentContext = async function (...a) { return kapat(await launchPersistentContext.apply(this, a)); };
}

// Yalnız Playwright'ın test işçilerinde: NODE_OPTIONS'ı miras alan öteki süreçlere (sunucu, build) dokunulmaz
if (process.send && /[\\/]node_modules[\\/]playwright[\\/]/.test(process.argv[1] || '')) kilitle(require('playwright-core').chromium);

module.exports = { kapat, kilitle };
