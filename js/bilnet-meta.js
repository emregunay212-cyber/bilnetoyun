/* global Dialog */   /* js/dialog.js (B3) — eslint.config.js hubCoreGlobals listesine eklenene kadar (config-protection hook) */
/* ============================================
   BİLNET META KATMAN v1 (EGITSEL-OYUN-PLANI §3.1-3.2 + §6)
   Jeton sistemi + günlük giriş serisi + eğitsel profil paneli.

   MİMARİ KARARI (Firestore ↔ RTDB): Ana doküman §6.2 Firestore şeması önerir;
   portal RTDB kullanır. v1 İSTEMCİ-TARAFI çalışır ve mevcut gameSaves bulut
   senkronundan (js/auth.js) yararlanır — yeni veritabanı kuralı/deploy
   GEREKTİRMEZ. Oyunlar skorları bilnet_score_queue'ya yazar (BilnetBridge);
   bu modül kuyruğu okuyup jetona çevirir. Sınıf ligi/turnuva (v2) RTDB'ye
   sunucu-doğrulamalı yazım isteyecek — o aşamada database.rules.json güncellenir.

   Kurallar (§3.1-3.2):
   - jeton = floor(skor / 100), GÜNLÜK TAVAN 50 (oyun kazancı)
   - Günlük ilk giriş +5; seri bonusu: 3 gün +10, 5 gün +15, 7 gün +25
   - Seri kırılınca suçlayıcı dil YOK ("Yeni seri başlat!")

   KAYIT KURALLARI (site birkaç sekmede, hesap birkaç cihazda açık olabilir; test tests/jeton-sekmeler.spec.js):
   - Kayda yalnız içeride çocuk olan ve yereldeki kaydın sahibi olan sekme dokunur (benim()). Giriş ekranındaki
     ya da başka çocuğun sekmesi puan kuyruğunu görse de saymaz.
   - Her yazımdan önce yereldeki kayıt okunur (tazele); aynı çocuğun iki kaydı birlestir ile tek kayda iner.
     Jeton, seri ve rozet hiçbir birleşmede azalmaz.
   - Cihazların takvimi birkaç gün farklı olabilir (TAKVIM_FARKI): ileri tarihli giriş seriyi kırmaz, yeni giriş de sayılmaz.
   ============================================ */

