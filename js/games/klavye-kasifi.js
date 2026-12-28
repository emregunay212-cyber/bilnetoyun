/* ============================================
   OYUN: Klavye Kâşifi — Tıkır'ın Gezi Defteri (klavye oyunu, 4–10 yaş)
   --------------------------------------------
   Gözlüklü köstebek Tıkır gezdiği yerlerin fotoğrafını çeker, altını çocuk yazar: her doğru tuşta gri fotoğrafın bir
   dilimi renklenir, son tuşta deftere yapışır. Altı kısım = altı durak (Irmak, Orman, Kasaba, Dağ, İstasyon, Liman).
   Kesintisiz akış: Harfler → Heceler → Kelimeler → Cümleler → Rakamlar → Noktalama. Kısım = motor seviyesi (yıldız kaydı,
   araç çubuğu noktası); bölümler kısa bir şeritle KENDİLİĞİNDEN geçer, çıkılmadıkça "Sonraki Seviye" düğmesi yok. Kısım
   bitince callbacks.onLevelUp(yıldız) (katman açılmaz), yalnız son kısım onComplete ile kutlama katmanını açar.
   İçerik: klavye-kasifi-icerik.js, kurallar: klavye-kasifi-motor.js, dizilim: klavye-dizilim.js, resimler: js/gorsel/klavye-kasifi.js.
   Açılışta başlangıç seçici: durak ya da bölüm numarası → motor o kısımla yeniden başlatılır, modül seçilen bölümden başlar.
   Yıldız: bölümün son harfinde HEMEN yazılır (çıkan çocuk yitirmez); her bölümün EN İYİ yıldızı saklanır, yalnız yükselir.
   Süre/can/hız baskısı yok. Gerçek klavye birincil giriş; ekran klavyesi (TR Q) hem dokunmatik giriş hem "tuş nerede" haritasıdır.
   Hız: yeni hedef 120 ms'de gelir, arada basılan tuş sıraya girer (hızlı yazan harf yitirmez). Doğru tuşa çift basmak yanlış
   değildir: seken basış sessizce düşer (KlavyeKasifiMotor.ciftBasis).
   Resimler inmezse oyun sözcükle oynanır (OyunGorsel yoksa da çalışır).
   ============================================ */

