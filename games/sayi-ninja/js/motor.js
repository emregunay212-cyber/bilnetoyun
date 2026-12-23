/* ============================================
   Sayı Ninja motoru — kurallar, dalgalar, uçuş, ışık şeridi, yıldız. DOM'suz (tarayıcı ve node ortak)
   --------------------------------------------
   Kural kimliği yazıdır: 'cift:20', 'kat:5:50', 'sonuc:12', 'asal:40', 'kbuyuk:1/2' …  Motor.kural(kimlik) → { metin, ornek, dogru[], yanlis[], test, neden }
   Fener doğduğu kuralı taşır ve hep o kuralla yargılanır; kural değişirken havada fener yoktur.
   Oyun:  O = Motor.kur(bolum, alan, rastgele?, kalma?)  kalma: bu bölümde art arda kaç kez kalındı (2'den sonra 1 palamut fazla). alan: { w, h, ust, alt, r } css pikseli (ust: göstergelerin altı, alt: zemin çizgisi, engel: { x, w, ust } Zıp'ın durduğu yer)
          Motor.adim(O, dt)                           zamanı ilerletir; O.olaylar'a { tip, … } ekler
          Motor.dokun / kaydir / birak(O, x, y)       parmak; Motor.yak(O, fener) klavye
   Konumlar oranla tutulur (hx, hy: 0-1), ekran değişince fener aynı yerde kalır.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    /* ── Kurallar ── */
    const asalMi = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
    const kareMi = (n) => Number.isInteger(Math.sqrt(n));
    const enKucukBolen = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return i; return n; };
    const aralik = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const sayi = (n) => ({ tur: 'sayi', yazi: String(n), deger: n });
    const kesir = (p, q) => ({ tur: 'kesir', yazi: p + '/' + q, pay: p, payda: q, deger: p / q });
    const ISLEM = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b };
    function islem(yazi) {                                   // '3 × 4' → değer; tek kaynak: yazının kendisi
        const [a, i, b] = yazi.split(' ');
        return { tur: 'islem', yazi, deger: ISLEM[i](+a, +b) };
    }
    // Kesir karşılaştırması tam sayıyla yapılır (kayan nokta yok): p/q ile a/b
    const kars = (f, a, b) => f.pay * b - a * f.payda;

    const EK = { 3: "'ün", 4: "'ün", 5: "'in", 6: "'nın", 7: "'nin" };
    const DEN = { '1/2': "'den", '3/4': "'ten" }, YE = { '1/2': "'ye" };
    const KESIRLER = [];
    for (let q = 2; q <= 10; q++) for (let p = 1; p < q; p++) KESIRLER.push(kesir(p, q));

    // Sonucu N olan işlemler: elle seçilmiş, en çok üç rakamlı (fenere büyük yazılsın)
    const ISLEMLER = {
        12: { d: ['3 × 4', '4 × 3', '2 × 6', '6 × 2', '12 × 1', '7 + 5', '8 + 4', '9 + 3', '6 + 6', '10 + 2'], y: ['3 × 3', '2 × 5', '5 × 2', '3 × 5', '4 × 4', '2 × 7', '7 × 2', '6 + 5', '8 + 5', '7 + 6', '9 + 2', '9 + 4', '3 + 4', '6 + 2', '4 × 2', '10 + 3'] },
        10: { d: ['5 + 5', '6 + 4', '7 + 3', '8 + 2', '9 + 1', '4 + 6', '3 + 7', '12 − 2', '13 − 3', '15 − 5', '16 − 6', '18 − 8', '11 − 1', '14 − 4', '17 − 7', '19 − 9'], y: ['6 + 5', '7 + 4', '8 + 3', '5 + 4', '6 + 3', '9 + 2', '7 + 2', '12 − 3', '13 − 4', '15 − 6', '15 − 4', '16 − 5', '18 − 9', '14 − 3', '11 − 2', '17 − 6', '19 − 8'] },
        24: { d: ['4 × 6', '6 × 4', '3 × 8', '8 × 3', '12 × 2', '20 + 4', '15 + 9', '18 + 6', '16 + 8', '30 − 6', '28 − 4', '26 − 2', '32 − 8', '29 − 5'], y: ['5 × 5', '4 × 5', '5 × 4', '3 × 7', '7 × 3', '3 × 9', '9 × 3', '4 × 7', '6 × 5', '8 × 4', '6 × 3', '18 + 4', '15 + 8', '20 + 5', '16 + 9', '19 + 6', '30 − 5', '28 − 5', '32 − 9', '26 − 3'] },
    };
    // 2-10 arası paydalı kesirde "neden": eşitse öyle der, değilse karşılaştırır. istenen: 'büyük' | 'küçük'
    function kesirNeden(f, a, b, istenen) {
        const k = kars(f, a, b), ad = a + '/' + b;
        if (f.yazi === ad) return `${ad}${YE[ad] || "'e"} eşit, ${istenen} değil`;
        if (k === 0) return `${f.yazi} = ${ad}, eşit`;
        return `${f.yazi}, ${ad}${DEN[ad]} ${k > 0 ? 'büyük' : 'küçük'}`;
    }

    const TUR = {
        cift: (m) => ({ metin: '*ÇİFT* sayıları yak', bilgi: 'Çift sayı ikişerli gruplara ayrılır.', ornek: [[4, 10], [7]], test: (f) => f.deger % 2 === 0, havuz: aralik(1, m).map(sayi), neden: (f) => `${f.yazi} tek sayı` }),
        tek: (m) => ({ metin: '*TEK* sayıları yak', bilgi: 'Tek sayı ikişer gruplanınca bir tane artar.', ornek: [[5, 11], [8]], test: (f) => f.deger % 2 === 1, havuz: aralik(1, m).map(sayi), neden: (f) => `${f.yazi} çift sayı` }),
        buyuk: (n, m) => ({ metin: `${n}'dan *BÜYÜK* sayıları yak`, bilgi: `${n} sayısının kendisi sayılmaz.`, ornek: [[n + 1, n + 15], [n]], test: (f) => f.deger > n, havuz: aralik(1, m).map(sayi), neden: (f) => (f.deger === n ? `${n}, ${n}'dan büyük değil` : `${f.yazi}, ${n}'dan küçük`) }),
        kucuk: (n, m) => ({ metin: `${n}'den *KÜÇÜK* sayıları yak`, bilgi: `${n} sayısının kendisi sayılmaz.`, ornek: [[8, n - 1], [n]], test: (f) => f.deger < n, havuz: aralik(1, m).map(sayi), neden: (f) => (f.deger === n ? `${n}, ${n}'den küçük değil` : `${f.yazi}, ${n}'den büyük`) }),
        kat: (k, m) => ({ metin: `*${k}${EK[k]} KATLARINI* yak`, bilgi: `${k}, ${2 * k}, ${3 * k}, ${4 * k}… diye say.`, ornek: [[2 * k, 3 * k], [3 * k + 1]], test: (f) => f.deger % k === 0, havuz: aralik(2, m).map(sayi), neden: (f) => `${f.yazi}, ${k}${EK[k]} katı değil` }),
        sonuc: (n) => ({ metin: `Sonucu *${n}* olanları yak`, bilgi: 'Önce işlemi yap, sonra yak.', ornek: [[ISLEMLER[n].d[0], ISLEMLER[n].d[6]], [ISLEMLER[n].y[1]]], test: (f) => f.deger === n, havuz: ISLEMLER[n].d.concat(ISLEMLER[n].y).map(islem), neden: (f) => `${f.yazi} = ${f.deger}` }),
        kare: () => ({ metin: '*KARE* sayıları yak', bilgi: 'Kare sayı: bir sayının kendisiyle çarpımı.', ornek: [[9, 25], [12]], test: (f) => kareMi(f.deger), havuz: [1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 2, 3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 24, 27, 30, 32, 35, 40, 48, 50, 54, 63, 72, 80, 90].map(sayi), neden: (f) => { const a = Math.floor(Math.sqrt(f.deger)); return `${f.yazi} kare değil: ${a}×${a}=${a * a}, ${a + 1}×${a + 1}=${(a + 1) * (a + 1)}`; } }),
        asal: (m) => ({ metin: '*ASAL* sayıları yak', bilgi: 'Asal sayı yalnız 1\'e ve kendisine bölünür.', ornek: [[5, 13], [9]], test: (f) => asalMi(f.deger), havuz: aralik(1, m).map(sayi), neden: (f) => { if (f.deger === 1) return '1 asal değildir'; const p = enKucukBolen(f.deger); return `${f.yazi} = ${p} × ${f.deger / p}, asal değil`; } }),
        bilesik: (m) => ({ metin: '*BİLEŞİK* sayıları yak', bilgi: 'Bileşik sayı başka sayılara da bölünür: 6 = 2 × 3.', ornek: [[6, 15], [7]], test: (f) => f.deger > 1 && !asalMi(f.deger), havuz: aralik(1, m).map(sayi), neden: (f) => (f.deger === 1 ? '1 bileşik değildir' : `${f.yazi} asal sayı`) }),
        kbuyuk: (k) => { const [a, b] = k.split('/').map(Number); return { metin: `{${k}}${DEN[k]} *BÜYÜK* kesirleri yak`, bilgi: `${k}${YE[k] || "'e"} eşit olanlar sayılmaz.`, ornek: k === '1/2' ? [['3/4', '5/6'], ['2/4']] : [['4/5', '9/10'], ['6/8']], test: (f) => kars(f, a, b) > 0, havuz: KESIRLER, neden: (f) => kesirNeden(f, a, b, 'büyük') }; },
        kkucuk: (k) => { const [a, b] = k.split('/').map(Number); return { metin: `{${k}}${DEN[k]} *KÜÇÜK* kesirleri yak`, bilgi: `${k}${YE[k]} eşit olanlar sayılmaz.`, ornek: [['1/4', '2/6'], ['2/4']], test: (f) => kars(f, a, b) < 0, havuz: KESIRLER, neden: (f) => kesirNeden(f, a, b, 'küçük') }; },
        kesit: (k) => { const [a, b] = k.split('/').map(Number); return { metin: `{${k}}${YE[k]} *EŞİT* kesirleri yak`, bilgi: 'Üstteki sayı, alttakinin yarısı olmalı.', ornek: [['2/4', '5/10'], ['2/3']], test: (f) => kars(f, a, b) === 0, havuz: KESIRLER.filter((f) => f.yazi !== k), neden: (f) => kesirNeden(f, a, b) }; },
    };
    const SAKLI = {};
    function kural(kimlik) {
        if (SAKLI[kimlik]) return SAKLI[kimlik];
        const [t, ...p] = kimlik.split(':'), K = TUR[t](...p.map((x) => (/^\d+$/.test(x) ? +x : x)));
        K.kimlik = kimlik; K.tur = t;
        K.duz = K.metin.replace(/[*{}]/g, '');
        K.ornek = K.ornek.map((L) => L.map((x) => coz(String(x))));
        K.dogru = K.havuz.filter(K.test); K.yanlis = K.havuz.filter((f) => !K.test(f));
        SAKLI[kimlik] = K;
        return K;
    }
    function coz(yazi) {                                     // yazıdan fener içeriği
        if (yazi.includes('/')) { const [p, q] = yazi.split('/').map(Number); return kesir(p, q); }
        return yazi.includes(' ') ? islem(yazi) : sayi(+yazi);
    }

    /* ── Rastgele ── */
    const secici = (R) => ({ tam: (a, b) => a + Math.floor(R() * (b - a + 1)), sec: (L) => L[Math.floor(R() * L.length)] });
    /** Kural için bir içerik üretir; `son` (yakında çıkanlar) havuz yettikçe, `dalga` (bu dalgadakiler) hiçbir zaman seçilmez. */
    function uret(K, dogru, R, son, dalga = []) {
        const L = (dogru ? K.dogru : K.yanlis).filter((f) => !dalga.includes(f.yazi)), bos = L.filter((f) => !son.includes(f.yazi)), S = secici(R);
        const h = bos.length ? bos : L;
        // Çeldiricinin yarısı "kıl payı" olanlardan: eşit kesir, sınır sayısı, 1, sonucu bir eksik/fazla
        if (!dogru && R() < 0.45) {
            const yakin = h.filter((f) => kilPayi(K, f));
            if (yakin.length) return S.sec(yakin);
        }
        return S.sec(h);
    }
    function kilPayi(K, f) {
        const p = K.kimlik.split(':');
        switch (K.tur) {
        case 'buyuk': return f.deger >= +p[1] - 2;
        case 'kucuk': return f.deger <= +p[1] + 3;
        case 'kat': return f.yazi.endsWith(p[1]) || f.deger % +p[1] === 1 || f.deger % +p[1] === +p[1] - 1;
        case 'sonuc': return Math.abs(f.deger - +p[1]) <= 2;
        case 'asal': return f.deger === 1 || (f.deger % 2 === 1 && f.deger % 5 !== 0);
        case 'bilesik': return f.deger === 1 || f.deger > 10;
        case 'kbuyuk': case 'kkucuk': case 'kesit': { const [a, b] = p[1].split('/').map(Number); return kars(f, a, b) === 0 || Math.abs(f.deger - a / b) < 0.13; }
        default: return true;
        }
    }

    /* ── Fener ölçüsü (r cinsinden) ── */
    const BICIM = { yuvarlak: { w: 1.02, h: 0.98, u: 1.22, a: 1.42 }, altigen: { w: 1.18, h: 1.10, u: 1.32, a: 1.55 }, uzun: { w: 0.90, h: 1.20, u: 1.46, a: 1.66 }, genis: { w: 1.64, h: 0.94, u: 1.22, a: 1.42 } };
    const PAY = 10;                                          // dokunma payı (css px)

    /* ── Dizilişler: n fener → [x 0-1, y 0-1 (0 üst), gecikme 0-1] ── */
    const orta = (i, n) => (n < 2 ? 0.5 : i / (n - 1));
    const DIZI = {
        sira: (i, n) => [orta(i, n), 0.42 + (i % 2 ? 0.12 : -0.12), orta(i, n)],
        yelpaze: (i, n) => [orta(i, n), 0.12 + 1.9 * (orta(i, n) - 0.5) ** 2, Math.abs(orta(i, n) - 0.5) * 1.3],
        merdiven: (i, n) => [orta(i, n), 0.86 - 0.80 * orta(i, n), orta(i, n)],
        zikzak: (i, n) => [orta(i, n), i % 2 ? 0.82 : 0.12, orta(i, n)],
        kopru: (i, n) => [orta(i, n), 0.95 - 0.9 * Math.sin(Math.PI * (0.08 + 0.84 * orta(i, n))), orta(i, n)],
        vadi: (i, n) => [orta(i, n), 0.10 + 0.80 * Math.sin(Math.PI * (0.06 + 0.88 * orta(i, n))), 1 - Math.abs(orta(i, n) - 0.5) * 2],
        cember: (i, n) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [0.5 + 0.44 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), i / n]; },
        iki: (i, n) => { const u = Math.ceil(n / 2), alt = i >= u, k = alt ? i - u : i, m = alt ? n - u : u; return [0.06 + 0.88 * (m < 2 ? 0.5 : (k + (alt ? 0.35 : 0)) / (m - 1 + (alt ? 0.7 : 0))), alt ? 0.88 : 0.10, (alt ? 0.55 : 0) + 0.4 * orta(k, m)]; },
    };

    /** Ekranda aynı anda kaç fener rahat okunur */
    function tavan(a, genis) {
        const w = a.w - 16, h = Math.max(60, a.alt - a.ust), hucre = a.r * (genis ? 3.5 : 2.35) * a.r * 2.9 * 1.25;
        const n = Math.floor((w * h) / hucre);
        return Math.max(4, Math.min(a.w < 350 ? 5 : a.w < 480 ? 6 : 9, n));
    }

    /** Üst üste binen tepe noktalarını ayırır (piksel uzayında itme, alanın içinde kalır). F: { hx, hy, b } */
    function ayir(F, a) {
        const S = sinir(a);
        const n = F.length;
        if (!n) return;
        let P = kutular(F, a, S), kalan = itele(P, a, S);
        // İtme sıkıştıysa: soldan sağa sırayı koruyup şaşırtmalı satırlardan yeniden başla, en iyisini tut
        for (let satir = 1; satir <= 4 && kalan > 2; satir++) {
            const sirali = F.slice().sort((p, q) => p.hx - q.hx), eski = F.map((f) => [f.hx, f.hy]);
            sirali.forEach((f, i) => { f.hx = orta(i, n); f.hy = satir < 2 ? f.hy : (i % satir) / (satir - 1); });
            const Q = kutular(F, a, S), k = itele(Q, a, S);
            F.forEach((f, i) => { [f.hx, f.hy] = eski[i]; });
            if (k < kalan) { kalan = k; P = Q; }
        }
        for (const p of P) {
            p.f.hx = (p.x - S.x0(p.f.b)) / Math.max(1, S.x1(p.f.b) - S.x0(p.f.b));
            p.f.hy = (p.y - S.y0(p.f.b)) / Math.max(1, S.y1(p.f.b) - S.y0(p.f.b));
        }
    }
    const kutular = (F, a, S) => F.map((f) => ({ x: S.x0(f.b) + f.hx * (S.x1(f.b) - S.x0(f.b)), y: S.y0(f.b) + f.hy * (S.y1(f.b) - S.y0(f.b)), w: BICIM[f.b].w * a.r, h: (BICIM[f.b].u + BICIM[f.b].a) / 2 * a.r, f }));
    function itele(P, a, S) {                                // döner: kalan en büyük binme (px)
        let en = 0;
        for (let n = 0; n < 160; n++) {
            let hareket = 0;
            en = 0;
            for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
                const p = P[i], q = P[j], dx = q.x - p.x, dy = q.y - p.y;
                const ox = p.w + q.w + 8 - Math.abs(dx), oy = p.h + q.h - 2 - Math.abs(dy);
                if (ox <= 0 || oy <= 0) continue;
                hareket += Math.min(ox, oy); en = Math.max(en, Math.min(ox, oy));
                if (ox * 0.8 < oy) { const k = (dx < 0 || (dx === 0 && i % 2) ? -1 : 1) * ox * 0.28; p.x -= k; q.x += k; } else { const k = (dy < 0 || (dy === 0 && i % 2) ? -1 : 1) * oy * 0.28; p.y -= k; q.y += k; }
            }
            if (a.engel) for (const p of P) {                 // Zıp'ın önünde sayı durmasın: yana ya da yukarı
                const dx = p.x - a.engel.x, ox = p.w + a.engel.w + 4 - Math.abs(dx), oy = p.y + BICIM[p.f.b].h * a.r + 4 - a.engel.ust;
                if (ox <= 0 || oy <= 0) continue;
                hareket += Math.min(ox, oy); en = Math.max(en, Math.min(ox, oy));
                if (oy < ox || p.y - oy > S.y0(p.f.b)) p.y -= oy * 0.5; else p.x += (dx < 0 ? -1 : 1) * ox * 0.5;
            }
            for (const p of P) { p.x = Math.max(S.x0(p.f.b), Math.min(S.x1(p.f.b), p.x)); p.y = Math.max(S.y0(p.f.b), Math.min(S.y1(p.f.b), p.y)); }
            if (hareket < 0.5) break;
        }
        return en;
    }
    /** Tepe noktalarının gezebileceği kutu: fener bütün uçuşta yatayda, tepede de dikeyde ekranda kalır */
    function sinir(a) {
        const kenar = 6 + (a.salinim || 0), en = Math.min(a.w, Math.max(a.h * 1.62, 520)), k = (a.w - en) / 2;   // çok geniş ekranda fenerler ortada toplanır
        return {
            x0: (b) => k + kenar + BICIM[b].w * a.r, x1: (b) => a.w - k - kenar - BICIM[b].w * a.r,
            y0: (b) => a.ust + 4 + BICIM[b].u * a.r, y1: (b) => Math.max(a.ust + 8 + BICIM[b].u * a.r, a.alt - (BICIM[b].a - 0.35) * a.r),
        };
    }

    /* ── Oyun ── */
    const SURE = { basla: 1.7, degis: 1.5, ara: 1.5, yanma: 1.5, sonme: 1.6, kacis: 1.35, dagilma: 2.0, gecis: 0.45, sonuk: 0.5 };
    const DAGILMA = 2;                                   // bir dalgada bu kadar yanlışta fenerler dağılır, sıradaki dalga gelir
    // Bölüm palamut bitmeden 8 dalgayı tamamlayınca geçilir; palamut hep ekrandadır, başka gizli sınır yoktur.
    // Yanlış fener 1 götürür, hiç dokunulmayan dalga 1 götürür, yanlışsız dalga 1 getirir. Sayılar robotlarla ölçüldü (karalayan ≤ %1)
    // Aynı bölümde iki kez kalan çocuk 1 fazla palamutla başlar. (Uçuşu uzatmak denendi, robotta işe yaramadı: uzun süre daha çok yanlış dokunuş getirdi)
    const HAK = 5, HAK_EN = 7, KOLAY_KALMA = 2;

    function kur(bolum, alan, rastgele, kalma = 0) {
        const R = rastgele || Math.random;
        const O = {
            bolum, alan: { ...alan }, R, t: 0, faz: 'kural', fazT: 0, dalgaNo: -1, kural: null, fenerler: [], kuyruk: [], serit: null, no: 1,
            puan: 0, kombo: 0, enKombo: 0, sonuk: 0, dalgaYanlis: 0, dalgaYakilan: 0, yakilan: 0, yanlis: 0, toplam: dogruSay(bolum), hak: HAK + (kalma >= KOLAY_KALMA ? 1 : 0), hakBitti: false, kacanlar: [], yanlislar: [], son: [], olaylar: [], sonuc: null,
        };
        O.alan.salinim = bolum.ruzgar ? salinimBoyu(O.alan, bolum.ruzgar) : 0;
        O.kural = kural(kuralNo(bolum, 0));
        O.olaylar.push({ tip: 'kural', kural: O.kural, ilk: true });
        return O;
    }
    const kuralNo = (b, d) => b.kurallar[b.sira ? b.sira[d] : 0];
    const salinimBoyu = (a, g) => Math.min(26, a.w * 0.035) * g;
    function alanDegis(O, alan) {
        O.alan = { ...alan, salinim: O.bolum.ruzgar ? salinimBoyu(alan, O.bolum.ruzgar) : 0 };
        // Havadakiler ile aynı öbekte sırasını bekleyenler birlikte ayrılır; yeni ekrana çok gelen bekleyenler ayrı öbek olur
        const havada = O.fenerler.filter((f) => f.durum === 'ucus'), on = (O.kuyruk[0] || []).filter((f) => f.durum === 'bekliyor');
        const tasan = on.splice(Math.max(0, tavan(O.alan, havada.concat(on).some((f) => f.b === 'genis')) - havada.length));
        if (tasan.length) {
            const d0 = Math.min(...tasan.map((f) => f.dogus));
            for (const f of tasan) f.dogus -= d0;
            O.kuyruk.splice(0, 1, O.kuyruk[0].filter((f) => !tasan.includes(f)), tasan);
        }
        ayir(havada.concat(on), O.alan);
        for (const obek of O.kuyruk.slice(1)) ayir(obek, O.alan);
    }

    /** Dalgayı kurar: diziliş + desen ('oxxo': o doğru, x çeldirici) → sıraya giren fenerler */
    function dalgaKur(O, d) {
        const b = O.bolum, [diz, desen] = b.dalgalar[d].split(' '), n = desen.length, K = O.kural, S = secici(O.R);
        const ayna = O.R() < 0.5, u = b.dalgalar.length < 2 ? 0 : d / (b.dalgalar.length - 1);
        const T = b.ucus[0] + (b.ucus[1] - b.ucus[0]) * u, pasta = K.dogru[0].tur === 'kesir' && d < (b.pasta || 0);
        const F = [];
        for (let i = 0; i < n; i++) {
            const dogru = desen[i] === 'o', ic = uret(K, dogru, O.R, O.son, F.map((f) => f.yazi));
            O.son.push(ic.yazi);
            const [x, y, g] = DIZI[diz](i, n), bicim = ic.tur === 'islem' || pasta ? 'genis' : ic.tur === 'kesir' ? 'uzun' : S.sec(['yuvarlak', 'yuvarlak', 'altigen']);
            F.push({ ...ic, id: O.no++, kural: K, dogru, pasta, b: bicim, hx: ayna ? 1 - x : x, hy: Math.max(0, Math.min(1, y + (O.R() - 0.5) * 0.10)), g, T, t: 0, durum: 'bekliyor', durumT: 0, ac: b.gec || 0, faz: O.R() * 6.28 });
            // Aynı sayı peş peşe dalgalarda dönmesin; küçük havuzda (eşit kesirler) bekleme kısalır
            const en = Math.min(14, Math.floor(Math.min(K.dogru.length, K.yanlis.length) * 0.75));
            while (O.son.length > Math.max(3, en)) O.son.shift();
        }
        O.dalgaYanlis = O.dalgaYakilan = 0;
        // Dar ekranda kalabalık dalga öbek öbek yükselir
        const en = tavan(O.alan, F.some((f) => f.b === 'genis')), obekSay = Math.ceil(n / en), obekN = Math.ceil(n / obekSay);
        O.kuyruk = [];
        for (let k = 0; k < obekSay; k++) {
            const obek = F.slice(k * obekN, (k + 1) * obekN);
            if (obekSay > 1) obek.forEach((f, i) => { const [x, y, g] = DIZI[diz === 'iki' ? 'zikzak' : diz](i, obek.length); f.hx = ayna ? 1 - x : x; f.hy = y; f.g = g; });
            ayir(obek, O.alan);
            const g0 = Math.min(...obek.map((f) => f.g)), yay = Math.min(0.42 * T, 0.26 * obek.length);
            for (const f of obek) f.dogus = (f.g - g0) * yay;
            O.kuyruk.push(obek);
        }
        O.obekT = 0;
    }

    /** Uçuş eğrisi: hızlı çık, tepede asılı kal, yavaş in. u: 0-1 → 0 (yerde) … 1 (tepede) */
    function yukseklik(u) {
        if (u <= 0) return 0;
        if (u < 0.30) return 1 - (1 - u / 0.30) ** 3;
        if (u < 0.72) return 1 - 0.05 * ((u - 0.30) / 0.42) ** 2;
        const k = Math.min(1, (u - 0.72) / 0.28);
        return 0.95 * (1 - k * k * (1.6 - 0.6 * k));
    }
    function konum(O, f) {
        const a = O.alan, S = sinir(a), B = BICIM[f.b], u = f.t / f.T;
        const tx = S.x0(f.b) + f.hx * (S.x1(f.b) - S.x0(f.b)), ty = S.y0(f.b) + f.hy * (S.y1(f.b) - S.y0(f.b));
        const y0 = a.alt + (B.u + 0.5) * a.r, yp = a.alt - 0.55 * a.r;      // y0: çalının altında; yp: kaçan doğru fenerin gösterildiği yer
        const h = yukseklik(u), alt = u < 0.5 ? y0 : f.dogru ? yp : y0;
        let x = tx, y = alt + (ty - alt) * h;
        if (u < 0.30) x = tx + (a.w / 2 - tx) * 0.16 * (1 - h);         // ortadan hafifçe açılarak yükselir
        if (a.salinim) x += a.salinim * Math.sin(O.t * 1.7);             // rüzgâr: bütün fenerler birlikte
        if (h > 0.9) y += Math.sin(O.t * 2.1 + f.faz) * a.r * 0.05;
        return { x, y, u };
    }
    const acikMi = (f) => f.t >= f.ac;                               // sayısı göründü mü (geç açılan fener)
    const dokunulur = (O, f) => f.durum === 'ucus' && acikMi(f) && f.y < O.alan.alt + 0.25 * O.alan.r;

    function bitti(O, f, durum) { f.durum = durum; f.durumT = 0; }

    /** Fener yakma denemesi. true: doğru, false: yanlış */
    function yak(O, f) {
        if (O.faz !== 'dalga' || O.sonuk > 0 || !dokunulur(O, f)) return null;
        if (f.kural.test(f)) {
            O.kombo = Math.min(4, O.kombo + 1); O.enKombo = Math.max(O.enKombo, O.kombo);
            O.yakilan++; O.dalgaYakilan++; O.puan += 25 * O.kombo;
            bitti(O, f, 'yandi');
            O.olaylar.push({ tip: 'yandi', f, x: f.x, y: f.y, puan: 25 * O.kombo, kombo: O.kombo });
            return true;
        }
        O.kombo = 0; O.yanlis++; O.sonuk = SURE.sonuk;               // ışık söner, biraz sonra yeniden yanar: karalamak işe yaramaz
        O.yanlislar.push({ yazi: f.yazi, neden: f.kural.neden(f) });
        bitti(O, f, 'sondu');
        O.olaylar.push({ tip: 'yanlis', f, x: f.x, y: f.y, neden: f.kural.neden(f) });
        O.dalgaYanlis++;
        hakDegis(O, -1, 'yanlis');
        if (O.hakBitti || O.dalgaYanlis >= DAGILMA) dagit(O);
        return false;
    }
    function hakDegis(O, k, neden) {
        const n = Math.max(0, Math.min(HAK_EN, O.hak + k));
        if (n === O.hak) return;
        O.hak = n; O.hakBitti = n === 0;
        O.olaylar.push({ tip: 'hak', k, neden });
    }
    /** Dalga dağılır: havadaki doğrular yanmadan işaretlenip gösterilir (kaçan sayılır), çeldiriciler solar. Karalayan böylece kazanamaz. */
    function dagit(O) {
        const yanacakti = [];
        const kalan = O.fenerler.filter((f) => f.durum === 'ucus').concat(O.kuyruk.flat().filter((f) => f.durum === 'bekliyor'));
        for (const f of kalan) {
            const havada = f.durum === 'ucus';
            if (f.dogru) { O.kacanlar.push(f.yazi); if (havada) yanacakti.push(f.yazi); }
            bitti(O, f, f.dogru && havada ? 'dagildi' : 'gecti');
        }
        O.kuyruk = [];
        O.olaylar.push({ tip: 'dagildi', kalan: yanacakti, yanlis: O.dalgaYanlis, hakBitti: O.hakBitti });
    }
    // Elipsle doğru parçası: elips birim çembere ölçeklenir. Döner: ilk değdiği yer (0-1) ya da -1
    function deger(x1, y1, x2, y2, f, r, pay) {
        const B = BICIM[f.b], rx = B.w * r + pay, ry = B.h * r + pay;
        const ax = (x1 - f.x) / rx, ay = (y1 - f.y) / ry, dx = (x2 - x1) / rx, dy = (y2 - y1) / ry;
        if (ax * ax + ay * ay <= 1) return 0;
        const A = dx * dx + dy * dy;
        if (A < 1e-9) return -1;
        const b = ax * dx + ay * dy, D = b * b - A * (ax * ax + ay * ay - 1);
        if (D < 0) return -1;
        const t = (-b - Math.sqrt(D)) / A;
        return t >= 0 && t <= 1 ? t : -1;
    }
    function dokun(O, x, y) {
        O.serit = { x, y, n: 0, kopuk: false };
        if (O.faz !== 'dalga' || O.sonuk > 0) { O.serit.kopuk = O.sonuk > 0; return null; }
        let en = null, eu = Infinity;
        for (const f of O.fenerler) if (dokunulur(O, f) && deger(x, y, x, y, f, O.alan.r, PAY) === 0) { const u = Math.hypot(x - f.x, y - f.y); if (u < eu) { eu = u; en = f; } }
        return en ? sonucla(O, en, x, y) : null;
    }
    function kaydir(O, x, y) {
        const s = O.serit;
        if (!s) return;
        const x1 = s.x, y1 = s.y;
        s.x = x; s.y = y;
        if (s.kopuk || O.faz !== 'dalga') return;
        // Çeldirici, görünen kâğıdına değilince sayılır (yanından geçmek yanlış değil); doğruda küçük bir pay var
        const V = [];
        for (const f of O.fenerler) if (dokunulur(O, f)) { const t = deger(x1, y1, x, y, f, O.alan.r, f.dogru ? PAY * 0.4 : 0); if (t >= 0) V.push([t, f]); }
        V.sort((a, b) => a[0] - b[0]);
        for (const [t, f] of V) if (sonucla(O, f, x1 + (x - x1) * t, y1 + (y - y1) * t) === false) return;
    }
    function sonucla(O, f, x, y) {
        const s = O.serit, d = yak(O, f);
        if (d === true) s.n++;
        else if (d === false) { s.kopuk = true; O.olaylar.push({ tip: 'koptu', x, y }); zincir(O); }
        return d;
    }
    function zincir(O) {
        const s = O.serit;
        if (s.n >= 3) { const p = s.n * 25; O.puan += p; O.olaylar.push({ tip: 'zincir', n: s.n, puan: p, x: s.x, y: s.y }); }
        s.n = 0;
    }
    function birak(O) { if (O.serit) { zincir(O); O.serit = null; } }

    function adim(O, dt) {
        O.t += dt; O.fazT += dt; O.sonuk = Math.max(0, O.sonuk - dt);
        for (const f of O.fenerler) {
            f.durumT += dt;
            if (f.durum === 'ucus') {
                f.t += dt;
                const p = konum(O, f);
                f.x = p.x; f.y = p.y;
                if (p.u >= 1) {
                    if (f.dogru) { bitti(O, f, 'kacti'); O.kombo = 0; O.kacanlar.push(f.yazi); O.olaylar.push({ tip: 'kacti', f, x: f.x, y: f.y }); } else bitti(O, f, 'indi');
                }
            }
        }
        O.fenerler = O.fenerler.filter((f) => !(f.durum === 'indi' || (f.durum === 'yandi' && f.durumT > SURE.yanma) || (f.durum === 'sondu' && f.durumT > SURE.sonme) || (f.durum === 'kacti' && f.durumT > SURE.kacis) || (f.durum === 'dagildi' && f.durumT > SURE.dagilma) || (f.durum === 'gecti' && f.durumT > SURE.gecis)));

        if (O.faz === 'kural') {
            if (O.fazT >= (O.dalgaNo < 0 ? O.bolum.kart || SURE.basla : SURE.degis)) { O.dalgaNo++; dalgaKur(O, O.dalgaNo); gec(O, 'dalga'); O.olaylar.push({ tip: 'dalga', no: O.dalgaNo }); }
        } else if (O.faz === 'dalga') {
            const havada = O.fenerler.filter((f) => f.durum === 'ucus');
            if (O.kuyruk.length) {
                O.obekT += dt;
                const obek = O.kuyruk[0];
                for (const f of obek) if (f.durum === 'bekliyor' && O.obekT >= f.dogus) { f.durum = 'ucus'; const p = konum(O, f); f.x = p.x; f.y = p.y; O.fenerler.push(f); havada.push(f); O.olaylar.push({ tip: 'dogdu', f }); }
                // sıradaki öbek, öndeki inerken yükselir
                if (obek.every((f) => f.durum !== 'bekliyor' && (f.durum !== 'ucus' || f.t / f.T > 0.80))) { O.kuyruk.shift(); O.obekT = 0; }
            }
            const kalan = havada.some((f) => f.dogru && f.durum === 'ucus') || O.kuyruk.some((ob) => ob.some((f) => f.durum === 'bekliyor'));
            if (!kalan) {                                                // doğrular bitti: çeldiriciler sönüp dağılır, beklenmez
                for (const f of havada) if (f.durum === 'ucus') bitti(O, f, 'gecti');
                O.kuyruk = [];
                birak(O);
                if (!O.dalgaYakilan && !O.dalgaYanlis) hakDegis(O, -1, 'bos'); else if (!O.dalgaYanlis) hakDegis(O, 1, 'temiz');
                gec(O, 'ara');
            }
        } else if (O.faz === 'ara') {
            if (O.fazT >= SURE.ara && !O.fenerler.some((f) => (f.durum === 'kacti' && f.durumT < 1.0) || (f.durum === 'dagildi' && f.durumT < 1.7) || (f.durum === 'sondu' && f.durumT < 1.1))) {
                if (O.hakBitti || O.dalgaNo + 1 >= O.bolum.dalgalar.length) { gec(O, 'bitti'); O.fenerler = O.fenerler.filter((f) => f.durum === 'yandi'); O.sonuc = sonuc(O); O.olaylar.push({ tip: 'bitti', sonuc: O.sonuc }); return; }
                const sonraki = kuralNo(O.bolum, O.dalgaNo + 1);
                if (sonraki !== O.kural.kimlik) { O.kural = kural(sonraki); O.son = []; O.fenerler = O.fenerler.filter((f) => f.durum === 'yandi'); gec(O, 'kural'); O.olaylar.push({ tip: 'kural', kural: O.kural, ilk: false }); } else { O.dalgaNo++; dalgaKur(O, O.dalgaNo); gec(O, 'dalga'); O.olaylar.push({ tip: 'dalga', no: O.dalgaNo }); }
            }
        }
    }
    function gec(O, faz) { O.faz = faz; O.fazT = 0; }

    /** Bölüm sonunda palamutu kalan geçer; yıldızı yaktığı fenerler ve yanlışları belirler */
    function sonuc(O) {
        const oran = O.yakilan / O.toplam, gecti = !O.hakBitti;
        const yildiz = !gecti ? 0 : oran >= 0.92 && O.yanlis <= 1 ? 3 : oran >= 0.8 && O.yanlis <= 4 ? 2 : 1;
        return { gecti, yildiz, oran, yakilan: O.yakilan, toplam: O.toplam, yanlis: O.yanlis, dalga: O.dalgaNo + (O.hakBitti ? 0 : 1), puan: O.puan, enKombo: O.enKombo, kacanlar: O.kacanlar.slice(), yanlislar: O.yanlislar.slice() };
    }
    /** Bölümde yanacak bütün fenerler (dalgaların desenlerinden) */
    const dogruSay = (b) => b.dalgalar.reduce((s, d) => s + d.split(' ')[1].split('o').length - 1, 0);

    /** Klavye: (x, y)'den yöne en yakın dokunulur fener. yon: [dx, dy] ya da null (en yakın) */
    function enYakin(O, x, y, yon, haric) {
        let en = null, eu = Infinity;
        for (const f of O.fenerler) {
            if (f === haric || !dokunulur(O, f)) continue;
            const dx = f.x - x, dy = f.y - y;
            let u = Math.hypot(dx, dy);
            if (yon) { const ileri = dx * yon[0] + dy * yon[1], yan = Math.abs(dx * yon[1]) + Math.abs(dy * yon[0]); if (ileri < 4) continue; u = ileri + yan * 1.8; }
            if (u < eu) { eu = u; en = f; }
        }
        return en;
    }

    /* ── Kayıt: eski { plays, cuts, best{1-4} } okunur; bolum: { '1-1': yıldız } eklenir ── */
    const BASAMAK = [1, 2, 3, 3, 4];                                    // bahçe → eski zorluk basamağı
    function kayitOku(ham) {
        let k = {};
        try { k = JSON.parse(ham) || {}; } catch (e) { /* bozuk kayıt: baştan */ }
        if (typeof k !== 'object' || Array.isArray(k)) k = {};
        const say = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0), K = { ...k, plays: say(k.plays), cuts: say(k.cuts), best: {}, bolum: {} };
        for (const t of [1, 2, 3, 4]) K.best[t] = say(k.best && k.best[t]);
        if (k.bolum && typeof k.bolum === 'object') for (const [a, v] of Object.entries(k.bolum)) if (/^[1-5]-[1-5]$/.test(a) && say(v)) K.bolum[a] = Math.min(3, Math.round(+v));
        // Eski sürümde oynamış çocuk: ulaştığı basamağın bahçeleri açık gelir (yalnız ilk okumada hesaplanır)
        if (Array.isArray(k.acik)) K.acik = k.acik.filter((n) => n >= 1 && n <= 5);
        else { const en = Math.max(0, ...[1, 2, 3, 4].filter((t) => K.best[t] > 0 && !k.bolum)); K.acik = BASAMAK.map((t, i) => (t <= en ? i + 1 : 0)).filter(Boolean); }
        return K;
    }
    const bahceAcik = (K, b) => b === 1 || K.acik.includes(b) || (K.bolum[`${b - 1}-5`] || 0) > 0;
    const bolumAcik = (K, b, n) => bahceAcik(K, b) && (n === 1 || (K.bolum[`${b}-${n - 1}`] || 0) > 0 || (K.bolum[`${b}-${n}`] || 0) > 0);
    /** Kaldığı yer: açık olup yıldızı olmayan bölümlerin en ilerisi; hepsi bittiyse 1-1 */
    function siradaki(K) {
        for (let b = 5; b >= 1; b--) if (bahceAcik(K, b)) for (let n = 1; n <= 5; n++) if (!K.bolum[`${b}-${n}`]) return [b, n];
        for (let b = 1; b <= 5; b++) for (let n = 1; n <= 5; n++) if (!K.bolum[`${b}-${n}`]) return [b, n];
        return [1, 1];
    }

    const Motor = { kural, coz, uret, asalMi, kareMi, kars, BICIM, DIZI, PAY, SURE, HAK, HAK_EN, DAGILMA, BASAMAK, tavan, sinir, ayir, kur, adim, dokun, kaydir, birak, yak, konum, dokunulur, acikMi, enYakin, alanDegis, sonuc, dogruSay, kayitOku, bahceAcik, bolumAcik, siradaki };
    if (typeof module !== 'undefined' && module.exports) module.exports = Motor; else kok.SayiMotor = Motor;
}(typeof window !== 'undefined' ? window : globalThis));