const BilnetMeta = (() => {
    const META_KEY = 'bilnet_meta';
    const QUEUE_KEY = 'bilnet_score_queue';
    const SAHIP_KEY = 'bo_kayit_sahip';   // js/auth.js yazar: yereldeki kayıtlar kimin (hesabın uid'i ya da 'misafir')
    const MISAFIR = 'misafir';
    const KUYRUK_EN_COK = 50;             // oyunlar da kuyrukta en çok bu kadar kayıt tutar
    const DAILY_CAP = 50;
    const LOGIN_BONUS = 5;
    const STREAK_BONUS = { 3: 10, 5: 15, 7: 25 };
    const TAKVIM_FARKI = 7;               // başka cihazın takvimi bu kadar gün ileride olabilir (saat dilimi, gece yarısı, yanlış ayar)

    // Eğitsel oyunların kalıcı istatistik anahtarları (profil panelinde gösterilir)
    // Kayıt alanları sayı olmalı; bozuk/metin değer 0 sayılır (kayıt kullanıcı denetiminde)
    const n = (v) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0; };
    const GAME_STATS = [
        { key: 'bilgimadenci_stats',  name: 'Bilgi Madencisi',    icon: '⛏️', line: s => `${n(s.correct)} doğru işlem` },
        { key: 'matpatlatma_stats',   name: 'Matematik Patlatma', icon: '🍿', line: s => `${n(s.chains)} zincir · en uzun ${n(s.longest)} tane` },
        { key: 'kelimebalonu_stats',  name: 'Kelime Balonu',      icon: '🎈', line: s => `${n(s.words)} İngilizce kelime` },
        { key: 'bilfethet_stats',     name: 'Bil ve Fethet',      icon: '🌍', line: s => `${n(s.conquests)} tam fetih · ${n(s.correct)} doğru` },
        { key: 'kelimemadeni_stats',  name: 'Kelime Madeni 3D',   icon: '💎', line: s => `${n(s.solved)} kelime sorusu çözüldü` },
    ];

    const bos = () => ({ coins: 0, dayKey: '', coinsToday: 0, streak: 0, bestStreak: 0, lastDay: '', lastTs: 0,
              badges: [], matPoints: 0, seenGames: [] });
    let M = bos();
    let oturum = null;       // bu sekmede içeride olan (uid ya da 'misafir'); null: giriş ekranı, kayıt iniyor, başka sekme devraldı

    /* ── ROZET KATALOĞU (meta v2 — EGITSEL-OYUN-PLANI §3.3) ── */
    const MAT_GAMES = ['bilgi-madencisi', 'matematik-patlatma', 'matematik-kafe'];
    const BADGES = [
        { id: 'ilk-adim',     e: '🥇', ad: 'İlk Adım',          k: 'İlk oyununu tamamla',
          test: () => M.seenGames.length >= 1 },
        { id: 'seri-ustasi',  e: '🔥', ad: 'Seri Ustası',       k: '7 günlük giriş serisi',
          test: () => M.bestStreak >= 7 },
        { id: 'mat-kasifi',   e: '🧮', ad: 'Matematik Kâşifi',  k: 'Matematik oyunlarında 1000 toplam puan',
          test: () => M.matPoints >= 1000 },
        { id: 'kelime-avcisi',e: '📚', ad: 'Kelime Avcısı',     k: '100 kelime eşleştir/öğren',
          test: () => {
              let n = 0;
              try { n += (JSON.parse(localStorage.getItem('kelimebalonu_stats') || '{}').words || 0); } catch (e) {}
              try { n += (JSON.parse(localStorage.getItem('kelimemadeni_stats') || '{}').solved || 0); } catch (e) {}
              return n >= 100;
          } },
        { id: 'genc-bilimci', e: '🔬', ad: 'Genç Bilimci',      k: "Bilim Dedektifi'nde 10 vaka çöz",
          test: () => { try { return (JSON.parse(localStorage.getItem('bilimdedektifi_stats') || '{}').cases || 0) >= 10; } catch (e) { return false; } } },
        { id: 'zirve-fatihi', e: '🏔️', ad: 'Zirve Fatihi',      k: 'Bir oyunda Zirve seviyesinde skor yap',
          test: () => ['bilgimadenci_stats', 'matpatlatma_stats', 'kelimebalonu_stats', 'matkafe_stats']
              .some(k => { try { const s = JSON.parse(localStorage.getItem(k) || '{}'); return s.best && (s.best[4] || 0) > 0; } catch (e) { return false; } }) },
        { id: 'nisanci',      e: '🎯', ad: 'Keskin Nişancı',    k: 'Bir oturumda %100 doğruluk (en az 10 soru)',
          test: null /* kuyruk kaydından işaretlenir */ },
        { id: 'koleksiyoncu', e: '🌟', ad: 'Koleksiyoncu',      k: '5 farklı oyunda skor kaydet',
          test: () => M.seenGames.length >= 5 },
        { id: 'sezon-kahramani', e: '🏅', ad: 'Sezon Kahramanı', k: "Bilgi Takımı'nda kampın tamamını kur",
          test: () => { try { return (JSON.parse(localStorage.getItem('bilgitakimi_stats') || '{}').seasonsCompleted || 0) >= 1; } catch (e) { return false; } } },
    ];
    function awardBadge(id){
        if (M.badges.includes(id)) return;
        const b = BADGES.find(x => x.id === id);
        if (!b) return;
        M.badges.push(id);
        save();
        toast(ROZET, `Rozet kazandın: ${b.ad}!`);
    }
    function checkBadges(){
        for (const b of BADGES){
            if (M.badges.includes(b.id) || !b.test) continue;
            try { if (b.test()) awardBadge(b.id); } catch (e) {}
        }
    }

    function todayKey(d) {
        const x = d || new Date();
        return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    }
    function yesterdayKey() {
        const d = new Date(); d.setDate(d.getDate() - 1);
        return todayKey(d);
    }
    function oku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    // Kayıt metni → kayıt. Hep boştan başlar; bozuk kayıt ve türü yanlış alan (elle bozulmuş) sayılmaz.
    function coz(metin) {
        const ilk = bos();
        let m = bos();
        try { Object.assign(m, JSON.parse(metin)); } catch (e) { m = bos(); }
        for (const a in ilk) {
            if (typeof m[a] !== typeof ilk[a] || Array.isArray(m[a]) !== Array.isArray(ilk[a])) m[a] = ilk[a];
        }
        return m;
    }
    const benim = () => oturum !== null && oku(SAHIP_KEY) === oturum;

    // Aynı çocuğun iki kaydı (iki sekme, iki cihaz, bağlantısız oynanan) → tek kayıt.
    // Jetonlar toplanmaz (ortak geçmiş iki kez sayılırdı): çok olanı temel alınır, onun saymadığı puanlar kuyruktan eklenir
    // (lastTs temelden gelir). Rozetler ve oynanan oyunlar birleşir. Seri, girilen günlerin birleşimidir.
    const gunNo = (k) => Math.round(Date.parse(k + 'T00:00:00Z') / 864e5);
    function birlesim(a, b) {
        const fark = b.coins - a.coins || (gunNo(b.lastDay) || 0) - (gunNo(a.lastDay) || 0) || b.lastTs - a.lastTs;
        const [t, o] = fark > 0 ? [b, a] : [a, b];
        const y = { ...t, badges: [...new Set([...t.badges, ...o.badges])], seenGames: [...new Set([...t.seenGames, ...o.seenGames])],
            matPoints: Math.max(t.matPoints, o.matPoints), bestStreak: Math.max(t.bestStreak, o.bestStreak) };
        const T = gunNo(t.lastDay), O = gunNo(o.lastDay), bugun = gunNo(todayKey());
        const obur = () => { y.lastDay = o.lastDay; y.streak = o.streak; return y; };
        if (!(O <= bugun + TAKVIM_FARKI)) return y;          // giriş günü yok ya da takvimi çok ileri bir cihazdan: öbürünün günü geçerli
        if (!(T <= bugun + TAKVIM_FARKI)) return obur();
        const ilkT = T - t.streak + 1, ilkO = O - o.streak + 1;
        if (ilkT <= O + 1 && ilkO <= T + 1) y.streak = Math.max(T, O) - Math.min(ilkT, ilkO) + 1;
        else if (Math.max(T, O) > bugun) return O < T ? obur() : y;   // takvimi ileri cihaz seriyi kırılmış sanıp baştan başlatmış
        else if (O > T) y.streak = o.streak;
        if (O > T) { y.lastDay = o.lastDay; y.coins += girisJetonu(y.streak); }   // o günün giriş jetonu temelde yoktu
        y.bestStreak = Math.max(y.bestStreak, y.streak);
        return y;
    }
    // Metinle çalışan hâli (js/auth.js: buluttaki, yereldeki, kasadaki). İkisi de yoksa null.
    function birlestir(a, b) {
        if (a == null || b == null) return a ?? b ?? null;
        return JSON.stringify(birlesim(coz(a), coz(b)));
    }
    /** `eski` kayıtta, `yeni` kayıttaki bir şey eksik mi (biçim ya da sıra farkı eksik sayılmaz).
        gunler false: yalnız kazanılanlara bakılır (jeton, rozet, rekor), cihazın takvimine bağlı alanlara bakılmaz */
    function eksik(eski, yeni, gunler = true) {
        const e = coz(eski), b = birlesim(e, coz(yeni));
        if (!gunler) for (const a of ['dayKey', 'coinsToday', 'streak', 'lastDay', 'lastTs']) b[a] = e[a];
        return JSON.stringify(b) !== JSON.stringify(e);
    }
    function kuyrukBirlestir(a, b) {
        if (a == null || b == null) return a ?? b ?? null;
        const gor = new Set();
        const hepsi = [...kuyruk(a), ...kuyruk(b)].filter((r) => { const k = r && r.ts + '|' + r.gameId; return r && r.ts && !gor.has(k) && gor.add(k); });
        return JSON.stringify(hepsi.sort((x, y) => x.ts - y.ts).slice(-KUYRUK_EN_COK));
    }
    function kuyruk(metin) {
        try { const q = JSON.parse(metin); return Array.isArray(q) ? q : []; } catch (e) { return []; }
    }
    // Yazmadan önce: yereldeki kaydı başka sekme ya da buluttan inen yanıt yenilemiş olabilir. Hesapta bellek daha doluysa o da
    // korunur (eski sürümü açık kalmış bir sekme üstüne yazmış olabilir). Misafirde yalnız yereldeki geçerli: yeni misafir sıfırdan başlar.
    function tazele() {
        const y = coz(oku(META_KEY));
        M = oturum === MISAFIR ? y : birlesim(y, M);
    }
    // Hemen yazar: bekleyen bir yazım, araya giren çıkış / girişten sonra eski çocuğun jetonunu geri koyardı
    function save() {
        try { localStorage.setItem(META_KEY, JSON.stringify(M)); } catch (e) {}
    }
    function rollDay() {
        const t = todayKey();
        if (M.dayKey !== t) { M.dayKey = t; M.coinsToday = 0; }
    }

    // ── Günlük giriş + seri (§3.2) ──
    function girisJetonu(seri) { return LOGIN_BONUS + (STREAK_BONUS[seri] || 0); }
    function dailyLogin() {
        const t = todayKey(), ileride = gunNo(M.lastDay) - gunNo(t);
        if (ileride >= 0 && ileride <= TAKVIM_FARKI) return;   // bugün girilmiş ya da takvimi ileri bir cihazda o gün sayılmış
        const cokIleri = ileride > TAKVIM_FARKI;               // o günün ne zaman olduğu bilinmez: seri uzamaz ama kırılmaz da
        const wasYesterday = M.lastDay === yesterdayKey();
        const broke = M.lastDay && !wasYesterday && M.streak > 0;
        M.streak = wasYesterday ? M.streak + 1 : cokIleri ? Math.max(M.streak, 1) : 1;
        if (M.streak > M.bestStreak) M.bestStreak = M.streak;
        M.lastDay = t;
        const jeton = cokIleri ? LOGIN_BONUS : girisJetonu(M.streak);
        let msg = `Günaydın! Günlük giriş +${jeton} jeton`;
        if (cokIleri) { /* seri sözü yok */ }
        else if (STREAK_BONUS[M.streak]) msg = `${M.streak} günlük seri! +${jeton} jeton`;
        else if (M.streak > 1) msg = `Seri ${M.streak}. gün! +${jeton} jeton`;
        else if (broke) msg = `Yeni seri başlat! +${jeton} jeton`;   // suçlayıcı dil yok
        M.coins += jeton;         // giriş bonusu tavandan bağımsız (sınırlı zaten)
        save();
        toast(JETON, msg);
        checkBadges();            // seri rozeti (7 gün) burada düşebilir
    }

    // ── Skor kuyruğu → jeton (§3.1: floor(skor/100), günlük tavan 50) ──
    function processQueue() {
        if (!benim()) return;
        tazele();
        rollDay();
        let earned = 0, capped = false, yeni = false;
        for (const rec of kuyruk(oku(QUEUE_KEY))) {
            if (!rec || !rec.ts || rec.ts <= M.lastTs) continue;
            yeni = true;
            M.lastTs = Math.max(M.lastTs, rec.ts);
            // rozet ham verileri (v2): oynanan oyunlar, matematik puanı, keskin nişancı
            if (rec.gameId && !M.seenGames.includes(rec.gameId)) M.seenGames.push(rec.gameId);
            if (MAT_GAMES.includes(rec.gameId)) M.matPoints += (rec.score || 0);
            const st = rec.stats || {};
            if ((st.correct || 0) >= 10 && (st.wrong || 0) === 0) awardBadge('nisanci');
            let j = Math.floor((rec.score || 0) / 100);
            if (j <= 0) continue;
            const room = DAILY_CAP - M.coinsToday;
            if (room <= 0) { capped = true; continue; }
            if (j > room) { j = room; capped = true; }
            M.coins += j; M.coinsToday += j; earned += j;
        }
        checkBadges();
        if (yeni) save();         // jeton getirmeyen puan da sayıldı: yazılmazsa sonraki okumada matPoints yine artardı
        if (earned > 0) toast(JETON, `+${earned} jeton kazandın!` + (capped ? ' Günlük tavan doldu, yarın yine kazan!' : ''));
        refreshChip();
    }

    // ── UI ──
    function refreshChip() {
        const el = document.getElementById('total-coins');
        if (el) el.textContent = M.coins;
        // Erişilebilir ad görünen sayıyı içersin (WCAG 2.5.3): "12 jeton — ilerleme panelini aç"
        const chip = document.getElementById('coin-counter');
        if (chip) chip.setAttribute('aria-label', M.coins + ' jeton — ilerleme panelini aç');
    }
    // Bildirimin simgesi üst çubuktakiyle aynı hazır resimdir (data/icons.json), emoji değil
    const JETON = 'assets/images/ui/jeton.svg', ROZET = 'assets/images/ui/yildiz.svg';
    let toastT = null;
    function toast(ikon, msg) {
        const t = document.getElementById('meta-toast');
        if (!t) return;
        const r = document.createElement('img');
        r.src = ikon; r.alt = ''; r.width = 22; r.height = 22; r.draggable = false;
        const y = document.createElement('span');
        y.textContent = msg;
        t.replaceChildren(r, y);
        t.classList.add('show');
        clearTimeout(toastT);
        toastT = setTimeout(() => t.classList.remove('show'), 3200);
    }
    // evt: jeton çipini etkinleştiren olay (bindActivate) — klavyeyle açılan panel animasyonsuz (B3 görev 4)
    function openPanel(evt) {
        const ov = document.getElementById('meta-panel');
        if (!ov) return;
        document.getElementById('mp-coins').textContent = M.coins;
        document.getElementById('mp-today').textContent = M.coinsToday + ' / ' + DAILY_CAP;
        document.getElementById('mp-streak').textContent = M.streak + ' gün' + (M.bestStreak > M.streak ? ` (rekor ${M.bestStreak})` : '');
        // eğitsel oyun istatistikleri
        const list = document.getElementById('mp-games');
        list.innerHTML = '';
        for (const g of GAME_STATS) {
            let s = null;
            try { s = JSON.parse(localStorage.getItem(g.key) || 'null'); } catch (e) {}
            if (!s) continue;
            const best = s.best ? Math.max(...Object.values(s.best).map(Number)) : 0;
            const row = document.createElement('div');
            row.className = 'mp-row';
            // Güvenlik: s.* localStorage/bulut kaydından gelir (kullanıcı yazabilir) → HTML'e değil textContent'e
            const ic = document.createElement('span'); ic.className = 'mp-ic'; ic.textContent = g.icon;
            const nm = document.createElement('span'); nm.className = 'mp-nm'; nm.textContent = g.name;
            const ln = document.createElement('span'); ln.className = 'mp-ln'; ln.textContent = g.line(s) + (best ? ` · rekor ${best}` : '');
            row.append(ic, nm, ln);
            list.appendChild(row);
        }
        if (!list.children.length) list.innerHTML = '<div class="mp-row mp-empty">Eğitsel oyunları oynadıkça istatistiklerin burada birikecek! 🎓</div>';
        // rozetler (v2)
        const bl = document.getElementById('mp-badges');
        if (bl) {
            bl.innerHTML = BADGES.map(b => {
                const on = M.badges.includes(b.id);
                return `<div class="meta-badge${on ? ' on' : ''}" title="${b.k}"><span>${on ? b.e : '🔒'}</span><small>${b.ad}</small></div>`;
            }).join('');
        }
        // <dialog> (js/dialog.js, B3): odak "Kapat"a, Escape / perdeye tık kapatır, arka plan inert,
        // kapanınca odak jeton çipine döner. Burada özel Escape/odak kodu YOK.
        Dialog.open(ov, {
            initialFocus: '#mp-close',
            returnFocus: '#coin-counter',
            animate: !Dialog.fromKeyboard(evt),
        });
    }
    function closePanel() {
        const ov = document.getElementById('meta-panel');
        if (ov) Dialog.close(ov);
    }

    // js/auth.js: çocuk içeri girdi, kaydı yerelde (kim: hesabın uid'i ya da 'misafir') → günlük giriş ve bekleyen puanlar sayılır
    function oturumAc(kim) {
        oturum = kim;
        M = coz(oku(META_KEY));   // bellekte önceki çocuğun jetonu kalmaz
        dailyLogin();
        processQueue();
        refreshChip();
    }
    // js/auth.js: aynı hesap yeniden açılıyor, bulut henüz inmedi → bu cihazdaki kaydı gösterilir (yalnız okunur, sayılmaz)
    function onizle() {
        M = coz(oku(META_KEY));
        refreshChip();
    }
    // js/auth.js: çıkış, hesap değişimi ya da başka sekme devraldı → bu sekme artık kimsenin jetonuna dokunmaz
    function oturumKapat() {
        oturum = null;
        M = bos();
        refreshChip();
    }
    // Kaydı başka sekme yazdı ya da buluttan yenisi geldi (gelen). Bizdekinden eksikse tamamlanıp geri yazılır.
    function kayitDegisti(gelen) {
        if (!benim()) return;
        tazele();
        if (gelen != null) M = birlesim(M, coz(gelen));
        if (eksik(oku(META_KEY), JSON.stringify(M))) save();
        if (gelen != null) processQueue();                // temel değiştiyse saymadığı puanlar kuyruktan eklenir
        refreshChip();
    }

    function init() {
        refreshChip();            // kimin girdiği belli olana dek (Auth) kayda bakılmaz
        // Jeton çipi role="button" + tabindex="0" bir div: tık + Enter/Boşluk (js/mobile-utils.js)
        MobileUtils.bindActivate(document.getElementById('coin-counter'), openPanel);
        const closeBtn = document.getElementById('mp-close');
        if (closeBtn) closeBtn.addEventListener('click', closePanel);
        // perdeye tık → Dialog (dismissible) kapatır
        // iframe oyunları kuyruğa yazınca parent'a storage eventi düşer → anında işle
        window.addEventListener('storage', e => {
            if (!e) return;
            if (e.key === QUEUE_KEY) processQueue();
            else if (e.key === META_KEY && e.newValue !== null) kayitDegisti();
            else if (e.key === META_KEY && oturum === MISAFIR) { tazele(); refreshChip(); }   // başka sekmede yeni misafir girdi
        });
        // güvence: oyundan dönüşte ve aralıklı tarama
        document.addEventListener('visibilitychange', () => { if (!document.hidden) processQueue(); });
        setInterval(processQueue, 20000);
    }

    return { init, oturumAc, oturumKapat, onizle, kayitDegisti, birlestir, eksik, kuyrukBirlestir, processQueue, openPanel, _debug: () => M };
})();

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', BilnetMeta.init);
else BilnetMeta.init();
