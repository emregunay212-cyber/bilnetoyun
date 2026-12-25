/* global module */
/* ============================================
   DESEN TAMAMLAMA — kurallar (js/games/desen.js sahnesi bunu kullanır)
   --------------------------------------------
   DOM'suz: tarayıcıda window.DesenMotor, Node'da require (tests/desen-motor.mjs).
     const O = DesenMotor.baslat(1);     // bölümün bütün kolyeleri baştan kurulur
     O.soru                              // { tip: 'dizi'|'sarkac'|'boy'|'kur', dizi: [boncuk], bosluk: [yer], secenek: [boncuk], … }
     O.dene(sec, yuva)                   // yuva verilmezse boncuk onu bekleyen boşluğa gider → { sonuc: 'dogru'|'yanlis'|'sonuk'|'yok', say: 'dogru'|'yanlis'|null, turBitti, puanBitti, fark: 'renk'|'sekil'|… }
     O.sonraki()                         // sıradaki soru ya da null (bölüm bitti)
   Boncuk: { s: biçim, r: renk, n: sarkaçtaki sayısı, b: boyu 1-4 }.
   Süre, can, kaybetme yok. Yanlış seçilen söner (öteki boşluğa gerekiyorsa sönmez); ikinci yanlışta (ya da sönene yeniden dokununca) doğrusu parlar.
   Her soruda kural en az iki kez tam görünür: yanıt tektir (test bağımsız bir çözücüyle bakar).
   ============================================ */
'use strict';

