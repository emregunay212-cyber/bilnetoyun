/* ============================================
   Kod Macerası çevrim içi kuralları — DOM'suz (tarayıcı ve node ortak); motor: kod-macerasi-motor.js
   --------------------------------------------
   Ağdaki bulmaca (biçimi DEĞİŞMEZ, eski sürüm de okur): { size, grid, start, target, collectibles:[], obstacles:[{x,y}], optimal }

     KmYaris.uret(boy, sandik)        ağ biçiminde harita. boy: oda ayarı (5 kolay, 6, 7 zor), sandik: 1-3
     KmYaris.oku(bulmaca, sandik)     { H, x0, y0, iz, uzak(x,y), enUzun, enKisa, hedef, yuva, cozum } ya da null (bozuk bulmaca)
     KmYaris.yol(O, a, b)             iki kare arası en kısa yürüyüş: [{x,y}, …] (a hariç); yol yoksa null
     KmYaris.varis({ sinir })         birlikte açma kuralı (aşağıda)
     KmYaris.AD / KmYaris.YON         motor yönü ↔ ağdaki hamle adı
   Kanıt: tests/kod-macerasi-mp-motor.mjs
   ============================================ */
/* global module, require */
(function (kok) {
    'use strict';

    const dugum = typeof module !== 'undefined' && module.exports ? require('./kod-macerasi-motor') : null;
    const motor = () => dugum || kok.KmMotor;
    const AD = { U: 'UP', R: 'RIGHT', D: 'DOWN', L: 'LEFT' }, YON = { UP: 'U', RIGHT: 'R', DOWN: 'D', LEFT: 'L' };
    const V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const FAZLA = 2;                                        // yuva = en kısa ok sayısı + 2: Tekrarla hiçbir zaman zorunlu değil

    // Oda ayarı → üç sandığın en kısa yolu (en az, en çok ok) ve haritanın en çok sütun x satırı
    const ZOR = {
        5: { yol: [[4, 4], [5, 5], [6, 6]], kutu: [[4, 3], [5, 4], [5, 4]] },
        6: { yol: [[5, 5], [6, 7], [7, 8]], kutu: [[5, 4], [6, 4], [6, 5]] },
        7: { yol: [[6, 6], [8, 8], [9, 10]], kutu: [[5, 4], [6, 4], [7, 5]] },
    };
    // 3. sandığın yolu: "parça:kez + ek". İçinde tekrarlanan bir parça olur ki Tekrarla kutusu işe yarasın
    const PARCALI = {
        6: ['RU:3', 'RRU:2', 'RUR:2'], 7: ['RRU:2+R', 'RU:3+R', 'RUR:2+U'], 8: ['RU:4', 'RU:3+RR', 'RRU:2+RU'],
        9: ['RRU:3', 'RUR:3', 'URR:3'], 10: ['RRRUU:2', 'RURRU:2', 'RU:4+RR'],
    };
    const CEVIR = ['URDL', 'ULDR', 'DRUL', 'DLUR'];         // yatay ve dikey ayna: sandık her seferinde aynı köşede durmasın

    // ---------------------------------------------------------------- harita üreteci
    const sec = (L, z) => L[Math.floor(z() * L.length)];
    /** Gizli çözüm. 1: düz + dönüş · 2: içinde en az üç aynı ok · 3: tekrarlanan parça */
    function gizliYol(sandik, n, z) {
        if (sandik === 3) {
            const [a, ek] = sec(PARCALI[n], z).split('+'), [ic, kez] = a.split(':');
            return ic.repeat(+kez) + (ek || '');
        }
        const duz = sandik === 2 ? 3 + Math.floor(z() * 2) : 2, kalan = n - duz, d = Math.max(1, Math.floor(kalan / 2)), r = 'R'.repeat(duz);
        return sec([r + 'U'.repeat(kalan - d) + 'R'.repeat(d), 'U'.repeat(d) + r + 'U'.repeat(kalan - d), r + 'D'.repeat(d) + 'R'.repeat(kalan - d), 'D'.repeat(d) + r + 'D'.repeat(kalan - d)], z);
    }

    /** Yolu kum yapar, birkaç çıkmaz ekler; en kısa yolu motorla sınar (çıkmazlar kestirme açtıysa yeniden dener). */
    function uret(boy, sandik, z = Math.random) {
        const size = ZOR[boy] ? +boy : 6, A = ZOR[size], [en, yuk] = A.kutu[sandik - 1], [az, cok] = A.yol[sandik - 1];
        for (let deneme = 0; deneme < 4000; deneme++) {
            const n = az + Math.floor(z() * (cok - az + 1)), cev = sec(CEVIR, z), K = [[0, 0]];
            for (const c of gizliYol(sandik, n, z)) { const v = V['URDL'.indexOf(cev['URDL'.indexOf(c)])], s = K[K.length - 1]; K.push([s[0] + v[0], s[1] + v[1]]); }
            const X = K.map((k) => k[0]), Y = K.map((k) => k[1]), sol = Math.min(...X), ust = Math.min(...Y), w = Math.max(...X) - sol + 1, h = Math.max(...Y) - ust + 1;
            if (w > en || h > yuk) continue;
            const ox = Math.floor((size - w) / 2), oy = Math.floor((size - h) / 2), kum = new Set(K.map(([x, y]) => (x - sol + ox) + ',' + (y - ust + oy)));
            // çıkmazlar: kuma bitişik kareler, haritanın kutusunu aşmadan
            const x0 = Math.max(0, ox - (w < en ? 1 : 0)), y0 = Math.max(0, oy - (h < yuk ? 1 : 0));
            for (let i = 0; i <= sandik; i++) {
                const aday = [];
                for (let y = y0; y < Math.min(size, y0 + yuk); y++) for (let x = x0; x < Math.min(size, x0 + en); x++) {
                    if (!kum.has(x + ',' + y) && V.some(([dx, dy]) => kum.has((x + dx) + ',' + (y + dy)))) aday.push(x + ',' + y);
                }
                if (aday.length) kum.add(sec(aday, z));
            }
            const grid = [], obstacles = [], yer = ([x, y]) => ({ x: x - sol + ox, y: y - ust + oy });
            for (let y = 0; y < size; y++) { grid.push([]); for (let x = 0; x < size; x++) { const d = kum.has(x + ',' + y) ? 0 : 1; grid[y].push(d); if (d) obstacles.push({ x, y }); } }
            const P = { size, grid, start: yer(K[0]), target: yer(K[n]), collectibles: [], obstacles, optimal: n };
            const H = motor().kur({ harita: harita(P).satir }), kisa = motor().enKisa(H);
            if (!kisa || kisa.n !== n) continue;
            if (sandik === 3 && motor().enKisa(H, { tekrar: true }).n > n - 2) continue;        // Tekrarla en az iki blok kazandırsın
            return P;
        }
        return null;
    }

    // ---------------------------------------------------------------- ağdaki bulmaca → motorun haritası
    const tam = (v, boy) => Number.isInteger(v) && v >= 0 && v < boy;
    /** Ağdan gelen bulmaca oynanabilir mi? (alanlar kuralda denetlenmiyor) */
    function gecerli(P) {
        return !!P && Number.isInteger(P.size) && P.size > 1 && P.size <= 12 && [P.start, P.target].every((k) => k && tam(k.x, P.size) && tam(k.y, P.size));
    }
    /** Ulaşılan karelerin kutusu kırpılır; iki kumlu komşusu olan dolu kare kaya, ötekiler boşluk. Eski kurucunun rastgele 7x7'si de bundan geçer. */
    function harita(P) {
        const dolu = new Set(Object.values(P.obstacles || {}).filter(Boolean).map((o) => o.x + ',' + o.y)), var_ = new Set([P.start.x + ',' + P.start.y]), K = [[P.start.x, P.start.y]];
        for (const [x, y] of K) for (const [dx, dy] of V) {
            const p = x + dx, q = y + dy, k = p + ',' + q;
            if (p < 0 || q < 0 || p >= P.size || q >= P.size || dolu.has(k) || var_.has(k)) continue;
            var_.add(k); K.push([p, q]);
        }
        const X = K.map((k) => k[0]), Y = K.map((k) => k[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), satir = [];
        for (let y = y0; y <= y1; y++) {
            let s = '';
            for (let x = x0; x <= x1; x++) {
                if (x === P.start.x && y === P.start.y) s += 'B';
                else if (x === P.target.x && y === P.target.y) s += 'S';
                else if (var_.has(x + ',' + y)) s += '.';
                else s += V.filter(([dx, dy]) => var_.has((x + dx) + ',' + (y + dy))).length >= 2 ? '#' : ' ';
            }
            satir.push(s);
        }
        return { satir, x0, y0 };
    }

    /** Oyunun gereken her şeyi: motor haritası, ağ karesi ↔ harita karesi farkı (x0, y0), sandığa uzaklıklar, hedef blok ve yuva sayısı. */
    function oku(P, sandik) {
        if (!gecerli(P)) return null;
        const { satir, x0, y0 } = harita(P), H = motor().kur({ harita: satir });
        if (!H.sandik) return null;
        const kisa = motor().enKisa(H), tekrar = sandik > 1 ? motor().enKisa(H, { tekrar: true }) : kisa;
        if (!kisa) return null;
        const D = new Map([[H.sandik.x + ',' + H.sandik.y, 0]]), K = [H.sandik];
        for (const k of K) for (const [dx, dy] of V) {
            const x = k.x + dx, y = k.y + dy, a = x + ',' + y;
            if (D.has(a) || ' #'.includes(motor().kareAl(H, x, y))) continue;
            D.set(a, D.get(k.x + ',' + k.y) + 1); K.push({ x, y });
        }
        const uzak = (x, y) => (D.has(x + ',' + y) ? D.get(x + ',' + y) : Infinity);
        return { H, x0, y0, iz: satir.join('/'), uzak, enUzun: uzak(H.bas.x, H.bas.y), enKisa: kisa.n, hedef: tekrar.n, yuva: kisa.n + FAZLA, cozum: tekrar.program };
    }
    const ayni = (a, b) => !!a && !!b && a.iz === b.iz && a.x0 === b.x0 && a.y0 === b.y0;

    /** Haritada a'dan b'ye en kısa yürüyüş (a hariç kareler). Ağ araya kare atlarsa robot ışınlanmasın diye. */
    function yol(O, a, b) {
        const once = new Map([[a.x + ',' + a.y, null]]), K = [a];
        for (const k of K) {
            if (k.x === b.x && k.y === b.y) { const L = []; for (let q = k; once.get(q.x + ',' + q.y); q = once.get(q.x + ',' + q.y)) L.unshift({ x: q.x, y: q.y }); return L; }
            for (const [dx, dy] of V) {
                const x = k.x + dx, y = k.y + dy;
                if (once.has(x + ',' + y) || ' #'.includes(motor().kareAl(O.H, x, y))) continue;
                once.set(x + ',' + y, k); K.push({ x, y });
            }
        }
        return null;
    }

    // ---------------------------------------------------------------- birlikte açma
    /* Ağ kuralı: sandığa varan ilk hamle turu bitirir. İkisi de bitirebilsin diye SON hamle elde tutulur; ağda robot sandığın bir kare önünde görünür.
       - arkadaş uzaktaysa beklenir: sandığın önüne gelince ya da `bekle` dolunca hamle gider
       - arkadaş sandığın önüne benden ÖNCE geldiyse açmak onundur: `birak` kadar beklenir, haber gelmezse (sekmesi uyudu, bağı koptu) hamle gider
       Kim önce, sunucuya göre: kendi adımım ONAYLANINCA sayılır (adim). Onaydan önce arkadaşın yeri geldiyse o önce varmıştır; bağım kopukken
       bitirdiğim program, bağ gelince onun önüne geçmez.
       Zamanlayıcıyı çağıran kurar; saat dışarıdan verilir (an: ms). adim, vardim ve rakip: null bekle · 0 hemen gönder · n: n ms sonra gönder. */
    function varis({ sinir = 1, bekle = 15000, birak = 2500 } = {}) {
        let ben = null, oteki = null, tutan = null, varis_ = 0;
        return {
            /** Robotum sandığın bir kare önünde ve sunucu bunu onayladı (kare 1), ya da oradan ayrıldı. */
            adim(kare, an) {
                if (kare > 1) { ben = null; return null; }
                if (ben !== null) return null;
                ben = an;
                return tutan === 'birak' ? birak : null;    // arkadaşım beni ancak şimdi gördü: açması için süre baştan
            },
            vardim(an) {
                varis_ = an;
                if (oteki === null) { tutan = 'arkadas'; return bekle; }
                if (ben !== null && oteki >= ben) { tutan = null; return 0; }
                tutan = 'birak';
                return birak;
            },
            /** Arkadaşın ağdaki yeri: sandığa kaç kare. */
            rakip(kare, an) {
                if (kare > sinir) {
                    oteki = null;
                    if (tutan !== 'birak') return null;
                    tutan = 'arkadas';                      // önce gelmişti ama başa döndü: yine beklenir
                    return Math.max(0, bekle - (an - varis_));
                }
                if (oteki === null) oteki = an;
                if (tutan !== 'arkadas') return null;
                if (ben === null) { tutan = 'birak'; return birak; }
                tutan = null;
                return 0;
            },
            /** Son hamle elimde mi: 'arkadas' (o gelsin) | 'birak' (o açsın) | null */
            get tutan() { return tutan; },
            /** Süre doldu. 0: son hamle gitsin · n: arkadaşım önceydi ve bağım kopuk, onay n ms daha beklenir. */
            doldu(an) { return tutan === 'birak' && ben === null ? Math.max(0, bekle - (an - varis_)) : 0; },
        };
    }

    const api = { AD, YON, ZOR, FAZLA, uret, gecerli, harita, oku, ayni, yol, varis };
    if (dugum) module.exports = api;
    else kok.KmYaris = api;
})(typeof window !== 'undefined' ? window : globalThis);
