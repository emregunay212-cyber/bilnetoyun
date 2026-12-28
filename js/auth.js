/* global Dialog, BilnetMeta */   /* js/dialog.js (B3) — eslint.config.js hubCoreGlobals listesine eklenene kadar (config-protection hook) */
/* ============================================
   Kimlik & Bulut Senkron — Google / Misafir
   - Google: ilerleme RTDB users/{uid}/progress'te tutulur → cihazlar arası senkron,
     kaldığı yerden devam.
   - Misafir: kayıt yok; her girişte 0 yıldız (yerel/efemer, buluta yazılmaz).
   "Sadece bulut" modeli: Google girişinde yerel ilerleme bulutla DEĞİŞTİRİLİR.
   - Firebase yoksa (SDK engellendi / başlatılamadı — window.FIREBASE_OK=false):
     giriş ekranı atlanır, oturum anında misafir olarak çözülür; tek kişilik oyunlar açık.
   ============================================ */
const Auth = (() => {
    // SDK yüklenemediyse auth=null kalır; init() doğrudan misafir moduna düşer.
    let auth = null;
    let provider = null;
    try {
        if (window.FIREBASE_OK && typeof firebase !== 'undefined') {
            auth = firebase.auth();
            provider = new firebase.auth.GoogleAuthProvider();
        }
    } catch (e) {
        auth = null; provider = null;
        console.error('Firebase Auth başlatılamadı — misafir moduna düşülüyor:', e);
    }
    const GUEST_KEY = 'bo_guest_mode';   // sessionStorage: aynı sekme oturumu misafir

    let mode = null;          // 'google' | 'guest' | null
    let currentUser = null;
    let onReady = null;       // app'in devam callback'i (hub/deep-link)
    let oyunBaglantisi = () => false;   // adres tek bir oyunu mu gösteriyor (js/app.js adrestekiOyun)
    let ilkHaber = true;      // Firebase'in bu açılıştaki ilk oturum bildirimi henüz gelmedi
    let pushTimer = null;
    let wired = false;

    // Oyun-içi kayıtlar (Progress blob'undan AYRI; oyunların kendi localStorage anahtarları):
    // Zindan Okçusu bölüm/altın/ekipman + yüksek skorlar + seviye editörü kayıtları.
    // Bil ve Fethet sefer kaydı + Kelime Madeni 3D dünya kaydı (eğitsel seri Faz 0).
    // Google kullanıcısında users/{uid}/gameSaves altında senkronlanır.
    const GAME_SAVE_KEYS = ['spacewaves_ilerleme', 'zindan_okcusu_save_v1', 'tetris-best', 'tetris_ilerleme', 'havahokeyi_ilerleme', 'sonkart_stats', 'egim-best', 'bk-highscore', 'menuLevels', 'menuLevelsPath', 'atesbuz_ilerleme', 'bilfethet_save', 'bilfethet_stats', 'kelimemadeni_save', 'kelimemadeni_stats', 'bilgimadenci_stats', 'matpatlatma_stats', 'kelimebalonu_stats', 'bilgitakimi_save', 'bilgitakimi_stats', 'matkafe_stats', 'bilimdedektifi_stats', 'bilgiciftligi_save', 'bilgiciftligi_stats', 'kelimecanavar_save', 'eslestirme_stats', 'kelimekurtarma_stats', 'bilgiyilani_stats', 'ritim_stats', 'kesir2048_stats', 'gunlukkelime_save', 'gunlukkelime_stats', 'sayininja_stats', 'bilgikulesi_stats', 'labirent_stats', 'cevapkosusu_stats', 'bilgisavunmasi_stats', 'fizikfirlatma_stats', 'emojiyapici_save', 'lingo_used', 'lingo_stats', 'bilnet_score_queue', 'bilnet_meta', 'rk_ilerleme', 'obur_ilerleme', 'patidoku_ilerleme', 'balonlabirenti_ilerleme', 'legomacerasi_ilerleme', 'kodmacerasi_ilerleme', 'satranc_ilerleme', 'boyama_resimler', 'kelimetahmin_stats', 'harftahmin_stats', 'sayilarlaboyama_mozaik', 'minikkodcu_ilerleme'];
    const META = 'bilnet_meta', KUYRUK = 'bilnet_score_queue';   // jeton kaydı kuyruktan ÖNCE yazılır (yukarıdaki sıra)
    const lastGameSave = {};   // key -> son buluta yazılan değer (gereksiz yazımı önler)
    let gsTimer = null;
    let gsWired = false;
    let kayitHazir = false;    // hesabın bulut kayıtları yerele indi; inmeden buluta yazılmaz (boş yerel, buluttakini ezerdi)
    let oturumNo = 0;          // her giriş / çıkışta artar: geç gelen bulut yanıtı sonraki çocuğun üstüne yazılmasın

    // Yereldeki oyun kayıtları kimin: Google uid'i, 'misafir' ya da 'kimse' (çıkış yapıldı; sonra yazılan artık girende silinir).
    // Bu bilgi yoksa (eski sürümden kalan cihaz) yereldeki kayıt girene ait sayılır, eskisi gibi.
    // Depo bütün sekmelerde ORTAKTIR: sahibi değişince öteki sekmeler oturumu bırakır (sahipDegisti).
    const KAYIT_SAHIP = 'bo_kayit_sahip', MISAFIR = 'misafir', KIMSE = 'kimse';
    function yerelOku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function yerelYaz(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }   // depolama kapalı ya da dolu
    // Yereldeki kayıt başkasının mı (depolama kapalıysa bilinmez, "hayır")
    function baskasinin(uid) { const s = yerelOku(KAYIT_SAHIP); return s !== null && s !== uid; }

    // Kasa: hesap bu cihazdan ayrılırken son kazandığı jeton buluta YETİŞMEDİYSE (bağlantı yok, yazım reddedildi) jeton kaydı burada
    // bekler { uid: kayıt }; çocuk geri girince buluttakiyle birleşir. Buluta yetiştiği görülünce silinir (gizlilik sayfası: çıkışta
    // cihazdaki kopya silinir). Yalnız o hesaba uygulanır, ekranda gösterilmez.
    const KASA = 'bo_jeton_kasasi', KASA_EN_COK = 12;
    let onayli = { uid: null, kayit: null };   // bulutta olduğu kesin bilinen son jeton kaydı
    function kasa() { try { return JSON.parse(localStorage.getItem(KASA)) || {}; } catch (e) { return {}; } }
    function kasayaKoy(uid) {
        const m = yerelOku(META);
        if (!m || !uid || uid === MISAFIR || uid === KIMSE) return;
        const k = kasa(), birlesik = BilnetMeta.birlestir(k[uid], m);
        if (onayli.uid === uid && !BilnetMeta.eksik(onayli.kayit, birlesik)) { kasadanSil(uid); return; }
        delete k[uid]; k[uid] = birlesik;                        // en son ayrılan en sonda
        for (const eski of Object.keys(k).slice(0, -KASA_EN_COK)) delete k[eski];
        yerelYaz(KASA, JSON.stringify(k));
    }
    function kasadanSil(uid) {
        const k = kasa();
        if (!k[uid]) return;
        delete k[uid];
        if (Object.keys(k).length) yerelYaz(KASA, JSON.stringify(k));
        else try { localStorage.removeItem(KASA); } catch (e) { /* depolama kapalı */ }
    }
    function bulutOnayladi(uid, kayit) {
        onayli = { uid, kayit };
        if (kasa()[uid] && !BilnetMeta.eksik(kayit, kasa()[uid])) kasadanSil(uid);
    }

    // Yereldeki kayıtlar el değiştirir. ÖNCE sahip yazılır: öteki sekme, silinen kaydı kendi çocuğununki sanıp geri yazmasın.
    function devret(kim) {
        const eski = yerelOku(KAYIT_SAHIP);
        kasayaKoy(eski);
        if (eski !== kim) yerelYaz(KAYIT_SAHIP, KIMSE);
        clearGameSaves();
        yerelYaz(KAYIT_SAHIP, kim);
    }

    let sonKullanici = null;   // Firebase'in bu sekmeye son bildirdiği hesap

    function cloudRef(uid) { return db.ref('users/' + uid + '/progress'); }
    function gameSavesRef(uid) { return db.ref('users/' + uid + '/gameSaves'); }

    // Bulut yazımı başarısız: konsola ayrıntı, kullanıcıya (tekrarsız) kısa uyarı — sessizce yutulmaz
    function cloudFail(what) {
        return (e) => {
            console.error(what + ':', e);
            if (window.HubToast) HubToast.once('Bulut kaydı yapılamadı — ilerlemen şimdilik bu cihazda.');
        };
    }

    // Oyun kayıtlarını buluta yansıt (yalnız değişen anahtarlar; debounced) — yalnız Google
    // Kayıtların sahibi başkasıysa yazılmaz: başka sekmede çıkış yapılınca silinen kayıtlar buluttan da silinmesin.
    function pushGameSaves() {
        if (mode !== 'google' || !currentUser || !kayitHazir || yerelOku(KAYIT_SAHIP) !== currentUser.uid) return;
        const no = oturumNo, uid = currentUser.uid, updates = {}, onceki = {};
        for (const k of GAME_SAVE_KEYS) {
            const v = yerelOku(k);
            const prev = (lastGameSave[k] === undefined) ? null : lastGameSave[k];
            if (k === META ? !BilnetMeta.eksik(prev, v) : v === prev) continue;
            updates[k] = v; onceki[k] = prev; lastGameSave[k] = v;     // null → Firebase anahtarı siler (jeton kaydı hiç silinmez)
        }
        const yaz = (is, anahtarlar) => {
            const fail = (e) => {
                if (no !== oturumNo) { console.error('Oyun kayıtları buluta yazılamadı (oturum kapandı):', e); return; }   // jeton kasada
                for (const k of anahtarlar) if (lastGameSave[k] === updates[k]) lastGameSave[k] = onceki[k];               // sonraki yazım yeniden dener
                cloudFail('Oyun kayıtları buluta yazılamadı')(e);
            };
            try { is().catch(fail); } catch (e) { fail(e); }
        };
        if (updates[META] !== undefined) { const v = updates[META]; yaz(() => jetonYaz(uid, v, no), [META]); }
        const digerleri = Object.keys(updates).filter((k) => k !== META);
        if (digerleri.length) yaz(() => gameSavesRef(uid).update(Object.fromEntries(digerleri.map((k) => [k, updates[k]]))), digerleri);
    }
    // Jeton kaydı buluttakinin üstüne yazılmaz, onunla BİRLEŞTİRİLİR: çocuk başka cihazda da oynamış olabilir (bağlantısı kopan
    // cihazın bekleyen yazımı saatler sonra gider). İşlem (transaction) yoksa düz yazılır; en son görülen bulut kaydı zaten içindedir.
    async function jetonYaz(uid, kayit, no) {
        const dal = db.ref('users/' + uid + '/gameSaves/' + META);
        if (typeof dal.transaction !== 'function') {
            await gameSavesRef(uid).update({ [META]: kayit });
            bulutOnayladi(uid, kayit);
            return;
        }
        const r = await dal.transaction((bulut) => BilnetMeta.birlestir(bulut, kayit), undefined, false);
        if (!r || !r.committed) throw new Error('jeton kaydı işlemi tamamlanmadı');
        bulutOnayladi(uid, r.snapshot.val());
        if (no === oturumNo) buluttanGeldi(r.snapshot.val());
    }
    // Buluttaki jeton kaydı (yazınca ya da başka cihaz değiştirince) yereldekine eklenir; bulutta eksik varsa tamamlanır
    function buluttanGeldi(kayit) {
        if (!kayit || !kayitHazir || baskasinin(currentUser.uid)) return;
        lastGameSave[META] = kayit;
        BilnetMeta.kayitDegisti(kayit);
        // Yalnız kazanılan eksikse cevap yazılır. Gün ve seri için yazılmaz: takvimi farklı iki cihaz açık kaldıkça birbirinin
        // yazdığını düzeltip dururdu. O fark bu cihazın kendi sonraki yazımıyla (puan, çıkış) gider.
        if (BilnetMeta.eksik(kayit, yerelOku(META), false)) scheduleGameSavePush();
    }
    let jetonDali = null;      // başka cihazda kazanılanı canlı dinler
    function jetonuDinle(uid) {
        const no = oturumNo, dal = db.ref('users/' + uid + '/gameSaves/' + META);
        const cb = (snap) => {
            const kayit = snap.val();
            if (no !== oturumNo || !kayit) return;
            bulutOnayladi(uid, kayit);      // dinleyici yalnız sunucudakini bildirir (jetonYaz yerelde önden uygulamaz)
            buluttanGeldi(kayit);
        };
        dal.on('value', cb, (e) => console.warn('Jeton kaydı buluttan dinlenemiyor:', e));
        jetonDali = () => dal.off('value', cb);
    }
    // Tuval'in resimleri buluta gitmez, yalnız bu cihazda durur. Ortak bilgisayarda sonraki çocuğa kalmasın diye
    // GİRİŞTE silinir (sahip kararı, 23 Ara 2026): misafirde her girişte, Google'da başka bir hesap girince.
    // Sayfa yenilemek giriş sayılmaz (resumeGuest); çıkışta silinmez, aynı hesap geri dönünce resimlerini bulur.
    const CIZIM_KEYS = ['tuval_cizimler', 'tuval_ayar', 'tuval_gonderilen'];
    const CIZIM_SAHIP = 'tuval_sahip';
    function cizimleriDevral(sahip) {
        try {
            if (sahip && localStorage.getItem(CIZIM_SAHIP) === sahip) return;
            for (const k of CIZIM_KEYS) localStorage.removeItem(k);
            if (sahip) localStorage.setItem(CIZIM_SAHIP, sahip); else localStorage.removeItem(CIZIM_SAHIP);
        } catch (e) { /* depolama kapalı: saklanan resim de yoktur */ }
    }
    function scheduleGameSavePush() { clearTimeout(gsTimer); gsTimer = setTimeout(pushGameSaves, 1000); }

    // Çıkış/misafir: yerel oyun kayıtlarını temizle (paylaşımlı cihazda başkasının kaydı görünmesin)
    function clearGameSaves() {
        for (const k of GAME_SAVE_KEYS) {
            try { localStorage.removeItem(k); } catch (e) {}
            lastGameSave[k] = null;
        }
        // Çevrim içi oyunlara yazılan ad sonraki çocuğa kalmasın. GAME_SAVE_KEYS'e eklenmez: o liste buluta gider, ad gitmez.
        try { localStorage.removeItem('mp_name'); } catch (e) {}
        // Patidoku'nun yarım tahtaları: yalnız bu cihazda durur (her hamlede değişir), buluta gitmez
        try { localStorage.removeItem('patidoku_yarim'); } catch (e) {}
        // Altın Avı'nda yenilenen sekmenin yarış kaydı (js/games/altin-avi.js): sonraki çocuk öncekinin yerine geçmesin
        try { sessionStorage.removeItem('aa_yaris'); } catch (e) {}
    }

    // Jeton / seri / rozet bellekte de durur (js/bilnet-meta.js): çocuk içeri girince yerelden yeniden okunur
    function jetonuAc(kim) {
        try { BilnetMeta.oturumAc(kim); } catch (e) { console.error('Jeton kaydı okunamadı:', e); }
    }

    // Oyunların localStorage yazımlarını yakala: iframe oyunları (Zindan) parent pencereye
    // 'storage' eventi yollar (anlık); aynı-pencere oyunları + kapanış için visibility/pagehide.
    function wireGameSaveSync() {
        if (gsWired) return;
        gsWired = true;
        window.addEventListener('storage', (e) => {
            if (!e) return;
            if (e.key === KAYIT_SAHIP || e.key === null) sahipDegisti();
            else if (GAME_SAVE_KEYS.indexOf(e.key) !== -1) scheduleGameSavePush();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') pushGameSaves();
            else if (yerelOku(KAYIT_SAHIP) !== null) sahipDegisti();   // dondurulan sekmeye bildirim gelmemiş olabilir
        });
        window.addEventListener('pagehide', pushGameSaves);
    }

    // ── Buluta yaz (debounced) — yalnız Google modunda ──
    function pushProgress(data) {
        if (mode !== 'google' || !currentUser) return;
        clearTimeout(pushTimer);
        pushTimer = setTimeout(() => {
            if (baskasinin(currentUser.uid)) return;       // başka sekmede çıkış yapıldı: sıfırlanan yıldızlar buluta gitmesin
            const fail = cloudFail('İlerleme buluta yazılamadı');
            try { cloudRef(currentUser.uid).set(data).catch(fail); } catch (e) { fail(e); }
        }, 800);
    }

    // ── Google girişinde buluttan yükle; yereli EZ (cloud-only) ──
    // Bulut okuması başarısızsa (izin/ağ) hata YUTULMAZ: fırlatılır → applyGoogle'ın catch'i
    // toast gösterir; boş blob ile sıfırlama/buluta tohumlama yapılmaz (bulut kaydı ezilmez).
    // Dönüş: false → yüklenirken oturum değişti, hiçbir şey yazılmadı.
    async function loadCloudIntoLocal(uid, ayniHesap) {
        const no = oturumNo;
        const gecersiz = () => no !== oturumNo || baskasinin(uid);
        const snap = await cloudRef(uid).once('value');
        if (gecersiz()) return false;
        const val = snap && snap.val();
        if (val) {
            Progress.setSyncHook(null);     // yüklerken buluta geri-yankı yapma
            Progress.replaceAll(val);
            Progress.setSyncHook(pushProgress);
        } else {
            // İlk kez giren hesap → 0'dan başla ve bulutu tohumla
            Progress.setSyncHook(pushProgress);
            Progress.resetAll();            // save → pushProgress → bulut seed
        }

        // ── Oyun-içi kayıtlar (Zindan vb.) ──
        let gsSnap = null;
        try { gsSnap = await gameSavesRef(uid).once('value'); } catch (e) { cloudFail('Oyun kayıtları buluttan okunamadı')(e); }
        if (gecersiz()) return false;
        if (gsSnap) {   // okunamadıysa yereldekiyle devam; bulutta ne olduğu bilinmeden oraya yazılmaz (kayitHazir)
            const gs = gsSnap.val() || {};
            onayli = { uid, kayit: gs[META] };
            for (const k of GAME_SAVE_KEYS) {
                lastGameSave[k] = gs[k] != null ? gs[k] : null;
                let v = gs[k];
                // Jeton kaydı ve puan kuyruğu değiştirilmez, BİRLEŞİR: bu cihazda bağlantısız ya da az önce öteki sekmede kazanılan kalır
                if (k === META) v = BilnetMeta.birlestir(BilnetMeta.birlestir(v, kasa()[uid]), ayniHesap ? yerelOku(k) : null);
                else if (k === KUYRUK && ayniHesap) v = BilnetMeta.kuyrukBirlestir(v, yerelOku(k));
                // Bulutta yok → yereldeki KORUNUR, aşağıdaki yazım buluta taşır (ilk giriş)
                if (v == null) continue;
                // Yereldeki zaten aynı → yazılmaz: o anda öteki sekmede kazanılan jetonun üstüne eskisi binerdi
                if (v === yerelOku(k)) { if (k === META) kasadanSil(uid); continue; }
                // Bulutta var → yereli onunla değiştir (kaldığı yerden / başka cihazdan devam)
                if (!yerelYaz(k, v)) lastGameSave[k] = yerelOku(k);   // depolama dolu: eski yerel, buluta geri yazılmasın
                else if (k === META) kasadanSil(uid);
            }
            kayitHazir = true;
        }
        jetonuAc(uid);
        if (kayitHazir) jetonuDinle(uid);
        scheduleGameSavePush();
        return true;
    }

    // Bu sekme artık kimsenin adına buluta yazmaz (çıkış, hesap değişimi, başka sekmede çıkış)
    function oturumuBirak() {
        oturumNo++;
        mode = null; currentUser = null;
        kayitHazir = false;
        clearTimeout(pushTimer);            // bekleyen yıldız yazımı sonraki hesaba gitmesin
        pushTimer = null;
        Progress.setSyncHook(null);
        if (jetonDali) { jetonDali(); jetonDali = null; }
        try { BilnetMeta.oturumKapat(); } catch (e) { console.error('Jeton oturumu kapatılamadı:', e); }
    }

    // Çocuğun açık bıraktığı her şey kapanır. Oyun hub'a dönüşün kendi yolundan (online ya da hâlâ inen oyun, tam ekran, kaydırma
    // kilidi de): arkada süren oyun sonraki çocuğun kaydına puan yazmasın. Açık <dialog> görünmese de bütün sayfayı kilitler:
    // giriş ekranının düğmeleri basılmazdı.
    function acikKalaniKapat() {
        const oyun = $('game-container');
        try {
            if (oyun && !oyun.classList.contains('hidden')) App.navigateToHub(); else GameEngine.destroy();
        } catch (e) { console.error('Açık oyun kapatılamadı:', e); }
        delete document.body.dataset.activeGame;
        document.querySelectorAll('dialog[open]').forEach((p) => Dialog.close(p));
    }

    // Çocuk dışarıda: açık oyun ve pencereler kapanır, giriş ekranı gelir
    function disari() {
        oturumuBirak();
        acikKalaniKapat();
        renderAdminLink(null);
        showLoginScreen();
    }

    // Başka sekmede çıkış yapıldı ya da başkası girdi. Firebase bunu bu sekmeye saniyeler sonra bildirir (arka sekmede daha geç);
    // beklenirse bu sekme o arada yeni çocuğun kaydına yazar. Oturum hemen bırakılır, bildirim gelince yeni hesapla açılır.
    function sahipDegisti() {
        const kim = yerelOku(KAYIT_SAHIP);
        if (mode) {
            if (kim === (mode === 'guest' ? MISAFIR : currentUser.uid)) return;
            try { sessionStorage.removeItem(GUEST_KEY); } catch (e) { /* depolama kapalı */ }
            if (currentUser && onayli.uid === currentUser.uid) bulutOnayladi(onayli.uid, onayli.kayit);   // öteki sekme bilmeden kasaya koymuş olabilir
            disari();
        } else if (sonKullanici && kim === sonKullanici.uid) applyGoogle(sonKullanici);   // hesap geri geldi, Firebase bunu yeniden bildirmez
    }

    function applyGoogle(user) {
        const oncekiVardi = mode !== null;  // Firebase öteki sekmedeki girişi, sahip değişikliğinden önce bildirebilir
        oturumuBirak();
        if (oncekiVardi) acikKalaniKapat();
        mode = 'google';
        currentUser = user;
        try { sessionStorage.removeItem(GUEST_KEY); } catch (e) {}
        // Yerelde başka bir çocuğun kaydı kaldıysa (misafir sekmeyi kapattı, oturum kendiliğinden düştü) hesaba karışmasın
        const sahip = yerelOku(KAYIT_SAHIP);
        if (sahip && sahip !== user.uid) devret(user.uid); else yerelYaz(KAYIT_SAHIP, user.uid);
        if (sahip === user.uid) BilnetMeta.onizle();
        cizimleriDevral(user.uid);
        hideLoginScreen();
        loadCloudIntoLocal(user.uid, sahip === user.uid).then((tamam) => {
            if (!tamam) return;
            renderUserChip(user);
            if (onReady) onReady();
        }).catch((e) => {
            console.error('Google oturumu açılırken hata:', e);
            if (window.HubToast) HubToast.show('Giriş tamamlanamadı — sayfayı yenilemeyi dene.');
        });
    }

    function applyGuest() {
        oturumuBirak();
        mode = 'guest';
        devret(MISAFIR);                    // misafir: oyun kayıtları da efemer
        Progress.resetAll();                // her misafir girişinde 0 yıldız
        jetonuAc(MISAFIR);
        cizimleriDevral(null);              // önceki çocuğun resimleri görünmesin
        try { sessionStorage.setItem(GUEST_KEY, '1'); } catch (e) {}
        hideLoginScreen();
        renderUserChip(null);
        if (onReady) onReady();
    }

    function resumeGuest() {
        // Bu arada yereldeki kayıt bir hesabın olduysa misafir onu sürdüremez: yeni misafir
        if (baskasinin(MISAFIR)) { applyGuest(); return; }
        // Aynı sekme oturumunda yenileme: sıfırlama YAPMA (oturum içi yıldızlar korunur)
        oturumuBirak();
        mode = 'guest';
        yerelYaz(KAYIT_SAHIP, MISAFIR);
        jetonuAc(MISAFIR);
        hideLoginScreen();
        renderUserChip(null);
        if (onReady) onReady();
    }

    // secenek.oyunBaglantisi: sayfa bir oyunun kendi bağlantısıyla mı açıldı? Öyleyse, açık Google oturumu yoksa giriş ekranı
    // SORULMAZ: çocuk yeni misafir olarak doğrudan oyuna girer (öğretmenin öğrenciye gönderdiği bağlantı).
    function init(readyCb, secenek) {
        onReady = readyCb;
        if (secenek && secenek.oyunBaglantisi) oyunBaglantisi = secenek.oyunBaglantisi;
        wireButtons();
        wireGameSaveSync();
        if (!auth) {
            // Firebase yok: giriş ekranı anlamsız → anında misafir. Aynı sekmede yenileme
            // oturum içi yıldızları korur (resumeGuest); ilk açılış temiz misafir (applyGuest).
            console.warn('Auth: Firebase yok — misafir modunda devam ediliyor (tek kişilik oyunlar açık).');
            let isGuest = false;
            try { isGuest = sessionStorage.getItem(GUEST_KEY) === '1'; } catch (e) {}
            if (isGuest) resumeGuest(); else applyGuest();
            return;
        }
        auth.onAuthStateChanged((user) => {
            const ilk = ilkHaber;
            ilkHaber = false;
            if (user && !user.isAnonymous) hesapGirdi(user);
            else {
                sonKullanici = null;
                let isGuest = false;
                try { isGuest = sessionStorage.getItem(GUEST_KEY) === '1'; } catch (e) {}
                // Misafir zaten içerideyse geç gelen "çıktı" haberi açık oyununu kapatmasın
                if (isGuest) { if (mode !== 'guest' || baskasinin(MISAFIR)) resumeGuest(); return; }
                // "Misafir Olarak Oyna"ya basmakla AYNI yol: önceki çocuğun kaydı silinir. Yalnız açılışta: çıkış yapan
                // ya da oturumu düşen çocuk, adres hâlâ oyunu gösterse de giriş ekranını görür.
                if (ilk && oyunBaglantisi()) { applyGuest(); return; }
                disari();                   // başka sekmede çıkış yapıldı ya da oturum düştü
            }
        });
    }
    function hesapGirdi(user) {
        sonKullanici = user;
        // Token yenilemesi vb. → aynı kullanıcıysa yeniden yükleme yapma
        // (oyun ortasında yerel ilerlemeyi ezmemek için kritik)
        if (mode === 'google' && currentUser && currentUser.uid === user.uid) return;
        applyGoogle(user);
    }

    // ── UI ──
    function $(id) { return document.getElementById(id); }

    function wireButtons() {
        if (wired) return;
        wired = true;
        $('login-google') && $('login-google').addEventListener('click', signInGoogle);
        $('login-guest') && $('login-guest').addEventListener('click', applyGuest);
    }

    function showLoginScreen() {
        hideError();
        $('login-screen') && $('login-screen').classList.remove('hidden');
        $('splash-screen') && $('splash-screen').classList.add('hidden');
        $('app') && $('app').classList.add('hidden');
        if (!auth) {
            // Çevrimdışı (misafir çıkış yaptı): Google düğmesi işe yaramaz → kapalı + açıklama
            const g = $('login-google');
            if (g) g.disabled = true;
            showError({ code: 'auth/sdk-missing' });
        }
    }
    function hideLoginScreen() {
        $('login-screen') && $('login-screen').classList.add('hidden');
    }

    function signInGoogle() {
        hideError();
        if (!auth) { showError({ code: 'auth/sdk-missing' }); return; }
        const btn = $('login-google');
        if (btn) btn.disabled = true;
        auth.signInWithPopup(provider)
            .then((r) => { if (r && r.user) hesapGirdi(r.user); })   // hesap bu sekmede zaten açıksa Firebase değişiklik bildirmez
            .catch((err) => {
                const code = err && err.code;
                if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
                    // kullanıcı vazgeçti — sessiz
                } else {
                    showError(err);
                }
            })
            .finally(() => { if (btn) btn.disabled = false; });
        // başarı → onAuthStateChanged ya da yukarıdaki .then (hangisi önceyse) → applyGoogle
    }

    function signOut() {
        try { sessionStorage.removeItem(GUEST_KEY); } catch (e) {}
        pushGameSaves();                    // son saniyede kazanılan jeton / bölüm hesapta kalsın
        const wasGoogle = (mode === 'google');
        oturumuBirak();
        devret(KIMSE);                      // paylaşımlı cihaz: oyun kayıtlarını temizle
        Progress.resetAll();
        renderAdminLink(null);
        if (wasGoogle && auth) {
            // başarı → onAuthStateChanged(null) → showLoginScreen; hata → yine giriş ekranına düş
            auth.signOut().catch((e) => { console.error('Çıkış yapılamadı:', e); showLoginScreen(); });
        } else {
            showLoginScreen();
        }
    }

    // SVG ikon yardımcısı (innerHTML yok → güvenli)
    function svgIcon(d) {
        const ns = 'http://www.w3.org/2000/svg';
        const s = document.createElementNS(ns, 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('fill', 'currentColor');
        s.setAttribute('aria-hidden', 'true');
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        s.appendChild(p);
        return s;
    }

    // ── Hesap menüsü (aç/kapa) — mobilde de çıkış erişilebilir olsun diye ──
    // Modal OLMAYAN <dialog>: Dialog.open(menu, { modal:false }) (js/dialog.js, B3) — perde yok, arka plan
    // inert değil; Escape, menü + düğme dışına tık ve odak kaçışı (WCAG 1.4.13) kapatır, odak düğmeye döner.
    // Odak açılışta düğmede kalır (initialFocus:null): Enter-Enter ile kazara "Çıkış yap" olmasın.
    function closeMenu() {
        const menu = document.querySelector('#user-chip .user-menu');
        if (menu && Dialog.isOpen(menu)) Dialog.close(menu);
    }
    function toggleMenu(e) {
        e.stopPropagation();
        const menu = document.querySelector('#user-chip .user-menu');
        const tog = document.querySelector('#user-chip .user-toggle');
        if (!menu) return;
        if (Dialog.isOpen(menu)) { Dialog.close(menu); return; }
        if (tog) {
            tog.setAttribute('aria-expanded', 'true');
            tog.focus({ preventScroll: true });      // Safari basılan düğmeye odak vermez: odak menüye, "Çıkış yap"a geçerdi
        }
        Dialog.open(menu, {
            modal: false,
            initialFocus: null,
            returnFocus: tog,
            onClose: () => { if (tog) tog.setAttribute('aria-expanded', 'false'); },
        });
    }

    // Yönetici hesabı mı? (js/firebase-config.js ADMIN_EMAIL — admin.js ile aynı sabit)
    function isAdmin() {
        return !!(currentUser && currentUser.email && currentUser.email === ADMIN_EMAIL);
    }

    // Üst bardaki "Yönetim Paneli" bağlantısı yalnız yönetici oturumunda DOM'da bulunur;
    // diğer herkes için hiç eklenmez (eskiden statik HTML'de herkese görünüyordu).
    function renderAdminLink(user) {
        const existing = $('btn-admin');
        if (existing) existing.remove();
        if (!user || !isAdmin()) return;
        const chip = $('user-chip');
        if (!chip || !chip.parentNode) return;
        const a = document.createElement('a');
        a.id = 'btn-admin';
        a.className = 'top-btn admin-btn';
        a.href = 'admin.html';
        a.title = 'Yönetim Paneli';
        a.setAttribute('aria-label', 'Yönetim paneli');
        a.appendChild(svgIcon('M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z'));
        chip.parentNode.insertBefore(a, chip);
    }

    function renderUserChip(user) {
        renderAdminLink(user);
        const chip = $('user-chip');
        if (!chip) return;
        closeMenu();
        while (chip.firstChild) chip.removeChild(chip.firstChild);

        // Tek kompakt buton (avatar / kişi ikonu) → tıklayınca menü
        const tog = document.createElement('button');
        tog.className = 'user-toggle';
        tog.type = 'button';
        tog.title = user ? (user.displayName || 'Hesap') : 'Misafir';
        tog.setAttribute('aria-haspopup', 'true');
        tog.setAttribute('aria-expanded', 'false');
        tog.setAttribute('aria-label', 'Hesap menüsü');
        if (user && user.photoURL) {
            const img = document.createElement('img');
            img.className = 'user-avatar';
            img.src = user.photoURL;
            img.alt = '';
            img.referrerPolicy = 'no-referrer';   // Google foto bazen referrer'la 403 verir
            tog.appendChild(img);
        } else {
            const ik = document.createElement('img');   // hazır ikon seti (data/icons.json)
            ik.className = 'user-ikon';
            ik.src = 'assets/images/ui/kullanici.svg';
            ik.alt = '';
            ik.width = 28; ik.height = 28;
            ik.draggable = false;
            tog.appendChild(ik);
        }
        tog.addEventListener('click', toggleMenu);
        chip.appendChild(tog);

        // Açılır menü: ad (+ e-posta) + Çıkış yap — <dialog> (modal değil; bkz. toggleMenu)
        const menu = document.createElement('dialog');
        menu.className = 'user-menu';
        menu.setAttribute('aria-label', 'Hesap menüsü');
        const nm = document.createElement('div');
        nm.className = 'user-menu-name';
        nm.textContent = user ? (user.displayName || 'Oyuncu') : 'Misafir';
        menu.appendChild(nm);
        if (user && user.email) {
            const em = document.createElement('div');
            em.className = 'user-menu-email';
            em.textContent = user.email;
            menu.appendChild(em);
        } else if (!user) {
            const hint = document.createElement('div');
            hint.className = 'user-menu-email';
            hint.textContent = 'Kayıt tutulmuyor';
            menu.appendChild(hint);
        }
        const out = document.createElement('button');
        out.className = 'user-menu-signout';
        out.type = 'button';
        out.appendChild(svgIcon('M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z'));
        const sl = document.createElement('span');
        sl.textContent = 'Çıkış yap';
        out.appendChild(sl);
        out.addEventListener('click', () => { closeMenu(); signOut(); });
        menu.appendChild(out);
        chip.appendChild(menu);
    }

    // ── Hata gösterimi ──
    function showError(err) {
        const box = $('login-error');
        if (!box) return;
        let msg = 'Giriş yapılamadı. Lütfen tekrar dene.';
        const code = err && err.code;
        if (code === 'auth/network-request-failed') msg = 'İnternet bağlantısı yok gibi görünüyor. Tekrar dene.';
        else if (code === 'auth/popup-blocked') msg = 'Açılır pencere engellendi. Tarayıcı iznini verip tekrar dene.';
        else if (code === 'auth/unauthorized-domain') msg = 'Bu site Google girişine henüz yetkili değil (yöneticiye bildir).';
        else if (code === 'auth/sdk-missing') msg = 'Çevrimdışısın — Google girişi şu an kullanılamıyor. Misafir olarak oynayabilirsin.';
        box.textContent = msg;
        box.classList.remove('hidden');
    }
    function hideError() {
        const box = $('login-error');
        if (box) { box.textContent = ''; box.classList.add('hidden'); }
    }

    return {
        init,
        signOut,
        getMode: () => mode,
        isGuest: () => mode === 'guest',
        isAdmin,
        getUser: () => currentUser,
        flushGameSaves: pushGameSaves,   // app.js oyundan çıkışta çağırır
    };
})();
