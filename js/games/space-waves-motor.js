/* ============================================
   SPACE WAVES — kurallar (DOM'suz; Node testi: tests/space-waves-motor.mjs)
   --------------------------------------------
   Roket dalga çizer: dokununca yön değişir. Yol kapılarla bölünür (ara). Her ara tohumla üretilir ve ileriye bakan
   aramayla (pilot) çarpmadan geçilebildiği doğrulanır; ışık topları o pilotun çizdiği yola dizilir.
   Zaman yalnız adim() ile akar (1/60 sn): mola her şeyi durdurur, hız ekran tazelemesine bağlı değildir.
     u = SwMotor.ucus({ mod: 'rota', rota: 1, tohum: 5 });  SwMotor.dokun(u);  SwMotor.adim(u);  u.olay
     durumlar: bekle → uc ⇄ duz → suzul → soru → gec → … → indi | bitti   (kalkan bitince: tasi)
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.SwMotor = kur();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const ADIM = 1 / 60, YUK = 420, ORTA = 210;
    const IVME = 380, ENHIZ = 170, DONUS = 0.30;                 // dalganın hissi: bu üç sayı eski oyundan aynen gelir
    const YARICAP = 14, KENAR = 18, SEKME = 60;
    const ILK = 520, SONBOS = 260, DUR = 78;                     // kapıdan sonra ilk engel, kapıdan önce boşluk, kapının önünde durma payı
    const KORU = 1.5, TASI = 0.9, DUZ = 1.2, GEC = 0.6, INIS = 820;
    const KAPI = 5, GEREK = 4, KALKAN = 3, DONUS_HAKKI = 2;
    const DOLUM = 2, ODUL = 5, TEKRAR = 2;                       // Sonsuz Uçuş: iki doğru bir kalkan doldurur, kalkanlar tamsa doğru +5 ışıktır; kaçırılan soru iki kapı sonra yine gelir

    /* tur: aralarda çıkan engeller; yeni: ilk arada tek başına tanıtılan */
    const ROTA = [
        { ad: 'Ay', g: 'ay', konu: 1, hiz: 150, uzun: 1400, ara: 430, bosluk: 0, tur: ['kaya'], yeni: 'yol' },
        { ad: 'Venüs', g: 'venus', konu: 2, hiz: 158, uzun: 1450, ara: 400, bosluk: 0, tur: ['kaya', 'sutun'], yeni: 'sutun' },
        { ad: 'Merkür', g: 'merkur', konu: 3, hiz: 166, uzun: 1500, ara: 380, bosluk: 210, tur: ['kaya', 'sutun', 'gecit'], yeni: 'gecit' },
        { ad: 'Mars', g: 'mars', konu: 4, hiz: 172, uzun: 1550, ara: 370, bosluk: 200, tur: ['sutun', 'gecit', 'kaya'], yeni: 'halka', halka: 0.5 },
        { ad: 'Ceres', g: 'ceres', konu: 5, hiz: 178, uzun: 1600, ara: 350, bosluk: 195, tur: ['salinan', 'kaya', 'gecit'], yeni: 'salinan', halka: 0.3 },
        { ad: 'Jüpiter', g: 'jupiter', konu: 6, hiz: 184, uzun: 1650, ara: 340, bosluk: 190, tur: ['gecit', 'salinan', 'sutun'], halka: 0.3 },
        { ad: 'Satürn', g: 'saturn', konu: 7, hiz: 190, uzun: 1700, ara: 330, bosluk: 185, tur: ['gecit', 'kaya', 'salinan'], halka: 0.7 },
        { ad: 'Uranüs', g: 'uranus', konu: 8, hiz: 196, uzun: 1750, ara: 320, bosluk: 180, tur: ['gecit', 'gecit', 'salinan'], yeni: 'tunel', halka: 0.3 },
        { ad: 'Neptün', g: 'neptun', konu: 9, hiz: 202, uzun: 1800, ara: 310, bosluk: 175, tur: ['gecit', 'salinan', 'kaya', 'sutun'], halka: 0.4 },
        { ad: 'Plüton', g: 'pluton', konu: 10, hiz: 208, uzun: 1850, ara: 300, bosluk: 170, tur: ['gecit', 'salinan', 'gecit', 'kaya'], halka: 0.4 },
    ];

    function rasgele(t) {
        return function () {
            t |= 0; t = t + 0x6D2B79F5 | 0;
            let x = Math.imul(t ^ t >>> 15, 1 | t);
            x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
            return ((x ^ x >>> 14) >>> 0) / 4294967296;
        };
    }
    const kis = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ---------- fizik ---------- */
    const cevir = (s) => { s.yon = -s.yon; s.vy = s.yon * ENHIZ * DONUS; };
    /** Bir adım uçuş. Üst ve alt kenar yumuşaktır: zarar vermez, geri yaylandırır. Kenara değdiyse true. */
    function uc(s, hiz) {
        s.vy = kis(s.vy + IVME * s.yon * ADIM, -ENHIZ, ENHIZ);
        s.y += s.vy * ADIM;
        s.x += hiz * ADIM;
        s.t += ADIM;
        if (s.y < KENAR) { s.y = KENAR; s.vy = SEKME; s.yon = 1; return true; }
        if (s.y > YUK - KENAR) { s.y = YUK - KENAR; s.vy = -SEKME; s.yon = -1; return true; }
        return false;
    }
    const kayaY = (o, t) => (o.sal ? o.y + Math.sin(t * 1.6 + o.faz) * o.sal : o.y);
    /** Değen engelin sırası ya da -1. pay: pilot için güvenlik payı. */
    function deger(L, x, y, t, pay) {
        const p = pay || 0;
        for (let i = 0; i < L.length; i++) {
            const o = L[i];
            if (o.c) {
                const dx = x - o.x;
                if (Math.abs(dx) > o.c + 40) continue;
                const dy = y - kayaY(o, t), r = o.c + YARICAP - 3 + p;
                if (dx * dx + dy * dy < r * r) return i;
            } else {
                if (x < o.x - 40 || x > o.x + o.w + 40) continue;
                const cx = kis(x, o.x, o.x + o.w), cy = kis(y, o.a, o.b), r = YARICAP - 2 + p;
                if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return i;
            }
        }
        return -1;
    }

    /* ---------- pilot: ileriye bakan arama ---------- */
    /** 0,1 sn'de bir karar: çevirmeden gidebiliyorsa gider. pay: engelden uzak durma, ic: kenara yaklaşma sınırı. */
    function pilotKarar(L, hiz, s, ayar) {
        const pay = (ayar && ayar.pay) || 0, ic = (ayar && ayar.ic) || KENAR, uf = (ayar && ayar.uf) || 1.5, ADM = 6;
        let sinir = 0, sec = 0;
        const gecer = (q) => q.y > ic && q.y < YUK - ic && deger(L, q.x, q.y, q.t, pay) < 0;
        function ara(q, d, ilk) {
            if (++sinir > 3000 || d <= 0) return true;
            for (let c = 0; c < 2; c++) {
                const k = { x: q.x, y: q.y, vy: q.vy, yon: q.yon, t: q.t };
                if (c) cevir(k);
                let iyi = true;
                for (let i = 0; i < ADM && iyi; i++) { uc(k, hiz); iyi = gecer(k); }
                if (iyi && ara(k, d - ADM * ADIM, false)) { if (ilk) sec = c; return true; }
            }
            return false;
        }
        const iyi = ara(s, uf, true);
        return { cevir: sec === 1, iyi };
    }
    /** Arayı baştan sona uçar; yolu ({x, y} her adımda) ya da null döndürür. */
    function pilotYolu(ara, hiz, x0, yon, ayar) {
        const s = { x: x0, y: ORTA, vy: 0, yon, t: x0 / hiz }, yol = [];
        for (let i = 0; s.x < ara.uzun - SONBOS + 40; i++) {
            if (i % 6 === 0) {
                const k = pilotKarar(ara.engel, hiz, s, ayar);
                if (!k.iyi) return null;
                if (k.cevir) cevir(s);
            }
            uc(s, hiz);
            if (deger(ara.engel, s.x, s.y, s.t, 0) >= 0) return null;
            yol.push({ x: s.x, y: s.y });
        }
        return yol;
    }
    /** Engelsiz arada örnek dalga: eşit aralıklarla dokunan elin çizdiği yol. */
    function dalgaYolu(uzun, hiz, vurus) {
        const s = { x: 60, y: ORTA, vy: 0, yon: 1, t: 60 / hiz }, yol = [];
        let sayac = vurus * 0.5;
        cevir(s);
        while (s.x < uzun) {
            sayac -= ADIM;
            if (sayac <= 0) { cevir(s); sayac += vurus; }
            uc(s, hiz);
            yol.push({ x: s.x, y: s.y });
        }
        return yol;
    }

    /* ---------- yol üretimi ---------- */
    function engeller(r, rnd, uzun, no) {
        const L = [];
        let x = ILK, orta = ORTA, sira = 0;
        if (no === 0 && r.yeni === 'yol') return L;              // ilk rotanın ilk arası boş: ışık topları dalgayı öğretir
        const tek = no === 0 && r.yeni && r.yeni !== 'halka' ? (r.yeni === 'tunel' ? 'gecit' : r.yeni) : null;
        while (x < uzun - SONBOS) {
            const t = tek || r.tur[Math.floor(rnd() * r.tur.length)];
            if (t === 'kaya' || t === 'salinan') {
                const c = 26 + rnd() * 8, sal = t === 'salinan' ? 46 : 0;
                L.push({ tur: t, x, y: 90 + rnd() * 240, c, sal, faz: rnd() * 6.28, no: Math.floor(rnd() * 4), don: rnd() * 6.28 });
            } else if (t === 'sutun') {
                const h = 90 + rnd() * 90;
                L.push(rnd() < 0.5 ? { tur: t, x, w: 44, a: 0, b: h, ust: true } : { tur: t, x, w: 44, a: YUK - h, b: YUK, ust: false });
            } else {
                const enc = Math.min(120, r.ara * 0.30);
                orta = kis(orta + (rnd() * 2 - 1) * enc, 130, 290);
                L.push({ tur: 'gecit', x, w: 44, a: 0, b: orta - r.bosluk / 2, ust: true, cift: sira }, { tur: 'gecit', x, w: 44, a: orta + r.bosluk / 2, b: YUK, ust: false, cift: sira });
            }
            sira++;
            x += r.ara * (0.9 + rnd() * 0.25);
        }
        return L;
    }
    /** Yoldaki x'e en yakın y (yol eşit adımlıdır). */
    const yolY = (yol, x) => yol[kis(Math.round((x - yol[0].x) / (yol[1].x - yol[0].x)), 0, yol.length - 1)].y;

    /** Bir kapı arası: engeller + ışık topları + halkalar. Kusursuz pilot geçemezse sıradaki tohum denenir. */
    function araUret(r, tohum, no, seyrek) {
        for (let dene = 0; dene < 60; dene++) {
            const rnd = rasgele((tohum * 7919 + no * 104729 + dene * 15485863) | 0);
            const a = { uzun: r.uzun, engel: engeller(r, rnd, r.uzun, no), isik: [], halka: [], dene };
            let yol = null;
            if (!a.engel.length) yol = dalgaYolu(r.uzun - 200, r.hiz, 1.15);
            else {
                for (const p of [{ pay: 12, ic: 46 }, { pay: 7, ic: 32 }, { pay: 3, ic: KENAR + 4 }]) if ((yol = pilotYolu(a, r.hiz, 0, -1, p))) break;
                // En geç dokunan çocuk da geçebilsin: düz uçuşun sonundan, iki yöne de
                if (!yol || !pilotYolu(a, r.hiz, r.hiz * DUZ, 1) || !pilotYolu(a, r.hiz, r.hiz * DUZ, -1)) continue;
            }
            isikDiz(a, yol, r, rnd, no, seyrek);
            return a;
        }
        throw new Error('ara üretilemedi: ' + r.ad + ' ' + tohum);
    }
    function isikDiz(a, yol, r, rnd, no, seyrek) {
        const koy = (x) => { if (x >= yol[0].x && x < a.uzun - 170) a.isik.push({ x, y: yolY(yol, x) }); };
        const X = [...new Set(a.engel.map((o) => o.x))];
        if (seyrek) {                                            // Sonsuz Uçuş: eski oyundaki kadar toplanan (engel başına 0,55)
            for (const x of X) if (rnd() < 0.55) koy(x + r.ara * 0.45);
            return;
        }
        if (!X.length) { for (let x = yol[0].x + 40; x < a.uzun - 180; x += 52) koy(x); return; }
        for (const x of X) for (let i = -4; i <= 1; i++) koy(x + 22 + i * 46);
        if (r.halka) {
            for (let i = 0; i < X.length; i++) {
                if (!(rnd() < r.halka || (r.yeni === 'halka' && no === 0))) continue;
                const x = X[i] + r.ara * 0.5 + 26;
                if (x > a.uzun - SONBOS) continue;
                a.halka.push({ x, y: yolY(yol, x) });
                a.isik = a.isik.filter((o) => Math.abs(o.x - x) > 40);
            }
        }
    }

    /** Sonsuz Uçuş'un n. arası: hız ve engeller azar azar artar. */
    function sonsuzRota(n) {
        const tur = ROTA[Math.min(9, n)].tur;
        return { ad: 'Sonsuz', hiz: Math.min(244, 150 + 8 * n), uzun: 1700, ara: Math.max(250, 430 - 18 * n), bosluk: Math.max(150, 210 - 5 * n), tur, yeni: null };
    }

    /* ---------- uçuş ---------- */
    function ucus(o) {
        const son = o.mod === 'sonsuz', kolay = kis(o.kolay || 0, 0, 3);
        const u = { mod: son ? 'sonsuz' : 'rota', rota: o.rota || 1, tohum: (o.tohum === undefined ? Math.floor(Math.random() * 1e9) : o.tohum) | 0, kolay,
            durum: 'bekle', k: 0, x: 0, y: ORTA, vy: 0, yon: 1, t: 0, saat: 0, gecilen: 0, hizSimdi: 0,
            kalkan: KALKAN, dolum: 0, odul: '', yakit: 0, isik: 0, vurus: 0, donus: 0, koru: 0, sayac: 0, dogru: 0, yanlislar: [], sonuc: [], inisSoru: false, neden: '', olay: [], aralar: o.aralar || [] };
        if (!son) {
            const R = ROTA[u.rota - 1];
            u.r = Object.assign({}, R, { hiz: R.hiz * (1 - 0.06 * kolay), bosluk: R.bosluk * (1 + 0.08 * kolay) });
        }
        araHazirla(u);
        return u;
    }
    const araR = (u, k) => (u.mod === 'sonsuz' ? sonsuzRota(k) : u.r);
    /** Bu ara ve sıradakiler hazır olsun (kapının arkası da görünür). Üretim kapıda, roket dururken yapılır: uçuşta takılma olmaz. */
    function araHazirla(u, ileri) {
        for (let k = u.k; k <= u.k + (ileri || 1); k++) {
            if (u.aralar[k]) continue;
            if (u.mod === 'rota' && k > KAPI) break;
            if (u.mod === 'rota' && k === KAPI) {                 // inişten önceki kısa yol: yalnız ışık topları
                const a = { uzun: INIS, engel: [], isik: [], halka: [] };
                const yol = dalgaYolu(INIS - 200, u.r.hiz, 1.0);
                for (let x = 160; x < INIS - 260; x += 52) a.isik.push({ x, y: yolY(yol, x) });
                u.aralar[k] = a;
            } else u.aralar[k] = araUret(araR(u, k), u.tohum, k, u.mod === 'sonsuz');
        }
    }
    const hizi = (u) => araR(u, u.k).hiz;
    const yolu = (u) => u.gecilen + u.x;
    const skor = (u) => Math.floor(yolu(u) / 10) + u.isik * 10;   // eski listeyle karşılaştırılabilir: aynı formül

    /** Dokunuş: bekliyorsa kalkar, uçuyorsa yön değiştirir. Bir şey olduysa true. */
    function dokun(u) {
        if (u.durum === 'bekle' || u.durum === 'duz') { u.durum = 'uc'; u.yon = 1; cevir(u); u.olay.push('cevir'); return true; }
        if (u.durum === 'uc') { cevir(u); u.olay.push('cevir'); return true; }
        return false;
    }
    /** Kapıdaki yanıt. Rotada doğru yakıt ve kalkan verir; Sonsuz Uçuş'ta kalkanı yarım yarım doldurur, kalkanlar tamsa ışık verir.
        u.odul çocuğa ne kazandığını söyler: kalkan | dolum (yarım) | isik | '' ; roket gecir() ile yola çıkar. */
    function yanit(u, dogru) {
        if (u.durum !== 'soru' || u.yanitli) return false;
        u.yanitli = true;
        u.sonuc.push(!!dogru);
        u.odul = '';
        if (dogru) {
            u.yakit++;
            if (!u.inisSoru) u.dogru++;
            if (u.kalkan >= KALKAN) { if (u.mod === 'sonsuz') { u.isik += ODUL; u.odul = 'isik'; } } else if (u.mod === 'rota' || ++u.dolum >= DOLUM) { u.dolum = 0; u.kalkan++; u.odul = 'kalkan'; } else u.odul = 'dolum';
        } else if (!u.inisSoru) u.yanlislar.push(u.k);
        return true;
    }
    function gecir(u) {
        if (u.durum !== 'soru' || !u.yanitli) return false;
        u.durum = 'gec'; u.sayac = 0; u.yanitli = false;
        return true;
    }
    function sonuclandir(u) {
        if (u.yakit >= GEREK) { u.durum = 'indi'; u.olay.push('indi'); } else { u.durum = 'bitti'; u.neden = 'yakit'; u.olay.push('bitti'); }
    }
    function topla(u) {
        const a = u.aralar[u.k];
        for (const o of a.isik) if (!o.al && Math.abs(o.x - u.x) < 30 && Math.abs(o.y - u.y) < 34) { o.al = true; u.isik++; u.olay.push('isik'); }
        for (const o of a.halka) if (!o.al && u.x >= o.x && u.x < o.x + 12) { o.al = Math.abs(o.y - u.y) < 46 ? 1 : 2; if (o.al === 1) { u.isik += 5; u.olay.push('halka'); } }
    }

    /** 1/60 saniye ilerletir; olanlar u.olay dizisine yazılır (cevir, isik, halka, carpti, tasi, geldi, kapi, acildi, gecti, indi, bitti). */
    function adim(u) {
        const a = u.aralar[u.k], hiz = hizi(u);
        u.saat += ADIM;
        if (u.koru > 0) u.koru -= ADIM;
        switch (u.durum) {
        case 'duz':
            u.sayac += ADIM; u.x += hiz * ADIM; u.t = u.x / hiz; u.hizSimdi = hiz;
            topla(u);
            if (u.sayac >= DUZ) { u.durum = 'uc'; u.yon = 1; u.vy = 0; }
            break;
        case 'uc': {
            if (uc(u, hiz)) u.olay.push('kenar');
            u.hizSimdi = hiz;
            topla(u);
            const i = u.koru > 0 ? -1 : deger(a.engel, u.x, u.y, u.t, 0);
            if (i >= 0) {
                u.vurus++; u.kalkan--; u.koru = KORU; u.carpan = i;
                u.olay.push('carpti');
                if (u.kalkan <= 0) {
                    if (u.mod === 'sonsuz') { u.durum = 'bitti'; u.neden = 'kalkan'; u.olay.push('bitti'); return; }
                    u.donus++;
                    if (u.donus > DONUS_HAKKI) { u.durum = 'bitti'; u.neden = 'kalkan'; u.olay.push('bitti'); return; }
                    u.durum = 'tasi'; u.sayac = 0; u.x0 = u.x; u.y0 = u.y;
                    u.olay.push('tasi');
                    return;
                }
            }
            if (u.x >= a.uzun - SONBOS) u.durum = 'suzul';
            break;
        }
        case 'suzul': {                                          // kapıya kendiliğinden süzülür, önünde durur
            const kalan = a.uzun - DUR - u.x, acik = u.mod === 'rota' && u.k === KAPI && !u.yanlislar.length;
            u.vy += ((ORTA - u.y) * 26 - u.vy * 9) * ADIM;
            u.y += u.vy * ADIM;
            u.hizSimdi = acik ? hiz : Math.min(hiz, Math.max(26, kalan * 2.4));
            u.x += u.hizSimdi * ADIM; u.t += ADIM;
            topla(u);
            if (acik) {                                           // hepsi bilindi: iniş kapısı kendiliğinden yanar
                if (kalan < 120 && !u.acildi) { u.acildi = true; u.olay.push('acildi'); }
                if (u.x >= a.uzun) sonuclandir(u);
            } else if (kalan <= 1) {
                u.x = a.uzun - DUR; u.y = ORTA; u.vy = 0; u.hizSimdi = 0;
                u.durum = 'soru'; u.yanitli = false;
                u.inisSoru = u.mod === 'rota' && u.k === KAPI;
                araHazirla(u, 2);
                u.olay.push('kapi');
            }
            break;
        }
        case 'gec':
            u.sayac += ADIM;
            u.hizSimdi = Math.min(hiz, u.hizSimdi + hiz * ADIM / GEC * 1.6);
            u.x += u.hizSimdi * ADIM;
            if (u.x >= a.uzun) {
                if (u.inisSoru) { sonuclandir(u); return; }
                u.gecilen += a.uzun;
                u.k++; u.x = 0; u.t = 0; u.y = ORTA; u.vy = 0; u.yon = 1; u.sayac = 0; u.durum = 'duz';
                u.aralar[u.k - 2] = null;
                araHazirla(u);
                u.olay.push('gecti');
            }
            break;
        case 'tasi': {                                           // balon roketi son kapıya geri taşır
            u.sayac += ADIM;
            const q = kis(u.sayac / TASI, 0, 1), e = q * q * (3 - 2 * q);
            u.x = u.x0 * (1 - e); u.y = u.y0 + (ORTA - u.y0) * e - Math.sin(q * Math.PI) * 40;
            if (q >= 1) {
                u.x = 0; u.y = ORTA; u.vy = 0; u.t = 0; u.kalkan = KALKAN; u.koru = 0; u.sayac = 0; u.durum = 'duz';
                u.olay.push('geldi');
            }
            break;
        }
        default:
        }
    }

    const yildiz = (u) => (u.dogru === KAPI && u.vurus <= 1 ? 3 : u.vurus <= 4 ? 2 : 1);

    /* ---------- sorular ---------- */
    const karistir = (L, rnd) => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    /** Rotanın beş sorusu: önce kaçırılmış en çok bir soru, sonra görülmemişler, sonra en eski görülenler. */
    function rotaSorulari(banka, konu, kayit, rnd) {
        const B = banka.filter((s) => s.k === konu), gor = kayit.gor || [], yan = kayit.yan || [], L = [];
        const eski = karistir(B.filter((s) => yan.includes(s.id)), rnd)[0];
        if (eski) L.push(eski);
        for (const s of karistir(B.filter((q) => !gor.includes(q.id)), rnd)) if (L.length < KAPI && !L.includes(s)) L.push(s);
        for (const s of B.slice().sort((a, b) => gor.lastIndexOf(a.id) - gor.lastIndexOf(b.id))) if (L.length < KAPI && !L.includes(s)) L.push(s);
        return karistir(L, rnd);
    }
    /** Sonsuz Uçuş'un n. kapısındaki soru: konular sırayla zorlaşır, yakında sorulan yinelenmez.
        kacan: [{ id, n }] kaçırılan sorular ve kapıları; vakti gelen listeden düşer ve bir daha sorulur. */
    function sonsuzSoru(banka, n, sorulan, rnd, kacan) {
        const i = kacan ? kacan.findIndex((x) => n - x.n >= TEKRAR) : -1;
        if (i >= 0) { const [x] = kacan.splice(i, 1); return banka.find((s) => s.id === x.id); }
        const konu = n < 20 ? 1 + Math.floor(n / 2) : 1 + Math.floor(rnd() * 10);
        const B = banka.filter((s) => s.k === konu), taze = B.filter((s) => !sorulan.includes(s.id));
        const L = taze.length ? taze : B;
        return L[Math.floor(rnd() * L.length)];
    }
    /** Şıkları karıştırır; doğru şık aynı yere art arda en çok iki kez düşer. gecmis: son yerler (dizi, güncellenir). */
    function sikla(soru, rnd, gecmis) {
        const n = gecmis.length, yasak = n > 1 && gecmis[n - 1] === gecmis[n - 2] ? gecmis[n - 1] : -1;
        let yer;
        do yer = Math.floor(rnd() * 4); while (yer === yasak);
        const S = karistir(soru.o.slice(1), rnd);
        S.splice(yer, 0, soru.o[0]);
        gecmis.push(yer);
        return { id: soru.id, k: soru.k, s: soru.s, sik: S, dogru: yer, n: soru.n };
    }

    return { ADIM, YUK, ORTA, YARICAP, KENAR, ILK, SONBOS, DUR, KAPI, GEREK, KALKAN, DOLUM, ODUL, TEKRAR, INIS, DUZ, ROTA, rasgele, kis, uc, cevir, kayaY, deger, pilotKarar, pilotYolu, araUret, sonsuzRota,
        ucus, dokun, adim, yanit, gecir, yildiz, skor, yolu, hizi, araR, karistir, rotaSorulari, sonsuzSoru, sikla };
}));
