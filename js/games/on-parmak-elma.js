/* ============================================
   On Parmak — mini oyun: Peynir Nöbeti (iç ad elma; kelime oyunu, çok hedef) → window.OnParmakOyunlari.elma
   --------------------------------------------
   Mutfak sahnesinde Fil, masadaki 5 dilim peynirin nöbetindedir; iki yandan, üstünde kelime etiketi taşıyan kurmalı oyuncak
   fareler masaya yürür. İLK HARF fareyi seçer (OnParmakOyunOrtak.hedefSec, tehlike = masaya yakınlık m): o harfle başlayan,
   masaya en yakın fare kilitlenir; kilit kelime bitene dek sürer. Kelime bitince farenin anahtarı geri sarar, fare sevinerek
   evine döner. Masaya varan fare bir dilim peyniri başına koyup götürür. Bitiş: kelimeler biter (canlı) ya da 5 dilim biter.
   Kimse incinmez, kimse kızmaz.
   İç ad, sınıf kökü (op-elma), data-* ve kayıtlar eski oyunla aynıdır (koddaki "elma" = bir dilim peynir): testler ve
   yıldızlar bozulmaz.

   Yazım (denetçi kararı, çok hedefli oyun): BOŞLUK YAZILMAZ — her kelime kendi faresinde; metin boşlukla ayrılmış kelime
   listesidir, fareler metin sırasıyla doğar. Kilitliyken yanlış harf = hata (kilit sürer; başka farenin ilk harfi de
   yanlıştır). Kilitsizken hiçbir GÖRÜNÜR farenin ilk harfine uymayan harf = hata. Yanlışta kırmızı ve sert sallanma yok:
   sıradaki harf büyür, etiket sapından hafifçe salınır.
   Yalnız sahnede GÖRÜNEN fare seçilebilir: doğan fare kenardan sahneye girer (GIRIS_MS, data-gorunur="0"), girişi bitmeden
   kilitlenmez ve klavye vurgusu onu göstermez.

   Sözleşme (modül başlığı js/games/on-parmak.js; dört oyunda aynı):
     baslat(alan, { metin, el, tohum, hizKat? }, { tus(dogruMu), bitti({ canliBitti }), hedef?(ch|null), duyuru?(metin) }) → tutamaç
       tutamaç = { bas(ch), devamTusu() → bool, duraklat(acik) } (OnParmakOyunOrtak.oyunKabugu verir).
       - keydown dinleyicisi KURULMAZ. tus() her sayılan basışta tam bir kez, bas() içinde EŞZAMANLI; son kelimenin
         bittiği basışta bitti() de eşzamanlı. Peynir bitince bitiş döngüden gelir.
       - hedef(ch): OnParmakOyunOrtak.beklenenHarf(secilebilir(fareler), kilit) — kilit varsa sıradaki harf, yoksa masaya
         en yakın görünen farenin ilk harfi; bitişte null. Değişince bildirilir (basışta ve döngüde).
       - duyuru(metin): peynir kaybı (oyun sürüyorsa) ve "Oyun durdu" — modülün kalıcı aria-live bölgesine.
       - hizKat: çocuğun yazma hızından gelen çarpan (0,45–1,2). Yavaşta hızlanma payı da küçülür (kare ile).
     durdur(): kabuk durdurur (döngü + ResizeObserver, DOM boşalır); tekrar çağrılabilir.
   Doğuş planı baslat'ta BİR KEZ ve kare zamanlamasından bağımsız kurulur (rng(tohum)): kelimeler ikişerli öbeklenir,
   öbekte biri solda biri sağda (sırası çift başına tam bir rnd()), her kelimeye tam bir rnd() (fare rengi); her yanda
   şerit (uzak/yakın) sırayla değişir. Aynı tohum = gerçek oturumda da aynı taraf/şerit/renk dizisi (data-taraf,
   data-serit). Zamanlama: başta iki fare (biri yolun %20'sinde, öbürü girişte); sonra her DOGUS_M yolda bir (en çok 4
   eşzamanlı); 2'nin altına düşünce sıradaki hemen doğar. Sıradakinin şeridinde kenara yakın (m < SERIT_BOS) fare
   varsa doğuş bekler (etiketler üst üste binmesin) — konum yine plandan.
   Zaman yalnız döngünün dt'si (setTimeout yok). prefers-reduced-motion: sekme, anahtar dönüşü, kaçışta zıplama/koşu, peynir
   uçuşu ve kazanma zıplaması yok — dönen fare yerinde solar, peynir doğrudan başında belirir; temel hız düşük (× 0,6).
   Etiketler farelerin ÜSTÜNDE ayrı bir bantta: yakın şeridin etiketi uzak şeridin fare kulaklarının üstünde, uzak şeridin
   etiketi onun da üstünde → etiket fareye ya da öbür şeridin etiketine binmez. Etiket masaya ve Fil'e de binmez: ortadaki
   sütunun kenarında durur, sapı farenin başına uzanır. Giriş sırasında etiket saydamlığı döngüden (is-giris).
   Alçak sahne (yatık telefon, < ALCAK_PX): ALCAK düzeni — dünyanın alt 170 birimi görünür (op-mini--alcak), kelimeler HUD
   haplarının arasında kalır, en az 14 css pikseli.
   Resimler: O.resim (tools/blender/oyunlar/on-parmak-fener.py). Resim inmezse altındaki düz biçimlerle yine oynanır.
   Sayaç (sağ üst): ele alınan kelime = biten + peynir alan / toplam — bitişte hep toplam/toplam.
   Ölçü değişince (ResizeObserver) masa ve tabaklar yeniden kurulur; kutlama efekti tabakları sıra numarasıyla izler.
   ============================================ */
