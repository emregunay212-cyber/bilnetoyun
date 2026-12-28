/* ============================================
   On Parmak — mini oyun: Fener Gecesi (iç ad baloncuk; kelime oyunu, çok hedef) → window.OnParmakOyunlari.baloncuk
   --------------------------------------------
   Gece sahnesinde kelime taşıyan 2–4 kâğıt fener ön tepenin arkasından yükselir. İLK HARF hedefi seçer
   (OnParmakOyunOrtak.hedefSec): o harfle başlayan, tepeye (gitmeye) en yakın fener kilitlenir; kilit kelime bitene dek
   sürer. Kelime bitince Zürafa yıldız uçlu değneğini kaldırır, fener YANAR ve gökteki ışık dizisine süzülür (dizi = bitirilen
   kelimeler). Yazılamadan yukarı varan fener sönük gider: bir can (kelimesi de; kilitliyse kilit düşer). Bitiş: kelime
   listesi biter (canlı) ya da 3 fener gider. Ateş, çakmak, korku yok.
   İç ad, sınıf kökü (op-baloncuk), data-* ve kayıtlar eski oyunla aynıdır: testler ve yıldızlar bozulmaz.

   Yazım (denetçi kararı): BOŞLUK YAZILMAZ — her kelime kendi fenerinde; metin boşlukla ayrılmış kelime listesidir, fenerler
   metin sırasıyla doğar. Kilitliyken yanlış harf = hata (kilit sürer; başka fenerin ilk harfi de yanlıştır). Kilitsizken
   hiçbir GÖRÜNÜR fenerin ilk harfine uymayan harf = hata. Yanlışta kırmızı ve sert sallanma yok: sıradaki harf büyür, fener
   askısından hafifçe salınır.
   Yalnız GÖRÜNEN fener seçilebilir (OnParmakOyunOrtak.secilebilir): kelime kartı ön tepenin üstüne bütünüyle çıkana dek
   (p < P_CIK, data-gorunur="0") kilitlenmez ve klavye vurgusu onu göstermez.

   Sözleşme (modül başlığı js/games/on-parmak.js; dört oyunda aynı):
     baslat(alan, { metin, el, tohum, hizKat? }, { tus(dogruMu), bitti({ canliBitti }), hedef?(ch|null), duyuru?(metin) }) → tutamaç
       tutamaç = { bas(ch), devamTusu() → bool, duraklat(acik) } (OnParmakOyunOrtak.oyunKabugu verir).
       - keydown dinleyicisi KURULMAZ. tus() her sayılan basışta tam bir kez, bas() içinde EŞZAMANLI; son kelimenin bittiği
         basışta bitti() de eşzamanlı. Fener giderek bitiş döngüden gelir.
       - hedef(ch): kilit varsa kilitli kelimenin sıradaki harfi; yoksa EN ACİL GÖRÜNÜR fenerin (tepeye en yakın) ilk harfi;
         görünür fener yoksa ya da bitişte null. Değişince bildirilir (basışta ve döngüde).
       - duyuru(metin): can kaybı (oyun sürüyorsa) ve "Oyun durdu" — modülün kalıcı aria-live bölgesine.
       - hizKat: çocuğun yazma hızından gelen çarpan (0,45–1,2). Yavaşta hızlanma payı da küçülür (kare ile): tur uzadıkça
         oyun çocuğu geçmesin.
     durdur(): kabuk durdurur (döngü + ResizeObserver, DOM boşalır); tekrar çağrılabilir.
   Doğuş planı baslat'ta BİR KEZ, kare zamanlamasından bağımsız kurulur (rng(tohum), sahne çiziminden ÖNCE): kelime başına
   sırayla üç rnd() — u (şerit), kay (şerit içi kayma), faz (salınım). Şerit = floor(u × n) (n = şerit sayısı, sahne
   genişliğinden ve en uzun kelimeden, data-seritler); bir önceki kelimenin şeridine düşerse (+1) mod n. Zamanlama: başta iki fener (yolun %36'sı ve
   %24'ü — ikisi de görünür); sonra her DOGUS_P / hız saniyede bir (en çok min(4, n + 1) eşzamanlı); 2'nin altına düşünce
   sıradaki hemen doğar. Sıradakinin şeridinde alçakta (p < SERBEST_P) fener varsa doğuş bekler — şerit yine plandan.
   Geometri: p 0 → P_CIK fener tepenin arkasından çabuk çıkar; P_CIK → 1 kart HUD haplarının ALTINA dek ağır ağır yükselir →
   kelime hiçbir ekranda canların ya da sayacın altında kalmaz. Zürafa'nın durduğu sol sütunda şerit yoktur. Fener kelimeye
   göre enine uzar; sığmazsa yazı küçülür (en az 14 css pikseli). Komşu fenerler kilitliyken de (1,06) birbirine değmez.
   Alçak sahne (yatık telefon, < ALCAK_PX): 320 birimlik dünyanın alt 170'i görünür (op-mini--alcak); fenerler HUD haplarının
   arasında yükselir, bir şeritte tek fener durur. Dik tablette ışık dizisi yönerge levhasının altına iner (s.diziY).
   Zaman yalnız döngünün dt'si (setTimeout yok). prefers-reduced-motion: salınım, kıvılcım, süzülme yok (yanan fener doğrudan
   dizideki yerinde belirir), temel hız düşük (uyarlanirHiz × 0,6 → doğuş aralığı da uzar).
   Resimler: O.resim (tools/blender/oyunlar/on-parmak-fener.py). Resim inmezse altındaki düz biçimlerle (op-baloncuk__govde,
   __kart, __on) yine oynanır.
   Sayaç (sağ üst): ele alınan kelime = yanan + giden / toplam; yanan ayrıca data-patlayan + aria-label.
   ============================================ */
