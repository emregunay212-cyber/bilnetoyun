/* ============================================
   Donanım Dağı — içerik: bilgisayar donanımı terimleri (Türkçe + İngilizce) ve seviye tanımları
   --------------------------------------------
   Saf veri + seçim işlevi; DOM'a dokunmaz. js/games/donanim-dagi.js'ten ÖNCE yüklenir (data/games.json files.js).
   Yayımlar: window.DonanimDagiIcerik.

   TERIMLER: { ikon, tr, en }
     ikon   hazır ikon setindeki ad → assets/images/oyun/donanim-dagi/<ikon>.svg (data/icons.json "dosyalar")
     tr/en  yazılacak kelime, KÜÇÜK harfle; yalnız Türkçe Q klavyedeki harfler ve boşluk
            (tests/donanim-dagi.spec.js her karakteri KlavyeDizilim.yazilabilir ile denetler).
     İki dilde aynı yazılan terim (tablet, bluetooth) alınmaz: öteki dildeki karşılığı göstermenin anlamı kalmaz.

   SEVIYELER: { ad, adet, enAz, enCok, ikili, harfSn }   (10 bölüm; dağın eteğinden zirvesine)
     ad       bölümün adı (Fredoka alt kümesinde ğ / ş yok → adlarda bu harfler kullanılmaz)
     adet     basamak (kelime) sayısı
     enAz/enCok  kelime uzunluğu aralığı (boşluk dahil)
     ikili    iki kelimelik terim: 0 = hiç gelmez; n = en az n tanesi gelir (boşluk tuşu o bölümün işidir)
     harfSn   altın para için harf başına tanınan süre (sn); gümüş ve bronz bunun katlarıdır (oyun modülü)

     Tempo testere dişidir, düz bir rampa değil (tests/donanim-dagi.spec.js "tempo" denetimi bu tabloyu okur):
       1-4  tek kelimeler kısadan uzuna (tanışma → sınav)
       5    soluklanma + yeni iş: boşluk tuşu ilk kez, az basamak ve bol süreyle (hata ucuz)
       6-8  yük yeniden artar; iki kelimelik terimler çoğalır
       9    zirveden önce soluklanma: kısa kelimeler, hızlı tempo
       10   zirve: en uzun terimler, yarısı iki kelimelik

   sec(seviyeNo, rastgele = Math.random) → [{ ikon, kelime, dil: 'tr' | 'en', karsilik }]
     Seviyeye uyan terimlerden `adet` tanesini seçer (terim tekrar etmez), kısadan uzuna sıralar. İki söz verir:
       - en az `ikili` kelime iki kelimeliktir;
       - her dilden en az min(3, adet / 2) kelime gelir (Türkçe ve İngilizce karışık).
     Sözler şansa bırakılmaz: seçim sırasında dengeyi kalan basamaklarla kuramayacak aday atlanır.
   ============================================ */

