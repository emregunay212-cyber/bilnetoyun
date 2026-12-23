/* ============================================
   Kod Macerası motoru — DOM'suz kurallar (tarayıcı ve node ortak)
   --------------------------------------------
   Harita: her satır bir yazı.  '.' kum   '#' engel   ' ' boşluk (kenar)   'B' başlangıç   'S' sandık   'o' inci
           '<' '>' '^' 'v' akıntı   'D' mor düğme → 'K' mor kapı   'd' turuncu düğme → 'k' turuncu kapı
   Blok:   'U' yukarı  'R' sağ  'D' aşağı  'L' sol  'P' paketi çağır   { t:'T', n:3, ic:['R','U'] } tekrarla
   Kısa yazım (oku/yaz): "3(RU)RP" = Tekrarla ×3 [→ ↑], →, Paket
   Durum:  { x, y, inci (alınanların bit maskesi), kapi (açılanların bit maskesi), bitti }

     H = KmMotor.kur(bolum)               haritayı çözer
     KmMotor.adim(H, durum, 'R')          { durum, olaylar } — tek ok; durumu DEĞİŞTİRMEZ, yenisini döndürür
     KmMotor.derle(program, paket)        [{ yon, i, j, tur, p }] — yürütme sırası + her okun programdaki yeri
     KmMotor.calistir(H, program, paket)  { basari, neden, adimlar, takilan, eksik, durum }
     KmMotor.enKisa(H, { tekrar, paket }) kurallara göre en az blokla çözüm (testte hedefler bununla kanıtlanır)
   ============================================ */