(function () {
    'use strict';

    const O = window.OnParmakOyunOrtak;           // ortak çekirdek + sahne yardımcıları + oyun kabuğu (önce yüklenir)
    const { svgEl, htmlEl, easeOut } = O;
    const H = 320;                  // sahne yüksekliği (SVG birimi = çizim pikseli); genişlik kabın en/boy oranından
    const FON_W = 1600;             // fon resminin genişliği (ortalanır, yanlardan kırpılır)
    const YER_Y = 214;              // zeminin üst kenarı (fondaki süpürgelik)
    // 0 = uzak (küçük), 1 = yakın; et = etiket merkezi (yakın etiketin altı uzak farenin kulaklarının üstünde, uzak etiket onun üstünde)
    // masaY = masanın üst yüzeyi, filY = Fil'in ayakları (masanın arkasında: alt yarısını masa örter)
    const GENIS = { H, seritler: [{ y: 258, k: 1, et: 118 }, { y: 308, k: 1.18, et: 166 }], masaY: 206, filY: 224, masaK: 0 };
    // Alçak sahne (yatık telefon, 62–130 px): dünyanın alt 170 birimi görünür, her şey sıkışık durur; kelime yine okunur boydadır
    const ALCAK = { H: 170, seritler: [{ y: 286, k: 0.74, et: 175 }, { y: 312, k: 0.82, et: 222 }], masaY: 250, filY: 264, masaK: 0.62 };
    const ALCAK_PX = 132;
    let D = GENIS;                  // etkin düzen (oyun açılırken sahne yüksekliğine göre seçilir)
    const ELMA_SAYI = 5;
    const ESZ_MIN = 2, ESZ_MAX = 4;
    const GOVDE_YARI = 32;          // farenin yarı genişliği (anahtar–pati), ölçek 1
    const GOVDE_BOY = 66;           // farenin boyu (tekerlek–kulak), ölçek 1
    const MASA_YARI = 88;           // masanın yarı genişliği, ölçek 1
    const ETIKET_BOY = 28, YAZI_PX = 14.5;   // etiket yazı boyu (SVG birimi) ve ekranda en küçük css pikseli
    // Hız: m/sn (m = 0 sahne kenarında tam görünür, 1 = masaya vardı). Taban 0,05 → yürüyüş ~20 sn
    // (azaltılmış harekette × 0,6 → ~33 sn). Hedef hızda (8 kelime/dk ≈ 6–7 sn/kelime) iki fare rahat yetişir.
    const HIZ = { taban: 0.05, min: 0.03, max: 0.085, artis: 0.0015, azalis: 0.006 };
    const DOGUS_M = 0.3;            // zamanlı doğuş aralığı = 0,3 m yol (taban hızda ~6 sn)
    const SERIT_BOS = 0.3;          // şeritteki son fare bu kadar ilerlemeden aynı şeride yenisi doğmaz
    const BASLANGIC = [0.2, 0];     // ilk iki farenin yolu (ilki görünür başlar, ikincisi kenardan girer)
    const GIRIS_MS = 900;           // kenardan sahneye giriş (bu sürede seçilemez)
    const KACIS_HIZ = 480;          // eve dönüş, birim/sn
    const ZIPLA_MS = 260;           // dönüşün başındaki sevinç zıplaması (anahtar geri sarar)
    const SOL_MS = 420;             // azaltılmış harekette dönen farenin solması
    const ELMA_UC_MS = 420;         // peynirin tabaktan farenin başına uçuşu
    const YANLIS_MS = 340;
    const POP_MS = 360;             // kelime bitince etiketin "tamam" sönüşü (onay işaretiyle)
    const KUTLA_MS = 360, KUTLA_ARA = 80;   // kazanınca kalan peynirlerin sırayla zıplaması
    const POZ_MS = { sevin: 800, sasir: 1100 };

    // Tabakların masa yüzeyindeki yeri (masa resmiyle aynı: on-parmak-fener.py MASA_TABAK); arkadakiler önce çizilir
    const YUVALAR = [[-57, 4], [-29, -3], [0, 4], [29, -3], [57, 4]];
    const YUVA_SIRA = [1, 3, 0, 2, 4];
    const PEYNIR_K = 0.86;
    const PEYNIR_YOL = 'M2.5 14.5 16 5.2c3.1.5 5.3 3.4 5.5 7.3v7H2.5zM2.5 14.5h19M8 17.4h.01M13.5 18h.01M17.5 16.8h.01';

    let s = null;   // etkin oyun durumu (tek örnek)

    // ── Plan: taraf + şerit + renk, kelime başına sabit sayıda rnd() ──
    function planKur(kelimeler, rnd) {
        const plan = [];
        const seritSayac = { '-1': 0, 1: 0 };
        for (let i = 0; i < kelimeler.length; i += 2) {
            const once = rnd() < 0.5 ? -1 : 1;              // çiftin ilki hangi yandan
            for (let j = 0; j < 2 && i + j < kelimeler.length; j++) {
                const taraf = j === 0 ? once : -once;
                const serit = 1 - (seritSayac[taraf]++ % 2);   // her yanda yakın, uzak, yakın …
                plan.push({ kelime: kelimeler[i + j], sira: i + j, taraf, serit, renk: 0 });
            }
        }
        for (const p of plan) p.renk = rnd() < 0.5 ? 0 : 1;
        return plan;
    }

    // ── Geometri ──
    const olcek = (b) => D.seritler[b.serit].k;
    const masaK = () => D.masaK || (s.W < 640 ? 0.78 : 1);
    // s.yan: sahnenin iki yanında tiyatro perdesinin (HUD'un kenar boşluğunun) kapladığı pay; fareler perdenin arkasından girer
    const orta = () => MASA_YARI * masaK() + 4;                                  // masa + Fil sütununun yarısı: etiket buraya girmez
    function xKenar(b) { const d = s.yan + GOVDE_YARI * olcek(b) + 4; return b.taraf < 0 ? d : s.W - d; }
    function xAgac(b) { return s.W / 2 + b.taraf * (MASA_YARI * masaK() + GOVDE_YARI * olcek(b) - 8); }
    function xDis(b) { const d = GOVDE_YARI * olcek(b) + 14; return b.taraf < 0 ? -d : s.W + d; }
    function fareX(b) {
        if (b.giris < 1) return xDis(b) + (xKenar(b) - xDis(b)) * easeOut(b.giris);
        return xKenar(b) + (xAgac(b) - xKenar(b)) * Math.min(1, b.m);
    }
    const gorunur = (b) => b.giris >= 1;
    const etiketBoy = () => Math.max(s.W < 440 ? 23 : ETIKET_BOY, Math.min(40, YAZI_PX / s.pxBirim));   // dar telefonda küçük: Fil'in yüzü açık kalır
    function etiketGenislik(kelime) { return [...kelime].length * etiketBoy() * 0.6 + 26; }
    function etiketY(b) { return D.seritler[b.serit].et; }
    // Etiket farenin üstünde gider; sahne kenarından ve ortadaki masadan taşmaz
    function etiketX(b, x) {
        const y = s.yan + b.etiketYari + 4, ic = s.W / 2 - orta() - b.etiketYari;
        const uzak = Math.max(y, Math.min(ic, b.taraf < 0 ? x : s.W - x));
        return b.taraf < 0 ? uzak : s.W - uzak;
    }
    function yuvaXY(i) { const k = masaK(); return [s.W / 2 + YUVALAR[i][0] * k, D.masaY + YUVALAR[i][1] * k]; }
    const basY = (b) => D.seritler[b.serit].y - 55 * olcek(b);                    // peynir farenin başında, kulakların arasında

    // ── Çizim ──
    function masaCiz(kat) {
        const g = svgEl('g', { class: 'op-elma__masa', transform: 'translate(' + (s.W / 2) + ' ' + D.masaY + ') scale(' + masaK() + ')' }, kat);
        svgEl('ellipse', { class: 'op-elma__golge', cx: 4, cy: 84, rx: 62, ry: 9 }, g);
        svgEl('path', { class: 'op-elma__masa-ayak', d: 'M-9 18 h18 v52 l24 12 h-66 l24 -12 Z' }, g);
        svgEl('path', { class: 'op-elma__masa-ortu', d: 'M-84 0 a84 13 0 0 1 168 0 l3 22 a87 14 0 0 1 -174 0 Z' }, g);
        for (const [x, y] of YUVALAR) svgEl('ellipse', { class: 'op-elma__tabak', cx: x, cy: y - 1, rx: 19, ry: 4 }, g);
        O.resim('masa', g, {});
        return g;
    }
    function peynirCiz(parent) {
        const g = svgEl('g', { class: 'op-elma__elma' }, parent);
        svgEl('path', { class: 'op-elma__elma-govde', d: 'M-20 0 V-18 L14 -26 L20 -22 V-1 Z' }, g);
        O.resim('peynir', g, {});
        return g;
    }
    // Kurmalı fare sağa bakar (tekerlekler 0,0); sola bakan için scale(-1 1)
    function fareCiz(parent, renk) {
        const g = svgEl('g', {}, parent);
        const anahtar = O.resim('fare_anahtar', g, {});
        const sade = svgEl('g', { class: 'op-elma__duz op-elma__duz--' + renk }, g);     // resim inmezse görünen düz fare
        svgEl('ellipse', { cx: -2, cy: -20, rx: 15, ry: 15 }, sade);
        svgEl('circle', { cx: 0, cy: -40, r: 14 }, sade);
        svgEl('circle', { cx: -12, cy: -52, r: 9 }, sade);
        svgEl('circle', { cx: 12, cy: -54, r: 8 }, sade);
        svgEl('circle', { class: 'op-elma__goz', cx: 6, cy: -41, r: 2.6 }, sade);
        const kareler = [O.resim('fare_' + renk + '_0', g, {}), O.resim('fare_' + renk + '_1', g, {}), O.resim('fare_' + renk + '_sevin', g, {})];
        const f = { g, anahtar, kareler, kare: -1 };
        kareYaz(f, 0);
        anahtarYaz(f, 0);
        return f;
    }
    function kareYaz(f, k) {
        if (f.kare === k) return;
        f.kare = k;
        f.kareler.forEach((r, i) => { r.style.display = i === k ? '' : 'none'; });
    }
    // Anahtar sırttan yukarı–geri çıkar; mil çevresinde dönüş yandan bakınca enine daralıp açılmadır
    function anahtarYaz(f, aci) {
        const c = Math.cos(aci);
        f.anahtar.yaz({ x: -11, y: -25, don: -58, ex: Math.abs(c) < 0.12 ? 0.12 : c });
    }

    function fareOlustur(p, m0, giris0) {
        const b = { kelime: p.kelime, sira: p.sira, taraf: p.taraf, serit: p.serit, renk: p.renk, m: m0, giris: giris0,
            ilerleme: 0, tehlike: m0, yanlis: 0, faz: p.sira * 1.7, gorunur: giris0 >= 1, g: null, govde: null, sekme: null, etiket: null,
            etiketIc: null, sap: null, harfler: [], etiketYari: etiketGenislik(p.kelime) / 2 };
        const g = svgEl('g', { class: 'op-elma__s' }, s.seritKat[p.serit]);
        g.dataset.kelime = b.kelime;
        g.dataset.sira = String(b.sira);
        g.dataset.taraf = b.taraf < 0 ? 'sol' : 'sag';
        g.dataset.serit = String(b.serit);
        b.g = g;
        b.sekme = svgEl('g', {}, g);                    // sekme (y) burada
        svgEl('ellipse', { class: 'op-elma__golge', cx: 0, cy: 0, rx: 27 * olcek(b), ry: 5 * olcek(b) }, g);
        g.appendChild(b.sekme);                         // gölge yerde kalır, fare üstünde
        b.govde = svgEl('g', {}, b.sekme);               // yön + ölçek burada
        b.fare = fareCiz(b.govde, b.renk);
        // Etiket: krem kart + mürekkep kontur; ucundan inen sap farenin başına uzanır. Kilitte ikinci kesikli çerçeve.
        b.etiket = svgEl('g', { class: 'op-elma__etiket' }, s.etiketKat);
        b.etiket.dataset.sira = String(b.sira);
        const boy = etiketBoy(), gen = b.etiketYari * 2, yuk = Math.min(46, boy + 14);      // iki şeridin etiket bantları 48 birim arayla
        b.sap = svgEl('path', { class: 'op-elma__etiket-sap' }, b.etiket);
        b.etiketIc = svgEl('g', { class: 'op-elma__etiket-ic' }, b.etiket);
        svgEl('rect', { class: 'op-elma__etiket-halka', x: -gen / 2 - 4, y: -yuk / 2 - 4, width: gen + 8, height: yuk + 8, rx: 16 }, b.etiketIc);
        svgEl('rect', { class: 'op-elma__etiket-zemin', x: -gen / 2, y: -yuk / 2, width: gen, height: yuk, rx: 12 }, b.etiketIc);
        const t = svgEl('text', { class: 'op-elma__kelime', x: 0, y: (boy * 0.34).toFixed(1), 'font-size': boy.toFixed(1) }, b.etiketIc);
        b.harfler = [...b.kelime].map((ch) => { const ts = svgEl('tspan', {}, t); ts.textContent = ch; return ts; });
        b.etiketYuk = yuk;
        return b;
    }

    function baslat(alan, ayar, cbs) {
        durdur();
        const kelimeler = String(ayar.metin || '').split(' ').filter(Boolean);
        const rnd = O.rng((ayar.tohum >>> 0) || 1);
        const azalt = O.azaltilmisHareket();
        const plan = planKur(kelimeler, rnd);

        const kok = htmlEl('div', 'op-mini op-elma');
        kok.dataset.tohum = String(ayar.tohum);
        const fon = O.resimYolu('s_peynir');
        if (fon) kok.style.backgroundImage = 'url("' + fon + '")';
        const svg = svgEl('svg', { class: 'op-mini__svg op-elma__svg', viewBox: '0 0 800 ' + H, role: 'img', focusable: 'false',
            'aria-label': 'Peynir Nöbeti: farenin kelimesinin ilk harfine bas, kelimeyi yaz, fare evine dönsün' });
        svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
        kok.appendChild(svg);

        // Katmanlar: (resimsiz) zemin, peynir kırıntıları, Fil, masa (W'ye bağlı → yeniden çizilir), peynirler, uzak şerit, yakın şerit, etiketler, efektler
        const dunya = svgEl('g', {}, svg);
        const zemin = svgEl('g', { class: 'op-elma__zemin' }, dunya);
        if (!fon) svgEl('rect', { class: 'op-elma__cimen', x: -10, y: YER_Y, width: FON_W + 20, height: H - YER_Y + 10 }, zemin);
        const kirinti = svgEl('g', { class: 'op-elma__kirintilar' }, zemin);
        for (let i = 0; i < 22; i++) {
            const x = rnd() * FON_W, y = YER_Y + 26 + rnd() * (H - YER_Y - 32), r = 1.6 + rnd() * 1.8;
            svgEl('ellipse', { class: 'op-elma__kirinti', cx: x.toFixed(1), cy: y.toFixed(1), rx: (r * 1.3).toFixed(1), ry: r.toFixed(1) }, kirinti);
        }
        const fil = O.resim('fil_dur', dunya, { sinif: 'op-elma__fil' });
        const masaKat = svgEl('g', {}, dunya);
        const elmaKat = svgEl('g', { class: 'op-elma__elmalar' }, dunya);
        const seritKat = [svgEl('g', { class: 'op-elma__serit' }, dunya), svgEl('g', { class: 'op-elma__serit' }, dunya)];
        const etiketKat = svgEl('g', { class: 'op-elma__etiketler' }, dunya);
        const efekt = svgEl('g', { class: 'op-elma__efektler' }, dunya);

        // HUD: peynirler solda (can), ele alınan kelime sağda
        const hud = htmlEl('div', 'op-mini__hud op-elma__hud');
        const elmaHud = O.canlarHud(ELMA_SAYI, { ad: 'Peynir', yol: PEYNIR_YOL, sinif: 'op-elma__hud-elma' });
        const sayac = htmlEl('div', 'op-mini__sayac op-elma__ilerleme');
        sayac.setAttribute('role', 'img');
        const ik = svgEl('svg', { viewBox: '0 0 24 24', class: 'op-elma__ilerleme-ik', 'aria-hidden': 'true', focusable: 'false' }, sayac);
        svgEl('rect', { x: 2.5, y: 4.5, width: 19, height: 10, rx: 3 }, ik);
        svgEl('path', { d: 'M12 14.5 V21' }, ik);
        const sayi = htmlEl('span', 'op-elma__ilerleme-sayi');
        sayac.appendChild(sayi);
        hud.append(elmaHud.el, sayac);
        kok.appendChild(hud);
        const devam = O.devamKatmani();
        kok.appendChild(devam);
        alan.appendChild(kok);
        D = kok.clientHeight > 0 && kok.clientHeight < ALCAK_PX ? ALCAK : GENIS;
        kok.classList.toggle('op-mini--alcak', D === ALCAK);
        if (D === ALCAK) dunya.setAttribute('transform', 'translate(0 ' + (D.H - H) + ')');

        const hk = ayar.hizKat > 0 ? ayar.hizKat : 1;
        const hiz = O.uyarlanirHiz({ ...HIZ, artis: HIZ.artis * Math.min(1, hk * hk), hizKat: hk });
        s = { kok, svg, zemin, fil, poz: 'dur', pozMs: 0, masaKat, elmaKat, seritKat, etiketKat, efekt, cbs, azalt, plan, kelimeler, sonraki: 0, aktif: [],
            kilit: null, elma: ELMA_SAYI, yuvalar: [], biten: 0, alinan: 0, bitti: false, kazandi: false, zaman: 0, W: 800, yan: 0, pxBirim: 1,
            dogus: 0, efektler: [], hedefBildir: O.hedefBildirici(kok, cbs.hedef), elmaHud, sayac, sayi, hiz, kabuk: null };
        const benim = s;
        s.kabuk = O.oyunKabugu({ kok, svg, H: D.H, devam, adim, duyur: cbs.duyuru, olcu: (W) => {
            benim.W = W;
            const yuk = benim.kok.clientHeight;
            benim.pxBirim = yuk > 0 ? yuk / D.H : 0.8;
            const kutu = benim.kok.getBoundingClientRect(), hap = benim.elmaHud.el.getBoundingClientRect(), say = benim.sayac.getBoundingClientRect();
            // Alçak sahnede HUD hapları kelimelerle aynı yükseklikte: oyun alanı iki hapın arasında kalır
            const pay = D === ALCAK ? Math.max(hap.right - kutu.left, kutu.right - say.left) + 4 : hap.left - kutu.left - 8;
            benim.yan = hap.width > 0 ? Math.max(0, pay / benim.pxBirim - Math.max(0, (kutu.width / benim.pxBirim - W) / 2)) : 0;
            sahneKur();
        } });
        for (let i = 0; i < BASLANGIC.length && s.sonraki < plan.length; i++) dogur(BASLANGIC[i], i === 0 ? 1 : 0);
        hudYaz();
        hedefYaz();
        ciz();
        return s.kabuk.baslat(bas);
    }

    // Masa ve tabaklar genişliğe bağlı: ölçü değişince yeniden kurulur (alınan dilimlerin tabağı boş kalır)
    function sahneKur() {
        s.zemin.setAttribute('transform', 'translate(' + (s.W - FON_W) / 2 + ' 0)');
        s.masaKat.textContent = '';
        masaCiz(s.masaKat);
        s.elmaKat.textContent = '';
        const eski = s.yuvalar;
        s.yuvalar = [];
        for (const i of YUVA_SIRA) {
            const alindi = eski[i] ? eski[i].alindi : false;
            const [x, y] = yuvaXY(i);
            const g = svgEl('g', { class: 'op-elma__yuva', transform: 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (PEYNIR_K * masaK()).toFixed(3) + ')' }, s.elmaKat);
            g.dataset.yuva = String(i);
            const elma = peynirCiz(g);
            g.classList.toggle('is-alindi', alindi);
            s.yuvalar[i] = { g, elma, alindi };
        }
        if (s.aktif.length) ciz();
    }

    // ── Doğuş: metin sırasıyla; taraf/şerit plandan ──
    // Aynı yan + şeritteki fare hem yolun SERIT_BOS'unu almış hem de yeni gelenin etiketine yer açmış olmalı. Öndeki etiket
    // masanın kenarında durur, arkadaki yaklaşır: bu pay (tasma) da istenir.
    function seritBos(p) {
        const yeniYari = etiketGenislik(p.kelime) / 2;
        return !s.aktif.some((b) => {
            if (b.taraf !== p.taraf || b.serit !== p.serit) return false;
            const tasma = Math.max(0, b.etiketYari - GOVDE_YARI * olcek(b) + 12);
            return b.giris < 1 || b.m < SERIT_BOS || Math.abs(fareX(b) - xKenar(b)) < b.etiketYari + yeniYari + 8 + tasma;
        });
    }
    function dogur(m0, giris0) {
        const b = fareOlustur(s.plan[s.sonraki], m0, giris0);
        s.sonraki += 1;
        s.aktif.push(b);
        harfDurum(b);
        fareYerlestir(b);
        return b;
    }
    function siradakiDogabilir() { return s.sonraki < s.plan.length && seritBos(s.plan[s.sonraki]); }
    function eksikseDogur() {
        while (!s.bitti && s.aktif.length < ESZ_MIN && siradakiDogabilir()) dogur(0, 0);
    }

    // ── Durum yazımı ──
    function harfDurum(b) {
        b.harfler.forEach((ts, i) => {
            ts.setAttribute('class', i < b.ilerleme ? 'is-yazildi' : (b === s.kilit && i === b.ilerleme ? 'is-sira' + (b.yanlis > 0 ? ' is-yanlis' : '') : ''));
        });
        b.g.classList.toggle('is-kilitli', b === s.kilit);
        b.etiket.classList.toggle('is-kilitli', b === s.kilit);
    }
    function hudYaz() {
        s.kok.dataset.elma = String(s.elma);
        s.kok.dataset.biten = String(s.biten);
        s.kok.dataset.kilit = s.kilit ? String(s.kilit.sira) : '';
        s.kok.classList.toggle('is-kilitli', !!s.kilit);
        s.elmaHud.guncelle(s.elma);
        const n = s.kelimeler.length, islenen = s.biten + s.alinan;
        s.sayi.textContent = islenen + '/' + n;
        s.sayac.setAttribute('aria-label', 'Kelime: ' + islenen + ' / ' + n + ', evine dönen fare: ' + s.biten);
    }
    // Ortak seçim kuralı: b.gorunur (girişi bitti) — döngü ve doğuş günceller
    const secilebilir = () => O.secilebilir(s.aktif);
    function hedefYaz() { s.hedefBildir(s.bitti ? null : O.beklenenHarf(secilebilir(), s.kilit)); }
    // Fil: fare evine dönünce sevinir, peynir gidince şaşırır (kısa); kazanınca sevinçte kalır
    function pozVer(ad, kal) {
        if (s.poz === 'kutla') return;
        s.poz = kal ? 'kutla' : ad;
        s.pozMs = kal ? 0 : (POZ_MS[ad] || 0);
        s.fil.degis('fil_' + ad);
    }

    // ── Girdi ──
    function bas(ch) {
        if (s.bitti) return;
        if (s.kilit) {
            const b = s.kilit;
            if (ch !== [...b.kelime][b.ilerleme]) {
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
        const h = O.hedefSec(secilebilir(), ch, null);
        if (!h) { s.cbs.tus(false); return; }
        s.cbs.tus(true);
        if (!s) return;
        s.kilit = h;
        ilerle(h);
    }
    function ilerle(b) {
        b.ilerleme += 1;
        b.yanlis = 0;
        if (b.ilerleme >= [...b.kelime].length) { evineDon(b); return; }
        harfDurum(b);
        hudYaz();
        hedefYaz();
    }

    // Sahneden çıkış: fare döner ve kendi kenarına gider (azaltılmış harekette yerinde solar); etiket söner
    function cikar(b, tasinan) {
        s.aktif.splice(s.aktif.indexOf(b), 1);
        if (s.kilit === b) s.kilit = null;
        const x = fareX(b);
        b.g.classList.remove('is-kilitli');
        b.g.classList.add('is-kaciyor');
        b.g.removeAttribute('data-sira');
        b.g.removeAttribute('data-kelime');
        b.etiket.remove();
        kareYaz(b.fare, 2);
        s.efektler.push({ tur: 'kac', b, x, yon: b.taraf, tasinan: tasinan || null, t: 0, sure: s.azalt ? SOL_MS : 4000 });
    }

    // Kelime bitti: anahtar geri sarar, fare sevinerek döner (sayılır), eksikse yenisi doğar
    function evineDon(b) {
        const x = fareX(b);
        harfDurum(b);                                    // son harf de "yazıldı"
        // Etiketin "tamam" sönüşü (yerinde büyüyüp solar)
        const pop = svgEl('g', { class: 'op-elma__etiket op-elma__etiket--pop is-kilitli', transform: b.etiket.getAttribute('transform') || '' }, s.efekt);
        pop.appendChild(b.etiketIc.cloneNode(true));
        O.tikCiz(pop, { transform: 'translate(' + (-b.taraf * b.etiketYari).toFixed(1) + ' ' + (-b.etiketYuk / 2).toFixed(1) + ')' });   // renk dışı onay (iç köşede: perde örtmez)
        s.efektler.push({ tur: 'pop', g: pop, x: etiketX(b, x), y: etiketY(b), t: 0, sure: POP_MS });
        cikar(b, null);
        s.biten += 1;
        s.hiz.basari();
        pozVer('sevin');
        if (window.AudioManager) window.AudioManager.play('pop');
        hudYaz();
        if (bittiMi()) { bitir(true); return; }
        eksikseDogur();
        hedefYaz();
    }

    // Masaya vardı: tarafındaki ilk dolu tabaktan bir dilim alır (uçuş), sonra başında taşıyarak gider
    function elmaAl(b) {
        const sirali = s.yuvalar.map((y, i) => ({ y, i, x: YUVALAR[i][0] })).filter((o) => !o.y.alindi)
            .sort((a, c) => (b.taraf < 0 ? a.x - c.x : c.x - a.x));
        const secilen = sirali[0];
        s.elma -= 1;
        s.alinan += 1;
        s.hiz.canKaybi();
        let tasinan = null, bas0 = null;
        if (secilen) {
            secilen.y.alindi = true;
            secilen.y.g.classList.add('is-alindi');
            tasinan = svgEl('g', { class: 'op-elma__tasinan' }, s.efekt);
            peynirCiz(tasinan);
            bas0 = yuvaXY(secilen.i);
        }
        pozVer('sasir');
        if (window.AudioManager) window.AudioManager.play('whoosh');
        if (tasinan && !s.azalt) {
            // Önce peynir uçar (fare masada bekler, artık seçilemez), sonra dönüş
            s.aktif.splice(s.aktif.indexOf(b), 1);
            if (s.kilit === b) s.kilit = null;
            b.etiket.remove();
            b.g.classList.remove('is-kilitli');
            b.g.classList.add('is-aliyor');
            b.g.removeAttribute('data-sira');
            b.g.removeAttribute('data-kelime');
            kareYaz(b.fare, 2);
            s.efektler.push({ tur: 'uc', b, x: fareX(b), tasinan, x0: bas0[0], y0: bas0[1], t: 0, sure: ELMA_UC_MS });
        } else {
            cikar(b, tasinan);
        }
        hudYaz();
        if (s.elma <= 0) { bitir(false); return; }
        if (typeof s.cbs.duyuru === 'function') s.cbs.duyuru('Bir fare bir dilim peynir aldı. ' + s.elma + ' dilim kaldı.');
        if (!s) return;
        if (bittiMi()) { bitir(true); return; }
        eksikseDogur();
    }

    function bittiMi() { return s.sonraki >= s.plan.length && s.aktif.length === 0; }

    function bitir(canli) {
        s.bitti = true;
        s.kazandi = canli;
        if (s.kilit) { const k = s.kilit; s.kilit = null; harfDurum(k); }
        s.kabuk.bitir(canli ? 'canli' : 'elmalar');
        hudYaz();
        hedefYaz();
        if (canli) {
            pozVer('sevin', true);
            if (!s.azalt) {
                // Kazanınca tabaktaki peynirler sırayla zıplar (tek kutlama anı). Tabak SIRA NUMARASIYLA izlenir: ölçü değişip
                // sahne yeniden kurulursa efekt yeni peynirlerle sürer
                const kalan = s.yuvalar.map((y, i) => (y.alindi ? -1 : i)).filter((i) => i >= 0);
                s.efektler.push({ tur: 'kutla', kalan, t: 0, sure: KUTLA_MS + KUTLA_ARA * kalan.length });
            }
        }
        s.cbs.bitti({ canliBitti: canli });
    }

    // ── Döngü ──
    function adim(dt) {
        s.zaman += dt;
        if (!s.bitti) {
            const v = s.hiz.deger() * dt / 1000;
            const varan = [];
            for (const b of s.aktif) {
                if (b.giris < 1) { b.giris = Math.min(1, b.giris + dt / GIRIS_MS); b.gorunur = gorunur(b); continue; }
                b.m += v;
                b.tehlike = b.m;
                if (b.m >= 1) varan.push(b);
            }
            for (const b of varan) {
                b.m = 1;
                elmaAl(b);
                if (!s || s.bitti) break;
            }
            if (!s) return;              // modül bitti() içinde durdurduysa
            if (!s.bitti) {
                s.dogus += v;
                if (s.dogus >= DOGUS_M && s.sonraki < s.plan.length) {
                    if (s.aktif.length >= ESZ_MAX || !siradakiDogabilir()) s.dogus = DOGUS_M;   // yer açılınca hemen
                    else { dogur(0, 0); s.dogus = 0; }
                }
                eksikseDogur();
                hedefYaz();
            }
        }
        for (const b of s.aktif) {
            if (b.yanlis > 0) { b.yanlis = Math.max(0, b.yanlis - dt); if (b.yanlis === 0) harfDurum(b); }
        }
        if (s.pozMs > 0) { s.pozMs -= dt; if (s.pozMs <= 0) pozVer('dur'); }
        const yeni = [];
        s.efektler = s.efektler.filter((e) => efektAdim(e, dt, yeni)).concat(yeni);
        ciz();
    }

    // Efekt bir kare ilerler; false → bitti ve DOM'dan söküldü (ardıl efekt `yeni`ye eklenir)
    function efektAdim(e, dt, yeni) {
        e.t += dt;
        if (e.tur === 'kac') {
            if (!s.azalt) e.x += e.yon * KACIS_HIZ * dt / 1000 * Math.min(1, e.t / ZIPLA_MS);
            const disarida = e.yon < 0 ? e.x < -GOVDE_YARI * 2 - 20 : e.x > s.W + GOVDE_YARI * 2 + 20;
            if ((s.azalt && e.t >= e.sure) || (!s.azalt && disarida) || e.t >= 4000) {
                e.b.g.remove();
                if (e.tasinan) e.tasinan.remove();
                return false;
            }
            return true;
        }
        if (e.tur === 'uc' && e.t >= e.sure) {
            // Peynir başında: dönüş başlar
            e.b.g.classList.remove('is-aliyor');
            e.b.g.classList.add('is-kaciyor');
            yeni.push({ tur: 'kac', b: e.b, x: e.x, yon: e.b.taraf, tasinan: e.tasinan, t: 0, sure: 4000 });
            return false;
        }
        if (e.t >= e.sure) { if (e.g) e.g.remove(); return false; }
        return true;
    }

    function ciz() {
        for (const b of s.aktif) fareYerlestir(b);
        filCiz();
        efektCiz();
    }
    function filCiz() {
        let ey = 1, dy = 0;
        if (!s.azalt) {
            if (s.poz === 'kutla') dy = -Math.abs(Math.sin(s.zaman / 200)) * 8;
            else ey = 1 + 0.01 * Math.sin(s.zaman / 700);
        }
        s.fil.yaz({ x: s.W / 2, y: D.filY + dy, olcek: masaK(), ey });
    }

    function fareYerlestir(b) {
        const x = fareX(b), y = D.seritler[b.serit].y, k = olcek(b);
        b.g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y + ')');
        b.g.dataset.m = b.m.toFixed(3);
        b.g.dataset.gorunur = gorunur(b) ? '1' : '0';
        // Kurmalı yürüyüş: kısa tıkırtılı yay, iki kare, dönen anahtar; azaltılmış harekette yok
        const dur = s.azalt || s.bitti;
        const sek = dur ? 0 : -Math.abs(Math.sin(s.zaman / 170 + b.faz)) * 3.5 * k;
        b.sekme.setAttribute('transform', 'translate(0 ' + sek.toFixed(2) + ')');
        b.govde.setAttribute('transform', 'scale(' + (-b.taraf * k) + ' ' + k + ')');
        if (!dur) {
            kareYaz(b.fare, Math.floor(s.zaman / 267 + b.faz) % 2);
            anahtarYaz(b.fare, s.zaman / 300 + b.faz);
        }
        const ex = etiketX(b, x), ey = etiketY(b);
        b.etiket.setAttribute('transform', 'translate(' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ')');
        // Sap: kartın alt kenarından farenin başının hemen üstüne (sekme payı 5)
        const kay = x - ex, uc = Math.max(-b.etiketYari + 16, Math.min(b.etiketYari - 16, kay));
        b.sap.setAttribute('d', 'M' + uc.toFixed(1) + ' ' + (b.etiketYuk / 2 - 2).toFixed(1) + ' L' + kay.toFixed(1) + ' ' + (y - GOVDE_BOY * 0.86 * k - 5 - ey).toFixed(1));
        b.etiket.style.opacity = gorunur(b) ? '' : String((b.giris * b.giris).toFixed(2));
        b.etiket.classList.toggle('is-giris', !gorunur(b));     // girişte saydamlık döngüden: CSS geçişi kapalı
        let tf = b === s.kilit ? 'scale(1.07)' : '';
        if (b.yanlis > 0 && !s.azalt) {
            const q = b.yanlis / YANLIS_MS;
            tf = 'rotate(' + (Math.sin((1 - q) * Math.PI * 2) * 2.5 * q).toFixed(2) + ' 0 ' + (b.etiketYuk / 2).toFixed(1) + ') ' + tf;
        }
        b.etiketIc.setAttribute('transform', tf);
    }

    function efektCiz() {
        for (const e of s.efektler) {
            const q = Math.min(1, e.t / e.sure), u = easeOut(q);
            if (e.tur === 'kac') {
                const b = e.b, k = olcek(b), y = D.seritler[b.serit].y;
                b.g.setAttribute('transform', 'translate(' + e.x.toFixed(1) + ' ' + y + ')');
                // Eve döner (kenara bakar); başta küçük bir sevinç zıplaması, sonra tıkır tıkır koşu; anahtar ters ve hızlı döner
                b.govde.setAttribute('transform', 'scale(' + (b.taraf * k) + ' ' + k + ')');
                let sek = 0;
                if (s.azalt) b.g.style.opacity = String(1 - q);
                else {
                    sek = e.t < ZIPLA_MS ? -Math.sin(Math.PI * e.t / ZIPLA_MS) * 14 * k : -Math.abs(Math.sin(e.t / 90)) * 5 * k;
                    anahtarYaz(b.fare, -e.t / 55);
                }
                b.sekme.setAttribute('transform', 'translate(0 ' + sek.toFixed(2) + ')');
                if (e.tasinan) {
                    e.tasinan.setAttribute('transform', 'translate(' + (e.x + b.taraf * k).toFixed(1) + ' ' + (basY(b) + sek).toFixed(1) + ') scale(' + (0.8 * k).toFixed(2) + ')');
                    if (s.azalt) e.tasinan.style.opacity = String(1 - q);
                }
            } else if (e.tur === 'uc') {
                // Peynir tabaktan farenin başına yayla uçar (ease-out; tepe noktası yolun üstünde)
                const b = e.b, k = olcek(b), x0 = e.x0, y0 = e.y0;
                b.g.setAttribute('transform', 'translate(' + e.x.toFixed(1) + ' ' + D.seritler[b.serit].y + ')');
                b.sekme.setAttribute('transform', '');
                const x1 = e.x - b.taraf * k, y1 = basY(b);
                const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * 34;
                const k0 = PEYNIR_K * masaK();
                e.tasinan.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (k0 + (0.8 * k - k0) * u).toFixed(3) + ')');
            } else if (e.tur === 'pop') {
                e.g.setAttribute('transform', 'translate(' + e.x.toFixed(1) + ' ' + e.y.toFixed(1) + ') scale(' + (s.azalt ? 1 : 1 + 0.12 * u).toFixed(3) + ')');
                e.g.style.opacity = String(Math.min(1, 2 * (1 - q)));   // yarı süre tam görünür (onay okunur), sonra söner
            } else if (e.tur === 'kutla') {
                e.kalan.forEach((yi, i) => {
                    const kk = Math.max(0, Math.min(1, (e.t - i * KUTLA_ARA) / KUTLA_MS));
                    s.yuvalar[yi].elma.setAttribute('transform', 'translate(0 ' + (-Math.sin(Math.PI * kk) * 12).toFixed(2) + ')');
                });
            }
        }
    }

    function durdur() {
        if (!s) return;
        const eski = s;
        s = null;
        eski.kabuk.durdur();
    }

    window.OnParmakOyunlari = window.OnParmakOyunlari || {};
    window.OnParmakOyunlari.elma = { baslat, durdur };
})();
