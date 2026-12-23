/* ============================================
   Matematik Patlatma kuralları — DOM'suz: tarayıcıda window.PatlatmaMotor, testte require (tests/matematik-patlatma-motor.mjs)
   --------------------------------------------
   kur(bolum, tohum) → O; ekle(O, i) / geri(O) / birak(O) olay listesi döner, çizim yalnız olayları oynatır.
   Patlama, dolma ve yeni hedef AYNI çağrıda hesaplanır: hedef, zincir sürerken asla değişmez.
   Olaylar: uzadi {i} · geri {i} · birakildi {yol} · kisa {enAz} · patladi {yol, dusen, yeni, misir, puan, hedefDegisti}
            alevYandi · sallandi {nereden} · yanlis {neden, bicim, yol} · sondu · bolumBitti
   ============================================ */
/* global module */
(function (kok, kur) {
    if (typeof module === 'object' && module.exports) module.exports = kur();
    else kok.PatlatmaMotor = kur();
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const ALEV = 5, HEDEF_SURE = 3, PUAN = 4, ALTIN_MISIR = 3, ALTIN_PUAN = 10, YILDIZ_PUAN = 30, EN_UZUN = 7, EN_AZ_COZUM = 2;
    const ISARET = { t: ' + ', c: ' × ', f: ' − ' };

    /** Tohumlu rastgele (mulberry32): aynı tohum aynı bölümü verir */
    function rastgele(s) {
        return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const sec = (O, L) => L[Math.floor(O.R() * L.length)];

    /* ── Türkçe yönelme eki: sayının okunuşundaki son sözcüğe göre (10'a, 6'ya, 40'a) ── */
    const BIR = ['a', 'e', 'ye', 'e', 'e', 'e', 'ya', 'ye', 'e', 'a'], ON = ['', 'a', 'ye', 'a', 'a', 'ye', 'a', 'e', 'e', 'a'];
    function yonelme(n) {
        const b = n % 10, o = Math.floor(n / 10) % 10;
        return `${n}'${b || n === 0 ? BIR[b] : o ? ON[o] : 'e'}`;       // tam yüzler: yüz'e
    }

    /* ── Tahta ── */
    const komsular = {};
    function komsu(N, i) {
        const L = komsular[N] || (komsular[N] = Array.from({ length: N * N }, (_, k) => {
            const c = k % N, r = (k - c) / N, o = [];
            if (c) o.push(k - 1);
            if (c < N - 1) o.push(k + 1);
            if (r) o.push(k - N);
            if (r < N - 1) o.push(k + N);
            return o;
        }));
        return L[i];
    }
    function deger(O) {
        const d = O.bolum.tane, t = O.topAgirlik;
        let x = O.R() * t;
        for (const k in d) { x -= d[k]; if (x < 0) return +k; }
        return +Object.keys(d)[0];
    }
    const yeniTane = (O) => ({ id: ++O.sayac, v: deger(O), altin: false });

    /* ── Yargı: bir zincirin değerleri hedefe göre ne durumda ── */
    const sonuc = (mod, L) => (mod === 'c' ? L.reduce((a, v) => a * v, 1) : mod === 'f' ? (L.length > 1 ? Math.abs(L[0] - L[1]) : L[0]) : L.reduce((a, v) => a + v, 0));
    /** 'sur' | 'tam' | 'kisa' (hedefe erken vardı) | 'yanlis' */
    function yargi(H, L) {
        if (L.length < 2) return 'sur';
        const s = sonuc(H.mod, L);
        if (H.mod === 'f') return s === H.sayi ? 'tam' : 'yanlis';
        if (s === H.sayi) return L.length >= H.enAz ? 'tam' : 'kisa';
        return s > H.sayi || (H.mod === 'c' && (s === 0 || H.sayi % s)) ? 'yanlis' : 'sur';
    }
    function islem(mod, L) {
        if (mod === 'f' && L.length > 1) return `${Math.max(...L)}${ISARET.f}${Math.min(...L)} = ${sonuc('f', L)}`;
        return L.length > 1 ? `${L.join(ISARET[mod])} = ${sonuc(mod, L)}` : String(L[0]);
    }
    /* Dar tabela için aynı bilginin uzundan kısaya biçimleri (\n: ikinci satır). Hangisinin sığdığına game.js bakar, ilki her zaman tam hâlidir. */
    /** Zincir kurulurken: baştaki sayılar "…" olur, son eklenen tane ve sonuç hep görünür */
    function islemler(mod, L) {
        const B = [islem(mod, L)];
        if (mod !== 'f') for (let k = 1; k < L.length; k++) B.push(`…${ISARET[mod]}${L.slice(k).join(ISARET[mod])} = ${sonuc(mod, L)}`);
        return B;
    }
    /** Yanlışın nedeni: '5 + 4 + 6 = 15, hedef 12' → '15 oldu, hedef 12' */
    function nedenler(H, L) {
        const s = sonuc(H.mod, L), h = `hedef ${H.sayi}`, i = islem(H.mod, L);
        if (H.mod === 'c' && s < H.sayi) return [' ', '\n'].map((a) => `${H.sayi}, ${yonelme(s)}${a}tam bölünmez`);
        return [`${i}, ${h}`, `${i},\n${h}`, `${s} oldu, ${h}`, `${s} oldu,\n${h}`];
    }

    /** Hedefe varan farklı tane kümeleri (en çok `sinir`); her küme bir kez, bir yoluyla döner */
    function cozumler(O, sinir = 60, H = O.hedef) {
        const N = O.N, t = O.tahta, C = [], var_ = new Set(), P = [], V = [], ici = new Set();
        const gez = (i) => {
            P.push(i); V.push(t[i].v); ici.add(i);
            const y = yargi(H, V);
            if (y === 'tam') { const k = P.slice().sort((a, b) => a - b).join(); if (!var_.has(k)) { var_.add(k); C.push(P.slice()); } }
            if ((y === 'sur' || y === 'kisa') && P.length < EN_UZUN) for (const k of komsu(N, i)) { if (C.length >= sinir) break; if (!ici.has(k)) gez(k); }
            P.pop(); V.pop(); ici.delete(i);
        };
        for (let i = 0; i < N * N && C.length < sinir; i++) if (!(H.mod === 'c' && (!t[i].v || H.sayi % t[i].v))) gez(i);
        return C;
    }
    const cozulur = (O, H) => cozumler(O, EN_AZ_COZUM, H).length >= EN_AZ_COZUM;

    /* ── Hedef: önce işlem, sonra sayı seçilir (karışık bölümde işlemler eşit gelir) ── */
    const ayni = (a, b) => a && b && a.mod === b.mod && a.sayi === b.sayi && a.enAz === b.enAz;
    function hedefSec(O, haric) {
        const say = O.bolum.hedef.reduce((s, h) => s + h[1].length, 0);
        for (let k = 0; k < 40; k++) {
            const [mod, L, enAz] = sec(O, O.bolum.hedef), H = { mod, sayi: sec(O, L), enAz };
            if (say > 1 && ayni(H, haric)) continue;
            if (cozulur(O, H)) return H;
        }
        return null;
    }
    function hepsi(O) { const L = []; for (const [mod, S, enAz] of O.bolum.hedef) for (const sayi of S) L.push({ mod, sayi, enAz }); return L; }

    /** Tavayı salla: görünen taneler yer değiştirir. Döner: her hücredeki tanenin eski yeri */
    function salla(O) {
        const yer = O.tahta.map((_, i) => i);
        for (let i = yer.length - 1; i > 0; i--) { const j = Math.floor(O.R() * (i + 1)); [yer[i], yer[j]] = [yer[j], yer[i]]; }
        O.tahta = yer.map((k) => O.tahta[k]);
        return yer;
    }
    /** En son çare: iki çözümü elle yerleştirir (köşelere, birbirine değmeden), sonra yeniden denetler */
    function yerlestir(O) {
        const N = O.N, V = Object.keys(O.bolum.tane).map(Number);
        for (const H of hepsi(O)) {
            const bul = (L) => {
                const y = yargi(H, L);
                if (y === 'tam') return L;
                if (y === 'yanlis' || L.length >= Math.min(N, EN_UZUN)) return null;
                for (const v of V) { const s = bul(L.concat(v)); if (s) return s; }
                return null;
            };
            const c = V.map((v) => bul([v])).find(Boolean);
            if (!c) continue;
            [0, N - 1].forEach((r) => c.forEach((v, k) => { O.tahta[r * N + k].v = v; }));
            if (cozulur(O, H)) { O.hedef = H; return true; }
        }
        return false;
    }

    /** Yeni gelen taneler + hedef: her durumda en az iki çözüm. yeni: bu patlamada gelen hücreler */
    function saglamla(O, yeni, degis) {
        const eski = O.hedef, D = { hedefDegisti: false, nereden: null };
        for (let k = 0; k < 40; k++) {
            if (k) for (const i of yeni) O.tahta[i].v = deger(O);
            if (degis) { const H = hedefSec(O, eski); if (H) { O.hedef = H; D.hedefDegisti = !ayni(H, eski); return D; } } else if (cozulur(O, O.hedef)) return D;
        }
        if (!degis) { const H = hedefSec(O, eski); if (H) { O.hedef = H; O.say = 0; D.hedefDegisti = true; return D; } }
        D.nereden = O.tahta.map((_, i) => i);
        for (let k = 0; k < 30; k++) {
            const yer = salla(O);
            D.nereden = yer.map((i) => D.nereden[i]);
            const H = hedefSec(O, null) || (cozulur(O, eski) ? eski : null);
            if (H) { D.hedefDegisti = !ayni(H, eski); O.hedef = H; return D; }
        }
        yerlestir(O);
        D.hedefDegisti = !ayni(O.hedef, eski);
        return D;
    }

    /* ── Bölüm ── */
    /** yaris: 60 saniye yarışı — kova dolmaz, alev sönmez; süreyi game.js sayar, bitince bitir(O) */
    function kur(bolum, tohum = 1, yaris = false) {
        const O = {
            bolum, N: bolum.n, R: rastgele(tohum), sayac: 0, tahta: [], hedef: null, zincir: [], alev: ALEV, seri: 0, kova: 0, gerek: yaris ? Infinity : bolum.kova, yaris,
            puan: 0, yildizPuan: 0, dogru: 0, yanlis: 0, tane: 0, enUzun: 0, say: 0, hedefYanlis: 0, bitti: '', ipucuYolu: null,
            topAgirlik: Object.values(bolum.tane).reduce((a, b) => a + b, 0),
        };
        for (let k = 0; k < 60 && !O.hedef; k++) { O.tahta = Array.from({ length: O.N * O.N }, () => yeniTane(O)); O.hedef = hedefSec(O, null); }
        if (!O.hedef) yerlestir(O);
        if (bolum.altin) sec(O, O.tahta).altin = true;
        return O;
    }
    const degerler = (O, yol = O.zincir) => yol.map((i) => O.tahta[i].v);
    /** i eklenirse ne olur (tahtayı değiştirmez): '' | 'geri' | yargı */
    function dene(O, i) {
        const Z = O.zincir;
        if (O.bitti || !O.tahta[i]) return '';
        if (Z.length > 1 && Z[Z.length - 2] === i) return 'geri';
        if (Z.includes(i)) return '';
        if (!Z.length) return 'sur';
        return komsu(O.N, Z[Z.length - 1]).includes(i) ? yargi(O.hedef, degerler(O).concat(O.tahta[i].v)) : '';
    }
    function geri(O) {
        if (!O.zincir.length || O.bitti) return [];
        return [{ tip: 'geri', i: O.zincir.pop() }];
    }
    function birak(O) {
        const yol = O.zincir;
        O.zincir = [];
        return yol.length ? [{ tip: 'birakildi', yol }] : [];
    }
    function ekle(O, i) {
        const y = dene(O, i);
        if (!y) return [];
        if (y === 'geri') return geri(O);
        O.zincir.push(i);
        const L = [{ tip: 'uzadi', i }];
        if (y === 'kisa') L.push({ tip: 'kisa', enAz: O.hedef.enAz });
        else if (y === 'tam') patlat(O, L);
        else if (y === 'yanlis') yanlis(O, L);
        return L;
    }
    function yanlis(O, L) {
        const yol = O.zincir;
        const bicim = nedenler(O.hedef, degerler(O));
        L.push({ tip: 'yanlis', neden: bicim[0], bicim, yol });
        O.zincir = []; O.seri = 0; if (!O.yaris) O.alev--; O.yanlis++; O.hedefYanlis++;
        if (O.alev <= 0) { O.bitti = 'sondu'; L.push({ tip: 'sondu' }); }
    }
    function patlat(O, L) {
        const N = O.N, yol = O.zincir, T = O.tahta, n = yol.length, patlayan = yol.map((i) => ({ i, id: T[i].id, v: T[i].v, altin: T[i].altin }));
        const altin = patlayan.filter((t) => t.altin).length, misir = n + altin * (ALTIN_MISIR - 1), puan = n * n * PUAN + altin * ALTIN_PUAN;
        O.zincir = []; O.puan += puan; O.kova += misir; O.dogru++; O.seri++; O.say++; O.tane += n; O.enUzun = Math.max(O.enUzun, n); O.ipucuYolu = null;
        for (const i of yol) T[i] = null;
        const dusen = [], yeni = [];
        for (let c = 0; c < N; c++) {
            let yaz = N - 1, bos = 0;
            for (let r = N - 1; r >= 0; r--) {
                const k = r * N + c, t = T[k];
                if (!t) continue;
                if (r !== yaz) { T[yaz * N + c] = t; T[k] = null; dusen.push({ id: t.id, nereden: k, nereye: yaz * N + c }); }
                yaz--;
            }
            for (let r = yaz; r >= 0; r--) { const k = r * N + c; T[k] = yeniTane(O); yeni.push({ i: k, ust: ++bos }); }
        }
        for (const y of yeni) y.ust = yeni.filter((q) => q.i % N === y.i % N).length;         // kaç hücre yukarıdan düşer
        if (O.bolum.altin && !T.some((t) => t.altin) && O.R() < 0.45) T[sec(O, yeni).i].altin = true;
        const olay = { tip: 'patladi', yol: patlayan, dusen, yeni, misir, puan, hedefDegisti: false };
        L.push(olay);
        if (O.seri >= 2 && O.alev < ALEV) { O.alev++; L.push({ tip: 'alevYandi' }); }
        if (O.kova >= O.gerek) { O.bitti = 'gecti'; O.puan += O.yildizPuan = yildiz(O) * YILDIZ_PUAN; L.push({ tip: 'bolumBitti' }); return; }      // yıldız puanı: kısa zincirli fark bölümü de 2 jeton etsin
        const D = saglamla(O, yeni.map((y) => y.i), O.say % HEDEF_SURE === 0);
        olay.hedefDegisti = D.hedefDegisti;
        if (D.hedefDegisti) O.hedefYanlis = 0;
        if (D.nereden) L.push({ tip: 'sallandi', nereden: D.nereden });
    }
    function bitir(O) { O.zincir = []; O.bitti = 'gecti'; }
    const yildiz = (O) => (O.yanlis <= 1 ? 3 : O.yanlis <= 3 ? 2 : 1);
    /** İpucu: en kısa çözümlerden biri; aynı tahta ve hedefte hep aynısı */
    function ipucu(O) {
        const an = O.hedef.mod + O.hedef.sayi + O.hedef.enAz + '|' + O.dogru;
        if (O.ipucuYolu && O.ipucuAn === an) return O.ipucuYolu;
        const L = cozumler(O, 40).sort((a, b) => a.length - b.length), k = L.filter((y) => y.length === (L[0] || []).length);
        O.ipucuAn = an;
        O.ipucuYolu = k.length ? sec(O, k) : [];
        return O.ipucuYolu;
    }

    /* ── Kayıt: matpatlatma_stats (eski alanlar aynı anlamda; bolum, yaris ve son yeni) ── */
    const sayi = (v) => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
    function kayitOku(metin) {
        let k = null;
        try { k = metin ? JSON.parse(metin) : null; } catch (e) { /* bozuk kayıt: baştan */ }
        if (!k || typeof k !== 'object' || Array.isArray(k)) k = {};
        const S = { ...k, plays: sayi(k.plays), chains: sayi(k.chains), tiles: sayi(k.tiles), longest: sayi(k.longest), best: { ...(k.best && typeof k.best === 'object' ? k.best : {}) }, bolum: {}, yaris: {}, son: /^[1-4]-[1-6]$/.test(k.son) ? k.son : '' };
        for (const b of [1, 2, 3, 4]) { S.best[b] = sayi(S.best[b]); S.yaris[b] = sayi(k.yaris && k.yaris[b]); }
        if (k.bolum && typeof k.bolum === 'object') for (const n in k.bolum) if (/^[1-4]-[1-6]$/.test(n) && sayi(k.bolum[n])) S.bolum[n] = Math.min(3, sayi(k.bolum[n]));
        return S;
    }
    /** Her bölgenin ilk bölümü baştan açık; ötekiler bir öncekini geçince */
    const acikMi = (S, bolge, n) => n === 1 || !!S.bolum[`${bolge}-${n - 1}`] || !!S.bolum[`${bolge}-${n}`];
    /** Menüdeki "Oyna": son oynanan geçildiyse ondan sonraki, geçilmediyse kendisi */
    function siradaki(S) {
        const L = []; for (let b = 1; b <= 4; b++) for (let n = 1; n <= 6; n++) L.push(`${b}-${n}`);
        const i = Math.max(0, L.indexOf(S.son)), acik = (no) => acikMi(S, +no[0], +no[2]);
        for (let k = 0; k < L.length; k++) { const no = L[(i + k) % L.length]; if (!S.bolum[no] && acik(no)) return no; }
        return S.son || '1-1';
    }

    return { ALEV, HEDEF_SURE, ISARET, EN_UZUN, YILDIZ_PUAN, rastgele, yonelme, komsu, sonuc, yargi, islem, islemler, nedenler, cozumler, saglamla, salla, yerlestir, hepsi, kur, degerler, dene, ekle, geri, birak, bitir, yildiz, ipucu, kayitOku, acikMi, siradaki };
}));
