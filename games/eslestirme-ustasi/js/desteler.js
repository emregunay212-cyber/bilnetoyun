/* global module */
/* Eşleştirme Ustası — üç yolun desteleri (İngilizce, Matematik, Fen), her yolda 8 durak. DOM'suz; Node'da da çalışır.
   Çift: { sol, sag, soz, deger } — sol/sag bir yüz: düz yazı ya da { r: 'kedi', ad: 'kedi' } (resim).
   soz: eşleşince balonda okunan tam cümle; elle yazılıdır, ek üretilmez. deger: eşleşme bununla denetlenir (sıra numarasıyla değil).
   Resimler depodaki hazır kelime resimleridir (Kelime Kurtarma, Labirent Avcısı); burada kopyaları yoktur. */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.EslestirmeDeste = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // Labirent Avcısı klasöründe duranlar; ötekiler Kelime Kurtarma'da
    var LA = { yatak: 1, kamyon: 1, cetvel: 1 };
    function resimYolu(ad) { return 'assets/images/oyun/' + (LA[ad] ? 'labirent-avcisi' : 'kelime-kurtarma') + '/kelime/' + ad + '.svg'; }

    /* ── İngilizce: 'sözcük|resim|Türkçesi' ── */
    function sozluk(metin) {
        return metin.split(', ').map(function (s) {
            var p = s.split('|');
            return { sol: p[0], sag: { r: p[1], ad: p[2] }, soz: p[0] + ' = ' + p[2], deger: p[0] };
        });
    }
    function zit(metin) {
        return metin.split(', ').map(function (s) {
            var p = s.split('|');
            return { sol: p[0], sag: p[1], soz: p[0] + ' = ' + p[2] + ', ' + p[1] + ' = ' + p[3], deger: p[0] + '-' + p[1] };
        });
    }
    function sayi(metin) {
        return metin.split(', ').map(function (s) {
            var p = s.split('|');
            return { sol: p[0], sag: p[1], soz: p[0] + ' = ' + p[1], deger: p[1] };
        });
    }
    var EN = [
        sozluk('cat|kedi|kedi, dog|kopek|köpek, fish|balik|balık, bird|kus|kuş, bee|ari|arı, bear|ayi|ayı, frog|kurbaga|kurbağa, rabbit|tavsan|tavşan'),
        sozluk('apple|elma|elma, milk|sut|süt, bread|ekmek|ekmek, cake|pasta|pasta, banana|muz|muz, carrot|havuc|havuç, cookie|kurabiye|kurabiye, candy|seker|şeker, ice cream|dondurma|dondurma'),
        sozluk('key|anahtar|anahtar, door|kapi|kapı, clock|saat|saat, book|kitap|kitap, pencil|kalem|kalem, lamp|lamba|lamba, bag|canta|çanta, umbrella|semsiye|şemsiye, scissors|makas|makas, ball|top|top, gift|hediye|hediye, phone|telefon|telefon, bed|yatak|yatak'),
        sozluk('sun|gunes|güneş, moon|ay|ay, star|yildiz|yıldız, tree|agac|ağaç, flower|cicek|çiçek, leaf|yaprak|yaprak, cloud|bulut|bulut, rainbow|gokkusagi|gökkuşağı, fire|ates|ateş'),
        sozluk('car|araba|araba, bus|otobus|otobüs, train|tren|tren, plane|ucak|uçak, ship|gemi|gemi, bike|bisiklet|bisiklet, rocket|roket|roket, truck|kamyon|kamyon'),
        sayi('three|3, five|5, eight|8, nine|9, eleven|11, twelve|12, thirteen|13, fifteen|15, eighteen|18, twenty|20, thirty|30, fifty|50, eighty|80, hundred|100'),
        zit('hot|cold|sıcak|soğuk, big|small|büyük|küçük, up|down|yukarı|aşağı, day|night|gündüz|gece, happy|sad|mutlu|üzgün, fast|slow|hızlı|yavaş, open|closed|açık|kapalı, old|new|eski|yeni, black|white|siyah|beyaz, full|empty|dolu|boş, long|short|uzun|kısa, left|right|sol|sağ'),
    ];
    // Kulağa benzeyen sayılar birlikte gelsin: on üç / otuz ayrımı bu durağın asıl işi
    var SAYI_IKIZ = [['thirteen', 'thirty'], ['fifteen', 'fifty'], ['eighteen', 'eighty'], ['twelve', 'twenty']];

    /* ── Fen: [sol, sag, cümle]; 'r:kedi:Kedi' resimdir. \u00AD: uzun sözcüğün hece yeri ── */
    function yuz(s) { var p = s.split(':'); return p[0] === 'r' ? { r: p[1], ad: p[2] } : s; }
    function ad(y) { return typeof y === 'string' ? y.replace(/\u00AD/g, '') : y.ad; }
    function fen(L) { return L.map(function (p) { var s = yuz(p[0]); return { sol: s, sag: p[1], soz: p[2], deger: ad(s) }; }); }
    var FEN = [
        fen([['r:ari:Arı', 'kovan', 'Arı kovanda yaşar.'], ['r:kus:Kuş', 'yuva', 'Kuş yuva yapar.'], ['r:kopek:Köpek', 'kulübe', 'Köpek kulübede uyur.'], ['r:balik:Balık', 'deniz', 'Balık denizde yaşar.'],
            ['r:ayi:Ayı', 'mağara', 'Ayı kışın mağarada uyur.'], ['Örümcek', 'ağ', 'Örümcek ağ örer.']]),
        fen([['Göz', 'görme', 'Gözümüzle görürüz.'], ['Kulak', 'işitme', 'Kulağımızla işitiriz.'], ['Burun', 'koklama', 'Burnumuzla koklarız.'], ['Dil', 'tatma', 'Dilimizle tadarız.'], ['Deri', 'dokunma', 'Derimizle dokunmayı hissederiz.']]),
        fen([['r:mikroskop:Mikroskop', 'küçüğü büyütür', 'Mikroskop küçük şeyleri büyütür.'], ['r:teleskop:Teleskop', 'gök\u00ADyüzünü gösterir', 'Teleskop gökyüzünü yakından gösterir.'],
            ['r:pusula:Pusula', 'yön gösterir', 'Pusula yön gösterir.'], ['r:miknatis:Mıknatıs', 'demiri çeker', 'Mıknatıs demiri çeker.'], ['r:saat:Saat', 'zamanı ölçer', 'Saat zamanı ölçer.'],
            ['r:cetvel:Cetvel', 'uzun\u00ADluğu ölçer', 'Cetvel uzunluğu ölçer.'], ['r:pil:Pil', 'elektrik verir', 'Pil elektrik verir.'], ['r:makas:Makas', 'kâğıt keser', 'Makas kâğıt keser.'],
            ['r:lamba:Lamba', 'ışık verir', 'Lamba ışık verir.'], ['r:semsiye:Şemsiye', 'yağmur\u00ADdan korur', 'Şemsiye yağmurdan korur.']]),
        fen([['Kedi', 'memeli', 'Kedi memelidir: yavrusunu sütle besler.'], ['Serçe', 'kuş', 'Serçe bir kuştur.'], ['Kurbağa', 'iki yaşamlı', 'Kurbağa iki yaşamlıdır: suda da karada da yaşar.'],
            ['Kaplum\u00ADbağa', 'sürün\u00ADgen', 'Kaplumbağa sürüngendir.'], ['Hamsi', 'balık', 'Hamsi bir balıktır.'], ['Arı', 'böcek', 'Arı bir böcektir.']]),
        fen([['Katı', 'şekli belirli', 'Katının şekli belirlidir.'], ['Sıvı', 'kabının şeklini alır', 'Sıvı, kabının şeklini alır.'], ['Gaz', 'her yere yayılır', 'Gaz her yere yayılır.'], ['Erime', 'katıdan sıvıya', 'Erime: katıdan sıvıya geçiş.'],
            ['Donma', 'sıvıdan katıya', 'Donma: sıvıdan katıya geçiş.'], ['Buhar\u00ADlaşma', 'sıvıdan gaza', 'Buharlaşma: sıvıdan gaza geçiş.'], ['Yoğuşma', 'gazdan sıvıya', 'Yoğuşma: gazdan sıvıya geçiş.']]),
        fen([['Güneş', 'yıldız', 'Güneş bir yıldızdır.'], ['Ay', 'Dün\u00ADya’nın uydusu', 'Ay, Dünya’nın uydusudur.'], ['Dünya', 'yaşadı\u00ADğımız gezegen', 'Dünya, yaşadığımız gezegendir.'], ['Mars', 'Kızıl Gezegen', 'Mars’a Kızıl Gezegen denir.'],
            ['Jüpiter', 'en büyük gezegen', 'Jüpiter en büyük gezegendir.'], ['Satürn', 'parlak halkalı gezegen', 'Satürn’ün parlak halkaları vardır.'], ['Merkür', 'Güneş’e en yakın gezegen', 'Merkür, Güneş’e en yakın gezegendir.'],
            ['Neptün', 'Güneş’e en uzak gezegen', 'Neptün, Güneş’e en uzak gezegendir.'], ['Venüs', 'en sıcak gezegen', 'Venüs en sıcak gezegendir.']]),
        fen([['Kalp', 'kanı pom\u00ADpalar', 'Kalp kanı pompalar.'], ['Damar', 'kanı taşır', 'Damarlar kanı taşır.'], ['Böbrek', 'kanı süzer', 'Böbrekler kanı süzer.'], ['Akciğer', 'soluk alır', 'Akciğerlerimizle soluk alırız.'],
            ['Mide', 'besini sindirir', 'Mide besini sindirir.'], ['Beyin', 'vücudu yönetir', 'Beyin vücudu yönetir.'], ['İskelet', 'vücudu dik tutar', 'İskelet vücudu dik tutar.'], ['Kas', 'hareket ettirir', 'Kaslar bizi hareket ettirir.'], ['Diş', 'besini çiğner', 'Dişler besini çiğner.']]),
    ];

    // Aynı masaya konmayan ikililer (deger): birinin yanıtı ötekine de uyabilir. Karışık postada gerekir.
    var CAKISMA = [['Göz', 'Teleskop'], ['Göz', 'Mikroskop'], ['Burun', 'Akciğer'], ['Güneş', 'Lamba'],
        ['day-night', 'sun'], ['day-night', 'moon'], ['day-night', 'star'], ['hot-cold', 'sun'], ['hot-cold', 'fire'], ['hot-cold', 'ice cream'], ['open-closed', 'door'], ['open-closed', 'book'], ['open-closed', 'umbrella'],
        ['fast-slow', 'rocket'], ['fast-slow', 'car'], ['fast-slow', 'plane'], ['fast-slow', 'rabbit'], ['up-down', 'plane'], ['up-down', 'rocket'], ['black-white', 'milk'], ['black-white', 'cloud'], ['big-small', 'bear'], ['big-small', 'bee'], ['full-empty', 'bag']];

    /* ── Matematik: masalar üretilir; aynı masada bütün sonuçlar birbirinden farklıdır ── */
    var B = '\u00A0';   // bölünmez boşluk: işlem iki satıra ayrılmasın
    function islem(a, i, b) {
        var r = i === '+' ? a + b : i === '−' ? a - b : i === '×' ? a * b : a / b;
        return { sol: a + B + i + B + b, sag: String(r), soz: a + ' ' + i + ' ' + b + ' = ' + r, deger: r };
    }
    function tam(rnd, a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
    function carp(rnd, sol, alt, ust) {
        var a = sol[tam(rnd, 0, sol.length - 1)], b = tam(rnd, alt, ust);
        return rnd() < 0.5 ? islem(a, '×', b) : islem(b, '×', a);
    }
    function eldeli(rnd) {
        var a = tam(rnd, 2, 6), b = tam(rnd, 1, 8 - a), x = tam(rnd, 3, 9), y = tam(rnd, 11 - x, 9);
        return islem(a * 10 + x, '+', b * 10 + y);                                                    // birler toplamı 10'u aşar
    }
    function bozmali(rnd) {
        var a = tam(rnd, 4, 9), b = tam(rnd, 1, a - 2), x = tam(rnd, 1, 7), y = tam(rnd, x + 1, 9);
        return islem(a * 10 + x, '−', b * 10 + y);                                                    // onluk bozulur
    }
    function bolum(rnd) { var q = tam(rnd, 2, 10), b = tam(rnd, 2, 9); return islem(q * b, '÷', b); }
    var MAT = [
        function (r) { var s = tam(r, 3, 12), a = tam(r, 1, s - 1); return islem(a, '+', s - a); },
        function (r) { var a = tam(r, 6, 20), b = tam(r, 1, Math.min(a - 1, 10)); return islem(a, '−', b); },
        function (r) { return carp(r, [2, 5, 10], 2, 10); },
        function (r) { return carp(r, [3, 4], 2, 10); },
        function (r, i) { return i % 2 ? bozmali(r) : eldeli(r); },
        function (r) { return carp(r, [6, 7, 8, 9], 3, 9); },
        function (r) { return bolum(r); },
        function (r, i) { return [function () { return carp(r, [6, 7, 8, 9], 3, 9); }, bolum, eldeli, bozmali, function () { return carp(r, [3, 4, 5], 4, 9); }][i % 5](r); },
    ];

    var YOLLAR = [
        { kod: 'en', ad: 'İngilizce', yolu: 'İngilizce yolu', duraklar: ['Hayvanlar', 'Yiyecekler', 'Eşyalar', 'Gökyüzü ve doğa', 'Taşıtlar', 'Sayılar', 'Zıt anlamlılar', 'Karışık posta'] },
        { kod: 'mat', ad: 'Matematik', yolu: 'Matematik yolu', duraklar: ['Toplama', 'Çıkarma', '2, 5 ve 10 ile çarpma', '3 ve 4 ile çarpma', 'Onluklu işlemler', '6, 7, 8 ve 9 ile çarpma', 'Bölme', 'Karışık posta'] },
        { kod: 'fen', ad: 'Fen', yolu: 'Fen yolu', duraklar: ['Hayvanların evleri', 'Duyu organları', 'Aletler ne yapar?', 'Canlı grupları', 'Maddenin hâlleri', 'Uzay', 'Vücudumuz', 'Karışık posta'] },
    ];

    return { EN: EN, FEN: FEN, MAT: MAT, SAYI_IKIZ: SAYI_IKIZ, CAKISMA: CAKISMA, YOLLAR: YOLLAR, islem: islem, resimYolu: resimYolu, ad: ad };
});
