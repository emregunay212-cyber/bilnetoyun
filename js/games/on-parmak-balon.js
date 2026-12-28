/* ============================================
   On Parmak — mini oyun: Ponpon Yolu (harf oyunu, iç ad 'balon') → window.OnParmakOyunlari.balon
   --------------------------------------------
   Kukla tiyatrosunun ilk gösterisi: iplerle asılı yün ponponlar sağdan gelir, harf krem yamanın üstünde yazar. Doğru harf →
   Tavşan o ponponun kuyruğuna zıplar. Tutunduğu ponpon yavaşça iner; ayağı yastıklara değerse "pof" diye oturur (can
   gider) ve SIRADAKİ ponpona alınır (o ponponun harfi atlanır, basış sayılmaz). Bitiş: metin biter (canlı) ya da 3 can biter.
   Ponponun rengi harfin PARMAĞININ rengidir (ekran klavyesi ve kuklalarla aynı): renk, hangi parmak sorusunun ipucu.
   Yanlış tuş: hedefin harfi büyür ve doğru basılana dek büyük kalır, ponpon bir kez yumuşak salınır. Kırmızı flaş yok.

   Sözleşme (spec §6.1 + modül başlığı js/games/on-parmak.js):
     baslat(alan, { metin, el, tohum, hizKat? }, { tus(dogruMu), bitti({ canliBitti }), hedef?(ch|null) }) → tutamaç
       tutamaç = { bas(ch), devamTusu() → bool, duraklat(acik) }
       - Oyun kendi keydown dinleyicisini KURMAZ; modül her tuşta önce devamTusu() çağırır (true = yutuldu, sayılmaz),
         sonra yazılabilir karakteri bas(ch) ile verir. duraklat(true|false): Caps Lock — açıkken döngü durur (ponpon
         alçalmaz, can gitmez), kapanınca hemen sürer; açıkken devam tuşu oyunu sürdürmez (dongu duraklat/surdur 'caps').
       - tus(dogruMu) her sayılan basışta tam bir kez, bas() içinde EŞZAMANLI çağrılır; son doğru harfte bitti() de
         eşzamanlı gelir (sahte saatte döngü dönmese de akış ilerler). Can bitişi döngüden gelir.
       - hedef(ch): beklenen karakter değişince (başta, doğru basışta, can kaybında; bitişte null) — ortak hedefBildirici.
       - duyuru?(metin): can kaybı (oyun sürüyorsa) ve "Oyun durdu" — modülün kalıcı aria-live bölgesine.
       - hizKat: çocuğun kendi hızı (O.uyarlanirHiz).
   İsabet: doğru yazılan ponponda onay işareti (is-tamam; renk dışı, anında — klavye eylemi animasyonsuz).
     durdur(): döngü + ResizeObserver durur, DOM boşalır; tekrar çağrılabilir. Ölçü/döngü/durum/tutamaç/durdur
     OnParmakOyunOrtak.oyunKabugu'nda; kalpler canlarHud, devam katmanı devamKatmani (ortak, kopya yok).
   Belirleyicilik: ponpon yükseklikleri rng(tohum) ile (modül tohum = genel bölüm numarası).
   Zaman yalnız döngünün dt'si (setTimeout yok). prefers-reduced-motion: salınım/yay/yaylanma yok, atlayış ve kamera anında,
   tüyler yerinde söner; temel hız düşük (uyarlanirHiz).
   Resimler: tools/blender/oyunlar/on-parmak-ponpon.py (O.resim); inmezse düz renk ponpon + yama ile yine oynanır.
   Çizim css/on-parmak-oyun1.css ile boyanır.
   ============================================ */
