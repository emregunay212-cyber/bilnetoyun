/* global module */
/* ============================================
   Harf Tanıma — Kum Harfler: kural kodu (DOM'suz; tarayıcıda window.HarfMotor, Node'da module.exports)
   --------------------------------------------
   Bölümler, sözcükler, 29 büyük + 29 küçük harfin yazılış yolu, soru üretimi ve parmakla çizme burada.
   Yol birimi: büyük harfin boyu 100 (y aşağı; 0 üst, 100 taban çizgisi). Küçük harfin gövdesi 40-100 arası.
   Çizgiler MEB dik temel harf sırasıyla, üstten alta ve soldan sağa. Test: tests/harf-tanima-motor.mjs
   ============================================ */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur(); else kok.HarfMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const HARFLER = [...'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'];
    const buyuk = (s) => s.toLocaleUpperCase('tr'), kucuk = (s) => s.toLocaleLowerCase('tr');
    // Harfin söylenişi (sesli yönerge)
    const AD = { A: 'a', B: 'be', C: 'ce', Ç: 'çe', D: 'de', E: 'e', F: 'fe', G: 'ge', Ğ: 'yumuşak ge', H: 'he', I: 'ı', İ: 'i', J: 'je', K: 'ke', L: 'le', M: 'me', N: 'ne', O: 'o', Ö: 'ö', P: 'pe', R: 're', S: 'se', Ş: 'şe', T: 'te', U: 'u', Ü: 'ü', V: 've', Y: 'ye', Z: 'ze' };

    /* ------------------------------------------------------------ sözcükler
       ad: [yazılışı, başka adları]. Başka ad: çocuk resme böyle de diyebilir; o harfin sorusunda yanlış seçenek olamaz. */
    const SOZCUK = {
        ahtapot: ['Ahtapot'], anahtar: ['Anahtar'], araba: ['Araba', 'otomobil', 'taksi'], agac: ['Ağaç'],
        balon: ['Balon'], balina: ['Balina', 'balık'], balkabagi: ['Balkabağı', 'kabak'], bulut: ['Bulut'],
        civciv: ['Civciv', 'tavuk', 'kuş'], cetvel: ['Cetvel'], ceviz: ['Ceviz'],
        cicek: ['Çiçek', 'papatya'], cilek: ['Çilek'], cadir: ['Çadır'],
        dondurma: ['Dondurma', 'külah'], domates: ['Domates'], dis: ['Diş'], dunya: ['Dünya', 'küre', 'gezegen'],
        elma: ['Elma'], ekmek: ['Ekmek', 'tost ekmeği'], erik: ['Erik', 'üzüm'],
        fil: ['Fil'], fare: ['Fare', 'sıçan'], fener: ['Fener', 'lamba', 'gaz lambası'],
        gunes: ['Güneş'], gazete: ['Gazete', 'kağıt'], gokkusagi: ['Gökkuşağı'],
        havuc: ['Havuç'], hediye: ['Hediye', 'kutu', 'paket'], hamburger: ['Hamburger', 'burger', 'köfte', 'ekmek'],
        ispanak: ['Ispanak', 'yaprak', 'sebze', 'marul', 'maydanoz', 'pazı'], istakoz: ['Istakoz', 'yengeç', 'karides'], irmak: ['Irmak', 'dere', 'nehir', 'şelale', 'su', 'akarsu'],
        inek: ['İnek', 'dana', 'boğa'], incir: ['İncir'], ip: ['İp', 'atlama ipi', 'halat'],
        kedi: ['Kedi'], kopek: ['Köpek'], kelebek: ['Kelebek'], kaplumbaga: ['Kaplumbağa', 'tosbağa'],
        limon: ['Limon'], lamba: ['Lamba', 'ışık', 'abajur', 'masa lambası'], lolipop: ['Lolipop', 'şeker'],
        muz: ['Muz'], mantar: ['Mantar'], mum: ['Mum', 'ateş'],
        nar: ['Nar'], nota: ['Nota', 'müzik', 'şarkı'], nal: ['Nal', 'at nalı', 'mıknatıs'],
        otobus: ['Otobüs', 'araba', 'servis', 'minibüs'], ok: ['Ok'], odun: ['Odun', 'kütük', 'tahta', 'ağaç'],
        ordek: ['Ördek', 'kuş', 'civciv'], orumcek: ['Örümcek', 'böcek'], onluk: ['Önlük', 'elbise', 'mutfak önlüğü'],
        penguen: ['Penguen', 'kuş'], panda: ['Panda', 'ayı'], pizza: ['Pizza'], portakal: ['Portakal', 'mandalina'],
        roket: ['Roket', 'füze', 'uzay aracı'], robot: ['Robot'], rakun: ['Rakun', 'kedi'],
        sut: ['Süt', 'şişe'], salyangoz: ['Salyangoz', 'sümüklü böcek'], simit: ['Simit', 'çörek', 'donut', 'halka'], sepet: ['Sepet', 'piknik sepeti'],
        semsiye: ['Şemsiye'], sapka: ['Şapka', 'hasır'], sise: ['Şişe', 'su', 'pet şişe'],
        tavsan: ['Tavşan'], tilki: ['Tilki'], tren: ['Tren', 'lokomotif'], top: ['Top', 'deniz topu', 'plaj topu'],
        ucurtma: ['Uçurtma'], ucak: ['Uçak'], ugurbocegi: ['Uğur böceği', 'böcek'],
        uzum: ['Üzüm'], utu: ['Ütü'], ucgen: ['Üçgen'],
        vazo: ['Vazo', 'saksı', 'çiçek'], vagon: ['Vagon', 'tren'], vantilator: ['Vantilatör', 'pervane'],
        yengec: ['Yengeç', 'ıstakoz'], yildiz: ['Yıldız'], yunus: ['Yunus', 'balık', 'balina'],
        zil: ['Zil', 'çan'], zeytin: ['Zeytin'], zarf: ['Zarf', 'mektup'],
    };
    const ILK = {};                                        // sözcük → ilk harfi
    const SOZCUKLERI = {};                                 // harf → sözcükleri
    Object.keys(SOZCUK).forEach((s) => { const h = buyuk(SOZCUK[s][0][0]); ILK[s] = h; (SOZCUKLERI[h] = SOZCUKLERI[h] || []).push(s); });
    const harfleri = (s) => SOZCUK[s].map((a) => buyuk(a[0]));

    // Biçimi ya da sesi yakın harfler: ilk tanışmada aynı soruda birlikte bulunmaz
    const YAKIN = { I: 'İ', İ: 'I', O: 'Ö', Ö: 'O', U: 'Ü', Ü: 'U', C: 'Ç', Ç: 'C', S: 'Ş', Ş: 'S', G: 'Ğ', Ğ: 'G' };

    /* ------------------------------------------------------------ yazılış yolları
       L: kırık çizgi [x,y, x,y, …] · Y: yay [merkez x, y, yarıçap x, y, açı0, açı1] (0 sağ, 90 alt; azalan açı saat yönünün tersi) · N: nokta */
    const L = (...n) => ['L', ...n], Y = (...n) => ['Y', ...n], N = (x, y) => [['N', x, y]];
    const cengel = (x) => [L(x, 104, x + 2, 110), Y(x - 1, 118, 9, 8, -50, 110)];            // Ç Ş ç ş
    const kasik = (x, y) => [Y(x, y, 15, 11, 180, 0)];                                        // Ğ ğ
    const YOL = {
        A: [[L(38, 0, 2, 100)], [L(38, 0, 74, 100)], [L(15, 66, 61, 66)]],
        B: [[L(8, 0, 8, 100)], [L(8, 0, 32, 0), Y(32, 24, 23, 24, -90, 90), L(32, 48, 8, 48), L(8, 48, 34, 48), Y(34, 74, 27, 26, -90, 90), L(34, 100, 8, 100)]],
        C: [[Y(46, 50, 44, 50, 318, 42)]],
        Ç: [[Y(46, 50, 44, 50, 318, 42)], cengel(50)],
        D: [[L(8, 0, 8, 100)], [L(8, 0, 28, 0), Y(28, 50, 46, 50, -90, 90), L(28, 100, 8, 100)]],
        E: [[L(8, 0, 8, 100)], [L(8, 0, 62, 0)], [L(8, 49, 54, 49)], [L(8, 100, 62, 100)]],
        F: [[L(8, 0, 8, 100)], [L(8, 0, 60, 0)], [L(8, 49, 52, 49)]],
        G: [[Y(46, 50, 44, 50, 318, 7)], [L(56, 56, 89.7, 56)]],
        Ğ: [[Y(46, 50, 44, 50, 318, 7)], [L(56, 56, 89.7, 56)], kasik(46, -28)],
        H: [[L(8, 0, 8, 100)], [L(68, 0, 68, 100)], [L(8, 50, 68, 50)]],
        I: [[L(10, 0, 10, 100)]],
        İ: [[L(10, 0, 10, 100)], N(10, -24)],
        J: [[L(44, 0, 44, 72), Y(24, 72, 20, 28, 0, 155)]],
        K: [[L(8, 0, 8, 100)], [L(64, 0, 8, 58)], [L(26, 40, 68, 100)]],
        L: [[L(8, 0, 8, 100, 60, 100)]],
        M: [[L(8, 0, 8, 100)], [L(8, 0, 46, 66, 84, 0, 84, 100)]],
        N: [[L(8, 0, 8, 100)], [L(8, 0, 70, 100)], [L(70, 0, 70, 100)]],
        O: [[Y(48, 50, 46, 50, -90, -450)]],
        Ö: [[Y(48, 50, 46, 50, -90, -450)], N(32, -24), N(64, -24)],
        P: [[L(8, 0, 8, 100)], [L(8, 0, 32, 0), Y(32, 28, 28, 28, -90, 90), L(32, 56, 8, 56)]],
        R: [[L(8, 0, 8, 100)], [L(8, 0, 32, 0), Y(32, 28, 28, 28, -90, 90), L(32, 56, 8, 56)], [L(32, 56, 66, 100)]],
        S: [[Y(36, 25, 29, 25, 325, 90), Y(36, 75, 32, 25, -90, 145)]],
        Ş: [[Y(36, 25, 29, 25, 325, 90), Y(36, 75, 32, 25, -90, 145)], cengel(38)],
        T: [[L(2, 0, 78, 0)], [L(40, 0, 40, 100)]],
        U: [[L(8, 0, 8, 64), Y(40, 64, 32, 36, 180, 0), L(72, 64, 72, 0)]],
        Ü: [[L(8, 0, 8, 64), Y(40, 64, 32, 36, 180, 0), L(72, 64, 72, 0)], N(24, -24), N(56, -24)],
        V: [[L(2, 0, 38, 100, 74, 0)]],
        Y: [[L(4, 0, 38, 50)], [L(72, 0, 38, 50, 38, 100)]],
        Z: [[L(6, 0, 66, 0, 4, 100, 68, 100)]],
        a: [[Y(32, 70, 26, 30, -45, -405)], [L(58, 40, 58, 100)]],
        b: [[L(8, 0, 8, 100)], [Y(34, 70, 26, 30, 180, 540)]],
        c: [[Y(34, 70, 27, 30, 315, 45)]],
        ç: [[Y(34, 70, 27, 30, 315, 45)], cengel(36)],
        d: [[Y(32, 70, 26, 30, -45, -405)], [L(58, 0, 58, 100)]],
        e: [[L(8, 70, 60, 70), Y(34, 70, 26, 30, 0, -315)]],
        f: [[Y(36, 20, 18, 20, -25, -180), L(18, 20, 18, 100)], [L(2, 42, 36, 42)]],
        g: [[Y(32, 70, 26, 30, -45, -405)], [L(58, 40, 58, 108), Y(33, 108, 25, 24, 0, 150)]],
        ğ: [[Y(32, 70, 26, 30, -45, -405)], [L(58, 40, 58, 108), Y(33, 108, 25, 24, 0, 150)], kasik(33, 10)],
        h: [[L(8, 0, 8, 100)], [Y(32, 64, 24, 24, 180, 360), L(56, 64, 56, 100)]],
        ı: [[L(10, 40, 10, 100)]],
        i: [[L(10, 40, 10, 100)], N(10, 14)],
        j: [[L(30, 40, 30, 110), Y(12, 110, 18, 22, 0, 140)], N(30, 14)],
        k: [[L(8, 0, 8, 100)], [L(50, 42, 8, 76)], [L(24, 63, 52, 100)]],
        l: [[L(10, 0, 10, 100)]],
        m: [[L(8, 40, 8, 100)], [Y(27, 60, 19, 20, 180, 360), L(46, 60, 46, 100)], [Y(65, 60, 19, 20, 180, 360), L(84, 60, 84, 100)]],
        n: [[L(8, 40, 8, 100)], [Y(32, 63, 24, 23, 180, 360), L(56, 63, 56, 100)]],
        o: [[Y(35, 70, 27, 30, -90, -450)]],
        ö: [[Y(35, 70, 27, 30, -90, -450)], N(22, 14), N(48, 14)],
        p: [[L(8, 40, 8, 134)], [Y(34, 70, 26, 30, 180, 540)]],
        r: [[L(8, 40, 8, 100)], [Y(29, 62, 21, 22, 180, 315)]],
        s: [[Y(30, 55, 19, 15, 325, 90), Y(30, 85, 22, 15, -90, 145)]],
        ş: [[Y(30, 55, 19, 15, 325, 90), Y(30, 85, 22, 15, -90, 145)], cengel(31)],
        t: [[L(18, 10, 18, 82), Y(33, 82, 15, 18, 180, 70)], [L(2, 42, 38, 42)]],
        u: [[L(8, 40, 8, 74), Y(32, 74, 24, 26, 180, 0), L(56, 74, 56, 40)], [L(56, 40, 56, 100)]],
        ü: [[L(8, 40, 8, 74), Y(32, 74, 24, 26, 180, 0), L(56, 74, 56, 40)], [L(56, 40, 56, 100)], N(20, 14), N(46, 14)],
        v: [[L(4, 40, 31, 100, 58, 40)]],
        y: [[L(4, 40, 31, 100)], [L(58, 40, 18, 134)]],
        z: [[L(6, 40, 52, 40, 4, 100, 56, 100)]],
    };
    const KALIN = 17;                                      // oluğun eni
    const ADIM = 2;                                        // yol örneklerinin aralığı

    // Bir çizginin eşit aralıklı noktaları
    function ornekle(parcalar) {
        const ham = [];
        parcalar.forEach((p) => {
            const [t, ...a] = p;
            if (t === 'N') ham.push([a[0], a[1]]);
            else if (t === 'L') for (let i = 0; i < a.length; i += 2) ham.push([a[i], a[i + 1]]);
            else {
                const [cx, cy, rx, ry, a0, a1] = a, n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 4));
                for (let i = 0; i <= n; i++) { const q = (a0 + (a1 - a0) * i / n) * Math.PI / 180; ham.push([cx + rx * Math.cos(q), cy + ry * Math.sin(q)]); }
            }
        });
        const cik = [ham[0]];
        let art = 0;
        for (let i = 1; i < ham.length; i++) {
            const [x0, y0] = ham[i - 1], [x1, y1] = ham[i], b = Math.hypot(x1 - x0, y1 - y0);
            let s = ADIM - art;
            while (s <= b) { cik.push([x0 + (x1 - x0) * s / b, y0 + (y1 - y0) * s / b]); s += ADIM; }
            art = b - (s - ADIM);
        }
        const son = ham[ham.length - 1], c = cik[cik.length - 1];
        if (Math.hypot(son[0] - c[0], son[1] - c[1]) > 0.5) cik.push(son);
        return cik.map((p) => ({ x: p[0], y: p[1] }));
    }
    const onbellek = {};
    // harf → { cizgiler: [{ n: [{x, y}], nokta }], kutu: { x, y, w, h } } (kutu oluğun enini de kapsar)
    function harfYolu(h) {
        if (onbellek[h]) return onbellek[h];
        const cizgiler = YOL[h].map((p) => ({ n: ornekle(p), nokta: p[0][0] === 'N' }));
        const T = cizgiler.flatMap((c) => c.n), X = T.map((p) => p.x), Z = T.map((p) => p.y), k = KALIN / 2;
        const x = Math.min(...X) - k, y = Math.min(...Z) - k;
        return (onbellek[h] = { cizgiler, kutu: { x, y, w: Math.max(...X) + k - x, h: Math.max(...Z) + k - y } });
    }

    /* ------------------------------------------------------------ parmakla çizme
       Parmak yoldan en çok `pay` birim (ekranda 32 px) uzaklaşabilir. Kaldırıp kaldığı yerden sürdürebilir.
       Yoldan SAPMA_SINIRI kez çıkan çizgi baştan gösterilir (hata); GOSTER_SINIRI gösterimden sonra Top o çizgiyi kendisi çizer: takılmaz. */
    const SAPMA_SINIRI = 4, GOSTER_SINIRI = 3, PENCERE = 7, NOKTA = 14;
    function cizim(harf) {
        const yol = harfYolu(harf);
        const c = { harf, yol, i: 0, s: 0, tut: false, sapma: 0, gosterim: 0, hata: 0, yardim: 0, bitti: false, son: null };
        const cizgi = () => yol.cizgiler[c.i];
        const uzak = (p, x, y) => Math.hypot(p.x - x, p.y - y);
        function ileri(x, y, pay) {                        // s'den öteye en yakın nokta (yalnız önündeki kısa pencere: karşı kıyıya atlamaz)
            const n = cizgi().n;
            let en = -1, u = pay;
            for (let k = c.s; k <= Math.min(n.length - 1, c.s + PENCERE); k++) { const d = uzak(n[k], x, y); if (d <= u) { u = d; en = k; } }
            return en;
        }
        const cizilenYakin = (x, y, pay) => { const n = cizgi().n; for (let k = c.s; k >= 0; k -= 2) if (uzak(n[k], x, y) <= pay) return true; return false; };
        function cizgiBitti() {
            c.i++; c.s = 0; c.tut = false; c.sapma = 0; c.gosterim = 0;
            if (c.i >= yol.cizgiler.length) { c.bitti = true; return 'harf'; }
            return 'cizgi';
        }
        function sapti() {
            c.tut = false;
            if (++c.sapma < SAPMA_SINIRI) return 'sapma';
            c.sapma = 0; c.s = 0; c.hata++; c.gosterim++;
            return c.gosterim >= GOSTER_SINIRI ? 'yardim' : 'goster';
        }
        function adim(x, y, pay) {
            if (cizgi().nokta) return uzak(cizgi().n[0], x, y) <= Math.min(pay, NOKTA) ? cizgiBitti() : '';     // kaldırmadan noktaya kayan parmak: nokta, üstüne gelince olur
            const n = cizgi().n, k = ileri(x, y, pay);
            if (k < 0) {
                if (!c.tut) return '';
                return cizilenYakin(x, y, pay) ? '' : sapti();
            }
            c.tut = true;
            if (k > c.s) c.s = k;
            return c.s >= n.length - 2 ? cizgiBitti() : 'ilerle';
        }
        // Parmak indi. Nokta dokunuşla biter; çizgide yalnız kaldığı yere yakınsa tutar
        c.dokun = (x, y, pay) => {
            if (c.bitti) return '';
            c.son = { x, y };
            if (cizgi().nokta) return uzak(cizgi().n[0], x, y) <= pay * 1.25 ? cizgiBitti() : 'uzak';
            const k = ileri(x, y, pay * 1.15);
            if (k < 0) { c.tut = false; return 'uzak'; }
            c.tut = true;
            return 'tuttu';
        };
        // Parmak kaydı: hızlı kayan parmağın arası da kısa adımlarla denetlenir
        c.kay = (x, y, pay) => {
            if (c.bitti || !c.son) return '';
            const a = c.son, b = Math.hypot(x - a.x, y - a.y), m = Math.max(1, Math.ceil(b / 4));
            let sonuc = '';
            c.son = { x, y };
            for (let i = 1; i <= m; i++) {
                const r = adim(a.x + (x - a.x) * i / m, a.y + (y - a.y) * i / m, pay);
                if (r && r !== 'ilerle' && r !== 'sapma') return r;    // çizgi bitti ya da yeniden gösterilecek: hareketin kalanı sayılmaz
                if (r) sonuc = r;
            }
            return sonuc;
        };
        c.birak = () => { c.tut = false; c.son = null; };
        // Kaydırmadan ilerletme (klavye, yalnız dokunan çocuk): n örnek öteye
        c.ilerlet = (n) => {
            if (c.bitti) return '';
            if (cizgi().nokta || c.s + n >= cizgi().n.length - 2) return cizgiBitti();
            c.s += n;
            return 'ilerle';
        };
        c.tamamla = () => { c.yardim++; return cizgiBitti(); };        // Top çizdi
        c.uc = () => (c.bitti ? null : cizgi().n[c.s]);
        return c;
    }

    /* ------------------------------------------------------------ bölümler */
    const BOLUMLER = [
        { ad: 'Ünlüler', tip: 'bul', harfler: 'AEIİOÖUÜ', secenek: [2, 3, 3, 3, 3, 3], etiket: 3 },
        { ad: 'Ünsüzler', tip: 'bul', harfler: 'BCÇDFGHKLM', secenek: [3, 3, 3, 4, 4, 4], etiket: 2 },
        { ad: 'Kuma çiz', tip: 'ciz', kademe: ['IL', 'TEFH', 'AVKNZY', 'COUD', 'SBRPMİÖÜÇŞG'] },
        { ad: 'Yeni ünsüzler', tip: 'bul', harfler: 'NPRSŞTVYZ', secenek: [3, 4, 4, 4, 4, 4], etiket: 1 },
        // Küçüğü büyüğüne benzeyenler → benzemeyenler → işaretliler → I ı, İ i
        { ad: 'Büyük ve küçük', tip: 'es', kademe: ['COSUVZKPJ', 'AEBDGHMNRLTFY', 'ÇŞÖÜĞABEGR', 'Iİ'] },
        { ad: 'İlk harfi bul', tip: 'harf', secenek: [3, 4, 4, 4, 4, 4], ciz: { 1: 'ILİOCUVÜÖ', 3: 'TNEASYZH', 5: 'KMRPBDFGÇŞ' } },
    ];
    // Küçükleri birbirine benzeyen harfler aynı turda bulunmaz
    const KARISAN = ['BDPG', 'MN', 'IL', 'ĞG', 'CÇ', 'SŞ', 'OÖ', 'UÜ', 'UN', 'VY', 'IJ', 'İJ', 'AD', 'EC', 'HN', 'TF', 'KH'];
    const karisir = (a, b) => KARISAN.some((g) => g.includes(a) && g.includes(b));

    const karistir = (L_, r) => { const D = L_.slice(); for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } return D; };
    const sec = (L_, r) => L_[Math.floor(r() * L_.length)];

    // Doğru sözcüğün yanına, hiçbir adı o harfle başlamayan ve birbirinden ayrı harfli sözcükler
    function yanlisSozcukler(harf, n, r, uzakDur) {
        const L_ = karistir(Object.keys(SOZCUK), r).filter((s) => !harfleri(s).includes(harf) && ILK[s] !== YAKIN[harf]);
        const D = [], H = new Set([harf]);
        for (const tur of [0, 1]) for (const s of L_) {
            if (D.length >= n) return D;
            if (H.has(ILK[s]) || D.includes(s) || (!tur && uzakDur.has(s))) continue;
            D.push(s); H.add(ILK[s]);
        }
        return D;
    }
    function yanlisHarfler(sozcuk, n, r, zor) {
        const h = ILK[sozcuk], yasak = new Set(harfleri(sozcuk)), D = [];
        // Zor turda bir yakın harf (İnek → I); kolay turda yakın harf hiç yok
        if (zor && YAKIN[h] && !yasak.has(YAKIN[h])) D.push(YAKIN[h]);
        for (const x of karistir(HARFLER, r)) {
            if (D.length >= n) break;
            if (yasak.has(x) || D.includes(x) || x === 'Ğ' || x === YAKIN[h] || D.some((y) => YAKIN[y] === x)) continue;
            D.push(x);
        }
        return D;
    }
    // Doğru yanıt art arda ikiden çok aynı yerde durmasın
    function yerlestir(dogru, yanlis, r, izler) {
        let L_, k;
        for (let d = 0; d < 12; d++) {
            L_ = karistir([dogru, ...yanlis], r); k = L_.indexOf(dogru);
            const n = izler.length;
            if (!(n > 1 && izler[n - 1] === k && izler[n - 2] === k)) break;
        }
        izler.push(k);
        return L_;
    }

    function uret(no, r) {
        const B = BOLUMLER[no - 1], D = [], izler = [];
        if (B.tip === 'bul') {
            let H = karistir([...B.harfler], r);
            if (no === 1) H = ['A', ...H.filter((h) => h !== 'A')];
            const gorulen = new Set();
            B.secenek.forEach((n, i) => {
                const harf = H[i % H.length], dogru = sec(SOZCUKLERI[harf], r), yan = yanlisSozcukler(harf, n - 1, r, gorulen);
                [dogru, ...yan].forEach((s) => gorulen.add(s));
                D.push({ tip: 'bul', harf, dogru, secenek: yerlestir(dogru, yan, r, izler), etiket: i < B.etiket });
            });
        } else if (B.tip === 'ciz') {
            B.kademe.forEach((g) => { const harf = sec([...g], r); D.push({ tip: 'ciz', harf, cizilen: harf, sozcuk: sec(SOZCUKLERI[harf], r) }); });
        } else if (B.tip === 'es') {
            const once = new Set();
            B.kademe.forEach((g, i) => {
                const L_ = i === 3 ? ['I', 'İ'] : [];
                const aday = karistir([...(i === 3 ? 'AEKRMBG' : g)], r);
                // İşaretli turda en az iki işaretli harf bulunur
                if (i === 2) aday.sort((a, b) => 'ÇŞÖÜĞ'.includes(b) - 'ÇŞÖÜĞ'.includes(a));
                for (const h of aday) if (L_.length < 3 && !once.has(h) && !L_.some((x) => x === h || karisir(x, h))) L_.push(h);
                L_.forEach((h) => once.add(h));
                const ust = karistir(L_, r);
                let alt = karistir(L_, r);
                for (let d = 0; d < 12 && alt.every((h, k) => h === ust[k]); d++) alt = karistir(L_, r);
                D.push({ tip: 'es', ust, alt });
            });
        } else {
            const once = new Set();
            B.secenek.forEach((n, i) => {
                const havuz = B.ciz[i] ? [...B.ciz[i]] : HARFLER.filter((h) => SOZCUKLERI[h]);
                const harf = sec(havuz.filter((h) => !once.has(h)), r), sozcuk = sec(SOZCUKLERI[harf], r);
                once.add(harf);
                D.push({ tip: 'harf', harf, sozcuk, dogru: harf, secenek: yerlestir(harf, yanlisHarfler(sozcuk, n - 1, r, i >= 2), r, izler) });
                if (B.ciz[i]) D.push({ tip: 'ciz', harf, cizilen: kucuk(harf), sozcuk, kucuk: true });
            });
        }
        return D;
    }

    /* ------------------------------------------------------------ oyun durumu
       dene(h) → { sonuc: 'dogru' | 'yanlis' | 'yok', parla: [seçenek], turBitti }. Yanlış seçenek o soruda söner; ikinci yanlışta doğrusu parlar. */
    function baslat(no, rastgele) {
        const r = rastgele || Math.random, B = BOLUMLER[no - 1];
        const O = { no, B, liste: uret(no, r), i: 0, dogru: 0, yanlis: 0 };
        const kur = () => {
            const s = Object.assign({}, O.liste[O.i], { sonuk: [], hata: 0, bitti: false });
            if (s.tip === 'es') { s.tamam = []; s.sonukAlt = {}; s.secili = s.ust[0]; }
            if (s.tip === 'ciz') { s.cizim = cizim(s.cizilen); s.sayilan = 0; }
            O.soru = s;
        };
        kur();
        O.sonraki = () => { if (O.i >= O.liste.length - 1) return false; O.i++; kur(); return true; };
        O.dene = (x) => {
            const s = O.soru;
            if (s.bitti || s.tip === 'ciz' || s.tip === 'es') return { sonuc: 'yok', parla: [] };
            if (!s.secenek.includes(x) || s.sonuk.includes(x)) return { sonuc: 'yok', parla: [] };
            if (x === s.dogru) { s.bitti = true; O.dogru++; return { sonuc: 'dogru', parla: [], turBitti: true }; }
            s.sonuk.push(x); s.hata++; O.yanlis++;
            return { sonuc: 'yanlis', parla: s.hata >= 2 || s.sonuk.length >= s.secenek.length - 1 ? [s.dogru] : [] };
        };
        // 5. bölüm: u büyük harf, a küçük harfin (büyük yazılışı)
        O.esle = (u, a) => {
            const s = O.soru;
            if (s.tip !== 'es' || s.bitti || !s.ust.includes(u) || !s.alt.includes(a) || s.tamam.includes(u) || s.tamam.includes(a)) return { sonuc: 'yok', parla: [] };
            const den = (s.sonukAlt[u] = s.sonukAlt[u] || []);
            if (u === a) {
                s.tamam.push(u); O.dogru++;
                s.secili = s.ust.find((h) => !s.tamam.includes(h)) || null;
                s.bitti = !s.secili;
                return { sonuc: 'dogru', parla: [], turBitti: s.bitti };
            }
            if (den.includes(a)) return { sonuc: 'yok', parla: [u] };            // aynı yanlışta üsteleyen çocuğa da doğrusu gösterilir (yanlış saydırmaz)
            den.push(a); O.yanlis++;
            return { sonuc: 'yanlis', parla: den.length > 1 || s.alt.length - s.tamam.length - den.length < 2 ? [u] : [] };
        };
        O.sec = (u) => { const s = O.soru; if (s.tip === 'es' && s.ust.includes(u) && !s.tamam.includes(u)) s.secili = u; return s.secili; };
        // Çizim bitti: harf başına bir doğru, çizgi yeniden gösterildikçe bir yanlış
        O.cizildi = () => { const s = O.soru; if (s.tip !== 'ciz' || s.bitti || !s.cizim.bitti) return false; s.bitti = true; O.dogru++; return true; };
        return O;
    }

    return { HARFLER, AD, SOZCUK, SOZCUKLERI, ILK, YAKIN, YOL, KALIN, BOLUMLER, buyuk, kucuk, harfleri, karisir, harfYolu, cizim, uret, baslat, SAPMA_SINIRI, GOSTER_SINIRI };
});
