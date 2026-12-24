/* ============================================
   SATRANÇ KURALLARI (DOM yok; tests/satranc-motor.mjs Node'da dener)
   --------------------------------------------
   RAKIPLER  altı arkadaş: huyları, sözleri, hamle seçici ayarı (ilk dördü `sec` ile, son ikisi Stockfish ile oynar)
   OKUL      Taş Okulu: 6 taş × 4 bulmaca + tek hamlede mat × 6 = 30
   sec / dusun  rakibin hamlesi. dusun bir üreteçtir: kök hamleler arasında nefes alır, telefonda ekran donmaz
   ders*     taş bulmacalarının kendi yol bulucusu (chess.js şahsız dizilişte yanlış şah/mat işareti verir)
   yıldızlar, beraberliğin nedeni, kaldığın yer, kayıt biçimi
   Tahta gösterimi: { e2: 'P', e8: 'k' } büyük harf beyaz, küçük siyah. Ders tahtasında 'D' = kendi piyonun (engel).
   ============================================ */
/* global module */
(function (kok, kur) {
    const M = kur();
    if (typeof module === 'object' && module.exports) module.exports = M;
    else kok.SatrancKural = M;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DEGER = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const AD = { p: 'piyon', n: 'at', b: 'fil', r: 'kale', q: 'vezir', k: 'şah' };
    // Ekler tabloda: ünlü uyumu ve kesme işareti koddan üretilmez
    const TASIMI = { p: 'Piyonumu', n: 'Atımı', b: 'Filimi', r: 'Kalemi', q: 'Vezirimi', k: 'Şahımı' };
    const TASINI = { p: 'Piyonunu', n: 'Atını', b: 'Filini', r: 'Kaleni', q: 'Vezirini', k: 'Şahını' };

    // g: hamleye eklenen rastlantı, rast: tamamen rastgele oynama olasılığı, dik: tehlikeyi görme, mat: matı görme
    // sf: Stockfish ayarı, dalgin: hamlenin DALGIN huyuyla oynanma olasılığı (motor en zayıf ayarında bile çocuğa göre çok güçlüdür)
    // Ayarlar robot çocuklarla ölçüldü (MAC=12 node tests/satranc-motor.mjs): taş kaptırmayan çocuk hepsini yenebilir, basamak azar azar dikleşir
    const RAKIPLER = [
        { id: 'panda', ad: 'Panda', kisa: 'Uykucu', huy: 'Uykucu. Çoğu hamlesini rastgele yapar.', yendin: "Panda'yı yendin!", kazandi: 'Bu sefer Panda kazandı. İyi oynadın!', selam: 'Esniyorum... Sen başla!', h: { rast: 0.75, dik: 0, mat: 0, g: 0.2 } },
        { id: 'tavsan', ad: 'Tavşan', kisa: 'Aceleci', huy: 'Aceleci. Gördüğü taşı hemen yer.', yendin: "Tavşan'ı yendin!", kazandi: 'Bu sefer Tavşan kazandı. İyi oynadın!', selam: 'Hadi hadi! Sen başla!', h: { rast: 0.2, dik: 0, mat: 0.3, g: 0.5 } },
        { id: 'kedi', ad: 'Kedi', kisa: 'Meraklı', huy: 'Meraklı. Bazen taşını açıkta unutur.', yendin: "Kedi'yi yendin!", kazandi: 'Bu sefer Kedi kazandı. İyi oynadın!', selam: 'Ne oynayacaksın acaba? Sen başla!', h: { rast: 0.14, dik: 0.65, mat: 0.6, g: 0.4 } },
        { id: 'kaplumbaga', ad: 'Kaplumbağa', kisa: 'Sabırlı', huy: 'Sabırlı. Taşlarını iyi korur.', yendin: "Kaplumbağa'yı yendin!", kazandi: 'Bu sefer Kaplumbağa kazandı. İyi oynadın!', selam: 'Acele yok. Sen başla!', h: { rast: 0.13, dik: 0.87, mat: 0.93, g: 0.33 } },
        { id: 'penguen', ad: 'Penguen', kisa: 'Dikkatli', huy: 'Dikkatli. Birkaç hamle ilerisini düşünür.', yendin: "Penguen'i yendin!", kazandi: 'Bu sefer Penguen kazandı. İyi oynadın!', selam: 'Dikkatle bakıyorum. Sen başla!', sf: { beceri: 0, derinlik: 2, ms: 200 }, dalgin: 0.17 },
        { id: 'baykus', ad: 'Baykuş', kisa: 'Öğretmen', huy: 'Öğretmen. Odanın ustası.', yendin: "Baykuş'u yendin!", kazandi: 'Bu sefer Baykuş kazandı. İyi oynadın!', selam: 'Bakalım neler öğrendin. Sen başla!', sf: { beceri: 1, derinlik: 3, ms: 250 }, dalgin: 0.12 },
    ];
    const YEDEK = { rast: 0, dik: 1, mat: 1, g: 0.05 };       // Stockfish yoksa Penguen ve Baykuş, bir de ipucu
    const DALGIN = { rast: 0, dik: 0, mat: 0, g: 0.8 };       // makul görünen ama tehlikeye bakmadan oynanan hamle
    const rakip = (id) => RAKIPLER.find((r) => r.id === id) || null;

    // ---------------------------------------------------------------- hamle seçici
    const YOL = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] };
    YOL.q = YOL.k = YOL.r.concat(YOL.b);

    /** T: chess.board(); kareyi vuran `renk` taşlarının kareleri. tek: ilkini bulunca dur. */
    function saldiranlar(T, kare, renk, tek) {
        const x = kare.charCodeAt(0) - 97, y = 8 - +kare[1], L = [], ad = (r, c) => String.fromCharCode(97 + c) + (8 - r);
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            const t = T[r][c];
            if (!t || t.color !== renk || (r === y && c === x)) continue;
            if (t.type === 'p') {
                if (y === r + (renk === 'w' ? -1 : 1) && Math.abs(c - x) === 1) { L.push(ad(r, c)); if (tek) return L; }
                continue;
            }
            for (const [a, b] of YOL[t.type]) {
                let i = c + a, j = r + b;
                while (i >= 0 && i < 8 && j >= 0 && j < 8) {
                    if (i === x && j === y) { L.push(ad(r, c)); if (tek) return L; break; }
                    if (T[j][i] || t.type === 'n' || t.type === 'k') break;
                    i += a; j += b;
                }
            }
        }
        return L;
    }
    const vurulur = (T, kare, renk) => saldiranlar(T, kare, renk, true).length > 0;

    /** Bedava ya da ucuza gidebilecek beyaz taşlar (şah hariç): vuran var ve ya koruyan yok ya da vuran daha değersiz. */
    function acikta(T) {
        const L = [];
        T.forEach((s, r) => s.forEach((t, c) => {
            if (!t || t.color !== 'w' || t.type === 'k') return;
            const k = String.fromCharCode(97 + c) + (8 - r), vuran = saldiranlar(T, k, 'b').map((a) => T[8 - +a[1]][a.charCodeAt(0) - 97].type);
            if (!vuran.length) return;
            const korunur = vurulur(T, k, 'w'), ucuz = vuran.some((v) => v !== 'k' && DEGER[v] < DEGER[t.type]);
            if (korunur ? ucuz : true) L.push(k);
        }));
        return L;
    }

    /** Üreteç: her kök hamleden sonra durur; dönüş değeri seçilen hamle (verbose) ya da null. next(true): süre doldu, şimdiye
        kadarki en iyisiyle bitir. g kendi kopyan olsun. */
    function* dusun(g, h, R) {
        R = R || Math.random;
        const M = g.moves({ verbose: true });
        if (!M.length) return null;
        if (R() < h.rast) return M[Math.floor(R() * M.length)];
        const ben = g.turn(), no = g.history().length + (h.no || 0);
        const dik = R() < h.dik, mat = R() < h.mat, orta = (x) => 3.5 - Math.abs(x - 3.5);
        let en = -1e9, sonuc = null;
        for (const q of M) {
            let p = (R() - 0.5) * 2 * h.g;
            if (q.captured) p += DEGER[q.captured];
            if (q.promotion) p += q.promotion === 'q' ? 8 : -1;
            if (/#/.test(q.san)) { if (mat) p += 1000; } else if (/\+/.test(q.san)) p += 0.15;
            if (/O-O/.test(q.san)) p += 0.6;
            const cx = q.to.charCodeAt(0) - 97, cy = +q.to[1] - 1, fx = q.from.charCodeAt(0) - 97;
            if (q.piece === 'p') p += 0.06 * orta(cx) + (ben === 'w' ? cy : 7 - cy) * 0.05;
            if (q.piece === 'n' || q.piece === 'b') p += 0.08 * (orta(cx) + orta(cy)) - 0.08 * orta(fx) + (q.from[1] === (ben === 'w' ? '1' : '8') ? 0.25 : 0);
            if (q.piece === 'k' && no < 40) p -= 0.4;
            if (q.piece === 'q' && no < 12) p -= 0.3;
            if (dik) {
                g.move(q);
                const T = g.board(), Y = g.moves({ verbose: true });
                let kayip = 0;
                for (const y of Y) {
                    if (/#/.test(y.san)) { kayip = 500; break; }
                    if (!y.captured) continue;
                    const z = DEGER[y.captured] - (vurulur(T, y.to, ben) ? DEGER[y.piece] : 0);
                    if (z > kayip) kayip = z;
                }
                if (!Y.length && !g.in_check()) kayip = 20;             // pat: kazanırken berabere bitirme
                g.undo();
                p -= kayip;
            }
            if (p > en) { en = p; sonuc = q; }
            if (yield) break;
        }
        return sonuc;
    }
    function sec(g, h, R) {
        const u = dusun(g, h, R);
        let s = u.next();
        while (!s.done) s = u.next();
        return s.value;
    }

    /** Rakibin hamlesinin sözü. m: chess.js hamlesi (verbose). */
    function hamleSozu(m) {
        if (!m) return '';
        if (m.promotion) return 'Piyonum ' + AD[m.promotion] + ' oldu!';
        if (/[kq]/.test(m.flags || '')) return 'Rok yaptım, şahım güvende.';
        if (m.captured) return TASINI[m.captured] + ' aldım.';
        return TASIMI[m.piece] + ' oynadım.';
    }

    /** Beyaz taş a'dan b'ye neden gidemez: kendi taşı, kapalı yol ya da taşın kuralı (şahı açıkta bırakan hamle buraya gelmez). */
    const KURAL = { n: 'At "L" çizer: iki kare, bir yana.', b: 'Fil çapraz gider.', r: 'Kale düz gider.', q: 'Vezir düz de çapraz da gider.', k: 'Şah her yöne bir kare gider.' };
    function yasakSozu(g, a, b) {
        const t = g.get(a).type, x = Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), y = b[1] - a[1], duz = !x || !y, capraz = x === Math.abs(y), h = g.get(b);
        if (h && h.color === 'w') return 'Orada kendi taşın var.';
        if (t === 'p') {
            if (y < 0) return 'Piyon geri gitmez.';
            if (x || !y) return 'Piyon düz gider, çapraz yer.';
            return y === 1 || (y === 2 && a[1] === '2') ? 'Piyonun önü kapalı.' : 'Piyon bir kare gider, ilk hamlede iki.';
        }
        return (t === 'r' && duz) || (t === 'b' && capraz) || (t === 'q' && (duz || capraz)) ? 'Yol kapalı. Taşın üstünden atlayamaz.' : KURAL[t];
    }

    /** Berabere bittiyse nedeni; bitmediyse ''. */
    function berabere(g) {
        if (g.in_checkmate()) return '';
        if (g.in_stalemate()) return 'Pat: oynanacak hamle kalmadı.';
        if (g.insufficient_material()) return 'Mat edecek taş kalmadı.';
        if (g.in_threefold_repetition()) return 'Aynı durum üç kez oldu.';
        if (g.in_draw()) return '50 hamledir taş alınmadı.';
        return '';
    }

    /** Beyazın taş puanı eksi siyahınki. T: chess.board() */
    function tasFarki(T) {
        let f = 0;
        T.forEach((s) => s.forEach((t) => { if (t) f += t.color === 'w' ? DEGER[t.type] : -DEGER[t.type]; }));
        return f;
    }
    /** Beraberliğin yıldızı: taşı rakibininkinden az olmayan ve şahından başka taşı kalan çocuğa. Rastgele oynayanın maçı
        en çok iki yalnız şahla biter (200 maçta 25 kez); o da, taşlarını kaptırıp pat olan da rakibi geçmiş sayılmaz. */
    function berabereYildizi(T) {
        return tasFarki(T) >= 0 && T.some((s) => s.some((t) => t && t.color === 'w' && t.type !== 'k')) ? 1 : 0;
    }

    // ---------------------------------------------------------------- Taş Okulu
    // y yıldızlar (üstüne konulur), d kendi piyonun (engel), a alınacak taşlar, s bekçi taş, son: son kareye var, kac: şahtan kurtul
    const OKUL = [
        { id: 'kale', ad: 'Kale', tas: 'R', bitti: 'Kale tamam!', dizi: [
            { k: 'a1', y: ['a6'], en: 1, soz: 'Kale düz gider. Yıldıza git!' },
            { k: 'a1', y: ['a6', 'f6'], en: 2, soz: 'İki yıldızı da topla.' },
            { k: 'd4', y: ['d7', 'b7', 'b2'], en: 3, soz: 'Hep düz: ileri, geri, yana.' },
            { k: 'a1', y: ['a7'], d: ['a4'], en: 3, soz: 'Taşın üstünden atlayamaz. Dolan!' }] },
        { id: 'fil', ad: 'Fil', tas: 'B', bitti: 'Fil tamam!', dizi: [
            { k: 'c1', y: ['g5'], en: 1, soz: 'Fil çapraz gider.' },
            { k: 'f1', y: ['b5', 'e8'], en: 2, soz: 'Çapraz git, sonra dön.' },
            { k: 'a1', y: ['d4', 'a7', 'b8'], en: 3, soz: 'Fil hep aynı renkte kalır.' },
            { k: 'd3', y: ['h7'], d: ['e4'], en: 3, soz: 'Yol kapalı. Başka çaprazdan git.' }] },
        { id: 'vezir', ad: 'Vezir', tas: 'Q', bitti: 'Vezir tamam!', dizi: [
            { k: 'd1', y: ['h5'], en: 1, soz: 'Vezir düz de çapraz da gider.' },
            { k: 'd1', y: ['d7', 'h7'], en: 2, soz: 'En güçlü taş vezirdir.' },
            { k: 'a1', y: ['h8', 'b8', 'h2'], en: 3, soz: 'Üç yıldız, üç hamle!' },
            { k: 'e4', y: ['e8', 'b8', 'b1', 'h1'], en: 4, soz: 'Dört yıldızı dört hamlede topla.' }] },
        { id: 'at', ad: 'At', tas: 'N', bitti: 'At tamam!', dizi: [
            { k: 'g1', y: ['f3'], en: 1, soz: 'At "L" çizer: iki kare, bir yana.' },
            { k: 'b1', y: ['d5'], en: 2, soz: 'İki kez zıpla.' },
            { k: 'b1', y: ['c3', 'e4'], d: ['a1', 'c1', 'a2', 'b2', 'c2', 'd2'], en: 2, soz: 'At taşların üstünden atlar!' },
            { k: 'd4', y: ['e6', 'g5', 'f3'], en: 3, soz: 'Üç "L" çiz.' }] },
        { id: 'piyon', ad: 'Piyon', tas: 'P', bitti: 'Piyon tamam!', dizi: [
            { k: 'e2', y: ['e4'], en: 1, soz: 'İlk hamlede iki kare gidebilir.' },
            { k: 'd4', a: { e5: 'p' }, en: 1, soz: 'Piyon düz gider, çapraz yer.' },
            { k: 'b5', a: { c6: 'p', d7: 'n' }, en: 2, soz: 'İki taşı da çapraz ye.' },
            { k: 'c6', son: true, en: 2, soz: 'Son kareye var, yeni taşını seç!' }] },
        { id: 'sah', ad: 'Şah', tas: 'K', bitti: 'Şah tamam!', dizi: [
            { k: 'e1', y: ['e3'], en: 2, soz: 'Şah her yöne bir kare gider.' },
            { k: 'e2', y: ['e5'], s: { f6: 'n' }, en: 3, soz: 'Kırmızı kareler tehlikeli. Dolan!' },
            { k: 'e3', a: { e4: 'p', d5: 'p' }, en: 3, soz: 'Korunan taş yenmez. Önce ötekini ye.' },
            { k: 'e1', kac: true, s: { e8: 'r' }, en: 1, soz: 'Şah! Kalenin yolundan çekil.' }] },
        { id: 'mat', ad: 'Mat et', tas: 'k', bitti: 'Mat etmeyi öğrendin!', dizi: [
            { fen: '6k1/5ppp/8/8/8/8/8/R5K1', en: 1, soz: 'Şah kaçamazsa mat olur. Tek hamle!' },
            { fen: '7k/R7/8/8/8/8/8/1R4K1', en: 1, soz: 'İki kale birlikte çalışır.' },
            { fen: '7k/8/5K2/8/8/8/6Q1/8', en: 1, soz: 'Şahın vezirini koruyor.' },
            { fen: '5rk1/5ppp/8/7Q/8/3B4/8/6K1', en: 1, soz: 'Fil koruyor, vezir vurur.' },
            { fen: '6rk/6pp/8/6N1/8/8/8/6K1', en: 1, soz: 'Şah sıkıştı. At zıplasın!' },
            { fen: '6k1/3P1ppp/8/8/8/8/8/6K1', en: 1, soz: 'Piyon taş olur, mat eder.' }] },
    ];
    OKUL.forEach((g) => g.dizi.forEach((b, i) => { b.id = g.id + '-' + (i + 1); b.grup = g.id; b.no = i; b.tas = g.tas; if (b.fen) b.fen += ' w - - 0 1'; }));
    const BULMACALAR = OKUL.reduce((l, g) => l.concat(g.dizi), []);
    const TAS_DERSI = BULMACALAR.filter((b) => !b.fen), MAT_DERSI = BULMACALAR.filter((b) => b.fen);
    const bulmaca = (id) => BULMACALAR.find((b) => b.id === id) || null;

    const kareXY = (k) => [k.charCodeAt(0) - 97, +k[1] - 1];
    const kareAd = (x, y) => String.fromCharCode(97 + x) + (y + 1);
    const icinde = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
    const siyah = (t) => !!t && t !== 'D' && t === t.toLowerCase();

    /** Ders tahtasında siyah bir taş hedef kareyi vuruyorsa o taşın karesi, yoksa null. */
    function dersVurur(T, hedef) {
        const [hx, hy] = kareXY(hedef);
        for (const k in T) {
            const t = T[k];
            if (!siyah(t) || k === hedef) continue;
            const [x, y] = kareXY(k);
            if (t === 'p') { if (hy === y - 1 && Math.abs(hx - x) === 1) return k; continue; }
            for (const [a, b] of YOL[t]) {
                let i = x + a, j = y + b;
                while (icinde(i, j)) {
                    const n = kareAd(i, j);
                    if (n === hedef) return k;
                    if (T[n] || t === 'n' || t === 'k') break;
                    i += a; j += b;
                }
            }
        }
        return null;
    }
    /** Ders taşının gidebileceği kareler. Şah için vurulan kareler ayrıca `kirmizi`da döner. */
    function dersHamleler(D) {
        const { T, k, tas } = D, [x, y] = kareXY(k), L = [];
        if (tas === 'P') {
            if (y < 7 && !T[kareAd(x, y + 1)]) {
                L.push(kareAd(x, y + 1));
                if (y === 1 && !T[kareAd(x, y + 2)]) L.push(kareAd(x, y + 2));
            }
            for (const a of [-1, 1]) if (icinde(x + a, y + 1) && siyah(T[kareAd(x + a, y + 1)])) L.push(kareAd(x + a, y + 1));
            return { hedef: L, kirmizi: [] };
        }
        for (const [a, b] of YOL[tas.toLowerCase()]) {
            let i = x + a, j = y + b;
            while (icinde(i, j)) {
                const n = kareAd(i, j);
                if (T[n]) { if (siyah(T[n])) L.push(n); break; }
                L.push(n);
                if (tas === 'N' || tas === 'K') break;
                i += a; j += b;
            }
        }
        if (tas !== 'K') return { hedef: L, kirmizi: [] };
        const kirmizi = L.filter((h) => { const Y = { ...T }; delete Y[k]; Y[h] = tas; return !!dersVurur(Y, h); });
        return { hedef: L.filter((h) => !kirmizi.includes(h)), kirmizi };
    }
    function dersKur(b) {
        const T = {};
        (b.d || []).forEach((q) => { T[q] = 'D'; });
        Object.assign(T, b.a || {}, b.s || {});
        T[b.k] = b.tas;
        return { b, T, k: b.k, tas: b.tas, y: (b.y || []).slice(), a: Object.keys(b.a || {}), n: 0 };
    }
    /** Yeni durum döner; h kurallı değilse null. */
    function dersOyna(D, h) {
        if (!dersHamleler(D).hedef.includes(h)) return null;
        const T = { ...D.T };
        delete T[D.k];
        T[h] = D.tas;
        return { b: D.b, T, k: h, tas: D.tas, y: D.y.filter((q) => q !== h), a: D.a.filter((q) => q !== h), n: D.n + 1, aldi: D.T[h] || '' };
    }
    function dersBitti(D) {
        if (D.b.kac) return D.n > 0 && !dersVurur(D.T, D.k);
        if (D.b.son) return D.k[1] === '8';
        return !D.y.length && !D.a.length;
    }
    /** En kısa çözüm: kare listesi; çözüm yoksa null. */
    function dersCoz(D, enCok) {
        if (dersBitti(D)) return [];
        let Q = [{ D, yol: [] }];
        const gorulen = new Set();
        for (let d = 0; d < (enCok || 9) && Q.length; d++) {
            const N = [];
            for (const { D: X, yol } of Q) for (const h of dersHamleler(X).hedef) {
                const Y = dersOyna(X, h), l = yol.concat(h);
                if (dersBitti(Y)) return l;
                const im = h + '|' + Y.y + '|' + Y.a;
                if (gorulen.has(im)) continue;
                gorulen.add(im);
                N.push({ D: Y, yol: l });
            }
            Q = N;
        }
        return null;
    }
    const DERS_PAY = 3;           // en kısadan bu kadar fazla hamle hakkı var
    /** Hak bitti ya da artık çözülemez (piyon geçip gitti): dizilim yenilenir. */
    const dersBittiHak = (D) => !dersBitti(D) && (D.n >= D.b.en + DERS_PAY || (D.tas === 'P' && !dersCoz(D, 7)));      // yalnız piyon geri dönemez
    /** Bulmacada baştan alma / yanlış mat sayısı `yanlis`, fazladan hamle sayısı `fazla`, ipucu `ipucu`. */
    function dersYildiz(fazla, yanlis, ipucu) {
        const c = fazla + (yanlis || 0) * 2 + (ipucu || 0) * 2;
        return c <= 0 ? 3 : c <= 2 ? 2 : 1;
    }

    // ---------------------------------------------------------------- yıldız, sıra, kayıt
    const macYildizi = (yardim) => (yardim <= 2 ? 3 : yardim <= 6 ? 2 : 1);
    const say = (o) => Object.values(o).filter((v) => v > 0).length;
    const okulYildizi = (kayit) => { const n = say(kayit.okul); return n >= 30 ? 3 : n >= 20 ? 2 : n >= 10 ? 1 : 0; };

    /** Sıradaki durak: { tur: 'mac' (yarım maç) | 'okul' | 'rakip', id }. Hiçbir şey kilitli değildir, bu yalnız öneridir. */
    function siradaki(kayit) {
        if (kayit.son) return { tur: 'mac', id: kayit.son };
        const yeni = RAKIPLER.find((r) => !kayit.rakip[r.id]);
        const tas = TAS_DERSI.find((b) => !kayit.okul[b.id]), mat = MAT_DERSI.find((b) => !kayit.okul[b.id]);
        if (tas && !say(kayit.rakip)) return { tur: 'okul', id: tas.id };
        if (!tas && mat && kayit.rakip.panda && yeni) return { tur: 'okul', id: mat.id };
        if (yeni) return { tur: 'rakip', id: yeni.id };
        const az = RAKIPLER.find((r) => kayit.rakip[r.id] < 3);
        return { tur: 'rakip', id: (az || RAKIPLER[5]).id };
    }

    /** Yarım maçlar rakip başına durur, `son` en son oynananı. h boşsa o rakibin yarım maçı silinir. */
    function yarimYaz(kayit, rid, h, y) {
        if (h) { kayit.yarim[rid] = { h, y }; kayit.son = rid; return; }
        delete kayit.yarim[rid];
        if (kayit.son === rid) kayit.son = null;
    }

    const yildizi = (v) => Math.max(0, Math.min(3, Math.floor(v) || 0));
    /** metin: localStorage içeriği (bozuk olabilir); eski: hub'daki 1. seviye yıldızı (eski sürümde "bilgisayarı yendi") → Panda. */
    function kayitOku(metin, eski) {
        const K = { v: 1, rakip: {}, okul: {}, yarim: {}, son: null };
        try {
            const o = JSON.parse(metin || 'null');
            if (o && typeof o === 'object') {
                RAKIPLER.forEach((r) => { const y = yildizi(o.rakip && o.rakip[r.id]); if (y) K.rakip[r.id] = y; });
                BULMACALAR.forEach((b) => { const y = yildizi(o.okul && o.okul[b.id]); if (y) K.okul[b.id] = y; });
                const al = (r, m) => {
                    if (!rakip(r) || !m || typeof m.h !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$/.test(m.h)) return;
                    yarimYaz(K, r, m.h, Math.max(0, Math.floor(m.y) || 0));
                };
                RAKIPLER.forEach((r) => al(r.id, o.yarim && o.yarim[r.id]));
                K.son = K.yarim[o.son] ? o.son : null;
                if (o.mac) al(o.mac.r, o.mac);            // önceki biçim: tek yarım maç
            }
        } catch (e) { /* bozuk kayıt: baştan */ }
        if (!K.rakip.panda && yildizi(eski)) K.rakip.panda = yildizi(eski);
        return K;
    }

    return {
        DEGER, AD, TASINI, RAKIPLER, YEDEK, DALGIN, OKUL, BULMACALAR, TAS_DERSI, MAT_DERSI, DERS_PAY,
        rakip, bulmaca, vurulur, saldiranlar, acikta, dusun, sec, hamleSozu, yasakSozu, berabere, tasFarki, berabereYildizi,
        dersKur, dersHamleler, dersOyna, dersBitti, dersCoz, dersBittiHak, dersVurur, dersYildiz,
        macYildizi, okulYildizi, siradaki, yarimYaz, kayitOku,
    };
});