(function () {
    'use strict';

    const O = window.OnParmakOyunOrtak;           // ortak çekirdek + sahne yardımcıları + oyun kabuğu (önce yüklenir)
    const { svgEl, htmlEl, easeOut } = O;
    const H = 320;              // sahne yüksekliği (SVG birimi = çizim pikseli); genişlik kabın en/boy oranından
    const FON_W = 1600;         // fon ve ön tepe resminin genişliği (ortalanır, yanlardan kırpılır)
    const ON_YUK = 60;          // ön tepe + ahşap sahne kenarı resminin yüksekliği (sahnenin altına oturur)
    const CAYIR_Y = 280;        // ön tepenin üst kenarı (fenerler arkasından çıkar)
    const CAN = 3;
    const ESZ_MIN = 2, ESZ_MAX = 4;
    const SERIT_IDEAL = 205;    // şerit genişliği (en az 2 şerit; telefonda 2); uzun kelime sığmazsa şerit genişler
    // Fener resminin ölçüleri (çizim pikseli; dayanak = kelime kartının ortası) ve sahnedeki ölçeği
    const F = { k: 0.92, en: 172, kart: 122, ust: 55, alt: 60 };   // dar telefonda s.fk < k: iki şerit yan yana sığsın
    const DIZI_BOY = 26;        // dizi kendi sırasındayken (alçak sahne, dik tablet) kapladığı yükseklik
    const EX_MIN = 0.8;         // kısa kelimede fener bu kadar daralır
    const KILIT_K = 1.06;
    const YAZI = 30, YAZI_PX = 14.5;   // kelime boyu (SVG birimi) ve ekranda en küçük css pikseli
    const P_CIK = 0.12;         // bu p'de kelime kartı tepenin üstüne çıkmıştır (seçilebilir)
    const Y_CIK = CAYIR_Y - 30; // P_CIK'teki kart ortası
    // Alçak sahne (yatık telefon, 62–130 px): dünyanın alt 170 birimi görünür, tepe biraz aşağıda, fenerler HUD haplarının
    // ARASINDA yükselir. Yol kısa olduğu için bir şeritte aynı anda tek fener durur.
    const ALCAK_H = 170, ALCAK_PX = 132, ALCAK_TEPE = 22;
    // Hız: p/sn (p = 0 tepenin altında, 1 = yukarı vardı). Taban 0,045 → tırmanış ~22 sn
    // (azaltılmış harekette ×0,6 → ~37 sn). Hedef hızda (8 kelime/dk ≈ 6–7 sn/kelime) iki fener rahat yetişir.
    const HIZ = { taban: 0.045, min: 0.028, max: 0.08, artis: 0.0015, azalis: 0.006 };
    const DOGUS_P = 0.3;        // zamanlı doğuş aralığı = 0,3 p yol (taban hızda ~6,7 sn)
    const SERBEST_P = 0.66;     // bu yüksekliğin altındaki fener şeridini tutar (üst üste binmesin)
    const BASLANGIC = [0.36, 0.24];   // ikisi de tepenin üstünde (seçilebilir) başlar
    const YEDEK_P = 0.045;      // eksilince doğan fener: ucu tepenin arkasından görünür
    const YAK_MS = 380;         // yanma anı: halka + onay + kıvılcımlar
    const IZ_MS = 360;          // değnekten fenere yıldız izi
    const SUZUL_BEKLE = 220, SUZUL_MS = 1500;   // yanan fener durur (kelime okunur), sonra diziye süzülür
    const GIT_MS = 480;         // yanmadan giden fenerin sönüşü
    const YANLIS_MS = 340;
    const KUTLA_MS = 1500;      // kazanınca dizideki fenerlerin sırayla parlaması
    const POZ_MS = { degnek: 650, sasir: 1000 };
    const UC = [68, -114];      // 'degnek' pozunda yıldızın yeri (çizim pikseli, ayak ucundan; olcu.json zurafa_degnek.uc)

    let s = null;   // etkin oyun durumu (tek örnek)

    // ── Geometri ──
    // s.yan: sahnenin iki yanında tiyatro perdesinin (HUD'un kenar boşluğunun) kapladığı pay
    const ZURAFA_Y = 306;
    const ust = () => H - s.H;           // görünen dünyanın üst kenarı (alçak sahnede 150)
    const zurafaY = () => ZURAFA_Y + (s.alcak ? 8 : 0);
    const zurafaK = () => (s.alcak ? Math.max(0.45, Math.min(0.62, (zurafaY() - ust() - s.hudAlt + 6) / 150)) : s.W < 440 ? 0.62 : s.W < 640 ? 0.75 : 1);
    const zurafaX = () => s.yan + (s.alcak || s.W < 440 ? 26 : s.W < 640 ? 32 : 46);
    const solPay = () => (s.alcak ? Math.max(s.yan + 72, s.hudSol + 6) : s.yan + (s.W < 440 ? 68 : s.W < 640 ? 84 : 126));      // Zürafa'nın sütunu
    const sagPay = () => (s.alcak ? Math.max(0, s.hudSag) : s.yan) + 6;
    function seritler() {
        const alan = s.W - solPay() - sagPay();
        const n = Math.max(2, Math.floor(alan / Math.max(SERIT_IDEAL, s.enGenis)));
        return { n, en: alan / n };
    }
    // En uzun kelimenin en küçük okunur boyda istediği şerit genişliği
    function enGenisOlc() {
        const uzun = s.kelimeler.reduce((a, k) => Math.max(a, [...k].length), 1);
        return ((uzun * 0.64 * YAZI_PX / s.pxBirim + 14) / F.kart * F.en) * KILIT_K + 6;
    }
    const eszMax = () => Math.min(ESZ_MAX, seritler().n + 1);
    const ySon = () => (s.alcak ? ust() : s.hudAlt) + F.ust * s.fk * KILIT_K + 2;     // p = 1: fenerin tepesi HUD haplarının hemen altında (alçak sahnede sahnenin üst kenarında)
    function bx(b) {
        const { n, en } = seritler();
        const serit = Math.min(b.serit, n - 1);
        const bos = Math.max(0, en / 2 - b.yari * KILIT_K - 2);
        let x = solPay() + en * (serit + 0.5) + b.kay / 0.3 * Math.min(bos, 0.3 * en);
        if (!s.azalt && !s.bitti) x += Math.sin(s.zaman / 1100 + b.faz) * Math.min(6, bos);
        return Math.max(solPay() + b.yari * KILIT_K, Math.min(s.W - sagPay() - b.yari * KILIT_K, x));
    }
    function by(p) {
        const y0 = H + F.ust * s.fk + 6;
        const c = Y_CIK + (s.alcak ? ALCAK_TEPE : 0);
        if (p < P_CIK) return y0 + (c - y0) * Math.sin(p / P_CIK * Math.PI / 2);
        return c + (ySon() - c) * (p - P_CIK) / (1 - P_CIK);
    }
    const gorunurMu = (b) => b.p >= P_CIK;
    // Gökteki ışık dizisinde i. yanan fenerin yeri: HUD hapları arasında (ortadaki yönerge levhasının iki yanında),
    // yükselen fenerlerin üstünde
    function diziYeri(i) {
        const n = Math.max(1, s.kelimeler.length), x0 = (s.diziY ? s.yan : s.hudSol) + 12, x1 = s.W - (s.diziY ? s.yan : s.hudSag) - 12;
        const [o0, o1] = (!s.diziY && s.orta) || [x1, x1];
        const top = Math.max(1, o0 - x0 + x1 - o1), sol = Math.round(n * (o0 - x0) / top);
        const [a, b, sira, m] = i < sol ? [x0, o0, i, sol] : [o1, x1, i - sol, n - sol];
        // Dar ekranda dizi iki sıraya bölünür: fenercikler seçilebilir kalsın
        const kat = (b - a) / Math.max(1, m) < 34 ? 2 : 1, sut = Math.max(1, Math.ceil(m / kat)), ara = (b - a) / sut;
        const boy = (s.alcak || s.diziY ? DIZI_BOY : s.hudAlt - 4) / kat, k = Math.max(0.1, Math.min(0.3, ara / (F.en * 1.2), boy / (F.ust + F.alt)));
        const j = sira % sut;
        return { x: a + ara * (j + 0.5), y: ust() + s.diziY + 3 + F.ust * k + boy * Math.floor(sira / sut) + (kat < 2 ? 3 * Math.sin((j + 0.5) / sut * Math.PI) : 0), k };
    }
    // HUD haplarının kapladığı yer (SVG birimi): ölçü değişince okunur
    function hudOlc() {
        const kutu = s.kok.getBoundingClientRect(), birim = kutu.height > 0 ? kutu.height / s.H : 0.8;
        s.pxBirim = birim;
        const [sol, sag] = [s.canlar.el, s.sayac].map((e) => e.getBoundingClientRect());
        const ok = kutu.height > 0 && sol.width > 0;
        const kenar = Math.max(0, (kutu.width / birim - s.W) / 2);          // çok yassı sahnede yanlarda kalan pay
        s.hudAlt = ok ? (Math.max(sol.bottom, sag.bottom) - kutu.top) / birim + 5 : 52;
        s.hudSol = ok ? (sol.right - kutu.left) / birim - kenar : 140;
        s.hudSag = ok ? (kutu.right - sag.left) / birim - kenar : 120;
        s.yan = ok ? Math.max(0, (sol.left - kutu.left - 8) / birim - kenar) : 0;
        // Modülün yönerge levhası sahnenin üst ortasındaysa dizi ona girmez
        const oyunKok = s.kok.closest('.op-oyun'), lev = oyunKok && oyunKok.querySelector('.op-yonerge');
        const r = lev ? lev.getBoundingClientRect() : null;
        s.orta = ok && !s.alcak && r && r.width > 0 && r.top < kutu.top + kutu.height / 3
            ? [(r.left - kutu.left) / birim - kenar - 10, (r.right - kutu.left) / birim - kenar + 10] : null;
        if (s.orta) s.hudAlt = Math.max(s.hudAlt, (r.bottom - kutu.top) / birim + 5);
        // Levhanın iki yanında diziye yer yoksa (dik tablet) dizi levhanın altına iner, fenerler onun altında durur
        s.diziY = s.orta && s.orta[0] - s.hudSol + s.W - s.hudSag - s.orta[1] - 24 < 26 * s.kelimeler.length ? s.hudAlt - 2 : 0;
        if (s.diziY) s.hudAlt += DIZI_BOY;
        s.enGenis = enGenisOlc();
        // Alçak sahnede (yatık telefon) yazı büyük kalır, fener de biraz büyür; dar telefonda şeride sığacak kadar küçülür
        s.fk = Math.min(F.k * Math.max(1, Math.min(s.alcak ? 1.25 : 1.14, YAZI_PX / birim / YAZI)), (seritler().en - 6) / (F.en * EX_MIN * KILIT_K));
    }

    // ── Çizim ──
    function fenerCiz(b) {
        const g = svgEl('g', { class: 'op-baloncuk__b' }, s.kat);
        g.dataset.kelime = b.kelime;
        g.dataset.sira = String(b.sira);
        g.dataset.serit = String(b.serit);
        const ic = svgEl('g', { class: 'op-baloncuk__ic' }, g);        // kilit ölçeği + yanlış salınımı burada
        b.halka = svgEl('rect', { class: 'op-baloncuk__halka' }, ic);   // kilit: kesikli altın çerçeve
        b.govde = svgEl('rect', { class: 'op-baloncuk__govde op-baloncuk__govde--' + b.renk }, ic);
        b.kart = svgEl('rect', { class: 'op-baloncuk__kart' }, ic);
        b.resim = O.resim('fener_' + b.renk, ic, {});
        b.yazi = svgEl('text', { class: 'op-baloncuk__kelime', x: 0 }, ic);
        b.harfler = [...b.kelime].map((ch) => { const ts = svgEl('tspan', {}, b.yazi); ts.textContent = ch; return ts; });
        b.g = g;
        b.ic = ic;
        fenerOlc(b);
        return g;
    }
    // Fener kelimeye göre enine uzar; şeride sığmazsa yazı küçülür (ekranda YAZI_PX'in altına inmez)
    function fenerOlc(b) {
        const { en } = seritler();
        const n = [...b.kelime].length;
        b.yazi.setAttribute('font-size', YAZI);
        let w = 0;
        try { w = b.yazi.getComputedTextLength(); } catch (e) { /* gizli sahne: tahmin */ }
        if (!(w > 0)) w = n * YAZI * 0.58;
        const exMax = Math.max(EX_MIN, (en - 6) / (F.en * s.fk * KILIT_K));
        const enAz = YAZI_PX / s.pxBirim, q = s.fk / F.k, hedef = Math.max(enAz, YAZI * q), oran = w / YAZI;    // oran: 1 birim boyda kelime eni
        const kart = F.kart * s.fk, ex = Math.max(EX_MIN, Math.min(exMax, (oran * hedef + 24 * q) / kart));
        const boy = Math.max(enAz, Math.min(hedef, (kart * ex - 12) / oran));
        b.ex = ex;
        b.yari = F.en * s.fk * ex / 2;
        b.yazi.setAttribute('font-size', boy.toFixed(1));
        b.yazi.setAttribute('y', (boy * 0.34).toFixed(1));
        const kutu = (e, gen, yuk, r, dy) => {
            for (const [k, v] of [['x', -gen / 2], ['y', -yuk / 2 + (dy || 0)], ['width', gen], ['height', yuk], ['rx', r]]) e.setAttribute(k, v.toFixed(1));
        };
        kutu(b.halka, b.yari * 2 + 8, 84 * q, 40);
        kutu(b.govde, b.yari * 2 - 8, 66 * q, 30);
        kutu(b.kart, kart * ex - 6, 35 * q, 7);
        b.resim.yaz({ olcek: s.fk, ex });
    }
    // Yıldız biçimi (kıvılcım, değnek izi, gökteki kırpışan yıldızlar)
    function yildizYolu(r) {
        let d = '';
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r;
            d += (i ? 'L' : 'M') + (Math.cos(a) * q).toFixed(1) + ' ' + (Math.sin(a) * q).toFixed(1);
        }
        return d + 'Z';
    }
    const yer = (g, x, y, ek) => g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' + (ek || ''));

    function baslat(alan, ayar, cbs) {
        durdur();
        const kelimeler = String(ayar.metin || '').split(' ').filter(Boolean);
        const rnd = O.rng((ayar.tohum >>> 0) || 1);
        const azalt = O.azaltilmisHareket();
        const plan = planKur(kelimeler, rnd);      // önce plan: sahne çizimi rng'yi plandan SONRA tüketir

        const kok = htmlEl('div', 'op-mini op-baloncuk');
        kok.dataset.tohum = String(ayar.tohum);
        const fon = O.resimYolu('s_fener');
        if (fon) kok.style.backgroundImage = 'url("' + fon + '")';
        const svg = svgEl('svg', { class: 'op-mini__svg op-baloncuk__svg', viewBox: '0 0 800 ' + H, role: 'img', focusable: 'false',
            'aria-label': 'Fener Gecesi: fenerin ilk harfine bas, kelimeyi yaz, fener yansın' });
        svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
        kok.appendChild(svg);
        // Yanan fenerin halesi: ortası sıcak, kenarı eriyen ışık
        const hale = svgEl('radialGradient', { id: 'op-fener-isik' }, svgEl('defs', {}, svg));
        for (const [o, a] of [[0, 0.85], [0.5, 0.5], [1, 0]]) svgEl('stop', { offset: o, 'stop-color': '#ffc05a', 'stop-opacity': a }, hale);

        // Arkadan öne: kırpışan yıldızlar (tohumla), ışık dizisi, fenerler, ön tepe, Zürafa, efektler
        const dunya = svgEl('g', {}, svg);
        const yildizlar = svgEl('g', { class: 'op-baloncuk__yildizlar' }, dunya);
        for (let x = 30 + rnd() * 60; x < FON_W; x += 90 + rnd() * 110) {
            const y = svgEl('path', { class: 'op-baloncuk__yildiz', d: yildizYolu(2.4 + rnd() * 2.6) }, yildizlar);
            yer(y, x, 62 + rnd() * 120);
        }
        const dizi = svgEl('g', { class: 'op-baloncuk__dizi' }, dunya);
        const kat = svgEl('g', { class: 'op-baloncuk__kat' }, dunya);
        const on = svgEl('g', { class: 'op-baloncuk__on' }, dunya);
        svgEl('path', { class: 'op-baloncuk__cayir', d: 'M0 22 Q200 2 400 18 T800 16 T1200 14 T1600 20 V60 H0Z' }, on);
        svgEl('rect', { class: 'op-baloncuk__sahne', x: 0, y: 37, width: FON_W, height: ON_YUK - 37 }, on);
        const onResim = O.resimYolu('f_on');
        if (onResim) svgEl('image', { href: onResim, x: 0, y: 0, width: FON_W, height: ON_YUK, preserveAspectRatio: 'none' }, on);
        const zurafa = O.resim('zurafa_dur', dunya, { sinif: 'op-baloncuk__zurafa' });
        const efekt = svgEl('g', { class: 'op-baloncuk__efektler' }, dunya);

        // HUD: canlar solda, ele alınan kelime sağda
        const hud = htmlEl('div', 'op-mini__hud op-baloncuk__hud');
        const canlar = O.canlarHud(CAN);
        const sayac = htmlEl('div', 'op-mini__sayac op-baloncuk__ilerleme');
        sayac.setAttribute('role', 'img');
        const ik = svgEl('svg', { viewBox: '0 0 24 24', class: 'op-baloncuk__ilerleme-ik', 'aria-hidden': 'true', focusable: 'false' }, sayac);
        svgEl('path', { d: 'M12 2.5v2M8 5h8M8 19h8M12 19v3' }, ik);
        svgEl('rect', { x: 3, y: 5.5, width: 18, height: 13, rx: 6 }, ik);
        const sayi = htmlEl('span', 'op-baloncuk__ilerleme-sayi');
        sayac.appendChild(sayi);
        hud.append(canlar.el, sayac);
        kok.appendChild(hud);
        const devam = O.devamKatmani();
        kok.appendChild(devam);
        alan.appendChild(kok);
        const alcak = kok.clientHeight > 0 && kok.clientHeight < ALCAK_PX, gorH = alcak ? ALCAK_H : H;
        kok.classList.toggle('op-mini--alcak', alcak);
        if (alcak) dunya.setAttribute('transform', 'translate(0 ' + (gorH - H) + ')');

        const hk = ayar.hizKat > 0 ? ayar.hizKat : 1;
        const hiz = O.uyarlanirHiz({ ...HIZ, artis: HIZ.artis * Math.min(1, hk * hk), hizKat: hk });
        s = { kok, svg, alcak, H: gorH, kat, on, dizi, efekt, yildizlar, zurafa, poz: 'dur', pozMs: 0, cbs, azalt, rnd, kelimeler, plan, sonraki: 0, sonSerit: -1, aktif: [],
            kilit: null, can: CAN, patlayan: 0, kacan: 0, bitti: false, kazandi: false, zaman: 0, W: 800, dogus: 0, efektler: [], yananlar: [],
            hudAlt: 52, hudSol: 140, hudSag: 120, yan: 0, orta: null, diziY: 0, enGenis: 0, fk: F.k, pxBirim: 1,
            hedefBildir: O.hedefBildirici(kok, cbs.hedef), canlar, sayac, sayi, hiz, kabuk: null };
        const benim = s;
        hudYaz();                                  // sayaç yazısı genişliği belirler: ölçüden önce
        s.kabuk = O.oyunKabugu({ kok, svg, H: gorH, devam, adim, duyur: cbs.duyuru, olcu: (W) => {
            benim.W = W;
            hudOlc();
            benim.kok.dataset.seritler = String(seritler().n);
            // Sahne 1600 birimden yassıysa ön tepe yanlara uzar (kenarda boşluk kalmaz)
            const fen = Math.max(1, benim.kok.clientWidth / benim.pxBirim / FON_W + 0.01);
            yer(benim.on, (W - FON_W * fen) / 2, H - ON_YUK + (alcak ? ALCAK_TEPE : 0), ' scale(' + fen.toFixed(3) + ' 1)');
            yer(benim.yildizlar, (W - FON_W) / 2, alcak ? 96 : 0);
            for (const b of benim.aktif) fenerOlc(b);
            if (benim.aktif.length) ciz();
        } });
        for (const p of BASLANGIC) if (s.sonraki < kelimeler.length) dogur(p);   // başlangıç şeritleri planda farklı
        hudYaz();
        hedefYaz();
        ciz();
        return s.kabuk.baslat(bas);
    }

    // ── Plan: kelime başına sabit sayıda rnd() (u, kay, faz) — zamanlamadan ve doluluktan bağımsız ──
    function planKur(kelimeler, rnd) {
        return kelimeler.map((kelime, sira) => {
            const u = rnd();
            const kay = (rnd() - 0.5) * 0.6;
            return { kelime, sira, u, kay, faz: rnd() * 6.3 };
        });
    }
    // Plandaki sıradaki kelimenin şeridi (yalnız u + önceki şerit + n'den)
    function siradakiSerit() {
        const { n } = seritler();
        let serit = Math.min(n - 1, Math.floor(s.plan[s.sonraki].u * n));
        if (serit === s.sonSerit) serit = (serit + 1) % n;
        return serit;
    }
    // ── Doğuş: metin sırasıyla; şerit plandan; şeridinde alçakta fener varsa bekler ──
    function siradakiDogabilir() {
        if (s.sonraki >= s.plan.length) return false;
        const { n } = seritler();
        const serit = siradakiSerit();
        return !s.aktif.some((b) => Math.min(b.serit, n - 1) === serit && (s.alcak || b.p < SERBEST_P));
    }
    function dogur(p0) {
        const pl = s.plan[s.sonraki];
        const serit = siradakiSerit();
        s.sonSerit = serit;
        const b = { kelime: pl.kelime, sira: pl.sira, serit, p: p0, ilerleme: 0, tehlike: p0, kay: pl.kay, faz: pl.faz, renk: pl.sira % 3,
            ex: 1, yari: 0, g: null, ic: null, harfler: [], yanlis: 0, gorunur: false };
        b.gorunur = gorunurMu(b);
        s.sonraki += 1;
        s.aktif.push(b);
        fenerCiz(b);
        harfDurum(b);
        fenerYerlestir(b);                   // döngüyü beklemez: basışta doğan fener bir kare bile köşede görünmez
        return true;
    }
    function eksikseDogur() {
        while (!s.bitti && s.aktif.length < ESZ_MIN && siradakiDogabilir()) dogur(YEDEK_P);
    }

    // ── Durum yazımı ──
    function harfDurum(b) {
        b.harfler.forEach((ts, i) => {
            ts.setAttribute('class', i < b.ilerleme ? 'is-yazildi' : (b === s.kilit && i === b.ilerleme ? 'is-sira' + (b.yanlis > 0 ? ' is-yanlis' : '') : ''));
        });
        b.g.classList.toggle('is-kilitli', b === s.kilit);
    }
    function hudYaz() {
        s.kok.dataset.can = String(s.can);
        s.kok.dataset.patlayan = String(s.patlayan);
        s.kok.dataset.kilit = s.kilit ? String(s.kilit.sira) : '';
        s.kok.classList.toggle('is-kilitli', !!s.kilit);
        s.canlar.guncelle(s.can);
        const n = s.kelimeler.length, islenen = s.patlayan + s.kacan;
        s.sayi.textContent = islenen + '/' + n;
        s.sayac.setAttribute('aria-label', 'Kelime: ' + islenen + ' / ' + n + ', yanan fener: ' + s.patlayan);
    }
    // Klavye vurgusu: kilitli kelimenin sıradaki harfi ya da en acil GÖRÜNÜR fenerin ilk harfi (ortak, tehlike = p)
    function hedefYaz() { s.hedefBildir(s.bitti ? null : O.beklenenHarf(O.secilebilir(s.aktif), s.kilit)); }
    // Zürafa: 'degnek' ve 'sasir' kısa sürer, sonra 'dur'a döner; 'sevin' (kazanınca) kalır
    function pozVer(ad) {
        if (s.poz === 'sevin') return;
        s.poz = ad;
        s.pozMs = POZ_MS[ad] || 0;
        s.zurafa.degis('zurafa_' + ad);
    }

    // ── Girdi ──
    function bas(ch) {
        if (s.bitti) return;
        if (s.kilit) {
            const b = s.kilit;
            const harfler = [...b.kelime];
            if (ch !== harfler[b.ilerleme]) {
                s.cbs.tus(false);
                if (!s) return;
                b.yanlis = YANLIS_MS;
                harfDurum(b);
                return;
            }
            s.cbs.tus(true);
            if (!s) return;
            ilerle(b);
            return;
        }
        const h = O.hedefSec(O.secilebilir(s.aktif), ch, null);
        if (!h) { s.cbs.tus(false); return; }
        s.cbs.tus(true);
        if (!s) return;
        s.kilit = h;
        ilerle(h);
    }
    function ilerle(b) {
        b.ilerleme += 1;
        b.yanlis = 0;
        if (b.ilerleme >= [...b.kelime].length) { yak(b); return; }
        harfDurum(b);
        hudYaz();
        hedefYaz();
    }

    // Kelime bitti: Zürafa değneğini kaldırır, fener yanar (halka + onay + kıvılcım), sonra diziye süzülür; eksikse yenisi doğar
    function yak(b) {
        const x = bx(b), y = by(b.p);
        s.kilit = null;
        s.aktif.splice(s.aktif.indexOf(b), 1);
        s.patlayan += 1;
        s.hiz.basari();
        harfDurum(b);
        b.g.remove();
        const sira = s.yananlar.length;
        const yanan = svgEl('g', { class: 'op-baloncuk__yanan' }, s.efekt);
        svgEl('ellipse', { class: 'op-baloncuk__isik', fill: 'url(#op-fener-isik)', rx: b.yari + 52, ry: 88 }, yanan);
        O.resim('fener_' + b.renk + '_yanik', yanan, { olcek: s.fk, ex: b.ex });
        yanan.appendChild(b.yazi);
        const kayit = { g: yanan, yazi: b.yazi, x, y, fk: s.fk, sira, t: 0, yerde: false };
        s.yananlar.push(kayit);

        const g = svgEl('g', { class: 'op-baloncuk__pop' }, s.efekt);
        yer(g, x, y);
        const halka = svgEl('circle', { class: 'op-baloncuk__pop-halka', r: b.yari.toFixed(1) }, g);
        const tik = O.tikCiz(g);                         // renk dışı isabet işareti: yanan fenerin köşesinde onay
        const damla = [];
        if (!s.azalt) {
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + 0.3;
                damla.push({ c: svgEl('path', { class: 'op-baloncuk__damla', d: yildizYolu(i % 2 ? 5 : 7.5) }, g), dx: Math.cos(a), dy: Math.sin(a) });
            }
            izCiz(x, y);
        }
        s.efektler.push({ tur: 'pop', g, halka, tik, damla, r: b.yari, tx: b.yari - 6, t: 0, sure: YAK_MS });
        pozVer('degnek');
        if (window.AudioManager) window.AudioManager.play('pop');
        hudYaz();
        if (bittiMi()) { bitir(true); return; }
        eksikseDogur();
        hedefYaz();
    }
    // Değneğin ucundan yanan fenere yıldız izi: sebep–sonuç görünsün (fener beklemeden yanar)
    function izCiz(x, y) {
        const k = zurafaK(), x0 = zurafaX() + UC[0] * k, y0 = zurafaY() + UC[1] * k;
        const g = svgEl('g', { class: 'op-baloncuk__iz' }, s.efekt);
        const parca = [];
        for (let i = 0; i < 7; i++) {
            const u = (i + 0.5) / 7;
            const c = svgEl('path', { class: 'op-baloncuk__iz-y', d: yildizYolu(3 + u * 3) }, g);
            yer(c, x0 + (x - x0) * u, y0 + (y - y0) * u - Math.sin(Math.PI * u) * 34);
            parca.push({ c, u });
        }
        s.efektler.push({ tur: 'iz', g, parca, t: 0, sure: IZ_MS });
    }
    function bittiMi() { return s.sonraki >= s.kelimeler.length && s.aktif.length === 0; }

    function bitir(canli) {
        s.bitti = true;
        s.kazandi = canli;
        if (s.kilit) { const k = s.kilit; s.kilit = null; harfDurum(k); }
        s.kabuk.bitir(canli ? 'canli' : 'canlar');
        hudYaz();
        hedefYaz();
        if (canli) {
            pozVer('sevin');
            // Kazanınca dizideki fenerler sırayla parlar (tek kutlama anı)
            if (!s.azalt) {
                const g = svgEl('g', { class: 'op-baloncuk__kutlama' }, s.efekt);
                const parca = s.yananlar.map((y, i) => ({ y, gec: i * 70, c: svgEl('path', { class: 'op-baloncuk__damla', d: yildizYolu(7) }, g) }));
                s.efektler.push({ tur: 'kutlama', g, parca, t: 0, sure: KUTLA_MS + 70 * parca.length });
            }
        }
        s.cbs.bitti({ canliBitti: canli });
    }

    // ── Döngü ──
    function adim(dt) {
        s.zaman += dt;
        if (!s.bitti) {
            const v = s.hiz.deger() * dt / 1000;
            const kacanlar = [];
            for (const b of s.aktif) {
                b.p += v;
                b.tehlike = b.p;
                b.gorunur = gorunurMu(b);
                if (b.p >= 1) kacanlar.push(b);
            }
            for (const b of kacanlar) {
                kac(b);
                if (!s || s.bitti) break;
            }
            if (!s) return;              // modül bitti() içinde durdurduysa
            if (!s.bitti) {
                s.dogus += v;
                if (s.dogus >= DOGUS_P && s.sonraki < s.kelimeler.length) {
                    if (s.aktif.length >= eszMax() || !siradakiDogabilir()) s.dogus = DOGUS_P;   // yer açılınca hemen
                    else { dogur(0); s.dogus = 0; }
                }
                eksikseDogur();
                hedefYaz();
            }
        }
        for (const b of s.aktif) {
            if (b.yanlis > 0) { b.yanlis = Math.max(0, b.yanlis - dt); if (b.yanlis === 0) harfDurum(b); }
        }
        if (s.pozMs > 0) { s.pozMs -= dt; if (s.pozMs <= 0) pozVer('dur'); }
        for (const y of s.yananlar) y.t += dt;
        s.efektler = s.efektler.filter((e) => { e.t += dt; if (e.t >= e.sure) { e.g.remove(); return false; } return true; });
        ciz();
    }

    // Yukarı vardı: fener yanmadan gider, solarak yükselir; bir can (kelimesi de); kilitliyse kilit düşer
    function kac(b) {
        s.aktif.splice(s.aktif.indexOf(b), 1);
        if (s.kilit === b) s.kilit = null;
        const x = bx(b);
        harfDurum(b);
        b.g.remove();
        b.yazi.remove();
        s.can -= 1;
        s.kacan += 1;
        s.hiz.canKaybi();
        if (window.AudioManager) window.AudioManager.play('whoosh');
        const g = svgEl('g', { class: 'op-baloncuk__puf' }, s.kat);
        g.appendChild(b.ic);
        s.efektler.push({ tur: 'puf', g, x, t: 0, sure: GIT_MS });
        pozVer('sasir');
        hudYaz();
        if (s.can <= 0) { bitir(false); return; }
        if (typeof s.cbs.duyuru === 'function') s.cbs.duyuru('Bir fener yanmadan gitti. ' + s.can + ' can kaldı.');
        if (!s) return;
        if (bittiMi()) { bitir(true); return; }
        eksikseDogur();
    }

    function fenerYerlestir(b) {
        yer(b.g, bx(b), by(b.p));
        b.g.dataset.p = b.p.toFixed(3);
        b.g.dataset.gorunur = b.gorunur ? '1' : '0';
        let don = s.azalt || s.bitti ? 0 : Math.sin(s.zaman / 900 + b.faz) * 1.2;
        if (b.yanlis > 0 && !s.azalt) {
            const k = b.yanlis / YANLIS_MS;
            don += Math.sin((1 - k) * Math.PI * 2) * 3 * k;          // askıdan bir yumuşak salınım
        }
        b.ic.setAttribute('transform', 'rotate(' + don.toFixed(2) + ' 0 ' + (-F.ust * s.fk).toFixed(1) + ')' + (b === s.kilit ? ' scale(' + KILIT_K + ')' : ''));
    }
    function ciz() {
        for (const b of s.aktif) fenerYerlestir(b);
        zurafaCiz();
        yananCiz();
        for (const e of s.efektler) {
            const k = Math.min(1, e.t / e.sure), u = easeOut(k);
            if (e.tur === 'pop') {
                // Onay: hemen tam görünür, son üçte birde söner (azaltılmış harekette ölçek yok)
                e.tik.style.opacity = String(Math.min(1, 3 * (1 - k)));
                e.tik.setAttribute('transform', 'translate(' + e.tx.toFixed(1) + ' -34)' + (s.azalt ? '' : ' scale(' + (0.9 + 0.2 * u).toFixed(3) + ')'));
                if (s.azalt) { e.halka.style.opacity = String(1 - k); continue; }
                e.halka.setAttribute('r', (e.r * (1 + 0.35 * u)).toFixed(1));
                e.halka.style.opacity = String(1 - u);
                for (const d of e.damla) {
                    yer(d.c, d.dx * (e.r + 26 * u), d.dy * (40 + 30 * u) + 10 * k * k, ' rotate(' + (80 * u).toFixed(1) + ')');
                    d.c.style.opacity = String(1 - k);
                }
            } else if (e.tur === 'iz') {
                // Iz değnekten fenere doğru sırayla parlayıp söner
                for (const p of e.parca) p.c.style.opacity = String(Math.max(0, 1 - Math.abs(k * 1.5 - p.u) * 2.6));
            } else if (e.tur === 'puf') {
                yer(e.g, e.x, ySon() - (s.azalt ? 0 : 30 * u));
                e.g.style.opacity = String(0.8 * (1 - k));
            } else {
                for (const p of e.parca) {
                    const kk = Math.max(0, Math.min(1, (e.t - p.gec) / 700));
                    const d = diziYeri(p.y.sira);
                    yer(p.c, d.x, d.y + 26 * easeOut(kk), ' rotate(' + (120 * kk).toFixed(1) + ') scale(' + (0.6 + kk).toFixed(2) + ')');
                    p.c.style.opacity = String(kk <= 0 ? 0 : 1 - kk);
                }
            }
        }
    }
    function zurafaCiz() {
        const k = zurafaK();
        // Nefes: hafif yaylanma; sevinirken küçük zıplama
        let ey = 1, dy = 0;
        if (!s.azalt) {
            if (s.poz === 'sevin') dy = -Math.abs(Math.sin(s.zaman / 190)) * 9;
            else ey = 1 + 0.012 * Math.sin(s.zaman / 620);
        }
        s.zurafa.yaz({ x: zurafaX(), y: zurafaY() + dy, olcek: k, ey });
    }
    // Yanan fenerler: kısa duruş, diziye süzülüş, orada hafif salınım
    function yananCiz() {
        for (const y of s.yananlar) {
            const d = diziYeri(y.sira);
            const q = s.azalt ? 1 : Math.max(0, Math.min(1, (y.t - SUZUL_BEKLE) / SUZUL_MS));
            const u = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;       // ekranda yer değiştirme: ease-in-out
            if (q >= 1 && !y.yerde) { y.yerde = true; y.yazi.remove(); s.dizi.appendChild(y.g); }
            else if (!y.yerde) y.yazi.style.opacity = String(Math.max(0, 1 - q * 3));
            const kucuk = d.k / y.fk;
            const x = y.x + (d.x - y.x) * u + Math.sin(Math.PI * u) * 18, yy = y.y + (d.y - y.y) * u;
            const sal = q >= 1 && !s.azalt ? Math.sin(s.zaman / 800 + y.sira) * 3 : 0;
            yer(y.g, x, yy, ' rotate(' + sal.toFixed(2) + ' 0 -16) scale(' + (1 + (kucuk - 1) * u).toFixed(4) + ')');
        }
    }

    function durdur() {
        if (!s) return;
        const eski = s;
        s = null;
        eski.kabuk.durdur();
    }

    window.OnParmakOyunlari = window.OnParmakOyunlari || {};
    window.OnParmakOyunlari.baloncuk = { baslat, durdur };
})();