const KlavyeKasifi = (() => {
    const id = 'klavye-kasifi';
    const M = window.KlavyeKasifiMotor;
    const FOTO = window.KLAVYE_KASIFI_FOTO, HARF = window.KLAVYE_KASIFI_HARF;

    // Türkçe Q dizilimi. Çift kapaklı tuş [taban, Shift]: Shift karakteri kapağın üstünde küçük yazılır.
    // Dizilim verisi ortak modülden gelir (js/games/klavye-dizilim.js; files.js'te ilk sıra, On Parmak da kullanır).
    const ROWS = window.KlavyeDizilim.kasifi.satirlar();
    const SPACE = M.BOSLUK;
    const SHIFT_OF = {};            // Shift karakteri → taban ('!' → '1')
    const TYPEABLE = new Set([SPACE]);
    ROWS.flat().forEach((k) => {
        if (Array.isArray(k)) { TYPEABLE.add(k[0]); TYPEABLE.add(k[1]); SHIFT_OF[k[1]] = k[0]; } else TYPEABLE.add(k);
    });
    const needsShift = (ch) => Object.prototype.hasOwnProperty.call(SHIFT_OF, ch);
    // Fiziksel tuş KONUMU (e.code) → TR Q kapağındaki karakter [taban, Shift]. İşletim sistemi dizilimi
    // İngilizceyse e.key kapakla uyuşmaz (";" gibi): kapaktaki karakter de aday olur, beklenenle uyuşan seçilir.
    const CODE_MAP = window.KlavyeDizilim.kasifi.kodHaritasi();

    const HINT_DELAY_MS = 5000;     // gecikmeli ipucu: bu kadar boşta kalınca hedef tuş nefes alır
    const NEXT_ROUND_MS = 120;      // doğru → yeni hedef (arada basılan tuş sıraya girer)
    const CLICK_MS = 600;           // dokunuşun click'i yavaş cihazda ya da öteki parmak araya girince geç gelir (önce 80 ms'ydi: Shift geri kapanıyordu)
    const FLY_MS = 1500;            // biten fotoğrafın deftere uçuşu: arkada sürer, oyunu bekletmez
    const LAST_ROUND_MS = 1600;     // bölümün son fotoğrafı deftere konsun, sonra şerit
    const DOWN_MS = 140;            // fiziksel basışta ekran tuşunun çökük kalma süresi
    const STAGE_BANNER_MS = 2000;   // bölüm arası şerit (düğme yok)
    const SECTION_BANNER_MS = 4200; // kısım arası: durağın büyük fotoğrafı, yıldızlar, sıradaki durak
    const QUEUE_MAX = 12;
    const STAGE_STARS_KEY = 'kkBolumYildiz';   // ayar: { k5b1: 3 } = 5. kısım 1. bölümün en iyi yıldızı (kaldığı yer değil, gösterilmez)

    const levels = window.KLAVYE_KASIFI_ICERIK;   // kısım listesi = motor seviyeleri
    const TOTAL_STAGES = levels.reduce((n, s) => n + s.stages.length, 0);

    // Resimler: OyunGorsel yoksa ya da inmezse null döner, oyun sözcükle sürer
    let gorsel = null;
    function G() {
        if (!gorsel && window.OyunGorsel && window.OYUN_GORSEL && window.OYUN_GORSEL[id]) {
            gorsel = window.OyunGorsel.ac(id, { once: ['tikir'] });
            gorsel.hazir.catch(() => {});
        }
        return gorsel;
    }
    const resimYolu = (ad) => (G() ? 'url("' + window.OyunGorsel.yol(id, ad) + '")' : 'none');

    let container = null;
    let callbacks = null;
    let els = {};
    let keyEls = {};        // karakter → <button> (çift kapaklıda iki karakter aynı düğme), ' ' → boşluk
    let shiftEls = [];
    let timers = [];
    let hintTimer = null;
    let sectionIdx = 0;     // levels[sectionIdx]
    let stageIdx = 0;       // levels[sectionIdx].stages[stageIdx]
    let stage = null;
    let queue = [];         // bölümün öğeleri bu girişteki sırasıyla
    let round = 0;          // bölüm içi tur (1…)
    let stageKeys = 0;      // bölümde istenen tuş sayısı ve ilk basışta doğru olanlar → yıldız
    let stageKeysRight = 0;
    let hardKeys = {};      // karakter → ilk basışta bilinemediği sayı (bölüm sonu şeridi en çok üçünü gösterir)
    let missedKey = 0;      // sıradaki tuşta kaç kez yanlış basıldı
    let wrongThisRound = false;
    let target = null;      // KlavyeKasifiMotor.hedefKur
    let pos = 0;            // word/sentence: sıradaki karakter; word'de === harfler.length → Boşluk bekleniyor
    let durum = 'kapali';   // 'oyna' | 'ara' (turlar arası, basılan tuş sıraya girer) | 'serit' | 'kapali'
    let pending = [];       // 'ara'da basılan tuşlar
    let shiftOn = false;    // ekran klavyesinde Shift açık
    let shiftPointer = null;     // Shift'in üstünde duran parmak
    let shiftOffOnUp = false;    // o parmak kalkınca Shift kapansın mı
    let shiftAn = 0;             // ekrandaki Shift'in açıldığı an (çift dokunuş onu geri kapatmasın)
    let shiftBasili = false;     // gerçek klavyede Shift basılı
    let sonDogru = null;         // son doğru basış { tus, an }: aynı tuş hemen yeniden gelirse çift basıştır
    let sonDokunus = -1e9;       // parmağın son değdiği ya da kalktığı an: hemen ardından gelen click o dokunuşundur, yazmaz
    let keyRects = null;    // karakter düğmesi → kutu (dokunuş isabeti); yerleşim değişince silinir
    let dinleyen = [];      // [hedef, olay, işlev, seçenek]: destroy söker
    let gozcu = null, boyKare = 0;   // ResizeObserver ve bıraktığı kare
    let speechOn = false;
    let yazEl = 0;          // Tıkır'ın sıradaki eli
    let tikirZaman = null;
    let acan = null;        // ekranı değiştiren dokunuş { x, y, an }: hemen ardından aynı yere gelen, altından çıkan düğmeye sayılmaz
    let tikirAra = 0;       // resmi inmeyen Tıkır bu andan önce yeniden istenmez
    let pendingStart = null; // seçiciden: { stage } — GameEngine.startGame ile gelen sıradaki init'te tüketilir

    function later(fn, ms) {
        const t = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
        timers.push(t);
        return t;
    }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; clearTimeout(hintTimer); hintTimer = null; clearTimeout(tikirZaman); tikirZaman = null; }
    function on(hedef, olay, islev, secenek) { hedef.addEventListener(olay, islev, secenek); dinleyen.push([hedef, olay, islev, secenek]); }
    function el(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }
    function reducedMotion() {
        try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }
    const ekranAcan = (e) => { acan = e.detail ? { x: e.clientX, y: e.clientY, an: performance.now() } : null; };   // detail 0: klavye ya da kod bastı, yeri yok
    const cifteDokundu = (e) => !!acan && performance.now() - acan.an < M.CIFT_MS && Math.hypot(e.clientX - acan.x, e.clientY - acan.y) < 30;
    // Sınıfı baştan oynat: art arda basışta sarsıntı yeniden başlasın
    function replay(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }

    // ── Kurulum ──
    function init(gameArea, level, cbs) {
        birak();
        container = gameArea;
        callbacks = cbs;
        sectionIdx = Math.min(Math.max(level, 1), levels.length) - 1;
        stageIdx = 0; target = null; shiftOn = false; shiftBasili = false; shiftPointer = null; sonDokunus = -1e9; sonDogru = null; pending = [];
        const start = pendingStart;
        pendingStart = null;

        // Kutlama düğmesinden (Tekrar Oyna) kalan bayat odağı bırak: ilk basış oyuna gitsin
        const ae = document.activeElement;
        if (ae && ae !== document.body && !gameArea.contains(ae)) { try { ae.blur(); } catch (e) { /* yok say */ } }
        // Hub kartı, derin bağlantı ve "Tekrar Oyna" seçiciyi açar; oyun tuş dinleyicisi seçimden sonra kurulur
        // (seçicide Enter/Boşluk düğmeyi etkinleştirsin, oyun yutmasın)
        if (!start) { buildPicker(); return; }
        stageIdx = Math.min(start.stage, levels[sectionIdx].stages.length - 1);
        buildDom();
        on(document, 'keydown', onKeyDown);
        on(document, 'keyup', onKeyUp);
        on(window, 'blur', shiftleriKaldir);
        startSection();
    }

    // Kök ölçülünce yerleşimi kurar; boyut değiştikçe yeniler
    function izle(kok, yerlesim) {
        yerlesim();
        if (typeof window.ResizeObserver !== 'function') return;
        // Yerleşim gözcünün içinde boy değiştirirse tarayıcı "ResizeObserver loop" der: sonraki kareye bırakılır
        gozcu = new window.ResizeObserver(() => { cancelAnimationFrame(boyKare); boyKare = requestAnimationFrame(() => yerlesim()); });
        gozcu.observe(kok);
    }
    function bicim(W, H) { return W < H * 0.95 ? 'dik' : H < 480 ? 'yan' : W < 900 ? 'dik' : 'genis'; }

    // ── Resim öğeleri ──
    /* Fotoğrafın içi. foto: FOTO adı ya da null → durağın manzarasından [no / adet] parçası (12 parça defterde birleşir).
       Resim inene dek (ya da hiç inmezse) fotoğrafın sözü yazar. */
    function resimOge(foto, no, manzara) {
        const f = foto && FOTO[foto];
        const k = el('span', 'kk-resim');
        if (f && !f.manzara) {
            const c = el('canvas', 'kk-resim__tuval');
            const yazi = el('span', 'kk-resim__soz', f.kok[0]);
            k.appendChild(yazi);
            const g = G(), T = g && window.OYUN_GORSEL[id].kare['f_' + foto];
            if (T && typeof c.getContext === 'function') {
                k.appendChild(c);
                g.yukle(T[0]).then(() => {
                    const o = g.olcu('f_' + foto), b = 176, s = b * 0.92 / Math.max(o.w, o.h);
                    c.width = c.height = b;
                    g.ciz(c.getContext('2d'), 'f_' + foto, b / 2 - (o.x + o.w / 2) * s, b / 2 - (o.y + o.h / 2) * s, s);
                    yazi.remove();
                }, () => { c.remove(); });
            }
            return k;
        }
        k.classList.add('kk-resim--manzara');
        k.style.backgroundImage = resimYolu(f ? f.manzara : manzara);
        if (f) k.classList.add('kk-resim--tam'); else k.dataset.parca = String(no);
        return k;
    }
    /* Manzara parçaları. Heceler ve sayılarda bütün turlar manzaradır: parçalar defterde birleşip tek manzara olur (alttan
       yukarı dolar: önce yol ve çiçekler, en son gök). Karışık bölümde her tur manzaranın ayrı bir köşesidir.
       Bölge resmin oranıdır (x, y, en, boy); öğeyi ezmeden doldurur. */
    const MANZARA_ORAN = 768 / 480;
    const birlesir = () => stage.kind === 'word' && queue.every((o) => !Array.isArray(o) || !o[1]);
    function goz(no) {                              // turun fotoğrafı defterin hangi gözüne konur
        const s = els.sutun, n = queue.length;
        return birlesir() ? (Math.ceil(n / s) - 1 - rafi(no)[0]) * s + rafi(no)[1] : no;
    }
    function rafi(no) {                             // alttan yukarı sayınca [sıra, sütun]; en alt sıra eksik olabilir
        const s = els.sutun, alt = queue.length % s || s;
        return no < alt ? [0, no] : [1 + Math.floor((no - alt) / s), (no - alt) % s];
    }
    function bolge(no, genis) {
        if (!birlesir()) return [[0.02, 0.3, 0.58][no % 3], no % 2 ? 0.34 : 0.12, 0.4, 0.6];
        const sutun = els.sutun, satir = Math.ceil(queue.length / sutun), g = goz(no);
        const oran = (els.shelf.clientWidth || 4) / (els.shelf.clientHeight || 3) / MANZARA_ORAN;
        const kes = oran < 1 ? 0.82 : 1;              // boylu defterde en üstteki gök ve en alttaki çimen kırpılır
        const W = Math.min(1, oran) * kes, H = Math.min(1, 1 / oran) * kes;
        const b = [(1 - W) / 2 + (g % sutun) / sutun * W, (1 - H) * 0.46 + Math.floor(g / sutun) / satir * H, W / sutun, H / satir];
        if (!genis) return b;
        // Kameradaki fotoğraf parçanın çevresini de gösterir: yalnız gök kalan fotoğraf boş durmasın
        const en = Math.max(b[2], 0.4), boy = Math.max(b[3], 0.6), sig = (v, k) => Math.max(0, Math.min(1 - k, v));
        return [sig(b[0] + b[2] / 2 - en / 2, en), sig(b[1] + b[3] / 2 - boy / 2, boy), en, boy];
    }
    function parcalariKes(kok, genis) {
        kok.querySelectorAll('[data-parca]').forEach((p) => {
            const w = p.clientWidth, h = p.clientHeight;
            if (!w || !h) return;
            const [x, y, en, boy] = bolge(Number(p.dataset.parca), genis);
            const H = Math.max(w / (en * MANZARA_ORAN), h / boy), W = H * MANZARA_ORAN;
            p.style.backgroundSize = W + 'px ' + H + 'px';
            p.style.backgroundPosition = (w / 2 - (x + en / 2) * W) + 'px ' + (h / 2 - (y + boy / 2) * H) + 'px';
        });
    }

    // Tıkır: tek tuval, poz değişince bir kez çizilir. Kareler çizim pikseliyle: masa başında 128 × 118, ayakta 92 × 104
    const TK = 3;
    function tikirTuval(cls, ayakta) {
        const c = el('canvas', 'kk-tikir ' + (cls || ''));
        c.setAttribute('aria-hidden', 'true');
        c.dataset.ayak = ayakta ? '44 94' : '42 106';
        c.width = Math.round((ayakta ? 92 : 128) * TK); c.height = Math.round((ayakta ? 104 : 118) * TK);
        return c;
    }
    function tikirCiz(c, poz) {
        const g = G();
        if (!c || !g || typeof c.getContext !== 'function') return;
        c.dataset.poz = poz;
        const ciz = () => {
            if (c.dataset.poz !== poz) return;
            const x = c.getContext('2d'), [ax, ay] = c.dataset.ayak.split(' ');
            x.clearRect(0, 0, c.width, c.height);
            g.ciz(x, 'tikir_' + poz, ax * TK, ay * TK, TK);
        };
        if (g.resim('tikir')) ciz();
        else if (performance.now() >= tikirAra) g.yukle('tikir').then(ciz, () => { tikirAra = performance.now() + 4000; });
    }
    // Poz verir, süresi bitince beklemeye döner; boşta arada göz kırpar
    function tikirPoz(poz, ms) {
        clearTimeout(tikirZaman);
        tikirCiz(els.tikir, poz);
        tikirZaman = setTimeout(tikirBekle, ms);
    }
    function tikirBekle() {
        clearTimeout(tikirZaman);
        if (!els.tikir) return;
        tikirCiz(els.tikir, 'bekle');
        tikirZaman = setTimeout(() => tikirPoz('kirp', 150), 2600 + Math.floor(Math.random() * 2400));
    }

    // ── Başlangıç seçici: altı durak → kısmın ilk bölümü; "Bölüm" → o durağın numaraları. İlk odak Harfler (Enter = baştan) ──
    function buildPicker() {
        container.innerHTML = '';
        const root = el('div', 'kk-picker');
        root.addEventListener('click', (e) => { if (cifteDokundu(e)) e.stopPropagation(); }, true);
        const bas = el('div', 'kk-picker__bas');
        bas.appendChild(el('h2', 'kk-picker__title', 'Nereden başlayalım?'));
        bas.appendChild(el('p', 'kk-picker__sub', 'Tıkır fotoğraf çeker, altını sen yazarsın.'));
        root.appendChild(bas);
        const tikir = tikirTuval('kk-picker__tikir', true);
        root.appendChild(tikir);
        const rota = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        rota.setAttribute('class', 'kk-picker__rota');
        rota.setAttribute('aria-hidden', 'true');
        const cizgi = ['kenar', 'iz'].map((ad) => {
            const y = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            y.setAttribute('class', 'kk-picker__' + ad);
            rota.appendChild(y);
            return y;
        });
        const grid = el('div', 'kk-picker__grid');
        root.appendChild(grid);
        root.appendChild(rota);
        let no = 1;
        const kartlar = [];
        levels.forEach((sec, si) => {
            const card = el('div', 'kk-picker__kart');
            card.dataset.kisim = sec.id;
            const main = el('button', 'kk-picker__kisim');
            main.type = 'button';
            const resim = el('span', 'kk-picker__resim');
            resim.style.backgroundImage = resimYolu(sec.manzara);
            resim.appendChild(el('span', 'kk-picker__durak', sec.durak));
            main.appendChild(resim);
            const last = no + sec.stages.length - 1;
            main.setAttribute('aria-label', sec.durak + ' durağı: ' + sec.name + ', bölüm ' + no + '–' + last + ', baştan başla');
            main.addEventListener('click', (e) => startFrom(si, 0, e));
            card.appendChild(main);
            // Alt sıra: ad (dokunulursa o da başlatır; ekran okuyucu düğmenin etiketini okur) ve bölüm düğmesi yan yana
            const alt = el('div', 'kk-picker__alt');
            const ad = el('div', 'kk-picker__yazi');
            ad.setAttribute('aria-hidden', 'true');
            ad.appendChild(el('div', 'kk-picker__ad', sec.name));
            ad.appendChild(el('div', 'kk-picker__ornek', sec.sample));
            ad.addEventListener('click', (e) => startFrom(si, 0, e));
            alt.appendChild(ad);
            const ac = el('button', 'kk-picker__ac', 'Bölüm');
            ac.appendChild(el('span', 'kk-picker__aralik', no + '–' + last));
            ac.type = 'button';
            ac.setAttribute('aria-expanded', 'false');
            ac.setAttribute('aria-label', sec.name + ' bölümleri, ' + no + '–' + last);
            alt.appendChild(ac);
            card.appendChild(alt);
            grid.appendChild(card);

            // Numaralar baştan sayfadadır, "Bölüm"e basınca açılır
            const sayfa = el('div', 'kk-picker__bolumler');
            sayfa.hidden = true;
            sayfa.tabIndex = -1;                        // Safari düğmeye tıklayınca odağı ona vermez: liste alır, Escape yine çalışır
            sayfa.setAttribute('role', 'group');
            sayfa.setAttribute('aria-label', sec.name + ' bölümleri');
            const kagit = el('div', 'kk-picker__kagit');
            const baslik = el('div', 'kk-picker__baslik');
            baslik.appendChild(el('span', '', sec.name + ': hangi bölüm?'));
            const kapa = el('button', 'kk-picker__kapa');
            kapa.type = 'button';
            kapa.setAttribute('aria-label', 'Kapat');
            baslik.appendChild(kapa);
            kagit.appendChild(baslik);
            const liste = el('div', 'kk-picker__liste');
            sec.stages.forEach((st, ti) => {
                const b = el('button', 'kk-picker__bolum');
                b.type = 'button';
                b.dataset.bolumSec = String(no);
                b.appendChild(el('span', 'kk-picker__no', String(no)));
                b.appendChild(el('span', 'kk-picker__bolumad', st.name));
                b.setAttribute('aria-label', 'Bölüm ' + no + ': ' + st.name);
                b.addEventListener('click', (e) => startFrom(si, ti, e));
                liste.appendChild(b);
                no++;
            });
            kagit.appendChild(liste);
            sayfa.appendChild(kagit);
            root.appendChild(sayfa);
            const goster = (acik, e) => {
                ekranAcan(e);
                sayfa.hidden = !acik;
                grid.inert = acik;                      // liste açıkken arkadaki duraklara basılmaz, Tab gitmez
                ac.setAttribute('aria-expanded', String(acik));
                AudioManager.play('flip');
                try { (acik ? liste.children[0] : ac).focus({ preventScroll: true }); } catch (e) { /* yok say */ }
            };
            ac.addEventListener('click', (e) => goster(true, e));
            kapa.addEventListener('click', (e) => goster(false, e));
            sayfa.addEventListener('click', (e) => { if (e.target === sayfa) goster(false, e); });
            sayfa.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); goster(false, e); } });
            kartlar.push(card);
        });
        container.appendChild(root);
        els = { root };
        tikirCiz(tikir, 'goster');
        // Duraklar haritadaki gibi noktalı rotayla bağlanır: yan yana olanlar yaydan, alt sıraya geçiş iki sıranın arasından
        izle(root, () => {
            const r = root.getBoundingClientRect();
            root.dataset.bicim = bicim(r.width, r.height);
            root.classList.toggle('kk-picker--dar', r.height < (r.width < 600 && r.height > r.width ? 560 : 260));   // bölüm listesi yalnız numara
            const K = kartlar.map((k) => { const q = k.getBoundingClientRect(); return { x: q.left - r.left, y: q.top - r.top, w: q.width, h: q.height }; });
            const yol = K.slice(1).map((b, i) => {
                const a = K[i], y = a.y + a.h * 0.36;
                if (b.x > a.x) { const x1 = a.x + a.w - 20, x2 = b.x + 20; return 'M' + x1 + ' ' + y + 'Q' + (x1 + x2) / 2 + ' ' + (y - 20) + ' ' + x2 + ' ' + (b.y + b.h * 0.36); }
                const ara = (a.y + a.h + b.y) / 2 + 1, x1 = a.x + a.w * 0.5, x2 = b.x + b.w * 0.5;
                return 'M' + x1 + ' ' + ara + 'H' + x2;
            }).join(' ');
            cizgi.forEach((y) => y.setAttribute('d', yol));
        });
        try { kartlar[0].children[0].focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    }

    function startFrom(si, ti, e) {
        AudioManager.play('tap');
        pendingStart = { stage: ti };
        GameEngine.startGame(GameEngine.getCurrentGame(), si + 1);   // araç çubuğu + yıldız kaydı seçilen kısma
        // Seçerken çift basan ya da çift dokunan çocuğun ikinci basışı ilk harfe yanlış yazılmasın
        ekranAcan(e);
        sonDogru = { tus: 'Space', an: performance.now() };
    }

    // ── Oyun ekranı ──
    function buildDom() {
        container.innerHTML = '';
        const root = el('div', 'kk-game');

        const ust = el('div', 'kk-ust');
        const progress = el('div', 'kk-progress');
        progress.appendChild(el('span', 'kk-progress__label', 'Bölüm'));
        progress.appendChild(el('span', 'kk-progress__num'));
        ust.appendChild(progress);
        const instruction = el('div', 'kk-instruction');
        instruction.setAttribute('aria-live', 'polite');
        ust.appendChild(instruction);
        const speech = buildSpeechToggle();
        if (speech) ust.appendChild(speech);
        root.appendChild(ust);

        // Durağın manzarası, önünde Tıkır ve daktilosu
        const sahne = el('div', 'kk-sahne');
        sahne.setAttribute('aria-hidden', 'true');
        const tikir = tikirTuval();
        sahne.appendChild(tikir);
        root.appendChild(sahne);

        // Fotoğraf: gri basılır, yazdıkça soldan sağa renklenir
        const foto = el('div', 'kk-foto');
        foto.setAttribute('aria-hidden', 'true');
        const cam = el('div', 'kk-foto__cam');
        foto.appendChild(cam);
        const caption = el('div', 'kk-caption');
        foto.appendChild(caption);
        root.appendChild(foto);

        const card = el('div', 'kk-card');
        root.appendChild(card);

        // Gezi defteri: bölümün tur sayısı kadar fotoğraf yeri (ilerleme = dolan sayfa)
        const shelf = el('div', 'kk-shelf');
        shelf.setAttribute('role', 'img');
        shelf.setAttribute('aria-label', 'Gezi defteri');
        root.appendChild(shelf);

        const keyboard = buildKeyboard();
        root.appendChild(keyboard);

        const hand = el('span', 'kk-el');
        hand.setAttribute('aria-hidden', 'true');
        hand.hidden = true;
        if (G() && G().var('el')) hand.appendChild(G().oge('el', 64));
        root.appendChild(hand);

        const banner = el('div', 'kk-banner');
        banner.setAttribute('aria-hidden', 'true');   // aynı metin yönergede (aria-live) duyurulur
        root.appendChild(banner);

        container.appendChild(root);
        els = { root, progress, instruction, sahne, tikir, foto, cam, caption, card, main: null, shelf, keyboard, hand, banner, speech, renk: null };
        root.addEventListener('contextmenu', (e) => e.preventDefault());   // uzun basış menüsü açılmasın
        bagla(keyboard);
        izle(root, yerlestir);
        tikirBekle();
    }

    /* Yerleşim ölçüden hesaplanır (CSS yalnız boyar): üç biçim.
       genis  üstte Tıkır + fotoğraf + kart, altta klavye, sağda boydan boya defter
       yan    (yatık telefon) solda Tıkır + kart, sağda defter şeridi + klavye; cümlede kart üstte boydan boya
       dik    Tıkır + fotoğraf, kart, defter 2 sıra, klavye 12 eşit sütun */
    function yerlestir() {
        const root = els.root;
        if (!root || !stage || !els.keyboard) return;
        const r = root.getBoundingClientRect(), W = Math.max(280, r.width), H = Math.max(200, r.height);
        const B = bicim(W, H), cumle = stage.kind === 'sentence', n = queue.length, kisa = B === 'yan' && H < 300;
        const rakamli = B === 'genis' || sectionIdx >= 4 || (B === 'dik' && W >= 600), satir = rakamli ? 5 : 4;
        const kis = (a, b, c) => Math.max(a, Math.min(b, c)), uzun = Math.max(...queue.map((o) => M.vurus(stage, o)));
        const S = (ad, deger) => root.style.setProperty(ad, typeof deger === 'number' ? Math.floor(deger * 100) / 100 + 'px' : deger);
        const pay = B === 'genis' ? kis(10, W * 0.012, 24) : kisa ? 4 : 8, bos = B === 'genis' ? 12 : kisa ? 4 : 6;
        let tusE, tusB, ara = 3, dolgu = 4, sutun, defSatir, kolon, sira, alan, metinE, metinB, sahneB, sahneE, fotoB, fotoYer = 0, defB = 1, serit = false;
        const klavyeBoyu = () => satir * tusB + (satir - 1) * ara + 2 * dolgu;
        // Fotoğrafın altındaki söz hep tam okunur: yazısı 14 px'e kadar küçülür, yine sığmazsa fotoğraf yana genişler (bütün bölümde aynı en)
        const soz = altYaziEni(), fotoYazi = (b) => Math.max(14, Math.min(b * 0.105, b * 0.73 / soz)), fotoEni = (b) => Math.max(b * 0.82, soz * fotoYazi(b) + b * 0.09);
        if (B === 'genis') {
            const defE = kis(210, W * 0.21, 460), solE = W - defE - 2 * pay - bos;
            ara = 5; dolgu = 10;
            // Defterin hücresi en iri hangi sütun sayısında çıkıyorsa o
            const hucre = (k) => Math.min((defE - 48) / k, (H - 2 * pay - 30) / Math.ceil(n / k));
            sutun = [2, 3, 4].reduce((a, b) => (hucre(b) > hucre(a) + 1 ? b : a));
            defSatir = Math.ceil(n / sutun);
            tusB = kis(48, H * 0.084, 104);
            tusE = Math.min(tusB * 1.38, (solE - 2 * dolgu) / 12.75 - ara);
            const klvB = klavyeBoyu(), ustB = 48;
            sahneB = H - 2 * pay - ustB - klvB - 2 * bos;
            const genisMetin = cumle || uzun > 8;                               // cümle ve uzun sözcük: karta yer aç
            fotoB = Math.min(genisMetin ? sahneB * 0.74 : sahneB, 400, solE * 0.3);
            sahneE = kis(180, Math.min(solE * (genisMetin ? 0.28 : 0.32), sahneB * 1.6), 620);
            metinE = solE - sahneE - fotoEni(fotoB) - 2 * bos - 28; metinB = sahneB - 20;
            kolon = [sahneE + 'px', fotoEni(fotoB) + 'px', 'minmax(0,1fr)', defE + 'px'];
            sira = [ustB + 'px', 'minmax(0,1fr)', klvB + 'px'];
            alan = ['ust ust ust defter', 'sahne foto kart defter', 'klavye klavye klavye defter'];
        } else if (B === 'yan') {
            dolgu = kisa ? 3 : 5;
            tusE = kis(24, (W * 0.685 - 2 * dolgu - 11 * ara) / 12, 58);
            const klvE = 12 * tusE + 11 * ara + 2 * dolgu, solE = W - klvE - 2 * pay - bos;
            serit = cumle || (stage.kind === 'word' && uzun * 26 > solE);      // cümle ve uzun sözcük: kart üstte boydan boya
            if (serit) {
                const fotolu = !kisa;
                fotoYer = fotolu ? fotoEni(106) + 11 : 0;                      // 106: fotoğrafın en boylu hâli (kart 104 + 2)
                metinE = W - 2 * pay - (fotolu ? fotoYer + 18 : 16);
                const gerek = cumle ? cumleBoyu(metinE) : 54, tam = H - 2 * pay - bos - 8 - 2 * dolgu - (satir - 1) * ara;
                metinB = kis(gerek, tam - satir * 44, cumle ? 104 : 84);
                tusB = kis(26, (tam - metinB) / satir, 60);
                sutun = Math.min(4, M.izgara(n, true)); defSatir = Math.ceil(n / sutun);
                const klvB = klavyeBoyu();
                if (klvB - 84 - bos < 30 * defSatir) defB = 0;
                kolon = [solE + 'px', klvE + 'px'];
                sira = ['minmax(0,1fr)', ...(defB ? ['84px', klvB - 84 - bos + 'px'] : [klvB + 'px'])];
                alan = ['kart kart', 'ust klavye', ...(defB ? ['defter klavye'] : [])];
                sahneB = 0; sahneE = 0; fotoB = fotolu ? metinB + 2 : 0;
            } else {
                const ustB = 40;
                // Rakam sırası da varken defter incelir (en az 32): tuşun boyu 44'ün altına inmesin
                const defYer = H - 2 * pay - 2 * bos - ustB - 2 * dolgu - (satir - 1) * ara - satir * 44.05;
                defB = kisa ? 0 : kis(32, Math.min(H * 0.13, defYer), 56);
                tusB = kis(26, (H - 2 * pay - (defB ? 2 : 1) * bos - ustB - defB - 2 * dolgu - (satir - 1) * ara) / satir, 60);
                const klvB = klavyeBoyu();
                sutun = n; defSatir = 1;
                metinB = (H - 2 * pay - bos) * (stage.kind === 'key' ? 0.46 : 0.34); sahneB = H - 2 * pay - bos - metinB; sahneE = solE;
                metinE = solE - 12; fotoB = Math.min(sahneB * 0.8, solE * 0.52);
                kolon = [solE + 'px', klvE + 'px'];
                sira = [ustB + 'px', ...(defB ? ['minmax(0,1fr)'] : []), klvB + 'px'];
                alan = ['sol ust', ...(defB ? ['sol defter'] : []), 'sol klavye'];
            }
        } else {
            const icE = Math.min(W, 820) - 2 * pay, ustB = 48;
            tusE = (icE - 2 * dolgu - 11 * ara) / 12;
            tusB = kis(44, H * 0.082, 78);
            sutun = M.izgara(n, true); defSatir = Math.ceil(n / sutun);
            metinE = icE - 24;
            const ikiSira = (uzun - 1) * 20 + uzun * 3.4 + 60 > metinE + 20;          // 320 pikselden dar ekran: Boşluk kutusu en küçük harflerin bile yanına sığmaz, altına iner
            const enAz = cumle ? cumleBoyu(metinE) : stage.kind === 'key' ? 84 : ikiSira ? 74 : 58, yer = H - 2 * pay - ustB - 2 * bos;
            // Yer daralınca sıra: önce manzara gider, sonra defter küçülür ve gider, en son tuşların boyu
            if (yer - klavyeBoyu() < enAz) tusB = kis(30, (yer - enAz - 2 * dolgu - (satir - 1) * ara) / satir, tusB);
            let kalan = yer - klavyeBoyu(), hucre = kis(30, H * 0.078, 104);
            const defter = () => defSatir * hucre + (defSatir - 1) * 4 + 12;
            if (kalan - enAz - defter() - 2 * bos < 76) hucre = Math.max(28, hucre * 0.7);
            defB = kalan - enAz - bos >= defter() ? defter() : 0;
            if (defB) kalan -= defB + bos;
            metinB = kis(enAz, (kalan - bos) * (stage.kind === 'key' ? 0.42 : cumle ? 0.4 : 0.3), 300);
            sahneB = kalan - bos - metinB;
            if (sahneB < 60) { metinB = kalan; sahneB = 0; }
            sahneE = icE; fotoB = Math.min(sahneB - 12, 320, sahneE * 0.5);
            kolon = ['minmax(0,1fr)'];
            const D = [['ust', ustB], ['sahne', sahneB], ['kart', metinB], ['defter', defB], ['klavye', klavyeBoyu()]].filter((x) => x[1] > 0);
            sira = D.map((x) => x[1] + 'px');
            alan = D.map((x) => x[0]);
            metinB -= 12;
        }
        root.dataset.bicim = B;
        root.classList.toggle('kk-game--rakamsiz', !rakamli);
        root.classList.toggle('kk-game--serit', serit);
        root.classList.toggle('kk-game--sahnesiz', sahneB < 60);
        root.classList.toggle('kk-game--fotosuz', fotoB < 40);
        root.classList.toggle('kk-game--deftersiz', !defB);
        root.style.gridTemplateColumns = kolon.join(' ');
        root.style.gridTemplateRows = sira.join(' ');
        root.style.gridTemplateAreas = alan.map((a) => '"' + a + '"').join(' ');
        S('--tus-e', tusE); S('--tus-b', tusB); S('--ara', ara); S('--dolgu', dolgu); S('--pay', pay); S('--bos', bos);
        S('--sutun', String(sutun)); S('--def-satir', String(defSatir));
        const fotoE = fotoEni(fotoB);
        S('--foto-b', Math.max(0, fotoB)); S('--foto-e', fotoE); S('--foto-yazi', fotoYazi(fotoB)); S('--foto-yer', fotoYer); S('--sahne-b', sahneB); S('--metin-b', metinB); S('--metin-e', metinE);
        S('--tikir-b', Math.max(0, Math.min(sahneB * (B === 'yan' ? 0.84 : 0.97), (B === 'yan' ? sahneE - fotoE * 0.76 : B === 'dik' ? Math.min(sahneE * 0.62, sahneE - fotoE - 30) : sahneE * 0.86) * 118 / 128)));
        els.metin = [metinE, B === 'yan' ? metinB - (serit ? 6 : 12) : metinB];   // yatıkta metinB kartın bütün boyu: kenarlık ve nefes payı düşer
        els.sutun = sutun;
        parcalariKes(els.shelf);
        parcalariKes(els.cam, true);
        keyRects = null;
        metniSigdir();
        if (els.hand && !els.hand.hidden) eliKoy();
    }

    // Bölümün en uzun fotoğraf altı sözü kaç em (yazı tipi yerine geniş bir yedeği gelirse de sığsın diye harfleri aralıklı ölçülür)
    function altYaziEni() {
        const o = el('span', 'kk-olcu', M.altYazilar(stage, queue, FOTO, HARF).join('\n'));
        els.root.appendChild(o);
        const en = o.offsetWidth / 100;
        o.remove();
        return en;
    }

    // Cümleye gereken yer: 17 px yazıyla kaç satır tutarsa
    function cumleBoyu(en) {
        const uzun = Math.max(...queue.map((o) => (Array.isArray(o) ? o[0] : o).length));
        return Math.ceil(uzun * 9.9 / (en - 24)) * 26 + 16;     // 24: sözcük bölünmez, satır sonu boş kalır
    }

    // Yazı boyunu kartın içine sığdırır (en az 16 px)
    function metniSigdir() {
        const m = els.main;
        if (!m || !target || !els.metin) return;
        const [E, B] = els.metin, n = target.harfler.length;
        if (stage.kind === 'key') { m.style.fontSize = Math.max(48, Math.min(B * 0.86, E * (target.es ? 0.36 : 0.6))) + 'px'; return; }
        if (stage.kind === 'word') {
            // Boşluk kutusu ya harflerin altında ya yanında durur: hangisinde harfler büyük kalıyorsa
            const ara = Math.max(2, Math.min(8, E * 0.012));
            // Altta: harf 1,16 k + iki satır aralığı 12 + Boşluk kutusu (yazısı 0,32 k ama en az 14 px; 1,3 satır + 7 px dolgu ve kenar)
            const alt = Math.min((E - n * ara) / n, (B - 19) / 1.58, (B - 38) / 1.16, 150), yan = Math.min((E - (n + 2) * ara) / (n + 2.1), (E - 72 - (n + 2) * ara) / n, (B - 4) / 1.16, 150);
            m.classList.toggle('kk-word--yan', yan > alt);
            const k = Math.max(20, alt, yan);
            m.style.setProperty('--kutu', Math.floor(k) + 'px');
            m.style.setProperty('--kutu-ara', ara + 'px');
            return;
        }
        let boy = Math.min(els.root.dataset.bicim === 'genis' ? 72 : els.root.dataset.bicim === 'dik' ? 34 : 46, B * 0.5);
        const enAz = 16;
        m.style.letterSpacing = '0.06em';           // yazı tipi yerine geniş bir yedeği gelirse de sığsın
        m.style.fontSize = boy + 'px';
        while (boy > enAz && (m.scrollHeight > B + 1 || m.scrollWidth > E + 1)) { boy = Math.max(enAz, boy - 1.5); m.style.fontSize = boy + 'px'; }
        m.style.letterSpacing = '';
    }

    function buildKeyboard() {
        const kb = el('div', 'kk-keyboard');
        kb.setAttribute('role', 'group');
        kb.setAttribute('aria-label', 'Ekran klavyesi');
        ROWS.forEach((row, i) => {
            const r = el('div', 'kk-row kk-row--' + (i + 1));
            if (i === 3) r.appendChild(makeShiftKey('left'));
            row.forEach((k) => r.appendChild(makeKey(k)));
            if (i === 3) r.appendChild(makeShiftKey('right'));
            kb.appendChild(r);
        });
        const r5 = el('div', 'kk-row kk-row--5');
        r5.appendChild(makeKey(SPACE));
        kb.appendChild(r5);
        return kb;
    }

    function keyButton(cls, aria) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kk-key' + (cls ? ' ' + cls : '');
        b.tabIndex = -1;                       // fiziksel klavye zaten erişilebilir giriş; Tab ile 50 tuş gezilmez
        b.setAttribute('aria-label', aria);
        return b;
    }

    function makeKey(k) {
        const dual = Array.isArray(k);
        const base = dual ? k[0] : k;
        const shifted = dual ? k[1] : null;
        if (base === SPACE) {
            const b = keyButton('kk-key--space', 'Boşluk tuşu');
            b.appendChild(el('span', 'kk-key__cap', 'Boşluk'));
            keyEls[SPACE] = b;
            return b;
        }
        const b = keyButton(dual ? 'kk-key--dual' : '', dual ? base + ' ve ' + shifted + ' tuşu' : base + ' tuşu');
        b.dataset.key = base;
        if (dual) b.appendChild(el('span', 'kk-key__shift', shifted));
        b.appendChild(el('span', 'kk-key__cap', base));
        if (!dual) b.appendChild(el('span', 'kk-key__kucuk', M.kucuk(base)));   // 18-21. bölümlerde görünür (A a)
        keyEls[base] = b;
        if (dual) { keyEls[shifted] = b; b.dataset.ust = shifted; }
        return b;
    }

    function makeShiftKey(side) {
        const b = keyButton('kk-key--shift kk-key--shift-' + side, 'Shift tuşu');
        b.appendChild(el('span', 'kk-key__cap', 'Shift'));
        shiftEls.push(b);
        return b;
    }
    function setShift(acik) {
        if (acik && !shiftOn) shiftAn = performance.now();
        shiftOn = acik;
        shiftEls.forEach((b) => { b.classList.toggle('is-on', acik); b.setAttribute('aria-pressed', String(acik)); });
        shiftGoster();
    }
    // Shift basılıyken (ekranda ya da gerçek klavyede) ışık ve el Shift'ten işaretin tuşuna geçer
    function shiftGoster() {
        if (!els.root) return;
        els.root.classList.toggle('kk-game--shift', shiftOn || shiftBasili);
        if (els.hand && !els.hand.hidden) eliKoy();
    }

    // ── Dokunma: tuş parmak değince yazar; her parmak ayrı (duran avuç ötekini kesmez). Shift On Parmak'taki gibi:
    //    dokun-bırak → sıradaki tuşa kadar açık; basılı tut → parmak kalkana kadar açık ──
    function bagla(kb) {
        kb.addEventListener('pointerdown', dokun);
        kb.addEventListener('click', (e) => {          // tek başına gelen click: ekran okuyucu
            if (performance.now() - sonDokunus < CLICK_MS) return;
            const b = e.target && e.target.closest && e.target.closest('.kk-key');
            if (!b) return;
            if (shiftEls.includes(b)) { setShift(!shiftOn); return; }
            tusaBas(b);
        });
        const kalkti = (e) => {
            sonDokunus = performance.now();
            if (shiftPointer === null || e.pointerId !== shiftPointer) return;
            shiftPointer = null;
            if (shiftOffOnUp) setShift(false);
        };
        on(document, 'pointerup', kalkti);
        on(document, 'pointercancel', kalkti);
    }

    function dokun(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();                            // odak düğmeye geçmesin: fiziksel Boşluk onu ikinci kez tetiklerdi
        sonDokunus = performance.now();
        if (cifteDokundu(e)) return;
        const b = enYakin(e.clientX, e.clientY, e.target && e.target.closest && e.target.closest('.kk-key'));
        if (!b) return;
        b.classList.add('is-down');
        later(() => b.classList.remove('is-down'), DOWN_MS);
        if (shiftEls.includes(b)) {
            shiftPointer = e.pointerId;
            shiftOffOnUp = shiftOn && performance.now() - shiftAn >= M.CIFT_MS;
            setShift(true);
            return;
        }
        tusaBas(b, e.clientX, e.clientY);
    }

    function kutular() {
        if (!keyRects) {
            keyRects = new Map();
            els.keyboard.querySelectorAll('.kk-key').forEach((b) => {
                const r = b.getBoundingClientRect();
                if (r.width) keyRects.set(b, { x: r.left, y: r.top, w: r.width, h: r.height });
            });
        }
        return keyRects;
    }
    // Tuşların arasına denk gelen parmak en yakın tuşa sayılır (10 px'e kadar)
    function enYakin(x, y, b) {
        if (b) return b;
        let en = null, uz = 10;
        kutular().forEach((k, dugme) => {
            const d = Math.hypot(Math.max(k.x - x, 0, x - k.x - k.w), Math.max(k.y - y, 0, y - k.y - k.h));
            if (d < uz) { uz = d; en = dugme; }
        });
        return en;
    }
    // Ekran tuşu → karakter. Dar tuşta beklenenin dokunma alanı 44 px'e büyür; komşunun ortası yine komşudur
    function tusaBas(b, x, y) {
        const ust = shiftOn, basis = { tus: b, an: performance.now() };
        if (shiftPointer !== null) shiftOffOnUp = true; else if (shiftOn) setShift(false);
        yaz(() => {
            let t = b;
            const bek = keyEls[expectedKey()];
            if (x !== undefined && bek && bek !== b && !shiftEls.includes(b)) {
                const K = kutular();
                if (K.get(bek) && M.beklenenMi(x, y, K.get(bek), K.get(b))) t = bek;
            }
            if (t === keyEls[SPACE]) { press(SPACE, basis); return; }
            press(ust && t.dataset.ust ? t.dataset.ust : t.dataset.key, basis);
        });
    }

    // Turlar arasındaki 120 ms'de basılan tuş sıraya girer: hızlı yazan harf yitirmez. Şeritte basılan düşer
    function yaz(fn) {
        if (durum === 'ara') { if (pending.length < QUEUE_MAX) pending.push(fn); return; }
        if (durum === 'oyna') fn();
    }

    // ── Fiziksel klavye ──
    function onKeyDown(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        // Odak oyun kökünün DIŞINDA bir etkileşimli öğedeyse (araç çubuğu "Ana sayfa"/"Tam ekran",
        // ileride bir form alanı) tuşu tarayıcıya bırak: Enter/Boşluk düğmeyi etkinleştirsin,
        // harf yazı alanına gitsin. Gövde odaktayken (normal oyun) davranış değişmez.
        const t = e.target;
        // Gizlenmiş bir düğme (az önce tıklanan "Tekrar Oyna") odakta kalabilir: çizilmiyorsa (getClientRects 0)
        // oyun tuşu işler; aksi hâlde çocuğun ilk basışları yutulurdu.
        if (t && t !== document.body && els.root && !els.root.contains(t)
            && typeof t.closest === 'function' && t.closest('button, a, input, textarea, select, [contenteditable]')
            && t.getClientRects().length > 0) return;
        const enter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
        const isSpace = !enter && (e.key === ' ' || e.code === 'Space');
        // Ses düğmesine Tab ile gelen çocuk onu Enter'la açabilsin
        if (enter && t && typeof t.closest === 'function' && t.closest('.kk-speech')) return;
        if (isSpace || enter) e.preventDefault();       // oyun alanı şeritte de kaymasın
        if (e.repeat) return;
        if (e.key === 'Shift') {               // ekrandaki Shift de çöker: "Shift nerede" eşlemesi
            const b = shiftEls[e.code === 'ShiftRight' ? 1 : 0];
            if (b) b.classList.add('is-down');
            shiftBasili = true;
            shiftGoster();
            return;
        }
        if (enter) { yaz(enterBasildi); return; }
        const tus = { key: e.key, code: e.code, shiftKey: e.shiftKey }, basis = { tus: e.code || e.key, an: performance.now() };
        const gorunen = isSpace ? SPACE : resolveKey(tus);
        if (!gorunen) return;
        e.preventDefault();
        if (shiftOn && shiftPointer === null) setShift(false);   // gerçek klavyeye geçen çocuğun ekranda açık kalan Shift'i
        flashKey(gorunen);
        yaz(() => press(isSpace ? SPACE : resolveKey(tus), basis));
    }
    function onKeyUp(e) {
        if (e.key !== 'Shift') return;
        const b = shiftEls[e.code === 'ShiftRight' ? 1 : 0];
        if (b) b.classList.remove('is-down');
        shiftBasili = false;
        shiftGoster();
    }
    function shiftleriKaldir() { shiftEls.forEach((b) => b.classList.remove('is-down')); shiftBasili = false; shiftGoster(); }

    // Enter Boşluk değildir: sıra Boşluk'taysa onu yakar, yanlış sayılmaz
    function enterBasildi() {
        if (expectedKey() !== SPACE) return;
        showHint();
        soyle('Enter değil, Boşluk: yanan uzun tuş.');
    }

    // Adaylar: e.key (işletim sistemi dizilimi) ve e.code'un TR Q kapağı. Beklenen karakterle uyuşan seçilir —
    // İngilizce dizilimde "i" veren KeyI hedef I iken I, Period hedef Ç iken Ç; uyuşmazsa ilk aday (yanlış geri bildirimi).
    function resolveKey(e) {
        const cands = [];
        if (typeof e.key === 'string' && e.key.length === 1) {
            const k = M.buyuk(e.key);
            if (TYPEABLE.has(k)) cands.push(k);
        }
        const m = CODE_MAP[e.code];
        if (m) cands.push(m[e.shiftKey ? 1 : 0]);
        const exp = expectedKey();
        if (exp && cands.includes(exp)) return exp;
        return cands[0] || null;
    }

    // Fiziksel basışta ekrandaki tuş da çöker — karakter ile tuş konumu eşlemesi pekişir
    function flashKey(key) {
        const b = keyEls[key];
        if (!b) return;
        b.classList.add('is-down');
        later(() => b.classList.remove('is-down'), DOWN_MS);
    }

    // ── Kısım / bölüm ──
    function stageNumber() {
        let n = stageIdx + 1;
        for (let i = 0; i < sectionIdx; i++) n += levels[i].stages.length;
        return n;
    }

    function startSection() {
        GameEngine.setTotal(levels[sectionIdx].stages.slice(stageIdx).reduce((n, s) => n + s.items.length, 0));
        startStage();
    }

    function startStage() {
        const kisim = levels[sectionIdx], root = els.root;
        stage = kisim.stages[stageIdx];
        queue = stage.order === 'fixed' ? stage.items.slice() : M.karistir(stage.items, Math.random);
        round = 0;
        stageKeys = 0; stageKeysRight = 0; hardKeys = {};
        missedKey = 0;
        pending = [];
        root.classList.remove('kk-game--key', 'kk-game--word', 'kk-game--sentence');
        root.classList.add('kk-game--' + stage.kind);
        root.classList.toggle('kk-game--iki', stage.kapak === 'iki');
        root.dataset.kisim = kisim.id;
        root.dataset.bolum = stageNumber() + '/' + TOTAL_STAGES;
        els.progress.lastChild.textContent = stageNumber() + '/' + TOTAL_STAGES;
        els.progress.title = kisim.name + ' · ' + stage.name;
        els.sahne.style.backgroundImage = resimYolu(kisim.manzara);

        els.shelf.innerHTML = '';
        for (let i = 0; i < queue.length; i++) els.shelf.appendChild(el('span', 'kk-slot'));
        replay(els.shelf, 'is-yeni');

        root.classList.remove('is-serit');
        if (els.main) els.main.remove();
        const cls = { key: 'kk-letter', word: 'kk-word', sentence: 'kk-line' }[stage.kind];
        els.main = el('div', cls);
        if (stage.kind === 'word') els.main.setAttribute('aria-label', 'Yazılacak kelime');
        els.card.appendChild(els.main);
        yerlestir();
        startRound();
    }

    // ── Tur ──
    function startRound() {
        round++;
        wrongThisRound = false;
        pos = 0;
        clearHint();
        if (shiftPointer === null) setShift(false);
        AudioManager.play('pop');

        target = M.hedefKur(stage, queue[round - 1], FOTO, HARF, Math.random);
        fotografKoy();
        const ch = target.metin;
        if (stage.kind === 'key') {
            const m = els.main;
            m.innerHTML = '';
            if (target.es) m.appendChild(el('span', 'kk-letter__es', target.es));
            m.appendChild(el('span', 'kk-letter__ana', ch));
            replay(m, 'kk-pop');
            const ad = M.ISARET[ch] || ch;
            if (target.es) soyle('Büyük ' + target.es + ', küçük ' + ch + ': aynı tuş. ' + (target.yanik ? 'Yanan tuşa bas!' : 'Bul ve bas!'));
            else if (stage.kapak === 'iki') soyle('Küçük ' + ch + ' hangi tuşta? Bul ve bas!');
            else soyle(stage.tip || (stage.hint === 'always' ? 'Yanan tuşa bas: ' + ad : 'Klavyede bul ve bas: ' + ad));
        } else if (stage.kind === 'word') {
            renderTiles();
            soyle(stage.tip || 'Sözcüğü yaz, sonra Boşluk tuşuna bas!');
        } else {
            renderLine();
            soyle(stage.tip || 'Cümleyi yaz, aralarda Boşluk tuşuna bas!');
        }
        metniSigdir();
        speak(target.oku);
        durum = 'oyna';
        armHint();
        while (pending.length && durum === 'oyna') pending.shift()();
    }

    // Yeni fotoğraf gri basılır; yazdıkça renklenen kopyası üstünde açılır
    function fotografKoy() {
        const manzara = levels[sectionIdx].manzara, no = round - 1;
        els.cam.innerHTML = '';
        const gri = resimOge(target.foto, no, manzara), renk = resimOge(target.foto, no, manzara);
        gri.classList.add('is-gri');
        renk.classList.add('is-renk');
        els.cam.appendChild(gri);
        els.cam.appendChild(renk);
        els.renk = renk;
        parcalariKes(els.cam, true);
        fotografAc();
        if (typeof els.foto.animate === 'function' && !reducedMotion()) {
            els.foto.animate([{ transform: 'translateY(-10px) rotate(-5deg)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        }
    }
    function fotografAc() {
        const top = M.vurus(stage, queue[round - 1]);
        // Fotoğrafın altına çocuğun yazdığı düşer (cümlede sıradaki sözcük)
        els.caption.textContent = target.metin.slice(target.metin.lastIndexOf(SPACE, pos - 1) + 1, pos);
        els.renk.style.clipPath = 'inset(0 ' + Math.round((1 - pos / top) * 1000) / 10 + '% 0 0)';
    }

    function renderTiles() {
        const m = els.main;
        m.innerHTML = '';
        [...target.metin].forEach((ch, i) => {
            const tile = el('span', 'kk-tile', ch);
            if (i === 0) tile.classList.add('is-current');
            m.appendChild(tile);
        });
        m.appendChild(el('span', 'kk-bosluk', 'Boşluk'));   // sözcüğün sonunda ne istendiği baştan görünür
    }

    // Cümle: kelime grupları satır sonunda bölünmez; boşluk önceki kelimenin sonunda durur (satır boşlukla başlamaz)
    function renderLine() {
        const line = els.main;
        line.innerHTML = '';
        line.setAttribute('aria-label', 'Yazılacak cümle: ' + target.metin);
        const words = target.metin.split(SPACE);
        words.forEach((w, wi) => {
            const group = el('span', 'kk-w');
            group.setAttribute('aria-hidden', 'true');
            [...w].forEach((c) => group.appendChild(el('span', 'kk-ch', c)));
            if (wi < words.length - 1) group.appendChild(el('span', 'kk-ch kk-ch--space'));
            line.appendChild(group);
        });
        line.querySelector('.kk-ch').classList.add('is-current');
    }

    function soyle(metin) { els.instruction.textContent = metin; }

    // ── İpucu: hedef tuş yanar ('always' hep; 'delayed' boşta kalınca ya da yanlışta). Shift karakterinde
    //    Shift tuşları da yanar. Kelimenin sonundaki Boşluk ("gönder") yeni kavram: hep yanar. ──
    function expectedKey() {
        if (!target || !stage) return null;
        if (stage.kind === 'key') return target.harfler[0];
        return pos < target.harfler.length ? target.harfler[pos] : SPACE;
    }
    function light(key, cls) {
        const b = keyEls[key];
        if (b) b.classList.add(cls);
        if (needsShift(key)) shiftEls.forEach((s) => s.classList.add(cls));
    }
    function armHint() {
        clearHint();
        const key = expectedKey();
        els.root.dataset.beklenen = key;
        if (stage.hint === 'always' || target.yanik || (stage.kind === 'word' && pos >= target.harfler.length)) {
            light(key, 'is-target');
            return;
        }
        hintTimer = setTimeout(() => { hintTimer = null; showHint(); }, HINT_DELAY_MS);
    }
    function showHint() {
        clearTimeout(hintTimer); hintTimer = null;
        const key = expectedKey();
        const b = keyEls[key];
        if (b && !b.classList.contains('is-target')) light(key, 'is-hint');
    }
    function clearHint() {
        clearTimeout(hintTimer); hintTimer = null;
        Object.keys(keyEls).forEach((k) => keyEls[k].classList.remove('is-target', 'is-hint'));
        shiftEls.forEach((s) => s.classList.remove('is-target', 'is-hint'));
        if (els.hand) els.hand.hidden = true;
    }
    // Aynı tuşta ikinci yanlış: el doğru tuşu gösterir (Shift gerekiyorsa önce onu, basılınca işaretin tuşunu)
    function eliKoy() {
        const key = expectedKey();
        const b = needsShift(key) && !shiftOn && !shiftBasili ? shiftEls[0] : keyEls[key];
        if (!b || !els.hand) return;
        const r = b.getBoundingClientRect(), o = els.root.getBoundingClientRect();
        const x = r.left - o.left + r.width / 2;
        els.hand.style.left = x + 'px';
        els.hand.style.transform = x + 56 > o.width ? 'scaleX(-1)' : '';     // sağ kenarda el soldan gösterir, ekrandan taşmaz
        els.hand.style.top = r.top - o.top + r.height * 0.62 + 'px';
        els.hand.hidden = false;
    }

    // ── Giriş ──
    function press(key, basis) {
        if (durum !== 'oyna' || !target || !key) return;
        const exp = expectedKey();
        if (key !== exp && M.ciftBasis(sonDogru, basis)) return;
        AudioManager.play('tap');
        if (key !== exp) { if (!missedKey) hardKeys[exp] = (hardKeys[exp] || 0) + 1; missedKey++; wrong(key); return; }
        sonDogru = basis;
        stageKeys++;
        if (!missedKey) stageKeysRight++;
        const yanlisti = missedKey > 0;
        missedKey = 0;
        yazEl = 1 - yazEl;
        tikirPoz('yaz_' + yazEl, 170);
        if (stage.kind === 'key' || (stage.kind === 'word' && pos >= target.harfler.length)) { correct(key); return; }
        advance(key, yanlisti);
    }

    function goodKey(key) {
        const b = keyEls[key];
        b.classList.remove('is-target', 'is-hint', 'is-wrong');
        b.classList.add('is-correct');
        later(() => b.classList.remove('is-correct'), 300);
    }

    function advance(key, yanlisti) {
        const cells = els.main.querySelectorAll(stage.kind === 'word' ? '.kk-tile' : '.kk-ch');
        cells[pos].classList.remove('is-current');
        cells[pos].classList.add('is-done');
        goodKey(key);
        pos++;
        fotografAc();
        if (pos < target.harfler.length) {
            cells[pos].classList.add('is-current');
            if (yanlisti) soyle(stage.kind === 'word' ? 'Doğru! Yazmaya devam et.' : 'Doğru! Cümleye devam et.');
            if (stage.tip && needsShift(target.harfler[pos])) soyle(stage.tip);   // sıra işarete geldi: bölümün Shift sözü yeniden yazar
            armHint();
        } else if (stage.kind === 'sentence') {
            correct(key);                        // cümle son karakterle biter
        } else {
            els.main.lastChild.classList.add('is-current');
            soyle('Şimdi Boşluk tuşuna bas!');
            armHint();                           // Boşluk yanar
        }
    }

    function correct(key) {
        durum = 'ara';
        clearHint();
        els.root.dataset.beklenen = '';
        callbacks.onCorrect();
        goodKey(key);
        if (stage.kind === 'word') els.main.lastChild.classList.add('is-done');

        const son = round >= queue.length;
        els.renk.style.clipPath = 'none';
        els.caption.textContent = target.ad;
        deftereYapistir(els.shelf.children[goz(round - 1)], target, round - 1, son);
        if (son) { durum = 'serit'; tikirPoz('sevin', LAST_ROUND_MS); saveStars(); later(endStage, LAST_ROUND_MS); }
        else later(startRound, NEXT_ROUND_MS);
    }

    /* Biten fotoğraf sözüyle birlikte yana çekilir, sonra deftere uçup yapışır (1,5 sn, arkada). Yeni hedefi bekletmez ve
       örtmez: beklerken manzaranın üstünde durur, geçerken küçülür. Uçan, gerçek fotoğrafın kopyasıdır.
       Hareket azaltılmışsa ya da animate yoksa doğrudan yerine konur. */
    function deftereYapistir(slot, h, no, son) {
        if (!slot) return;
        const manzara = levels[sectionIdx].manzara;
        const koy = () => {
            slot.appendChild(resimOge(h.foto, no, manzara));
            slot.classList.add('is-filled');
            parcalariKes(slot);
        };
        const r0 = els.root.getBoundingClientRect();
        const a = els.foto.getBoundingClientRect(), b = slot.getBoundingClientRect();
        const ucan = el('div', 'kk-foto kk-flyer');
        if (typeof ucan.animate !== 'function' || reducedMotion() || !a.width || !b.width) { koy(); return; }
        ucan.setAttribute('aria-hidden', 'true');
        const cam = el('div', 'kk-foto__cam');
        cam.appendChild(resimOge(h.foto, no, manzara));
        ucan.appendChild(cam);
        ucan.appendChild(el('div', 'kk-caption', h.ad));
        ucan.style.left = a.left - r0.left + 'px';
        ucan.style.top = a.top - r0.top + 'px';
        ucan.style.width = a.width + 'px';
        ucan.style.height = a.height + 'px';
        els.root.appendChild(ucan);
        parcalariKes(ucan, true);
        const ax = a.left + a.width / 2, ay = a.top + a.height / 2, x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay;
        const k = Math.min(b.width / a.width, b.height / a.height), m = els.sahne.getBoundingClientRect(), B = els.root.dataset.bicim;
        let bx = 0, by = -4, bk = 0.94;                                // bekleme yeri
        if (B === 'genis') { bk = Math.min(0.74, m.height * 0.8 / a.height); bx = m.right - 14 - a.width * bk / 2 - ax; by = m.top + 14 + a.height * bk / 2 - ay; }
        else if (B === 'dik') { bk = 0.86; bx = -a.width * 0.97; by = 0; }
        else if (m.width) { bk = 0.8; bx = -a.width * 0.35; by = a.height * 0.1; }
        const kare = (px, py, s, d) => 'translate(' + px + 'px,' + py + 'px) rotate(' + d + 'deg) scale(' + s + ')';
        const ust = B === 'genis' ? els.instruction.getBoundingClientRect() : null;   // geniş ekranda yolu yazının üstünden değil, yönerge sırasından geçer
        ucan.animate([
            { transform: kare(0, 0, 1, 0), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
            { transform: kare(bx, by, bk, -4), offset: 0.14, easing: 'linear' },
            { transform: kare(bx, by, bk, -4), offset: 0.55, easing: ust ? 'cubic-bezier(0.5, 0, 0.8, 0.6)' : 'cubic-bezier(0.77, 0, 0.175, 1)' },
            ...(ust ? [{ transform: kare((bx + x) / 2, ust.top + ust.height / 2 - ay, Math.min(bk, 0.34), 5), offset: 0.76, easing: 'cubic-bezier(0.2, 0.4, 0.3, 1)' }] : []),
            { transform: kare(x, y, k, 0) },
        ], { duration: FLY_MS, fill: 'forwards' });
        if (son) Particles.sparkle(ax, ay, 12);
        later(() => { ucan.remove(); koy(); }, FLY_MS);
    }

    function wrong(key) {
        const b = keyEls[key];
        if (b) { replay(b, 'is-wrong'); later(() => b.classList.remove('is-wrong'), 450); }
        if (!wrongThisRound) {
            wrongThisRound = true;
            callbacks.onWrong();                 // yalnız turun İLK yanlışı sayılır (el yordamı cezalanmaz)
        } else {
            AudioManager.play('error');
        }
        replay(els.card, 'kk-nudge');
        tikirPoz('gozluk', 1100);
        showHint();                              // yanlıştan sonra çocuk asla takılı kalmaz
        const kucuk = stage.kapak === 'iki' && (stage.kind === 'key' || target.metin[pos] !== target.harfler[pos]);
        soyle(M.yanlisSozu(key, expectedKey(), kucuk, SHIFT_OF));
        if (missedKey >= 2) eliKoy();
        speak(els.instruction.textContent);
    }

    const savedStageStars = () => Progress.getSettings()[STAGE_STARS_KEY] || {};
    const sectionStars = () => M.kisimYildizi(savedStageStars(), sectionIdx, levels[sectionIdx].stages.length);

    // Bölüm bitti: yıldızı hemen kaydedilir (yalnız yükselirse); kısım sonunda motora aynı değer gider.
    function saveStars() {
        const quality = M.bolumYildizi(stageKeysRight, stageKeys);
        try {
            const saved = savedStageStars();
            const key = M.anahtar(sectionIdx, stageIdx);
            if (quality > (Number(saved[key]) || 0)) Progress.saveSetting(STAGE_STARS_KEY, { ...saved, [key]: quality });
            Progress.setLevelStars(id, sectionIdx + 1, sectionStars());
            App.updateStarCounter();
        } catch (e) { console.warn('[KlavyeKasifi] yıldız şimdi yazılamadı, kısım sonunda yeniden denenecek', e); }
    }

    // Bölüm bitti: düğme yok — şerit gösterilir, sıradaki bölüm kendiliğinden başlar.
    function endStage() {
        durum = 'serit';
        clearHint();
        const section = levels[sectionIdx];
        const doneNo = stageNumber();
        if (stageIdx < section.stages.length - 1) {
            stageIdx++;
            const zor = M.zorTuslar(hardKeys);
            serit('Bölüm ' + doneNo + ' tamam!', zor, 'Sıradaki: ' + section.stages[stageIdx].name);
            els.shelf.classList.add('is-donuyor');          // sayfa döner
            later(() => { els.banner.classList.remove('is-visible'); els.shelf.classList.remove('is-donuyor'); startStage(); }, STAGE_BANNER_MS);
            return;
        }
        const stars = sectionStars();
        if (sectionIdx >= levels.length - 1) { finish(stars); return; }
        callbacks.onLevelUp(stars);              // motor yıldızı kaydeder, araç çubuğu sonraki kısma geçer
        sectionIdx++;
        stageIdx = 0;
        kisimSeridi(section, stars, levels[sectionIdx]);
        later(() => { els.banner.classList.remove('is-visible', 'is-kisim'); startSection(); }, SECTION_BANNER_MS);
    }

    function serit(baslik, zor, alt) {
        const b = els.banner;
        b.innerHTML = '';
        b.classList.remove('is-kisim');
        b.appendChild(el('div', 'kk-banner__title', baslik));
        const s = el('div', 'kk-zor');
        if (zor.length) {
            s.appendChild(el('span', 'kk-zor__soz', zor.length > 1 ? 'Şu tuşlara bir daha bak:' : 'Şu tuşa bir daha bak:'));
            zor.forEach((k) => s.appendChild(el('span', 'kk-zor__tus', k === SPACE ? 'Boşluk' : k)));
        } else s.appendChild(el('span', 'kk-zor__soz', 'Bütün tuşları ilk basışta buldun!'));
        b.appendChild(s);
        b.appendChild(el('div', 'kk-banner__sub', alt));
        b.classList.add('is-visible');
        els.root.classList.add('is-serit');
        zor.forEach((k) => light(k, 'is-hint'));         // klavyede de yanarlar: yerleri bir daha görülür
        AudioManager.play('flip');
        soyle(baslik);                                   // sıradaki bölümün adı şeritte yazar
    }

    // Kısım bitti: Tıkır durağın büyük fotoğrafını çeker, yıldızlar konar, sıradaki durağa yürür
    function kisimSeridi(kisim, yildiz, sonraki) {
        const b = els.banner;
        b.innerHTML = '';
        b.classList.add('is-kisim');
        const foto = el('div', 'kk-buyuk');
        const resim = el('div', 'kk-buyuk__resim');
        resim.style.backgroundImage = resimYolu(kisim.manzara);
        foto.appendChild(resim);
        const y = el('div', 'kk-banner__stars');
        y.setAttribute('aria-label', '3 üzerinden ' + yildiz + ' yıldız');
        for (let i = 0; i < 3; i++) {
            const s = el('span', 'kk-yildiz' + (i < yildiz ? ' is-dolu' : ''));
            if (G()) s.style.backgroundImage = 'url("' + window.OyunGorsel.yol('ortak', 'yildiz') + '")';
            y.appendChild(s);
        }
        foto.appendChild(y);
        foto.appendChild(el('div', 'kk-banner__title', kisim.durak + ' durağı tamam!'));
        foto.appendChild(el('div', 'kk-banner__sub', 'Sıradaki durak: ' + sonraki.durak + ' · ' + sonraki.name));
        b.appendChild(foto);
        const t = tikirTuval('kk-banner__tikir', true);
        b.appendChild(t);
        tikirCiz(t, 'foto');
        b.classList.add('is-visible');
        soyle(kisim.durak + ' durağı tamam! Sıradaki durak: ' + sonraki.durak + '.');
        AudioManager.play('star');
        // Yürüyüş: iki poz sırayla, tuval CSS ile sağa kayar
        let adim = 0;
        const yuru = () => {
            if (!els.banner || !els.banner.classList.contains('is-kisim')) return;
            t.classList.add('is-yuruyor');
            tikirCiz(t, 'yuru_' + (adim++ % 2));
            later(yuru, 190);
        };
        later(yuru, SECTION_BANNER_MS - 1500);
    }

    function finish(stars) {
        durum = 'kapali';
        clearHint();
        callbacks.onComplete(stars);
    }

    // ── Sesli okuma (isteğe bağlı; yalnız tr-TR sesi varsa): harfi, sözcüğü ve yönergeyi okur ──
    function trVoice() {
        try {
            if (!('speechSynthesis' in window)) return null;
            const tr = window.speechSynthesis.getVoices().filter((v) => /^tr/i.test(v.lang));
            // Cihaz-içi ses varsa onu seç; uzak (bulut) sesler okunacak metni tarayıcı üzerinden sunucuya yollar
            return tr.find((v) => v.localService) || tr[0] || null;
        } catch (e) { return null; }
    }
    function speak(text) {
        if (!speechOn || !text) return;
        if (typeof AudioManager.isEnabled === 'function' && !AudioManager.isEnabled()) return;
        const voice = trVoice();
        if (!voice) return;
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(M.kucuk(String(text)));
            u.lang = 'tr-TR';
            u.voice = voice;
            u.rate = 0.85;
            window.speechSynthesis.speak(u);
        } catch (e) { /* sesli okuma isteğe bağlı: sessizce vazgeç */ }
    }
    function buildSpeechToggle() {
        if (!('speechSynthesis' in window)) return null;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kk-speech';
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', 'Sesli oku');
        b.title = 'Sesli oku';
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="kk-speech__wave" d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke-width="2" stroke-linecap="round"/></svg>';
        b.hidden = true;
        const sync = () => {
            const available = !!trVoice();
            b.hidden = !available;
            if (!available) speechOn = false;
        };
        try {
            const s = Progress.getSettings();
            speechOn = !!(s && s.kkSpeech);
        } catch (e) { speechOn = false; }
        b.addEventListener('click', () => {
            speechOn = !speechOn;
            b.setAttribute('aria-pressed', String(speechOn));
            b.classList.toggle('is-on', speechOn);
            try { Progress.saveSetting('kkSpeech', speechOn); } catch (e) { /* ayar kaydı isteğe bağlı */ }
            if (speechOn) speak(els.instruction.textContent + ' ' + (target && stage.kind !== 'key' ? target.oku : ''));   // düğme yönergeyi de okur
            else { try { window.speechSynthesis.cancel(); } catch (e) { /* yok say */ } }
            b.blur();
        });
        b.classList.toggle('is-on', speechOn);
        b.setAttribute('aria-pressed', String(speechOn));
        sync();
        // Chrome sesleri geç yükler
        if (b.hidden) { try { on(window.speechSynthesis, 'voiceschanged', sync); } catch (e) { /* olay yoksa düğme gizli kalır */ } }
        return b;
    }

    function birak() {
        clearTimers();
        durum = 'kapali';
        pending = [];
        if (gozcu) { gozcu.disconnect(); gozcu = null; cancelAnimationFrame(boyKare); }
        dinleyen.forEach(([h, o, f, s]) => { try { h.removeEventListener(o, f, s); } catch (e) { /* yok say */ } });
        dinleyen = [];
        els = {}; keyEls = {}; shiftEls = []; target = null; stage = null; keyRects = null;
    }

    function destroy() {
        birak();
        try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { /* yok say */ }
        if (container) container.innerHTML = '';
    }

    return { id, levels, init, destroy };
})();
