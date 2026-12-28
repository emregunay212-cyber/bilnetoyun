/* ============================================
   SAYILARLA BOYAMA (Mozaik Avlusu) — kural kodu (DOM yok; tarayıcıda window.SayilarlaBoyamaMotor, Node'da require)
   --------------------------------------------
   12 resim, bölgeler, yuvada yazan (rakam, zar noktası, onluk kart, işlem), parmak çizgileri, yıldız, kayıt biçimi, ekran yerleşimi.
   Çizim ve dokunma: js/games/sayilarla-boyama.js · testi: tests/sayilarla-boyama-motor.mjs

   Bölge = yan yana (üst, alt, sol, sağ) aynı numaralı yuvalar; hepsinde aynı yazı durur. Bir çizgi yalnız başladığı bölgeyi döşer.
   Yeni resim kuralı (test ölçer): en az 8 bölge, bölge en çok 12 taş, her numara en az 4 taş ve en çok %45, iki renk arası
   CIEDE2000 en az 25. Bu ölçüler görünüş için değil: bölge azalırsa numaraya bakmadan karalayan üç yıldız almaya başlar.
   ============================================ */
'use strict';

/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.SayilarlaBoyamaMotor = kur();
})(typeof window !== 'undefined' ? window : this, function () {
    const NAR = '#BF3238', TURUNCU = '#EA6F28', SARI = '#F2BE35', YESIL = '#4E9A4B', MAVI = '#2F6FC4', TURKUAZ = '#2FA39A', PEMBE = '#F4A3B5',
        KAHVE = '#6E4326', GECE = '#2B2E44', MOR = '#8A5BB5', GOK = '#8CC7E8', ZEYTIN = '#7E9238', KOYU_NAR = '#B92C3A', PORTAKAL = '#EE7A30', BAL = '#F6CB4E';

    // Haritada 1 = `ilk` numara, 2 = ilk + 1 …, nokta = hazır krem taş. yazi: rakam · nokta (yarısı zar) · kart (yarısı onluk kart) · topla · karisik
    const RESIM = [
        { ad: 'kalp', isim: 'Kalp', yer: 'havuz', bant: '1-3', ilk: 1, yazi: 'rakam', parla: true, renk: [NAR, PEMBE, SARI],
            harita: ['.11.11.', '1112111', '2222222', '3331333', '.31113.', '..222..', '...3...'] },
        { ad: 'yildiz', isim: 'Yıldız', yer: 'havuz', bant: '1-3', ilk: 1, yazi: 'rakam', renk: [SARI, PORTAKAL, KOYU_NAR],
            harita: ['....1....', '...111...', '...222...', '111232111', '.1233321.', '..23332..', '..23332..', '.122.221.', '.11...11.'] },
        { ad: 'elma', isim: 'Elma', yer: 'havuz', bant: '1-3', ilk: 1, yazi: 'nokta', renk: [NAR, YESIL, SARI],
            harita: ['....2.22.', '....222..', '.111.111.', '113313311', '133313331', '133222331', '133313331', '.1331331.', '..11.11..'] },
        { ad: 'balik', isim: 'Balık', yer: 'cesme', bant: '1-5', ilk: 1, yazi: 'rakam', renk: [TURUNCU, SARI, MAVI, TURKUAZ, GECE],
            harita: ['...333....', '..1422...5', '.114224.35', '1514224433', '1114224433', '.114224.35', '..1422...5', '...333....'] },
        { ad: 'cicek', isim: 'Çiçek', yer: 'cesme', bant: '1-5', ilk: 1, yazi: 'nokta', renk: [PEMBE, MOR, SARI, YESIL, TURUNCU],
            harita: ['....11....', '.22111122.', '.22233222.', '.11133111.', '.11222211.', '....22....', '.44.44.44.', '..444444..', '..555555..', '...5555...'] },
        { ad: 'kelebek', isim: 'Kelebek', yer: 'cesme', bant: '1-5', ilk: 1, yazi: 'nokta', renk: [MOR, SARI, TURUNCU, TURKUAZ, GECE],
            harita: ['...5...5...', '.11.5.5.11.', '1111.5.1111', '12211511221', '12211511221', '..3335333..', '..3335333..', '.344353443.', '.3443.3443.', '..33...33..'] },
        { ad: 'yelkenli', isim: 'Yelkenli', yer: 'duvar', bant: '6-10', ilk: 6, yazi: 'rakam', renk: [SARI, NAR, GECE, MAVI, TURKUAZ],
            harita: ['.....3.....', '....132....', '...11322...', '...113555..', '..1113222..', '.111132222.', '.....3.....', '22222222222', '.333333333.', '44455444554', '55444554444'] },
        { ad: 'ordek', isim: 'Ördek', yer: 'duvar', bant: '6-10', ilk: 6, yazi: 'kart', renk: [YESIL, SARI, KAHVE, GOK, MAVI],
            harita: ['..111.......', '.113111.....', '221111......', '22.........3', '..3333...333', '.33344444433', '.3334555544.', '..33455544..', '............', '555..555..55', '.5555..5555.'] },
        { ad: 'kedi', isim: 'Kedi', yer: 'duvar', bant: '6-10', ilk: 6, yazi: 'kart', renk: [TURUNCU, KAHVE, YESIL, PEMBE, SARI],
            harita: ['.1........1.', '111......111', '141222222141', '211155551112', '223355553322', '553355553355', '221......122', '111..44..111', '221..22..122', '.111....111.', '....1111....'] },
        { ad: 'nar', isim: 'Nar', yer: 'yol', bant: '+', ilk: 3, yazi: 'topla', renk: [KOYU_NAR, PEMBE, BAL, YESIL, PORTAKAL],
            harita: ['...5.55.5.44', '....5555.44.', '...115511...', '..11333311..', '.1122332211.', '.1222332221.', '.1333223331.', '.1222332221.', '.5522332255.', '..55333355..', '....5555....'] },
        { ad: 'baykus', isim: 'Baykuş', yer: 'yol', bant: '+', ilk: 6, yazi: 'topla', renk: [KAHVE, SARI, GECE, TURUNCU, TURKUAZ],
            harita: ['1..........1', '11..1111..11', '122211112221', '123321123321', '123321123321', '122214412221', '551114411155', '555112211555', '555222222555', '.5511111155.', '...44..44...'] },
        { ad: 'sarmal', isim: 'Sarmal', yer: 'yol', bant: '+ −', ilk: 4, yazi: 'karisik', renk: [ZEYTIN, NAR, SARI, MAVI, PEMBE],
            harita: ['......2222..', '.....222444.', '4.4.22333444', '1.1.23355344', '111.23555344', '111.23555344', '.11.44335522', '.33.44433222', '.33314422222', '.11111111111', '.33333333333'] },
    ].map((r, i) => Object.assign(r, { no: i + 1 }));

    const KISA_BASIS = 700, UZUN_BAGIS = 2, YABANCI = 3, DURMA = 8000, CIZIYOR = 1000; // ms: bundan uzun basış yavaş basıştır · resim başına bu kadar yavaş yanlış yıldızdan düşmez · çizginin durduğu yabancı yuva · ms: ipucu · ms: son adımından bu yana çizgi sürüyor sayılır

    // ---------------------------------------------------------------- resim → yuvalar ve bölgeler
    const cozulen = new Map();
    /** { en, boy, n[i]: numara (0: krem), b[i]: bölge (-1), bolge: [{ i, n, yuva: [] }], numara: [..], tas } */
    function coz(no) {
        if (cozulen.has(no)) return cozulen.get(no);
        const R = RESIM[no - 1], boy = R.harita.length, en = R.harita[0].length, n = [], b = [], bolge = [];
        R.harita.forEach((s) => { for (const k of s) { n.push(k === '.' ? 0 : R.ilk - 1 + Number(k)); b.push(-1); } });
        n.forEach((num, i) => {
            if (!num || b[i] >= 0) return;
            const yuva = [], sira = [i]; b[i] = bolge.length;
            while (sira.length) {
                const q = sira.pop(); yuva.push(q);
                komsu(q, en, boy).forEach((k) => { if (n[k] === num && b[k] < 0) { b[k] = bolge.length; sira.push(k); } });
            }
            bolge.push({ i: bolge.length, n: num, yuva: yuva.sort((x, y) => x - y) });
        });
        const c = { no, R, en, boy, n, b, bolge, numara: R.renk.map((_, k) => R.ilk + k), tas: n.filter(Boolean).length };
        cozulen.set(no, c);
        return c;
    }
    function komsu(i, en, boy) {
        const s = Math.floor(i / en), k = i % en, c = [];
        if (s) c.push(i - en);
        if (s < boy - 1) c.push(i + en);
        if (k) c.push(i - 1);
        if (k < en - 1) c.push(i + 1);
        return c;
    }
    const renk = (no, n) => RESIM[no - 1].renk[n - RESIM[no - 1].ilk];

    // ---------------------------------------------------------------- yuvada yazan
    /** Tekrarlanabilir rastgelelik: aynı tohum aynı işlemleri verir (yarım resim aynı yazılarla açılır). */
    function tohumlu(s) {
        s = s | 0;
        return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    /** Bölge başına { tur, a, b, metin, ogret }: tur rakam · nokta · kart · topla · cikar. Sayılar 1-10. ogret: noktalarıyla açılır, yanlışı yıldızdan düşmez. */
    function yazilar(no, tohum) {
        const C = coz(no), R = C.R, rnd = tohumlu(tohum), Y = [], secilen = {};
        const sirali = C.bolge.slice().sort((x, y) => x.n - y.n || x.i - y.i);
        let toplaNo = 0, cikarNo = 0;
        sirali.forEach((b, sira) => {
            const n = b.n;
            if (R.yazi === 'rakam' || ((R.yazi === 'nokta' || R.yazi === 'kart') && sira % 2 === 0)) { Y[b.i] = { tur: 'rakam', metin: String(n) }; return; }
            if (R.yazi === 'nokta' || R.yazi === 'kart') { Y[b.i] = { tur: R.yazi, metin: '' }; return; }
            const cikar = R.yazi === 'karisik' && sira % 2 === 0;    // karışıkta ilk bölge çıkarma: öğreten o
            const olur = [], kul = secilen[(cikar ? '-' : '+') + n] || (secilen[(cikar ? '-' : '+') + n] = []);
            if (cikar) for (let a = n + 1; a <= 10; a++) olur.push([a, a - n]); else for (let a = 1; a < n; a++) olur.push([a, n - a]);
            let kalan = olur.filter((c) => !kul.includes(c[0]));     // aynı numarada aynı işlem, çeşit bitmeden yinelenmez
            if (!kalan.length) { kul.length = 0; kalan = olur; }
            const [a, z] = kalan[Math.floor(rnd() * kalan.length)]; kul.push(a);
            Y[b.i] = { tur: cikar ? 'cikar' : 'topla', a, b: z, metin: a + (cikar ? ' − ' : ' + ') + z, ogret: cikar ? cikarNo++ === 0 : R.yazi === 'topla' && no === 10 && toplaNo++ < 2 };
        });
        return Y;
    }
    const deger = (y, n) => (y.tur === 'topla' ? y.a + y.b : y.tur === 'cikar' ? y.a - y.b : n);

    // ---------------------------------------------------------------- oyun
    /** kayit: { t: konan taşlar, y: yanlış, u: bağışlanan yavaş yanlış, s: tohum } ya da yok. Dönen O: oyunun bütün durumu. isinma: resim, vurmakta olan parmağın altına açıldı; ilk taşa kadar yanlış yıldızdan düşmez (akış açar ve kapatır). */
    function ac(no, kayit, tohum) {
        const C = coz(no), s = kayit ? kayit.s : tohum | 0;
        const O = { no, C, konan: kayit ? tasCoz(kayit.t, C) : C.n.map(() => 0), yanlis: kayit ? kayit.y : 0, tohum: s, uzun: kayit ? kayit.u || 0 : 0, yazi: yazilar(no, s), ust: 0, isinma: false, cizgi: new Map(), parca: [], p: 0, secili: C.numara[0] };
        bol(O, 1, 1);
        return O;
    }
    const kalan = (O) => { let k = 0; O.C.n.forEach((n, i) => { if (n && !O.konan[i]) k++; }); return k; };
    const icinde = (O, i) => { const q = O.parca[O.p], s = Math.floor(i / O.C.en), k = i % O.C.en; return s >= q.s0 && s < q.s1 && k >= q.k0 && k < q.k1; };
    /** Görünen parçada n numarasından kaç yuva boş */
    function bos(O, n) { let k = 0; O.C.n.forEach((m, i) => { if (m === n && !O.konan[i] && icinde(O, i)) k++; }); return k; }
    const parcaBos = (O) => O.C.n.some((n, i) => n && !O.konan[i] && icinde(O, i));
    function siradaki(O, sonra) {
        const K = O.C.numara.filter((n) => bos(O, n) > 0);
        return K.find((n) => n > sonra) || K[0] || 0;
    }
    /** Panoyu ekrana göre parçalara ayırır. Ekran dönünce de çağrılır: baktığın yer (ya da ilk boş parça) açık kalır. */
    function bol(O, sut, sat) {
        const C = O.C, once = O.parca[O.p], P = [], dilim = (n, k) => { const q = Math.ceil(n / k), c = []; for (let a = 0; a < n; a += q) c.push([a, Math.min(n, a + q)]); return c; };
        dilim(C.boy, sat).forEach(([s0, s1]) => dilim(C.en, sut).forEach(([k0, k1]) => { const q = { s0, s1, k0, k1 }; if (C.n.some((n, i) => { const s = Math.floor(i / C.en), k = i % C.en; return n && s >= s0 && s < s1 && k >= k0 && k < k1; })) P.push(q); }));
        O.parca = P; O.p = 0; O.cizgi.clear();
        const dolu = P.map((_, p) => { O.p = p; return !parcaBos(O); });
        let en = dolu.indexOf(false);
        if (once) { const os = (once.s0 + once.s1) / 2, ok = (once.k0 + once.k1) / 2, uz = (q) => Math.hypot((q.s0 + q.s1) / 2 - os, (q.k0 + q.k1) / 2 - ok); P.forEach((q, p) => { if (!dolu[p] && uz(q) < uz(P[en])) en = p; }); }
        O.p = Math.max(0, en);
        if (!bos(O, O.secili)) O.secili = siradaki(O, 0) || O.secili;
        return P.length;
    }
    /** Kâseye dokunuldu. Görünen parçada boş yuvası kalmamış numara seçilmez. */
    function sec(O, n) {
        if (!O.C.numara.includes(n) || !bos(O, n)) return false;
        if (n !== O.secili) O.cizgi.forEach((c) => { c.bitti = true; });   // öteki el kâse değiştirdi: süren çizgi yeni numarayla yanlış saydırmaz
        O.secili = n;
        return true;
    }

    function koy(O, i, olay) {
        const n = O.C.n[i], b = O.C.b[i];
        O.konan[i] = 1; O.ust = 0; O.isinma = false;
        olay.push({ ad: 'tas', i, n });
        if (!O.C.bolge[b].yuva.some((q) => !O.konan[q] && icinde(O, q))) {   // bölge doldu: çizgi biter, taşan parmak yanlış saydırmaz
            olay.push({ ad: 'bolge', b, n });
            O.cizgi.forEach((c) => { if (c.b === b) c.bitti = true; });
        }
        if (bos(O, n)) return;
        O.cizgi.forEach((c) => { c.bitti = true; });                  // numara doldu: bütün çizgiler durur, tek çizgi iki numarayı döşemez
        if (!kalan(O)) { olay.push({ ad: 'resim', yildiz: yildiz(O) }); return; }
        if (!parcaBos(O)) {
            const eski = O.p; let p = eski;
            do { p = (p + 1) % O.parca.length; O.p = p; } while (!parcaBos(O));
            O.secili = siradaki(O, 0);
            olay.push({ ad: 'parca', eski, p, secili: O.secili });
        } else { O.secili = siradaki(O, n); olay.push({ ad: 'numara', eski: n, secili: O.secili }); }
    }
    /** Yanlış söylenir, doğrusu gösterilir. bagis: yıldızdan düşmez (öğreten bölge, ısınma, tek parmağın ilk iki uzun basışı).
        Uzun basışın bağışı sayılıdır: yoksa hep uzun basan, sallanan kâseyi seçerek hiç okumadan üç yıldız alır. */
    function yanlisYaz(O, i, olay, uzun) {
        const y = O.yazi[O.C.b[i]];
        let bagis = !!y.ogret || O.isinma;
        if (!bagis && uzun && O.uzun < UZUN_BAGIS) { O.uzun++; bagis = true; }
        if (!bagis) O.yanlis++;
        O.ust++;
        olay.push({ ad: 'yanlis', i, n: O.C.n[i], elde: O.secili, yazi: y, bagis, ikinci: O.ust >= 2 });
    }
    /** Çizgi kendi bölgesinde yeni bir yuvaya girdi. O sırada ekrana değen öteki parmak avuçtur: yanlışı yazılmaz. */
    function ilerledi(O, c, i, t) {
        if (c.yer === i) return;                                      // yerinde titreyen parmak çizmiyor
        c.yer = i; c.son = t; O.cizgi.forEach((d) => { if (d !== c) d.avuc = true; });
    }
    /** Parmak indi. i: yuva (ya da -1: krem taş, kenar). Doğruysa taş hemen konur. Dönen: olay listesi. */
    function bas(O, parmak, i, t) {
        const olay = [], c = { b: -1, yanlisBas: -1, yabanci: new Set(), t, bitti: false, yer: -1, son: -1e9, tek: true, avuc: false };
        O.cizgi.delete(parmak); c.tek = !O.cizgi.size;
        O.cizgi.forEach((d) => { d.tek = false; if (t - d.son < CIZIYOR) c.avuc = true; });
        O.cizgi.set(parmak, c);
        if (i < 0 || !O.C.n[i] || !icinde(O, i)) return olay;
        if (O.C.n[i] === O.secili) { c.b = O.C.b[i]; ilerledi(O, c, i, t); if (!O.konan[i]) koy(O, i, olay); else if (!O.C.bolge[c.b].yuva.some((q) => !O.konan[q] && icinde(O, q))) c.bitti = true; }
        else if (!O.konan[i]) { c.yanlisBas = i; c.yabanci.add(i); }
        else c.bitti = true;                                          // başka numaranın hazır taşı: hiçbir şey olmaz
        return olay;
    }
    /** Parmak i yuvasının üstünden geçti. ortada: yuvanın ortasına girdi (kenarına değmek taşma sayılmaz). t: an (ms) */
    function kay(O, parmak, i, ortada = true, t = 0) {
        const olay = [], c = O.cizgi.get(parmak);
        if (c && !c.bitti && c.b >= 0 && O.C.b[i] === c.b) ilerledi(O, c, i, t);
        if (!c || c.bitti || i < 0 || !O.C.n[i] || O.konan[i] || !icinde(O, i)) return olay;
        const n = O.C.n[i];
        if (n === O.secili && c.yanlisBas < 0) {
            if (c.b < 0) { c.b = O.C.b[i]; ilerledi(O, c, i, t); }    // krem taştan başlayan çizgi: ilk girdiği doğru bölge onun bölgesidir
            if (c.b === O.C.b[i]) koy(O, i, olay);
            return olay;
        }
        if (n === O.secili || !ortada) return olay;                  // aynı numaranın öteki bölgesi: döşenmez, taşma da sayılmaz
        c.yabanci.add(i);
        if (c.yabanci.size >= YABANCI) { c.bitti = true; if (!c.avuc || c.b >= 0) yanlisYaz(O, i, olay); }
        return olay;
    }
    /** Parmak kalktı (iptal: tarayıcı dokunuşu kesti). Yanlış yuvaya basış burada yazılır. Uzun basışta ekranda başka parmak varsa
        duran avuçtur, sessiz geçer; tek parmaksa yavaş basan çocuktur: yanlışı söylenir, ilk ikisi bağışlanır. */
    function kalk(O, parmak, t, iptal) {
        const olay = [], c = O.cizgi.get(parmak);
        O.cizgi.delete(parmak);
        if (!c || c.bitti || iptal || c.yanlisBas < 0 || O.konan[c.yanlisBas]) return olay;
        const uzun = t - c.t >= KISA_BASIS;
        if (uzun ? c.tek : !c.avuc) yanlisYaz(O, c.yanlisBas, olay, uzun);
        return olay;
    }
    /** Oklar: d yönündeki en yakın aday (aynı sıradaki öne geçer). L: [{ x, y }], o: durulan yer */
    function yakin(L, o, d) {
        let en = null, eu = 1e9;
        L.forEach((a) => { const dx = a.x - o.x, dy = a.y - o.y, ileri = dx * d[0] + dy * d[1], yan = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (ileri > 0.5 && ileri + yan * 2.2 < eu) { eu = ileri + yan * 2.2; en = a; } });
        return en;
    }
    /** Görünen parçanın numaralı yuvaları: { i, x: sütun, y: satır } */
    const gorunen = (O) => O.C.n.map((n, i) => (n && icinde(O, i) ? { i, x: i % O.C.en, y: Math.floor(i / O.C.en) } : null)).filter(Boolean);
    const sinir = (tas) => { const uc = Math.max(2, Math.floor(tas * 0.05)); return [uc, Math.max(uc + 1, Math.floor(tas * 0.15))]; };
    function yildiz(O) { const [uc, iki] = sinir(O.C.tas); return O.yanlis <= uc ? 3 : O.yanlis <= iki ? 2 : 1; }

    // ---------------------------------------------------------------- kayıt: { v, r: { ad: { t, y, u, s } }, b: [biten adlar], son, p: son pencere görüldü }
    function tasYaz(konan) {
        let s = '';
        for (let i = 0; i < konan.length; i += 4) s += ((konan[i] ? 8 : 0) + (konan[i + 1] ? 4 : 0) + (konan[i + 2] ? 2 : 0) + (konan[i + 3] ? 1 : 0)).toString(16);
        return s;
    }
    const tasCoz = (s, C) => C.n.map((n, i) => (n && (parseInt(s[i >> 2], 16) >> (3 - (i & 3))) & 1 ? 1 : 0));
    const kayit = (O) => ({ t: tasYaz(O.konan), y: O.yanlis, u: O.uzun, s: O.tohum });
    /** Bozuk, eski ya da başka biçimdeki kayıt oyunu düşürmez: okunamayan parça atılır. */
    function kayitCoz(metin) {
        const K = { v: 1, r: {}, b: [], son: '', p: 0 };
        let J = null;
        try { J = JSON.parse(metin); } catch (e) { return K; }
        if (!J || typeof J !== 'object') return K;
        const r = J.r && typeof J.r === 'object' ? J.r : {};
        RESIM.forEach((R) => {
            const q = r[R.ad], C = coz(R.no);
            if (!q || typeof q.t !== 'string' || q.t.length !== Math.ceil(C.n.length / 4) || /[^0-9a-f]/.test(q.t)) return;
            const konan = tasCoz(q.t, C), dolu = konan.filter(Boolean).length;
            if (dolu && dolu < C.tas) K.r[R.ad] = { t: tasYaz(konan), y: Math.max(0, Math.min(999, Math.floor(q.y) || 0)), u: Math.max(0, Math.min(UZUN_BAGIS, Math.floor(q.u) || 0)), s: q.s | 0 };
        });
        K.b = RESIM.map((R) => R.ad).filter((a) => Array.isArray(J.b) && J.b.includes(a));
        if (typeof J.son === 'string' && K.r[J.son]) K.son = J.son;
        K.p = J.p ? 1 : 0;
        return K;
    }
    /** Biten resimler (numara listesi): bu oyunun kaydı + eski sürümden kalan yıldızlar. */
    const bitmis = (K, yildizAl) => RESIM.filter((R) => K.b.includes(R.ad) || yildizAl(R.no) > 0).map((R) => R.no);
    /** Açılış: 0 avlu, yoksa açılacak resmin numarası. */
    function acilis(K, biten, seviye, otomatik) {
        if (otomatik || seviye >= 2) return Math.min(RESIM.length, Math.max(1, seviye));
        const yarim = RESIM.find((R) => R.ad === K.son) || RESIM.find((R) => K.r[R.ad]);
        if (yarim) return yarim.no;
        return biten.length ? 0 : 1;
    }
    /** Avluda parlayan yer: son açılan resim bitmediyse o, sonra yarım kalan, sonra sıradaki. no: son açılan (0: yok). Hepsi bittiyse 0. */
    function isaretli(K, biten, no) {
        if (no && !biten.includes(no)) return no;
        const yarim = RESIM.find((R) => R.ad === K.son && K.r[R.ad]);
        return yarim ? yarim.no : sonraki(biten, no || biten[biten.length - 1] || RESIM.length);
    }
    /** Bitenden sonra gelen: sıradaki bitmemiş resim (sona gelince başa sarar), hepsi bittiyse 0. */
    function sonraki(biten, no) {
        for (let k = 1; k <= RESIM.length; k++) { const s = ((no - 1 + k) % RESIM.length) + 1; if (!biten.includes(s)) return s; }
        return 0;
    }

    // ---------------------------------------------------------------- sözler (en çok 6 sözcük)
    const OKU = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on'];
    const eki = (n) => n + '\u2019' + (n === 6 || n === 9 || n === 10 ? 'ları' : 'leri');           // 2'leri, 6'ları
    const okuEki = { 1: 'birleri', 2: 'ikileri', 3: 'üçleri', 4: 'dörtleri', 5: 'beşleri', 6: 'altıları', 7: 'yedileri', 8: 'sekizleri', 9: 'dokuzları', 10: 'onları' };
    const yaziyla = (y, n) => (y.tur === 'topla' ? OKU[y.a] + ' artı ' + OKU[y.b] : y.tur === 'cikar' ? OKU[y.a] + ' eksi ' + OKU[y.b] : OKU[n]);
    const soz = {
        dose: (n) => ({ yaz: eki(n) + ' döşe!', oku: okuEki[n] + ' döşe!' }),
        simdi: (n) => ({ yaz: 'Şimdi ' + eki(n) + ' döşe!', oku: 'Şimdi ' + okuEki[n] + ' döşe!' }),
        yanlis: (y, n, elde) => (y.tur === 'topla' || y.tur === 'cikar'
            ? { yaz: y.metin + ' = ' + n + '. Elindeki ' + elde + '.', oku: yaziyla(y, n) + ', ' + OKU[n] + '. Elindeki ' + OKU[elde] + '.' }
            : { yaz: 'Bu ' + n + '. Elindeki ' + elde + '.', oku: 'Bu ' + OKU[n] + '. Elindeki ' + OKU[elde] + '.' }),
        bitti: (n) => ({ yaz: eki(n) + ' bitirdin!', oku: okuEki[n] + ' bitirdin!' }),
        parca: () => ({ yaz: 'Şimdi bu parça!', oku: 'Şimdi bu parça!' }),
        resim: (no) => ({ yaz: RESIM[no - 1].isim + '!', oku: RESIM[no - 1].isim + '!' }),
        avlu: () => ({ yaz: 'Bir mozaik seç!', oku: 'Bir mozaik seç!' }),
        hepsi: () => ({ yaz: 'Avlu tamamlandı!', oku: 'Avlu tamamlandı!' }),
        yeni: { nokta: { yaz: 'Noktaları say!', oku: 'Noktaları say!' }, kart: { yaz: 'Karttaki noktaları say!', oku: 'Karttaki noktaları say!' }, topla: { yaz: 'Topla, taşını bul!', oku: 'Topla, taşını bul!' }, karisik: { yaz: 'Çizileni çıkar, kalanı say!', oku: 'Çizileni çıkar, kalanı say!' } },
    };

    // ---------------------------------------------------------------- yerleşim (px). E, Y: sahnenin eni ve boyu
    // cer: pano çerçevesinin eni, taş boyunun payı olarak (küçük ekranda ince)
    function panoSec(C, E, Y, alt, cer) {
        let en = null;
        for (let sut = 1; sut <= 4; sut++) for (let sat = 1; sat <= 4; sat++) {
            const w = Math.ceil(C.en / sut), h = Math.ceil(C.boy / sat), tas = Math.min(84, E / (w + 2 * cer), Y / (h + 2 * cer));
            if (tas < alt) continue;
            if (!en || sut * sat < en.sut * en.sat || (sut * sat === en.sut * en.sat && tas > en.tas)) en = { sut, sat, w, h, tas, cer };
        }
        return en;
    }
    /** Kâselerin ızgarası: en büyük kâse hangi dizilişte çıkıyorsa o */
    function kaseSec(k, E, Y, ara, ust) {
        let en = null;
        for (let sut = 1; sut <= 3; sut++) { const sat = Math.ceil(k / sut), b = Math.min(ust, (E - (sut - 1) * ara) / sut, (Y - (sat - 1) * ara) / sat); if (!en || b > en.b + 4) en = { sut, sat, b }; }
        return en;
    }
    function yerlesim(no, E, Y) {
        const C = coz(no), k = C.numara.length, dik = E < Y * 1.05, q = { dik, E, Y };
        if (dik) {
            const ara = Math.max(4, Math.min(18, E * 0.015)), kb = Math.floor(Math.max(56, Math.min((E - 12 - (k - 1) * ara) / k, Y * 0.15, 132)));
            const ust = Math.round(Math.max(48, Math.min(120, Y * 0.105))), alt = kb + 8, pay = E > 500 ? 12 : 4, cer = E > 500 ? 0.16 : E > 350 ? 0.1 : 0.04;
            const P = panoSec(C, E - pay, Y - ust - alt - pay, E > 350 ? 47 : 44, cer) || panoSec(C, E - pay, Y - ust - alt - pay, 44, cer) || panoSec(C, E, Y - ust - alt, 1, cer);
            const alanY = Y - ust - alt, bos = Math.max(0, alanY - P.tas * (P.h + 2 * cer));
            pano(q, C, P, E / 2, ust + alanY / 2);
            q.serit = { x: 0, y: 0, w: E, h: ust };
            q.sarmal = E > 350 ? { x: 4, y: 3, w: ust * 1.2, h: ust - 4, bas: false } : { x: 4, y: 2, w: ust - 4, h: ust - 4, bas: true };
            q.dugme = { x: E - Math.max(44, ust - 8) - 6, y: (ust - Math.max(44, ust - 8)) / 2, w: Math.max(44, ust - 8), h: Math.max(44, ust - 8) };
            if (P.sut * P.sat > 1) q.mini = { x: q.dugme.x - ust - 2, y: 3, w: ust - 4, h: ust - 6 };
            const bx = q.sarmal.x + q.sarmal.w + 8; q.balon = { x: bx, y: 4, w: (q.mini ? q.mini.x : q.dugme.x) - bx - 6, h: ust - 8 };
            const x0 = (E - k * kb - (k - 1) * ara) / 2, y0 = Y - kb - 4 - Math.min(bos * 0.25, 24);
            q.kb = kb; q.kase = C.numara.map((_, i) => ({ x: x0 + i * (kb + ara), y: y0, w: kb, h: kb }));
            q.seki = { x: Math.max(0, x0 - 10), y: y0 + kb * 0.45, w: k * kb + (k - 1) * ara + Math.min(20, 2 * x0), h: kb * 0.55 + 4 };
            return q;
        }
        // yatık: Sarmal · pano · kâseler. Önce geniş yan sütunlar denenir; parça artıyorsa dar olanlar.
        const altY = Y < 420, cer = altY ? 0.04 : 0.16, dene = (sol, sag, alt) => { const P = panoSec(C, E - sol - sag, Y - (altY ? 2 : 0), alt, cer); return P && Object.assign(P, { sol, sag }); };
        const adaylar = altY ? [[128, 124, 47], [104, 124, 47], [104, 124, 44]] : [[190, 176, 47], [150, 150, 47], [128, 124, 44]];
        let P = null;
        adaylar.forEach(([sol, sag, alt]) => { const d = dene(sol, sag, alt); if (d && (!P || d.sut * d.sat < P.sut * P.sat)) P = d; });
        P = P || Object.assign(panoSec(C, E - 228, Y, 1, cer), { sol: 104, sag: 124 });
        const pw = P.tas * (P.w + 2 * cer), artan = E - pw, sol = Math.max(P.sol, Math.min(artan * 0.5, artan - P.sag)), sag = artan - sol, kenar = altY ? 4 : 14;
        pano(q, C, P, sol + pw / 2, Y / 2);
        const ara = altY ? 4 : Math.min(22, sag * 0.04), K = kaseSec(k, sag - 2 * kenar + (altY ? 4 : 0), Y - 2 * kenar - (altY ? 0 : 16), ara, Math.max(150, Math.min(190, Y * 0.19))), kb = Math.floor(K.b);
        const gw = K.sut * kb + (K.sut - 1) * ara, gh = K.sat * kb + (K.sat - 1) * ara, gx = sol + pw + (sag - gw) / 2, gy = (Y - gh) / 2;
        q.kb = kb;
        q.kase = C.numara.map((_, i) => { const s = Math.floor(i / K.sut), son = s === K.sat - 1 ? (K.sat * K.sut - k) * (kb + ara) / 2 : 0; return { x: gx + (i % K.sut) * (kb + ara) + son, y: gy + s * (kb + ara), w: kb, h: kb }; });
        // sol sütun, yukarıdan aşağı: avlu düğmesi (ve bütünün küçüğü), balon, Sarmal
        const db = Math.max(44, Math.min(72, sol * 0.3)), ic = sol - 2 * kenar;
        q.dugme = { x: kenar, y: kenar, w: db, h: db };
        if (P.sut * P.sat > 1) { const m = Math.min(ic - db - 4, 96, altY ? 60 : 96); q.mini = { x: sol - kenar - m, y: kenar, w: m, h: m }; }
        const ustY = kenar + Math.max(db, q.mini ? q.mini.h : 0) + (altY ? 4 : 10), sb = Math.min(ic, (Y - ustY - kenar) * 0.62, Math.max(330, Y * 0.46)), by = Math.max(44, Math.min(130, Y - ustY - sb - kenar - 6));
        q.sarmal = { x: kenar + (ic - sb) / 2, y: Y - kenar - sb, w: sb, h: sb, bas: sb < 84 };
        const bw = Math.min(ic, 400); q.balon = { x: kenar + (ic - bw) / 2, y: Y - kenar - sb - by - 4 - Math.max(0, Math.min(40, (Y - ustY - sb - by - kenar) * 0.25)), w: bw, h: by };
        return q;
    }
    /** Panonun yeri: q.tas taş boyu, q.pano çerçeveli kutu, q.ic taşların başladığı yer */
    function pano(q, C, P, ox, oy) {
        const cer = P.tas * P.cer, w = P.tas * P.w + 2 * cer, h = P.tas * P.h + 2 * cer;
        q.tas = P.tas; q.cer = cer; q.sut = P.sut; q.sat = P.sat;
        q.pano = { x: ox - w / 2, y: oy - h / 2, w, h };
    }
    /** Avlu: dört bölüm (havuz, çeşme, duvar, yol), her birinde üç yer. */
    function avlu(E, Y) {
        const genis = E > Y * 1.15, sut = genis ? 2 : 1, sat = genis ? 2 : 4, kisa = Math.min(E, Y), ara = Math.max(4, Math.min(16, kisa * 0.014)), bw = (E - (sut + 1) * ara) / sut, bh = (Y - (sat + 1) * ara) / sat;
        const bant = bh < 130 ? 20 : bh < 220 ? 24 : bh < 380 ? 32 : 42, ic = Math.max(3, Math.min(16, bh * 0.05)), b = Math.floor(Math.min(bh - 2 * ic - bant, (bw - 4 * ic) / 3.15)), bolum = [], yer = [];
        for (let z = 0; z < 4; z++) {
            const x = ara + (z % sut) * (bw + ara), y = ara + Math.floor(z / sut) * (bh + ara); bolum.push({ x, y, w: bw, h: bh });
            const bosluk = Math.min((bw - 3 * b) / 4, b * 0.34), x0 = x + (bw - 3 * b - 2 * bosluk) / 2, y0 = y + (bh - b - bant) / 2;
            for (let i = 0; i < 3; i++) yer.push({ x: x0 + i * (b + bosluk), y: y0, w: b, h: b + bant, b });
        }
        return { bolum, yer, b, bant, genis };
    }

    return { RESIM, KISA_BASIS, UZUN_BAGIS, YABANCI, DURMA, OKU, coz, renk, tohumlu, yazilar, deger, ac, kalan, bos, parcaBos, siradaki, icinde, bol, sec, bas, kay, kalk, yakin, gorunen, sinir, yildiz, kayit, kayitCoz, tasYaz, tasCoz, bitmis, acilis, isaretli, sonraki, soz, eki, yerlesim, avlu };
});
