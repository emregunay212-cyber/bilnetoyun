/* ============================================
   Labirent Avcısı motoru — Zıp, bulutlar, harf taşları (DOM'suz; tarayıcı ve node ortak)
   --------------------------------------------
   Birim: 1 = iki oda ortası arası. Adım sabit (DT). Yön: 0 yukarı, 1 sağa, 2 aşağı, 3 sola.
     D = Motor.kur(bolum, { dik, tohum, kelimeler })   dik: labirent çevrilir (dar ekran)
     Motor.iste(D, [yon, yedekYon])                     basılı yönler, önceliklisi önde; boş dizi = bırakıldı
     Motor.dokun(D, yon)                                kısa basış: sıradaki odada bir kez denenir
     Motor.fiske(D, yon)                                ilk yol ayrımına ya da duvara kadar gider
     Motor.adim(D)                                      bir DT ilerletir; D.olaylar'a { tip, … } ekler
     Motor.cevir(D)                                     telefon döndü: her şey yerinde kalarak çevrilir
   Oyun kaybedilmez: buluta değince yalnız son harf başka odaya uçar, yanlış harfte yalnız "hatasız" yıldızı gider.
   ============================================ */
/* global module, require */
(function (kok) {
    'use strict';

    const Lab = typeof module !== 'undefined' && module.exports ? require('./labirent.js') : kok.Labirent;
    const DT = 1 / 120;
    const ZIP_HIZ = 3.1;
    const TAMPON = 0.35;                                    // erken basılan dönüş bu kadar hatırlanır (sn)
    const SERSEM = 1.2, DOKUNMA = 3, DON = 5, ARA = 1.7;
    const HUY = {
        uykulu: { hiz: 1.2 },
        merakli: { hiz: 1.45, gor: 4, ilgi: 3.6, dinlen: 4 },
        sakaci: { hiz: 1.55, gor: 6, ilgi: 4, dinlen: 4.5 },
    };
    const ALFABE = [...'ABCÇDEFGHIİKLMNOÖPRSŞTUÜVYZ'];
    const BENZER = { I: 'İ', İ: 'I', O: 'Ö', Ö: 'O', U: 'Ü', Ü: 'U', S: 'Ş', Ş: 'S', C: 'Ç', Ç: 'C', K: 'H', M: 'N', N: 'M', B: 'P', P: 'B', D: 'T', T: 'D' };
    const AYNA = [3, 2, 1, 0];                              // labirent çevrilince yönler

    const ters = (y) => (y + 2) % 4;
    /** Yaratığın yeri, oda biriminde */
    function konum(L, e) {
        const x = e.i % L.W, y = Math.floor(e.i / L.W);
        return e.y < 0 ? { x, y } : { x: x + Lab.DX[e.y] * e.t, y: y + Lab.DY[e.y] * e.t };
    }
    const yakinOda = (L, e) => (e.y >= 0 && e.t > 0.5 ? Lab.komsu(L, e.i, e.y) : e.i);
    const uzak = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const kelime = (D) => D.kelimeler[D.kNo];
    const siradaki = (D) => (D.ara > 0 || D.bitti ? '' : kelime(D)[D.hNo]);

    function kur(b, ayar) {
        const L = Lab.uret(b.w, b.h, { tohum: b.tohum, gecit: b.gecit || 0, halka: Math.max(...b.havuz.map((k) => k.length)) + (b.sahte || 0) + 3 });
        const rnd = Lab.rastgele(ayar.tohum || 1);
        const D = {
            b, L, dik: false, rnd, kelimeler: (ayar.kelimeler || b.havuz.slice(0, b.kac)).slice(),
            zip: { i: (b.h - 1) * b.w + Math.floor(b.w * (0.2 + 0.6 * Lab.rastgele(b.tohum)())), y: -1, t: 0, yon: 2, sersem: 0, dokunma: 1.5, kovuk: null },
            bulutlar: [], taslar: [], gizli: [], kNo: 0, hNo: 0, kure: null, kureHak: 0, kureT: 0, don: 0, ara: 0, bitti: false,
            sure: 0, gecen: 0, yanlis: 0, carpma: 0, olaylar: [], istek: [], tampon: null, fiske: -1, fiskeIlk: false, kovukKilit: false,
        };
        if (ayar.dik) cevir(D); else if (b.kovuk) Lab.kovukKoy(D.L);
        // bulutlar Zıp'tan ve birbirinden uzakta başlar
        const u = Lab.uzaklik(D.L, D.zip.i, true), n = b.w * b.h, tut = [];
        for (const huy of b.bulut) {
            let iyi = 0, puan = -1;
            for (let i = 0; i < n; i++) {
                const p = Math.min(u[i], 8) + Math.min(4, ...tut.map((o) => Math.abs(o % D.L.W - i % D.L.W) + Math.abs(Math.floor(o / D.L.W) - Math.floor(i / D.L.W)))) + rnd() * 1.5;
                if (!tut.includes(i) && p > puan) { puan = p; iyi = i; }
            }
            tut.push(iyi);
            D.bulutlar.push({ huy, i: iyi, y: -1, t: 0, son: -1, uyku: 0, kac: 0, ilgi: 0, dinlen: 2 });
        }
        kelimeKur(D);
        return D;
    }

    const dolu = (D) => new Set(D.taslar.map((t) => t.i));
    /** Taş ve küre konmayacak odalar: kovuk önü, bulutun altı, küre, Zıp'ın yolu; dar değilse kütük ağzı da (kütük taşın önünü örter) */
    function yasak(D, dar) {
        const s = new Set(D.L.kovuk.map((k) => k.oda));
        for (const b of D.bulutlar) { s.add(b.i); if (b.y >= 0) s.add(Lab.komsu(D.L, b.i, b.y)); }
        if (!dar) for (let i = 0; i < D.L.W * D.L.H; i++) for (const y of [1, 2]) if (Lab.aralik(D.L, i, y) === 2) { s.add(i); s.add(Lab.komsu(D.L, i, y)); }
        if (D.kure) s.add(D.kure.i);
        if (D.zip.y >= 0) { s.add(D.zip.i); s.add(Lab.komsu(D.L, D.zip.i, D.zip.y)); }
        return s;
    }
    /** Harf taşı adil bir odaya konur (labirent.js → yerBul) */
    function tasKoy(D, h, enAz, ucus) {
        let i = Lab.yerBul(D.L, dolu(D), yasak(D), yakinOda(D.L, D.zip), D.rnd, enAz);
        if (i < 0) i = Lab.yerBul(D.L, dolu(D), yasak(D, true), yakinOda(D.L, D.zip), D.rnd, 1);
        if (i < 0) return null;
        const t = { h, i, soluk: 0, icinde: false, yas: 0, ucus: ucus || null };
        D.taslar.push(t);
        return t;
    }
    function kelimeKur(D) {
        const k = [...kelime(D)], b = D.b;
        D.hNo = 0; D.gecen = 0; D.kure = null;
        const aday = Lab.karistir([...new Set(k.map((h) => BENZER[h]).filter(Boolean))], D.rnd).concat(Lab.karistir(ALFABE.slice(), D.rnd)), sahte = [];
        for (const h of aday) if (sahte.length < (b.sahte || 0) && !k.includes(h) && !sahte.includes(h)) sahte.push(h);
        // taşlar birer birer konur; sona kalana adil yer çıkmazsa baştan dizilir
        for (let k2 = 0; k2 < 60; k2++) { D.taslar = []; if (Lab.karistir(k.concat(sahte), D.rnd).every((h) => tasKoy(D, h, 3))) break; }
        D.gizli = b.yazi === 'gizli' ? Lab.karistir(k.map((h, i) => i).slice(1), D.rnd).slice(0, b.gizli) : b.yazi === 'yok' ? k.map((h, i) => i) : [];
        D.kureHak = b.kure || 0; D.kureT = 4;
        D.olaylar.push({ tip: 'yeni', kelime: kelime(D) });
    }

    /* ── Zıp ── */
    const kovukVar = (D, i) => D.L.kovuk.find((k) => k.oda === i);
    /** Odada durunca: hangi yöne? (-1: dur, 9: kovuğa gir) */
    function secYon(D) {
        const z = D.zip, acik = (y) => Lab.acikMi(D.L, z.i, y, true), kv = kovukVar(D, z.i);
        const kovuga = (y) => y === 0 && kv && !D.kovukKilit;
        if (D.tampon) {
            const y = D.tampon.y;
            if (acik(y)) { D.tampon = null; return y; }
            if (kovuga(y)) { D.tampon = null; return 9; }
        }
        for (let k = 0; k < D.istek.length; k++) {
            if (acik(D.istek[k])) return D.istek[k];
            if (k === 0 && kovuga(D.istek[k])) return 9;
        }
        if (D.fiske >= 0) {
            const y = D.fiske;
            if (acik(y) && (D.fiskeIlk || Lab.yollar(D.L, z.i, true).length === 2)) { D.fiskeIlk = false; return y; }
            D.fiske = -1;
            if (kovuga(y)) return 9;
        }
        if (D.istek.length) z.yon = D.istek[0];
        return -1;
    }
    function zipYuru(D) {
        const z = D.zip, L = D.L;
        if (!D.istek.includes(0)) D.kovukKilit = false;
        if (z.kovuk) {
            const once = z.kovuk.t;
            z.kovuk.t += DT;
            if (once < 0.35 && z.kovuk.t >= 0.35) { z.i = z.kovuk.es; z.yon = 2; D.olaylar.push({ tip: 'cikti' }); }
            if (z.kovuk.t >= 0.7) { z.kovuk = null; z.dokunma = Math.max(z.dokunma, 0.9); D.kovukKilit = true; }
            return;
        }
        if (D.tampon && (D.tampon.t -= DT) <= 0) D.tampon = null;
        if (z.sersem > 0) return;
        let kalan = ZIP_HIZ * DT;
        for (let k = 0; k < 4 && kalan > 1e-9; k++) {
            if (z.y < 0) {
                const y = secYon(D);
                if (y < 0) return;
                if (y === 9) { z.kovuk = { t: 0, es: kovukVar(D, z.i).es }; z.yon = 0; D.fiske = -1; D.olaylar.push({ tip: 'kovuk' }); return; }
                z.y = y; z.yon = y; z.t = 0;
                if (Lab.aralik(L, z.i, y) === 2) D.olaylar.push({ tip: 'gecit' });
            } else {                                         // yolun ortasında geri dönüş hemen olur
                const g = ters(z.y), ist = D.tampon ? D.tampon.y : D.istek.length ? D.istek[0] : D.fiskeIlk ? D.fiske : -1;
                if (ist === g) { z.i = Lab.komsu(L, z.i, z.y); z.y = g; z.yon = g; z.t = 1 - z.t; D.fiskeIlk = false; if (D.tampon) D.tampon = null; }
            }
            const d = Math.min(kalan, 1 - z.t);
            z.t += d; kalan -= d;
            if (z.t >= 1 - 1e-9) { z.i = Lab.komsu(L, z.i, z.y); z.y = -1; z.t = 0; }
        }
    }

    /* ── Bulutlar ── */
    function bulutYon(D, b) {
        const L = D.L, H = HUY[b.huy], Y = Lab.yollar(L, b.i, false), z = yakinOda(L, D.zip), u = Lab.uzaklik(L, z, false);
        const kacis = b.kac > 0 || (D.zip.dokunma > 0 && u[b.i] <= 3);
        if (kacis) return Y.reduce((a, y) => (u[Lab.komsu(L, b.i, y)] + D.rnd() * 0.5 > u[Lab.komsu(L, b.i, a)] + 0.25 ? y : a));
        if (H.gor && b.ilgi <= 0 && b.dinlen <= 0 && u[b.i] <= H.gor) { b.ilgi = H.ilgi; D.olaylar.push({ tip: 'pesinde', bulut: b }); }
        if (b.ilgi > 0) {
            let hedef = z;
            if (b.huy === 'sakaci' && u[b.i] > 1) for (let k = 0; k < 3 && Lab.acikMi(L, hedef, D.zip.yon, false); k++) hedef = Lab.komsu(L, hedef, D.zip.yon);
            const y = Lab.ilkAdim(L, b.i, hedef === b.i ? z : hedef, false);
            if (y >= 0) return y;
        }
        if (b.huy === 'uykulu' && D.rnd() < 0.14 && !dolu(D).has(b.i)) { b.uyku = 1.8; return -1; }
        const bos = Y.filter((y) => y !== b.son && !D.bulutlar.some((o) => o !== b && (o.i === Lab.komsu(L, b.i, y) || (o.y >= 0 && Lab.komsu(L, o.i, o.y) === Lab.komsu(L, b.i, y)))));
        const S = bos.length ? bos : Y;
        return S[Math.floor(D.rnd() * S.length)];
    }
    function bulutYuru(D, b) {
        const H = HUY[b.huy];
        if (b.ilgi > 0 && (b.ilgi -= DT) <= 0) b.dinlen = H.dinlen;
        b.dinlen -= DT; b.kac -= DT;
        if (b.uyku > 0) { b.uyku -= DT; return; }
        let kalan = H.hiz * (b.kac > 0 ? 1.25 : 1) * (1 + D.b.dunya * 0.025) * DT;
        for (let k = 0; k < 3 && kalan > 1e-9; k++) {
            if (b.y < 0) {
                const y = bulutYon(D, b);
                if (y < 0) return;
                b.y = y; b.t = 0; b.son = ters(y);
            }
            const d = Math.min(kalan, 1 - b.t);
            b.t += d; kalan -= d;
            if (b.t >= 1 - 1e-9) { b.i = Lab.komsu(D.L, b.i, b.y); b.y = -1; b.t = 0; }
        }
    }

    function carp(D, b, p) {
        const z = D.zip;
        D.carpma++; D.fiske = -1; D.tampon = null; D.gecen = 0;
        z.sersem = SERSEM; z.dokunma = SERSEM + DOKUNMA;
        D.bulutlar.forEach((o) => { if (o === b || uzak(konum(D.L, o), p) < 2.5) { o.kac = 3; o.ilgi = 0; o.uyku = 0; o.dinlen = 3.5; if (o.y >= 0 && o === b && Lab.komsu(D.L, o.i, o.y) === yakinOda(D.L, z)) { const n = Lab.komsu(D.L, o.i, o.y); o.t = 1 - o.t; o.y = ters(o.y); o.i = n; } } });
        let harf = '';
        if (D.hNo > 0) { D.hNo--; harf = kelime(D)[D.hNo]; if (!tasKoy(D, harf, 3, { x: p.x, y: p.y, t: 0 })) sikisik(D, harf, p); }
        // sersemken sürüklenip yanlış harfe değmesin: gitmekte olduğu odadaki taş biraz soluk kalır
        for (const t of D.taslar) if (!t.ucus && (t.i === z.i || (z.y >= 0 && t.i === Lab.komsu(D.L, z.i, z.y)))) t.soluk = Math.max(t.soluk, SERSEM + 1.5);
        D.olaylar.push({ tip: 'carpti', bulut: b, harf });
    }

    /** Uçan harfe adil yer çıkmadı (çok seyrek): bütün taşlar yeniden dizilir */
    function sikisik(D, harf, p) {
        const H = D.taslar.map((t) => t.h).concat(harf);
        for (let k = 0; k < 60; k++) { D.taslar = []; if (H.every((h) => tasKoy(D, h, 2, { x: p.x, y: p.y, t: 0 }))) return; }
    }

    function adim(D) {
        if (D.bitti) return;
        D.sure += DT;
        const z = D.zip;
        for (const t of D.taslar) { t.yas += DT; if (t.soluk > 0) t.soluk -= DT; if (t.ucus && (t.ucus.t += DT / 0.9) >= 1) t.ucus = null; }
        if (z.dokunma > 0) z.dokunma -= DT;
        if (z.sersem > 0) z.sersem -= DT;
        zipYuru(D);
        if (D.ara > 0) {                                     // kelime kutlaması: bulutlar da sevinir, kimse değmez
            D.ara -= DT;
            if (D.ara > 0) return;
            D.kNo++;
            if (D.kNo >= D.kelimeler.length) { D.kNo--; D.bitti = true; D.olaylar.push({ tip: 'bitti' }); return; }
            z.dokunma = Math.max(z.dokunma, 1);
            kelimeKur(D);
            return;
        }
        D.gecen += DT;
        if (D.don > 0) { D.don -= DT; if (D.don <= 0) { D.don = 0; D.olaylar.push({ tip: 'cozuldu' }); } } else for (const b of D.bulutlar) bulutYuru(D, b);
        if (z.kovuk) return;
        const p = konum(D.L, z), W = D.L.W, oda = (i) => ({ x: i % W, y: Math.floor(i / W) });

        // kar küresi: kelime başına b.kure tane, bulut varsa
        if (!D.kure && D.kureHak > 0 && D.bulutlar.length && D.don <= 0 && (D.kureT -= DT) <= 0) {
            const i = Lab.yerBul(D.L, dolu(D), yasak(D), yakinOda(D.L, z), D.rnd, 2);
            if (i >= 0) { D.kure = { i, yas: 0 }; D.kureHak--; D.olaylar.push({ tip: 'kureGeldi' }); }
        }
        if (D.kure) {
            D.kure.yas += DT;
            if (uzak(p, oda(D.kure.i)) < 0.42) { D.kure = null; D.kureT = 12; D.don = DON; D.olaylar.push({ tip: 'kure' }); }
        }
        if (z.sersem <= 0) {
            for (let k = 0; k < D.taslar.length; k++) {
                const t = D.taslar[k], d = uzak(p, oda(t.i));
                if (t.ucus) continue;
                if (d > 0.6) t.icinde = false;
                if (d > 0.42) continue;
                if (t.soluk > 0) { if (t.h !== siradaki(D)) t.icinde = true; continue; }
                if (t.h === siradaki(D)) {
                    D.taslar.splice(k, 1);
                    D.olaylar.push({ tip: 'harf', h: t.h, no: D.hNo, i: t.i });
                    D.hNo++; D.gecen = 0;
                    if (D.hNo >= kelime(D).length) { D.ara = ARA; D.taslar = []; D.kure = null; D.don = 0; D.olaylar.push({ tip: 'kelime', kelime: kelime(D), son: D.kNo === D.kelimeler.length - 1 }); return; }
                    break;
                }
                if (!t.icinde) {
                    t.icinde = true; t.soluk = 2; D.yanlis++;
                    D.olaylar.push({ tip: 'yanlis', tas: t, gerek: siradaki(D), sahte: !kelime(D).includes(t.h) });
                }
            }
        }
        if (D.don <= 0 && z.sersem <= 0 && z.dokunma <= 0) for (const b of D.bulutlar) if (uzak(konum(D.L, b), p) < 0.52) { carp(D, b, p); break; }
    }

    /** Sıradaki harfin taşı parlasın mı? (ilk bölümlerde hep, sonra uzun süre bulunamayınca) */
    const parla = (D) => D.gecen >= D.b.ipucu;

    function cevir(D) {
        const L = D.L, c = (i) => (i % L.W) * L.H + Math.floor(i / L.W), yon = (y) => (y < 0 ? y : AYNA[y]);
        D.zip.i = c(D.zip.i); D.zip.y = yon(D.zip.y); D.zip.yon = yon(D.zip.yon);
        if (D.zip.kovuk) { D.zip.kovuk = null; }
        for (const b of D.bulutlar) { b.i = c(b.i); b.y = yon(b.y); b.son = yon(b.son); }
        for (const t of D.taslar) { t.i = c(t.i); if (t.ucus) { const x = t.ucus.x; t.ucus.x = t.ucus.y; t.ucus.y = x; } }
        if (D.kure) D.kure.i = c(D.kure.i);
        D.L = Lab.cevir(L); D.dik = !D.dik; D.istek = []; D.tampon = null; D.fiske = -1;
        // kovuk hep üst duvardadır, dönünce yeri değişir: taş ya da küre önünde kalmasın
        if (D.b.kovuk) Lab.kovukKoy(D.L, dolu(D).add(D.kure ? D.kure.i : -1));
    }
    const iste = (D, yonler) => { D.istek = yonler; if (yonler.length) D.fiske = -1; };
    const dokun = (D, y) => { D.tampon = { y, t: TAMPON }; D.fiske = -1; };
    const fiske = (D, y) => { D.fiske = y; D.fiskeIlk = true; };
    /** 1: bölüm bitti · 2: en çok bir yanlış harf · 3: buluta kelime başına en çok bir kez değdi */
    const yildizlar = (D) => [true, D.yanlis <= 1, D.carpma <= D.kelimeler.length];

    /** Bölüm puanı (100 puan = 1 jeton). Uçup yeniden toplanan harf sayılmaz; yakalanmak puan artırmaz, azaltır. */
    const puan = (D) => D.kelimeler.join('').length * 40 + yildizlar(D).filter(Boolean).length * 100 - Math.min(150, D.carpma * 10);

    const Motor = { DT, SERSEM, DON, ARA, HUY, kur, adim, cevir, iste, dokun, fiske, konum, yakinOda, siradaki, kelime, parla, yildizlar, puan };
    if (typeof module !== 'undefined' && module.exports) module.exports = Motor; else kok.LabirentMotor = Motor;
}(typeof window !== 'undefined' ? window : globalThis));