/* global module */
(function (kok) {
    'use strict';

    const YON = { U: { dx: 0, dy: -1 }, R: { dx: 1, dy: 0 }, D: { dx: 0, dy: 1 }, L: { dx: -1, dy: 0 } };
    const AKINTI = { '^': 'U', '>': 'R', 'v': 'D', '<': 'L' };
    const DUGME = { D: 1, d: 2 }, KAPI = { K: 1, k: 2 };
    const TEKRAR_EN_AZ = 2, TEKRAR_EN_COK = 5, IC_EN_COK = 4, PAKET_EN_COK = 4;

    // ---------------------------------------------------------------- harita
    function kur(bolum) {
        const en = Math.max(...bolum.harita.map((s) => s.length)), boy = bolum.harita.length;
        const H = { en, boy, kare: [], inciler: [], dugmeler: [], kapilar: [], bas: null, sandik: null };
        for (let y = 0; y < boy; y++) {
            const satir = bolum.harita[y].padEnd(en, ' ').split('');
            satir.forEach((c, x) => {
                if (c === 'B') H.bas = { x, y };
                else if (c === 'S') H.sandik = { x, y };
                else if (c === 'o') H.inciler.push({ x, y, no: H.inciler.length });
                else if (DUGME[c]) H.dugmeler.push({ x, y, renk: DUGME[c] });
                else if (KAPI[c]) H.kapilar.push({ x, y, renk: KAPI[c] });
            });
            H.kare.push(satir);
        }
        H.hepsi = (1 << H.inciler.length) - 1;
        return H;
    }

    const kareAl = (H, x, y) => (y >= 0 && y < H.boy && x >= 0 && x < H.en ? H.kare[y][x] : ' ');
    const basla = (H) => ({ x: H.bas.x, y: H.bas.y, inci: 0, kapi: 0, bitti: false });

    /** Bu kareye girilemiyorsa nedeni: 'kenar' | 'kaya' | 'kapi'; girilebiliyorsa null. */
    function engel(H, durum, x, y) {
        const c = kareAl(H, x, y);
        if (c === ' ') return 'kenar';
        if (c === '#') return 'kaya';
        if (KAPI[c] && !(durum.kapi & KAPI[c])) return 'kapi';
        return null;
    }

    function bitSay(m) { let n = 0; for (; m; m &= m - 1) n++; return n; }

    /** Kareye varınca olanlar: inci, düğme, sandık. d yerinde değişir. */
    function vardi(H, d, olaylar) {
        const c = kareAl(H, d.x, d.y);
        if (c === 'o') {
            const i = H.inciler.find((o) => o.x === d.x && o.y === d.y).no;
            if (!(d.inci & (1 << i))) { d.inci |= 1 << i; olaylar.push({ tip: 'inci', no: i }); }
        } else if (DUGME[c]) {
            if (!(d.kapi & DUGME[c])) { d.kapi |= DUGME[c]; olaylar.push({ tip: 'dugme', renk: DUGME[c] }); }
        } else if (c === 'S') {
            if (d.inci === H.hepsi) { d.bitti = true; olaylar.push({ tip: 'sandik' }); }
            else olaylar.push({ tip: 'eksik', n: H.inciler.length - bitSay(d.inci) });
        }
    }

    function adim(H, durum, yon) {
        const d = { ...durum }, olaylar = [], v = YON[yon], nx = d.x + v.dx, ny = d.y + v.dy;
        const neden = engel(H, d, nx, ny);
        if (neden) {
            olaylar.push({ tip: 'carp', neden, x: nx, y: ny });
            return { durum: d, olaylar };
        }
        d.x = nx; d.y = ny;
        olaylar.push({ tip: 'yuru', x: nx, y: ny, yon });
        vardi(H, d, olaylar);
        // Akıntı: ok yönünde sürükler; önü kapalıysa ya da aynı kareye ikinci kez gelirse bırakır (sonsuz dönme yok)
        const gezilen = new Set();
        while (!d.bitti) {
            const a = AKINTI[kareAl(H, d.x, d.y)], iz = d.x + ',' + d.y;
            if (!a || gezilen.has(iz)) break;
            gezilen.add(iz);
            const x = d.x + YON[a].dx, y = d.y + YON[a].dy;
            if (engel(H, d, x, y)) break;
            d.x = x; d.y = y;
            olaylar.push({ tip: 'surukle', x, y, yon: a });
            vardi(H, d, olaylar);
        }
        return { durum: d, olaylar };
    }

    // ---------------------------------------------------------------- program
    /** "3(RU)RP" → blok dizisi */
    function oku(yazi) {
        const P = [];
        for (let i = 0; i < yazi.length; i++) {
            const c = yazi[i];
            if (/[2-5]/.test(c)) {
                const son = yazi.indexOf(')', i);
                P.push({ t: 'T', n: +c, ic: yazi.slice(i + 2, son).split('') });
                i = son;
            } else P.push(c);
        }
        return P;
    }
    const yaz = (program) => program.map((b) => (typeof b === 'string' ? b : b.n + '(' + b.ic.join('') + ')')).join('');

    /** Konan her blok sayılır: oklar, Tekrarla kutusu ve içindekiler, Paket çağrısı ve paketin içindekiler. */
    function say(program, paket) {
        return program.reduce((t, b) => t + (typeof b === 'string' ? 1 : 1 + b.ic.length), 0) + (paket ? paket.length : 0);
    }

    /** Yürütme sırası. i: programdaki yer, j: tekrar kutusunun içindeki yer (-1: yok), tur: kaçıncı dönüş (0'dan), p: paketin içindeki yer (-1: yok) */
    function derle(program, paket) {
        const L = [];
        const ekle = (b, i, j, tur) => {
            if (b === 'P') (paket || []).forEach((yon, p) => L.push({ yon, i, j, tur, p }));
            else L.push({ yon: b, i, j, tur, p: -1 });
        };
        program.forEach((b, i) => {
            if (typeof b === 'string') ekle(b, i, -1, 0);
            else for (let tur = 0; tur < b.n; tur++) b.ic.forEach((c, j) => ekle(c, i, j, tur));
        });
        return L;
    }

    function calistir(H, program, paket) {
        const L = derle(program, paket), adimlar = [];
        let durum = basla(H);
        for (const op of L) {
            const r = adim(H, durum, op.yon);
            durum = r.durum;
            adimlar.push({ op, olaylar: r.olaylar, durum });
            const c = r.olaylar.find((o) => o.tip === 'carp');
            if (c) return { basari: false, neden: c.neden, adimlar, takilan: op, eksik: H.inciler.length - bitSay(durum.inci), durum };
            if (durum.bitti) return { basari: true, neden: null, adimlar, takilan: null, eksik: 0, durum };
        }
        const eksik = H.inciler.length - bitSay(durum.inci);
        const sandikta = durum.x === H.sandik.x && durum.y === H.sandik.y;
        return { basari: false, neden: sandikta ? 'inci' : 'bitti', adimlar, takilan: null, eksik, durum };
    }

    const yildiz = (blok, hedef) => (blok <= hedef ? 3 : blok <= hedef + 2 ? 2 : 1);

    // ---------------------------------------------------------------- en kısa çözüm
    const OKLAR = ['U', 'R', 'D', 'L'];
    function diziler(harfler, enAz, enCok) {
        let katman = [''], hepsi = [];
        for (let n = 1; n <= enCok; n++) {
            katman = katman.flatMap((s) => harfler.map((h) => s + h));
            if (n >= enAz) hepsi = hepsi.concat(katman);
        }
        return hepsi;
    }

    /** Ulaşılabilen bütün durumlar ve oklarla geçişleri: gec[4*s + ok] = yeni durum | -1 çarptı | -2 kazandı */
    function cizge(H) {
        const anahtar = (d) => d.x + d.y * H.en + (d.inci + d.kapi * (H.hepsi + 1)) * H.en * H.boy;
        const no = new Map([[anahtar(basla(H)), 0]]), D = [basla(H)], gec = [];
        for (let s = 0; s < D.length; s++) {
            OKLAR.forEach((o, k) => {
                const r = adim(H, D[s], o);
                if (r.durum.bitti) { gec[4 * s + k] = -2; return; }
                if (r.olaylar[0].tip === 'carp') { gec[4 * s + k] = -1; return; }
                const a = anahtar(r.durum);
                if (!no.has(a)) { no.set(a, D.length); D.push(r.durum); }
                gec[4 * s + k] = no.get(a);
            });
        }
        return { n: D.length, gec };
    }

    /** En az blokla çözüm: { n, program, paket } ya da null. tavan: bundan pahalı çözüm aranmaz. */
    function enKisa(H, { tekrar = false, paket = false, tavan = 40 } = {}) {
        const { n, gec } = cizge(H);
        const HARF = { U: 0, R: 1, D: 2, L: 3 };
        let enIyi = null;

        function ara(P, sinir) {
            const uygula = (s, dizi) => {
                for (const c of dizi) {
                    s = c === 'P' ? uygula(s, P) : gec[4 * s + HARF[c]];
                    if (s < 0) return s;
                }
                return s;
            };
            const parca = [...(P ? [...OKLAR, 'P'] : OKLAR)].map((c) => ({ ad: c, dizi: c, m: 1 }));
            if (tekrar) {
                for (const ic of diziler(P ? [...OKLAR, 'P'] : OKLAR, 1, Math.min(IC_EN_COK, sinir - 1))) {
                    for (let k = TEKRAR_EN_AZ; k <= TEKRAR_EN_COK; k++) parca.push({ ad: k + '(' + ic + ')', dizi: ic.repeat(k), m: 1 + ic.length });
                }
            }
            const onceki = new Array(n).fill(null), kova = [[0]];
            onceki[0] = { s: -1, ad: '' };
            const bitmis = new Uint8Array(n);
            for (let m = 0; m <= sinir; m++) {
                for (const s of kova[m] || []) {
                    if (bitmis[s]) continue;
                    bitmis[s] = 1;
                    for (const q of parca) {
                        if (m + q.m > sinir) continue;
                        const t = uygula(s, q.dizi);
                        if (t === -1) continue;
                        if (t === -2) {
                            let ad = q.ad;
                            for (let u = s; u > 0 || (u === 0 && onceki[u].s >= 0); u = onceki[u].s) ad = onceki[u].ad + ad;
                            sinir = m + q.m - 1;
                            enIyi = { n: m + q.m + (P ? P.length : 0), program: ad, paket: P || '' };
                            continue;
                        }
                        if (bitmis[t] || (onceki[t] && onceki[t].m <= m + q.m)) continue;
                        onceki[t] = { s, ad: q.ad, m: m + q.m };
                        (kova[m + q.m] = kova[m + q.m] || []).push(t);
                    }
                }
            }
        }

        ara(null, tavan);
        if (paket) for (const P of diziler(OKLAR, 2, PAKET_EN_COK)) ara(P, (enIyi ? enIyi.n - 1 : tavan) - P.length);
        return enIyi;
    }

    const api = { YON, AKINTI, DUGME, KAPI, TEKRAR_EN_AZ, TEKRAR_EN_COK, IC_EN_COK, PAKET_EN_COK, kur, basla, kareAl, engel, adim, oku, yaz, say, derle, calistir, yildiz, enKisa };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else kok.KmMotor = api;
})(typeof window !== 'undefined' ? window : globalThis);
