/* ============================================
   Labirent Avcısı — labirent üretimi, yol bulma, adil yerleşim (DOM'suz; tarayıcı ve node ortak)
   --------------------------------------------
   Oda no: i = y * W + x. Yön: 0 yukarı, 1 sağa, 2 aşağı, 3 sola. İki oda arası: 0 duvar, 1 açık, 2 sincap geçidi (yalnız Zıp).
     L = Labirent.uret(W, H, { tohum, gecit, halka }) → { W, H, sag, alt, kovuk: [] }  (aynı tohum hep aynı labirent)
                                                   halka: en az bu kadar bağımsız döngü (harf taşları konunca da yol kalsın)
     Labirent.cevir(L)                           → genişlik ↔ yükseklik (dik ekran); odalar arası yollar aynı kalır
     Labirent.kovukKoy(L)                        → üst duvara iki ağaç kovuğu: { oda, es }
     Labirent.uzaklik(L, oda, zip, engel?)       → her odaya adım sayısı (ulaşılamıyorsa -1)
     Labirent.yerBul(L, …)                       → yeni harf için adil oda
   Çıkmaz sokak yoktur: labirent çift bağlıdır, hiçbir oda tek başına yolu kesemez.
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

    /** Tohumlu rastgele (mulberry32): 0..1 */
    function rastgele(tohum) {
        let a = tohum >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function karistir(d, rnd) {
        for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
        return d;
    }

    /** i odasından yön y'deki aralık: 0 duvar, 1 açık, 2 geçit, -1 labirentin dışı */
    function aralik(L, i, y) {
        const x = i % L.W, q = (i - x) / L.W;
        if (y === 0) return q > 0 ? L.alt[i - L.W] : -1;
        if (y === 1) return x < L.W - 1 ? L.sag[i] : -1;
        if (y === 2) return q < L.H - 1 ? L.alt[i] : -1;
        return x > 0 ? L.sag[i - 1] : -1;
    }
    function koy(L, i, y, v) {
        if (y === 0) L.alt[i - L.W] = v; else if (y === 1) L.sag[i] = v; else if (y === 2) L.alt[i] = v; else L.sag[i - 1] = v;
    }
    const komsu = (L, i, y) => i + DX[y] + DY[y] * L.W;
    /** O yöne gidilir mi? zip: geçitlerden de geçer */
    function acikMi(L, i, y, zip) { const a = aralik(L, i, y); return a === 1 || (zip && a === 2); }
    const yollar = (L, i, zip) => [0, 1, 2, 3].filter((y) => acikMi(L, i, y, zip));

    /** Adım sayısı; engel(oda) doğruysa o odaya girilmez. */
    function uzaklik(L, bas, zip, engel) {
        const u = new Int16Array(L.W * L.H).fill(-1), s = [bas];
        u[bas] = 0;
        for (let k = 0; k < s.length; k++) {
            for (let y = 0; y < 4; y++) {
                if (!acikMi(L, s[k], y, zip)) continue;
                const n = komsu(L, s[k], y);
                if (u[n] < 0 && !(engel && engel(n))) { u[n] = u[s[k]] + 1; s.push(n); }
            }
        }
        return u;
    }
    /** bas odasından hedefe ilk adımın yönü; yol yoksa -1 */
    function ilkAdim(L, bas, hedef, zip, engel) {
        if (bas === hedef) return -1;
        const u = uzaklik(L, hedef, zip, engel ? (n) => n !== bas && engel(n) : null);
        let iyi = -1;
        for (let y = 0; y < 4; y++) {
            if (!acikMi(L, bas, y, zip)) continue;
            const n = komsu(L, bas, y);
            if (u[n] >= 0 && (iyi < 0 || u[n] < u[komsu(L, bas, iyi)])) iyi = y;
        }
        return iyi;
    }

    /** Tek başına yolu kesen odalar (kesim noktaları) */
    function kesenler(L) {
        const n = L.W * L.H, sonuc = [];
        for (let k = 0; k < n; k++) {
            const u = uzaklik(L, k ? 0 : 1, false, (o) => o === k);
            let v = 0;
            for (let i = 0; i < n; i++) if (i !== k && u[i] >= 0) v++;
            if (v < n - 1) sonuc.push([k, u]);
        }
        return sonuc;
    }
    /** Dört odanın arası bomboş kalan yer sayısı (labirent dokusu bozulmasın) */
    function bosAlan(L) {
        let s = 0;
        for (let y = 0; y < L.H - 1; y++) for (let x = 0; x < L.W - 1; x++) { const i = y * L.W + x; if (L.sag[i] && L.alt[i] && L.sag[i + L.W] && L.alt[i + 1]) s++; }
        return s;
    }

    function dene(W, H, rnd) {
        const n = W * H, L = { W, H, sag: new Uint8Array(n), alt: new Uint8Array(n), kovuk: [] };
        // 1) her odaya uğrayan ağaç: uzun koridorlar için derine giderek
        const gor = new Uint8Array(n), yigin = [Math.floor(rnd() * n)];
        gor[yigin[0]] = 1;
        while (yigin.length) {
            const i = rnd() < 0.8 ? yigin[yigin.length - 1] : yigin[Math.floor(rnd() * yigin.length)];
            const S = [0, 1, 2, 3].filter((y) => aralik(L, i, y) >= 0 && !gor[komsu(L, i, y)]);
            if (!S.length) { yigin.splice(yigin.indexOf(i), 1); continue; }
            const y = S[Math.floor(rnd() * S.length)];
            koy(L, i, y, 1); gor[komsu(L, i, y)] = 1; yigin.push(komsu(L, i, y));
        }
        // 2) çıkmazları ve yolu tek başına kesen odaları kapat: iki yakayı birleştiren bir duvar açılır
        for (let tur = 0; tur < 200; tur++) {
            const cikmaz = [];
            for (let i = 0; i < n; i++) if (yollar(L, i).length < 2) cikmaz.push(i);
            let aday = [];
            if (cikmaz.length) {
                const i = cikmaz[Math.floor(rnd() * cikmaz.length)];
                aday = [0, 1, 2, 3].filter((y) => aralik(L, i, y) === 0).map((y) => [i, y, cikmaz.includes(komsu(L, i, y)) ? -0.6 : 0]);
            } else {
                const K = kesenler(L);
                if (!K.length) return L;
                const [k, u] = K[Math.floor(rnd() * K.length)];
                for (let i = 0; i < n; i++) for (const y of [1, 2]) if (i !== k && aralik(L, i, y) === 0 && komsu(L, i, y) !== k && (u[i] >= 0) !== (u[komsu(L, i, y)] >= 0)) aday.push([i, y, 0]);
            }
            let iyi = null, puan = 1e9;
            const once = bosAlan(L);
            for (const [i, y, ek] of aday) {
                koy(L, i, y, 1);
                const p = (bosAlan(L) - once) * 5 + ek + rnd();
                koy(L, i, y, 0);
                if (p < puan) { puan = p; iyi = [i, y]; }
            }
            koy(L, iyi[0], iyi[1], 1);
        }
        return L;
    }

    const halkaSayisi = (L) => L.sag.reduce((s, v) => s + (v === 1), 0) + L.alt.reduce((s, v) => s + (v === 1), 0) - L.W * L.H + 1;
    /** Döngü sayısı yetene kadar duvar açar: meydan yapmayan ve en çok yol kısaltanı seçer */
    function halkaAc(L, halka, rnd) {
        const n = L.W * L.H;
        while (halkaSayisi(L) < halka) {
            let iyi = null, puan = -1e9;
            const once = bosAlan(L);
            for (let i = 0; i < n; i++) {
                const u = uzaklik(L, i, false);
                for (const y of [1, 2]) {
                    if (aralik(L, i, y) !== 0) continue;
                    koy(L, i, y, 1);
                    const p = Math.min(9, u[komsu(L, i, y)]) - (bosAlan(L) - once) * 12 - (yollar(L, i).length === 4) * 1.5 - (yollar(L, komsu(L, i, y)).length === 4) * 1.5 + rnd() * 2;
                    koy(L, i, y, 0);
                    if (p > puan) { puan = p; iyi = [i, y]; }
                }
            }
            if (!iyi) return;
            koy(L, iyi[0], iyi[1], 1);
        }
    }

    /** Kısa yol olacak duvarlara sincap geçidi: en çok yol kazandıranlar */
    function gecitKoy(L, adet, rnd) {
        const n = L.W * L.H, yonler = [];
        while (yonler.length < adet) {
            let iyi = null, puan = -1;
            for (let i = 0; i < n; i++) {
                const u = uzaklik(L, i, true);
                for (const y of [1, 2]) {
                    if (aralik(L, i, y) !== 0) continue;
                    // aynı yöndeki ikinci geçit az istenir: biri yatay, biri dikey duvarda olsun
                    const p = u[komsu(L, i, y)] - (yonler.includes(y) ? 2 : 0) + rnd() * 0.9;
                    if (p > puan) { puan = p; iyi = [i, y]; }
                }
            }
            if (!iyi) break;
            koy(L, iyi[0], iyi[1], 2); yonler.push(iyi[1]);
        }
    }

    function uret(W, H, ayar) {
        const rnd = rastgele(ayar.tohum * 7919 + W * 31 + H);
        let iyi = null, puan = -1e9;
        for (let k = 0; k < 24; k++) {                              // birkaç deneme: az boş alan, dengeli yol sayısı
            const L = dene(W, H, rnd);
            let yol = 0;
            for (let i = 0; i < W * H; i++) yol += L.sag[i] + L.alt[i];
            const p = -bosAlan(L) * 4 - yol / (W * H) * 10 + rnd() * 0.5;
            if (p > puan) { puan = p; iyi = L; }
        }
        halkaAc(iyi, ayar.halka || 0, rnd);
        if (ayar.gecit) gecitKoy(iyi, ayar.gecit, rnd);
        return iyi;
    }

    function cevir(L) {
        const C = { W: L.H, H: L.W, sag: new Uint8Array(L.W * L.H), alt: new Uint8Array(L.W * L.H), kovuk: [] };
        for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) { const i = y * L.W + x, j = x * L.H + y; C.sag[j] = L.alt[i]; C.alt[j] = L.sag[i]; }
        return C;
    }

    /** İki kovuk üst duvarda, birbirinden en uzak iki sütunda durur; önlerinden yukarı girilir. dolu: önü boş kalması gereken odalar (taş, küre) */
    function kovukKoy(L, dolu) {
        let iyi = [0, L.W - 1], puan = -1e9;
        for (let a = 0; a < L.W; a++) {
            const u = uzaklik(L, a, false);
            for (let b = a + 1; b < L.W; b++) {
                const p = u[b] - (b - a < 3 ? 50 : 0) - (dolu ? 200 * (dolu.has(a) + dolu.has(b)) : 0);
                if (p > puan) { puan = p; iyi = [a, b]; }
            }
        }
        L.kovuk = [{ oda: iyi[0], es: iyi[1] }, { oda: iyi[1], es: iyi[0] }];
        return L;
    }

    /** Harfsiz odalar birbirine (geçitsiz, kovuksuz) bağlı mı ve her harfin yanında harfsiz oda var mı? */
    function adilMi(L, dolu) {
        const n = L.W * L.H;
        let bas = 0;
        while (bas < n && dolu.has(bas)) bas++;
        if (bas >= n) return false;
        const u = uzaklik(L, bas, false, (o) => dolu.has(o));
        for (let i = 0; i < n; i++) if (!dolu.has(i) && u[i] < 0) return false;
        for (const h of dolu) if (!yollar(L, h).some((y) => !dolu.has(komsu(L, h, y)))) return false;
        return true;
    }

    /** Yeni taş için oda: adil, Zıp'a yakın değil, öteki taşlardan uzak. dolu: Set (harfli odalar), yasak: Set (küre, kovuk önü…) */
    function yerBul(L, dolu, yasak, zipOda, rnd, enAz) {
        const n = L.W * L.H, u = uzaklik(L, zipOda, true), A = [];
        for (let i = 0; i < n; i++) if (!dolu.has(i) && !yasak.has(i) && i !== zipOda) A.push(i);
        karistir(A, rnd);
        const X = (i) => i % L.W, Y = (i) => Math.floor(i / L.W);
        for (let az = enAz; az >= 1; az--) {
            let iyi = -1, puan = -1e9, sayi = 0;
            for (const i of A) {
                if (u[i] < az) continue;
                const s = new Set(dolu).add(i);
                if (!adilMi(L, s)) continue;
                let yakin = 6;
                for (const d of dolu) yakin = Math.min(yakin, Math.abs(X(d) - X(i)) + Math.abs(Y(d) - Y(i)));
                const p = yakin * 1.0 + Math.min(u[i], 7) * 0.25 + rnd() * 2.2;
                if (p > puan) { puan = p; iyi = i; }
                if (++sayi >= 14) break;
            }
            if (iyi >= 0) return iyi;
        }
        return -1;
    }

    const Labirent = { DX, DY, rastgele, karistir, aralik, komsu, acikMi, yollar, uzaklik, ilkAdim, kesenler, bosAlan, halkaSayisi, uret, cevir, kovukKoy, adilMi, yerBul };
    if (typeof module !== 'undefined' && module.exports) module.exports = Labirent; else kok.Labirent = Labirent;
}(typeof window !== 'undefined' ? window : globalThis));
