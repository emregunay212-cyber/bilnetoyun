/* global module */
/* ============================================
   Hece Birleştirme — kural, sözcükler, soru üretimi (DOM'suz: tarayıcıda window.HeceMotor, testte require)
   --------------------------------------------
   Köprü bölümleri (1, 2, 3, 5, 6): tahtaların her biri bir hecedir, doğru sırayla köprüye dizilir.
   Sayma bölümü (4): resimdeki sözcüğün kaç hecesi olduğu bulunur.
   O.dene() hamleyi işler; sahne (hece-birlestirme.js) yalnız dönen sonucu gösterir.
   Sözcüklerin hepsi resmi çizilebilen somut adlardır. Bölünüş TDK kuralıdır (birleşik sözcükte de ses akar: de-ni-za-tı).
   Şaşırtmaca heceler başka sözcük kurdurmaz: tests/hece-birlestirme-motor.mjs sözlükle denetler.
   ============================================ */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.HeceMotor = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // ad (resmin adı) → [heceler, şaşırtmaca adayları]; şaşırtmacanın ilk harfi sözcüğün hiçbir hecesininkine benzemez
    const BANKA = {
        // 1. bölüm: iki hece
        elma: ['el-ma'], kedi: ['ke-di'], kapi: ['ka-pı'], balik: ['ba-lık'], limon: ['li-mon'], balon: ['ba-lon'], cilek: ['çi-lek'], uzum: ['ü-züm'],
        roket: ['ro-ket'], kuzu: ['ku-zu'], simit: ['si-mit'], havuc: ['ha-vuç'], ucak: ['u-çak'], erik: ['e-rik'], bavul: ['ba-vul'],
        // 2. bölüm: iki hece, bir şaşırtmaca
        tavsan: ['tav-şan', 'ki le mur'], karpuz: ['kar-puz', 'ti bu şem'], baykus: ['bay-kuş', 'mur te ra'], tilki: ['til-ki', 'bu mon dur'], panda: ['pan-da', 'ke mik çe'], mantar: ['man-tar', 'ki bu di'], lamba: ['lam-ba', 'çi ket mur'],
        yildiz: ['yıl-dız', 'ke çi mo'], yengec: ['yen-geç', 'ba mo ra'], ekmek: ['ek-mek', 'ba lo şu'], gunes: ['gü-neş', 'ka lo ra'], bulut: ['bu-lut', 'zi şa mo'], kopek: ['kö-pek', 'lu ma bu'], findik: ['fın-dık', 'mo ta re'],
        // 3. bölüm: üç hece
        araba: ['a-ra-ba'], kelebek: ['ke-le-bek'], kurbaga: ['kur-ba-ğa'], karinca: ['ka-rın-ca'], salyangoz: ['sal-yan-goz'], ahtapot: ['ah-ta-pot'],
        domates: ['do-ma-tes'], portakal: ['por-ta-kal'], semsiye: ['şem-si-ye'], anahtar: ['a-nah-tar'], papatya: ['pa-pat-ya'], yumurta: ['yu-mur-ta'],
        patlican: ['pat-lı-can'], ucurtma: ['u-çurt-ma'], balina: ['ba-li-na'],
        // 4. bölüm: kaç hece?
        top: ['top'], zil: ['zil'], sut: ['süt'], muz: ['muz'], kalp: ['kalp'], dis: ['diş'], kus: ['kuş'],
        sepet: ['se-pet'], kasik: ['ka-şık'], yunus: ['yu-nus'], armut: ['ar-mut'],
        gazete: ['ga-ze-te'], teleskop: ['te-les-kop'], hamburger: ['ham-bur-ger'], lolipop: ['lo-li-pop'],
        // 5. bölüm: üç hece + şaşırtmaca, dört hece
        seftali: ['şef-ta-li', 'bu ke dur'], bezelye: ['be-zel-ye', 'ka tu mi'], dondurma: ['don-dur-ma', 'çi bu let'], hediye: ['he-di-ye', 'ka lu mo'], caydanlik: ['çay-dan-lık', 'te bu ri'],
        orumcek: ['ö-rüm-cek', 'la ti ba'], kavanoz: ['ka-va-noz', 'te mi şu'], kozalak: ['ko-za-lak', 'ti be ru'], sandalye: ['san-dal-ye', 'ko bi mu'], otobus: ['o-to-büs', 'le ka ri'], bisiklet: ['bi-sik-let', 'ma tu ro'],
        ayakkabi: ['a-yak-ka-bı'], kaplumbaga: ['kap-lum-ba-ğa'], televizyon: ['te-le-viz-yon'], limonata: ['li-mo-na-ta'], kurabiye: ['ku-ra-bi-ye'],
        balkabagi: ['bal-ka-ba-ğı'], gokkusagi: ['gök-ku-şa-ğı'], motosiklet: ['mo-to-sik-let'],
        // 6. bölüm: dört ve beş hece, en çok iki şaşırtmaca
        bilgisayar: ['bil-gi-sa-yar', 'me tu ko'], helikopter: ['he-li-kop-ter', 'ma ri bu'], buzdolabi: ['buz-do-la-bı', 'te ki mu'], termometre: ['ter-mo-met-re', 'ka lı şu'], vantilator: ['van-ti-la-tör', 'ke mu bi'],
        denizati: ['de-ni-za-tı', 'lo ka mü'], tornavida: ['tor-na-vi-da', 'ke bu lı'], salatalik: ['sa-la-ta-lık', 'mu ke bi'], aycicegi: ['ay-çi-çe-ği', 'mo bu la'],
        denizanasi: ['de-ni-za-na-sı', 'ko lu me'], denizyildizi: ['de-niz-yıl-dı-zı', 'ka mo ba'], tahterevalli: ['tah-te-re-val-li', 'ku mi bo'],
    };

    const sec = (metin) => metin.split(' ');
    const IKI = sec('elma kedi kapi balik limon balon cilek uzum roket kuzu simit havuc ucak erik bavul');
    const IKI_S = sec('tavsan karpuz baykus tilki panda mantar lamba yildiz yengec ekmek gunes bulut kopek findik');
    const UC = sec('araba kelebek kurbaga karinca salyangoz ahtapot domates portakal semsiye anahtar papatya yumurta patlican ucurtma balina');
    const UC_S = sec('seftali bezelye dondurma hediye caydanlik orumcek kavanoz kozalak sandalye otobus bisiklet');
    const DORT = sec('ayakkabi kaplumbaga televizyon limonata kurabiye balkabagi gokkusagi motosiklet');
    const DORT_S = sec('bilgisayar helikopter buzdolabi termometre vantilator denizati tornavida salatalik aycicegi');
    const BES = sec('denizanasi denizyildizi tahterevalli');
    // Kaç hece? Her hece sayısından ayrı torba (dört heceliler sonraki bölümlerde kurulacak sözcüklerdir: önce sayısı, sonra kendisi)
    const SAY = [sec('top sut muz kalp dis kus zil'), sec('sepet kasik yunus armut'), sec('gazete teleskop hamburger lolipop'), sec('kaplumbaga televizyon helikopter bilgisayar')];

    // turlar: [sözcük torbası, şaşırtmaca sayısı]. 1. bölümde iki tahta var, yazı tura atan çok bilir: sekiz tur sorulur ki yıldız rastgele gelmesin.
    const tekrarla = (n, t) => Array.from({ length: n }, () => t);
    const BOLUMLER = [
        { tip: 'kopru', ad: 'İki hece', turlar: tekrarla(8, [IKI, 0]) },
        { tip: 'kopru', ad: 'Biri fazla', turlar: tekrarla(6, [IKI_S, 1]) },
        { tip: 'kopru', ad: 'Üç hece', turlar: tekrarla(6, [UC, 0]) },
        { tip: 'say', ad: 'Kaç hece?', turlar: tekrarla(6, null) },
        { tip: 'kopru', ad: 'Uzun köprü', turlar: [[UC_S, 1], [DORT, 0], [UC_S, 1], [DORT, 0], [UC_S, 1], [DORT, 0]] },
        { tip: 'kopru', ad: 'En uzun köprü', turlar: [[DORT_S, 1], [DORT_S, 1], [BES, 0], [DORT_S, 2], [BES, 1], [DORT_S, 2]] },
    ];

    const heceler = (ad) => BANKA[ad][0].split('-');
    const sozcuk = (ad) => heceler(ad).join('');

    function karistir(d, rnd) {
        const L = d.slice();
        for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
        return L;
    }

    // Tahtalar hiçbir zaman doğru sırayla hazır durmaz (iki tahtada yarı yarıya: hep ters dursa o da ezberlenir)
    function tahtaDiz(h, sas, rnd) {
        const hepsi = h.concat(sas);
        for (let deneme = 0; ; deneme++) {
            const L = karistir(hepsi, rnd);
            if (h.length < 3 || deneme > 20 || L.filter((x) => h.includes(x)).join('') !== h.join('')) return L;
        }
    }

    // Kaç hece? 1, 2, 3, 4 en az birer kez sorulur; aynı sayı arka arkaya gelmez
    function saymaSirasi(tur, rnd) {
        for (;;) {
            const L = karistir([1, 2, 3, 4].concat(karistir([1, 2, 3, 4], rnd).slice(0, tur - 4)), rnd);
            if (L.every((n, i) => !i || n !== L[i - 1]) && L[0] < 4) return L;
        }
    }

    function soruUret(bolum, rnd) {
        const B = BOLUMLER[bolum - 1], torba = new Map();
        const cek = (havuz) => {
            if (!torba.has(havuz) || !torba.get(havuz).length) torba.set(havuz, karistir(havuz, rnd));
            return torba.get(havuz).pop();
        };
        if (B.tip === 'say') {
            return saymaSirasi(B.turlar.length, rnd).map((n) => { const ad = cek(SAY[n - 1]); return { tip: 'say', ad, soz: sozcuk(ad), h: heceler(ad), secenek: [1, 2, 3, 4], denenen: [], hata: 0, temiz: true, bitti: false }; });
        }
        return B.turlar.map(([havuz, sas]) => {
            const ad = cek(havuz), h = heceler(ad), S = karistir(sec(BANKA[ad][1] || ''), rnd).slice(0, sas);
            return { tip: 'kopru', ad, soz: sozcuk(ad), h, tahtalar: tahtaDiz(h, S, rnd), yer: h.map(() => -1), denenen: [], hata: 0, temiz: true, bitti: false };
        });
    }

    function baslat(bolum, rnd = Math.random) {
        const liste = soruUret(bolum, rnd);
        const O = {
            B: BOLUMLER[bolum - 1], bolum, liste, i: 0, yanlis: 0,
            get soru() { return liste[O.i]; },
            sonraki() { if (O.i >= liste.length - 1) return false; O.i++; return true; },
            // Köprüde sıradaki boş yer (hepsi doluysa -1)
            siradaki() { return O.soru.yer.indexOf(-1); },
            // O anda işe yaramadığı denenmiş tahtalar ya da sayılar: sahnede söner, yeniden yanlış saydırmaz
            sonuk() {
                const s = O.soru;
                if (s.bitti) return [];
                if (s.tip === 'say') return s.denenen.slice();
                const y = O.siradaki();
                return s.tahtalar.map((_, t) => t).filter((t) => !s.yer.includes(t) && s.denenen.includes(t + ':' + y));
            },
            // Şimdi doğru olan: köprüde tahtanın sırası, saymada hece sayısı
            dogru() {
                const s = O.soru;
                if (s.tip === 'say') return s.h.length;
                const y = O.siradaki();
                return s.tahtalar.findIndex((h, t) => h === s.h[y] && !s.yer.includes(t));
            },
            // hamle: { t: tahta, y?: köprüdeki yer (verilmezse ilk boş yer) } ya da { n: hece sayısı }
            // → { sonuc: 'dogru' | 'yanlis' | 'yok', y, say: 'dogru' | 'yanlis' | null, turBitti, parla }
            dene(hamle) { return O.soru.tip === 'say' ? sayDene(O, hamle.n) : kopruDene(O, hamle); },
            // Yalnız ilk denemede kurulan sözcük sayılır: her tahtaya sırayla basan da köprüyü bitirir ama yıldız toplamaz
            yildiz() {
                const oran = liste.filter((s) => s.bitti && s.temiz).length / liste.length;
                return oran >= 0.95 ? 3 : oran >= 0.8 ? 2 : 1;
            },
        };
        return O;
    }

    function yanlis(O, anahtar) {
        const s = O.soru, yeni = !s.denenen.includes(anahtar);
        s.hata++; s.temiz = false;
        if (yeni) { s.denenen.push(anahtar); O.yanlis++; }
        // İkinci yanlışta (aynısı da olsa) doğrusu parlar
        return { sonuc: 'yanlis', say: yeni ? 'yanlis' : null, turBitti: false, parla: s.hata >= 2 ? O.dogru() : -1 };
    }

    function kopruDene(O, { t, y }) {
        const s = O.soru, ilk = O.siradaki();
        if (s.bitti || s.yer.includes(t) || s.tahtalar[t] === undefined) return { sonuc: 'yok' };
        const verildi = Number.isInteger(y) && s.yer[y] === -1, hedef = verildi ? y : ilk;
        if (s.h[hedef] !== s.tahtalar[t]) {
            if (!verildi && s.denenen.includes(t + ':' + hedef)) return { sonuc: 'yok', sonuk: true };
            return Object.assign(yanlis(O, t + ':' + hedef), { y: hedef });
        }
        s.yer[hedef] = t; s.hata = 0;
        s.bitti = !s.yer.includes(-1);
        return { sonuc: 'dogru', say: s.bitti ? 'dogru' : null, turBitti: s.bitti, y: hedef, parla: -1 };
    }

    function sayDene(O, n) {
        const s = O.soru;
        if (s.bitti || !s.secenek.includes(n)) return { sonuc: 'yok' };
        if (n !== s.h.length) return s.denenen.includes(n) ? { sonuc: 'yok', sonuk: true } : Object.assign(yanlis(O, n), { fark: n - s.h.length });
        s.bitti = true; s.hata = 0;
        return { sonuc: 'dogru', say: 'dogru', turBitti: true, parla: -1 };
    }

    return { BANKA, BOLUMLER, SAY, heceler, sozcuk, baslat };
});
