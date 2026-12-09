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

   SEVIYELER: { ad, adet, enAz, enCok, bosluk, harfSn }
     adet     basamak (kelime) sayısı
     enAz/enCok  kelime uzunluğu aralığı (boşluk dahil)
     bosluk   iki kelimelik terim gelebilir mi
     harfSn   altın para için harf başına tanınan süre (sn); gümüş ve bronz bunun katlarıdır (oyun modülü)

   sec(seviyeNo, rastgele = Math.random) → [{ ikon, kelime, dil: 'tr' | 'en', karsilik }]
     Seviyeye uyan terimlerden `adet` tanesini seçer (terim tekrar etmez), iki dili dengeler, kısadan uzuna sıralar.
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
    ].map((t) => Object.freeze(t)));

    const SEVIYELER = Object.freeze([
        { ad: 'Etek', adet: 8, enAz: 3, enCok: 6, bosluk: false, harfSn: 1.6 },
        { ad: 'Yamaç', adet: 10, enAz: 5, enCok: 9, bosluk: false, harfSn: 1.15 },
        { ad: 'Zirve', adet: 12, enAz: 8, enCok: 14, bosluk: true, harfSn: 0.85 },
    ].map((s) => Object.freeze(s)));

    const DILLER = ['tr', 'en'];

    function uyar(kelime, s) {
        return kelime.length >= s.enAz && kelime.length <= s.enCok && (s.bosluk || !kelime.includes(' '));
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

    function sec(seviyeNo, rastgele) {
        const s = SEVIYELER[seviyeNo - 1];
        if (!s) return [];
        const rnd = typeof rastgele === 'function' ? rastgele : Math.random;
        const secilen = karistir(adaylar(seviyeNo), rnd).slice(0, s.adet);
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
