/* ============================================
   On Parmak — on parmak klavye oyunu (Türkçe Q, 6–12 yaş), hub-içi modül
   --------------------------------------------
   Dünya "On Kukla" (29 Aralık 2026): parmak kuklası tiyatrosu. Her parmağın kuklası ve rengi var; ekran klavyesi o
   renklerle boyalı, eller klavyenin altından çıkar (on-parmak-ekran.js).
   Akış (spec docs/on-parmak-tasarim-2026-10-15.md §3): başlangıç seçici → bölümler kendiliğinden geçer.
   Kısım = motor seviyesi (data/games.json levels = ON_PARMAK_ICERIK.length); kısım sonu callbacks.onLevelUp
   (katman yok), yalnız SON kısım callbacks.onComplete (kutlama katmanı; "Tekrar Oyna" yeni init → seçici).
   Bölüm türleri: 'kutu' (tanıtım ekranları + 7'li kutu sayfaları), 'satir' (3 görünür satır, canlı hız + doğruluk) ve
   'oyun' (mini oyun, aşağıda). Yanlışta ikisi de bekler, doğru tuşu ve parmağı gösterir. Her karakter BİR kez sayılır:
   ilk basışı doğru mu. Satırda çocuk yanlışı fark etmeden yazmayı sürdürürse (sıradaki karakter gelirse) imleç kaçan
   harfi atlar: tek fazla/eksik basış satırın kalanını kaydırmaz.
   Bölüm sonu sonuç şeridi; doğruluk < %80 → aynı bölüm yine; ikinci tekrardan sonra metin kısalır (en çok 2 yıldız),
   mini oyun yavaşlar: çocuk bir bölümde takılıp kalmaz.
   Oyun bölümü (tur:'oyun', spec §6.1, sapma 9): window.OnParmakOyunlari[bolum.oyun].baslat(alan, { metin, el, tohum },
   { tus(dogruMu), bitti({ canliBitti }), hedef(ch|null), duyuru(metin) }) → tutamaç { bas(ch), devamTusu(), duraklat(acik) }.
   Oyun adı Object.prototype.hasOwnProperty ile aranır ('constructor' gibi miras adlar oyun sayılmaz). tohum = genel bölüm
   numarası (belirleyici; tekrar aynı sahne). Tuşlar oyuna YALNIZ bu modülün keydown yolundan gelir (oyun dinleyici
   kurmaz): her tuşta (Shift/Enter/Caps dahil; Caps durmasından ve yazılabilirlikten ÖNCE) tutamaç.devamTusu() çağrılır —
   true = yutuldu (sekme dönüşü "Devam etmek için bir tuşa bas"; sayılmaz); sonra karakterOf karakteri bas(ch)'a gider.
   Caps Lock oyunu da durdurur: capsGuncelle → tutamaç.duraklat(acik) (bölüm Caps açıkken başlarsa oyunBaslat'ta);
   kapanınca hemen sürer, açıkken devam tuşu oyunu sürdürmez. Ekran tuşuna dokunma da aynı yol (Shift dahil: dokunusShift). tus() doğruluk sayımına (her basış ilk basıştır), hedef() klavye vurgusuna ve
   data-beklenen'e; duyuru() (can kaybı, "Oyun durdu") kalıcı aria-live bölgesine — yalnız oyun sürerken (sonuç duyurusunu
   ezmez). bitti → bolumYildizi({ dogruluk, hiz, hedefHiz: yok (oyunda hız şartı yok), canliBitti }) → aynı
   sonuç şeridi; öncelik: önce %80 (hiç basmadan canları bitirmek de tekrar), sonra can (en çok 1 yıldız, akış sürer).
   Oyun bölüm değişiminde, kısım sonunda ve destroy()'da durdur() edilir. Bilinmeyen oyun adı → console.error + bölüm atlanır.
   Oyun bölümünde ekran klavyesi küçülür (css .op-oyun[data-tur="oyun"]). ayar.hizKat: çocuğun son hızı / hedef hız.
   Eller her kısımda açık (El düğmesi kapatır). Fiziksel klavyesi olmayan aygıtta (dokunmatik) ve dar ekranda klavye
   ekranı doldurur, eller yoktur; ekran tuşlarına parmakla basılır, fareyle basılmaz; ilk gerçek tuş basışında masaüstü düzenine döner.
   Yıldız: her bölüm geçildiği ANDA, kısımdaki payıyla yazılır (yildizYaz): çıkan çocuk yitirmez, yalnız son bölümü
   oynayan da bütün kısmın yıldızını almaz. Her bölümün EN İYİ yıldızı saklanır (ayar opBolumYildiz) → pay girişler
   arasında birikir, kısmı günlere bölen çocuk da 3 yıldız alır. Kısım sonunda motora aynı değer gider.
   Ölçüm: window.OnParmakOlcum (saf). Ekran klavyesi + eller: window.OnParmakEkran. Fiziksel tuş = konum:
   window.KlavyeDizilim.karakterOf(e) (plan sapma 3). Caps Lock açıkken basışlar yok sayılır (sapma 8);
   Enter/Backspace yazmada yok sayılır, Enter yalnız sonuç şeridini geçer (ilk 400 ms hariç, sapma 7).
   Motorun onCorrect/onWrong'u tuş başına ÇAĞRILMAZ (ses tekrarı + sayaç şişmesi); yıldızı modül hesaplar.
   Güvenlik: içerik ve basılan karakter textContent ile; veriyle innerHTML yok (yalnız innerHTML = '' temizliği).
   ============================================ */