(function () {
    'use strict';

    const O = window.OnParmakOyunOrtak;           // ortak çekirdek + sahne yardımcıları + oyun kabuğu (önce yüklenir)
    const { svgEl, htmlEl, easeOut } = O;
    const H = 320;              // sahne yüksekliği (SVG birimi); genişlik kabın en/boy oranından
    const YASTIK_Y = 284;       // yastıkların tepesi: ayak buraya değerse oturur
    const ARALIK = 150;         // ponponlar arası yatay uzaklık
    const EL_Y = 88;            // ponpon merkezinden Tavşan'ın ipi tutan eline
    const AYAK_Y = EL_Y + 53;   // ponpon merkezinden ayak ucuna
    const EL_X = 40;            // ipi tutan el gövdenin sağında: ayak x = el x - 40 (oturma pozunun dayanağı)
    const BAS_Y = 72;           // başlangıç ponponu (harfsiz)
    const YUK_MIN = 56, YUK_MAX = 98;   // harfli ponponların asılı durduğu yükseklik
    const YARI = 42;            // ponpon yarıçapı
    const HEDEF_KAT = 1.14;     // sıradaki ponpon biraz iri
    const ZIPLA_MS = 260;       // doğru basış atlayışı: kısa — klavyeyle sık yapılan eylem, girdiyi beklemez
    const KALK_MS = 620;        // yastıktan kalkış (seyrek an): önce oturuş, sonra zıplayış
    const OTUR_PAY = 0.36;      // kalkışın bu kadarı oturarak geçer
    const YANLIS_MS = 420;
    const HARF_BUYU = 1.24;
    const POF_MS = 760;
    const BIRAK_MS = 900;       // bırakılan ponpon yükselip söner
    const SALLAN_MS = 900;      // tutununca ip ve Tavşan salınır, söner
    const CAN = 3;
    const FON_GEN = 1600, FON_KAY = 0.22;     // dikişsiz fon; kameradan yavaş kayar
    const SERIT_GEN = 480;
    const HIZ = { taban: 9, min: 5, max: 20, artis: 0.35, azalis: 2 };   // alçalma, birim/sn
    const PARMAK_RENK = { serce: 0, yuzuk: 1, orta: 2, 'sol-isaret': 3, 'sag-isaret': 4 };
    const BOS_RENK = 5;
    // Pofta uçuşan tüyler: yön (derece) ve uzaklık
    const TUYLER = [[-168, 62], [-146, 50], [-118, 66], [-92, 44], [-64, 64], [-36, 52], [-12, 60]];

    let s = null;   // etkin oyun durumu (tek örnek)

    // Ponponun rengi = harfi yazan parmağın rengi. Dizilimde yoksa (olmaması gerekir) rastgele ama belirleyici
    function renkOf(harf, yedek) {
        const K = window.KlavyeDizilim;
        const p = K ? K.parmaklarOf(harf).slice(-1)[0] : '';
        const r = p ? (PARMAK_RENK[p] !== undefined ? PARMAK_RENK[p] : PARMAK_RENK[p.replace(/^(sol|sag)-/, '')]) : undefined;
        return r === undefined ? yedek : r;
    }

    // ── Çizim parçaları ──
    function ponponCiz(parent, b) {
        const g = svgEl('g', { class: 'op-balon__b op-balon__b--' + b.renk + (b.harf ? '' : ' op-balon__b--bos') }, parent);
        g.dataset.i = String(b.i);
        if (b.harf) { g.dataset.harf = b.harf; g.dataset.yuk = String(Math.round(b.taban)); g.dataset.renk = String(b.renk); }
        const ic = svgEl('g', { class: 'op-balon__ic' }, g);              // salınım bu katmanda (konumdan ayrı), ipin tepesinden
        svgEl('path', { class: 'op-balon__asma', d: 'M0 ' + (-H) + ' V-36' }, ic);
        const top = svgEl('g', {}, ic);                                   // iri/normal boy bu katmanda
        svgEl('path', { class: 'op-balon__kuyruk', d: 'M0 36 V94' }, top);
        svgEl('circle', { class: 'op-balon__govde', r: YARI - 3 }, top);
        O.resim('ponpon_' + b.renk, top);
        b.g = g; b.ic = ic; b.top = top;
        if (!b.harf) return;
        svgEl('circle', { class: 'op-balon__golge', r: 31, cy: 2 }, top);
        const harf = svgEl('g', { class: 'op-balon__yama' }, top);        // yanlışta büyüyen katman
        svgEl('circle', { class: 'op-balon__yama-zemin', r: 28 }, harf);
        O.resim('yama', harf);
        svgEl('circle', { class: 'op-balon__halka', r: 30 }, harf);
        const t = svgEl('text', { class: 'op-balon__harf', x: 0, y: 2 }, harf);
        t.textContent = b.harf;
        b.yama = harf;
        // Hedef işareti (renkten bağımsız): yalnız sıradaki ponponda, Tavşan'ın geldiği yandan gösterir
        svgEl('path', { class: 'op-balon__ok', d: 'M-73 -12 L-54 0 L-73 12 L-68 0 Z' }, g);
        // İsabet işareti (renkten bağımsız): harfi doğru yazılan ponponda onay (is-tamam); klavye eylemi → anında
        O.tikCiz(g, { class: 'op-mini__tik op-balon__tik', transform: 'translate(-34 -26)' });
    }

    function baslat(alan, ayar, cbs) {
        durdur();
        const metin = String(ayar.metin || '');
        const rnd = O.rng((ayar.tohum >>> 0) || 1);
        const azalt = O.azaltilmisHareket();

        const kok = htmlEl('div', 'op-mini op-balon');
        kok.dataset.tohum = String(ayar.tohum);
        // Fon SVG'nin arkasında ayrı katman: kayması yalnız birleştirme işidir, her karede yeniden boyanmaz
        const fon = htmlEl('div', 'op-balon__fon');
        fon.setAttribute('aria-hidden', 'true');
        const fonYolu = O.resimYolu ? O.resimYolu('s_ponpon') : '';
        if (fonYolu) fon.style.backgroundImage = 'url("' + fonYolu + '")';
        kok.appendChild(fon);
        const svg = svgEl('svg', { class: 'op-mini__svg op-balon__svg', viewBox: '0 0 800 ' + H, role: 'img', focusable: 'false',
            'aria-label': 'Ponpon Yolu: Tavşan ponpondan ponpona zıplar' });
        svg.setAttribute('preserveAspectRatio', 'xMinYMax meet');
        kok.appendChild(svg);

        const seritKat = svgEl('g', { class: 'op-balon__yastiklar' }, svg);
        svgEl('rect', { class: 'op-balon__yastik-zemin', x: -SERIT_GEN, y: YASTIK_Y + 4, width: 5000, height: H }, seritKat);
        const dunya = svgEl('g', { class: 'op-balon__dunya' }, svg);
        const pofKat = svgEl('g', { class: 'op-balon__poflar' }, dunya);
        const ponponKat = svgEl('g', {}, dunya);
        // Tavşan: ipi tutan pozlarda dayanak el, oturma pozunda ayak
        const oyuncu = svgEl('g', { class: 'op-balon__oyuncu' }, dunya);
        const poz = O.resim('tavsan_tut', oyuncu);

        // HUD (HTML) solda: canlar + ilerleme. Sağdan gelen harflerin üstüne binmez
        const hud = htmlEl('div', 'op-mini__hud op-balon__hud');
        const canlar = O.canlarHud(CAN);
        const ilerleme = htmlEl('div', 'op-mini__sayac op-balon__ilerleme');
        ilerleme.setAttribute('aria-hidden', 'true');
        hud.append(canlar.el, ilerleme);
        kok.appendChild(hud);
        const devam = O.devamKatmani();
        kok.appendChild(devam);
        alan.appendChild(kok);

        // Ponponlar: 0 = başlangıç (harfsiz), i ≥ 1 → metin[i-1]
        const ponponlar = [];
        for (let i = 0; i <= metin.length; i++) {
            const taban = i === 0 ? BAS_Y : YUK_MIN + rnd() * (YUK_MAX - YUK_MIN);
            const yedek = Math.floor(rnd() * BOS_RENK);
            const b = { i, harf: i === 0 ? '' : metin[i - 1], x: i * ARALIK, taban, y: taban, renk: i === 0 ? BOS_RENK : renkOf(metin[i - 1], yedek),
                faz: rnd() * Math.PI * 2, yanlis: 0, ipucu: false, birak: -1, gorunur: true };
            ponponCiz(ponponKat, b);
            ponponlar.push(b);
        }

        s = { alan, kok, svg, metin, cbs, azalt, ponponlar, oyuncu, poz, dunya, fon, seritKat, seritler: [], pofKat,
            canlar, ilerleme, i: 0, can: CAN, bitti: false, kazandi: false, zaman: 0, W: 800, G: 800, kat: 1, kenar: 200, kamera: 0,
            zip: null, sallan: SALLAN_MS, poflar: [], hiz: O.uyarlanirHiz(Object.assign({ hizKat: ayar.hizKat }, HIZ)), kabuk: null };
        const benim = s;
        hudYaz();                                // ölçüden önce: Tavşan'ın yeri HUD'un gerçek eninden hesaplanır
        // Kabuk: ölçü (viewBox), ResizeObserver, döngü, durum/devam katmanı, tutamaç, durdur
        s.hedefBildir = O.hedefBildirici(kok, cbs.hedef);
        s.kabuk = O.oyunKabugu({ kok, svg, H, devam, adim, duyur: cbs.duyuru, olcu: (W) => {
            const h = kok.clientHeight || H, kat = h / H;
            benim.W = W;
            benim.G = Math.max(W, (kok.clientWidth || W) / kat);       // 5:1'den geniş kapta da sağ kenar boş kalmaz
            benim.kat = kat;
            fon.style.width = 'calc(100% + ' + Math.ceil(FON_GEN * kat) + 'px)';     // bir resim boyu pay: kayarken sağı hep dolu
            // Tavşan'ın durduğu yer: sahnenin %20'si ama hep HUD'un sağında (telefonda HUD alt alta dizilir)
            const hudSag = (Math.max(canlar.el.getBoundingClientRect().right, ilerleme.getBoundingClientRect().right) - kok.getBoundingClientRect().left) / kat;
            benim.kenar = Math.min(W * 0.46, Math.max(W * 0.2, hudSag + YARI + 40));
            seritKur(benim);
            if (benim.kabuk) { benim.kamera = kameraHedef(); ciz(); }
        } });
        s.kamera = kameraHedef();
        hedefYaz();
        ciz();
        return s.kabuk.baslat(bas);
    }

    function seritKur(o) {
        const n = Math.ceil(o.G / SERIT_GEN) + 1;
        while (o.seritler.length < n) o.seritler.push(O.resim('yastiklar', o.seritKat, { x: o.seritler.length * SERIT_GEN, y: YASTIK_Y }));
    }

    // Tavşan hep sahnenin aynı yerinde durur; dünya kayar. Yastıkta otururken kamera onu bekler
    function oturuyor() { return !!s.zip && s.zip.yastiktan && s.zip.t < s.zip.sure * OTUR_PAY; }
    function kameraHedef() { return (oturuyor() ? s.zip.x0 : s.ponponlar[s.i].x) - s.kenar; }

    function hudYaz() {
        s.kok.dataset.can = String(s.can);
        s.canlar.guncelle(s.can);
        s.ilerleme.textContent = Math.min(s.i, s.metin.length) + ' / ' + s.metin.length;
    }

    function beklenen() { return !s.bitti && s.i < s.metin.length ? s.metin[s.i] : null; }

    function hedefYaz() {
        const ch = beklenen();
        s.ponponlar.forEach((b) => { b.hedef = b.i === s.i + 1 && !!ch; b.g.classList.toggle('is-hedef', b.hedef); });
        s.hedefBildir(ch);                       // ortak: yalnız değişince kok.dataset.hedef + cbs.hedef
    }

    // ── Girdi ──
    function bas(ch) {
        if (s.bitti) return;
        const hedef = s.ponponlar[s.i + 1];
        if (ch !== beklenen()) {
            s.cbs.tus(false);
            if (!s) return;
            if (hedef) { hedef.yanlis = YANLIS_MS; hedef.ipucu = true; hedef.g.classList.add('is-yanlis'); }   // harf hemen büyür; salınımı döngü söndürür
            return;
        }
        s.cbs.tus(true);
        if (!s) return;              // modül çağrı içinde durdurduysa
        s.hiz.basari();
        if (hedef) hedef.g.classList.add('is-tamam');
        atla(s.i + 1, false);
        if (s.i >= s.metin.length) { bitir(true); return; }
        hedefYaz();
    }

    function atla(j, yastiktan) {
        const eski = s.ponponlar[s.i];
        const bas0 = oyuncuKonum();
        eski.birak = 0;                          // bırakılan ponpon ipiyle yukarı çekilir
        s.i = j;
        const yeni = s.ponponlar[j];
        yeni.ipucu = false; yeni.yanlis = 0; yeni.g.classList.remove('is-yanlis');
        s.sallan = 0;
        s.zip = s.azalt ? null : { t: 0, sure: yastiktan ? KALK_MS : ZIPLA_MS, x0: bas0.x, y0: bas0.y, yay: yastiktan ? 58 : 30, yastiktan };
        hudYaz();
    }

    function bitir(canli) {
        s.bitti = true;
        s.kazandi = canli;
        s.kabuk.bitir(canli ? 'canli' : 'canlar');
        hedefYaz();
        s.cbs.bitti({ canliBitti: canli });
    }

    // ── Döngü ──
    function adim(dt) {
        s.zaman += dt;
        const cur = s.ponponlar[s.i];
        if (!s.bitti) {
            cur.y += s.hiz.deger() * dt / 1000;
            if (cur.y + AYAK_Y >= YASTIK_Y) {
                yastigaOturdu();
                if (!s) return;          // modül bitti() içinde durdurduysa (bas() ile aynı koruma)
            }
        }
        if (s.zip) { s.zip.t += dt; if (s.zip.t >= s.zip.sure) s.zip = null; }
        if (s.sallan < SALLAN_MS) s.sallan += dt;
        s.ponponlar.forEach((b) => {
            if (b.yanlis > 0) b.yanlis = Math.max(0, b.yanlis - dt);
            if (b.birak >= 0 && b.birak < BIRAK_MS) b.birak += dt;
        });
        s.poflar = s.poflar.filter((x) => { x.t += dt; if (x.t >= POF_MS) { x.g.remove(); return false; } return true; });
        const hedefK = kameraHedef();
        s.kamera = s.azalt ? hedefK : s.kamera + (hedefK - s.kamera) * (1 - Math.exp(-dt / 140));
        ciz();
    }

    function yastigaOturdu() {
        const cur = s.ponponlar[s.i];
        pof(cur.x - EL_X);
        s.can -= 1;
        s.hiz.canKaybi();
        if (window.AudioManager) window.AudioManager.play('pop');
        if (s.can <= 0) {
            cur.birak = 0;
            hudYaz();
            bitir(false);
            return;
        }
        if (typeof s.cbs.duyuru === 'function') s.cbs.duyuru('Pof! Yastığa oturdun. ' + s.can + ' can kaldı.');
        if (!s) return;
        // Tavşan sıradaki ponpona alınır; o ponponun harfi atlanır (basış sayılmaz)
        atla(s.i + 1, true);
        if (s.i >= s.metin.length) { bitir(true); return; }
        hedefYaz();
    }

    function pof(x) {
        const g = svgEl('g', { class: 'op-balon__pof', transform: 'translate(' + x + ' ' + (YASTIK_Y - 4) + ')' }, s.pofKat);
        const tuy = TUYLER.map(([aci, uzak], i) => ({ el: O.resim('tiftik', g), dx: Math.cos(aci * Math.PI / 180) * uzak, dy: Math.sin(aci * Math.PI / 180) * uzak * 0.7,
            k: 0.7 + (i % 3) * 0.22 }));
        s.poflar.push({ g, t: 0, tuy });
    }

    // Tutununca aşağı esner, söner: yalnız görüntü (can kuralı b.y'ye bakar)
    function esneme() {
        if (s.azalt || s.sallan >= SALLAN_MS) return 0;
        return Math.sin(Math.min(1, s.sallan / 420) * Math.PI) * 7 * Math.exp(-s.sallan / 420);
    }
    // Asılı salınım açısı (derece): zıplayış hızından doğar, söner; altta hep hafif bir nefes
    function salinim() {
        if (s.azalt) return 0;
        const t = s.sallan;
        return (t < SALLAN_MS ? Math.sin(t / 120) * 5 * Math.exp(-t / 320) : 0) + Math.sin(s.zaman / 760) * 0.9;
    }

    function ponponKonum(b) {
        let y = b.y;
        if (!s.azalt && b.i !== s.i && b.birak < 0) y += Math.sin(s.zaman / 620 + b.faz) * 2.5;   // bekleyen ponpon hafif iner çıkar
        if (b.i === s.i && b.birak < 0) y += esneme();
        if (b.birak >= 0 && !s.azalt) y -= easeOut(Math.min(1, b.birak / BIRAK_MS)) * 110;
        return { x: b.x, y };
    }

    // İpi tutan elin yeri (dünya birimi); son yastıkta gövdenin oturduğu yerin karşılığı
    function oyuncuKonum() {
        const b = s.ponponlar[s.i];
        if (s.bitti && !s.kazandi) return { x: b.x, y: YASTIK_Y - AYAK_Y + EL_Y };
        const p = ponponKonum(b);
        return { x: p.x, y: p.y + EL_Y };
    }

    function oyuncuCiz() {
        let p = oyuncuKonum(), don = 0, ad = 'tavsan_tut';
        const otur = (ez) => { s.poz.degis('tavsan_otur'); s.poz.yaz({ x: -EL_X, y: AYAK_Y - EL_Y + 3, ex: 1 + ez, ey: 1 - ez }); };
        if (s.zip) {
            const z = s.zip;
            let t = z.t / z.sure;
            if (oturuyor()) {              // pof: ezilir, toparlanır, sonra zıplar
                const k = t / OTUR_PAY;
                s.oyuncu.setAttribute('transform', 'translate(' + z.x0.toFixed(2) + ' ' + z.y0.toFixed(2) + ')');
                otur(Math.sin(k * Math.PI) * 0.13 * (1 - k * 0.5));
                return;
            }
            if (z.yastiktan) t = (t - OTUR_PAY) / (1 - OTUR_PAY);
            const e = easeOut(Math.min(1, t));
            p = { x: z.x0 + (p.x - z.x0) * e, y: z.y0 + (p.y - z.y0) * e - 4 * z.yay * t * (1 - t) };
            don = 9 - 16 * t;
            ad = 'tavsan_zipla';
        } else if (s.bitti && s.kazandi) {
            ad = 'tavsan_sevin';
            don = s.azalt ? 0 : Math.sin(s.zaman / 260) * 6;
        } else if (s.bitti) {
            s.oyuncu.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')');
            otur(s.azalt ? 0 : Math.sin(s.zaman / 460) * 0.012);
            return;
        } else don = salinim();
        s.oyuncu.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')');
        s.poz.degis(ad);
        s.poz.yaz({ don });
    }

    function ciz() {
        const kam = s.kamera;
        s.dunya.setAttribute('transform', 'translate(' + (-kam).toFixed(2) + ' 0)');
        const mod = (a, n) => ((a % n) + n) % n;
        s.seritKat.setAttribute('transform', 'translate(' + (-mod(kam, SERIT_GEN)).toFixed(2) + ' 0)');
        s.fon.style.transform = 'translate3d(' + (-mod(kam * FON_KAY, FON_GEN) * s.kat).toFixed(1) + 'px, 0, 0)';

        const sol = kam - 80, sag = kam + s.G + 80;
        for (const b of s.ponponlar) {
            const gorunur = b.x >= sol && b.x <= sag && !(b.birak >= BIRAK_MS);
            if (gorunur !== b.gorunur) { b.gorunur = gorunur; b.g.style.display = gorunur ? '' : 'none'; }
            if (!gorunur) continue;
            const p = ponponKonum(b);
            b.g.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')');
            if (b.birak >= 0) b.g.style.opacity = String(Math.max(0, 1 - b.birak / BIRAK_MS));
            // Salınım ipin görünen tepesinden (ponponun üstünde y kadar yukarıda)
            let don = 0;
            if (b.yanlis > 0 && !s.azalt) { const k = b.yanlis / YANLIS_MS; don = Math.sin((1 - k) * Math.PI * 2) * 5 * k; }
            else if (b.i === s.i && b.birak < 0 && !s.zip) don = salinim() * 0.35;
            if (don) b.ic.setAttribute('transform', 'rotate(' + don.toFixed(2) + ' 0 ' + (-p.y).toFixed(1) + ')'); else b.ic.removeAttribute('transform');
            const kat = b.hedef ? HEDEF_KAT : 1;
            if (kat !== b.kat) { b.kat = kat; b.top.setAttribute('transform', 'scale(' + kat + ')'); }
            if (b.yama) {
                const giris = b.ipucu ? (b.yanlis > 0 && !s.azalt ? easeOut(Math.min(1, (YANLIS_MS - b.yanlis) / 140)) : 1) : 0;
                const h = 1 + (HARF_BUYU - 1) * giris;
                if (h !== b.harfKat) { b.harfKat = h; b.yama.setAttribute('transform', 'scale(' + h.toFixed(3) + ')'); }
            }
            b.g.classList.toggle('is-yanlis', b.yanlis > 0);
        }

        oyuncuCiz();

        for (const x of s.poflar) {
            const k = x.t / POF_MS, e = s.azalt ? 0.7 : easeOut(k);
            x.g.style.opacity = String(Math.max(0, 1 - k * k));
            for (const t of x.tuy) t.el.yaz({ x: t.dx * e, y: t.dy * e + (s.azalt ? 0 : 16 * k * k), olcek: t.k, don: s.azalt ? 0 : t.dx * k });
        }
    }

    function durdur() {
        if (!s) return;
        const eski = s;
        s = null;
        eski.kabuk.durdur();
    }

    window.OnParmakOyunlari = window.OnParmakOyunlari || {};
    window.OnParmakOyunlari.balon = { baslat, durdur };
})();
