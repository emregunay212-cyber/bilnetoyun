/* global module */
/* ============================================
   RENK EŞLEŞTİRME — kurallar (js/games/renk-eslestirme.js sahnesi bunu kullanır)
   --------------------------------------------
   DOM'suz: tarayıcıda window.RenkMotor, Node'da require (tests/renk-eslestirme-motor.mjs).
     const O = RenkMotor.baslat(1);          // bölümün bütün turları baştan kurulur
     O.soru                                  // { tip, hedef, nesneler | sepetler | tonlar | kovalar … }
     O.dene({ n: 2 })                        // { sonuc: 'dogru'|'yanlis'|'yok', say: 'dogru'|'yanlis'|null, turBitti, parla: […] }
     O.sonraki()                             // sıradaki soru ya da null (bölüm bitti)
   Süre, can, kaybetme yok. Yanlış seçilen seçenek söner; ikinci yanlışta doğrusu parlar.
   ============================================ */
'use strict';

(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.RenkMotor = kur();
})(typeof window !== 'undefined' ? window : this, function () {

    // Kırmızı ile yeşilin AÇIKLIĞI da farklı: ikisini karıştıran çocuk koyuluktan ayırır.
    const RENKLER = {
        kirmizi: { ad: 'Kırmızı', hex: '#DE2B2F' },
        turuncu: { ad: 'Turuncu', hex: '#F98A1B' },
        sari: { ad: 'Sarı', hex: '#FFD02B' },
        yesil: { ad: 'Yeşil', hex: '#5CC24A' },
        mavi: { ad: 'Mavi', hex: '#2E86E6' },
        mor: { ad: 'Mor', hex: '#7E3FC4' },
        pembe: { ad: 'Pembe', hex: '#FF8FBE' },
        kahverengi: { ad: 'Kahverengi', hex: '#8B5530' },
        beyaz: { ad: 'Beyaz', hex: '#FFFFFF' },
        acik_sari: { ad: 'Açık sarı', hex: '#FFF0A6' },
        acik_mavi: { ad: 'Açık mavi', hex: '#A9D6FA' },
    };
    const SEKIZ = ['kirmizi', 'turuncu', 'sari', 'yesil', 'mavi', 'mor', 'pembe', 'kahverengi'];
    const ALTI = SEKIZ.slice(0, 6);
    const DORT = ['kirmizi', 'sari', 'yesil', 'mavi'];
    const KUSAK = SEKIZ.slice(0, 7);          // gökkuşağının sırası; kahverengi gökkuşağında yoktur, toprağa gider

    // Rengi tartışmasız nesneler (resmi de en az %80 o renk: tests/renk-eslestirme.spec.js ölçer)
    const NESNELER = {
        kirmizi: ['elma', 'cilek', 'domates'],
        turuncu: ['havuc', 'portakal', 'balkabagi'],
        sari: ['limon', 'muz', 'civciv'],
        yesil: ['yaprak', 'bezelye', 'kurbaga'],
        mavi: ['balina', 'yabanmersini', 'mavikus'],
        mor: ['uzum', 'patlican', 'erik'],
        pembe: ['cicek', 'pamukseker', 'balon'],
        kahverengi: ['findik', 'ayicik', 'kozalak'],
    };
    const NESNE_ADI = {
        elma: 'elma', cilek: 'çilek', domates: 'domates', havuc: 'havuç', portakal: 'portakal', balkabagi: 'balkabağı',
        limon: 'limon', muz: 'muz', civciv: 'civciv', yaprak: 'yaprak', bezelye: 'bezelye', kurbaga: 'kurbağa',
        balina: 'balina', yabanmersini: 'yaban mersini', mavikus: 'kuş', uzum: 'üzüm', patlican: 'patlıcan', erik: 'erik',
        cicek: 'çiçek', pamukseker: 'pamuk helva', balon: 'balon', findik: 'fındık', ayicik: 'ayıcık', kozalak: 'kozalak',
    };

    // Açıktan koyuya (4 ton; 3 tonluk turda ikincisi çıkar). Kırmızı ve sarı yok: açık kırmızı pembeye, koyu sarı kahverengiye kaçar.
    const TONLAR = {
        mavi: ['#BFE0FF', '#6DB1F5', '#2A72CC', '#123A7A'],
        yesil: ['#D9F7CB', '#80D066', '#2F8A35', '#114418'],
        mor: ['#E3CFFA', '#B184E4', '#7B3CBF', '#421873'],
        turuncu: ['#FFDDB3', '#FFAA52', '#E4700F', '#8E3D05'],
        pembe: ['#FFD6E7', '#FF94C0', '#E0407F', '#8E1546'],
        kahverengi: ['#EBD3BB', '#C08A5A', '#7A4522', '#3A1D0B'],
    };
    const TON_SEKLI = ['balon', 'cicek', 'kelebek'];

    const KARISIM = {
        'kirmizi+sari': 'turuncu', 'mavi+sari': 'yesil', 'kirmizi+mavi': 'mor',
        'beyaz+kirmizi': 'pembe', 'beyaz+sari': 'acik_sari', 'beyaz+mavi': 'acik_mavi',
    };
    const karistir = (a, b) => KARISIM[[a, b].sort().join('+')] || null;
    const tarif = (renk) => Object.keys(KARISIM).find((k) => KARISIM[k] === renk).split('+');

    // soz: ekrandaki kısa yönerge · oku: sesli yönerge (okuma bilmeyene)
    const BOLUMLER = [
        { tip: 'bul', ad: 'Aynı rengi bul', renkler: DORT, tur: 8, nesne: 4, dogru: 1 },
        { tip: 'topla', ad: 'Hepsini topla', renkler: ALTI, tur: 6, nesne: 8, dogru: 3 },
        { tip: 'ayir', ad: 'Sepetlere ayır', renkler: SEKIZ, tur: 4, sepet: [2, 2, 3, 3], sayi: [6, 6, 7, 8], tekSefer: true },
        { tip: 'ton', ad: 'Açıktan koyuya', renkler: Object.keys(TONLAR), tur: 6, ton: [3, 3, 3, 3, 4, 4], tekSefer: true },
        { tip: 'karistir', ad: 'Renk karıştır', renkler: ['turuncu', 'yesil', 'mor', 'pembe'], tur: 8 },
        { tip: 'ad', ad: 'Adıyla bul', renkler: SEKIZ, tur: 8, nesne: 6, dogru: 1 },
    ];

    function karma(dizi, rnd) {
        const d = dizi.slice();
        for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
        return d;
    }
    const birisi = (dizi, rnd) => dizi[Math.floor(rnd() * dizi.length)];

    // `tur` uzunluğunda hedef dizisi: önce her renk bir kez, sonra yeni karma; arka arkaya aynı renk gelmez
    function hedefler(renkler, tur, rnd, ilk) {
        const s = [];
        while (s.length < tur) {
            let k = karma(renkler, rnd);
            if (!s.length && ilk) k = [ilk].concat(k.filter((r) => r !== ilk));
            if (k[0] === s[s.length - 1]) k.push(k.shift());
            s.push(...k);
        }
        return s.slice(0, tur);
    }
    // Nesnelerin yerini karıştırır; tek doğrulu soruda doğru yanıt önceki turla aynı yerde durmaz
    function yerlestir(liste, hedef, onceki, rnd) {
        for (;;) {
            const k = karma(liste, rnd), yer = k.findIndex((n) => n.renk === hedef);
            if (yer !== onceki) return { k, yer };
        }
    }
    const nesne = (renk, rnd) => ({ ad: birisi(NESNELER[renk], rnd), renk });

    function sorular(no, rnd) {
        const B = BOLUMLER[no - 1], liste = [];
        let yer = -1;
        if (B.tip === 'bul' || B.tip === 'topla' || B.tip === 'ad') {
            hedefler(B.renkler, B.tur, rnd, no === 1 ? 'kirmizi' : null).forEach((hedef, i) => {
                const diger = karma(B.renkler.filter((r) => r !== hedef), rnd).slice(0, B.nesne - B.dogru);
                // İlk soru hep kırmızı elma: gösteren el en tanıdık nesneyle başlar
                const dogrular = B.dogru === 3 ? NESNELER[hedef].map((ad) => ({ ad, renk: hedef }))
                    : [no === 1 && i === 0 ? { ad: 'elma', renk: hedef } : nesne(hedef, rnd)];
                const y = yerlestir(dogrular.concat(diger.map((r) => nesne(r, rnd))), hedef, B.dogru === 1 ? yer : -1, rnd);
                yer = y.yer;
                liste.push({ tip: B.tip, hedef, nesneler: y.k });
            });
        } else if (B.tip === 'ayir') {
            const ana = karma(DORT, rnd), kalan = karma(SEKIZ.filter((r) => !ana.includes(r)), rnd);
            // İlk iki turda birbirine hiç benzemeyen ana renkler; sonra yenileri: dört turda sekiz rengin hepsi geçer
            const R = [ana.slice(0, 2), ana.slice(2, 4), kalan.slice(0, 3), [kalan[3]].concat(karma(ana, rnd).slice(0, 2))];
            R.forEach((renkler, i) => {
                let n = [];
                renkler.forEach((r) => karma(NESNELER[r], rnd).forEach((ad, k) => n.push({ ad, renk: r, k })));
                while (n.length > B.sayi[i]) { const f = n.filter((x) => x.k === 2); n = n.filter((x) => x !== f[f.length - 1]); }
                liste.push({ tip: 'ayir', sepetler: karma(renkler, rnd), nesneler: karma(n, rnd).map(({ ad, renk }) => ({ ad, renk })) });
            });
        } else if (B.tip === 'ton') {
            const sekil = karma(TON_SEKLI, rnd);
            hedefler(B.renkler, B.tur, rnd, 'mavi').forEach((renk, i) => {
                const T = TONLAR[renk], tonlar = B.ton[i] === 4 ? T.slice() : [T[0], T[2], T[3]];
                let sira;
                do sira = karma(tonlar.map((_, k) => k), rnd); while (sira.every((v, k) => v === k));
                liste.push({ tip: 'ton', hedef: renk, tonlar, sira, sekil: sekil[i % 3] });
            });
        } else {
            const ana = ['kirmizi', 'sari', 'mavi'], ilk = karma(['yesil', 'mor'], rnd);
            const son = hedefler(B.renkler, 4, rnd, birisi(['turuncu', 'yesil', 'mor'], rnd));
            // İlk dört turda tarif görünür (hangi iki boya); beyaz kova pembeyle gelir. Son dört turda çocuk kendisi hatırlar.
            ['turuncu', ...ilk, 'pembe', ...son].forEach((hedef, i) => {
                liste.push({ tip: 'karistir', hedef, kovalar: karma(i < 3 ? ana : ana.concat('beyaz'), rnd), tarif: i < 4 });
            });
        }
        return liste;
    }

    function baslat(no, rnd = Math.random) {
        const B = BOLUMLER[no - 1], liste = sorular(no, rnd);
        const O = { no, B, liste, i: 0, soru: null, dogru: 0, yanlis: 0, bitti: false };

        function ac() {
            const s = O.soru = liste[O.i];
            s.tamam = [];            // bulunan / yerleşen nesneler
            s.sonuk = [];            // bu adımda sönen seçenekler (ton, bul)
            s.sepetSonuk = {};       // ayır: nesne → denenen yanlış sepetler
            s.denenen = {};          // karıştır: yapılan karışımlar
            s.hata = 0;              // bu adımdaki yanlış sayısı
            s.bitti = false;
        }
        const yanlisVar = (s, say = true) => { s.hata++; if (say) O.yanlis++; return say ? 'yanlis' : null; };
        // Sayılan doğru: tekSefer bölümlerinde yalnız ilk denemede bilinen (yoksa karalayan da iki yıldız alır)
        const dogruVar = (s) => { const say = !(B.tekSefer && s.hata); if (say) O.dogru++; s.hata = 0; return say ? 'dogru' : null; };
        const YOK = { sonuc: 'yok', say: null, turBitti: false, parla: [] };

        O.dene = function (h) {
            const s = O.soru;
            if (O.bitti || !s || s.bitti) return YOK;
            if (s.tip === 'ayir') return ayirDene(s, h.n, h.s);
            if (s.tip === 'ton') return tonDene(s, h.n);
            if (s.tip === 'karistir') return karistirDene(s, h.a, h.b);
            const n = s.nesneler[h.n];
            if (!n || s.tamam.includes(h.n) || s.sonuk.includes(h.n)) return YOK;
            if (n.renk !== s.hedef) {
                s.sonuk.push(h.n);
                return { sonuc: 'yanlis', say: yanlisVar(s), turBitti: false, parla: O.dogrular() };
            }
            s.tamam.push(h.n);
            const say = dogruVar(s);
            s.bitti = s.tamam.length === B.dogru;
            return { sonuc: 'dogru', say, turBitti: s.bitti, parla: [] };
        };

        function ayirDene(s, n, k) {
            const o = s.nesneler[n], renk = s.sepetler[k], den = s.sepetSonuk[n] = s.sepetSonuk[n] || [];
            if (!o || !renk || s.tamam.includes(n) || den.includes(k)) return YOK;
            s.hata = den.length;
            if (o.renk !== renk) {
                den.push(k);
                return { sonuc: 'yanlis', say: yanlisVar(s), turBitti: false, parla: O.dogrular(n) };
            }
            s.tamam.push(n);
            const say = dogruVar(s);
            const dolu = s.nesneler.every((x, i) => x.renk !== renk || s.tamam.includes(i));
            s.bitti = s.tamam.length === s.nesneler.length;
            return { sonuc: 'dogru', say, turBitti: s.bitti, parla: [], sepetDoldu: dolu };
        }

        function tonDene(s, n) {
            if (!(n in s.sira) || s.tamam.includes(n) || s.sonuk.includes(n)) return YOK;
            const kalan = s.sira.length - s.tamam.length;
            if (s.sira[n] !== s.tamam.length) {
                s.sonuk.push(n);
                return { sonuc: 'yanlis', say: yanlisVar(s), turBitti: false, parla: O.dogrular() };
            }
            s.tamam.push(n);
            s.sonuk = [];
            const say = kalan > 1 ? dogruVar(s) : null;      // sona kalan tek seçenek bilgi ölçmez
            s.hata = 0;
            s.bitti = s.tamam.length === s.sira.length;
            return { sonuc: 'dogru', say, turBitti: s.bitti, parla: [] };
        }

        function karistirDene(s, a, b) {
            const x = s.kovalar[a], y = s.kovalar[b];
            if (!x || !y || a === b) return YOK;
            const cikan = karistir(x, y);
            if (cikan === s.hedef) { s.bitti = true; return { sonuc: 'dogru', say: dogruVar(s), turBitti: true, parla: [], cikan }; }
            const anahtar = [x, y].sort().join('+'), yeni = !s.denenen[anahtar];
            s.denenen[anahtar] = true;
            return { sonuc: 'yanlis', say: yeni ? yanlisVar(s) : null, turBitti: false, parla: O.dogrular(), cikan };
        }

        // Parlayacak doğrular: ikinci yanlıştan sonra (ya da tek seçenek kalınca). zorla: gösteren el için hemen
        O.dogrular = function (n, zorla) {
            const s = O.soru;
            if (s.tip === 'ayir') {
                const den = s.sepetSonuk[n] || [];
                return zorla || den.length >= Math.min(2, s.sepetler.length - 1) ? [s.sepetler.indexOf(s.nesneler[n].renk)] : [];
            }
            if (!zorla && s.hata < 2) return [];
            if (s.tip === 'ton') return [s.sira.indexOf(s.tamam.length)];
            if (s.tip === 'karistir') return tarif(s.hedef).map((r) => s.kovalar.indexOf(r));
            return s.nesneler.map((x, i) => i).filter((i) => s.nesneler[i].renk === s.hedef && !s.tamam.includes(i));
        };

        O.sonraki = function () {
            if (O.bitti || !O.soru.bitti) return O.soru;
            if (++O.i >= liste.length) { O.bitti = true; O.soru = null; return null; }
            ac();
            return O.soru;
        };

        ac();
        return O;
    }

    return { RENKLER, SEKIZ, KUSAK, NESNELER, NESNE_ADI, TONLAR, TON_SEKLI, KARISIM, BOLUMLER, karistir, tarif, sorular, baslat, karma };
});
