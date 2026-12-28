/* ============================================
   On Parmak — mini oyun: Dev Yumak (kelime oyunu, iç ad 'canavar') → window.OnParmakOyunlari.canavar
   --------------------------------------------
   Kukla tiyatrosunun yün odası: kelime üstte harf kutularında; kocaman bir yün yumağı sağdan yuvarlanıp gelir. Kelime
   bitince Kurbağa İPİ ÇEKER: ipte bir ilmek yumağa koşar, yumak geri yuvarlanır ve biraz küçülür, çekilen yünden Kurbağa'nın
   atkısı uzar. Yumak Kurbağa'ya değerse Kurbağa hoplar, bir can gider ve yumak başa yuvarlanır (kelime ve ilerleme
   korunur). Bitiş: kelimeler biter (= yün biter, atkı tamam, canlı) ya da 3 can biter.

   Yazım: metin boşlukla ayrılmış kelimeler; BOŞLUK da yazılır — kelimenin son kutusu Boşluk tuşudur ve ipi o çeker
   (son kelimede son harf). Böylece beklenen dizi = metnin kendisi (ölçüm, hız ve __opType ile birebir).

   Sözleşme (spec §6.1 + modül başlığı js/games/on-parmak.js; Ponpon Yolu ile aynı):
     baslat(alan, { metin, el, tohum, hizKat? }, { tus(dogruMu), bitti({ canliBitti }), hedef?(ch|null) }) → tutamaç
       tutamaç = { bas(ch), devamTusu() → bool, duraklat(acik) }
       - keydown dinleyicisi KURULMAZ; modül her tuşta önce devamTusu(), sonra bas(ch). duraklat(true|false) = Caps Lock
         (açıkken yumak yuvarlanmaz, can gitmez; kapanınca hemen sürer; dongu duraklat/surdur 'caps').
       - tus(dogruMu) her sayılan basışta tam bir kez, bas() içinde EŞZAMANLI; son doğru basışta bitti() de eşzamanlı.
         Can bitişi döngüden gelir. Yün çubuğu basışta (eşzamanlı) azalır; ilmeğin koşusu ve geri yuvarlanma görseldir.
       - hedef(ch): beklenen karakter değişince (başta, doğru basışta; bitişte null) — ortak hedefBildirici.
       - duyuru?(metin): can kaybı (oyun sürüyorsa) ve "Oyun durdu" — modülün kalıcı aria-live bölgesine.
       - hizKat: çocuğun kendi hızı (O.uyarlanirHiz).
   HUD sağda "Yün" etiketli çubuk + kalan/toplam: yumakta kalan yün (her çekişte bir dilim azalır; kazanınca 0).
   Diğer oyunların sayacı ilerlemeyi sayar, bu kalanı sayar — görünür "Yün" etiketi anlamı söyler. Yazılan kutuda onay
   işareti (renk dışı isabet; CSS, anında). Yanlış tuş: sıradaki kutu büyür ve bir kez yumuşak salınır, kırmızı yok.
     durdur(): döngü + ResizeObserver durur, DOM boşalır; tekrar çağrılabilir. Ölçü/döngü/durum/tutamaç/durdur
     OnParmakOyunOrtak.oyunKabugu'nda; kalpler canlarHud, devam katmanı devamKatmani (ortak, kopya yok).
   Belirleyicilik: yün rengi ve duvar dibindeki yumaklar rng(tohum) ile. Zaman yalnız döngünün dt'si (setTimeout yok).
   prefers-reduced-motion: ilmek koşusu, ezilme, hoplama ve sarkma salınımı yok — çekiş anında işler, geri yuvarlanma ve
   başa dönüş anında; temel hız düşük (uyarlanirHiz).
   Resimler: tools/blender/oyunlar/on-parmak-ponpon.py (O.resim); inmezse düz renk yumak + yazı ile yine oynanır.
   Çizim css/on-parmak-oyun1.css ile boyanır.
   ============================================ */