(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.DesenMotor = kur();
})(typeof window !== 'undefined' ? window : this, function () {

    const RENKLER = {
        kirmizi: { ad: 'kırmızı', ton: ['#5E0A20', '#B8142F', '#F23A44', '#FF8F86'] },
        turuncu: { ad: 'turuncu', ton: ['#7A2A04', '#D65A0A', '#FF9224', '#FFC987'] },
        sari: { ad: 'sarı', ton: ['#8A5200', '#E09A06', '#FFD236', '#FFF0A0'] },
        yesil: { ad: 'yeşil', ton: ['#0C4A2C', '#1C8F45', '#43CC62', '#A6F2AC'] },
        mavi: { ad: 'mavi', ton: ['#0C3A86', '#1C74D6', '#41AEFF', '#ABE0FF'] },
        mor: { ad: 'mor', ton: ['#41167E', '#7E36CC', '#B777F4', '#E3C4FF'] },
    };
    const SEKILLER = { kure: 'küre', kup: 'küp', yildiz: 'yıldız', kalp: 'kalp', silindir: 'silindir', elmas: 'elmas' };
    const R6 = Object.keys(RENKLER), S6 = Object.keys(SEKILLER);
    // Aynı kuralda yan yana gelmeyen renkler. İkinci liste yalnız rengi farklı boncuk varken de geçerli: renk körü çocuk da ayırır
    const YAKIN = ['kirmizi-turuncu', 'mavi-mor', 'sari-turuncu'];
    const SIKI = YAKIN.concat('kirmizi-yesil', 'turuncu-yesil', 'sari-yesil');
    const cift = (a, b) => [a, b].sort().join('-');
    const yakin = (a, b, liste) => liste.includes(cift(a, b));

    // soz: ekrandaki kısa yönerge · oku: sesli yönerge (okuma bilmeyene)
    const BOLUMLER = [
        { ad: 'Bir o, bir bu', soz: 'Sırada hangisi?', oku: 'Sırada hangi boncuk var? Onu ipe tak.', tur: 5, kural: ['AB', 'AB', 'AB', 'AB', 'AB'], sec: [2, 2, 3, 3, 3] },
        { ad: 'Üçlü kurallar', soz: 'Sırada hangisi?', oku: 'Boncukların kuralını bul. Sırada hangisi var?', tur: 5, kural: ['ABB', 'AAB', 'ABC', 'ABB|AAB', 'ABC'], sec: [3, 3, 3, 3, 3] },
        { ad: 'Ortada eksik', soz: 'Hangisi eksik?', oku: 'Ortada bir boncuk eksik. Hangisi eksik?', tur: 5, orta: true, kural: ['AB', 'ABC', 'ABB', 'ABC', 'AABB'], sec: [3, 4, 4, 4, 4] },
        { ad: 'Renk ve biçim', soz: 'Renge ve biçime bak!', oku: 'Hem renge hem biçime bak. Sırada hangisi var?', tur: 5, ikili: [['AB', 'A'], ['A', 'ABB'], ['AB', 'ABC'], ['ABC', 'AB'], ['AAB|ABB', 'AB']], sec: [3, 3, 4, 4, 4] },
        { ad: 'Büyüyen desen', soz: 'Sırada kaç tane?', oku: 'Her sırada kaç boncuk var? Sıradakini bul.', tur: 5, buyu: ['say', 'boy', 'azal', 'merdiven', 'dag'], sec: [3, 3, 3, 3, 3] },
        { ad: 'Kendi kuralın', soz: 'İki boncuk eksik!', oku: 'İki boncuk eksik. İkisini de bul.', tur: 5, iki: true, kural: ['ABC', 'ABB', 'ABCB', 'AABC', 'ABCB|AABC'], sec: [4, 4, 4, 4, 4], kur: true },
    ];
    const BOY_SOZ = { soz: 'Sırada hangi boy?', oku: 'Boncuklar büyüyor mu, küçülüyor mu? Sıradaki boyu bul.' };
    const KUR_SOZ = { soz: 'Kendi kuralını kur!', oku: 'Şimdi kendi kuralını kur. Üç boncuk seç.' };

    function karma(dizi, rnd) {
        const d = dizi.slice();
        for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
        return d;
    }
    const birisi = (d, rnd) => d[Math.floor(rnd() * d.length)];
    const arasi = (a, b, rnd) => a + Math.floor(rnd() * (b - a + 1));
    const boncuk = (s, r, n = 1, b = 3) => ({ s, r, n, b });
    const anahtar = (x) => `${x.s}/${x.r}/${x.n}/${x.b}`;
    const esit = (a, b) => anahtar(a) === anahtar(b);
    const ad = (x) => RENKLER[x.r].ad + ' ' + SEKILLER[x.s];

    // Birbirine karışmayan n renk
    function renkSec(n, liste, rnd, haric = []) {
        for (;;) {
            const k = karma(R6.filter((r) => !haric.includes(r)), rnd).slice(0, n);
            if (k.every((a, i) => k.every((b, j) => i >= j || !yakin(a, b, liste)))) return k;
        }
    }
    const harfNo = (kural, i) => 'ABC'.indexOf(kural[i % kural.length]);
    const kacAyri = (kural) => new Set(kural).size;

    // Seçenekleri karıştırır; ilk doğru yanıt önceki turla aynı yerde durmaz
    function karistir(secenek, dogru, onceki, rnd) {
        for (;;) {
            const k = karma(secenek, rnd), yer = dogru.map((d) => k.findIndex((x) => esit(x, d)));
            if (yer[0] !== onceki) return { secenek: k, dogru: yer };
        }
    }
    // Kuraldaki boncuklar + (yer kalırsa) biçimi de rengi de başka yabancılar
    function doldur(ayri, sayi, rnd) {
        const L = ayri.slice(), S = karma(S6.filter((s) => !L.some((x) => x.s === s)), rnd), R = karma(R6.filter((r) => !L.some((x) => x.r === r)), rnd);
        while (L.length < sayi) L.push(boncuk(S.pop(), R.pop()));
        return L;
    }

    function diziSor(B, i, onceki, rnd, ilk) {
        const kural = birisi(B.kural[i].split('|'), rnd), p = kural.length, m = kacAyri(kural);
        const R = ilk ? ['kirmizi', 'mavi'] : renkSec(m, YAKIN, rnd), S = ilk ? ['kure', 'kup'] : karma(S6, rnd).slice(0, m);
        const ayri = R.map((r, k) => boncuk(S[k], r));
        let boy, bosluk;
        if (B.orta) {
            boy = { 2: 7, 3: 9, 4: 10 }[p];
            bosluk = [p === 4 ? arasi(4, 5, rnd) : p === 3 ? arasi(3, 5, rnd) : arasi(2, 4, rnd)];
        } else if (B.iki) {
            boy = p === 4 ? 11 : 9;
            // Her sıra harfi yine en az iki kez görünür: iki boşluk aynı sıraya denk gelmez. Yan yana da gelmezler: küçük ekranda dokunma yerleri binerdi
            do bosluk = [arasi(1, boy - 2, rnd), arasi(1, boy - 1, rnd)].sort((a, b) => a - b);
            while (bosluk[1] - bosluk[0] < 2 || bosluk[0] % p === bosluk[1] % p || bosluk.some((y) => p === 4 && y % p === 3));
        } else {
            const gorunen = ilk ? 4 : 2 * p + arasi(p === 2 ? 1 : 0, p === 2 ? 2 : p - 1, rnd);
            boy = gorunen + 1; bosluk = [gorunen];
        }
        const dizi = Array.from({ length: boy }, (_, k) => ayri[harfNo(kural, k)]);
        const k = karistir(doldur(ayri, Math.max(m, B.sec[i]), rnd), bosluk.map((y) => dizi[y]), ilk ? 1 : onceki, rnd);
        return { tip: 'dizi', kural, p, dizi, bosluk, nota: dizi.map((_, y) => harfNo(kural, y)), ...k };
    }

    // Renk bir kurala, biçim başka kurala uyar; seçeneklerde yarı doğrular vardır
    function ikiliSor(B, i, onceki, rnd) {
        const [KR, KS] = B.ikili[i].map((k) => birisi(k.split('|'), rnd));
        const p = Math.max(KR.length, KS.length), m = kacAyri(KR), n = kacAyri(KS);
        const R = renkSec(Math.max(2, m), SIKI, rnd);
        let S;                                          // küre ile küpün dış çizgisi en yakın çifttir: yalnız biçimin ayırdığı bu bölümde yan yana gelmezler
        do S = karma(S6, rnd); while (['kure', 'kup'].every((s) => S.slice(0, Math.max(2, n)).includes(s)));
        const ver = (k) => boncuk(S[harfNo(KS, k)], R[harfNo(KR, k)]);
        const gorunen = Math.max(2 * p, 5) + arasi(0, p === 3 ? 2 : 1, rnd);
        const dizi = Array.from({ length: gorunen + 1 }, (_, k) => ver(k)), d = dizi[gorunen];
        const r2 = birisi(R.filter((r) => r !== d.r), rnd), sL = (n > 1 ? S.slice(0, n) : S.slice(0, 2)).filter((s) => s !== d.s), s2 = birisi(sL, rnd);
        const L = [d, boncuk(d.s, r2), boncuk(s2, d.r), boncuk(s2, r2)].slice(0, B.sec[i]);
        return { tip: 'dizi', kural: KR + '/' + KS, renkKural: KR, sekilKural: KS, p, dizi, bosluk: [gorunen], nota: dizi.map((_, y) => harfNo(KS.length >= KR.length ? KS : KR, y)), ...karistir(L, [d], onceki, rnd) };
    }

    // Büyüyen desen: iplerden sarkan boncuklar 1, 2, 3 … (en çok 4: her ekranda sayılır), merdiven 1-2-3-1-2-3, dağ 1-2-3-2-1 ya da aynı boncuğun boyu büyür
    function buyuSor(B, i, onceki, rnd, sonRenk) {
        const tur = B.buyu[i], r = birisi(R6.filter((x) => x !== sonRenk), rnd), s = birisi(S6, rnd);
        const N = { say: [1, 2, 3, 4], azal: [4, 3, 2, 1], dag: birisi([[1, 2, 3, 2, 1, 2, 3, 2, 1], [2, 3, 2, 1, 2, 3, 2, 1, 2], [3, 2, 1, 2, 3, 2, 1, 2, 3]], rnd), merdiven: birisi([[1, 2, 3, 1, 2, 3, 1], [1, 2, 3, 1, 2, 3, 1, 2]], rnd), boy: birisi([[1, 2, 3, 4], [4, 3, 2, 1]], rnd) }[tur];
        const p = { merdiven: 3, dag: 4 }[tur] || 0;
        const x = (v) => (tur === 'boy' ? boncuk(s, r, 1, v) : boncuk(s, r, v, 3));
        const d = N[N.length - 1], onceN = N[N.length - 2], yon = N[1] > N[0] ? 1 : -1;
        // Yanlışlar: bir önceki kadar (çocuğun en sık yanılgısı) ve bir fazlası/eksiği
        const Y = p ? [1, 2, 3].filter((v) => v !== d) : [...new Set([onceN, d + yon, onceN - yon])].filter((v) => v >= 1 && v <= 4 && v !== d).slice(0, 2);
        const dizi = N.map(x);
        return { tip: tur === 'boy' ? 'boy' : 'sarkac', kural: tur, p, adim: p ? 0 : yon, dizi, bosluk: [N.length - 1], nota: N.map((v) => (v - 1) % 3), ...karistir([d, ...Y].map(x), [x(d)], onceki, rnd) };
    }

    function sorular(no, rnd) {
        const B = BOLUMLER[no - 1], liste = [];
        let yer = -1, renk = null, once = '';
        for (let i = 0; i < B.tur; i++) {
            let s, imza;
            do {
                s = B.ikili ? ikiliSor(B, i, yer, rnd) : B.buyu ? buyuSor(B, i, yer, rnd, renk) : diziSor(B, i, yer, rnd, no === 1 && i === 0);
                imza = s.dizi.slice(0, 3).map(anahtar).join();
            } while (imza === once || (i && !B.buyu && s.dizi[0].r === liste[i - 1].dizi[0].r));      // arka arkaya aynı kolye gelmez
            once = imza; yer = s.dogru[0]; renk = s.dizi[0].r;
            Object.assign(s, { soz: s.tip === 'boy' ? BOY_SOZ.soz : B.soz, oku: s.tip === 'boy' ? BOY_SOZ.oku : B.oku });
            liste.push(s);
        }
        // Armağan: çocuk üç boncukla kendi kuralını kurar, Panda o kolyeyi takar. Doğrusu yanlışı yoktur, puana girmez
        if (B.kur) {
            const R = karma(R6, rnd);
            liste.push({ tip: 'kur', armagan: true, p: 3, birim: [], dizi: [], bosluk: [], dogru: [], nota: [], secenek: karma(S6, rnd).map((s, k) => boncuk(s, R[k])), ...KUR_SOZ });
        }
        return liste;
    }

    const KUR_BOY = 9;
    function baslat(no, rnd = Math.random) {
        const B = BOLUMLER[no - 1], liste = sorular(no, rnd), O = { no, B, liste, i: 0, soru: null, dogru: 0, yanlis: 0, bitti: false };
        const YOK = { sonuc: 'yok', say: null, turBitti: false, puanBitti: false };

        function ac() {
            const s = O.soru = liste[O.i];
            s.yuva = s.bosluk.map((yer) => ({ yer, sonuk: [], hata: 0, inat: 0, tamam: false }));
            s.aktif = 0;
            s.bitti = false;
        }
        // Boş yuvalardan hangisi doldurulacak (iki boşluklu soruda çocuk değiştirebilir)
        O.sec = function (k) { const y = O.soru && O.soru.yuva[k]; if (!y || y.tamam) return false; O.soru.aktif = k; return true; };

        // Bu boncuğu bekleyen açık yuva (yoksa -1)
        const bekleyen = O.bekleyen = (n) => O.soru.yuva.findIndex((q, i) => !q.tamam && O.soru.dogru[i] === n);

        O.dene = function (n, k) {
            const s = O.soru;
            if (O.bitti || !s || s.bitti) return YOK;
            const x = s.secenek[n];
            if (!x) return YOK;
            if (s.tip === 'kur') return kurDene(s, n);
            if (k !== undefined && !O.sec(k)) return YOK;
            // Yönerge sıra söylemez: dokunulan boncuk öteki boşluğunsa oraya takılır
            if (k === undefined && s.dogru[s.aktif] !== n && bekleyen(n) >= 0) s.aktif = bekleyen(n);
            const y = s.yuva[s.aktif], d = s.dizi[y.yer], no2 = s.aktif;
            if (y.sonuk.includes(n)) { y.inat++; return { ...YOK, sonuc: 'sonuk', yuva: no2 }; }
            if (!esit(x, d)) {
                // Dokunulan boncuk hiçbir boşluğun değildir: ötekinde de sönük kalır, bir daha yanlış saydırmaz
                s.yuva.forEach((q) => { if (q === y || (k === undefined && !q.sonuk.includes(n))) q.sonuk.push(n); });
                y.hata++; O.yanlis++;
                const fark = x.r !== d.r && x.s === d.s ? 'renk' : x.s !== d.s && x.r === d.r ? 'sekil' : 'ikisi';
                return { ...YOK, sonuc: 'yanlis', say: 'yanlis', yuva: no2, fark };
            }
            y.tamam = true;
            // Yalnız ilk denemede bilinen sayılır: deneye deneye bulan çocuk ilerler ama üç yıldız almaz
            const say = y.hata ? null : 'dogru';
            if (say) O.dogru++;
            s.bitti = s.yuva.every((q) => q.tamam);
            if (!s.bitti) s.aktif = s.yuva.findIndex((q) => !q.tamam);
            return { sonuc: 'dogru', say, yuva: no2, turBitti: s.bitti, puanBitti: s.bitti && !liste.slice(O.i + 1).some((q) => !q.armagan) };
        };
        // Soluk duracak seçenek: etkin yuvada yanlış bulunan. Öteki boşluğa gereken boncuk sönmez
        O.sonukMu = (n) => (O.soru.tip === 'kur' ? O.kurOlmaz(n) : O.soru.yuva[O.soru.aktif].sonuk.includes(n) && bekleyen(n) < 0);
        // Üçüncü boncuk ilk ikisiyle aynı olamaz: kural en az iki çeşit boncuk ister
        O.kurOlmaz = (n) => { const b = O.soru.birim; return b.length === 2 && b[0] === b[1] && b[0] === n; };
        function kurDene(s, n) {
            if (O.kurOlmaz(n)) return { ...YOK, sonuc: 'sonuk' };
            s.birim.push(n);
            s.dizi.push(s.secenek[n]);
            if (s.birim.length === 3) {
                const ayri = [...new Set(s.birim)];
                s.dizi = Array.from({ length: KUR_BOY }, (_, i) => s.secenek[s.birim[i % 3]]);
                s.nota = s.dizi.map((_, i) => ayri.indexOf(s.birim[i % 3]));
                s.bitti = true;
            }
            return { sonuc: 'dogru', say: null, turBitti: s.bitti, puanBitti: false };
        }

        // Parlayacak doğru: ikinci yanlıştan, sönene yeniden dokunuştan sonra ya da tek seçenek kalınca. zorla: gösteren el için hemen
        O.parlayan = function (zorla) {
            const s = O.soru, y = s && s.yuva[s.aktif];
            if (!y || y.tamam) return -1;
            return zorla || y.hata >= Math.min(2, s.secenek.length - 1) || y.inat > 0 ? s.dogru[s.aktif] : -1;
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

    return { RENKLER, SEKILLER, YAKIN, SIKI, BOLUMLER, KUR_BOY, sorular, baslat, karma, esit, anahtar, ad, yakin };
});