(function () {
    'use strict';

    const TERIMLER = Object.freeze([
        { ikon: 'keyboard', tr: 'klavye', en: 'keyboard' },
        { ikon: 'mouse', tr: 'fare', en: 'mouse' },
        { ikon: 'monitor', tr: 'ekran', en: 'monitor' },
        { ikon: 'cpu', tr: 'işlemci', en: 'processor' },
        { ikon: 'circuit-board', tr: 'anakart', en: 'motherboard' },
        { ikon: 'hard-drive', tr: 'sabit disk', en: 'hard disk' },
        { ikon: 'sd-card', tr: 'hafıza kartı', en: 'memory card' },
        { ikon: 'usb', tr: 'usb girişi', en: 'usb port' },
        { ikon: 'printer', tr: 'yazıcı', en: 'printer' },
        { ikon: 'speaker', tr: 'hoparlör', en: 'speaker' },
        { ikon: 'headphones', tr: 'kulaklık', en: 'headphones' },
        { ikon: 'microphone', tr: 'mikrofon', en: 'microphone' },
        { ikon: 'webcam', tr: 'web kamerası', en: 'webcam' },
        { ikon: 'laptop', tr: 'dizüstü', en: 'laptop' },
        { ikon: 'router', tr: 'yönlendirici', en: 'router' },
        { ikon: 'cable', tr: 'kablo', en: 'cable' },
        { ikon: 'plug', tr: 'fiş', en: 'plug' },
        { ikon: 'battery', tr: 'pil', en: 'battery' },
        { ikon: 'fan', tr: 'soğutucu', en: 'fan' },
        { ikon: 'server', tr: 'sunucu', en: 'server' },
        { ikon: 'save', tr: 'disket', en: 'floppy disk' },
        { ikon: 'gamepad', tr: 'oyun kolu', en: 'gamepad' },
        { ikon: 'projector', tr: 'projeksiyon', en: 'projector' },
        { ikon: 'power', tr: 'güç düğmesi', en: 'power button' },
        { ikon: 'wifi', tr: 'kablosuz ağ', en: 'wifi' },
        { ikon: 'smartphone', tr: 'akıllı telefon', en: 'smartphone' },
        { ikon: 'ethernet-port', tr: 'ağ girişi', en: 'ethernet port' },
        { ikon: 'plug-zap', tr: 'şarj aleti', en: 'charger' },
        { ikon: 'camera', tr: 'kamera', en: 'camera' },
        { ikon: 'tv', tr: 'televizyon', en: 'television' },
        { ikon: 'watch', tr: 'akıllı saat', en: 'smartwatch' },
        { ikon: 'calculator', tr: 'hesap makinesi', en: 'calculator' },
        { ikon: 'vr-headset', tr: 'sanal gözlük', en: 'vr headset' },
        { ikon: 'remote-control', tr: 'kumanda', en: 'remote control' },
        { ikon: 'scan-barcode', tr: 'barkod okuyucu', en: 'barcode scanner' },
        { ikon: 'network', tr: 'ağ', en: 'network' },
    ].map((t) => Object.freeze(t)));

    const SEVIYELER = Object.freeze([
        { ad: 'Etek', adet: 5, enAz: 2, enCok: 5, ikili: 0, harfSn: 1.8 },
        { ad: 'Patika', adet: 6, enAz: 3, enCok: 6, ikili: 0, harfSn: 1.6 },
        { ad: 'Orman', adet: 8, enAz: 4, enCok: 7, ikili: 0, harfSn: 1.4 },
        { ad: 'Dere', adet: 8, enAz: 5, enCok: 8, ikili: 0, harfSn: 1.25 },
        { ad: 'Yamaç', adet: 6, enAz: 6, enCok: 10, ikili: 2, harfSn: 1.5 },
        { ad: 'Kayalar', adet: 9, enAz: 6, enCok: 9, ikili: 0, harfSn: 1.15 },
        { ad: 'Bulutlar', adet: 10, enAz: 8, enCok: 11, ikili: 3, harfSn: 1.05 },
        { ad: 'Buzul', adet: 10, enAz: 9, enCok: 13, ikili: 4, harfSn: 0.95 },
        { ad: 'Doruk', adet: 8, enAz: 4, enCok: 7, ikili: 0, harfSn: 0.8 },
        { ad: 'Zirve', adet: 12, enAz: 10, enCok: 15, ikili: 6, harfSn: 0.85 },
    ].map((s) => Object.freeze(s)));

    const DILLER = ['tr', 'en'];

    function uyar(kelime, s) {
        return kelime.length >= s.enAz && kelime.length <= s.enCok && (s.ikili > 0 || !kelime.includes(' '));
    }

    // Seviyeye uyan terimler: [{ terim, diller: ['tr'] | ['en'] | ['tr', 'en'] }]
    function adaylar(seviyeNo) {
        const s = SEVIYELER[seviyeNo - 1];
        if (!s) return [];
        return TERIMLER
            .map((terim) => ({ terim, diller: DILLER.filter((d) => uyar(terim[d], s)) }))
            .filter((a) => a.diller.length > 0);
    }

    function karistir(dizi, rastgele) {
        const d = dizi.slice();
        for (let i = d.length - 1; i > 0; i -= 1) {
            const j = Math.floor(rastgele() * (i + 1));
            [d[i], d[j]] = [d[j], d[i]];
        }
        return d;
    }

    // Hangi dil seçilirse seçilsin iki kelimelik yazılan aday (boşluk tuşu sözünü bunlar tutar)
    function hepIkili(a) {
        return a.diller.every((d) => a.terim[d].includes(' '));
    }

    // Her dilden en az kaç kelime gelmeli
    function dilEnAz(s) {
        return Math.min(3, Math.floor(s.adet / 2));
    }

    // Seçimde her dilden `m` kelime çıkması için daha kaç aday gerekir (≤ 0: denge kurulabilir).
    // Tek dilli adaylar kendi dilini doldurur; iki dili de uyanlar eksik kalan dile verilebilir.
    function dilAcigi(secilen, m) {
        let tr = 0; let en = 0; let ikisi = 0;
        secilen.forEach((a) => {
            if (a.diller.length === 2) ikisi += 1;
            else if (a.diller[0] === 'tr') tr += 1;
            else en += 1;
        });
        return Math.max(0, m - tr) + Math.max(0, m - en) - ikisi;
    }

    function sec(seviyeNo, rastgele) {
        const s = SEVIYELER[seviyeNo - 1];
        if (!s) return [];
        const rnd = typeof rastgele === 'function' ? rastgele : Math.random;
        const havuz = karistir(adaylar(seviyeNo), rnd);
        const m = dilEnAz(s);
        // 1) İki kelimelik terim sözü: önce `ikili` kadar "hep ikili" aday
        const secilen = havuz.filter(hepIkili).slice(0, s.ikili);
        // 2) Kalan basamaklar karışık sırayla dolar; dil dengesini kalan basamaklarla kuramayacak aday atlanır
        havuz.forEach((a) => {
            if (secilen.length >= s.adet || secilen.includes(a)) return;
            const kalan = s.adet - secilen.length - 1;
            if (dilAcigi(secilen.concat([a]), m) <= kalan) secilen.push(a);
        });
        // Havuz sözleri tutmaya yetmediyse (içerik testi bunun olmadığını denetler) bölüm yine de tam basamakla açılır
        havuz.forEach((a) => { if (secilen.length < s.adet && !secilen.includes(a)) secilen.push(a); });
        // Önce tek dili uyanlar sayılır, iki dili de uyanlar azınlıkta kalan dile verilir → Türkçe ve İngilizce dengelenir
        const say = { tr: 0, en: 0 };
        secilen.forEach((a) => { if (a.diller.length === 1) say[a.diller[0]] += 1; });
        const kelimeler = secilen.map((a) => {
            let dil = a.diller[0];
            if (a.diller.length === 2) {
                dil = say.tr < say.en ? 'tr' : say.en < say.tr ? 'en' : (rnd() < 0.5 ? 'tr' : 'en');
                say[dil] += 1;
            }
            const oteki = dil === 'tr' ? 'en' : 'tr';
            return { ikon: a.terim.ikon, kelime: a.terim[dil], dil, karsilik: a.terim[oteki] };
        });
        // Kısadan uzuna: seviye içinde zorluk kendiliğinden artar (eşit uzunlukta karışık sıra korunur)
        return kelimeler
            .map((k, i) => ({ k, i }))
            .sort((a, b) => (a.k.kelime.length - b.k.kelime.length) || (a.i - b.i))
            .map((x) => x.k);
    }

    window.DonanimDagiIcerik = Object.freeze({ TERIMLER, SEVIYELER, adaylar, sec });
})();