(function () {
    'use strict';

    const O = window.OnParmakOyunOrtak;           // ortak çekirdek + sahne yardımcıları + oyun kabuğu (önce yüklenir)
    const { svgEl, htmlEl, easeOut } = O;
    const H = 320;               // sahne yüksekliği (SVG birimi); genişlik kabın en/boy oranından
    const ZEMIN_Y = 284;         // yol halısının ortası (ayaklar ve yumağın altı burada)
    const DUVAR_Y = 252;         // duvar dibi (süs yumakları)
    const CAN = 3;
    const RENK_SAYISI = 3;
    const YARI_COK = 60, YARI_AZ = 26;     // yumağın yarıçapı: yün tamken / bitince
    const RESIM_YARI = 60;                 // yumak_* resmindeki yarıçap
    // Yaklaşma: konum m ∈ [0,1] (1 = başlangıç, sağ kenar; 0 = Kurbağa'ya değdi). Hız m/sn → sahne genişliğinden bağımsız.
    // Taban 0,05 = yol 20 sn (azaltılmış harekette ×0,6 → 33 sn). Hedef hızda (8 kelime/dk) 6 karakterlik kelime ~9 sn:
    // yumak ~0,45 ilerler, çekiş 0,5 geri yuvarlar → hedef hızdaki çocuk can kaybetmeden kazanır; hizKat yavaş yazana uyar.
    const HIZ = { taban: 0.05, min: 0.025, max: 0.09, artis: 0.002, azalis: 0.008 };
    const GERI = 0.5;            // bir çekişin geri yuvarlaması
    const UCUS_MS = 340;         // ilmeğin ipte koşusu
    const SEK_MS = 420;          // geri yuvarlanma (ease-out)
    const CEKIL_MS = 800;        // temastan sonra başa yuvarlanma
    const EZIL_MS = 360;         // çekişte ezilip toparlanma
    const SAC_MS = 520;          // uçuşan tüyler
    const ATIS_MS = 260;         // çekiş pozu (ilmek koşarken de sürer)
    const YANLIS_MS = 280;       // yanlış kutu işareti
    const HOP_MS = 520;          // temasta Kurbağa'nın hoplaması

    // Kurbağa pozlarında ipi tutan elin yeri (ayak ucundan; tools/blender/oyunlar/on-parmak-ponpon.py olcu.json)
    const EL = { kurbaga_dur: [26, -33], kurbaga_cek: [18, -46], kurbaga_hop: [39, -65], kurbaga_sevin: [41, -61] };
    // Uçuşan tüyler: yön (derece), uzaklık, boy
    const TUYLER = [[-165, 40, 0.8], [-135, 54, 1], [-105, 44, 0.7], [-78, 58, 1.1], [-50, 46, 0.8], [-20, 40, 0.9]];
    const ATKI_ADIM = 12.2, ATKI_OLCEK = 0.76;
    // Boyna dolanan ön halka: pozun boyun yeri ve eğimi
    const BOYUN = { kurbaga_dur: [1, -43, 0], kurbaga_cek: [-7, -43, -14], kurbaga_hop: [0, -43, 0], kurbaga_sevin: [0, -43, 0] };

    let s = null;   // etkin oyun durumu (tek örnek)

    const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);

    // Yumak: orijin = merkez. Yün katı döner, ışık ve gölge sabit kalır (yuvarlanırken parlaklık dönmez)
    function yumakCiz(parent, renk) {
        const g = svgEl('g', { class: 'op-canavar__yumak' }, parent);
        const govde = svgEl('g', {}, g);
        const donen = svgEl('g', {}, govde);
        svgEl('circle', { class: 'op-canavar__yumak-govde', r: RESIM_YARI - 2 }, donen);
        svgEl('path', { class: 'op-canavar__yumak-iplik', d: 'M-52 -18 Q0 -46 52 -18 M-56 6 Q0 -20 56 6 M-48 30 Q0 6 48 30' }, donen);
        O.resim('yumak_' + renk, donen);
        svgEl('circle', { r: RESIM_YARI - 1, fill: 'url(#op-yumak-golge)' }, govde);
        svgEl('circle', { r: RESIM_YARI - 1, fill: 'url(#op-yumak-isik)' }, govde);
        return { g, govde, donen };
    }
    function isikTanimla(svg) {
        const defs = svgEl('defs', {}, svg);
        const gecis = (id, cx, cy, r, duraklar) => {
            const d = svgEl('radialGradient', { id, cx, cy, r }, defs);
            for (const [yer, renk, sayd] of duraklar) svgEl('stop', { offset: yer, 'stop-color': renk, 'stop-opacity': sayd }, d);
        };
        gecis('op-yumak-isik', '34%', '24%', '44%', [[0, 'white', 0.42], [1, 'white', 0]]);
        gecis('op-yumak-golge', '40%', '30%', '76%', [[0.5, 'black', 0], [0.86, 'black', 0.22], [1, 'black', 0.4]]);
    }

    function baslat(alan, ayar, cbs) {
        durdur();
        const metin = String(ayar.metin || '');
        const kelimeler = metin.split(' ').filter(Boolean);
        const rnd = O.rng((ayar.tohum >>> 0) || 1);
        const azalt = O.azaltilmisHareket();
        const renk = Math.floor(rnd() * RENK_SAYISI);

        const kok = htmlEl('div', 'op-mini op-canavar');
        kok.dataset.tohum = String(ayar.tohum);
        kok.dataset.renk = String(renk);
        const fon = htmlEl('div', 'op-canavar__fon');
        fon.setAttribute('aria-hidden', 'true');
        const fonYolu = O.resimYolu ? O.resimYolu('s_yumak') : '';
        if (fonYolu) fon.style.backgroundImage = 'url("' + fonYolu + '")';
        kok.classList.toggle('is-resimsiz', !fonYolu);
        kok.appendChild(fon);
        const svg = svgEl('svg', { class: 'op-mini__svg op-canavar__svg', viewBox: '0 0 800 ' + H, role: 'img', focusable: 'false',
            'aria-label': 'Dev Yumak: kelimeyi yaz, Kurbağa ipi çekip yumağı geri yuvarlasın' });
        svg.setAttribute('preserveAspectRatio', 'xMinYMax meet');
        kok.appendChild(svg);
        isikTanimla(svg);

        // Duvar dibinde duran küçük yumaklar (tohumla dizilir)
        const susKat = svgEl('g', { class: 'op-canavar__suslar' }, svg);
        for (let x = 40 + rnd() * 90; x < 1600; x += 240 + rnd() * 260) {
            const k = 0.17 + rnd() * 0.1;
            const g = svgEl('g', { class: 'op-canavar__sus' }, susKat);
            g.dataset.x = String(Math.round(x));
            svgEl('ellipse', { class: 'op-canavar__golge', cx: x.toFixed(1), cy: DUVAR_Y + 1, rx: (RESIM_YARI * k * 1.05).toFixed(1), ry: 2.4 }, g);
            O.resim('yumak_' + Math.floor(rnd() * RENK_SAYISI), g, { x, y: DUVAR_Y - RESIM_YARI * k, olcek: k, don: rnd() * 360 });
        }

        const sepet = svgEl('g', { class: 'op-canavar__sepet' }, svg);
        svgEl('ellipse', { class: 'op-canavar__golge', cx: 0, cy: 0, rx: 36, ry: 5 }, sepet);
        O.resim('sepet', sepet, { olcek: 0.8 });
        const atkiKat = svgEl('g', { class: 'op-canavar__atki' }, svg);
        const atkiAlt = svgEl('path', { class: 'op-canavar__atki-alt' }, atkiKat);     // koyu kenar: krem çizgiler krem halıda kaybolmasın
        const golge = svgEl('ellipse', { class: 'op-canavar__golge', cy: ZEMIN_Y + 2, ry: 6 }, svg);
        // İp, Kurbağa ile yumağın arkasında: iki ucu elin ve yumağın altında kalır
        const ipKat = svgEl('g', { class: 'op-canavar__ip' }, svg);
        const ipler = ['alt', 'ust', 'bukum'].map((c) => svgEl('path', { class: 'op-canavar__ip-' + c }, ipKat));
        const oyuncu = svgEl('g', { class: 'op-canavar__oyuncu' }, svg);
        svgEl('ellipse', { class: 'op-canavar__golge', cx: 0, cy: 1, rx: 30, ry: 5 }, oyuncu);
        const poz = O.resim('kurbaga_dur', oyuncu);
        const boyun = svgEl('g', { class: 'op-canavar__atki' }, oyuncu);
        [-14, -5, 5, 14].forEach((x, i) => O.resim(i === 1 ? 'atki_k' : 'atki_' + renk, boyun, { x, y: 3 - x * x * 0.02, olcek: 0.6, don: -x * 1.6 }));
        // Kelimenin harfleri bitince elde beliren ilmek: Boşluk onu ipte koşturur
        const eldeki = svgEl('g', { class: 'op-canavar__eldeki' }, oyuncu);
        ilmekCiz(eldeki);
        const yumak = yumakCiz(svg, renk);
        const atisKat = svgEl('g', { class: 'op-canavar__atislar' }, svg);

        // HUD (HTML): canlar solda, kalan yün sağda; kelime kutuları altında ortada
        const hud = htmlEl('div', 'op-mini__hud op-canavar__hud');
        const canlar = O.canlarHud(CAN);
        const guc = htmlEl('div', 'op-canavar__guc');
        guc.setAttribute('role', 'img');
        const simge = svgEl('svg', { viewBox: '-62 -62 124 124', class: 'op-canavar__guc-simge', 'aria-hidden': 'true', focusable: 'false' }, guc);
        svgEl('circle', { class: 'op-canavar__yumak-govde', r: RESIM_YARI - 2 }, simge);
        O.resim('yumak_' + renk, simge);
        const cubuk = htmlEl('div', 'op-canavar__cubuk');
        cubuk.setAttribute('aria-hidden', 'true');
        const dilimler = kelimeler.map(() => cubuk.appendChild(htmlEl('span', 'op-canavar__dilim is-dolu')));
        const gucSayi = htmlEl('span', 'op-canavar__guc-sayi');
        gucSayi.setAttribute('aria-hidden', 'true');
        const gucAd = htmlEl('span', 'op-canavar__guc-ad', 'Yün');
        gucAd.setAttribute('aria-hidden', 'true');      // aria-label zaten "Kalan yün: …"
        guc.append(simge, gucAd, cubuk, gucSayi);
        hud.append(canlar.el, guc);
        const kelimeKap = htmlEl('div', 'op-canavar__kelime');
        kelimeKap.setAttribute('role', 'img');
        kok.append(hud, kelimeKap);

        const devam = O.devamKatmani();
        kok.appendChild(devam);
        alan.appendChild(kok);

        s = { alan, kok, svg, cbs, azalt, renk, kelimeler, ki: 0, hi: 0, kutular: [], kelimeKap, sepet, atkiKat, atkiAlt, halkalar: [], yerler: [], golge, ipler, oyuncu, poz, boyun,
            eldeki, yumak, atisKat, canlar, guc, dilimler, gucSayi, can: CAN, saglik: kelimeler.length, cekilen: 0, bitti: false, kazandi: false,
            zaman: 0, W: 800, pitX: 118, kenar: 14, m: 1, anim: null, toplar: [], sacilar: [], ezil: 0, atis: 0, yanlis: 0, hop: 0,
            yari: YARI_COK, aci: 0, sonX: null, hiz: O.uyarlanirHiz(Object.assign({ hizKat: ayar.hizKat }, HIZ)), kabuk: null };
        const benim = s;
        // Kabuk: ölçü (viewBox), ResizeObserver, döngü, durum/devam katmanı, tutamaç, durdur
        s.hedefBildir = O.hedefBildirici(kok, cbs.hedef);
        s.kabuk = O.oyunKabugu({ kok, svg, H, devam, adim, duyur: cbs.duyuru, olcu: (W) => {
            benim.W = W;
            benim.kenar = Math.max(12, W * 0.055);                 // geniş ekranda perdenin örttüğü pay
            benim.pitX = Math.round(Math.max(112, W * 0.145));
            benim.sonX = null;
            sepet.setAttribute('transform', 'translate(' + (benim.pitX - 74) + ' ' + (ZEMIN_Y - 16) + ')');
            atkiYolu(benim);
            if (benim.kabuk) ciz();
        } });
        kelimeCiz();
        hudYaz();
        hedefYaz();
        ciz();
        return s.kabuk.baslat(bas);
    }

    function ilmekCiz(g) {
        svgEl('circle', { class: 'op-canavar__ilmek-alt', r: 9 }, g);
        svgEl('circle', { class: 'op-canavar__ilmek-ust', r: 9 }, g);
        return g;
    }

    // ── Atkı ── Kurbağa'nın boynundan yere, oradan sepetin önünden sola uzanır; her çekişte bir parça uzar
    function atkiYolu(o) {
        const x = o.pitX, N = [];
        const y0 = ZEMIN_Y - 48, y1 = ZEMIN_Y + 6;
        for (let i = 0; i <= 14; i++) {              // boyundan yere: yumuşak düşüş
            const t = i / 14, u = 1 - t;
            N.push([u * u * u * (x - 6) + 3 * u * u * t * (x - 40) + 3 * u * t * t * (x - 26) + t * t * t * (x - 54),
                u * u * u * y0 + 3 * u * u * t * (y0 + 6) + 3 * u * t * t * (y1 - 2) + t * t * t * y1]);
        }
        for (let q = x - 62; q > Math.max(6, o.kenar - 10); q -= 8) N.push([q, y1 + Math.sin((x - q) / 17) * 2.6]);
        const yerler = [];
        let kalan = 0;
        for (let i = 1; i < N.length; i++) {
            const [ax, ay] = N[i - 1], [bx, by] = N[i], b = Math.hypot(bx - ax, by - ay);
            let k = kalan;
            for (; k < b; k += ATKI_ADIM) yerler.push([ax + (bx - ax) * k / b, ay + (by - ay) * k / b, Math.atan2(by - ay, bx - ax) * 180 / Math.PI + 180]);
            kalan = k - b;
        }
        while (o.halkalar.length) o.halkalar.pop().remove();
        o.yerler = yerler;
        yerler.forEach(([hx, hy, aci], i) => {
            o.halkalar.push(O.resim(i % 4 === 3 ? 'atki_k' : 'atki_' + o.renk, o.atkiKat, { x: hx, y: hy, don: aci, olcek: ATKI_OLCEK }));
        });
        atkiYaz(o);
    }
    function atkiYaz(o) {
        const n = o.halkalar.length, ilk = Math.min(3, n);
        const gorunen = ilk + Math.round((n - ilk) * o.cekilen / Math.max(1, o.kelimeler.length));
        o.halkalar.forEach((h, i) => { h.style.display = i < gorunen ? '' : 'none'; });
        o.atkiAlt.setAttribute('d', o.yerler.slice(0, gorunen).map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' '));
    }

    // ── Geometri ──
    function temasX() { return s.pitX + 40 + s.yari; }                  // yumağın Kurbağa'ya değdiği yer (merkez)
    function basX() { return s.W - s.kenar - s.yari - 4; }
    function yumakX(m) { return temasX() + m * (basX() - temasX()); }
    function gorunenM() {
        const a = s.anim;
        if (!a) return s.m;
        return a.m0 + (a.m1 - a.m0) * (a.tur === 'cekil' ? easeOut(a.t / a.sure) : easeOutQuint(a.t / a.sure));
    }
    function hedefYari() { return YARI_AZ + (YARI_COK - YARI_AZ) * (1 - s.cekilen / Math.max(1, s.kelimeler.length)); }

    // ── Kelime kutuları (HTML; tek kelime görünür) ──
    function sonKelimeMi() { return s.ki >= s.kelimeler.length - 1; }
    function kelimeCiz() {
        const kap = s.kelimeKap;
        kap.innerHTML = '';
        s.kutular = [];
        const k = s.kelimeler[s.ki];
        if (!k) { kap.removeAttribute('aria-label'); return; }
        const harfler = [...k];
        const n = harfler.length + (sonKelimeMi() ? 0 : 1.5);       // Boşluk kutusu 1,5 kutu genişliğinde
        kap.style.setProperty('--n', String(n));
        kap.setAttribute('aria-label', 'Yazılacak kelime: ' + k + (sonKelimeMi() ? '' : ', sonra Boşluk'));
        for (const ch of harfler) {
            const b = htmlEl('span', 'op-canavar__kutu', ch);
            kap.appendChild(b);
            s.kutular.push(b);
        }
        if (!sonKelimeMi()) {
            // Boşluk kutusu: ipi çeker. Çizili boşluk çubuğu simgesi (glif değil)
            const b = htmlEl('span', 'op-canavar__kutu op-canavar__kutu--bosluk');
            const ik = svgEl('svg', { viewBox: '0 0 24 12', 'aria-hidden': 'true', focusable: 'false' }, b);
            svgEl('path', { d: 'M3 3v6h18V3' }, ik);
            kap.appendChild(b);
            s.kutular.push(b);
        }
        kutuDurum();
    }
    function kutuDurum() {
        s.kutular.forEach((b, i) => {
            b.classList.toggle('is-yazildi', i < s.hi);
            b.classList.toggle('is-sira', i === s.hi && !s.bitti);
            if (i !== s.hi) { b.classList.remove('is-yanlis'); b.style.transform = ''; }
        });
        s.kok.dataset.kelime = String(s.ki);
    }

    function hudYaz() {
        s.kok.dataset.can = String(s.can);
        s.kok.dataset.saglik = String(s.saglik);
        s.canlar.guncelle(s.can);
        s.dilimler.forEach((d, i) => d.classList.toggle('is-dolu', i < s.saglik));
        s.gucSayi.textContent = s.saglik + '/' + s.kelimeler.length;
        s.guc.setAttribute('aria-label', 'Kalan yün: ' + s.saglik + ' / ' + s.kelimeler.length);
    }

    function beklenen() {
        if (s.bitti) return null;
        const k = s.kelimeler[s.ki];
        if (!k) return null;
        if (s.hi < k.length) return k[s.hi];
        return sonKelimeMi() ? null : ' ';
    }

    function hedefYaz() {
        s.hedefBildir(beklenen());               // ortak: yalnız değişince kok.dataset.hedef + cbs.hedef
    }

    // ── Girdi ──
    function bas(ch) {
        if (s.bitti) return;
        const exp = beklenen();
        if (exp == null) return;
        if (ch !== exp) {
            s.cbs.tus(false);
            if (!s) return;
            s.yanlis = YANLIS_MS;
            const b = s.kutular[s.hi];
            if (b) b.classList.add('is-yanlis');
            return;
        }
        s.cbs.tus(true);
        if (!s) return;              // modül çağrı içinde durdurduysa
        if (s.yanlis > 0) {          // bekleyen yanlış işareti bu kutuda söner, sıradaki kutuya geçmez
            s.yanlis = 0;
            const eski = s.kutular[s.hi];
            if (eski) { eski.classList.remove('is-yanlis'); eski.style.transform = ''; }
        }
        s.hi += 1;
        const k = s.kelimeler[s.ki];
        const atis = exp === ' ' || (s.hi >= k.length && sonKelimeMi());
        if (!atis) {
            kutuDurum();
            if (s.hi >= k.length) s.oyuncu.classList.add('is-hazir');   // harfler tamam: elde ilmek, Boşluk çeker
            hedefYaz();
            return;
        }
        // Çekiş: yün çubuğu hemen azalır (eşzamanlı), ilmeğin koşusu + geri yuvarlanma döngüde
        s.saglik -= 1;
        s.hiz.basari();
        ipCek(s.saglik === 0);
        s.ki += 1;
        s.hi = 0;
        hudYaz();
        if (s.ki >= s.kelimeler.length) { bitir(true); return; }
        kelimeCiz();
        hedefYaz();
    }

    // son = son çekiş (yün bitti): yumak küçülür ama geri yuvarlanmaz, yerinde kalır
    function ipCek(son) {
        s.oyuncu.classList.remove('is-hazir');
        s.atis = ATIS_MS;
        if (s.azalt) { vurus(son); return; }         // azaltılmış hareket: ilmek koşmaz, çekiş anında işler
        const el = ilmekCiz(svgEl('g', { class: 'op-canavar__ilmek' }, s.atisKat));
        s.toplar.push({ el, t: 0, son });
    }

    // İlmek yumağa vardı: yumak ezilir, küçülür, tüyler uçar, geri yuvarlanır (son çekişte yerinde kalır); atkı uzar
    function vurus(son) {
        const mx = yumakX(gorunenM());
        const g = svgEl('g', { class: 'op-canavar__sac', transform: 'translate(' + (mx - s.yari * 0.5).toFixed(1) + ' ' + (ZEMIN_Y - s.yari * 1.6).toFixed(1) + ')' }, s.atisKat);
        s.sacilar.push({ g, t: 0, tuy: TUYLER.map(([aci, uzak, k]) => ({ el: O.resim('tiftik_y', g), k,
            dx: Math.cos(aci * Math.PI / 180) * uzak, dy: Math.sin(aci * Math.PI / 180) * uzak * 0.7 })) });
        s.cekilen += 1;
        atkiYaz(s);
        if (s.azalt) s.yari = hedefYari();
        s.ezil = EZIL_MS;
        s.yumak.g.classList.add('is-vuruldu');
        if (window.AudioManager) window.AudioManager.play('pop');
        if (son) return;
        const m0 = gorunenM();
        s.m = Math.min(1, m0 + GERI);
        s.anim = s.azalt ? null : { tur: 'sek', m0, m1: s.m, t: 0, sure: SEK_MS };
    }

    function bitir(canli) {
        s.bitti = true;
        s.kazandi = canli;
        s.kabuk.bitir(canli ? 'canli' : 'canlar');
        kutuDurum();
        if (canli) s.kutular.forEach((b) => b.classList.add('is-yazildi'));
        hedefYaz();
        s.cbs.bitti({ canliBitti: canli });
    }

    // ── Döngü ──
    function adim(dt) {
        s.zaman += dt;
        // İpte koşan ilmekler (yumağa varınca vuruş)
        s.toplar = s.toplar.filter((t) => {
            t.t += dt;
            if (t.t >= UCUS_MS) { t.el.remove(); vurus(t.son); return false; }
            return true;
        });
        if (s.anim) {
            s.anim.t += dt;
            if (s.anim.t >= s.anim.sure) s.anim = null;
        }
        // Yuvarlanma: ilmek yoldayken ya da yumak geri/başa giderken durur (oyun adil: çekiş anı yakalanır)
        if (!s.bitti && !s.anim && s.toplar.length === 0) {
            s.m -= s.hiz.deger() * dt / 1000;
            if (s.m <= 0) {
                temas();
                if (!s) return;          // modül bitti() içinde durdurduysa
            }
        }
        const hy = hedefYari();
        s.yari = s.azalt ? hy : s.yari + (hy - s.yari) * (1 - Math.exp(-dt / 110));
        if (s.ezil > 0) { s.ezil = Math.max(0, s.ezil - dt); if (s.ezil === 0) s.yumak.g.classList.remove('is-vuruldu'); }
        if (s.atis > 0) s.atis = Math.max(0, s.atis - dt);
        if (s.hop > 0) s.hop = Math.max(0, s.hop - dt);
        if (s.yanlis > 0) {
            s.yanlis = Math.max(0, s.yanlis - dt);
            const b = s.kutular[s.hi];
            if (b) {
                if (s.yanlis === 0) { b.classList.remove('is-yanlis'); b.style.transform = ''; }
                else if (!s.azalt) {
                    const k = s.yanlis / YANLIS_MS;
                    b.style.transform = 'rotate(' + (Math.sin((1 - k) * Math.PI * 2 + 0.3) * 7 * k).toFixed(2) + 'deg)';
                }
            }
        }
        s.sacilar = s.sacilar.filter((x) => { x.t += dt; if (x.t >= SAC_MS) { x.g.remove(); return false; } return true; });
        ciz();
    }

    function temas() {
        s.m = 0;
        s.can -= 1;
        s.hiz.canKaybi();
        s.hop = HOP_MS;
        if (window.AudioManager) window.AudioManager.play('whoosh');
        hudYaz();
        if (s.can <= 0) { bitir(false); return; }
        if (typeof s.cbs.duyuru === 'function') s.cbs.duyuru('Yumak seni hoplattı. ' + s.can + ' can kaldı.');
        if (!s) return;
        s.m = 1;
        s.anim = s.azalt ? null : { tur: 'cekil', m0: 0, m1: 1, t: 0, sure: CEKIL_MS };
    }

    function oyuncuCiz() {
        let ad = 'kurbaga_dur', px = s.pitX, py = ZEMIN_Y, ey = 1;
        if (s.bitti && s.kazandi) {
            ad = 'kurbaga_sevin';
            if (!s.azalt) py -= Math.abs(Math.sin(s.zaman / 220)) * 9;
        } else if (s.hop > 0 && !(s.bitti && s.azalt)) {
            ad = 'kurbaga_hop';
            if (!s.azalt) {
                const k = 1 - s.hop / HOP_MS;
                py -= 4 * 26 * k * (1 - k);
                ey = 1 + 0.06 * Math.sin(k * Math.PI);
            }
        } else if (s.atis > 0 || s.toplar.length) {
            ad = 'kurbaga_cek';
        } else if (!s.azalt) ey = 1 + Math.sin(s.zaman / 420) * 0.008;       // hafif nefes
        s.poz.degis(ad);
        s.poz.yaz({ ex: 2 - ey, ey });
        s.oyuncu.setAttribute('transform', 'translate(' + px.toFixed(2) + ' ' + py.toFixed(2) + ')');
        const el = EL[ad], b = BOYUN[ad];
        s.boyun.setAttribute('transform', 'translate(' + b[0] + ' ' + b[1] + ') rotate(' + b[2] + ')');
        s.eldeki.setAttribute('transform', 'translate(' + (el[0] + 6) + ' ' + el[1] + ')');
        return [px + el[0], py + el[1]];
    }

    function ciz() {
        const m = gorunenM(), r = s.yari;
        const cx = yumakX(m);
        let cy = ZEMIN_Y + 2 - r, ex = 1, ey = 1;
        // Yuvarlanma açısı alınan yoldan: yol = açı × yarıçap (kaymadan döner)
        if (s.sonX !== null) s.aci += (cx - s.sonX) / r * 180 / Math.PI;
        s.sonX = cx;
        if (!s.azalt) {
            if (s.bitti && s.kazandi) cy -= Math.abs(Math.sin(s.zaman / 260)) * 5;       // küçücük kaldı, neşeyle zıplar
            if (s.ezil > 0) {
                const k = s.ezil / EZIL_MS;                       // 1 → 0: ezil, toparlan
                const e = Math.sin(k * Math.PI) * 0.12 * k;
                ex = 1 + e; ey = 1 - e;
            }
        }
        const k = r / RESIM_YARI;
        s.yumak.g.setAttribute('transform', 'translate(' + cx.toFixed(2) + ' ' + cy.toFixed(2) + ')');
        s.yumak.govde.setAttribute('transform', 'translate(0 ' + (r * (1 - ey)).toFixed(2) + ') scale(' + (k * ex).toFixed(4) + ' ' + (k * ey).toFixed(4) + ')');
        s.yumak.donen.setAttribute('transform', 'rotate(' + (s.aci % 360).toFixed(2) + ')');
        s.golge.setAttribute('cx', cx.toFixed(1));
        s.golge.setAttribute('rx', (r * 0.92).toFixed(1));

        // İp: elden yumağın üst soluna sarkar; ilmek koşarken gerilir
        const [ax, ay] = oyuncuCiz();
        const bx = cx - r * 0.56, by = cy - r * 0.76;
        const gergin = s.toplar.length ? 1 : (s.oyuncu.classList.contains('is-hazir') ? 0.5 : 0);
        const uzun = Math.hypot(bx - ax, by - ay);
        const enAlt = ZEMIN_Y - 6;
        let sark = Math.min(uzun * 0.2, 54) * (1 - 0.94 * gergin);
        if (!s.azalt && !gergin) sark += Math.sin(s.zaman / 520) * 1.6;
        const qx = (ax + bx) / 2, orta = (ay + by) / 2;
        const qy = orta + 2 * Math.max(0, Math.min(sark, enAlt - orta));
        const d = 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
        for (const p of s.ipler) p.setAttribute('d', d);

        for (const t of s.toplar) {
            const u = t.t / UCUS_MS, v = 1 - u;
            const x = v * v * ax + 2 * v * u * qx + u * u * bx, y = v * v * ay + 2 * v * u * qy + u * u * by;
            t.el.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
        }
        for (const x of s.sacilar) {
            const q = x.t / SAC_MS, e = s.azalt ? 0.7 : easeOut(q);
            x.g.style.opacity = String(Math.max(0, 1 - q * q));
            for (const p of x.tuy) p.el.yaz({ x: p.dx * e, y: p.dy * e + (s.azalt ? 0 : 20 * q * q), olcek: p.k });
        }
        s.kok.dataset.m = m.toFixed(3);
    }

    function durdur() {
        if (!s) return;
        const eski = s;
        s = null;
        eski.kabuk.durdur();
    }

    window.OnParmakOyunlari = window.OnParmakOyunlari || {};
    window.OnParmakOyunlari.canavar = { baslat, durdur };
})();