const OnParmak = (() => {
    const id = 'on-parmak';
    const levels = window.ON_PARMAK_ICERIK;          // kısım listesi = motor seviyeleri

    const KUTU_SAYFA = 7;            // kutulu alıştırmada bir sayfadaki kutu
    const SERIT_ALISTIR_MS = 1200;   // tanıtım → "Şimdi alıştıralım" şeridi
    const SONUC_MS = 2500;           // sonuç şeridi kendiliğinden kalkar
    const ENTER_KILIT_MS = 400;      // şerit açıldıktan sonra refleks Enter yok sayılır
    const KISIM_SERIT_MS = 2800;     // kısım geçiş şeridi
    const GECER_DOGRULUK = 80;       // hedef (yalnız metin için; karar OnParmakOlcum.bolumYildizi'nde)
    const YILDIZ_AYARI = 'opBolumYildiz';   // { k5b1: 3 } = 5. kısım 1. bölümün en iyi yıldızı (kaldığı yer değil, gösterilmez)

    // Parmak adı (tanıtım cümlesi): "F tuşuna sol işaret parmağınla bas."
    const PARMAK_ILE = {
        'sol-serce': 'sol serçe parmağınla', 'sol-yuzuk': 'sol yüzük parmağınla',
        'sol-orta': 'sol orta parmağınla', 'sol-isaret': 'sol işaret parmağınla',
        'sag-isaret': 'sağ işaret parmağınla', 'sag-orta': 'sağ orta parmağınla',
        'sag-yuzuk': 'sağ yüzük parmağınla', 'sag-serce': 'sağ serçe parmağınla',
        basparmak: 'başparmağınla',
    };
    const KARAKTER_ADI = { ' ': 'Boşluk', ',': 'Virgül', '.': 'Nokta', '?': 'Soru işareti', '!': 'Ünlem', ':': 'İki nokta',
        ';': 'Noktalı virgül', "'": 'Kesme', '"': 'Tırnak', '(': 'Ayraç aç', ')': 'Ayraç kapat', '-': 'Kısa çizgi' };
    const YONERGE = { kutu: 'Yanan tuşa, elin gösterdiği parmakla bas.', satir: 'Metni yaz. Yanılırsan doğru tuş parlar: ona bas, devam et.' };
    const YONERGE_DOKUN = { kutu: 'Yanan tuşa dokun.', satir: 'Metni yaz. Yanılırsan doğru tuş parlar.' };
    const KISALT = [1, 1, 0.55, 0.34];      // kaçıncı deneme → metnin ne kadarı (0: ilk, 1: ilk tekrar tam)
    const KISA_YILDIZ = 2;                  // kısaltılmış metinle en çok
    const OYUN_YONERGE = { balon: 'Oklu ponponun harfine bas.', canavar: 'Kelimeyi yaz, Boşluk ile ipi çek.',
        baloncuk: 'Fenerin ilk harfine bas, kelimeyi bitir.', elma: 'Etiketin ilk harfine bas, kelimeyi bitir.' };
    // Afişteki kuklalar (kısım sırasıyla): o kısımda en çok çalışan parmaklar
    const AFIS = [['sol-isaret', 'sag-isaret'], ['sol-orta', 'sag-isaret'], ['sol-yuzuk', 'sag-orta'], ['sol-serce', 'sag-serce'],
        ['sol-orta', 'sag-yuzuk'], ['sol-serce', 'basparmak'], ['sol-isaret', 'sol-orta', 'sag-serce']];
    // Oyun tanımı: yalnız OnParmakOyunlari'nın KENDİ özelliği (miras adlar — constructor, toString … — oyun değildir)
    function oyunTanimi(ad) {
        const t = window.OnParmakOyunlari;
        return t && Object.prototype.hasOwnProperty.call(t, ad) ? t[ad] : null;
    }

    let container = null;
    let callbacks = null;
    let els = {};
    let ekran = null;
    let timers = [];
    let keydownHandler = null;
    // Odak kaynağı: Chrome bir tuşa basılınca odaktaki öğeyi :focus-visible yapar (keydown'dan ÖNCE) → fareyle mi
    // odaklandığı kendimiz izlenir. sonGirdi: son girdi türü; fareOdak: fareyle/dokunarak odak almış öğe.
    let sonGirdi = 'tus';
    let fareOdak = null;
    const isaretGirdisi = () => { sonGirdi = 'isaret'; };
    const odakGirdi = (e) => { fareOdak = sonGirdi === 'isaret' ? e.target : null; };
    let pendingStart = null;  // seçiciden: { bolum } — GameEngine.startGame ile gelen sıradaki init'te tüketilir

    // Oturum içi tercih (kaydedilmez)
    let elAcik = true;
    let klavyeAcik = true;
    let fizikselTus = false;  // bu oturumda gerçek bir tuşa basıldı → dokunmatik aygıtta da masaüstü düzeni
    let boyutHandler = null;

    // Akış durumu
    let kisimIdx = 0;
    let bolumIdx = 0;
    let mod = 'yok';          // 'tanitim' | 'serit' | 'kutu' | 'satir' | 'oyun' | 'sonuc' | 'gecis' | 'bitti'
    let capsAcik = false;

    // Bölüm ölçümü
    let metin = '';
    let poz = 0;              // sıradaki karakter
    let dogruIlk = 0;
    let toplamBasis = 0;
    let baslangic = 0;        // ilk sayılan basışın zamanı (ms); 0 = henüz basılmadı
    let bitis = 0;
    let hataliPoz = false;    // bu karakterde yanlış basıldı: imleç bekliyor, doğru tuş parlıyor
    let deneme = 0;           // bu bölümün kaçıncı tekrarı
    let kacanBasis = null;    // satır: imleci bekleten basış
    let harfDurum = [];       // satır: karakter → '' | 'is-dogru' | 'is-duzeltildi' | 'is-yanlis' (yeniden bölünce korunur)
    let sonHizlar = [];       // son yazma bölümlerinde hız / hedef hız (mini oyunun temposu)
    let tanitimAdimlari = [];
    let tanitimIdx = 0;
    let sonucAcilis = 0;
    let seritDuyuru = '';     // açık sonuç/kısım şeridinin duyurusu: Caps duyurusu onu ezmesin, ardına eklensin
    let satirlar = [];        // satır motoru: [{ dugum, bas, son }]
    let harfDugumleri = [];   // satır motoru: karakter → <span>
    let etkinSatir = -1;
    let gorunenSatir = 3;     // sahneye sığan satır (1-3)
    let oyun = null;          // oyun bölümü: { ad, tutamac } (etkin mini oyun)
    let oyunHedef = null;     // oyunun beklediği karakter (hedef() geri çağrısı)
    let oyunDogru = 0;        // oyunda doğru basış (hız için yazılan karakter)
    let sonBasilan = null;    // oyuna iletilen son karakter (tus() geri çağrısında ekranda gösterilir)

    function later(fn, ms) {
        const t = setTimeout(() => { timers = timers.filter((x) => x !== t); fn(); }, ms);
        timers.push(t);
        return t;
    }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function el(tag, cls, text) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }
    const simdi = () => Date.now();
    const kisim = () => levels[kisimIdx];
    const bolum = () => kisim().bolumler[bolumIdx];
    function genelNo(ki, bi) {
        let n = bi + 1;
        for (let i = 0; i < ki; i++) n += levels[i].bolumler.length;
        return n;
    }
    const TOPLAM_BOLUM = levels.reduce((n, k) => n + k.bolumler.length, 0);
    // Tuş kapağındaki biçim: harf büyük (Türkçe kuralı: i → İ), diğerleri olduğu gibi
    const kapak = (ch) => (ch === ' ' ? 'Boşluk' : ch.toLocaleUpperCase('tr-TR'));
    const gorunur = (ch) => (ch === ' ' ? '␣' : ch);
    const harfMi = (ch) => ch.toLocaleLowerCase('tr-TR') !== ch.toLocaleUpperCase('tr-TR');
    const basHarf = (m) => m.charAt(0).toLocaleUpperCase('tr-TR') + m.slice(1);
    // Karakterin okunuşu; I ile İ hiçbir yerde karışmasın diye ikisi her zaman noktasıyla anılır
    function karakterAdi(ch) {
        if (KARAKTER_ADI[ch]) return KARAKTER_ADI[ch];
        if (ch === 'ı') return 'Noktasız ı';
        if (ch === 'i') return 'Noktalı i';
        if (ch === 'I') return 'Büyük noktasız I';
        if (ch === 'İ') return 'Büyük noktalı İ';
        if (!harfMi(ch)) return ch;
        return ch === ch.toLocaleUpperCase('tr-TR') ? 'Büyük ' + ch : kapak(ch) + ' harfi';
    }
    // Tanıtım cümlesindeki tuş adı: "F", "Boşluk", "Noktasız I", "virgül"
    function tusAdi(ch, basta) {
        if (ch === 'ı') return 'Noktasız I';
        if (ch === 'i') return 'Noktalı İ';
        if (ch === ' ') return kapak(ch);
        if (KARAKTER_ADI[ch]) return basta ? KARAKTER_ADI[ch] : KARAKTER_ADI[ch].toLocaleLowerCase('tr-TR');
        return harfMi(ch) ? kapak(ch) : ch;
    }
    // Cümle = dizge ya da { g: kalın dizge } parçaları → düğümler / düz metin (duyuru)
    const cumleYaz = (kap, parcalar) => { kap.innerHTML = ''; parcalar.forEach((p) => kap.append(p.g ? el('strong', '', p.g) : p)); return kap; };
    const cumleMetni = (parcalar) => parcalar.map((p) => p.g || p).join('');
    function yardimCumlesi(ch) {
        const p = window.KlavyeDizilim.parmaklarOf(ch).map((x) => PARMAK_ILE[x]);
        if (p.length > 1) return [{ g: karakterAdi(ch) }, ': ', { g: p[0] }, ' Shift’i tut, ', { g: p[1] }, ' bas.'];
        return [{ g: karakterAdi(ch) }, ' burada: ', { g: (p[0] || '').replace(/la$/, '') }, '.'];
    }

    // ── Öğrenilen tuşlar, sayı sırası ──
    // Bu bölüme kadarki metinlerde geçen her karakter öğrenilmiş sayılır (içerik kuralı: metin yalnız öğrenilen tuşları kullanır)
    function ogrenilenler() {
        const kume = new Set();
        for (let ki = 0; ki <= kisimIdx; ki++) {
            levels[ki].bolumler.forEach((b, bi) => {
                if (ki === kisimIdx && bi > bolumIdx) return;
                for (const c of b.metin) kume.add(c);
            });
        }
        return kume;
    }
    const SAYI_KODLARI = new Set(window.KlavyeDizilim.SATIRLAR[0].map((t) => t.code));
    const kisimSayili = (ki) => levels[ki].bolumler.some((b) => [...b.metin].some((c) => {
        const t = window.KlavyeDizilim.tusOf(c);
        return t && SAYI_KODLARI.has(t.code);
    }));

    // ── Kurulum ──
    function init(gameArea, level, cbs) {
        container = gameArea;
        callbacks = cbs;
        clearTimers();
        kisimIdx = Math.min(Math.max(level, 1), levels.length) - 1;
        mod = 'yok';
        capsAcik = false;
        const start = pendingStart;
        pendingStart = null;
        GameEngine.setTotal(TOPLAM_BOLUM);

        // "Tekrar Oyna" düğmesinden kalan bayat odak: ilk basış oyuna gitsin
        const ae = document.activeElement;
        if (ae && ae !== document.body && !gameArea.contains(ae)) { try { ae.blur(); } catch (e) { /* yok say */ } }
        // Hub kartı, derin bağlantı ve "Tekrar Oyna" seçiciyi açar; tuş dinleyicisi seçimden SONRA kurulur
        // (seçicide Enter/Boşluk düğmeyi etkinleştirsin, oyun yutmasın)
        if (!start) { seciciKur(); return; }
        bolumIdx = Math.min(start.bolum, kisim().bolumler.length - 1);
        deneme = 0;
        oyunKur();
        keydownHandler = onKeyDown;
        document.addEventListener('keydown', keydownHandler);
        sonGirdi = 'tus'; fareOdak = null;
        document.addEventListener('pointerdown', isaretGirdisi, true);
        document.addEventListener('focusin', odakGirdi, true);
        boyutHandler = boyutDegisti;
        window.addEventListener('resize', boyutHandler);
        kisimBaslat();
    }

    // Kukla resmi (süs): kendi SVG'sinde, dayanağı alt ortada
    function kuklaCiz(parmak, yuz, sinif) {
        const O = window.OnParmakOyunOrtak;
        const kap = el('span', 'op-kukla' + (sinif ? ' ' + sinif : ''));
        kap.setAttribute('aria-hidden', 'true');
        const svg = O.svgEl('svg', { viewBox: '-62 -242 124 244', focusable: 'false' }, kap);
        O.resim('k_' + window.OnParmakEkran.KUKLA[parmak].ad + '_' + yuz, svg, { aynala: parmak.startsWith('sag-') });
        return kap;
    }

    // Tiyatronun resimleri CSS'e değişkenle gider (adres sürüm damgalı; resim yoksa düz renk kalır)
    function dekorYaz(root) {
        ['perde', 'sacak', 'zemin'].forEach((ad) => {
            const yol = window.OnParmakOyunOrtak.resimYolu(ad);
            if (yol) root.style.setProperty('--op-r-' + ad, 'url("' + yol + '")');
        });
        root.append(el('div', 'op-perde op-perde--sol'), el('div', 'op-perde op-perde--sag'));
    }

    // ── Başlangıç seçici: 7 afiş (kısım) + seçili kısmın numaralı biletleri + "Başla". İlk odak Başla (Enter = baştan) ──
    // Bütün biletler DOM'da durur (derin bağlantı, araçlar ve testler numarayla başlatır); yalnız seçili kısmınki görünür.
    function seciciKur() {
        container.innerHTML = '';
        const root = el('div', 'op-picker');
        dekorYaz(root);
        const bas = el('div', 'op-picker__bas');
        bas.appendChild(el('h2', 'op-picker__title', 'Nereden başlamak istersin?'));
        const ipucu = el('p', 'op-picker__ipucu');
        // Tuş kapağı + ek tek parça: "F’de" satır sonunda bölünmesin
        const tusEk = (harf) => { const s = el('span', 'op-picker__tus'); s.append(el('strong', '', harf), '’de'); return s; };
        if (dokunmatik()) ipucu.textContent = 'Burada harflerin yerini dokunarak öğrenirsin. On parmakla yazmak için klavyeli bir bilgisayar gerekir.';
        else ipucu.append('Sol işaret parmağın ', tusEk('F'), ', sağ işaret parmağın ', tusEk('J'), ' dursun: bu iki tuşta küçük birer çizgi var.');
        bas.appendChild(ipucu);
        root.appendChild(bas);

        const afisler = el('div', 'op-picker__afisler');
        afisler.setAttribute('role', 'group');
        afisler.setAttribute('aria-label', 'Kısımlar');
        const alt = el('div', 'op-picker__alt');
        const altBas = el('p', 'op-picker__secili');
        alt.appendChild(altBas);
        const kartlar = [], gruplar = [];
        let secili = -1;
        const basla = el('button', 'op-picker__kisim');
        basla.type = 'button';
        basla.append(el('span', 'op-picker__basla', 'Başla'));
        const aralik = (si) => genelNo(si, 0) + '–' + genelNo(si, levels[si].bolumler.length - 1);
        function sec(si) {
            secili = si;
            kartlar.forEach((k, i) => k.setAttribute('aria-pressed', String(i === si)));
            gruplar.forEach((g, i) => { g.hidden = i !== si; });
            altBas.textContent = '';
            altBas.append(el('strong', '', levels[si].ad), el('span', 'op-picker__aralik', 'Bölüm ' + aralik(si)));
            basla.setAttribute('aria-label', 'Başla: Kısım ' + (si + 1) + ', ' + levels[si].ad + ', bölüm ' + genelNo(si, 0));
        }
        levels.forEach((k, si) => {
            const kart = el('button', 'op-picker__kart');
            kart.type = 'button';
            kart.dataset.kisim = String(si + 1);
            const sahne = el('span', 'op-picker__sahne');
            (AFIS[si] || []).forEach((p) => sahne.appendChild(kuklaCiz(p, 'dur')));
            const yazi = el('span', 'op-picker__yazi');
            yazi.append(el('span', 'op-picker__no', 'Kısım ' + (si + 1)), el('span', 'op-picker__ad', k.ad), el('span', 'op-picker__ornek', k.ornek));
            kart.append(sahne, yazi);
            kart.setAttribute('aria-label', 'Kısım ' + (si + 1) + ', ' + k.ad + ', bölüm ' + aralik(si));
            // Seçili afişe ikinci tıklama da başlatır
            kart.addEventListener('click', () => { if (secili === si) { startFrom(si, 0); return; } AudioManager.play('tap'); sec(si); });
            afisler.appendChild(kart);
            kartlar.push(kart);
            const cipler = el('div', 'op-picker__bolumler');
            cipler.setAttribute('role', 'group');
            cipler.setAttribute('aria-label', k.ad + ' bölümleri');
            k.bolumler.forEach((b, ti) => {
                const no = genelNo(si, ti);
                const c = el('button', 'op-picker__bolum' + (b.tur === 'oyun' ? ' op-picker__bolum--oyun' : ''), String(no));
                c.type = 'button';
                c.dataset.bolumSec = String(no);
                c.title = 'Bölüm ' + no + ': ' + b.ad;
                c.setAttribute('aria-label', c.title);
                c.addEventListener('click', () => startFrom(si, ti));
                cipler.appendChild(c);
            });
            gruplar.push(cipler);
            alt.appendChild(cipler);
        });
        basla.addEventListener('click', () => startFrom(secili, 0));
        alt.appendChild(basla);
        root.append(afisler, alt);
        container.appendChild(root);
        els = { root };
        sec(0);
        try { basla.focus({ preventScroll: true }); } catch (e) { /* yok say */ }
    }

    function startFrom(si, ti) {
        AudioManager.play('tap');
        pendingStart = { bolum: ti };
        GameEngine.startGame(GameEngine.getCurrentGame(), si + 1);   // araç çubuğu + yıldız kaydı seçilen kısma
    }

    // Birincil girdisi dokunma olan aygıt (telefon, tablet). Dokunmatik ekranlı Windows dizüstü buraya girmez: faresi var.
    function dokunmatik() {
        if (fizikselTus) return false;
        try { return window.matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) { return false; }
    }

    // ── Oyun DOM'u ──
    function oyunKur() {
        container.innerHTML = '';
        const root = el('div', 'op-oyun');
        dekorYaz(root);

        const ust = el('div', 'op-ust');
        const ilerleme = el('div', 'op-ilerleme');
        const ilerlemeNo = el('span', 'op-ilerleme__no');
        const ilerlemeAd = el('span', 'op-ilerleme__ad');
        ilerleme.append(ilerlemeNo, ilerlemeAd);
        ust.appendChild(ilerleme);
        const dugmeler = el('div', 'op-dugmeler');
        const elDugme = dugmeKur('El', IKON_EL, () => { elAcik = !elAcik; ekranGuncelle(); });
        const klavyeDugme = dugmeKur('Klavye', IKON_KLAVYE, () => { klavyeAcik = !klavyeAcik; ekranGuncelle(); });
        dugmeler.append(elDugme, klavyeDugme);
        ust.appendChild(dugmeler);
        root.appendChild(ust);

        const caps = el('div', 'op-caps');
        caps.hidden = true;
        caps.appendChild(el('strong', 'op-caps__baslik', 'Büyük harf kilidi açık'));
        caps.appendChild(el('span', 'op-caps__metin', 'Kapatmak için Caps Lock tuşuna bas.'));

        // Sahne sabit yükseklikte (css): bölüm türü ve Caps uyarısı klavyeyi dikeyde oynatmaz — uyarı sahnenin üstüne biner
        const sahne = el('div', 'op-sahne');
        const yonerge = el('p', 'op-yonerge');
        sahne.appendChild(yonerge);
        const alan = el('div', 'op-alan');
        sahne.appendChild(alan);
        const olcum = el('div', 'op-olcum');
        const hizDeger = el('span', 'op-olcum__deger');
        const dogrulukDeger = el('span', 'op-olcum__deger');
        const hizKutu = el('span', 'op-olcum__oge op-olcum__oge--hiz');
        hizKutu.append(hizDeger, el('span', 'op-olcum__birim', ' kelime/dk'));
        const dogrulukKutu = el('span', 'op-olcum__oge op-olcum__oge--dogruluk');
        dogrulukKutu.append(el('span', 'op-olcum__birim', 'doğruluk '), dogrulukDeger);
        olcum.append(hizKutu, dogrulukKutu);
        olcum.setAttribute('aria-hidden', 'true');   // her basışta değişir; ekran okuyucuya bölüm sonunda tek özet
        ust.insertBefore(olcum, dugmeler);           // saçakta durur: sahnenin yüksekliğini yemez
        const serit = el('div', 'op-serit');
        serit.setAttribute('aria-hidden', 'true');   // aynı bilgi canlı bölgede duyurulur
        sahne.appendChild(serit);
        sahne.appendChild(caps);
        root.appendChild(sahne);

        const ekranKap = el('div', 'op-ekran-kap');
        root.appendChild(ekranKap);

        const canli = el('div', 'op-canli');
        canli.setAttribute('aria-live', 'polite');
        canli.setAttribute('role', 'status');
        root.appendChild(canli);

        container.appendChild(root);
        ekran = window.OnParmakEkran.olustur(ekranKap, { el: !darMi(), klavye: klavyeAcik, dokunmatik: darMi(), basinca: dokunusBasis, shiftte: dokunusShift });
        els = { root, ilerlemeNo, ilerlemeAd, elDugme, klavyeDugme, caps, sahne, yonerge, alan, olcum,
            hizDeger, dogrulukDeger, serit, canli };
    }

    // Düğme simgeleri (telefonda yazının yerine; 24×24 çizgi, Lucide "hand" / "keyboard" biçiminden, ISC).
    // Kapalıyken çapraz çizgi görünür (css): renk dışında biçim de değişir.
    const IKON_EL = ['M18 11V6a2 2 0 0 0-4 0', 'M14 10V4a2 2 0 0 0-4 0v2', 'M10 10.5V6a2 2 0 0 0-4 0v8',
        'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15'];
    const IKON_KLAVYE = ['M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
        'M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8'];
    function ikonKur(yollar) {
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('class', 'op-dugme__ikon');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        yollar.concat('M3 3l18 18').forEach((d, i, a) => {
            const p = document.createElementNS(NS, 'path');
            p.setAttribute('d', d);
            if (i === a.length - 1) p.setAttribute('class', 'op-dugme__kapali');
            svg.appendChild(p);
        });
        return svg;
    }

    function dugmeKur(ad, ikon, fn) {
        const b = el('button', 'op-dugme');
        b.type = 'button';
        b.append(ikonKur(ikon), el('span', 'op-dugme__ad', ad));
        b.title = ad + ' çizimini göster / gizle';
        b.setAttribute('aria-pressed', 'true');
        b.addEventListener('mousedown', (e) => e.preventDefault());   // fareyle odak almasın: Boşluk düğmeye gitmesin
        b.addEventListener('click', fn);
        return b;
    }

    // Klavye kapalıyken eller de gizlenir (el yalnız klavyenin üstünde anlamlı); "El" düğmesi o sırada devre dışı
    function ekranGuncelle() {
        if (!ekran) return;
        const tekGirdi = dokunmatik();            // fiziksel klavye yok: ekran klavyesi gizlenemez, düğmesi de yok
        const kAcik = klavyeAcik || tekGirdi;
        const elGoster = kAcik && elAcik && !darMi();
        ekran.goster({ el: elGoster, klavye: kAcik });
        els.klavyeDugme.setAttribute('aria-pressed', String(kAcik));
        els.elDugme.setAttribute('aria-pressed', String(elGoster));
        els.elDugme.disabled = !kAcik;
        els.elDugme.hidden = darMi();
        els.klavyeDugme.hidden = tekGirdi;
    }

    // Dar düzen: dokunmatik aygıt ya da küçük pencere → tuşlar ekranı doldurur, eller yok
    const darMi = () => dokunmatik() || (container && container.clientWidth < 600);

    function ekranAyarla() {
        if (!ekran) return;
        const dar = darMi();
        els.root.classList.toggle('op-oyun--dar', dar);
        els.root.classList.toggle('op-oyun--sayili', kisimSayili(kisimIdx));
        ekran.ayarla({ sayi: kisimSayili(kisimIdx), ogrenilen: ogrenilenler(), dokunmatik: dar });
        ekranGuncelle();
    }

    // Pencere değişti, tablet döndü: klavye düzeni ve satır bölünmesi yeniden kurulur (yazılan harfler korunur)
    function boyutDegisti() {
        if (!ekran) return;
        ekranAyarla();
        if (mod === 'satir') satirDiz();
    }

    function duyur(metin) {
        if (!els.canli) return;
        // Aynı metin art arda gelirse de okunsun: önce boşalt, sonraki görevde yaz
        els.canli.textContent = '';
        later(() => { if (els.canli) els.canli.textContent = metin; }, 30);
    }

    function durumYaz() {
        const r = els.root;
        if (!r) return;
        r.dataset.mod = mod;
        r.dataset.kisim = String(kisimIdx + 1);
        r.dataset.bolum = genelNo(kisimIdx, bolumIdx) + '/' + TOPLAM_BOLUM;
        r.dataset.beklenen = beklenen() || '';
    }

    function beklenen() {
        if (mod === 'tanitim') {
            const a = tanitimAdimlari[tanitimIdx];
            return a ? (a.shift ? 'Shift' : a.ch) : null;
        }
        if (mod === 'kutu' || mod === 'satir') return poz < metin.length ? metin[poz] : null;
        if (mod === 'oyun') return oyunHedef;
        return null;
    }

    // ── Fiziksel klavye ──
    function onKeyDown(e) {
        sonGirdi = 'tus';
        if (!fizikselTus && e.code) { fizikselTus = true; boyutDegisti(); }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        const enter = e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter';
        const bosluk = e.code === 'Space' || e.key === ' ';
        // Odak görünür bir etkileşimli öğede (araç çubuğu, oyun içindeki El/Klavye düğmesi):
        // - FAREYLE odaklanmışsa (fareOdak) ve tuş yazılabilirse (Boşluk dahil) odak bırakılır, basış oyuna
        //   gider (spec §8 "yazma odağı kaybolursa tuş geri getirir"; Boşluk düğmeyi tetiklemez — keydown'da preventDefault);
        // - KLAVYEYLE odaklanmışsa Tab/Escape/Enter/Boşluk tarayıcının (düğmeyi etkinleştirir); oyun dışı öğede her tuş.
        const etkilesimli = t && t !== document.body && typeof t.closest === 'function'
            && t.closest('button, a, input, textarea, select, [contenteditable]') && t.getClientRects().length > 0;
        if (etkilesimli) {
            const fareyle = t === fareOdak && !t.closest('input, textarea, select, [contenteditable]');
            if (fareyle && window.KlavyeDizilim.karakterOf(e) != null) {
                try { t.blur(); } catch (err) { /* yok say */ }
                fareOdak = null;
            } else {
                if (els.root && !els.root.contains(t)) return;
                if ((enter || bosluk) && t.tagName === 'BUTTON') return;
            }
        }
        if (typeof e.getModifierState === 'function') capsGuncelle(e.getModifierState('CapsLock'));
        if (enter || bosluk) e.preventDefault();          // sayfa kaymasın
        if (e.repeat) return;
        ekran.shiftBirak(true);                           // ekrandaki Shift gerçek tuşa etki etmez: yanık kalmasın
        // Oyun duraklamışsa (sekme dönüşü) HER tuş önce devam tuşudur: yutulur, sayılmaz
        if (mod === 'oyun' && oyun && oyun.tutamac.devamTusu()) { e.preventDefault(); return; }
        if (enter) { enterBasildi(); return; }            // Enter Boşluk değildir
        if (e.key === 'CapsLock' || e.code === 'CapsLock') return;
        if (e.key === 'Backspace') { e.preventDefault(); return; }   // geri silme yok; sayılmaz
        if (e.key === 'Shift') { shiftBasildi(e.code); return; }
        if (capsAcik) return;                              // Caps Lock açıkken yazma duraklar (sayılmaz)
        const ch = window.KlavyeDizilim.karakterOf(e);
        if (ch == null) return;
        e.preventDefault();
        basis(ch);
    }

    function dokunusBasis(ch) {
        if (mod === 'oyun' && oyun && oyun.tutamac.devamTusu()) return;
        if (capsAcik) return;
        basis(ch);
    }

    // Ekrandaki Shift'e dokunuldu. true = dokunuş burada kullanıldı (tanıtımın Shift ekranı, duran oyunun devam tuşu,
    // Caps durması): ekran Shift'i sıradaki tuş için açık bırakmaz.
    function dokunusShift(code) {
        if (mod === 'oyun' && oyun && oyun.tutamac.devamTusu()) return true;
        if (beklenen() === 'Shift') { shiftBasildi(code); return true; }
        return capsAcik;
    }

    function capsGuncelle(acik) {
        if (acik === capsAcik || !els.caps) return;
        capsAcik = acik;
        els.caps.hidden = !acik;
        if (els.root) els.root.classList.toggle('is-caps', acik);
        // Oyun bölümünde Caps Lock oyunu da durdurur (balon alçalmaz, can gitmez); kapanınca hemen sürer
        if (mod === 'oyun' && oyun) oyun.tutamac.duraklat(acik);
        const capsMetin = acik ? 'Büyük harf kilidi açık. Kapatmak için Caps Lock tuşuna bas.' : 'Büyük harf kilidi kapandı, devam edebilirsin.';
        // Sonuç / kısım şeridi açıkken onun duyurusu kaybolmasın: Caps bilgisi ardına eklenir
        duyur(seritDuyuru && (mod === 'sonuc' || mod === 'gecis') ? seritDuyuru + ' ' + capsMetin : capsMetin);
    }

    function enterBasildi() {
        if (mod === 'sonuc' && simdi() - sonucAcilis >= ENTER_KILIT_MS) sonucuGec();
    }

    function basis(ch) {
        if (mod === 'tanitim') tanitimBasis(ch);
        else if (mod === 'kutu') kutuBasis(ch);
        else if (mod === 'satir') satirBasis(ch);
        else if (mod === 'oyun' && oyun) { sonBasilan = ch; oyun.tutamac.bas(ch); }
    }

    // ── Kısım / bölüm ──
    function kisimBaslat() {
        bolumBaslat(false);
    }

    function bolumBaslat(tekrar) {
        clearTimers();
        oyunDurdur();
        ekran.shiftBirak();
        seritDuyuru = '';
        const b = bolum();
        deneme = tekrar ? deneme + 1 : 0;
        metin = b.tur === 'oyun' ? b.metin : kisalt(b.metin, b.tur, KISALT[Math.min(deneme, KISALT.length - 1)]);
        poz = 0; dogruIlk = 0; toplamBasis = 0; baslangic = 0; bitis = 0; hataliPoz = false;
        els.root.classList.remove('is-olcum');
        els.serit.classList.remove('is-acik');
        const no = genelNo(kisimIdx, bolumIdx);
        els.ilerlemeNo.textContent = '';
        els.ilerlemeNo.append(el('span', 'op-ilerleme__soz', 'Bölüm '), no + '/' + TOPLAM_BOLUM);      // en dar telefonda "Bölüm" sözü yer açar
        els.ilerlemeAd.textContent = b.ad;
        els.root.dataset.tur = b.tur;
        yonergeYaz('');
        ekranAyarla();
        // Tanıtım: yalnız kutu bölümünün yeni tuşları; yeniShift varsa ÖNCE tek Shift ekranı (örnek büyük harfle vurgu);
        // tekrarda gösterilmez
        tanitimAdimlari = [];
        if (b.tur === 'kutu' && !tekrar) {
            if (no === 1) tanitimAdimlari.push({ ch: ' ', yerles: true });     // oyunun en başı: parmaklar yerine
            if (b.yeniShift) tanitimAdimlari.push({ shift: b.yeniShift, ornek: (b.yeni || [])[0] });
            (b.yeni || []).forEach((ch) => tanitimAdimlari.push({ ch }));
        }
        tanitimIdx = 0;
        if (b.tur === 'oyun') { oyunBaslat(); return; }
        if (tanitimAdimlari.length) { tanitimGoster(); return; }
        alistirmaBaslat();
    }

    // Üst üste takılan çocuğa daha kısa metin: kutuda bütün sayfalar, satırda sözcük sınırında kesilir
    function kisalt(m, tur, oran) {
        if (oran >= 1) return m;
        const hedefBoy = Math.ceil(m.length * oran);
        if (tur === 'kutu') return m.slice(0, Math.max(KUTU_SAYFA, Math.ceil(hedefBoy / KUTU_SAYFA) * KUTU_SAYFA)).trimEnd();
        const kes = m.indexOf(' ', hedefBoy);
        return kes > 0 ? m.slice(0, kes) : m;
    }

    function yonergeYaz(parcalar) {
        const y = els.yonerge;
        const yardim = Array.isArray(parcalar);
        y.classList.toggle('is-yardim', yardim);
        if (yardim) cumleYaz(y, parcalar); else y.textContent = parcalar;
    }

    const yonergeTur = (tur) => yonergeYaz((darMi() ? YONERGE_DOKUN : YONERGE)[tur]);

    // Yanlış basış: üzmeden doğru tuşu ve parmağı göster (kutu ve satır ortak)
    function yardimGoster(ch) {
        const c = yardimCumlesi(ch);
        yonergeYaz(c);
        ekran.yardim(true);
        duyur(cumleMetni(c));
    }

    // Mini oyunun temposu: çocuğun son üç yazma bölümündeki hızı; her tekrarda biraz daha yavaş
    function hizKatsayisi() {
        const ort = sonHizlar.length ? sonHizlar.reduce((a, b) => a + b, 0) / sonHizlar.length : 1;
        return Math.max(0.45, Math.min(1.2, Math.max(0.55, ort)) * Math.pow(0.8, deneme));
    }

    // ── Oyun bölümü (tur:'oyun') ──
    function oyunBaslat() {
        const b = bolum();
        const tanim = oyunTanimi(b.oyun);
        if (!tanim || typeof tanim.baslat !== 'function') {
            console.error('[OnParmak] bilinmeyen oyun "' + b.oyun + '": bölüm ' + genelNo(kisimIdx, bolumIdx) + ' atlandı');
            if (bolumIdx < kisim().bolumler.length - 1) { bolumIdx++; bolumBaslat(false); } else kisimBitti();
            return;
        }
        mod = 'oyun';
        oyunHedef = null; oyunDogru = 0; sonBasilan = null;
        const alan = els.alan;
        alan.innerHTML = '';
        alan.className = 'op-alan op-alan--oyun';
        yonergeYaz(OYUN_YONERGE[b.oyun] || '');
        const kayit = { ad: b.oyun, tutamac: null };
        oyun = kayit;
        const etkin = () => oyun === kayit && mod === 'oyun';
        kayit.tutamac = tanim.baslat(alan, { metin, el: elAcik, tohum: genelNo(kisimIdx, bolumIdx), hizKat: hizKatsayisi() }, {
            tus(dogru) {
                if (!etkin()) return;
                say(!!dogru, true);
                if (dogru) oyunDogru++;
                if (sonBasilan != null) ekran.bas(sonBasilan, !!dogru);
                AudioManager.play(dogru ? 'tap' : 'pop');
                ekran.yardim(!dogru);
            },
            hedef(ch) {
                if (oyun !== kayit) return;
                oyunHedef = ch || null;
                if (mod === 'oyun') { ekran.vurgula(oyunHedef); durumYaz(); }
            },
            bitti(sonuc) {
                if (!etkin()) return;
                bolumBitti(!(sonuc && sonuc.canliBitti === false));
            },
            duyuru(m) {
                if (etkin()) duyur(String(m));          // sonuç şeridi açıkken (mod 'sonuc') yazılmaz
            },
        });
        if (etkin()) {
            if (capsAcik) kayit.tutamac.duraklat(true);    // bölüm Caps açıkken başladı
            ekran.vurgula(oyunHedef);
            durumYaz();
        }
    }

    function oyunDurdur() {
        if (!oyun) return;
        const ad = oyun.ad;
        oyun = null;
        oyunHedef = null;
        const tanim = oyunTanimi(ad);
        if (tanim && typeof tanim.durdur === 'function') tanim.durdur();
    }

    // ── Tanıtım (basışlar sayılmaz): kukla kendi tuşunu gösterir ──
    function tanitimGoster() {
        mod = 'tanitim';
        const a = tanitimAdimlari[tanitimIdx];
        const alan = els.alan;
        alan.innerHTML = '';
        alan.className = 'op-alan op-alan--tanitim';
        yonergeYaz('');
        const kapakEl = el('div', 'op-tanitim__tus');
        const cumle = el('p', 'op-tanitim__cumle');
        const yazi = el('div', 'op-tanitim__yazi');
        yazi.appendChild(cumle);
        let parcalar, parmak, notlar = null;
        if (a.shift) {
            const serce = a.shift === 'sol' ? 'sol-serce' : 'sag-serce';
            parmak = serce;
            kapakEl.textContent = 'Shift';
            kapakEl.classList.add('op-tanitim__tus--genis');
            parcalar = [(a.shift === 'sol' ? 'Sağ' : 'Sol') + ' el harfleri için ', { g: a.shift === 'sol' ? 'sol' : 'sağ' }, ' Shift’e ', { g: PARMAK_ILE[serce] }, ' bas.'];
            // Örnek büyük harf: Shift tuşu + serçe parmağı (ve harf) yanar
            ekran.vurgula(a.ornek || null);
        } else {
            // Harfe basan parmak dizinin SONUNCUSU: Shift isteyen karakterde ilk sırada Shift'i tutan serçe var
            const parmaklar = window.KlavyeDizilim.parmaklarOf(a.ch);
            parmak = parmaklar[parmaklar.length - 1];
            const ad = harfMi(a.ch) || a.ch === ' ' ? kapak(a.ch) : a.ch;
            kapakEl.appendChild(el('span', 'op-tanitim__buyuk', ad));
            if (harfMi(a.ch) && kapak(a.ch) !== a.ch) kapakEl.appendChild(el('span', 'op-tanitim__kucuk', a.ch));
            if (a.ch === ' ') kapakEl.classList.add('op-tanitim__tus--genis');
            if (a.yerles) {
                parcalar = darMi()
                    ? ['Harflerin yerini dokunarak öğreneceksin. Hazır olunca ', { g: 'Boşluk' }, '’a dokun.']
                    : [{ g: 'F' }, ' ve ', { g: 'J' }, ' tuşlarındaki küçük çizgiyi bul, işaret parmaklarını oraya koy. Hazır olunca ', { g: 'Boşluk' }, '’a bas.'];
            } else {
                parcalar = parmaklar.length > 1 ? [{ g: basHarf(PARMAK_ILE[parmaklar[0]]) }, ' Shift’i tut, '] : [];
                parcalar.push({ g: tusAdi(a.ch, !parcalar.length) }, ' tuşuna ', { g: PARMAK_ILE[parmak] }, ' bas.');
            }
            if (a.ch === 'ı' || a.ch === 'i') notlar = a.ch;
            ekran.vurgula(a.ch, true);
        }
        kapakEl.classList.add('op-p--' + parmak);
        cumleYaz(cumle, parcalar);
        let duyuru = cumleMetni(parcalar);
        if (notlar) {
            // İki kardeş tuş yan yana: hangisi noktalı, hangisi noktasız
            const n = el('p', 'op-tanitim__not');
            [['I', 'ı', 'noktasız'], ['İ', 'i', 'noktalı']].forEach(([b, k, ad]) => {
                const s = el('span', 'op-tanitim__kardes' + (k === notlar ? ' is-bu' : ''));
                s.append(el('kbd', '', b), k + ' yazar, ' + ad);
                n.appendChild(s);
            });
            yazi.appendChild(n);
            duyuru += notlar === 'ı' ? ' Bu tuş noktasız ı yazar.' : ' Bu tuş noktalı i yazar.';
        }
        const kuklalar = el('div', 'op-tanitim__kukla');
        kuklalar.appendChild(kuklaCiz(parmak, 'sevin'));
        alan.append(kuklalar, kapakEl, yazi);
        duyur(duyuru);
        durumYaz();
    }

    function tanitimBasis(ch) {
        const a = tanitimAdimlari[tanitimIdx];
        if (!a || a.shift || ch !== a.ch) { ekran.bas(ch, false); ekran.yardim(true); AudioManager.play('pop'); salla(); return; }
        ekran.bas(ch, true);
        AudioManager.play('tap');
        tanitimIleri();
    }

    function shiftBasildi(code) {
        if (mod !== 'tanitim') return;
        const a = tanitimAdimlari[tanitimIdx];
        if (!a || !a.shift) return;
        const dogru = (a.shift === 'sol' && code === 'ShiftLeft') || (a.shift === 'sag' && code === 'ShiftRight');
        if (!dogru) { ekran.yardim(true); AudioManager.play('pop'); salla(); return; }
        AudioManager.play('tap');
        tanitimIleri();
    }

    function salla() {
        const k = els.alan.querySelector('.op-tanitim__tus');
        if (!k) return;
        k.classList.remove('is-yanlis');
        void k.offsetWidth;
        k.classList.add('is-yanlis');
    }

    function tanitimIleri() {
        tanitimIdx++;
        if (tanitimIdx < tanitimAdimlari.length) { tanitimGoster(); return; }
        // "Şimdi alıştıralım: F J" — basışlar bu sırada yok sayılır
        mod = 'serit';
        ekran.vurgula(null);
        const yeniler = (bolum().yeni || []).map((c) => (harfMi(c) ? kapak(c) : c === ' ' ? 'Boşluk' : c)).join('  ');
        seritGoster('Şimdi alıştıralım', yeniler, null, 'is-bilgi');
        duyur('Şimdi alıştıralım: ' + yeniler);
        durumYaz();
        later(() => { seritKapat(); alistirmaBaslat(); }, SERIT_ALISTIR_MS);
    }

    function alistirmaBaslat() {
        if (bolum().tur === 'kutu') kutuBaslat();
        else satirBaslat();
    }

    // Ölçüm: ilk sayılan basışta saat başlar
    function say(dogru, ilkBasis) {
        if (!baslangic) baslangic = simdi();
        toplamBasis++;
        if (dogru && ilkBasis) dogruIlk++;
    }

    // ── Kutu motoru: 7'li sayfalar, yanlışta bekler ──
    function kutuBaslat() {
        mod = 'kutu';
        yonergeTur('kutu');
        kutuSayfaCiz();
        ekran.vurgula(metin[poz]);
        durumYaz();
    }

    function kutuSayfaCiz() {
        const alan = els.alan;
        alan.innerHTML = '';
        alan.className = 'op-alan op-alan--kutu';
        const sayfaBas = Math.floor(poz / KUTU_SAYFA) * KUTU_SAYFA;
        const sayfa = el('div', 'op-kutular');
        for (let i = sayfaBas; i < Math.min(sayfaBas + KUTU_SAYFA, metin.length); i++) {
            const k = el('div', 'op-kutu' + (metin[i] === ' ' ? ' op-kutu--bosluk' : ''));
            k.dataset.i = String(i);
            k.appendChild(el('span', 'op-kutu__harf', gorunur(metin[i])));
            if (i === poz) k.classList.add('is-etkin');
            sayfa.appendChild(k);
        }
        const toplamSayfa = Math.ceil(metin.length / KUTU_SAYFA);
        const sayfaNo = Math.floor(poz / KUTU_SAYFA) + 1;
        const noktalar = el('div', 'op-sayfalar');
        noktalar.setAttribute('aria-hidden', 'true');
        for (let s = 1; s <= toplamSayfa; s++) noktalar.appendChild(el('span', 'op-sayfa' + (s < sayfaNo ? ' is-bitti' : s === sayfaNo ? ' is-etkin' : '')));
        alan.append(sayfa, noktalar);
        els.kutular = sayfa;
    }

    function kutuDugumu(i) { return els.kutular ? els.kutular.querySelector('.op-kutu[data-i="' + i + '"]') : null; }

    function kutuBasis(ch) {
        const hedef = metin[poz];
        const kutu = kutuDugumu(poz);
        if (ch !== hedef) {
            if (!hataliPoz) say(false, false);       // kutu bir kez sayılır: aynı harfteki ikinci deneme ayrıca eksiltmez
            hataliPoz = true;
            ekran.bas(ch, false);
            AudioManager.play('pop');
            if (kutu) kutu.classList.add('is-yanlis');
            yardimGoster(hedef);
            return;
        }
        if (!hataliPoz) say(true, true);
        ekran.bas(ch, true);
        AudioManager.play('tap');
        if (kutu) {
            kutu.classList.remove('is-yanlis', 'is-etkin');
            if (hataliPoz) kutu.classList.add('is-duzeltildi');
            else {
                kutu.classList.add('is-dogru');
                const tik = el('span', 'op-kutu__tik', '✓');
                tik.setAttribute('aria-hidden', 'true');
                kutu.appendChild(tik);
            }
        }
        if (hataliPoz) yonergeTur('kutu');
        hataliPoz = false;
        poz++;
        if (poz >= metin.length) { bolumBitti(); return; }
        if (poz % KUTU_SAYFA === 0) kutuSayfaCiz();
        else { const s = kutuDugumu(poz); if (s) s.classList.add('is-etkin'); }
        ekran.vurgula(metin[poz]);
        durumYaz();
    }

    // ── Satır motoru: 3 görünür satır, sözcük bölünmez; yanlışta imleç bekler ──
    function satirBaslat() {
        mod = 'satir';
        yonergeTur('satir');
        harfDurum = [];
        satirDiz();
        ekran.vurgula(metin[poz]);
        olcumYaz();
        durumYaz();
    }

    // Metni eldeki genişliğe dizer (başlangıçta ve pencere değişince)
    function satirDiz() {
        const alan = els.alan;
        alan.innerHTML = '';
        alan.className = 'op-alan op-alan--satir';
        const pencere = el('div', 'op-satirlar');
        const kayan = el('div', 'op-satirlar__ic');
        pencere.appendChild(kayan);
        alan.appendChild(pencere);
        // Satır genişliği gerçek yazı tipinde ÖLÇÜLÜR: metindeki her farklı karakter kendi span'inde bir kez ölçülür
        // (büyük harf, rakam, noktalama ortalama harften geniş — tahminle bölmek satırı taşırırdı)
        const olcu = el('div', 'op-satir');
        olcu.style.visibility = 'hidden';
        const farkli = [...new Set(metin)];
        farkli.forEach((c) => olcu.appendChild(el('span', 'op-harf' + (c === ' ' ? ' op-harf--bosluk' : ''), c)));
        kayan.appendChild(olcu);
        const gen = new Map();
        farkli.forEach((c, i) => gen.set(c, olcu.children[i].getBoundingClientRect().width || 18));
        const satirYuk = olcu.getBoundingClientRect().height || 1;
        gorunenSatir = Math.max(1, Math.min(3, Math.floor((alan.clientHeight + 2) / satirYuk)));
        pencere.style.setProperty('--gorunen', String(gorunenSatir));
        olcu.remove();
        // Pay: imleç/yanlış işareti (␣) genişliği kaydırmasın
        const genislik = (pencere.clientWidth || 600) - 24;

        satirlar = [];
        harfDugumleri = [];
        satirBolDengeli(metin, genislik, (c) => gen.get(c) || 18).forEach((s) => {
            const dugum = el('div', 'op-satir');
            for (let i = s.bas; i < s.son; i++) {
                const h = el('span', 'op-harf' + (metin[i] === ' ' ? ' op-harf--bosluk' : ''), metin[i]);
                if (harfDurum[i]) h.classList.add(harfDurum[i]);
                harfDugumleri.push(h);
                dugum.appendChild(h);
            }
            kayan.appendChild(dugum);
            satirlar.push({ dugum, bas: s.bas, son: s.son });
        });
        els.kayan = kayan;
        etkinSatir = -1;
        satirImlec();
    }

    // Sözcük bölünmez: boşluk önceki satırın sonunda kalır (yazılacak karakterdir). Satıra sığan = ölçülü genişlik
    // toplamı ≤ genislik (satır sonundaki boşluk sayılmaz); tek sözcük satırdan uzunsa harften bölünür.
    function satirBol(m, genislik, harfGen) {
        const sonuc = [];
        let bas = 0;
        while (bas < m.length) {
            let son = bas, w = 0;
            // Boşluk her zaman satıra girer (taşsa da: satır sonunda kalır); taşan ilk harfte dur
            while (son < m.length && (m[son] === ' ' || w + harfGen(m[son]) <= genislik)) {
                w += harfGen(m[son]);
                son++;
            }
            if (son === bas) son = bas + 1;
            if (son < m.length && m[son - 1] !== ' ') {
                const kes = m.lastIndexOf(' ', son - 1);
                if (kes >= bas) son = kes + 1;
            }
            sonuc.push({ bas, son });
            bas = son;
        }
        return sonuc;
    }

    // Satır sayısı artmadan en dar genişlik: son satırda tek sözcük yetim kalmaz
    function satirBolDengeli(m, genislik, harfGen) {
        let en = satirBol(m, genislik, harfGen);
        for (let g = genislik * 0.96; g > genislik * 0.5; g -= genislik * 0.04) {
            const s = satirBol(m, g, harfGen);
            if (s.length > en.length) break;
            en = s;
        }
        return en;
    }

    function satirImlec() {
        harfDugumleri.forEach((h) => h.classList.remove('is-imlec'));
        if (poz < harfDugumleri.length) harfDugumleri[poz].classList.add('is-imlec');
        const sIdx = satirlar.findIndex((s) => poz >= s.bas && poz < s.son);
        if (sIdx === -1 || sIdx === etkinSatir) return;
        etkinSatir = sIdx;
        satirlar.forEach((s, i) => s.dugum.classList.toggle('is-etkin', i === sIdx));
        // Üç satır sığıyorsa etkin satır ortada, azsa en üstte; satır yüksekliği CSS'te --op-satir-yuk
        const kayma = Math.max(0, Math.min(sIdx - (gorunenSatir > 2 ? 1 : 0), satirlar.length - gorunenSatir));
        els.kayan.style.transform = 'translateY(calc(' + (-kayma) + ' * var(--op-satir-yuk)))';
    }

    // Yanlışta imleç bekler, doğru tuş parlar. Beklerken: doğru harf → düzeldi, devam; metnin DEVAMI gelirse çocuk
    // yanlışı görmeden yazmayı sürdürüyor (harfi yanlış bastı ya da atladı) → o harf atlanır, imleç yetişir; başka tuş sayılmaz.
    function satirBasis(ch) {
        const hedef = metin[poz];
        if (hataliPoz && ch !== hedef) {
            const atladi = kacanBasis === metin[poz + 1] && ch === metin[poz + 2];     // "abc" yerine "ac": c'yi zaten yazdı
            if (ch !== metin[poz + 1] && !atladi) { ekran.bas(ch, false); AudioManager.play('pop'); return; }
            hataliPoz = false;
            poz++;
            if (atladi) { say(true, true); harfIsaretle(poz, 'is-dogru'); poz++; }
            satirYaz(ch, 'is-dogru', true);
            return;
        }
        if (hataliPoz) { hataliPoz = false; satirYaz(ch, 'is-duzeltildi', false); return; }
        if (ch === hedef) { satirYaz(ch, 'is-dogru', true); return; }
        say(false, true);
        hataliPoz = true;
        kacanBasis = ch;
        harfIsaretle(poz, 'is-yanlis');
        ekran.bas(ch, false);
        AudioManager.play('pop');
        yardimGoster(hedef);
        olcumYaz();
    }

    function harfIsaretle(i, sinif) {
        harfDurum[i] = sinif;
        const h = harfDugumleri[i];
        if (!h) return;
        h.classList.remove('is-yanlis', 'is-duzeltildi', 'is-dogru');
        h.classList.add(sinif);
    }

    function satirYaz(ch, sinif, sayilir) {
        if (sayilir) say(true, true);
        harfIsaretle(poz, sinif);
        ekran.bas(ch, true);
        AudioManager.play('tap');
        if (els.yonerge.classList.contains('is-yardim')) yonergeTur('satir');
        poz++;
        olcumYaz();
        if (poz >= metin.length) { bolumBitti(); return; }
        satirImlec();
        ekran.vurgula(metin[poz]);
        durumYaz();
    }

    function olcumYaz() {
        const O = window.OnParmakOlcum;
        if (!baslangic) { els.root.classList.remove('is-olcum'); return; }
        els.root.classList.add('is-olcum');
        const ms = (bitis || simdi()) - baslangic;
        els.hizDeger.textContent = String(Math.floor(O.hiz(poz, ms)));   // ekranda aşağı yuvarla (karar ham değerle)
        els.dogrulukDeger.textContent = '%' + Math.floor(O.dogruluk(dogruIlk, toplamBasis));
    }

    // ── Bölüm sonu: sonuç şeridi ──
    function bolumBitti(canliBitti = true) {
        bitis = simdi();
        mod = 'sonuc';
        ekran.vurgula(null);
        const O = window.OnParmakOlcum;
        const b = bolum();
        const d = O.dogruluk(dogruIlk, toplamBasis);
        const ms = baslangic ? bitis - baslangic : 0;     // oyunda hiç basmadan bitebilir
        // Oyunda yazılan karakter = doğru basış (canla atlanan harf yazılmadı); oyunda hız şartı yok (spec §4)
        const h = O.hiz(b.tur === 'oyun' ? oyunDogru : metin.length, ms);
        const hedefHiz = b.hedefHiz || kisim().hedefHiz;
        let y = O.bolumYildizi({ dogruluk: d, hiz: h, hedefHiz: b.tur === 'satir' ? hedefHiz : undefined, canliBitti });
        if (b.tur !== 'oyun' && metin.length < b.metin.length) y = Math.min(y, KISA_YILDIZ);
        if (b.tur !== 'oyun' && h > 0) sonHizlar = sonHizlar.concat(h / hedefHiz).slice(-3);
        const dGoster = Math.floor(d);          // %79,6 asla "%80" görünmesin (karar ham değerle)
        const no = genelNo(kisimIdx, bolumIdx);
        if (b.tur === 'satir') olcumYaz();
        sonucAcilis = simdi();
        els.root.dataset.sonuc = y === 0 ? 'tekrar' : String(y);
        if (y === 0) {
            AudioManager.play('whoosh');
            const kisa = b.tur !== 'oyun' && deneme + 1 >= 2;      // sıradaki deneme kısalıyor
            seritGoster(kisa ? 'Biraz daha kısasını deneyelim' : 'Bir daha deneyelim', 'doğruluk %' + dGoster + ', hedef %' + GECER_DOGRULUK, null, 'is-tekrar');
            seritDuyuru = 'Bir daha deneyelim. Doğruluk yüzde ' + dGoster + ', hedef yüzde ' + GECER_DOGRULUK + '. Bölüm ' + no + ' baştan başlıyor.';
            duyur(seritDuyuru);
        } else {
            yildizYaz(y);
            AudioManager.play('star');
            const hGoster = Math.floor(h);      // doğrulukla aynı: gösterim aşağı yuvarlanır, karar ham değerle
            const sure = sureMetni(ms);
            // Parçalar bölünmez gruplar (.op-serit__parca, white-space: nowrap) ve satırlar dengeli bölünür → dar ekranda
            // "14 sn" yetim satıra düşmez
            const parca = ['doğruluk %' + dGoster, hGoster + ' kelime/dk', sure];
            // Canlar bitti (doğruluk ≥ %80): en çok 1 yıldız, akış sürer — başlık bunu söyler
            if (!canliBitti) parca.unshift('canlar bitti');
            seritGoster('Bölüm ' + no + (canliBitti ? ' tamam!' : ' bitti'), parca, y, 'is-basari');
            seritDuyuru = (canliBitti ? 'Bölüm ' + no + ' tamam' : 'Canlar bitti. Bölüm ' + no + ' geçildi') + ': 3 üzerinden ' + y
                + ' yıldız. Doğruluk yüzde ' + dGoster + ', hız ' + hGoster + ' kelime/dk, süre ' + sure + '.';
            duyur(seritDuyuru);
        }
        durumYaz();
        later(sonucuGec, SONUC_MS);
    }

    function sureMetni(ms) {
        const sn = Math.max(0, Math.round(ms / 1000));
        if (sn < 60) return sn + ' sn';
        return Math.floor(sn / 60) + ' dk ' + (sn % 60) + ' sn';
    }

    function sonucuGec() {
        if (mod !== 'sonuc') return;
        mod = 'gecis';
        clearTimers();
        seritKapat();
        const tekrar = els.root.dataset.sonuc === 'tekrar';
        delete els.root.dataset.sonuc;
        if (tekrar) { bolumBaslat(true); return; }
        if (bolumIdx < kisim().bolumler.length - 1) { bolumIdx++; bolumBaslat(false); return; }
        kisimBitti();
    }

    const bolumYildizlari = () => Progress.getSettings()[YILDIZ_AYARI] || {};
    const yildizAnahtari = (i) => 'k' + (kisimIdx + 1) + 'b' + (i + 1);   // harfle başlar: bulut, salt sayı anahtarlı nesneyi diziye çevirir

    // Kısmın yıldızı: geçilen bölümlerin saklanan en iyi yıldızı, kısımdaki BÜTÜN bölümlere paylaşılır (oynanmayan 0)
    function kisimYildizi() {
        const kayit = bolumYildizlari();
        const bolumler = kisim().bolumler;
        const gecilen = bolumler.map((b, i) => Math.min(3, Number(kayit[yildizAnahtari(i)]) || 0)).filter((y) => y > 0);
        return window.OnParmakOlcum.kisimYildizi(gecilen, bolumler.length);
    }

    // Bölümün yıldızı kazanıldığı anda yazılır (yalnız yükselirse)
    function yildizYaz(y) {
        try {
            const kayit = bolumYildizlari();
            const anahtar = yildizAnahtari(bolumIdx);
            if (y > (Number(kayit[anahtar]) || 0)) Progress.saveSetting(YILDIZ_AYARI, { ...kayit, [anahtar]: y });
            Progress.setLevelStars(id, kisimIdx + 1, kisimYildizi());
            App.updateStarCounter();
        } catch (e) { console.warn('[OnParmak] yıldız şimdi yazılamadı, kısım sonunda yeniden denenecek', e); }
    }

    // ── Kısım sonu ──
    function kisimBitti() {
        oyunDurdur();
        const y = kisimYildizi();
        if (kisimIdx >= levels.length - 1) {
            mod = 'bitti';
            durumYaz();
            callbacks.onComplete(y);
            return;
        }
        callbacks.onLevelUp(y);                  // motor yıldızı kaydeder, araç çubuğu sonraki kısma
        AudioManager.play('star');
        const biten = kisim();
        kisimIdx++;
        bolumIdx = 0;
        mod = 'gecis';
        els.alan.innerHTML = '';
        yonergeYaz('');
        seritGoster(biten.ad + ' tamam!', 'Sıradaki: ' + kisim().ad, y, 'is-kisim');
        seritDuyuru = biten.ad + ' tamam: 3 üzerinden ' + y + ' yıldız. Sıradaki: ' + kisim().ad + '.';
        duyur(seritDuyuru);
        durumYaz();
        later(() => { seritKapat(); kisimBaslat(); }, KISIM_SERIT_MS);
    }

    // ── Şerit (bilgi / sonuç / tekrar / kısım) ──
    function seritGoster(baslik, alt, yildiz, tur) {
        const s = els.serit;
        s.innerHTML = '';
        s.className = 'op-serit ' + tur;
        s.appendChild(el('div', 'op-serit__baslik', baslik));
        if (yildiz != null) s.appendChild(yildizlar(yildiz));
        const altEl = el('div', 'op-serit__alt');
        if (Array.isArray(alt)) {
            // Bölünmez gruplar; ayraç önceki grubun sonuna yapışır (satır "·" ile başlamaz)
            alt.forEach((p, i) => {
                if (i) altEl.append(' ');
                altEl.appendChild(el('span', 'op-serit__parca', p + (i < alt.length - 1 ? ' ·' : '')));
            });
        } else altEl.textContent = alt;
        s.appendChild(altEl);
        // Başaranı kuklalar selamlar
        if (tur === 'is-basari' || tur === 'is-kisim') {
            const kuklalar = AFIS[(kisimIdx + bolumIdx) % AFIS.length];
            s.append(kuklaCiz(kuklalar[0], 'sevin', 'op-serit__kukla op-serit__kukla--sol'), kuklaCiz(kuklalar[1], 'sevin', 'op-serit__kukla op-serit__kukla--sag'));
        }
        els.root.classList.add('is-serit');
        void s.offsetWidth;   // giriş geçişi her açılışta oynasın
        s.classList.add('is-acik');
    }

    function seritKapat() {
        if (!els.serit) return;
        els.serit.classList.remove('is-acik');
        els.root.classList.remove('is-serit');
    }

    function yildizlar(n) {
        const NS = 'http://www.w3.org/2000/svg';
        const kap = el('div', 'op-yildizlar');
        for (let i = 0; i < 3; i++) {
            const svg = document.createElementNS(NS, 'svg');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('class', 'op-yildiz' + (i < n ? ' is-kazanildi' : ''));
            const p = document.createElementNS(NS, 'path');
            p.setAttribute('d', 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z');
            svg.appendChild(p);
            kap.appendChild(svg);
        }
        return kap;
    }

    function destroy() {
        clearTimers();
        mod = 'yok';
        oyunDurdur();
        if (keydownHandler) { document.removeEventListener('keydown', keydownHandler); keydownHandler = null; }
        document.removeEventListener('pointerdown', isaretGirdisi, true);
        document.removeEventListener('focusin', odakGirdi, true);
        if (boyutHandler) { window.removeEventListener('resize', boyutHandler); boyutHandler = null; }
        fareOdak = null;
        if (ekran) { ekran.yokEt(); ekran = null; }
        if (container) container.innerHTML = '';
        els = {};
        satirlar = []; harfDugumleri = []; harfDurum = []; tanitimAdimlari = [];
    }

    return { id, levels, init, destroy };
})();
