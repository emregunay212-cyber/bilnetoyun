/* ============================================
   Vinç Ustası — 6 proje × 4 iş
   --------------------------------------------
   Proje: { ad, kolon: sütun türleri (P palet, B yapı yeri), hazir: baştan duran parçalar, isler }
   İş:    { bas: vincin sütunu, palet: { sütun: [alttan üste parçalar] }, ekle: { sütun: [alttan üste] }, yuva, blok: kullanılabilen bloklar,
            cozum: kayıtlı çözüm (3 yıldızın blok sayısı budur), soz: işin tek cümlesi,
            ipucu: [yön (düşündüren soru), yaklaştırma]; ikisi de çözümü söylemez, motor testi bakar,
            enAz: Tekrarla ile kayıtlı çözümden kısası varsa onun blok sayısı ("en kısa yoldan" sözü buna bakar) }
   Bir projenin işleri aynı yapıyı büyütür: her iş, öncekilerin bittiği hâlden başlar.
   Yeni iş yazınca `node tests/lego-macerasi-motor.mjs` çalıştır: çözüm yuvaya sığıyor mu, tekrarsız en kısadan uzun mu, bakar.
     VincIsler.PROJELER · VincIsler.kur(proje, is) → motorun `is` nesnesi (sayılar 1'den başlar)
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.VincIsler = kur();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /** Parça adları: hata cümlelerinde geçer ("Sırada kapı var, kancada pencere var."). */
    const PARCA = {
        duvar: 'kırmızı tuğla', kapi: 'kapı', pencere: 'pencere', cati_sol: 'sol çatı', cati_sag: 'sağ çatı',
        ayak: 'köprü ayağı', kemer_sol: 'sol kemer', kemer_sag: 'sağ kemer', kilit: 'orta taş', korkuluk: 'korkuluk', iskele: 'iskele',
        halka_k: 'kırmızı halka', halka_b: 'beyaz halka', fener: 'ışık odası', kubbe: 'kubbe', kapi_m: 'mavi kapı', cati_tepe: 'sivri çatı',
        teker: 'tekerlek', yuk_y: 'yeşil yük', yuk_s: 'sarı yük', yuk_m: 'mavi yük', kazan: 'kazan', kabin_t: 'kabin', cati_t: 'kabin çatısı', baca: 'baca',
        kule: 'düz taş', kule_p: 'pencereli taş', kulah: 'külah', kale_kapi: 'kale kapısı', mazgal: 'mazgal', tahta: 'tahta kasa',
        kanat_sol: 'sol kanat', kanat_sag: 'sağ kanat', motor: 'motor', govde: 'gövde', govde_p: 'pencereli gövde', govde_s: 'şeritli gövde', burun: 'burun', yan_burun: 'küçük burun',
    };

    const PROJELER = [
        {
            ad: 'Kulübe', kolon: 'PPBB',
            isler: [
                { bas: 1, palet: { 1: ['duvar'] }, ekle: { 3: ['duvar'] }, yuva: 6, blok: 'RAB', cozum: 'ARRB',
                  soz: 'Tuğlayı al, iki adım sağa götür, bırak.', ipucu: ['Kanca şu an boş. Vinç ilk ne yapmalı?', 'Önce tuğlayı al. Yeri kesik çizgili kutu.'] },
                { bas: 1, palet: { 0: ['kapi'] }, ekle: { 2: ['kapi'] }, yuva: 7, blok: 'LRAB', cozum: 'LARRB',
                  soz: 'Kapı solda kaldı. Vinci önce ona götür.', ipucu: ['Kapı vincin altında değil. Nerede duruyor?', 'Kapı bir adım solda. Önce oraya git.'] },
                { bas: 1, palet: { 1: ['pencere', 'pencere'] }, ekle: { 2: ['pencere'], 3: ['pencere'] }, yuva: 11, blok: 'LRAB', cozum: 'ARBLARRB',
                  soz: 'İki pencere var. Birini koy, geri dön, ötekini al.', ipucu: ['Kanca bir seferde tek parça taşır.', 'İlk pencereyi bir adım sağa koy, sonra geri dön.'] },
                { bas: 0, palet: { 0: ['cati_sol'], 1: ['cati_sag'] }, ekle: { 2: ['cati_sol'], 3: ['cati_sag'] }, yuva: 12, blok: 'LRAB', cozum: 'ARRBLARRB',
                  soz: 'Çatının iki yarısını tak, kulübe bitsin.', ipucu: ['Çatının hangi yarısı hangi yana takılacak?', 'Sol çatı iki adım gidecek. Sağ çatı da öyle.'] },
            ],
        },
        {
            ad: 'Köprü', kolon: 'PBBBP', hazir: { 2: ['iskele'] },
            isler: [
                { bas: 0, palet: { 0: ['ayak'], 4: ['ayak'] }, ekle: { 1: ['ayak'], 3: ['ayak'] }, yuva: 11, blok: 'LRAB', cozum: 'ARBRRRALB',
                  soz: 'Köprünün iki ayağını suyun iki yanına dik.', ipucu: ['İki ayak iki ayrı yerde. Her biri nereye yakın?', 'Soldaki ayak hemen yanına, sağdaki ayak kendi yanına.'] },
                { bas: 0, palet: { 0: ['kemer_sag', 'kemer_sol'] }, ekle: { 1: ['kemer_sol'], 3: ['kemer_sag'] }, yuva: 11, blok: 'LRAB', cozum: 'ARBLARRRB',
                  soz: 'Üstte hangi kemer var? Önce o gidecek.', ipucu: ['Kanca hep en üsttekini alır. Üstte ne var?', 'Üstte sol kemer var, yeri hemen yanda. Sonra geri dön.'] },
                { bas: 3, palet: { 0: ['korkuluk'], 4: ['kilit'] }, ekle: { 2: ['kilit', 'korkuluk'] }, yuva: 13, blok: 'LRAB', cozum: 'RALLBLLARRB',
                  soz: 'Ortaya iki parça gelecek. Hangisi altta?', ipucu: ['Üstteki parça, alttaki konmadan konamaz.', 'Alttaki önce konur: orta taş sağda duruyor.'] },
                { bas: 4, palet: { 4: ['korkuluk', 'korkuluk'] }, ekle: { 1: ['korkuluk'], 3: ['korkuluk'] }, yuva: 11, blok: 'LRAB', cozum: 'ALBRALLLB',
                  soz: 'Korkulukları tak, kimse suya düşmesin.', ipucu: ['İki korkuluk aynı. Peki yolları da aynı mı?', 'Birini yakına koy, geri dön, ötekini uzağa götür.'] },
            ],
        },
        {
            ad: 'Deniz Feneri', kolon: 'PPBBP',
            isler: [
                { bas: 1, palet: { 1: ['halka_b', 'halka_k'] }, ekle: { 2: ['halka_k', 'halka_b'] }, yuva: 9, blok: 'LRAB', cozum: 'ARBLARB',
                  soz: 'Üst üste koy. Üstten alınan, alta gider.', ipucu: ['Önce alttaki halka konur. Hangi renk olmalı?', 'Kırmızı üstte: önce o alınır, alta o konur.'] },
                { bas: 0, palet: { 0: ['halka_k', 'halka_b'], 1: ['halka_b', 'halka_k'] }, ekle: { 2: ['halka_k', 'halka_b'] }, yuva: 10, blok: 'LRAB', cozum: 'RARBLARB',
                  soz: 'İki yığın var. Doğru sırada olan hangisi?', ipucu: ['Fenerde sıradaki halka ne renk?', 'Önce kırmızı lazım. Üstünde kırmızı olan yığına git.'] },
                { bas: 4, palet: { 4: ['fener', 'kapi_m'] }, ekle: { 2: ['fener'], 3: ['kapi_m'] }, yuva: 10, blok: 'LRAB', cozum: 'ALBRALLB',
                  soz: 'Kapı bekçinin evine, ışık odası fenere.', ipucu: ['Yığının üstünde hangi parça var? O nereye ait?', 'Üstte mavi kapı var, evi bir adım solda. Sonra geri dön.'] },
                { bas: 2, palet: { 1: ['kubbe', 'cati_tepe'] }, ekle: { 2: ['kubbe'], 3: ['cati_tepe'] }, yuva: 12, blok: 'LRAB', cozum: 'LARRBLLARB',
                  soz: 'Son iki parça: evin çatısı ve fenerin kubbesi.', ipucu: ['Vinç yığının üstünde değil. Yığın nerede?', 'Yığının üstünde çatı var. Çatı eve gider.'] },
            ],
        },
        {
            ad: 'Tren', kolon: 'PBBBBP', hazir: { 1: ['teker'], 2: ['teker'], 3: ['teker'], 4: ['teker'] },
            isler: [
                { bas: 0, palet: { 0: ['yuk_m', 'yuk_s', 'yuk_y'] }, ekle: { 1: ['yuk_y', 'yuk_s', 'yuk_m'] }, yuva: 8, blok: 'LRABT', cozum: 'T3(ARBL)',
                  soz: 'Üç yük, hep aynı iş. Tekrarla bloğunu dene.', ipucu: ['Önce tek bir yükün işini düşün. Öteki farklı mı?', 'Tekrarla’nın içine bir yükün işini yaz, palete de dön.'] },
                { bas: 0, palet: { 0: ['kazan'] }, ekle: { 4: ['kazan'] }, yuva: 5, blok: 'LRABT', cozum: 'AT4(R)B',
                  soz: 'Kazan çok uzağa gidecek ama yer az.', ipucu: ['Okları tek tek koyarsan yer yetmez. Ne yapabilirsin?', 'Tekrarla’nın içine yalnız ok koy. Kaç adım var, say.'] },
                { bas: 5, palet: { 5: ['cati_t', 'kabin_t'] }, ekle: { 3: ['kabin_t', 'cati_t'] }, yuva: 9, blok: 'LRABT', cozum: 'T2(ALLBRR)',
                  soz: 'Kabin ve çatısı aynı yoldan gidiyor.', ipucu: ['Önce bir parçanın işini yaz. Öteki de aynı yoldan mı?', 'Parçayı koyunca vinç yeniden paletin üstüne dönmeli.'] },
                { bas: 5, palet: { 0: ['yuk_m', 'yuk_s', 'yuk_y'], 5: ['baca'] }, ekle: { 2: ['yuk_y', 'yuk_s', 'yuk_m'], 4: ['baca'] }, yuva: 14, blok: 'LRABT', cozum: 'ALBT4(L)T3(ARRBLL)',
                  soz: 'Bacayı tak, sonra ikinci vagonu doldur.', ipucu: ['Vinç şu an hangi parçanın üstünde? Oradan başla.', 'Önce baca. Uzun yola ayrı, yüklere ayrı Tekrarla koy.'] },
            ],
        },
        {
            ad: 'Şato', kolon: 'PBBBPP',
            isler: [
                { bas: 5, palet: { 5: ['kule', 'tahta'] }, ekle: { 3: ['kule'] }, yuva: 10, blok: 'LRABT', cozum: 'ALBRALLB', enAz: 7,
                  soz: 'Kasa yolu kapatıyor. Onu boş palete koy.', ipucu: ['Kasa planda yok. Onu nereye koyabilirsin?', 'Yandaki palet boş: kasa orada dursun, taş açılsın.'] },
                { bas: 5, palet: { 5: ['kule_p', 'kulah'] }, ekle: { 3: ['kule_p', 'kulah'] }, yuva: 14, blok: 'LRABT', cozum: 'ALBRALLBRALB', enAz: 8,
                  soz: 'Külah üstte ama en son takılacak. Kenara koy.', ipucu: ['Külah en son lazım ama en üstte. Ne yapmalı?', 'Külah yandaki palette beklesin. Önce taşı yerine koy.'] },
                { bas: 0, palet: { 0: ['kulah', 'kule_p', 'kule'] }, ekle: { 1: ['kule', 'kule_p', 'kulah'] }, yuva: 7, blok: 'LRABT', cozum: 'T3(ARBL)',
                  soz: 'Öteki kule tam sırasında. Tekrarla yeter.', ipucu: ['Bir parçanın işini düşün. Ötekiler farklı mı?', 'Tekrarla’nın içine bir parçanın işini yaz. Kaç parça var?'] },
                { bas: 5, palet: { 5: ['kale_kapi', 'mazgal'] }, ekle: { 2: ['kale_kapi', 'mazgal'] }, yuva: 14, blok: 'LRABT', cozum: 'T2(ALBR)LT2(ALLBRR)',
                  soz: 'Yığını yan palete aktar: sırası tersine döner!', ipucu: ['Planda altta hangi parça var? Yığında o nerede?', 'Önce ikisini de yandaki palete taşı: kapı üste çıkar.'] },
            ],
        },
        {
            ad: 'Roket', kolon: 'PPPBBBP',
            isler: [
                { bas: 0, palet: { 0: ['kanat_sol'], 1: ['motor'], 2: ['kanat_sag'] }, ekle: { 3: ['kanat_sol'], 4: ['motor'], 5: ['kanat_sag'] }, yuva: 10, blok: 'LRABT', cozum: 'T3(ARRRBLL)',
                  soz: 'Üç parça da üç adım gidecek. Tek tekrar yeter.', ipucu: ['Üç parçanın yolu da aynı. Aralarında ne yapmalı?', 'Parçayı koyunca iki adım sola dön: sıradaki orada.'] },
                { bas: 2, palet: { 2: ['govde_p', 'govde'] }, ekle: { 4: ['govde', 'govde_p'] }, yuva: 9, blok: 'LRABT', cozum: 'T2(ARRBLL)',
                  soz: 'Gövde yükseliyor. Yol iki adım.', ipucu: ['Önce bir parçanın işini yaz. Öteki de aynı yoldan mı?', 'Gövdeyi koyunca paletin üstüne geri dön.'] },
                { bas: 1, palet: { 1: ['govde_s', 'burun'] }, ekle: { 4: ['govde_s', 'burun'] }, yuva: 14, blok: 'LRABT', cozum: 'T2(ARBL)RT2(ARRBLL)',
                  soz: 'Burun en son takılır. Yığını önce tersine çevir.', ipucu: ['Burun en son lazım ama yığının üstünde.', 'İkisini de yandaki palete taşı, sonra rokete.'] },
                { bas: 0, palet: { 0: ['yan_burun', 'yan_burun'] }, ekle: { 3: ['yan_burun'], 5: ['yan_burun'] }, yuva: 12, blok: 'LRABT', cozum: 'AT3(R)BT3(L)AT5(R)B',
                  soz: 'Son iki parça! Biri üç, biri beş adım uzakta.', ipucu: ['Biri yakına, biri uzağa. Adımları sayabilir misin?', 'Gidiş, dönüş, uzun yol: her birine ayrı Tekrarla.'] },
            ],
        },
    ];

    /** Projenin `is` numaralı işi başlarken yapıda duranlar (is = 5: yapının tamamı). */
    function yapi(proje, is) {
        const P = PROJELER[proje - 1];
        const y = [...P.kolon].map((_, i) => ((P.hazir || {})[i] || []).slice());
        P.isler.slice(0, is - 1).forEach((o) => { for (const k in o.ekle) y[k].push(...o.ekle[k]); });
        return y;
    }

    function kur(proje, is) {
        const P = PROJELER[proje - 1], o = P.isler[is - 1], sutun = [...P.kolon], once = yapi(proje, is), sonra = yapi(proje, is + 1);
        return {
            ...o, proje, no: is, ad: P.ad, sutun,
            yigin: sutun.map((t, i) => (t === 'B' ? once[i] : (o.palet[i] || []).slice())),
            plan: sutun.map((t, i) => (t === 'B' ? sonra[i] : [])), tam: yapi(proje, 5),
        };
    }

    /** Hatanın çocuk dilindeki cümlesi; Tekrarla'nın içindeyse kaçıncı turda olduğu da yazar. Cümledeki her söz planla sınanır (motor testi). */
    function neden(n, b, tur) {
        const c = cumle(n, b || {});
        return tur ? tur + '. turda: ' + c[0].toLocaleLowerCase('tr') + c.slice(1) : c;
    }
    const YER = { kondu: 'Buranın parçası kondu.', sonra: 'Burası için erken.', bitti: 'Burası bitti.' };
    function cumle(n, b) {
        const ad = (k) => PARCA[k] || 'parça';
        switch (n) {
            case 'sol_uc': return 'Ray burada bitiyor, vinç daha sola gidemez.';
            case 'sag_uc': return 'Ray burada bitiyor, vinç daha sağa gidemez.';
            case 'kanca_dolu': return 'Kancada zaten ' + ad(b.parca) + ' var. Önce onu bırak.';
            case 'kanca_bos': return 'Kanca boştu, bırakacak parça yok.';
            case 'alinacak_yok': return 'Burada alınacak parça yok.';
            case 'sabit': return 'Bu parça yerine oturdu, artık alınmaz.';
            case 'yer_yok': return (YER[b.yer] || YER.sonra) + (b.uyar || !b.gerek ? ' Kesik çizgili yere koy.' : ' Önce ' + b.gerek.map(ad).join(' ya da ') + ' konacak.');
            case 'yanlis_parca': return 'Buraya ' + ad(b.beklenen) + ' gelecek. Kancada ' + ad(b.parca) + ' var.';
            case 'palet_dolu': return 'Bu palet doldu, buraya sığmaz.';
            case 'havada': return 'Komutlar bitti ama ' + ad(b.parca) + ' hâlâ kancada.';
            case 'eksik': return 'Komutlar bitti, kesik çizgili ' + b.eksik + ' yer boş kaldı.';
            case 'bos_program': return 'Önce aşağıdan komut seç.';
        }
        return 'Bir şey ters gitti, yeniden dene.';
    }

    /** İş bitince söylenen söz. "En kısa" yalnız gerçekten en kısaysa denir. */
    function ovgu(is, blok) {
        const hedef = blokSay(is.cozum), enAz = is.enAz || hedef;
        if (blok <= enAz) return 'En kısa yoldan yaptın: ' + blok + ' blok!';
        if (blok <= hedef) return 'Üç yıldız! ' + blok + ' blok. Tekrarla ile daha kısası da var.';
        return blok + ' blokla yaptın. 3 yıldız için ' + hedef + ' blok yeter.';
    }
    /** Yazılı çözümün blok sayısı: 'AT4(R)B' → 4 */
    const blokSay = (c) => c.replace(/[^LRABT]/g, '').length;

    return { PROJELER, PARCA, kur, yapi, neden, ovgu };
});
